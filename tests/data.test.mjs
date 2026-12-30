import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { visibleData } from '../dist/state.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const data = read('../dist/api/adhkar.json');
const original = read('./fixtures/adhkar-v1.json');
const category = (id) => data.categories.find((entry) => entry.id === id);

// Approved spelling corrections, listed with their sources in docs/data-review.md.
const corrections = [
  ['d12', 'أَعـوذُبِكَ مِنَ الْكَسَـلِ', 'أَعـوذُ بِكَ مِنَ الْكَسَـلِ'],
  ['d13', 'أَعـوذُبِكَ مِنْ شَـرِّ', 'أَعـوذُ بِكَ مِنْ شَـرِّ'],
  ['d15', 'وَأَنَّ ُ مُحَمّـداً', 'وَأَنَّ مُحَمّـداً'],
  ['d26', 'وَأَصْبَـحْ المُـلكُ', 'وَأَصْبَـحَ المُـلكُ'],
  ['d36', 'شَيْءِ قَدِيرِ', 'شَيْءٍ قَدِيرٌ'],
  ['d37', 'أَعـوذُبِكَ مِنَ الْكَسَـلِ', 'أَعـوذُ بِكَ مِنَ الْكَسَـلِ'],
  ['d38', 'وَأَنَّ ُ مُحَمّـداً', 'وَأَنَّ مُحَمّـداً'],
  ['d42', 'الْعَالَمَيْنِ', 'الْعَالَمِينَ'],
  ['d96', 'الرَّحِّيمُ', 'الرَّحِيمُ'],
  ['d141', 'بِفَضْلِكِ', 'بِفَضْلِكَ'],
  ['d168', 'أَسْاَلُ', 'أَسْأَلُ'],
  ['d198', 'قَاَلَ', 'قَالَ'],
  ['d211', 'لاِ يَمُوتُ', 'لاَ يَمُوتُ'],
  ['d42', 'إِنَّي', 'إِنِّي'],
  ['d42', 'هَذَه', 'هَذِهِ'],
  ['d42', 'فيهِا', 'فِيهَا'],
  ['d42', 'وَشَرَّ', 'وَشَرِّ'],
  ['d16', 'أَصْبَـَحَ', 'أَصْبَـحَ'],
];

test('religious wording is unchanged, apart from the approved corrections', () => {
  const wording = (text) => text.replace(/[()«»[\]\s]/g, '');
  original.forEach((entry, index) => {
    const item = data.items.find(({ id }) => id === `d${index}`);
    let expected = entry.text;
    for (const [id, from, to] of corrections) {
      if (id !== item.id) continue;
      assert.equal(expected.split(from).length, 2, `${id} ${from}`);
      expected = expected.replace(from, to);
    }
    assert.equal(wording(item.text), wording(expected), item.id);
  });
  assert.equal(data.items.length, original.length + 1);
});

test('brackets are clean and balanced', () => {
  for (const { id, text } of data.items) {
    assert.doesNotMatch(text, /\(\(|\)\)/, id);
    for (const [open, close] of ['()', '«»', '[]', '﴿﴾']) {
      assert.equal(text.split(open).length, text.split(close).length, `${id} ${open}${close}`);
    }
  }
});

test('categories point at real items, without repeats', () => {
  const ids = new Set(data.items.map(({ id }) => id));
  const used = new Set();
  for (const { title, items } of data.categories) {
    assert.ok(items.length, title);
    assert.equal(new Set(items.map(({ id }) => id)).size, items.length, title);
    for (const { id, target } of items) {
      assert.ok(ids.has(id), id);
      assert.ok(target === null || (Number.isSafeInteger(target) && target > 0), id);
      used.add(id);
    }
  }
  assert.equal(used.size, ids.size);
});

test('morning and evening keep every item, with only supported repeat counts', () => {
  const targets = (id) => category(id).items.map(({ target }) => target);
  // Counts from azkar-db, in its order. null: counted freely.
  assert.deepEqual(targets('morning'),
    [1, 3, 3, 3, 1, 1, 3, 4, 1, null, 3, 1, 1, 3, 3, 3, 1, null, 1, 1, null, null, null, null, null, null, 1, 1, 100, 100, 100]);
  assert.deepEqual(targets('evening'),
    [1, 1, 3, 3, 3, 1, 1, 3, 4, 1, null, 3, 1, 1, null, 3, 3, 1, null, 1, 1, 3, null, null, null, null, null, 10, 1, 100]);
  // The evening count has its own hadith.
  assert.deepEqual(category('evening').items.find(({ id }) => id === 'd36').refs,
    [{ book: 'مسند أحمد', number: 8719, match: 'text' }]);
});

test('items without a verified reference are hidden, but stay in the data', () => {
  const unverified = ['d29', 'd35', 'd145', 'd149', 'd163', 'd206', 'd219'];
  assert.deepEqual(data.items.filter(({ hidden }) => hidden).map(({ id }) => id), unverified);
  for (const item of data.items) assert.equal(!item.quran && !item.refs, unverified.includes(item.id), item.id);
  const shown = visibleData(data);
  assert.equal(shown.items.length, data.items.length - 7);
  for (const { title, items } of shown.categories) {
    assert.ok(items.length, title);
    for (const { id } of items) assert.ok(!unverified.includes(id), id);
  }
  // c44 and c89 held one item each, and that item is hidden.
  assert.deepEqual(data.categories.filter(({ id }) => !shown.categories.some((entry) => entry.id === id))
    .map(({ id }) => id), ['c44', 'c89']);
});

test('only d17 waits for a scholar, and it has no target anywhere', () => {
  assert.deepEqual(data.items.filter(({ needsReview }) => needsReview).map(({ id }) => id), ['d17']);
  const entries = data.categories.flatMap(({ items }) => items.filter(({ id }) => id === 'd17'));
  assert.deepEqual(entries.map(({ target }) => target), [null, null]);
});

test('every listed grading has a weak verdict and names who gave each one', () => {
  const graded = data.items.flatMap(({ id, refs = [] }) =>
    refs.filter(({ grades }) => grades).map((ref) => ({ id, ...ref })));
  for (const { id, grades } of graded) {
    assert.ok(grades.some(({ grade }) => /ضعيف|موضوع|تضعيف|الضعف|منقطع|ليس بذاك/.test(grade)), id);
    for (const { by, grade } of grades) assert.ok(by && grade, id);
  }
  const albani = (item) => graded.find(({ id }) => id === item).grades.find(({ by }) => by === 'الألباني').grade;
  for (const id of ['d15', 'd16', 'd26', 'd31', 'd33', 'd38', 'd42']) assert.equal(albani(id), 'ضعيف', id);
  assert.equal(albani('d17'), 'موضوع');
});

test('notes never have a counter target', () => {
  const notes = new Set(data.items.filter(({ kind }) => kind === 'note').map(({ id }) => id));
  for (const id of ['d121', 'd146', 'd147']) assert.ok(notes.has(id), id);
  for (const { items } of data.categories) {
    for (const { id, target } of items) if (notes.has(id)) assert.equal(target, null, id);
  }
});
