import {
  STATE_KEY, LEGACY_KEY, msUntilMidnight, openItem, restoreState, rollOver, visibleData,
} from './state.js';
import { SETTINGS_KEY, THEME_COLORS, resolveTheme, restoreSettings } from './settings.js';
import { PRAYER_KEY, alertsBetween, restorePrayer } from './prayer.js';
import { loadCities, nearestCity } from './places.js';
import { el } from './dom.js';

const screen = document.getElementById('screen');
const updateButton = document.getElementById('update');
const announcer = document.getElementById('announce');

const SCREENS = {
  '': () => import('./screens/home.js'),
  more: () => import('./screens/more.js'),
  settings: () => import('./screens/settings.js'),
  read: () => import('./screens/reader.js'),
  times: () => import('./screens/times.js'),
  place: () => import('./screens/place.js'),
  qibla: () => import('./screens/qibla.js'),
  alerts: () => import('./screens/alerts.js'),
};

let data;
let itemsById;
let state;
let settings;
let render = () => {};
let tick;
let midnightTimer;
let installPrompt;
// iPhone and iPad never offer to install, so the home screen explains how.
const iosInstall = navigator.standalone === false;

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

// ---- Prayer times
let prayer = restorePrayer(readStorage(PRAYER_KEY));
let locating = false;
let placeError = '';
function changePrayer(update) {
  prayer = { ...prayer, ...update };
  writeStorage(PRAYER_KEY, prayer);
  watchAlerts();
  render();
}

const PLACE_ERRORS = {
  1: 'لم يُسمح باستخدام الموقع. يمكنك اختيار مدينتك من القائمة، أو السماح به من إعدادات المتصفح.',
  2: 'تعذّر تحديد موقعك الآن. اختر مدينتك من القائمة.',
  3: 'استغرق تحديد الموقع وقتًا طويلًا. حاول مرة أخرى أو اختر مدينتك من القائمة.',
};
// Runs only when the user taps «حدّد موقعي». The position stays on this device.
async function locate() {
  if (locating) return;
  locating = true;
  placeError = '';
  render();
  try {
    if (!navigator.geolocation) throw { code: 2 };
    const cities = loadCities();
    cities.catch(() => {});
    const { coords } = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 15000, maximumAge: 600000 });
    });
    const spot = { lat: Number(coords.latitude.toFixed(3)), lon: Number(coords.longitude.toFixed(3)) };
    const { name, country, zone } = nearestCity(await cities, spot, Intl.DateTimeFormat().resolvedOptions().timeZone);
    locating = false;
    changePrayer({ place: { name, country, zone, ...spot, gps: true } });
    announce(`تم تحديد الموقع: ${name}`);
  } catch (error) {
    locating = false;
    placeError = PLACE_ERRORS[error?.code] ?? PLACE_ERRORS[2];
    if (location.hash !== '#/place') location.hash = '#/place';
    else render();
    announce(placeError);
  }
}

// Alerts work only while the app is open, so this timer is all there is.
let alertTimer;
let alertsSeen = new Date();
async function watchAlerts() {
  clearTimeout(alertTimer);
  if (!Object.values(prayer.alerts).includes(true)) { alertsSeen = new Date(); return; }
  const now = new Date();
  const due = alertsBetween(prayer, alertsSeen, now);
  alertsSeen = now;
  // Checking at the start of each half minute also covers sleep and clock changes.
  alertTimer = setTimeout(watchAlerts, 30_000 - (now % 30_000) + 20);
  if (!due.length || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const registration = await navigator.serviceWorker.ready;
    for (const { id, at, title, body, url } of due) {
      await registration.showNotification(title, {
        body, tag: `${id}-${+at}`, data: url, icon: './icon-192.png', lang: 'ar', dir: 'rtl',
      });
    }
  } catch (error) { console.error(error); }
}
navigator.serviceWorker?.addEventListener('message', ({ data: message }) => {
  if (typeof message?.open === 'string') location.hash = message.open;
});

// Moves the countdown. A screen's tick returns true once it needs a new drawing.
function runTick() {
  if (!document.hidden && tick?.(new Date())) render();
}
setInterval(runTick, 1000);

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
  if (event.key === PRAYER_KEY) {
    prayer = restorePrayer(event.newValue);
    watchAlerts();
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
const calm = matchMedia('(prefers-reduced-motion: reduce)');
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
    if (hash !== '#/place') placeError = '';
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
    const { title, nodes, tick: nextTick, themeColor = THEME_COLORS.other } = build({
      data, itemsById, state, settings, change, goBack, goHome, iosInstall, announce, canInstall: Boolean(installPrompt), install,
      changeSettings, prayer, changePrayer, locate, locating, placeError, now: new Date(), redraw: () => render(),
      goTo(itemId) {
        change((current) => ({ ...current, itemId }));
        scrollTo(0, 0);
        announce(document.getElementById('phrase').textContent);
      },
    });
    tick = nextTick;
    screen.replaceChildren(...nodes);
    document.querySelector('meta[name=theme-color]').content = themeColor;
    document.title = title === 'ذِكر' ? title : `${title} · ذِكر`;
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  };
  const paint = () => {
    if (route !== hash) return;
    render();
    scrollTo(0, scrolls.get(hash) ?? 0);
  };
  if (!first && document.startViewTransition && !document.hidden && !calm.matches) {
    const transition = document.startViewTransition(paint);
    transition.ready.catch(() => {}); // Skipped when another screen opens quickly.
    transition.finished.catch(() => {});
    await transition.updateCallbackDone;
    if (route !== hash) return;
  } else paint();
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
  watchAlerts();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  checkDay();
  runTick();
  if (data) watchAlerts();
});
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
