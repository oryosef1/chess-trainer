// firestore.rules against the Firestore emulator (npm run test:rules). Both modes: the current invite-only rules, and the
// ready-but-off open sign-up block (its commented lines are un-commented here, so a typo in it is caught before launch).
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';

const RULES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
const m1 = RULES.indexOf('// ---------------- MODE 1'), m2 = RULES.indexOf('// ---------------- MODE 2');
if (m1 < 0 || m2 < 0 || m2 < m1) throw new Error('firestore.rules lost its MODE markers');
const head = RULES.slice(0, m1);
// MODE 2's code lines are the commented ones that start (after "// ") with match, allow or a closing brace; prose comments are skipped
const openCode = RULES.slice(m2).split('\n').filter(l => /^\s*\/\/\s+(match |allow |\})/.test(l)).map(l => l.replace(/^(\s*)\/\/ ?/, '$1')).join('\n');
if (!openCode.includes('entitlements')) throw new Error('firestore.rules MODE 2 block not found');
const openRules = head + openCode + '\n  }\n}\n';

const APPROVED = 'ory7724@gmail.com';
const mk = async (rules, id) => initializeTestEnvironment({ projectId: id, firestore: { rules, host: '127.0.0.1', port: 8089 } });

// ---------- current mode ----------
{
  let env;
  before(async () => { env = await mk(RULES, 'demo-ct-current'); });
  after(async () => { await env.cleanup(); });
  beforeEach(async () => { await env.clearFirestore(); await env.withSecurityRulesDisabled(async c => { await c.firestore().doc('users/bob/data/app').set({ x: 1 }); }); });
  const as = (uid, email, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();

  test('current: an approved, verified user reads and writes their own docs (deep paths too)', async () => {
    const db = as('alice', APPROVED);
    await assertSucceeds(db.doc('users/alice/data/app').set({ a: 1 }));
    await assertSucceeds(db.doc('users/alice/data/app').get());
    await assertSucceeds(db.doc('users/alice/data/app/games/g1').set({ id: 'g1' }));
    await assertSucceeds(db.collection('users/alice/data/app/games').get());
    await assertSucceeds(db.doc('users/alice/data/app/games/g1').delete());
  });
  test('current: all four approved emails work', async () => {
    for (const e of ['ory7724@gmail.com', 'ory7244@gmail.com', 'yuvalorperelman@gmail.com', 'binip7724@gmail.com'])
      await assertSucceeds(as('u-' + e.length, e).doc('users/u-' + e.length + '/data/app').set({ ok: 1 }));
  });
  test("current: another user's docs are denied (read, write, delete, list)", async () => {
    const db = as('alice', APPROVED);
    await assertFails(db.doc('users/bob/data/app').get());
    await assertFails(db.doc('users/bob/data/app').set({ hacked: 1 }));
    await assertFails(db.doc('users/bob/data/app').delete());
    await assertFails(db.collection('users/bob/data').get());
  });
  test('current: a non-approved email is denied, even on their own uid', async () => {
    const db = as('carol', 'stranger@gmail.com');
    await assertFails(db.doc('users/carol/data/app').set({ a: 1 }));
    await assertFails(db.doc('users/carol/data/app').get());
  });
  test('current: an unverified email is denied, even an approved address', async () => {
    const db = as('alice', APPROVED, false);
    await assertFails(db.doc('users/alice/data/app').set({ a: 1 }));
    await assertFails(db.doc('users/alice/data/app').get());
  });
  test('current: signed out and anonymous users are denied; unknown top-level paths are denied', async () => {
    await assertFails(env.unauthenticatedContext().firestore().doc('users/alice/data/app').get());
    await assertFails(env.authenticatedContext('anon1', { firebase: { sign_in_provider: 'anonymous' } }).firestore().doc('users/anon1/data/app').set({ a: 1 }));
    await assertFails(as('alice', APPROVED).doc('entitlements/alice').get());
    await assertFails(as('alice', APPROVED).doc('other/x').set({ a: 1 }));
  });
}

// ---------- open sign-up mode (off in the file) ----------
{
  let env;
  before(async () => { env = await mk(openRules, 'demo-ct-open'); });
  after(async () => { await env.cleanup(); });
  beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async c => { const f = c.firestore(); await f.doc('users/bob/data/app').set({ x: 1 }); await f.doc('entitlements/alice').set({ plan: 'pro' }); });
  });
  const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();

  test('open: the rules text parses (the commented block is valid once un-commented)', async () => {
    await assertSucceeds(anon('alice').doc('users/alice/data/app').set({ a: 1 }));
  });
  test('open: an anonymous user reads and writes only their own docs', async () => {
    const db = anon('alice');
    await assertSucceeds(db.doc('users/alice/data/app/games/g1').set({ id: 'g1' }));
    await assertSucceeds(db.doc('users/alice/data/app/games/g1').get());
    await assertFails(db.doc('users/bob/data/app').get());
    await assertFails(db.doc('users/bob/data/app').set({ hacked: 1 }));
  });
  test('open: an unverified, unlisted email still works for its own docs (no invite list)', async () => {
    const db = env.authenticatedContext('dan', { email: 'new@x.com', email_verified: false }).firestore();
    await assertSucceeds(db.doc('users/dan/data/app').set({ a: 1 }));
  });
  test('open: entitlements are readable by their owner only and never writable by a client', async () => {
    const db = anon('alice');
    await assertSucceeds(db.doc('entitlements/alice').get());
    await assertFails(db.doc('entitlements/alice').set({ plan: 'pro-forever' }));
    await assertFails(db.doc('entitlements/alice').delete());
    await assertFails(anon('bob').doc('entitlements/alice').get());
    await assertFails(anon('bob').doc('entitlements/bob').set({ plan: 'pro' }));
  });
  test('open: signed-out users are denied', async () => {
    await assertFails(env.unauthenticatedContext().firestore().doc('users/alice/data/app').get());
  });
}
