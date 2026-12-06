import { referenceFor, buildReference, downsampleSource, measureGrid, hasBoundary } from './quality-metrics.mjs';
import { adjustSampledRgba, hasSourceAdjustments } from './source-adjustment-math.mjs';
import { validateCandidate } from './optimization-candidate.mjs';
import { STRUCTURE_CANDIDATES } from '../smart-preprocessing/lab/structure-candidates.mjs';
import { paletteIdOf } from './palette-identity.js';

// No calibrated photographic/semantic evidence: NEVER proactively recommend.
export const BACKGROUND_RECOMMENDATION_ALLOWLIST = Object.freeze([]);
const key = cell => cell === null ? null : JSON.stringify([paletteIdOf(cell), cell.code, cell.rgb]);
const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function topology(grid) {
  const height = grid.length, width = grid[0].length, length = width * height;
  const keys = grid.flat().map(key), counts = new Map(), components = new Map();
  let filled = 0, boundaryCells = 0;
  for (let i = 0; i < length; i++) if (keys[i] !== null) {
    filled++; counts.set(keys[i], (counts.get(keys[i]) ?? 0) + 1);
    if (hasBoundary(grid, i % width, Math.floor(i / width))) boundaryCells++;
  }
  const visited = new Uint8Array(length), queue = new Uint32Array(length);
  for (let i = 0; i < length; i++) {
    if (visited[i] || keys[i] === null) continue;
    const own = keys[i]; let head = 0, tail = 1; queue[0] = i; visited[i] = 1;
    components.set(own, (components.get(own) ?? 0) + 1);
    while (head < tail) {
      const index = queue[head++], x = index % width, y = Math.floor(index / width);
      for (const [dx, dy] of offsets) {
        const nx = x + dx, ny = y + dy, next = ny * width + nx;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height || visited[next] || keys[next] !== own) continue;
        visited[next] = 1; queue[tail++] = next;
      }
    }
  }
  const rareLimit = Math.max(2, Math.floor(filled * 0.01));
  return { keys, counts, components, filled, boundaryCells, rareLimit };
}
const summary = value => ({ filledCells: value.filled, boundaryCells: value.boundaryCells,
  rareColorThreshold: value.rareLimit, colorCounts: Object.fromEntries(value.counts),
  componentsByColor: Object.fromEntries(value.components) });

/** Expensive reference/topology work belongs to the dedicated background worker.
 * B4's box-source reference is reused as a proxy, not semantic ground truth. */
export function prepareOptimizationQuality(source, baselineGrid, { sourceAdjustments } = {}) {
  const height = baselineGrid?.length, width = baselineGrid?.[0]?.length;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
    || width > 500 || height > 500 || baselineGrid.some(row => !Array.isArray(row) || row.length !== width))
    throw new TypeError('质量评估需要有效的正式作品网格');
  if (!Number.isInteger(source?.width) || !Number.isInteger(source?.height) || source.width < 1 || source.height < 1
    || source.width * source.height > 4_000_000 || !(source.data instanceof Uint8Array || source.data instanceof Uint8ClampedArray)
    || source.data.length !== source.width * source.height * 4) throw new TypeError('质量评估源图无效');
  const snapshot = structuredClone(baselineGrid);
  let reference;
  if (hasSourceAdjustments(sourceAdjustments)) {
    const original = downsampleSource(source, width, height), rgba = new Float32Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const cell = original[y][x], offset = (y * width + x) * 4;
      if (cell) rgba.set([...cell.rgb, 255], offset);
    }
    const adjusted = adjustSampledRgba(rgba, width, height, sourceAdjustments);
    reference = buildReference(original.map((row, y) => row.map((cell, x) => {
      const offset = (y * width + x) * 4;
      return cell ? { ...cell, rgb: Array.from(adjusted.subarray(offset, offset + 3)) } : null;
    })));
  } else reference = referenceFor(source, width, height);
  return { width, height, baselineGrid: snapshot, reference,
    baselineMetrics: measureGrid(snapshot, reference), baselineTopology: topology(snapshot) };
}

export function assessOptimizationCandidate(candidate, { prepared, identity, palette, maxColors } = {}) {
  const invalid = reasons => ({ status: 'invalid', metrics: {}, reasons, recommendable: false });
  if (!prepared?.reference || !prepared.baselineGrid) return invalid(['missing-prepared-reference']);
  const validation = validateCandidate(candidate, { identity, width: prepared.width, height: prepared.height,
    palette, maxColors, baselineGrid: prepared.baselineGrid });
  if (!validation.valid) return invalid(validation.errors);
  if (!STRUCTURE_CANDIDATES.some(entry => entry.id === candidate.algorithm.id && entry.version === candidate.algorithm.version))
    return invalid(['unregistered-algorithm-version']);
  const baseline = prepared.baselineMetrics, measured = measureGrid(candidate.grid, prepared.reference);
  const before = prepared.baselineTopology, after = topology(candidate.grid);
  const reasons = []; let changedCells = 0, rarePositionsChanged = 0, lostBoundaryCells = 0;
  const disappearedRareColors = [], splitColors = [];
  for (let i = 0; i < before.keys.length; i++) {
    if (before.keys[i] !== after.keys[i]) {
      changedCells++;
      if (before.keys[i] !== null && before.counts.get(before.keys[i]) <= before.rareLimit) rarePositionsChanged++;
    }
    const x = i % prepared.width, y = Math.floor(i / prepared.width);
    if (hasBoundary(prepared.baselineGrid, x, y) && !hasBoundary(candidate.grid, x, y)) lostBoundaryCells++;
  }
  for (const [color, count] of before.counts) {
    if (count <= before.rareLimit && !after.counts.has(color)) disappearedRareColors.push(color);
    if ((after.components.get(color) ?? 0) > before.components.get(color)) splitColors.push(color);
  }
  if (rarePositionsChanged) reasons.push('rare-baseline-region-changed');
  if (disappearedRareColors.length) reasons.push('rare-baseline-color-disappeared');
  if (splitColors.length) reasons.push('baseline-color-components-split');
  if (lostBoundaryCells > Math.max(1, Math.floor(before.boundaryCells * 0.02))) reasons.push('baseline-outline-continuity-loss');
  // Independent gates, deliberately NOT one weighted aesthetic score.
  for (const name of ['perceptualError', 'tonalError', 'neutralError', 'skinError']) {
    if (baseline[name] !== null && measured[name] !== null && measured[name] > baseline[name] + 0.5) reasons.push(`${name}-regression`);
  }
  for (const name of ['edgeRetention', 'detailRetention', 'flatAreaStability']) {
    if (baseline[name] !== null && measured[name] !== null && measured[name] < baseline[name] - 0.01) reasons.push(`${name}-regression`);
  }
  if (measured.fragmentation > baseline.fragmentation * 1.2 + 1) reasons.push('fragmentation-regression');
  const metrics = { baseline, candidate: measured, changedCells,
    topology: { baseline: summary(before), candidate: summary(after), rarePositionsChanged,
      disappearedRareColors, splitColors, lostBoundaryCells },
    semanticDetailDetector: false, referenceKind: 'shared-b4-box-source-proxy' };
  if (reasons.length) return { status: 'degraded', metrics, reasons, recommendable: false };
  if (!changedCells) return { status: 'unconfirmed', metrics, reasons: ['identical-formal-matrix'], recommendable: false };
  const improved = ['perceptualError', 'tonalError', 'neutralError', 'skinError'].some(name =>
    baseline[name] !== null && measured[name] !== null && measured[name] < baseline[name] - 0.05)
    || ['edgeRetention', 'detailRetention', 'flatAreaStability'].some(name =>
      baseline[name] !== null && measured[name] !== null && measured[name] > baseline[name] + 0.001);
  return { status: improved ? 'comparable' : 'unconfirmed', metrics,
    reasons: [improved ? 'manual-comparison-only-uncalibrated' : 'quality-difference-unconfirmed'], recommendable: false };
}
