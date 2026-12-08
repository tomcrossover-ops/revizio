const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t, w = h.w; await h.wait(80);
  w.REVIZIO_NOAUTOOK = true;
  const raw = () => ({ type: 'guide', q: 'Les enfants ___ dans la cour (jouer, imparfait).', steps: [
    { ask: 'Quel est le sujet ?', choices: ['les enfants', 'la cour', 'jouer'], answer: 0, why: 'Le sujet fait l\'action : les enfants.' },
    { ask: 'Quelle terminaison à l\'imparfait ?', choices: ['-ait', '-aient', '-erent'], answer: 1, why: 'Sujet pluriel (ils) : -aient.' }],
    answer: 'jouaient', accept: ['jouaient'], explanation: 'jouaient' });
  const q = T.normQuestions([raw()])[0];
  const mk = (mode) => {
    const body = w.document.createElement('div'); w.document.body.appendChild(body);
    const r = { calls: [], body };
    T.renderExercise(q, body, (ok, info) => r.calls.push({ ok, info }), mode === undefined ? {} : { mode });
    return r;
  };
  const ch = (r, s) => [...r.body.querySelectorAll('.choice[data-s]')];
  const next = r => r.body.querySelector('#stepnext');
  const type = (r, v) => { const i = r.body.querySelector('#ans'); i.value = v; return i; };
  const enter = i => i.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

  // --- learn : étape seule
  let r = mk('learn');
  check('learn : ask de l\'étape 1 affiché', r.body.textContent.includes('Quel est le sujet ?'));
  check('learn : étape 2 pas encore là', !r.body.textContent.includes('terminaison'));
  check('learn : 3 choix boutons', ch(r).length === 3 && ch(r).every(b => b.tagName === 'BUTTON'));
  check('learn : pas de champ de saisie', !r.body.querySelector('#ans'));
  check('learn : progression Étape 1 / 3', /Étape 1 \/ 3/.test(r.body.textContent), r.body.textContent);
  check('learn : pas de bouton 💡', !r.body.querySelector('#hintb'));
  check('learn : zone role=status', !!r.body.querySelector('[role="status"]'));
  // mauvais choix étape 1
  ch(r)[2].click();
  check('learn : why affiché après erreur', r.body.textContent.includes('Le sujet fait l\'action'));
  check('learn : bonne réponse marquée', ch(r)[0].classList.contains('good') && ch(r)[2].classList.contains('bad'));
  check('learn : choix verrouillés', ch(r).every(b => b.disabled));
  check('learn : bouton étape suivante', !!next(r));
  check('learn : done pas encore appelé', r.calls.length === 0);
  next(r).click();
  check('learn : étape 2 affichée', r.body.textContent.includes('terminaison') && /Étape 2 \/ 3/.test(r.body.textContent));
  ch(r)[1].click();
  check('learn : bonne étape marquée sans why d\'erreur', ch(r)[1].classList.contains('good') && !r.body.textContent.includes('Sujet pluriel'));
  next(r).click();
  check('learn : champ de saisie final', !!r.body.querySelector('#ans') && /Étape 3 \/ 3/.test(r.body.textContent));
  check('learn : zone status présente à l\'étape finale', !!r.body.querySelector('#fb[role="status"]'));
  let inp = type(r, 'jouaient'); enter(inp);
  check('learn : Entrée valide → done', r.calls.length === 1);
  check('learn : ok malgré étape fausse (option 2)', r.calls[0].ok === true, JSON.stringify(r.calls));
  check('learn : stepErrors = [0]', JSON.stringify(r.calls[0].info.stepErrors) === '[0]', JSON.stringify(r.calls[0].info));
  check('learn : tries 1, hint false', r.calls[0].info.tries === 1 && r.calls[0].info.hint === false);

  // --- learn : tout juste, finale fausse puis juste (2e tentative)
  r = mk();
  check('défaut = learn (étape seule)', !!r.body.querySelector('.choice[data-s]') && !r.body.querySelector('#ans'));
  ch(r)[0].click(); next(r).click(); ch(r)[1].click(); next(r).click();
  inp = type(r, 'jouait'); r.body.querySelector('#chk').click();
  check('finale fausse : 2e essai possible', r.calls.length === 0 && /Pas tout à fait/.test(r.body.querySelector('#fb').textContent));
  check('finale fausse : message sans « indice »', !/indice/i.test(r.body.querySelector('#fb').textContent));
  inp.value = 'jouaient'; r.body.querySelector('#chk').click();
  check('2e tentative juste : ok false (pas du 1er coup)', r.calls.length === 1 && r.calls[0].ok === false && r.calls[0].info.tries === 2 && JSON.stringify(r.calls[0].info.stepErrors) === '[]', JSON.stringify(r.calls));

  // --- learn : finale vide
  r = mk('learn'); ch(r)[0].click(); next(r).click(); ch(r)[1].click(); next(r).click();
  r.body.querySelector('#chk').click();
  check('finale vide : message, pas de tentative', r.calls.length === 0 && /Écris une réponse/.test(r.body.querySelector('#fb').textContent));

  // --- learn : deux échecs → la réponse attendue, l'élève tranche
  r = mk('learn'); ch(r)[0].click(); next(r).click(); ch(r)[1].click(); next(r).click();
  type(r, 'x'); r.body.querySelector('#chk').click(); r.body.querySelector('#chk').click();
  check('2 échecs : réponse attendue + choix', r.body.textContent.includes('jouaient') && !!r.body.querySelector('#no'));
  r.body.querySelector('#no').click();
  check('2 échecs : ok false', r.calls.length === 1 && r.calls[0].ok === false);

  // --- bilan : saisie seule
  r = mk('bilan');
  check('bilan : champ de saisie seul', !!r.body.querySelector('#ans') && !r.body.querySelector('.choice[data-s]'));
  check('bilan : pas de ask des étapes', !r.body.textContent.includes('Quel est le sujet'));
  check('bilan : zone status', !!r.body.querySelector('#fb[role="status"]'));
  check('bilan : pas de 💡', !r.body.querySelector('#hintb'));
  inp = type(r, 'jouaient'); enter(inp);
  check('bilan : ok vrai, stepErrors vide', r.calls.length === 1 && r.calls[0].ok === true && JSON.stringify(r.calls[0].info.stepErrors) === '[]', JSON.stringify(r.calls));
  check('bilan : verdict immédiat « Bravo » + champ vert', /Bravo/.test(r.body.textContent) && r.body.querySelector('#ans').classList.contains('good'));
  check('bilan : récap des étapes montré après la réponse finale (étapes listées avec la bonne option)', r.body.textContent.includes('Quel est le sujet') && r.body.textContent.includes('les enfants') && r.body.textContent.includes('-aient'));
  check('bilan : why des étapes montré', r.body.textContent.includes('Sujet pluriel'));

  r = mk('bilan'); type(r, 'zzz'); r.body.querySelector('#chk').click();
  check('bilan : échec → un seul essai, ok false, réponse attendue + récap, pas d\'arbitrage', r.calls.length === 1 && r.calls[0].ok === false && r.body.textContent.includes('jouaient') && r.body.textContent.includes('-aient') && !r.body.querySelector('#no,#yes'));

  // --- signaler une erreur
  await h.wait(30);
  check('Signaler une erreur ajouté après la fin', !!r.body.querySelector('.reportbtn'));
  // --- aucun écran guidé n'a cassé les autres types
  check('aucune erreur jsdom', h.errors.length === 0, h.errors.join('|'));
  done();
})();
