// The hand-written flows of e2e/nav.mjs: the sessions that need moves played. Sparring (a line, Play on, Stop, Keep playing, Analyse and back,
// Next line, Results, browser Back and Forward), a lesson, and a game review stepped through.
import { barClick } from './helpers.mjs';

const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const plyOf = fen => { const f = fen.split(' '); return (parseInt(f[5], 10) - 1) * 2 + (f[1] === 'b' ? 1 : 0); };
const uciOf = m => m.from + m.to + (m.promotion || '');
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (!m) return 'illegal';
  if (m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);

export async function flows(c) {
  const { page, dev, phone, lang, report, settle, probe, health, checkHealth, tabWorks, sleep, goHash, Chess, boot } = c;
  const he = lang === 'he';
  const tap = sel => barClick(page, sel, { timeout: 5000 }); // (Home sits in the "..." menu)
  const sparHash = async (where, want = '#spar') => { const h = await page.evaluate(() => location.hash); if (h !== want) report(dev, where, `the address is ${h}, not ${want}`); return h; };
  const arrow = async where => { const p = await probe(); if (!p.x) report(dev, where, '(a) no header arrow'); return p; };

  async function playLine() {
    for (let guard = 0; guard < 120; guard++) {
      const st = await page.evaluate(() => ({ input: !!(window.__tb && window.__tb.inputOn), fen: window.__tb && window.__tb.fen(), end: !!document.querySelector('#playon') || !!document.querySelector('#act #nx'), cont: !!document.querySelector('#cont'), t: window.__ct.spar && window.__ct.spar.target }));
      if (st.end) return true;
      if (st.cont) { await page.click('#cont'); await sleep(page, 500); continue; }
      if (!st.input) { await sleep(page, 150); continue; }
      await playUci(page, uciOf(new Chess(st.fen).move(st.t.moves.split(' ')[plyOf(st.fen)]))); await sleep(page, 350);
    }
    return false;
  }
  async function playOut(n) {
    for (let k = 0; k < n; k++) {
      if (!(await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict'), 150000))) throw new Error('the play-out did not come back to his move');
      if (await page.$('#spverdict')) return;
      const cc = new Chess(await page.evaluate(() => window.__tb.fen())), m = cc.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0]; cc.move(m);
      const r = cc.isGameOver() ? null : cc.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
      await page.evaluate(u => { window.__ct.fixedReply = u ? [u] : []; }, r ? uciOf(r) : null);
      await playUci(page, uciOf(m)); await sleep(page, 300);
    }
    await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict'), 150000);
  }
  const stop = async where => {
    await tap('#exit'); const ok = await waitFor(page, () => !!document.querySelector('#spverdict') || !!document.querySelector('#act #nx'), 240000);
    if (!ok) report(dev, where, 'Stop did not lead to a verdict in 4 minutes: ' + JSON.stringify(await page.evaluate(() => ({ waiting: window.__ct.engineWaiting && window.__ct.engineWaiting(), msg: document.querySelector('#msg')?.textContent, prompt: document.querySelector('#prompt')?.textContent, hash: location.hash, nav: window.__ct.navState && window.__ct.navState(), plies: (() => { try { const r = window.__ct.spar.sess.rounds[window.__ct.spar.sess.i]; return { side: r.T.side, ucis: r.ucis.length, plies: r.record.plies.map(x => [x.fen.split(' ').slice(0, 2).join(' '), x.san, x.uci]) }; } catch (e) { return String(e); } })() })))); await sleep(page, 700); return ok;
  };
  const exitWorks = async (where, expectHash) => { // the header arrow from here, then the way back in is not needed: the caller reopens
    const p = await arrow(where); if (!p.x) return null;
    await tap('.topbar .x'); const q = await settle(900);
    if (q.len < 30) report(dev, where, `(a) the header arrow lands on a blank view (${q.hash})`);
    if (expectHash && q.hash !== expectHash) report(dev, where, `(a) the header arrow landed on ${q.hash}, not ${expectHash}`);
    return q;
  };

  // ---------- sparring ----------
  if (!he || process.env.CT_NAV_HE_FLOWS) {
    const start = async () => { await goHash('today'); await page.evaluate(() => { window.__ct.S.meta.spar && (window.__ct.S.meta.spar.last = { scope: 'white', fmt: 'spar' }); }); await goHash('spar-white-p-w-al-nf6'); await sleep(page, 1200); };
    const toPlayOut = async w => { if (!(await playLine())) { report(dev, w, 'the line did not end'); return false; } await tap('#playon'); await waitFor(page, () => document.body.dataset.poReady === '1', 150000); return true; };

    // the analysis board open over a sparring line ("Analyze from here"): Home from it leaves both
    await start();
    if (await playLine()) {
      const ab = await waitFor(page, () => !!document.querySelector('.topbar .ana:not([hidden])'), 20000);
      if (ab) await barClick(page, '.topbar .ana:not([hidden])').catch(() => {});
      await sleep(page, 900);
      if (await page.$('#anaview')) {
        await barClick(page, '#anaview .topbar .home', { timeout: 3000 }).catch(e => report(dev, 'analysis overlay', '(h) Home cannot be tapped: ' + e.message.split('\n')[0]));
        const q = await settle(900);
        if (q.hash !== '#today' || q.len < 30) report(dev, 'analysis overlay (Home)', `(h) Home landed on ${q.hash}, not on Today`);
        await checkHealth('analysis overlay (Home)', q); await tabWorks('analysis overlay (Home)');
      } else report(dev, 'analysis overlay', 'the analysis board would not open over a sparring line');
    }

    // one: Stop after 3 moves, then every way out of the verdict
    await start(); await sparHash('spar: start');
    if (await toPlayOut('spar: line')) {
      await playOut(3);
      const stopBtn = await page.$('#exit'); if (!stopBtn) report(dev, 'spar: play-out', 'no Stop button in the play-out');
      if (await stop('spar: Stop') ) {
        const v = await page.evaluate(() => ({ ids: [...document.querySelectorAll('#act button')].map(b => b.id), x: !!document.querySelector('.topbar .x'), stopShown: getComputedStyle(document.querySelector('#actions')).display !== 'none' }));
        if (!v.ids.includes('nx') || !v.ids.includes('spana')) report(dev, 'spar: verdict', 'the verdict lacks Analyse or Next line: ' + v.ids.join());
        if (v.stopShown) report(dev, 'spar: verdict', 'Stop here is still showing under the verdict');
        await sparHash('spar: verdict');
        // Keep playing, then Stop again
        if (v.ids.includes('spkeep')) { await tap('#spkeep'); const ok = await waitFor(page, () => document.body.dataset.poReady === '1', 150000); if (!ok) report(dev, 'spar: Keep playing', 'his move never came back'); else { await playOut(1); await stop('spar: Stop after Keep playing'); } }
        else report(dev, 'spar: verdict', 'no Keep playing');
        // Analyse, then the header arrow, Escape, and the verdict is back at its own address
        await tap('#spana'); await waitFor(page, () => location.hash === '#analysis' && !!document.querySelector('#mv button'), 30000); await sleep(page, 1200);
        const an = await probe(); if (!an.x) report(dev, 'spar: analysis', '(a) the analysis board has no header arrow');
        await tap('.topbar .x'); await sleep(page, 1500);
        let back = await page.evaluate(() => ({ hash: location.hash, verdict: !!document.querySelector('#spverdict'), nx: !!document.querySelector('#nx') }));
        if (!back.verdict || !back.nx) report(dev, 'spar: Analyse then Back', 'the verdict did not come back');
        if (back.hash !== '#spar') report(dev, 'spar: Analyse then Back', `the address is ${back.hash}, not #spar (a stale address under the session)`);
        // again with Escape (a computer) and with the browser's Back
        await tap('#spana'); await waitFor(page, () => location.hash === '#analysis', 30000); await sleep(page, 1000);
        await page.keyboard.press('Escape'); await sleep(page, 1200);
        back = await page.evaluate(() => ({ hash: location.hash, verdict: !!document.querySelector('#spverdict') }));
        if (back.hash === '#analysis') { report(dev, 'spar: Analyse then Escape', 'Escape does not leave the analysis board'); await page.goBack().catch(() => {}); await sleep(page, 1200); }
        await tap('#spana'); await waitFor(page, () => location.hash === '#analysis', 30000); await sleep(page, 1000);
        await page.goBack().catch(() => {}); await sleep(page, 1500);
        back = await page.evaluate(() => ({ hash: location.hash, verdict: !!document.querySelector('#spverdict'), nx: !!document.querySelector('#nx') }));
        if (!back.verdict || !back.nx || back.hash !== '#spar') report(dev, 'spar: Analyse then browser Back', `the verdict did not come back at #spar: ${JSON.stringify(back)}`);
        // Next line: round 2, then Back
        await tap('#nx'); await sleep(page, 1500);
        const r2 = await probe(); if (!r2.x) report(dev, 'spar: round 2', '(a) no header arrow');
        if (!/\b2 ?\/ ?\d/.test(await page.evaluate(() => document.querySelector('.topbar .cnt')?.innerText || ''))) report(dev, 'spar: Next line', 'the next line did not start (the count is not 2 / n)');
        await sparHash('spar: round 2');
        await page.goBack().catch(() => {}); const pb = await settle(1000);
        if (pb.hash !== '#spar' || !(await page.$('[data-fmt]'))) report(dev, 'spar: browser Back from round 2', `did not land on the picker: ${pb.hash} ${pb.title}`);
        const h = await health(); if (h.inSession) report(dev, 'spar: browser Back from round 2', '(d) inSession is still ' + h.inSession + ' on the picker');
      }
    }

    // one b: the restored verdict (after Analyse and Back) is left by the header arrow, to the picker, not to itself (2026-12-18: one could get stuck here)
    await start();
    if (await toPlayOut('spar1b: line')) {
      await playOut(2);
      if (await stop('spar1b: Stop')) {
        await tap('#spana'); await waitFor(page, () => location.hash === '#analysis', 30000); await sleep(page, 1000);
        await tap('.topbar .x'); await sleep(page, 1500);
        if (!(await page.$('#spverdict'))) report(dev, 'spar1b: Analyse then Back', 'the verdict did not come back');
        await tap('.topbar .x'); await sleep(page, 1500);
        const out = await page.evaluate(() => ({ picker: !!document.querySelector('[data-fmt]'), verdict: !!document.querySelector('#spverdict'), hash: location.hash }));
        if (out.verdict || !out.picker) report(dev, 'spar1b: the header arrow on the restored verdict', `it did not leave the verdict (stuck): ${JSON.stringify(out)}`);
        else {
          await page.goBack().catch(() => {}); const b = await settle(1000);
          if (b.hash === '#spar' && !(await page.$('[data-fmt]'))) report(dev, 'spar1b: browser Back', 'landed on a stale sparring view ' + b.title);
        }
      }
    }

    // one c: Stop hammered through his reply window: the record replays, nothing is pushed behind the verdict, Keep playing starts one reply
    const chain = () => page.evaluate(() => { const ss = window.__ct.spar.sess, r = ss.rounds[ss.i], p = r.record ? r.record.plies : [], k = f => f.split(' ').slice(0, 4).join(' '); let bad = -1; for (let i = 0; i + 1 < p.length; i++) if (k(p[i].fenAfter) !== k(p[i + 1].fen)) { bad = i; break; } return { n: p.length, bad, flagged: !!r.bad, input: !!(window.__tb && window.__tb.inputOn), verdict: !!document.querySelector('#spverdict') }; });
    const oneMove = async () => { // his first legal move by SAN, the reply seeded
      await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
      const cc = new Chess(await page.evaluate(() => window.__tb.fen())), m = cc.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0]; cc.move(m);
      const r = cc.isGameOver() ? null : cc.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0];
      await page.evaluate(u => { window.__ct.fixedReply = u ? [u] : []; }, r ? uciOf(r) : null);
      await playUci(page, uciOf(m));
    };
    await start();
    if (await toPlayOut('stopwin: line')) {
      await oneMove();
      for (let k = 0; k < 40; k++) { await page.evaluate(() => document.querySelector('#exit') && document.querySelector('#exit').click()); await sleep(page, 60); if (await page.$('#spverdict')) break; }
      const ok = await waitFor(page, () => !!document.querySelector('#spverdict') || !!document.querySelector('#act #nx'), 240000);
      if (!ok) report(dev, 'stopwin: Stop', 'no verdict after Stop was pressed through the reply window');
      else {
        const c1 = await chain(); await sleep(page, 2500); const c2 = await chain();
        if (c1.bad >= 0 || c1.flagged) report(dev, 'stopwin: record', 'the record does not replay: ' + JSON.stringify(c1));
        if (c2.n !== c1.n) report(dev, 'stopwin: record', `a ply was pushed behind the verdict (${c1.n} -> ${c2.n})`);
        if (c2.input) report(dev, 'stopwin: board', 'the board takes moves behind the verdict');
        if (!c2.verdict && !(await page.$('#act #nx'))) report(dev, 'stopwin: verdict', 'the verdict was replaced');
        if (await page.$('#spkeep')) {
          await tap('#spkeep'); await oneMove(); await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#spverdict'), 150000);
          await sleep(page, 400); await page.evaluate(() => document.querySelector('#exit') && document.querySelector('#exit').click());
          await waitFor(page, () => !!document.querySelector('#spverdict'), 240000); await sleep(page, 1500);
          const c3 = await chain(); if (c3.bad >= 0 || c3.flagged) report(dev, 'stopwin: after Keep playing', 'the record does not replay: ' + JSON.stringify(c3));
        }
      }
    }
    // one d: a record that does not replay is not judged: a note, no chips, Analyse at the last good ply
    await start();
    if (await toPlayOut('badrec: line')) {
      await page.evaluate(() => { window.__ct.badRecord = true; });
      await oneMove(); await waitFor(page, () => document.body.dataset.poReady === '1', 150000); await sleep(page, 300);
      await stop('badrec: Stop'); await sleep(page, 800);
      const st = await page.evaluate(() => { const ss = window.__ct.spar.sess, r = ss.rounds[ss.i]; return { msg: document.querySelector('#msg')?.textContent, chips: !!document.querySelector('.spchips'), btns: [...document.querySelectorAll('#act button')].map(b => b.id), bad: !!r.bad, want: r.ucis.length + (r.record ? r.record.plies.length : 0) }; });
      await page.evaluate(() => { window.__ct.badRecord = false; });
      if (!st.bad || !/review this line/.test(st.msg || '') || st.chips || !st.btns.includes('spana') || !st.btns.includes('nx')) report(dev, 'badrec: verdict', 'a corrupt record is not shown as "couldn\'t review": ' + JSON.stringify(st));
      else {
        await tap('#spana'); await waitFor(page, () => location.hash === '#analysis' && !!document.querySelector('#mv button'), 30000); await sleep(page, 1000);
        const cur = await page.evaluate(() => +(document.querySelector('#mv .cur')?.dataset.i ?? -1));
        if (cur !== st.want) report(dev, 'badrec: Analyse', `opened at ply ${cur}, not the last good ply ${st.want}`);
        await tap('.topbar .x'); await sleep(page, 1500);
        if (!/review this line/.test(await page.evaluate(() => document.querySelector('#msg')?.textContent || ''))) report(dev, 'badrec: Back from Analyse', 'the note did not come back');
      }
    }

    // two: the whole session to Results, then its buttons
    await start();
    if (await toPlayOut('spar2: line')) {
      await playOut(2); await stop('spar2: Stop'); await tap('#nx'); await sleep(page, 1200);
      if (await playLine()) {
        await tap('#playon'); await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
        await tap('#exit'); await sleep(page, 900); // stopped at once
        const nx = await waitFor(page, () => !!document.querySelector('#act #nx'), 20000);
        if (!nx) report(dev, 'spar2: Stop at once', 'no Results button after stopping at once');
        else {
          await tap('#nx'); await sleep(page, 1500);
          const sum = await page.evaluate(() => ({ head: !!document.querySelector('.hero h2'), rows: document.querySelectorAll('#sprows [data-r]').length, hash: location.hash, ids: [...document.querySelectorAll('#view button')].filter(b => b.offsetParent).map(b => b.id) }));
          if (!sum.head || !sum.rows) report(dev, 'spar2: Results', 'the summary has no heading or rows');
          await sparHash('spar2: Results');
          if (sum.rows) { await tap('#sprows [data-r="0"]'); await sleep(page, 700); }
          // a row's Analyse path is the verdict's: leave it by the arrow
          const q = await exitWorks('spar2: Results', '#spar');
          if (q) { const h = await health(); if (h.inSession) report(dev, 'spar2: after Results', '(d) inSession is still ' + h.inSession); }
        }
      } else report(dev, 'spar2: round 2', 'the line did not end');
    }
    await goHash('today'); await checkHealth('after sparring', await probe()); await tabWorks('after sparring');
  }

  // ---------- Home: from a coach game, an analysis board, a timed drill, the roast ----------
  {
    const landed = async (where, q) => { if (q.hash !== '#today' || q.len < 30) report(dev, where, `(h) Home landed on ${q.hash} "${q.title}", not on Today`); await checkHealth(where, q); await tabWorks(where); };
    const coach = async (colour, withMove) => {
      const where = `coach ${colour}${withMove ? ' with a move' : ''}`;
      await goHash('today'); await page.evaluate(k => { window.__ct.S.meta.coachPrefs = { color: k, mode: 'exam', routine: 'off', clock: 'off' }; }, colour);
      await goHash('play'); await sleep(page, 600); await tap('#go');
      if (!(await waitFor(page, () => !!(window.__tb && window.__tb.inputOn), 60000))) { report(dev, where, 'his turn never came'); return; }
      if (withMove) { const fen = await page.evaluate(() => window.__tb.fen()); const cc = new Chess(fen), m = cc.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0]; await playUci(page, uciOf(m)); await sleep(page, 800); }
      for (const via of ['arrow', 'home']) {
        const sel = via === 'arrow' ? '.topbar .x' : '.topbar .home';
        await tap(sel); await sleep(page, 700);
        const bar = !!(await page.$('#leavebar'));
        if (withMove && !bar) report(dev, where, `(${via}) left a game with his moves in it without asking`);
        if (!withMove && bar) report(dev, where, `(${via}) asked "Leave?" with none of his moves made`);
        if (bar) { await tap('#lstay'); await sleep(page, 300); if (await page.$('#leavebar')) report(dev, where, 'Stay did not close the leave bar'); await tap(sel); await sleep(page, 500); await tap('#lgo'); await sleep(page, 1200); }
        const q = await probe();
        if (via === 'home') await landed(where + ' (Home)', q);
        else { if (q.hash === '#play' && !!(await page.$('#gact'))) report(dev, where, '(arrow) did not leave the game'); await checkHealth(where + ' (arrow)', q); if (via === 'arrow') { await goHash('play'); await sleep(page, 600); if (await page.$('#resume')) { await tap('#drop'); await sleep(page, 500); } await tap('#go'); await waitFor(page, () => !!(window.__tb && window.__tb.inputOn), 60000); if (withMove) { const fen = await page.evaluate(() => window.__tb.fen()); const cc = new Chess(fen), m = cc.moves({ verbose: true }).sort((a, b) => (a.san < b.san ? -1 : 1))[0]; await playUci(page, uciOf(m)); await sleep(page, 800); } } }
      }
    };
    await coach('w', false); await coach('w', true); await coach('b', false);

    // an open analysis board (the review's "Analyze from here" over the screen) and the analysis page
    await goHash('analysis'); await barClick(page, '.topbar .home', { timeout: 3000 }).catch(e => report(dev, 'analysis page', '(h) Home cannot be tapped')); await landed('analysis page (Home)', await settle(900));

    // a timed drill: Home stops the clock and the engine
    await goHash('rush'); const rp = await probe(); const rb = rp.btns.find(b => b.kind.includes('item'));
    if (rb) {
      await page.click(`[data-nvi="${rb.i}"]`).catch(() => {}); await sleep(page, 2500);
      if (!(await page.$('.topbar .cnt'))) report(dev, 'timed drill', 'the drill did not start');
      await barClick(page, '.topbar .home', { timeout: 3000 }).catch(() => {}); const q = await settle(900); await landed('timed drill (Home)', q);
      await sleep(page, 1500);
      const w = await page.evaluate(() => window.__ct.engineWaiting && window.__ct.engineWaiting());
      if (w && (w.screen || w.background || w.running)) report(dev, 'timed drill', '(h) an engine search is still running after Home: ' + JSON.stringify(w));
      if (await page.$('.topbar .cnt')) report(dev, 'timed drill', 'the drill header is still there after Home');
    }

    // the roast: Home beside Close, never over it
    await goHash('roast'); await waitFor(page, () => !!document.querySelector('#rhome'), 20000);
    const rr = await page.evaluate(() => { const a = document.querySelector('#rx')?.getBoundingClientRect(), b = document.querySelector('#rhome')?.getBoundingClientRect(); if (!a || !b) return null; return { overlap: !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top), inside: b.left >= 0 && b.right <= innerWidth && a.left >= 0 && a.right <= innerWidth, a: [a.left, a.right], b: [b.left, b.right] }; });
    if (!rr) report(dev, 'roast', 'no Home button in the roast'); else {
      if (rr.overlap) report(dev, 'roast', 'Home overlaps Close ' + JSON.stringify(rr)); if (!rr.inside) report(dev, 'roast', 'Home or Close is off the screen ' + JSON.stringify(rr));
      await page.click('#rhome', { timeout: 3000 }).catch(() => {}); await landed('roast (Home)', await settle(900));
    }
  }

  // ---------- history entries of a session that is gone, and a reload ----------
  {
    await goHash('today'); await sleep(page, 400);
    await page.evaluate(() => { history.pushState({ s: 'old-page:1', d: 1 }, '', location.href); });
    await page.goBack().catch(() => {}); await sleep(page, 500); await page.goForward().catch(() => {}); await sleep(page, 900);
    const st = await page.evaluate(() => ({ s: history.state && history.state.s, hash: location.hash }));
    if (st.s) report(dev, 'forward into a dead session entry', 'Forward landed on an entry of a session that no longer exists: ' + JSON.stringify(st));
    await checkHealth('after a Forward into a dead entry', await probe());
    // a real reload in the middle of a session, then Back and Forward: no error, never a blank view
    await goHash('vision'); const vp = await probe(); const vb = vp.btns.find(b => b.kind.includes('item'));
    if (vb) { await page.click(`[data-nvi="${vb.i}"]`).catch(() => {}); await sleep(page, 1500); }
    await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }).catch(() => {}); await sleep(page, 1200);
    for (const dir of ['goBack', 'goForward', 'goBack']) { await page[dir]().catch(() => {}); const q = await settle(1000); if (q.len < 30 && !q.skel) report(dev, 'reload then ' + dir, `a blank view at ${q.hash}`); }
    await boot(); // (the reload dropped the backup: bring it back for the rest)
  }

  // ---------- a lesson: start, steps, finish ----------
  {
    await goHash('lessons'); const lp = await probe();
    const first = lp.btns.find(b => b.id === 'p5go') || lp.btns.find(b => b.kind.includes('p5row')); // (Start the lesson, else a lesson's row)
    if (!first) report(dev, 'lessons', 'no lesson to open');
    else {
      await page.click(`[data-nvi="${first.i}"]`).catch(() => {}); await settle(1200);
      let p = await probe(); const where = `lesson (${p.hash})`;
      if (!p.x && !p.tabs) report(dev, where, '(a) no way out');
      // step on: the primary button of each step (Next / Continue / Start), up to 12 taps; never a dead end
      for (let k = 0; k < 12; k++) {
        p = await probe(); const adv = p.btns.find(b => /next|continue|start|got it|begin|ready|show|הבא|המשך|התחל/i.test(b.text));
        if (!adv) break;
        const s0 = await page.evaluate(() => location.hash + document.body.innerText.length);
        await page.click(`[data-nvi="${adv.i}"]`).catch(() => {}); await sleep(page, 700);
        const s1 = await page.evaluate(() => location.hash + document.body.innerText.length);
        if (s0 === s1) { report(dev, where, `(c) "${adv.text}" did nothing at step ${k + 1}`); break; }
      }
      p = await probe(); if (!p.x && !p.tabs) report(dev, where + ' end', '(a) no way out at the end');
      const q = await exitWorks(where + ' end'); if (q) { await sleep(page, 400); await checkHealth(where + ' after leaving', q); }
    }
    await goHash('today'); await tabWorks('after the lesson');
  }

  // ---------- a game review: stepping through, the arrow, the browser's Back ----------
  {
    await goHash('games'); const gp = await probe();
    const row = gp.btns.find(b => b.kind.includes('p5game'));
    if (!row) report(dev, 'games', 'no game to open');
    else {
      await page.click(`[data-nvi="${row.i}"]`).catch(() => {}); await settle(1500);
      let p = await probe(); const where = `review (${p.hash})`;
      if (!/^#game/.test(p.hash)) report(dev, where, 'a game row did not open the game');
      for (const sel of ['#nextm', '#nextm', '#nextm', '#prev']) { const b = await page.$(sel); if (!b || !(await b.isVisible())) continue; const s0 = await page.evaluate(() => window.__tb && window.__tb.fen && window.__tb.fen()); await b.click().catch(() => {}); await sleep(page, 500); const s1 = await page.evaluate(() => window.__tb && window.__tb.fen && window.__tb.fen()); if (s0 === s1 && sel === '#nextm') report(dev, where, '(c) the step-forward button did not move the board'); }
      const k = await page.$('[data-km], #keym, .keymoments button'); if (k && await k.isVisible()) { const s0 = await page.evaluate(() => window.__tb.fen()); await k.click().catch(() => {}); await sleep(page, 600); if (s0 === (await page.evaluate(() => window.__tb.fen()))) report(dev, where, '(c) a key moment did not move the board'); }
      await page.goBack().catch(() => {}); const q = await settle(1000);
      if (q.hash !== '#games' || q.len < 30) report(dev, where, `(b) browser Back from the review landed on ${q.hash} ${q.title}`);
      await checkHealth('after the review', q);
    }
  }
  // ---------- the arrow puts the page above in place of this one: right after the browser's Back that is no page deeper (the history's state.d) ----------
  {
    const depth = () => page.evaluate(() => history.state && history.state.d);
    await goHash('settings-board'); await goHash('today'); await page.goBack().catch(() => {}); await settle(900);
    const d0 = await depth(); await tap('#view > .t2 .t2back'); const q = await settle(900), d1 = await depth();
    if (q.hash !== '#settings' || d1 !== d0) report(dev, 'settings-board after Back', `(b) the arrow replaces in place: depth ${d0} -> ${d1}, at ${q.hash}`);
  }
  await goHash('today'); await tabWorks('end of flows');
}
