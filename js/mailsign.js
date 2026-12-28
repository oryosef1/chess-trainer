// Sign-in with an email address and a password, beside Google (js/fb.js). Loaded only when needed (js/app.js: the quiet button under Google's, and the
// start of an account that has a password only), so a Google start fetches none of it. The database lets an account in only when its sign-in token says
// the address is confirmed (firestore.rules): until the link in the confirmation email is opened there is only the confirm screen, and after it the
// token is made anew (the old one still says "not confirmed" for up to an hour).
// Nothing here logs, stores or puts in a URL an email address or a password. What the device keeps: when the last confirmation email went (ctMailSent)
// and the uid of an account whose first email did not go (ctMailUnsent).
import { NO_NET } from './neterr.js';
import { getLang, setLang, trNow, loadHe } from './i18n.js';

export const MIN_PASS = 8, RESEND_MS = 60000, TOKEN_WAIT_MS = 6000;
const SENT_KEY = 'ctMailSent', UNSENT_KEY = 'ctMailUnsent';

/* ---- what it says ---- */
export const SAY = {
  wrong: 'The address or the password is wrong.',
  notEmail: 'That is not an email address.',
  noPass: 'Type your password.',
  short: 'Use a password of at least 8 characters.',
  weak: 'That password is too weak. Use a longer one.',
  inUse: 'There is already an account for this address. If you used Google before, go back and sign in with Google. If not, sign in here.',
  tooMany: 'Too many tries. Wait a few minutes and try again.',
  off: 'Email sign-in is not switched on yet.',
  noNew: 'New accounts are switched off. Ask the person who invited you.',
  disabled: 'This account was switched off. Ask the person who invited you.',
  other: 'It did not work. Try again.',
  forgotFirst: 'Type your email address first.',
  wait: 'Wait a minute before sending it again.',
  again: 'The email was sent again.',
  notYet: 'The address is not confirmed yet. Open the link in the email, then try again.',
};
// Firebase's codes. A wrong address and a wrong password are one message: which of the two it was is nobody's business
const CODES = {
  'auth/invalid-credential': 'wrong', 'auth/invalid-login-credentials': 'wrong', 'auth/wrong-password': 'wrong', 'auth/user-not-found': 'wrong',
  'auth/invalid-email': 'notEmail', 'auth/missing-email': 'notEmail', 'auth/missing-password': 'noPass',
  'auth/weak-password': 'weak', 'auth/password-does-not-meet-requirements': 'weak',
  'auth/email-already-in-use': 'inUse', 'auth/too-many-requests': 'tooMany',
  'auth/operation-not-allowed': 'off', 'auth/admin-restricted-operation': 'noNew', 'auth/user-disabled': 'disabled',
};
// -> { say, code }: the sentence, and Firebase's code as small print only when the sentence does not cover it. The error's own message is never shown.
export function mailFail(e, online = true) {
  const code = String((e && e.code) || '');
  if (online === false || code === 'auth/network-request-failed') return { say: NO_NET, code: '' };
  return Object.hasOwn(CODES, code) ? { say: SAY[CODES[code]], code: '' } : { say: SAY.other, code };
}
export const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
// what stops the form before anything is sent ('' when nothing does). The length rule is for a new password only: an old one is the server's to judge
export function formProblem(create, email, pass) {
  if (!isEmail(email)) return SAY.notEmail;
  if (create) return pass.length < MIN_PASS ? SAY.short : '';
  return pass ? '' : SAY.noPass;
}
export const resendWait = (last, now) => Math.max(0, Math.min(RESEND_MS, last + RESEND_MS - now));

/* ---- Firebase (F = { auth, sdk }: the app's own auth and the same SDK; a test gives a stand-in) ---- */
let fire = null;
export const useFire = f => { fire = f; };
const load = async () => fire || (fire = { auth: (await import('./fb.js')).auth, sdk: await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js') });
const keep = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* no storage */ } };
const kept = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };

export async function sendConfirm(F, user, lang = 'en', now = Date.now()) {
  F.auth.languageCode = lang;
  await F.sdk.sendEmailVerification(user);
  keep(SENT_KEY, String(now)); keep(UNSENT_KEY, null);
}
// the account is made even when the email does not go: the confirm screen then says it was not sent
export async function createAccount(F, email, pass, lang = 'en') {
  F.auth.languageCode = lang;
  const { user } = await F.sdk.createUserWithEmailAndPassword(F.auth, email, pass);
  try { await sendConfirm(F, user, lang); } catch (e) { keep(SENT_KEY, null); keep(UNSENT_KEY, user.uid); }
}
export const signInMail = (F, email, pass) => F.sdk.signInWithEmailAndPassword(F.auth, email, pass);
// resolves the same whether or not there is an account for the address
export async function forgot(F, email, lang = 'en') {
  F.auth.languageCode = lang;
  try { await F.sdk.sendPasswordResetEmail(F.auth, email); }
  catch (e) { if (!e || e.code !== 'auth/user-not-found') throw e; }
}
// at a start: false while the address is not confirmed. A confirmed one whose token is from before gets a new token (without a connection the start
// goes on: the database answers for itself). Not with a token that says "not confirmed": the database would turn him away as a stranger, so the
// confirm screen asks again
export async function tokenReady(F, user, wait = TOKEN_WAIT_MS) {
  if (!user.emailVerified) return false;
  let timer, old = false; // old: the token is known to say "not confirmed", and no new one has come
  const fresh = (async () => { if (!(await F.sdk.getIdTokenResult(user)).claims.email_verified) { old = true; await F.sdk.getIdToken(user, true); old = false; } })();
  await Promise.race([fresh.catch(() => {}), new Promise(r => { timer = setTimeout(r, wait); })]);
  clearTimeout(timer);
  return !old;
}
// asks the server again. -> 'in' (confirmed, the token made anew) | 'wait' | 'gone' (this sign-in no longer works); throws what it can't tell
export async function checkAddress(F, user) {
  try {
    await F.sdk.reload(user);
    if (!user.emailVerified) return 'wait';
    await F.sdk.getIdToken(user, true);
    return 'in';
  } catch (e) {
    if (e && /^auth\/(user-token-expired|user-disabled|user-not-found|invalid-user-token)$/.test(e.code || '')) return 'gone';
    throw e;
  }
}

/* ---- the screens (o = { view, back }) ---- */
const EYE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
function screen(o, body) {
  document.body.classList.add('setup');
  o.view.innerHTML = `<section class="hero next mailbox">${body}
    <div class="langsw" id="slang" role="group" aria-label="Language" data-notr>${[['en', 'English'], ['he', 'עברית']].map(([l, n]) => `<button type="button" class="ghost" data-l="${l}" aria-pressed="${getLang() === l}">${n}</button>`).join('')}</div></section>`;
  const $ = s => o.view.querySelector(s);
  // (an aria-label is not reached by the page's translation: set here, and again when the language changes)
  const label = () => { const eye = $('#meye'); if (eye) eye.setAttribute('aria-label', trNow('Show password')); };
  const relabel = () => { label(); if (getLang() === 'he') loadHe().then(label, () => {}); };
  relabel();
  for (const b of o.view.querySelectorAll('#slang [data-l]')) b.onclick = () => {
    setLang(b.dataset.l); document.documentElement.dir = getLang() === 'he' ? 'rtl' : 'ltr';
    for (const x of o.view.querySelectorAll('#slang [data-l]')) x.setAttribute('aria-pressed', x === b);
    relabel();
  };
  return $;
}
const part = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
const address = email => { const el = part('bdi', email); el.dir = 'ltr'; el.setAttribute('data-notr', ''); return el; }; // (never translated, never sent anywhere)
function tell(el, say, ok = false, code = '') {
  el.className = ok ? 'msg ok' : 'msg bad';
  el.replaceChildren(...(say ? [part('span', say)] : []));
  if (code) { const s = part('small', code); s.className = 'note'; s.dir = 'ltr'; s.setAttribute('data-notr', ''); s.style.display = 'block'; el.append(s); }
}
const failed = (el, e) => { const f = mailFail(e, navigator.onLine); tell(el, f.say, false, f.code); };
// on to the app (or back to the sign-in screen): the start runs again with the sign-in as it is now
function leave(o) {
  o.view.innerHTML = '<section class="hero next mailbox"><p class="msg" role="status">Opening…</p></section>';
  const to = './' + location.hash;
  if (new URL(to, location.href).href.split('#')[0] === location.href.split('#')[0]) location.reload(); else location.replace(to);
}

export function openForm(o) { drawForm(o, false, ''); }
function drawForm(o, create, typed) {
  const $ = screen(o, `<h2 id="mh" tabindex="-1">${create ? 'Create an account' : 'Sign in with email'}</h2>
    <form id="mform" method="post" novalidate aria-labelledby="mh">
      <label for="memail">Email</label>
      <input id="memail" class="field" type="email" name="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" dir="ltr">
      <label for="mpass">Password</label>
      <div class="passrow"><input id="mpass" class="field" type="password" name="password" autocomplete="${create ? 'new-password' : 'current-password'}" autocapitalize="off" autocorrect="off" spellcheck="false" dir="ltr"${create ? ' aria-describedby="mrule"' : ''}>${create ? `<button type="button" class="ibtn ghost" id="meye" aria-pressed="false" aria-controls="mpass">${EYE}</button>` : ''}</div>
      ${create ? '<p class="soft" id="mrule">At least 8 characters.</p>' : ''}
      <p class="msg bad" id="mmsg" role="status"></p>
      <button type="submit" id="mgo">${create ? 'Create an account' : 'Sign in'}</button>
    </form>
    ${create ? '' : '<button type="button" class="ghost" id="mnew">Create an account</button><button type="button" class="ghost" id="mforgot">Forgot password?</button>'}
    <button type="button" class="ghost" id="mback">Back</button>`);
  const email = $('#memail'), pass = $('#mpass'), msg = $('#mmsg');
  email.value = typed;
  const busy = on => { for (const b of o.view.querySelectorAll('.mailbox > button, form button')) b.disabled = on; };
  if (matchMedia('(pointer: fine)').matches) email.focus(); else $('#mh').focus({ preventScroll: true }); // (a phone's keyboard comes when a field is tapped)
  $('#mback').onclick = () => (create ? drawForm(o, false, email.value.trim()) : o.back());
  if (create) $('#meye').onclick = () => { const show = pass.type === 'password'; pass.type = show ? 'text' : 'password'; $('#meye').setAttribute('aria-pressed', show); };
  else {
    $('#mnew').onclick = () => drawForm(o, true, email.value.trim());
    $('#mforgot').onclick = async () => {
      const to = email.value.trim();
      if (!isEmail(to)) { tell(msg, SAY.forgotFirst); email.focus(); return; }
      busy(true); tell(msg, ''); pass.value = '';
      try {
        await forgot(await load(), to, getLang());
        msg.className = 'msg ok';
        msg.replaceChildren(part('span', 'If there is an account for'), ' ', address(to), part('span', ', an email is on its way.'));
      } catch (e) { failed(msg, e); }
      busy(false);
    };
  }
  $('#mform').onsubmit = async ev => {
    ev.preventDefault(); // (never a real submission: nothing typed reaches a URL)
    if ($('#mgo').disabled) return;
    const to = email.value.trim(), problem = formProblem(create, to, pass.value);
    if (problem) { tell(msg, problem); (isEmail(to) ? pass : email).focus(); return; }
    busy(true); tell(msg, 'One moment…', true);
    try {
      const F = await load();
      if (create) await createAccount(F, to, pass.value, getLang()); else await signInMail(F, to, pass.value);
    } catch (e) { pass.value = ''; busy(false); failed(msg, e); pass.focus(); return; }
    leave(o);
    pass.value = ''; // (after the form is gone, so a password manager has seen it go)
  };
}

// the confirm screen: at every start of an account whose address is not confirmed
function drawConfirm(o, F, user) {
  const $ = screen(o, `<h2 id="mh" tabindex="-1">Confirm your email</h2>
    <p id="mtext"></p>
    <p class="soft">Check the spam folder too.</p>
    <button type="button" id="mdone">I opened the link</button>
    <p class="msg" id="mmsg" role="status"></p>
    <button type="button" class="ghost" id="magain">Send it again</button>
    <button type="button" class="ghost" id="mout">Sign out</button>`);
  const msg = $('#mmsg');
  const text = () => $('#mtext').replaceChildren(...(kept(UNSENT_KEY) === user.uid
    ? [part('span', 'The email to'), ' ', address(user.email), ' ', part('span', 'was not sent. Tap "Send it again".')]
    : [part('span', 'We sent an email to'), ' ', address(user.email), part('span', '. Open the link in it, then come back here.')]));
  text();
  $('#mh').focus({ preventScroll: true });
  let asking = null, gone = false;
  const check = async byHand => {
    if (gone) return;
    if (byHand) { $('#mdone').disabled = true; tell(msg, ''); }
    try {
      const r = await (asking ||= checkAddress(F, user).finally(() => { asking = null; }));
      if (gone) return;
      if (r === 'wait') { if (byHand) tell(msg, SAY.notYet); }
      else { gone = true; if (r === 'gone') await F.sdk.signOut(F.auth).catch(() => {}); leave(o); return; }
    } catch (e) { if (byHand) failed(msg, e); }
    if (byHand) $('#mdone').disabled = false;
  };
  $('#mdone').onclick = () => check(true);
  $('#magain').onclick = async () => {
    if (resendWait(+kept(SENT_KEY) || 0, Date.now())) { tell(msg, SAY.wait); return; }
    $('#magain').disabled = true; tell(msg, '');
    try { await sendConfirm(F, user, getLang()); text(); tell(msg, SAY.again, true); }
    catch (e) { failed(msg, e); }
    $('#magain').disabled = false;
  };
  $('#mout').onclick = async () => { gone = true; await F.sdk.signOut(F.auth).catch(() => {}); leave(o); };
  // back from the mail app or the other tab: it looks by itself
  const back = () => { if (document.visibilityState === 'visible' && !gone) check(false); };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('focus', back);
  check(false);
}

// a start with a password account: true to go on into the app, else the confirm screen is drawn
export async function ready(user, o) {
  const F = await load();
  if (await tokenReady(F, user)) return true;
  drawConfirm(o, F, user);
  return false;
}
