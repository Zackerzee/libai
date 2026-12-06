// Presentation only: preserve border geometry, native controls and existing events.
const marker = 'ws-dashed-frame';
const sides = ['Top', 'Right', 'Bottom', 'Left'];
const variable = (side) => `--ws-frame-${side.toLowerCase()}`;
const excluded = 'svg, svg *, canvas, img, video, audio, input[type="range"]';

export function frameWidths(style) {
  return sides.map((side) => {
    const width = Number.parseFloat(style[`border${side}Width`]);
    return !['none', 'hidden'].includes(style[`border${side}Style`]) && width > 0 ? `${width}px` : '0px';
  });
}

export function mountDashedFrames(root) {
  const doc = root.ownerDocument || root;
  const win = doc.defaultView;
  const host = root.documentElement || root;
  const records = new Map();
  const pending = new Map();
  const signature = (el) => `${el.getAttribute('class') || ''}\n${el.getAttribute('style') || ''}`;
  let frame = null;
  let destroyed = false;
  const removedRoots = new Set();
  host.classList.add('ws-dashed-frames');

  function restore(el, record) {
    el.classList.remove(marker);
    for (const side of sides) {
      const previous = record.previous.get(variable(side));
      if (previous.value) el.style.setProperty(variable(side), previous.value, previous.priority);
      else el.style.removeProperty(variable(side));
    }
  }
  function inspect(el) {
    if (!el?.matches || el.matches(excluded)) return;
    const existing = records.get(el);
    if (existing && signature(el) === existing.signature) return;
    // Remove only our marker while reading authored geometry, never the user's styles.
    if (existing) el.classList.remove(marker);
    const widths = frameWidths(win.getComputedStyle(el));
    if (widths.every((width) => width === '0px')) {
      if (existing) { restore(el, existing); records.delete(el); }
      return;
    }
    const record = existing || { previous: new Map(sides.map((side) => [variable(side), {
      value: el.style.getPropertyValue(variable(side)), priority: el.style.getPropertyPriority(variable(side)),
    }])) };
    sides.forEach((side, index) => el.style.setProperty(variable(side), widths[index]));
    el.classList.add(marker);
    record.signature = signature(el);
    records.set(el, record);
  }
  function scan(node) {
    inspect(node);
    node.querySelectorAll?.('*').forEach(inspect);
  }
  function refresh(node = host) { if (!destroyed) scan(node); }
  function flush() {
    frame = null;
    if (destroyed) return;
    for (const [node, subtree] of pending) {
      if (node.isConnected === false) continue;
      if (subtree) scan(node); else inspect(node);
    }
    pending.clear();
    for (const node of removedRoots) {
      for (const el of [node, ...(node.querySelectorAll?.('*') || [])]) {
        const record = records.get(el);
        if (record && !host.contains(el)) { restore(el, record); records.delete(el); }
      }
    }
    removedRoots.clear();
  }
  // Map coalesces repeated changes. No per-frame polling and no whole-tree scans
  // for canvas/palette text updates or unrelated existing-node attribute writes.
  function queue(node, subtree) { pending.set(node, pending.get(node) || subtree); }
  refresh();
  const observer = win.MutationObserver ? new win.MutationObserver((mutations) => {
    let removed = false;
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        for (const node of mutation.addedNodes) if (node.nodeType === 1) queue(node, true);
        for (const node of mutation.removedNodes) if (node.nodeType === 1) { removedRoots.add(node); removed = true; }
      } else if (mutation.type === 'attributes') {
        const el = mutation.target;
        if (records.get(el)?.signature !== signature(el)) queue(el, false);
      }
    }
    if ((pending.size || removed) && frame === null) frame = win.requestAnimationFrame(flush);
  }) : null;
  observer?.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
  return {
    refresh,
    destroy() {
      destroyed = true;
      observer?.disconnect();
      if (frame !== null) win.cancelAnimationFrame(frame);
      pending.clear();
      removedRoots.clear();
      for (const [el, record] of records) restore(el, record);
      records.clear();
      host.classList.remove('ws-dashed-frames');
    },
  };
}
