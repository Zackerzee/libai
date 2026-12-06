import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../ui/workspace.js',import.meta.url),'utf8');

test('same-color and connected selection retain an already picked target color',()=>{
  const start=source.indexOf('    if (["same","connected"].includes(tool) && cell)');
  const branch=source.slice(start,source.indexOf('    if (tool === "fill"',start));
  for(const tool of ['same','connected'])for(const target of ['B',null]){
    const selection={x0:0,y0:0,x1:2,y1:0,mask:new Set(['0,0','2,0'])},cell={x:0,y:0};
    let patch;
    new Function('tool','cell','event','get','selectionUI','sameColorSelection','connectedSelection','bridge','editorService','store','currentPaletteId','buildActivateColorPatch','paletteIdOf','paletteColors','cellColorPopover',branch)(
      tool,cell,{shiftKey:false},()=>({editor:{selection:null}}),{within:()=>false},()=>selection,()=>selection,
      {getResult:()=>({grid:[]})},{getCell:()=>({paletteId:'A'})},{setState:value=>patch=value},()=>target,
      id=>({currentPaletteId:id}),color=>color.paletteId,()=>[],{open(){}});
    assert.equal(patch.editor.selection,selection);
    assert.equal(patch.editor.selectedCell,cell);
    assert.equal(patch.editor.currentPaletteId,target ? undefined : 'A');
  }
});

test('selection action uses current eyedropper identity and preserves exact mask and focus',()=>{
  const start=source.indexOf("  $('#ws-selection-use-current').addEventListener('click',()=>{");
  const code=source.slice(start,source.indexOf('\n  });',start)+6);
  const selection={x0:0,y0:0,x1:3,y1:1,mask:new Set(['0,0','3,1'])},selectedCell={x:0,y:0};
  let handler,target='B',calls=[];
  const editor={selection,selectedCell};
  new Function('$','get','currentPaletteId','editorService','store','buildActivateColorPatch','paletteColors',code)(
    ()=>({addEventListener:(_event,callback)=>handler=callback}),()=>({editor}),()=>target,
    {resolveColor:id=>id==='B'?{paletteId:id}:null,recolorSelection:(mask,id)=>{calls.push({mask,id});target='A';return true;}},
    {setState:patch=>{target=patch.editor.currentPaletteId;}},id=>({currentPaletteId:id}),()=>[]);
  handler();
  assert.equal(calls.length,1);assert.equal(calls[0].mask,selection);assert.equal(calls[0].id,'B');
  assert.equal(editor.selection,selection);assert.equal(editor.selectedCell,selectedCell);
  assert.equal(target,'B','source-cell inspection during the grid edit must not overwrite the target');
  assert.deepEqual([...selection.mask],['0,0','3,1']);
  target='missing';handler();target=null;handler();
  assert.equal(calls.length,1);
  editor.selection=null;target='B';handler();assert.equal(calls.length,1);
});

test('selection target button follows current color and is disabled for empty or unchanged targets',()=>{
  const start=source.indexOf("    const selectionCurrentColor=$('#ws-selection-use-current');");
  const code=source.slice(start,source.indexOf('    const selectionSourceCount',start));
  for(const [color,total,usage,disabled] of [
    [{code:'B',paletteId:'brand:B'},2,new Map([['brand:A',2]]),false],
    [{code:'B',paletteId:'brand:B'},2,new Map([['brand:B',2]]),true],
    [null,2,new Map([['brand:A',2]]),true],
    [{code:'B',paletteId:'brand:B'},0,new Map(),true],
  ]){
    const button={};
    new Function('$','paletteCurrentColor','hasSelection','selectionTotal','selectionUsage','paletteIdOf',code)(()=>button,color,true,total,usage,value=>value.paletteId);
    assert.equal(button.disabled,disabled);
    assert.equal(button.textContent,color?'换为当前色 B':'换为当前色');
  }
});
