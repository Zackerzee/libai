import { downsample } from '../src/algorithms/pindou-full/quantize.mjs';
import { samplePixelArtFixer } from '../smart-preprocessing/pixel-art-fixer-sampler.mjs';
import { createPaletteEngine } from '../smart-preprocessing/palette-engine.mjs';
import { STRUCTURE_CANDIDATES } from '../smart-preprocessing/lab/structure-candidates.mjs';
import { adjustSampledRgba, hasSourceAdjustments } from './source-adjustment-math.mjs';
import { sampleProtectedStructure, preserveValueRelations, preserveBaselineAccents } from './perceptual-structure.mjs';

export const OPTIMIZATION_ALGORITHM_LIMITS = Object.freeze({ maxSourcePixels: 4_000_000,
  maxTargetPixels: 250_000, maxTargetSide: 500, mappingBlockSize: 2048 });
function cancelled(signal) {
  if (signal?.aborted) { const error = new Error('后台优化已取消'); error.name = 'AbortError'; throw error; }
}
const yieldTask = () => new Promise(resolve => setTimeout(resolve, 0));
function limitsFor(budget) {
  const limits = { ...OPTIMIZATION_ALGORITHM_LIMITS, ...budget };
  for (const key of Object.keys(OPTIMIZATION_ALGORITHM_LIMITS)) {
    if (!Number.isInteger(limits[key]) || limits[key] < 1
      || limits[key] > OPTIMIZATION_ALGORITHM_LIMITS[key]) throw new RangeError(`无效资源预算：${key}`);
  }
  return limits;
}
function validate(source, width, height, palette, baselineGrid, maxColors, limits) {
  if (!Number.isInteger(source?.width) || !Number.isInteger(source?.height) || source.width < 1 || source.height < 1
    || source.width * source.height > limits.maxSourcePixels
    || !(source.data instanceof Uint8Array || source.data instanceof Uint8ClampedArray)
    || source.data.length !== source.width * source.height * 4) throw new RangeError('源图必须为资源预算内的 RGBA 数据');
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
    || width > limits.maxTargetSide || height > limits.maxTargetSide || width * height > limits.maxTargetPixels)
    throw new RangeError('目标尺寸超出后台优化预算');
  if (!Array.isArray(baselineGrid) || baselineGrid.length !== height
    || baselineGrid.some(row => !Array.isArray(row) || row.length !== width || row.some(cell => cell === undefined)))
    throw new TypeError('正式作品网格与目标尺寸不一致');
  if (!Array.isArray(palette) || !palette.length || palette.some(color => !color || typeof color.code !== 'string'
    || !color.code || !Array.isArray(color.rgb) || color.rgb.length !== 3
    || color.rgb.some(v => !Number.isFinite(v) || v < 0 || v > 255))) throw new TypeError('真实色板数据无效');
  if (!palette.some(color => color.available !== false)) throw new TypeError('没有可用真实色号');
  if (maxColors !== undefined && (!Number.isInteger(maxColors) || maxColors < 1)) throw new RangeError('颜色预算无效');
}

/** Worker-only expensive phases are synchronous upstream code; AbortSignal is
 * checked between phases and mapping blocks, NOT claimed to interrupt them. */
export async function runOptimizationAlgorithm({ algorithmId, source, width, height, palette,
  baselineGrid, maxColors, signal, resourceBudget, options = {} } = {}) {
  const started = performance.now();
  const algorithm = STRUCTURE_CANDIDATES.find(entry => entry.id === algorithmId);
  if (!algorithm) throw new RangeError('未知后台结构算法');
  const limits = limitsFor(resourceBudget);
  validate(source, width, height, palette, baselineGrid, maxColors, limits);
  cancelled(signal);
  await yieldTask(); cancelled(signal);
  let rgba, samplerDiagnostics;
  if (algorithmId === 'structure-protected-v1') {
    const result = await sampleProtectedStructure(source, width, height,
      { signal, blockSize: limits.mappingBlockSize });
    rgba = result.rgba; samplerDiagnostics = result.diagnostics;
  } else if (algorithmId === 'region-edge-v1' || algorithmId === 'value-relations-v1') {
    const dominant = downsample(source.data, source.width, source.height, width, height, 'dominant');
    cancelled(signal); await yieldTask(); cancelled(signal);
    const edge = downsample(source.data, source.width, source.height, width, height, 'edge');
    // Dominant is stable inside flat regions; retain upstream edge averaging for
    // thin minorities rather than unconditionally deleting a narrow line.
    rgba = edge;
    let dominantCells = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      if (Math.max(Math.abs(dominant[i] - edge[i]), Math.abs(dominant[i + 1] - edge[i + 1]),
        Math.abs(dominant[i + 2] - edge[i + 2])) <= 8) {
        for (let c = 0; c < 3; c++) rgba[i + c] = dominant[i + c];
        dominantCells++;
      }
    }
    samplerDiagnostics = { dominantCells, automaticGridDetection: false,
      upstreamEdgePixelCapPerCell: 256, flatRegionRgbTolerance: 8 };
  } else if (algorithmId === 'fixed-two-stage-v1') {
    const result = samplePixelArtFixer(source, width, height, { runtime: null, alphaThreshold: 8 });
    rgba = result.rgba; samplerDiagnostics = result.diagnostics;
  } else throw new RangeError('未实现后台结构算法');
  cancelled(signal); await yieldTask(); cancelled(signal);
  if (hasSourceAdjustments(options.sourceAdjustments)) {
    // Formal V2 applies adjustments after sampling, never to the source first.
    // Its sampled colors are opaque/null; keep sharpening alpha weights binary.
    rgba = new Float32Array(rgba);
    for (let i = 3; i < rgba.length; i += 4) rgba[i] = rgba[i] > 8 ? 255 : 0;
    rgba = adjustSampledRgba(rgba, width, height, options.sourceAdjustments);
  }
  // Never expose sampler's temporary structural colors as real bead colors.
  const engine = createPaletteEngine(palette);
  const grid = Array.from({ length: height }, () => Array(width).fill(null));
  const clonedColors = new Map(), used = new Set();
  let transparencyMismatchCount = 0, baselineTransparentCount = 0;
  for (let index = 0; index < width * height; index++) {
    if (index % limits.mappingBlockSize === 0) { await yieldTask(); cancelled(signal); }
    const y = Math.floor(index / width), x = index % width, offset = index * 4;
    if (baselineGrid[y][x] === null) { baselineTransparentCount++; continue; }
    if (rgba[offset + 3] <= 8) { transparencyMismatchCount++; continue; }
    const match = engine.match([rgba[offset], rgba[offset + 1], rgba[offset + 2]]);
    if (!match) throw new Error('真实色号匹配失败');
    if (!clonedColors.has(match)) clonedColors.set(match, structuredClone(match));
    grid[y][x] = clonedColors.get(match);
    used.add(`${match.paletteId ?? ''}\u0000${match.code}`);
  }
  let protectedIndices;
  if (algorithmId === 'structure-protected-v1' || algorithmId === 'value-relations-v1') {
    const accents = await preserveBaselineAccents(source, width, height, grid, baselineGrid, palette,
      { signal, blockSize: limits.mappingBlockSize });
    protectedIndices = accents.protectedIndices;
    samplerDiagnostics.baselineAccents = accents.diagnostics;
  }
  if (algorithmId === 'value-relations-v1') {
    samplerDiagnostics.valueRelations = await preserveValueRelations(rgba, width, height, grid, palette,
      { signal, blockSize: limits.mappingBlockSize, maxColors, protectedIndices });
  }
  if (protectedIndices) {
    used.clear();
    transparencyMismatchCount = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const color = grid[y][x];
      if (color) used.add(`${color.paletteId ?? ''}\u0000${color.code}`);
      else if (baselineGrid[y][x] !== null) transparencyMismatchCount++;
    }
  }
  cancelled(signal);
  return { algorithm: { id: algorithm.id, version: algorithm.version }, width, height, grid,
    elapsedMs: performance.now() - started,
    diagnostics: { ...samplerDiagnostics, upstreamRevision: algorithm.upstreamRevision,
      usedColors: used.size, maxColors: maxColors ?? null,
      colorBudgetExceeded: maxColors !== undefined && used.size > maxColors,
      baselineTransparentCount, transparencyMismatchCount,
      isolatedPixelCleanup: false, paletteMapping: 'existing-ciede2000-palette-engine',
      cancellation: 'between-phases-and-mapping-blocks; terminate-dedicated-worker-for-sync-sampler' } };
}
