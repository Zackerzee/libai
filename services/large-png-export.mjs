import {compactGridData} from './compact-grid.mjs';
import {PNG_PATTERN_QUALITY,pngPatternPixelSize,renderPngPatternCanvas} from './png-pattern-export-renderer.js?v=20261111-large-grid-1';
import {constructionSheetLayout} from './construction-sheet-layout.js';

const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data){
 const result=new Uint8Array(data.length+12),view=new DataView(result.buffer);
 view.setUint32(0,data.length);for(let i=0;i<4;i++)result[i+4]=type.charCodeAt(i);result.set(data,8);
 let crc=0xffffffff;for(let i=4;i<result.length-4;i++)crc=table[(crc^result[i])&255]^(crc>>>8);
 view.setUint32(result.length-4,(crc^0xffffffff)>>>0);return result;
}
export function requiresTiledPng({width,height}){return width>8192||height>8192||width*height>16000000;}
async function zlibApi(){const mod=await import('../vendor/fflate.js');return globalThis.fflate||mod.default||mod;}
/** One full-resolution PNG, encoded in scanline bands; no giant canvas or RGBA image. */
export async function renderLargePngBlob(grid,options={},runtime={}){
 const size=pngPatternPixelSize(grid,options.cellSize??PNG_PATTERN_QUALITY[options.quality||'hd']??PNG_PATTERN_QUALITY.hd,options),{width,height}=size;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>100000||height>100000||width*height>2500000000)throw new RangeError('图片尺寸超出安全导出范围，请使用分板导出');
 const {Zlib}=runtime.Zlib?runtime:await zlibApi();
 if(typeof Zlib!=='function')throw new Error('PNG 分块编码器未加载，请重试');
 const render=runtime.renderTile||renderPngPatternCanvas,yieldFrame=runtime.yieldFrame||(()=>new Promise(resolve=>setTimeout(resolve,0)));
 const budget=runtime.maxEncodedBytes??256*1024*1024,parts=[new Uint8Array([137,80,78,71,13,10,26,10])];
 const ihdr=new Uint8Array(13),header=new DataView(ihdr.buffer);header.setUint32(0,width);header.setUint32(4,height);ihdr[8]=8;ihdr[9]=6;parts.push(chunk('IHDR',ihdr));
 let total=33;
 const encoder=new Zlib({level:1},data=>{if(!data.length)return;total+=data.length+12;if(total>budget)throw new Error('PNG 文件超过安全内存预算，请使用分板导出');parts.push(chunk('IDAT',data));});
 const compact=compactGridData(grid),direct=compact&&size.cellSize===1&&!options.constructionSheet&&!options.showCoordinates&&options.showGrid===false&&options.showCodes===false;
 const sheetLayout=options.constructionSheet?constructionSheetLayout(grid,size.cellSize,options):null;
 try{
  for(let y=0;y<height;y+=64){
   const bandHeight=Math.min(64,height-y),stride=width*4+1,band=new Uint8Array(stride*bandHeight);
   if(direct){
    for(let row=0;row<bandHeight;row++)for(let x=0;x<width;x++){const color=compact.palette[compact.indices[(y+row)*width+x]];if(!color)continue;const p=row*stride+1+x*4;band[p]=color.rgb[0];band[p+1]=color.rgb[1];band[p+2]=color.rgb[2];band[p+3]=255;}
   }else for(let x=0;x<width;x+=2048){
    const tileWidth=Math.min(2048,width-x);let tile;
    try{
     tile=render(grid,{...options,fullSize:size,sheetLayout,region:{x,y,width:tileWidth,height:bandHeight}});
     const context=tile.getContext('2d');if(!context)throw new Error('无法创建 PNG 分块画布');
     const rgba=context.getImageData(0,0,tileWidth,bandHeight).data;
     for(let row=0;row<bandHeight;row++)band.set(rgba.subarray(row*tileWidth*4,(row+1)*tileWidth*4),row*stride+1+x*4);
    }finally{if(tile){tile.width=1;tile.height=1;}}
   }
   encoder.push(band,y+bandHeight===height);
   await yieldFrame();
  }
  parts.push(chunk('IEND',new Uint8Array()));return new Blob(parts,{type:'image/png'});
 }catch(error){parts.length=0;throw error;}
}
