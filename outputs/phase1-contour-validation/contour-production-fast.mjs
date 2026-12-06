import fs from 'node:fs';
import {chromium} from '/Users/gongzhenyan/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const out='/tmp/contour-production';fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});const p=await b.newPage();p.on('pageerror',e=>console.log('PAGE',e.message));
await p.route('**/services/content-check.worker.mjs',r=>r.fulfill({contentType:'text/javascript',body:`postMessage({type:'ready'});self.onmessage=({data})=>{data.image?.close();postMessage({id:data.id,predictions:[]})};`}));
await p.goto('http://127.0.0.1:8909/');await p.waitForFunction(()=>document.body.dataset.workspaceState==='landing');
await p.locator('#file-input').setInputFiles('/Users/gongzhenyan/Downloads/像素风竖版命名版/V06-金发黑帽蓝宝石.webp');
await p.waitForFunction(()=>window.LibmsWorkspaceBridge?.getResult().grid?.length>0,{},{timeout:120000});
for(const width of [140,177,213,266,332]){
const r=await p.evaluate(async width=>{const bridge=window.LibmsWorkspaceBridge;await bridge.generate({width,height:Math.round(width*1904/1328),overwriteApproved:true,saveGallery:false});const r=bridge.getResult();return {width:r.width,height:r.height,grid:r.grid,palette:bridge.getActivePalette(),engine:r.generationEngine};},width);
fs.writeFileSync(out+'/'+width+'.json',JSON.stringify(r));console.log(width,r.width,r.height);
}
await p.screenshot({path:out+'/workspace.png'});await b.close();
