import { resolveReferenceImage } from '../services/reference-underlay.mjs';
import { mountReferenceUnderlayPanel } from './reference-underlay-panel.mjs';
import { analyzePixelGrid } from '../services/pixel-grid-client.mjs';
import { mountLocalAIBackgroundPanel } from './local-ai-background-panel.mjs';
import { buildBeadRamp } from '../services/bead-gradient.mjs';
import { planCreativeMerge } from "../services/creative-merge-plan.mjs";
import { mountCelShadingPanel } from "./cel-shading-panel.mjs";
import { createImportPreviewController } from "./import-preview-controller.mjs";
import { mountCreativeTilesPanel } from "./creative-tiles-panel.mjs";
import { createBlankStageSnapshot, mountCreativeStagesPanel } from "./creative-stages-panel.mjs";
import { composeCreativeGrid } from "../services/creative-composition.mjs";
import { mountCreativeObjectsPanel } from "./creative-objects-panel.mjs";
import { mountCreativeRampPanel } from "./creative-ramp-panel.mjs";
import { editablePathSegmentMidpoint, nearestEditablePathSegment, rasterizeEditablePath, splitEditablePathSegment } from "../services/editable-path.mjs?v=20261130-import-overlap";
import { attachWorkspaceV3Layout } from './workspace-v3-layout.mjs?v=20261013-toolbar-confirm-1';
import { attachTemplatePanel } from './template-panel.mjs?v=20261113-fragment-memory-1';
import { createCreativeToolsPanel } from './creative-tools-panel.mjs';
import { mountDocumentLibrary } from './document-library.mjs';
import { mountWorkspaceSchemesPanel } from './workspace-schemes-panel.mjs';
import { createWorkspaceSchemes } from '../services/workspace-schemes.mjs?v=20261111-large-grid-1';
import { mountBackgroundOptimizationWorkspace } from './background-optimization-workspace.mjs?v=20261111-large-grid-1';
import { createPatternImportCommit } from '../services/pattern-import-command.mjs?v=20261111-large-grid-1';
import { createDocumentWorkbench, createImageDocumentSession } from '../services/workspace-document-session.mjs?v=20261128-faster-open';
import { createSizeDragPreview, previewDimensions } from './size-drag-preview.mjs';
import { mountSliderControls } from './slider-controls.mjs';
import { compactWorkspaceChrome } from './compact-workspace-chrome.mjs';
import { mountDashedFrames } from './dashed-frames.mjs';
import { createSplitComparisonController } from './split-comparison-controller.mjs';
import { attachSectionDisclosures } from './section-disclosure.mjs';
import { compactInspector } from './compact-inspector.mjs';
import { createSourcePickCandidates } from './source-pick-candidates.mjs';
import { mountGenerationToolbar, bindFiveLevelRamp } from './generation-toolbar.mjs';
import { mountSourcePreprocessToolbar } from './source-preprocess-toolbar.mjs?v=20261110-memory-budget';
import { createArtworkPreprocess } from '../services/artwork-preprocess.mjs?v=20261111-large-grid-1';
import {createWorkspaceAutosave} from '../services/workspace-autosave.mjs';
import { creativePaletteFingerprint, validateCreativeResult } from '../services/creative-tool-result.mjs';
import { textColorTargetPatch } from '../services/text-color-target.mjs';
import { bindPindouControls } from './pindou-full-controls.mjs?v=20261014-shared-presets-1';
import { attachCompactExportPanel } from './export-options-panel.mjs?v=20261111-large-grid-1';
import { attachSelectionContextControls, selectionCombineMode } from './selection-context-controls.mjs';
import { raw as workspaceIcon } from './workspace-icons.mjs';
import { closedLassoSelection, closedLassoSelectionAsync } from '../services/closed-lasso-selection.mjs?v=20261113-fragment-memory-1';
import { referencePixelAt, sampleReferencePixel } from '../services/reference-sampling.mjs';
import { projectStore } from "../state/project-store.js?v=20261111-large-grid-1";
import { mirroredTitle, mirroredPreviewGrid } from './export-mirror-preview.mjs?v=20261111-large-grid-1';
import { createGenerationService } from "../services/generation-service.js?v=20261111-large-grid-1";
import { attachArtworkBirthController } from './artwork-motion-controller.mjs?v=20261014-motion-toggle-1';
import { createPaletteService } from "../services/palette-service.js";
import { attachPaletteBrandCards, paletteKitLabel } from './palette-brand-cards.mjs?v=20261009-compact-r28';
import { previewEditorColorReduction } from '../services/editor-color-reduction.mjs?v=20261008-selection-popover-r24';
import { createExportService } from "../services/export-service.js?v=20261010-editor-r45";
import { createEditorService } from "../services/editor-service.js?v=20261202-inner-outline";
import { initTooltip } from './tooltip.mjs?v=20261111-large-grid-1';
initTooltip();
import { BASE_CELL, createViewportService } from "../services/viewport-service.js?v=20261015-dynamic-zoom-1";
import { createCanvasRenderer, resolveDiagnosticOverlayIssues, compactGridPreviewPixels } from "./canvas-renderer.js?v=20261130-import-overlap";
import { rectangularSelection, sameColorSelection, connectedSelection, selectionContains, selectionCells, selectionCellCount } from "../services/selection-service.js?v=20261113-fragment-memory-1";
import { combineSelections, combineSelectionsAsync } from "../services/selection-combine.mjs?v=20261113-fragment-memory-1";
import { lassoSelection } from "../services/lasso-selection.mjs?v=20261113-fragment-memory-1";
import { magicWandSelection, fitSelectionBox, invertSelection as invertSelectionMask, selectAll as selectAllCells, translateSelection } from "../services/shapes-service.js?v=20261113-fragment-memory-1";
import { renderSourceTransform, defaultSourceTransform, sourceOutputGeometry, canonicalizeSourceTransform, transformSourceOrientation, renderSourceOrientation } from "../services/source-editor-service.js?v=20261113-fragment-memory-1";
import { createSourceCropController, cropHandlePoints } from './source-crop-controller.mjs';
import { attachSourceAdjustmentControls, attachSourceExpansionControls } from './source-adjustment-controller.mjs?v=20261029-expand-1';
import { GenerationPanel } from "./generation-panel.js?v=20261015-stage3-1";
import { GridEditorToolbar, PATH_TOOL_ICON, SHAPE_TOOLS } from "./grid-editor-toolbar.js?v=20261130-import-overlap";
import { recommendAutomaticSize, isCurrentSizeSource } from "../services/automatic-generation-size.mjs?v=20261127-import-latency";
import { ZoomControls } from "./zoom-controls.js?v=20261019-compact-dashed-2";
import { createInspectionState, currentInspectionIssue, setInspectionIssues, startInspection, stopInspection, nextInspectionIssue, previousInspectionIssue, nextInspectionCell, previousInspectionCell } from "../services/inspection-service.js?v=20260929-editor-phase3";
import { TextPanel, textPaletteChoices } from "./text-panel.js?v=20261206-visible";
import { createTextLayer, rasterizeTextCached, layerContainsCell, cellsBox, composeLockedTextGrid, textLayerValidationMessage, ensureTextFontReady } from "../services/text-layer-service.js?v=20261111-large-grid-1";
import { createTextGridCommit } from '../services/text-grid-commit.mjs?v=20261111-large-grid-1';
import { QrPanel } from "./qr-panel.js?v=20261111-large-grid-1";
// 二维码图层的 query string 必须与 canvas-renderer.js / qr-panel.js 逐字一致：
// 不一致就是三个模块实例，rasterizeQrCached 的缓存会被拆成三份，
// createQrLayer 的 seq 也会各自从 0 开始（图层 id 就有了撞车的可能）。
import { createQrLayer, qrLayerLabel, qrDiagnostics, rasterizeQrCached, composeLockedQrGrid, qrEncoderReady, loadQrEncoder } from "../services/qr-layer-service.js?v=20261111-large-grid-1";
import { createInventoryService } from "../services/inventory-service.js?v=20260917-inventory";
import { moveReference, snapReference } from "../services/reference-layer-service.js?v=20261016-crop-ux-align-1";
import { buildRamp, createPaletteMetricCache } from "../services/color-ramp-service.js?v=20261129-creative-ramp";
import { createOcrService } from "../services/ocr-service.js?v=20260917-inventory";
import { createLegendRecognitionService } from "../services/legend-recognition-service.js?v=20260917-inventory";
import { InventoryPanel } from "./inventory-panel.js?v=20260917-inventory";
import { UsageDialog } from "./usage-dialog.js?v=20260917-inventory";
// 「导入带色号的图纸」：从图纸图片识别色号网格（含边框/图例/色号统计的自动裁剪）。
// 算法在 vendor/bead-pattern/bead-pattern-core.js，界面按本项目令牌自绘（见模块头注释）。
import { createPatternImportPanel } from "./pattern-import-panel.js?v=20261016-crop-ux-align-1";
import { resolveScreenRenderPolicy } from "../smart-preprocessing/render-policy.mjs?v=20260928-v3";
import { paletteIdOf } from "../services/palette-identity.js";
// Stage B1：系列的唯一真源（不再用 code.match(/^[A-Z]+/) 现猜系列）。
import { PALETTE_SERIES_ALL, filterPaletteColors, listPaletteSeries } from "../services/palette-series.mjs?v=20261002-stage-b1";
// Stage B1 §6/§7/§8：当前颜色的唯一真源。写 currentPaletteId 只能走这两个 patch 构造器。
import { buildActivateColorPatch, buildClearPalettePatch, buildCurrentPalettePatch, buildHighlightOnlyPatch, readCurrentPaletteId } from "../services/current-palette.mjs?v=20261002-stage-b1";
// Stage B1 §12：用色统计条的数据整形（排序 / 汇总 / 选中项是否仍在图上）。
import { buildUsageEntries, formatUsageSummary, isUsageEntryPresent, USAGE_SORT_DEFAULT } from "../services/palette-usage-strip.mjs?v=20261002-stage-b1";
import { usageFocusPaletteId, centerUsageCard } from './usage-strip-focus.mjs';
import { buildStructuralDiagnostics } from "../services/structural-diagnostics.js?v=20261111-large-grid-1";
import { stableIssueKey, deriveRepairSuggestions, createRepairQueue, createRepairPreview } from "../services/repair-suggestion.js?v=20260929-editor-phase5";
import { membershipService } from "../services/membership-service.js?v=20260930-membership-v1";
import { createExportV2Service } from "../services/export-v2-service.js?v=20261111-large-grid-1";
import { findExteriorBackground } from "../services/exterior-background-service.mjs?v=20261006-poster-transparent";
import { resizeCanvasGrid, scalePatternNearest, createGridResizeCommand, clampSelectionToBounds, resizeCropInsets, blankBorderInsets, trimBlankBorders, createGridTrimCommand } from "../services/grid-resize-service.js?v=20261113-fragment-memory-1";
import { createAutoDraftService } from "../services/auto-draft-service.js?v=20261111-large-grid-1";
import { touchPair, filterAndSortUsage, readEditorPreference, saveEditorPreference, textFrameControls, hitTextFrameControl, resizedTextScale } from "./editor-interaction.mjs?v=20261010-editor-r31";
import { createProjectVersionService, createIndexedDbVersionStorage } from "../services/project-version-service.js?v=20261111-large-grid-1";
import { createEditorCommand, createStructureCommand, createCellCommand } from "../services/editor-command.js?v=20261111-large-grid-1";
import { attachPaletteColorPicker } from "./palette-color-picker.js?v=20261009-color-tools-r29";
import { createSurfaceManager } from './surface-manager.js';
import { createCellColorPopover } from "./cell-color-popover.js?v=20261019-swatch-contrast-1";
import { attachUsageWheel } from './usage-wheel.mjs?v=20261008-selection-popover-r24';
import { colorLabelInk as swatchInk } from './color-label.mjs';
import { attachUniversalColorPick } from './universal-color-pick.mjs?v=20261010-editor-r45';
import { canvasWheelZoomFactor } from './canvas-wheel-zoom.mjs?v=20261007-export-unified';
import { buildColorRecommendationGroups } from "../services/color-recommendations.mjs?v=20261006-compact-colors";
import { colorNeighborRamp } from './color-neighbor-ramp.mjs';
import { buildTextGradientPresets, defaultTextGradient } from "../services/text-gradient-presets.mjs?v=20261019-text-gradient-1";
// Stage B4 P0：长边权威。**query string 必须与 app.js 里那一处逐字一致** ——
// 不一致就是两个模块实例，`LONG_EDGE_AUTHORITY` 会是两个不同的对象，
// 「用户点过应用尺寸」这个事实就在一边成立、另一边不成立。
// 守卫：tests/source-dimensions-wiring.test.mjs 断言所有引用点用同一个 specifier。
import { LONG_EDGE_AUTHORITY, LONG_EDGE_EVENT, resolveLongEdgeAuthority, shouldAutoWriteLongEdge } from "../services/source-dimensions.mjs?v=20261110-width-5000";

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
// --pick-base = 该色块自己的颜色。框色由 CSS 用 color-mix 从这里派生（色块框线语言），
// 所以每颗 .ws-code-swatch 都必须带上它，否则框会退回兜底灰 #8a8a8a。
const colorChip = (color, fallback = "") => color ? `<span class="ws-code-swatch" data-ws-color-pick="${esc(paletteIdOf(color))}" style="--pick-base:${esc(color.hex || `rgb(${color.rgb?.join(",")})`)};background:${esc(color.hex || `rgb(${color.rgb?.join(",")})`)};color:${swatchInk(color)}">${esc(color.code)}</span>` : esc(fallback);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const WORKAREA_PANELS=Object.freeze({generate:['source','generation'],edit:['color','edit','check','project'],construction:['material','build']});
export const workareaForPanel=panel=>Object.entries(WORKAREA_PANELS).find(([,panels])=>panels.includes(panel))?.[0]||'edit';
export const EDIT_OVERLAY_TOOLS=Object.freeze(['select','region','lasso','closed-lasso','selection-move','reference-eyedropper','wand','same','connected','bead','brush','eraser','fill','line','rect','ellipse','heart','diamond','star','path','text','replace']);

const canvasHint = (view) => {
  if(view.mode==='blocks')return '成像仅显示已合并的图纸；文字对象需合并后才进入成像，编辑工具会切回施工图';
  const policy = resolveScreenRenderPolicy({
    showCodes: view.showCodes,
    zoom: view.zoom,
    baseCell: 20,
    codeThreshold: view.codeVisibilityThreshold,
  });
  return view.showCodes && !policy.showCodes ? "放大以查看色号" : "拖动画布平移，滚轮缩放";
};

export function mountWorkspace(bridge) {
  // Presentation-only disclosure; tool/grid/selection stay owned by the store.
  let toolParametersOpen = false;
  let documentTransition = false;
  let openToolMenu = null;
  let selectionUI;
  const combineMode = event => selectionCombineMode(event, selectionUI?.mode());
  const combineSelection = (before, hits, mode) => { const {width,height}=bridge.getResult(); return combineSelections(before,hits,width,height,mode); };
  if (!bridge) throw new Error("缺少 Workspace Bridge");
  try {
    membershipService.init();
  } catch (error) {
    console.warn("[membership] 初始化失败；编辑功能继续保持免费可用", error);
  }
  const store = projectStore, generation = createGenerationService(bridge, store);
  const palettes = createPaletteService(bridge, store), exports = createExportService(bridge, store), editorService = createEditorService(bridge, { onHistoryChange: () => updateHistory(), setSelection: selection => store.setState({ editor: { selection } }) });
  const wrap = document.querySelector(".workspace-wrap"), grid = wrap?.querySelector(".workspace-grid");
  const $ = (selector) => wrap.querySelector(selector);
  const surfaces=createSurfaceManager({document});
  const top = wrap?.querySelector(".main-global-toolbar"), left = grid?.querySelector(".main-left-toolbar");
  const center = grid?.querySelector(".main-center-workspace"), right = grid?.querySelector(".main-right-inspector");
  if (grid?.dataset.workspaceReady) return { mounted: true, reused: true };
  if (grid?.dataset.workspaceMounting) throw new Error("工作台正在挂载");
  const missing = [
    [wrap, ".workspace-wrap"], [grid, ".workspace-grid"], [top, ".main-global-toolbar"],
    [left, ".main-left-toolbar"], [center, ".main-center-workspace"], [right, ".main-right-inspector"],
  ].filter(([node]) => !node).map(([, selector]) => selector);
  if (missing.length) throw new Error("工作台骨架不完整：" + missing.join(", "));
  grid.dataset.workspaceMounting = "true";
  grid.dataset.workspaceShell = "v3";
  // 生成尺寸的唯一自由度是「长边格数」。宽高由 长边 + 有效裁剪比例 派生，
  // 所以这里只推一个数，不推 width/height（推两个数就必然有人不守比例）。
  //
  // 用 ensureGenerationLongEdge 而不是 setGenerationLongEdge：挂载是**无条件发生**的，
  // 但尺寸依据是有条件的。无条件写 104 会把更强的证据冲掉 ——
  // 例如「先打开 222×295 的工程、再挂载工作台」会得到 104（B0.1 §6）。
  bridge.ensureGenerationLongEdge(97);
  store.setState({ canvas: { width: 97, height: 97, lockAspectRatio: false }, generation: { engine: "v2.5", algorithm: "current" } });
  document.body.classList.add("phase2-workspace");

  // 原先「更多现有工具与参数」折叠里装的是旧顶/左/右栏的控件，现已全部迁到工作台上方
  // 的 #ws-top-controls（扩展工具条 + 色号选择 + 生成参数），不再保留这个重复入口。

  // 第一行承载项目身份与项目级操作；工具及其历史操作在第二行。
  top.className = "ws-topbar";
  top.innerHTML = `<div class="ws-brand"><img src="./assets/libms-logo.png" alt="" width="34" height="34"><span><strong>LIBMS Studio</strong><small>by 时里白造物</small></span></div>
    <div class="ws-project-identity"><input class="ws-name" id="ws-project-name" aria-label="作品名称" value="未命名作品" maxlength="40" title="点击编辑作品名称"><span id="ws-project-meta">尚未创建图纸</span><span class="ws-status" id="ws-status">未开始</span></div>
    <span class="ws-topbar-spacer"></span>
    <div class="ws-history-actions" aria-label="编辑历史"><button type="button" id="ws-undo" aria-label="撤销" title="撤销，Ctrl/Cmd+Z" disabled>${workspaceIcon('undo')}</button><button type="button" id="ws-redo" aria-label="重做" title="重做，Ctrl/Cmd+Shift+Z" disabled>${workspaceIcon('redo')}</button></div>
    <details class="ws-project-menu"><summary class="ws-button" aria-label="新建或导入项目">新建 / 导入</summary><div class="ws-project-popover" role="menu"><button type="button" id="ws-new-blank" role="menuitem">新建空白图纸<small>从空白画布开始</small></button><button type="button" id="ws-import-again" role="menuitem">导入图片<small>生成新的拼豆图纸</small></button><button type="button" id="ws-import-pattern" role="menuitem">导入现成图纸<small>识别带色号的图纸图片</small></button><button type="button" id="ws-project-import" role="menuitem">打开工程<small>LIBMS / Pixler</small></button></div></details>
    <input type="file" id="ws-project-file" accept="application/json,.json,.pixler" multiple hidden>
    <button type="button" class="ws-button" id="ws-save-project">保存工程</button>
    <button type="button" class="ws-button ws-button-primary" id="ws-export" disabled>导出</button>
    <select id="ws-engine" hidden aria-label="生成引擎"><option value="v2.5">融合引擎</option></select>
    <span class="ws-membership-status" id="ws-membership-status" hidden>全部功能免费开放</span>
    <button type="button" class="ws-button" id="ws-source-open" hidden>图片预处理</button>
    <button type="button" class="ws-button ws-button-primary" id="ws-generate" hidden>重新生成</button>
    <button type="button" class="ws-button ws-button-danger" id="ws-cancel-generate" hidden>取消生成</button>
    <button type="button" class="ws-button" id="ws-legacy-retry" hidden>Legacy 重试</button>`;

  // 左轨只保留绘图工具；施工预览统一从保存与导出进入。
  left.className = "ws-rail";
  left.setAttribute("aria-label", "专业编辑工具");
  left.innerHTML = `<button type="button" class="ws-rail-collapse" id="ws-rail-collapse" aria-label="收起工具栏" title="收起工具栏">‹</button><div id="gridEditorToolbar" class="ws-grid-toolbar-host"></div>
    `;

  center.className = "ws-center";
  const oldTabs = center.querySelector(".main-view-tabs"); if (oldTabs) oldTabs.hidden = true;
  const oldPreview = center.querySelector(".preview-column"); if (oldPreview) oldPreview.classList.add("ws-old-preview");
  const importView = document.createElement("section"); importView.className = "ws-import"; importView.id = "ws-import";
  importView.innerHTML = `<div class="ws-import-inner"><p class="ws-eyebrow">创作工作台</p><h1>开始创作拼豆图纸</h1><p>选择图片自动生成，或从空白画布开始手工绘制。</p><div class="ws-start-options"><div class="ws-drop-slot"></div><div class="ws-blank-start"><strong>＋ 新建空白图纸</strong><label>尺寸<select id="ws-blank-size"><option value="52,52">52 × 52</option><option value="78,78">78 × 78</option><option value="104,104">104 × 104</option><option value="custom">自定义</option></select></label><div class="ws-blank-custom"><input id="ws-blank-width" type="number" min="1" max="1000" value="52" aria-label="空白图纸宽度"><span>×</span><input id="ws-blank-height" type="number" min="1" max="1000" value="52" aria-label="空白图纸高度"></div><button type="button" id="ws-blank-start">创建空白图纸</button></div></div><span>图片只在本地浏览器处理</span></div>`;
  const oldUpload = document.querySelector("#upload-zone"); importView.querySelector(".ws-drop-slot").append(oldUpload);
  importView.querySelector("#ws-blank-size").addEventListener("change", (event) => {
    if (event.target.value==="custom") return;
    const [width,height]=event.target.value.split(",");
    importView.querySelector("#ws-blank-width").value=width;
    importView.querySelector("#ws-blank-height").value=height;
  });
  importView.querySelector("#ws-blank-start").addEventListener("click", async () => {
    try {
      await createBlankCanvasDocument({
        width: importView.querySelector("#ws-blank-width").value,
        height: importView.querySelector("#ws-blank-height").value,
      });
    } catch (error) { notify(error.message); }
  });
  const canvas = document.createElement("section"); canvas.className = "ws-canvas-area"; canvas.id = "ws-canvas-area";
  canvas.innerHTML = `<div class="ws-canvas-well" id="ws-canvas-well" role="img" aria-label="当前拼豆作品画布"><div class="ws-canvas-layers" id="ws-canvas-layers"></div><canvas id="ws-source-canvas" class="ws-source-canvas" aria-label="原图裁剪画布" hidden></canvas></div><div class="ws-canvas-stats" id="ws-canvas-stats"><span>已使用颜色</span> <strong id="ws-stats-colors">0</strong> <span>种</span> <i aria-hidden="true">/</i> <strong id="ws-stats-beads">0</strong> <span>颗</span></div>
    <!-- Stage B2 §6：生成前的背景预检条。
         开启「去除纯色背景」后不直接静默应用 —— 先在这里给出结论，
         由用户选 [应用] / [保留背景]。结论来自 services/background-preview-service.mjs，
         真实判定仍在生成时由 background-reliability.mjs 重跑。 -->
    <div class="ws-bg-preview" id="ws-bg-preview" role="status" hidden>
      <span class="ws-bg-preview-text" id="ws-bg-preview-text">—</span>
      <span class="ws-bg-preview-actions">
        <button type="button" class="ws-button ws-button-primary" id="ws-bg-preview-apply">应用</button>
        <button type="button" class="ws-button" id="ws-bg-preview-keep">保留背景</button>
        <button type="button" class="ws-button" id="ws-bg-preview-dismiss" hidden>知道了</button>
      </span>
    </div><p class="ws-canvas-hint" id="ws-canvas-hint"></p>`;
  center.append(importView, canvas);
  // 底部工具坞：左=画布工具，中=视图与缩放，右=主操作。严格单行不换行。
  // 原先浮在画布上方 top:12px 的工具条会盖住画布抢点击，这里改为常驻底栏。
  const dock = document.createElement("nav"); dock.className = "ws-dock"; dock.setAttribute("aria-label", "画布工具坞");
  // 视图按钮只保留「施工图」：成像(blocks)/拼豆(beads) 已移除，「原图」在下方按需删除。
  // 「对照」不再只是按住看原图 —— 没有对照图时它承担「上传照片当对照图」的入口（见 compare 处理）。
  dock.innerHTML = `<div class="ws-dock-view" id="ws-dock-view">
      <div class="ws-view-modes">${[["pattern","施工图"]].map(([id,name])=>`<button type="button" data-ws-view="${id}">${name}</button>`).join("")}<button type="button" id="ws-compare" title="按住临时看原图">对照</button></div>
      <div class="ws-view-toggles"><label><input type="checkbox" id="ws-grid">网格</label><label><input type="checkbox" id="ws-codes">色号</label></div>
    </div>
    <div class="ws-dock-actions">
      <button type="button" class="ws-button" id="ws-making" disabled>开始拼</button>
    </div>`;
  wrap.append(dock);
  const viewBar = dock.querySelector("#ws-dock-view");

  right.className = "ws-inspector";
  // Stage C0 §2/§3：右栏按产品层级重排 —— 作品 / 图片 / 生成 / 色彩 / 编辑 / 检查 / 材料。
  //   · 新增「生成」：承载 8 个生成模式。改之前模式卡挂在「色彩」面板里，
  //     而 6 个 tab 里没有一个叫「生成」—— 用户只能靠猜「色彩」才找得到模式入口
  //     （实测：只有 color tab 能把它从 display:none 里露出来）。
  //   · 「库存」→「材料」：语义从「只读台账」扩到「本作品用豆 + 底板 + 采购」。
  //     库存面板本身的能力（扣料 / OCR 录入 / CSV / 缺货 / 单色号明细）一个都没删，
  //     它现在是「材料」面板里的一节。
  const INSPECTOR_TABS = [["project", "作品"], ["source", "图片调整"], ["generation", "生成设置"], ["color", "色彩"], ["edit", "对象"], ["check", "检查修复"], ["material", "备料库存"], ["build", "施工分区"]];
  right.innerHTML = `<div class="ws-side-tabs" role="tablist" aria-label="右栏分组">${INSPECTOR_TABS.map(([id, name]) => `<button type="button" role="tab" data-ws-panel="${id}">${name}</button>`).join("")}</div>
    <div class="ws-inspector-head"><strong id="ws-inspector-title">作品</strong><small id="ws-inspector-subtitle">当前设计</small></div>
    <div class="ws-inspector-scroll">
      <section class="ws-panel" data-ws-inspector="build">
        <button type="button" class="ws-button ws-wide" id="ws-build-return">返回编辑</button>
        <div class="ws-section-title">分割区块</div>
        <p class="ws-note">把图纸切成若干块，一次只拼一块。</p>
        <div class="ws-stepper"><button type="button" data-ws-block="dec" aria-label="减少区块">−</button><output id="ws-block-count">1</output><button type="button" data-ws-block="inc" aria-label="增加区块">+</button></div>
        <p class="ws-note" id="ws-block-advice">—</p>
        <div class="ws-section-title">区块切换</div>
        <div class="ws-block-map" id="ws-block-map" role="group" aria-label="区块切换"></div>
        <div class="ws-block-arrows"><button type="button" data-ws-block="prev" aria-label="上一区块">←</button><button type="button" data-ws-block="next" aria-label="下一区块">→</button></div>
        <div class="ws-section-title">颜色切换，当前区块</div>
        <div class="ws-block-colors" id="ws-block-colors" role="group" aria-label="当前区块颜色"></div>
        <div class="ws-block-arrows"><button type="button" data-ws-color="prev" aria-label="上一颜色">↑</button><button type="button" data-ws-color="next" aria-label="下一颜色">↓</button></div>
        <div class="ws-readout" id="ws-build-focus">—</div>
        <button type="button" class="ws-button ws-wide" id="ws-build-reset">显示全部</button>
      </section>
      <section class="ws-panel" data-ws-inspector="project"><div class="ws-section-title">拼豆规格</div><label class="ws-field">单豆直径<select id="ws-bead-size"><option value="2.6">小豆，2.6 mm</option><option value="5">大豆，5.0 mm</option></select></label><div class="ws-readout" id="ws-physical-size">—</div><div class="ws-section-title">已有作品</div><div class="ws-project-gallery-slot"></div></section>
      <section class="ws-panel" data-ws-inspector="source"><div class="ws-section-title">原图调整</div><p class="ws-note">在中央原图拖动裁剪。原文件不变，应用后重新生成图纸。</p><label class="ws-field">裁剪比例<select id="ws-source-ratio"><option value="free">自由</option><option>1:1</option><option>4:3</option><option>3:4</option><option>16:9</option><option>9:16</option></select></label><div class="ws-source-buttons"><button type="button" data-ws-source-rotate="-90">左转 90°</button><button type="button" data-ws-source-rotate="90">右转 90°</button><button type="button" data-ws-source-flip="flipX">水平翻转</button><button type="button" data-ws-source-flip="flipY">垂直翻转</button><button type="button" id="ws-source-pick-mode">原图取色</button></div><div id="ws-source-sample" class="ws-source-sample"></div><div class="ws-section-title">画面调整</div>${[["brightness","亮度",-100,100,1,0,""],["contrast","对比度",-100,100,1,0,""],["saturation","饱和度",-100,100,1,0,""],["hue","色相",-180,180,1,0,"整体旋转色相；灰色不受影响。"],["gamma","Gamma",0.2,3,0.05,1,"亮部与暗部的曲线；1.00 为原样。"],["sharpen","锐化",0,100,1,0,""]].map(([key,label,min,max,step,def,hint])=>`<label class="ws-source-slider"${hint?` title="${hint}"`:""}>${label}<span id="ws-source-${key}-value">${key==="gamma"?Number(def).toFixed(2):def}</span><input type="range" data-ws-source-adjust="${key}" min="${min}" max="${max}" step="${step}" value="${def}"></label>`).join("")}<div class="ws-section-title">扩展画布</div><div class="ws-expand-grid">${["top","bottom","left","right"].map((side)=>`<label>${{top:"上",bottom:"下",left:"左",right:"右"}[side]}<input type="number" data-ws-source-expand="${side}" min="0" max="500" value="0"></label>`).join("")}</div><label class="ws-field">背景色<input id="ws-source-background" type="color" value="#ffffff"></label><div class="ws-section-title">处理后预览</div><canvas id="ws-source-preview" class="ws-source-preview" aria-label="处理后图片预览"></canvas><div id="ws-source-size" class="ws-note"></div><div class="ws-source-buttons"><button type="button" id="ws-source-reset">恢复原图</button><button type="button" class="ws-button-primary" id="ws-source-apply">应用并生成</button></div></section>
      <section class="ws-panel" data-ws-inspector="generation">
        <div class="ws-section-title">生成尺寸</div>
        <p class="ws-note">宽高按原图有效比例联动，调整后自动更新图纸。「收缩空白边距」只作用于当前图纸，重新生成会按源图重新派生。</p>
        <div class="ws-top-size ws-size-block">
          <span class="ws-top-size-label">长边</span>
          <div class="ws-size-chips" id="ws-size-chips" role="group" aria-label="长边预设（格）">
            <button type="button" class="ws-size-chip ws-size-chip-auto" data-size="auto" title="按像素倍数识别结果自动定长边">自动</button>
            <button type="button" class="ws-size-chip" data-size="52" title="长边 52 格">52</button>
            <button type="button" class="ws-size-chip" data-size="78" title="长边 78 格">78</button>
            <button type="button" class="ws-size-chip" data-size="104" title="长边 104 格">104</button>
          </div>
          <div class="ws-size-slider" id="ws-size-controls" role="group" aria-label="长边（格）：滑杆、数字输入、滚轮、方向键">
            <output id="ws-size-value" for="ws-size-range" aria-live="polite" title="派生尺寸（宽 × 高）"><strong>—</strong><span>×</span><strong>—</strong></output>
            <input id="ws-size-range" type="range" min="10" max="500" step="1" value="104" aria-label="图纸长边（格）">
            <input id="ws-size-number" type="number" min="10" max="500" step="1" value="104" aria-label="图纸长边格数（可直接输入）">
          </div>
          <button type="button" class="ws-button ws-size-apply" id="ws-size-apply">应用尺寸</button>
          <span class="ws-size-authority" id="ws-size-authority" role="status" hidden></span>
          <span class="ws-size-tier" id="ws-size-tier" role="status" hidden></span>
        </div>
        <div class="ws-trim-row" id="ws-trim-row" hidden>
          <span class="ws-trim-readout" id="ws-trim-readout" role="status">四周空白：—</span>
          <div class="ws-trim-actions" role="group" aria-label="收缩空白边距">
            <button type="button" class="ws-button" data-trim-margin="0">紧凑</button>
            <button type="button" class="ws-button" data-trim-margin="1">留 1 格</button>
            <button type="button" class="ws-button" data-trim-margin="2">留 2 格</button>
          </div>
        </div>
        <div class="ws-section-title">生成参数</div>
        <div id="generationPanel"></div>
        <div class="ws-section-title">生成状态</div>
        <div class="ws-readout" id="ws-generation-status" role="status">尚未生成</div>
      </section>
      <section class="ws-panel" data-ws-inspector="color">
        <div id="ws-brand-selector">
        <div class="ws-section-title">色卡</div>
        <label class="ws-field" hidden>品牌<select id="ws-brand"></select></label>
        <label class="ws-field" hidden>色数<select id="ws-palette-size"></select></label>
        <div id="ws-brand-cards"></div>
        </div>
        <details class="ws-reduction-panel" id="ws-reduction-panel"><summary>智能降色，预览后应用</summary>
          <p class="ws-note">只合并现有豆色，不改变尺寸；先预览，再决定应用。</p>
          <label>目标色数<input type="range" id="ws-reduction-range" min="1" max="24" value="24"><output id="ws-reduction-target">24</output></label>
          <div class="ws-reduction-status" id="ws-reduction-status" role="status">拖动滑杆预览当前作品。</div>
          <canvas id="ws-reduction-preview" hidden></canvas>
          <div class="ws-reduction-actions"><button type="button" class="ws-button" id="ws-reduction-reset">恢复预览</button><button type="button" class="ws-button" id="ws-reduction-apply" disabled>应用，可撤销</button></div>
        </details>
        <div class="ws-section-title">完整真实色盘</div>
        <div class="ws-current-color-summary" id="ws-palette-current">当前颜色：未选择</div>
        <input id="ws-color-search" type="search" placeholder="搜索色号，H7 / H07" aria-label="搜索色号">
        <div class="ws-picker-count" id="ws-picker-count">—</div>
        <!-- §21：5 个「选一个色号」的控件共用这一份色号清单。
             旧版每个控件各持一份完整色板 <select>，优肯 418 色 = 5 × 418 = 2090 个 <option>，
             而且每次 paint 全部重建。现在只存在一份，且按色板签名缓存、不随 paint 重建。 -->
        <datalist id="ws-palette-datalist"></datalist>
        <div id="ws-palette-categories" class="ws-palette-categories"></div>
        <div id="ws-recent-colors" class="ws-recent-colors"></div>
        <div id="ws-bead-picker" class="ws-bead-picker"></div>
        <div class="ws-readout" id="ws-used-colors">尚未生成</div>
        <div class="ws-section-title">用色统计</div>
        <div class="ws-usage-head">
          <span id="ws-usage-summary">尚未生成</span>
          <div class="ws-usage-sort" role="group" aria-label="用色统计排序">
            <button type="button" data-ws-usage-sort="count-desc" class="active">数量↓</button>
            <button type="button" data-ws-usage-sort="count-asc">数量↑</button>
            <button type="button" data-ws-usage-sort="code">色号</button>
            <button type="button" data-ws-usage-sort="hue">色相</button>
          </div>
        </div>
        <div class="ws-usage-strip" id="ws-usage-strip" role="list"></div>
        <div class="ws-usage-actions" id="ws-usage-actions" hidden>
          <span id="ws-usage-current" class="ws-usage-current">未选择颜色</span>
        </div>
        <div class="ws-usage-similar" id="ws-usage-similar-list" hidden></div>
        <div class="ws-section-title">色彩优化</div>
        <div class="ws-color-optimization" role="group" aria-label="色彩优化">
          <button type="button" id="ws-color-auto-optimize">自动优化</button>
          <button type="button" id="ws-color-manual-merge">手动合并</button>
          <button type="button" id="ws-color-cleanup">清理杂点</button>
        </div>
        <div id="ws-manual-merge-panel" hidden>
          <label class="ws-field">选择来源色（可多选）<select id="ws-merge-sources" multiple size="5" hidden></select></label>
          <div id="ws-merge-source-colors" role="group" aria-label="选择来源色（可多选）" style="display:flex;flex-wrap:wrap;gap:8px;max-height:180px;overflow:auto"></div>
          <label class="ws-field">合并为<input id="ws-merge-target" list="ws-palette-datalist" placeholder="输入色号"></label>
          <p class="ws-note" id="ws-merge-impact">请选择来源色和目标色。</p>
          <button type="button" class="ws-button ws-wide" id="ws-merge-confirm">确认合并</button>
        </div>
        <div class="ws-section-title">全局换色</div>
        <label class="ws-field">来源色号<input id="ws-replace-from" type="text" placeholder="H07"></label>
        <label class="ws-field">替换为<input id="ws-replace-to" type="text" placeholder="A03"></label>
        <p class="ws-note" id="ws-replace-impact">选择来源色后显示影响颗数。</p>
        <button type="button" class="ws-button ws-wide" id="ws-replace-confirm">确认替换</button>
      </section>
      <section class="ws-panel" data-ws-inspector="edit"><div class="ws-editor-group"><div class="ws-section-title">工具属性</div><div id="ws-tool-details" class="ws-cell-details">选择工具，点击查看单豆</div><label class="ws-source-slider">笔宽<span id="ws-brush-size-value">1</span><input type="range" id="ws-brush-size" min="1" max="9" step="2" value="1" aria-label="画笔大小（格）"></label><label class="ws-source-slider">擦除宽度<span id="ws-eraser-size-value">1</span><input type="range" id="ws-eraser-size" min="1" max="9" step="2" value="1" aria-label="擦除大小（格）"></label><label class="ws-switch-row"><input type="checkbox" id="ws-shape-filled"> 形状实心（矩形 / 圆形）</label><label class="ws-source-slider">魔棒容差<span id="ws-wand-tolerance-value">12</span><input type="range" id="ws-wand-tolerance" min="0" max="100" value="12"></label></div><div class="ws-editor-group"><div class="ws-section-title">选中对象</div><div id="ws-cell-details" class="ws-cell-details">点击画布或对象列表进行选择。</div><div id="ws-text-objects" class="ws-text-objects"></div><div id="textPanel" class="ws-text-panel"></div><div id="qrPanel" class="ws-qr-panel"></div></div><div class="ws-editor-group"><div class="ws-section-title">选区动作</div><div class="ws-selection-actions"><button type="button" id="ws-erase-selection">擦除选区</button><button type="button" id="ws-clear-selection">清除选择</button></div><div class="ws-selection-actions"><button type="button" id="ws-selection-move">移动</button><button type="button" id="ws-copy-selection">复制</button><button type="button" id="ws-cut-selection">剪切</button><button type="button" id="ws-paste-selection">粘贴</button></div><div class="ws-selection-actions"><button type="button" id="ws-invert-selection">反选</button><button type="button" id="ws-select-all">全选</button></div><div id="ws-history-label" class="ws-note"></div></div><div class="ws-editor-group"><div class="ws-section-title">对称绘制</div><label class="ws-field">模式<select id="ws-symmetry-mode"><option value="none">关闭</option><option value="vertical">左右对称</option><option value="horizontal">上下对称</option><option value="both">双向对称</option></select></label><div class="ws-selection-actions"><label>左右轴<input id="ws-symmetry-axis-x" type="number" step="0.5"></label><label>上下轴<input id="ws-symmetry-axis-y" type="number" step="0.5"></label></div></div><div class="ws-editor-group"><div class="ws-section-title">参考底图</div><p class="ws-note">独立参考对象，不写入图纸与导出。</p><div class="ws-source-buttons"><button type="button" id="ws-ref-pick">添加 / 替换</button><button type="button" id="ws-ref-clear">删除</button></div><input type="file" id="ws-ref-file" accept="image/*" hidden><label class="ws-switch-row"><input type="checkbox" id="ws-ref-visible" checked> 显示参考图</label><label class="ws-source-slider">透明度<span id="ws-ref-opacity-value">40%</span><input type="range" id="ws-ref-opacity" min="0" max="100" value="40"></label><label class="ws-field">显示<select id="ws-ref-display"><option value="normal">正常</option><option value="reference-only">只看原图</option><option value="grid-only">只看图纸</option></select></label><label class="ws-field">适配<select id="ws-ref-fit"><option value="contain">完整适应</option><option value="cover">铺满裁切</option><option value="stretch">精确对齐（拉伸）</option></select></label><label class="ws-field">质量<select id="ws-ref-smoothing"><option value="smooth">平滑</option><option value="pixelated">像素</option></select></label><label class="ws-source-slider">参考图缩放<span id="ws-ref-scale-value">100%</span><input type="range" id="ws-ref-scale" min="25" max="200" value="100"></label><div class="ws-selection-actions"><button type="button" id="ws-ref-adjust">调整位置</button><button type="button" id="ws-ref-reset">重新适配</button></div></div><button type="button" class="ws-button ws-wide" id="ws-open-editor" disabled hidden>打开原画板</button></section>
      <section class="ws-panel" data-ws-inspector="check"><div class="ws-section-title">真实检查结果</div><div id="ws-check-results" class="ws-check-results">生成后显示可验证的尺寸、色数与结构报告。</div></section>
      <section class="ws-panel" data-ws-inspector="material">
        <div class="ws-section-title">本作品用豆</div>
        <div class="ws-readout" id="ws-material-total">尚未生成图纸</div>
        <div class="ws-material-list" id="ws-material-list"></div>
        <div class="ws-section-title">底板与采购</div>
        <div class="ws-readout" id="ws-material-boards">—</div>
        <p class="ws-note" id="ws-material-note">按当前图纸精确统计，用于备料与补货；不含损耗余量。</p>
        <div class="ws-section-title">豆子库存</div>
        <div id="inventoryPanel"></div>
      </section>
    </div>`;
  const editPanel = right.querySelector('[data-ws-inspector="edit"]');
  const projectPanel = right.querySelector('[data-ws-inspector="project"]');
  projectPanel?.insertAdjacentHTML("beforeend", `<div class="ws-editor-group ws-resize-panel"><div class="ws-section-title">图纸尺寸</div><div class="ws-resize-current"><strong id="ws-resize-current">104 × 104</strong><span id="ws-resize-kind">自定义</span></div><button type="button" class="ws-button ws-wide" id="ws-resize-open">调整尺寸</button></div><div class="ws-editor-group"><div class="ws-section-title">崩溃恢复</div><p class="ws-note" id="ws-draft-status">编辑后自动保存本地草稿。</p><div class="ws-selection-actions" id="ws-draft-actions" hidden><button type="button" id="ws-draft-restore">恢复</button><button type="button" id="ws-draft-discard">放弃</button></div></div>`);
  const resizeDialog=document.createElement("dialog");resizeDialog.className="ws-resize-dialog";resizeDialog.id="ws-resize-dialog";
  const resizeAnchors=["top-left","top","top-right","left","center","right","bottom-left","bottom","bottom-right"],resizeAnchorLabels=["左上","上中","右上","左中","居中","右中","左下","下中","右下"];
  resizeDialog.innerHTML=`<form method="dialog" class="ws-resize-card"><div class="ws-resize-head"><div><strong>调整图纸尺寸</strong><small id="ws-resize-from">当前：104 × 104</small></div><button value="cancel" aria-label="关闭">×</button></div><div class="ws-resize-body"><div class="ws-section-title">目标尺寸</div><div class="ws-selection-actions"><label>宽<input id="ws-resize-width" type="number" min="1" max="1000" value="104"></label><span>×</span><label>高<input id="ws-resize-height" type="number" min="1" max="1000" value="104"></label></div><div class="ws-resize-presets"><button type="button" data-resize-preset="52">52×52</button><button type="button" data-resize-preset="78">78×78</button><button type="button" data-resize-preset="104">104×104</button><span>自定义</span></div><fieldset class="ws-resize-modes"><legend>模式</legend><label><input type="radio" name="ws-resize-mode" value="canvas" checked> 调整图纸</label><label><input type="radio" name="ws-resize-mode" value="pattern"> 缩放图案</label></fieldset><div id="ws-resize-anchor-wrap"><div class="ws-section-title">锚点</div><div class="ws-anchor-grid" role="radiogroup" aria-label="九宫格锚点">${resizeAnchors.map((anchor,index)=>`<label title="${resizeAnchorLabels[index]}"><input type="radio" name="ws-resize-anchor" value="${anchor}"${anchor==="center"?" checked":""}><span></span></label>`).join("")}</div></div><p class="ws-resize-warning" id="ws-resize-summary">调整图纸不会重新匹配颜色。</p></div><div class="ws-resize-foot"><button value="cancel">取消</button><button type="button" class="ws-button-primary" id="ws-resize-apply">确认调整</button></div></form>`;
  resizeDialog.querySelectorAll('[data-resize-preset]').forEach(button=>{
    const edge=button.dataset.resizePreset;button.textContent=`${edge}²`;
    button.setAttribute('aria-label',`${edge} × ${edge} 格`);
  });
  wrap.append(resizeDialog);
  const symmetryControls = editPanel?.querySelector("#ws-symmetry-mode")?.closest(".ws-editor-group");
  symmetryControls?.insertAdjacentHTML("beforeend", `<label class="ws-switch-row"><input id="ws-symmetry-guides" type="checkbox" checked> 显示对称轴</label><p class="ws-note">对称绘制只影响新的画笔与橡皮笔画；镜像仅在导出中设置，不改变当前图纸。</p>`);
  const outlineControls=document.createElement("div");outlineControls.className="ws-outline-controls";
  outlineControls.innerHTML=`<div class="ws-section-title">结构描边</div>
    <label class="ws-field">来源<select id="ws-outline-source"><option value="artwork">整个作品（自动）</option><option value="component">当前连通区域</option><option value="palette">全图当前颜色</option><option value="selection">选区内容</option></select></label>
    <label class="ws-field">位置<select id="ws-outline-position"><option value="inner">内描边（替换最外层豆格）</option><option value="outer">外描边（向外增加豆格）</option></select></label>
    <label class="ws-field">描边颜色<input id="ws-outline-target" list="ws-palette-datalist" placeholder="输入色号"></label>
    <div class="ws-selection-actions"><label>厚度 <select id="ws-outline-thickness"><option>1</option><option>2</option><option>3</option></select></label><label>邻域 <select id="ws-outline-connectivity"><option value="4">4 邻域</option><option value="8">8 邻域</option></select></label></div>
    <label class="ws-switch-row"><input id="ws-outline-holes" type="checkbox"> 包含内部孔洞</label>
    <label class="ws-switch-row" title="勾选后，紧贴描边范围的已有颜色会被描边色替换；不勾则只描空白处，被已有颜色挡住的位置不落色"><input id="ws-outline-overwrite" type="checkbox" checked> 覆盖周边颜色</label>
    <button type="button" class="ws-button ws-wide" id="ws-outline-preview">预览描边</button><p class="ws-note" id="ws-outline-summary">选好描边色号后点「预览描边」，内描边会替换作品最外层已有豆格，不增加豆格或改变尺寸。</p>
    <div class="ws-selection-actions"><button type="button" id="ws-outline-apply" disabled>应用</button><button type="button" id="ws-outline-cancel" disabled>取消</button></div>`;
  symmetryControls?.before(outlineControls);
  const colorInspector = document.createElement("div");
  colorInspector.className = "ws-current-color";
  colorInspector.innerHTML = `<div class="ws-section-title">当前颜色</div>
    <div class="ws-current-color-summary" id="ws-current-color-summary">点击画布中的拼豆格子识别颜色</div>
    <label class="ws-switch-row"><input id="ws-same-color-highlight" type="checkbox" disabled> 同色高亮：开启</label>
    <div class="ws-section-title">选区颜色</div>
    <div class="ws-note" id="ws-selection-palette-summary">框选区域后显示颜色统计。</div>
    <div class="ws-palette-diagnostic-list" id="ws-selection-palette-list"></div>
    <div class="ws-section-title">相近颜色</div>
    <div class="ws-palette-suggestions" id="ws-similar-colors"><span class="ws-note">选择当前颜色后显示推荐。</span></div>
    <label class="ws-field">选择替换色<input id="ws-current-color-target" list="ws-palette-datalist" placeholder="输入色号" disabled></label>
    <div class="ws-note" id="ws-current-color-impact">选择当前颜色后显示替换数量。</div>
    <label class="ws-switch-row"><input id="ws-local-recolor-preview" type="checkbox" disabled>预览局部换色</label>
    <div class="ws-selection-actions"><button type="button" id="ws-selection-color-replace" disabled>仅选区替换</button><button type="button" id="ws-current-color-replace" disabled>全局替换</button></div>
    <div class="ws-section-title">色阶</div>
    <div class="ws-note">暗 ← <span id="ws-ramp-base-label">选择一个基础色</span> → 亮</div>
    <div class="ws-palette-suggestions" id="ws-color-ramp"></div>
    <label class="ws-field">级数<select id="ws-ramp-size"><option value="3">3 级</option><option value="5" selected>5 级</option><option value="7">7 级</option></select></label>
    <div class="ws-selection-actions"><button type="button" id="ws-ramp-regenerate">重新生成</button><button type="button" id="ws-ramp-remove-level">移除当前级</button></div>
    <label class="ws-field">替换当前级<input id="ws-ramp-level-target" list="ws-palette-datalist" placeholder="输入色号"></label>
    <label class="ws-field">绘制方式<select id="ws-ink-mode"><option value="normal">普通</option><option value="darker">加深</option><option value="lighter">提亮</option></select></label>
    <div class="ws-section-title">低频颜色</div>
    <label class="ws-field">诊断阈值<select id="ws-rare-threshold"><option value="3">≤ 3 颗</option><option value="5" selected>≤ 5 颗</option><option value="10">≤ 10 颗</option></select></label>
    <div class="ws-palette-diagnostic-list" id="ws-rare-colors"></div>
    <div class="ws-section-title">结构诊断</div>
    <div class="ws-diagnostic-counts" id="ws-diagnostic-counts"></div>
    <label class="ws-field">问题分类<select id="ws-diagnostic-category"><option value="all">全部</option><option value="rare-color">低频颜色</option><option value="isolated-pixel">孤立像素</option><option value="tiny-region">微小区域</option><option value="edge-contamination" selected>边缘污染</option></select></label>
    <label class="ws-field">严重程度<select id="ws-diagnostic-severity"><option value="all">全部</option><option value="high">高</option><option value="medium">中</option><option value="low">低</option></select></label>
    <label class="ws-field">微小区域阈值<select id="ws-tiny-threshold"><option value="3">≤ 3 颗</option><option value="5">≤ 5 颗</option><option value="8">≤ 8 颗</option></select></label>
    <label class="ws-switch-row"><input id="ws-diagnostic-overlay" type="checkbox"> 显示诊断标记</label>
    <div class="ws-inspection" id="ws-inspection">
      <div class="ws-inspection-head"><strong id="ws-inspection-title">问题巡检</strong><button type="button" id="ws-inspection-toggle">开始巡检</button></div>
      <div class="ws-note" id="ws-inspection-current">当前没有可巡检的问题。</div>
      <div class="ws-inspection-row"><button type="button" id="ws-inspection-prev">上一项</button><span id="ws-inspection-status">0 / 0</span><button type="button" id="ws-inspection-next">下一项</button></div>
      <div class="ws-inspection-row"><button type="button" id="ws-inspection-cell-prev">上一个位置</button><span id="ws-inspection-cell-status">0 / 0</span><button type="button" id="ws-inspection-cell-next">下一个位置</button></div>
    </div>
    <div class="ws-section-title">修复建议</div>
    <div class="ws-repair-card" id="ws-repair-card">
      <div class="ws-note" id="ws-repair-current">选择一个可修复问题后显示建议。</div>
      <label class="ws-field">选择其他颜色<input id="ws-repair-target" list="ws-palette-datalist" placeholder="留空＝用建议颜色"></label>
      <div class="ws-repair-actions"><button type="button" id="ws-repair-preview">预览</button><button type="button" id="ws-repair-apply">采用建议</button><button type="button" id="ws-repair-ignore">忽略</button></div>
      <button type="button" id="ws-repair-cancel-preview" hidden>取消预览</button>
    </div>
    <div class="ws-repair-queue">
      <div class="ws-repair-counts" id="ws-repair-counts">高 0，中 0，低 0，冲突 0</div>
      <div class="ws-repair-actions"><button type="button" id="ws-repair-review-high">审核高置信</button><button type="button" id="ws-repair-review-all">逐项审核</button></div>
      <button type="button" class="ws-button ws-wide" id="ws-repair-apply-high">应用全部高置信建议</button>
    </div>`;
  symmetryControls?.before(colorInspector);
  let activeRampIndex = -1;
  let rampCachePalette = null, rampMetricCache = null;
  const rampCache = () => {
    const palette = editorService.getPaletteColors();
    if (palette !== rampCachePalette) { rampCachePalette = palette; rampMetricCache = createPaletteMetricCache(palette); }
    return { palette, cache: rampMetricCache };
  };
  const pixelPerfectControl = document.createElement("label");
  pixelPerfectControl.className = "ws-switch-row";
  pixelPerfectControl.title = "修整一格宽线条转角处的多余豆格，仅笔宽为 1 时可用";
  pixelPerfectControl.innerHTML = '<input type="checkbox" id="ws-pixel-perfect" checked> 像素完美';
  right.querySelector("#ws-brush-size")?.closest("label")?.after(pixelPerfectControl);
  const gallery = document.querySelector(".gallery-section"); if (gallery) right.querySelector(".ws-project-gallery-slot").append(gallery);

  // Fixed-height context row: existing generation controls live on the left,
  // tool options replace them in edit mode; zoom remains on the right.
  const topControls = document.createElement("section");
  topControls.className = "ws-top-controls";
  topControls.id = "ws-top-controls";
  topControls.setAttribute("aria-label", "工具参数、生成设置与视图缩放");
  topControls.innerHTML = `<div id="ws-tool-options"><strong id="ws-context-tool-label">工具</strong><div class="ws-context-group" data-tools="select region same connected wand"><label>选择方式<select id="ws-context-selection-type"><option value="select">单格查看</option><option value="region">矩形选区</option><option value="same">全部同色</option><option value="connected">连续同色</option><option value="wand">相近色区域</option></select></label></div><div class="ws-context-group" id="ws-context-text" data-tools="text"><span id="ws-context-text-summary">文字对象属性</span><button type="button" id="ws-context-text-properties">对象属性</button></div><div class="ws-context-group" id="ws-context-qr" data-tools="qr"><span id="ws-context-qr-summary">二维码对象属性</span></div></div><div id="zoomControls" class="ws-top-zoom"></div>`;
  const textContextControls=document.createElement("div");textContextControls.id="ws-context-text-controls";textContextControls.className="ws-text-context-controls";textContextControls.style.display="contents";topControls.querySelector("#ws-context-text").append(textContextControls);
  const selectionType=topControls.querySelector('#ws-context-selection-type');
  selectionType.options[1].after(new Option('涂选','lasso'));
  selectionType.append(new Option('套索','closed-lasso'));
  selectionType.append(new Option('移动选区','selection-move'));
  selectionType.append(new Option('参考图吸管','reference-eyedropper'));
  selectionType.closest('[data-tools]').dataset.tools+=' lasso closed-lasso selection-move reference-eyedropper';
  selectionType.closest('[data-tools]').dataset.menu='selection';
  selectionType.title='涂选：按住鼠标扫过豆格立即选中，可多次叠加；Esc 取消本次涂选';
  const selectionButtons=document.createElement('div');
  selectionButtons.id='ws-selection-buttons';selectionButtons.className='ws-icon-tool-options';selectionButtons.setAttribute('role','group');selectionButtons.setAttribute('aria-label','选择工具');
  const selectionIcons={select:'eye',region:'marquee',lasso:'lasso',same:'swatch',connected:'layers',wand:'wand','closed-lasso':'lasso','selection-move':'moveT','reference-eyedropper':'dropper'};
  for(const option of selectionType.options){const button=document.createElement('button');button.type='button';button.dataset.selectionTool=option.value;button.title=option.text;button.setAttribute('aria-label',option.text);button.setAttribute('aria-pressed',String(option.value==='select'));button.innerHTML=`<span class="ws-context-icon" aria-hidden="true">${workspaceIcon(selectionIcons[option.value]||'marquee')}</span><span class="ws-tool-option-label">${option.text}</span>`;selectionButtons.append(button);}
  selectionType.closest('label').hidden=true;
  selectionType.closest('[data-tools]').append(selectionButtons);
  const shapeButtons=document.createElement('div');shapeButtons.id='ws-shape-buttons';shapeButtons.className='ws-icon-tool-options';shapeButtons.dataset.menu='shape';shapeButtons.dataset.tools='line rect ellipse heart diamond star path';shapeButtons.setAttribute('role','group');shapeButtons.setAttribute('aria-label','形状工具');
  for(const [id,label,icon] of [['line','直线','line'],['rect','矩形','rect'],['ellipse','圆形','ellipse'],['heart','心形','heart'],['diamond','菱形','diamond'],['star','五角星','star']]){const button=document.createElement('button');button.type='button';button.dataset.tool=id;button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');button.innerHTML=`<span class="ws-context-icon" aria-hidden="true">${id==='heart'||id==='diamond'||id==='star'?`<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">${id==='heart'?'<path d="M16 28 4.5 16.5C-1 10.7 7 2 14 7.5l2 1.7 2-1.7C25 2 33 10.7 27.5 16.5L16 28Z"/>':id==='diamond'?'<path d="M16 3 29 16 16 29 3 16Z"/>':'<path d="m16 3 4 8.2 9 .9-6.6 6.1 1.8 8.8-8.2-4.5-8.2 4.5 1.8-8.8L3 12.1l9-.9L16 3Z"/>'}</svg>`:workspaceIcon(icon)}</span><span class="ws-tool-option-label">${label}</span>`;shapeButtons.append(button);}
  const pathShapeButton = document.createElement("button");
  pathShapeButton.type = "button";
  pathShapeButton.dataset.tool = "path";
  pathShapeButton.title = "路径";
  pathShapeButton.setAttribute("aria-label", "路径");
  pathShapeButton.setAttribute("aria-pressed", "false");
  pathShapeButton.innerHTML = `<span class="ws-context-icon" aria-hidden="true">${PATH_TOOL_ICON}</span><span class="ws-tool-option-label">路径</span>`;
  shapeButtons.prepend(pathShapeButton);
  topControls.querySelector('#ws-tool-options').append(shapeButtons);
  const pathControls = document.createElement("div");
  pathControls.className = "ws-context-group ws-path-controls";
  pathControls.dataset.tools = "path";
  pathControls.title = "单击画布放点，单击线段插点，拖动圆点调弧";
  pathControls.hidden = true;
  pathControls.innerHTML = `<span>点击线段加点，拖动圆点调弧</span><button type="button" data-path-delete disabled>删除点</button><button type="button" data-path-straighten hidden>拉直</button><button type="button" data-path-cancel disabled>取消</button><button type="button" data-path-apply disabled>确认落格</button>`;
  topControls.querySelector('#ws-tool-options').append(pathControls);
  // 取色的二级选项：图纸取色 / 原图取色。两者是同一动作的两种取样源，用同一个按钮组
  // 并排切换，而不是在顶栏再放一枚独立工具（顶栏「更多工具」里那份已随该区删除）。
  // 走的是既有的 data-tools 显示机制：选中取色即出现，点另一枚即切来源。
  const dropperButtons=document.createElement('div');
  dropperButtons.id='ws-dropper-buttons';dropperButtons.className='ws-icon-tool-options';
  dropperButtons.dataset.tools='eyedropper source-eyedropper';
  dropperButtons.setAttribute('role','group');dropperButtons.setAttribute('aria-label','取色来源');
  for(const [id,label,icon] of [['eyedropper','图纸取色','dropper'],['source-eyedropper','原图取色','image']]){
    const button=document.createElement('button');button.type='button';button.dataset.tool=id;button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');
    button.innerHTML=`<span class="ws-context-icon" aria-hidden="true">${workspaceIcon(icon)}</span><span class="ws-tool-option-label">${label}</span>`;
    dropperButtons.append(button);
  }
  topControls.querySelector('#ws-tool-options').append(dropperButtons);
  const referencePickGroup = document.createElement('div'); referencePickGroup.className = 'ws-context-group'; referencePickGroup.dataset.tools = 'reference-eyedropper';
  referencePickGroup.innerHTML = '<span>参考图取色</span><div id="ws-reference-candidates" class="ws-reference-candidates" role="group" aria-label="参考图最近色号">点击参考图取色</div>';
  topControls.querySelector('#ws-tool-options').append(referencePickGroup);
  selectionUI = attachSelectionContextControls({
    host: selectionType.closest('[data-tools]'),
    transform: kind => kind === 'move' ? gridToolbar.setTool('selection-move') : editorService.transformSelection(get().editor.selection, kind),
    selectHistory: index => editorService.selectClipboardHistory(index),
    paste: () => selectionActions.paste(),
    clearHistory: () => editorService.clearClipboardHistory(),
    history: () => editorService.getClipboardHistory(),
    resolveColor: identity => editorService.resolveColor(identity),
  });
  grid.before(topControls);
  // Reuse the existing inspector and listeners; only its grid position changes.
  right.classList.add("ws-parameter-inspector");
  right.querySelector('.ws-side-tabs').setAttribute('aria-label', '参数分组');
  grid.prepend(right);
  const paletteSummary = document.createElement('aside');
  paletteSummary.className = 'ws-palette-summary';
  paletteSummary.id = 'ws-palette-summary';
  paletteSummary.setAttribute('aria-label', '配色清单');
  paletteSummary.innerHTML = '<h2>配色清单</h2><div class="ws-summary-palette"><strong id="ws-summary-brand">—</strong><span id="ws-summary-series">—</span></div><div class="ws-summary-totals"><div><strong id="ws-summary-colors">0</strong><span>种颜色</span></div><div><strong id="ws-summary-beads">0</strong><span>颗拼豆</span></div></div><div id="ws-summary-specs"></div><div class="ws-summary-filter"><input type="search" id="ws-summary-search" aria-label="筛选配色清单色号" placeholder="搜索色号"><select id="ws-summary-sort" aria-label="配色清单排序"><option value="count-desc">数量↓</option><option value="count-asc">数量↑</option><option value="code">色号</option><option value="hue">色相</option></select></div><div id="ws-summary-usage" role="list" aria-label="实际用色清单"></div>';
  paletteSummary.querySelector('.ws-summary-totals').insertAdjacentHTML('beforeend','<div><strong id="ws-summary-grid">—</strong><span>图纸尺寸（格）</span></div><div id="ws-summary-physical"><span>实物尺寸</span></div>');
  paletteSummary.querySelector('#ws-summary-physical').prepend(right.querySelector('#ws-physical-size'));
  paletteSummary.querySelector('#ws-summary-specs').append(...[
    top.querySelector('#ws-project-meta'),
    top.querySelector('#ws-status'),
    right.querySelector('#ws-bead-size').closest('label'),
  ].filter(Boolean));
  grid.append(paletteSummary);
  const palettePickerSection=document.createElement('section');
  palettePickerSection.className='ws-summary-picker';palettePickerSection.setAttribute('aria-label','选择画笔颜色');
  palettePickerSection.innerHTML='<h3>选择颜色</h3>';
  ['#ws-palette-current','#ws-color-search','#ws-picker-count','#ws-palette-categories','#ws-recent-colors','#ws-bead-picker'].forEach(selector=>palettePickerSection.append($(selector)));
  // 同色系深浅建议：当前色居中，左暗右亮，不以色号顺序推断颜色关系。
  // 点任意一格走的是同一条 data-ws-pick 通道（与色板、最近色共用 activateColor）。
  const colorNeighbors=document.createElement('div');colorNeighbors.className='ws-color-neighbors';colorNeighbors.id='ws-color-neighbors';
  colorNeighbors.setAttribute('role','group');colorNeighbors.setAttribute('aria-label','同色系深浅：左暗、当前色、右亮');colorNeighbors.hidden=true;
  palettePickerSection.querySelector('#ws-palette-current').after(colorNeighbors);
  paletteSummary.append(palettePickerSection);
  const summaryCloseButton=document.createElement('button');summaryCloseButton.type='button';summaryCloseButton.className='ws-summary-mobile-close';summaryCloseButton.textContent='关闭';summaryCloseButton.setAttribute('aria-label','关闭配色清单');
  paletteSummary.querySelector('h2').append(summaryCloseButton);
  const summaryOpenButton = document.createElement('button');
  summaryOpenButton.className='ws-button ws-summary-mobile-open';summaryOpenButton.type='button';summaryOpenButton.innerHTML=workspaceIcon('panelLeft');summaryOpenButton.setAttribute('aria-label','展开左侧色板');summaryOpenButton.setAttribute('aria-expanded','false');
  summaryOpenButton.addEventListener('click',()=>{const open=paletteSummary.classList.toggle('is-mobile-summary-open');summaryOpenButton.setAttribute('aria-expanded',String(open));});
  top.append(summaryOpenButton);
  summaryCloseButton.addEventListener('click',()=>{paletteSummary.classList.remove('is-mobile-summary-open');summaryOpenButton.setAttribute('aria-expanded','false');summaryOpenButton.focus();});
  const generationTopControls = document.createElement("div");
  generationTopControls.id = "ws-generation-top-controls";
  generationTopControls.setAttribute("aria-label", "生成尺寸与背景");
  const generationBackgroundHost = document.createElement("div");
  generationBackgroundHost.id = "ws-generation-background-host";
  const generationInspector = right.querySelector('[data-ws-inspector="generation"]');
  const generationSizeBlock = generationInspector.querySelector('.ws-size-block');
  generationSizeBlock.previousElementSibling.remove(); // explanatory note becomes a title
  generationSizeBlock.previousElementSibling.remove(); // duplicate section heading
  generationSizeBlock.title = "长边决定尺寸；宽高按原图比例派生。点击应用尺寸重新生成。";
  generationSizeBlock.querySelector('#ws-size-range').hidden = false;
  generationSizeBlock.querySelector('#ws-size-controls').setAttribute('aria-label', '长边（格）：数字输入、滚轮、方向键');
  generationTopControls.append(generationSizeBlock, generationBackgroundHost);

  const toolRail = left.querySelector("#gridEditorToolbar");
  // The toolbar keeps its existing controller and DOM identity; only its host
  // moves from the narrow rail into the second header row.
  topControls.prepend(toolRail);
  topControls.querySelector('#ws-tool-options').before(toolRail);
  // 撤销/重做不在这里搬：工具条 renderRail() 会重建 innerHTML（见下方 gridToolbar 构造之后），
  // 此时搬进去会被下一次 render 抹掉。

  const drawer = document.createElement("aside"); drawer.className = "ws-export-drawer"; drawer.id = "ws-export-drawer";
  drawer.setAttribute("aria-label", "导出作品");
  drawer.innerHTML = `<div class="ws-drawer-head"><strong>导出</strong><button type="button" id="ws-export-close" aria-label="关闭导出" onclick="this.closest('#ws-export-drawer')?.classList.remove('open')">×</button></div>
    <label class="ws-field">作品名称<input id="ws-export-title" maxlength="60" placeholder="未命名作品"></label>
    <div class="ws-export-options"><strong>图纸</strong><label>PNG清晰度<select id="ws-export-quality"><option value="standard">标准，24px/格</option><option value="hd" selected>高清，48px/格</option><option value="ultra">超高清，64px/格</option></select></label><label><input type="checkbox" id="ws-export-grid" checked>网格</label><label><input type="checkbox" id="ws-export-codes" checked>色号</label><label><input type="checkbox" id="ws-export-coords" checked>坐标</label><small id="ws-export-pixels"></small></div>
    <button type="button" class="ws-export-choice" data-export-v2="png"><strong>PNG 图纸</strong><small>按目标分辨率直接绘制，色号不经过低清放大</small></button>
    <button type="button" class="ws-export-choice" data-export-v2="pdf"><strong>PDF 图纸</strong><small>网格与色号使用 PDF 矢量命令</small></button>
    <button type="button" class="ws-export-choice" data-export-v2="pixler"><strong>Pixler 工程</strong><small>结构化网格、真实色号与透明空格</small></button>
    <button type="button" class="ws-export-choice" data-ws-export="project-json"><strong>工程存档</strong><small>保存并继续编辑</small></button>
<div class="ws-export-options"><strong>分享海报</strong><canvas id="ws-poster-preview" aria-label="海报实时预览"></canvas><label>比例<select id="ws-poster-ratio"><option value="3x4">3:4，3000×4000</option><option value="1x1">1:1，3600×3600</option></select></label><label>背景<select id="ws-poster-background"><option value="auto">自动同色系</option><option value="artwork">图纸虚化背景</option><option value="solid">纯色</option></select></label><div id="ws-poster-solid-controls" hidden><label>颜色<input type="color" id="ws-poster-solid-color" value="#f1eee8"></label><label>HEX<input id="ws-poster-solid-hex" value="#F1EEE8" maxlength="7"></label></div><label>作品大小<select id="ws-poster-size"><option value="small">小</option><option value="standard" selected>标准</option><option value="large">大</option></select></label><label>衬纸<select id="ws-poster-backing-paper"><option value="none">无</option><option value="narrow">窄边</option><option value="standard">标准</option><option value="stamp" selected>齿边</option></select></label><label>品牌<select id="ws-poster-brand"><option value="libms">LIBMS Studio</option><option value="keqila">氪憩鞡丨时里白</option><option value="shiliber">时里白造物</option><option value="custom">自定义</option></select></label><label><input type="checkbox" id="ws-poster-logo" checked>显示 Logo</label><label><input type="checkbox" id="ws-poster-transparent">海报去底色（先核对预览）</label><label>署名<input id="ws-poster-signature" placeholder="署名"></label><label>前缀<select id="ws-poster-prefix"><option value="none">无</option><option value="at">@</option><option value="copyright">©</option></select></label><label>字体风格<select id="ws-poster-style"><option value="minimal">简约</option><option value="artistic">文艺</option><option value="handwritten">手写</option><option value="modern">现代</option></select></label><label><input type="checkbox" id="ws-poster-title-toggle">显示作品名称</label><label><input type="checkbox" id="ws-poster-meta">显示作品信息</label></div>
    <button type="button" class="ws-export-choice" data-export-v2="poster"><strong>作品海报，PNG</strong><small>作品图纸干净预览与自动同色系背景</small></button>
    <div class="ws-export-options"><strong>大型作品，104×104 板型分割</strong><span id="ws-board-summary">当前作品无需分板</span><label><input type="checkbox" id="ws-board-codes" checked>色号</label><label><input type="checkbox" id="ws-board-grid" checked>网格</label></div>
    <button type="button" class="ws-export-choice" data-export-v2="boards" id="ws-boards-choice"><strong>导出板型 ZIP</strong><small>零重叠、零重采样、尾板保持真实尺寸</small></button>
    <button type="button" class="ws-export-choice" data-ws-export="usage-csv"><strong>用豆清单，CSV</strong></button><p class="ws-note" id="ws-export-message"></p>`;
  wrap.append(drawer);
  $("#ws-export-coords").checked=true;
  $("#ws-export-coords").closest('label').append(document.createTextNode('（PNG / PDF，四边标注）'));
  drawer.querySelector('[data-export-v2="pdf"] small').textContent='完整施工信息、四边坐标与矢量色号';
  const exportMirrorField=document.createElement('label');exportMirrorField.className='ws-field';
  exportMirrorField.innerHTML='作品镜像预览<select id="ws-export-mirror"><option value="none">不镜像</option><option value="horizontal">左右镜像</option><option value="vertical">上下镜像</option></select><small>作品同步预览；导出名称自动加「镜像」。原图纸不变。</small>';
  $("#ws-export-title").closest('label').after(exportMirrorField);
  $("#ws-poster-background").insertAdjacentHTML('beforeend','<option value="aurora">极光渐变</option>');
  $("#ws-ref-visible").checked=false;
  viewBar.querySelector('[data-ws-view="original"]')?.remove();
  const exportV2 = createExportV2Service({
    getGrid: () => composeExportGrid(),
    getTitle: () => mirroredTitle(get().project.name, ['pattern','print'].includes(drawer.dataset.outputCurrent) ? $('#ws-export-mirror').value : 'none'),
    getPaletteLabel: () => bridge.getResult().paletteLabel || get().palette.id || "MARD 221",
  });
  const confirmDialog = document.createElement("dialog"); confirmDialog.className = "ws-confirm-dialog";
  confirmDialog.innerHTML = `<p id="ws-confirm-text"></p><div><button type="button" id="ws-confirm-cancel">取消</button><button type="button" id="ws-confirm-ok">确认</button></div>`;
  wrap.append(confirmDialog);
  const askConfirmation = (message) => new Promise((resolve) => {
    const documentKey=bridge.getWorkbenchDocumentKey?.();
    confirmDialog.querySelector("#ws-confirm-text").textContent = message;
    const done = (accepted) => { confirmDialog.close(); resolve(accepted&&documentKey===bridge.getWorkbenchDocumentKey?.()); };
    const ok = confirmDialog.querySelector("#ws-confirm-ok"), cancel = confirmDialog.querySelector("#ws-confirm-cancel");
    ok.onclick = () => done(true); cancel.onclick = () => done(false);
    confirmDialog.oncancel = (event) => { event.preventDefault(); done(false); };
    confirmDialog.showModal();
  });

  const symmetryOptions = () => {
    const result = bridge.getResult();
    const editor = get().editor;
    return { symmetry: {
      mode: editor.symmetryMode || "none",
      axisX: Number.isFinite(editor.symmetryAxisX) ? editor.symmetryAxisX : (result.width - 1) / 2,
      axisY: Number.isFinite(editor.symmetryAxisY) ? editor.symmetryAxisY : (result.height - 1) / 2,
    } };
  };
  const get = () => store.getState();
  const paletteColorPickers = [];
  function updateHistory() {
    store.setState({ editor: { history: { canUndo: editorService.canUndo(), canRedo: editorService.canRedo() }, outlinePreview: null } });
  }
  // ===================== Stage B1 §6：当前颜色的唯一写入口 =====================
  // 工作台里所有「改变当前颜色」都必须走下面两个函数。
  // 直接写 editor.selectedPaletteId 会让真源与镜像分叉 ——
  // tests/current-palette-id.test.mjs 有一道机械守卫，扫到裸写就红。
  //
  // **绝对不要写 editor.selectedColor**：经过 projectStore 适配器它落到
  // paletteState.selectedColor，那是 app.js 旧编辑器存**完整颜色对象**的槽位。
  // 工作台往那儿写字符串会把旧编辑器弄坏（它读 `.code`，拿到 undefined，
  // 于是「打开旧编辑器就把刚选的色清空」）。工作台侧的读一律走
  // readCurrentPaletteId() / currentPaletteId()。
  //
  // 为什么不干脆删掉 selectedPaletteId 镜像：它被工作台侧若干处兼容读取，
  // 一次性删字段的回归面太大。所以 currentPaletteId 是真源，
  // selectedPaletteId 降级为**只由这里写**的镜像。
  const paletteColors = () => editorService.getPaletteColors();
  let textColorTarget = null;
  function applyTextColorTarget(color) {
    if (!textColorTarget) return false;
    const target = textColorTarget;
    textColorTarget = null;
    try {
      const layer = currentTextLayers().find(item=>item.id===target.id);
      if (get().editor.tool !== 'text' || get().editor.activeTextLayerId !== target.id) throw new Error('文字选择已改变，请重新点击需要选色的项目');
      patchTextObject(target.id,textColorTargetPatch(layer,target,color,bridge.getGenerationPaletteColors()));
      renderer.requestDraw();notify(`已设置${target.role === 'gradient' ? '渐变色点' : '文字效果颜色'}：${color.code}`);
    } catch(error) { notify(error.message); }
    return true;
  }
  /** 只设当前颜色，不动高亮。paletteId = null → 未选色（＝橡皮擦，§8）。 */
  const setCurrentPalette = (paletteId, extra = {}) => store.setState({ editor: { ...buildCurrentPalettePatch(paletteId, paletteColors()), ...extra } });
  /** 设当前颜色并把同色高亮一起指过去（选色格、用色统计卡、吸管都走它）。 */
  const activatePalette = (paletteId, extra = {}) => store.setState({ editor: { ...buildActivateColorPatch(paletteId, paletteColors()), ...extra } });
  /** 当前 paletteId（真源；未选色为 null）。 */
  const currentPaletteId = () => readCurrentPaletteId(get().editor);
  const syncLegacy = (result = bridge.getResult()) => {
    if (!result) return;
    store.setState({
      project: { name: get().project.name || result.sourceName?.replace(/\.[^.]+$/, "") || '未命名作品' },
      // 投影必须始终是**原图**：sourceUrl 可能是「旋转/翻转/裁切后烘烤过」的图，
      // 把它写回 sourceState.dataUrl 就会顶掉 app 侧的原图指针（loadOriginalSourceImage /
      // bridge.getResult().sourceOriginalUrl 都读这一格）——「完成并生成」一次之后，
      // 再进图片调整看到的就不是原图，取消/重置也回不去了（与面板承诺「原始图片始终保留」相反）。
      // 上传路径（libms:source-loaded, 665 行）写的同样是原图，这里保持一致。
      source: { image: result.sourceOriginalUrl || result.sourceUrl || null, width: result.sourceWidth || 0, height: result.sourceHeight || 0 },
      // 画布宽高**只从 state 取**，不读任何 DOM。
      // 这里以前是 `result.width || Number(#granularity-input.value || 50)`：
      // 一旦去读那个 input，它就又成了尺寸真源（B0.1 §8 要拆的正是这条）。
      // 而且它只给宽度留了退路、高度走 state，两轴不对称 —— 高度那份才是对的做法。
      canvas: { width: result.width || get().canvas.width || 50, height: result.height || get().canvas.height || 50 },
      palette: { id: result.paletteKey, maxColors: result.maxColors, usedColors: result.usedColors },
      stats: { totalBeads: result.totalBeads, usedColors: result.usedColors, colors: result.colors },
      status: { hasSource: Boolean(result.sourceUrl), hasPattern: Boolean(result.grid?.length), generating: false, dirty: Boolean(result.manualEdited), generationError: null },
    });
  };
  // 像素倍数：识别结果 + 手动覆盖值。声明放在最前，保证导入事件先于尺寸逻辑就绪。
  let detectedMultiple = 1;
  let sizeSourceRevision = 0;
  // 生成尺寸草稿：**唯一自由度是长边格数**。
  // 滑杆 / 数字框 / 滚轮 / 方向键 / 预设都只改这个草稿，点「应用尺寸」才写进 bridge。
  // 声明必须早于 paint()：paint 会调 syncSizeUi()，晚声明会踩 TDZ。
  let longEdgeDraft = 104;
  // 草稿来源："auto"（像素倍数识别推导）| "manual"（用户显式指定）。
  // 只用于预设 chip 的高亮，不参与任何计算。
  let sizeOrigin = "auto";
  // 长边权威（Stage B4 P0）。**和 sizeOrigin 不是一回事**：
  //   sizeOrigin        = 「草稿现在这个值是不是手动来的」——拖滑杆就会变 manual
  //   longEdgeAuthority = 「用户有没有在「应用尺寸」上确认过」——只有点按钮才升级
  // 只有后者能挡住自动链。用户拖着滑杆但还没点应用时，自动识别仍然可以定尺寸。
  let longEdgeAuthority = LONG_EDGE_AUTHORITY.AUTO;
  /** 自动链被长边权威挡下的次数。只用于诊断与真机验收，不参与逻辑。 */
  let blockedAutoSizeWrites = 0;
  const setLongEdgeAuthority = (event) => {
    longEdgeAuthority = resolveLongEdgeAuthority(longEdgeAuthority, event);
    return longEdgeAuthority;
  };
  // 已经识别过的源图 URL，避免 paint 每次触发都重跑识别。
  let detectedForUrl = null;
  let detecting = false;
  // 当前源图的识别 Promise。首帧生成要等它 settle，否则会先按默认尺寸出一版、
  // 识别完再出一版 —— 那就是一次实打实的「触发风暴」。
  let multipleDetection = null;
  let multipleDetectionUrl = null;
  // 自动尺寸流程改过尺寸后，等下一次出图再适配窗口。
  // 不能在改尺寸的当下 fit：那一刻 getSize() 拿到的还是旧网格，会按旧尺寸算缩放。
  let fitOnNextResult = false;
  let gridRevision = 0;
  let inspectionState = createInspectionState();
  let structuralCache = { revision: -1, tinyMaxSize: -1, value: null };
  let diagnosticOverlayIssues = [];
  let diagnosticOverlayVisible = false;
  const ignoredIssueKeys = new Set();
  let repairPreview = null;
  let repairQueue = createRepairQueue([]);
  let repairSuggestions = [];
  window.addEventListener("libms:source-loaded", (event) => {
    sourceImportPending = false;
    editorService.clearHistory();
    ignoredIssueKeys.clear();
    repairPreview = null;
    // B4 §0：换源图 = 清除 user-explicit。这是两个清除口之一（另一个是「自动」档）。
    // 放在事件处理器最前面：下面的 scheduleInitialGeneration() 会用到这个权威值。
    setLongEdgeAuthority(LONG_EDGE_EVENT.SOURCE_REPLACED);
    blockedAutoSizeWrites = 0;
    sizeOrigin = "auto";
    detectedMultiple = 1;
    contourRecommendation = null;
    contourLineToggle.checked = false;
    store.setState({generation:{localFusionSampler:null}});
    sizeSourceRevision += 1;
    multipleDetectionUrl = null;
    multipleDetection = null;
    detectedForUrl = null;
    store.setState({
      source: { image: event.detail.url, width: event.detail.width, height: event.detail.height },
      project: { name: event.detail.name.replace(/\.[^.]+$/, "") },
      stats: { totalBeads: 0, usedColors: 0, colors: [] },
      status: { hasSource: true, hasPattern: false, dirty: false, generationError: null },
      editor: { selectedCell: null, ...buildClearPalettePatch(), selection: null, hoveredCell: null },
    });
    // 像素倍数识别由 paint() 里的 detectMultipleFor() 统一驱动（覆盖导入与恢复会话两条路径）。
    // 首帧生成必须**等识别落地**：识别是异步的，先按默认尺寸出一版、识别完再出一版，
    // 就是一次实打实的「触发风暴」。成功与失败都要 settle，不能因为识别挂了就不出图。
    scheduleInitialGeneration();
  });
  // 尺寸权威变更（打开工程 / 人工标定 / 网格识别）要立刻反映到尺寸栏：
  // 锁定态、读数、控件可用性全都在 syncSizeUi() 里，这里只负责把它叫醒。
  window.addEventListener("libms:source-dimensions", () => { syncSizeUi(); });
  window.addEventListener("libms:source-transform-changed", () => { store.setState({ status: { dirty: true } }); });
  window.addEventListener("libms:project-result", (event) => { const first = !get().status.hasPattern;
    editorService.invalidateUsageCounts();
    gridRevision += 1;
    repairPreview = null;
    if (!event.detail.manualEdited) { ignoredIssueKeys.clear(); editorService.clearHistory(); store.setState({ editor: { tool: "select", hoveredCell: null, selectedCell: null, ...buildClearPalettePatch(), selection: null } }); }
    syncLegacy(event.detail); updateHistory();
    // 首次出图、或尺寸刚被自动流程改过 → 适配窗口，保证「导入即可见全貌」。
    if ((first || fitOnNextResult) && event.detail.grid?.length) { fitOnNextResult = false; viewport.fitToViewport(); } });
  const activateBlankCanvas = () => {
    const color=editorService.getPaletteColors()[0]||null;
    editorService.clearHistory();ignoredIssueKeys.clear();repairPreview=null;
    store.setState({
      source:{image:"",width:0,height:0},
      stats:{totalBeads:0,usedColors:0,colors:[]},
      status:{hasSource:false,hasPattern:true,dirty:true,generationError:null},
      editor:{tool:"brush",selectedCell:null,...buildActivateColorPatch(color?paletteIdOf(color):null,paletteColors(),{highlight:false}),selection:null,hoveredCell:null,rampBasePaletteId:null,rampPaletteIds:[],inkMode:"normal"},
      ui:{activePanel:"color",exportDrawerOpen:false},
      // 空白板也走 pattern：底栏「成像」(blocks) 按钮已移除，blocks 是再也回不去的死状态。
      // 更要紧的是 canvas-renderer 的 blocks 分支在画参考图之前就 return —— 停在 blocks 时
      // 参考图永远画不出来，右栏透明度条与「按住对照」都会变成看不见的死控件。
      view:{mode:"pattern"},
    });
    updateHistory();viewport.fitToViewport();renderPicker();
  };
  window.addEventListener("libms:blank-canvas-created", activateBlankCanvas);
  document.querySelector("#blank-board-modal")?.addEventListener("close", () => {
    const result=bridge.getResult();
    if (result?.sourceName==="blank-board" && result.grid?.length && !get().status.hasPattern) {
      syncLegacy(result);
      activateBlankCanvas();
    }
  });
  window.addEventListener("libms:generation-error", (event) => store.setState({ status: { generating: false, generationError: event.detail, notice: "", generationPhase: "" } }));
  // 生成阶段进度（B3 §30）：Worker 上报的真实阶段，翻成中文后写进 state。
  // 走 state 而不是直接改 DOM —— paint() 随时可能重绘，直接改会被覆盖。
  window.addEventListener("libms:generation-phase", (event) => {
    const label = event.detail?.label;
    if (label) store.setState({ status: { generationPhase: label } });
  });
  window.addEventListener("libms:grid-edited", (event) => {
    editorService.invalidateUsageCounts();
    gridRevision += 1;
    repairPreview = null;
    syncLegacy(event.detail);
    const selected = get().editor.selectedCell;
    if (selected && !inspectionState.active && !['brush','eraser','fill','line','rect','ellipse','heart','diamond','star','text'].includes(get().editor.tool)) {
      const inspected = editorService.inspectCell(selected.x, selected.y);
      const paletteId = inspected?.paletteId || null;
      // 点到空格时**不要**把当前颜色清掉 —— 保留选色，只让高亮跟着走。
      // 这是原行为的语义（selectedColor 用 `||` 兜底），改成单真源后必须显式表达，
      // 否则「点一下空白就丢色」会变成新回归。
      const followsSelection = Boolean(get().editor.highlightedPaletteId);
      if (paletteId) store.setState({ editor: buildActivateColorPatch(paletteId, paletteColors(), { highlight: followsSelection }) });
      else if (followsSelection) store.setState({ editor: buildHighlightOnlyPatch(null, { enabled: false }) });
    }
    updateHistory();
    queueMicrotask(() => activateInspectionCurrent());
  });
  window.addEventListener("libms:legacy-editor-saved", () => { editorService.clearHistory(); store.setState({ editor: { tool: "select", hoveredCell: null, selectedCell: null, selection: null } }); });

  const brandNames = { mard: "MARD", coco: "COCO", manman: "漫漫", panpan: "盼盼", mixiaowo: "咪小窝" };
  // 第三方品牌（异步加载）的中文名由 app.js 写入 window.LibmsBrandLabels，优先于硬编码表。
  const brandLabel = (brand) => window.LibmsBrandLabels?.[brand] || brandNames[brand] || brand;
  const brands = () => [...new Set(palettes.getPalettes().map((key) => key.split("-")[0]))];
  function renderBrandOptions() {
    $("#ws-brand").innerHTML = brands().map((brand) => `<option value="${esc(brand)}">${esc(brandLabel(brand))}</option>`).join("");
  }
  renderBrandOptions();
  const brandCards = attachPaletteBrandCards({host:$('#ws-brand-cards'),getCatalog:()=>bridge.getPaletteCatalog?.() || [],getActiveKey:()=>palettes.getActivePalette().key,label:brandLabel,onSelect:key=>{const [brand,size]=key.split('-');palettes.setActivePalette(brand,Number(size));refreshPaletteOptions();scheduleAutoGenerate(0);}});
  function refreshPaletteOptions() {
    const active = palettes.getActivePalette(); const [brand, size] = active.key.split("-");
    $("#ws-brand").value = brand;
    const sizes = palettes.getPalettes().filter((key) => key.startsWith(`${brand}-`)).map((key) => Number(key.split("-")[1])).sort((a,b) => b-a);
    $("#ws-palette-size").innerHTML = sizes.map((count) => `<option value="${count}">${count} 色</option>`).join("");
    $("#ws-palette-size").value = size;
    brandCards.render();
  }
  refreshPaletteOptions();
  let reductionPreview=null;
  const reductionRange=$('#ws-reduction-range'),reductionCanvas=$('#ws-reduction-preview'),reductionApply=$('#ws-reduction-apply');
  function resetReductionPreview(){reductionPreview=null;reductionCanvas.hidden=true;reductionApply.disabled=true;const grid=bridge.getResult().grid||[],count=editorService.getPaletteUsageCounts().size;reductionRange.max=String(Math.max(1,count));reductionRange.value=String(Math.max(1,count));$('#ws-reduction-target').textContent=String(count);$('#ws-reduction-status').textContent=count?`当前 ${count} 色，拖动预览，不修改作品`:'请先生成或打开作品';}
  function previewReduction(){const grid=bridge.getResult().grid||[],target=Number(reductionRange.value);if(grid.length*(grid[0]?.length||0)>1_000_000){$('#ws-reduction-status').textContent='超大图请在生成设置中调整颜色数量后重新生成';return;}$('#ws-reduction-target').textContent=String(target);if(!grid.length)return;const preview=previewEditorColorReduction(grid,target);reductionPreview={...preview,source:grid,revision:gridRevision,paletteKey:palettes.getActivePalette().key};const width=grid[0].length,height=grid.length;reductionCanvas.width=width;reductionCanvas.height=height;const ctx=reductionCanvas.getContext('2d');ctx.clearRect(0,0,width,height);preview.grid.forEach((row,y)=>row.forEach((color,x)=>{if(color){ctx.fillStyle=`rgb(${color.rgb.join(',')})`;ctx.fillRect(x,y,1,1);}}));reductionCanvas.style.width=`${Math.min(260,width*3)}px`;reductionCanvas.hidden=false;reductionApply.disabled=!preview.changedCells;$('#ws-reduction-status').textContent=`${preview.beforeColors} → ${preview.afterColors} 色，修改 ${preview.changedCells} 格${preview.forcedProtected?'，为达到目标，部分保护色也将合并，请检查细节':''}`;}
  let reductionTimer=null;
  reductionRange.addEventListener('input',()=>{clearTimeout(reductionTimer);$('#ws-reduction-target').textContent=reductionRange.value;reductionApply.disabled=true;reductionTimer=setTimeout(previewReduction,140);});
  $('#ws-reduction-reset').addEventListener('click',()=>{clearTimeout(reductionTimer);resetReductionPreview();});
  $('#ws-reduction-panel').addEventListener('toggle',()=>{if($('#ws-reduction-panel').open)resetReductionPreview();});
  reductionApply.addEventListener('click',()=>{const preview=reductionPreview,grid=bridge.getResult().grid;if(!preview)return;if(preview.source!==grid||preview.revision!==gridRevision||preview.paletteKey!==palettes.getActivePalette().key){resetReductionPreview();$('#ws-reduction-status').textContent='作品或色卡已改变，请重新预览';return;}const changes=[];grid.forEach((row,y)=>row.forEach((before,x)=>{const after=preview.grid[y][x];if(paletteIdOf(before)!==paletteIdOf(after))changes.push({x,y,before,after});}));if(changes.length)editorService.executeCommand(createCellCommand(bridge,{type:'COLOR_REDUCTION',label:'智能降色',changes,width:grid[0].length,height:grid.length}));resetReductionPreview();});
  window.addEventListener('libms:grid-edited',resetReductionPreview);
  window.addEventListener('libms:project-result',resetReductionPreview);
  resetReductionPreview();
  // 第三方品牌色板是异步 import 的，可能晚于本初始化；到达后重建下拉并恢复选中项。
  window.addEventListener("libms:brand-palettes-ready", () => {
    renderBrandOptions();
    refreshPaletteOptions();
  });

  right.querySelector(".ws-side-tabs").querySelectorAll("[data-ws-panel]").forEach((button) => button.addEventListener("click", () => { if(button.dataset.wsPanel==='build'){setWorkspaceMode('build');return;}if(buildActive())setWorkspaceMode("edit");store.setState({ ui: { activePanel: button.dataset.wsPanel } }); }));
  right.querySelector(".ws-inspector-head").insertAdjacentHTML("beforeend",'<button type="button" class="ws-mobile-panel-close" aria-label="收起属性面板">收起</button>');
  right.querySelector(".ws-mobile-panel-close").addEventListener("click",()=>right.classList.remove("is-mobile-panel-open"));
  right.querySelector(".ws-side-tabs").addEventListener("click",event=>{if(event.target.closest("[data-ws-panel]"))right.classList.add("is-mobile-panel-open");});
  left.querySelectorAll("[data-ws-mode]").forEach((button) => button.addEventListener("click", () => setWorkspaceMode(button.dataset.wsMode)));
  dock.addEventListener("click", (event) => { const button = event.target.closest("[data-ws-view]"); if (button) store.setState({ view: { mode: button.dataset.wsView } }); });
  $("#ws-project-name").addEventListener("input", (event) => store.setState({ project: { name: event.target.value }, status: { dirty: true } }));

  // ── 全自动生成 ─────────────────────────────────────────────────────────
  // 改参数 / 算法 / 引擎 / 尺寸 / 色卡都直接触发重新生成，不再需要点「生成 / 更新」。
  // · 防抖 320ms：合并连点与滑块拖动，避免每拖一格就重算一次。
  // · 同一时刻只跑一次，期间到来的新请求合并成「下一轮」，不排队堆积。
  // · 有手动编辑时不静默覆盖：改状态栏提示，并放出「重新生成」按钮作为显式出口。
  let autoGenTimer = null, autoGenRunning = false, autoGenQueued = false, sourceImportPending = false;
  async function runAutoGenerate() {
    if (sourceImportPending) return;
    if (!get().status.hasSource) return;
    if (autoGenRunning) { autoGenQueued = true; return; }
    if (bridge.getResult().manualEdited) {
      store.setState({ status: { notice: "参数已改，手动编辑未覆盖，点「重新生成」覆盖" } });
      return;
    }
    autoGenRunning = true;
    try {
      const size=bridge.getGenerationSize?.();
      const largeSize=size&&Math.max(size.width,size.height)>500?{width:size.width,height:size.height}:{};
      await generation.generate({ overwriteApproved: true,saveGallery:false,...largeSize });
    } catch (error) {
      store.setState({ status: { notice: error.message } });
    } finally {
      autoGenRunning = false;
      if (autoGenQueued) { autoGenQueued = false; scheduleAutoGenerate(60); }
    }
  }
  function scheduleAutoGenerate(delay = 320) {
    autoGenQueued = false;
    if (autoGenTimer) clearTimeout(autoGenTimer);
    autoGenTimer = setTimeout(runAutoGenerate, delay);
  }

  // 面板实例只用于「渲染出右栏色彩面板」这一个副作用；尺寸已不经过它，
  // 所以不再需要向外暴露 setState 入口。
  const generationPanel = new GenerationPanel({
    root: "#generationPanel",
    backgroundRoot: "#ws-generation-background-host",
    initialState: { maxColors: get().palette.maxColors || 0 },
    // 这里只处理**非尺寸**参数。尺寸已经和这条链路彻底分开：
    // 它由顶栏草稿 +「应用尺寸」显式提交（见下方「生成尺寸」一节），
    // 所以拖尺寸滑杆不会走到 onChange，也就不会触发生成（B0 §5 / §7）。
    onChange: (settings) => {
      if (get().generation.engine === 'pindou') return;
      if (Number(settings.maxColors) !== get().palette.maxColors) palettes.setMaxColors(Number(settings.maxColors) || 0);
      // Stage B2 §17 §18 / 阶段 3：背景处理三模式。界面（面板）的
      // backgroundMode 是真源；引擎读的 autoBackground 与兼容字段
      // backgroundRemoval 都是它的镜像（= 模式为 auto），三者在同一个
      // setState 里一起落库，防止「界面显示保留背景、引擎却真的去抠背景」。
      // transparentFill 不在这里出 —— 它需要源图变换的背景色，
      // 由 app.js 在 buildV25Options 边界补（宿主才知道 sourceTransform）。
      const backgroundMode = settings.backgroundMode;
      const backgroundRemoval = backgroundMode === "auto";
      const backgroundModeWas = get().generation.backgroundMode;
      const backgroundRemovalWasOn = Boolean(get().generation.backgroundRemoval);
      store.setState({
        generation: { engine: get().generation.engine, algorithm: get().generation.algorithm || "current", preset: settings.preset, sampling: ({ edge: "edge-aware", mean: "linear-mean" })[settings.sampling] || settings.sampling, detailProtection: settings.detailProtection, edgeProtection: settings.edgeProtection, cleanupStrength: settings.cleanupStrength, preserveHighlights: settings.preserveHighlights, preserveEyes: settings.preserveEyes, preserveMicroDetails: settings.preserveMicroDetails, backgroundMode, backgroundRemoval, autoBackground: backgroundRemoval, subjectCrop: Boolean(settings.subjectCrop), strokeProtection: Boolean(settings.strokeProtection), accentProtection: Boolean(settings.accentProtection), brightness: settings.brightness, contrast: settings.contrast, saturation: settings.saturation },
        status: { dirty: true },
      });
      // 背景模式**变化**时先跑预检，把「这一模式会动什么」摆给用户（阶段 3 §6）。
      //   · auto：预检给 [应用]/[保留背景] 二选一，等用户拍板再生成（B2 §6 原逻辑）；
      //   · keep / transparent：模式本身是用户的显式选择、结果确定，
      //     预检条只是告知（透明格数估算），随后照常生成，不阻塞。
      if (backgroundMode !== backgroundModeWas) {
        requestBackgroundPreview(backgroundMode);
        return;
      }
      // 刚把「去除纯色背景」从关打到开（老路径：store 的 autoBackground 被别处
      // 改写而面板模式没变）→ 同样先问用户。保留它是为了不回归 B2 §6 的行为。
      if (backgroundRemoval && !backgroundRemovalWasOn) {
        requestBackgroundPreview("auto");
        return;
      }
      // 任何其他参数变化都直接重算 —— 顺手收起预检条：
      // 否则「预检还挂在画布下方、图纸却已经带着去背景重算过了」，
      // 等于绕过了用户确认这一步。
      hideBackgroundPreview();
      scheduleAutoGenerate();
    },
    onGenerate: async () => {
      if (bridge.getResult().manualEdited && !await askConfirmation("重新生成会覆盖当前手动修改。继续吗？")) return;
      try { await generation.generate({ overwriteApproved: true }); } catch (error) { store.setState({ status: { notice: error.message } }); }
    },
  });
  $("#ws-generation-palette-slot").append($("#ws-brand-selector"));
  // Six numbered task groups reuse the original panel nodes and their event
  // handlers; this is presentation-only and keeps one editor/store state.
  const inspectorScroll=right.querySelector('.ws-inspector-scroll');
  // 「参考图」已整节搬到右栏（见下方 referenceGroup 处理），左栏不再保留这一节。
  const stepSpecs=[['3','一键预设'],['1','画面调整'],['2','扩容画布'],['4','马赛克采样'],['7','结构与细节保护'],['8','高级设置'],['5','颜色量化'],['10','颜色操作'],['9','色阶'],['6','编辑检查']];
const steps=new Map(stepSpecs.map(([number,label],index)=>{const section=document.createElement('section');section.className='ws-step-card';section.dataset.wsStep=number;section.innerHTML=`<h2><span>${index+1}</span>${label}</h2><div class="ws-step-content"></div>`;inspectorScroll.append(section);return[number,section.querySelector('.ws-step-content')];}));
  steps.get('2').closest('.ws-step-card').hidden = true;
  // Retain compatibility controls and delegated event roots, but remove the
  // redundant generation surfaces from the visible workspace.
  for (const number of ['3','4','5','7','9','10']) steps.get(number).closest('.ws-step-card').classList.add('ws-retired-controls');
  let visibleStep = 0;
  for (const content of steps.values()) if (!content.closest('.ws-step-card').hidden && !content.closest('.ws-step-card').classList.contains('ws-retired-controls')) content.previousElementSibling.querySelector('span').textContent = String(++visibleStep);
  const moveToStep=(number,node)=>{if(node)steps.get(number)?.append(node);};
  importView.hidden=true;
  moveToStep('1',right.querySelector('[data-ws-inspector="source"]'));
  const sourcePanel = steps.get('1').querySelector('[data-ws-inspector="source"]');
  // Retain the legacy bindings for imported source transforms, but remove the
  // redundant crop/rotate entry points from the visible adjustment card.
  const sourceLegacyControls = document.createElement('div');
  sourceLegacyControls.hidden = true;
  const adjustmentHeading = [...sourcePanel.querySelectorAll('.ws-section-title')].find(node => node.textContent === '画面调整');
  while (sourcePanel.firstElementChild && sourcePanel.firstElementChild !== adjustmentHeading) {
    sourceLegacyControls.append(sourcePanel.firstElementChild);
  }
  sourcePanel.prepend(sourceLegacyControls);
  sourceLegacyControls.hidden=false;
  sourceLegacyControls.className='ws-source-preprocess-controls';
  sourceLegacyControls.querySelector('.ws-note').textContent='旋转、翻转后拖动裁切框；框内移动，边角调整。完成后才重新生成，原始图片始终保留。';
  const cropActions=document.createElement('div');cropActions.className='ws-source-buttons';
  cropActions.innerHTML='<button type="button" id="ws-source-full">恢复完整图片</button><button type="button" id="ws-source-cancel">取消预处理</button><button type="button" class="ws-button-primary" id="ws-source-finish">完成并生成</button>';
  sourceLegacyControls.append(cropActions);
  const expandHeading = [...sourcePanel.querySelectorAll('.ws-section-title')].find(node => node.textContent.startsWith('扩容画布'));
  if (expandHeading) {
    let node = expandHeading;
    while (node && (node === expandHeading || !node.classList.contains('ws-section-title'))) {
      const next = node.nextElementSibling;
      moveToStep('2', node); node = next;
    }
  }
  // 「参考图」整节不再在右栏露面：添加/替换、删除、显示、适配、质量、缩放、调整位置这些字段
  // 全部收起来（节点与监听一个没删，只是不显示）。参考图只剩一个入口 —— 底栏「对照」：
  //   没有参考图 → 「对照」变成上传入口；有了参考图 → 按住「对照」临时只看参考图。
  const referenceGroup=$('#ws-ref-pick')?.closest('.ws-editor-group');
  if(referenceGroup){
    referenceGroup.classList.add('ws-reference-group');
    referenceGroup.hidden=true;
  }
  const paletteContent=document.createElement('div');paletteContent.className='ws-palette-content';
  while(paletteSummary.firstChild)paletteContent.append(paletteSummary.firstChild);
  paletteSummary.append(paletteContent);
  // 参考图透明度 = 顶栏最右的**横向**滑杆（用户 2026-10-16 决策）。
  // 之前它是右栏最左侧一根 30px 宽的竖向条：调参考图浓淡时手要横跨整个工作台跑到右栏，
  // 那根竖条还把色板内容列挤窄了。现在搬进顶栏工具行的第 4 列（最右），与工具/更多工具同一行。
  // 只搬节点不搬状态 —— 仍是同一个 #ws-ref-opacity 元素、同一份 reference.opacity。
  const refOpacityField=referenceGroup?.querySelector('#ws-ref-opacity')?.closest('label');
  const refOpacityTop=document.createElement('div');
  refOpacityTop.className='ws-top-ref-opacity';refOpacityTop.id='ws-top-ref-opacity';refOpacityTop.hidden=true;
  if(refOpacityField){
    refOpacityField.removeAttribute('hidden');
    refOpacityField.classList.add('ws-ref-opacity-field');
    // 标签文案从「透明度」改成「参考图」：控件已经离开参考图那一节，得自带主语。
    if(refOpacityField.firstChild?.nodeType===3)refOpacityField.firstChild.textContent='参考图';
    // 原结构是「文案 → 读数 → 滑杆」（竖向条里读在上、滑在下）。横向摆放时读在滑杆之后更顺。
    const refOpacityInput=refOpacityField.querySelector('#ws-ref-opacity');
    if(refOpacityInput){refOpacityInput.dataset.wsSliderCustom='true';refOpacityField.append(refOpacityInput);}
    refOpacityTop.append(refOpacityField);
  }
  const refRemoveButton=document.createElement('button');
  refRemoveButton.type='button';refRemoveButton.id='ws-ref-remove';refRemoveButton.title='移除参考图';refRemoveButton.setAttribute('aria-label','移除参考图');refRemoveButton.textContent='×';
  refOpacityTop.append(refRemoveButton);
  // 「调整位置」入口也搬进顶栏参考图簇：右栏整组已隐藏（用户 2026-10-16「太多了」），
  // 但移动/缩放参考图要留一个顺手入口。点它进调整态 → 画布上浮出工具条 + 可直接拖图。
  // 同样是「只搬节点不搬监听」：#ws-ref-adjust 的 click 在下面原样挂着。
  const refAdjustButton=referenceGroup?.querySelector('#ws-ref-adjust');
  if(refAdjustButton){
    refAdjustButton.classList.add('ws-button');
    refAdjustButton.textContent='调整位置';
    refOpacityTop.append(refAdjustButton);
  }
  topControls.append(refOpacityTop);
  moveToStep('2',generationTopControls.querySelector('.ws-size-block'));
  moveToStep('2',right.querySelector('[data-ws-inspector="project"]'));
  const generationPanelRoot=$('#generationPanel');
  const presetSection=generationPanelRoot.querySelector('.sl-preset-grid')?.closest('.sl-panel-section');
  const regenerateSection=$('#ws-generation-regenerate')?.closest('.sl-panel-section');
  moveToStep('3',presetSection);
  if (regenerateSection !== presetSection && regenerateSection) {
    regenerateSection.hidden = true;
    regenerateSection.style.display = 'none';
  }
  moveToStep('4',generationTopControls.querySelector('#ws-generation-background-host'));
  moveToStep('4',right.querySelector('[data-ws-inspector="generation"]'));
  const protectionSection=[...generationPanelRoot.querySelectorAll('.sl-section-heading h3')].find(node=>node.textContent==='结构与细节保护')?.closest('.sl-panel-section');
  // One visible advanced card, without a shared collapse that hides both sections.
  moveToStep('8',protectionSection);
  const advancedSection=generationPanelRoot.querySelector('.sl-advanced-section');
  const advancedContent=advancedSection?.querySelector('[data-role="advanced-content"]');
  if(advancedContent){
    const directContent=document.createElement('div');directContent.className='ws-advanced-direct';
    while(advancedContent.firstChild)directContent.append(advancedContent.firstChild);
    advancedContent.after(directContent);
    advancedContent.classList.add('ws-retired-controls');
    advancedSection.querySelector('[data-action="toggle-advanced"]')?.classList.add('ws-retired-controls');
  }
  for(const node of [steps.get('8').closest('.ws-step-card'),protectionSection,advancedSection])node?.setAttribute('data-ws-no-disclosure','');
  moveToStep('8',advancedSection);
  moveToStep('5',right.querySelector('[data-ws-inspector="color"]'));
  for(const panel of ['edit','check','material','build'])moveToStep('6',right.querySelector(`[data-ws-inspector="${panel}"]`));
  // Keep the original delegated generation event root around the moved live
  // controls, so preset/advanced actions and syncUI retain their bindings.
  const generationParent = generationPanelRoot.parentElement;
  while (generationPanelRoot.firstChild) generationParent.insertBefore(generationPanelRoot.firstChild, generationPanelRoot);
  generationPanelRoot.remove();
  for (const content of steps.values()) generationPanelRoot.append(content.closest('.ws-step-card'));
  inspectorScroll.append(generationPanelRoot);
  // Parameters only: reuse existing cards; do not replace the v3 layout shell.
  const nativeEngineField = document.createElement('label');
  nativeEngineField.className = 'ws-field';
  const nativeEngineSelect = $('#ws-engine');
  nativeEngineField.append('生成引擎', nativeEngineSelect);
  nativeEngineSelect.hidden = false;
  steps.get('5').prepend(nativeEngineField);
  // One production entry. Preserve compatibility config, but never let a saved
  // native engine's 64-grid defaults take ownership of the shared size model.
  if (get().generation.engine !== 'v2.5') {
    bridge.setGenerationEngine('v2.5');
    store.setState({ generation: { engine: 'v2.5' } });
  }
  const nativeParameterRoot = document.createElement('div');
  nativeParameterRoot.id = 'pindouFullPanel';
  nativeParameterRoot.hidden = true;
  steps.get('8').append(nativeParameterRoot);
  const pindouControls = bindPindouControls({
    root: nativeParameterRoot,
    // Native-only presets cannot act on the unified V2.5 post-processing path.
    // Keep their compatibility controls private rather than expose inert cards.
    presetRoot: null,
    isActive: () => get().generation.engine === 'pindou',
    read: () => get().generation.pindouOptions || bridge.getPindouOptions(),
    sourceSize: () => ({width: bridge.getResult().sourceWidth, height: bridge.getResult().sourceHeight}),
    onChange: config => {
      if (get().generation.engine === 'pindou' && bridge.isGenerating()) bridge.cancelGeneration();
      bridge.setPindouOptions(config);
      store.setState({generation: {pindouOptions: config}, status: {dirty: true}});
      scheduleAutoGenerate();
    },
  });
  right.querySelector('.ws-side-tabs').hidden=true;right.querySelector('.ws-inspector-head').hidden=true;
  steps.get('1').closest('.ws-step-card').querySelector('h2').addEventListener('click',()=>store.setState({ui:{activePanel:'source'}}));
  // ===================== Stage B2 §6：生成前背景预检 =====================
  // 「去除纯色背景」打开后**不立刻静默应用**。先跑一次轻量预检（长边封顶 160，
  // 见 services/background-preview-service.mjs），把结论摆到画布下方，由用户选
  // [应用] 还是 [保留背景]。
  //
  // 预检**不是放行凭证**：真正的判定在生成时由 generateV2 在真实格数上重跑一遍
  // （smart-preprocessing/background-reliability.mjs）。所以预检乐观一点也不会
  // 让主体被误删 —— 它只决定「要不要问用户」，不决定「删哪些格」。
  let backgroundPreviewRunning = false;

  function hideBackgroundPreview() {
    const strip = $("#ws-bg-preview");
    if (!strip) return;
    strip.hidden = true;
    // 顺手清掉上一次的结论标记。留着 "probing" 会造出「条子已经收起来了、
    // 状态却还写着正在检查」这种自相矛盾的残留 —— 预检返回 null（没有源图）
    // 走兜底路径时就会留下它，后续任何读取都会读到过期的结论。
    delete strip.dataset.status;
  }

  /**
   * 预检跑不出来时的兜底：收起预检条 + **真的把生成发出去**。
   *
   * 只 `hideBackgroundPreview()` 是不够的 —— 条子消失了、图还是旧的、也没有任何
   * 提示。用户点了「小白一键」，模式高亮着，画布却没变，而且没有任何线索说明
   * 为什么。这正是本项目一直在清的那类「静默失效」形状：
   * 注释写着「静默退回直接生成」，代码却没生成。
   *
   * 兜底之后由引擎侧的可靠性门（B2）在**真实格数**上重新判定要不要去背景，
   * 所以这里不需要、也不应该在 UI 侧替它做决定。
   */
  function fallbackToDirectGeneration() {
    hideBackgroundPreview();
    scheduleAutoGenerate(0);
  }

  /**
   * 阶段 3：预检条按模式分流。
   *   · auto + reliable → [应用] / [保留背景]：移除与否由用户拍板（B2 §6）；
   *   · auto + 不可靠    → [知道了]：文案说明为什么不动原图；
   *   · keep / transparent → [知道了]：模式是用户显式选的，结果确定，
   *     预检条只负责告知（透明格数估算），不提供「反悔」按钮 ——
   *     反悔的入口是上面的三张卡片本身。
   *
   * ⚠️ 三种形态里**只有 auto + reliable 会拦住生成**。其余两种告知完就出图
   * （见 requestBackgroundPreview 末尾）。把「告知」也做成一道必须点掉的关卡，
   * 用户看到的就是「点了背景模式，图没变、也没反应」。
   */
  function showBackgroundPreview(result, mode = "auto") {
    const strip = $("#ws-bg-preview");
    const text = $("#ws-bg-preview-text");
    const apply = $("#ws-bg-preview-apply");
    const keep = $("#ws-bg-preview-keep");
    const dismiss = $("#ws-bg-preview-dismiss");
    if (!strip || !text) return;
    text.textContent = result?.message || "已保持原图。";
    if (mode === "auto") {
      const reliable = Boolean(result?.reliable);
      strip.dataset.status = reliable ? "reliable" : "keep";
      if (apply) apply.hidden = !reliable;
      if (keep) keep.hidden = !reliable;
      if (dismiss) dismiss.hidden = reliable;
    } else {
      strip.dataset.status = "info";
      if (apply) apply.hidden = true;
      if (keep) keep.hidden = true;
      if (dismiss) dismiss.hidden = false;
    }
    strip.hidden = false;
  }

  /**
   * 跑一次背景预检。
   * 源图解码 / 裁剪变换由 app.js 侧完成（bridge.previewBackgroundRemoval），
   * 工作台只管「什么时候问、怎么显示」。
   *
   * 阶段 3：`mode` 决定预检问哪个问题（见 services/background-mode.mjs）。
   * 非 auto 模式预检结束后**照常生成** —— 模式选择本身就是确认，
   * 预检条只是告知；只有 auto 模式等用户点 [应用] / [保留 background]。
   */
  /**
   * 预检结论 → **要不要等用户拍板**。只有「auto + 可靠」才拦。
   *
   * 抽成纯函数是为了能被单测直接钉住。这条规则原来是内联的三元判断，
   * 谁把它改回「非 auto 才继续生成」，用户那边立刻变成「点了背景模式、
   * 图没变也没反应」—— 而那种回归在界面上完全看不出来。
   */
  function backgroundPreviewNeedsUserDecision(mode, result) {
    return mode === "auto" && Boolean(result?.reliable);
  }

  async function requestBackgroundPreview(mode = "auto") {
    if (backgroundPreviewRunning) return;
    const documentKey=bridge.getWorkbenchDocumentKey?.();
    const strip = $("#ws-bg-preview");
    const text = $("#ws-bg-preview-text");
    if (!strip || !text) { scheduleAutoGenerate(0); return; }
    const size = bridge.getGenerationSize?.() || null;
    // 还没有源图 / 尺寸未解析 → 没有什么可预检的，直接按老路径生成。
    if (!size?.width || !size?.height || typeof bridge.previewBackgroundRemoval !== "function") {
      hideBackgroundPreview();
      scheduleAutoGenerate(0);
      return;
    }
    backgroundPreviewRunning = true;
    text.textContent = mode === "auto" ? "正在检测背景…" : "正在检查透明区域…";
    strip.dataset.status = "probing";
    const apply = $("#ws-bg-preview-apply");
    const keep = $("#ws-bg-preview-keep");
    const dismiss = $("#ws-bg-preview-dismiss");
    if (apply) apply.hidden = true;
    if (keep) keep.hidden = true;
    if (dismiss) dismiss.hidden = true;
    strip.hidden = false;
    try {
      const result = await bridge.previewBackgroundRemoval({ width: size.width, height: size.height, mode });
      if(documentKey!==bridge.getWorkbenchDocumentKey?.())return;
      if (!result) { fallbackToDirectGeneration(); return; }
      showBackgroundPreview(result, mode);
      // 只有「auto + 可靠」这一种情况才真的需要用户拍板（[应用] / [保留背景]）——
      // 那是唯一一个「删不删」双方都有道理的场景。
      // 其余全部**告知完就照常生成**：
      //   · keep / transparent：模式是用户显式选的，结果确定；
      //   · auto + 不可靠：引擎的可靠性门无论如何都会保持原图，再拦一道
      //     「知道了」只是白让用户多点一次 —— 用户看到的正是「点了背景模式，
      //     图一点没变，也没反应」，因为出图那一步被这条通知挡住了。
      if (!backgroundPreviewNeedsUserDecision(mode, result)) scheduleAutoGenerate(0);
    } catch {
      if(documentKey!==bridge.getWorkbenchDocumentKey?.())return;
      // 预检失败不该挡住生成：静默退回「直接生成」，由引擎侧的可靠性门兜底。
      fallbackToDirectGeneration();
    } finally {
      if(documentKey===bridge.getWorkbenchDocumentKey?.())backgroundPreviewRunning = false;
    }
  }

  /**
   * 用户选择「保留背景」：把模式切到**保留背景**卡片（面板 + state 一起），
   * 再生成。按钮文案与卡片标题同名 —— 用户在哪看到的字样，点的就是哪个模式，
   * 不搞「按钮叫保留、落地却是另一个模式」的翻译差。
   */
  function keepBackgroundAndGenerate() {
    hideBackgroundPreview();
    generationPanel.setState({ backgroundMode: "keep" }, false);
    store.setState({ generation: { backgroundMode: "keep", backgroundRemoval: false, autoBackground: false } });
    scheduleAutoGenerate(0);
  }

  $("#ws-bg-preview-apply")?.addEventListener("click", () => { hideBackgroundPreview(); scheduleAutoGenerate(0); });
  $("#ws-bg-preview-keep")?.addEventListener("click", keepBackgroundAndGenerate);
  $("#ws-bg-preview-dismiss")?.addEventListener("click", () => { hideBackgroundPreview(); scheduleAutoGenerate(0); });

  $("#ws-engine").addEventListener("change", (event) => {
    const engine = 'v2.5';
    if (bridge.isGenerating()) bridge.cancelGeneration();
    bridge.setGenerationEngine(engine);
    store.setState({ generation: { engine }, status: { dirty: true } });
    scheduleAutoGenerate(0);
  });
  $("#ws-legacy-retry").addEventListener("click", async () => {
    $("#ws-engine").value = "legacy";
    bridge.setGenerationEngine("legacy");
    store.setState({ generation: { engine: "legacy" }, status: { generationError: null } });
    try { await generation.generate({ engine: "legacy", overwriteApproved: true }); }
    catch (error) { store.setState({ status: { generationError: error.message } }); }
  });
  $("#ws-bead-size").addEventListener("change", (event) => store.setState({ canvas: { beadSize: Number(event.target.value) } }));
  $("#ws-brand").addEventListener("change", (event) => { palettes.setActivePalette(event.target.value); refreshPaletteOptions(); scheduleAutoGenerate(0); });
  $("#ws-palette-size").addEventListener("change", (event) => { palettes.setActivePalette($("#ws-brand").value, Number(event.target.value)); refreshPaletteOptions(); scheduleAutoGenerate(0); });
  // 「重新生成」平时隐藏：只有存在手动编辑、自动生成主动让路时才出现，作为显式覆盖出口。
  $("#ws-generate").addEventListener("click", async () => { if (bridge.getResult().manualEdited && !await askConfirmation("重新生成会覆盖当前手动修改。继续吗？")) return;
    try { await generation.generate({ overwriteApproved: true }); } catch (error) { store.setState({ status: { notice: error.message } }); } });
  // 取消生成（B3 §29）：真 terminate Worker。被取消的那次以 AbortError 结束，
  // 不会写成「生成失败」，所以这里不需要额外压错误状态。
  //
  // 提示文案必须走 store 而不是直接写 #ws-status：直接写会被 setState 触发的
  // paint() 立刻覆盖成「已生成」，用户根本看不到自己那一下的结果（实测踩过）。
  $("#ws-cancel-generate").addEventListener("click", () => {
    const cancelled = generation.cancel() === true;
    store.setState({
      status: {
        generating: false,
        generationError: null,
        notice: cancelled ? "已取消生成" : "当前没有正在进行的生成",
      },
    });
  });
  const projectMenu = $(".ws-project-menu");
  projectMenu.addEventListener("click", (event) => {
    if (event.target.closest('[role="menuitem"]')) projectMenu.open = false;
  }, true);
  document.addEventListener("pointerdown", (event) => {
    if (!projectMenu.contains(event.target)) projectMenu.open = false;
  });
  $("#ws-import-again").addEventListener("click", () => {
    // 必须在这次 click 的同步用户手势里打开文件选择器。经过异步 dialog/await 后，
    // Safari 与部分 Chromium 会把 input.click() 当成非用户触发并直接拦截。
    if (bridge.getResult().manualEdited && !window.confirm("换图会移除当前手动修改。继续吗？")) return;
    bridge.importImage({ overwriteApproved: true });
  });
  $("#ws-source-open").addEventListener("click", () => openSourcePreprocessing());
  $("#ws-new-blank").addEventListener("click", () => document.querySelector("#blank-board-modal")?.showModal());
  // 「导入现成图纸」现在走新的图纸识别面板（色号网格 + 自动裁剪边框/图例/色号统计）。
  // 落地页「智能工具 → 直接导入图纸」仍走旧的 #direct-pattern-file-input 链路，那条不动。
  // 面板在文件后段才构造（要用到 notify / askConfirmation），所以这里先挂一个延迟解析的引用。
  let patternImportPanel = null;
  $("#ws-import-pattern").addEventListener("click", () => patternImportPanel?.open());
  $("#ws-save-project").addEventListener("click", () => {
    if (!get().status.hasPattern) return;
    try { bridge.downloadProjectJson(get().project.name); void autoDraft?.discard?.(); }
    catch(error) { notify(`工程保存失败：${error.message}`); }
  });
  const railPreferenceKey = "libms.workspace.toolRail.collapsed";
  const setRailCollapsed = (collapsed) => {
    left.classList.toggle("is-collapsed", collapsed);
    grid.style.setProperty("--ws-rail-width", collapsed ? "54px" : "58px");
    $("#ws-rail-collapse").textContent = collapsed ? "›" : "‹";
    $("#ws-rail-collapse").setAttribute("aria-label", collapsed ? "展开工具栏" : "收起工具栏");
    $("#ws-rail-collapse").title = collapsed ? "展开工具栏" : "收起工具栏";
    try { localStorage.setItem(railPreferenceKey, collapsed ? "1" : "0"); } catch {}
    requestAnimationFrame(() => { viewport?.fitToViewport?.();  });
  };
  try { setRailCollapsed(localStorage.getItem(railPreferenceKey) === "1"); } catch { setRailCollapsed(false); }
  $("#ws-rail-collapse").addEventListener("click", () => setRailCollapsed(!left.classList.contains("is-collapsed")));
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") top.querySelector(".ws-project-menu")?.removeAttribute("open"); });
  $("#ws-open-editor").addEventListener("click", () => bridge.openEditor());
  $("#ws-making").addEventListener("click", () => bridge.openMaking());
  // 旧页面曾在同一按钮上绑定“直接打开图纸预览”。捕获阶段截断它，统一只进入 Export V2。
  const legacyExportButton=$("#ws-export"),exportButton=legacyExportButton.cloneNode(true);
  exportButton.removeAttribute("onclick");legacyExportButton.replaceWith(exportButton);
  exportButton.addEventListener("click", (event) => { event.preventDefault();event.stopPropagation();store.setState({ ui: { exportDrawerOpen: true } });setTimeout(() => { drawer.classList.add("open");refreshPosterPreview(); }, 0); });
  $("#ws-export-close").addEventListener("click", () => { store.setState({ ui: { exportDrawerOpen: false } }); drawer.classList.remove("open"); });
  document.addEventListener("pointerdown", event => {
    if (!drawer.classList.contains("open") || drawer.contains(event.target)) return;
    store.setState({ ui: { exportDrawerOpen: false } });
    drawer.classList.remove("open");
  }, true);
  drawer.addEventListener("click", async (event) => { const button = event.target.closest("[data-ws-export]"); if (!button) return; try { $("#ws-export-message").textContent = "正在准备导出…"; await exports.export(button.dataset.wsExport); $("#ws-export-message").textContent = "已启动下载"; } catch (error) { $("#ws-export-message").textContent = error.message; } });
  const posterConfig=()=>({ratio:$("#ws-poster-ratio").value,background:$("#ws-poster-background").value,solidColor:$("#ws-poster-solid-color").value,artworkSize:$("#ws-poster-size").value,backing:$("#ws-poster-backing-paper").value,brand:$("#ws-poster-brand").value,showLogo:$("#ws-poster-logo").checked,removeBackground:$("#ws-poster-transparent").checked,signatureText:$("#ws-poster-signature").value,signaturePrefix:$("#ws-poster-prefix").value,signatureStyle:$("#ws-poster-style").value,showTitle:$("#ws-poster-title-toggle").checked,showMetadata:$("#ws-poster-meta").checked});
  let posterPreviewToken=0;const refreshPosterPreview=async()=>{if(!get().status.hasPattern)return;const token=++posterPreviewToken,preview=await exportV2.previewPoster(posterConfig(),{width:300});if(token!==posterPreviewToken)return;const canvas=$("#ws-poster-preview"),ctx=canvas.getContext("2d");canvas.width=preview.width;canvas.height=preview.height;ctx.drawImage(preview,0,0);const hint=$("#ws-poster-background-status");if(hint)hint.textContent=preview.dataset.backgroundStatus==="removed"?"已去除边缘连通浅色底；同色主体也可能受影响，请核对预览。原图纸不变。":preview.dataset.backgroundStatus==="ambiguous"?"外围含复杂底色或原图杂线，无法安全自动去除。请先清理或导入透明作品，避免误删主体。":"透明空格保持透明。可勾选海报去底色并核对预览；与背景连通的同色主体也可能移除，原图纸不变。";};
  ["ws-poster-ratio","ws-poster-background","ws-poster-size","ws-poster-backing-paper","ws-poster-brand","ws-poster-logo","ws-poster-transparent","ws-poster-signature","ws-poster-prefix","ws-poster-style","ws-poster-title-toggle","ws-poster-meta"].forEach(id=>$("#"+id).addEventListener(id==="ws-poster-signature"?"input":"change",()=>{$("#ws-poster-solid-controls").hidden=$("#ws-poster-background").value!=="solid";refreshPosterPreview();}));
  $("#ws-poster-solid-color").addEventListener("input",event=>{$("#ws-poster-solid-hex").value=event.target.value.toUpperCase();refreshPosterPreview();});
  $("#ws-poster-solid-hex").addEventListener("input",event=>{if(/^#[0-9a-f]{6}$/i.test(event.target.value)){$("#ws-poster-solid-color").value=event.target.value;refreshPosterPreview();}});
  drawer.addEventListener("click", async (event) => { const button=event.target.closest("[data-export-v2]");if(!button)return;const options={quality:$("#ws-export-quality").value,showGrid:$("#ws-export-grid").checked,showCodes:$("#ws-export-codes").checked,showCoordinates:$("#ws-export-coords").checked,majorGridInterval,mirror:$("#ws-export-mirror").value};try{$("#ws-export-message").textContent="正在以目标分辨率绘制…";if(button.dataset.exportV2==="png")await exportV2.png(options);else if(button.dataset.exportV2==="pdf")await exportV2.pdf(options);else if(button.dataset.exportV2==="pixler")await exportV2.pixler();else if(button.dataset.exportV2==="poster")await exportV2.poster(posterConfig());else await exportV2.boards({showCodes:$("#ws-board-codes").checked,showGrid:$("#ws-board-grid").checked,majorGridInterval,mirror:options.mirror});$("#ws-export-message").textContent="已启动下载";}catch(error){$("#ws-export-message").textContent=error.message;}});
  $("#ws-export-title").addEventListener("input",event=>store.setState({project:{name:$('#ws-export-mirror').value==='none'?event.target.value:event.target.value.replace(/\s*·\s*镜像$/,'')},status:{dirty:true}}));
  $('#ws-export-mirror').addEventListener('change',()=>{cellColorPopover.close();paint(get(),{exportSettings:get().exportSettings});renderer.requestDraw();});
  $("#ws-export-quality").addEventListener("change",()=>paint(get(),{exportSettings:get().exportSettings}));
  [["#ws-export-grid","showGrid"],["#ws-export-codes","showCodes"],["#ws-export-coords","showCoordinates"]].forEach(([selector, field]) => $(selector).addEventListener("change", (event) => store.setState({ exportSettings: { pattern: { ...get().exportSettings.pattern, [field]: event.target.checked } } })));
  $("#ws-grid").addEventListener("change", (event) => store.setState({ view: { showGrid: event.target.checked } }));
  store.setState({ view: { showCodes: Boolean(readEditorPreference("codes", get().view.showCodes)) } });
  $("#ws-codes").addEventListener("change", (event) => { saveEditorPreference("codes", event.target.checked); store.setState({ view: { showCodes: event.target.checked } }); });
  viewBar.addEventListener("click", (event) => { const button = event.target.closest("[data-ws-view]"); if (button) store.setState({ view: { mode: button.dataset.wsView } }); });
  const well = $("#ws-canvas-well"), layers = $("#ws-canvas-layers");
  const viewport = createViewportService(store, () => ({ viewportWidth: well.clientWidth, viewportHeight: well.clientHeight,
    gridWidth: bridge.getResult().width || 0, gridHeight: bridge.getResult().height || 0 }));
  let popoverSelection=null,popoverSelectionRevision=0;
  let requestColorPreviewDraw=()=>{};
  const cellColorPopover = createCellColorPopover({host:well,viewport,surfaces,onPreviewChange:()=>requestColorPreviewDraw(),getEditor:()=>get().editor,
    getColor:(x,y)=>{const color=editorService.getCell(x,y);return color?{...color,paletteId:paletteIdOf(color)}:null;},
    getContextKey:()=>{if(popoverSelection!==get().editor.selection){popoverSelection=get().editor.selection;popoverSelectionRevision++;}return [gridRevision,popoverSelectionRevision];},
    getContextGroups:(source)=>{
      const state=get(), result=bridge.getResult(), region=state.editor.selection;
      const cells=region?selectionCells(region,result.width,result.height):(state.editor.selectedCell?[state.editor.selectedCell]:[]);
      const inside=new Set(cells.map(({x,y})=>`${x},${y}`)), nearby=new Map(), visited=new Set();
      for(const {x,y} of cells)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+dx,ny=y+dy,key=`${nx},${ny}`;
        if(inside.has(key)||visited.has(key))continue;visited.add(key);
        if(nx<0||ny<0||nx>=result.width||ny>=result.height)continue;
        const color=editorService.getCell(nx,ny),id=paletteIdOf(color);
        const real=id&&editorService.resolveColor(id);
        if(real){const prior=nearby.get(id);nearby.set(id,{color:{...real,paletteId:paletteIdOf(real)},count:(prior?.count||0)+1});}
      }
      return buildColorRecommendationGroups(paletteColors(),paletteIdOf(source),
        [...nearby.values()].sort((a,b)=>b.count-a.count||paletteIdOf(a.color).localeCompare(paletteIdOf(b.color))).map(entry=>entry.color));
    },
    getTarget:()=>editorService.resolveColor($("#ws-current-color-target").value),
    targetInput:$("#ws-current-color-target"),localButton:$("#ws-selection-color-replace"),globalButton:$("#ws-current-color-replace"),
    isAvailable:()=>get().status.hasPattern&&!buildActive()&&get().view.mode!=="original"});
  const effectiveReference = () => { const state = get(); return resolveReferenceImage(state.reference, state.source.image); };
  const uploadedReferenceUrl = (state = get()) => {
    const resolved = resolveReferenceImage(state.reference, state.source.image);
    return resolved.isUnderlay ? resolved.url : state.reference.url || '';
  };
  let brushShape = readEditorPreference("brushShape", "square") === "round" ? "round" : "square";
let showMajorGrid=Boolean(readEditorPreference('majorGrid',true)),showCoordinates=true,majorGridInterval=Math.max(3,Math.min(50,Number(readEditorPreference('majorGridInterval',5))||5));
  // 「主网格」只留勾选：间隔固定 5 格，输入框不再暴露（默认打开即可，不需要调）。
  // 元素本身保留（readEditorPreference 仍在读写 majorGridInterval，导出侧也读它），只是不显示。
  const guideControls=document.createElement('span');guideControls.className='ws-grid-guides';guideControls.innerHTML='<label><input type="checkbox" id="ws-major-grid">主网格</label><input type="number" id="ws-major-grid-interval" min="3" max="50" step="1" aria-label="主网格间隔（格）" title="主网格间隔（格）" hidden>';
  viewBar.querySelector('.ws-view-toggles').append(guideControls);
  $('#ws-major-grid').checked=showMajorGrid;$('#ws-major-grid-interval').value=majorGridInterval;
  guideControls.addEventListener('change',()=>{showMajorGrid=$('#ws-major-grid').checked;majorGridInterval=Math.max(3,Math.min(50,Math.round(Number($('#ws-major-grid-interval').value)||5)));$('#ws-major-grid-interval').value=majorGridInterval;saveEditorPreference('majorGrid',showMajorGrid);saveEditorPreference('majorGridInterval',majorGridInterval);renderer.requestDraw();});
  // Fine grid is the default; only the major-grid emphasis needs a visible toggle.
  $('#ws-grid').closest('label').hidden = true;
  store.setState({ view: { showGrid: true } });
  const previewMirror=()=>drawer.classList.contains('open')&&['pattern','print'].includes(drawer.dataset.outputCurrent)?$('#ws-export-mirror').value:'none';
  let splitComparison=null;
  let mirrorCache={};
  const displayResult=()=>{const original=bridge.getResult(),creative=bridge.getCreativeWorkspace?.();const result=creative?{...original,grid:composeCreativeGrid(original.grid,creative,{palette:paletteColors(),locked:bridge.isCellLocked,usedColors:bridge.getResult().colors,revision:gridRevision,excludePathId:pathDraft?.objectId})}:original;const mode=previewMirror();if(mode==='none')return result;if(mirrorCache.grid!==result.grid||mirrorCache.revision!==gridRevision||mirrorCache.mode!==mode)mirrorCache={grid:result.grid,revision:gridRevision,mode,result:{...result,grid:mirroredPreviewGrid(result.grid,mode)}};return mirrorCache.result;};
  const mirrorEditingPreview = () => previewMirror() !== 'none' && get().view.mode !== 'original' && get().reference.displayMode !== 'reference-only';
  const localRecolorToggle = $("#ws-local-recolor-preview");
  let localRecolorScope = null, localRecolorColor = null;
  const localRecolorContext = () => {
    const { selection, selectedCell } = get().editor;
    return { selection, cell: selection ? null : selectedCell, document: bridge.getWorkbenchDocumentKey(), revision: gridRevision };
  };
  const clearStaleLocalRecolor = () => {
    if (!localRecolorScope) return;
    const current = localRecolorContext();
    if (current.document === localRecolorScope.document && current.revision === localRecolorScope.revision
      && current.selection === localRecolorScope.selection && current.cell?.x === localRecolorScope.cell?.x
      && current.cell?.y === localRecolorScope.cell?.y) return;
    localRecolorScope = null;
    localRecolorToggle.checked = false;
  };
  const getLocalRecolorPreview = () => {
    clearStaleLocalRecolor();
    if (!localRecolorScope || localRecolorToggle.disabled || buildActive()) return null;
    return localRecolorColor ? {
      color: localRecolorColor, selection: localRecolorScope.selection, cell: localRecolorScope.cell,
      isLocked: (x, y) => bridge.isCellLocked?.(x, y),
    } : null;
  };
  let stampConfig = null;
  let pathDraft = null;
  let keyboardCompare = false;
  const displayedReference=()=>{
    const ref=effectiveReference();
    return keyboardCompare&&uploadedReferenceUrl()?{...ref,visible:true,displayMode:'reference-only',adjusting:false}:ref;
  };
  const renderer = createCanvasRenderer(layers, viewport, displayResult, () => ({...get().view,showMajorGrid,showCoordinates,majorGridInterval,...(keyboardCompare ? { mode: uploadedReferenceUrl() ? 'pattern' : 'original' } : mirrorEditingPreview() ? { mode: 'pattern' } : {})}), () => (mirrorEditingPreview()?{brushShape}:({...get().editor,brushShape,colorHoverPreview:cellColorPopover.getPreview(),localRecolorPreview:getLocalRecolorPreview(),previewSelectedCell:get().editor.selectedCell,...(cellColorPopover.isOpen()?{selectedCell:null}:{}),dwellRing})), () => keyboardCompare&&uploadedReferenceUrl()?displayedReference():!mirrorEditingPreview()?effectiveReference():{visible:false}, (code) => editorService.resolveColor(code), () => previewMirror()==='none'?resolveDiagnosticOverlayIssues({visible:diagnosticOverlayVisible,issues:diagnosticOverlayIssues,inspection:inspectionState}):[], () => previewMirror()==='none'?repairPreview:null,()=>splitComparison?.getState());
  const importPreview=createImportPreviewController({host:layers,onVisible:()=>{
    $('#ws-canvas-hint').textContent='快速预览，正在完善图纸';
  }});
  window.addEventListener('libms:artwork-upload-started',event=>{ sourceImportPending = true; sizeSourceRevision += 1; clearTimeout(autoGenTimer); autoGenQueued = false; multipleDetectionController?.abort(); clearTimeout(liveGenerationSizeTimer); localAIBackground.cancel(); if(event.detail?.file)importPreview.showPending(event.detail.file).catch(()=>{});else importPreview.hide(); });
  window.addEventListener('libms:project-result',()=>importPreview.hide());
  window.addEventListener('libms:generation-error',()=>{sourceImportPending=false;importPreview.hide();});
  window.addEventListener('libms:artwork-source-reset',()=>{sourceImportPending=false;sizeSourceRevision+=1;multipleDetectionController?.abort();clearTimeout(autoGenTimer);autoGenQueued=false;localAIBackground.cancel();importPreview.hide();});
  const sizeDragPreview = createSizeDragPreview(layers, viewport, () => bridge.getResult());
  const splitComparisonButton=document.createElement('button');splitComparisonButton.type='button';splitComparisonButton.className='ws-button';splitComparisonButton.textContent='分割对照';splitComparisonButton.title='拖动分隔线比较生成输入与图纸，不改变作品';
  viewBar.querySelector('.ws-view-modes').append(splitComparisonButton);
  well.setAttribute('role','group');
  splitComparison=createSplitComparisonController({host:well,button:splitComparisonButton,
    canShow:()=>Boolean(bridge.getResult().grid?.length&&bridge.getResult().sourceUrl)&&get().ui.activePanel!=='source'&&get().view.mode!=='original'&&effectiveReference()?.displayMode!=='reference-only'&&previewMirror()==='none'&&!sizeDragPreview.isActive(),
    getBox:()=>{const r=bridge.getResult(),from=viewport.gridToScreen(0,0),to=viewport.gridToScreen(r.width,r.height);return{x:from.x,y:from.y,width:to.x-from.x,height:to.y-from.y};},
    onChange:()=>renderer.requestDraw(),
  });
  let splitSource=bridge.getResult().sourceUrl;
  const unsubscribeSplitComparison=store.subscribe(()=>{const url=bridge.getResult().sourceUrl;if(url!==splitSource){splitSource=url;splitComparison.reset();}else splitComparison.refresh();});
  attachArtworkBirthController({ container: layers, preferenceHost: viewBar.querySelector('.ws-view-toggles'), compactPreferenceHost: top, viewport, bridge, onFinish: () => renderer.requestDraw() });
  const syncMirrorHeading=()=>{const input=$('#ws-project-name');input.value=mirroredTitle(get().project.name,previewMirror());input.readOnly=previewMirror()!=='none';renderer.requestDraw();};
  new MutationObserver(syncMirrorHeading).observe(drawer,{attributes:true,attributeFilter:['class','data-output-current']});
  $('#ws-export-mirror').addEventListener('change',syncMirrorHeading);
  requestColorPreviewDraw=()=>renderer.requestDraw();
  const sourceCanvas = $("#ws-source-canvas"), sourcePreview = $("#ws-source-preview");
  const cropHandles=document.createElement('div');cropHandles.className='ws-source-crop-handles';cropHandles.hidden=true;cropHandles.setAttribute('aria-hidden','true');
  for(const handle of ['nw','n','ne','e','se','s','sw','w']){const mark=document.createElement('span');mark.dataset.sourceCropHandle=handle;cropHandles.append(mark);}well.append(cropHandles);
  let sourceImage = null, sourceImageUrl = "", sourceLayout = null, sourceDrawPending = false, sourceEditSnapshot=null;
  let orientedSourceCache=null,sourceAdjustmentPreviewActive=false,sourceAdjustmentPreviewTimer=null;
  let referenceSampleImage = null, referenceSampleUrl = "", referenceSamplePromise = null;
  const requestSourceDraw = () => { if (!sourceDrawPending) { sourceDrawPending = true; requestAnimationFrame(drawSourceEditor); } };
  const loadSourceEditorImage = () => {
    const url = bridge.getResult().sourceOriginalUrl;
    if (!url || url === sourceImageUrl) return;
    sourceImageUrl = url; sourceImage = null;
    const load=bridge.loadSourceImage?bridge.loadSourceImage():new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=url;});
    load.then(image=>{if(sourceImageUrl===url){sourceImage=image;orientedSourceCache=null;requestSourceDraw();}}).catch(()=>notify('原图加载失败，请重新导入图片。'));
  };
  const drawSourceEditor = () => {
    sourceDrawPending = false;
    loadSourceEditorImage(); if (!sourceImage) return;
    const transform=bridge.getSourceTransform();
    const preview=renderSourceTransform(sourceImage,transform,Math.min(360,sourcePreview.clientWidth || 300));
    if(sourcePreview.width!==preview.width)sourcePreview.width=preview.width;
    if(sourcePreview.height!==preview.height)sourcePreview.height=preview.height;
    const previewContext=sourcePreview.getContext("2d");previewContext.clearRect(0,0,preview.width,preview.height);previewContext.drawImage(preview,0,0);
    const geometry=sourceOutputGeometry(sourceImage.naturalWidth,sourceImage.naturalHeight,transform);
    $("#ws-source-size").textContent=`处理后 ${geometry.width} × ${geometry.height} px，调整基于上传原图。`;
    if (get().ui.activePanel !== "source") return;
    const dpr = Math.min(3,Math.max(1,window.devicePixelRatio||1)), w=well.clientWidth,h=well.clientHeight;
    if(sourceCanvas.width!==Math.round(w*dpr))sourceCanvas.width=Math.round(w*dpr);
    if(sourceCanvas.height!==Math.round(h*dpr))sourceCanvas.height=Math.round(h*dpr);
    sourceCanvas.style.width=`${w}px`; sourceCanvas.style.height=`${h}px`;
    const context=sourceCanvas.getContext("2d"); context.setTransform(dpr,0,0,dpr,0,0); context.clearRect(0,0,w,h);
    const canonical=canonicalizeSourceTransform(transform,sourceImage.naturalWidth,sourceImage.naturalHeight);
    const previewLimit=sourceAdjustmentPreviewActive?512:960;
    // 这个 key 必须**逐个列出所有参与绘制的色调键**。漏一个的后果不是报错，
    // 而是那个滑杆的预览永远停在旧帧（生成侧却是对的），看着像「滑杆坏了」。
    // hue / gamma 是 2026-10-19 补的。
    const orientationKey=JSON.stringify([sourceImageUrl,canonical.rotation,canonical.flipX,canonical.flipY,canonical.brightness,canonical.contrast,canonical.saturation,canonical.hue,canonical.gamma,canonical.sharpen,w,h,previewLimit]);
    if(orientedSourceCache?.key!==orientationKey)orientedSourceCache={key:orientationKey,canvas:renderSourceOrientation(sourceImage,canonical,Math.min(previewLimit,Math.max(w,h,1)),{adjustments:true})};
    const oriented=orientedSourceCache.canvas,swap=canonical.rotation%180!==0;
    const naturalWidth=swap?sourceImage.naturalHeight:sourceImage.naturalWidth,naturalHeight=swap?sourceImage.naturalWidth:sourceImage.naturalHeight;
    const scale=Math.min(Math.max(1,w-48)/naturalWidth,Math.max(1,h-48)/naturalHeight,1);
    sourceLayout={x:(w-naturalWidth*scale)/2,y:(h-naturalHeight*scale)/2,width:naturalWidth*scale,height:naturalHeight*scale};
    context.drawImage(oriented,sourceLayout.x,sourceLayout.y,sourceLayout.width,sourceLayout.height);
    const crop=canonical.crop||{x:0,y:0,width:1,height:1};
    if (crop) { const x=sourceLayout.x+crop.x*sourceLayout.width,y=sourceLayout.y+crop.y*sourceLayout.height,cw=crop.width*sourceLayout.width,ch=crop.height*sourceLayout.height;
      context.fillStyle="rgba(14,25,34,.45)"; context.fillRect(sourceLayout.x,sourceLayout.y,sourceLayout.width,Math.max(0,y-sourceLayout.y));
      context.fillRect(sourceLayout.x,y,Math.max(0,x-sourceLayout.x),ch); context.fillRect(x+cw,y,Math.max(0,sourceLayout.x+sourceLayout.width-x-cw),ch);
      context.fillRect(sourceLayout.x,y+ch,sourceLayout.width,Math.max(0,sourceLayout.y+sourceLayout.height-y-ch));
      context.strokeStyle="#ffffff";context.lineWidth=2;context.strokeRect(x,y,cw,ch);
      context.strokeStyle='#222';context.lineWidth=1;
      for(const [hx,hy] of Object.values(cropHandlePoints(crop))){const px=sourceLayout.x+hx*sourceLayout.width,py=sourceLayout.y+hy*sourceLayout.height;context.fillStyle='#fff';context.fillRect(px-4,py-4,8,8);context.strokeRect(px-4,py-4,8,8);}
      for(const [handle,[hx,hy]] of Object.entries(cropHandlePoints(crop))){const mark=cropHandles.querySelector(`[data-source-crop-handle="${handle}"]`);mark.style.left=`${sourceLayout.x+hx*sourceLayout.width}px`;mark.style.top=`${sourceLayout.y+hy*sourceLayout.height}px`;}
    }
  };
  const sourceNorm = (event) => { if (!sourceLayout) return null; const p=point(event);
    return {x:clamp((p.x-sourceLayout.x)/sourceLayout.width,0,1),y:clamp((p.y-sourceLayout.y)/sourceLayout.height,0,1)}; };
  const sourcePickCandidates = createSourcePickCandidates({host:well,onPick:pickCurrentColor,getContextKey:()=>JSON.stringify([bridge.getWorkbenchDocumentKey?.(),paletteColors().map(paletteIdOf)])});
  const originalSourcePoint = norm => {
    const t=canonicalSource();let {x,y}=norm;
    if(t.flipX)x=1-x;if(t.flipY)y=1-y;
    return t.rotation===90?{x:y,y:1-x}:t.rotation===180?{x:1-x,y:1-y}:t.rotation===270?{x:1-y,y:x}:{x,y};
  };
  const sampleOriginalSource = (norm, image = sourceImage, anchor) => {
    referencePickRequest++;
    if (!image || !norm) return;
    const width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
    const x=Math.min(width-1,Math.floor(norm.x*width)),y=Math.min(height-1,Math.floor(norm.y*height));
    const sample=document.createElement("canvas");sample.width=1;sample.height=1;
    const ctx=sample.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,x,y,1,1,0,0,1,1);
    const rgba=[...ctx.getImageData(0,0,1,1).data];
    if (rgba[3] === 0) return null;
    const rgb=rgba.slice(0,3);
    const hex="#"+rgb.map((channel)=>channel.toString(16).padStart(2,"0")).join("").toUpperCase();
    const matched=bridge.getNearestPaletteCandidates(rgb);
    if(anchor)sourcePickCandidates.show(matched.candidates,anchor);
    $("#ws-source-sample").innerHTML=`<strong>原图 X${x+1} / Y${y+1}，RGB ${rgb.join(",")}，${hex}</strong><p>现有色卡最近：${colorChip(editorService.resolveColor(matched.nearest), matched.nearest || "—")}</p><div>${matched.candidates.map((color)=>`<button type="button" data-ws-source-candidate="${esc(color.code)}">${colorChip(color)}，ΔE ${color.distance.toFixed(1)}</button>`).join("")}</div>`;
    return matched;
  };
  let referencePickRequest=0;
  const sampleIndependentReference = p => {
    originalPickRequest++;
    const request=++referencePickRequest;
    const documentKey=bridge.getWorkbenchDocumentKey?.();
    const referenceContext=effectiveReference(),ref=displayedReference(),url=ref.url;
    if (!url || ref.visible === false || ref.displayMode === 'grid-only') { notify('请先显示参考图，再使用参考图取色'); return; }
    if (referenceSampleUrl !== url) {
      referenceSampleUrl = url; referenceSampleImage = null;
      referenceSamplePromise = new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => { if (referenceSampleUrl === url) referenceSampleImage = image; resolve(image); };
        image.onerror = () => reject(new Error('参考图加载失败'));
        image.src = url;
      });
    }
    const sample = image => {
      const currentReference=effectiveReference();
      if(request!==referencePickRequest||documentKey!==bridge.getWorkbenchDocumentKey?.()||Object.keys(referenceContext).some(key=>currentReference[key]!==referenceContext[key]))return;
      if (referenceSampleUrl !== url || !image?.naturalWidth) return;
      const origin = viewport.gridToScreen(0, 0), cell = BASE_CELL * get().view.zoom;
      const box = { x: origin.x, y: origin.y, width: bridge.getResult().width * cell, height: bridge.getResult().height * cell, cell };
      const pixel = referencePixelAt(p, image.naturalWidth, image.naturalHeight, box, ref);
      if (!pixel) { notify('请在参考图覆盖范围内点击取色'); return; }
      try {
        const canvas = document.createElement('canvas'); canvas.width = 1; canvas.height = 1;
        const context = canvas.getContext('2d', { willReadFrequently: true }); context.drawImage(image, pixel.x, pixel.y, 1, 1, 0, 0, 1, 1);
        const rgba = sampleReferencePixel(context.getImageData(0, 0, 1, 1), { x: 0, y: 0 });
        if (!rgba) { notify('取色位置透明，没有可用颜色'); return; }
        const match = bridge.getNearestPaletteCandidates(rgba.rgb);
        const candidates = (match?.candidates || []).slice(0, 6);
        sourcePickCandidates.show(candidates,p);
        $('#ws-reference-candidates').innerHTML = candidates.map(color => `<button type="button" data-reference-candidate="${esc(paletteIdOf(color) || color.code)}" title="${esc(color.code)}，ΔE ${Number(color.distance || 0).toFixed(1)}">${colorChip(color)}</button>`).join('') || '没有匹配到可用色卡';
        if (match?.nearest) pickCurrentColor(match.nearest);
        notify(`参考图取色：${rgba.rgb.join(', ')}，最近色号 ${match?.nearest || '无'}`);
      } catch (error) {
        notify(error?.name === 'SecurityError' ? '这张参考图受浏览器跨域限制，暂时无法吸取' : `参考图取色失败：${error.message}`);
      }
    };
    if (referenceSampleImage) sample(referenceSampleImage);
    else referenceSamplePromise?.then(sample).catch(error => notify(error.message));
  };
  const setSourcePatch = (patch) => { bridge.setSourceTransform(patch); requestSourceDraw(); };
  const canonicalSource=()=>canonicalizeSourceTransform(bridge.getSourceTransform(),sourceImage?.naturalWidth||1,sourceImage?.naturalHeight||1);
  const openSourcePreprocessing=()=>{
    sourceEditSnapshot={url:bridge.getResult().sourceOriginalUrl,transform:JSON.parse(JSON.stringify(bridge.getSourceTransform())),dirty:get().status.dirty};
    if(sourceImage)setSourcePatch(canonicalSource());
    store.setState({ui:{activePanel:'source'},editor:{tool:'select'}});
    sourceLegacyControls.hidden=false;sourceLegacyControls.scrollIntoView({block:'nearest'});requestSourceDraw();
  };
  const cropController=createSourceCropController({getCrop:()=>canonicalSource().crop,getLayout:()=>sourceLayout,getDimensions:()=>{const t=canonicalSource(),swap=t.rotation%180!==0;return{width:swap?sourceImage.naturalHeight:sourceImage.naturalWidth,height:swap?sourceImage.naturalWidth:sourceImage.naturalHeight};},getRatio:()=>$('#ws-source-ratio').value,setCrop:crop=>setSourcePatch({...canonicalSource(),crop})});
  $("#ws-source-ratio").addEventListener("change", (event) => setSourcePatch({cropRatio:event.target.value}));
  const orientSource=action=>{if(!sourceImage)return;cropController.end(true);setSourcePatch(transformSourceOrientation(bridge.getSourceTransform(),action,sourceImage.naturalWidth,sourceImage.naturalHeight));};
  right.querySelectorAll("[data-ws-source-rotate]").forEach((button) => button.addEventListener("click", () => orientSource(Number(button.dataset.wsSourceRotate)<0?'rotate-left':'rotate-right')));
  right.querySelectorAll("[data-ws-source-flip]").forEach((button) => button.addEventListener("click", () => orientSource(button.dataset.wsSourceFlip==='flipX'?'flip-horizontal':'flip-vertical')));
  $('#ws-source-full').addEventListener('click',()=>{cropController.end(true);setSourcePatch({...canonicalSource(),crop:null});});
  $('#ws-source-cancel').addEventListener('click',()=>{cropController.end(true);const snapshot=sourceEditSnapshot;if(snapshot?.url===bridge.getResult().sourceOriginalUrl)setSourcePatch(snapshot.transform);sourceEditSnapshot=null;store.setState({ui:{activePanel:'project'},...(snapshot?.url===bridge.getResult().sourceOriginalUrl?{status:{dirty:snapshot.dirty}}:{})});});
  $('#ws-source-finish').addEventListener('click',async()=>{if(bridge.getResult().manualEdited&&!await askConfirmation('应用图片预处理会重新生成并覆盖手动编辑，继续吗？'))return;cropController.end(false);try{await generation.generate({overwriteApproved:true});sourceEditSnapshot=null;store.setState({ui:{activePanel:'project'}});}catch(error){$('#ws-source-size').textContent=error.message;}});
  $('#ws-source-reset').textContent='恢复画面调整';
  const sourceAdjustments = attachSourceAdjustmentControls({ root:wrap,getTransform:()=>bridge.getSourceTransform(),setTransform:patch=>bridge.setSourceTransform(patch),requestPreview:()=>{
    sourceAdjustmentPreviewActive=true;clearTimeout(sourceAdjustmentPreviewTimer);requestSourceDraw();
    sourceAdjustmentPreviewTimer=setTimeout(()=>{sourceAdjustmentPreviewActive=false;requestSourceDraw();},160);
  },scheduleGenerate:delay=>{if(get().ui.activePanel!=='source')scheduleAutoGenerate(delay);},hasSource:()=>get().status.hasSource });
  const sourceExpansion = attachSourceExpansionControls({root:wrap,getTransform:()=>bridge.getSourceTransform(),setTransform:patch=>bridge.setSourceTransform(patch),requestPreview:()=>{const details=sourcePreview.closest('details');if(details)details.open=true;requestSourceDraw();},scheduleGenerate:delay=>scheduleAutoGenerate(delay),hasSource:()=>Boolean(bridge.getResult().sourceOriginalUrl)});
  const contourLineLabel = document.createElement('label');
  contourLineLabel.className = 'ws-field';
  const contourLineToggle = document.createElement('input');
  contourLineToggle.type = 'checkbox'; contourLineToggle.id = 'ws-contour-lines';
  contourLineLabel.append(contourLineToggle, document.createTextNode('保留单格细线（V2.5）'));
  wrap.querySelector('[data-ws-inspector="source"]').append(contourLineLabel);
  contourLineToggle.addEventListener('change', () => {
    if (contourLineToggle.checked) bridge.setGenerationEngine('v2.5');
    store.setState({generation:{...(contourLineToggle.checked ? {engine:'v2.5'} : {}),localFusionSampler:contourLineToggle.checked ? 'fusion-contour-lines' : null}});
    scheduleAutoGenerate(0);
  });
  const gridRestoreButton = document.createElement('button');
  gridRestoreButton.type = 'button'; gridRestoreButton.className = 'ws-button';
  gridRestoreButton.textContent = '识别并还原像素网格';
  const gridRestoreStatus = document.createElement('p');
  gridRestoreStatus.className = 'ws-note'; gridRestoreStatus.setAttribute('role', 'status');
  const gridRestoreHost = wrap.querySelector('[data-ws-inspector="source"]');
  gridRestoreHost.append(gridRestoreButton, gridRestoreStatus);
  let gridRestoreController = null;
  gridRestoreButton.addEventListener('click', async () => {
    const url = bridge.getResult().sourceOriginalUrl;
    if (!url) { gridRestoreStatus.textContent = '请先导入图片'; return; }
    const revision = sizeSourceRevision;
    gridRestoreController?.abort(); gridRestoreController = new AbortController();
    gridRestoreButton.disabled = true; gridRestoreStatus.textContent = '正在后台识别网格…';
    try {
      const result = await analyzePixelGrid(url, { signal: gridRestoreController.signal, reconstruct: true });
      if (revision !== sizeSourceRevision || url !== bridge.getResult().sourceOriginalUrl) return;
      if (!result?.grid || !result.blob) { gridRestoreStatus.textContent = '未检测到稳定网格，可手动调整格数'; return; }
      if (!await askConfirmation(`还原为 ${result.grid.width}×${result.grid.height} 格，作为新图导入并重新生成，继续吗？`)) return;
      if (revision !== sizeSourceRevision || url !== bridge.getResult().sourceOriginalUrl) return;
      await bridge.applyProcessedImage(result.blob, '网格还原.png', { width: result.grid.width, height: result.grid.height });
      gridRestoreStatus.textContent = '像素网格已还原';
    } catch (error) { gridRestoreStatus.textContent = error.name === 'AbortError' ? '已取消' : error.message; }
    finally { gridRestoreButton.disabled = false; }
  });
  const localAIBackground = mountLocalAIBackgroundPanel({
    host: wrap.querySelector('[data-ws-inspector="source"]'),
    getDocumentKey: () => `${sizeSourceRevision}:${bridge.getResult().sourceOriginalUrl}`,
    getSource: async () => {
      const url = bridge.getResult().sourceOriginalUrl;
      if (!url) throw new Error('请先导入图片');
      const response = await fetch(url);
      if (!response.ok) throw new Error('读取原图失败');
      return response.blob();
    },
    applyResult: async blob => {
      const key = `${sizeSourceRevision}:${bridge.getResult().sourceOriginalUrl}`;
      if (bridge.getResult().manualEdited && !await askConfirmation('抠图后重新生成将覆盖手动修改，继续吗？')) return false;
      if (key !== `${sizeSourceRevision}:${bridge.getResult().sourceOriginalUrl}`) return false;
      await bridge.applyLocalBackground(blob);
      return true;
    },
  });
  $("#ws-source-pick-mode").addEventListener("click", () => store.setState({editor:{tool:"source-eyedropper"},ui:{activePanel:"source"}}));
  $("#ws-source-sample").addEventListener("click", (event) => { const button=event.target.closest("[data-ws-source-candidate]"); if (button) activateColor(button.dataset.wsSourceCandidate,false); });
  $('#ws-reference-candidates').addEventListener('click', event => {
    const button = event.target.closest('[data-reference-candidate]');
    if (button) pickCurrentColor(button.dataset.referenceCandidate);
  });
  $("#ws-source-apply").hidden = true;
  $("#ws-source-apply").style.display = 'none';
  $("#ws-source-apply").addEventListener("click", async () => { if (bridge.getResult().manualEdited && !await askConfirmation("重新生成将覆盖当前人工编辑。继续吗？")) return;
    try { await generation.generate({overwriteApproved:true}); store.setState({ui:{activePanel:"project"}}); } catch(error) { $("#ws-source-size").textContent=error.message; } });
  let zoomControls;
  zoomControls = new ZoomControls({
    root: "#zoomControls",
    compact: true,
    value: Math.round(get().view.zoom * 100),
    // 动态下限（百分数）：大作品的 fitZoom 本身低于 20%，滑块左端与「−」
    // 都得跟着走到适屏比例，否则「已经最左却还能缩」人机不一致。
    floor: () => viewport.minZoom() * 100,
    onChange: (value) => viewport.setZoom(value / 100),
    onFit: () => fitWithNotice(),
  });
  // 适应窗口的「总览状态」提示统一走这里：fitZoom 低于工程地板 2% 时
  // 只能截断显示，用户需要知道现在看到的是整幅缩略而非完整像素。
  const fitWithNotice = () => {
    const outcome = viewport.fitToViewport();
    if (outcome?.clipped) notify("当前比例已低于完整显示极限，为总览状态；可继续放大或拖动查看细节。");
    return outcome;
  };
  // FIT 模式下画布视口变化（侧栏折叠 / 专注模式 / 窗口缩放）自动重新适配；
  // MANUAL 模式下不打扰用户当前的缩放与平移。ResizeObserver 由浏览器合并
  // 调度帧，比轮询干净；再用一帧 rAF 兜底，确保 CSS 列宽切换已生效再量。
  let wellResizeRaf = 0;
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (viewport.zoomMode !== "fit") return;
      cancelAnimationFrame(wellResizeRaf);
      wellResizeRaf = requestAnimationFrame(() => {
        if (viewport.zoomMode === "fit") viewport.fitToViewport();
      });
    }).observe(well);
  }
  const point = (event) => { const rect = well.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top }; };
  well.addEventListener("wheel", (event) => {
    if (!get().status.hasPattern) return;
    event.preventDefault(); viewport.zoomAroundPoint(get().view.zoom * canvasWheelZoomFactor(event), point(event));
  }, { passive: false });
  const sourcePickPoint = event => {
    const state = get(), p = point(event);
    let box;
    if (state.ui.activePanel === 'source') box = sourceImage && sourceLayout;
    else if ((keyboardCompare || state.view.mode === 'original' || event.shiftKey) && bridge.getResult().sourceUrl) {
      const origin = viewport.gridToScreen(0, 0), cell = BASE_CELL * state.view.zoom;
      box = { ...origin, width: bridge.getResult().width * cell, height: bridge.getResult().height * cell };
    }
    if (!box || p.x < box.x || p.x >= box.x + box.width || p.y < box.y || p.y >= box.y + box.height) return null;
    return { x: (p.x - box.x) / box.width, y: (p.y - box.y) / box.height };
  };
  let originalPickImage = null, originalPickUrl = '', originalPickPromise = null, originalPickRequest = 0;
  const pickDisplayedOriginal = (norm, allowArtwork = false, anchor) => {
    const request = ++originalPickRequest;
    const documentKey=bridge.getWorkbenchDocumentKey?.();
    if (!norm) return;
    if (get().ui.activePanel === 'source') {
      const matched = sampleOriginalSource(originalSourcePoint(norm),sourceImage,anchor); if (matched?.nearest) pickCurrentColor(matched.nearest); return;
    }
    const url = bridge.getResult().sourceUrl;
    if (!url) return;
    if (url !== originalPickUrl) {
      originalPickUrl = url; originalPickImage = null;
      originalPickPromise = new Promise((resolve, reject) => {
        const image = new Image(); image.onload = () => { if (originalPickUrl === url) originalPickImage = image; resolve(image); };
        image.onerror = () => reject(new Error('原图加载失败')); image.src = url;
      });
    }
    const sample = image => {
      if(request !== originalPickRequest || documentKey!==bridge.getWorkbenchDocumentKey?.())return;
      if (originalPickUrl !== url || bridge.getResult().sourceUrl !== url || (!allowArtwork && get().view.mode !== 'original')) return;
      try { const matched = sampleOriginalSource(norm, image,anchor); if (matched?.nearest) pickCurrentColor(matched.nearest); }
      catch (error) { notify(`原图取色失败：${error.message}`); }
    };
    if (originalPickImage) sample(originalPickImage); else originalPickPromise.then(sample).catch(error => { if (request === originalPickRequest && documentKey === bridge.getWorkbenchDocumentKey?.() && bridge.getResult().sourceUrl === url) notify(error.message); });
  };
  const canvasPickColor = event => {
    if (keyboardCompare || get().ui.activePanel === 'source' || get().view.mode === 'original' || !get().status.hasPattern || buildActive() || previewMirror() !== 'none') return null;
    const p = point(event), cell = viewport.screenToGrid(p.x, p.y);
    return cell ? editorService.getCell(cell.x, cell.y) : null;
  };
  let referencePointerGesture=null;
  const quickReferencePick = event => {
    clearDwell();
    const ref=effectiveReference();
    if(keyboardCompare&&uploadedReferenceUrl())sampleIndependentReference(point(event));
    else if(keyboardCompare)pickDisplayedOriginal(sourcePickPoint(event),true,point(event));
    else if(get().ui.activePanel!=='source'&&ref.url&&ref.visible!==false&&ref.displayMode!=='grid-only')sampleIndependentReference(point(event));
    else if(bridge.getResult().sourceUrl||get().ui.activePanel==='source')pickDisplayedOriginal(sourcePickPoint(event),true,point(event));
    else notify('当前作品没有原图，无法取原图色');
  };
  well.addEventListener('contextmenu', event => {
    if (event.target.closest('button,input,select,.ws-cell-color-popover')) return;
    const handled=referencePointerGesture&&Math.abs(event.clientX-referencePointerGesture.x)<3&&Math.abs(event.clientY-referencePointerGesture.y)<3&&Date.now()-referencePointerGesture.time<2000;
    referencePointerGesture=null;
    if(handled){event.preventDefault();return;}
    if(keyboardCompare&&uploadedReferenceUrl()){event.preventDefault();sampleIndependentReference(point(event));return;}
    if (event.shiftKey) {
      event.preventDefault();
      quickReferencePick(event);
      return;
    }
    const norm = sourcePickPoint(event), color = canvasPickColor(event);
    if (!norm && !color) return;
    event.preventDefault();
    if (norm) pickDisplayedOriginal(norm,keyboardCompare,point(event));
    else pickCurrentColor(paletteIdOf(color));
  });
  well.addEventListener('pointermove', event => {
    well.classList.toggle('ws-color-pickable', !event.target.closest('button,input,select,.ws-cell-color-popover') && Boolean(keyboardCompare&&uploadedReferenceUrl() || sourcePickPoint(event) || canvasPickColor(event)));
  });
  well.addEventListener('pointerleave', () => { well.classList.remove('ws-color-pickable'); clearDwell(); });
  let drag = null, lassoTaskVersion = 0;
  // 文字面板实例在下面（notify 定义之后）才创建：这里先声明，好让画布的指针分支
  // 能在闭包里引用到它 —— 指针回调是运行时才执行的，那时已经赋值。
  let textPanel = null;
  // 用 function 声明（会提升）而不是 const 箭头：画布指针分支注册得比这里早，
  // 虽然回调是运行时执行，但保持「谁先注册都能引用」的写法更不容易踩 TDZ。
  function currentTextLayers() { return get().editor.textLayers || []; }
  if (typeof window !== "undefined") window.LibmsTextLayers = { composeLockedTextGrid };
  function setTextLayers(layers, activeId = null) { store.setState({ editor: { textLayers: layers, activeTextLayerId: activeId } }); }
  function commitTextObjects(type, label, before, after, beforeActive, afterActive) {
    if (JSON.stringify(before) === JSON.stringify(after)) return false;
    const previous = structuredClone(before), next = structuredClone(after);
    const apply = (layers, active) => { setTextLayers(structuredClone(layers), active); store.setState({status:{dirty:true}}); renderer.requestDraw(); return true; };
    return editorService.executeCommand(createEditorCommand({kind:"object",type,label,historyData:{kind:'objects',field:'textLayers',before:previous,after:next,beforeActive,afterActive},
      execute:()=>apply(next,afterActive),undo:()=>apply(previous,beforeActive),redo:()=>apply(next,afterActive)}));
  }
  function patchTextObject(id, patch) {
    const before = currentTextLayers();
    if (!before.some(layer=>layer.id===id)) return false;
    const layer = before.find(item => item.id === id);
    const next = {...layer,...patch};
    if (next.colorMode === 'gradient' && Object.keys(patch).some(key => key.startsWith('gradient') || key === 'colorMode')) {
      patch = {...patch, gradientRamp:buildBeadRamp(next,bridge.getGenerationPaletteColors())};
    }
    return commitTextObjects("TEXT_UPDATE", "修改文字", before, before.map(layer=>layer.id===id?{...layer,...patch}:layer), get().editor.activeTextLayerId, id);
  }
  function prepareTextFont(layer) {
    const documentKey = bridge.getWorkbenchDocumentKey(), signature = JSON.stringify([layer.font, layer.fontFamily, layer.fontData, layer.text]);
    ensureTextFontReady(layer).then(() => {
      const current = currentTextLayers().find(item => item.id === layer.id);
      if (documentKey === bridge.getWorkbenchDocumentKey() && current
        && signature === JSON.stringify([current.font, current.fontFamily, current.fontData, current.text])) renderer.requestDraw();
    }).catch(error => { if (documentKey === bridge.getWorkbenchDocumentKey()) notify(error.message || '文字字体加载失败'); });
  }
  function textDropPoint() {
    const { w, h } = gridSize();
    const origin = viewport.origin(), cell = origin.cell || BASE_CELL;
    const x = (well.clientWidth / 2 - origin.x) / cell;
    const y = (well.clientHeight / 2 - origin.y) / cell;
    return { x: clamp(Math.round(x), 0, Math.max(0, w - 1)), y: clamp(Math.round(y), 0, Math.max(0, h - 1)) };
  }
  function addTextLayer(at = textDropPoint()) {
    if (!get().status.hasPattern) { notify("先创建或打开图纸，再添加文字。"); return null; }
    // 当前色走真源；真源为空时退到色板第一色（保留原行为）。
    // 图层保存真实 paletteId，显示色号由现有色板解析。
    const fallback = bridge.getGenerationPaletteColors()[0];
    const id = currentPaletteId() || (fallback ? paletteIdOf(fallback) : "");
    const layer = createTextLayer({ x: at.x, y: at.y, color: id || "", paletteId: id || "" });
    commitTextObjects("TEXT_ADD", "添加文字", currentTextLayers(), [...currentTextLayers(), layer], get().editor.activeTextLayerId, layer.id);
    store.setState({ editor: { tool: "text" }, ui: { activePanel: "edit" }, view: { mode: "pattern" } });
    renderer.requestDraw();
    prepareTextFont(layer);
    revealTextSettings();
    return layer;
  }
  // ---- 二维码素材：与文字共用「浮动图层 + 锁定导出」模型 ----
  // 二维码对象始终独立保存在 editor.qrLayers；编辑和锁定都不改底版 grid。
  // 画布预览与导出复用同一次栅格化结果（rasterizeQrCached），锁定对象只合成到导出副本。
  // 面板实例在下面（notify 定义之后）才创建，这里先声明，好让画布指针分支在闭包里引用到它。
  let qrPanel = null;
  // 编码器加载失败标记：见 paint 里的预加载与 ensureQrEncoder。
  let qrEncoderLoadFailed = false;
  function currentQrLayers() { return get().editor.qrLayers || []; }
  function setQrLayers(layers, activeId = null) { store.setState({ editor: { qrLayers: layers, activeQrLayerId: activeId } }); }
  function commitQrObjects(type, label, before, after, beforeActive, afterActive) {
    if (JSON.stringify(before) === JSON.stringify(after)) return false;
    const previous = structuredClone(before), next = structuredClone(after);
    const apply = (layers, active) => { setQrLayers(structuredClone(layers), active); store.setState({status:{dirty:true}}); renderer.requestDraw(); return true; };
    return editorService.executeCommand(createEditorCommand({kind:"object",type,label,historyData:{kind:'objects',field:'qrLayers',before:previous,after:next,beforeActive,afterActive},
      execute:()=>apply(next,afterActive),undo:()=>apply(previous,beforeActive),redo:()=>apply(next,afterActive)}));
  }
  function patchQrObject(id, patch) {
    const before = currentQrLayers();
    if (!before.some(layer=>layer.id===id)) return false;
    return commitQrObjects("QR_UPDATE", "修改二维码", before, before.map(layer=>layer.id===id?{...layer,...patch}:layer), get().editor.activeQrLayerId, id);
  }
  /** 命中判定：某格是否落在某个二维码的矩形范围（含静默区）内。
   *  用 layout.box 而不是「有没有落豆」—— 二维码的浅色区可能留空（lightMode=empty），
   *  按落豆判定的话用户点在自己刚摆好的码上会选不中。 */
  function qrContainsCell(layer, w, h, gx, gy) {
    const { layout } = rasterizeQrCached(layer, w, h);
    if (!layout || layout.beadPerModule <= 0 || layout.spanCells <= 0) return false;
    return gx >= layout.box.x0 && gx <= layout.box.x1 && gy >= layout.box.y0 && gy <= layout.box.y1;
  }
  /** 编码器按需加载。返回 false 时调用方必须**放弃这次操作**并提示，
   *  而不是继续走一遍必然失败的栅格化 —— 那会让面板显示一个「空白二维码」，
   *  用户看到的是「加了一个没内容的框」，而不是「组件没加载」。 */
  async function ensureQrEncoder() {
    if (qrEncoderReady()) return true;
    // 用户主动操作（点「添加二维码」）时允许重试一次：上一次失败可能只是网络抖动。
    qrEncoderLoadFailed = false;
    try { await loadQrEncoder(); } catch { /* 下面统一按未就绪处理 */ }
    if (qrEncoderReady()) return true;
    qrEncoderLoadFailed = true;
    notify("二维码组件加载失败，请检查网络后重试。");
    return false;
  }
  async function addQrLayer() {
    if (!get().status.hasPattern) { notify("先创建或打开图纸，再添加二维码。"); return null; }
    const documentKey=bridge.getWorkbenchDocumentKey?.();
    if (!(await ensureQrEncoder())) return null;
    if(documentKey!==bridge.getWorkbenchDocumentKey?.())return null;
    const { w, h } = gridSize();
    const layer = createQrLayer();
    // 二维码的 x/y 是**左上角（含静默区）**，不是中心。落点要让整码大致居中：
    // 先用诊断算出实际跨度（自动每模块豆数要等矩阵出来才知道），再回推左上角。
    const layout = qrDiagnostics(layer, w, h).layout;
    const span = layout?.spanCells || 0;
    const placed = { ...layer, x: Math.max(0, Math.round((w - span) / 2)), y: Math.max(0, Math.round((h - span) / 2)) };
    commitQrObjects("QR_ADD", "添加二维码", currentQrLayers(), [...currentQrLayers(), placed], get().editor.activeQrLayerId, placed.id);
    store.setState({ editor: { tool: "qr" }, ui: { activePanel: "edit" }, view: { mode: "pattern" } });
    renderer.requestDraw();
    return placed;
  }
  /** 导出合成：底版 → 文字 → 二维码。**唯一出口** —— 导出预览与实际导出都走它，
   *  所以「预览里看到的」和「导出的」必然一致。
   *  叠加顺序：二维码后合成，即盖住文字。二维码是「必须扫得出来」的，
   *  被文字压住就废了；反过来文字少几个字，代价小得多。 */
  function composeExportGrid() {
    const original = bridge.getResult().grid || [];
    const base = composeCreativeGrid(original, bridge.getCreativeWorkspace(), {palette:paletteColors(),locked:bridge.isCellLocked,usedColors:bridge.getResult().colors,revision:gridRevision});
    const withText = composeLockedTextGrid(base, currentTextLayers(), paletteColors());
    const composed = composeLockedQrGrid(withText, currentQrLayers(), paletteColors());
    const mask = bridge.getTemplateLockMask?.();
    if (!mask?.some(row => row.some(Boolean))) return composed;
    return composed.map((row, y) => row.map((cell, x) => mask[y]?.[x] ? base[y][x] : cell));
  }
  // ---- 形状工具：约束与预览 ----
  // Shift 把终点吸附到 8 个方向（直线）或等比外接框（矩形 / 圆形）。
  // 吸附在「格坐标」上完成，所以预览与最终落笔用的是同一组整数，不会出现半格误差。
  const constrainShapeEnd = (kind, start, end, constrain) => {
    if (!constrain) return end;
    const dx = end.x - start.x, dy = end.y - start.y;
    if (kind !== "line") {
      const size = Math.max(Math.abs(dx), Math.abs(dy));
      return { x: start.x + (dx < 0 ? -size : size), y: start.y + (dy < 0 ? -size : size) };
    }
    const length = Math.round(Math.hypot(dx, dy));
    const step = Math.PI / 4;
    const angle = Math.round(Math.atan2(dy, dx) / step) * step;
    return { x: start.x + Math.round(Math.cos(angle) * length), y: start.y + Math.round(Math.sin(angle) * length) };
  };
  const shapeOptions = () => ({ filled: get().editor.shapeFilled, size: get().editor.brushSize, shape: "round" });
  const updateShapePreview = (end, constrain) => {
    if (drag?.type !== "shape") return;
    const target = constrainShapeEnd(drag.kind, drag.start, end, constrain);
    drag.end = target;
    const cells = editorService.previewShape(drag.kind, drag.start, target, shapeOptions());
    const selectedId = currentPaletteId();
    const color = selectedId ? editorService.resolveColor(selectedId) : null;
    store.setState({ editor: { shapePreview: { cells, hex: color?.hex || null } } });
  };
  // 路径草稿只更新画布叠加层，确认时用同一组豆格直接提交。

  pathControls.insertAdjacentHTML("afterbegin", '<label>线宽<input data-path-width type="number" min="1" max="32" value="1" style="width:52px"></label><label><input data-path-closed type="checkbox">闭合</label><label><input data-path-filled type="checkbox">填色</label><label><input data-path-tidy type="checkbox">整理线条</label><button type="button" data-path-save>保存路径</button>');
  const readPathOptions = () => ({
    strokeWidth:Number(pathControls.querySelector('[data-path-width]').value)||1,
    closed:pathControls.querySelector('[data-path-closed]').checked,
    filled:pathControls.querySelector('[data-path-filled]').checked,
    tidy:pathControls.querySelector('[data-path-tidy]').checked,
  });
  const syncPathTidyAvailability=()=>{
    const tidy=pathControls.querySelector('[data-path-tidy]');
    tidy.disabled=pathControls.querySelector('[data-path-closed]').checked||pathControls.querySelector('[data-path-filled]').checked;
    tidy.closest('label').title=tidy.disabled?'整理线条适用于开放、未填色的路径':'整理线条阶梯节奏，保留端点';
  };
  pathControls.addEventListener('input',()=>{syncPathTidyAvailability();if(pathDraft)updatePath();});
  pathControls.querySelector('[data-path-save]').addEventListener('click',()=>{
    if(!isCurrentPath()||pathDraft.points.length<2)return;
    const data=bridge.getCreativeWorkspace();
    const id=pathDraft.objectId||crypto.randomUUID();
    const object={id,name:'路径 '+(data.paths.length+1),points:pathDraft.points,rasterPoints:pathDraft.rasterPoints,
      ...readPathOptions(),paletteId:currentPaletteId(),visible:true};
    bridge.setCreativeWorkspace({...data,paths:[...data.paths.filter(item=>item.id!==id),object]});
    clearPath();renderer.requestDraw();
  });
  const pathDelete = pathControls.querySelector("[data-path-delete]");
  const pathStraighten = pathControls.querySelector("[data-path-straighten]");
  const pathCancel = pathControls.querySelector("[data-path-cancel]");
  const pathApply = pathControls.querySelector("[data-path-apply]");
  const isCurrentPath = () => {
    if (!pathDraft) return false;
    const { width, height } = bridge.getResult();
    return get().status.hasPattern && pathDraft.document === bridge.getWorkbenchDocumentKey()
      && pathDraft.revision === gridRevision && pathDraft.width === width && pathDraft.height === height;
  };
  const syncPathButtons = () => {
    pathApply.textContent=pathDraft?.objectId?"保存修改":"确认落格";
    pathDelete.disabled = pathDraft?.selected == null;
    const segment = pathDraft?.selectedSegment;
    pathStraighten.hidden = segment == null;
    const start = pathDraft?.points[segment - 1], end = pathDraft?.points[segment];
    pathStraighten.disabled = !start?.out && !end?.in && !end?.bend;
    pathCancel.disabled = !pathDraft;
    pathApply.disabled = !pathDraft?.cells.length || pathDraft.points.length < 2;
  };
  const clearPath = () => {
    if (!pathDraft) return;
    pathDraft = null;
    if (drag?.type === "path") drag = null;
    syncPathButtons();
    store.setState({ editor: { shapePreview: null } });
  };
  const withoutOutgoing = ({ out, ...point }) => point;
  const withoutIncoming = ({ in: incoming, bend, ...point }) => point;
  const updatePath = () => {
    if (!isCurrentPath()) { clearPath(); return; }
    const { points, width, height, selected, selectedSegment } = pathDraft;
    const color = editorService.resolveColor(currentPaletteId());
    pathDraft.cells = color ? rasterizeEditablePath(pathDraft.rasterPoints ?? points, width, height, readPathOptions())
      .filter(({x,y}) => !bridge.isCellLocked?.(x,y)) : [];
    const midpoints = points.slice(1).map((end, index) => editablePathSegmentMidpoint(points[index], end));
    store.setState({ editor: {
      shapePreview: { cells: pathDraft.cells, hex: color?.hex, path: { points, selected, midpoints, selectedSegment } },
    } });
    syncPathButtons();
  };
  const pathPreviewAvailable = () => {
    const ref = effectiveReference();
    return !keyboardCompare && previewMirror() === "none" && get().view.mode !== "original"
      && get().ui.activePanel !== "source" && !documentTransition
      && !(ref.displayMode === "reference-only" && ref.visible !== false && ref.url);
  };
  const applyPath = () => {
    if (!isCurrentPath()) { clearPath(); return; }
    if (!pathPreviewAvailable() || drag?.type === "path") return;
    updatePath();
    if (pathApply.disabled) return;
    if(pathDraft.objectId){pathControls.querySelector("[data-path-save]").click();return;}
    const cells = pathDraft.cells;
    clearPath();
    editorService.applyCells(cells, currentPaletteId(), "SHAPE", "路径落格");
  };
  const deletePathPoint = () => {
    if (!isCurrentPath()) { clearPath(); return; }
    if (pathDraft.selected == null || drag?.type === "path") return;
    const at = pathDraft.selected;
    pathDraft.rasterPoints = null;
    pathDraft.points = pathDraft.points.flatMap((point, index) => {
      if (index === at) return [];
      // Removing an endpoint joins two segments. The new segment starts straight.
      if (index === at - 1) return [withoutOutgoing(point)];
      if (index === at + 1) return [withoutIncoming(point)];
      return [point];
    });
    if (!pathDraft.points.length) { clearPath(); return; }
    pathDraft.selected = Math.min(at, pathDraft.points.length - 1);
    updatePath();
  };
  pathDelete.addEventListener("click", deletePathPoint);
  pathStraighten.addEventListener("click", () => {
    if (!isCurrentPath() || !pathPreviewAvailable() || drag?.type === "path") return;
    const selected = pathDraft.selectedSegment;
    if (selected == null) return;
    const points = [...pathDraft.points];
    points[selected - 1] = withoutOutgoing(points[selected - 1]);
    points[selected] = withoutIncoming(points[selected]);
    pathDraft.rasterPoints = null;
    pathDraft.points = points;
    updatePath();
  });
  pathCancel.addEventListener("click", () => clearPath());
  pathApply.addEventListener("click", applyPath);
  const pathHit = (p) => {
    const distance = (node) => {
      const screen = viewport.gridToScreen(node.x + .5, node.y + .5);
      return Math.hypot(screen.x - p.x, screen.y - p.y);
    };
    const radius = Math.max(3, Math.min(7, BASE_CELL * get().view.zoom * .44));
    let best = null;
    const consider = (node, index, part) => {
      if (!node) return;
      const d = distance(node);
      if (d <= radius && (!best || d < best.d)) best = { index, part, d };
    };
    const points = pathDraft.points;
    points.forEach((node, index) => {
      consider(node, index, "node");
      if (index > 0) consider(editablePathSegmentMidpoint(points[index - 1], node), index, "bend");
    });
    return best;
  };
  const startPath = (event, p, cell) => {
    if (!pathPreviewAvailable()) return;
    if (!isCurrentPath()) clearPath();
    if (!currentPaletteId()) return;
    const hit = pathDraft ? pathHit(p) : null;
    if (!hit && !cell) return;
    if (!pathDraft) {
      const { width, height } = bridge.getResult();
      pathDraft = { points: [], cells: [], selected: null, selectedSegment: null, width, height,
        document: bridge.getWorkbenchDocumentKey(), revision: gridRevision };
    }
    const before = pathDraft.points;
    const previousRaster = pathDraft.rasterPoints;
    const previous = pathDraft.selected;
    const previousSegment = pathDraft.selectedSegment;
    const gridStart = viewport.screenToGridFloat(p.x, p.y);
    const segment = !hit && nearestEditablePathSegment(before, { x: gridStart.x - .5, y: gridStart.y - .5 }, .8);
    const index = hit ? hit.index : segment ? segment.index + 1 : before.length;
    const part = hit?.part || "node";
    pathDraft.selected = part === "node" ? index : null;
    pathDraft.selectedSegment = part === "bend" ? index : null;
    if (segment) {
      const { start, point, end } = splitEditablePathSegment(before[index - 1], before[index], segment.t);
      // The exact curve is unchanged. Keep its original sampling until the geometry moves.
      pathDraft.rasterPoints = previousRaster ?? before;
      pathDraft.points = [...before.slice(0, index - 1), start, point, end, ...before.slice(index + 1)];
    } else if (!hit) {
      pathDraft.rasterPoints = null;
      pathDraft.points = [...before, cell];
    }
    captureCanvasPointer(event.pointerId);
    if (document.activeElement?.closest("#ws-top-controls, #gridEditorToolbar")) document.activeElement.blur();
    drag = { type: "path", before, previousRaster, previous, previousSegment, index, part,
      initial: pathDraft.points, start: p, gridStart, pointerId: event.pointerId };
    updatePath();
  };
  const movePath = (p) => {
    if (!isCurrentPath()) { clearPath(); return; }
    if (!drag.moved && Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 3) return;
    drag.moved = true;
    const { index, part } = drag;
    const { initial, gridStart } = drag;
    const node = initial[index];
    const at = viewport.screenToGridFloat(p.x, p.y);
    const dx = at.x - gridStart.x, dy = at.y - gridStart.y;
    const points = [...pathDraft.points];
    const shift = (point, x, y) => ({ x: point.x + x, y: point.y + y });
    if (part === "bend") {
      const start = initial[index - 1];
      const x = clamp(dx, -pathDraft.width, pathDraft.width);
      const y = clamp(dy, -pathDraft.height, pathDraft.height);
      if (!node.bend && (start.out || node.in)) {
        points[index - 1] = { ...start, out: shift(start.out ?? start, 4 * x / 3, 4 * y / 3) };
        points[index] = { ...node, in: shift(node.in ?? node, 4 * x / 3, 4 * y / 3) };
      } else {
        points[index] = { ...node, bend: shift(node.bend ?? { x: 0, y: 0 }, x, y) };
      }
    } else {
      const x = clamp(node.x + Math.round(dx), 0, pathDraft.width - 1);
      const y = clamp(node.y + Math.round(dy), 0, pathDraft.height - 1);
      if (x === pathDraft.points[index].x && y === pathDraft.points[index].y) return;
      points[index] = { ...node, x, y };
      if (node.in) points[index].in = shift(node.in, x - node.x, y - node.y);
      if (node.out) points[index].out = shift(node.out, x - node.x, y - node.y);
    }
    pathDraft.rasterPoints = null;
    pathDraft.points = points;
    updatePath();
  };
  const editSavedPath = (object) => {
    gridToolbar.setTool('path');
    store.setState({editor:buildActivateColorPatch(object.paletteId,paletteColors(),{highlight:false})});
    const result=bridge.getResult();
    pathControls.querySelector('[data-path-width]').value=object.strokeWidth;
    pathControls.querySelector('[data-path-closed]').checked=object.closed;
    pathControls.querySelector('[data-path-filled]').checked=object.filled;
    pathControls.querySelector('[data-path-tidy]').checked=object.tidy===true;
    syncPathTidyAvailability();
    pathDraft={points:structuredClone(object.points),rasterPoints:object.rasterPoints,
      objectId:object.id,cells:[],selected:null,selectedSegment:null,width:result.width,height:result.height,
      document:bridge.getWorkbenchDocumentKey(),revision:gridRevision};
    updatePath();
  };
  const captureCanvasPointer = (id) => { try { well.setPointerCapture(id); } catch { /* button-directed touch reuses the canvas action without capture */ } };
  const syncPickedReplacementTarget = (color) => {
    const input=$("#ws-current-color-target");
    input.value=color.code;
    input.dispatchEvent(new Event("change",{bubbles:true}));
  };
  let lastSelectionTap=null;
  const onCanvasDown = (event) => {
    lassoTaskVersion += 1;
    if(documentTransition){event.preventDefault();return;}
    // A draft resize is not an editable grid. Do not hit-test hidden canonical cells.
    if(sizeDragPreview.isActive()){event.preventDefault();return;}
    originalPickRequest++;referencePickRequest++;sourcePickCandidates.close();
    // Firefox may suppress contextmenu for Shift+right-click. Sample on pointerdown.
    if(event.button===2&&event.shiftKey){event.preventDefault();referencePointerGesture={x:event.clientX,y:event.clientY,time:Date.now()};quickReferencePick(event);return;}
    // Plain right-click remains handled on contextmenu and never starts paint.
    if (event.button === 2) return;
    const compareBrush = keyboardCompare && event.button === 0 && get().editor.tool === "brush"
      && !event.altKey && !buildActive() && get().ui.activePanel !== "source";
    if (keyboardCompare && !compareBrush && event.button !== 1) { event.preventDefault(); return; }
    cellColorPopover.close();
    if(buildActive()){if(event.button===0||event.button===1){captureCanvasPointer(event.pointerId);drag={type:"pan",x:event.clientX,y:event.clientY,panX:get().view.panX,panY:get().view.panY};}return;}
    if (get().ui.activePanel === "source") { const norm=sourceNorm(event); if (!norm || !sourceImage || !sourceLayout || event.button !== 0) return;
      if (get().editor.tool === "source-eyedropper") { const matched=sampleOriginalSource(originalSourcePoint(norm),sourceImage,point(event));if(matched?.nearest)pickCurrentColor(matched.nearest);return; }
      event.preventDefault();if(cropController.begin(norm,event.pointerId))captureCanvasPointer(event.pointerId);return; }
    if (!get().status.hasPattern) return;
    const selectedTool = get().editor.tool, tool = event.altKey && selectedTool !== "wand" ? "eyedropper" : selectedTool, p = point(event), cell = viewport.screenToGrid(p.x, p.y);
    if(!compareBrush&&get().reference.adjusting&&effectiveReference().url&&event.button===0){captureCanvasPointer(event.pointerId);drag={type:"reference",x:event.clientX,y:event.clientY,reference:{...get().reference}};return;}
    if(event.button===0&&get().view.mode==='blocks'&&EDIT_OVERLAY_TOOLS.includes(tool))store.setState({view:{mode:'pattern'}});
    if (tool === "pan" || event.button === 1) {
      captureCanvasPointer(event.pointerId); drag = { type: "pan", x: event.clientX, y: event.clientY, panX: get().view.panX, panY: get().view.panY, inspectCell: tool === "pan" && event.button === 0 ? cell : null, moved: false };
      well.classList.toggle("is-panning",event.button===1); return;
    }
    if (event.button !== 0) return;
    if(stampConfig && cell && !keyboardCompare && get().view.mode!=='original'){
      const data=bridge.getCreativeWorkspace();
      if(data.tileInstances.length>=4096){notify('当前图案实例已达上限');return;}
      bridge.setCreativeWorkspace({...data,tileInstances:[...data.tileInstances,{...stampConfig,id:crypto.randomUUID(),x:cell.x,y:cell.y,visible:true}]});
      renderer.requestDraw();return;
    }

    if (!compareBrush && get().view.mode === "original") { if (['eyedropper', 'source-eyedropper', 'reference-eyedropper'].includes(tool)) pickDisplayedOriginal(sourcePickPoint(event),false,p); return; }
    if (tool === 'reference-eyedropper') { sampleIndependentReference(p); return; }
    if (tool === 'selection-move' && cell && get().editor.selection) {
      captureCanvasPointer(event.pointerId); drag = { type: 'selection-move', start: cell, selection: get().editor.selection, plan: null }; return;
    }
    if (tool === 'closed-lasso') {
      captureCanvasPointer(event.pointerId);
      drag = { type: 'closed-lasso', points: [viewport.screenToGridFloat(p.x,p.y)], previousSelection: get().editor.selection, mode: combineMode(event) };
      return;
    }
    if (tool === "replace" && cell) {
      const code = editorService.getCell(cell.x, cell.y)?.code || "";
      $("#ws-replace-from").value = code;
      $("#ws-replace-impact").textContent = `影响 ${affectedCount(code).toLocaleString("zh-CN", { useGrouping: false })} 颗`;
      store.setState({ editor: { selectedCell: cell }, ui: { activePanel: "color" } }); return;
    }
    if (tool === "select" && cell) {
      if(event.button===0&&lastSelectionTap&&performance.now()-lastSelectionTap.time<450&&lastSelectionTap.x===cell.x&&lastSelectionTap.y===cell.y){
        lastSelectionTap=null;const color=editorService.getCell(cell.x,cell.y);
        if(color){store.setState({editor:{selection:connectedSelection(bridge.getResult().grid,cell.x,cell.y),selectedCell:cell,...buildActivateColorPatch(paletteIdOf(color),paletteColors(),{highlight:false})},ui:{activePanel:'edit'}});cellColorPopover.open();}return;
      }
      captureCanvasPointer(event.pointerId);
      drag = { type: "select", start: cell, x: event.clientX, y: event.clientY, moved: false, previousSelection: get().editor.selection,
        previousFocus: { selectedCell: get().editor.selectedCell, ...buildHighlightOnlyPatch(get().editor.highlightedPaletteId) } };
      return;
    }
    if (tool === "region" && cell) { captureCanvasPointer(event.pointerId); drag = { type: "region", start: cell, mode:combineMode(event), previousSelection:get().editor.selection,previousFocus:{selectedCell:get().editor.selectedCell,...buildHighlightOnlyPatch(get().editor.highlightedPaletteId)} }; store.setState({ editor: { selection: combineSelection(drag.previousSelection,rectangularSelection(cell.x, cell.y, cell.x, cell.y, bridge.getResult().width, bridge.getResult().height),drag.mode) } }); return; }
    if (tool === "lasso") {
      captureCanvasPointer(event.pointerId);
      const at=viewport.screenToGridFloat(p.x,p.y),result=bridge.getResult();
      drag = {type:'lasso', last:at, hits:lassoSelection([at],result.width,result.height),mode:combineMode(event), previousSelection:get().editor.selection,previousFocus:{selectedCell:get().editor.selectedCell,...buildHighlightOnlyPatch(get().editor.highlightedPaletteId)}};
      store.setState({editor:{selection:combineSelection(drag.previousSelection,drag.hits,drag.mode),selectedCell:null,...buildHighlightOnlyPatch(null,{enabled:false})},ui:{activePanel:'edit'}});return;
    }
    if (tool === "wand" && cell) {
      // 默认重新选择；Shift 合并旧选区；Alt 减去命中的格子。
      const current = get().editor.selection;
      const result=bridge.getResult(),hits=magicWandSelection(result.grid,cell.x,cell.y,{tolerance:get().editor.wandTolerance});
      const selection=combineSelections(current,hits,result.width,result.height,combineMode(event));
      const color=editorService.getCell(cell.x,cell.y);
      store.setState({ editor: { selection, selectedCell: cell,...(color&&!currentPaletteId()?buildActivateColorPatch(paletteIdOf(color),paletteColors(),{highlight:false}):{}) }, ui: { activePanel: "edit" } }); if(color)cellColorPopover.open();return;
    }
    if (tool === "path") { startPath(event, p, cell); return; }
    if (SHAPE_TOOLS[tool] && cell) {
      if (!currentPaletteId()) { store.setState({ ui: { activePanel: "edit" } }); return; }
      captureCanvasPointer(event.pointerId);
      drag = { type: "shape", kind: SHAPE_TOOLS[tool], start: cell, end: cell };
      updateShapePreview(cell, event.shiftKey);
      return;
    }
    if (["same","connected"].includes(tool) && cell) { const within = event.shiftKey ? get().editor.selection : null, withinSelection = within || (selectionUI?.within() ? get().editor.selection : null), selection = tool === "same" ? sameColorSelection(bridge.getResult().grid, cell.x, cell.y, withinSelection) : connectedSelection(bridge.getResult().grid, cell.x, cell.y, withinSelection);const color=editorService.getCell(cell.x,cell.y);store.setState({ editor: { selection, selectedCell: cell,...(color&&!currentPaletteId()?buildActivateColorPatch(paletteIdOf(color),paletteColors(),{highlight:false}):{}) }, ui: { activePanel: "edit" } });if(color)cellColorPopover.open(); return; }
    if (tool === "fill" && cell) { const selected=currentPaletteId(); if(selected) editorService.fillAt(cell.x,cell.y,selected); store.setState({editor:{selectedCell:cell},ui:{activePanel:"edit"}}); return; }
    if (["brush","eraser"].includes(tool) && cell) {
      const selected = currentPaletteId();
      if (tool === "brush" && !selected) { store.setState({ ui: { activePanel: "edit" } }); return; }
      captureCanvasPointer(event.pointerId); drag = { type: "stroke" };
      const editor=get().editor,baseId=editor.rampBasePaletteId||selected;
      const rampData=rampCache(),rampPaletteIds=editor.rampPaletteIds?.length?editor.rampPaletteIds:buildRamp(rampData.palette,baseId,{size:editor.rampSize||5,cache:rampData.cache,preferences:bridge.getCreativeWorkspace?.().rampPreferences}).map(color=>color.paletteId);
      // 落笔宽度按**当前工具**取：画笔用 brushSize、橡皮用 eraserSize。
      const strokeSize = tool === "eraser" ? (Number(editor.eraserSize) || 1) : editor.brushSize;
      editorService.beginStroke(tool === "brush" ? selected : null, { size:strokeSize, shape:brushShape, pixelPerfect:editor.pixelPerfect, inkMode:tool==="brush"?(editor.inkMode||"normal"):"normal",rampPaletteIds, ...symmetryOptions() });
      editorService.strokeCell(cell.x, cell.y); renderer.requestDraw();
      return;
    }
    if (tool === "eyedropper" && cell) {
      // §7：吸管只读格子的颜色身份（paletteIdOf → cell.code），**绝不按 RGB 反猜**。
      clearDwell();
      pickCellColor(cell);
      return;
    }
    if (tool === "bead" && cell) {
      const selected = currentPaletteId();
      if (selected) editorService.setCellColor(cell.x, cell.y, selected);
      store.setState({ editor: { selectedCell: cell }, ui: { activePanel: "edit" } }); return;
    }
    // 空白点击只取消文字选中。新增必须通过明确的「添加文字」按钮。
    if (tool === "text") {
      const { w, h } = gridSize();
      // 用连续格坐标（含小数）：拖动取整交给栅格化那一步，手感才连续不跳格。
      const at = viewport.screenToGridFloat(p.x, p.y);
      const active=currentTextLayers().find(layer=>layer.id===get().editor.activeTextLayerId);
      const frame=active&&!active.locked?textFrameControls(cellsBox(rasterizeTextCached(active,w,h).cells),viewport):null;
      const control=hitTextFrameControl(frame,p);
      if(active&&control){
        captureCanvasPointer(event.pointerId);
        drag={type:control==='resize'?'text-resize':'text-move',id:active.id,grabX:at.x-active.x,grabY:at.y-active.y,before:structuredClone(currentTextLayers()),beforeActive:active.id,initialScale:active.scale||100,start:p,anchor:{x:frame.x,y:frame.y}};
        well.style.cursor=control==='resize'?'nwse-resize':'grabbing';
        return;
      }
      const hit = [...currentTextLayers()].reverse()
        .find((layer) => layerContainsCell(layer, w, h, Math.floor(at.x), Math.floor(at.y)));
      if (hit) {
        store.setState({ editor: { activeTextLayerId: hit.id } });
        if (hit.locked) return;
        captureCanvasPointer(event.pointerId);
        drag = { type: "text-move", id: hit.id, grabX: at.x - hit.x, grabY: at.y - hit.y, before:structuredClone(currentTextLayers()), beforeActive:hit.id };
        well.style.cursor='grabbing';
        renderer.requestDraw();
        return;
      }
      store.setState({ editor:{activeTextLayerId:null}, ui: { activePanel: "edit" } });
      renderer.requestDraw();
      return;
    }
    // 二维码：新增走面板的「添加二维码」按钮，空白点击只取消选中。
    if (tool === "qr") {
      const { w, h } = gridSize();
      const at = viewport.screenToGridFloat(p.x, p.y);
      const hit = [...currentQrLayers()].reverse()
        .find((layer) => qrContainsCell(layer, w, h, Math.floor(at.x), Math.floor(at.y)));
      if (hit) {
        store.setState({ editor: { activeQrLayerId: hit.id } });
        if (hit.locked) return;
        captureCanvasPointer(event.pointerId);
        // 抓取偏移也用整数格：这样拖动全程 x/y 都是整数，松手不会「跳」一下。
        drag = { type: "qr-move", id: hit.id, grabX: Math.round(at.x) - hit.x, grabY: Math.round(at.y) - hit.y, before:structuredClone(currentQrLayers()), beforeActive:hit.id };
        well.style.cursor='grabbing';
        renderer.requestDraw();
        return;
      }
      store.setState({ editor:{activeQrLayerId:null}, ui: { activePanel: "edit" } });
      renderer.requestDraw();
      return;
    }
    const inspected = cell ? editorService.inspectCell(cell.x, cell.y) : null;
    // §7：paletteId 一律来自 cell.paletteId（inspectCell → paletteIdOf），**绝不按 RGB 反猜**。
    const paletteId = inspected?.paletteId || null;
    store.setState({
      // 点到空格 / 画布外时**不覆盖当前颜色**，只挪选中格并把高亮清掉 —— 与原行为一致。
      editor: { selectedCell: cell, ...(paletteId ? buildActivateColorPatch(paletteId, paletteColors(), { highlight: false }) : buildHighlightOnlyPatch(null, { enabled: false })) },
      ui: { activePanel: cell ? "edit" : get().ui.activePanel },
    });
    if (paletteId && tool === "select") cellColorPopover.open();
  };
  // —— 吸管停留取色 ——
  // 悬停停在「有色豆格」上停留满 EYEDROPPER_DWELL_MS 才吸取，期间画布上画进度环。
  // 500ms 的依据：无意识扫过一格约 80–250ms（随缩放与手速），
  // 「有意停看一下」普遍 >500ms（hover-intent / tooltip 通用区间 300–500ms 的上沿）。
  // 取色会同时改当前色并切回画笔，误触成本高，所以取上沿而不是 200ms 的激进值。
  const EYEDROPPER_DWELL_MS = 500;
  let dwellCell = null, dwellRaf = 0;
  const dwellRing = { cell: null, progress: 0 };
  const clearDwell = () => {
    dwellCell = null;
    if (dwellRaf) { cancelAnimationFrame(dwellRaf); dwellRaf = 0; }
    dwellRing.cell = null; dwellRing.progress = 0;
  };
  // 点击取色与停留自动取色共用：只按格子的颜色身份（paletteIdOf → cell.code）取色，绝不按 RGB 反猜。
  // 空格子不取色，但保持原有「点击即退回画笔」的语义不变。
  const pickCellColor = (cell) => {
    originalPickRequest++;
    const color = editorService.getCell(cell.x, cell.y);
    if (color) { activateColor(paletteIdOf(color), false); syncPickedReplacementTarget(color); }
    store.setState({ editor: { ...(!get().editor.selection ? { selectedCell: cell } : {}), ...(get().editor.tool === "eyedropper" && !get().editor.selection ? { tool: "brush" } : {}) }, ...(!inspectionState.active ? { ui: { activePanel: "edit" } } : {}) });
  };
  const updateEyedropperDwell = (cell) => {
    if (get().editor.tool !== "eyedropper" || !cell || !editorService.getCell(cell.x, cell.y)) { clearDwell(); return; }
    if (dwellCell && dwellCell.x === cell.x && dwellCell.y === cell.y) return; // 同一格：计时继续
    clearDwell();
    dwellCell = { x: cell.x, y: cell.y };
    dwellRing.cell = dwellCell;
    const startedAt = performance.now();
    const tick = () => {
      dwellRaf = 0;
      // 停留期间工具被切换（快捷键/点按钮）或格子被清空：立刻作废，绝不延迟误吸。
      if (!dwellCell || get().editor.tool !== "eyedropper") { clearDwell(); return; }
      const progress = (performance.now() - startedAt) / EYEDROPPER_DWELL_MS;
      if (progress >= 1) { const picked = dwellCell; clearDwell(); pickCellColor(picked); return; }
      dwellRing.progress = progress;
      renderer.requestDraw();
      dwellRaf = requestAnimationFrame(tick);
    };
    dwellRaf = requestAnimationFrame(tick);
  };
  const onCanvasMove = (event) => {
    if (cropController.active) { const norm=sourceNorm(event);if(norm&&sourceImage){event.preventDefault();cropController.move(norm,event.pointerId);}return; }
    if (!get().status.hasPattern) return;
    const p = point(event), cell = viewport.screenToGrid(p.x, p.y);
    if (drag?.type === "pan") {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) drag.moved = true;
      if (drag.moved) viewport.setPan(drag.panX + event.clientX - drag.x, drag.panY + event.clientY - drag.y);
      return;
    }
    if (drag?.type === "path") { if (drag.pointerId === event.pointerId && pathPreviewAvailable()) movePath(p); return; }
    if(drag?.type==="reference"){
      const cell=BASE_CELL*get().view.zoom,origin=viewport.gridToScreen(0,0),result=bridge.getResult();
      const box={...origin,width:result.width*cell,height:result.height*cell,cell};
      const moved=moveReference(drag.reference,event.clientX-drag.x,event.clientY-drag.y,cell);
      const layout=renderer.getReferenceLayout({...effectiveReference(),...moved,url:effectiveReference().url},box);
      store.setState({reference:snapReference(moved,layout,box)});return;
    }
    if (drag?.type === "select") {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) drag.moved = true;
      if (!drag.moved) return;
      const end = viewport.screenToGridClamped(p.x, p.y);
      store.setState({ editor: { selectedCell: drag.start, selection: rectangularSelection(drag.start.x, drag.start.y, end.x, end.y, bridge.getResult().width, bridge.getResult().height), ...buildHighlightOnlyPatch(null, { enabled: false }) } });
      return;
    }
    if (drag?.type === 'selection-move') {
      const end = viewport.screenToGridClamped(p.x, p.y), dx = end.x - drag.start.x, dy = end.y - drag.start.y;
      drag.dx = dx; drag.dy = dy;
      drag.plan = editorService.planSelectionTransform(drag.selection, 'move', { dx, dy });
      const plan = drag.plan;
      store.setState({ editor: { shapePreview: plan ? { selectionTransform: true, changes: plan.changes } : null } });
      return;
    }
    if (drag?.type === 'closed-lasso') {
      const at = viewport.screenToGridFloat(p.x, p.y), last = drag.points[drag.points.length - 1];
      if (Math.hypot(at.x - last.x, at.y - last.y) >= .18) drag.points.push(at);
      store.setState({ editor: { shapePreview: { selectionPath: drag.points } } });
      return;
    }
    if (drag?.type === "region") { const end = viewport.screenToGridClamped(p.x, p.y); store.setState({ editor: { selection: rectangularSelection(drag.start.x, drag.start.y, end.x, end.y, bridge.getResult().width, bridge.getResult().height) } }); return; }
    if (drag?.type === 'lasso') {
      const at=viewport.screenToGridFloat(p.x,p.y),result=bridge.getResult();
      store.setState({editor:{selection:lassoSelection([drag.last,at],result.width,result.height,get().editor.selection)}});
      drag.last=at;
      return;
    }
    if (drag?.type === "stroke") { if (cell) { editorService.strokeCell(cell.x, cell.y); renderer.requestDraw(); } return; }
    if (drag?.type === "shape") {
      // 形状用夹取后的坐标：拖出画布边界时端点停在边界格上，继续跟随鼠标。
      updateShapePreview(viewport.screenToGridClamped(p.x, p.y), event.shiftKey);
      return;
    }
    if (drag?.type === "text-resize") {
      const scale=resizedTextScale(drag.initialScale,drag.start,p,drag.anchor);
      setTextLayers(currentTextLayers().map(layer=>layer.id===drag.id?{...layer,scale}:layer),drag.id);
      return;
    }
    if (drag?.type === "text-move") {
      // 拖动是实时预览，释放时只提交一条对象历史。
      // 不夹边界 —— 拖出画布时文字继续跟着走，否则会「粘」在边上。
      const at = viewport.screenToGridFloat(p.x, p.y);
      setTextLayers(currentTextLayers().map((layer) => (layer.id === drag.id ? { ...layer, x: at.x - drag.grabX, y: at.y - drag.grabY } : layer)), drag.id);
      return;
    }
    if (drag?.type === "qr-move") {
      // 二维码**必须**整数吸附：模块边界要落在格边界上，半格偏差就会让解码器采错点。
      // 所以这里与文字不同，拖动时就把 x/y 取整 —— 用户看到的预览位置就是最终位置。
      const at = viewport.screenToGridFloat(p.x, p.y);
      const x = Math.round(at.x - drag.grabX), y = Math.round(at.y - drag.grabY);
      setQrLayers(currentQrLayers().map((layer) => (layer.id === drag.id ? { ...layer, x, y } : layer)), drag.id);
      return;
    }
    const old = get().editor.hoveredCell;
    if (old?.x !== cell?.x || old?.y !== cell?.y) { store.setState({ editor: { hoveredCell: cell } }); clearDwell(); }
    if (event.shiftKey) clearDwell(); else updateEyedropperDwell(cell);
  };
  const openSelectionColorPopover = (preferredCell) => {
    const selection=get().editor.selection,result=bridge.getResult();
    const cell=preferredCell&&selectionContains(selection,preferredCell.x,preferredCell.y)&&editorService.getCell(preferredCell.x,preferredCell.y)
      ? preferredCell : selectionCells(selection,result.width,result.height).find(cell=>editorService.getCell(cell.x,cell.y));
    if(!cell)return;
    const color=editorService.getCell(cell.x,cell.y);
    usageScrolledPaletteId=null;
    store.setState({editor:{selectedCell:cell,...buildActivateColorPatch(paletteIdOf(color),paletteColors(),{highlight:false})},ui:{activePanel:'edit'}});
    cellColorPopover.open();
  };
  const endDrag = (cancel = false) => { if(cropController.active){cropController.end(cancel);requestSourceDraw();}
    if (drag?.type === 'lasso') {
      if(cancel)store.setState({editor:{selection:drag.previousSelection,...drag.previousFocus}});
      else openSelectionColorPopover();
    }
    if (drag?.type === 'closed-lasso') {
      if (cancel) store.setState({ editor: { selection: drag.previousSelection } });
      else {
        const { width, height } = bridge.getResult();
        const request={points:drag.points,previous:drag.previousSelection,mode:drag.mode};
        const apply=(selection)=>{store.setState({editor:{selection,selectedCell:null,...buildHighlightOnlyPatch(null,{enabled:false})},ui:{activePanel:'edit'}});if(selection)openSelectionColorPopover();};
        if(width*height>250_000){
          const ticket=++lassoTaskVersion,documentKey=bridge.getWorkbenchDocumentKey(),revision=gridRevision,previous=get().editor.selection;
          const current=()=>ticket===lassoTaskVersion&&documentKey===bridge.getWorkbenchDocumentKey()&&revision===gridRevision&&get().editor.selection===previous&&get().editor.tool==='closed-lasso';
          notify('正在建立选区');
          (async()=>{
            const hits=await closedLassoSelectionAsync(request.points,width,height,{isCurrent:current});
            if(!hits||!current())return;
            const combined=await combineSelectionsAsync(request.previous,hits,width,height,request.mode,{isCurrent:current});
            if(current()){apply(combined);notify(combined?'选区已建立':'选区为空');}
          })().catch(error=>{if(current())notify(error.message||'选区建立失败');});
        }else{
          const hits=closedLassoSelection(request.points,width,height);
          if(hits)apply(combineSelection(request.previous,hits,request.mode));
        }
      }
      store.setState({ editor: { shapePreview: null } });
    }
    if (drag?.type === 'selection-move') {
      const { width, height } = bridge.getResult();
      const preview = drag.plan;
      if (cancel) store.setState({ editor: { shapePreview: null } });
      else if (preview) {
        if (preview.changes.length) editorService.applySelectionTransform(preview);
        else if (drag.dx || drag.dy) store.setState({ editor: { selection: translateSelection(drag.selection, drag.dx, drag.dy, width, height) } });
        store.setState({ editor: { shapePreview: null } });
      }
    }
    if(drag?.type==='region'){
      if(cancel)store.setState({editor:{selection:drag.previousSelection,...drag.previousFocus}});
      else openSelectionColorPopover(drag.start);
    }
    if (drag?.type === "select") {
      if (cancel) store.setState({ editor: { selection: drag.previousSelection, ...drag.previousFocus } });
      else {
        const inspected = editorService.inspectCell(drag.start.x, drag.start.y);
        lastSelectionTap=drag.moved?null:{...drag.start,time:performance.now()};
        usageScrolledPaletteId = null;
        store.setState({ editor: { selectedCell: drag.start, ...(!drag.moved ? { selection: null } : {}), ...(inspected?.paletteId ? buildActivateColorPatch(inspected.paletteId, paletteColors(), { highlight: false }) : buildHighlightOnlyPatch(null, { enabled: false })) }, ui: { activePanel: "edit" } });
        if(drag.moved)openSelectionColorPopover(drag.start);
        else if (inspected?.paletteId) cellColorPopover.open();
      }
    }
    if (!cancel && drag?.type === "pan" && !drag.moved && drag.inspectCell) {
      const cell = drag.inspectCell, inspected = editorService.inspectCell(cell.x, cell.y);
      usageScrolledPaletteId = null;
      store.setState({ editor: { selectedCell: cell, ...(inspected?.paletteId ? buildActivateColorPatch(inspected.paletteId, paletteColors(), { highlight: false }) : buildHighlightOnlyPatch(null, { enabled: false })) } });
      if(inspected?.paletteId)cellColorPopover.open();
    }
    if (drag?.type === "text-move" || drag?.type === "text-resize") {
      if (cancel) setTextLayers(drag.before,drag.beforeActive);
      else commitTextObjects(drag.type==='text-resize'?"TEXT_UPDATE":"TEXT_MOVE",drag.type==='text-resize'?"缩放文字":"移动文字",drag.before,currentTextLayers(),drag.beforeActive,drag.id);
      well.style.cursor='';
    }
    if (drag?.type === "qr-move") {
      if (cancel) setQrLayers(drag.before, drag.beforeActive);
      else commitQrObjects("QR_MOVE", "移动二维码", drag.before, currentQrLayers(), drag.beforeActive, drag.id);
      well.style.cursor='';
    }
    if (drag?.type === "path" && cancel && pathDraft) {
      pathDraft.points = drag.before;
      pathDraft.rasterPoints = drag.previousRaster;
      pathDraft.selected = drag.previous;
      pathDraft.selectedSegment = drag.previousSegment;
      if (pathDraft.points.length) updatePath();
      else clearPath();
    }
    if (drag?.type === "stroke") cancel ? editorService.cancelStroke() : editorService.endStroke();
    if (drag?.type === "shape") {
      const selected = currentPaletteId();
      // 预览只活在 overlay 层，所以这里才产生唯一的一步历史；取消则直接丢弃预览。
      if (!cancel && selected) editorService.applyShape(drag.kind, drag.start, drag.end || drag.start, selected, shapeOptions());
      store.setState({ editor: { shapePreview: null } });
    }
    drag = null; well.classList.remove("is-panning"); renderer.requestDraw(); };
  // 历史操作先取消尚未提交的手势；否则 pointerup 会把已撤销对象重新记入历史。
  const undoEditor = () => { endDrag(true); clearPath(); return editorService.undo(); };
  const redoEditor = () => { endDrag(true); clearPath(); return editorService.redo(); };
  store.subscribe((state, patch) => {
    if (!pathDraft) return;
    if (!isCurrentPath() || state.editor.tool !== "path") { clearPath(); return; }
    if (patch?.editor && Object.hasOwn(patch.editor, "selectedPaletteId")) updatePath();
  });
  const touchPoints = new Map();
  let gesturePair = null, touchAction = false, touchCursor = null;
  let touchEnabled = Boolean(readEditorPreference("touchButtons", false));
  const interactionControls = document.createElement("div");
  interactionControls.innerHTML = `<label class="ws-field">笔触<select id="ws-brush-shape"><option value="square">方形</option><option value="round">圆形</option></select></label><label class="ws-switch-row"><input id="ws-touch-enabled" type="checkbox">触屏按钮绘制</label><p class="ws-note">适合手机和平板。单指移动光标，按住操作按钮才落笔；双指缩放和平移。关闭时单指只平移，避免误画。</p>`;
  $("#ws-brush-size").closest("label").after(interactionControls);
  $("#ws-brush-shape").value = brushShape;
  $("#ws-brush-shape").addEventListener("change", event => { brushShape = event.target.value; saveEditorPreference("brushShape", brushShape);renderer.requestDraw(); });
  const touchBar = document.createElement("div"); touchBar.className = "ws-touch-bar";
  touchBar.innerHTML = `<span>移动光标后</span><button type="button" id="ws-touch-action">按住操作</button>`;
  const cursorMarker = document.createElement("span"); cursorMarker.className = "ws-touch-cursor"; cursorMarker.hidden = true; well.append(cursorMarker); wrap.append(touchBar);
  const updateTouchControls = () => { $("#ws-touch-enabled").checked = touchEnabled; touchBar.hidden = !touchEnabled; wrap.classList.toggle("has-touch-controls",touchEnabled); if (!touchEnabled) cursorMarker.hidden=true; };
  updateTouchControls();
  $("#ws-touch-enabled").addEventListener("change",event=>{endDrag(true);touchAction=false;touchEnabled=event.target.checked;saveEditorPreference("touchButtons",touchEnabled);updateTouchControls();if(touchEnabled)right.classList.remove("is-mobile-panel-open");});
  // Synthetic cursor actions must not steal the held button's real pointer capture.
  const cursorEvent = () => ({clientX:touchCursor?.x??0,clientY:touchCursor?.y??0,pointerId:-1,button:0,altKey:false,shiftKey:false});
  const moveTouchCursor = event => { touchCursor={x:event.clientX,y:event.clientY}; const p=point(event);cursorMarker.hidden=false;cursorMarker.style.left=`${p.x}px`;cursorMarker.style.top=`${p.y}px`;onCanvasMove(cursorEvent(event)); };
  touchBar.querySelector("button").addEventListener("pointerdown",event=>{if(!touchCursor||!get().status.hasPattern)return;event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);touchAction=true;onCanvasDown(cursorEvent(event));});
  const endTouchAction = (cancel=false) => { if(touchAction)endDrag(cancel);touchAction=false; };
  touchBar.querySelector("button").addEventListener("pointerup",()=>endTouchAction());
  touchBar.querySelector("button").addEventListener("pointercancel",()=>endTouchAction(true));
  well.addEventListener("pointerdown",event=>{
    if(get().ui.activePanel==='source'){onCanvasDown(event);return;}
    if(previewMirror()!=='none'&&event.button!==1){$('#ws-export-message').textContent='镜像预览中；关闭输出面板或取消镜像后可编辑原图纸。';return;}
    if(event.pointerType!=="touch"){onCanvasDown(event);return;}
    event.preventDefault();captureCanvasPointer(event.pointerId);touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(touchPoints.size>1){endTouchAction(true);endDrag(true);gesturePair=touchPair(touchPoints.values());cursorMarker.hidden=true;touchCursor=null;return;}
    if(touchEnabled)moveTouchCursor(event);
    else if (get().editor.tool === "path") onCanvasDown(event);
    else onCanvasDown({...cursorEvent(event),clientX:event.clientX,clientY:event.clientY,button:1});
  });
  well.addEventListener("pointermove",event=>{
    if(get().ui.activePanel==='source'){onCanvasMove(event);return;}
    if(event.pointerType!=="touch"){onCanvasMove(event);return;}
    if(!touchPoints.has(event.pointerId))return;event.preventDefault();touchPoints.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(touchPoints.size>1){const next=touchPair(touchPoints.values());if(gesturePair){const anchor=point({clientX:gesturePair.x,clientY:gesturePair.y});viewport.setZoom(get().view.zoom*next.distance/gesturePair.distance,anchor);viewport.panBy(next.x-gesturePair.x,next.y-gesturePair.y);}gesturePair=next;return;}
    if(touchEnabled)moveTouchCursor(event);else if(!gesturePair)onCanvasMove(event);
  });
  const endCanvasPointer=(event,cancel=false)=>{if(get().ui.activePanel==='source'){if(!cancel&&cropController.active)onCanvasMove(event);cropController.end(cancel,event.pointerId);return;}if(event.pointerType!=="touch"){if(!cancel&&['lasso','closed-lasso','selection-move','path'].includes(drag?.type))onCanvasMove(event);endDrag(cancel);return;}touchPoints.delete(event.pointerId);if(cancel){endTouchAction(true);endDrag(true);touchPoints.clear();gesturePair=null;cursorMarker.hidden=true;return;}if(!touchPoints.size){gesturePair=null;if(!touchAction)endDrag(false);} };
  well.addEventListener("pointerup",event=>endCanvasPointer(event));well.addEventListener("pointercancel",event=>endCanvasPointer(event,true));
  well.addEventListener('lostpointercapture',event=>{if(get().ui.activePanel==='source')cropController.end(true,event.pointerId);else if(drag?.type==='path'&&drag.pointerId===event.pointerId)endDrag(true);});
  well.addEventListener('dblclick',event=>{
    if(previewMirror()!=='none'||event.button!==0||event.target.closest('button,input,select,.ws-cell-color-popover')||buildActive()||get().ui.activePanel==='source'||get().reference.adjusting||keyboardCompare||event.altKey||!get().status.hasPattern||!['select','region'].includes(get().editor.tool))return;
    const p=point(event),cell=viewport.screenToGrid(p.x,p.y);if(!cell)return;
    const color=editorService.getCell(cell.x,cell.y);if(!color)return;
    event.preventDefault();endDrag(true);
    const selection=connectedSelection(bridge.getResult().grid,cell.x,cell.y);
    usageScrolledPaletteId=null;
    store.setState({editor:{selection,selectedCell:cell,...buildActivateColorPatch(paletteIdOf(color),paletteColors(),{highlight:false})},ui:{activePanel:'edit'}});
    cellColorPopover.open();
  });
  window.addEventListener("blur",()=>{endTouchAction(true);endDrag(true);touchPoints.clear();gesturePair=null;});

  // 色格墙一屏最多渲染多少个（§10 惰性渲染）。
  // 优肯 418 色一次性铺 418 个 button，且每个 button 的 title 都要查一次用量 ——
  // 那是 418 次 `getColorUsage`，而它内部是 `colorFor()` → `getPaletteColors()`
  // **整份克隆 + 线性查找**，等于点一次色号克隆 418 遍全色板。
  // 现在：先渲染一屏，用户要更多再点；用量改成一次 Map 查表。
  const PICKER_PAGE = 120;
  let pickerExpanded = false;
  let pickerSignature = "";
  function renderPicker() {
    const state = get();
    const palette = paletteColors();
    const series = state.editor.paletteCategory || "all";
    const query = $("#ws-color-search").value;
    // Hover/zoom paints must not replace focused or hovered palette nodes.
    const selectedId = readCurrentPaletteId(state.editor);
    const signature = `${palettes.getActivePalette().key}|${palette.length}|${series}|${query}|${selectedId}|${pickerExpanded}|${gridRevision}|${JSON.stringify(state.editor.recentColors)}`;
    if (signature === pickerSignature) return;
    pickerSignature = signature;
    // 系列片来自 registry 元数据（entry.group），不是 code 前缀猜的。
    // 盼盼 / 咪小窝的 7 个官方中文系列在这里才第一次真正出现在界面上。
    const seriesList = listPaletteSeries(palette).sort((a,b) => /^[A-Z]+$/.test(a.key) && /^[A-Z]+$/.test(b.key) ? a.key.localeCompare(b.key, 'en', { numeric: true }) : 0);
    $("#ws-palette-categories").innerHTML = seriesList.length
      ? [`<button type="button" data-ws-category="all" aria-label="全部颜色" class="${series === "all" ? "active" : ""}">全</button>`,
        ...seriesList.map((entry) => `<button type="button" data-ws-category="${esc(entry.key)}" class="${series === entry.key ? "active" : ""}">${esc(entry.label)}</button>`)].join("")
      : "";
    $("#ws-recent-colors").innerHTML = state.editor.recentColors.length ? `<span class="ws-recent-label">最近</span>${state.editor.recentColors.map(code=>{
      const color=editorService.resolveColor(code);if(!color)return '';
      const id=paletteIdOf(color);
      const hex = color.hex || `rgb(${color.rgb?.join(',')})`;
      return `<button type="button" data-ws-pick="${esc(code)}" aria-label="${esc(code)}" class="${selectedId===id?'active':''}"><span data-ws-color-pick="${esc(id)}" style="--pick-base:${esc(hex)};background:${esc(hex)};color:${swatchInk(color)}">${esc(color.code)}</span></button>`;
    }).join('')}` : "";
    // 签名守卫：paint 会被高频调用（悬停、选区、缩放），签名不变就不重建 DOM。
    const matched = filterPaletteColors(palette, { series: series === "all" ? PALETTE_SERIES_ALL : series, query }).sort((a,b) => String(a.code).localeCompare(String(b.code), 'en', { numeric: true }));
    const shown = pickerExpanded ? matched : matched.slice(0, PICKER_PAGE);
    // 用量一次性建表（一次 Map 构造），替掉逐色 getColorUsage 的全色板克隆。
    const usage = editorService.getPaletteUsageCounts();
    const cards = shown.map((color) => {
      const id = paletteIdOf(color);
      const used = usage.get(id) || 0;
      return `<button type="button" data-ws-pick="${esc(color.code)}" aria-label="${esc(color.code)}${used ? `，图上 ${used} 颗` : "，未使用"}" class="${selectedId === id ? "active" : ""}"><span data-ws-color-pick="${esc(id)}" style="--pick-base:${esc(color.hex)};background:${esc(color.hex)};color:${swatchInk(color)}">${esc(color.code)}</span></button>`;
    });
    const more = !pickerExpanded && matched.length > shown.length
      ? `<button type="button" class="ws-picker-more" id="ws-picker-more">显示其余 ${matched.length - shown.length} 色</button>`
      : "";
    $("#ws-bead-picker").innerHTML = (cards.join("") + more) || '<p class="ws-note">没有匹配的色号。</p>';
    $("#ws-picker-count").textContent = matched.length === palette.length
      ? `${palette.length} 色`
      : `${matched.length} / ${palette.length} 色`;
  }
  // ── Stage C0 §16：导出分板摘要的缓存 ─────────────────────────────────
  // 声明点必须在 paint 定义**之前**：paint 会读它，而 `let` 在初始化前是 TDZ。
  // 为什么需要缓存见 paint 里那段注释 —— 一句话：exportV2.estimate() 和
  // exportV2.split() 都会走 export-v2-service.js 的 `grid()`，那是**整幅深拷贝**，
  // 代价按格数走，而 paint 在一次提交里会被叫醒多次。
  let boardSplitSignature = "";
  let boardSplitCache = null;
  const paint = (state, patch = {}) => {
    if(documentTransition)return;
    if (state.editor.outlinePreview && patch.editor && ["selection","selectedCell","selectedPaletteId"].some((key)=>Object.prototype.hasOwnProperty.call(patch.editor,key))) {
      store.setState({editor:{outlinePreview:null}}); return;
    }
    // 拖拽过程中的高频更新（悬停格、形状预览）只重绘画布，不走整块面板重建，
    // 否则每移动一格就要重排一次调色板与库存表，手感会拖沓。
    if (patch.editor && Object.keys(patch).length === 1 && Object.keys(patch.editor).every((key) => key === "hoveredCell" || key === "shapePreview")) { renderer.requestDraw(); return; }
    // 文字图层的高频更新（拖动、打字、拖字号滑块）同理：只重绘画布叠加层 + 刷新文字面板，
    // 走整块 paint 的话每动一下都要重排调色板和库存表，拖起来会明显发涩。
    if (patch.editor && Object.keys(patch).length === 1
      && Object.keys(patch.editor).every((key) => key === "textLayers" || key === "activeTextLayerId" || key === "textRecentColors")) {
      renderTextPanel(state); renderer.requestDraw(); return;
    }
    // 二维码图层的高频更新（拖动、改内容、调参数）同理。
    if (patch.editor && Object.keys(patch).length === 1
      && Object.keys(patch.editor).every((key) => key === "qrLayers" || key === "activeQrLayerId")) {
      renderQrPanel(state); renderer.requestDraw(); return;
    }
    if (patch.view && Object.keys(patch).length === 1 && Object.keys(patch.view).every((key) => ["zoom","panX","panY"].includes(key))) {
      zoomControls.setZoom(Math.round(state.view.zoom * 100), false);
      $("#ws-canvas-hint").textContent = canvasHint(state.view);
      if (buildActive()) updateBuildOverlay();
      renderer.requestDraw();  return;
    }
    const hasSource = state.status.hasSource, hasPattern = state.status.hasPattern;
    syncToolOptions(state);
    // 源图一变（新导入 / 恢复会话）就重新识别像素倍数。挂在 paint 上而不是只挂
    // libms:source-loaded，否则「恢复上次会话」这条路径永远识别不到，倍数会停在 1×。
    detectMultipleFor(state.source.image);
    importView.hidden = true; canvas.hidden = !hasSource && !hasPattern;
    // 「重新生成」平时不显示：只有存在手动编辑、自动生成主动让路时，才作为显式覆盖出口出现。
    const manualEdited = Boolean(bridge.getResult().manualEdited);
    $("#ws-generate").hidden = !(hasSource && manualEdited);
    $("#ws-generate").disabled = !hasSource || state.status.generating;
    // 「生成」面板里的主要动作。它在 GenerationPanel 内部渲染，workspace 只负责
    // 按同一套可用性条件开关它（生成中 / 没源图 → 不可点），避免「点了没反应」。
    const regenerate = $("#ws-generation-regenerate");
    if (regenerate) regenerate.disabled = !hasSource || state.status.generating;
    // 「取消生成」只在真的在跑时出现（B3 §31）：大尺寸生成期间界面必须能操作。
    const cancelButton = $("#ws-cancel-generate");
    if (cancelButton) cancelButton.hidden = !state.status.generating;
    $("#ws-engine").value = "v2.5";
    nativeParameterRoot.hidden = true;
    pindouControls.sync();
    // V2.5 parameters keep their values, but cannot masquerade as native inputs.
    for (const control of generationPanelRoot.querySelectorAll('[data-field], [data-preset], [data-step-field], [data-color-cap], [data-range-step]')) {
      if (!nativeParameterRoot.hidden && !control.hasAttribute('data-native-disabled-before')) {
        control.dataset.nativeDisabledBefore = String(Boolean(control.disabled));
        control.disabled = true;
      } else if (nativeParameterRoot.hidden && control.hasAttribute('data-native-disabled-before')) {
        control.disabled = control.dataset.nativeDisabledBefore === 'true';
        delete control.dataset.nativeDisabledBefore;
      }
    }
    for (const button of presetSection.querySelectorAll('[data-preset]')) {
      button.disabled = state.generation.engine !== 'v2.5';
    }
    $("#ws-source-open").hidden = !hasSource;
    right.querySelector('.ws-side-tabs [data-ws-panel="source"]').disabled = !hasSource;
    $("#ws-making").disabled = !hasPattern; $("#ws-open-editor").disabled = !hasPattern;
    const legacyExportButton=$("#ws-export");if(legacyExportButton)legacyExportButton.disabled=!hasPattern;
    ["#ws-output-preview","#ws-output-a4","#ws-output-boards"].forEach(selector=>{const button=$(selector);if(button)button.disabled=!hasPattern;});
    $("#ws-bead-size").disabled = !hasPattern;
    $("#ws-replace-confirm").disabled = !hasPattern;
    $("#ws-ref-pick").disabled = !hasPattern;
    // 状态栏文案优先级（Stage B3）：
    //   失败 > 最近一次提示（notice）> 生成中（含真实阶段文案）> 常规状态
    // notice / generationPhase 都从 state 读，**不再直接写 DOM** ——
    // 直接写会被紧接着的一次 paint 覆盖（实测「点了取消 → 显示已生成」）。
    $("#ws-status").textContent = state.status.generationError
      ? `生成失败：${state.status.generationError}`
      : state.status.notice
        ? state.status.notice
        : state.status.generating
          ? (state.status.generationPhase || "正在生成")
          : bridge.getResult().manualEdited ? "已手动编辑" : state.status.dirty ? "参数待更新" : hasPattern ? "已生成" : hasSource ? "图片已导入" : "未开始";
    $("#ws-legacy-retry").hidden = true;
    if (document.activeElement !== $('#ws-project-name')) $('#ws-project-name').value = mirroredTitle(state.project.name,previewMirror());
    const activePalette = palettes.getActivePalette();
    $("#ws-summary-brand").textContent = brandLabel(activePalette.key.split('-')[0]);
    $("#ws-summary-series").textContent = paletteKitLabel(activePalette.key);
    $("#ws-summary-colors").textContent = String(hasPattern ? state.stats.usedColors : 0);
    const summaryResult = bridge.getResult();
    $("#ws-summary-grid").textContent = hasPattern ? `${summaryResult.width} × ${summaryResult.height}` : '—';
    $("#ws-summary-beads").textContent = (hasPattern ? state.stats.totalBeads : 0).toLocaleString('zh-CN',{useGrouping:false});
    $("#ws-project-meta").textContent = hasPattern
      ? `${state.canvas.width}×${state.canvas.height}，${state.stats.usedColors}色，${state.stats.totalBeads.toLocaleString("zh-CN", { useGrouping: false })}颗，${activePalette.key}`
      : hasSource ? "图片已导入，等待生成" : "尚未创建图纸";
    // Stage C0 §11：Tab 切换只有 **一个真源** —— `state.ui.activePanel`。
    // 这里只负责把真源映射到 DOM（active 类 + panel.hidden），不持有任何自己的 tab 状态。
    right.querySelector(".ws-side-tabs").querySelectorAll("[data-ws-panel]").forEach((button) => { button.classList.toggle("active", button.dataset.wsPanel === state.ui.activePanel); button.disabled = button.dataset.wsPanel === "source" && !hasSource || button.dataset.wsPanel === "build" && !hasPattern; });
    $("#ws-tool-options").hidden = !toolParametersOpen;
    const titles = { project: "作品", source: "图片调整", generation: "生成", color: "色彩", edit: "对象与属性", check: "检查", material: "材料", build: "施工图预览" };
    const subtitles = { project: "当前设计", source: "原图对象", generation: "输出规格", color: "色号与用量", edit: "选中对象", check: "校验结果", material: "备料与台账", build: "临时查看，返回编辑保留原视口" };
    $("#ws-inspector-title").textContent = titles[state.ui.activePanel] || "";
    const subtitleNode = $("#ws-inspector-subtitle");
    if (subtitleNode) subtitleNode.textContent = subtitles[state.ui.activePanel] || "";
    // 施工模式下右栏整体换成施工面板，6 个 tab 收起
    const buildMode = document.body.classList.contains("ws-output-preview");
    right.querySelector(".ws-side-tabs").hidden = true;
    right.querySelectorAll('[data-ws-inspector]').forEach(panel=>{panel.hidden=panel.dataset.wsInspector==='build'&&!buildMode;});
    left.querySelectorAll("[data-ws-mode]").forEach((button) => button.classList.toggle("active", button.dataset.wsMode === (buildMode ? "build" : "edit")));
    const sourceActive=state.ui.activePanel === "source" && hasSource;
    sourceCanvas.hidden = !sourceActive; layers.style.visibility = sourceActive ? "hidden" : "visible";
    cropHandles.hidden=!sourceActive;sourceLegacyControls.hidden=!sourceActive;
    sourceAdjustments.sync();
    sourceExpansion.sync();
    if (sourceActive || sourceImageUrl !== bridge.getResult().sourceOriginalUrl) requestSourceDraw();
    $("#ws-bead-size").value = String(state.canvas.beadSize);
    $("#ws-physical-size").textContent = state.status.dirty && !bridge.getResult().manualEdited ? "待重新生成" : hasPattern ? `${(state.canvas.width * state.canvas.beadSize / 10).toFixed(1)} × ${(state.canvas.height * state.canvas.beadSize / 10).toFixed(1)} cm` : "—";
    $("#ws-used-colors").textContent = hasPattern ? `实际使用 ${state.stats.usedColors} 色，${state.stats.totalBeads.toLocaleString("zh-CN", { useGrouping: false })} 颗${state.palette.maxColors > 0 && state.stats.usedColors > state.palette.maxColors ? `，手动编辑超过生成限制 ${state.palette.maxColors} 色` : ""}` : "尚未生成";
    // §12：横向用色统计条。按 gridRevision 判陈旧 —— 只在图纸真的变了才重建，
    // 悬停/选区这类高频 paint 不会碰它。
    renderUsageIfStale();
    // §21：共享色号清单只在色板变化时重建（签名守卫），不再是每次 paint 重建 5 份。
    renderPaletteDatalist();
    // 画布下方的用量汇总条：这里同样只在数值真的变了才写 DOM（paint 每次状态变化都会被调用）。
    const statsBar = $("#ws-canvas-stats");
    if (statsBar) {
      const colorText = (hasPattern ? state.stats.usedColors : 0).toLocaleString("zh-CN", { useGrouping: false });
      const beadText = (hasPattern ? state.stats.totalBeads : 0).toLocaleString("zh-CN", { useGrouping: false });
      const colorNode = $("#ws-stats-colors"), beadNode = $("#ws-stats-beads");
      if (colorNode && colorNode.textContent !== colorText) colorNode.textContent = colorText;
      if (beadNode && beadNode.textContent !== beadText) beadNode.textContent = beadText;
      statsBar.classList.toggle("is-empty", !hasPattern);
    }
    // 施工模式：图纸变了要重算区块与颜色，视图变了要重定位叠加层
    if (buildActive()) { if (patch.stats || patch.status) { renderBlockMap(); renderBlockColors(); } updateBuildOverlay(); }
    
    // 「当前使用色」竖列面板已删除（B1 §11）。
    // 删除理由（不是审美）：
    //   1) 它的数据源 state.stats.colors 是**生成期**统计（app.js calculateStats，按 code 聚合），
    //      手动编辑后立刻陈旧 —— 面板上的数字会骗人；
    //   2) 它点击只写 highlightedColor，与 paletteId 高亮是两套机制，互相盖；
    //   3) 实时数据本来就有：services/palette-usage.js 的 getPaletteIndex() 走 paletteId，
    //      随每次 grid-edited 失效重算。
    // 现在由右栏横向「用色统计」条承担（下方 renderUsageStrip）。
    if (patch.stats || patch.status) {
      // §21：#ws-merge-target 已改为共享 datalist 的输入框（原来每次 paint 重建整份色板 <select>）。
      // 来源色多选框保持 <select multiple>：它的选项来自**图上用到的颜色**（通常几十个），
      // 不是整份色板，所以没有 418 选项的问题，保留多选语义更省事。
      const priorSources=new Set([...$("#ws-merge-sources").selectedOptions].map((option)=>option.value));
      const mergeOptions=state.stats.colors.map((color)=>{const resolved=editorService.resolveColor(color.code),id=paletteIdOf(resolved);return `<option value="${esc(id)}" ${priorSources.has(id)?"selected":""}>${esc(color.code)}，${color.count}颗</option>`;}).join("");
      $("#ws-merge-sources").innerHTML=mergeOptions;
      $("#ws-merge-source-colors").innerHTML=state.stats.colors.map((color)=>{const resolved=editorService.resolveColor(color.code),id=paletteIdOf(resolved);return `<label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" data-ws-merge-source="${esc(id)}" ${priorSources.has(id)?"checked":""}>${colorChip(resolved,color.code)}，${color.count}颗</label>`;}).join("");
    }
    const checks = bridge.getChecks(); $("#ws-check-results").innerHTML = hasPattern ? `<p>尺寸：${state.canvas.width} × ${state.canvas.height}</p><p>颜色：${state.stats.usedColors} 色${checks.validation?.valid === false ? "，超出当前上限" : "，已校验"}</p>${checks.structural ? `<p>结构检测：${esc(JSON.stringify(checks.structural))}</p>` : ""}` : "生成后显示可验证的尺寸、色数与结构报告。";
    // ── Stage C0 §4：生成状态（「正在分析图片…」这类人话）也进「生成」面板 ──
    // 文案只从 state.status.generationPhase 取，**不在这里重写一份**（app.js 的
    // PHASE_LABELS 是唯一来源，见 tests/generation-status-notice.test.mjs §16）。
    const generationStatusNode = $("#ws-generation-status");
    if (generationStatusNode) {
      generationStatusNode.textContent = state.status.generationError
        ? `生成失败：${state.status.generationError}`
        : state.status.generating
          ? (state.status.generationPhase || "正在生成")
          : bridge.getResult().manualEdited ? "已手动编辑，可重新生成覆盖" : hasPattern ? "已生成" : hasSource ? "图片已导入，等待生成" : "尚未生成";
    }
    renderMaterial(state);
    viewBar.querySelectorAll("[data-ws-view]").forEach((button) => {
      button.classList.toggle("active", button.dataset.wsView === state.view.mode);
      button.disabled = button.dataset.wsView === "original" ? !hasSource : !hasPattern;
    });
    // 「对照」只在连图纸都没有时才禁用：没有对照图时它是上传入口，不能灰掉。
    $("#ws-compare").disabled = !hasPattern;
    $("#ws-grid").disabled = !hasPattern; $("#ws-codes").disabled = !hasPattern;
    $("#ws-grid").checked = state.view.showGrid; $("#ws-codes").checked = state.view.showCodes;
    zoomControls.setZoom(Math.round(state.view.zoom * 100), false);
    gridToolbar.setActiveTool(state.editor.tool);
    // 顶栏生成尺寸栏高亮 / 派生读数 / 大尺寸分档提示跟随当前草稿。
    syncSizeUi();
    // 空白边距读数与三档按钮可用性（有图纸且四边有空白才露面）。
    syncTrimUi();
    // 取色按钮的色块跟随当前色：右键取色 / 调色板选色 / 取色工具点选都会更新这里。
    const toolbarSelectedId = readCurrentPaletteId(state.editor);
    gridToolbar.setEyedropperColor(toolbarSelectedId ? (editorService.resolveColor(toolbarSelectedId)?.hex || null) : null);
    // 只在值真的变了才写 DOM：paint 会在每次状态变化时被调用，无条件赋值会白刷控件。
    // 笔宽与擦除宽度各记各的：工具条里的 brushSize 跟随**当前工具**那一个
    // （这样 `[` / `]` 与画布上的落笔范围用的是同一个基准），两个滑杆各回各的值。
    // 老存档没有 eraserSize → 回落 1，不因为读不到就写 NaN。
    const eraserSize = Number(state.editor.eraserSize) || 1;
    const activeSize = state.editor.tool === "eraser" ? eraserSize : state.editor.brushSize;
    if (gridToolbar.brushSize !== activeSize) gridToolbar.setBrushSize(activeSize);
    gridToolbar.setShapeFilled(state.editor.shapeFilled);
    $("#ws-brush-size").disabled = !hasPattern;
    $("#ws-brush-size").value = String(state.editor.brushSize);
    $("#ws-brush-size-value").textContent = String(state.editor.brushSize);
    $("#ws-eraser-size").disabled = !hasPattern;
    $("#ws-eraser-size").value = String(eraserSize);
    $("#ws-eraser-size-value").textContent = String(eraserSize);
    $("#ws-pixel-perfect").checked = state.editor.pixelPerfect !== false;
    $("#ws-pixel-perfect").disabled = !hasPattern || state.editor.brushSize !== 1;
    $("#ws-shape-filled").disabled = !hasPattern;
    $("#ws-shape-filled").checked = state.editor.shapeFilled;
    // §21：描边颜色改用共享 datalist，不再每次 paint 重建整份色板 <select>。
    // 值语义从 paletteId 改为色号 —— resolveColor/colorFor 两者都认。
    // 聚焦时不回写，否则打字会被高频 paint（悬停也会触发）打断。
    const outlineTarget=$("#ws-outline-target"),outlineSelected=state.editor.outlineTargetPaletteId||state.editor.selectedPaletteId||"";
    if (document.activeElement !== outlineTarget) outlineTarget.value = editorService.resolveColor(outlineSelected)?.code || "";
    const outlinePreview=state.editor.outlinePreview;
    // 两种模式的读数语义不同，不能共用一句话：开了覆盖时「阻挡」不再是拒绝，而是「被替换掉」。
    // 关覆盖且真有阻挡时，必须把「下一步该做什么」写出来 —— 用户当时卡的就是这一步：
    // 预览 0 颗、应用灰着，界面上没有任何一句话说明原因和解法。
    const outlineSummary=$("#ws-outline-summary");
    outlineSummary.textContent=outlinePreview?.position==="inner"?`内描边：替换最外层 ${outlinePreview.cells.length} 颗已有豆格，不增加豆格`:outlinePreview?(outlinePreview.overwrite?`候选 ${outlinePreview.candidateCount}，描边 ${outlinePreview.cells.length} 颗${outlinePreview.blockedCount?`（其中覆盖原有 ${outlinePreview.blockedCount} 颗）`:""}`:`候选 ${outlinePreview.candidateCount}，新增 ${outlinePreview.cells.length} 颗${outlinePreview.blockedCount?`，${outlinePreview.blockedCount} 颗被周边颜色挡住，勾选「覆盖周边颜色」可替换`:""}`):($("#ws-outline-position").value==="inner"?"内描边会替换作品最外层已有豆格，不增加豆格或改变尺寸。":"外描边会在作品轮廓外侧增加豆格。");
    outlineSummary.title=outlinePreview?.position!=="inner"&&outlinePreview&&!outlinePreview.overwrite&&outlinePreview.blockedCount?"描边只能落在空格上。紧贴范围的格子已经有颜色时会被挡住 —— 勾选「覆盖周边颜色」即可把这些格子替换成描边色。":"";
    $("#ws-outline-apply").disabled=!outlinePreview?.cells?.length;$("#ws-outline-cancel").disabled=!outlinePreview;
    $("#ws-symmetry-mode").value = state.editor.symmetryMode || "none";
    $("#ws-symmetry-mode").disabled = !hasPattern;
    const resultSize = bridge.getResult();
    $("#ws-symmetry-axis-x").max = String(Math.max(0, resultSize.width - 1));
    $("#ws-symmetry-axis-y").max = String(Math.max(0, resultSize.height - 1));
    $("#ws-symmetry-axis-x").value = String(Number.isFinite(state.editor.symmetryAxisX) ? state.editor.symmetryAxisX : (resultSize.width - 1) / 2);
    $("#ws-symmetry-axis-y").value = String(Number.isFinite(state.editor.symmetryAxisY) ? state.editor.symmetryAxisY : (resultSize.height - 1) / 2);
    $("#ws-symmetry-axis-x").disabled = !hasPattern;
    $("#ws-symmetry-axis-y").disabled = !hasPattern;
    $("#ws-symmetry-guides").checked = state.editor.symmetryGuideVisible !== false;
    $("#ws-symmetry-guides").disabled = !hasPattern;
    $("#ws-wand-tolerance").disabled = !hasPattern;
    $("#ws-wand-tolerance-value").textContent = String(state.editor.wandTolerance);
    const hasSelection = Boolean(state.editor.selection);
    ["#ws-erase-selection", "#ws-clear-selection", "#ws-copy-selection", "#ws-cut-selection"].forEach((selector) => { $(selector).disabled = !hasSelection; });
    // 反选在「没有选区」时等价于全选，所以只要有图纸就可用。
    $("#ws-invert-selection").disabled = !hasPattern;
    $("#ws-paste-selection").disabled = !editorService.hasClipboard() || !hasPattern;
    $("#ws-select-all").disabled = !hasPattern;
    // 描边预览入口：没有图纸就没有可描的东西。这条判定原来挂在已被删除的
    // #ws-apply-outline 上，迁到唯一入口 #ws-outline-preview，语义不变。
    $("#ws-outline-preview").disabled = !hasPattern;
    const selectedPaletteId = readCurrentPaletteId(state.editor);
    const selected = state.editor.selectedCell;
    const selectedColor = selected ? editorService.getCell(selected.x, selected.y) : null;
    const replacementSourceId = selected ? paletteIdOf(selectedColor) : selectedPaletteId;
    const inspectedColor = replacementSourceId ? (editorService.getPaletteColors().find((color) => paletteIdOf(color) === replacementSourceId) || selectedColor) : null;
    const inspectedCount = replacementSourceId ? editorService.getColorUsage(replacementSourceId) : 0;
    const paletteCurrent=$("#ws-palette-current"),paletteCurrentColor=editorService.resolveColor(selectedPaletteId);
    if(paletteCurrent){
      // --pick-base 给「当前色块」的实线粗框定色（框色由色块自身派生，见 workspace.css ③）。
      if(paletteCurrentColor)paletteCurrent.style.setProperty("--pick-base",paletteCurrentColor.hex||"#8a8a8a");
      else paletteCurrent.style.removeProperty("--pick-base");
      paletteCurrent.innerHTML=paletteCurrentColor?`<strong>当前</strong>${colorChip(paletteCurrentColor)}`:"当前颜色：未选择";
    }
    // Use existing perceptual ramp metrics, not neighbouring palette indices.
    const neighborsNode=$("#ws-color-neighbors");
    if(neighborsNode){
      const paletteList=editorService.getPaletteColors();
      const neighborColors=colorNeighborRamp(paletteList,selectedPaletteId,rampCache().cache);
      if(!neighborColors.length){neighborsNode.hidden=true;neighborsNode.innerHTML="";}
      else{
        const items=[];
        for(const [index,color] of neighborColors.entries()){
          if(!color){items.push('<span class="ws-neighbor-empty" aria-hidden="true"></span>');continue;}
          const isCurrent=index===2,code=color.code;
          items.push(`<button type="button" data-ws-pick="${esc(code)}" class="${isCurrent?"is-current":""}" style="--pick-base:${esc(color.hex||"#8a8a8a")}" title="${esc(code)}" aria-label="${esc(code)}"${isCurrent?' aria-current="true"':""}>${colorChip(color)}</button>`);
        }
        neighborsNode.innerHTML=items.join("");
        neighborsNode.hidden=false;
      }
    }
    const paletteById = new Map(editorService.getPaletteColors().map((color) => [paletteIdOf(color), color]));
    const selectionUsage = hasSelection ? editorService.getSelectionPaletteUsage(state.editor.selection) : new Map();
    const selectionTotal = [...selectionUsage.values()].reduce((sum, count) => sum + count, 0);
    well.dataset.tool=state.editor.tool;
    const selectionActions=$('#ws-selection-actionbar');
    if (selectionActions) {
      const singleCell = !hasSelection && selectedColor && ["select","region"].includes(state.editor.tool);
      selectionActions.hidden = !hasSelection && !singleCell;
      selectionActions.querySelector("strong").textContent = hasSelection ? `已选 ${selectionTotal} 颗，${selectionUsage.size} 色` : "已选 1 颗";
      for (const action of selectionActions.querySelectorAll("button:not(#ws-selection-open-color)")) action.hidden = !hasSelection;
    }
    const selectionCurrentColor=$('#ws-selection-use-current');
    if(selectionCurrentColor){
      selectionCurrentColor.textContent=`换为当前色${paletteCurrentColor ? ` ${paletteCurrentColor.code}` : ''}`;
      selectionCurrentColor.disabled=!hasSelection||!paletteCurrentColor||!selectionTotal||selectionTotal===(selectionUsage.get(paletteIdOf(paletteCurrentColor))||0);
    }
    const selectionSourceCount = selectionTotal;
    $("#ws-current-color-summary").innerHTML = inspectedColor
      ? `<strong>当前：${esc(inspectedColor.code)}</strong><span class="ws-current-color-swatch" style="background:${esc(inspectedColor.hex || "#cccccc")}"></span><b>${inspectedCount.toLocaleString("zh-CN", { useGrouping: false })}颗</b>`
      : "点击画布中的拼豆格子识别颜色";
    $("#ws-same-color-highlight").disabled = !selectedPaletteId;
    $("#ws-same-color-highlight").checked = Boolean(selectedPaletteId && state.editor.highlightedPaletteId === selectedPaletteId);
    if (hasSelection) {
      const width = state.editor.selection.x1 - state.editor.selection.x0 + 1;
      const height = state.editor.selection.y1 - state.editor.selection.y0 + 1;
      $("#ws-selection-palette-summary").textContent = `${width} × ${height}，${selectionTotal.toLocaleString("zh-CN", { useGrouping: false })} 颗，${selectionUsage.size} 色`;
      $("#ws-selection-palette-list").innerHTML = [...selectionUsage]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([paletteId, count]) => { const color = paletteById.get(paletteId); return `<button type="button" data-ws-inspect-palette="${esc(paletteId)}">${colorChip(color,paletteId)}<small>${count}颗</small></button>`; }).join("");
    } else {
      $("#ws-selection-palette-summary").textContent = "框选区域后显示颜色统计。";
      $("#ws-selection-palette-list").innerHTML = "";
    }
    const similar = selectedPaletteId ? editorService.findSimilarPaletteColors(selectedPaletteId, { limit: 6 }) : [];
    // 底栏那份「相近颜色」清单已移除，ΔE 与图上用量并进这里的 title，
    // 否则删掉重复入口会连信息一起丢掉（同一份 findSimilarPaletteColors 结果）。
    $("#ws-similar-colors").innerHTML = similar.length
      ? similar.map((color) => {
        const used = editorService.getColorUsage(color.paletteId), delta = Number(color.distance ?? 0).toFixed(1);
        return `<button type="button" data-ws-similar-target="${esc(color.paletteId)}" title="${esc(color.name || color.code)}，ΔE ${delta}${used ? `，图上 ${used} 颗` : ""}">${colorChip(color)}</button>`;
      }).join("")
      : '<span class="ws-note">选择当前颜色后显示推荐。</span>';
    const rampBaseId = state.editor.rampBasePaletteId || selectedPaletteId;
    const rampData=rampCache(),generatedRamp = rampBaseId ? buildRamp(rampData.palette, rampBaseId, { size: state.editor.rampSize || 5,cache:rampData.cache }) : [];
    const rampIds = state.editor.rampBasePaletteId === rampBaseId && state.editor.rampPaletteIds?.length
      ? state.editor.rampPaletteIds.filter((id) => paletteById.has(id)) : generatedRamp.map((color) => color.paletteId);
    const rampColors = rampIds.map((id) => paletteById.get(id)).filter(Boolean);
    const rampBase = paletteById.get(rampBaseId);
    $("#ws-ramp-base-label").innerHTML = rampBase ? `基础 ${colorChip(rampBase)}` : "选择一个基础色";
    $("#ws-ramp-size").value = String(state.editor.rampSize || 5);
    $("#ws-ink-mode").value = state.editor.inkMode || "normal";
    $("#ws-color-ramp").innerHTML = rampColors.length ? rampColors.map((color,index)=>`<button type="button" data-ws-ramp-index="${index}" data-ws-ramp-color="${esc(paletteIdOf(color))}" class="${paletteIdOf(color)===rampBaseId?"is-active":""}" title="${esc(color.code)}"><span data-ws-color-pick="${esc(paletteIdOf(color))}" style="background:${esc(color.hex||"#ccc")}"></span><small>${esc(color.code)}</small></button>`).join("") : '<span class="ws-note">选择当前颜色后生成真实色阶。</span>';
    // §21：替换当前级 / 选择替换色都改用共享 datalist。
    // 这两处原来是「重建整份色板 <select> + 把上一个值按 option 是否仍存在来还原」——
    // 输入框的值天然跨 paint 保留，所以整段还原逻辑直接删掉，语义不变。
    const rampTarget=$("#ws-ramp-level-target");
    const activeRampId=rampIds[activeRampIndex];
    $("#ws-ramp-remove-level").disabled=!activeRampId||activeRampId===rampBaseId||rampIds.length<=1;
    $("#ws-ramp-regenerate").disabled=!selectedPaletteId;
    rampTarget.disabled=activeRampIndex<0||!activeRampId;
    const targetSelect = $("#ws-current-color-target");
    targetSelect.disabled = !selectedPaletteId && !(hasSelection ? selectionTotal : selectedColor);
    const targetColor = editorService.resolveColor(targetSelect.value);
    if (localRecolorScope) localRecolorColor = targetColor;
    $("#ws-current-color-impact").innerHTML = inspectedColor && targetColor
      ? `${colorChip(inspectedColor)} → ${colorChip(targetColor)}，全局 ${inspectedCount.toLocaleString("zh-CN", { useGrouping: false })} 颗${hasSelection ? `，选区全部 ${selectionTotal.toLocaleString("zh-CN", { useGrouping: false })} 颗` : ""}`
      : selectedPaletteId ? `当前颜色共 ${inspectedCount.toLocaleString("zh-CN", { useGrouping: false })} 颗` : "选择当前颜色后显示替换数量。";
    $("#ws-current-color-replace").textContent = inspectedColor ? `全局替换 ${inspectedColor.code}` : "全局替换";
    $("#ws-current-color-replace").disabled = !selectedPaletteId || !targetColor || !inspectedCount;
    const localCount=hasSelection?selectionTotal:(selectedColor?1:0);
    const localTargetCount=targetColor?(hasSelection?(selectionUsage.get(paletteIdOf(targetColor))||0):(selectedColor&&paletteIdOf(selectedColor)===paletteIdOf(targetColor)?1:0)):0;
    const localReplace=$("#ws-selection-color-replace");
    localReplace.textContent=hasSelection?'选区全部换色':'仅替换此格';
    localReplace.dataset.scope=hasSelection?`选中 ${localCount} 颗换色`:'仅当前 1 格换色';
    localReplace.disabled=!targetColor||!localCount||localTargetCount===localCount;
    clearStaleLocalRecolor();
    localRecolorToggle.disabled = localReplace.disabled && !localRecolorScope;
    localReplace.title=!targetColor?'请先选择替换色':!localCount?'选区内没有有色格':localTargetCount===localCount?'选区内已全部是目标色':'';
    // §17：低频色阈值档位 ≤3 / ≤5 / ≤10，**默认 ≤5**。
    // 旧默认是 3（而且 select 的首项就是 3，浏览器默认选中它），档位里也没有 10。
    // 默认 3 会把「只用了 4~5 颗」这类正常收尾色误报成问题色 —— 专业用户先看到的应该是真问题。
    const rare = hasPattern ? editorService.detectRarePaletteColors({ maxCount: Number($("#ws-rare-threshold").value || 5) }) : [];
    const rareIssues = rare.map((entry) => ({
      id: `rare-color:${entry.paletteId}`,
      type: "rare-color",
      paletteId: entry.paletteId,
      cells: entry.cells,
      severity: entry.count <= 1 ? "high" : entry.count <= 2 ? "medium" : "low",
      label: `${entry.code}，${entry.count}颗`,
      meta: { code: entry.code, count: entry.count },
    }));
    const tinyMaxSize = Number($("#ws-tiny-threshold").value || 3);
    const needsStructuralScan = state.ui.activePanel === "check" || inspectionState.active || diagnosticOverlayVisible;
    if (hasPattern && needsStructuralScan && (structuralCache.revision !== gridRevision || structuralCache.tinyMaxSize !== tinyMaxSize)) {
      structuralCache = { revision:gridRevision, tinyMaxSize, value:buildStructuralDiagnostics(bridge.getResult().grid,editorService.getPaletteColors(),{tinyMaxSize}) };
    }
    const structural = hasPattern && structuralCache.revision === gridRevision && structuralCache.tinyMaxSize === tinyMaxSize
      ? structuralCache.value : { isolated:[],tiny:[],edge:[] };
    const allIssues = [...rareIssues, ...structural.isolated, ...structural.tiny, ...structural.edge];
    const category = $("#ws-diagnostic-category").value || "all";
    const severity = $("#ws-diagnostic-severity").value || "all";
    const issues = allIssues.filter((issue) => !ignoredIssueKeys.has(stableIssueKey(issue)) && (category === "all" || issue.type === category) && (severity === "all" || issue.severity === severity));
    repairSuggestions = deriveRepairSuggestions(issues, editorService.getPaletteColors(), ignoredIssueKeys);
    repairQueue = createRepairQueue(repairSuggestions);
    diagnosticOverlayIssues = issues;
    inspectionState = setInspectionIssues(inspectionState, issues);
    $("#ws-rare-colors").innerHTML = rare.length
      ? rare.map((entry) => { const color = paletteById.get(entry.paletteId); return `<button type="button" data-ws-rare-palette="${esc(entry.paletteId)}">${colorChip(color,entry.code)}<small>${entry.count}颗</small></button>`; }).join("")
      : '<span class="ws-note">当前阈值内没有低频颜色。</span>';
    const visibleCounts = new Map();
    allIssues.filter((issue) => !ignoredIssueKeys.has(stableIssueKey(issue))).forEach((issue) => visibleCounts.set(issue.type,(visibleCounts.get(issue.type)||0)+1));
    const countRows = [["rare-color","低频颜色",visibleCounts.get("rare-color")||0],["isolated-pixel","孤立像素",visibleCounts.get("isolated-pixel")||0],["tiny-region","微小区域",visibleCounts.get("tiny-region")||0],["edge-contamination","边缘污染",visibleCounts.get("edge-contamination")||0]];
    $("#ws-diagnostic-counts").innerHTML = countRows.map(([type,label,count]) => `<button type="button" data-ws-diagnostic-category="${type}" class="${category===type?"active":""}"><span>${label}</span><b>${structural.deferred&&type!=="rare-color"?"—":count}</b></button>`).join("");
    const currentIssue = currentInspectionIssue(inspectionState);
    const issueCellCount = currentIssue?.cells?.length || 0;
    $("#ws-inspection-title").textContent = `问题巡检，${issues.length}项`;
    $("#ws-inspection-toggle").textContent = inspectionState.active ? "结束巡检" : "开始巡检";
    $("#ws-inspection-toggle").disabled = !issues.length;
    const typeNames = {"rare-color":"低频颜色","isolated-pixel":"孤立像素","tiny-region":"微小区域","edge-contamination":"边缘污染"};
    const suggestion = currentIssue?.meta?.suggestedPaletteId ? editorService.resolveColor(currentIssue.meta.suggestedPaletteId) : null;
    $("#ws-inspection-current").innerHTML = currentIssue ? `${esc(typeNames[currentIssue.type] || currentIssue.type)}，${esc(currentIssue.label)} ${colorChip(editorService.resolveColor(currentIssue.paletteId))}${suggestion ? `，建议颜色 ${colorChip(suggestion)}` : ""}` : structural.deferred ? "超大图暂不自动扫描整图结构。" : "当前没有符合筛选的问题。";
    $("#ws-inspection-status").textContent = currentIssue ? `${inspectionState.index + 1} / ${issues.length}` : "0 / 0";
    $("#ws-inspection-cell-status").textContent = issueCellCount ? `${inspectionState.cellIndex + 1} / ${issueCellCount}` : "0 / 0";
    $("#ws-inspection-prev").disabled = !inspectionState.active || inspectionState.index <= 0;
    $("#ws-inspection-next").disabled = !inspectionState.active || inspectionState.index < 0 || inspectionState.index >= issues.length - 1;
    $("#ws-inspection-cell-prev").disabled = !inspectionState.active || issueCellCount <= 1;
    $("#ws-inspection-cell-next").disabled = !inspectionState.active || issueCellCount <= 1;
    const currentRepair = currentIssue ? repairSuggestions.find((item) => item.issueKey === stableIssueKey(currentIssue)) : null;
    const confidenceNames = { high:"高置信", medium:"中置信", low:"低置信" };
    $("#ws-repair-current").innerHTML = currentRepair
      ? `<strong>建议 ${colorChip(editorService.resolveColor(currentRepair.targetPaletteId),currentRepair.targetPaletteId)}，${confidenceNames[currentRepair.confidenceLevel]}</strong><br>${esc(currentRepair.reasonText)}<br>仅修改问题对应 ${currentRepair.cells.length} 颗拼豆。`
      : "当前问题没有可用的真实色卡修复建议。";
    // §21：改用共享 datalist（留空 = 采用建议颜色，与原空选项语义一致）。
    const repairTarget = $("#ws-repair-target");
    repairTarget.disabled = !currentRepair;
    $("#ws-repair-preview").disabled = !currentRepair;
    $("#ws-repair-apply").disabled = !currentRepair;
    $("#ws-repair-apply").textContent = repairTarget.value ? "采用选择颜色" : "采用建议";
    $("#ws-repair-ignore").disabled = !currentIssue;
    $("#ws-repair-cancel-preview").hidden = !repairPreview;
    $("#ws-repair-counts").textContent = `高 ${repairQueue.counts.high}，中 ${repairQueue.counts.medium}，低 ${repairQueue.counts.low}，冲突 ${repairQueue.conflicts.length}`;
    $("#ws-repair-review-high").disabled = !repairQueue.counts.high;
    $("#ws-repair-review-all").disabled = !repairSuggestions.length;
    $("#ws-repair-apply-high").disabled = !repairQueue.highPlan.changes.length;
    $("#ws-repair-apply-high").textContent = repairQueue.highPlan.changes.length ? `应用全部高置信，${repairQueue.highPlan.changes.length}颗` : "应用全部高置信建议";
    $("#ws-cell-details").innerHTML = state.editor.selection ? `<strong>${esc({rectangle:"矩形", "same-color":"同色",connected:"连通", "magic-wand":"魔棒", inverse:"反选", selection:"区域"}[state.editor.selection.kind] || "区域")}选区，${selectionCellCount(state.editor.selection, state.canvas.width, state.canvas.height).toLocaleString("zh-CN", { useGrouping: false })} 豆</strong><p>X ${state.editor.selection.x0 + 1}–${state.editor.selection.x1 + 1}，Y ${state.editor.selection.y0 + 1}–${state.editor.selection.y1 + 1}</p><p>选区换色、擦除与描边仅影响对应豆格。方向键可整体搬移。</p>` : selected ? `<strong>${esc(selectedColor?.code || "空白")}</strong><p>位置，X ${selected.x + 1} / Y ${selected.y + 1}</p><p>${selectedColor ? `${esc(selectedColor.hex || "")}，RGB ${esc(selectedColor.rgb?.join(",") || "")}` : "真正空豆"}</p><p>使用，${selectedColor ? editorService.getColorUsage(paletteIdOf(selectedColor)).toLocaleString("zh-CN", { useGrouping: false }) : 0} 颗</p>` : "用选择工具点击画布中的一颗豆。";
    if (!state.editor.selection && selectedColor) $("#ws-cell-details strong").innerHTML = colorChip(selectedColor);
    const toolInfo = {select:"选择：点击查看豆格",bead:"单豆：选中色号后点击豆格",brush:"画笔：拖动为一笔历史，笔宽见检查器",eraser:"橡皮：拖动擦成真正空豆，笔宽见检查器",fill:"填充：四方向连续色块",line:"直线：从起点拖到终点，Shift 吸附 45°",rect:"矩形：拖出外接框，Shift 约束正方形",ellipse:"圆形：拖出外接框，Shift 约束正圆",heart:"心形：拖出外接框绘制",diamond:"菱形：拖出外接框绘制",star:"五角星：拖出外接框绘制",region:"框选：拖出矩形选区",wand:"魔棒：按色差容差圈选连续区域，Shift 叠加 / Alt 减掉",same:"同色选择：点击任意豆格",connected:"连通选择：点击连续色块",eyedropper:"取色：点击豆格设置当前色","source-eyedropper":"原图取色：点击中央原图",outline:"描边：先选择区域再应用",replace:"换色：在色彩面板设置色号",pan:"移动：拖动画布",text:"文字：点画布放一个文字图层，拖动可移动；调好字体/颜色/字号后点「向下合并」写进图纸"};
    toolInfo.eyedropper = '取色：右键取作品色，Shift + 右键取原图色';
    const inkLabel=state.editor.tool==="brush"&&state.editor.inkMode!=="normal"?(state.editor.inkMode==="darker"?"，加深":"，提亮"):"";
    const dockToolEl=$("#ws-dock-tool");
    if(dockToolEl)dockToolEl.textContent=`当前 ${(toolInfo[state.editor.tool]||"工具").split("：")[0].trim()}${inkLabel}`;
    const toolSelectedId = readCurrentPaletteId(state.editor);
    $("#ws-tool-details").innerHTML = `${esc(toolInfo[state.editor.tool] || state.editor.tool)}${esc(inkLabel)}${toolSelectedId ? `，当前 ${colorChip(editorService.resolveColor(toolSelectedId),toolSelectedId)}` : ""}`;
    for (const picker of paletteColorPickers) picker?.sync();
    $("#ws-history-label").textContent = editorService.getHistory().at(-1)?.label || "";
    $("#ws-undo").disabled = !state.editor.history.canUndo; $("#ws-redo").disabled = !state.editor.history.canRedo;
    gridToolbar.setHistory(state.editor.history.canUndo, state.editor.history.canRedo);
    // 镜像统一收在底栏一个菜单里，两个方向共享同一套 editorService 历史。
    const setActionDisabled = (action, disabled) => {
      const inDock = toolRail.querySelector(`[data-panel="${action}"]`);
      if (inDock) inDock.disabled = disabled;
    };
    ["mirror-horizontal", "mirror-vertical"].forEach((action) => setActionDisabled(action, !hasPattern));
    // 不满足前置条件的工具直接禁用，避免出现“按钮能点、画布却毫无反应”的假功能。
    for (const tool of ["select", "bead", "text", "brush", "eraser", "fill", "line", "rect", "ellipse", "heart", "diamond", "star", "region", "wand", "same", "connected", "eyedropper", "pan"]) {
      gridToolbar.setToolDisabled(tool, !hasPattern);
    }
    pathShapeButton.disabled = !hasPattern;
    // 尺寸控件的可用性**不在这里**决定 —— 见 syncSizeUi()。
    // 拆成两处会漏：权威变更走 libms:source-dimensions → syncSizeUi()，那条路径不经过 paint()。
    $("#ws-source-pick-mode").disabled = !hasSource;
    syncReferenceUi(state);
    // 当前色变了也要重建色格墙的 active 态。用 `in` 而不是取值判断 ——
    // 清空（写 null）同样需要重绘，否则选中态会残留在旧色格上。
    if (patch.palette || (patch.editor && ("currentPaletteId" in patch.editor || "selectedPaletteId" in patch.editor || "paletteCategory" in patch.editor)) || patch.stats || patch.ui?.activePanel === "edit") renderPicker();
    // 文字面板：字体/颜色/加粗倾斜/字号/旋转/落豆数都要每次状态变化回灌一次。
    // 面板内部用「结构签名」自己判断该不该重建 DOM，所以这里无条件调用是安全的。
    renderTextPanel(state);
    renderQrPanel(state);
    // 素材面板的显隐跟着工具走：有图层就常显（方便继续编辑），没图层只在对应工具下出现。
    syncObjectPanelVisibility(state);
    // 有二维码图层就把编码器拉起来。导出合成是**同步**的，等不到加载完成 ——
    // 等到导出时才发现没组件，导出的图里会静默地少一个码（看起来只是"二维码没出来"）。
    // 失败后不再自动重试：同源脚本加载失败通常不会自愈，每次 paint 都重插一个
    // <script> 只会白白堆积；用户点「添加二维码」时会重置这个标记再试一次。
    if ((state.editor.qrLayers || []).length && !qrEncoderReady() && !qrEncoderLoadFailed) {
      qrEncoderLoadFailed = true;
      void loadQrEncoder().then(() => { qrEncoderLoadFailed = false; renderer.requestDraw(); }, () => {});
    }
    // 打开状态由按钮直接控制；普通 canvas/state repaint 不应意外把导出中心关掉。
    if (state.ui.exportDrawerOpen) drawer.classList.add("open");
    if (document.activeElement !== $("#ws-export-title")) $("#ws-export-title").value = mirroredTitle(state.project.name,['pattern','print'].includes(drawer.dataset.outputCurrent)?$('#ws-export-mirror').value:'none');
    // ── Stage C0 §16：分板摘要「关着不算、开着也只算一次」 ────────────────
    // 改之前这里是 `if (hasPattern) { … }` —— 只要出过图就**每次 paint** 无条件跑，
    // 而 `exportV2.estimate()` 与 `exportV2.split()` 内部都会调
    // export-v2-service.js 的 `grid()`：
    //   getGrid().map(row => row.map(cell => cell ? {...cell, rgb:[...cell.rgb]} : null))
    // 也就是**整幅深拷贝**（500×500 = 25 万格，页内实测一次 ~15ms）。
    // paint() 在一次提交里会被叫醒多次（store 订阅 + 若干次 setState），抽屉
    // 还多半是关着的 —— 于是「没人看的抽屉摘要」成了 §12 `eventDispatch` 里
    // 按格数计费的一项。这与「材料」面板的 exportV2.split() 是同一笔钱。
    // 现在：抽屉关着 → 一个字段都不算（打开抽屉会 setState，paint 自然会重来）；
    // 开着 → 只在图纸真的变了时重算。
    if (hasPattern && state.ui.exportDrawerOpen) {
      const estimate = exportV2.estimate($("#ws-export-quality").value,{showCoordinates:$("#ws-export-coords").checked,majorGridInterval});
      $("#ws-export-pixels").textContent = `预计 ${estimate.width} × ${estimate.height}px`;
      const splitSignature = `${gridRevision}|${state.canvas.width}x${state.canvas.height}`;
      if (splitSignature !== boardSplitSignature) {
        boardSplitSignature = splitSignature;
        boardSplitCache = exportV2.split();
      }
      const split = boardSplitCache;
      $("#ws-board-summary").textContent = split.needsSplit ? `${state.canvas.width}×${state.canvas.height}，${split.columns}列 × ${split.rows}行，共${split.total}块` : "当前作品无需分板";
      $("#ws-boards-choice").disabled = !split.needsSplit;
    } else if (!hasPattern) {
      $("#ws-export-pixels").textContent = "";
      $("#ws-board-summary").textContent = "请先创建图纸";
      $("#ws-boards-choice").disabled = true;
    }
    drawer.querySelectorAll("[data-ws-export]").forEach((button) => { button.disabled = !exports.isAvailable(button.dataset.wsExport); });
    if (patch.view || patch.editor || patch.stats || patch.status || patch.source || patch.reference) renderer.requestDraw();
    // 库存面板只在图纸/项目状态变化时重建；库存自身的变更由它自己订阅，避免每次鼠标移动都重排表格
    if (patch.status || patch.stats) inventoryPanel?.render();
    $("#ws-canvas-hint").textContent = canvasHint(state.view);
  };
  const affectedCount = (code) => {
    const selection = get().editor.selection;
    if (!selection) return editorService.getColorUsage(code);
    let count = 0; bridge.getResult().grid.forEach((row, y) => row.forEach((color, x) => {
      if (color?.code === code && selectionContains(selection, x, y)) count++;
    })); return count;
  };
  const mergeSelection=()=>[...$("#ws-merge-sources").selectedOptions].map((option)=>option.value);
  const updateMergeImpact=()=>{
    const sources=mergeSelection(),target=$("#ws-merge-target").value;
    const total=sources.reduce((sum,id)=>sum+editorService.getColorUsage(id),0);
    const targetColor=editorService.resolveColor(target);
    $("#ws-merge-impact").innerHTML=sources.length&&targetColor?`${sources.length} 种来源色 → ${colorChip(targetColor)}，共影响 ${total} 颗` : "请选择来源色和目标色。";
    $("#ws-merge-confirm").disabled=!sources.length||!targetColor||!total;
  };
  $("#ws-color-manual-merge").addEventListener("click",()=>{const panel=$("#ws-manual-merge-panel");panel.hidden=!panel.hidden;if(!panel.hidden)updateMergeImpact();});
  $("#ws-merge-sources").addEventListener("change",updateMergeImpact);$("#ws-merge-target").addEventListener("change",updateMergeImpact);
  $("#ws-merge-source-colors").addEventListener("change",event=>{
    const checkbox=event.target.closest("[data-ws-merge-source]");if(!checkbox)return;
    const option=[...$("#ws-merge-sources").options].find(item=>item.value===checkbox.dataset.wsMergeSource);
    if(option)option.selected=checkbox.checked;
    $("#ws-merge-sources").dispatchEvent(new Event("change",{bubbles:true}));
  });
  $("#ws-merge-confirm").addEventListener("click",()=>{
    const sources=mergeSelection(),target=$("#ws-merge-target").value,total=sources.reduce((sum,id)=>sum+editorService.getColorUsage(id),0),targetColor=editorService.resolveColor(target);
    if(!sources.length||!targetColor||!total)return;
    askConfirmation(`将 ${sources.length} 种颜色共 ${total} 颗合并为 ${targetColor.code}？`).then((accepted)=>{if(accepted)editorService.mergePaletteColors(sources,target);});
  });
  $("#ws-color-auto-optimize").addEventListener("click",()=>{
    const {changes,conflicts}=repairQueue.highPlan;if(!changes.length){$("#ws-merge-impact").textContent="当前没有可自动处理的高置信问题。";return;}
    askConfirmation(`自动优化将保守处理 ${changes.length} 颗拼豆${conflicts.length?`，并跳过 ${conflicts.length} 个冲突位置`:""}。继续吗？`).then((accepted)=>{if(!accepted)return;editorService.applyRepairChanges(changes.map((change)=>({sourcePaletteId:change.sourcePaletteId,targetPaletteId:change.targetPaletteId,cells:[{x:change.x,y:change.y}]})),"自动优化");});
  });
  $("#ws-color-cleanup").addEventListener("click",()=>{$("#ws-diagnostic-category").value="all";store.setState({ui:{activePanel:"check"}});paint(get(),{editor:{selectedPaletteId:get().editor.selectedPaletteId}});});
  // ===================== Stage B1 §12–§16：横向用色统计 / 颜色巡检 =====================
  // 数据源是 palette-usage 的**实时**索引（editorService.getPaletteUsageCounts()），
  // 每次 libms:grid-edited 失效重算 —— 手动改色后数字不会骗人（旧竖列面板的毛病）。
  // 排序默认「数量↓」（先看用量最大的，这才是核对材料时要看的）。
  let usageSort = USAGE_SORT_DEFAULT;
  let usageSelected = null;
  let usageScrolledPaletteId = null;
  let usageRenderedRevision = -1;
  function clearColorHighlight() {
    store.setState({ editor: buildHighlightOnlyPatch(null, { enabled: false }) });
    renderUsageStrip();
  }
  function usageEntries() {
    const entries = buildUsageEntries(editorService.getPaletteUsageCounts(), paletteColors(), {
      sort: usageSort,
      // 换品牌后仍显示工程中实际使用的原色，复用用量索引；不按 RGB 猜色号。
      resolve: (paletteId) => editorService.getUsedPaletteColor(paletteId),
    });
    return filterAndSortUsage(entries.map(entry=>({...entry,rgb:editorService.getUsedPaletteColor(entry.paletteId)?.rgb})),{query:$("#ws-usage-search")?.value||"",hue:usageSort==="hue"});
  }
  function renderUsageActions() {
    const color = usageSelected ? editorService.getUsedPaletteColor(usageSelected) : null;
    $("#ws-usage-actions").hidden = !color;
    if (!color) { $("#ws-usage-similar-list").hidden = true; $("#ws-usage-similar-list").innerHTML = ""; return; }
    const count = editorService.getColorUsage(usageSelected);
    $("#ws-usage-current").innerHTML = `${colorChip(color)}<span class="ws-usage-count">，${count.toLocaleString("zh-CN", { useGrouping: false })} 颗</span>`;
  }
  function renderUsageStrip() {
    const entries = usageEntries();
    $("#ws-usage-summary").textContent = formatUsageSummary(entries);
    $("#ws-usage-strip").innerHTML = entries.map((entry) => `<button type="button" role="listitem" data-ws-usage="${esc(entry.paletteId)}" class="ws-usage-card${usageSelected === entry.paletteId ? " active" : ""}" title="${esc(entry.code)}，${entry.count} 颗"><span class="ws-swatch" data-ws-color-pick="${esc(entry.paletteId)}" style="background:${esc(entry.hex)};color:${swatchInk(entry)}">${esc(entry.code)}</span><em>${entry.count.toLocaleString("zh-CN", { useGrouping: false })}</em></button>`).join("") || '<p class="ws-note">生成图纸后按色号显示用量。</p>';
    $("#ws-summary-usage").innerHTML = entries.map(entry=>`<button type="button" role="listitem" class="ws-color-row${usageSelected===entry.paletteId?' active':''}" data-ws-usage="${esc(entry.paletteId)}"><span class="ws-swatch" style="background:${esc(entry.hex)}"></span><strong>${esc(entry.code)}</strong><small>${entry.count.toLocaleString('zh-CN',{useGrouping:false})} 颗</small></button>`).join('') || '<p class="ws-note">创建图纸后显示实际用色。</p>';
    $("#ws-summary-search").value = $("#ws-usage-search")?.value || '';
    $("#ws-summary-sort").value = usageSort;
    // 选中的颜色若已不在图上（被替换掉了），收起操作条，别留悬空操作。
    if (usageSelected && !editorService.getColorUsage(usageSelected)) usageSelected = null;
    renderUsageActions();
    if (usageSelected !== usageScrolledPaletteId) {
      usageScrolledPaletteId = usageSelected;
      requestAnimationFrame(() => {
        const strip = $("#ws-usage-strip");
        const card = [...strip.querySelectorAll("[data-ws-usage]")].find(item => item.dataset.wsUsage === usageSelected);
        if (!card) return;
        centerUsageCard(strip, card, matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");
      });
    }
  }
  function renderUsageIfStale() {
    // Brush colour is not an instruction to isolate/scroll to that usage card.
    const selected = usageFocusPaletteId(get().editor, cell => {
      const color = editorService.getCell(cell.x, cell.y);
      return color ? { paletteId: paletteIdOf(color) } : null;
    });
    if (usageSelected !== selected || (selected && usageScrolledPaletteId !== selected)) {
      usageSelected = selected;
      renderUsageStrip();
    }
    if (usageRenderedRevision === gridRevision) return;
    usageRenderedRevision = gridRevision;
    renderUsageStrip();
  }
  // ── Stage C0 §2：右栏「材料」面板的「本作品用豆」一节 ──────────────────
  // 与「色彩」里的横向用色条同源（实时用量索引），但口径是**备料**：
  // 总颗数 + 逐色号颗数 + 底板数量与实物厘米数。
  // 这里不复用 usageEntries()，因为那个函数跟着用户在色彩面板选的排序走；
  // 备料清单必须恒定按数量降序，否则用户换个排序，材料数字的顺序就跟着乱。
  // 只在 gridRevision 或图纸物理尺寸变化时重建 —— paint 会被悬停/选区高频触发。
  let materialSignature = "";
  function renderMaterial(state) {
    const totalNode = $("#ws-material-total"), listNode = $("#ws-material-list"), boardNode = $("#ws-material-boards");
    if (!totalNode || !listNode || !boardNode) return;
    // ── Stage C0 §16：材料面板不是当前 Tab 时，一个字都不算 ────────────────
    // 不是「省一次 DOM 写入」那种小气：下面那句 exportV2.split() 的代价按**格数**走
    // （export-v2-service.js 的 `grid()` 是整幅深拷贝，500×500 页内实测 ~15ms，
    // 再叠加分板扫描），而 paint() 挂在 libms:project-result 的**同步监听者**里
    // —— 这笔钱直接记进 §12 的 eventDispatch / commitTotal。
    // 用户没在看「材料」，就不该替他付这笔钱。
    // 注意这里**不能**顺手写 materialSignature：写了就等于把「没算过」记成
    // 「算过了」，切回该 Tab 时会看到空面板。切 Tab 会 setState → paint 重来，
    // 那时才真正计算（见 tests/material-tab-semantics.test.mjs）。
    if (state.ui.activePanel !== "material") return;
    const signature = `${gridRevision}|${state.canvas.width}x${state.canvas.height}|${state.canvas.beadSize}`;
    if (signature === materialSignature) return;
    materialSignature = signature;
    const entries = buildUsageEntries(editorService.getPaletteUsageCounts(), paletteColors(), {
      sort: "count-desc",
      resolve: (paletteId) => editorService.resolveColor(paletteId),
    });
    if (!entries.length) {
      totalNode.textContent = "尚未生成图纸";
      listNode.innerHTML = "";
      boardNode.textContent = "—";
      return;
    }
    const beads = entries.reduce((sum, entry) => sum + entry.count, 0);
    const format = (value) => value.toLocaleString("zh-CN", { useGrouping: false });
    totalNode.textContent = `${entries.length} 色，共 ${format(beads)} 颗`;
    listNode.innerHTML = entries.map((entry) => `<div class="ws-material-row">${colorChip(entry)}<em>${format(entry.count)}</em></div>`).join("");
    const split = exportV2.split();
    const widthCm = (state.canvas.width * state.canvas.beadSize / 10).toFixed(1);
    const heightCm = (state.canvas.height * state.canvas.beadSize / 10).toFixed(1);
    const size = `${state.canvas.width}×${state.canvas.height} 豆，${widthCm}×${heightCm} cm`;
    boardNode.textContent = split.needsSplit
      ? `${size}，需 ${split.columns}×${split.rows} = ${split.total} 块底板`
      : `${size}，单块底板`;
  }
  // §21：共享色号清单（datalist）。按色板签名缓存 —— 换品牌/换色数才重建。
  // 选项文案带上系列，这样盼盼的纯数字色号也能看出属于哪个中文系列。
  let datalistSignature = "";
  function renderPaletteDatalist() {
    const palette = paletteColors();
    const signature = `${palette.length}|${palette[0]?.code || ""}|${palette.at(-1)?.code || ""}`;
    if (signature === datalistSignature) return;
    datalistSignature = signature;
    $("#ws-palette-datalist").innerHTML = palette.map((color) => {
      const group = typeof color.group === "string" ? color.group : "";
      return `<option value="${esc(color.code)}">${esc(color.code)}${group ? `，${esc(group)}` : ""}</option>`;
    }).join("");
  }
  // §13：点统计卡 = 设 currentPaletteId + 复用既有「同色高亮」（渲染层 alpha 淡化其余色，canvas-renderer.js）。
  attachUsageWheel($("#ws-usage-strip"));
  const handleUsageClick = (event) => {
    const card = event.target.closest("[data-ws-usage]");
    if (!card) return;
    if (get().editor.highlightedPaletteId === card.dataset.wsUsage) { clearColorHighlight(); return; }
    usageSelected = card.dataset.wsUsage;
    usageScrolledPaletteId = null;
    activatePalette(usageSelected, buildHighlightOnlyPatch(usageSelected, { enabled: true }));
    const result=bridge.getResult(),matches=[];
    result?.grid?.forEach((row,y)=>row.forEach((color,x)=>{if(paletteIdOf(color)===usageSelected)matches.push({x,y});}));
    if(matches.length>0&&matches.length<30){
      const xs=matches.map(p=>p.x),ys=matches.map(p=>p.y),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
      viewport.setZoom(Math.min(3,(well.clientWidth-80)/((right-left+3)*BASE_CELL),(well.clientHeight-80)/((bottom-top+3)*BASE_CELL)));
      viewport.focusCell(Math.floor((left+right)/2),Math.floor((top+bottom)/2),{center:true});
    }
    $("#ws-usage-similar-list").hidden = true;
    $("#ws-same-color-highlight").checked = true;
    renderUsageStrip();
  };
  $("#ws-usage-strip").addEventListener("click", handleUsageClick);
  $("#ws-summary-usage").addEventListener("click", handleUsageClick);
  // 底栏原有的「只看此色 / 取消高亮 / 画布选色 / 全局替换 / 相近颜色」五个按钮已移除：
  // 它们与右栏「选择颜色」区块里的同色高亮、相近颜色、全局换色完全重复，
  // 而重复的代价是底栏被撑满、色块条被挤窄。功能一个都没删，入口收敛到右栏一处。
  $(".ws-usage-sort")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-ws-usage-sort]");
    if (!button) return;
    usageSort = button.dataset.wsUsageSort;
    wrap.querySelectorAll("[data-ws-usage-sort]").forEach((item) => item.classList.toggle("active", item === button));
    renderUsageStrip();
  });
  $("#ws-usage-strip").insertAdjacentHTML("beforebegin",'<input type="search" id="ws-usage-search" placeholder="筛选当前使用色号" aria-label="筛选当前使用色号">');
  $("#ws-usage-search").addEventListener("input",renderUsageStrip);
  $("#ws-summary-search").addEventListener('input',event=>{$("#ws-usage-search").value=event.target.value;renderUsageStrip();});
  $("#ws-summary-sort").addEventListener('change',event=>{usageSort=event.target.value;wrap.querySelectorAll('[data-ws-usage-sort]').forEach(button=>button.classList.toggle('active',button.dataset.wsUsageSort===usageSort));renderUsageStrip();});
  // 底栏的「只看此色 / 全局替换 / 相近颜色」三个入口已移除，它们对应的
  // #ws-usage-only / #ws-usage-replace / #ws-usage-similar 按钮和监听一并删除。
  // 能力仍在：右栏「选择颜色」区块的 #ws-same-color-highlight（同色高亮）、
  // #ws-similar-colors（相近颜色）、#ws-replace-from/to/confirm（全局换色）是同一套服务。
  $("#ws-replace-from").addEventListener("input", (event) => { $("#ws-replace-impact").textContent = `影响 ${affectedCount(event.target.value.trim().toUpperCase()).toLocaleString("zh-CN", { useGrouping: false })} 颗`; });
  $("#ws-replace-confirm").addEventListener("click", () => {
    const from = $("#ws-replace-from").value.trim().toUpperCase(), to = $("#ws-replace-to").value.trim().toUpperCase();
    const count = affectedCount(from);
    if (!count || !editorService.resolveColor(to)) { $("#ws-replace-impact").textContent = "请填写作品中存在的来源色号和当前色卡中的目标色号。"; return; }
    editorService.replaceColor(from, to, get().editor.selection);
  });
  $("#ws-same-color-highlight").addEventListener("change", (event) => {
    store.setState({ editor: buildHighlightOnlyPatch(currentPaletteId(), { enabled: event.target.checked }) });
  });
  const inspectPalette = (paletteId, selectedCell = get().editor.selectedCell) => {
    const color = editorService.resolveColor(paletteId);
    if (!color) return;
    store.setState({ editor: { ...buildActivateColorPatch(paletteIdOf(color), paletteColors()), selectedCell }, ui: { activePanel: "edit" } });
  };
  const activateInspectionCurrent = () => {
    const issue = currentInspectionIssue(inspectionState);
    if (!inspectionState.active || !issue) return;
    const cell = issue.cells[inspectionState.cellIndex] || issue.cells[0] || null;
    // 巡检只定位问题，不覆盖用户的修复画笔色，也不离开检查面板。
    store.setState({ editor: { ...buildHighlightOnlyPatch(issue.paletteId), selectedCell: cell } });
    if (cell) viewport.focusCell(cell.x, cell.y, { preserveZoom: true, margin: .15 });
  };
  const updateInspection = (next) => {
    repairPreview = null;
    inspectionState = next;
    activateInspectionCurrent();
    paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } });
  };
  $("#ws-selection-palette-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-ws-inspect-palette]");
    if (button) inspectPalette(button.dataset.wsInspectPalette);
  });
  $("#ws-similar-colors").addEventListener("click", (event) => {
    const button = event.target.closest("[data-ws-similar-target]");
    if (!button) return;
    $("#ws-current-color-target").value = button.dataset.wsSimilarTarget;
    $("#ws-current-color-target").dispatchEvent(new Event("change",{bubbles:true}));
  });
  const generatedRampIds=(baseId,size=get().editor.rampSize||5)=>{const data=rampCache();return buildRamp(data.palette,baseId,{size,cache:data.cache,preferences:bridge.getCreativeWorkspace?.().rampPreferences}).map(color=>color.paletteId);};
  $("#ws-color-ramp").addEventListener("click",event=>{
    const button=event.target.closest("[data-ws-ramp-color]");if(!button)return;
    const editor=get().editor,baseId=editor.rampBasePaletteId||editor.selectedPaletteId;
    if(!editor.rampBasePaletteId&&baseId)store.setState({editor:{rampBasePaletteId:baseId,rampPaletteIds:generatedRampIds(baseId)}});
    activeRampIndex=Number(button.dataset.wsRampIndex);
    inspectPalette(button.dataset.wsRampColor);
  });
  $("#ws-ramp-regenerate").addEventListener("click",()=>{
    const baseId=get().editor.selectedPaletteId;if(!baseId)return;activeRampIndex=-1;
    store.setState({editor:{rampBasePaletteId:baseId,rampPaletteIds:generatedRampIds(baseId)}});
  });
  $("#ws-ramp-size").addEventListener("change",event=>{
    const size=Number(event.target.value),baseId=get().editor.rampBasePaletteId||get().editor.selectedPaletteId;
    activeRampIndex=-1;store.setState({editor:{rampSize:size,rampBasePaletteId:baseId,rampPaletteIds:baseId?generatedRampIds(baseId,size):[]}});
  });
  $("#ws-ink-mode").addEventListener("change",event=>store.setState({editor:{inkMode:event.target.value}}));
  $("#ws-ramp-level-target").addEventListener("change",event=>{
    const state=get(),ids=[...(state.editor.rampPaletteIds?.length?state.editor.rampPaletteIds:generatedRampIds(state.editor.rampBasePaletteId||state.editor.selectedPaletteId))];
    if(activeRampIndex<0||!ids[activeRampIndex]||!event.target.value)return;
    ids[activeRampIndex]=event.target.value;
    const metrics=createPaletteMetricCache(editorService.getPaletteColors());
    const ordered=[...new Set(ids)].sort((a,b)=>(metrics.get(a)?.lightness||0)-(metrics.get(b)?.lightness||0));
    store.setState({editor:{rampPaletteIds:ordered}});
  });
  $("#ws-ramp-remove-level").addEventListener("click",()=>{
    const state=get(),base=state.editor.rampBasePaletteId||state.editor.selectedPaletteId,ids=[...(state.editor.rampPaletteIds?.length?state.editor.rampPaletteIds:generatedRampIds(base))];
    if(activeRampIndex<0||ids[activeRampIndex]===base||ids.length<=1)return;
    ids.splice(activeRampIndex,1);activeRampIndex=Math.min(activeRampIndex,ids.length-1);store.setState({editor:{rampPaletteIds:ids}});
  });
  $("#ws-rare-threshold").addEventListener("change", () => {
    paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } });
    activateInspectionCurrent();
  });
  $("#ws-rare-colors").addEventListener("click", (event) => {
    const button = event.target.closest("[data-ws-rare-palette]");
    if (!button) return;
    $("#ws-diagnostic-category").value = "rare-color";
    paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } });
    const index = inspectionState.issues.findIndex((issue) => issue.paletteId === button.dataset.wsRarePalette);
    updateInspection(startInspection(inspectionState, index));
  });
  $("#ws-diagnostic-counts").addEventListener("click", (event) => {
    const button = event.target.closest("[data-ws-diagnostic-category]");
    if (!button) return;
    $("#ws-diagnostic-category").value = button.dataset.wsDiagnosticCategory;
    paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } });
  });
  $("#ws-diagnostic-category").addEventListener("change", () => paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } }));
  $("#ws-diagnostic-severity").addEventListener("change", () => paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } }));
  $("#ws-tiny-threshold").addEventListener("change", () => paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } }));
  $("#ws-diagnostic-overlay").addEventListener("change", (event) => { diagnosticOverlayVisible = event.target.checked; renderer.requestDraw(); });
  $("#ws-inspection-toggle").addEventListener("click", () => updateInspection(inspectionState.active ? stopInspection(inspectionState) : startInspection(inspectionState)));
  $("#ws-inspection-prev").addEventListener("click", () => updateInspection(previousInspectionIssue(inspectionState)));
  $("#ws-inspection-next").addEventListener("click", () => updateInspection(nextInspectionIssue(inspectionState)));
  $("#ws-inspection-cell-prev").addEventListener("click", () => updateInspection(previousInspectionCell(inspectionState)));
  $("#ws-inspection-cell-next").addEventListener("click", () => updateInspection(nextInspectionCell(inspectionState)));
  const currentRepairSuggestion = () => {
    const issue = currentInspectionIssue(inspectionState);
    return issue ? repairSuggestions.find((suggestion) => suggestion.issueKey === stableIssueKey(issue)) || null : null;
  };
  const selectedRepairSuggestion = () => {
    const suggestion = currentRepairSuggestion();
    const selectedTarget = $("#ws-repair-target").value;
    if (!suggestion || !selectedTarget) return suggestion;
    const target = editorService.resolveColor(selectedTarget);
    return target ? { ...suggestion, targetPaletteId: paletteIdOf(target), reason:"manual-choice", reasonText:`人工选择 ${target.code}` } : suggestion;
  };
  $("#ws-repair-preview").addEventListener("click", () => {
    repairPreview = createRepairPreview(selectedRepairSuggestion());
    renderer.requestDraw();
    paint(get(), { editor:{ selectedPaletteId:get().editor.selectedPaletteId } });
  });
  $("#ws-repair-cancel-preview").addEventListener("click", () => {
    repairPreview = null;
    renderer.requestDraw();
    paint(get(), { editor:{ selectedPaletteId:get().editor.selectedPaletteId } });
  });
  $("#ws-repair-apply").addEventListener("click", () => {
    const suggestion = selectedRepairSuggestion();
    if (!suggestion) return;
    const target = editorService.resolveColor(suggestion.targetPaletteId);
    askConfirmation(`仅修复当前问题的 ${suggestion.cells.length} 颗拼豆，替换为 ${target?.code || suggestion.targetPaletteId}？`).then((accepted) => {
      if (accepted) editorService.applyRepairChanges([suggestion], "采用单项修复建议");
    });
  });
  $("#ws-repair-ignore").addEventListener("click", () => {
    const issue = currentInspectionIssue(inspectionState);
    if (!issue) return;
    ignoredIssueKeys.add(stableIssueKey(issue));
    repairPreview = null;
    paint(get(), { editor:{ selectedPaletteId:get().editor.selectedPaletteId } });
    activateInspectionCurrent();
  });
  const startRepairReview = (highOnly = false) => {
    const eligible = new Set(repairSuggestions.filter((suggestion) => !highOnly || suggestion.confidenceLevel === "high").map((suggestion) => suggestion.issueKey));
    const index = inspectionState.issues.findIndex((issue) => eligible.has(stableIssueKey(issue)));
    if (index >= 0) updateInspection(startInspection(inspectionState, index));
  };
  $("#ws-repair-review-high").addEventListener("click", () => startRepairReview(true));
  $("#ws-repair-review-all").addEventListener("click", () => startRepairReview(false));
  $("#ws-repair-apply-high").addEventListener("click", () => {
    const { changes, conflicts } = repairQueue.highPlan;
    if (!changes.length) return;
    const issueCount = new Set(changes.map((change) => change.suggestionId)).size;
    askConfirmation(`将修复 ${issueCount} 个高置信问题，共 ${changes.length} 颗拼豆${conflicts.length ? `；${conflicts.length} 个冲突位置会跳过` : ""}。确认修复吗？`).then((accepted) => {
      if (!accepted) return;
      const repairs = changes.map((change) => ({ sourcePaletteId:change.sourcePaletteId, targetPaletteId:change.targetPaletteId, cells:[{x:change.x,y:change.y}] }));
      editorService.applyRepairChanges(repairs, "批量采用高置信修复建议");
    });
  });
  $("#ws-repair-target").addEventListener("change", () => {
    if (repairPreview) repairPreview = createRepairPreview(selectedRepairSuggestion());
    $("#ws-repair-apply").textContent = $("#ws-repair-target").value ? "采用选择颜色" : "采用建议";
    renderer.requestDraw();
  });
  const saveEffectButton=document.createElement('button');
  saveEffectButton.type='button';saveEffectButton.textContent='保存换色效果';
  const outlineEffectButton=document.createElement('button');
  outlineEffectButton.type='button';outlineEffectButton.textContent='保存描边效果';
  const outlineWidth=document.createElement('input');outlineWidth.type='number';outlineWidth.min='1';outlineWidth.max='16';outlineWidth.value='1';outlineWidth.style.width='48px';outlineWidth.setAttribute('aria-label','描边宽度');
  const outlinePosition=document.createElement('select');outlinePosition.setAttribute('aria-label','描边位置');
  for(const [value,label] of [['outside','外侧'],['inside','内侧'],['center','居中']])outlinePosition.add(new Option(label,value));
  saveEffectButton.after(outlineEffectButton,outlineWidth,outlinePosition);
  outlineEffectButton.addEventListener('click',()=>{
    const color=editorService.resolveColor($('#ws-current-color-target').value);
    const cell=get().editor.selectedCell;
    const selection=get().editor.selection||(cell?rectangularSelection(cell.x,cell.y,cell.x,cell.y,bridge.getResult().width,bridge.getResult().height):null);
    if(!selection||!color)return;
    const data=bridge.getCreativeWorkspace();
    bridge.setCreativeWorkspace({...data,effects:[...data.effects,{id:crypto.randomUUID(),name:'局部描边 '+(data.effects.length+1),type:'outline',selection:structuredClone(selection),paletteId:paletteIdOf(color),enabled:true,width:Number(outlineWidth.value)||1,position:outlinePosition.value}]});
    renderer.requestDraw();
  });

  $('#ws-selection-color-replace').after(saveEffectButton,outlineEffectButton,outlineWidth,outlinePosition);
  saveEffectButton.addEventListener('click',()=>{
    const color=editorService.resolveColor($('#ws-current-color-target').value);
    const cell=get().editor.selectedCell;
    const selection=get().editor.selection||(cell?rectangularSelection(cell.x,cell.y,cell.x,cell.y,bridge.getResult().width,bridge.getResult().height):null);
    if(!selection||!color)return;
    const data=bridge.getCreativeWorkspace();
    bridge.setCreativeWorkspace({...data,effects:[...data.effects,{id:crypto.randomUUID(),name:'局部换色 '+(data.effects.length+1),type:'recolor',selection:structuredClone(selection),paletteId:paletteIdOf(color),enabled:true}]});
    localRecolorScope=null;localRecolorToggle.checked=false;renderer.requestDraw();
  });
  localRecolorToggle.addEventListener("change", () => {
    if (localRecolorToggle.checked) {
      localRecolorScope = localRecolorContext();
      localRecolorColor = editorService.resolveColor($("#ws-current-color-target").value);
      if (get().view.mode === "blocks") store.setState({ view: { mode: "pattern" } });
    } else localRecolorScope = null;
    renderer.requestDraw();
  });
  $("#ws-current-color-target").addEventListener("input", (event) => {
    if (!localRecolorScope) return;
    localRecolorColor = editorService.resolveColor(event.target.value);
    renderer.requestDraw();
  });
  $("#ws-current-color-target").addEventListener("change", () => {
    paint(get(), { editor: { selectedPaletteId: get().editor.selectedPaletteId } });
    if (localRecolorScope) renderer.requestDraw();
  });
  $("#ws-selection-color-replace").addEventListener("click", () => {
    const to = $("#ws-current-color-target").value, cell=get().editor.selectedCell;
    const selection = structuredClone(get().editor.selection || (cell?rectangularSelection(cell.x,cell.y,cell.x,cell.y,bridge.getResult().width,bridge.getResult().height):null));
    const after = editorService.resolveColor(to);
    const usage = selection ? editorService.getSelectionPaletteUsage(selection) : new Map();
    const count = [...usage.values()].reduce((sum, count) => sum + count, 0);
    if (!selection || !after || !count || count === (usage.get(paletteIdOf(after)) || 0)) return;
    if (!editorService.recolorSelection(selection, to)) return;
    store.setState({ editor: buildActivateColorPatch(paletteIdOf(after), paletteColors(), { highlight: false }) });
  });
  $("#ws-current-color-replace").addEventListener("click", () => {
    const sourceCell = get().editor.selectedCell;
    const from = sourceCell ? paletteIdOf(editorService.getCell(sourceCell.x,sourceCell.y)) : currentPaletteId();
    const to = $("#ws-current-color-target").value;
    const after = editorService.resolveColor(to);
    const count = editorService.getColorUsage(from);
    if (!from || !after || !count) return;
    if (!editorService.replaceColor(from, to)) return;
    store.setState({ editor: buildActivateColorPatch(paletteIdOf(after), paletteColors()) });
  });
  // 搜索 / 换系列都要把「显示其余 N 色」的展开状态收回，否则换到别的系列会莫名全展开。
  $("#ws-color-search").addEventListener("input", () => { pickerExpanded = false; renderPicker(); });
  $("#ws-color-search").insertAdjacentHTML("beforebegin",'<button type="button" class="ws-button ws-wide" id="ws-available-open" title="管理可用颜色，只用我有的颜色">管理可用颜色</button><p id="ws-available-count" class="ws-note"></p>');
  const availableDialog=document.createElement("dialog");availableDialog.className="ws-available-dialog ws-help-dialog";
  availableDialog.innerHTML='<div class="ws-help-head"><strong>管理可用颜色</strong><button type="button" data-available-close aria-label="关闭">×</button></div><p class="ws-note">仅约束下一次图片生成。不会修改当前作品，也不会替换真实色卡。</p><input type="search" id="ws-available-search" placeholder="搜索色号" aria-label="搜索可用色号"><div class="ws-selection-actions"><button type="button" data-available-all>全部可用</button><button type="button" data-available-none>清空</button></div><p id="ws-available-summary" role="status"></p><div class="ws-available-grid"></div><div class="ws-selection-actions"><button type="button" data-available-close>取消</button><button type="button" id="ws-available-apply">保存可用颜色</button></div>';
  wrap.append(availableDialog);let availableDraft=new Set();
  const updateAvailableCount=()=>{const all=paletteColors(),ids=bridge.getAvailablePaletteIds?.();$("#ws-available-count").textContent=`真实色卡 ${all.length} 色，可用 ${ids===null||ids===undefined?all.length:ids.length} 色`;};
  function renderAvailable(){const all=paletteColors(),query=availableDialog.querySelector("input").value.trim().toLowerCase();availableDialog.querySelector(".ws-available-grid").innerHTML=all.filter(color=>!query||String(color.code).toLowerCase().includes(query)).map(color=>`<label><input type="checkbox" data-available-id="${esc(paletteIdOf(color))}"${availableDraft.has(paletteIdOf(color))?" checked":""}>${colorChip(color)}</label>`).join("");$("#ws-available-summary").textContent=`已选 ${availableDraft.size} / ${all.length} 色${availableDraft.size?"":"，请至少选择一种颜色，空集合无法生成"}`;}
  updateAvailableCount();
  $("#ws-available-open").addEventListener("click",()=>{availableDraft=new Set(bridge.getAvailablePaletteIds?.()??paletteColors().map(paletteIdOf));availableDialog.querySelector("input").value="";renderAvailable();availableDialog.showModal();});
  availableDialog.querySelector("input").addEventListener("input",renderAvailable);
  availableDialog.addEventListener("change",event=>{const id=event.target.dataset.availableId;if(!id)return;event.target.checked?availableDraft.add(id):availableDraft.delete(id);$("#ws-available-summary").textContent=`已选 ${availableDraft.size} / ${paletteColors().length} 色${availableDraft.size?"":"，请至少选择一种颜色"}`;});
  availableDialog.addEventListener("click",event=>{if(event.target.closest("[data-available-close]"))availableDialog.close();if(event.target.closest("[data-available-all]")){availableDraft=new Set(paletteColors().map(paletteIdOf));renderAvailable();}if(event.target.closest("[data-available-none]")){availableDraft.clear();renderAvailable();}});
  $("#ws-available-apply").addEventListener("click",()=>{if(!availableDraft.size){$("#ws-available-summary").textContent="请至少选择一种真实颜色后再保存。";return;}bridge.setAvailablePaletteIds?.([...availableDraft]);updateAvailableCount();availableDialog.close();notify("已保存可用颜色，仅在下一次生成时生效。");});
  $("#ws-brand").addEventListener("change",updateAvailableCount);$("#ws-palette-size").addEventListener("change",updateAvailableCount);
  $("#ws-palette-categories").addEventListener("click", (event) => { const button = event.target.closest("[data-ws-category]"); if (button) { pickerExpanded = false; store.setState({ editor: { paletteCategory: button.dataset.wsCategory } }); } });
  const activateColor = (code) => {
    const color = editorService.resolveColor(code); if (!color) return;
    if (applyTextColorTarget(color)) return true;
    // 选色只选色：不能把查看工具切成涂色工具，更不能暗中修改之前选中的豆格。
    store.setState({ editor: { ...buildActivateColorPatch(paletteIdOf(color), paletteColors(), { highlight: false }), recentColors:[color.code,...get().editor.recentColors.filter((item)=>item!==color.code)].slice(0,10) } });
  };
  function pickCurrentColor(id) {
    const color = editorService.resolveColor(id); if (!color) return false;
    if (activateColor(paletteIdOf(color)) === true) return true;
    syncPickedReplacementTarget(color);
    notify(`已取色 ${color.code}`);
    return true;
  }
  attachUniversalColorPick(wrap, { pick: pickCurrentColor });
  // §10：色格墙惰性渲染的「显示其余 N 色」按钮每次重建，所以用事件委托。
  ["#ws-bead-picker","#ws-recent-colors","#ws-color-neighbors"].forEach((selector) => $(selector).addEventListener("click", (event) => {
    if (event.target.closest("#ws-picker-more")) { pickerExpanded = true; renderPicker(); return; }
    const button = event.target.closest("[data-ws-pick]"); if (button) activateColor(button.dataset.wsPick); }));
  $("#ws-erase-selection").addEventListener("click", () => editorService.eraseSelection(get().editor.selection));
  const removeExteriorBackground = async () => {
    if (!get().status.hasPattern) { notify("请先创建或打开图纸。"); return; }
    endDrag(true);
    const result = bridge.getResult();if(result.width*result.height>1_000_000){notify("超大图请选取局部区域后擦除背景。");return;}const background = findExteriorBackground(result.grid || []);
    if (!background) { notify("外围已透明或没有明确的单一底色；未修改图纸。可使用选择工具手动清除。"); return; }
    const previousSelection = get().editor.selection;
    const previousView=structuredClone(get().view),previousDrawerState=get().ui.exportDrawerOpen,previousDrawerOpen=drawer.classList.contains('open');
    drawer.classList.remove('open');
    store.setState({ editor: { selection: background.selection },view:{mode:'pattern'},ui:{exportDrawerOpen:false} });
    renderer.requestDraw();
    let accepted=false;
    try{
      accepted = await askConfirmation(`预览选区为与图纸边缘连通的 ${background.color.code || background.paletteId} 底色，共 ${background.cells.length} 颗。确认后这些格子变为透明空格，材料总数减少 ${background.cells.length} 颗；封闭轮廓内部同色保留。请确认选区没有包含作品本体。此操作可撤销。`);
      if (accepted) editorService.eraseSelection(background.selection);
    }finally{
      store.setState({ editor: { selection: previousSelection },view:previousView,ui:{exportDrawerOpen:previousDrawerState} });
      drawer.classList.toggle('open',previousDrawerOpen);
      renderer.requestDraw();
    }
    if (accepted) { refreshPosterPreview(); notify("外围底色已变为透明空格；可撤销恢复。"); }
  };
  $("#ws-poster-backing-paper").value = "stamp";
  const exteriorButton = document.createElement("button");
  exteriorButton.type = "button"; exteriorButton.id = "ws-poster-remove-exterior";
  exteriorButton.className = "ws-button"; exteriorButton.textContent = "手动清理图纸底色（可撤销）";
  const exteriorHint = document.createElement("small");
  exteriorHint.id = "ws-poster-background-status";
  exteriorHint.textContent = "海报去底色只影响导出；与背景连通的同色主体也可能移除，请核对预览。";
  $("#ws-poster-preview").after(exteriorHint, exteriorButton);
  exteriorButton.addEventListener("click", removeExteriorBackground);
  $("#ws-clear-selection").addEventListener("click", () => store.setState({ editor: { selectedCell: null, ...buildClearPalettePatch(), selection: null, shapePreview: null } }));
  $("#ws-undo").addEventListener("click", undoEditor); $("#ws-redo").addEventListener("click", redoEditor);
  const resizeValue=(name)=>resizeDialog.querySelector(`[name="${name}"]:checked`)?.value;
  const syncResizeSummary=()=>{
    const result=bridge.getResult(),targetWidth=clamp(Math.round(Number($("#ws-resize-width").value)||0),1,1000),targetHeight=clamp(Math.round(Number($("#ws-resize-height").value)||0),1,1000),mode=resizeValue("ws-resize-mode")||"canvas",anchor=resizeValue("ws-resize-anchor")||"center";
    for (const axis of ['width', 'height']) { const slider = $('#ws-resize-' + axis + '-range'); if (slider) slider.value = $('#ws-resize-' + axis).value; }
    if ($('#ws-resize-anchor-select')) $('#ws-resize-anchor-select').value = anchor;
    $("#ws-resize-anchor-wrap").hidden=mode!=="canvas";
    if(mode==="pattern"){ $("#ws-resize-summary").textContent="使用最近邻缩放图案；保留原 paletteId，不重新匹配颜色。";return; }
    const crop=resizeCropInsets(result.width||1,result.height||1,targetWidth,targetHeight,{anchor}),hasCrop=Object.values(crop).some(Boolean);
    $("#ws-resize-summary").textContent=hasCrop?`将裁掉：上 ${crop.top}，下 ${crop.bottom}，左 ${crop.left}，右 ${crop.right}`:"扩大区域将填充真正空豆（null），现有色号保持不变。";
  };
  const syncResizeInputs = () => { const result=bridge.getResult(),width=result.width||104,height=result.height||104,preset=width===height&&[52,78,104].includes(width); $("#ws-resize-width").value=String(width); $("#ws-resize-height").value=String(height); $("#ws-resize-current").textContent=`${width} × ${height}`; $("#ws-resize-kind").textContent=preset?`${width}×${height}`:"自定义"; $("#ws-resize-from").textContent=`当前：${width} × ${height}`; syncResizeSummary(); };
  syncResizeInputs();
  $("#ws-resize-open").addEventListener("click",()=>showInlineSizeSettings(false));
  resizeDialog.querySelectorAll("[data-resize-preset]").forEach((button)=>button.addEventListener("click",()=>{$("#ws-resize-width").value=button.dataset.resizePreset;$("#ws-resize-height").value=button.dataset.resizePreset;syncResizeSummary();}));
  resizeDialog.addEventListener("input",syncResizeSummary);resizeDialog.addEventListener("change",syncResizeSummary);
  $("#ws-resize-apply").addEventListener("click", () => {
    const result=bridge.getResult(), targetWidth=clamp(Math.round(Number($("#ws-resize-width").value)||0),1,1000), targetHeight=clamp(Math.round(Number($("#ws-resize-height").value)||0),1,1000);
    if (!result.grid?.length) return;
    const mode=resizeValue("ws-resize-mode")||"canvas",anchor=resizeValue("ws-resize-anchor")||"center",crop=resizeCropInsets(result.width,result.height,targetWidth,targetHeight,{anchor});
    const cropLine=mode==="canvas"&&Object.values(crop).some(Boolean)?`\n将裁掉：上 ${crop.top} / 下 ${crop.bottom} / 左 ${crop.left} / 右 ${crop.right}`:"";
    const message=`当前 ${result.width}×${result.height}\n目标 ${targetWidth}×${targetHeight}\n方式：${mode==="canvas"?"调整图纸":"缩放图案"}${mode==="canvas"?`\n锚点：${resizeAnchorLabels[resizeAnchors.indexOf(anchor)]}`:""}${cropLine}\n\n确认应用？`;
    if (!window.confirm(message)) return;
    const command=createGridResizeCommand(bridge,{grid:result.grid,width:result.width,height:result.height,targetWidth,targetHeight,mode,anchor});
    if (!editorService.executeCommand(command)) return;
    store.setState({canvas:{width:targetWidth,height:targetHeight},editor:{selection:clampSelectionToBounds(get().editor.selection,targetWidth,targetHeight),selectedCell:null},status:{dirty:true,hasPattern:true}});
    viewport.fitToViewport();syncResizeInputs();hideInlineSizeSettings();
  });

  // 「有没有参考图」和「有没有原图」是两个不同的判定，别混：
  //   hasReference      = 已上传的独立参考图（reference.url）；
  //   hasSourceImage    = 上传照片生成的图纸才有的原图（source.image）—— 按住「对照」看它；
  //   hasReferenceImage = 两者任一 —— 「对照」是否可用的总闸（也是「点击即上传」的闸门）。
  // 三个都不能用 status.hasSource：导入 .pixler/JSON 工程时它同样为 true，但那种情况
  // 既没有参考图也没有原图，正是「对照」该变成上传入口的场景。
  const hasReference = (state = get()) => Boolean(uploadedReferenceUrl(state));
  const hasSourceImage = (state = get()) => Boolean(state.source.image);
  const hasReferenceImage = (state = get()) => hasReference(state) || hasSourceImage(state);
  const referenceInput = $("#ws-ref-file");
  const syncReferenceUi = (state = get()) => {
    const hasRef = hasReference(state);
    const imageLabel = resolveReferenceImage(state.reference, state.source.image).isUnderlay ? "垫图" : "参考图";
    if (refOpacityField?.firstChild?.nodeType === 3) refOpacityField.firstChild.textContent = imageLabel;
    const removeButton = $('#ws-ref-remove');
    if (removeButton) { removeButton.title = `移除${imageLabel}`; removeButton.setAttribute('aria-label', `移除${imageLabel}`); }
    $("#ws-ref-fit").value = state.reference.fit;
    $("#ws-ref-opacity").value = String(state.reference.opacity);
    $("#ws-ref-opacity-value").textContent = `${state.reference.opacity}%`;
    // 已有原图也可直接作为描画参考，不要求再次上传。
    const opacityControl=$("#ws-top-ref-opacity");if(opacityControl)opacityControl.hidden=!hasReferenceImage(state);
    // 调整态浮动工具条：只有「有参考图 + adjusting」时才浮出（完成后自动收起）。
    const adjustBar=$("#ws-ref-adjustbar");if(adjustBar)adjustBar.hidden=!(hasReferenceImage(state)&&Boolean(state.reference.adjusting));
    // 「对照」按钮的三副面孔：
    //   有参考图 → 按住临时只看参考图；只有原图 → 按住临时看原图（原有能力一字未改）；
    //   两样都没有（导入 .pixler/JSON 工程）→ 按钮整体变成上传入口，点击即选照片当参考图。
    const compareButton=$("#ws-compare");
    if(compareButton){
      const uploadEntry=!hasReferenceImage(state);
      compareButton.textContent=uploadEntry?"上传参考图":"对照";
      compareButton.classList.toggle("is-upload-entry",uploadEntry);
      const pointerHint=uploadEntry?"选择照片作为参考图":(hasRef?`按住临时只看${imageLabel}`:"按住临时看原图");
      const hint = hasReferenceImage(state) ? pointerHint + `，按住空格查看${hasRef?imageLabel:"原图"}，右键取色` : pointerHint;
      compareButton.title=hint;compareButton.setAttribute("aria-label",hint);
    }
    $("#ws-ref-visible").checked = state.reference.visible !== false;
    $("#ws-ref-display").value=state.reference.displayMode||"normal";$("#ws-ref-smoothing").value=state.reference.smoothing||"smooth";
    $("#ws-ref-scale").value=String(Math.round((state.reference.scale||1)*100));$("#ws-ref-scale-value").textContent=`${Math.round((state.reference.scale||1)*100)}%`;
    $("#ws-ref-adjust").textContent=state.reference.adjusting?"完成调整":"调整位置";
    ["#ws-ref-clear", "#ws-ref-fit", "#ws-ref-opacity", "#ws-ref-visible","#ws-ref-display","#ws-ref-smoothing","#ws-ref-scale","#ws-ref-adjust","#ws-ref-reset"].forEach((selector) => { $(selector).disabled = !hasReferenceImage(state); });
  };
  const underlayHost = document.createElement('div');
  underlayHost.className = 'ws-underlay-controls';
  underlayHost.style.cssText = 'display:flex;align-items:center;flex:0 0 auto';
  $('#ws-compare').parentElement.append(underlayHost);
  const underlayPanel = mountReferenceUnderlayPanel({
    host: underlayHost,
    getReference: () => get().reference,
    getSourceUrl: () => get().source.image,
    getDocumentKey: () => bridge.getWorkbenchDocumentKey?.(),
    hasCanvas: () => Boolean(bridge.getResult().grid?.length),
    patchReference: reference => store.setState({reference,view:{mode:'pattern'},status:{dirty:true}}),
    subscribe: listener => {
      const unsubscribers = ['referenceState', 'documentState', 'statusState'].map(namespace => window.libmsStore.subscribe(namespace, listener));
      return () => unsubscribers.forEach(unsubscribe => unsubscribe());
    },
  });
  $("#ws-ref-pick").addEventListener("click", () => referenceInput.click());
  let referenceUploadRevision=0;
  referenceInput.addEventListener("change", () => {
    const file = referenceInput.files?.[0];
    referenceInput.value = "";
    if (!file) return;
    const request=++referenceUploadRevision,documentKey=bridge.getWorkbenchDocumentKey?.();
    const reader = new FileReader();
    reader.onload = () => {if(request!==referenceUploadRevision||documentKey!==bridge.getWorkbenchDocumentKey?.())return;store.setState({ reference: { url: String(reader.result || ""),useSource:false,activeImage:"reference",visible:true,fit:"contain",offsetX:0,offsetY:0,scale:1 } });};
    reader.onerror=()=>{if(request===referenceUploadRevision&&documentKey===bridge.getWorkbenchDocumentKey?.())notify("参考图读取失败，请重新选择图片");};
    reader.readAsDataURL(file);
  });
  // 参考图的两个出口都收敛到「对照」附近：底栏「对照」是唯一入口，右栏透明度条上的「×」是出口。
  // 顺手把 displayMode 复位成 normal —— 否则在「只看参考图」状态下删掉参考图会卡在空画布。
  const clearReference = () => {
    underlayPanel.cancel();
    referenceUploadRevision++;
    const reference = get().reference;
    store.setState({reference: reference.activeImage === 'underlay' && reference.underlayUrl
      ? {underlayUrl:'',underlayName:'',activeImage:'reference',visible:Boolean(reference.url),adjusting:false,displayMode:'normal'}
      : {url:'',useSource:false,activeImage:reference.underlayUrl ? 'underlay' : 'reference',visible:Boolean(reference.underlayUrl),adjusting:false,displayMode:'normal'}});
  };
  $("#ws-ref-clear").addEventListener("click", clearReference);
  $("#ws-ref-remove")?.addEventListener("click", clearReference);
  $("#ws-ref-fit").addEventListener("change", (event) => store.setState({ reference: { fit: event.target.value } }));
  $("#ws-ref-display").addEventListener("change",event=>store.setState({reference:{displayMode:event.target.value}}));
  $("#ws-ref-smoothing").addEventListener("change",event=>store.setState({reference:{smoothing:event.target.value}}));
  $("#ws-ref-scale").addEventListener("input",event=>{const scale=clamp(Number(event.target.value)||100,25,200)/100;$("#ws-ref-scale-value").textContent=`${Math.round(scale*100)}%`;store.setState({reference:{scale}});});
  $("#ws-ref-adjust").addEventListener("click",()=>store.setState({reference:{adjusting:!get().reference.adjusting}}));
  $("#ws-ref-reset").addEventListener("click",()=>store.setState({reference:{offsetX:0,offsetY:0,scale:1,fit:"contain"}}));
  $("#ws-ref-opacity").addEventListener("input", (event) => {
    const value = clamp(Math.round(Number(event.target.value) || 0), 0, 100);
    $("#ws-ref-opacity-value").textContent = `${value}%`;
    const state = get();
    store.setState({ reference: { opacity: value,
      ...(hasReferenceImage(state) ? { visible: true,
        ...(!hasReference(state) ? { useSource: true } : {}),
        ...(state.reference.displayMode !== "reference-only" ? { displayMode: "normal" } : {}),
      } : {}),
    }, ...(hasReferenceImage(state) && state.reference.displayMode !== "reference-only" && state.view.mode === "blocks" ? { view: { mode: "pattern" } } : {}) });
  });
  // 没有对照图时，「对照」按钮就是上传入口（hasCompareArtwork 在后面定义，点击时才求值）。
  $("#ws-compare").addEventListener("click", () => { if (hasCompareArtwork()) return; referenceInput.click(); });
  $("#ws-ref-visible").addEventListener("change", (event) => store.setState({ reference: {
    visible: event.target.checked,
    ...(event.target.checked && !uploadedReferenceUrl() ? { useSource: true } : {}),
  } }));

  // .pixler = ZIP 封装的结构化项目文件。判定不只看后缀：再看 ZIP 签名 PK。
  const isPixlerFile = async (file) => {
    if (/\.pixler$/i.test(file.name || "")) return true;
    try {
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      return String.fromCharCode(head[0], head[1]) === "PK";
    } catch {
      return false;
    }
  };

  let pixlerNote = "";
  const loadPixlerProject = async (file) => {
    const { importPixlerProject } = await import("../importers/pixler.mjs?v=20261111-large-grid-1");
    const result = await importPixlerProject(file, { palette: editorService.getPaletteColors?.() || [] });
    const info = result.report;
    window.LibmsPixlerLastReport = info;
    pixlerNote = `已载入 Pixler，${info.columns}×${info.rows}，${info.usedColors} 色 / ${info.totalBeads} 颗`;
    if (!info.beadMatchSynced) pixlerNote += "，文件内色号表与网格不同步，已按 CIEDE2000 重新匹配";
    if (info.unresolvedCells) pixlerNote += `，${info.unresolvedCells} 格无匹配色号`;
    if (info.restoredSettings?.gridVisible) bridge.setEditorGridVisible?.(true);
    return result.project;
  };

  const projectFileInput = $("#ws-project-file");
  const applyLoadedProject = (payload, filename = '') => {
    const loaded = bridge.loadProjectJson(payload, filename);
    editorService.clearHistory();
    store.setState({
      status: { hasSource: Boolean(loaded.sourceOriginalUrl || loaded.sourceUrl), hasPattern: true, dirty: true, generationError: null },
      // 导入 .pixler / JSON 工程后停在「施工图」(pattern)，不再是 blocks：
      // 底栏已无「成像」按钮，blocks 是回不去的死状态；而 blocks 分支在画参考图之前就 return，
      // 停在 blocks 会让「上传参考图 → 透明度条 → 按住对照」整条流程看不到任何参考图。
      view: { mode: "pattern" },
      // loadProjectJson already restored the saved text objects; clear transient focus only.
      editor: { tool: "select", selectedCell: null, ...buildClearPalettePatch(), selection: null, hoveredCell: null, activeTextLayerId: null, qrLayers: [], activeQrLayerId: null },
      ui: { exportDrawerOpen: false },
    });
    syncResizeInputs();
    viewport.fitToViewport();
  };
  $("#ws-project-import").addEventListener("click", () => projectFileInput.click());
  projectFileInput.addEventListener("change", async () => {
    const documentKey=bridge.getWorkbenchDocumentKey?.();
    const files = Array.from(projectFileInput.files || []);
    projectFileInput.value = "";
    if (!files.length) return;
    const failures=[];
    let expectedKey=documentKey;
    for(const file of files){
    try {
      pixlerNote = '';
      // .pixler 是结构化项目文件：走原生解析，绝不转成图片再识别（避免二次损失）。
      const isPixler = await isPixlerFile(file);
      const payload = isPixler ? await loadPixlerProject(file) : await file.text();
      if(expectedKey!==bridge.getWorkbenchDocumentKey?.())return;
      await documentWorkbench.openProject(()=>applyLoadedProject(payload,file.name));
      expectedKey=bridge.getWorkbenchDocumentKey?.();
      await autoDraft?.discard?.();
      if (pixlerNote) $("#ws-export-message").textContent = pixlerNote;
    } catch (error) {
      failures.push(`${file.name}：${error.message}`);
      expectedKey=bridge.getWorkbenchDocumentKey?.();
    }
    }
    if(failures.length){const message=failures.join('；');$("#ws-export-message").textContent=message;notify(`工程导入失败：${message}`);}
  });
  let autoDraft = null;
  try { autoDraft=createAutoDraftService(); } catch (error) { $("#ws-draft-status").textContent="当前浏览器不支持自动草稿"; }
  const draftSnapshot = () => { const result=bridge.getResult(); return {projectTitle:get().project.name||result.sourceName||"未命名作品",width:result.width,height:result.height,grid:result.grid,paletteId:result.paletteKey,projectSource:{type:result.sourceName==="blank-board"?"blank":result.sourceUrl?"image":"project"},metadata:{usedColors:result.usedColors,totalBeads:result.totalBeads},...(bridge.getTemplateLockMask?.() ? {templateLockedMask:bridge.getTemplateLockMask()} : {})}; };
  const versions = createProjectVersionService();
  projectPanel.insertAdjacentHTML("beforeend",'<div class="ws-editor-group"><div class="ws-section-title">手动版本</div><p class="ws-note">仅保存在当前浏览器，最多 20 个版本；不随 Pixler 文件备份。工程文件请另外保存。</p><div class="ws-selection-actions"><button type="button" id="ws-version-save">保存当前版本</button><button type="button" id="ws-version-open">版本记录</button></div></div>');
  const versionDialog=document.createElement("dialog");versionDialog.className="ws-version-dialog ws-help-dialog";
  versionDialog.innerHTML='<div class="ws-help-head"><strong>手动版本记录</strong><button type="button" aria-label="关闭">×</button></div><p class="ws-note">预览不会修改作品。恢复可通过撤销返回。</p><div class="ws-version-list"></div><canvas class="ws-version-preview" hidden style="width:100%;max-height:300px;object-fit:contain;image-rendering:pixelated"></canvas>';
  wrap.append(versionDialog);versionDialog.querySelector("button").addEventListener("click",()=>versionDialog.close());
  const versionSnapshot=()=>({...draftSnapshot(),palette:paletteColors(),source:{name:bridge.getResult().sourceName||"",url:bridge.getResult().sourceUrl||""},reference:{...get().reference},textObjects:structuredClone(get().editor.textLayers||[]),qrObjects:structuredClone(get().editor.qrLayers||[])});
  async function renderVersions(){const rows=await versions.list();versionDialog.querySelector(".ws-version-list").innerHTML=rows.map(row=>`<div class="ws-version-card"><strong>${esc(row.label||row.projectTitle)}</strong><small>${esc(new Date(row.savedAt).toLocaleString("zh-CN"))}，${row.width}×${row.height}，手动</small><div class="ws-selection-actions"><button type="button" data-version-preview="${esc(row.id)}">预览</button><button type="button" data-version-restore="${esc(row.id)}">恢复</button><button type="button" data-version-remove="${esc(row.id)}">删除</button></div></div>`).join("")||'<p class="ws-note">尚未保存手动版本。</p>';}
  $("#ws-version-save").addEventListener("click",async()=>{if(!get().status.hasPattern){notify("请先创建或打开图纸。");return;}try{await versions.save(versionSnapshot(),{label:get().project.name||"未命名作品"});notify("已保存当前手动版本。");}catch(error){notify(error.message);}});
  $("#ws-version-open").addEventListener("click",async()=>{versionDialog.showModal();try{await renderVersions();}catch(error){notify(error.message);}});
  versionDialog.addEventListener("click",async event=>{
    const button=event.target.closest("[data-version-preview],[data-version-restore],[data-version-remove]");if(!button)return;
    try{
      if(button.dataset.versionRemove){if(window.confirm("删除这个手动版本？删除后无法恢复。")){await versions.remove(button.dataset.versionRemove);await renderVersions();}return;}
      const snapshot=await versions.get(button.dataset.versionPreview||button.dataset.versionRestore);if(!snapshot){notify("该版本已不存在。");await renderVersions();return;}
      if(button.dataset.versionPreview){const preview=versionDialog.querySelector("canvas"),pixels=compactGridPreviewPixels(snapshot.grid,{maxSide:1024});if(pixels){preview.width=pixels.width;preview.height=pixels.height;preview.hidden=false;const ctx=preview.getContext("2d"),image=ctx.createImageData(pixels.width,pixels.height);image.data.set(pixels.data);ctx.putImageData(image,0,0);return;}preview.width=snapshot.width;preview.height=snapshot.height;preview.hidden=false;const ctx=preview.getContext("2d");ctx.clearRect(0,0,preview.width,preview.height);snapshot.grid.forEach((row,y)=>row.forEach((cell,x)=>{if(cell){ctx.fillStyle=cell.hex||editorService.resolveColor(cell.paletteId)?.hex||"#ccc";ctx.fillRect(x,y,1,1);}}));return;}
      const currentResult=bridge.getResult();
      if(snapshot.paletteId!==currentResult.paletteKey||snapshot.source?.url!==(currentResult.sourceUrl||"")||snapshot.source?.name!==(currentResult.sourceName||"")){notify("该版本属于其他原图或色卡。请先打开对应作品与色卡，再恢复；可先预览。");return;}
      if(!window.confirm("恢复这个版本？当前作品可通过撤销返回。"))return;
      const before=structuredClone(versionSnapshot()),after=structuredClone(snapshot);
      const snapshotBridge={replaceGridStructure:value=>{const copy=structuredClone(value),ok=bridge.applyTemplateSnapshot({...copy,templateLockedMask:copy.templateLockedMask??null});if(ok){store.setState({project:{name:copy.projectTitle},canvas:{width:copy.width,height:copy.height},reference:copy.reference||{},editor:{selection:null,selectedCell:null,textLayers:copy.textObjects||[],activeTextLayerId:null,qrLayers:copy.qrObjects||[],activeQrLayerId:null},status:{hasPattern:true,dirty:true}});}return ok;}};
      const command=createStructureCommand(snapshotBridge,{type:"RESTORE_VERSION",label:"恢复手动版本",before,after});
      if(editorService.executeCommand(command)){viewport.fitToViewport();versionDialog.close();notify("已恢复手动版本，可撤销。");}
    }catch(error){notify(error.message);}
  });
  const scheduleDraft = () => { if (autoDraft && bridge.getResult().grid?.length) autoDraft.scheduleSave(draftSnapshot()); };
  window.addEventListener("libms:grid-edited",scheduleDraft);
  $('#ws-project-name').addEventListener("change",scheduleDraft);
  autoDraft?.getRecoveryMetadata().then((metadata)=>{ if(!metadata)return;$("#ws-draft-status").textContent=`检测到未保存的作品：${metadata.projectTitle}，${metadata.width}×${metadata.height}，${new Date(metadata.savedAt).toLocaleString()}`;$("#ws-draft-actions").hidden=false; });
  $("#ws-draft-restore").addEventListener("click",async()=>{try{const record=await autoDraft?.load();if(!record)return;const draft=record.project;const grid=globalThis.window?.LibmsCompactGrid?.isCompactGrid(draft.grid)?window.LibmsCompactGrid.cloneCompactGrid(draft.grid):draft.grid.map(row=>row.map(cell=>cell?editorService.resolveColor(cell.paletteId):null));bridge.applyTemplateSnapshot({grid,width:draft.width,height:draft.height,templateLockedMask:draft.templateLockedMask??null});store.setState({project:{name:draft.projectTitle},canvas:{width:draft.width,height:draft.height},status:{hasPattern:true,dirty:true},ui:{activePanel:"project"}});editorService.clearHistory();viewport.fitToViewport();$("#ws-draft-actions").hidden=true;$("#ws-draft-status").textContent="已恢复本地草稿";}catch(error){notify(error.message);}});
  $("#ws-draft-discard").addEventListener("click",async()=>{await autoDraft?.discard();$("#ws-draft-actions").hidden=true;$("#ws-draft-status").textContent="已放弃本地草稿";});
  // 「对照」按住时看什么：优先看参考图（挂参考图就是为了比着改），没有参考图才看原图。
  // 走 displayMode:"reference-only" 而不是把透明度拉满 —— 前者是「只看参考图」，与滑杆无关，
  // 松手后透明度回到用户自己调好的值，不会被一次对照动作改坏。
  // 判定与 syncReferenceUi 同源，共用 hasReference() / hasSourceImage() / hasReferenceImage()。
  let compareRestore = null;
  const endCompare = () => {
    if (keyboardCompare) {
      keyboardCompare = false;
      renderer.requestDraw();
    }
    if (compareRestore) {
      const restore = compareRestore;
      compareRestore = null;
      store.setState(restore);
    }
  };
  const beginCompare = (originalOnly = false) => {
    if (compareRestore) return;
    if (!originalOnly && hasReference()) {
      compareRestore = { view: { mode: get().view.mode }, reference: { displayMode: get().reference.displayMode || "normal", visible: get().reference.visible, adjusting: get().reference.adjusting } };
      store.setState({ view: { mode: 'pattern' }, reference: { displayMode: "reference-only", visible: true, adjusting: false } });
    } else if (hasSourceImage()) {
      compareRestore = { view: { mode: get().view.mode } };
      store.setState({ view: { mode: "original" } });
    }
  };
  const hasCompareArtwork = () => hasReferenceImage();
  $("#ws-compare").addEventListener("pointerdown", (event) => {
    if (!hasCompareArtwork() || keyboardCompare) return;
    event.currentTarget.setPointerCapture(event.pointerId); beginCompare();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    $("#ws-compare").addEventListener(type, () => { if (compareRestore) endCompare(); });
  }
  window.addEventListener("blur", endCompare);
  // 原图取色是独立入口：不改变「对照」按住查看、松开还原的行为。
  const originalPickButton = document.createElement('button');
  originalPickButton.type = 'button'; originalPickButton.id = 'ws-original-pick'; originalPickButton.textContent = '原图取色';
  originalPickButton.title = '点击显示原图并取色，再点击返回图纸'; originalPickButton.setAttribute('aria-pressed', 'false');
  $('#ws-compare').after(originalPickButton);
  let originalPickRestore = null;
  let originalPickReturnToBuild = false;
  const syncOriginalPickButton = () => {
    originalPickButton.disabled = !(bridge.getResult().sourceUrl || uploadedReferenceUrl());
    originalPickButton.setAttribute('aria-pressed', String(Boolean(originalPickRestore)));
    originalPickButton.textContent = originalPickRestore ? '结束取色' : '原图取色';
  };
  originalPickButton.addEventListener('click', () => {
    endDrag(true);
    if (originalPickRestore) {
      const restore = originalPickRestore; originalPickRestore = null; store.setState(restore);
      if (originalPickReturnToBuild) { originalPickReturnToBuild = false; setWorkspaceMode('build'); }
    } else if (bridge.getResult().sourceUrl || uploadedReferenceUrl()) {
      originalPickReturnToBuild = buildActive();
      if (originalPickReturnToBuild) setWorkspaceMode('edit');
      originalPickRestore = { view: { mode: get().view.mode }, editor: { tool: get().editor.tool }, ui: { activePanel: get().ui.activePanel }, reference: { adjusting: get().reference.adjusting, visible: get().reference.visible, displayMode: get().reference.displayMode } };
      const useReference = Boolean(uploadedReferenceUrl());
      store.setState({ view: { mode: useReference ? 'pattern' : 'original' }, editor: { tool: useReference ? 'reference-eyedropper' : 'eyedropper' }, ui: { activePanel: 'edit' }, reference: { adjusting: false, ...(useReference ? { visible: true, displayMode: 'reference-only' } : {}) } });
    }
    syncOriginalPickButton();
  });
  store.subscribe(syncOriginalPickButton); syncOriginalPickButton();
  // 工具切换的唯一处理器（阶段 1）：顶栏主工具条与「更多工具」里的扩展工具条
  // 共用同一个函数引用。extended variant 本来就是为「第二个入口」设计的 ——
  // 它不绑快捷键、不建帮助节点，全部委托到这里；高亮同步走 store → paint。
  const isCompareSpace = (event) => event.code === "Space" || event.key === " ";
  window.addEventListener("keydown", (event) => {
    if (!isCompareSpace(event) || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.isComposing) return;
    const target = event.target;
    if (target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('textarea, select, input:not([type="range"]):not([type="number"])'))) return;
    if (document.querySelector("dialog[open]")) return;
    // A focused button can synthesize a click when Space is released.
    if (target instanceof HTMLElement && target.closest("#ws-focus-toggle")) event.preventDefault();
    if (!hasReferenceImage() || get().ui.activePanel === "source" || drag) return;
    event.preventDefault();
    if (event.repeat || keyboardCompare || compareRestore) return;
    keyboardCompare = true;
    renderer.requestDraw();
  }, true);
  window.addEventListener("keyup", (event) => {
    if (!isCompareSpace(event)) return;
    const target = event.target;
    if (keyboardCompare || (target instanceof HTMLElement && target.closest("#ws-focus-toggle"))) {
      event.preventDefault();
    }
    if (keyboardCompare) endCompare();
  }, true);
  const handleToolChange = (tool) => {
      hideInlineSizeSettings();
      hideInlineOutlineSettings();
      endDrag(true);
      if (tool !== "path") clearPath();
      else if (get().editor.tool !== "path") {
        openToolMenu = "shape";
        toolParametersOpen = true;
      }
      cellColorPopover.close();
      if(buildActive())setWorkspaceMode("edit");
      if (["bead", "brush", "fill", "line", "rect", "ellipse", "heart", "diamond", "star", "path", "text"].includes(tool) && !currentPaletteId()) {
        const fallback = bridge.getResult().colors?.[0]?.code || editorService.getPaletteColors()[0]?.code || null;
        // resolveColor 返回 null 说明 fallback 不是当前色板里的真色号。
        // 旧代码此时会把「当前色」写成那个假色号、却把 paletteId 写成 null ——
        // 正是单真源模型不允许的分叉。现在两个都归 null，由上面的守卫继续提示用户选色。
        if (fallback) { const color=editorService.resolveColor(fallback); store.setState({ editor: buildCurrentPalettePatch(color?paletteIdOf(color):null, paletteColors()) }); }
      }
      // Leaving selection for a drawing tool explicitly releases its old mask.
      // Eyedropper keeps an intentional selection so it can supply a replacement target.
      const releaseSelection = ["bead", "brush", "eraser", "fill", "line", "rect", "ellipse", "heart", "diamond", "star", "path", "text"].includes(tool);
      store.setState({ editor: { tool, ...(releaseSelection ? { selection: null, selectedCell: null, shapePreview: tool === "path" && pathDraft ? get().editor.shapePreview : null, ...buildHighlightOnlyPatch(null, { enabled: false }) } : {}) }, ui: { activePanel: tool === "source-eyedropper" ? "source" : tool === "replace" ? "color" : inspectionState.active ? get().ui.activePanel : "edit" },...(get().view.mode==='blocks'&&EDIT_OVERLAY_TOOLS.includes(tool)?{view:{mode:'pattern'}}:{}) });
      if (tool === "text") requestAnimationFrame(() => {
        openCreativeText();
      });
  };
  const gridToolbar = new GridEditorToolbar({
    root: toolRail,
    variant: "rail",
    activeTool: get().editor.tool,
    brushSize: get().editor.brushSize,
    shapeFilled: get().editor.shapeFilled,
    onToolChange: handleToolChange,
    // 工具条内部的笔宽只服务 `[` / `]` 与落笔范围。它写回 store 时必须落到
    // **当前工具**那个字段上 —— 否则在橡皮下按 `]` 会把画笔的笔宽也改掉。
    onBrushSizeChange: (size) => store.setState({ editor: get().editor.tool === "eraser" ? { eraserSize: size } : { brushSize: size } }),
    onShapeFilledChange: (filled) => store.setState({ editor: { shapeFilled: filled } }),
    onPanelAction: (action) => {
      if (action === "undo") { undoEditor(); return; }
      if (action === "redo") { redoEditor(); return; }
      if (action === "help") { gridToolbar.openHelp(); return; }
      if (action === "mirror-horizontal") { editorService.flip("horizontal"); return; }
      if (action === "mirror-vertical") { editorService.flip("vertical"); return; }
    },
  });
  // 撤销 / 重做搬进工具条内、紧挨「功能说明与快捷键」右侧（用户 2026-10-16 决策）：
  // 三者都是高频操作，原先撤销/重做被钉在顶栏最右端，与帮助按钮隔了整条工具条。
  // 必须在 gridToolbar 构造之后搬 —— renderRail() 重建 innerHTML，之前搬进去会被抹掉。
  wrap.querySelectorAll('[data-tool="eyedropper"]').forEach(button => {
    button.title = button.dataset.tip = '取色（I）：右键取作品色，Shift + 右键取原图色';
  });
  const historyActions = top.querySelector(".ws-history-actions");
  if (historyActions) toolRail.querySelector('.sl-rail-help')?.after(historyActions);
  // ── 生成尺寸（Generation Size）─────────────────────────────────────────
  //
  // 唯一自由度是**长边格数**。宽高一律由「长边 + 有效裁剪比例」派生
  // （services/generation-size.mjs），所以这里不提供「只改宽」或「只改高」的入口 ——
  // 那必然破坏比例。编辑器画布调整（允许 222×295 → 220×300 宽高独立）走
  // services/grid-resize-service.js，是另一条链路，不经过这里。
  //
  // 触发纪律（B0 §7）：预设 / 滑杆 / 数字框 / 滚轮 / 方向键**只改草稿**，
  // generation 调用次数必须为 0；只有点「应用尺寸」才提交并生成一次。
  // 导入时的首帧生成不在此列 —— 它由 scheduleInitialGeneration() 显式发起。
  const sizeApi = () => window.LibmsGenerationSize;
  const clampLongEdge = (value) => {
    const api = sizeApi();
    if (api) return api.clampLongEdge(value);
    const number = Math.round(Number(value));
    return Number.isFinite(number) ? Math.min(5000, Math.max(10, number)) : null;
  };

  /** 有效裁剪比例（height / width）。**未知时返回 null** —— 不返回 1，那会预览/生成一张方图。 */
  function effectiveSourceRatio() {
    return bridge.getEffectiveSourceRatio?.() ?? null;
  }

  /** 草稿对应的派生尺寸；比例未知时为 null（= unresolved，不是方图）。 */
  function draftSize() {
    const api = sizeApi();
    if (!api) return null;
    return api.deriveGenerationSize(longEdgeDraft, effectiveSourceRatio());
  }

  /**
   * 把草稿写进 bridge。**不生成** —— 生成一律由调用方显式发起，
   * 这样「拖滑杆」和「出图」在代码里就是两件不可能混淆的事。
   */
  function pushDraftToBridge() {
    bridge.setGenerationLongEdge(longEdgeDraft);
  }

  /** 草稿变更入口：只改数、只刷 UI，绝不触发生成。 */
  function setLongEdgeDraft(value) {
    const next = clampLongEdge(value);
    if (next == null) return null;
    longEdgeDraft = next;
    syncSizeUi();
    return next;
  }

  /** 步进（滚轮 / 方向键）。步长由调用方给：±1，Shift 时 ±10。 */
  function stepLongEdgeDraft(delta) {
    const api = sizeApi();
    sizeOrigin = "manual";
    setLongEdgeDraft(api ? api.stepLongEdge(longEdgeDraft, delta) : longEdgeDraft + delta);
  }

  /**
   * 「应用尺寸」= 提交草稿 + 生成一次。这是尺寸链路上唯一的生成入口。
   *
   * 同时把长边升级为 `user-explicit`（B4 §0）：从这一刻起，
   * 像素倍数识别 / 逻辑尺寸估算 / 首帧自动生成**都不得再改这个尺寸**，
   * 直到用户换源图或主动点「自动」档。
   */
  function commitSize() {
    if (lockedAuthority()) return;
    setLongEdgeAuthority(LONG_EDGE_EVENT.USER_APPLIED);
    pushDraftToBridge();
    // 尺寸可能变化很大，出图后要重新适配窗口，否则用户看到的是一角。
    fitOnNextResult = true;
    syncSizeUi();
    scheduleAutoGenerate(0);
  }

  /**
   * 识别原图的像素倍数：像素画里 1 个逻辑像素由 k×k 个真实像素组成。
   *
   * 稳定像素倍数保留实际逻辑尺寸；无法识别时按可见细节推荐长边，
   * 不再把普通图片统一压到 200 格。识别失败时按比例采用较小的默认格数。
   *
   * 识别结果只写草稿，不触发生成。
   */
  let contourRecommendation = null;
  let multipleDetectionController = null;
  function ensureMultipleDetection(url) {
    if (!url) return Promise.resolve(null);
    if (multipleDetectionUrl === url && multipleDetection) return multipleDetection;
    multipleDetectionController?.abort();
    multipleDetectionController = new AbortController();
    multipleDetectionUrl = url;
    const revision = sizeSourceRevision;
    const currentSource = () => isCurrentSizeSource(revision, sizeSourceRevision, url, get().source.image);
    multipleDetection = analyzePixelGrid(url, { signal: multipleDetectionController.signal }).then((result) => { const {grid,width,height} = result || {}; if(currentSource())contourRecommendation=result?.recommendation || null; return grid && !grid.partialCells && grid.offsetX === 0 && grid.offsetY === 0 && width % grid.stepX === 0 && height % grid.stepY === 0 ? grid.stepX : 1; })
      .then((multiple) => {
        if (!currentSource()) return;
        detectedMultiple = multiple;
      })
      .catch(() => { if (currentSource()) { detectedMultiple = 1; } })
      // 成功与失败都要走一次 applyLogicalSize()：识别挂了也得把尺寸定下来，
      // 否则首帧生成会一直等下去（B0 §2）。
      .then(() => { if (currentSource()) applyLogicalSize(); return detectedMultiple; });
    return multipleDetection;
  }

  /**
   * 由倍数推导逻辑尺寸并写进草稿。
   * 倍数识别出的尺寸常常远大于当前视口（180 豆在默认缩放下是 3600px），
   * 所以提交后要重新适配窗口（fitOnNextResult 在 commitSize / 首帧结果里消费）。
   *
   * 提交前必须过权威链（B0.1 §4 / §5）：像素倍数只是**推导**，不是用户尺寸状态。
   * 结构化工程 / 人工标定 / 网格识别已经在位时，applySourceDimensions 会原样退回它，
   * 这时**绝不能**再改草稿 —— 改了就等于用更弱的证据覆盖更强的证据。
   *
   * @returns {{width:number,height:number}|null|object} 采纳时返回推导尺寸，
   *   被否决时返回权威链的现有尺寸（调用方据此判断「这一票没生效」）。
   */
  function applyLogicalSize() {
    // B4 §0：用户显式点过「应用尺寸」→ 自动链一律不得覆盖。
    // 早退在**最前面**：不写草稿、不提交、不改权威。识别结果仍然会算出来（在下面），
    // 但对尺寸不再有发言权。挡住一次就记一次，真机探针据此确认「自动链确实跑过且被挡」，
    // 而不是「自动链压根没跑」—— 后者是另一个 bug，不能混为一谈。
    if (!shouldAutoWriteLongEdge(longEdgeAuthority)) {
      blockedAutoSizeWrites += 1;
      // 刷一次 UI：让探针能读到「被挡了几次」。不刷的话计数器要等下一次
      // 无关的 syncSizeUi() 才可见，真机验收会误判成「没被挡过」。
      syncSizeUi();
      return null;
    }
    const result = bridge.getResult();
    if (!result.sourceWidth || !result.sourceHeight) return null;
    const geometry = sourceOutputGeometry(result.sourceWidth, result.sourceHeight, bridge.getSourceTransform());
    const recommendation = contourRecommendation && !geometry.crop.x && !geometry.crop.y && geometry.width === result.sourceWidth && geometry.height === result.sourceHeight
      ? { ...contourRecommendation, authority: "logical-heuristic", source: "contour-detail" }
      : recommendAutomaticSize({
      width: geometry.width, height: geometry.height,
      // A crop not aligned with the detected lattice is not exact grid evidence.
      multiple: geometry.crop.x % detectedMultiple === 0 && geometry.crop.y % detectedMultiple === 0 ? detectedMultiple || 1 : 1,
      ratio: bridge.getGenerationSize()?.ratio,
    });
    if (!recommendation) return null;
    const { width, height } = recommendation;
    const outcome = bridge.applySourceDimensions({
      width, height,
      // multiple === 1 意味着「没识别出周期」，这不是稳定的倍数证据，
      // 只能算逻辑尺寸估算（权威链最低一级）。
      authority: recommendation.authority,
      source: recommendation.source,
    });
    if (!outcome?.applied) {
      // 被更强的证据否决：只刷 UI（让它显示那个更强的尺寸），不动草稿、不提交。
      syncSizeUi();
      return outcome?.dimensions || null;
    }
    if (recommendation.source === 'contour-detail' && get().generation.engine === 'v2.5') {
      store.setState({ generation: { localFusionSampler: 'fusion-contour-lines' } });
      contourLineToggle.checked = true;
    }
    sizeOrigin = "auto";
    longEdgeDraft = clampLongEdge(Math.max(width, height));
    pushDraftToBridge();
    syncSizeUi();
    return { width, height };
  }

  /** 识别源图的像素倍数。paint 每次都会调，靠 detectedForUrl / detecting 去重。 */
  function detectMultipleFor(url) {
    if (!url || url === detectedForUrl || detecting) return;
    detectedForUrl = url;
    detecting = true;
    ensureMultipleDetection(url).finally(() => {
      detecting = false;
      // 识别期间若又换了源图（连着导入两张），这里补跑一次，避免新图被跳过。
      const current = get().source.image;
      if (current && current !== detectedForUrl) detectMultipleFor(current);
    });
  }

  /**
   * 导入后的首帧生成：等倍数识别 settle 再跑，全程只跑一次。
   *
   * 出图前**再提交一次草稿**是刻意的：识别回调（applyLogicalSize）与这里的
   * 生成是两个独立的异步链，靠「谁先谁后」维持一致太脆。显式提交一次，
   * 首帧尺寸就恒等于顶栏读数，不会出现「读数 100、图纸 104」这种分叉。
   *
   * **但用户显式确认过的尺寸除外**（B4 §0）。等待期间用户完全可能已经点了
   * 「应用尺寸」—— 那时草稿与权威都属于用户，这里再提交一次就是把它冲掉，
   * 而且会多排一次生成。判断必须写在 `.then` **里面**：
   * 写在 `await` 之前等于在用户点击之前就做了决定，挡不住任何东西。
   */
  function scheduleInitialGeneration() {
    const url = get().source.image;
    const revision = sizeSourceRevision;
    // Show a bounded visual preview while logical grid analysis is pending.
    const source = bridge.getResult();
    if (url && source.sourceWidth && source.sourceHeight && !source.manualEdited) {
      const geometry = sourceOutputGeometry(source.sourceWidth, source.sourceHeight, bridge.getSourceTransform());
      importPreview.show({ url, width: geometry.width, height: geometry.height, crop: geometry.crop,
        palette: paletteColors(), maxColors: Number(get().palette.maxColors) || 0 }).catch(() => {});
    }
    const settled = url ? ensureMultipleDetection(url) : Promise.resolve(null);
    settled.catch(() => {}).then(() => {
      if (!isCurrentSizeSource(revision, sizeSourceRevision, url, get().source.image)) return;
      if (!shouldAutoWriteLongEdge(longEdgeAuthority)) {
        blockedAutoSizeWrites += 1;
        return;
      }
      pushDraftToBridge();
      scheduleAutoGenerate(0);
    });
  }

  // 预设 chip：只改草稿。**大尺寸不会因为点了个预设就悄悄跑起来**，
  // 必须再点一次「应用尺寸」（B0 §8）。
  $("#ws-size-chips").querySelectorAll("[data-size]").forEach((chip) => chip.addEventListener("click", () => {
    if (lockedAuthority()) return;
    if (chip.dataset.size === "auto") {
      clearTimeout(liveGenerationSizeTimer);
      // 「自动」= 用户主动交还尺寸控制权（B4 §0 的第二个清除口）。
      // 必须先降级再算，否则 applyLogicalSize() 会被刚设上的 user-explicit 挡住。
      setLongEdgeAuthority(LONG_EDGE_EVENT.RESTORE_AUTO);
      applyLogicalSize();
      return;
    }
    sizeOrigin = "manual";
    setLongEdgeDraft(chip.dataset.size);
    commitSize();
  }));
  let liveGenerationSizeTimer = null;
  let sizePointerDragging = false, pendingGenerationSize = null, sizeDragStart = null;
  const beginSizeDrag = event => {
    sizeDragStart={revision:sizeSourceRevision,edge:longEdgeDraft,authority:longEdgeAuthority,origin:sizeOrigin,generating:Boolean(bridge.isGenerating?.()),changed:false};
    sizePointerDragging=true;event.target.setPointerCapture?.(event.pointerId);
    clearTimeout(liveGenerationSizeTimer);
  };
  const flushGenerationSize = () => {
    clearTimeout(liveGenerationSizeTimer);
    const pending = pendingGenerationSize; pendingGenerationSize = null;
    sizeDragPreview.hide();
    if(pending && !lockedAuthority() && pending.revision===sizeSourceRevision && pending.grid===bridge.getResult().grid && longEdgeAuthority===LONG_EDGE_AUTHORITY.USER_EXPLICIT)commitSize();
    sizeDragStart=null;
  };
  const cancelSizeDrag = () => {
    sizePointerDragging=false;pendingGenerationSize=null;clearTimeout(liveGenerationSizeTimer);sizeDragPreview.hide();
    const before=sizeDragStart;sizeDragStart=null;
    if(before&&before.revision===sizeSourceRevision){
      longEdgeAuthority=before.authority;sizeOrigin=before.origin;setLongEdgeDraft(before.edge);pushDraftToBridge();
      if(before.changed&&before.generating&&get().status.hasSource&&!bridge.getResult().manualEdited&&!lockedAuthority())scheduleAutoGenerate(0);
    }
  };
  const requestLiveGenerationSize = () => {
    if(lockedAuthority())return;
    if(sizeDragStart)sizeDragStart.changed=true;
    clearTimeout(autoGenTimer);autoGenQueued=false;
    if(bridge.isGenerating?.())bridge.cancelGeneration?.();
    setLongEdgeAuthority(LONG_EDGE_EVENT.USER_APPLIED); pushDraftToBridge(); clearTimeout(liveGenerationSizeTimer);
    pendingGenerationSize={revision:sizeSourceRevision,grid:bridge.getResult().grid};
    if(splitComparison.getState().enabled)splitComparison.reset();
    sizeDragPreview.show(longEdgeDraft,null,draftSize());
    if(!sizePointerDragging)liveGenerationSizeTimer=setTimeout(flushGenerationSize,120);
  };
  const generationRange = $('#ws-size-range');
  generationRange?.addEventListener('pointerdown',beginSizeDrag);
  for(const eventName of ['change','blur','pointerup'])generationRange?.addEventListener(eventName,()=>{sizePointerDragging=false;flushGenerationSize();});
  generationRange?.addEventListener('pointercancel',cancelSizeDrag);
  $("#ws-size-range")?.addEventListener("input", (event) => { sizeOrigin = "manual"; setLongEdgeDraft(event.target.value); requestLiveGenerationSize(); });
  $("#ws-size-number")?.addEventListener("input", (event) => { sizeOrigin = "manual"; setLongEdgeDraft(event.target.value); requestLiveGenerationSize(); });
  // 滚轮：±1；Shift+滚轮：±10。只改草稿。
  $("#ws-size-controls")?.addEventListener("wheel", (event) => {
    if (!get().status.hasSource || lockedAuthority()) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    stepLongEdgeDraft(event.deltaY < 0 ? step : -step);
    requestLiveGenerationSize();
  }, { passive: false });
  // 方向键：↑/↓ ±1；Shift+↑/↓ ±10。只改草稿。
  // 左右键不拦，交给 range 的原生行为（同样只走 input → 只改草稿）。
  $("#ws-size-controls")?.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    if (lockedAuthority()) return;
    event.preventDefault();
    stepLongEdgeDraft(event.key === "ArrowUp" ? (event.shiftKey ? 10 : 1) : (event.shiftKey ? -10 : -1));
    requestLiveGenerationSize();
  });
  $("#ws-size-apply")?.addEventListener("click", commitSize);
  $('#ws-size-apply').hidden=true; $('#ws-size-apply').style.display='none';

  // 收缩空白边距：三档预设（紧凑 / 留 1 格 / 留 2 格）。
  // 走 createGridTrimCommand —— 与「调整图纸尺寸」同一套可撤销结构命令语义
  // （Ctrl+Z 可回退、内容不缩放、不重算颜色）。收尾也照抄那条链路：
  // canvas 尺寸、选区收敛、视口适配。只作用于当前图纸，重新生成会按源图重新派生。
  $("#ws-trim-row")?.querySelectorAll("[data-trim-margin]").forEach((button) => {
    button.addEventListener("click", () => {
      const result = bridge.getResult();
      if (!result.grid?.length) return;
      const margin = Number(button.dataset.trimMargin) || 0;
      const command = createGridTrimCommand(bridge, { grid: result.grid, width: result.width, height: result.height, margin });
      if (!command) return;
      if (!editorService.executeCommand(command)) return;
      const next = bridge.getResult();
      store.setState({ canvas: { width: next.width, height: next.height }, editor: { selection: clampSelectionToBounds(get().editor.selection, next.width, next.height), selectedCell: null }, status: { dirty: true, hasPattern: true } });
      viewport.fitToViewport();
    });
  });

  /**
   * 刷新尺寸栏。用函数声明（会提升）而非 const 箭头，避免 paint() 早于定义执行时踩 TDZ。
   * 节点一律现查现用，不闭包捕获 const —— 同样是躲 TDZ。
   * 注意这里**不读图纸尺寸**：生成尺寸与「作品」面板里的图纸尺寸是两条独立链路（B0 §5 / C0 §7）。
   * 名字上也不再混用「画布」——「画布」在这个界面里专指 <canvas>。
   */
  /**
   * 当前尺寸权威（结构化工程 / 人工标定 / 网格识别）是否已经锁定了图纸尺寸。
   * 锁定后长边不再是自由度：滑杆 / 数字框 / 滚轮 / 方向键 / 「应用尺寸」全部让位。
   */
  function lockedAuthority() {
    const dims = bridge.getSourceDimensions?.() || null;
    const api = window.LibmsSourceDimensions;
    return api && dims && api.isAbsoluteAuthority(dims.authority) ? dims : null;
  }

  function syncSizeUi() {
    const locked = lockedAuthority();
    // 长边权威对真机探针可见（B4 §0 验收要证明「用户那一票真的生效了」）。
    // 挂在控件组上而不是别处：它描述的就是这组控件的状态。
    const controlsNode = $("#ws-size-controls");
    if (controlsNode) {
      controlsNode.dataset.longEdgeAuthority = longEdgeAuthority;
      controlsNode.dataset.blockedAutoWrites = String(blockedAutoSizeWrites);
    }
    // 锁定态直接读权威尺寸，不走 draftSize()：那不是「派生」，是**绝对值**。
    const derived = locked
      ? { longEdge: Math.max(locked.width, locked.height), width: locked.width, height: locked.height }
      : draftSize();
    const range = $("#ws-size-range"), number = $("#ws-size-number");
    if (range && document.activeElement !== range) range.value = String(derived?.longEdge ?? longEdgeDraft);
    if (number && document.activeElement !== number) number.value = String(derived?.longEdge ?? longEdgeDraft);
    const sizeValue = $("#ws-size-value");
    if (sizeValue) {
      const markup = derived
        ? `<strong>${derived.width}</strong><span>×</span><strong>${derived.height}</strong>`
        : `<strong>—</strong><span>×</span><strong>—</strong>`;
      if(sizeValue.innerHTML!==markup)sizeValue.innerHTML=markup;
      sizeValue.title = derived
        ? `长边 ${derived.longEdge} 格，${derived.width} × ${derived.height}`
        : "等待源图比例，暂不能定尺寸";
    }
    // 控件可用性**只在这里**决定。
    //
    // 不能拆到 paint() 里各写一份：权威变更走 libms:source-dimensions → syncSizeUi()，
    // 那条路径不经过 paint()，于是出现「尺寸已锁定、读数已是 222×295，滑杆却还能拖」
    // 的半锁定态 —— B0.1 真机探针抓到的就是这个。
    // 锁定（工程文件 / 人工标定 / 网格识别在位）或没有源图 → 整套长边控件让位。
    const sizeControlsDisabled = Boolean(locked) || !get().status.hasSource;
    $("#ws-size-chips").querySelectorAll("[data-size]").forEach((chip) => {
      const value = chip.dataset.size;
      const active = !locked && (value === "auto" ? sizeOrigin === "auto" : sizeOrigin === "manual" && Number(value) === longEdgeDraft);
      chip.classList.toggle("is-active", active);
      chip.disabled = sizeControlsDisabled;
    });
    // 权威来源说明：锁定态必须说清「这个尺寸是谁定的」，否则用户会以为滑杆坏了。
    const authorityNode = $("#ws-size-authority");
    if (authorityNode) {
      const api = window.LibmsSourceDimensions;
      authorityNode.hidden = !derived;
      authorityNode.dataset.authority = locked ? locked.authority : "";
      authorityNode.textContent = locked && api
        ? `${api.describeSourceDimensions(locked)}，已锁定`
        : derived ? `${sizeOrigin === "auto" ? "自动推荐" : "手动尺寸"} ${derived.width} × ${derived.height}，可调整${Math.min(derived.width, derived.height) === 10 && effectiveSourceRatio() && (Math.min(effectiveSourceRatio(), 1 / effectiveSourceRatio()) * derived.longEdge < 9.5) ? "，短边受最少 10 格限制，比例有调整" : ""}` : "";
    }
    // 分档提示（B0 §8）：301–400 提示大尺寸，>400 提示超大尺寸，都必须显式点「应用尺寸」。
    const tierNode = $("#ws-size-tier");
    if (tierNode) {
      const tier = locked ? "normal" : (sizeApi()?.sizeWarningTier(longEdgeDraft) || "normal");
      tierNode.hidden = tier === "normal";
      tierNode.dataset.tier = tier;
      tierNode.textContent = tier === "xlarge"
        ? "超大尺寸：生成可能要很久"
        : tier === "large" ? "大尺寸：生成会明显变慢" : "";
    }
    for (const id of ["#ws-size-range", "#ws-size-number"]) {
      const node = $(id);
      if (node) node.disabled = sizeControlsDisabled;
    }
    const apply = $("#ws-size-apply");
    if (apply) apply.disabled = sizeControlsDisabled || !derived;
  }
  // 空白边距收缩（用户 2026-10-16：「减少图纸空白格」，做在尺寸设置里）。
  // 读数只数**外圈**连续全空行/列（内部空白洞是设计的一部分，绝不碰）；
  // 四边全 0 或没有图纸时整行隐藏。按钮的 margin 语义见 trimBlankBorders：
  // 某侧没有空白时该侧收到贴边为止，不会扩容。
  let trimUiCache={grid:null,revision:-1,insets:null};
  function syncTrimUi() {
    const row = $("#ws-trim-row"), readout = $("#ws-trim-readout");
    if (!row || !readout) return;
    const result = bridge.getResult();
    const grid = result?.grid;
    if (!get().status.hasPattern || !Array.isArray(grid) || !grid.length || !grid[0]?.length) {
      row.hidden = true;
      return;
    }
    if(trimUiCache.grid!==grid||trimUiCache.revision!==gridRevision)trimUiCache={grid,revision:gridRevision,insets:blankBorderInsets(grid)};
    const insets = trimUiCache.insets;
    const total = insets.top + insets.right + insets.bottom + insets.left;
    row.hidden = total === 0;
    if (total > 0) {
      readout.textContent = `四周空白：上 ${insets.top}，右 ${insets.right}，下 ${insets.bottom}，左 ${insets.left} 格`;
    }
    row.querySelectorAll("[data-trim-margin]").forEach((button) => { button.disabled = total === 0; });
  }
  // 选区相关的动作统一走这里：按钮、方向键、快捷键三处共用，避免逻辑分叉。
  const selectionActions = {
    copy: () => { if (editorService.copySelection(get().editor.selection)) { notifySelection(`已复制 ${editorService.getClipboard().beads} 颗豆（${editorService.getClipboard().width}×${editorService.getClipboard().height}）`); selectionUI.refresh(); } },
    cut: () => { if (editorService.cutSelection(get().editor.selection)) { notifySelection(`已剪切 ${editorService.getClipboard().beads} 颗豆`); selectionUI.refresh(); } },
    paste: () => {
      if (!editorService.hasClipboard() || !get().status.hasPattern) return;
      const selection = get().editor.selection, cell = get().editor.selectedCell;
      const target = selection ? { x: selection.x0, y: selection.y0 } : cell || { x: 0, y: 0 };
      editorService.pasteClipboard(target.x, target.y);
      store.setState({ editor: { selection: null } });
    },
    invert: () => { const { width, height } = bridge.getResult(); store.setState({ editor: { selection: invertSelectionMask(get().editor.selection, width, height) } }); },
    selectAll: () => { const { width, height } = bridge.getResult(); store.setState({ editor: { selection: selectAllCells(width, height) } }); },
  };
  const notifySelection = (message) => { $("#ws-history-label").textContent = message; };
  const nudgeSelection = (dx, dy) => {
    const selection = get().editor.selection;
    const { width, height } = bridge.getResult();
    if (!selection || !get().status.hasPattern || (!dx && !dy)) return;
    const hasContent = selectionCells(selection, width, height).some(({ x, y }) => bridge.getCell(x, y));
    // 选区里有豆子就整体搬移；只是空框则移动选框本身，两种预期都要照顾。
    if (!hasContent || !editorService.transformSelection(selection, 'move', { dx, dy }))
      store.setState({ editor: { selection: translateSelection(selection, dx, dy, width, height) } });
  };
  const attachSelectionActions = () => {
    $("#ws-copy-selection").addEventListener("click", selectionActions.copy);
    $("#ws-cut-selection").addEventListener("click", selectionActions.cut);
    $("#ws-paste-selection").addEventListener("click", selectionActions.paste);
    $("#ws-invert-selection").addEventListener("click", selectionActions.invert);
    $("#ws-select-all").addEventListener("click", selectionActions.selectAll);
    $("#ws-wand-tolerance").addEventListener("input", (event) => {
      const value = clamp(Math.round(Number(event.target.value) || 0), 0, 100);
      $("#ws-wand-tolerance-value").textContent = String(value);
      store.setState({ editor: { wandTolerance: value } });
    });
    $("#ws-brush-size").addEventListener("input", (event) => {
      const value = clamp(Math.round(Number(event.target.value) || 1), 1, 9);
      gridToolbar.setBrushSize(value);
      store.setState({ editor: { brushSize: gridToolbar.brushSize } });
    });
    // 擦除宽度写自己的字段。**不碰 brushSize** —— 两个值互相独立是这一轮的诉求。
    $("#ws-eraser-size").addEventListener("input", (event) => {
      const value = clamp(Math.round(Number(event.target.value) || 1), 1, 9);
      store.setState({ editor: { eraserSize: value } });
    });
    $("#ws-shape-filled").addEventListener("change", (event) => {
      store.setState({ editor: { shapeFilled: event.target.checked } });
    });
    $("#ws-pixel-perfect").addEventListener("change", (event) => store.setState({editor:{pixelPerfect:event.target.checked}}));
    const cancelOutlinePreview=()=>store.setState({editor:{outlinePreview:null}});
    for(const id of ["#ws-outline-position","#ws-outline-source","#ws-outline-thickness","#ws-outline-connectivity","#ws-outline-holes","#ws-outline-overwrite"]) $(id).addEventListener("change",cancelOutlinePreview);
    const syncOutlinePosition=()=>{
      const inner=$("#ws-outline-position").value==="inner";
      $("#ws-outline-overwrite").disabled=inner;
      $("#ws-outline-overwrite").closest('label').hidden=inner;
    };
    $("#ws-outline-position").addEventListener("change",syncOutlinePosition);
    syncOutlinePosition();
    $("#ws-outline-target").addEventListener("change",event=>store.setState({editor:{outlineTargetPaletteId:event.target.value,outlinePreview:null}}));
    $("#ws-outline-preview").addEventListener("click",()=>{
      const target=$("#ws-outline-target").value;if(!target){notify("请先选择描边颜色。");return;}
      // 覆盖周边颜色：默认开启 —— 在作品内部框选一块要描边时，选区四周必然是别的颜色，
      // 不覆盖就等于「什么都不描」（用户 2026-10-16 报的问题）。
      const position=$("#ws-outline-position")?.value||"outer";
      const overwrite=position==="inner"||$("#ws-outline-overwrite").checked;
      const state=get(),plan=editorService.planOutline({position,sourceMode:$("#ws-outline-source").value,selectedCell:state.editor.selectedCell,selectedPaletteId:state.editor.selectedPaletteId,selection:state.editor.selection,thickness:Number($("#ws-outline-thickness").value),connectivity:Number($("#ws-outline-connectivity").value),includeHoles:$("#ws-outline-holes").checked,overwrite});
      store.setState({editor:{outlinePreview:{...plan,cells:plan.outlineCells,position,overwrite,targetPaletteId:target,candidateCount:plan.candidateCells.length,blockedCount:plan.blockedCells.length}}});renderer.requestDraw();
    });
    $("#ws-outline-cancel").addEventListener("click",cancelOutlinePreview);
    $("#ws-outline-apply").addEventListener("click",()=>{const preview=get().editor.outlinePreview;if(!preview)return;editorService.applyOutlinePlan(preview,preview.targetPaletteId);store.setState({editor:{outlinePreview:null}});renderer.requestDraw();});
    $("#ws-symmetry-mode").addEventListener("change", (event) => {
      const mode = event.target.value;
      store.setState({ editor: { symmetryMode: mode, symmetryHorizontal: ["vertical","both"].includes(mode), symmetryVertical: ["horizontal","both"].includes(mode) } });
    });
    const updateSymmetryAxis = (key, input, maximum) => {
      const value = clamp(Math.round((Number(input.value) || 0) * 2) / 2, 0, maximum);
      input.value = String(value); store.setState({ editor: { [key]: value } });
    };
    $("#ws-symmetry-axis-x").addEventListener("input", (event) => updateSymmetryAxis("symmetryAxisX", event.target, Math.max(0, bridge.getResult().width - 1)));
    $("#ws-symmetry-axis-y").addEventListener("input", (event) => updateSymmetryAxis("symmetryAxisY", event.target, Math.max(0, bridge.getResult().height - 1)));
    $("#ws-symmetry-guides").addEventListener("change", (event) => store.setState({ editor: { symmetryGuideVisible: event.target.checked } }));
  };
  attachSelectionActions();
  window.addEventListener("keydown", (event) => {
    if (event.key === 'Shift') { clearDwell(); renderer.requestDraw(); }
    if(buildActive()){if(event.key==="Escape"){event.preventDefault();setWorkspaceMode("edit");}return;}
    if (confirmDialog.open || gridToolbar?.helpDialog?.open || document.querySelector("#editor-modal")?.open || document.querySelector("#assembly-modal")?.open) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.matches("input,textarea,select") || target.isContentEditable)) return;
    const key = event.key.toLowerCase();
    const withModifier = event.metaKey || event.ctrlKey;
    if (pathDraft && get().editor.tool === "path" && !withModifier && !event.altKey) {
      if (event.key === "Escape") { event.preventDefault(); clearPath(); return; }
      const focusedButton = target instanceof HTMLElement ? target.closest("button") : null;
      if (event.key === "Enter" && (!focusedButton || focusedButton.dataset.tool === "path")) {
        event.preventDefault(); applyPath(); return;
      }
      if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deletePathPoint(); return; }
    }
    if (withModifier && key === "z") { event.preventDefault(); event.shiftKey ? redoEditor() : undoEditor(); return; }
    if (withModifier && key === "y") { event.preventDefault(); redoEditor(); return; }
    if (withModifier && ["a", "i", "c", "x", "d"].includes(key)) {
      if (!get().status.hasPattern) return;
      // ⌘D / Esc 是取消选择；其余四个交给统一的选区动作。
      event.preventDefault();
      if (key === "d") { store.setState({ editor: { selection: null } }); return; }
      ({ a: selectionActions.selectAll, i: selectionActions.invert, c: selectionActions.copy, x: selectionActions.cut })[key]();
      return;
    }
    if (event.key === "Escape") {
      lassoTaskVersion += 1;
      // 专注模式下 Esc = 退出专注（最高优先级）：用户此时的心理预期是
      // 「离开这个全屏状态」，不是「清掉高亮」。
      if (document.body.classList.contains("ws-focus-mode")) { setFocusMode(false); return; }
      cellColorPopover.close();
      if(drag?.type==='lasso'){event.preventDefault();endDrag(true);return;}
      // 第一次 Esc 只清高亮；第二次清格选中与选区。
      // **不清当前颜色** —— 旧代码只把 selectedPaletteId 置 null、却留着 selectedColor，
      // 画笔靠 `selectedPaletteId || selectedColor` 兜底才没坏。单真源下不允许这种分叉，
      // 于是按「实际可观察行为」保留颜色：清掉颜色会让画笔失能，那是回归不是修复。
      if (get().editor.highlightedPaletteId) clearColorHighlight();
      else store.setState({ editor: { selectedCell: null, selection: null, shapePreview: null } });
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && get().editor.tool === "text" && get().editor.activeTextLayerId) {
      event.preventDefault();
      const id=get().editor.activeTextLayerId,before=currentTextLayers(),rest=before.filter(layer=>layer.id!==id);
      commitTextObjects("TEXT_DELETE","删除文字",before,rest,id,rest.at(-1)?.id||null);return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && get().editor.tool === "qr" && get().editor.activeQrLayerId) {
      event.preventDefault();
      const id=get().editor.activeQrLayerId,before=currentQrLayers(),rest=before.filter(layer=>layer.id!==id);
      commitQrObjects("QR_DELETE","删除二维码",before,rest,id,rest.at(-1)?.id||null);return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && get().editor.selection && get().status.hasPattern) {
      event.preventDefault(); editorService.eraseSelection(get().editor.selection); return;
    }
    if (event.key === "[" || event.key === "]") { event.preventDefault(); gridToolbar.stepBrushSize(event.key === "[" ? -1 : 1); return; }
    if (event.key.startsWith("Arrow") && get().editor.selection) {
      const step = event.shiftKey ? 5 : 1;
      const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (delta) { event.preventDefault(); nudgeSelection(delta[0], delta[1]); }
      return;
    }
    // f 在工具快捷键正则里是空闲位（现役工具无 f 占用），用作专注模式开关。
    if (key === "f" && !withModifier && !event.altKey) { setFocusMode(!document.body.classList.contains("ws-focus-mode")); return; }
    if (key === "0") fitWithNotice(); if (key === "1") viewport.resetZoom();
  });

  // Image paste is claimed by app.js at document level. Only unhandled plain
  // paste falls through to the existing grid selection clipboard.
  window.addEventListener('paste',event=>{const target=event.target;if(event.defaultPrevented||!get().status.hasPattern||target instanceof HTMLElement&&(target.matches('input,textarea,select')||target.isContentEditable))return;event.preventDefault();selectionActions.paste();});

  /* ============================ 库存（B 批） ============================ */

  const getUsageStats = () => bridge.getResult().colors || [];
  const inventory = createInventoryService({
    getStats: getUsageStats,
    getPaletteColors: () => bridge.getPaletteColors(),
  });
  // OCR 引擎与 worker 都是惰性创建：不点「识别外部图纸」就一个字节都不下载。
  const ocr = createOcrService();
  const recognition = createLegendRecognitionService({ ocr, matchColor: (rgb) => bridge.getNearestPaletteCandidates(rgb) });

  const toast = document.createElement("div");
  toast.className = "ws-toast";
  toast.hidden = true;
  wrap.append(toast);
  let toastTimer = null;
  const notify = (message) => {
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
    inventoryPanel?.setMessage(message);
  };

  /* ======================== 文字素材（独立图层） ======================== */
  // 浮动文字独立编辑；“锁定并落格”用同一合成结果写入底图并移除对象，可撤销。
  // 旧工程locked对象仍保留原导出叠加兼容行为，不在打开时自动改图。
  // 新图层落在当前视口正中 —— 点了「添加文字」立刻就能看到，不用满画布去找。
  function renderTextPanel(state = get()) {
    if (!textPanel) return;
    const layers = state.editor.textLayers || [];
    const active = layers.find((layer) => layer.id === state.editor.activeTextLayerId) || null;
    const { w, h } = gridSize();
    const palette = bridge.getGenerationPaletteColors();
    const textCells = active ? rasterizeTextCached(active, w, h).cells : [];
    textPanel.render({
      layers,
      activeId: active?.id || null,
      palette,
      // 渐变预设按「当前文字色 × 当前色卡」派生（不能写死 hex，否则换品牌就选不到色）。
      presets: active?.colorMode === 'gradient' ? buildTextGradientPresets({ layer: active, palette }) : [],
      recent: state.editor.textRecentColors || [],
      // 落豆数与画布预览、与合并写进去的格子来自同一次栅格化（带缓存），三处必然一致。
      cells: textCells.length, bounds: cellsBox(textCells),
    });
  }
  const commitTextGrid = createTextGridCommit({ bridge, editor: editorService,
    getIdentity: () => JSON.stringify([bridge.getWorkbenchDocumentKey(), gridRevision, gridSize(),
      creativePaletteFingerprint(bridge.getGenerationPaletteColors()), bridge.getTemplateLockMask?.()]),
    getLayers: currentTextLayers, getActiveId: () => get().editor.activeTextLayerId,
    getPalette: () => bridge.getGenerationPaletteColors(), ensureFont: ensureTextFontReady, compose: composeLockedTextGrid,
    setLayers: (layers, active) => { setTextLayers(layers, active); store.setState({ status: { dirty: true } }); renderer.requestDraw(); },
  });
  textPanel = new TextPanel({
    root: "#textPanel",
    onAdd: () => addTextLayer(),
    onColorTarget: (id,role,index) => {
      textColorTarget = {id,role,index};
      notify('请在左侧共用色卡点选颜色，将应用到当前文字项目');
    },
    onPatch: (id, patch) => {
      if (!id) return;
      const target = currentTextLayers().find(layer => layer.id === id);
      if (target?.locked && !Object.prototype.hasOwnProperty.call(patch, "locked")) return;
      const validation = textLayerValidationMessage({...target,...patch});
      if (validation) {
        if (patch.font && $('#ws-text-font')) $('#ws-text-font').value=target.font;
        if (patch.text !== undefined && $('#ws-text-content')) $('#ws-text-content').value=target.text;
        notify(validation);return;
      }
      if (patch.colorMode === 'gradient' && !(patch.gradientStops?.length >= 2) && !(target?.gradientStops?.length >= 2)) {
        const colors=bridge.getGenerationPaletteColors();
        if (colors.length < 2) { notify('渐变至少需要两种可用色卡颜色');return; }
        // 默认渐变 = 第一套预设（本色 → 暗一级），不再是无意义的前两色。
        const fallback=defaultTextGradient({ layer: target, palette: colors });
        patch={...patch,gradientStops:fallback.stops,gradientDirection:fallback.direction};
      }
      patchTextObject(id,patch);
      if (['font', 'fontFamily', 'fontData', 'text', 'bold', 'italic'].some(key => Object.hasOwn(patch, key)))
        prepareTextFont({ ...target, ...patch });
      renderer.requestDraw();
    },
    onLoadLocalFont: async (id, file) => {
      if (!id || !file) return;
      const documentId=window.libmsStore.get('documentState','id');
      const documentKey=bridge.getWorkbenchDocumentKey?.();
      if (file.size > 12 * 1024 * 1024) { notify("字体文件需小于 12 MB。"); return; }
      const family = file.name.replace(/\.(ttf|otf|woff2?)$/i, "").trim() || "自定义字体";
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      const mime = file.type || (/\.woff2?$/i.test(file.name) ? "font/woff2" : /\.otf$/i.test(file.name) ? "font/otf" : "font/ttf");
      const fontData = `data:${mime};base64,${btoa(binary)}`;
      try {
        const face = new FontFace(family, `url(${JSON.stringify(fontData)})`);
        await face.load(); document.fonts.add(face);
      if(documentId!==window.libmsStore.get('documentState','id'))return;
      if(documentKey!==bridge.getWorkbenchDocumentKey?.())return;
        const current = currentTextLayers().find(layer=>layer.id===id);
        if (!current || current.locked) { notify('图层已删除或锁定，未更改字体');return; }
        patchTextObject(id, { font:'system',fontFamily: family, fontData });
        renderer.requestDraw(); notify(`已加载本地字体：${family}`);
      } catch { notify("字体加载失败，请尝试 TTF、OTF 或 WOFF 字体文件。"); }
    },
    onSelect: (id) => { store.setState({ editor: { activeTextLayerId: id, tool: "text" } }); renderer.requestDraw(); },
    onDelete: (id) => {
      if (!id) return;
      const before=currentTextLayers().map(layer=>({...layer})),rest=before.filter((layer)=>layer.id!==id),beforeActive=get().editor.activeTextLayerId,afterActive=rest.at(-1)?.id||null;
      commitTextObjects("TEXT_DELETE",`删除文字：${before.find(layer=>layer.id===id)?.text||"文字"}`,before,rest,beforeActive,afterActive);
    },
    onMerge: async (id) => {
      try {
        const result = await commitTextGrid(id);
        if (result.applied) notify(`文字已落格，修改 ${result.cells} 格，可撤销恢复编辑`);
        else if (result.reason === 'unchanged') notify('没有可写入的豆格：请检查文字位置、色号或锁定区域；文字图层已保留。');
      } catch (error) { notify(error.message || '文字落格失败，已保留文字图层'); }
    },
    onUseCurrentColor: (id) => {
      const paletteId = currentPaletteId();
      if (!paletteId) { notify("先在「色彩」里选一个色号。"); return; }
      if (!id) return;
      // 复用当前颜色身份，不按 RGB 反猜颜色。
      patchTextObject(id,{color:paletteId,paletteId});
      renderer.requestDraw();
    },
    // 「+」把当前色加进色块行。要与当前显示的候选色**连续**，所以从「已有的最近用色，
    // 没有就用色卡前 4 色」接着往后加，而不是把它整行替换掉。
    onAddCurrentColor: () => {
      const code = currentPaletteId();
      if (!code) { notify("先在「色彩」里选一个色号。"); return; }
      const shown = get().editor.textRecentColors || editorService.getPaletteColors().slice(0, 4).map((color) => color.code);
      store.setState({ editor: { textRecentColors: [code, ...shown.filter((item) => item !== code)].slice(0, 6) } });
    },
  });

  // Creative results are objects, never flattened into the editable base grid.
  const creativePalette = () => bridge.getGenerationPaletteColors();
  const creativeUiPalette = () => creativePalette().map(color => ({
    code: color.code,
    hex: '#' + color.rgb.map(value => value.toString(16).padStart(2, '0')).join(''),
    name: color.name || color.code,
  }));
  let creativeOpening = null;
  const creativeTools = createCreativeToolsPanel({
    getPalette: creativeUiPalette,
    onOpenText: openCreativeText,
    onConfirm: async (result, kind) => {
      const assertCurrent = () => {
        if (bridge.isGenerating()) throw new Error('请等待生成完成后再应用');
        if (!creativeOpening || creativeOpening.revision !== gridRevision
          || creativeOpening.palette !== creativePaletteFingerprint(creativePalette())) {
          throw new Error('作品或可用色卡已改变，请关闭后重新打开创意工具');
        }
      };
      assertCurrent();
      if (kind !== 'pattern') throw new Error('请使用统一创意文字面板添加文字图层');
      const current = bridge.getResult();
      const imported = validateCreativeResult(result,creativePalette());
      const message = `将 ${imported.width} × ${imported.height} 识别图纸添加为独立图层，不改变底图；可移动、缩放、旋转与撤销。继续吗？`;
      if (!await askConfirmation(message)) throw new Error('已取消，当前作品未改变');
      assertCurrent();
      const layer=createTextLayer({text:'图纸图片',rasterGrid:imported.grid,
        x:current.width/2,y:current.height/2,
        scale:Math.max(10,Math.floor(Math.min(1,current.width/imported.width,current.height/imported.height)*100))});
      if (!commitTextObjects('CREATIVE_LAYER','添加创意图层',currentTextLayers(),[...currentTextLayers(),layer],get().editor.activeTextLayerId,layer.id)) throw new Error('图层未添加，请稍后重试');
      store.setState({editor:{tool:'text'},ui:{activePanel:'edit'}});
      notify('已添加独立图层；锁定后参与导出，底图未改变');
    },
  });
  $('#textPanel').addEventListener('click',async event=>{
    if (!event.target.closest('#ws-save-text-only')) return;
    const layer=currentTextLayers().find(item=>item.id===get().editor.activeTextLayerId);
    if (!layer) return;
    const {w,h}=gridSize();
    const palette=bridge.getGenerationPaletteColors();
    try {
      await ensureTextFontReady(layer);
      const raster=rasterizeTextCached(layer,w,h);
      const box=cellsBox(raster.cells);
      if (!box) throw new Error('请将文字移入画布');
      const blank=Array.from({length:box.height},()=>Array(box.width).fill(null));
      const shift=cells=>cells.map(({x,y})=>({x:x-box.x0,y:y-box.y0}));
      const grid=composeLockedTextGrid(blank,[{...layer,locked:true}],palette,{
        strictMissingColors:true,
        rasterize:()=>({cells:shift(raster.cells),paintLayers:raster.paintLayers?.map(group=>({...group,cells:shift(group.cells)}))})
      });
      const colors=new Map();
      let totalBeads=0;
      for (const row of grid) for (const color of row) if(color){colors.set(paletteIdOf(color),color);totalBeads++;}
      const project={format:'libms-project',version:1,projectName:'文字图纸',savedAt:new Date().toISOString(),
        canvas:{width:box.width,height:box.height},colors:[...colors.values()],stats:{usedColors:colors.size,totalBeads},
        grid:grid.map(row=>row.map(c=>c?.code??null)),gridPaletteIds:grid.map(row=>row.map(c=>c?.paletteId??null))};
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(project)],{type:'application/json'}));
      link.download='文字图纸.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    } catch(error){notify(error.message);}
  });
  const creativeEntries = document.createElement('div');
  creativeEntries.id = 'ws-creative-tools'; creativeEntries.className = 'ws-source-buttons';
  function revealTextSettings() {
    requestAnimationFrame(() => {
      if (get().editor.tool !== 'text') return;
      $('#ws-text-content')?.closest('.ws-field')?.scrollIntoView({block:'start',inline:'nearest'});
    });
  }
  function openCreativeText() {
    if (!currentTextLayers().length) addTextLayer();
    else store.setState({editor:{tool:'text',activeTextLayerId:get().editor.activeTextLayerId||currentTextLayers()[0].id},ui:{activePanel:'edit'}});
    right.classList.add('is-mobile-panel-open');
    revealTextSettings();
  }
  for (const [kind, title] of [['pattern','图纸图片识别'],['text','添加文字图层']]) {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = title;
    button.addEventListener('click', () => {
      try {
        if (bridge.isGenerating()) throw new Error('请等待生成完成后再打开创意工具');
        if (kind === 'text') { addTextLayer();return; }
        creativeOpening = {revision:gridRevision,palette:creativePaletteFingerprint(creativePalette())};
        void creativeTools.open(kind);
      } catch (error) { notify(error.message); }
    });
    creativeEntries.append(button);
  }
  $('#textPanel').before(creativeEntries);

  /* ======================== 二维码素材（独立图层） ======================== */
  // 与文字同一套模型：对象独立保存在 editor.qrLayers，画布预览与导出共用同一次栅格化。
  // 差别只有一处 —— 二维码不能「向下合并」：烧进底版就再也不能改内容了，
  // 而二维码的内容恰恰是最需要改的。锁定图层本来就会进导出，效果等同合并。
  function renderQrPanel(state = get()) {
    if (!qrPanel) return;
    const layers = state.editor.qrLayers || [];
    const active = layers.find((layer) => layer.id === state.editor.activeQrLayerId) || null;
    const { w, h } = gridSize();
    qrPanel.render({
      layers,
      activeId: active?.id || null,
      // 二维码给**全色板**，不给「图纸已用色」——它要的是高对比的黑与白，
      // 图纸已用色里常常没有合适的深色或浅色（文字面板的取色规则在这里不适用）。
      palette: editorService.getPaletteColors(),
      // 诊断与画布预览、与导出合成来自同一次栅格化（带缓存），三处必然一致。
      diagnostics: active ? qrDiagnostics(active, w, h) : null,
    });
  }
  qrPanel = new QrPanel({
    root: "#qrPanel",
    onAdd: () => { void addQrLayer(); },
    onPatch: (id, patch) => {
      if (!id) return;
      const target = currentQrLayers().find(layer => layer.id === id);
      if (target?.locked && !Object.prototype.hasOwnProperty.call(patch, "locked")) return;
      patchQrObject(id, patch);
      renderer.requestDraw();
    },
    onSelect: (id) => { store.setState({ editor: { activeQrLayerId: id, tool: "qr" } }); renderer.requestDraw(); },
    onDelete: (id) => {
      if (!id) return;
      const before = currentQrLayers().map(layer => ({ ...layer }));
      const rest = before.filter(layer => layer.id !== id);
      commitQrObjects("QR_DELETE", `删除二维码：${before.find(layer => layer.id === id)?.text || "二维码"}`, before, rest, get().editor.activeQrLayerId, rest.at(-1)?.id || null);
    },
  });

  /** 素材面板显隐：有图层就常显（方便继续编辑），没图层只在对应工具下出现。
   *  两个面板都在「选中对象」组里，同时常显会让右栏挂着两段空提示。
   *  注意上下文条是面板的**兄弟节点**（被搬到面板前面了），不会跟着一起隐藏，得单独控制 ——
   *  漏掉它就会出现「面板没了、上面还挂着一条二维码对象属性」。 */
  function syncObjectPanelVisibility(state = get()) {
    const tool = state.editor.tool;
    const showQr = Boolean((state.editor.qrLayers || []).length || tool === "qr");
    const textHost = $("#textPanel"), qrHost = $("#qrPanel"), qrContext = $("#ws-context-qr");
    if (textHost) textHost.hidden = !((state.editor.textLayers || []).length || tool === "text");
    creativeEntries.hidden = textHost?.hidden ?? true;
    if (qrHost) qrHost.hidden = !showQr;
    if (qrContext) qrContext.hidden = !showQr;
    const objectProperties=$('#ws-object-properties');
    if(objectProperties)objectProperties.hidden=Boolean(textHost?.hidden&&qrHost?.hidden);
  }

  let usageDialog = null;
  const inventoryPanel = new InventoryPanel({
    root: right.querySelector("#inventoryPanel"),
    inventory,
    getStats: getUsageStats,
    getProjectName: () => get().project.name,
    askConfirmation,
    onNotify: notify,
    onOpenUsage: (options) => usageDialog?.open(options),
  });
  inventoryPanel.mount();
  usageDialog = new UsageDialog({
    inventory,
    recognition,
    ocr,
    getStats: getUsageStats,
    getPaletteCodes: () => new Set(bridge.getPaletteColors().map((color) => color.code)),
    askConfirmation,
    onNotify: notify,
  });

  // ===================== 导入带色号的图纸（顶栏「新建 / 导入」） =====================
  // 为什么在这里构造：要用 notify / askConfirmation（都在本函数后段定义），
  // 而菜单点击处理在上面已经挂了延迟引用的 patternImportPanel。
  patternImportPanel = createPatternImportPanel({
    bridge,
    getPaletteColors: () => editorService.getPaletteColors(),
    notify,
    askConfirmation,
    getImportIdentity: () => JSON.stringify([bridge.getWorkbenchDocumentKey(), gridRevision, creativePaletteFingerprint(editorService.getPaletteColors())]),
    commitImport: createPatternImportCommit({bridge,editor:editorService,
      getIdentity:()=>JSON.stringify([bridge.getWorkbenchDocumentKey(),gridRevision,creativePaletteFingerprint(editorService.getPaletteColors())]),
      getPalette:()=>editorService.getPaletteColors(),getObjects:()=>get().editor}),
    // 导入只替换豆格，保留原参考图及撤销历史；独立对象和模板锁由事务拒绝覆盖。
    afterImport: () => {
      store.setState({
        status: { hasPattern: true, dirty: true, generationError: null },
        view: { mode: "pattern" },
        editor: {
          tool: "select", selectedCell: null, ...buildClearPalettePatch(),
          selection: null, hoveredCell: null,
        },
        ui: { exportDrawerOpen: false },
      });
      syncResizeInputs();
      viewport.fitToViewport();
    },
  });

  // ===================== 施工模式（参照 Pixler /build） =====================
  // 把图纸切成 cols×rows 个区块，一次只看一块、只放一色。
  // 区块与颜色的选择只作用在「叠加层 + editor.highlightedColor」，不写 state.grid，
  // 所以撤销栈始终干净；「颜色切换」直接复用渲染器已有的 highlightedColor 淡化能力。
  const build = { count: 1, cols: 1, rows: 1, block: 0, color: null, colors: [] };
  // 复用上面已声明的 well / layers，不要重复声明（重复会直接 SyntaxError 导致整个工作台挂不上）
  const buildOverlay = document.createElement("div");
  buildOverlay.className = "ws-build-overlay"; buildOverlay.id = "ws-build-overlay"; buildOverlay.hidden = true;
  buildOverlay.innerHTML = `<div class="ws-build-spot" id="ws-build-spot"></div>`;
  well.append(buildOverlay);
  const rulers = document.createElement("div");
  rulers.className = "ws-rulers"; rulers.id = "ws-rulers"; rulers.hidden = true;
  rulers.innerHTML = ["top", "left", "bottom", "right"].map((side) => `<div class="ws-ruler ws-ruler-${side}" id="ws-ruler-${side}"></div>`).join("");
  well.append(rulers);

  const buildActive = () => document.body.classList.contains("ws-output-preview");
  let previewReturnState = null;
  let previewReturnMobilePanelOpen = false;
  const gridSize = () => { const r = bridge.getResult(); return { w: r.width || 0, h: r.height || 0, grid: r.grid || [] }; };

  // 按图纸宽高比切块，避免出现极窄的条；块数向上取整到 cols×rows ≥ count。
  function blockLayout() {
    const { w, h } = gridSize();
    const n = Math.max(1, build.count);
    const ratio = w && h ? w / h : 1;
    let cols = Math.max(1, Math.round(Math.sqrt(n * ratio)));
    while (cols * Math.ceil(n / cols) < n) cols += 1;
    const rows = Math.ceil(n / cols);
    build.cols = cols; build.rows = rows;
    build.block = Math.min(build.block, cols * rows - 1);
    return { cols, rows, bw: Math.max(1, Math.ceil(w / cols)), bh: Math.max(1, Math.ceil(h / rows)) };
  }
  function blockRect(index = build.block) {
    const { w, h } = gridSize(); const { cols, bw, bh } = blockLayout();
    const x0 = (index % cols) * bw, y0 = Math.floor(index / cols) * bh;
    return { x0, y0, x1: Math.min(w, x0 + bw), y1: Math.min(h, y0 + bh) };
  }
  function blockColors() {
    const { grid } = gridSize(); const { x0, y0, x1, y1 } = blockRect();
    const seen = new Map();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const color = grid[y]?.[x]; if (!color) continue;
      const hit = seen.get(color.code); if (hit) hit.count += 1; else seen.set(color.code, { ...color, count: 1 });
    }
    return [...seen.values()].sort((a, b) => b.count - a.count);
  }
  // 建议块数：单块边长不超过 ~30 格时最好拼，据此给一个参考值。
  function advisedBlocks() {
    const { w, h } = gridSize(); if (!w || !h) return 1;
    return Math.max(1, Math.ceil(w / 30) * Math.ceil(h / 30));
  }

  function renderBlockMap() {
    const { cols, rows } = blockLayout();
    const map = $("#ws-block-map"); if (!map) return;
    map.style.setProperty("--ws-block-cols", String(cols));
    map.innerHTML = Array.from({ length: cols * rows }, (_, i) =>
      `<button type="button" data-ws-block-index="${i}" class="${i === build.block ? "active" : ""}" aria-label="区块 ${i + 1}">${i + 1}</button>`).join("");
    const count = $("#ws-block-count"); if (count) count.textContent = String(build.count);
    const advice = $("#ws-block-advice");
    if (advice) advice.textContent = `最佳建议 ${advisedBlocks()} 块，当前 ${cols} × ${rows}`;
  }
  function renderBlockColors() {
    build.colors = blockColors();
    const host = $("#ws-block-colors"); if (!host) return;
    host.innerHTML = build.colors.map((color, i) =>
      `<button type="button" data-ws-block-color="${esc(color.code)}" class="${color.code === build.color ? "active" : ""}" title="${esc(color.code)}，${color.count} 颗"><span style="background:${esc(color.hex)}"></span><small>${esc(color.code)}</small></button>`).join("")
      || '<p class="ws-note">当前区块没有豆子。</p>';
    const focus = $("#ws-build-focus");
    if (focus) {
      const { x0, y0, x1, y1 } = blockRect();
      focus.textContent = build.colors.length
        ? `第 ${build.block + 1} / ${build.cols * build.rows} 块，行 ${y0 + 1}–${y1} 列 ${x0 + 1}–${x1}，${build.colors.length} 色`
        : `第 ${build.block + 1} / ${build.cols * build.rows} 块，空`;
    }
  }
  function updateBuildOverlay() {
    const on = buildActive() && gridSize().grid.length;
    // Coordinates are drawn by the shared canvas renderer; never duplicate sticky DOM ticks.
    buildOverlay.hidden = !on; rulers.hidden = true;
    if (!on) return;
    const { w, h } = gridSize();
    const o = viewport.origin(), cell = o.cell;
    const { x0, y0, x1, y1 } = blockRect();
    const spot = $("#ws-build-spot");
    spot.style.left = `${o.x + x0 * cell}px`; spot.style.top = `${o.y + y0 * cell}px`;
    spot.style.width = `${(x1 - x0) * cell}px`; spot.style.height = `${(y1 - y0) * cell}px`;
  }
  function applyBuildColor(code) {
    build.color = code || null;
    // 复用渲染器已有的「高亮色淡化其余」能力，不额外写渲染代码。
    // 走 buildHighlightOnlyPatch 而不是裸写 highlightedColor：
    // 生产网格上 paletteIdOf(cell) === cell.code，两者渲染结果完全等价，
    // 但统一到 paletteId 通道后，高亮只有一套来源，不会再出现两套高亮互相盖。
    store.setState({ editor: buildHighlightOnlyPatch(build.color) });
    renderBlockColors();
  }
  function setWorkspaceMode(mode) {
    const next = mode === "build" ? "build" : "edit";
    if (next === "build" && buildActive()) return;
    if (next === "build") {
      if (!get().status.hasPattern) return;
      const state=get();
      previewReturnState=structuredClone({view:state.view,editor:state.editor,ui:{activePanel:state.ui.activePanel}});
      previewReturnMobilePanelOpen=right.classList.contains("is-mobile-panel-open");
    }
    document.body.classList.remove("ws-mode-build");
    document.body.classList.toggle("ws-output-preview", next === "build");
    if (next === "build") {
      build.block = 0; build.color = null;
      renderBlockMap(); applyBuildColor(null);
      store.setState({ ui: { activePanel: "build" },editor:{tool:"pan"},view:{mode:"pattern"} });
      right.classList.add("is-mobile-panel-open");
    } else {
      if (previewReturnState) {
        store.setState(previewReturnState);previewReturnState=null;
        right.classList.toggle("is-mobile-panel-open",previewReturnMobilePanelOpen);
      }
      build.color = null;
    }
    requestAnimationFrame(() => { updateBuildOverlay(); renderer.requestDraw(); });
  }
  $("#ws-build-return").addEventListener("click",()=>setWorkspaceMode("edit"));
  // 施工面板事件
  const handleBuildControlsClick = (event) => {
    const step = event.target.closest("[data-ws-block]");
    if (step) {
      const total = build.cols * build.rows;
      const action = step.dataset.wsBlock;
      if (action === "inc") build.count = Math.min(64, build.count + 1);
      else if (action === "dec") build.count = Math.max(1, build.count - 1);
      else if (action === "next") build.block = (build.block + 1) % total;
      else if (action === "prev") build.block = (build.block - 1 + total) % total;
      const next = blockLayout();
      $("#ws-block-count").textContent = String(build.count);
      $("#ws-block-advice").textContent = `最佳建议 ${advisedBlocks()} 块，当前 ${next.cols} × ${next.rows}`;
      renderBlockMap(); applyBuildColor(null); updateBuildOverlay(); renderer.requestDraw();
      return;
    }
    const pick = event.target.closest("[data-ws-block-index]");
    if (pick) { build.block = Number(pick.dataset.wsBlockIndex); renderBlockMap(); applyBuildColor(null); updateBuildOverlay(); renderer.requestDraw(); return; }
    const swatch = event.target.closest("[data-ws-block-color]");
    if (swatch) { applyBuildColor(swatch.dataset.wsBlockColor === build.color ? null : swatch.dataset.wsBlockColor); return; }
    const colorStep = event.target.closest("[data-ws-color]");
    if (colorStep && build.colors.length) {
      const at = build.colors.findIndex((color) => color.code === build.color);
      const dir = colorStep.dataset.wsColor === "next" ? 1 : -1;
      const next = at < 0 ? (dir > 0 ? 0 : build.colors.length - 1) : (at + dir + build.colors.length) % build.colors.length;
      applyBuildColor(build.colors[next].code);
      return;
    }
    if (event.target.closest("#ws-build-reset")) { build.count = 1; build.block = 0; $("#ws-block-count").textContent = "1"; blockLayout(); renderBlockMap(); applyBuildColor(null); updateBuildOverlay(); renderer.requestDraw(); }
  };
  right.querySelector('[data-ws-inspector="build"]').addEventListener('click', handleBuildControlsClick);

  // Move the existing controls, not copies: their original listeners and state
  // bindings stay attached, while the top row only reveals the active tool.
  const toolOptions=$("#ws-tool-options");
  const markToolOptions = state => { toolOptions.dataset.activeTool = state.editor.tool; };
  store.subscribe(markToolOptions); markToolOptions(get());
  function moveToolControls(tools,nodes){const group=document.createElement("div");group.className="ws-context-group";group.dataset.tools=tools;nodes.filter(Boolean).forEach(node=>group.append(node));toolOptions.append(group);return group;}
  $("#ws-shape-filled").closest("label").lastChild.textContent=" 形状实心（矩形 / 圆形 / 心形 / 菱形 / 五角星）";
  // 笔宽 / 擦除宽度是**两个独立的控件、两个独立的字段**：各自的 data-tools
  // 只有自己那个工具，所以同一时刻只会露面一个（同一个工具选项行里）。
  // 早先两者共用 #ws-brush-size + editor.brushSize —— 把画笔调粗再切橡皮，
  // 橡皮会被顺手带成同一个宽度，用户要的是「各自记住各自的」。
  const brushSizeContext = moveToolControls("brush",[$("#ws-brush-size").closest("label")]);
  const eraserSizeContext = moveToolControls("eraser",[$("#ws-eraser-size").closest("label")]);
  $("#ws-brush-shape").closest("label").hidden = true;
  $("#ws-ink-mode").closest("label").hidden = true;
  moveToolControls("brush",[$("#ws-pixel-perfect").closest("label")]);
  const symmetryBar = document.createElement('div'); symmetryBar.className = 'ws-toolbar-symmetry'; symmetryBar.setAttribute('role', 'group'); symmetryBar.setAttribute('aria-label', '对称绘制');
  for (const [mode, label, path] of [['vertical','左右对称','M12 3v18'],['horizontal','上下对称','M3 12h18'],['both','双向对称','M12 3v18M3 12h18']]) {
    const button = document.createElement('button'); button.type = 'button'; button.dataset.symmetryMode = mode;
    button.title = label + '，再次点击关闭；适用于画笔和擦除'; button.setAttribute('aria-label', label);
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2"/></svg>`;
    button.addEventListener('click', () => {
      hideInlineSizeSettings(); hideInlineOutlineSettings();
      const nextMode = get().editor.symmetryMode === mode ? 'none' : mode;
      if (nextMode !== 'none' && !['brush','eraser'].includes(get().editor.tool)) gridToolbar.setTool('brush');
      const select = $('#ws-symmetry-mode'); select.value = nextMode; select.dispatchEvent(new Event('change', {bubbles:true}));
      toolParametersOpen = true; toolOptions.hidden = false;
    });
    symmetryBar.append(button);
  }
  $('#gridEditorToolbar .sl-toolbar-drawing').append(symmetryBar);
  const generationShortcuts = mountGenerationToolbar({
    host: $('#gridEditorToolbar .sl-toolbar-drawing'), root: generationPanelRoot,
    backgroundRoot: $('#ws-generation-background-host'), document, MutationObserver,
  });
  // Listener installation above is complete. Keep hidden originals in their
  // delegated roots and forward SVG toolbar actions to those same controls.
  sourceLegacyControls.classList.add('ws-retired-controls');
  const sourcePreprocessHost=document.createElement('div');
  sourcePreprocessHost.className='ws-size-source-settings';
  const activateArtworkPreprocessing=()=>{
    endDrag(true);
    cropController.end(true);
    store.setState({ui:{activePanel:'edit'},view:{mode:'pattern'},reference:{adjusting:false,displayMode:'normal'}});
  };
  const artworkPreprocess=createArtworkPreprocess({
    bridge,editor:editorService,getState:get,getRevision:()=>gridRevision,notify,
    setSelection:selection=>store.setState({editor:{selection,selectedCell:null}}),
    setTool:tool=>{endDrag(true);store.setState({ui:{activePanel:'edit'},view:{mode:'pattern'},editor:{tool}});},
    onChange:()=>{
      clearTimeout(autoGenTimer);autoGenQueued=false;
      const result=bridge.getResult();
      store.setState({canvas:{width:result.width,height:result.height},status:{dirty:true,hasPattern:true}});
      viewport.fitToViewport();syncResizeInputs();updateLiveSizeUi();renderer.requestDraw();
    },
  });
  const sourcePreprocessToolbar=mountSourcePreprocessToolbar({
    host:sourcePreprocessHost,root:sourceLegacyControls,document,icon:workspaceIcon,
    activate:()=>{
      // The preprocessing session owns the cancel snapshot, not the selected
      // inspector tab. A tab change must not replace the original snapshot.
      if(!sourceEditSnapshot||sourceEditSnapshot.url!==bridge.getResult().sourceOriginalUrl)openSourcePreprocessing();
      else store.setState({ui:{activePanel:'source'},editor:{tool:'select'}});
    },
    hasSource:()=>get().status.hasSource,getRatio:()=>canonicalSource().cropRatio,
    hasArtwork:artworkPreprocess.available,artworkAPI:artworkPreprocess,activateArtwork:activateArtworkPreprocessing,notify,
    subscribe:listener=>store.subscribe(listener),
  });
  const cropArtworkButton=document.createElement('button');
  cropArtworkButton.type='button';cropArtworkButton.id='ws-crop-artwork';cropArtworkButton.className='sl-tool-button';cropArtworkButton.textContent='裁剪作品';
  cropArtworkButton.addEventListener('click',()=>{
    sourcePreprocessToolbar.setArtworkTarget();
    activateArtworkPreprocessing();
    try{artworkPreprocess.crop('free');}catch(error){notify(error.message);}
  });
  $('#gridEditorToolbar .sl-toolbar-drawing').append(cropArtworkButton);
  store.subscribe(()=>{cropArtworkButton.disabled=!artworkPreprocess.available();});
  cropArtworkButton.disabled=!artworkPreprocess.available();
  symmetryControls.classList.add('ws-inline-symmetry');
  symmetryControls.querySelector('.ws-section-title')?.remove(); symmetryControls.querySelector('.ws-note')?.remove();
  $('#ws-symmetry-mode').closest('label').hidden = true;
  for (const id of ['ws-symmetry-axis-x','ws-symmetry-axis-y']) {
    const input = $('#' + id); input.type = 'range'; input.min = '0'; input.step = '.5'; input.closest('label').classList.add('ws-symmetry-axis-slider');
    const output = document.createElement('output'); output.id = id + '-value'; input.before(output);
  }
  const centerSymmetry = document.createElement('button'); centerSymmetry.type = 'button'; centerSymmetry.className = 'ws-symmetry-center'; centerSymmetry.title = '对称轴回到作品中心'; centerSymmetry.setAttribute('aria-label', centerSymmetry.title);
  centerSymmetry.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  centerSymmetry.addEventListener('click', () => store.setState({editor:{symmetryAxisX:null,symmetryAxisY:null}})); symmetryControls.append(centerSymmetry);
  const symmetryParameterGroup = moveToolControls('brush eraser',[symmetryControls]);
  const syncSymmetryToolbar = (state = get()) => {
    const mode = state.editor.symmetryMode || 'none', result = bridge.getResult();
    for (const button of symmetryBar.children) { button.setAttribute('aria-pressed', String(button.dataset.symmetryMode === mode)); button.disabled = !state.status.hasPattern; }
    symmetryControls.hidden = mode === 'none';
    for (const [axis, size, field] of [['x',result.width,'symmetryAxisX'],['y',result.height,'symmetryAxisY']]) {
      const input = $('#ws-symmetry-axis-' + axis); input.closest('label').hidden = axis === 'x' ? !['vertical','both'].includes(mode) : !['horizontal','both'].includes(mode);
      input.max = String(Math.max(0, size - 1));
      input.value = String(Number.isFinite(state.editor[field]) ? state.editor[field] : (size - 1) / 2);
      $('#ws-symmetry-axis-' + axis + '-value').textContent = input.value;
    }
  };
  store.subscribe(syncSymmetryToolbar); syncSymmetryToolbar();
  const inlineOutline = document.createElement('div'); inlineOutline.className = 'ws-inline-outline'; inlineOutline.hidden = true; inlineOutline.append(outlineControls); toolOptions.append(inlineOutline);
  const outlineToolbarButton = document.createElement('button'); outlineToolbarButton.type = 'button'; outlineToolbarButton.id = 'ws-toolbar-outline'; outlineToolbarButton.className = 'sl-tool-button'; outlineToolbarButton.title = '描边设置'; outlineToolbarButton.setAttribute('aria-label', '描边');
  outlineToolbarButton.innerHTML = '<span class="sl-tool-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="8" y="8" width="8" height="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2 2"/></svg></span><span class="sl-tool-label">描边</span>';
  // 初始态必须是显式的 "false"：别处（找功能 →「描边」）靠 aria-pressed 判断面板是否已展开，
  // 读到 null 时会多切一次把面板又收起来。
  outlineToolbarButton.setAttribute('aria-pressed', 'false');
  symmetryBar.before(outlineToolbarButton);
  outlineToolbarButton.addEventListener('click', () => {
    if (!inlineOutline.hidden) { hideInlineOutlineSettings(); return; }
    hideInlineSizeSettings(); gridToolbar.setTool('select'); inlineOutline.hidden = false; toolOptions.dataset.settings = 'outline'; toolParametersOpen = true; toolOptions.hidden = false;
    outlineToolbarButton.setAttribute('aria-pressed', 'true');
  });
  function hideInlineOutlineSettings() {
    const inline = toolOptions.querySelector('.ws-inline-outline'); if (!inline || inline.hidden) return;
    inline.hidden = true; if (toolOptions.dataset.settings === 'outline') delete toolOptions.dataset.settings;
    $('#ws-toolbar-outline').setAttribute('aria-pressed', 'false'); store.setState({editor:{outlinePreview:null}}); renderer.requestDraw();
  }
  moveToolControls("rect ellipse heart diamond star",[$("#ws-shape-filled").closest("label")]);
  moveToolControls("wand",[$("#ws-wand-tolerance").closest("label")]);
  $("#ws-context-selection-type").addEventListener("change",event=>gridToolbar.setTool(event.target.value));
  selectionButtons.addEventListener('click',event=>{const button=event.target.closest('[data-selection-tool]');if(button)gridToolbar.setTool(button.dataset.selectionTool);});
  shapeButtons.addEventListener('click',event=>{const button=event.target.closest('[data-tool]');if(button)gridToolbar.setTool(button.dataset.tool);});
  // 取色来源按钮组同样要接上真正的工具切换。全局那个 capture 监听只负责「展开哪个菜单」，
  // 它不会 setTool —— 漏掉这一行时按钮点得动、菜单也开着，但工具纹丝不动（探针抓到过）。
  dropperButtons.addEventListener('click',event=>{const button=event.target.closest('[data-tool]');if(button)gridToolbar.setTool(button.dataset.tool);});
  // Text content and object settings live together in the left inspector.
  $("#ws-context-text-properties").remove();
  $("#textPanel").before($("#ws-context-text"));
  // 二维码的上下文条同样挪到它自己的面板上方，两个素材面板保持同构。
  $("#qrPanel").before($("#ws-context-qr"));
  const toolNames={brush:"画笔",eraser:"橡皮擦",fill:"油漆桶",text:"文字",qr:"二维码",pan:"移动",eyedropper:"吸管",line:"直线",rect:"矩形",ellipse:"椭圆",heart:"心形",diamond:"菱形",star:"五角星",path:"路径",region:"矩形选区",wand:"相近色选择",same:"同色选择",connected:"连续区域",select:"选择",bead:"单豆"};
  toolNames.lasso='涂选'; toolNames['closed-lasso']='闭合套索'; toolNames['selection-move']='移动选区'; toolNames['reference-eyedropper']='参考图取色'; toolNames['source-eyedropper']='原图取色';
  function syncToolOptions(state){const tool=state.editor.tool;$("#ws-context-tool-label").textContent=toolNames[tool]||"工具";toolOptions.querySelectorAll("[data-tools]").forEach(group=>{const tools=group.dataset.tools.split(" ");group.hidden=group.dataset.menu?openToolMenu?group.dataset.menu!==openToolMenu:!tools.includes(tool):!tools.includes(tool);});toolOptions.querySelectorAll('[data-tool-menu]').forEach(button=>button.setAttribute('aria-expanded',String(button.dataset.toolMenu===openToolMenu)));if(["select","region","lasso","closed-lasso","selection-move","reference-eyedropper","same","connected","wand"].includes(tool))$("#ws-context-selection-type").value=tool;selectionButtons.querySelectorAll('[data-selection-tool]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.selectionTool===tool)));$('#ws-shape-buttons').querySelectorAll('[data-tool]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.tool===tool)));$('#ws-dropper-buttons')?.querySelectorAll('[data-tool]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.tool===tool)));const active=state.editor.textLayers?.find(layer=>layer.id===state.editor.activeTextLayerId);$("#ws-context-text-summary").textContent=active?`${active.text||"空文字"}`:"添加或选择文字对象";const activeQr=state.editor.qrLayers?.find(layer=>layer.id===state.editor.activeQrLayerId);$("#ws-context-qr-summary").textContent=activeQr?`${activeQr.text||"空内容"}`:"添加或选择二维码对象";}
  const priorToolGroup=$("#ws-tool-details").closest(".ws-editor-group");priorToolGroup.querySelector(".ws-section-title").textContent="操作设置";$("#ws-tool-details").hidden=true;

  // Canonical usage retains one index and one strip; only its DOM location moves.
  const usageBand=$("#ws-canvas-stats");usageBand.classList.add("ws-usage-band");
  // 「已使用颜色 N 种 / M 颗」和搬到下面的配色清单是同一组数字，不再重复显示。
  // 节点保留（paint 仍在写 #ws-stats-colors/#ws-stats-beads），只是不再露面。
  const usageTotals=document.createElement("div");usageTotals.className="ws-usage-totals";while(usageBand.firstChild)usageTotals.append(usageBand.firstChild);usageTotals.hidden=true;
  // 「配色清单」整块从右栏搬到底栏最左侧：品牌/系列 + 种颜色/颗拼豆 + 图纸尺寸/实物尺寸。
  // 横排后一行就够，右栏因此腾出整块高度留给选色与参考图。
  const usageSummaryInline=document.createElement("div");usageSummaryInline.className="ws-usage-summary-inline";usageSummaryInline.id="ws-usage-summary-inline";
  usageSummaryInline.append(paletteSummary.querySelector('.ws-summary-palette'),paletteSummary.querySelector('.ws-summary-totals'),paletteSummary.querySelector('#ws-summary-specs'));
  const usageSearch=$("#ws-usage-search");
  const usageBandTools=document.createElement("div");usageBandTools.className="ws-usage-band-tools";usageBandTools.append($(".ws-usage-sort"),usageSearch);
  // 排序组（数量/色号/色相）移到色块条下方；筛选框撤掉 —— 节点保留，输入监听不动，只是不显示。
  // 顺序要紧：usageBandTools 此刻还是游离节点，一旦 append 进去，$()（= wrap.querySelector）
  // 就再也找不到它了，下一行再查会拿到 null，hidden 静默不生效。
  if(usageSearch)usageSearch.hidden=true;
  usageBand.append(usageSummaryInline,usageTotals,$("#ws-usage-strip"),usageBandTools,$("#ws-usage-similar-list"));
  // 单豆直径暂时用不到：隐藏（select 本身保留，实物尺寸换算仍读它的值）。
  const beadSizeField=$('#ws-bead-size')?.closest('label');if(beadSizeField)beadSizeField.hidden=true;
  viewBar.prepend($('#ws-usage-actions'));
  // Artwork statistics belong to the bottom-left dock, not beside the color strip.
  viewBar.prepend(usageSummaryInline);
  // The dock spans the window but the color strip begins after the inspector/tool rail.
  let usageAlignmentPending=false;
  const alignUsageActions=()=>{
    if(usageAlignmentPending)return;
    usageAlignmentPending=true;
    requestAnimationFrame(()=>{
    usageAlignmentPending=false;
    const strip=$('#ws-usage-strip'),swatch=strip.querySelector('.ws-swatch');
    const target=strip.getBoundingClientRect().left+(swatch?swatch.getBoundingClientRect().left-swatch.closest('.ws-usage-card').getBoundingClientRect().left:0);
    const value=`${Math.max(0,target-viewBar.getBoundingClientRect().left)}px`;
    if(viewBar.style.getPropertyValue('--ws-usage-align')!==value)viewBar.style.setProperty('--ws-usage-align',value);
    });
  };
  const usageAlignmentObserver=new ResizeObserver(alignUsageActions);
  usageAlignmentObserver.observe($('#ws-canvas-stats'));usageAlignmentObserver.observe(viewBar);
  new MutationObserver(alignUsageActions).observe($('#ws-usage-strip'),{childList:true});
  window.addEventListener('resize',alignUsageActions);requestAnimationFrame(alignUsageActions);
  const dockViewSettings=document.createElement('div');dockViewSettings.className='ws-dock-view-settings';
  dockViewSettings.append(viewBar.querySelector('.ws-view-modes'),viewBar.querySelector('.ws-view-toggles'));
  viewBar.append(dockViewSettings);
  paletteSummary.querySelector('.ws-summary-filter').hidden = true;
  $('#ws-summary-usage').hidden = true;
  $('#ws-project-meta').hidden = true;
  $("#ws-canvas-hint").classList.add("ws-canvas-secondary-hint");

  const outputMenu=document.createElement("details");outputMenu.className="ws-output-menu";outputMenu.id="ws-output-menu";
  outputMenu.innerHTML='<summary class="ws-button">保存与导出</summary><div class="ws-output-menu-list"><button type="button" id="ws-output-preview">施工图预览</button><button type="button" id="ws-output-a4">A4 纸张分页（图片）</button><button type="button" id="ws-output-boards">104×104 豆板分割（ZIP）</button></div>';
  const outputItems=outputMenu.querySelector(".ws-output-menu-list");outputItems.prepend($("#ws-save-project"),$("#ws-export"));top.append(outputMenu);
  $("#ws-making").hidden=true;
  // ===================== 阶段 1：简洁工作台 =====================
  // ① 左右面板独立折叠。只翻 class + 记忆：列宽由 CSS :has() 驱动
  //    （workspace.css「阶段 1」区段）。收起后**仅在 FIT 模式**重新适配 ——
  //    MANUAL 模式下用户刚调好的缩放不该被折叠动作重置（用户规格第 4 节）。
  const bindPanelCollapse = (panel, storageKey, label, iconName=null) => {
    if (!panel) return null;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'ws-panel-collapse';
    if(iconName){button.innerHTML=workspaceIcon(iconName);button.querySelector('svg')?.setAttribute('aria-hidden','true');}
    // 折叠/展开后的重适配必须【同步】生效，不能等 rAF：
    // rAF 在标签页后台化时会停摆（无头验收环境同样会帧饥饿），等帧的话
    // 用户折叠侧栏后缩放停在旧值，回来看到的是「画布扩大了但图没变大」。
    // 唯一例外是挂载时的初始 restore —— 那时布局未定，交给下一帧 +
    // ResizeObserver 兜底，避免挂载过程中途写 store。
    let mounted = false;
    const sync = (collapsed) => {
      panel.classList.toggle('is-collapsed', collapsed);
      if(panel.classList.contains('ws-palette-summary'))panel.classList.toggle('is-mobile-summary-open',!collapsed);
      if(panel.classList.contains('ws-parameter-inspector'))panel.classList.toggle('is-mobile-panel-open',!collapsed);
      if(!iconName)button.textContent = collapsed ? '›' : '‹';
      const hint = collapsed ? `展开${label}` : `收起${label}`;
      button.setAttribute('aria-label', hint); button.setAttribute('aria-expanded', String(!collapsed)); button.title = hint;
      try { localStorage.setItem(storageKey, collapsed ? '1' : '0'); } catch {}
      if (mounted) {
        // MANUAL 模式下用户刚调好的缩放不该被折叠重置（用户规格第 4 节）。
        // 异常一律 console.error 露出——以前 try/catch 静默吞掉，重适配坏了没人知道。
        try { if (viewport?.zoomMode === 'fit') viewport?.fitToViewport?.(); } catch (error) { console.error('[workspace] 折叠后适应窗口失败', error); }
      } else {
        mounted = true;
        requestAnimationFrame(() => { try { if (viewport?.zoomMode === 'fit') viewport?.fitToViewport?.(); } catch (error) { console.error('[workspace] 初始折叠态适应窗口失败', error); } });
      }
    };
    button.addEventListener('click', () => sync(!panel.classList.contains('is-collapsed')));
    try { sync(localStorage.getItem(storageKey) === '1'); } catch { sync(false); }
    return { button, setCollapsed: sync };
  };
  const paletteCollapse = bindPanelCollapse(paletteSummary, 'libms.workspace.palette.collapsed', '左侧色板','panelLeft');
  if(paletteCollapse){paletteCollapse.button.id='ws-toggle-palette-panel';top.prepend(paletteCollapse.button);}
  const taskPanel = $('.ws-inspector');
  const taskCollapse = bindPanelCollapse(taskPanel, 'libms.workspace.task.collapsed', '任务面板','panelRight');
  const taskPanelHead=taskPanel?.querySelector('.ws-inspector-head');
  if(taskPanelHead&&taskCollapse){taskPanelHead.hidden=false;taskCollapse.button.id='ws-toggle-task-panel';top.append(taskCollapse.button);}
  // ⑤ 专注模式：左右栏一起收、画布全宽，与单栏折叠共用同一套列宽机制
  //    （body.ws-focus-mode 在 CSS 里把两列压到 0）。快照记录进入前的两栏
  //    状态，退出时逐个还原；状态持久化，刷新后仍在专注模式。
  //    快捷键：F 开关、Esc 退出。
  const FOCUS_STORAGE_KEY = 'libms.workspace.focus.mode';
  let focusSnapshot = null;
  const setFocusMode = (active) => {
    if (active === document.body.classList.contains('ws-focus-mode')) return;
    document.body.classList.toggle('ws-focus-mode', active);
    if (active) {
      focusSnapshot = {
        palette: paletteSummary?.classList.contains('is-collapsed') || false,
        task: taskPanel?.classList.contains('is-collapsed') || false,
      };
      paletteCollapse?.setCollapsed(true);
      taskCollapse?.setCollapsed(true);
    } else {
      const snapshot = focusSnapshot || { palette: false, task: false };
      focusSnapshot = null;
      paletteCollapse?.setCollapsed(snapshot.palette);
      taskCollapse?.setCollapsed(snapshot.task);
    }
    try { localStorage.setItem(FOCUS_STORAGE_KEY, active ? '1' : '0'); } catch {}
    focusToggle.setAttribute('aria-pressed', String(active));
    // 不需要在这里再补一次 fitToViewport：setCollapsed 内部的 rAF 已经按模式收口。
  };
  const focusToggle = document.createElement('button');
  focusToggle.type = 'button'; focusToggle.className = 'ws-focus-toggle'; focusToggle.id = 'ws-focus-toggle';
  focusToggle.textContent = '专注'; focusToggle.setAttribute('aria-pressed', 'false');
  focusToggle.title = '专注模式：收起左右面板，画布全宽（F / Esc）';
  focusToggle.addEventListener('click', () => setFocusMode(!document.body.classList.contains('ws-focus-mode')));
  for(const panelCollapse of [paletteCollapse,taskCollapse])panelCollapse?.button.addEventListener('click',event=>{if(document.body.classList.contains('ws-focus-mode')){event.stopImmediatePropagation();setFocusMode(false);panelCollapse.setCollapsed(false);}},true);
  try { if (localStorage.getItem(FOCUS_STORAGE_KEY) === '1') setFocusMode(true); } catch {}
  // ② 底栏「当前工具」：与统计行同级的 11px 小字，紧跟「C06 · N 颗」右侧（同一行内）。
  const dockTool = document.createElement('span');
  dockTool.id = 'ws-dock-tool';
  const dockSettings = viewBar.querySelector('.ws-dock-view-settings');
  if (dockSettings) viewBar.insertBefore(dockTool, dockSettings); else viewBar.append(dockTool);
  // ③ 缩放控件从顶栏移到底栏：比例属于画布状态，顶栏只留「工具 + 历史」。
  //    注意别叫 zoomControls —— 那个名字已被 ZoomControls 实例占用（L1295）。
  const zoomControlsNode = topControls.querySelector('#zoomControls');
  if (zoomControlsNode && dockSettings) viewBar.insertBefore(zoomControlsNode, dockSettings);
  // 专注开关挨着缩放控件放：两者都是「画布视口」维度的控制。
  if (dockSettings) viewBar.insertBefore(focusToggle, dockSettings); else viewBar.append(focusToggle);
  // ④ 「更多工具」整块已删除（用户 2026-10-16 决策）。区里每一项都找到了更好的落点，
  //    没有任何一项在这里是唯一入口：
  //      单豆     → 「选择方式」的单格查看 + 工具选项行的「单格落色」
  //      对称绘制 → 工具条里的对称按钮组（ws-toolbar-symmetry）
  //      外轮廓描边 → 工具条的「描边」按钮 + 它展开的工具选项行面板（原来这个快捷项
  //                  只切到右栏编辑面板，用户点了以为坏了 —— 是假按钮）
  //      原图取色 → 取色工具的二级选项（图纸取色 / 原图取色），见下方 dropper 组
  //    同一件事不该有两个入口，也就不再需要 extended 变体的工具条实例。
  $("#ws-output-preview").addEventListener("click",()=>{outputMenu.open=false;drawer.classList.remove('open');store.setState({ui:{exportDrawerOpen:false}});setWorkspaceMode("build");});
  $("#ws-output-a4").addEventListener("click",async()=>{outputMenu.open=false;if(!get().status.hasPattern){notify("请先创建或打开图纸。");return;}try{await bridge.downloadA4Pages?.();}catch(error){notify(error.message);}});
  $("#ws-output-boards").addEventListener("click",async()=>{outputMenu.open=false;if(!get().status.hasPattern){notify("请先创建或打开图纸。");return;}try{await exportV2.boards({showCodes:$("#ws-board-codes").checked,showGrid:$("#ws-board-grid").checked,mirror:$("#ws-export-mirror").value});}catch(error){notify(error.message);}});
  const editActions=document.createElement("details");editActions.className="ws-output-menu";editActions.id="ws-edit-actions";editActions.innerHTML='<summary class="ws-button">编辑操作</summary><div class="ws-output-menu-list"></div>';right.querySelector('[data-ws-inspector="edit"]').append(editActions);
  const exteriorEditButton=document.createElement("button");exteriorEditButton.type="button";exteriorEditButton.id="ws-edit-remove-exterior";exteriorEditButton.textContent="去除外围底色";editActions.querySelector(".ws-output-menu-list").append(exteriorEditButton);
  const editCommandEntries=[['裁剪作品','ws-crop-artwork'],['复制','ws-copy-selection'],['剪切','ws-cut-selection'],['粘贴','ws-paste-selection'],['取消选择','ws-clear-selection'],['全选','ws-select-all'],['反选','ws-invert-selection']];
  for(const [label,id]of editCommandEntries){const command=document.createElement('button');command.type='button';command.textContent=label;command.dataset.editCommand=id;command.addEventListener('click',()=>{const original=$('#'+id);if(original&&!original.disabled)original.click();});editActions.querySelector('.ws-output-menu-list').append(command);}
  editActions.addEventListener('toggle',()=>{if(editActions.open)editActions.querySelectorAll('[data-edit-command]').forEach(button=>{button.disabled=$('#'+button.dataset.editCommand)?.disabled!==false;});});
  exteriorEditButton.addEventListener("click",()=>{editActions.open=false;if(buildActive())setWorkspaceMode("edit");removeExteriorBackground();});
  // Four work areas expose existing panels; the grid, history and viewport remain
  // the same objects. activePanel remains the single source of panel selection.
  function openWorkspacePanel(panel){if(buildActive())setWorkspaceMode('edit');store.setState({ui:{activePanel:panel,exportDrawerOpen:false},...(['color','edit','check'].includes(panel)&&get().view.mode==='blocks'?{view:{mode:'pattern'}}:{})});drawer.classList.remove('open');right.classList.add('is-mobile-panel-open');}
  const exportNow=document.createElement('button');exportNow.type='button';exportNow.id='ws-export-now';exportNow.className='ws-button ws-button-primary';exportNow.textContent='导出作品';
  const openExportDrawer=()=>{surfaces.open('output');store.setState({ui:{exportDrawerOpen:true}});drawer.classList.add('open');refreshPosterPreview();};
  exportNow.addEventListener('click',openExportDrawer);
  top.querySelector('.ws-project-menu').after(exportNow);
  const projectInfoButton=document.createElement('button');projectInfoButton.type='button';projectInfoButton.className='ws-section-toggle';projectInfoButton.innerHTML=`${workspaceIcon('chevD')}<span>作品信息</span>`;projectInfoButton.id='ws-project-info';
  projectInfoButton.querySelector('svg')?.setAttribute('aria-hidden','true');
  const projectInfo = document.createElement('section'); projectInfo.className = 'ws-project-information';
  projectInfo.innerHTML = '<label class="ws-field">创作者<input id="ws-project-creator" maxlength="60" placeholder="填写创作者昵称" aria-label="创作者昵称"></label>';
  projectInfo.prepend(projectInfoButton);
  const projectNameField=document.createElement('label');projectNameField.className='ws-field';projectNameField.append(document.createTextNode('作品名称'),$('#ws-project-name'));projectInfoButton.after(projectNameField);
  const projectInfoBody = document.createElement('div'); projectInfoBody.className = 'ws-project-information-body'; projectInfoBody.hidden = true;
  // 作品信息进【内容列】，不是右栏本身：右栏现在是一条「最左侧透明度条 + 内容列」的横向两栏，
  // 直接 prepend 到右栏会让作品信息变成并排的一列（实测被挤成 58px 宽，输入框没法用）。
  // 放进内容列后它保持原来的整幅宽度，也跟着内容一起滚动。
  projectInfoBody.append(projectNameField,projectInfo.querySelector('#ws-project-creator').closest('label'),projectPanel); projectInfo.append(projectInfoBody); paletteContent.prepend(projectInfo);
  projectInfoButton.setAttribute('aria-expanded','false');
  projectInfoButton.addEventListener('click',()=>{projectInfoBody.hidden=!projectInfoBody.hidden;projectInfoButton.setAttribute('aria-expanded',String(!projectInfoBody.hidden));});
  // 创作者默认署名（用户 2026-10-16 决策）：文档没有署名时预填「氪憩鞡丨时里白」，
  // 用户填过的值、以及工程文件里带出来的值一律不覆盖。
  // 为什么必须挂在 subscribe 里兜底、而不是挂载时写一次：新建空白板 / 导入图片 / 打开现成图纸 /
  // 重置（app.js 的 4 处新建路径）都会把 documentState.creator 清成 ""，而且 app.js 经 Proxy
  // 写入**不会**通知本 adapter（见 state/project-store.js 的 setState 注释）——
  // 只写一次的话，下一次 adapter setState 重新读快照就把输入框改回空串了。
  // 「用户主动清空」必须与「新文档没署名」区分开，否则输入框永远清不掉：用 input 事件做会话级标记。
  const DEFAULT_CREATOR = '氪憩鞡丨时里白';
  let creatorClearedByUser = false;
  const syncCreatorField = () => {
    const input = $('#ws-project-creator');
    const creator = get().project.creator || '';
    if (creator) { creatorClearedByUser = false; input.value = creator; return; }
    if (creatorClearedByUser) { input.value = ''; return; }
    // 没署名、也不是用户清空的 → 回到默认署名。这次 setState 会再进一次本函数，
    // 那时 creator 已非空，直接落到上面的分支 —— 不会递归。
    store.setState({ project: { creator: DEFAULT_CREATOR } });
  };
  $('#ws-project-creator').addEventListener('input',event=>{
    creatorClearedByUser = event.target.value === '';
    store.setState({project:{creator:event.target.value},status:{dirty:true}});
  });
  store.subscribe(()=>{if(document.activeElement!==$('#ws-project-creator'))syncCreatorField();});
  syncCreatorField();

  const checkPanel=right.querySelector('[data-ws-inspector="check"]');
  const diagnosticsStart=[...colorInspector.children].find(node=>node.classList.contains('ws-section-title')&&node.textContent==='低频颜色');
  const diagnosisGroup=document.createElement('section');diagnosisGroup.id='ws-check-tools';
  let diagnosticNode=diagnosticsStart;while(diagnosticNode){const next=diagnosticNode.nextSibling;diagnosisGroup.append(diagnosticNode);diagnosticNode=next;}
  checkPanel.prepend(diagnosisGroup);
  checkPanel.setAttribute('data-ws-no-disclosure','');
  for(const node of [...checkPanel.children])if(node!==diagnosisGroup)node.classList.add('ws-retired-controls');
  // Color replacement remains accessible independently of hidden quantization.
  moveToStep('10',colorInspector);
  // The report remains available to background diagnostics; only structural
  // diagnosis is presented. Inventory storage and its listeners are untouched.
  $('#ws-check-results').classList.add('ws-retired-controls');
  [...checkPanel.children].find(node=>node.classList.contains('ws-section-title')&&node.textContent==='真实检查结果')?.classList.add('ws-retired-controls');
  right.querySelector('[data-ws-inspector="material"]').classList.add('ws-retired-controls');
  // The inspection card presents structural diagnostics only. Retain live
  // controls for services/tests, but do not expose repair/usage/build panels.
  // Object properties remain a live tool surface outside inspection, rather
  // than disappearing with the old edit panel that used to own their nodes.
  const objectProperties=$('#textPanel').closest('.ws-editor-group');
  objectProperties.id='ws-object-properties';inspectorScroll.append(objectProperties);
  syncObjectPanelVisibility();
  for(const panel of ['edit','build'])right.querySelector(`[data-ws-inspector="${panel}"]`)?.classList.add('ws-retired-controls');
  let showStructural=false;
  for(const node of [...diagnosisGroup.children]){
    if(node.classList.contains('ws-section-title'))showStructural=node.textContent==='结构诊断';
    if(!showStructural||node.id==='ws-inspection')node.classList.add('ws-retired-controls');
  }
  const rampHeading=[...colorInspector.children].find(node=>node.classList.contains('ws-section-title')&&node.textContent==='色阶');
  let rampNode=rampHeading;
  while(rampNode){const next=rampNode.nextSibling;steps.get('9').append(rampNode);rampNode=next;}
  $('#ws-ramp-size').closest('label').classList.add('ws-retired-controls');
  // Keep the canonical ramp-size setting; 5 is the existing editor default.
  const fixedRamp = bindFiveLevelRamp({
    getSize: () => get().editor.rampSize,
    subscribe: listener => store.subscribe(listener),
    normalize: () => {
      $('#ws-ramp-size').value='5';
      $('#ws-ramp-size').dispatchEvent(new Event('change',{bubbles:true}));
    },
  });
  paletteSummary.querySelector('h2')?.classList.add('ws-retired-controls');
  $('#ws-summary-usage').classList.add('ws-retired-controls');
  paletteSummary.querySelector('.ws-summary-filter')?.classList.add('ws-retired-controls');

  const selectionActionBar=document.createElement('div');selectionActionBar.id='ws-selection-actionbar';selectionActionBar.className='ws-selection-actionbar';selectionActionBar.hidden=true;
  selectionActionBar.innerHTML='<strong></strong><button type="button" id="ws-selection-use-current" disabled>换为当前色</button><button type="button" id="ws-selection-open-color">换色</button>';
  ['ws-selection-move','ws-copy-selection','ws-cut-selection','ws-paste-selection','ws-erase-selection','ws-clear-selection'].forEach(id=>selectionActionBar.append($('#'+id)));
  const cropSelectionButton=document.createElement('button');
  cropSelectionButton.type='button';cropSelectionButton.id='ws-crop-selection';cropSelectionButton.textContent='保留选区';
  cropSelectionButton.title='裁掉选区以外的图纸，支持撤销';
  cropSelectionButton.addEventListener('click',()=>{
    activateArtworkPreprocessing();
    try{artworkPreprocess.cropSelection();}catch(error){notify(error.message);}
  });
  const syncCropSelection=()=>{const selection=get().editor.selection;cropSelectionButton.disabled=!artworkPreprocess.available()||!selection||Boolean(selection.mask);};
  selectionActionBar.append(cropSelectionButton);store.subscribe(syncCropSelection);syncCropSelection();
  const localRecolorPanel = document.createElement("section");
  localRecolorPanel.className = "ws-step-card";
  localRecolorPanel.id = "ws-local-recolor";
  localRecolorPanel.setAttribute("data-ws-no-disclosure", "");
  localRecolorPanel.hidden = true;
  localRecolorPanel.innerHTML = '<h2>局部换色</h2><div class="ws-selection-actions"><button type="button" id="ws-local-recolor-close">关闭</button></div>';
  const localRecolorInput = $("#ws-current-color-target");
  const localRecolorActions = localRecolorPanel.querySelector(".ws-selection-actions");
  localRecolorActions.before(localRecolorInput.closest("label"), $("#ws-current-color-impact"), localRecolorToggle.closest("label"));
  localRecolorActions.prepend($("#ws-selection-color-replace"));
  inspectorScroll.prepend(localRecolorPanel);
  const closeLocalRecolor = () => {
    if (localRecolorPanel.hidden) return;
    localRecolorScope = null;
    localRecolorToggle.checked = false;
    localRecolorPanel.hidden = true;
    renderer.requestDraw();
  };
  $("#ws-local-recolor-close").addEventListener("click", closeLocalRecolor);
  store.subscribe((state) => {
    if (!state.status.hasPattern || state.ui.activePanel !== "color" || (!state.editor.selection && !state.editor.selectedCell)) closeLocalRecolor();
  });
  well.before(selectionActionBar);
  $("#ws-selection-open-color").addEventListener("click", () => {
    if (document.body.classList.contains("ws-focus-mode")) setFocusMode(false);
    if (right.classList.contains("is-collapsed")) taskCollapse?.setCollapsed(false);
    openWorkspacePanel("color");
    localRecolorPanel.hidden = false;
    localRecolorInput.focus();
  });
  $('#ws-selection-use-current').addEventListener('click',()=>{
    const selection=get().editor.selection,target=currentPaletteId();
    if(!selection||!target||!editorService.resolveColor(target))return;
    if(editorService.recolorSelection(selection,target))store.setState({editor:buildActivateColorPatch(target,paletteColors(),{highlight:false})});
  });
  // 参考图调整态浮动工具条（用户 2026-10-16 决策：不进右栏）——画布底部居中，
  // 与顶部选区浮动条错开不重叠。节点全部从右栏隐藏组搬家（监听与状态零改动）：
  //   缩放滑杆 #ws-ref-scale + 读数、适配 #ws-ref-fit、恢复默认 #ws-ref-reset，
  // 外加一个「完成」退出调整态。可见性在 syncReferenceUi 里按 adjusting 同步。
  const refAdjustBar=document.createElement('div');refAdjustBar.id='ws-ref-adjustbar';refAdjustBar.className='ws-ref-adjustbar';refAdjustBar.hidden=true;
  refAdjustBar.innerHTML='<span class="ws-ref-adjustbar-hint">拖动参考图移动位置</span>';
  const refScaleLabel=referenceGroup?.querySelector('#ws-ref-scale')?.closest('label');
  if(refScaleLabel){
    if(refScaleLabel.firstChild?.nodeType===3)refScaleLabel.firstChild.textContent='缩放';
    refScaleLabel.classList.add('ws-ref-adjustbar-field');
    refAdjustBar.append(refScaleLabel);
  }
  const refFitLabel=referenceGroup?.querySelector('#ws-ref-fit')?.closest('label');
  if(refFitLabel){
    if(refFitLabel.firstChild?.nodeType===3)refFitLabel.firstChild.textContent='适配';
    refFitLabel.classList.add('ws-ref-adjustbar-field');
    refAdjustBar.append(refFitLabel);
  }
  // 「对齐作品」= 一键把参考图拉伸成作品大小并归零位置（fit:stretch + offset 0 + scale 1）。
  // 用户诉求原话：「参考图是否可以自动和作品对齐大小」—— 光给一个下拉档位不够直接，
  // 调整态下最想干的事就是「让它跟作品一样大」，所以给一个按钮。
  const refAlignButton=document.createElement('button');
  refAlignButton.type='button';refAlignButton.id='ws-ref-align-artwork';refAlignButton.className='ws-button';refAlignButton.textContent='对齐作品';
  refAlignButton.title='把参考图拉伸成作品大小并回到原位（允许长宽比变形）';
  refAlignButton.addEventListener('click',()=>store.setState({reference:{fit:'stretch',offsetX:0,offsetY:0,scale:1}}));
  refAdjustBar.append(refAlignButton);
  const refResetButton=$('#ws-ref-reset');
  if(refResetButton){
    refResetButton.classList.add('ws-button');
    refResetButton.textContent='恢复默认';
    refAdjustBar.append(refResetButton);
  }
  const refDoneButton=document.createElement('button');
  refDoneButton.type='button';refDoneButton.className='ws-button ws-button-primary';refDoneButton.textContent='完成';
  refDoneButton.addEventListener('click',()=>store.setState({reference:{adjusting:false}}));
  refAdjustBar.append(refDoneButton);
  well.before(refAdjustBar);
  // 框选之后最顺手的动作其实是「把这块挪个位置」—— 换色/复制/剪切都在这里，
  // 移动却只能去工具条的二级菜单里找。这里补一个直达入口，切到 selection-move
  // 之后在画布上拖选区即可（选区**不释放**：移动的前提就是还留着那块掩码）。
  $('#ws-selection-move').addEventListener('click',()=>gridToolbar.setTool('selection-move'));
  const singleCellOption=document.createElement('button');singleCellOption.type='button';singleCellOption.textContent='单格落色';singleCellOption.addEventListener('click',()=>gridToolbar.setTool('bead'));
  moveToolControls('brush bead',[singleCellOption]);
  // Expose short option sets but retain each original change handler and state owner.
  const flatOptionGroups=[];
  for(const select of toolOptions.querySelectorAll('select')){
    if(select.id==='ws-symmetry-mode')continue;
    if(select.options.length<2||select.options.length>5)continue;
    const row=document.createElement('div');row.className='ws-flat-options';row.setAttribute('role','group');row.setAttribute('aria-label',select.closest('label')?.childNodes[0]?.textContent.trim()||'工具选项');
    for(const option of select.options){const button=document.createElement('button');button.type='button';if(select.id==='ws-brush-shape'){button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${option.value==='round'?'<circle cx="12" cy="12" r="7"/>':'<rect x="5" y="5" width="14" height="14"/>'}</svg>`;button.title=option.textContent+'笔触';button.setAttribute('aria-label',button.title);}else button.textContent=option.textContent;button.dataset.value=option.value;button.addEventListener('click',()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));syncFlatOptions();});row.append(button);}
    if(select.id==='ws-brush-shape'){select.closest('label').childNodes.forEach(node=>{if(node.nodeType===Node.TEXT_NODE)node.textContent='';});row.classList.add('ws-brush-shape-options');}
    select.hidden=true;select.after(row);flatOptionGroups.push({select,row});
  }
  const syncFlatOptions=()=>{for(const {select,row}of flatOptionGroups)for(const button of row.children)button.setAttribute('aria-pressed',String(button.dataset.value===select.value));};
  store.subscribe(syncFlatOptions);syncFlatOptions();
  // On narrow screens, real advanced controls move into a reachable popup.
  // Marker nodes restore the same controls in their desktop positions.
  const mobileBrushOptions=document.createElement('details');
  mobileBrushOptions.className='ws-mobile-brush-options';
  mobileBrushOptions.innerHTML='<summary>更多选项</summary><div class="ws-mobile-brush-options-body"></div>';
  const mobileBrushBody=mobileBrushOptions.querySelector('div');
  const mobileBrushGroup=moveToolControls('brush eraser',[mobileBrushOptions]);
  const advancedBrushGroups=[...toolOptions.children].filter(group=>group!==brushSizeContext&&group!==eraserSizeContext&&group!==symmetryParameterGroup&&group!==mobileBrushGroup&&group.dataset.tools?.split(' ').includes('brush'));
  const brushGroupMarkers=advancedBrushGroups.map(group=>{const marker=document.createComment('brush option desktop position');group.before(marker);return {group,marker};});
  const mobileBrushMedia=matchMedia('(max-width:760px)');
  const positionMobileBrushOptions=()=>{if(!mobileBrushOptions.open)return;const rect=mobileBrushOptions.querySelector('summary').getBoundingClientRect();mobileBrushBody.style.left='8px';mobileBrushBody.style.top=`${rect.bottom+6}px`;};
  const syncMobileBrushOptions=()=>{mobileBrushOptions.open=false;for(const {group,marker} of brushGroupMarkers){if(mobileBrushMedia.matches)mobileBrushBody.append(group);else marker.after(group);}};
  mobileBrushOptions.addEventListener('toggle',positionMobileBrushOptions);
  mobileBrushMedia.addEventListener('change',syncMobileBrushOptions);
  window.addEventListener('resize',positionMobileBrushOptions);
  store.subscribe(state=>{if(!['brush','eraser'].includes(state.editor.tool))mobileBrushOptions.open=false;});
  syncMobileBrushOptions();

  // Output tasks move live controls, including their existing listeners.
  const outputTaskNav=document.createElement('nav');outputTaskNav.className='ws-output-tasks';outputTaskNav.setAttribute('aria-label','输出任务');
  const outputTasks=[['pattern','导出图纸'],['project','保存工程'],['print','打印与分板'],['poster','分享海报']];
  outputTaskNav.innerHTML=outputTasks.map(([id,label])=>`<button type="button" data-output-task="${id}">${label}</button>`).join('');drawer.querySelector('.ws-drawer-head').after(outputTaskNav);
  const outputPanels=new Map(outputTasks.map(([id,label])=>{const panel=document.createElement('section');panel.dataset.outputPanel=id;panel.setAttribute('aria-label',label);drawer.insertBefore(panel,$('#ws-export-message'));return[id,panel];}));
  outputPanels.get('pattern').append($('#ws-export-quality').closest('.ws-export-options'),drawer.querySelector('[data-export-v2="png"]'),drawer.querySelector('[data-export-v2="pdf"]'));
  outputPanels.get('project').append(drawer.querySelector('[data-export-v2="pixler"]'),drawer.querySelector('[data-ws-export="project-json"]'),$('#ws-save-project'),drawer.querySelector('[data-ws-export="usage-csv"]'));
  outputPanels.get('print').append($('#ws-board-summary').closest('.ws-export-options'),$('#ws-boards-choice'),$('#ws-output-a4'),$('#ws-output-boards'),$('#ws-output-preview'));
  const buildSplitSettings = document.createElement('div'); buildSplitSettings.className = 'ws-export-build-split';
  const splitStepper = $('#ws-block-count').closest('.ws-stepper'), splitNote = splitStepper.previousElementSibling, splitTitle = splitNote.previousElementSibling;
  splitTitle.textContent = '施工分区';
  buildSplitSettings.append(splitTitle, splitNote, splitStepper, $('#ws-block-advice'));
  buildSplitSettings.addEventListener('click', handleBuildControlsClick);
  outputPanels.get('print').prepend(buildSplitSettings);
  outputPanels.get('poster').append($('#ws-poster-ratio').closest('.ws-export-options'),drawer.querySelector('[data-export-v2="poster"]'));
  function showOutputTask(id){drawer.dataset.outputCurrent=id;for(const [key,panel]of outputPanels)panel.hidden=key!==id;outputTaskNav.querySelectorAll('button').forEach(button=>{button.classList.toggle('active',button.dataset.outputTask===id);button.setAttribute('aria-pressed',String(button.dataset.outputTask===id));});$('#ws-export-title').value=mirroredTitle(get().project.name,['pattern','print'].includes(id)?$('#ws-export-mirror').value:'none');if(id==='poster')refreshPosterPreview();}
  outputTaskNav.addEventListener('click',event=>{const button=event.target.closest('[data-output-task]');if(button)showOutputTask(button.dataset.outputTask);});showOutputTask('pattern');
  let exportTextLayers = get().editor.textLayers, exportQrLayers = get().editor.qrLayers, exportPalette = get().palette.id, exportObjectRevision = 0;
  const compactExportPanel = attachCompactExportPanel({ drawer,
    refreshPosterPreview,
    getGrid: () => composeExportGrid(),
    getTitle: () => mirroredTitle(get().project.name, ['pattern','print'].includes(drawer.dataset.outputCurrent) ? $('#ws-export-mirror').value : 'none'),
    getPaletteLabel: () => bridge.getResult().paletteLabel || get().palette.id,
    getMajorInterval: () => majorGridInterval,
    getRevision: () => {
      const state = get();
      if (exportTextLayers !== state.editor.textLayers || exportQrLayers !== state.editor.qrLayers || exportPalette !== state.palette.id) {
        exportTextLayers = state.editor.textLayers; exportQrLayers = state.editor.qrLayers; exportPalette = state.palette.id; exportObjectRevision++;
      }
      return `${gridRevision}:${exportObjectRevision}`;
    },
  });
  store.subscribe((state, patch = {}) => {
    if (patch.palette) exportObjectRevision++;
    if (patch.canvas || patch.palette || patch.editor?.textLayers || patch.editor?.qrLayers || patch.project || patch.status?.hasPattern) compactExportPanel.refresh();
  });
  const saveNow=document.createElement('button');saveNow.id='ws-save-now';saveNow.type='button';saveNow.className='ws-button';saveNow.textContent='保存工程';saveNow.addEventListener('click',()=>$('#ws-save-project').click());outputMenu.before(saveNow);
  saveNow.before(top.querySelector('.ws-project-menu'));
  outputMenu.after(saveNow);
  exportButton.remove();outputMenu.remove();
  exportNow.after(saveNow);

  const featureDialog=document.createElement('dialog');featureDialog.className='ws-feature-search';featureDialog.innerHTML='<div class="ws-help-head"><strong>找功能</strong><button type="button" aria-label="关闭">×</button></div><input type="search" placeholder="描边、尺寸、文字…" aria-label="查找功能"><div class="ws-feature-results"></div>';
  wrap.append(featureDialog);featureDialog.querySelector('button').addEventListener('click',()=>featureDialog.close());
// 第 4 项是可选的「打开方式」。描边面板住在**顶栏工具选项行**（`#ws-tool-options > .ws-inline-outline`），
// 不在右栏 —— 只切面板 + scrollIntoView 会滚到一个隐藏节点上，表现就是「点了没反应」。
const features=[['生成尺寸','generation','ws-size-controls'],['画面调整 色调','source','ws-source-brightness-value'],['管理可用色卡','color','ws-available-open'],['描边','edit','ws-outline-preview','outline-panel'],['文字对象','edit','ws-text-objects'],['参考底图','edit','ws-ref-pick'],['诊断 检查 修复 低频色','check','ws-check-tools'],['图纸尺寸','project','ws-resize-open'],['本地版本 历史','project','ws-version-save'],['触屏按钮绘制','edit','ws-touch-enabled']];
  const renderFeatureResults=()=>{const query=featureDialog.querySelector('input').value.trim().toLowerCase(),results=featureDialog.querySelector('.ws-feature-results');results.replaceChildren();for(const [label,panel,id,action]of features){if(!$('#'+id)||query&&!label.toLowerCase().includes(query))continue;const button=document.createElement('button');button.type='button';button.textContent=label;button.addEventListener('click',()=>{featureDialog.close();if(action==='outline-panel'){const trigger=$('#ws-toolbar-outline');if(trigger&&trigger.getAttribute('aria-pressed')!=='true')trigger.click();return;}openWorkspacePanel(panel);requestAnimationFrame(()=>$('#'+id)?.scrollIntoView({block:'center',behavior:'auto'}));});results.append(button);}if(!results.children.length)results.textContent='没有匹配的功能，试试其他关键词。';};
  featureDialog.querySelector('input').addEventListener('input',renderFeatureResults);
  const featureSearchButton=document.createElement('button');featureSearchButton.type='button';featureSearchButton.id='ws-find-feature';featureSearchButton.className='ws-button';featureSearchButton.textContent='找功能';featureSearchButton.addEventListener('click',()=>{renderFeatureResults();featureDialog.showModal();featureDialog.querySelector('input').focus();});top.append(featureSearchButton);

  surfaces.register('output',{element:drawer,trigger:exportNow,isOpen:()=>drawer.classList.contains('open'),close:()=>{store.setState({ui:{exportDrawerOpen:false}});drawer.classList.remove('open');},restoreFocus:()=>exportNow.focus()});
  const transientMenus = [projectMenu, editActions];
  for (const menu of transientMenus) {
    const trigger=menu.querySelector('summary'),id=menu.id||'symmetry';
    surfaces.register(id,{element:menu,trigger,isOpen:()=>menu.open,close:()=>{menu.open=false;},restoreFocus:()=>trigger.focus()});
    menu.addEventListener("click", event => {
      // Close before the action, including actions that stop propagation.
      if (event.target.closest("button")) menu.open = false;
      if (event.target.closest("summary")?.parentElement === menu) {
        surfaces.open(id);
      }
    }, true);
  }

  wrap.addEventListener('click', event => {
    const button = event.target.closest('button[data-tool]');
    if (!button || button.disabled) return;
    hideInlineSizeSettings();
    hideInlineOutlineSettings();
    const tool=button.dataset.tool;
    openToolMenu=tool==='path'||SHAPE_TOOLS[tool]?'shape':['select','region','lasso','closed-lasso','selection-move','reference-eyedropper','wand','same','connected'].includes(tool)?'selection':null;
    toolParametersOpen = button.closest('#ws-tool-options') ? true : tool === get().editor.tool ? !toolParametersOpen : true;
    syncToolOptions(get());
  }, true);
  wrap.addEventListener('click',event=>{const menu=event.target.closest('[data-tool-menu]');if(!menu)return;const name=menu.dataset.toolMenu;openToolMenu=openToolMenu===name?null:name;toolParametersOpen=Boolean(openToolMenu);$('#ws-tool-options').hidden=!toolParametersOpen;syncToolOptions(get());},true);
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target?.closest('input,textarea,select,[contenteditable="true"]') || document.querySelector('dialog[open]:not(#ws-resize-dialog)')) return;
    if (/^[vntbeglrcmqwyuihp]$/i.test(event.key)) {const tool=get().editor.tool;openToolMenu=tool==='path'||SHAPE_TOOLS[tool]?'shape':['select','region','lasso','closed-lasso','selection-move','reference-eyedropper','wand','same','connected'].includes(tool)?'selection':null;toolParametersOpen = true;$('#ws-tool-options').hidden=false;syncToolOptions(get());}
  }, true);
  const inlineSizeSettings = document.createElement('div');
  inlineSizeSettings.className = 'ws-inline-size'; inlineSizeSettings.hidden = true;
  const sizeHome = document.createComment('generation size settings home');
  generationSizeBlock.before(sizeHome);
  inlineSizeSettings.append(resizeDialog); toolOptions.append(inlineSizeSettings);
  const widthSettings=document.createElement('div');widthSettings.className='ws-explicit-width';
  widthSettings.innerHTML='<label>宽度<input id="ws-explicit-width" type="number" min="10" max="5000" step="1" aria-label="图纸宽度（格），高度按比例"></label><button type="button" id="ws-explicit-width-apply">应用宽度</button>';
  inlineSizeSettings.append(widthSettings);
  $('#ws-explicit-width-apply').addEventListener('click',()=>{
    try {
      finishLiveSize();
      const result=bridge.getResult(),fromSource=Boolean(result.sourceUrl)&&!result.manualEdited&&!lockedAuthority();
      const ratio=fromSource?effectiveSourceRatio():result.height/result.width;
      const target=sizeApi().deriveGenerationSizeFromWidth(Number($('#ws-explicit-width').value),ratio);
      if(!target)throw new Error('请先上传图片或打开工程');
      if(fromSource){sizeOrigin='manual';setLongEdgeDraft(target.longEdge);commitSize();}
      else {
        if(!result.grid?.length)throw new Error('请先上传图片或打开工程');
        if(currentTextLayers().length||currentQrLayers().length)throw new Error('请先将文字和二维码应用到图纸，再调整整幅宽度');
        if(bridge.getTemplateLockMask?.()?.some(row=>row.some(Boolean)))throw new Error('图纸含锁定区域，请先解除锁定');
        editorService.executeCommand(createGridResizeCommand(bridge,{grid:result.grid,width:result.width,height:result.height,targetWidth:target.width,targetHeight:target.height,mode:'pattern'}));
        syncLiveResize();
      }
    } catch(error){notify(error.message);}
  });
  resizeDialog.querySelector('form').addEventListener('submit', event => event.preventDefault());
  const inlineAnchor = document.createElement('label');
  inlineAnchor.innerHTML = `锚点<select id="ws-resize-anchor-select">${resizeAnchors.map((anchor, index) => `<option value="${anchor}">${resizeAnchorLabels[index]}</option>`).join('')}</select>`;
  $('#ws-resize-anchor-wrap').append(inlineAnchor);
  inlineAnchor.querySelector('select').addEventListener('input', event => {
    resizeDialog.querySelector(`[name="ws-resize-anchor"][value="${event.target.value}"]`).checked = true;
    syncResizeSummary();
  });
  // 原生滑杆直接使用真实格数，数值框、预设和无障碍读数保持一致。
  /** 当前可用的长边值域：未编辑的源图走生成尺寸（10–500），手工图案走结构缩放（1–1000）。 */
  const liveSizeBounds=(result=bridge.getResult())=>result.sourceUrl&&!result.manualEdited?{min:10,max:5000}:{min:1,max:1000};
  let liveSizeEdge=null;
  const liveSize = document.createElement('div'); liveSize.className='ws-live-size';
  liveSize.innerHTML='<output id="ws-live-size-value" aria-live="polite"></output><input id="ws-live-size-range" data-ws-slider-custom="true" type="range" min="1" max="1000" step="1" aria-label="图纸长边（格）：拖动或使用方向键调整"><span class="ws-live-size-stepper"><output id="ws-live-size-number" aria-label="图纸长边格数"></output><span class="ws-live-size-arrows"><button type="button" id="ws-live-size-increase" aria-label="增加图纸长边一格" title="增加一格，按住 Shift 增加十格">▴</button><button type="button" id="ws-live-size-decrease" aria-label="减少图纸长边一格" title="减少一格，按住 Shift 减少十格">▾</button></span></span>';
  for(const [id,path] of [['ws-live-size-increase','M2 6l4-4 4 4'],['ws-live-size-decrease','M2 2l4 4 4-4']]){
    liveSize.querySelector('#'+id).innerHTML=`<svg viewBox="0 0 12 8" width="10" height="7" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  const sizeNumbers=$('#ws-resize-width').closest('.ws-selection-actions');sizeNumbers.hidden=true;sizeNumbers.before(liveSize);
  $('#ws-resize-apply').hidden=true;$('#ws-resize-apply').style.display='none';
  let liveSizeBaseline=null, liveSizeCommand=null;
  let liveSizeSource=null, liveSizeAppliedGrid=null, liveSizeAppliedRevision=-1;
  let pendingLiveSize=null, liveSizeTimer=null;
  // The size slider scales the whole pattern. Only directional +29 buttons
  // use canvas expansion; size changes must never invoke cropping.
  resizeDialog.querySelector('[name="ws-resize-mode"][value="pattern"]').checked=true;
  resizeDialog.querySelector('.ws-resize-modes').hidden=true;
  resizeDialog.querySelector('.ws-resize-modes').style.display='none';
  $('#ws-resize-anchor-wrap').hidden=true;
  const syncLiveSizeReadout=(edge)=>{const bounds=liveSizeBounds();$('#ws-live-size-number').textContent=String(edge);$('#ws-live-size-increase').disabled=Boolean(lockedAuthority())||edge>=bounds.max;$('#ws-live-size-decrease').disabled=Boolean(lockedAuthority())||edge<=bounds.min;};
  const updateLiveSizeUi=()=>{const result=bridge.getResult();const slider=$('#ws-live-size-range');if(pendingLiveSize||pendingGenerationSize)return;const explicitSource=result.sourceUrl&&!result.manualEdited&&!lockedAuthority()&&longEdgeAuthority===LONG_EDGE_AUTHORITY.USER_EXPLICIT;const target=explicitSource?(draftSize()||result):result;$('#ws-live-size-value').textContent=`${target.width} × ${target.height}`;if(!liveSizeBaseline){const bounds=liveSizeBounds();const edge=clamp(explicitSource?longEdgeDraft:Math.max(result.width,result.height),bounds.min,bounds.max);liveSizeEdge=edge;slider.min=String(bounds.min);slider.max=String(bounds.max);slider.value=String(edge);syncLiveSizeReadout(edge);}};
  function finishLiveSize() {
    sizePointerDragging=false;clearTimeout(liveSizeTimer);
    const pending=pendingLiveSize;pendingLiveSize=null;sizeDragPreview.hide();
    if(pending&&!lockedAuthority()&&pending.grid===bridge.getResult().grid&&pending.revision===gridRevision&&pending.sourceRevision===sizeSourceRevision){
      const result=bridge.getResult();
      if(!liveSizeSource||result.grid!==liveSizeAppliedGrid||gridRevision!==liveSizeAppliedRevision)liveSizeSource={grid:result.grid,width:result.width,height:result.height};
      const target=previewDimensions(liveSizeSource.width,liveSizeSource.height,pending.edge);
      if(target.width!==result.width||target.height!==result.height){
        liveSizeCommand=createGridResizeCommand(bridge,{grid:result.grid,width:result.width,height:result.height,patternSource:liveSizeSource,targetWidth:target.width,targetHeight:target.height,mode:'pattern'});
        editorService.executeCommand(liveSizeCommand);liveSizeAppliedGrid=bridge.getResult().grid;liveSizeAppliedRevision=gridRevision;syncLiveResize();
      }
    }
    flushGenerationSize();
    liveSizeBaseline=null;liveSizeCommand=null;updateLiveSizeUi();
  }
  const syncLiveResize = () => {const result=bridge.getResult();store.setState({canvas:{width:result.width,height:result.height},editor:{selection:null,selectedCell:null},status:{dirty:true,hasPattern:true}});viewport.fitToViewport();syncResizeInputs();updateLiveSizeUi();};
  $('#ws-live-size-range').addEventListener('input',event=>{
    if(lockedAuthority())return;
    if(sizeDragStart)sizeDragStart.changed=true;
    clearTimeout(autoGenTimer);autoGenQueued=false;
    if(bridge.isGenerating?.())bridge.cancelGeneration?.();
    const result=bridge.getResult();
    const bounds=liveSizeBounds(result);
    const edge=clamp(Math.round(Number(event.target.value)),bounds.min,bounds.max);
    liveSizeEdge=edge;
    event.target.value=String(edge);
    syncLiveSizeReadout(edge);
    const previewTarget=previewDimensions(result.width,result.height,edge);
    $('#ws-live-size-value').textContent=`${previewTarget.width} × ${previewTarget.height}`;
    sizeOrigin='manual';setLongEdgeDraft(edge);
    // Unedited source images must regenerate at the requested resolution;
    // structural resize would mark them manually edited and block generation.
    if(result.sourceUrl&&!result.manualEdited){requestLiveGenerationSize();return;}
    setLongEdgeAuthority(LONG_EDGE_EVENT.USER_APPLIED);pushDraftToBridge();
    if(!result.grid?.length)return;
    const previewSource=liveSizeSource&&result.grid===liveSizeAppliedGrid&&gridRevision===liveSizeAppliedRevision?liveSizeSource:result;
    const target=previewDimensions(previewSource.width,previewSource.height,edge);
    $('#ws-live-size-value').textContent=`${target.width} × ${target.height}`;
    pendingLiveSize={edge,grid:result.grid,revision:gridRevision,sourceRevision:sizeSourceRevision};
    if(splitComparison.getState().enabled)splitComparison.reset();
    sizeDragPreview.show(edge,previewSource);clearTimeout(liveSizeTimer);
    if(!sizePointerDragging)liveSizeTimer=setTimeout(finishLiveSize,120);
  });
  $('#ws-live-size-range').addEventListener('pointerdown',event=>{beginSizeDrag(event);clearTimeout(liveSizeTimer);});
  $('#ws-live-size-range').addEventListener('pointerup',finishLiveSize);
  $('#ws-live-size-range').addEventListener('pointercancel',()=>{pendingLiveSize=null;clearTimeout(liveSizeTimer);cancelSizeDrag();updateLiveSizeUi();});
  $('#ws-live-size-range').addEventListener('change',finishLiveSize);
  $('#ws-live-size-range').addEventListener('blur',finishLiveSize);
  resizeDialog.querySelectorAll('[data-resize-preset]').forEach(button=>button.addEventListener('click',()=>{const slider=$('#ws-live-size-range');const value=Number(button.dataset.resizePreset);slider.value=String(value);slider.dispatchEvent(new Event('input',{bubbles:true}));finishLiveSize();}));
  /** 方向键按真实格数步进。 */
  const liveSizeStep=(delta)=>{if(!delta||lockedAuthority())return;const slider=$('#ws-live-size-range');const bounds=liveSizeBounds();const current=clamp(liveSizeEdge!==null?liveSizeEdge:Number(slider.value),bounds.min,bounds.max);const next=clamp(current+delta,bounds.min,bounds.max);if(next===current)return;slider.value=String(next);slider.dispatchEvent(new Event('input',{bubbles:true}));};
  $('#ws-live-size-increase').addEventListener('click',event=>liveSizeStep(event.shiftKey?10:1));
  $('#ws-live-size-decrease').addEventListener('click',event=>liveSizeStep(event.shiftKey?-10:-1));
  $('#ws-live-size-range').addEventListener('keydown',event=>{
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight'&&event.key!=='ArrowUp'&&event.key!=='ArrowDown')return;
    event.preventDefault(); // 保留 Shift 按十格步进。
    liveSizeStep((event.key==='ArrowRight'||event.key==='ArrowDown'?1:-1)*(event.shiftKey?10:1));
  });
  // 滚轮与方向键同语义：±1，Shift ±10（和「生成尺寸」的滚轮一致）。
  $('#ws-live-size-range').addEventListener('wheel',event=>{event.preventDefault();if(lockedAuthority())return;liveSizeStep((event.deltaY<0?1:-1)*(event.shiftKey?10:1));},{passive:false});
  store.subscribe((state,patch={})=>{if(patch.canvas&&!liveSizeBaseline)updateLiveSizeUi();});
  store.subscribe((state,patch={})=>{
    const pending=pendingLiveSize||pendingGenerationSize;
    if(!pending)return;
    if(patch.source||patch.palette||patch.generation||pending.grid!==bridge.getResult().grid){
      pendingLiveSize=null;pendingGenerationSize=null;sizeDragStart=null;sizePointerDragging=false;clearTimeout(liveSizeTimer);clearTimeout(liveGenerationSizeTimer);sizeDragPreview.hide();updateLiveSizeUi();
    }
  });
  // Preprocessing belongs to the size submenu, never to the primary tool row.
  inlineSizeSettings.append(sourcePreprocessHost);
  function hideInlineSizeSettings() {
    const inline = toolOptions.querySelector('.ws-inline-size'); if (!inline || inline.hidden) return;
    sourcePreprocessToolbar.close();
    finishLiveSize();inline.hidden = true; delete toolOptions.dataset.settings;
    sizeHome.after(generationSizeBlock); resizeDialog.close();
    $('#ws-toolbar-size')?.setAttribute('aria-expanded', 'false');
  }
  function showInlineSizeSettings(generation = false) {
    if (!inlineSizeSettings.hidden) { hideInlineSizeSettings(); return; }
    hideInlineOutlineSettings();
    syncResizeInputs();
    $('#ws-explicit-width').value=String(bridge.getResult().width||2000);
    updateLiveSizeUi();
    if (generation) { resizeDialog.removeAttribute('open'); inlineSizeSettings.append(generationSizeBlock); }
    else { sizeHome.after(generationSizeBlock); resizeDialog.setAttribute('open', ''); }
    inlineSizeSettings.hidden = false; toolOptions.dataset.settings = 'size';
    toolParametersOpen = true; toolOptions.hidden = false;
    $('#ws-toolbar-size')?.setAttribute('aria-expanded', 'true');
  }
  resizeDialog.querySelector('.ws-resize-foot button[value="cancel"]').addEventListener('click', event => { event.preventDefault(); hideInlineSizeSettings(); });
  attachWorkspaceV3Layout({
    top, controls: topControls,
    navigateSize: () => showInlineSizeSettings(workareaForPanel(get().ui.activePanel) === 'generate' && Boolean(bridge.getResult().sourceUrl) && !lockedAuthority() && !bridge.getResult().manualEdited),
  });
  attachTemplatePanel({ host: wrap, bridge, editorService, getState: get, notify });
  const documentWorkbench=createDocumentWorkbench({
    store:window.libmsStore,storeApi:window.libmsStoreApi,editor:editorService,
    persist:createIndexedDbVersionStorage(),
    captureUi:()=>({longEdgeDraft,sizeOrigin,longEdgeAuthority}),
    restoreUi:saved=>{
      longEdgeDraft=saved?.longEdgeDraft||Number(window.libmsStore.get('processingState','generationLongEdge'))||97;
      sizeOrigin=saved?.sizeOrigin||'auto';longEdgeAuthority=saved?.longEdgeAuthority||LONG_EDGE_AUTHORITY.AUTO;
    },
    prepareSwitch:async()=>{
      documentTransition=true;
      importPreview.hide();
      sourcePickCandidates.close();originalPickRequest++;referencePickRequest++;referencePointerGesture=null;
      clearTimeout(sourceAdjustmentPreviewTimer);sourceAdjustmentPreviewActive=false;
      splitComparison.reset();
      endDrag(true);cropController.end(true);clearDwell();touchPoints.clear();gesturePair=null;touchAction=false;creativeOpening=null;
      clearTimeout(autoGenTimer);autoGenQueued=false;
      clearTimeout(liveSizeTimer);clearTimeout(liveGenerationSizeTimer);clearTimeout(reductionTimer);
      pendingLiveSize=null;pendingGenerationSize=null;sizeDragStart=null;sizePointerDragging=false;
      sizeDragPreview.hide();sizeSourceRevision+=1;
      try{await bridge.prepareDocumentSwitch();}catch(error){documentTransition=false;throw error;}
    },
    afterActivate:async()=>{
      detectedMultiple=1;detectedForUrl=bridge.getResult().grid?.length?get().source.image:null;detecting=false;multipleDetection=null;multipleDetectionUrl=null;
      sourceImage=null;sourceImageUrl='';sourceLayout=null;orientedSourceCache=null;sourceEditSnapshot=null;
      liveSizeSource=null;liveSizeAppliedGrid=null;liveSizeAppliedRevision=-1;liveSizeBaseline=null;liveSizeCommand=null;
      gridRevision+=1;structuralCache={revision:-1,tinyMaxSize:-1,value:null};boardSplitCache=null;
      ignoredIssueKeys.clear();repairPreview=null;inspectionState=createInspectionState();textColorTarget=null;
      resetReductionPreview();hideBackgroundPreview();backgroundPreviewRunning=false;cellColorPopover.close();
      try{await bridge.syncDocumentControls();}finally{documentTransition=false;}
      generationPanel.setState({...get().generation,maxColors:get().palette.maxColors,sampling:({'edge-aware':'edge','linear-mean':'mean'})[get().generation.sampling]||get().generation.sampling,strategy:null},false);
      editorService.invalidateUsageCounts();updateHistory();syncLegacy();paint(get(),{source:true,canvas:true,palette:true,editor:true,status:true,stats:true});
      renderer.requestDraw();syncSizeUi();updateLiveSizeUi();
      if(get().source.image&&!bridge.getResult().grid?.length)scheduleInitialGeneration();
    },
  });
  documentWorkbench.initialize();
  const createBlankCanvasDocument = async options => {
    const name = String(options?.name || '').trim() || `画布 ${documentWorkbench.getState().order.length + 1}`;
    const snapshot = createBlankStageSnapshot(window.libmsStoreApi, window.libmsStore, { ...options, name });
    const id = await documentWorkbench.addSnapshot(snapshot, name);
    await documentWorkbench.activate(id);
    activateBlankCanvas();
    return id;
  };
  const workspaceSaveStatus=document.createElement('p');workspaceSaveStatus.className='ws-note';workspaceSaveStatus.setAttribute('role','status');
  const workspaceAutosave=createWorkspaceAutosave({save:()=>documentWorkbench.save(),canSave:()=>documentWorkbench.isSaveApproved()&&!documentTransition&&!documentWorkbench.isBusy()&&!sizePointerDragging&&!pendingLiveSize&&!pendingGenerationSize&&!get().status.generating,onStatus:message=>{workspaceSaveStatus.textContent=message;}});
  documentWorkbench.getRecoveryInfo().then(info=>{if(info)workspaceSaveStatus.textContent=`发现上次保存的 ${info.count} 个作品，请点击“恢复作品库”；未确认前不会自动覆盖。`;}).catch(error=>{workspaceSaveStatus.textContent=error.message;});
  const documentSignature=()=>{const r=documentWorkbench.getState();return JSON.stringify([r.activeId,r.epoch,r.order,r.order.map(id=>[r.entries[id].name,r.entries[id].parameterMode]),r.schemes?.order.map(id=>[id,r.schemes.entries[id].name]),r.sharedParameters]);};
  let previousDocumentSignature=documentSignature();
  window.libmsStore.subscribe('documentState',()=>{
    const signature=documentSignature();
    if(signature!==previousDocumentSignature){previousDocumentSignature=signature;if(!documentTransition)workspaceAutosave.schedule();}
  });
  for(const namespace of ['sourceState','processingState','referenceState','editorState'])window.libmsStore.subscribe(namespace,(_value,context)=>{
    if(documentTransition||!get().status.hasPattern&&!get().status.hasSource)return;
    // Hover/focus and worker progress do not represent a document edit.
    if(namespace==='editorState')return;
    if(namespace==='processingState'&&get().status.generating)return;
    workspaceAutosave.schedule();
  });
  window.addEventListener('libms:grid-edited',()=>workspaceAutosave.schedule());
  window.addEventListener('libms:artwork-generation-completed',()=>workspaceAutosave.schedule());
  store.subscribe((_state,patch)=>{if(!documentTransition&&patch.editor&&['textLayers','qrLayers'].some(key=>Object.hasOwn(patch.editor,key)))workspaceAutosave.schedule();});
  mountDocumentLibrary({host:left,workbench:documentWorkbench,subscribe:listener=>window.libmsStore.subscribe('documentState',listener),notify,confirm:askConfirmation,
    importImages:async files=>{
      const added=[],failures=[];
      for(const file of files){try{
        const prepared=await bridge.prepareWorkspaceImage(file);
        const snapshot=createImageDocumentSession(window.libmsStoreApi,window.libmsStore,prepared);
        added.push(await documentWorkbench.addSnapshot(snapshot,prepared.name.replace(/\.[^.]+$/,'')));
      }catch(error){failures.push(`${file.name}：${error.message}`);}}
      if(added.length)await documentWorkbench.activate(added[0]);
      return `已添加 ${added.length} 张图片${failures.length?'；'+failures.join('；'):''}`;
    },
  });
  left.querySelector('.ws-document-library .ws-step-content')?.append(workspaceSaveStatus);
  const creativeRamp=mountCreativeRampPanel({host:steps.get('9'),bridge,getPalette:paletteColors,getBaseId:currentPaletteId,
    onChange:()=>{paint(get(),{editor:true});renderer.requestDraw();}});
  mountCreativeObjectsPanel({host:inspectorScroll,bridge,onEditPath:editSavedPath,onChange:()=>renderer.requestDraw(),
    onApply:(collection,item)=>{
      const base=bridge.getResult().grid;
      const data=bridge.getCreativeWorkspace();
      const {composition:solo,remaining:afterData}=planCreativeMerge(data,collection,item.id,bridge.getResult().colors);
      const composed=composeCreativeGrid(base,solo,{palette:paletteColors(),locked:bridge.isCellLocked,usedColors:bridge.getResult().colors,revision:gridRevision});
      const changes=[];
      for(let y=0;y<base.length;y++)for(let x=0;x<base[y].length;x++){
        const before=base[y][x],after=composed[y][x];
        if(paletteIdOf(before)!==paletteIdOf(after))changes.push({x,y,before,after});
      }
      const cells=createCellCommand(bridge,{type:'CREATIVE_MERGE',label:'合并路径与效果',changes,width:base[0].length,height:base.length});
      editorService.executeCommand(createEditorCommand({kind:'creative',type:'CREATIVE_MERGE',label:'合并路径与效果',affectedCells:changes.length,width:base[0].length,height:base.length,
        execute:()=>{if(changes.length&&!cells.execute())return false;bridge.setCreativeWorkspace(afterData);return true;},
        undo:()=>{if(changes.length&&!cells.undo())return false;bridge.setCreativeWorkspace(data);return true;},
        redo:()=>{if(changes.length&&!cells.redo())return false;bridge.setCreativeWorkspace(afterData);return true;}}));
      renderer.requestDraw();
    }});
  window.libmsStore.subscribe('documentState',()=>{creativeRamp.render();renderer.requestDraw();workspaceAutosave.schedule();});
  const creativeEntry=document.createElement('button');
  creativeEntry.type='button';creativeEntry.textContent='创作';
  creativeEntry.id='ws-creative-open';
  viewBar.querySelector('.ws-view-modes').append(creativeEntry);
  creativeEntry.addEventListener('click',()=>{
    if(document.body.classList.contains('ws-focus-mode'))setFocusMode(false);
    if(right.classList.contains('is-collapsed'))taskCollapse?.setCollapsed(false);
    openWorkspacePanel('color');
    $('#ws-creative-objects')?.scrollIntoView({block:'nearest'});
  });
  mountCreativeTilesPanel({host:inspectorScroll,bridge,editorService,getSelection:()=>get().editor.selection,
    onStampTool:config=>{stampConfig=config;if(config){gridToolbar.setTool('select');store.setState({view:{mode:'pattern'}});}}});
  mountCelShadingPanel({host:inspectorScroll,bridge,getSelection:()=>get().editor.selection});
  mountCreativeStagesPanel({host:inspectorScroll,workbench:documentWorkbench,bridge,notify,createCanvas:createBlankCanvasDocument,subscribe:listener=>window.libmsStore.subscribe('documentState',listener),
    composeGrid:(grid,creative,snapshot)=>composeCreativeGrid(grid,creative,{palette:[...paletteColors(),...(snapshot.paletteState?.colors||[])],usedColors:snapshot.patternState.stats,locked:(x,y)=>snapshot.patternState.templateLockedMask?.[y]?.[x]===true,revision:gridRevision})});
  const schemesHost=document.createElement('div');left.append(schemesHost);
  const workspaceSchemes=createWorkspaceSchemes({store:window.libmsStore,workbench:documentWorkbench,
    beforeParametersChange:async({active})=>{
      if(documentTransition||documentWorkbench.isBusy())throw new Error('作品正在切换，请稍后重试');
      if(!active)return;
      documentTransition=true;
      endDrag(true);cropController.end(true);clearDwell();touchPoints.clear();gesturePair=null;touchAction=false;creativeOpening=null;
      clearTimeout(autoGenTimer);autoGenQueued=false;
      clearTimeout(liveSizeTimer);clearTimeout(liveGenerationSizeTimer);clearTimeout(reductionTimer);
      pendingLiveSize=null;pendingGenerationSize=null;sizeDragStart=null;sizePointerDragging=false;
      sizeDragPreview.hide();sizeSourceRevision+=1;
      try{await bridge.prepareDocumentSwitch();}finally{documentTransition=false;}
    },
  });
  mountWorkspaceSchemesPanel({host:schemesHost,schemes:workspaceSchemes,workbench:documentWorkbench,
    subscribe:listener=>window.libmsStore.subscribe('documentState',listener),notify,confirm:askConfirmation,
    onGenerateCurrent:async()=>{
      if(documentTransition||documentWorkbench.isBusy()||get().status.generating)throw new Error('当前作品正在处理，请稍后重试');
      const {activeId:active,epoch}=documentWorkbench.getState();
      const result=await generation.generate({overwriteApproved:true,saveGallery:false});
      if(result&&documentWorkbench.getState().activeId===active&&documentWorkbench.getState().epoch===epoch){
        const registry=window.libmsStore.get('documentState','workspaceDocuments');
        window.libmsStore.patchState('documentState',{workspaceDocuments:{...registry,entries:{...registry.entries,[active]:{...registry.entries[active],needsGeneration:false}}}});
        workspaceAutosave.schedule();
      }
    },
    onParametersApplied:async()=>{
      clearTimeout(autoGenTimer);autoGenQueued=false;
      await bridge.syncDocumentControls();
      generationPanel.setState({...get().generation,maxColors:get().palette.maxColors,sampling:({'edge-aware':'edge','linear-mean':'mean'})[get().generation.sampling]||get().generation.sampling,strategy:null},false);
      workspaceAutosave.schedule();
    },
  });
  const optimizationHost=document.createElement('div');inspectorScroll.append(optimizationHost);
  const backgroundOptimization=mountBackgroundOptimizationWorkspace({host:optimizationHost,interactionRoot:wrap,
    bridge,store,namespaceStore:window.libmsStore,editor:editorService,schemes:workspaceSchemes,
    getRevision:()=>gridRevision,notify});
  store.subscribe(paint);
  store.subscribe((state,patch={})=>{
    if(patch.editor&&(Object.hasOwn(patch.editor,"tool")||
      (!Object.hasOwn(patch.editor,"selectedCell")&&["currentPaletteId","selectedPaletteId","highlightedPaletteId"].some(key=>Object.hasOwn(patch.editor,key)))))cellColorPopover.close();
    cellColorPopover.update();
  });
  syncLegacy(); paint(get(), { status: true, stats: true });
  renderPicker();
  paletteColorPickers.push(...["#ws-current-color-target", "#ws-repair-target", "#ws-merge-target", "#ws-outline-target", "#ws-ramp-level-target"].map(selector=>attachPaletteColorPicker($(selector), {getColors:paletteColors,surfaces})));
  const replacementSourceColors=()=>[...new Map([...paletteColors(),...[...editorService.getPaletteUsageCounts().keys()].map(id=>editorService.getUsedPaletteColor(id)).filter(Boolean)].map(color=>[paletteIdOf(color),color])).values()];
  paletteColorPickers.push(attachPaletteColorPicker($("#ws-replace-from"), {getColors:replacementSourceColors,surfaces,valueMode:"code"}),attachPaletteColorPicker($("#ws-replace-to"), {getColors:paletteColors,surfaces,valueMode:"code"}));
  // 可复现浏览器 QA 入口只在本机开放；固定夹具不进入工程格式，也不会影响线上用户。
  const qaProject = new URLSearchParams(location.search).get("qaProject");
  if (["localhost", "127.0.0.1"].includes(location.hostname) && qaProject === "editor-104") {
    fetch("./tests/fixtures/editor-104x104.libms-project")
      .then((response) => { if (!response.ok) throw new Error(`QA fixture ${response.status}`); return response.text(); })
      .then((payload) => { applyLoadedProject(payload); $("#ws-export-message").textContent = "已载入固定 104×104 编辑器 QA 工程"; })
      .catch((error) => { $("#ws-export-message").textContent = error.message; });
  }
  compactWorkspaceChrome({top,paletteSummary,palettePickerSection,projectInfo,projectPanel,brandSelector:$('#ws-brand-selector'),availableButton:$('#ws-available-open')});
  const compactInspectorLayout=compactInspector(right);
  const sectionDisclosures=[paletteSummary,right,left].map((root,index)=>attachSectionDisclosures(root,{
    keyPrefix:`libms.workspace.sections.${index}.`,
    onToggle:({section,expanded})=>{if(expanded&&section.dataset.wsStep==='1')store.setState({ui:{activePanel:'source'}});},
  }));
  delete grid.dataset.workspaceMounting;
  const sliderControls=mountSliderControls(document.body);
  const dashedFrames=mountDashedFrames(document.body);
  grid.dataset.workspaceReady = "true";
  return {
    mounted: true,
    reused: false,
    disposeSections:()=>{underlayPanel.destroy();sourcePickCandidates.destroy();originalPickRequest++;referencePickRequest++;dashedFrames.destroy();sliderControls.destroy();sectionDisclosures.forEach(disclosure=>disclosure.destroy());compactInspectorLayout.destroy();generationShortcuts.destroy();sourcePreprocessToolbar.destroy();fixedRamp.destroy();},
    disposeComparison:()=>{localAIBackground.dispose();gridRestoreController?.abort();multipleDetectionController?.abort();backgroundOptimization.dispose();unsubscribeSplitComparison();splitComparison.destroy();},
    createBlankCanvas: createBlankCanvasDocument,
    openProjectFile: async (file) => {
      if (!file) return false;
      try {
      const documentKey=bridge.getWorkbenchDocumentKey?.();
      pixlerNote='';
      const isPixler = await isPixlerFile(file);
      const payload = isPixler ? await loadPixlerProject(file) : await file.text();
      if(documentKey!==bridge.getWorkbenchDocumentKey?.())return false;
      await documentWorkbench.openProject(()=>applyLoadedProject(payload,file.name));
      if (pixlerNote) $("#ws-export-message").textContent = pixlerNote;
      return true;
      } catch(error) { notify(`工程导入失败：${error.message}`);throw error; }
    },
  };
}
