// Self-hosted upstream Rust full detector + default two-stage reconstruction.
// Intentionally synchronous after initialization: run only in generation worker.
export const PIXEL_FIXER_LIMITS = Object.freeze({ maxSourcePixels: 4_000_000, maxEdge: 4096, maxOutputPixels: 65_536 });
let runtime = null;
let pending = null;
let retryAfter = 0;
export const getPixelArtFixerWasm = () => runtime;

export function createPixelArtFixerRuntime(exports) {
  const required = ['pf_alloc', 'pf_free', 'pf_repair', 'pf_output_ptr', 'pf_output_len', 'pf_meta_ptr', 'pf_meta_len'];
  if (!(exports?.memory instanceof WebAssembly.Memory) || required.some(key => typeof exports[key] !== 'function')) {
    throw new TypeError('无效的像素修复引擎');
  }
  let poisoned = false;
  const api = Object.freeze({
    repair(source) {
      if (poisoned) throw new Error('像素修复引擎需要重新加载');
      const { width: w, height: h, data } = source || {};
      if (!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w < 16 || h < 16 || w > 4096 || h > 4096 ||
          w * h > PIXEL_FIXER_LIMITS.maxSourcePixels || !ArrayBuffer.isView(data) || data.BYTES_PER_ELEMENT !== 1 || data.length !== w * h * 4) {
        throw new RangeError('原图尺寸或像素数据超出修复引擎限制');
      }
      try {
        const ptr = exports.pf_alloc(data.length);
        if (!ptr) throw new Error('像素修复引擎无法分配输入缓存');
        new Uint8Array(exports.memory.buffer, ptr, data.length).set(data);
        const status = exports.pf_repair(w, h);
        if (status !== 0) throw new Error(`像素修复未产生安全网格（${status}）`);
        const detection = JSON.parse(new TextDecoder().decode(new Uint8Array(exports.memory.buffer, exports.pf_meta_ptr(), exports.pf_meta_len())));
        const { cols, rows } = detection;
        const len = exports.pf_output_len();
        if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1 || cols > w || rows > h ||
            cols * rows > PIXEL_FIXER_LIMITS.maxOutputPixels || len !== cols * rows * 4) throw new Error('像素修复输出数据不完整');
        const result = new Uint8ClampedArray(len);
        result.set(new Uint8Array(exports.memory.buffer, exports.pf_output_ptr(), len));
        return { width: cols, height: rows, data: result, detection, engine: 'pixel-art-fixer-rust-full' };
      } catch (error) {
        // WASM abort skips Rust destructors: do not touch RefCell buffers after
        // a trap. Drop the entire instance and let the next worker init reload.
        if (error instanceof WebAssembly.RuntimeError) {
          poisoned = true;
          if (runtime === api) runtime = null;
        }
        throw error;
      } finally { if (!poisoned) exports.pf_free(); }
    },
  });
  return api;
}

export async function initializePixelArtFixerWasm({ bytes } = {}) {
  if (runtime) return runtime;
  if (pending) return pending;
  if (!bytes && Date.now() < retryAfter) throw new Error('像素修复引擎暂不可用');
  pending = (async () => {
    const input = bytes || await (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(new URL('../vendor/pixel-art-fixer/pixel-art-fixer.wasm', import.meta.url), {signal:controller.signal});
        if (!response.ok) throw new Error(`像素修复引擎加载失败（${response.status}）`);
        return await response.arrayBuffer();
      } finally { clearTimeout(timer); }
    })();
    const result = await WebAssembly.instantiate(input, {});
    runtime = createPixelArtFixerRuntime(result.instance.exports);
    return runtime;
  })();
  try { return await pending; } catch(error) { retryAfter=Date.now()+30000; throw error; } finally { pending = null; }
}
