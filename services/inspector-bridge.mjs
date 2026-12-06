/**
 * Image-to-Pixel 右侧栏 → 本仓库生成引擎 的桥接层。
 *
 * 分工（三层，谁都不越界）：
 *   面板 bead-inspector.js   只产 settings，**零像素运算**
 *   本文件                   settings → 预处理后的源图（resize / adjust / dither）
 *   生成引擎 generateV2      源图 → 色号网格（量化 + 调色板匹配）
 *
 * 为什么抖动能放在引擎前面：
 * 上游的顺序就是 resize → adjust → dither → quantize。有序抖动本质是「给每个
 * 像素加一个由坐标决定的偏移量」，不需要知道调色板，所以可以前置；引擎随后
 * 照常量化，等价于「抖动过的图被吸附到色卡上」。
 *
 * 为什么误差扩散要回调：
 * 它必须知道「这个像素最终变成了哪个色号」才能算出误差并扩散出去。所以它要
 * 拿到一个 `nearest(r,g,b)` 回调（宿主注入，用引擎同一套距离函数）。本文件
 * **不自己实现调色板匹配** —— 两套距离函数一定会在边界色上给出不同答案，
 * 那会变成「预览一个色、导出另一个色」这种最难查的 bug。
 *
 * 为什么本文件做完 adjust 之后，引擎的 `overrides.sourceAdjustments` 必须留空：
 * 引擎自己也有亮度/对比度/饱和度/锐化。两边都开就是**双重调整**（滑杆拉到 +20
 * 实际是 +40）。桥接模式下由本文件独占 adjust，引擎侧一律不传。
 */

import { createPaletteEngine } from '../smart-preprocessing/palette-engine.mjs';

// ---------------------------------------------------------------------------
// 一、抖动方法表（与面板 DITHER_METHODS 的 id 逐字对齐，少一个面板就会静默降级）
// ---------------------------------------------------------------------------

export const DITHER_METHODS = Object.freeze([
  { id: 'none', label: '不抖动', kind: 'none' },
  { id: 'bayer2', label: 'Bayer 2×2', kind: 'ordered' },
  { id: 'bayer4', label: 'Bayer 4×4', kind: 'ordered' },
  { id: 'bayer8', label: 'Bayer 8×8', kind: 'ordered' },
  { id: 'bayer16', label: 'Bayer 16×16', kind: 'ordered' },
  { id: 'cluster4', label: '簇点 4×4', kind: 'ordered' },
  { id: 'cluster8', label: '簇点 8×8', kind: 'ordered' },
  { id: 'bluenoise', label: '蓝噪声', kind: 'ordered' },
  { id: 'custom', label: '自定义矩阵', kind: 'ordered' },
  { id: 'floyd-steinberg', label: 'Floyd–Steinberg', kind: 'diffusion' },
  { id: 'atkinson', label: 'Atkinson', kind: 'diffusion' },
  { id: 'sierra-lite', label: 'Sierra Lite', kind: 'diffusion' },
  { id: 'sierra', label: 'Sierra', kind: 'diffusion' },
  { id: 'burkes', label: 'Burkes', kind: 'diffusion' },
  { id: 'jarvis', label: 'Jarvis–Judice–Ninke', kind: 'diffusion' },
  { id: 'stucki', label: 'Stucki', kind: 'diffusion' },
]);

const KIND_OF = new Map(DITHER_METHODS.map((m) => [m.id, m.kind]));
export const ditherKind = (id) => KIND_OF.get(id) || 'none';

// ---------------------------------------------------------------------------
// 二、有序抖动矩阵
// ---------------------------------------------------------------------------

/** Bayer 递归构造：M(2n) = [[4M, 4M+2], [4M+3, 4M+1]]，不用手抄 16×16。 */
function bayerMatrix(n) {
  if (n === 1) return [[0]];
  const half = bayerMatrix(n / 2);
  const s = n / 2;
  const offsets = [[0, 2], [3, 1]];
  return Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) => half[y % s][x % s] * 4 + offsets[y < s ? 0 : 1][x < s ? 0 : 1]));
}

/** 簇点 4×4：阈值从中心向外扩散（打印机的 clustered dot 网点形状）。 */
const CLUSTER4 = [
  [12, 5, 6, 13],
  [4, 0, 1, 7],
  [11, 3, 2, 8],
  [15, 10, 9, 14],
];

const CLUSTER8 = [
  [24, 10, 12, 26, 35, 47, 49, 37],
  [8, 0, 2, 14, 33, 39, 41, 51],
  [22, 6, 4, 16, 45, 43, 53, 55],
  [30, 20, 18, 28, 57, 59, 61, 63],
  [25, 11, 13, 27, 34, 46, 48, 36],
  [9, 1, 3, 15, 32, 38, 40, 50],
  [23, 7, 5, 17, 44, 42, 52, 54],
  [31, 21, 19, 29, 56, 58, 60, 62],
];

/**
 * 蓝噪声 8×8。**这是近似**：真蓝噪声要跑 void-and-cluster 优化，
 * 8×8 手写版只能做到「高频均匀、无 Bayer 那种十字纹」。
 * 要更真就把这个表换成 64×64 的离线优化结果（接口不变）。
 */
const BLUENOISE8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

const MATRICES = {
  bayer2: bayerMatrix(2),
  bayer4: bayerMatrix(4),
  bayer8: bayerMatrix(8),
  bayer16: bayerMatrix(16),
  cluster4: CLUSTER4,
  cluster8: CLUSTER8,
  bluenoise: BLUENOISE8,
};

/** 解析自定义矩阵（面板文本框里贴的那串数字）。非法返回 null，不抛。 */
export function parseMatrix(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const rows = text.trim().split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    .map((line) => line.split(/[\s,]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some((row) => row.some((v) => !Number.isFinite(v)))) return null;
  const width = rows[0].length;
  if (!width || rows.some((row) => row.length !== width)) return null; // 必须矩形
  return rows;
}

/** 取归一化到 [0,1) 的阈值矩阵；未知方法退化成「无抖动」。 */
function normalizedMatrix(method, custom) {
  const raw = method === 'custom' ? (typeof custom === 'string' ? parseMatrix(custom) : custom) : MATRICES[method];
  if (!raw || !raw.length) return null;
  const h = raw.length;
  const w = raw[0].length;
  const max = Math.max(...raw.flat());
  const min = Math.min(...raw.flat());
  const span = max - min || 1;
  return {
    w,
    h,
    at: (x, y) => (raw[y % h][x % w] - min) / span,
  };
}

// ---------------------------------------------------------------------------
// 三、重采样（box 平均 / 邻近）
// ---------------------------------------------------------------------------

/**
 * 把源图缩到 width×height。
 *
 * box 用**按 alpha 加权**的平均：透明像素不参与颜色平均，否则去背景后
 * 边缘会渗出一圈黑（未预乘的透明像素 RGB 通常是 0）。
 *
 * @param {{data:Uint8ClampedArray|Uint8Array,width:number,height:number}} source
 * @returns {{data:Uint8ClampedArray,width:number,height:number}}
 */
export function resizeSource(source, width, height, resample = 'box') {
  const sw = source.width;
  const sh = source.height;
  const sd = source.data;
  const out = new Uint8ClampedArray(width * height * 4);

  if (resample === 'nearest') {
    for (let y = 0; y < height; y++) {
      const sy = Math.min(sh - 1, Math.floor(((y + 0.5) * sh) / height));
      for (let x = 0; x < width; x++) {
        const sx = Math.min(sw - 1, Math.floor(((x + 0.5) * sw) / width));
        const si = (sy * sw + sx) * 4;
        const di = (y * width + x) * 4;
        out[di] = sd[si]; out[di + 1] = sd[si + 1]; out[di + 2] = sd[si + 2]; out[di + 3] = sd[si + 3];
      }
    }
    return { data: out, width, height };
  }

  // box：每格覆盖的源像素区间与引擎 cellBounds 同一套取整规则，
  // 保证「桥的缩放」和「引擎的采样」对同一张图给出同一组边界。
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, Math.floor((y * sh) / height));
    const y1 = Math.min(sh, Math.max(y0 + 1, Math.ceil(((y + 1) * sh) / height)));
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, Math.floor((x * sw) / width));
      const x1 = Math.min(sw, Math.max(x0 + 1, Math.ceil(((x + 1) * sw) / width)));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const si = (sy * sw + sx) * 4;
          const alpha = sd[si + 3];
          r += sd[si] * alpha;
          g += sd[si + 1] * alpha;
          b += sd[si + 2] * alpha;
          a += alpha;
          n += 1;
        }
      }
      const di = (y * width + x) * 4;
      if (a > 0) {
        out[di] = r / a;
        out[di + 1] = g / a;
        out[di + 2] = b / a;
      }
      out[di + 3] = n > 0 ? a / n : 0;
    }
  }
  return { data: out, width, height };
}

// ---------------------------------------------------------------------------
// 四、调整（亮度 / 对比度 / 饱和度 / 色相 / Gamma）
// ---------------------------------------------------------------------------

/**
 * 调整顺序固定为 亮度 → 对比度 → 饱和度 → 色相 → Gamma。
 *
 * 顺序不能随便换：先对比度后饱和度，和先饱和度后对比度在彩色图上结果不同。
 * 上游的滑杆顺序也是这个，照抄。
 *
 * 取值范围与面板一致（brightness/contrast/saturation -100…100，hue ±180，
 * gamma 0.2…3）。alpha 通道**原样透传**，不参与任何运算。
 */
export function applyAdjust(source, adjust = {}) {
  const brightness = clamp(Number(adjust.brightness) || 0, -100, 100) * 2.55;
  const contrast = clamp(Number(adjust.contrast) || 0, -100, 100);
  const saturation = 1 + clamp(Number(adjust.saturation) || 0, -100, 100) / 100;
  const hue = ((clamp(Number(adjust.hue) || 0, -180, 180) * Math.PI) / 180);
  const gamma = clamp(Number(adjust.gamma) || 1, 0.2, 3);
  const invGamma = 1 / gamma;

  const cf = contrast === 0 ? 1 : (259 * (contrast + 255)) / (255 * (259 - contrast));
  const cos = Math.cos(hue);
  const sin = Math.sin(hue);

  // YIQ 旋转矩阵（标准 hue 旋转，比 HSL 往返少一次色相分支，也不会在灰阶上抖动）
  const m00 = 0.299 + 0.701 * cos + 0.168 * sin;
  const m01 = 0.587 - 0.587 * cos + 0.330 * sin;
  const m02 = 0.114 - 0.114 * cos - 0.497 * sin;
  const m10 = 0.299 - 0.299 * cos - 0.328 * sin;
  const m11 = 0.587 + 0.413 * cos + 0.035 * sin;
  const m12 = 0.114 - 0.114 * cos + 0.292 * sin;
  const m20 = 0.299 - 0.300 * cos + 1.250 * sin;
  const m21 = 0.587 - 0.588 * cos - 1.050 * sin;
  const m22 = 0.114 + 0.886 * cos - 0.203 * sin;

  const data = new Uint8ClampedArray(source.data);
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (brightness !== 0) { r += brightness; g += brightness; b += brightness; }
    if (cf !== 1) { r = (r - 128) * cf + 128; g = (g - 128) * cf + 128; b = (b - 128) * cf + 128; }
    if (saturation !== 1) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = luma + (r - luma) * saturation;
      g = luma + (g - luma) * saturation;
      b = luma + (b - luma) * saturation;
    }
    if (hue !== 0) {
      const nr = m00 * r + m01 * g + m02 * b;
      const ng = m10 * r + m11 * g + m12 * b;
      const nb = m20 * r + m21 * g + m22 * b;
      r = nr; g = ng; b = nb;
    }
    if (gamma !== 1) {
      r = 255 * Math.pow(clamp(r, 0, 255) / 255, invGamma);
      g = 255 * Math.pow(clamp(g, 0, 255) / 255, invGamma);
      b = 255 * Math.pow(clamp(b, 0, 255) / 255, invGamma);
    }
    data[i] = r; data[i + 1] = g; data[i + 2] = b;
  }
  return { data, width: source.width, height: source.height };
}

// ---------------------------------------------------------------------------
// 五、抖动
// ---------------------------------------------------------------------------

/**
 * 有序抖动：给每个像素加 `(t - 0.5) * strength * amplitude` 的偏移。
 *
 * amplitude 默认 48（约等于每通道 5 档时的量化步长）。之所以不做成
 * 「自动按色卡间距算」，是因为面板的强度滑杆语义是**绝对强度**，
 * 换个色卡就变效果会让人以为滑杆坏了。要更细可以传 amplitude。
 */
export function applyOrderedDither(source, { method = 'none', strength = 0.6, matrix = null, amplitude = 48 } = {}) {
  const grid = normalizedMatrix(method, matrix);
  if (!grid) return { data: new Uint8ClampedArray(source.data), width: source.width, height: source.height };
  const data = new Uint8ClampedArray(source.data);
  const gain = clamp(Number(strength) || 0, 0, 1) * amplitude;
  if (gain === 0) return { data, width: source.width, height: source.height };

  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const offset = (grid.at(x, y) - 0.5) * gain;
      const i = (y * source.width + x) * 4;
      data[i] += offset;
      data[i + 1] += offset;
      data[i + 2] += offset;
    }
  }
  return { data, width: source.width, height: source.height };
}

/** 误差扩散核。dx/dy 相对当前像素，w 为权重（各核自己已归一化好）。 */
const DIFFUSION_KERNELS = {
  'floyd-steinberg': [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]],
  atkinson: [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]],
  'sierra-lite': [[1, 0, 2 / 4], [-1, 1, 1 / 4], [0, 1, 1 / 4]],
  sierra: [
    [1, 0, 5 / 32], [2, 0, 3 / 32],
    [-2, 1, 2 / 32], [-1, 1, 4 / 32], [0, 1, 5 / 32], [1, 1, 4 / 32], [2, 1, 2 / 32],
    [-1, 2, 2 / 32], [0, 2, 3 / 32], [1, 2, 2 / 32],
  ],
  burkes: [
    [1, 0, 8 / 32], [2, 0, 4 / 32],
    [-2, 1, 2 / 32], [-1, 1, 4 / 32], [0, 1, 8 / 32], [1, 1, 4 / 32], [2, 1, 2 / 32],
  ],
  jarvis: [
    [1, 0, 7 / 48], [2, 0, 5 / 48],
    [-2, 1, 3 / 48], [-1, 1, 5 / 48], [0, 1, 7 / 48], [1, 1, 5 / 48], [2, 1, 3 / 48],
    [-2, 2, 1 / 48], [-1, 2, 3 / 48], [0, 2, 5 / 48], [1, 2, 3 / 48], [2, 2, 1 / 48],
  ],
  stucki: [
    [1, 0, 8 / 42], [2, 0, 4 / 42],
    [-2, 1, 2 / 42], [-1, 1, 4 / 42], [0, 1, 8 / 42], [1, 1, 4 / 42], [2, 1, 2 / 42],
    [-2, 2, 1 / 42], [-1, 2, 2 / 42], [0, 2, 4 / 42], [1, 2, 2 / 42], [2, 2, 1 / 42],
  ],
};

/**
 * 误差扩散抖动。**输出已经吸附到调色板上**（每像素都是 nearest 的返回值），
 * 所以引擎再量化一次是幂等的 —— 这就是它能前置的原因。
 *
 * @param {(r:number,g:number,b:number)=>{r:number,g:number,b:number}|number[]} nearest
 *   宿主注入的最近色查找（用引擎同一套距离函数）。不传则退化成 6 级均匀立方，
 *   效果接近但**色号会与最终结果不一致**，只适合看个大概。
 */
export function applyErrorDiffusion(source, { method = 'floyd-steinberg', strength = 1, nearest = null } = {}) {
  const kernel = DIFFUSION_KERNELS[method];
  const w = source.width;
  const h = source.height;
  // 浮点缓冲：误差要跨像素累加，用 Uint8 会在每步截断掉精度，图案会糊
  const buf = new Float32Array(w * h * 3);
  const data = source.data;
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    buf[j] = data[i]; buf[j + 1] = data[i + 1]; buf[j + 2] = data[i + 2];
  }
  const out = new Uint8ClampedArray(data.length);
  const find = nearest || cubeNearest;
  const amount = clamp(Number(strength) || 0, 0, 1);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3] === 0) { // 透明像素不参与扩散，否则误差会绕着空洞乱跑
        out[i] = 0; out[i + 1] = 0; out[i + 2] = 0; out[i + 3] = 0;
        continue;
      }
      const j = (y * w + x) * 3;
      const r = buf[j], g = buf[j + 1], b = buf[j + 2];
      const hit = find(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
      const nr = Array.isArray(hit) ? hit[0] : hit.r;
      const ng = Array.isArray(hit) ? hit[1] : hit.g;
      const nb = Array.isArray(hit) ? hit[2] : hit.b;
      out[i] = nr; out[i + 1] = ng; out[i + 2] = nb; out[i + 3] = data[i + 3];
      if (!kernel || amount === 0) continue;
      const er = (r - nr) * amount;
      const eg = (g - ng) * amount;
      const eb = (b - nb) * amount;
      for (const [dx, dy, weight] of kernel) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || tx >= w || ty >= h) continue;
        const tj = (ty * w + tx) * 3;
        buf[tj] += er * weight;
        buf[tj + 1] += eg * weight;
        buf[tj + 2] += eb * weight;
      }
    }
  }
  return { data: out, width: w, height: h };
}

/**
 * 用**引擎自己的**匹配器造 nearest 回调。
 *
 * 刻意不在这里写第二套距离：`createPaletteEngine` 用的是 ΔE2000，
 * 桥里再写一个欧氏距离，边界色上一定会给出不同答案，最后表现成
 * 「预览一个色、导出另一个色」——这种 bug 极难定位。
 *
 * @param {Array<{code:string,rgb:number[]}>} palette
 * @returns {(r:number,g:number,b:number)=>number[]}
 */
export function paletteMatcher(palette) {
  const engine = createPaletteEngine(palette);
  return (r, g, b) => {
    const hit = engine.match([r, g, b]);
    return hit && Array.isArray(hit.rgb) ? [hit.rgb[0], hit.rgb[1], hit.rgb[2]] : [r, g, b];
  };
}

/** 无 nearest 回调时的兜底：每通道 6 级均匀量化（不是色卡，只用于看效果）。 */
function cubeNearest(r, g, b) {
  const step = 255 / 5;
  return [Math.round(r / step) * step, Math.round(g / step) * step, Math.round(b / step) * step];
}

// ---------------------------------------------------------------------------
// 六、量化后处理（作用于色号网格，不是源图）
// ---------------------------------------------------------------------------

/**
 * 孤立杂点 / 平滑小块。**必须在量化之后**：这两步判断的是「色号是否和邻居
 * 一致」，源图上还没有色号。
 *
 * @param {Array<Array<string|null>>} grid 行优先的色号网格
 * @param {{orphans?:boolean, smooth?:boolean}} opts
 * @returns {{grid:Array<Array<string|null>>, changed:number}}
 */
export function cleanupGrid(grid, { orphans = false, smooth = false } = {}) {
  if (!Array.isArray(grid) || !grid.length) return { grid, changed: 0 };
  let current = grid.map((row) => row.slice());
  let changed = 0;

  if (orphans) {
    const next = current.map((row) => row.slice());
    for (let y = 0; y < current.length; y++) {
      for (let x = 0; x < current[y].length; x++) {
        const code = current[y][x];
        if (code == null) continue;
        const around = [[0, -1], [0, 1], [-1, 0], [1, 0]]
          .map(([dx, dy]) => current[y + dy]?.[x + dx])
          .filter((v) => v !== undefined);
        // 「孤立」= 四邻没有同色，且四邻彼此同色（否则是在两种颜色的交界线上）
        if (around.length === 4 && around.every((v) => v !== code)
          && around.every((v) => v === around[0]) && around[0] != null) {
          next[y][x] = around[0];
          changed += 1;
        }
      }
    }
    current = next;
  }

  if (smooth) {
    const next = current.map((row) => row.slice());
    for (let y = 0; y < current.length; y++) {
      for (let x = 0; x < current[y].length; x++) {
        const code = current[y][x];
        if (code == null) continue;
        const counts = new Map();
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const v = current[y + dy]?.[x + dx];
            if (v == null) continue;
            counts.set(v, (counts.get(v) || 0) + 1);
          }
        }
        let best = null;
        let bestCount = 0;
        for (const [v, n] of counts) if (n > bestCount) { best = v; bestCount = n; }
        // 8 邻里有 ≥5 个同色才算「小块」，3~4 个是正常边缘，不该动
        if (best && best !== code && bestCount >= 5) { next[y][x] = best; changed += 1; }
      }
    }
    current = next;
  }

  return { grid: current, changed };
}

// ---------------------------------------------------------------------------
// 七、总入口
// ---------------------------------------------------------------------------

/** settings.size.height === 0 时按原图比例算高（面板的「留空保持比例」）。 */
export function resolveTargetSize(settings, source) {
  const width = Math.max(1, Math.round(Number(settings?.size?.width) || 0) || 60);
  const rawHeight = Number(settings?.size?.height) || 0;
  const height = rawHeight > 0
    ? Math.max(1, Math.round(rawHeight))
    : Math.max(1, Math.round((width * source.height) / source.width));
  return { width, height };
}

/**
 * settings → 送进 `runGenerationPipeline` 的源图。
 *
 * 调用方拿到 image 后原样传给引擎即可：
 *   const { image } = buildEngineSource({ source, settings, nearest });
 *   runGenerationPipeline({ image, size: {width: image.width, height: image.height}, palette });
 *
 * @param {{source:object, settings:object, nearest?:Function}} args
 * @returns {{image:{data:Uint8ClampedArray,width:number,height:number}, applied:string[]}}
 */
export function buildEngineSource({ source, settings, nearest = null }) {
  const size = resolveTargetSize(settings, source);
  const applied = [];

  // ① resize：必须先做。在源分辨率上抖动再缩小 = 把误差扩散图案直接抹掉，
  //    看起来就是「抖了跟没抖一样」，这是最容易踩的坑。
  let image = resizeSource(source, size.width, size.height, settings?.size?.resample || 'box');
  applied.push('resize');

  // ② adjust：本文件独占，引擎侧 sourceAdjustments 必须留空
  const adjust = settings?.adjust;
  if (adjust && Object.values(adjust).some((v) => v != null && Number(v) !== (v === adjust.gamma ? 1 : 0))) {
    image = applyAdjust(image, adjust);
    applied.push('adjust');
  }

  // ③ dither
  const method = settings?.dither?.method || 'none';
  const kind = ditherKind(method);
  if (kind === 'ordered') {
    image = applyOrderedDither(image, {
      method,
      strength: settings?.dither?.strength ?? 0.6,
      matrix: settings?.dither?.matrix,
    });
    applied.push(`dither:${method}`);
  } else if (kind === 'diffusion') {
    image = applyErrorDiffusion(image, {
      method,
      strength: settings?.dither?.strength ?? 1,
      nearest,
    });
    applied.push(`dither:${method}${nearest ? '' : ':fallback'}`);
  }

  return { image, applied };
}

/**
 * settings → 引擎参数。**不包含 image**（那个由 buildEngineSource 给）。
 *
 * 刻意不映射的两项，以及理由：
 *   · overrides.sourceAdjustments —— 见文件头，会双重调整
 *   · palette.source === 'none'   —— 面板的「不用调色板」在本仓库没有对应语义
 *     （本引擎必须有色卡才能出色号）。调用方应禁用该选项，而不是静默忽略。
 */
export function toPipelineArgs(settings) {
  const size = settings?.size || {};
  return {
    size: {
      width: Math.max(1, Math.round(Number(size.width) || 60)),
      height: Math.max(1, Math.round(Number(size.height) || 0)),
      resample: size.resample || 'box',
    },
    // 面板 0…1 → 引擎 0…255
    alphaThreshold: Math.round(clamp(Number(settings?.alpha?.threshold ?? 0.5), 0, 1) * 255),
    distance: settings?.palette?.distance === 'rgb' ? 'rgb' : 'oklab',
    export: { ...(settings?.export || {}) },
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
