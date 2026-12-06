// Display-only comparison: screen geometry and cached image; never edits beads.
export function splitComparisonGeometry({ box, viewport, fraction = 0.5 } = {}) {
  if (!box || !viewport || ![box.x, box.y, box.width, box.height, viewport.width, viewport.height].every(Number.isFinite)
    || box.width <= 0 || box.height <= 0 || viewport.width <= 0 || viewport.height <= 0) return null;
  const ratio = Number.isFinite(fraction) ? Math.max(0, Math.min(1, fraction)) : 0.5;
  const dividerX = box.x + box.width * ratio;
  const x = Math.max(0, box.x), y = Math.max(0, box.y);
  const right = Math.min(viewport.width, dividerX), bottom = Math.min(viewport.height, box.y + box.height);
  return { dividerX, fraction: ratio, x, y, width: Math.max(0, right - x), height: Math.max(0, bottom - y) };
}

export function drawSplitComparison(ctx, { enabled = false, fraction = 0.5, source = null, box, viewport, mode, referenceOnly = false } = {}) {
  if (!enabled || !source || referenceOnly || !['pattern', 'beads', 'blocks'].includes(mode)) return false;
  const geometry = splitComparisonGeometry({ box, viewport, fraction });
  if (!geometry || geometry.width <= 0 || geometry.height <= 0) return false;
  const { x, y, width, height } = geometry;
  ctx.save();
  try {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip();
    // Opaque checker hides the rendered beads beneath transparent source pixels.
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, width, height);
    const tile = 12, left = Math.floor(x / tile), top = Math.floor(y / tile);
    ctx.fillStyle = '#e7e7eb';
    for (let row = top; row * tile < y + height; row++) {
      for (let col = left; col * tile < x + width; col++) {
        if ((row + col) % 2 === 0) ctx.fillRect(col * tile, row * tile, tile, tile);
      }
    }
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(source, box.x, box.y, box.width, box.height);
  } catch {
    // Failed/invalidated cached images leave the existing artwork usable.
    ctx.clearRect(x, y, width, height);
    return false;
  } finally {
    ctx.restore();
  }
  return true;
}
