// Structure of the week, his own positions on the practice days and the order of the reviews (docs/specs/2026-12-22-structures.md,
// "His positions" and "Which game to review"), on invented games with a fixed clock: day 4 and day 7 with his positions and without
// any, the same day keeps its positions, a miss comes back in the review, a good move the stored analysis does not name counts (the
// engine judges it), an engine that fails or never answers makes nothing wrong, Today's one line (and none for a game just played), the
// rules of the screens, and with 1200 games at a quarter of the CPU speed no long task on Today or on opening a practice day.
// Phone 360 px English and Hebrew, and a computer. Shots: e2e/shots/own-*.
//   CT_E2E=ownstruct node e2e/run.mjs   (CT_ONLY=phone-en,computer picks variants)
import { chromium } from 'playwright';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames, noHorizontalScroll } from './helpers.mjs';
import { measure, faults } from './uirules.mjs';

const CARLSBAD = 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 O-O Qc2 Nbd7 Nf3 Re8 O-O Nf8';
const CARO = 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4 Qa5+ Bd2 Qc7 O-O-O Ngf6 Kb1 O-O-O';
const DAY = new Date(2026, 11, 16, 18, 0, 0).getTime(), H = 3600e3;
const OPPS = ['own_opp_a', 'own_opp_b', 'own_opp_c', 'own_opp_d', 'own_opp_e', 'own_opp_week', 'own_opp_other'];
const line = (v, u) => ({ t: 'c', v, pv: [u] });

// an invented game of his (White), with the analysis a review stores; `err` = [position, the better move]: there he lost 300 centipawns
function game(n, { san = CARLSBAD, ago, opp, err = null }) {
  const c = new Chess(), moves = [], uci = [], ev = [];
  const other = played => { const m = c.moves({ verbose: true }).find(m => m.from + m.to !== played); return m ? m.from + m.to : ''; };
  for (const s of san.split(' ')) {
    const fen = c.fen(), m = c.move(s), u = m.from + m.to;
    c.undo(); const b = other(u); c.load(fen); c.move(s);
    moves.push(m.san); uci.push(u); ev.push({ b, l: [line(0, b)] });
  }
  const end = other(''); ev.push({ b: end, l: [line(0, end)] });
  if (err) { const [p, best] = err; ev[p] = { b: best, l: [line(0, best)] }; ev[p + 1] = { b: ev[p + 1].b, l: [line(-300, ev[p + 1].b)] }; }
  const id = `99000${String(n).padStart(3, '0')}`;
  return { id, url: `https://www.chess.com/game/live/${id}`, end: Math.round((DAY - ago) / 1000), tc: '900+10', color: 'w', result: 'loss', opp, myElo: 1500, oppElo: 1500, eco: '', term: `${opp} won by resignation`, san: moves, uci, clk: moves.map((_, i) => 900 - 10 * i), ev };
}
const done = date => ({ d1: date, d2: date, d3: date, d4: date, d5: date, d6: date, d7: date, n: 7, last: date });
// this week's structure is the Carlsbad one: the others are finished, days 1 to 3 of it are done
const META = () => ({
  introDone: true, noMove: true, rankSeen: 99, ccUser: 'ownstruct_me',
  struct: { sicilian: done('2026-09-01'), iqp: done('2026-09-08'), caro: done('2026-09-15'), chain: done('2026-09-22'), sicblack: done('2026-09-29'), carlsbad: { d1: '2026-12-13', d2: '2026-12-14', d3: '2026-12-15', n: 3, last: '2026-12-15' } },
});
// five older reviewed games with a mistake in the structure, and two of today's waiting: the older one had it, the newer did not
function backup({ justPlayed = false, mistakes = true } = {}) {
  const E = x => (mistakes ? x : null);
  const old = [14, 16, 18, 12, 10].map(p => [p, 'a1c1']).map((e, i) => game(i + 1, { ago: (i + 2) * 24 * H, opp: OPPS[i], err: E(e) }));
  const week = game(11, { ago: 5 * H, opp: 'own_opp_week' }), other = game(12, { san: CARO, ago: justPlayed ? H / 6 : 3 * H, opp: 'own_opp_other' });
  return { meta: META(), games: [...old, week, other], reviews: old.map(g => ({ id: g.id, flags: {}, done: true, at: g.end * 1000 })), deck: [] };
}

export async function ownstruct({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = mkdtempSync(join(tmpdir(), 'ct-own-'));
  let checks = 0;
  const check = (dev, name, ok, info = '') => { checks++; if (!ok) { fails.push(`${dev} ${name}: ${info}`); console.log(`FAIL ${dev} ${name}: ${info}`); } return !!ok; };
  const file = (name, data) => { const f = join(dir, `${name}.json`); writeFileSync(f, JSON.stringify(data)); return f; };

  for (const [dev, phone, lang] of [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['computer', false, 'en']]) {
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const he = lang === 'he', L = (en, h) => (he ? h : en);
    let page, close, errs;
    const sleep = ms => page.waitForTimeout(ms);
    // a new page at 18:00 of the same day, with a backup loaded; engine: 'broken' cannot start, 'silent' never answers
    const open = async (data, { engine = '' } = {}) => {
      if (close) await close();
      ({ page, close } = await launch({ phone, lang, baseURL: url, browser }));
      if (phone) await page.setViewportSize({ width: 360, height: 740 });
      if (engine) await page.addInitScript(how => {
        const W = window.Worker;
        window.Worker = function (u, o) {
          if (!/stockfish/.test(String(u))) return new W(u, o);
          if (how === 'broken') throw new Error('no engine');
          return { postMessage() {}, terminate() {} };
        };
      }, engine);
      await page.clock.install({ time: DAY });
      errs = errors(page);
      await openApp(page, 'today');
      await loadBackup(page, file(dev, data));
    };
    const go = async (h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
    const current = () => page.evaluate(() => { const s = __ct.step; return s && { t: s.t, fen: s.fen, title: s.title, options: s.options && s.options.map(o => !!o.ok), accept: s.accept, key: s.key }; });
    const view = () => page.evaluate(() => document.querySelector('#view').innerText.replace(/[⁦-⁩‎‏]/g, '').replace(/\s+/g, ' '));
    const rules = async name => {
      await page.evaluate(() => { document.querySelectorAll('.toast, #toast').forEach(e => e.remove()); window.scrollTo(0, 0); });
      const s = await noHorizontalScroll(page); check(dev, `no sideways scroll on ${name}`, s.ok, `${s.scrollWidth}>${s.clientWidth}`);
      if (he) { const t = await visibleEnglish(page, [...opponentNames(), ...OPPS], '#view'); check(dev, `no English on ${name}`, !t.length, t.slice(0, 3).join(' | ')); }
      await shot(page, `own-${dev}-${name.replace(/\W+/g, '-')}`);
    };
    const play = m => page.evaluate(m => {
      const tb = window.__tb, x = tb.chess.moves({ verbose: true }).find(x => x.san === m || x.from + x.to === m);
      return x ? (tb.handle({ type: 'validateMoveInput', squareFrom: x.from, squareTo: x.to }), true) : false;
    }, m);
    const opened = () => page.waitForFunction(() => !document.querySelector('#cnext').disabled, null, { timeout: 60000 }).then(() => true, () => false);
    const ready = () => page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 30000 });
    const answer = async (st, move = '') => {
      if (st.t === 'pick') await page.click(`#qopts [data-k="${st.options.indexOf(true)}"]`);
      else {
        await ready();
        const m = move || st.accept[0];
        check(dev, `${m} can be played`, await play(m));
      }
      check(dev, `${st.title} opens the next one`, await opened());
    };
    const next = async () => { await page.click('#cnext'); await sleep(450); };
    const own = day => page.evaluate(d => (__ct.S.meta.struct.carlsbad.own || {})['d' + d], day);
    // a whole practice day: -> its steps, each with the text that was above the board; `move`: a move to play in place of the right one
    const walk = async (hash, { move = () => '', look = () => false } = {}) => {
      await page.evaluate(() => { __ct.step = null; });
      await go(hash, 600);
      await page.waitForFunction(() => __ct.step && document.querySelector('#view #cnext'), null, { timeout: 60000 });
      const steps = [];
      for (let k = 0; k < 40; k++) {
        const st = await current();
        if (!(await page.$('#cnext'))) break;
        await sleep(350);
        const before = await view(), name = look(st, k);
        if (name) await rules(name);
        await answer(st, move(st, k));
        const after = await view();
        if (name) { await sleep(500); await rules(`${name} answered`); }
        steps.push({ ...st, before, after });
        await next();
      }
      return steps;
    };

    try {
      /* ---- Today: the waiting game with this week's structure comes first, and says so ---- */
      await open(backup());
      const today = () => page.evaluate(() => { const t = document.querySelector('#view .t2'); return { main: [...t.querySelectorAll('.t2main')].map(e => e.textContent.trim()), why: (t.querySelector('.why') || {}).textContent || '', steps: [...t.querySelectorAll('.t2step')].map(s => s.dataset.step) }; });
      const bare = s => s.replace(/[⁦-⁩‎‏]/g, '').replace(/\s+/g, ' ').trim();
      let t = await today();
      check(dev, 'the step reviews the game with the structure', bare(t.main.join()) === L('Review game 1', 'סקור את משחק 1'), JSON.stringify(t));
      check(dev, 'one line says why', bare(t.why) === L("Has this week's structure: The Carlsbad pawns", 'עם המבנה של השבוע: רגלי קרלסבאד'), bare(t.why));
      const m = await measure(page), f = faults(m, { max: 45, english: false });
      check(dev, 'the rules of Today', !f.filter(x => !/text size/.test(x)).length, f.join(' ; '));
      await rules('today');
      const steps = t.steps.join();
      await page.click('.t2main'); await sleep(1500);
      const at = await page.evaluate(() => location.hash);
      check(dev, 'the button opens that game', at.includes('99000011'), at);

      /* a game just played comes first, whatever its structure */
      await open(backup({ justPlayed: true }));
      t = await today();
      check(dev, 'the game just played comes first', bare(t.main.join()) === L('Review last game', 'סקור את המשחק האחרון') && !/structure|המבנה/.test(t.why), JSON.stringify(t));
      check(dev, 'the same steps either way', t.steps.join() === steps, `${t.steps.join()} / ${steps}`);
      await rules('today just played');

      /* ---- day 4: two of his own positions close the day ---- */
      await open(backup());
      const d4 = await walk('structure-carlsbad-d4', { look: (st, k) => (st.fen && k >= 8 ? `day4 own ${k - 7}` : k === 1 ? 'day4 hand' : '') });
      const kept4 = await own(4);
      check(dev, 'day 4 keeps two of his positions', kept4 && kept4.items.length === 2 && kept4.date === '2026-12-16', JSON.stringify(kept4));
      check(dev, 'day 4: four positions with a plan and a move, then his two', d4.length === 10 && d4.slice(0, 8).every((s, k) => s.t === (k % 2 ? 'find' : 'pick')) && d4.slice(8).every(s => s.t === 'find'), d4.map(s => s.t).join());
      const src = OPP => L(`From your game against ${OPP}`, `מהמשחק שלך נגד ${OPP}`);
      check(dev, 'each says which game it came from', d4.slice(8).every((s, i) => s.before.includes(src(OPPS[i]))), d4.slice(8).map(s => s.before.slice(0, 80)).join(' | '));
      check(dev, 'the hand-written ones do not', d4.slice(0, 8).every(s => !s.before.includes(src('own_opp'))), '');
      const ROOK = L('Rc1 puts a rook on the c-file, its open road.', 'Rc1 שם צריח בטור c, הדרך הפתוחה שלו.');
      check(dev, 'after the answer: the plan, and nothing about the move of the game', d4[8] && d4[8].after.includes(ROOK) && !d4[8].after.includes(L('In the game you played', 'במשחק שיחקת')), d4[8] && d4[8].after.slice(0, 200));

      /* the same date: the same positions, also when his games change meanwhile */
      await page.evaluate(() => { for (const g of __ct.S.games) g.ev = null; });
      await go('today', 500);
      await page.evaluate(() => { __ct.step = null; }); await go('structure-carlsbad-d4', 1500);
      check(dev, 'the day keeps its positions', JSON.stringify(await own(4)) === JSON.stringify(kept4), JSON.stringify(await own(4)));

      /* ---- positions an earlier release picked (no rule number): gone from the day and from the review, unless he is in the middle of it ---- */
      await open(backup());
      const OLD = { k: 'old:1', fen: new Chess().fen(), last: '', accept: ['e4'], played: 'd4', why: 'In the game you played d4.', opp: 'own_opp_e', end: DAY / 1000 };
      await page.evaluate(old => {
        __ct.S.meta.struct.carlsbad.own = { d4: { date: '2026-12-16', items: [old] } };
        const id = 'st-carlsbad-own-old-1';
        __ct.S.deck[id] = { id, kind: 'struct', struct: 'carlsbad', key: 'own-old-1', due: __ct.localDate(), step: -1, reps: 0, lapses: 0, pos: old };
      }, OLD);
      await go('structure-carlsbad', 900); await go('structure', 900);
      const home = await page.evaluate(() => __ct.structHome);
      check(dev, 'an old miss is not a review', home && home.due === 0, JSON.stringify(home));
      const fresh = await walk('structure-carlsbad-d4');
      const kept = await own(4);
      check(dev, 'an old kept day is looked for again', kept.items.length === 2 && kept.items.every(x => x.rv) && !fresh.some(s => s.fen === OLD.fen), JSON.stringify(kept.items.map(x => x.k)));

      // begun under the old release: the same positions to the end of the day
      const begin = async day => {
        await open(backup());
        await page.evaluate(() => { __ct.step = null; });
        await go(`structure-carlsbad-d${day}`, 600);
        await page.waitForFunction(() => __ct.step && document.querySelector('#view #cnext'), null, { timeout: 60000 });
        await answer(await current()); await next();
        return page.evaluate(d => { const k = __ct.S.meta.struct.carlsbad.own['d' + d]; k.items = k.items.map(({ rv, ...x }) => ({ ...x, why: [...x.why, 'In the game you played d4.'] })); return JSON.stringify(k); }, day);
      };
      const old4 = await begin(4);
      await go('today', 500);
      const rest = await walk('structure-carlsbad-d4');
      check(dev, 'a day he has begun goes on where it was', rest.length === 9 && JSON.stringify(await own(4)) === old4, `${rest.length} ${JSON.stringify(await own(4))}`);
      check(dev, 'and still says one sentence', !rest.some(s => s.after.includes(L('In the game you played', 'במשחק שיחקת'))), '');
      const old7 = await begin(7);
      await go('today', 500);
      const were = JSON.parse(old7).items;
      const rest7 = await walk('structure-carlsbad-d7', { move: st => were.find(x => x.fen === st.fen)?.played || '' });   // his own three: the move of the game again, a miss
      const left = await page.evaluate(() => Object.values(__ct.S.deck).filter(x => x.kind === 'struct').map(x => x.key));
      check(dev, 'its misses of old positions make no review', rest7.length === 7 && !left.some(k => /^own-/.test(k)) && JSON.stringify(await own(7)) === old7, `${rest7.length} ${left.join()}`);

      /* ---- day 7: three other positions of his; a good move the stored analysis does not name counts ---- */
      // His three, in the order asked (the move he played; the better one stored is always Rc1, a move of the Carlsbad plan): O-O; Bd3; e3
      const own7 = () => { let n = -1; const seen = new Set(); return st => { if (!/^own-/.test(st.key || '')) return -1; if (!seen.has(st.key)) { seen.add(st.key); n++; } return n; }; };
      const day7 = async (moves, names) => {
        await page.evaluate(k => { __ct.S.meta.struct.carlsbad.own = { d4: k }; }, kept4);
        const at = own7(), at2 = own7();
        return walk('structure-carlsbad-d7', { move: st => moves[at(st)] || '', look: st => names[at2(st)] || '' });
      };
      const misses = () => page.evaluate(() => Object.values(__ct.S.deck).filter(x => x.kind === 'struct' && x.pos).map(x => ({ id: x.id, due: x.due, reps: x.reps, opp: x.pos.opp, played: x.pos.played })).sort((a, b) => a.opp.localeCompare(b.opp)));
      const solved = (n, of) => new RegExp(`${n} (of|מתוך) ${of}(?!\\d)`);
      const worksToo = (mine, m) => L(`${mine} is good too. Another good move here is ${m}.`, `גם ${mine} טוב. עוד מסע טוב כאן הוא ${m}.`);
      const notIt = m => L(`${m} is not it.`, `${m} זה לא זה.`), unchecked = L("Couldn't check that move.", 'לא הצלחתי לבדוק את המסע הזה.');

      await open(backup());
      // h3 is as good as the stored Rc1 and not listed; Qh5 loses the queen; e3 is what he played
      const d7 = await day7(['h3', 'Qh5', 'e3'], ['day7 own works too', 'day7 own miss']);
      const kept7 = await own(7), end7 = await view();
      check(dev, 'day 7: eight positions, three of them his', d7.length === 8 && d7.filter(s => /^own-/.test(s.key)).length === 3 && kept7.items.length === 3, `${d7.map(s => s.key).join()}`);
      check(dev, 'none of day 4 again, none twice', new Set(d7.map(s => s.fen)).size === 8 && !kept7.items.some(x => kept4.items.some(y => y.fen === x.fen)), JSON.stringify(kept7.items.map(x => x.k)));
      const mine = d7.filter(s => /^own-/.test(s.key));
      check(dev, 'an unlisted move as good as the best is right, and the best is named', mine[0] && !mine[0].accept.includes('h3') && mine[0].after.includes(worksToo('h3', mine[0].accept[0])), mine[0] && mine[0].after.slice(0, 200));
      check(dev, 'a clearly worse unlisted move is a miss', mine[1] && mine[1].after.includes(notIt('Qh5')), mine[1] && mine[1].after.slice(0, 200));
      check(dev, 'the move he played is a miss', mine[2] && mine[2].after.includes(notIt('e3')), mine[2] && mine[2].after.slice(0, 200));
      check(dev, 'the score counts the good one', solved(6, 8).test(end7), end7.slice(0, 160));
      const item = await misses();
      check(dev, 'the two misses are reviews that carry their positions, the good one is not', item.map(x => `${x.opp} ${x.played}`).join() === `${OPPS[3]} Bd3,${OPPS[4]} e3`, JSON.stringify(item));
      await page.evaluate(ids => { for (const id of ids) __ct.S.deck[id].due = __ct.localDate(); }, item.map(x => x.id));
      const rev = await walk('structure-review', { look: (st, k) => (k ? '' : 'review own') });
      check(dev, 'the review asks them again and names the game', rev.length === 2 && rev.every(s => kept7.items.some(x => x.fen === s.fen && s.before.includes(src(x.opp)))), rev.map(s => s.before.slice(0, 80)).join());

      /* ---- an engine that cannot start: the better move is shown, his is not called wrong ---- */
      await open(backup(), { engine: 'broken' });
      const b7 = await day7(['h3', '', 'e3'], ['day7 own unchecked']);
      const bm = b7.filter(s => /^own-/.test(s.key)), bend = await view(), bitems = await misses();
      check(dev, 'without the engine the move is not called wrong', bm[0] && bm[0].after.includes(unchecked) && !bm[0].after.includes(notIt('h3')) && bm[0].after.includes(bm[0].accept[0]), bm[0] && bm[0].after.slice(0, 200));
      check(dev, 'the move he played is still a miss', bm[2] && bm[2].after.includes(notIt('e3')), bm[2] && bm[2].after.slice(0, 200));
      check(dev, 'it is left out of the score', solved(6, 7).test(bend), bend.slice(0, 160));
      check(dev, 'and makes no review', bitems.length === 1 && bitems[0].opp === OPPS[4], JSON.stringify(bitems));
      await page.evaluate(id => { __ct.S.deck[id].due = __ct.localDate(); }, bitems[0] && bitems[0].id);
      const before = await misses();
      const brev = await walk('structure-review', { move: () => 'h3' });
      check(dev, 'a review it cannot judge stays due, ungraded', brev.length === 1 && brev[0].after.includes(unchecked) && JSON.stringify(await misses()) === JSON.stringify(before), `${JSON.stringify(before)} / ${JSON.stringify(await misses())}`);

      /* ---- an engine that never answers, and he leaves the step during the check ---- */
      await open(backup(), { engine: 'silent' });
      await page.evaluate(k => { __ct.S.meta.struct.carlsbad.own = { d4: k }; __ct.step = null; }, kept4);
      await go('structure-carlsbad-d7', 600);
      await page.waitForFunction(() => __ct.step && document.querySelector('#view #cnext'), null, { timeout: 60000 });
      let st = await current();
      for (let k = 0; k < 8 && !/^own-/.test(st.key || ''); k++) { await answer(st); await next(); st = await current(); }
      await ready();
      check(dev, 'h3 can be played', await play('h3'));
      await sleep(1200);
      const wait = await view(), locked = await page.$eval('#cnext', b => b.disabled);
      check(dev, 'it says it is checking, and waits', wait.includes(L('Checking your move…', 'בודק את המסע שלך…')) && !wait.includes(notIt('h3')) && locked, wait.slice(0, 200));
      await rules('day7 checking');
      await page.click('#cprev'); await sleep(600);
      await answer(await current()); await next();
      await answer(await current());
      await sleep(12000);   // (past the longest the check may take)
      const late = await view();
      check(dev, 'the abandoned check says and records nothing', !late.includes(unchecked) && !late.includes(notIt('h3')) && !(await misses()).length, late.slice(0, 200));
      for (let k = 0; k < 8; k++) { await next(); if (!(await page.$('#cnext'))) break; await answer(await current()); }
      const send = await view();
      check(dev, 'the step counts once, by the answer he gave after coming back', solved(8, 8).test(send), send.slice(0, 160));

      /* ---- no mistake of his on file: the day is as before ---- */
      await open(backup({ mistakes: false }));
      const plain = await walk('structure-carlsbad-d4');
      check(dev, 'without positions of his the day is the hand-written six', plain.length === 12 && plain.every((s, k) => s.t === (k % 2 ? 'find' : 'pick') && !s.before.includes(src('own_opp'))), `${plain.length}`);
      check(dev, 'no page errors', !errs.list.length, errs.list.slice(0, 2).join(' | '));

      /* ---- 1200 games at a quarter of the CPU speed ---- */
      if (dev === 'phone-en') {
        const data = backup();
        // 1200 games of the last 60 days with the structure and no mistake: the scan has to go through every one of them
        const spare = game(500, { ago: 48 * H, opp: 'own_opp_b' });
        data.games = [...data.games.slice(0, 1), ...data.games.slice(5), ...Array.from({ length: 1197 }, (_, i) => ({ ...spare, id: `98${String(i).padStart(6, '0')}`, opp: `own_opp_${i}`, end: spare.end - i * 60, url: '' }))];
        data.games[0] = { ...data.games[0], end: Math.round((DAY - 50 * 24 * H) / 1000) };   // the one with a mistake is the last one reached
        data.reviews = data.games.filter(g => !/^990000(11|12)$/.test(g.id)).map(g => ({ id: g.id, flags: {}, done: true, at: g.end * 1000 }));
        await close(); close = null;
        ({ page, close } = await launch({ phone, lang, baseURL: url, browser }));   // (no fixed clock here: it would stand in for the timer the long tasks are measured with)
        await page.setViewportSize({ width: 360, height: 740 });
        errs = errors(page);
        const shift = Math.round((Date.now() - DAY) / 1000);
        for (const g of data.games) g.end += shift;
        await openApp(page, 'today');
        await loadBackup(page, file('many', data));
        const total = await page.evaluate(() => __ct.S.games.length);
        check(dev, '1200 games are loaded', total >= 1200, `${total}`);
        await sleep(20000);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const watch = () => page.evaluate(() => { window.__long = []; new PerformanceObserver(l => window.__long.push(...l.getEntries().map(e => Math.round(e.duration)))).observe({ type: 'longtask' }); });
        const worst = () => page.evaluate(() => Math.max(0, ...window.__long));
        const timed = async (hash, ready) => {
          await go('games', 2500); await watch();
          const t0 = Date.now(); await page.evaluate(h => { location.hash = h; }, hash);
          await page.waitForFunction(ready, null, { timeout: 180000 });
          const ms = Date.now() - t0; await sleep(1500);
          return { ms, worst: await worst() };
        };
        // Today with the week's preference and without it (the same games, every structure finished)
        const withPref = await timed('today', () => !!document.querySelector('.t2 .t2main'));
        const keepMeta = await page.evaluate(() => { const s = __ct.S.meta.struct, c = s.carlsbad; s.carlsbad = { ...s.sicilian }; return c; });
        const without = await timed('today', () => !!document.querySelector('.t2 .t2main'));
        await page.evaluate(c => { __ct.S.meta.struct.carlsbad = c; }, keepMeta);
        await page.evaluate(() => { __ct.step = null; });
        const day4 = await timed('structure-carlsbad-d4', () => !!__ct.step && !!document.querySelector('#view #cnext'));
        // the same screen again, its positions already kept (no scan): what drawing the lesson itself costs
        await page.evaluate(() => { __ct.step = null; });
        const again = await timed('structure-carlsbad-d4', () => !!__ct.step && !!document.querySelector('#view #cnext'));
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        const found = await own(4);
        console.log(`ownstruct: ${data.games.length} games, CPU 4x slower: Today ${JSON.stringify(withPref)}, without the preference ${JSON.stringify(without)}, day 4 opens ${JSON.stringify(day4)}, again without the scan ${JSON.stringify(again)}, ${found.items.length} found`);
        check(dev, 'the scan reached the last game', found.items.length === 1, JSON.stringify(found));
        check(dev, 'the preference adds no long task to Today', withPref.worst <= Math.max(50, without.worst) + 30, `${withPref.worst} with, ${without.worst} without`);
        check(dev, 'the scan adds no long task to opening a practice day', day4.worst <= Math.max(50, again.worst) + 30, `${day4.worst} with the scan, ${again.worst} without`);
      }
    } catch (e) {
      check(dev, 'the run', false, e.message.split('\n')[0]);
      await shot(page, `own-${dev}-fail`).catch(() => {});
    }
    check(dev, 'no page errors at the end', !errs.list.length, errs.list.slice(0, 2).join(' | '));
    await close(); close = null;
  }
  rmSync(dir, { recursive: true, force: true });
  console.log(`ownstruct: ${checks} checks, ${fails.length} failed`);
  if (!given) await browser.close();
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve();
  const n = await ownstruct({ url: s.url });
  await s.close(); process.exit(n ? 1 : 0);
}
