// npm run test:cloud: tests/cloud/*.test.mjs against the Firestore emulator: tools/cloud/analyze.mjs reads a profile like the app writes it, analyses
// its games with native Stockfish and writes them back (Chess.com is a local fixture: no network). Needs Java (the emulator is a jar), the
// cloud tool's own packages (`npm ci --prefix tools/cloud`) and native Stockfish (CT_STOCKFISH). With any of them missing it SKIPS and exits 0,
// saying why. Nothing here touches the real project: the emulator runs on 127.0.0.1 under the demo project id.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { haveNative, NATIVE } from './sfnode.mjs';
const skip = why => { console.log('SKIP test:cloud: ' + why); process.exit(0); };
const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
if (java.error || java.status !== 0) skip('Java is not installed, and the Firestore emulator needs it (brew install openjdk). The cloud analysis was not tested.');
if (!existsSync(new URL('./cloud/node_modules/firebase-admin', import.meta.url))) skip('tools/cloud has no packages: run `npm ci --prefix tools/cloud`.');
if (!haveNative()) skip(`native Stockfish not found at ${NATIVE} (CT_STOCKFISH).`);
const local = new URL('../node_modules/.bin/firebase', import.meta.url).pathname; // (else a firebase on the PATH)
const r = spawnSync(existsSync(local) ? local : 'firebase', ['emulators:exec', '--only', 'firestore', '--project', 'demo-chess-trainer',
  'node --test --test-concurrency=1 tests/cloud/*.test.mjs'], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
