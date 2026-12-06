import * as selectionRenderCache from './selection-render-cache.mjs';
import { createSelectionMaskFromRows, createSelectionMaskFromRowsAsync } from './selection-mask.mjs';

// Coordinates are fractional grid coordinates. A cell is selected by its center;
// centers exactly on an edge are included. Self intersections use even-odd fill.
function* selectionChunks(points, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return null;
  const path = (points || []).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (new Set(path.map(p => `${p.x},${p.y}`)).size < 3) return null;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const p of path){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}
  const x0 = Math.max(0, Math.ceil(minX - .5));
  const y0 = Math.max(0, Math.ceil(minY - .5));
  const x1 = Math.min(width - 1, Math.floor(maxX - .5));
  const y1 = Math.min(height - 1, Math.floor(maxY - .5));
  const rows = new Map();
  let selectedCount=0;
  let left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity;
  let edgeWorkSinceYield=0;
  // First integer whose predicate holds, including an end sentinel.
  const lowerBound = (start, end, predicate) => {
    while (start < end) {
      const mid = start + Math.floor((end - start) / 2);
      if (predicate(mid)) end = mid;
      else start = mid + 1;
    }
    return start;
  };
  for (let y = y0; y <= y1; y++) {
    if (y > y0 && (y-y0)%64 === 0) yield;
    const py = y + .5, crossings = [], intervals = [];
    for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
      if (++edgeWorkSinceYield === 8192) { edgeWorkSinceYield=0; yield; }
      const a = path[j], b = path[i], dx = b.x - a.x, dy = b.y - a.y;
      if ((a.y > py) !== (b.y > py)) {
        const crossing = a.x + (py - a.y) * dx / dy;
        // NaN comparisons never toggle the original point predicate.
        if (!Number.isNaN(crossing)) crossings.push(crossing);
      }
      if (py < Math.min(a.y,b.y) || py > Math.max(a.y,b.y)) continue;
      const start = Math.max(x0, Math.ceil(Math.min(a.x,b.x) - .5));
      const end = Math.min(x1, Math.floor(Math.max(a.x,b.x) - .5));
      if (start > end) continue;
      const cross = x => ((x + .5) - a.x) * dy - (py - a.y) * dx;
      if (dy === 0) {
        if (Math.abs(cross(start)) <= 1e-10) intervals.push([start,end]);
      } else if (Number.isFinite(dx) && Number.isFinite(dy) &&
                 Number.isFinite((py - a.y) * dx) &&
                 Number.isFinite(((start + .5) - a.x) * dy) &&
                 Number.isFinite(((end + .5) - a.x) * dy)) {
        // Search the exact original expression; converting epsilon to a distance
        // can round differently for centers very close to an edge.
        const signedCross = dy > 0 ? cross : x => -cross(x);
        const first = lowerBound(start,end + 1,x => signedCross(x) >= -1e-10);
        const last = lowerBound(first,end + 1,x => signedCross(x) > 1e-10) - 1;
        if (first <= last) intervals.push([first,last]);
      } else {
        // Extreme finite coordinates can overflow intermediate arithmetic.
        for (let x=start; x<=end; x++) {
          if (++edgeWorkSinceYield === 8192) { edgeWorkSinceYield=0; yield; }
          if (Math.abs(cross(x)) <= 1e-10) intervals.push([x,x]);
        }
      }
    }
    crossings.sort((a,b) => a-b);
    // Sweep groups of equal crossings. At a crossing itself, strict '<'
    // excludes that crossing from the parity, matching the point predicate.
    let inside = crossings.length % 2 === 1, previous = -Infinity;
    for (let i=0; i<crossings.length;) {
      const crossing = crossings[i];
      if (inside) {
        const start = Math.max(x0,Math.ceil(previous - .5));
        const end = Math.min(x1,Math.ceil(crossing - .5) - 1);
        if (start <= end) intervals.push([start,end]);
      }
      let next=i+1;
      while (next<crossings.length && crossings[next] === crossing) next++;
      if ((next-i)%2) inside = !inside;
      previous=crossing; i=next;
    }
    if (inside) {
      const start=Math.max(x0,Math.ceil(previous - .5));
      if(start<=x1) intervals.push([start,x1]);
    }
    intervals.sort((a,b) => a[0]-b[0]);
    const runs=[];
    for (const [start,end] of intervals) {
      const last=runs[runs.length-1];
      if(last && start<=last[1]+1) last[1]=Math.max(last[1],end);
      else runs.push([start,end]);
    }
    if (!runs.length) continue;
    rows.set(y,runs);
    top=Math.min(top,y); bottom=y;
    for(const [start,end] of runs) {
      left=Math.min(left,start); right=Math.max(right,end);
      selectedCount += end-start+1;
    }
  }
  if (!selectedCount) return null;
  const mask=yield {selectionRows:rows};
  const selection={kind:'closed-lasso',x0:left,y0:top,x1:right,y1:bottom,mask};
  selectionRenderCache.registerSelectionRenderRows?.(selection,rows);
  return selection;
}

// Both entry points drain the same computation, preserving membership and order.
export function closedLassoSelection(points, width, height) {
  const chunks=selectionChunks(points,width,height);
  let step,sent;
  do { step=chunks.next(sent);sent=step.value?.selectionRows?createSelectionMaskFromRows(step.value.selectionRows):undefined; } while (!step.done);
  return step.value;
}

export async function closedLassoSelectionAsync(points, width, height, {
  isCurrent=()=>true,
  yieldControl=()=>new Promise(resolve=>setTimeout(resolve,0)),
}={}) {
  const chunks=selectionChunks(points,width,height);
  try {
    let sent;
    while (isCurrent()) {
      const step=chunks.next(sent);sent=undefined;
      if (step.done) return isCurrent() ? step.value : null;
      if(step.value?.selectionRows){sent=await createSelectionMaskFromRowsAsync(step.value.selectionRows,{isCurrent,yieldControl});if(!sent)return null;}
      else await yieldControl();
    }
    return null;
  } finally {
    // Release partial rows on cancellation or a failed scheduler callback.
    chunks.return();
  }
}
