import {
  STATE_KEY, LEGACY_KEY, msUntilMidnight, openItem, restoreState, rollOver, visibleData,
} from './state.js';
import { SETTINGS_KEY, THEME_COLORS, resolveTheme, restoreSettings } from './settings.js';
import { el } from './dom.js';

const screen = document.getElementById('screen');
const updateButton = document.getElementById('update');
const announcer = document.getElementById('announce');

const SCREENS = {
  '': () => import('./screens/home.js'),
  more: () => import('./screens/more.js'),
  settings: () => import('./screens/settings.js'),
  read: () => import('./screens/reader.js'),
};

let data;
let itemsById;
let state;
let settings;
let render = () => {};
let midnightTimer;
let installPrompt;

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

// ---- Settings
const lightQuery = matchMedia('(prefers-color-scheme: light)');
function applySettings() {
  document.documentElement.dataset.theme = resolveTheme(settings.theme, lightQuery.matches);
  document.documentElement.style.fontSize = `${settings.size}%`;
}
lightQuery.addEventListener('change', applySettings);
settings = restoreSettings(readStorage(SETTINGS_KEY));
applySettings();

// ---- Progress
function change(update) {
  const current = rollOver(state, new Date());
  const next = update(current);
  if (next === state) return;
  state = next;
  writeStorage(STATE_KEY, state);
  render();
}

function checkDay() {
  if (!state) return;
  change((current) => current);
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(checkDay, msUntilMidnight(new Date()) + 50);
}

window.addEventListener('storage', (event) => {
  if (event.key === SETTINGS_KEY) {
    settings = restoreSettings(event.newValue);
    applySettings();
    render();
  }
  // Another open tab saved newer progress. Keep this tab on its own dhikr.
  if (event.key === STATE_KEY && data) {
    const { categoryId, itemId } = state;
    state = { ...restoreState(event.newValue, null, data, new Date()), categoryId, itemId };
    render();
  }
});

// ---- Screens and navigation. Addresses look like #/read/morning.
const scrolls = new Map();
let route;
let depth = -1;
history.scrollRestoration = 'manual';

// Each history entry remembers how deep it is, so the back button in the app
// and the phone's own back button always agree.
function goBack() {
  if (depth > 0) history.back();
  else goHome();
}
function goHome() {
  history.replaceState({ depth }, '', '#/');
  show();
}

async function show() {
  const hash = location.hash;
  if (route !== undefined && route !== hash) {
    scrolls.set(route, scrollY);
    document.querySelector('dialog')?.close();
  }
  depth = history.state?.depth ?? depth + 1;
  history.replaceState({ depth }, '');
  const first = route === undefined;
  route = hash;
  const [, name = '', categoryId] = hash.split('/');
  const category = data.categories.find(({ id }) => id === categoryId);
  if (!Object.hasOwn(SCREENS, name) || (name === 'read' && !category)) return goHome();
  const { default: build } = await SCREENS[name]();
  if (route !== hash) return;
  if (name === 'read') {
    const itemId = openItem(state, category);
    if (state.categoryId !== category.id || state.itemId !== itemId) {
      render = () => {};
      change((current) => ({ ...current, categoryId: category.id, itemId }));
    }
  }
  render = () => {
    const focused = screen.contains(document.activeElement) ? document.activeElement.id : '';
    const { title, nodes } = build({
      data, itemsById, state, settings, change, goBack, announce, canInstall: Boolean(installPrompt), install,
      changeSettings,
      goTo(itemId) {
        change((current) => ({ ...current, itemId }));
        scrollTo(0, 0);
        announce(document.getElementById('phrase').textContent);
      },
    });
    screen.replaceChildren(...nodes);
    document.title = title === 'ذِكر' ? title : `${title} · ذِكر`;
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  };
  render();
  document.querySelector('meta[name=theme-color]').content = name ? THEME_COLORS.other : THEME_COLORS.home;
  scrollTo(0, scrolls.get(hash) ?? 0);
  // Tells a screen reader that the screen changed.
  if (!first) screen.querySelector('h1').focus({ preventScroll: true });
}

function announce(text) {
  announcer.textContent = '';
  requestAnimationFrame(() => { announcer.textContent = text; });
}

function changeSettings(update) {
  settings = { ...settings, ...update };
  writeStorage(SETTINGS_KEY, settings);
  applySettings();
}

// ---- Start
async function load() {
  try {
    const response = await fetch('./api/adhkar.json');
    if (!response.ok) throw new Error('Could not load adhkar');
    const loaded = await response.json();
    if (loaded.schema !== 2) throw new Error('Unexpected adhkar format');
    data = visibleData(loaded);
  } catch (error) {
    console.error(error);
    screen.replaceChildren(el('div', { class: 'loading' }, el('p', {}, 'تعذّر تحميل الأذكار'),
      el('button', { id: 'retry', class: 'gold', type: 'button', onclick: load }, 'إعادة المحاولة')));
    return;
  }
  itemsById = new Map(data.items.map((item) => [item.id, item]));
  state = restoreState(readStorage(STATE_KEY), readStorage(LEGACY_KEY), data, new Date());
  writeStorage(STATE_KEY, state);
  await show();
  window.addEventListener('hashchange', show);
  checkDay();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
load();

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  render();
});
async function install() {
  const prompt = installPrompt;
  installPrompt = undefined;
  render();
  await prompt?.prompt();
}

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
    updateButton.hidden = !(registration.waiting && navigator.serviceWorker.controller);
  };
  offer();
  registration.addEventListener('updatefound', () => {
    registration.installing?.addEventListener('statechange', offer);
  });
  updateButton.onclick = () => registration.waiting?.postMessage('activate-update');
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) registration.update().catch(() => {});
  });
}
watchForUpdates().catch(console.error);
