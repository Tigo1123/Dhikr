import { arabicDigits, categoryProgress } from '../state.js';
import { GROUPS, searchCategories } from '../groups.js';
import { el, icon, topBar } from '../dom.js';

// Kept while the app is open, so going back returns to the same place.
let query = '';
const opened = new Set(['day']);

export default function more({ data, state, goBack }) {
  const byId = new Map(data.categories.map((category) => [category.id, category]));
  const row = (category) => {
    const { done, total } = categoryProgress(state, category);
    return el('li', {}, el('a', { class: 'row', href: `#/read/${category.id}` },
      el('span', {}, category.title),
      done > 0 && el('small', {}, arabicDigits(done === total ? 'اكتمل' : `${done} من ${total}`)),
      icon('i-forward')));
  };
  const groups = GROUPS.map(({ id, title, icon: name, items }) => {
    const shown = items.map((item) => byId.get(item)).filter(Boolean);
    if (!shown.length) return null;
    const box = el('details', { class: 'card group', open: opened.has(id) },
      el('summary', {}, el('span', { class: 'badge' }, icon(name)), el('strong', {}, title),
        el('small', {}, arabicDigits(shown.length)), icon('i-down')),
      el('ul', { class: 'list' }, shown.map(row)));
    box.addEventListener('toggle', () => { if (box.open) opened.add(id); else opened.delete(id); });
    return box;
  }).filter(Boolean);
  const all = el('div', { class: 'groups' }, groups);
  const results = el('ul', { class: 'card list' });
  const note = el('p', { class: 'muted', role: 'status' });
  const search = () => {
    const searching = Boolean(query.trim());
    const found = searching ? searchCategories(data, query) : [];
    all.hidden = searching;
    results.hidden = !found.length;
    results.replaceChildren(...found.map(row));
    note.hidden = !searching;
    note.textContent = found.length ? arabicDigits(`عدد النتائج: ${found.length}`) : 'لا توجد نتائج. جرّب كلمة أقصر، مثل «سفر» أو «نوم».';
  };
  const input = el('input', {
    id: 'find', type: 'search', autocomplete: 'off', enterkeyhint: 'search', placeholder: 'ابحث عن ذكر أو دعاء',
    'aria-label': 'ابحث عن ذكر أو دعاء', oninput: () => { query = input.value; search(); },
  });
  input.value = query;
  search();
  return {
    title: 'كل الأذكار والأدعية',
    nodes: [
      topBar('كل الأذكار والأدعية', goBack),
      el('div', { class: 'body' }, el('div', { class: 'find' }, icon('i-search'), input), note, results, all),
    ],
  };
}
