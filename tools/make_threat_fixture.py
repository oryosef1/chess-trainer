"""His threats (docs/specs/2026-12-18-his-threats.md): the engine lines of the hand-checked positions of tests/threat.test.mjs.
Only engine lines are stored here; the expected answers are typed by hand in the test.
For each position (side to move = the player): the null move made by python-chess (None when the player is in check), Stockfish 19 depth 20 on it (MultiPV 3),
and depth 20 on the real position (MultiPV 1, for his win chance). Lines in the app's shape: { t: 'c'|'m', v: white POV, pv: [uci, ... 8] }.

  ~/chess-trainer-tools/.venv/bin/python tools/make_threat_fixture.py            (writes tests/fixtures/threats.json)
  ~/chess-trainer-tools/.venv/bin/python tools/make_threat_fixture.py none-even   (searches only the named positions, keeps the others)
"""
import json, os, sys, chess, chess.engine

CASES = {
    # three positions of the owner's games (fensOf of the game at that ply), and one of his backup games
    'sample': '1rr5/Rp1nkpp1/3qb3/1Q4Np/N3P3/3P3P/5PP1/2R3K1 w - - 4 27',            # 79fd2d56 ply 52: ...Rxc1# is threatened
    'sampler': 'rnbqkb1r/ppp1pppp/8/8/2B5/2P5/PPP2PPP/R1BQK1NR b KQkq - 0 5',        # c1727cba ply 9: Bxf7+ is threatened
    'castle': '1rbqk2r/p2n1ppp/2B5/2b1N3/4P3/2P5/P4PPP/R1BQK2R b KQk - 0 13',        # 1bd14e60 ply 25: the top move is O-O
    'phr8le7': '3r2k1/p1p3pp/8/5q2/3nN1p1/3N2B1/PPP2PP1/R2Q2K1 w - - 2 22',          # backup game phr8le7 ply 42 (an `ignored` event)
    # constructed: four capture threats
    'cap-bishop': '6k1/5ppp/8/8/1b6/2N5/5PPP/6K1 w - - 0 1',
    'cap-knight': '6k1/5ppp/8/8/8/1n6/5PPP/R5K1 w - - 0 1',
    'cap-pawn': '6k1/5ppp/8/2p5/3B4/8/5PPP/6K1 w - - 0 1',
    'cap-queen': '6k1/5ppp/8/8/8/2n5/5PPP/3Q2K1 w - - 0 1',
    # two forks
    'fork-knight': '6k1/5ppp/8/8/3n4/8/5PPP/2R3K1 w - - 0 1',
    'fork-pawn': '3r2k1/5ppp/8/3p4/8/2N1N3/5PPP/6K1 w - - 0 1',
    # two mate threats
    'mate-queen': '6k1/5ppp/8/8/Q5n1/6Pq/1B3P1P/5RK1 w - - 0 1',
    'mate-back': '4r1k1/5ppp/8/2B5/8/2N5/5PPP/6K1 w - - 0 1',
    # a quiet threat that attacks its target (...c5 on the pinned knight), and one that does not (...b1=Q takes nothing)
    'quiet-near': '3r2k1/2p2ppp/8/8/3N4/2P5/B4PPP/3K4 w - - 0 1',
    'quiet-far': '1r4k1/3RRppp/8/8/8/7K/1p3PP1/8 w - - 0 1',
    # a threat that starts with castling (...O-O-O+ and ...Rxh8)
    'castle-check': 'r3k2B/ppp2ppp/8/8/8/8/PPP2PPP/1N1K4 w q - 0 1',
    # two in check
    'check-rook': '4r1k1/5ppp/8/8/8/8/5PPP/4K3 w - - 0 1',
    'check-knight': '6k1/5ppp/8/8/8/5n2/6PP/6K1 w - - 0 1',
    # three no-threat positions: two temptations that lose for him, one even trade (a position of his games)
    'none-queen': '3q2k1/5ppp/8/8/3P4/2P5/5PPP/3Q2K1 w - - 0 1',
    'none-bishop': '6k1/5ppp/3b4/8/8/2P2N2/1P3PPP/6K1 w - - 0 1',
    'none-even': 'r2q2k1/4n1pp/p1nbp1r1/1p1p1b2/3P4/1BN1B1N1/PP3PPP/R2Q1RK1 b - - 5 16',   # from his game d09264a7 ply 31: ...Nxf5 exf5 is a knight for a bishop
}

def line(info):
    sc = info['score'].white()
    ln = {'t': 'm', 'v': sc.mate()} if sc.is_mate() else {'t': 'c', 'v': sc.score()}
    ln['pv'] = [m.uci() for m in info.get('pv', [])][:8]
    return ln

path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'threats.json')
only = set(sys.argv[1:])
out = {}
if only and os.path.exists(path):
    with open(path) as f: out = {k: v for k, v in json.load(f).items() if k in CASES}
eng = chess.engine.SimpleEngine.popen_uci(['nice', '-n', '10', '/opt/homebrew/bin/stockfish'])
eng.configure({'Threads': 1, 'Hash': 128})
for name, fen in CASES.items():
    if only and name not in only: continue
    b = chess.Board(fen)
    real = eng.analyse(b, chess.engine.Limit(depth=20), multipv=1)
    entry = {'fen': fen, 'real': [line(i) for i in real if i.get('pv')], 'nm': None, 'lines': []}
    if not b.is_check():
        n = b.copy(); n.push(chess.Move.null())
        if not n.is_check() and not n.is_game_over():
            entry['nm'] = n.fen()
            entry['lines'] = [line(i) for i in eng.analyse(n, chess.engine.Limit(depth=20), multipv=3) if i.get('pv')]
    out[name] = entry
    print(name, entry['nm'] and entry['lines'][0]['pv'][:4], flush=True)
eng.quit()
out = {k: out[k] for k in CASES if k in out}
with open(path, 'w') as f: json.dump(out, f, indent=1)
print('wrote', path)
