"""Makes tests/fixtures/conv.json: 20 positions with the loose piece and the control kind decided by an independent implementation
(python-chess + tools/seelib.py, never the code of js/conv.js). docs/specs/2026-12-16-converting.md, acceptance test 1.
  venv: ~/chess-trainer-tools/.venv      run: python tools/make_conv_fixture.py      (seconds; no engine)
The mix: 8 loose cases (a plain loose piece, a defended piece that is still won, a pinned capturer, a position in check (not loose), a capture that
gives check (not loose), a piece that is defended enough (not loose)), 6 tempting controls and 6 plain controls, all from his seed games.
"""
import json, os, sys, random
import chess
sys.path.insert(0, os.path.dirname(__file__))
import seelib as L

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tests', 'fixtures', 'conv.json')
random.seed(7)


def loose_of(board, opp):
    """-> (uci, net, piece letter, square) of the winning capture of the piece just moved, or None."""
    if board.is_check():
        return None
    sq = chess.parse_square(opp[2:4])
    target = board.piece_at(sq)
    if target is None or target.color == board.turn or target.piece_type == chess.KING:
        return None
    best = None
    for m in board.legal_moves:
        if m.to_square != sq or not board.is_capture(m):
            continue
        try:
            r = L.swap_of(board, m)
        except L.Skip:
            continue
        key = (-r['net'], L.ORDER[board.piece_at(m.from_square).piece_type], chess.square_name(m.from_square))
        if r['net'] >= 1 and (best is None or key < best[0]):
            best = (key, m.uci(), r['net'], L.LETTER[target.piece_type], chess.square_name(sq))
    return best[1:] if best else None


def control_kind(board, opp, best_uci):
    if board.is_check():
        return None
    sq = chess.parse_square(opp[2:4])
    caps = [m for m in board.legal_moves if m.to_square == sq and board.is_capture(m)]
    if not caps:
        return {'tempt': None}
    if any(m.uci()[:4] == best_uci[:4] for m in caps):
        return None
    tempt = None
    for m in caps:
        try:
            r = L.swap_of(board, m)
        except L.Skip:
            continue
        if r['net'] >= 1:
            return None
        if tempt is None or r['net'] > tempt[1]:
            tempt = (m.uci(), r['net'])
    return {'tempt': tempt[0]} if tempt else None


def positions():
    for g in json.load(open(os.path.join(ROOT, 'data', 'games-seed.json'))):
        b = chess.Board(g.get('startFen') or chess.STARTING_FEN)
        me = g['color'] == 'w'
        for ply, san in enumerate(g['san']):
            if ply > 0 and (b.turn == chess.WHITE) == me and g['ev'][ply] and g['ev'][ply]['l']:
                yield g, ply, b.copy(stack=False)
            b.push_san(san)


def main():
    rows = {'loose': [], 'defended': [], 'pinned': [], 'check': [], 'checkcap': [], 'safe': [], 'tempt': [], 'plain': []}
    for g, ply, b in positions():
        opp = g['uci'][ply - 1]
        best = g['ev'][ply]['l'][0]['pv'][0]
        fen = b.fen()
        sq = chess.parse_square(opp[2:4])
        caps = [m for m in b.legal_moves if m.to_square == sq and b.is_capture(m)]
        lo = loose_of(b, opp)
        row = {'fen': fen, 'opp': opp, 'best': best}
        if b.is_check():
            # in check with a winning capture on the board: still not loose
            if caps and len(rows['check']) < 1:
                try:
                    r = L.swap_of(b, caps[0])
                    if r['net'] >= 1:
                        rows['check'].append({**row, 'kind': 'check', 'loose': None})
                except L.Skip:
                    pass
            continue
        if lo:
            r = L.swap_of(b, chess.Move.from_uci(lo[0]))
            row2 = {**row, 'loose': {'uci': lo[0], 'net': lo[1], 'piece': lo[2], 'square': lo[3]}}
            if r['flags']['pin']:
                rows['pinned'].append({**row2, 'kind': 'pinned'})
            elif len(r['seq']) >= 2:
                rows['defended'].append({**row2, 'kind': 'defended'})
            else:
                rows['loose'].append({**row2, 'kind': 'loose'})
            continue
        # a capture that would win material but gives check: not loose (the swap cannot be valued)
        for m in caps:
            if b.gives_check(m) and len(rows['checkcap']) < 2:
                rows['checkcap'].append({**row, 'kind': 'checkcap', 'loose': None, 'note': 'the capture gives check'})
                break
        else:
            if caps:
                ks = control_kind(b, opp, best)
                if ks and ks['tempt'] and len(rows['tempt']) < 40:
                    rows['tempt'].append({**row, 'kind': 'tempt', 'expect': ks, 'loose': None})
                elif ks is None and len(rows['safe']) < 3:
                    try:
                        r = L.swap_of(b, caps[0])
                        if r['net'] <= 0:
                            rows['safe'].append({**row, 'kind': 'safe', 'loose': None})
                    except L.Skip:
                        pass
            else:
                ks = control_kind(b, opp, best)
                if ks is not None and len(rows['plain']) < 60:
                    rows['plain'].append({**row, 'kind': 'plain', 'expect': ks, 'loose': None})
    pick = lambda xs, n: random.sample(xs, min(n, len(xs)))
    out = {'loose': pick(rows['loose'], 2) + pick(rows['defended'], 2) + pick(rows['pinned'], 1) + rows['check'][:1] + rows['checkcap'][:1] + pick(rows['safe'], 1),
           'control': pick(rows['tempt'], 6) + pick(rows['plain'], 6)}
    print({k: len(v) for k, v in rows.items()}, {k: len(v) for k, v in out.items()})
    json.dump(out, open(OUT, 'w'), indent=0)


if __name__ == '__main__':
    main()
