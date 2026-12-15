// node tools/dump.mjs js/caro.js PIECES   (or js/rep_bini.js BINI_PIECES.D_PIECES) -> the pieces as JSON
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [file, path] = process.argv.slice(2);
const m = await import(pathToFileURL(resolve(file)).href);
let v = m; for (const k of path.split('.')) v = v[k];
process.stdout.write(JSON.stringify(v));
