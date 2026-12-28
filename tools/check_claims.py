"""The sentences that claim something about a board (a quiz option's reason, a trap's text, a "wins/takes/covers" in a why or a plan),
next to what Stockfish says, for a person to read and compare (each sentence once, however many trees have it).
Where a sentence names moves in a row, "after ..." plays them through and says where they end.
  ~/chess-trainer-tools/.venv/bin/python tools/check_claims.py OUT_DIR [--depth 20] [--jobs 3] [--only white,evans]
Writes OUT_DIR/<tree>.txt: per sentence the eval (your side, pawns) and the engine's line, with the material it moves along that
line, and every move the sentence names that the side to move can play at once, with what it is worth ("!!": a wrong option's
named reply that is poor for him, look first).
Searches are kept in OUT_DIR/cache.jsonl, so a rerun only searches what changed."""
import sys, os, re, json, argparse, subprocess, threading, queue
import chess, chess.engine

ap = argparse.ArgumentParser()
ap.add_argument('out'); ap.add_argument('--depth', type=int, default=20); ap.add_argument('--jobs', type=int, default=4); ap.add_argument('--only', default='')
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

TREES = [('white', 'js/white.js', 'WPIECES', 'w'), ('evans', 'js/evans.js', 'EPIECES', 'w'), ('vienna', 'js/vienna.js', 'VPIECES', 'w'),
         ('starter-white', 'js/starter-white.js', 'SW_PIECES', 'w'), ('caro', 'js/caro.js', 'PIECES', 'b'), ('dragon', 'js/dragon.js', 'DRPIECES', 'b'),
         ('dragon-b', 'js/dragon.js', 'BINI_DRPIECES', 'b'), ('slav', 'js/dtree.js', 'DPIECES', 'b'), ('grunfeld', 'js/grunfeld.js', 'GPIECES', 'b'),
         ('najdorf', 'js/najdorf.js', 'NPIECES', 'b'), ('starter-e4', 'js/starter-black.js', 'SB_E4PIECES', 'b'),
         ('starter-d4', 'js/starter-black.js', 'SB_DPIECES', 'b'),
         ('starter-qg', 'js/starter-qg.js', 'SQ_PIECES', 'w'), ('starter-sic', 'js/starter-sic.js', 'SS_PIECES', 'b'), ('starter-kid', 'js/starter-kid.js', 'SK_PIECES', 'b'), ('rep-s', 'js/rep_bini.js', 'BINI_PIECES.S_PIECES', 'b'), ('rep-w', 'js/rep_bini.js', 'BINI_PIECES.W_NEW', 'w')]
only = set(x for x in a.only.split(',') if x)
VAL = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9, chess.KING: 0}
CLAIM = re.compile(r'\b(wins?|takes?|covers?|loses?|lose|mates?|checkmate|trap\w*|falls?|forks?|pins?|hangs?|free|for nothing|cannot|can not|refut\w*|trapped|just)\b', re.I)
# a move as a sentence writes it: "...Nh6", "8.Bxf7+", "Qxg5", "O-O-O"; a bare square is a move only after "..." or a number
SAN = re.compile(r'(?<![\w.])(\.\.\.|\d+\.(?:\.\.)?)?(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8](?:=[QRBN])?)[+#]?')

cpath = os.path.join(a.out, 'cache.jsonl'); cache = {}; lock = threading.Lock()
if os.path.exists(cpath):
    for ln in open(cpath):
        try: r = json.loads(ln); cache[r['k']] = r['v']
        except Exception: pass
cfile = open(cpath, 'a')

def key(fen, mpv, root): return f'{a.depth}|{mpv}|{root or ""}|{fen}'
def search(eng, b, mpv=1, root=None):
    """[{cp: for the side to move (mate = +-10000), pv: [uci]}]"""
    k = key(b.fen(), mpv, root)
    with lock:
        if k in cache: return cache[k]
    if b.is_game_over():
        v = [{'cp': -10000 if b.is_checkmate() else 0, 'pv': []}]
    else:
        r = eng.analyse(b, chess.engine.Limit(depth=a.depth), multipv=mpv, root_moves=[chess.Move.from_uci(root)] if root else None)
        v = []
        for x in r:
            s = x['score'].pov(b.turn)
            v.append({'cp': (10000 - abs(s.mate())) * (1 if s.mate() > 0 else -1) if s.is_mate() else s.score(), 'pv': [m.uci() for m in x.get('pv', [])[:12]]})
    with lock:
        cache[k] = v; cfile.write(json.dumps({'k': k, 'v': v}) + '\n'); cfile.flush()
    return v

def pawns(cp): return ('#' + str(10000 - abs(cp)) if abs(cp) > 9000 else f'{abs(cp) / 100:.2f}').join(['+' if cp >= 0 else '-', ''])
def material(b, side): return sum(VAL[p.piece_type] * (1 if p.color == side else -1) for p in b.piece_map().values())
def line_text(b, pv, side, n=8):
    """SAN of the line, and the material it moves (your side), counted at its last quiet point within n plies"""
    c = b.copy(); out = []; m0 = material(c, side); settled = 0
    for i, u in enumerate(pv[:n]):
        m = chess.Move.from_uci(u)
        if m not in c.legal_moves: break
        num = f'{c.fullmove_number}.' if c.turn else (f'{c.fullmove_number}...' if i == 0 else '')
        out.append(num + c.san(m)); c.push(m)
        nxt = chess.Move.from_uci(pv[i + 1]) if i + 1 < len(pv) else None
        if not (nxt and nxt in c.legal_moves and c.is_capture(nxt)): settled = material(c, side) - m0
    return ' '.join(out), settled

def named(b, text):
    """moves the text names that the side to move in b can play at once: [(shown, move)]"""
    got = []
    for m in SAN.finditer(text):
        pre, san = m.group(1) or '', m.group(2)
        if san[0] in 'abcdefgh' and 'x' not in san and not pre: continue
        if pre and (pre.endswith('..') != (b.turn == chess.BLACK)): continue
        try: mv = b.parse_san(san)
        except ValueError: continue
        if all(mv != x[1] for x in got): got.append((pre + san, mv))
    return got

def sequence(b, text):
    """the moves the text names, played one after another from b (a named move that cannot be played then is passed over)"""
    c = b.copy(); got = []
    for m in SAN.finditer(text):
        pre, san = m.group(1) or '', m.group(2)
        if san[0] in 'abcdefgh' and 'x' not in san and not pre: continue
        if pre and (pre.endswith('..') != (c.turn == chess.BLACK)): continue
        try: mv = c.parse_san(san)
        except ValueError: continue
        got.append(c.san(mv)); c.push(mv)
    return c, got

def board_after(sans):
    b = chess.Board()
    for s in sans: b.push_san(s)
    return b

def jobs_of(tree, pieces, side):
    me = chess.WHITE if side == 'w' else chess.BLACK; mine = 0 if side == 'w' else 1
    for p in pieces:
        moves = p['moves'].split()
        qs = p.get('quiz') or []
        for q in qs if isinstance(qs, list) else [qs]:
            idx = [i for i, m in enumerate(moves) if i % 2 == mine and m == q.get('before') and i >= p.get('from', 0)] or [i for i, m in enumerate(moves) if i % 2 == mine and m == q.get('before')]
            if not idx or not q.get('options') or not isinstance(q['options'][0], dict): continue
            yield ('quiz', p, q, board_after(moves[:idx[0]]), me)
        for t in [p.get('trap')] if p.get('trap') else []:
            yield ('trap', p, t, board_after(t['start'].split()), me)
        texts = [('why ' + k, v, k) for k, v in (p.get('why') or {}).items()]
        if (p.get('plan') or {}).get('text'): texts.append(('plan', p['plan']['text'], None))
        for label, text, san in texts:
            if not CLAIM.search(text): continue
            if san:
                i = next((i for i, m in enumerate(moves) if m == san and i % 2 == mine and i >= p.get('from', 0)), None)
                if i is None: continue
                yield ('text', p, (label, text), board_after(moves[:i + 1]), me)
            else:
                yield ('text', p, (label, text), board_after(moves), me)

def report(eng, job):
    kind, p, x, b, me = job
    L = []
    my = lambda cp, turn: cp if turn == me else -cp
    def first(c, mv=None):
        """the engine's line from c, or the line that starts with mv (the first search serves when it starts so anyway)"""
        r = search(eng, c)[0]
        return r if mv is None or (r['pv'] and r['pv'][0] == mv.uci()) else search(eng, c, 1, mv.uci())[0]
    def played(c, text, pad):
        """two or more named moves in a row: where they end, the material since c, and the engine's line on"""
        d, got = sequence(c, text)
        if len(got) < 2: return []
        return [f'{pad}after {" ".join(got)} mat {material(d, me) - material(c, me):+d}, then {shown(d, first(d))}']
    def shown(c, r):
        t, m = line_text(c, r['pv'], me)
        return f'{pawns(my(r["cp"], c.turn))} mat {m:+d}: {t}'
    if kind == 'quiz':
        ans = x['options'][x['answer']]['san'] if isinstance(x.get('answer'), int) else x['before']
        opts = []
        for o in x['options']:
            why = o.get('why', '')
            if not (CLAIM.search(why) or SAN.search(why)): continue
            k = (b.fen(), o['san'], why)
            with lock:
                if k in done: continue
                done.add(k)
            opts.append(o)
        if not opts: return ''
        ab = b.copy(); ab.push_san(ans); ar = first(ab); va = my(ar['cp'], ab.turn)
        L.append(f'=== {p["id"]} quiz before {x["before"]} (taught {ans} {pawns(va)})')
        L.append(f'    fen {b.fen()}')
        for o in opts:
            c = b.copy()
            try: c.push_san(o['san'])
            except ValueError: L.append(f'!!  {o["san"]}: ILLEGAL'); continue
            r = first(c); v = my(r['cp'], c.turn)
            L.append(f'  {"*" if o["san"] == ans else "-"} {o["san"]}  "{o.get("why", "")}"')
            L.append(f'      {shown(c, r)}')
            for label, mv in named(c, o.get('why', '')):
                lv = first(c, mv); nv = my(lv['cp'], c.turn)
                if r['pv'] and mv.uci() == r['pv'][0]: continue
                L.append(f'  {"!!" if nv - v > 80 and o["san"] != ans else "  "}  named {label}: {shown(c, lv)}')
            L += played(c, o.get('why', ''), '      ')
    elif kind == 'trap':
        c = b.copy(); seq = x['moves'].split()
        L.append(f'=== {p["id"]} trap after {x["start"]}\n    "{x["text"]}"')
        for s in seq:
            top = first(c)
            try: mv = c.parse_san(s)
            except ValueError: L.append(f'!!  {s}: ILLEGAL'); break
            v = first(c, mv)
            L.append(f'    {s} (best {c.san(chess.Move.from_uci(top["pv"][0]))} {pawns(my(top["cp"], c.turn))}): {shown(c, v)}')
            c.push(mv)
        L.append(f'    end {shown(c, first(c))}')
    else:
        label, text = x
        k = (b.fen(), text)
        with lock:
            if k in done: return ''
            done.add(k)
        r = first(b)
        L.append(f'=== {p["id"]} {label}: "{text}"')
        L.append(f'    fen {b.fen()}')
        L.append(f'      {shown(b, r)}')
        for lab, mv in named(b, text):
            if r['pv'] and mv.uci() == r['pv'][0]: continue
            L.append(f'      named {lab}: {shown(b, first(b, mv))}')
        L += played(b, text, '      ')
    return '\n'.join(L)

done = set()
def main():
    for name, file, export, side in TREES:
        if only and name not in only: continue
        pieces = json.loads(subprocess.check_output(['node', 'tools/dump.mjs', file, export]))
        jobs = list(jobs_of(name, pieces, side)); out = [None] * len(jobs); q = queue.Queue()
        for i, j in enumerate(jobs): q.put((i, j))
        def work():
            eng = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); eng.configure({'Threads': 1, 'Hash': 128})
            try:
                while True:
                    try: i, j = q.get_nowait()
                    except queue.Empty: return
                    try: out[i] = report(eng, j)
                    except Exception as e: out[i] = f'!!  {j[1]["id"]}: {e!r}'
            finally: eng.quit()
        ts = [threading.Thread(target=work) for _ in range(a.jobs)]
        for t in ts: t.start()
        for t in ts: t.join()
        open(os.path.join(a.out, name + '.txt'), 'w').write('\n'.join(x for x in out if x) + '\n')
        print(f'{name}: {len(jobs)} sentences checked', flush=True)

main()
