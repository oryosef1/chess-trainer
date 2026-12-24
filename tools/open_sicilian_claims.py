# What the texts of js/najdorf.js say, and how the board or the engine shows it. Read by tools/check_open_sicilian.py.
# L(id, n) = the first n plies of a line. why()/opt() quote a whole text; fact()/num() quote the words they prove.

def L(pid, n=None):
    return ' '.join(P[pid]['moves'].split()[:n])

def after(pid, san):
    mv = P[pid]['moves'].split()
    i = next(i for i in range(P[pid].get('from', 0), len(mv)) if i % 2 == 0 and mv[i] == san)
    return ' '.join(mv[:i + 1])

def asked(pid):
    return ' '.join(after(pid, P[pid]['quiz']['before']).split()[:-1])

def why(pid, san, fn):
    fact(pid, P[pid]['why'][san], lambda: fn(after(pid, san)))

def opt(pid, san, fn):
    o = next(o for o in P[pid]['quiz']['options'] if o['san'] == san)
    fact(pid, o['why'], lambda: fn(asked(pid), f'{asked(pid)} {san}'))

def B(line):
    return board(line)

def att(line, frm, *targets):
    return attacks(B(line), frm, *targets)

def on(line, sq, sym):
    return piece(B(line), sq) == sym

def legal(line):
    B(line); return True

def pv(line, n=8):
    return search(B(line))[2][:n]

def inpv(line, *moves, n=8):
    """every one of these moves is in the engine's line after line."""
    got = pv(line, n)
    return all(m in got for m in moves), f'engine line: {" ".join(got)}'

def sound(line, floor=-0.35):
    v = ev(line)
    return v >= floor, f'eval {v:+.2f} after {line}'

def mat(b):
    val = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
    return sum(val[p.piece_type] * (1 if p.color else -1) for p in b.piece_map().values())

def moves_of(line, sq):
    """the squares the piece on sq could move to if it were its side's turn."""
    b = B(line); fr = chess.parse_square(sq); b.turn = b.piece_at(fr).color; b.ep_square = None
    return {chess.square_name(m.to_square) for m in b.legal_moves if m.from_square == fr}

def guards(line, sq, white=True):
    return sorted(chess.square_name(s) for s in B(line).attackers(white, chess.parse_square(sq)))

def samepos(x, y):
    return B(x).epd() == B(y).epd()

def both(*rs):
    rs = [r if isinstance(r, tuple) else (r, '') for r in rs]
    return all(r[0] for r in rs), ' | '.join(str(r[1]) for r in rs if r[1])

# ---------- words shared by several lines, checked in every line that says them

def each_why(text, fn):
    hit = False
    for pid, p in P.items():
        for san, t in (p.get('why') or {}).items():
            if t == text:
                why(pid, san, fn); hit = True
    assert hit, text

each_why('Take space in the centre and open lines for your queen and your f1 bishop.',
         lambda x: bool(moves_of(x, 'd1')) and bool(moves_of(x, 'f1')) and on(x, 'e4', 'P'))
each_why('Develop and get ready for d4. This is the Open Sicilian: you take back on d4 with a piece and get more room.',
         lambda x: att(x, 'f3', 'd4'))
each_why('Open the centre. After ...cxd4 you take back with the knight and you have more space.',
         lambda x: legal(x + ' cxd4 Nxd4'))
each_why('Open the centre. After ...cxd4 you take back with the knight and you have more space and faster development.',
         lambda x: legal(x + ' cxd4 Nxd4') and not moves_of(x + ' cxd4 Nxd4', 'd4') == set())
each_why('Take back with the knight. It stands well in the centre, and your queen stays at home.',
         lambda x: on(x, 'd4', 'N') and on(x, 'd1', 'Q') and sound(x, 0))
each_why('Take back with the knight. It stands well in the centre, and your queen stays at home, safe from ...Nc6.',
         lambda x: on(x, 'd4', 'N') and on(x, 'd1', 'Q') and legal(x + ' Nc6'))
each_why('Guard the e4 pawn with a developing move. The knight also watches d5.',
         lambda x: att(x, 'c3', 'e4', 'd5'))
each_why('Guard the e4 pawn with a developing move. The knight also watches d5, the key square in every Najdorf.',
         lambda x: att(x, 'c3', 'e4', 'd5'))
each_why('Develop and give your d4 knight a second guard: his knight and his g7 bishop both aim at it.',
         lambda x: att(x, 'e3', 'd4') and on(x, 'c6', 'n') and att(x, 'c6', 'd4') and on(x, 'g7', 'b') and att(x, 'g7', 'd4'))
each_why('Aim at f7 and watch d5, the square his freeing move ...d5 needs.',
         lambda x: att(x, 'c4', 'd5', 'f7'))
each_why('Open the centre, as against ...Nc6. After ...cxd4 you take back with a piece.',
         lambda x: (reply(x) == 'cxd4', reply(x)))
each_why('Take back with the knight, so your pieces can go to the same squares as against 2...Nc6.',
         lambda x: samepos(x + ' Bg7 Nc3 Nc6 Be3 Nf6 Bc4', L('nj-acc', 13)))
each_why('Guard the e4 pawn with a developing move. When he plays ...Nc6 and ...Nf6, you are in your main line.',
         lambda x: att(x, 'c3', 'e4') and samepos(x + ' Nc6 Be3 Nf6 Bc4', L('nj-acc', 13)))
each_why('Guard e4 with a developing move.', lambda x: att(x, 'c3', 'e4'))
each_why('The English Attack set-up again: Be3, f3, Qd2 and long castling.',
         lambda x: on(x, 'e3', 'B') and sound(x + ' Be7 f3 O-O Qd2 Nc6 O-O-O', 0))

# ---------- his own games (data/games-seed.json, and CT_BACKUP when it is set)

def my_games():
    """[(SAN list, 'win'|'draw'|'loss')] of his games as White."""
    files = [os.path.join(ROOT, 'data', 'games-seed.json')] + ([os.environ['CT_BACKUP']] if os.environ.get('CT_BACKUP') else [])
    out = {}
    def walk(x):
        if isinstance(x, dict):
            sans = x.get('sans') or x.get('moves') or x.get('san')
            if sans and x.get('color') in ('w', 'white') and x.get('result') is not None:
                sans = sans.split() if isinstance(sans, str) else sans
                out[x.get('id') or ' '.join(sans)] = (sans, x['result'])
            for v in x.values(): walk(v)
        elif isinstance(x, list):
            for v in x: walk(v)
    for f in files:
        walk(json.load(open(f)))
    return list(out.values())

def won_with(line):
    want = line.split()
    got = [g for g in my_games() if g[0][:len(want)] == want]
    wins = [g for g in got if g[1] in ('win', 'won', 1, '1-0', 'w')]
    return bool(wins), f'{len(wins)} wins in {len(got)} of his games with {line}'

# ---------- the Accelerated Dragon

ac = L('nj-acc', 14)  # after 7...O-O
why('nj-acc', 'Bb3', lambda y: both(att(ac + ' O-O Nxe4 Nxe4 d5', 'd5', 'c4', 'e4'), att(y, 'b3', 'f7'), sound(y, 0)))
why('nj-acc', 'f3', lambda y: att(y, 'f3', 'e4', 'g4') and on(y, 'e3', 'B'))
opt('nj-acc', 'Bc4', lambda b, y: att(y, 'c4', 'f7', 'd5'))
num('nj-acc', 'engine: about +0.3', asked('nj-acc') + ' Bc4')
opt('nj-acc', 'f3', lambda b, y: both(inpv(y, 'O-O', 'd5', n=4), sound(y)))
opt('nj-acc', 'Nxc6', lambda b, y: not B(y + ' bxc6').pieces(chess.PAWN, False) & chess.SquareSet(chess.BB_FILE_B)
    and att(y + ' bxc6', 'c6', 'd5') and abs(ev(y)) <= 0.35)
ad = L('nj-acc-d6')  # after 12.Kb1
fact('nj-acc', 'Then Qd2 and long castling.', lambda: sound(L('nj-acc') + ' Bd7 Qd2 Rc8 O-O-O'))
fact('nj-acc', 'Your attack is h4 and h5 against his king, with Bh6 to trade his g7 bishop.',
     lambda: both(sound(ad + ' Nc4 Bxc4 Rxc4 h4'), legal(ad + ' Nc4 Bxc4 Rxc4 h4 b5 h5 a5 Bh6')))
fact('nj-acc', 'Against 8...d6 and against 8...a5 there is a line of its own.',
     lambda: L('nj-acc-d6', 16).endswith('d6') and L('nj-acc-a5', 16).endswith('a5'))
g4 = P['nj-acc']['trap']['start']
b8 = ' '.join(g4.split()[:16])  # after 8...d5
fact('nj-acc', 'From your game of 21 December: 7.f3 O-O 8.g4 d5.', lambda: b8.endswith('Nf6 f3 O-O g4 d5'))
fact('nj-acc', 'Here 9.g5 keeps your pawn storm going; 9.e5 was too early (engine: Black about +1.6 after ...Nd7).',
     lambda: both((reply(b8) == 'g5', f'best {reply(b8)}'), sound(b8 + ' g5'), (holds(ev(b8 + ' e5 Nd7'), True, '1.6'), f'{ev(b8 + " e5 Nd7"):+.2f}')))
fact('nj-acc', 'The game went 10.f4 f6?', lambda: (ev(g4) - ev(' '.join(g4.split()[:-1])) > 1.0, 'f6 is a mistake'))
fact('nj-acc', '11.Ne6! was far stronger: it forks his queen, rook and bishop (engine: about +5).',
     lambda: both(att(g4 + ' Ne6', 'e6', 'd8', 'f8', 'g7'), on(g4, 'd8', 'q') and on(g4, 'f8', 'r') and on(g4, 'g7', 'b'),
                  (holds(ev(g4 + ' Ne6'), False, '5'), f'{ev(g4 + " Ne6"):+.2f}'), (ev(g4 + ' Ne6') - ev(g4 + ' e6') > 1.0, f'e6 {ev(g4 + " e6"):+.2f}')))
acg4 = ' '.join(g4.split()[:15])  # after 8.g4
fact('nj-acc', 'Also know that 8.g4 itself allows 8...Qb6! (engine: Black about +1.1), so this line starts with 7.Bc4.',
     lambda: both((holds(ev(acg4 + ' Qb6'), True, '1.1'), f'{ev(acg4 + " Qb6"):+.2f}'), L('nj-acc', 13).endswith('Bc4')))

why('nj-acc-d6', 'Qd2', lambda y: att(y, 'd2', 'e3') and legal(y + ' Rc8 O-O-O Ne5 Kb1 Nc4 Bxc4 Rxc4 h4 b5 Bh6'))
why('nj-acc-d6', 'O-O-O', lambda y: on(y, 'd1', 'R') and on(y, 'd6', 'p') and not B(y).pieces(chess.PAWN, True) & chess.SquareSet(chess.BB_FILE_D))
why('nj-acc-d6', 'Kb1', lambda y: on(y, 'b1', 'K') and att(' '.join(y.split()[:-1]), 'c8', 'c3') and 'c4' in moves_of(y, 'e5'))
opt('nj-acc-d6', 'Kb1', lambda b, y: sound(y, 0.4))
num('nj-acc-d6', 'engine: about +0.75', asked('nj-acc-d6') + ' Kb1')
opt('nj-acc-d6', 'g4', lambda b, y: both((reply(y) == 'b5', reply(y)), inpv(y, 'b4', n=8), (holds(ev(y), True, '1.2'), f'{ev(y):+.2f}')))
opt('nj-acc-d6', 'Bh6', lambda b, y: both(inpv(y, 'Bxh6', 'Qxh6', 'Rxc3', n=3), sound(y + ' Bxh6 Qxh6 Rxc3 bxc3', -0.35), abs(ev(y)) <= 0.35))
fact('nj-acc-d6', 'Next h4 and h5 to open his king.', lambda: sound(ad + ' ' + reply(ad) + ' h4'))
fact('nj-acc-d6', 'If he plays ...Nc4, take it, Bxc4 Rxc4, then g4 (engine: about +1.3).',
     lambda: both((reply(ad + ' Nc4 Bxc4 Rxc4') == 'g4', reply(ad + ' Nc4 Bxc4 Rxc4')), (holds(ev(ad + ' Nc4 Bxc4 Rxc4 g4'), False, '1.3'), f'{ev(ad + " Nc4 Bxc4 Rxc4 g4"):+.2f}')))
fact('nj-acc-d6', 'If he trades on d4 with 10...Nxd4, take back with the bishop, and answer ...b5 with a4.',
     lambda: sound(L('nj-acc-d6', 19) + ' Nxd4 Bxd4 b5 a4'))

av = L('nj-acc-a5')  # after 11.Nde2
y8 = L('nj-acc-a5', 16)  # after 8...a5
why('nj-acc-a5', 'f3', lambda y: both(att(y + ' a4', 'b3', 'a4') and legal(y + ' a4 Bxa4'), sound(y + ' a4 Bxa4', 0.5)))
why('nj-acc-a5', 'exd5', lambda y: both(mat(B(y)) == 1, (ev(y + ' Nxd5') > 3, f'at once ...Nxd5 gives {ev(y + " Nxd5"):+.2f}'), (reply(y) != 'Nxd5', reply(y))))
why('nj-acc-a5', 'Nde2', lambda y: att(y, 'e2', 'c3') and on(y, 'g7', 'b') and on(y, 'f6', 'n'))
opt('nj-acc-a5', 'f3', lambda b, y: both(att(y, 'f3', 'e4'), abs(ev(y)) <= 0.35, legal(y + ' a4 Bxa4')))
opt('nj-acc-a5', 'Qd2', lambda b, y: both((reply(y) == 'a4', reply(y)), att(y + ' a4 Nxa4 Nxe4', 'e4', 'd2'), (holds(ev(y + ' a4 Nxa4 Nxe4'), True, '1'), f'{ev(y + " a4 Nxa4 Nxe4"):+.2f}')))
opt('nj-acc-a5', 'Ndb5', lambda b, y: both((reply(y) == 'a4', reply(y)), abs(ev(y)) <= 0.35))
fact('nj-acc-a5', 'If 11...a4, take it: 12.Nxa4 Nfxd5 13.Bf2, about equal with your pieces developed.', lambda: abs(ev(av + ' a4 Nxa4 Nfxd5 Bf2')) <= 0.35)
fact('nj-acc-a5', 'If 11...e6, play 12.Bd4, then Qd2 and castle long (engine: about +0.5).',
     lambda: both((reply(av + ' e6') == 'Bd4', reply(av + ' e6')), (holds(ev(av + ' e6 Bd4'), False, '0.5'), f'{ev(av + " e6 Bd4"):+.2f}'), sound(av + ' e6 Bd4 exd5 Qd2 Nc6 O-O-O')))
fact('nj-acc-a5', 'Do not play 9.Qd2 here: 9...a4!', lambda: (reply(y8 + ' Qd2') == 'a4', reply(y8 + ' Qd2')))
fact('nj-acc-a5', 'after 10.Nxa4 Nxe4 his knight hits your queen (engine: Black about +1).',
     lambda: both(att(y8 + ' Qd2 a4 Nxa4 Nxe4', 'e4', 'd2'), (holds(ev(y8 + ' Qd2 a4 Nxa4 Nxe4'), True, '1'), f'{ev(y8 + " Qd2 a4 Nxa4 Nxe4"):+.2f}')))
fact('nj-acc-a5', 'Play 9.f3 first.', lambda: sound(y8 + ' f3'))

# ---------- 7...Qa5 and the 2...g6 order

aq = L('nj-acc-qa5', 14)  # after 7...Qa5
pinned = lambda line: B(line).is_pinned(chess.WHITE, chess.C3)
why('nj-acc-qa5', 'O-O', lambda y: pinned(aq) and not pinned(y))
why('nj-acc-qa5', 'h3', lambda y: att(y, 'h3', 'g4') and on(y, 'e3', 'B') and att(y + ' Ng4', 'g4', 'e3'))
opt('nj-acc-qa5', 'O-O', lambda b, y: both(not pinned(y) and att(y, 'c3', 'e4'), mat(B(y + ' Nxe4 Nxe4')) - mat(B(y)) == 2,
                                          (ev(y + ' Nxe4 Nxe4') > 3, f'{ev(y + " Nxe4 Nxe4"):+.2f}')))
opt('nj-acc-qa5', 'Qd2', lambda b, y: both((reply(y) == 'Nxe4', reply(y)), att(y, 'a5', 'c3') and on(y, 'd2', 'Q'), mat(B(y + ' Nxe4 Nxc6 Qxc3 Qxc3 Bxc3+ bxc3 dxc6')) == mat(B(y)) - 1, sound(y + ' Nxe4 Nxe4', -5) and (ev(y + ' Nxe4 Nxe4 Qxd2+') < -0.8, f'the recapture runs into ...Qxd2+: {ev(y + " Nxe4 Nxe4 Qxd2+"):+.2f}'), (holds(ev(y), True, '0.8'), f'{ev(y):+.2f}')))
opt('nj-acc-qa5', 'f3', lambda b, y: both(att(y + ' Qb4', 'b4', 'c4', 'b2'), (reply(y + ' Qb4 Bb3') == 'Nxe4', reply(y + ' Qb4 Bb3')),
                                         (ev(y + ' Qb4 Bb3 Nxe4') < ev(asked('nj-acc-qa5') + ' O-O') - 0.5, f'{ev(y + " Qb4 Bb3 Nxe4"):+.2f}')))
ah = L('nj-acc-qa5')  # after 9.h3
fact('nj-acc-qa5', 'Then Re1, and after ...Bd7 step back with Nb3, which hits his queen.',
     lambda: both(att(ah + ' Bd7 Re1 O-O Nb3', 'b3', 'a5') and on(ah + ' Bd7 Re1 O-O', 'a5', 'q'), sound(ah + ' Bd7 Re1 O-O Nb3', 0)))
fact('nj-acc-qa5', 'His queen has to move again, and your centre stays safe.',
     lambda: both((reply(ah + ' Bd7 Re1 O-O Nb3').startswith('Q'), reply(ah + ' Bd7 Re1 O-O Nb3')), sound(ah + ' Bd7 Re1 O-O Nb3', 0)))

ag = asked('nj-acc-g6')
opt('nj-acc-g6', 'Nxd4', lambda b, y: samepos(y + ' Bg7 Nc3 Nc6 Be3 Nf6 Bc4', L('nj-acc', 13)) and sound(y, 0.3))
num('nj-acc-g6', 'engine: about +0.5', ag + ' Nxd4')
opt('nj-acc-g6', 'Qxd4', lambda b, y: both(won_with(y), att(y + ' Nf6 Nc3 Nc6', 'c6', 'd4'), sound(y, 0)))
opt('nj-acc-g6', 'c3', lambda b, y: both(mat(B(y + ' dxc3 Nxc3')) == -1, abs(ev(y)) <= 0.35))
fact('nj-acc-g6', 'After 5...Nc6 6.Be3 Nf6 7.Bc4 this is the same position as in your main line, so the lines there are yours from here.',
     lambda: samepos(ag + ' Nxd4 Bg7 Nc3 Nc6 Be3 Nf6 Bc4', L('nj-acc', 13)))

# ---------- the Dragon

def fig(line, black, figure):
    return holds(ev(line), black, figure), f'{ev(line):+.2f}'

def bm(line, san):
    return reply(line) == san, f'best {reply(line)}'

def eq(line):
    return abs(ev(line)) <= 0.35, f'{ev(line):+.2f}'

def no_pawn(line, file, white):
    return not B(line).pieces(chess.PAWN, white) & chess.SquareSet(chess.BB_FILES['abcdefgh'.index(file)])

dr = L('nj-dragon')
why('nj-dragon', 'Be3', lambda y: on(y, 'e3', 'B') and sound(dr + ' Bd7 g4', 0.5))
why('nj-dragon', 'f3', lambda y: att(y, 'f3', 'e4', 'g4'))
why('nj-dragon', 'Qd2', lambda y: att(y, 'd2', 'e3') and legal(y + ' Nc6 O-O-O Bd7 Bh6'))
why('nj-dragon', 'O-O-O', lambda y: on(y, 'c1', 'K') and legal(y + ' Bd7 g4 Rc8 h4 Ne5 Bh6'))
opt('nj-dragon', 'O-O-O', lambda b, y: sound(y, 0.3) and legal(y + ' Bd7 g4 Rc8 h4 Ne5 Bh6'))
num('nj-dragon', 'engine: about +0.55', asked('nj-dragon') + ' O-O-O')
opt('nj-dragon', 'Nd5', lambda b, y: both(bm(y, 'Nxd5'), eq(y)))
opt('nj-dragon', 'Be2', lambda b, y: both(bm(y, 'd5'), eq(y)))
fact('nj-dragon', 'If 9...d5, take: 10.exd5 Nxd5 11.Nxc6 bxc6 12.Bd4 (engine: about +0.5).',
     lambda: both(sound(dr + ' d5 exd5 Nxd5 Nxc6 bxc6 Bd4', 0.2), fig(dr + ' d5 exd5 Nxd5 Nxc6 bxc6 Bd4', False, '0.5')))
fact('nj-dragon', 'Otherwise push g4 first and then h4 at his king, with Bh6 to trade his g7 bishop.', lambda: both(sound(dr + ' Bd7 g4 Rc8 h4', 0.5), legal(dr + ' Bd7 g4 Rc8 h4 Ne5 Bh6')))
tr = P['nj-dragon']['trap']['start']
fact('nj-dragon', 'If he jumps 6...Ng4 here, 7.Bb5+! wins: after ...Nc6 Nxc6 bxc6 Bxc6+ your bishop takes his rook on a8 next (engine: about +5).',
     lambda: both(att(tr + ' Ng4 Bb5+ Nc6 Nxc6 bxc6 Bxc6+', 'c6', 'a8', 'e8') and on(tr, 'a8', 'r'), fig(tr + ' Ng4 Bb5+', False, '5'),
                  bm(tr + ' Ng4', 'Bb5+'), sound(tr + ' Ng4 Bb5+ Bd7 Qxg4', 2)))

dd = L('nj-dragon-d5')  # after 13.Bc5
why('nj-dragon-d5', 'exd5', lambda y: on(y, 'd5', 'P') and on(y, 'c1', 'K'))
why('nj-dragon-d5', 'Nxc6', lambda y: both(bm(y, 'bxc6'), no_pawn(y + ' bxc6', 'b', False) and on(y + ' bxc6', 'a7', 'p')))
why('nj-dragon-d5', 'Bd4', lambda y: att(y, 'd4', 'g7') and on(y, 'g7', 'b'))
why('nj-dragon-d5', 'Bc5', lambda y: att(y, 'c5', 'f8') and on(y, 'f8', 'r'))
opt('nj-dragon-d5', 'Bc5', lambda b, y: att(y, 'c5', 'f8') and sound(y, 0.4))
num('nj-dragon-d5', 'engine: about +0.7', asked('nj-dragon-d5') + ' Bc5')
opt('nj-dragon-d5', 'Bf2', lambda b, y: eq(y))
opt('nj-dragon-d5', 'Bg1', lambda b, y: both(bm(y, 'Be6'), fig(y, True, '0.8')))
fact('nj-dragon-d5', 'If he leaves the rook there with 13...Be6, do not take it: 14.Bxf8 Qxf8 and his two bishops are worth much more (engine: Black about +1).',
     lambda: both(fig(dd + ' Be6 Bxf8 Qxf8', True, '1'), (ev(dd + ' Be6 Ne4') - ev(dd + ' Be6 Bxf8') > 0.8, f'Ne4 {ev(dd + " Be6 Ne4"):+.2f}'),
                  len(B(dd + ' Be6 Bxf8 Qxf8').pieces(chess.BISHOP, False)) == 2))
fact('nj-dragon-d5', 'Play 14.Ne4 and then h4.', lambda: both(bm(dd + ' Be6', 'Ne4'), sound(dd + ' Be6 Ne4 Re8 h4', 0)))
d12 = L('nj-dragon-d5', 23)  # after 12.Bd4
fact('nj-dragon-d5', 'If he trades with 12...Bxd4 instead, take back with the queen; Na4 comes next (engine: about +0.55).',
     lambda: both(sound(d12 + ' Bxd4 Qxd4', 0.2), fig(d12 + ' Bxd4 Qxd4', False, '0.55'), inpv(d12 + ' Bxd4 Qxd4', 'Na4')))

# ---------- the Najdorf start

tk = L('nj-trunk')  # after 6.Be3
why('nj-trunk', 'Be3', lambda y: att(y, 'e3', 'd4') and legal(y + ' e6 f3 b5 Qd2 Bb7 O-O-O Nbd7 g4'))
opt('nj-trunk', 'Nc3', lambda b, y: att(y, 'c3', 'e4', 'd5') and sound(y, 0))
opt('nj-trunk', 'Bd3', lambda b, y: both(att(y, 'd3', 'e4') and 'd4' not in moves_of(y, 'd1') and att(b + ' Nc3', 'c3', 'd5'), eq(y)))
opt('nj-trunk', 'Bc4', lambda b, y: both(not att(y, 'c3' if on(y, 'c3', 'N') else 'c4', 'e4'), bm(y, 'Nxe4'), eq(y),
                                         mat(B(y + ' ' + ' '.join(pv(y, 6)))) == mat(B(y)), f'line {pv(y, 8)}'))
fact('nj-trunk', 'The English Attack: f3, Qd2, castle long, then g4 and g5 to chase his f6 knight and storm his king.',
     lambda: sound(tk + ' e6 f3 b5 Qd2 Bb7 O-O-O Nbd7 g4', 0))
fact('nj-trunk', 'His main answers are 6...e5 (7.Nb3), 6...e6 (7.f3) and 6...Ng4 (7.Bg5); each has its own lines.',
     lambda: L('nj-e5', 13) == tk + ' e5 Nb3' and L('nj-e6', 13) == tk + ' e6 f3' and L('nj-ng4', 13) == tk + ' Ng4 Bg5')
fact('nj-trunk', 'Against 5...e6 play 6.Be3 a6 7.f3: that is the 6...e6 line.',
     lambda: samepos(L('nj-trunk', 9) + ' e6 Be3 a6 f3', L('nj-e6', 13)))

# ---------- 6...e5

e5 = L('nj-e5')  # after 10.O-O-O
why('nj-e5', 'Nb3', lambda y: att(' '.join(y.split()[:-1]), 'e5', 'd4') and att(y, 'b3', 'c5', 'd4') and legal(y + ' Be7 f4'))
why('nj-e5', 'f3', lambda y: att(y, 'f3', 'e4', 'g4'))
why('nj-e5', 'Qd2', lambda y: att(y, 'd2', 'e3') and legal(y + ' O-O O-O-O'))
why('nj-e5', 'O-O-O', lambda y: on(y, 'c1', 'K') and on(y, 'd1', 'R') and on(y, 'd2', 'Q') and on(y, 'd6', 'p') and legal(y + ' Nbd7 g4'))
opt('nj-e5', 'Nb3', lambda b, y: att(y, 'b3', 'd4') and sound(y, 0))
opt('nj-e5', 'f3', lambda b, y: both(bm(y, 'exd4'), fig(y, True, '4'), mat(B(y + ' exd4 Bxd4')) == mat(B(y)) - 2))
opt('nj-e5', 'Nf5', lambda b, y: both(bm(y, 'd5'), inpv(y, 'd4'), fig(y, True, '0.5')))
fact('nj-e5', 'The main line.', lambda: sound(e5, 0))
fact('nj-e5', 'Next: 10...Nbd7 11.g4 and the pawn storm (the next line).', lambda: L('nj-e5-g4', 21) == e5 + ' Nbd7 g4')
fact('nj-e5', 'Against an early ...h5, which stops g4, jump in with Nd5: there is a line for that.',
     lambda: L('nj-e5-h5', 19) == L('nj-e5', 15) + ' h5 Qd2 Nbd7 Nd5' and att(L('nj-e5-h5', 16), 'h5', 'g4'))
fact('nj-e5', 'The two storms race: yours at his king, his ...b5-b4 at yours.', lambda: sound(e5 + ' Nbd7 g4 b5 g5 b4', -0.35) and legal(e5 + ' Nbd7 g4 b5 g5 b4'))
fact('nj-e5', 'Push your pawns without delay.', lambda: bm(e5 + ' Nbd7', 'g4'))

sg = L('nj-e5-g4')  # after 14.exd5
why('nj-e5-g4', 'g4', lambda y: legal(y + ' b5 g5') and att(y + ' b5 g5', 'g5', 'f6') and on(y, 'f6', 'n'))
why('nj-e5-g4', 'g5', lambda y: on(y, 'd7', 'n') and legal(y + ' Nh5') and legal(y + ' Ne8'))
why('nj-e5-g4', 'Nd5', lambda y: both(bm(y, 'Bxd5'), att(y, 'd5', 'e7') and on(y, 'e7', 'b'),
                                       no_pawn(y, 'c', False) and on(y, 'e5', 'p'), sound(y + ' Re8 Nxe7+ Qxe7', 0)))
why('nj-e5-g4', 'exd5', lambda y: both('a5' in moves_of(y, 'b3'), on(y, 'e6', ''), att(y + ' Rc8 Na5', 'd5', 'c6') and 'c6' in moves_of(y + ' Rc8 Na5', 'a5')))
opt('nj-e5-g4', 'g4', lambda b, y: sound(y, 0) and legal(y + ' b5 g5'))
num('nj-e5-g4', 'engine: about +0.2', asked('nj-e5-g4') + ' g4')
opt('nj-e5-g4', 'Nd5', lambda b, y: both(inpv(y, 'Nxd5', 'exd5', 'Bf5', n=4), att(y + ' Nxd5 exd5 Bf5', 'f5', 'c2'), eq(y)))
opt('nj-e5-g4', 'Bd3', lambda b, y: both(inpv(y, 'b5', 'Nb6', n=8), fig(y, True, '0.5')))
fact('nj-e5-g4', 'His knight on h5 is out of play.', lambda: on(sg, 'h5', 'n') and sound(sg, 0))
fact('nj-e5-g4', 'He may play ...f6 to free it: take with gxf6 when it opens the g-file for your rooks, and bring the b3 knight to a5.',
     lambda: both(legal(sg + ' f6 gxf6'), no_pawn(sg + ' f6 gxf6 Nhxf6', 'g', True), sound(sg + ' f6 gxf6', -0.2), sound(sg + ' f6 gxf6 ' + reply(sg + ' f6 gxf6') + ' Na5', -0.35)))
g5 = L('nj-e5-g4', 23)  # after 12.g5
fact('nj-e5-g4', 'If he answers 12.g5 with 12...b4 instead, step back with 13.Ne2 and play f4 and f5 next.',
     lambda: both(bm(g5 + ' b4', 'Ne2'), sound(g5 + ' b4 Ne2', 0), inpv(g5 + ' b4 Ne2', 'f4', n=10)))

eh = L('nj-e5-h5')  # after 12.O-O-O
why('nj-e5-h5', 'Qd2', lambda y: sound(y, 0) and legal(y + ' Nbd7 O-O-O'))
why('nj-e5-h5', 'Nd5', lambda y: both(att(' '.join(y.split()[:16]), 'h5', 'g4'), bm(y, 'Bxd5')))
why('nj-e5-h5', 'exd5', lambda y: on(y, 'd5', 'P') and on(y, 'e6', '') and not B(y).pieces(chess.BISHOP, False) & chess.SquareSet(chess.BB_LIGHT_SQUARES))
why('nj-e5-h5', 'O-O-O', lambda y: both(on(y, 'c1', 'K') and 'd1' in guards(y + ' Nb6', 'd2') and on(y, 'd2', 'Q') and on(y, 'd5', 'P'), sound(y, 0),
                                        on(y, 'e3', 'B') and on(y, 'd2', 'Q')))
opt('nj-e5-h5', 'Nd5', lambda b, y: sound(y, 0) and legal(y + ' Bxd5 exd5'))
num('nj-e5-h5', 'engine: about +0.3', asked('nj-e5-h5') + ' Nd5')
opt('nj-e5-h5', 'g4', lambda b, y: both(bm(y, 'hxg4'), mat(B(y + ' hxg4 fxg4 Bxg4')) == mat(B(y)) - 1, no_pawn(y + ' hxg4', 'h', False) and on(y + ' hxg4', 'h2', 'P'), fig(y, True, '2')))
opt('nj-e5-h5', 'h3', lambda b, y: both(inpv(y, 'Be7', 'h4', n=10), eq(y)))
fact('nj-e5-h5', 'He may play ...Nb6 to win your d5 pawn.', lambda: legal(eh + ' Nb6 Kb1 Nbxd5'))
fact('nj-e5-h5', 'Answer 13.Kb1: if he takes it with ...Nbxd5, play Bg5 and then Bd3 or Bc4, and your pieces are faster than his (engine: about +0.3).',
     lambda: both(sound(eh + ' Nb6 Kb1', 0), sound(eh + ' Nb6 Kb1 Nbxd5 Bg5', 0), inpv(eh + ' Nb6 Kb1 Nbxd5 Bg5', 'Bd3', n=4), sound(eh + ' Nb6 Kb1 Nbxd5 Bg5 Be7 Bc4', -0.2), fig(eh + ' Nb6 Kb1', False, '0.3')))

# ---------- 6...e6

e6 = L('nj-e6')  # after 8.g4
why('nj-e6', 'f3', lambda y: att(y, 'f3', 'e4'))
why('nj-e6', 'g4', lambda y: on(y, 'f6', 'n') and legal(y + ' h6 Qd2 Bb7 g5'))
opt('nj-e6', 'f3', lambda b, y: att(y, 'f3', 'e4', 'g4') and sound(y, 0))
num('nj-e6', 'engine: about +0.4', asked('nj-e6') + ' f3')
opt('nj-e6', 'Nf5', lambda b, y: both(bm(y, 'exf5'), mat(B(y + ' exf5 exf5')) <= mat(B(y)) - 2, fig(y, True, '5.5')))
opt('nj-e6', 'Bd3', lambda b, y: both(inpv(y, 'b5', 'Bb7', n=8), eq(y)))
fact('nj-e6', 'He has three main answers: 8...h6 (stops g5 for a while), 8...Nfd7 (the knight leaves before g5 comes) and 8...b4 (his own storm).',
     lambda: L('nj-e6-h6', 16) == e6 + ' h6' and L('nj-e6-nfd7', 16) == e6 + ' Nfd7' and L('nj-e6-b4', 16) == e6 + ' b4' and att(e6 + ' h6', 'h6', 'g5'))
fact('nj-e6', 'Each has its own line.', lambda: all(i in P for i in ('nj-e6-h6', 'nj-e6-nfd7', 'nj-e6-b4')))
fact('nj-e6', 'Your plan stays the same: Qd2, castle long, then h4 and g5.', lambda: sound(e6 + ' Nfd7 Qd2 Nb6 O-O-O N8d7 h4', 0))

h6 = L('nj-e6-h6')  # after 12.Qxb4
why('nj-e6-h6', 'Qd2', lambda y: att(' '.join(y.split()[:16]), 'h6', 'g5') and legal(y + ' Nbd7 O-O-O Bb7 h4'))
why('nj-e6-h6', 'Na4', lambda y: att(' '.join(y.split()[:-1]), 'b4', 'c3') and on(y, 'a4', 'N') and att(y, 'd2', 'b4') and sound(y, -0.2))
why('nj-e6-h6', 'O-O-O', lambda y: on(y, 'c1', 'K') and on(y, 'b4', 'p') and not B(y).is_attacked_by(chess.BLACK, chess.B4))
why('nj-e6-h6', 'Qxb4', lambda y: both(mat(B(y)) == 1, legal(y + ' Bd7 Nc3'), eq(y)))
opt('nj-e6-h6', 'Na4', lambda b, y: att(y, 'd2', 'b4') and on(y, 'a4', 'N') and sound(y, -0.2))
opt('nj-e6-h6', 'O-O-O', lambda b, y: both(bm(y, 'bxc3'), mat(B(y + ' bxc3 Qxc3')) <= mat(B(y)) - 2, fig(y, True, '4')))
opt('nj-e6-h6', 'Nd5', lambda b, y: both(bm(y, 'exd5'), mat(B(y + ' exd5 exd5 Nxd5')) <= mat(B(y)) - 2, fig(y, True, '4')))
fact('nj-e6-h6', 'After 12.Qxb4 he may play ...Bd7 and ...Qc7.', lambda: both(inpv(h6, 'Bd7', n=4), sound(h6 + ' Bd7 Nc3 Qc7', -0.35)))
fact('nj-e6-h6', 'Bring the a4 knight back with Nc3, keep the extra pawn, and push h4 and g5 when you can.',
     lambda: both(sound(h6 + ' Bd7 Nc3', -0.35), mat(B(h6 + ' Bd7 Nc3')) == 1, legal(h6 + ' Bd7 Nc3 Qc7 h4 Be7 g5')))
q9 = L('nj-e6-h6', 17)  # after 9.Qd2
fact('nj-e6-h6', 'If he plays 9...Nbd7 instead of ...b4, castle long and then h4.',
     lambda: both((ev(q9 + ' Nbd7') - ev(q9 + ' Nbd7 O-O-O') <= 0.3, 'castling is as good as the best'), sound(q9 + ' Nbd7 O-O-O Bb7 h4', 0.3)))

nf = L('nj-e6-nfd7')  # after 11.a3
why('nj-e6-nfd7', 'Qd2', lambda y: on(y, 'f6', '') and legal(y + ' Nb6 O-O-O'))
why('nj-e6-nfd7', 'O-O-O', lambda y: on(y, 'd1', 'R') and on(y, 'g4', 'P') and legal(y + ' N8d7 h4'))
why('nj-e6-nfd7', 'a3', lambda y: both(att(y, 'a3', 'b4') and att(y, 'c3', 'e4', 'd5'), sound(y, 0.3), legal(y + ' Bb7 h4')))
opt('nj-e6-nfd7', 'a3', lambda b, y: att(y, 'a3', 'b4') and legal(y + ' b4 axb4') and sound(y + ' b4 axb4', 0))
num('nj-e6-nfd7', 'engine: about +0.7', asked('nj-e6-nfd7') + ' a3')
opt('nj-e6-nfd7', 'Bd3', lambda b, y: both(bm(y, 'Ne5'), att(y + ' Ne5', 'e5', 'd3'), fig(y, False, '0.3')))
opt('nj-e6-nfd7', 'Kb1', lambda b, y: both(bm(y, 'b4'), att(y + ' b4', 'b4', 'c3'), eq(y)))
fact('nj-e6-nfd7', 'His knights went back to d7 and b6, so his kingside has few defenders.', lambda: on(nf, 'd7', 'n') and on(nf, 'b6', 'n') and on(nf, 'f6', ''))
fact('nj-e6-nfd7', 'Push h4 and g5 (or f4 and f5), and put a rook on g1 if the g-file opens.', lambda: both(sound(nf + ' Bb7 h4', 0), legal(nf + ' Bb7 f4')))
fact('nj-e6-nfd7', 'Thanks to a3, you can take on b4 if he pushes there.', lambda: both(legal(nf + ' b4 axb4'), sound(nf + ' b4 axb4', 0)))

b4 = L('nj-e6-b4')  # after 10.Nf5
why('nj-e6-b4', 'Nce2', lambda y: on(y, 'e2', 'N') and 'g3' in moves_of(y, 'e2'))
why('nj-e6-b4', 'Nf5', lambda y: att(' '.join(y.split()[:-1]), 'e5', 'd4') and att(y, 'f5', 'd6', 'g7') and legal(y + ' Bxf5 gxf5') and no_pawn(y + ' Bxf5 gxf5', 'g', True))
opt('nj-e6-b4', 'Nf5', lambda b, y: both(eq(y), legal(y + ' Bxf5 gxf5') and no_pawn(y + ' Bxf5 gxf5', 'g', True), sound(y, -0.15)))
num('nj-e6-b4', 'engine: about equal', asked('nj-e6-b4') + ' Nf5')
opt('nj-e6-b4', 'Nb3', lambda b, y: both(eq(y), inpv(y, 'h6', 'd5', n=10)))
opt('nj-e6-b4', 'Qd2', lambda b, y: both(bm(y, 'exd4'), mat(B(y + ' exd4 Bxd4')) == mat(B(y)) - 2, fig(y, True, '1')))
fact('nj-e6-b4', 'If he chases the knight with ...g6, go back with Nfg3: from g3 it guards e4 and watches f5 and h5.',
     lambda: both((ev(b4 + ' g6') - ev(b4 + ' g6 Nfg3') <= 0.4, f'Nfg3 {ev(b4 + " g6 Nfg3"):+.2f}, best {reply(b4 + " g6")} {ev(b4 + " g6"):+.2f}'), att(b4 + ' g6 Nfg3', 'g3', 'e4', 'f5', 'h5')))
fact('nj-e6-b4', 'Then Qd2, castle long and h4 and g5.', lambda: sound(b4 + ' g6 Nfg3 ' + reply(b4 + ' g6 Nfg3') + ' Qd2', -0.35))
fact('nj-e6-b4', 'If he plays ...d5, do not take: push g5, and his f6 knight has to move (engine: about +0.5).',
     lambda: both(bm(b4 + ' d5', 'g5'), att(b4 + ' d5 g5', 'g5', 'f6'), (ev(b4 + ' d5 g5') - ev(b4 + ' d5 exd5') > 0.6, f'exd5 {ev(b4 + " d5 exd5"):+.2f}'), fig(b4 + ' d5 g5', False, '0.5')))

# ---------- 6...Ng4, and the other sixth moves

def near(pre, san, slack=0.35):
    """san is no worse than the engine's best by more than slack (from White's side)."""
    d = ev(pre) - ev(f'{pre} {san}')
    return d <= slack, f'{san} {ev(pre + " " + san):+.2f}, best {reply(pre)} {ev(pre):+.2f}'

def diff(a, b):
    return mat(B(a)) - mat(B(b))

ng = L('nj-ng4')  # after 10.h3
why('nj-ng4', 'Bg5', lambda y: both(att(' '.join(y.split()[:-1]), 'g4', 'e3'), att(y, 'g5', 'e7'), not B(y).is_attacked_by(chess.BLACK, chess.G5) or bool(guards(y, 'g5'))))
why('nj-ng4', 'Bh4', lambda y: both(bm(' '.join(y.split()[:-1]), 'Bh4'), (reply(y) == 'g5', reply(y)), on(y, 'h6', 'p'), sound(y, 0)))
why('nj-ng4', 'Bg3', lambda y: both(on(y, 'g5', 'p') and on(y, 'h6', 'p'), sound(y, 0)))
why('nj-ng4', 'h3', lambda y: both(att(y, 'h3', 'g4'), legal(y + ' Ne5 f3'), legal(y + ' Nf6 Qf3'), (reply(y) in ('Ne5', 'Nf6'), reply(y))))
opt('nj-ng4', 'Bg5', lambda b, y: both(sound(y, 0), legal(y + ' h6 Bh4 g5')))
num('nj-ng4', 'engine: about +0.3', asked('nj-ng4') + ' Bg5')
opt('nj-ng4', 'Qd2', lambda b, y: both(bm(y, 'Nxe3'), eq(y), len(B(y + ' Nxe3 Qxe3').pieces(chess.BISHOP, False)) == 2))
opt('nj-ng4', 'Qf3', lambda b, y: both(bm(y, 'Nxe3'), eq(y)))
fact('nj-ng4', 'He chased your bishop with ...h6 and ...g5, so his kingside is full of holes.', lambda: on(ng, 'g5', 'p') and on(ng, 'h6', 'p') and sound(ng, 0))
fact('nj-ng4', 'Against 10...Ne5 play 11.f3 and 12.Bf2 (the next line); against 10...Nf6 play 11.Qf3.',
     lambda: L('nj-ng4-ne5', 23) == ng + ' Ne5 f3 Nbc6 Bf2' and L('nj-ng4-nf6', 21) == ng + ' Nf6 Qf3')
fact('nj-ng4', 'Then castle long, and h4 against his g5 pawn.', lambda: sound(ng + ' Nf6 Qf3 Qc7 O-O-O Nc6 Be2', 0) and legal(ng + ' Nf6 Qf3 Qc7 O-O-O Nc6 Be2 Be6 h4'))

n5 = L('nj-ng4-ne5')  # after 12.Bf2
n5pre = L('nj-ng4-ne5', 22)  # after 11...Nbc6
why('nj-ng4-ne5', 'f3', lambda y: att(y, 'f3', 'e4', 'g4'))
why('nj-ng4-ne5', 'Bf2', lambda y: both(att(y, 'f2', 'd4'), legal(y + ' Be6 Qd2'), sound(y + ' Be6 Qd2', -0.35)))
opt('nj-ng4-ne5', 'Bf2', lambda b, y: both(eq(y), legal(y + ' Nxd4 Bxd4'), sound(y + ' Nxd4 Bxd4', -0.35)))
opt('nj-ng4-ne5', 'Qd2', lambda b, y: both(bm(y, 'Nxd4'), att(y + ' Nxd4 Qxd4 Nxf3+', 'f3', 'e1', 'd4') and on(y + ' Nxd4 Qxd4', 'd4', 'Q'), fig(y, True, '6')))
opt('nj-ng4-ne5', 'Nxc6', lambda b, y: both(bm(y, 'bxc6'), att(y + ' bxc6', 'c6', 'd5'), no_pawn(y + ' bxc6', 'b', False) and on(y, 'a8', 'r'), on(y, 'e5', 'n'), fig(y, True, '0.6')))
fact('nj-ng4-ne5', 'Next: Qd2 and castle long, then h4 to open the h-file against his loose g5 pawn.',
     lambda: both(sound(n5 + ' Be6 Qd2', -0.35), legal(n5 + ' Be6 Qd2 Qa5 O-O-O O-O-O h4'), on(n5, 'g5', 'p')))
fact('nj-ng4-ne5', 'If he trades on d4 with ...Nxd4, take back with the bishop: Bxd4.', lambda: near(n5 + ' Nxd4', 'Bxd4', 0.2))
fact('nj-ng4-ne5', 'Never 12.Qd2? here.', lambda: (ev(n5pre) - ev(n5pre + ' Qd2') > 3, f'{ev(n5pre + " Qd2"):+.2f}'))
fact('nj-ng4-ne5', '12...Nxd4! and if you take back with the queen, ...Nxf3+ forks your king and queen (engine: Black about +6).',
     lambda: both(bm(n5pre + ' Qd2', 'Nxd4'), att(n5pre + ' Qd2 Nxd4 Qxd4 Nxf3+', 'f3', 'e1', 'd4'), fig(n5pre + ' Qd2', True, '6')))
fact('nj-ng4-ne5', 'Bf2 first, so the bishop takes back on d4.', lambda: legal(n5 + ' Nxd4 Bxd4'))

nn = L('nj-ng4-nf6')  # after 12.O-O-O
why('nj-ng4-nf6', 'Qf3', lambda y: att(y, 'f3', 'e4') and att(y, 'h3', 'g4') and legal(y + ' Nc6 O-O-O'))
why('nj-ng4-nf6', 'O-O-O', lambda y: both(on(y, 'c1', 'K') and on(y, 'd1', 'R') and on(y, 'g5', 'p') and on(y, 'h6', 'p'), sound(y, 0)))
opt('nj-ng4-nf6', 'Qf3', lambda b, y: both(att(y, 'f3', 'e4'), sound(y, 0)))
num('nj-ng4-nf6', 'engine: about +0.3', asked('nj-ng4-nf6') + ' Qf3')
opt('nj-ng4-nf6', 'Bh2', lambda b, y: both(on(b, 'g3', 'B') and not B(b + ' Nf5 Nh5').is_attacked_by(chess.BLACK, chess.B1), eq(y)))
opt('nj-ng4-nf6', 'Nf5', lambda b, y: both(bm(y, 'Bxf5'), on(y + ' Bxf5 exf5', 'e4', '') and on(y + ' Bxf5 exf5', 'f5', 'P'), fig(y, True, '0.3')))
fact('nj-ng4-nf6', 'Castle long, then Be2 and h4 against his g5 pawn.', lambda: both(sound(nn + ' Nc6 Be2', 0), legal(nn + ' Nc6 Be2 Be6 h4'), on(nn, 'g5', 'p')))
fact('nj-ng4-nf6', 'If he plays ...Nc6, you can trade on c6 or go back to b3.', lambda: both(near(nn + ' Nc6', 'Nxc6', 0.45), near(nn + ' Nc6', 'Nb3', 0.45)))
fact('nj-ng4-nf6', 'His king has no safe place.', lambda: on(nn, 'e8', 'k') and on(nn, 'g5', 'p') and on(nn, 'h6', 'p') and sound(nn, 0.1))

b5 = L('nj-b5')  # after 10.Rxa4
why('nj-b5', 'Nd5', lambda y: both(att(y + ' h6 Nb6', 'b6', 'a8', 'c8') and on(y, 'a8', 'r') and on(y, 'c8', 'b'), not B(y).pieces(chess.PAWN, False) & chess.SquareSet([chess.A7, chess.C7]), sound(y, 0.6)))
why('nj-b5', 'Nxf6+', lambda y: both(on(' '.join(y.split()[:-1]), 'f6', 'n') and len([s for s in (chess.B8, chess.C8, chess.F8, chess.G8) if B(' '.join(y.split()[:-1])).piece_at(s) is None]) == 1,
                                     B(y).is_check(), legal(y + ' Qxf6'), legal(y + ' gxf6')))
why('nj-b5', 'a4', lambda y: att(y, 'a4', 'b5') and on(y, 'b5', 'p'))
why('nj-b5', 'Rxa4', lambda y: on(y, 'a4', 'R') and on(y, 'a6', 'p') and no_pawn(y, 'b', False))
opt('nj-b5', 'Nd5', lambda b, y: both(att(y + ' h6 Nb6', 'b6', 'a8', 'c8'), sound(y, 0.6)))
num('nj-b5', 'engine: about +1', asked('nj-b5') + ' Nd5')
opt('nj-b5', 'Qd2', lambda b, y: both(inpv(y, 'Bb7', 'Nbd7', n=8), fig(y, False, '0.2')))
opt('nj-b5', 'Bd3', lambda b, y: both(inpv(y, 'e6', 'Bb7', n=8), eq(y)))
fact('nj-b5', 'Next push b4, develop your f1 bishop and castle.', lambda: both(sound(b5 + ' Qd8 b4', 0.9), legal(b5 + ' Qd8 b4 Be7 Be2 O-O O-O')))
fact('nj-b5', 'If ...Bd7 hits your rook first, step back to a2.', lambda: both(att(b5 + ' Bd7', 'd7', 'a4'), near(b5 + ' Bd7', 'Ra2', 0.1), sound(b5 + ' Bd7 Ra2 Qd8 b4', 0.9)))
fact('nj-b5', 'His a-pawn is weak and his queen came out too early (engine: about +1).', lambda: both(on(b5, 'a6', 'p') and on(b5, 'f6', 'q'), fig(b5, False, '1')))
tb = P['nj-b5']['trap']['start']
def queen_trapped(line):
    b = B(line); q = b.pieces(chess.QUEEN, False).pop(); out = []
    for m in [m for m in b.legal_moves if m.from_square == q]:
        c = b.copy(); c.push(m)
        takers = [c.piece_at(s) for s in c.attackers(chess.WHITE, m.to_square)]
        if not any(t.piece_type == chess.KNIGHT for t in takers): out.append(b.san(m))
    return not out, f'the queen is free on {out}' if out else 'every queen square is covered by a knight'
fact('nj-b5', 'After 7.Nd5, ...Nbd7? loses the queen: 8.Nc6! attacks it, and every square it can go to is covered by your knights (engine: about +7).',
     lambda: both(att(tb + ' Nbd7 Nc6', 'c6', 'd8') and on(tb + ' Nbd7 Nc6', 'd8', 'q'), queen_trapped(tb + ' Nbd7 Nc6'), fig(tb + ' Nbd7 Nc6', False, '7')))

nb = L('nj-nbd7')  # after 9.Qd2
why('nj-nbd7', 'g4', lambda y: both(on(y, 'd7', 'n') and not moves_of(y, 'c8'), att(y, 'g4', 'f5') and legal(y + ' h6 g5')))
why('nj-nbd7', 'f3', lambda y: att(y, 'f3', 'e4', 'g4'))
why('nj-nbd7', 'Qd2', lambda y: both(sound(y, 0), legal(y + ' Bb7 O-O-O e6 h4 Be7 g5')))
opt('nj-nbd7', 'g4', lambda b, y: both(sound(y, 0.2), legal(y + ' h6 g5')))
num('nj-nbd7', 'engine: about +0.5', asked('nj-nbd7') + ' g4')
opt('nj-nbd7', 'a3', lambda b, y: both(inpv(y, 'Nc5', 'e5', n=8), fig(y, False, '0.3')))
opt('nj-nbd7', 'f4', lambda b, y: both(inpv(y, 'g6', 'Bg7', n=8), fig(y, False, '0.5')))
fact('nj-nbd7', 'Castle long, then h4 and g5.', lambda: sound(nb + ' Bb7 O-O-O e6 h4', 0))
fact('nj-nbd7', 'If he plays ...e6 and ...Bb7, it is the 6...e6 set-up: the same plan.', lambda: legal(nb + ' Bb7 O-O-O e6 h4') and on(nb + ' Bb7 O-O-O e6', 'e6', 'p'))
fact('nj-nbd7', 'If he plays ...e5, your d4 knight goes to b3 or f5.', lambda: both(sound(nb + ' e5 Nb3', -0.2), sound(nb + ' e5 Nf5', -0.2)))

qb = L('nj-qb6')  # after 8.f3
why('nj-qb6', 'Nb3', lambda y: att(y, 'e3', 'b6') and on(y, 'b6', 'q') and on(y, 'd4', ''))
why('nj-qb6', 'f3', lambda y: att(y, 'f3', 'e4') and legal(y + ' e6 Qd2 b5 O-O-O'))
opt('nj-qb6', 'Nb3', lambda b, y: att(y, 'e3', 'b6') and sound(y, 0.4))
num('nj-qb6', 'engine: about +0.75', asked('nj-qb6') + ' Nb3')
opt('nj-qb6', 'Nde2', lambda b, y: both('d3' not in moves_of(y, 'f1') and 'e2' not in moves_of(y, 'd1'), on(y, 'b6', 'q'), fig(y, False, '0.3')))
opt('nj-qb6', 'Qc1', lambda b, y: both(att(y, 'c1', 'b2') or 'c1' in guards(y, 'b2'), on(asked('nj-qb6') + ' Nb3', 'b3', 'N'), fig(y, False, '0.4')))
fact('nj-qb6', 'Qd2, castle long and g4, as in the main lines.', lambda: sound(qb + ' e6 Qd2 b5 O-O-O Nbd7 g4', 0))
fact('nj-qb6', 'His queen has already moved twice, so you are ahead in development.', lambda: on(qb, 'c7', 'q') and sound(qb, 0.3))
tq = P['nj-qb6']['trap']['start']
fact('nj-qb6', 'After 7.Nb3, ...e6?? loses the queen for a bishop: your e3 bishop sees b6 through d4 and c5.',
     lambda: both(att(tq + ' e6', 'e3', 'b6') and on(tq + ' e6', 'b6', 'q') and on(tq + ' e6', 'd4', '') and on(tq + ' e6', 'c5', ''), diff(tq + ' e6 Bxb6 ' + reply(tq + ' e6 Bxb6'), tq) >= 5))
fact('nj-qb6', 'Bxb6.', lambda: bm(tq + ' e6', 'Bxb6'))

# ---------- 2...e6

tm = L('nj-2e6')  # after 7.Qd2
why('nj-2e6', 'd4', lambda y: bm(y, 'cxd4') and legal(y + ' cxd4 Nxd4'))
why('nj-2e6', 'Nxd4', lambda y: on(y, 'd4', 'N') and sound(y, 0))
why('nj-2e6', 'Nc3', lambda y: att(y, 'c3', 'e4', 'd5', 'b5'))
why('nj-2e6', 'Be3', lambda y: on(y, 'e3', 'B') and sound(y + ' a6 Qd2 Nf6 O-O-O', 0))
why('nj-2e6', 'Qd2', lambda y: both(sound(y + ' Nf6 O-O-O', 0), legal(y + ' Nf6 O-O-O Bb4 f3 Ne5 g4')))
opt('nj-2e6', 'd4', lambda b, y: legal(y + ' cxd4 Nxd4') and sound(y, 0.2))
num('nj-2e6', 'engine: about +0.4', asked('nj-2e6') + ' d4')
opt('nj-2e6', 'h3', lambda b, y: both((reply(y) == 'Nc6', reply(y)), eq(y)))
opt('nj-2e6', 'g3', lambda b, y: both(sound(y), eq(y)))
fact('nj-2e6', 'Castle long next, then f3 and g4.', lambda: both(sound(tm + ' Nf6 O-O-O', 0), sound(tm + ' Nf6 O-O-O Bb4 f3', -0.1), legal(tm + ' Nf6 O-O-O Bb4 f3 Ne5 g4')))
fact('nj-2e6', 'The other fourth moves, 4...Nf6 and 4...a6, have lines of their own.',
     lambda: L('nj-kan', 8).endswith('Nxd4 a6') and all(L(i, 8).endswith('Nxd4 Nf6') for i in ('nj-bb4', 'nj-4kn', 'nj-schev')))
fact('nj-2e6', 'Against 4...Bc5 step back with 5.Nb3.', lambda: near(L('nj-2e6', 7) + ' Bc5', 'Nb3', 0.25))

kn = L('nj-kan')  # after 8.f4
why('nj-kan', 'Nc3', lambda y: att(y, 'c3', 'e4', 'd5'))
why('nj-kan', 'Bd3', lambda y: both(att(y, 'd3', 'e4'), 'h7' in {chess.square_name(s) for s in B(y + ' Nf6 Qe2 d6 e5 dxe5').attacks(chess.D3)}))
why('nj-kan', 'Qe2', lambda y: 'e2' in guards(y, 'e3') and att(y, 'e2', 'd3'))
why('nj-kan', 'f4', lambda y: att(y, 'f4', 'e5') and on(y, 'e4', 'P'))
opt('nj-kan', 'Bd3', lambda b, y: att(y, 'd3', 'e4') and sound(y, 0.2))
num('nj-kan', 'engine: about +0.5', asked('nj-kan') + ' Bd3')
opt('nj-kan', 'Be3', lambda b, y: both(inpv(y, 'Nf6', n=4), (any(m in pv(y, 8) for m in ('b5', 'Bb4')), f'{pv(y, 8)}'), eq(y)))
opt('nj-kan', 'Bc4', lambda b, y: both(bm(y, 'Qxc4'), no_pawn(y, 'c', False), fig(y, True, '6')))
fact('nj-kan', 'Then castle and finish with Be3 or Bd2.', lambda: both(sound(kn + ' Nc6 Nxc6 bxc6 O-O', 0), legal(kn + ' Nc6 Nxc6 bxc6 O-O Be7 Be3'), legal(kn + ' Nc6 Nxc6 bxc6 O-O Be7 Bd2')))
fact('nj-kan', 'If he answers 8.f4 with ...e5, step back with Nf3.', lambda: bm(kn + ' e5', 'Nf3'))
fact('nj-kan', 'The order 2...a6 3.d4 cxd4 4.Nxd4 e6 5.Nc3 Qc7 comes to the same position.', lambda: samepos('e4 c5 Nf3 a6 d4 cxd4 Nxd4 e6 Nc3 Qc7', L('nj-kan', 10)))

bb = L('nj-bb4')  # after 8.Bd3
why('nj-bb4', 'Nc3', lambda y: att(y, 'c3', 'e4'))
why('nj-bb4', 'e5', lambda y: both(B(y).is_pinned(chess.WHITE, chess.C3), att(y, 'e5', 'f6') and on(y, 'f6', 'n')))
why('nj-bb4', 'Qg4', lambda y: both(att(y, 'g4', 'g7'), (reply(y) in ('Kf8', 'O-O', 'g6'), reply(y))))
why('nj-bb4', 'Bd3', lambda y: att(y, 'd3', 'h7') or 'h7' in {chess.square_name(s) for s in B(y).attacks(chess.D3)} or both(on(y, 'f8', 'k'), on(y, 'd3', 'B')))
opt('nj-bb4', 'e5', lambda b, y: both(att(y, 'e5', 'f6'), sound(y, 0.5)))
num('nj-bb4', 'engine: about +0.8', asked('nj-bb4') + ' e5')
opt('nj-bb4', 'Bd3', lambda b, y: both(att(y, 'd3', 'e4'), sound(y + ' d6 O-O O-O', -0.35), eq(y)))
opt('nj-bb4', 'f3', lambda b, y: both((reply(y) == 'O-O', reply(y)), B(y).is_pinned(chess.WHITE, chess.C3), eq(y)))
fact('nj-bb4', 'His king has to stay in the middle.', lambda: on(bb, 'f8', 'k') and not B(bb + ' Nc6').has_castling_rights(chess.BLACK))
fact('nj-bb4', 'Next castle short.', lambda: bm(bb + ' d6', 'O-O'))
fact('nj-bb4', 'If he takes on c3, take back with the b-pawn, then Nb5 and c4 go after his d5 knight.',
     lambda: (lambda t: both(bm(bb + ' d6 O-O Bxc3', 'bxc3'), near(t, 'Nb5', 0.3), att(t + ' Nb5 Nc6 c4', 'c4', 'd5'), sound(t + ' Nb5 Nc6 c4', 0.6)))(bb + ' d6 O-O Bxc3 bxc3 dxe5'))
fact('nj-bb4', 'If 8...Nc6, trade first: 9.Nxc6 (engine: about +1.7).', lambda: both(bm(bb + ' Nc6', 'Nxc6'), fig(bb + ' Nc6 Nxc6', False, '1.7')))
t4 = P['nj-bb4']['trap']['start']
def threatens_mate(line, san):
    b = B(line); b.push(chess.Move.null()); b.push_san(san); return b.is_checkmate(), f'{san} would be mate'
fact('nj-bb4', 'If he castles with 7...O-O, 8.Bh6! threatens mate on g7.', lambda: both(bm(t4 + ' O-O', 'Bh6'), threatens_mate(t4 + ' O-O Bh6', 'Qxg7#')))
fact('nj-bb4', 'After 8...g6 your bishop attacks his rook on f8, and 9.Nb5 brings more pieces in (engine: about +1.9).',
     lambda: both(att(t4 + ' O-O Bh6 g6', 'h6', 'f8') and on(t4 + ' O-O Bh6 g6', 'f8', 'r'), near(t4 + ' O-O Bh6 g6', 'Nb5', 0.3), fig(t4 + ' O-O Bh6 g6 Nb5', False, '1.9')))

fk = L('nj-4kn')  # after 9.f4
why('nj-4kn', 'Nc3', lambda y: att(y, 'c3', 'e4'))
why('nj-4kn', 'Nxc6', lambda y: both(bm(y, 'bxc6'), legal(y + ' bxc6 e5') and att(y + ' bxc6 e5', 'e5', 'f6')))
why('nj-4kn', 'e5', lambda y: att(y, 'e5', 'f6') and on(y, 'f6', 'n'))
why('nj-4kn', 'Ne4', lambda y: both(att(y, 'e4', 'd6'), not any(p in (chess.C7, chess.E7) for p in B(y).pieces(chess.PAWN, False)), att(' '.join(y.split()[:-1]), 'd5', 'c3')))
why('nj-4kn', 'f4', lambda y: att(y, 'f4', 'e5') and on(y, 'e5', 'P'))
opt('nj-4kn', 'Nxc6', lambda b, y: both(legal(y + ' bxc6 e5'), sound(y, 0.2)))
num('nj-4kn', 'engine: about +0.4', asked('nj-4kn') + ' Nxc6')
opt('nj-4kn', 'Ndb5', lambda b, y: both(att(y, 'b5', 'd6'), fig(y, False, '0.3')))
opt('nj-4kn', 'Be3', lambda b, y: both(bm(y, 'Bb4'), B(y + ' Bb4').is_pinned(chess.WHITE, chess.C3), eq(y)))
fact('nj-4kn', 'Next c4 to push his d5 knight back, then Be3 and get your king out of the centre.',
     lambda: both(legal(fk + ' Ba6 c4'), att(fk + ' Ba6 c4', 'c4', 'd5'), sound(fk + ' Ba6 c4 ' + reply(fk + ' Ba6 c4'), 0)))
fact('nj-4kn', 'Your e5 pawn takes d6 and f6 away from his pieces.', lambda: att(fk, 'e5', 'd6', 'f6'))

sc = L('nj-schev')  # after 7.f3
why('nj-schev', 'Nc3', lambda y: att(y, 'c3', 'e4'))
why('nj-schev', 'f3', lambda y: att(y, 'f3', 'e4', 'g4'))
opt('nj-schev', 'Be3', lambda b, y: sound(y, 0.2))
num('nj-schev', 'engine: about +0.4', asked('nj-schev') + ' Be3')
opt('nj-schev', 'g4', lambda b, y: both(sound(y, 0.4), fig(y, False, '0.7')))
opt('nj-schev', 'Bb5+', lambda b, y: both((reply(y) == 'Nbd7', reply(y)), inpv(y, 'a6', 'Bc4', n=4), (reply(y + ' Bd7') in ('Be2', 'Bxd7+', 'a4', 'Bc4'), reply(y + ' Bd7')), eq(y)))
fact('nj-schev', 'After 6...a6 7.f3 this is the same position as your Najdorf 6...e6 line: 7...b5 8.g4, and the lines there are yours from here.',
     lambda: samepos(sc, L('nj-e6', 13)))
# nj-schev's Be3 why is the shared "English Attack set-up again" sentence (checked above)


# ---------- short lines: Sveshnikov, Kalashnikov, 6.Nd6+, Classical, 2...d5, 2...Nf6, 2...e5, 3...Nf6, 4...e5

def no_guard(line, sq, white=False):
    """no pawn of that side attacks sq now or can come to attack it by going forward."""
    f, r = chess.square_file(chess.parse_square(sq)), chess.square_rank(chess.parse_square(sq))
    bad = [p for p in B(line).pieces(chess.PAWN, white) if abs(chess.square_file(p) - f) == 1 and (chess.square_rank(p) < r if white else chess.square_rank(p) > r)]
    return not bad, f'pawns that can guard {sq}: {[chess.square_name(p) for p in bad]}'

def prev(line):
    return ' '.join(line.split()[:-1])

def black_home(line, *sqs):
    b0, b = chess.Board(), B(line)
    return all(b.piece_at(chess.parse_square(s)) == b0.piece_at(chess.parse_square(s)) for s in sqs)

sv = L('nj-svesh')  # after 10.Qa4
why('nj-svesh', 'Ndb5', lambda y: both(att(y, 'b5', 'd6'), no_guard(y, 'd6')))
why('nj-svesh', 'Nd5', lambda y: both(on(y, 'd5', 'N'), bm(y, 'Nxd5')))
why('nj-svesh', 'exd5', lambda y: sum(chess.square_file(s) < 3 for s in B(y).pieces(chess.PAWN, True)) == 3 and sum(chess.square_file(s) < 3 for s in B(y).pieces(chess.PAWN, False)) == 2)
why('nj-svesh', 'c4', lambda y: att(y, 'c4', 'd5'))
why('nj-svesh', 'Qa4', lambda y: both(att(y, 'a4', 'b5'), att(y + ' Bd7 Qb4', 'b4', 'd6')))
opt('nj-svesh', 'Ndb5', lambda b, y: both(att(y, 'b5', 'd6'), no_guard(y, 'd6'), sound(y, 0)))
opt('nj-svesh', 'Nf3', lambda b, y: both(bm(y, 'Bb4'), eq(y)))
opt('nj-svesh', 'Nf5', lambda b, y: both(bm(y, 'd5'), eq(y)))
fact('nj-svesh', 'After 10...Bd7 play Qb4, and then h4 to chase his g6 knight.',
     lambda: both(near(sv + ' Bd7', 'Qb4', 0.15), near(sv + ' Bd7 Qb4 Bf5', 'h4', 0.15), near(sv + ' Bd7 Qb4 Qb8', 'h4', 0.15), sound(sv + ' Bd7 Qb4 Bf5 h4', 0)))
fact('nj-svesh', 'Your extra pawns on the queenside are your long-term weapon.',
     lambda: sum(chess.square_file(s) < 3 for s in B(sv).pieces(chess.PAWN, True)) > sum(chess.square_file(s) < 3 for s in B(sv).pieces(chess.PAWN, False)))
fact('nj-svesh', 'If he plays 8...Nb8 instead of ...Ne7, answer 9.a4.', lambda: bm(L('nj-svesh', 15) + ' Nb8', 'a4'))

kl = L('nj-kalash')  # after 8.Nd5
why('nj-kalash', 'Nb5', lambda y: both(att(y, 'b5', 'd6'), no_guard(y, 'd6')))
why('nj-kalash', 'N1c3', lambda y: att(y, 'c3', 'd5'))
why('nj-kalash', 'Na3', lambda y: both(att(prev(y), 'a6', 'b5') and on(prev(y), 'b5', 'N'), legal(y + ' b5 Nd5 Be7 c4 b4 Nc2')))
why('nj-kalash', 'Nd5', lambda y: both(on(y, 'd5', 'N'), no_pawn(y, 'c', False), no_guard(y, 'd5'), sound(y, 0)))
opt('nj-kalash', 'Nb5', lambda b, y: both(att(y, 'b5', 'd6'), sound(y, 0.2)))
opt('nj-kalash', 'Nxc6', lambda b, y: both(bm(y, 'bxc6'), on(y + ' bxc6', 'c6', 'p') and on(y + ' bxc6', 'd7', 'p') and on(y + ' bxc6', 'e5', 'p'), won_with(f'{b} Nxc6'), eq(y)))
opt('nj-kalash', 'Nb3', lambda b, y: both(won_with(f'{b} Nb3'), not att(y, 'b3', 'd6'), eq(y)))
fact('nj-kalash', 'Next c4 to hit his queenside pawns; if ...b4 comes, your a3 knight goes to c2.',
     lambda: both(bm(kl + ' Be7', 'c4'), att(kl + ' Be7 c4', 'c4', 'b5'), bm(kl + ' Be7 c4 b4', 'Nc2')))
fact('nj-kalash', 'Then Be2 and castle.', lambda: sound(kl + ' Be7 c4 b4 Nc2 Rb8 Be2 Nf6 O-O', 0))
fact('nj-kalash', 'The knight on d5 is your best piece.', lambda: both(no_guard(kl, 'd5'), inpv(kl, 'c4', n=4), sound(kl, 0)))

nd = L('nj-nd6')  # after 8.Qd1
why('nj-nd6', 'Nd6+', lambda y: both(B(y).is_check(), bm(y, 'Bxd6'), (ev(y + ' Ke7') > 3, f'Ke7 {ev(y + " Ke7"):+.2f}'), len(B(y + ' Bxd6 Qxd6').pieces(chess.BISHOP, True)) == 2 and len(B(y + ' Bxd6 Qxd6').pieces(chess.BISHOP, False)) == 1))
why('nj-nd6', 'Qxd6', lambda y: att(y, 'd6', 'f8') and on(y, 'd6', 'Q'))
why('nj-nd6', 'Qd1', lambda y: both(att(prev(y), 'f6', 'd6'), on(y, 'd1', 'Q'), len(B(y).pieces(chess.BISHOP, True)) == 2, no_guard(y, 'd6')))
opt('nj-nd6', 'Nd6+', lambda b, y: both(bm(y, 'Bxd6'), (ev(y + ' Ke7') > 3, f'Ke7 {ev(y + " Ke7"):+.2f}')))
opt('nj-nd6', 'N5c3', lambda b, y: both(bm(y, 'Bc5'), eq(y)))
opt('nj-nd6', 'N5a3', lambda b, y: both(inpv(y, 'Nf6', 'b5', n=4), att(y + ' Nf6 Nc3 b5 Be3 b4', 'b4', 'a3', 'c3'), bm(y + ' Nf6 Nc3 b5', 'Nab1')))
fact('nj-nd6', 'You have both bishops and he gave up his dark one.',
     lambda: len(B(nd).pieces(chess.BISHOP, True)) == 2 and all((chess.square_file(s) + chess.square_rank(s)) % 2 == 1 for s in B(nd).pieces(chess.BISHOP, False)))
fact('nj-nd6', 'Play Nc3, then Be3 and castle long, and put pressure on d6.',
     lambda: both(near(nd + ' Qg6', 'Nc3'), sound(nd + ' Qg6 Nc3 Nge7 Be3 d6 Qd2 Be6 O-O-O', 0.3), att(nd + ' Qg6 Nc3 Nge7 Be3 d6 Qd2 Be6 O-O-O', 'd2', 'd6')))

cl = L('nj-classical')  # after 8.O-O-O
def queen_behind(line, knight, bishop, queen):
    b = B(line); b.remove_piece_at(chess.parse_square(knight))
    return chess.parse_square(queen) in b.attacks(chess.parse_square(bishop))
why('nj-classical', 'Bg5', lambda y: both(att(y, 'g5', 'f6') and on(y, 'f6', 'n'), queen_behind(y + ' e6', 'f6', 'g5', 'd8') and on(y + ' e6', 'd8', 'q'), (ev(y) > ev(prev(y) + ' Be3'), f'Be3 {ev(prev(y) + " Be3"):+.2f}')))
why('nj-classical', 'Qd2', lambda y: both('d2' in guards(y, 'g5'), legal(y + ' a6 O-O-O')))
why('nj-classical', 'O-O-O', lambda y: on(y, 'c1', 'K') and on(y, 'd1', 'R') and on(y, 'd2', 'Q'))
opt('nj-classical', 'Bg5', lambda b, y: both(att(y, 'g5', 'f6'), sound(y, 0)))
opt('nj-classical', 'Be3', lambda b, y: both(bm(y, 'Ng4'), inpv(y, 'Ng4', 'Bd2', n=4), eq(y)))
opt('nj-classical', 'Bc4', lambda b, y: sound(y, 0))
fact('nj-classical', 'Next f4 and Nf3, then Bxf6 when it makes him take with the g-pawn.',
     lambda: both(near(cl + ' Be7', 'f4'), near(cl + ' Be7 f4 Bd7', 'Nf3'), inpv(cl + ' Be7 f4 Bd7 Nf3 b5', 'Bxf6', 'gxf6', n=3)))
fact('nj-classical', 'If he trades at once with 4...Nxd4 instead, take back with your queen (engine: about +1).',
     lambda: both(bm(L('nj-classical', 7) + ' Nxd4', 'Qxd4'), fig(L('nj-classical', 7) + ' Nxd4 Qxd4', False, '1')))

d5 = L('nj-d5')  # after 5.d4
why('nj-d5', 'exd5', lambda y: on(y, 'd5', 'P') and legal(y + ' Qxd5'))
why('nj-d5', 'Nc3', lambda y: att(y, 'c3', 'd5') and on(y, 'd5', 'q'))
why('nj-d5', 'd4', lambda y: on(y, 'd8', 'q') and black_home(y, 'a8', 'b8', 'c8', 'e8', 'f8', 'g8', 'h8'))
opt('nj-d5', 'Nc3', lambda b, y: (reply(y).startswith('Q'), f'best {reply(y)}'))
opt('nj-d5', 'd4', lambda b, y: inpv(y, 'cxd4', 'Nxd4', 'e5', 'Qxd1+', n=6))
opt('nj-d5', 'c4', lambda b, y: both(att(y, 'c4', 'd5'), no_guard(y, 'd4', True), eq(y)))
fact('nj-d5', 'Next develop with Bf4.', lambda: near(d5 + ' Nf6', 'Bf4', 0.2))
fact('nj-d5', 'If he plays ...e6, check with Bb5+.', lambda: near(d5 + ' Nf6 Bf4 e6', 'Bb5+', 0.2))
fact('nj-d5', 'If he takes on d4, take back with the queen, then castle long (engine: about +2).',
     lambda: both(bm(d5 + ' cxd4', 'Qxd4'), fig(d5 + ' cxd4 Qxd4 Bd7 Bf4 Nf6 O-O-O', False, '2')))
fact('nj-d5', 'If he checks with 4...Qe6+, block with 5.Be2.', lambda: near(L('nj-d5', 7) + ' Qe6+', 'Be2', 0.1))
def d5trap():
    start = P['nj-d5']['trap']['start']; end = start + ' ' + P['nj-d5']['trap']['moves']
    return both(bm(start + ' Qe6+', 'Be2'), on(end, 'e6', 'q') and 'e6' not in moves_of(end, 'e7'), moves_of(end, 'c8') <= {'d7'}, fig(end, False, '2'))
fact('nj-d5', 'If he checks with 4...Qe6+, 5.Be2! and d4 next opens the centre while his queen stands in the way of his own pieces (engine: about +2).', d5trap)

n2f = L('nj-2nf6')  # after 5.Ne4
why('nj-2nf6', 'e5', lambda y: att(y, 'e5', 'f6') and on(y, 'f6', 'n'))
why('nj-2nf6', 'Nc3', lambda y: att(y, 'c3', 'd5') and on(y, 'd5', 'n'))
why('nj-2nf6', 'Ne4', lambda y: att(y, 'e4', 'c5', 'd6'))
opt('nj-2nf6', 'e5', lambda b, y: both((reply(y).startswith('N'), reply(y)), sound(y, 0.2)))
opt('nj-2nf6', 'Nc3', lambda b, y: both(sound(y, -0.1), (ev(y) < ev(b + ' e5'), f'e5 {ev(b + " e5"):+.2f}')))
opt('nj-2nf6', 'Bd3', lambda b, y: both(on(y, 'd3', 'B') and on(y, 'd2', 'P'), eq(y)))
fact('nj-2nf6', 'If he plays 5...f5 to chase your knight, go back with 6.Nc3.', lambda: both(att(n2f + ' f5', 'f5', 'e4'), near(n2f + ' f5', 'Nc3', 0.1)))
fact('nj-2nf6', 'Against 5...Nc6 or 5...Qc7, push 6.c4 and hit his d5 knight.',
     lambda: both(near(n2f + ' Nc6', 'c4', 0.15), near(n2f + ' Qc7', 'c4', 0.15), att(n2f + ' Nc6 c4', 'c4', 'd5') and on(n2f + ' Nc6 c4', 'd5', 'n')))
fact('nj-2nf6', 'If 4...d6, nothing guards the knight on d5: take it with 5.Nxd5.',
     lambda: both(not guards(L('nj-2nf6', 7) + ' d6', 'd5', False), bm(L('nj-2nf6', 7) + ' d6', 'Nxd5'), sound(L('nj-2nf6', 7) + ' d6 Nxd5', 3)))
fact('nj-2nf6', 'If he takes 4...Nxc3, take back with the d-pawn, 5.dxc3, and your pieces come out fast (engine: about +1).',
     lambda: both(near(L('nj-2nf6', 7) + ' Nxc3', 'dxc3', 0.1), fig(L('nj-2nf6', 7) + ' Nxc3 dxc3', False, '1')))

te = L('nj-2e5')  # after 5.d3
why('nj-2e5', 'Nxe5', lambda y: both(not guards(prev(y), 'e5', False), sound(y, 1)))
why('nj-2e5', 'Nxc6', lambda y: both(bm(y, 'dxc6'), mat(B(y + ' dxc6')) == 1))
why('nj-2e5', 'd3', lambda y: att(y, 'd3', 'e4') and bool(moves_of(y, 'c1')))
opt('nj-2e5', 'Nxe5', lambda b, y: both(not guards(b, 'e5', False), sound(y, 1)))
opt('nj-2e5', 'c3', lambda b, y: both(on(y, 'e5', 'p') and not guards(y, 'e5', False), eq(y)))
opt('nj-2e5', 'Bc4', lambda b, y: both(on(y, 'e5', 'p') and not guards(y, 'e5', False), eq(y)))
fact('nj-2e5', 'You are a pawn up with an easy game.', lambda: both(mat(B(te)) == 1, sound(te, 1)))
e5dev = te + ' Qc7 Nc3 Bd6 Be3 Be6 Qd2 Nf6'
fact('nj-2e5', 'Play Nc3, Be3 and Qd2.',
     lambda: both(near(te + ' Qc7', 'Nc3'), near(te + ' Qc7 Nc3 Bd6', 'Be3'), near(te + ' Qc7 Nc3 Bd6 Be3 Be6', 'Qd2')))
fact('nj-2e5', 'Stop ...Ng4 with h3 before you castle long, and trade pieces when you can.',
     lambda: both((ev(e5dev + ' h3') - ev(e5dev + ' O-O-O') > 0.8, f'O-O-O {ev(e5dev + " O-O-O"):+.2f} h3 {ev(e5dev + " h3"):+.2f}'), bm(e5dev + ' O-O-O', 'Ng4'), sound(e5dev + ' h3 O-O O-O-O', 1)))

tn = L('nj-3nf6')  # after 5.Nxd4
why('nj-3nf6', 'Nc3', lambda y: both(att(y, 'c3', 'e4'), samepos(y + ' cxd4 Nxd4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3')))
why('nj-3nf6', 'Nxd4', lambda y: both(samepos(y, 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'), near(y + ' a6', 'Be3')))
opt('nj-3nf6', 'Nc3', lambda b, y: both('c3' in guards(y, 'e4'), sound(y, 0)))
opt('nj-3nf6', 'c3', lambda b, y: both(bm(y, 'Nxe4'), not guards(y, 'e4')))
opt('nj-3nf6', 'Nbd2', lambda b, y: both('d2' in guards(y, 'e4'), not moves_of(y, 'c1') and not any(s[0] == 'd' for s in moves_of(y, 'd1')), eq(y)))
fact('nj-3nf6', 'You are back in the main line: after 5...a6, 6.Be3 and the English Attack.', lambda: samepos(tn + ' a6 Be3', L('nj-trunk', 11)))
fact('nj-3nf6', 'If he plays 5...Nc6 it is your Classical line with 6.Bg5, and 5...g6 is your Dragon line.',
     lambda: both(samepos(tn + ' Nc6', L('nj-classical', 10)), L('nj-classical', 11).endswith('Bg5'), samepos(tn + ' g6', L('nj-dragon', 10))))

fe = L('nj-4e5')  # after 6.Bd3
why('nj-4e5', 'Nf3', lambda y: both(att(prev(y), 'e5', 'd4'), att(y, 'f3', 'e5', 'd4', 'g5')))
why('nj-4e5', 'Bd3', lambda y: both(att(y, 'd3', 'e4'), legal(y + ' Be7 O-O'), no_guard(y, 'd5')))
opt('nj-4e5', 'Nf3', lambda b, y: both(att(y, 'f3', 'e5'), legal(y + ' Nf6 Bd3 Be7 O-O O-O c4 Nc6 Nc3'), sound(y + ' Nf6 Bd3 Be7 O-O O-O c4 Nc6 Nc3', 0.2)))
opt('nj-4e5', 'Nb3', lambda b, y: (ev(y) < ev(b + ' Nf3') - 0.15, f'Nf3 {ev(b + " Nf3"):+.2f}'))
fact('nj-4e5', 'Castle, then c4 and Nc3 to own the d5 square.',
     lambda: both(near(fe + ' g6 O-O Bg7', 'c4'), att(fe + ' g6 O-O Bg7 c4 Nc6 Nc3', 'c3', 'd5') and att(fe + ' g6 O-O Bg7 c4 Nc6 Nc3', 'c4', 'd5')))
fact('nj-4e5', 'His d6 pawn is weak and his dark bishop is passive.', lambda: both(on(fe, 'd6', 'p') and no_guard(fe, 'd6')[0], len(moves_of(fe, 'f8')) <= 1))
fact('nj-4e5', 'If he checks with ...Qa5+, block with c3 or Nc3.', lambda: both(B(fe + ' Qa5+').is_check(), near(fe + ' Qa5+', 'c3'), near(fe + ' Qa5+', 'Nc3')))
