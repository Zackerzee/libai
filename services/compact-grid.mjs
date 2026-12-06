/** Array-compatible grid backed by palette indices, without an object per cell.
 * Palette cells are immutable: edit a cell by assigning grid[y][x] = newColor.
 * Use cloneCompactGrid / compactGridData rather than structuredClone on proxies.
 */
const grids = new WeakMap();
const rows = new WeakMap();
const MAX_AXIS = 5000;
const MAX_CELLS = 25_000_000;
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const atIndex = key => typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key) ? Number(key) : -1;

function dimensions(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > MAX_AXIS || height > MAX_AXIS || width * height > MAX_CELLS) throw new RangeError('紧凑网格尺寸无效');
}
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
}
function freezeCopy(value) {
  if (Array.isArray(value)) return Object.freeze(value.map(freezeCopy));
  if (value && typeof value === 'object') return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, freezeCopy(entry)])));
  return value;
}
function validColor(value) {
  if (!value || typeof value !== 'object' || typeof value.code !== 'string' || !Array.isArray(value.rgb) || value.rgb.length !== 3 || !value.rgb.every(number => Number.isFinite(number) && number >= 0 && number <= 255)) throw new TypeError('紧凑网格色号无效');
}
function intern(store, value) {
  if (value == null) return -1;
  validColor(value);
  const key = canonical(value);
  const previous = store.indexByColor.get(key);
  if (previous !== undefined) return previous;
  const index = store.palette.length;
  store.palette.push(freezeCopy(value));
  store.indexByColor.set(key, index);
  return index;
}
function writeIndex(store, position, index) {
  const previous = store.indices[position];
  store.indices[position] = index;
  store.revision++;
  if (store.counts && previous !== index) {
    if (previous >= 0) { const count=store.counts.get(previous)-1; if(count)store.counts.set(previous,count);else store.counts.delete(previous); }
    if (index >= 0) store.counts.set(index,(store.counts.get(index)||0)+1);
  }
  store.dirty.set(position,store.revision);
  if(store.dirty.size>4096){store.dirty.clear();store.dirtyFloor=store.revision;}
}
function rowFor(store, offset, width) {
  const target = []; // Virtual length avoids allocating width hole slots per row.
  const row = new Proxy(target, {
    get(array, key, receiver) {
      if (key === 'length') return width;
      const x = atIndex(key);
      if (x >= 0 && x < width) {
        const index = store.indices[offset + x];
        return index < 0 ? null : store.palette[index];
      }
      return Reflect.get(array, key, receiver);
    },
    has(array, key) {
      const x = atIndex(key);
      return x >= 0 && x < width || Reflect.has(array, key);
    },
    set(array, key, value, receiver) {
      const x = atIndex(key);
      if (x >= 0) {
        if (x >= width) throw new RangeError('紧凑网格行长度不可更改');
        writeIndex(store, offset + x, intern(store, value));
        return true;
      }
      if (key === 'length') { if (value !== width) throw new RangeError('紧凑网格行长度不可更改');return true; }
      return Reflect.set(array, key, value, receiver);
    },
    deleteProperty(array, key) {
      const x = atIndex(key);
      if (x >= 0 && x < width) { writeIndex(store, offset + x, -1); return true; }
      return Reflect.deleteProperty(array, key);
    },
    ownKeys(array) {
      return [...Array.from({length:width}, (_, x) => String(x)), ...Reflect.ownKeys(array).filter(key => atIndex(key) < 0)];
    },
    getOwnPropertyDescriptor(array, key) {
      if (key === 'length') return {...Reflect.getOwnPropertyDescriptor(array,key),value:width};
      const x = atIndex(key);
      if (x >= 0 && x < width) {
        const index = store.indices[offset + x];
        return {configurable:true, enumerable:true, writable:true, value:index < 0 ? null : store.palette[index]};
      }
      return Reflect.getOwnPropertyDescriptor(array, key);
    },
    defineProperty(array, key, descriptor) {
      const x = atIndex(key);
      if (x >= 0 && x < width) {
        if (!own(descriptor, 'value') || descriptor.configurable === false || descriptor.writable === false || descriptor.enumerable === false) throw new TypeError('紧凑网格格子必须保持可写');
        writeIndex(store, offset + x, intern(store, descriptor.value));
        return true;
      }
      if (key === 'length') {
        if (descriptor.writable === false || own(descriptor,'value') && descriptor.value !== width) throw new RangeError('紧凑网格行长度不可更改');
        return true;
      }
      return Reflect.defineProperty(array, key, descriptor);
    },
  });
  rows.set(row, {store, offset, width});
  return row;
}

export function createCompactGrid({width, height, indices, palette = [], copy = true} = {}) {
  dimensions(width, height);
  if (!Array.isArray(palette)) throw new TypeError('紧凑网格色板无效');
  const count = width * height;
  if (indices !== undefined && (!(indices instanceof Int32Array) || indices.length !== count)) throw new RangeError('紧凑网格索引数量无效');
  const store = {indices: indices === undefined ? new Int32Array(count).fill(-1) : copy ? indices.slice() : indices, palette: [], indexByColor:new Map(), revision:0, dirty:new Map(), dirtyFloor:0, counts:null};
  // Keep incoming index positions, including duplicate palette entries. New writes
  // may reuse an equivalent entry, but imported index buffers need no remapping.
  for (const color of palette) {
    validColor(color);
    const frozen = freezeCopy(color), index = store.palette.length;
    store.palette.push(frozen);
    const key = canonical(frozen);
    if (!store.indexByColor.has(key)) store.indexByColor.set(key, index);
  }
  for (let p=0;p<count;p++) if (store.indices[p] < -1 || store.indices[p] >= palette.length) throw new RangeError('紧凑网格包含非法色号索引');
  const grid = Array.from({length:height}, (_, y) => rowFor(store, y * width, width));
  grids.set(grid, {store, width, height, originalRows:grid.slice(), lastRows:grid.slice(), layoutRevision:0, flattened:null});
  return grid;
}
export function isCompactGrid(grid) { return grids.has(grid); }

/** Returns a live index buffer for unchanged row layout; copy for snapshots.
 * Bulk writers must call markCompactGridChanged after modifying this buffer.
 */
export function compactGridData(grid) {
  const meta = grids.get(grid);
  if (!meta) return null;
  const width = meta.width, height = grid.length;
  dimensions(width, height);
  if (grid.some(row => !Array.isArray(row) || row.length !== width)) throw new RangeError('紧凑网格必须为矩形');
  const layoutChanged = height !== meta.lastRows.length || grid.some((row,y) => row !== meta.lastRows[y]);
  if (layoutChanged) { meta.layoutRevision++;meta.lastRows=grid.slice();meta.flattened=null; }
  const revision = meta.store.revision + meta.layoutRevision;
  if (height === meta.height && grid.every((row,y) => row === meta.originalRows[y])) return {width, height, indices:meta.store.indices, palette:meta.store.palette, revision};
  // Normal array rows can change without a proxy setter. Such external rows are
  // intentionally not cached; compact row reorders need only one flattened copy.
  const compactRowsOnly = grid.every(row => rows.get(row)?.store === meta.store);
  if (compactRowsOnly && meta.flattened?.revision === revision) return meta.flattened;
  const indices = new Int32Array(width * height);
  for (let y=0;y<height;y++) {
    const row = rows.get(grid[y]);
    if (row?.store === meta.store && row.width === width) indices.set(meta.store.indices.subarray(row.offset,row.offset+width),y*width);
    else for (let x=0;x<width;x++) indices[y*width+x] = intern(meta.store,grid[y][x]);
  }
  const data = {width, height, indices, palette:meta.store.palette, revision:compactRowsOnly ? revision : ++meta.layoutRevision + meta.store.revision};
  if (compactRowsOnly) meta.flattened=data;
  return data;
}
export function cloneCompactGrid(grid) {
  const data = compactGridData(grid);
  if (!data) throw new TypeError('需要紧凑网格');
  return createCompactGrid({...data,copy:true});
}
export function compactGridFromRows(grid) {
  if (isCompactGrid(grid)) return cloneCompactGrid(grid);
  if (!Array.isArray(grid) || !Array.isArray(grid[0])) throw new TypeError('网格格式无效');
  const height = grid.length, width = grid[0].length;
  dimensions(width,height);
  const result = createCompactGrid({width,height});
  const store = grids.get(result).store;
  const memo = new WeakMap();
  for (let y=0;y<height;y++) {
    if (!Array.isArray(grid[y]) || grid[y].length !== width) throw new RangeError('网格必须为矩形');
    for (let x=0;x<width;x++) {
      const color = grid[y][x];
      if (color == null) continue;
      let index = memo.get(color);
      if (index === undefined) { index=intern(store,color);memo.set(color,index); }
      store.indices[y*width+x]=index;
    }
  }
  return result;
}

/** Indexed geometry helpers keep structural operations out of per-cell object arrays. */
export function compactGridRegion(grid,x,y,width,height){
  const data=compactGridData(grid);if(!data)throw new TypeError('需要紧凑网格');dimensions(width,height);
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+width>data.width||y+height>data.height)throw new RangeError('裁剪范围无效');
  const indices=new Int32Array(width*height);
  for(let row=0;row<height;row++)indices.set(data.indices.subarray((y+row)*data.width+x,(y+row)*data.width+x+width),row*width);
  return createCompactGrid({width,height,indices,palette:data.palette,copy:false});
}
export function mirrorCompactGrid(grid,mode){
  if(!['none','horizontal','vertical'].includes(mode))throw new RangeError('镜像方向无效');
  if(mode==='none')return cloneCompactGrid(grid);
  const data=compactGridData(grid);if(!data)throw new TypeError('需要紧凑网格');const indices=new Int32Array(data.indices.length);
  for(let y=0;y<data.height;y++)for(let x=0;x<data.width;x++)indices[y*data.width+x]=data.indices[(mode==='vertical'?data.height-1-y:y)*data.width+(mode==='horizontal'?data.width-1-x:x)];
  return createCompactGrid({...data,indices,copy:false});
}

/** Bounded changes for a raster of the original row layout; null requires rebuild. */
export function compactGridChangesSince(grid, revision) {
  const meta=grids.get(grid);
  if(!meta || grid.length!==meta.height || !grid.every((row,y)=>row===meta.originalRows[y]) || meta.layoutRevision || revision<meta.store.dirtyFloor || revision>meta.store.revision)return null;
  return [...meta.store.dirty].filter(([,changed])=>changed>revision).map(([position])=>position);
}
/** Palette-index counts. Consumers must treat this live map as read-only. */
export function compactGridCounts(grid) {
  const data=compactGridData(grid);if(!data)return null;
  const meta=grids.get(grid),original=data.indices===meta.store.indices;
  if(original&&meta.store.counts)return meta.store.counts;
  const counts=new Map();for(const index of data.indices)if(index>=0)counts.set(index,(counts.get(index)||0)+1);
  if(original)meta.store.counts=counts;
  return counts;
}

/** Invalidate derived data after an explicit bulk write to the live index buffer. */
export function markCompactGridChanged(grid) {
  const meta=grids.get(grid);if(!meta)throw new TypeError('需要紧凑网格');
  meta.store.counts=null;meta.store.revision++;meta.store.dirty.clear();
  meta.store.dirtyFloor=meta.store.revision;meta.flattened=null;
}
