// Sign-in with an email address and a password (js/mailsign.js), on the real start path: the Firebase modules are stand-ins (e2e/fakefb.mjs for
// Firestore; the auth functions below, with the accounts kept here in the test), and the fake database answers only a session whose token says the
// address is confirmed and whose address is on the list, as firestore.rules does. No request leaves the machine, no email is sent, every address
// and password is made up. Create, confirm, sign in, wrong password, forgotten password, not on the list, not confirmed at a restart, a token from
// before the confirmation, method switched off, offline; a Google start fetches none of it. English and Hebrew, a 360 px phone and a computer.
//   node e2e/mailsign.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { launch, shot, errors, noHorizontalScroll, visibleEnglish } from './helpers.mjs';
import { installFake, dbServer, FAKES } from './fakefb.mjs';
import { serve } from './serve.mjs';
import { HE } from '../js/i18n-he.js';

const INVITED = 'friend@example.com', STRANGER = 'stranger@example.com', GOOGLE = 'google.person@example.com';
const PASS = 'made-up-pass-1', BAD = 'made-up-pass-2';

// the auth server: accounts, the one session of the browser context (as the SDK keeps it on the device), the emails it would have sent
function authServer() {
  const s = { accounts: new Map(), session: null, mails: [], off: false, approved: new Set([INVITED, GOOGLE]) };
  const acct = () => s.session && s.accounts.get(s.session.email);
  const user = () => (s.session ? { uid: acct().uid, email: s.session.email, emailVerified: s.session.cached, providerData: acct().providers.map(providerId => ({ providerId })) } : null);
  const begin = email => { const a = s.accounts.get(email); s.session = { email, cached: a.verified, token: a.verified }; return { user: user() }; };
  const fail = code => ({ error: code });
  s.add = (email, pass, { verified = false, providers = ['password'] } = {}) => s.accounts.set(email, { uid: 'u1', pass, verified, providers });
  s.begin = begin;
  s.op = (op, a) => {
    if (op === 'session') return { user: user() };
    if (op === 'signOut') { s.session = null; return {}; }
    if (op === 'rules') return { ok: !!s.session && s.session.token && s.approved.has(s.session.email) };
    if (op === 'reload') { s.session.cached = acct().verified; return { user: user() }; }
    if (op === 'token') { if (a.force) s.session.token = acct().verified; return { claims: { email_verified: s.session.token } }; }
    if (op === 'send') { s.mails.push({ kind: 'verify', to: s.session.email, lang: a.lang }); return {}; }
    if (s.off) return fail('auth/operation-not-allowed');
    if (op === 'create') { if (s.accounts.has(a.email)) return fail('auth/email-already-in-use'); s.add(a.email, a.pass); return begin(a.email); }
    if (op === 'signIn') { const x = s.accounts.get(a.email); return x && x.pass && x.pass === a.pass ? begin(a.email) : fail('auth/invalid-credential'); }
    if (op === 'reset') { if (!s.accounts.has(a.email)) return fail('auth/user-not-found'); s.mails.push({ kind: 'reset', to: a.email, lang: a.lang }); return {}; }
    return fail('auth/internal-error');
  };
  return s;
}
// the auth functions the page imports: each asks the server above
const AUTH = `
const ask = async (op, a = {}) => {
  if (!navigator.onLine) { const e = new Error('offline'); e.code = 'auth/network-request-failed'; throw e; }
  const r = await (await fetch('https://identitytoolkit.googleapis.com/mailfake/' + op, { method: 'POST', body: JSON.stringify(a) })).json();
  if (r.error) { const e = new Error('Firebase: ' + r.error); e.code = r.error; throw e; }
  return r;
};
const auth = { currentUser: null, languageCode: null };
window.__authReady = new Promise(res => { window.__authGo = res; }); let started = false;
window.__rules = async () => (await ask('rules')).ok;
export const getAuth = () => { if (!started) { started = true; ask('session').then(r => { auth.currentUser = r.user; }, () => {}).then(() => window.__authGo()); } return auth; };
export const onAuthStateChanged = (a, cb) => { window.__authReady.then(() => setTimeout(() => cb(auth.currentUser), 0)); return () => {}; };
const inn = async (op, a) => { const r = await ask(op, a); auth.currentUser = r.user; return { user: r.user }; };
export const createUserWithEmailAndPassword = (a, email, pass) => inn('create', { email, pass });
export const signInWithEmailAndPassword = (a, email, pass) => inn('signIn', { email, pass });
export const sendEmailVerification = async () => { await ask('send', { lang: auth.languageCode }); };
export const sendPasswordResetEmail = async (a, email) => { await ask('reset', { email, lang: auth.languageCode }); };
export const reload = async u => { const r = await ask('reload'); Object.assign(u, r.user); };
export const getIdTokenResult = async () => ask('token');
export const getIdToken = async (u, force) => { await ask('token', { force: !!force }); return 'made-up-token'; };
export class GoogleAuthProvider { setCustomParameters() {} }
export const signInWithPopup = async () => ({ user: auth.currentUser }); export const signInWithRedirect = async () => {}; export const getRedirectResult = async () => null;
export const signOut = async () => { await ask('signOut'); auth.currentUser = null; };
`;
function firestoreFake(dbUrl) {
  let src = FAKES()['firebase-firestore.js'];
  const swap = (a, b) => { if (!src.includes(a)) throw new Error('fakefb changed: ' + a); src = src.replace(a, b); };
  swap("const FSURL = new URLSearchParams(location.search).get('fsurl');", `const FSURL = ${JSON.stringify(dbUrl)};`); // (the app's own reloads drop ?fsurl)
  swap('const away = async () => {', "const away = async () => { if (window.__rules && !(await window.__rules())) { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; throw e; }");
  return src;
}

const PHONE = { phone: true, size: { width: 360, height: 740 } }, DESK = { phone: false, size: { width: 1280, height: 900 } };

export async function mailsign({ url, browser }) {
  const failures = [];
  const data = { meta: { v: 1, xp: { total: 0 }, startedAt: Date.now() - 864e5, introDone: true }, games: {}, reviews: {}, deck: {} };
  const db = await dbServer(0, data);
  for (const [dev, lang] of [[PHONE, 'en'], [PHONE, 'he'], [DESK, 'en'], [DESK, 'he']]) {
    const tag = `${dev.phone ? 'phone' : 'computer'}-${lang}`;
    const check = (c, m) => { if (!c) { failures.push(`${tag}: ${m}`); console.log(`  FAIL ${tag}: ${m}`); } return c; };
    const T = s => (lang === 'he' ? HE[s] || HE[s.replace(/\d+/, '⟦0⟧')]?.replace('⟦0⟧', s.match(/\d+/)?.[0]) || `(no Hebrew for: ${s})` : s);
    const server = authServer();
    server.add(GOOGLE, '', { verified: true, providers: ['google.com'] });
    const { page, ctx, close } = await launch({ phone: dev.phone, lang, baseURL: url, browser });
    await page.setViewportSize(dev.size);
    const asked = [];
    await ctx.route(/^https:\/\/(securetoken|firestore)\.googleapis\.com\/|firebaseapp\.com|api\.chess\.com|lichess\.org/, r => { asked.push(r.request().url()); r.abort(); });
    await installFake(ctx);
    await ctx.route('https://identitytoolkit.googleapis.com/mailfake/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(server.op(new URL(r.request().url()).pathname.split('/').pop(), JSON.parse(r.request().postData() || '{}'))) }));
    await ctx.route('https://www.gstatic.com/firebasejs/**/firebase-auth.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: AUTH }));
    await ctx.route('https://www.gstatic.com/firebasejs/**/firebase-firestore.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: firestoreFake(db.url) }));
    const loaded = [], urls = [];
    page.on('request', r => { urls.push(r.url()); if (/mailsign|i18n-he-mail/.test(r.url())) loaded.push(r.url().split('/').pop()); });
    const errs = errors(page);

    // started: the sign-in screen, the confirm screen, or the app
    const booted = () => page.waitForFunction(() => document.querySelector('#view #gsign, #view #mdone') || (window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel')), null, { timeout: 90000 });
    const start = async (hash = 'today') => { await page.goto('about:blank'); await page.goto(`${url}/#${hash}`); await booted(); }; // (a change of #hash alone is no new start)
    const see = async (sel, what) => { await page.waitForSelector(sel, { state: 'visible', timeout: 30000 }).catch(() => check(false, `no ${what || sel}`)); };
    const says = async (sel, en, more = '') => { const want = [T(en), more]; const ok = await page.waitForFunction(([s, w]) => { const t = document.querySelector(s)?.textContent || ''; return w.every(x => t.includes(x)); }, [sel, want], { timeout: 15000 }).then(() => true, () => false);
      check(ok, `expected "${en}" in ${sel}, got "${await page.evaluate(s => document.querySelector(s)?.textContent, sel)}"`); };
    const inApp = async what => { const ok = await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel, #view .mailbox, #gsign, #view .banner.stop') && !document.body.classList.contains('setup'), null, { timeout: 60000 }).then(() => true, () => false); check(ok, `${what}: the app did not open: ${await page.evaluate(() => document.querySelector('#view')?.textContent.slice(0, 200))}`); };
    const look = async name => {
      await page.waitForTimeout(350);
      check((await noHorizontalScroll(page)).ok, `${name}: horizontal scroll`);
      if (lang === 'he') { const en = await visibleEnglish(page, [INVITED, STRANGER, GOOGLE, 'Friend'], '#view'); check(!en.length, `${name}: English left: ${JSON.stringify(en)}`); }
      await shot(page, `mail-${tag}-${name}`);
    };
    const fill = async (email, pass) => { await page.fill('#memail', email); if (pass !== undefined) await page.fill('#mpass', pass); };
    const send = () => page.press('#mpass', 'Enter');
    const passLeft = () => page.evaluate(() => document.querySelector('#mpass')?.value ?? '');
    const openForm = async () => { await see('#esign', 'the email button'); await page.click('#esign'); await see('#mform', 'the form'); };
    const signOutInApp = async () => { await page.evaluate(() => { location.hash = 'settings-data'; }); await see('#sout', 'Sign out in Settings'); await page.click('#sout'); await page.click('#sout'); await see('#gsign', 'the sign-in screen after signing out'); };

    // ---- the sign-in screen and the form ----
    await start();
    await see('#esign');
    const order = await page.evaluate(() => ({ next: document.querySelector('#gsign').nextElementSibling?.id, ghost: document.querySelector('#esign').classList.contains('ghost'), main: document.querySelectorAll('#view .hero > button:not(.ghost)').length }));
    check(order.next === 'esign' && order.ghost && order.main === 1, `one main button (Google) and the quiet one under it: ${JSON.stringify(order)}`);
    check(!loaded.includes('mailsign.js'), 'mailsign.js is not fetched before it is asked for');
    await look('1-signin');
    const under = await page.evaluate(() => document.querySelector('#esign').getBoundingClientRect().top >= document.querySelector('#gsign').getBoundingClientRect().bottom);
    check(under, 'the email button is under the Google button');
    await openForm();
    const attrs = await page.evaluate(() => [...document.querySelectorAll('#mform input')].map(i => [i.type, i.autocomplete, getComputedStyle(i).direction, i.labels[0]?.textContent]));
    check(JSON.stringify(attrs) === JSON.stringify([['email', 'username', 'ltr', T('Email')], ['password', 'current-password', 'ltr', T('Password')]]), `fields: ${JSON.stringify(attrs)}`);
    await look('2-form');
    const inks = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.mailbox h2')).color; return [...document.querySelectorAll('#mnew, #mforgot, #mback')].map(b => getComputedStyle(b).color === c); });
    check(inks.every(Boolean), `the quiet buttons are written in the card's text colour: ${inks}`);
    await send();
    await says('#mmsg', 'That is not an email address.');

    // ---- forgot password: the same answer with an account and without ----
    await page.click('#mforgot');
    await says('#mmsg', 'Type your email address first.');
    for (const who of [STRANGER, GOOGLE]) {
      await fill(who);
      await page.click('#mforgot');
      await says('#mmsg', 'If there is an account for', who);
      await says('#mmsg', 'an email is on its way.');
      await page.evaluate(() => { document.querySelector('#mmsg').textContent = ''; });
    }
    await page.click('#mforgot'); await says('#mmsg', 'If there is an account for');
    check(server.mails.length === 2 && server.mails.every(m => m.kind === 'reset' && m.to === GOOGLE && m.lang === lang), `reset emails: ${JSON.stringify(server.mails)}`);
    await look('3-forgot');
    server.mails.length = 0;

    // ---- make an account ----
    await page.click('#mnew');
    await see('#meye');
    const np = await page.evaluate(() => ({ ac: document.querySelector('#mpass').autocomplete, type: document.querySelector('#mpass').type, eye: document.querySelector('#meye').getAttribute('aria-label'), kept: document.querySelector('#memail').value }));
    check(np.ac === 'new-password' && np.type === 'password' && np.eye === T('Show password') && np.kept === GOOGLE, `create form: ${JSON.stringify(np)}`);
    await fill(INVITED, 'short'); await send();
    await says('#mmsg', 'Use a password of at least 8 characters.');
    check(server.accounts.size === 1, 'no account for a short password');
    await page.fill('#mpass', PASS);
    await page.click('#meye');
    check(await page.getAttribute('#mpass', 'type') === 'text' && await page.getAttribute('#meye', 'aria-pressed') === 'true', 'the eye shows the password');
    await look('4-create');
    const eye = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('#meye')); return [c.color, c.backgroundColor]; });
    check(eye[0] !== eye[1] && !/rgba\(0, 0, 0, 0\)|transparent/.test(eye[1]), `the eye button has a face of its own, hovered or not: ${eye}`);
    if (dev.phone) { // the keyboard up: what is left of the screen is short, and the field and the button can both be brought into it
      await page.setViewportSize({ width: 360, height: 360 }); await page.focus('#mpass');
      await page.locator('#mgo').scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
      const seen = await page.evaluate(() => ['#mpass', '#mgo'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
      check(seen.every(Boolean), `with the keyboard open the password and the button are both in view: ${JSON.stringify(seen)}`);
      await shot(page, `mail-${tag}-4b-keyboard`);
      await page.setViewportSize(dev.size);
    }
    await page.click('#meye'); await send();

    // ---- confirm the address ----
    await see('#mdone', 'the confirm screen');
    await says('#mtext', 'We sent an email to', INVITED);
    await says('#mtext', 'Open the link in it, then come back here.');
    check(server.mails.length === 1 && server.mails[0].kind === 'verify' && server.mails[0].lang === lang, `one confirmation email, in the app's language: ${JSON.stringify(server.mails)}`);
    await look('5-confirm');
    await page.click('#mdone');
    await says('#mmsg', 'The address is not confirmed yet. Open the link in the email, then try again.');
    await page.click('#magain');
    await says('#mmsg', 'Wait a minute before sending it again.');
    check(server.mails.length === 1, 'not sent again within the minute');
    await page.evaluate(() => localStorage.setItem('ctMailSent', String(Date.now() - 61000)));
    await page.click('#magain');
    await says('#mmsg', 'The email was sent again.');
    check(server.mails.length === 2, 'sent again after a minute');
    await look('6-again');

    // ---- not confirmed at a restart: this screen again, never the app or a skeleton ----
    await start();
    await see('#mdone', 'the confirm screen at a restart');
    check(await page.evaluate(() => !document.querySelector('#view .skel') && document.body.classList.contains('setup')), 'no skeleton, no tabs');
    await page.waitForTimeout(9000); // (past the point where a start that hangs says so)
    check(await page.locator('#mdone').isVisible(), 'the confirm screen stays');
    await ctx.setOffline(true);
    await page.click('#mdone');
    await says('#mmsg', 'No connection. Try again.');
    await look('7-offline-confirm');
    await ctx.setOffline(false);

    // ---- coming back to the page looks by itself; the token is made anew, or the database would refuse ----
    server.accounts.get(INVITED).verified = true; // (the link in the email was opened)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await inApp('after confirming');
    check(server.session?.token === true, 'the token was made anew');
    check(!/permission|can't use/.test(await page.evaluate(() => document.querySelector('#view').textContent)), 'no refusal after confirming');
    await look('8-in');

    // ---- Settings, sign out, sign in ----
    await page.evaluate(() => { location.hash = 'settings-data'; }); await see('#accountcard');
    const card = await page.evaluate(() => document.querySelector('#accountcard').textContent);
    check(card.includes(INVITED) && !/Google/.test(card), `Settings names the account and not Google: ${card}`);
    await page.locator('#accountcard').scrollIntoViewIfNeeded();
    await look('9-settings');
    await signOutInApp();
    check(server.session === null, 'signed out');
    await openForm();
    await fill(INVITED, BAD); await send();
    await says('#mmsg', 'The address or the password is wrong.');
    check(await passLeft() === '', 'the password field is cleared');
    await look('10-wrong');
    await fill('nobody@example.com', BAD); await send();
    await says('#mmsg', 'The address or the password is wrong.');
    await page.click('#mnew'); await fill(INVITED, PASS); await send();
    await says('#mmsg', 'There is already an account for this address. If you used Google before, go back and sign in with Google. If not, sign in here.');
    await look('11-in-use');
    await page.click('#mback');
    await fill(INVITED, PASS); await send();
    await inApp('signing in');

    // ---- confirmed on another device: the kept token still says "not confirmed" ----
    server.session.token = false;
    await start();
    await inApp('a start with an old token');
    check(server.session?.token === true, 'the old token was made anew at the start');
    await signOutInApp();

    // ---- not on the list ----
    server.add(STRANGER, PASS, { verified: true });
    await openForm();
    await fill(STRANGER, PASS); await send();
    await says('#smsg', "This address can't use the app yet. Ask the person who invited you to add it, or sign in with another account.");
    await page.waitForTimeout(500);
    check(server.session === null, 'signed out again');
    // which address was refused: on his screen, never in the address bar or kept
    const unseen = async (who, what) => { const at = await page.evaluate(() => JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }])); check(!at.includes(who) && !at.includes(encodeURIComponent(who)), `${what}: the refused address is on the screen only`); };
    await says('#sas', 'The address you signed in with:', STRANGER);
    check(await page.evaluate(() => document.querySelector('#sas bdi')?.dir === 'ltr'), 'the address reads left to right');
    await unseen(STRANGER, 'email');
    check(await page.locator('#gsign').isVisible() && await page.locator('#esign').isVisible(), 'the sign-in screen, both ways in');
    await look('12-not-listed');

    // ---- the method switched off ----
    server.off = true;
    await start();
    await openForm();
    await fill(INVITED, PASS); await send();
    await says('#mmsg', 'Email sign-in is not switched on yet.');
    await page.click('#mforgot');
    await says('#mmsg', 'Email sign-in is not switched on yet.');
    await look('13-off');
    await page.click('#mnew'); await fill('new@example.com', PASS); await send();
    await says('#mmsg', 'Email sign-in is not switched on yet.');
    server.off = false;

    // ---- offline ----
    await page.click('#mback');
    await ctx.setOffline(true);
    await fill(INVITED, PASS); await send();
    await says('#mmsg', 'No connection. Try again.');
    await page.click('#mforgot');
    await says('#mmsg', 'No connection. Try again.');
    await look('14-offline');
    await ctx.setOffline(false);
    await page.click('#mback');
    await see('#gsign', 'Back returns to the sign-in screen');

    // ---- an account with Google: none of this is fetched, the old words stay ----
    server.begin(GOOGLE);
    loaded.length = 0;
    await start();
    await inApp('a Google start');
    check(!loaded.includes('mailsign.js'), `a Google start fetches no mailsign.js: ${loaded}`);
    server.approved.delete(GOOGLE);
    await page.evaluate(() => { try { localStorage.removeItem('ctUid'); } catch (e) { /* none */ } });
    await start();
    await says('#smsg', "This Google account can't use the app yet. Ask the person who invited you to add it, or sign in with another account.");
    await says('#sas', 'The address you signed in with:', GOOGLE);
    await unseen(GOOGLE, 'Google');
    await look('15-google-not-listed');

    // ---- nothing typed is in an address or kept on the device ----
    const kept = await page.evaluate(() => JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }]));
    check(![PASS, BAD].some(x => kept.includes(x)) && ![INVITED, STRANGER].some(x => kept.includes(x)), `no address or password on the device or in the URL`);
    const spelled = urls.filter(u => [PASS, BAD, INVITED, STRANGER, encodeURIComponent(INVITED)].some(x => u.includes(x)));
    check(!spelled.length, `no address or password in a request's URL: ${spelled.length}`);
    check(!asked.length, `no request to the real services: ${asked}`);
    const bad = errs.list.filter(e => !/permission|insufficient|offline|ERR_INTERNET_DISCONNECTED|Failed to load resource|Failed to fetch/i.test(e));
    check(!bad.length, `page errors: ${bad.slice(0, 5).join(' | ')}`);
    console.log(`  ${tag}: done, ${failures.filter(f => f.startsWith(tag)).length} failures`);
    await close();
  }
  db.close();
  console.log(failures.length ? `mailsign: ${failures.length} failures` : 'mailsign: ok');
  return failures.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(), browser = await chromium.launch(); const n = await mailsign({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0); }
