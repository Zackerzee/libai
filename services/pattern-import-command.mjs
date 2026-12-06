import { createStructureCommand } from './editor-command.js?v=20261111-large-grid-1';
import { cloneGridSnapshot } from './grid-resize-service.js?v=20261113-fragment-memory-1';

export function createPatternImportCommit({ bridge, editor, getIdentity, getPalette, getObjects = () => ({}) }) {
  return (snapshot, expectedIdentity) => {
    const current = () => {
      if (typeof expectedIdentity !== 'string' || getIdentity() !== expectedIdentity) throw new Error('图纸导入已过期，请重新识别');
      if (bridge.isGenerating?.()) throw new Error('正在生成，不能导入图纸');
      const result = bridge.getResult();
      const mask = bridge.getTemplateLockMask?.() ?? result.templateLockedMask;
      if (mask?.some(row => row?.some(Boolean))) throw new Error('存在锁定区域，不能导入图纸');
      const objects = getObjects();
      if (objects.textLayers?.length || objects.qrLayers?.length) throw new Error('存在独立文字或二维码图层，不能覆盖');
      return result;
    };
    const result = current();
    if (!snapshot || typeof snapshot.paletteKey !== 'string' || snapshot.paletteKey !== result.paletteKey) throw new Error('导入色卡已变化');
    const { width, height, grid } = snapshot;
    if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 1000)
        || !Array.isArray(grid) || grid.length !== height || Array.from(grid).some(row => !Array.isArray(row) || row.length !== width)) throw new Error('导入图纸尺寸无效');
    const colors = new Map(getPalette().map(color => [color.code, color]));
    const canonicalGrid = grid.map(row => Array.from(row, cell => {
      if (cell === null) return null;
      const color = colors.get(cell?.code);
      if (!color || !Array.isArray(cell.rgb) || cell.rgb.length !== 3
          || cell.rgb.some((n, i) => !Number.isFinite(n) || n !== color.rgb?.[i])
          || (cell.paletteId != null && cell.paletteId !== color.paletteId)) throw new Error('导入图纸含有当前色卡之外的颜色');
      return color;
    }));
    const before = cloneGridSnapshot(result);
    const after = cloneGridSnapshot({ width, height, grid: canonicalGrid });
    const cloningBridge = { replaceGridStructure: value => bridge.replaceGridStructure({
      ...cloneGridSnapshot(value), clearGenerationAlternates: true,
      ...(value.width === 0 && value.height === 0 ? { allowEmpty: true } : {}),
    }) };
    const command = createStructureCommand(cloningBridge, { type: 'IMPORT_PATTERN', label: '导入现成图纸', before, after });
    const latest = current();
    if (latest.paletteKey !== snapshot.paletteKey) throw new Error('导入色卡已变化');
    return editor.executeCommand(command);
  };
}
