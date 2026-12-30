import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const data = read('../dist/api/adhkar.json');
const original = read('./fixtures/adhkar-v1.json');
const category = (id) => data.categories.find((entry) => entry.id === id);

test('religious wording is unchanged: only brackets and spacing differ', () => {
  const wording = (text) => text.replace(/[()«»[\]\s]/g, '');
  original.forEach((entry, index) => {
    const item = data.items.find(({ id }) => id === `d${index}`);
    assert.equal(wording(item.text), wording(entry.text), item.id);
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

test('morning and evening are complete, with every repeat count', () => {
  const targets = (id) => category(id).items.map(({ target }) => target);
  // Counts from azkar-db, in its order.
  assert.deepEqual(targets('morning'),
    [1, 3, 3, 3, 1, 1, 3, 4, 1, 7, 3, 1, 1, 3, 3, 3, 1, 3, 1, 1, 3, 10, 3, 3, 3, 3, 1, 1, 100, 100, 100]);
  assert.deepEqual(targets('evening'),
    [1, 1, 3, 3, 3, 1, 1, 3, 4, 1, 7, 3, 1, 1, 3, 3, 3, 1, 3, 1, 1, 3, 10, 3, 3, 3, 3, 100, 1, 100]);
});

test('notes never have a counter target', () => {
  const notes = new Set(data.items.filter(({ kind }) => kind === 'note').map(({ id }) => id));
  for (const id of ['d121', 'd146', 'd147']) assert.ok(notes.has(id), id);
  for (const { items } of data.categories) {
    for (const { id, target } of items) if (notes.has(id)) assert.equal(target, null, id);
  }
});
