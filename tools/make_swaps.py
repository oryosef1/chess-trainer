"""Makes data/swaps.json, the static pool of "Count the swap" (docs/specs/2026-12-16-safe-captures.md): the old lesson's 338 capture
positions (data/lessons2.json) minus the ones whose first capture gives check (or cannot be valued), kept where the independent SEE
(tools/seelib.py) and Stockfish at depth 20 agree; then tools/swap_filter.mjs drops what
fails tools/swap_check.mjs (the whole board, not the count alone) and fills the pool up. Items with one capture and no retake are marked `free` (at most 25% of the pool).
  venv: ~/chess-trainer-tools/.venv      run: python tools/make_swaps.py      (about 30 minutes; start it in the background)
Row ids come from the position in the old list, so `swap-p<n>` stays the same when the file is made again.
"""
import json, os, subprocess, sys, time
import chess
sys.path.insert(0, os.path.dirname(__file__))
import seelib as L

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'swaps.json')
CACHE = os.environ.get('SEE_CACHE')


def main():
    t0 = time.time()
    items = json.load(open(os.path.join(ROOT, 'data', 'lessons2.json')))['capture']
    eng = L.Engine(depth=20, secs=12, cache_file=CACHE)
    rows, stats = [], {'all': len(items), 'check_or_skip': 0, 'differ': 0, 'grey': 0, 'kept': 0}
    try:
        for n, x in enumerate(items):
            b = chess.Board(x['fen'])
            m = chess.Move.from_uci(x['move'])
            try:
                r = L.swap_of(b, m)
            except L.Skip:
                stats['check_or_skip'] += 1
                continue
            gap = eng.gap(b, m)
            ok = L.agree(r['net'], gap, trade=(r['net'] == 0))
            if ok is None:
                stats['grey'] += 1
            elif not ok:
                stats['differ'] += 1
            else:
                rows.append({'n': n, 'fen': b.fen(), 'uci': m.uci(), 'net': r['net'], 'len': len(r['seq']), 'free': len(r['seq']) == 1, 'xray': r['flags']['xray'], 'pin': r['flags']['pin'], 'gap': round(gap, 1)})
            print(f"{n:3} {'ok' if ok else ('grey' if ok is None else 'differ'):6} net {r['net']:+d} gap {gap:5.1f} {x['san']}", flush=True)
    finally:
        eng.close()
    # free items (one capture, no retake) are at most 25% of the pool: drop the last ones until they are
    while True:
        free = [r for r in rows if r['free']]
        if len(free) * 4 <= len(rows):
            break
        rows.remove(free[-1])
    stats['kept'] = len(rows)
    stats['free'] = sum(1 for r in rows if r['free'])
    # the rows tools/swap_filter.mjs added from puzzles (numbered after the old list) stay, and so does the next free number: never reused
    old = json.load(open(OUT)) if os.path.exists(OUT) else {}
    rows += [r for r in old.get('items', []) if r['n'] >= len(items)]
    extra = {'next': old['next']} if 'next' in old else {}
    json.dump({'about': 'tools/make_swaps.py: the old lesson positions where the independent SEE and Stockfish depth 20 agree', 'stats': stats, **extra, 'items': rows}, open(OUT, 'w'), indent=0)
    print(stats, f'{time.time() - t0:.0f}s', flush=True)
    # the count and the capture are not the whole board: every row must also pass tools/swap_check.mjs, which also fills the pool up again
    subprocess.run(['node', os.path.join(ROOT, 'tools', 'swap_filter.mjs')], check=True)


if __name__ == '__main__':
    main()
