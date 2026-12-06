import { createLatestFrameTask } from '../services/latest-frame-task.mjs';
import { screenPixelRatio } from './canvas-pixel-budget.mjs';
// Disposable screen-only preview. Never writes a grid, palette, history or project.
export function previewDimensions(width, height, edge) {
  const factor = edge / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)) };
}

export function createSizeDragPreview(container, viewport, getResult, { document: doc = document, requestFrame = requestAnimationFrame, cancelFrame = cancelAnimationFrame } = {}) {
  let source = null, overlay = null, sample = null, original = null, pending = null;
  let hiddenLayers = [];
  let lastFrame = null;
  const hide = () => {
    task.invalidate();pending = null;
    hiddenLayers.forEach(([node, visibility]) => { node.style.visibility = visibility; });
    hiddenLayers = [];
    overlay?.remove(); overlay = null; source = null; sample = null; original = null; lastFrame = null;
  };
  const show = (edge, patternSource = null, dimensions = null) => {
    const result = getResult();
    if (!result.grid?.length || !result.width || !result.height) return false;
    if (original && (original.grid !== result.grid || original.sourceUrl !== result.sourceUrl)) hide();
    if (!original) {
      original = { grid: result.grid, width: result.width, height: result.height, sourceUrl: result.sourceUrl };
      const bitmap = patternSource || result;
      original.patternWidth=bitmap.width;original.patternHeight=bitmap.height;
      source = doc.createElement('canvas'); source.width = bitmap.width; source.height = bitmap.height;
      const ctx = source.getContext('2d'), pixels = ctx.createImageData(bitmap.width, bitmap.height);
      for (let y = 0; y < bitmap.height; y++) for (let x = 0; x < bitmap.width; x++) {
        const color = bitmap.grid[y]?.[x]; if (!color?.rgb) continue;
        const offset = (y * bitmap.width + x) * 4;
        pixels.data[offset] = color.rgb[0]; pixels.data[offset + 1] = color.rgb[1]; pixels.data[offset + 2] = color.rgb[2]; pixels.data[offset + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      sample = doc.createElement('canvas'); overlay = doc.createElement('canvas');
      overlay.dataset.sizePreview = 'true'; overlay.setAttribute('aria-hidden', 'true');
      Object.assign(overlay.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '10' });
      container.append(overlay);
    }
    pending = dimensions || previewDimensions(original.patternWidth, original.patternHeight, edge);
    task.request(pending);
    return true;
  };
  const task=createLatestFrameTask({requestFrame,cancelFrame,run:()=>{
      if (!pending || getResult().grid !== original?.grid) { hide(); return; }
      const cssWidth=container.clientWidth,cssHeight=container.clientHeight;
      const dpr=screenPixelRatio(cssWidth,cssHeight);
      const from = viewport.gridToScreen(0, 0), to = viewport.gridToScreen(original.width, original.height);
      const frame=[pending.width,pending.height,cssWidth,cssHeight,dpr,from.x,from.y,to.x,to.y];
      if(lastFrame&&frame.every((value,index)=>value===lastFrame[index]))return;
      lastFrame=frame;
      if(sample.width!==pending.width)sample.width = pending.width;
      if(sample.height!==pending.height)sample.height = pending.height;
      const small = sample.getContext('2d'); small.imageSmoothingEnabled = false; small.drawImage(source, 0, 0, sample.width, sample.height);
      const width=Math.max(1,Math.round(cssWidth*dpr)),height=Math.max(1,Math.round(cssHeight*dpr));
      if(overlay.width!==width)overlay.width=width;
      if(overlay.height!==height)overlay.height=height;
      overlay.style.width = `${cssWidth}px`; overlay.style.height = `${cssHeight}px`;
      const out = overlay.getContext('2d'); out.setTransform(dpr, 0, 0, dpr, 0, 0); out.imageSmoothingEnabled = false;
      out.clearRect?.(0,0,container.clientWidth,container.clientHeight);
      out.drawImage(sample, from.x, from.y, to.x - from.x, to.y - from.y);
      if (!hiddenLayers.length) hiddenLayers = [...container.querySelectorAll('.ws-layer')].map(node => { const previous = node.style.visibility; node.style.visibility = 'hidden'; return [node, previous]; });
    }});
  return { show, hide, isActive: () => Boolean(original) };
}
