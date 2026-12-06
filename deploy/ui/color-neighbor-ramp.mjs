import { buildRampIndex, shadeRampForDisplay } from '../services/bead-shade-ramp.mjs';
import { paletteIdOf } from '../services/palette-identity.js';

// Derived UI suggestions only: never generate colours or modify palette data.
// The bridge returns cloned colours and arrays on every call. Cache the graph
// by its ordered identities and RGB contents, not those transient references.
// Bound retention so changing custom palettes does not retain unbounded graphs.
const memo = new Map();
export function colorNeighborRamp(palette, paletteId, cache = palette) {
  const key = JSON.stringify(palette.map(color => [paletteIdOf(color),color.rgb]));
  let entry = memo.get(key);
  if (!entry) {
    entry = { index: buildRampIndex(palette), results: new Map() };
    memo.set(key, entry);
    if (memo.size > 4) memo.delete(memo.keys().next().value);
  }
  const identity = paletteId == null ? null : String(paletteId);
  const base = entry.index.colors.find(color => identity !== null && paletteIdOf(color) === identity);
  if (!base) return [];
  let stored = entry.results.get(identity);
  if (!stored) {
    stored = { slots: shadeRampForDisplay(entry.index, base, 2, 'palette').map(color => color === null ? -1 : entry.index.colors.indexOf(color)), row: null };
    entry.results.set(identity, stored);
  }
  // Return this invocation's real active-palette objects, never retained clones.
  const result = stored.slots.map(index => index < 0 ? null : palette[index]);
  if (stored.row && result.every((color,index) => color === stored.row[index])) return stored.row;
  stored.row = result;
  return result;
}
