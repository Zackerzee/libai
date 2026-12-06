import { buildRamp } from '../services/color-ramp-service.js?v=20261129-creative-ramp';

const fields = [
  ['hueShift', '色相偏移', -180, 180, 1, 0],
  ['saturation', '彩度', -100, 100, 1, 0],
  ['lightness', '明暗跨度', 1, 50, 1, 12],
  ['strength', '强度', 0, 4, 0.1, 1],
];

export function getRampPreferences(bridge) {
  return bridge.getCreativeWorkspace?.()?.rampPreferences ?? null;
}

export function mountCreativeRampPanel({ host, bridge, getPalette, getBaseId, onChange = () => {} }) {
  const doc = host.ownerDocument;
  const panel = doc.createElement('details');
  panel.className = 'ws-editor-group';
  panel.id = 'ws-creative-ramp';
  const summary = doc.createElement('summary');
  summary.textContent = '色阶设置';
  panel.append(summary);
  const controls = [];
  for (const [side, title] of [['dark', '暗部'], ['light', '亮部']]) {
    const group = doc.createElement('fieldset');
    group.className = 'ws-editor-group';
    const legend = doc.createElement('legend');
    legend.textContent = title;
    group.append(legend);
    for (const [key, label, min, max, step, fallback] of fields) {
      const row = doc.createElement('label');
      row.className = 'ws-source-slider';
      row.append(doc.createTextNode(label));
      const output = doc.createElement('output');
      const input = doc.createElement('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.setAttribute('aria-label', `${title}${label}`);
      input.dataset.rampSide = side;
      input.dataset.rampPreference = key;
      row.append(output, input);
      group.append(row);
      controls.push({ side, key, fallback, input, output });
    }
    panel.append(group);
  }
  const preview = doc.createElement('div');
  preview.className = 'ws-palette-suggestions';
  preview.setAttribute('aria-label', '色阶预览');
  const actions = doc.createElement('div');
  actions.className = 'ws-source-buttons';
  const reset = doc.createElement('button');
  reset.type = 'button';
  reset.textContent = '恢复自动色阶';
  actions.append(reset);
  const status = doc.createElement('p');
  status.className = 'ws-note';
  status.setAttribute('role', 'status');
  panel.append(preview, actions, status);
  host.append(panel);

  function renderPreview() {
    preview.replaceChildren();
    const colors = buildRamp(getPalette?.() || [], getBaseId?.(), { preferences: getRampPreferences(bridge) });
    for (const color of colors) {
      const chip = doc.createElement('span');
      chip.textContent = color.code;
      chip.title = color.code;
      chip.style.backgroundColor = color.hex || `rgb(${color.rgb.join(',')})`;
      const brightness = color.rgb[0] * .2126 + color.rgb[1] * .7152 + color.rgb[2] * .0722;
      chip.style.color = brightness < 128 ? 'var(--ds-color-surface)' : 'var(--ds-color-text)';
      preview.append(chip);
    }
  }
  function render() {
    const preferences = getRampPreferences(bridge);
    for (const { side, key, fallback, input, output } of controls) {
      const value = preferences?.[side]?.[key] ?? fallback;
      input.value = String(value);
      output.value = String(value);
      input.disabled = !bridge.setCreativeWorkspace;
    }
    reset.disabled = !preferences;
    renderPreview();
  }
  function persist(preferences) {
    try {
      bridge.setCreativeWorkspace({ ...bridge.getCreativeWorkspace(), rampPreferences: preferences });
      status.textContent = '';
      render();
      onChange();
    } catch (error) {
      status.textContent = error.message || '色阶设置未能保存';
      render();
    }
  }
  for (const { side, key, input } of controls) {
    input.addEventListener('input', () => {
      const preferences = { dark: {}, light: {}, ...getRampPreferences(bridge) };
      persist({ ...preferences, [side]: { ...preferences[side], [key]: Number(input.value) } });
    });
  }
  reset.addEventListener('click', () => persist(null));
  panel.addEventListener('toggle', () => { if (panel.open) render(); });
  render();
  return { panel, render, destroy() { panel.remove(); } };
}
