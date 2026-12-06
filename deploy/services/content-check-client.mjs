export function createLocalContentCheck(){
  const worker=new Worker(new URL('./content-check.worker.mjs',import.meta.url),{type:'module'});
  let resolveReady,rejectReady,sequence=0;
  const pending=new Map();
  const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
  const fail=error=>{rejectReady(error);for(const item of pending.values())item.reject(error);pending.clear();worker.terminate();};
  worker.onerror=event=>fail(new Error(event.message||'图片检查加载失败'));
  worker.onmessage=({data})=>{
    if(data.type==='ready'){resolveReady();return;}
    if(data.type==='error'){fail(new Error(data.error));return;}
    const item=pending.get(data.id);if(!item)return;
    pending.delete(data.id);
    if(data.error)item.reject(new Error(data.error));else item.resolve(data.predictions);
  };
  return ready.then(()=>({
    async classify(source){
      const image=await createImageBitmap(source),id=++sequence;
      return new Promise((resolve,reject)=>{
        pending.set(id,{resolve,reject});
        worker.postMessage({id,image},[image]);
      });
    },
  }));
}
