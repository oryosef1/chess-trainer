// The words of the Share sheet (js/pgnshare.js). Hebrew for each is in js/i18n-he-pgn.js; tests/pgn.test.mjs checks that every one has it.
export const T = {
  share: 'Share',
  titleGame: 'Share this game',
  titleAna: 'Share this analysis',
  close: 'Close',
  copyPgn: 'Copy PGN',
  copied: 'Copied',
  copyFailed: 'Copy failed. Select the text below and copy it.',
  shareBtn: 'Share',
  shareFailed: 'Sharing failed',
  shareCopied: 'Sharing failed. PGN copied instead.',
  download: 'Download .pgn',
  downloaded: 'Download started',
  lichess: 'Open in Lichess analysis',
  lichessLong: 'Too long for a link. Copy the PGN and paste it at lichess.org/paste.',
  copyFen: 'Copy FEN',
  showPgn: 'Show PGN',
  optVars: 'Include my side lines',
  optVarsSub: 'The lines you tried on the board, as variations in brackets',
  optLabels: 'Include labels and evaluations',
  optLabelsSub: "Blunder, Mistake and the other labels as ?? ? ?! symbols and words, with the engine's number",
};
export const allSamples = () => Object.values(T);
