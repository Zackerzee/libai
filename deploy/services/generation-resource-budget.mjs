/** Compact-grid output budget; large computations use bounded row blocks in a Worker. */
export function generationResourceBudget({ deviceMemory = globalThis.navigator?.deviceMemory } = {}) {
  const lowMemory = Number(deviceMemory) > 0 && Number(deviceMemory) <= 4;
  return { maxCells: 25_000_000, autoPreviewCells: 250_000, blockRows: lowMemory ? 16 : 64 };
}
export function checkGenerationResources(width, height, { autoPreview = false, ...environment } = {}) {
  const cells = Number(width) * Number(height);
  if (!Number.isInteger(Number(width)) || !Number.isInteger(Number(height)) || Number(width) < 1 || Number(height) < 1 || Number(width) > 5000 || Number(height) > 5000 || !Number.isSafeInteger(cells) || cells < 1) throw new RangeError('生成尺寸无效');
  const budget = generationResourceBudget(environment);
  if (cells > budget.maxCells) {
    throw new RangeError(`当前图纸为 ${width} × ${height} 格，共 ${cells.toLocaleString('zh-CN')} 格，超过当前生成内存预算（${budget.maxCells.toLocaleString('zh-CN')} 格）。请先裁剪所需区域，或降低尺寸后生成。`);
  }
  return { allowed: !autoPreview || cells <= budget.autoPreviewCells, cells, ...budget };
}
