import { createCelShadeMapper } from './cel-shading.mjs';
import { rasterizeEditablePath } from './editable-path.mjs?v=20261130-import-overlap';
import { selectionContains } from './selection-service.js';
import { resolveTileCell, tileInstanceBounds } from './creative-tiles.mjs';
import { paletteIdOf } from './palette-identity.js';

const geometryCache = new WeakMap();
let compositionCache = new WeakMap();
export function invalidateCreativeComposition() { compositionCache = new WeakMap(); }
const unlocked = () => false;
const numericIndex = key => typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key);
const readonly = () => { throw new TypeError('创作预览只读'); };

function pathGeometry(paths, width, height) {
  const previous = geometryCache.get(paths);
  if (previous?.width === width && previous.height === height) return previous.cells;
  const cells = paths.map(path => new Set(rasterizeEditablePath(
    path.rasterPoints ?? path.points ?? [], width, height,
    { strokeWidth: path.strokeWidth, closed: path.closed, filled: path.filled, tidy:path.tidy },
  ).map(({ x, y }) => y * width + x)));
  geometryCache.set(paths, { width, height, cells });
  return cells;
}

/** A read-only grid view evaluates only requested cells. Source pixels are never changed. */
export function composeCreativeGrid(grid, creative, { palette = [], locked = unlocked, revision = 0, excludePathId = null, usedColors = null } = {}) {
  const paths = creative?.paths ?? [];
  const effects = (creative?.effects ?? []).filter(effect => effect.enabled !== false);
  const tiles = new Map((creative?.tiles ?? []).map(tile => [tile.id, tile]));
  const instances = (creative?.tileInstances ?? []).filter(instance => instance.visible !== false && tiles.has(instance.tileId))
    .map(instance => ({instance, tile:tiles.get(instance.tileId), bounds:tileInstanceBounds(tiles.get(instance.tileId),instance)}));
  if (!paths.some(path => path.visible !== false) && !effects.length && !instances.length) return grid;
  const cached = compositionCache.get(grid);
  if (cached?.creative === creative && cached.palette === palette && cached.locked === locked && cached.revision === revision && cached.excludePathId === excludePathId && cached.usedColors === usedColors) return cached.result;
  const height = grid.length, width = grid[0]?.length ?? 0;
  const colors = new Map(palette.flatMap(color => [[paletteIdOf(color), color], [color.code, color]]));
  const celMappers=effects.map(effect=>effect.type==="cel"?createCelShadeMapper(palette,{levels:effect.levels,protectDetails:effect.protectDetails,usedColors:effect.toneColors??usedColors}):null);
  const geometry = pathGeometry(paths, width, height);
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const selected = (effect, x, y) => !effect.selection || selectionContains(effect.selection, x, y);
  const instanceBins=new Map(), broadInstances=[];
  let binEntries=0;
  instances.forEach((entry,order)=>{
    entry.order=order;
    const {bounds}=entry;
    const left=Math.max(0,Math.floor(bounds.x/64)),right=Math.min(Math.floor((width-1)/64),Math.floor((bounds.x+bounds.width-1)/64));
    const top=Math.max(0,Math.floor(bounds.y/64)),bottom=Math.min(Math.floor((height-1)/64),Math.floor((bounds.y+bounds.height-1)/64));
    const count=Math.max(0,right-left+1)*Math.max(0,bottom-top+1);
    if(binEntries+count>250000){broadInstances.push(entry);return;}
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const key=y*80+x;
      if(!instanceBins.has(key))instanceBins.set(key,[]);
      instanceBins.get(key).push(entry);
    }
    binEntries+=count;
  });
  const source = (x, y) => {
    if (!inside(x, y)) return null;
    let color = grid[y]?.[x] ?? null;
    if (locked(x, y)) return color;
    for (const {tile,instance,bounds} of [...(instanceBins.get(Math.floor(y/64)*80+Math.floor(x/64))||[]),...broadInstances].sort((a,b)=>a.order-b.order)) {
      if(x<bounds.x||y<bounds.y||x>=bounds.x+bounds.width||y>=bounds.y+bounds.height)continue;
      const stamped = resolveTileCell(tile,instance,x,y);
      if (stamped) color = stamped;
    }
    paths.forEach((path, index) => {
      if (path.id !== excludePathId && path.visible !== false && geometry[index].has(y * width + x)) color = colors.get(path.paletteId) ?? color;
    });
    return color;
  };
  const memo = new Map();
  const evaluate = (level, x, y) => {
    if (!inside(x, y)) return null;
    const key = (level + 1) * width * height + y * width + x;
    if (memo.has(key)) return memo.get(key);
    const value = evaluateUncached(level, x, y);
    // Keep total memo storage bounded, even during whole-board export.
    if (memo.size >= 250_000) memo.clear();
    memo.set(key, value);
    return value;
  };
  const evaluateUncached = (level, x, y) => {
    if (!inside(x, y)) return null;
    if (level < 0) return source(x, y);
    const effect = effects[level], before = evaluate(level - 1, x, y);
    if (locked(x, y) || !selected(effect, x, y)) return before;
    if(effect.type==="cel")return celMappers[level](before);
    const color = colors.get(effect.paletteId);
    if (!color) return before;
    if (effect.type === 'recolor') return before ? color : null;
    if (effect.type !== 'outline') return before;
    const width = Math.min(16, Math.max(1, Math.round(effect.width || 1)));
    const position = effect.position || 'outside';
    const wantsInner = position === 'inside' || position === 'inner' || position === 'center';
    const wantsOuter = position === 'outside' || position === 'outer' || position === 'center';
    if (!(before ? wantsInner : wantsOuter)) return before;
    const radius = position === 'center' ? Math.ceil(width / 2) : width;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (!dx && !dy) continue;
      const neighbor = evaluate(level - 1, x + dx, y + dy);
      if (before ? !neighbor : neighbor && selected(effect, x + dx, y + dy)) return color;
    }
    return before;
  };
  const rows = new Map();
  const rowAt = y => {
    if (!rows.has(y)) rows.set(y, new Proxy(new Array(width), {
      get(target, key, receiver) {
        if (numericIndex(key)) return Number(key) < width ? evaluate(effects.length - 1, Number(key), y) : undefined;
        return Reflect.get(target, key, receiver);
      }, set: readonly, deleteProperty: readonly, defineProperty: readonly,
      has(target, key) { return numericIndex(key) ? Number(key) < width : Reflect.has(target, key); },
    }));
    return rows.get(y);
  };
  const result = new Proxy(new Array(height), {
    get(target, key, receiver) {
      if (numericIndex(key)) return Number(key) < height ? rowAt(Number(key)) : undefined;
      return Reflect.get(target, key, receiver);
    }, set: readonly, deleteProperty: readonly, defineProperty: readonly,
    has(target, key) { return numericIndex(key) ? Number(key) < height : Reflect.has(target, key); },
  });
  compositionCache.set(grid, { creative, palette, locked, revision, excludePathId, usedColors, result });
  return result;
}
