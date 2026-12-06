import {isCompactGrid} from './compact-grid.mjs';
import {cloneCompactValue,decodeCompactValue} from './compact-value-codec.mjs';
import {createEditorCommand} from './editor-command.js?v=20261111-large-grid-1';
const copy=cloneCompactValue;
const dimension=n=>Number.isInteger(n)&&n>0&&n<=5000;
const color=c=>c===null||Boolean(c&&typeof c==='object'&&typeof c.code==='string'&&Array.isArray(c.rgb)&&c.rgb.length===3&&c.rgb.every(n=>Number.isFinite(n)&&n>=0&&n<=255));
function snapshot(s,allowEmpty=false){if(allowEmpty&&s?.width===0&&s?.height===0&&Array.isArray(s.grid)&&s.grid.length===0)return;if(!s||!dimension(s.width)||!dimension(s.height)||!Array.isArray(s.grid)||s.grid.length!==s.height||s.grid.some(row=>!Array.isArray(row)||row.length!==s.width||(!isCompactGrid(s.grid)&&row.some(c=>!color(c)))))throw Error('撤销快照无效');}
export function restoreHistoryCommand(bridge,record,depth=0){
  if(depth>4||record?.version!==1||!record.metadata||!record.data)throw Error('撤销记录格式不兼容');
  const m=record.metadata,d=decodeCompactValue(record.data);let apply;
  if(d.kind==='cells'){
    if(!dimension(d.width)||!dimension(d.height)||!Array.isArray(d.changes)||d.changes.length>1000000||d.changes.some(c=>!Number.isInteger(c.x)||!Number.isInteger(c.y)||c.x<0||c.y<0||c.x>=d.width||c.y>=d.height||!color(c.before)||!color(c.after)))throw Error('撤销豆格记录无效');
    apply=side=>Boolean(bridge.applyCellChanges(d.changes.map(c=>({x:c.x,y:c.y,after:copy(c[side])}))));
  }else if(d.kind==='structure'||d.kind==='template'){
    const imported=d.kind==='structure'&&m.type==='IMPORT_PATTERN';
    snapshot(d.before,imported);snapshot(d.after,imported);
    for(const side of ['before','after']){const s=d[side],mask=s.templateLockedMask;if(mask!=null&&(!Array.isArray(mask)||mask.length!==s.height||mask.some(row=>!Array.isArray(row)||row.length!==s.width||row.some(value=>typeof value!=='boolean'))))throw Error('撤销锁定范围无效');}
    apply=side=>Boolean(d.kind==='template'?bridge.applyTemplateSnapshot(copy(d[side])):m.type==='RESTORE_VERSION'?bridge.applyWorkspaceVersionState?.(copy(d[side])):bridge.replaceGridStructure({...copy(d[side]),...(imported?{allowEmpty:d[side].width===0&&d[side].height===0,clearGenerationAlternates:true}:{})}));
  }else if(d.kind==='objects'){
    if(!['textLayers','qrLayers'].includes(d.field)||!Array.isArray(d.before)||!Array.isArray(d.after))throw Error('撤销图层记录无效');
    apply=side=>Boolean(bridge.applyWorkspaceObjectState?.({field:d.field,layers:copy(d[side]),activeId:d[side+'Active']||null}));
  }else if(d.kind==='composite'){
    if(!Array.isArray(d.commands)||!d.commands.length||d.commands.length>10)throw Error('复合撤销记录无效');
    const commands=d.commands.map(c=>restoreHistoryCommand(bridge,c,depth+1));
    apply=side=>{const ordered=side==='before'?[...commands].reverse():commands;for(const c of ordered)if(!(side==='before'?c.undo():c.execute()))return false;return true;};
  }else throw Error('不支持的撤销记录类型');
  return createEditorCommand({...m,historyData:d,execute:()=>apply('after'),undo:()=>apply('before')});
}
