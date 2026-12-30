import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  arabicDigits, categoryProgress, getCount, increment, isComplete, localDay,
  msUntilMidnight, openItem, restoreState, rollOver, setCount,
  visibleData,
} from '../dist/state.js';

const data = JSON.parse(readFileSync(new URL('../dist/api/adhkar.json', import.meta.url)));
const noon = new Date(2026, 11, 30, 12);

test('saved progress survives a reload', () => {
  let state = restoreState(null, null, data, noon);
  state = { ...state, categoryId: 'morning', itemId: 'd9' };
  state = increment(state, 'morning', 'd9', 3);
  state = increment(state, 'morning', 'd9', 3);
  assert.deepEqual(restoreState(JSON.stringify(state), null, data, noon), state);
  assert.equal(getCount(state, 'morning', 'd9'), 2);
});

test('data saved by the first version keeps its dhikr and count', () => {
  const state = restoreState(null, '{"index":21,"count":2}', data, noon);
  assert.equal(state.itemId, 'd21');
  assert.equal(state.categoryId, 'morning');
  assert.equal(getCount(state, 'morning', 'd21'), 2);
});

test('saved progress on a dhikr that is hidden now moves on safely', () => {
  const shown = visibleData(data);
  const legacy = restoreState(null, '{"index":29,"count":5}', shown, noon);
  assert.equal(legacy.itemId, 'd0');
  assert.deepEqual(legacy.counts, {});
  const saved = { day: '2026-12-30', categoryId: 'evening', itemId: 'd35', counts: { 'evening/d35': 1, 'evening/d9': 2 } };
  const state = restoreState(JSON.stringify(saved), null, shown, noon);
  assert.deepEqual([state.categoryId, state.itemId], ['evening', 'd8']);
  assert.equal(getCount(state, 'evening', 'd9'), 2);
  const gone = { ...saved, categoryId: 'c44', itemId: 'd149' };
  assert.equal(restoreState(JSON.stringify(gone), null, shown, noon).itemId, 'd0');
});

test('new data wins over data from the first version', () => {
  const saved = JSON.stringify({ day: '2026-12-30', categoryId: 'evening', itemId: 'd37', counts: {} });
  assert.equal(restoreState(saved, '{"index":21,"count":2}', data, noon).itemId, 'd37');
});

test('damaged saved data starts fresh instead of failing', () => {
  for (const bad of ['', '{', 'null', '[]', '7', '{"day":5}', '{"day":"2026-12-30","counts":7}']) {
    const state = restoreState(bad, bad, data, noon);
    assert.equal(state.itemId, 'd0');
    assert.deepEqual(state.counts, {});
  }
  const partly = '{"day":"2026-12-30","categoryId":"gone","itemId":"gone","counts":{"morning/d9":-1,"morning/d10":2}}';
  const state = restoreState(partly, null, data, noon);
  assert.equal(state.itemId, 'd0');
  assert.deepEqual(state.counts, { 'morning/d10': 2 });
});

test('an item completes at its target and stops there', () => {
  let state = restoreState(null, null, data, noon);
  for (let tap = 1; tap <= 5; tap += 1) {
    state = increment(state, 'morning', 'd9', 3);
    assert.equal(getCount(state, 'morning', 'd9'), Math.min(tap, 3));
    assert.equal(isComplete(getCount(state, 'morning', 'd9'), 3), tap >= 3);
  }
});

test('an item without a target counts freely and never completes', () => {
  let state = restoreState(null, null, data, noon);
  for (let tap = 0; tap < 150; tap += 1) state = increment(state, 'tasbih', 'd0', null);
  assert.equal(getCount(state, 'tasbih', 'd0'), 150);
  assert.equal(isComplete(150, null), false);
});

test('a shared item is counted separately in morning and evening', () => {
  const shown = visibleData(data);
  let state = restoreState(null, null, shown, noon);
  state = setCount(state, 'morning', 'd9', 3);
  assert.equal(getCount(state, 'evening', 'd9'), 0);
  const [morning, evening] = ['morning', 'evening'].map((id) =>
    categoryProgress(state, shown.categories.find((entry) => entry.id === id)));
  assert.deepEqual(morning, { done: 1, total: 22 });
  assert.deepEqual(evening, { done: 0, total: 21 });
});

test('counts reset at local midnight and the place is kept', () => {
  const before = new Date(2026, 11, 30, 23, 59, 59);
  const after = new Date(2026, 11, 31, 0, 0, 0);
  const state = { day: localDay(before), categoryId: 'evening', itemId: 'd37', counts: { 'evening/d37': 1 } };
  assert.equal(rollOver(state, before), state);
  assert.deepEqual(rollOver(state, after),
    { day: '2026-12-31', categoryId: 'evening', itemId: 'd37', counts: {} });
  assert.deepEqual(restoreState(JSON.stringify(state), null, data, after).counts, {});
  assert.equal(msUntilMidnight(before), 1000);
});

test('moving to an earlier time zone does not erase the day', () => {
  const state = { day: '2026-12-31', categoryId: 'morning', itemId: 'd9', counts: { 'morning/d9': 1 } };
  assert.equal(rollOver(state, new Date(2026, 11, 30, 23)), state);
  // A date far ahead came from a wrong clock.
  assert.deepEqual(rollOver({ ...state, day: '2030-01-01' }, noon).counts, {});
});

test('digits are always Arabic-Indic', () => {
  assert.equal(arabicDigits('10 / 100'), '١٠ / ١٠٠');
  assert.equal(arabicDigits(0), '٠');
});

test('a category opens where today stopped, otherwise at the first unfinished dhikr', () => {
  const shown = visibleData(data);
  const [morning, evening] = ['morning', 'evening'].map((id) => shown.categories.find((entry) => entry.id === id));
  let state = restoreState(null, '{"index":21,"count":2}', shown, noon);
  assert.equal(openItem(state, morning), 'd21');
  assert.equal(openItem(state, evening), 'd8');
  // The next day starts from the beginning, not from yesterday's place.
  assert.equal(openItem(rollOver(state, new Date(2026, 11, 31, 6)), morning), 'd8');
  state = setCount({ ...state, categoryId: 'evening', itemId: 'd9' }, 'morning', 'd8', 1);
  assert.equal(openItem(state, morning), 'd9');
});

test('progress saved before the two category titles were corrected still works', () => {
  const shown = visibleData(data);
  for (const [id, title] of [['c100', 'الدعاء إذا نزل منزلا في سفر أو غيره'], ['c15', 'أذكار الأذان']]) {
    const category = shown.categories.find((entry) => entry.id === id);
    assert.equal(category.title, title);
    const itemId = category.items.at(-1).id;
    // Saved data holds the category id, never the title.
    const saved = { day: '2026-12-30', categoryId: id, itemId, counts: { [`${id}/${itemId}`]: 2 } };
    const state = restoreState(JSON.stringify(saved), null, shown, noon);
    assert.deepEqual(state, saved);
    assert.equal(getCount(state, id, itemId), 2);
    assert.equal(openItem(state, category), itemId);
  }
});
