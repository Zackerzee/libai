import { captureSelectionTile, repeatTileInstances } from '../services/creative-tiles.mjs';

export function mountCreativeTilesPanel({ host, bridge, editorService, getSelection, onStampTool = () => {} }) {
  const doc = host.ownerDocument;
  const panel = doc.createElement('details');
  panel.className = 'ws-editor-group';
  panel.id = 'ws-creative-tiles';
  panel.innerHTML = '<summary>图案印章</summary><label class="ws-field">名称<input data-tile-name maxlength="80" placeholder="图案名称"></label><div class="ws-source-buttons"><button type="button" data-tile-capture>保存选区为图案</button><button type="button" data-tile-update>用选区更新图案</button></div><label class="ws-field">图案<select data-tile-select></select></label><div class="ws-source-buttons"><button type="button" data-tile-rotate>旋转 90°</button><label class="ws-switch-row"><input type="checkbox" data-tile-flip>镜像</label><label class="ws-field">倍数<input type="number" data-tile-scale min="1" max="8" value="1"></label></div><div class="ws-source-buttons"><button type="button" data-tile-stamp>放置图案</button><button type="button" data-tile-stop>结束放置</button><button type="button" data-tile-repeat>平铺到矩形选区</button><button type="button" data-tile-remove>删除图案</button></div><div class="ws-source-buttons"><button type="button" data-tile-export>导出图案库</button><button type="button" data-tile-import>导入图案库</button></div><input type="file" accept="application/json,.json" data-tile-file hidden><div data-tile-instances></div><p role="status" class="ws-note"></p>';
  host.append(panel);
  const name = panel.querySelector('[data-tile-name]');
  const select = panel.querySelector('[data-tile-select]');
  const flip = panel.querySelector('[data-tile-flip]');
  const scale = panel.querySelector('[data-tile-scale]');
  const status = panel.querySelector('[role="status"]');
  const instances = panel.querySelector('[data-tile-instances]');
  let rotation = 0, selectedId = null, active = false, documentId = bridge.getWorkbenchDocumentKey?.();
  const state = () => bridge.getCreativeWorkspace();
  const tile = () => state().tiles.find(item => item.id === selectedId);
  const id = () => globalThis.crypto.randomUUID();
  const options = () => ({ rotation, flipX: flip.checked, scale: Math.max(1, Math.min(8, Math.round(Number(scale.value) || 1))) });
  const activate = () => {
    const source = tile();
    if (!source) throw new Error('请先保存或选择图案');
    active = true;
    onStampTool({ tileId: source.id, ...options() });
    status.textContent = '点击画布放置图案';
  };
  const save = (next) => { bridge.setCreativeWorkspace(next); render(); };
  function render() {
    const nextId = bridge.getWorkbenchDocumentKey?.();
    if (documentId !== nextId) {
      documentId = nextId;
      active = false;
      selectedId = null;
      onStampTool(null);
    }
    const current = state();
    const previous = selectedId;
    select.replaceChildren();
    for (const item of current.tiles) {
      const option = doc.createElement('option');
      option.value = item.id;
      option.textContent = `${item.name} (${item.width}×${item.height})`;
      select.append(option);
    }
    selectedId = current.tiles.some(item => item.id === previous) ? previous : current.tiles[0]?.id || null;
    if (selectedId) select.value = selectedId;
    const source = tile();
    select.disabled = !source;
    for (const action of ['update', 'stamp', 'repeat', 'remove']) panel.querySelector(`[data-tile-${action}]`).disabled = !source;
    panel.querySelector('[data-tile-rotate]').textContent = `旋转 ${rotation}°`;
    instances.replaceChildren();
    for (const instance of current.tileInstances || []) {
      const row = doc.createElement('div'); row.className = 'ws-source-buttons';
      const label = doc.createElement('label'); label.className = 'ws-switch-row';
      const visible = doc.createElement('input'); visible.type = 'checkbox'; visible.checked = instance.visible !== false;
      const title = current.tiles.find(item => item.id === instance.tileId)?.name || '图案';
      label.append(visible, doc.createTextNode(`${title} (${instance.x + 1}, ${instance.y + 1})`));
      visible.addEventListener('change', () => save({ ...state(), tileInstances: state().tileInstances.map(item => item.id === instance.id ? { ...item, visible: visible.checked } : item) }));
      const remove = doc.createElement('button'); remove.type = 'button'; remove.textContent = '移除';
      remove.addEventListener('click', () => save({ ...state(), tileInstances: state().tileInstances.filter(item => item.id !== instance.id) }));
      row.append(label, remove); instances.append(row);
    }
    if (active) {
      if (source) onStampTool({ tileId: source.id, ...options() });
      else { active = false; onStampTool(null); }
    }
  }
  function run(action) {
    try { action(); } catch (error) { status.textContent = error.message || '图案操作失败'; }
  }
  panel.querySelector('[data-tile-capture]').addEventListener('click', () => run(() => {
    const current = state();
    const captured = captureSelectionTile(getSelection(), bridge, name.value.trim() || `图案 ${current.tiles.length + 1}`, id());
    selectedId = captured.id;
    save({ ...current, tiles: [...current.tiles, captured] });
    status.textContent = '图案已保存';
  }));
  panel.querySelector('[data-tile-update]').addEventListener('click', () => run(() => {
    const source = tile();
    const captured = captureSelectionTile(getSelection(), bridge, name.value.trim() || source.name, source.id);
    save({ ...state(), tiles: state().tiles.map(item => item.id === source.id ? captured : item) });
    status.textContent = '已更新图案及其放置副本';
  }));
  select.addEventListener('change', () => { selectedId = select.value; if (active) run(activate); });
  panel.querySelector('[data-tile-rotate]').addEventListener('click', () => {
    rotation = (rotation + 90) % 360; render(); if (active) run(activate);
  });
  for (const control of [flip, scale]) control.addEventListener('change', () => { if (active) run(activate); });
  panel.querySelector('[data-tile-stamp]').addEventListener('click', () => run(activate));
  panel.querySelector('[data-tile-stop]').addEventListener('click', () => { active = false; onStampTool(null); status.textContent = ''; });
  panel.querySelector('[data-tile-repeat]').addEventListener('click', () => run(() => {
    const current = state();
    const additions = repeatTileInstances(tile(), options(), getSelection(), id);
    if ((current.tileInstances?.length || 0) + additions.length > 4096) throw new Error('一个工程最多放置 4096 个图案');
    save({ ...current, tileInstances: [...(current.tileInstances || []), ...additions] });
    status.textContent = `已平铺 ${additions.length} 个图案`;
  }));
  panel.querySelector('[data-tile-remove]').addEventListener('click', () => run(() => {
    const current = state();
    save({ ...current, tiles: current.tiles.filter(item => item.id !== selectedId), tileInstances: (current.tileInstances || []).filter(item => item.tileId !== selectedId) });
  }));
  const libraryInput = panel.querySelector('[data-tile-file]');
  panel.querySelector('[data-tile-export]').addEventListener('click', () => run(() => {
    const library = { format: 'libms-tile-library', version: 1, tiles: state().tiles };
    const url = URL.createObjectURL(new Blob([JSON.stringify(library)], { type: 'application/json' }));
    const link = doc.createElement('a');
    link.href = url; link.download = '拼豆图案库.json';
    doc.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }));
  panel.querySelector('[data-tile-import]').addEventListener('click', () => libraryInput.click());
  libraryInput.addEventListener('change', async () => {
    const file = libraryInput.files?.[0]; libraryInput.value = '';
    if (!file) return;
    const requestedDocument = bridge.getWorkbenchDocumentKey?.();
    try {
      if (file.size > 16 * 1024 * 1024) throw new Error('图案库文件过大');
      const library = JSON.parse(await file.text());
      if (library.format !== 'libms-tile-library' || library.version !== 1 || !Array.isArray(library.tiles)) throw new Error('不是有效的图案库文件');
      if (requestedDocument !== bridge.getWorkbenchDocumentKey?.()) throw new Error('作品已切换，请重新导入图案库');
      const current = state();
      const additions = library.tiles.map(item => ({ ...item, id: id() }));
      save({ ...current, tiles: [...current.tiles, ...additions] });
      status.textContent = `已导入 ${additions.length} 个图案`;
    } catch (error) { status.textContent = error.message || '图案库导入失败'; }
  });
  panel.addEventListener('toggle', () => { if (panel.open) render(); });
  render();
  return { panel, render, destroy() { onStampTool(null); panel.remove(); } };
}
