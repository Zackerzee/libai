import { colorLabelInk } from './color-label.mjs';
/** Palette choices only: never modifies artwork or changes the current tool. */
export function createSourcePickCandidates({host,onPick,getContextKey=()=>'',document:doc=host.ownerDocument}) {
 const popup=doc.createElement('div');popup.className='ws-source-pick-candidates';popup.hidden=true;
 popup.setAttribute('role','group');popup.setAttribute('aria-label','相近色号');
 // Keep choosing a color from initiating a canvas stroke or closing this popup.
 const isolate=event=>event.stopPropagation();
 const pointerEvents=['pointerdown','pointermove','pointerup','pointercancel','contextmenu'];
 for(const type of pointerEvents)popup.addEventListener(type,isolate);
 host.append(popup);
 const close=()=>{popup.hidden=true;popup.replaceChildren();};
 const outside=event=>{if(!popup.contains(event.target))close();};
 const key=event=>{if(event.key==='Escape'){close();host.focus?.();}};
 host.addEventListener('pointerdown',outside);popup.addEventListener('keydown',key);
 return {close,show(candidates,point) {
  close();const seen=new Set(),contextKey=getContextKey();
  for(const color of candidates||[]) {
   const id=color?.paletteId||color?.code;if(!id||seen.has(id))continue;seen.add(id);
   const button=doc.createElement('button');button.type='button';button.title=color.code||id;
   button.setAttribute('aria-label',`选择色号 ${color.code||id}`);
   const swatch=doc.createElement('i');swatch.style.backgroundColor=color.hex||`rgb(${color.rgb?.join(',')})`;
   const code=doc.createElement('span');code.textContent=color.code||id;code.style.color=colorLabelInk(color);
   swatch.append(code);button.append(swatch);button.addEventListener('click',()=>{if(contextKey===getContextKey())onPick(id);close();});popup.append(button);
   if(seen.size===4)break;
  }
  if(!seen.size)return;
  popup.hidden=false;
  const x=Number(point?.x)||0,y=Number(point?.y)||0;
  popup.style.left=`${Math.max(4,Math.min(x+12,host.clientWidth-popup.offsetWidth-4))}px`;
  popup.style.top=`${Math.max(4,Math.min(y+12,host.clientHeight-popup.offsetHeight-4))}px`;
 },destroy(){host.removeEventListener('pointerdown',outside);popup.removeEventListener('keydown',key);for(const type of pointerEvents)popup.removeEventListener(type,isolate);popup.remove();}};
}
