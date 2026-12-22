// The check after a release: the published site's own files, played as a returning player.
//   node tools/live.mjs [backup.json]
// 1. A fresh visitor on the real address reaches the sign-in screen. 2. The same files through a small local proxy: the page is then on
// localhost, so ?dev (memory mode, no sign-in, nothing saved) works, with the backup loaded. Every main page must open with no error.
import http from 'node:http';
import https from 'node:https';
import { launch, openApp, loadBackup, errors } from '../e2e/helpers.mjs';

const HOST = 'oryosef1.github.io', PATH = '/chess-trainer', backup = process.argv[2];
let bad = 0;
const check = (what, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '  ' + detail : ''}`); if (!ok) bad++; };

{ const { page, close } = await launch({ phone: true, baseURL: `https://${HOST}${PATH}` });
  const errs = errors(page), t = Date.now();
  await page.goto(`https://${HOST}${PATH}/`);
  const ok = await page.waitForFunction(() => /Sign in with Google/.test(document.body.innerText), null, { timeout: 40000 }).then(() => true, () => false);
  check('a fresh visitor reaches the sign-in screen', ok && !errs.list.length, `${Date.now() - t} ms ${errs.list.slice(0, 2).join(' | ')}`);
  await close(); }

const agent = new https.Agent({ keepAlive: true, maxSockets: 12 });
const proxy = http.createServer((q, r) => {
  if (!q.url.startsWith(PATH + '/')) { r.writeHead(404); r.end(); return; }
  https.get({ host: HOST, path: q.url, agent, headers: { 'user-agent': 'curl/8' } }, x => { const h = { ...x.headers }; delete h['strict-transport-security']; r.writeHead(x.statusCode, h); x.pipe(r); })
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
