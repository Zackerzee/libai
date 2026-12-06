import { cropImageData } from '../smart-preprocessing/subject-crop.mjs';
import { compositeTransparentBackground } from '../smart-preprocessing/generation-engine-v2.mjs';

/** Replay only an explicitly supported formal generator recipe. No guesswork for
 * legacy engines, missing metadata, or a different decoded input image. */
export function prepareOptimizationSource(rawImage, descriptor) {
  if (descriptor?.version !== 1 || descriptor?.engine !== 'v2.5') throw new TypeError('后台优化不支持此源图描述版本');
  const { width, height, data } = rawImage ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
    || width * height > 4_000_000 || !(data instanceof Uint8Array || data instanceof Uint8ClampedArray)
    || data.length !== width * height * 4) throw new TypeError('后台优化源图数据无效');
  if (descriptor.sourceSize?.width !== width || descriptor.sourceSize?.height !== height)
    throw new TypeError('后台优化源图尺寸已过期');
  if (!descriptor.sourceAdjustments || ['brightness', 'contrast', 'saturation', 'hue', 'gamma', 'sharpen']
    .some(key => !Number.isFinite(Number(descriptor.sourceAdjustments[key]))))
    throw new TypeError('后台优化画面调整描述缺失或无效');
  let result = { width, height, data };
  const box = descriptor.cropBox;
  if (box !== null) {
    if (!box || !['x', 'y', 'width', 'height'].every(key => Number.isInteger(box[key]))
      || box.x < 0 || box.y < 0 || box.width < 1 || box.height < 1
      || box.x + box.width > width || box.y + box.height > height) throw new TypeError('后台优化裁剪描述无效');
    result = cropImageData(result, box);
  }
  if (descriptor.transparentFill !== null) {
    if (typeof descriptor.transparentFill !== 'string' || !/^#?[0-9a-f]{6}$/i.test(descriptor.transparentFill.trim()))
      throw new TypeError('后台优化透明填充描述无效');
    const composed = compositeTransparentBackground(result, descriptor.transparentFill);
    result = { width: composed.width, height: composed.height, data: composed.data };
  }
  if (descriptor.samplingSize?.width !== result.width || descriptor.samplingSize?.height !== result.height)
    throw new TypeError('后台优化采样源图尺寸不一致');
  return result;
}
