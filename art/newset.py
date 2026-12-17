"""Make a new chess set in the art workspace: its game (game.toml, manifest with the 12 pieces and
the board), the link to the shared geometry, and a stub theme if none exists.

    python3 art/newset.py <id> "<pitch>"        (from ~/ct-wt/art)

The theme (themes/ct-<id>/theme.toml), src/pieces.py and src/board.py are then written by hand."""
import os
import sys
from pathlib import Path

ART = Path(__file__).resolve().parent
sid, pitch = sys.argv[1], sys.argv[2]
game = ART / "games" / f"chess-{sid}"
(game / "src").mkdir(parents=True, exist_ok=True)
(ART / "themes" / f"ct-{sid}" / "exemplars").mkdir(parents=True, exist_ok=True)
(game / "game.toml").write_text(f'''name = "chess-{sid}"
pitch = "{pitch}"
genre = "board-game"
camera = "top-down"
resolution = [1920, 1080]
ppu = 100
theme = "ct-{sid}"
unity_project = "~/ct-wt/art/art/out-unused"
references = []
bar = []
''')
m = f"# The {sid} set: 12 pieces (256 x 256, standing on the bottom edge) and its board (1024 x 1024).\n"
for col, cname in (("w", "White"), ("b", "Black")):
    for p, pname in zip("kqrbnp", ("king", "queen", "rook", "bishop", "knight", "pawn")):
        m += f'''
[[asset]]
id = "{col}{p}"
type = "sprite"
batch = "heroes"
source = "src/pieces.py"
unity_path = "Assets/pieces/{sid}/{col}{p}.png"
size = [256, 256]
pivot = [0.5, 0.0]
notes = "{cname} {pname}."
'''
m += f'''
[[asset]]
id = "board"
type = "sprite"
batch = "heroes"
source = "src/board.py"
unity_path = "Assets/boards/{sid}.png"
size = [1024, 1024]
pivot = [0.5, 0.0]
notes = "The board: 8 x 8 squares of 128 px, a1 dark at the bottom left."
'''
(game / "manifest.toml").write_text(m)
(game / "mock.py").write_text('"""No mock scenes: the sets are judged on board renders."""\n')
link = game / "src" / "_chess.py"
if not link.exists():
    os.symlink("../../../shared/_chess.py", link)
print(game)
