import { rgbToLab } from '../smart-preprocessing/palette-engine.mjs';
import { paletteIdOf } from './palette-identity.js';

// Separate skin/orange, yellow hair, and cooler families before simplifying tones.
// Neutral highlights stay in the neutral family regardless of their unstable hue angle.
function colorFamily(lightness, a, b) {
  const chroma = Math.hypot(a, b);
  if (chroma < 12) return 'neutral';
  const hue = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
  const boundaries = [25, 75, 110, 165, 220, 300, 325];
  const family = boundaries.findIndex(boundary => hue < boundary);
  return family < 0 ? 0 : family;
}

function usageCounts(usedColors) {
  if (!usedColors) return null;
  const counts = new Map();
  const entries = usedColors instanceof Map ? usedColors.entries()
    : usedColors.map(entry => [typeof entry === 'string' ? entry : paletteIdOf(entry), entry.count ?? 1]);
  for (const [id, count] of entries) {
    if (id != null && Number.isFinite(Number(count)) && Number(count) > 0) counts.set(String(id), Number(count));
  }
  return counts;
}

function representativeLevels(entries, levels) {
  if (entries.length <= levels) return entries;
  const sorted = [...entries].sort((a, b) => a.lab[0] - b.lab[0] || a.order - b.order);
  const first = sorted[0], last = sorted.at(-1);
  const selected = [first];
  for (let level = 1; level < levels - 1; level++) {
    const target = first.lab[0] + (last.lab[0] - first.lab[0]) * level / (levels - 1);
    let best = null, bestDistance = Infinity;
    for (const entry of sorted) {
      if (selected.includes(entry) || entry === last) continue;
      const distance = Math.abs(entry.lab[0] - target);
      if (distance < bestDistance || distance === bestDistance && entry.count > best.count) {
        best = entry;
        bestDistance = distance;
      }
    }
    if (best) selected.push(best);
  }
  selected.push(last);
  return selected.sort((a, b) => a.lab[0] - b.lab[0] || a.order - b.order);
}

/** Build once per palette/effect revision; calling the mapper never scans grid pixels. */
export function createCelShadeMapper(palette, { levels = 3, protectDetails = true, usedColors = null } = {}) {
  const count = Number.isFinite(Number(levels)) ? Math.max(2, Math.min(5, Math.round(Number(levels)))) : 3;
  const usage = usageCounts(usedColors);
  const families = new Map(), mapping = new Map();
  for (const [order, color] of (palette || []).entries()) {
    const id = paletteIdOf(color);
    if (!id || !Array.isArray(color?.rgb) || color.rgb.length !== 3 || !color.rgb.every(Number.isFinite)) continue;
    const lab = rgbToLab(color.rgb), chroma = Math.hypot(lab[1], lab[2]);
    const protectedColor = protectDetails && (lab[0] <= 15 || lab[0] >= 94 && chroma < 18);
    const entry = { color, id, lab, order, protectedColor, count: usage?.get(id) ?? 1 };
    if (protectedColor) { mapping.set(id, color); continue; }
    const family = colorFamily(...lab);
    if (!families.has(family)) families.set(family, []);
    families.get(family).push(entry);
  }
  for (const family of families.values()) {
    const used = usage ? family.filter(entry => usage.has(entry.id)) : family;
    // With no source evidence in a family, leave its colors unchanged.
    if (!used.length) { family.forEach(entry => mapping.set(entry.id, entry.color)); continue; }
    const anchors = representativeLevels(used, count);
    for (const entry of family) {
      let best = anchors[0], bestDistance = Infinity;
      for (const anchor of anchors) {
        const distance = Math.abs(entry.lab[0] - anchor.lab[0]);
        if (distance < bestDistance) { best = anchor; bestDistance = distance; }
      }
      mapping.set(entry.id, best.color);
    }
  }
  return color => color == null ? color : mapping.get(paletteIdOf(color)) ?? color;
}

/** Return stable source-identity to real-color entries without traversing a grid. */
export function buildCelShadeMapping(palette, options = {}) {
  const mapColor = createCelShadeMapper(palette, options);
  return new Map((palette || []).filter(color => paletteIdOf(color)).map(color => [paletteIdOf(color), mapColor(color)]));
}
