/** Opt-in raw sampling only: palette matching and cleanup remain owned by V2. */
import { downsample } from '../src/algorithms/pindou-full/quantize.mjs';
import { cellBounds, extractCellFeatures, SamplingMode, SamplingModeIndex } from './sampling-engine-v2.mjs';
import { sourceFlatCellMask } from '../services/structure-preserving-flat-cleanup.mjs';
import { sampleContourLines } from './contour-line-sampler.mjs';
import { samplePixelArtFixer } from './pixel-art-fixer-sampler.mjs';
import { sampleImageToPixel } from './image-to-pixel-sampler.mjs?v=20261110-width-5000';

export const LOCAL_FUSION_SAMPLERS = Object.freeze(['area', 'nearest', 'dominant', 'edge', 'dpid', 'ssim'].map(mode => `fusion-pindou-${mode}`));
export const EXTERNAL_PIXEL_SAMPLERS = Object.freeze(['fusion-pixel-art-fixer','fusion-image-to-pixel','fusion-contour-lines']);
export function isLocalFusionSampler(name) { return LOCAL_FUSION_SAMPLERS.includes(name) || EXTERNAL_PIXEL_SAMPLERS.includes(name); }

export function sampleGridLocalFusion(source, width, height, name, config = {}, { baseSampled = null, cleanFlatInterior = false } = {}) {
  if (!isLocalFusionSampler(name)) throw new RangeError(`Unknown local fusion sampler: ${name}`);
  if (![source?.width, source?.height, width, height].every(n => Number.isInteger(n) && n > 0) || source.data?.length !== source.width * source.height * 4) throw new TypeError('Local fusion sampling requires valid RGBA dimensions');
  const external = EXTERNAL_PIXEL_SAMPLERS.includes(name);
  const alphaThreshold = config.extraction?.alphaThreshold ?? 8;
  const nativeMode = external ? name.slice('fusion-'.length) : name.slice('fusion-pindou-'.length);
  // Native texture default = 100 / 100. No native remap/refine/adjust runs here.
  let baseRgba = null;
  if (name === 'fusion-contour-lines' && baseSampled) {
    if (baseSampled.colors?.length !== height || baseSampled.colors.some(row => row.length !== width)) throw new TypeError('细线底图尺寸无效');
    // Retain the existing sampler's floating RGB values outside the narrow ridge mask.
    baseRgba = new Float64Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const color = baseSampled.colors[y][x];
      if (!color) continue;
      const at = (y * width + x) * 4;
      baseRgba[at] = color.r; baseRgba[at + 1] = color.g; baseRgba[at + 2] = color.b; baseRgba[at + 3] = 255;
    }
  }
  if (baseRgba && cleanFlatInterior && width * height <= 100_000) {
    const flat = sourceFlatCellMask(source, width, height);
    const original = baseRgba;
    baseRgba = original.slice();
    for (let y = 2; y < height - 2; y++) for (let x = 2; x < width - 2; x++) {
      const cell = y * width + x, at = cell * 4;
      if (!flat[cell] || original[at + 3] < 128) continue;
      const values = [[], [], []];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const neighbor = (y + dy) * width + x + dx, offset = neighbor * 4;
        if (!flat[neighbor] || original[offset + 3] < 128) continue;
        if ([0,1,2].some(c => Math.abs(original[offset + c] - original[at + c]) > 32)) continue;
        for (let c = 0; c < 3; c++) values[c].push(original[offset + c]);
      }
      if (values[0].length < 13) continue;
      for (let c = 0; c < 3; c++) {
        values[c].sort((a,b) => a-b);
        baseRgba[at + c] = values[c][Math.floor(values[c].length / 2)];
      }
    }
  }
  const externalResult = external ? (name === 'fusion-contour-lines' ? sampleContourLines : name === 'fusion-pixel-art-fixer' ? samplePixelArtFixer : sampleImageToPixel)(source,width,height,{alphaThreshold,baseRgba}) : null;
  const rgba = externalResult?.rgba ?? downsample(source.data, source.width, source.height, width, height, nativeMode, 1);
  const colors = [], features = [];
  // Cleanup recognizes only the established V2 numeric categories. Advanced
  // native modes use edge-aware cleanup policy; this is not a pixel parity claim.
  const policy = nativeMode === 'nearest' ? [SamplingMode.CENTER, SamplingModeIndex.CENTER]
    : nativeMode === 'dominant' ? [SamplingMode.DOMINANT, SamplingModeIndex.DOMINANT]
    : nativeMode === 'area' ? [SamplingMode.LINEAR_MEAN, SamplingModeIndex.LINEAR_MEAN]
    : [SamplingMode.EDGE_AWARE, SamplingModeIndex.EDGE_AWARE];
  for (let y = 0; y < height; y++) {
    colors[y] = []; features[y] = [];
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const bounds = cellBounds(x, y, source.width, source.height, width, height);
      features[y][x] = extractCellFeatures(source, bounds, config);
      // Null follows native sampled alpha (<= V2 threshold); source evidence
      // retains original bounds. Native nearest may deliberately pick a hole.
      colors[y][x] = rgba[i + 3] <= alphaThreshold ? null : { r: rgba[i], g: rgba[i + 1], b: rgba[i + 2] };
    }
  }
  return { colors, features: baseSampled?.features ?? features, resolvedMode: baseSampled?.resolvedMode ?? policy[0], modeMap: baseSampled?.modeMap ?? new Uint8Array(width * height).fill(policy[1]),
    diagnostics: { id: name, nativeMode, alphaThreshold, alphaPolicy: 'native-sampled-alpha', cleanupPolicy: policy[0], quantization: 'v2-palette-engine-only',
      ...(externalResult ? {external:externalResult.diagnostics,targetWidth:width,targetHeight:height} : {}) } };
}
