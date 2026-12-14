/**
 * ui/pattern-import-panel.js
 * 「导入带色号的图纸」面板 —— 从图纸图片识别色号网格，复核后灌入工作台编辑器。
 *
 * 入口：顶栏「新建 / 导入」→「导入现成图纸」（#ws-import-pattern）。
 *
 * 三件事：
 *   1. **自动裁剪**：图纸常带边框、图例、色号统计表。先用 detectGridStep 找网格周期，
 *      再用「相位拟合 + 边界强度最长连续段」定位真正的豆格区，只保留那一段。
 *      判不准就**不裁**（保守失败），交给白底裁边和用户手工校准，绝不把好图裁坏。
 *   2. **识别**：调 vendor/bead-pattern 的 recognizePattern，ring 采样绕开格心色号文字。
 *   3. **复核与灌入**：色号网格画在画布上，待确认格高亮、点格可从候选色改；
 *      确认后用**当前色卡**把色号解析成颜色对象，走 bridge.replaceGridStructure 灌入。
 *
 * 为什么不用交接包自带的 UI 组件：那套组件的样式自成一套（自己的 CSS 变量、
 * 硬编码白底），与本项目的设计令牌与暗色主题冲突，且会把「自动裁剪」做进算法里
 * 而用户看不到裁掉了什么。这里只借它的**算法**，界面按本项目规范自绘。
 */

import {
  recognizePattern,
  detectGridStep,
  preparePalette,
  topCandidates,
} from "../vendor/bead-pattern/bead-pattern-core.js?v=20261016-pattern-import-1";
import { reviewPlan } from '../services/pattern-review.mjs';
import { createOcrService } from '../services/ocr-service.js?v=20261214-pattern-import';
import { createPatternCellOcr } from '../services/pattern-cell-ocr.mjs?v=20261214-pattern-import';

/** 长边上限。再大的图对「格子才二十几像素」的图纸没有收益，只会拖慢采样。 */
const MAX_SIDE = 1600;
/** 待确认格的判定阈值（top1/top2 色差间隔），与交接包默认一致。 */
const MARGIN_THRESHOLD = 3;
/** 画布上每个豆格的最大像素边长。 */
const CELL_PX_MAX = 30;
/** 手动裁剪框的最小边长（raw 像素）。太小没有识别意义。 */
const MIN_CROP = 8;
/**
 * 手柄命中半径（**CSS 像素**）。
 * 必须按屏幕算：raw 恒定会让大图上的手柄抓不住 —— 900px 图 raw 14 ≈ 11 CSS px，
 * 1600px 图只剩 6 CSS px，比看得见的 12px 手柄还小，用户自然觉得「选不中」。
 * raw 半径 = HANDLE_HIT_CSS / 显示比例，见 handleAt。
 */
const HANDLE_HIT_CSS = 15;
/** 拖动吸附半径（CSS 像素）：框边进入这个距离就吸到格线 / 图像边缘。 */
const SNAP_CSS = 8;

/* ============================================================================
 * 自动裁剪：去掉边框 / 图例 / 色号统计表，只留真正的豆格区
 *
 * 四步，每步都能单独判失败，失败就**不裁**（保守失败）：
 *   1. detectGridStep 找网格周期 cell（vendor 核心库，自相关 + 倍周期回退）。
 *   2. 梳齿相位找格子边界：格子边界处必有边（网格线 + 相邻格色差）。
 *      把列/行投影的梯度按「每逢 cell 取一个」的梳齿求和，梳齿压在边界上时最大。
 *      **不能用「格内平均跳变」** —— 细网格线被整幅图的另一边长稀释后几乎看不见，
 *      而梳齿只问「这个相位上总的边能量有多少」，对细线同样有效。
 *   3. 逐格判「是不是纸边」：格内均值与众数（纸边色）相差不超过容差即纸边。
 *      **用格内均值而不是列均值** —— 列均值把格外（图外）的白边一起平均进去，
 *      会把豆格色冲淡到跟纸边分不开。纸边色还必须被图像四角实测确认，
 *      否则（把某个高频豆色当成纸边）会把好图裁坏。
 *   4. 在「非纸边」的格子上求**最大矩形**（直方图 + 单调栈）。
 *      边框只有一两格厚、图例/统计表是零散小块，而豆格区是图上最大的成片结构，
 *      最大矩形必然落在它上面。再补一遍内部空洞（与格外不相连的纸边格
 *      其实是豆格区内部的同色豆，例如一整行白豆），避免把图纸劈成两半。
 * ==========================================================================*/

/** 纸边判定容差（亮度 0-255）。 */
const MARGIN_TOL = 8;

/**
 * 轴方向亮度投影。axis 'x' 得到逐列均值（长度 w），'y' 得到逐行均值（长度 h）。
 * 与 detectGridStep 内部用的是同一个信号，所以梳齿相位和周期检测口径一致。
 * 全透明像素按白计 —— JPEG 没有 alpha，但 PNG 图纸的透明区不能当成黑色拉低均值。
 */
function axisMeans(data, w, h, axis) {
  const n = axis === "x" ? w : h;
  const outer = axis === "x" ? h : w;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0, count = 0;
    for (let j = 0; j < outer; j++) {
      const idx = axis === "x" ? (j * w + i) * 4 : (i * w + j) * 4;
      const a = data[idx + 3];
      if (a !== undefined && a < 8) { sum += 255; count++; continue; }
      sum += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      count++;
    }
    out[i] = count ? sum / count : 0;
  }
  return out;
}

/**
 * 梳齿相位：网格线在投影上是「比左右邻居都暗（或都亮）的尖峰」。
 * 把尖峰强度按「每逢 cell 取一个」的梳齿求和，梳齿压在格线上时总和最大。
 *
 * 为什么用尖峰而不是一阶差分：差分落在格线的哪一侧，取决于格线列自身的亮度 ——
 * 格线列通体发黑时边在豆色侧，格线列被图外白边稀释后边在留白侧，两种图能差出一整格。
 * 「比左右都暗」这个判据只在格线列上成立，两种图都指向格线本身。
 * 亮色格线（白线画在彩豆上）靠对称偏离量兜底。
 */
function combPhase(means, cell) {
  const n = means.length;
  if (n < cell * 2) return 0;
  const spike = new Float64Array(n);
  for (let x = 0; x < n; x++) {
    const left = x > 0 ? means[x - 1] : means[Math.min(1, n - 1)];
    const right = x < n - 1 ? means[x + 1] : means[Math.max(0, n - 2)];
    const dark = Math.max(0, left - means[x]) + Math.max(0, right - means[x]);
    spike[x] = Math.max(dark, Math.abs(means[x] - (left + right) / 2));
  }
  let best = 0, bestScore = -1;
  for (let p = 0; p < cell; p++) {
    let score = 0;
    for (let x = p; x < n; x += cell) score += spike[x];
    if (score > bestScore) { bestScore = score; best = p; }
  }
  // A one-pixel stroke centred at x=0 can peak at step-1. On a full
  // integer grid that phase would discard the first entire row/column.
  if (cell >= 5 && n % cell === 0 && (best === cell - 1 || best === 1)) return 0;
  return best;
}

/**
 * 格内均值的众数 —— 几乎总是纸边色。
 * 格内均值是「这一格所有像素的平均」，纸边格全都等于纸边色且数量可观，
 * 而每个豆格因为颜色不同各自唯一，所以众数稳定落在纸边色上。
 */
function modalMean(means) {
  const tally = new Map();
  for (let i = 0; i < means.length; i++) {
    const key = Math.round(means[i]);
    tally.set(key, (tally.get(key) || 0) + 1);
  }
  let best = null, bestCount = 0;
  for (const [key, count] of tally) {
    if (count > bestCount) { bestCount = count; best = key; }
  }
  return best;
}

/**
 * 逐格亮度均值。只统计落在 cell 网格里的完整格。
 * 必须按格算而不是按列算：列均值会把格外（图外）的白边一起平均进去，
 * 把豆格色冲淡到跟纸边分不开，纸边就再也判不出来了。
 * @returns {{cols:number, rows:number, means:Float64Array}|null}
 */
function cellMeans(data, w, h, cell, phaseX, phaseY) {
  const cols = Math.floor((w - phaseX) / cell);
  const rows = Math.floor((h - phaseY) / cell);
  if (cols < 2 || rows < 2) return null;
  const means = new Float64Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const y0 = phaseY + r * cell;
    for (let c = 0; c < cols; c++) {
      const x0 = phaseX + c * cell;
      let sum = 0;
      for (let y = y0; y < y0 + cell; y++) {
        const base = y * w;
        for (let x = x0; x < x0 + cell; x++) {
          const i = (base + x) * 4;
          const a = data[i + 3];
          sum += a < 8 ? 255 : 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
      }
      means[r * cols + c] = sum / (cell * cell);
    }
  }
  return { cols, rows, means };
}

/**
 * 纸边必须真的是一条「带」：投影里要有一段长度 ≥ cell 的连续列/行，均值都落在
 * 纸边色上，而且这段贴在图边（开头在 0、或结尾在 n）。
 *
 * 这一关防的是「众数其实是个豆色」。全幅铺满的图纸里，某个高频豆色的列被格线
 * 切成一条条长度只有 cell-1 的碎片，永远凑不出整带 → 判为没有纸边 → 不启用
 * 颜色判据 → 所有格都算内容 → 最大矩形等于整张格网 → 走「没裁掉东西」出口。
 * 纸边比一格还薄的图同理判为没有纸边，此时只按格网裁掉亚格子的边，也是对的。
 */
function marginBand(means, cell, mode) {
  const n = means.length;
  let start = -1;
  for (let i = 0; i <= n; i++) {
    const ok = i < n && Math.abs(means[i] - mode) <= MARGIN_TOL;
    if (ok && start < 0) start = i;
    if (!ok && start >= 0) {
      if (i - start >= cell && (start === 0 || i === n)) return true;
      start = -1;
    }
  }
  return false;
}

/**
 * 补洞：与格外（格网边界）不相连的纸边格，说明它在豆格区**内部**，
 * 是「颜色恰好等于纸边色的豆」（例如一整行白豆），不是留白。
 * 不补这一刀的后果：图纸被中间的同色行劈成两半，只裁得下一半。
 */
function fillInteriorHoles(mask, cols, rows) {
  const reachable = new Uint8Array(mask.length);
  const stack = [];
  const seed = (c, r) => {
    const i = r * cols + c;
    if (mask[i] || reachable[i]) return;
    reachable[i] = 1;
    stack.push(i);
  };
  for (let c = 0; c < cols; c++) { seed(c, 0); seed(c, rows - 1); }
  for (let r = 0; r < rows; r++) { seed(0, r); seed(cols - 1, r); }
  while (stack.length) {
    const i = stack.pop();
    const c = i % cols;
    const r = (i - c) / cols;
    if (c > 0) seed(c - 1, r);
    if (c + 1 < cols) seed(c + 1, r);
    if (r > 0) seed(c, r - 1);
    if (r + 1 < rows) seed(c, r + 1);
  }
  for (let i = 0; i < mask.length; i++) if (!mask[i] && !reachable[i]) mask[i] = 1;
  return mask;
}

/**
 * 二值矩阵里的最大全 1 矩形（逐行直方图 + 单调栈）。
 * 边框只有一两格厚、图例/统计表是零散小块，而豆格区是图上最大的成片结构，
 * 所以最大矩形必然落在豆格区上 —— 这比「逐轴取最长连续段」更抗图例干扰。
 * @returns {{c0,c1,r0,r1,area}|null} c1/r1 为开区间
 */
function largestRect(mask, cols, rows) {
  const heights = new Int32Array(cols);
  let best = null;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      heights[c] = mask[r * cols + c] ? heights[c] + 1 : 0;
    }
    const stack = [];
    for (let c = 0; c <= cols; c++) {
      const cur = c === cols ? -1 : heights[c];
      while (stack.length && heights[stack[stack.length - 1]] >= cur) {
        const top = stack.pop();
        const h = heights[top];
        const width = stack.length ? c - stack[stack.length - 1] - 1 : c;
        if (h > 0 && width > 0 && (!best || h * width > best.area)) {
          best = {
            area: h * width,
            c0: stack.length ? stack[stack.length - 1] + 1 : 0,
            c1: c,
            r0: r - h + 1,
            r1: r + 1,
          };
        }
      }
      stack.push(c);
    }
  }
  return best;
}

/**
 * 自动裁剪。返回 null 表示「没把握，别裁」—— 宁可保留原图让用户手工校准。
 * @returns {{x0,y0,x1,y1,cell,removed:{left,top,right,bottom},cells:{cols,rows}}|null}
 */
export function cropToGrid(data, w, h, opts = {}) {
  const cell = detectGridStep(data, w, h, opts.detectOpts || {});
  if (!cell || cell < 2) return null;
  const colProj = axisMeans(data, w, h, "x");
  const rowProj = axisMeans(data, w, h, "y");
  const phaseX = combPhase(colProj, cell);
  const phaseY = combPhase(rowProj, cell);
  const aligned = (length, phase) => Math.abs(length - Math.round(length/cell)*cell) <= 1
    && Math.min(phase, cell-phase) <= 1;
  if (cell >= 5 && aligned(w,phaseX) && aligned(h,phaseY)
      && !marginBand(colProj,cell,255) && !marginBand(rowProj,cell,255)) return null;
  const stats = cellMeans(data, w, h, cell, phaseX, phaseY);
  if (!stats) return null;
  const mode = modalMean(stats.means);
  if (mode == null) return null;

  // 投影里凑不出纸边带 → 众数不是纸边色（多半是全幅铺满的图纸），
  // 颜色判据不可信。此时所有格都算内容，最大矩形只会等于整张格网，
  // 由后面的「没裁掉东西」出口拦住。
  const useColor = marginBand(colProj, cell, mode) || marginBand(rowProj, cell, mode);
  const mask = new Uint8Array(stats.cols * stats.rows);
  let any = false;
  for (let i = 0; i < mask.length; i++) {
    const content = !useColor || Math.abs(stats.means[i] - mode) > MARGIN_TOL;
    mask[i] = content ? 1 : 0;
    if (content) any = true;
  }
  if (!any) return null;
  fillInteriorHoles(mask, stats.cols, stats.rows);

  const rect = largestRect(mask, stats.cols, stats.rows);
  if (!rect) return null;
  const x0 = phaseX + rect.c0 * cell;
  const x1 = phaseX + rect.c1 * cell;
  const y0 = phaseY + rect.r0 * cell;
  const y1 = phaseY + rect.r1 * cell;
  if (x1 - x0 < cell * 2 || y1 - y0 < cell * 2) return null;
  // 几乎没有裁掉东西（只剩亚像素边缘）就别动原图。
  if (x0 <= 1 && y0 <= 1 && x1 >= w - 1 && y1 >= h - 1) return null;
  return {
    x0, y0, x1, y1, cell,
    removed: { left: x0, top: y0, right: w - x1, bottom: h - y1 },
    cells: { cols: rect.c1 - rect.c0, rows: rect.r1 - rect.r0 },
  };
}

/* ============================================================================
 * 面板
 * ==========================================================================*/

/**
 * @param {object} deps
 * @param {object} deps.bridge              window.LibmsWorkspaceBridge
 * @param {() => Array} deps.getPaletteColors  当前色卡颜色对象数组
 * @param {(msg: string) => void} deps.notify
 * @param {(msg: string) => Promise<boolean>} deps.askConfirmation
 * @param {() => void} deps.afterImport     灌入成功后的工作台收尾（同步面板、适配视口）
 */
export function createPatternImportPanel({ bridge, getPaletteColors, notify, askConfirmation, afterImport,
  commitImport, getImportIdentity = () => bridge.getWorkbenchDocumentKey?.(), createOcr = createOcrService }) {
  const wrap = document.querySelector(".workspace-wrap");
  if (!wrap) throw new Error("[pattern-import] 找不到 .workspace-wrap，面板无处挂载");

  const dialog = document.createElement("dialog");
  dialog.className = "ws-help-dialog ws-pattern-import";
  dialog.innerHTML = `
    <div class="ws-help-head"><strong>导入带色号的图纸</strong><button type="button" class="ws-help-close" data-pi-close aria-label="关闭">×</button></div>
    <p class="ws-note">上传正面网格图，先核对行列。可批量校验印刷色号，优先检查相近色，冲突由你确认。图片仅在本机处理。</p>
    <div class="ws-pi-toolbar">
      <button type="button" class="ws-button ws-button-primary" data-pi-pick>选择图纸图片</button>
      <label><input type="checkbox" data-pi-autocrop checked>自动裁剪边框与图例</label>
      <button type="button" class="ws-button" data-pi-adjust>手动调整</button>
      <label><input type="checkbox" data-pi-whitebg checked>白底留空</label>
      <span class="ws-pi-spacer"></span>
      <label class="ws-pi-cell">格子像素<input type="number" data-pi-cell min="3" max="200" step="1" disabled></label>
      <button type="button" class="ws-button" data-pi-reset disabled>重新选择</button>
    </div>
    <p class="ws-pi-status" data-pi-status role="status">请选择一张图纸图片。</p>
    <div class="ws-pi-body" data-pi-body hidden>
      <div class="ws-pi-view">
        <div class="ws-pi-canvas-box"><canvas data-pi-canvas></canvas></div>
        <div class="ws-pi-view-switch">
          <button type="button" class="ws-button" data-pi-view="source">原图与网格</button>
          <button type="button" class="ws-button ws-button-primary" data-pi-view="beads">色号图纸</button>
        </div>
      </div>
      <div class="ws-pi-side">
        <div class="ws-pi-editor-actions">
          <button type="button" class="ws-button" data-pi-batch>批量校验色号</button>
          <button type="button" class="ws-button" data-pi-next>下一待确认格</button>
        </div>
        <div class="ws-note" role="status" data-pi-progress></div>
        <button type="button" class="ws-button" data-pi-keep-all hidden>全部保留采样色</button>
        <div class="ws-pi-editor" data-pi-editor hidden></div>
        <div class="ws-pi-usage" data-pi-usage hidden></div>
      </div>
    </div>
    <div class="ws-help-foot">
      <button type="button" class="ws-button" data-pi-close>取消</button>
      <button type="button" class="ws-button ws-button-primary" data-pi-confirm disabled>确认导入</button>
    </div>`;
  wrap.append(dialog);

  const $ = (selector) => dialog.querySelector(selector);
  const els = {
    keepAll: $('[data-pi-keep-all]'),
    batch: $('[data-pi-batch]'), next: $('[data-pi-next]'), progress: $('[data-pi-progress]'),
    pick: $("[data-pi-pick]"), autocrop: $("[data-pi-autocrop]"), adjust: $("[data-pi-adjust]"), whitebg: $("[data-pi-whitebg]"),
    cell: $("[data-pi-cell]"), reset: $("[data-pi-reset]"), status: $("[data-pi-status]"),
    body: $("[data-pi-body]"), canvas: $("[data-pi-canvas]"),
    sourceView: $('[data-pi-view="source"]'), beadsView: $('[data-pi-view="beads"]'),
    editor: $("[data-pi-editor]"), usage: $("[data-pi-usage]"), confirm: $("[data-pi-confirm]"),
  };
  const ctx = els.canvas.getContext("2d");
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.hidden = true;
  dialog.append(fileInput);

  const state = {
    view: "beads",            // 'source' 原图与网格 | 'beads' 色号图纸
    image: null,              // 裁好的预览图（canvas）
    data: null, w: 0, h: 0,   // 识别用的像素（已裁剪）
    raw: null, rawW: 0, rawH: 0,
    crop: null,               // 生效的裁剪框（自动结果或手动框）
    cropMode: false,          // 手动调整态
    manual: null,             // 手动裁剪框（raw 像素坐标 {x0,y0,x1,y1}）
    manualDirty: false,       // 手动框被拖过（退出调整态时要补一次识别）
    rec: null,                // recognizePattern 的结果
    grid: null,               // 色号网格（可被手工修改）
    colors: null,             // 每格采样原色
    edits: new Map(),
    selected: null,
    cellPx: 14,
    cellSize: null,           // 手工覆盖的格子像素
    viewScale: 0,             // raw → CSS 的显示比例（画图时记录，命中/吸附按屏幕算要用）
    busy: false,
    ocrResults: new Map(),
    pixelData: null,
  };
  let revision = 0, recognizeTimer = null, destroyed = false, importIdentity, paletteSignature;
  let ocrEngine = null, cellOcr = null, ocrAbort = null, ocrTicket = 0, ocrBusy = false;
  const paletteFingerprint = () => JSON.stringify(getPaletteColors().map(color => [color.paletteId ?? color.code, color.code, color.rgb, color.hex]));
  const currentContext = () => importIdentity === getImportIdentity() && paletteSignature === paletteFingerprint();
  const cancelOcr = () => {
    const wasBusy = ocrBusy;
    ocrTicket++; ocrAbort?.abort(); ocrAbort = null; cellOcr?.cancel();
    if (ocrEngine) void ocrEngine.terminate().catch(() => {});
    ocrEngine = cellOcr = null; ocrBusy = false;
    if (state.grid && dialog.open && !destroyed && wasBusy) renderSummary();
    els.confirm.disabled = state.busy || !state.grid;
  };
  const invalidate = () => {
    revision++; clearTimeout(recognizeTimer); clearTimeout(cropRecogTimer);
    cancelOcr(); state.busy = false;
  };

  const setStatus = (message, tone = "") => {
    els.status.textContent = message;
    els.status.dataset.tone = tone;
  };

  /* ---------------------------------------------------------------- 视图 */

  const fitCanvas = (cssW, cssH) => {
    const box = els.canvas.parentElement;
    const avail = Math.max(240, (box.clientWidth || 640) - 2);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.min(avail, cssW);
    const scale = cssW > 0 ? w / cssW : 1;
    els.canvas.width = Math.round(w * dpr);
    els.canvas.height = Math.round(cssH * scale * dpr);
    els.canvas.style.width = `${w}px`;
    els.canvas.style.height = `${Math.round(cssH * scale)}px`;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    return { w, scale };
  };

  /** 原图与网格：把裁剪结果和检测到的格子画出来，让用户确认裁对了、格数对。 */
  const drawSourceView = () => {
    // 手动调整态画的是**整幅原图 + 裁剪框**，不是裁剪结果。
    if (state.cropMode && state.raw && state.manual) { drawCropAdjustView(); return; }
    const { w, h } = state;
    fitCanvas(w, h);
    ctx.clearRect(0, 0, w, h);
    if (state.image) ctx.drawImage(state.image, 0, 0, w, h);
    const cell = state.cellSize;
    if (cell) {
      ctx.save();
      ctx.strokeStyle = "rgba(249, 115, 22, .6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= w; x += cell) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, h); }
      for (let y = 0; y <= h; y += cell) { ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); }
      ctx.stroke();
      ctx.restore();
    }
  };

  /**
   * 手动调整态：整幅原图上画裁剪框 —— 框外压暗、框线 + 8 手柄、框内画格线
   * （格线从框原点起跳，与识别口径一致：识别看到的就是框内那一段）。
   * 手柄尺寸按 fit 缩放换算，任何缩放下视觉大小恒定。
   */
  const drawCropAdjustView = () => {
    const rw = state.rawW, rh = state.rawH;
    const { scale } = fitCanvas(rw, rh);
    state.viewScale = scale;   // 命中半径 / 吸附容差都按它换算到屏幕像素
    ctx.clearRect(0, 0, rw, rh);
    ctx.drawImage(state.raw, 0, 0, rw, rh);
    const { x0, y0, x1, y1 } = state.manual;
    // 框外压暗
    ctx.fillStyle = "rgba(15, 23, 42, .45)";
    ctx.fillRect(0, 0, rw, y0);
    ctx.fillRect(0, y1, rw, rh - y1);
    ctx.fillRect(0, y0, x0, y1 - y0);
    ctx.fillRect(x1, y0, rw - x1, y1 - y0);
    // 框内格线。**用绝对相位**（从图像原点起跳的 k*cell），不是从框原点起跳 ——
    // 真实格线由图像内容决定，跟框挪到哪无关；也只有绝对相位才和拖动吸附
    // （吸到 k*cell）落在同一批线上，用户看到「线在哪儿」和「框会吸到哪儿」才一致。
    const cell = state.cellSize;
    if (cell) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, x1 - x0, y1 - y0);
      ctx.clip();
      ctx.strokeStyle = "rgba(249, 115, 22, .6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = Math.ceil(x0 / cell) * cell; x <= x1; x += cell) { ctx.moveTo(x + .5, y0); ctx.lineTo(x + .5, y1); }
      for (let y = Math.ceil(y0 / cell) * cell; y <= y1; y += cell) { ctx.moveTo(x0, y + .5); ctx.lineTo(x1, y + .5); }
      ctx.stroke();
      ctx.restore();
    }
    // 裁剪框
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2 / scale;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    // 8 手柄：视觉 15px（按 scale 换算，任何缩放下屏幕上一样大）。
    // 先铺白底再描橙边，比原来 12px 更好抓；命中半径 HANDLE_HIT_CSS=15 与它同尺度，
    // 「看得见的大小」= 「点得中的大小」。
    const hs = 7.5 / scale;
    const points = [
      [x0, y0], [(x0 + x1) / 2, y0], [x1, y0], [x1, (y0 + y1) / 2],
      [x1, y1], [(x0 + x1) / 2, y1], [x0, y1], [x0, (y0 + y1) / 2],
    ];
    ctx.fillStyle = "#ffffff";
    for (const [hx, hy] of points) {
      ctx.beginPath();
      ctx.rect(hx - hs, hy - hs, hs * 2, hs * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.5 / scale;
    for (const [hx, hy] of points) {
      ctx.beginPath();
      ctx.rect(hx - hs, hy - hs, hs * 2, hs * 2);
      ctx.stroke();
    }
  };

  /** 色号图纸：一格一色，写上色号；待确认格描橙框，手工改过的格打蓝角标。 */
  const drawBeadsView = () => {
    if (!state.grid) return;
    const rows = state.grid.length, cols = state.grid[0].length;
    const box = els.canvas.parentElement;
    const avail = Math.max(240, (box.clientWidth || 640) - 2);
    const px = Math.max(3, Math.min(CELL_PX_MAX, Math.floor(avail / cols)));
    state.cellPx = px;
    const cw = cols * px, ch = rows * px;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    els.canvas.width = Math.round(cw * dpr);
    els.canvas.height = Math.round(ch * dpr);
    els.canvas.style.width = `${cw}px`;
    els.canvas.style.height = `${ch}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 画布底色：canvas 不认 CSS 变量，图纸本身是作品数据，用纯白即可（与留空格子的浅灰区分）。
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cw, ch);

    const hexOf = paletteHexMap();
    const uncertain = reviewPlan(state, 0).pending;
    const showText = px >= 15 && rows * cols <= 8000;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const code = state.grid[r][c];
        const x = c * px, y = r * px;
        if (!code) {
          ctx.fillStyle = "#f4f4f5";
          ctx.fillRect(x, y, px, px);
          if (px >= 9) {
            ctx.strokeStyle = "#d4d4d8";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x + 2, y + px - 2);
            ctx.lineTo(x + px - 2, y + 2);
            ctx.stroke();
          }
          continue;
        }
        ctx.fillStyle = hexOf.get(code) || "#cccccc";
        ctx.fillRect(x, y, px, px);
      }
    }

    if (px >= 7) {
      ctx.strokeStyle = "rgba(0,0,0,.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 0; c <= cols; c++) { ctx.moveTo(c * px + .5, 0); ctx.lineTo(c * px + .5, ch); }
      for (let r = 0; r <= rows; r++) { ctx.moveTo(0, r * px + .5); ctx.lineTo(cw, r * px + .5); }
      ctx.stroke();
    }

    if (showText) {
      ctx.font = `${Math.round(px * 0.34)}px -apple-system, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const code = state.grid[r][c];
          if (!code) continue;
          ctx.fillStyle = luminance(hexOf.get(code) || "#ffffff") > 140 ? "#111827" : "#ffffff";
          ctx.fillText(code, c * px + px / 2, r * px + px / 2, px - 2);
        }
      }
    }

    if (uncertain.size) {
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = px >= 10 ? 2 : 1;
      for (const key of uncertain) {
        if (state.edits.has(key)) continue;
        const [r, c] = key.split(",").map(Number);
        ctx.strokeRect(c * px + 1, r * px + 1, px - 2, px - 2);
      }
    }
    if (state.edits.size) {
      ctx.fillStyle = "#2563eb";
      for (const key of state.edits.keys()) {
        const [r, c] = key.split(",").map(Number);
        const s = Math.max(3, Math.floor(px * 0.26));
        ctx.fillRect(c * px + px - s, r * px, s, s);
      }
    }
    if (state.selected) {
      const {r,c} = state.selected;
      for (const [width, color] of [[4,'#fff'],[2,'#164dcc']]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.strokeRect(c*px, r*px, px, px);
      }
    }
  };

  const draw = () => { if (state.view === "source") drawSourceView(); else drawBeadsView(); };

  const setView = (view) => {
    state.view = view;
    els.sourceView.classList.toggle("ws-button-primary", view === "source");
    els.beadsView.classList.toggle("ws-button-primary", view === "beads");
    draw();
  };

  /* ---------------------------------------------------------------- 辅助 */

  function luminance(hex) {
    const h = String(hex || "").replace("#", "");
    if (h.length !== 6) return 255;
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function paletteHexMap() {
    return new Map(getPaletteColors().map((color) => [color.code, color.hex]));
  }

  /** 当前色卡里离纯白足够近的色号 —— 开「白底留空」时它们会被当成背景丢掉，必须提示。 */
  function nearWhiteCodes() {
    const white = [100, 0, 0];
    return getPaletteColors()
      .filter((color) => {
        const lab = hexToLabSafe(color.hex);
        return lab ? deltaE(lab, white) <= 12 : false;
      })
      .map((color) => color.code);
  }

  function hexToLabSafe(hex) {
    try {
      const h = String(hex || "").replace("#", "").trim();
      if (h.length !== 6 && h.length !== 3) return null;
      const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
      return rgbToLab((n >> 16) & 255, (n >> 8) & 255, n & 255);
    } catch { return null; }
  }

  function deltaE(a, b) {
    const dl = a[0] - b[0], da = a[1] - b[1], db = a[2] - b[2];
    return Math.sqrt(dl * dl + da * da + db * db);
  }

  function rgbToLab(r, g, b) {
    const lin = (v) => { const c = v / 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
    const R = lin(r), G = lin(g), B = lin(b);
    const X = (R * 0.4124564 + G * 0.3575761 + B * 0.1804375) / 0.95047;
    const Y = (R * 0.2126729 + G * 0.7151522 + B * 0.0721750);
    const Z = (R * 0.0193339 + G * 0.1191920 + B * 0.9503041) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(X), fy = f(Y), fz = f(Z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  /* ---------------------------------------------------------------- 流程 */

  const resetState = () => {
    invalidate();
    Object.assign(state, {
      view: "beads", image: null, data: null, w: 0, h: 0,
      raw: null, rawW: 0, rawH: 0, crop: null,
      cropMode: false, manual: null, manualDirty: false,
      rec: null, grid: null, colors: null, cellSize: null, pixelData: null,
    });
    state.ocrResults.clear();
    state.edits.clear();
    state.selected = null;
    els.body.hidden = true;
    els.editor.hidden = true;
    els.usage.hidden = true;
    els.confirm.disabled = true;
    els.reset.disabled = true;
    els.cell.disabled = true;
    els.cell.value = "";
    els.adjust.classList.remove("ws-button-primary");
    els.adjust.textContent = "手动调整";
    els.autocrop.disabled = false;
    dialog.classList.remove("ws-pi-adjusting");
    setStatus("请选择一张图纸图片。");
  };

  const loadFile = (file) => {
    if (!file || !/^image\//.test(file.type)) { setStatus("请选择图片文件（JPG / PNG / WebP）。", "warn"); return; }
    resetState(); const ticket = revision;
    const reader = new FileReader();
    reader.onload = () => { if (!destroyed && dialog.open && ticket === revision) loadImageSrc(String(reader.result), ticket); };
    reader.onerror = () => { if (ticket === revision && dialog.open) setStatus("文件读取失败。", "warn"); };
    reader.readAsDataURL(file);
  };

  const loadImageSrc = (src, ticket = revision) => {
    const image = new Image();
    image.onload = () => { if (!destroyed && dialog.open && ticket === revision) prepare(image); };
    image.onerror = () => { if (ticket === revision && dialog.open) setStatus("图片解码失败。", "warn"); };
    image.src = src;
  };

  /** 降采样 → 自动裁剪 → 识别。识别放在 setTimeout 里，让「识别中」先画出来。 */
  const prepare = (image) => {
    const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
    const scale = Math.min(1, MAX_SIDE / Math.max(iw, ih));
    const w = Math.max(1, Math.round(iw * scale)), h = Math.max(1, Math.round(ih * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const c2 = canvas.getContext("2d", { willReadFrequently: true });
    c2.imageSmoothingEnabled = true;
    c2.imageSmoothingQuality = "high";
    c2.drawImage(image, 0, 0, w, h);
    state.raw = canvas;
    state.rawW = w; state.rawH = h;
    state.crop = null;
    state.cropMode = false;
    state.manual = null;
    state.manualDirty = false;
    els.adjust.classList.remove("ws-button-primary");
    els.adjust.textContent = "手动调整";
    els.autocrop.disabled = false;
    dialog.classList.remove("ws-pi-adjusting");
    state.edits.clear();
    state.selected = null;
    recognize(true);
  };

  const recognize = (fromImage = false) => {
    if (!state.raw) return;
    invalidate(); const ticket = revision;
    state.ocrResults.clear();
    state.busy = true;
    els.body.hidden = true;
    els.editor.hidden = true;
    els.confirm.disabled = true;
    setStatus("识别中…");

    // 让状态先渲染，再做同步计算
    recognizeTimer = setTimeout(() => {
      if (destroyed || !dialog.open || ticket !== revision) return;
      try {
        if (!currentContext()) throw new Error('当前作品或色卡已改变，请重新打开图纸导入');
        let source = state.raw, sw = state.rawW, sh = state.rawH;
        let crop = !fromImage && els.autocrop.checked ? state.crop : null;
        // 手动框优先于自动裁剪：用户拖过的框就是最终口径（自动结果只是初值种子）。
        if (state.manual) {
          crop = state.manual;
        } else if (fromImage && els.autocrop.checked) {
          const data = source.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
          crop = cropToGrid(data, sw, sh);
        }

        let view = source, vw = sw, vh = sh;
        if (crop) {
          const cut = document.createElement("canvas");
          cut.width = crop.x1 - crop.x0;
          cut.height = crop.y1 - crop.y0;
          const c3 = cut.getContext("2d", { willReadFrequently: true });
          c3.drawImage(source, crop.x0, crop.y0, cut.width, cut.height, 0, 0, cut.width, cut.height);
          view = cut; vw = cut.width; vh = cut.height;
        }
        state.crop = crop;
        state.image = view;
        state.w = vw; state.h = vh;

        const pixelData = view.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, vw, vh);
        const palette = preparePalette(getPaletteColors());
        const emptyOpts = els.whitebg.checked ? { backgroundHex: "#FFFFFF", bgTolerance: 12 } : {};

        const rec = recognizePattern(pixelData.data, vw, vh, palette, {
          cellSize: state.cellSize || null,
          autoTrim: true,
          whiteBalance: "auto",
          sampleAlgo: "ring",
          marginThreshold: MARGIN_THRESHOLD,
          emptyOpts,
        });

        state.rec = rec;
        state.grid = rec.grid.map((row) => row.slice());
        state.colors = rec.colors;
        state.data = pixelData.data;
        state.pixelData = pixelData;
        state.edits.clear();
        state.selected = null;
        if (!state.cellSize) state.cellSize = rec.detectedCellSize;

        els.body.hidden = false;
        els.reset.disabled = false;
        els.cell.disabled = false;
        els.cell.value = String(rec.detectedCellSize || "");
        els.confirm.disabled = false;
        // 手动调整态：松手重识别后留在「原图 + 裁剪框」视图 —— 框还在，可以继续拖。
        // 否则每次拖完框重识别都被切到色号图纸：裁剪框消失，pointerdown 的
        // view !== "source" 早退让后续拖拽全部失效（用户拖一次就调不动了）。
        if (!state.cropMode) setView("beads");
        else draw();
        renderUsage();
        renderSummary();
      } catch (error) {
        console.error("[pattern-import] 识别失败", error);
        setStatus(`识别失败：${error.message || error}`, "warn");
        els.body.hidden = true;
        els.confirm.disabled = true;
      } finally {
        state.busy = false;
      }
    }, 30);
  };

  const renderSummary = () => {
    const rec = state.rec;
    if (!rec) return;
    const rows = state.grid.length, cols = state.grid[0].length;
    const {pending, batch, remaining, conflicts, skipped} = reviewPlan(state);
    const openUncertain = pending.size;
    els.keepAll.hidden = !conflicts || ocrBusy;
    els.keepAll.textContent = `剩余 ${conflicts} 格全部保留采样色`;
    els.next.disabled = !openUncertain || ocrBusy;
    els.batch.disabled = !remaining && !ocrBusy;
    els.batch.textContent = ocrBusy ? '停止校验' : remaining ? `批量校验色号（${batch.length} 格）` : '无待校验色号';
    els.progress.textContent = `未校验 ${remaining} 格 · 需复核 ${conflicts} 格 · 未读清或卡外 ${skipped} 格（保留采样色）`;
    const parts = [`${cols} × ${rows} 格`, `${state.colorCount} 色`, `${state.beadCount} 颗`];
    if (openUncertain) parts.push(`待确认 ${openUncertain} 格`);
    if (state.crop) {
      // 手动框没有 cropToGrid 的 removed 汇总，按 raw 尺寸现算，读数口径一致。
      const r = state.manual === state.crop
        ? { left: state.crop.x0, top: state.crop.y0, right: state.rawW - state.crop.x1, bottom: state.rawH - state.crop.y1 }
        : state.crop.removed;
      parts.push(`已裁剪 左${r.left}/上${r.top}/右${r.right}/下${r.bottom} px`);
    }
    let message = parts.join("，");
    const warnings = [];
    if (rec.quality?.ratio > 0.3) warnings.push("画面过曝像素较多，这部分颜色已不可恢复，建议换更清晰的图。");
    if (els.whitebg.checked) {
      const whites = nearWhiteCodes();
      if (whites.length) warnings.push(`当前色卡含近白色号（${whites.slice(0, 4).join("、")}${whites.length > 4 ? " 等" : ""}），「白底留空」会把它们当成背景丢掉，可取消勾选后重新识别。`);
    }
    if (rec.uncertainRatio > 0.35) warnings.push("待确认格子偏多，通常是图片偏色或分辨率太低。");
    setStatus(message, warnings.length ? "warn" : "");
    if (warnings.length) {
      els.status.textContent = `${message} —— ${warnings.join(" ")}`;
    }
  };

  /* ---------------------------------------------------------------- 复核 */

  const cellAt = (event) => {
    const rect = els.canvas.getBoundingClientRect();
    if (!state.grid) return null;
    const rows = state.grid.length, cols = state.grid[0].length;
    const c = Math.floor((event.clientX - rect.left) / (rect.width / cols));
    const r = Math.floor((event.clientY - rect.top) / (rect.height / rows));
    if (r < 0 || c < 0 || r >= rows || c >= cols) return null;
    return { r, c };
  };

  els.canvas.addEventListener("click", (event) => {
    if (state.view !== "beads" || !state.grid) return;
    const hit = cellAt(event);
    if (!hit) return;
    if (ocrBusy) cancelOcr();
    state.selected = hit;
    draw();
    renderEditor();
  });

  /* ---------------------------------------------------------------- 手动裁剪框 */

  /** 屏幕坐标 → raw 像素坐标（调整态画布显示的就是整幅原图，纯比例换算）。 */
  const cssToRaw = (clientX, clientY) => {
    const box = els.canvas.getBoundingClientRect();
    return {
      x: (clientX - box.left) * (state.rawW / Math.max(1, box.width)),
      y: (clientY - box.top) * (state.rawH / Math.max(1, box.height)),
    };
  };

  const cropClamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** raw → CSS 的显示比例（画布还没画过时按 DOM 实测现算）。 */
  const rawToCssScale = () => {
    if (state.viewScale > 0) return state.viewScale;
    const w = els.canvas.getBoundingClientRect().width;
    return w > 0 && state.rawW > 0 ? w / state.rawW : 1;
  };

  /** 命中半径换算回 raw —— 目标是屏幕上恒定 HANDLE_HIT_CSS，不随图片缩小。 */
  const handleHitRaw = () => HANDLE_HIT_CSS / Math.max(0.02, rawToCssScale());

  /** 命中测试：手柄名（角/边/move）、'new'（框外起新框）或 null（忽略）。 */
  const handleAt = (rx, ry) => {
    const { x0, y0, x1, y1 } = state.manual;
    const hit = handleHitRaw();
    const near = (a, b) => Math.abs(a - b) <= hit;
    const left = near(rx, x0), right = near(rx, x1), top = near(ry, y0), bottom = near(ry, y1);
    if ((left || right) && (top || bottom)) {
      if (left && top) return "nw";
      if (right && top) return "ne";
      if (left && bottom) return "sw";
      return "se";
    }
    if (left && ry >= y0 && ry <= y1) return "w";
    if (right && ry >= y0 && ry <= y1) return "e";
    if (top && rx >= x0 && rx <= x1) return "n";
    if (bottom && rx >= x0 && rx <= x1) return "s";
    if (rx > x0 && rx < x1 && ry > y0 && ry < y1) return "move";
    if (rx < x0 - hit || rx > x1 + hit || ry < y0 - hit || ry > y1 + hit) return "new";
    return null;
  };

  /** 按手柄语义算新框：角/边手柄只动自己那条边，move 整体平移，new 从落点起框。 */
  const applyCropDrag = (handle, start, dx, dy) => {
    const rw = state.rawW, rh = state.rawH;
    const min = Math.min(MIN_CROP, Math.floor(Math.min(rw, rh) / 2));
    if (handle === "new") {
      const ax = cropClamp(start.ax, 0, rw), ay = cropClamp(start.ay, 0, rh);
      const bx = cropClamp(start.ax + dx, 0, rw), by = cropClamp(start.ay + dy, 0, rh);
      return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
    }
    let { x0, y0, x1, y1 } = start.rect;
    if (handle === "move") {
      const w = x1 - x0, h = y1 - y0;
      const nx = cropClamp(x0 + dx, 0, rw - w), ny = cropClamp(y0 + dy, 0, rh - h);
      return { x0: nx, y0: ny, x1: nx + w, y1: ny + h };
    }
    if (handle.includes("w")) x0 = cropClamp(x0 + dx, 0, x1 - min);
    if (handle.includes("e")) x1 = cropClamp(x1 + dx, x0 + min, rw);
    if (handle.includes("n")) y0 = cropClamp(y0 + dy, 0, y1 - min);
    if (handle.includes("s")) y1 = cropClamp(y1 + dy, y0 + min, rh);
    return { x0, y0, x1, y1 };
  };

  /**
   * 拖动吸附：把一条边吸到最近的目标 —— 0（左/上贴边）、图边 far（右/下贴边）、
   * 或格线 k*cell（与框内格线同相位）。容差 SNAP_CSS 屏幕像素，同样不随缩放变。
   */
  const snapEdge = (v, far) => {
    const tol = SNAP_CSS / Math.max(0.02, rawToCssScale());
    if (v <= tol) return 0;
    if (far != null && far - v <= tol) return far;
    const cell = state.cellSize;
    if (cell > 0) {
      const g = Math.round(v / cell) * cell;
      if (Math.abs(g - v) <= tol) return g;
    }
    return v;
  };

  /** 对拖动结果做吸附。'new' 不吸附（落点在哪就是哪）；move 吸左上角 + 右下角贴边。 */
  const snapCropRect = (rect, handle) => {
    if (handle === "new") return rect;
    const rw = state.rawW, rh = state.rawH;
    const min = Math.min(MIN_CROP, Math.floor(Math.min(rw, rh) / 2));
    let { x0, y0, x1, y1 } = rect;
    if (handle === "move") {
      const w = x1 - x0, h = y1 - y0;
      const tol = SNAP_CSS / Math.max(0.02, rawToCssScale());
      x0 = rw - x1 <= tol ? rw - w : cropClamp(snapEdge(x0, null), 0, rw - w);
      y0 = rh - y1 <= tol ? rh - h : cropClamp(snapEdge(y0, null), 0, rh - h);
      return { x0, y0, x1: x0 + w, y1: y0 + h };
    }
    if (handle.includes("w")) x0 = cropClamp(snapEdge(x0, null), 0, x1 - min);
    if (handle.includes("e")) x1 = cropClamp(snapEdge(x1, rw), x0 + min, rw);
    if (handle.includes("n")) y0 = cropClamp(snapEdge(y0, null), 0, y1 - min);
    if (handle.includes("s")) y1 = cropClamp(snapEdge(y1, rh), y0 + min, rh);
    return { x0, y0, x1, y1 };
  };

  /** 手柄 → CSS 光标。悬停就换，用户不用猜哪里能拖。 */
  const CURSOR_BY_HANDLE = {
    nw: "nwse-resize", se: "nwse-resize",
    ne: "nesw-resize", sw: "nesw-resize",
    n: "ns-resize", s: "ns-resize",
    w: "ew-resize", e: "ew-resize",
    move: "move", new: "crosshair",
  };

  /** 悬停时按光标底下的手柄换方向光标；拖动中/不在调整态就不动。 */
  const syncCropCursor = (event) => {
    if (cropDrag || !state.cropMode || state.view !== "source" || !state.manual) return;
    const p = cssToRaw(event.clientX, event.clientY);
    const handle = handleAt(p.x, p.y);
    els.canvas.style.cursor = handle ? CURSOR_BY_HANDLE[handle] || "" : "";
  };

  let cropDrag = null;
  let cropRecogTimer = 0;

  els.canvas.addEventListener("pointerdown", (event) => {
    if (!state.cropMode || state.view !== "source" || !state.manual || event.button !== 0) return;
    const p = cssToRaw(event.clientX, event.clientY);
    const handle = handleAt(p.x, p.y);
    if (!handle) return;
    event.preventDefault();
    els.canvas.setPointerCapture(event.pointerId);
    els.canvas.style.cursor = CURSOR_BY_HANDLE[handle] || "";
    cropDrag = { handle, start: handle === "new" ? { ax: p.x, ay: p.y } : { rect: { ...state.manual } }, x: event.clientX, y: event.clientY };
  });

  els.canvas.addEventListener("pointermove", (event) => {
    if (!cropDrag) { syncCropCursor(event); return; }
    const box = els.canvas.getBoundingClientRect();
    const dx = (event.clientX - cropDrag.x) * (state.rawW / Math.max(1, box.width));
    const dy = (event.clientY - cropDrag.y) * (state.rawH / Math.max(1, box.height));
    const next = applyCropDrag(cropDrag.handle, cropDrag.start, dx, dy);
    // 按住 Alt 临时关掉吸附 —— 需要像素级微调时留个逃生口。
    state.manual = event.altKey ? next : snapCropRect(next, cropDrag.handle);
    state.manualDirty = true;
    draw();
  });

  els.canvas.addEventListener("pointerleave", () => { if (!cropDrag) els.canvas.style.cursor = ""; });

  const endCropDrag = (event) => {
    if (!cropDrag) return;
    cropDrag = null;
    els.canvas.style.cursor = "";
    try { els.canvas.releasePointerCapture(event.pointerId); } catch {}
    // 防抖：拖动中只重绘（便宜），松手后再跑识别（贵）。
    clearTimeout(cropRecogTimer);
    cropRecogTimer = setTimeout(() => { if (state.manualDirty && state.raw) recognize(false); }, 260);
  };
  els.canvas.addEventListener("pointerup", endCropDrag);
  els.canvas.addEventListener("pointercancel", endCropDrag);

  /** 进/出手动调整态。进入时框种子 = 自动裁剪结果（若有）或整图。 */
  const setCropMode = (on) => {
    if (!state.raw) return;
    cancelOcr();
    state.cropMode = on;
    els.adjust.textContent = on ? "完成调整" : "手动调整";
    els.adjust.classList.toggle("ws-button-primary", on);
    dialog.classList.toggle("ws-pi-adjusting", on);
    els.autocrop.disabled = on;   // 手动框优先，调整期间自动裁剪勾选不参与
    if (on) {
      state.manual = state.crop
        ? { x0: state.crop.x0, y0: state.crop.y0, x1: state.crop.x1, y1: state.crop.y1 }
        : { x0: 0, y0: 0, x1: state.rawW, y1: state.rawH };
      state.manualDirty = false;
      setView("source");
      setStatus("拖动裁剪框调整范围（会吸附到格线与图边，按住 Alt 可关吸附），松手自动重新识别。");
    } else {
      // 快速「进入→拖动→退出」时防抖可能还没触发，退出时补一次识别。
      els.canvas.style.cursor = "";
      if (state.manualDirty && state.raw) recognize(false);
      else draw();
    }
  };
  els.adjust.addEventListener("click", () => setCropMode(!state.cropMode));

  const setCell = (r, c, code) => {
    if (!state.grid) return;
    cancelOcr();
    state.grid[r][c] = code;
    state.edits.set(`${r},${c}`, code);
    const reading = state.ocrResults.get(`${r},${c}`);
    if (reading) reading.accepted = true;
    draw();
    renderUsage();
    renderSummary();
    renderEditor();
  };

  const restoreCell = (r, c) => {
    cancelOcr();
    state.grid[r][c] = state.rec.grid[r][c];
    state.edits.delete(`${r},${c}`);
    state.ocrResults.delete(`${r},${c}`);
    draw();
    renderUsage();
    renderSummary();
    renderEditor();
  };

  const renderEditor = () => {
    const sel = state.selected;
    if (!sel || state.view !== "beads") { els.editor.hidden = true; return; }
    const { r, c } = sel;
    const code = state.grid[r][c];
    const sampled = state.colors?.[r]?.[c] || null;
    const assignment = (state.rec?.assignments || []).find((a) => a.r === r && a.c === c);

    const rows = [];
    const reading = state.ocrResults.get(`${r},${c}`);
    const labels = { agreed: '文字与当前色号一致', conflict: '文字与当前色号冲突，请确认', unreadable: '文字模糊或置信度不足，保留当前色', unknown: '文字色号不在当前色卡，保留当前色' };
    rows.push(`<div class="ws-pi-kv"><span>位置</span><b>第 ${r + 1} 行，第 ${c + 1} 列</b></div>`);
    rows.push(`<div class="ws-pi-kv"><span>当前色号</span><b>${code || '留空'}</b></div>`);
    if (sampled) rows.push(`<div class="ws-pi-kv"><span>采样色</span><b>${sampled}</b></div>`);
    if (assignment?.alt) {
      rows.push(`<div class="ws-pi-kv"><span>次优色号</span><b>${assignment.alt}</b></div>`);
    }

    const candidates = sampled ? topCandidates(sampled, getPaletteColors(), 8, "lab") : [];
    const chips = candidates.map((cd) => `
      <button type="button" class="ws-pi-cand${cd.code === code ? " is-on" : ""}" data-pi-code="${cd.code}">
        <i style="background:${cd.hex}"></i><span>${cd.code}</span><small>${cd.dist.toFixed(1)}</small>
      </button>`).join("");

    els.editor.innerHTML = `
      <div class="ws-pi-editor-head">编辑格子</div>
      ${rows.join("")}
      <div class="ws-pi-editor-actions"><button type="button" class="ws-button" data-pi-ocr ${ocrBusy ? 'disabled' : ''}>${ocrBusy ? '正在识别文字…' : '校验本格印刷色号'}</button>${ocrBusy ? '<button type="button" class="ws-button" data-pi-ocr-cancel>取消识别</button>' : ''}</div>
      <p class="ws-note" data-pi-ocr-status></p>
      ${reading && reading.status !== 'agreed' && !reading.accepted ? `${reading.code || reading.candidateCode ? '<button type="button" class="ws-button" data-pi-ocr-apply>核对后采用文字色号</button>' : ''}<button type="button" class="ws-button" data-pi-ocr-keep>保留当前色号</button>` : ''}
      <div class="ws-pi-cands">${chips || '<p class="ws-note">这一格没有采样色。</p>'}</div>
      <div class="ws-pi-editor-actions">
        <button type="button" class="ws-button" data-pi-empty>设为留空</button>
        <button type="button" class="ws-button" data-pi-restore>恢复自动</button>
      </div>`;
    els.editor.hidden = false;
    const message = els.editor.querySelector('[data-pi-ocr-status]');
    if (message) message.textContent = reading ? `${labels[reading.status]}${reading.accepted ? '（已确认）' : ''}${reading.text ? `；读到：${reading.text.slice(0, 120)}` : ''}` : '没有印刷文字的纯色块无需校验；此操作不会自动修改格子。';
    const adopt = els.editor.querySelector('[data-pi-ocr-apply]');
    if (adopt) adopt.textContent = '采用文字色号 ' + (reading.code || reading.candidateCode);
    els.editor.querySelector('[data-pi-ocr]')?.addEventListener('click', () => { void recognizeSelectedCell(); });
    els.editor.querySelector('[data-pi-ocr-cancel]')?.addEventListener('click', () => { cancelOcr(); renderEditor(); });
    els.editor.querySelector('[data-pi-ocr-apply]')?.addEventListener('click', () => {
      if (!currentContext()) { setStatus('作品或色卡已改变，请重新打开导入', 'warn'); return; }
      setCell(r, c, reading.code || reading.candidateCode);
    });
    els.editor.querySelector('[data-pi-ocr-keep]')?.addEventListener('click', () => setCell(r, c, state.grid[r][c]));

    els.editor.querySelectorAll("[data-pi-code]").forEach((button) => {
      button.addEventListener("click", () => setCell(r, c, button.dataset.piCode));
    });
    const empty = els.editor.querySelector("[data-pi-empty]");
    const restore = els.editor.querySelector("[data-pi-restore]");
    if (empty) empty.addEventListener("click", () => setCell(r, c, null));
    if (restore) restore.addEventListener("click", () => restoreCell(r, c));
  };

  const recognizeSelectedCell = async () => {
    if (!state.selected || !state.pixelData || state.busy || ocrBusy) return;
    if (!currentContext()) { setStatus('当前作品或色卡已改变，请重新打开图纸导入', 'warn'); return; }
    return checkCodes([state.selected], false);
  };

  function nextPending() {
    if (state.busy || ocrBusy || !state.grid || state.cropMode) return;
    const {pending, conflicts} = reviewPlan(state, 0);
    const keys = [...pending].slice(0, conflicts || pending.size);
    if (!keys.length) return;
    const index = keys.indexOf(state.selected?.r + ',' + state.selected?.c);
    const [r,c] = keys[(index+1)%keys.length].split(',').map(Number);
    state.selected = {r,c};
    setView('beads');
    renderEditor();
    const box = els.canvas.parentElement;
    box.scrollTop = (r+.5)*state.cellPx - box.clientHeight/2;
    box.scrollLeft = (c+.5)*state.cellPx - box.clientWidth/2;
    els.editor.parentElement.scrollTop = 0;
  }
  els.next.addEventListener('click', nextPending);
  els.keepAll.addEventListener('click', () => {
    if (state.busy || ocrBusy || !currentContext()) return;
    for (const result of state.ocrResults.values()) {
      if (!result.optional && result.status !== 'agreed') result.accepted = true;
    }
    draw();
    renderSummary();
    renderEditor();
  });
  els.batch.addEventListener('click', () => {
    if (ocrBusy) { cancelOcr(); draw(); renderEditor(); return; }
    if (!state.grid || state.busy || !currentContext()) return;
    if (state.cropMode) { setStatus('请先完成裁剪调整', 'warn'); return; }
    const cells = reviewPlan(state).batch.map(key => {
      const [r,c] = key.split(',').map(Number);
      return {r,c};
    });
    if (cells.length) void checkCodes(cells, true);
  });

  async function checkCodes(cells, batch) {
    const ticket = ++ocrTicket, imageRevision = revision;
    ocrAbort = new AbortController();
    ocrBusy = true;
    els.confirm.disabled = true;
    renderEditor();
    renderSummary();
    const results = new Map();
    try {
      ocrEngine ||= createOcr();
      cellOcr ||= createPatternCellOcr({ ocr: ocrEngine });
      const palette = getPaletteColors();
      for (const {r,c} of cells) {
        els.progress.textContent = `正在校验 ${results.size+1} / ${cells.length}，首次加载可能稍慢`;
        const result = await cellOcr.recognize({ imageData: state.pixelData,
          rec: { ...state.rec, grid: state.grid }, row: r, column: c,
          palette, signal: ocrAbort.signal });
        if (destroyed || !dialog.open || ticket !== ocrTicket || imageRevision !== revision) return;
        if (!currentContext()) throw new Error('context');
        // Low confidence reads cannot overwrite a sample or block a whole batch.
        results.set(r + ',' + c, {...result, optional: batch && ['unknown','unreadable'].includes(result.status)});
      }
      for (const [key, result] of results) state.ocrResults.set(key, result);
    } catch (error) {
      if (ticket === ocrTicket && dialog.open) {
        cancelOcr();
        renderEditor();
        setStatus(currentContext() ? '校验未完成，本批结果未写入。请重试或手动选色。' : '作品或色卡已变化，请重新打开图纸识别。', 'warn');
      }
      return;
    } finally {
      if (ticket === ocrTicket) {
        ocrBusy = false;
        ocrAbort = null;
        els.confirm.disabled = state.busy || !state.grid;
        renderSummary();
        draw();
        renderEditor();
      }
    }
    if (batch) nextPending();
  }

  const renderUsage = () => {
    if (!state.grid) return;
    const tally = new Map();
    for (const row of state.grid) {
      for (const code of row) if (code) tally.set(code, (tally.get(code) || 0) + 1);
    }
    const hexOf = paletteHexMap();
    const list = [...tally.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
    state.colorCount = tally.size;
    state.beadCount = [...tally.values()].reduce((sum,n) => sum+n, 0);
    els.usage.innerHTML = `
      <div class="ws-pi-usage-head">用量，${list.length} 色 / ${state.beadCount} 颗</div>
      <div class="ws-pi-usage-list">${list.map(([code, count]) => `
        <div class="ws-pi-usage-row"><i style="background:${hexOf.get(code) || "#ccc"}"></i><b>${code}</b><span>${count} 颗</span></div>`).join("")}</div>`;
    els.usage.hidden = false;
  };

  /* ---------------------------------------------------------------- 灌入 */

  const confirmImport = async () => {
    if (!state.grid || state.busy || ocrBusy) return;
    if (state.cropMode) { setStatus('请先完成裁剪调整，再确认导入', 'warn'); return; }
    const ticket = revision;
    if (!currentContext()) { setStatus('作品或色卡已改变，请重新打开图纸导入', 'warn'); return; }
    const current = bridge.getResult();
    if (current.manualEdited) {
      const ok = await askConfirmation("导入图纸会替换当前作品，未保存的手动编辑将丢失。继续吗？");
      if (!ok) return;
    }
    if (ticket !== revision || !dialog.open || !currentContext()) { setStatus('作品或色卡已改变，未导入', 'warn'); return; }
    if ([...state.ocrResults.values()].some(result => result.status !== 'agreed' && !result.accepted && !result.optional)) {
      nextPending();
      setStatus('请先确认文字校验的待复核格：核对后采用文字色号，或保留当前色号。', 'warn'); return;
    }
    // 色号 → 当前色卡的颜色对象。认不出的色号落成空格，并如实告知，不静默丢弃。
    const byCode = new Map();
    for (const color of getPaletteColors()) {
      byCode.set(String(color.code).toUpperCase(), color);
      if (color.paletteId) byCode.set(String(color.paletteId).toUpperCase(), color);
    }
    let unresolved = 0;
    const grid = state.grid.map((row) => row.map((code) => {
      if (code == null) return null;
      const found = byCode.get(String(code).toUpperCase());
      if (!found) { unresolved++; return null; }
      return found;
    }));
    const height = grid.length;
    const width = height ? grid[0].length : 0;
    if (!width || typeof commitImport !== 'function' || !commitImport({ grid, width, height, paletteKey: bridge.getResult().paletteKey }, importIdentity)) {
      setStatus("导入失败：生成的色号网格无法载入当前画布。", "warn");
      return;
    }
    afterImport?.();
    const note = [`已导入 ${width} × ${height} 图纸`];
    if (state.manual) note.push("已按手动框选裁剪");
    else if (state.crop) note.push("已自动裁剪边框与图例");
    if (unresolved) note.push(`${unresolved} 格色号不在当前色卡中，已留空`);
    notify(`${note.join("，")}。`);
    dialog.close();
  };

  /* ---------------------------------------------------------------- 事件 */

  els.pick.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (fileInput.files?.[0]) loadFile(fileInput.files[0]);
    fileInput.value = "";
  });
  els.reset.addEventListener("click", () => { resetState(); fileInput.click(); });
  els.autocrop.addEventListener("change", () => { if (state.raw) recognize(true); });
  els.whitebg.addEventListener("change", () => { if (state.raw) recognize(true); });
  els.cell.addEventListener("change", () => {
    const value = Math.max(3, parseInt(els.cell.value, 10) || 0);
    state.cellSize = value || null;
    els.cell.value = String(state.cellSize || "");
    if (state.raw) recognize(false);
  });
  els.sourceView.addEventListener("click", () => setView("source"));
  els.beadsView.addEventListener("click", () => setView("beads"));
  els.confirm.addEventListener("click", () => { void confirmImport().catch(error => setStatus(error.message || '导入失败，当前作品未修改', 'warn')); });
  for (const type of ['paste', 'drop']) {
    dialog.addEventListener(type, event => {
      const files = (event.clipboardData || event.dataTransfer)?.files || [];
      const file = [...files].find(item => item.type.startsWith('image/'));
      if (type === 'drop' || file) event.preventDefault();
      if (file && (!state.edits.size || window.confirm('替换图纸会清除本次复核修改，继续吗？'))) loadFile(file);
    });
  }
  dialog.addEventListener('dragover', event => event.preventDefault());
  dialog.addEventListener('close', () => { invalidate(); });
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("[data-pi-close]")) dialog.close();
  });
  // 点遮罩关闭：dialog 的 click 目标就是 dialog 自身
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  let resizeTimer = null;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (!dialog.open) return; draw(); }, 150);
  };
  window.addEventListener("resize", onResize);

  return {
    open(file) {
      resetState();
      importIdentity = getImportIdentity(); paletteSignature = paletteFingerprint();
      // 容器可见后再算画布尺寸：dialog 关闭时是 display:none，clientWidth 会是 0。
      dialog.showModal();
      if (file) loadFile(file); else fileInput.click();
    },
    close: () => dialog.close(),
    destroy() {
      destroyed = true; invalidate(); clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      dialog.remove();
    },
  };
}
