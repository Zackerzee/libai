import { createCellCommand, createEditorCommand } from './editor-command.js?v=20261111-large-grid-1';
import { paletteIdOf } from './palette-identity.js';

/** Materialize one text object using the same styled grid as export. */
export function createTextGridCommit({ bridge, editor, getIdentity, getLayers, getActiveId,
  setLayers, getPalette, ensureFont, compose }) {
  const pending = new Set();
  return async id => {
    if (pending.has(id)) return { applied: false, reason: 'pending' };
    const sourceLayer = getLayers().find(item => item.id === id);
    if (!sourceLayer) return { applied: false, reason: 'missing' };
    const layer = structuredClone(sourceLayer);
    const identity = getIdentity(), objects = JSON.stringify(getLayers()), selected = getActiveId();
    const current = () => {
      if (getIdentity() !== identity || JSON.stringify(getLayers()) !== objects || getActiveId() !== selected)
        throw new Error('作品、文字或色卡已改变，请重新落格');
      if (bridge.isGenerating?.()) throw new Error('正在生成，请完成后再将文字落格');
      return bridge.getResult();
    };
    pending.add(id);
    try {
      current();
      await ensureFont(layer);
      const result = current(), { grid, width, height } = result;
      const palette = getPalette(), legal = new Map(palette.map(color => [paletteIdOf(color), color]));
      const composed = compose(grid, [{ ...layer, locked: true }], palette, { strictMissingColors: true });
      const changes = [];
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        if (bridge.isCellLocked?.(x, y)) continue;
        const before = grid[y][x], after = composed[y][x];
        if (paletteIdOf(before) === paletteIdOf(after)) continue;
        const color = after && legal.get(paletteIdOf(after));
        if (after && (!color || color.code !== after.code
          || color.rgb.some((value, c) => value !== after.rgb?.[c]))) throw new Error('文字含有当前色卡之外的色号');
        changes.push({ x, y, before, after: color || null });
      }
      if (!changes.length) return { applied: false, reason: 'unchanged' };
      const before = structuredClone(getLayers()), after = before.filter(item => item.id !== id);
      const beforeActive = getActiveId(), afterActive = after.at(-1)?.id || null;
      const gridCommand = createCellCommand(bridge, { type: 'TEXT_MERGE', label: '文字落格', changes, width, height });
      if (!gridCommand.affectedCells) return { applied: false, reason: 'unchanged' };
      const applyObjects = (layers, active) => { setLayers(structuredClone(layers), active); return true; };
      const command = createEditorCommand({ kind: 'cells', type: 'TEXT_MERGE', label: `文字落格：${layer.text || '文字'}`,
        affectedCells: gridCommand.affectedCells, width, height,
        historyData: { kind: 'composite', commands: [gridCommand.serialize(), {
          version: 1, metadata: { kind: 'object', type: 'TEXT_REMOVE', label: '文字落格后移除浮层' },
          data: { kind: 'objects', field: 'textLayers', before, after, beforeActive, afterActive },
        }] },
        execute: () => gridCommand.execute() && applyObjects(after, afterActive),
        undo: () => gridCommand.undo() && applyObjects(before, beforeActive),
        redo: () => gridCommand.redo() && applyObjects(after, afterActive),
      });
      current();
      return { applied: editor.executeCommand(command), cells: gridCommand.affectedCells };
    } finally { pending.delete(id); }
  };
}
