#!/usr/bin/env python3
"""Where do the lines leave the player? For the end of every line: after each sensible reply, does castling, or the first move the
plan names, cost 1.0 or more, and leave the player below +1.5?
    nice -n 15 python tools/plan_ends.py js/starter-qg.js SQ_PIECES w tests/fixtures/plan-ends.json [ids]
The results are added to the file, so run it once per set (SW_PIECES w, SQ_PIECES w, SS_PIECES b, SK_PIECES b), and with ids after a plan changed.
A sensible reply: within 1.2 of the best one, or a capture or a check within 3.0. A row is left out when the reply took something and the best
answer takes back on that square (every player sees that). Moves in "typical mistake" and "Do not" sentences are not tried. SF_DEPTH (18), SF_THREADS (2). A row: [reply, the player's move, its value in
centipawns for the player, the best move, its value, what follows]. tests/opening-texts.test.mjs reads the file."""
import chess, chess.engine, json, os, re, shutil, subprocess, sys
D = int(os.environ.get('SF_DEPTH', 18))
SAN = re.compile(r'(?<![\w.])(\.\.\.|\d+\.(?:\.\.)?)?(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8])[+#]?(?!\w)')
js, export, side, out_file = sys.argv[1:5]
pieces = {p['id']: p for p in json.loads(subprocess.check_output(['node', 'tools/dump.mjs', js, export]))}
ids = sys.argv[5].split(',') if len(sys.argv) > 5 else list(pieces)
out = json.load(open(out_file)) if os.path.exists(out_file) else {}
e = chess.engine.SimpleEngine.popen_uci(shutil.which('stockfish')); e.configure({'Threads': int(os.environ.get('SF_THREADS', 2)), 'Hash': 128})

def an(b, n=1, d=D):
    if b.is_game_over(): return [(-9999 if b.is_checkmate() else 0, [])]
    return [(i['score'].pov(b.turn).score(mate_score=9999), i.get('pv', [])) for i in e.analyse(b, chess.engine.Limit(depth=d), multipv=n)]

def tries(b, plan):
    """castling, and the first own move the plan names that can be played here"""
    got = [m for m in b.legal_moves if b.is_castling(m)]
    plan = re.sub(r'(?:The t|T)ypical mistake.*?(?:\.(?=\s|$)|$)|Do not .*?(?:\.(?=\s|$)|$)', '', plan) # those moves are the ones to avoid
    for g in SAN.finditer(plan):
        pre = g.group(1) or ''
        if not re.match(r'[a-h][1-8]$', g.group(2)) or pre or not re.search(r'\b(?:on|to|at|from|of|guards?|attacks?|hits?|and|take|takes)\s$', plan[:g.start()]):
            if (pre == '...' or pre.endswith('...')) != (b.turn == chess.BLACK): continue
            try: m = b.parse_san(g.group(2))
            except ValueError: continue
            if m not in got: got.append(m)
            break
    return got

for id in ids:
    p = pieces[id]; b = chess.Board(); rows = []
    for m in p['moves'].split(): b.push_san(m)
    me = chess.WHITE if side == 'w' else chess.BLACK; plan = p['plan']['text']
    def probe(c, reply):
        ts = tries(c, plan)
        if not ts: return
        def tried(depth, cost, below):
            best, pv = an(c, 1, depth)[0]
            if reply[1] is not None and pv and pv[0].to_square == reply[1]: return []
            got = []
            for m in ts:
                if not pv or m == pv[0]: continue
                d = c.copy(); d.push(m); s, line = an(d, 1, depth)[0]
                if best + s >= cost and -s < below: got.append([reply[0], c.san(m), -s, c.san(pv[0]), best, d.variation_san(line[:4])])
            return got
        # a quick look first; only what may cost something is searched deep
        if tried(min(D, 13), 50, 220): rows.extend(tried(D, 100, 150))
    if b.turn == me: probe(b, ('', None))
    else:
        rs = an(b, 10, min(D, 14))
        for s, pv in rs:
            took = b.is_capture(pv[0])
            if s < rs[0][0] - (300 if took or b.gives_check(pv[0]) else 120): continue
            c = b.copy(); r = c.san(pv[0]); c.push(pv[0])
            if not c.is_game_over(): probe(c, (r, pv[0].to_square if took else None))
    out[id] = {'moves': p['moves'], 'plan': plan, 'depth': D, 'rows': rows}
    with open(out_file, 'w') as f: f.write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in out.items()) + '\n}\n'); print(id, len(rows), flush=True)
    for r in rows: print('   ', r, flush=True)
e.quit()
