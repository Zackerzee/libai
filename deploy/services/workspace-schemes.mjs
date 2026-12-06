import {captureDocumentSession,validateDocumentSession} from './workspace-document-session.mjs?v=20261111-large-grid-1';
import {validateWorkspaceParameters} from './workspace-parameters.mjs';
export {WORKSPACE_PARAMETER_KEYS} from './workspace-parameters.mjs';
const nested=new Set(['smartColorTolerance','colorTuning','pindouOptions']);
const forbidden=new Set(['__proto__','constructor','prototype']);
function clone(value){
  if(value===null||['string','boolean'].includes(typeof value))return value;
  if(typeof value==='number'&&Number.isFinite(value))return value;
  if(Array.isArray(value))return value.map(clone);
  if(value instanceof Set)return new Set([...value].map(clone));
  if(value instanceof Map)return new Map([...value].map(([key,item])=>[clone(key),clone(item)]));
  if(value&&Object.getPrototypeOf(value)===Object.prototype){const out={};for(const key of Object.keys(value).sort()){if(forbidden.has(key))throw new Error('参数字段无效');out[key]=clone(value[key]);}return out;}
  throw new Error('方案不能保存运行时对象');
}
const parameters=(input,strict)=>validateWorkspaceParameters(input,{strict});
/** Read-only saved snapshots; edits always target document processing parameters, never pixels. */
export function createWorkspaceSchemes({store,workbench,storeApi=globalThis.libmsStoreApi,idFactory=()=>crypto.randomUUID(),beforeParametersChange=()=>{}}){
  let serial=Promise.resolve();
  const registry=()=>store.get('documentState','workspaceDocuments');
  const requireRegistry=()=>{const r=registry();if(!r?.entries)throw new Error('请先初始化作品库');return r;};
  const publish=r=>store.patchState('documentState',{workspaceDocuments:r});
  const saved=r=>r.schemes||{version:1,order:[],entries:{}};
  const entry=(r,id)=>{if(typeof id!=='string'||!Object.hasOwn(r.entries,id))throw new Error('作品标识无效');return r.entries[id];};
  const scheme=(r,id)=>{const s=saved(r);if(typeof id!=='string'||!Object.hasOwn(s.entries,id))throw new Error('方案标识无效');return s.entries[id];};
  const name=value=>{const text=String(value||'').trim();if(!text)throw new Error('方案名称不能为空');return text;};
  const snapshot=(r,id)=>{const e=entry(r,id);return id===r.activeId?captureDocumentSession(store):clone(e.snapshot);};
  const add=(value,label)=>{const r=requireRegistry(),s=saved(r),id=String(idFactory());if(!id||forbidden.has(id)||Object.hasOwn(s.entries,id))throw new Error('方案标识重复或无效');const record={id,name:name(label),snapshot:clone(value)};publish({...r,schemes:{...s,order:[...s.order,id],entries:{...s.entries,[id]:record}}});return id;};
  const enqueue=fn=>{const pending=serial.then(fn);serial=pending.catch(()=>{});return pending;};
  const mergeParameters=(current,patch)=>Object.fromEntries(Object.entries(patch).map(([key,value])=>[key,nested.has(key)&&value!==null?{...current[key],...clone(value)}:clone(value)]));
  const apply=(ids,input)=>enqueue(async()=>{
    const patch=parameters(input,true),initial=requireRegistry();
    if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw new Error('请选择有效作品');
    for(const id of ids)entry(initial,id);
    if(!Object.keys(patch).length)return initial.epoch;
    await beforeParametersChange({ids:[...ids],active:ids.includes(initial.activeId)});
    const r=requireRegistry();if(r!==initial)throw new Error('作品已切换，请重试参数应用');
    const entries={...r.entries};
    const pendingStatus={dirty:true,notice:'参数已更新，请确认重新生成；当前图纸尚未改变'};
    for(const id of ids){const e=entry(r,id);entries[id]={...e,needsGeneration:true,...(id===r.activeId?{}:{snapshot:{...e.snapshot,statusState:{...e.snapshot.statusState,...pendingStatus},processingState:{...e.snapshot.processingState,...mergeParameters(e.snapshot.processingState,patch)}}})};}
    const active=ids.includes(r.activeId),epoch=(Number(r.epoch)||0)+(active?1:0);
    store.batch(()=>{if(active){const p=store.get('processingState');store.patchState('processingState',{...mergeParameters(p,patch),generationRequestId:(Number(p.generationRequestId)||0)+1});store.patchState('statusState',pendingStatus);}publish({...r,epoch,entries});});
    return epoch;
  });
  return {
    list(){const r=requireRegistry(),s=saved(r);return s.order.map(id=>({id,name:s.entries[id].name}));},
    get(id){return clone(scheme(requireRegistry(),id));},
    create(documentId,label){const r=requireRegistry();return add(snapshot(r,documentId),label);},
    createFromSnapshot(value,label){return add(validateDocumentSession(value,storeApi),label);},
    copy(id,label){const s=scheme(requireRegistry(),id);return add(s.snapshot,label||s.name+' 副本');},
    rename(id,label){const r=requireRegistry(),s=saved(r),e=scheme(r,id);publish({...r,schemes:{...s,entries:{...s.entries,[id]:{...e,name:name(label)}}}});},
    remove(id){const r=requireRegistry(),s=saved(r);scheme(r,id);const entries={...s.entries};delete entries[id];publish({...r,schemes:{...s,order:s.order.filter(key=>key!==id),entries}});},
    async restore(id,{activate=false}={}){const s=clone(scheme(requireRegistry(),id));const documentId=await workbench.addSnapshot(s.snapshot,s.name);if(activate)await workbench.activate(documentId);return documentId;},
    copyParameters(id){const r=requireRegistry(),e=entry(r,id);return parameters(id===r.activeId?store.get('processingState'):e.snapshot.processingState,false);},
    pasteParameters:(id,input)=>apply([id],input),
    applyParameters:apply,
    applyParametersToAll(input){return apply([...requireRegistry().order],input);},
    setParameterMode(id,mode){if(!['independent','shared'].includes(mode))throw new Error('参数模式无效');const r=requireRegistry(),e=entry(r,id);publish({...r,entries:{...r.entries,[id]:{...e,parameterMode:mode}}});},
    setSharedParameters(input){const value=parameters(input,true),r=requireRegistry();publish({...r,sharedParameters:value});},
    getSharedParameters(){return clone(requireRegistry().sharedParameters||{});},
    applySharedParameters(){const r=requireRegistry(),ids=r.order.filter(id=>r.entries[id].parameterMode==='shared');return ids.length?apply(ids,r.sharedParameters||{}):Promise.resolve(r.epoch);},
  };
}
