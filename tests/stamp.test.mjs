// tools/stamp.mjs: the release list the service worker installs by.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listOf, wrong, text, sha, sameVersionChanges, readWorker } from '../tools/stamp.mjs';

const TOOL = fileURLToPath(new URL('../tools/stamp.mjs', import.meta.url));
const sw = (v, shell) => `const V = '${v}';\nconst SHELL = [${shell.map(s => `'${s}'`).join(', ')}];\n`;
function repo(t) {
  const root = mkdtempSync(join(tmpdir(), 'stamp-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (f, body) => writeFileSync(join(root, f), body);
  mkdirSync(join(root, 'js'));
  put('sw.js', sw('ct-v1', ['./', './index.html', './js/a.js', './js/version.js']));
  put('index.html', '<p>one</p>'); put('js/a.js', 'export const a = 1;'); put('js/version.js', "export const V = 'ct-v1';");
  const run = (...args) => spawnSync(process.execPath, [TOOL, '--root', root, ...args], { encoding: 'utf8' });
  return { root, put, run };
}

test('the list holds the version and the hash of every SHELL file; --check is green only for the files as they are', t => {
  const r = repo(t);
  assert.equal(r.run('--check').status, 1); // (no list)
  assert.equal(r.run().status, 0);
  const list = JSON.parse(readFileSync(join(r.root, 'shell.json'), 'utf8'));
  assert.equal(list.v, 'ct-v1');
  assert.equal(list.files['./js/a.js'], sha('export const a = 1;'));
  assert.equal(list.files['./'], list.files['./index.html']);
  assert.equal(r.run('--check').status, 0);

  r.put('js/a.js', 'export const a = 2;');
  const stale = r.run('--check');
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /js\/a\.js has changed/);
});

test('a file added to SHELL or taken out, a new V, a version.js left behind: all stale', t => {
  const r = repo(t);
  const old = listOf(r.root);
  r.put('js/b.js', 'b');
  r.put('sw.js', sw('ct-v1', ['./', './index.html', './js/a.js', './js/version.js', './js/b.js']));
  assert.deepEqual(wrong(old, listOf(r.root)), ['./js/b.js is not in shell.json']);
  assert.deepEqual(wrong(listOf(r.root), old), ['./js/b.js is in shell.json and not in SHELL']);
  r.put('sw.js', sw('ct-v2', ['./', './index.html', './js/a.js', './js/version.js']));
  assert.throws(() => listOf(r.root), /version\.js is not ct-v2/);
  r.put('js/version.js', "export const V = 'ct-v2';");
  assert.ok(wrong(old, listOf(r.root)).includes('shell.json is of ct-v1, sw.js is ct-v2'));
  assert.deepEqual(JSON.parse(text(old)), old);
});

test('the data files outside SHELL are listed too, so that an install can bring the right ones over', t => {
  const r = repo(t);
  mkdirSync(join(r.root, 'data', 'explorer'), { recursive: true });
  r.put('data/p.json', '[1]'); r.put('data/explorer/s1.json', '{}'); r.put('data/kept.json', '{}');
  r.put('sw.js', sw('ct-v1', ['./', './index.html', './js/a.js', './js/version.js', './data/kept.json']));
  assert.equal(r.run().status, 0);
  const list = JSON.parse(readFileSync(join(r.root, 'shell.json'), 'utf8'));
  assert.deepEqual(list.data, { './data/p.json': sha('[1]') });
  r.put('data/p.json', '[2]');
  assert.match(r.run('--check').stderr, /data\/p\.json has changed/);
  r.put('data/p.json', '[1]'); r.put('data/q.json', 'q');
  assert.match(r.run('--check').stderr, /data\/q\.json is not in shell\.json/);
});

test('files that differ from the published ones are never stamped under the published V', t => {
  const r = repo(t);
  const git = (...a) => execFileSync('git', ['-C', r.root, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { stdio: 'ignore' });
  git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'one');
  assert.equal(sameVersionChanges(r.root, listOf(r.root)), null); // (nothing published yet)
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.equal(r.run().status, 0);
  r.put('js/a.js', 'export const a = 2;');
  const refused = r.run();
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /js\/a\.js.*Bump V/);
  r.put('sw.js', sw('ct-v2', ['./', './index.html', './js/a.js', './js/version.js']));
  r.put('js/version.js', "export const V = 'ct-v2';");
  assert.equal(r.run().status, 0);
});

test('the real SHELL can be listed: every entry is a file', async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { shell } = readWorker(readFileSync(join(root, 'sw.js'), 'utf8'));
  const list = listOf(root);
  assert.equal(Object.keys(list.files).length, shell.length);
  assert.ok(list.data['./data/puzzles.json'] && !list.data['./data/openings.json']);
  assert.ok(shell.length > 100);
});
