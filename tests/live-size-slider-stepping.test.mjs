import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../ui/workspace.js',import.meta.url),'utf8');
const stepSource=source.slice(source.indexOf('  const liveSizeStep='),source.indexOf("  $('#ws-live-size-increase').addEventListener"));
function harness({edge=104,min=1,max=1000,locked=false}={}) {
  const events=[],slider={value:String(edge),dispatchEvent(event){events.push({event,value:this.value});}};
  const ctx={liveSizeEdge:edge,lockedAuthority:()=>locked,liveSizeBounds:()=>({min,max}),$:()=>slider,clamp:(v,lo,hi)=>Math.min(hi,Math.max(lo,v)),Event:class{constructor(type,options){this.type=type;Object.assign(this,options);}}};
  vm.createContext(ctx);vm.runInContext(stepSource,ctx);
  return {slider,events,step:delta=>vm.runInContext(`liveSizeStep(${delta})`,ctx)};
}
test('size step operates on exact real grid values, including values between old ten-grid positions',()=>{
  for(const edge of [1,97,151,237,499,999])for(const delta of [-10,-1,1,10]){
    const h=harness({edge});h.step(delta);const expected=Math.min(1000,Math.max(1,edge+delta));
    assert.equal(Number(h.slider.value),expected);assert.equal(h.events.length,expected===edge?0:1);
    if(h.events.length){assert.equal(h.events[0].event.type,'input');assert.equal(h.events[0].event.bubbles,true);}
  }
});
test('source bounds and locked authority prevent invalid size changes',()=>{
  for(const [edge,delta,expected] of [[10,-1,10],[499,10,500],[500,1,500]]){
    const h=harness({edge,min:10,max:500});h.step(delta);assert.equal(Number(h.slider.value),expected);
  }
  const h=harness({locked:true});h.step(10);assert.equal(h.events.length,0);assert.equal(h.slider.value,'104');
});
test('live size readout and range use actual dimensions without lossy position conversion',()=>{
  const body=source.slice(source.indexOf('  const updateLiveSizeUi='),source.indexOf('  function finishLiveSize()'));
  assert.match(body,/slider\.min=String\(bounds\.min\)/);assert.match(body,/slider\.max=String\(bounds\.max\)/);assert.match(body,/slider\.value=String\(edge\)/);
  assert.match(body,/if\(pendingLiveSize\|\|pendingGenerationSize\)return/);
  assert.match(source,/id="ws-live-size-range"[^>]*step="1"/);
});
test('input uses real grid value and retains source regeneration and deferred structural resize',()=>{
  const body=source.slice(source.indexOf("  $('#ws-live-size-range').addEventListener('input'"),source.indexOf("  $('#ws-live-size-range').addEventListener('pointerdown'"));
  assert.match(body,/Math\.round\(Number\(event\.target\.value\)\)/);assert.match(body,/liveSizeEdge=edge/);assert.match(body,/setLongEdgeDraft\(edge\)/);
  assert.match(body,/result\.sourceUrl&&!result\.manualEdited\)\{requestLiveGenerationSize\(\);return;/);
  assert.doesNotMatch(body,/createGridResizeCommand|\.execute\(|fitToViewport/);
  assert.match(body,/pendingLiveSize=\{edge,grid:result\.grid,revision:gridRevision,sourceRevision:sizeSourceRevision\}/);
});
test('arrows, wheel and stepper retain one-grid or Shift ten-grid increments',()=>{
  const handlers=source.slice(source.indexOf("  $('#ws-live-size-increase').addEventListener"),source.indexOf('  // Preprocessing belongs to the size submenu'));
  assert.match(handlers,/liveSizeStep\(event\.shiftKey\?10:1\)/);assert.match(handlers,/liveSizeStep\(event\.shiftKey\?-10:-1\)/);
  assert.match(handlers,/event\.preventDefault\(\)/);assert.match(handlers,/ArrowLeft/);assert.match(handlers,/ArrowRight/);assert.match(handlers,/ArrowUp/);assert.match(handlers,/ArrowDown/);
  assert.match(handlers,/liveSizeStep\(\(event\.deltaY<0\?1:-1\)\*\(event\.shiftKey\?10:1\)\)/);
});
test('preset writes exact grid value and generation slider retains direct grid-value input',()=>{
  assert.match(source,/slider\.value=String\(value\);slider\.dispatchEvent\(new Event\('input',\{bubbles:true\}\)\);finishLiveSize\(\)/);
  assert.match(source,/\$\("#ws-size-range"\)\?\.addEventListener\("input", \(event\) => \{ sizeOrigin = "manual"; setLongEdgeDraft\(event\.target\.value\); requestLiveGenerationSize\(\); \}\)/);
});
