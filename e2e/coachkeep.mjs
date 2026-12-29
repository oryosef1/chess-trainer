// A finished game against the coach is kept (docs/specs/2026-12-30-coach-games-kept.md): under five moves nothing is saved; a resigned game is
// saved once, the end screen offers its review (one main button), it sits in the Games list as "vs Coach" after a reload, an ended
// game is not offered as unfinished again, it is in none of his games (S.games), and it can be deleted. Phone and computer, English and Hebrew, on
// the fake database of e2e/fakefb.mjs. Then a game against a person's bot (Chess.com mocked, e2e/persbot.mjs): its end screen, the Firestore
// writes of one kept game, shared as "Bot" (sheet, PGN, file name, link page), "Review again", and one game ended in two tabs.
// "What is he threatening?": asked on a real threat only (right tap, wrong tap, Show me), "Stop asking" and "Every move".
// Then, a mistake of a kind that is one of his usual ones (js/usual.js): said once a game, kept through a reload, one row at the end;
// on a slow phone the stop does not wait for the count of his weak spots.
//   CT_E2E=coachkeep node e2e/run.mjs   (CT_ONLY=phone-en,phone-he,computer-en,computer-he)   CT_SHOTS=<dir>: screenshots
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, openApp, errors, noHorizontalScroll, barClick, twiceIds, visibleEnglish, SHOTS } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';
import { mock } from './persbot.mjs';
import { USER } from '../tests/fixtures/persbot-games.mjs';
import { read } from '../js/gamelink.js';

const BAD = /undefined|NaN|\bnull\b|\[object|vs\s*(·|$)/;
// quiet moves for White, the first legal one each turn (any legal move when none is)
const PREF = ['e4', 'Nf3', 'Bc4', 'd3', 'O-O', 'h3', 'a3', 'Nc3', 'a4', 'h4', 'Kh2', 'Re1'];

export async function coachkeep({ url, browser }) {
  const fails = [], dir = process.env.CT_SHOTS || SHOTS; mkdirSync(dir, { recursive: true });
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  for (const [phone, lang] of [[true, 'en'], [true, 'he'], [false, 'en'], [false, 'he']]) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); return ok; };
    await questions({ url, browser, phone, lang, dev, check, dir });
    await usual({ url, browser, phone, lang, dev, check, dir });
    if (phone) await usualSpeed({ url, browser, lang, check });
    const db = await dbServer(0, { meta: { v: 1, ccUser: 'test_player', xp: { total: 0 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} });
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
    await installFake(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
    const errs = errors(page);
    const sleep = ms => page.waitForTimeout(ms);
    const at = hash => `${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#${hash}`;
    const booted = p => p.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 });
    const open = async (hash, ms = 1800) => { await page.goto('about:blank'); await page.goto(at(hash), { waitUntil: 'commit' }); await booted(page); await sleep(ms); };
    const go = async (hash, ms = 1500) => { await page.evaluate(h => { location.hash = h; }, hash); await sleep(ms); };
    const text = (p = page) => p.evaluate(() => (document.querySelector('#view')?.innerText || '').replace(/\s+/g, ' '));
    const snap = name => page.screenshot({ path: join(dir, `coachkeep-${name}-${dev}.png`) });
    const full = name => page.screenshot({ path: join(dir, `coachkeep-${name}-${dev}.png`), fullPage: true });
    const docs = () => Object.values(db.data.games || {});
    // (until it is analysed it waits in the queue, then it is held in coachGames; never in games)
    const held = () => page.evaluate(() => ({ games: window.__ct.S.games.length, coach: [...new Set([...window.__ct.S.coachGames, ...window.__ct.S.queue].map(g => g.id))] }));
    const rows = (p = page) => p.$$eval('#view a[href^="#game-"]', a => a.map(x => x.innerText.replace(/\s+/g, ' ')));
    const reviewed = () => page.waitForFunction(() => /\d/.test(document.querySelector('#rv-acc')?.textContent || ''), null, { timeout: 180000 });
    const until = async (ok, ms = 180000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(1000)) if (ok()) return true; return false; };
    const myTurn = (not = '') => page.waitForFunction(f => window.__tb?.inputOn && window.__tb.fen() !== f && window.__tb.fen().split(' ')[1] === 'w', not, { timeout: 90000 });
    const move = async () => {
      const fen = await page.evaluate(() => window.__tb.fen()), c = new Chess(fen);
      const m = PREF.map(san => c.moves({ verbose: true }).find(x => x.san === san)).find(Boolean) || c.moves({ verbose: true })[0];
      await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]);
      await myTurn(fen);
    };
    const start = async () => {
      await page.waitForSelector('#go', { timeout: 30000 });
      for (const [g, v] of [['color', 'w'], ['mode', 'exam'], ['clock', 'off']]) await page.click(`.chips[data-g="${g}"] [data-v="${v}"]`);
      await page.click('#go'); await myTurn();
    };
    const resign = async () => { await page.click('#resign'); await page.click('#resign'); await page.waitForSelector('#again', { timeout: 20000 }); await sleep(600); };
    const buttons = () => page.$$eval('#gact button', b => b.map(x => ({ id: x.id, main: !x.classList.contains('alt') && !x.classList.contains('quiet'), text: x.textContent.trim() })));
    // the main buttons anywhere on the page
    const mains = () => page.$$eval('#view button', b => b.filter(x => x.getClientRects().length && !x.matches('.alt, .quiet, .linklike, .item, .x, .icon, .tmb') && !x.closest('.topbar, .chips, .tmenu, .board, .cm-chessboard, .ckrow')).map(x => x.id || x.textContent.trim()));
    const english = async (name, root) => { if (!en) { const left = await visibleEnglish(page, [], root); check(`${name}: no English left`, !left.length, JSON.stringify(left.slice(0, 5))); } };
    try {
      // ---- under five moves of his: nothing is saved, and the end screen is as before
      await open('play'); await start();
      for (let k = 0; k < 2; k++) await move();
      await resign();
      let b = await buttons();
      check('two moves: no review offered, one main button', !b.some(x => x.id === 'greviewend') && b.filter(x => x.main).length === 1, JSON.stringify(b));
      await sleep(1500);
      check('two moves: nothing saved', !docs().length && !(await held()).coach.length, docs().length);
      // ---- a game of five moves, resigned
      await page.click('#again'); await start();
      for (let k = 0; k < 5; k++) await move();
      const place = await page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('coachSave:')); return k && [k, localStorage.getItem(k)]; });
      check('the unfinished game is saved on the device', !!place);
      await resign();
      b = await buttons();
      check('the end screen: review is the main button, a new game the quiet one', b.length === 2 && b[0].id === 'again' && !b[0].main && b[1].id === 'greviewend' && b[1].main && b[1].text === (en ? 'Review this game' : 'סקור את המשחק'), JSON.stringify(b));
      const m = await mains();
      check('one main button on the page', m.length === 1 && m[0] === 'greviewend', JSON.stringify(m));
      check('no horizontal scroll', (await noHorizontalScroll(page)).ok);
      await english('end screen', '#gact');
      await snap('end'); await full('end-full');
      check('held apart from his games', (await held()).games === 0 && (await held()).coach.length === 1, JSON.stringify(await held()));
      // ---- its review
      await page.click('#greviewend'); await sleep(900);
      const route = await page.evaluate(() => location.hash), rid = route.slice(6, -5);
      check('lands in the review', /^#game-otbcoach\w+-full$/.test(route), route);
      await reviewed(); await sleep(1500);
      let t = await text();
      check('the review says the coach', t.includes(en ? 'Coach' : 'מאמן') && !BAD.test(t), t.slice(0, 200));
      check('no id twice', !(await twiceIds(page)).length, await twiceIds(page));
      await snap('review');
      await until(() => docs().length === 1 && !docs()[0].pending);
      const d = docs()[0];
      check('one game saved', docs().length === 1 && d.otb === true && !!d.coach && d.coach.mode === 'exam' && d.opp === 'Coach' && d.color === 'w' && d.result === 'loss' && d.term === 'resigned' && !d.pending && d.san.length >= 9 && d.ev.length === d.san.length + 1,
        JSON.stringify(docs().map(x => [x.id, x.coach, x.opp, x.result, x.term, x.pending, x.san?.length, x.ev?.length])));
      // ---- after a reload: in the list, once, and nowhere else
      await open('games', 2500);
      let r = await rows();
      check('in the Games list as a game against the coach, once', r.length === 1 && r[0].includes(en ? 'Coach' : 'מאמן') && r[0].includes(en ? 'Exam' : 'מבחן') && !BAD.test(r[0]), JSON.stringify(r));
      check('still held apart after a reload', (await held()).games === 0 && (await held()).coach.length === 1, JSON.stringify(await held()));
      await english('list', '#view a[href^="#game-"]');
      check('no horizontal scroll in the list', (await noHorizontalScroll(page)).ok);
      await snap('list');
      await go('today', 2000);
      t = await text();
      check('Today does not ask him to review it', !(await page.$(`#view a[href^="#game-${rid}"]`)), t.slice(0, 200));
      await snap('today');
      // ---- the ended game's place comes back (a page closed before it was dropped, an older version's tab): it is not offered again, and there is one copy
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), place);
      await go('play', 2000);
      check('an ended game is not offered again', !!(await page.$('#go')) && !(await page.$('#resume')) && docs().length === 1 && (await held()).coach.length === 1, `${docs().length} ${JSON.stringify(await held())}`);
      // ---- a second tab
      const two = await ctx.newPage();
      await two.goto(at('games'), { waitUntil: 'commit' }); await booted(two); await two.waitForTimeout(2500);
      r = await rows(two);
      check('a second tab has one copy', r.length === 1 && docs().length === 1, JSON.stringify(r));
      await two.close();
      // ---- delete
      await open(`game-${rid}-full`, 2500); await reviewed();
      await barClick(page, '#rvdel'); await sleep(400);
      check('delete asks first', !!(await page.$('#otbdel')) && docs().length === 1);
      await page.click('#otbyes'); await sleep(1500);
      check('deleted: gone from the list and the database', await page.evaluate(() => location.hash) === '#games' && !docs().length && !(await rows()).length && !!(await page.$('#otbgone')), `${docs().length}`);
      await snap('deleted');
      await page.click('#otbundo'); await sleep(1500);
      check('undo brings it back, still apart', docs().length === 1 && (await rows()).length === 1 && (await held()).games === 0, `${docs().length} ${JSON.stringify(await held())}`);
      await go(`game-${rid}-full`, 2500); await reviewed();
      await barClick(page, '#rvdel'); await sleep(400); await page.click('#otbyes'); await sleep(1500);
      await open('games', 2500);
      check('deleted stays deleted after a reload', !docs().length && !(await rows()).length && !(await held()).coach.length, `${docs().length}`);
      check('no page errors', !errs.list.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length, errs.list.join(' | '));
    } catch (e) {
      check('ran to the end', false, e.message.split('\n')[0]); await snap('crash').catch(() => {});
    }
    await close(); db.close();
    await kept({ url, browser, phone, lang, dev, check, dir });
  }
  if (fails.length) console.log(`\ncoachkeep: ${fails.length} failed\n  ${fails.join('\n  ')}`);
  return fails.length;
}


// 12 analyzed games of his on two sites, in each of them a piece left to be taken (1.e4 e5 2.Ba6 Nxa6), with stored evaluations
const usualGames = () => Array.from({ length: 12 }, (_, k) => {
  const c = new Chess(), san = ['e4', 'e5', 'Ba6', 'Nxa6', ['d3', 'd4', 'Nf3', 'Nc3'][k % 4], ['d6', 'c6', 'Nf6'][k % 3]];
  const uci = san.map(m => c.move(m).lan), line = (v, u) => ({ b: u, l: [{ t: 'cp', v, pv: [u] }] });
  const ev = [line(30, 'e2e4'), line(30, 'e7e5'), line(30, 'g1f3'), line(-300, 'b8a6'), line(-300, 'd2d4'), line(-300, 'g8f6'), line(-300, 'g1f3')];
  return { id: `usual${k}`, url: `https://www.chess.com/game/live/90000${k}`, color: 'w', result: 'resigned', end: Math.floor(Date.now() / 1000) - 86400 * (k + 1), tc: '600', opp: 'someone', san, uci, clk: [], ev, ...(k % 3 ? {} : { site: 'lichess' }) };
});

// The first mistake of a game on a slow phone (4 times slower), the page just loaded: his weak spots are counted while he plays, never in the stop
// (counted there, the stop froze for 1.4 s on the shipped games).
// White to move in all of them. A knight of his is attacked by a pawn; Black threatens mate on f2, with the queen or the bishop (CRIT: the same
// on a turn that is also a "Critical moment"); Black threatens a mate of two moves (Qh4+); nothing is threatened.
const HANGS = 'Nf3 e5 h3 e4 a3 d6 b3 Nc6', MATE = 'h3 e5 a3 Bc5 a4 Nc6 h4 Qf6', CRIT = 'h3 e5 a3 Bc5 b3 Nc6 a4 Qf6', QUIET = 'Nf3 Nf6 g3 g6 Bg2 Bg7 O-O O-O';
const LONG = 'Na3 Nh6 Nb1 e6 h3 Ng8 f4 e5';

async function questions({ url, browser, phone, lang, dev, check, dir }) {
  const en = lang === 'en';
  const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
  await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
  const errs = errors(page), sleep = ms => page.waitForTimeout(ms);
  const snap = name => page.screenshot({ path: join(dir, `coachkeep-ask-${name}-${dev}.png`) });
  const txt = sel => page.$eval(sel, x => x.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const has = async sel => !!(await page.$(sel));
  const english = async name => { if (!en) { const left = (await visibleEnglish(page, [], '#view')).filter(x => !/^[\w+#=.-]+$/.test(x) && !/engine about \d+ · /.test(x)); check(`ask ${name}: no English left`, !left.length, JSON.stringify(left.slice(0, 5))); } };
  const ready = () => page.waitForFunction(() => window.__tb?.inputOn, null, { timeout: 90000 });
  const question = () => page.waitForSelector('#showask', { timeout: 90000 });
  const tap = async sq => { await page.click(`#b rect[data-square="${sq}"]`, { force: true }); await page.waitForSelector('#cont', { timeout: 10000 }); await sleep(500); };
  const counted = () => page.evaluate(() => { const k = Object.keys(localStorage).find(x => x.startsWith('coachSave:')), g = JSON.parse(localStorage.getItem(k) || 'null'); return g && `${g.spotted}/${g.asked} ${g.asks}`; });
  // the frame round the board and the question's box with its label: there while a question waits, gone after
  const boxed = () => page.evaluate(() => { const w = document.querySelector('.boardwrap'), b = document.querySelector('#qbox'), l = document.querySelector('#qlabel');
    const f = w.querySelector('svg .askframe'), s = w.querySelector('.board'), g = s.querySelector('svg'); return [!!f && getComputedStyle(f).stroke !== 'none' && f.nextElementSibling.classList.contains('coordinates') && Math.abs(g.getBoundingClientRect().width - s.getBoundingClientRect().width) < 1, b.classList.contains('askbox'), !l.hidden].join(); });
  const open = async name => check(`ask ${name}: a frame round the board, a box with its label`, await boxed() === 'true,true,true', await boxed());
  const gone = async name => check(`ask ${name}: the frame and the label go`, await boxed() === 'false,false,false' && !(await txt('#qnudge')), await boxed());
  const middle = async sq => { const r = await (await page.$(`#b rect[data-square="${sq}"]`)).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  // a piece dragged: with the mouse, or with a finger (a real touch gesture)
  const drag = async (a, b, finger = false) => {
    const p = await middle(a), q = await middle(b);
    if (finger) {
      const cdp = await ctx.newCDPSession(page), at = (type, o) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: o ? [o] : [] });
      await at('touchStart', p); for (let k = 1; k <= 5; k++) await at('touchMove', { x: p.x + (q.x - p.x) * k / 5, y: p.y + (q.y - p.y) * k / 5 }); await at('touchEnd');
    } else { await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(q.x, q.y, { steps: 5 }); await page.mouse.up(); }
    await sleep(900);
  };
  let key = null;
  // continue an unfinished coached game at `sans`, as kept on this device
  const cont = async (sans, asks = 'few', more = {}) => {
    await page.evaluate(([k, sans, asks, more]) => { for (const x of Object.keys(localStorage)) if (/^(ctCoach|coachSave):/.test(x)) localStorage.removeItem(x);
      localStorage.setItem(k, JSON.stringify({ gid: `q${Date.now().toString(36)}`, color: 'w', sans: sans.split(' '), mode: 'coached', asks, prevW: 100, at: Date.now(), ...more })); }, [key, sans, asks, more]);
    await page.goto('about:blank'); await openApp(page, 'play'); await page.click('#resume');
    await page.waitForFunction(() => window.__tb, null, { timeout: 60000 });
  };
  try {
    await openApp(page, 'play'); await page.waitForSelector('#go', { timeout: 30000 });
    check('ask: "A few" is the choice to begin with', await page.$eval('.chips[data-g="asks"] .on', x => x.dataset.v) === 'few');
    for (const v of ['every', 'off', 'few']) { await page.click(`.chips[data-g="asks"] [data-v="${v}"]`); await page.$eval('#asknote', x => x.scrollIntoView({ block: 'center' })); await sleep(500); await english(`setup ${v}`); await snap(`setup-${v}`); }
    for (const [g, v] of [['color', 'w'], ['mode', 'coached'], ['clock', 'off']]) await page.click(`.chips[data-g="${g}"] [data-v="${v}"]`);
    await page.click('#go'); await ready();
    await page.evaluate(() => window.__tb.handle({ type: 'validateMoveInput', squareFrom: 'e2', squareTo: 'e4' }));
    await page.waitForFunction(() => Object.keys(localStorage).some(x => x.startsWith('coachSave:')), null, { timeout: 60000 });
    key = await page.evaluate(() => Object.keys(localStorage).find(x => x.startsWith('coachSave:')));

    await cont(QUIET); await ready(); await sleep(1500);
    check('ask: nothing threatened, nothing asked', !(await has('#showask')) && !(await has('#cont')) && await page.evaluate(() => window.__tb.inputOn));

    await cont(HANGS); await question(); await sleep(500);
    check('ask: it says why, with one quiet button and no "Nothing"', (await txt('#prompt')).length > 0 && !(await has('#nothing')) && await page.$$eval('#gact button', b => b.length === 1 && b[0].classList.contains('alt')), await txt('#gact'));
    if (en) check('ask: the words', await txt('#prompt') === 'He threatens something. Tap the piece in danger.', await txt('#prompt'));
    await english('question'); check('ask: no sideways scroll', (await noHorizontalScroll(page)).ok);
    await open('question'); await snap('question');
    const boardAt = async () => JSON.stringify(await (await page.$('#b')).boundingBox());
    const was = await boardAt();
    for (const finger of phone ? [false, true] : [false]) {
      await drag('f3', 'h2', finger);
      check(`ask: a drag is not an answer (${finger ? 'finger' : 'mouse'})`, !(await has('#cont')) && await has('#showask') && await counted() !== '1/1 few' && !(await counted()).endsWith('/1 few'), await counted());
    }
    if (en) check('ask: ... it says so', await txt('#qnudge') === 'First the question: tap the piece in danger, or Show me.', await txt('#qnudge'));
    check('ask: ... and nothing moves the board', await boardAt() === was, `${was} ${await boardAt()}`);
    await english('drag'); await snap('drag');
    await page.emulateMedia({ colorScheme: 'dark' }); await sleep(500); await snap('drag-dark'); await page.emulateMedia({ colorScheme: null });
    await tap('f3');
    check('ask: the right tap is spotted', await counted() === '1/1 few' && (!en || (await txt('#msg') === 'Spotted.' && /He threatens exf3/.test(await txt('#exp')))), `${await counted()} ${await txt('#msg')} ${await txt('#exp')}`);
    await english('spotted'); await gone('spotted'); await snap('spotted');
    await page.click('#cont'); await ready();

    await cont(HANGS); await question();
    await page.click('#b rect[data-square="e4"]', { force: true }); await sleep(300); // (his pawn, no answer to "the piece in danger")
    check('ask: a tap on his piece is no answer, it says what to tap', await has('#showask') && !(await has('#cont')) && !!(await txt('#qnudge')), await txt('#qnudge'));
    await tap('a1');
    check('ask: a wrong tap is not', await counted() === '0/1 few' && (!en || await txt('#msg') === 'Not quite.'), `${await counted()} ${await txt('#msg')}`);
    await english('wrong'); await snap('wrong');
    await page.click('#cont'); await ready();
    await page.click('#resign'); await page.click('#resign'); await page.waitForSelector('#again', { timeout: 20000 }); await sleep(600);
    if (en) check('ask: the end counts it', /Threats spotted: 0 of 1/.test(await txt('#exp')), await txt('#exp'));

    await cont(MATE); await question(); await sleep(500);
    if (en) check('ask: a mate in one asks for the piece that gives it', await txt('#prompt') === 'He threatens mate in one. Tap the piece that gives it.', await txt('#prompt'));
    await english('mate question'); await open('mate question'); await snap('mate-question');
    await drag('d2', 'd4');
    if (en) check('ask: a drag on the mate question', await has('#showask') && await txt('#qnudge') === 'First the question: tap the piece that gives mate, or Show me.', await txt('#qnudge'));
    await english('mate drag'); await snap('mate-drag');
    await page.click('#showask'); await page.waitForSelector('#cont', { timeout: 10000 }); await sleep(500);
    check('ask: "Show me" shows it, not spotted and no verdict', await counted() === '0/1 few' && await txt('#msg') === '' && (!en || await txt('#exp') === 'He threatens Qxf2, checkmate.'), `${await counted()} ${await txt('#msg')} ${await txt('#exp')}`);
    await english('shown'); await gone('mate shown'); await snap('shown');
    await page.click('#cont'); await ready();

    // every piece that mates is a right answer; a wrong one gets the same sentence
    await cont(MATE); await question(); await tap('c5');
    check('ask: the other mating piece is right too', await counted() === '1/1 few' && (!en || (await txt('#msg') === 'Spotted.' && await txt('#exp') === 'He threatens Bxf2, checkmate.')), `${await counted()} ${await txt('#msg')} ${await txt('#exp')}`);
    await english('mate spotted');
    await cont(MATE); await question();
    await page.click('#b rect[data-square="e2"]', { force: true }); await sleep(300); // (his own pawn, no answer to "the piece that gives it")
    check('ask: a tap on your own piece is no answer to the mate question', await has('#showask') && !(await has('#cont')) && !!(await txt('#qnudge')), await txt('#qnudge'));
    await tap('c6');
    check('ask: a wrong piece on a mate in one', await counted() === '0/1 few' && (!en || (await txt('#msg') === 'Not quite.' && await txt('#exp') === 'He threatens Qxf2, checkmate.')), `${await counted()} ${await txt('#msg')} ${await txt('#exp')}`);
    await english('mate wrong'); await snap('mate-wrong');

    // it comes before the limit, the spacing and "Critical moment", which is not said then
    await cont(CRIT, 'few', { asked: 3, askedAt: 4 }); await question(); await sleep(500);
    check('ask: a mate in one beats the limit, the spacing and the critical moment', /mate|מט/.test(await txt('#prompt')) && !/Critical moment|רגע קריטי/.test(await txt('#view .panel')), await txt('#view .panel'));
    await page.click('#showask'); await page.waitForSelector('#cont', { timeout: 10000 }); await page.click('#cont'); await ready(); await sleep(400);
    check('ask: ... nor after the answer', !/Critical moment|רגע קריטי/.test(await txt('#view .panel')), await txt('#view .panel'));
    await cont(CRIT, 'off'); await ready(); await sleep(1500);
    check('ask: under "Off" a mate threat is not asked', !(await has('#showask')) && !/threatens|מאיים/.test(await txt('#view .panel')), await txt('#view .panel'));

    // a longer mate: one line, no question, not counted, and not again within 5 of his moves
    await cont(LONG); await ready(); await sleep(1500);
    check('ask: a longer mate is one line, no question', !(await has('#showask')) && /Careful: he threatens mate\.|זהירות: הוא מאיים במט\./.test(await txt('#view .panel')), await txt('#view .panel'));
    check('ask: ... not counted, and remembered', await page.evaluate(() => { const g = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(x => x.startsWith('coachSave:')))); return !g.asked && g.mateSaidAt === 4; }));
    await english('long mate'); await snap('long-mate');
    await cont(LONG, 'few', { mateSaidAt: 2 }); await ready(); await sleep(1500);
    check('ask: ... not twice within 5 moves', !/threatens mate|מאיים במט/.test(await txt('#view .panel')), await txt('#view .panel'));

    // "Stop asking", with the question open
    await cont(HANGS); await question();
    await page.click('.topbar .tmb'); await page.waitForSelector('.tsheet #stopask', { state: 'visible', timeout: 10000 }); await sleep(300);
    await english('menu'); await snap('menu');
    await page.click('.tsheet #stopask'); await ready(); await sleep(600);
    check('ask: "Stop asking" closes the question', !(await has('#showask')) && !(await has('#cont')) && !(await has('.tsheet #stopask')));
    check('ask: ... saves "Off", in this game too', await page.evaluate(() => window.__ct.S.meta.coachPrefs.asks) === 'off' && await counted() === '0/0 off', await counted());
    if (en) check('ask: ... and says so in one line', /Questions are off, in this game and in new ones\./.test(await txt('#view .panel')), await txt('#view .panel'));
    await english('stopped'); await snap('stopped');
    await page.click('#resign'); await page.click('#resign'); await page.waitForSelector('#again', { timeout: 20000 }); await sleep(600);
    check('ask: no line at the end when nothing was asked', !(await page.$$eval('#exp p b', x => x.some(y => / of | מתוך /.test(y.parentElement.innerText) && /Threats|איומים/.test(y.parentElement.innerText)))), await txt('#exp'));
    await page.click('#again'); await page.waitForSelector('#go', { timeout: 30000 });
    check('ask: the next game starts at "Off"', await page.$eval('.chips[data-g="asks"] .on', x => x.dataset.v) === 'off');

    // "Every move": the question before the move, "what can he win?" after it
    await cont(HANGS, 'every'); await question();
    await page.click('#showask'); await page.waitForSelector('#cont', { timeout: 10000 }); await page.click('#cont'); await ready();
    await page.evaluate(() => window.__tb.handle({ type: 'validateMoveInput', squareFrom: 'f3', squareTo: 'h2' }));
    await page.waitForSelector('#safe', { timeout: 90000 }); await sleep(500);
    await english('every, after the move'); await open('after the move'); await snap('every-safe');
    await drag('h2', 'f3');
    check('ask: a drag does not answer the check', await has('#safe') && !(await has('#takeback')) && (!en || await txt('#qnudge') === 'First the question: tap your piece he can take, or Safe.'), await txt('#qnudge'));
    await english('every, a drag'); await snap('every-drag');
    await page.click('#safe'); await gone('after "Safe"'); await page.waitForSelector('#safe, #takeback', { state: 'detached', timeout: 90000 }).catch(() => {});
    if (await has('#playit')) await page.click('#playit');
    await page.waitForFunction(() => (window.__tb?.inputOn || document.querySelector('#showask')) && window.__tb.fen().split(' ')[1] === 'w', null, { timeout: 90000 });   // his answer may threaten something: then the next question is open already
    check('ask: "Every move" goes on after "Safe"', await counted() === '0/1 every', await counted());

    // "Stop asking" with that check open: the move is played, and nothing more is asked
    await cont(HANGS, 'every'); await question();
    await page.click('#showask'); await page.waitForSelector('#cont', { timeout: 10000 }); await page.click('#cont'); await ready();
    await page.evaluate(() => window.__tb.handle({ type: 'validateMoveInput', squareFrom: 'f3', squareTo: 'h2' }));
    await page.waitForSelector('#safe', { timeout: 90000 });
    await page.click('.topbar .tmb'); await page.waitForSelector('.tsheet #stopask', { state: 'visible', timeout: 10000 }); await sleep(300);
    await page.click('.tsheet #stopask'); await ready(); await sleep(600);
    await gone('stopped in the check');
    check('ask: "Stop asking" in the check plays the move', !(await has('#safe')) && !(await has('#showask')) && await counted() === '0/1 off' && /Nh2/.test(await txt('#pmoves')), `${await counted()} ${await txt('#pmoves')}`);
    if (en) check('ask: ... and says so', /Questions are off, in this game and in new ones\./.test(await txt('#view .panel')), await txt('#view .panel'));
    await english('stopped in the check'); await snap('stopped-check');
    check('ask: no page errors', !errs.list.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length, errs.list.join(' | '));
  } catch (e) { check('ask: ran to the end', false, e.message.split('\n')[0]); await snap('crash').catch(() => {}); }
  await close();
}

async function usualSpeed({ url, browser, lang, check }) {
  const { page, ctx, close } = await launch({ phone: true, lang, baseURL: url, browser });
  await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
  await ctx.addInitScript(() => { window.__long = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([e.startTime, Math.round(e.duration)]); }).observe({ entryTypes: ['longtask'] }); });
  try {
    await openApp(page, 'play', { wait: 2500 }); await page.waitForSelector('#go', { timeout: 30000 });
    for (const [g, v] of [['color', 'w'], ['mode', 'coached'], ['clock', 'off']]) await page.click(`.chips[data-g="${g}"] [data-v="${v}"]`);
    await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const from = await page.evaluate(() => performance.now()); await page.click('#go');
    for (const san of ['e4', 'Ba6']) {
      await page.waitForFunction(() => window.__tb?.inputOn && window.__tb.fen().split(' ')[1] === 'w', null, { timeout: 90000 });
      const f = await page.evaluate(() => window.__tb.fen()), m = new Chess(f).moves({ verbose: true }).find(x => x.san === san);
      await page.evaluate(([a, b]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: a, squareTo: b, promotion: 'q' }), [m.from, m.to]);
      await page.waitForFunction(old => document.querySelector('#retry, #usebook') || (window.__tb?.inputOn && window.__tb.fen() !== old), f, { timeout: 90000 });
      if (await page.$('#usebook')) await page.click('#keepit');
    }
    await page.waitForSelector('#retry', { timeout: 90000 }); await page.waitForTimeout(3000);
    const [games, longest] = await page.evaluate(t => [window.__ct.S.games.length, Math.max(0, ...window.__long.filter(x => x[0] >= t).map(x => x[1]))], from);
    check(`usual: the first stop does not freeze a slow phone (${games} games, longest task ${longest} ms)`, games > 200 && longest < 400, longest);
  } catch (e) { check('usual: the slow phone ran to the end', false, e.message.split('\n')[0]); }
  await close();
}

async function usual({ url, browser, phone, lang, dev, check, dir }) {
  const en = lang === 'en';
  const db = await dbServer(0, { meta: { v: 1, ccUser: 'test_player', xp: { total: 0 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: {}, reviews: {}, deck: {} });
  const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
  await ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
  await installFake(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
  const errs = errors(page), sleep = ms => page.waitForTimeout(ms);
  const open = async (hash, ms = 1800) => {
    await page.goto('about:blank'); await page.goto(`${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#${hash}`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 }); await sleep(ms);
  };
  const snap = name => page.screenshot({ path: join(dir, `coachkeep-usual-${name}-${dev}.png`), fullPage: true });
  const myTurn = (not = '') => page.waitForFunction(f => window.__tb?.inputOn && window.__tb.fen() !== f && window.__tb.fen().split(' ')[1] === 'w', not, { timeout: 90000 });
  const tryMove = m => page.evaluate(([from, to]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: from, squareTo: to, promotion: 'q' }), [m.from, m.to]);
  const fen = () => page.evaluate(() => window.__tb.fen());
  const moveOf = async (san, blunder = false) => { const f = await fen(); return { f, m: san ? new Chess(f).moves({ verbose: true }).find(x => x.san === san) : pick(f, blunder) }; };
  // plays it and waits for what comes: the coach's stop, or his turn again
  const play = async (san, blunder = false) => {
    const { f, m } = await moveOf(san, blunder);
    await tryMove(m);
    await page.waitForFunction(old => document.querySelector('#retry, #usebook') || (window.__tb?.inputOn && window.__tb.fen() !== old && window.__tb.fen().split(' ')[1] === 'w'), f, { timeout: 90000 });
    if (await page.$('#usebook')) { await page.click('#keepit'); await page.waitForFunction(old => document.querySelector('#retry') || (window.__tb?.inputOn && window.__tb.fen() !== old && window.__tb.fen().split(' ')[1] === 'w'), f, { timeout: 90000 }); }
  };
  const said = () => page.$$eval('#view p.usual', x => x.map(y => y.innerText.trim()));
  const start = async mode => {
    await page.waitForSelector('#go', { timeout: 30000 });
    for (const [g, v] of [['color', 'w'], ['mode', mode], ['clock', 'off']]) await page.click(`.chips[data-g="${g}"] [data-v="${v}"]`);
    await page.click('#go'); await myTurn();
  };
  const resign = async () => { await page.click('#resign'); await page.click('#resign'); await page.waitForSelector('#again', { timeout: 20000 }); await sleep(600); };
  const SENTENCE = en ? 'This is one of your usual mistakes: Hanging pieces, 12 times in your last 12 games.' : /זו אחת הטעויות הרגילות שלך: כלים תלויים, \D*12\D* פעמים/;
  const isSentence = x => (en ? x === SENTENCE : SENTENCE.test(x));
  const row = () => page.$$eval('#view #usualrow', x => x.map(y => y.innerText.trim()));
  try {
    await open('today', 2000);
    await page.evaluate(g => window.__ct.ingest(g), usualGames());
    await sleep(1500);
    check('usual: 12 analyzed games, hanging pieces a weak spot', await page.evaluate(() => window.__ct.S.games.length === 12 && window.__ct.focusSpots().some(x => x.key === 'hung')), await page.evaluate(() => JSON.stringify([window.__ct.S.games.length, window.__ct.weakSpots().map(x => x.key)])));
    await open('me-spots');
    const shown = await page.$eval('#spots-all [data-fz="hung"] small', x => x.innerText.match(/\d+/g).join()).catch(() => '');
    // The engine's line after 2.Ba6 differs from run to run; one that wins two pawns back at once is no hanging piece for the game review either, and
    // then nothing is noted or said (rare): such a game is given up and a new one started, three at most
    for (let k = 0, noted = false; k < 3 && !noted; k++) {
      if (k) { await open('play'); await page.click('#resume'); await myTurn(); await resign(); }
      await open('play'); await start('coached');
      await play('e4');
      await play('Ba6');
      noted = await page.evaluate(() => Object.values({ ...localStorage }).some(x => /"usual":\{"at":\{"2":"hung"/.test(x)));
      if (!noted) console.log(`     ${dev} usual: game ${k + 1}, 2.Ba6 not noted as a hanging piece; box: ${await page.$eval('#view .helpbox.warn', x => x.innerText.replace(/\s+/g, ' ').slice(0, 200)).catch(() => 'none')}`);
    }
    let s = await said();
    check('usual: the stop says it, after the reason', s.length === 1 && isSentence(s[0]) && await page.$eval('#view .helpbox.warn', b => !!b.querySelector('p.usual')), JSON.stringify(s));
    check('usual: the same numbers as on the Weak spots page', shown === '12,12' && (s[0] || '').match(/\d+/g)?.join() === shown, shown);
    check('usual: no sideways scroll', (await noHorizontalScroll(page)).ok);
    if (!en) { const left = await visibleEnglish(page, [], '#view .helpbox'); check('usual: no English left in the stop', !left.length, JSON.stringify(left.slice(0, 5))); }
    await snap('stop');
    await page.click('#retry'); await myTurn();
    await play('Nf3');
    // a reload keeps what was said, and what was made
    await sleep(1500);
    await open('play'); await page.click('#resume'); await myTurn();
    await play(null, true);
    check('usual: a second mistake of the kind stops him', !!(await page.$('#retry')), await page.evaluate(() => document.querySelector('#view').innerText.slice(0, 300)));
    s = await said();
    check('usual: once a game, after a reload too', !s.length, JSON.stringify(s));
    const f = await fen(); await page.click('#keepit'); await myTurn(f);
    s = await said();
    check('usual: not said under the kept move either', !s.length, JSON.stringify(s));
    await resign();
    let r = await row();
    check('usual: one row at the end', r.length === 1 && (en ? r[0] === 'Hanging pieces: 2 times in this game' : /כלים תלויים: \D*2\D* פעמים במשחק הזה/.test(r[0])), JSON.stringify(r));
    const mains = await page.$$eval('#view button', b => b.filter(x => x.getClientRects().length && !x.matches('.alt, .quiet, .linklike, .item, .x, .icon, .tmb') && !x.closest('.topbar, .chips, .tmenu, .board, .cm-chessboard, .ckrow')).map(x => x.id || x.textContent.trim()));
    check('usual: the row adds no main button', mains.length <= 1, JSON.stringify(mains));
    const quiet = await page.$$eval('#view button.alt', b => b.filter(x => x.getClientRects().length && x.id !== 'learnmet').map(x => x.id || x.textContent.trim())); // (learnmet: the Opening box's own)
    check('usual: one quiet button, no second offer to practise', quiet.length <= 1, JSON.stringify(quiet));
    if (!en) { const left = await visibleEnglish(page, [], '#usualrow'); check('usual: no English left in the row', !left.length, JSON.stringify(left.slice(0, 5))); }
    await page.$eval('#usualrow', el => el.scrollIntoView({ block: 'center' })); await sleep(300);
    await page.screenshot({ path: join(dir, `coachkeep-usual-end-${dev}.png`) }); // (the screen, not the full page: the bar at the bottom would cover the row)
    await page.click('#usualrow'); await sleep(2500);
    check('usual: the row opens the drill', !(await page.$('#usualrow')) && !!(await page.$('#view #b, #view .cm-chessboard')), await page.evaluate(() => location.hash + ' ' + document.querySelector('#view').innerText.slice(0, 200)));
    await snap('drill');
    // the exam says nothing while it plays
    await open('play'); await start('exam');
    await play('e4'); await play('Ba6');
    check('usual: nothing said in the exam', !(await said()).length && !(await page.$('#retry')), JSON.stringify(await said()));
    await resign();
    r = await row();
    check('usual: the exam\'s end has the row', r.length === 1 && (en ? r[0] === 'Hanging pieces: 1 time in this game' : /כלים תלויים: פעם אחת במשחק הזה/.test(r[0])), JSON.stringify(r));
    check('usual: no page errors', !errs.list.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length, errs.list.join(' | '));
  } catch (e) {
    check('usual: ran to the end', false, e.message.split('\n')[0]); await snap('crash').catch(() => {});
  }
  await close(); db.close();
}

// His move that loses material when the board allows one (so the review has a moment to go through), otherwise a quiet one
function pick(fen, blunder) {
  const c = new Chess(fen), all = c.moves({ verbose: true }), worth = { q: 9, r: 5, b: 3, n: 3, p: 1 };
  const hang = blunder ? all.map(m => { c.move(m.san); const lost = c.moves({ verbose: true }).some(x => x.to === m.to && x.captured); c.undo(); return lost ? { m, v: (worth[m.piece] || 0) - (worth[m.captured] || 0) } : null; })
    .filter(Boolean).sort((a, b) => b.v - a.v)[0] : null;
  return hang && hang.v > 1 ? hang.m : PREF.map(san => all.find(x => x.san === san)).find(Boolean) || all[0];
}

async function kept({ url, browser, phone, lang, dev, check, dir }) {
  const en = lang === 'en', W = en ? { coach: 'Coach', bot: 'Bot' } : { coach: 'מאמן', bot: 'בוט' };
  // (meta.devs: a note an older version of the app made from a coach game)
  const db = await dbServer(0, { meta: { v: 1, ccUser: 'test_player', xp: { total: 0 }, startedAt: Date.now() - 20 * 864e5, introDone: true, devs: { old: { gid: 'otb-coach-old', end: 5, n: 1 } } }, games: {}, reviews: {}, deck: {} });
  const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
  await ctx.route(/^https?:\/\/([^/]*\.)?(lichess\.org|lichess\.ovh)\//, r => r.abort());
  await installFake(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem('ctUid', 'u1'); } catch (e) { /* none */ } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
  const errs = errors(page), sleep = ms => page.waitForTimeout(ms);
  const at = hash => `${url}/?fscache=1&fsurl=${encodeURIComponent(db.url)}&dev=1#${hash}`;
  const booted = p => p.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 });
  const open = async (p, hash, ms = 1800) => { await p.goto('about:blank'); await p.goto(at(hash), { waitUntil: 'commit' }); await booted(p); await p.waitForTimeout(ms); };
  const snap = (name, p = page) => p.screenshot({ path: join(dir, `coachkeep-${name}-${dev}.png`) });
  const docs = () => Object.values(db.data.games || {});
  const myTurn = (p, not = '') => p.waitForFunction(f => window.__tb?.inputOn && window.__tb.fen() !== f && window.__tb.fen().split(' ')[1] === 'w', not, { timeout: 90000 });
  const play = async (p, n, blunder = false) => {
    for (let k = 0; k < n; k++) {
      const fen = await p.evaluate(() => window.__tb.fen()), m = pick(fen, blunder && k >= 1);
      await p.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t, promotion: 'q' }), [m.from, m.to]);
      await myTurn(p, fen);
    }
  };
  const resign = async p => { await p.click('#resign'); await p.click('#resign'); await p.waitForSelector('#greviewend', { timeout: 30000 }); await p.waitForTimeout(600); };
  const writes = () => page.evaluate(() => (window.__fsCalls || []).filter(c => /^(set|delete) /.test(c)).map(c => c.split('/').slice(2).join('/')));
  const until = async (ok, ms = 180000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(1000)) if (await ok()) return true; return false; };
  const sheet = async () => {
    await barClick(page, '.topbar .shr'); await page.waitForSelector('#shsheet', { timeout: 10000 });
    await page.evaluate(() => { const d = document.querySelector('#sh-more'); d.open = true; const x = document.querySelector('#sh-det'); if (x) { x.open = true; x.dispatchEvent(new Event('toggle')); } });
    await sleep(500);
  };
  // the game on screen, shared: the sheet, the PGN, the file name, the link and the link's page
  const shared = async (kind, forbidden) => {
    const who = W[kind], head = kind === 'bot' ? 'Bot' : 'Coach';
    await sheet();
    const seen = await page.$eval('.shwho', e => e.textContent.trim()), pgn = await page.$eval('#sh-text', e => e.value);
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#sh-dl')]);
    await page.click('#sh-link'); await sleep(400);
    const link = await page.evaluate(() => navigator.clipboard.readText()), g = read(link.split('#g=')[1] || '') || {};
    const clean = x => !forbidden.some(f => x.toLowerCase().includes(f.toLowerCase()));
    await snap(`share-${kind}`);
    check(`${kind}: the sheet says ${who}, no name, no rating`, seen.includes(who) && clean(seen) && !/\(\d{3,4}\)/.test(seen) && !BAD.test(seen), seen);
    check(`${kind}: PGN names the opponent ${head}, without a username or a rating`, pgn.includes(`[Black "${head}"]`) && pgn.includes(`[Event "${head} game"]`) && !/\[BlackElo/.test(pgn) && clean(pgn), pgn.slice(0, 300));
    check(`${kind}: the file name`, file.suggestedFilename().includes(head) && clean(file.suggestedFilename()), file.suggestedFilename());
    check(`${kind}: the link`, g.black === head && !g.blackElo && clean(JSON.stringify([g.white, g.black, g.event])), JSON.stringify([g.white, g.black, g.blackElo]));
    const other = await ctx.newPage(); await other.goto(link); await other.waitForSelector('.gname', { timeout: 20000 }); await other.waitForTimeout(500);
    const body = (await other.evaluate(() => document.body.innerText)).replace(/\s+/g, ' '), title = await other.title();
    check(`${kind}: the link page shows ${who}`, body.includes(who) && title.includes(who) && clean(body) && clean(title), `${title} | ${body.slice(0, 200)}`);
    await snap(`link-${kind}`, other); await other.close();
    await page.keyboard.press('Escape'); await sleep(300);
  };
  try {
    // ---- a game against a person's bot, played and resigned
    const hits = []; await mock(page, hits);
    // (Today drops the old note, here and in the database; no screen ever shows it, dropped or not)
    await open(page, 'today', 3000);
    await until(() => !JSON.stringify(db.data.meta).includes('otb-coach-old'), 20000);
    check('the old note from a coach game is dropped', !(await page.evaluate(() => window.__ct.S.meta.devs?.old)) && !JSON.stringify(db.data.meta).includes('otb-coach-old'), JSON.stringify(db.data.meta).slice(0, 300));
    await open(page, `person-cc-${USER}`, 1000);
    await page.waitForSelector('#pbplay', { timeout: 90000 });
    for (const [g, v] of [['color', 'w'], ['mode', 'exam']]) await page.click(`.chips[data-g="${g}"] button[data-v="${v}"]`);
    if (await page.$('.chips[data-g="clock"] button[data-v="off"]')) await page.click('.chips[data-g="clock"] button[data-v="off"]');
    await page.click('#pbplay'); await myTurn(page);
    await play(page, 6, true);
    await sleep(2500);
    const before = (await writes()).length;
    await resign(page);
    const b = await page.$$eval('#gact button', x => x.map(y => [y.id, !y.matches('.alt, .quiet')]));
    check('bot end screen: review is the one main button', b.filter(x => x[1]).length === 1 && b.some(x => x[0] === 'greviewend' && x[1]), JSON.stringify(b));
    const mains = await page.$$eval('#view :is(button, a.btnlink)', x => x.filter(y => y.getClientRects().length && !y.matches('.alt, .quiet, .linklike, .item, .x, .icon, .tmb') && !y.closest('.topbar, .chips, .tmenu, .board, .cm-chessboard, .ckrow')).map(y => y.id || y.textContent.trim()));
    check('bot end screen: one main button on the page', mains.length === 1 && mains[0] === 'greviewend', JSON.stringify(mains));
    check('bot end screen: no sideways scroll', (await noHorizontalScroll(page)).ok);
    await snap('bot-end'); await page.screenshot({ path: join(dir, `coachkeep-bot-end-full-${dev}.png`), fullPage: true });
    await until(() => docs().length === 1 && !docs()[0].pending);
    await sleep(8000);
    const w = (await writes()).slice(before);
    console.log(`     ${dev} Firestore writes from resigning to the kept game analysed: ${w.length}: ${JSON.stringify(w)}`);
    check('the bot game is kept once', docs().length === 1 && docs()[0].coach?.bot === 'cc' && docs()[0].opp === USER, JSON.stringify(docs().map(x => [x.id, x.coach, x.pending])));
    // ---- its review, and sharing it
    await page.click('#greviewend'); await sleep(900);
    const rid = (await page.evaluate(() => location.hash)).slice(6, -5);
    await page.waitForFunction(() => /\d/.test(document.querySelector('#rv-acc')?.textContent || ''), null, { timeout: 180000 }); await sleep(1500);
    await shared('bot', [USER]);
    // ---- "Review again": every key moment answered (Show me), Done, then opened again
    await open(page, `game-${rid}`, 2500);
    if (await page.$('#krgo')) await page.click('#krgo');
    for (let k = 0; k < 40 && !(await page.locator('#krdone').isVisible()); k++) {
      const step = page.locator('#show:visible, #hint:visible:not([disabled])').first();
      if (await step.count()) await step.click(); else await page.locator('#act button:visible:not([disabled])').last().click({ timeout: 5000 }).catch(() => {});
      await sleep(1200);
    }
    if (await page.locator('#krdone').isVisible()) await page.click('#krdone');
    await sleep(1500);
    await open(page, `game-${rid}`, 2500);
    const go = await page.evaluate(() => document.querySelector('#krgo')?.textContent.trim() || '');
    check('a kept game gone through offers "Review again"', go === (en ? 'Review again' : 'סקירה נוספת'), `${go} | ${(await page.evaluate(() => document.querySelector('#view').innerText)).replace(/\s+/g, ' ').slice(0, 200)}`);
    if (go) {
      await page.click('#krgo'); await sleep(2500);
      check('"Review again" opens a moment', !(await page.$('#krgo')) && !!(await page.$('#view #b')), (await page.evaluate(() => document.querySelector('#view').innerText)).slice(0, 200));
      await snap('review-again');
    }
    // ---- one game against the coach ended in two tabs: A resigns, B plays on and resigns
    await open(page, 'play', 1000);
    await page.waitForSelector('#go', { timeout: 30000 });
    for (const [g, v] of [['color', 'w'], ['mode', 'exam'], ['clock', 'off']]) await page.click(`.chips[data-g="${g}"] [data-v="${v}"]`);
    await page.click('#go'); await myTurn(page); await play(page, 5);
    const two = await ctx.newPage(), errs2 = errors(two);
    await open(two, 'play', 1500); await two.click('#resume'); await myTurn(two);
    const played = await page.evaluate(() => window.__ct.S.meta.coach?.games || 0);
    await resign(page);
    await until(() => docs().length === 2 && docs().every(x => !x.pending));
    const short = docs().find(x => !x.coach.bot);
    await two.bringToFront(); await play(two, 2); await resign(two);
    await two.click('#greviewend'); await two.waitForTimeout(900);
    await two.waitForFunction(() => /\d/.test(document.querySelector('#rv-acc')?.textContent || ''), null, { timeout: 180000 });
    await until(() => docs().some(x => !x.coach.bot && !x.pending && x.san.length > short.san.length && x.ev.length === x.san.length + 1));
    const long = docs().find(x => !x.coach.bot);
    const inB = await two.evaluate(id => { const S = window.__ct.S, g = S.byId[id] || S.queue.find(x => x.id === id); return g && g.san.length; }, long.id);
    check('two tabs: one document, holding the longer ending', docs().length === 2 && long.id === short.id && long.san.length >= short.san.length + 3 && inB === long.san.length, JSON.stringify({ n: docs().length, short: short?.san.length, long: long?.san.length, inB }));
    const count = await two.evaluate(() => window.__ct.S.meta.coach?.games || 0);
    check('two tabs: the record counts one game', count === played + 1, `${played} -> ${count}`);
    await snap('two-tabs', two);
    await two.close();
    await open(page, 'games', 3000);
    const rows = await page.$$eval('#view a[href^="#game-"]', a => a.map(x => x.innerText.replace(/\s+/g, ' ')));
    check('the list has the two kept games, once each', rows.length === 2 && rows.some(r => r.includes(W.coach)), JSON.stringify(rows));
    await snap('list-two');
    // ---- sharing the coach's game
    const crid = await page.evaluate(id => window.__ct.S.coachGames.find(g => g.id === id)?.rid, long.id);
    await open(page, `game-${crid}-full`, 2500);
    await page.waitForFunction(() => /\d/.test(document.querySelector('#rv-acc')?.textContent || ''), null, { timeout: 180000 }); await sleep(800);
    await shared('coach', ['Stockfish', 'Maia']);
    check('no page errors (bot game, sharing, two tabs)', ![...errs.list, ...errs2.list].filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length, [...errs.list, ...errs2.list].join(' | '));
  } catch (e) {
    check('the bot and two-tab part ran to the end', false, e.message.split('\n')[0]); await snap('crash2').catch(() => {});
  }
  await close(); db.close();
}
