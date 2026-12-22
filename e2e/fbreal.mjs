// The REAL Firebase 10.12.2 SDK through the app's own js/fb.js (not the fake of e2e/fakefb.mjs, which cannot show this): on a link where Auth's first
// accounts:lookup hangs, Firestore's request queue serves nothing, not even a read of the device's own cache, until Auth answers, and Auth waits for the
// lookup's whole timeout (30 to 60 s). js/startfetch.js gives that one lookup 1.2 s on a device that signed in before. Measured here: the lookup answers
// at once / hangs / answers in 0.8 s; and with the guard off (a redirect sign-in under way; a first sign-in) nothing may be answered while it hangs.
// Needs the internet (the SDK comes from gstatic.com; Google's servers themselves are intercepted and never reached), so it is NOT in e2e/run.mjs.
//   node e2e/fbreal.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const PAGE = `<!doctype html><script type=module>
import { auth, db } from '/js/fb.js';
import { onAuthStateChanged, signInAnonymously } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
const M = new URLSearchParams(location.search);
window.R = {}; const t0 = performance.now(), el = () => Math.round(performance.now() - t0);
onAuthStateChanged(auth, u => { R.auth ??= [el(), u && u.uid]; });
if (M.get('seed')) { await signInAnonymously(auth); db.doc('users/u1/data/app').set({ hi: 1 }).catch(() => {}); await new Promise(r => setTimeout(r, 1500)); R.seeded = true; }
else db.doc('users/u1/data/app').getCached().then(d => { R.cache = [el(), d.data()]; }, e => { R.cache = [el(), String(e)]; });
</script>`;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');

export async function fbreal({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const now = Math.floor(Date.now() / 1000), jwt = b64({ alg: 'none' }) + '.' + b64({ sub: 'u1', user_id: 'u1', iat: now, exp: now + 3600, aud: 'demo', iss: 'x' }) + '.x';
  const ctx = await browser.newContext(); let lookup = 'ok';
  await ctx.route('**/fbreal-page*', r => r.fulfill({ status: 200, contentType: 'text/html', body: PAGE }));
  await ctx.route(/googleapis\.com/, async r => {
    const u = r.request().url(), J = o => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) }).catch(() => {});
    if (/accounts:signUp/.test(u)) return J({ idToken: jwt, refreshToken: 'r', expiresIn: '3600', localId: 'u1' });
    if (/accounts:lookup/.test(u)) { if (lookup === 'hang') return; if (lookup === 'slow') await new Promise(res => setTimeout(res, 800)); return J({ users: [{ localId: 'u1' }] }); }
    /* Firestore: hangs, always (the device's own copy is all there is) */
  });
  let p = await ctx.newPage();
  try { await p.goto(url + '/fbreal-page?seed=1'); await p.waitForFunction(() => window.R && R.seeded, null, { timeout: 25000 }); }
  catch (e) { console.log('fbreal: the SDK did not load (no internet?): skipped'); await ctx.close(); return 0; }
  await p.evaluate(() => localStorage.setItem('ctUid', 'u1')); await p.close(); // (a device that signed in before)
  const run = async (name, mode, { flag = null, ctUid = 'u1' } = {}) => {
    lookup = mode; p = await ctx.newPage();
    await p.goto(url + '/fbreal-page?seed=0'); // (a throwaway load to set the flags on the origin, then the measured one)
    await p.evaluate(([f, u]) => { f ? localStorage.setItem('ctRedirect', '1') : localStorage.removeItem('ctRedirect'); u ? localStorage.setItem('ctUid', u) : localStorage.removeItem('ctUid'); }, [flag, ctUid]);
    await p.goto(url + '/fbreal-page'); await p.waitForTimeout(5000);
    const R = await p.evaluate(() => window.R); console.log(`  ${name}: ${JSON.stringify(R)}`); await p.close(); return R;
  };
  const a = await run('the lookup answers at once', 'ok');
  check(a.auth && a.auth[0] < 1500 && a.cache && a.cache[1] && a.cache[1].hi === 1, 'lookup ok: Auth and the device copy answer at once');
  const b = await run('the lookup hangs', 'hang');
  check(b.auth && b.auth[0] >= 1000 && b.auth[0] < 2000 && b.auth[1] === 'u1', `lookup hangs: Auth answers at about 1.2 s with the kept user (${JSON.stringify(b.auth)})`);
  check(b.cache && b.cache[0] < 2000 && b.cache[1] && b.cache[1].hi === 1, `lookup hangs: the device copy is read right after (${JSON.stringify(b.cache)})`);
  const c = await run('the lookup answers in 0.8 s (a slow link)', 'slow');
  check(c.auth && c.auth[0] >= 700 && c.auth[0] < 1200 && c.auth[1] === 'u1', `slow lookup: the real answer is used (${JSON.stringify(c.auth)})`);
  const d = await run('the lookup hangs, a redirect sign-in is under way (no guard)', 'hang', { flag: true });
  check(!d.auth && !d.cache, 'redirect sign-in under way: the lookup is left alone (nothing answered in 5 s)');
  const e = await run('the lookup hangs, no kept uid: a first sign-in (no guard)', 'hang', { ctUid: null });
  check(!e.auth && !e.cache, 'first sign-in: the lookup is left alone');
  await ctx.close();
  for (const f of failures) console.log('  FAIL ' + f);
  console.log(failures.length ? `fbreal: ${failures.length} failures` : 'fbreal: ok');
  return failures.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(), browser = await chromium.launch(); const n = await fbreal({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0); }
