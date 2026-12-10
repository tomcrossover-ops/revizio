/* Guides : réponse finale numérique tolérante (virgule, unité, milliers) ; le reste reste strict. */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const g = (answer, accept) => ({ type: 'guide', q: 'Q', steps: [], answer, accept: accept || [] });
  const ok = (mine, answer, accept) => T.sameAnswer(mine, g(answer, accept));

  check('num : virgule / point', ok('1,5', '1.5') && ok('1.5', '1,5'));
  check('num : unité ignorée', ok('140 €', '140') && ok('140 euros', '140') && ok('12 cm', '12'));
  check('num : milliers', ok('1 400', '1400') && ok('1400', '1 400'));
  check('num : espaces, signe, zéro', ok(' 12,50 ', '12,5') && ok('-3', '-3') && ok('0', '0'));
  check('num : premier nombre lu', ok('12 cm2', '12'));
  check('num : refus', !ok('14', '140') && !ok('', '140') && !ok('abc', '140') && !ok(',', '140') && !ok('122', '12') && !ok('1', '10'));
  check('non numérique : strict', !ok('jouait', 'jouaient') && ok('jouaient', 'jouaient'));
  check('fraction : stricte', !ok('3 / 4', '3/4') && ok('3/4', '3/4') && ok('3 / 4', '3/4', ['3 / 4']));
  check('isNumAnswer', T.isNumAnswer('2 h 30') === false && T.isNumAnswer('3/4') === false && T.isNumAnswer('1 400') === true && T.isNumAnswer('-3,5') === true);
  check('firstNumber', T.firstNumber('140 €') === 140 && T.firstNumber('1 400 m') === 1400 && T.firstNumber('1,5') === 1.5 && T.firstNumber('abc') === null);
  check('aucune erreur jsdom', h.errors.length === 0, h.errors.join('|'));
  done();
})();
