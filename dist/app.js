import {
  STATE_KEY, LEGACY_KEY, arabicDigits, categoryProgress, getCount, increment,
  isComplete, msUntilMidnight, restoreState, rollOver, setCount,
  visibleData,
} from './state.js';

const byId = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'category', 'progress', 'reader', 'kind', 'phrase', 'source', 'review', 'grading', 'count',
  'count-label', 'number', 'done', 'previous', 'next', 'random', 'reset', 'status',
  'retry', 'controls', 'update', 'install',
].map((id) => [id, byId(id)]));

let data;
let itemsById;
let state;
let midnightTimer;

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function save() {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {}
}

const currentCategory = () => data.categories.find((entry) => entry.id === state.categoryId);
const currentEntry = () => currentCategory().items.find((entry) => entry.id === state.itemId);

function sourceText(item) {
  const suffix = { text: '', near: ' (بنحوه)', meaning: ' (بمعناه)' };
  const refs = (item.refs ?? []).map((ref) => `${ref.book} ${ref.number}${suffix[ref.match]}`);
  const parts = item.quran ? [item.quran, ...refs] : refs;
  return parts.length ? arabicDigits(parts.join(' · ')) : 'لم يُوثَّق المرجع بعد';
}

// Shown only where at least one scholar graded the cited narration weak. Every
// recorded grading of that narration is listed, so disagreement stays visible.
function gradingLines(item) {
  return (item.refs ?? []).filter((ref) => ref.grades).map((ref) => {
    const line = document.createElement('li');
    const grades = ref.grades.map(({ by, grade }) => `${by}: ${grade}`).join(' · ');
    line.textContent = arabicDigits(`${ref.book} ${ref.number} — ${grades}`);
    return line;
  });
}

function renderCount() {
  const category = currentCategory();
  const entry = currentEntry();
  const isNote = itemsById.get(entry.id).kind === 'note';
  const count = getCount(state, category.id, entry.id);
  const complete = isComplete(count, entry.target);
  ui.count.hidden = isNote;
  ui.reset.disabled = isNote;
  ui.count.classList.toggle('complete', complete);
  ui.count.setAttribute('aria-disabled', String(complete));
  ui.number.textContent = arabicDigits(entry.target === null ? count : `${count} / ${entry.target}`);
  ui['count-label'].textContent = complete ? 'اكتمل ✓' : 'سبّح';
  ui.count.setAttribute('aria-label', arabicDigits(
    `${complete ? 'اكتمل' : 'سبّح'}، ${count}${entry.target === null ? '' : ` من ${entry.target}`}`));
  const position = category.items.indexOf(entry) + 1;
  const { done, total } = categoryProgress(state, category);
  ui.progress.textContent = arabicDigits(
    `${position} من ${category.items.length}${total ? ` · اكتمل ${done} من ${total}` : ''}`);
}

function render() {
  const entry = currentEntry();
  const item = itemsById.get(entry.id);
  ui.category.value = state.categoryId;
  ui.kind.hidden = item.kind !== 'note';
  ui.phrase.textContent = item.text;
  ui.source.textContent = sourceText(item);
  ui.review.hidden = !item.needsReview;
  const grading = gradingLines(item);
  ui.grading.hidden = !grading.length;
  ui.grading.querySelector('ul').replaceChildren(...grading);
  ui.done.textContent = '';
  ui.reader.scrollTop = 0;
  renderCount();
}

function goTo(categoryId, itemId) {
  state = { ...rollOver(state, new Date()), categoryId, itemId };
  save();
  render();
}

function step(offset) {
  const { id, items } = currentCategory();
  const index = items.findIndex((entry) => entry.id === state.itemId);
  goTo(id, items[(index + offset + items.length) % items.length].id);
}

function checkDay() {
  if (!state) return;
  const next = rollOver(state, new Date());
  if (next !== state) {
    state = next;
    save();
    render();
  }
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(checkDay, msUntilMidnight(new Date()) + 50);
}

ui.count.onclick = () => {
  state = rollOver(state, new Date());
  const entry = currentEntry();
  const next = increment(state, state.categoryId, entry.id, entry.target);
  if (next !== state) {
    state = next;
    navigator.vibrate?.(10);
    if (isComplete(getCount(state, state.categoryId, entry.id), entry.target)) {
      ui.done.textContent = 'اكتمل الذكر';
      navigator.vibrate?.([40, 40, 40]);
    }
  }
  save();
  renderCount();
};
ui.reset.onclick = () => {
  state = setCount(rollOver(state, new Date()), state.categoryId, state.itemId, 0);
  ui.done.textContent = '';
  save();
  renderCount();
};
ui.next.onclick = () => step(1);
ui.previous.onclick = () => step(-1);
ui.random.onclick = () => {
  const { id, items } = currentCategory();
  const others = items.filter((entry) => entry.id !== state.itemId);
  if (others.length) goTo(id, others[Math.floor(Math.random() * others.length)].id);
};
ui.category.onchange = () => {
  const category = data.categories.find((entry) => entry.id === ui.category.value);
  const unfinished = category.items.find((entry) => entry.target !== null &&
    !isComplete(getCount(state, category.id, entry.id), entry.target));
  goTo(category.id, (unfinished ?? category.items[0]).id);
};

document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
// Another open tab saved newer progress.
window.addEventListener('storage', (event) => {
  if (event.key !== STATE_KEY || !data) return;
  state = restoreState(event.newValue, null, data, new Date());
  render();
});

async function load() {
  ui.retry.hidden = true;
  ui.status.textContent = '';
  try {
    const response = await fetch('./api/adhkar.json');
    if (!response.ok) throw new Error('Could not load adhkar');
    const loaded = await response.json();
    if (loaded.schema !== 2) throw new Error('Unexpected adhkar format');
    data = visibleData(loaded);
  } catch (error) {
    console.error(error);
    data = undefined;
    ui.phrase.textContent = 'تعذّر تحميل الأذكار';
    ui.retry.hidden = false;
    return;
  }
  itemsById = new Map(data.items.map((item) => [item.id, item]));
  ui.category.replaceChildren(...data.categories.map((entry) => new Option(entry.title, entry.id)));
  state = restoreState(readStorage(STATE_KEY), readStorage(LEGACY_KEY), data, new Date());
  save();
  ui.controls.hidden = false;
  ui.category.disabled = false;
  render();
  checkDay();
}
ui.retry.onclick = load;
load();

let installPrompt;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  ui.install.hidden = false;
});
ui.install.onclick = async () => {
  const prompt = installPrompt;
  installPrompt = undefined;
  ui.install.hidden = true;
  await prompt?.prompt();
};

// A new version downloads in the background and waits. It takes over only when
// the user asks, and progress is already saved on every tap.
async function watchForUpdates() {
  if (!('serviceWorker' in navigator)) return;
  let hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) {
      reloading = true;
      location.reload();
    }
    hadController = true;
  });
  const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  const offer = () => {
    ui.update.hidden = !(registration.waiting && navigator.serviceWorker.controller);
  };
  offer();
  registration.addEventListener('updatefound', () => {
    registration.installing?.addEventListener('statechange', offer);
  });
  ui.update.onclick = () => registration.waiting?.postMessage('activate-update');
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) registration.update().catch(() => {});
  });
}
watchForUpdates().catch(console.error);
