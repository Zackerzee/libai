import { paletteIdOf } from './palette-identity.js';

const dimension = value => Number.isInteger(value) && value >= 1 && value <= 500;
const keyOf = color => JSON.stringify([paletteIdOf(color), color?.code, color?.rgb]);
const validColor = color => paletteIdOf(color) !== null && typeof color?.code === 'string' && color.code.length > 0 && Array.isArray(color.rgb) && color.rgb.length === 3 && color.rgb.every(value => Number.isInteger(value) && value >= 0 && value <= 255);
function paletteIndex(palette) {
  if (!Array.isArray(palette) || !palette.length || !palette.every(validColor)) throw new TypeError('基线色板无效');
  const index = new Map();
  for (let i = 0; i < palette.length; i++) if (!index.has(keyOf(palette[i]))) index.set(keyOf(palette[i]), i);
  return index;
}

/** Compact private task input; never retains or writes formal grid rows. */
export async function encodeOptimizationBaseline(grid, palette, { signal, batchRows = 8, yieldControl = () => new Promise(resolve => setTimeout(resolve, 0)) } = {}) {
  const height = grid?.length, width = grid?.[0]?.length;
  if (!dimension(width) || !dimension(height) || !Array.isArray(grid) || !Number.isInteger(batchRows) || batchRows < 1) throw new TypeError('基线尺寸或批次无效');
  const check = () => { if (signal?.aborted) { const error = new Error('基线快照已取消'); error.name = 'AbortError'; throw error; } };
  check();
  const index = paletteIndex(palette), checked = new WeakMap(), result = new Int32Array(width * height);
  for (let y = 0; y < height; y++) {
    check();
    const row = grid[y];
    if (!Array.isArray(row) || row.length !== width) throw new TypeError('基线网格必须为矩形');
    for (let x = 0; x < width; x++) {
      const color = row[x];
      if (color === null) { result[y * width + x] = -1; continue; }
      let value = color && typeof color === 'object' ? checked.get(color) : undefined;
      if (value === undefined) {
        if (!validColor(color)) throw new TypeError('基线含非法色号');
        value = index.get(keyOf(color));
        if (value === undefined) throw new TypeError('基线色号不属于当前色板');
        checked.set(color, value);
      }
      result[y * width + x] = value;
    }
    if ((y + 1) % batchRows === 0) { await yieldControl(); check(); }
  }
  check();
  return result;
}

/** Rows are detached; cells reference the supplied private worker palette. */
export function decodeOptimizationBaseline(indices, width, height, palette) {
  if (!dimension(width) || !dimension(height) || !(indices instanceof Int32Array) || indices.length !== width * height) throw new TypeError('基线索引或尺寸无效');
  paletteIndex(palette);
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    const value = indices[y * width + x];
    if (value === -1) return null;
    if (value < 0 || value >= palette.length) throw new TypeError('基线索引超出色板');
    return palette[value];
  }));
}
