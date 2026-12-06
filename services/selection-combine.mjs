import { createSelectionMaskFromRows, createSelectionMaskFromRowsAsync, isBitmapSelectionMask, selectionMaskRows } from './selection-mask.mjs';
import {getSelectionRenderData,registerSelectionRenderRows} from './selection-render-cache.mjs';

function lazyRows(keys,get){
 return new class extends Map{
  *keys(){yield*keys;}
  get(y){return get(y);}
  *[Symbol.iterator](){for(const y of keys){const runs=get(y);if(runs?.length)yield [y,runs];}}
  *values(){for(const [,runs]of this)yield runs;}
 }();
}
function clippedRows(selection,width,height){
 const rows=new Map();if(!selection)return rows;
 const x0=Math.max(0,selection.x0),x1=Math.min(width-1,selection.x1),y0=Math.max(0,selection.y0),y1=Math.min(height-1,selection.y1);
 if(x0>x1||y0>y1)return rows;
 if(selection.mask){
  const source=getSelectionRenderData(selection).rows;
  if(isBitmapSelectionMask(selection.mask))return lazyRows(Array.from({length:Math.max(0,y1-y0+1)},(_,i)=>y0+i),y=>{
    if(y<y0||y>y1)return [];
    return (source.get(y)||[]).map(([a,b])=>[Math.max(a,x0),Math.min(b,x1)]).filter(([a,b])=>a<=b);
  });
  for(const [y,runs]of source){
   if(y<y0||y>y1)continue;
   const clipped=runs.map(([a,b])=>[Math.max(a,x0),Math.min(b,x1)]).filter(([a,b])=>a<=b);
   if(clipped.length)rows.set(y,clipped);
  }
 }else for(let y=y0;y<=y1;y++)rows.set(y,[[x0,x1]]);
 return rows;
}
function union(a,b){
 const sorted=[...a,...b].sort((x,y)=>x[0]-y[0]),out=[];
 for(const [x,y]of sorted){const last=out.at(-1);if(last&&x<=last[1]+1)last[1]=Math.max(last[1],y);else out.push([x,y]);}return out;
}
function subtract(a,b){
 const out=[];let i=0;
 for(const [left,right]of a){let x=left;while(i<b.length&&b[i][1]<x)i++;let j=i;
  while(j<b.length&&b[j][0]<=right){const [start,end]=b[j++];if(start>x)out.push([x,start-1]);x=Math.max(x,end+1);if(x>right)break;}
  if(x<=right)out.push([x,right]);
 }return out;
}
// Large selections keep row intervals; small selections retain ordinary Set masks.
function* combineSelectionSteps(current,hits,width,height,operation='replace'){
 if(operation==='replace')return hits;
 if(!['add','subtract'].includes(operation))throw new TypeError('Unknown selection operation');
 const before=clippedRows(current,width,height),after=clippedRows(hits,width,height);
 const ys=[...new Set([...before.keys(),...(operation==='add'?after.keys():[])])].sort((a,b)=>a-b);
 const rows=lazyRows(ys,y=>operation==='add'?union(before.get(y)||[],after.get(y)||[]):subtract(before.get(y)||[],after.get(y)||[]));
 let count=0;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 let processedRows=0;
 for(const y of ys){if(++processedRows%64===0)yield;const runs=rows.get(y);if(!runs.length)continue;
  y0=Math.min(y0,y);y1=Math.max(y1,y);
  for(const [a,b]of runs){x0=Math.min(x0,a);x1=Math.max(x1,b);count+=b-a+1;}
 }
 if(!count)return null;
 const mask=yield {selectionRows:rows};
 const selection={kind:'magic-wand',x0,y0,x1,y1,mask};registerSelectionRenderRows(selection,selectionMaskRows(mask)||new Map(rows));return selection;
}

export function combineSelections(...args){const steps=combineSelectionSteps(...args);let next,sent;do{next=steps.next(sent);sent=next.value?.selectionRows?createSelectionMaskFromRows(next.value.selectionRows):undefined;}while(!next.done);return next.value;}
export async function combineSelectionsAsync(current,hits,width,height,operation='replace',{isCurrent=()=>true,yieldControl=()=>new Promise(resolve=>setTimeout(resolve,0))}={}){
 const steps=combineSelectionSteps(current,hits,width,height,operation);
 try{let sent;while(isCurrent()){
  const next=steps.next(sent);sent=undefined;if(next.done)return isCurrent()?next.value:null;
  if(next.value?.selectionRows){sent=await createSelectionMaskFromRowsAsync(next.value.selectionRows,{isCurrent,yieldControl});if(!sent)return null;}
  else await yieldControl();
 }}finally{steps.return();}
 return null;
}
