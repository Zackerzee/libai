import { selectionMaskHas, isBitmapSelectionMask } from './selection-mask.mjs';
import { getSelectionRenderData } from './selection-render-cache.mjs';
import { paletteIdOf } from "./palette-identity.js";

const key = (x, y) => `${x},${y}`;
const neighbors = [[1,0],[-1,0],[0,1],[0,-1]];

export function selectionContains(selection, x, y) {
  if (!selection) return false;
  if (selection.mask) return selectionMaskHas(selection.mask,x,y);
  return x >= selection.x0 && x <= selection.x1 && y >= selection.y0 && y <= selection.y1;
}

export function selectionCells(selection, width, height) {
  if (!selection) return [];
  const cells = [];
  for (let y = Math.max(0, selection.y0); y <= Math.min(height - 1, selection.y1); y++)
    for (let x = Math.max(0, selection.x0); x <= Math.min(width - 1, selection.x1); x++)
      if (selectionContains(selection, x, y)) cells.push({ x, y });
  return cells;
}

/** Count without allocating a coordinate object for every selected cell. */
export function selectionCellCount(selection, width, height) {
  if(!selection)return 0;
  const x0=Math.max(0,selection.x0),y0=Math.max(0,selection.y0);
  const x1=Math.min(width-1,selection.x1),y1=Math.min(height-1,selection.y1);
  if(![x0,y0,x1,y1].every(Number.isFinite)||x1<x0||y1<y0)return 0;
  if(!selection.mask)return Math.max(0,Math.floor(x1-x0)+1)*Math.max(0,Math.floor(y1-y0)+1);
  let count=0;
  const data=getSelectionRenderData(selection);
  if(isBitmapSelectionMask(selection.mask)){
    const mask=selection.mask;
    if(x0<=mask.x0&&x1>=mask.x0+mask.width-1&&y0<=mask.y0&&y1>=mask.y0+mask.height-1)return data.count;
  }
  for(const [y,runs] of data.rows){
    if(y<y0||y>y1||!Number.isInteger(y-y0))continue;
    for(const [left,right] of runs){
      const start=Math.max(left,x0),end=Math.min(right,x1);
      if(start<=end&&Number.isInteger(start-x0))count+=Math.floor(end-start)+1;
    }
  }
  return count;
}

export function rectangularSelection(ax, ay, bx, by, width, height) {
  return { kind: "rectangle", x0: Math.max(0, Math.min(ax, bx)), y0: Math.max(0, Math.min(ay, by)),
    x1: Math.min(width - 1, Math.max(ax, bx)), y1: Math.min(height - 1, Math.max(ay, by)) };
}

function maskedSelection(kind, cells) {
  if (!cells.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const mask = new Set();
  for (const { x, y } of cells) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    mask.add(key(x, y));
  }
  return { kind, x0, y0, x1, y1, mask };
}

export function sameColorSelection(grid, x, y, within = null) {
  const id = paletteIdOf(grid[y]?.[x]), cells = [];
  grid.forEach((row, cy) => row.forEach((color, cx) => {
    if (paletteIdOf(color) === id && (!within || selectionContains(within, cx, cy))) cells.push({ x: cx, y: cy });
  }));
  return maskedSelection("same-color", cells);
}

export function connectedSelection(grid, x, y, within = null) {
  if (!grid[y] || x < 0 || x >= grid[y].length) return null;
  const id = paletteIdOf(grid[y][x]), queue = [{ x, y }], seen = new Set([key(x,y)]), cells = [];
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    if (paletteIdOf(grid[current.y]?.[current.x]) !== id || (within && !selectionContains(within, current.x, current.y))) continue;
    cells.push(current);
    for (const [dx, dy] of neighbors) {
      const nx = current.x + dx, ny = current.y + dy, id = key(nx,ny);
      if (grid[ny] && nx >= 0 && nx < grid[ny].length && !seen.has(id)) { seen.add(id); queue.push({ x: nx, y: ny }); }
    }
  }
  return maskedSelection("connected", cells);
}

export function outerOutline(selection, width, height, diagonal = false) {
  const offsets = diagonal ? [...neighbors,[1,1],[1,-1],[-1,1],[-1,-1]] : neighbors;
  const unique = new Map();
  for (const { x, y } of selectionCells(selection, width, height)) for (const [dx,dy] of offsets) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < width && ny < height && !selectionContains(selection, nx, ny)) unique.set(key(nx,ny), { x: nx, y: ny });
  }
  return [...unique.values()];
}
