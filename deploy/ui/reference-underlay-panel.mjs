import { resolveReferenceImage } from '../services/reference-underlay.mjs';

export function mountReferenceUnderlayPanel({
  host, getReference, getDocumentKey, patchReference,
  hasCanvas = () => true, getSourceUrl = () => '', subscribe = () => () => {},
}) {
  const doc = host.ownerDocument;
  const panel = doc.createElement('div');
  panel.className = 'ws-reference-underlay';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', '参考图与垫图');
  panel.style.cssText = 'display:flex;flex-wrap:nowrap;flex:0 0 auto;gap:5px;align-items:center;min-width:0;white-space:nowrap';
  panel.innerHTML = '<button type="button" class="ws-button" id="ws-underlay-upload">上传垫图</button><input type="file" id="ws-underlay-file" accept="image/*" hidden><select id="ws-underlay-target" aria-label="选择对照图片"><option value="reference">参考图</option><option value="underlay">垫图</option></select><button type="button" class="ws-button" id="ws-underlay-remove">删除垫图</button><span class="ws-note" role="status" aria-live="polite" style="max-width:260px;overflow-wrap:anywhere"></span>';
  host.append(panel);
  const upload = panel.querySelector('#ws-underlay-upload');
  const input = panel.querySelector('#ws-underlay-file');
  const target = panel.querySelector('#ws-underlay-target');
  const remove = panel.querySelector('#ws-underlay-remove');
  const status = panel.querySelector('[role="status"]');
  status.id = 'ws-underlay-status';
  status.style.cssText = 'position:fixed;bottom:64px;left:50%;transform:translateX(-50%);z-index:1000;max-width:min(360px,85vw);padding:7px 10px;border:1px solid var(--ws-border,#ccc);border-radius:6px;background:var(--ws-panel-bg,Canvas);color:var(--ws-text,CanvasText);white-space:normal;overflow-wrap:anywhere;box-shadow:0 2px 8px #0002';
  doc.body.append(status);
  upload.setAttribute('aria-describedby', status.id);
  target.style.cssText = 'max-width:110px;height:26px;padding:0 4px';
  let revision = 0, busy = false, disposed = false, reader = null;
  let documentKey = getDocumentKey();

  const cancel = () => {
    revision++;
    reader?.abort();
    reader = null;
    busy = false;
  };
  const render = () => {
    if (disposed) return;
    const currentKey = getDocumentKey();
    if (currentKey !== documentKey) {
      cancel(); documentKey = currentKey; status.textContent = '';
    }
    const reference = getReference();
    const hasUnderlay = Boolean(reference.underlayUrl);
    const hasBase = Boolean(reference.url || getSourceUrl());
    const resolved = resolveReferenceImage(reference, getSourceUrl());
    upload.disabled = busy || !hasCanvas();
    upload.textContent = hasUnderlay ? '替换垫图' : '上传垫图';
    upload.title = hasUnderlay ? `垫图：${reference.underlayName || '已上传原图'}，沿用参考图的位置和缩放` : '上传同尺寸原图，沿用参考图的位置和缩放';
    target.hidden = !hasUnderlay;
    target.disabled = busy;
    target.value = resolved.activeImage;
    target.querySelector('[value="reference"]').disabled = !hasBase;
    remove.hidden = !hasUnderlay;
    remove.disabled = busy;
    status.hidden = !status.textContent;
  };
  const readFile = file => new Promise((resolve, reject) => {
    reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('垫图读取失败，请重新选择图片'));
    reader.onabort = () => reject(new DOMException('已取消读取', 'AbortError'));
    reader.readAsDataURL(file);
  });
  upload.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files?.[0]; input.value = '';
    if (!file || disposed) return;
    cancel();
    const request = revision, key = getDocumentKey();
    documentKey = key;
    const isCurrent = () => !disposed && request === revision && key === getDocumentKey();
    busy = true; status.textContent = '正在读取垫图…'; render();
    try {
      const url = await readFile(file);
      if (!isCurrent()) return;
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!isCurrent()) return;
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('请选择可正常打开的图片');
      patchReference({ underlayUrl: url, underlayName: file.name || '垫图', activeImage: 'underlay', visible: true });
      status.textContent = '';
    } catch (error) {
      if (isCurrent()) status.textContent = error.name === 'AbortError' ? '已取消上传' : '垫图读取失败，请选择有效图片';
    } finally {
      if (isCurrent()) { busy = false; reader = null; render(); }
      else if (!disposed && request === revision) { cancel(); render(); }
    }
  });
  target.addEventListener('change', () => {
    const reference = getReference();
    if (target.value === 'underlay' && !reference.underlayUrl) return;
    patchReference({ activeImage: target.value, visible: true,
      ...(target.value === 'reference' && !reference.url && getSourceUrl() ? { useSource: true } : {}) });
    render();
  });
  remove.addEventListener('click', () => {
    cancel();
    const reference = getReference();
    patchReference({ underlayUrl: '', underlayName: '', activeImage: 'reference',
      ...(!reference.url && !getSourceUrl() ? { visible: false, adjusting: false, displayMode: 'normal' } : {}) });
    status.textContent = ''; render();
  });
  const unsubscribe = subscribe(render);
  render();
  return { panel, render, cancel, destroy() { disposed = true; cancel(); unsubscribe?.(); status.remove(); panel.remove(); } };
}
