import { isCandidateCurrent } from '../services/optimization-candidate.mjs';
import { mountOptimizationComparison } from './optimization-comparison.mjs';
import { STRUCTURE_CANDIDATES } from '../smart-preprocessing/lab/structure-candidates.mjs';

const LABELS = { idle: '就绪', waiting: '等待空闲', running: '后台优化中', ready: '方案待比较', paused: '已暂停', completed: '优化已结束', cancelled: '已取消', failed: '优化未完成', disabled: '已关闭' };

export function mountBackgroundOptimizationPanel({ host, controller, application, getIdentity, getCurrentSource, onError = () => {}, document: doc = host.ownerDocument, mountComparison = mountOptimizationComparison }) {
  const root = doc.createElement('section'), label = doc.createElement('label'), toggle = doc.createElement('input'), status = doc.createElement('span'), advanced = doc.createElement('details'), summary = doc.createElement('summary'), choices = doc.createElement('div'), view = doc.createElement('div'), confirmation = doc.createElement('input'), confirmationLabel = doc.createElement('label'), name = doc.createElement('input');
  root.className = 'ws-background-optimization'; toggle.type = confirmation.type = 'checkbox';
  label.append(toggle, doc.createTextNode('后台优化')); status.setAttribute('role', 'status');
  summary.textContent = '高级：实验优化方案'; advanced.append(summary);
  const button = text => { const node = doc.createElement('button'); node.type = 'button'; node.textContent = text; return node; };
  const request = button('尝试优化'), cancel = button('取消优化'), keep = button('保留当前结果'), apply = button('应用候选'), save = button('另存为方案');
  confirmationLabel.append(confirmation, doc.createTextNode('确认用候选替换当前作品，可一步撤销'));
  name.type = 'text'; name.placeholder = '方案名称'; name.setAttribute('aria-label', '优化方案名称'); name.value = '优化方案';
  const advancedStatus = doc.createElement('small');
  advancedStatus.className = 'ws-optimization-experiment-status';
  advanced.append(request, cancel, choices, view, confirmationLabel, apply, name, save, keep, advancedStatus); root.append(label, status, advanced); host.append(root);
  let selected = null, comparison = null, disposed = false;
  const listeners = [];
  const listen = (node, event, fn) => { node.addEventListener(event, fn); listeners.push(() => node.removeEventListener(event, fn)); };
  const run = fn => { try { Promise.resolve(fn()).catch(onError); } catch (error) { onError(error); } };
  const select = candidate => {
    selected = candidate; confirmation.checked = false; comparison?.dispose(); comparison = null;
    const sourceUrl = getCurrentSource();
    if (sourceUrl) { comparison = mountComparison({ host: view, candidate, sourceUrl, document: doc }); comparison.ready.catch(error => { if (!disposed) onError(error); }); }
    refreshButtons();
  };
  const refreshButtons = () => {
    const current = selected && isCandidateCurrent(selected, getIdentity());
    apply.disabled = !current || !confirmation.checked || !['unconfirmed', 'comparable'].includes(selected?.status);
    const identity = getIdentity();
    save.disabled = !selected || !isCandidateCurrent(selected, { ...identity, gridVersion: selected.identity.gridVersion });
  };
  const refresh = () => {
    if (disposed) return;
    const state = controller.getState(); toggle.checked = Boolean(state.enabled);
    // Uncalibrated experiments (including identical grids) must never create a
    // proactive result badge. Results/errors live in the closed manual area.
    status.textContent = state.enabled && ['waiting', 'running'].includes(state.status) ? LABELS[state.status] : '';
    advancedStatus.textContent = state.status === 'ready' ? '实验结果，仅供手动比较，尚未通过推荐校准'
      : state.reason ? '本次后台优化未完成，已保留当前作品' : '';
    request.disabled = !state.enabled; cancel.disabled = !['waiting', 'running'].includes(state.status);
    choices.replaceChildren();
    for (const candidate of state.candidates || []) {
      const option = button(`比较方案 ${STRUCTURE_CANDIDATES.find(entry => entry.id === candidate.algorithm.id)?.label ?? '实验方案'}`);
      choices.append(option); option.addEventListener('click', () => run(() => select(candidate)));
    }
    if (selected && !(state.candidates || []).some(candidate => candidate.id === selected.id)) { selected = null; comparison?.dispose(); comparison = null; }
    refreshButtons();
  };
  listen(toggle, 'change', () => run(() => controller.setEnabled(toggle.checked)));
  listen(request, 'click', () => run(() => controller.request({ algorithmIds: ['structure-protected-v1', 'value-relations-v1'] }))); listen(cancel, 'click', () => run(() => controller.cancel()));
  listen(keep, 'click', () => run(() => { controller.keepCurrent(); selected = null; comparison?.dispose(); comparison = null; advanced.open = false; refreshButtons(); }));
  listen(confirmation, 'change', refreshButtons);
  listen(apply, 'click', () => run(() => { refreshButtons(); if (apply.disabled) throw new Error('请确认候选仍有效后再应用'); application.apply(selected, { confirmed: true }); confirmation.checked = false; refreshButtons(); }));
  listen(save, 'click', () => run(() => { refreshButtons(); if (save.disabled) throw new Error('候选已过期，不能另存'); const title = name.value.trim(); if (!title) throw new Error('请输入方案名称'); return application.save(selected, title); }));
  const unsubscribe = controller.subscribe(refresh); refresh();
  return { refresh, dispose() { if (disposed) return; disposed = true; unsubscribe(); comparison?.dispose(); for (const remove of listeners) remove(); root.remove(); } };
}
