// tools/stamp.mjs: the release list the service worker installs by.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listOf, wrong, text, sha, sameVersionChanges, readWorker } from '../tools/stamp.mjs';
import http from 'node:http';
import { spawn } from 'node:child_process';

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
  const git = (...a) => execFileSync('git', ['-C', root, '-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { stdio: 'ignore' });
  const commit = () => { git('add', '-A'); git('commit', '-qm', 'x', '--allow-empty'); };
  // ct-v1 is published; what follows is the release being made
  const published = () => { git('init', '-q'); assert.equal(run().status, 0); commit(); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); };
  const bump = v => { put('sw.js', sw(v, ['./', './index.html', './js/a.js', './js/version.js'])); put('js/version.js', `export const V = '${v}';`); };
  return { root, put, run, git, commit, published, bump };
}

test('the list holds the version and the hash of every SHELL file', t => {
  const r = repo(t);
  assert.equal(r.run().status, 0);
  const list = JSON.parse(readFileSync(join(r.root, 'shell.json'), 'utf8'));
  assert.equal(list.v, 'ct-v1');
  assert.equal(list.files['./js/a.js'], sha('export const a = 1;'));
  assert.equal(list.files['./'], list.files['./index.html']);
  assert.deepEqual(wrong(list, listOf(r.root)), []);
  r.put('js/a.js', 'export const a = 2;');
  assert.deepEqual(wrong(list, listOf(r.root)), ['./js/a.js has changed']);
});

test('--check passes a committed release: a newer V, its list, a clean tree', t => {
  const r = repo(t);
  r.published();
  r.bump('ct-v2'); r.put('js/a.js', 'export const a = 2;');
  assert.equal(r.run().status, 0);
  r.commit();
  const ok = r.run('--check');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /ready to push[\s\S]*ct-v2/);
});

test('--check reads the commit that is to be pushed, not the files on disk', t => {
  const r = repo(t);
  r.published();
  r.bump('ct-v2');
  assert.equal(r.run().status, 0);
  r.commit();
  // the fix is committed, the new list is made and left out of the commit: on disk all is right
  r.put('js/a.js', 'export const a = 2;'); r.git('commit', '-qam', 'fix');
  assert.equal(r.run().status, 0);
  assert.deepEqual(wrong(JSON.parse(readFileSync(join(r.root, 'shell.json'), 'utf8')), listOf(r.root)), []);
  const bad = r.run('--check');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /in the commit: \.\/js\/a\.js has changed/);
  assert.match(bad.stderr, /tree is not clean \(shell\.json\)/);
});

test('--check fails: no origin/main, a V that is not newer, two Vs, a file left out of the commit, anything uncommitted', t => {
  const fails = (r, re) => { const got = r.run('--check'); assert.equal(got.status, 1, got.stdout); assert.match(got.stderr, re); };
  const made = (v = 'ct-v2') => { const r = repo(t); r.published(); r.bump(v); assert.equal(r.run().status, 0); r.commit(); return r; };

  let r = repo(t); r.git('init', '-q'); r.run(); r.commit();
  fails(r, /NO origin\/main/);
  r = repo(t); r.published();
  fails(r, /V is ct-v1 and origin\/main has ct-v1/);
  r = made(); r.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  fails(r, /V is ct-v2 and origin\/main has ct-v2/);
  r = made(); r.put('js/version.js', "export const V = 'ct-v1';"); r.commit();
  fails(r, /version\.js is not ct-v2/);
  r = made(); r.git('rm', '-q', '--cached', 'js/a.js'); r.git('commit', '-qm', 'out');
  fails(r, /js\/a\.js is listed and is not there/);
  r = made(); r.put('notes.txt', 'x');
  fails(r, /not clean \(notes\.txt\)/);
  r = made(); r.put('js/a.js', 'export const a = 3;');
  fails(r, /not clean/);
  r = made(); r.git('rm', '-q', 'shell.json'); r.git('commit', '-qm', 'out');
  fails(r, /there is no shell\.json/);
});

test('tools/live.mjs fails when the site does not serve the V it was started from', async t => {
  const mine = readWorker(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')).v;
  const old = `ct-v${+mine.slice(4) - 1}`;
  const asked = [];
  const srv = http.createServer((q, res) => { asked.push(q.url); res.end(q.url === '/app/sw.js' ? sw(old, ['./']) : '{}'); });
  await new Promise(done => srv.listen(0, '127.0.0.1', done));
  t.after(() => srv.close());
  const tool = fileURLToPath(new URL('../tools/live.mjs', import.meta.url));
  const child = spawn(process.execPath, [tool], { env: { ...process.env, CT_LIVE: `http://127.0.0.1:${srv.address().port}/app` }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 });
  let out = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', d => { out += d; });
  const code = await new Promise(done => child.on('close', done));
  assert.equal(code, 1, out);
  assert.match(out, new RegExp(`FAIL the site serves ${mine}[\\s\\S]*it serves ${old}`));
  assert.deepEqual(asked, ['/app/sw.js'], 'nothing else is tried');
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
  const now = () => wrong(list, listOf(r.root));
  r.put('data/p.json', '[2]');
  assert.deepEqual(now(), ['./data/p.json has changed']);
  r.put('data/p.json', '[1]'); r.put('data/q.json', 'q');
  assert.deepEqual(now(), ['./data/q.json is not in shell.json']);
  r.published(); r.bump('ct-v2'); r.put('sw.js', sw('ct-v2', ['./', './index.html', './js/a.js', './js/version.js', './data/kept.json']));
  assert.equal(r.run().status, 0); r.commit();
  assert.equal(r.run('--check').status, 0, 'the data files of the commit are listed the same way');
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
