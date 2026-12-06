/** One running calculation + one replaceable pending value, never an unbounded queue. */
export function createLatestFrameTask({run,apply=()=>{},onError=()=>{},requestFrame=requestAnimationFrame,cancelFrame=cancelAnimationFrame,cancelRun=()=>{}}){
  let frame=null,running=false,dirty=false,latest,revision=0,disposed=false;
  const arm=()=>{if(!disposed&&dirty&&!running&&frame===null)frame=requestFrame(tick);};
  const tick=()=>{
    frame=null;if(disposed||!dirty||running)return;
    const value=latest,token=revision;dirty=false;running=true;
    const current=()=>!disposed&&token===revision;
    const done=()=>{running=false;arm();};
    try{
      const result=run(value,current);
      if(result&&typeof result.then==='function')Promise.resolve(result).then(output=>{if(current())apply(output,value);}).catch(error=>{if(current())onError(error);}).finally(done);
      else{if(current())apply(result,value);done();}
    }catch(error){try{if(current())onError(error);}finally{done();}}
  };
  const invalidate=()=>{revision++;dirty=false;latest=undefined;if(frame!==null)cancelFrame(frame);frame=null;if(running)cancelRun();};
  return {
    request(value){if(disposed)return;latest=value;dirty=true;revision++;if(running)cancelRun();arm();},
    invalidate,
    dispose(){invalidate();disposed=true;},
    getState:()=>({running,dirty,scheduled:frame!==null,revision}),
  };
}
