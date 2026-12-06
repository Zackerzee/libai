import { getWorkspaceTaskScheduler, taskFingerprint } from './task-scheduler.mjs';
import { createCandidateCache, createCandidateAsync } from './optimization-candidate.mjs';
import { createOptimizationWorkerClient } from './optimization-worker-client.mjs';
import { encodeOptimizationBaseline } from './optimization-baseline.mjs';
import { STRUCTURE_CANDIDATES } from '../smart-preprocessing/lab/structure-candidates.mjs';

export const BACKGROUND_RESOURCE_BUDGET = Object.freeze({ maxConcurrent: 1, maxCandidates: 2,
  maxBytes: 32 * 1024 * 1024, maxSourceBytes: 16 * 1024 * 1024,
  maxWorkingBytes: 192 * 1024 * 1024,
  maxSourcePixels: 4_000_000, maxTargetPixels: 250_000, maxTargetSide: 500,
  timeoutMs: 8000, idleMs: 750 });
// Conservative admission estimate, not a browser heap hard limit. Workers are
// terminated per job; source decoding and topology maps need temporary space.
export const estimatedOptimizationBytes = (sourcePixels, targetPixels) => sourcePixels * 48 + targetPixels * 256;
const algorithms = ['region-edge-v1', 'fixed-two-stage-v1'];
const same = (a, b) => taskFingerprint(a) === taskFingerprint(b);
const sourceIdentity = ({ gridVersion: _grid, ...rest } = {}) => rest;

/** Ephemeral candidate state, never a second owner of the formal artwork. */
export function createBackgroundOptimization({ getIdentity, getContext,
  scheduler = getWorkspaceTaskScheduler(), workerClient = createOptimizationWorkerClient(),
  budget: overrides = {}, enabled: initialEnabled = true } = {}) {
  const budget = { ...BACKGROUND_RESOURCE_BUDGET, ...overrides };
  for (const key of Object.keys(budget)) if (!Number.isFinite(budget[key]) || budget[key] <= 0
    || budget[key] > BACKGROUND_RESOURCE_BUDGET[key]) throw new RangeError(`后台预算无效：${key}`);
  const cache = createCandidateCache({ maxPerDocument: budget.maxCandidates, maxBytes: budget.maxBytes });
  let requestedAlgorithms = algorithms;
  const listeners = new Set();
  let enabled = initialEnabled, hidden = false, disposed = false, timer, task = null,
    snapshotAbort = null, epoch = 0, wanted = false, identity = null, status = 'idle', reason = '';
  const getState = () => Object.freeze({ enabled, status, reason,
    candidates: cache.list(getIdentity()?.documentKey), recommendable: false });
  const emit = () => { for (const listener of listeners) { try { listener(getState()); } catch {} } };
  function stop(message = '后台优化已取消', nextStatus = 'idle') {
    epoch++; clearTimeout(timer); timer = null;
    task?.cancel(message); task = null; snapshotAbort?.abort(); snapshotAbort = null;
    workerClient.cancel(message); status = nextStatus; reason = ''; emit();
  }
  function arm() {
    clearTimeout(timer);
    if (!disposed && enabled && !hidden && wanted) {
      status = 'waiting'; emit(); timer = setTimeout(run, budget.idleMs);
    }
  }
  async function run() {
    timer = null;
    if (disposed || !enabled || hidden || !wanted) return;
    const token = ++epoch, captured = structuredClone(getIdentity());
    identity = captured; wanted = false;
    try {
      const context = getContext();
      if (!context || !same(getIdentity(), captured)) { status = 'idle'; emit(); return; }
      const { width, height, sourceUrl, descriptor, palette, maxColors, baselineGrid } = context;
      if (!sourceUrl || !descriptor || width > budget.maxTargetSide || height > budget.maxTargetSide
        || sourceUrl.startsWith('data:') && sourceUrl.length > budget.maxSourceBytes * 4 / 3 + 1024
        || width * height > budget.maxTargetPixels
        || descriptor.sourceSize?.width * descriptor.sourceSize?.height > budget.maxSourcePixels
        || estimatedOptimizationBytes(descriptor.sourceSize?.width * descriptor.sourceSize?.height || 0,
          width * height) > budget.maxWorkingBytes) { status = 'idle'; emit(); return; }
      status = 'running'; emit();
      snapshotAbort = new AbortController();
      const baselineIndices = await encodeOptimizationBaseline(baselineGrid, palette, { signal: snapshotAbort.signal });
      snapshotAbort = null;
      if (token !== epoch || !same(getIdentity(), captured)) return;
      const admittedAlgorithms = requestedAlgorithms.slice(0, budget.maxCandidates);
      for (const algorithmId of admittedAlgorithms) {
        if (token !== epoch || !same(getIdentity(), captured)) return;
        const id = `optimization-${Date.now()}-${token}-${algorithmId}`;
        task = scheduler.submit({ kind: 'background', key: 'workspace-structure-optimization',
          identity: captured, getIdentity, timeoutMs: budget.timeoutMs,
          cancel: message => workerClient.cancel(message),
          run: ({ signal }) => workerClient.run({ id, identity: captured, sourceUrl, descriptor,
            algorithmId, width, height, palette, baselineIndices, maxColors, resourceBudget: budget },
          { signal, timeoutMs: budget.timeoutMs }),
        });
        const output = await task.promise; task = null;
        if (token !== epoch || !same(getIdentity(), captured)) return;
        if (!['unconfirmed', 'comparable'].includes(output.status)) continue;
        snapshotAbort = new AbortController();
        const candidate = await createCandidateAsync(output, { signal: snapshotAbort.signal });
        snapshotAbort = null;
        if (token !== epoch || !same(getIdentity(), captured)) return;
        cache.add(candidate); emit();
      }
      if (token === epoch) { status = cache.list(captured.documentKey).length ? 'ready' : 'idle'; emit(); }
    } catch (error) {
      if (token !== epoch) return;
      task = null; status = 'idle'; reason = error.name === 'AbortError' || error.name === 'TaskCancelledError' ? '' : error.message;
      emit();
    }
  }
  return {
    getState,
    subscribe(listener) { listeners.add(listener); listener(getState()); return () => listeners.delete(listener); },
    request({ algorithmIds = algorithms } = {}) {
      if (disposed) return;
      if (!Array.isArray(algorithmIds) || !algorithmIds.length || algorithmIds.length > 2
        || new Set(algorithmIds).size !== algorithmIds.length
        || algorithmIds.some(id => !STRUCTURE_CANDIDATES.some(entry => entry.id === id)))
        throw new RangeError('实验算法请求无效');
      stop();
      if (requestedAlgorithms.join('\u0000') !== algorithmIds.join('\u0000')) cache.clear();
      requestedAlgorithms = [...algorithmIds];
      identity = structuredClone(getIdentity()); wanted = true; arm();
    },
    sync() {
      const current = getIdentity();
      if (identity && !same(identity, current)) {
        stop('作品或参数已改变'); wanted = false;
        // Fine edits may save the old candidate as a separate scheme, not apply.
        if (!same(sourceIdentity(identity), sourceIdentity(current))) cache.clear();
        identity = structuredClone(current); emit();
      }
    },
    noteInteraction() {
      if (disposed) return;
      const shouldResume = wanted || Boolean(task) || status === 'running';
      if (shouldResume) { stop('前台交互优先'); wanted = true; arm(); }
    },
    setHidden(value) {
      hidden = Boolean(value);
      if (hidden) { const resume = wanted || Boolean(task) || status === 'running'; stop('页面隐藏，暂停后台优化'); wanted = resume; }
      else arm();
    },
    setEnabled(value) { enabled = Boolean(value); stop(); requestedAlgorithms = algorithms; if (enabled) { wanted = true; arm(); } else wanted = false; },
    cancel() { wanted = false; stop(); },
    keepCurrent() { wanted = false; stop(); cache.clear(); emit(); },
    dispose() { disposed = true; wanted = false; stop(); cache.dispose(); workerClient.dispose(); listeners.clear(); },
  };
}
