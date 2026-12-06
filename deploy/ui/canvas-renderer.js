import { compactGridData, compactGridChangesSince } from '../services/compact-grid.mjs';
import { BASE_CELL } from "../services/viewport-service.js?v=20261015-dynamic-zoom-1";
import { highlightedColorEdges } from './color-highlight.mjs';
import { textFrameControls } from './editor-interaction.mjs?v=20261010-editor-r31';
import { guideInterval, guideIndices, rulerEntries, gridGuideInk } from './grid-guides.mjs?v=20261014-rulers20-2';
import { rasterizeTextCached, cellsBox } from "../services/text-layer-service.js?v=20261111-large-grid-1";
// query string 与 workspace.js / qr-panel.js 逐字一致，否则会多出一个模块实例、多一份缓存。
import { rasterizeQrCached } from "../services/qr-layer-service.js?v=20261111-large-grid-1";
import { resolveScreenRenderPolicy } from "../smart-preprocessing/render-policy.mjs?v=20260928-v3";
import { paletteIdOf } from "../services/palette-identity.js";
import { selectionContains } from '../services/selection-service.js';
import { isBitmapSelectionMask,selectionMaskHas } from '../services/selection-mask.mjs';
import { getSelectionRenderData } from '../services/selection-render-cache.mjs';
export function selectionBoundaryEdges(selection,x,y){
  if(!selectionContains(selection,x,y))return [];
  return [[0,-1,[x,y,x+1,y]],[1,0,[x+1,y,x+1,y+1]],[0,1,[x,y+1,x+1,y+1]],[-1,0,[x,y,x,y+1]]].filter(([dx,dy])=>!selectionContains(selection,x+dx,y+dy)).map(([, ,edge])=>edge);
}
/** Visible true perimeter only; viewport boundaries never become selection edges. */
export function rectangularSelectionBoundaryEdges(selection,{x0,x1,y0,y1}) {
  if(selection?.kind!=='rectangle'||selection.mask)return null;
  const left=Math.max(selection.x0,x0),right=Math.min(selection.x1+1,x1);
  const top=Math.max(selection.y0,y0),bottom=Math.min(selection.y1+1,y1);
  if(left>=right||top>=bottom)return [];
  const edges=[];
  if(selection.y0>=y0&&selection.y0<y1)edges.push([left,selection.y0,right,selection.y0]);
  if(selection.y1>=y0&&selection.y1<y1)edges.push([left,selection.y1+1,right,selection.y1+1]);
  if(selection.x0>=x0&&selection.x0<x1)edges.push([selection.x0,top,selection.x0,bottom]);
  if(selection.x1>=x0&&selection.x1<x1)edges.push([selection.x1+1,top,selection.x1+1,bottom]);
  return edges;
}
import { symmetryBrushCells } from "../services/symmetry-service.js";
import { referenceLayout } from "../services/reference-layer-service.js?v=20261016-crop-ux-align-1";
import { currentInspectionIssue } from "../services/inspection-service.js";
import { drawSplitComparison } from '../services/split-comparison.mjs';
import { screenPixelRatio } from './canvas-pixel-budget.mjs';

// Diagnostics are not a selection: ordinary editing must not draw every issue.
// Explicitly enabling markers shows all; inspection shows only its current issue.
export function resolveDiagnosticOverlayIssues({ visible = false, issues = [], inspection = null } = {}) {
  if (visible) return issues;
  const current = inspection?.active ? currentInspectionIssue(inspection) : null;
  return current ? [current] : [];
}

/** Bounded screen preview; artwork indices remain unchanged. */
export function compactGridPreviewPixels(grid, {maxSide=2048, highlightedPaletteId=null}={}) {
  const compact=compactGridData(grid);
  if(!compact)return null;
  const {width,height,indices,palette}=compact,scale=Math.min(1,Math.max(1,Math.floor(maxSide))/Math.max(width,height));
  const previewWidth=Math.max(1,Math.round(width*scale)),previewHeight=Math.max(1,Math.round(height*scale));
  const data=new Uint8ClampedArray(previewWidth*previewHeight*4);
  const colors=palette.map(color=>[...color.rgb,highlightedPaletteId&&paletteIdOf(color)!==highlightedPaletteId?51:255]);
  for(let y=0;y<previewHeight;y++){
    const sourceY=Math.min(height-1,Math.floor((y+.5)*height/previewHeight));
    for(let x=0;x<previewWidth;x++){
      const sourceX=Math.min(width-1,Math.floor((x+.5)*width/previewWidth));
      const at=indices[sourceY*width+sourceX];
      if(at>=0)data.set(colors[at],(y*previewWidth+x)*4);
    }
  }
  return {width:previewWidth,height:previewHeight,data,revision:compact.revision};
}

/** Update only dirty source cells selected by the overview's nearest-neighbor sampling. */
export function patchCompactPreviewPixels(pixels, compact, positions, highlightedPaletteId=null) {
  const changed=[];
  const {width,height,indices,palette}=compact;
  for(const position of positions){
    const sourceX=position%width,sourceY=Math.floor(position/width);
    const px=Math.floor(sourceX*pixels.width/width),py=Math.floor(sourceY*pixels.height/height);
    // Rounding the preview dimensions can move a sample into a neighboring bin.
    for(let y=Math.max(0,py-1);y<=Math.min(pixels.height-1,py+1);y++){
      if(Math.floor((y+.5)*height/pixels.height)!==sourceY)continue;
      for(let x=Math.max(0,px-1);x<=Math.min(pixels.width-1,px+1);x++){
        if(Math.floor((x+.5)*width/pixels.width)!==sourceX)continue;
        const index=indices[position],color=index<0?null:palette[index],offset=(y*pixels.width+x)*4;
        pixels.data.set(color?[...color.rgb,highlightedPaletteId&&paletteIdOf(color)!==highlightedPaletteId?51:255]:[0,0,0,0],offset);
        changed.push({x,y});
      }
    }
  }
  pixels.revision=compact.revision;
  return changed;
}

let fragmentedRasterCache=null;
/** Screen-sized sampling never enumerates bitmap runs, cells or contours. */
export function getFragmentedSelectionRaster(mask,origin,cell,bounds,{maxSide=2048}={}) {
  const x=Math.max(0,origin.x+bounds.x0*cell),y=Math.max(0,origin.y+bounds.y0*cell);
  const right=Math.min(bounds.screenWidth??Infinity,origin.x+bounds.x1*cell),bottom=Math.min(bounds.screenHeight??Infinity,origin.y+bounds.y1*cell);
  const screenWidth=Math.max(0,right-x),screenHeight=Math.max(0,bottom-y);
  const key=[origin.x,origin.y,cell,x,y,screenWidth,screenHeight,maxSide].join(',');
  const cached=fragmentedRasterCache?.mask===mask?fragmentedRasterCache.raster:null;if(cached?.key===key)return cached;
  const scale=Math.min(1,maxSide/Math.max(1,screenWidth,screenHeight));
  const width=Math.max(1,Math.ceil(screenWidth*scale)),height=Math.max(1,Math.ceil(screenHeight*scale));
  const alpha=new Uint8Array(width*height),boundary=new Uint8Array(width*height);
  const sample=(px,py)=>screenWidth>0&&screenHeight>0&&selectionMaskHas(mask,Math.floor((x+(px+.5)*screenWidth/width-origin.x)/cell),Math.floor((y+(py+.5)*screenHeight/height-origin.y)/cell));
  for(let py=0;py<height;py++)for(let px=0;px<width;px++)alpha[py*width+px]=sample(px,py)?255:0;
  const selected=(xx,yy)=>xx>=0&&xx<width&&yy>=0&&yy<height?alpha[yy*width+xx]:sample(xx,yy);
  for(let py=0;py<height;py++)for(let px=0;px<width;px++){
    const index=py*width+px;if(!alpha[index])continue;
    if(!selected(px-1,py)||!selected(px+1,py)||!selected(px,py-1)||!selected(px,py+1))boundary[index]=255;
  }
  const raster={key,x,y,width,height,screenWidth,screenHeight,alpha,boundary};fragmentedRasterCache={mask,raster};return raster;
}
function fragmentedCanvas(raster,border=false){
  const key=border?'borderCanvas':'maskCanvas';if(raster[key])return raster[key];
  const canvas=document.createElement('canvas');canvas.width=raster.width;canvas.height=raster.height;
  const context=canvas.getContext('2d'),image=context.createImageData(canvas.width,canvas.height),alpha=border?raster.boundary:raster.alpha;
  for(let p=0;p<alpha.length;p++){image.data[p*4]=255;image.data[p*4+1]=255;image.data[p*4+2]=255;image.data[p*4+3]=alpha[p];}
  context.putImageData(image,0,0);raster[key]=canvas;return canvas;
}
function drawFragmentedTint(context,raster,color,alpha=1,replace=false){
  if(!raster.screenWidth||!raster.screenHeight)return;
  const mask=fragmentedCanvas(raster),canvas=raster.tintCanvas||(raster.tintCanvas=document.createElement('canvas'));
  if(raster.tintColor!==color){
    canvas.width=raster.width;canvas.height=raster.height;const tint=canvas.getContext('2d');
    tint.drawImage(mask,0,0);tint.globalCompositeOperation='source-in';tint.fillStyle=color;tint.fillRect(0,0,canvas.width,canvas.height);tint.globalCompositeOperation='source-over';raster.tintColor=color;
  }
  context.save();context.imageSmoothingEnabled=false;
  if(replace){context.globalAlpha=1;context.globalCompositeOperation='destination-out';context.drawImage(mask,raster.x,raster.y,raster.screenWidth,raster.screenHeight);context.globalCompositeOperation='source-over';}
  context.globalAlpha=alpha;context.drawImage(canvas,raster.x,raster.y,raster.screenWidth,raster.screenHeight);context.restore();
}

/** Paint candidate colors over the cached base without changing canonical grid pixels. */
export function drawColorHoverPreview(context, editor, origin, cell, bounds, highlighted=null) {
  const color=editor.colorHoverPreview;if(!color)return;
  const {x0,x1,y0,y1}=bounds;
  if(cell<1&&isBitmapSelectionMask(editor.selection?.mask)){
    drawFragmentedTint(context,getFragmentedSelectionRaster(editor.selection.mask,origin,cell,bounds),color.hex||`rgb(${color.rgb.join(',')})`,highlighted&&paletteIdOf(color)!==highlighted ? .2 : 1,true);return;
  }
  const paint=(left,top,right,bottom)=>{
    left=Math.max(x0,left);right=Math.min(x1,right);top=Math.max(y0,top);bottom=Math.min(y1,bottom);
    if(left>=right||top>=bottom)return;
    const x=origin.x+left*cell,y=origin.y+top*cell,width=(right-left)*cell,height=(bottom-top)*cell;
    // Replacement must clear the old opaque pixel before applying highlight alpha.
    context.clearRect(x,y,width,height);context.fillRect(x,y,width,height);
  };
  context.save();context.fillStyle=color.hex||`rgb(${color.rgb.join(',')})`;
  context.globalAlpha=highlighted&&paletteIdOf(color)!==highlighted ? .2 : 1;
  const selection=editor.selection;
  if(selection?.mask){
    const rows=getSelectionRenderData(selection).rows;
    for(let y=y0;y<y1;y++)for(const [left,right] of rows.get(y)||[])paint(left,y,right+1,y+1);
  }else if(selection)paint(selection.x0,selection.y0,selection.x1+1,selection.y1+1);
  else if(editor.previewSelectedCell){const {x,y}=editor.previewSelectedCell;paint(x,y,x+1,y+1);}
  context.restore();
}

function matchesLocalRecolor(preview, occupied, x, y) {
  if (!occupied) return false;
  const { selection, cell, isLocked } = preview;
  const selected = selection ? selectionContains(selection, x, y) : cell?.x === x && cell?.y === y;
  return selected && !isLocked?.(x, y);
}

function drawLocalRecolorOverview(context, preview, grid, origin, cell, bounds, highlighted, overview) {
  const { selection, cell: selectedCell, color } = preview;
  if (!selection && !selectedCell) return;
  const scope = selection || {x0:selectedCell.x, x1:selectedCell.x, y0:selectedCell.y, y1:selectedCell.y};
  const x0 = Math.max(bounds.x0, scope.x0), x1 = Math.min(bounds.x1, scope.x1 + 1);
  const y0 = Math.max(bounds.y0, scope.y0), y1 = Math.min(bounds.y1, scope.y1 + 1);
  if (x0 >= x1 || y0 >= y1) return;
  context.save();
  context.fillStyle = color.hex || `rgb(${color.rgb.join(",")})`;
  context.globalAlpha = highlighted && paletteIdOf(color) !== highlighted ? 0.2 : 1;
  const paint = (x, y, width, height) => {
    if (context.globalAlpha < 1) context.clearRect(x, y, width, height);
    context.fillRect(x, y, width, height);
  };
  if (cell >= 1) {
    for (let y = y0; y < y1; y++) {
      let start = -1;
      for (let x = x0; x <= x1; x++) {
        if (x < x1 && matchesLocalRecolor(preview, grid[y]?.[x], x, y)) {
          if (start === -1) start = x;
        } else if (start !== -1) {
          paint(origin.x + start * cell, origin.y + y * cell, (x - start) * cell, cell);
          start = -1;
        }
      }
    }
  } else {
    // Match the compact overview's two nearest-neighbor steps at screen resolution.
    const { width, height, indices } = compactGridData(grid);
    const sourceIndex = (pixel, offset, sourceSize, bufferSize) => {
      const ratio = (pixel + 0.5 - offset) / (sourceSize * cell);
      if (ratio < 0 || ratio >= 1) return -1;
      return Math.floor((Math.floor(ratio * bufferSize) + 0.5) * sourceSize / bufferSize);
    };
    const marginX = Math.ceil(width / overview.width);
    const marginY = Math.ceil(height / overview.height);
    const left = Math.max(0, Math.ceil(origin.x + (x0 - marginX) * cell - 0.5));
    const top = Math.max(0, Math.ceil(origin.y + (y0 - marginY) * cell - 0.5));
    const right = Math.min(bounds.screenWidth, Math.ceil(origin.x + (x1 + marginX) * cell - 0.5));
    const bottom = Math.min(bounds.screenHeight, Math.ceil(origin.y + (y1 + marginY) * cell - 0.5));
    const sourceXs = Int32Array.from({ length: Math.max(0, right - left) }, (_, x) => sourceIndex(left + x, origin.x, width, overview.width));
    for (let sy = top; sy < bottom; sy++) {
      const y = sourceIndex(sy, origin.y, height, overview.height);
      if (y < 0) continue;
      let start = -1;
      for (let sx = left; sx <= right; sx++) {
        const x = sourceXs[sx - left];
        if (x >= 0 && matchesLocalRecolor(preview, indices[y * width + x] >= 0, x, y)) {
          if (start === -1) start = sx;
        } else if (start !== -1) {
          paint(start, sy, sx - start, 1);
          start = -1;
        }
      }
    }
  }
  context.restore();
}

export const codeForegroundColor = (rgb) => {
  if (!rgb) return "#17212b";
  const linear = rgb.map((n) => { const v = n / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2] < 0.23 ? "#ffffff" : "#17212b";
};

function drawMainGrid(guide,viewport,result,view,b,cell,background,x0,x1,y0,y1){
  if(!view.showMajorGrid||cell<4)return;
  const step=guideInterval(view.majorGridInterval),gridWidth=result.width,gridHeight=result.height;
  guide.save();guide.lineWidth=.85 / b.dpr;
  const segment=(x,y,vertical)=>{const p=viewport.gridToScreen(x,y);guide.beginPath();guide.strokeStyle=gridGuideInk(view.mode==='beads'?null:result.grid[Math.min(y,gridHeight-1)]?.[Math.min(x,gridWidth-1)],background,true);guide.moveTo(p.x,p.y);guide.lineTo(p.x+(vertical?0:cell),p.y+(vertical?cell:0));guide.stroke();};
  for(const x of guideIndices(x0,x1,step))for(let y=y0;y<y1;y++)segment(x,y,true);
  for(const y of guideIndices(y0,y1,step))for(let x=x0;x<x1;x++)segment(x,y,false);
  guide.restore();
}
// reference 必须排在 base 之上：透明度条调的是「参考图 ↔ 作品」的此消彼长，
// 参考图要盖得住豆格，才谈得上「参考图明显，作品就不明显」。排在 base 之下时它只在空格处
// 透出来，永远盖不住不透明的豆格，滑杆调到头也看不出作品变淡（曾按「描图纸垫底」实现）。
// grid / codes / overlay / highlight 仍在 reference 之上：网格线、色号、选区不该被参考图盖掉。
const LAYER_NAMES = ["base", "reference", "grid", "codes", "overlay", "highlight", "comparison"];

export function drawCoordinateRulers(guide,viewport,{width,height,gridWidth,gridHeight,cell,dpr,interval,x0,x1,y0,y1}) {
  if(cell<4)return;
  const step=guideInterval(interval),origin=viewport.gridToScreen(0,0),far=viewport.gridToScreen(gridWidth,gridHeight);
  if(cell<10){
    guide.save();guide.font='8px system-ui';guide.textAlign='center';guide.textBaseline='middle';
    const label=(entry,horizontal,position,end)=>{const text=String(entry.number),w=Math.max(14,text.length*5+4),h=12;
      const x=horizontal?Math.max(origin.x,Math.min(far.x-w,position+cell/2-w/2)):(end?far.x+2:origin.x-w-2);
      const y=horizontal?(end?far.y+2:origin.y-h-2):Math.max(origin.y,Math.min(far.y-h,position+cell/2-h/2));
      guide.fillStyle='#f0f0f4';guide.fillRect(x,y,w,h);guide.fillStyle='#55545e';guide.fillText(text,x+w/2,y+h/2);};
    for(const entry of rulerEntries(x0,x1,gridWidth,cell,step)){const x=viewport.gridToScreen(entry.index,0).x;label(entry,true,x,false);label(entry,true,x,true);}
    for(const entry of rulerEntries(y0,y1,gridHeight,cell,step)){const y=viewport.gridToScreen(0,entry.index).y;label(entry,false,y,false);label(entry,false,y,true);}
    guide.strokeStyle='#777784';guide.lineWidth=1/dpr;guide.strokeRect(origin.x,origin.y,far.x-origin.x,far.y-origin.y);guide.restore();return;
  }
  const digits=String(Math.max(gridWidth,gridHeight)).length;
  if(cell-2<digits*.55*4.5)return;
  const label=(entry,x,y)=>{
    guide.fillStyle=entry.major?'#d5d5df':'#f0f0f4';guide.fillRect(x,y,cell,cell);
    guide.strokeStyle='rgba(60,59,73,.15)';guide.lineWidth=.5/dpr;guide.strokeRect(x,y,cell,cell);
    const font=Math.min(32,Math.max(6,cell*(entry.major?.52:.4)),(cell-2)/(digits*.55));
    guide.font=`${entry.major?700:400} ${font}px system-ui`;guide.textAlign='center';guide.textBaseline='middle';guide.fillStyle='#55545e';
    guide.fillText(String(entry.number),x+cell/2,y+cell/2,cell-2);
  };
  guide.save();
  for(const entry of rulerEntries(x0,x1,gridWidth,cell,step)){const x=viewport.gridToScreen(entry.index,0).x;label(entry,x,origin.y-cell);label(entry,x,far.y);}
  for(const entry of rulerEntries(y0,y1,gridHeight,cell,step)){const y=viewport.gridToScreen(0,entry.index).y;label(entry,origin.x-cell,y);label(entry,far.x,y);}
  guide.restore();
}

export function createCanvasRenderer(container, viewport, getResult, getView, getEditor, getReference = () => null, resolveColor = () => null, getDiagnostics = () => [], getRepairPreview = () => null, getComparison = () => null) {
  const layers = LAYER_NAMES.map((name) => {
    const canvas = document.createElement("canvas"); canvas.className = `ws-layer ws-layer-${name}`;
    if (name === 'comparison') { canvas.width = 1; canvas.height = 1; }
    canvas.dataset.layer = name; container.append(canvas); return canvas;
  });
  const L = Object.fromEntries(LAYER_NAMES.map((name, index) => [name, index]));
  let source = null, sourceUrl = "", reference = null, referenceUrl = "", scheduled = false;
  const size = (comparisonEnabled = false) => {
    const width = Math.max(1, container.clientWidth), height = Math.max(1, container.clientHeight);
    const dpr = screenPixelRatio(width, height, window.devicePixelRatio, layers.length - (comparisonEnabled ? 0 : 1));
    for (const [index, canvas] of layers.entries()) {
      const dormant = index === L.comparison && !comparisonEnabled;
      const bw = dormant ? 1 : Math.round(width * dpr), bh = dormant ? 1 : Math.round(height * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
    }
    return { width, height, dpr };
  };
  const context = (canvas, dpr, width, height) => {
    const ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, width, height); return ctx;
  };
  let overviewCache=null;
  const drawCompactOverview=(context,grid,highlighted,origin,cell,width,height)=>{
    const compact=compactGridData(grid);if(!compact)return false;
    // At editing zoom preserve every source cell; downsampling is only for overview.
    if(cell>=1&&width*height>4_194_304)return false;
    const maxSide=cell>=1?Math.max(width,height):2048;
    const compatible=overviewCache&&overviewCache.grid===grid&&overviewCache.highlighted===highlighted&&overviewCache.maxSide===maxSide;
    const changes=compatible?compactGridChangesSince(grid,overviewCache.revision):null;
    if(compatible&&overviewCache.revision!==compact.revision&&changes){
      const buffer=overviewCache.canvas.getContext('2d');
      const changed=patchCompactPreviewPixels(overviewCache.pixels,compact,changes,highlighted);
      // Dirty rectangles keep the browser upload bounded, including transparent erases.
      for(const {x,y} of changed)buffer.putImageData(overviewCache.image,0,0,x,y,1,1);
      overviewCache.revision=compact.revision;
    } else if(!compatible||overviewCache.revision!==compact.revision){
      const pixels=compactGridPreviewPixels(grid,{maxSide,highlightedPaletteId:highlighted});
      const canvas=document.createElement('canvas');canvas.width=pixels.width;canvas.height=pixels.height;
      const buffer=canvas.getContext('2d'),image=buffer.createImageData(pixels.width,pixels.height);image.data.set(pixels.data);buffer.putImageData(image,0,0);
      pixels.data=image.data;
      overviewCache={grid,revision:compact.revision,highlighted,maxSide,canvas,pixels,image};
    }
    context.save();context.globalAlpha=1;context.imageSmoothingEnabled=false;
    context.drawImage(overviewCache.canvas,origin.x,origin.y,width*cell,height*cell);context.restore();return true;
  };
  let highlightAnimationTimer=null,highlightSnapshot=null;
  const animateColorHighlight=()=>{
    highlightAnimationTimer=null;
    if(!highlightSnapshot)return;
    const {edges,b,cell,o}=highlightSnapshot,guide=context(layers[L.highlight],b.dpr,b.width,b.height);
    guide.save();guide.beginPath();
    for(const [x,y,xx,yy] of edges){guide.moveTo(o.x+x*cell,o.y+y*cell);guide.lineTo(o.x+xx*cell,o.y+yy*cell);}
    guide.lineWidth=.8;guide.strokeStyle='#fff';guide.stroke();guide.setLineDash([3,3]);guide.strokeStyle='#242032';
    const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    guide.lineDashOffset=reduced?0:-(performance.now()/180)%6;guide.stroke();guide.restore();
    if(!reduced)highlightAnimationTimer=setTimeout(animateColorHighlight,90);
  };
  const sourceImage = (url) => {
    if (url === sourceUrl) return;
    sourceUrl = url; source = null;
    if (!url) return;
    const image = new Image(); image.onload = () => { if (sourceUrl === url) { source = image; requestDraw(); } }; image.src = url;
  };
  const referenceImage = (url) => {
    if (url === referenceUrl) return reference;
    referenceUrl = url; reference = null;
    if (!url) return null;
    const image = new Image(); image.onload = () => { if (referenceUrl === url) { reference = image; requestDraw(); } }; image.src = url;
    return null;
  };
  const drawReference = (ctx, settings, box) => {
    const image = referenceImage(settings.url || "");
    if (!image) return;
    ctx.save();
    // Standalone comparison/picking shows the real image, not the overlay opacity.
    ctx.globalAlpha = settings.displayMode === 'reference-only' ? 1
      : Math.min(1, Math.max(0, (Number(settings.opacity) || 0) / 100));
    ctx.imageSmoothingEnabled=settings.smoothing!=="pixelated";
    ctx.beginPath();ctx.rect(box.x,box.y,box.width,box.height);ctx.clip();
    const layout=referenceLayout(image.naturalWidth,image.naturalHeight,box,settings);if(layout)ctx.drawImage(image,layout.x,layout.y,layout.width,layout.height);
    ctx.restore();
  };
  const draw = () => {
    clearTimeout(highlightAnimationTimer);highlightAnimationTimer=null;highlightSnapshot=null;
    scheduled = false;
    const startedAt = performance.now();
    const result = getResult(), view = getView(), editor = getEditor(), ref = getReference();
    if(fragmentedRasterCache&&fragmentedRasterCache.mask!==editor.selection?.mask)fragmentedRasterCache=null;
    sourceImage(result?.sourceUrl || "");
    const comparison = getComparison();
    const comparisonEnabled = comparison?.enabled === true && !!source && !!result?.grid?.length
      && ['pattern', 'beads', 'blocks'].includes(view.mode) && ref?.displayMode !== 'reference-only';
    const b = size(comparisonEnabled);
    const ctx = layers.map((layer, index) => index === L.comparison && !comparisonEnabled
      ? null : context(layer, b.dpr, b.width, b.height));
    if (!result?.grid?.length) return;
    const cell = BASE_CELL * view.zoom, o = viewport.origin(), gridWidth = result.width, gridHeight = result.height;
    // Last canvas in the existing stack; clip stays inside the artwork, so
    // outside coordinate rulers remain visible. Reuses sourceImage's cache.
    if (comparisonEnabled) drawSplitComparison(ctx[L.comparison], {
      enabled: true, fraction: comparison?.fraction,
      source, box: { x: o.x, y: o.y, width: gridWidth * cell, height: gridHeight * cell },
      viewport: b, mode: view.mode, referenceOnly: ref?.displayMode === 'reference-only',
    });
    const highlighted=editor.highlightedPaletteId||editor.highlightedColor;
    if(cell>=1&&highlighted&&view.mode!=='original'&&ref?.displayMode!=='reference-only'){
      const edges=highlightedColorEdges(result.grid,highlighted,{x0:Math.max(0,Math.floor(-o.x/cell)),x1:Math.min(gridWidth,Math.ceil((b.width-o.x)/cell)),y0:Math.max(0,Math.floor(-o.y/cell)),y1:Math.min(gridHeight,Math.ceil((b.height-o.y)/cell))});
      if(edges.length){highlightSnapshot={edges,b,cell,o};animateColorHighlight();}
    }
    const backgroundCss=typeof getComputedStyle==='function'?getComputedStyle(container.closest('.ws-canvas-well') || container).backgroundColor:'';
    const backgroundParts=backgroundCss.match(/[\d.]+/g)?.map(Number);
    const background=backgroundParts&&backgroundParts[3]!==0?backgroundParts.slice(0,3):[245,245,248];
    const displayPolicy = resolveScreenRenderPolicy({
      mode: view.mode, showCodes: view.showCodes, showGrid: view.showGrid,
      zoom: view.zoom, baseCell: BASE_CELL,
      codeThreshold: view.codeVisibilityThreshold, gridThreshold: 5,
    });
    if (view.mode === "original") {
      if (source) ctx[L.base].drawImage(source, o.x, o.y, gridWidth * cell, gridHeight * cell);
      if(view.showCoordinates)drawCoordinateRulers(ctx[L.grid],viewport,{...b,gridWidth,gridHeight,cell,interval:view.majorGridInterval,x0:Math.max(0,Math.floor(-o.x/cell)),x1:Math.min(gridWidth,Math.ceil((b.width-o.x)/cell)),y0:Math.max(0,Math.floor(-o.y/cell)),y1:Math.min(gridHeight,Math.ceil((b.height-o.y)/cell))});
      return;
    }
    // Final-grid image preview is independent of editing/inspection overlays.
    if (view.mode === "blocks") {
      const base = ctx[L.base];
      base.globalAlpha = 1;
      const left = Math.max(0, Math.floor(-o.x / cell)), right = Math.min(gridWidth, Math.ceil((b.width - o.x) / cell));
      const top = Math.max(0, Math.floor(-o.y / cell)), bottom = Math.min(gridHeight, Math.ceil((b.height - o.y) / cell));
      const compactOverview=drawCompactOverview(base,result.grid,null,o,cell,gridWidth,gridHeight);
      if(!compactOverview)for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
        const color = result.grid[y]?.[x];
        if (!color) continue;
        base.fillStyle = color.rgb ? `rgb(${color.rgb.join(",")})` : color.hex;
        base.fillRect(o.x + x * cell, o.y + y * cell, Math.ceil(cell), Math.ceil(cell));
      }
      // A board without an uploaded source remains an editable grid, even in
      // the default clean-preview mode and at the 20% zoom floor.
      if(!result.sourceUrl&&cell>=1){
        const guide=ctx[L.grid];guide.save();guide.strokeStyle=gridGuideInk(null,background);guide.lineWidth=.6/b.dpr;guide.beginPath();
        for(let x=left;x<=right;x++){const sx=o.x+x*cell;guide.moveTo(sx,o.y+top*cell);guide.lineTo(sx,o.y+bottom*cell);}
        for(let y=top;y<=bottom;y++){const sy=o.y+y*cell;guide.moveTo(o.x+left*cell,sy);guide.lineTo(o.x+right*cell,sy);}
        guide.stroke();guide.restore();
      }
      drawMainGrid(ctx[L.grid],viewport,result,view,b,cell,background,left,right,top,bottom);
      if(view.showCoordinates)drawCoordinateRulers(ctx[L.grid],viewport,{...b,gridWidth,gridHeight,cell,interval:view.majorGridInterval,x0:left,x1:right,y0:top,y1:bottom});
      return;
    }
    if (ref?.displayMode!=="grid-only"&&ref?.visible !== false && ref?.url) {
      drawReference(ctx[L.reference], ref, { x: o.x, y: o.y, width: gridWidth * cell, height: gridHeight * cell, cell });
    }
    if(ref?.displayMode==="reference-only"&&ref?.visible!==false&&ref?.url)return;
    const x0 = Math.max(0, Math.floor(-o.x / cell)), x1 = Math.min(gridWidth, Math.ceil((b.width - o.x) / cell));
    const y0 = Math.max(0, Math.floor(-o.y / cell)), y1 = Math.min(gridHeight, Math.ceil((b.height - o.y) / cell));
    const compactOverview=(cell<1||(view.mode!=="beads"&&cell<12&&!displayPolicy.showGrid&&!displayPolicy.showCodes))&&drawCompactOverview(ctx[L.base],result.grid,highlighted,o,cell,gridWidth,gridHeight);
    const localRecolor = editor.localRecolorPreview;
    if (compactOverview) {
      const bounds = {x0,x1,y0,y1,screenWidth:b.width,screenHeight:b.height};
      if (localRecolor) drawLocalRecolorOverview(ctx[L.base],localRecolor,result.grid,o,cell,bounds,highlighted,overviewCache.pixels);
      drawColorHoverPreview(ctx[L.base],editor,o,cell,bounds,highlighted);
    }
    const minorGridPaths = displayPolicy.showGrid ? new Map() : null;
    const emptyGridInk = minorGridPaths ? gridGuideInk(null, background) : null;
    const guideOffset = .5 / b.dpr;
    if (displayPolicy.showCodes) {
      const codes = ctx[L.codes];
      const fontSize = Math.min(34, Math.max(8, cell * 0.43));
      codes.font = `600 ${fontSize}px system-ui, sans-serif`;
      codes.textAlign = "center";
      codes.textBaseline = "middle";
    }
    if(!compactOverview)for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const selectedForPreview=editor.colorHoverPreview&&(editor.selection?selectionContains(editor.selection,x,y):editor.previewSelectedCell?.x===x&&editor.previewSelectedCell?.y===y);
      const originalColor = result.grid[y]?.[x];
      const color = selectedForPreview ? editor.colorHoverPreview
        : localRecolor && matchesLocalRecolor(localRecolor, originalColor, x, y) ? localRecolor.color : originalColor;
      const sx = o.x + x * cell, sy = o.y + y * cell;
      if (color) {
        const hex = color.hex || `rgb(${color.rgb.join(",")})`;
        const highlighted = editor.highlightedPaletteId || editor.highlightedColor;
        ctx[L.base].globalAlpha = highlighted && paletteIdOf(color) !== highlighted ? 0.2 : 1;
        ctx[L.base].fillStyle = hex;
        if (view.mode === "beads") {
          ctx[L.base].beginPath(); ctx[L.base].arc(sx + cell / 2, sy + cell / 2, cell * 0.43, 0, Math.PI * 2); ctx[L.base].fill();
          if (cell >= 14) { ctx[L.base].globalAlpha *= 0.14; ctx[L.base].fillStyle = "#ffffff"; ctx[L.base].beginPath(); ctx[L.base].arc(sx + cell * 0.40, sy + cell * 0.37, cell * 0.15, 0, Math.PI * 2); ctx[L.base].fill(); }
        } else ctx[L.base].fillRect(sx, sy, Math.ceil(cell + 0.25), Math.ceil(cell + 0.25));
      } else if (cell >= 12) { ctx[L.base].fillStyle = "rgba(226,235,240,.28)"; ctx[L.base].fillRect(sx + 2, sy + 2, cell - 4, cell - 4); }
      ctx[L.base].globalAlpha = 1;
      if (minorGridPaths) {
        const ink = view.mode === 'beads' || !color ? emptyGridInk : gridGuideInk(color, background);
        let path = minorGridPaths.get(ink);
        if (!path) {
          path = new Path2D();
          minorGridPaths.set(ink, path);
        }
        const left = sx + guideOffset, top = sy + guideOffset;
        const right = left + cell, bottom = top + cell;
        // Assign each shared edge to one cell, then stroke the two contrast groups.
        path.moveTo(left, bottom); path.lineTo(left, top); path.lineTo(right, top);
        if (x === gridWidth - 1) { path.moveTo(right, top); path.lineTo(right, bottom); }
        if (y === gridHeight - 1) { path.moveTo(left, bottom); path.lineTo(right, bottom); }
      }
      if (color && displayPolicy.showCodes) {
        ctx[L.codes].fillStyle = codeForegroundColor(color.rgb);
        ctx[L.codes].fillText(color.code, sx + cell / 2, sy + cell / 2, cell - 3);
      }
    }
    if (minorGridPaths) {
      const guide = ctx[L.grid];
      guide.lineWidth = .6 / b.dpr;
      for (const [ink, path] of minorGridPaths) {
        guide.strokeStyle = ink;
        guide.stroke(path);
      }
    }
    if(view.mode!=='blocks'&&(view.showMajorGrid||view.showCoordinates)){
      const guide=ctx[L.grid],step=guideInterval(view.majorGridInterval),origin=viewport.gridToScreen(0,0),far=viewport.gridToScreen(gridWidth,gridHeight);
      guide.save();
      drawMainGrid(guide,viewport,result,view,b,cell,background,x0,x1,y0,y1);
      if(view.showCoordinates){
        drawCoordinateRulers(guide,viewport,{...b,gridWidth,gridHeight,cell,interval:step,x0,x1,y0,y1});
      }
      guide.restore();
    }
    const outline = (cellPos, selected) => {
      if (!cellPos) return;
      const p = viewport.gridToScreen(cellPos.x, cellPos.y);
      ctx[L.overlay].save();
      ctx[L.overlay].strokeStyle = selected ? "#e87325" : "rgba(232,115,37,.55)";
      ctx[L.overlay].lineWidth = 1;
      ctx[L.overlay].setLineDash([3, 2]);
      ctx[L.overlay].strokeRect(p.x + 1, p.y + 1, cell - 2, cell - 2);
      ctx[L.overlay].restore();
    };
    if (editor.hoveredCell && ["brush","eraser"].includes(editor.tool)) {
      const overlay=ctx[L.overlay];
      overlay.save(); overlay.fillStyle=editor.tool==="eraser"?"rgba(220,68,55,.12)":"rgba(232,115,37,.14)";
      overlay.strokeStyle=editor.tool==="eraser"?"rgba(220,68,55,.78)":"rgba(232,115,37,.72)"; overlay.lineWidth=1;
      const axisX=Number.isFinite(editor.symmetryAxisX)?editor.symmetryAxisX:(gridWidth-1)/2;
      const axisY=Number.isFinite(editor.symmetryAxisY)?editor.symmetryAxisY:(gridHeight-1)/2;
      // 悬停预览必须与真实落笔同宽：橡皮看 eraserSize，画笔看 brushSize。
      const hoverSize = editor.tool === "eraser" ? (Number(editor.eraserSize) || 1) : editor.brushSize;
      const previewCells=symmetryBrushCells([editor.hoveredCell],gridWidth,gridHeight,{size:hoverSize,shape:editor.brushShape||"square",symmetry:{mode:editor.symmetryMode||"none",axisX,axisY}});
      for(const {x,y} of previewCells){
        const p=viewport.gridToScreen(x,y); overlay.fillRect(p.x,p.y,cell,cell); overlay.strokeRect(p.x+.5,p.y+.5,Math.max(0,cell-1),Math.max(0,cell-1));
      }
      overlay.restore();
    } else if (editor.tool === "eyedropper" && editor.hoveredCell) {
      // 吸管悬停：整格淡色高亮 + 停留进度环。进度由 workspace 的停留计时器逐帧推进，
      // 环走满一圈才真正取色——无意识扫过不会误吸。
      const overlay=ctx[L.overlay];
      const p=viewport.gridToScreen(editor.hoveredCell.x,editor.hoveredCell.y);
      overlay.save();
      overlay.fillStyle="rgba(232,115,37,.16)"; overlay.strokeStyle="rgba(232,115,37,.72)"; overlay.lineWidth=1;
      overlay.fillRect(p.x,p.y,cell,cell); overlay.strokeRect(p.x+.5,p.y+.5,Math.max(0,cell-1),Math.max(0,cell-1));
      const ring=editor.dwellRing;
      if(ring&&ring.cell&&ring.cell.x===editor.hoveredCell.x&&ring.cell.y===editor.hoveredCell.y&&ring.progress>0&&ring.progress<1){
        const cx=p.x+cell/2,cy=p.y+cell/2,r=Math.max(4,cell*.34);
        overlay.lineWidth=Math.max(2,Math.min(4,cell*.12)); overlay.strokeStyle="rgba(232,115,37,.92)"; overlay.lineCap="round";
        overlay.beginPath(); overlay.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+Math.PI*2*ring.progress); overlay.stroke();
      }
      overlay.restore();
    } else outline(editor.hoveredCell, false);
    outline(editor.selectedCell, true);
    const diagnosticIssues = getDiagnostics() || [];
    if (diagnosticIssues.length) {
      const overlay = ctx[L.overlay]; overlay.save();
      for (const issue of diagnosticIssues) for (const diagnosticCell of issue.cells || []) {
        if (diagnosticCell.x < x0 || diagnosticCell.x >= x1 || diagnosticCell.y < y0 || diagnosticCell.y >= y1) continue;
        const p = viewport.gridToScreen(diagnosticCell.x, diagnosticCell.y);
        if (issue.type === "isolated-pixel") {
          overlay.fillStyle = "rgba(220, 68, 55, .72)";
          overlay.beginPath(); overlay.arc(p.x + cell * .78, p.y + cell * .22, Math.max(2,Math.min(5,cell*.13)),0,Math.PI*2); overlay.fill();
        } else if (issue.type === "edge-contamination") {
          overlay.strokeStyle = "rgba(220, 68, 55, .88)"; overlay.lineWidth = Math.max(1,Math.min(2,cell*.08));
          overlay.strokeRect(p.x + 1.5,p.y + 1.5,Math.max(0,cell-3),Math.max(0,cell-3));
        } else if (issue.type === "tiny-region") {
          overlay.strokeStyle = "rgba(138, 83, 181, .72)"; overlay.lineWidth = 1;
          overlay.setLineDash([Math.max(2,cell*.18),Math.max(2,cell*.12)]); overlay.strokeRect(p.x + 2,p.y + 2,Math.max(0,cell-4),Math.max(0,cell-4)); overlay.setLineDash([]);
        }
      }
      overlay.restore();
    }
    const repairPreview = getRepairPreview();
    if (repairPreview?.cells?.length) {
      const previewColor = resolveColor(repairPreview.targetPaletteId);
      if (previewColor) {
        const overlay = ctx[L.overlay]; overlay.save();
        overlay.globalAlpha = .72;
        overlay.fillStyle = previewColor.hex || `rgb(${previewColor.rgb.join(",")})`;
        overlay.strokeStyle = "rgba(255,255,255,.95)";
        overlay.lineWidth = Math.max(1, Math.min(2, cell * .08));
        for (const previewCell of repairPreview.cells) {
          if (previewCell.x < x0 || previewCell.x >= x1 || previewCell.y < y0 || previewCell.y >= y1) continue;
          const p = viewport.gridToScreen(previewCell.x, previewCell.y);
          overlay.fillRect(p.x, p.y, cell, cell);
          overlay.strokeRect(p.x + 1, p.y + 1, Math.max(0, cell - 2), Math.max(0, cell - 2));
        }
        overlay.restore();
      }
    }
    if (editor.outlinePreview?.cells?.length) {
      const previewColor=resolveColor(editor.outlinePreview.targetPaletteId);
      if(previewColor){const overlay=ctx[L.overlay];overlay.save();overlay.globalAlpha=.68;overlay.fillStyle=previewColor.hex||`rgb(${previewColor.rgb.join(",")})`;overlay.strokeStyle="rgba(255,255,255,.9)";overlay.lineWidth=1;
        for(const c of editor.outlinePreview.cells){if(c.x<x0||c.x>=x1||c.y<y0||c.y>=y1)continue;const p=viewport.gridToScreen(c.x,c.y);overlay.fillRect(p.x,p.y,cell,cell);overlay.strokeRect(p.x+.5,p.y+.5,Math.max(0,cell-1),Math.max(0,cell-1));}overlay.restore();}
    }
    const symmetryMode = editor.symmetryMode || "none";
    if (editor.symmetryGuideVisible !== false && symmetryMode !== "none") {
      const overlay = ctx[L.overlay];
      overlay.save();
      overlay.strokeStyle = "rgba(194, 70, 133, .82)";
      overlay.lineWidth = 1.5;
      overlay.setLineDash([7, 5]);
      if (["vertical","both"].includes(symmetryMode)) {
        const modelAxisX = Number.isFinite(editor.symmetryAxisX) ? editor.symmetryAxisX : (gridWidth - 1) / 2;
        const axisX = o.x + (modelAxisX + .5) * cell;
        overlay.beginPath(); overlay.moveTo(axisX, o.y); overlay.lineTo(axisX, o.y + gridHeight * cell); overlay.stroke();
      }
      if (["horizontal","both"].includes(symmetryMode)) {
        const modelAxisY = Number.isFinite(editor.symmetryAxisY) ? editor.symmetryAxisY : (gridHeight - 1) / 2;
        const axisY = o.y + (modelAxisY + .5) * cell;
        overlay.beginPath(); overlay.moveTo(o.x, axisY); overlay.lineTo(o.x + gridWidth * cell, axisY); overlay.stroke();
      }
      overlay.restore();
    }
    if (editor.selection) {
      const overlay=ctx[L.overlay];overlay.save();overlay.beginPath();
      const sampledBitmap=cell<1&&isBitmapSelectionMask(editor.selection.mask);
      if(sampledBitmap){
        const raster=getFragmentedSelectionRaster(editor.selection.mask,o,cell,{x0,x1,y0,y1,screenWidth:b.width,screenHeight:b.height});
        if(editor.selection.kind==='lasso')drawFragmentedTint(overlay,raster,'#745dd8',.22);
        overlay.imageSmoothingEnabled=false;overlay.drawImage(fragmentedCanvas(raster,true),raster.x,raster.y,raster.screenWidth,raster.screenHeight);
      }else{
      const selectionData=getSelectionRenderData(editor.selection);
      if(editor.selection.kind==='lasso'){
        overlay.fillStyle='rgba(116,93,216,.22)';
        if(selectionData)for(let y=y0;y<y1;y++){
          for(const [left,right] of selectionData.rows.get(y)||[]){
            const start=Math.max(x0,left),end=Math.min(x1,right+1);if(start>=end)continue;
            const p=viewport.gridToScreen(start,y);overlay.fillRect(p.x,p.y,(end-start)*cell,cell);
          }
        }
        else for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(selectionContains(editor.selection,x,y)){
          const p=viewport.gridToScreen(x,y);overlay.fillRect(p.x,p.y,cell,cell);
        }
      }
      const drawSelectionEdge=([ax,ay,bx,by])=>{
        const a=viewport.gridToScreen(ax,ay),b=viewport.gridToScreen(bx,by);overlay.moveTo(a.x,a.y);overlay.lineTo(b.x,b.y);
      };
      const rectangleEdges=rectangularSelectionBoundaryEdges(editor.selection,{x0,x1,y0,y1});
      if(rectangleEdges)rectangleEdges.forEach(drawSelectionEdge);
      else if(selectionData){
        // Cached contour contains only true edges. Canvas clipping never adds borders.
        overlay.rect(o.x+x0*cell,o.y+y0*cell,(x1-x0)*cell,(y1-y0)*cell);overlay.clip();overlay.beginPath();
        selectionData.forEachEdge({x0,x1,y0,y1},drawSelectionEdge);
      }else for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)selectionBoundaryEdges(editor.selection,x,y).forEach(drawSelectionEdge);
      overlay.lineWidth=1;overlay.strokeStyle='#ffffff';overlay.stroke();
      // Keep the selection legible without repainting all artwork layers on an idle timer.
      overlay.lineWidth=1;overlay.strokeStyle='#242032';overlay.setLineDash([5,5]);overlay.lineDashOffset=0;overlay.stroke();
      }
      overlay.restore();
    }
    if (editor.shapePreview?.selectionPath?.length) {
      const path = editor.shapePreview.selectionPath, origin = viewport.gridToScreen(0, 0), overlay = ctx[L.overlay];
      overlay.save(); overlay.beginPath();
      path.forEach((point, index) => { const x = origin.x + point.x * cell, y = origin.y + point.y * cell; index ? overlay.lineTo(x, y) : overlay.moveTo(x, y); });
      overlay.closePath(); overlay.strokeStyle = '#fff'; overlay.lineWidth = 2; overlay.stroke();
      overlay.strokeStyle = '#302b50'; overlay.setLineDash([5, 4]); overlay.lineDashOffset = 0; overlay.stroke(); overlay.restore();
    }
    if (editor.shapePreview?.selectionTransform && editor.shapePreview.changes?.length) {
      const overlay = ctx[L.overlay]; overlay.save();
      for (const change of editor.shapePreview.changes) {
        if (change.x < x0 || change.x >= x1 || change.y < y0 || change.y >= y1) continue;
        const p = viewport.gridToScreen(change.x, change.y);
        if (!change.after) { overlay.fillStyle = 'rgba(35,28,54,.48)'; overlay.fillRect(p.x, p.y, cell, cell); }
      }
      for (const change of editor.shapePreview.changes) {
        if (!change.after || change.x < x0 || change.x >= x1 || change.y < y0 || change.y >= y1) continue;
        const p = viewport.gridToScreen(change.x, change.y), color = resolveColor(paletteIdOf(change.after) || change.after.code);
        overlay.globalAlpha = .82; overlay.fillStyle = color?.hex || change.after.hex || '#7560d7'; overlay.fillRect(p.x, p.y, cell, cell);
        overlay.globalAlpha = 1; overlay.strokeStyle = '#fff'; overlay.lineWidth = Math.max(1, cell * .06); overlay.strokeRect(p.x + .5, p.y + .5, cell - 1, cell - 1);
      }
      overlay.restore();
    }
    if (editor.shapePreview?.cells?.length) {
      // 形状预览只画在 overlay 层，不写进 state.grid：所以拖动过程中撤销栈干干净净，
      // 松手才产生一步历史。半透明填充让用户看得见底下的豆子，不会被预览挡住。
      const { cells, hex, path } = editor.shapePreview;
      ctx[L.overlay].globalAlpha = path ? 1 : 0.62;
      ctx[L.overlay].fillStyle = hex || "#e87325";
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const { x, y } of cells) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (x < x0 || x >= x1 || y < y0 || y >= y1) continue;
        const p = viewport.gridToScreen(x, y);
        ctx[L.overlay].fillRect(p.x, p.y, cell, cell);
      }
      ctx[L.overlay].globalAlpha = 1;
      if (hex && !path && minX <= maxX) {
        const anchor = viewport.gridToScreen(minX, minY);
        ctx[L.overlay].strokeStyle = "#e87325"; ctx[L.overlay].lineWidth = 1.5;
        ctx[L.overlay].setLineDash([4, 3]);
        ctx[L.overlay].strokeRect(anchor.x, anchor.y, (maxX - minX + 1) * cell, (maxY - minY + 1) * cell);
        ctx[L.overlay].setLineDash([]);
      }
    }
    if (editor.shapePreview?.path) {
      const { points, selected, midpoints, selectedSegment } = editor.shapePreview.path;
      const overlay = ctx[L.overlay];
      const screen = point => viewport.gridToScreen(point.x + .5, point.y + .5);
      const radius = Math.max(2, Math.min(4, cell * .25));
      const ink = "#202020", paper = "#ffffff";
      const mark = (position, size, active, round = false) => {
        const p = screen(position);
        overlay.beginPath();
        if (round) overlay.arc(p.x, p.y, size, 0, 2 * Math.PI);
        else overlay.rect(p.x - size, p.y - size, size * 2, size * 2);
        overlay.fillStyle = active ? ink : paper;
        overlay.strokeStyle = active ? paper : ink;
        overlay.fill();
        overlay.stroke();
      };
      overlay.save();
      overlay.lineWidth = .5;
      points.forEach((point, index) => mark(point, radius, index === selected));
      midpoints?.forEach((point, index) => mark(point, radius + 1, index + 1 === selectedSegment, true));
      overlay.restore();
    }
    // 浮动文字图层。只画在 overlay 层、不写进 grid：所以拖动/调参过程中撤销栈是干净的，
    // 点「向下合并」才产生一步历史。用与合并完全相同的栅格化结果来画，
    // 保证「看到的格子」就是「合下去的格子」。
    if (editor.textLayers?.length) {
      for (const layer of editor.textLayers) {
        const { cells, paintLayers } = rasterizeTextCached(layer, gridWidth, gridHeight);
        if (!cells.length) continue;
        const hex = resolveColor(layer.color)?.hex || layer.color || "#e87325";
        const isActive = layer.id === editor.activeTextLayerId;
        for (const paintLayer of (paintLayers?.length ? paintLayers : [{ role: "text", color: "", opacity: 1, cells }])) {
          ctx[L.overlay].globalAlpha = (isActive ? 0.82 : 0.5) * paintLayer.opacity;
          ctx[L.overlay].fillStyle = paintLayer.role === "text" ? (paintLayer.color || hex) : (paintLayer.color || hex);
          for (const { x, y } of paintLayer.cells) {
            if (x < x0 || x >= x1 || y < y0 || y >= y1) continue;
            const p = viewport.gridToScreen(x, y);
            ctx[L.overlay].fillRect(p.x, p.y, cell, cell);
          }
        }
        ctx[L.overlay].globalAlpha = 1;
        const box = cellsBox(cells);
        if (box && isActive) {
          const anchor = viewport.gridToScreen(box.x0, box.y0);
          ctx[L.overlay].strokeStyle = "#e87325";
          ctx[L.overlay].lineWidth = 1.5;
          ctx[L.overlay].setLineDash([4, 3]);
          ctx[L.overlay].strokeRect(anchor.x, anchor.y, box.width * cell, box.height * cell);
          ctx[L.overlay].setLineDash([]);
          const frame = textFrameControls(box, viewport), overlay = ctx[L.overlay];
          overlay.fillStyle = '#7560cf';
          overlay.fillRect(frame.resize.x - 6, frame.resize.y - 6, 12, 12);
          overlay.strokeStyle = '#fff'; overlay.lineWidth = 1;
          overlay.strokeRect(frame.resize.x - 6, frame.resize.y - 6, 12, 12);
          overlay.beginPath(); overlay.arc(frame.move.x, frame.move.y, 10, 0, Math.PI * 2); overlay.fill();
          overlay.fillStyle = '#fff'; overlay.font = '14px system-ui'; overlay.textAlign = 'center'; overlay.textBaseline = 'middle';
          overlay.fillText('✥', frame.move.x, frame.move.y);
        }
      }
    }
    // 浮动二维码图层。与文字同一条规矩：只画在 overlay 层、不写进 grid，
    // 所以拖动/调参过程中撤销栈是干净的，锁定后才进导出副本。
    // 用的是与导出完全相同的栅格化结果（rasterizeQrCached），
    // 保证「画布上看到的豆格」就是「导出写进去的豆格」。
    if (editor.qrLayers?.length) {
      for (const layer of editor.qrLayers) {
        const { cells, paintLayers, layout } = rasterizeQrCached(layer, gridWidth, gridHeight);
        if (!cells.length) continue;
        const isActive = layer.id === editor.activeQrLayerId;
        for (const paintLayer of paintLayers) {
          const overlay = ctx[L.overlay];
          overlay.globalAlpha = isActive ? 0.92 : 0.6;
          overlay.fillStyle = paintLayer.color || "#1b1b1f";
          // 浅色模块可能正好等于画布底色（白豆画在白底上），实心填充会「消失」。
          // 所以浅色层先描一格极淡的轮廓再填 —— 看不见颜色时至少看得见「这里有豆」。
          if (paintLayer.role === "light") {
            overlay.strokeStyle = "rgba(120,120,140,.34)";
            overlay.lineWidth = 1;
          }
          for (const { x, y } of paintLayer.cells) {
            if (x < x0 || x >= x1 || y < y0 || y >= y1) continue;
            const p = viewport.gridToScreen(x, y);
            overlay.fillRect(p.x, p.y, cell, cell);
            if (paintLayer.role === "light") overlay.strokeRect(p.x + .5, p.y + .5, Math.max(0, cell - 1), Math.max(0, cell - 1));
          }
        }
        ctx[L.overlay].globalAlpha = 1;
        // 选中态：外框（含静默区）用虚线，数据模块区域用细实线。
        // 静默区是二维码必须留的空白，用户最容易把它当浪费 —— 得让他看得见它占多大。
        if (isActive && layout && layout.spanCells > 0) {
          const overlay = ctx[L.overlay];
          const bead = layout.beadPerModule;
          const anchor = viewport.gridToScreen(layout.box.x0, layout.box.y0);
          overlay.strokeStyle = "#e87325"; overlay.lineWidth = 1.5; overlay.setLineDash([4, 3]);
          overlay.strokeRect(anchor.x, anchor.y, layout.spanCells * cell, layout.spanCells * cell);
          overlay.setLineDash([]);
          const dataAnchor = viewport.gridToScreen(layout.box.x0 + layout.quietModules * bead, layout.box.y0 + layout.quietModules * bead);
          overlay.strokeStyle = "rgba(232,115,37,.42)"; overlay.lineWidth = 1;
          overlay.strokeRect(dataAnchor.x, dataAnchor.y, layout.moduleCount * bead * cell, layout.moduleCount * bead * cell);
        }
      }
    }
    if (["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)) {
      document.body.dataset.canvasDrawMs = (performance.now() - startedAt).toFixed(2);
      document.body.dataset.canvasVisibleCells = String(Math.max(0, x1 - x0) * Math.max(0, y1 - y0));
    }
  };
  const requestDraw = () => { if (!scheduled) { scheduled = true; requestAnimationFrame(draw); } };
  window.addEventListener("libms:text-font-loaded", requestDraw);
  const themeObserver = new MutationObserver(requestDraw);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const observer = new ResizeObserver(requestDraw); observer.observe(container);
  return { layers, requestDraw, draw, getReferenceLayout:(settings,box)=>{const image=referenceImage(settings.url||'');return image?referenceLayout(image.naturalWidth,image.naturalHeight,box,settings):null;}, getBufferSize: () => ({ width: layers[0].width, height: layers[0].height }), destroy: () => {observer.disconnect();themeObserver.disconnect();window.removeEventListener("libms:text-font-loaded", requestDraw);clearTimeout(highlightAnimationTimer);highlightSnapshot=null;overviewCache=null;fragmentedRasterCache=null;} };
}
