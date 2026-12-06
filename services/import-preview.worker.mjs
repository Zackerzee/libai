import { generateLargeRaster } from './large-raster-generation.mjs';

self.onmessage = async ({data}) => {
  try {
    const image = await createImageBitmap(data.file);
    const longEdge = Math.min(256, Math.max(data.width, data.height));
    const width = Math.max(1, Math.round(longEdge * data.width / Math.max(data.width, data.height)));
    const height = Math.max(1, Math.round(longEdge * data.height / Math.max(data.width, data.height)));
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', {willReadFrequently:true});
    context.imageSmoothingEnabled = true;
    const crop = data.crop;
    if (crop) context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
    else context.drawImage(image, 0, 0, width, height);
    image.close();
    const input = context.getImageData(0, 0, width, height);
    const result = generateLargeRaster({image:input,width,height,palette:data.palette,maxColors:data.maxColors});
    const pixels = new Uint8ClampedArray(width * height * 4);
    for(let i=0;i<result.indices.length;i++){
      const color=result.palette[result.indices[i]];
      if(color){pixels.set(color.rgb,i*4);pixels[i*4+3]=255;}
    }
    self.postMessage({id:data.id,width,height,pixels},[pixels.buffer]);
  } catch(error) { self.postMessage({id:data.id,error:error.message}); }
};
