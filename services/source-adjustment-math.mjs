// Hon-Wong/pindou Q.adjust / Q.sharpen, MIT (vendor/pindou/reference/LICENSE).
// Work in Float32 until the canvas boundary, as the reference does. The sole
// adaptation is alpha-safe sharpening: hidden RGB must not fringe a PNG edge.
//
// 色相 / Gamma 是 2026-10-19 从 Image-to-Pixel v3.1.0 的「调整」分区接过来的
// （MIT，见 vendor/image-to-pixel）。两条硬约束：
//   ① 缺省必须逐位不变 —— 不传 hue、不传 gamma（或 gamma=1）时，输出与加这两个
//      键之前**完全一致**。为此 gamma 的默认值不能走下面的 clamp（clamp 用
//      `Number(v)||0`，undefined 会变成 0 再被夹成 0.2，整图直接发黑）。
//   ② 顺序必须和上游一致：亮度 → 对比度 → 饱和度 → 色相 → Gamma。先对比度后
//      饱和度与先饱和度后对比度在彩色图上结果不同，别顺手调。
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
/** gamma 的「未表态」判据：undefined / null / 空串 都当 1（中性），0 不算中性。 */
const gammaOf = value => (value == null || value === '' ? 1 : clamp(value, 0.2, 3));
export function hasSourceAdjustments(settings = {}) {
  return Boolean(settings?.brightness || settings?.contrast || settings?.saturation || settings?.sharpen
    || settings?.hue || gammaOf(settings?.gamma) !== 1);
}
export function adjustSampledRgba(input, width, height, settings = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || input?.length !== width * height * 4) throw new RangeError('Invalid RGBA dimensions');
  const grid = new Float32Array(input);
  const br = clamp(settings.brightness, -100, 100) * 2.55;
  const ct = clamp(settings.contrast, -100, 100) / 100;
  const sa = 1 + clamp(settings.saturation, -100, 100) / 100;
  const hu = (clamp(settings.hue, -180, 180) * Math.PI) / 180;
  const gm = gammaOf(settings.gamma);
  const amount = clamp(settings.sharpen, 0, 100);
  const cf = ct >= 0 ? 1 / Math.max(1e-3, 1 - ct) : 1 + ct;
  // YIQ 色相旋转矩阵。用 YIQ 而不是 HSL 往返：少一次色相分支，灰阶上也不会抖。
  const cos = hu ? Math.cos(hu) : 1;
  const sin = hu ? Math.sin(hu) : 0;
  const m00 = 0.299 + 0.701 * cos + 0.168 * sin;
  const m01 = 0.587 - 0.587 * cos + 0.330 * sin;
  const m02 = 0.114 - 0.114 * cos - 0.497 * sin;
  const m10 = 0.299 - 0.299 * cos - 0.328 * sin;
  const m11 = 0.587 + 0.413 * cos + 0.035 * sin;
  const m12 = 0.114 - 0.114 * cos + 0.292 * sin;
  const m20 = 0.299 - 0.300 * cos + 1.250 * sin;
  const m21 = 0.587 - 0.588 * cos - 1.050 * sin;
  const m22 = 0.114 + 0.886 * cos - 0.203 * sin;
  const invGamma = 1 / gm;
  if (br || ct || Math.abs(sa - 1) >= 1e-6 || hu || Math.abs(gm - 1) > 1e-6) {
    for (let i = 0; i < grid.length; i += 4) {
      if (!grid[i + 3]) continue;
      let r = grid[i], g = grid[i + 1], b = grid[i + 2];
      if (br) { r += br; g += br; b += br; }
      if (ct) { r = (r - 128) * cf + 128; g = (g - 128) * cf + 128; b = (b - 128) * cf + 128; }
      if (Math.abs(sa - 1) > 1e-6) {
        const lum = .2126 * r + .7152 * g + .0722 * b;
        r = lum + (r - lum) * sa; g = lum + (g - lum) * sa; b = lum + (b - lum) * sa;
      }
      if (hu) {
        const nr = m00 * r + m01 * g + m02 * b;
        const ng = m10 * r + m11 * g + m12 * b;
        const nb = m20 * r + m21 * g + m22 * b;
        r = nr; g = ng; b = nb;
      }
      // pow 前必须先夹回 [0,255]：对比度/色相都可能把通道推成负数，
      // 负数取分数次幂是 NaN，而 NaN 会被后面的 Math.min/max 静默吃成 0 或 255。
      if (Math.abs(gm - 1) > 1e-6) {
        r = 255 * Math.pow(Math.max(0, Math.min(255, r)) / 255, invGamma);
        g = 255 * Math.pow(Math.max(0, Math.min(255, g)) / 255, invGamma);
        b = 255 * Math.pow(Math.max(0, Math.min(255, b)) / 255, invGamma);
      }
      grid[i] = Math.max(0, Math.min(255, r));
      grid[i + 1] = Math.max(0, Math.min(255, g));
      grid[i + 2] = Math.max(0, Math.min(255, b));
    }
  }
  if (!amount) return grid;
  const out = new Float32Array(grid), k = amount / 100 * 1.2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    if (!grid[i + 3]) continue;
    for (let c = 0; c < 3; c++) {
      let sum = 0, weight = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy < 0 || yy >= height || xx < 0 || xx >= width) continue;
        const j = (yy * width + xx) * 4, alpha = grid[j + 3] / 255;
        sum += grid[j + c] * alpha; weight += alpha;
      }
      const v = grid[i + c] + (grid[i + c] - sum / weight) * k;
      out[i + c] = Math.max(0, Math.min(255, v));
    }
  }
  return out;
}
