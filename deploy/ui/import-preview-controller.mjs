export function createImportPreviewController({host,onVisible=()=>{}}){
  const canvas=document.createElement('canvas');
  canvas.id='ws-import-preview';
  canvas.className='ws-layer';
  canvas.setAttribute('aria-label','图纸快速预览');
  canvas.hidden=true;
  canvas.style.pointerEvents='none';
  host.append(canvas);
  let sequence=0,worker=null,warmWorker=null,fetchController=null;
  if(typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
    try { warmWorker=new Worker(new URL('../services/import-preview.worker.mjs',import.meta.url),{type:'module'}); } catch {}
  }
  const hide=()=>{sequence++;fetchController?.abort();fetchController=null;canvas.hidden=true;canvas.style.position='';canvas.style.inset='';canvas.style.zIndex='';if(canvas.parentElement!==host)host.append(canvas);worker?.terminate();worker=null;};
  async function show({url,width,height,crop,palette,maxColors}){
    hide();
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return;
    const id=sequence;
    fetchController=new AbortController();
    const response=await fetch(url,{signal:fetchController.signal});
    if(!response.ok)throw new Error("读取预览图片失败");
    const blob=await response.blob();
    if(id!==sequence)return;
    worker=warmWorker||new Worker(new URL('../services/import-preview.worker.mjs',import.meta.url),{type:'module'});
    warmWorker=null;
    worker.onmessage=({data})=>{
      if(id!==sequence||data.id!==id)return;
      if(data.error){worker?.terminate();worker=null;return;}
      const source=document.createElement('canvas');source.width=data.width;source.height=data.height;
      source.getContext('2d').putImageData(new ImageData(data.pixels,data.width,data.height),0,0);
      const box=host.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.max(1,Math.round(box.width*dpr));canvas.height=Math.max(1,Math.round(box.height*dpr));
      canvas.style.width=box.width+'px';canvas.style.height=box.height+'px';
      const context=canvas.getContext('2d');context.imageSmoothingEnabled=false;
      const scale=Math.min(canvas.width/data.width,canvas.height/data.height)*.9;
      const dw=data.width*scale,dh=data.height*scale;
      context.drawImage(source,(canvas.width-dw)/2,(canvas.height-dh)/2,dw,dh);
      canvas.hidden=false;
      canvas.setAttribute('aria-label','图纸快速预览');
      onVisible();
      window.dispatchEvent(new CustomEvent('libms:import-preview-visible'));
      worker.terminate();worker=null;
    };
    worker.onerror=()=>{if(id===sequence){worker?.terminate();worker=null;}};
    worker.postMessage({id,file:blob,width,height,crop,palette,maxColors});
  }
  async function showPending(file) {
    hide();
    const id = sequence;
    const url = URL.createObjectURL(file);
    const image = new Image();
    try {
      image.src = url;
      await image.decode();
      if (id !== sequence) return;
      let box = host.getBoundingClientRect();
      if (!box.width || !box.height) {
        document.body.append(canvas);
        canvas.style.position = 'fixed'; canvas.style.inset = '10vh 10vw'; canvas.style.zIndex = '100';
        box = { width: window.innerWidth * .8, height: window.innerHeight * .8 };
      }
      canvas.width = Math.max(1, Math.round(box.width));
      canvas.height = Math.max(1, Math.round(box.height));
      canvas.style.width = box.width + 'px'; canvas.style.height = box.height + 'px';
      const scale = .9 * Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
      const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
      canvas.getContext('2d').drawImage(image, (canvas.width-width)/2, (canvas.height-height)/2, width, height);
      canvas.setAttribute('aria-label', '导入原图预览，正在准备图纸');
      canvas.hidden = false;
    } finally { URL.revokeObjectURL(url); }
  }
  return {show,hide,showPending};
}
