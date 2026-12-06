// Presentation only: all actions forward to the existing source controls.
export function mountSourcePreprocessToolbar({host, root, document, icon, activate, hasSource, getRatio, subscribe, artworkAPI,hasArtwork=()=>false,activateArtwork=()=>{},notify=()=>{}}) {
  let target=artworkAPI&&hasArtwork()?'artwork':'source';
  const available=()=>target==='artwork'?Boolean(artworkAPI.available()):hasSource();
  const invoke=fn=>{try{if(target==='artwork')activateArtwork();fn();sync();}catch(error){notify(error?.message||'调整失败，请重试');}};
  const group=document.createElement('div');group.className='ws-source-toolbar ws-generation-shortcut-group';
  group.setAttribute('role','group');group.setAttribute('aria-label','原图裁剪与方向');
  const bindings=[];
  if(artworkAPI){const toggle=document.createElement('button');toggle.type='button';toggle.textContent=target==='artwork'?'作品':'原';toggle.title='切换调整对象：作品／原图';toggle.setAttribute('aria-label',toggle.title);toggle.addEventListener('click',()=>{target=target==='artwork'?'source':'artwork';toggle.textContent=target==='artwork'?'作品':'原';if(target==='artwork')activateArtwork();ratios.open=false;sync();});group.append(toggle);}
  const ratio=root.querySelector('#ws-source-ratio');
  const ratios=document.createElement('details');ratios.className='ws-source-ratio-menu';
  const summary=document.createElement('summary');summary.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v14h14M3 7h14v14" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';summary.title='裁剪比例';summary.setAttribute('aria-label','裁剪比例');
  const menu=document.createElement('div');menu.className='ws-source-ratio-options';menu.setAttribute('role','group');menu.setAttribute('aria-label','裁剪比例');
  const ratiosButtons=[];
  for(const option of [...ratio.options]){
    const button=document.createElement('button');button.type='button';button.title=option.value==='free'?'自由裁剪':`${option.value} 裁剪`;button.setAttribute('aria-label',button.title);
    const [w,h]=option.value==='free'?[14,11]:option.value.split(':').map(Number);
    const width=16*w/Math.max(w,h),height=16*h/Math.max(w,h);
    button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="${(24-width)/2}" y="${(24-height)/2}" width="${width}" height="${height}" fill="none" stroke="currentColor" stroke-width="1.5"${option.value==='free'?' stroke-dasharray="3 2"':''}/></svg>`;
    button.addEventListener('click',()=>{if(!available())return;invoke(()=>{if(target==='artwork')artworkAPI.crop(option.value);else{activate();ratio.value=option.value;ratio.dispatchEvent(new Event('change',{bubbles:true}));}});ratios.open=false;sync();});
    menu.append(button);ratiosButtons.push([button,option.value]);
  }
  ratios.addEventListener('toggle',()=>{
    if(ratios.open&&!available())ratios.open=false;
    if(ratios.open&&summary.getBoundingClientRect){
      const box=summary.getBoundingClientRect(),view=document.defaultView;
      menu.style.left=`${Math.max(8,Math.min(box.left,(view?.innerWidth||1024)-218))}px`;
      menu.style.top=`${box.bottom+4}px`;
    }
  });
  ratios.append(summary,menu);group.append(ratios);
  for(const [selector,label,name,opensSource] of [
    ['[data-ws-source-rotate="-90"]','原图左转90°','rotateL',true],
    ['[data-ws-source-rotate="90"]','原图右转90°','rotateR',true],
    ['[data-ws-source-flip="flipX"]','原图水平翻转','flipH',true],
    ['[data-ws-source-flip="flipY"]','原图垂直翻转','flipV',true],
    ['#ws-source-full','恢复完整图片','expand',true],
    ['#ws-source-cancel','取消预处理','close',false],
    ['#ws-source-finish','完成预处理并生成','checkC',false],
  ]){
    const original=root.querySelector(selector);if(!original)continue;
    const button=document.createElement('button');button.type='button';button.title=label;button.setAttribute('aria-label',label);button.innerHTML=icon(name);
    button.addEventListener('click',()=>{if(!available()||(target==='source'&&original.disabled))return;invoke(()=>{if(target==='source'){if(opensSource)activate();original.click();return;}const actions={rotateL:()=>artworkAPI.rotate(-1),rotateR:()=>artworkAPI.rotate(1),flipH:()=>artworkAPI.flip('horizontal'),flipV:()=>artworkAPI.flip('vertical'),expand:()=>artworkAPI.restore(),close:()=>artworkAPI.cancel(),checkC:()=>artworkAPI.finish()};actions[name]();});});
    bindings.push([button,original,label,name]);group.append(button);
  }
  const sync=()=>{
    const enabled=available();summary.setAttribute('aria-disabled',String(!enabled));if(!enabled)ratios.open=false;
    group.setAttribute('aria-label',target==='artwork'?'作品裁剪与方向':'原图裁剪与方向');
    for(const [button,value] of ratiosButtons){button.disabled=!enabled;button.setAttribute('aria-pressed',String(((target==='artwork'?artworkAPI.ratio?.():getRatio())||'free')===value));button.title=`${target==='artwork'?'作品':'原图'}${value==='free'?'自由':value}裁剪`;button.setAttribute('aria-label',button.title);}
    for(const [button,original,label,name] of bindings){button.disabled=!enabled||(target==='source'&&original.disabled)||(target==='artwork'&&['expand','close'].includes(name)&&artworkAPI.canRestore&&!artworkAPI.canRestore());button.title=target==='source'?label:({expand:'恢复完整作品',close:'取消作品调整',checkC:'完成作品调整'}[name]||label.replace('原图','作品'));button.setAttribute('aria-label',button.title);}
  };
  const closeMenu=()=>{ratios.open=false;};
  const view=document.defaultView;
  view?.addEventListener('resize',closeMenu);
  view?.addEventListener('scroll',closeMenu,true);
  ratios.addEventListener('keydown',event=>{if(event.key==='Escape'){closeMenu();summary.focus?.();}});
  host.append(group);const unsubscribe=subscribe(sync);sync();
  return {sync,close:closeMenu,setArtworkTarget(){if(!artworkAPI)return;target='artwork';group.children[0].textContent='作品';closeMenu();sync();},destroy(){unsubscribe?.();view?.removeEventListener('resize',closeMenu);view?.removeEventListener('scroll',closeMenu,true);group.remove();}};
}
