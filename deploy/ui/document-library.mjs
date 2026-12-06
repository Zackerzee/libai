/** File controls are a view of the document workbench, never another grid owner. */
export function mountDocumentLibrary({host,workbench,importImages,subscribe,notify=()=>{},confirm=message=>globalThis.confirm(message),prompt=(message,value)=>globalThis.prompt(message,value)}) {
  const doc=host.ownerDocument, panel=doc.createElement('section');
  panel.className='ws-step-card ws-document-library';panel.tabIndex=0;
  panel.innerHTML='<h2>我的作品</h2><div class="ws-step-content"><input type="search" aria-label="搜索作品" placeholder="搜索作品"><div class="ws-source-buttons"><button type="button" data-action="import">添加图片</button><button type="button" data-action="save">保存作品库</button><button type="button" data-action="restore">恢复作品库</button></div><input type="file" accept="image/*" multiple hidden><p class="ws-note">支持多选、拖放图片；聚焦此处可粘贴图片。作品库仅保存在本机浏览器，请同时保存工程备份。</p><div role="list" aria-label="作品列表"></div><p role="status" aria-live="polite"></p></div>';
  host.prepend(panel);
  const search=panel.querySelector('[type="search"]'),input=panel.querySelector('[type="file"]'),list=panel.querySelector('[role="list"]'),status=panel.querySelector('[role="status"]');
  let running=false;
  const button=(label,action,id)=>{const node=doc.createElement('button');node.type='button';node.textContent=label;node.dataset.action=action;if(id)node.dataset.id=id;return node;};
  function render(){
    const state=workbench.getState(),query=search.value.trim().toLocaleLowerCase();list.replaceChildren();
    for(const id of state.order){const entry=state.entries[id];if(!entry||!entry.name.toLocaleLowerCase().includes(query))continue;
      const row=doc.createElement('div');row.setAttribute('role','listitem');row.style.cssText='display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;align-items:center';
      const thumbnail=entry.thumbnailUrl||entry.snapshot?.sourceState?.dataUrl;
      if(thumbnail){const image=doc.createElement('img');image.src=thumbnail;image.alt='';image.loading='lazy';image.style.cssText='width:40px;height:40px;object-fit:contain;border-radius:4px';row.append(image);}
      const select=button(entry.name,'activate',id);select.style.cssText='flex:1 1 100%;text-align:left;overflow-wrap:anywhere';select.setAttribute('aria-current',id===state.activeId?'true':'false');if(id===state.activeId)select.classList.add('is-active');row.append(select);
      for(const [label,action]of [['重命名','rename'],['复制','duplicate'],['↑','up'],['↓','down'],['删除','remove']]){const item=button(label,action,id);if(action==='up'||action==='down')item.setAttribute('aria-label',action==='up'?'上移作品':'下移作品');row.append(item);}list.append(row);
    }
    for(const node of panel.querySelectorAll('button,input'))node.disabled=running;
    if(!list.children.length){const empty=doc.createElement('p');empty.textContent='没有匹配的作品';list.append(empty);}
  }
  async function run(operation){if(running)return;running=true;status.textContent='正在处理…';render();try{const message=await operation();status.textContent=message||'已完成';}catch(error){status.textContent=error.message||'操作失败';notify(status.textContent);}finally{running=false;render();}}
  async function importFiles(files){const images=Array.from(files||[]).filter(file=>file.type.startsWith('image/'));if(!images.length){status.textContent='请选择图片文件';return;}await run(async()=>{const result=await importImages(images);return result||`已添加 ${images.length} 张图片`;});}
  search.addEventListener('input',render);
  input.addEventListener('change',()=>{const files=Array.from(input.files);input.value='';void importFiles(files);});
  panel.addEventListener('click',event=>{const node=event.target.closest('button[data-action]');if(!node||!panel.contains(node)||running)return;const {action,id}=node.dataset;
    if(action==='import'){input.click();return;}
    void run(async()=>{
      if(action==='activate')await workbench.activate(id);
      if(action==='save'){
        const existing=await workbench.getRecoveryInfo();
        if(existing&&!workbench.isSaveApproved()){
          if(!await confirm(`本机已有 ${existing.count} 个作品的上次存档。保存当前作品库将替换它，建议先恢复。确定替换吗？`))return '已取消覆盖';
          workbench.approveNewWorkspace();
        }
        await workbench.save();return '作品库已保存到本机浏览器';
      }
      if(action==='restore'){if(!await confirm('恢复本机保存的作品库将替换当前打开的作品库。请先保存需要保留的工程，是否继续？'))return '已取消恢复';return await workbench.restore()?'作品库已恢复':'本机尚未保存作品库';}
      if(action==='rename'){const name=prompt('作品名称',workbench.getState().entries[id].name);if(name===null)return '已取消重命名';workbench.rename(id,name);}
      if(action==='duplicate')await workbench.duplicate(id);
      if(action==='remove'){if(!await confirm(`确定从作品库删除「${workbench.getState().entries[id].name}」？此操作不可撤销。`))return '已取消删除';await workbench.remove(id);}
      if(action==='up'||action==='down'){const order=[...workbench.getState().order],from=order.indexOf(id),to=from+(action==='up'?-1:1);if(from>=0&&to>=0&&to<order.length){[order[from],order[to]]=[order[to],order[from]];workbench.reorder(order);}}
      return '已完成';
    });
  });
  panel.addEventListener('dragover',event=>{event.preventDefault();event.stopPropagation();});
  panel.addEventListener('drop',event=>{event.preventDefault();event.stopPropagation();void importFiles(event.dataTransfer.files);});
  panel.addEventListener('paste',event=>{const files=Array.from(event.clipboardData?.files||[]);if(!files.length)return;event.preventDefault();event.stopPropagation();void importFiles(files);});
  const unsubscribe=subscribe(render);render();
  return {panel,render,destroy(){unsubscribe?.();panel.remove();}};
}
