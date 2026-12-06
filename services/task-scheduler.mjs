// Orchestration only: the scheduler never owns or mutates artwork matrices.
const PRIORITY = { preview: 3, foreground: 2, background: 1 };
export class TaskCancelledError extends Error { constructor(message = '任务已取消') { super(message); this.name = 'TaskCancelledError'; } }
export class TaskStaleError extends Error { constructor() { super('任务输入已过期'); this.name = 'TaskStaleError'; } }
export class TaskTimeoutError extends Error { constructor() { super('任务超时'); this.name = 'TaskTimeoutError'; } }
export const taskFingerprint = value => JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);

export function createTaskScheduler({ defaultTimeoutMs = 120000, historyLimit = 64 } = {}) {
  let sequence = 0, running = null, disposed = false;
  const queue = [], history = [], listeners = new Set();
  const emit = task => { for (const listener of listeners) { try { listener(structuredClone(task.meta)); } catch {} } };
  function finish(task, status, error, value) {
    if (task.settled) return;
    task.settled = true;
    clearTimeout(task.timer);
    task.meta.status = status;
    task.meta.finishedAt = Date.now();
    history.push({ ...task.meta });
    while (history.length > historyLimit) history.shift();
    emit(task);
    if (error) task.reject(error); else task.resolve(value);
  }
  function cancel(task, reason = '任务已取消', timeout = false) {
    if (task.settled) return false;
    const active = running === task;
    task.meta.cancellation = active ? 'running' : 'waiting';
    task.controller.abort(reason);
    // AbortSignal cannot interrupt synchronous Worker work. The executor must
    // terminate its private Worker or cooperatively acknowledge cancellation.
    if (active) { try { task.spec.cancel?.(reason); } catch {} }
    else { const index = queue.indexOf(task); if (index >= 0) queue.splice(index, 1); }
    finish(task, timeout ? 'timed-out' : 'cancelled', timeout ? new TaskTimeoutError() : new TaskCancelledError(reason));
    // Do NOT free an active lane merely because a promise was rejected: its
    // physical executor may still run. drain happens after run actually settles.
    if (!active) drain();
    return true;
  }
  function drain() {
    if (running || disposed || !queue.length) return;
    queue.sort((a, b) => PRIORITY[b.meta.kind] - PRIORITY[a.meta.kind] || a.meta.id - b.meta.id);
    const task = queue.shift();
    running = task;
    task.meta.status = 'running'; task.meta.startedAt = Date.now(); emit(task);
    task.timer = setTimeout(() => cancel(task, '任务超时', true), task.spec.timeoutMs ?? defaultTimeoutMs);
    Promise.resolve().then(() => {
      if (task.settled) return;
      if (task.spec.getIdentity && taskFingerprint(task.spec.getIdentity()) !== task.identityKey) throw new TaskStaleError();
      return task.spec.run({ signal: task.controller.signal, task: structuredClone(task.meta) });
    }).then(value => {
      if (task.settled) return;
      if (task.spec.getIdentity && taskFingerprint(task.spec.getIdentity()) !== task.identityKey) throw new TaskStaleError();
      finish(task, 'completed', null, value);
    }).catch(error => finish(task, error instanceof TaskStaleError ? 'stale' : 'failed', error)).finally(() => { running = null; drain(); });
  }
  return {
    submit(spec) {
      if (disposed) throw new Error('调度器已关闭');
      if (!PRIORITY[spec.kind] || typeof spec.run !== 'function') throw new TypeError('任务类型或执行器无效');
      const identity = structuredClone(spec.identity ?? {}), identityKey = taskFingerprint(identity);
      const previous = [running, ...queue].find(task => task && !task.settled && task.meta.key === spec.key && task.meta.kind === spec.kind);
      if (previous && previous.identityKey === identityKey) return previous.handle;
      if (previous) cancel(previous, '已由最新参数替代');
      let resolve, reject;
      const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
      const task = { spec, identityKey, controller: new AbortController(), resolve, reject, settled: false,
        meta: { id: ++sequence, key: spec.key, kind: spec.kind, identity, status: 'waiting', createdAt: Date.now() } };
      task.handle = { id: task.meta.id, promise, cancel: reason => cancel(task, reason) };
      // Latest per channel; at most one waiting entry for each priority class.
      for (const queued of [...queue]) if (queued.meta.kind === spec.kind) cancel(queued, '已由最新请求替代');
      queue.push(task); emit(task);
      if (running && !running.settled && PRIORITY[spec.kind] > PRIORITY[running.meta.kind]) cancel(running, '前台操作优先');
      drain();
      return task.handle;
    },
    cancelAll(reason) { for (const task of [...queue, running]) if (task) cancel(task, reason); },
    snapshot() { return [...history, ...(running && !running.settled ? [{ ...running.meta }] : []), ...queue.map(task => ({ ...task.meta }))].map(meta => structuredClone(meta)); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    dispose() { disposed = true; this.cancelAll('调度器已关闭'); listeners.clear(); },
  };
}
const workspaceScheduler = createTaskScheduler();
export const getWorkspaceTaskScheduler = () => workspaceScheduler;
