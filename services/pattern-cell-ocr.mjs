import { createCropSource } from './ocr-service.js?v=20261214-pattern-import';

const normalizeCode = (value) => String(value ?? '').normalize('NFKC').toUpperCase().replace(/\s+/gu, '');
// Many charts omit padding (A2 vs A02). Never guess between two codes.
export function resolvePrintedCode(value, codes) {
  if (codes.has(value)) return value;
  const unpad = code => code.replace(/^([A-Z]+)0+(?=\d+$)/, '$1');
  if (!/^[A-Z]+\d+$/.test(value)) return null;
  const matches = [...codes].filter(code => unpad(code) === unpad(value));
  return matches.length === 1 ? matches[0] : null;
}

const abortError = () => Object.assign(new Error('色号识别已取消'), { name: 'AbortError' });

export function patternCellBox(imageData, rec, row, column) {
  const step = rec?.detectedCellSize;
  const x = rec?.offset?.x;
  const y = rec?.offset?.y;
  if (!Number.isInteger(row) || !Number.isInteger(column) || row < 0 || column < 0
      || !Array.isArray(rec?.grid?.[row]) || column >= rec.grid[row].length
      || !Number.isFinite(step) || step <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error('图纸格子坐标不可用');
  }
  // recognizePattern 的 offset 相对于传入识别器的图像，而不是上传原图。
  const box = { x0: x + Math.round(column * step), y0: y + Math.round(row * step),
    x1: x + Math.round((column + 1) * step), y1: y + Math.round((row + 1) * step) };
  // The sampler rounds the grid extent to the nearest cell. A clipped
  // final cell is valid when at least half of it is visible.
  if (box.x1 - imageData.width <= step/2) box.x1 = Math.min(imageData.width, box.x1);
  if (box.y1 - imageData.height <= step/2) box.y1 = Math.min(imageData.height, box.y1);
  if (box.x0 < 0 || box.y0 < 0 || box.x1 > imageData.width || box.y1 > imageData.height
      || box.x1 <= box.x0 || box.y1 <= box.y0) throw new Error('图纸格子超出识别图像范围');
  return box;
}

export function createPatternCellOcr({ ocr, createSource = createCropSource } = {}) {
  if (typeof ocr?.recognizeBox !== 'function') throw new Error('缺少 OCR 识别服务');
  let busy = false;
  let version = 0;
  const sources = new WeakMap();
  async function recognize({ imageData, rec, row, column, palette, signal }) {
    if (busy) throw new Error('正在识别其他格子，请稍后重试');
    const requestVersion = version;
    const check = () => { if (signal?.aborted || version !== requestVersion) throw abortError(); };
    check();
    const box = patternCellBox(imageData, rec, row, column);
    const codes = new Set(palette.map((color) => normalizeCode(color.code)));
    const sampled = rec.grid[row][column];
    const sampledCode = sampled == null ? null : normalizeCode(typeof sampled === 'string' ? sampled : sampled.code);
    busy = true;
    try {
      let source = sources.get(imageData);
      if (!source) { source = createSource(imageData); sources.set(imageData, source); }
      const inset = Math.floor(Math.min(box.x1 - box.x0, box.y1 - box.y0) * 0.08);
      // Constrain the engine itself to this brand's actual characters. For
      // example a card without O must not bias printed zeroes toward letter O;
      // this is not post-hoc O→0 code guessing.
      const whitelist = [...new Set([...codes].join('').split(''))]
        .filter(char => /^[\x21-\x7e]$/u.test(char)).join('');
      if (!whitelist) throw new Error('当前色卡没有可校验的印刷色号');
      const result = await ocr.recognizeBox(source, box, { inset, isolateCell: true, psm: 7, binarize: true, whitelist });
      check();
      const text = String(result?.text ?? '');
      const confidence = Number(result?.confidence) || 0;
      const normalized = normalizeCode(text);
      const code = resolvePrintedCode(normalized, codes);
      const singleCode = code !== null || /^(?:[A-Z]+[0-9]+|[0-9]+|[A-Z0-9]+-[A-Z0-9]+)$/u.test(normalized);
      const multipleCodes = text.normalize('NFKC').toUpperCase().trim().split(/\s+/u)
        .filter(token => /^(?:[A-Z]*[0-9]+|[A-Z0-9]+-[A-Z0-9]+)$/u.test(token)).length > 1;
      const status = !singleCode || multipleCodes || confidence < 45 ? 'unreadable'
        : !code ? 'unknown' : code === sampledCode ? 'agreed' : 'conflict';
      return { status, code: status === 'unreadable' ? null : code,
        candidateCode: !multipleCodes && singleCode ? code : null,
        sampledCode, confidence, text, box };
    } finally { busy = false; }
  }
  // 只拒收在途结果；真正停止计算由调用者终止 OCR worker。
  return { recognize, cancel() { version += 1; } };
}
