"""Check an opening tree: structure, legal moves, quiz answers, and (with --sf) Stockfish on every taught move,
every wrong quiz option and every line end.
  ~/chess-trainer-tools/.venv/bin/python tools/check.py js/caro.js PIECES b [--sf] [--depth 18] [--only id1,id2] [--ends]
--ends adds the line-end check (tools/check_line_ends.py, depth 22 or --depth if deeper): a line that stops right before the
opponent's forcing reply (a capture or check that changes material, swings the eval or is the natural move) is a WARN unless
another piece of the tree plays that reply, or the plan text or the why of your last move names it by its SAN (tools/check_line_ends.py
plan_names); when the reply wins material
from you, only more moves (through the reply to a quiet position) clear it.
Exit code 1 on any ERROR. WARN lines are for a human to judge."""
import sys, json, subprocess, argparse, chess, chess.engine
sys.stdout.reconfigure(line_buffering=True)  # print as it goes, also when run in the background
ap = argparse.ArgumentParser()
ap.add_argument('file'); ap.add_argument('export'); ap.add_argument('side', choices=['w', 'b'])
ap.add_argument('--sf', action='store_true'); ap.add_argument('--depth', type=int, default=18)
ap.add_argument('--only', default=''); ap.add_argument('--ends', action='store_true'); ap.add_argument('--json', default='', help='write each piece\'s result (moves, errors, warnings, line end) to this file'); ap.add_argument('--cache', default='', help='keep the searches in this file (JSON lines), so shards (--only) and reruns search each position once'); ap.add_argument('--loss-warn', type=float, default=0.6); ap.add_argument('--loss-err', type=float, default=1.3)
a = ap.parse_args()
pieces = json.loads(subprocess.check_output(['node', 'tools/dump.mjs', a.file, a.export]))
me = chess.WHITE if a.side == 'w' else chess.BLACK
only = set(x for x in a.only.split(',') if x)
errs = warns = 0
res = {}  # --json: piece id -> {moves, errors, warns, end (eval for you), ends (the line-end verdict)}
def R(pid): return res.setdefault(pid, {'errors': [], 'warns': []})
def E(pid, msg):
    global errs; errs += 1; print(f'ERROR {pid}: {msg}'); R(pid)['errors'].append(msg)
def W(pid, msg):
    global warns; warns += 1; print(f'WARN  {pid}: {msg}'); R(pid)['warns'].append(msg)
ids = [p['id'] for p in pieces]
byid = {p['id']: p for p in pieces}
for d in {i for i in ids if ids.count(i) > 1}: E(d, 'duplicate id')
eng = None; cache = {}
cfile = None
ctag = f'{a.depth}{a.side}'  # a search's value is from your side's view, so the key has the depth and the side
if a.cache:  # searches from earlier runs (keys: <depth><side>|[best|pv|]fen)
    import os
    if os.path.exists(a.cache):
        for ln in open(a.cache):
            try:
                r = json.loads(ln); d, k = r['k'].split('|', 1)
                if d == ctag: cache[k] = r['v']
            except Exception: pass  # a line cut by a killed run
    cfile = open(a.cache, 'a')
def keep(k, v):
    cache[k] = v
    if cfile: cfile.write(json.dumps({'k': f'{ctag}|{k}', 'v': v}) + '\n'); cfile.flush()
if a.sf:
    eng = chess.engine.SimpleEngine.popen_uci('/opt/homebrew/bin/stockfish'); import os; eng.configure({'Threads': int(os.environ.get('SF_THREADS', '2')), 'Hash': int(os.environ.get('SF_HASH', '256'))})
def ev(b):
    """eval of position b from MY side's view, in pawns (mate = +-100)."""
    k = b.fen()
    if k not in cache:
        if b.is_checkmate(): s = -100 if b.turn == me else 100
        elif b.is_game_over(): s = 0
        else:
            sc = eng.analyse(b, chess.engine.Limit(depth=a.depth))['score'].pov(me)
            s = (100 if sc.mate() > 0 else -100) if sc.is_mate() else sc.score() / 100
        keep(k, s)
    return cache[k]
def best(b):
    """best achievable eval for the side to move, from MY view."""
    k = 'best|' + b.fen()
    if k not in cache:
        info = eng.analyse(b, chess.engine.Limit(depth=a.depth))
        sc = info['score'].pov(me); keep('pv|' + b.fen(), b.san(info['pv'][0]) if info.get('pv') else '?')
        keep(k, (100 if sc.mate() > 0 else -100) if sc.is_mate() else sc.score() / 100)
    return cache[k]
for p in pieces:
    pid = p['id']
    if only and pid not in only: continue
    R(pid)['moves'] = p['moves']
    for r in p.get('requires', []):
        if r not in byid: E(pid, f'requires unknown id {r}')
    mv = p['moves'].split(); b = chess.Board(); boards = []; sans = []
    ok = True
    for i, s in enumerate(mv):
        boards.append(b.copy())
        try: m = b.parse_san(s)
        except Exception: E(pid, f'illegal move {i+1}: {s} in {p["moves"]}'); ok = False; break
        if b.san(m) != s: W(pid, f'move {s} is written {b.san(m)} by the rules')
        sans.append(b.san(m)); b.push(m)
    if not ok: continue
    end = b.copy()
    fr = p.get('from', 0)
    if not (0 <= fr < len(mv)): E(pid, f'from={fr} out of range')
    mine = [i for i in range(fr, len(mv)) if boards[i].turn == me]
    mysans = [mv[i] for i in mine]
    for k in (p.get('why') or {}):
        if k not in mysans: E(pid, f'why for {k}, which is not one of your taught moves {mysans}')
    for s in mysans:
        if s not in (p.get('why') or {}): W(pid, f'no why for your move {s}')
    q = p.get('quiz')
    if q:
        if q.get('before') not in mysans: E(pid, f'quiz.before {q.get("before")} is not one of your taught moves {mysans}')
        else:
            qi = mine[mysans.index(q['before'])]; qb = boards[qi]
            for sq in q.get('mark', []):
                if sq not in chess.SQUARE_NAMES: E(pid, f'quiz.mark {sq} is not a square')
            opts = q.get('options', [])
            if not (0 <= q.get('answer', -1) < len(opts)): E(pid, 'quiz.answer out of range')
            elif opts[q['answer']]['san'] != q['before']: E(pid, f'quiz answer {opts[q["answer"]]["san"]} is not the taught move {q["before"]}')
            for o in opts:
                try: qb.parse_san(o['san'])
                except Exception: E(pid, f'quiz option {o["san"]} is illegal at that point')
            if eng and opts and 0 <= q.get('answer', -1) < len(opts):
                def after(s):
                    x = qb.copy(); x.push_san(s); return ev(x)
                try:
                    va = after(opts[q['answer']]['san'])
                    for j, o in enumerate(opts):
                        if j == q['answer']: continue
                        vo = after(o['san'])
                        tag = f'quiz option {o["san"]} = {vo:+.2f} vs answer {q["before"]} = {va:+.2f}'
                        if vo >= va - 0.15: W(pid, tag + ' (wrong option is about as good: check its why)')
                        else: print(f'  ok {pid}: {tag}')
                except Exception as e: E(pid, f'quiz engine check failed: {e}')
    pl = p.get('plan')
    if pl and 'options' in pl and not (0 <= pl.get('answer', -1) < len(pl['options'])): E(pid, 'plan.answer out of range')
    t = p.get('trap')
    if t:
        tb = chess.Board()
        try:
            for s in t['start'].split(): tb.push_san(s)
            for s in t['moves'].split(): tb.push_san(s)
        except Exception as e: E(pid, f'trap line illegal: {e}')
    if eng:
        for i in mine:
            bb = boards[i]; bv = best(bb); x = bb.copy(); x.push_san(mv[i]); pv = ev(x); loss = bv - pv
            if loss > a.loss_err: E(pid, f'{mv[i]} loses {loss:.2f} (best {cache["pv|"+bb.fen()]} {bv:+.2f}, played {pv:+.2f})')
            elif loss > a.loss_warn: W(pid, f'{mv[i]} loses {loss:.2f} (best {cache["pv|"+bb.fen()]} {bv:+.2f}, played {pv:+.2f})')
        ve = ev(end); R(pid)['end'] = ve
        msg = f'line end {ve:+.2f} for you'
        if ve < -1.0: W(pid, msg)
        else: print(f'  ok {pid}: {msg}')
if a.ends:
    import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import check_line_ends as LE
    S = LE.Searcher(depth=max(a.depth, 22), eng=eng)
    nflag = ntold = 0
    for p, r, fl, shown in LE.check_tree(pieces, a.side, S, only=only, log=None):
        pid = p['id']
        R(pid)['ends'] = {'best': r.get('best'), 'e0': r.get('e0'), 'flags': fl, 'shown': shown, 'verdict': LE.verdict(r, fl) if fl else ('skip' if 'skip' in r else 'ok')}
        if 'skip' in r: print(f'  -- {pid}: line end not checked: {r["skip"]}'); continue
        if shown: print(f'  ok {pid}: line end: his {r["best"]} is shown in {", ".join(shown)}'); continue
        if not fl: print(f'  ok {pid}: line end: his best {r["best"]} {"(quiet)" if not r.get("forcing") else "is forcing but changes nothing"}'); continue
        nflag += 1
        what = f'line end {r["e0"]:+.2f}, his {r["best"]} is forcing ({"+".join(fl)}): {r["line"]}; material {r["dmat"]:+d} for you by ply {r["mat_ply"]}, swing {r["swing"]:.2f}'
        v = LE.verdict(r, fl)
        if v == 'told': ntold += 1; print(f'  ok {pid}: {what} (the plan text or your last why names {r["best"]})')
        elif v == 'extend': W(pid, what + ' (it wins material from you: extend the line through it to a quiet position)')
        else: W(pid, what + ' (extend the line, or name the reply and your answer in the plan text)')
    S.close()
    print(f'line ends: {nflag} pieces stop before a forcing reply, {ntold} of them told by the plan text, {nflag - ntold} warned')
if eng: eng.quit()
print(f'{len(pieces)} pieces, {errs} errors, {warns} warnings')
if a.json:
    with open(a.json, 'w') as fh: json.dump({'depth': a.depth, 'ends': a.ends, 'pieces': res}, fh, indent=1)
sys.exit(1 if errs else 0)
