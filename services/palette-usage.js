import { compactGridData, compactGridCounts } from './compact-grid.mjs';
import { paletteIdOf } from "./palette-identity.js";

// 统一按 paletteId 统计，显示色号或 RGB 相同但 paletteId 不同的颜色不会混算。
export function getPaletteUsageCounts(grid = []) {
  const compact=compactGridData(grid);
  if(compact){
    const usage=new Map();
    for(const [index,count] of compactGridCounts(grid)){
      const identity=paletteIdOf(compact.palette[index]);
      if(count && identity)usage.set(identity,(usage.get(identity)||0)+count);
    }
    return usage;
  }
  return new Map([...getPaletteIndex(grid)].map(([paletteId, entry]) => [paletteId, entry.count]));
}

/** Coordinates are created only when an operation actually requests them. */
function lazyColorCells(indices, width, identities, identity, count) {
  function* entries() { for(let p=0;p<indices.length;p++)if(indices[p]>=0&&identities[indices[p]]===identity)yield {x:p%width,y:Math.floor(p/width)}; }
  const target=[];
  return new Proxy(target,{
    get(array,key,receiver){
      if(key==='length')return count;
      if(key===Symbol.iterator)return entries;
      if(key==='map')return (callback,thisArg)=>{const out=[];let i=0;for(const cell of entries())out.push(callback.call(thisArg,cell,i++,receiver));return out;};
      if(key==='forEach')return (callback,thisArg)=>{let i=0;for(const cell of entries())callback.call(thisArg,cell,i++,receiver);};
      if(typeof key==='string'&&/^(0|[1-9]\d*)$/.test(key)){let i=0;for(const cell of entries())if(i++===Number(key))return cell;return undefined;}
      return Reflect.get(array,key,receiver);
    },
    has(array,key){return typeof key==='string'&&/^(0|[1-9]\d*)$/.test(key)?Number(key)<count:Reflect.has(array,key);},
  });
}

export function getPaletteIndex(grid = []) {
  const compact=compactGridData(grid);
  if(compact){
    const {indices,palette,width}=compact,identities=palette.map(paletteIdOf),counts=new Uint32Array(palette.length),index=new Map();
    for(let p=0;p<indices.length;p++)if(indices[p]>=0)counts[indices[p]]++;
    // Keep row-major first appearance ordering, matching ordinary grids.
    const first=new Uint32Array(palette.length).fill(0xffffffff);
    for(let p=0;p<indices.length;p++){const at=indices[p];if(at>=0&&first[at]===0xffffffff)first[at]=p;}
    const order=Array.from({length:palette.length},(_,i)=>i).sort((a,b)=>first[a]-first[b]);
    for(const i of order){
      const paletteId=identities[i];if(!counts[i]||!paletteId)continue;
      const entry=index.get(paletteId)||{paletteId,code:palette[i].code,color:palette[i],count:0};
      entry.count+=counts[i];index.set(paletteId,entry);
    }
    for(const entry of index.values())entry.cells=lazyColorCells(indices,width,identities,entry.paletteId,entry.count);
    return index;
  }
  const index = new Map();
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y] || [];
    for (let x = 0; x < row.length; x++) {
      const color = row[x];
      const paletteId = paletteIdOf(color);
      if (!paletteId) continue;
      const entry = index.get(paletteId) || { paletteId, code: color.code, color, count: 0, cells: [] };
      entry.count += 1;
      entry.cells.push({ x, y });
      index.set(paletteId, entry);
    }
  }
  return index;
}

export function inspectPaletteCell(grid, x, y, counts = getPaletteUsageCounts(grid)) {
  const color = grid?.[y]?.[x] || null;
  const paletteId = paletteIdOf(color);
  return paletteId ? { color, paletteId, count: counts.get(paletteId) || 0 } : null;
}
