/** UI adapter only: document pixels and parameter validation belong to the services. */
export function mountWorkspaceSchemesPanel({host,schemes,workbench,subscribe,notify=()=>{},confirm=message=>globalThis.confirm(message),prompt=(message,value)=>globalThis.prompt(message,value),onParametersApplied=()=>{},onCompare,onGenerateCurrent}) {
  const doc=host.ownerDocument,selected=new Set();
  let clipboard=null,busy=false,disposed=false;
  const node=(tag,text)=>{const element=doc.createElement(tag);if(text!==undefined)element.textContent=text;return element;};
  const run=async action=>{
    if(busy||disposed)return;
    busy=true;render();
    try{await action();}catch(error){notify(error?.message||'操作失败，请重试');}
    finally{busy=false;if(!disposed)render();}
  };
  function button(parent,text,action,disabled=false){const b=node('button',text);b.type='button';b.disabled=busy||disabled;b.addEventListener('click',()=>run(action));parent.append(b);return b;}
  const apply=async action=>{await action();await onParametersApplied();notify('参数已更新，当前图纸不变，请预览确认');};
  const askName=async (message,value='')=>{const name=await prompt(message,value);return name===null?null:String(name).trim();};
  function render(){
    if(disposed)return;
    const state=workbench.getState(),ids=state.order.filter(id=>state.entries[id]);
    for(const id of selected)if(!ids.includes(id))selected.delete(id);
    host.replaceChildren();
    const card=node('section');card.className='ws-step-card';card.setAttribute('aria-label','方案与共享参数');
    card.append(node('h3','方案与共享参数'),node('p','参数更新后需预览确认，当前图纸不变。方案创建为新作品，不覆盖当前作品。'));
    const actions=node('div');actions.className='ws-source-buttons';card.append(actions);
    button(actions,'保存当前方案',async()=>{const name=await askName('方案名称');if(name){schemes.create(workbench.getState().activeId,name);notify('方案已创建，等待作品库保存');}},!state.activeId);
    button(actions,'复制当前参数',()=>{clipboard=schemes.copyParameters(workbench.getState().activeId);notify('参数已复制（仅本次会话）');},!state.activeId);
    button(actions,'粘贴到当前作品',async()=>{if(await confirm('将复制的参数应用到当前作品？当前图纸不变。'))await apply(()=>schemes.pasteParameters(workbench.getState().activeId,clipboard));},!clipboard||!state.activeId);
    if(onGenerateCurrent&&state.entries[state.activeId]?.needsGeneration)button(actions,'确认生成当前作品',async()=>{
      const requestedId=workbench.getState().activeId;
      if(await confirm('将按当前参数重新生成当前作品，并覆盖当前图纸。确认继续？')){
        if(workbench.getState().activeId!==requestedId)throw new Error('当前作品已切换，请重新确认生成');
        await onGenerateCurrent();
      }
    });
    const saved=schemes.list();
    if(!saved.length)card.append(node('p','暂无保存的方案'));
    for(const item of saved){
      const row=node('div');row.className='ws-source-buttons';row.append(node('strong',item.name));card.append(row);
      button(row,'从方案创建作品',async()=>{await schemes.restore(item.id,{activate:true});notify('已从方案创建新作品');});
      button(row,'复制',async()=>{const name=await askName('副本名称',item.name+' 副本');if(name)schemes.copy(item.id,name);});
      button(row,'重命名',async()=>{const name=await askName('方案名称',item.name);if(name)schemes.rename(item.id,name);});
      button(row,'删除',async()=>{if(await confirm(`删除方案“${item.name}”？已创建的作品不受影响。`))schemes.remove(item.id);});
    }
    card.append(node('h4','参数应用范围'));
    for(const id of ids){
      const entry=state.entries[id],row=node('div');row.className='ws-source-buttons';
      const label=node('label'),check=node('input');check.type='checkbox';check.checked=selected.has(id);check.disabled=busy;
      check.setAttribute('aria-label',`选择作品：${entry.name}`);
      check.addEventListener('change',()=>{check.checked?selected.add(id):selected.delete(id);render();});
      label.append(check,node('span',entry.name+(id===state.activeId?'（当前）':'')));row.append(label);
      const mode=node('select');mode.setAttribute('aria-label',`${entry.name}的参数模式`);mode.disabled=busy;
      for(const [value,text] of [['independent','独立参数'],['shared','共享参数']]){const option=node('option',text);option.value=value;mode.append(option);}
      mode.value=entry.parameterMode||'independent';
      mode.addEventListener('change',()=>run(()=>schemes.setParameterMode(id,mode.value)));row.append(mode);card.append(row);
    }
    const batch=node('div');batch.className='ws-source-buttons';card.append(batch);
    button(batch,'应用到所选作品',async()=>{const targets=[...selected];if(await confirm(`将复制的参数应用到 ${targets.length} 个所选作品？当前图纸不变。`))await apply(()=>schemes.applyParameters(targets,clipboard));},!clipboard||!selected.size);
    button(batch,'应用到全部作品',async()=>{if(await confirm(`将复制的参数应用到全部 ${workbench.getState().order.length} 个作品？当前图纸不变。`))await apply(()=>schemes.applyParametersToAll(clipboard));},!clipboard||!ids.length);
    button(batch,'当前参数设为共享',async()=>{if(await confirm('将当前作品参数设为共享参数？此操作不会自动应用到其他作品。')){schemes.setSharedParameters(schemes.copyParameters(workbench.getState().activeId));notify('共享参数已保存，尚未应用');}},!state.activeId);
    button(batch,'应用共享参数',async()=>{if(await confirm('将共享参数应用到标记为“共享参数”的作品？当前图纸不变。'))await apply(()=>schemes.applySharedParameters());},!ids.some(id=>state.entries[id].parameterMode==='shared')||!Object.keys(schemes.getSharedParameters()).length);
    if(onCompare)button(batch,'比较所选作品',()=>onCompare([...selected]),selected.size<2);
    host.append(card);
  }
  const unsubscribe=subscribe?.(()=>render());render();
  return {render,destroy(){disposed=true;unsubscribe?.();host.replaceChildren();selected.clear();clipboard=null;}};
}
