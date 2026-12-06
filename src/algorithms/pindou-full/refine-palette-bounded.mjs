import C from './color.mjs';
import Q from './quantize.mjs';

/** Same ordered palette refinement as the pinned engine, without one JS array per cell.
 * Float64 preserves the original error comparisons; position breaks equal-error ties
 * in the original row-major order. Lab is recomputed only for visited candidates.
 */
export function refinePaletteBounded(grid, w, h, pal, sub, want, alphaTh, rounds) {
  rounds = rounds || 6;
  const n = w * h;
  const inSub = {};
  sub.forEach(c => { inSub[c.code] = 1; });
  let errors, positions;
  for (let pass = 0; pass < rounds; pass++) {
    const idx = Q.remap(grid, w, h, sub, { dither: 'none', alphaTh });
    const counts = new Int32Array(sub.length);
    for (let p = 0; p < n; p++) if (idx[p] >= 0) counts[idx[p]]++;
    const kept = [], keptMap = new Int32Array(sub.length).fill(-1);
    for (let i = 0; i < sub.length; i++) {
      if (counts[i] > 0) { keptMap[i] = kept.length; kept.push(sub[i]); }
      else delete inSub[sub[i].code];
    }
    sub = kept;
    if (sub.length >= want) break;

    // Reuse these buffers across rounds instead of retaining successive error lists.
    errors ||= new Float64Array(n);
    positions ||= new Uint32Array(n);
    const tmp = [0, 0, 0];
    let count = 0, alreadyOrdered = true, previousError = Infinity;
    for (let p = 0; p < n; p++) {
      const q = idx[p];
      if (q < 0) continue;
      let m = keptMap[q];
      if (m < 0) m = 0;
      const i4 = p * 4;
      C.rgbToLab(grid[i4], grid[i4 + 1], grid[i4 + 2], tmp);
      const t = sub[m] ? sub[m].lab : [0, 0, 0];
      errors[p] = C.deltaE76sq(tmp[0], tmp[1], tmp[2], t[0], t[1], t[2]);
      // Candidates below 4 are never visited by the reference loop.
      if (errors[p] < 4) continue;
      if (errors[p] > previousError) alreadyOrdered = false;
      previousError = errors[p];
      positions[count++] = p;
    }
    if (!count) break;
    const ordered = positions.subarray(0, count);
    if (!alreadyOrdered) ordered.sort((a, b) => errors[b] - errors[a] || a - b);
    let need = want - sub.length, added = 0;
    for (let e = 0; e < count && need > 0; e++) {
      const p = ordered[e], error = errors[p];
      if (error < 4) break;
      const i4 = p * 4;
      C.rgbToLab(grid[i4], grid[i4 + 1], grid[i4 + 2], tmp);
      let best = -1, bd = Infinity;
      for (let j = 0; j < pal.length; j++) {
        if (inSub[pal[j].code]) continue;
        const d = C.deltaE76sq(tmp[0], tmp[1], tmp[2], pal[j].lab[0], pal[j].lab[1], pal[j].lab[2]);
        if (d < bd) { bd = d; best = j; }
      }
      if (best < 0) break;
      if (bd >= error * 0.9) continue;
      inSub[pal[best].code] = 1;
      sub.push(pal[best]);
      need--; added++;
    }
    if (!added) break;
  }
  return sub;
}
