import C from '../src/algorithms/pindou-full/color.mjs';
import Q from '../src/algorithms/pindou-full/quantize.mjs';
import { refinePaletteBounded } from '../src/algorithms/pindou-full/refine-palette-bounded.mjs';
import { adjustSampledRgba, hasSourceAdjustments } from './source-adjustment-math.mjs';

const ALGORITHM = 'large-raster-blocks-v1';
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const BAYER = [0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21];
function stale(isCurrent) {
  if (isCurrent()) return;
  const error = new Error('旧任务已取消');error.name='StaleGenerationError';throw error;
}
function validate(input) {
  const {image,width,height,palette}=input;
  if (!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>5000||height>5000||width*height>25_000_000) throw new RangeError('大图尺寸需要在 1–5000 格之间');
  if (!Number.isInteger(image?.width)||!Number.isInteger(image?.height)||image.width<1||image.height<1||!(image.data instanceof Uint8Array||image.data instanceof Uint8ClampedArray)||image.data.length!==image.width*image.height*4) throw new TypeError('大图源像素无效');
  if (!Array.isArray(palette)||!palette.length||palette.length>32767||palette.some(c=>typeof c?.code!=='string'||!Array.isArray(c.rgb)||c.rgb.length!==3||c.rgb.some(v=>!Number.isFinite(v)||v<0||v>255))) throw new TypeError('真实色板无效');
}
/** Exact source-area contributions, precomputed once per horizontal destination cell. */
function axis(sourceSize,targetSize,span=sourceSize,origin=0) {
  const result = new Array(targetSize), scale=span/targetSize;
  for(let x=0;x<targetSize;x++) {
    const left=origin+x*scale,right=origin+(x+1)*scale,first=Math.max(0,Math.floor(left)),last=Math.min(sourceSize,Math.ceil(right));
    const weights=[];
    for(let p=first;p<last;p++) {const weight=Math.min(right,p+1)-Math.max(left,p);if(weight>0)weights.push(p,weight);}
    result[x]=weights;
  }
  return {weights:result,scale};
}
/** Global coordinates make the sampled cells identical regardless of block height. */
function sampler(image,width,height,fitMode='stretch') {
  const fitScale=fitMode==='contain'?Math.min(width/image.width,height/image.height):Math.max(width/image.width,height/image.height);
  const spanX=fitMode==='stretch'?image.width:width/fitScale,spanY=fitMode==='stretch'?image.height:height/fitScale;
  const horizontal=axis(image.width,width,spanX,(image.width-spanX)/2),vertical=axis(image.height,height,spanY,(image.height-spanY)/2),area=horizontal.scale*vertical.scale;
  return (from,to)=>{
    const out=new Float32Array(width*(to-from)*4);
    for(let y=from;y<to;y++) {
      const ys=vertical.weights[y];
      for(let x=0;x<width;x++) {
        const xs=horizontal.weights[x];let a=0,r=0,g=0,b=0;
        for(let yy=0;yy<ys.length;yy+=2)for(let xx=0;xx<xs.length;xx+=2) {
          const at=(ys[yy]*image.width+xs[xx])*4,weight=ys[yy+1]*xs[xx+1],alpha=image.data[at+3]*weight;
          a+=alpha;r+=image.data[at]*alpha;g+=image.data[at+1]*alpha;b+=image.data[at+2]*alpha;
        }
        const at=((y-from)*width+x)*4;
        if(a>0){out[at]=r/a;out[at+1]=g/a;out[at+2]=b/a;out[at+3]=a/area;}
      }
    }
    return out;
  };
}
function selectPalette(image,width,height,palette,want,settings,alphaThreshold,fitMode) {
  const scale=Math.min(1,256/Math.max(width,height));
  const ow=Math.max(1,Math.round(width*scale)),oh=Math.max(1,Math.round(height*scale));
  const source= sampler(image,ow,oh,fitMode)(0,oh);
  const overview=hasSourceAdjustments(settings)?adjustSampledRgba(source,ow,oh,settings):source;
  const colors=palette.map((color,index)=>({...color,code:`__large_palette_${index}`,lab:C.rgbToLab(...color.rgb,[0,0,0]),original:color}));
  if(want>=palette.length)return {selected:colors,overviewWidth:ow,overviewHeight:oh};
  const collected=Q.collectLab(overview,ow,oh,Math.max(1,alphaThreshold),12000);
  if(!collected.n)return {selected:colors.slice(0,want),overviewWidth:ow,overviewHeight:oh};
  const centers=Q.kmeans(collected.lab,collected.n,want,26,20240815);
  let selected=Q.centersToPalette(centers.centers,centers.k,centers.weights,colors,true).map(i=>colors[i]);
  selected=refinePaletteBounded(overview,ow,oh,colors,selected,want,Math.max(1,alphaThreshold));
  return {selected,overviewWidth:ow,overviewHeight:oh};
}

/** Bounded-memory traditional sampling and real-palette mapping for large rasters.
 * This is an explicit large-image pipeline, not a bit-identical substitute for
 * the small-image feature/protection pipeline. Geometry must be applied upstream.
 */
export function generateLargeRaster(input, {blockRows=64,onPhase=()=>{},isCurrent=()=>true}={}) {
  validate(input);stale(isCurrent);
  const started=performance.now();
  const {image,width,height,palette,requestId=null,sourceAdjustments={}}=input;
  if(!Number.isInteger(blockRows)||blockRows<1||blockRows>128)throw new RangeError('大图分块行数需要在 1–128 之间');
  const fitMode=input.fitMode??'stretch';
  if(!['stretch','cover','contain'].includes(fitMode))throw new RangeError('无效的大图适配方式');
  const dither=input.dither??'none';
  if(!['none','fs','ordered'].includes(dither))throw new RangeError('不支持的抖动模式');
  const amount=clamp(Number(input.ditherAmount??0.7)||0,0,1),alphaThreshold=clamp(Number(input.alphaThreshold??128)||0,0,255);
  const wanted=Number(input.maxColors)>0?clamp(Math.floor(Number(input.maxColors)),1,palette.length):palette.length;
  const settings=Object.fromEntries(['brightness','contrast','saturation','hue','gamma','sharpen'].filter(k=>sourceAdjustments[k]!=null).map(k=>[k,sourceAdjustments[k]]));
  const unsupportedSettings=Object.keys(sourceAdjustments).filter(key=>!(key in settings)&&sourceAdjustments[key]!=null&&sourceAdjustments[key]!==false&&sourceAdjustments[key]!==0);
  if(unsupportedSettings.length)throw new RangeError(`大图生成不支持这些源图调整：${unsupportedSettings.join('、')}`);
  onPhase({phase:'palette',completed:0,total:height});
  const training=selectPalette(image,width,height,palette,wanted,settings,alphaThreshold,fitMode),selected=training.selected;
  const paletteMs=performance.now()-started;stale(isCurrent);
  // 24-bit RGB cache: 0 means unknown, otherwise selected-palette index + 1.
  // Fixed 32 MB, independent of output dimensions and color repetition.
  const lookup=new Uint16Array(1<<24),tmp=[0,0,0];let cacheMisses=0;
  function nearest(r,g,b) {
    r=clamp(Math.round(r),0,255);g=clamp(Math.round(g),0,255);b=clamp(Math.round(b),0,255);
    const key=(r<<16)|(g<<8)|b,known=lookup[key];
    if(known)return known-1;
    C.rgbToLab(r,g,b,tmp);let best=0,distance=Infinity;
    for(let i=0;i<selected.length;i++) {
      const lab=selected[i].lab,dl=tmp[0]-lab[0],da=tmp[1]-lab[1],db=tmp[2]-lab[2],d=dl*dl+da*da+db*db;
      if(d<distance){distance=d;best=i;}
    }
    lookup[key]=best+1;cacheMisses++;return best;
  }
  const indices=new Int32Array(width*height).fill(-1),counts=new Uint32Array(selected.length);
  const sample=sampler(image,width,height,fitMode),adjust=hasSourceAdjustments(settings);
  let errors=dither==='fs'&&amount>0?new Float32Array(width*3):null,nextErrors=errors?new Float32Array(width*3):null;
  let nullCount=0,peakBlockBytes=0;
  const mappingStarted=performance.now();
  for(let from=0;from<height;from+=blockRows) {
    stale(isCurrent);
    const to=Math.min(height,from+blockRows),halo=settings.sharpen>0||errors?1:0,start=Math.max(0,from-halo),end=Math.min(height,to+halo);
    const sampled=sample(start,end),rgba=adjust?adjustSampledRgba(sampled,width,end-start,settings):sampled;
    peakBlockBytes=Math.max(peakBlockBytes,sampled.byteLength+(rgba===sampled?0:rgba.byteLength)+(settings.sharpen>0?sampled.byteLength:0));
    const opaque=(x,y)=>{if(x<0||x>=width||y<0||y>=height)return false;const alpha=rgba[((y-start)*width+x)*4+3];return alpha>0&&alpha>=alphaThreshold;};
    const spread=(buffer,xx,yy,weight,er,eg,eb)=>{if(!opaque(xx,yy))return;const i=xx*3;buffer[i]+=er*weight;buffer[i+1]+=eg*weight;buffer[i+2]+=eb*weight;};
    for(let y=from;y<to;y++) {
      const forward=(y&1)===0;
      for(let step=0;step<width;step++) {
        const x=errors&&!forward?width-1-step:step,p=y*width+x,at=((y-start)*width+x)*4;
        if(rgba[at+3]<=0||rgba[at+3]<alphaThreshold){nullCount++;continue;}
        let r=rgba[at],g=rgba[at+1],b=rgba[at+2];
        if(errors){r+=errors[x*3];g+=errors[x*3+1];b+=errors[x*3+2];}
        else if(dither==='ordered'&&amount>0){const t=(BAYER[(y&7)*8+(x&7)]/64-0.5)*42*amount;r+=t;g+=t;b+=t;}
        const index=nearest(r,g,b);indices[p]=index;counts[index]++;
        if(errors) {
          const color=selected[index].rgb,er=(r-color[0])*amount,eg=(g-color[1])*amount,eb=(b-color[2])*amount,dir=forward?1:-1;
          spread(errors,x+dir,y,7/16,er,eg,eb);spread(nextErrors,x-dir,y+1,3/16,er,eg,eb);spread(nextErrors,x,y+1,5/16,er,eg,eb);spread(nextErrors,x+dir,y+1,1/16,er,eg,eb);
        }
      }
      if(errors){const previous=errors;errors=nextErrors;nextErrors=previous;nextErrors.fill(0);}
    }
    onPhase({phase:'mapping',completed:to,total:height});
  }
  stale(isCurrent);
  const used=[],remap=new Int32Array(selected.length).fill(-1),outputCounts=[];
  for(let i=0;i<selected.length;i++)if(counts[i]){remap[i]=used.length;used.push(selected[i].original);outputCounts.push(counts[i]);}
  for(let p=0;p<indices.length;p++)if(indices[p]>=0)indices[p]=remap[indices[p]];
  return {codec:1,version:1,ok:true,requestId,width,height,indices,palette:used,nullCount,
    diagnostics:{algorithm:ALGORITHM,paletteScope:'whole-image',paletteMetric:'Lab DeltaE76',fitMode,alphaThreshold,dither,ditherAmount:amount,sourceAdjustments:settings,unsupportedSettings:[],counts:outputCounts,overviewWidth:training.overviewWidth,overviewHeight:training.overviewHeight},
    pipeline:{algorithm:ALGORITHM,sampling:'alpha-weighted-area',paletteScope:'whole-image',geometry:'upstream',blockRows},
    metrics:{totalMs:performance.now()-started,paletteMs,mappingMs:performance.now()-mappingStarted,outputCells:width*height,indexBytes:indices.byteLength,lookupBytes:lookup.byteLength,peakBlockBytes,cacheMisses}};
}
