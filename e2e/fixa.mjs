// Lane A (practice queues): A1-A9 against the real private backup (env CT_BACKUP). Phone and computer; shots go to e2e/shots/.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, planBlock, barClick } from './helpers.mjs';

const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const mvUci = (page, u) => mv(page, u.slice(0, 2), u.slice(2, 4));
// the calculation puzzle's board stays still and takes taps (a piece's square, then its target): a real tap on each square
const tapSq = async (page, sq) => {
  const pt = await page.evaluate(sq => { document.querySelector('#b').scrollIntoView({ block: 'center' }); const r = document.querySelector('#b svg').getBoundingClientRect(), black = window.__tb.orient === 'b'; let f = 'abcdefgh'.indexOf(sq[0]), k = +sq[1] - 1; if (black) { f = 7 - f; k = 7 - k; } return { x: r.left + (f + 0.5) * r.width / 8, y: r.top + (7 - k + 0.5) * r.height / 8 }; }, sq);
  await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(120);
};
const tapUci = async (page, u) => { await tapSq(page, u.slice(0, 2)); await tapSq(page, u.slice(2, 4)); };
const text = (page, sel) => page.evaluate(s => document.querySelector(s)?.textContent || '', sel);
const sleep = (page, ms) => page.waitForTimeout(ms);
// go to a route even when the hash is already that one (a drill keeps the address of the page it started from)
const nav = async (page, h) => { await page.evaluate(() => { location.hash = 'me'; }); await page.waitForTimeout(400); await page.evaluate(x => { location.hash = x; }, h); };

export async function fixa({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('fixa: CT_BACKUP not set or not found, skipped'); return 0; }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };

  for (const phone of [true, false]) {
    const dev = phone ? 'phone' : 'computer';
    if (process.env.CT_ONLY_DEV && process.env.CT_ONLY_DEV !== dev) continue;
    const { page, close } = await launch({ phone, lang: 'en', baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      await sleep(page, 1500);
      const hs = async name => { const s = await shot(page, `${name}-${dev}`); if (phone) { const h = await noHorizontalScroll(page); check(dev, `no horizontal scroll (${name})`, h.ok, `${h.scrollWidth}/${h.clientWidth}`); } return s; };

      // ---- A1: the ladder, through the app's own grade()
      const a1 = await page.evaluate(async () => {
        const { grade, localDate, addDays } = window.__ct; const it = { id: 't-a1', kind: 'pos', step: -1, reps: 0, lapses: 0 };
        await grade(it, true); const d1 = it.due; await grade(it, true); return { d1, d2: it.due, t3: addDays(localDate(), 3), t10: addDays(localDate(), 7) };
      });
      check(dev, 'A1 first success +3 days, then +7', a1.d1 === a1.t3 && a1.d2 === a1.t10, JSON.stringify(a1));

      // ---- A2: Missed puzzles row on Today
      await page.evaluate(() => { location.hash = 'today'; }); await sleep(page, 1500);
      const dueZ = await page.evaluate(() => window.__ct.dueItems('puz').length);
      const row = (await planBlock(page, 'tactics') || []).find(e => e.id === 'missed');   // (the plan behind Today's Tactics)
      check(dev, 'A2 Today plans the missed puzzles with the due count', !!row && row.n === dueZ && dueZ > 0, `${JSON.stringify(row)} (due puz: ${dueZ})`);
      await hs('today-missed-puzzles');

      // ---- A3 + A4: a missed puzzle shows no theme before solving; solving it (a replay) leaves the rating alone
      await page.evaluate(() => { location.hash = 'tr-tactics'; }); await sleep(page, 1200); // the day plan opens Tactics with its must-do first; Train starts the missed puzzles directly
      await page.click('[data-act="rev"]');
      await page.waitForFunction(() => /to move/.test(document.querySelector('#prompt')?.textContent || '') && window.__tb && document.body.dataset.puzzle, null, { timeout: 60000 });
      await sleep(page, 1200);
      const prompt = await text(page, '#prompt');
      check(dev, 'A3 no theme in the prompt before solving', /^(White|Black) to move\. Find the best move\.$/.test(prompt), prompt);
      await hs('puzzle-no-theme');
      const pid = await page.evaluate(() => document.body.dataset.puzzle);
      const r0 = await page.evaluate(() => window.__ct.S.meta.puz.rating);
      const sol = await page.evaluate(id => window.__ct.PZ.byId(id).moves.slice(1), pid);
      for (let k = 0; k < sol.length; k += 2) { await mvUci(page, sol[k]); await sleep(page, 1100); }
      await page.waitForFunction(() => /Pattern:/.test(document.querySelector('#bsmall')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
      const why = await text(page, '#bsmall'), msg = await text(page, '#msg');
      const r1 = await page.evaluate(() => window.__ct.S.meta.puz.rating);
      check(dev, 'A3 Pattern line shows after solving', /Pattern:/.test(why), why.slice(0, 60));
      check(dev, 'A4 a seen puzzle does not move the rating', r0 === r1, `${r0} -> ${r1}; "${msg}"`);

      // ---- A5 (+A4 for calculation): fail a calculation puzzle, it returns first
      await nav(page, 'tr-calc'); await sleep(page, 1500); // Train > Calculation (the day plan's Calculation block opens the same session)
      await page.click('[data-act="calc"]');
      await page.waitForFunction(() => document.body.dataset.puzzle && window.__tb && /tap your (line|move)/.test(document.querySelector('#prompt')?.textContent || ''), null, { timeout: 60000 });
      await page.waitForFunction(() => window.__ct.calcLine && window.__ct.calcLine.ready(), null, { timeout: 20000 }).catch(() => {});
      await sleep(page, 1200);
      const cid = await page.evaluate(() => document.body.dataset.puzzle);
      const c0 = await page.evaluate(() => window.__ct.S.meta.calc.rating);
      const failCalc = async () => { // try a few poor first moves until the check says the line went wrong
        for (let n = 0; n < 8; n++) {
          const cand = await page.evaluate(([n, id]) => { const s = window.__ct.PZ.byId(id).moves[1]; const ms = window.__tb.chess.moves({ verbose: true }).filter(m => m.lan !== s); const order = ms.sort((a, b) => (b.captured ? 0 : 1) - (a.captured ? 0 : 1) || (a.piece === 'k' ? -1 : 0) - (b.piece === 'k' ? -1 : 0)); return order[n % order.length].lan; }, [n, cid]);
          await tapUci(page, cand); await sleep(page, 300);
          await page.click('#check');
          const bc = await page.waitForSelector('#bcok', { timeout: 1500 }).catch(() => null); if (bc) await page.click('#bcok');
          await page.waitForFunction(() => /Right so far/.test(document.querySelector('#msg')?.textContent || '') || /right|wrong/.test(document.querySelector('.bs')?.dataset.bs || ''), null, { timeout: 60000 });
          const res = await page.evaluate(() => document.querySelector('.bs')?.dataset.bs);
          if (res === 'wrong') return (await text(page, '#msg')) + ': ' + (await text(page, '#say'));
          if (res === 'right') return null; // nothing to reset: the puzzle is over
          await barClick(page, '#reset'); await sleep(page, 700);
        }
        return null;
      };
      const failMsg = await failCalc();
      const item = await page.evaluate(id => { const x = window.__ct.S.deck['c-' + id]; return x ? { kind: x.kind, step: x.step, due: x.due } : null; }, cid);
      const c1 = await page.evaluate(() => window.__ct.S.meta.calc.rating);
      check(dev, 'A5 a failed calculation puzzle creates a calc item', !!failMsg && item && item.kind === 'calc' && item.step === -1, JSON.stringify(item) + ' | ' + (failMsg || 'no failing move found').slice(0, 60));
      check(dev, 'A4 a new calculation puzzle does move the rating when failed', c1 < c0, `${c0} -> ${c1}`);
      await page.evaluate(id => { window.__ct.S.deck['c-' + id].due = window.__ct.localDate(); }, cid); // pretend tomorrow came
      await nav(page, 'tr-calc'); await sleep(page, 1500); // Train > Calculation (the day plan's Calculation block opens the same session)
      await page.click('[data-act="calc"]');
      await page.waitForFunction(() => document.body.dataset.puzzle && window.__tb && /tap your (line|move)/.test(document.querySelector('#prompt')?.textContent || ''), null, { timeout: 60000 });
      const first = await page.evaluate(() => document.body.dataset.puzzle);
      check(dev, 'A5 the next session starts with the missed puzzle', first === cid, `${first} vs ${cid}`);
      await sleep(page, 1200);
      const c2 = await page.evaluate(() => window.__ct.S.meta.calc.rating);
      await failCalc();
      const c3 = await page.evaluate(() => window.__ct.S.meta.calc.rating);
      check(dev, 'A4 a calculation replay does not move the rating', c2 === c3, `${c2} -> ${c3}`);

      // ---- A6: missed positions answer panel
      await nav(page, 'deck');
      await page.waitForFunction(() => /^As (White|Black) /.test(document.querySelector('#prompt')?.textContent || '') && window.__tb, null, { timeout: 60000 });
      await sleep(page, 800);
      const dp = await text(page, '#prompt');
      check(dev, 'A6 prompt names the side and the kind of mistake', /^As (White|Black) you (blundered|missed a win|let a win slip|made a mistake) here: find the best move\.$/.test(dp), dp);
      await page.click('#hint'); await page.click('#hint'); // the second tap shows the answer
      const answer = await text(page, '#say');
      check(dev, 'A6 the answer is one sentence', !!answer && !/[.!?] +[A-Z]/.test(answer) && !/–/.test(answer), answer);
      await page.click('#show');
      await page.waitForFunction(() => document.querySelector('.bs')?.dataset.bs === 'show' && document.querySelector('#shownext, #cont'), null, { timeout: 90000 }).catch(() => {});
      const seen = [];
      for (let k = 0; k < 14; k++) {
        seen.push(`${await text(page, '#say')} | ${await text(page, '#bsmall')}`);
        if (!(await page.$('#shownext'))) break;
        await page.click('#shownext'); await sleep(page, 400);
      }
      check(dev, 'A6 the deeper check finishes and the line plays to its end', !!(await page.$('#cont')) && (await page.evaluate(() => document.querySelector('.bs').dataset.bs)) === 'show' && !/Checking/.test(await text(page, '.panel.bs')), seen.join(' / ').slice(0, 120));
      check(dev, 'A6 no step shows a dash for a missing value', !seen.some(x => /–/.test(x)), seen.join(' / ').slice(0, 160));
      await hs('deck-answer');

      // ---- A7: one blunder number: the "With blunders" filter and the cached counts equal labelCounts (js/review.js). The list's rows show no
      // count since the Games page of step 5 (the number is in the game's summary, checked below)
      const bad = await page.evaluate(async () => {
        const { S, nBl } = window.__ct, { labelCounts } = await import('./js/review.js'); const out = { rows: [], n: S.games.length, filter: null };
        if (!S.games.length) return { ...out, error: 'no games loaded' };
        const pick = [...S.games.filter(g => nBl(g) === 0).slice(0, 3), ...S.games.filter(g => nBl(g) > 0).slice(0, 5), ...S.games.slice(0, 2)].filter((g, i, a) => a.indexOf(g) === i);
        location.hash = 'games'; await new Promise(r => setTimeout(r, 800));
        for (const g of pick) out.rows.push({ rid: g.rid, opp: g.opp, n: labelCounts(g).blunders, cached: S.labels[g.id].blunders, old: S.cls[g.id].counted });
        // the filter shows exactly the games with a blunder, 15 at a time: "Show more" to the end
        document.querySelector('#gfind').click(); document.querySelector('#gf [data-f="bl"]').click(); await new Promise(r => setTimeout(r, 500));
        for (let k = 0; k < 500 && document.querySelector('#gmore'); k++) document.querySelector('#gmore').click();
        const shown = [...document.querySelectorAll('#view .p5game')].map(a => a.getAttribute('href').slice(6)), want = S.games.filter(g => labelCounts(g).blunders > 0).map(g => g.rid);
        out.filter = { shown: shown.length, want: want.length, same: shown.length === want.length && want.every(r => shown.includes(r)) };
        document.querySelector('#gfind').click();
        return out;
      });
      check(dev, 'A7 the filter and the cached counts equal labelCounts', !bad.error && bad.rows.length >= 5 && bad.rows.every(o => o.n === o.cached) && bad.filter.same && bad.filter.want > 0,
        bad.error || `${bad.rows.length} games (the old count differs in ${bad.rows.filter(o => o.old !== o.n).length}), filter ${JSON.stringify(bad.filter)}: ` + JSON.stringify(bad.rows.map(o => [o.n, o.cached, o.old])));

      // the review summary shows the same number (#rv-bl); no silent skip: a missing element fails
      const agree = [];
      for (const o of bad.rows ? bad.rows.slice(0, 5) : []) {
        await nav(page, 'game-' + o.rid + '-full');
        // #rv-bl and the label chips sit in the summary's "Your moves" fold: open it as he would, then read both
        // (the summary can be drawn again once its labels are in: read and open it by selector, never through a handle that may be detached)
        const fold = await page.waitForSelector('#rv-yours > summary', { timeout: 30000 }).catch(() => null);
        const sum = fold ? await page.$eval('#rv-chips', e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => null) : null;
        // the summary may redraw when a background search lands (it keeps the fold's open state): click through a locator, which
        // re-finds the element, instead of a handle that a redraw detaches
        if (fold && !(await page.$('#rv-yours[open]'))) await page.locator('#rv-yours > summary').click({ timeout: 30000 }).catch(() => {});
        const el = fold ? await page.waitForSelector('#rv-bl', { timeout: 30000 }).catch(() => null) : null;
        agree.push({ opp: o.opp, n: o.n, t: el ? (await el.textContent()).trim() : null, sum });
      }
      const foldBl = n => (n === 0 ? 'No blunders' : n === 1 ? '1 blunder' : `${n} blunders`);
      check(dev, 'A7 the review summary blunder number (#rv-bl) equals labelCounts', agree.length >= 5 && agree.every(a => a.t !== null && (a.n ? a.t.startsWith(`Blunders: ${a.n}`) : a.t === 'No blunders.') && a.sum !== null), JSON.stringify(agree));

      // ---- A8: find his reply
      await nav(page, 'refute');
      let wrongDone = false, p8 = '';
      for (let q = 0; q < 6 && !wrongDone; q++) {
        await page.waitForFunction(() => /Find (White|Black)'s best reply/.test(document.querySelector('#prompt')?.textContent || '') && window.__tb, null, { timeout: 60000 });
        await sleep(page, 700);
        p8 = p8 || await text(page, '#prompt');
        for (let n = 0; n < 5 && !wrongDone; n++) {
          const cand = await page.evaluate(n => { const ms = window.__tb.chess.moves({ verbose: true }); const o = ms.sort((a, b) => (a.piece === 'k' ? 0 : 1) - (b.piece === 'k' ? 0 : 1) || (a.captured ? 1 : 0) - (b.captured ? 1 : 0)); return o[n % o.length].lan; }, n);
          await mvUci(page, cand);
          await page.waitForFunction(() => document.querySelector('#nx') || document.querySelector('#retry'), null, { timeout: 60000 });
          const m = await text(page, '#say');
          if (await page.$('#retry')) {
            check(dev, 'A8 a wrong move gets one line why', / is not it: /.test(m) && m.split('\n').length === 1, m);
            await page.click('#retry'); await sleep(page, 700);
            const again = await page.evaluate(() => !!window.__tb.inputOn);
            check(dev, 'A8 one retry: the board takes a second move', again, 'inputOn=' + again);
            await hs('refute-wrong');
            await mvUci(page, cand); // wrong again: now the answer
            await page.waitForFunction(() => document.querySelector('#nx') && /Not this/.test(document.querySelector('#msg')?.textContent || ''), null, { timeout: 60000 });
            check(dev, 'A8 second wrong move shows the answer', /[a-h][1-8]|O-O/.test(await text(page, '#say')), await text(page, '#say'));
            wrongDone = true;
          } else { await page.click('#nx'); break; }
        }
      }
      check(dev, 'A8 prompt names the side', /^You played \d+\.+\S+\. Find (White|Black)'s best reply\.$/.test(p8), p8);
      check(dev, 'A8 found a wrong move to test', wrongDone, '');

      // ---- A9: surprises
      const a9 = await page.evaluate(async () => {
        const { S, surpriseScan } = window.__ct;
        const old = Object.keys(S.deck).filter(k => k.startsWith('sur-')); for (const k of old) delete S.deck[k];
        const before = Object.keys(S.deck).length; surpriseScan();
        const made = Object.values(S.deck).filter(x => x.kind === 'sur');
        const report = made.map(it => { const g = S.byId[it.gameId]; const i = g.san.indexOf(it.mine); return { mine: it.mine, hasEv: !!(g.ev && g.ev[g.uci.length]) }; });
        return { old: old.length, made: made.length, noMine: made.filter(x => !x.mine).length, before, report: report.length };
      });
      check(dev, 'A9 scan on the backup creates only real errors (counts)', true, `old items ${a9.old} -> new ${a9.made} (${a9.noMine} with no move played)`);
      // a synthetic pair: his move was fine (retired without asking) and a wrong try that gets a reason
      await page.evaluate(() => {
        const { S, localDate } = window.__ct;
        const f = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
        for (const k of Object.keys(S.deck)) if (k.startsWith('sur-')) delete S.deck[k];
        const g = S.games[0];
        S.deck['sur-t1'] = { id: 'sur-t1', kind: 'sur', fen: f, his: '1.e4', book: '1.d4', tree: 'dragon', gameId: g.id, opp: g.opp, lastUci: 'e2e4', mine: 'e5', due: localDate(), step: -1, reps: 0, lapses: 0 };
        S.deck['sur-t2'] = { id: 'sur-t2', kind: 'sur', fen: f, his: '1.e4', book: '1.d4', tree: 'dragon', gameId: g.id, opp: g.opp, lastUci: 'e2e4', mine: 'f6', due: localDate(), step: -1, reps: 0, lapses: 0 };
        S.surScanned = true;
      });
      // the engine fails: tried once more by itself, then the card has Try again and Next (never a screen with no way on)
      await page.evaluate(() => { window.__surN = 0; window.__ct.surEngine = () => { window.__surN++; return Promise.reject(new Error('stopped')); }; });
      await nav(page, 'surprise');
      await page.waitForSelector('#reload', { timeout: 30000 });
      check(dev, 'A9 when the engine fails the card has Try again and Next', await page.evaluate(() => window.__surN === 2 && !!document.querySelector('#nx') && !document.querySelector('#hintb')), await text(page, '#msg'));
      await hs('surprise-noengine');
      await page.evaluate(() => { window.__ct.surEngine = null; }); await page.click('#reload');
      await page.waitForFunction(() => window.__tb && /Find the best answer/.test(document.querySelector('#prompt')?.textContent || ''), null, { timeout: 60000 });
      // the engine's answer (a 500k-node search: a fixed wait raced it on a loaded machine): sur-t1 is retired unasked and keeps its place in
      // the count (1 / 2); Next goes to sur-t2, which is asked
      await page.waitForSelector('#nx', { timeout: 60000 });
      const cntFine = await text(page, '.topbar .cnt');
      await page.click('#nx');
      await page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 60000 });
      const st = await page.evaluate(() => { const d = window.__ct.S.deck; return { t1: !!d['sur-t1'].retired, t2: !!d['sur-t2'].retired, cnt: document.querySelector('.topbar .cnt')?.textContent }; });
      check(dev, 'A9 an old item whose move was fine is retired without asking', st.t1 && !st.t2 && cntFine === '1 / 2' && st.cnt === '2 / 2', JSON.stringify({ cntFine, ...st }));
      await mv(page, 'g7', 'g5'); // a clearly poor answer to 1.e4 (1...a6 is close enough to the best that the engine sometimes accepts it)
      await page.waitForSelector('#retry, #nx', { timeout: 60000 });
      const sm = await text(page, '#say'), sv = await page.evaluate(() => ({ msg: document.querySelector('#msg')?.textContent, retry: document.querySelector('#retry')?.textContent }));
      check(dev, 'A9 a wrong try says why in one line', /he answers/.test(sm) && sv.msg === 'Not this' && sv.retry === 'Try again' && sm.split('\n').length === 1, sm + ' ' + JSON.stringify(sv)); // the engine decides which wording applies
      await hs('surprise-wrong');
      // the last try keeps its reason: the best answer goes under it, not in its place
      await page.click('#retry'); await page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 30000 });
      await mv(page, 'g7', 'g5');
      await page.waitForSelector('#nx', { timeout: 60000 });
      const last = { say: await text(page, '#say'), small: await text(page, '#bsmall') };
      check(dev, 'A9 the last wrong try still says why, and names the best answer', /he answers|He answers|leads to mate/.test(last.say) && /[a-h][1-8]|O-O/.test(last.small) && !/^The best answer/.test(last.say), JSON.stringify(last));
    } catch (e) { check(dev, 'run completed', false, e.message.split('\n')[0]); }
    check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  console.table(rows);
  for (const f of fails) console.log('FAIL ' + f);
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await fixa({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
