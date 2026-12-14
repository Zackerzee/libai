import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPatternImportCommit } from '../services/pattern-import-command.mjs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const workspace = readFileSync(new URL('../ui/workspace.js', import.meta.url), 'utf8');
const bootstrap = readFileSync(new URL('../ui/workspace-bootstrap.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles/workspace.css', import.meta.url), 'utf8');
const panel = readFileSync(new URL('../ui/pattern-import-panel.js', import.meta.url), 'utf8');
const renderer = readFileSync(new URL('../ui/canvas-renderer.js', import.meta.url), 'utf8');
const core = readFileSync(new URL('../vendor/bead-pattern/bead-pattern-core.js', import.meta.url), 'utf8');

/* ── 一、接线：入口落在「新建 / 导入」里，且走新实现 ───────────────────── */

test('图纸识别入口位于「新建 / 导入」菜单，附有说明', () => {
  assert.match(workspace, /id="ws-import-pattern" role="menuitem">图纸识别<small>[^<]+<\/small>/);
  // 菜单本身的关闭纪律不能被破坏（capture 阶段 + 外部 pointerdown）。
  assert.match(workspace, /closest\('\[role="menuitem"\]'\)\) projectMenu\.open = false/);
});

test('首页选择图纸后将原文件交给图纸识别面板，绕过照片生成', () => {
  assert.match(html, /id="landing-pattern-button"[^>]*>(?:(?!<\/button>)[\s\S])*?class="start-title">图纸识别</);
  assert.match(html, /id="landing-pattern-input"[^>]+type="file" accept="image\/\*"/);
  assert.match(app, /landingPatternButton\?\.addEventListener\("click", \(\) => els\.landingPatternInput\.click\(\)\)/);
  const change = app.match(/landingPatternInput\?\.addEventListener\("change",([\s\S]*?)\n  \}\);/)?.[1] ?? '';
  assert.match(change, /if \(file\) enterWorkspace\("pattern-import", \{ file \}\)/);
  assert.match(app, /if \(entry\.reason === "pattern-import"\) return controller\.openPatternFile\(entry\.payload\.file\)/);
  assert.match(workspace, /openPatternFile:\s*\(file\) => patternImportPanel\.open\(file\)/);
  assert.match(panel, /open\(file\) \{[\s\S]*?if \(file\) loadFile\(file\); else fileInput\.click\(\);/);
});

test('菜单点击走新的图纸识别面板，不再走 legacy 的 #direct-pattern-file-input', () => {
  assert.match(workspace, /let patternImportPanel = null;/);
  assert.match(workspace, /\$\("#ws-import-pattern"\)\.addEventListener\("click", \(\) => patternImportPanel\?\.open\(\)\);/);
  // 落地页「智能工具 → 直接导入图纸」那条旧链路必须原样保留（扫描函数还在）。
  assert.match(app, /directPatternFileInput\?\.addEventListener\("change", handleDirectPatternFileChange\)/);
});

const panelSetup = workspace.match(/patternImportPanel = createPatternImportPanel\(\{([\s\S]*?)\n  \}\);/)?.[1] ?? '';

test('识别面板使用工作台色卡、确认回调和受文档身份保护的导入命令', () => {
  assert.match(workspace, /import \{ createPatternImportPanel \} from "\.\/pattern-import-panel\.js\?v=/);
  assert.match(panelSetup, /bridge,\s*getPaletteColors: \(\) => editorService\.getPaletteColors\(\),\s*notify,\s*askConfirmation,/);
  assert.match(panelSetup, /commitImport:\s*createPatternImportCommit\(\{\s*bridge,\s*editor:\s*editorService/);
  for (const name of ['getImportIdentity', 'getIdentity']) {
    const line = panelSetup.split('\n').find(line => line.includes(name + ':')) ?? '';
    assert.match(line, /bridge\.getWorkbenchDocumentKey\(\),\s*gridRevision,\s*creativePaletteFingerprint/);
  }
});

test('灌入后保留参考图及撤销历史，标记未保存并适配视口', () => {
  assert.match(panelSetup, /afterImport:\s*\(\) => \{/);
  assert.doesNotMatch(panelSetup, /clearHistory\(|reference:|sourceImage:/);
  assert.match(panelSetup, /status: \{ hasPattern: true, dirty: true/);
  assert.match(panelSetup, /view: \{ mode: "pattern" \}/);
  assert.match(panelSetup, /syncResizeInputs\(\);\s*viewport\.fitToViewport\(\);/);
});

/* ── 二、算法来源：vendor 里的核心库提供了面板用到的全部函数 ─────────── */

test('vendor 核心库导出面板依赖的四个函数', () => {
  for (const name of ['recognizePattern', 'detectGridStep', 'preparePalette', 'topCandidates']) {
    assert.match(core, new RegExp(`export function ${name}\\(`), `缺少 export function ${name}`);
  }
  assert.match(panel, /from "\.\.\/vendor\/bead-pattern\/bead-pattern-core\.js\?v=/);
});

test('识别参数守住交接说明的两条硬要求：ring 采样 + 白平衡自动', () => {
  assert.match(panel, /sampleAlgo: "ring"/);
  assert.match(panel, /whiteBalance: "auto"/);
  // 交接说明第 3 条：严禁加图像预降噪（3×3 中值会把准确率打到 31.9%）。
  assert.doesNotMatch(panel, /medianFilter|gaussianBlur|blur\(|median\(/);
});

/* ── 三、灌入：色号 → 当前色卡颜色对象 → replaceGridStructure ───────── */

test('确认导入经 commitImport 提交色卡与作品身份，并用当前色卡解析色号', () => {
  assert.match(panel, /commitImport\(\{ grid, width, height, paletteKey: bridge\.getResult\(\)\.paletteKey \}, importIdentity\)/);
  assert.match(panel, /byCode\.set\(String\(color\.code\)\.toUpperCase\(\), color\)/);
  // 认不出的色号必须落成空格并计数，不能静默丢弃。
  assert.match(panel, /unresolved\+\+; return null;/);
  assert.match(panel, /\$\{unresolved\} 格色号不在当前色卡中，已留空/);
});

test('导入命令拒绝过期作品和伪色号，可撤销并重做，历史快照不受画布修改影响', () => {
  const color = { code: 'A1', rgb: [255, 225, 160] };
  const previous = { width: 1, height: 1, grid: [[null]], paletteKey: 'test' };
  const snapshot = { width: 2, height: 1, grid: [[color, null]], paletteKey: 'test' };
  let command, applied;
  const commit = createPatternImportCommit({
    bridge: {
      getResult: () => previous,
      replaceGridStructure(value) { applied = value; return true; },
    },
    editor: { executeCommand(value) { command = value; return value.execute(); } },
    getPalette: () => [color],
    getIdentity: () => 'active',
  });
  assert.throws(() => commit(snapshot, 'old'), /已过期/);
  assert.throws(() => commit({ ...snapshot, grid: [[{ ...color, rgb: [0, 0, 0] }, null]] }, 'active'), /色卡之外/);
  assert.equal(command, undefined);
  assert.equal(commit(snapshot, 'active'), true);
  assert.equal(command.metadata.type, 'IMPORT_PATTERN');
  assert.deepEqual(applied.grid, snapshot.grid);
  applied.grid[0][0].rgb[0] = 0;
  assert.equal(command.undo(), true);
  assert.deepEqual(applied.grid, previous.grid);
  assert.equal(applied.width, 1);
  assert.equal(command.redo(), true);
  assert.equal(applied.width, 2);
  assert.equal(applied.grid[0][0].rgb[0], 255);
});

test('从首页空画布导入后，撤销允许恢复空状态并继续重做', () => {
  const color = { code: 'A1', rgb: [255, 225, 160] };
  let current = { width: 0, height: 0, grid: [] };
  let command;
  const commit = createPatternImportCommit({
    bridge: {
      getResult: () => ({ ...current, paletteKey: 'test' }),
      replaceGridStructure(value) { current = value; return true; },
    },
    editor: { executeCommand(value) { command = value; return value.execute(); } },
    getPalette: () => [color],
    getIdentity: () => 'home',
  });
  assert.equal(commit({ width: 1, height: 1, grid: [[color]], paletteKey: 'test' }, 'home'), true);
  assert.equal(command.undo(), true);
  assert.equal(current.allowEmpty, true);
  assert.deepEqual(current.grid, []);
  assert.equal(command.redo(), true);
  assert.deepEqual(current.grid, [[color]]);
  assert.equal(current.allowEmpty, undefined);
});

test('替换前会确认覆盖（当前作品有手动编辑时）', () => {
  assert.match(panel, /if \(current\.manualEdited\) \{[\s\S]*?askConfirmation\("导入图纸会替换当前作品/);
});

/* ── 三·二、手动裁剪：调整态下的交互契约（自动裁剪保留，手动框优先） ── */

test('手动裁剪框优先于自动裁剪（拖过的框就是最终口径，自动结果只当种子）', () => {
  assert.match(panel, /if \(state\.manual\) \{\s*\n\s*crop = state\.manual;/);
  assert.match(panel, /\} else if \(fromImage && els\.autocrop\.checked\) \{/);
});

test('手动调整态：重识别后留在「原图 + 裁剪框」视图，不被切回色号图纸', () => {
  // 拖一次框 → 防抖重识别。若这里无条件 setView("beads")：裁剪框消失，
  // 且 pointerdown 的 state.view !== "source" 早退会让后续拖拽全部失效
  // —— 用户拖一次就再也调不动框（真机复现过）。
  assert.match(panel, /if \(!state\.cropMode\) setView\("beads"\);\s*\n\s*else draw\(\);/);
});

test('裁剪框拖拽只在调整态的原图视图里响应', () => {
  assert.match(panel, /if \(!state\.cropMode \|\| state\.view !== "source" \|\| !state\.manual \|\| event\.button !== 0\) return;/);
  assert.match(panel, /els\.canvas\.setPointerCapture\(event\.pointerId\)/);
});

test('进入调整态：框种子取自动裁剪结果或整图，并让自动裁剪勾选让位', () => {
  assert.match(panel, /state\.manual = state\.crop[\s\S]*?\{ x0: 0, y0: 0, x1: state\.rawW, y1: state\.rawH \}/);
  assert.match(panel, /els\.autocrop\.disabled = on;/);
  // 进入调整态强制原图视图（裁剪框画在原图上）。
  assert.match(panel, /setView\("source"\);\s*\n\s*setStatus\("拖动裁剪框调整范围/);
});

test('手动框的裁剪读数按 raw 尺寸现算，口径与自动裁剪一致', () => {
  assert.match(panel, /const r = state\.manual === state\.crop\s*\n\s*\? \{ left: state\.crop\.x0, top: state\.crop\.y0, right: state\.rawW - state\.crop\.x1, bottom: state\.rawH - state\.crop\.y1 \}/);
  assert.match(panel, /已裁剪 左\$\{r\.left\}\/上\$\{r\.top\}\/右\$\{r\.right\}\/下\$\{r\.bottom\} px/);
});

test('导入提示如实区分手动框选与自动裁剪', () => {
  assert.match(panel, /if \(state\.manual\) note\.push\("已按手动框选裁剪"\);/);
  assert.match(panel, /else if \(state\.crop\) note\.push\("已自动裁剪边框与图例"\);/);
});

/* ── 四、缓存戳：脚本版本化、共享服务版本一致、样式包可加载 ───────── */

test('工作台、识别面板和渲染器带版本，参考图服务共享同一版本', () => {
  assert.match(html, /src="\.\/app\.js\?v=[\w.-]+"/);
  assert.match(app, /\.\/ui\/workspace-bootstrap\.js\?v=[\w.-]+/);
  assert.match(bootstrap, /\.\/workspace\.js\?v=[\w.-]+/);
  assert.match(workspace, /pattern-import-panel\.js\?v=[\w.-]+/);
  assert.match(workspace, /canvas-renderer\.js\?v=[\w.-]+/);
  const serviceVersion = /reference-layer-service\.js\?v=([\w.-]+)/;
  const version = workspace.match(serviceVersion)?.[1];
  assert.ok(version);
  assert.equal(renderer.match(serviceVersion)?.[1], version);
  const bundle = html.match(/href="(\.\/styles\/site-[a-f0-9]+\.css)"/)?.[1];
  assert.ok(bundle);
  assert.match(readFileSync(new URL('../' + bundle, import.meta.url), 'utf8'), /\.ws-pattern-import/);
});

/* ── 五、样式：走设计令牌，不新造颜色 ───────────────────────────────── */

test('面板样式挂在 .ws-help-dialog 上（暗色由既有规则统一翻面）', () => {
  assert.match(css, /\.phase2-workspace \.ws-help-dialog\.ws-pattern-import\{position:fixed;top:50%;left:50%;transform:translate\(-50%,-50%\);margin:0;width:min\(1080px,94vw\)/);
  // 面板本体必须复用 .ws-help-dialog，否则暗色主题那条规则覆盖不到。
  assert.match(panel, /className = "ws-help-dialog ws-pattern-import"/);
});

test('面板定位显式钉死居中，不依赖 <dialog> 的 UA 居中，且不设 bottom/right', () => {
  // 用户实测「导入带色号的图纸压住了工具栏」：Chrome 的 dialog:modal UA 样式
  // 是 margin:auto 垂直居中，但 Safari 等浏览器会把模态对话框摆在 top:0
  // —— 标题行与顶栏同行、说明文字与工具栏图标行重叠。修复必须自己钉死
  // position:fixed + top/left 50% + translate(-50%,-50%) + margin:0。
  assert.match(css, /\.phase2-workspace \.ws-help-dialog\.ws-pattern-import\{position:fixed;top:50%;left:50%;transform:translate\(-50%,-50%\);margin:0/);
  // 不设 bottom/right —— 否则浏览器把高度拉满（如 Safari 的 dialog 拉伸行为）
  // 时面板会被纵向/横向拉变形， justify-content:flex-start 也钉住内部分配。
  const rule = css.match(/\.phase2-workspace \.ws-help-dialog\.ws-pattern-import\{[^}]+\}/)?.[0] || '';
  assert.doesNotMatch(rule, /bottom:/, '面板不应设置 bottom（防拉伸）');
  assert.doesNotMatch(rule, /right:/, '面板不应设置 right（防拉伸）');
});

test('面板未打开时必须真的隐藏 —— 作者 display:flex 会压过 UA 的 dialog:not([open])', () => {
  // 真机取证踩过的坑：给 .ws-pattern-import 写了 display:flex 之后，
  // 没打开的对话框一直挂在画布上（作者样式优先级永远高于 UA 样式）。
  assert.match(css, /\.phase2-workspace \.ws-help-dialog\.ws-pattern-import:not\(\[open\]\)\{display:none\}/);
});

test('面板外观全部走 --ds-* / --ws-* 令牌，warn 用 danger 而不是自造警告色', () => {
  const block = css.slice(css.indexOf('.phase2-workspace .ws-pattern-import'));
  assert.match(block, /ws-pi-status\[data-tone="warn"\]\{color:var\(--ds-color-danger\)\}/);
  // 连画布底色也不许硬编码 —— 图纸是作品数据，但底色必须跟随主题（暗色下不能留一块白）。
  const hardcoded = block.match(/#[0-9a-fA-F]{3,8}/g) || [];
  assert.deepEqual(hardcoded, [], '面板样式里不应出现任何硬编码十六进制色');
});

/* ── 六、自动裁剪：合成图上的真值断言 ───────────────────────────────── */

/** 造一张 RGBA 图：painter(x,y) 返回 [r,g,b]。 */
function makeImage(w, h, painter) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = painter(x, y);
      const i = (y * w + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
    }
  }
  return { data, w, h };
}

const BEADS = [
  [230, 60, 60], [60, 180, 90], [70, 110, 230], [245, 200, 60],
  [240, 130, 200], [90, 220, 220], [250, 250, 250], [120, 70, 180],
];

/** 图纸 10×8 格、每格 20px，四周白边，右边贴一个 7px 小格的「色号统计」块。 */
function gridWithClutter() {
  const W = 400, H = 300, CELL = 20, COLS = 10, ROWS = 8;
  const GX = 60, GY = 40;
  const LEG_X = 280, LEG_Y = 40, LEG_W = 60, LEG_H = 90, LEG_CELL = 7;
  const LINE = [40, 40, 40];
  return makeImage(W, H, (x, y) => {
    if (x >= GX && x < GX + COLS * CELL && y >= GY && y < GY + ROWS * CELL) {
      if ((x - GX) % CELL === 0 || (y - GY) % CELL === 0) return LINE;
      const c = Math.floor((x - GX) / CELL), r = Math.floor((y - GY) / CELL);
      return BEADS[(r * COLS + c) % BEADS.length];
    }
    if (x >= LEG_X && x < LEG_X + LEG_W && y >= LEG_Y && y < LEG_Y + LEG_H) {
      if ((x - LEG_X) % LEG_CELL === 0 || (y - LEG_Y) % LEG_CELL === 0) return LINE;
      return [200, 60, 60];
    }
    return [255, 255, 255];
  });
}

test('自动裁剪：白边 + 紧贴的图例块，只保留真正的豆格区', async () => {
  const { cropToGrid } = await import('../ui/pattern-import-panel.js?v=20261016-pattern-import-1');
  const { data, w, h } = gridWithClutter();
  const crop = cropToGrid(data, w, h);
  assert.ok(crop, '应当裁出结果');
  assert.equal(crop.cell, 20, '格子像素');
  assert.equal(crop.x0, 60, '左边白边被裁掉');
  assert.equal(crop.y0, 40, '上边白边被裁掉');
  assert.equal(crop.x1, 260, '右边只留到图纸末尾，图例那一格被修掉');
  assert.equal(crop.y1, 200, '下边白边被裁掉');
  assert.deepEqual(crop.cells, { cols: 10, rows: 8 }, '格数与真值一致');
  assert.deepEqual(crop.removed, { left: 60, top: 40, right: 140, bottom: 100 });
});

test('自动裁剪：没有网格的图一律不裁（保守失败，绝不把好图裁坏）', async () => {
  const { cropToGrid } = await import('../ui/pattern-import-panel.js?v=20261016-pattern-import-1');
  // 纯白：没有任何周期性结构。
  const white = makeImage(300, 200, () => [255, 255, 255]);
  assert.equal(cropToGrid(white.data, white.w, white.h), null, '纯白图不裁');
  // 随机噪点：梯度无周期。
  const noise = makeImage(300, 200, (x, y) => [((x * 37 + y * 91) % 255), ((x * 53 + y * 17) % 255), 128]);
  assert.equal(cropToGrid(noise.data, noise.w, noise.h), null, '无网格噪点不裁');
});

test('自动裁剪：图里本来就没有多余内容时不裁（避免无意义改写）', async () => {
  const { cropToGrid } = await import('../ui/pattern-import-panel.js?v=20261016-pattern-import-1');
  const CELL = 20, COLS = 6, ROWS = 5;
  const W = COLS * CELL, H = ROWS * CELL;
  const only = makeImage(W, H, (x, y) => {
    if (x % CELL === 0 || y % CELL === 0) return [40, 40, 40];
    const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
    return BEADS[(r * COLS + c) % BEADS.length];
  });
  assert.equal(cropToGrid(only.data, only.w, only.h), null, '铺满的图纸不裁');
});

test('自动裁剪：整幅铺满、且被一种豆色占满时不裁（众数是豆色，不是纸边）', async () => {
  const { cropToGrid } = await import('../ui/pattern-import-panel.js?v=20261016-pattern-import-1');
  // 全幅铺满（四角都是豆）、九成格子是同一种红，右下角一小块绿。
  // 众数会落在红色上，但红色列被格线切成长度只有 cell-1 的碎片，凑不出纸边带。
  const CELL = 20, COLS = 10, ROWS = 8;
  const W = COLS * CELL, H = ROWS * CELL;
  const dom = makeImage(W, H, (x, y) => {
    if (x % CELL === 0 || y % CELL === 0) return [40, 40, 40];
    const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
    if (c >= 8 && r >= 6) return [60, 180, 90];
    return [230, 60, 60];
  });
  assert.equal(cropToGrid(dom.data, dom.w, dom.h), null, '铺满且单色主导的图纸不裁');
});

test('自动裁剪：图纸中间被同色块围住的空白格不把图纸劈成两半（补洞）', async () => {
  const { cropToGrid } = await import('../ui/pattern-import-panel.js?v=20261016-pattern-import-1');
  const CELL = 20, COLS = 10, ROWS = 8;
  const W = 400, H = 300, GX = 60, GY = 40;
  const LINE = [40, 40, 40];
  const holed = makeImage(W, H, (x, y) => {
    // 中间 2×2 格是纯白、连格线都不画 —— 模拟图纸里一块真的空白。
    if (x >= 160 && x < 200 && y >= 100 && y < 140) return [255, 255, 255];
    if (x >= GX && x < GX + COLS * CELL && y >= GY && y < GY + ROWS * CELL) {
      if ((x - GX) % CELL === 0 || (y - GY) % CELL === 0) return LINE;
      const c = Math.floor((x - GX) / CELL), r = Math.floor((y - GY) / CELL);
      return BEADS[(r * COLS + c) % BEADS.length];
    }
    return [255, 255, 255];
  });
  const crop = cropToGrid(holed.data, holed.w, holed.h);
  assert.ok(crop, '应当裁出结果');
  assert.equal(crop.x0, 60, '左边白边被裁掉');
  assert.equal(crop.y0, 40, '上边白边被裁掉');
  assert.equal(crop.x1, 260, '中间的空白格被补回内容，右边不多裁');
  assert.equal(crop.y1, 200, '下边白边被裁掉');
  assert.deepEqual(crop.cells, { cols: 10, rows: 8 }, '整张图纸都在，没有被劈成两半');
});

test('自动裁剪：色号统计表比图纸宽时仍取图纸（最大矩形，不是逐轴取最长）', async () => {
  const { cropToGrid } = await import('../ui/pattern-import-panel.js?v=20261016-pattern-import-1');
  // 图纸 8×6，下方压一条 12×3 的宽表 —— 逐轴取最长会拼出 12×6 的假矩形。
  const CELL = 20, GX = 40, GY = 60, COLS = 8, ROWS = 6;
  const LX = 100, LY = 200, LCOLS = 12, LROWS = 3;
  const LINE = [40, 40, 40];
  const W = 400, H = 300;
  const wide = makeImage(W, H, (x, y) => {
    if (x >= GX && x < GX + COLS * CELL && y >= GY && y < GY + ROWS * CELL) {
      if ((x - GX) % CELL === 0 || (y - GY) % CELL === 0) return LINE;
      const c = Math.floor((x - GX) / CELL), r = Math.floor((y - GY) / CELL);
      return BEADS[(r * COLS + c) % BEADS.length];
    }
    if (x >= LX && x < LX + LCOLS * CELL && y >= LY && y < LY + LROWS * CELL) {
      if ((x - LX) % CELL === 0 || (y - LY) % CELL === 0) return LINE;
      return [200, 60, 60];
    }
    return [255, 255, 255];
  });
  const crop = cropToGrid(wide.data, wide.w, wide.h);
  assert.ok(crop, '应当裁出结果');
  assert.equal(crop.x0, 40, '左边白边被裁掉');
  assert.equal(crop.y0, 60, '上边白边被裁掉');
  assert.equal(crop.x1, 200, '右边只留到图纸末尾');
  assert.equal(crop.y1, 180, '下边那条宽表被整块丢掉');
  assert.deepEqual(crop.cells, { cols: 8, rows: 6 }, '取的是面积最大的豆格区');
});

/* ── 六、裁切手感优化（用户 2026-10-16 实测：「裁切边框选择困难」） ───── */

test('手柄命中半径按屏幕像素恒定 —— 大图上不再「看得见却点不中」', () => {
  assert.ok(panel.includes('const HANDLE_HIT_CSS = 15;'), '命中半径常量必须以 CSS 像素计');
  assert.ok(
    panel.includes('const handleHitRaw = () => HANDLE_HIT_CSS / Math.max(0.02, rawToCssScale());'),
    '命中半径要按显示比例换算回 raw',
  );
  assert.ok(panel.includes('const hit = handleHitRaw();'), 'handleAt 用的是换算后的半径');
  assert.ok(!panel.includes('const HANDLE_HIT = 14;'), '旧的 raw 恒定命中半径必须删掉');
  // 显示比例在画调整视图时记录，没有它命中半径无从换算。
  assert.ok(panel.includes('state.viewScale = scale;'));
});

test('拖动吸附到格线与图像边缘，按住 Alt 临时关闭', () => {
  assert.ok(panel.includes('const SNAP_CSS = 8;'));
  assert.ok(panel.includes('const snapEdge = (v, far) => {'));
  assert.ok(panel.includes('const g = Math.round(v / cell) * cell;'), '格线吸附目标');
  assert.ok(panel.includes('if (v <= tol) return 0;'), '贴左边 / 上边');
  assert.ok(panel.includes('if (far != null && far - v <= tol) return far;'), '贴右边 / 下边');
  assert.ok(panel.includes('if (handle === "new") return rect;'), '拉新框不吸附');
  assert.ok(
    panel.includes('state.manual = event.altKey ? next : snapCropRect(next, cropDrag.handle);'),
    'Alt 关吸附的逃生口',
  );
  // 吸附之后仍要守住最小边长与图像边界
  assert.ok(panel.includes('if (handle.includes("w")) x0 = cropClamp(snapEdge(x0, null), 0, x1 - min);'));
  assert.ok(panel.includes('if (handle.includes("e")) x1 = cropClamp(snapEdge(x1, rw), x0 + min, rw);'));
});

test('框内格线用绝对相位 —— 和吸附目标落在同一批线上', () => {
  assert.ok(
    panel.includes('for (let x = Math.ceil(x0 / cell) * cell; x <= x1; x += cell)'),
    '竖线从图像原点起跳（不是从框原点）',
  );
  assert.ok(
    panel.includes('for (let y = Math.ceil(y0 / cell) * cell; y <= y1; y += cell)'),
    '横线同上',
  );
});

test('悬停按手柄换方向光标，松手 / 退出调整态复原', () => {
  assert.ok(panel.includes('const CURSOR_BY_HANDLE = {'));
  assert.ok(panel.includes('nw: "nwse-resize", se: "nwse-resize",'));
  assert.ok(panel.includes('ne: "nesw-resize", sw: "nesw-resize",'));
  assert.ok(panel.includes('move: "move", new: "crosshair",'));
  assert.ok(panel.includes('if (!cropDrag) { syncCropCursor(event); return; }'));
  assert.ok(panel.includes('els.canvas.style.cursor = "";'), '松手 / 退出时复原');
});

test('手柄视觉加大到 15px，与命中半径同尺度', () => {
  assert.ok(panel.includes('const hs = 7.5 / scale;'), '视觉 15px（半边长 7.5，按 scale 换算）');
  assert.ok(panel.includes('ctx.lineWidth = 2.5 / scale;'), '描边加粗');
});

/* ── 七、参考图「和作品对齐大小」（用户 2026-10-16 实测第二问） ─────── */

test('适配下拉多了「精确对齐（拉伸）」档，且浮动条有一键「对齐作品」', () => {
  assert.ok(workspace.includes('<option value="stretch">精确对齐（拉伸）</option>'));
  assert.ok(workspace.includes("id='ws-ref-align-artwork'"));
  assert.ok(
    workspace.includes(
      "refAlignButton.addEventListener('click',()=>store.setState({reference:{fit:'stretch',offsetX:0,offsetY:0,scale:1}}));",
    ),
    '一键对齐 = 拉伸档 + 位置归零 + 缩放 100%',
  );
});
