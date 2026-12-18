// The hand-written flows of e2e/nav.mjs: the sessions that need moves played. Sparring (a line, Play on, Stop, Keep playing, Analyse and back,
// Next line, Results, browser Back and Forward), a lesson, and a game review stepped through.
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
  const { page, dev, phone, lang, report, settle, probe, health, checkHealth, tabWorks, sleep, goHash, Chess } = c;
  const he = lang === 'he';
  const tap = sel => page.click(sel, { timeout: 5000 });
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

    // one b: the restored verdict (after Analyse and Back) is left by the header arrow, to the picker, not to itself (Or, 2026-12-18: "got stuck here")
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

  // ---------- a lesson: start, steps, finish ----------
  {
    await goHash('lessons'); const lp = await probe();
    const first = lp.btns.find(b => /lesson|\d/i.test(b.text) || b.kind.includes('item')) || lp.btns[0];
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
    const row = gp.btns.find(b => b.kind.includes('item'));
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
  await goHash('today'); await tabWorks('end of flows');
}
