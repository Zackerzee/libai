/**
 * 「画面调整」的控件所有权。
 *
 * 2026-10-19：控件集合与上游 Image-to-Pixel v3.1.0 右侧栏「调整」分区对齐 ——
 * 亮度 / 对比度 / 饱和度 / **色相** / **Gamma**，末尾保留本仓库原有的锐化
 * （上游没有锐化，去掉是功能回退，所以留着）。
 *
 * 三条不能动的约定：
 *  ① **gamma 的中性值是 1，不是 0**。老代码里 `KEYS.map(k=>[k,0])` 这种「一律归零」
 *     的写法会把 gamma 归成 0，引擎再夹到 0.2 —— 点一下「恢复画面调整」整张图发黑。
 *     所以默认值必须逐键查表，不能统一。
 *  ② 显示格式逐键不同：gamma 要两位小数（1.00 / 1.35），其余是整数。用
 *     `input.value` 直接塞文本时 gamma 会显示成「1」，和「1.35」并列看起来像坏了。
 *  ③ 本模块只碰控件，不碰源图与生成状态 —— 那两个归 bridge。
 */

export const SOURCE_ADJUSTMENT_KEYS = ['brightness', 'contrast', 'saturation', 'hue', 'gamma', 'sharpen'];

/** 逐键中性值。gamma=1 是唯一非零项，见文件头 ①。 */
export const SOURCE_ADJUSTMENT_DEFAULTS = Object.freeze({
  brightness: 0, contrast: 0, saturation: 0, hue: 0, gamma: 1, sharpen: 0,
});

/** 滑杆显示文本：gamma 两位小数，其余取整。 */
export function formatAdjustmentValue(key, value) {
  const n = Number(value);
  const safe = Number.isFinite(n) ? n : SOURCE_ADJUSTMENT_DEFAULTS[key] ?? 0;
  return key === 'gamma' ? safe.toFixed(2) : String(Math.round(safe));
}

// Expansion shares the existing source transform and foreground generation queue.
export function attachSourceExpansionControls({ root, getTransform, setTransform, requestPreview, scheduleGenerate, hasSource }) {
  const inputs = [...root.querySelectorAll('[data-ws-source-expand]')];
  const background = root.querySelector('#ws-source-background');
  const sync = () => {
    const transform = getTransform();
    for (const input of inputs) {
      input.disabled = !hasSource();
      if (root.ownerDocument?.activeElement !== input) input.value = String(transform.expand?.[input.dataset.wsSourceExpand] ?? 0);
    }
    if (background) { background.disabled = !hasSource();background.value = transform.background || '#ffffff'; }
  };
  const onInput = event => {
    if (!hasSource()) return;
    const input = event.target;
    if (input === background) {
      setTransform({ background:input.value });
    } else {
      const side = input.dataset.wsSourceExpand;
      const value = Number(input.value);
      if (!['top','bottom','left','right'].includes(side) || input.value === '' || !Number.isFinite(value) || value < 0) return;
      setTransform({ expand:{ ...getTransform().expand, [side]:Math.min(500, Math.round(value)) } });
    }
    sync();requestPreview();scheduleGenerate(320);
  };
  inputs.forEach(input => input.addEventListener('input', onInput));
  background?.addEventListener('input', onInput);
  sync();
  return { sync, dispose() { inputs.forEach(input => input.removeEventListener('input', onInput));background?.removeEventListener('input', onInput); } };
}

// Owns controls only. The bridge owns the immutable source and generation state.
export function attachSourceAdjustmentControls({ root, getTransform, setTransform, requestPreview, scheduleGenerate, hasSource }) {
  const inputs = [...root.querySelectorAll('[data-ws-source-adjust]')];
  const reset = root.querySelector('#ws-source-reset');
  const sync = () => {
    const transform = getTransform();
    for (const input of inputs) {
      const key = input.dataset.wsSourceAdjust;
      const value = transform[key] ?? SOURCE_ADJUSTMENT_DEFAULTS[key] ?? 0;
      input.value = String(value);
      input.disabled = !hasSource();
      const label = root.querySelector(`#ws-source-${key}-value`);
      if (label) label.textContent = formatAdjustmentValue(key, input.value);
    }
    if (reset) reset.disabled = !hasSource();
  };
  const onInput = event => {
    const input = event.target;
    const key = input.dataset.wsSourceAdjust;
    if (!SOURCE_ADJUSTMENT_KEYS.includes(key) || !hasSource()) return;
    setTransform({ [key]: Number(input.value) });
    sync();
    requestPreview();
    scheduleGenerate(320);
  };
  const onReset = () => {
    if (!hasSource()) return;
    setTransform({ ...SOURCE_ADJUSTMENT_DEFAULTS });
    sync();
    requestPreview();
    scheduleGenerate(0);
  };
  inputs.forEach(input => input.addEventListener('input', onInput));
  reset?.addEventListener('click', onReset);
  sync();
  return {
    sync,
    dispose() {
      inputs.forEach(input => input.removeEventListener('input', onInput));
      reset?.removeEventListener('click', onReset);
    },
  };
}
