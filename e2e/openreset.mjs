// Starting openings over (js/openreset.js) on a backup (CT_BACKUP, memory mode), phone and the wide computer, English and Hebrew: the row under
// More, the sheet, what goes to zero and what does not, a device that still has the old progress, a line learned again on the other device, the
// day's new moves, a line learned before the reset taught as a new one, the menu's "I remember it" (from memory: clean is enough; a slip: the
// three steps), Undo and Bring back.
//   CT_BACKUP=... CT_E2E=openreset node e2e/run.mjs   (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves the screens)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, visibleEnglish, opponentNames } from './helpers.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en'], ['wide-he', false, 'he']];
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function openreset({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + String(extra).replace(/\n/g, ' | ').slice(0, 400)}`); };
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('openreset: CT_BACKUP is not set'); return 1; }
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS;
  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en', { page, close } = await launch({ phone, wide: !phone, lang, baseURL: url, browser }), errs = errors(page), ign = [...opponentNames(), 'chess.com', 'lichess'];
    const go = async (h, ms = 900) => { await page.evaluate(() => { location.hash = 'today'; }); await sleep(350); await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
    const tap = async sel => { await page.waitForSelector(sel, { timeout: 8000 }); await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(150); if (phone) await page.tap(sel); else await page.click(sel); };
    const snap = async (name, fullPage = false) => { if (shots) await page.screenshot({ path: `${shots}/openreset-${dev}-${name}.png`, fullPage }); };
    const more = async () => { if (!(await page.$eval('#opmore', d => d.open))) { await tap('#opmore > summary'); await sleep(300); } };
    const noEnglish = async (what, root) => { if (en) return; const left = (await visibleEnglish(page, ign, root)).filter(x => !/^[\w-]+$/.test(x)); check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6))); };
    // per tree: lines learned, cards, lines known before and still to learn again
    // (off, offCards: the lines of an opening that is switched off and the cards they use: the Alapin)
    const state = () => page.evaluate(() => { const c = window.__ct; return Object.fromEntries(c.allTrees().filter(t => !t.prep).map(t => { const own = t.parked ? c.CD.buildRegistry({ key: t.key, side: t.side, P: t.parked }).cards : new Map(), ids = Object.keys(c.cardsOf(t)); return [t.key, { lines: t.P.filter(c.pieceItem).length, cards: ids.filter(id => !own.has(id)).length, old: c.oldLeft(t), reset: !!c.resetOf(t), off: (t.parked || []).filter(c.pieceItem).length, offCards: ids.filter(id => own.has(id)).length }]; })); });
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      await page.evaluate(async () => { window.__Chess = (await import('/lib/chess.js')).Chess; });
      // a second opening with learned lines (the backup may have one only), and what of the backup's lines no opening has any more
      console.log('     lines in the backup, and those in today\'s openings:', await page.evaluate(() => { const c = window.__ct, it = Object.values(c.S.deck).filter(x => x.kind === 'caro2'); return `${it.length}, ${it.filter(x => c.allTrees().some(t => [...t.P, ...(t.parked || [])].some(P => P.id === x.piece))).length}`; }));
      await page.evaluate(() => { const c = window.__ct, T = c.allTrees().find(t => !t.prep && !['white', 'najdorf'].includes(t.key) && !t.P.some(c.pieceItem)); if (!T) return; for (const P of T.P.slice(0, 4)) c.S.deck['k-' + P.id] = { id: 'k-' + P.id, kind: 'caro2', piece: P.id, due: c.localDate ? c.localDate() : '2026-12-01', step: 1, reps: 2, lapses: 0, learnedAt: Date.now() - 40 * 864e5, last: Date.now() - 5 * 864e5 }; c.S.meta.cardsV = 0; c.ensureCards(); });
      await go('openings');
      const s0 = await state(), keys = Object.keys(s0).filter(k => s0[k].lines), lim0 = await page.evaluate(() => window.__ct.dayLimit());
      check(`${dev} the backup has two openings with learned lines`, keys.length >= 2, JSON.stringify(s0));
      const sur0 = await page.evaluate(() => Object.values(window.__ct.S.deck).filter(x => x.kind !== 'caro2' && x.kind !== 'opundo').length);
      const saved = await page.evaluate(() => { const c = window.__ct; return JSON.parse(JSON.stringify({ deck: Object.values(c.S.deck), cards: c.S.cards, meta: c.S.meta })); });

      // 1. the row and the sheet
      await more(); await tap('#opreset'); await sleep(300);
      const sh = await page.evaluate(() => { const s = document.querySelector('#orsheet'), b = s.querySelector('#orgo').getBoundingClientRect(); return { rows: [...s.querySelectorAll('[data-or]')].map(x => [x.dataset.or, x.checked]), role: s.getAttribute('role'), side: s.querySelector('.sheet').scrollWidth > s.querySelector('.sheet').clientWidth + 1, go: b.height, dir: getComputedStyle(s.querySelector('.sheet')).direction }; });
      check(`${dev} the sheet lists the openings with progress, all ticked`, sh.role === 'dialog' && sh.rows.length === keys.length && sh.rows.every(r => r[1] && keys.includes(r[0])) && !sh.side && sh.go >= 44 && sh.dir === (en ? 'ltr' : 'rtl'), JSON.stringify(sh));
      await snap('sheet'); await noEnglish('the sheet', '#orsheet');
      if (keys.includes('white')) { // the switched-off lines are not counted there
        const w = await page.evaluate(() => { const T = window.__ct.TREES.white; return { text: document.querySelector('#orsheet [data-or="white"]').closest('label').innerText, on: T.P.length, off: (T.parked || []).length }; });
        check(`${dev} the sheet counts White without the switched-off lines`, w.off > 0 && w.text.includes(String(w.on)) && !w.text.includes(String(w.on + w.off)), JSON.stringify(w));
      }
      await page.keyboard.press('Escape'); await sleep(200);
      check(`${dev} Esc closes it and nothing changed`, !(await page.$('#orsheet')) && JSON.stringify(await state()) === JSON.stringify(s0));
      await tap('#opreset'); await sleep(200);
      for (const k of keys) await tap(`[data-or="${k}"]`);
      check(`${dev} nothing ticked: the button is off`, await page.$eval('#orgo', b => b.disabled));
      const K = keys.includes('white') ? 'white' : keys[0]; await tap(`[data-or="${K}"]`); await tap('#orgo'); await sleep(500);

      // 2. what went, what stayed
      const s1 = await state();
      check(`${dev} the picked opening is at zero`, s1[K].lines === 0 && s1[K].cards === 0 && s1[K].reset && s1[K].old === s0[K].lines, JSON.stringify(s1[K]));
      check(`${dev} the others are as they were`, Object.keys(s0).filter(k => k !== K).every(k => JSON.stringify(s0[k]) === JSON.stringify(s1[k])), JSON.stringify(s1));
      check(`${dev} surprises and the rest of the deck are as they were`, sur0 === await page.evaluate(() => Object.values(window.__ct.S.deck).filter(x => x.kind !== 'caro2' && x.kind !== 'opundo').length));
      const lim = await page.evaluate(k => { const c = window.__ct, d = c.daily(), was = d.dueAt0; d.dueAt0 = 0; const b = c.treeBudget(c.TREES[k]); d.dueAt0 = was; return { day: c.dayLimit(), set: c.S.meta.newMoves || 25, cap: b.usual }; }, K); // (dueAt0 0: a morning with nothing due, so no pile halves the limit)
      check(`${dev} the day's limit is the setting, and the young-opening cap is off while old lines are left`, lim.day === lim0 && lim.day === lim.set && lim.cap === lim.set && lim.set > 10, JSON.stringify(lim));
      check(`${dev} the notice with Undo is on the page`, !!(await page.$('#opjust #opundo'))); await page.evaluate(() => scrollTo(0, 0)); await snap('after'); await noEnglish('the page after', '#view');
      await page.evaluate(() => window.__ct.ensureCards());
      check(`${dev} loading again does not bring the cards back`, (await state())[K].cards === 0);

      // 3. the server still has the old progress (another device wrote it after the reset): it does not come back, and it is not deleted there
      await page.evaluate(sv => { const c = window.__ct, st = sv.deck.map(d => ({ ...d, last: Date.now() + 5000 })); c.mergeServer({ meta: { ...sv.meta }, games: [], reviews: [], deck: [...st, ...Object.entries(sv.cards).map(([k, m]) => c.store.packCards(k, m))] }); }, saved);
      check(`${dev} a device with the old progress does not bring it back`, JSON.stringify((await state())[K]) === JSON.stringify(s1[K]), JSON.stringify(await state()));
      // and a line learned again there does come in, though this device deleted its old item
      const again = await page.evaluate(([sv, k]) => { const c = window.__ct, T = c.TREES[k], P = T.P[0], now = Date.now() + 1000; c.mergeServer({ meta: sv.meta, games: [], reviews: [], deck: [{ id: 'k-' + P.id, kind: 'caro2', piece: P.id, due: '2030-01-01', step: -1, reps: 0, lapses: 0, learnedAt: now }] }); const ok = !!c.pieceItem(P); delete c.S.deck['k-' + P.id]; return ok; }, [saved, K]);
      check(`${dev} a line learned again on the other device comes in`, again);

      if (K === 'white') {
        const off = () => page.evaluate(() => { const c = window.__ct, T = c.TREES.white, L = T.alapin, own = c.CD.buildRegistry({ key: 'white', side: 'w', P: L }).cards; return { lines: L.filter(c.pieceItem).length, cards: Object.keys(c.cardsOf(T)).filter(id => own.has(id)).length, on: !T.parked }; });
        const flip = async () => { await go('openings'); await more(); await tap('#alapinsw'); await sleep(500); };
        const before = await off();
        check(`${dev} the switched-off opening kept its lines and cards`, s0[K].off >= 2 && s1[K].off === s0[K].off && s1[K].offCards === s0[K].offCards && !before.on, JSON.stringify([s0[K], s1[K]]));
        // switched on again, and the old progress arriving from the other device: still there
        await flip();
        await page.evaluate(sv => { const c = window.__ct; c.mergeServer({ meta: { ...c.S.meta }, games: [], reviews: [], deck: [...sv.deck, ...Object.entries(sv.cards).map(([k, m]) => c.store.packCards(k, m))] }); }, saved);
        const after = await off();
        check(`${dev} switched on again and merged, they are still there`, after.on && after.lines === before.lines && after.cards >= before.cards, JSON.stringify([before, after]));
        await flip();
        // a move White shares with a taught line of the switched-off opening stays, and may still be due: only such moves are. Reviewed here (dated on), before a new line
        const left = await page.evaluate(() => { const c = window.__ct, T = c.TREES.white, own = c.CD.buildRegistry({ key: 'white', side: 'w', P: T.parked }).cards, due = c.treeDue(T); for (const id of due) c.cardsOf(T)[id].due = '2030-01-01'; return { due: due.length, other: due.filter(id => !own.has(id)).length }; });
        check(`${dev} what White still has due is shared with the switched-off opening`, left.other === 0 && left.due <= 3, JSON.stringify(left));
      }

      // 4. a line learned before the reset is taught as a new one; only "I remember it" in the line's menu (the guided step) asks it from memory
      const open = id => page.evaluate(([k, x]) => { const c = window.__ct; c.startLearn(c.TREES[k].P.find(P => P.id === x)); }, [K, id]);
      const ready = () => page.waitForFunction(() => { const l = window.__ct.line, on = l && l.k() < l.moves.length && window.__tb.inputOn; return document.querySelector('#qopts') || document.querySelector('#qnext') || (on && (document.querySelector('#hint') || l.round() === 'guided')); }, null, { timeout: 30000 });
      // one step of the line: answers the question, plays the move, or (slip) a wrong one first. It stops at the plan, or when
      // the lesson has gone on by itself to the round `until`
      const drive = async (slip, until = null) => {
        for (let i = 0; i < 120; i++) {
          await ready(); await sleep(120);
          const at = await page.evaluate(r => (document.querySelector('#qopts[data-plan]') ? 'plan' : r && window.__ct.line.round() === r ? 'round' : document.querySelector('#qnext') ? 'next' : document.querySelector('#qopts') ? 'quiz' : 'move'), until);
          if (at === 'plan' || at === 'round') return at;
          if (at === 'next') { await page.evaluate(() => document.querySelector('#qnext').click()); continue; }
          if (at === 'quiz') { await page.evaluate(() => document.querySelector('#qopts button:not([hidden])').click()); await sleep(150); continue; }
          if (slip && await page.$('#hint')) { slip = false; await page.evaluate(() => document.querySelector('#hint').click()); }
          await page.evaluate(() => { const l = window.__ct.line, c = new window.__Chess(); for (let j = 0; j < l.k(); j++) c.move(l.moves[j]); const m = c.move(l.moves[l.k()]); window.__tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }); });
          await sleep(250);
        }
        return 'stuck';
      };
      const finishPlan = async () => {
        for (let i = 0; i < 8 && !(await page.$('#nx')); i++) { await sleep(250); await page.evaluate(() => (document.querySelector('#qnext') || document.querySelector('#qopts button:not([hidden])'))?.click()); }
      };
      const at = () => page.evaluate(() => { const l = window.__ct.line, b = document.querySelector('#irem'); return { id: l.id, round: l.round(), phase: (document.querySelector('#phase')?.textContent || '').replace(/[⁦-⁩]/g, '').trim(), item: !!b && !b.hidden, green: !!document.querySelector('#msg')?.textContent.trim() }; });
      const STEP1 = en ? 'Step 1 of 3: learn it.' : 'שלב 1 מתוך 3: תלמד את זה.';
      const MEMORY = en ? 'You learned this line before: play it from memory.' : 'למדת את הווריאנט הזה בעבר. תשחק אותו מהזיכרון.';
      const guided = x => x.round === 'guided' && x.phase === STEP1;
      const oldIds = new Set(saved.deck.filter(d => d.kind === 'caro2').map(d => d.piece));
      // the next line, among those learned before the reset: the app's own next line can be a new one (a line his last days' games left comes
      // first, so on the clock the same backup gives another line)
      const nextId = () => page.evaluate(([k, old]) => { const c = window.__ct, T = c.TREES[k], n = c.treeNext(T).id; return old.includes(n) ? n : (T.P.find(P => old.includes(P.id) && !c.pieceItem(P) && (P.requires || []).every(r => c.pieceItem(T.P.find(x => x.id === r)))) || { id: n }).id; }, [K, [...oldIds]]);

      // a line never learned: no such item
      const never = await page.evaluate(([k, old]) => window.__ct.TREES[k].P.find(P => !old.includes(P.id))?.id, [K, [...oldIds]]);
      check(`${dev} the tree has a line never learned`, !!never);
      await open(never); await ready(); await sleep(200);
      const n0 = await at();
      check(`${dev} a line never learned starts at step 1, with no "I remember it" in its menu`, n0.id === never && guided(n0) && !(await page.$('#irem')), JSON.stringify(n0));

      // a line learned before: step 1, and the item
      await go('openings'); const A = await nextId(); await open(A); await ready(); await sleep(200);
      const a0 = await at();
      check(`${dev} a line learned before the reset starts at step 1, guided`, oldIds.has(A) && guided(a0) && a0.green, JSON.stringify(a0)); await snap('step1'); await noEnglish('step 1 of an old line', '#view');
      await tap('.topbar .tmb'); await sleep(250);
      const h = await page.evaluate(() => { const b = document.querySelector('#irem'); return b ? { h: b.getBoundingClientRect().height, text: b.textContent.trim(), cut: b.scrollWidth - b.clientWidth } : null; });
      check(`${dev} its menu has "I remember it"`, !!h && h.h >= 40 && h.cut <= 0 && h.text === (en ? 'I remember it: play it from memory' : 'אני זוכר אותו: שחק מהזיכרון'), JSON.stringify(h)); await snap('menu'); await noEnglish('the menu', '.topbar .tsheet');
      await tap('#irem'); await sleep(300); await ready();
      const a1 = await at();
      check(`${dev} the item asks it from memory, and is gone`, a1.id === A && a1.round === 'memory' && a1.phase === MEMORY && !a1.item && !!(await page.$('#hint')), JSON.stringify(a1)); await snap('memory'); await noEnglish('the line from memory', '#view');
      const e1 = await drive(true, 'guided'), a2 = await at();
      check(`${dev} after a slip it goes back to step 1`, e1 === 'round' && guided(a2) && !a2.item, JSON.stringify([e1, a2])); await snap('slip'); await noEnglish('after a slip', '#view');

      // remembered: one clean run is enough
      await go('openings'); await open(A); await ready(); await sleep(200);
      await tap('.topbar .tmb'); await sleep(250); await tap('#irem'); await sleep(300);
      const e2 = await drive(false); check(`${dev} one clean run from memory is enough`, e2 === 'plan', e2); await snap('plan'); await noEnglish('the plan', '#view');
      await finishPlan();
      const s2 = await state(); check(`${dev} the line is learned, with cards, and one less is left`, s2[K].lines === 1 && s2[K].cards > 0 && s2[K].old === s1[K].old - 1, JSON.stringify(s2[K]));

      // without the item: the guided step, then one clean run from memory, then the plan
      await go('openings'); const B = await nextId(); await open(B); await ready();
      const e3 = await drive(false, 'memory'), b1 = await at();
      check(`${dev} another old line: the guided step goes on to memory by itself, with no item there`, oldIds.has(B) && e3 === 'round' && b1.round === 'memory' && !b1.item, JSON.stringify([e3, b1]));
      const e4 = await drive(false); check(`${dev} one clean run, then the plan`, e4 === 'plan', e4);
      await finishPlan();
      check(`${dev} both lines are learned`, (await state())[K].lines === 2);

      // 5. Bring back (the sheet), then a reset from the opening's own page and Undo
      await go('openings'); await more(); await tap('#opreset'); await sleep(300); await snap('sheet-back'); await noEnglish('the sheet with Bring back', '#orsheet');
      await tap(`[data-orback="${K}"]`); await sleep(500);
      const s3 = await state(); check(`${dev} Bring back gives the old lines and cards back`, s3[K].lines === s0[K].lines && s3[K].cards >= s0[K].cards && !s3[K].reset && !s3[K].old, JSON.stringify([s0[K], s3[K]]));
      check(`${dev} the usual number of new moves again, and no kept copy`, (await page.evaluate(() => [window.__ct.dayLimit(), Object.values(window.__ct.S.deck).filter(x => x.kind === 'opundo').length].join())) === `${lim0},0`);
      await go(await page.evaluate(k => window.__ct.TREES[k].route, K)); await more(); await tap('#opreset'); await sleep(200);
      check(`${dev} from an opening's page only that opening is ticked`, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-or]')].filter(x => x.checked).map(x => x.dataset.or))) === JSON.stringify([K]));
      await tap('#orgo'); await sleep(500); await page.evaluate(() => scrollTo(0, 0)); await snap('tree-after'); await noEnglish('the opening after', '#view');
      check(`${dev} its page is at zero, with Undo`, (await state())[K].lines === 0 && !!(await page.$('#opundo')));
      await tap('#opundo'); await sleep(500);
      const s4 = await state(); check(`${dev} Undo gives it all back`, JSON.stringify(s4[K]) === JSON.stringify(s3[K]) && !(await page.$('#opundo')), JSON.stringify(s4[K]));
      if (K === 'white') { // a reset that did take the switched-off lines (made with them on, or by an older version): Undo gives them back
        const flip = async () => { await go('openings'); await more(); await tap('#alapinsw'); await sleep(500); };
        const had = () => page.evaluate(() => window.__ct.TREES.white.alapin.filter(window.__ct.pieceItem).length);
        const n0 = await had(); await flip(); await page.evaluate(() => window.__ct.startOver(['white'])); await sleep(400); await flip();
        const n1 = await had(); await page.evaluate(() => window.__ct.bringBack(['white'])); await sleep(400);
        const n2 = await had();
        check(`${dev} Undo of a reset that took them gives them back`, n0 >= 2 && n1 === 0 && n2 === n0, JSON.stringify([n0, n1, n2]));
      }
      check(`${dev} no errors`, !errs.list.length, JSON.stringify(errs.list.slice(0, 3)));
    } catch (e) { check(`${dev} ran to the end`, false, e.stack || e); await snap('crash'); }
    await close();
  }
  return fails;
}
