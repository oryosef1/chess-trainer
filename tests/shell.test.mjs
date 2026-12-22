// The service worker precaches everything the start needs: a file left out is only cached the second time the app is opened, so after a
// first visit (or right after an update, when the old cache is deleted) the app cannot start offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { posix } from 'node:path';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// index.html's own scripts and stylesheets, js/app.js, and everything they import
function startFiles() {
  const html = read('index.html');
  const todo = [...html.matchAll(/(?:href|src)="([^"#?]+\.(?:js|css))"/g)].map(m => m[1]).filter(f => !/^https?:/.test(f));
  const seen = new Set();
  todo.push('js/app.js');
  while (todo.length) {
    const f = posix.normalize(todo.pop());
    if (seen.has(f) || !existsSync(new URL('../' + f, import.meta.url))) continue;
    seen.add(f);
    const re = f.endsWith('.js') ? /^\s*(?:import|export)\b[^'";]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm : /@import\s+(?:url\()?['"]?([^'")]+)/g;
    for (const m of read(f).matchAll(re)) todo.push(posix.join(posix.dirname(f), m[1] || m[2]));
  }
  return [...seen];
}

test('the service worker precaches every file the start needs', () => {
  const shell = new Set([...read('sw.js').match(/const SHELL = \[(.*?)\];/s)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]));
  const files = startFiles();
  assert.ok(files.length > 100, `only ${files.length} files found`);
  assert.deepEqual(files.filter(f => !shell.has(f)).sort(), []);
});
