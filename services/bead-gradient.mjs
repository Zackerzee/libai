import { rgbToOklab } from './bead-shade-ramp.mjs';
import { paletteIdOf } from './palette-identity.js';

export function gradientProgress(t, ease) {
  t = Math.max(0, Math.min(1, t));
  if (ease === 'start') return t * t;
  if (ease === 'end') return 1 - (1 - t) ** 2;
  if (ease === 'smooth') return t * t * (3 - 2 * t);
  return t;
}

export function gradientDegrees(layer) {
  if (Number.isFinite(layer.gradientAngle)) return layer.gradientAngle;
  return layer.gradientDirection === 'vertical' ? 90 : layer.gradientDirection === 'diagonal' ? 45 : 0;
}

function interpolate(a, b, t, vivid) {
  const mix = (x, y) => x + (y - x) * t;
  if (!vivid) return a.map((value, i) => mix(value, b[i]));
  const ca = Math.hypot(a[1], a[2]), cb = Math.hypot(b[1], b[2]);
  let ha = Math.atan2(a[2], a[1]), hb = Math.atan2(b[2], b[1]);
  if (ca < .005) ha = hb;
  if (cb < .005) hb = ha;
  const hue = ha + t * Math.atan2(Math.sin(hb - ha), Math.cos(hb - ha));
  const chroma = mix(ca, cb);
  return [mix(a[0], b[0]), chroma * Math.cos(hue), chroma * Math.sin(hue)];
}

function nearest(target, candidates) {
  let best, distance = Infinity;
  for (const candidate of candidates) {
    const lab = candidate.lab;
    const d = (lab[0]-target[0])**2 + (lab[1]-target[1])**2 + (lab[2]-target[2])**2;
    if (d < distance) { best = candidate; distance = d; }
  }
  return best;
}

export function buildBeadRamp(layer, palette) {
  const candidates = palette.filter(c => c.available !== false && paletteIdOf(c) && c.rgb?.length === 3)
    .map(c => ({lab:rgbToOklab(c.rgb), stop:{
      paletteId:paletteIdOf(c), code:c.code,
      hex:'#' + c.rgb.map(n => n.toString(16).padStart(2,'0')).join('')
    }}));
  if (!candidates.length) return [];
  const anchors = (layer.gradientStops || []).map(stop => {
    const exact = candidates.find(c => c.stop.paletteId === paletteIdOf(stop));
    if (exact) return exact;
    if (!/^#[0-9a-f]{6}$/i.test(stop.hex)) return null;
    return nearest(rgbToOklab(stop.hex.slice(1).match(/../g).map(v => parseInt(v,16))), candidates);
  }).filter(Boolean);
  if (anchors.length < 2) return [];
  const count = Math.min(16, Math.max(2, Math.round(Number(layer.gradientCount) || 6)));
  const ramp = [];
  // Pin each chosen stop to an actual slot whenever there are enough slots.
  const slots = anchors.map((_, j) => Math.round(j * (count - 1) / (anchors.length - 1)));
  for (let i = 0; i < count; i++) {
    const pinned = count >= anchors.length ? slots.indexOf(i) : -1;
    const position = pinned >= 0 ? pinned : i * (anchors.length - 1) / (count - 1);
    const index = Math.floor(position);
    const from = anchors[index];
    const chosen = position === index ? from : nearest(interpolate(from.lab, anchors[index+1].lab,
      position-index, layer.gradientSpace === 'vivid'), candidates);
    if (chosen.stop.paletteId !== ramp.at(-1)?.paletteId) ramp.push(chosen.stop);
  }
  return ramp;
}
