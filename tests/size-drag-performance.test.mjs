import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createSizeDragPreview, previewDimensions } from '../ui/size-drag-preview.mjs';

const source = fs.readFileSync(new URL('../ui/workspace.js', import.meta.url), 'utf8');
const finishSource = source.slice(source.indexOf('  function finishLiveSize() {'), source.indexOf('  const syncLiveResize ='));
function manualHarness() {
  const grid=[[{code:'H02',paletteId:'mard:H02',rgb:[255,255,255]},null]];
  let result={grid,width:2,height:1}, commits=0, target;
  const ctx={pendingLiveSize:null,liveSizeTimer:null,liveSizeBaseline:null,liveSizeCommand:null,liveSizeSource:null,liveSizeAppliedGrid:null,liveSizeAppliedRevision:-1,sizePointerDragging:true,gridRevision:1,sizeSourceRevision:1,
    clearTimeout(){},lockedAuthority:()=>false,sizeDragPreview:{hide(){}},bridge:{getResult:()=>result},previewDimensions,
    createGridResizeCommand(_bridge, config){target=config;return {execute(){commits++;result={grid:[[null]],width:config.targetWidth,height:config.targetHeight};return true;}};},
    editorService:{executeCommand(command){return command.execute();}},syncLiveResize(){},flushGenerationSize(){},updateLiveSizeUi(){}};
  vm.createContext(ctx);vm.runInContext(finishSource,ctx);
  return {ctx,grid,result:()=>result,target:()=>target,commits:()=>commits,finish:()=>vm.runInContext('finishLiveSize()',ctx)};
}
test('latest manual draft commits exactly once; repeated change/blur never executes twice',()=>{
  const h=manualHarness();
  for(const edge of [104,78,52,97])h.ctx.pendingLiveSize={edge,grid:h.grid,revision:1,sourceRevision:1};
  assert.equal(h.commits(),0);h.finish();h.finish();h.finish();
  assert.equal(h.commits(),1);assert.equal(h.target().targetWidth,97);assert.equal(h.target().targetHeight,49);
  assert.equal(h.target().mode,'pattern');assert.equal(h.target().patternSource.grid,h.grid);
});
test('stale revision or replaced source never resizes the next work',()=>{
  for(const patch of [{gridRevision:2},{sizeSourceRevision:2}]){
    const h=manualHarness();h.ctx.pendingLiveSize={edge:104,grid:h.grid,revision:1,sourceRevision:1};Object.assign(h.ctx,patch);h.finish();assert.equal(h.commits(),0);
  }
});
test('absolute authority acquired during a manual drag rejects the pending resize',()=>{
  const h=manualHarness();h.ctx.pendingLiveSize={edge:104,grid:h.grid,revision:1,sourceRevision:1};h.ctx.lockedAuthority=()=>({width:2,height:1});h.finish();assert.equal(h.commits(),0);
});
function generationHarness(){
  const block=source.slice(source.indexOf('  let liveGenerationSizeTimer = null;'),source.indexOf('  const generationRange ='));
  let cancels=0,commits=0,edge=52;
  const grid=[[null]],ctx={sizeSourceRevision:1,longEdgeDraft:52,longEdgeAuthority:'auto',sizeOrigin:'auto',autoGenTimer:null,autoGenQueued:false,get:()=>({status:{hasSource:true}}),scheduleAutoGenerate(){},splitComparison:{getState:()=>({enabled:false})},draftSize:()=>({width:52,height:52}),lockedAuthority:()=>false,LONG_EDGE_EVENT:{USER_APPLIED:'applied'},LONG_EDGE_AUTHORITY:{USER_EXPLICIT:'user'},
    setLongEdgeAuthority(){ctx.longEdgeAuthority='user';},pushDraftToBridge(){edge=ctx.longEdgeDraft;},setLongEdgeDraft(value){ctx.longEdgeDraft=value;},bridge:{getResult:()=>({grid}),isGenerating:()=>true,cancelGeneration(){cancels++;}},sizeDragPreview:{show(){},hide(){}},clearTimeout(){},setTimeout(){},commitSize(){commits++;}};
  vm.createContext(ctx);vm.runInContext(block,ctx);
  return {ctx,run:expression=>vm.runInContext(expression,ctx),cancels:()=>cancels,commits:()=>commits,edge:()=>edge};
}
test('touching a slider without changing it never cancels the active generation',()=>{
  const h=generationHarness();h.run('beginSizeDrag({target:{},pointerId:1});sizePointerDragging=false;flushGenerationSize()');assert.equal(h.cancels(),0);assert.equal(h.commits(),0);
});
test('pointer cancellation restores draft, bridge long edge and original authority',()=>{
  const h=generationHarness();h.run('beginSizeDrag({target:{},pointerId:1});longEdgeDraft=104;requestLiveGenerationSize();cancelSizeDrag()');
  assert.equal(h.cancels(),1);assert.equal(h.edge(),52);assert.equal(h.ctx.longEdgeDraft,52);assert.equal(h.ctx.longEdgeAuthority,'auto');assert.equal(h.commits(),0);
});
test('palette and generation configuration changes invalidate both pending routes',()=>{
  const block=source.slice(source.indexOf('  store.subscribe((state,patch={})=>{\n    const pending=pendingLiveSize||pendingGenerationSize;'),source.indexOf('  // Preprocessing belongs to the size submenu'));
  for(const patch of [{generation:{engine:'other'}},{palette:{key:'other'}}]){
    let callback,hidden=0;const grid=[[null]],ctx={pendingLiveSize:{grid},pendingGenerationSize:{grid},sizeDragStart:{},sizePointerDragging:true,liveSizeTimer:null,liveGenerationSizeTimer:null,bridge:{getResult:()=>({grid})},store:{subscribe(fn){callback=fn;}},clearTimeout(){},sizeDragPreview:{hide(){hidden++;}},updateLiveSizeUi(){}};
    vm.runInNewContext(block,ctx);callback({},patch);assert.equal(ctx.pendingLiveSize,null);assert.equal(ctx.pendingGenerationSize,null);assert.equal(hidden,1);
  }
});
test('live input contains no structure command, execute, clones or viewport fit',()=>{
  const body=source.split("$('#ws-live-size-range').addEventListener('input',event=>{")[1].split("$('#ws-live-size-range').addEventListener('pointerdown'")[0];
  assert.doesNotMatch(body,/createGridResizeCommand|\.execute\(|structuredClone|fitToViewport/);
  assert.match(body,/requestLiveGenerationSize\(\);return;/);assert.match(body,/sizeDragPreview.show\(edge,/);
});
test('screen preview coalesces frames, keeps null and brand color bytes, never mutates canonical grid',()=>{
  const color={code:'H02',paletteId:'mard:H02',rgb:[240,241,242]},grid=[[color,null]];
  let result={grid,width:2,height:1,sourceUrl:'a'},callback,frames=0,draws=0,pixels;
  const layer={style:{visibility:''}};
  const doc={createElement(){return {style:{},dataset:{},setAttribute(){},remove(){},getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},putImageData(data){pixels=data.data;},drawImage(){draws++;},setTransform(){}};}};}};
  const preview=createSizeDragPreview({clientWidth:800,clientHeight:600,append(){},querySelectorAll:()=>[layer]}, {gridToScreen:(x,y)=>({x:x*10,y:y*10})},()=>result,{document:doc,requestFrame:fn=>{frames++;callback=fn;return frames;},cancelFrame(){}});
  for(let edge=10;edge<100;edge++)preview.show(edge);
  assert.equal(frames,1);assert.equal(draws,0);assert.deepEqual([...pixels],[240,241,242,255,0,0,0,0]);callback();
  assert.equal(draws,2);assert.equal(layer.style.visibility,'hidden');assert.equal(grid[0][0],color);assert.equal(grid[0][1],null);
  preview.hide();assert.equal(layer.style.visibility,'');
});
test('queued frame is discarded if canonical grid changes before painting',()=>{
  let callback,draws=0,result={width:1,height:1,grid:[[{rgb:[1,2,3]}]]};
  const doc={createElement:()=>({style:{},dataset:{},setAttribute(){},remove(){},getContext:()=>({createImageData:()=>({data:new Uint8ClampedArray(4)}),putImageData(){},drawImage(){draws++;}})})};
  const preview=createSizeDragPreview({append(){},querySelectorAll:()=>[]},{},()=>result,{document:doc,requestFrame:fn=>{callback=fn;return 1;},cancelFrame(){}});
  preview.show(10);result={...result,grid:[[null]]};callback();assert.equal(draws,0);
});
