// One private, disposable worker. Never fall back to expensive main-thread work.
export function createOptimizationWorkerClient({ WorkerClass = globalThis.Worker,
  url = new URL('./optimization.worker.mjs', import.meta.url), timeoutMs = 8000 } = {}) {
  let active = null, sequence = 0, disposed = false;
  const abortError = message => Object.assign(new Error(message), { name: 'AbortError' });
  const cancel = (reason = '后台优化已取消') => active?.finish(abortError(reason)) ?? false;
  return {
    run(payload, { signal, timeoutMs: limit = timeoutMs } = {}) {
      if (disposed) return Promise.reject(abortError('后台优化已关闭'));
      if (signal?.aborted) return Promise.reject(abortError('后台优化已取消'));
      if (active) return Promise.reject(new Error('后台优化并发已达上限'));
      if (typeof WorkerClass !== 'function') return Promise.reject(new Error('此浏览器不支持独立后台优化'));
      return new Promise((resolve, reject) => {
        let worker, timer, settled = false;
        const id = ++sequence;
        const onAbort = () => finish(abortError('后台优化已取消'));
        const finish = (error, value) => {
          if (settled) return false;
          settled = true; clearTimeout(timer); signal?.removeEventListener('abort', onAbort);
          worker?.terminate(); if (active?.id === id) active = null;
          if (error) reject(error); else resolve(value);
          return true;
        };
        try {
          worker = new WorkerClass(url, { type: 'module', name: 'libms-structure-optimization' });
          active = { id, finish };
          worker.onmessage = ({ data }) => {
            if (data?.id !== id) return;
            if (data.ok) finish(null, data.result);
            else finish(new Error(data.error || '后台优化未完成'));
          };
          worker.onerror = () => finish(new Error('后台优化线程执行失败'));
          worker.onmessageerror = () => finish(new Error('后台优化数据无法读取'));
          signal?.addEventListener('abort', onAbort, { once: true });
          timer = setTimeout(() => finish(Object.assign(new Error('后台优化超时'), { name: 'TimeoutError' })), limit);
          worker.postMessage({ id, payload });
        } catch (error) { finish(error); }
      });
    },
    cancel,
    isRunning: () => Boolean(active),
    dispose() { disposed = true; cancel('后台优化已关闭'); },
  };
}
