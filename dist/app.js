const byId = (id) => document.getElementById(id);
const format = new Intl.NumberFormat('ar');
const storageKey = 'dhikr-state';
let state = { index: -1, count: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Number.isSafeInteger(saved?.index) && saved.index >= 0 &&
      Number.isSafeInteger(saved.count) && saved.count >= 0) state = saved;
} catch {}
let entries;
let loading;
function loadEntries() {
  loading ??= fetch('./api/adhkar.json').then(async (response) => {
    if (!response.ok) throw new Error('Could not load adhkar');
    const data = await response.json();
    if (!Array.isArray(data) || !data.length) throw new Error('Empty adhkar');
    entries = data;
  }).finally(() => { loading = undefined; });
  return loading;
}
function render() {
  if (entries) {
    state.index %= entries.length;
    const entry = entries[state.index];
    byId('phrase').textContent = entry.text;
    byId('source').textContent = entry.source;
  }
  byId('number').textContent = format.format(state.count);
}
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
  render();
}
function showRandomEntry() {
  const previous = state.index;
  const excludePrevious = entries.length > 1 && previous >= 0 && previous < entries.length;
  const pick = Math.floor(Math.random() * (entries.length - Number(excludePrevious)));
  state.index = excludePrevious && pick >= previous ? pick + 1 : pick;
  state.count = 0;
  save();
  byId('count').disabled = false;
  byId('reset').disabled = false;
}

function showLoadError() {
  byId('phrase').textContent = 'تعذّر تحميل الأذكار';
  byId('status').textContent = 'اضغط «الذكر التالي» للمحاولة مرة أخرى.';
}

const next = byId('next');
loadEntries().then(showRandomEntry).catch(showLoadError).finally(() => {
  next.disabled = false;
});
byId('count').onclick = () => { state.count += 1; save(); };
byId('reset').onclick = () => { state.count = 0; save(); };
byId('next').onclick = async () => {
  next.disabled = true;
  byId('status').textContent = '';
  try {
    if (!entries) await loadEntries();
    showRandomEntry();
  } catch {
    showLoadError();
  } finally {
    next.disabled = false;
  }
};
let installPrompt;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  byId('install').hidden = false;
});
byId('install').onclick = async () => {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = undefined;
  byId('install').hidden = true;
  await prompt.prompt();
};
navigator.serviceWorker?.register('./sw.js').catch(console.error);
