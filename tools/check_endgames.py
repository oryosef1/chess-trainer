"""Proof that the endgame positions teach what their lesson says (fixes spec B1).

For every position listed in PROOFS: the taught move must hold (or win), and EVERY other legal move must not.
The verdict comes from Stockfish at depth 30+ (python-chess); a move is
  holds : the mover's score after it is >= -100 cp (a draw or better; engines often show a drawn rook ending a little below 0)
  wins  : >= +300 cp (or a mate for the mover)
  fails : <= -200 cp (or a mate against the mover)
  anything in between is reported as AMBIGUOUS and counts as a failure (the position is then not clean).
For a 'hold' position the taught move must hold and all others must fail; for a 'win' position the taught move
must win and all others must not win (they draw or lose).
With --tb the Lichess tablebase (network, <= 7 men) is asked as a second, exact opinion; it is skipped quietly
when the network is down.

  ~/chess-trainer-tools/.venv/bin/python tools/check_endgames.py [--depth 30] [--only id[:n]] [--tb] [--list]

One engine process at a time (Threads 2, Hash 256). Exit code 1 when any position fails.
The positions are read from js/endgames.js and js/courses.js, so the script also fails if a FEN in the app and the
FEN proved here differ."""
import sys, json, subprocess, argparse, time, urllib.request, urllib.error, os
import chess, chess.engine

sys.stdout.reconfigure(line_buffering=True)
SF = '/opt/homebrew/bin/stockfish'

# (source, lesson id, index of the position (endgames) or of the 'find' step (courses)) -> what the position proves
PROOFS = [
    # Holding the draw: each position is one rule of the lesson, and only that rule's move draws.
    dict(src='endgames', id='hold', idx=0, kind='hold', taught=['Ke7'], idea='stay right in front of the pawn: only ...Ke7 holds'),
    dict(src='endgames', id='hold', idx=1, kind='hold', taught=['Kd6'], idea='face to face with his king (the opposition): only ...Kd6 holds'),
    dict(src='endgames', id='hold', idx=2, kind='hold', taught=['Ke8'], idea='pushed back: go straight back, not to the side: only ...Ke8 holds'),
    # Triangulation (a course, not an endgame lesson): only the two king steps that start the triangle win; the pawn push d6 draws.
    dict(src='course', id='ctriangle', idx=0, kind='win', taught=['Ka5', 'Kb5'], idea='lose a move with the king triangle a6-a5-b5: only Ka5 and Kb5 win (d6 draws)'),
    # Philidor: the rook on the 6th rank, and the check from behind.
    dict(src='endgames', id='philidor', idx=0, kind='hold', taught=['Rh6+'], idea='the rook goes to the 6th rank, with check: only ...Rh6+ holds'),
    dict(src='endgames', id='philidor', idx=1, kind='hold', taught=['Rd1+'], idea='the rook goes all the way back and checks from behind: only ...Rd1+ holds'),
]


def load(src, lesson_id, idx):
    """-> (fen, side to move) of the proved position, read from the app's own data."""
    if src == 'endgames':
        data = json.loads(subprocess.check_output(['node', 'tools/dump.mjs', 'js/endgames.js', 'ENDGAMES']))
        L = next(x for x in data if x['id'] == lesson_id)
        return L['positions'][idx]['fen']
    data = json.loads(subprocess.check_output(['node', 'tools/dump.mjs', 'js/courses.js', 'COURSES']))
    L = next(x for x in data if x['id'] == lesson_id)
    return [s for s in L['steps'] if s['t'] == 'find'][idx]['fen']


def tablebase(fen):
    """-> {san: category of the position after the move, for the side to move there} or None (offline)."""
    url = 'http://tablebase.lichess.ovh/standard?fen=' + fen.replace(' ', '_')
    for i in range(4):
        try:
            d = json.load(urllib.request.urlopen(url, timeout=20))
            time.sleep(0.5)
            return {m['san']: m['category'] for m in d['moves']}
        except urllib.error.HTTPError as e:
            time.sleep(4 * (i + 1))
        except Exception:
            return None
    return None


def verdicts(eng, board, depth):
    """-> {san: cp for the mover after the move (mate = +-10000)}"""
    out = {}
    for m in list(board.legal_moves):
        san = board.san(m)
        board.push(m)
        if board.is_game_over():
            s = -10000 if board.is_checkmate() else 0
            out[san] = -s
        else:
            info = eng.analyse(board, chess.engine.Limit(depth=depth))
            out[san] = -info['score'].pov(board.turn).score(mate_score=10000)
        board.pop()
    return out


def classify(cp):
    if cp >= 300: return 'wins'
    if cp >= -100: return 'holds'
    if cp <= -200: return 'fails'
    return 'AMBIGUOUS'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--depth', type=int, default=30)
    ap.add_argument('--only', default='')
    ap.add_argument('--tb', action='store_true')
    ap.add_argument('--list', action='store_true')
    a = ap.parse_args()
    if a.depth < 30: print('note: depth below 30 is for quick looks only')
    only = set(x for x in a.only.split(',') if x)
    todo = [p for p in PROOFS if not only or p['id'] in only or f"{p['id']}:{p['idx']}" in only]
    if a.list:
        for p in todo: print(p['id'], p['idx'], p['kind'], p['taught'], '-', p['idea'])
        return 0
    eng = chess.engine.SimpleEngine.popen_uci(SF)
    eng.configure({'Threads': int(os.environ.get('SF_THREADS', '2')), 'Hash': int(os.environ.get('SF_HASH', '256'))})
    bad = 0
    try:
        for p in todo:
            fen = load(p['src'], p['id'], p['idx'])
            board = chess.Board(fen)
            side = 'Black' if board.turn == chess.BLACK else 'White'
            print(f"\n== {p['id']} position {p['idx'] + 1}: {fen}  ({side} to move, {p['kind']})")
            print(f"   idea: {p['idea']}")
            cps = verdicts(eng, board, a.depth)
            tb = tablebase(fen) if a.tb else None
            want = 'holds' if p['kind'] == 'hold' else 'wins'
            problems = []
            for san, cp in sorted(cps.items(), key=lambda kv: -kv[1]):
                c = classify(cp)
                good = c in ('holds', 'wins') if p['kind'] == 'hold' else c == 'wins'
                taught = san in p['taught']
                ok = (good if taught else not good) and c != 'AMBIGUOUS'
                tbs = ''
                if tb is not None:
                    # category is for the side to move AFTER the move: 'loss' there = the mover wins; 'draw' = holds
                    cat = tb.get(san)
                    tbs = f"  tablebase after: {cat}"
                    tb_mover = {'loss': 'wins', 'draw': 'holds', 'win': 'fails', 'cursed-win': 'holds', 'blessed-loss': 'holds', 'maybe-win': 'fails', 'maybe-loss': 'wins'}.get(cat)
                    if tb_mover is not None and ((tb_mover in ('holds', 'wins')) if p['kind'] == 'hold' else tb_mover == 'wins') != (good and c != 'AMBIGUOUS'):
                        ok = False; tbs += '  <- DISAGREES with the engine'
                shown = f"{cp / 100:+.2f}" if abs(cp) < 9000 else ('mate for him' if cp < 0 else 'mate for you')
                print(f"   {'*' if taught else ' '} {san:<8} {shown:>13}  {c:<9} {'ok' if ok else 'FAIL'}{tbs}")
                if not ok: problems.append(san)
            missing = [t for t in p['taught'] if t not in cps]
            if missing: problems += [f'{t} is not a legal move' for t in missing]
            print(f"   => {'PROVEN: only ' + '/'.join(p['taught']) + ' ' + want[:-1] + 's' if not problems else 'FAILED: ' + ', '.join(problems)}")
            bad += bool(problems)
    finally:
        eng.quit()
    print(f"\n{len(todo) - bad} of {len(todo)} positions proven.")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
