import {cloneCompactValue} from './compact-value-codec.mjs';
import { createEditorCommand } from './editor-command.js?v=20261111-large-grid-1';

/** One immutable grid+protection transaction on the existing editor history. */
export function createTemplateCommand(bridge, before, after, label = '应用母版') {
  const first = cloneCompactValue(before), last = cloneCompactValue(after);
  if (first.width !== last.width || first.height !== last.height) throw new Error('母版应用不能改变画布尺寸');
  let affectedCells = 0;
  first.grid.forEach((row, y) => row.forEach((cell, x) => {
    if (JSON.stringify(cell) !== JSON.stringify(last.grid[y][x])
      || Boolean(first.templateLockedMask?.[y]?.[x]) !== Boolean(last.templateLockedMask?.[y]?.[x])) affectedCells++;
  }));
  if (!affectedCells) throw new Error('没有可应用的变化：请检查透明区域、偏移和已有锁定');
  const restore = snapshot => bridge.applyTemplateSnapshot(cloneCompactValue(snapshot));
  return createEditorCommand({ kind: 'cells', type: 'TEMPLATE', label, affectedCells,
    historyData:{kind:'template',before:first,after:last},
    width: first.width, height: first.height,
    execute: () => restore(last), undo: () => restore(first), redo: () => restore(last),
  });
}
