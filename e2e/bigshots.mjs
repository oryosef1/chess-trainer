// Stand-alone: shots of every desktop screen (the walk in e2e/deskwalk.mjs).  CT_BACKUP=... node e2e/bigshots.mjs [3440|2560|1920] [he] [only-substring]
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { openApp, loadBackup, shot, seedLook } from './helpers.mjs';
import { walk } from './deskwalk.mjs';
const [w = 3440, he, only] = [+process.argv[2] || 3440, process.argv[3] === 'he', process.argv[4]];
const h = w === 1920 ? 1080 : 1440, s = await serve(), browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark', serviceWorkers: 'block', baseURL: s.url });
await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, he ? 'he' : 'en');
await seedLook(ctx); const page = await ctx.newPage();
page.on('pageerror', e => console.log('pageerror', e.message));
await openApp(page, 'today'); await loadBackup(page, process.env.CT_BACKUP);
await walk(page, { only, on: async (name) => { const f = `big-${name}-${w}${he ? '-he' : ''}`; await shot(page, f); console.log('shot', f); } });
await browser.close(); await s.close();
