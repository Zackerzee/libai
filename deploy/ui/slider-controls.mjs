// Presentation adapter only: original range events remain the state authority.
export function sliderNumber(value, range) {
  if (String(value).trim() === '' || !Number.isFinite(Number(value))) return null;
  const min = range.min === '' ? 0 : Number(range.min);
  const max = range.max === '' ? 100 : Number(range.max);
  const step = range.step === 'any' ? 0 : Number(range.step || 1);
  let next = Math.max(min, Math.min(max, Number(value)));
  if (step > 0) next = min + Math.round((next - min) / step) * step;
  return Math.max(min, Math.min(max, Number(next.toFixed(10))));
}

export function syncSlider(range, number, preserveDraft = false) {
  const min = range.min === '' ? 0 : Number(range.min);
  const max = range.max === '' ? 100 : Number(range.max);
  const progress = max > min ? Math.max(0, Math.min(100, (Number(range.value) - min) / (max - min) * 100)) : 0;
  const fill = `${progress}%`;
  if (range.style.getPropertyValue('--ws-slider-fill') !== fill) range.style.setProperty('--ws-slider-fill', fill);
  if (!number) return;
  for (const key of ['min', 'max', 'step', 'disabled']) if (number[key] !== range[key]) number[key] = range[key];
  if (!preserveDraft && number.value !== range.value) number.value = range.value;
}

export function mountSliderControls(root) {
  const doc = root.ownerDocument || root;
  const win = doc.defaultView;
  const records = new Map();
  function enhance(range) {
    if (records.has(range)) return;
    range.classList.add('ws-unified-slider');
    const custom = range.dataset.wsSliderCustom === 'true';
    let number = null;
    let created = false;
    let wrapper = null;
    let editing = false;
    let dirty = false;
    const listeners = [];
    if (!custom) {
      const next = range.nextElementSibling;
      const prev = range.previousElementSibling;
      number = [next, prev].find((el) => el?.matches('input[type="number"]') &&
        ['min', 'max', 'step'].every((key) => (el[key] || (key === 'step' ? '1' : '')) === (range[key] || (key === 'step' ? '1' : '')))) || null;
      if (!number) {
        number = doc.createElement('input');
        number.type = 'number';
        number.setAttribute('aria-label', `${range.getAttribute('aria-label') || range.closest('label')?.textContent.trim().slice(0, 30) || '参数'}数值`);
        range.insertAdjacentElement('afterend', number);
        created = true;
        if (!range.parentElement?.matches('.sl-range-row, .ws-source-slider')) {
          wrapper = doc.createElement('span');
          wrapper.classList.add('ws-slider-inline');
          range.insertAdjacentElement('beforebegin', wrapper);
          wrapper.append(range, number);
        }
      }
      number.classList.add('ws-slider-number');
      range.parentElement?.classList.add('ws-slider-control-host');
    }
    const sync = () => syncSlider(range, number, editing);
    const on = (el, name, fn) => { el.addEventListener(name, fn); listeners.push(() => el.removeEventListener(name, fn)); };
    on(range, 'input', sync);
    on(range, 'change', sync);
    if (created) {
      const send = (type) => {
        editing = type === 'input';
        dirty = editing;
        const value = sliderNumber(number.value, range);
        if (value === null) { if (type === 'change') sync(); return; }
        range.value = String(value);
        range.dispatchEvent(new win.Event(type, { bubbles: true }));
        sync();
      };
      on(number, 'input', () => send('input'));
      on(number, 'change', () => send('change'));
      on(number, 'blur', () => { if (dirty) send('change'); else { editing = false; sync(); } });
    }
    // Property writes do not trigger mutation observers; preserve the native setter.
    const own = Object.getOwnPropertyDescriptor(range, 'value');
    let proto = range;
    let descriptor;
    while (proto && !descriptor) { proto = Object.getPrototypeOf(proto); descriptor = proto && Object.getOwnPropertyDescriptor(proto, 'value'); }
    if (!own && descriptor?.get && descriptor?.set) Object.defineProperty(range, 'value', {
      configurable: true,
      get() { return descriptor.get.call(this); },
      set(value) { descriptor.set.call(this, value); sync(); },
    });
    records.set(range, { number, created, wrapper, sync, listeners, intercepted: !own && !!descriptor?.set });
    sync();
  }
  function refresh() {
    if (root.matches?.('input[type="range"]')) enhance(root);
    root.querySelectorAll('input[type="range"]').forEach(enhance);
    for (const [range, record] of records) {
      if (!root.contains(range)) { dispose(range, record); records.delete(range); }
      else record.sync();
    }
  }
  function dispose(range, record) {
    record.listeners.forEach((off) => off());
    if (record.intercepted) delete range.value;
    if (record.created) record.number.remove();
    else record.number?.classList.remove('ws-slider-number');
    range.classList.remove('ws-unified-slider');
    range.style.removeProperty('--ws-slider-fill');
    if (record.wrapper) { record.wrapper.insertAdjacentElement('beforebegin', range); record.wrapper.remove(); }
    if (!range.parentElement?.querySelector('.ws-unified-slider')) range.parentElement?.classList.remove('ws-slider-control-host');
  }
  refresh();
  const observer = win.MutationObserver ? new win.MutationObserver((mutations) => {
    // Canvas/palette text updates are frequent and unrelated; only inspect added controls.
    for (const mutation of mutations) {
      if (mutation.type === 'attributes') {
        const record = records.get(mutation.target);
        if (record) record.sync();
      } else {
        for (const node of mutation.addedNodes) {
          if (node.matches?.('input[type="range"]')) enhance(node);
          node.querySelectorAll?.('input[type="range"]').forEach(enhance);
        }
        for (const node of mutation.removedNodes) {
          const removed = [node, ...(node.querySelectorAll?.('input[type="range"]') || [])];
          for (const range of removed) {
            const record = records.get(range);
            if (record && !root.contains(range)) { dispose(range, record); records.delete(range); }
          }
        }
      }
    }
  }) : null;
  observer?.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['min', 'max', 'step', 'disabled', 'value'] });
  return { refresh, destroy() { observer?.disconnect(); for (const [range, record] of records) dispose(range, record); records.clear(); } };
}
