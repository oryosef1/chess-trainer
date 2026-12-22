"""Check the words of the Open Sicilian (js/najdorf.js) against the board and Stockfish. tools/check.py checks the shape and the moves;
this one checks what the texts SAY. Rerun it after any change of a line or a text:
  ~/chess-trainer-tools/.venv/bin/python tools/check_open_sicilian.py [--depth 22] [--only nj-acc,nj-b5] [--cache FILE] [--show]
It checks (evals are from White's side, the side of this tree):
  1. every move taught to him is within 0.4 pawns of the engine's best;
  2. every quiz option: the number its text gives ("engine: ...") holds, and a wrong option is worse than the answer (or its text says
     it is playable);
  3. every claim in CLAIMS below: its quoted words are in that line's texts and the board or the engine shows them;
  4. nothing is said unchecked: every move's why, every quiz option, every sentence of a plan or trap has a claim, and every
     "engine:" figure is quoted by one.
Exit code 1 on any failure. One Stockfish process (SF_THREADS, default 2)."""
import argparse, json, os, re, subprocess, sys
import chess, chess.engine

sys.stdout.reconfigure(line_buffering=True)
ap = argparse.ArgumentParser()
ap.add_argument('--depth', type=int, default=22); ap.add_argument('--only', default=''); ap.add_argument('--cache', default='')
ap.add_argument('--show', action='store_true', help='print every passing claim too')
a = ap.parse_args()
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
P = {p['id']: p for p in json.loads(subprocess.check_output(['node', 'tools/dump.mjs', 'js/najdorf.js', 'NPIECES'], cwd=ROOT))}
only = {x for x in a.only.split(',') if x}
fails = 0; done = 0
eng = None; cache = {}; cfile = None
if a.cache:
    if os.path.exists(a.cache):
        for ln in open(a.cache):
            try:
                r = json.loads(ln); cache[r['k']] = r['v']
            except Exception: pass
    cfile = open(a.cache, 'a')


def fail(pid, msg):
    global fails; fails += 1; print(f'FAIL {pid}: {msg}')


def board(line):
    b = chess.Board()
    for s in line.split():
        b.push_san(s)
    return b


def search(b):
    """(eval from White, the best move's SAN, the line in SAN) of a position."""
    global eng
    k = f'{a.depth}|{b.fen()}'
    if k not in cache:
        if b.is_game_over():
            v = (-100 if b.turn else 100) if b.is_checkmate() else 0
            cache[k] = [v, '', []]
        else:
            if eng is None:
                eng = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish')
                eng.configure({'Threads': int(os.environ.get('SF_THREADS', '2')), 'Hash': int(os.environ.get('SF_HASH', '256'))})
            info = eng.analyse(b, chess.engine.Limit(depth=a.depth))
            sc = info['score'].white()
            v = (100 if sc.mate() > 0 else -100) if sc.is_mate() else sc.score() / 100
            x = b.copy(); pv = []
            for m in info.get('pv', [])[:12]:
                pv.append(x.san(m)); x.push(m)
            cache[k] = [v, pv[0] if pv else '', pv]
        if cfile:
            cfile.write(json.dumps({'k': k, 'v': cache[k]}) + '\n'); cfile.flush()
    return cache[k]


def ev(line):
    return search(board(line) if isinstance(line, str) else line)[0]


def reply(line):
    return search(board(line))[1]


def texts(p):
    q, pl, t = p.get('quiz') or {}, p.get('plan') or {}, p.get('trap') or {}
    out = [p.get('name', '')] + list((p.get('why') or {}).values()) + [q.get('q', '')]
    out += [x for o in q.get('options', []) for x in (o['t'], o['why'])]
    out += [pl.get('text', ''), pl.get('q', '')] + pl.get('options', []) + [t.get('text', '')]
    return [x for x in out if x]


ENGINE = re.compile(r'engine: (Black )?(?:is )?about (equal|\+?[0-9]+(?:\.[0-9]+)?)')


def holds(v, black, figure):
    """does an eval v (from White) fit "engine: [Black] about <figure>"?"""
    if figure == 'equal':
        return abs(v) <= 0.35
    x = float(figure); v = -v if black else v
    if x >= 3:
        return v >= x - 1
    return abs(v - x) <= max(0.3, 0.25 * x)


def attacks(b, frm, *targets):
    """the piece on frm attacks every target square."""
    return all(chess.parse_square(t) in b.attacks(chess.parse_square(frm)) for t in targets)


def piece(b, sq):
    p = b.piece_at(chess.parse_square(sq))
    return p.symbol() if p else ''


def pawns(b, white=True):
    return len(b.pieces(chess.PAWN, white))


# ---------------------------------------------------------------- the claims

CLAIMS = {}  # piece id -> [(quoted words, check() -> bool or (bool, detail))]


def claim(pid, quote):
    def reg(fn):
        CLAIMS.setdefault(pid, []).append((quote, fn))
        return fn
    return reg


def num(pid, quote, line, figure_from_quote=True):
    """the figure in the quoted words holds for the position after line."""
    m = ENGINE.search(quote)
    assert m, quote

    def fn():
        v = ev(line)
        return holds(v, bool(m.group(1)), m.group(2)), f'eval {v:+.2f} after {line}'
    claim(pid, quote)(fn)


def fact(pid, quote, fn):
    claim(pid, quote)(fn)


# the claims themselves, one block per line of the tree, and PRACTICAL (moves below the best on purpose)
PRACTICAL = {}  # (piece, move) -> the words of the piece that say why
exec(open(os.path.join(ROOT, 'tools', 'open_sicilian_claims.py')).read())

# ---------------------------------------------------------------- the checks

seen_moves = {}
for pid, p in P.items():
    if only and pid not in only:
        continue
    done += 1
    mv = p['moves'].split(); fr = p.get('from', 0)
    all_text = '\n'.join(texts(p))
    # 1. his moves are sound
    for i in range(fr, len(mv)):
        if i % 2:
            continue
        pre, post = ' '.join(mv[:i]), ' '.join(mv[:i + 1])
        key = (board(pre).fen(), mv[i])
        if key in seen_moves:
            continue
        seen_moves[key] = pid
        best, vm = ev(pre), ev(post)
        if reply(pre) != mv[i] and best - vm > 0.4:
            reason = PRACTICAL.get((pid, mv[i]))
            if not (reason and reason in all_text):
                fail(pid, f'move {i // 2 + 1}.{mv[i]} is {best - vm:.2f} below {reply(pre)} ({vm:+.2f} against {best:+.2f}) and no text says why')
    # 2. the quiz
    q = p['quiz']
    qi = next(i for i in range(fr, len(mv)) if i % 2 == 0 and mv[i] == q['before'])
    base = ' '.join(mv[:qi])
    va = ev(f'{base} {q["options"][q["answer"]]["san"]}')
    for j, o in enumerate(q['options']):
        vo = ev(f'{base} {o["san"]}')
        for m in ENGINE.finditer(o['why']):
            if not holds(vo, bool(m.group(1)), m.group(2)):
                fail(pid, f'quiz option {o["san"]}: the text says "{m.group(0)}", the engine says {vo:+.2f}')
        playable = re.search(r'playable|not a mistake|also good|is fine for you', o['why'], re.I)
        if j != q['answer'] and vo > va - 0.15 and not playable:
            fail(pid, f'quiz option {o["san"]} ({vo:+.2f}) is about as good as the answer ({va:+.2f}) and its text calls it wrong')
        if a.show:
            print(f'  quiz {pid} {o["san"]}: {vo:+.2f}  [{" ".join(search(board(base + " " + o["san"]))[2][:8])}]')
    # 3. the claims
    for quote, fn in CLAIMS.get(pid, []):
        if quote not in all_text:
            fail(pid, f'a claim quotes words that are not in this line any more: "{quote}"')
            continue
        try:
            r = fn()
        except Exception as e:  # an illegal move in a claim's line is a failed claim
            r = (False, f'{type(e).__name__}: {e}')
        ok, detail = r if isinstance(r, tuple) else (r, '')
        if not ok:
            fail(pid, f'"{quote}" does not hold. {detail}')
        elif a.show:
            print(f'  ok   {pid}: "{quote}" {detail}')
    # 4. nothing is said without a claim: each why, quiz option, sentence of the plan and of the trap; and each engine figure
    quoted = [c[0] for c in CLAIMS.get(pid, [])]
    said = list((p.get('why') or {}).values()) + [o['why'] for o in q['options']]
    said += [s for t in (p['plan']['text'], (p.get('trap') or {}).get('text', '')) for s in re.split(r'(?<=[.!?])\s+(?=[A-Z0-9])', t) if s]
    for s in said:
        if not any(x in s or s in x for x in quoted):
            fail(pid, f'nothing checks: {s}')
    plain = list((p.get('why') or {}).values()) + [p['plan']['text'], (p.get('trap') or {}).get('text', '')]
    for t in plain:
        for m in ENGINE.finditer(t):
            if not any(m.group(0) in x for x in quoted):
                fail(pid, f'the figure "{m.group(0)}" has no claim: {t}')

for pid in CLAIMS:
    if pid not in P:
        fail(pid, 'claims for a line that does not exist')
if eng:
    eng.quit()
print(f'{done} lines, {sum(len(v) for v in CLAIMS.values())} claims, {fails} failures')
sys.exit(1 if fails else 0)
