"""Makes tests/fixtures/see.json: 40 capture positions with the exchange counted by an independent SEE (tools/seelib.py) and checked
by Stockfish (depth 18, time-limited). docs/specs/2026-12-16-safe-captures.md, acceptance test 1.
  venv: ~/chess-trainer-tools/.venv      run: python tools/make_see_fixture.py     (about 10 minutes; start it in the background)
The mix: 10 plain, 8 x-ray, 8 pin (absolute, taking along the pin line, relative), 6 stop-early, 4 king captures, 4 of the 56 items of the
old lesson whose counts contradict its verdict (the Rxc5 one first). A row is written only when the SEE class and Stockfish agree.
"""
import json, os, random, sys, time
import chess
sys.path.insert(0, os.path.dirname(__file__))
import seelib as L

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'tests', 'fixtures', 'see.json')
RXC5 = '6k1/pp6/1b6/2B2rpp/3P4/2P5/PP3PPP/R5K1 b'
WANT = {'plain': 10, 'xray': 8, 'pin-abs': 4, 'pin-along': 2, 'pin-rel': 2, 'stop': 6, 'king': 4, 'old': 4}


def games():
    for f in ('games-seed.json', 'games-seed-bi-p.json'):
        for g in json.load(open(os.path.join(ROOT, 'data', f))):
            yield g


def candidates():
    """Every plain capture of every position of the seed games, valued: [(fen, move, result, board)]."""
    seen, out = set(), []
    for g in games():
        b = chess.Board(g.get('startFen') or chess.STARTING_FEN)
        for san in g['san']:
            for m in b.legal_moves:
                if not b.is_capture(m):
                    continue
                key = (b.board_fen() + b.turn.__str__(), m.uci())
                if key in seen:
                    continue
                seen.add(key)
                try:
                    r = L.swap_of(b, m)
                except L.Skip:
                    continue
                out.append((b.fen(), m, r, b.copy(stack=False)))
            b.push_san(san)
    return out


def classify(fen, m, r, b):
    """The fixture classes this capture can fill (a list)."""
    cls = []
    seq = r['seq']
    first_king = b.piece_at(m.from_square).piece_type == chess.KING
    flags = r['flags']
    if first_king and len(seq) >= 1:
        cls.append('king')
    if not first_king:
        if flags['xray'] and not flags['pin']:
            cls.append('xray')
        if flags['pin']:
            cls.append('pin-abs')
        elif L.abs_pinned_attackers(b, m.to_square) and not flags['xray'] and len(seq) >= 2:
            cls.append('pin-along')
        elif L.relative_pin_among_attackers(b, m.to_square) and len(seq) >= 2 and not flags['xray']:
            cls.append('pin-rel')
        if not flags['xray'] and not flags['pin'] and r['stopAt'] < len(seq) and len(seq) >= 3:
            cls.append('stop')
        if not flags['xray'] and not flags['pin'] and r['stopAt'] == len(seq) and len(seq) >= 2 and not L.abs_pinned_attackers(b, m.to_square) and not L.relative_pin_among_attackers(b, m.to_square):
            cls.append('plain')
    return cls


def old_lesson():
    out = []
    for x in json.load(open(os.path.join(ROOT, 'data', 'lessons2.json')))['capture']:
        b = chess.Board(x['fen'])
        m = chess.Move.from_uci(x['move'])
        me = b.turn
        mine, his = len(b.attackers(me, m.to_square)), len(b.attackers(not me, m.to_square))
        if not ((mine > his and not x['safe']) or (mine <= his and x['safe'])):
            continue
        try:
            r = L.swap_of(b, m)
        except L.Skip:
            continue
        out.append((b.fen(), m, r, b.copy(stack=False)))
    return out


def main():
    t0 = time.time()
    rnd = random.Random(20261216)
    cands = candidates()
    print(f'{len(cands)} valued captures in {time.time() - t0:.0f}s', flush=True)
    pools = {k: [] for k in WANT}
    for fen, m, r, b in cands:
        for c in classify(fen, m, r, b):
            pools[c].append((fen, m, r, b))
    old = old_lesson()
    print('contradicting old-lesson items that can be valued:', len(old), flush=True)
    # the Rxc5 item first, the rest at random
    old.sort(key=lambda t: (not t[0].startswith(RXC5), rnd.random()))
    pools['old'] = old
    for k, v in pools.items():
        if k != 'old':
            # spread the nets: sort by net then shuffle inside, so each class has losing and winning rows
            rnd.shuffle(v)
    print({k: len(v) for k, v in pools.items()}, flush=True)
    eng = L.Engine(depth=18, secs=10)
    rows, used = [], set()
    try:
        for cls, n in WANT.items():
            pool = pools[cls]
            if cls in ('plain', 'xray', 'pin-abs', 'stop', 'king'):
                # take the nets in turn (losing, winning, even, ...) so a class is not all one result
                buckets = {}
                for t in pool:
                    buckets.setdefault(t[2]['net'], []).append(t)
                keys = sorted(buckets, key=lambda k: (abs(k), k))
                pool = [buckets[k].pop() for _ in range(max(map(len, buckets.values()), default=0)) for k in keys if buckets[k]]
            got = 0
            for fen, m, r, b in pool:
                if got >= n:
                    break
                if fen in used:
                    continue
                gap = eng.gap(b, m)
                ok = L.agree(r['net'], gap, trade=(r['net'] == 0))
                tag = 'ok' if ok else ('grey' if ok is None else 'DIFFER')
                print(f"  {cls:9} {tag:6} net {r['net']:+d} gap {gap:5.1f} {b.san(m)} {fen}", flush=True)
                if not ok:
                    continue
                used.add(fen)
                rows.append({'id': f'see-{len(rows) + 1:02d}', 'class': cls, 'fen': fen, 'uci': m.uci(), 'sf': {'gap': round(gap, 1), 'depth': 18}, **r})
                got += 1
            if got < n:
                print(f'!! {cls}: only {got} of {n} rows agree', flush=True)
    finally:
        eng.close()
    json.dump({'about': 'tools/make_see_fixture.py: independent SEE (python-chess) + Stockfish depth 18; every row agrees', 'rows': rows}, open(OUT, 'w'), indent=1)
    print(f'wrote {len(rows)} rows to {OUT} in {time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    main()
