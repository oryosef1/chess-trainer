// The release list the service worker installs by: shell.json = { v, files: { <SHELL entry of sw.js>: sha-256 of the file }, data: the same for
// the data files outside SHELL (data/*.json, fetched after the first visit: an install brings over the ones the older version had) }.
// A worker takes a version only when every file it downloads is byte for byte what this list says (GitHub Pages can serve a new sw.js
// beside old files for a while after a push). So the list is written at release, and only then:
//   node tools/stamp.mjs            write shell.json and the pages' release block (after V is bumped in sw.js and js/version.js, everything
//                                   else committed or final)
//   node tools/stamp.mjs --pages    only the pages (after a module is added to or taken from SHELL)
//   node tools/stamp.mjs --check    before a push, after the release is committed: fail unless HEAD (the commit, not the files on disk) is a sound
//                                   release: sw.js and js/version.js one V, newer than origin/main's, shell.json right, nothing uncommitted
// It refuses to write when the files differ from the published ones (origin/main) under the same V: installed apps would never take them.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const fileOf = entry => (entry === './' ? 'index.html' : entry.slice(2));
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export function readWorker(src) {
  const v = /const V = '([^']+)'/.exec(src)?.[1], list = /const SHELL = \[(.*?)\];/s.exec(src)?.[1];
  if (!v || !list) throw new Error('sw.js: no V or no SHELL');
  return { v, shell: [...list.matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]) };
}

// ---------- the pages: every module is asked for under its release ----------
// WebKit hands the next page the modules it still has in memory, without asking the worker: after an update, one release's page ran another's
// code. So every module's address carries the release (?v=ct-vN): an import map says it for every import, the preloads and the page's own script
// say it themselves. Written here from sw.js V and SHELL, between the two marker lines of each page.
export const PAGES = ['index.html', 'game.html', 'view.html'];
export const modulesOf = shell => shell.filter(e => /^\.\/(?:js|lib)\/.+\.js$/.test(e)).sort();
const OPEN = '<!-- release: written by tools/stamp.mjs, not by hand -->\n', CLOSE = '<!-- /release -->';
export function pageText(html, v, shell) {
  const a = html.indexOf(OPEN), b = html.indexOf(CLOSE);
  if (a < 0 || b < a) return html; // (tests/shell.test.mjs holds the app's own pages to having one)
  const map = modulesOf(shell).map(e => `"${e}": "${e}?v=${v}"`).join(',\n');
  const block = `<script>window.__page = '${v}';</script>\n<script type="importmap">\n{ "imports": {\n${map}\n} }\n</script>\n`;
  return (html.slice(0, a + OPEN.length) + block + html.slice(b))
    .replace(/(<link rel="modulepreload" href="|<script type="module" src=")((?:js|lib)\/[^"?]+\.js)(?:\?v=ct-v\d+)?"/g, (m, tag, file) => `${tag}${file}?v=${v}"`);
}
// the pages that do not say what sw.js says ([] = all do). `read` gives a file's text (null: there is none)
export function stalePages(read) {
  const { v, shell } = readWorker(String(read('sw.js')));
  return PAGES.filter(f => read(f) !== null && String(read(f)) !== pageText(String(read(f)), v, shell));
}

// The list the files call for. `read` gives a file's bytes (null: there is none), `data` the names in data/.
function listFrom(read, data) {
  const need = f => { const b = read(f); if (b === null) throw new Error(`${f} is listed and is not there`); return b; };
  const { v, shell } = readWorker(String(need('sw.js')));
  const version = read('js/version.js');
  if (version !== null && !String(version).includes(`'${v}'`)) throw new Error(`js/version.js is not ${v}`);
  const hashes = entries => Object.fromEntries(entries.map(e => [e, sha(need(fileOf(e)))]));
  // (the data files beside SHELL: the folders under data/, such as the explorer's shards, are not among them)
  const beside = data().filter(f => f.endsWith('.json')).map(f => './data/' + f).filter(e => !shell.includes(e)).sort();
  return { v, files: hashes(shell), data: hashes(beside) };
}

// what the list should say for the files as they are
export const listOf = root => listFrom(f => (existsSync(join(root, f)) ? readFileSync(join(root, f)) : null), () => (existsSync(join(root, 'data')) ? readdirSync(join(root, 'data')) : []));

const git = (root, args) => execFileSync('git', ['-C', root, ...args], { maxBuffer: 2 ** 28, stdio: ['ignore', 'pipe', 'ignore'] });
const gitOr = (root, args) => { try { return git(root, args); } catch (e) { return null; } };
export const num = v => +(/v(\d+)$/.exec(v) || [0, 0])[1];

// What keeps HEAD from being pushed as a release ([] = nothing). It reads the commit: what is on disk is not what gets published.
export function releaseProblems(root) {
  const head = f => gitOr(root, ['show', `HEAD:./${f}`]);
  if (!gitOr(root, ['rev-parse', '--verify', 'HEAD'])) return ['there is no commit here to check'];
  const published = gitOr(root, ['show', 'origin/main:./sw.js']);
  if (!published) return ['THERE IS NO origin/main to compare with: nothing can be said about this release (git fetch origin, then check again)'];
  const out = [];
  const dirty = String(git(root, ['status', '--porcelain'])).split('\n').filter(Boolean);
  if (dirty.length) out.push(`the tree is not clean (${dirty.slice(0, 5).map(l => l.slice(3)).join(', ')}): commit or remove, the check is of the commit`);
  let now, listed;
  try { now = listFrom(head, () => String(git(root, ['ls-tree', '--name-only', 'HEAD', 'data/'])).split('\n').filter(Boolean).map(f => f.slice(5))); }
  catch (e) { return [...out, `in the commit: ${e.message}`]; }
  if (head('js/version.js') === null) out.push('the commit has no js/version.js');
  try { for (const f of stalePages(head)) out.push(`in the commit: ${f} is not of ${now.v} (node tools/stamp.mjs)`); } catch (e) { out.push(`in the commit: ${e.message}`); }
  const was = readWorker(String(published)).v;
  if (!(num(now.v) > num(was))) out.push(`V is ${now.v} and origin/main has ${was}: bump V (installed apps take nothing under an old V)`);
  try { listed = JSON.parse(head('shell.json')); } catch (e) { listed = null; }
  return [...out, ...wrong(listed, now).map(p => `in the commit: ${p}`)];
}

// what is wrong with a list ([] = nothing)
export function wrong(listed, now) {
  if (!listed) return ['there is no shell.json'];
  const out = [];
  if (listed.v !== now.v) out.push(`shell.json is of ${listed.v}, sw.js is ${now.v}`);
  for (const e of Object.keys(now.files)) if (listed.files[e] !== now.files[e]) out.push(`${e} ${listed.files[e] ? 'has changed' : 'is not in shell.json'}`);
  for (const e of Object.keys(listed.files)) if (!(e in now.files)) out.push(`${e} is in shell.json and not in SHELL`);
  const was = listed.data || {}, is = now.data || {};
  for (const e of Object.keys(is)) if (was[e] !== is[e]) out.push(`${e} ${was[e] ? 'has changed' : 'is not in shell.json'}`);
  for (const e of Object.keys(was)) if (!(e in is)) out.push(`${e} is in shell.json and not among the data files`);
  return out;
}

const lines = o => `{\n${Object.entries(o).map(([e, h]) => `${JSON.stringify(e)}: "${h}"`).join(',\n')}\n}`;
export const text = list => `{\n"v": "${list.v}",\n"files": ${lines(list.files)},\n"data": ${lines(list.data || {})}\n}\n`;

// the files that differ from the published ones while V does not (null: there is nothing published to compare with)
export function sameVersionChanges(root, now) {
  let published;
  try { published = readWorker(String(git(root, ['show', 'origin/main:./sw.js']))); } catch (e) { return null; }
  if (published.v !== now.v) return [];
  const files = [...new Set(Object.keys(now.files).map(fileOf))];
  return String(git(root, ['diff', '--name-only', 'origin/main', '--', ...files])).split('\n').filter(Boolean);
}

function main(argv) {
  const at = argv.indexOf('--root');
  const root = resolve(at >= 0 ? argv[at + 1] : fileURLToPath(new URL('..', import.meta.url)));
  if (argv.includes('--check')) {
    const problems = releaseProblems(root);
    if (!problems.length) { console.log(`ready to push: ${String(git(root, ['log', '--format=%h %s', '-1'])).trim()}\nshell.json is right, ${readWorker(String(git(root, ['show', 'HEAD:./sw.js']))).v}`); return 0; }
    console.error(`NOT ready to push:\n  ${problems.slice(0, 12).join('\n  ')}${problems.length > 12 ? `\n  and ${problems.length - 12} more` : ''}`);
    return 1;
  }
  const read = f => (existsSync(join(root, f)) ? readFileSync(join(root, f), 'utf8') : null);
  const { v, shell } = readWorker(read('sw.js'));
  for (const f of stalePages(read)) { writeFileSync(join(root, f), pageText(read(f), v, shell)); console.log(`${f} written: ${v}`); }
  if (argv.includes('--pages')) return 0;
  const file = join(root, 'shell.json'), now = listOf(root);
  const changed = sameVersionChanges(root, now);
  if (changed && changed.length) {
    console.error(`Not written: ${changed.length} file(s) differ from the published ${now.v} (${changed.slice(0, 5).join(', ')}). Bump V in sw.js and js/version.js first.`);
    return 1;
  }
  if (!changed) console.error('There is no origin/main: these files were not compared with the published ones.');
  writeFileSync(file, text(now));
  console.log(`shell.json written: ${now.v}, ${Object.keys(now.files).length} files`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
