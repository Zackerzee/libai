import {generateLargeRaster} from './large-raster-generation.mjs';
import {createPindouSource} from '../src/algorithms/pindou-full/source.mjs';
import {runPindouPipeline} from '../src/algorithms/pindou-full/pipeline.mjs?v=20261110-memory-budget';
self.onmessage=async ({data})=>{
  try{
    let result;
    if(data.config.gridW*data.config.gridH>1_000_000){
      if(data.config.blur>0||data.config.mosaic>1)throw new Error('超大图暂不支持模糊和马赛克，请将模糊设为 0、马赛克设为 1 后生成');
      const geometry=createPindouSource(data.source,data.config,(w,h)=>new OffscreenCanvas(w,h));
      const canvas=geometry.sourceCanvas(),image=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
      if(data.config.bgRemove)geometry.removeBg(image.data,data.config.bgColor,data.config.bgTol);
      const large=generateLargeRaster({image,width:data.config.gridW,height:data.config.gridH,palette:data.palette,maxColors:data.config.colors,fitMode:data.config.fitMode,alphaThreshold:data.config.alphaTh,dither:data.config.dither,ditherAmount:data.config.ditherAmt/100,sourceAdjustments:{brightness:data.config.brightness,contrast:data.config.contrast,saturation:data.config.saturation,hue:data.config.hue||0,gamma:data.config.gamma/100,sharpen:data.config.sharpen}},{blockRows:data.config.largeBlockRows||64,onPhase:p=>self.postMessage({stage:p.phase,progress:p})});
      result={w:large.width,h:large.height,idx:large.indices,sub:large.palette,counts:large.diagnostics.counts,config:data.config,metrics:large.metrics};
    }else result=runPindouPipeline(data,{canvasFactory:(w,h)=>new OffscreenCanvas(w,h),onStage:stage=>self.postMessage({stage})});
    const scale=Math.min(1,2048/Math.max(result.w,result.h)),pw=Math.max(1,Math.round(result.w*scale)),ph=Math.max(1,Math.round(result.h*scale));
    const preview = new OffscreenCanvas(pw,ph);
    const ctx = preview.getContext('2d');
    const pixels = ctx.createImageData(pw,ph);
    for (let i=0;i<pw*ph;i++) {
      const p=Math.min(result.h-1,Math.floor(Math.floor(i/pw)/scale))*result.w+Math.min(result.w-1,Math.floor((i%pw)/scale));
      const color=result.idx[p]<0?null:result.sub[result.idx[p]];
      if (color) { pixels.data.set(color.rgb,i*4);pixels.data[i*4+3]=255; }
    }
    ctx.putImageData(pixels,0,0);
    result.previewBlob = await preview.convertToBlob({type:'image/png'});
    data.source.close?.();
    self.postMessage({result},[result.idx.buffer]);
  }catch(error){data.source.close?.();self.postMessage({error:{name:error.name,message:error.message}});}
};
