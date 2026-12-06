import { lineCells } from "./shapes-service.js";
import { cleanPixelPerfectPath } from "./pixel-perfect-stroke.js";
import { tidyPixelLine } from "./path-line-cleanup.mjs";

const MAX_DEPTH = 12;
const FLATNESS_SQUARED = 0.125 ** 2;
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

const isPoint = (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y);

function chordDistanceSquared(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const dot = (point.x - start.x) * dx + (point.y - start.y) * dy;
  const t = lengthSquared ? Math.max(0, Math.min(1, dot / lengthSquared)) : 0;
  return (point.x - start.x - t * dx) ** 2 + (point.y - start.y - t * dy) ** 2;
}

function segmentControls(start, end) {
  if (end.bend) {
    const control = (fraction) => {
      const point = mix(start, end, fraction);
      return { x: point.x + 4 * end.bend.x / 3, y: point.y + 4 * end.bend.y / 3 };
    };
    return [control(1 / 3), control(2 / 3)];
  }
  if (!start.out && !end.in) return [mix(start, end, 1 / 3), mix(start, end, 2 / 3)];
  return [start.out ?? start, end.in ?? end];
}

function splitCurve(start, out, incoming, end, t) {
  const left = mix(start, out, t);
  const center = mix(out, incoming, t);
  const right = mix(incoming, end, t);
  const leftControl = mix(left, center, t);
  const rightControl = mix(center, right, t);
  return { left, leftControl, middle: mix(leftControl, rightControl, t), rightControl, right };
}

export function editablePathSegmentMidpoint(start, end) {
  return splitCurve(start, ...segmentControls(start, end), end, .5).middle;
}

export function splitEditablePathSegment(start, end, t) {
  if (!start.out && !end.in && !end.bend) return { start, point: mix(start, end, t), end };
  const { left, leftControl, middle, rightControl, right } = splitCurve(start, ...segmentControls(start, end), end, t);
  const nextEnd = { ...end, in: right };
  delete nextEnd.bend;
  return { start: { ...start, out: left }, point: { ...middle, in: leftControl, out: rightControl }, end: nextEnd };
}

function traceCurve(start, out, incoming, end, append, depth = 0, from = 0, to = 1) {
  if (depth === MAX_DEPTH || (
    chordDistanceSquared(out, start, end) <= FLATNESS_SQUARED &&
    chordDistanceSquared(incoming, start, end) <= FLATNESS_SQUARED
  )) {
    append(end, to);
    return;
  }
  const middleT = (from + to) / 2;
  const { left, leftControl, middle, rightControl, right } = splitCurve(start, out, incoming, end, .5);
  traceCurve(start, left, leftControl, middle, append, depth + 1, from, middleT);
  traceCurve(middle, rightControl, right, end, append, depth + 1, middleT, to);
}

export function nearestEditablePathSegment(points, position, maxDistance) {
  let best = null;
  for (let index = 0; index + 1 < points.length; index += 1) {
    const start = points[index], end = points[index + 1];
    let previous = start, previousT = 0;
    traceCurve(start, ...segmentControls(start, end), end, (point, nextT) => {
      const dx = point.x - previous.x, dy = point.y - previous.y;
      const lengthSquared = dx * dx + dy * dy;
      const projection = lengthSquared ? ((position.x - previous.x) * dx + (position.y - previous.y) * dy) / lengthSquared : 0;
      const fraction = Math.max(0, Math.min(1, projection));
      const at = mix(previous, point, fraction);
      const distance = Math.hypot(position.x - at.x, position.y - at.y);
      const t = previousT + (nextT - previousT) * fraction;
      if (t > .0001 && t < .9999 && distance <= maxDistance && (!best || distance < best.distance)) {
        best = { index, t, distance };
      }
      previous = point;
      previousT = nextT;
    });
  }
  return best;
}

export function rasterizeEditablePath(points, width, height, options = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return [];
  if (!points.length || points.some(point => !isPoint(point) ||
    (point.in && !isPoint(point.in)) || (point.out && !isPoint(point.out)) ||
    (point.bend && !isPoint(point.bend)))) return [];

  const strokeWidth = Math.max(1, Math.min(32, Math.round(Number(options.strokeWidth) || 1)));
  const closed = options.closed === true && points.length > 2;
  const cells = [];
  const polygon = [];
  const segmentBoundaries = [0];
  let last;
  function append(point) {
    polygon.push(point);
    const x = Math.round(point.x);
    const y = Math.round(point.y);
    if (!last) cells.push({ x, y });
    else if (last.x !== x || last.y !== y) {
      for (const cell of lineCells(last.x, last.y, x, y).slice(1)) cells.push(cell);
    }
    last = { x, y };
  }

  append(points[0]);
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    if (!end.bend && !start.out && !end.in) append(end);
    else traceCurve(start, ...segmentControls(start, end), end, append);
    segmentBoundaries.push(cells.length - 1);
  }

  if (closed) {
    const start = points.at(-1), end = points[0];
    if (!end.bend && !start.out && !end.in) append(end);
    else traceCurve(start, ...segmentControls(start, end), end, append);
  }

  const seen = new Set();
  const result = [];
  function add(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const key = y * width + x;
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ x, y });
  }
  const before = Math.floor((strokeWidth - 1) / 2);
  const after = strokeWidth - 1 - before;
  let stroke = cleanPixelPerfectPath(cells);
  if (options.tidy === true && !closed && options.filled !== true) {
    stroke = [];
    const segmentCounts = new Map();
    for (let index = 1; index < segmentBoundaries.length; index++) {
      const unique = new Set(cells.slice(segmentBoundaries[index - 1], segmentBoundaries[index] + 1)
        .map(cell => `${cell.x},${cell.y}`));
      for (const key of unique) segmentCounts.set(key, (segmentCounts.get(key) || 0) + 1);
    }
    for (let index = 1; index < segmentBoundaries.length; index++) {
      const original = cells.slice(segmentBoundaries[index - 1], segmentBoundaries[index] + 1);
      let segment = tidyPixelLine(original);
      const remaining = new Set(segment.map(cell => `${cell.x},${cell.y}`));
      // Keep crossings shared with a different segment, including non-anchor joins.
      if (original.some(cell => {
        const key = `${cell.x},${cell.y}`;
        return segmentCounts.get(key) > 1 && !remaining.has(key);
      })) segment = cleanPixelPerfectPath(original);
      stroke.push(...(stroke.length ? segment.slice(1) : segment));
    }
    if (!stroke.length) stroke = cleanPixelPerfectPath(cells);
  }
  for (const cell of stroke) {
    for (let y = Math.max(0, cell.y - before); y <= Math.min(height - 1, cell.y + after); y++) {
      for (let x = Math.max(0, cell.x - before); x <= Math.min(width - 1, cell.x + after); x++) add(x, y);
    }
  }
  if (closed && options.filled === true) {
    const minY = Math.max(0, Math.ceil(polygon.reduce((value, point) => Math.min(value, point.y), Infinity)));
    const maxY = Math.min(height - 1, Math.floor(polygon.reduce((value, point) => Math.max(value, point.y), -Infinity)));
    for (let y = minY; y <= maxY; y++) {
      const crossings = [];
      for (let index = 1; index < polygon.length; index++) {
        const a = polygon[index - 1], b = polygon[index];
        if ((a.y > y) !== (b.y > y)) crossings.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y));
      }
      crossings.sort((a, b) => a - b);
      for (let index = 0; index + 1 < crossings.length; index += 2) {
        const left = Math.max(0, Math.ceil(crossings[index]));
        const right = Math.min(width - 1, Math.floor(crossings[index + 1]));
        for (let x = left; x <= right; x++) add(x, y);
      }
    }
  }
  return result;
}
