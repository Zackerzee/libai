import { paletteIdOf } from './palette-identity.js';
import { gradientProgress, gradientDegrees } from './bead-gradient.mjs';
import {isCompactGrid,cloneCompactGrid} from './compact-grid.mjs';
/**
 * 文字素材图层 —— 把一段文字栅格化成「哪些豆格该上色」。
 *
 * 设计要点（决定了整个功能的正确性）：
 *
 *  1. **预览与合并共用同一个栅格化函数**。文字图层在画布上显示的那批格子，
 *     和「向下合并」真正写进图纸的格子，必须来自同一次计算。否则就会出现
 *     「看着在中间、合下去偏了半格」这类只能靠肉眼发现的错位。
 *     所以这里只有 rasterizeText 一个出口，渲染器和合并按钮都调它。
 *
 *  2. **在「1 格 = 1 像素」的离屏画布上栅格化**。豆格天然就是像素格：
 *     把图纸宽高当作画布宽高，文字画上去后按 alpha 通道取「有墨」的格子，
 *     就得到了精确的落豆位置。不需要任何坐标换算，也就没有换算误差。
 *
 *  3. **坐标用格（可含小数）而不是像素**。拖动时中心点连续移动，取整交给
 *     栅格化那一步，手感才顺。
 *
 *  4. 只依赖 DOM 的 canvas，不依赖页面结构，可单独测（可用 options.canvas 注入）。
 */

/**
 * 字体表。Fusion Pixel 与 Ark Pixel 使用本站字体资源，其余使用系统字体栈。
 * 不把字体请求发送到第三方 CDN。
 * 非 macOS 平台上这些中文字体名会落空，浏览器按栈顺序回退到后面的通用族，仍能正常显示。
 */
import * as pixelBundle from "../vendor/creative-tools/bead-text-tool.js";
const pixelText = globalThis.BeadText || pixelBundle.default?.BeadText;

export function textLayerValidationMessage(layer) {
  const font = pixelText?.getBitmapFont?.(layer?.font);
  if (!font || layer?.rasterGrid) return '';
  const missing = pixelText.findUnsupportedChars(font, String(layer.text || ''));
  return missing.length ? `此点阵字体缺少：${missing.join(' ')}。中文请选择缝合像素、方舟像素、系统字体或导入本地字体。` : '';
}

export const TEXT_FONTS = [
  { id: "system", label: "系统默认", stack: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif' },
  { id: "pixel", label: "缝合像素 Fusion Pixel", family: "Fusion Pixel 12px Monospaced Simplified Chinese", stack: '"Fusion Pixel 12px Monospaced Simplified Chinese", ui-monospace, Menlo, monospace' },
  { id: "ark-pixel", label: "方舟像素 Ark Pixel", family: "Ark Pixel 12px Monospaced zh_hans", stack: '"Ark Pixel 12px Monospaced zh_hans", "Fusion Pixel 12px Monospaced Simplified Chinese", ui-monospace, monospace' },
  { id: "cute", label: "可爱卡通", stack: '"Yuanti SC", "Hiragino Maru Gothic ProN", "PingFang SC", system-ui, sans-serif' },
  { id: "bold", label: "硬朗粗体", stack: '"PingFang SC Semibold", "Microsoft YaHei", system-ui, sans-serif', weight: 800 },
  { id: "serif", label: "优雅衬线", stack: '"Songti SC", "SimSun", "Times New Roman", serif' },
  { id: "brush", label: "毛笔书法", stack: '"Kaiti SC", STKaiti, KaiTi, cursive' },
  { id: "hand", label: "浪漫手写", stack: '"Xingkai SC", STXingkai, "Yuanti SC", cursive' },
];

// The slider remains bounded for convenient scrubbing; the adjacent numeric field
// supports larger values when the artwork needs oversized lettering.
export const TEXT_SCALE_RANGE = { min: 10, max: 500, step: 5, inputMax: 2000 };
export const TEXT_ROTATION_RANGE = { min: -180, max: 180, step: 1 };
// 短边占比决定默认字号：同一段文字在 52 格和 500 格的图纸上观感一致。
const BASE_SIZE_RATIO = 0.18;
const LINE_HEIGHT_RATIO = 1.18;
// alpha ≥ 128 才算「有墨」，避免抗锯齿边缘把相邻格子也点亮成一圈毛边。
const INK_ALPHA = 128;

export function fontFor(id) {
  return TEXT_FONTS.find((font) => font.id === id) || TEXT_FONTS[0];
}

let seq = 0;
export function createTextLayer(overrides = {}) {
  seq += 1;
  return {
    id: `text-${Date.now().toString(36)}-${seq}`,
    text: "新文字素材",
    font: "pixel",
    fontFamily: "",
    fontData: "",
    locked: false,
    color: "",
    paletteId: "",
    bold: false,
    italic: false,
    scale: 100,
    spacing: 0,
    spacingMode: "standard", cellHeight: 0, outlineWidth: 0, outlineHex: "#fff1a8", outlinePaletteId: "",
    writingMode: "horizontal",
    lineHeight: 1.18,
    colorMode: "solid",
    gradientStops: [],
    gradientDirection: "horizontal",
    rotation: 0,
    textHex: "",
    shadowEnabled: false,
    shadowHex: "#f8c2c9",
    shadowStrength: 1,
    backplateEnabled: false,
    backplateHex: "#ffffff",
    backplateOpacity: 100,
    borderStyle: "none",
    borderWidth: 1,
    borderHex: "#d74723",
    borderOpacity: 100,
    glowEnabled: false,
    glowHex: "#111111",
    glowStrength: 1,
    x: 0,
    y: 0,
    ...overrides,
  };
}

/** 默认字号（格）：跟着图纸短边走，保证「换尺寸后文字大小观感不变」。 */
export function baseFontSize(gridWidth, gridHeight) {
  const short = Math.min(Number(gridWidth) || 0, Number(gridHeight) || 0);
  if (!short) return 8;
  return Math.max(4, Math.round(short * BASE_SIZE_RATIO));
}

/** 组装 canvas 的 font 简写。加粗是「比字体本身更粗」，不是无脑 700。 */
export function fontCss(layer, sizePx) {
  const font = fontFor(layer?.font);
  const customFamily = String(layer?.fontFamily || "").trim();
  ensureUploadedFont(layer);
  const stack = customFamily ? `${JSON.stringify(customFamily)}, ${font.stack}` : font.stack;
  const base = font.weight || 400;
  const weight = layer?.bold ? Math.max(700, base) : base;
  return `${layer?.italic ? "italic " : ""}${weight} ${sizePx}px ${stack}`;
}

const registeredFontData = new Map();
const fontRequests = new WeakMap();
const readyFonts = new Set();
const fontDataVersions = new Map();
let nextFontDataVersion = 0;
export function clearTextRasterCache() { cache.clear(); }

function fontDataVersion(layer) {
  const data = String(layer?.fontData || '');
  if (!data) return '';
  const family = String(layer?.fontFamily || layer?.font || '');
  const previous = fontDataVersions.get(family);
  if (previous?.data === data) return previous.version;
  if (!fontDataVersions.has(family) && fontDataVersions.size >= 8)
    fontDataVersions.delete(fontDataVersions.keys().next().value);
  const version = ++nextFontDataVersion;
  // Keep one source string reference per active font, never join a megabyte
  // base64 payload into every text/style cache key.
  fontDataVersions.set(family, { data, version });
  return version;
}

function fontRequestKey(layer) {
  return [layer?.font, layer?.fontFamily, fontDataVersion(layer), layer?.bold, layer?.italic, String(layer?.text || '')].join('\u0001');
}

/** Wait before a destructive raster commit: a fallback font is not a successful
 * load of an installed pixel font. Actual text selects all required CJK subsets. */
export async function ensureTextFontReady(layer, { fontSet = globalThis.document?.fonts, timeoutMs = 15000 } = {}) {
  if (layer?.rasterGrid || pixelText?.getBitmapFont?.(layer?.font) || !String(layer?.text || '').trim()) return true;
  const font = fontFor(layer?.font), custom = String(layer?.fontFamily || '').trim();
  if (!font.family && !custom) return true;
  if (custom && !layer?.fontData) return true; // Installed OS font, not a web face.
  if (!fontSet?.load) return true; // Server-side raster tests have no FontFaceSet.
  const key = fontRequestKey(layer);
  if (fontSet === globalThis.document?.fonts && readyFonts.has(key)) return true;
  if (!fontRequests.has(fontSet)) fontRequests.set(fontSet, new Map());
  const requests = fontRequests.get(fontSet);
  if (requests.has(key)) return requests.get(key);
  ensureUploadedFont(layer);
  const family = custom || font.family;
  const css = `${layer?.italic ? 'italic ' : ''}${layer?.bold ? 700 : 400} 16px ${JSON.stringify(family)}`;
  const text = String(layer.text || '');
  let timer;
  const promise = Promise.race([
    Promise.resolve().then(() => fontSet.load(css, text)),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('字体加载超时，请重试后再锁定文字')), timeoutMs); }),
  ]).then(faces => {
    const normal = value => String(value || '').replace(/^['"]|['"]$/g, '').trim();
    if (!faces?.some(face => normal(face.family) === family))
      throw new Error('像素字体尚未加载，未将替代字体写入豆格');
    if (fontSet === globalThis.document?.fonts) {
      if (readyFonts.size >= CACHE_LIMIT) readyFonts.clear();
      readyFonts.add(key);
    }
    clearTextRasterCache();
    if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined')
      window.dispatchEvent(new CustomEvent('libms:text-font-loaded', { detail: { family: custom || font.family } }));
    return true;
  }).finally(() => { clearTimeout(timer); requests.delete(key); });
  requests.set(key, promise);
  return promise;
}

function ensureUploadedFont(layer) {
  const family = String(layer?.fontFamily || "").trim(), data = String(layer?.fontData || "");
  if (!family || !data || typeof FontFace === "undefined" || !globalThis.document?.fonts || registeredFontData.get(family) === data) return;
  registeredFontData.set(family, data);
  try {
    const face = new FontFace(family, `url(${JSON.stringify(data)})`);
    document.fonts.add(face);
    face.load().then(() => {
      cache.clear();
      if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined')
        window.dispatchEvent(new CustomEvent("libms:text-font-loaded", { detail: { family } }));
    }).catch(() => { if (registeredFontData.get(family) === data) registeredFontData.delete(family); });
  } catch { if (registeredFontData.get(family) === data) registeredFontData.delete(family); }
}

let scratch = null;
function scratchCanvas(width, height) {
  if (!scratch) scratch = document.createElement("canvas");
  if (scratch.width !== width || scratch.height !== height) { scratch.width = width; scratch.height = height; }
  return scratch;
}

// Keep a skyline of occupied cells on each scan line, including earlier
// glyphs that extend past their neighbour. Explicit spaces reserve a gap.
function packGlyphs(glyphs, vertical, spacing, spaceWidth) {
  const edge = new Map();
  let end = 0, minimum = 0;
  const positions = glyphs.map(cells => {
    if (!cells.length) {
      minimum = Math.max(minimum, end) + spaceWidth;
      return minimum;
    }
    const left = new Map();
    let start = Infinity;
    for (const {x,y} of cells) {
      const axis = vertical ? y : x, row = vertical ? x : y;
      start = Math.min(start, axis);
      left.set(row, Math.min(left.get(row) ?? Infinity, axis));
    }
    let shift = Math.max(minimum, end - spaceWidth) - start;
    for (const [row, first] of left) {
      if (edge.has(row)) shift = Math.max(shift, edge.get(row) + 1 + Math.max(0, spacing + 1) - first);
    }
    for (const {x,y} of cells) {
      const axis = (vertical ? y : x) + shift, row = vertical ? x : y;
      edge.set(row, Math.max(edge.get(row) ?? -Infinity, axis));
      end = Math.max(end, axis + 1);
    }
    minimum = start + shift + 1;
    return shift;
  });
  return {positions, length: Math.max(end, minimum)};
}

function glyphReader(layer, size) {
  const canvas = document.createElement("canvas");
  const center = size + 2;
  canvas.width = canvas.height = center * 2;
  const ctx = canvas.getContext("2d", {willReadFrequently:true});
  ctx.font = fontCss(layer,size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const glyphs = new Map();
  return char => {
    if (glyphs.has(char)) return glyphs.get(char);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillText(char,center,center);
    const {data} = ctx.getImageData(0,0,canvas.width,canvas.height);
    const cells = [];
    for (let i=0; i<data.length; i+=4) {
      if (data[i+3] >= INK_ALPHA) cells.push({x:(i/4)%canvas.width-center,y:Math.floor(i/4/canvas.width)-center});
    }
    glyphs.set(char,cells);
    return cells;
  };
}

/**
 * 把文字栅格化成豆格列表。
 *
 * @param {object} layer 文字图层（text / font / bold / italic / scale / rotation / x / y）
 * @param {number} gridWidth  图纸宽（格）
 * @param {number} gridHeight 图纸高（格）
 * @param {{canvas?: HTMLCanvasElement, measure?: boolean}} options
 *   canvas  注入离屏画布（测试用）；默认复用模块内的一块 scratch canvas
 *   measure 额外返回文字自身的未旋转尺寸（用于画选中框）
 * @returns {{cells: Array<{x:number,y:number}>, width:number, height:number}}
 */
export function rasterizeText(layer, gridWidth, gridHeight, options = {}) {
  const width = Math.max(1, Math.round(Number(gridWidth) || 0));
  const height = Math.max(1, Math.round(Number(gridHeight) || 0));
  const empty = { cells: [], width: 0, height: 0 };
  const text = String(layer?.text ?? "");
  if (Array.isArray(layer?.rasterGrid)) return rasterizeImportedGrid(layer, width, height);
  if (!text.trim()) return empty;
  const bitmap = pixelText?.getBitmapFont?.(layer.font);
  if (bitmap) return rasterizeBitmap(layer, bitmap, width, height);
  const canvas = options.canvas || scratchCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return empty;

  const size = Math.max(3, Math.round(Number(layer.cellHeight) || baseFontSize(width, height) * (Number(layer.scale) || 100) / 100));
  const lineHeight = Math.max(size, Math.round(size * (Number(layer.lineHeight) || LINE_HEIGHT_RATIO)));
  const lines = text.split("\n");

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  // x / y 是文字**中心**在格坐标下的位置。绕中心旋转，所以拖到哪转到哪都自洽。
  ctx.translate(Number(layer.x) || 0, Number(layer.y) || 0);
  if (Number(layer.rotation)) ctx.rotate((Number(layer.rotation) || 0) * Math.PI / 180);
  ctx.font = fontCss(layer, size);
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${Number(layer.spacing) || 0}px`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#000000";
  const readGlyph = layer.spacingMode === "tight" && size <= 512 ? glyphReader(layer,size) : null;
  if (readGlyph && "letterSpacing" in ctx) ctx.letterSpacing = "0px";
  let widest = 0;
  lines.forEach((line, index) => {
    const offset = (index - (lines.length - 1) / 2) * lineHeight;
    const chars = [...line], spacing = Number(layer.spacing) || 0;
    if (readGlyph) {
      const vertical = layer.writingMode === "vertical";
      const packed = packGlyphs(chars.map(readGlyph),vertical,spacing,Math.ceil(size/3));
      chars.forEach((char,i) => {
        const pos = packed.positions[i] - Math.round(packed.length/2);
        ctx.fillText(char,vertical ? -offset : pos,vertical ? pos : offset);
      });
      widest = Math.max(widest,packed.length);
    } else if (layer.writingMode === "vertical") {
      chars.forEach((char, row) => ctx.fillText(char, -offset, (row - (chars.length - 1) / 2) * (size + spacing)));
      widest = Math.max(widest, chars.length * (size + spacing));
    } else if (spacing && !("letterSpacing" in ctx)) {
      const advances = chars.map(char => ctx.measureText(char).width);
      const total = advances.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * spacing;
      let left = -total / 2;
      chars.forEach((char, i) => { ctx.fillText(char, left + advances[i] / 2, offset); left += advances[i] + spacing; });
      widest = Math.max(widest, total);
    } else {
      ctx.fillText(line, 0, offset);
      widest = Math.max(widest, ctx.measureText(line).width);
    }
  });
  ctx.restore();

  const { data } = ctx.getImageData(0, 0, width, height);
  const cells = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] >= INK_ALPHA) cells.push({ x, y });
    }
  }
  return decorateTextCells(layer, cells, width, height, layer.writingMode === "vertical" ? lines.length * lineHeight : widest, layer.writingMode === "vertical" ? widest : lines.length * lineHeight);
}

function decorateTextCells(layer, textCells, width, height, measuredWidth, measuredHeight) {
  const layers = [];
  const box = cellsBox(textCells);
  const addLayer = (role, color, opacity, layerCells) => {
    if (layerCells.length) layers.push({ role, color, opacity: Math.max(0, Math.min(100, Number(opacity) || 0)) / 100, cells: layerCells });
  };
  if (layer.backplateEnabled && box) {
    const plate = [];
    for (let y = Math.max(0, box.y0 - 1); y <= Math.min(height - 1, box.y1 + 1); y++)
      for (let x = Math.max(0, box.x0 - 1); x <= Math.min(width - 1, box.x1 + 1); x++) plate.push({ x, y });
    addLayer("backplate", layer.backplateHex, layer.backplateOpacity, plate);
  }
  if (layer.glowEnabled && box) {
    const glow = [];
    const radius = Math.max(1, Math.min(4, Math.round(Number(layer.glowStrength) || 1)));
    const occupied = new Set(textCells.map(({ x, y }) => `${x},${y}`));
    for (const { x, y } of textCells) for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height && !occupied.has(key)) { occupied.add(key); glow.push({ x: nx, y: ny }); }
    }
    addLayer("glow", layer.glowHex, Math.max(15, 75 - radius * 10), glow);
  }
  if (layer.shadowEnabled) {
    const offset = Math.max(1, Math.min(4, Math.round(Number(layer.shadowStrength) || 1)));
    addLayer("shadow", layer.shadowHex, 80, textCells.map(({ x, y }) => ({ x: x + offset, y: y + offset })).filter(({ x, y }) => x < width && y < height));
  }
  if (layer.borderStyle !== "none" && box) {
    const border = [];
    const pad = layer.backplateEnabled ? 1 : 0;
    const x0 = Math.max(0, box.x0 - pad), x1 = Math.min(width - 1, box.x1 + pad), y0 = Math.max(0, box.y0 - pad), y1 = Math.min(height - 1, box.y1 + pad);
    const thickness = Math.max(1, Math.min(4, Math.round(Number(layer.borderWidth) || 1)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const edge = x - x0 < thickness || x1 - x < thickness || y - y0 < thickness || y1 - y < thickness;
      const dashedOut = layer.borderStyle !== "dashed" || (x + y) % 2 === 0;
      if (edge && dashedOut) border.push({ x, y });
    }
    addLayer("border", layer.borderHex, layer.borderOpacity, border);
  }
  const radius = Math.min(4, Math.max(0, Math.round(Number(layer.outlineWidth) || 0)));
  const outer = radius ? Math.min(4, Math.max(0, Math.round(Number(layer.outerWidth) || 0))) : 0;
  if (radius) {
    const occupied = new Set(textCells.map(({x,y}) => y*width+x));
    function expand(seed, radius) {
    const outline = [];
    for (const cell of seed) {
      for (let y=Math.max(0,cell.y-radius); y<=Math.min(height-1,cell.y+radius); y++) {
        for (let x=Math.max(0,cell.x-radius); x<=Math.min(width-1,cell.x+radius); x++) {
          const key = y*width+x;
          if (occupied.has(key)) continue;
          occupied.add(key);
          outline.push({x,y});
        }
      }
    }
    return outline;
    }
    const outline = expand(textCells,radius);
    if (outer) addLayer("outer",layer.outerHex || "#473565",100,expand(outline,outer));
    addLayer("outline",layer.outlineHex || "#fff1a8",100,outline);
  }
  layers.push(...textPaintGroups(layer, textCells));
  const merged = new Map();
  for (const paintLayer of layers) for (const cell of paintLayer.cells) merged.set(`${cell.x},${cell.y}`, cell);
  return { cells: [...merged.values()], paintLayers: layers, width: measuredWidth, height: measuredHeight };
}

function textPaintGroups(layer, cells) {
  const ramp = Array.isArray(layer.gradientRamp) ? layer.gradientRamp.filter(stop => parseHex(stop?.hex)) : [];
  const stops = ramp.length >= 2 ? ramp : Array.isArray(layer.gradientStops) ? layer.gradientStops.filter(stop => parseHex(stop?.hex)) : [];
  if (layer.colorMode !== "gradient" || stops.length < 2 || !cells.length) return [{ role: "text", color: layer.textHex || "", paletteId: layer.paletteId, code: layer.color, opacity: 1, cells }];
  // Work in unrotated text coordinates: rotating a layer rotates its gradient too.
  const angle = -(Number(layer.rotation) || 0) * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const degrees = (gradientDegrees(layer) % 360 + 360) % 360;
  const radians = degrees * Math.PI / 180;
  const dx = Math.cos(radians), dy = Math.sin(radians);
  const projection = cells.map(cell => {
    const x = cell.x * cos - cell.y * sin, y = cell.x * sin + cell.y * cos;
    // Preserve exact boundary ties for the original three directions.
    if (degrees === 0) return x;
    if (degrees === 90) return y;
    if (degrees === 45) return x + y;
    if (degrees === 180) return -x;
    if (degrees === 270) return -y;
    return x * dx + y * dy;
  });
  const min = projection.reduce((a, b) => Math.min(a, b), Infinity), span = projection.reduce((a, b) => Math.max(a, b), -Infinity) - min || 1;
  const groups = stops.map(stop => ({ role: "text", color: stop.hex, paletteId: stop.paletteId, code: stop.code, opacity: 1, cells: [] }));
  cells.forEach((cell, i) => groups[Math.min(stops.length - 1, Math.round(gradientProgress((projection[i] - min) / span, layer.gradientEase) * (stops.length - 1)))].cells.push(cell));
  return groups.filter(group => group.cells.length);
}

function transformLocalCells(cells, layer, width, height, localWidth, localHeight, scale = 1) {
  const angle = (Number(layer.rotation) || 0) * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
  if (!cells.length || !localWidth || !localHeight || !Number.isFinite(scale) || scale <= 0) return [];
  const cx = Number(layer.x) || 0, cy = Number(layer.y) || 0;
  const halfWidth = Math.abs(localWidth * scale * cos) / 2 + Math.abs(localHeight * scale * sin) / 2;
  const halfHeight = Math.abs(localWidth * scale * sin) / 2 + Math.abs(localHeight * scale * cos) / 2;
  const x0 = Math.max(0, Math.floor(cx - halfWidth)), x1 = Math.min(width - 1, Math.ceil(cx + halfWidth));
  const y0 = Math.max(0, Math.floor(cy - halfHeight)), y1 = Math.min(height - 1, Math.ceil(cy + halfHeight));
  if (x0 > x1 || y0 > y1) return [];
  const source = new Map(cells.map(cell => [cell.y * localWidth + cell.x, cell]));
  const output = [];
  // Inverse nearest-neighbour sampling visits each visible destination cell once,
  // independent of enlargement; a large offscreen layer cannot expand into millions of samples.
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + .5 - cx, dy = y + .5 - cy;
    const sx = Math.floor((dx * cos + dy * sin) / scale + localWidth / 2);
    const sy = Math.floor((-dx * sin + dy * cos) / scale + localHeight / 2);
    if (sx < 0 || sy < 0 || sx >= localWidth || sy >= localHeight) continue;
    const cell = source.get(sy * localWidth + sx);
    if (cell) output.push({ ...cell, x, y });
  }
  return output;
}

function rasterizeImportedGrid(layer, width, height) {
  const grid = layer.rasterGrid, h = grid.length, w = grid[0]?.length || 0;
  const source = [];
  grid.forEach((row, y) => row.forEach((color, x) => { if (color) source.push({ x, y, sourceColor: color }); }));
  const scale = Math.max(.1, (Number(layer.scale) || 100) / 100);
  const transformed = transformLocalCells(source, layer, width, height, w, h, scale);
  const groups = new Map();
  for (const { x, y, sourceColor: color } of transformed) {
    const key = color.paletteId || color.code;
    if (!groups.has(key)) groups.set(key, { role: "text", paletteId: color.paletteId, code: color.code, color: color.hex || (color.rgb ? `#${color.rgb.map(n => n.toString(16).padStart(2, "0")).join("")}` : ""), opacity: 1, cells: [] });
    groups.get(key).cells.push({ x, y });
  }
  return { cells: transformed.map(({ x, y }) => ({ x, y })), paintLayers: [...groups.values()], width: w * scale, height: h * scale };
}

function rasterizeBitmap(layer, font, width, height) {
  const lines = String(layer.text).split("\n"), spacing = font.spacing + (Number(layer.spacing) || 0);
  const advance = Math.max(1, font.gw + spacing), lineAdvance = Math.max(font.gh, Math.round(font.gh * (Number(layer.lineHeight) || 1.18)));
  const longest = Math.max(...lines.map(line => [...line].length)), vertical = layer.writingMode === "vertical";
  const scale = Number(layer.cellHeight)>0 ? Number(layer.cellHeight)/font.gh : Math.max(.1, (Number(layer.scale) || 100) / 100);
  const glyphRows = lines.map(line => [...line].map(char => {
    const glyph = font.glyphs[char] || font.glyphs[char.toUpperCase()] || [];
    const cells = [];
    glyph.forEach((row,y) => [...String(row)].forEach((bit,x) => {
      if (bit === "1" || bit === "#") cells.push({x,y});
    }));
    return cells;
  }));
  const packed = layer.spacingMode === "tight"
    ? glyphRows.map(row => packGlyphs(row,vertical,Number(layer.spacing)||0,Math.ceil(font.gw/2)))
    : null;
  const length = packed && Math.max(...packed.map(line => line.length));
  const w = vertical ? (lines.length - 1) * lineAdvance + font.gw : length ?? (Math.max(0, longest - 1) * advance + font.gw);
  const h = vertical ? (length ?? (Math.max(0, longest - 1) * (font.gh + spacing) + font.gh)) : (lines.length - 1) * lineAdvance + font.gh;
  const source = [];
  glyphRows.forEach((row,index) => row.forEach((glyph,col) => {
    const pos = packed ? packed[index].positions[col] + Math.floor((length-packed[index].length)/2)
      : col * (vertical ? font.gh + spacing : advance);
    for (const {x,y} of glyph) source.push({
      x:x+(vertical ? index*lineAdvance : pos),
      y:y+(vertical ? pos : index*lineAdvance)
    });
  }));
  const cells = transformLocalCells(source,layer,width,height,w,h,scale);
  return decorateTextCells(layer, cells, width, height, w * scale, h * scale);
}

/**
 * 带缓存的栅格化。渲染器每帧、面板每次读数都会问一次，
 * 但参数只在拖动/改设置时才变，所以按参数串缓存一次就能省掉绝大部分重复计算。
 */
const cache = new Map();
const CACHE_LIMIT = 48;
export function rasterizeTextCached(layer, gridWidth, gridHeight) {
  if (!layer) return { cells: [], width: 0, height: 0 };
  const needsFont = (layer.fontFamily ? layer.fontData : fontFor(layer.font).family) && !layer.rasterGrid
    && !pixelText?.getBitmapFont?.(layer.font) && globalThis.document?.fonts?.load;
  if (needsFont && !readyFonts.has(fontRequestKey(layer))) {
    ensureTextFontReady(layer).catch(() => {});
    // Preview may temporarily use fallback, but never cache it as final glyphs.
    return rasterizeText(layer, gridWidth, gridHeight);
  }
  const key = [
    layer.outerWidth, layer.outerHex, layer.outerPaletteId, layer.spacingMode, layer.cellHeight, layer.outlineWidth, layer.outlineHex, layer.outlinePaletteId,
    layer.text, layer.font, layer.bold, layer.italic, layer.scale, layer.spacing, layer.rotation,
    layer.gradientAngle, layer.gradientEase, JSON.stringify(layer.gradientRamp),
    layer.writingMode, layer.lineHeight, layer.colorMode, layer.gradientDirection, JSON.stringify(layer.gradientStops), JSON.stringify(layer.rasterGrid), layer.paletteId, layer.color,
    layer.x, layer.y, layer.fontFamily, fontDataVersion(layer), layer.textHex, layer.shadowEnabled, layer.shadowHex, layer.shadowStrength,
    layer.backplateEnabled, layer.backplateHex, layer.backplateOpacity, layer.borderStyle, layer.borderWidth, layer.borderHex, layer.borderOpacity,
    layer.glowEnabled, layer.glowHex, layer.glowStrength, gridWidth, gridHeight,
  ].join("\u0001");
  const hit = cache.get(key);
  if (hit) return hit;
  const value = rasterizeText(layer, gridWidth, gridHeight);
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, value);
  return value;
}

const parseHex = (value) => {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || ""));
  return match ? [0, 2, 4].map((index) => parseInt(match[1].slice(index, index + 2), 16)) : null;
};
function closestPaletteColor(hex, palette, fallbackId) {
  const fallback = palette.find((color) => color.paletteId === fallbackId || color.code === fallbackId);
  const rgb = parseHex(hex);
  if (!rgb) return fallback || null;
  return palette.filter((color) => Array.isArray(color.rgb)).reduce((best, color) => {
    const distance = color.rgb.reduce((sum, value, index) => sum + (value - rgb[index]) ** 2, 0);
    return !best || distance < best.distance ? { color, distance } : best;
  }, null)?.color || fallback || null;
}

/** Add locked text layers to an export-only grid copy; the editor's base grid is untouched. */
export function composeLockedTextGrid(grid, layers = [], palette = [], { rasterize = rasterizeTextCached, strictMissingColors = false } = {}) {
  if (!Array.isArray(grid) || !grid.length) return grid;
  const output = isCompactGrid(grid) ? cloneCompactGrid(grid) : grid.map((row) => row.slice());
  const height = output.length, width = output[0]?.length || 0;
  for (const layer of layers) {
    if (!layer?.locked) continue;
    const { paintLayers, cells } = rasterize(layer, width, height);
    const groups = paintLayers?.length ? paintLayers : [{ role: "text", color: layer.textHex, cells }];
    for (const group of groups) {
      if (group.opacity !== undefined && Number(group.opacity) <= 0) continue;
      const identity = group.paletteId || (group.role === 'text' ? layer.paletteId : layer[`${group.role}PaletteId`]);
      const explicitIdentity = group.paletteId || group.code;
      const exact = explicitIdentity
        ? palette.find(color => group.paletteId ? paletteIdOf(color) === group.paletteId : color.code === group.code)
        : identity && palette.find(color => paletteIdOf(color) === identity);
      // A saved/imported color identity is authoritative: never silently recolor it.
      if (strictMissingColors && (explicitIdentity || identity) && (!exact || exact.available === false))
        throw new Error('文字含有当前色卡之外的色号');
      if (explicitIdentity && !exact) continue;
      const target = exact || (group.role === "text" && !layer.textHex
        ? palette.find((color) => color.paletteId === layer.paletteId || color.code === layer.color)
        : closestPaletteColor(group.color || layer.textHex, palette, layer.paletteId || layer.color));
      if (!target || strictMissingColors && target.available === false) {
        if (strictMissingColors && group.cells?.length) throw new Error('文字含有当前色卡之外的色号');
        continue;
      }
      for (const { x, y } of group.cells) if (x >= 0 && x < width && y >= 0 && y < height) output[y][x] = target;
    }
  }
  return output;
}

/** 一组豆格的外接框；空集合返回 null。 */
export function cellsBox(cells) {
  if (!cells?.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const { x, y } of cells) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** 点是否落在图层上（用于画布上点选/拖动已有图层）。 */
export function layerContainsCell(layer, gridWidth, gridHeight, x, y) {
  const { cells } = rasterizeTextCached(layer, gridWidth, gridHeight);
  return cells.some((cell) => cell.x === x && cell.y === y);
}

/** 图层摘要文案：给图层列表用，和参考稿的 `图层 1: "新文字素材"` 一致。 */
export function layerLabel(layer, index) {
  const text = String(layer?.text ?? "").replace(/\s+/g, " ").trim() || "（空文字）";
  const shown = text.length > 12 ? `${text.slice(0, 12)}…` : text;
  return `图层 ${index + 1}: "${shown}"`;
}
