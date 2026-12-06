import { recommendContourSize } from './automatic-generation-size.mjs?v=20261206-contour';
import { detectPixelGrid, detectBoundaryGrid } from '../ui/pixel-multiple.js?v=20261206-grid';

self.onmessage = async ({ data: { bitmap, reconstruct = false } }) => {
  try {
    const { width, height } = bitmap;
    if (Math.max(width, height) > 16384) throw new RangeError('网格分析支持最长边 16384 像素');
    const canvas = new OffscreenCanvas(1, 1);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    // Keep memory bounded: inspect original-resolution strips for very large inputs.
    let grid, recommendation = null;
    if (width * height <= 4_000_000) {
      canvas.width = width; canvas.height = height;
      context.drawImage(bitmap, 0, 0);
      const pixels = context.getImageData(0, 0, width, height);
      grid = detectPixelGrid(pixels);
      if (!grid) recommendation = recommendContourSize(pixels);
    } else {
      const axis = horizontal => {
        canvas.width = horizontal ? width : 64;
        canvas.height = horizontal ? 64 : height;
        for (let i = 0; i < 64; i++) {
          const p = Math.floor(i * (horizontal ? height : width) / 64);
          if (horizontal) context.drawImage(bitmap, 0, p, width, 1, 0, i, width, 1);
          else context.drawImage(bitmap, p, 0, 1, height, i, 0, 1, height);
        }
        const sample = context.getImageData(0, 0, canvas.width, canvas.height);
        // Each extracted strip retains native pixel positions; collect strong edges.
        const positions = [];
        for (let p = 1; p < (horizontal ? width : height); p++) {
          let hits = 0, peak = 0;
          for (let i = 0; i < 64; i++) {
            const at = (horizontal ? i * width + p : p * 64 + i) * 4;
            const before = at - (horizontal ? 4 : 256);
            const delta = Math.abs(sample.data[at] - sample.data[before])
              + Math.abs(sample.data[at + 1] - sample.data[before + 1])
              + Math.abs(sample.data[at + 2] - sample.data[before + 2]);
            peak = Math.max(peak, delta);
            if (delta > 18) hits++;
          }
          if (peak > 32 || hits >= 23) positions.push(p);
        }
        return positions;
      };
      grid = detectBoundaryGrid(axis(true), axis(false), width, height);
    }
    let blob = null;
    if (grid && reconstruct) {
      if (grid.width > 5000 || grid.height > 5000 || grid.width * grid.height > 4_000_000)
        throw new RangeError('还原后的网格过大，请先裁剪到需要的范围');
      const output = new OffscreenCanvas(grid.width, grid.height);
      const ctx = output.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const startX = grid.offsetX ? grid.offsetX - grid.stepX : 0;
      const startY = grid.offsetY ? grid.offsetY - grid.stepY : 0;
      // Sample each cell's clipped interior. Partial edge cells remain represented.
      for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) {
        const x0 = Math.max(0, startX + x * grid.stepX);
        const y0 = Math.max(0, startY + y * grid.stepY);
        const x1 = Math.min(width, startX + (x + 1) * grid.stepX);
        const y1 = Math.min(height, startY + (y + 1) * grid.stepY);
        ctx.drawImage(bitmap, Math.floor((x0 + x1 - 1) / 2), Math.floor((y0 + y1 - 1) / 2), 1, 1, x, y, 1, 1);
      }
      blob = await output.convertToBlob({ type: 'image/png' });
    }
    self.postMessage({ grid, width, height, blob, recommendation });
  } catch (error) {
    self.postMessage({ error: String(error?.message || error) });
  } finally { bitmap.close(); }
};
