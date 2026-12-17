"""Line ends: does a line stop right before the opponent's forcing reply?

For every piece of every tree (Or's and Bini's, both colours) this looks at the line's END position with the opponent to move
(Stockfish, depth 22, MultiPV 2) and flags the piece when his best reply starts a forcing sequence the tree does not show:
  material  his best reply is a capture or a check, and by the first quiet point 4-6 plies on the material has changed by
            1 pawn or more, against the material at the end (when the line stops in the middle of a trade and he takes back on a
            square you just took on, against the material once the captures on that square are over)
  swing     his best reply is a capture or a check, and a search from your positions inside those plies (after plies 1, 3, 5)
            differs from the line-end eval by 0.6 or more
  tricky    his best reply is a capture or a check that a club player finds: the app's "Like your opponents" search (MultiPV 10,
            120k nodes, js/spar.js) plays it first; taking back on a square where your trade just took is not tricky
A reply that another piece of the same tree plays from that position is shown by the tree, so it is not flagged.

    ~/chess-trainer-tools/.venv/bin/python tools/check_line_ends.py --shard 0/4 &     # ... to 3/4: fills the cache (resumable)
    ~/chess-trainer-tools/.venv/bin/python tools/check_line_ends.py --status          # ends still to search
    ~/chess-trainer-tools/.venv/bin/python tools/check_line_ends.py --report out.md   # every tree; searches what the cache lacks
    tools/check.py <file> <EXPORT> <side> --sf --ends                                  # the same check for one tree
Trees: --trees dragon,white,gr,bini-dragon,bini-d,bini-white,najdorf (Or's and Bini's active trees and Or's prep, the default) and caro,slav,bini-scandi (off).
The cache is tools/.ends-cache/ (one file per shard, searches keyed by position, depth and MultiPV)."""
import sys, os, json, glob, subprocess, argparse, hashlib, math, time
import chess, chess.engine

SF = '/opt/homebrew/bin/stockfish'
VAL = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 0}
WINDOW = (4, 6)       # plies after the line end where the material must have settled
MAT_MIN = 1           # pawns
SWING_MIN = 0.6       # pawns
CLUB = {'multipv': 10, 'nodes': 120000, 'tau': 11, 'cap': 50}   # js/spar.js: MULTIPV, NODES, TAU, CAP

TREES = {  # key: (label, side, js expression, active)
    'dragon': ("Or's Accelerated Dragon", 'b', 'DRPIECES', True),
    'white': ("Or's White (1.e4)", 'w', 'WPIECES', True),
    'gr': ("Or's Grünfeld", 'b', 'GPIECES', True),
    'bini-dragon': ("Bini's Dragon (2...g6)", 'b', 'BINI_DRPIECES', True),
    'bini-d': ("Bini's Grünfeld and the rest", 'b', 'BINI_PIECES.D_PIECES', True),
    'bini-white': ("Bini's White", 'w', 'binifyRep({ WPIECES, WORDER }).white.P', True),
    'najdorf': ("Or's prep: vs the Najdorf (English Attack)", 'w', 'NPIECES', True),
    'caro': ("Or's Caro-Kann (off)", 'b', 'PIECES', False),
    'slav': ("Or's Slav tree (off)", 'b', 'DPIECES', False),
    'bini-scandi': ("Bini's Scandinavian (off)", 'b', 'BINI_PIECES.S_PIECES', False),
}
LOAD_JS = """
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const imp = f => import(pathToFileURL(resolve(f)).href);
const { DRPIECES, BINI_DRPIECES } = await imp('js/dragon.js');
const { WPIECES, WORDER } = await imp('js/white.js');
const { GPIECES } = await imp('js/grunfeld.js');
const { NPIECES } = await imp('js/najdorf.js');
const { BINI_PIECES, binifyRep } = await imp('js/rep_bini.js');
const { PIECES } = await imp('js/caro.js');
const { DPIECES } = await imp('js/dtree.js');
const out = {};
for (const [k, e] of Object.entries(JSON.parse(process.argv[1]))) out[k] = eval(e);
process.stdout.write(JSON.stringify(out));
"""


def load_trees(keys, root='.'):
    exprs = {k: TREES[k][2] for k in keys}
    raw = subprocess.check_output(['node', '--input-type=module', '-e', LOAD_JS, json.dumps(exprs)], cwd=root)
    return json.loads(raw)


# ---------------- searches, cached ----------------
class Searcher:
    """Stockfish searches kept in tools/.ends-cache/*.jsonl, keyed by FEN, limit and MultiPV. The engine starts on the first miss."""
    def __init__(self, depth=22, cache_dir='tools/.ends-cache', shard='main', eng=None, threads=None, hash_mb=None):
        self.depth = depth; self.dir = cache_dir; self.eng = eng; self.own = eng is None
        self.threads = threads or int(os.environ.get('SF_THREADS', '2')); self.hash = hash_mb or int(os.environ.get('SF_HASH', '256'))
        self.mem = {}; self.searched = 0
        os.makedirs(cache_dir, exist_ok=True)
        for f in sorted(glob.glob(os.path.join(cache_dir, '*.jsonl'))):
            with open(f) as fh:
                for ln in fh:
                    try: r = json.loads(ln); self.mem[r['k']] = r['v']
                    except Exception: pass  # a line cut by a killed run
        self.out = open(os.path.join(cache_dir, f'{shard}.jsonl'), 'a')

    def _engine(self):
        if self.eng is None:
            self.eng = chess.engine.SimpleEngine.popen_uci(SF)
            self.eng.configure({'Threads': self.threads, 'Hash': self.hash})
        return self.eng

    def has(self, board, mpv=2, nodes=None):
        return self._key(board, mpv, nodes) in self.mem

    def _key(self, board, mpv, nodes):
        return f'{board.fen()}|{"n%d" % nodes if nodes else "d%d" % self.depth}|m{mpv}'

    def lines(self, board, mpv=2, nodes=None):
        """[{m: uci, s: ['c'|'m', value from White's view], pv: [uci]}], best first."""
        k = self._key(board, mpv, nodes)
        if k not in self.mem:
            lim = chess.engine.Limit(nodes=nodes) if nodes else chess.engine.Limit(depth=self.depth)
            infos = self._engine().analyse(board, lim, multipv=mpv)
            v = []
            for i in infos:
                if not i.get('pv'): continue
                sc = i['score'].white()
                v.append({'m': i['pv'][0].uci(), 's': ['m', sc.mate()] if sc.is_mate() else ['c', sc.score()], 'pv': [m.uci() for m in i['pv']]})
            self.mem[k] = v; self.searched += 1
            self.out.write(json.dumps({'k': k, 'v': v}) + '\n'); self.out.flush()
        return self.mem[k]

    def close(self):
        self.out.close()
        if self.own and self.eng is not None: self.eng.quit()


def pawns(s, me):
    """a cached score, from `me`'s view, in pawns (mate = +-100, as tools/check.py)."""
    t, v = s
    w = (100 if v > 0 else -100) if t == 'm' else v / 100
    return w if me == chess.WHITE else -w


def win_white(s):  # js/core.js winW on a cached score
    cp = (10000 if s[1] > 0 else -10000) if s[0] == 'm' else s[1]
    c = max(-1000, min(1000, cp))
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * c)) - 1)


def club_probs(lines, side_to_move):
    """js/spar.js clubProbs: a move's chance is exp(-loss/TAU), loss = win% given away against the best line; over CAP is left out."""
    if not lines: return []
    wins = [(win_white(l['s']) if side_to_move == chess.WHITE else 100 - win_white(l['s'])) for l in lines]
    best = max(wins)
    xs = [(l['m'], best - w) for l, w in zip(lines, wins) if best - w <= CLUB['cap']]
    ws = [math.exp(-loss / CLUB['tau']) for _, loss in xs]; tot = sum(ws)
    return [(m, w / tot) for (m, _), w in zip(xs, ws)]


def material(board, me):
    s = 0
    for sq, p in board.piece_map().items(): s += VAL[p.piece_type] * (1 if p.color == me else -1)
    return s


def san_line(board, ucis, n=None):
    """'12.Nxc6 bxc6 13.Nxe7+ ...' from `board`."""
    b = board.copy(); out = []
    for i, u in enumerate(ucis[:n] if n else ucis):
        m = chess.Move.from_uci(u)
        if m not in b.legal_moves: break
        num = b.fullmove_number
        if b.turn == chess.WHITE: out.append(f'{num}.{b.san(m)}')
        elif i == 0: out.append(f'{num}...{b.san(m)}')
        else: out.append(b.san(m))
        b.push(m)
    return ' '.join(out)


# ---------------- one line end ----------------
def analyse_end(S, moves, me):
    """moves: the line (SAN). Returns the facts about its end, or {'skip': why}."""
    b = chess.Board(); hist = []   # (board before, move, is a capture)
    for s in moves:
        m = b.parse_san(s); hist.append((b.copy(), m, b.is_capture(m))); b.push(m)
    if b.is_game_over(): return {'skip': 'the game is over'}
    if b.turn == me: return {'skip': 'the line ends on his move (you are to move)'}
    top = S.lines(b, 2)
    if not top: return {'skip': 'no engine line'}
    L1 = top[0]; first = chess.Move.from_uci(L1['m'])
    r = {'fen': b.fen(), 'e0': pawns(L1['s'], me), 'best': b.san(first), 'best_uci': L1['m'],
         'pv0': san_line(b, L1['pv'], 10), 'capture': b.is_capture(first), 'check': b.gives_check(first)}
    if len(top) > 1:
        r['second'] = b.san(chess.Move.from_uci(top[1]['m'])); r['e_second'] = pawns(top[1]['s'], me)
        r['second_line'] = san_line(b, top[1]['pv'], 8)
    # the trade the line ends in: its last moves that were all captures; your captures in it are the squares he takes back on
    chain = []
    for hb, hm, hc in reversed(hist):
        if not hc: break
        chain.append((hb, hm))
    took = {hm.to_square for hb, hm in chain if hb.turn == me}
    r['recapture'] = bool(r['capture'] and first.to_square in took)
    r['forcing'] = r['capture'] or r['check']
    if not r['forcing']: return r
    # the forcing line: his best reply, then the best play, searched again from each of your positions in the window
    line = list(L1['pv']); evals = {}; gaps = {}; answers = {}
    for k in (1, 3, 5):
        while len(line) < k:
            p = after(b, line)
            if p is None or p.is_game_over(): break
            ext = S.lines(p, 2)
            if not ext: break
            line += ext[0]['pv']
        if len(line) < k: break
        p = after(b, line[:k])
        if p is None or p.is_game_over(): break
        rr = S.lines(p, 2)
        if not rr: break
        evals[k] = pawns(rr[0]['s'], me)
        if len(rr) > 1: gaps[k] = round(evals[k] - pawns(rr[1]['s'], me), 2); answers[k] = (p.san(chess.Move.from_uci(rr[0]['m'])), p.san(chess.Move.from_uci(rr[1]['m'])))
        line = line[:k] + rr[0]['pv']
    while len(line) < 8:
        p = after(b, line)
        if p is None or p.is_game_over(): break
        ext = S.lines(p, 2)
        if not ext: break
        line += ext[0]['pv']
    r['line'] = san_line(b, line, 10); r['line_uci'] = line[:10]
    # material, from your view, after each ply; settled = the next move is no capture
    mats = []; x = b.copy(); caps = []; tos = []
    for u in line[:12]:
        mats.append(material(x, me)); m = chess.Move.from_uci(u)
        if m not in x.legal_moves: break
        caps.append(x.is_capture(m)); tos.append(m.to_square); x.push(m)
    mats.append(material(x, me)); caps.append(False); tos.append(None)
    # the material to compare with: at the end, or, when he takes back on a square you just took on, once the captures there are over
    k0 = 0
    if r['recapture']:
        while caps[k0] and tos[k0] == first.to_square: k0 += 1
    base = mats[k0]
    settled = [k for k in range(WINDOW[0], WINDOW[1] + 1) if k < len(mats) and not caps[k]]
    if settled: ks = settled[-1]
    else:
        later = [k for k in range(WINDOW[1] + 1, len(mats)) if not caps[k]]
        ks = later[0] if later else len(mats) - 1
    r['mat_ply'] = ks; r['dmat'] = mats[ks] - base
    r['evals'] = {str(k): v for k, v in evals.items()}; r['gaps'] = {str(k): v for k, v in gaps.items()}
    r['answers'] = {str(k): v for k, v in answers.items()}
    r['swing'] = round(max([abs(v - r['e0']) for v in evals.values()] or [0]), 2)
    club = S.lines(b, CLUB['multipv'], CLUB['nodes'])
    probs = club_probs(club, b.turn)
    r['club_top'] = b.san(chess.Move.from_uci(club[0]['m'])) if club else None
    r['natural'] = bool(club) and club[0]['m'] == L1['m']
    r['club_p'] = round(next((p for m, p in probs if m == L1['m']), 0.0), 2)
    return r


def after(board, ucis):
    x = board.copy()
    for u in ucis:
        m = chess.Move.from_uci(u)
        if m not in x.legal_moves: return None
        x.push(m)
    return x


def flags_of(r):
    if 'skip' in r or not r.get('forcing'): return []
    f = []
    if abs(r['dmat']) >= MAT_MIN: f.append('material')
    if r['swing'] >= SWING_MIN: f.append('swing')
    if r['natural'] and not r['recapture']: f.append('tricky')
    return f


def verdict(r, fl):
    """What a flagged line end needs: 'extend' when his forcing line wins material from you (the line must show it), 'tell' when
    the plan text (or your last why) does not name his reply yet, 'told' when it does; '' when nothing is flagged."""
    if not fl: return ''
    if 'material' in fl and r['dmat'] < 0: return 'extend'
    return 'told' if r.get('named') else 'tell'


def end_positions(P):
    """position key (FEN without clocks) -> [(piece id, next SAN)] for every position on every line, to see which replies a tree shows."""
    shows = {}
    for p in P:
        b = chess.Board(); mv = p['moves'].split()
        for i, s in enumerate(mv):
            k = ' '.join(b.fen().split()[:4])
            shows.setdefault(k, []).append((p['id'], s))
            b.push_san(s)
    return shows


def check_tree(P, side, S, only=None, log=print):
    """Runs analyse_end on every piece of one tree. Returns [(piece, result, flags, shown_in)]."""
    me = chess.WHITE if side == 'w' else chess.BLACK
    shows = end_positions(P); out = []
    for p in P:
        if only and p['id'] not in only: continue
        r = analyse_end(S, p['moves'].split(), me)
        shown = []
        if 'fen' in r:
            k = ' '.join(r['fen'].split()[:4])
            shown = sorted({pid for pid, s in shows.get(k, []) if s == r['best'] and pid != p['id']})
        fl = [] if shown else flags_of(r)
        if 'fen' in r: r['named'] = plan_names(p, r, side)
        out.append((p, r, fl, shown))
        if log: log(line_of(p, r, fl, shown))
    return out


def line_of(p, r, fl, shown):
    if 'skip' in r: return f'  -- {p["id"]}: {r["skip"]}'
    head = f'{"FLAG " + "+".join(fl) + " (" + verdict(r, fl) + ")" if fl else "ok"} {p["id"]}: end {r["e0"]:+.2f}, his best {r["best"]}'
    if shown: return f'  ok {p["id"]}: his best {r["best"]} is shown in {", ".join(shown)}'
    if not r.get('forcing'): return f'  ok {p["id"]}: end {r["e0"]:+.2f}, his best {r["best"]} (quiet)'
    tail = f' -> {r["line"]}; material {r["dmat"]:+d} by ply {r["mat_ply"]}, swing {r["swing"]:.2f}, natural {"yes" if r["natural"] else "no"} ({r["club_p"]:.2f})'
    return ('  ' if not fl else '') + head + tail


# ---------------- the report ----------------
def plan_names(p, r, side):
    """Does the piece tell his reply? The plan text or the why of your last move must name it as a move: its SAN (piece and square),
    written as his move ('...Nxe5' for Black, a bare or numbered 'Nxe5' for White; 'e5' is not found in 'Qe5'). When the same SAN
    is also one of his moves earlier in the line, only the numbered form ('12...Nxe5', '13.Nxc6') counts."""
    import re
    mv = p['moves'].split(); his_white = side == 'b'
    mine = [s for i, s in enumerate(mv) if i >= p.get('from', 0) and (i % 2 == 0) == (side == 'w')]
    texts = [(p.get('plan') or {}).get('text') or '', (p.get('why') or {}).get(mine[-1], '') if mine else '']
    san = re.escape(r['best'].rstrip('+#')); tail = r'(?![\w=])'
    n = chess.Board(r['fen']).fullmove_number
    numbered = (rf'(?<!\d){n}\.(?!\.)\s*' if his_white else rf'(?<!\d){n}(?:\.\.\.|…)\s*') + san + tail
    bare = (r'(?<![\w.…])' if his_white else r'(?<![\w\d])(?:\.\.\.|…)') + san + tail
    in_line = r['best'].rstrip('+#') in {s.rstrip('+#') for i, s in enumerate(mv) if (i % 2 == 0) == his_white}
    return any(re.search(numbered, t) or (not in_line and re.search(bare, t)) for t in texts)


def md_row(p, r, fl, side):
    ev = ', '.join(f'after ply {k}: {v:+.2f}' for k, v in r['evals'].items())
    gp = '; '.join(f'ply {int(k) + 1}: {a[0]} (next best {a[1]}, {r["gaps"][k]:+.2f} worse)' for k, a in r['answers'].items())
    said = r.get('named')
    return (f'- **{p["id"]}** ({p["name"]}): {" + ".join(fl)} ({verdict(r, fl)})\n'
            f'  - end of the line: ...{" ".join(p["moves"].split()[-4:])}; eval {r["e0"]:+.2f} for you; his best {r["best"]}'
            + (f' (next best {r["second"]} {r["e_second"]:+.2f})' if 'second' in r else '') + '\n'
            f'  - forcing line: {r["line"]}\n'
            f'  - material {r["dmat"]:+d} for you by ply {r["mat_ply"]}' + ('' if not r['recapture'] else ' (he takes back first)')
            + f'; evals {ev}; swing {r["swing"]:.2f}; club player plays {r["best"]}: {"yes" if r["natural"] else "no (" + str(r["club_top"]) + ")"}, chance {r["club_p"]:.2f}\n'
            f'  - your answers: {gp or "-"}\n'
            f'  - the plan text (or the why of your last move) {"names" if said else "does not name"} {r["best"]}\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--trees', default='dragon,white,gr,bini-dragon,bini-d,bini-white,najdorf')
    ap.add_argument('--all', action='store_true', help='also the trees that are off (caro, slav, bini-scandi)')
    ap.add_argument('--depth', type=int, default=22)
    ap.add_argument('--shard', default='', help='i/n: search only this share of the line ends (fills the cache)')
    ap.add_argument('--status', action='store_true'); ap.add_argument('--report', default=''); ap.add_argument('--only', default='')
    ap.add_argument('--json', default='', help='write every result as JSON')
    ap.add_argument('--strict', action='store_true', help='exit 1 when a line end of these trees still needs more moves or a sentence')
    ap.add_argument('--root', default='.', help='load the trees from this checkout (an older commit, say), keep the cache here')
    a = ap.parse_args()
    sys.stdout.reconfigure(line_buffering=True)
    keys = list(TREES) if a.all else [k for k in a.trees.split(',') if k]
    trees = load_trees(keys, a.root)
    only = set(x for x in a.only.split(',') if x)
    if a.shard or a.status:
        ends = {}
        for k in keys:
            me = chess.WHITE if TREES[k][1] == 'w' else chess.BLACK
            for p in trees[k]:
                if only and p['id'] not in only: continue
                ends.setdefault(p['moves'], me)
        todo = sorted(ends)
        S = Searcher(a.depth, shard=f'shard-{a.shard.replace("/", "of")}' if a.shard else 'status')
        if a.status:
            miss = []; skip = []
            for mv in todo:
                b = chess.Board()
                for s in mv.split(): b.push_san(s)
                if b.is_game_over() or b.turn == ends[mv]: skip.append(mv)
                elif not S.has(b, 2): miss.append(mv)
            print(f'{len(todo)} line ends: {len(skip)} end on your move (not checked), {len(todo) - len(skip) - len(miss)} searched, {len(miss)} not yet'); S.close(); return
        i, n = map(int, a.shard.split('/'))
        mine = [mv for mv in todo if int(hashlib.md5(mv.encode()).hexdigest(), 16) % n == i]
        t0 = time.time()
        for j, mv in enumerate(mine):
            r = analyse_end(S, mv.split(), ends[mv])
            print(f'[{i}/{n}] {j + 1}/{len(mine)} {time.time() - t0:.0f}s {mv[-40:]}: {"skip" if "skip" in r else r["best"]} {"+".join(flags_of(r))}')
        S.close(); return
    S = Searcher(a.depth)
    res = {}; bad = 0; md = ['# Line ends', '', f'Stockfish depth {a.depth}, MultiPV 2 at the end and at your positions in the window; material settled at plies {WINDOW[0]}-{WINDOW[1]}, '
          f'flags: material (>= {MAT_MIN} pawn), swing (>= {SWING_MIN}), tricky (a capture or check the club model plays first, not taking back). '
          'A reply another piece of the tree plays from that position counts as shown.', '']
    for k in keys:
        label, side = TREES[k][0], TREES[k][1]
        print(f'== {k}: {label}')
        rows = check_tree(trees[k], side, S, only=only)
        res[k] = [{'id': p['id'], **r, 'flags': fl, 'shown': sh, 'verdict': verdict(r, fl)} for p, r, fl, sh in rows]
        bad += sum(1 for p, r, fl, sh in rows if verdict(r, fl) in ('extend', 'tell'))
        flagged = [(p, r, fl) for p, r, fl, sh in rows if fl]
        n_forcing = sum(1 for _, r, _, sh in rows if r.get('forcing') and not sh)
        n_skip = sum(1 for _, r, _, _ in rows if 'skip' in r); vs = [verdict(r, f) for _, r, f in flagged]
        md += [f'## {label} (`{k}`)', '', f'{len(rows)} pieces ({n_skip} end on your move and are not checked); {n_forcing} end before a capture or check the tree does not show; '
               f'{len(flagged)} flagged ({sum("material" in f for _, _, f in flagged)} material, {sum("swing" in f for _, _, f in flagged)} swing, '
               f'{sum("tricky" in f for _, _, f in flagged)} tricky): {vs.count("extend")} lose you material and need more moves, {vs.count("tell")} are not told yet, '
               f'{vs.count("told")} are told by the plan text or your last why.', '']
        md += [md_row(p, r, fl, side) for p, r, fl in flagged] or ['Nothing flagged.\n']
        print(f'   {len(rows)} pieces, {len(flagged)} flagged: {vs.count("extend")} to extend, {vs.count("tell")} to tell, {vs.count("told")} told')
    S.close()
    if a.report:
        os.makedirs(os.path.dirname(os.path.abspath(a.report)), exist_ok=True)
        with open(a.report, 'w') as fh: fh.write('\n'.join(md) + '\n')
        print('report:', a.report)
    if a.json:
        with open(a.json, 'w') as fh: json.dump(res, fh, indent=1, ensure_ascii=False)
    if a.strict and bad: sys.exit(1)


if __name__ == '__main__':
    main()
