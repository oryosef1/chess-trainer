"""His threats (docs/specs/2026-12-18-his-threats.md): search the positions of tools/threat_plies.mjs with Stockfish 19 (native), MultiPV 3,
1M nodes, Threads 1. Sharded and resumable: each shard writes its own file next to the cache, and --merge folds them into the cache.

  ~/chess-trainer-tools/.venv/bin/python tools/threat_verify.py <list.json> [--cache ~/chess-trainer-tools/thr-cache.json] [--nodes 1000000] [--shard k --of n]
  ~/chess-trainer-tools/.venv/bin/python tools/threat_verify.py --merge [--cache ...]

The cache: { key: [ { t: 'c'|'m', v: white POV, pv: [uci, ... up to 8] }, ... up to 3 ] } (the app's line shape; [] for a finished game).
"""
import sys, json, os, glob, time, argparse, chess, chess.engine

ap = argparse.ArgumentParser()
ap.add_argument('list', nargs='?')
ap.add_argument('--cache', default=os.path.expanduser('~/chess-trainer-tools/thr-cache.json'))
ap.add_argument('--nodes', type=int, default=1_000_000)
ap.add_argument('--multipv', type=int, default=3)
ap.add_argument('--shard', type=int, default=0)
ap.add_argument('--of', type=int, default=1)
ap.add_argument('--merge', action='store_true')
ap.add_argument('--nice', type=int, default=10)  # the engine's niceness (0 on a quiet night's run, 10 beside other work)
ap.add_argument('--engine', default='/opt/homebrew/bin/stockfish')
a = ap.parse_args()

def load(p):
    try:
        with open(p) as f: return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError): return {}

def save(p, d):
    tmp = p + '.tmp'
    with open(tmp, 'w') as f: json.dump(d, f, separators=(',', ':'))
    os.replace(tmp, p)

base = a.cache[:-5] if a.cache.endswith('.json') else a.cache
if a.merge:
    cache = load(a.cache)
    for p in sorted(glob.glob(base + '.s*.json')):
        part = load(p); cache.update(part); print(p, len(part))
    save(a.cache, cache); print('merged', len(cache)); sys.exit(0)

pos = json.load(open(a.list))
cache = load(a.cache)
mine_path = f'{base}.s{a.shard}.json'
mine = load(mine_path)
eng = chess.engine.SimpleEngine.popen_uci(['nice', '-n', str(a.nice), a.engine])
eng.configure({'Threads': 1, 'Hash': 128})
todo = [p for k, p in enumerate(pos) if k % a.of == a.shard and p['key'] not in cache and p['key'] not in mine]
print(f'shard {a.shard}/{a.of}: {len(todo)} to search', flush=True)
t0, done = time.time(), 0
for p in todo:
    b = chess.Board(p['fen'])
    if b.is_game_over():
        mine[p['key']] = []
    else:
        infos = eng.analyse(b, chess.engine.Limit(nodes=a.nodes), multipv=a.multipv)
        lines = []
        for info in infos:
            if 'score' not in info or not info.get('pv'): continue
            sc = info['score'].white()
            ln = {'t': 'm', 'v': sc.mate()} if sc.is_mate() else {'t': 'c', 'v': sc.score()}
            ln['pv'] = [m.uci() for m in info['pv']][:8]
            lines.append(ln)
        mine[p['key']] = lines
    done += 1
    if done % 10 == 0:
        save(mine_path, mine)
        el = time.time() - t0
        print(f'{done}/{len(todo)} {el / done:.1f} s each, {(len(todo) - done) * el / done / 60:.0f} min left', flush=True)
save(mine_path, mine)
eng.quit()
print('done', done, flush=True)
