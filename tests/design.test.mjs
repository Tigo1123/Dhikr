import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GROUPS, plain, searchCategories } from '../dist/groups.js';
import { restorePrayer } from '../dist/prayer.js';
import { skyAt } from '../dist/sky.js';

const data = JSON.parse(readFileSync(new URL('../dist/api/adhkar.json', import.meta.url)));
const at = (iso) => new Date(`2026-12-30T${iso}:00+02:00`);
const kigali = restorePrayer(JSON.stringify({ place: { name: 'كيغالي', country: 'RW', lat: -1.95, lon: 30.06, zone: 'Africa/Kigali' } }));

test('every category is in exactly one group', () => {
  assert.deepEqual(GROUPS.flatMap(({ items }) => items).sort(), data.categories.map(({ id }) => id).sort());
});

test('search ignores diacritics and letter forms, and looks inside the text', () => {
  assert.equal(plain('أَذْكَارُ الصَّلَاةِ'), 'اذكار الصلاه');
  assert.ok(searchCategories(data, 'السفر').some(({ id }) => id === 'c92'));
  assert.ok(searchCategories(data, 'الله اكبر').some(({ id }) => id === 'tasbih'));
  assert.deepEqual(searchCategories(data, '  '), []);
});

test('the sky follows the prayer times', () => {
  for (const [time, phase, body] of [['03:00', 'night', 'moon'], ['05:10', 'dawn', 'moon'], ['12:00', 'day', 'sun'],
    ['17:00', 'afternoon', 'sun'], ['18:40', 'sunset', 'moon'], ['23:00', 'night', 'moon']]) {
    const sky = skyAt(kigali, at(time));
    assert.deepEqual([sky.phase, sky.body], [phase, body], time);
    assert.ok(sky.travelled >= 0 && sky.travelled <= 1);
  }
  assert.ok(Math.abs(skyAt(kigali, at('12:02')).travelled - 0.5) < 0.01);
  assert.equal(skyAt(restorePrayer(null), at('12:00')).body, null);
});

test('every picture named in the manifest exists', () => {
  const manifest = JSON.parse(readFileSync(new URL('../dist/manifest.webmanifest', import.meta.url)));
  for (const { src } of [...manifest.icons, ...manifest.screenshots]) {
    assert.ok(existsSync(new URL(`../dist/${src}`, import.meta.url)), src);
  }
});
