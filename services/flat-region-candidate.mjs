import { rgbToLab, deltaE2000 } from '../smart-preprocessing/palette-engine.mjs';
import { paletteIdOf } from './palette-identity.js';

/** Build a small-neighborhood candidate from an existing real-palette grid.
 * This is not skin detection. Callers must retain their source/detail protection
 * and run the candidate through the structural fusion gate before applying it.
 * Decisions always read the original grid; only changed rows are copied.
 */
export function buildFlatRegionCandidate(grid, {
  radius = 2,
  minMajority = .55,
  maxDeltaE = 12,
  flatDeltaE = 16,
  maxLightnessSpan = 24,
  darkLightness = 45,
  highlightLightness = 94,
  highlightChroma = 18,
  isLocked = () => false,
  isProtected = () => false,
} = {}) {
  if (!Array.isArray(grid)) throw new TypeError('净色候选需要真实色号网格');
  const height = grid.length, width = grid[0]?.length ?? 0;
  if (grid.some(row => !Array.isArray(row) || row.length !== width)) throw new TypeError('净色网格需要为矩形');
  if (![1,2].includes(radius) || !Number.isFinite(minMajority) || minMajority < .5 || minMajority > 1 ||
      ![maxDeltaE,flatDeltaE,maxLightnessSpan,darkLightness,highlightLightness,highlightChroma]
        .every(value => Number.isFinite(value) && value >= 0) || maxDeltaE > 30 || flatDeltaE > 30 ||
      maxLightnessSpan > 100 || darkLightness > highlightLightness || highlightLightness > 100 || highlightChroma > 150 ||
      typeof isLocked !== 'function' || typeof isProtected !== 'function') throw new RangeError('净色候选选项无效');
  const colors = [], identities = new Map(), byObject = new WeakMap();
  for (const row of grid) for (const color of row) if (color != null) {
    if (typeof color !== 'object' || !paletteIdOf(color) || !Array.isArray(color.rgb) || color.rgb.length !== 3 ||
        !color.rgb.every(value => Number.isFinite(value) && value >= 0 && value <= 255)) throw new TypeError('净色需要有效真实色号');
    if (byObject.has(color)) continue;
    const id = paletteIdOf(color);
    let info = identities.get(id);
    if (info && !info.color.rgb.every((v,i) => v === color.rgb[i])) throw new TypeError('同一色号的 RGB 不一致');
    if (!info) {
      const lab = rgbToLab(color.rgb);
      info = {index:colors.length,color,lab,protected:lab[0]<darkLightness || lab[0]>=highlightLightness && Math.hypot(lab[1],lab[2])<=highlightChroma};
      identities.set(id,info);colors.push(info);
    }
    byObject.set(color,info);
  }
  const distances = new Map(), count = colors.length;
  const distance = (a,b) => {
    if (a.index === b.index) return 0;
    const key = Math.min(a.index,b.index)*count+Math.max(a.index,b.index);
    let value = distances.get(key);
    if (value === undefined) {value=deltaE2000(a.lab,b.lab);distances.set(key,value);}
    return value;
  };
  const offsets = [];
  let totalWeight = 0;
  for(let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++) if(dx||dy) {
    const near = Math.abs(dx)<=1 && Math.abs(dy)<=1, weight = near ? 2 : 1;
    offsets.push({dx,dy,near,weight});totalWeight+=weight;
  }
  const votes = new Uint16Array(count), stamps = new Uint32Array(count);
  let epoch=0, inspected=0, changed=0, output=grid;
  for(let y=radius;y<height-radius;y++) {
    let outputRow=null;
    for(let x=radius;x<width-radius;x++) {
      const own=grid[y][x] && byObject.get(grid[y][x]);
      if(!own || own.protected || isLocked(x,y) || isProtected(x,y)) continue;
      inspected++;epoch++;
      // Opposite same-color neighbors support a line or ordered texture.
      // Do not erase it simply because another color wins a larger window.
      if([[1,0],[0,1],[1,1],[1,-1]].some(([dx,dy])=>
        byObject.get(grid[y+dy][x+dx])?.index===own.index &&
        byObject.get(grid[y-dy][x-dx])?.index===own.index)) continue;
      let valid=true,low=own.lab[0],high=low,best=null,bestWeight=0;
      for(const {dx,dy,near,weight} of offsets) {
        const color=grid[y+dy][x+dx];
        if(!color) {valid=false;break;}
        const other=byObject.get(color), delta=distance(own,other);
        if(near) {
          low=Math.min(low,other.lab[0]);high=Math.max(high,other.lab[0]);
          if(high-low>maxLightnessSpan || delta>flatDeltaE) {valid=false;break;}
        }
        if(delta>flatDeltaE) continue;
        const index=other.index;
        if(stamps[index]!==epoch) {stamps[index]=epoch;votes[index]=0;}
        votes[index]+=weight;
        // Strictly greater preserves deterministic traversal-order tie breaking.
        if(votes[index]>bestWeight) {best=other;bestWeight=votes[index];}
      }
      if(!valid || !best || best.index===own.index || bestWeight<Math.ceil(totalWeight*minMajority) || distance(own,best)>maxDeltaE) continue;
      if(output===grid) output=grid.slice();
      if(!outputRow) {outputRow=grid[y].slice();output[y]=outputRow;}
      outputRow[x]=best.color;changed++;
    }
  }
  return {grid:output,diagnostics:{algorithm:'local-weighted-flat-candidate-v1',radius,changed,inspected,
    colorCount:count,distancePairs:distances.size,minMajority,maxDeltaE,flatDeltaE,
    policy:'source-neighborhood-real-color-only'}};
}
