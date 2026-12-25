"""Find-the-move cards for the rook-endgame course (lesson 'mine'): rook-ending positions in his analysed games where his move dropped 1.5 pawns or more.

  ~/chess-trainer-tools/.venv/bin/python tools/rookc_cards.py [--backup FILE] [--seed data/games-seed.json] [--max 6] [--depth 24]

The games come from the backup (CT_BACKUP) and the seed (data/games-seed.json, his own games). A candidate is a position before his move with only kings,
pawns and rooks (a rook each), where the stored analysis says he was not lost (-1.0 or better) and lost 1.5 pawns or more by his move. Each candidate is checked again:
7 pieces or fewer by the Syzygy tablebase (lichess API, 1 request a second), more by Stockfish at depth 24 or more. A position is skipped when the played move keeps
the same result (a win stays a win, a draw stays a draw): it is no mistake to ask about. With Stockfish a result is a win from +2.5, a loss from -2.5, else a draw,
and the move must also lose 1.5 pawns at depth 24. A card is kept only when at most 3 moves keep the result, so it is a real find-the-move question.
Writes js/rookccards.js (no opponent names: only the game's end time). Needs the network for the tablebase answers; they are kept in ~/chess-trainer-tools/rookc-api-cache.json.
"""
import sys, json, os, time, argparse, urllib.request
import chess, chess.engine

SF = '/opt/homebrew/bin/stockfish'
CACHE = os.path.expanduser('~/chess-trainer-tools/rookc-api-cache.json')
try: API = json.load(open(CACHE))
except Exception: API = {}
FL = {'win': 'loss', 'loss': 'win', 'draw': 'draw', 'cursed-win': 'draw', 'blessed-loss': 'draw'}


def tb(fen):
    key = ' '.join(chess.Board(fen).fen().split(' ')[:4])
    if key in API: return API[key]
    url = 'https://tablebase.lichess.ovh/standard?fen=' + key.replace(' ', '_')
    d = None
    for i in range(8):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'chess-trainer-dev/1.0'})
            d = json.load(urllib.request.urlopen(req, timeout=20)); break
        except Exception:
            time.sleep(min(60, 3 * (i + 1) ** 2))
    if d is None: return None
    time.sleep(1.0)
    r = {'cat': d['category'], 'dtz': d.get('dtz'), 'moves': [{'uci': m['uci'], 'cat': m['category'], 'dtz': m.get('dtz')} for m in d['moves']]}
    API[key] = r; json.dump(API, open(CACHE, 'w'))
    return r


def games(paths):
    seen = set()
    for p in paths:
        d = json.load(open(p))
        for g in (d['games'] if isinstance(d, dict) else d):
            if g['id'] in seen or not g.get('ev'): continue
            seen.add(g['id']); yield g


def cp_of(line, white):
    v = 10000 - abs(line['v']) if line['t'] == 'm' and line['v'] > 0 else -10000 + abs(line['v']) if line['t'] == 'm' else line['v']
    return v if white else -v


def result(cp):
    """what a Stockfish evaluation (centipawns for the side that moved) says the result is"""
    return 'win' if cp >= 250 else 'loss' if cp <= -250 else 'draw'


def rook_ending(b):
    kinds = {}
    for sq, p in b.piece_map().items():
        kinds.setdefault(p.color, []).append(p.piece_type)
    for col in (True, False):
        ks = kinds.get(col, [])
        if ks.count(chess.ROOK) < 1 or any(k in (chess.QUEEN, chess.BISHOP, chess.KNIGHT) for k in ks): return False
    return True


def candidates(gs):
    out = []
    for g in gs:
        b = chess.Board(g.get('startFen') or chess.STARTING_FEN)
        me = g['color'] == 'w'
        for i, u in enumerate(g['uci']):
            if b.turn == me and i + 1 < len(g['ev']) and g['ev'][i] and g['ev'][i + 1] and g['ev'][i]['l'] and g['ev'][i + 1]['l'] and rook_ending(b):
                before = cp_of(g['ev'][i]['l'][0], me); after = cp_of(g['ev'][i + 1]['l'][0], me)
                if before >= -100 and before - after >= 150:
                    out.append(dict(fen=b.fen(), me='w' if me else 'b', played=u, drop=before - after, gid=g['id'], end=int(g['end']), ply=i))
            b.push_uci(u)
    return out


def check(c, eng, depth):
    b = chess.Board(c['fen']); n = len(b.piece_map())
    if n <= 7:
        r = tb(c['fen'])
        if not r: return None
        mc = {m['uci']: FL[m['cat']] for m in r['moves']}
        cat = FL[r['cat']] if False else {'win': 'win', 'loss': 'loss', 'cursed-win': 'draw', 'blessed-loss': 'draw', 'draw': 'draw'}[r['cat']]
        keep = [u for u, v in mc.items() if v == cat]
        if c['played'] in keep or not keep or len(keep) > 3 or cat == 'loss': return None
        return dict(src='tb', ok=keep, verdict=cat)
    infos = eng.analyse(b, chess.engine.Limit(depth=depth), multipv=6)
    top = infos[0]['score'].pov(b.turn).score(mate_score=10000)
    if top < -100: return None
    ok = [i['pv'][0].uci() for i in infos if top - i['score'].pov(b.turn).score(mate_score=10000) <= 40]
    pl = next((i for i in infos if i['pv'][0].uci() == c['played']), None)
    if c['played'] in ok or len(ok) > 3: return None
    if pl is not None: after = pl['score'].pov(b.turn).score(mate_score=10000)
    else:
        mover = b.turn
        b.push_uci(c['played']); a = eng.analyse(b, chess.engine.Limit(depth=depth)); b.pop()
        after = a['score'].pov(mover).score(mate_score=10000)
    if top - after < 150 or result(after) == result(top): return None
    return dict(src='sf', ok=ok, cp=top, after=after, depth=depth)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--backup', default=os.environ.get('CT_BACKUP', ''))
    ap.add_argument('--seed', default='data/games-seed.json')
    ap.add_argument('--max', type=int, default=6)
    ap.add_argument('--depth', type=int, default=24)
    a = ap.parse_args()
    paths = [p for p in (a.backup, a.seed) if p and os.path.exists(p)]
    cs = candidates(games(paths))
    print(f'{len(cs)} candidates in {len(paths)} files')
    eng = chess.engine.SimpleEngine.popen_uci(SF); eng.configure({'Threads': 4, 'Hash': 512})
    keep = []
    try:
        for c in sorted(cs, key=lambda x: -x['drop']):
            r = check(c, eng, a.depth)
            print(c['fen'], c['played'], c['drop'], '->', r)
            if r: keep.append({**c, **r})
    finally:
        eng.quit()
    # TB cards first (exact), then the biggest drops, one per game
    keep.sort(key=lambda x: (x['src'] != 'tb', -x['drop']))
    out, games_used = [], set()
    for c in keep:
        if c['gid'] in games_used: continue
        games_used.add(c['gid']); out.append(c)
        if len(out) >= a.max: break
    js = [dict(fen=c['fen'], me=c['me'], played=c['played'], ok=c['ok'], loss=c['drop'], src=c['src'], **({'verdict': c['verdict']} if c['src'] == 'tb' else {'cp': c['cp'], 'after': c['after'], 'depth': c['depth']}), end=c['end']) for c in out]
    with open('js/rookccards.js', 'w') as f:
        f.write("// Find-the-move cards for the rook-endgame course (lesson 'mine'): rook endings from his analysed games where his move lost 1.5 pawns or more and changed the result.\n")
        f.write("// Made by tools/rookc_cards.py (checked by the tablebase or Stockfish at depth 24+). No opponent names: `end` is the game's end time.\n")
        f.write('export const CARDS = ' + json.dumps(js, indent=1) + ';\n')
    print(f'wrote {len(js)} cards')
    return 0 if js else 1


if __name__ == '__main__':
    sys.exit(main())
