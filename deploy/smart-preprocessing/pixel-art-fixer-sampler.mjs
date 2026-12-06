// Selected port of Retro-Diffusion/pixel-art-fixer two_stage_pack (MIT).
// See vendor/pixel-art-fixer/PROVENANCE.md for scope and deliberate differences.
import { getPixelArtFixerWasm } from './pixel-art-fixer-wasm.mjs';
const MAX_SOURCE_PIXELS = 4_000_000;
const MAX_TARGET_SIDE = 1000;
const BIN_COUNT = 4096;
const repairCaches = new WeakMap();
const CACHE_BYTES = 32_000_000;

function contentHash(data) {
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data[i], 16777619);
  return hash >>> 0;
}

function repairedSource(runtime, source) {
  let cache = repairCaches.get(runtime);
  if (!cache) { cache = []; repairCaches.set(runtime, cache); }
  const hash = contentHash(source.data);
  const index = cache.findIndex(entry => entry.width === source.width && entry.height === source.height
    && entry.hash === hash && entry.source.every((value, i) => value === source.data[i]));
  if (index >= 0) { const [entry] = cache.splice(index, 1); cache.push(entry); return { ...entry.result, cacheHit: true }; }
  let result;
  try {
    const repaired = runtime.repair(source);
    const { width, height, data, detection } = repaired || {};
    let reason = null;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2
        || width * height > 65536 || width > source.width || height > source.height
        || !(data instanceof Uint8Array || data instanceof Uint8ClampedArray)
        || data.length !== width * height * 4) reason = 'invalid-or-coarse-native-grid';
    else if (!detection || !Number.isFinite(detection.stepX) || !Number.isFinite(detection.stepY)
        || Math.min(detection.stepX, detection.stepY) < 1
        || Math.max(detection.stepX, detection.stepY) < 1.5) reason = 'no-upscaled-grid';
    else if (Math.max(source.width / width, source.height / height) > 64) reason = 'destructive-grid-reduction';
    result = reason ? { reason } : { repaired };
  } catch (error) { result = { reason: 'native-repair-failed', error: String(error?.message || error) }; }
  const entry = { width: source.width, height: source.height, hash, source: source.data.slice(), result };
  cache.push(entry);
  while (cache.length > 2 || cache.reduce((sum, item) => sum + item.source.byteLength + (item.result.repaired?.data.byteLength || 0), 0) > CACHE_BYTES) cache.shift();
  return { ...result, cacheHit: false };
}

/** Full native detection/reconstruction when worker-loaded; legacy fallback stays explicit. */
export function samplePixelArtFixer(source, width, height, options = {}) {
  const alphaThreshold = options.alphaThreshold ?? 8;
  // Validate before hashing/copying or entering WASM; retain the established contract.
  if (!Number.isInteger(source?.width) || !Number.isInteger(source?.height)
      || source.width < 1 || source.height < 1 || source.width * source.height > MAX_SOURCE_PIXELS
      || !(source.data instanceof Uint8Array || source.data instanceof Uint8ClampedArray)
      || source.data.length !== source.width * source.height * 4
      || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
      || width > MAX_TARGET_SIDE || height > MAX_TARGET_SIDE
      || !Number.isFinite(alphaThreshold) || alphaThreshold < 0 || alphaThreshold >= 255) {
    return sampleLegacyPixelArtFixer(source, width, height, { alphaThreshold });
  }
  const runtime = options.runtime === undefined ? getPixelArtFixerWasm() : options.runtime;
  const native = runtime ? repairedSource(runtime, source) : { reason: 'native-runtime-unavailable' };
  if (!native.repaired) {
    const fallback = sampleLegacyPixelArtFixer(source, width, height, { alphaThreshold });
    fallback.diagnostics.fullEngine = { applied: false, reason: native.reason, cacheHit: native.cacheHit ?? false,
      ...(native.error ? { error: native.error } : {}) };
    return fallback;
  }
  const repaired = native.repaired;
  // Shrinking a detected native grid must not point-sample away whole source
  // cells. Reuse established weighted structural voting for the exact target;
  // enlargement alone uses nearest native cells to retain crisp pixel edges.
  const downsampled = width < repaired.width || height < repaired.height
    ? sampleLegacyPixelArtFixer(repaired, width, height, { alphaThreshold }).rgba : null;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const out = (y * width + x) * 4;
    // Alpha belongs to the actual cropped/composited sampling source, not Rust's
    // binary 127 cutoff. Keep the existing strict footprint-majority semantics.
    const x0 = Math.ceil(x * source.width / width), x1 = Math.ceil((x + 1) * source.width / width);
    const y0 = Math.ceil(y * source.height / height), y1 = Math.ceil((y + 1) * source.height / height);
    let visible = 0;
    if (x0 === x1 || y0 === y1) {
      const sx = Math.min(source.width - 1, Math.floor((x + 0.5) * source.width / width));
      const sy = Math.min(source.height - 1, Math.floor((y + 0.5) * source.height / height));
      visible = source.data[(sy * source.width + sx) * 4 + 3] > alphaThreshold ? 1 : 0;
    } else {
      for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++)
        if (source.data[(sy * source.width + sx) * 4 + 3] > alphaThreshold) visible++;
      if (visible <= (x1 - x0) * (y1 - y0) / 2) visible = 0;
    }
    if (!visible) continue;
    const nx = Math.min(repaired.width - 1, Math.floor((x + 0.5) * repaired.width / width));
    const ny = Math.min(repaired.height - 1, Math.floor((y + 0.5) * repaired.height / height));
    const nativePixels = downsampled ?? repaired.data;
    const offset = downsampled ? out : (ny * repaired.width + nx) * 4;
    // Native transparent cells have no reliable RGB; use the original visible
    // source instead of inventing black for semitransparent source pixels.
    if (nativePixels[offset + 3] <= alphaThreshold) {
      const sx = Math.min(source.width - 1, Math.floor((x + 0.5) * source.width / width));
      const sy = Math.min(source.height - 1, Math.floor((y + 0.5) * source.height / height));
      let original = (sy * source.width + sx) * 4;
      if (source.data[original + 3] <= alphaThreshold) {
        original = -1;
        for (let yy = y0; yy < y1 && original < 0; yy++) for (let xx = x0; xx < x1; xx++) {
          const candidate = (yy * source.width + xx) * 4;
          if (source.data[candidate + 3] > alphaThreshold) { original = candidate; break; }
        }
        if (original < 0) continue;
      }
      rgba.set(source.data.subarray(original, original + 3), out);
    } else rgba.set(nativePixels.subarray(offset, offset + 3), out);
    rgba[out + 3] = 255;
  }
  return { rgba, diagnostics: { algorithm: 'pixel-art-fixer-rust-full', automaticGridDetection: true,
    sourceWidth: source.width, sourceHeight: source.height, targetWidth: width, targetHeight: height,
    fullEngine: { applied: true, cacheHit: native.cacheHit, nativeWidth: repaired.width,
      nativeHeight: repaired.height, detection: repaired.detection,
      targetResampling: downsampled ? 'weighted-two-stage' : 'nearest-native' }, paletteMapping: 'downstream-unchanged' } };
}

function keyAt(data, offset) {
  return ((data[offset] >> 4) << 8) | ((data[offset + 1] >> 4) << 4) | (data[offset + 2] >> 4);
}
function distance(a, b) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}
function nearest(point, centers) {
  let winner = 0, best = Infinity;
  for (let i = 0; i < centers.length; i++) {
    const d = distance(point, centers[i]);
    if (d < best) { best = d; winner = i; }
  }
  return winner;
}

/** Explicit-size reconstruction; returns RGBA only, never brand palette identities. */
function sampleLegacyPixelArtFixer(source, width, height, { alphaThreshold = 8 } = {}) {
  const sw = source?.width, sh = source?.height, data = source?.data;
  if (!Number.isInteger(sw) || !Number.isInteger(sh) || sw < 1 || sh < 1 || sw * sh > MAX_SOURCE_PIXELS
      || !(data instanceof Uint8Array || data instanceof Uint8ClampedArray)
      || data.length !== sw * sh * 4) throw new RangeError('Pixel Art Fixer：源图必须是有效 RGBA，最多 400 万像素');
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
      || width > MAX_TARGET_SIDE || height > MAX_TARGET_SIDE) throw new RangeError('Pixel Art Fixer：目标宽高必须为 1–1000 格');
  if (!Number.isFinite(alphaThreshold) || alphaThreshold < 0 || alphaThreshold >= 255)
    throw new RangeError('Pixel Art Fixer：透明阈值必须为 0–254');
  const counts = new Uint32Array(BIN_COUNT);
  const sums = new Float64Array(BIN_COUNT * 3);
  let opaque = 0;
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] <= alphaThreshold) continue;
    const key = keyAt(data, p); counts[key]++; opaque++;
    for (let c = 0; c < 3; c++) sums[key * 3 + c] += data[p + c];
  }
  const points = [];
  let meaningful = 0;
  for (let key = 0; key < BIN_COUNT; key++) if (counts[key]) {
    points.push({ key, count: counts[key], rgb: [0, 1, 2].map(c => sums[key * 3 + c] / counts[key]) });
    if (counts[key] / opaque >= 0.003) meaningful++;
  }
  const k = Math.min(points.length, Math.max(16, Math.min(48, meaningful)));
  const rgba = new Uint8ClampedArray(width * height * 4);
  const diagnostics = { algorithm: 'pixel-art-fixer-two-stage-js-v1',
    upstreamRevision: 'ef376e57e1c272633ca2dbf5f29ec3fcf6596465', sourceWidth: sw, sourceHeight: sh,
    targetWidth: width, targetHeight: height, structureColors: k, histogramBins: points.length,
    maxIterations: 12, automaticGridDetection: false };
  if (!opaque) return { rgba, diagnostics };
  let first = points[0];
  for (const point of points) if (point.count > first.count) first = point;
  let centers = [first.rgb.slice()];
  // Stable farthest-point initialization, ties resolved by ascending bin key.
  while (centers.length < k) {
    let best = null, score = -1;
    for (const point of points) {
      const d = distance(point.rgb, centers[nearest(point.rgb, centers)]);
      if (d > score) { score = d; best = point; }
    }
    centers.push(best.rgb.slice());
  }
  for (let iteration = 0; iteration < 12; iteration++) {
    const totals = Array.from({ length: k }, () => [0, 0, 0, 0]);
    for (const point of points) {
      const total = totals[nearest(point.rgb, centers)];
      for (let c = 0; c < 3; c++) total[c] += point.rgb[c] * point.count;
      total[3] += point.count;
    }
    const next = totals.map((total, i) => total[3] ? total.slice(0, 3).map(v => v / total[3]) : centers[i]);
    const movement = next.reduce((sum, center, i) => sum + distance(center, centers[i]), 0);
    centers = next;
    if (movement <= 0.25) break;
  }
  const labels = new Uint8Array(BIN_COUNT);
  for (const point of points) labels[point.key] = nearest(point.rgb, centers);
  const votes = new Float64Array(k), colors = new Float64Array(k * 3);
  const stepX = sw / width, stepY = sh / height;
  for (let cy = 0; cy < height; cy++) for (let cx = 0; cx < width; cx++) {
    const x0 = Math.ceil(cx * sw / width), x1 = Math.ceil((cx + 1) * sw / width);
    const y0 = Math.ceil(cy * sh / height), y1 = Math.ceil((cy + 1) * sh / height);
    const output = (cy * width + cx) * 4;
    // Native packing leaves holes when enlarged; explicit-size browser contract uses nearest fill.
    if (x0 === x1 || y0 === y1) {
      const p = (Math.min(sh - 1, Math.floor((cy + 0.5) * stepY)) * sw
        + Math.min(sw - 1, Math.floor((cx + 0.5) * stepX))) * 4;
      if (data[p + 3] > alphaThreshold) {
        rgba[output] = data[p]; rgba[output + 1] = data[p + 1]; rgba[output + 2] = data[p + 2]; rgba[output + 3] = 255;
      }
      continue;
    }
    votes.fill(0); colors.fill(0);
    let visible = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const p = (y * sw + x) * 4;
      if (data[p + 3] <= alphaThreshold) continue;
      visible++;
      const label = labels[keyAt(data, p)];
      const wx = Math.max(0, 1 - 2 * Math.abs((x + 0.5 - cx * stepX) / stepX - 0.5));
      const wy = Math.max(0, 1 - 2 * Math.abs((y + 0.5 - cy * stepY) / stepY - 0.5));
      const weight = wx * wy + 1e-4;
      votes[label] += weight;
      for (let c = 0; c < 3; c++) colors[label * 3 + c] += data[p + c] * weight;
    }
    if (visible <= (x1 - x0) * (y1 - y0) / 2) continue;
    let winner = 0;
    for (let label = 1; label < k; label++) if (votes[label] > votes[winner]) winner = label;
    for (let c = 0; c < 3; c++) rgba[output + c] = Math.round(colors[winner * 3 + c] / votes[winner]);
    rgba[output + 3] = 255;
  }
  return { rgba, diagnostics };
}
