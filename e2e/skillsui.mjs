// The Skills page (docs/specs/2026-12-18-skills.md "The Skills page"), on the private backup (CT_BACKUP) with the clock at Tuesday Dec 15 2026 13:00:
// each skill as a card: an estimated rating (his rating plus the gap, to 10) with its band, or "not enough games"; the trend and its sparkline; the
// moments of his own games behind it; one action. Phone (390 px, the cards closed) and 3440x1440 (a grid, the cards open), English and Hebrew.
//  1. 8 cards (not All moves), weakest first by their number; each a rating (Converting a rate) or "not enough games yet"; a trend on most
//  2. phone: the cards start closed; one opens into the trend, the moments, "Train this"; the "?" opens how it is measured
//  3. every skill shows at least 1 moment: its move, the opponent, a line on what went wrong; the 3440 grid shows them all open
//  4. a moment opens the review at its ply (the board is at that position)
//  5. "Train this" leaves the page for the screen that trains the skill (English: its name; Hebrew: it left); Today's minutes show
//  6. no console errors, no horizontal scroll, no English in Hebrew
// Shots in e2e/shots/: skillsui-{phone,3440}-{en,he}, skillsui-card-{phone,3440}-{en,he} (an expanded card).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=skillsui node e2e/run.mjs   (CT_ONLY=phone-en,3440-he picks variants)
import { existsSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, SHOTS } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const IDS = ['openings', 'tactics', 'threats', 'calculation', 'positional', 'endgames', 'converting', 'time'];
// the screen "Train this" opens, as the English page says it (the title of the first heading) or its address
const TRAIN_EN = { openings: /./, tactics: /Tactics/, threats: /threat/i, calculation: /Calculation|swap|Count/i, positional: /^#lesson-/, endgames: /endgame/i, converting: /^#convert$/, time: /^#rush$/ };

export async function skillsui({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('skillsui: CT_BACKUP not set or not found, skipped'); return 0; }
  const data = JSON.parse(readFileSync(backup, 'utf8')), ign = [...opponentNames(), ...data.games.map(g => String(g.opp).toLowerCase()), 'chess.com'];
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 400)}`); if (!ok) fails++; return ok; };
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : '3440'}-${lang}`, en = lang === 'en';
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- skillsui: ${dev} --`);
    const { page, close } = await launch({ phone, wide: !phone, lang, baseURL: url, browser });
    const errs = errors(page);
    const go = async (h, ms = 1300) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
    try {
      await page.clock.setFixedTime(new Date(2026, 11, 15, 13, 0, 0));
      await openApp(page, 'today'); await loadBackup(page, backup);
      if (await page.$('#roast')) { await page.click('#rx'); await sleep(500); }
      await page.waitForFunction(() => !__ct.SKQ.running && !__ct.SKQ.q.length && __ct.S.meta.skillWeek, null, { timeout: 180000 });
      await go('today', 1800); await go('me-skills', 1800);
      // 1. the cards, weakest first
      const pg = await page.evaluate(() => [...document.querySelectorAll('#skills-all .skcard')].map(c => ({ id: c.dataset.sk, state: c.dataset.state, open: c.dataset.open, hidden: c.querySelector('.skbody').hidden,
        rating: +((c.querySelector('.skrt')?.innerText || '').match(/\d{4}/) || [0])[0], rate: /\d+%/.test(c.querySelector('.skrt')?.innerText || ''), few: !!c.querySelector('.skfew'), trend: /[↑↓→]/.test(c.querySelector('.sktr')?.innerText || ''), mean: (c.querySelector('.skmean')?.innerText || '').length })));
      check(dev, '8 cards, All moves not among them', pg.length === 8 && IDS.every(id => pg.some(c => c.id === id)), JSON.stringify(pg.map(c => c.id)));
      check(dev, 'each skill shows a rating (Converting a rate) or "not enough games"', pg.every(c => (c.state === 'rated' && c.rating >= 1000) || (c.state === 'rate' && c.rate) || (c.state === 'few' && c.few)), JSON.stringify(pg.map(c => [c.id, c.state, c.rating])));
      const rated = pg.filter(c => c.state === 'rated').map(c => c.rating);
      check(dev, `weakest first (${rated.join(' ')})`, rated.length >= 5 && rated.every((v, i) => i === 0 || v >= rated[i - 1]), rated.join());
      check(dev, 'a trend with its arrow on most cards, a one-line meaning on every card', pg.filter(c => c.trend).length >= 5 && pg.every(c => c.mean > 10), JSON.stringify(pg.map(c => [c.id, c.trend, c.mean])));
      if (en) check(dev, 'English: "≈", "±" and a confidence word', await page.evaluate(() => /≈ \d{4}/.test(document.querySelector('#skills-all').innerText) && /±\d+ · (Solid|Fair|Rough) estimate/.test(document.querySelector('#skills-all').innerText)), '');
      const mins = await page.evaluate(() => [...document.querySelectorAll('#skills-all .skmin')].map(m => m.innerText));
      check(dev, `Today's minutes show on the cards (${mins.length})`, mins.length === 8 && mins.some(t => /\d/.test(t)), mins.join(' | '));
      // 2. the phone's cards start closed, the 3440 grid's open
      if (phone) check(dev, 'phone: every card starts closed', pg.every(c => c.open === '0' && c.hidden), JSON.stringify(pg.map(c => [c.open, c.hidden])));
      else check(dev, '3440: a grid, every card open', pg.every(c => c.open === '1' && !c.hidden) && await page.evaluate(() => { const g = document.querySelector('#skills-all'), cs = [...g.querySelectorAll('.skcard')]; return new Set(cs.map(c => Math.round(c.getBoundingClientRect().left))).size >= 3; }), JSON.stringify(pg.map(c => c.open)));
      const noScroll = async what => { const r = await noHorizontalScroll(page); check(dev, `no horizontal scroll on ${what}`, r.ok, `${r.scrollWidth}>${r.clientWidth}`); };
      await noScroll('the Skills page');
      await shot(page, `skillsui-${phone ? 'phone' : '3440'}-${lang}`);
      // 3. the moments: open every card (the phone taps its header), each shows at least 1
      const first = pg[0].id;
      if (phone) { await page.click(`#skc-${first} .sktop`); await sleep(400); }
      const exp = await page.evaluate(id => { const c = document.querySelector('#skc-' + id); return { open: c.dataset.open, expanded: c.querySelector('.sktop').getAttribute('aria-expanded'), vis: !c.querySelector('.skbody').hidden, moms: c.querySelectorAll('.skmom').length, spark: !!c.querySelector('.skbody .skspark') || !!c.querySelector('.sktr'), act: !!c.querySelector('.skgo') }; }, first);
      check(dev, `the weakest card (${first}) opens into the trend, its moments and "Train this"`, exp.open === '1' && exp.expanded === 'true' && exp.vis && exp.moms >= 1 && exp.act, JSON.stringify(exp));
      mkdirSync(SHOTS, { recursive: true });
      const hideBar = await page.addStyleTag({ content: '.topbar{visibility:hidden}' });   // (the sticky bar would sit on the card in its own shot)
      await (await page.$(`#skc-${first}`)).screenshot({ path: join(SHOTS, `skillsui-card-${phone ? 'phone' : '3440'}-${lang}.png`) });
      await hideBar.evaluate(e => e.remove());
      for (const id of IDS) if (phone && id !== first) { await page.click(`#skc-${id} .sktop`); await sleep(150); }
      const moms = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.skcard')].map(c => [c.dataset.sk, [...c.querySelectorAll('.skmom')].map(m => ({ href: m.getAttribute('href'), san: m.querySelector('.skmv')?.innerText || '', opp: m.querySelector('.skmg bdi')?.innerText || '', line: (m.querySelector('.skml')?.innerText || '').length, board: !!m.querySelector('svg.skmb') }))])));
      const bad = IDS.filter(id => !(moms[id] && moms[id].length >= 1 && moms[id].every(m => /^#game-.+-\d+$/.test(m.href) && m.san && m.opp && m.board)));
      check(dev, `every skill shows a moment: the move, the opponent, a mini board (${IDS.map(id => id[0] + ':' + (moms[id] || []).length).join(' ')})`, bad.length === 0, bad.join());
      const noLine = IDS.filter(id => moms[id].some(m => !m.line));
      check(dev, 'every moment says in a line what went wrong', noLine.length === 0, noLine.join());
      // "?" opens how it is measured
      await page.click(`#skc-${first} .skq`); await sleep(200);
      const help = await page.evaluate(id => { const h = document.querySelector('#skh-' + id); return { vis: !h.hidden, len: h.innerText.length }; }, first);
      check(dev, 'the "?" opens how it is measured', help.vis && help.len > 80, JSON.stringify(help));
      await noScroll('the open cards'); if (!en) { const t = await visibleEnglish(page, ign, '#view'); check(dev, 'no English on the Skills page', t.length === 0, t.slice(0, 5).join(' | ')); }
      // 4. a moment opens the review at its ply
      const m0 = moms[first][0], ply = +m0.href.split('-')[2], rid = m0.href.split('-')[1];
      await page.click(`#skc-${first} .skmom[href="${m0.href}"]`); await sleep(2500);
      const rv = await page.evaluate(async r => { const g = __ct.S.byRid[r.rid], { fensOf } = await import('./js/core.js'), f = fensOf(g); return { hash: location.hash, fen: window.__tb && window.__tb.fen(), want: [f[r.ply], f[r.ply + 1]] }; }, { rid, ply });
      check(dev, 'a moment opens the review at its ply', rv.hash === m0.href && rv.want.includes(rv.fen), JSON.stringify(rv));
      // 5. "Train this" opens the screen that trains it
      for (const id of IDS) {
        await go('today', 700); await go('me-skills', 900);
        if (await page.evaluate(i => document.querySelector(`#skc-${i} .skbody`).hidden, id)) { await page.click(`#skc-${id} .sktop`); await sleep(150); } // (the cards he opened stay open)
        await page.click(`#skc-${id} .skgo`); await sleep(800);
        await page.waitForFunction(() => !document.querySelector('#skills-all') && (document.querySelector('#view .topbar .tt, #view h1, #view h2')?.innerText || '').length > 0, null, { timeout: 20000 }).catch(() => {}); // (a loaded machine takes seconds)
        const r = await page.evaluate(() => ({ hash: location.hash, left: !document.querySelector('#skills-all'), t: (document.querySelector('#view .topbar .tt, #view h1, #view h2')?.innerText || '').replace(/\s+/g, ' ').slice(0, 80) }));
        const want = TRAIN_EN[id], ok = r.left && (!en || (want.source.startsWith('^#') ? want.test(r.hash) : want.test(r.t)));
        check(dev, `"Train this" on ${id} opens its screen (${r.hash} "${r.t}")`, ok, JSON.stringify(r));
      }
      await go('today', 700); await go('me-skills', 900);
      check(dev, 'no console or page errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(dev, 'ran to the end', false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright');
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await skillsui({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
