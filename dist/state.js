// Saved progress: pure logic, no DOM, so it can be tested with `node --test`.
export const STATE_KEY = 'dhikr-state-v2';
export const LEGACY_KEY = 'dhikr-state';
const LEGACY_ITEM_COUNT = 240;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

export function localDay(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function msUntilMidnight(date) {
  // The Date constructor resolves local midnight, so 23- and 25-hour days are right too.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1) - date;
}

export const progressKey = (categoryId, itemId) => `${categoryId}/${itemId}`;

export function findPlace(data, categoryId, itemId) {
  const category = data.categories.find((entry) => entry.id === categoryId);
  if (category?.items.some((entry) => entry.id === itemId)) return { categoryId, itemId };
  const home = data.categories.find((entry) => entry.items.some((item) => item.id === itemId));
  if (home) return { categoryId: home.id, itemId };
  const fallback = category ?? data.categories[0];
  return { categoryId: fallback.id, itemId: fallback.items[0].id };
}

// Items marked hidden stay in the data file but never reach the screen, and a
// category with nothing left to show goes with them.
export function visibleData(data) {
  const items = data.items.filter((item) => !item.hidden);
  const ids = new Set(items.map((item) => item.id));
  const categories = data.categories
    .map((category) => ({ ...category, items: category.items.filter((entry) => ids.has(entry.id)) }))
    .filter((category) => category.items.length);
  return { ...data, categories, items };
}

function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

export function restoreState(savedText, legacyText, data, now) {
  const day = localDay(now);
  const saved = parse(savedText);
  if (saved && typeof saved === 'object' && DAY_PATTERN.test(saved.day)) {
    const counts = {};
    for (const [key, value] of Object.entries(saved.counts ?? {})) {
      if (isCount(value) && value > 0) counts[key] = value;
    }
    const place = findPlace(data, saved.categoryId, saved.itemId);
    return rollOver({ day: saved.day, ...place, counts }, now);
  }
  // The first version saved { index, count }, where index was a position in the
  // old 240-item list. Item ids are "d" + that position.
  const legacy = parse(legacyText);
  if (isCount(legacy?.index) && isCount(legacy.count)) {
    const itemId = `d${legacy.index % LEGACY_ITEM_COUNT}`;
    const place = findPlace(data, undefined, itemId);
    // If that dhikr is hidden now, its count must not move to another one.
    const counts = legacy.count > 0 && place.itemId === itemId
      ? { [progressKey(place.categoryId, place.itemId)]: legacy.count } : {};
    return { day, ...place, counts };
  }
  return { day, ...findPlace(data), counts: {} };
}

// Clears the counts once a new local day has started, and keeps the place.
export function rollOver(state, now) {
  const today = localDay(now);
  if (today === state.day) return state;
  // Flying west can move the local date back one day. That is not a new day,
  // but a saved date further ahead means the clock was wrong, so start again.
  const tomorrow = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  if (state.day === tomorrow) return state;
  return { ...state, day: today, counts: {} };
}

export const getCount = (state, categoryId, itemId) =>
  state.counts[progressKey(categoryId, itemId)] ?? 0;

export const isComplete = (count, target) => target !== null && count >= target;

export function setCount(state, categoryId, itemId, count) {
  const counts = { ...state.counts };
  const key = progressKey(categoryId, itemId);
  if (count > 0) counts[key] = count; else delete counts[key];
  return { ...state, counts };
}

export function increment(state, categoryId, itemId, target) {
  const count = getCount(state, categoryId, itemId);
  return isComplete(count, target) ? state : setCount(state, categoryId, itemId, count + 1);
}

export function categoryProgress(state, category) {
  const counted = category.items.filter((item) => item.target !== null);
  const done = counted.filter((item) => isComplete(getCount(state, category.id, item.id), item.target));
  return { done: done.length, total: counted.length };
}

// Which dhikr to show when a category opens: the saved place if today's count
// there has started, otherwise the first one that is not finished.
export function openItem(state, category) {
  const started = category.items.some((entry) => getCount(state, category.id, entry.id) > 0);
  if (started && state.categoryId === category.id && category.items.some(({ id }) => id === state.itemId)) {
    return state.itemId;
  }
  const unfinished = category.items.find((entry) => entry.target !== null &&
    !isComplete(getCount(state, category.id, entry.id), entry.target));
  return (unfinished ?? category.items[0]).id;
}

// Intl picks Latin or Arabic-Indic digits for "ar" depending on the browser.
export const arabicDigits = (value) =>
  String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[digit]);
