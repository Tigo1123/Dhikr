import {
  arabicDigits, categoryProgress, getCount, increment, isComplete, setCount,
} from '../state.js';
import { el, icon, meter, topBar } from '../dom.js';

const MATCH = { text: '', near: ' (بنحوه)', meaning: ' (بمعناه)' };

function openDetails(item, refs) {
  const graded = refs.filter((ref) => ref.grades);
  const sources = [item.quran, ...refs.map((ref) => `${ref.book} ${ref.number}${MATCH[ref.match]}`)].filter(Boolean);
  const list = (lines) => el('ul', {}, lines.map((line) => el('li', {}, arabicDigits(line))));
  const dialog = el('dialog', { 'aria-labelledby': 'sheet-title', onclose: () => dialog.remove() },
    el('div', { class: 'sheet-head' }, el('h2', { id: 'sheet-title' }, 'تفاصيل'),
      el('button', { type: 'button', 'aria-label': 'إغلاق', onclick: () => dialog.close() }, icon('i-close'))),
    item.needsReview && el('p', { class: 'mark' }, 'يحتاج إلى مراجعة عالم'),
    el('h3', {}, 'المصدر'), list(sources),
    // Every recorded grading of the narration is listed, so disagreement stays visible.
    graded.length > 0 && el('h3', {}, 'الحكم على الحديث'),
    graded.length > 0 && list(graded.map((ref) =>
      `${ref.book} ${ref.number} — ${ref.grades.map(({ by, grade }) => `${by}: ${grade}`).join(' · ')}`)));
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
}

export default function reader(context) {
  const { data, goBack, goTo, change, announce } = context;
  const { categoryId, itemId } = context.state;
  const category = data.categories.find(({ id }) => id === categoryId);
  const index = category.items.findIndex(({ id }) => id === itemId);
  const entry = category.items[index];
  const item = context.itemsById.get(itemId);
  const refs = entry.refs ?? item.refs ?? [];
  const isNote = item.kind === 'note';
  const count = getCount(context.state, categoryId, itemId);
  const complete = isComplete(count, entry.target);
  const progress = categoryProgress(context.state, category);
  const single = category.items.length === 1;

  const step = (offset) => goTo(category.items[(index + offset + category.items.length) % category.items.length].id);
  const tap = () => {
    if (complete) return;
    let next;
    change((state) => {
      next = increment(state, categoryId, itemId, entry.target);
      return next;
    });
    navigator.vibrate?.(10);
    if (isComplete(getCount(next, categoryId, itemId), entry.target)) {
      const { done, total } = categoryProgress(next, category);
      announce(done === total ? `اكتملت: ${category.title}` : 'اكتمل الذكر');
      navigator.vibrate?.([40, 40, 40]);
    }
  };
  const random = () => {
    const others = category.items.filter(({ id }) => id !== itemId);
    goTo(others[Math.floor(Math.random() * others.length)].id);
  };
  const action = (id, label, onclick, disabled, name) =>
    el('button', { id, type: 'button', onclick, disabled, 'aria-label': name }, label);

  const position = `${index + 1} من ${category.items.length}`;
  const status = progress.total ? `${position} · اكتمل ${progress.done} من ${progress.total}` : position;
  const bar = topBar(category.title, goBack,
    el('small', { id: 'progress' }, arabicDigits(status)), progress.total > 0 && meter(progress));
  bar.classList.add('reading');

  return {
    title: category.title,
    nodes: [
      bar,
      el('article', { class: 'card dhikr' }, el('div', { class: 'live' },
        isNote && el('p', { class: 'tag' }, 'ملاحظة'),
        el('p', { class: 'phrase', id: 'phrase' }, item.text),
        item.needsReview && el('p', { class: 'mark', id: 'review' }, 'يحتاج إلى مراجعة عالم'),
        !item.needsReview && refs.some((ref) => ref.grades) &&
          el('p', { class: 'mark', id: 'weak' }, 'ضعّف بعض أهل العلم رواية من رواياته')),
      el('button', { class: 'details', id: 'details', type: 'button', onclick: () => openDetails(item, refs) },
        'المصدر والتفاصيل')),
      el('div', { class: 'controls' },
        !isNote && el('button', {
          id: 'count', type: 'button', class: complete ? 'complete' : undefined, 'aria-disabled': String(complete),
          'aria-label': arabicDigits(`${complete ? 'اكتمل' : 'سبّح'}، ${count}${entry.target === null ? '' : ` من ${entry.target}`}`),
          onclick: tap,
        },
        el('span', { id: 'number' }, arabicDigits(entry.target === null ? count : `${count} / ${entry.target}`)),
        el('span', { id: 'count-label' }, complete ? 'اكتمل' : 'سبّح'), complete && icon('i-check')),
        el('div', { class: 'actions' },
          action('previous', 'السابق', () => step(-1), single),
          action('random', 'عشوائي', random, single, 'ذكر عشوائي'),
          action('reset', 'تصفير', () => change((state) => setCount(state, categoryId, itemId, 0)), isNote || !count, 'صفّر العداد'),
          action('next', 'التالي', () => step(1), single))),
    ],
  };
}
