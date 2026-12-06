import {isCompactGrid} from './compact-grid.mjs';
import {cloneCompactValue,encodeCompactValue,decodeCompactValue} from './compact-value-codec.mjs';
import {validateWorkspaceParameters} from './workspace-parameters.mjs';
const NS=['sourceState','patternState','processingState','paletteState','rendererState','viewportState','editorState','pageExportState','canvasState','documentState','referenceState','statusState','statsState'];
const EXCLUDE={patternState:['chartUrl','previewUrl','patternAdjustFrame','patternAdjustPreviewGrid'],processingState:['safetyModel','safetyModelLoading','generationRequestId'],editorState:['referenceImage','currentPaintAction','shapePreview'],statusState:['generating','livePreviewTimer','livePreviewPending','isProcessingImage','isPainting','generationPhase']};
const copy=cloneCompactValue;
export function createImageDocumentSession(storeApi,currentStore,prepared){
  if(!prepared?.dataUrl||!Number.isInteger(prepared.width)||!Number.isInteger(prepared.height)||prepared.width<1||prepared.height<1)throw new Error('图片尚未正确解码');
  const fresh=storeApi.createStore(),current=currentStore.getState();
  fresh.patchState('sourceState',{dataUrl:prepared.dataUrl,name:prepared.name||'导入图片',naturalWidth:prepared.width,naturalHeight:prepared.height,safetyChecked:true});
  const inherited=copy(Object.fromEntries(Object.entries(current.processingState).filter(([key])=>!['generationRequestId','safetyModel','safetyModelLoading','sourceDimensions','manualEdited','productionGenerationOptions'].includes(key))));
  fresh.patchState('processingState',{...inherited,generationLongEdge:Number(current.processingState.generationLongEdge)||97,manualEdited:false,sourceTransform:{...copy(storeApi.DEFAULTS.processingState.sourceTransform),crop:prepared.crop||null}});
  fresh.patchState('paletteState',copy(current.paletteState));fresh.patchState('documentState',{name:(prepared.name||'导入图片').replace(/\.[^.]+$/,'')});fresh.patchState('statusState',{hasSource:true,hasPattern:false,dirty:true});
  return captureDocumentSession(fresh);
}
function projectSessionNamespaces(store,projectValue){
  const state=store.getState(),out={};
  for(const ns of NS){
    out[ns]={};
    for(const [key,value]of Object.entries(state[ns])){
      if(EXCLUDE[ns]?.includes(key)||(ns==='documentState'&&key==='workspaceDocuments'))continue;
      out[ns][key]=projectValue(value);
    }
  }
  return out;
}
export function captureDocumentSession(store){
  return projectSessionNamespaces(store,copy);
}
function assertDocumentSession(snapshot,storeApi){
  if(!snapshot||NS.some(ns=>!snapshot[ns]||typeof snapshot[ns]!=='object'))throw new Error('作品会话数据不完整');
  const p=snapshot.patternState;
  if(!Number.isInteger(p.width)||!Number.isInteger(p.height)||p.width<0||p.height<0||p.width>5000||p.height>5000||p.width*p.height>25_000_000||!Array.isArray(p.grid)||p.grid.length!==p.height||p.grid.some(row=>!Array.isArray(row)||row.length!==p.width))throw new Error('作品尺寸或网格无效');
  if(!isCompactGrid(p.grid))for(const row of p.grid)for(const color of row)if(color!==null&&(!color||typeof color!=='object'||!color.code||!Array.isArray(color.rgb)||color.rgb.length!==3||color.rgb.some(n=>!Number.isFinite(n)||n<0||n>255)))throw new Error('作品色号数据无效');
  const probe=storeApi.createStore();probe.replaceNamespaces(snapshot);
}
export function validateDocumentSession(snapshot,storeApi){
  assertDocumentSession(snapshot,storeApi);
  return copy(snapshot);
}
function validateSavedWorkspaceExtras(saved,storeApi){
  const extras={},plain=value=>value&&Object.getPrototypeOf(value)===Object.prototype;
  const safeId=id=>typeof id==='string'&&id.length>0&&!['__proto__','constructor','prototype'].includes(id);
  if(Object.hasOwn(saved,'schemes')){
    const s=saved.schemes;
    if(!plain(s)||s.version!==1||!Array.isArray(s.order)||!plain(s.entries)||new Set(s.order).size!==s.order.length||Object.keys(s.entries).length!==s.order.length)throw new Error('本地方案库版本或索引无效');
    const entries={};
    for(const id of s.order){
      const e=s.entries[id];
      if(!safeId(id)||!Object.hasOwn(s.entries,id)||!plain(e)||e.id!==id||typeof e.name!=='string'||!e.name.trim())throw new Error('本地方案标识或名称无效');
      entries[id]={id,name:e.name,snapshot:validateDocumentSession(e.snapshot,storeApi)};
    }
    extras.schemes={version:1,order:[...s.order],entries};
  }
  if(Object.hasOwn(saved,'sharedParameters')){
    extras.sharedParameters=validateWorkspaceParameters(saved.sharedParameters);
  }
  return extras;
}
/** Inactive documents hold snapshots; the active record deliberately holds no second grid. */
export function createDocumentWorkbench({store,storeApi,editor,prepareSwitch=async()=>{},afterActivate=()=>{},captureUi=()=>null,restoreUi=()=>{},idFactory=()=>crypto.randomUUID(),persist=null}){
  let busy=false,serial=Promise.resolve(),saveApproved=false,recoveryCheck=null;const histories=new Map(),localUi=new Map();
  const checkRecovery=()=>recoveryCheck||(recoveryCheck=Promise.resolve(persist?.get('workspace-v1')).then(saved=>{if(!saved){saveApproved=true;return null;}if(saved.version!==1)throw new Error('本地作品库版本不兼容，未覆盖');return {count:saved.order?.length||0};}));
  const registry=()=>store.get('documentState','workspaceDocuments')||{version:1,activeId:null,order:[],entries:{},epoch:0};
  const publish=value=>store.patchState('documentState',{workspaceDocuments:value});
  const enqueue=fn=>{const work=serial.then(async()=>{busy=true;try{return await fn();}finally{busy=false;}});serial=work.catch(()=>{});return work;};
  const newId=()=>{const id=String(idFactory());if(!id||registry().entries[id])throw new Error('作品标识重复');return id;};
  const captureActive=()=>{
    const r=registry();if(!r.activeId)return r;
    const snapshot=captureDocumentSession(store),entry=r.entries[r.activeId];
    histories.set(r.activeId,editor.suspendHistory());localUi.set(r.activeId,captureUi());
    return {...r,entries:{...r.entries,[r.activeId]:{...entry,name:snapshot.documentState.name||entry.name,snapshot}}};
  };
  const activate=async id=>{
    let r=registry();if(id===r.activeId)return;
    const entry=r.entries[id];if(!entry)throw new Error('找不到这个作品');
    const next=validateDocumentSession(entry.snapshot,storeApi);
    await prepareSwitch();r=captureActive();
    const oldId=r.activeId;
    const epoch=r.epoch+1,current=store.getState();
    next.processingState.generationRequestId=(Number(current.processingState.generationRequestId)||0)+1;
    next.paletteState.availableColorsByPalette=current.paletteState.availableColorsByPalette;
    next.documentState={...next.documentState,id,workspaceDocuments:{...r,epoch,activeId:id,entries:{...r.entries,[id]:{...entry,snapshot:null}}}};
    let refreshError;
    try{store.replaceNamespaces(next);}catch(error){if(store.get('documentState','workspaceDocuments')?.activeId!==id)throw error;refreshError=error;}
    try{editor.resumeHistory(histories.get(id)||null);restoreUi(localUi.get(id));await afterActivate({id,oldId,epoch});}catch(error){refreshError=error;}
    if(refreshError)throw new Error(`作品已切换为“${entry.name}”，但界面刷新失败：${refreshError.message}`);
  };
  return {
    isBusy:()=>busy,getState:()=>{const r=registry(),entry=r.entries[r.activeId];return entry?{...r,entries:{...r.entries,[r.activeId]:{...entry,name:store.get('documentState','name')||entry.name,thumbnailUrl:store.get('sourceState','dataUrl')||''}}}:r;},
    getRecoveryInfo:checkRecovery,isSaveApproved:()=>saveApproved,approveNewWorkspace(){saveApproved=true;},
    initialize(){if(registry().activeId)return;const id=newId(),name=store.get('documentState','name')||'未命名作品';publish({...registry(),activeId:id,order:[id],entries:{[id]:{id,name,snapshot:null}}});store.patchState('documentState',{id});},
    activate:id=>enqueue(()=>activate(id)),
    openProject:load=>enqueue(async()=>{
      await prepareSwitch();
      const previous=captureActive(),oldId=previous.activeId;
      const before=previous.entries[oldId]?.snapshot || captureDocumentSession(store),id=newId();
      try{
        const fresh=captureDocumentSession(storeApi.createStore());
        fresh.paletteState=copy(before.paletteState);
        fresh.documentState.workspaceDocuments=previous;
        store.replaceNamespaces(fresh);
        editor.resumeHistory(null);
        await load();
        assertDocumentSession(projectSessionNamespaces(store,value=>value),storeApi);
      }catch(error){
        before.documentState.workspaceDocuments={...previous,entries:{...previous.entries,[oldId]:{...previous.entries[oldId],snapshot:null}}};
        store.replaceNamespaces(before);editor.resumeHistory(histories.get(oldId)||null);restoreUi(localUi.get(oldId));
        await afterActivate({id:oldId,oldId,epoch:previous.epoch});
        throw error;
      }
      const name=store.get('documentState','name')||'导入工程',epoch=previous.epoch+1;
      store.patchState('documentState',{id,workspaceDocuments:{...previous,activeId:id,epoch,order:[...previous.order,id],entries:{...previous.entries,[id]:{id,name,snapshot:null}}}});
      try{await afterActivate({id,oldId,epoch});}catch(error){throw new Error(`工程已打开为“${name}”，但界面刷新失败：${error.message}`);}
      return id;
    }),
    addSnapshot:(snapshot,name)=>enqueue(async()=>{const valid=validateDocumentSession(snapshot,storeApi),r=registry(),id=newId();valid.documentState.id=id;valid.documentState.name=String(name||valid.documentState.name||'未命名作品');publish({...r,order:[...r.order,id],entries:{...r.entries,[id]:{id,name:valid.documentState.name,snapshot:valid}}});return id;}),
    duplicate:id=>enqueue(async()=>{let r=registry();if(!r.entries[id])throw new Error('找不到这个作品');const snapshot=id===r.activeId?captureDocumentSession(store):copy(r.entries[id].snapshot),key=newId(),name=(snapshot.documentState.name||r.entries[id].name)+' 副本';snapshot.documentState.id=key;snapshot.documentState.name=name;publish({...r,order:[...r.order,key],entries:{...r.entries,[key]:{id:key,name,snapshot}}});return key;}),
    rename(id,name){const r=registry(),entry=r.entries[id],text=String(name).trim();if(!entry||!text)throw new Error('作品名称不能为空');const snapshot=entry.snapshot?{...entry.snapshot,documentState:{...entry.snapshot.documentState,name:text}}:null;store.batch(()=>{publish({...r,entries:{...r.entries,[id]:{...entry,name:text,snapshot}}});if(id===r.activeId)store.patchState('documentState',{name:text});});},
    reorder(ids){const r=registry();if(ids.length!==r.order.length||new Set(ids).size!==ids.length||ids.some(id=>!r.entries[id]))throw new Error('文件顺序无效');publish({...r,order:[...ids]});},
    remove:id=>enqueue(async()=>{let r=registry();if(!r.entries[id])return;if(r.order.length===1)throw new Error('请至少保留一个作品');if(id===r.activeId)await activate(r.order.find(key=>key!==id));r=registry();const entries={...r.entries};delete entries[id];histories.delete(id);localUi.delete(id);publish({...r,order:r.order.filter(key=>key!==id),entries});}),
    async save(){
      if(!persist)throw new Error('本地作品保存不可用');
      await checkRecovery();if(!saveApproved)throw new Error('发现上次保存的作品库，请先恢复，或确认另存当前作品库后再覆盖');
      const r=registry(),entries={};
      for(const id of r.order){const snapshot=id===r.activeId?captureDocumentSession(store):r.entries[id].snapshot;entries[id]={...r.entries[id],name:snapshot.documentState.name||r.entries[id].name,snapshot,localUi:id===r.activeId?captureUi():localUi.get(id)||null,history:id===r.activeId?editor.exportHistory():histories.has(id)?editor.exportHistory(histories.get(id)):{version:1,undo:[],redo:[]}};}
      await persist.put(encodeCompactValue({key:'workspace-v1',version:1,...r,entries}));
    },
    restore:()=>enqueue(async()=>{
      const saved=decodeCompactValue(await persist?.get('workspace-v1'));if(!saved)return false;
      if(saved.version!==1||!Array.isArray(saved.order)||new Set(saved.order).size!==saved.order.length||!saved.order.includes(saved.activeId))throw new Error('本地作品库版本或索引无效');
      const extras=validateSavedWorkspaceExtras(saved,storeApi);
      const restoredHistories=new Map();
      for(const id of saved.order){
        if(saved.entries[id]?.id!==id)throw new Error('作品标识无效');
        validateDocumentSession(saved.entries[id].snapshot,storeApi);
        if(saved.entries[id].history)restoredHistories.set(id,editor.importHistory(saved.entries[id].history));
      }
      await prepareSwitch();const active=saved.activeId;histories.clear();localUi.clear();
      for(const [id,value]of restoredHistories)histories.set(id,value);
      for(const id of saved.order)if(saved.entries[id].localUi)localUi.set(id,copy(saved.entries[id].localUi));
      publish({version:1,activeId:null,epoch:registry().epoch+1,order:saved.order,entries:saved.entries,...extras});await activate(active);saveApproved=true;return true;
    }),
  };
}
