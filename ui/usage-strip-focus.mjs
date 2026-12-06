// Selection focus is independent of brush colour and canvas highlight state.
export function usageFocusPaletteId(editor, resolveCell) {
  if (editor.highlightedPaletteId) return editor.highlightedPaletteId;
  if (!['select', 'pan', 'region', 'lasso', 'closed-lasso', 'same', 'connected', 'wand'].includes(editor.tool)) return null;
  return editor.selectedCell ? resolveCell(editor.selectedCell)?.paletteId || null : null;
}

export function centerUsageCard(strip, card, behavior = 'smooth') {
  if (!strip || !card) return false;
  const view = strip.getBoundingClientRect(), item = card.getBoundingClientRect();
  const left = Math.max(0, Math.min(strip.scrollWidth - strip.clientWidth,
    strip.scrollLeft + (item.left + item.right - view.left - view.right) / 2));
  strip.scrollTo({ left, behavior });
  return true;
}
