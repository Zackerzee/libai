/** Presentation only: move existing controls, retaining their values and listeners. */
export function compactInspector(root) {
  if (!root || root.classList.contains('ws-compact-inspector')) return {destroy(){}};
  const undo = [];
  const attr = (node, key, value) => {
    if (!node) return;
    const before = node.getAttribute(key);
    undo.push(() => before === null ? node.removeAttribute(key) : node.setAttribute(key, before));
    if (value === null) node.removeAttribute(key); else node.setAttribute(key, value);
  };
  const addClass = (node, name) => {
    if (!node.classList.contains(name)) { node.classList.add(name); undo.push(() => node.classList.remove(name)); }
  };
  const move = (node, destination) => {
    const parent = node.parentElement, next = node.nextSibling;
    undo.push(() => parent.insertBefore(node, next?.parentElement === parent ? next : null));
    destination.append(node);
  };
  const detailsFor = (parent, className, text, before = null) => {
    const details = root.ownerDocument.createElement('details');details.className = className;
    const summary = root.ownerDocument.createElement('summary');summary.textContent = text;details.append(summary);
    parent.insertBefore(details, before);undo.push(() => details.remove());return details;
  };
  addClass(root, 'ws-compact-inspector');
  for (const step of ['8', '6']) attr(root.querySelector(`[data-ws-step="${step}"]`), 'data-ws-default-collapsed', '');
  const advanced = root.querySelector('[data-ws-step="8"]');
  if (advanced) {
    const title = advanced.querySelector('h2');
    if (title?.lastChild) { const text = title.lastChild, before = text.textContent;undo.push(() => {text.textContent = before;});text.textContent = '结构与高级'; }
    // One collapse per main card, not nested collapse controls around the same settings.
    attr(advanced, 'data-ws-no-disclosure', null);
  }
  const source = root.querySelector('[data-ws-inspector="source"]');
  attr(source, 'data-ws-no-disclosure', '');
  const preview = source?.querySelector('#ws-source-preview');
  if (preview && !preview.closest('details')) {
    const details = detailsFor(source, 'ws-compact-source-preview', '处理后预览', preview);
    move(preview, details);
    const readout = source.querySelector('#ws-source-size');
    if (readout) move(readout, details);
  }
  for (const heading of source?.querySelectorAll('.ws-section-title') || []) {
    if (['画面调整', '处理后预览'].includes(heading.textContent.trim())) addClass(heading, 'ws-compact-redundant-heading');
  }
  const diagnosis = root.querySelector('#ws-check-tools');
  if (diagnosis && !diagnosis.querySelector('.ws-diagnostic-filters')) {
    const details = detailsFor(diagnosis, 'ws-diagnostic-filters', '诊断筛选');
    for (const id of ['ws-diagnostic-category', 'ws-diagnostic-severity', 'ws-tiny-threshold']) {
      const field = diagnosis.querySelector(`#${id}`)?.closest('label');
      if (field && !field.hidden && !field.classList.contains('ws-retired-controls')) move(field, details);
    }
  }
  // Descriptions remain discoverable without occupying a second line per control.
  let help;
  for (const setting of root.querySelectorAll('.sl-range-setting,.sl-switch-row')) {
    const description = setting.querySelector('small')?.textContent?.trim();
    const input = setting.querySelector('input');
    if (description && input) {
      if (!input.title) attr(input, 'title', description);
      if (!input.getAttribute('aria-description')) attr(input, 'aria-description', description);
      if (advanced?.contains(setting) && !setting.closest('[hidden],.ws-retired-controls')) {
        help ||= detailsFor(advanced.querySelector('.ws-step-content') || advanced, 'ws-compact-help', '参数说明');
        const line = root.ownerDocument.createElement('p');
        line.textContent = `${setting.querySelector('strong')?.textContent || ''}：${description}`;
        help.append(line);
      }
    }
  }
  let destroyed = false;
  return {destroy(){if(destroyed)return;destroyed=true;for(const restore of undo.reverse())restore();}};
}
