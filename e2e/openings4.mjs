// The new Openings pages (docs/specs/2026-12-22-ui-plan.md, step 4) on the owner's profile (CT_BACKUP, memory mode), his own repertoire and the
// starter one, phone and the 3440 computer, English and Hebrew: the tab, one page per opening with the Open Sicilian as a chapter of White,
// the line page, the one surprise that may follow a line (skipped, answered, 3 a day), play it out, every old address, Next opponent, and
// the plan's rules on each page. Looking changes no card and no progress.
//   CT_BACKUP=... CT_E2E=openings4 node e2e/run.mjs   (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves every screen)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, visibleEnglish, opponentNames, barClick } from './helpers.mjs';
import { measure } from './uirules.mjs';
import { mock, USER } from './prep.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en'], ['wide-he', false, 'he']];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// a tab-style page (.t2): screens, actions, main and quiet buttons, text sizes, sideways scroll
const measureT2 = page => page.evaluate(() => {
  const view = document.querySelector('#view'), root = view.querySelector('.t2');
  const vis = e => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
  const scale = parseFloat(getComputedStyle(root || view).getPropertyValue('--desk-scale')) || 1;
  const sizes = new Set(), bad = [], walk = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement;
    if (!n.textContent.trim() || el.closest('svg') || !vis(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize); sizes.add(Math.round(px * 10) / 10);
    if (![28, 20, 17, 14].some(s => Math.abs(px - s * scale) < 0.6)) bad.push(`${px}px "${n.textContent.trim().slice(0, 20)}"`);
  }
  const actions = [...view.querySelectorAll('a[href], button, summary, input, select, textarea')].filter(vis);
  const solid = actions.filter(e => e.matches('button, a.btn') && e.matches('.t2main, :not(.alt):not(.ghost):not(.item):not(.opelse):not(.probtn):not(.chips button)') && !e.closest('.topbar, .chips, details, .list, .row, .opblock'));
  return { page: root?.dataset.page || '', key: root?.dataset.open || '', title: view.querySelector('h1')?.textContent || '',
    screens: Math.round(document.documentElement.scrollHeight / innerHeight * 100) / 100, actions: actions.length,
    main: actions.filter(e => e.matches('.t2main')).length, quiet: actions.filter(e => e.matches('.t2quiet')).length, loud: solid.filter(e => !e.matches('.t2main')).map(e => e.textContent.trim()),
    sizes: [...sizes].sort((a, b) => b - a).join('/'), bad: bad.slice(0, 3), side: document.documentElement.scrollWidth > innerWidth + 1 };
});

export async function openings4({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + String(extra).replace(/\n/g, ' | ').slice(0, 400)}`); };
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('openings4: CT_BACKUP is not set'); return 1; }
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS;

  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en';
    const { page, close } = await launch({ phone, wide: !phone, lang, baseURL: url, browser });
    const errs = errors(page), hits = [], ign = [...opponentNames(), USER.toLowerCase(), 'chess.com', 'lichess'];
    let step = 'start';
    const go = async (h, ms = 900) => { await page.evaluate(() => { location.hash = 'today'; }); await sleep(350); await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); await page.evaluate(() => window.scrollTo(0, 0)); };
    // "More" stays as he left it until the app is closed (S.opOpen), so it is opened and closed by its state, not by a blind tap
    const setMore = async open => { if ((await page.$eval('#opmore', d => d.open)) !== open) { await tap('#opmore > summary'); await sleep(300); } };
    const snap = async name => { if (shots) await page.screenshot({ path: `${shots}/${dev}-${name}.png`, fullPage: true }); };
    const tap = async sel => { await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(150); if (phone) await page.tap(sel); else await page.click(sel); };
    const noEnglish = async (what, root = '#view') => { if (en) return; const left = (await visibleEnglish(page, ign, root)).filter(x => !/^[\w-]+$/.test(x)); check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6))); };
    // the rules of a page with rows
    const rules = async (what, { screens = 1.5, actions = 12 } = {}) => {
      const m = await measureT2(page);
      check(`${dev} ${what}: ${m.screens} screens, ${m.actions} actions, ${m.main} main`, (!phone || m.screens <= screens) && m.actions <= actions && m.main <= 1 && m.quiet <= 1 && !m.loud.length && !m.bad.length && !m.side, JSON.stringify(m));
      if (m.page === 'openings' || m.page === 'opening') { // with a quiet button the sticky footer is one low row, both easy to tap
        const f = await page.evaluate(() => { const a = document.querySelector('#view .t2act'), q = a && a.querySelector('.t2quiet'); return q && { h: Math.round(a.getBoundingClientRect().height), quiet: Math.round(q.getBoundingClientRect().height), why: !!a.querySelector('.why') }; });
        if (f) check(`${dev} ${what}: the footer is low: ${f.h} px, the quiet button ${f.quiet} px`, f.h <= 80 && f.quiet >= 40 && !f.why, JSON.stringify(f));
      }
      await noEnglish(what); return m;
    };
    // the rules of a board screen (e2e/uirules.mjs)
    // read: a page that goes on below the fold (the line page's "What people play here"): the board and its one sentence are above the bar
    const board = async (what, { words = 0, read = false } = {}) => {
      await sleep(400);
      const m = await measure(page); await snap(what.replace(/ /g, '-'));
      if (read) check(`${dev} ${what}: the board and the sentence are seen without scrolling`, await page.evaluate(() => { const a = document.querySelector('#act').getBoundingClientRect(), phone = innerWidth < 760; return ['#b', '#prompt'].every(q => document.querySelector(q).getBoundingClientRect().bottom <= (phone ? a.top : innerHeight) + 1); }));
      check(`${dev} ${what}: ${m.words} words, ${m.main} main, ${m.quiet} quiet`, m.main <= 1 && m.quiet <= 1 && !m.badSize.length && !m.side && !m.cut && !m.clipped.length && (!words || m.words <= words) && (!phone || ((read || (!m.under.length && m.scroll <= 1)) && m.edges)), JSON.stringify(m));
      await noEnglish(what);
    };
    const progress = () => page.evaluate(() => JSON.stringify({ deck: Object.keys(__ct.S.deck).sort().map(k => [k, __ct.S.deck[k]]), preps: __ct.S.meta.preps || [], alapin: __ct.S.meta.alapinOn ?? null, rep: __ct.S.meta.rep ?? null }));
    // what the app itself says of the trees in the plan (White and the Open Sicilian are one opening on the pages)
    const truth = () => page.evaluate(() => {
      // learned: the lines he remembers (every own move held today); more: taught and not yet remembered
      const of = T => { const taught = T.P.filter(p => __ct.pieceItem(p)), reg = __ct.regOf(T), m = __ct.cardsOf(T), today = __ct.nowCtx().today, learned = taught.filter(p => __ct.CD.lineHeld(m, __ct.CD.pieceCardIds(reg, p), today)).length; return { key: T.key, total: T.P.length, learned, more: taught.length - learned, due: __ct.treeDue(T).length }; };
      const list = __ct.planTrees().map(of), w = list.find(t => t.key === 'white'), n = list.find(t => t.key === 'najdorf');
      if (w && n) { w.total += n.total; w.learned += n.learned; w.more += n.more; w.due += n.due; list.splice(list.indexOf(n), 1); }
      return { list, all: __ct.allDueN() };
    });
    const sentence = x => (x.more ? `You remember ${x.learned} of ${x.total} lines, ${x.more} more to prove.` : `You remember ${x.learned} of ${x.total} lines`);
    const tabRows = () => page.$$eval('#oprows a[data-tree]', as => as.map(a => ({ key: a.dataset.tree, text: a.querySelector('.optext').innerText.replace(/[⁦⁩]/g, '') })));

    // the Openings tab and every opening page, against the app's own counts
    const tabAndPages = async who => {
      await go('openings'); const t = await truth(), rows = await tabRows();
      const tab = await rules(`${who} Openings`, { screens: 1.5 }); await snap(`${who}-openings`);
      check(`${dev} ${who}: one row for every opening he plays`, tab.page === 'openings' && rows.map(r => r.key).sort().join() === t.list.map(x => x.key).sort().join(), JSON.stringify([rows.map(r => r.key), t.list.map(x => x.key)]));
      for (const x of t.list) {
        const r = rows.find(y => y.key === x.key)?.text || '';
        check(`${dev} ${who} ${x.key} row: ${x.learned} of ${x.total} lines, ${x.due} due`, r.includes(String(x.learned)) && r.includes(String(x.total)) && (!en || (r.includes(sentence(x)) && (x.due ? r.includes(`${x.due} move`) : !/to review/.test(r)))), r);
      }
      const main = await page.evaluate(() => document.querySelector('#view .t2main')?.textContent || '');
      if (t.all) check(`${dev} ${who}: the main button reviews the ${t.all} moves due`, main.includes(String(t.all)), main);
      check(`${dev} ${who}: nothing on the tab counts surprises`, !(await page.evaluate(() => /surprise|הפתעות/i.test(document.querySelector('#view').textContent.replace(document.querySelector('#opmore')?.textContent || '', '')))));
      await setMore(true); await noEnglish(`${who} Openings More`); await snap(`${who}-openings-more`); await setMore(false);
      for (const x of t.list) {
        const h = await page.evaluate(k => __ct.TREES[k].route, x.key);
        await go(h);
        const m = await rules(`${who} #${h}`); await snap(`${who}-page-${x.key}`);
        check(`${dev} ${who} #${h}: the page is this opening, ${x.learned} of ${x.total} lines`, m.page === 'opening' && m.key === x.key && (await page.$eval('#view .opline', e => e.textContent.replace(/[\u2066-\u2069]/g, ''))).includes(en ? sentence(x) : String(x.total)), JSON.stringify(m));
        const ch = await page.$$eval('#opchapters > details.tgroup', ds => ds.map(d => ({ open: d.open, rows: d.querySelectorAll('a[data-p]').length })));
        check(`${dev} ${who} #${h}: ${ch.length} chapters, all closed, ${ch.reduce((a, c) => a + c.rows, 0)} lines in them`, ch.length >= 1 && ch.every(c => !c.open && c.rows) && ch.reduce((a, c) => a + c.rows, 0) === x.total, JSON.stringify(ch));
        await tap('#opchapters > details.tgroup summary'); await sleep(350);
        check(`${dev} ${who} #${h}: an opened chapter shows its lines`, await page.$eval('#opchapters > details.tgroup a[data-p]', a => a.checkVisibility()));
        await noEnglish(`${who} #${h} chapter`); await snap(`${who}-chapter-${x.key}`);
      }
      return t;
    };

    try {
      await mock(page, hits);
      await openApp(page, 'today'); await loadBackup(page, backup); await sleep(1500); errs.clear();
      await page.evaluate(() => { __ct.surDue(); }); // (the one scan of his games for surprises runs now, not in the middle of a comparison)
      const before = await progress();

      step = 'own repertoire';
      const own = await tabAndPages('own');
      check(`${dev}: the Open Sicilian is no row of its own`, !(await page.$('#oprows [data-tree="najdorf"]')) && own.list.some(x => x.key === 'white'));
      await go('najdorf');
      check(`${dev} #najdorf: the White page with that chapter open`, await page.evaluate(() => document.querySelector('.t2[data-open]')?.dataset.open === 'white' && !!document.querySelector('.tgroup[data-ch="najdorf"][open] a[data-p]')));
      await snap('own-najdorf');

      step = 'every old address';
      const ids = await page.evaluate(() => ['white', 'najdorf', 'caro', 'dragon', 'd', 'gr'].flatMap(k => { const T = __ct.TREES[k]; return T && T.P.length ? [{ k, h: `${T.line}-${T.P[0].id}` }] : []; }));
      // a tree that is switched off sends him to Openings (as before), a sparring scope starts and stays on #spar (as before).
      // #surprise comes after the comparison: asking a surprise stores its engine lines, as it always did.
      const off = await page.evaluate(() => Object.values(__ct.TREES).filter(T => T.off).flatMap(T => [T.route, T.line]));
      const openOld = async h => {
        await go(h);
        const r = await page.evaluate(() => ({ h: location.hash.slice(1), text: document.querySelector('#view').innerText.length, p: document.querySelector('#view .t2')?.dataset.page || (document.querySelector('#view .topbar') ? 'screen' : '') }));
        const want = off.includes(h.split('-')[0]) ? 'openings' : h.startsWith('spar-') ? 'spar' : h;
        check(`${dev} #${h} still opens`, r.text > 20 && !!r.p && (h === 'prep' || r.h === want), JSON.stringify(r));
      };
      for (const h of ['openings', 'white', 'caro', 'dragon', 'dtree', 'grtree', 'najdorf', 'spar', 'spar-white', 'spar-najdorf', 'scout', 'prep']) await openOld(h);
      for (const x of ids) {
        if (off.includes(x.h.split('-')[0])) { await openOld(x.h); continue; }
        await go(x.h);
        check(`${dev} #${x.h} still opens`, await page.evaluate(h => location.hash === '#' + h && !!document.querySelector('.panel.bs[data-page="line"]') && !!document.querySelector('#b'), x.h));
      }
      check(`${dev}: looking at every page changed no card and no progress`, (await progress()) === before);
      await openOld('surprise');

      step = 'line page';
      const due = await page.evaluate(() => { // a learned White or Open Sicilian line, its cards made due today
        for (const k of ['najdorf', 'white']) {
          const T = __ct.TREES[k], P = T.P.find(p => __ct.pieceItem(p) && !(T.parked || []).includes(p));
          if (P) return { k, id: P.id, route: `${T.line}-${P.id}`, side: T.side, moves: P.moves };
        }
        return null;
      });
      check(`${dev}: a learned line to test with`, !!due);
      // two of the line's cards are due today (memory mode)
      const makeDue = (when = null) => page.evaluate(([k, id, when]) => {
        const T = __ct.TREES[k], P = T.P.find(p => p.id === id), today = __ct.nowCtx().today;
        const reg = __ct.CD.buildRegistry({ key: k, P: [P], side: T.side }), cards = __ct.cardsOf(T);
        const all = [...reg.cards.keys()].filter(c => cards[c]);
        for (const cid of when ? all : all.slice(0, 2)) { cards[cid].due = when || today; delete cards[cid].at; }
      }, [due.k, due.id, when]);
      await page.evaluate(async () => { window.__Chess = (await import('/lib/chess.js')).Chess; });
      await makeDue('2099-01-01'); // (nothing of the line due: the page offers Practise)
      await go(due.route, 1200);
      const ln = await page.evaluate(() => ({ moves: document.querySelector('.linemoves')?.textContent || '', say: document.querySelector('#prompt')?.textContent || '', more: document.querySelector('#lmore')?.open, btns: [...document.querySelectorAll('#act button')].map(b => b.id) }));
      check(`${dev} line page: the moves, one sentence of the plan, More closed, Play it out`, ln.moves.startsWith('1.') && ln.say.length > 10 && ln.more === false && ln.btns.includes('sparit'), JSON.stringify(ln));
      const pg = await page.evaluate(() => ({ expl: !!document.querySelector('#why > #expl'), main: [...document.querySelectorAll('#act button:not(.alt):not(.ghost)')].map(b => b.id), prac: !!document.querySelector('#act #prac') }));
      check(`${dev} line page: what people play is on the page itself; a learned line with nothing due has Practise as its one main button`, pg.expl && pg.prac && pg.main.join() === 'prac', JSON.stringify(pg));
      await board('line page', { read: true });
      await tap('#lmore summary'); await sleep(400);
      const more = await page.evaluate(() => ({ plan: document.querySelector('#lmore .helpbox')?.innerText.length || 0, play: !!document.querySelector('#lmore #play'), wrong: document.querySelectorAll('#lmore [data-w]').length }));
      check(`${dev} line page More: the whole plan, the wrong moves (${more.wrong}) and Play on from here`, more.plan > 40 && more.play, JSON.stringify(more));
      await noEnglish('line More'); await snap('line-more');

      step = 'practise';
      await makeDue(); await go(due.route, 1000);
      const act = await page.evaluate(() => [...document.querySelectorAll('#act button')].map(b => b.id + (b.classList.contains('alt') ? '' : '*')).join());
      check(`${dev}: a due line's main button is Review it`, act === 'sparit,rev*', act);
      await board('line page due', { read: true });
      await makeDue('2099-01-01'); await go(due.route, 1000); await tap('#prac'); await sleep(2000);
      const pr = await page.evaluate(() => ({ h: location.hash.slice(1), fmt: __ct.S.sparSess?.fmt, close: __ct.S.sparSess?.close, ids: __ct.S.sparSess?.queue.map(t => t.id), board: !!document.querySelector('#b') }));
      check(`${dev}: Practise plays the line from memory, at the line's address`, pr.board && pr.fmt === 'recall' && pr.h === due.route && pr.close === due.route && pr.ids.length >= 1 && new Set(pr.ids).size === pr.ids.length, JSON.stringify(pr));
      await snap('line-practise'); await tap('#view .topbar .x'); await sleep(900);
      check(`${dev}: leaving Practise comes back to the line page`, await page.evaluate(r => location.hash.slice(1) === r && !!document.querySelector('#act #prac'), due.route));

      step = 'play it out';
      await go(due.route, 1000); await tap('#sparit'); await sleep(2500);
      const sp = await page.evaluate(() => ({ h: location.hash, scope: __ct.S.sparSess?.scope?.id || '', board: !!document.querySelector('#b') }));
      check(`${dev}: Play it out starts sparring from that line`, sp.board && sp.scope === `${due.k}-p-${due.id}`, JSON.stringify(sp));
      await snap('play-it-out'); await noEnglish('play it out');

      // the surprise after a line
      step = 'surprise';
      const mkSur = (id, k, pid) => page.evaluate(([id, k, pid]) => {
        const Chess = window.__Chess, T = __ct.TREES[k], P = T.P.find(p => p.id === pid), sans = P.moves.split(' '), c = new Chess();
        let at = null;
        for (const san of sans) {
          if (c.turn() !== T.side) {
            for (const m of c.moves({ verbose: true })) { if (m.san.replace(/[+#]/g, '') === san.replace(/[+#!?]/g, '')) continue; const d = new Chess(c.fen()); d.move(m.san); if (!d.isGameOver() && !m.captured) { at = { d, m, book: san, ply: c.history().length }; break; } }
          }
          c.move(san);
        }
        const best = at.d.moves({ verbose: true })[0];
        __ct.S.deck[id] = { id, kind: 'sur', fen: at.d.fen(), his: at.m.san, book: at.book, tree: k, opp: 'Someone', lastUci: at.m.lan, mine: null, due: __ct.localDate(), step: -1, reps: 0, lapses: 0, best: [{ uci: best.lan, w: 60, pv: [best.lan], ev: '+0.20' }] };
        return { best: best.lan, san: best.san };
      }, [id, k, pid]);
      // only the surprises of this test are due (memory mode: nothing is saved)
      await page.evaluate(() => { for (const x of Object.values(__ct.S.deck)) if (x.kind === 'sur') x.due = '2099-01-01'; __ct.daily().surFollow = 0; });
      // review the line's due moves to the end; -> 'offer' (the end screen has a button for a surprise; no question by itself) | 'question' | 'end'
      const reviewLine = async () => {
        await go(due.route, 800);
        if (!(await page.$('#rev'))) { await makeDue(); await go(due.route, 800); }
        await tap('#rev');
        for (let i = 0; i < 90; i++) {
          if (await page.$('#skip')) return 'question';
          if (await page.$('#sursee')) return 'offer';
          if (await page.$('#hub')) return 'end';
          if (await page.$('#nx')) { await tap('#nx'); await sleep(400); continue; }
          const mv = await page.evaluate(() => { const r = window.__ct.run, tb = window.__tb; if (!r || !tb || !tb.inputOn) return null; const m = new window.__Chess(tb.fen()).move(r.moves[r.k()]); return { from: m.from, to: m.to }; }).catch(() => null);
          if (mv) { await page.evaluate(m => window.__tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }), mv); await sleep(500); continue; }
          await sleep(300);
        }
        return 'stuck';
      };
      const item = id => page.evaluate(i => { const x = __ct.S.deck[i]; return { due: x.due, step: x.step, reps: x.reps, lapses: x.lapses, n: __ct.daily().surFollow || 0, today: __ct.localDate() }; }, id);

      await makeDue(); await mkSur('sur-e2e-1', due.k, due.id);
      // the button on the end screen opens it; -> 'question' or what came instead
      const take = async got => { if (got !== 'offer') return got; await tap('#sursee'); await sleep(700); return (await page.$('#skip')) ? 'question' : 'stuck'; };
      let got = await reviewLine();
      const offer = await page.evaluate(() => ({ label: document.querySelector('#sursee')?.textContent || '', quiet: !!document.querySelector('#sursee.alt'), main: [...document.querySelectorAll('#view .actions button:not(.alt)')].length }));
      check(`${dev} surprise: the review ends and only offers it, as a quiet button`, got === 'offer' && offer.quiet && offer.main <= 1 && (!en || /plays something else/.test(offer.label)), `${got} ${JSON.stringify(offer)}`);
      await noEnglish('review end with a surprise'); await snap('review-end-offer');
      got = await take(got);
      const title = await page.evaluate(() => document.querySelector('#view .topbar')?.innerText || '');
      check(`${dev} surprise: taken, one more question, with a way to skip it`, got === 'question' && (!en || /plays something else/.test(title)), `${got} ${title}`);
      if (got === 'question') {
        await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 30000 }).catch(() => {});
        await board('surprise question', { words: 15 });
        await barClick(page, '#skip', { tap: phone }); await sleep(700); // "Skip" is a row of the "..." menu
        const s = await item('sur-e2e-1');
        check(`${dev} surprise skipped: the end of the review, its schedule untouched, 1 of 3 today`, !!(await page.$('#hub')) && s.due === s.today && s.step === -1 && s.reps === 0 && s.n === 1, JSON.stringify(s));
      }
      await mkSur('sur-e2e-2', due.k, due.id); const two = await mkSur('sur-e2e-2', due.k, due.id);
      await makeDue(); got = await take(await reviewLine());
      check(`${dev} surprise: a skipped one is not asked again, another one is`, got === 'question', got);
      if (got === 'question') {
        await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 30000 }).catch(() => {});
        await page.evaluate(u => window.__tb.handle({ type: 'validateMoveInput', squareFrom: u.slice(0, 2), squareTo: u.slice(2, 4), promotion: 'q' }), two.best); await sleep(900);
        const s = await item('sur-e2e-2'), msg = await page.evaluate(() => [document.querySelector('#msg')?.textContent || '', document.querySelector('#say')?.textContent || '']);
        check(`${dev} surprise answered: graded and scheduled, 2 of 3 today`, s.due > s.today && s.n === 2 && !!(await page.$('#nx')) && (!en || (msg[0] === 'Right' && !!msg[1])), JSON.stringify({ s, msg }));
        await board('surprise answered', { words: 25 });
        await tap('#nx'); await sleep(700);
        check(`${dev} surprise: Next goes to the end of the review`, !!(await page.$('#hub')));
      }
      await mkSur('sur-e2e-3', due.k, due.id); await makeDue(); got = await take(await reviewLine());
      check(`${dev} surprise: the third of the day`, got === 'question', got);
      if (got === 'question') { await barClick(page, '#skip', { tap: phone }); await sleep(600); }
      await mkSur('sur-e2e-4', due.k, due.id); await makeDue(); got = await reviewLine();
      check(`${dev} surprise: no fourth one in a day`, got === 'end' && (await item('sur-e2e-4')).n === 3, got);

      // nothing to ask when the move he played there in his game was fine: no button (there used to be one that did nothing when tapped)
      step = 'surprise with nothing to ask';
      await page.evaluate(() => { __ct.daily().surFollow = 0; __ct.S.deck['sur-e2e-4'].due = '2099-01-01'; });
      // an item not looked at yet, with a stand-in engine whose best move is `best`: fine = he played that move in his game
      const unlooked = async (id, fine) => {
        const m = await mkSur(id, due.k, due.id);
        await page.evaluate(([id, fine, best]) => {
          const x = __ct.S.deck[id], white = x.fen.split(' ')[1] === 'w';
          delete x.best; x.mine = fine ? best.san : 'a game move that is not among the good ones';
          __ct.surEngine = () => new Promise(r => setTimeout(() => r({ l: [{ t: 'c', v: white ? 40 : -40, pv: [best.uci] }] }), 700));
        }, [id, fine, { san: m.san, uci: m.best }]);
      };
      const offerShown = () => page.waitForSelector('#sursee', { timeout: 3000 }).then(() => true, () => false);
      await unlooked('sur-e2e-fine', true); await makeDue(); got = await reviewLine();
      check(`${dev} surprise, his move was fine: the review ends with no button for it, and it is put away`, got === 'end' && !(await offerShown()) && (await item('sur-e2e-fine')).due > '2030' && (await item('sur-e2e-fine')).n === 0, got + JSON.stringify(await item('sur-e2e-fine')));
      await unlooked('sur-e2e-bad', false); await makeDue(); got = await reviewLine();
      const late = got === 'offer' || (got === 'end' && await offerShown());
      check(`${dev} surprise, his move was not: the button comes, quiet, and opens the question`, late && !!(await page.$('#sursee.alt')) && (await take('offer')) === 'question', got);
      if (await page.$('#skip')) { await barClick(page, '#skip', { tap: phone }); await sleep(600); }
      await page.evaluate(() => { __ct.surEngine = null; });

      // the same after learning a line (a new day's count, so one may follow)
      step = 'surprise after learning';
      const fresh = await page.evaluate(k => {
        const T = __ct.TREES[k]; __ct.daily().newMoves = 0; __ct.daily().surFollow = 0; __ct.S.deck['sur-e2e-4'].due = '2099-01-01';
        for (const t of __ct.planTrees()) for (const c of Object.values(__ct.cardsOf(t))) c.due = '2099-01-01';   // (moves due come before a new line)
        const P = T.P.find(P => !__ct.pieceItem(P) && P.requires.every(q => __ct.pieceItem(T.P.find(x => x.id === q))));
        return P && { id: P.id, route: `${T.line}-${P.id}`, moves: P.moves.split(' ') };
      }, due.k);
      check(`${dev} surprise: there is a line left to learn`, !!fresh);
      if (fresh) {
        await mkSur('sur-e2e-5', due.k, fresh.id);
        await go(fresh.route, 900); await tap('#rev'); await sleep(900);
        let after = 'stuck';
        for (let i = 0; i < 200 && after === 'stuck'; i++) {
          if (await page.$('#skip')) { after = 'question'; break; }
          if (await page.$('#more, #totree')) { after = (await page.$('#sursee')) ? 'offer' : 'end'; break; }
          if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext').catch(() => {}); await sleep(300); continue; }
          const next = (await page.$('#go2')) ? '#go2' : (await page.$('#nx')) ? '#nx' : '';
          if (next) { await page.click(next).catch(() => {}); await sleep(400); continue; }
          const mv = await page.evaluate(sans => {
            const tb = window.__tb; if (!tb || !tb.inputOn) return null;
            const pos = f => f.split(' ').slice(0, 3).join(' '), c = new window.__Chess();
            for (const san of sans) { if (pos(c.fen()) === pos(tb.fen())) { const m = new window.__Chess(tb.fen()).move(san); return { from: m.from, to: m.to }; } c.move(san); }
            return null;
          }, fresh.moves).catch(() => null);
          if (mv) { await page.evaluate(m => window.__tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }), mv); await sleep(500); continue; }
          await sleep(300);
        }
        const measure = () => page.evaluate(() => { const bs = [...document.querySelectorAll('#view button')].filter(b => b.checkVisibility() && b.offsetWidth && !b.closest('.topbar')); return { main: bs.filter(b => !b.matches('.alt, .ghost')).length, quiet: bs.filter(b => b.matches('.alt, .ghost')).length, side: document.documentElement.scrollWidth > innerWidth + 1, clipped: bs.filter(b => b.scrollWidth > b.clientWidth + 1).length }; });
        if (after === 'offer') {
          await snap('learn-end-offer'); await noEnglish('learn end with a surprise');
          const f = await measure();
          check(`${dev} learn end with a surprise: 1 main, 1 quiet`, f.main === 1 && f.quiet === 1 && !f.side && !f.clipped, JSON.stringify(f));
        }
        after = await take(after);
        check(`${dev} surprise after learning a line: offered on its Done screen, then one more question, with a way to skip it`, after === 'question', after === 'question' ? '' : JSON.stringify(await page.evaluate(() => ({ at: location.hash, title: document.querySelector('.topbar h1, .topbar b')?.textContent, msg: document.querySelector('#msg')?.textContent, prompt: document.querySelector('#prompt')?.textContent, act: document.querySelector('#act')?.innerText, ids: [...document.querySelectorAll('#view button[id]')].map(b => b.id), input: !!window.__tb?.inputOn, fen: window.__tb?.fen() }))));
        if (after === 'question') {
          await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 30000 }).catch(() => {});
          await board('surprise after learning', { words: 15 });
          await barClick(page, '#skip', { tap: phone }); await sleep(700);
          check(`${dev} surprise after learning, skipped: the finish of the line`, !!(await page.$('#more, #totree')) && !!(await page.$('#sparit')) && (await item('sur-e2e-5')).n === 1);
          // the finish of a line is a result screen, not a board
          await snap('learn-end');
          const f = await measure();
          check(`${dev} learn end: 1 main, 1 quiet`, f.main === 1 && f.quiet === 1 && !f.side && !f.clipped, JSON.stringify(f));
          await noEnglish('learn end');
        }
      }
      await go('today', 1800);
      check(`${dev} Today: no surprise entry and no surprise debt`, await page.evaluate(() => !(__ct.lastPlan?.blocks || []).some(b => b.entries.some(e => e.id === 'sur')) && !/surprise|הפתעות/i.test(document.querySelector('#view').textContent)));
      await go('surprise', 1500);
      check(`${dev} #surprise still asks the due ones`, await page.evaluate(() => !!document.querySelector('#b') && !!document.querySelector('#hintb') && !document.querySelector('#skip')));
      await noEnglish('#surprise'); await snap('surprise-address');

      // Next opponent: one page from his name to the practice
      step = 'next opponent';
      await go('openings'); await tap('#opnext'); await sleep(900);
      await rules('Next opponent', { screens: 1.2 }); await snap('opp-list');
      await go(`scout-chesscom-${USER}`, 600);
      await page.waitForSelector('#prepfor [data-pc="w"]', { timeout: 30000 }); await sleep(600);
      await rules('Next opponent, scouted', { screens: 1.5, actions: 14 }); await snap('opp-scouted');
      const day = await page.evaluate(() => __ct.addDays(__ct.localDate(), 3));
      await page.fill('#pdate', day); await tap('#prepfor [data-pc="w"]'); await sleep(2500);
      const prepId = await page.evaluate(() => (location.hash.match(/^#prep-(.+)$/) || [])[1] || '');
      check(`${dev} Next opponent: choosing my colour makes the prep and shows his likely lines`, !!prepId && !!(await page.$('#pdrill')) && !!(await page.$('[data-line]')), await page.evaluate(() => location.hash));
      const pm = await measureT2(page);
      check(`${dev} prep page: one main button to practise his lines`, pm.main === 1 && pm.quiet <= 1 && !pm.bad.length && !pm.side && !pm.loud.length, JSON.stringify(pm));
      await noEnglish('prep page'); await snap('opp-prep');
      await go('openings', 1000);
      check(`${dev} Openings: the dated prep has its row`, !!(await page.$(`a.prept[data-prep="${prepId}"]`)));
      await snap('openings-with-prep'); await noEnglish('Openings with a prep');
      await go('scout'); check(`${dev} Next opponent: the saved one can be picked`, !!(await page.$(`#oppsaved a[href="#prep-${prepId}"]`)));
      await snap('opp-list-saved');

      // the starter repertoire: the pages follow whatever trees are active
      step = 'starter repertoire';
      const cards = () => page.evaluate(() => JSON.stringify(Object.keys(__ct.S.deck).filter(k => !k.startsWith('sur-')).sort().map(k => [k, __ct.S.deck[k]])));
      await go('openings'); const ownCards = await cards(), ownKeys = (await tabRows()).map(r => r.key).join();
      await setMore(true); await tap('#repmode [data-rm="starter"]'); await sleep(2000);
      await go('openings'); await setMore(false);
      const st = await tabAndPages('starter');
      check(`${dev} starter: the rows are the starter openings`, st.list.map(x => x.key).join() !== '' && st.list.length >= 3, JSON.stringify(st.list.map(x => x.key)));
      await go('openings'); await setMore(true); await tap('#repmode [data-rm="own"]'); await sleep(2000); await go('openings');
      check(`${dev} back to My own: the same rows, every card as it was`, (await tabRows()).map(r => r.key).join() === ownKeys && (await cards()) === ownCards);
      check(`${dev}: no console errors`, errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    } catch (e) { check(`${dev} ran (${step})`, false, e.message.split('\n').slice(0, 3).join(' / ')); await snap('crash').catch(() => {}); }
    await close();
  }
  return fails;
}
