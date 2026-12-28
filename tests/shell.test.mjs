// The service worker precaches everything the start needs: a file left out is only cached the second time the app is opened, so after a
// first visit (or right after an update, when the old cache is deleted) the app cannot start offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { posix } from 'node:path';
import { PAGES, modulesOf, stalePages, readWorker } from '../tools/stamp.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// index.html's own scripts and stylesheets, js/app.js, and everything they import
function startFiles() {
  const html = read('index.html');
  const todo = [...html.matchAll(/(?:href|src)="([^"#?]+\.(?:js|css))(?:\?v=ct-v\d+)?"/g)].map(m => m[1]).filter(f => !/^https?:/.test(f));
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

// An update must not run two releases' modules together: every module's address carries the release (tools/stamp.mjs writes it from sw.js).
// A module left out of the import map would be shared between releases by the browser's memory: `node tools/stamp.mjs --pages` writes it.
test("the pages ask for every module under this release: the import map lists every SHELL module, and nothing is stale", () => {
  const { v, shell } = readWorker(read('sw.js'));
  assert.deepEqual(stalePages(f => (existsSync(new URL('../' + f, import.meta.url)) ? read(f) : null)), []);
  assert.equal(read('js/version.js').match(/V = '([^']+)'/)[1], v);
  for (const page of PAGES) {
    const html = read(page), map = JSON.parse(/<script type="importmap">\s*([\s\S]*?)<\/script>/.exec(html)[1]).imports;
    assert.deepEqual(Object.keys(map).sort(), modulesOf(shell), page);
    for (const [from, to] of Object.entries(map)) assert.equal(to, `${from}?v=${v}`, page);
    // (no module script or preload of the app's own may come before the map, or go round it)
    const at = html.indexOf('<script type="importmap">');
    for (const m of html.matchAll(/<link rel="modulepreload" href="([^"]+)">|<script type="module" src="([^"]+)">/g)) {
      const url = m[1] || m[2];
      assert.ok(m.index > at, `${page}: ${url} comes before the import map`);
      if (!/^https:/.test(url)) assert.ok(url.endsWith('.js?v=' + v), `${page}: ${url}`);
    }
  }
});
