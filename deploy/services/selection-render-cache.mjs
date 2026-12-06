import { selectionMaskRows, isBitmapSelectionMask } from './selection-mask.mjs';
const cache = new WeakMap();

// Published masks are immutable; a replacement mask or changed size rebuilds geometry.
export function getSelectionRenderData(selection) {
  if (!selection?.mask) return null;
  const mask = selection.mask;
  const previous = cache.get(selection);
  if (previous?.mask === mask && previous.size === mask.size) return previous.data;
  const compactRows=selectionMaskRows(mask);
  if(compactRows)return registerSelectionRenderRows(selection,compactRows);
  const points = new Map();
  for (const value of mask) {
    if (typeof value !== 'string') continue;
    const parts = value.split(',');
    if (parts.length !== 2) continue;
    const x = Number(parts[0]), y = Number(parts[1]);
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || `${x},${y}` !== value) continue;
    if (!points.has(y)) points.set(y, []);
    points.get(y).push(x);
  }
  const rows = new Map();
  let count = 0;
  for (const [y, xs] of points) {
    xs.sort((a, b) => a - b);
    const runs = [];
    for (const x of xs) {
      const last = runs[runs.length - 1];
      if (last && x === last[1] + 1) last[1] = x;
      else runs.push([x, x]);
      count++;
    }
    rows.set(y, runs);
  }
  return registerSelectionRenderRows(selection, rows);
}

/** Internal producers already have canonical row runs; reuse them without parsing mask strings. */
export function registerSelectionRenderRows(selection, rows) {
  const mask=selection.mask;
  const bitmap=isBitmapSelectionMask(mask);
  if(bitmap)rows=selectionMaskRows(mask);
  let count=bitmap?mask.size:0;if(!bitmap)for(const runs of rows.values())for(const [a,b]of runs)count+=b-a+1;
  let edges;
  const data = {
    rows,
    count,
    forEachEdge(bounds,callback){
      const {x0,x1,y0,y1}=bounds;
      const horizontal=(runs,neighbors,y)=>{
        let i=0;
        for(const [a,b]of runs){let left=Math.max(a,x0),right=Math.min(b,x1-1);if(left>right)continue;
          while(i<neighbors.length&&neighbors[i][1]<left)i++;let j=i;
          while(j<neighbors.length&&neighbors[j][0]<=right){const [start,end]=neighbors[j++];if(start>left)callback([left,y,Math.min(start,right+1),y]);left=Math.max(left,end+1);if(left>right)break;}
          if(left<=right)callback([left,y,right+1,y]);
        }
      };
      for(let y=y0;y<y1;y++){
        const runs=rows.get(y)||[];horizontal(runs,rows.get(y-1)||[],y);horizontal(runs,rows.get(y+1)||[],y+1);
        for(const [a,b]of runs){if(a>=x0&&a<x1)callback([a,y,a,y+1]);if(b>=x0&&b<x1)callback([b+1,y,b+1,y+1]);}
      }
    },
    get edges() {
      if(bitmap){
        // Stream rather than retaining millions of tiny contour arrays.
        return {forEach:callback=>data.forEachEdge({x0:mask.x0,x1:mask.x0+mask.width,y0:mask.y0,y1:mask.y0+mask.height},callback)};
      }
      if (edges) return edges;
      edges = [];
      const vertical = new Map();
      const horizontal = (runs, neighbors, y) => {
        let i = 0;
        for (const [start, end] of runs) {
          let x = start;
          while (i < neighbors.length && neighbors[i][1] < x) i++;
          let j = i;
          while (j < neighbors.length && neighbors[j][0] <= end) {
            const [a, b] = neighbors[j++];
            if (a > x) edges.push([x, y, a, y]);
            x = Math.max(x, b + 1);
            if (x > end) break;
          }
          if (x <= end) edges.push([x, y, end + 1, y]);
        }
      };
      for (const [y, runs] of rows) {
        horizontal(runs, rows.get(y - 1) || [], y);
        horizontal(runs, rows.get(y + 1) || [], y + 1);
        for (const [a, b] of runs) for (const x of [a, b + 1]) {
          if (!vertical.has(x)) vertical.set(x, []);
          vertical.get(x).push(y);
        }
      }
      for (const [x, ys] of vertical) {
        ys.sort((a, b) => a - b);
        let start = ys[0], end = start;
        for (let i = 1; i <= ys.length; i++) {
          if (ys[i] === end + 1) end = ys[i];
          else { edges.push([x, start, x, end + 1]); start = end = ys[i]; }
        }
      }
      return edges;
    }
  };
  cache.set(selection, { mask, size: mask.size, data });
  return data;
}
