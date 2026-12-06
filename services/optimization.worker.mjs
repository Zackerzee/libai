import { runOptimizationAlgorithm } from './optimization-algorithms.mjs';
import { createCandidate } from './optimization-candidate.mjs';
import { prepareOptimizationQuality, assessOptimizationCandidate } from './optimization-quality.mjs';
import { prepareOptimizationSource } from './optimization-source.mjs';
import { decodeOptimizationBaseline } from './optimization-baseline.mjs';

// No remote inputs, inference APIs or main-thread image readbacks.
export function isLocalOptimizationSource(value, origin) {
  if (typeof value !== 'string') return false;
  if (/^data:image\//i.test(value)) return true;
  try {
    const url = new URL(value, origin);
    return url.origin === origin && ['blob:', 'http:', 'https:'].includes(url.protocol);
  } catch { return false; }
}
async function decodeSource(sourceUrl, budget) {
  if (!isLocalOptimizationSource(sourceUrl, self.location.origin)) throw new Error('后台优化只读取本地作品源图');
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') throw new Error('浏览器后台图像能力不可用');
  // The descriptor is trusted foreground evidence, but encoded bytes still
  // have their own cap; a small PNG can contain huge ancillary chunks.
  if (sourceUrl.startsWith('data:') && sourceUrl.length > budget.maxSourceBytes * 4 / 3 + 1024)
    throw new Error('源图编码超过后台内存预算');
  const response = await fetch(sourceUrl, { credentials: 'same-origin', redirect: 'error' });
  if (!response.ok) throw new Error('无法读取本地源图');
  const blob = await boundedOptimizationBlob(response, budget.maxSourceBytes);
  const bitmap = await createImageBitmap(blob);
  try {
    if (bitmap.width * bitmap.height > budget.maxSourcePixels) throw new Error('源图超过后台像素预算');
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  } finally { bitmap.close(); }
}
export async function boundedOptimizationBlob(response, maxBytes) {
  if (Number(response.headers.get('content-length')) > maxBytes) throw new Error('源图超过后台内存预算');
  if (!response.body?.getReader) throw new Error('浏览器不支持有界后台源图读取');
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new Error('源图超过后台内存预算'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return new Blob(chunks, { type: response.headers.get('content-type') || 'application/octet-stream' });
}
export async function executeOptimizationPayload(payload, decode = decodeSource) {
  const { sourceUrl, descriptor, algorithmId, width, height, palette, baselineIndices, maxColors,
    identity, resourceBudget, id } = payload;
  const sourceWidth = descriptor?.sourceSize?.width, sourceHeight = descriptor?.sourceSize?.height;
  if (!Number.isInteger(sourceWidth) || !Number.isInteger(sourceHeight) || sourceWidth < 1 || sourceHeight < 1
    || sourceWidth * sourceHeight > resourceBudget.maxSourcePixels) throw new Error('源图超过后台像素预算');
  if (sourceWidth * sourceHeight * 48 + width * height * 256 > resourceBudget.maxWorkingBytes)
    throw new Error('任务超过后台工作内存预算');
  const baselineGrid = decodeOptimizationBaseline(baselineIndices, width, height, palette);
  const rawSource = await decode(sourceUrl, resourceBudget);
  const source = prepareOptimizationSource(rawSource, descriptor);
  const options = { sourceAdjustments: descriptor.sourceAdjustments };
  const output = await runOptimizationAlgorithm({ algorithmId, source, width, height, palette,
    baselineGrid, maxColors, resourceBudget: { maxSourcePixels: resourceBudget.maxSourcePixels,
      maxTargetPixels: resourceBudget.maxTargetPixels, maxTargetSide: resourceBudget.maxTargetSide }, options });
  const draft = createCandidate({ ...output, id, identity, palette, maxColors });
  const assessment = assessOptimizationCandidate(draft, {
    prepared: prepareOptimizationQuality(source, baselineGrid, options), identity, palette, maxColors });
  // Only detached plain data crosses the worker boundary.
  return { ...draft, status: assessment.status, metrics: assessment.metrics,
    reasons: assessment.reasons, recommendable: false };
}
if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof document === 'undefined') {
  self.onmessage = async ({ data }) => {
    try { self.postMessage({ id: data.id, ok: true, result: await executeOptimizationPayload(data.payload) }); }
    catch (error) { self.postMessage({ id: data.id, ok: false, error: error.message }); }
  };
}
