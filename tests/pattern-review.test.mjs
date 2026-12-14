import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPlan} from '../services/pattern-review.mjs';
import {resolvePrintedCode, createPatternCellOcr} from '../services/pattern-cell-ocr.mjs';
import {cropBox} from '../services/ocr-service.js';
import {cropToGrid} from '../ui/pattern-import-panel.js';

test('满幅 20×16 格，末像素网格线不能丢首行首列',()=>{
  const w=600,h=480, data=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const v=x%30===29 || y%30===29 ? 0 : [130,175,220][(Math.floor(x/30)+Math.floor(y/30))%3];
    data.set([v,v,v,255],(y*w+x)*4);
  }
  assert.equal(cropToGrid(data,w,h),null);
});
test('批量优先相近色，跳过已复核、留空及手改，冲突优先定位',()=>{
  const state={grid:[Array(50).fill('A01')],edits:new Map([['0,0','A01']]),
    rec:{uncertain:[{r:0,c:49},{r:0,c:0},{r:0,c:4}]},
    ocrResults:new Map([['0,3',{status:'conflict'}],['0,4',{status:'agreed'}],['0,5',{status:'unknown',optional:true}]])};
  state.grid[0][1]=null;
  const plan=reviewPlan(state);
  assert.deepEqual(plan.batch.slice(0,3),['0,49','0,2','0,6']);
  assert.equal(plan.batch.length,32);
  assert.equal(plan.remaining,45);
  assert.deepEqual([...plan.pending],['0,3','0,49']);
  assert.equal(plan.conflicts,1);
  assert.equal(plan.skipped,1);
});
test('只接受唯一补零匹配，原色卡标识优先',()=>{
  const codes=new Set(['A02','A003','A03','H7']);
  assert.equal(resolvePrintedCode('A2',codes),'A02');
  assert.equal(resolvePrintedCode('A3',codes),null);
  assert.equal(resolvePrintedCode('A03',codes),'A03');
  assert.equal(resolvePrintedCode('H07',codes),'H7');
  assert.equal(resolvePrintedCode('AO2',codes),null);
});
test('单格 OCR 不扩大到邻格，冲突仅返回候选',async()=>{
  const imageData={width:60,height:30}, rec={detectedCellSize:30,offset:{x:0,y:0},grid:[['B01','B01']]};
  const engine=createPatternCellOcr({createSource:x=>x,ocr:{recognizeBox(image,box,settings){
    const crop=cropBox(image,box,settings);
    assert.equal(crop.left,32);assert.equal(crop.width,26);
    return {text:'A2',confidence:94};
  }}});
  const result=await engine.recognize({imageData,rec,row:0,column:1,palette:[{code:'A02'},{code:'B01'}]});
  assert.equal(result.status,'conflict');
  assert.equal(result.code,'A02');
  assert.equal(rec.grid[0][1],'B01');
});
test('末格右边与下边各缺一像素仍可校验，越界则拒绝',async()=>{
  const {patternCellBox}=await import('../services/pattern-cell-ocr.mjs');
  const rec={detectedCellSize:30,offset:{x:0,y:0},grid:Array.from({length:16},()=>Array(20))};
  assert.deepEqual(patternCellBox({width:599,height:479},rec,15,19),{x0:570,x1:599,y0:450,y1:479});
  assert.throws(()=>patternCellBox({width:574,height:479},rec,15,19));
});
