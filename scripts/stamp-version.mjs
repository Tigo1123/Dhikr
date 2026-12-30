// Writes a hash of dist/ into dist/sw.js, so any changed file gives a new cache.
// `--check` only reports whether the stamp is current.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const worker = join(dist, 'sw.js');
const pattern = /const VERSION = '[^']*';/;
const source = readFileSync(worker, 'utf8');
if (!pattern.test(source)) throw new Error('VERSION line not found in dist/sw.js');

const hash = createHash('sha256');
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name))
  .sort();
for (const file of files) {
  hash.update(relative(dist, file)).update('\0');
  hash.update(file === worker ? source.replace(pattern, '') : readFileSync(file)).update('\0');
}
const stamped = source.replace(pattern, `const VERSION = '${hash.digest('hex').slice(0, 12)}';`);
if (process.argv.includes('--check')) {
  if (stamped !== source) {
    console.error('dist/sw.js version is out of date. Run: npm run stamp');
    process.exit(1);
  }
} else if (stamped !== source) {
  writeFileSync(worker, stamped);
  console.log('Updated dist/sw.js version');
}
