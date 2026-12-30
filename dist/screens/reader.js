import {
  arabicDigits, categoryProgress, getCount, increment, isComplete, setCount,
} from '../state.js';
import { el, icon, sheet, topBar } from '../dom.js';

const MATCH = { text: '', near: ' (بنحوه)', meaning: ' (بمعناه)' };

function openDetails(item, refs) {
  const graded = refs.filter((ref) => ref.grades);
  const sources = [item.quran, ...refs.map((ref) => `${ref.book} ${ref.number}${MATCH[ref.match]}`)].filter(Boolean);
  const list = (lines) => el('ul', {}, lines.map((line) => el('li', {}, arabicDigits(line))));
  sheet('تفاصيل',
    item.needsReview && el('p', { class: 'mark' }, 'يحتاج إلى مراجعة عالم'),
    el('h3', {}, 'المصدر'), list(sources),
    // Every recorded grading of the narration is listed, so disagreement stays visible.
    graded.length > 0 && el('h3', {}, 'الحكم على الحديث'),
    graded.length > 0 && list(graded.map((ref) =>
      `${ref.book} ${ref.number} — ${ref.grades.map(({ by, grade }) => `${by}: ${grade}`).join(' · ')}`)));
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
// The screen is drawn again on every tap, so the button's fill is animated from its old value.
function celebrate(from) {
  const fill = document.querySelector('#count .fill');
  if (calm.matches) return;
  if (fill) fill.animate([{ transform: `scaleX(${from})` }, { transform: fill.style.transform }], { duration: 220, easing: 'ease-out' });
  document.getElementById('number')?.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
}

function fill(ratio) {
  const node = el('i', { class: 'fill', 'aria-hidden': 'true' });
  node.style.transform = `scaleX(${Math.min(1, ratio)})`;
  return node;
}

// One mark for each dhikr: finished, current, or still to read.
function beads(category, state, index) {
  return el('div', { class: 'beads', 'aria-hidden': 'true' }, category.items.map((entry, i) => {
    const count = getCount(state, category.id, entry.id);
    const done = entry.target === null ? count > 0 : isComplete(count, entry.target);
    return el('i', { class: [done && 'done', i === index && 'here'].filter(Boolean).join(' ') || undefined });
  }));
}

export default function reader(context) {
  const { data, goBack, goHome, goTo, change, announce } = context;
  const { categoryId, itemId } = context.state;
  const category = data.categories.find(({ id }) => id === categoryId);
  const index = category.items.findIndex(({ id }) => id === itemId);
  const entry = category.items[index];
  const item = context.itemsById.get(itemId);
  const refs = entry.refs ?? item.refs ?? [];
  const isNote = item.kind === 'note';
  const count = getCount(context.state, categoryId, itemId);
  const complete = isComplete(count, entry.target);
  const single = category.items.length === 1;

  const step = (offset) => goTo(category.items[(index + offset + category.items.length) % category.items.length].id);
  const finished = () => {
    const free = category.items.some(({ target }) => target === null);
    const box = sheet(`اكتملت ${category.title}`,
      el('p', { class: 'done-mark' }, icon('i-check')),
      el('p', { class: 'done-text' }, free ? 'أتممت كل ما له عدد محدد. بقية الأذكار بلا عدد، فاقرأ منها ما شئت.' : 'أتممت كل الأذكار في هذا القسم.'),
      el('div', { class: 'choices' },
        el('button', { class: 'gold', type: 'button', onclick: () => { box.close(); goHome(); } }, 'الرئيسية'),
        el('button', { class: 'plain', type: 'button', onclick: () => box.close() }, 'متابعة القراءة')));
  };
  const tap = () => {
    if (complete) return;
    const from = entry.target === null ? 0 : count / entry.target;
    let next;
    change((state) => {
      next = increment(state, categoryId, itemId, entry.target);
      return next;
    });
    navigator.vibrate?.(10);
    celebrate(from);
    if (isComplete(getCount(next, categoryId, itemId), entry.target)) {
      const { done, total } = categoryProgress(next, category);
      announce(done === total ? `اكتملت: ${category.title}` : 'اكتمل الذكر');
      navigator.vibrate?.([40, 40, 40]);
      if (done === total) finished();
    }
  };
  const random = () => {
    const others = category.items.filter(({ id }) => id !== itemId);
    goTo(others[Math.floor(Math.random() * others.length)].id);
  };
  const openMenu = () => {
    const run = (action) => () => { box.close(); action(); };
    const box = sheet('خيارات',
      el('div', { class: 'menu' },
        el('button', { id: 'random', type: 'button', disabled: single, onclick: run(random) }, icon('i-shuffle'), 'ذكر عشوائي'),
        el('button', { id: 'reset', type: 'button', disabled: isNote || !count, onclick: run(() => change((state) => setCount(state, categoryId, itemId, 0))) },
          icon('i-reset'), 'تصفير العداد')));
  };
  // Pages turn like an Arabic book: drag to the right for the next dhikr.
  let start = null;
  const swipe = {
    onpointerdown: (event) => {
      const edge = event.clientX < 28 || event.clientX > innerWidth - 28;
      start = event.pointerType === 'touch' && event.isPrimary && !edge ? { x: event.clientX, y: event.clientY } : null;
    },
    onpointerup: (event) => {
      if (!start || single) return;
      const x = event.clientX - start.x;
      const y = event.clientY - start.y;
      start = null;
      if (Math.abs(x) > 56 && Math.abs(x) > Math.abs(y) * 2) step(x > 0 ? 1 : -1);
    },
    onpointercancel: () => { start = null; },
  };

  const bar = topBar(category.title, goBack,
    el('small', { id: 'progress' }, arabicDigits(`${index + 1} من ${category.items.length}`)),
    !single && beads(category, context.state, index));
  bar.classList.add('reading');

  return {
    title: category.title,
    nodes: [
      bar,
      el('article', { class: 'card dhikr', ...swipe }, el('div', { class: 'live' },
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
        entry.target !== null && fill(count / entry.target),
        el('span', { id: 'number' }, arabicDigits(entry.target === null ? count : `${count} / ${entry.target}`)),
        el('span', { id: 'count-label' }, complete ? 'اكتمل' : 'سبّح'), complete && icon('i-check')),
        el('div', { class: 'actions' },
          el('button', { id: 'previous', type: 'button', disabled: single, onclick: () => step(-1) }, 'السابق'),
          el('button', { id: 'menu', type: 'button', 'aria-label': 'خيارات', 'aria-haspopup': 'dialog', onclick: openMenu }, icon('i-dots')),
          el('button', { id: 'next', type: 'button', class: complete ? 'ready' : undefined, disabled: single, onclick: () => step(1) }, 'التالي'))),
    ],
  };
}
