import { createLocalAIBackground } from '../services/local-ai-background.mjs';

/** getSource returns a Blob, applyResult receives a transparent PNG Blob. */
export function mountLocalAIBackgroundPanel({ host, getSource, getDocumentKey, applyResult, service = createLocalAIBackground() }) {
  const panel = document.createElement('section');
  panel.className = 'ws-panel';
  panel.innerHTML = `<div class="ws-section-title">本地 AI 抠图</div><p class="ws-note">首次使用需下载约 110 MB 模型，兼容模式约 183 MB，下载后浏览器缓存。图片在本机处理，完成后核对预览再应用。</p><button type="button" class="ws-button" data-ai-remove>AI 抠图</button><button type="button" class="ws-button" data-ai-cancel hidden>取消</button><p class="ws-note" role="status" aria-live="polite"></p><img data-ai-preview hidden alt="抠图结果预览" style="max-width:100%;max-height:260px;object-fit:contain;background:repeating-conic-gradient(#ddd 0% 25%,#fff 0% 50%) 0 0 / 16px 16px"><button type="button" class="ws-button" data-ai-apply hidden>应用抠图结果</button>`;
  host.append(panel);
  const start = panel.querySelector('[data-ai-remove]');
  const cancel = panel.querySelector('[data-ai-cancel]');
  const apply = panel.querySelector('[data-ai-apply]');
  const preview = panel.querySelector('[data-ai-preview]');
  const status = panel.querySelector('[role="status"]');
  let controller = null, disposed = false, candidate = null, previewUrl = null;
  const setBusy = busy => { start.disabled = busy; cancel.hidden = !busy; };
  const clearPreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null; candidate = null;
    preview.removeAttribute('src'); preview.hidden = true; apply.hidden = true;
  };
  const stop = () => { controller?.abort(); service.cancel(); };
  cancel.addEventListener('click', stop);
  start.addEventListener('click', async () => {
    const key = getDocumentKey();
    const request = new AbortController(); controller = request;
    clearPreview(); setBusy(true); status.textContent = '正在读取图片…';
    try {
      const blob = await getSource();
      if (request.signal.aborted) return;
      const result = await service.remove(blob, { signal: request.signal, onProgress: detail => {
        if (disposed || controller !== request) return;
        status.textContent = detail.stage === 'download' ? `正在下载模型${Number.isFinite(detail.percent) ? ` ${Math.round(detail.percent)}%` : '…'}`
          : detail.stage === 'fallback' ? '正在切换到兼容模式，处理可能较慢…'
          : detail.stage === 'processing' ? '正在本地抠图…' : '正在加载本地模型…';
      } });
      if (disposed || request.signal.aborted || key !== getDocumentKey()) {
        if (!disposed) status.textContent = '作品已切换，抠图结果已取消';
        return;
      }
      candidate = { blob: result, key };
      previewUrl = URL.createObjectURL(result);
      preview.src = previewUrl; preview.hidden = false; apply.hidden = false;
      status.textContent = '请核对主体和透明区域，确认后应用';
    } catch (error) {
      if (!disposed) status.textContent = error.name === 'AbortError' ? '已取消抠图' : `抠图失败：${error.message}`;
    } finally {
      if (!disposed && controller === request) { controller = null; setBusy(false); }
    }
  });
  apply.addEventListener('click', async () => {
    if (!candidate) return;
    if (candidate.key !== getDocumentKey()) { clearPreview(); status.textContent = '作品已切换，请重新抠图'; return; }
    apply.disabled = true; start.disabled = true;
    try {
      const applied = await applyResult(candidate.blob);
      if (!disposed) { clearPreview(); status.textContent = applied === false ? '已取消应用抠图结果' : '已应用抠图结果'; }
    } catch (error) { if (!disposed) status.textContent = `应用失败：${error.message}`; }
    finally { if (!disposed) { apply.disabled = false; start.disabled = false; } }
  });
  return { cancel: stop, dispose() { disposed = true; stop(); clearPreview(); service.dispose(); panel.remove(); } };
}
