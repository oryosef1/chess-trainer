// The release list the service worker installs by: shell.json = { v, files: { <SHELL entry of sw.js>: sha-256 of the file } }.
// A worker takes a version only when every file it downloads is byte for byte what this list says (GitHub Pages can serve a new sw.js
// beside old files for a while after a push). So the list is written at release, and only then:
//   node tools/stamp.mjs            write shell.json (after V is bumped in sw.js and js/version.js, everything else committed or final)
//   node tools/stamp.mjs --check    fail when shell.json is missing or is not what the files are
// It refuses to write when the files differ from the published ones (origin/main) under the same V: installed apps would never take them.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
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

// what the list should say for the files as they are
export function listOf(root) {
  const { v, shell } = readWorker(readFileSync(join(root, 'sw.js'), 'utf8'));
  const version = join(root, 'js/version.js');
  if (existsSync(version) && !readFileSync(version, 'utf8').includes(`'${v}'`)) throw new Error(`js/version.js is not ${v}`);
  return { v, files: Object.fromEntries(shell.map(e => [e, sha(readFileSync(join(root, fileOf(e))))])) };
}

// what is wrong with a list ([] = nothing)
export function wrong(listed, now) {
  if (!listed) return ['there is no shell.json'];
  const out = [];
  if (listed.v !== now.v) out.push(`shell.json is of ${listed.v}, sw.js is ${now.v}`);
  for (const e of Object.keys(now.files)) if (listed.files[e] !== now.files[e]) out.push(`${e} ${listed.files[e] ? 'has changed' : 'is not in shell.json'}`);
  for (const e of Object.keys(listed.files)) if (!(e in now.files)) out.push(`${e} is in shell.json and not in SHELL`);
  return out;
}

export const text = list => `{\n"v": "${list.v}",\n"files": {\n${Object.entries(list.files).map(([e, h]) => `${JSON.stringify(e)}: "${h}"`).join(',\n')}\n}\n}\n`;

// the files that differ from the published ones while V does not (null: there is nothing published to compare with)
export function sameVersionChanges(root, now) {
  const git = args => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  let published;
  try { published = readWorker(git(['show', 'origin/main:sw.js'])); } catch (e) { return null; }
  if (published.v !== now.v) return [];
  const files = [...new Set(Object.keys(now.files).map(fileOf))];
  return git(['diff', '--name-only', 'origin/main', '--', ...files]).split('\n').filter(Boolean);
}

function main(argv) {
  const at = argv.indexOf('--root');
  const root = resolve(at >= 0 ? argv[at + 1] : fileURLToPath(new URL('..', import.meta.url)));
  const file = join(root, 'shell.json'), now = listOf(root);
  if (argv.includes('--check')) {
    const problems = wrong(existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null, now);
    if (!problems.length) { console.log(`shell.json is right: ${now.v}, ${Object.keys(now.files).length} files`); return 0; }
    console.error(`shell.json is STALE (run node tools/stamp.mjs):\n  ${problems.slice(0, 10).join('\n  ')}${problems.length > 10 ? `\n  and ${problems.length - 10} more` : ''}`);
    return 1;
  }
  const changed = sameVersionChanges(root, now);
  if (changed && changed.length) {
    console.error(`Not written: ${changed.length} file(s) differ from the published ${now.v} (${changed.slice(0, 5).join(', ')}). Bump V in sw.js and js/version.js first.`);
    return 1;
  }
  writeFileSync(file, text(now));
  console.log(`shell.json written: ${now.v}, ${Object.keys(now.files).length} files`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
