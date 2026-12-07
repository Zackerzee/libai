import test from 'node:test';
import assert from 'node:assert/strict';
import { planSourceFlatCleanup } from '../services/structure-preserving-flat-cleanup.mjs';
import { paletteIdOf } from '../services/palette-identity.js';

const base = { code: 'A', paletteId: 'brand:A', rgb: [240, 230, 210] };
const speck = { code: 'B', paletteId: 'brand:B', rgb: [252, 245, 230] };
const dark = { code: 'K', paletteId: 'brand:K', rgb: [10, 10, 10] };
function fixture() {
  const grid = Array.from({ length: 9 }, () => Array(9).fill(base));
  grid[4][4] = speck;
  const source = { width: 18, height: 18, data: new Uint8ClampedArray(18 * 18 * 4) };
  for (let at = 0; at < source.data.length; at += 4) source.data.set([242, 232, 212, 255], at);
  return { grid, source };
}
function setSourceCell(source, x, y, rgba) {
  for (let yy = y * 2; yy < y * 2 + 2; yy++) for (let xx = x * 2; xx < x * 2 + 2; xx++) {
    source.data.set(rgba, (yy * source.width + xx) * 4);
  }
}

test('source-confirmed flat cleanup removes a bright quantization speck without mutating source/grid or inventing palette identities', () => {
  const { grid, source } = fixture();
  const beforeGrid = structuredClone(grid), beforeSource = source.data.slice();
  const { changes } = planSourceFlatCleanup(grid, source);
  assert.equal(changes.length, 1);
  assert.deepEqual(changes.map(({x,y}) => [x,y]), [[4,4]]);
  assert.strictEqual(changes[0].before, speck);
  assert.strictEqual(changes[0].after, base);
  const beforeIds = new Set(grid.flat().filter(Boolean).map(paletteIdOf));
  const output = grid.map(row => row.slice());
  for (const change of changes) output[change.y][change.x] = change.after;
  const afterIds = new Set(output.flat().filter(Boolean).map(paletteIdOf));
  assert.ok([...afterIds].every(id => beforeIds.has(id)));
  assert.ok(afterIds.size <= beforeIds.size);
  assert.deepEqual(grid, beforeGrid);
  assert.deepEqual(source.data, beforeSource);
});

test('a high-contrast highlight in the original source is retained', () => {
  const { grid, source } = fixture();
  setSourceCell(source, 4, 4, [255,255,255,255]);
  assert.ok(!planSourceFlatCleanup(grid, source).changes.some(change => change.x === 4 && change.y === 4));
});

test('dark contours remain and are never used as a flat replacement', () => {
  const { grid, source } = fixture();
  for (let y = 0; y < 9; y++) { grid[y][4] = dark; setSourceCell(source, 4, y, [10,10,10,255]); }
  const before = structuredClone(grid);
  const { changes } = planSourceFlatCleanup(grid, source);
  assert.ok(changes.every(change => change.before !== dark && change.after !== dark));
  assert.deepEqual(grid, before);
});

test('transparent output holes stay empty and transparent source footprints block flat smoothing', () => {
  const { grid, source } = fixture();
  grid[4][4] = null;
  setSourceCell(source, 4, 4, [0,0,0,0]);
  assert.ok(!planSourceFlatCleanup(grid, source).changes.some(change => change.x === 4 && change.y === 4));
  grid[4][4] = speck;
  assert.ok(!planSourceFlatCleanup(grid, source).changes.some(change => change.x === 4 && change.y === 4));
});

test('explicit protection overrides the flat-source cleanup decision', () => {
  const { grid, source } = fixture();
  assert.equal(planSourceFlatCleanup(grid, source, {isProtected: () => true}).changes.length, 0);
  assert.equal(planSourceFlatCleanup(grid, source, {isProtected: (x,y) => x === 4 && y === 4}).changes.length, 0);
});
