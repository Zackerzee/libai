import { lineCells } from './shapes-service.js';
import { cleanPixelPerfectPath } from './pixel-perfect-stroke.js';

const same = (a, b) => a.x === b.x && a.y === b.y;

/** Tidy one anchor-to-anchor stroke. Its endpoints and traversal direction stay fixed. */
export function tidyPixelLine(cells) {
  const path = cleanPixelPerfectPath(cells);
  if (path.length < 5) return path;
  const start = path[0], end = path.at(-1);
  const dx = end.x - start.x, dy = end.y - start.y;
  const major = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
  const minor = major === 'x' ? 'y' : 'x';
  const majorSign = Math.sign(end[major] - start[major]);
  const minorSign = Math.sign(end[minor] - start[minor]);
  if (!majorSign || !minorSign) return path;

  // A turnback, steep sub-span, or intersection is an intentional structural boundary.
  // Do not infer a new curve through it.
  for (let i = 1; i < path.length; i++) {
    if ((path[i][major] - path[i - 1][major]) * majorSign !== 1) return path;
    const step = (path[i][minor] - path[i - 1][minor]) * minorSign;
    if (step < 0 || step > 1) return path;
  }

  const straight = lineCells(start.x, start.y, end.x, end.y);
  const span = end[major] - start[major];
  const minorSpan = end[minor] - start[minor];
  const nearlyStraight = path.every(point =>
    Math.abs(point[minor] - start[minor] - (point[major] - start[major]) * minorSpan / span) <= .55);
  if (nearlyStraight) return straight;

  const runs = [];
  for (const point of path) {
    const previous = runs.at(-1);
    if (previous && previous.value === point[minor]) previous.length++;
    else runs.push({ value: point[minor], length: 1 });
  }
  if (runs.length < 4) return path;
  // End runs can be partial because an anchor cuts the curve at an arbitrary pixel.
  // Only use complete interior runs as evidence for progressively longer/shorter steps.
  const first = 1, last = runs.length - 2;
  if (last - first < 2) return path;
  const trend = Math.sign(runs[last].length - runs[first].length);
  if (!trend) return path;
  const lengths = runs.map(run => run.length);
  let changed = false;
  for (let i = first + 1; i < last; i++) {
    const left = lengths[i], right = lengths[i + 1];
    if ((right - left) * trend >= 0 || Math.abs(right - left) > 2) continue;
    const nextLeft = left - trend, nextRight = right + trend;
    if (nextLeft < 1 || nextRight < 1) continue;
    if ((nextLeft - lengths[i - 1]) * trend < 0 ||
        (nextRight - nextLeft) * trend < 0 ||
        (lengths[i + 2] - nextRight) * trend < 0) continue;
    lengths[i] = nextLeft;
    lengths[i + 1] = nextRight;
    changed = true;
    i++;
  }
  if (!changed) return path;

  const output = [];
  let at = start[major];
  for (let index = 0; index < runs.length; index++) {
    for (let count = 0; count < lengths[index]; count++) {
      output.push({ [major]: at, [minor]: runs[index].value });
      at += majorSign;
    }
  }
  if (!same(output[0], start) || !same(output.at(-1), end) ||
      output.some((point, index) => Math.abs(point[minor] - path[index][minor]) > 1)) return path;
  output[0] = { ...start };
  output[output.length - 1] = { ...end };
  return output;
}
