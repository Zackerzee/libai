const sourceDefaults = () => ({dataUrl:'',processedDataUrl:'',name:'',naturalWidth:0,naturalHeight:0});
const referenceDefaults = () => ({url:'',underlayUrl:'',underlayName:'',activeImage:'reference',opacity:40,fit:'contain',visible:false,useSource:false,offsetX:0,offsetY:0,scale:1,smoothing:'smooth',displayMode:'normal',adjusting:false});
const transformDefaults = () => ({crop:null,cropRatio:'free',rotation:0,flipX:false,flipY:false,brightness:0,contrast:0,saturation:0,hue:0,gamma:1,sharpen:0,expand:{top:0,bottom:0,left:0,right:0},background:'#ffffff'});
const fail = () => {throw new TypeError('工程原图或参考图数据无效');};
const object = value => value && typeof value==='object' && !Array.isArray(value);
const number = (value,fallback) => {if(value===undefined)return fallback;if(typeof value!=='number'||!Number.isFinite(value))fail();return value;};
const bool = (value,fallback) => {if(value===undefined)return fallback;if(typeof value!=='boolean')fail();return value;};
const text = (value,fallback='') => {if(value===undefined)return fallback;if(typeof value!=='string')fail();return value;};
const choice = (value,values,fallback) => {if(value===undefined)return fallback;if(!values.includes(value))fail();return value;};
const image = value => {
  let url=text(value);
  // FileReader uses a generic MIME type for some locally supplied image files.
  const generic=/^data:(?:application\/octet-stream)?;base64,/i.exec(url);
  if(generic){
    const payload=url.slice(generic[0].length);
    const mime=payload.startsWith('iVBORw0KGgo')?'png':payload.startsWith('/9j/')?'jpeg':
      payload.startsWith('R0lGOD')?'gif':(/^UklG[A-Za-z0-9+/]{12}/.test(payload)&&atob(payload.slice(0,16)).slice(8)==='WEBP')?'webp':null;
    if(mime)url='data:image/'+mime+';base64,'+payload;
  }
  if(url && (!/^data:image\/[a-z0-9.+-]+(?:;[a-z0-9=.+-]+)*,/i.test(url)||!url.slice(url.indexOf(',')+1)))fail();
  return url;
};
function transform(value) {
  const result=transformDefaults();
  if(value===undefined)return result;
  if(!object(value))fail();
  if(value.coordinateSpace==='oriented-normalized-v1')result.coordinateSpace=value.coordinateSpace;
  for(const key of ['rotation','brightness','contrast','saturation','hue','gamma','sharpen'])result[key]=number(value[key],result[key]);
  if(result.gamma<=0)fail();
  for(const key of ['flipX','flipY'])result[key]=bool(value[key],result[key]);
  for(const key of ['cropRatio','background'])result[key]=text(value[key],result[key]);
  if(value.crop!==undefined&&value.crop!==null){
    if(!object(value.crop))fail();
    result.crop={};for(const key of ['x','y','width','height']){result.crop[key]=number(value.crop[key]);if(result.crop[key]===undefined)fail();}
    if(result.crop.width<=0||result.crop.height<=0)fail();
  }
  if(value.expand!==undefined){
    if(!object(value.expand))fail();
    for(const key of ['top','bottom','left','right']){result.expand[key]=number(value.expand[key],0);if(result.expand[key]<0)fail();}
  }
  return result;
}

/** Return fresh namespace values, including empty values for legacy projects. */
export function decodeProjectImages(value) {
  if(value==null)return {source:sourceDefaults(),reference:referenceDefaults(),sourceTransform:transformDefaults()};
  if(!object(value)||value.version!==1)fail();
  const source=sourceDefaults(),reference=referenceDefaults(),s=value.source??{},r=value.reference??{};
  if(!object(s)||!object(r))fail();
  source.dataUrl=image(s.dataUrl);
  source.processedDataUrl=bool(s.processedFromSource,false)?source.dataUrl:image(s.processedDataUrl);
  if(s.processedFromSource&&!source.dataUrl)fail();
  source.name=text(s.name);
  for(const key of ['naturalWidth','naturalHeight']){source[key]=number(s[key],0);if(!Number.isSafeInteger(source[key])||source[key]<0)fail();}
  if(r.source!==undefined){
    const from=choice(r.source,['raw','processed']);
    reference.url=from==='raw'?source.dataUrl:source.processedDataUrl;
    if(!reference.url||r.url)fail();
  }else reference.url=image(r.url);
  reference.underlayUrl=image(r.underlayUrl);
  reference.underlayName=text(r.underlayName);
  reference.activeImage=choice(r.activeImage,['reference','underlay'],'reference');
  reference.opacity=number(r.opacity,40);if(reference.opacity<0||reference.opacity>100)fail();
  reference.offsetX=number(r.offsetX,0);reference.offsetY=number(r.offsetY,0);
  reference.scale=number(r.scale,1);if(reference.scale<=0)fail();
  reference.fit=choice(r.fit,['contain','cover','stretch'],'contain');
  reference.smoothing=choice(r.smoothing,['smooth','pixelated'],'smooth');
  reference.displayMode=choice(r.displayMode,['normal','reference-only','grid-only'],'normal');
  reference.visible=bool(r.visible,false);reference.useSource=bool(r.useSource,false);
  return {source,reference,sourceTransform:transform(value.sourceTransform)};
}

/** Embed local image bytes so reopening never relies on a previous browser URL. */
export function encodeProjectImages(state) {
  const decoded=decodeProjectImages({version:1,source:{...state?.sourceState,dataUrl:state?.sourceState?.dataUrl??'',processedDataUrl:state?.sourceState?.processedDataUrl??''},reference:state?.referenceState,sourceTransform:state?.processingState?.sourceTransform});
  const {source,reference,sourceTransform}=decoded;
  delete reference.adjusting;
  if(source.processedDataUrl&&source.processedDataUrl===source.dataUrl){delete source.processedDataUrl;source.processedFromSource=true;}
  const processed=source.processedFromSource?source.dataUrl:source.processedDataUrl;
  if(reference.url&&reference.url===source.dataUrl){delete reference.url;reference.source='raw';}
  else if(reference.url&&reference.url===processed){delete reference.url;reference.source='processed';}
  return {version:1,source,reference,sourceTransform};
}
