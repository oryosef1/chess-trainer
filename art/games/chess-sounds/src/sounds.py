"""The sound packs, one per look, five cues each (move, capture, check, good, bad).

Heard hundreds of times a day for hours, so: short, never shrill (lowpassed), the right answer
rewarding but soft, the wrong one a low nudge. Recordings are CC0 (kenney_impact, kenney_ui, vcsl);
levels come from the manifest, every Sound keeps gain 1.0.

- club: wood on wood (a plank recording, pitched up for a light piece), a vibraphone for the answers,
  a hand bell for check.
- arcade: 8-bit squares and triangles (lib.audio.sfx recipes: ui blip, hit, coin, hurt).
- study: soft clicks and a sine chime, the quietest pack."""
from lib import asset
from lib.audio import Layer, Sound

TAP = {"a": 0.001, "d": 0.05, "s": 0.0, "r": 0.04}


# ---- club -----------------------------------------------------------------------------------------

@asset("club_move")
def club_move(ctx):
    """A light wooden piece set down: the plank recording sped up a fifth, its body only."""
    return Sound([
        Layer(source="sample", sample="kenney_impact.plank", amp=0.9, rate=1.5, trim=True, rr=1,
              env={"a": 0.001, "d": 0.07, "s": 0.0, "r": 0.05}, filter={"type": "lowpass", "cutoff": 5000, "q": 0.7}),
    ], 0.14)


@asset("club_capture")
def club_capture(ctx):
    """A capture: a heavier knock (the taken piece lifted against the board), then the piece set down."""
    return Sound([
        Layer(source="sample", sample="kenney_impact.wood_heavy", amp=0.8, rate=1.2, trim=True, rr=1,
              env={"a": 0.001, "d": 0.08, "s": 0.0, "r": 0.05}, filter={"type": "lowpass", "cutoff": 4000, "q": 0.7}),
        Layer(source="sample", sample="kenney_impact.plank", amp=0.75, rate=1.5, trim=True, rr=2, delay=0.06,
              env={"a": 0.001, "d": 0.07, "s": 0.0, "r": 0.05}, filter={"type": "lowpass", "cutoff": 5000, "q": 0.7}),
    ], 0.22)


@asset("club_check")
def club_check(ctx):
    """Check: the piece set down and a hand bell, struck softly."""
    return Sound([
        Layer(source="sample", sample="kenney_impact.plank", amp=0.6, rate=1.5, trim=True, rr=1,
              env={"a": 0.001, "d": 0.07, "s": 0.0, "r": 0.05}),
        Layer(source="sample", sample="vcsl.hand_bells", amp=0.5, note=84, trim=True, delay=0.02,
              env={"a": 0.003, "d": 0.2, "s": 0.25, "r": 0.2}, filter={"type": "lowpass", "cutoff": 6000, "q": 0.7}),
    ], 0.45)


@asset("club_good")
def club_good(ctx):
    """A right answer: two soft vibraphone notes a fourth apart, rising (E5, A5)."""
    return Sound([
        Layer(source="sample", sample="vcsl.vibes_soft", amp=0.7, note=76, trim=True,
              env={"a": 0.002, "d": 0.18, "s": 0.2, "r": 0.15}),
        Layer(source="sample", sample="vcsl.vibes_soft", amp=0.75, note=81, trim=True, delay=0.09,
              env={"a": 0.002, "d": 0.25, "s": 0.25, "r": 0.2}),
    ], 0.56)


@asset("club_bad")
def club_bad(ctx):
    """A wrong answer: a dull low knock and one low vibraphone note falling a semitone."""
    return Sound([
        Layer(source="sample", sample="kenney_impact.soft_heavy", amp=0.7, rate=0.85, trim=True, rr=1,
              env={"a": 0.001, "d": 0.09, "s": 0.0, "r": 0.05}, filter={"type": "lowpass", "cutoff": 2500, "q": 0.7}),
        Layer(source="sample", sample="vcsl.vibes_soft", amp=0.45, note=57, trim=True, bend=-1.0, delay=0.02,
              env={"a": 0.003, "d": 0.18, "s": 0.1, "r": 0.1}),
    ], 0.32)


# ---- arcade ---------------------------------------------------------------------------------------

@asset("arcade_move")
def arcade_move(ctx):
    """The ui blip: a triangle A5 with a 12 ms square tick an octave up."""
    return Sound([
        Layer(source="triangle", freq=880, amp=0.6, env={"a": 0.001, "d": 0.03, "s": 0.12, "r": 0.03}),
        Layer(source="square", freq=1760, amp=0.12, env={"a": 0.001, "d": 0.012, "s": 0.0, "r": 0.01},
              filter={"type": "lowpass", "cutoff": 4000, "q": 0.7}),
    ], 0.08)


@asset("arcade_capture")
def arcade_capture(ctx):
    """The hit recipe, light: a 12 ms noise smack over a square thunk falling an octave."""
    return Sound([
        Layer(source="noise", freq=1000, amp=0.55, env={"a": 0.001, "d": 0.012, "s": 0.0, "r": 0.01},
              filter={"type": "bandpass", "cutoff": 2400, "q": 1.2}),
        Layer(source="square", freq=660, freq_end=330, sweep="exp", amp=0.45, env={"a": 0.001, "d": 0.07, "s": 0.2, "r": 0.04},
              filter={"type": "lowpass", "cutoff": 3000, "q": 0.7}),
    ], 0.14)


@asset("arcade_check")
def arcade_check(ctx):
    """Check: two quick square beeps at C6, an alert, not an alarm."""
    beep = {"a": 0.001, "d": 0.05, "s": 0.3, "r": 0.03}
    return Sound([
        Layer(source="square", freq=1047, amp=0.4, env=beep, filter={"type": "lowpass", "cutoff": 3500, "q": 0.7}),
        Layer(source="square", freq=1047, amp=0.4, env=beep, delay=0.12, filter={"type": "lowpass", "cutoff": 3500, "q": 0.7}),
    ], 0.24)


@asset("arcade_good")
def arcade_good(ctx):
    """The coin: a square B5 then E6 a fourth up, a detuned octave for width."""
    return Sound([
        Layer(source="square", freq=988, amp=0.5, env={"a": 0.002, "d": 0.06, "s": 0.0, "r": 0.01},
              filter={"type": "lowpass", "cutoff": 5000, "q": 0.7}),
        Layer(source="square", freq=1319, amp=0.45, delay=0.06, env={"a": 0.002, "d": 0.1, "s": 0.3, "r": 0.14},
              filter={"type": "lowpass", "cutoff": 5500, "q": 0.7}),
        Layer(source="triangle", freq=2637, amp=0.12, delay=0.06, detune=7, env={"a": 0.002, "d": 0.1, "s": 0.2, "r": 0.12}),
    ], 0.3)


@asset("arcade_bad")
def arcade_bad(ctx):
    """The hurt recipe, soft: a square falling 330 to 150 Hz, lowpassed, slight detune."""
    return Sound([
        Layer(source="square", freq=330, freq_end=150, sweep="exp", amp=0.45, env={"a": 0.002, "d": 0.12, "s": 0.2, "r": 0.05},
              filter={"type": "lowpass", "cutoff": 2200, "q": 0.7}),
        Layer(source="square", freq=330, freq_end=150, sweep="exp", amp=0.2, detune=-9, env={"a": 0.002, "d": 0.12, "s": 0.2, "r": 0.05},
              filter={"type": "lowpass", "cutoff": 1800, "q": 0.7}),
    ], 0.22)


# ---- study ----------------------------------------------------------------------------------------

@asset("study_move")
def study_move(ctx):
    """A soft click."""
    return Sound([
        Layer(source="sample", sample="kenney_ui.click", amp=0.6, trim=True, rr=1,
              env={"a": 0.001, "d": 0.04, "s": 0.0, "r": 0.03}, filter={"type": "lowpass", "cutoff": 6000, "q": 0.7}),
    ], 0.08)


@asset("study_capture")
def study_capture(ctx):
    """A capture: two clicks close together, the second lower."""
    return Sound([
        Layer(source="sample", sample="kenney_ui.click", amp=0.6, trim=True, rr=1, env=TAP),
        Layer(source="sample", sample="kenney_ui.click", amp=0.55, trim=True, rr=2, rate=0.8, delay=0.035, env=TAP,
              filter={"type": "lowpass", "cutoff": 5000, "q": 0.7}),
    ], 0.13)


@asset("study_check")
def study_check(ctx):
    """Check: a switch and a faint sine ping above it."""
    return Sound([
        Layer(source="sample", sample="kenney_ui.switch", amp=0.6, trim=True, rr=1, env=TAP),
        Layer(source="sine", freq=1568, amp=0.25, delay=0.01, env={"a": 0.002, "d": 0.12, "s": 0.0, "r": 0.06}),
    ], 0.2)


@asset("study_good")
def study_good(ctx):
    """A right answer: a soft sine chime, E6 with its octave, a little bloom."""
    return Sound([
        Layer(source="sine", freq=1319, amp=0.45, env={"a": 0.003, "d": 0.22, "s": 0.0, "r": 0.1}),
        Layer(source="sine", freq=2637, amp=0.12, env={"a": 0.003, "d": 0.14, "s": 0.0, "r": 0.06}),
        Layer(source="sine", freq=1760, amp=0.3, delay=0.07, env={"a": 0.003, "d": 0.22, "s": 0.0, "r": 0.1}),
    ], 0.36)


@asset("study_bad")
def study_bad(ctx):
    """A wrong answer: a low soft sine blip falling a tone."""
    return Sound([
        Layer(source="sine", freq=294, freq_end=262, sweep="exp", amp=0.55, env={"a": 0.003, "d": 0.12, "s": 0.0, "r": 0.05}),
        Layer(source="triangle", freq=147, amp=0.15, env={"a": 0.003, "d": 0.1, "s": 0.0, "r": 0.04}),
    ], 0.2)
