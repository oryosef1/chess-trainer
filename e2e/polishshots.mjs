// Stand-alone: the shots of the UI polish pass (docs/specs/2026-12-20-polish.md): every main screen of the walk plus See it blind.
//   CT_BACKUP=... node e2e/polishshots.mjs <phone|3440> <before|after> [en|he] [neon] [only-substring]
// phone = 412x915 (an Android phone), 3440 = an ultrawide screen. A set (e.g. neon) is the piece set, and "Match the app to the set" colours the app with it.
// Files: e2e/shots/polish-<screen>-<before|after>-<phone|3440>[-he][-<set>].png
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { openApp, loadBackup, shot, seedLook } from './helpers.mjs';
import { walk, go } from './deskwalk.mjs';
const [vp = 'phone', tag = 'after', lang = 'en', set = '', only = ''] = process.argv.slice(2).map(a => a === '-' ? '' : a);
const phone = vp === 'phone', he = lang === 'he';
const s = await serve(), browser = await chromium.launch();
const ctx = await browser.newContext(phone
  ? { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme: 'dark', serviceWorkers: 'block', baseURL: s.url }
  : { viewport: { width: 3440, height: 1440 }, colorScheme: 'dark', serviceWorkers: 'block', baseURL: s.url });
await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
await seedLook(ctx, { prefs: set ? { set } : {} });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('pageerror', e.message));
await openApp(page, 'today'); await loadBackup(page, process.env.CT_BACKUP);
const take = async name => { const f = `polish-${name}-${tag}-${vp}${he ? '-he' : ''}${set ? '-' + set : ''}`; await shot(page, f); console.log('shot', f); };
await walk(page, { only: only || undefined, on: take });
if (!only || 'blind'.includes(only)) { await go(page, 'blind', 1800); await take('blind'); }
await browser.close(); await s.close();
