// Coach voices (docs/specs/2026-12-19-coach-voices.md, js/voice.js): in each voice a review opened at his blunder shows that voice's opener (and, after the
// explanation, its sign-off), the summary has its won/lost line, Retry's wrong answer is in that voice, and Classic is the app as it was. The Settings -> Coach
// picker works in English and Hebrew (four voices, a preview line each, the pick kept over a reload). Shots coachvoice-<voice>-phone-<lang>.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=coachvoice node e2e/run.mjs   (CT_ONLY=savage-he runs one session)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames, openRvMore, barClick } from './helpers.mjs';
import * as V from '../js/voice.js';
import { T as RT } from '../js/reviewtext.js';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
// (on a phone the board is pinned over the top 575 px and the action bar over the bottom 76: the element goes between them)
const tap = async (page, sel) => { await page.evaluate(q => { const e = document.querySelector(q); if (e) window.scrollBy(0, e.getBoundingClientRect().top - Math.round(innerHeight * 0.72)); }, sel); await sleep(page, 150); await page.tap(sel); };
// (a Hebrew line that starts with a move carries a right-to-left mark in front of it, js/i18n.js rtlStart)
const plain = s => String(s || '').replace(/[⁦⁩]/g, '').replace(/^\u200f/, '').replace(/\s+/g, ' ').trim();
const HE = /[֐-׿]/;
// the lines a voice can say in a slot, filled with the move and label shown
const cands = (voice, lang, slot, san, label) => V.linesOf(voice, lang, slot).map(t => plain(V.fill(t, san, label, lang)));
// a blunder from the private backup (game 8492d411, Qf3?? at ply 28: the retry e2e's moment)
const MOMENT = { id: '8492d411-f86b-11f1-9f97-6cffbd01000f', ply: 28 };

export async function coachvoice({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('coachvoice: CT_BACKUP is not set'); return 1; }
  const fails = [], only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, ign = opponentNames();
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 260)}`); };

  // 1. the review in each voice, each language (phone)
  for (const lang of ['en', 'he']) for (const voice of V.VOICES) {
    const dev = `${voice}-${lang}`, he = lang === 'he';
    if (only && !only.includes(dev)) continue;
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser, prefs: { voice } });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      check(dev, 'the pick is in the prefs', (await page.evaluate(() => window.__ct.PREF.voice)) === voice);
      const rid = await page.evaluate(id => (window.__ct.S.games.find(g => g.id === id) || {}).rid || null, MOMENT.id);
      if (!rid) { check(dev, "the blunder's game is in the backup", false, MOMENT.id); continue; }
      await go(page, 'game-' + rid + '-full', 2500);
      // the summary: a won / lost / drew line under the result, a key-moments line under its heading
      const sum = await page.evaluate(() => ({ r: document.querySelector('#rv-result')?.dataset.r || '', line: document.querySelector('#rv-result .rvvoice')?.textContent || '', key: document.querySelector('#rv-kms .rvvoice')?.textContent || '' }));
      const slot = { win: 'won', loss: 'lost', draw: 'drew' }[sum.r];
      if (voice === 'classic') check(dev, 'summary: no tone line (Classic is the app as it was)', !sum.line && !sum.key, JSON.stringify(sum));
      else check(dev, `summary: the ${slot} line and the key-moments line are the voice's`, cands(voice, lang, slot, '', '').includes(plain(sum.line)) && V.linesOf(voice, lang, 'key').map(plain).includes(plain(sum.key)), JSON.stringify(sum));
      await tap(page, '#rv-start'); await sleep(page, 1200);
      await waitFor(page, () => !!window.__ct.review, 8000);
      await page.evaluate(n => document.querySelector(`#mv button[data-i="${n}"]`)?.click(), MOMENT.ply + 1); await sleep(page, 1500);
      await openRvMore(page); // (the heading and the rest of the coach are under More)
      const c = await page.evaluate(() => { const b = document.querySelector('#rv-coach'); return { cur: window.__ct.review.cur(), label: b?.querySelector('.rvhead .lb')?.dataset.label || '', head: b?.querySelector('.rvhead b')?.textContent || '',
        open: b?.querySelector('.rvvoice:not(.rvsign)')?.textContent || '', sign: b?.querySelector('.rvsign')?.textContent || '', n: b?.querySelectorAll('.rvvoice').length || 0, text: b?.innerText.replace(/\s+/g, ' ').trim() || '', san: window.__ct.review.g.san[window.__ct.review.cur() - 1] }; });
      check(dev, `at his move ${MOMENT.ply + 1} the coach labels it ${c.label}`, c.cur === MOMENT.ply + 1 && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(c.label), JSON.stringify(c).slice(0, 200));
      if (voice === 'classic') check(dev, 'coach box: no tone line (the heading and the explanation as they were)', c.n === 0 && (he ? HE.test(c.head) : c.head === RT.head(c.label, c.san)), JSON.stringify(c).slice(0, 220));
      else {
        check(dev, `coach box: the heading stays and the opener is ${voice}'s for a ${c.label}`, cands(voice, lang, 'open.' + c.label, c.san, c.label).includes(plain(c.open)) && (he ? HE.test(c.head) : c.head === RT.head(c.label, c.san)), JSON.stringify(c).slice(0, 260));
        if (['mistake', 'miss', 'blunder'].includes(c.label)) check(dev, 'coach box: the sign-off is the voice\'s', V.linesOf(voice, lang, 'sign').map(plain).includes(plain(c.sign)), c.sign);
        if (he) check(dev, 'the opener holds its move left-to-right', await page.evaluate(() => { const t = document.querySelector('#rv-coach .rvvoice')?.textContent || ''; return !/[A-Za-z]/.test(t) || /⁦[^⁩]+⁩/.test(t); }), c.open);
      }
      if (he) { const e = await visibleEnglish(page, ign, '#rv-coach'); check(dev, 'no English in the coach box', e.length === 0, e.join(' | ')); }
      await page.evaluate(() => { const e = document.querySelector('#rv-coach'); window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - 590); }); await sleep(page, 400);
      await shot(page, `coachvoice-${voice}-phone-${lang}`);
      // 2. Retry: his own move again is wrong, in the voice
      await barClick(page, '#rv-retry', { tap: true }); await waitFor(page, () => window.__tb.inputOn, 6000); // (on his mistake Retry is a row of the menu)
      const gm = await page.evaluate(() => window.__ct.review.g.uci), p0 = await page.evaluate(() => window.__ct.review.retry().p);
      await playUci(page, gm[p0]); const wrong = await waitFor(page, () => window.__ct.review.retry()?.state === 'wrong', 20000); await sleep(page, 800);
      const r = await page.evaluate(() => ({ msg: document.querySelector('#rv-coach .msg.bad')?.textContent || '', why: document.querySelector('#rv-coach .rvwhy')?.textContent || '' }));
      const expect = voice === 'classic' ? [RT.retryNot] : V.linesOf(voice, lang, 'retry.wrong');
      if (he && voice === 'classic') check(dev, 'Retry wrong: Classic keeps the app\'s own Hebrew', wrong && HE.test(r.msg) && r.why.length > 10, JSON.stringify(r));
      else check(dev, `Retry wrong says it in ${voice}'s words and keeps the why`, wrong && expect.map(plain).includes(plain(r.msg)) && r.why.length > 10, JSON.stringify(r).slice(0, 260));
      if (he) { const e = await visibleEnglish(page, ign, '#rv-coach'); check(dev, 'no English in the Retry box', e.length === 0, e.join(' | ')); }
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `coachvoice-${voice}-retry-phone-${lang}`);
      check(dev, 'no page errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(dev, 'ran to the end', false, e && e.stack || e); } finally { await close(); }
  }

  // 3. the Settings picker, English and Hebrew
  for (const lang of ['en', 'he']) {
    const dev = `settings-${lang}`, he = lang === 'he';
    if (only && !only.includes(dev)) continue;
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    try {
      await openApp(page, 'settings-sound', { wait: 1400 });
      const q = () => page.evaluate(() => ({ n: document.querySelectorAll('#voiceopts [data-voice-pick]').length, on: [...document.querySelectorAll('#voiceopts [aria-pressed=true]')].map(b => b.dataset.voicePick),
        h2: document.querySelector('#coachcard h2')?.textContent || '', names: [...document.querySelectorAll('#voiceopts .vo-nm b')].map(b => b.textContent), prev: [...document.querySelectorAll('#voiceopts .vo-pv')].map(b => b.textContent.replace(/[⁦⁩]/g, '').replace(/^\u200f/, '')),
        pref: window.__ct.PREF.voice, saved: JSON.parse(localStorage.getItem('prefs1') || '{}').voice || null }));
      let s = await q();
      check(dev, 'the Coach card has the four voices, Classic on', s.n === 4 && s.on.join() === 'classic' && s.pref === 'classic', JSON.stringify(s).slice(0, 200));
      check(dev, 'each voice has its name and a preview line in the language of the app', s.names.join() === V.VOICES.map(v => V.NAME[v][lang]).join() && s.prev.join('|') === V.VOICES.map(v => V.PREVIEW[v][lang]).join('|') && (!he || (HE.test(s.h2) && s.prev.every(t => HE.test(t)))), JSON.stringify(s).slice(0, 300));
      if (he) { const e = await visibleEnglish(page, ign, '#coachcard'); check(dev, 'no English in the Coach card', e.length === 0, e.join(' | ')); }
      await page.evaluate(() => document.querySelector('#coachcard').scrollIntoView({ block: 'start' })); await sleep(page, 300);
      for (const v of ['savage', 'friend', 'gm', 'classic']) {
        await page.evaluate(x => document.querySelector(`#voiceopts [data-voice-pick="${x}"]`).scrollIntoView({ block: 'center' }), v); await sleep(page, 150);
        await page.tap(`#voiceopts [data-voice-pick="${v}"]`); await sleep(page, 200); s = await q();
        check(dev, `tapping ${v} picks it and saves it`, s.on.join() === v && s.pref === v && s.saved === v, JSON.stringify(s).slice(0, 160));
      }
      await page.tap('#voiceopts [data-voice-pick="friend"]'); await sleep(page, 200);
      await page.evaluate(() => { document.querySelector('#coachcard').scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }); await sleep(page, 300);
      await shot(page, `coachvoice-settings-phone-${lang}`);
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(page, 1200);
      s = await q(); check(dev, 'the pick is still there after a reload', s.on.join() === 'friend' && s.pref === 'friend', JSON.stringify(s).slice(0, 160));
      // the language switch re-draws the card in the other language, the pick stays
      await page.evaluate(() => { location.hash = 'settings-language'; }); await sleep(page, 700);
      await page.evaluate(l => document.querySelector(`#langs [data-l="${l}"]`).click(), he ? 'en' : 'he'); await sleep(page, 1500);
      await page.evaluate(() => { location.hash = 'settings-sound'; }); await sleep(page, 1200);
      s = await q(); const other = he ? 'en' : 'he';
      check(dev, `switching the language to ${other} re-draws the previews in it and keeps the pick`, s.on.join() === 'friend' && s.prev.join('|') === V.VOICES.map(v => V.PREVIEW[v][other]).join('|'), JSON.stringify(s).slice(0, 260));
    } catch (e) { check(dev, 'ran to the end', false, e && e.stack || e); } finally { await close(); }
  }
  console.log(fails.length ? `coachvoice: ${fails.length} FAILED\n  ${fails.join('\n  ')}` : 'coachvoice: all ok');
  return fails.length;
}
