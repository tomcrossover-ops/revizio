const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t, w = h.w; await h.wait(80);
  w.REVIZIO_NOAUTOOK = true;
  const N = raw => T.normQuestions([raw])[0];
  const qs = {
    qcm: N({ type: 'qcm', q: 'Capitale de la France ?', choices: ['Lyon', 'Paris', 'Nice'], answer: 1, explanation: 'Paris', hint: 'Au bord de la Seine' }),
    trous: N({ type: 'trous', q: 'Le chat ___ sur le toit.', answer: 'dort', accept: ['dort'], explanation: 'dort', hint: 'verbe dormir' }),
    calcul: N({ type: 'calcul', q: '12 x 7 ?', answer: '84', explanation: '84', hint: 'dizaines' }),
    short: N({ type: 'short', q: 'Capitale de l\'Italie ?', answer: 'Rome', accept: ['rome'], explanation: 'Rome', hint: 'Colisée' }),
    guide: N({ type: 'guide', q: 'Ils ___ (jouer, imparfait).', steps: [
      { ask: 'Sujet ?', choices: ['ils', 'la cour'], answer: 0, why: 'Le sujet : ils.' },
      { ask: 'Terminaison ?', choices: ['-ait', '-aient'], answer: 1, why: 'Pluriel : -aient.' }], answer: 'jouaient', accept: ['jouaient'], explanation: 'jouaient' }),
    assoc: N({ type: 'assoc', q: 'Associe', pairs: [['un', '1'], ['deux', '2'], ['trois', '3']], explanation: 'x', hint: 'nombres' }),
    ordre: N({ type: 'ordre', q: 'Ordonne', items: ['a', 'b', 'c'], explanation: 'abc', hint: 'alphabet' })
  };
  let prev = null;
  const mk = (q, mode) => {
    if (prev) prev.remove(); // ids uniques (document.getElementById)
    const body = w.document.createElement('div'); w.document.body.appendChild(body); prev = body;
    const r = { calls: [], body };
    T.renderExercise(q, body, (ok, info) => r.calls.push({ ok, info }), mode === undefined ? {} : { mode });
    return r;
  };
  const typed = (r, v) => { r.body.querySelector('#ans').value = v; r.body.querySelector('#chk').click(); };
  const fbText = r => r.body.querySelector('#fb').textContent + [...r.body.querySelectorAll('.card')].map(c => c.textContent).join('');

  // --- qcm : verdict immédiat en bilan (comme hors bilan), un seul appel
  for (const [good, label] of [[1, 'juste'], [0, 'faux']]) {
    const r = mk(qs.qcm, 'bilan');
    const txt = [...r.body.querySelectorAll('.choice')];
    txt.find(b => +b.dataset.k === good).click(); r.body.querySelector('#ok').click();
    check(`bilan qcm ${label} : done 1 fois, ok=${good === 1}`, r.calls.length === 1 && r.calls[0].ok === (good === 1), JSON.stringify(r.calls));
    check(`bilan qcm ${label} : bonne réponse en .good + texte sr`, !!r.body.querySelector('.choice.good') && +r.body.querySelector('.choice.good').dataset.k === 1 && /bonne réponse/.test(r.body.querySelector('.choice.good .sr').textContent));
    check(`bilan qcm ${label} : .bad seulement si faux`, (good === 1) === !r.body.querySelector('.choice.bad') && (good === 1 || /ta réponse, incorrecte/.test(r.body.querySelector('.choice.bad .sr').textContent)));
    check(`bilan qcm ${label} : choix verrouillés`, txt.every(b => b.disabled));
  }
  let r = mk(qs.qcm, 'learn'); r.body.querySelector('.choice[data-k="0"]').click(); r.body.querySelector('#ok').click();
  check('learn qcm : good + bad + sr présents', !!r.body.querySelector('.good') && !!r.body.querySelector('.bad') && !!r.body.querySelector('.sr'));
  r = mk(qs.qcm); r.body.querySelector('.choice[data-k="1"]').click(); r.body.querySelector('#ok').click();
  check('sans mode qcm : good présent', !!r.body.querySelector('.good') && r.calls[0].ok === true);

  // --- trous / calcul / short à variantes
  for (const [t, bad, good, answerTxt] of [['trous', 'mange', 'dort', 'dort'], ['calcul', '80', '84', '84'], ['short', 'Milan', 'Rome', 'Rome']]) {
    r = mk(qs[t], 'bilan'); typed(r, bad);
    check(`bilan ${t} faux : done(false) après 1 essai, sans 2e saisie`, r.calls.length === 1 && r.calls[0].ok === false && r.calls[0].info.tries === 1 && r.body.querySelector('#ans').disabled && !r.body.querySelector('#chk'), JSON.stringify(r.calls));
    check(`bilan ${t} faux : rouge + bonne réponse affichée`, r.body.querySelector('#ans').classList.contains('bad') && new RegExp(answerTxt, 'i').test(fbText(r)), r.body.textContent);
    check(`bilan ${t} faux : pas d'arbitrage #yes / #no`, !r.body.querySelector('#yes,#no'));
    check(`bilan ${t} faux : pas d'indice automatique`, !/Pas tout à fait\. Essaie encore/.test(r.body.textContent) && !r.body.querySelector('.explain'));
    r = mk(qs[t], 'bilan'); typed(r, good);
    check(`bilan ${t} juste : ok true, 1 appel, vert + Bravo`, r.calls.length === 1 && r.calls[0].ok === true && r.body.querySelector('#ans').classList.contains('good') && /Bravo/.test(r.body.textContent), JSON.stringify(r.calls));
    // learn inchangé
    r = mk(qs[t], 'learn'); typed(r, bad);
    check(`learn ${t} : 2e tentative offerte`, r.calls.length === 0 && /Pas tout à fait/.test(r.body.querySelector('#fb').textContent));
    typed(r, bad);
    check(`learn ${t} : rouge après 2 échecs`, r.calls.length === (t === 'calcul' ? 1 : 0) && r.body.querySelector('#ans').classList.contains('bad'));
    r = mk(qs[t]); typed(r, good);
    check(`sans mode ${t} : Bravo + good`, /Bravo/.test(r.body.textContent) && r.body.querySelector('#ans').classList.contains('good'));
  }
  // pas d'indice automatique, bouton 💡 volontaire gardé
  r = mk(qs.trous, 'bilan');
  check('bilan trous : bouton 💡 présent', !!r.body.querySelector('#hintb'));
  typed(r, 'mange');
  check('bilan trous : pas d\'indice automatique après l\'échec', !/verbe dormir/.test(r.body.textContent));
  r = mk(qs.trous, 'bilan'); r.body.querySelector('#hintb').click();
  check('bilan trous : 💡 volontaire fonctionne', /verbe dormir/.test(r.body.textContent));
  typed(r, 'dort');
  check('bilan trous : done avec hint true', r.calls[0].info.hint === true);
  r = mk(qs.trous, 'learn'); typed(r, 'mange');
  check('learn trous : indice automatique après 1er échec', /verbe dormir/.test(r.body.textContent));

  // --- short sans variantes : auto-évaluation inchangée
  const selfq = N({ type: 'short', q: 'Pourquoi ?', answer: 'Parce que', explanation: 'x' });
  r = mk(selfq, 'bilan'); r.body.querySelector('#ans').value = 'zz'; r.body.querySelector('#chk').click();
  check('bilan short sans variantes : écran d\'auto-correction', !!r.body.querySelector('#yes') && !!r.body.querySelector('#no') && r.body.textContent.includes('Parce que'));
  r.body.querySelector('#no').click();
  check('bilan short sans variantes : done(false)', r.calls.length === 1 && r.calls[0].ok === false);

  // --- guide : réponse finale seule, un essai, puis récap des étapes
  r = mk(qs.guide, 'bilan'); typed(r, 'jouait');
  check('bilan guide faux : done(false) 1 essai, sans 2e saisie', r.calls.length === 1 && r.calls[0].ok === false && r.calls[0].info.tries === 1 && !r.body.querySelector('#chk'), JSON.stringify(r.calls));
  check('bilan guide faux : récap des étapes + réponse attendue', !!r.body.querySelector('ol.mine') && r.body.textContent.includes('Les étapes') && r.body.textContent.includes('Pluriel') && r.body.textContent.includes('jouaient'));
  check('bilan guide faux : rouge, pas de #yes/#no', r.body.querySelector('#ans').classList.contains('bad') && !r.body.querySelector('#yes,#no'));
  check('bilan guide : étapes non demandées (aucun choix d\'étape)', !r.body.querySelector('.choice[data-s]') && !/Étape \d/.test(r.body.textContent));
  r = mk(qs.guide, 'bilan'); typed(r, 'jouaient');
  check('bilan guide juste : ok true, stepErrors vide, vert + Bravo + récap', r.calls.length === 1 && r.calls[0].ok === true && JSON.stringify(r.calls[0].info.stepErrors) === '[]' && r.body.querySelector('#ans').classList.contains('good') && /Bravo/.test(r.body.textContent) && !!r.body.querySelector('ol.mine'));

  // --- association
  const assocRun = (r, order) => { // order = indices de droite à poser pour chaque ligne
    order.forEach(i => { r.body.querySelector(`[data-r="${i}"]`).click(); });
    r.body.querySelector('#chk').click();
  };
  r = mk(qs.assoc, 'bilan'); assocRun(r, [1, 0, 2]);
  check('bilan assoc faux : done(false) 1 essai', r.calls.length === 1 && r.calls[0].ok === false && r.calls[0].info.tries === 1, JSON.stringify(r.calls));
  check('bilan assoc faux : bonnes associations révélées', /Voici les bonnes/.test(r.body.textContent) && [...r.body.querySelectorAll('.arow2')].map(b => b.querySelector('.r').textContent).join() === '1,2,3', r.body.textContent);
  r = mk(qs.assoc, 'bilan'); assocRun(r, [0, 1, 2]);
  check('bilan assoc juste : ok true, Bravo', r.calls.length === 1 && r.calls[0].ok === true && /Bravo/.test(r.body.textContent));
  r = mk(qs.assoc, 'learn'); assocRun(r, [1, 0, 2]);
  check('learn assoc : 2e tentative offerte', r.calls.length === 0 && /Essaie encore/.test(r.body.textContent));

  // --- ordre
  const ordreRun = (r, seq) => { seq.forEach(i => r.body.querySelector(`.choice[data-i="${i}"]`).click()); r.body.querySelector('#chk').click(); };
  r = mk(qs.ordre, 'bilan'); ordreRun(r, [1, 0, 2]);
  check('bilan ordre faux : done(false) 1 essai, bon ordre révélé', r.calls.length === 1 && r.calls[0].ok === false && r.calls[0].info.tries === 1 && /Le bon ordre/.test(r.body.textContent) && !/Réessaie/.test(r.body.textContent), JSON.stringify(r.calls));
  r = mk(qs.ordre, 'bilan'); ordreRun(r, [0, 1, 2]);
  check('bilan ordre juste : ok true, Bravo', r.calls.length === 1 && r.calls[0].ok === true && /Bravo/.test(r.body.textContent));
  r = mk(qs.ordre, 'learn'); ordreRun(r, [1, 0, 2]);
  check('learn ordre : 2e tentative offerte', r.calls.length === 0 && /Réessaie/.test(r.body.textContent));

  // --- langue : écoute de la bonne réponse après la réponse, en bilan aussi
  w.SpeechSynthesisUtterance = function (t) { this.text = t; }; w.speechSynthesis = { getVoices: () => [{ lang: 'en-GB', name: 'D', localService: true }], speak() {}, cancel() {}, addEventListener() {} };
  const lang = N({ type: 'qcm', q: 'Comment dit-on « chat » ?', choices: ['dog', 'cat'], answer: 1, explanation: 'cat', lang: 'en-GB', audio: 'cat' });
  r = mk(lang, 'bilan'); r.body.querySelector('.choice[data-k="0"]').click(); r.body.querySelector('#ok').click();
  check('bilan langue : bloc « Écoute la bonne réponse »', !!r.body.querySelector('.sayafter button.say'), r.body.textContent);

  check('aucune erreur jsdom', h.errors.length === 0, h.errors.join('|'));
  done();
})();
