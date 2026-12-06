/** Presentation-only disclosure. Existing controls, values and listeners stay in place. */
export function attachSectionDisclosures(root, options = {}) {
  const selector = '.ws-step-card,.ws-summary-picker,.sl-panel-section,.ws-editor-group,.ws-disclosure-group,.ws-panel';
  const records = new Map(), memory = new Map(), groups = new Set();
  const prefix = options.keyPrefix || 'libms:section:';
  let storage = options.storage, disposed = false, scheduled = false;
  if (storage === undefined) { try { storage = root.ownerDocument.defaultView?.localStorage; } catch {} }
  const headingFor = section => {
    const headings = section.querySelectorAll('h2,h3,h4,.ws-section-title');
    for (const heading of headings) {
      if (section.matches('.ws-panel') && heading.parentElement !== section) continue;
      if (heading.closest(selector) === section && !heading.closest('details')) {
        let header = heading;
        while (header.parentElement !== section && header.parentElement) header = header.parentElement;
        if (header !== section) return {heading, header};
      }
    }
    return null;
  };
  function refresh() {
    if (disposed) return;
    // Split only real, direct sibling headings. Move existing nodes, never clone controls.
    for (const container of root.querySelectorAll('.sl-panel-section,.ws-panel')) {
      if (container.closest('details') || container.getAttribute('data-ws-no-disclosure') !== null) continue;
      const children = [...container.childNodes];
      const headings = children.filter(node => node.nodeType === 1 && !node.hidden &&
        (node.matches('.ws-section-title') || (node.matches('.sl-section-heading') && node.querySelectorAll('h3').length)));
      if (headings.length < 2) continue;
      const old = records.get(container); if (old) { old.cleanup(); records.delete(container); }
      for (const heading of headings) {
        const group = root.ownerDocument.createElement('div');
        group.classList.add('ws-disclosure-group');
        container.insertBefore(group,heading);
        let node = heading;
        while (node) {
          const next = node.nextSibling; group.append(node);
          if (!next || headings.includes(next)) break;
          node = next;
        }
        groups.add(group);
      }
    }
    for (const [section, record] of records) if (!root.contains(section) || !section.contains(record.button)) {
      record.cleanup(); records.delete(section);
    }
    for (const group of groups) if (!root.contains(group)) groups.delete(group);
    const candidates = [...root.querySelectorAll(selector)];
    const occurrences = new Map();
    for (const section of candidates) {
      if (section.closest('details') || section.getAttribute('data-ws-no-disclosure') !== null) continue;
      const existing = records.get(section);
      if (existing) { occurrences.set(existing.base, (occurrences.get(existing.base) || 0) + 1); continue; }
      const found = headingFor(section); if (!found) continue;
      const {heading,header} = found;
      const label = heading.textContent.trim(); if (!label) continue;
      const parent = section.parentElement?.closest(selector);
      const scope = parent?.getAttribute('data-ws-section-key') || root.id || root.getAttribute('aria-label') || 'sidebar';
      const base = `${scope}/${section.id || section.getAttribute('data-ws-step') || label}`;
      const ordinal = occurrences.get(base) || 0; occurrences.set(base,ordinal + 1);
      const key = `${base}#${ordinal}`;
      let expanded = memory.get(key);
      if (expanded === undefined) {
        const defaultExpanded = section.getAttribute('data-ws-default-collapsed') === null;
        try {
          const saved = storage?.getItem(prefix + key);
          expanded = saved == null ? defaultExpanded : saved !== 'closed';
        } catch { expanded = defaultExpanded; }
      }
      const button = root.ownerDocument.createElement('button');
      button.type = 'button'; button.className = 'ws-section-toggle';
      button.setAttribute('data-ws-section-toggle','');
      const svg = root.ownerDocument.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 16 16'); svg.setAttribute('aria-hidden','true');
      const path = root.ownerDocument.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d','M6 3l5 5-5 5'); path.setAttribute('fill','none');
      path.setAttribute('stroke','currentColor'); path.setAttribute('stroke-width','1.5');
      svg.append(path); button.append(svg); heading.prepend(button);
      header.classList.add('ws-fold-header'); section.classList.add('ws-foldable');
      section.setAttribute('data-ws-section-key',key);
      const render = () => {
        section.classList.toggle('is-section-collapsed',!expanded);
        button.setAttribute('aria-expanded',String(expanded));
        button.setAttribute('aria-label',`${expanded ? '收起' : '展开'}${label}`);
        memory.set(key,expanded);
      };
      const toggle = () => {
        expanded = !expanded; render();
        try { storage?.setItem(prefix + key,expanded ? 'open' : 'closed'); } catch {}
        options.onToggle?.({section,expanded});
      };
      const click = event => { event.stopPropagation(); toggle(); };
      const headerClick = event => {
        if (event.target.closest('button,input,select,textarea,a,label,[role="button"]')) return;
        event.stopImmediatePropagation(); toggle();
      };
      button.addEventListener('click',click);
      heading.addEventListener('click',headerClick,true);
      records.set(section,{button,base,cleanup(){button.removeEventListener('click',click);heading.removeEventListener('click',headerClick,true);button.remove();header.classList.remove('ws-fold-header');section.classList.remove('ws-foldable','is-section-collapsed');section.removeAttribute('data-ws-section-key');}});
      render();
    }
  }
  const Observer = options.MutationObserver ?? root.ownerDocument.defaultView?.MutationObserver;
  const observer = Observer ? new Observer((mutations = []) => {
    // Numeric readouts replace text nodes frequently; they cannot add/remove sections.
    if (!mutations.some(mutation => [...mutation.addedNodes, ...mutation.removedNodes].some(node => node.nodeType === 1))) return;
    if (disposed || scheduled) return; scheduled = true;
    queueMicrotask(() => { scheduled = false; refresh(); });
  }) : null;
  refresh(); observer?.observe(root,{childList:true,subtree:true});
  return {refresh,destroy(){disposed=true;observer?.disconnect();for(const record of records.values())record.cleanup();records.clear();for(const group of groups){const parent=group.parentElement;if(parent){for(const node of [...group.childNodes])parent.insertBefore(node,group);group.remove();}}groups.clear();}};
}
