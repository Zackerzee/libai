// Screen buffers only: never changes grid dimensions, palette or export size.
export function screenPixelRatio(width, height, ratio = globalThis.devicePixelRatio || 1, activeLayers = 1) {
  const w = Math.max(1, Number(width) || 1), h = Math.max(1, Number(height) || 1);
  const layers = Math.max(1, Math.ceil(Number(activeLayers) || 1));
  // Aggregate screen budget: 32M RGBA pixels (~128 MiB), not 16M per layer.
  const pixels = Math.min(4096 * 4096, Math.floor((32 * 1024 * 1024 - 1) / layers));
  let dpr = Math.min(3, Math.max(1, Number(ratio) || 1), Math.sqrt(pixels / (w * h)), 8192 / Math.max(w, h));
  while (Math.round(w * dpr) * Math.round(h * dpr) > pixels) dpr *= .999;
  return dpr;
}
