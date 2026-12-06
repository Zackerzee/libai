export function mountCreativeObjectsPanel({host,bridge,onEditPath,onApply,onChange}) {
  const panel=document.createElement('section');
  panel.className='ws-step-card';
  panel.id='ws-creative-objects';
  panel.innerHTML='<h2>路径与效果</h2><div class="ws-step-content" data-creative-list></div>';
  host.append(panel);
  let previous;
  const read=()=>bridge.getCreativeWorkspace();
  function update(collection,id,patch) {
    const data=read();
    bridge.setCreativeWorkspace({...data,[collection]:data[collection].map(item=>item.id===id?{...item,...patch}:item)});
    onChange();
  }
  function render() {
    const data=read(),signature=JSON.stringify(data);
    if(signature===previous)return;
    previous=signature;
    const list=panel.querySelector('[data-creative-list]');
    list.replaceChildren();
    for(const collection of ['paths','effects'])for(const item of data[collection]){
      const row=document.createElement('div');
      row.className='ws-selection-actions';
      const toggle=document.createElement('input');toggle.type='checkbox';
      const field=collection==='paths'?'visible':'enabled';
      toggle.checked=item[field]!==false;
      toggle.setAttribute('aria-label',item.name);
      toggle.onchange=()=>update(collection,item.id,{[field]:toggle.checked});
      const name=document.createElement('input');name.value=item.name;name.setAttribute('aria-label','对象名称');name.onchange=()=>update(collection,item.id,{name:name.value});
      row.append(toggle,name);
      if(collection==='effects'){
        if(item.type!=='cel'){
        const palette=document.createElement('input');
        palette.value=item.paletteId;palette.setAttribute('aria-label','效果色号');
        palette.onchange=()=>update(collection,item.id,{paletteId:palette.value});
        row.append(palette);
        }else{
          const levels=document.createElement("select");levels.setAttribute("aria-label","明暗层次");
          for(const value of [3,4,5])levels.add(new Option(value+" 层",value));
          levels.value=item.levels||3;levels.onchange=()=>update(collection,item.id,{levels:Number(levels.value)});row.append(levels);
        }
        if(item.type==='outline'){
          const width=document.createElement('input');width.type='number';width.min='1';width.max='16';width.value=item.width||1;width.setAttribute('aria-label','描边宽度');
          width.onchange=()=>update(collection,item.id,{width:Number(width.value)||1});row.append(width);
          const position=document.createElement('select');
          for(const [value,label]of [['outside','外侧'],['inside','内侧'],['center','居中']])position.add(new Option(label,value));
          position.value=item.position||'outside';position.onchange=()=>update(collection,item.id,{position:position.value});row.append(position);
        }
      }
      for(const [label,offset]of [['上移',-1],['下移',1]]){
        const button=document.createElement('button');button.type='button';button.textContent=label;
        const index=data[collection].findIndex(x=>x.id===item.id);
        button.disabled=index+offset<0||index+offset>=data[collection].length;
        button.onclick=()=>{const current=read(),items=[...current[collection]];[items[index],items[index+offset]]=[items[index+offset],items[index]];bridge.setCreativeWorkspace({...current,[collection]:items});onChange();};
        row.append(button);
      }
      if(collection==='paths'){
        const edit=document.createElement('button');edit.type='button';edit.textContent='编辑';
        edit.onclick=()=>onEditPath(item);
        row.append(edit);
      }
      const apply=document.createElement('button');apply.type='button';apply.textContent='合并';apply.title='合并此项及之前的路径、效果与印章，保持当前画面';
      apply.onclick=()=>onApply(collection,item);
      const remove=document.createElement('button');remove.type='button';remove.textContent='删除';
      remove.onclick=()=>{const current=read();bridge.setCreativeWorkspace({...current,[collection]:current[collection].filter(x=>x.id!==item.id)});onChange();};
      row.append(apply,remove);list.append(row);
    }
    panel.hidden=!data.paths.length&&!data.effects.length;
  }
  const unsubscribe=window.libmsStore.subscribe('documentState',render);
  render();
  return {render,destroy(){unsubscribe();panel.remove();}};
}
