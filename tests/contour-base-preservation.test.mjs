import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleGridLocalFusion } from '../smart-preprocessing/local-fusion-sampler.mjs';
import { SAMPLING_CONFIG_V2 } from '../smart-preprocessing/generation-engine-v2.mjs';

function fixture(withLine) {
  const source = { width: 64, height: 48, data: new Uint8ClampedArray(64 * 48 * 4) };
  for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
    source.data.set([...(withLine && x === 32 ? [10, 10, 10] : [230, 190, 160]), 255], (y * 64 + x) * 4);
  }
  const width = 16, height = 12;
  const colors = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => (
    x === 1 && y === 1 ? null : { r: 229.125 + x / 1000, g: 189.375 + y / 1000, b: 159.625 }
  )));
  const features = Array.from({ length: height }, () => Array(width).fill({ marker: 'base-evidence' }));
  const baseSampled = { colors, features, resolvedMode: 'linear-mean', modeMap: Uint8Array.from({ length: width * height }, (_, i) => i % 4) };
  return { source, width, height, baseSampled };
}

test('contour overlay leaves flat base floats, null alpha and original cleanup evidence unchanged', () => {
  const { source, width, height, baseSampled } = fixture(false);
  const before = structuredClone(baseSampled), sourceBefore = source.data.slice();
  const result = sampleGridLocalFusion(source, width, height, 'fusion-contour-lines', SAMPLING_CONFIG_V2, { baseSampled });
  assert.deepEqual(result.colors, before.colors);
  assert.strictEqual(result.features, baseSampled.features);
  assert.strictEqual(result.modeMap, baseSampled.modeMap);
  assert.equal(result.resolvedMode, baseSampled.resolvedMode);
  assert.deepEqual(baseSampled, before);
  assert.deepEqual(source.data, sourceBefore);
});

test('a detected narrow ridge changes only its neighborhood, preserving distant flat colors and holes', () => {
  const { source, width, height, baseSampled } = fixture(true);
  const before = structuredClone(baseSampled);
  const result = sampleGridLocalFusion(source, width, height, 'fusion-contour-lines', SAMPLING_CONFIG_V2, { baseSampled });
  assert.ok(result.diagnostics.external.ridgeCells > 0);
  assert.ok(result.colors.some(row => row.some(color => color && color.r < 100)));
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (x < 6 || x > 10) assert.deepEqual(result.colors[y][x], before.colors[y][x]);
  }
  assert.equal(result.colors[1][1], null);
  assert.deepEqual(baseSampled, before);
  assert.strictEqual(result.modeMap, baseSampled.modeMap);
});
