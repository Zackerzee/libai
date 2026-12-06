const IDENTITY_KEYS = ['documentKey', 'sourceVersion', 'parameterVersion', 'paletteVersion', 'gridVersion'];
const STATUSES = new Set(['invalid', 'degraded', 'unconfirmed', 'comparable']);
const ownedSnapshots = new WeakSet();
const colorKey = color => JSON.stringify([paletteIdOf(color), color?.code, color?.rgb]);
const dimension = value => Number.isInteger(value) && value >= 1 && value <= 500;
const validColor = color => color && paletteIdOf(color) !== null && typeof color.code === 'string' && color.code.length > 0 && Array.isArray(color.rgb) && color.rgb.length === 3 && color.rgb.every(value => Number.isInteger(value) && value >= 0 && value <= 255);
const validIdentity = identity => identity && IDENTITY_KEYS.every(key => typeof identity[key] === 'string' ? identity[key].length > 0 : typeof identity[key] === 'number' && Number.isFinite(identity[key]));
const freeze = value => {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError('候选元数据必须是有限数值');
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) throw new TypeError('候选元数据必须是普通数据对象');
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
};

export function isCandidateCurrent(candidate, identity) {
  return validIdentity(identity) && validIdentity(candidate?.identity) && IDENTITY_KEYS.every(key => candidate.identity[key] === identity[key]);
}

export function validateCandidate(candidate, { identity, width, height, palette, maxColors, baselineGrid } = {}) {
  const errors = [];
  if (!candidate || typeof candidate !== 'object') return { valid: false, errors: ['candidate'] };
  if (typeof candidate.id !== 'string' || !candidate.id) errors.push('id');
  if (!validIdentity(candidate.identity) || (identity && !isCandidateCurrent(candidate, identity))) errors.push('identity');
  if (!candidate.algorithm || typeof candidate.algorithm.id !== 'string' || !candidate.algorithm.id || typeof candidate.algorithm.version !== 'string' || !candidate.algorithm.version) errors.push('algorithm');
  if (!STATUSES.has(candidate.status)) errors.push('status');
  if (!dimension(candidate.width) || !dimension(candidate.height) || (width !== undefined && candidate.width !== width) || (height !== undefined && candidate.height !== height)) errors.push('dimensions');
  if (!Number.isFinite(candidate.elapsedMs) || candidate.elapsedMs < 0) errors.push('elapsedMs');
  const colors = palette ?? candidate.palette;
  if (!Array.isArray(colors) || !colors.length || !colors.every(validColor)) errors.push('palette');
  const allowed = new Set((Array.isArray(colors) ? colors : []).map(colorKey));
  const used = new Set();
  const checkedColors = new WeakMap();
  const grid = candidate.grid;
  if (!Array.isArray(grid) || grid.length !== candidate.height || grid.some(row => !Array.isArray(row) || row.length !== candidate.width)) errors.push('grid');
  else {
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
      const cell = grid[y][x];
      if (cell !== null) {
        let key = cell && typeof cell === 'object' ? checkedColors.get(cell) : undefined;
        if (key === undefined && validColor(cell)) {
          key = colorKey(cell); checkedColors.set(cell, key);
        }
        if (key === undefined || !allowed.has(key)) errors.push('color');
        else used.add(key);
      }
      if (baselineGrid && (!Array.isArray(baselineGrid[y]) || x >= baselineGrid[y].length || (cell === null) !== (baselineGrid[y][x] === null))) errors.push('transparency');
    }
  }
  if (baselineGrid && (baselineGrid.length !== candidate.height || baselineGrid.some(row => !Array.isArray(row) || row.length !== candidate.width))) errors.push('transparency');
  const limit = maxColors ?? candidate.maxColors;
  if (!Number.isInteger(limit) || limit < 1 || used.size > limit) errors.push('maxColors');
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}

export function createCandidate({ id, identity, algorithm, width, height, grid, palette, maxColors = palette?.length, metrics = {}, elapsedMs = 0, status = 'unconfirmed' }) {
  const raw = { id, identity, algorithm, width, height, grid, palette, maxColors, metrics, elapsedMs, status };
  const validation = validateCandidate(raw);
  if (!validation.valid) throw new TypeError(`候选数据无效：${validation.errors.join(', ')}`);
  const snapshotPalette = palette.map(color => freeze(structuredClone(color)));
  const lookup = new Map(snapshotPalette.map(color => [colorKey(color), color]));
  const cellSnapshots = new WeakMap();
  const snapshotCell = cell => {
    if (cell === null) return null;
    if (!cellSnapshots.has(cell)) cellSnapshots.set(cell, lookup.get(colorKey(cell)));
    return cellSnapshots.get(cell);
  };
  const candidate = freeze({ id, identity: Object.fromEntries(IDENTITY_KEYS.map(key => [key, identity[key]])), algorithm: { id: algorithm.id, version: algorithm.version }, width, height,
    grid: grid.map(row => row.map(snapshotCell)), palette: snapshotPalette, maxColors,
    metrics: structuredClone(metrics), elapsedMs, status });
  ownedSnapshots.add(candidate);
  return candidate;
}

export async function createCandidateAsync(input, { signal, batchRows = 8, yieldControl = () => new Promise(resolve => setTimeout(resolve, 0)) } = {}) {
  const { width, height, grid: sourceGrid } = input;
  if (!Number.isInteger(batchRows) || batchRows < 1) throw new TypeError('候选批次无效');
  if (!dimension(input.width) || !dimension(input.height) || !Array.isArray(input.grid) || input.grid.length !== input.height) throw new TypeError('候选尺寸无效');
  const checkCancelled = () => { if (signal?.aborted) { const error = new Error('候选创建已取消'); error.name = 'AbortError'; throw error; } };
  checkCancelled();
  // Capture metadata before yielding. Input grid is a private worker result;
  // callers must still reject version changes before publishing this snapshot.
  const metadata = createCandidate({ ...input, height: 1, grid: [Array(input.width).fill(null)] });
  const lookup = new Map(metadata.palette.map(color => [colorKey(color), color]));
  const checked = new WeakMap(), used = new Set(), grid = [];
  for (let y = 0; y < height; y++) {
    checkCancelled();
    const row = sourceGrid[y];
    if (!Array.isArray(row) || row.length !== width) throw new TypeError('候选网格无效');
    grid.push(Object.freeze(row.map(cell => {
      if (cell === null) return null;
      let canonical = cell && typeof cell === 'object' ? checked.get(cell) : undefined;
      if (!canonical) {
        if (!validColor(cell)) throw new TypeError('候选色号无效');
        canonical = lookup.get(colorKey(cell));
        if (!canonical) throw new TypeError('候选色号超出色板');
        checked.set(cell, canonical);
      }
      used.add(canonical);
      if (used.size > metadata.maxColors) throw new TypeError('候选用色数超出限制');
      return canonical;
    })));
    if ((y + 1) % batchRows === 0) await yieldControl();
  }
  checkCancelled();
  const candidate = Object.freeze({ ...metadata, height, grid: Object.freeze(grid) });
  ownedSnapshots.add(candidate);
  return candidate;
}

export function createCandidateCache({ maxPerDocument = 2, maxBytes = 32 * 1024 * 1024 } = {}) {
  if (!Number.isInteger(maxPerDocument) || maxPerDocument < 1 || !Number.isFinite(maxBytes) || maxBytes < 1) throw new TypeError('候选缓存预算无效');
  const entries = new Map();
  let bytes = 0;
  const remove = id => { const entry = entries.get(id); if (!entry) return false; bytes -= entry.bytes; entries.delete(id); return true; };
  const list = documentKey => Object.freeze([...entries.values()].map(entry => entry.candidate).filter(candidate => documentKey === undefined || candidate.identity.documentKey === documentKey));
  return {
    add(candidate) {
      const snapshot = ownedSnapshots.has(candidate) ? candidate : createCandidate(candidate);
      if (snapshot.status === 'invalid' || snapshot.status === 'degraded') { remove(snapshot.id); return false; }
      // Cells share frozen palette objects: account for pointers, rows and metadata,
      // without serializing a 250,000-cell grid on the interactive thread.
      const { grid, ...metadata } = snapshot;
      const size = new TextEncoder().encode(JSON.stringify(metadata)).byteLength * 2 + snapshot.width * snapshot.height * 16 + snapshot.height * 64 + 1024;
      remove(snapshot.id);
      if (size > maxBytes) return false;
      for (const previous of list(snapshot.identity.documentKey)) if (!isCandidateCurrent(previous, snapshot.identity)) remove(previous.id);
      entries.set(snapshot.id, { candidate: snapshot, bytes: size }); bytes += size;
      while (list(snapshot.identity.documentKey).length > maxPerDocument) remove(list(snapshot.identity.documentKey)[0].id);
      while (bytes > maxBytes) remove(entries.keys().next().value);
      return entries.has(snapshot.id);
    },
    async addAsync(candidate, options) { return this.add(await createCandidateAsync(candidate, options)); },
    get(id) { return entries.get(id)?.candidate ?? null; },
    list,
    remove,
    cancel: remove,
    prune(identity) { for (const candidate of list(identity.documentKey)) if (!isCandidateCurrent(candidate, identity)) remove(candidate.id); },
    clear(documentKey) { for (const candidate of list(documentKey)) remove(candidate.id); },
    stats() { return Object.freeze({ count: entries.size, bytes, documents: new Set(list().map(candidate => candidate.identity.documentKey)).size }); },
    dispose() { entries.clear(); bytes = 0; },
  };
}
import { paletteIdOf } from './palette-identity.js';

