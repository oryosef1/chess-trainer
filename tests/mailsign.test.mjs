// Sign-in with an email address and a password (js/mailsign.js): what it says, and what it does with each state of an account. Firebase is a stand-in
// here (no request leaves the machine); every address and password is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const M = await import('../js/mailsign.js');
const { hasHebrew } = await import('../js/i18n.js');
const { NO_NET } = await import('../js/neterr.js');

const EMAIL = 'friend@example.com', PASS = 'made-up-pass-1';
const boom = code => Object.assign(new Error(`Firebase: refused for ${EMAIL} (${code}).`), { code });
// a stand-in for the auth functions: `acct` is the account as the server has it, `calls` what was asked, `fail` { fn: code } what goes wrong
function fake({ acct = null, claims = null, fail = {} } = {}) {
  const calls = [], F = { auth: {}, calls, acct, claims: claims || { email_verified: !!acct?.emailVerified } };
  const step = (name, ...a) => { calls.push([name, ...a]); if (fail[name]) throw boom(fail[name]); };
  const user = () => ({ uid: 'u9', email: EMAIL, emailVerified: !!F.acct?.verifiedAtStart, providerData: [{ providerId: 'password' }] });
  F.sdk = {
    createUserWithEmailAndPassword: async (auth, email, pass) => { step('create', auth.languageCode, email, pass); return { user: user() }; },
    signInWithEmailAndPassword: async (auth, email, pass) => { step('signIn', email, pass); return { user: user() }; },
    sendEmailVerification: async (u, ...more) => step('send', F.auth.languageCode, more.length),
    sendPasswordResetEmail: async (auth, email) => step('reset', auth.languageCode, email),
    reload: async u => { step('reload'); u.emailVerified = !!F.acct?.emailVerified; },
    getIdTokenResult: async () => { step('token'); return { claims: F.claims }; },
    getIdToken: async (u, force) => { step('newToken', force); F.claims = { email_verified: u.emailVerified }; return 't'; },
    signOut: async () => step('signOut'),
  };
  F.user = user;
  return F;
}
const names = F => F.calls.map(c => c[0]);

test('a wrong address and a wrong password give the same words', () => {
  const said = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'].map(c => M.mailFail(boom(c)));
  for (const s of said) assert.deepEqual(s, { say: 'The address or the password is wrong.', code: '' });
});

test('each thing that goes wrong has its plain sentence', () => {
  const say = c => M.mailFail(boom(c)).say;
  assert.equal(say('auth/operation-not-allowed'), 'Email sign-in is not switched on yet.');
  assert.match(say('auth/email-already-in-use'), /already an account.*Google/);
  assert.match(say('auth/weak-password'), /too weak/);
  assert.match(say('auth/password-does-not-meet-requirements'), /too weak/);
  assert.match(say('auth/too-many-requests'), /Too many tries/);
  assert.match(say('auth/admin-restricted-operation'), /New accounts are switched off/);
  assert.match(say('auth/user-disabled'), /switched off/);
  assert.equal(say('auth/invalid-email'), 'That is not an email address.');
  assert.equal(say('auth/network-request-failed'), NO_NET);
  assert.equal(M.mailFail(boom('auth/internal-error'), false).say, NO_NET);
});

test('an error the words do not cover keeps its code, and never its message (it can hold the address)', () => {
  const f = M.mailFail(boom('auth/internal-error'));
  assert.deepEqual(f, { say: 'It did not work. Try again.', code: 'auth/internal-error' });
  assert.ok(!JSON.stringify([f, M.mailFail(new Error(EMAIL)), M.mailFail(null)]).includes(EMAIL));
});

test('the form stops a bad address and a short new password before anything is sent; an old password is the server\'s to judge', () => {
  assert.equal(M.formProblem(false, 'friend', PASS), M.SAY.notEmail);
  assert.equal(M.formProblem(true, '', PASS), M.SAY.notEmail);
  assert.equal(M.formProblem(true, EMAIL, '1234567'), M.SAY.short);
  assert.equal(M.formProblem(true, EMAIL, '12345678'), '');
  assert.equal(M.formProblem(false, EMAIL, ''), M.SAY.noPass);
  assert.equal(M.formProblem(false, EMAIL, '123456'), '');
});

test('every sentence has Hebrew', () => {
  for (const s of [...Object.values(M.SAY), NO_NET]) assert.ok(hasHebrew(s), s);
  // and every line the screens write
  const src = readFileSync(new URL('../js/mailsign.js', import.meta.url), 'utf8');
  const lines = [...src.matchAll(/part\('span', '([^']+)'\)/g)].map(m => m[1]);
  assert.ok(lines.length >= 6);
  for (const s of [...lines, 'Use email instead', 'Sign in with email', 'Create an account', 'Forgot password?', 'Sign in', 'Email', 'Password', 'Show password', 'At least 8 characters.',
    'Opening…', 'Confirm your email', 'Check the spam folder too.', 'I opened the link', 'Send it again', 'Sign out', 'Back',
    "This address can't use the app yet. Ask the person who invited you to add it, or sign in with another account.", 'The address you signed in with:']) assert.ok(hasHebrew(s), s);
});

test('making an account sends the confirmation email in the app\'s language, with no address of ours in it', async () => {
  store.clear();
  const F = fake();
  await M.createAccount(F, EMAIL, PASS, 'he');
  assert.deepEqual(F.calls, [['create', 'he', EMAIL, PASS], ['send', 'he', 0]]);
  assert.deepEqual([...store.keys()], ['ctMailSent']);
});

test('an account whose first email did not go is still made, and the screen is told', async () => {
  store.clear();
  const F = fake({ fail: { send: 'auth/too-many-requests' } });
  await M.createAccount(F, EMAIL, PASS, 'en');
  assert.equal(store.get('ctMailUnsent'), 'u9');
  assert.ok(!store.has('ctMailSent'));
});

test('nothing the device keeps holds an address or a password', async () => {
  store.clear();
  const F = fake();
  await M.createAccount(F, EMAIL, PASS, 'en');
  await M.signInMail(F, EMAIL, PASS);
  await M.forgot(F, EMAIL, 'en');
  const all = JSON.stringify([...store]);
  assert.ok(!all.includes(EMAIL) && !all.includes(PASS), all);
  const src = readFileSync(new URL('../js/mailsign.js', import.meta.url), 'utf8');
  assert.ok(!/console\.|sessionStorage|indexedDB|location\.(href|search)\s*=|encodeURIComponent/.test(src));
});

test('a forgotten password answers the same whether there is an account or not; other trouble is said', async () => {
  const F = fake();
  await M.forgot(F, EMAIL, 'he');
  assert.deepEqual(F.calls, [['reset', 'he', EMAIL]]);
  await M.forgot(fake({ fail: { reset: 'auth/user-not-found' } }), EMAIL, 'en');
  await assert.rejects(M.forgot(fake({ fail: { reset: 'auth/too-many-requests' } }), EMAIL, 'en'), e => e.code === 'auth/too-many-requests');
});

test('a start with an address not confirmed does not go on', async () => {
  const F = fake({ acct: { verifiedAtStart: false } });
  assert.equal(await M.tokenReady(F, F.user()), false);
  assert.deepEqual(names(F), []);
});

test('a confirmed address with a token from before gets a new one; a fresh token is left alone', async () => {
  const old = fake({ acct: { verifiedAtStart: true }, claims: { email_verified: false } });
  assert.equal(await M.tokenReady(old, old.user()), true);
  assert.deepEqual(old.calls, [['token'], ['newToken', true]]);
  const fine = fake({ acct: { verifiedAtStart: true }, claims: { email_verified: true } });
  assert.equal(await M.tokenReady(fine, fine.user()), true);
  assert.deepEqual(names(fine), ['token']);
});

test('a start is never held for good by the token: an error or no answer goes on', async () => {
  const off = fake({ acct: { verifiedAtStart: true }, fail: { token: 'auth/network-request-failed' } });
  assert.equal(await M.tokenReady(off, off.user()), true);
  const hang = fake({ acct: { verifiedAtStart: true } });
  hang.sdk.getIdTokenResult = () => new Promise(() => {});
  assert.equal(await M.tokenReady(hang, hang.user(), 20), true);
});

test('a token known to say "not confirmed" never goes on to the database: a slow or failed new one asks again on the confirm screen', async () => {
  const slow = fake({ acct: { verifiedAtStart: true }, claims: { email_verified: false } });
  slow.sdk.getIdToken = () => new Promise(() => {});
  assert.equal(await M.tokenReady(slow, slow.user(), 20), false);
  const failed = fake({ acct: { verifiedAtStart: true }, claims: { email_verified: false } });
  failed.sdk.getIdToken = async () => { throw Object.assign(new Error('x'), { code: 'auth/network-request-failed' }); };
  assert.equal(await M.tokenReady(failed, failed.user()), false);
});

test('"I opened the link": not yet, then in with a new token', async () => {
  const F = fake({ acct: { emailVerified: false } }), u = F.user();
  assert.equal(await M.checkAddress(F, u), 'wait');
  assert.deepEqual(names(F), ['reload']);
  F.acct.emailVerified = true;
  assert.equal(await M.checkAddress(F, u), 'in');
  assert.deepEqual(F.calls.slice(-2), [['reload'], ['newToken', true]]); // (the token is forced: the old one still says "not confirmed")
});

test('a sign-in that no longer works is told apart from no connection', async () => {
  for (const c of ['auth/user-token-expired', 'auth/user-disabled', 'auth/user-not-found']) {
    const F = fake({ fail: { reload: c } });
    assert.equal(await M.checkAddress(F, F.user()), 'gone', c);
  }
  const F = fake({ fail: { reload: 'auth/network-request-failed' } });
  await assert.rejects(M.checkAddress(F, F.user()));
});

test('the email goes again once a minute at most', () => {
  assert.equal(M.resendWait(0, 1e9), 0);
  assert.equal(M.resendWait(1e9, 1e9 + 1000), 59000);
  assert.equal(M.resendWait(1e9, 1e9 + 60000), 0);
  assert.equal(M.resendWait(1e9 + 9e6, 1e9), 60000); // (a clock set back holds it a minute, not for hours)
});

test('the app loads js/mailsign.js only for email sign-in, and the worker saves it for offline', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(!/^import[^\n]*mailsign/m.test(app));
  assert.ok(app.includes("import('./mailsign.js')"));
  assert.ok(sw.includes("'./js/mailsign.js'") && sw.includes("'./js/i18n-he-mail.js'"));
});
