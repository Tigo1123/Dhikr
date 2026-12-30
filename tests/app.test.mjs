import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIZES, resolveTheme, restoreSettings } from '../dist/settings.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

test('every app file is stored for offline use, and nothing else is listed', () => {
  const listed = readFileSync(join(dist, 'sw.js'), 'utf8').match(/const assets = \[(.*?)\];/s)[1]
    .match(/'[^']+'/g).map((name) => name.slice(3, -1));
  const files = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile()).map((entry) => relative(dist, join(entry.parentPath, entry.name)))
    .filter((name) => name !== 'sw.js' && !name.startsWith('screenshots/')); // store pictures, not used in the app
  assert.deepEqual(listed.sort(), files.sort());
});

test('settings are restored, and bad values fall back', () => {
  assert.deepEqual(restoreSettings('{"theme":"light","size":150}'), { theme: 'light', size: 150 });
  for (const bad of [null, '', '{', 'null', '7', '{"theme":"pink","size":9000}']) {
    assert.deepEqual(restoreSettings(bad), { theme: 'auto', size: 100 });
  }
  assert.ok(SIZES.includes(175));
});

test('the automatic theme follows the phone', () => {
  assert.equal(resolveTheme('auto', true), 'light');
  assert.equal(resolveTheme('auto', false), 'dark');
  assert.equal(resolveTheme('dark', true), 'dark');
});
