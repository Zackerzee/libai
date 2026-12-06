import { load, classifyResized } from '../vendor/content-safety/local-check.mjs';
let model;
const ready=load().then(async value=>{
  model=value;
  await model.classify({data:new Uint8Array(224*224*4),width:224,height:224});
  postMessage({type:'ready'});
}).catch(error=>postMessage({type:'error',error:error.message}));
self.onmessage=async({data})=>{
  await ready;
  if(!model){data.image?.close();return;}
  try{
    const image=data.image,canvas=new OffscreenCanvas(image.width,image.height);
    const context=canvas.getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0);image.close();
    const pixels=context.getImageData(0,0,canvas.width,canvas.height);
    const predictions=await classifyResized(model,{data:new Uint8Array(pixels.data.buffer),width:pixels.width,height:pixels.height});
    postMessage({id:data.id,predictions});
  }catch(error){postMessage({id:data.id,error:error.message});}
};
