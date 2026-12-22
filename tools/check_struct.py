#!/usr/bin/env python3
"""Checks data/struct-<id>.json (every structure in STRUCTS below): the board claims and, with Stockfish, the chess claims.

    ~/chess-trainer-tools/.venv/bin/python tools/check_struct.py             # everything, depth 22 (cached)
    ~/chess-trainer-tools/.venv/bin/python tools/check_struct.py --no-engine # the board claims only
    ~/chess-trainer-tools/.venv/bin/python tools/check_struct.py --only iqp  # one structure

What it checks:
  - every position is legal and every move in it can be played;
  - practice positions are in their structure:
      sicilian and sicblack: White no d-pawn, e-pawn on e4/e5; Black no c-pawn, d-pawn on d5, d6 or d7;
      iqp: one side has a pawn on its own fourth rank of the d-file (d4, or d5 for Black), no c- or e-pawn, and the other no d-pawn;
      caro: White a pawn on d4, a c-pawn and no e-pawn; Black no d-pawn, a pawn on e6, and the c-pawn on c6 or still on c7;
      chain: White pawns on d4 and e5, Black on d5 and e6; a c-pawn may be at home, on c3, c5, c6 or gone;
      carlsbad: White pawns on d4 and e2 or e3 and no c-pawn, Black pawns on d5 and c6 and no e-pawn;
  - no two practice positions are equal up to mirror or colour swap, in either file;
  - the `check` claims next to a sentence (who attacks what, which pawns are gone, what a line leaves);
  - master moves and accepted answers are within 0.7 pawns (or 8 points of winning chances) of the best;
  - in "which plan" questions the right plan beats every wrong one by 0.7 pawns or 8 points;
  - every line quoted against a wrong plan stays that much worse at its end;
  - in the check (day 7) the answer is the best move and clearly ahead of the second.
Results are cached in tools/check_struct_cache.json: a rerun only searches what is new.
"""
import json
import math
import os
import sys

import chess
import chess.engine

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STRUCTS = ['sicilian', 'iqp', 'caro', 'chain', 'sicblack', 'carlsbad']   # as in js/struct.js
ONLY = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
CACHE = os.path.join(ROOT, 'tools', 'check_struct_cache.json')
STOCKFISH = os.environ.get('STOCKFISH', '/opt/homebrew/bin/stockfish')
THREADS = int(os.environ.get('THREADS', '3'))
DEPTH = int(sys.argv[sys.argv.index('--depth') + 1]) if '--depth' in sys.argv else 22
USE_ENGINE = '--no-engine' not in sys.argv

FAILS = []
NOTES = []


def fail(where, msg):
    FAILS.append(f'{where}: {msg}')
    print('FAIL', where, msg, flush=True)


def note(where, msg):
    NOTES.append(f'{where}: {msg}')
    print('  ', where, msg, flush=True)


def win(cp):
    return 100 / (1 + math.exp(-0.00368208 * cp))


def clearly_better(a, b):
    """a clearly beats b (both centipawns, same point of view)."""
    return a - b >= 70 or win(a) - win(b) >= 8


def close_to(best, cp):
    return best - cp <= 70 or win(best) - win(cp) <= 8


# ---------- board claims ----------
def sq(name):
    return chess.parse_square(name)


def color(c):
    return chess.WHITE if c == 'w' else chess.BLACK


def pawn_files(board, c):
    return {chess.FILE_NAMES[chess.square_file(s)] for s in board.pieces(chess.PAWN, color(c))}


def play(board, sans):
    b = board.copy()
    for s in sans:
        b.push_san(s)
    return b


def claim(board, c):
    kind, args = c[0], c[1:]
    if kind == 'nopawn_file':
        return args[0] not in pawn_files(board, args[1])
    if kind == 'pawn_file':
        return args[0] in pawn_files(board, args[1])
    if kind == 'piece':
        p = board.piece_at(sq(args[0]))
        return bool(p) and p.symbol() == args[1]
    if kind == 'attacks':
        return bool(board.piece_at(sq(args[0]))) and sq(args[1]) in board.attacks(sq(args[0]))
    if kind == 'after':
        return claim(play(board, args[0].split()), args[1:])
    if kind == 'nopawn_attacks':
        return not any(board.piece_type_at(s) == chess.PAWN for s in board.attackers(color(args[1]), sq(args[0])))
    if kind == 'nopawn_can_ever':
        # no pawn of that colour stands where it could ever come to attack the square without capturing
        target, c_ = sq(args[0]), color(args[1])
        f, r = chess.square_file(target), chess.square_rank(target)
        for s in board.pieces(chess.PAWN, c_):
            behind = chess.square_rank(s) < r if c_ == chess.WHITE else chess.square_rank(s) > r
            if abs(chess.square_file(s) - f) == 1 and behind:
                return False
        return True
    if kind == 'unattacked':
        return not board.attackers(color(args[1]), sq(args[0]))
    if kind == 'nodefender':
        p = board.piece_at(sq(args[0]))
        return bool(p) and not board.attackers(p.color, sq(args[0]))
    if kind == 'bishops':
        return len(board.pieces(chess.BISHOP, color(args[0]))) == int(args[1])
    if kind == 'check':
        return board.is_check()
    if kind == 'only_attacker':
        return set(board.attackers(color(args[1]), sq(args[0]))) == {sq(args[2])}
    raise ValueError(f'unknown claim {kind}')


def claims(where, board, x):
    for c in x.get('check', []):
        try:
            ok = claim(board, c)
        except ValueError as e:
            ok = False
            note(where, str(e))
        if not ok:
            fail(where, f'claim {c} is false in {board.fen()}')


def open_sicilian(board):
    w = list(board.pieces(chess.PAWN, chess.WHITE))
    b = list(board.pieces(chess.PAWN, chess.BLACK))
    white_ok = not any(chess.square_file(s) == 3 for s in w) and any(chess.square_file(s) == 4 and chess.square_rank(s) in (3, 4) for s in w)
    black_ok = not any(chess.square_file(s) == 2 for s in b) and any(chess.square_file(s) == 3 and chess.square_rank(s) in (4, 5, 6) for s in b)
    return white_ok and black_ok


def isolated_queen_pawn(board):
    for c, home in ((chess.WHITE, chess.D4), (chess.BLACK, chess.D5)):
        if board.piece_at(home) != chess.Piece(chess.PAWN, c):
            continue
        files = [chess.square_file(s) for s in board.pieces(chess.PAWN, c)]
        theirs = [chess.square_file(s) for s in board.pieces(chess.PAWN, not c)]
        if 2 not in files and 4 not in files and files.count(3) == 1 and 3 not in theirs:
            return True
    return False


def caro_kann(board):
    if board.piece_at(chess.D4) != chess.Piece(chess.PAWN, chess.WHITE):
        return False
    files = [chess.square_file(s) for s in board.pieces(chess.PAWN, chess.WHITE)]
    theirs = [chess.square_file(s) for s in board.pieces(chess.PAWN, chess.BLACK)]
    pawn = chess.Piece(chess.PAWN, chess.BLACK)
    return (files.count(3) == 1 and 2 in files and 4 not in files and 3 not in theirs
            and board.piece_at(chess.E6) == pawn and pawn in (board.piece_at(chess.C6), board.piece_at(chess.C7)))


def pawn_chain(board):
    """White pawns on d4 and e5, Black pawns on d5 and e6; a c-pawn may be at home, on c3, c5, c6 or gone."""
    if not all(board.piece_at(sq(at)) == chess.Piece(chess.PAWN, color(c)) for at, c in (('d4', 'w'), ('e5', 'w'), ('d5', 'b'), ('e6', 'b'))):
        return False
    for c, ok in (('w', ('c2', 'c3')), ('b', ('c7', 'c6', 'c5'))):
        cs = [s for s in board.pieces(chess.PAWN, color(c)) if chess.square_file(s) == 2]
        if len(cs) > 1 or (cs and chess.square_name(cs[0]) not in ok):
            return False
    return True


def carlsbad(board):
    """White pawns on d4 and e2 or e3 with the c-pawn gone, Black pawns on d5 and c6 with the e-pawn gone."""
    if not all(board.piece_at(sq(at)) == chess.Piece(chess.PAWN, color(c)) for at, c in (('d4', 'w'), ('d5', 'b'), ('c6', 'b'))):
        return False
    files = [chess.square_file(s) for s in board.pieces(chess.PAWN, chess.WHITE)]
    theirs = [chess.square_file(s) for s in board.pieces(chess.PAWN, chess.BLACK)]
    e_home = any(board.piece_at(sq(at)) == chess.Piece(chess.PAWN, chess.WHITE) for at in ('e2', 'e3'))
    return e_home and 2 not in files and 4 not in theirs and files.count(3) == 1 and theirs.count(3) == 1


IN = {'sicilian': open_sicilian, 'iqp': isolated_queen_pawn, 'caro': caro_kann, 'chain': pawn_chain, 'sicblack': open_sicilian, 'carlsbad': carlsbad}
in_structure = open_sicilian   # set for each file in main()


def key_of(board):
    """The same for a position, its left-right mirror and its colour swap."""
    keys = []
    for b in (board, board.mirror()):
        for x in (b, b.transform(chess.flip_horizontal)):
            keys.append(f'{x.board_fen()} {"w" if x.turn else "b"}')
    return min(keys)


def position(where, fen):
    b = chess.Board(fen)
    if not b.is_valid():
        fail(where, f'illegal position {fen} ({b.status()!r})')
    return b


# ---------- engine ----------
class Engine:
    def __init__(self):
        self.cache = {}
        if os.path.exists(CACHE):
            with open(CACHE) as f:
                self.cache = json.load(f)
        self.sf = None

    def score(self, board, move=None, depth=DEPTH, exclude=None):
        """(centipawns for the side to move, best or given move uci). `exclude`: the best move that is not this one."""
        key = f'{board.fen()}|{depth}|{move.uci() if move else "*"}' + (f'|not {exclude.uci()}' if exclude else '')
        if key not in self.cache:
            if not self.sf:
                self.sf = chess.engine.SimpleEngine.popen_uci(STOCKFISH)
                self.sf.configure({'Threads': THREADS, 'Hash': 256})
            roots = [move] if move else None
            if exclude:
                roots = [m for m in board.legal_moves if m != exclude]
            info = self.sf.analyse(board, chess.engine.Limit(depth=depth), root_moves=roots)
            self.cache[key] = [info['score'].pov(board.turn).score(mate_score=10000), info['pv'][0].uci() if info.get('pv') else '']
            with open(CACHE, 'w') as f:
                json.dump(self.cache, f, indent=0, sort_keys=True)
        return self.cache[key]

    def close(self):
        if self.sf:
            self.sf.quit()


ENGINE = Engine() if USE_ENGINE else None


def pawns(cp):
    return f'{cp / 100:+.2f}'


# ---------- the checks ----------
def check_day1(D, seen):
    for i, s in enumerate(D['day1']['steps']):
        where = f'day1 step {i + 1}'
        b = position(where, s['fen'])
        if not in_structure(b):
            fail(where, 'not in the structure')
        claims(where, b, s)
        for a, _ in s.get('arrows', []):
            sq(a[:2]), sq(a[2:4])
        if s['t'] == 'pick' and sum(1 for o in s['options'] if o['ok']) != 1:
            fail(where, 'a question needs exactly one right option')
        p = s.get('proof')
        if p and ENGINE:
            pb = chess.Board(p['fen'])
            best = ENGINE.score(pb)[0]
            good = ENGINE.score(pb, pb.parse_san(p['good']))[0]
            bad = ENGINE.score(pb, pb.parse_san(p['bad']))[0]
            note(where, f'{p["good"]} {pawns(good)} (best {pawns(best)}), {p["bad"]} {pawns(bad)}')
            if not close_to(best, good) or best - good > 30:
                fail(where, f'{p["good"]} is not the best move here ({pawns(good)} against {pawns(best)})')
            if good - bad < p['margin'] * 100:
                fail(where, f'{p["good"]} beats {p["bad"]} by only {pawns(good - bad)}')


def check_games(D, seen):
    for day, games in D['games'].items():
        for m in games:
            name = f'{day} {m["w"]}-{m["b"]}'
            if m['winner'] != ('w' if m['result'] == '1-0' else 'b'):
                fail(name, 'winner and result disagree')
            b = chess.Board()
            moments = {x['ply']: x for x in m['moments']}
            inside = 0
            for ply, san in enumerate(m['san']):
                mv = b.parse_san(san)
                x = moments.get(ply)
                if x:
                    where = f'{name} move {ply // 2 + 1} {san}'
                    inside += in_structure(b)
                    if b.turn != color(m['winner']):
                        fail(where, 'the moment is not the winner to move')
                    if x['uci'] != mv.uci() or x['san'] != san:
                        fail(where, 'moment move differs from the game')
                    for u in x['accept']:
                        if chess.Move.from_uci(u) not in b.legal_moves:
                            fail(where, f'accepted move {u} is illegal')
                    claims(where, b, x)
                    k = key_of(b)
                    if k in seen:
                        fail(where, f'same position as {seen[k]}')
                    seen[k] = where
                    if ENGINE:
                        best, bm = ENGINE.score(b)
                        parts = [f'best {chess.Move.from_uci(bm).uci()} {pawns(best)}']
                        for u in x['accept']:
                            cp = ENGINE.score(b, chess.Move.from_uci(u))[0]
                            parts.append(f'{b.san(chess.Move.from_uci(u))} {pawns(cp)}')
                            if not close_to(best, cp):
                                fail(where, f'{b.san(chess.Move.from_uci(u))} {pawns(cp)} is much worse than {b.san(chess.Move.from_uci(bm))} {pawns(best)}')
                        note(where, ', '.join(parts))
                b.push(mv)
            if len(moments) != len(m['moments']) or any(p >= len(m['san']) for p in moments):
                fail(name, 'bad moment plies')
            if inside * 2 < len(moments):
                fail(name, f'only {inside} of {len(moments)} moments are in the structure')


def practice(where, fen, seen):
    b = position(where, fen)
    if not in_structure(b):
        fail(where, 'not in the structure')
    k = key_of(b)
    if k in seen:
        fail(where, f'same position as {seen[k]}')
    seen[k] = where
    return b


def check_day4(D, seen):
    for i, x in enumerate(D['day4']):
        where = f'day4 position {i + 1}'
        b = practice(where, x['fen'], seen)
        claims(where, b, x)
        b.parse_san(x['played'])
        right = [p for p in x['plans'] if p.get('ok')]
        if len(x['plans']) != 3 or len(right) != 1:
            fail(where, 'needs three plans, one right')
            continue
        right = right[0]
        if right['move'] not in x['accept']:
            fail(where, 'the right plan\'s move is not accepted')
        for san in x['accept']:
            b.parse_san(san)
        for p in x['plans']:
            if p.get('line'):
                play(b, p['line'])
        if not ENGINE:
            continue
        best = ENGINE.score(b)[0]
        rcp = ENGINE.score(b, b.parse_san(right['move']))[0]
        parts = [f'best {pawns(best)}', f'right {right["move"]} {pawns(rcp)}']
        for san in x['accept']:
            cp = ENGINE.score(b, b.parse_san(san))[0]
            if not close_to(best, cp):
                fail(where, f'accepted {san} {pawns(cp)} is much worse than the best {pawns(best)}')
        for p in x['plans']:
            if p is right:
                moves, want_bad = [], False
            else:
                moves, want_bad = [p['move']] + p.get('also', []), True
            for san in moves:
                cp = ENGINE.score(b, b.parse_san(san))[0]
                parts.append(f'wrong {san} {pawns(cp)}')
                if not clearly_better(rcp, cp):
                    fail(where, f'right plan {pawns(rcp)} is not clearly better than {san} {pawns(cp)}')
            costs = p.get('costs')  # a reply the text calls too expensive: after it the mover is at least as well off
            if costs:
                cp = ENGINE.score(play(b, costs))[0]
                parts.append(f'after {" ".join(costs)} {pawns(cp)}')
                if cp < rcp + 50:
                    fail(where, f'{" ".join(costs)} does not cost the other side: {pawns(cp)} against {pawns(rcp)}')
            line = p.get('line')
            if line:
                end = play(b, line)
                cp = ENGINE.score(end)[0]
                cp = cp if end.turn == b.turn else -cp
                parts.append(f'after {" ".join(line)} {pawns(cp)}')
                if want_bad and not clearly_better(rcp, cp):
                    fail(where, f'after {" ".join(line)} the mover has {pawns(cp)}, not clearly worse than {pawns(rcp)}')
                if not want_bad and not close_to(rcp, cp):
                    fail(where, f'after {" ".join(line)} the mover has {pawns(cp)}, clearly worse than {pawns(rcp)}')
        note(where, ', '.join(parts))


def check_play(D, seen):
    for name in ('day5', 'day6'):
        x = D[name]
        b = practice(name, x['fen'], seen)
        claims(name, b, x)
        me = color(x['me'])
        if b.turn != me:
            fail(name, 'he is not to move')
        g = x['goal']
        end = b.copy()
        reached = False
        for san in x['line']:
            end.push_san(san)
            if g['type'] == 'outpost':
                p = end.piece_at(sq(g['square']))
                his = [s for s in end.attackers(not me, sq(g['square'])) if end.piece_type_at(s) in (chess.KNIGHT, chess.BISHOP, chess.PAWN)]
                reached = reached or (bool(p) and p.piece_type == chess.KNIGHT and p.color == me and not his)
            elif g['type'] == 'blockade':
                p, q = end.piece_at(sq(g['square'])), end.piece_at(sq(g['pawn']))
                reached = reached or (bool(p) and p.color == me and p.piece_type not in (chess.PAWN, chess.KING)
                                      and bool(q) and q.piece_type == chess.PAWN and q.color != me)
            else:
                p = end.piece_at(sq(g['to']))
                reached = reached or (bool(p) and p.piece_type == chess.PAWN and p.color == me and not end.piece_at(sq(g['from'])))
        if not reached:
            fail(name, 'the master line does not reach the goal')
        if g['type'] == 'blockade':
            start = b.piece_at(sq(g['square']))
            if start and start.color == me:
                fail(name, 'the goal is already there at the start')
        if ENGINE:
            cp = ENGINE.score(b)[0]
            after = ENGINE.score(end)[0]
            after = after if end.turn == me else -after
            note(name, f'start {pawns(cp)} ({win(cp):.0f}%), after the master line {pawns(after)} ({win(after):.0f}%)')
            if not 35 <= win(cp) <= 85:
                fail(name, f'the start is not a fair game: {win(cp):.0f}%')
            if win(after) < g['ok']:
                fail(name, f'the master line ends below the goal\'s {g["ok"]}%')


def check_check(D, seen):
    if len(D['check']) != 8:
        fail('check', 'needs eight positions')
    if len({x['key'] for x in D['check']}) != len(D['check']):
        fail('check', 'keys repeat')
    for x in D['check']:
        where = f'check {x["key"]}'
        b = practice(where, x['fen'], seen)
        claims(where, b, x)
        moves = [b.parse_san(s) for s in x['accept']]
        if chess.Move.from_uci(x['last']).to_square is None:
            fail(where, 'no last move')
        if not ENGINE:
            continue
        best, bm = ENGINE.score(b)
        mine = ENGINE.score(b, moves[0])[0]
        other, om = ENGINE.score(b, exclude=moves[0])
        note(where, f'{x["accept"][0]} {pawns(mine)} (best {pawns(best)}), next {b.san(chess.Move.from_uci(om))} {pawns(other)}')
        if best - mine > 25:
            fail(where, f'{x["accept"][0]} {pawns(mine)} is not the best {b.san(chess.Move.from_uci(bm))} {pawns(best)}')
        if not clearly_better(mine, other):
            fail(where, f'{x["accept"][0]} {pawns(mine)} is not clearly ahead of {b.san(chess.Move.from_uci(om))} {pawns(other)}')


def main():
    global in_structure
    seen, ran = {}, []
    try:
        for sid in STRUCTS:
            if ONLY and sid != ONLY:
                continue
            with open(os.path.join(ROOT, 'data', f'struct-{sid}.json')) as f:
                D = json.load(f)
            print(f'== {sid}', flush=True)
            if D['id'] != sid:
                fail(sid, 'the id in the file differs from its name')
            in_structure = IN[sid]
            before = len(FAILS)
            check_day4(D, seen)
            check_play(D, seen)
            check_check(D, seen)
            check_games(D, seen)
            check_day1(D, seen)
            ran.append(f'{sid}: {len(FAILS) - before} failure(s)')
    finally:
        if ENGINE:
            ENGINE.close()
    print(f'\n{len(FAILS)} failure(s), {len(seen)} different positions, depth {DEPTH if ENGINE else "none"}; ' + ', '.join(ran))
    for x in FAILS:
        print('  ', x)
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
