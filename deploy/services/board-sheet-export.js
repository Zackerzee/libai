import {compactGridData} from './compact-grid.mjs';
import {renderPngPatternCanvas} from './png-pattern-export-renderer.js?v=20261111-large-grid-1';
import {constructionSheetLayout} from './construction-sheet-layout.js';

export function renderBoardOverview(grid,split,options={}) {
  const data=compactGridData(grid);
  if(data){const scale=Math.min(1,1600/Math.max(data.width,data.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(data.width*scale));canvas.height=Math.max(1,Math.round(data.height*scale));const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height);
    for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const at=Math.min(data.height-1,Math.floor(y/scale))*data.width+Math.min(data.width-1,Math.floor(x/scale)),c=data.palette[data.indices[at]];if(c){const p=(y*canvas.width+x)*4;pixels.data.set(c.rgb,p);pixels.data[p+3]=255;}}
    ctx.putImageData(pixels,0,0);ctx.strokeStyle='#e34f6f';ctx.lineWidth=1;for(const tile of split.tiles)ctx.strokeRect(tile.x*scale,tile.y*scale,tile.width*scale,tile.height*scale);return canvas;
  }
  const cellSize=Math.max(6,Math.floor(1600/Math.max(split.width,split.height)));
  const settings={...options,cellSize,constructionSheet:true,showCoordinates:true,showCodes:true,showGrid:true,pageCount:split.total};
  const canvas=renderPngPatternCanvas(grid,settings),layout=constructionSheetLayout(grid,cellSize,settings),ctx=canvas.getContext('2d');
  ctx.strokeStyle='#e34f6f';ctx.lineWidth=Math.max(1,cellSize*.12);
  for(const tile of split.tiles)ctx.strokeRect(layout.gridX+tile.x*cellSize,layout.gridY+tile.y*cellSize,tile.width*cellSize,tile.height*cellSize);
  return canvas;
}

export function boardSheetOptions(tile,split,options={}) {
  return {...options,cellSize:48,constructionSheet:true,showCoordinates:true,pageCount:split.total,artworkColumns:split.width,artworkRows:split.height,coordinateX:tile.x,coordinateY:tile.y,
    title:`${options.title||'未命名作品'} · ${tile.number}/${split.total} · R${tile.row} C${tile.column} · X${tile.x+1}–${tile.x+tile.width} Y${tile.y+1}–${tile.y+tile.height}`};
}

export function renderBoardSheet(tile,split,options={}){return renderPngPatternCanvas(tile.cells,boardSheetOptions(tile,split,options));}
