const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const step = (extra) => ({ ask: 'Quelle est la nature du mot ?', choices: ['nom', 'verbe', 'adjectif'], answer: 1, why: 'Il se conjugue.', ...extra });
  const guide = (extra) => ({ type: 'guide', q: 'Analyse la phrase', steps: [step(), step({ ask: 'Étape 2 ?' }), step({ ask: 'Étape 3 ?' })], answer: 'Il mange', accept: ['il mange.'], explanation: 'Expl', ...extra });
  const n = l => T.normQuestions(l);

  const ok = n([guide()]);
  check('guide valide conservé', ok.length === 1 && ok[0].type === 'guide' && ok[0].id);
  check('steps intacts', JSON.stringify(ok[0].steps) === JSON.stringify(guide().steps), JSON.stringify(ok[0].steps));
  check('réponse finale et accept', ok[0].answer === 'Il mange' && ok[0].accept.length === 1 && ok[0].explanation === 'Expl');

  const long = n([guide({ steps: [step({ ask: 'a'.repeat(200), why: 'w'.repeat(300), choices: ['c'.repeat(100), 'd', 'e'] }), step()], accept: ['1', '2', '3', '4', '5', '6'] })])[0];
  check('ask tronqué à 90', long.steps[0].ask.length <= 90 && long.steps[0].ask.length > 80, String(long.steps[0].ask.length));
  check('why tronqué à 140', long.steps[0].why.length <= 140 && long.steps[0].why.length > 130);
  check('choix tronqué à 40', long.steps[0].choices[0].length <= 40 && long.steps[0].choices[0].length > 30);
  check('accept ≤ 4', long.accept.length === 4);

  const rej = (label, g) => check('rejeté : ' + label, n([g]).length === 0);
  rej('1 étape', guide({ steps: [step()] }));
  rej('6 étapes', guide({ steps: Array.from({ length: 6 }, () => step()) }));
  rej('étape à 1 choix', guide({ steps: [step({ choices: ['a'], answer: 0 }), step()] }));
  rej('étape à 6 choix', guide({ steps: [step({ choices: ['a', 'b', 'c', 'd', 'e', 'f'] }), step()] }));
  rej('answer non entier', guide({ steps: [step({ answer: '1' }), step()] }));
  rej('answer décimal', guide({ steps: [step({ answer: 0.5 }), step()] }));
  rej('answer hors bornes', guide({ steps: [step({ answer: 3 }), step()] }));
  rej('answer négatif', guide({ steps: [step({ answer: -1 }), step()] }));
  rej('réponse finale vide', guide({ answer: '  ' }));
  rej('sans steps', guide({ steps: undefined }));
  check('5 étapes acceptées', n([guide({ steps: Array.from({ length: 5 }, () => step()) })]).length === 1);

  check('doublon (même énoncé) → 1 seul', n([guide(), guide({ steps: [step(), step({ ask: 'Autre ?' })] })]).length === 1);
  const hi = n([guide({ hint: 'indice', hint2: 'indice 2' })])[0];
  check('hint ignoré', hi.hint === undefined && hi.hint2 === undefined);
  check('answerText guide = réponse finale', T.answerText(ok[0]) === 'Il mange');
  check('exLabel guide', T.exLabel(ok[0]).includes('guidé'), T.exLabel(ok[0]));
  done();
})();
