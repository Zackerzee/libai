import {buildBeadRamp} from '../services/bead-gradient.mjs';
import {rasterizeText,fontCss} from '../services/text-layer-service.js?v=20261111-large-grid-1';
import {paletteIdOf} from '../services/palette-identity.js';
import {rgbToLab} from '../smart-preprocessing/palette-engine.mjs';

const themes={
  花语:['紫藤信笺 efd2fc b785db 703ea5','樱桃奶霜 ffe6cd ff96aa d43566','鸢尾晨露 a6e2ed 9598eb 904594','玫瑰拿铁 f2c7bf ca8380 87484d','芍药 fff2af ff96ab c52262','绣球花 75c5ef c5b4fa f699c9'],
  海风:['海盐汽水 a7fff3 32d4dd 2078cb','深潜 54dfe0 166ca2 20244e','潮汐 034f79 2ab3ae f8e2ad','薄荷冰 dbffcf 73dfca 148571','蓝调时刻 b6dbff 457be8 372277','极光湾 52efb7 3abada 605ad5 b645be'],
  暖阳:['杏子糖 ffed97 ffaa56 e65239','日落邮局 ffcf69 fc7868 b34584 553f87','琥珀金 fff3ba eab33c 92492c','柚子红茶 fff3c2 f79f47 a63228','桃子苏打 ff876f ffc99c 78d9d2','篝火 ffdd48 ff6824 c81538 641e32'],
  自然:['青竹 d8ec85 75b644 18654c','松林雪 e0eee4 78ada1 254d4a','燕麦可可 f3deba b68461 603e37','山岚 c5dfcb 72969b 434769','银墨 e1e4eb 9399a8 333342','枫林 efc841 d86429 783422'],
  霓虹:['电光莓果 16e2ff 6351ff ff3cbb','糖果光谱 ff5972 ffc643 32cdb1 9772ff','电玩之夜 ff5189 9926da 2147c6','青柠撞紫 ccf942 43d7c1 6940ca','蓝焰 89faff 1375ff 202175','星际粉 ffe047 ff549c 883cf1']
};
const key='libms.gradient.favorites.v1';
const instances=new WeakMap();
let category='精选', expanded=true;
let favorites;
try { favorites=new Set(JSON.parse(localStorage.getItem(key)||'[]')); }
catch { favorites=new Set(); }

function match(colors){
  const choices=colors.map(c=>({
    lab:rgbToLab(c.rgb),
    stop:{paletteId:paletteIdOf(c),code:c.code,hex:'#'+c.rgb.map(v=>v.toString(16).padStart(2,'0')).join('')}
  }));
  return Object.entries(themes).flatMap(([group,rows])=>rows.map((row,i)=>{
    const [name,...values]=row.split(' ');
    const stops=[];
    for(const hex of values){
      const [l,a,b]=rgbToLab(hex.match(/../g).map(v=>parseInt(v,16)));
      let best,distance=Infinity;
      for(const candidate of choices){
        const [x,y,z]=candidate.lab;
        const score=(l-x)**2+(a-y)**2+(b-z)**2;
        if(score<distance){best=candidate.stop;distance=score;}
      }
      if(best && stops.at(-1)?.paletteId!==best.paletteId)stops.push(best);
    }
    return {name,group,stops,direction:['horizontal','diagonal','vertical'][i%3]};
  }));
}
function button(label,action){
  const el=document.createElement('button');
  el.type='button';
  el.className='ws-button';
  el.dataset.gallery=action;
  el.textContent=label;
  return el;
}
function select(el,on){
  el.setAttribute('aria-pressed',String(on));
  el.style.boxShadow=on?'inset 0 0 0 2px currentColor':'';
}
function draw(canvas,layer,item){
  const ctx=canvas.getContext('2d');
  const sample={...layer,text:[...(layer.text?.trim()||'渐变文字')].slice(0,6).join('').replace(/\s/g,' '),
    x:80,y:19,cellHeight:21,rotation:0,writingMode:'horizontal',spacing:0,
    backplateEnabled:false,glowEnabled:false,shadowEnabled:false,borderStyle:'none',
    outlineWidth:Math.min(1,layer.outlineWidth||0),colorMode:'gradient',
    gradientStops:item.stops,gradientDirection:item.direction,gradientAngle:null,gradientRamp:item.ramp};
  ctx.clearRect(0,0,160,38);
  for(const group of rasterizeText(sample,160,38).paintLayers||[]){
    ctx.fillStyle=group.color||'#555';
    for(const {x,y} of group.cells)ctx.fillRect(x,y,1,1);
  }
}
function apply(state,item){
  if(!item||item.stops.length<2||state.layer.locked||state.layer.rasterGrid)return;
  state.onPatch({gradientAngle:null,colorMode:'gradient',gradientDirection:item.direction,gradientStops:item.stops.map(stop=>({...stop}))});
}
function build(root){
  root.innerHTML='<details><summary style="cursor:pointer;padding:8px 0;font-weight:600">渐变模板 · 点击配色即可应用</summary><div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0"></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr));gap:8px;max-height:380px;overflow:auto;padding:2px"></div></details>';
  const details=root.firstElementChild;
  const [,filters,list]=details.children;
  const state={details,filters,list};
  details.open=expanded;
  for(const name of ['精选',...Object.keys(themes),'收藏'])filters.append(button(name,name));
  filters.append(button('随机应用','random'));
  details.ontoggle=()=>{expanded=details.open;render(state);};
  root.onclick=event=>{
    const control=event.target.closest('[data-gallery]');
    if(!control)return;
    const action=control.dataset.gallery;
    const item=state.items.find(entry=>entry.name===control.dataset.name);
    if(action==='apply')return apply(state,item);
    if(action==='random'){
      const pool=state.visible.filter(entry=>entry.stops.length>=2);
      return apply(state,pool[Math.floor(Math.random()*pool.length)]);
    }
    if(action==='star'){
      if(favorites.has(item.name))favorites.delete(item.name);
      else favorites.add(item.name);
      try{localStorage.setItem(key,JSON.stringify([...favorites]));}catch{}
    }else category=action;
    state.signature=null;
    render(state);
  };
  return state;
}
function render(state){
  if(!state.details.open)return;
  const {layer,list}=state;
  const signature=JSON.stringify([category,layer.text,layer.font,layer.fontFamily,layer.fontData,layer.bold,layer.italic,layer.spacingMode,layer.outerWidth,layer.outerHex,layer.outlineWidth,layer.outlineHex,layer.locked,!!layer.rasterGrid,layer.colorMode,layer.gradientStops,layer.gradientDirection,layer.gradientCount,layer.gradientSpace,layer.gradientEase,layer.gradientAngle]);
  if(state.signature===signature)return;
  state.signature=signature;
  state.visible=category==='精选'?state.items.filter((_,i)=>i%6<2):state.items.filter(item=>category==='收藏'?favorites.has(item.name):item.group===category);
  for(const item of state.visible) item.ramp=buildBeadRamp({...layer,gradientStops:item.stops},state.colors);
  for(const filter of state.filters.children){
    if(filter.dataset.gallery==='random')filter.disabled=!!layer.locked||!!layer.rasterGrid||!state.visible.some(item=>item.stops.length>=2);
    else select(filter,filter.dataset.gallery===category);
  }
  list.replaceChildren();
  if(!state.visible.length)list.textContent='点模板旁的星号收藏配色';
  for(const item of state.visible){
    const card=document.createElement('div');
    card.style.cssText='display:grid;grid-template-columns:1fr auto;align-items:center;min-width:0';
    const choose=button('','apply');
    choose.dataset.name=item.name;
    choose.style.cssText='grid-column:1/-1;display:block;width:100%;height:auto;padding:5px;overflow:hidden';
    choose.disabled=!!layer.locked||!!layer.rasterGrid||item.stops.length<2;
    const codes=item.stops.map(stop=>stop.code).join(' → ');
    choose.title=item.stops.length<2?'当前色卡缺少足够的过渡色':codes;
    const current=layer.colorMode==='gradient'&&!Number.isFinite(layer.gradientAngle)&&layer.gradientDirection===item.direction&&layer.gradientStops?.length===item.stops.length&&item.stops.every((stop,i)=>stop.paletteId===paletteIdOf(layer.gradientStops[i]));
    select(choose,current);
    choose.setAttribute('aria-label','应用'+item.name+' '+codes);
    const strip=document.createElement('div');
    strip.style.cssText='height:14px;display:flex;border-radius:3px;overflow:hidden';
    for(const stop of item.ramp){
      const band=document.createElement('span');
      band.style.cssText='flex:1;background:'+stop.hex;
      strip.append(band);
    }
    const canvas=document.createElement('canvas');
    canvas.width=160;canvas.height=38;
    canvas.style.cssText='width:100%;display:block;margin-top:4px;image-rendering:pixelated;background:#f0f0f0';
    choose.append(strip,canvas);
    draw(canvas,layer,item);
    const liked=favorites.has(item.name);
    const star=button(liked?'★':'☆','star');
    star.dataset.name=item.name;
    star.setAttribute('aria-label','收藏'+item.name);
    star.setAttribute('aria-pressed',String(liked));
    star.style.cssText='font-size:19px;padding:2px 6px';
    card.append(choose,document.createTextNode((current?'✓ ':'')+item.name),star);
    list.append(card);
  }
  document.fonts?.load(fontCss(layer,21),[...(layer.text||'渐变文字')].slice(0,6).join('')).then(()=>{
    if(state.signature!==signature)return;
    list.querySelectorAll('canvas').forEach((canvas,i)=>draw(canvas,layer,state.visible[i]));
  },()=>{});
}
export function syncGallery(root,layer,palette,onPatch){
  if(!root||!layer)return;
  let state=instances.get(root);
  if(!state){state=build(root);instances.set(root,state);}
  state.layer=layer;
  state.onPatch=onPatch;
  const colors=palette.filter(color=>color.available!==false&&color.code&&Array.isArray(color.rgb));
  const fingerprint=colors.map(color=>[paletteIdOf(color),color.code,...color.rgb].join(':')).join('|');
  if(state.paletteKey!==fingerprint){
    state.paletteKey=fingerprint;
    state.colors=colors;
    state.items=match(colors);
    state.signature=null;
  }
  render(state);
}
