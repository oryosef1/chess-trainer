"""Makes data/conv-lesson.json: the examples of the lesson "Finishing a won game" (docs/specs/2026-12-16-converting.md) and the practice trades.
Every example is frozen with its position, his move, the accepted moves with win chances and the best line, from Stockfish at depth 22 (MultiPV 6).
The script REFUSES a changed verdict: if the engine no longer gives the stated best move, or the best does not beat the played move by the stated
margin, it stops with an error and writes nothing. The 8-character game prefixes of the spec are resolved to full game ids in data/games-seed.json.
  venv: ~/chess-trainer-tools/.venv
  run:  perl -e 'alarm shift; exec @ARGV' 900 python tools/make_conv_lesson.py     (about 3 minutes; start it in the background)
        --keep-practice: the examples only; SF_THREADS=1 on a busy machine
"""
import json, math, os, sys
import chess, chess.engine

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'conv-lesson.json')
SF = '/opt/homebrew/bin/stockfish'
X, MIN_WIN = 5.0, 55.0
# an example's accepted moves cut to the ones that do its job: the others keep the win % but allow the very threat the lesson says to stop
ONLY = {'counter2': ('Nc3', 'c3')}
THREADS = int(os.environ.get('SF_THREADS', 2))
# key, idea, game prefix, his move number, colour, the best move (SAN) the lesson teaches, the played move (SAN), the least win-chance gap, the engine's reply to the
# played move that the lesson text names (a tuple of acceptable SANs; None: the text names none)
EXAMPLES = [
    ('loose1', 1, '74265542', 18, 'b', 'Bxd4', 'Bg4', 50, None),
    ('loose2', 1, 'b74fa6ad', 32, 'b', 'Re2+', 'Rxe1', 25, None),
    ('counter1', 2, 'd63ac4ec', 29, 'b', 'g6', 'Rxa2', 55, ('Re8+',)),
    ('counter2', 2, '833a447a', 20, 'w', 'Nc3', 'cxd3', 30, ('Qxb2',)),
    ('quiet3', 3, '9d0d4e09', 20, 'b', 'Ne4', 'Nd5', 50, None),
    ('quiet2', 3, '6924eda7', 20, 'b', 'Na6', 'f6', 8, None),
    ('safe1', 4, '72f534bb', 28, 'w', 'Rxc7', 'Rff7', 70, ('c1=R+', 'c1=Q+')),
    ('safe4', 4, '385f7467', 17, 'b', 'Qc6', 'Ne4', 25, ('Qxd5+',)),
    ('pawns1', 5, '930228cb', 46, 'b', 'Nxf3', 'Nb3', 15, None),
]


def win(score, turn):
    s = score.pov(turn)
    cp = 10000 if s.is_mate() and s.mate() > 0 else -10000 if s.is_mate() else s.score()
    cp = max(-1000, min(1000, cp))
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)


def lines_of(eng, board, depth=22, secs=40, n=6):
    info = eng.analyse(board, chess.engine.Limit(depth=depth, time=secs), multipv=n)
    return [{'move': i['pv'][0], 'win': win(i['score'], board.turn), 'pv': i['pv'][:8]} for i in info if i.get('pv')]


def win_after(eng, board, move, depth=22):
    """-> (his win chance after `move`, the engine's line after it as SAN, up to 4 plies)"""
    b = board.copy(); b.push(move)
    if b.is_game_over():
        return (100.0 if b.is_checkmate() else 50.0), []
    i = eng.analyse(b, chess.engine.Limit(depth=depth, time=40))
    bb, line = b.copy(), []
    for m in i['pv'][:4]:
        line.append(bb.san(m)); bb.push(m)
    return 100 - win(i['score'], b.turn), line


def game_by_prefix(games, p):
    m = [g for g in games if g['id'].startswith(p)]
    if len(m) != 1:
        sys.exit(f'REFUSED: prefix {p} matches {len(m)} games')
    return m[0]


# the three practice trades the app shows: a real choice (nothing forces the capture), the trade is the engine's best, and each says what it does here.
# Kept here (not taken from data/positional.json), so a rebuilt positional set does not change them.
FIRST_TRADES = [
    {'id': 'm6wbcl7', 'fen': '8/8/1kn5/3B3R/7P/pP1P2P1/1r3PK1/8 w - - 0 40', 'me': 'w', 'accept': ['Bxc6'], 'why': 'Bxc6 trades off his knight. Then your rook can get behind his a-pawn, and your extra pawns decide.', 'win': 90.0},
    {'id': 'mjfw0da', 'fen': 'r3r1k1/5pbp/2Np2p1/4p1n1/2PP2q1/1P1Q2P1/P3RP1P/2BR2K1 w - - 0 23', 'me': 'w', 'accept': ['Bxg5'], 'why': 'His knight can check on f3 and start an attack. Bxg5 trades it off, and your two extra pawns stay.', 'win': 88.8},
    {'id': 'm3thfnl', 'fen': '1R6/4bk2/3p4/p2n4/Pn2B3/6RP/1p3PPK/8 w - - 0 41', 'me': 'w', 'accept': ['Bxd5+'], 'why': 'Bxd5+ trades a knight with check. If his b4 knight takes back, your b8 rook can take his b2 pawn.', 'win': 94.3},
]

PARTIAL = os.path.join(ROOT, 'tools', '.conv-lesson-partial.json')


def main():
    games = json.load(open(os.path.join(ROOT, 'data', 'games-seed.json')))
    done = json.load(open(PARTIAL)) if os.path.exists(PARTIAL) and '--fresh' not in sys.argv else {}
    eng = chess.engine.SimpleEngine.popen_uci(SF)
    eng.configure({'Threads': THREADS, 'Hash': 128})
    out, simp = [], []
    try:
        for key, idea, pre, mv, col, best_san, played_san, gap, reply in EXAMPLES:
            if key in done:
                out.append(done[key]); print(key, 'kept from the partial file', flush=True); continue
            g = game_by_prefix(games, pre)
            if g['color'] != col:
                sys.exit(f'REFUSED: {key}: colour {g["color"]} is not {col}')
            ply = (mv - 1) * 2 + (1 if col == 'b' else 0)
            b = chess.Board(g.get('startFen') or chess.STARTING_FEN)
            for s in g['san'][:ply]:
                b.push_san(s)
            if g['san'][ply] != played_san:
                sys.exit(f'REFUSED: {key}: the game has {g["san"][ply]} at move {mv}, not {played_san}')
            L = lines_of(eng, b)
            top = L[0]['win']
            fair = lambda l: l['win'] >= top - X and (top < MIN_WIN or l['win'] >= MIN_WIN)
            if len(L) == 6 and fair(L[-1]):   # the sixth line is still fair: more moves may be; an accept list cut there marks right answers wrong
                L = lines_of(eng, b, depth=18, secs=300, n=b.legal_moves.count())
                top = L[0]['win']
            accept = [l for l in L if fair(l)]
            sans = [b.san(l['move']) for l in accept]
            if key in ONLY:
                accept = [l for l in accept if b.san(l['move']) in ONLY[key]]
                sans = [b.san(l['move']) for l in accept]
            if best_san not in sans:
                sys.exit(f'REFUSED: {key}: depth 22 no longer accepts {best_san}: {sans}')
            k = sans.index(best_san)   # the move the lesson teaches comes first (the texts name it)
            accept.insert(0, accept.pop(k)); sans.insert(0, sans.pop(k))
            played = chess.Move.from_uci(g['uci'][ply])
            pw, refute = win_after(eng, b, played)
            if reply and (not refute or refute[0] not in reply):
                sys.exit(f'REFUSED: {key}: the engine no longer answers {played_san} with {reply}: {refute}')
            if top - pw < gap:
                sys.exit(f'REFUSED: {key}: {best_san} {top:.0f}% against {played_san} {pw:.0f}%: the gap {top - pw:.0f} is under {gap}')
            best = next(l for l in L if b.san(l['move']) == best_san)
            line = []
            bb = b.copy()
            for m in best['pv'][:6]:
                line.append(bb.san(m)); bb.push(m)
            row = {'key': key, 'idea': idea, 'id': g['id'], 'moveNo': mv, 'me': col, 'fen': b.fen(), 'prev': g['san'][ply - 1], 'prevUci': g['uci'][ply - 1], 'refute': refute,
                   'played': played_san, 'playedWin': round(pw, 1), 'accept': [{'san': s, 'win': round(l['win'], 1)} for s, l in zip(sans, accept)], 'line': line}
            out.append(row); done[key] = row; json.dump(done, open(PARTIAL, 'w'))
            print(key, f'{best_san} {top:.0f}% vs {played_san} {pw:.0f}% accepted {sans} refute {refute} many {row.get("many")}', flush=True)
        # the practice trades: his own positions and master positions where the best move is an equal-value trade and the win chance is 60% or more
        keep = '--keep-practice' in sys.argv   # only the examples are made again: the practice trades stay as they are
        if keep:
            simp = json.load(open(OUT))['simplify']
        pos = json.load(open(os.path.join(ROOT, 'data', 'positional.json')))
        V = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
        for x in ([] if keep else pos):
            if x['concept'] != 'simplify' or x['id'] in [t['id'] for t in FIRST_TRADES]:
                continue
            b = chess.Board(x['fen'])
            m = chess.Move.from_uci(x['best'])
            if not b.is_capture(m) or b.is_en_passant(m) or m.promotion:
                continue
            mover, taken = b.piece_at(m.from_square), b.piece_at(m.to_square)
            if mover.piece_type == chess.KING or V[mover.piece_type] != V[taken.piece_type]:
                continue
            b2 = b.copy(); b2.push(m)
            if not any(mm.to_square == m.to_square for mm in b2.legal_moves if b2.is_capture(mm)):
                continue  # not recaptured: not a trade
            w = win(eng.analyse(b, chess.engine.Limit(depth=16, time=6))['score'], b.turn)
            if w >= 60:
                simp.append({'id': x['id'], 'fen': x['fen'], 'me': x['color'], 'accept': [b.san(m)] + [b.san(chess.Move.from_uci(u)) for u in x['accept'] if u != x['best']], 'why': x['why'], 'win': round(w, 1)})
        simp = simp if keep else FIRST_TRADES + simp
        print('simplify items kept', len(simp), 'of', sum(1 for x in pos if x['concept'] == 'simplify'), flush=True)
    finally:
        eng.quit()
    json.dump({'about': 'tools/make_conv_lesson.py: Stockfish depth 22, MultiPV 6; win = his win chance; accepted = within 5 of the best and at least 55; every legal move when the sixth line was still within 5', 'examples': out, 'simplify': simp}, open(OUT, 'w'), indent=1)


if __name__ == '__main__':
    main()
