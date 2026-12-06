// Visible shortcuts forward to the original delegated controls. No generation
// state or parameter defaults are owned by this presentation adapter.
export const GENERATION_SHORTCUTS = Object.freeze([
  ['background', 'keep', '保留背景', 'M4 4h16v16H4zM4 12h16M12 4v16'],
  ['background', 'transparent', '保留原图透明区域', 'M4 4h16v16H4zM4 4l16 16M4 20L20 4'],
  ['background', 'auto', '自动移除纯色背景', 'M4 16l9-9 4 4-9 9H4zM16 3v4M14 5h4M20 9v4M18 11h4'],
  ['strategy', 'balanced', '平衡', 'M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6zM8 21h8'],
  ['strategy', 'closest', '最接近原图', 'M3 5h18v14H3zM3 16l6-6 4 4 3-3 5 5M16 8h.01'],
  ['strategy', 'fewest', '最少颜色拼豆', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
]);

// A restored project may carry the previous 3/7-level setting. Normalize only
// that configuration transition, never a repaint or an already-customized
// five-level ramp. The caller retains the existing change handler as owner.
export function bindFiveLevelRamp({ getSize, subscribe, normalize }) {
  let normalizing = false;
  const sync = () => {
    if (normalizing || getSize() === 5) return;
    normalizing = true;
    try { normalize(); } finally { normalizing = false; }
  };
  const unsubscribe = subscribe(sync);
  sync();
  return { destroy: () => unsubscribe() };
}

export function bindGenerationShortcut(button, original) {
  const sync = () => {
    const selected = original.classList.contains('is-active');
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = original.disabled;
  };
  const click = () => { original.click(); sync(); };
  button.addEventListener('click', click);
  sync();
  return { sync, destroy: () => button.removeEventListener('click', click) };
}

export function mountGenerationToolbar({ host, root, backgroundRoot, document, MutationObserver }) {
  const bar = document.createElement('div');
  bar.className = 'ws-generation-shortcuts';
  bar.setAttribute('aria-label', '背景处理与生成目标');
  const bindings = [];
  for (const group of ['background', 'strategy']) {
    const section = document.createElement('div');
    section.className = 'ws-generation-shortcut-group';
    section.setAttribute('role', 'group');
    section.setAttribute('aria-label', group === 'background' ? '背景处理' : '生成目标');
    for (const [kind, value, label, path] of GENERATION_SHORTCUTS.filter(item => item[0] === group)) {
      const original = (kind === 'background' ? backgroundRoot : root)?.querySelector(`[data-${kind === 'background' ? 'bg-mode' : 'strategy'}="${value}"]`);
      if (!original) continue;
      const button = document.createElement('button');
      button.type = 'button'; button.title = label;
      button.setAttribute('aria-label', label);
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
      section.append(button);
      bindings.push(bindGenerationShortcut(button, original));
    }
    bar.append(section);
  }
  host.append(bar);
  const observer = new MutationObserver(() => bindings.forEach(binding => binding.sync()));
  for (const node of [root, backgroundRoot].filter(Boolean)) observer.observe(node, {subtree: true, attributes: true, attributeFilter: ['class', 'disabled']});
  return { destroy() { observer.disconnect(); bindings.forEach(binding => binding.destroy()); bar.remove(); } };
}
