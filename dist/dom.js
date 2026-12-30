// Small helpers for building the page. Text is always set as text, never HTML.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export function icon(name, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${name}`);
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

export const back = (goBack) => el('button',
  { class: 'back', type: 'button', 'aria-label': 'رجوع', onclick: goBack }, icon('i-back'));

export function choices(legend, name, options, current, onPick) {
  return el('fieldset', { class: 'card pad' }, el('legend', { class: 'sr' }, legend),
    el('p', { 'aria-hidden': 'true' }, el('strong', {}, legend)),
    el('div', { class: 'choices' }, options.map(([value, label]) => el('label', {},
      el('input', { type: 'radio', id: `${name}-${value}`, name, value, checked: value === current, onchange: () => onPick(value) }),
      el('span', {}, label)))));
}

export function meter({ done, total }) {
  const bar = el('i');
  bar.style.width = `${total ? (done / total) * 100 : 0}%`;
  return el('div', { class: 'meter', 'aria-hidden': 'true' }, bar);
}

// A panel that slides up from the bottom. Returns the dialog so buttons can close it.
export function sheet(title, ...children) {
  const dialog = el('dialog', { 'aria-labelledby': 'sheet-title', onclose: () => dialog.remove() },
    el('div', { class: 'sheet-head' }, el('h2', { id: 'sheet-title' }, title),
      el('button', { type: 'button', 'aria-label': 'إغلاق', onclick: () => dialog.close() }, icon('i-close'))),
    ...children);
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export const heading = (text) => el('h1', { tabindex: '-1' }, text);

export const topBar = (title, goBack, ...rest) => el('header', { class: 'bar' },
  back(goBack), heading(title), ...rest);
