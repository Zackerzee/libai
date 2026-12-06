// Runtime presentation only: selected cell, palette identity and replacement history stay in workspace.
export function positionCellPopover(anchor, size, bounds, gap = 10) {
  const margin = 8;
  const right=anchor.x+anchor.cell+gap, below=anchor.y+anchor.cell+gap;
  const left=anchor.x-size.width-gap, above=anchor.y-size.height-gap;
  // Prefer a 45-degree lower-right offset; flip only when an edge prevents it.
  const positions=[{left:right,top:below},{left,top:below},{left:right,top:above},{left,top:above}];
  const fit=positions.find(p=>p.left>=margin&&p.top>=margin&&p.left+size.width<=bounds.width-margin&&p.top+size.height<=bounds.height-margin);
  if(fit)return fit;
  const clamp=(value,max)=>Math.max(margin,Math.min(value,Math.max(margin,max)));
  // Narrow hosts may not fit any diagonal. Keep the popup below/above the anchor
  // when possible instead of clamping it across the selected cell.
  const clamped=positions.map(p=>({left:clamp(p.left,bounds.width-size.width-margin),top:clamp(p.top,bounds.height-size.height-margin)}));
  const overlaps=p=>Math.max(0,Math.min(p.left+size.width,anchor.x+anchor.cell)-Math.max(p.left,anchor.x))
    *Math.max(0,Math.min(p.top+size.height,anchor.y+anchor.cell)-Math.max(p.top,anchor.y));
  return clamped.reduce((best,p)=>overlaps(p)<overlaps(best)?p:best,clamped[0]);
}

export function groupColorSuggestions(groups, sourceId) {
  const seen = new Map();
  const priority=group=>group.label==='暗一级 / 亮一级'?0:group.label==='对比色'?1:2;
  const mapped=new Map();
  for(const group of [...groups].sort((a,b)=>priority(a)-priority(b))){mapped.set(group,{...group, colors:group.colors.flatMap(color => {
    if (!color?.paletteId || color.paletteId===sourceId) return [];
    const label=color.recommendationLabel||group.label;
    if(seen.has(color.paletteId)){const prior=seen.get(color.paletteId);if(!prior.recommendationLabels.includes(label))prior.recommendationLabels.push(label);return [];}
    const entry={...color,recommendationLabels:[label]};seen.set(color.paletteId,entry);return [entry];
  })});}
  return groups.map(group=>mapped.get(group)).filter(group=>group.colors.length);
}

export function createCellColorPopover({host, viewport, surfaces, onPreviewChange=()=>{}, getEditor, getColor, getTarget = () => null, getContextGroups = () => [], getContextKey = () => '', targetInput, localButton, globalButton, isAvailable}) {
  const popup = document.createElement('aside');
  popup.className = 'ws-cell-color-popover'; popup.hidden = true;
  popup.setAttribute('aria-label', '改色建议');
  const marker = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  marker.classList.add('ws-cell-selected-marker'); marker.setAttribute('aria-hidden','true'); marker.hidden = true;
  marker.innerHTML = '<rect class="ws-cell-ant-base"/><rect class="ws-cell-ant-dashes"/>';
  host.append(marker, popup);
  let open = false, signature = '', similarKey = '', similarColors = [], previewTarget = null, placementKey = '';
  const close = () => { open = false; previewTarget=null; popup.hidden = true; marker.style.display = 'none'; onPreviewChange(); };
  surfaces?.register('cell-color',{element:popup,isOpen:()=>open&&!popup.hidden,close,restoreFocus:()=>{host.tabIndex=-1;host.focus();}});
  // 已确认的替换目标（不是悬停临时值）：目标色在行首单独占一格，
  // 推荐列表里再出现一次就是同一个色号连出两遍，看起来像重影。
  // resolveColor 返回的色卡对象不一定带 paletteId，所以 id 与 code 两个身份都收。
  const committedTargetIds = () => {
    const target = getTarget();
    if (!target) return [];
    return [target.paletteId, target.code].filter(value => value != null && value !== '').map(String);
  };
  const update = () => {
    const editor = getEditor(), cell = editor.selectedCell, color = cell && getColor(cell.x,cell.y);
    if (!open || !cell || !color || !isAvailable()) { close(); return; }
    const key = JSON.stringify([color.paletteId,color.code,color.hex,color.rgb,cell,getContextKey()]);
    if(key!==similarKey){similarKey=key;similarColors=groupColorSuggestions(getContextGroups(color),color.paletteId);}
    // 只按「已确认的目标」去重：previewTarget 是悬停临时值，拿它去重会让刚悬停的那块当场消失。
    const targetIds = committedTargetIds();
    const groups = targetIds.length
      ? similarColors.map(group=>({...group,colors:group.colors.filter(candidate=>!targetIds.includes(String(candidate.paletteId ?? candidate.code)) && !targetIds.includes(String(candidate.code ?? '')))}))
        .filter(group=>group.colors.length)
      : similarColors;
    const nextSignature = JSON.stringify([cell,color.paletteId,color.code,targetIds,groups]);
    if (signature !== nextSignature) {
      signature = nextSignature; previewTarget=null; popup.replaceChildren();
      const target=document.createElement('button');target.type='button';target.className='ws-cell-color-target';
      target.addEventListener('click',()=>{
        const chosen=getTarget();
        if(!chosen)return;
        previewTarget=null;
        targetInput.value=chosen.code;
        targetInput.dispatchEvent(new Event('change',{bubbles:true}));
        if(!localButton.disabled)localButton.click();
        update();
      });
      popup.append(target);
      const grouped=document.createElement('div');grouped.className='ws-cell-color-groups';
      for (const group of groups) {
      const section=document.createElement('section');section.className='ws-cell-color-group';
      section.setAttribute('aria-label',group.label);section.title=group.label;
      const label=document.createElement('small');label.className='ws-cell-color-group-label';label.textContent=group.label;section.append(label);
      const row=document.createElement('div');row.className='ws-cell-color-suggestions';
      for (const candidate of group.colors) {
        const button=document.createElement('button');button.type='button';button.dataset.paletteId=candidate.paletteId;button.title=`${candidate.recommendationLabels.join(' / ')}，选择 ${candidate.code} 作为替换色`;button.setAttribute('aria-label',button.title);
        const swatch=document.createElement('span');swatch.style.backgroundColor=candidate.hex;swatch.style.setProperty('--pick-base',candidate.hex);swatch.dataset.wsColorPick=candidate.paletteId||candidate.code;
        const code=document.createElement('small');code.textContent=candidate.code;
        const hex=candidate.hex.replace('#','');
        const channels=[0,2,4].map(offset=>parseInt(hex.slice(offset,offset+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
        code.style.color=channels[0]*.2126+channels[1]*.7152+channels[2]*.0722>.179?'#000':'#fff';
        swatch.append(code);button.append(swatch);
        // Hover/focus only previews the destination, never writes editor state or history.
        const preview=()=>{previewTarget=candidate;update();onPreviewChange();};
        const restore=()=>{if(previewTarget===candidate){previewTarget=null;update();onPreviewChange();}};
        button.addEventListener('pointerenter',preview);button.addEventListener('pointerleave',restore);
        button.addEventListener('focus',preview);button.addEventListener('blur',restore);
        button.addEventListener('click',()=>{previewTarget=null;targetInput.value=candidate.code;targetInput.dispatchEvent(new Event('change',{bubbles:true}));if(!localButton.disabled)localButton.click();update();});row.append(button);
      }
      section.append(row);grouped.append(section);
      }
      popup.append(grouped);
    }
    popup.hidden=false;
    // Keep the leading chip tied to the committed target. Hover previews must
    // not insert/remove a chip before the pointer and shift the candidate row.
    const target=getTarget(),targetLabel=popup.querySelector('.ws-cell-color-target');
    targetLabel.textContent=target?target.code:'';
    targetLabel.title=target?'当前替换目标':'';
    targetLabel.hidden=!target;
    targetLabel.disabled=!target||localButton.disabled;
    targetLabel.setAttribute('aria-label',target?`使用 ${target.code} 替换选中颜色`:'没有替换目标');
    targetLabel.style.backgroundColor=target?.hex||'';
    // 框色也从目标色自身派生（色块框线语言），没有目标时退回兜底边框色。
    if(target?.hex)targetLabel.style.setProperty('--pick-base',target.hex);else targetLabel.style.removeProperty('--pick-base');
    // Use the same accessible black/white ink as the candidate swatches.
    const targetHex=(target?.hex||'').replace('#','');
    const targetChannels=[0,2,4].map(offset=>parseInt(targetHex.slice(offset,offset+2),16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
    targetLabel.style.color=targetChannels[0]*.2126+targetChannels[1]*.7152+targetChannels[2]*.0722>.179?'#000':'#fff';
    for(const button of popup.querySelectorAll('[data-palette-id]'))button.classList.toggle('is-target',previewTarget?button.dataset.paletteId===previewTarget.paletteId:button.dataset.paletteId===targetInput.value||button.querySelector('small').textContent===targetInput.value);
    const point=viewport.gridToScreen(cell.x,cell.y), end=viewport.gridToScreen(cell.x+1,cell.y+1), side=end.x-point.x;
    const visible=point.x+side>0&&point.y+side>0&&point.x<host.clientWidth&&point.y<host.clientHeight;
    popup.hidden=!visible; marker.style.display=visible?'block':'none'; if(!visible)return;
    marker.style.left=`${point.x}px`;marker.style.top=`${point.y}px`;marker.style.width=`${side}px`;marker.style.height=`${side}px`;
    for(const rect of marker.children){rect.setAttribute('x','1');rect.setAttribute('y','1');rect.setAttribute('width',Math.max(0,side-2));rect.setAttribute('height',Math.max(0,side-2));}
    const anchorKey = JSON.stringify([signature,point.x,point.y,side,host.clientWidth,host.clientHeight]);
    if (placementKey !== anchorKey) {
      placementKey = anchorKey;
      const position=positionCellPopover({...point,cell:side},{width:popup.offsetWidth,height:popup.offsetHeight},{width:host.clientWidth,height:host.clientHeight});
      popup.style.left=`${position.left}px`;popup.style.top=`${position.top}px`;
    }
  };
  popup.addEventListener('pointerdown',event=>event.stopPropagation());
  new ResizeObserver(update).observe(host);
  return {open(){surfaces?.open('cell-color');similarKey='';placementKey='';open=true;update();},close,update,isOpen:()=>open,getPreview:()=>open?previewTarget:null};
}
