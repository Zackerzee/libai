import { sanitizeCreativeWorkspace } from '../services/creative-workspace-state.mjs';
import { captureDocumentSession, validateDocumentSession } from '../services/workspace-document-session.mjs';
import { createCompactGrid } from '../services/compact-grid.mjs';
import { encodeCompactValue, decodeCompactValue } from '../services/compact-value-codec.mjs';

const download = (blob, name) => {
  const url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
const safeName = name => String(name || '画布').replace(/[\\/:*?"<>|]/g, '_');

export function createBlankStageSnapshot(storeApi, currentStore, { width, height, name }) {
  const cols = Number(width), rows = Number(height);
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1 || cols > 5000 || rows > 5000) throw new Error('宽高请填写 1 到 5000 之间的整数');
  const fresh = storeApi.createStore();
  const grid = cols * rows > 1000000 ? createCompactGrid({ width: cols, height: rows })
    : Array.from({ length: rows }, () => Array(cols).fill(null));
  fresh.patchState('patternState', { width: cols, height: rows, grid });
  fresh.patchState('canvasState', { width: cols, height: rows });
  fresh.patchState('paletteState', currentStore.getState().paletteState);
  fresh.patchState('documentState', { name: String(name || '空白画布').trim() || '空白画布' });
  fresh.patchState('statusState', { hasPattern: true, hasSource: false, dirty: true });
  return captureDocumentSession(fresh);
}

export function mountCreativeStagesPanel({ host, workbench, bridge, composeGrid, subscribe = () => () => {}, createCanvas, notify = () => {} }) {
  const panel = document.createElement('details');
  panel.className = 'ws-step-card';
  panel.innerHTML = '<summary>多画布</summary><label class="ws-field">画布名称<input data-stage-name maxlength="80" placeholder="空白画布"></label><div class="ws-selection-actions"><label>宽<input type="number" min="1" max="5000" value="52" data-stage-width></label><label>高<input type="number" min="1" max="5000" value="52" data-stage-height></label><button type="button" data-stage-new>新建画布</button></div><div class="ws-source-buttons"><button type="button" data-stage-save>备份全部画布</button><button type="button" data-stage-load>导入画布备份</button></div><input type="file" accept=".json" hidden><div data-stage-list></div><button type="button" data-stage-export>导出所选画布 PNG</button><p role="status"></p>';
  host.append(panel);
  const list = panel.querySelector('[data-stage-list]'), status = panel.querySelector('[role=status]');
  let busy = false;
  const snapshots = () => {
    const state = workbench.getState();
    return state.order.map(id => ({
      id, name: state.entries[id].name,
      snapshot: id === state.activeId ? captureDocumentSession(window.libmsStore) : state.entries[id].snapshot,
    }));
  };
  let knownIds = new Set();
  const render = () => {
    const selected = new Set([...list.querySelectorAll('input:checked')].map(input => input.value));
    const state = workbench.getState();
    list.replaceChildren();
    for (const id of state.order) {
      const entry = state.entries[id];
      const row = document.createElement('div'), input = document.createElement('input');
      row.className = 'ws-switch-row';
      input.type = 'checkbox'; input.value = id;
      input.checked = !knownIds.has(id) || selected.has(id);
      input.setAttribute('aria-label', `选择导出 ${entry.name}`);
      const activate = document.createElement('button');
      activate.type = 'button'; activate.dataset.stageActivate = id;
      activate.textContent = `${entry.name}${id === state.activeId ? '（当前）' : ''}`;
      activate.setAttribute('aria-current', String(id === state.activeId));
      activate.classList.toggle('is-active', id === state.activeId);
      activate.style.cssText = 'flex:1;text-align:left;overflow-wrap:anywhere';
      row.append(input, activate); list.append(row);
    }
    knownIds = new Set(state.order);
    panel.querySelectorAll('button').forEach(button => button.disabled = busy);
  };
  const run = async operation => {
    if (busy) return; busy = true;
    panel.querySelectorAll('button').forEach(button => button.disabled = true);
    try { await operation(); status.textContent = '已完成'; }
    catch(error) { status.textContent = error.message; notify(error.message); }
    finally { busy = false; panel.querySelectorAll('button').forEach(button => button.disabled = false); }
  };
  panel.querySelector('[data-stage-new]').addEventListener('click', () => run(async () => {
    const options = {
      width: panel.querySelector('[data-stage-width]').value,
      height: panel.querySelector('[data-stage-height]').value,
      name: panel.querySelector('[data-stage-name]').value,
    };
    if (createCanvas) await createCanvas(options);
    else {
      const snapshot = createBlankStageSnapshot(window.libmsStoreApi, window.libmsStore, options);
      const id = await workbench.addSnapshot(snapshot, snapshot.documentState.name);
      await workbench.activate(id);
    }
    render();
  }));
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-stage-activate]');
    if (button) void run(async () => { await workbench.activate(button.dataset.stageActivate); render(); });
  });
  const unsubscribe = subscribe(render);
  render();
  panel.addEventListener('toggle', () => { if(panel.open) render(); });
  panel.querySelector('[data-stage-save]').addEventListener('click', () => run(async () => {
    const value = {format:'libms-workspace',version:1,canvases:snapshots().map(({name,snapshot})=>({name,snapshot:encodeCompactValue(snapshot,{json:true})}))};
    download(new Blob([JSON.stringify(value)],{type:'application/json'}),'拼豆多画布.libms-workspace.json');
  }));
  const input = panel.querySelector('[type=file]');
  panel.querySelector('[data-stage-load]').addEventListener('click',()=>input.click());
  input.addEventListener('change',()=>run(async()=>{
    const file=input.files[0];input.value='';if(!file)return;
    const data=JSON.parse(await file.text());
    if(data?.format!=='libms-workspace'||data.version!==1||!Array.isArray(data.canvases)||!data.canvases.length||data.canvases.length>100)throw new Error('画布备份格式无效');
    // Validate the complete file before adding the first canvas.
    const entries=data.canvases.map(entry=>{const snapshot=validateDocumentSession(decodeCompactValue(entry.snapshot),window.libmsStoreApi);snapshot.documentState.creativeWorkspace=sanitizeCreativeWorkspace(snapshot.documentState.creativeWorkspace);return {name:String(entry.name||'导入画布'),snapshot};});
    for(const entry of entries)await workbench.addSnapshot(entry.snapshot,entry.name);
    render();
  }));
  panel.querySelector('[data-stage-export]').addEventListener('click',()=>run(async()=>{
    const selected=new Set([...list.querySelectorAll('input:checked')].map(input=>input.value));
    for(const entry of snapshots().filter(entry=>selected.has(entry.id))){
      const original=entry.snapshot.patternState.grid;
      const creative=entry.snapshot.documentState.creativeWorkspace;
      const grid=composeGrid ? composeGrid(original,creative,entry.snapshot) : original;
      const width=grid[0]?.length||0,height=grid.length;
      if(!width||!height)continue;
      if(width*height>16_000_000)throw new Error('此画布请使用工作台的大图分块导出');
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(width,height);
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){const color=grid[y][x];if(!color)continue;const at=(y*width+x)*4;pixels.data.set(color.rgb,at);pixels.data[at+3]=255;}
      ctx.putImageData(pixels,0,0);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      if(!blob)throw new Error('画布图片编码失败');
      download(blob,safeName(entry.name)+'.png');
    }
  }));
  return { panel, render, destroy(){unsubscribe?.();panel.remove();} };
}
