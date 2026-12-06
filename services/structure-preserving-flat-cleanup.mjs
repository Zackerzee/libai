import { rgbToLab, deltaE2000 } from '../smart-preprocessing/palette-engine.mjs';
import { paletteIdOf } from './palette-identity.js';

/**
 * Experimental, opt-in cleanup plan for isolated, low-contrast cells inside flat
 * regions. It never mutates the grid, invents a color, changes transparency or
 * chains decisions through its own output. Callers own applying/undoing changes.
 *
 * This is not a semantic skin detector: intentional subtle details that cannot
 * be distinguished from noise should be supplied through isProtected(x, y).
 * Extra working storage is bounded by distinct color identities plus changes.
 */
export function planFlatRegionCleanup(grid, {
  radius = 1,
  maxDeltaE = 9,
  flatDeltaE = 12,
  minMajority = .7,
  darkLightness = 35,
  highlightLightness = 94,
  isLocked = () => false,
  isProtected = () => false,
} = {}) {
  if (!Array.isArray(grid)) throw new TypeError('清理需要真实色号网格');
  if (!Number.isInteger(radius) || radius < 1 || radius > 2) throw new RangeError('清理邻域半径需要为 1 或 2');
  if (![maxDeltaE, flatDeltaE].every(value => Number.isFinite(value) && value > 0 && value <= 20) ||
      !Number.isFinite(minMajority) || minMajority < .5 || minMajority > 1 ||
      !Number.isFinite(darkLightness) || darkLightness < 0 || darkLightness > 100 ||
      !Number.isFinite(highlightLightness) || highlightLightness < darkLightness || highlightLightness > 100) {
    throw new RangeError('清理阈值无效');
  }
  if (typeof isLocked !== 'function' || typeof isProtected !== 'function') throw new TypeError('保护条件需要为函数');
  const height = grid.length, width = grid[0]?.length ?? 0;
  if (grid.some(row => !Array.isArray(row) || row.length !== width)) throw new TypeError('清理网格需要为矩形');
  const labs = new WeakMap();
  const labOf = color => {
    if (!color || !paletteIdOf(color) || !Array.isArray(color.rgb) || color.rgb.length !== 3 ||
        !color.rgb.every(value => Number.isFinite(value) && value >= 0 && value <= 255)) return null;
    let value = labs.get(color);
    if (!value) { value = rgbToLab(color.rgb); labs.set(color, value); }
    return value;
  };
  const changes = [];
  const neighborhoodSize = (radius * 2 + 1) ** 2 - 1;
  let inspected = 0;
  for (let y = radius; y < height - radius; y++) {
    for (let x = radius; x < width - radius; x++) {
      const before = grid[y][x], ownLab = labOf(before);
      if (!ownLab || ownLab[0] <= darkLightness || ownLab[0] >= highlightLightness ||
          isLocked(x, y) || isProtected(x, y)) continue;
      inspected++;
      const ownId = paletteIdOf(before), votes = new Map();
      let valid = true;
      for (let dy = -radius; dy <= radius && valid; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (!dx && !dy) continue;
          const color = grid[y + dy][x + dx], lab = labOf(color);
          // A hole or a high-contrast neighbor marks a boundary, not a flat region.
          if (!lab || deltaE2000(ownLab, lab) > flatDeltaE ||
              (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && paletteIdOf(color) === ownId)) {
            valid = false;
            break;
          }
          const id = paletteIdOf(color), previous = votes.get(id);
          if (previous) previous.count++;
          else votes.set(id, { color, lab, count: 1 });
        }
      }
      if (!valid) continue;
      let winner = null;
      for (const vote of votes.values()) if (!winner || vote.count > winner.count) winner = vote;
      if (!winner || winner.count < Math.ceil(neighborhoodSize * minMajority) ||
          paletteIdOf(winner.color) === ownId || deltaE2000(ownLab, winner.lab) > maxDeltaE) continue;
      // Different minority neighbors may still form an edge through this window.
      if ([...votes.values()].some(vote => deltaE2000(winner.lab, vote.lab) > flatDeltaE)) continue;
      changes.push({ x, y, before, after: winner.color });
    }
  }
  return {
    changes,
    diagnostics: { algorithm: 'structure-preserving-flat-cleanup-v1', inspected, changed: changes.length, radius,
      maxDeltaE, flatDeltaE, minMajority, policy: 'isolated-low-contrast-interior-only' },
  };
}

/**
 * Experimental structure-preserving fusion with an independently produced color
 * candidate. The supplied palette (or source-grid palette when omitted) is the
 * authority: candidates must use one of its identities with exactly its RGB.
 * It is a color replacement plan only; no cells are added, removed or moved.
 */
export function planStructurePreservingFusion(grid, candidate, {
  palette = null,
  darkLightness = 45,
  highlightLightness = 94,
  highlightChroma = 18,
  maxLightnessSpan = 24,
  flatDeltaE = 16,
  maxDeltaE = 12,
  isLocked = () => false,
  isProtected = () => false,
} = {}) {
  if (!Array.isArray(grid) || !Array.isArray(candidate)) throw new TypeError('融合需要两个真实色号网格');
  const height = grid.length, width = grid[0]?.length ?? 0;
  if (candidate.length !== height || grid.some(row => !Array.isArray(row) || row.length !== width) ||
      candidate.some(row => !Array.isArray(row) || row.length !== width)) throw new TypeError('融合网格尺寸不匹配');
  if (![darkLightness, highlightLightness, highlightChroma, maxLightnessSpan, flatDeltaE, maxDeltaE]
      .every(value => Number.isFinite(value) && value >= 0) || darkLightness > highlightLightness || highlightLightness > 100 ||
      highlightChroma > 150 || maxLightnessSpan > 100 || flatDeltaE > 30 || maxDeltaE > 30 ||
      typeof isLocked !== 'function' || typeof isProtected !== 'function') throw new RangeError('融合保护条件无效');
  const validColor = color => color && paletteIdOf(color) && Array.isArray(color.rgb) && color.rgb.length === 3 &&
    color.rgb.every(value => Number.isFinite(value) && value >= 0 && value <= 255);
  const sameRGB = (a, b) => a.rgb.every((value, index) => value === b.rgb[index]);
  const canonical = new Map();
  const register = color => {
    if (!validColor(color)) throw new TypeError('融合色号无效');
    const id = paletteIdOf(color), existing = canonical.get(id);
    if (existing && !sameRGB(existing, color)) throw new TypeError('同一色号的 RGB 不一致');
    if (!existing) canonical.set(id, color);
  };
  if (palette != null && !Array.isArray(palette)) throw new TypeError('融合色板无效');
  if (palette) for (const color of palette) register(color);
  else for (const row of grid) for (const color of row) if (color != null) register(color);
  const verify = color => {
    if (color == null) return;
    const actual = validColor(color) && canonical.get(paletteIdOf(color));
    if (!actual || !sameRGB(actual, color)) throw new TypeError('融合候选不属于真实色板');
  };
  for (const row of grid) for (const color of row) verify(color);
  for (const row of candidate) for (const color of row) verify(color);
  const labs = new Map(), distances = new Map();
  const labOf = color => {
    const id = paletteIdOf(color);
    if (!labs.has(id)) labs.set(id, rgbToLab(canonical.get(id).rgb));
    return labs.get(id);
  };
  const distance = (left, right) => {
    let a = paletteIdOf(left), b = paletteIdOf(right);
    if (a === b) return 0;
    if (a > b) [a,b] = [b,a];
    let row = distances.get(a);
    if (!row) {row = new Map();distances.set(a,row);}
    if (!row.has(b)) row.set(b,deltaE2000(labOf(left),labOf(right)));
    return row.get(b);
  };
  const changes = [];
  let inspected = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const before = grid[y][x], proposed = candidate[y][x];
      if (!before || !proposed || paletteIdOf(before) === paletteIdOf(proposed) || isLocked(x, y) || isProtected(x, y)) continue;
      const ownLab = labOf(before), chroma = Math.hypot(ownLab[1], ownLab[2]);
      if (ownLab[0] < darkLightness || ownLab[0] >= highlightLightness && chroma <= highlightChroma) continue;
      inspected++;
      const after = canonical.get(paletteIdOf(proposed));
      if (distance(before, after) > maxDeltaE) continue;
      let low = ownLab[0], high = ownLab[0], flat = true;
      for (let dy = -1; dy <= 1 && flat; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const neighbor = grid[y + dy][x + dx];
          if (!neighbor) { flat = false; break; }
          const neighborLab = labOf(neighbor);
          low = Math.min(low, neighborLab[0]); high = Math.max(high, neighborLab[0]);
          if (high - low > maxLightnessSpan || distance(before, neighbor) > flatDeltaE) { flat = false; break; }
        }
      }
      if (flat) changes.push({ x, y, before, after });
    }
  }
  return { changes, diagnostics: { algorithm:'structure-preserving-fusion-v1', changed:changes.length, inspected,
    darkLightness, highlightLightness, highlightChroma, maxLightnessSpan, flatDeltaE, maxDeltaE,
    policy:'flat-interior-candidate-only' } };
}
