import { cloneSelectionMask, createSelectionMaskFromRows } from './selection-mask.mjs';

export const EMPTY_CREATIVE_WORKSPACE = Object.freeze({version:1,paths:Object.freeze([]),effects:Object.freeze([]),tiles:Object.freeze([]),tileInstances:Object.freeze([]),rampPreferences:null});

const fail = () => { throw new TypeError('可编辑作品数据无效'); };
const text = (value, fallback = '') => typeof value === 'string' ? value.slice(0, 200) : fallback;
const finite = value => Number.isFinite(value) && Math.abs(value) <= 20000;
const coordinate = value => {
  if (!value || !finite(value.x) || !finite(value.y)) fail();
  return {x:value.x,y:value.y};
};
const point = value => {
  if (!value || !finite(value.x) || !finite(value.y)) fail();
  const result = { x: value.x, y: value.y };
  for (const key of ['in', 'out', 'bend']) if (value[key] != null) result[key] = coordinate(value[key]);
  return result;
};
const identity = value => {
  if (typeof value !== 'string' || !value.trim() || value.length > 200) fail();
  return value;
};
const bounded = (value, low, high, fallback) => {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < low || value > high) fail();
  return value;
};
const list = (value, max) => {
  if (!Array.isArray(value) || value.length > max) fail();
  return value;
};
function selection(value) {
  if (value == null) return null;
  const output = structuredClone(value);
  for (const key of ['x0', 'y0', 'x1', 'y1']) if (!Number.isInteger(output[key]) || Math.abs(output[key]) > 5000) fail();
  if (output.x0 > output.x1 || output.y0 > output.y1) fail();
  if (output.mask) {
    if (output.mask instanceof Set) {
      const rows = new Map();
      for (const key of output.mask) {
        const [x, y] = String(key).split(',').map(Number);
        if (!Number.isInteger(x) || !Number.isInteger(y)) fail();
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push([x, x]);
      }
      output.mask = createSelectionMaskFromRows(rows, {compactThreshold: 0});
    }
    if (!output.mask.encoding) fail();
    cloneSelectionMask(output.mask);
  }
  return output;
}
function color(value) {
  if (value === null) return null;
  if (!value || typeof value.code !== 'string' || !Array.isArray(value.rgb) || value.rgb.length !== 3 ||
      !value.rgb.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) fail();
  return { code: text(value.code), rgb: [...value.rgb], hex: text(value.hex), ...(value.paletteId ? {paletteId: identity(value.paletteId)} : {}) };
}
export function sanitizeCreativeWorkspace(value) {
  if (value == null) return { version: 1, paths: [], effects: [], tiles: [], tileInstances: [], rampPreferences: null };
  if (value.version !== 1) fail();
  const ids = new Set();
  const base = item => {
    const id = identity(item?.id);
    if (ids.has(id)) fail();
    ids.add(id);
    return { id, name: text(item.name) };
  };
  const paths = list(value.paths ?? [], 1000).map(item => ({
    ...base(item), points: list(item.points, 10000).map(point),
    ...(item.rasterPoints ? {rasterPoints: list(item.rasterPoints, 10000).map(point)} : {}),
    strokeWidth: bounded(item.strokeWidth, 1, 32, 1), closed: !!item.closed, filled: !!item.filled, tidy: !!item.tidy,
    paletteId: identity(item.paletteId), visible: item.visible !== false,
  }));
  const effects = list(value.effects ?? [], 1000).map(item => {
    if (!['recolor', 'outline', 'cel'].includes(item.type)) fail();
    return {...base(item), type: item.type, selection: selection(item.selection), paletteId: identity(item.paletteId),
      ...(item.type==='cel' && item.toneColors ? {toneColors:list(item.toneColors,10000).map(color=>({paletteId:identity(color.paletteId),count:bounded(color.count,1,100000000,1)}))} : {}),
      enabled: item.enabled !== false, levels:bounded(item.levels,2,5,3), protectDetails:item.protectDetails!==false, width: bounded(item.width, 1, 32, 1),
      position: ['outside', 'inside', 'outer', 'inner', 'center'].includes(item.position) ? item.position : 'outside'};
  });
  let tileCells = 0;
  const tiles = list(value.tiles ?? [], 1000).map(item => {
    const width = bounded(item.width, 1, 5000), height = bounded(item.height, 1, 5000);
    tileCells += width * height;
    if (!width || !height || tileCells > 1000000) fail();
    const grid = list(item.grid, height);
    if (grid.length !== height) fail();
    return {...base(item), width, height, grid: grid.map(row => {
      if (!Array.isArray(row) || row.length !== width) fail();
      return row.map(color);
    })};
  });
  const tileIds = new Set(tiles.map(tile => tile.id));
  const tileInstances = list(value.tileInstances ?? [], 4096).map(item => {
    if (!tileIds.has(item.tileId) || !Number.isInteger(item.x) || !Number.isInteger(item.y) || Math.abs(item.x) > 5000 || Math.abs(item.y) > 5000) fail();
    if (![0,90,180,270].includes(item.rotation ?? 0)) fail();
    return {...base(item), tileId:item.tileId, x:item.x, y:item.y, scale:bounded(item.scale,1,8,1), rotation:item.rotation ?? 0, flipX:!!item.flipX, visible:item.visible !== false};
  });
  let rampPreferences = null;
  if (value.rampPreferences != null) {
    rampPreferences = {};
    for (const direction of ['dark', 'light']) {
      const source = value.rampPreferences[direction] || {};
      rampPreferences[direction] = {};
      for (const key of ['hueShift', 'saturation', 'lightness', 'strength']) {
        if (source[key] !== undefined) {
          if (!Number.isFinite(source[key]) || Math.abs(source[key]) > 360) fail();
          rampPreferences[direction][key] = source[key];
        }
      }
    }
  }
  return {version: 1, paths, effects, tiles, tileInstances, rampPreferences};
}
export const encodeCreativeWorkspace = value => sanitizeCreativeWorkspace(value);
