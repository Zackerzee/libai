export function mountCelShadingPanel({host,bridge,getSelection}){
  const panel=document.createElement('details');
  panel.className='ws-step-card';
  panel.id='ws-cel-shading';
  panel.innerHTML='<summary>分层上色</summary><label class="ws-field">明暗层次<select data-cel-levels><option value="3">3 层</option><option value="4">4 层</option><option value="5">5 层</option></select></label><label class="ws-field">范围<select data-cel-scope><option value="selection">当前选区</option><option value="all">整幅作品</option></select></label><label class="ws-switch-row"><input type="checkbox" data-cel-protect checked>保护深色轮廓与亮色高光</label><button type="button" data-cel-add>添加分层效果</button><p role="status"></p>';
  host.append(panel);
  panel.querySelector('[data-cel-add]').addEventListener('click',()=>{
    const status=panel.querySelector('[role=status]');
    try{
      const selection=panel.querySelector('[data-cel-scope]').value==='selection'?getSelection():null;
      if(panel.querySelector('[data-cel-scope]').value==='selection'&&!selection)throw new Error('请先选择需要处理的区域');
      if(!bridge.getResult().grid?.length)throw new Error('请先打开作品');
      const data=bridge.getCreativeWorkspace();
      const used=bridge.getResult().colors||[];
      const color=used[0]||bridge.getPaletteColors()[0];
      if(!color)throw new Error('作品没有可用颜色');
      bridge.setCreativeWorkspace({...data,effects:[...data.effects,{
        id:crypto.randomUUID(),name:'分层上色 '+(data.effects.length+1),type:'cel',
        paletteId:color.paletteId||color.code,selection:selection?structuredClone(selection):null,
        levels:Number(panel.querySelector('[data-cel-levels]').value),
        protectDetails:panel.querySelector('[data-cel-protect]').checked,
        enabled:true,
      }]});
      status.textContent='已添加，可在路径与效果中开关对照';
    }catch(error){status.textContent=error.message;}
  });
  return {panel};
}
