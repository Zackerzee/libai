import { recommendContourSize } from '../services/automatic-generation-size.mjs';
import { downsample } from '../src/algorithms/pindou-full/quantize.mjs';

// Source-derived ridge sampling. Palette matching stays in the existing engine.
export function sampleContourLines(source, width, height, { strokeWidth = recommendContourSize(source)?.evidence?.strokeWidth || 1, baseRgba = null } = {}) {
  const { width: sw, height: sh, data } = source;
  if (baseRgba && baseRgba.length !== width * height * 4) throw new TypeError('细线底图尺寸无效');
  const rgba = baseRgba ? baseRgba.slice() : downsample(data, sw, sh, width, height, 'nearest', 1);
  const mask = new Uint8Array(width * height);
  const colors = new Uint8ClampedArray(width * height * 3);
  const sideColors = new Uint8ClampedArray(width * height * 3);
  const brightness = new Float32Array(width * height).fill(255);
  const maxRun = Math.max(2, Math.min(16, Math.ceil(strokeWidth * 1.6)));
  const light = position => .2126 * data[position] + .7152 * data[position + 1] + .0722 * data[position + 2];
  let sourceRuns = 0;
  for (const horizontal of [true, false]) {
    const length = horizontal ? sw : sh, cross = horizontal ? sh : sw;
    for (let fixed = 0; fixed < cross; fixed++) {
      const at = position => ((horizontal ? fixed * sw + position : position * sw + fixed) * 4);
      let start = -1;
      for (let position = 0; position <= length; position++) {
        const value = position === length ? 255 : light(at(position));
        if (value < 115 && position < length && data[at(position) + 3] >= 128 && start < 0) start = position;
        if (start < 0 || (position < length && value < 115 && data[at(position) + 3] >= 128)) continue;
        const count = position - start;
        if (start > 0 && position < length && count <= maxRun) {
          const center = Math.floor((start + position - 1) / 2), colorAt = at(center);
          const centerLight = light(colorAt);
          if (Math.min(light(at(start - 1)), value) - centerLight >= 35) {
            const sx = horizontal ? center : fixed, sy = horizontal ? fixed : center;
            const x = Math.min(width - 1, Math.floor((sx + .5) * width / sw));
            const y = Math.min(height - 1, Math.floor((sy + .5) * height / sh));
            const index = y * width + x;
            mask[index] = 1;
            if (centerLight < brightness[index]) {
              brightness[index] = centerLight;
              colors.set(data.subarray(colorAt, colorAt + 3), index * 3);
              const sideAt = light(at(start - 1)) < value ? at(start - 1) : at(position);
              sideColors.set(data.subarray(sideAt, sideAt + 3), index * 3);
            }
            sourceRuns++;
          }
        }
        start = -1;
      }
    }
  }
  // Include the original nearest samples beside each ridge before thinning, so
  // a center-projected line cannot coexist with a shifted copy of the same line.
  const ridgeMask = mask.slice();
  for (let y = 2; y < height-2; y++) for (let x = 2; x < width-2; x++) {
    const i = y*width+x, at = i*4;
    if (mask[i] || .2126*rgba[at]+.7152*rgba[at+1]+.0722*rgba[at+2] >= 115) continue;
    let neighbor = -1;
    for (let dy=-2;dy<=2 && neighbor<0;dy++) for(let dx=-2;dx<=2;dx++) if(ridgeMask[(y+dy)*width+x+dx]) { neighbor=(y+dy)*width+x+dx;break; }
    if(neighbor<0)continue;
    // Restrict the union to the narrow neighbourhood, preserving dark interiors.
    let darkNeighbors=0;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=((y+dy)*width+x+dx)*4;if(.2126*rgba[j]+.7152*rgba[j+1]+.0722*rgba[j+2]<115)darkNeighbors++;}
    if(darkNeighbors>=8)continue;
    mask[i]=1; colors.set(new Uint8ClampedArray(rgba.subarray(at,at+3)),i*3);sideColors.set(sideColors.subarray(neighbor*3,neighbor*3+3),i*3);
  }
  const projected = mask.slice();
  // Zhang-Suen thinning keeps 8-connected ridge topology while reducing doubled turns.
  let changed = true, rounds = 0;
  while (changed && rounds++ < 16) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      const remove = [];
      for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
        const i = y * width + x;
        if (!mask[i]) continue;
        const p = [mask[i-width],mask[i-width+1],mask[i+1],mask[i+width+1],mask[i+width],mask[i+width-1],mask[i-1],mask[i-width-1]];
        const neighbors = p.reduce((a,b) => a+b, 0);
        if (neighbors < 2 || neighbors > 6) continue;
        let transitions = 0;
        for (let k = 0; k < 8; k++) if (!p[k] && p[(k+1)%8]) transitions++;
        if (transitions !== 1) continue;
        if (pass === 0 ? p[0]*p[2]*p[4] || p[2]*p[4]*p[6] : p[0]*p[2]*p[6] || p[0]*p[4]*p[6]) continue;
        remove.push(i);
      }
      for (const i of remove) mask[i] = 0;
      if (remove.length) changed = true;
    }
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, at = i * 4;
    if (mask[i] || .2126 * rgba[at] + .7152 * rgba[at+1] + .0722 * rgba[at+2] >= 115) continue;
    let ridge = projected[i] ? i : -1;
    for (let dy = -1; dy <= 1 && ridge < 0; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && projected[ny*width+nx]) { ridge = ny*width+nx; break; }
    }
    if (ridge < 0) continue;
    const sx = Math.min(sw-1, Math.floor((x+.5)*sw/width)), sy = Math.min(sh-1, Math.floor((y+.5)*sh/height));
    const runLength = horizontal => {
      let length = 1;
      for (const direction of [-1,1]) for (let step = 1; step <= maxRun; step++) {
        const xx = sx + (horizontal ? direction*step : 0), yy = sy + (horizontal ? 0 : direction*step);
        if (xx < 0 || yy < 0 || xx >= sw || yy >= sh || light((yy*sw+xx)*4) >= 115) break;
        length++;
      }
      return length;
    };
    // Filled shapes have no thin source cross-section and retain their original sample.
    if (!projected[i] && Math.min(runLength(true),runLength(false)) > maxRun) continue;
    rgba[at] = sideColors[ridge*3]; rgba[at+1] = sideColors[ridge*3+1]; rgba[at+2] = sideColors[ridge*3+2];
  }
  let ridgeCells = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) {
    rgba[i*4] = colors[i*3]; rgba[i*4+1] = colors[i*3+1]; rgba[i*4+2] = colors[i*3+2]; rgba[i*4+3] = 255;
    ridgeCells++;
  }
  return { rgba, diagnostics: { sourceRuns, ridgeCells, thinningRounds: rounds, baseSampling: baseRgba ? 'existing-sampler' : 'nearest' } };
}
