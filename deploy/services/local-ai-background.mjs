/** On-demand local inference. Terminating the worker also cancels model downloads. */
export function createLocalAIBackground({ createWorker = () => new Worker(new URL('./local-ai-background.worker.mjs', import.meta.url), { type: 'module' }) } = {}) {
  let worker = null, active = null, sequence = 0;
  function cancel() {
    sequence++;
    worker?.terminate();
    worker = null;
    if (active) {
      active.cleanup();
      active.reject(new DOMException('已取消抠图', 'AbortError'));
      active = null;
    }
  }
  async function remove(blob, { signal, onProgress = () => {} } = {}) {
    if (!(blob instanceof Blob) || !blob.type.startsWith('image/')) throw new TypeError('请选择有效图片');
    if (signal?.aborted) throw new DOMException('已取消抠图', 'AbortError');
    if (active) cancel();
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const cleanup = () => signal?.removeEventListener('abort', cancel);
      const fail = error => {
        cleanup();
        active = null;
        worker?.terminate();
        worker = null;
        reject(error);
      };
      active = { reject, cleanup };
      signal?.addEventListener('abort', cancel, { once: true });
      const begin = device => {
        try {
          worker ||= createWorker();
          worker.onmessage = ({ data }) => {
            if (data.id !== id || id !== sequence) return;
            if (data.type === 'progress') { onProgress(data.progress); return; }
            if (data.type === 'fallback-required') {
              worker.terminate();
              worker = null;
              onProgress({ stage: 'fallback' });
              begin('wasm');
              return;
            }
            if (data.type !== 'result') { fail(new Error(data.message || '本地抠图失败')); return; }
            cleanup();
            active = null;
            resolve(data.blob);
          };
          worker.onerror = event => {
            if (id === sequence) fail(new Error(event.message || '本地抠图加载失败'));
          };
          worker.postMessage({ id, blob, device });
        } catch (error) { fail(error); }
      };
      begin();
    });
  }
  return { remove, cancel, dispose: cancel };
}
