import { arabicDigits, categoryProgress } from '../state.js';
import { el, icon, topBar } from '../dom.js';

const ICONS = { morning: 'i-sun', evening: 'i-moon', sleep: 'i-moon', tasbih: 'i-beads' };

export default function more({ data, state, goBack }) {
  const rows = data.categories.map((category) => {
    const { done, total } = categoryProgress(state, category);
    return el('li', {}, el('a', { class: 'row', href: `#/read/${category.id}` },
      icon(ICONS[category.id] ?? 'i-star'), el('span', {}, category.title),
      done > 0 && el('small', {}, arabicDigits(done === total ? 'اكتمل' : `${done} من ${total}`)),
      icon('i-forward')));
  });
  return {
    title: 'المزيد',
    nodes: [
      topBar('المزيد', goBack),
      el('div', { class: 'body' },
        el('h2', { class: 'section' }, 'المزيد من الأذكار والأدعية'),
        el('ul', { class: 'card list' }, rows)),
    ],
  };
}
