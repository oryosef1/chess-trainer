"""Mock game screens for the review pages (lib/mock.py): each @scene composes
built assets on a screen of the game's resolution, at 1x. An asset that is
not built yet shows as a labelled placeholder, so scenes can come first.
"""
from lib.mock import scene

# @scene("title")
# def title(s):
#     s.backdrop("sky", camera_x=0)                  # a background's layers, with parallax (camera_y= on y)
#     s.tile("ground", "base", (0, 220, 480, 50))    # a rect filled with one tile
#     s.place("hero", 200, 188)                      # top-left at (x, y); frame=, state=, size=, tint=
#     s.text("body", "Press start", 190, 120, (255, 240, 168), outline=(20, 16, 32))
