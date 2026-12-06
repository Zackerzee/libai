// Adapted from user-supplied bead-shade-ramp.js; upstream licence claims unverified.
// OKLab reference: https://bottosson.github.io/posts/oklab/
import { paletteIdOf } from './palette-identity.js';


// —— 阈值（与原实现一致，不要随便改，改了整张色板的链都会变）——
const MIN_DL = 0.03;              // 一级深浅的最小明度差
const MAX_DL = 0.3;               // 最大明度差，超过就不是同一色系
const DL_PENALTY_START = 0.1;     // 明度差从 0.1 开始加惩罚
const DL_PENALTY_WEIGHT = 0.2;
const SAT_WEIGHT = 4;             // 饱和度差权重
const SAT_MIN_CHROMA = 0.02;      // 彩度低于此值不惩罚饱和差
const MAX_COST = 0.2;             // 入链成本上限
const FAMILY_TOL = 0.03;          // 贪心结果比最近邻差这么多就换成最近邻
const FAMILY_MIN = 0.04;          // 无最近邻时的兜底成本
const AUTO_FALLBACK_COST = 0.085; // auto 模式的板内色接受阈值
const COMPUTED_DL = 0.1;          // computed 模式每级明度步长
const DARK_FLOOR = 0.06;          // OKLab L 下限
const LIGHT_CEIL = 0.97;          // OKLab L 上限

// —— 色彩空间工具 ——
const srgbToLinear = (v) => {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** sRGB(0-255) → OKLab。OKLab 比 Lab 更均匀，低明度区间的表现尤其好 */
function rgbToOklab(rgb) {
  const r = srgbToLinear(rgb[0]);
  const g = srgbToLinear(rgb[1]);
  const b = srgbToLinear(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab → linear sRGB(0-1) */
function oklabToLinearRgb(lab) {
  const [L, a, b] = lab;
  const l_ = (L + 0.3963377774*a + 0.2158037573*b) ** 3;
  const m_ = (L - 0.1055613458*a - 0.0638541728*b) ** 3;
  const s_ = (L - 0.0894841775*a - 1.2914855480*b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

const linearToSrgb255 = (v) => {
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
};

/** HSL 饱和度（0..1）。原实现用它做饱和度差惩罚 */
function hslSaturation(rgb) {
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return 0;
  return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
}

const AXIS_BLACK = [0, 0, 0];  // OKLab 里的黑
const AXIS_RED = [1, 0, 0];    // OKLab 白点（保留用户提供的端点常量）

/** 点 p 到线段 (a,b) 的距离 */
function distanceToSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const len2 = dx * dx + dy * dy + dz * dz;
  const px = p[0] - a[0];
  const py = p[1] - a[1];
  const pz = p[2] - a[2];
  if (len2 < 1e-12) return Math.hypot(px, py, pz);
  const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / len2));
  return Math.hypot(px - t * dx, py - t * dy, pz - t * dz);
}

/** 颜色特征：OKLab + 彩度 + HSL 饱和度 */
function extractFeature(color) {
  const lab = rgbToOklab(color.rgb);
  return { lab, chroma: Math.hypot(lab[1], lab[2]), sat: hslSaturation(color.rgb) };
}

/**
 * 「家庭距离」：两个颜色是不是同一色系。
 * 原始三维线段距离加饱和度差；不声称完全忽略明度。
 */
function familyDistance(fa, fb) {
  const axisDist = Math.min(
    distanceToSegment(fb.lab, AXIS_BLACK, fa.lab),
    distanceToSegment(fa.lab, fb.lab, AXIS_RED)
  );
  const minChroma = Math.min(fa.chroma, fb.chroma);
  const satTerm = minChroma > SAT_MIN_CHROMA
    ? Math.abs(fa.sat - fb.sat) * minChroma
    : 0;
  return axisDist + SAT_WEIGHT * satTerm;
}

/**
 * light 比 dark 亮，这一对能否构成一级色阶。
 * 返回成本，不满足条件返回 null。
 */
function linkCost(lightFeat, darkFeat) {
  const dl = lightFeat.lab[0] - darkFeat.lab[0];
  if (dl < MIN_DL || dl > MAX_DL) return null;
  return familyDistance(lightFeat, darkFeat)
       + DL_PENALTY_WEIGHT * Math.max(0, dl - DL_PENALTY_START);
}

// —— 索引构建（WeakMap 缓存，同一份色卡数组只算一次）——
const indexCache = new WeakMap();

/**
 * 为整张色卡建「深浅亲缘图」。
 * @param {Array<{id,code,hex,rgb}>} colors
 * @returns {{colors, feats, darker:Int32Array, lighter:Int32Array,
 *            darkerFamily:Float64Array, lighterFamily:Float64Array}}
 *          darker[i]/lighter[i] 是下标，-1 表示没有；*Family[i] 是家庭距离
 */
function buildRampIndex(colors) {
  const cached = indexCache.get(colors);
  if (cached) return cached;

  const n = colors.length;
  const feats = colors.map(extractFeature);

  // 1. 枚举所有合法配对，同时记录每个色的「全板最近邻」作兜底
  const edges = [];
  const nnDarker = new Int32Array(n).fill(-1);
  const nnLighter = new Int32Array(n).fill(-1);
  const bestDarker = new Float64Array(n).fill(Infinity);
  const bestLighter = new Float64Array(n).fill(Infinity);

  for (let light = 0; light < n; light++) {
    for (let dark = 0; dark < n; dark++) {
      if (light === dark) continue;
      const cost = linkCost(feats[light], feats[dark]);
      if (cost === null || cost > MAX_COST) continue;
      edges.push({ cost, light, dark });
      if (cost < bestDarker[light]) { bestDarker[light] = cost; nnDarker[light] = dark; }
      if (cost < bestLighter[dark])  { bestLighter[dark] = cost;  nnLighter[dark] = light; }
    }
  }

  // 2. 成本升序贪心匹配：每个色最多一条 darker 链、一条 lighter 链
  edges.sort((a, b) => a.cost - b.cost || a.light - b.light || a.dark - b.dark);
  const darker = new Int32Array(n).fill(-1);
  const lighter = new Int32Array(n).fill(-1);
  const chosenDarker = new Float64Array(n).fill(Infinity);
  const chosenLighter = new Float64Array(n).fill(Infinity);
  for (const { cost, light, dark } of edges) {
    if (darker[light] !== -1 || lighter[dark] !== -1) continue;
    darker[light] = dark;
    lighter[dark] = light;
    chosenDarker[light] = cost;
    chosenLighter[dark] = cost;
  }

  // 3. 兜底：贪心没配上，或配上的比最近邻差太多 → 用最近邻
  const useFallback = (chosen, best) =>
    Number.isFinite(chosen) ? chosen > best + FAMILY_TOL : best <= FAMILY_MIN;
  for (let i = 0; i < n; i++) {
    if (useFallback(chosenDarker[i], bestDarker[i])) { darker[i] = nnDarker[i]; chosenDarker[i] = bestDarker[i]; }
    if (useFallback(chosenLighter[i], bestLighter[i])) { lighter[i] = nnLighter[i]; chosenLighter[i] = bestLighter[i]; }
  }

  // 4. 记录每对的实际家庭距离（auto 模式要靠它判断板内色够不够近）
  const darkerFamily = new Float64Array(n).fill(Infinity);
  const lighterFamily = new Float64Array(n).fill(Infinity);
  for (let i = 0; i < n; i++) {
    if (darker[i] >= 0) darkerFamily[i] = familyDistance(feats[i], feats[darker[i]]);
    if (lighter[i] >= 0) lighterFamily[i] = familyDistance(feats[lighter[i]], feats[i]);
  }

  const index = { colors, feats, darker, lighter, darkerFamily, lighterFamily };
  indexCache.set(colors, index);
  return index;
}

function indexOfColor(index, color) {
  const exact = index.colors.indexOf(color);
  if (exact >= 0) return exact;
  if (!color) return -1;
  const identity = paletteIdOf(color);
  if (identity === null) return -1;
  const matches = index.colors.map((c,i)=>({c,i})).filter(({c}) =>
    paletteIdOf(c) === identity);
  return matches.length === 1 ? matches[0].i : -1;
}

/** 构造一个「色板外」的自定义色对象 */
function makeCustomColor(rgb) {
  const hex = '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  return { id: hex, brand: 'Custom', code: hex, name: hex, hex, rgb, available: true };
}

/**
 * computed 模式：直接算一级深浅，不校验是否在色板内。
 * darker  = 等比例缩放到 L − 0.1（保持色相，向黑靠）
 * lighter = 二分求一个向白插值的系数，使 L ≥ L + 0.1
 */
function computedShade(color, direction, dl = COMPUTED_DL) {
  const lab = rgbToOklab(color.rgb);
  const L = lab[0];
  if (direction === 'darker') {
    if (L <= DARK_FLOOR) return null;
    const k = Math.max(0, (L - dl) / L);
    return makeCustomColor(
      oklabToLinearRgb([L * k, lab[1] * k, lab[2] * k]).map(linearToSrgb255)
    );
  }
  if (L >= LIGHT_CEIL) return null;
  const target = Math.min(1, L + dl);
  const lin = color.rgb.map(srgbToLinear);
  const scale = Math.min((target / L) ** 3, 1 / Math.max(...lin, 1e-6));
  const scaled = lin.map((v) => v * scale).map(linearToSrgb255);
  if (rgbToOklab(scaled)[0] >= target - 0.03) return makeCustomColor(scaled);
  // 等比缩放压不住明度（通道要爆了）→ 改成向白插值，二分 24 次
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const p = lin.map((v) => v + mid * (1 - v)).map(linearToSrgb255);
    if (rgbToOklab(p)[0] < target) lo = mid;
    else hi = mid;
  }
  return makeCustomColor(lin.map((v) => v + (lo + hi) / 2 * (1 - v)).map(linearToSrgb255));
}

/**
 * 取一级深浅。
 * @param {ReturnType<buildRampIndex>} index
 * @param color 当前色（可以是色板外的）
 * @param {'darker'|'lighter'} direction
 * @param {'palette'|'computed'|'auto'} mode
 * @returns 色对象，或 null（已到头）
 */
function shadeStep(index, color, direction, mode = 'palette') {
  if (mode === 'computed') return computedShade(color, direction);

  const i = indexOfColor(index, color);
  const next = i === -1 ? -1 : (direction === 'darker' ? index.darker : index.lighter)[i];
  const paletteColor = next >= 0 ? index.colors[next] : null;
  if (mode === 'palette') return paletteColor;

  const family = i === -1 ? Infinity
    : (direction === 'darker' ? index.darkerFamily : index.lighterFamily)[i];
  if (paletteColor && family <= AUTO_FALLBACK_COST) return paletteColor;
  return computedShade(color, direction) || paletteColor;
}

/**
 * 取连续 n 级深浅（默认 2 级，就是 UI 上左右各两块）。
 * @returns {{darker: Array, lighter: Array}}
 *          darker[0] = 深一级，darker[1] = 深两级
 *          lighter[0] = 浅一级，lighter[1] = 浅两级
 */
function shadeRamp(index, color, n = 2, mode = 'palette') {
  const walk = (direction) => {
    const out = [];
    const seen = new Set([color]);
    let current = color;
    while (out.length < n && current) {
      current = shadeStep(index, current, direction, mode);
      if (!current || seen.has(current)) break;
      seen.add(current);
      out.push(current);
    }
    return out;
  };
  return { darker: walk('darker'), lighter: walk('lighter') };
}

/**
 * UI 用的排列顺序：从左到右。
 * 注意 darker 数组是 [深一级, 深两级]，视觉上要反过来放，
 * 否则「更深的」会贴在当前色旁边，阶梯看着是反的。
 */
function shadeRampForDisplay(index, color, n = 2, mode = 'palette') {
  const i = indexOfColor(index, color);
  if (mode === 'palette' && i < 0) return Array(2*n+1).fill(null);
  const current = i >= 0 ? index.colors[i] : color;
  const r = shadeRamp(index, current, n, mode);
  const row = Array(2*n+1).fill(null);
  row[n] = current;
  for (let k=0;k<n;k++) {
    row[n-k-1] = r.darker[k] || null;
    row[n+k+1] = r.lighter[k] || null;
  }
  return row;
}

export { rgbToOklab, oklabToLinearRgb, hslSaturation, buildRampIndex, shadeStep, shadeRamp, shadeRampForDisplay, computedShade };
export const THRESHOLDS = Object.freeze({ MIN_DL, MAX_DL, MAX_COST, AUTO_FALLBACK_COST, COMPUTED_DL, DARK_FLOOR, LIGHT_CEIL });

