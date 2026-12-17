// Sound packs (docs/specs/2026-12-17-looks.md, "Sounds and ranks"): which pack plays, and where its files are. Pure.
export const CUES = ['move', 'capture', 'check', 'good', 'bad'];
export const FILE_PACKS = ['club', 'arcade', 'study']; // sounds/<pack>/<cue>.wav
export const PACKS = [...FILE_PACKS, 'classic']; // Classic is the synthesized tones, no files
export const SOUND_CHOICES = ['look', 'club', 'arcade', 'study', 'classic']; // PREF.sounds; 'look' (the default) follows the look
export const packFor = (sounds, look) => { const p = !sounds || sounds === 'look' ? look : sounds; return PACKS.includes(p) ? p : 'classic'; };
export const cueFile = (pack, cue) => `sounds/${pack}/${cue}.wav`;
