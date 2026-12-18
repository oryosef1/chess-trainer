// npm run test:rules: runs tests/rules/*.test.mjs against the Firestore emulator (firestore.rules).
// Needs Java (the emulator is a jar) and firebase-tools' first-run download of that jar. With no Java it SKIPS and exits 0, saying why.
// Nothing here touches the real project: the emulator runs on 127.0.0.1 under the demo project id.
import { spawnSync } from 'node:child_process';
const java = spawnSync('java', ['-version'], { encoding: 'utf8' });
if (java.error || java.status !== 0) {
  console.log('SKIP test:rules: Java is not installed, and the Firestore emulator needs it (brew install openjdk). The rules were not tested.');
  process.exit(0);
}
const r = spawnSync('npx', ['firebase', 'emulators:exec', '--only', 'firestore', '--project', 'demo-chess-trainer',
  'node --test tests/rules/*.test.mjs'], { stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
