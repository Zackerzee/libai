/** Disposable viewing state only. Never writes artwork, reference settings or history. */
export function createSplitComparisonController({host,button,getBox,canShow,onChange,document:doc=host.ownerDocument,window:win=globalThis.window,ResizeObserver:Observer=globalThis.ResizeObserver}){
  let enabled=false,fraction=.5,pointerId=null,grabOffset=0,disposed=false;
  const overlay=doc.createElement('div'),handle=doc.createElement('button');
  overlay.className='ws-split-comparison';overlay.hidden=true;
  Object.assign(overlay.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'12',overflow:'hidden'});
  const line=doc.createElement('div');
  Object.assign(line.style,{position:'absolute',width:'0.5px',background:'var(--ui-divider-light)',outline:'0.5px solid var(--ui-divider-dark)',boxShadow:'none',pointerEvents:'none'});
  handle.type='button';handle.textContent='↔';handle.title='拖动比较原图与图纸；方向键微调，Esc 退出';
  handle.setAttribute('role','slider');handle.setAttribute('aria-label','原图与图纸分割位置');handle.setAttribute('aria-valuemin','0');handle.setAttribute('aria-valuemax','100');handle.setAttribute('aria-orientation','horizontal');
  Object.assign(handle.style,{position:'absolute',width:'44px',height:'44px',padding:'0',borderRadius:'0',border:'0.5px solid var(--ds-color-border)',color:'var(--ds-color-text)',background:'var(--ds-color-surface)',pointerEvents:'auto',touchAction:'none',cursor:'ew-resize',transform:'translate(-50%, -50%)',fontSize:'14px'});
  overlay.append(line,handle);host.append(overlay);
  const clamp=value=>Math.max(0,Math.min(1,value));
  const box=()=>{const b=getBox();return b&&[b.x,b.y,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0?b:null;};
  const effective=()=>!disposed&&enabled&&canShow()&&Boolean(box());
  const stop=()=>{const id=pointerId;pointerId=null;if(id!==null&&handle.hasPointerCapture?.(id))handle.releasePointerCapture(id);};
  const refresh=()=>{
    if(disposed)return;
    const active=effective(),b=active?box():null;
    overlay.hidden=!active;button.disabled=!canShow();button.setAttribute('aria-pressed',String(active));
    handle.setAttribute('aria-valuenow',String(Math.round(fraction*100)));handle.setAttribute('aria-valuetext',`原图 ${Math.round(fraction*100)}%，其余为图纸`);
    if(!b){stop();return;}
    const x=b.x+b.width*fraction,top=Math.max(0,b.y),bottom=Math.min(host.clientHeight,b.y+b.height);
    line.style.left=`${x}px`;line.style.top=`${top}px`;line.style.height=`${Math.max(0,bottom-top)}px`;
    const inset=Math.min(22,host.clientWidth/2);
    handle.style.left=`${Math.max(inset,Math.min(host.clientWidth-inset,x))}px`;handle.style.top=`${(top+bottom)/2}px`;
    handle.hidden=bottom<=top||x<0||x>host.clientWidth;
  };
  const set=value=>{fraction=clamp(value);refresh();onChange();};
  const close=()=>{enabled=false;stop();refresh();onChange();};
  const toggle=()=>{
    if(disposed||!canShow())return;
    if(enabled){close();return;}
    enabled=true;const b=box();if(b&&(b.x+b.width*fraction<22||b.x+b.width*fraction>host.clientWidth-22))fraction=clamp((host.clientWidth/2-b.x)/b.width);
    refresh();onChange();
  };
  const swallow=e=>{e.preventDefault();e.stopPropagation();};
  const down=e=>{
    swallow(e);
    if(!effective()||pointerId!==null||e.button>0)return;
    const b=box(),rect=host.getBoundingClientRect();
    grabOffset=e.clientX-rect.left-(b.x+b.width*fraction);pointerId=e.pointerId;handle.setPointerCapture(e.pointerId);
  };
  const move=e=>{swallow(e);if(e.pointerId!==pointerId||!effective())return;const b=box();set((e.clientX-host.getBoundingClientRect().left-grabOffset-b.x)/b.width);};
  const end=e=>{swallow(e);if(e.pointerId!==pointerId)return;stop();};
  const key=e=>{
    if(!effective())return;
    if(e.key==='Escape'){swallow(e);close();button.focus();return;}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    swallow(e);set(e.key==='Home'?0:e.key==='End'?1:fraction+(e.key==='ArrowRight'?1:-1)*(e.shiftKey ? .1 : .01));
  };
  const events=[['pointerdown',down],['pointermove',move],['pointerup',end],['pointercancel',end],['lostpointercapture',end],['keydown',key]];
  for(const [event,fn]of events)handle.addEventListener(event,fn);
  // Prevent a handle click from selecting or painting the underlying canvas.
  handle.addEventListener('click',swallow);button.addEventListener('click',toggle);win?.addEventListener('blur',stop);
  const observer=Observer?new Observer(refresh):null;observer?.observe(host);refresh();
  return {getState:()=>({enabled:effective(),fraction}),refresh,reset(){if(disposed)return;enabled=false;fraction=.5;stop();refresh();onChange();},destroy(){if(disposed)return;stop();disposed=true;observer?.disconnect();for(const [event,fn]of events)handle.removeEventListener(event,fn);handle.removeEventListener('click',swallow);button.removeEventListener('click',toggle);win?.removeEventListener('blur',stop);overlay.remove();onChange();}};
}
