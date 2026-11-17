const byId = (id) => document.getElementById(id);
const format = new Intl.NumberFormat('ar');
const storageKey = 'dhikr-state';
let state = { index: 0, count: 0 };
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
render();
loadEntries().then(render).catch(() => {});
byId('count').onclick = () => { state.count += 1; save(); };
byId('reset').onclick = () => { state.count = 0; save(); };
byId('next').onclick = async () => {
  const next = byId('next');
  next.disabled = true;
  byId('status').textContent = '';
  try {
    if (!entries) await loadEntries();
    state.index = (state.index + 1) % entries.length;
    state.count = 0;
    save();
  } catch {
    byId('status').textContent = 'تعذّر تحميل الأذكار. جرّب مرة أخرى.';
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
