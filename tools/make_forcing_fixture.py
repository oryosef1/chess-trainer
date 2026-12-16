"""Makes tests/fixtures/forcing.json: for each fixed FEN, the legal moves that are checks or captures (python-chess), as sorted UCI.
  ~/chess-trainer-tools/.venv/bin/python tools/make_forcing_fixture.py"""
import json, os, chess
FENS = [
    ('start position: nothing', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'),
    ('kiwipete: many captures, castling', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'),
    ('en passant is a capture', 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3'),
    ('promotion captures and a promotion check', 'r1b1k3/1P6/8/8/8/8/8/4K3 w - - 0 1'),
    ('castling gives check', '3k4/8/8/8/8/8/8/R3K3 w Q - 0 1'),
    ('discovered checks', '4k3/8/8/8/4B3/8/8/4RK2 w - - 0 1'),
    ('pinned bishop cannot capture, rook can', '4r1k1/8/8/8/8/p2p4/4B3/R3K3 w - - 0 1'),
    ('checkmated: no moves', 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'),
    ('in check: the knight captures the checker', '4k3/8/8/8/7q/5N2/8/4K3 w - - 0 1'),
    ('black to move, both castles, black pawn promotes with capture', 'r3k2r/8/8/8/8/8/1p6/R3K2R b KQkq - 0 1'),
]
out = []
for note, fen in FENS:
    b = chess.Board(fen)
    moves = sorted(m.uci() for m in b.legal_moves if b.is_capture(m) or b.gives_check(m))
    out.append({'note': note, 'fen': fen, 'moves': moves})
path = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'forcing.json')
os.makedirs(os.path.dirname(path), exist_ok=True)
json.dump(out, open(path, 'w'), indent=1)
print('wrote', os.path.normpath(path), [len(x['moves']) for x in out])
