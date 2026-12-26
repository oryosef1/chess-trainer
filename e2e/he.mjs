// The Hebrew pass (lane hebrew): every screen a Hebrew reader uses, on the phone, in Hebrew, with the private backup loaded.
// Each screen is read as text (CT_HE_DUMP=<file> writes every distinct visible line for a human to read) and checked for the faults that came back before:
// English left over, a move or a number that is not left-to-right isolated inside Hebrew text, the banned chess words (docs/he-glossary.md), a count with a wrong plural.
// Needs CT_BACKUP (the review screens come from his games).
import { chromium } from 'playwright';
import { existsSync, writeFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, opponentNames, nameSeeds } from './helpers.mjs';
import { hebrewSweep as lessonSweep, HOOK } from './fixb.mjs';
import { collector } from './hecheck.mjs';

const go = async (page, h, wait = 1100) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };

export async function he({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const failures = [], pass = [];
  const check = (name, ok, detail = '') => { (ok ? pass : failures).push(ok ? name : `${name}: ${detail}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' - ' + detail}`); };
  if (!backup) { console.log('CT_BACKUP not set: the Hebrew pass needs his games'); return 0; }
  const { page, close } = await launch({ phone: true, lang: 'he', baseURL: url, browser });
  const errs = errors(page);
  await nameSeeds(page); // (the check is about names on the screens: every game here has one)
  await openApp(page, 'today');
  await loadBackup(page, backup);
  const ign = [...opponentNames(), 'rival_'];
  await go(page, 'games', 1500);
  ign.push(...(await page.$$eval('a.item b', bs => bs.map(b => b.textContent.trim().toLowerCase()))).filter(n => n.length > 2));
  const col = collector(ign);
  const see = async (where, shotName) => { await col.see(page, where); if (shotName) await shot(page, shotName); };
  const { by, eng, bares, bad, fmt } = col;
  const click = async (sel, wait = 700) => { const el = await page.$(sel); if (!el) return false; await el.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(wait); return true; };

  // names stay exactly as written (decided 2026-12-18): every opponent in Games and in the review header, even a name that is also a word of the app ("Hint", "Light")
  {
    const names = await page.evaluate(() => [...new Set(window.__ct.S.games.map(g => g.opp))]);
    const orig = await page.evaluate(() => window.__ct.S.games.map(g => [g.id, g.opp]));
    await page.evaluate(() => { const gs = [...window.__ct.S.games].sort((a, b) => b.end - a.end); ['Hint', 'Light', 'Start', 'Random'].forEach((n, i) => { if (gs[i]) gs[i].opp = n; }); });
    const want = await page.evaluate(() => window.__ct.S.games.map(g => g.opp));
    await go(page, 'me', 500); await go(page, 'games', 1500);
    // the game rows only (the Analysis board row is no opponent); the page shows 15 and "Show more" adds the rest; the rating stands beside the name
    for (let i = 0; i < 3; i++) await click('#gmore', 400);
    const shown = await page.$$eval('a.p5game .p5tx > b', bs => bs.map(b => ({ t: (b.querySelector('bdi') || b).textContent.trim(), bdi: !!b.querySelector('bdi'), notr: !!b.querySelector('[data-notr]') || b.hasAttribute('data-notr') })));
    const listed = shown.filter(x => x.t.length > 0);
    const strange = listed.filter(x => !want.includes(x.t));
    check('names: every opponent in Games shows exactly as written (' + listed.length + ' rows)', listed.length > 20 && strange.length === 0, strange.slice(0, 5).map(x => x.t).join(', '));
    check('names: the colliding names (Hint, Light, Start, Random) are in the list unchanged', ['Hint', 'Light', 'Start', 'Random'].every(n => listed.some(x => x.t === n)), JSON.stringify(listed.slice(0, 4)));
    check('names: each is in a bdi and marked data-notr', listed.every(x => x.bdi && x.notr), JSON.stringify(listed.filter(x => !(x.bdi && x.notr)).slice(0, 3)));
    let headOk = 0, headBad = [];
    for (const [i, n] of want.slice(0, 6).entries()) {
      const rid = await page.evaluate(i => window.__ct.S.games[i].rid, i);
      // (the full game: a game not reviewed yet opens on its first question, whose header names no one)
      await go(page, 'game-' + rid + '-full', 1800);
      const top = await page.evaluate(() => (document.querySelector('.topbar')?.textContent || '').replace(/[\u2066\u2069]/g, ''));
      if (top.includes(n)) headOk++; else headBad.push(`${n} in "${top.slice(0, 60)}"`);
    }
    check('names: the review header shows the opponent unchanged (6 games)', headBad.length === 0, headBad.join(' | '));
    await page.evaluate(o => { const m = new Map(o); for (const g of window.__ct.S.games) if (m.has(g.id)) g.opp = m.get(g.id); }, orig);
    void names;
  }

  // the main screens (the ones with a name are the pictures seen most)
  const SHOTS = { today: 'today', dayplay: 'dayplay', daydone: 'daydone', extras: 'extras', puzzles: 'puzzles', train: 'train', games: 'games', me: 'me', settings: 'settings', lessons: 'lessons', openings: 'openings', endgames: 'endgames', roast: 'roast', analysis: 'analysis', 'me-spots': 'skills', spar: 'spar', dragon: 'opening-tree', import: 'import' };
  const routes = 'today,dayplay,daydone,extras,puzzles,train,openings,games,me,settings,settings-training,settings-board,settings-look,settings-sound,settings-games,settings-language,settings-data,settings-engine,dragon,white,dtree,grtree,najdorf,spar,scout,surprise,lessons,endgames,tactics,rush,vision,blind,models,trades,rookend,refute,convert,deck,play,analysis,week,roast,trophies,villains,me-spots,me-weeks,me-ratings,me-level,me-lines,me-data,import,boss,patterns,tr-mine,tr-calc,tr-openings,tr-endgames,tr-tactics,tr-play'.split(',');
  for (const r of routes) {
    await go(page, r, r === 'today' ? 2200 : 1100);
    await see(r, SHOTS[r] ? `he-${SHOTS[r]}-phone` : null);
  }
  // the lessons (every step type, wrong and right answers), the drills, the endgames, the game reviews (labels, key moments, the line, Retry): the sweep of fixb, read by this file as well
  const SHOT_AT = [[/^lesson-.*#step0$/, 'lesson'], [/#session$/, 'drill'], [/^game$/, 'game-summary'], [/^game-review$/, 'review'], [/^game-review#line$/, 'line'], [/^game-review#retry$/, 'retry'], [/^lesson-histhreats$/, 'threats']];
  const shotDone = new Set();
  HOOK.fn = where => { const hit = SHOT_AT.find(([re, n]) => re.test(where) && !shotDone.has(n)); if (hit) shotDone.add(hit[1]); return see(where.replace(/#(step|next|answer|pick|demo)\d*$/, '#$1'), hit ? `he-${hit[1]}-phone` : null); };
  const found = await lessonSweep(page, { games: Number(process.env.CT_HE_GAMES || 8), steps: 10, parts: 'lessons,endgames,review' });
  HOOK.fn = null;
  check('he: the sweep found every review id', found.missing.length === 0, found.missing.slice(0, 4).join(' | '));
  if (process.env.CT_HE_DUMP) writeFileSync(process.env.CT_HE_DUMP, [...by.entries()].map(([w, a]) => `## ${w}\n${a.join('\n')}`).join('\n\n'));
  for (const [name, m] of [['English left', eng], ['move not isolated', bares], ['glossary/plural', bad]]) { const l = fmt(m); console.log(`Hebrew pass: ${name}: ${m.size}`); for (const x of l) console.log('   ' + x); check(`he: no ${name} on the screens`, m.size === 0, l.slice(0, 5).join(' | ')); }
  await go(page, 'rookend');
  const vs = await page.$$eval('#view .list small', l => l.map(e => e.textContent).filter(t => / vs /.test(t)));
  check('he: a master game reads X נגד Y', vs.length === 0, vs[0]);
  // a new user (no save): Today with its Welcome, the import page, settings, the intro of his games
  {
    const f = await launch({ phone: true, lang: 'he', baseURL: url, browser });
    await openApp(f.page, 'today');
    const fc = collector([]);
    for (const r of ['today', 'import', 'settings', 'settings-training', 'settings-board', 'settings-look', 'settings-sound', 'settings-games', 'settings-language', 'settings-data', 'settings-engine', 'train', 'openings', 'games', 'me', 'scout', 'intro-1', 'intro-2', 'intro-3', 'intro-4']) { await go(f.page, r, r === 'today' ? 1800 : 900); await fc.see(f.page, 'new#' + r); if (r === 'today') await shot(f.page, 'he-welcome-phone'); }
    for (const [name, m] of [['English left (new user)', fc.eng], ['move not isolated (new user)', fc.bares], ['glossary/plural (new user)', fc.bad], ['Hebrew line left to right (new user)', fc.ltr]]) { const l = fc.fmt(m); console.log(`Hebrew pass: ${name}: ${m.size}`); for (const x of l) console.log('   ' + x); check(`he: no ${name}`, m.size === 0, l.slice(0, 5).join(' | ')); }
    for (const [w, a] of fc.by) by.set(w, a);
    await f.close();
  }
  const s = await noHorizontalScroll(page); check('he: no horizontal scroll', s.ok, JSON.stringify(s));
  check('he: no console errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
  await close();
  console.log(`\nhe: ${pass.length} ok, ${failures.length} failed`);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await he({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
