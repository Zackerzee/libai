import {isCompactGrid,compactGridRegion} from './compact-grid.mjs';
import {createStructureCommand} from './editor-command.js?v=20261111-large-grid-1';
import {cloneGridSnapshot} from './grid-resize-service.js?v=20261113-fragment-memory-1';

// Transient undoable editing session; the bridge remains the sole grid owner.
export function createArtworkPreprocess({bridge,editor,getState,setSelection,setTool,getRevision=()=>null,onChange=()=>{},notify=()=>{}}){
  let baseline=null,expectedGrid=null,expectedRevision=null,source=null,pendingCrop=false,ratio='free',applying=false;
  const result=()=>bridge.getResult();
  const invalidate=()=>{const r=result();if(!applying&&baseline&&(r.grid!==expectedGrid||r.sourceOriginalUrl!==source||getRevision()!==expectedRevision)){baseline=null;pendingCrop=false;}return r;};
  const available=()=>{const r=result();return Boolean(r.width&&r.height&&r.grid?.length);};
  const blockedReason=()=>{
    const r=result(),state=getState();
    if(bridge.isGenerating?.())return '正在生成作品，请完成后再调整';
    if(bridge.getTemplateLockMask ? bridge.getTemplateLockMask()?.some(row=>row.some(Boolean)) : r.templateLockedMask?.some(row=>row.some(Boolean))||r.grid?.some((row,y)=>row.some((_,x)=>bridge.isCellLocked?.(x,y))))return '作品含锁定区域，请先解除锁定再调整整幅作品';
    if(state.editor?.textLayers?.length||state.editor?.qrLayers?.length)return '作品含独立对象，请先处理对象图层再调整整幅作品，避免位置错位';
    return '';
  };
  const begin=()=>{const r=invalidate();if(!available())return false;const reason=blockedReason();if(reason){notify(reason);return false;}if(!baseline){baseline=cloneGridSnapshot(r);source=r.sourceOriginalUrl;expectedGrid=r.grid;expectedRevision=getRevision();}return true;};
  const changed=(selection=null)=>{expectedGrid=result().grid;setSelection(selection);onChange();expectedRevision=getRevision();return true;};
  // Grid-edited listeners may synchronously render this controller mid-command.
  // Do not mistake the command's own notification for unrelated painting.
  const apply=(command,selection=null)=>{applying=true;try{return command()&&changed(selection);}finally{applying=false;}};
  const transformedSelection=map=>{const s=getState().editor?.selection;if(!pendingCrop||!s||s.mask)return null;const points=[[s.x0,s.y0],[s.x1,s.y0],[s.x0,s.y1],[s.x1,s.y1]].map(([x,y])=>map(x,y));return {kind:'rectangle',x0:Math.min(...points.map(p=>p[0])),y0:Math.min(...points.map(p=>p[1])),x1:Math.max(...points.map(p=>p[0])),y1:Math.max(...points.map(p=>p[1]))};};
  const replace=(after,label)=>{const before=cloneGridSnapshot(result());return apply(()=>editor.executeCommand(createStructureCommand({replaceGridStructure:snapshot=>bridge.replaceGridStructure(cloneGridSnapshot(snapshot))},{type:'ARTWORK_PREPROCESS',label,before,after})));};
  return {
    available,blockedReason,ratio:()=>ratio,canRestore:()=>{invalidate();return Boolean(baseline);},
    rotate(quarter){if(!begin())return false;const {width,height}=result(),turns=((Math.round(quarter)%4)+4)%4;const s=transformedSelection((x,y)=>turns===1?[height-1-y,x]:turns===2?[width-1-x,height-1-y]:turns===3?[y,width-1-x]:[x,y]);return apply(()=>editor.rotate(quarter),s);},
    flip(axis){if(!begin())return false;const {width,height}=result(),s=transformedSelection((x,y)=>axis==='horizontal'?[width-1-x,y]:[x,height-1-y]);return apply(()=>editor.flip(axis),s);},
    crop(value='free'){
      if(!begin())return false;ratio=value;pendingCrop=true;
      const {width,height}=result();setTool('region');
      if(value==='free'){setSelection(null);notify('请框选作品区域，再点击完成裁剪');return true;}
      const [w,h]=value.split(':').map(Number);if(!(w>0&&h>0)){pendingCrop=false;return false;}
      let cw=width,ch=Math.round(width*h/w);if(ch>height){ch=height;cw=Math.round(height*w/h);}cw=Math.max(1,Math.min(width,cw));ch=Math.max(1,Math.min(height,ch));
      const x=Math.floor((width-cw)/2),y=Math.floor((height-ch)/2);setSelection({kind:'rectangle',x0:x,y0:y,x1:x+cw-1,y1:y+ch-1});return true;
    },
    cropSelection(){
      const selection=getState().editor?.selection;
      if(!selection||selection.mask){notify('请使用矩形选区裁剪作品');return false;}
      if(!begin())return false;
      pendingCrop=true;return this.finish();
    },
    finish(){
      invalidate();if(!begin())return false;
      if(pendingCrop){
        const selection=getState().editor?.selection,r=result();
        if(!selection||selection.mask){notify('请使用矩形选区裁剪作品');return false;}
        const x0=Math.max(0,Math.min(selection.x0,selection.x1)),y0=Math.max(0,Math.min(selection.y0,selection.y1)),x1=Math.min(r.width-1,Math.max(selection.x0,selection.x1)),y1=Math.min(r.height-1,Math.max(selection.y0,selection.y1));
        if(![x0,y0,x1,y1].every(Number.isInteger)||x1<x0||y1<y0){notify('裁剪区域不在作品范围内');return false;}
        const after=cloneGridSnapshot({grid:isCompactGrid(r.grid)?compactGridRegion(r.grid,x0,y0,x1-x0+1,y1-y0+1):r.grid.slice(y0,y1+1).map(row=>row.slice(x0,x1+1)),width:x1-x0+1,height:y1-y0+1});
        if(!replace(after,'裁剪作品'))return false;
      }
      pendingCrop=false;return true;
    },
    restore(){invalidate();if(!baseline)return false;if(!begin())return false;const snapshot=cloneGridSnapshot(baseline);const ok=replace(snapshot,'恢复完整作品');pendingCrop=false;return ok;},
    cancel(){const ok=this.restore();baseline=null;pendingCrop=false;return ok;},
  };
}
