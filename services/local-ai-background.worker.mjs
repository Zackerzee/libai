// BiRefNet weights MIT: https://huggingface.co/jiabins0303/birefnet-lite-1024-webgpu
const MODEL = 'jiabins0303/birefnet-lite-1024-webgpu';
const REVISION = '1ad01cef0f4101a285c5a3e0bd7f15597d93403f';
// Lower-resolution MIT export keeps WASM intermediates within browser memory.
const CPU_MODEL = 'studioludens/birefnet-lite-512';
const CPU_REVISION = '962e67969ec6acec9c19fab76acee4f5e22e990c';
let runtime, session, backend;
let lastProgressAt = 0;
const progress = (id, detail) => {
  const now = performance.now();
  if (detail.stage === 'download' && detail.percent < 100 && now - lastProgressAt < 120) return;
  lastProgressAt = now;
  postMessage({ id, type: 'progress', progress: detail });
};
async function load(id, device) {
  runtime ||= await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0/dist/transformers.min.js');
  runtime.env.allowLocalModels = false;
  runtime.env.useBrowserCache = true;
  // One worker thread works without requiring cross-origin isolation headers.
  runtime.env.backends.onnx.wasm.numThreads = 1;
  const modelId = device === 'wasm' ? CPU_MODEL : MODEL;
  const revision = device === 'wasm' ? CPU_REVISION : REVISION;
  const options = { revision, device, dtype: 'fp32', model_file_name: device === 'wasm' ? 'model' : 'model_fp16',
    progress_callback: detail => progress(id, { stage: 'download', file: detail.file, percent: detail.progress }) };
  const model = await runtime.AutoModel.from_pretrained(modelId, options);
  try {
    const processor = await runtime.AutoProcessor.from_pretrained(modelId, { revision });
    backend = device; session = { model, processor };
  } catch (error) { await model.dispose(); throw error; }
}
async function infer(image) {
  const { pixel_values } = await session.processor(image);
  try {
    const outputs = await session.model({ input_image: pixel_values });
    const output_image = outputs.output_image || outputs.logits;
    if (!output_image) throw new Error('模型未返回有效蒙版');
    try { return await runtime.RawImage.fromTensor(output_image[0].sigmoid().mul(255).to('uint8')).resize(image.width, image.height); }
    finally { output_image.dispose?.(); }
  } finally { pixel_values.dispose?.(); }
}
self.onmessage = async ({ data: { id, blob, device } }) => {
  try {
    if (!session) {
      progress(id, { stage: 'loading' });
      await load(id, device === 'wasm' || !self.navigator.gpu ? 'wasm' : 'webgpu');
    }
    const image = await runtime.RawImage.fromBlob(blob);
    progress(id, { stage: 'processing', backend });
    const mask = await infer(image);
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0); bitmap.close();
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let index = 0; index < canvas.width * canvas.height; index++) {
      // Keep existing transparency and produce crisp bead-friendly edges.
      pixels.data[index * 4 + 3] = mask.data[index * mask.channels] >= 128 ? pixels.data[index * 4 + 3] : 0;
    }
    context.putImageData(pixels, 0, 0);
    postMessage({ id, type: 'result', blob: await canvas.convertToBlob({ type: 'image/png' }) });
  } catch (error) {
    if (device !== 'wasm' && self.navigator.gpu) { postMessage({ id, type: 'fallback-required' }); return; }
    const detail = error.message || String(error);
    postMessage({ id, type: 'error', message: /^\d+$/.test(detail) ? '设备内存或推理资源不足，请关闭其他页面后重试' : detail });
  }
};
