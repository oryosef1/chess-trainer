// Move cards (docs/specs/2026-12-16-move-cards.md, acceptance tests 7-10): the review asks the due moves, a slip costs one card,
// learning stops at the daily budget, new moves come back after 30 minutes, and the new screens hold up on phone and computer in English and Hebrew.
// Needs CT_BACKUP (the private backup) for the review tests; skips them without it.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, barClick, twiceIds, watchMsg, msgsSaid } from './helpers.mjs';

const posOf = fen => fen.split(' ').slice(0, 3).join(' ');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ct = (page, fn, arg) => page.evaluate(fn, arg);
// an opening's page keeps its chapters closed: open them all before reading or sweeping their lines
const openChapters = page => page.evaluate(() => document.querySelectorAll('#view details.tgroup').forEach(d => { d.open = true; }));

// every due card now, per tree key
const dueNow = page => ct(page, () => { const o = {}; for (const T of __ct.activeTrees()) o[T.key] = __ct.treeDue(T); return o; });
// make all but the first `keep` due cards of a tree not due (keeps the walk through a screen short). minPly: only cards that deep in their lines
// (a run starts four half-moves before its first card: when that one is deeper than four, the run starts after move 1 and offers the replay)
const trimDue = (page, key, keep, minPly = 0) => ct(page, ({ key, keep, minPly }) => {
  const T = __ct.TREES[key], all = __ct.treeDue(T), reg = __ct.regOf(T), tomorrow = __ct.CD.addDays(__ct.nowCtx().today, 1);
  const ids = all.filter(id => reg.cards.get(id).pieces.every(p => p.ply >= minPly)).slice(0, keep);
  for (const id of all) if (!ids.includes(id)) __ct.S.cards[key][id].due = tomorrow;
  return ids;
}, { key, keep, minPly });

// what the screen is waiting for: an ask, the end screen, or nothing yet
async function state(page) {
  return page.evaluate(() => {
    const tb = window.__tb; if (!tb) return { kind: 'none' };
    const txt = document.querySelector('#view')?.innerText || '';
    if (document.querySelector('#hub, #sursee') && document.querySelector('.hero h2') && !document.querySelector('#hint, #show')) return { kind: 'end' };
    if (document.querySelector('#nx') && document.querySelector('#msg.ok')) return { kind: 'continue' };
    // asking: the quiet Hint is there; or a wrong answer, with the move still his to make
    if (document.querySelector('#hint, #retry, .bs[data-bs=wrong]') && tb.inputOn) return { kind: 'ask', fen: tb.fen(), redo: !!document.querySelector('.topbar.redo'), msg: document.querySelector('#msg')?.textContent || '' };
    if (tb.inputOn && document.querySelector('#msg')) return { kind: 'wait', fen: tb.fen(), msg: document.querySelector('#msg').textContent };
    return { kind: 'none' };
  });
}
async function until(page, kinds, ms = 20000) {
  const t0 = Date.now();
  for (;;) { const s = await state(page); if (kinds.includes(s.kind)) return s; if (Date.now() - t0 > ms) throw new Error(`waited for ${kinds} but the screen is ${JSON.stringify(s)}`); await sleep(120); }
}
const play = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
// the cards at a position: { tree, id, san, due }
const cardsAt = (page, pos) => ct(page, pos => { const out = []; for (const T of (__ct.allTrees || __ct.activeTrees)()) { const reg = __ct.regOf(T), { today, now } = __ct.nowCtx(); for (const id of reg.byPos.get(pos) || []) { const c = __ct.cardsOf(T)[id]; out.push({ tree: T.key, id, san: reg.cards.get(id).san, due: !!c && __ct.CD.isDue(c, today, now) }); } } return out; }, pos);
async function playSan(page, fen, san) { const m = new Chess(fen).move(san); await play(page, m.from, m.to); }
// a legal move that is none of your cards here
async function wrongSan(page, fen) { const cs = (await cardsAt(page, posOf(fen))).map(c => c.san); const all = new Chess(fen).moves().filter(m => !cs.includes(m) && !/[+#]/.test(m)); return all.find(m => hangs(fen, m)) || all[0]; }

// a move that is not the line's is looked at before it counts (the engine, at most about 1.5 s): wait for that
const judged = page => page.waitForFunction(() => !document.querySelector('.bs[data-bs="checking"]'), null, { timeout: 10000 });
// does the move put a piece where a pawn takes it?
const hangs = (fen, san) => { const c = new Chess(fen), m = c.move(san); return !m.captured && 'nbrq'.includes(m.piece) && c.moves({ verbose: true }).some(r => r.to === m.to && r.piece === 'p' && r.captured); };

// In the second look at missed moves, his one move before a missed one is his to play (no Hint there: it is not a card asked).
// Plays it if the screen waits for it -> true. In the first pass "Played for me" (these tests) asks no lead-in move.
async function playLead(page) {
  const lead = await page.evaluate(() => { const r = window.__ct.run; return r && r.lead() && window.__tb.inputOn ? { san: r.moves[r.k()], fen: window.__tb.fen(), redo: !!document.querySelector('.topbar.redo') } : null; });
  if (!lead) return false;
  if (!lead.redo) throw new Error('a lead-in move was asked in the first pass with "Played for me"');
  await playSan(page, lead.fen, lead.san); await sleep(450); return true;
}

// answer every ask until the end screen. opts.slipAt: index of the ask to slip on (wrong, hint, wrong, reveal, right).
async function answerAll(page, { slipAt = -1, onSlip = null, onAsk = null, tag = '' } = {}) {
  const asked = [], redo = []; let n = 0, slipped = null, asking = null, waited = 0, leads = 0;
  const count = () => page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || null);
  for (;;) {
    const s = await until(page, ['ask', 'continue', 'end', 'wait']);
    if (s.kind === 'end') break;
    // the count belongs to the card on screen: it moves on with the next question, not while this answer is up
    if (s.kind === 'ask') asking = await count();
    if (s.kind === 'continue' && asking) { const now = await count(); if (now !== asking) throw new Error(`the counter moved on while the answer was up: ${asking} -> ${now}`); asking = null; }
    if (s.kind === 'continue') { await page.click('#nx', { timeout: 5000 }).catch(async e => { await shot(page, 'cards-debug'); throw new Error('Continue did not click: ' + (await page.evaluate(() => document.querySelector('#view').innerText.slice(0, 300))).replace(/\n/g, ' / ')); }); continue; }
    if (s.kind === 'wait') {
      if (await playLead(page)) { leads++; waited = 0; continue; }
      if (++waited > 200) throw new Error('the screen waits and nothing is asked: ' + JSON.stringify(s));
      await sleep(150); continue;
    }
    waited = 0;
    const cs = (await cardsAt(page, posOf(s.fen))).filter(c => c.due);
    if (onAsk && n === 0 && !s.redo) await onAsk(s);
    if (n === slipAt && !s.redo) {
      const bad = await wrongSan(page, s.fen); await playSan(page, s.fen, bad); await sleep(500); await judged(page);
      const hint = await page.evaluate(() => !!document.querySelector('.mk-hint') && !!document.querySelector('#msg.bad'));
      if (!hint) throw new Error('no hint after the first wrong move');
      if (hangs(s.fen, bad) && !(await page.waitForSelector('#why > .lead', { timeout: 30000 }).catch(() => null))) throw new Error(`a move that hangs a piece (${bad}) is not told why`);
      if (onSlip) await onSlip('hint');
      await playSan(page, s.fen, bad); await sleep(600); await judged(page);
      await page.waitForSelector('.ar-good', { timeout: 10000 }).catch(() => {}); // (the engine looks at the move first)
      const shown = await page.evaluate(() => !!document.querySelector('.ar-good') && !!document.querySelector('#msg.bad') && !document.querySelector('.mk-hint'));
      if (!shown) throw new Error('the move was not shown after the second wrong move');
      if (hangs(s.fen, bad) && !(await page.waitForSelector('#why > .lead', { timeout: 30000 }).catch(() => null))) throw new Error(`the second miss (${bad}) is not told why`);
      if (hangs(s.fen, bad) && await page.evaluate(() => (document.querySelector('#say')?.textContent || '').trim() !== '')) throw new Error('the second miss shows two sentences');
      if (onSlip) await onSlip('shown');
      slipped = cs.map(c => c.id);
    }
    // play the due card's move; when two lines share the position, the other one is told to try the other move
    let ok = false;
    for (const c of cs.length ? cs : (await cardsAt(page, posOf(s.fen)))) {
      await playSan(page, s.fen, c.san); await sleep(450);
      if (await page.evaluate(() => !!document.querySelector('#msg.warn'))) continue;
      (s.redo ? redo : asked).push(c.id); ok = true; break;
    }
    if (!ok) throw new Error('no card move was accepted at ' + s.fen);
    n++;
    if (tag && n % 10 === 0) process.stdout.write('.');
  }
  return { asked, redo, slipped, leads };
}

/* ---- the game note on a card (docs/specs/2026-12-16-your-book.md, tests 6 and 8) ---- */
const san2pos = sans => { const c = new Chess(); for (const m of sans) c.move(m); return posOf(c.fen()); };
const NOTE_POS = { tk: san2pos(['e4', 'c6', 'Nc3', 'd5', 'Nf3', 'dxe4', 'Nxe4']), adv: san2pos(['e4', 'c6', 'd4', 'd5', 'e5']), trunk: san2pos(['e4', 'c6', 'd4']) };
const NOTE_BOOK = { tk: 'Nf6', adv: 'c5', trunk: 'd5' };
// three due cards with a note each: the Two Knights (Bf5: a quiz reason and a look-alike line), the Advance (...h6 cost him: play-through), the trunk (...e6: not your line)
async function injectNotes(page, keep = ['tk', 'adv', 'trunk']) {
  return ct(page, ({ POS, BOOK, keep }) => {
    const { S, CD, TREES, regOf, cardsOf, nowCtx } = __ct, reg = regOf(TREES.caro), { today, now } = nowCtx(), cards = cardsOf(TREES.caro);
    const tomorrow = CD.addDays(today, 1), yesterday = CD.addDays(today, -1);
    for (const T of __ct.activeTrees()) for (const c of Object.values(cardsOf(T))) { c.due = tomorrow; delete c.at; }
    const ids = {};
    for (const k of keep) {
      const id = CD.cardIdAt(reg, POS[k], BOOK[k]); ids[k] = id;
      cards[id] = { ...(cards[id] || CD.learningCard({ today, now, wait: false })), due: yesterday, learnedAt: now - 30 * 864e5, S: 3, D: 5, reps: 2 }; delete cards[id].at;
    }
    const END = 1797342469;
    S.meta.devs = {
      [ids.tk]: { gid: 'g-tk', ply: 7, played: 'Bf5', playedUci: 'c8f5', end: END, opp: 'Charlie_Barry', wb: 48, wa: 47, pv: [], n: 1, first: END, shown: 0, learned: false },
      [ids.adv]: { gid: 'g-adv', ply: 5, played: 'h6', playedUci: 'h7h6', end: END - 86400, opp: 'Dana_Fox', wb: 55, wa: 38, pv: ['g1f3', 'c8g4', 'f1e2'], n: 3, first: END - 5 * 86400, shown: 0, learned: true },
      [ids.trunk]: { gid: 'g-trunk', ply: 3, played: 'e6', playedUci: 'e7e6', end: END - 2 * 86400, opp: 'Eli_Stone', wb: 50, wa: 48, pv: [], n: 1, first: END - 2 * 86400, shown: 0, learned: true },
    };
    for (const k of Object.keys(S.meta.devs)) if (!Object.values(ids).includes(k)) delete S.meta.devs[k];
    return ids;
  }, { POS: NOTE_POS, BOOK: NOTE_BOOK, keep });
}
const whichCard = fen => Object.entries(NOTE_POS).find(([, p]) => p === posOf(fen))?.[0] || null;
// one review session: for each ask call fn(kind, state) (it plays); Continue is clicked for you. -> the list of kinds asked
async function sessionLoop(page, fn) {
  const asked = []; let waited = 0;
  for (;;) {
    const s = await until(page, ['ask', 'continue', 'end', 'wait']);
    if (s.kind === 'end') return asked;
    if (s.kind === 'wait') {
      if (await playLead(page)) { waited = 0; continue; }
      if (++waited > 200) throw new Error('the screen waits and nothing is asked: ' + JSON.stringify(s));
      await sleep(150); continue;
    }
    waited = 0;
    if (s.kind === 'continue') { await page.click('#nx'); continue; }
    const k = whichCard(s.fen); asked.push(k); await fn(k, s);
  }
}
// miss a card that has a note: two wrong moves, then the move is shown and the note waits under "Show me"
async function missNote(page, fen) {
  const bad = await wrongSan(page, fen); await playSan(page, fen, bad); await sleep(500); await judged(page); await playSan(page, fen, bad);
  await page.waitForSelector('#note', { state: 'attached', timeout: 8000 }); await sleep(300);
}
const text = (page, sel) => page.evaluate(sel => document.querySelector(sel)?.innerText || '', sel);

export async function book({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const failures = [], rows = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  if (!backup) { console.log('book: no CT_BACKUP, skipped'); return 0; }

  const bk = n => !process.env.CT_BOOK || process.env.CT_BOOK.split(',').includes(String(n));
  /* 6. a card with a note: the prompt, the right branch after a right and after a wrong answer, gone after 2 sessions */
  if (bk(6)) {
    const { page, close } = await launch({ phone: false, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
      const ids = await injectNotes(page);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1200);
      await page.click('#rev'); await until(page, ['ask']);
      const seen = {};
      const asked = await sessionLoop(page, async (k, s) => {
        check(!(await page.$('#note')), k + ': no note before the answer');
        if (s.redo) { await playSan(page, s.fen, NOTE_BOOK[k]); await sleep(500); check(!(await page.$('#note')), k + ': the note is not repeated when the missed card comes back in the same session'); return; }
        // a wrong answer first: hint, then the move is shown with the note, then right
        await missNote(page, s.fen);
        const prompt = await page.evaluate(() => document.querySelector('#note').textContent);
        if (k === 'tk') check(prompt.startsWith('In your game against Charlie_Barry on ') && prompt.includes('you played Bf5 here.') && !/in \d+ games/.test(prompt), 'the Two Knights prompt names the game: ' + prompt);
        if (k === 'adv') check(prompt.includes('Dana_Fox') && prompt.includes('you played h6 here, in 3 games.'), 'the Advance prompt counts the games: ' + prompt);
        await playSan(page, s.fen, NOTE_BOOK[k]);
        await until(page, ['continue'], 8000);
        check((await text(page, '#note')).includes('In your game against '), k + ': the answer says which game');
        if (k === 'tk') await shot(page, 'book-note-computer');
        const first = (await page.evaluate(() => document.querySelector('#notebox').innerText)).trim();
        check(/\.$/.test(first), k + ': before "Show me" the note ends as a whole sentence: ' + first.slice(-90));
        if (await page.$('#more')) await page.click('#more'); // "Show me": the rest of the note
        const box = await text(page, '#notebox'); seen[k] = box;
        check(!(await page.$('#hint')), k + ': no auto-advance, Continue is on screen: ' + !!(await page.$('#nx')));
        if (k === 'tk') {
          check(box.startsWith('Natural, because ...Bf5 is your move after 3.Nc3 dxe4 4.Nxe4.'), 'Two Knights: the quiz reason first: ' + box.slice(0, 120));
          check(/Bf5 is your move in\s+.+\./.test(box) && /Here his knight is on f3, not g1; his pawn is on d2, not d4\./.test(box.replace(/\s+/g, ' ')), 'Two Knights: the look-alike line: ' + box.replace(/\s+/g, ' ').slice(-220));
          await shot(page, 'book-lookalike-computer');
        }
        if (k === 'adv') {
          check(/h6 dropped your chances from 55% to 38%\./.test(box) && /His best answer: Nf3 Bg4 Be2/.test(box), 'Advance: the cost: ' + box.slice(0, 160));
          check(!!(await page.$('#ndemo .demo')), 'Advance: the play-through is there');
          const f0 = await page.evaluate(() => window.__tb.fen()); await page.click('#ndemo .dn'); await sleep(500);
          const f1 = await page.evaluate(() => window.__tb.fen()); check(f0 !== f1, 'Advance: the play-through moves the board');
          await shot(page, 'book-cost-computer');
        }
        if (k === 'trunk') check(/^e6 is not your line here\. Your line is d5\./.test(box.replace(/\s+/g, ' ')) && !box.includes('is your move in'), 'trunk: not your line, and no look-alike: ' + box.slice(0, 160));
        await page.click('#nx'); await sleep(500);
      });
      check(asked.length === 6 && ['tk', 'adv', 'trunk'].every(k => asked.includes(k)), 'the session asked the 3 cards, and again after the slips: ' + asked);
      const sh = await ct(page, ids => Object.values(__ct.S.meta.devs).map(n => n.shown), ids);
      check(sh.every(x => x === 1), 'each note counts as shown once: ' + sh);
      // session 2: right first time: nothing stops him and no note shows. Session 3: a miss shows it again (1 -> 2). Session 4: gone.
      for (const round of [2, 3, 4]) {
        await injectNotesDue(page, ids);
        await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(300); await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(900);
        await page.click('#rev'); await until(page, ['ask']);
        let withNote = 0, stops = 0;
        await sessionLoop(page, async (k, s) => {
          if (round > 2 && !s.redo) { const bad = await wrongSan(page, s.fen); await playSan(page, s.fen, bad); await sleep(500); await judged(page); await playSan(page, s.fen, bad); await sleep(1500); }
          if (await page.$('#note')) withNote++;
          await playSan(page, s.fen, NOTE_BOOK[k]);
          if (round === 2) for (let i = 0; i < 6; i++) { if (await page.$('#nx, #note, #notebox')) { stops++; break; } await sleep(50); }
          await sleep(400);
        });
        check(withNote === (round === 3 ? 3 : 0), `session ${round}: ${withNote} notes (want ${round === 3 ? 3 : 0})`);
        check(stops === 0, `session ${round}: a right answer goes on by itself (${stops} stops)`);
      }
      check(errs.list.length === 0, 'errors in the note review: ' + errs.list.join(' | '));
      rows.push({ test: '6 note review', asked: asked.join(',') });
    } catch (e) { failures.push('6: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')); }
    await close();
  }

  /* 8. phone and computer, English and Hebrew: no console errors, no horizontal scroll, no English left (names and dates excepted) */
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    if (!bk(8)) break;
    const where = `book ${phone ? 'phone' : 'computer'} ${lang}`, dev = phone ? 'phone' : 'computer';
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), ign = opponentNames();
    const sweep = async what => {
      if (phone) { const sc = await noHorizontalScroll(page); check(sc.ok, `${where} ${what}: horizontal scroll ${sc.scrollWidth}>${sc.clientWidth}`); }
      if (lang === 'he') { await page.waitForTimeout(600); const en = (await visibleEnglish(page, ign)).filter(x => !/^[\w-]+$/.test(x)); check(!en.length, `${where} ${what}: English left in Hebrew: ${JSON.stringify(en.slice(0, 6))}`); }
    };
    try {
      await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
      const ids = await injectNotes(page);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1500);
      await openChapters(page); await sweep('tree page (game rows)');
      await page.click('#rev'); await until(page, ['ask']);
      await sessionLoop(page, async (k, s) => {
        if (s.redo) { await playSan(page, s.fen, NOTE_BOOK[k]); await sleep(500); return; }
        await missNote(page, s.fen); if (await page.$('#more')) await page.click('#more');
        await sweep(k + ' missed');
        if (k === 'tk') await shot(page, `book-note-${dev}-${lang}`);
        await playSan(page, s.fen, NOTE_BOOK[k]); await until(page, ['continue'], 8000); await sleep(400);
        await sweep(k + ' box'); if (k === 'tk') await shot(page, `book-answer-${dev}-${lang}`);
        if (await page.$('#more')) { await page.click('#more'); await sweep(k + ' box open'); }
        if (lang === 'en' && k === 'tk') await shot(page, `book-lookalike-${dev}`);
        if (lang === 'en' && k === 'adv') await shot(page, `book-cost-${dev}`);
      });
      check(errs.list.length === 0, `${where}: errors ${errs.list.join(' | ')}`);
      rows.push({ test: '8 note screens', where });
    } catch (e) { failures.push(`${where}: ${e.message.split('\n')[0]}`); }
    await close();
  }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}
// make the three cards due again (a new session) without touching the notes
const injectNotesDue = (page, ids) => ct(page, ids => { const { cardsOf, TREES, CD, nowCtx } = __ct; const y = CD.addDays(nowCtx().today, -1); for (const id of Object.values(ids)) { const c = cardsOf(TREES.caro)[id]; c.due = y; delete c.at; } }, ids);

export async function cards({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const failures = [], rows = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const want = n => !process.env.CT_CARDS || process.env.CT_CARDS.split(',').includes(String(n));

  /* 7. the Openings review asks exactly the due cards; a slip costs one card */
  if (backup && want(7)) {
    const { page, close } = await launch({ phone: false, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1200);
      const due0 = await dueNow(page), caroDue = due0.caro, before = await ct(page, () => JSON.parse(JSON.stringify(__ct.S.cards.caro)));
      check(caroDue.length > 5, 'the Caro-Kann has due cards in the backup, got ' + caroDue.length);
      check(new RegExp(`${caroDue.length} moves? to review`).test(await page.innerText('#view')), 'the tree page says how many moves are due');
      await page.click('#rev'); await until(page, ['ask']);
      const total = await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent);
      check(total === `1 / ${caroDue.length}`, `the progress counter shows 1 / ${caroDue.length}, got ${total}`);
      let slipId = null;
      const r = await answerAll(page, {
        slipAt: 2,
        onSlip: async k => { if (k === 'shown') await shot(page, 'cards-slip-computer'); else await shot(page, 'cards-slip-hint-computer'); },
        onAsk: async () => shot(page, 'cards-run-ask-computer'),
      });
      slipId = r.slipped && r.slipped[0];
      check(JSON.stringify([...r.asked].sort()) === JSON.stringify([...caroDue].sort()), `the run asked exactly the ${caroDue.length} due cards (asked ${r.asked.length}, ${new Set(r.asked).size} different)`);
      check(r.redo.length === 1 && r.redo[0] === slipId, 'the slipped card was asked once more at the end: ' + JSON.stringify(r.redo));
      await page.waitForTimeout(400);
      const endTxt = await page.innerText('#view');
      check(new RegExp(`${caroDue.length - 1} of ${caroDue.length} right first time`).test(endTxt), 'the end screen says N-1 of N right first time: ' + endTxt.slice(0, 80));
      await shot(page, 'cards-end-computer');
      const after = await ct(page, () => JSON.parse(JSON.stringify(__ct.S.cards.caro))), tomorrow = await ct(page, () => __ct.CD.addDays(__ct.nowCtx().today, 1));
      check(after[slipId].due === tomorrow && after[slipId].lapses === (before[slipId].lapses || 0) + 1, 'the slipped card is due tomorrow with one more lapse');
      const others = caroDue.filter(id => id !== slipId);
      check(others.every(id => after[id].lapses === before[id].lapses && after[id].due >= tomorrow && after[id].reps === before[id].reps + 1), 'the others were graded right (no lapse, reps + 1)');
      check((await dueNow(page)).caro.length === 0, 'nothing in the Caro-Kann is due after the review');
      check(errs.list.length === 0, 'errors in the review run: ' + errs.list.join(' | '));
      rows.push({ test: '7 review run', cards: caroDue.length, asked: r.asked.length, redo: r.redo.length });
    } catch (e) { failures.push('7: ' + e.message); }
    await close();
  }

  /* 8. learning stops at the budget; the new moves come back after 30 minutes */
  if (want(8)) {
    const { page, close, ctx } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page);
    try {
      await page.clock.install({ time: new Date(2026, 11, 16, 10, 0, 0) });
      await openApp(page, 'caro', { caro: true }); await page.waitForTimeout(500);
      check((await page.innerText('#view')).includes('Learn the next line'), 'a fresh Caro-Kann tree offers to learn the next line');
      await page.click('#learn');
      // learn "The start": guided, from memory, the plan
      for (let i = 0; i < 80; i++) {
        if (await page.$('#nx')) break;
        if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue; }
        if (await page.$('#go2')) { await page.click('#go2'); await sleep(300); continue; }
        const s = await state(page);
        if (s.kind === 'wait' || s.kind === 'ask') /* from memory the quiet Hint is there too */ { const cs = await cardsAt(page, posOf(s.fen)); await playSan(page, s.fen, cs[0].san); await sleep(500); continue; }
        await sleep(300);
      }
      check(!!(await page.$('#nx')), 'the first piece was learned');
      const txt = await page.innerText('#view');
      check(/2 new moves\. Play them right tomorrow and the line counts\./.test(txt), 'the finish says the line counts after tomorrow: ' + txt.slice(0, 200));
      const made = await ct(page, () => ({ n: Object.keys(__ct.S.cards.caro || {}).length, daily: __ct.daily().newMoves, pending: Object.values(__ct.S.cards.caro).every(c => c.at > Date.now()) }));
      check(made.n === 2 && made.daily === 2 && made.pending, 'two cards were made, waiting for their second look: ' + JSON.stringify(made));
      await page.click('#nx'); await sleep(500);
      await page.click('.topbar .x'); await page.waitForTimeout(900); // (with a next line to learn the finish offers it and "Play it out": the close button goes back to the tree)
      const t1 = await page.innerText('#view');
      check(/2 new moves come back at 10:3\d/.test(t1) && t1.includes('Review now'), 'the tree page says 2 new moves come back at 10:3x: ' + t1.slice(0, 200));
      check(!/moves? to review/.test(t1), 'the waiting moves are not counted as due');
      // no limit by hand: far past the day's 15, and with moves due, the next line is still there and starts
      await page.evaluate(() => { location.hash = 'settings-training'; }); await page.waitForTimeout(500);
      await page.click('[data-nm="15"]');
      await page.evaluate(() => { __ct.daily().newMoves = 200; const t = __ct.nowCtx().today; window.__kept = JSON.stringify(__ct.S.cards.caro); for (const c of Object.values(__ct.S.cards.caro)) { c.due = t; delete c.at; } location.hash = 'openings'; }); await page.waitForTimeout(700);
      check(!!(await page.$('#opgo')) && /Learn the next line/.test(await page.$eval('#oplearn', b => b.textContent).catch(() => '')), 'Openings: the review first, and the next line beside it');
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(700);
      const t2 = await page.innerText('#view');
      check(!/limit|tomorrow|Review first/i.test(t2), 'the tree page says nothing about a limit: ' + t2.slice(0, 200));
      check(!!(await page.$('#rev')) && !!(await page.$('#learn')), 'the review is the main button and the next line can be learned');
      await openChapters(page);
      await page.locator('#view a[data-p]').filter({ has: page.locator('.tag', { hasText: /^(Learn|Next)$/ }) }).first().click();
      await page.waitForTimeout(400);
      check(!(await page.$('#view .lblock')) && !!(await page.$('.panel.bs')), 'an unlearned line starts, past the limit and with moves due');
      await shot(page, 'cards-limit-phone');
      // "Review now" starts the review of the waiting moves early (leave it before answering: nothing is graded)
      await page.click('.topbar .x'); await page.waitForTimeout(500);
      await page.evaluate(() => { __ct.daily().newMoves = 0; __ct.S.cards.caro = JSON.parse(window.__kept); location.hash = 'openings'; }); await page.waitForTimeout(400);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(600);
      // the check line refreshes itself every 20 s: it must not write over this one (they once had the same id)
      await page.evaluate(() => __ct.chkTick()); await page.waitForTimeout(200);
      check((await page.$eval('#pendrev', a => a.textContent).catch(() => '')) === 'Review now' && !(await twiceIds(page)).length, '"Review now" stays after the check line ticks, and no id is used twice: ' + (await page.innerText('#view')).slice(0, 200));
      await page.click('#pendrev'); await until(page, ['ask']);
      check(await page.evaluate(() => /^1 \/ 2$/.test(document.querySelector('.topbar .cnt').textContent)), 'Review now asks the 2 waiting moves');
      await page.click('.topbar .x'); await page.waitForTimeout(600);
      // 31 minutes later the new moves are due
      await page.clock.fastForward(31 * 60 * 1000);
      await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(300);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(700);
      const t3 = await page.innerText('#view');
      check(/2 moves to review/.test(t3), 'after 31 minutes the 2 new moves are due: ' + t3.slice(0, 160));
      // and "Review now" works before that: review them
      await page.click('#rev'); await until(page, ['ask']);
      const r = await answerAll(page);
      check(r.asked.length === 2, 'the two new moves were asked: ' + r.asked.length);
      const st = await ct(page, () => { const t = __ct.CD.addDays(__ct.nowCtx().today, 1); return Object.values(__ct.S.cards.caro).map(c => ({ ok: c.due === t && !c.at && c.reps === 1 })); });
      check(st.length === 2 && st.every(c => c.ok), 'after the second look both are due tomorrow');
      // remembered (docs/specs/2026-12-24-remembering-openings.md, test 8): a line just taught does not count; right the next day, it does
      const caroRow = async () => { await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(300); await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(700); return page.$eval('#oprows a[data-tree="caro"] .optext', e => e.innerText.replace(/[\u2066\u2069]/g, '')); };
      const before = await caroRow();
      check(/You remember 0 of \d+ lines, 1 more to prove\./.test(before), 'a line just taught does not count: ' + before);
      await page.clock.fastForward(24 * 3600 * 1000);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(700);
      await page.click('#rev'); await until(page, ['ask']); await answerAll(page);
      const after = await caroRow();
      check(/You remember 1 of \d+ lines(?!,)/.test(after), 'its moves right the next day: it counts: ' + after);
      check(errs.list.length === 0, 'errors in the learn flow: ' + errs.list.join(' | '));
      rows.push({ test: '8 budget and 30 minutes', ok: failures.length === 0 });
    } catch (e) { failures.push('8: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')); }
    await close();
  }

  /* 9 + 10. the new screens, phone and computer, English and Hebrew */
  if (backup && want(9)) {
    for (const phone of [true, false]) for (const lang of ['en', 'he']) {
      const where = `${phone ? 'phone' : 'computer'} ${lang}`, dev = phone ? 'phone' : 'computer';
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page), ign = opponentNames();
      const sweep = async (what, only = null) => {
        if (phone) { const sc = await noHorizontalScroll(page); check(sc.ok, `${where} ${what}: horizontal scroll ${sc.scrollWidth}>${sc.clientWidth}`); }
        if (lang === 'he') { await page.waitForTimeout(500); const en = (await visibleEnglish(page, ign)).filter(x => (!only || only.test(x)) && !/^[\w-]+$/.test(x) && !/Chess\.com:/.test(x)); check(!en.length, `${where} ${what}: English left in Hebrew: ${JSON.stringify(en.slice(0, 6))}`); }
      };
      try {
        await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
        const kept = await trimDue(page, 'caro', 3);
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1500);
        if (lang === 'en') await shot(page, `cards-tree-${dev}`);
        await openChapters(page); await sweep('tree');
        await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(800); await sweep('openings hub');
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(800);
        await page.click('#rev'); const s0 = await until(page, ['ask']);
        if (lang === 'en') await shot(page, `cards-run-ask-${dev}`);
        await sweep('ask');
        const r = await answerAll(page, {
          slipAt: 1,
          onSlip: async k => { await sweep('slip ' + k); if (lang === 'en' && k === 'shown') await shot(page, `cards-slip-${dev}`); },
        });
        check(r.asked.length === kept.length, `${where}: asked ${r.asked.length} of ${kept.length}`);
        await page.waitForTimeout(400);
        if (lang === 'en') await shot(page, `cards-end-${dev}`);
        await sweep('end');
        // the line page of a piece you have not learned: "Learn it"
        const pid = await ct(page, () => { const T = __ct.TREES.caro; return T.P.find(P => !__ct.pieceItem(P) && P.requires.every(q => __ct.pieceItem(T.P.find(x => x.id === q)))).id; });
        await page.evaluate(id => { location.hash = 'caroline-' + id; }, pid); await page.waitForTimeout(1200);
        check(await page.$('#rev').then(b => b && b.innerText()).then(t => /Learn it|למד/.test(t || '')), `${where}: the unlearned line page offers Learn it`);
        if (lang === 'en') await shot(page, `cards-line-${dev}`);
        await sweep('line page');
        const lid = await ct(page, () => __ct.TREES.caro.P.find(P => __ct.pieceItem(P)).id);
        await page.evaluate(id => { location.hash = 'caroline-' + id; }, lid); await page.waitForTimeout(1000); await sweep('learned line page');
        for (const r of ['settings', 'settings-training', 'settings-board', 'settings-look', 'settings-sound', 'settings-games', 'settings-language', 'settings-data', 'settings-engine']) { await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(800); await sweep(r); }
        await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1500); await sweep('today', /Openings|moves? (to|left)/);
        check(errs.list.length === 0, `${where}: errors ${errs.list.join(' | ')}`);
        rows.push({ test: '9/10 screens', where, asked: r.asked.length });
      } catch (e) { failures.push(`${where}: ${e.message.split('\n')[0]}`); }
      await close();
    }
  }
  /* 12. browse the played moves, replay from move 1, the speed setting, the bigger board on a big screen */
  if (backup && want(12)) {
    const piecesOf = f => f.split(' ')[0];
    const shownPieces = page => page.evaluate(() => window.__tb.cb.getPosition().split(' ')[0]);
    // the SANs the chips show (move numbers stripped)
    const chipSans = page => page.evaluate(() => [...document.querySelectorAll('#lm span.done')].map(sp => sp.textContent.replace(/^\d+\.+/, '')));
    const fenAfter = (sans, n) => { const c = new Chess(); for (let i = 0; i < n; i++) c.move(sans[i]); return piecesOf(c.fen()); };
    for (const phone of [true, false]) for (const lang of ['en', 'he']) {
      const where = `browse ${phone ? 'phone' : 'computer'} ${lang}`, dev = phone ? 'phone' : 'computer';
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page), ign = opponentNames();
      try {
        await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
        const kept = await trimDue(page, 'caro', 3, 5);
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1200);
        const before = await ct(page, () => JSON.parse(JSON.stringify(__ct.S.cards.caro)));
        await page.click('#rev');
        // the first card that starts after move 1
        let s = await until(page, ['ask']), skipped = 0;
        while (!(await page.$('#rp'))) { const cs = (await cardsAt(page, posOf(s.fen))).filter(c => c.due); await playSan(page, s.fen, cs[0].san); skipped++; s = await until(page, ['ask']); await sleep(200); if (skipped > 4) throw new Error('no card starts after move 1'); }
        const live = { fen: s.fen, msg: s.msg, sans: await chipSans(page) }, n = live.sans.length;
        check(n >= 2, `${where}: the card starts after move 1 (${n} moves shown)`);
        const low = await page.$$eval('#lm span.done', a => a.filter(x => { const r = x.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; return ![cy - 19.5, cy + 19.5].every(y => document.elementFromPoint(cx, y) === x); }).map(x => x.textContent));
        check(!low.length, `${where}: every chip that can be tapped answers over 40 px of height: ${low}`);
        check(await page.$eval('#lm', e => e.scrollHeight <= e.clientHeight), `${where}: the line strip does not scroll up and down`);
        const idsHere = (await cardsAt(page, posOf(s.fen))).filter(c => c.due).map(c => c.id);
        // tap an earlier chip: that position, read-only
        await page.click('#lm span[data-n="0"]'); await sleep(500);
        let v = await page.evaluate(() => ({ snap: !!window.__tb.snap, input: window.__tb.inputOn, msg: document.querySelector('#msg').textContent, view: document.querySelectorAll('#lm .view').length, last: document.querySelectorAll('#lm .last').length }));
        check(v.snap && !v.input && v.view === 1 && v.last === 1, `${where}: tapping chip 1 views it, input is off, the live chip stays marked: ${JSON.stringify(v)}`);
        check(/^Viewing .*Tap the last move or press → to go back\.$/.test(v.msg) || lang === 'he', `${where}: the message says what is shown: ${v.msg}`);
        check(await shownPieces(page) === fenAfter(live.sans, 1), `${where}: the board shows the position after move 1`);
        check(await page.evaluate(() => !!document.querySelector('.mk-last')), `${where}: the viewed move is highlighted`);
        if (lang === 'he') { await sleep(600); const en = (await visibleEnglish(page, ign)).filter(x => !/^[\w-]+$/.test(x)); check(!en.length, `${where}: English left while viewing: ${JSON.stringify(en)}`); }
        // a wrong tap on the board does nothing while viewing; a drop is refused
        check(await page.evaluate(() => !window.__tb.inputOn), `${where}: still no input`);
        if (!phone) { // the arrow keys: Right steps forward, and past the last played move it is live again
          for (let i = 1; i < n; i++) { await page.keyboard.press('ArrowRight'); await sleep(120); }
          await sleep(500);
        } else { await page.click(`#lm span[data-n="${n - 1}"]`); await sleep(500); }
        v = await page.evaluate(() => ({ snap: !!window.__tb.snap, input: window.__tb.inputOn, msg: document.querySelector('#msg').textContent, view: document.querySelectorAll('#lm .view').length, fen: window.__tb.fen() }));
        check(!v.snap && v.input && v.view === 0 && v.msg === live.msg && v.fen === live.fen, `${where}: back to live: input on, the message and position as before: ${JSON.stringify(v)} vs ${JSON.stringify(live)}`);
        check(await shownPieces(page) === piecesOf(live.fen), `${where}: the board shows the live position again`);
        if (!phone) { // Home / ArrowLeft / End
          await page.keyboard.press('Home'); await sleep(400);
          check(await page.evaluate(() => !!window.__tb.snap && !window.__tb.inputOn) && await shownPieces(page) === piecesOf(new Chess().fen()), `${where}: Home shows the start position`);
          await page.keyboard.press('End'); await sleep(400);
          check(await page.evaluate(() => !window.__tb.snap && window.__tb.inputOn), `${where}: End goes back to live`);
          await page.keyboard.press('ArrowLeft'); await sleep(400);
          check(await page.evaluate(() => !!window.__tb.snap), `${where}: Left from live views the move before`);
        } else await page.click('#lm span[data-n="0"]');
        await sleep(300);
        if (lang === 'en') await shot(page, `qol-browse-${dev}`);
        // tapping the buttons while viewing only brings the live position back; the card is not graded or skipped
        await page.click('#hint', { force: true }); await sleep(500);
        check(await page.evaluate(() => !window.__tb.snap && window.__tb.inputOn && !!document.querySelector('#hint') && !document.querySelector('.ar-good') && !document.querySelector('.mk-hint')), `${where}: Hint while viewing only returns to the live position`);
        // the replay from move 1: read-only, ends live
        await barClick(page, '#rp'); await sleep(200);
        check(await page.evaluate(() => !window.__tb.inputOn && !!window.__tb.snap && /Replaying from move 1|^[^A-Za-z]*$|[֐-׿]/.test(document.querySelector('#msg').textContent)), `${where}: the replay is read-only`);
        const t0 = Date.now(); await page.waitForFunction(() => !window.__tb.snap && window.__tb.inputOn, null, { timeout: 20000 });
        v = await page.evaluate(() => ({ fen: window.__tb.fen(), msg: document.querySelector('#msg').textContent }));
        check(v.fen === live.fen && v.msg === live.msg, `${where}: after the replay the live position and message are back`);
        // the move is still graded once, right
        const sans = idsHere.length ? (await cardsAt(page, posOf(s.fen))).filter(c => c.due) : [];
        await playSan(page, s.fen, sans[0].san); await sleep(500);
        const r = await answerAll(page);
        const after = await ct(page, () => JSON.parse(JSON.stringify(__ct.S.cards.caro)));
        check(r.asked.length + 1 + skipped === kept.length, `${where}: the run still asked every card once (${r.asked.length + 1 + skipped} of ${kept.length})`);
        check(idsHere.every(id => after[id].reps === before[id].reps + 1 && after[id].lapses === before[id].lapses), `${where}: the browsed card was graded once, right`);
        check(errs.list.length === 0, `${where}: errors ${errs.list.join(' | ')}`);
        rows.push({ test: '12 browse', where, moves: n });
      } catch (e) { failures.push(`${where}: ${e.message.split('\n')[0]}`); }
      await close();
    }
    /* the speed setting: default Normal, saved, and the replay waits that long */
    {
      const { page, close } = await launch({ phone: false, baseURL: url, browser });
      const errs = errors(page);
      try {
        await openApp(page, 'settings-training', { caro: true });
        const on = () => page.evaluate(() => [...document.querySelectorAll('[data-k="speed"]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.v));
        check(JSON.stringify(await on()) === '["n"]', 'the speed is Normal by default: ' + JSON.stringify(await on()));
        await page.click('[data-k="speed"][data-v="s"]');
        check(JSON.stringify(await on()) === '["s"]' && await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1')).speed) === 's', 'Slow is chosen and saved');
        await openApp(page, 'settings-training', { caro: true });
        check(JSON.stringify(await on()) === '["s"]', 'Slow is still chosen after a reload');
        const waits = {};
        for (const sp of ['f', 's']) {
          await openApp(page, 'today', { caro: true }); await loadBackup(page, backup); await trimDue(page, 'caro', 3, 5);
          await page.evaluate(() => { location.hash = 'settings-training'; }); await page.waitForTimeout(700); await page.click(`[data-k="speed"][data-v="${sp}"]`);
          await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1000); await page.click('#rev');
          let s = await until(page, ['ask']), g = 0;
          while (!(await page.$('#rp')) && g++ < 5) { const cs = (await cardsAt(page, posOf(s.fen))).filter(c => c.due); await playSan(page, s.fen, cs[0].san); s = await until(page, ['ask']); await sleep(200); }
          const t0 = Date.now(); await barClick(page, '#rp');
          await page.waitForSelector('#lm .view', { timeout: 10000 }); waits[sp] = Date.now() - t0;
          await page.click('#lm span.last'); await sleep(300);
        }
        check(waits.s > 1100 && waits.s > waits.f + 400, 'the replay waits longer on Slow than on Fast: ' + JSON.stringify(waits));
        check(errs.list.length === 0, 'errors in the speed test: ' + errs.list.join(' | '));
        rows.push({ test: '12 speed', fast: waits.f, slow: waits.s });
      } catch (e) { failures.push('12 speed: ' + e.message.split('\n')[0]); }
      await close();
    }
    /* the board on big screens (Auto size): fills the height, text column kept, never scrolls sideways */
    for (const [w, h] of [[1280, 800], [1920, 1080], [3440, 1440], [1024, 768], [390, 844]]) {
      const phone = w === 390;
      const { page, ctx, close } = await launch({ phone, baseURL: url, browser });
      const errs = errors(page);
      try {
        await page.setViewportSize({ width: w, height: h });
        await openApp(page, 'today', { caro: true }); await loadBackup(page, backup); await trimDue(page, 'caro', 3);
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1000); await page.click('#rev'); await until(page, ['ask']);
        for (let i = 0; i < 2; i++) {
          await page.waitForTimeout(500);
          const m = await page.evaluate(() => { const r = q => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width }; }; const d = document.documentElement; return { board: r('#b'), act: r('#act'), msg: r('#msg'), sw: d.scrollWidth, cw: d.clientWidth, vh: innerHeight }; });
          const sc = await noHorizontalScroll(page);
          check(sc.ok, `${w}x${h}: horizontal scroll ${sc.scrollWidth}>${sc.clientWidth}`);
          if (w >= 1000) {
            check(m.board.w > 560 || h < 720, `${w}x${h}: the board is bigger than 560 (${Math.round(m.board.w)})`);
            check(m.board.b <= m.vh, `${w}x${h}: the board fits the height (${Math.round(m.board.b)} of ${m.vh})`);
            check(m.board.l >= 0 && m.msg && m.msg.r <= m.cw && m.msg.l >= m.board.r - 1, `${w}x${h}: the text column is right of the board and inside the screen: ${JSON.stringify(m.msg)}`);
            check(m.msg.w >= 340, `${w}x${h}: the text column keeps at least 340px (${Math.round(m.msg.w)})`);
            if (m.act && m.act.w > 0) check(m.act.l >= m.board.r - 1 && m.act.r <= m.cw, `${w}x${h}: the button bar sits under the text column: ${JSON.stringify(m.act)}`);
          } else if (w === 390) check(m.board.w <= 390, `${w}: the phone board fits`);
          if (i === 0) { // a card with buttons showing
            if (w === 3440) await shot(page, 'qol-wide');
            if (w === 1280 || w === 1920) await shot(page, `qol-wide-${w}`);
            await page.click('#hint'); await page.click('#hint'); await sleep(500); // (the second tap shows the move)
          }
        }
        check(errs.list.length === 0, `${w}x${h}: errors ${errs.list.join(' | ')}`);
        rows.push({ test: '12 size', screen: `${w}x${h}` });
      } catch (e) { failures.push(`size ${w}x${h}: ${e.message.split('\n')[0]}`); }
      await close();
    }
  }
  /* 13. browsing in the hard places: a card with a game note, learning a line (piece()), leaving the screen mid-view and mid-replay, a tap during his auto-move */
  if (backup && want(13)) {
    const piecesNow = page => page.evaluate(() => window.__tb.cb.getPosition().split(' ')[0]);
    const liveNow = page => page.evaluate(() => window.__tb.fen().split(' ')[0]);
    const lastMarks = page => page.evaluate(() => document.querySelectorAll('.mk-last').length);
    for (const phone of [true, false]) {
      const where = `browse-hard ${phone ? 'phone' : 'computer'}`;
      const { page, close } = await launch({ phone, baseURL: url, browser });
      const errs = errors(page);
      try {
        await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
        /* a. a card with a note: a chip tap and Continue still work */
        await injectNotes(page, ['adv']);
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1200);
        await page.click('#rev'); let s = await until(page, ['ask']);
        await missNote(page, s.fen);
        await page.click('#lm span[data-n="0"]'); await sleep(500);
        check(await page.evaluate(() => !!window.__tb.snap && !window.__tb.inputOn) && await page.$('#note') !== null, `${where}: viewing a missed note card (the note stays, input off)`);
        await page.click('#lm span.last'); await sleep(500);
        check(await page.evaluate(() => !window.__tb.snap && window.__tb.inputOn) && await piecesNow(page) === await liveNow(page), `${where}: back to live on a note card`);
        await playSan(page, s.fen, NOTE_BOOK.adv); await until(page, ['continue'], 8000);
        await page.click('#lm span[data-n="0"]'); await sleep(500);
        check(await page.evaluate(() => !!window.__tb.snap) && !!(await page.$('#nx')), `${where}: viewing while the note box is up`);
        await page.click('#nx'); await sleep(500); // the first tap only returns to live
        check(await page.evaluate(() => !window.__tb.snap) && !!(await page.$('#nx')) && await piecesNow(page) === await liveNow(page), `${where}: Continue while viewing only returns to live`);
        await page.click('#nx'); await sleep(700);
        await sessionLoop(page, async (k, st) => { await playSan(page, st.fen, NOTE_BOOK[k] || (await cardsAt(page, posOf(st.fen))).find(c => c.due).san); await sleep(500); });
        /* b. a tap during his auto-move (before it, and mid-animation): the board ends right and the ask works */
        await ct(page, () => { const T = __ct.TREES.caro, y = __ct.CD.addDays(__ct.nowCtx().today, -1); for (const c of Object.values(__ct.cardsOf(T))) { c.due = y; delete c.at; } });
        await trimDue(page, 'caro', 4);
        await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(300);
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1000);
        await page.click('#rev'); s = await until(page, ['ask']);
        for (const delay of [400, 1100]) {
          if (s.kind !== 'ask') break;
          const cs = (await cardsAt(page, posOf(s.fen))).filter(c => c.due); if (!cs.length) break;
          await playSan(page, s.fen, cs[0].san); await sleep(delay);
          if (await page.$('#lm span.done')) {
            await page.click('#lm span[data-n="0"]').catch(() => {}); await sleep(700);
            await page.click('#lm span.last').catch(() => {}); await sleep(500);
          }
          let nx = await until(page, ['ask', 'continue', 'end'], 20000);
          if (nx.kind === 'continue') { await page.click('#nx'); await sleep(300); nx = await until(page, ['ask', 'end']); }
          s = nx; if (s.kind === 'end') break;
          await sleep(500);
          check(await piecesNow(page) === await liveNow(page), `${where}: after a tap during his move (${delay} ms) the board shows the live position`);
          check(await lastMarks(page) === 2, `${where}: exactly the last move is marked after a tap during his move (${await lastMarks(page)})`);
        }
        /* c. leave the screen mid-view and mid-replay: no page errors */
        if (s.kind === 'ask') {
          if (await page.$('#lm span.done')) { await page.click('#lm span[data-n="0"]'); await sleep(400); }
          await page.evaluate(() => { location.hash = 'openings'; }); await sleep(1500);
          check(!!(await page.$('#view')), `${where}: left the card screen while viewing`);
        }
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(900);
        await page.click('#rev'); s = await until(page, ['ask']);
        let g = 0; while (!(await page.$('#rp')) && g++ < 4) { const cs = (await cardsAt(page, posOf(s.fen))).filter(c => c.due); if (!cs.length) break; await playSan(page, s.fen, cs[0].san); s = await until(page, ['ask']); await sleep(300); }
        if (await page.$('#rp')) { await barClick(page, '#rp'); await sleep(500); await page.evaluate(() => { location.hash = 'openings'; }); await sleep(2500); }
        /* d. piece(): learning a later line: chips, view, then the from-memory round with the replay button */
        await ct(page, () => { const t = __ct.CD.addDays(__ct.nowCtx().today, 1); for (const T of __ct.activeTrees()) for (const c of Object.values(__ct.cardsOf(T))) { c.due = t; delete c.at; } }); // nothing due: the line page offers Learn it
        const pid = await ct(page, () => { const T = __ct.TREES.caro; const P = T.P.find(P => P.from >= 5 && !__ct.pieceItem(P) && P.requires.every(q => __ct.pieceItem(T.P.find(x => x.id === q)))); return P && P.id; });
        if (!pid) { failures.push(`${where}: no later unlearned caro line to learn`); } else {
          const moves = await ct(page, pid => __ct.TREES.caro.P.find(P => P.id === pid).moves.split(' '), pid);
          await page.evaluate(id => { location.hash = 'caroline-' + id; }, pid); await page.waitForTimeout(1000);
          await page.click('#rev'); await sleep(800);
          let viewed = false, replayed = false;
          for (let i = 0; i < 260 && !replayed; i++) {
            if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue; }
            if (await page.$('#go2')) { await page.click('#go2'); await sleep(300); continue; }
            const st = await page.evaluate(() => ({ on: !!window.__tb && window.__tb.inputOn, turn: window.__tb ? window.__tb.fen().split(' ')[1] : '', msg: document.querySelector('#msg')?.textContent || '', k: document.querySelectorAll('#lm span.done').length, phase: document.querySelector('#phase')?.textContent || '', rp: !!document.querySelector('#rp') && !document.querySelector('#rp').hidden }));
            if (st.rp && /memory|Step 2/.test(st.phase)) {
              const fenA = await liveNow(page);
              await barClick(page, '#rp'); await sleep(300);
              check(await page.evaluate(() => !!window.__tb.snap && !window.__tb.inputOn), `${where}: the replay in a line is read-only`);
              await page.waitForFunction(() => !window.__tb.snap && window.__tb.inputOn, null, { timeout: 25000 });
              await sleep(2500); // the line goes on by itself after the replay
              check(await piecesNow(page) === await liveNow(page) && await page.evaluate(() => document.querySelectorAll('.mk-last').length === 2 || !!document.querySelector('#qopts')), `${where}: the line's replay ends on the live position`);
              replayed = true; break;
            }
            if (st.on && st.turn === 'b' && st.k >= 2 && !viewed) {
              viewed = true; const fenA = await liveNow(page);
              await page.click('#lm span[data-n="0"]'); await sleep(500);
              { const d0 = await page.evaluate(() => ({ snap: !!window.__tb.snap, on: window.__tb.inputOn, msg: document.querySelector('#msg').textContent.slice(0, 70), k: document.querySelectorAll('#lm span.done').length })); check(d0.snap && !d0.on && /^Viewing /.test(d0.msg), `${where}: a line's chip shows its position, input off ${JSON.stringify(d0)} st=${JSON.stringify(st)}`); }
              await page.click('#lm span.last'); await sleep(500);
              { const dbg = await page.evaluate(() => ({ snap: !!window.__tb.snap, on: window.__tb.inputOn, want: window.__tb.want, msg: document.querySelector('#msg').textContent.slice(0, 60), shown: window.__tb.cb.getPosition(), live: window.__tb.fen(), quiz: !!document.querySelector('#qopts') })); check(!dbg.snap && (dbg.on || dbg.quiz) && dbg.shown === dbg.live.split(' ')[0], `${where}: a line's chip tap returns to live ${JSON.stringify(dbg)}`); }
              continue;
            }
            if (st.on && st.turn === 'b') { // only once the screen has said what he played (not while his move or the question is still coming)
              const f = await page.evaluate(() => window.__tb.fen()), ply = (+f.split(' ')[5] - 1) * 2 + 1;
              if (moves[ply] && st.msg.includes(moves[ply - 1])) { await playSan(page, f, moves[ply]); await sleep(450); } else await sleep(250);
              continue;
            }
            await sleep(300);
          }
          check(viewed && replayed, `${where}: a line: viewed ${viewed}, replayed ${replayed} ${replayed ? '' : await page.evaluate(() => JSON.stringify({ t: document.querySelector('#view').innerText.slice(0, 160), ids: [...document.querySelectorAll('#view [id]')].map(e => e.id).join(','), rpHidden: document.querySelector('#rp') && document.querySelector('#rp').hidden, fen: window.__tb && window.__tb.fen(), br: window.__br && window.__br.dbg() }))}`);
          if (await page.$('#lm span.done')) { await page.click('#lm span[data-n="0"]').catch(() => {}); await sleep(300); }
          await page.evaluate(() => { location.hash = 'openings'; }); await sleep(2000); // leave mid-view
        }
        check(errs.list.length === 0, `${where}: errors ${errs.list.join(' | ')}`);
        rows.push({ test: '13 browse hard', where });
      } catch (e) { failures.push(`${where}: ${e.message.split('\n')[0]} @ ${(e.stack || '').split('\n')[1] || ''}`); }
      await close();
    }
  }
  /* 11. The second profile: its trees are swapped in, the Dragon and the Grünfeld are off, and cards are made for its trees only */
  if (backup && want(11)) {
    const { writeFileSync, readFileSync, mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'ct-bini-')), file = join(dir, 'bini-backup.json');
    const data = JSON.parse(readFileSync(backup, 'utf8')); data.meta.ccUser = 'bi-p'; writeFileSync(file, JSON.stringify(data));
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, file);
      const info = await ct(page, () => ({ active: __ct.activeTrees().map(T => T.key), off: [__ct.TREES.dragon.off, __ct.TREES.gr.off], caroOff: __ct.TREES.caro.off, cardTrees: Object.keys(__ct.S.cards), bad: Object.entries(__ct.S.cards).flatMap(([k, m]) => Object.keys(m).filter(id => !__ct.regOf(__ct.TREES[k]).cards.has(id))).length, n: Object.values(__ct.S.cards).reduce((a, m) => a + Object.keys(m).length, 0) }));
      check(JSON.stringify(info.active) === '["white","dragon","d"]' && info.off[1] && info.caroOff, "the second profile has three trees, the Dragon in place of its Scandinavian: " + JSON.stringify(info));
      check(!info.cardTrees.includes('gr') && info.bad === 0, 'no cards for the trees that are off, none outside his registry: ' + JSON.stringify(info));
      for (const r of ['today', 'openings', 'white', 'dtree', 'dragon', 'spar', 'settings', 'settings-training', 'settings-board', 'settings-look', 'settings-sound', 'settings-games', 'settings-language', 'settings-data', 'settings-engine']) { await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(900); }
      for (const r of ['caro', 'caroline-trunk', 'grtree']) { await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(900); check(await page.evaluate(() => location.hash) === '#openings', `#${r} goes to the Openings page for the second profile`); }
      const bt = await page.innerText('#view'); check(/Accelerated Dragon/.test(bt) && /Your answer to 1\.e4/.test(bt) && !/Scandinavian|Caro-Kann/.test(bt), "the second profile's Openings page shows the Dragon and no Scandinavian tree: " + bt.slice(0, 200));
      check(await page.evaluate(() => __ct.activeTrees().filter(T => T.slot === 'e4').every(T => !T.P.some(P => P.moves.startsWith('e4 d5')))), "no active Black tree of the second profile has 1.e4 d5, so the price line shows");
      const sc = await noHorizontalScroll(page); check(sc.ok, 'no horizontal scroll for the second profile');
      check(errs.list.length === 0, "errors on the second profile: " + errs.list.join(' | '));
      rows.push({ test: '11 second profile', cards: info.n });
    } catch (e) { failures.push('11: ' + e.message.split('\n')[0]); }
    await close();
  }
  /* 14. The owner profile: the Accelerated Dragon is its answer to 1.e4 and the Caro-Kann is off (kept, not deleted); ?dev&caro brings it back */
  if (backup && want(14)) {
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      const info = await ct(page, () => ({ active: __ct.activeTrees().map(T => T.key), caroCards: Object.keys(__ct.S.cards.caro || {}).length, k: Object.keys(__ct.S.deck).filter(k => /^k-/.test(k)).length }));
      check(JSON.stringify(info.active) === '["white","najdorf","dragon","gr"]', "the owner's trees are White, the Open Sicilian, the Dragon and the Grünfeld: " + JSON.stringify(info));
      check(info.k > 0, "his Caro progress (the k- markers) is kept: " + JSON.stringify(info));
      await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(900);
      const t = await page.innerText('#view');
      check(/Accelerated Dragon/.test(t) && /Your answer to 1\.e4/.test(t) && !/Caro-Kann/.test(t), 'the Openings page shows the Dragon as his answer to 1.e4 and no Caro-Kann: ' + t.slice(0, 200));
      for (const r of ['caro', 'caroline-trunk']) { await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(900); check(await page.evaluate(() => location.hash) === '#openings', `#${r} goes to the Openings page`); }
      check(errs.list.length === 0, 'errors on the Openings page: ' + errs.list.join(' | '));
      rows.push({ test: '14 owner without the Caro', cards: info.caroCards });
    } catch (e) { failures.push('14: ' + e.message.split('\n')[0]); }
    await close();
  }
  /* 15. The 2...g6 Dragon (2026-12-18): the second profile, from its own seed games, shows the Accelerated Dragon through its move order 2...g6 4...Bg7
     (no backup needed: a backup with only its username loads data/games-seed-bi-p.json) */
  if (want(15)) {
    const { writeFileSync, mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
    const file = join(mkdtempSync(join(tmpdir(), 'ct-bini-g6-')), 'bini-only.json');
    writeFileSync(file, JSON.stringify({ exported: Date.now(), meta: { ccUser: 'bi-p' }, reviews: {}, deck: {}, games: [] }));
    for (const lang of ['en', 'he']) {
      const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
      const errs = errors(page);
      try {
        await openApp(page, 'today'); await loadBackup(page, file);
        // its own games: the app keeps the seed it loaded first (the owner's, in dev memory mode), so its seed file is read here and matched against its tree
        const info = await ct(page, async () => {
          const seed = (await (await fetch('data/games-seed-bi-p.json')).json()).filter(g => parseInt(g.tc, 10) >= 600 && g.end <= 1797170984); // the rapid games to Dec 13, the ones the tree was built from (blitz games leave the book sooner)
          const T = __ct.TREES.dragon, mine = seed.filter(g => g.color === 'b' && g.san.slice(0, 4).join(' ') === 'e4 c5 Nf3 g6');
          return { user: __ct.S.meta.ccUser, seed: seed.length, start: T.P.slice(0, 3).map(P => P.moves), nc6: T.P.filter(P => P.moves.startsWith('e4 c5 Nf3 Nc6')).map(P => P.id),
            ids: T.P.map(P => P.id), order: T.order.slice(0, 4), next: (__ct.treeNext(T) || {}).id, games: mine.length, inBook: mine.map(g => (__ct.caroMatch(g) || { L: 0 }).L),
            bg7: mine.filter(g => g.san.slice(4, 8).join(' ') === 'd4 cxd4 Nxd4 Bg7').map(g => (__ct.caroMatch(g) || { L: 0 }).L) };
        });
        check(info.user === 'bi-p' && info.seed > 100, `${lang}: the second profile with its seed games: ` + JSON.stringify({ user: info.user, seed: info.seed }));
        check(JSON.stringify(info.start) === JSON.stringify(['e4 c5', 'e4 c5 Nf3 g6', 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7']) && !info.nc6.length, `${lang}: his Dragon starts 2...g6 3.d4 cxd4 4.Nxd4 Bg7 and has no 2...Nc6 line: ` + JSON.stringify(info.start) + ' ' + info.nc6.join());
        check(['adg-qxd4', 'adg-c4', 'adg-c3', 'adg-nc3', 'adg-bc4', 'adg-5be3', 'adg-5nb3', 'ad-nc3', 'ad-maroczy'].every(id => info.ids.includes(id)) && info.order.join() === 'ad-start,adg-nf3,adg-trunk,adg-qxd4', `${lang}: his tries and the shared lines are in his tree: ` + info.order.join());
        check(info.next === 'ad-start' || info.next === 'adg-nf3', `${lang}: the next line to learn is his start: ` + info.next);
        // its own games with 2...g6 now stay in the book past move 3 (with the owner's tree they left it at 2...g6), its 4...Bg7 games to move 7
        check(info.games >= 6 && info.inBook.every(L => L >= 5) && info.bg7.length >= 3 && info.bg7.every(L => L >= 12), `${lang}: his 2...g6 games stay in his tree: ` + JSON.stringify(info.inBook) + ' 4...Bg7: ' + JSON.stringify(info.bg7));
        await page.evaluate(() => { location.hash = 'dragon'; }); await page.waitForTimeout(1200);
        await openChapters(page);
        const t = await page.innerText('#view');
        if (lang === 'en') {
          check(/Developing: 2\.Nf3 g6/.test(t) && /4\.Nxd4 Bg7/.test(t) && /Main line: 5\.Nc3 Nc6 6\.Be3 Nf6/.test(t) && /Against 4\.Qxd4/.test(t) && /Other third moves: 3\.c3, 3\.Nc3, 3\.Bc4, 3\.c4/.test(t) && !/Rossolimo|2\.Nf3 Nc6/.test(t), 'his Dragon screen shows his start and his tries, no 2...Nc6 line: ' + t.slice(0, 300).replace(/\n/g, ' / '));
          await shot(page, 'bini-dragon-tree');
        } else {
          await page.waitForTimeout(600);
          const en = (await visibleEnglish(page)).filter(x => !/^[\w-]+$/.test(x)); check(!en.length, `he: English left on his Dragon screen: ${JSON.stringify(en.slice(0, 6))}`);
        }
        // a shared line through his order, and one of his own lines
        for (const [id, starts] of [['ad-nc3', '1.e4 c5 2.Nf3 g6 3.d4 cxd4 4.Nxd4 Bg7 5.Nc3 Nc6 6.Be3 Nf6'], ['adg-qxd4', '1.e4 c5 2.Nf3 g6 3.d4 cxd4 4.Qxd4 Nf6']]) {
          await page.evaluate(h => { location.hash = h; }, 'dragonline-' + id); await page.waitForTimeout(1200);
          const lm = await page.evaluate(() => document.querySelector('.linemoves')?.textContent || '');
          check(lm.startsWith(starts), `${lang}: the ${id} line page plays his order: ${lm.slice(0, 80)}`);
          if (lang === 'he') { await page.waitForTimeout(500); const en = (await visibleEnglish(page)).filter(x => !/^[\w-]+$/.test(x)); check(!en.length, `he: English left on the ${id} line page: ${JSON.stringify(en.slice(0, 6))}`); }
          else if (id === 'adg-qxd4') await shot(page, 'bini-dragon-qxd4');
        }
        const sc = await noHorizontalScroll(page); check(sc.ok, `${lang}: no horizontal scroll on the 2...g6 Dragon`);
        check(errs.list.length === 0, `${lang}: errors on the 2...g6 Dragon: ` + errs.list.join(' | '));
        rows.push({ test: '15 2...g6 ' + lang, cards: info.ids.length });
      } catch (e) { failures.push(`15 ${lang}: ` + e.message.split('\n')[0]); }
      await close();
    }
  }
  /* 16 was the Najdorf prep; since 2026-12-22 that tree is the Open Sicilian, part of his White: e2e/opensic.mjs */

  /* 17. from memory, another line's move is good but not this line's: said without giving the move away, and only the hint is a miss */
  if (want(17)) for (const lang of ['en', 'he']) {
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page), where = `17 ${lang}`;
    try {
      await openApp(page, 'caroline-tk-dxe4', { caro: true }); await page.waitForTimeout(800); await page.click('#rev');
      const at = () => page.evaluate(() => { const l = window.__ct.line; return l && { k: l.k(), round: l.round(), moves: l.moves, errors: l.errors(), weak: l.weak(), on: !!window.__tb && window.__tb.inputOn, fen: window.__tb && window.__tb.fen() }; });
      const msg = () => page.innerText('#msg');
      // the sentence, and nothing after the other line's name that names the move asked for
      const unsaid = lang === 'en' ? /That is your move in .+ too\. Play this line's move\./s : /זה המסע שלך גם ב.+עכשיו תשחק את המסע של הווריאנט הזה\./s;
      const other = async (fen, label) => {
        await playSan(page, fen, 'Bg4'); await sleep(900);
        const t = await msg();
        check(unsaid.test(t), `${where} ${label}: ${t}`);
        return at();
      };
      let done = false;
      await watchMsg(page); // (how the run from memory went is said under its last move)
      for (let i = 0; i < 200; i++) {
        if (await page.$('#nx')) break;
        if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue; }
        const a = await at();
        if (!a || !a.on || a.k >= a.moves.length) { await sleep(150); continue; }
        if (a.round === 'memory' && a.k === 5 && !done) {
          done = true;
          const b = await other(a.fen, 'the memory round');
          check(b.k === 5 && b.errors === 0 && !b.weak.length && !!(await page.$('#hint')), `${where}: no miss for another line's move, and the hint is there: ${JSON.stringify([b.k, b.errors, b.weak])}`);
          await shot(page, `cards-other-line-${lang}`);
          if (lang === 'he') { // the hint is the miss, and the move stays unsaid until the second tap shows it
            await page.click('#hint'); await sleep(300);
            const c = await other(a.fen, 'after the hint');
            check(c.errors === 1 && c.weak.length === 1, `${where}: the hint is the miss: ${JSON.stringify([c.errors, c.weak])}`);
          }
          continue;
        }
        await playSan(page, a.fen, a.moves[a.k]); await sleep(300);
      }
      check(done, `${where}: the other line's move was tried in the memory round`);
      if (lang === 'en') {
        const ending = await msgsSaid(page, /Clean from memory!|You got it/);
        check(ending.some(m => m[0].includes('Clean from memory!')) && !ending.some(m => m[1]), `${where}: nothing was missed, and no praise under a question: ${JSON.stringify(ending)}`);
        // the same move in a review
        const lapses = () => ct(page, () => Object.values(__ct.S.cards.caro).reduce((n, c) => n + (c.lapses || 0), 0));
        await ct(page, () => { const t = __ct.nowCtx().today; for (const c of Object.values(__ct.S.cards.caro)) { c.due = t; delete c.at; } });
        const before = await lapses(), g = new Chess(); for (const m of 'e4 c6 Nc3 d5 Nf3'.split(' ')) g.move(m);
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(900); await page.click('#rev');
        let tried = false;
        for (let i = 0; i < 60; i++) {
          const s = await state(page);
          if (s.kind === 'end') break;
          if (s.kind === 'continue') { await page.click('#nx'); await sleep(300); continue; }
          if (s.kind !== 'ask' && s.kind !== 'wait') { await sleep(150); continue; }
          if (!tried && posOf(s.fen) === posOf(g.fen())) { tried = true; await other(s.fen, 'the review'); check(!!(await page.$('#hint')), `${where}: the review keeps its hint`); await playSan(page, s.fen, 'dxe4'); await sleep(500); continue; }
          const cs = await cardsAt(page, posOf(s.fen)); await playSan(page, s.fen, (cs.find(c => c.due) || cs[0]).san); await sleep(500);
        }
        check(tried, `${where}: the other line's move was tried in the review`);
        check(await lapses() === before, `${where}: the review counted no miss: ${before} -> ${await lapses()}`);
      }
      check(errs.list.length === 0, `${where}: errors ${errs.list.join(' | ')}`);
      rows.push({ test: where });
    } catch (e) { failures.push(`${where}: ${e.message.split('\n')[0]}`); }
    await close();
  }
  /* 18. a joined lesson says which lines it teaches, and the shorter line's own question and plan are under "Show me" at its end */
  if (want(18)) for (const lang of ['en', 'he']) {
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page), where = `18 ${lang}`;
    try {
      await openApp(page, 'openings', { caro: true }); await page.waitForTimeout(600);
      await page.evaluate(() => { location.hash = 'dragonline-ad-start'; }); await page.waitForTimeout(900); await page.click('#rev'); await page.waitForTimeout(900);
      const at = () => page.evaluate(() => { const l = window.__ct.line; return l && { k: l.k(), moves: l.moves, asked: l.asked, id: l.id, also: l.also, on: !!window.__tb && window.__tb.inputOn, fen: window.__tb && window.__tb.fen() }; });
      const first = await at();
      check(first.id === 'ad-nf3' && first.also.join() === 'ad-start', `${where}: the two lines are joined: ${first.id} ${first.also}`);
      const said = async () => ((await page.$('#joined')) ? (await page.innerText('#joined')) : '');
      const names = lang === 'en' ? /These lines are learned together: The start: 1\.e4 c5.*Developing: 2\.Nf3 Nc6/s : /את הווריאנטים האלה לומדים יחד:.+ההתחלה.+התפתחות/s;
      check(names.test(await said()), `${where}: said at the first move: ${await said()}`);
      await shot(page, `cards-joined-${lang}`);
      let later = null;
      for (let i = 0; i < 200; i++) {
        if (await page.$('#nx')) break;
        if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue; }
        const a = await at();
        if (!a || !a.on || a.k >= a.moves.length) { await sleep(150); continue; }
        if (a.k > Math.min(...a.asked) && later === null) later = await said();
        await playSan(page, a.fen, a.moves[a.k]); await sleep(300);
      }
      check(later === '', `${where}: said once, not on the next move: ${later}`);
      const more = '#why .bmore';
      check(!!(await page.$('#more')) && !(await page.isVisible(more)), `${where}: one "Show me" at the end, closed`);
      await page.click('#more'); await sleep(300);
      const text = await page.innerText(more);
      const wanted = lang === 'en' ? [/The start: 1\.e4 c5/, /What is your move\?/, /c5, the Sicilian/, /White has many second moves/] : [/ההתחלה/, /[א-ת]+.*c5/s];
      check(wanted.every(r => r.test(text)), `${where}: the first line's question and plan: ${text.slice(0, 300)}`);
      if (lang === 'he') { const en = (await visibleEnglish(page)).filter(x => !/^[\w-]+$/.test(x)); check(!en.length, `${where}: English left: ${JSON.stringify(en.slice(0, 6))}`); }
      await shot(page, `cards-joined-end-${lang}`);
      const sc = await noHorizontalScroll(page); check(sc.ok, `${where}: no horizontal scroll`);
      check(errs.list.length === 0, `${where}: errors ${errs.list.join(' | ')}`);
      rows.push({ test: where });
    } catch (e) { failures.push(`${where}: ${e.message.split('\n')[0]}`); }
    await close();
  }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  const nb =!process.env.CT_CARDS || process.env.CT_CARDS.split(',').includes('book') ? await book({ url, browser }) : 0;
  return failures.length + nb;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await cards({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
