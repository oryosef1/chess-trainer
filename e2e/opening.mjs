// The opening panel (docs/specs/2026-12-18-opening-panel.md) on the analysis board and on the game review step. Phone and computer, English and Hebrew.
// Analysis: 1.e4 c5 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7 (the spec's screenshot), then a move out of the tree. Review: a backup game that left White's tree (CT_BACKUP).
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, openRvMore, barClick } from './helpers.mjs';
import { existsSync } from 'node:fs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const play = async (page, ucis) => { for (const u of ucis) { await mv(page, u.slice(0, 2), u.slice(2, 4)); await sleep(page, 450); } };
// a fresh board seen from `side` (the plain board is the one he left): ⚙, New board
const fresh = async (page, side) => { await barClick(page, '.topbar .aopt'); await sleep(page, 400); await page.click('#anew'); await sleep(page, 400); // (on a phone the options are in the ⋯ menu)
  const black = await page.evaluate(() => document.querySelector('#b rect[data-square="a1"]').getBoundingClientRect().top < document.querySelector('#b rect[data-square="a8"]').getBoundingClientRect().top);
  if (black !== (side === 'b')) { await page.click('#aflip'); await sleep(page, 400); } };
// what a person does on the phone: scroll until the thing is in the free band between the sticky board (to y 524) and the action bar (from y 771), then tap it
const band = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); const r = e.getBoundingClientRect(); window.scrollTo(0, Math.max(0, scrollY + r.top - 560)); }, sel).then(() => sleep(page, 300));
const text = (page, sel) => page.evaluate(s => document.querySelector(s)?.innerText || '', sel);
const HE = /[֐-׿]/;
// the spec's screenshot, up to 5.Nc3 (Black to move)
const TRUNK = ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4', 'g7g6', 'b1c3'];

export async function opening({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), sfx = phone ? 'phone' : 'computer', en = lang === 'en';
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today');
      if (backup) await loadBackup(page, backup);
      await go(page, 'analysis', 1500);
      await page.click('#aflip'); await sleep(page, 400); // Black's view: the player's side for the Dragon (out of book is told only for the side he looks from)
      const empty = await text(page, '#opening');
      check(dev, 'the start position has no opening block', empty.trim() === '', empty);
      await play(page, TRUNK);
      await page.waitForSelector('#opening-panel', { timeout: 20000 });
      let t = await text(page, '#opening-panel');
      check(dev, 'the name: Sicilian Defense: Accelerated Dragon, ECO in small type', /Accelerated Dragon/.test(t) && /Sicilian/.test(t) && /B3\d/.test(t), t.replace(/\n/g, ' | '));
      check(dev, 'your repertoire: In your Accelerated Dragon, and your next move Bg7', en ? /In your\s*Accelerated Dragon/.test(t) && /Your move here:\s*Bg7/.test(t) : HE.test(t) && /Bg7/.test(t) && /הדרקון המואץ/.test(t), t.replace(/\n/g, ' | '));
      const href = await page.evaluate(() => document.querySelector('#opening-panel a.opngo')?.getAttribute('href') || '');
      check(dev, 'a Practise this line button links to the line screen', /^#dragonline-/.test(href), href);
      await page.evaluate(() => document.querySelector('#opening').scrollIntoView({ block: 'center' })); await sleep(page, 300);
      await shot(page, `opening-panel-${sfx}${en ? '' : '-he'}`);
      if (!en) { const e = await visibleEnglish(page, opponentNames(), '#opening'); check(dev, 'no English in the panel', e.length === 0, e.join(' | ')); }
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 200); // the phone's board is sticky: measure in the page's own flow
      const box = await page.evaluate(() => { const b = document.querySelector('#b').getBoundingClientRect(), p = document.querySelector('#opening-panel').getBoundingClientRect(); return { apart: p.top >= b.bottom - 1 || p.bottom <= b.top + 1 || p.left >= b.right - 1 || p.right <= b.left + 1 }; });
      check(dev, 'the block never covers the board', box.apart, JSON.stringify(box));
      // the opponent's turn: what he usually plays
      await play(page, ['f8g7']);
      t = await text(page, '#opening-panel');
      check(dev, 'on his turn: what he usually plays', en ? /He usually plays/.test(t) && /Be3/.test(t) && !/Your move here/.test(t) : HE.test(t) && /Be3/.test(t), t.replace(/\n/g, ' | '));
      // the opponent leaves the tree
      await play(page, ['h2h4']);
      t = await text(page, '#opening-panel');
      check(dev, 'his move out of the tree: not in your prep', en ? /h4\s*is not in your prep/.test(t) : HE.test(t) && /h4/.test(t), t.replace(/\n/g, ' | '));
      // the player's own move out of the tree: back to 4.Nxd4 and 4...Nf6
      for (let k = 0; k < 4; k++) { await page.click('#aprev'); await sleep(page, 300); }
      await play(page, ['g8f6']);
      t = await text(page, '#opening-panel');
      check(dev, 'your move out of the tree: You left your Accelerated Dragon here: your line plays g6', en ? /You left your Accelerated Dragon here:\s*your line plays\s*g6/.test(t) : HE.test(t) && /g6/.test(t), t.replace(/\n/g, ' | '));
      // the move after: "here" is no longer true, so it is not said again
      await play(page, ['h2h3']);
      t = await text(page, '#opening-panel');
      check(dev, 'a move after leaving the tree it is not said again', !/You left|your line plays|is not in your prep/.test(t) && !/יצאת|הקו שלך|בהכנה שלך/.test(t), t.replace(/\n/g, ' | '));
      await page.click('#aprev'); await sleep(page, 300);
      // later: only the name (the panel collapses)
      // (fixed quiet moves, not the engine's lines: its best moves from here now walk into his Open Sicilian, and whether they did varied by run)
      await play(page, ['h2h3', 'a7a6', 'a2a3', 'h7h6', 'a3a4', 'a6a5']); await sleep(page, 600);
      t = await text(page, '#opening');
      check(dev, 'out of the opening the block collapses to the name', !/Practise|You left|prep/.test(t) && t.split('\n').filter(Boolean).length <= 2, t.replace(/\n/g, ' | '));
      // Practise this line opens the line screen
      await go(page, 'today', 800); await go(page, 'analysis', 1000); await fresh(page, 'b');
      await play(page, TRUNK);
      await page.waitForSelector('#opening-panel a.opngo', { timeout: 20000 });
      await page.click('#opening-panel a.opngo'); await sleep(page, 1200); // a real click: the actionability check fails when the sticky board covers it
      const h = await page.evaluate(() => location.hash);
      check(dev, 'Practise this line opens the line screen', /^#dragonline-/.test(h) && !!(await page.$('#view .topbar, #view h1, #view h2')), h);

      // the review step of a backup game that left White's tree (his 8.h3 in the Italian game: the tree plays Nc3)
      if (backup) {
        const rid = await page.evaluate(() => window.__ct.S.games.find(g => g.color === 'w' && g.san.slice(0, 14).join(' ') === 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 h6 d4 exd4 cxd4 Bb6').rid);
        await go(page, 'game-' + rid + '-full', 2500);
        await page.click('#rv-start'); await sleep(page, 900); await openRvMore(page); // (the opening panel and, on a phone, the move list are under More)
        await page.$eval('#mv button[data-i=\"5\"]', b => b.click()); await sleep(page, 700);
        await page.waitForSelector('#opn-seen', { timeout: 20000 }).catch(() => {}); // the games are counted in idle time, after the first paint
        t = await text(page, '#rv-open');
        check(dev, 'review: in book, with the games that reached this position', en ? /In your\s*White with 1\.e4/.test(t) && /You reached this position in\s*\d+\s*games/.test(t) : HE.test(t) && /\d+/.test(t), t.replace(/\n/g, ' | '));
        const seenBtn = await page.$('#opn-seen');
        if (seenBtn) {
          if (phone) { await band(page, '#opn-seen'); await page.tap('#opn-seen'); } else await page.click('#opn-seen'); await sleep(page, 300);
          const n = await page.$$eval('#rv-open .opnlist a.item', as => as.length);
          check(dev, 'a tap lists the games', n >= 2, n);
          if (phone) { await band(page, '#rv-open .opnlist a.item'); await page.tap('#rv-open .opnlist a.item'); } else await page.click('#rv-open .opnlist a.item'); await sleep(page, 1500);
          const h2 = await page.evaluate(() => location.hash);
          check(dev, 'a game in the list opens its review', /^#game-/.test(h2) && !h2.endsWith(rid), h2);
          await go(page, 'game-' + rid + '-full', 2000); await page.click('#rv-start'); await sleep(page, 900); await openRvMore(page);
        }
        await page.$eval('#mv button[data-i=\"15\"]', b => b.click()); await sleep(page, 700);
        t = await text(page, '#rv-open');
        check(dev, 'review: where the game left the preparation', en ? /You left your\s*White with 1\.e4\s*here:\s*your line plays\s*Nc3/.test(t) : HE.test(t) && /Nc3/.test(t), t.replace(/\n/g, ' | '));
        if (phone) { const s = await noHorizontalScroll(page); check(dev, 'review: no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
        await page.evaluate(() => document.querySelector('#rv-open').scrollIntoView({ block: 'center' })); await sleep(page, 300);
        await shot(page, `opening-review-${sfx}${en ? '' : '-he'}`);
        if (!en) { const e = await visibleEnglish(page, opponentNames(), '#rv-open'); check(dev, 'review: no English in the panel', e.length === 0, e.join(' | ')); }
        await page.$eval('#mv button[data-i=\"30\"]', b => b.click()); await sleep(page, 600);
        t = await text(page, '#rv-open');
        check(dev, 'review: later in the game only the name is left', !/You left|Practise|prep/.test(t) && t.split('\n').filter(Boolean).length <= 2, t.replace(/\n/g, ' | '));
      }
      // the Open Sicilian (2026-12-22, js/najdorf.js): after 1.e4 c5 it answers with 2.Nf3, in place of the Alapin, and its link opens its line
      await go(page, 'today', 800); await go(page, 'analysis', 1000); await fresh(page, 'w');
      await play(page, ['e2e4', 'c7c5']);
      await page.waitForSelector('#opening-panel', { timeout: 20000 });
      t = await text(page, '#opening-panel');
      const prepN = await page.$$eval('#opening-panel .opnprep', x => x.length);
      check(dev, 'open sicilian: after 1.e4 c5 it answers Nf3, not c3, and nothing is a prep', prepN === 0 && (en ? /In your\s*Open Sicilian/.test(t) && /Your move here:\s*Nf3/.test(t) && !/Your move here:\s*c3/.test(t) : HE.test(t) && /Nf3/.test(t)), t.replace(/\n/g, ' | '));
      if (phone && en) { await page.evaluate(() => document.querySelector('#opening').scrollIntoView({ block: 'center' })); await sleep(page, 300); await shot(page, 'opensic-panel-phone'); }
      if (!en) { const e = await visibleEnglish(page, opponentNames(), '#opening'); check(dev, 'open sicilian: no English in the panel', e.length === 0, e.join(' | ')); }
      await play(page, ['g1f3', 'd7d6', 'd2d4']);
      t = await text(page, '#opening-panel');
      check(dev, 'open sicilian: after 3.d4 its link opens its line', /#najline-/.test(await page.evaluate(() => document.querySelector('#opening-panel a.opngo')?.getAttribute('href') || '')) && (en ? /Open Sicilian/.test(t) && !/White with 1\.e4/.test(t) : HE.test(t)), t.replace(/\n/g, ' | '));
      // Openings, "Find a position": the board from the start position; on a phone what you play there is in sight without scrolling
      await go(page, 'openings', 1200);
      await page.click('#opfind'); await sleep(page, 1200);
      check(dev, 'Find a position opens the analysis board at the start position', await page.evaluate(() => location.hash === '#analysis' && window.__tb.cb.getPosition().startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR')));
      const boardAt = () => page.evaluate(() => Math.round(document.querySelector('#b').getBoundingClientRect().top));
      // "your move here": its box, what covers the page from below, and whether the block is above the coach's words
      const answer = () => page.evaluate(() => { const p = [...document.querySelectorAll('#opening-panel p')].find(x => /Your move here:|המסע שלך כאן:/.test(x.textContent)); if (!p) return null; const r = p.getBoundingClientRect(), a = document.querySelector('#aact').getBoundingClientRect(), c = document.querySelector('#coach').getBoundingClientRect(); return { text: p.textContent, y: window.scrollY, top: Math.round(r.top), bottom: Math.round(r.bottom), floor: Math.round(a.top > r.top ? a.top : innerHeight), coach: Math.round(c.top), h: innerHeight }; });
      const was = await boardAt();
      await play(page, ['e2e4', 'c7c5']); await page.waitForSelector('#opening-panel', { timeout: 20000 }); await sleep(page, 900);
      let an = await answer();
      check(dev, 'the answer is there after the moves: Nf3', !!an && /Nf3/.test(an.text), JSON.stringify(an));
      check(dev, 'the board did not move as the moves were played', await boardAt() === was, `${was} ${await boardAt()}`);
      if (phone) {
        check(dev, 'phone: "your move here" is seen without scrolling', !!an && an.y === 0 && an.top >= 0 && an.bottom <= an.floor && an.h <= 844, JSON.stringify(an));
        check(dev, 'phone: it is above the coach', !!an && an.bottom <= an.coach, JSON.stringify(an));
        await shot(page, `opening-find${en ? '' : '-he'}-phone`);
        // as Black (Flip): the Dragon's answer to 1.e4, in sight too
        await fresh(page, 'b'); await play(page, ['e2e4']); await sleep(page, 900); await page.evaluate(() => window.scrollTo(0, 0)); an = await answer();
        check(dev, 'phone, as Black: after 1.e4 your move is in sight', !!an && /c5/.test(an.text) && an.bottom <= an.floor, JSON.stringify(an));
      } else await shot(page, `opening-find${en ? '' : '-he'}-computer`);
      check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'ran without crashing', false, e.message); }
    await close();
  }
  console.table(rows);
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
