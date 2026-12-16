"""An independent static exchange evaluator for the tests of js/see.js (docs/specs/2026-12-16-safe-captures.md).

Independent means: python-chess `attackers`, hand-made piece removal on a board copy and `is_legal`, and a negamax with the right to stop,
never the code of js/see.js. Used by tools/make_see_fixture.py and tools/make_swaps.py.
venv: ~/chess-trainer-tools/.venv   Stockfish: /opt/homebrew/bin/stockfish (one process, Threads 2, Hash <= 256, every call has a time limit)
"""
import json
import math
import os
import chess
import chess.engine

VAL = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 0}
ORDER = {chess.PAWN: 1, chess.KNIGHT: 2, chess.BISHOP: 3, chess.ROOK: 4, chess.QUEEN: 5, chess.KING: 6}
LETTER = {chess.PAWN: 'p', chess.KNIGHT: 'n', chess.BISHOP: 'b', chess.ROOK: 'r', chess.QUEEN: 'q', chess.KING: 'k'}
SF = '/opt/homebrew/bin/stockfish'


class Skip(Exception):
    """A case the module does not value: promotion, en passant, a first capture that gives check."""


def _cheapest_key(board, f):
    return (ORDER[board.piece_at(f).piece_type], chess.square_name(f))


def _legal_captures(b, sq):
    """(legal from-squares, pseudo attackers) of the side to move on the hand-made board b."""
    pseudo = sorted(b.attackers(b.turn, sq), key=lambda f: _cheapest_key(b, f))
    legal = []
    for f in pseudo:
        p = b.piece_at(f)
        if p.piece_type == chess.PAWN and chess.square_rank(sq) in (0, 7):
            raise Skip('promotion capture in the sequence')
        if b.is_legal(chess.Move(f, sq)):
            legal.append(f)
    return pseudo, legal


def _san_line(board, sq, first_from, froms):
    """The SAN of the played captures, from real pushes on a copy (labels only)."""
    b = board.copy(stack=False)
    out = []
    for f in [first_from] + froms:
        m = chess.Move(f, sq)
        out.append(b.san(m))
        b.push(m)
    return out


def _run(board, first):
    """Play the exchange from the legal first capture `first`: -> dict with taken, froms, pieces, flags."""
    sq = first.to_square
    b = board.copy(stack=False)
    att0 = {c: set(b.attackers(c, sq)) for c in (chess.WHITE, chess.BLACK)}
    seq, taken, pins, xrays = [], [], False, False
    xlist, plist = [], []
    f = first.from_square
    step = 0
    froms = []
    while True:
        mover = b.piece_at(f)
        cap = b.piece_at(sq)
        taken.append(VAL[cap.piece_type])
        seq.append({'side': 'w' if mover.color else 'b', 'piece': LETTER[mover.piece_type], 'from': chess.square_name(f), 'to': chess.square_name(sq), 'takes': LETTER[cap.piece_type]})
        if step >= 1 and f not in att0[mover.color]:
            xrays = True
            xlist.append(('w' if mover.color else 'b', LETTER[mover.piece_type], chess.square_name(f)))
        froms.append(f)
        b.remove_piece_at(f)
        b.set_piece_at(sq, mover)
        b.turn = not b.turn
        seq[-1]['check'] = b.is_check()
        step += 1
        pseudo, legal = _legal_captures(b, sq)
        if not b.is_check():
            for p in pseudo:
                if p not in legal and b.piece_at(p).piece_type != chess.KING:
                    pins = True
                    plist.append(('w' if b.piece_at(p).color else 'b', LETTER[b.piece_at(p).piece_type], chess.square_name(p)))
        if not legal:
            break
        f = legal[0]
    return {'taken': taken, 'seq': seq, 'froms': froms, 'xray': xrays, 'pin': pins, 'xlist': xlist, 'plist': plist}


def _settle(taken):
    """Negamax with the right to stop after the first capture: value for the side that made capture 0."""
    n = len(taken)

    def v(k):  # best the side making capture k can still add, beyond what the other side then wins back
        if k >= n:
            return 0
        return max(0, taken[k] - v(k + 1))

    net = taken[0] - v(1)
    stop = n
    for k in range(1, n):
        if v(k) == 0:
            stop = k
            break
    return net, stop


def swap_of(board, move):
    """-> dict like js/see.js swapOf(fen, uci) (without detail), or raises Skip."""
    if not board.is_capture(move) or board.is_en_passant(move) or move.promotion:
        raise Skip('not a plain capture')
    if board.gives_check(move):
        raise Skip('the first capture gives check')
    sq = move.to_square
    best = None
    mine = None
    starts = []
    for f in sorted(board.attackers(board.turn, sq), key=lambda f: _cheapest_key(board, f)):
        m = chess.Move(f, sq)
        p = board.piece_at(f)
        if p.piece_type == chess.PAWN and chess.square_rank(sq) in (0, 7):
            continue
        if board.is_legal(m):
            starts.append(m)
    for m in starts:
        try:
            r = _run(board, m)
        except Skip:
            continue
        net, stop = _settle(r['taken'])
        if m == move:
            mine = (m, r, net, stop)
        if best is None or net > best[1]:
            best = (m.uci(), net)
    if mine is None:
        raise Skip('start not valued')
    m, r, net, stop = mine
    sans = _san_line(board, sq, r['froms'][0], r['froms'][1:])
    for s, san in zip(r['seq'], sans):
        s['san'] = san
    return {
        'seq': r['seq'], 'net': net, 'stopAt': stop, 'naive': r['taken'][0], 'bestStart': {'uci': best[0], 'net': best[1]},
        'flags': {'xray': r['xray'], 'pin': r['pin'], 'check': any(s['check'] for s in r['seq'][1:])},
        'xlist': r['xlist'], 'plist': r['plist'], 'taken': r['taken'],
    }


def relative_pin_among_attackers(board, sq):
    """True when an attacker of the square (either side) stands on a line between an enemy slider and a bigger piece of its own side."""
    for color in (chess.WHITE, chess.BLACK):
        for f in board.attackers(color, sq):
            p = board.piece_at(f)
            if p.piece_type == chess.KING:
                continue
            for df, dr in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                diag = df != 0 and dr != 0
                # walk both ways along the line through f: a slider of the enemy on one side, a bigger own piece on the other
                def first(sign):
                    x, y = chess.square_file(f) + sign * df, chess.square_rank(f) + sign * dr
                    while 0 <= x < 8 and 0 <= y < 8:
                        q = board.piece_at(chess.square(x, y))
                        if q:
                            return q
                        x, y = x + sign * df, y + sign * dr
                    return None
                a, c = first(1), first(-1)
                for s, t in ((a, c), (c, a)):
                    if s and t and s.color != color and t.color == color and t.piece_type != chess.KING and VAL[t.piece_type] > VAL[p.piece_type]:
                        ok = (s.piece_type in (chess.QUEEN, chess.BISHOP)) if diag else (s.piece_type in (chess.QUEEN, chess.ROOK))
                        if ok:
                            return True
    return False


def abs_pinned_attackers(board, sq):
    """Attackers (either side) that are pinned to their king."""
    out = []
    for color in (chess.WHITE, chess.BLACK):
        for f in board.attackers(color, sq):
            if board.piece_at(f).piece_type != chess.KING and board.is_pinned(color, f):
                out.append((color, f))
    return out


# ---- Stockfish ----
def win_w(cp):
    c = max(-1000, min(1000, cp))
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * c)) - 1)


class Engine:
    def __init__(self, depth=18, secs=10, cache_file=None):
        self.e = chess.engine.SimpleEngine.popen_uci(SF)
        self.e.configure({'Threads': 2, 'Hash': 128})
        self.depth, self.secs, self.cache, self.cache_file = depth, secs, {}, cache_file
        if cache_file and os.path.exists(cache_file):
            self.cache = {tuple(k.split('|', 1)[0:1]) + (k.split('|')[1] == 'True',): v for k, v in json.load(open(cache_file)).items()}

    def win(self, fen, color):
        """Win chance 0..100 for `color` (True = white) in this position, from the engine's best line."""
        key = (fen, color)
        if key not in self.cache:
            b = chess.Board(fen)
            if b.is_game_over():
                s = 100 if b.is_checkmate() and b.turn != color else (0 if b.is_checkmate() else 50)
            else:
                info = self.e.analyse(b, chess.engine.Limit(depth=self.depth, time=self.secs))
                sc = info['score'].white()
                cp = (10000 if sc.mate() > 0 else -10000) if sc.is_mate() else sc.score()
                w = win_w(cp)
                s = w if color else 100 - w
            self.cache[key] = s
            if self.cache_file:
                json.dump({f'{k[0]}|{k[1]}': v for k, v in self.cache.items()}, open(self.cache_file, 'w'))
        return self.cache[key]

    def gap(self, board, move):
        """Win chance before (best line) minus after the capture, for the mover."""
        color = board.turn
        before = self.win(board.fen(), color)
        b2 = board.copy(stack=False)
        b2.push(move)
        after = self.win(b2.fen(), color)
        return before - after

    def close(self):
        self.e.quit()


def agree(net, gap, trade=False):
    """True / False / None (grey zone: a gap between 5 and 6, dropped and not a failure), as in the spec:
    net <= -2 needs gap >= 10; net == -1 needs 6 or more; net >= 0 needs 5 or less, or, for a trade item, 8 or more."""
    if 5 < gap < 6:
        return None
    if net <= -2:
        return gap >= 10
    if net == -1:
        return gap >= 6
    return gap <= 5 or (trade and gap >= 8)
