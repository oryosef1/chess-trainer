"""Build data/rookc-tb.json, the tablebase and Stockfish answers behind the rook-endgame course (js/rookcdata.js), and check every claim of the course.

  ~/chess-trainer-tools/.venv/bin/python tools/rookc_build.py [--only lesson[,lesson]] [--depth 24] [--alts 2] [--threads 6] [--no-write]

For every position of every lesson (demo lines and practice positions) the lichess tablebase (https://tablebase.lichess.ovh/standard, 7 pieces or fewer,
User-Agent chess-trainer-dev/1.0, one request a second, every answer kept in ~/chess-trainer-tools/rookc-api-cache.json) says the exact result, and for
8 pieces or more Stockfish says it at depth 24 or more (/opt/homebrew/bin/stockfish). A claim that does not hold stops the build (exit 1) with the position.
The file holds what the app needs to play a position out without the network (js/rookc.js): for each node c (result for the side to move), b (best move),
and for the player's turns m (the result after each legal move); for each Stockfish-only position sf (cp, depth, best).
The practice tree: the player's best move and the engine's best reply to the end (a queen, a mate, or the held moves), and at the first three turns the other
good moves one step deep (they are graded by the same file; deeper than that the app's own Stockfish takes over).
A lesson with `follow` also promises that its hint can be followed literally: every move the hint suggests, against the reply the app plays (the node's
`b`), for the whole hold, must keep the result. Those positions and replies are kept in the file (tests/rookc.test.mjs walks them).
"""
import sys, json, os, time, argparse, subprocess, urllib.request
import chess, chess.engine

SF = '/opt/homebrew/bin/stockfish'
CACHE = os.path.expanduser('~/chess-trainer-tools/rookc-api-cache.json')
OUT = 'data/rookc-tb.json'
NORM = {'win': 'w', 'loss': 'l', 'draw': 'd', 'cursed-win': 'd', 'blessed-loss': 'd'}
FLIP = {'w': 'l', 'l': 'w', 'd': 'd'}
WORD = {'w': 'win', 'd': 'draw', 'l': 'loss'}
try: API = json.load(open(CACHE))
except Exception: API = {}
queries = 0


def key4(fen): return ' '.join(fen.split(' ')[:4])


def api(fen):
    """-> {'c': result for the side to move, 'moves': [{uci, c (result for the mover after the move), dtz}] best first} or exits."""
    global queries
    k = key4(chess.Board(fen).fen())
    if k in API:
        r = API[k]
        if 'cat' in r:      # the same file is written by tools/rookc_cards.py in the API's own words: convert once
            r = API[k] = {'c': NORM[r['cat']], 'dtz': r.get('dtz'), 'moves': [{'uci': m['uci'], 'c': FLIP[NORM[m['cat']]], 'dtz': m.get('dtz')} for m in r['moves']]}
        return r
    url = 'https://tablebase.lichess.ovh/standard?fen=' + k.replace(' ', '_')
    d = None
    for i in range(8):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'chess-trainer-dev/1.0'})
            d = json.load(urllib.request.urlopen(req, timeout=20)); break
        except Exception:
            time.sleep(min(60, 3 * (i + 1) ** 2))
    if d is None: raise SystemExit('tablebase unreachable for ' + fen)
    queries += 1
    time.sleep(1.0)
    r = {'c': NORM[d['category']], 'dtz': d.get('dtz'), 'moves': [{'uci': m['uci'], 'c': FLIP[NORM[m['category']]], 'dtz': m.get('dtz')} for m in d['moves']]}
    API[k] = r
    if queries % 20 == 0: json.dump(API, open(CACHE, 'w'))
    return r


def philidor_moves(b):
    """The hint of the Philidor lesson as a rule, for the side to move (the defender) -> (moves, free). Rook moves that do not hang it: to the third rank until
    the pawn steps onto it, then to the far rank or a check from behind, then more checks from behind. free: the hint picks no move and at least one of these
    must hold (in check: every legal move; the rook is on the third rank and cannot move along it, a trade is offered: the king moves). No moves once the pawn
    or a rook is gone. The same rule is in tests/rookc.test.mjs."""
    me = b.turn; him = not me
    pawns = list(b.pieces(chess.PAWN, him)); rooks = list(b.pieces(chess.ROOK, me))
    if not pawns or not rooks or not b.pieces(chess.ROOK, him): return [], False
    if b.is_check(): return list(b.legal_moves), True
    def rank(sq): return chess.square_rank(sq) if me else 7 - chess.square_rank(sq)
    def after(m):
        c = b.copy(); c.push(m); return c
    ms = [m for m in b.legal_moves if m.from_square == rooks[0] and not after(m).attackers(him, m.to_square)]
    if rank(pawns[0]) > 2:
        third = [m for m in ms if rank(m.to_square) == 2]
        if third or rank(rooks[0]) != 2: return third, False
        return [m for m in b.legal_moves if m.from_square != rooks[0]], True
    hk = b.king(him)
    behind = [m for m in ms if after(m).is_check() and chess.square_file(m.to_square) == chess.square_file(hk) and rank(m.to_square) > rank(hk)]
    if rank(rooks[0]) < 6:                                              # all the way back: the farthest safe square up the file
        up = [m for m in ms if chess.square_file(m.to_square) == chess.square_file(rooks[0]) and rank(m.to_square) > rank(rooks[0])]
        far = max((rank(m.to_square) for m in up), default=-1)
        return [m for m in ms if m in behind or m in up and rank(m.to_square) == far], False
    return behind or [m for m in ms if rank(m.to_square) == rank(rooks[0])], False


HINTS = {'philidor': philidor_moves}


def in_front(b, ucis):
    """the lessons' other rule, where the hint picks no move: the king stays in front of the pawn as long as it can, so of the king moves only those
    nearest the pawn's queening square (a block or a capture stays)"""
    me = b.turn; pawn = list(b.pieces(chess.PAWN, not me))[0]; goal = chess.square(chess.square_file(pawn), 0 if me else 7)
    far = {u: chess.square_distance(chess.Move.from_uci(u).to_square, goal) for u in ucis if chess.Move.from_uci(u).from_square == b.king(me)}
    return [u for u in ucis if u not in far or far[u] == min(far.values())]


class Eng:
    def __init__(self, depth, threads=6):
        self.e = chess.engine.SimpleEngine.popen_uci(SF); self.e.configure({'Threads': threads, 'Hash': 512 if threads > 1 else 64}); self.depth = depth
    def best(self, board, among, depth=14):
        """the engine's choice among the moves `among` (uci list)"""
        if len(among) == 1: return among[0]
        info = self.e.analyse(board, chess.engine.Limit(depth=depth), root_moves=[chess.Move.from_uci(u) for u in among])
        return info['pv'][0].uci()
    def score(self, board, depth=None, multipv=1):
        infos = self.e.analyse(board, chess.engine.Limit(depth=depth or self.depth), multipv=multipv)
        return infos if multipv > 1 else infos
    def quit(self): self.e.quit()


class Build:
    def __init__(self, eng, depth, alts):
        self.eng = eng; self.depth = depth; self.alts = alts
        self.nodes = {}; self.sf = {}; self.problems = []; self.warn = []

    def fail(self, where, msg): self.problems.append(f'{where}: {msg}')

    # ----- one tablebase node -----
    def node(self, fen, user):
        """record the node of a position; user = the side to move is the player (it also gets m). Returns the node dict."""
        k = key4(chess.Board(fen).fen())
        n = self.nodes.get(k)
        if n and (not user or 'm' in n) and 'b' in n: return n
        r = api(fen); b = chess.Board(fen)
        mv = r['moves']
        if not mv:                        # checkmate or stalemate: no move
            n = {'c': r['c']}; self.nodes[k] = n; return n
        first = mv[0]['c']
        same = [m['uci'] for m in mv if m['c'] == first]
        if first == 'd' and len(same) > 1: best = self.eng.best(b, same)      # a drawn position: the engine's strongest try among the drawing moves
        else: best = mv[0]['uci']                                             # a win: the fastest (the player) / a loss: the longest resistance
        n = {'c': r['c'], 'b': best}
        if user: n['m'] = ' '.join(m['uci'] + m['c'] for m in mv)
        if k in self.nodes: self.nodes[k].update(n); n = self.nodes[k]
        else: self.nodes[k] = n
        return n

    def goodmoves(self, n, want):
        """the player's moves that keep the result, best first (the node's best move leads)"""
        ms = [(t[:-1], t[-1]) for t in n['m'].split(' ')]
        ok = [u for u, c in ms if (c == 'w' if want == 'w' else c in 'wd')]
        if n['b'] in ok: ok.remove(n['b']); ok.insert(0, n['b'])
        return ok

    # ----- a practice position's tree -----
    def tree(self, where, P, goal):
        fen, me = P['fen'], P['me'] == 'w'
        want = 'w' if P['verdict'] == 'win' else 'd'
        b = chess.Board(fen)
        r = api(fen); c0 = r['c'] if b.turn == me else FLIP[r['c']]
        if c0 != want: self.fail(where, f"verdict is {WORD[c0]} for the player, the lesson says {P['verdict']}: {fen}"); return
        maxmoves = goal.get('moves', 12) if goal['type'] == 'hold' else goal.get('max', 40)
        # the main chain
        cur = chess.Board(fen); k = 0; chain = []
        if cur.turn != me:                 # the engine moves first
            n = self.node(cur.fen(), False)
            if 'b' not in n: self.fail(where, 'no move at the start'); return
            cur.push_uci(n['b'])
        for ply in range(60):
            if cur.is_game_over(): break
            n = self.node(cur.fen(), True)
            if 'b' not in n: break
            good = self.goodmoves(n, want)
            if not good: self.fail(where, f'no good move at {cur.fen()}'); return
            if k == 0: print(f"   {where}: {len(good)} good first move(s) of {len(n['m'].split(' '))}: {' '.join(good[:6])}", flush=True)
            if k < 3 and self.alts:                      # the other good moves, one step deep
                for u in good[1:1 + self.alts]:
                    c2 = cur.copy(); c2.push_uci(u)
                    if not c2.is_game_over() and not self.ends(c2, me, goal, True, u):
                        n2 = self.node(c2.fen(), False)
                        if 'b' in n2:
                            c2.push_uci(n2['b'])
                            if not c2.is_game_over(): self.node(c2.fen(), True)
            u = good[0]; promo = len(u) == 5
            cur.push_uci(u); k += 1
            if self.ends(cur, me, goal, promo, u) or cur.is_game_over(): break
            if goal['type'] == 'hold' and k >= maxmoves: break
            if k >= maxmoves: self.fail(where, f'the best line takes more than {maxmoves} moves'); return
            n2 = self.node(cur.fen(), False)
            if 'b' not in n2: break
            cur.push_uci(n2['b'])
        else:
            self.fail(where, 'the best line does not end'); return
        if goal['type'] == 'promote' and not (cur.is_checkmate() or self.ends(cur, me, goal, promo, u)):
            self.fail(where, f'the best line ends without a queen or a mate: {cur.fen()}'); return
        if goal['type'] == 'hold' and k < maxmoves and not self.dead(cur):
            if not (cur.is_game_over()): self.fail(where, f'the hold ends early at {cur.fen()} (move {k})')
        print(f'   {where}: best line {k} moves, nodes so far {len(self.nodes)}', flush=True)

    def dead(self, b):
        return not any(p.piece_type == chess.PAWN for p in b.piece_map().values()) and self.nodes.get(key4(b.fen()), {}).get('c') == 'd'

    def ends(self, b, me, goal, promoted, uci):
        if goal['type'] == 'promote':
            if promoted and len(uci) == 5: return True
            him = not me
            if not any(p.color == him and p.piece_type != chess.KING for p in b.piece_map().values()): return True
        return False

    # ----- the hint, followed literally -----
    def follow(self, where, P, hint, turns=12):
        """every move the hint suggests, against the reply the app plays, for the whole hold: none may lose and at least one must exist.
        Every position met is recorded, so the app has the same replies and the test can walk the same lines offline."""
        me = P['me'] == 'w'; b = chess.Board(P['fen'])
        if b.turn != me: b.push_uci(self.node(b.fen(), False)['b'])
        seen = {}; stack = [(b, 0)]
        while stack:
            b, k = stack.pop()
            if b.is_game_over() or k >= turns: continue
            if not (b.pieces(chess.PAWN, not me) and b.pieces(chess.ROOK, me) and b.pieces(chess.ROOK, not me)): continue
            key = key4(b.fen())
            if seen.get(key, turns) <= k: continue
            seen[key] = k
            if len(seen) > 500: self.fail(where, 'the hint leads to too many positions to check'); return
            got, free = hint(b)
            res = dict((t[:-1], t[-1]) for t in self.node(b.fen(), True).get('m', '').split())
            ms = sorted(m.uci() for m in got)
            if free: ms = in_front(b, [u for u in ms if res[u] in 'wd'])
            line = ' '.join(m.uci() for m in b.move_stack)
            if not ms: self.fail(where, f'the hint has no move that holds in {b.fen()} (after {line})'); return
            for u in ms:
                if res[u] == 'l': self.fail(where, f'the hint move {b.san(chess.Move.from_uci(u))} loses in {b.fen()} (after {line})'); return
                d = b.copy(); d.push_uci(u)
                if d.is_game_over() or k + 1 >= turns: continue
                r = self.node(d.fen(), False).get('b')
                if r: d.push_uci(r); stack.append((d, k + 1))
        print(f'   {where}: the hint holds in all {len(seen)} positions it leads to', flush=True)

    # ----- a demo line -----
    def demo(self, where, D):
        fen, me = D['fen'], D['me'] == 'w'
        want = {'win': 'w', 'draw': 'd', 'loss': 'l'}[D['verdict']]
        b = chess.Board(fen)
        n0 = self.node(fen, b.turn == me)
        c0 = n0['c'] if b.turn == me else FLIP[n0['c']]
        if c0 != want: self.fail(where, f"the demo starts {WORD[c0]} for the player, the lesson says {D['verdict']}: {fen}"); return
        for i, u in enumerate(D['moves'].split(' ')):
            mine = b.turn == me
            try: mv = chess.Move.from_uci(u)
            except Exception: self.fail(where, f'bad move {u}'); return
            if mv not in b.legal_moves: self.fail(where, f'illegal move {u} (ply {i + 1}) in {b.fen()}'); return
            n = self.node(b.fen(), mine)
            if mine:
                res = dict((t[:-1], t[-1]) for t in n['m'].split(' ')).get(u)
                if want == 'l': pass       # a lost position: every move of the player's loses (the tablebase says so at the first node; the line shows how)
                elif not (res == 'w' if want == 'w' else res in 'wd'): self.fail(where, f'ply {i + 1} {b.san(mv)} gives {WORD.get(res)}, not {D["verdict"]}')
            else:                          # his reply: it must not be a worse defence than the tablebase's best (a note, not a failure)
                r = api(b.fen()); sel = {m['uci']: m for m in r['moves']}
                if u in sel and sel[u]['c'] != r['moves'][0]['c']: self.warn.append(f'{where}: ply {i + 1} his {b.san(mv)} is not his best defence')
            b.push(mv)
        # the last position: its result
        self.node(b.fen(), b.turn == me)

    # ----- a Stockfish-only position -----
    def sfpos(self, where, fen, me, verdict, ucis=None):
        b = chess.Board(fen)
        k = key4(b.fen())
        if k not in self.sf:
            infos = self.eng.e.analyse(b, chess.engine.Limit(depth=self.depth), multipv=2)
            top = infos[0]; cp = top['score'].pov(b.turn).score(mate_score=10000)
            self.sf[k] = {'cp': cp, 'depth': top.get('depth', self.depth), 'b': top['pv'][0].uci()}
        cp = self.sf[k]['cp'] * (1 if b.turn == (me == 'w') else -1)
        if verdict == 'win' and cp < 250: self.fail(where, f'Stockfish d{self.depth}: {cp / 100:+.2f}, not a win: {fen}')
        if verdict == 'draw' and not (-70 <= cp <= 120): self.fail(where, f'Stockfish d{self.depth}: {cp / 100:+.2f}, not a draw: {fen}')
        return self.sf[k]


def dump(path, name):
    return json.loads(subprocess.check_output(['node', 'tools/dump.mjs', path, name]))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--depth', type=int, default=24)
    ap.add_argument('--alts', type=int, default=2)
    ap.add_argument('--threads', type=int, default=6)
    ap.add_argument('--no-write', action='store_true')
    ap.add_argument('--out', default=OUT)
    a = ap.parse_args()
    lessons = dump('js/rookcdata.js', 'LESSONS')
    only = set(x for x in a.only.split(',') if x)
    old = json.load(open(a.out)) if os.path.exists(a.out) else {'nodes': {}, 'sf': {}}
    eng = Eng(a.depth, a.threads); B = Build(eng, a.depth, a.alts)
    if only: B.nodes, B.sf = old['nodes'], old['sf']
    try:
        for L in lessons:
            if only and L['id'] not in only: continue
            print(f"== {L['id']}", flush=True)
            for i, D in enumerate(L['demos']):
                w = f"{L['id']} demo {i + 1}"
                if D.get('src') == 'sf':
                    B.sfpos(w, D['fen'], D['me'], D['verdict'])
                    bb = chess.Board(D['fen'])
                    for u in D['moves'].split(' '):
                        mv = chess.Move.from_uci(u)
                        if mv not in bb.legal_moves: B.fail(w, f'illegal move {u}'); break
                        bb.push(mv)
                    else: B.sfpos(w + ' (end)', bb.fen(), D['me'], D['verdict'])
                else: B.demo(w, D)
            for i, P in enumerate(L['practice']):
                w = f"{L['id']} practice {i + 1}"
                if P.get('card'):
                    c = chess.Board(P['fen'])
                    if P['src'] == 'tb':
                        n = B.node(P['fen'], True)
                        keep = [t[:-1] for t in n['m'].split(' ') if t[-1] == n['c']]
                        if sorted(keep) != sorted(P['ok']): B.fail(w, f"the moves that keep the result are {sorted(keep)}, the card says {sorted(P['ok'])}")
                        if P['played'] in keep: B.fail(w, 'his move keeps the result')
                    else: B.sfpos(w, P['fen'], P['me'], 'draw' if False else 'any')
                    continue
                goal = P.get('goal') or ({'type': 'promote', 'max': 40} if P['verdict'] == 'win' else {'type': 'hold', 'moves': 12})
                if P.get('src') == 'sf': B.sfpos(w, P['fen'], P['me'], P['verdict'])
                else: B.tree(w, P, goal)
                if L.get('follow'): B.follow(w, P, HINTS[L['follow']])
            json.dump(API, open(CACHE, 'w'))
    finally:
        json.dump(API, open(CACHE, 'w')); eng.quit()
    for m in B.warn: print('note:', m)
    if B.problems:
        for p in B.problems: print('PROBLEM', p)
        return 1
    out = {'v': 1, 'depth': a.depth, 'nodes': dict(sorted(B.nodes.items())), 'sf': dict(sorted(B.sf.items()))}
    if not a.no_write:
        with open(a.out, 'w') as f: json.dump(out, f, separators=(',', ':'))
        print(f"wrote {a.out}: {len(out['nodes'])} tablebase nodes, {len(out['sf'])} Stockfish positions, {os.path.getsize(a.out) // 1024} KB, {queries} new queries")
    return 0


if __name__ == '__main__':
    sys.exit(main())
