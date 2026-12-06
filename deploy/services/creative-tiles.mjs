import { selectionContains } from './selection-service.js';

export function tileInstanceBounds(tile, instance) {
  const scale = instance.scale || 1;
  const sideways = instance.rotation === 90 || instance.rotation === 270;
  return { x: instance.x, y: instance.y,
    width: (sideways ? tile.height : tile.width) * scale,
    height: (sideways ? tile.width : tile.height) * scale };
}

export function resolveTileCell(tile, instance, x, y) {
  const bounds = tileInstanceBounds(tile, instance);
  if (instance.visible === false || x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) return null;
  const scale = instance.scale || 1;
  const u = Math.floor((x - bounds.x) / scale), v = Math.floor((y - bounds.y) / scale);
  let sx = u, sy = v;
  if (instance.rotation === 90) { sx = v; sy = tile.height - 1 - u; }
  if (instance.rotation === 180) { sx = tile.width - 1 - u; sy = tile.height - 1 - v; }
  if (instance.rotation === 270) { sx = tile.width - 1 - v; sy = u; }
  if (instance.flipX) sx = tile.width - 1 - sx;
  return tile.grid[sy]?.[sx] || null;
}

export function captureSelectionTile(selection, bridge, name, id) {
  if (!selection) throw new Error('请先选择图案区域');
  const result = bridge.getResult();
  const x0 = Math.max(0, selection.x0), y0 = Math.max(0, selection.y0);
  const width = Math.min(result.width - 1, selection.x1) - x0 + 1;
  const height = Math.min(result.height - 1, selection.y1) - y0 + 1;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('选区无效');
  if (width * height > 65536) throw new Error('请将素材选区缩小到 65536 格以内');
  const grid = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => {
    if (!selectionContains(selection, x + x0, y + y0)) return null;
    const color = bridge.getCell(x + x0, y + y0);
    return color ? { ...color, rgb: [...color.rgb] } : null;
  }));
  if (!grid.some(row => row.some(Boolean))) throw new Error('选区里没有有色豆格');
  return { id, name, width, height, grid };
}

export function repeatTileInstances(tile, options, selection, idFactory) {
  if (!selection || selection.mask) throw new Error('平铺请使用矩形选区');
  const bounds = tileInstanceBounds(tile, { ...options, x: 0, y: 0 });
  const cols = Math.floor((selection.x1 - selection.x0 + 1) / bounds.width);
  const rows = Math.floor((selection.y1 - selection.y0 + 1) / bounds.height);
  if (!cols || !rows) throw new Error('选区放不下完整图案');
  if (cols * rows > 4096) throw new Error('一次平铺最多 4096 个图案');
  return Array.from({ length: cols * rows }, (_, index) => ({
    ...options, id: idFactory(), tileId: tile.id, visible: true,
    x: selection.x0 + (index % cols) * bounds.width,
    y: selection.y0 + Math.floor(index / cols) * bounds.height,
  }));
}
