// The words of the review's side lines (js/rvlines.js). Hebrew for each is in js/i18n-he-rvlines.js; tests/rvlines.test.mjs checks that every one has it.
export const T = {
  inLine: 'In your line:',
  hint: 'Play a different move on the board to try a line.',
  del: 'Delete this line',
  group: 'Your line',
  // the analysis board's variations (js/app.js anaBoard)
  variation: 'Variation',
  delVar: 'Delete variation',
  backMain: 'Back to the main line',
  tryVar: 'Play a different move on the board to try a variation.',
  // the analysis board's options sheet
  options: 'Analysis options',
  optClose: 'Close',
  optEngine: 'Engine',
  optEngineSub: 'Off: nothing is searched, so no evaluation, arrows, lines or feedback',
  optArrow: 'Best-move arrow',
  optArrowSub: 'The green arrow to the better move',
  optEval: 'Eval bar',
  optEvalSub: 'The bar, the number and the graph',
  optLines: 'Engine lines',
  optLinesSub: "The engine's best moves under the board",
  optFeedback: 'Move feedback',
  optFeedbackSub: "Labels and the coach's words on your moves",
  optExplorer: 'Opening explorer',
  optExplorerSub: 'The explorer panel, when the board has one',
  newBoard: 'New board',
  hideEngine: 'Hide engine',
  showEngine: 'Show engine',
};
export const allSamples = () => Object.values(T);
