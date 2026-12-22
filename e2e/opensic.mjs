// The Open Sicilian is his White against 1...c5 (js/najdorf.js, 2026-12-22), in place of the Alapin. On Or's profile (CT_BACKUP when it is there),
// phone and computer, English and Hebrew: the Openings page, the tree and line screens, learning the Accelerated Dragon line, its cards in the plan,
// and the Alapin: nothing from it is due or new, its progress is kept, and the switch on its card puts it back.
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { NPIECES } from '../js/najdorf.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, hash, ms = 1300) => { await page.evaluate(h => { location.hash = h; }, hash); await sleep(ms); };

// learn the line on the screen (guided, from memory, the plan) by playing the moves of the piece itself
async function learn(page, id, onBoard) {
  // the line's own moves by position: what to play on whatever board the lesson shows
  const at = {}, c = new Chess(), pos = f => f.split(' ').slice(0, 3).join(' ');
  for (const san of NPIECES.find(p => p.id === id).moves.split(' ')) { const k = pos(c.fen()), m = c.move(san); at[k] ||= { from: m.from, to: m.to }; }
  let seen = false;
  for (let i = 0; i < 160; i++) {
    if (await page.$('#nx')) return true;
    if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(120); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(250); continue; }
    if (await page.$('#pq')) { await page.click('#pq'); await sleep(250); continue; }
    if (await page.$('#go2')) { await page.click('#go2'); await sleep(250); continue; }
    const fen = await page.evaluate(() => window.__tb && window.__tb.inputOn ? window.__tb.fen() : null), mv = fen && at[pos(fen)];
    if (mv) {
      if (!seen) { seen = true; if (onBoard) await onBoard(); }
      await page.evaluate(m => window.__tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }), mv); await sleep(450); continue;
    }
    await sleep(250);
  }
  return false;
}

export async function opensic({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('   (no CT_BACKUP: the fresh dev profile is used, without his Alapin progress)');

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const en = lang === 'en', where = `${phone ? 'phone' : 'computer'}-${lang}`;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    const noEnglish = async what => { if (en) return; await sleep(500); const left = (await visibleEnglish(page, opponentNames())).filter(x => !/^[\w-]+$/.test(x)); check(`${where} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6))); };
    const openMore = async () => { await page.evaluate(() => { const d = document.querySelector('#opmore'); if (d && !d.open) d.querySelector('summary').click(); }); await sleep(300); };
    const noScroll = async what => { if (!phone) return; const s = await noHorizontalScroll(page); check(`${where} ${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };
    try {
      await openApp(page, 'today');
      if (backup) await loadBackup(page, backup);
      await go(page, 'openings');

      // 1. the Openings page: the Open Sicilian a chapter of his White, the Alapin switched off with its progress (under "More")
      await openMore();
      const op = await page.evaluate(() => ({ row: !!document.querySelector('#oprows a[data-tree="najdorf"]'), white: !!document.querySelector('#oprows a[data-tree="white"]'), prep: !!document.querySelector('#prephead'),
        al: document.querySelector('#alapin')?.innerText || '', sw: document.querySelector('#alapinsw')?.getAttribute('aria-checked'),
        plan: __ct.planTrees().map(T => T.key), marks: Object.keys(__ct.S.deck).filter(k => k.startsWith('k-w-al-')).sort() }));
      await go(page, 'white');
      await openMore();
      const inW = await page.evaluate(() => ({ chapter: document.querySelector('#view details[data-ch="najdorf"] summary b')?.textContent || '', facts: [...document.querySelectorAll('#view .opfacts')].map(p => p.textContent).join(' / ') }));
      check(`${where}: the Open Sicilian is part of his White opening, not a card of its own and not a prep`, !op.row && op.white && !op.prep && op.plan.includes('najdorf') && op.plan.includes('white') && !!inW.chapter && (!en || (/Open Sicilian/.test(inW.chapter) && /Open Sicilian\s*you play White/.test(inW.facts))), JSON.stringify({ op, inW }).slice(0, 300));
      await go(page, 'openings'); await openMore();
      check(`${where}: the Alapin has its own card, switched off`, op.sw === 'false' && (!en || /The Alapin \(2\.c3\)[\s\S]*Off/i.test(op.al)), op.al.replace(/\n/g, ' / '));
      if (backup) check(`${where}: his Alapin progress is there (${op.marks.length} lines)`, op.marks.length >= 7, JSON.stringify(op.marks));
      await noEnglish('Openings'); await noScroll('Openings');
      if (phone) { await page.evaluate(() => document.querySelector('#alapin').scrollIntoView({ block: 'center' })); await sleep(400); await shot(page, `opensic-openings-${where}`); }

      // 2. nothing from the Alapin today: make every White card due, then count
      const al = await page.evaluate(() => {
        const W = __ct.TREES.white, today = __ct.nowCtx().today;
        const only = () => { const a = __ct.CD.buildRegistry({ key: 'white', P: W.alapin, side: 'w' }), rest = __ct.CD.buildRegistry({ key: 'white', P: W.alapin && W.P.filter(p => !/^w-al-/.test(p.id)), side: 'w' }); return [...a.cards.keys()].filter(id => !rest.cards.has(id)); };
        const ids = only(), cards = __ct.cardsOf(W);
        // (a fresh dev profile has no Alapin progress: learn its first line's cards, so there is something to keep quiet)
        if (!ids.some(id => cards[id])) { const P = W.alapin[0], made = __ct.CD.learnPiece({ reg: __ct.CD.buildRegistry({ key: 'white', P: W.alapin, side: 'w' }), cards, P, ...__ct.nowCtx() }); __ct.S.deck['k-' + P.id] = { id: 'k-' + P.id, kind: 'caro2', piece: P.id, due: today, step: -1, reps: 0, lapses: 0, learnedAt: Date.now() }; void made; }
        for (const c of Object.values(cards)) { c.due = today; delete c.at; }
        const mine = ids.filter(id => cards[id]);
        return { n: mine.length, due: __ct.treeDue(W).filter(id => ids.includes(id)).length, next: __ct.treeNext(W)?.id || '', kept: JSON.stringify(mine.map(id => [id, cards[id]])), ids: mine };
      });
      check(`${where}: ${al.n} Alapin cards are due by date, none is asked, and the next new White line is not an Alapin one (${al.next || 'none'})`, al.n > 0 && al.due === 0 && !/^w-al-/.test(al.next), JSON.stringify({ n: al.n, due: al.due, next: al.next }));
      await go(page, 'today', 1800);
      const plan = await page.evaluate(ids => ({ n: (__ct.lastPlan.blocks.find(b => b.id === 'openings')?.entries.find(e => e.id === 'cards') || {}).n || 0, all: __ct.allDueN(), due: __ct.planTrees().flatMap(T => __ct.treeDue(T)).filter(id => ids.includes(id)).length }), al.ids);
      check(`${where}: today's openings have ${plan.all} due moves, none of them from the Alapin`, plan.due === 0, JSON.stringify(plan));
      const first = await page.evaluate(() => { const e = __ct.lastPlan.blocks.find(b => b.id === 'openings')?.entries.find(e => e.id === 'new'); return e ? { tree: e.tree, n: e.n } : null; });
      check(`${where}: today's new moves come from the Open Sicilian first`, !!first && first.tree === 'najdorf' && first.n > 0, JSON.stringify(first));
      const after = await page.evaluate(ids => JSON.stringify(ids.map(id => [id, __ct.cardsOf(__ct.TREES.white)[id]])), al.ids);
      check(`${where}: the Alapin cards are as they were`, after === al.kept);

      // 3. the tree and line screens
      await go(page, 'najdorf');
      const tr = await page.evaluate(() => { const ch = document.querySelector('#view details[data-ch="najdorf"]'); return { title: ch?.querySelector('summary b')?.textContent || '', open: !!ch?.open, groups: [...(ch?.querySelectorAll('h3') || [])].map(b => b.textContent), rows: ch?.querySelectorAll('a[data-p]').length || 0 }; });
      check(`${where}: #najdorf opens White with that chapter open: its groups and ${tr.rows} lines`, tr.open && tr.groups.length >= 6 && tr.rows >= 25 && tr.rows <= 37 && (!en || /Open Sicilian/.test(tr.title)), JSON.stringify(tr));
      await noEnglish('tree'); await noScroll('tree');
      if (phone) await shot(page, `opensic-tree-${where}`);

      // 4. learn the Accelerated Dragon line
      const before = await page.evaluate(() => ({ learned: !!__ct.S.deck['k-nj-acc'], cards: Object.keys(__ct.cardsOf(__ct.TREES.najdorf)).length }));
      await page.click('#view a[data-p="nj-acc"]'); await sleep(1200);
      if (before.learned) check(`${where}: the Dragon line was already learned in this profile`, false);
      let lessonShot = false;
      const done = await learn(page, 'nj-acc', async () => { if (phone) { await noEnglish('lesson'); await noScroll('lesson'); await shot(page, `opensic-learn-${where}`); lessonShot = true; } });
      const made = await page.evaluate(() => ({ learned: !!__ct.S.deck['k-nj-acc'], cards: Object.keys(__ct.cardsOf(__ct.TREES.najdorf)).length }));
      check(`${where}: the Accelerated Dragon line is learned, ${made.cards - before.cards} new cards`, done && made.learned && made.cards - before.cards >= 7, JSON.stringify({ before, made, lessonShot }));
      await noEnglish('lesson end');

      // 5. its line screen, and the trap from his game
      await go(page, 'najline-nj-acc', 1500);
      await page.click('#lmore > summary'); await sleep(400); // (the plan, the wrong moves and the trap sit behind "More")
      const ln = await page.evaluate(() => ({ moves: document.querySelector('.linemoves')?.textContent || '', plan: document.querySelector('.helpbox')?.innerText || '', board: !!document.querySelector('#b'), wrong: document.querySelectorAll('[data-w]').length, trap: !!document.querySelector('#trap') }));
      check(`${where}: the line screen shows the line, its plan, the wrong moves and the trap`, ln.moves.startsWith('1.e4 c5 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4 g6') && ln.board && ln.wrong >= 1 && ln.plan.length > 40 && ln.trap, JSON.stringify(ln).slice(0, 260));
      await noEnglish('line'); await noScroll('line');
      if (phone) { await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await shot(page, `opensic-line-${where}`); await page.evaluate(() => document.querySelector('#trap').scrollIntoView({ block: 'center' })); await sleep(500); await shot(page, `opensic-trap-${where}`); }

      // 6. the switch: the Alapin back in the plan, and off again, its progress intact
      await go(page, 'openings'); await openMore();
      await page.click('#alapinsw'); await sleep(900);
      const on = await page.evaluate(ids => ({ sw: document.querySelector('#alapinsw').getAttribute('aria-checked'), due: __ct.treeDue(__ct.TREES.white).filter(id => ids.includes(id)).length, lines: __ct.TREES.white.P.filter(p => /^w-al-/.test(p.id)).length, meta: __ct.S.meta.alapinOn }), al.ids);
      check(`${where}: switched on, its ${on.due} due moves are back`, on.sw === 'true' && on.meta === true && on.due === al.n && on.lines > 0, JSON.stringify(on));
      await noEnglish('Alapin on');
      await page.click('#alapinsw'); await sleep(900);
      const off = await page.evaluate(ids => ({ sw: document.querySelector('#alapinsw').getAttribute('aria-checked'), due: __ct.treeDue(__ct.TREES.white).filter(id => ids.includes(id)).length, kept: JSON.stringify(ids.map(id => [id, __ct.cardsOf(__ct.TREES.white)[id]])) }), al.ids);
      check(`${where}: switched off again, nothing is due and nothing changed`, off.sw === 'false' && off.due === 0 && off.kept === al.kept, JSON.stringify({ sw: off.sw, due: off.due }));
      // the Alapin lines can still be opened from the tree page
      await go(page, 'white'); await openMore();
      const parked = await page.evaluate(() => ({ rows: document.querySelectorAll('#parked a.item').length, open: document.querySelector('#parked')?.open }));
      check(`${where}: its ${parked.rows} lines are still on the White page, folded away`, parked.rows >= 7 && parked.open === false, JSON.stringify(parked));
      await page.click('#parked summary'); await sleep(300);
      await noEnglish('White page'); if (phone) await shot(page, `opensic-parked-${where}`);
      await page.click('#parked a.item'); await sleep(1200);
      check(`${where}: an Alapin line opens and says it is switched off`, await page.evaluate(() => !!document.querySelector('#parkednote')));
      await noEnglish('Alapin line');
      check(`${where}: no console errors`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(`${where}: ran`, false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}
