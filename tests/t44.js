const { make, check, done } = require('./harness');
(async () => {
  const N = 4, qsFor = () => Array.from({ length: N }, (_, i) => ({ id: 'q' + i, type: 'qcm', q: 'Question numéro ' + i, choices: ['Faux ' + i, 'Juste ' + i, 'Autre ' + i], answer: 1, explanation: 'Explication ' + i, pitfall: 'Piège ' + i, skill: 'S' }));
  const course = () => ({ id: 'a', subject: 'maths', level: '6e', title: 'Cours a', createdAt: 1, lastOpened: 1, summary: 's', lesson: [], keyPoints: [], questions: qsFor(), scores: [], skills: {}, mistakes: [], path: {} });
  const mk = extra => { const h = make({ store: { v: 2, settings: Object.assign({ name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, extra || {}), courses: [course()], cards: [], decks: [], activity: { days: [] } } }); h.w.REVIZIO_NOAUTOOK = true; return h; };
  const pick = (h, k) => { h.$(`.choice[data-k="${k}"]`).click(); h.$('#ok').click(); };
  const cnt = h => { const n = h.$('.qcount .n'); return n ? n.textContent.trim() : null; };
  const bar = h => h.$('.qtop .bar.thick > i');

  // --- hors bilan (quiz ciblé) : correct
  let h = mk(); await h.wait(60);
  h.t.db.courses[0].lastMissed = qsFor().map(q => q.id); await h.go('#/quiz/a/missed'); await h.wait(20);
  check('en-tête : bouton ✕ avec aria-label Quitter, data-quit et data-msg', (() => { const b = h.$('.qtop button[data-quit]'); return !!b && b.getAttribute('aria-label') === 'Quitter' && b.textContent.trim() === '✕' && !!b.dataset.msg && b.dataset.quit === '#/course/a'; })());
  check('en-tête : compteur « ✔ 0 » au départ (hors bilan)', cnt(h) === '0' && /✔\s*0/.test(h.$('.qtop .qcount').textContent) && !h.$('.qcount[aria-label]') && !!h.$('.qcount .sr'));
  check('en-tête : barre épaisse à 0 %', !!h.$('.qtop .bar.thick') && bar(h).style.width === '0%', bar(h) && bar(h).style.width);
  check('ligne de titre conservée', /Question 1 \/ 4/.test(h.$('.qhead').textContent));
  check('pas de bandeau avant la réponse', !h.$('.fbanner') && !h.$('#nx'));
  pick(h, 1);
  let fb = h.$('.fbanner');
  check('juste : bandeau .good « Correct ! » role=status', !!fb && fb.classList.contains('good') && fb.getAttribute('role') === 'status' && /Correct !/.test(fb.textContent), fb && fb.textContent);
  check('juste : explication dans le bandeau, pas de « bonne réponse » ni piège', /Explication/.test(fb.textContent) && !/Bonne réponse/.test(fb.textContent) && !/Piège/.test(fb.textContent));
  check('juste : #nx « Continuer » dans le bandeau et focalisé', h.$('#nx').textContent.trim() === 'Continuer' && fb.contains(h.$('#nx')) && h.w.document.activeElement === h.$('#nx'));
  check('juste : compteur « ✔ 1 »', cnt(h) === '1');
  check('juste : barre à 1/4', bar(h).style.width === '25%', bar(h).style.width);
  check('juste : aria-valuenow = 1', h.$('.qtop .bar.thick').getAttribute('aria-valuenow') === '1');
  await h.wait(15);
  check('« Signaler une erreur » avant #nx', (() => { const r = h.$('.reportbtn'), n = h.$('#nx'); return !!r && !!(r.compareDocumentPosition(n) & 4); })());
  h.$('#nx').click();
  check('question suivante : bandeau retiré, compteur gardé, barre 25 %', !h.$('.fbanner') && cnt(h) === '1' && bar(h).style.width === '25%' && /Question 2 \/ 4/.test(h.$('.qhead').textContent));

  // --- faux
  pick(h, 0);
  fb = h.$('.fbanner');
  check('faux : bandeau .bad « Pas tout à fait »', !!fb && fb.classList.contains('bad') && /Pas tout à fait/.test(fb.textContent));
  check('faux : bonne réponse, explication et erreur fréquente', /Bonne réponse/.test(fb.textContent) && /Juste \d/.test(fb.textContent) && /Explication/.test(fb.textContent) && /Piège/.test(fb.textContent), fb.textContent);
  check('faux : compteur inchangé « ✔ 1 », barre 2/4', cnt(h) === '1' && bar(h).style.width === '50%');
  check('faux : #nx focalisé', h.w.document.activeElement === h.$('#nx'));

  // --- dernière question : « Voir mon bilan »
  h.$('#nx').click(); pick(h, 1); h.$('#nx').click(); pick(h, 1);
  check('dernière question : libellé « Voir mon bilan »', h.$('#nx').textContent.trim() === 'Voir mon bilan' && cnt(h) === '3' && bar(h).style.width === '100%');
  h.$('#nx').click(); await h.wait(10);
  check('fin : écran de résultat affiché', !h.$('.fbanner') && /3/.test(h.$('#app').textContent));

  // --- ✕ ouvre la confirmation existante
  h = mk(); await h.wait(60); await h.go('#/quiz/a'); await h.wait(20);
  let asked = null; h.w.confirm = m => { asked = m; return false; };
  h.$('.qtop [data-quit]').click();
  check('✕ : confirmation affichée (bilan : reprise possible)', /reprendre/.test(asked || ''), String(asked));
  check('✕ refusé : on reste dans le quiz', /quiz\/a/.test(h.w.location.hash));
  h.w.confirm = () => true; h.$('.qtop [data-quit]').click(); await h.wait(20);
  check('✕ confirmé : retour au cours', h.w.location.hash === '#/course/a', h.w.location.hash);

  // --- bilan : verdict immédiat comme les autres modes (un seul essai)
  h = mk(); await h.wait(60); await h.go('#/quiz/a'); await h.wait(20);
  check('bilan : compteur « ✔ 0 » présent au départ', cnt(h) === '0' && !!h.$('.qcount .sr'));
  pick(h, 0); fb = h.$('.fbanner');
  check('bilan faux : bandeau .bad « Pas tout à fait »', !!fb && fb.classList.contains('bad') && /Pas tout à fait/.test(fb.textContent) && !fb.classList.contains('neutral'), fb && fb.textContent);
  check('bilan faux : bonne réponse, explication et erreur fréquente', /Bonne réponse/.test(fb.textContent) && /Juste \d/.test(fb.textContent) && /Explication \d/.test(fb.textContent) && /Piège \d/.test(fb.textContent), fb.textContent);
  check('bilan faux : choix .good et .bad marqués', !!h.$('.choice.good') && !!h.$('.choice.bad'));
  check('bilan faux : #nx focalisé, compteur inchangé « ✔ 0 »', h.w.document.activeElement === h.$('#nx') && cnt(h) === '0');
  h.$('#nx').click(); pick(h, 1); fb = h.$('.fbanner');
  check('bilan juste : bandeau .good « Correct ! » + explication, sans « Bonne réponse »', fb.classList.contains('good') && /Correct !/.test(fb.textContent) && /Explication \d/.test(fb.textContent) && !/Bonne réponse/.test(fb.textContent), fb.textContent);
  check('bilan juste : compteur passe à « ✔ 1 », barre 50 %', cnt(h) === '1' && bar(h).style.width === '50%');
  await h.wait(15);
  check('bilan : « Signaler une erreur » avant #nx', (() => { const r = h.$('.reportbtn'), n = h.$('#nx'); return !!r && !!(r.compareDocumentPosition(n) & 4); })());

  // --- bilan : réponse saisie fausse = un seul essai, verdict immédiat, pas de seconde saisie
  const hq = await (async () => { const hh = make({ store: { v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [Object.assign(course(), { questions: [{ id: 'T1', type: 'trous', q: 'Le chat ___ sur le toit.', answer: 'dort', accept: ['dort'], explanation: 'Explication T', skill: 'S' }, { id: 'T2', type: 'qcm', q: 'Q2', choices: ['x', 'y'], answer: 1, explanation: 'E2', skill: 'S' }] })], cards: [], decks: [], activity: { days: [] } } }); hh.w.REVIZIO_NOAUTOOK = true; await hh.wait(60); await hh.go('#/quiz/a'); await hh.wait(20); return hh; })();
  if (!hq.$('#ans')) { hq.$('.choice[data-k="1"]').click(); hq.$('#ok').click(); hq.$('#nx').click(); } // l'ordre du bilan est mélangé
  hq.$('#ans').value = 'mange'; hq.$('#chk').click(); fb = hq.$('.fbanner');
  check('bilan saisie fausse : bandeau .bad, bonne réponse, une seule tentative', !!fb && fb.classList.contains('bad') && /Bonne réponse/.test(fb.textContent) && /dort/.test(fb.textContent) && hq.$('#ans').disabled && !hq.$('#chk') && !hq.$('#yes,#no'), fb && fb.textContent);

  // --- reprise d'un brouillon
  h = mk(); await h.wait(60);
  const ids = qsFor().map(q => q.id);
  h.t.db.courses[0].bilanDraft = { ids, i: 2, score: 1, res: [{ id: ids[0], ok: true }, { id: ids[1], ok: false }] };
  await h.go('#/quiz/a'); await h.wait(20);
  check('reprise : barre à la bonne question, compteur « ✔ 1 »', cnt(h) === '1' && bar(h).style.width === '50%' && /Question 3 \/ 4/.test(h.$('.qhead').textContent), bar(h).style.width);
  pick(h, 1);
  check('reprise : réponse juste → compteur « ✔ 2 », brouillon avancé', cnt(h) === '2' && h.t.db.courses[0].bilanDraft.score === 2 && h.t.db.courses[0].bilanDraft.i === 3);

  // --- sons : verdict en bilan comme ailleurs, selon le réglage
  let osc = 0; const AC = function () { this.currentTime = 0; this.destination = {}; this.state = 'running'; this.resume = () => {};
    this.createOscillator = () => ({ type: '', frequency: { value: 0 }, connect() {}, start() { osc++; }, stop() {} });
    this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }); };
  h = mk({ sons: true }); await h.wait(60); h.w.AudioContext = AC;
  await h.go('#/quiz/a'); await h.wait(20); pick(h, 1);
  check('sons : son de verdict en bilan (réglage Sons actif)', osc > 0, String(osc));
  osc = 0; h = mk({ sons: false }); await h.wait(60); h.w.AudioContext = AC; await h.go('#/quiz/a'); await h.wait(20); pick(h, 1);
  check('sons : aucun son en bilan si le réglage Sons est coupé', osc === 0, String(osc));
  h = mk({ sons: true }); await h.wait(60); h.w.AudioContext = AC;
  h.t.db.courses[0].lastMissed = ids; await h.go('#/quiz/a/missed'); await h.wait(20); pick(h, 1);
  check('sons : son de verdict hors bilan', osc > 0, String(osc));
  // sfx : ctx.resume() rejeté → pas de rejet non géré
  let unhandled = false; const onU = () => { unhandled = true; }; process.on('unhandledRejection', onU);
  h = mk({ sons: true }); await h.wait(60);
  h.w.AudioContext = function () { this.currentTime = 0; this.destination = {}; this.state = 'suspended'; this.resume = () => Promise.reject(new Error('refusé'));
    this.createOscillator = () => ({ frequency: {}, connect() {}, start() {}, stop() {} }); this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }); };
  h.t.sfx('good'); await new Promise(r => setTimeout(r, 30)); process.off('unhandledRejection', onU);
  check('sfx : resume() rejeté → capturé', !unhandled);

  // --- #nx décrit par le titre du bandeau
  h = mk(); await h.wait(60); h.t.db.courses[0].lastMissed = ids; await h.go('#/quiz/a/missed'); await h.wait(20); pick(h, 1);
  check('a11y : #nx aria-describedby → titre du bandeau', h.$('#nx').getAttribute('aria-describedby') === 'fbt' && h.$('#fbt').classList.contains('fbtitle'));

  // --- juste à la 2e tentative (saisie, association, ordre) : comptée fausse, bandeau non rouge, pas de « Bonne réponse », pas de son
  const mkLate = async (rawQ, sons) => {
    const hh = make({ store: { v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now(), sons: !!sons }, courses: [Object.assign(course(), { questions: [rawQ, Object.assign({}, rawQ, { id: 'z2', q: rawQ.q + ' bis' })], lastMissed: [rawQ.id, 'z2'] })], cards: [], decks: [], activity: { days: [] } } });
    hh.w.REVIZIO_NOAUTOOK = true; await hh.wait(60); await hh.go('#/quiz/a/missed'); await hh.wait(20); return hh;
  };
  const lateOk = (hh, n) => { const f = hh.$('.fbanner'); check(n + ' : bandeau non rouge « Juste à la 2e tentative »', !!f && !f.classList.contains('bad') && !f.classList.contains('good') && /Juste à la 2e tentative/.test(f.textContent), f && f.textContent);
    check(n + ' : pas de « Bonne réponse », explication gardée', !/Bonne réponse/.test(f.textContent) && /Explication L/.test(f.textContent), f.textContent);
    check(n + ' : compteur inchangé (comptée fausse)', cnt(hh) === '0'); };
  let hl = await mkLate({ id: 'L1', type: 'trous', q: 'Le chat ___ sur le toit.', answer: 'dort', accept: ['dort'], explanation: 'Explication L' });
  hl.$('#ans').value = 'mange'; hl.$('#chk').click(); hl.$('#ans').value = 'dort'; hl.$('#chk').click(); lateOk(hl, 'saisie');
  hl = await mkLate({ id: 'L2', type: 'assoc', q: 'Associe', pairs: [['un', '1'], ['deux', '2'], ['trois', '3']], explanation: 'Explication L' });
  [1, 0, 2].forEach(i => hl.$(`[data-r="${i}"]`).click()); hl.$('#chk').click();
  check('association : 1re tentative fausse → pas de bandeau', !hl.$('.fbanner'));
  [0, 1].forEach(i => { const b = hl.$(`[data-r="${i}"]`); if (b) b.click(); }); hl.$('#chk').click(); lateOk(hl, 'association');
  hl = await mkLate({ id: 'L3', type: 'ordre', q: 'Ordonne', items: ['a', 'b', 'c'], explanation: 'Explication L' });
  [1, 0, 2].forEach(i => hl.$(`.choice[data-i="${i}"]`).click()); hl.$('#chk').click();
  check('ordre : 1re tentative fausse → pas de bandeau', !hl.$('.fbanner'));
  [0, 1, 2].forEach(i => hl.$(`.choice[data-i="${i}"]`).click()); hl.$('#chk').click(); lateOk(hl, 'ordre');
  // aucun son « bad » pour une réponse tardive ; un vrai échec reste rouge avec son
  osc = 0;
  hl = await mkLate({ id: 'L4', type: 'trous', q: 'Le chat ___ sur le toit.', answer: 'dort', accept: ['dort'], explanation: 'Explication L' }, true); hl.w.AudioContext = AC;
  hl.$('#ans').value = 'mange'; hl.$('#chk').click(); hl.$('#ans').value = 'dort'; hl.$('#chk').click();
  check('saisie tardive : aucun son', osc === 0, String(osc));
  hl = await mkLate({ id: 'L5', type: 'trous', q: 'Le chat ___ sur le toit.', answer: 'dort', accept: ['dort'], explanation: 'Explication L' }, true); hl.w.AudioContext = AC;
  hl.$('#ans').value = 'mange'; hl.$('#chk').click(); hl.$('#ans').value = 'vole'; hl.$('#chk').click(); if (hl.$('#no')) hl.$('#no').click();
  check('saisie fausse 2 fois : bandeau rouge, bonne réponse, son', hl.$('.fbanner').classList.contains('bad') && /Bonne réponse/.test(hl.$('.fbanner').textContent) && osc > 0);
  hl = await mkLate({ id: 'L6', type: 'trous', q: 'Le chat ___ sur le toit.', answer: 'dort', accept: ['dort'], explanation: 'Explication L' });
  hl.$('#ans').value = 'dort'; hl.$('#chk').click();
  check('saisie juste du 1er coup : bandeau vert, compteur 1', hl.$('.fbanner').classList.contains('good') && cnt(hl) === '1');
  done();
})();
