/** Native-resolution analysis stays off the UI thread; cancellation terminates work. */
export async function analyzePixelGrid(source, { signal, reconstruct = false } = {}) {
  signal?.throwIfAborted();
  if (typeof Worker !== 'function' || typeof createImageBitmap !== 'function') return null;
  const blob = source instanceof Blob ? source : await fetch(source, { signal }).then(response => {
    if (!response.ok) throw new Error('无法读取网格分析图片');
    return response.blob();
  });
  const bitmap = await createImageBitmap(blob);
  if (signal?.aborted) { bitmap.close(); signal.throwIfAborted(); }
  let worker;
  try { worker = new Worker(new URL('./pixel-grid.worker.mjs?v=20261206-grid', import.meta.url), { type: 'module' }); }
  catch (error) { bitmap.close(); throw error; }
  return new Promise((resolve, reject) => {
    const finish = (fn, value) => { clearTimeout(timer); signal?.removeEventListener('abort', abort); worker.terminate(); fn(value); };
    const abort = () => finish(reject, signal.reason || new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(() => finish(reject, new Error('像素网格分析超时')), 30_000);
    signal?.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => data.error ? finish(reject, new Error(data.error)) : finish(resolve, data);
    worker.onerror = error => finish(reject, new Error(error.message || '网格分析失败'));
    try { worker.postMessage({ bitmap, reconstruct }, [bitmap]); }
    catch (error) { bitmap.close(); finish(reject, error); }
  });
}
