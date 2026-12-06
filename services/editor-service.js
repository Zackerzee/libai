import { getSelectionRenderData } from './selection-render-cache.mjs';
import { cloneSelectionMask } from './selection-mask.mjs';
import { isCompactGrid, cloneCompactGrid, createCompactGrid, compactGridData, compactGridCounts, markCompactGridChanged } from './compact-grid.mjs';
import { selectionContains, selectionCells } from "./selection-service.js";
import { shapeCells, expandBrush, lineCells } from "./shapes-service.js";
import { cleanPixelPerfectPath } from "./pixel-perfect-stroke.js";
import { createCellCommand, createStructureCommand, isEditorCommand } from "./editor-command.js?v=20261111-large-grid-1";
import { symmetryBrushCells } from "./symmetry-service.js";
import { paletteIdOf } from "./palette-identity.js";
import { getPaletteIndex, getPaletteUsageCounts, inspectPaletteCell } from "./palette-usage.js?v=20261111-edit-perf-1";
import { findSimilarPaletteColors, detectRarePaletteColors } from "./palette-diagnostics.js";
import { buildColorComponents } from "./structural-diagnostics.js?v=20261111-large-grid-1";
import { computeExternalEmpty, computeOuterOutline, computeInnerOutline } from "./outline-service.js?v=20261202-inner-outline";
import { stepDarker, stepLighter } from "./color-ramp-service.js";
import {restoreHistoryCommand} from './editor-history-codec.mjs?v=20261111-large-grid-1';

function* selectionRuns(selection,width,height){
 const x0=selection?Math.max(0,selection.x0):0,x1=selection?Math.min(width-1,selection.x1):width-1;
 const y0=selection?Math.max(0,selection.y0):0,y1=selection?Math.min(height-1,selection.y1):height-1;
 const rows=selection?.mask?getSelectionRenderData(selection).rows:null;
 for(let y=y0;y<=y1;y++)for(const [a,b]of rows?(rows.get(y)||[]):[[x0,x1]]){
  const left=Math.max(a,x0),right=Math.min(b,x1);if(left<=right)yield [y,left,right];
 }
}

const cloneGrid = (grid) => isCompactGrid(grid) ? cloneCompactGrid(grid) : grid.map((row) => row.map((color) => (color ? { ...color, rgb: Array.isArray(color.rgb) ? [...color.rgb] : color.rgb } : null)));

// 顺时针 turns × 90°。奇数圈会交换宽高，因此返回的矩阵长宽与输入不同。
export function rotateGrid(grid, turns) {
  const height = grid.length, width = grid[0]?.length || 0;
  const clone = (color) => (color ? { ...color, rgb: Array.isArray(color.rgb) ? [...color.rgb] : color.rgb } : null);
  if (!height || !width) return cloneGrid(grid);
  if (isCompactGrid(grid)) {
    const {indices,palette}=compactGridData(grid), nextWidth=turns===2?width:height, nextHeight=turns===2?height:width;
    const rotated=new Int32Array(indices.length);
    for(let y=0;y<nextHeight;y++)for(let x=0;x<nextWidth;x++){
      const source=turns===2?(height-1-y)*width+width-1-x:turns===1?(height-1-x)*width+y:x*width+width-1-y;
      rotated[y*nextWidth+x]=indices[source];
    }
    return createCompactGrid({width:nextWidth,height:nextHeight,indices:rotated,palette,copy:false});
  }
  if (turns === 2) {
    return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => clone(grid[height - 1 - y][width - 1 - x])));
  }
  if (turns === 1) {
    return Array.from({ length: width }, (_, y) => Array.from({ length: height }, (_, x) => clone(grid[height - 1 - x][y])));
  }
  return Array.from({ length: width }, (_, y) => Array.from({ length: height }, (_, x) => clone(grid[x][width - 1 - y])));
}

export function createEditorService(bridge, { limit = 100, onHistoryChange = () => {}, clipboardLimit = 8, setSelection = null, historyBytes = 256 * 1024 * 1024 } = {}) {
  const undoStack = [], redoStack = [];
  const historySnapshots = new WeakSet();
  const clone = (color) => color ? { ...color, rgb: Array.isArray(color.rgb) ? [...color.rgb] : color.rgb } : null;
  const same = (a, b) => paletteIdOf(a) === paletteIdOf(b);
  const result = () => bridge.getResult();
  const locked = (x, y) => Boolean(bridge.isCellLocked?.(x, y));
  const anyLocked = grid => typeof bridge.getTemplateLockMask === 'function'
    ? Boolean(bridge.getTemplateLockMask()?.some(row=>row.some(Boolean)))
    : grid.some((row,y)=>row.some((_,x)=>locked(x,y)));
  const colorFor = (identity) => bridge.getPaletteColors().find((color) => paletteIdOf(color) === String(identity || "") || color.code.toUpperCase() === String(identity || "").trim().toUpperCase()) || null;
  let stroke = null;
  // 网格修改后才失效，普通鼠标移动或 UI 重绘直接复用统计结果。
  let paletteIndex = null, selectionUsageCache = null;
  const invalidateUsageCounts = () => { paletteIndex = null; selectionUsageCache = null; };
  const currentPaletteIndex = () => paletteIndex || (paletteIndex = getPaletteIndex(result().grid));
  const currentUsageCounts = () => isCompactGrid(result().grid) ? getPaletteUsageCounts(result().grid) : new Map([...currentPaletteIndex()].map(([paletteId, entry]) => [paletteId, entry.count]));
  // 剪贴板存「相对选区左上角的偏移」，粘贴时把选区左上角对齐到目标格。
  // 空豆也一并入板（矩形选区＝真正的图章），因此粘贴会覆盖目标区域的空白格。
  let clipboard = null;
  const clipboardHistory = [];
  const cloneClipboard = (value) => ({ ...value, entries: value.entries.map((entry) => ({ ...entry, color: clone(entry.color) })) });
  const cloneSelection = (value) => value ? { ...value, ...(value.mask ? { mask: cloneSelectionMask(value.mask) } : {}) } : null;
  // 豆格类历史只在画布宽高不变时有效；结构类历史自带整幅快照，永远有效。
  // 宽高一旦改变，按旧宽高记录的豆格动作坐标已不可信，必须剔除而不是硬套。
  const pruneFor = (width, height) => {
    const valid = (entry) => entry.kind !== "cells" || (entry.width === width && entry.height === height);
    for (let index = undoStack.length - 1; index >= 0; index -= 1) if (!valid(undoStack[index])) undoStack.splice(index, 1);
    for (let index = redoStack.length - 1; index >= 0; index -= 1) if (!valid(redoStack[index])) redoStack.splice(index, 1);
  };
  const estimatedBytes = entry => entry.historyBytes || (entry.kind === 'structure' || entry.kind === 'template'
    ? Math.max(1,Number(entry.width)||0) * Math.max(1,Number(entry.height)||0) * 8
    : Math.max(1,Number(entry.affectedCells)||0) * 128);
  const trimHistory = () => { let bytes=undoStack.reduce((sum,item)=>sum+estimatedBytes(item),0)+redoStack.reduce((sum,item)=>sum+estimatedBytes(item),0);
    while(undoStack.length>1 && (undoStack.length>limit || bytes>historyBytes))bytes-=estimatedBytes(undoStack.shift());
    while(redoStack.length>1 && bytes>historyBytes)bytes-=estimatedBytes(redoStack.shift());
  };
  const record = (command) => {
    if (!isEditorCommand(command) || (command.kind === "cells" && !command.affectedCells)) return false;
    undoStack.push(command);
    redoStack.length = 0;
    trimHistory();
    onHistoryChange();
    return true;
  };
  const run = (command) => {
    if (!isEditorCommand(command) || !command.execute()) return false;
    invalidateUsageCounts();
    record(command);
    if (command.kind === "structure") pruneFor(command.width, command.height);
    return true;
  };
  const cellCommand = (type, label, changes) => createCellCommand(bridge, {
    type, label, changes, width: result().width, height: result().height,
  });
  const commit = (type, label, changes) => !changes.length ? false : run(cellCommand(type, label, changes));
  // 「格 → 目标颜色」的显式映射是各种编辑动作的公共出口：
  // 画笔、形状、粘贴、移动都能表达成它，于是撤销/重做只需处理一种历史载荷。
  const changesFromMap = (map) => {
    const changes = [];
    for (const [id, after] of map) {
      const [x, y] = id.split(",").map(Number);
      if (!result().grid[y] || x < 0 || x >= result().grid[y].length) continue;
      const before = bridge.getCell(x, y);
      if (same(before, after)) continue;
      changes.push({ x, y, before: clone(before), after: clone(after) });
    }
    return changes;
  };
  const changesFor = (cells, after) => {
    const map = new Map();
    for (const { x, y } of cells) map.set(`${x},${y}`, clone(after));
    return changesFromMap(map);
  };
  // 选区 → 格列表。宽高取当前图纸，越界格由 selectionCells 自行裁剪。
  const selectedCells = (selection) => {
    if(!selection)return [];
    const {grid,width,height}=result();
    const area=Math.max(0,Math.min(width-1,selection.x1)-Math.max(0,selection.x0)+1)*Math.max(0,Math.min(height-1,selection.y1)-Math.max(0,selection.y0)+1);
    if(isCompactGrid(grid)&&area>250_000)throw new Error('当前操作的选区过大，请先裁剪需要的区域后再操作');
    return selectionCells(selection,width,height);
  };
  const shapeLabel = (kind) => ({ line: "直线", rect: "矩形", ellipse: "圆形" }[kind] || kind);
  // 形状与笔宽的合成只写一份：预览与提交都走它，保证「所见即所得」。
  const shapePlan = (kind, start, end, { filled = false, size = 1, shape = "round" } = {}) => {
    const cells = shapeCells(kind, start, end, { filled });
    return size > 1 ? expandBrush(cells, size, shape) : cells;
  };
  // Full artwork edits keep typed snapshots instead of millions of change objects.
  const compactBulk = (type,label,match,after,selection=null,seed=null) => {
    const {grid,width,height}=result();
    if(!isCompactGrid(grid)||typeof bridge.replaceGridStructure!=='function')return false;
    const data=compactGridData(grid),before={grid:cloneGrid(grid),width,height},next=cloneGrid(grid);
    const original=next[0][0];next[0][0]=after;const target=compactGridData(next).indices[0];next[0][0]=original;
    const dest=compactGridData(next).indices,identities=data.palette.map(paletteIdOf),matches=data.palette.map(c=>match(paletteIdOf(c),c));
    const hasMask=typeof bridge.getTemplateLockMask==='function',mask=hasMask?bridge.getTemplateLockMask():null;
    const writable=(x,y)=>hasMask?mask?.[y]?.[x]!==true:!locked(x,y);
    let changed=0;
    const apply=(p,x,y)=>{if(dest[p]!==target&&writable(x,y)){dest[p]=target;changed++;}};
    if(seed){
      const [sx,sy]=seed;if(sx<0||sy<0||sx>=width||sy>=height)return false;
      const from=paletteIdOf(grid[sy][sx]),queue=new Uint32Array(dest.length),seen=new Uint8Array(dest.length);let head=0,tail=1;queue[0]=sy*width+sx;seen[queue[0]]=1;
      const visit=n=>{if(!seen[n]){seen[n]=1;queue[tail++]=n;}};
      while(head<tail){const p=queue[head++],at=data.indices[p];if((at<0?paletteIdOf(null):identities[at])!==from)continue;const x=p%width,y=Math.floor(p/width);apply(p,x,y);
        if(x>0)visit(p-1);if(x+1<width)visit(p+1);if(y>0)visit(p-width);if(y+1<height)visit(p+width);
      }
    }else{
      for(const [y,left,right]of selectionRuns(selection,width,height))for(let x=left;x<=right;x++){
        const p=y*width+x,at=data.indices[p];
        if(!(at<0?match(paletteIdOf(null),null):matches[at]))continue;
        apply(p,x,y);
      }
    }
    if(!changed)return false;
    markCompactGridChanged(next);
    return run(createStructureCommand(bridge,{type,label:typeof label==='function'?label(changed):label,before,after:{grid:next,width,height}}));
  };
  const api = {
    getCell: (x, y) => bridge.getCell(x, y),
    getPaletteColors: () => bridge.getPaletteColors(),
    getPaletteUsageCounts: currentUsageCounts,
    getUsedPaletteColor(identity) {
      if(isCompactGrid(result().grid)){
        const grid=result().grid,key=String(identity||''),data=compactGridData(grid),counts=compactGridCounts(grid);
        const matches=data.palette.map((color,index)=>paletteIdOf(color)===key&&counts.get(index)>0?index:-1).filter(index=>index>=0);
        if(matches.length===1)return data.palette[matches[0]];
        if(matches.length>1){const candidates=new Set(matches);for(const index of data.indices)if(candidates.has(index))return data.palette[index];}
        return colorFor(identity);
      }
      return currentPaletteIndex().get(String(identity || ""))?.color || colorFor(identity);
    },
    getColorUsage(identity) {
      const key = paletteIdOf(colorFor(identity)) || String(identity || "");
      return currentUsageCounts().get(key) || 0;
    },
    inspectCell(x, y) { return inspectPaletteCell(result().grid, x, y, currentUsageCounts()); },
    getSelectionPaletteUsage(selection) {
      if (!selection) return new Map();
      if (selectionUsageCache?.selection === selection) return new Map(selectionUsageCache.usage);
      const usage = new Map();
      if(isCompactGrid(result().grid)){
        const {indices,palette,width,height}=compactGridData(result().grid),ids=palette.map(paletteIdOf);
        const counts=new Uint32Array(palette.length),order=[];
        for(const [y,left,right]of selectionRuns(selection,width,height))for(let x=left;x<=right;x++){const at=indices[y*width+x];if(at>=0){if(!counts[at])order.push(at);counts[at]++;}}
        for(const at of order){const id=ids[at];usage.set(id,(usage.get(id)||0)+counts[at]);}
        selectionUsageCache={selection,usage};return new Map(usage);
      }
      for (const { x, y } of selectedCells(selection)) {
        const paletteId = paletteIdOf(bridge.getCell(x, y));
        if (paletteId) usage.set(paletteId, (usage.get(paletteId) || 0) + 1);
      }
      selectionUsageCache = { selection, usage };
      return new Map(usage);
    },
    findSimilarPaletteColors(paletteId, options) { return findSimilarPaletteColors(bridge.getPaletteColors(), paletteId, options); },
    detectRarePaletteColors(options) { return detectRarePaletteColors(currentPaletteIndex(), options); },
    // 默认来源 = 整个作品（外轮廓自动描边）。另外三种都是「先指定范围再描」，
    // 只有它不需要用户先点选色块或拉选区 —— 这正是营销页承诺的「自动描边」。
    planOutline({ sourceMode="artwork", selectedCell=null, selectedPaletteId=null, selection=null, thickness=1, connectivity=4, includeHoles=false, overwrite=false, position="outer" }={}) {
      const grid=result().grid; if(isCompactGrid(grid)&&result().width*result().height>1_000_000)throw new Error("超大图请先选取局部区域再描边");let sourceCells=[];
      // artwork：所有非空格子一起构成剪影。computeOuterOutline 在 includeHoles=false 时
      // 本就会用「全部非空」重算剪影，所以传全量即等价于「整图外轮廓」，内部孔洞默认不计。
      if(sourceMode==="artwork") grid.forEach((row,y)=>row.forEach((color,x)=>{if(color!=null)sourceCells.push({x,y});}));
      else if(sourceMode==="selection") sourceCells=selectedCells(selection).filter(({x,y})=>grid[y]?.[x]);
      else if(sourceMode==="palette") grid.forEach((row,y)=>row.forEach((color,x)=>{if(paletteIdOf(color)===selectedPaletteId)sourceCells.push({x,y});}));
      else if(selectedCell){const index=buildColorComponents(grid,{connectivity:4});const id=index.cellToComponent.get(`${selectedCell.x},${selectedCell.y}`);sourceCells=index.components[id]?.cells.map(c=>({...c}))||[];}
      const compute = position === "inner" ? computeInnerOutline : computeOuterOutline;
      const plan=compute(sourceCells,grid,{thickness,connectivity,includeHoles,overwrite});
      return position === "inner" ? {...plan,outlineCells:plan.outlineCells.filter(({x,y})=>!locked(x,y))} : plan;
    },
    applyOutlinePlan(plan, code) {
      const after=colorFor(code); if(!after||!plan?.outlineCells?.length)return false;
      return commit("OUTLINE",`结构描边：${after.code} · ${plan.outlineCells.length} 颗`,changesFor(plan.outlineCells,after));
    },
    invalidateUsageCounts,
    resolveColor: colorFor,
    setCellColor(x, y, code) {
      const before = bridge.getCell(x, y), after = colorFor(code);
      if (!after) return false;
      return commit("CELL_COLOR_CHANGE", `单豆：${before?.code || "空白"} → ${after.code}`, changesFor([{ x, y }], after));
    },
    replaceColor(fromPaletteId, toPaletteId, selection = null) {
      const after = colorFor(toPaletteId);
      const fromIdentity = paletteIdOf(colorFor(fromPaletteId)) || String(fromPaletteId);
      if (!after || fromIdentity === paletteIdOf(after)) return false;
      if(isCompactGrid(result().grid))return compactBulk(selection?'REGION_CHANGE':'COLOR_REPLACE',`替换：${colorFor(fromPaletteId)?.code||fromPaletteId} → ${after.code}`,id=>id===fromIdentity,after,selection);
      const changes = [];
      result().grid.forEach((row, y) => row.forEach((before, x) => {
        if (paletteIdOf(before) !== fromIdentity) return;
        if (selection && !selectionContains(selection, x, y)) return;
        changes.push({ x, y, before: clone(before), after: clone(after) });
      }));
      return commit(selection ? "REGION_CHANGE" : "COLOR_REPLACE", `替换：${colorFor(fromPaletteId)?.code || fromPaletteId} → ${after.code}`, changes);
    },
    replaceColorInSelection(fromCode, toCode, selection) { return this.replaceColor(fromCode, toCode, selection); },
    recolorSelection(selection, toPaletteId) {
      const after = colorFor(toPaletteId);
      if (!selection || !after) return false;
      if(isCompactGrid(result().grid))return compactBulk('REGION_CHANGE',`选区全部换色 → ${after.code}`,(_,cell)=>cell!==null,after,selection);
      const cells = selectedCells(selection).filter(({ x, y }) => bridge.getCell(x, y) != null);
      return commit("REGION_CHANGE", `选区全部换色 → ${after.code}`, changesFor(cells, after));
    },
    mergePaletteColors(sourcePaletteIds, targetPaletteId) {
      const after=colorFor(targetPaletteId), targetId=paletteIdOf(after);
      const sources=new Set((sourcePaletteIds||[]).map((id)=>paletteIdOf(colorFor(id))||String(id)).filter((id)=>id&&id!==targetId));
      if(!after||!sources.size)return false;
      if(isCompactGrid(result().grid))return compactBulk('COLOR_MERGE',count=>`合并 ${sources.size} 种颜色 → ${after.code}：${count} 颗`,id=>sources.has(id),after);
      const changes=[];
      result().grid.forEach((row,y)=>row.forEach((before,x)=>{if(sources.has(paletteIdOf(before)))changes.push({x,y,before:clone(before),after:clone(after)});}));
      return commit("COLOR_MERGE",`合并 ${sources.size} 种颜色 → ${after.code}：${changes.length} 颗`,changes);
    },
    applyRepairChanges(repairs, label = "采用修复建议") {
      const map = new Map();
      for (const repair of repairs || []) {
        const after = colorFor(repair.targetPaletteId);
        if (!after) continue;
        for (const { x, y } of repair.cells || [repair]) {
          const id = `${x},${y}`, existing = map.get(id);
          if (existing && paletteIdOf(existing) !== paletteIdOf(after)) return false;
          const before = bridge.getCell(x, y);
          if (repair.sourcePaletteId && paletteIdOf(before) !== repair.sourcePaletteId) continue;
          map.set(id, clone(after));
        }
      }
      const changes = changesFromMap(map);
      return commit("APPLY_REPAIR_SUGGESTION", `${label}：${changes.length} 颗`, changes);
    },
    applyCells(cells, code, type = "BRUSH_STROKE", label = null) {
      const color = colorFor(code); if (!color) return false;
      return commit(type, label || `画笔：${color.code}`, changesFor(cells, color));
    },
    eraseCells(cells, label = null) { const changes = changesFor(cells, null); return commit("ERASE", label || `擦除：${changes.length} 豆`, changes); },
    eraseSelection(selection) { if (!selection) return false; if(isCompactGrid(result().grid))return compactBulk('ERASE',count=>`擦除：${count} 豆`,(_,cell)=>cell!==null,null,selection);const { width, height } = result(); return this.eraseCells(selectionCells(selection, width, height)); },
    beginStroke(code = null, { size = 1, shape = "square", symmetry = null, pixelPerfect = false, inkMode = "normal", rampPaletteIds = [] } = {}) {
      stroke = { code, size, shape, symmetry, pixelPerfect:Boolean(pixelPerfect && size === 1), inkMode, rampPaletteIds:[...rampPaletteIds], path:[], cells:new Map(), active:new Set(), last:null };
      return true;
    },
    strokeCell(x, y) {
      if (!stroke || !result().grid[y] || x < 0 || x >= result().grid[y].length) return false;
      const shading = stroke.inkMode === "darker" || stroke.inkMode === "lighter";
      const after = stroke.code ? colorFor(stroke.code) : null;
      if (!shading && stroke.code && !after) return false;
      const segment = stroke.last ? lineCells(stroke.last.x,stroke.last.y,x,y).slice(1) : [{x,y}];
      // 普通笔迹只追加新线段。只有像素完美模式会撤回旧拐角，才需要重算整条路径。
      if (stroke.pixelPerfect) stroke.path.push(...segment);
      stroke.last={x,y};
      const centers = stroke.pixelPerfect ? cleanPixelPerfectPath(stroke.path) : segment;
      const desiredCells = symmetryBrushCells(centers, result().width, result().height, { size:stroke.size, shape:stroke.shape, symmetry:stroke.symmetry });
      let touched = false;
      if (stroke.pixelPerfect) {
        const desired = new Set(desiredCells.filter((cell)=>result().grid[cell.y]&&cell.x>=0&&cell.x<result().grid[cell.y].length).map((cell)=>`${cell.x},${cell.y}`));
        for (const id of stroke.active) if (!desired.has(id)) {
          const original=stroke.cells.get(id); if (original && !locked(original.x,original.y)) bridge.applyCellChanges([{x:original.x,y:original.y,after:clone(original.before)}],{live:true});
          stroke.active.delete(id); touched=true;
        }
      }
      for (const cell of desiredCells) {
        const row=result().grid[cell.y]; if(!row||cell.x<0||cell.x>=row.length||locked(cell.x,cell.y)) continue;
        const id=`${cell.x},${cell.y}`;
        if (!stroke.cells.has(id)) {
          const before=clone(bridge.getCell(cell.x,cell.y));
          const beforeId=paletteIdOf(before);
          const targetId=shading?(stroke.inkMode==="lighter"?stepLighter(stroke.rampPaletteIds,beforeId):stepDarker(stroke.rampPaletteIds,beforeId)):null;
          const target=shading?(targetId!==beforeId?colorFor(targetId):before):after;
          stroke.cells.set(id,{x:cell.x,y:cell.y,before,after:clone(target)});
        }
        if (stroke.active.has(id)) continue;
        const original=stroke.cells.get(id); stroke.active.add(id);
        if (!same(bridge.getCell(cell.x,cell.y),original.after)) { bridge.applyCellChanges([{x:cell.x,y:cell.y,after:clone(original.after)}],{live:true}); touched=true; }
      }
      if (touched) invalidateUsageCounts();
      return touched;
    },
    endStroke() {
      if (!stroke) return false;
      const { code, cells, active, inkMode } = stroke; stroke = null;
      const changes = [...active].map((id)=>cells.get(id)).filter(({before,after})=>!same(before,after));
      if (changes.length) bridge.applyCellChanges([], { finalize: true });
      if (changes.length) invalidateUsageCounts();
      return changes.length ? record(cellCommand(
        inkMode !== "normal" ? "SHADING_STROKE" : code ? "BRUSH_STROKE" : "ERASE_STROKE",
        inkMode === "darker" ? `加深：${changes.length} 豆` : inkMode === "lighter" ? `提亮：${changes.length} 豆` : code ? `画笔：${code}` : `擦除：${changes.length} 豆`,
        changes,
      )) : false;
    },
    cancelStroke() { if (!stroke) return; bridge.applyCellChanges([...stroke.cells.values()].filter(({x,y})=>!locked(x,y)).map(({x,y,before})=>({x,y,after:clone(before)}))); stroke = null; invalidateUsageCounts(); },
    // 形状工具：预览与提交共用 shapePlan，杜绝「预览一套、落笔另一套」。
    previewShape(kind, start, end, options = {}) { return shapePlan(kind, start, end, options); },
    applyShape(kind, start, end, code, options = {}) {
      const color = colorFor(code);
      if (!color) return false;
      const cells = shapePlan(kind, start, end, options);
      return commit("SHAPE", `形状：${shapeLabel(kind)}${options.filled ? "（实心）" : ""}`, changesFor(cells, color));
    },
    // 剪贴板与选区搬移。四者都建立在 selectedCells / changesFromMap 之上。
    copySelection(selection) {
      const cells = selectedCells(selection);
      if (!cells.length) return false;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const { x, y } of cells) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
      const entries = cells.map(({ x, y }) => ({ dx: x - minX, dy: y - minY, color: clone(bridge.getCell(x, y)) }));
      clipboard = {
        entries,
        width: maxX - minX + 1,
        height: maxY - minY + 1,
        beads: entries.filter((entry) => entry.color).length,
      };
      clipboardHistory.unshift(cloneClipboard(clipboard));
      clipboardHistory.length = Math.min(clipboardHistory.length, Math.max(1, Math.floor(clipboardLimit) || 8));
      return true;
    },
    cutSelection(selection) { return this.copySelection(selection) ? this.eraseSelection(selection) : false; },
    hasClipboard: () => Boolean(clipboard && clipboard.entries.length),
    getClipboard() { return clipboard ? { width: clipboard.width, height: clipboard.height, beads: clipboard.beads } : null; },
    getClipboardHistory() { return clipboardHistory.map(cloneClipboard); },
    selectClipboardHistory(index) {
      if (!Number.isInteger(index) || index < 0 || !clipboardHistory[index]) return false;
      clipboard = cloneClipboard(clipboardHistory[index]);
      return true;
    },
    clearClipboardHistory() { clipboardHistory.length = 0; clipboard = null; },
    pasteClipboard(x, y) {
      if (!clipboard) return false;
      const map = new Map();
      for (const { dx, dy, color } of clipboard.entries) map.set(`${x + dx},${y + dy}`, clone(color));
      return commit("PASTE", `粘贴：${clipboard.beads} 豆`, changesFromMap(map));
    },
    moveSelection(selection, dx, dy) {
      const cells = selectedCells(selection);
      const width = result().width, height = result().height;
      if (!cells.length || (!dx && !dy)) return false;
      if (cells.some(({ x, y }) => locked(x, y) || locked(x + dx, y + dy))) return false;
      const map = new Map();
      // 先清空原位置、再写入新位置。两趟都读原始网格，所以「搬走」与「搬到」合并成一步历史，
      // 撤销时整体回退，不会出现中途半截状态。
      for (const { x, y } of cells) map.set(`${x},${y}`, null);
      for (const { x, y } of cells) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        map.set(`${nx},${ny}`, clone(bridge.getCell(x, y)));
      }
      return commit("MOVE_SELECTION", `移动选区：${dx >= 0 ? "+" : ""}${dx}, ${dy >= 0 ? "+" : ""}${dy}`, changesFromMap(map));
    },
    planSelectionTransform(selection, kind, { dx = 0, dy = 0 } = {}) {
      const cells = selectedCells(selection);
      if (!cells.length || !["move", "rotate", "flipX", "flipY"].includes(kind) || (kind === "move" && (!Number.isFinite(dx) || !Number.isFinite(dy)))) return null;
      if (cells.some(({ x, y }) => locked(x, y))) return null;
      const { width, height } = result();
      let x0 = width, y0 = height, x1 = -1, y1 = -1;
      for (const { x, y } of cells) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const map = new Map(cells.map(({ x, y }) => [`${x},${y}`, null]));
      const mask = new Set();
      for (const { x, y } of cells) {
        const rx = x - x0, ry = y - y0;
        const nx = x0 + (kind === "rotate" ? h - 1 - ry : kind === "flipX" ? w - 1 - rx : rx) + (kind === "move" ? Math.round(dx) : 0);
        const ny = y0 + (kind === "rotate" ? rx : kind === "flipY" ? h - 1 - ry : ry) + (kind === "move" ? Math.round(dy) : 0);
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (locked(nx, ny)) return null;
        map.set(`${nx},${ny}`, clone(bridge.getCell(x, y)));
        mask.add(`${nx},${ny}`);
      }
      const nextSelection = mask.size ? { kind: selection.kind, x0: width, y0: height, x1: -1, y1: -1, mask } : null;
      for (const id of mask) {
        const [x, y] = id.split(",").map(Number);
        nextSelection.x0 = Math.min(nextSelection.x0, x); nextSelection.y0 = Math.min(nextSelection.y0, y);
        nextSelection.x1 = Math.max(nextSelection.x1, x); nextSelection.y1 = Math.max(nextSelection.y1, y);
      }
      const beforeCells = [...map.keys()].map((id) => {
        const [x, y] = id.split(",").map(Number);
        return { x, y, color: clone(bridge.getCell(x, y)) };
      });
      return { kind, width, height, beforeCells, changes: changesFromMap(map), beforeSelection: cloneSelection(selection), nextSelection };
    },
    applySelectionTransform(plan) {
      if (!plan || plan.width !== result().width || plan.height !== result().height || !plan.changes.length) return false;
      if (plan.beforeCells.some(({ x, y }) => locked(x, y))) return false;
      if (plan.beforeCells.some(({ x, y, color }) => !same(bridge.getCell(x, y), color))) return false;
      const labels = { move: "移动选区", rotate: "选区顺时针旋转 90°", flipX: "选区水平翻转", flipY: "选区垂直翻转" };
      const command = cellCommand("SELECTION_TRANSFORM", labels[plan.kind], plan.changes);
      const before = cloneSelection(plan.beforeSelection), after = cloneSelection(plan.nextSelection);
      const apply = (method, selection) => {
        if (!command[method]()) return false;
        if (setSelection) setSelection(cloneSelection(selection));
        return true;
      };
      return run({ ...command, execute: () => apply("execute", after), undo: () => apply("undo", before), redo: () => apply("redo", after) });
    },
    transformSelection(selection, kind, options) { return this.applySelectionTransform(this.planSelectionTransform(selection, kind, options)); },
    fillAt(x, y, code) {
      const grid = result().grid, from = paletteIdOf(grid[y]?.[x]), after = colorFor(code);
      if (!grid[y] || !after || from === paletteIdOf(after)) return false;
      if(isCompactGrid(grid))return compactBulk('FLOOD_FILL',`填充：${from||'空白'} → ${after.code}`,()=>true,after,null,[x,y]);
      const seen = new Set([`${x},${y}`]), queue = [{x,y}], cells = [];
      for (let index = 0; index < queue.length; index++) {
        const current = queue[index];
        if (paletteIdOf(grid[current.y]?.[current.x]) !== from) continue;
        cells.push(current);
        for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = current.x + dx, ny = current.y + dy, id = `${nx},${ny}`;
          if (grid[ny] && nx >= 0 && nx < grid[ny].length && !seen.has(id)) { seen.add(id); queue.push({x:nx,y:ny}); }
        }
      }
      return commit("FLOOD_FILL", `填充：${from || "空白"} → ${after.code}`, changesFor(cells, after));
    },
    outline(selection, code, diagonal = false, { includeHoles = false } = {}) {
      if (!selection) return false;
      const after = colorFor(code);
      if (!after) return false;
      const plan = computeOuterOutline(selectedCells(selection), result().grid, { connectivity: diagonal ? 8 : 4, includeHoles });
      // Keep the existing selection-border operation's occupied-cell behavior,
      // but only on its exterior boundary when holes are disabled.
      const external = includeHoles ? null : computeExternalEmpty(plan.sourceCells, result().width, result().height);
      const boundary = [...plan.outlineCells, ...plan.blockedCells.filter(({x,y}) => includeHoles || external.has(`${x},${y}`))];
      return commit("OUTLINE", `描边：${after.code}`, changesFor(boundary, after));
    },
    flip(axis) {
      const grid = result().grid, { width, height } = result();
      if (!grid.length || !["horizontal","vertical"].includes(axis)) return false;
      if (anyLocked(grid)) return false;
      if(isCompactGrid(grid)&&typeof bridge.replaceGridStructure==='function'){
        const {indices,palette}=compactGridData(grid),flipped=new Int32Array(indices.length);
        for(let y=0;y<height;y++)for(let x=0;x<width;x++)flipped[y*width+x]=indices[(axis==='horizontal'?y:height-1-y)*width+(axis==='horizontal'?width-1-x:x)];
        return run(createStructureCommand(bridge,{type:axis==='horizontal'?'FLIP_H':'FLIP_V',label:axis==='horizontal'?'水平翻转':'垂直翻转',before:{grid:cloneGrid(grid),width,height},after:{grid:createCompactGrid({width,height,indices:flipped,palette,copy:false}),width,height}}));
      }
      const changes = [];
      grid.forEach((row,y) => row.forEach((before,x) => {
        const after = axis === "horizontal" ? grid[y][width-1-x] : grid[height-1-y][x];
        if (!same(before,after)) changes.push({x,y,before:clone(before),after:clone(after)});
      }));
      return commit(axis === "horizontal" ? "FLIP_H" : "FLIP_V", axis === "horizontal" ? "水平翻转" : "垂直翻转", changes);
    },
    rotate(quarter = 1) {
      const { grid, width, height } = result();
      if (!grid.length || !width || !height) return false;
      if (anyLocked(grid)) return false;
      if (typeof bridge.replaceGridStructure !== "function") return false;
      const turns = ((Math.round(quarter) % 4) + 4) % 4;
      if (!turns) return false;
      // 结构级动作必须整幅快照：90°/270° 会交换宽高，豆格级增量历史无法表达。
      const before = { grid: cloneGrid(grid), width, height };
      const after = {
        grid: rotateGrid(grid, turns),
        width: turns === 2 ? width : height,
        height: turns === 2 ? height : width,
      };
      return run(createStructureCommand(bridge, {
        type: turns === 1 ? "ROTATE_CW" : turns === 3 ? "ROTATE_CCW" : "ROTATE_180",
        label: turns === 1 ? "顺时针旋转 90°" : turns === 3 ? "逆时针旋转 90°" : "旋转 180°",
        before,
        after,
      }));
    },
    canRotate: () => typeof bridge.replaceGridStructure === "function",
    executeCommand(command) { return run(command); },
    getHistory() { return undoStack.map(({ type, label, affectedCells }) => ({ type, label, count: affectedCells })); },
    undo() {
      const command = undoStack.pop(); if (!command) return false;
      let applied;
      try { applied = command.undo(); } catch (error) { undoStack.push(command); throw error; }
      if (!applied) { undoStack.push(command); return false; }
      invalidateUsageCounts();
      const { width, height } = result();
      pruneFor(width, height);
      redoStack.push(command); onHistoryChange(); return true;
    },
    redo() {
      const command = redoStack.pop(); if (!command) return false;
      let applied;
      try { applied = command.redo(); } catch (error) { redoStack.push(command); throw error; }
      if (!applied) { redoStack.push(command); return false; }
      invalidateUsageCounts();
      const { width, height } = result();
      pruneFor(width, height);
      undoStack.push(command); trimHistory();onHistoryChange(); return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    exportHistory(snapshot=null) {
      if(snapshot!==null&&!historySnapshots.has(snapshot))throw new Error('撤销历史不属于当前编辑器');
      const encode=commands=>commands.map(command=>{
        if(typeof command.serialize!=='function')throw new Error(`此操作尚不能持久保存撤销历史：${command.label}`);
        return command.serialize();
      });
      return {version:1,undo:encode(snapshot?.undo||undoStack),redo:encode(snapshot?.redo||redoStack)};
    },
    importHistory(record) {
      if(record?.version!==1||!Array.isArray(record.undo)||!Array.isArray(record.redo)||record.undo.length>limit||record.redo.length>limit)throw new Error('撤销历史格式或数量无效');
      const value=Object.freeze({undo:record.undo.map(c=>restoreHistoryCommand(bridge,c)),redo:record.redo.map(c=>restoreHistoryCommand(bridge,c)),clipboard:null,clipboardHistory:[]});
      historySnapshots.add(value);return value;
    },
    // Runtime memento only: command closures stay owned by this editor service.
    // It is not an engineering-file payload and must never be JSON-serialized.
    suspendHistory() {
      if(stroke)throw new Error('请先结束当前笔画再切换作品');
      const snapshot=Object.freeze({undo:Object.freeze([...undoStack]),redo:Object.freeze([...redoStack]),clipboard:clipboard?cloneClipboard(clipboard):null,clipboardHistory:clipboardHistory.map(cloneClipboard)});
      historySnapshots.add(snapshot);return snapshot;
    },
    resumeHistory(snapshot) {
      if(snapshot!==null&&!historySnapshots.has(snapshot))throw new Error('撤销历史不属于当前编辑器');
      if(stroke)throw new Error('请先结束当前笔画再切换作品');
      undoStack.splice(0,undoStack.length,...(snapshot?.undo||[]));
      redoStack.splice(0,redoStack.length,...(snapshot?.redo||[]));
      trimHistory();
      clipboard=snapshot?.clipboard?cloneClipboard(snapshot.clipboard):null;
      clipboardHistory.splice(0,clipboardHistory.length,...(snapshot?.clipboardHistory||[]).map(cloneClipboard));
      invalidateUsageCounts();onHistoryChange();
    },
    clearHistory() { undoStack.length = 0; redoStack.length = 0; stroke = null; invalidateUsageCounts(); onHistoryChange(); },
    historyDepth: () => ({ undo: undoStack.length, redo: redoStack.length }),
  };
  return api;
}
