import { deriveGenerationSize } from './generation-size.mjs?v=20261111-large-grid-1';

export function isCurrentSizeSource(expectedRevision, currentRevision, expectedUrl, currentUrl) {
  return expectedRevision === currentRevision && expectedUrl === currentUrl;
}

/** Trim only fully transparent outer rows/columns. Opaque white and interior holes stay. */
export function transparentContentBounds({ width, height, data } = {}, { includeFull = false } = {}) {
  if (!width || !height || !data) return null;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!data[(y * width + x) * 4 + 3]) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < 0 || (!includeFull && x0 === 0 && y0 === 0 && x1 === width - 1 && y1 === height - 1)) return null;
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** Exact alpha scan with bounded scratch allocation, including very large original images. */
export async function transparentImageBounds(image, {
  tileSize = 512, createCanvas = () => document.createElement('canvas'),
  yieldTask = () => new Promise(resolve => setTimeout(resolve, 0)),
} = {}) {
  const width = image.naturalWidth || image.width, height = image.naturalHeight || image.height;
  if (!(width > 0 && height > 0)) return null;
  const side = Math.min(1024, Math.max(1, Math.floor(tileSize) || 512));
  const canvas = createCanvas();
  canvas.width = 2;
  canvas.height = 1;
  const probe = canvas.getContext('2d', { willReadFrequently: true });
  probe.drawImage(image, 0, 0, 1, 1, 0, 0, 1, 1);
  probe.drawImage(image, width - 1, height - 1, 1, 1, 1, 0, 1, 1);
  const corners = probe.getImageData(0, 0, 2, 1).data;
  if (corners[3] && corners[7]) return null;

  canvas.width = Math.min(side, width); canvas.height = Math.min(side, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  let x0 = width, y0 = height, x1 = -1, y1 = -1, tiles = 0;
  for (let y = 0; y < height; y += side) for (let x = 0; x < width; x += side) {
    const w = Math.min(side, width - x), h = Math.min(side, height - y);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, x, y, w, h, 0, 0, w, h);
    const bounds = transparentContentBounds(context.getImageData(0, 0, w, h), { includeFull: true });
    if (bounds) {
      x0 = Math.min(x0, x + bounds.x); y0 = Math.min(y0, y + bounds.y);
      x1 = Math.max(x1, x + bounds.x + bounds.width - 1); y1 = Math.max(y1, y + bounds.y + bounds.height - 1);
    }
    if (++tiles % 16 === 0) await yieldTask();
  }
  if (x1 < 0 || (x0 === 0 && y0 === 0 && x1 === width - 1 && y1 === height - 1)) return null;
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

/** Bounded recommendation, not a grid detector: measure visible colour transitions. */
export function measureImageDetail(imageData) {
  const { width = 0, height = 0, data } = imageData || {};
  if (!data || width < 2 || height < 2) return 0;
  const step = Math.max(1, Math.ceil(Math.max(width, height) / 256));
  let edges = 0, comparisons = 0;
  for (let y = 0; y < height - step; y += step) {
    for (let x = 0; x < width - step; x += step) {
      const p = (y * width + x) * 4;
      for (const q of [p + step * 4, p + step * width * 4]) {
        if (data[p + 3] < 128 || data[q + 3] < 128) continue;
        comparisons += 1;
        if (Math.abs(data[p] - data[q]) + Math.abs(data[p + 1] - data[q + 1]) + Math.abs(data[p + 2] - data[q + 2]) >= 72) edges += 1;
      }
    }
  }
  return comparisons ? edges / comparisons : 0;
}

/** Preserve detected logical pixels up to existing 5000-grid limit; otherwise recommend. */
export function recommendAutomaticSize({ width, height, multiple = 1, ratio = height / width } = {}) {
  if (!(width > 0 && height > 0 && ratio > 0 && Number.isFinite(ratio))) return null;
  if (Number.isInteger(multiple) && multiple > 1 && width % multiple === 0 && height % multiple === 0) {
    const edge = Math.max(width, height) / multiple;
    if (Math.min(width, height) / multiple >= 10 && edge <= 5000) {
      return { ...deriveGenerationSize(edge, ratio), authority: 'pixel-multiple', source: `pixel-multiple:${multiple}` };
    }
  }
  const edge = Math.min(200, Math.max(width, height));
  return { ...deriveGenerationSize(edge, ratio), authority: 'logical-heuristic', source: "compact-default" };
}

/** Conservative thin-dark-stroke evidence for illustrations without a stable lattice.
 * Runs must be bounded by much lighter pixels on both sides, excluding solid hats
 * and backgrounds. This proposes sizes; it does not certify facial recognition.
 */
export function recommendContourSize(imageData) {
  const { width, height, data } = imageData || {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 32 || height < 32
      || !data || data.length !== width * height * 4) return null;
  const runs = [], histogram = new Uint32Array(65);
  const luminance = (x, y) => {
    const p = (y * width + x) * 4;
    return data[p + 3] < 128 ? 255 : .2126 * data[p] + .7152 * data[p + 1] + .0722 * data[p + 2];
  };
  for (const horizontal of [true, false]) {
    const length = horizontal ? width : height, cross = horizontal ? height : width;
    const stride = Math.max(1, Math.ceil(cross / 192));
    for (let fixed = 0; fixed < cross; fixed += stride) {
      const value = position => horizontal ? luminance(position, fixed) : luminance(fixed, position);
      let start = -1;
      for (let position = 0; position <= length; position++) {
        const light = position === length ? 255 : value(position);
        if (light < 65 && start < 0) start = position;
        if (light >= 65 && start >= 0) {
          const size = position - start;
          if (start > 0 && position < length && size <= 64
              && value(start - 1) > 105 && light > 105) {
            runs.push({ start, end: position, length, horizontal, size });
            histogram[size]++;
          }
          start = -1;
        }
      }
    }
  }
  if (runs.length < 48 || runs.filter(run => run.horizontal).length < 12
      || runs.filter(run => !run.horizontal).length < 12) return null;
  let strokeWidth = 2;
  for (let i = 3; i < histogram.length; i++) if (histogram[i] > histogram[strokeWidth]) strokeWidth = i;
  const near = runs.filter(run => run.size >= strokeWidth * .65 && run.size <= strokeWidth * 1.5);
  const confidence = near.length / runs.length;
  if (histogram[strokeWidth] / runs.length < .12 || confidence < .55) return null;
  const longEdge = Math.max(width, height), ratio = height / width;
  const candidates = [...new Set([1.5, 1.25, 1, .8].map(scale => Math.min(5000,
    Math.max(32, Math.round(longEdge / (strokeWidth * scale))))))].map(edge => {
    const dimensions = deriveGenerationSize(edge, ratio);
    let retained = 0, thick = 0;
    for (const run of near) {
      const cells = run.horizontal ? dimensions.width : dimensions.height;
      const step = run.length / cells;
      const first = Math.floor(run.start / step), last = Math.ceil(run.end / step) - 1;
      let coverage = 0;
      for (let cell = first; cell <= last; cell++) coverage = Math.max(coverage,
        Math.min(run.end, (cell + 1) * step) - Math.max(run.start, cell * step));
      if (coverage / step >= .5) retained++;
      if (run.size / step > 1.6) thick++;
    }
    return { ...dimensions, retainedFraction: retained / near.length, thickFraction: thick / near.length };
  }).sort((a, b) => a.longEdge - b.longEdge);
  const chosen = candidates.find(candidate => candidate.retainedFraction >= .85 && candidate.thickFraction <= .2);
  if (!chosen) return null;
  return { ...chosen, authority: 'logical-heuristic', source: 'contour-evidence',
    evidence: { strokeWidth, confidence, sampledRuns: runs.length, candidates } };
}
