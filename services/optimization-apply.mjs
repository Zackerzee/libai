import { createStructureCommand } from './editor-command.js?v=20261111-large-grid-1';
import { cloneGridSnapshot } from './grid-resize-service.js?v=20261113-fragment-memory-1';
import { createCandidate, isCandidateCurrent, validateCandidate } from './optimization-candidate.mjs';

export function createOptimizationApplication({ bridge, editor, getIdentity, getPalette, getMaxColors, getObjects = () => ({}), saveAsScheme }) {
  const identity = candidate => {
    if (!isCandidateCurrent(candidate, getIdentity())) throw new Error('候选已过期，不能覆盖当前作品');
  };
  const validate = (candidate, baseline, requireGridVersion = true) => {
    const current = getIdentity();
    const expected = requireGridVersion ? current : { ...current, gridVersion: candidate.identity.gridVersion };
    if (!isCandidateCurrent(candidate, expected)) throw new Error('候选来源或参数已过期');
    const check = validateCandidate(candidate, { identity: expected, width: baseline.width, height: baseline.height, palette: getPalette(), maxColors: getMaxColors(), ...(requireGridVersion ? { baselineGrid: baseline.grid } : {}) });
    if (!check.valid) throw new Error(`候选数据无效：${check.errors.join(', ')}`);
    if (!['unconfirmed', 'comparable'].includes(candidate.status)) throw new Error('候选质量未通过');
  };
  const editable = () => {
    if (bridge.isGenerating?.()) throw new Error('正在生成，请稍后再应用');
    const result = bridge.getResult(), objects = getObjects();
    const lockMask = typeof bridge.getTemplateLockMask === 'function' ? bridge.getTemplateLockMask() : result.templateLockedMask;
    if (lockMask?.some(row => row?.some(Boolean))) throw new Error('存在锁定区域，不能应用优化');
    if (objects.textLayers?.length || objects.qrLayers?.length) throw new Error('存在独立文字或二维码图层，请另存为方案');
    return result;
  };
  return {
    apply(candidate, { confirmed = false } = {}) {
      if (confirmed !== true) throw new Error('必须明确确认应用候选');
      identity(candidate);
      const before = cloneGridSnapshot(editable());
      validate(candidate, before);
      const after = cloneGridSnapshot(candidate);
      // Structure commands retain snapshots; clone on every execute/undo/redo so
      // later painting cannot mutate their history or the immutable candidate.
      const cloningBridge = { replaceGridStructure: snapshot => bridge.replaceGridStructure({
        ...cloneGridSnapshot(snapshot), clearGenerationAlternates: true,
      }) };
      const command = createStructureCommand(cloningBridge, { type: 'APPLY_OPTIMIZATION', label: '应用优化方案', before, after });
      editable();
      identity(candidate);
      return editor.executeCommand(command);
    },
    save(candidate, name) {
      const snapshot = createCandidate(candidate);
      validate(snapshot, bridge.getResult(), false);
      if (typeof saveAsScheme !== 'function') throw new Error('方案保存不可用');
      const current = getIdentity();
      if (!isCandidateCurrent(snapshot, { ...current, gridVersion: snapshot.identity.gridVersion })) throw new Error('候选来源或参数已过期');
      return saveAsScheme(snapshot, name);
    },
  };
}
