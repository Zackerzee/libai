// Prefer ambiguous samples, then check the remaining printed cells in reading order.
export function reviewPlan({grid, rec, edits, ocrResults}, limit = 32) {
  const pending = new Set(), batch = new Set();
  let remaining = 0, conflicts = 0, skipped = 0;
  for (const [key, result] of ocrResults) {
    if (result.accepted || result.status === 'agreed') continue;
    if (result.optional) skipped++;
    else { pending.add(key); conflicts++; }
  }
  for (const {r,c} of rec.uncertain || []) {
    const key = r + ',' + c;
    if (edits.has(key) || ocrResults.get(key)?.status === 'agreed' || ocrResults.get(key)?.accepted) continue;
    pending.add(key);
    if (grid[r]?.[c] && !ocrResults.has(key) && batch.size < limit) batch.add(key);
  }
  if (!limit) return {pending, conflicts, skipped};
  for (let r=0; r<grid.length; r++) {
    for (let c=0; c<grid[r].length; c++) {
      if (!grid[r][c]) continue;
      const key = r + ',' + c;
      if (edits.has(key) || ocrResults.has(key)) continue;
      remaining++;
      if (batch.size < limit) batch.add(key);
    }
  }
  return {pending, batch:[...batch], remaining, conflicts, skipped};
}
