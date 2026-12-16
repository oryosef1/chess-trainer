import json, re, sys
sys.path.insert(0, '/Users/orperelman/ct-wt/swap/tools')
import chess, seelib as L
steps = json.load(open(sys.argv[1]))
NAME = {'p': 'pawn', 'n': 'knight', 'b': 'bishop', 'r': 'rook', 'q': 'queen', 'k': 'king'}
VAL = {'pawn': 1, 'knight': 3, 'bishop': 3, 'rook': 5, 'queen': 9, 'king': 0}
bad, ok = [], 0
def fail(msg): bad.append(msg); print('FALSE:', msg)
def good(msg): global ok; ok += 1; print('ok   :', msg)
STEP = re.compile(r'^(\d+)\. (\S+) takes (his|your) (\w+): you (win|lose) (\d+)\. Total: (even|(\d+) (up|down))\.$')
def check_line(b0, me, sans, texts, label):
    """replay sans from b0 (side `me`), every step sentence must match the board"""
    b = b0.copy(); tot = 0; k = 0
    for san in sans:
        mv = b.parse_san(san); cap = b.piece_at(mv.to_square); mover = b.turn
        assert b.is_capture(mv)
        v = L.VAL[cap.piece_type]; mine = mover == me
        tot += v if mine else -v
        want = f"{k+1}. {san} takes {'his' if mine else 'your'} {NAME[chr(0) and L.LETTER[cap.piece_type]]}: you {'win' if mine else 'lose'} {v}. Total: " + ('even' if tot == 0 else f"{abs(tot)} {'up' if tot > 0 else 'down'}") + '.'
        if want not in texts: fail(f'{label}: expected sentence not shown: {want}')
        else: good(f'{label}: {want}')
        b.push(mv); k += 1
    return tot
def me_of(fen): return chess.Board(fen).turn
def examine_swap(st, label, fenkey='fen'):
    fen = st['fen']; b = chess.Board(fen); me = b.turn
    first = chess.Move.from_uci(st['arrows'][0][0]) if st.get('arrows') else None
    return b, me, first
def flags_ok(b, me, first, texts, label):
    r = L.swap_of(b, first)
    side = lambda c: 'Your' if (c == 'w') == me else 'His'
    for t in texts:
        m = re.match(r'^(Your|His) (\w+) on (\w\d) was behind another piece', t)
        if m:
            hit = [x for x in r['xlist'] if side(x[0]) == m[1] and NAME[x[1]] == m[2] and x[2] == m[3]]
            (good if hit else fail)(f'{label}: x-ray sentence "{t}" vs python {r["xlist"]}')
        m = re.match(r'^(Your|His) (\w+) on (\w\d) is pinned to (your|his) king', t)
        if m:
            hit = [x for x in r['plist'] if side(x[0]) == m[1] and NAME[x[1]] == m[2] and x[2] == m[3]]
            (good if hit else fail)(f'{label}: pin sentence "{t}" vs python {r["plist"]}')
        m = re.match(r'^(You|He) stops: (\S+) would win (\d+) but lose (\d+) back\.$', t)
        if m:
            k = r['stopAt']; seqsan = L._san_line(b, first.to_square, first.from_square, []) if False else None
            tk = r['taken']; v = 0
            for j in range(len(tk) - 1, k, -1): v = max(0, tk[j] - v)
            who = 'You' if r['seq'][k]['side'] == ('w' if me else 'b') else 'He'
            good_ = r['seq'][k]['san'] == m[2] and tk[k] == int(m[3]) and v == int(m[4]) and who == m[1] and v >= tk[k]
            (good if good_ else fail)(f'{label}: stop sentence "{t}" vs seq {[s["san"] for s in r["seq"]]} taken {tk} stopAt {k}')
        m = re.match(r'^Starting with (\S+) would end (even|(\d+) points? (up|down))\.$', t)
        if m:
            bs = chess.Move.from_uci(r['bestStart']['uci']); san = b.san(bs); n = r['bestStart']['net']
            want = 'even' if n == 0 else f"{abs(n)} point{'s' if abs(n) != 1 else ''} {'up' if n > 0 else 'down'}"
            (good if san == m[1] and want == m[2] else fail)(f'{label}: better-start "{t}" vs {san} {n}')
        if t == 'The cheaper piece goes first.':
            bs = chess.Move.from_uci(r['bestStart']['uci'])
            (good if L.VAL[b.piece_at(bs.from_square).piece_type] < L.VAL[b.piece_at(first.from_square).piece_type] else fail)(f'{label}: cheaper piece')
        if t == 'Nothing more can be taken there, so the swap ends.':
            (good if r['stopAt'] == len(r['seq']) else fail)(f'{label}: noMore (stopAt {r["stopAt"]} of {len(r["seq"])})')
    return r
for i, st in enumerate(steps):
    if not st.get('fen'): continue
    label = f'step {i} {st["t"]}'
    b = chess.Board(st['fen']); me = b.turn
    if st['t'] == 'show' and st.get('notes'):
        first = chess.Move.from_uci(st['arrows'][0][0]); r = L.swap_of(b, first)
        texts = st['text']
        tot = check_line(b, me, st['moves'], texts, label)
        played = [s['san'] for s in r['seq'][:r['stopAt']]]
        (good if played == st['moves'] else fail)(f'{label}: moves {st["moves"]} == python played {played}')
        (good if tot == r['net'] else fail)(f'{label}: total {tot} == net {r["net"]}')
        flags_ok(b, me, first, texts, label)
        for t in texts:
            m = re.match(r'^Material is even, but your chances went from (\d+)% to (\d+)%\.$', t)
            if m:
                print('  trade example:', st['fen'], first.uci(), 'net', r['net'], 'stored chances', m[1], m[2])
                if r['net'] != 0: fail(f'{label}: trade example net {r["net"]} not even')
                eng = L.Engine(depth=18, secs=8); gap = eng.gap(b, first); eng.close()
                (good if gap >= 8 else fail)(f'{label}: Stockfish gap {gap:.1f} for the trade (stored {int(m[1])-int(m[2])})')
    elif st['t'] == 'pick' and st.get('options') and st.get('arrows') and 'result in points' in st['q']:
        first = chess.Move.from_uci(st['arrows'][0][0]); r = L.swap_of(b, first)
        (good if b.san(first) in st['q'] else fail)(f'{label}: asks about {b.san(first)}')
        rights = [o for o in st['options'] if o['ok']]
        (good if len(rights) == 1 and rights[0]['t'] in (f"+{r['net']}", str(r['net'])) else fail)(f'{label}: right chip {[o["t"] for o in rights]} vs net {r["net"]}')
        texts = rights[0]['why']
        check_line(b, me, [s['san'] for s in r['seq'][:r['stopAt']]], texts, label)
        flags_ok(b, me, first, texts, label)
        endwant = 'You end even.' if r['net'] == 0 else f"You end {abs(r['net'])} point{'s' if abs(r['net']) != 1 else ''} {'up' if r['net'] > 0 else 'down'}."
        (good if endwant in texts else fail)(f'{label}: "{endwant}"')
    elif st['t'] == 'pick' and 'keep your edge' in st['q']:
        first = chess.Move.from_uci(st['arrows'][0][0]); r = L.swap_of(b, first)
        print('  trade question:', st['fen'], first.uci(), st['options'][0]['why'])
        eng = L.Engine(depth=18, secs=8); gap = eng.gap(b, first); eng.close()
        (good if r['net'] == 0 and gap >= 8 else fail)(f'{label}: net {r["net"]}, Stockfish gap {gap:.1f}')
    elif st['t'] == 'find' and 'Find the first capture' in st['ask']:
        san = st['accept'][0]; mv = b.parse_san(san)
        if 'Starting with' in ' '.join(st['why']):  # idea 1 find: the better start
            r = L.swap_of(b, chess.Move.from_uci(st.get('first') or r_first)) if False else None
            sq = mv.to_square
            # python best start over the legal captures on the square
            best = None
            for m in b.legal_moves:
                if m.to_square == sq and b.is_capture(m):
                    try: x = L.swap_of(b, m)
                    except L.Skip: continue
                    if best is None or x['net'] > best[1]: best = (m, x['net'])
            (good if best and best[0] == mv else fail)(f'{label}: accepted {san} is the best start ({best and b.san(best[0])} {best and best[1]})')
            rb = L.swap_of(b, mv); check_line(b, me, [s['san'] for s in rb['seq'][:rb['stopAt']]], st['why'], label)
            flags_ok(b, me, mv, st['why'], label)
        else:  # idea 4 second example (a puzzle)
            print('  defender find:', st['fen'], san)
            eng = L.Engine(depth=16, secs=8)
            info = eng.e.analyse(b, L.chess.engine.Limit(depth=16, time=8))
            bm = info['pv'][0]; (good if bm == mv else fail)(f'{label}: Stockfish best is {b.san(bm)}, accepted {san}')
            bb = b.copy(); bal = lambda x: sum(L.VAL[p.piece_type] * (1 if p.color == me else -1) for p in x.piece_map().values())
            for m in info['pv'][:6]: bb.push(m)
            gain = bal(bb) - bal(b); (good if gain >= 1 else fail)(f'{label}: Stockfish line {[b.variation_san(info["pv"][:6])]} material {gain:+d}')
            eng.close()
            sq1 = mv.to_square
            texts = st['why']; m = re.match(r'^(\S+) takes the piece that guards (\w\d)\.$', texts[0])
            sq2 = chess.parse_square(m[2]); G = b.piece_at(sq1)
            (good if m[1] == san and G and G.color != me and sq2 in b.attacks(sq1) and b.piece_at(sq2) and b.piece_at(sq2).color != me else fail)(f'{label}: {texts[0]}')
            r = L.swap_of(b, mv); check_line(b, me, [s['san'] for s in r['seq'][:r['stopAt']]], texts, label)
    if st['t'] == 'show' and st.get('text') and any('takes the piece that guards' in t for t in st['text']):
        label = f'step {i} defender show'
        mv1 = chess.Move.from_uci(st['arrows'][0][0]); san1 = b.san(mv1)
        t0 = [t for t in st['text'] if 'takes the piece that guards' in t][0]; m = re.match(r'^(\S+) takes the piece that guards (\w\d)\.$', t0); sq2 = chess.parse_square(m[2])
        G = b.piece_at(mv1.to_square)
        (good if m[1] == san1 and G.color != me and sq2 in b.attacks(mv1.to_square) and b.piece_at(sq2).color != me else fail)(f'{label}: {t0} (guard {NAME[L.LETTER[G.piece_type]]} attacks {chess.square_name(sq2)}, target {b.piece_at(sq2)})')
        r = L.swap_of(b, mv1); check_line(b, me, [s['san'] for s in r['seq'][:r['stopAt']]], st['text'], label)
        # the line: san1, reply, san2
        bb = b.copy(); mvs = [bb.parse_san(s) for s in st['moves']] if False else None
        for s in st['moves']: bb.push_san(s)
        then = [t for t in st['text'] if t.startswith('Then ')][0]
        (good if then == f"Then {st['moves'][2]} takes what it guarded." and b.is_capture(b.parse_san(san1)) else fail)(f'{label}: {then}')
        b2 = b.copy(); b2.push_san(st['moves'][0]); b2.push_san(st['moves'][1]); mv2 = b2.parse_san(st['moves'][2])
        (good if mv2.to_square == sq2 and b2.is_capture(mv2) and b2.piece_at(sq2).piece_type == b.piece_at(sq2).piece_type else fail)(f'{label}: third move {st["moves"][2]} takes the same piece on {chess.square_name(sq2)}')
        eng = L.Engine(depth=16, secs=8); info = eng.e.analyse(b, L.chess.engine.Limit(depth=16, time=8)); eng.close()
        bal = lambda x: sum(L.VAL[p.piece_type] * (1 if p.color == me else -1) for p in x.piece_map().values())
        bb = b.copy()
        for m_ in info['pv'][:6]: bb.push(m_)
        (good if info['pv'][0] == mv1 and bal(bb) - bal(b) >= 1 else fail)(f'{label}: Stockfish best {b.san(info["pv"][0])} (accepted {san1}), material {bal(bb)-bal(b):+d} in 6 plies')
print(f'\n{ok} checks true, {len(bad)} false')
