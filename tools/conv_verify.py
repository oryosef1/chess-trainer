"""Makes data/conv-ok.json for drill D "Punish his mistake" (docs/specs/2026-12-16-converting.md): for each candidate of the seed games the six
engine lines (MultiPV 6) of the position before his move, and the drop rules. One Stockfish, Threads 2, Hash 128, every analyse time-limited.
  venv: ~/chess-trainer-tools/.venv
  run:  perl -e 'alarm shift; exec @ARGV' 3000 python tools/conv_verify.py [--cands cands.json] [--secs 0.8] [--raw raw.jsonl]
It first makes the candidates with `node tools/conv_candidates.mjs` (the classification lives in js/), then analyses each position: lines go to a
raw file as they come (flushed; a rerun resumes), the items that sit near a threshold are rerun at depth 22, and the rules of js/conv.js recordOk
decide what is written. Prints the counts and every drop reason.
"""
import json, math, os, subprocess, sys, time
import chess, chess.engine

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'conv-ok.json')
SF = '/opt/homebrew/bin/stockfish'
X, MIN_WIN = 5.0, 55.0


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def win(score, turn):
    """win chance 0..100 for the side `turn` from a python-chess score (the app's Lichess formula)."""
    s = score.pov(turn)
    cp = 10000 if s.is_mate() and s.mate() > 0 else -10000 if s.is_mate() else s.score()
    cp = max(-1000, min(1000, cp))
    return 50 + 50 * (2 / (1 + math.exp(-0.00368208 * cp)) - 1)


def analyse(eng, fen, secs=None, depth=None):
    b = chess.Board(fen)
    lim = chess.engine.Limit(depth=depth, time=secs) if depth else chess.engine.Limit(time=secs)
    info = eng.analyse(b, lim, multipv=6)
    out = []
    for i in info:
        if 'pv' not in i or not i['pv']:
            continue
        out.append({'uci': i['pv'][0].uci(), 'win': round(win(i['score'], b.turn), 1), 'pv': [m.uci() for m in i['pv'][:8]], 'depth': i.get('depth', 0)})
    return out


def same(a, b):
    return a[:4] == b[:4]


def accepted(lines):
    top = lines[0]['win']
    return [l['uci'] for l in lines if l['win'] >= top - X - 1e-9 and (top < MIN_WIN or l['win'] >= MIN_WIN)]


def record_ok(it, lines):
    """the same rules as recordOk in js/conv.js"""
    if not lines:
        return False, 'nolines'
    top = lines[0]['win']
    six = lines[5] if len(lines) >= 6 else None
    if six and six['win'] >= top - X - 1e-9:
        return False, 'toomany'
    acc = accepted(lines)
    if not acc:
        return False, 'noaccept'
    if it['kind'] == 'punish':
        if top < 60:
            return False, 'weak'
        m = next((l for l in lines if same(l['uci'], it['mine'])), None)
        if m:
            w = m['win']
        elif it.get('mineWin') is None:
            return False, 'nomine'
        else:
            w = min(it['mineWin'], six['win'] if six else it['mineWin'])
        if top - w <= 8:
            return False, 'ownmove'
        return True, 'ok'
    if it['tempt']:
        t = next((l for l in lines if same(l['uci'], it['tempt'])), None)
        w = t['win'] if t else (six['win'] if six else None)
        if w is None:
            return False, 'notempt'
        if top - w <= X or any(same(u, it['tempt']) for u in acc):
            return False, 'temptok'
    if len(acc) * 2 > it['legalN']:
        return False, 'half'
    return True, 'ok'


def near(it, lines):
    """is a decision close to its threshold (then rerun deeper)?"""
    if not lines:
        return True
    top = lines[0]['win']
    six = lines[5] if len(lines) >= 6 else None
    if six and abs(top - six['win'] - X) < 2:
        return True
    if it['kind'] == 'punish':
        m = next((l for l in lines if same(l['uci'], it['mine'])), None)
        return abs(top - 60) < 4 or (m is not None and abs(top - m['win'] - 8) < 3)
    t = next((l for l in lines if same(l['uci'], it['tempt'] or '')), None)
    return bool(it['tempt']) and t is not None and abs(top - t['win'] - X) < 3


def main():
    t0 = time.time()
    cands = arg('--cands', os.path.join(ROOT, 'tools', '.conv-cands.json'))
    if not os.path.exists(cands):
        subprocess.check_call(['node', os.path.join(ROOT, 'tools', 'conv_candidates.mjs'), cands], cwd=ROOT)
    C = json.load(open(cands))
    secs = float(arg('--secs', '0.8'))
    raw_path = arg('--raw', os.path.join(ROOT, 'tools', '.conv-raw.jsonl'))
    raw = {}
    if os.path.exists(raw_path):
        for l in open(raw_path):
            try:
                r = json.loads(l)
                raw[r['id']] = r
            except Exception:
                pass
    eng = chess.engine.SimpleEngine.popen_uci(SF)
    eng.configure({'Threads': 2, 'Hash': 128})
    f = open(raw_path, 'a')
    try:
        for n, it in enumerate(C['items']):
            r = raw.get(it['id'])
            if r is None or (not r.get('deep') and near(it, r['lines']) and '--nodeep' not in sys.argv):
                if r is None:
                    lines = analyse(eng, it['fen'], secs=secs)
                    r = {'id': it['id'], 'lines': lines, 'deep': False}
                if near(it, r['lines']) and '--nodeep' not in sys.argv:
                    r = {'id': it['id'], 'lines': analyse(eng, it['fen'], depth=22, secs=14), 'deep': True}
                raw[it['id']] = r
                f.write(json.dumps(r) + '\n'); f.flush()
            if n % 25 == 0:
                print(f'{n}/{len(C["items"])} {time.time() - t0:.0f}s', flush=True)
    finally:
        f.close(); eng.quit()
    # decide
    items, drops, stats = {}, {}, {'punish': 0, 'control_tempt': 0, 'control_plain': 0}
    for it in C['items']:
        lines = raw[it['id']]['lines']
        ok, why = record_ok(it, lines)
        if not ok:
            drops.setdefault((it['kind'], why), 0)
            drops[(it['kind'], why)] += 1
            continue
        rec = {'top': lines[0]['win'], 'lines': [{'uci': l['uci'], 'win': l['win']} for l in lines]}
        rec['lines'][0]['pv'] = lines[0]['pv']
        if it['kind'] == 'control' and it['tempt']:
            rec['t'] = it['tempt']  # a tempting control (the app lists the two kinds apart without rebuilding the item)
        items[it['id']] = rec
        stats['punish' if it['kind'] == 'punish' else 'control_tempt' if it['tempt'] else 'control_plain'] += 1
    out = {'about': 'tools/conv_verify.py: the six engine lines (MultiPV 6, 0.8 s, depth 22 near a threshold) of the position before his move; win = his win chance',
           'x': X, 'games': C['games'], 'items': items}
    with open(OUT, 'w') as o:
        json.dump(out, o, separators=(',', ':'))
    subprocess.check_call(['node', os.path.join(ROOT, 'tools', 'conv_prune.mjs')], cwd=ROOT)
    print('written', stats, 'drops', {f'{k[0]}:{k[1]}': v for k, v in drops.items()}, f'{time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    main()
