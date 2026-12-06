import { rgbToLab, deltaE2000 } from '../smart-preprocessing/palette-engine.mjs';
import { downsample } from '../src/algorithms/pindou-full/quantize.mjs';

export const PERCEPTUAL_WORK_LIMITS = Object.freeze({ samplingFeatureCells: 65_536,
  samplingFeatureTilePixels: 4096, valueRegions: 2048, sourcePixelYieldBlock: 8192 });

const yieldTask = () => new Promise(resolve => setTimeout(resolve, 0));
function check(signal) {
  if (signal?.aborted) { const error = new Error('后台优化已取消'); error.name = 'AbortError'; throw error; }
}
const distance = (a, b) => Math.max(...a.map((value, c) => Math.abs(value - b[c])));
const identity = color => `${color.paletteId ?? ''}\u0000${color.code}`;

/** Preserve existing rare formal colours only where an opaque original pixel
 * supports that exact palette colour. This retains baseline accents, not a
 * semantic claim that every rare pixel is an eye or a highlight. */
export async function preserveBaselineAccents(source, width, height, grid, baselineGrid, palette,
  { signal, blockSize = 2048 } = {}) {
  const counts = new Map(), clones = new Map(), legal = new Map(palette.filter(c => c.available !== false).map(c => [identity(c), c]));
  const protectedIndices = new Uint8Array(width * height);
  let opaque = 0, restoredCells = 0, protectedCells = 0, scanned = 0;
  for (const row of baselineGrid) for (const color of row) if (color) {
    const key = identity(color); counts.set(key, (counts.get(key) || 0) + 1); opaque++;
  }
  const maximumAccentCount = Math.max(1, Math.floor(opaque * 0.02));
  for (let i = 0; i < width * height; i++) {
    if (i % blockSize === 0) { await yieldTask(); check(signal); }
    const x = i % width, y = Math.floor(i / width), baseline = baselineGrid[y][x];
    if (!baseline || counts.get(identity(baseline)) > maximumAccentCount) continue;
    const color = legal.get(identity(baseline));
    if (!color || distance(color.rgb, baseline.rgb) > 0) continue;
    const x0 = Math.min(source.width - 1, Math.floor(x * source.width / width));
    const y0 = Math.min(source.height - 1, Math.floor(y * source.height / height));
    const x1 = Math.min(source.width, Math.max(x0 + 1, Math.floor((x + 1) * source.width / width)));
    const y1 = Math.min(source.height, Math.max(y0 + 1, Math.floor((y + 1) * source.height / height)));
    let supported = false, opaquePixels = 0, darkest, lightest, darkestValue = Infinity, lightestValue = -Infinity;
    for (let sy = y0; sy < y1 && !supported; sy++) for (let sx = x0; sx < x1; sx++) {
      if (++scanned % PERCEPTUAL_WORK_LIMITS.sourcePixelYieldBlock === 0) { await yieldTask(); check(signal); }
      const offset = (sy * source.width + sx) * 4;
      if (source.data[offset + 3] > 8) {
        const rgb = Array.from(source.data.subarray(offset, offset + 3));
        opaquePixels++;
        const value = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
        if (value < darkestValue) { darkestValue = value; darkest = rgb; }
        if (value > lightestValue) { lightestValue = value; lightest = rgb; }
        if (distance(rgb, color.rgb) <= 24) { supported = true; break; }
      }
    }
    // Formal sampling can represent a small white highlight by a mixed grey,
    // not an exact source-pixel colour. A two-sample convex combination is actual
    // colour evidence; an RGB bounding box alone would admit invented hues.
    if (!supported && opaquePixels >= 2 && distance(darkest, lightest) >= 48) {
      const vector = lightest.map((v, c) => v - darkest[c]);
      const norm = vector.reduce((sum, v) => sum + v * v, 0);
      const t = color.rgb.reduce((sum, v, c) => sum + (v - darkest[c]) * vector[c], 0) / norm;
      if (t >= 0 && t <= 1 && distance(darkest.map((v, c) => v + t * vector[c]), color.rgb) <= 24) supported = true;
    }
    if (!supported) continue;
    protectedIndices[i] = 1; protectedCells++;
    if (!grid[y][x] || identity(grid[y][x]) !== identity(color)) {
      const key = identity(color);
      if (!clones.has(key)) clones.set(key, structuredClone(color));
      grid[y][x] = clones.get(key); restoredCells++;
    }
  }
  check(signal);
  return { protectedIndices, diagnostics: { protectedCells, restoredCells, maximumAccentCount,
    evidence: 'existing-rare-formal-colour-with-opaque-source-pixel-or-bounded-mixture-support',
    maximumSourceRgbDistance: 24, mixtureEvidence: 'convex-segment-between-opaque-source-extremes' } };
}

/** Experimental: preserve only minorities supported across opposite neighbouring
 * cells. This is geometric evidence, not semantic eye/highlight recognition. */
export async function sampleProtectedStructure(source, width, height, { signal, blockSize = 2048 } = {}) {
  check(signal);
  if (width * height > PERCEPTUAL_WORK_LIMITS.samplingFeatureCells) {
    await yieldTask(); check(signal);
    return { rgba: downsample(source.data, source.width, source.height, width, height, 'dominant'),
      diagnostics: { automaticGridDetection: false, protectedCells: 0,
        protectionSkipped: 'sampling-feature-cell-budget',
        samplingFeatureCellLimit: PERCEPTUAL_WORK_LIMITS.samplingFeatureCells } };
  }
  const cells = new Array(width * height), rgba = new Float32Array(width * height * 4);
  let scannedPixels = 0;
  for (let index = 0; index < cells.length; index++) {
    if (index % blockSize === 0) { await yieldTask(); check(signal); }
    const x = index % width, y = Math.floor(index / width);
    const x0 = Math.min(source.width - 1, Math.floor(x * source.width / width));
    const y0 = Math.min(source.height - 1, Math.floor(y * source.height / height));
    const x1 = Math.min(source.width, Math.max(x0 + 1, Math.floor((x + 1) * source.width / width)));
    const y1 = Math.min(source.height, Math.max(y0 + 1, Math.floor((y + 1) * source.height / height)));
    const trackRuns = (x1 - x0) * (y1 - y0) <= PERCEPTUAL_WORK_LIMITS.samplingFeatureTilePixels;
    const bins = new Map(); let alpha = 0, opaque = 0;
    for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) {
      if (++scannedPixels % PERCEPTUAL_WORK_LIMITS.sourcePixelYieldBlock === 0) { await yieldTask(); check(signal); }
      const offset = (sy * source.width + sx) * 4, a = source.data[offset + 3];
      alpha += a;
      if (a <= 8) continue;
      opaque++;
      const rgb = Array.from(source.data.subarray(offset, offset + 3));
      const key = rgb.map(v => v >> 5).join(',');
      const bin = bins.get(key) || { count: 0, sum: [0, 0, 0], columns: new Map(),
        lastRow: -1, lastX: -2, rowStart: -1, verticalRuns: [], horizontalRuns: [] };
      bin.count++; for (let c = 0; c < 3; c++) bin.sum[c] += rgb[c];
      // Require an actual uninterrupted run, not merely repeated colour presence
      // in neighbouring cells. Intentionally conservative: bent/diagonal thin
      // features are not recognised by this first experimental sampler.
      if (trackRuns) {
        const column = bin.columns.get(sx);
        const startY = column?.lastY === sy - 1 ? column.startY : sy;
        bin.columns.set(sx, { lastY: sy, startY });
        if (startY === y0 && sy === y1 - 1) bin.verticalRuns.push(sx);
        bin.rowStart = bin.lastRow === sy && bin.lastX === sx - 1 ? bin.rowStart : sx;
        if (bin.rowStart === x0 && sx === x1 - 1) bin.horizontalRuns.push(sy);
        bin.lastRow = sy; bin.lastX = sx;
      }
      bins.set(key, bin);
    }
    const ranked = [...bins.values()].sort((a, b) => b.count - a.count)
      .slice(0, 4).map(bin => ({ rgb: bin.sum.map(v => v / bin.count), share: bin.count / opaque,
        verticalRuns: bin.verticalRuns, horizontalRuns: bin.horizontalRuns }));
    cells[index] = { ranked, alpha: alpha / ((x1 - x0) * (y1 - y0)) };
  }
  let protectedCells = 0;
  const support = (index, minority, direction) => index >= 0 && index < cells.length
    && cells[index].ranked.some(bin => bin.share >= 0.08 && distance(bin.rgb, minority.rgb) <= 24
      && bin[direction].some(position => minority[direction].includes(position)));
  for (let index = 0; index < cells.length; index++) {
    if (index % blockSize === 0) { await yieldTask(); check(signal); }
    const cell = cells[index], dominant = cell.ranked[0];
    if (!dominant) continue;
    const x = index % width, y = Math.floor(index / width);
    let chosen = dominant.rgb;
    for (const minority of cell.ranked.slice(1, 4)) {
      if (minority.share < 0.08 || minority.share > 0.45 || distance(minority.rgb, chosen) < 48) continue;
      const vertical = minority.verticalRuns.length && y > 0 && y + 1 < height
        && support(index - width, minority, 'verticalRuns') && support(index + width, minority, 'verticalRuns');
      const horizontal = minority.horizontalRuns.length && x > 0 && x + 1 < width
        && support(index - 1, minority, 'horizontalRuns') && support(index + 1, minority, 'horizontalRuns');
      if (vertical || horizontal) { chosen = minority.rgb; protectedCells++; break; }
    }
    rgba.set([...chosen, cell.alpha], index * 4);
  }
  check(signal);
  return { rgba, diagnostics: { automaticGridDetection: false, protectedCells,
    continuityEvidence: 'uninterrupted-axis-run-and-opposite-neighbour-support', minimumMinorityCoverage: 0.08,
    semanticDetailRecognition: false } };
}

/** Conservative region recolouring. Exact sampled RGB connected components avoid
 * inventing object semantics or spreading one correction to unrelated regions.
 * A correction must reduce collapsed/reversed source-L relations without
 * worsening any already satisfied important relation. */
export async function preserveValueRelations(rgba, width, height, grid, palette,
  { signal, blockSize = 2048, maxColors, protectedIndices } = {}) {
  const total = width * height, ids = new Int32Array(total).fill(-1), groups = [];
  const queue = new Int32Array(total), labCache = new Map();
  const sourceKey = i => `${rgba[i * 4]},${rgba[i * 4 + 1]},${rgba[i * 4 + 2]}`;
  const at = i => grid[Math.floor(i / width)][i % width];
  const lab = rgb => {
    const key = rgb.join(',');
    if (!labCache.has(key)) labCache.set(key, rgbToLab(rgb));
    return labCache.get(key);
  };
  for (let index = 0; index < total; index++) {
    if (index % blockSize === 0) { await yieldTask(); check(signal); }
    if (ids[index] !== -1 || !at(index)) continue;
    const key = sourceKey(index), id = groups.length, members = [];
    let head = 0, tail = 1; queue[0] = index; ids[index] = id;
    while (head < tail) {
      const i = queue[head++]; members.push(i);
      if (head % blockSize === 0) { await yieldTask(); check(signal); }
      const x = i % width, y = Math.floor(i / width);
      for (const n of [x ? i - 1 : -1, x + 1 < width ? i + 1 : -1,
        y ? i - width : -1, y + 1 < height ? i + width : -1]) {
        if (n < 0 || ids[n] !== -1 || !at(n) || sourceKey(n) !== key
          || identity(at(n)) !== identity(at(index))) continue;
        ids[n] = id; queue[tail++] = n;
      }
    }
    const rgb = Array.from(rgba.subarray(index * 4, index * 4 + 3));
    groups.push({ id, members, rgb, lab: lab(rgb), color: at(index), neighbours: new Map() });
    if (groups.length > PERCEPTUAL_WORK_LIMITS.valueRegions) {
      check(signal);
      return { changedCells: 0, repairedRegions: 0, relationSkipped: 'connected-region-budget',
        valueRegionLimit: PERCEPTUAL_WORK_LIMITS.valueRegions };
    }
  }
  for (let i = 0; i < total; i++) {
    if (i % blockSize === 0) { await yieldTask(); check(signal); }
    if (ids[i] < 0) continue;
    for (const n of [i % width + 1 < width ? i + 1 : -1, i + width < total ? i + width : -1]) {
      if (n < 0 || ids[n] < 0 || ids[n] === ids[i]) continue;
      const a = groups[ids[i]], b = groups[ids[n]];
      if (Math.abs(a.lab[0] - b.lab[0]) < 6) continue;
      a.neighbours.set(b.id, (a.neighbours.get(b.id) || 0) + 1);
      b.neighbours.set(a.id, (b.neighbours.get(a.id) || 0) + 1);
    }
  }
  const counts = new Map(); let opaque = 0;
  for (const group of groups) { const key = identity(group.color);
    counts.set(key, (counts.get(key) || 0) + group.members.length); opaque += group.members.length; }
  const available = palette.filter(color => color.available !== false).map((color, order) => ({ color, order, lab: lab(color.rgb) }));
  const relationLoss = (group, color) => {
    const l = lab(color.rgb)[0]; let loss = 0; const perEdge = new Map();
    for (const [id, boundary] of group.neighbours) {
      const neighbour = groups[id], expected = group.lab[0] - neighbour.lab[0];
      const actual = (l - lab(neighbour.color.rgb)[0]) * Math.sign(expected);
      const deficit = Math.max(0, Math.min(4, Math.abs(expected) * 0.4) - actual);
      perEdge.set(id, deficit); loss += deficit * boundary;
    }
    return { loss, perEdge };
  };
  let changedCells = 0, repairedRegions = 0;
  const maxChangedCells = Math.floor(opaque * 0.25), alternatives = new Map();
  let processedGroups = 0;
  for (const group of [...groups].sort((a, b) => a.members.length - b.members.length || a.id - b.id)) {
    if (processedGroups++ % 64 === 0) { await yieldTask(); check(signal); }
    if (protectedIndices && group.members.some(index => protectedIndices[index])) continue;
    if (!group.neighbours.size || changedCells + group.members.length > maxChangedCells) continue;
    const original = relationLoss(group, group.color);
    if (original.loss <= 0) continue;
    const baseDistance = deltaE2000(group.lab, lab(group.color.rgb));
    const key = group.rgb.join(',');
    if (!alternatives.has(key)) alternatives.set(key, available.map(entry => ({ ...entry,
      distance: deltaE2000(group.lab, entry.lab) })).sort((a, b) => a.distance - b.distance || a.order - b.order).slice(0, 4));
    const ranked = [];
    for (const alternative of alternatives.get(key)) {
      if (identity(alternative.color) === identity(group.color) || alternative.distance > 12
        || alternative.distance > baseDistance + 3) continue;
      const oldKey = identity(group.color), newKey = identity(alternative.color);
      const nextSize = counts.size + Number(!counts.has(newKey)) - Number(counts.get(oldKey) === group.members.length);
      if (maxColors !== undefined && nextSize > maxColors) continue;
      const next = relationLoss(group, alternative.color);
      if (next.loss >= original.loss || [...next.perEdge].some(([id, loss]) => loss > original.perEdge.get(id) + 1e-8)) continue;
      ranked.push({ ...alternative, loss: next.loss });
    }
    ranked.sort((a, b) => a.loss - b.loss || a.distance - b.distance || a.order - b.order);
    if (!ranked.length) continue;
    const chosen = structuredClone(ranked[0].color), oldKey = identity(group.color), newKey = identity(chosen);
    const remaining = counts.get(oldKey) - group.members.length;
    if (remaining) counts.set(oldKey, remaining); else counts.delete(oldKey);
    counts.set(newKey, (counts.get(newKey) || 0) + group.members.length);
    group.color = chosen;
    for (const i of group.members) grid[Math.floor(i / width)][i % width] = chosen;
    changedCells += group.members.length; repairedRegions++;
  }
  check(signal);
  return { changedCells, repairedRegions, maximumChangedFraction: 0.25,
    maximumExtraDeltaE: 3, maximumAbsoluteDeltaE: 12, minimumSourceLightnessDifference: 6,
    relationPolicy: 'reduce-collapse-without-worsening-other-important-neighbours' };
}
