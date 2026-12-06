/** Debounced single-flight persistence; errors remain visible and do not poison retries. */
export function createWorkspaceAutosave({save,canSave=()=>true,delay=900,setTimer=setTimeout,clearTimer=clearTimeout,onStatus=()=>{}}){
  let timer=null,running=false,dirty=false,disposed=false;
  const flush=async()=>{
    if(disposed||running||!dirty)return;
    if(!canSave()){timer=setTimer(flush,delay);return;}
    clearTimer(timer);timer=null;dirty=false;running=true;onStatus('正在自动保存…');
    try{await save();onStatus('已自动保存到本机');}catch(error){onStatus(`自动保存失败：${error.message}；请立即保存工程备份`);}
    finally{running=false;if(dirty&&!disposed)timer=setTimer(flush,delay);}
  };
  return {schedule(){if(disposed)return;dirty=true;clearTimer(timer);if(!running)timer=setTimer(flush,delay);},flush,dispose(){disposed=true;clearTimer(timer);},getState:()=>({dirty,running})};
}
