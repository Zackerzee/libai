export function candidatePixels(candidate) {
  const data = new Uint8ClampedArray(candidate.width * candidate.height * 4);
  for (let y = 0; y < candidate.height; y++) for (let x = 0; x < candidate.width; x++) {
    const color = candidate.grid[y][x];
    if (color === null) continue;
    const offset = (y * candidate.width + x) * 4;
    data.set(color.rgb, offset); data[offset + 3] = 255;
  }
  return data;
}

/** Two prepared images; slider input changes clipping only, never generation. */
export function mountOptimizationComparison({ host, candidate, sourceUrl, sourceDescriptor, document: doc = host.ownerDocument, createImage = () => new doc.defaultView.Image() }) {
  const root = doc.createElement('div'), viewport = doc.createElement('div'), original = doc.createElement('canvas'), proposal = doc.createElement('canvas'), range = doc.createElement('input');
  root.className = 'ws-optimization-comparison';
  Object.assign(root.style, { position: 'relative', overflow: 'hidden', aspectRatio: `${candidate.width}/${candidate.height}`, maxHeight: '320px' });
  Object.assign(viewport.style, { position: 'absolute', inset: '0', transformOrigin: '0 0' });
  for (const canvas of [original, proposal]) Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', imageRendering: 'pixelated' });
  original.width = proposal.width = candidate.width; original.height = proposal.height = candidate.height;
  original.setAttribute('aria-label', '原图，同取景，未调色'); proposal.setAttribute('aria-label', '优化候选');
  const context = proposal.getContext('2d'), pixels = context.createImageData(candidate.width, candidate.height);
  pixels.data.set(candidatePixels(candidate)); context.putImageData(pixels, 0, 0);
  range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1'; range.value = '50';
  range.setAttribute('data-ws-slider-custom', 'true');
  range.setAttribute('aria-label', '拖动比较原图与优化候选');
  Object.assign(range.style, { position: 'absolute', left: '0', bottom: '0', width: '100%', margin: '0', zIndex: '2' });
  const update = () => { const value = Math.max(0, Math.min(100, Number(range.value) || 0)); proposal.style.clipPath = `inset(0 0 0 ${value}%)`; range.setAttribute('aria-valuetext', `原图 ${value}%，优化候选 ${100 - value}%`); };
  range.addEventListener('input', update); update();
  viewport.append(original, proposal); root.append(viewport, range); host.append(root);
  const caption = doc.createElement('span'); caption.textContent = '原图（同取景，未调色）／优化候选';
  Object.assign(caption.style, { position: 'absolute', left: '4px', top: '4px', fontSize: '10px', pointerEvents: 'none' }); root.append(caption);
  let disposed = false;
  const image = createImage();
  const ready = new Promise((resolve, reject) => {
    image.onload = () => {
      if (!disposed) {
        // Preserve visible source detail rather than first reducing it to bead
        // resolution; cap this viewing-only buffer to a 2048px long edge.
        const imageWidth = image.naturalWidth || candidate.width, imageHeight = image.naturalHeight || candidate.height;
        const box = sourceDescriptor?.cropBox ?? { x: 0, y: 0, width: imageWidth, height: imageHeight };
        if (!['x', 'y', 'width', 'height'].every(key => Number.isInteger(box[key])) || box.x < 0 || box.y < 0 || box.width < 1 || box.height < 1 || box.x + box.width > imageWidth || box.y + box.height > imageHeight) { reject(new Error('比较原图裁剪范围无效')); return; }
        const { width, height } = box;
        const scale = Math.min(1, 2048 / Math.max(width, height));
        original.width = Math.max(1, Math.round(width * scale)); original.height = Math.max(1, Math.round(height * scale));
        const originalContext = original.getContext('2d');
        const fill = sourceDescriptor?.transparentFill;
        if (fill !== undefined && fill !== null) {
          if (typeof fill !== 'string' || !/^#?[0-9a-f]{6}$/i.test(fill.trim())) { reject(new Error('比较原图背景描述无效')); return; }
          originalContext.fillStyle = `#${fill.trim().replace(/^#/, '')}`; originalContext.fillRect(0, 0, original.width, original.height);
        }
        originalContext.drawImage(image, box.x, box.y, width, height, 0, 0, original.width, original.height);
      }
      resolve();
    };
    image.onerror = () => reject(new Error('原图加载失败，无法比较'));
    image.src = sourceUrl;
  });
  return { ready, setViewport({ x = 0, y = 0, scale = 1 } = {}) { if ([x, y, scale].every(Number.isFinite) && scale > 0) viewport.style.transform = `translate(${x}px, ${y}px) scale(${scale})`; }, dispose() { disposed = true; image.onload = image.onerror = null; original.width = proposal.width = 0; range.removeEventListener('input', update); root.remove(); } };
}
