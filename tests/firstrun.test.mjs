// The first run (docs/specs/2027-01-01-first-run.md). Every name, rating and game here is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const W = await import('../js/whois.js');
const { mergeMeta } = await import('../js/merge.js');
const { hasHebrew } = await import('../js/i18n.js');
await import('../js/i18n-he.js').then(() => new Promise(r => setTimeout(r)));

const res = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body, text: async () => body });
const NOW = new Date('2027-01-15T12:00:00Z');

test('Chess.com: the name as the site writes it, the public name, the rating and the rapid and blitz games of three months', async () => {
  const asked = [];
  const get = async url => {
    asked.push(url);
    if (url.endsWith('/stats')) return res(200, { chess_rapid: { last: { rating: 640 } }, chess_blitz: { last: { rating: 900 } } });
    if (url.endsWith('/games/2027/01')) return res(200, { games: [{ time_class: 'rapid' }, { time_class: 'bullet' }] });
    if (url.endsWith('/games/2026/12')) return res(200, { games: [{ time_class: 'blitz' }] });
    if (url.includes('/games/')) return res(404, {});
    return res(200, { url: 'https://www.chess.com/member/Maple-Demo', name: 'Demo Person' });
  };
  const x = await W.lookUp(false, 'maple-demo', { get, now: NOW });
  assert.deepEqual(x, { shown: 'Maple-Demo', real: 'Demo Person', rating: 640, kind: 'rapid', games: 2, more: false });
  assert.equal(asked.filter(u => u.includes('/games/')).length, 3);
});
test('Chess.com: a name it does not have, and a site that does not answer', async () => {
  assert.deepEqual(await W.lookUp(false, 'nobody_demo', { get: async () => res(404, {}) }), { missing: true });
  assert.deepEqual(await W.lookUp(false, 'x_demo', { get: async () => res(429, {}) }), { unchecked: 'busy' });
  assert.deepEqual(await W.lookUp(false, 'x_demo', { get: async () => { throw new TypeError('Failed to fetch'); }, online: () => false }), { unchecked: 'offline' });
});
test('Chess.com: no stats is "not known" (null), empty stats is "no rating" (0)', async () => {
  const get = stats => async url => (url.endsWith('/stats') ? stats : url.includes('/games/') ? res(404, {}) : res(200, {}));
  assert.equal((await W.lookUp(false, 'a_demo', { get: get(res(500, {})), now: NOW })).rating, null);
  assert.equal((await W.lookUp(false, 'a_demo', { get: get(res(200, {})), now: NOW })).rating, 0);
});
test('Lichess: profile, rating and the recent games; 100 is "100 or more"; closed and missing', async () => {
  const urls = [];
  const liRun = (count, profile) => async (url, opts, read) => { urls.push(url); return read(url.includes('/games/') ? res(200, '{}\n'.repeat(count)) : res(200, profile)); };
  const p = { username: 'Maple_Demo', profile: { realName: 'Demo Person' }, perfs: { blitz: { rating: 1210, games: 40 } } };
  assert.deepEqual(await W.lookUp(true, 'maple_demo', { liRun: liRun(3, p), now: NOW }), { shown: 'Maple_Demo', real: 'Demo Person', rating: 1210, kind: 'blitz', games: 3, more: false });
  assert.match(urls[1], /moves=false/);
  assert.equal((await W.lookUp(true, 'maple_demo', { liRun: liRun(100, p), now: NOW })).more, true);
  assert.deepEqual(await W.lookUp(true, 'gone_demo', { liRun: async (u, o, read) => read(res(404, {})) }), { missing: true });
  assert.deepEqual(await W.lookUp(true, 'shut_demo', { liRun: liRun(0, { disabled: true }) }), { closed: true });
});
test('the card says what it found, in words that have Hebrew', () => {
  const html = W.whoHtml({ shown: 'Maple-Demo', real: '<b>x</b>', rating: 640, kind: 'rapid', games: 2, more: false }, 'maple-demo');
  assert.match(html, /Is this you\?/); assert.match(html, /Maple-Demo/); assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/); assert.match(html, /640/);
  assert.match(W.whoHtml({ unchecked: 'offline' }, 'maple-demo'), /Could not look this name up now/);
  for (const s of ['Is this you?', "That's me", 'No, change it', 'Could not look this name up now.', 'Rapid rating', 'No rating yet.', 'No rapid or blitz games in the last 3 months.',
    'Rapid and blitz games in the last 3 months', 'Remove the games of', 'Games from that name', 'Games you reviewed or added by hand stay.', 'Remove them', 'Keep them']) assert.ok(hasHebrew(s), s);
});

test('a name is an entry with its device; the same name again keeps it', () => {
  const meta = {};
  const a = W.enterName(meta, 'chesscom', 'Wrong_Demo', 'dev1', 'e1');
  assert.deepEqual(a, { u: 'wrong_demo', e: 'e1', dev: 'dev1' });
  assert.equal(W.enterName(meta, 'chesscom', 'wrong_demo', 'dev2', 'e2'), a);
  const games = [{ id: '1' }, { id: '2', via: 'older' }];
  W.stamp(meta, 'chesscom', 'wrong_demo', games); assert.deepEqual(games.map(g => g.via), ['e1', 'older']);
  const other = [{ id: '3' }]; W.stamp(meta, 'chesscom', 'someone_else', other); W.stamp(meta, 'lichess', 'wrong_demo', other); assert.equal(other[0].via, undefined);
});
test('a correction drops only the entries typed on this device', () => {
  const entries = { chesscom: { u: 'wrong_demo', e: 'e1', dev: 'dev1' } };
  assert.deepEqual(W.dropped(entries, { ccUser: 'right_demo' }, 'dev1'), [{ site: 'chesscom', u: 'wrong_demo', e: 'e1' }]);
  assert.deepEqual(W.dropped(entries, { ccUser: 'right_demo' }, 'dev2'), []);
  assert.deepEqual(W.dropped(entries, { ccUser: 'wrong_demo' }, 'dev1'), []);
  assert.equal(W.dropped(entries, { ccUser: 'wrong_demo', source: 'lichess', liUser: 'a_demo' }, 'dev1').length, 1, 'a site switched off drops its name');
});
test('only what that name brought and he never touched may go', () => {
  const games = [{ id: 'a', via: 'e1' }, { id: 'b', via: 'e1' }, { id: 'c', via: 'e1' }, { id: 'd', via: 'e1', otb: true }, { id: 'e', via: 'e1', coach: {} }, { id: 'f' }, { id: 'g', via: 'e2' }];
  const reviews = { b: { done: '2027-01-01' }, c: { km: { n: 1 } }, a: { seen: [], flags: {} } };
  assert.deepEqual(W.removable(games, reviews, 'e1').map(g => g.id), ['a']);
});
test('a removed game is marked, the mark merges like a deleted typed game, and can be lifted', () => {
  const meta = {};
  W.markWrong(meta, ['a', 'b'], false, 1000);
  assert.ok(W.isWrong(meta, 'a') && !W.isWrong(meta, 'z'));
  const merged = mergeMeta({}, { wrongDel: { c: { at: 5, off: false } } }, { wrongDel: meta.wrongDel });
  assert.deepEqual(Object.keys(merged.wrongDel).sort(), ['a', 'b', 'c']);
  W.markWrong(meta, ['a', 'zz'], true, 1000);
  assert.ok(!W.isWrong(meta, 'a') && W.isWrong(meta, 'b') && !meta.wrongDel.zz);
});

const { configure, CFG_FIELDS } = await import('../js/profile.js');
const LITE = await import('../js/lite.js'), { isNew } = LITE;
const S = await import('../js/firstrunui.js');
test('only a profile made from nothing is a newcomer; one with a config or saved work never becomes one', () => {
  const fresh = {};
  assert.ok(isNew(fresh, false), 'before the config: nothing saved');
  configure(fresh, 'maple-demo', { data: false, now: 1000 });
  assert.equal(fresh.simple, 1); assert.ok(isNew(fresh, true), 'and it stays one once it has saved work');
  const old = { xp: { total: 10 } };
  assert.ok(!isNew(old, true)); configure(old, 'maple-demo', { data: true }); assert.equal(old.simple, undefined); assert.ok(!isNew(old, true));
  const had = { cfg: fresh.cfg, madeAt: 5 }; configure(had, 'maple-demo', { data: false }); assert.equal(had.simple, undefined);
  for (const k of ['simple', 'showAll', 'entries']) assert.ok(CFG_FIELDS.includes(k), k);
});
test('each state of the first game has at most one main and one quiet button, and Hebrew', () => {
  for (const kind of ['getting', 'analysing', 'ready', 'short', 'none', 'failed']) {
    const [main, quiet] = S.buttonsOf(kind);
    for (const b of [main, quiet]) if (b) assert.ok(hasHebrew(b[1]), b[1]);
    const text = S.stateHtml({ kind, site: 'Chess.com', names: 'maple-demo', error: 'x' }).replace(/<[^>]+>/g, '|').split('|').map(x => x.trim()).filter(x => /[a-z]{3} /i.test(x));
    for (const t of text) assert.ok(hasHebrew(t), t);
  }
});

const A = await import('../js/addgameui.js');
test('a game typed on a board: the kept moves stop at the first that cannot be, and the line says whose move', () => {
  assert.deepEqual(A.keptMoves('e2e4 e7e5 e2e4 g1f3'), ['e2e4', 'e7e5']);
  assert.equal(A.moveText(['e2e4', 'e7e5', 'g1f3']), '1. e4 e5 2. Nf3');
  assert.equal(A.say([]), "White's move."); assert.equal(A.say(['e2e4']), "Black's move.");
  assert.equal(A.say(['f2f3', 'e7e5', 'g2g4', 'd8h4']), 'Checkmate. A game under 10 moves each cannot be reviewed.');
  for (const s of [A.say([]), A.say(['e2e4']), A.say(['f2f3', 'e7e5', 'g2g4', 'd8h4']), 'Checkmate.', 'Take back', "Play both sides' moves, from the first one.", 'The review opens from 10 moves each.',
    'Add a game you played', 'Played on a real board', 'I play over the board', 'Your rating, any kind']) assert.ok(hasHebrew(s), s);
  for (const s of [...S.LEVELS.map(x => x[1]), 'How strong are you?', 'Not now', 'Over the board']) assert.ok(hasHebrew(s), s);
});

const LL = await import('../js/lessonlevel.js');
const { LESSONS } = await import('../js/lessons.js');
const { COURSES } = await import('../js/courses.js');
const { lessonTargets } = await import('../js/puzzles.js');
test('one ordered list of lessons with a level each: mates, forks and loose pieces first; the hard ideas from 1400; Defending and Quiet from 1600', () => {
  const all = [...LESSONS, ...COURSES, { id: 'bcheck' }, { id: 'histhreats' }, { id: 'swap' }, { id: 'finish' }];
  for (const L of all) assert.ok(LL.ORDER.includes(L.id), 'no level: ' + L.id);
  assert.equal(new Set(LL.ORDER).size, LL.ORDER.length);
  for (const id of ['backrank', 'fork', 'loose']) assert.equal(LL.levelOf(id), 600, id);
  for (const id of ['creti', 'cvancura', 'ctriangle', 'cchain', 'choles', 'zugzwang']) assert.ok(LL.levelOf(id) >= 1400, id);
  assert.deepEqual(['defend', 'quiet'].map(LL.levelOf), [1600, 1600]);
  assert.ok(!LL.offer(all, 1500).some(L => L.id === 'quiet' || L.id === 'defend'));
  assert.ok(LL.offer(all, 1700).some(L => L.id === 'quiet'));
});
test('the next lesson is from his own level up, then from below', () => {
  const list = [...LESSONS, ...COURSES];
  assert.equal(LL.offer(list, 600)[0].id, 'backrank');
  assert.equal(LL.levelOf(LL.offer(list, 1250)[0].id), 1200);
  assert.equal(LL.levelOf(LL.offer(list, 1800)[0].id), 1600);
  const mine = LL.offer(list, 1250), last = mine.map(L => LL.levelOf(L.id));
  assert.ok(last.indexOf(600) > last.lastIndexOf(1400), 'the easier ones come after');
});
test('a newcomer\'s lesson puzzles may start under 900; others as before', () => {
  assert.equal(lessonTargets(600)[0], 900);
  assert.equal(lessonTargets(600, 8, 600)[0], 600);
  assert.ok(hasHebrew('For 600 and up'));
});

test('what a newcomer is spared is one list; "Show everything" and an older profile spare nothing', () => {
  const young = { simple: 1, cfg: {} }, old = { cfg: {} };
  for (const n of ['#rush', '#see-gm', 'seeplan', '#me-level', 'engine', '#rcdrill', 'rcnew']) assert.ok(LITE.spares(young, true, n), n);
  for (const n of ['#play', '#patterns', '#deck', '#settings', 'mix', 'calc', undefined]) assert.ok(!LITE.spares(young, true, n), String(n));
  assert.ok(!LITE.spares(old, true, '#rush'));
  assert.ok(!LITE.spares({ ...young, showAll: true }, true, '#rush'));
  assert.ok(hasHebrew('Show everything') && hasHebrew('Every drill, page and option'));
});

// "your line" is said only of an opening that is his
const SR = await import('../js/starter.js');
const FR = await import('../js/firstrunui.js');
const { todayHtml } = await import('../js/todayui.js');

test('"your line" is never said of a set he was only given', () => {
  const young = { simple: 1, cfg: {}, rep: {} }, line = { id: 'x' };
  for (const tree of ['white', 'caro', 'd']) assert.ok(!SR.isYourLine(young, tree, line), tree);
  assert.ok(SR.isYourLine(young, 'white', line, { learned: true }), 'the line is learned');
  assert.ok(SR.isYourLine(young, 'white', line, { cardIds: ['a', 'b'], cards: { b: {} } }), 'a move of it is learned');
  assert.ok(!SR.isYourLine(young, 'white', line, { cardIds: ['a'], cards: { z: {} } }));
  assert.ok(SR.isYourLine(young, 'white', { id: 'y', own: 'add' }), 'a line he added');
  const picked = { ...young, gambits: SR.choose({}, 'starter-qg', true, 5) };
  assert.ok(SR.isYourLine(picked, 'white', line) && SR.isYourLine(picked, 'qg', line), 'the White openings he chose');
  assert.ok(!SR.isYourLine(picked, 'caro', line), 'the other groups he did not touch');
  assert.ok(SR.isYourLine(young, 'evans', line), 'a gambit is only there once he starts it');
  const own = { cfg: {}, rep: { w: 'white', e4: 'dragon', d: 'gr' } };
  for (const tree of ['white', 'dragon', 'gr']) assert.ok(SR.isYourLine(own, tree, line), tree);
});

test('the ready game: the heading says it is ready, the button says what it does', () => {
  assert.deepEqual(FR.buttonsOf('ready')[0], ['fr-go', 'Review your last game']);
  assert.match(FR.stateHtml({ kind: 'ready' }), /<h2>Your last game is ready<\/h2>/);
  assert.equal(FR.puzzleHead('analysing'), 'While you wait: a puzzle');
  assert.equal(FR.puzzleHead('ready'), 'Or finish this puzzle');
  for (const s of ['Review your last game', 'Your last game is ready', 'Or finish this puzzle', 'Play 1 game']) assert.ok(hasHebrew(s), s);
});

const DAY_D = next => ({ shape: { games1: 1 }, parts: {}, five: {}, note: '', next,
  steps: [{ id: 'learn1', kind: 'learn', min: 20, parts: [{ id: 'warm' }, { id: 'tactics' }, { id: 'openings' }] }, { id: 'games1', kind: 'games', count: 1, slots: [{ state: 'open' }] }] });
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('Today for a newcomer: "Play 1 game", and a closed Learn 1 says its first two things', () => {
  const d = DAY_D({ kind: 'review', label: 'Review your last game', head: 'Your last game is ready', card: false });
  const fresh = todayHtml(d, { newcomer: true, tc: '10+0', learned: 0, focus: '' });
  assert.match(text(fresh), /Play 1 game/);
  assert.match(text(fresh), /Warm-up, tactics · Openings/);
  assert.match(fresh, /<h2>Your last game is ready<\/h2>/);
  assert.match(fresh, /id="daygo"[^>]*>\s*(<[^>]+>)?Review your last game/);
  const old = todayHtml(d, { tc: '10+0', learned: 0, focus: '' });
  assert.ok(!/Play 1 game/.test(text(old)) && /1 game/.test(text(old)));
  assert.ok(!/Warm-up, tactics · /.test(text(old)));
  const open = todayHtml(DAY_D({ kind: 'learn', step: 'learn1', label: 'Start warm-up' }), { newcomer: true, tc: '10+0', learned: 0, focus: '' });
  assert.equal(text(open).split('Warm-up, tactics').length, 2, 'the open row lists them once, as before');
});
