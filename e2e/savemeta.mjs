// The settings (S.meta) reach the server when they hold a list inside a list (S.meta.convOk, an engine check of "Punish his mistake"): Firestore refuses
// such a document, and refused the packed one too (`id: undefined`), so nothing in the settings was saved on an affected phone (2026-12-23). Two cases on the real
// load path with the fake Firestore, which refuses what the real one refuses: a save now, and a device whose settings were refused by the old code
// (its journal holds them): the new code sends them at the next start, and what another device saved meanwhile stays.
//   CT_E2E=savemeta npm run e2e
import { launch } from './helpers.mjs';
import { installFake, dbServer } from './fakefb.mjs';

const ready = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });
const OLD = "export const pack = b => nested(b) ? { id: b.id, v: b.v, __json: JSON.stringify(b) } : b;"; // (what ct-v47c and older ran)
const STORE = /\/js\/store\.js(\?.*)?$/; // (the page asks for it with the version in the address, ?v=ct-vNN)
const REC = { 'g1-20': [91.5, [['e2e4', 91.5], ['d2d4', 60]], 'e2e4 e7e5'] };
const open1 = d => (d && d.__json ? JSON.parse(d.__json) : d) || {};

export async function savemeta({ url, browser }) {
  const failures = [], check = (c, m) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failures.push(m); return c; };
  for (const old of [false, true]) {
    const name = old ? 'refused by the old code, then updated' : 'saved now', db = await dbServer(20);
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
    const patch = async r => { const res = await r.fetch(), t = await res.text(), n = t.replace(/^export const pack = .*$/m, () => OLD); await r.fulfill({ response: res, body: n }); };
    if (old) await ctx.route(STORE, patch);
    const go = `${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}#today`;
    await page.goto(go, { waitUntil: 'commit' }); await ready(page); await page.waitForTimeout(1500);
    // The player did something, as before any save of theirs: a start writes the settings several times by itself, and after FREE_WRITES writes with no tap
    // or key the next one waits (js/store.js; tests/idlewrites.test.mjs has that rule)
    await page.keyboard.press('Shift');
    const err = await page.evaluate(async rec => {
      const st = await import('/js/store.js'); let last = null; st.onSaveState((n, e) => { last = [n, e && e.code]; });
      const cur = await st.loadAll();
      await st.saveMeta({ ...cur.meta, convOk: rec, xp: { ...(cur.meta.xp || {}), total: ((cur.meta.xp || {}).total || 0) + 70 } }); await new Promise(r => setTimeout(r, 1500)); return last;
    }, REC);
    const before = open1(db.data.meta);
    if (!old) {
      check(!err || !err[1], `${name}: no save error (${JSON.stringify(err)})`);
      check(JSON.stringify(before.convOk) === JSON.stringify(REC), `${name}: the server has the check, whole`);
      check(db.data.meta && !('id' in db.data.meta) && typeof db.data.meta.__json === 'string', `${name}: kept as one text, without an id`);
      await page.goto('about:blank'); await page.goto(go, { waitUntil: 'commit' }); await ready(page); await page.waitForTimeout(2500);
      const again = open1(db.data.meta); check(JSON.stringify(again.convOk) === JSON.stringify(REC) && (again.xp || {}).total === (before.xp || {}).total, `${name}: a restart reads it back and keeps it`);
    } else {
      check(!!err && err[1] === 'invalid-argument' && !before.convOk, `${name}: the old code is refused, as on the affected phone (${JSON.stringify(err)})`);
      const xp0 = (before.xp || {}).total || 0;
      await page.goto('about:blank'); // (closed first: an open page hears the other device and saves its own settings again)
      db.data.meta = { ...open1(db.data.meta), otherDevice: 'kept' }; // (another device saved meanwhile)
      await ctx.unroute(STORE, patch); await page.goto(go, { waitUntil: 'commit' }); await ready(page);
      let m = {}; for (let i = 0; i < 40; i++) { m = open1(db.data.meta); if (m.convOk) break; await page.waitForTimeout(500); }
      check(JSON.stringify(m.convOk) === JSON.stringify(REC), `${name}: the update sends what was refused`);
      check((m.xp || {}).total === xp0 + 70, `${name}: with the XP earned meanwhile (${xp0} -> ${(m.xp || {}).total})`);
      check(m.otherDevice === 'kept', `${name}: and what another device saved stays`);
    }
    await close(); db.close();
  }
  console.log(failures.length ? `savemeta: ${failures.length} failures` : 'savemeta: ok');
  return failures.length;
}
