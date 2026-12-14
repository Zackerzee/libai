import test from 'node:test';
import assert from 'node:assert/strict';
import {nightThemes,paintNight} from '../services/poster-night.mjs';

test('ten dark palettes use scaled four-colour washes and restore the canvas',()=>{
  assert.equal(nightThemes.length,10);
  assert.equal(new Set(nightThemes.map(t=>t.id)).size,10);
  for(const theme of nightThemes){
    const stops=[],calls=[];
    const gradient=()=>({addColorStop:(at,color)=>stops.push(color.slice(0,7))});
    const ctx={save:()=>calls.push('save'),restore:()=>calls.push('restore'),
      scale:(w,h)=>calls.push([w,h]),fillRect:()=>calls.push('wash'),
      createLinearGradient:gradient,createRadialGradient:gradient};
    paintNight(ctx,{width:2400,height:1350},theme);
    assert.deepEqual(calls,['save',[2400,1350],'wash','wash','wash','wash','restore']);
    assert.deepEqual(new Set(stops),new Set(theme.colors));
    assert.equal(stops.at(-1),theme.colors[0]);
  }
});
