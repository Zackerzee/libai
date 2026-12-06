/**
 * 文字渐变预设（2026-10-19）。
 *
 * 用户原话：「我的文字渐变色应该有默认的 最好 搭配好的几套家变色直接可以选择最好」。
 *
 * 关键约束：文字渐变的每个色点都必须落在**当前真实色卡**里（paletteId 身份，
 * 与栅格化 / 锁定导出同一套），所以预设**不能写死 hex** —— 只能按「与文字色的
 * 明暗 / 色相关系」从当前色卡里挑。换品牌、换色卡都自动成立。
 *
 * 关系统一复用 services/color-recommendations.mjs 的 buildColorRecommendationGroups：
 * 与画布换色弹层「暗一级 / 亮一级 / 对比色」同一把尺子，不另造算法。
 * 该函数每次调用都会重建整张色卡的 Lab 度量缓存，而 renderTextPanel 跟着 paint
 * 每帧都可能跑 —— 这里按 (色卡指纹 + 基色) 做一格记忆化，命中后只付一次 join。
 */
import { buildColorRecommendationGroups } from './color-recommendations.mjs';
import { paletteIdOf } from './palette-identity.js';

export const TEXT_GRADIENT_MAX_STOPS = 4;

const colorHex = (color) => color?.hex || (color?.rgb ? `#${color.rgb.map((value) => value.toString(16).padStart(2, '0')).join('')}` : '');

const stopOf = (color) => ({ paletteId: paletteIdOf(color), code: color.code, hex: colorHex(color) });

let recommendationKey = '';
let recommendationGroups = null;
const recommendationsFor = (colors, baseId) => {
  const key = `${baseId}|${colors.map(paletteIdOf).join(',')}`;
  if (key !== recommendationKey) {
    recommendationKey = key;
    recommendationGroups = buildColorRecommendationGroups(colors, baseId);
  }
  return recommendationGroups;
};

export function buildTextGradientPresets({ layer = null, palette = [] } = {}) {
  const colors = Array.isArray(palette) ? palette.filter((color) => color?.code && color?.rgb) : [];
  if (colors.length < 2) return [];
  // 基色 = 当前文字色；图层还没选色时取色卡第一色（新图层默认态）。
  const base = (layer?.paletteId || layer?.color)
    ? colors.find((item) => (layer.paletteId ? paletteIdOf(item) === layer.paletteId : item.code === layer.color)) || null
    : colors[0];
  if (!base) return [];
  const baseId = paletteIdOf(base);
  const groups = recommendationsFor(colors, baseId);
  const byLabel = (label) => groups.find((group) => group.label === label)?.colors || [];
  const levels = byLabel('暗一级 / 亮一级');
  const darker = levels.find((entry) => entry.recommendationLabel === '暗一级') || null;
  const lighter = levels.find((entry) => entry.recommendationLabel === '亮一级') || null;
  const contrast = byLabel('对比色')[0] || null;
  const baseStop = stopOf(base);
  const fallback = colors.find((item) => paletteIdOf(item) !== baseId) || null;
  const presets = [];
  {
    // 同色系：本色 → 暗一级（横向）。纯灰色卡 / 双色卡退化成「本色 → 另一个色」。
    const end = darker || lighter || fallback;
    if (end) presets.push({ id: 'shade', label: '同色系', direction: 'horizontal', stops: [baseStop, stopOf(end)] });
  }
  {
    // 上明下暗：亮一级 → 本色 → 暗一级（纵向三段）；缺一段退化成两段。
    const stops = [lighter, base, darker].filter(Boolean);
    if (stops.length >= 2) presets.push({ id: 'lift', label: '上明下暗', direction: 'vertical', stops: stops.map(stopOf) });
  }
  if (contrast) {
    presets.push({ id: 'contrast', label: '对比撞色', direction: 'diagonal', stops: [baseStop, stopOf(contrast)] });
  }
  return presets.map((preset) => ({ ...preset, stops: preset.stops.slice(0, TEXT_GRADIENT_MAX_STOPS) }));
}

/** 切到渐变模式时的默认渐变：第一套预设（同色系），不再是无意义的前两色。 */
export function defaultTextGradient({ layer = null, palette = [] } = {}) {
  const presets = buildTextGradientPresets({ layer, palette });
  if (presets.length) return { stops: presets[0].stops, direction: presets[0].direction };
  // 色卡不足两色：维持旧行为（前两色），调用方已有守卫。
  const colors = Array.isArray(palette) ? palette : [];
  return { stops: colors.slice(0, 2).map(stopOf), direction: 'horizontal' };
}
