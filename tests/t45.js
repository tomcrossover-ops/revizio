const { make, check, done } = require('./harness');
(async () => {
  const N = 5, qsFor = () => Array.from({ length: N }, (_, i) => ({ id: 'q' + i, type: 'qcm', q: 'Question numéro ' + i, choices: ['Faux ' + i, 'Juste ' + i, 'Autre ' + i], answer: 1, explanation: 'Explication ' + i, pitfall: 'Piège ' + i, skill: 'S' }));
  const course = () => ({ id: 'a', subject: 'maths', level: '6e', title: 'Cours a', createdAt: 1, lastOpened: 1, summary: 's', lesson: [], keyPoints: [], questions: qsFor(), scores: [], skills: { S: { r: [0, 0, 0] } }, mistakes: [], path: {} });
  const mk = () => { const h = make({ store: { v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [course()], cards: [], decks: [], activity: { days: [] } } }); h.w.REVIZIO_NOAUTOOK = true; h.w.matchMedia = q => ({ matches: false, media: q }); return h; };
  const pick = (h, k) => { h.$(`.choice[data-k="${k}"]`).click(); h.$('#ok').click(); };
  // joue le quiz : keys[i] = choix (1 = juste) ; renvoie après clic sur « Voir mon bilan » (synchrone)
  const play = (h, keys) => { keys.forEach((k, i) => { pick(h, k); h.$('#nx').click(); }); };
  // neutralise la quête du jour (+50 XP) pour mesurer la part « quiz » de db.activity.xp
  const noQuest = h => { const T = h.t; T.db.activity.today = { date: (d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(new Date()), cards: 0, qs: 0, done: true }; };
  const xpOf = h => h.t.db.activity.xp || 0;

  // --- 100 %
  let h = mk(); await h.wait(60); noQuest(h);
  await h.go('#/quiz/a'); await h.wait(20);
  const x0 = xpOf(h);
  play(h, [1, 1, 1, 1, 1]);
  let eh = h.$('.endhero');
  check('100 % : bloc .endhero présent', !!eh);
  check('100 % : score 5/5 conservé', !!eh && /5\/5/.test(eh.textContent) && !!h.$('.score'), eh && eh.textContent);
  check('100 % : « +30 XP » (5 × 6)', !!eh && /\+30 XP/.test(eh.textContent), eh && eh.textContent);
  check('100 % : « Précision 100 % »', !!eh && /Précision\s*100\s?%/.test(eh.textContent), eh && eh.textContent);
  check('100 % : message conservé dans le bloc', !!eh && /Magnifique/.test(eh.textContent));
  check('100 % : XP affiché = hausse réelle de db.activity.xp (hors quête)', xpOf(h) - x0 === 30, String(xpOf(h) - x0));
  check('100 % : confettis présents', h.$$('.confetti i.cf').length === 30, String(h.$$('.confetti i.cf').length));
  check('100 % : couronne « Chapitre validé » conservée', /Chapitre validé/.test(h.$('#app').textContent));
  await h.wait(40);
  check('100 % : confettis retirés après le délai', h.$$('.confetti').length === 0);

  // --- sfx('end') seulement si >= 50 %
  h = mk(); await h.wait(60); noQuest(h);
  let ends = 0; h.w.AudioContext = function () { this.currentTime = 0; this.destination = {}; this.state = 'running'; this.resume = () => {};
    this.createOscillator = () => ({ type: '', frequency: { value: 0 }, connect() {}, start() { ends++; }, stop() {} });
    this.createGain = () => ({ gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }); };
  h.t.db.settings.sons = true;
  await h.go('#/quiz/a'); await h.wait(20);
  play(h, [0, 0, 0, 0]); pick(h, 0); ends = 0; // les sons de verdict ont déjà joué : on ne mesure que celui de la fin
  h.$('#nx').click();
  check('0 % : aucun son de fin', ends === 0, String(ends));
  h = mk(); await h.wait(60); noQuest(h); ends = 0;
  h.w.AudioContext = function () { this.currentTime = 0; this.destination = {}; this.state = 'running'; this.resume = () => {};
    this.createOscillator = () => ({ type: '', frequency: { value: 0 }, connect() {}, start() { ends++; }, stop() {} });
    this.createGain = () => ({ gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }); };
  h.t.db.settings.sons = true;
  await h.go('#/quiz/a'); await h.wait(20);
  play(h, [1, 1, 1, 0]); pick(h, 0); ends = 0;
  h.$('#nx').click();
  check('60 % : son de fin joué', ends > 0, String(ends));
  eh = h.$('.endhero');
  check('60 % : confettis présents, « +18 XP », précision 60 %', h.$$('.confetti i.cf').length === 30 && /\+18 XP/.test(eh.textContent) && /Précision\s*60\s?%/.test(eh.textContent), eh && eh.textContent);

  // --- 40 % : pas de confettis
  h = mk(); await h.wait(60); noQuest(h);
  await h.go('#/quiz/a'); await h.wait(20);
  let y0 = xpOf(h);
  play(h, [1, 1, 0, 0, 0]);
  eh = h.$('.endhero');
  check('40 % : .endhero, « +12 XP », précision 40 %', !!eh && /\+12 XP/.test(eh.textContent) && /Précision\s*40\s?%/.test(eh.textContent) && xpOf(h) - y0 === 12, eh && eh.textContent);
  check('40 % : aucun confetti', h.$$('.confetti').length === 0);
  check('40 % : message « À retravailler » conservé', /À retravailler/.test(eh.textContent));

  // --- 0 bonne réponse : « +0 XP », pas de crash, « Revoir mes erreurs » intact
  h = mk(); await h.wait(60); noQuest(h);
  await h.go('#/quiz/a'); await h.wait(20);
  y0 = xpOf(h);
  play(h, [0, 0, 0, 0, 0]);
  eh = h.$('.endhero');
  check('0 correct : « +0 XP », 0/5, précision 0 %', !!eh && /\+0 XP/.test(eh.textContent) && /0\/5/.test(eh.textContent) && /Précision\s*0\s?%/.test(eh.textContent) && xpOf(h) === y0, eh && eh.textContent);
  check('0 correct : aucun confetti', h.$$('.confetti').length === 0);
  check('0 correct : « Revoir mes erreurs » présent', /Revoir mes erreurs/.test(h.$('#acts').textContent) && h.$('#errs').hidden === true);
  h.$('#seeErr').click();
  const errs = h.$('#errs');
  check('« Revoir mes erreurs » : liste dépliée avec bonne réponse, explication et erreur fréquente', !errs.hidden && errs.querySelectorAll('.card').length === 5 && /Réponse : Juste 0/.test(errs.textContent) && /Explication 0/.test(errs.textContent) && /Erreur fréquente : Piège 0/.test(errs.textContent), errs.textContent.slice(0, 200));
  check('0 correct : compétences, plan et actions toujours là', /Mes compétences/.test(h.$('#app').textContent) && /Mon plan de révision/.test(h.$('#app').textContent) && !!h.$('a[href="#/quiz/a/missed"]'));
  check('un seul bloc .endhero, un seul .score', h.$$('.endhero').length === 1 && h.$$('.score').length === 1);

  // --- quiz ciblé (mode) avec cours : XP identique à la règle
  h = mk(); await h.wait(60); noQuest(h);
  await h.go('#/quiz/a/weak'); await h.wait(20);
  y0 = xpOf(h);
  const nq = h.$$('.qhead .muted')[0].textContent.match(/\/ (\d+)/)[1] | 0;
  play(h, Array(nq).fill(1));
  eh = h.$('.endhero');
  check('quiz ciblé : XP affiché = hausse réelle', !!eh && new RegExp('\\+' + nq * 6 + ' XP').test(eh.textContent) && xpOf(h) - y0 === nq * 6, (eh && eh.textContent) + ' / ' + (xpOf(h) - y0));

  // --- mini-quiz : les résultats portent c (le cours) → XP réellement gagné ; affichage = réel
  h = mk(); await h.wait(60); noQuest(h);
  await h.go('#/quiz/mini'); await h.wait(20);
  check('mini-quiz : démarre', /Mini-quiz/.test(h.$('.qhead').textContent), h.$('#app').textContent.slice(0, 80));
  y0 = xpOf(h);
  const nm = h.$$('.qhead .muted')[0].textContent.match(/\/ (\d+)/)[1] | 0;
  play(h, [1, 0].concat(Array(nm).fill(1)).slice(0, nm));
  eh = h.$('.endhero');
  const realGain = xpOf(h) - y0, shown = eh && (eh.textContent.match(/\+(\d+) XP/) || [])[1];
  check('mini-quiz : .endhero, XP affiché = hausse réelle', !!eh && shown !== undefined && +shown === realGain && realGain === (nm - 1) * 6, `${shown} / ${realGain}`);
  check('mini-quiz : confettis selon le seuil (≥ 50 %)', (h.$$('.confetti i.cf').length === 30) === ((nm - 1) / nm >= .5));

  // --- reduced motion : pas de confetti mais le bloc est là
  h = mk(); await h.wait(60); noQuest(h);
  h.w.matchMedia = q => ({ matches: true, media: q });
  await h.go('#/quiz/a'); await h.wait(20);
  play(h, [1, 1, 1, 1, 1]);
  check('reduced-motion : .endhero sans confetti', !!h.$('.endhero') && h.$$('.confetti').length === 0);

  check('aucune erreur jsdom', h.errors.length === 0, h.errors.join('|'));
  done();
})();
