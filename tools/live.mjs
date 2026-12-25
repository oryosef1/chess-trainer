// The check after a release: the published site's own files, played as a returning player. Run it from the checkout that was pushed: the site
// must serve that checkout's V (not deployed yet, or the push did not happen: it fails).
//   node tools/live.mjs [backup.json]          (CT_LIVE=<address>: another copy of the site than the published one)
// 0. The site serves one whole version: every SHELL file of its sw.js, and every data file, is byte for byte what its shell.json lists (an install takes nothing else,
// so a release that was not stamped, tools/stamp.mjs, never reaches an installed app: this is where it shows). 1. A fresh visitor on the real address reaches the sign-in screen. 2. The same files through a small local proxy: the page is then on
// localhost, so ?dev (memory mode, no sign-in, nothing saved) works, with the backup loaded. Every main page must open with no error.
import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors } from '../e2e/helpers.mjs';
import { readWorker, sha, wrong } from './stamp.mjs';

const SITE = new URL((process.env.CT_LIVE || 'https://oryosef1.github.io/chess-trainer').replace(/\/*$/, '/')), PATH = SITE.pathname.replace(/\/$/, '');
const backup = process.argv[2], web = SITE.protocol === 'https:' ? https : http;
let bad = 0;
const check = (what, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '  ' + detail : ''}`); if (!ok) bad++; };

const get = async f => {
  const r = await fetch(new URL(f, SITE), { cache: 'no-store', headers: { 'user-agent': 'curl/8' }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${f} ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
};
const mine = readWorker(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')).v;
try {
  const served = readWorker(String(await get('sw.js'))).v;
  if (served !== mine) { check(`the site serves ${mine}, the version this check was started from`, false, `it serves ${served}: not deployed yet (try again in a few minutes), not pushed, or this checkout is another release`); console.log('1 FAILED'); process.exit(1); }
} catch (e) { check('the site has sw.js', false, e.message); console.log('1 FAILED'); process.exit(1); }
try {
  const { v, shell } = readWorker(String(await get('sw.js'))), listed = JSON.parse(await get('shell.json'));
  const files = {}, data = {}, todo = [...shell.map(e => [e, files]), ...Object.keys(listed.data || {}).map(e => [e, data])];
  await Promise.all(Array.from({ length: 8 }, async () => { for (let t; (t = todo.shift()) !== undefined;) t[1][t[0]] = sha(await get(t[0])); }));
  const problems = wrong(listed, { v, files, data });
  check(`the site serves ${v} as its shell.json lists it (${shell.length} files, ${Object.keys(data).length} data files)`, !problems.length, problems.slice(0, 5).join(' | '));
} catch (e) { check('the site has sw.js, shell.json and every SHELL file', false, e.message); }

{ const { page, close } = await launch({ phone: true, baseURL: SITE.href.replace(/\/$/, '') });
  const errs = errors(page), t = Date.now();
  await page.goto(SITE.href);
  const ok = await page.waitForFunction(() => /Sign in with Google/.test(document.body.innerText), null, { timeout: 40000 }).then(() => true, () => false);
  check('a fresh visitor reaches the sign-in screen', ok && !errs.list.length, `${Date.now() - t} ms ${errs.list.slice(0, 2).join(' | ')}`);
  await close(); }

const agent = new web.Agent({ keepAlive: true, maxSockets: 12 });
const proxy = http.createServer((q, r) => {
  if (!q.url.startsWith(PATH + '/')) { r.writeHead(404); r.end(); return; }
  web.get({ host: SITE.hostname, port: SITE.port || undefined, path: q.url, agent, headers: { 'user-agent': 'curl/8' } }, x => { const h = { ...x.headers }; delete h['strict-transport-security']; r.writeHead(x.statusCode, h); x.pipe(r); })
    .on('error', e => { r.writeHead(502); r.end(String(e)); });
});
await new Promise(done => proxy.listen(0, done));
const baseURL = `http://localhost:${proxy.address().port}${PATH}`;
for (const [name, opt] of [['phone, English', { phone: true }], ['phone, Hebrew', { phone: true, lang: 'he' }], ['computer', {}]]) {
  const { page, close } = await launch({ ...opt, baseURL });
  const errs = errors(page), failed = [], thin = [];
  page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url().split('/').pop()}`); });
  try {
    await openApp(page, 'today', { wait: 2000 });
    if (backup) await loadBackup(page, backup);
    for (const h of ['today', 'openings', 'games', 'train', 'structure', 'structure-d1', 'deck', 'week', 'settings', 'me', 'analysis']) {
      await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(2500);
      if (await page.evaluate(() => document.querySelector('#view').innerText.length < 60 || document.documentElement.scrollWidth > innerWidth)) thin.push(h);
    }
  } catch (e) { errs.list.push(e.message.slice(0, 200)); }
  check(`${name}: every main page opens`, !thin.length && !errs.list.length && !failed.length, [...thin, ...errs.list, ...failed].slice(0, 5).join(' | '));
  await close();
}
proxy.close(); agent.destroy();
console.log(bad ? `${bad} FAILED` : 'live: all passed');
process.exit(bad ? 1 : 0);
