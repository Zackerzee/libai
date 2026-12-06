// Plain data deliberately survives both structuredClone and JSON history snapshots.
const ENCODING = 'libms-selection-runs-v1';
const BITMAP = 'libms-selection-bitmap-v1';
const popcount = value => { value -= (value >>> 1) & 0x55555555; value = (value & 0x33333333) + ((value >>> 2) & 0x33333333); return (((value + (value >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
export const isBitmapSelectionMask = mask => !!mask && mask.encoding === BITMAP;
const validCoordinate = value => Number.isInteger(value) && Math.abs(value) <= 5000;

const validatedMasks = new WeakSet();

// Detection is constant-time; consumers validate tagged data before using it.
export function isCompactSelectionMask(mask) {
  return !!mask && (mask.encoding === ENCODING || isBitmapSelectionMask(mask));
}

function validateMask(mask) {
  if (validatedMasks.has(mask)) return mask;
  const invalid = () => { throw new TypeError('Invalid compact selection mask'); };
  if (isBitmapSelectionMask(mask)) {
    const {x0,y0,width,height,words,size} = mask;
    if (!validCoordinate(x0) || !validCoordinate(y0) || !Number.isInteger(width) || !Number.isInteger(height) ||
        width < 1 || height < 1 || width > 5000 || height > 5000 || !validCoordinate(x0+width-1) ||
        !validCoordinate(y0+height-1) || !Array.isArray(words) || words.length !== Math.ceil(width*height/32) ||
        !Number.isSafeInteger(size) || size < 0 || size > width*height) invalid();
    let count = 0;
    for (const word of words) {
      if (!Number.isInteger(word) || word < 0 || word > 0xffffffff) invalid();
      count += popcount(word);
    }
    const padding = width*height % 32;
    if (count !== size || (padding && (words[words.length-1] >>> padding))) invalid();
    Object.freeze(words); Object.freeze(mask); validatedMasks.add(mask); return mask;
  }
  if (!Array.isArray(mask.rows) || !Number.isSafeInteger(mask.size) ||
      mask.size < 0 || mask.size > 25000000) invalid();
  let size = 0, previous = null;
  for (const run of mask.rows) {
    if (!Array.isArray(run) || run.length !== 3 || !run.every(validCoordinate)) invalid();
    const [y, start, end] = run;
    if (start > end || (previous && (y < previous[0] ||
        (y === previous[0] && start <= previous[2] + 1)))) invalid();
    size += end - start + 1;
    if (size > 25000000) invalid();
    previous = run;
  }
  if (size !== mask.size) invalid();
  // Validation is cached only after publication makes the entire payload immutable.
  for (const run of mask.rows) Object.freeze(run);
  Object.freeze(mask.rows);
  Object.freeze(mask);
  validatedMasks.add(mask);
  return mask;
}

function normalizeRow(runs) {
  if (!Array.isArray(runs)) throw new TypeError('Invalid selection row');
  const sorted = runs.map(run => {
    if (!Array.isArray(run) || run.length !== 2 || !validCoordinate(run[0]) ||
        !validCoordinate(run[1]) || run[0] > run[1]) throw new TypeError('Invalid selection run');
    return [...run];
  }).sort((a,b) => a[0]-b[0]);
  const merged = [];
  for (const [start,end] of sorted) {
    const last = merged[merged.length-1];
    if (last && start <= last[1]+1) last[1] = Math.max(last[1],end);
    else merged.push([start,end]);
  }
  return merged;
}

function* createSelectionMaskSteps(rows, {compactThreshold = 250000} = {}) {
  if (!(rows instanceof Map)) throw new TypeError('Selection rows must be a Map');
  if (!Number.isFinite(compactThreshold) || compactThreshold < 0) throw new RangeError('Invalid compact threshold');
  // Retain only row coordinates, never all lazily supplied run arrays.
  const ys = [...rows.keys()].sort((a,b) => a-b);
  let size = 0, runCount = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  let rowWork = 0, operations = 0;
  for (const y of ys) {
    if (++rowWork % 8 === 0) yield;
    if (!validCoordinate(y)) throw new TypeError('Invalid selection row');
    for (const [a,b] of normalizeRow(rows.get(y))) {
      if (++operations % 8192 === 0) yield;
      size += b-a+1; runCount++;
      x0 = Math.min(x0,a); x1 = Math.max(x1,b); y0 = Math.min(y0,y); y1 = Math.max(y1,y);
    }
  }
  if (size > 25000000) throw new TypeError('Invalid compact selection mask');
  const width = x1-x0+1, height = y1-y0+1;
  const bitmap = size >= compactThreshold && width <= 5000 && height <= 5000 && Math.ceil(width*height/32)*8 < runCount*48;
  if (bitmap) {
    const words = Array(Math.ceil(width*height/32)).fill(0);
    rowWork = 0;
    for (const y of ys) {
      if (++rowWork % 8 === 0) yield;
      for (const [a,b] of normalizeRow(rows.get(y))) {
        let bit = (y-y0)*width+a-x0;
        const end = (y-y0)*width+b-x0;
        while (bit <= end) {
          if (++operations % 8192 === 0) yield;
          const offset = bit%32, count = Math.min(32-offset,end-bit+1);
          const bits = count === 32 ? 0xffffffff : (0xffffffff >>> (32-count)) << offset;
          words[bit >>> 5] = (words[bit >>> 5] | bits) >>> 0;
          bit += count;
        }
      }
    }
    return validateMask({encoding: BITMAP,x0,y0,width,height,words,size});
  }
  const normalized = [];
  rowWork = 0;
  for (const y of ys) {
    if (++rowWork % 8 === 0) yield;
    for (const [a,b] of normalizeRow(rows.get(y))) {
      if (++operations % 8192 === 0) yield;
      normalized.push([y,a,b]);
    }
  }
  const compact = validateMask({encoding: ENCODING,rows: normalized,size});
  if (size >= compactThreshold) return compact;
  const result = new Set();
  for (const key of selectionMaskKeys(compact)) {
    result.add(key);
    if (++operations % 8192 === 0) yield;
  }
  return result;
}

export function createSelectionMaskFromRows(rows, options = {}) {
  const steps = createSelectionMaskSteps(rows,options);
  let next;
  do { next = steps.next(); } while (!next.done);
  return next.value;
}

export async function createSelectionMaskFromRowsAsync(rows, {
  compactThreshold = 250000,
  isCurrent = () => true,
  yieldControl = () => new Promise(resolve => setTimeout(resolve,0)),
} = {}) {
  const steps = createSelectionMaskSteps(rows,{compactThreshold});
  try {
    while (isCurrent()) {
      const next = steps.next();
      if (next.done) return isCurrent() ? next.value : null;
      await yieldControl();
    }
    return null;
  } finally {
    steps.return();
  }
}

function bitmapHas(mask,x,y) {
  if (x < mask.x0 || y < mask.y0 || x >= mask.x0+mask.width || y >= mask.y0+mask.height) return false;
  const bit = (y-mask.y0)*mask.width+x-mask.x0;
  return !!(mask.words[bit >>> 5] & (1 << (bit%32)));
}

class BitmapRows extends Map {
  constructor(mask) { super(); this.mask = mask; Object.freeze(this); }
  get(y) {
    if (!Number.isInteger(y) || y < this.mask.y0 || y >= this.mask.y0+this.mask.height) return undefined;
    const runs = []; let start = null;
    for (let x=this.mask.x0; x<this.mask.x0+this.mask.width; x++) {
      if (bitmapHas(this.mask,x,y)) { if (start === null) start = x; }
      else if (start !== null) { runs.push([start,x-1]); start = null; }
    }
    if (start !== null) runs.push([start,this.mask.x0+this.mask.width-1]);
    return runs.length ? runs : undefined;
  }
  has(y) { return this.get(y) !== undefined; }
  *entries() { for (let y=this.mask.y0;y<this.mask.y0+this.mask.height;y++) { const runs=this.get(y); if(runs) yield [y,runs]; } }
  [Symbol.iterator]() { return this.entries(); }
  *keys() { for (const [y] of this) yield y; }
  *values() { for (const [,runs] of this) yield runs; }
  get size() { let count=0; for (const _ of this.keys()) count++; return count; }
  forEach(callback,thisArg) { for (const [y,runs] of this) callback.call(thisArg,runs,y,this); }
  set() { throw new TypeError('Selection rows are read-only'); }
  delete() { throw new TypeError('Selection rows are read-only'); }
  clear() { throw new TypeError('Selection rows are read-only'); }
}

export function selectionMaskHas(mask, x, y) {
  if (!isCompactSelectionMask(mask)) {
    return Number.isInteger(x) && Number.isInteger(y) && typeof mask?.has === 'function' && mask.has(`${x},${y}`);
  }
  validateMask(mask);
  if (!validCoordinate(x) || !validCoordinate(y)) return false;
  if (isBitmapSelectionMask(mask)) return bitmapHas(mask,x,y);
  let lo = 0, hi = mask.rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const [row, start, end] = mask.rows[mid];
    if (row < y || (row === y && end < x)) lo = mid + 1;
    else if (row > y || start > x) hi = mid;
    else return true;
  }
  return false;
}

export function* selectionMaskKeys(mask) {
  if (!isCompactSelectionMask(mask)) {
    if (typeof mask?.[Symbol.iterator] === 'function') yield* mask;
    return;
  }
  validateMask(mask);
  if (isBitmapSelectionMask(mask)) {
    for (const [y,runs] of new BitmapRows(mask)) for (const [a,b] of runs) for(let x=a;x<=b;x++) yield `${x},${y}`;
    return;
  }
  for (const [y, start, end] of mask.rows) {
    for (let x = start; x <= end; x++) yield `${x},${y}`;
  }
}

export function selectionMaskRows(mask) {
  if (!isCompactSelectionMask(mask)) return null;
  validateMask(mask);
  if (isBitmapSelectionMask(mask)) return new BitmapRows(mask);
  const rows = new Map();
  for (const [y, start, end] of mask.rows) {
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push([start, end]);
  }
  return rows;
}

export function cloneSelectionMask(mask) {
  if (!isCompactSelectionMask(mask)) return new Set(mask);
  validateMask(mask);
  if (isBitmapSelectionMask(mask)) return validateMask({...mask,words: [...mask.words]});
  return validateMask({encoding: ENCODING, rows: mask.rows.map(run => [...run]), size: mask.size});
}

// A replayable row view lets transformations feed the adaptive encoder one row at a time.
export function selectionRowsView(keys,read){
  return new class extends Map{
    *keys(){yield*keys;}
    get(y){return read(y);}
    *[Symbol.iterator](){for(const y of keys){const runs=read(y);if(runs?.length)yield [y,runs];}}
    *values(){for(const [,runs]of this)yield runs;}
  }();
}
export function selectionMaskBounds(mask){
  if(!isCompactSelectionMask(mask))throw new TypeError('Compact selection required');
  validateMask(mask);
  if(isBitmapSelectionMask(mask))return {x0:mask.x0,y0:mask.y0,x1:mask.x0+mask.width-1,y1:mask.y0+mask.height-1};
  if(!mask.rows.length)return null;
  let x0=Infinity,x1=-Infinity;
  for(const [,a,b]of mask.rows){x0=Math.min(x0,a);x1=Math.max(x1,b);}
  return {x0,x1,y0:mask.rows[0][0],y1:mask.rows.at(-1)[0]};
}
