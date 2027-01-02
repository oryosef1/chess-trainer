// His threats (docs/specs/2026-12-18-his-threats.md, e2e tests 8 to 11), on the private backup (CT_BACKUP): thr survives the stored game and the catch-up pass
// fills a backup game (engine stubbed), the lesson end to end, the drill (step 1 right, wrong, half right, No threat right and wrong; step 2 graded on
// the deep lines; a wrong item comes back), the day (6 a day in the plan, 10 by himself, no "Find his reply"), the weak spot, the roast's fix, the game review line;
// phone 390 px and computer, English and Hebrew. Shots in e2e/shots/: threats-step1-<dev>, threats-step2-<dev>, threats-right-<dev>, threats-none-<dev>,
// threats-lesson-<dev> (dev = phone, computer, phone-he, computer-he) and threats-today-phone.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/run.mjs   with CT_E2E=threats   (CT_ONLY=phone-en,computer-he picks variants)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, openRvMore } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const play = (page, u) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4)]);

// the engine stub (on ?dev only, window.__ct.thrEngine): a table of answers by position, else one legal move with an even score.
// A search of chosen moves (`only`, how a played move is judged against the best, js/played.js): each move's line from the table of the position
// after it, else from the table of the position; a move in neither has no line (then the drill can only say "Couldn't check").
const STUB = () => {
  window.__thrTable = window.__thrTable || {};
  window.__ct.thrEngine = async (fen, o) => {
    const k = fen.split(' ').slice(0, 4).join(' ');
    const { Chess } = await import('/lib/chess.js'), here = window.__thrTable[k];
    if (o && o.only) {
      const l = o.only.map(u => {
        const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
        const next = window.__thrTable[c.fen().split(' ').slice(0, 4).join(' ')]; if (next) return { ...next.l[0], dp: 20, pv: [u, ...next.l[0].pv] };
        const hit = here && here.l.find(x => x.pv[0].slice(0, 4) === u.slice(0, 4)); return hit ? { ...hit, dp: 20 } : null;
      }).filter(Boolean);
      return { b: l.length ? l[0].pv[0] : null, l };
    }
    if (here) return here;
    const m = new Chess(fen).moves({ verbose: true })[0];
    return { b: m ? m.from + m.to : null, l: m ? [{ t: 'c', v: 0, pv: [m.from + m.to + (m.promotion || '')] }] : [] };
  };
};
// a line for `me` whose win chance is w (the inverse of winW), as the engine gives it (white's point of view)
const LINE = `(me, w, pv) => { const cp = Math.round(-Math.log(100 / Math.min(99.5, Math.max(0.5, w)) - 1) / 0.00368208); return { t: 'c', v: me === 'w' ? cp : -cp, pv }; }`;

export async function threats({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('threats: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [], ign = opponentNames();
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  for (const phone of [false, true]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`, sfx = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : '');
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const full = lang === 'en', tag = s => `${name}: ${s}`, row = { variant: name }, t0 = Date.now();
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    const he = async where => { if (lang === 'he') for (const s of await visibleEnglish(page, ign)) englishLeft.push(`${name} ${where}: ${s}`); };   // ()
    const scroll = async where => { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); };
    const look = async (where, shotName = null) => { await he(where); await scroll(where); if (shotName) await shot(page, shotName); };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      await page.evaluate(STUB);

      /* 8. thr survives: the stored game keeps it, loadSeed gives it back to a copy that lost it, and the catch-up pass fills a backup game */
      if (full) {
        const s8 = await page.evaluate(async () => {
          const { S } = __ct, g = S.games.find(x => x.id.startsWith('79fd2d56'));
          const before = !!(g && g.thr && g.thr.p && g.thr.p[52]);
          const doc = await __ct.peekSaved('games', g.id); // the game was stored when the backup loaded (or not at all: then the seed copy)
          return { before, rid: g.rid, id: g.id, stored: !!doc, storedThr: !!(doc && doc.thr), ev52: (S.cls[g.id].events.find(e => e.ply === 52) || {}).thr };
        });
        check(s8.before && s8.ev52 === 'missed', tag(`the seed game has thr and its event its thr field: ${JSON.stringify(s8)}`));
        // stored the way every write stores a game (gameDoc spreads the game, so thr goes with it), then read back as a start would
        await page.evaluate(id => __ct.storeGame(__ct.S.byId[id]), s8.id);
        const after = await page.evaluate(async id => { const d = await __ct.peekSaved('games', id); return { thr: !!(d && d.thr && d.thr.p && d.thr.p[52]), cls: d && d.cls && (d.cls.events.find(e => e.ply === 52) || {}).thr }; }, s8.id);
        check(after.thr && after.cls === 'missed', tag(`the stored document keeps thr and the events their thr fields: ${JSON.stringify(after)}`));
        // a copy that lost thr gets the seed's back (loadSeed), and is classified again
        const back = await page.evaluate(async id => { const { S } = __ct, g = S.byId[id]; delete g.thr; S.cls[id] = (await import('/js/core.js')).classifyGame(g); await __ct.loadSeed(); return { thr: !!(g.thr && g.thr.p[52]) }; }, s8.id);
        // the copy is classified again in an idle slice after the first screen (clsLater), then stored
        const backEv = await waitFor(page, id => (__ct.S.cls[id].events.find(e => e.ply === 52) || {}).thr === 'missed', 20000, s8.id);
        check(back.thr && backEv, tag(`loadSeed copies the seed's thr into a stored copy that lacks it, and it is classified again: ${JSON.stringify(back)}`));
        // the stats follow a game's threat searches (S.thrVer): without g.thr its missed threat counts by its old kind, with it under ignored
        const st = await page.evaluate(async id => {
          const { S } = __ct, { classifyGame } = await import('/js/core.js'), { roastWeek, weekOf } = await import('/js/roast.js'), g = S.byId[id], wk = weekOf(g.end * 1000).key;
          const read = () => { const v = __ct.villainStats(), r = roastWeek(S.games, S.cls, S.labels, { weekKey: wk, trend: false }), f = r && r.cards.find(c => c.id === 'fix');
            return { ign: v.find(x => x.k === 'ignored').total, tac: v.find(x => x.k === 'tactic').total, fixIgn: f ? (f.fixes.find(x => x.key === 'ignored') || { n: 0 }).n : 0, fixTac: f ? (f.fixes.find(x => x.key === 'tactic') || { n: 0 }).n : 0 }; };
          const a = read(), keep = g.thr; delete g.thr; S.cls[id] = classifyGame(g); S.thrVer = (S.thrVer || 0) + 1;
          const b = read(); g.thr = keep; S.cls[id] = classifyGame(g); S.thrVer++;
          const c = read(); return { a, b, c };
        }, s8.id);
        check(st.b.ign === st.a.ign - 1 && st.b.tac === st.a.tac + 1 && st.c.ign === st.a.ign && st.c.tac === st.a.tac, tag(`villainStats recounts after a threat search: ${JSON.stringify(st)}`));
        check(st.b.fixIgn === st.a.fixIgn - 1 && st.b.fixTac === st.a.fixTac + 1, tag(`the roast's fix recounts after a threat search: ${JSON.stringify(st)}`));
        // the catch-up pass: a backup game without thr gets every moment of threatPlies searched (engine stubbed)
        const cu = await page.evaluate(async () => {
          const { S } = __ct, g = S.games.slice(0, 40).find(x => !x.thr && x.ev && x.ev.length && S.imported.has(x.id));
          if (!g) return { none: true };
          await __ct.thrCatchUp();
          const { threatPlies } = await import('/js/threat.js'), k = threatPlies(g, S.cls[g.id].events), doc = await __ct.peekSaved('games', g.id);
          return { id: g.id, k: k.length, done: !!(g.thr && g.thr.done), all: k.every(p => g.thr.p[p] && Array.isArray(g.thr.p[p].nm)), stored: !!(doc && doc.thr && doc.thr.done), fields: S.cls[g.id].events.filter(e => e.thr).length, events: S.cls[g.id].events.length };
        });
        check(!cu.none && cu.done && cu.all && cu.stored && cu.k > 0, tag(`the catch-up pass fills a backup game: ${JSON.stringify(cu)}`));
        row.catchUp = cu.k;
      }

      /* 9. the lesson, end to end */
      await go(page, 'lesson-histhreats', 1500);
      const L = { find: 0, show: 0, pick: 0 };
      for (let k = 0; k < 30; k++) {
        if (await page.$('#prac')) break;
        if (k === 0) await look('lesson idea', `threats-lesson-${sfx}`);
        if (await page.$('#qopts')) { L.pick++; await page.click('#qopts button[data-k="0"]'); await sleep(300); await look(`lesson pick ${L.pick}`); await page.click('#cnext'); await sleep(350); continue; }
        if (await page.$('#chint')) {
          L.find++;
          const u = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), st = __ct.step, m = new Chess(st.fen).move(st.accept[0]); return m.from + m.to; });
          await play(page, u); await sleep(800); await look(`lesson find ${L.find}`);
        } else L.show++;
        await page.click('#cnext'); await sleep(400);
      }
      check(L.find === 3 && L.pick === 2 && L.show >= 4, tag(`the lesson: 3 examples from his missed threats and 2 picks, got ${JSON.stringify(L)}`));
      await look('lesson end');
      if (full) check(/Practise: His threats/.test(await text(page)), tag('the lesson ends with "Practise: His threats"'));
      if (await page.$('#prac')) { await page.click('#prac'); check(await waitFor(page, () => !!document.body.dataset.thr || !!document.querySelector('#again'), 30000), tag('the practice button opens the drill')); }

      /* 9. the drill: a chosen session (two step-2 items and two no-threat items) with the engine stubbed for the moves that need a search */
      const plan = await page.evaluate(async LINEsrc => {
        const LINE = eval(LINEsrc), { S } = __ct, P = __ct.thrPoolNow(), { fensOf, winFor, threatOf } = await import('/js/core.js'), { Chess } = await import('/lib/chess.js'), { threatAt, smallerThreat } = await import('/js/threat.js');
        const key = f => f.split(' ').slice(0, 4).join(' '), fresh = x => !S.deck[x.id];
        const step2 = P.threats.filter(x => x.step2 && fresh(x) && x.cost >= 22 && x.src !== 'missed');
        const A = step2[0], C = step2.find(x => x.gameId !== A.gameId) || step2[1], nones = P.nones.filter(fresh), B = nones[0], D = nones[1];
        if (!A || !C || !B || !D) return { missing: { A: !!A, C: !!C, B: !!B, D: !!D, step2: step2.length, nones: nones.length } };
        // A: step 2 on the deep lines. X: the quick first pass's best move, much worse on the deep lines; Y: the deep best; (Z on C: unlisted, good after its search)
        const gA = S.byId[A.gameId], me = gA.color, fA = fensOf(gA)[A.ply], legal = new Chess(fA).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || ''));
        const X = gA.ev[A.ply].l[0].pv[0], Y = legal.find(u => u.slice(0, 4) !== X.slice(0, 4));
        const deep = [LINE(me, 70, [Y]), LINE(me, 35, [X])];
        gA.thr.p[A.ply].r = deep; window.__thrTable[key(fA)] = { b: Y, l: deep };
        const quickOk = gA.ev[A.ply].l.filter(l => winFor(gA.ev[A.ply].l[0], me) - winFor(l, me) <= 5).map(l => l.pv[0]);
        // C: step 1 half right (a smaller real threat), then step 2 an unlisted move made good by its own search; on the replay, step 1 wrong
        const gC = S.byId[C.gameId], meC = gC.color, fC = fensOf(gC)[C.ply], TC = threatAt(gC, C.ply), wbC = winFor(gC.ev[C.ply].l[0], meC), topC = winFor(gC.thr.p[C.ply].nm[0], meC);
        const opp = new Chess(TC.nm).moves({ verbose: true }).map(m => m.from + m.to).filter(u => !TC.accepted.includes(u));
        // H: a smaller threat that really wins something within two of his moves (hPv: my reply, his capture); W: a move that wins nothing
        const winsNow = (u, pv) => smallerThreat(TC.nm, u, { t: 'c', v: 0, pv }, meC);
        let H = opp.find(u => winsNow(u, [])), hPv = [];
        const uciOf = m => m.from + m.to + (m.promotion || '');
        for (const u of H ? [] : opp) {
          const c = new Chess(TC.nm); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: 'q' });
          for (const r of c.moves({ verbose: true })) {
            c.move(r); const k = c.moves({ verbose: true }).find(x => x.captured && winsNow(u, [uciOf(r), uciOf(x)])); c.undo();
            if (k) { H = u; hPv = [uciOf(r), uciOf(k)]; break; }
          }
          if (H) break;
        }
        const W = opp.find(u => u !== H && !winsNow(u, [])), afterNm = u => { const c = new Chess(TC.nm); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: 'q' }); return c.fen(); };
        window.__thrTable[key(TC.nm)] = { b: gC.thr.p[C.ply].nm[0].pv[0], l: gC.thr.p[C.ply].nm };
        const half = Math.max(topC + 8, Math.min(wbC - 11, (topC + wbC) / 2));
        window.__thrTable[key(afterNm(H))] = { b: null, l: [LINE(meC, half, hPv)] };
        window.__thrTable[key(afterNm(W))] = { b: null, l: [LINE(meC, wbC, [])] };
        gC.thr.p[C.ply].r = [LINE(meC, 60, [gC.ev[C.ply].l[0].pv[0]])]; window.__thrTable[key(fC)] = { b: null, l: gC.thr.p[C.ply].r };
        const legalC = new Chess(fC).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')), Z = legalC.find(u => u.slice(0, 4) !== gC.ev[C.ply].l[0].pv[0].slice(0, 4));
        const cz = new Chess(fC); cz.move({ from: Z.slice(0, 2), to: Z.slice(2, 4), promotion: 'q' }); window.__thrTable[key(cz.fen())] = { b: null, l: [LINE(meC, 62, [])] };
        // D: a played move on a no-threat item is wrong; its after-search is never needed
        const TD = threatAt(S.byId[D.gameId], D.ply), dMove = new Chess(TD.nm).moves({ verbose: true }).map(m => m.from + m.to)[0];
        window.__thrPlan = { A, B, C, D, X, Y, Z, H, W, dMove, quickX: quickOk.includes(X), halfW: half, wbC, topC };
        delete document.body.dataset.thr; __ct.asking = null; __ct.thrRunList([A, B, C, D]);
        return { A: A.id, B: B.id, C: C.id, D: D.id, X, Y, Z, H, W, quickX: quickOk.includes(X), half, wbC, topC };
      }, LINE);
      if (plan.missing) { failures.push(tag('the pool lacks items for the drill test: ' + JSON.stringify(plan.missing))); throw new Error('no items'); }
      check(plan.quickX, tag('X is a move the quick first pass accepts'));
      const asked = [], seenStep2 = [];
      const step1Of = () => page.evaluate(() => document.body.dataset.thr || '');
      // the answer: one word (#msg), one sentence (#say); "Show me" (#more) opens the rows
      // the ◀ ▶ that play the line come before the story (which can be long), so on the phone they are not under the bottom bar
      const stepperSeen = async () => {
        await sleep(900);
        const r = await page.evaluate(() => { const d = document.querySelector('.bmore .demo'); if (!d) return null; const before = [...d.closest('.helpbox').querySelectorAll('p')].filter(p => !d.contains(p) && p.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING).length;
          return { before, bottom: Math.round(d.getBoundingClientRect().bottom), bar: Math.round(document.querySelector('#act').getBoundingClientRect().top) }; });
        if (r) check(r.before === 0 && r.bottom <= r.bar, tag('after "Show me" the ◀ ▶ of the line come first, above the bottom bar: ' + JSON.stringify(r)));
      };
      const settled = async () => { const ok = await waitFor(page, () => !!document.querySelector('#nx, #nx2') && !!document.querySelector('#msg.ok, #msg.bad'), 30000); if (await page.$('#more')) { await page.click('#more'); if (phone) await stepperSeen(); } return ok; };
      const msg = () => page.evaluate(() => document.querySelector('#say')?.textContent || '');
      const prompt = () => page.evaluate(() => document.querySelector('#prompt')?.textContent || '');
      let firstAsk = true, shotRight = false, shotNone = false, a2 = 0, c2 = 0, cnt = '';
      for (let q = 0; q < 12; q++) {
        // the next question (the counter moved on) or the end screen; a repeat of a missed step 2 opens on step 2 itself (thr2)
        if (!await waitFor(page, c => !!document.querySelector('#again') || (((!!document.body.dataset.thr && !!document.querySelector('#nothr')) || !!document.body.dataset.thr2) && (document.querySelector('.topbar .cnt')?.textContent || '') !== c), 30000, cnt)) { failures.push(tag('the drill: no question and no end screen')); break; }
        if (await page.$('#again')) break;
        cnt = await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || '');
        const onStep2 = !await step1Of(), id = onStep2 ? await page.evaluate(() => document.body.dataset.thr2 || '') : await step1Of(); asked.push(id); const n = asked.filter(x => x === id).length;
        if (firstAsk) { firstAsk = false; await look('step 1', `threats-step1-${sfx}`); if (full) check(/His last move: .*If he could move again, what would he play\?/.test(await prompt()), tag('the step 1 prompt')); }
        if (id === plan.A && n === 2) { // only step 2 was missed: only step 2 comes back
          check(onStep2 && !(await page.$('#nothr')), tag('A: the repeat asks the missed step 2 alone'));
          await play(page, plan.Y); check(await settled(), tag('A: the repeat of step 2 is answered'));
          check(!!(await page.$('#msg.ok')), tag(`A: the deep best is right: ${await msg()}`));
          a2++;
        } else if (id === plan.A) {
          await play(page, (await page.evaluate(() => window.__thrPlan.A.move)));
          if (a2 === 0) { // the XP toast stands under the top bar: never on the screen's title
            await waitFor(page, () => !!document.querySelector('.xptoast'), 5000);
            const ov = await page.evaluate(() => { const t = document.querySelector('.xptoast'), b = document.querySelector('.topbar .tt'); if (!t || !b) return { toast: !!t, title: !!b }; const x = t.getBoundingClientRect(), y = b.getBoundingClientRect();
              return { toast: true, title: true, hit: !(x.right <= y.left || x.left >= y.right || x.bottom <= y.top || x.top >= y.bottom), t: [Math.round(x.top), Math.round(x.bottom)], b: [Math.round(y.top), Math.round(y.bottom)] }; });
            check(ov.toast && ov.title && !ov.hit, tag('the XP toast does not cover the title: ' + JSON.stringify(ov)));
          }
          check(await settled(), tag('A: step 1 answer'));
          if (full) check(/^He threatens /.test(await msg()), tag('A: step 1 right names the threat, with no second yes: ' + await msg()));
          if (!shotRight) { shotRight = true; await look('step 1 right', `threats-right-${sfx}`); }
          await page.click('#nx2'); await sleep(900);
          check(await waitFor(page, () => !!document.body.dataset.thr2, 10000), tag('A: step 2 opens'));
          const p2 = await prompt(); check(!/stop/i.test(p2), tag('the step 2 prompt never says "stop": ' + p2)); if (full) check(/Your move: deal with the threat\./.test(p2), tag('the step 2 prompt'));
          if (a2 === 0) await look('step 2', `threats-step2-${sfx}`);
          await play(page, plan.X); check(await settled(), tag('A: step 2 answer'));
          check(!(await page.$('#msg.ok')), tag(`A: a move only the quick first pass accepts is wrong: ${await msg()}`));
          if (full) check(/comes back at the end/.test(await text(page)), tag('a wrong item says it comes back'));
          a2++;
        } else if (id === plan.C) {
          await play(page, c2 === 0 ? plan.H : plan.W); check(await settled(), tag('C: step 1 answer'));
          const m1 = await msg();
          if (full) check(c2 === 0 ? /^That is a threat too, but a smaller one\./.test(m1) : /^He threatens /.test(m1), tag(`C: step 1 ${c2 === 0 ? 'half right' : 'wrong'}: ${m1}`));
          check(!!(await page.$('#why > .lead')), tag('C: a miss says what his threat does, without "Show me"'));
          if (c2 === 0) {
            await page.click('#nx2'); await sleep(900); await waitFor(page, () => !!document.body.dataset.thr2, 10000);
            await play(page, plan.Z); check(await settled(), tag('C: step 2 answer'));
            check(!!(await page.$('#msg.ok')), tag(`C: an unlisted good move is right after its search: ${await msg()}`));
          } else check(!(await page.$('#nx2')), tag('C: only step 1 was missed, so only step 1 comes back'));
          c2++;
        } else if (id === plan.B || id === plan.D) {
          const wrong = id === plan.D && n === 1;
          if (wrong) await play(page, (await page.evaluate(() => window.__thrPlan.dMove))); else await page.click('#nothr');
          check(await settled(), tag('no-threat item answer'));
          const m = await msg();
          if (full) check(wrong ? /^There was no real threat\./.test(m) : /^Right: no real threat\./.test(m), tag(`no-threat item ${wrong ? 'wrong' : 'right'}: ${m}`));
          if (full) check(/looks like a threat, but the swap loses for him|is only an even trade/.test(await text(page)), tag('the temptation is explained'));
          if (wrong) check(!!(await page.$('#why > .lead')), tag('a wrong move on a no-threat item says why at once'));
          if (!shotNone) { shotNone = true; await look('no threat', `threats-none-${sfx}`); }
        } else { await page.click('#nothr'); await settled(); failures.push(tag('an item outside the chosen list: ' + id)); if (await page.$('#nx2')) break; }
        await page.evaluate(() => { delete document.body.dataset.thr; delete document.body.dataset.thr2; });
        await page.click('#nx'); await sleep(500);
      }
      check(asked.length === 7 && asked.slice(4).sort().join() === [plan.A, plan.C, plan.D].sort().join(), tag(`the wrong items came back at the end: ${asked.length} asked (${asked.slice(4).join(', ')})`));
      check(a2 === 2 && c2 === 2, tag(`A and C each came back once (${a2}, ${c2})`));
      await look('drill end');
      if (full) check(/of 4 right/.test(await text(page)) && /Before every move: what does his last move want\?/.test(await text(page)), tag('the end screen'));
      // "No threat" on a threat item is wrong: the second-chance check, on its own
      const nt = await page.evaluate(() => { const P = __ct.thrPoolNow(), it = P.threats.find(x => !__ct.S.deck[x.id] && !x.step2); if (it) { delete document.body.dataset.thr; __ct.thrRunList([it]); } return it && it.id; });
      if (nt) {
        await waitFor(page, id => document.body.dataset.thr === id && !!document.querySelector('#nothr'), 20000, nt); await page.click('#nothr'); await settled();
        if (full) check(/^There was a threat: /.test(await msg()), tag('"No threat" on a threat item: ' + await msg()));
        const r = await page.evaluate(() => { const it = window.__ct.asking, d = __ct.S.deck[it.id]; return { lapses: d && d.lapses, due: d && d.due, tomorrow: __ct.addDays(__ct.localDate(), 1) }; });
        check(r.lapses === 1 && r.due === r.tomorrow, tag('a wrong item is due tomorrow: ' + JSON.stringify(r)));
      }
      // a worse move in step 2: the first reason at once, the rest with both lines behind "Show me", read from its first word
      const wy = await page.evaluate(async () => {
        const { fensOf, winFor } = await import('/js/core.js');
        const it = __ct.thrPoolNow().threats.find(x => { const g = __ct.S.byId[x.gameId], R = g.thr.p[x.ply].r, u = g.uci[x.ply], hit = Array.isArray(R) && R.find(l => l.pv[0] === u); return x.step2 && hit && hit.pv.length > 3 && winFor(R[0], g.color) - winFor(hit, g.color) > 7; });
        if (!it) return null; const g = __ct.S.byId[it.gameId], f = fensOf(g)[it.ply], R = g.thr.p[it.ply].r; window.__thrTable[f.split(' ').slice(0, 4).join(' ')] = { b: R[0].pv[0], l: R };
        delete document.body.dataset.thr; delete document.body.dataset.thr2; __ct.thrRunList([it]);
        return { id: it.id, move: it.move, u: g.uci[it.ply], fen: fensOf(g)[it.ply] };
      });
      check(!!wy, tag('an item whose played move has its own deep line'));
      if (wy) {
        await waitFor(page, id => document.body.dataset.thr === id && !!document.querySelector('#nothr'), 20000, wy.id); await play(page, wy.move); await settled(); await page.click('#nx2'); await sleep(900);
        await waitFor(page, () => !!document.body.dataset.thr2, 10000); await play(page, wy.u); await waitFor(page, () => !!document.querySelector('#nx') && !!document.querySelector('#msg.bad'), 30000); await sleep(600);
        const w1 = await page.evaluate(() => ({ lead: (document.querySelector('#why .lead') || {}).textContent || '', folded: document.querySelector('.bmore').hidden }));
        check(/[a-h][1-8]|O-O/.test(w1.lead) && w1.folded, tag('a worse move says why at once: ' + JSON.stringify(w1))); await look('step 2 wrong', `threats-why-${sfx}`);
        await page.click('#more'); await sleep(1000);
        const w2 = await page.evaluate(() => { const m = document.querySelector('#msg').getBoundingClientRect(), b = document.querySelector('.boardwrap').getBoundingClientRect(); return { t: document.querySelector('.bmore').innerText, steppers: document.querySelectorAll('.bmore .demo').length, clear: b.right <= m.left + 1 || b.left >= m.right - 1 || m.top >= b.bottom, m: m.top, b: b.bottom }; });
        check(w2.steppers === 2 && w2.clear, tag('"Show me": both lines, and the answer starts below the board: ' + JSON.stringify(w2))); if (full) check(/Why \S+ was better/.test(w2.t) && /winning chances are \d+%/.test(w2.t), tag('"Show me" says why the best move was better: ' + w2.t));
        await look('step 2 why', `threats-why2-${sfx}`);
        if (phone) await stepperSeen(); // (this is the long story: two lines and the reasons)
        const nz = await page.evaluate(() => { const e = document.getElementById('savestate') || document.body.appendChild(Object.assign(document.createElement('p'), { id: 'savestate' })); const was = [e.className, e.textContent]; e.className = 'savestate'; e.textContent = 'Saving…'; const quiet = !e.getClientRects().length; e.className = 'savestate bad'; const loud = !!e.getClientRects().length; [e.className, e.textContent] = was; return { quiet, loud }; });
        check(nz.quiet && nz.loud, tag('a normal save covers nothing in a session, a failed one shows: ' + JSON.stringify(nz)));
        await page.click('#nx'); await sleep(500);
      }
      const st = await page.evaluate(() => ({ ...__ct.thrState(), log: __ct.S.meta.thrLog && __ct.S.meta.thrLog[__ct.localDate()] }));
      check(st.games >= 4 && st.log && st.log.items >= 4, tag('the drill rating and the habit log moved: ' + JSON.stringify(st)));
      row.rating = st.rating;

      /* 10. the day: 12 due gives 6 in the plan (10 started by himself) and no new row; no "Find his reply"; the weak spot opens fz with missed items first; the roast's fix; the game review */
      const due = await page.evaluate(() => {
        const { S } = __ct, P = __ct.thrPoolNow(), today = __ct.localDate(); let n = 0;
        for (const d of Object.values(S.deck)) if (d.kind === 'thr') d.due = __ct.addDays(today, 5);
        for (const it of P.threats) { if (n >= 12) break; if (S.deck[it.id]) continue; S.deck[it.id] = { id: it.id, kind: 'thr', gameId: it.gameId, ply: it.ply, due: today, step: 0, reps: 1, lapses: 0 }; n++; }
        const dl = __ct.daily(); dl.thr = 0; dl.thrNew = 0; S.deck['l-histhreats'] = { id: 'l-histhreats', kind: 'lesson', lesson: 'histhreats', due: __ct.addDays(today, 3), step: 1, reps: 1, lapses: 0 };
        return { n, day: __ct.thrDay() };
      });
      check(due.n === 12 && due.day.due === 10 && due.day.new === 0, tag('12 due: the day holds 10 and no new item: ' + JSON.stringify(due)));
      await go(page, 'train', 500); await go(page, 'today', 2000);
      const td = await text(page), calcE = await page.evaluate(() => (__ct.lastPlan.blocks.find(b => b.id === 'calc') || { entries: [] }).entries.map(e => `${e.id}:${e.n}`).join(','));
      check(/,thr:6,thrnew:0,/.test(calcE), tag(`the plan queues 6 of the due items and no new one (${calcE})`));
      check(!/Find his reply|מצא את התשובה שלו/.test(td), tag('Today no longer shows "Find his reply"'));
      check(/bcnew:\d+,thrlesson:\d+,thr:\d+,thrnew:\d+,rc:\d+,rcnew:\d+,bforce:\d+,calc:\d+,swaplesson/.test(calcE), tag('His threats rows come after drill A\'s new row, before drill B: ' + calcE));
      if (phone && lang === 'en') await shot(page, 'threats-today-phone');
      await look('today');
      await go(page, 'thrdrill-due', 1500);
      check(await waitFor(page, () => !!document.body.dataset.thr, 20000) && /^1 \/ 10$/.test(await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || '')), tag('the due session he opens himself holds 10'));
      // the weak spot (its task is the roast's fix button too): fz, missed items first
      const ws = await page.evaluate(() => { delete document.body.dataset.thr; __ct.asking = null; const s = __ct.weakSpots().find(x => x.key === 'ignored'); if (s) s.task.start(); else location.hash = 'thrdrill-fz'; return s ? { label: s.task.label, title: s.title, why: s.why } : null; });
      // Changed 2026-12-19 (docs/specs/2026-12-19-one-truth.md D3): the weak spot is named by the glossary, and its task (Today's Must chip) is that name and its target
      if (ws && full) check(ws.title === 'Ignored threats' && /^Ignored threats: \d+ positions?$/.test(ws.label) && /a threat was on the board and your move did not stop it/.test(ws.why), tag('the weak spot: ' + JSON.stringify(ws)));
      check(await waitFor(page, () => /thrdrill-fz/.test(location.hash) && !!document.body.dataset.thr, 20000), tag('the weak spot opens the drill in fz mode'));
      check(await waitFor(page, () => !!window.__ct.asking, 20000) && await page.evaluate(() => window.__ct.asking.src === 'missed'), tag('fz: a missed item first'));
      // the roast's fix card for `ignored` uses the same weak spot (its button runs task.start)
      const fixOk = await page.evaluate(async () => { const { FIX_KEY } = await import('/js/roast.js'); return FIX_KEY({ kind: 'tactic', thr: 'missed' }) === 'ignored'; });
      check(fixOk, tag('the roast groups a missed threat under ignored'));
      // the game review of a missed event: the new line and the button
      const gv = await page.evaluate(() => { const g = __ct.S.games.find(x => x.id.startsWith('79fd2d56')); return g && { rid: g.rid }; });
      await go(page, `game-${gv.rid}-53`, 2000); await page.waitForSelector('#rv-coach .rvhead', { state: 'attached', timeout: 20000 }).catch(() => {});
      await sleep(600); await openRvMore(page);
      const rv = await text(page);
      if (full) check(/A threat was on the board: Rxc1#\. Your move did not stop it\./.test(rv) && /The "His threats" drill trains this: ask what his last move wants\./.test(rv), tag('the game review shows the missed-threat line'));
      check(!!(await page.$('#thrprac')), tag('the game review has the Practise button'));
      await look('game review', `threats-review-${sfx}`);
      if (await page.$('#thrprac')) { await page.$eval('#thrprac', b => window.scrollBy(0, b.getBoundingClientRect().top - window.innerHeight * 0.7)); await sleep(400); await page.click('#thrprac', { timeout: 10000 }); /* (as he would: scrolled to just above the bottom bar; on a phone the board stays on top) */ check(await waitFor(page, () => /thrdrill/.test(location.hash), 10000), tag('Practise opens the drill')); }

      /* 11. the Train hub row */
      await go(page, 'tr-calc', 1000); await look('calc hub');
      if (full) check(/His threats/.test(await text(page)) && /What does his last move want\?/.test(await text(page)), tag('the Calculation hub lists His threats'));
      if (lang === 'he') check(await page.evaluate(() => document.documentElement.dir === 'rtl'), tag('Hebrew is right to left'));
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `threats-crash-${name}`); } catch (e2) { /* none */ } }
    await close(); rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('threats: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'), { serve } = await import('./serve.mjs');
  const s = await serve(), b = await chromium.launch(); const n = await threats({ url: s.url, browser: b }); await b.close(); await s.close(); process.exit(n ? 1 : 0);
}
