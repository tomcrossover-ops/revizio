/* Revue finale : séance du jour dimensionnée sur l'objectif, validation au démarrage, phrases de l'accueil. */
const { make, check, done } = require('./harness');
(async () => {
  const q = i => ({ id: 'q' + i, type: 'qcm', q: 'Question ' + i + ' ?', choices: ['a', 'b'], answer: 0, explanation: 'e', skill: 'S' + (i % 5) });
  const lesson = [0, 1, 2].map(i => ({ title: 'Partie ' + i, content: '- idée', examples: ['ex'] }));
  const course = id => ({ id, subject: 'maths', level: '6e', title: 'Cours ' + id, createdAt: 1, summary: 's', lesson, keyPoints: ['Point clé'], questions: Array.from({ length: 30 }, (_, i) => Object.assign(q(i), { id: id + 'q' + i, q: id + ' Question ' + i + ' ?' })), scores: [], skills: {}, mistakes: [], path: {} });
  const card = i => ({ id: 'k' + i, subject: 'maths', chapter: 'Ch', courseId: null, tag: 'definition', front: 'Carte ' + i + ' ?', back: 'Rép ' + i, explain: '', emoji: '🔢', reversible: false, image: null, createdAt: 1, fwd: { step: 0, due: '2000-01-01', lapses: 0 }, rev: null });
  const mk = (st, cards, courses, act) => make({ store: { v: 2, settings: Object.assign({ name: 'Léo', apiKey: 'k', level: '6e', profileDone: true, lastBackup: Date.now() }, st), courses: courses || [], cards: cards || [], decks: [], activity: Object.assign({ days: [] }, act || {}) } });
  const countable = S => S.steps.filter(s => s.kind === 'card' || s.kind === 'ex').length;

  // --- C1 : la séance vaut l'objectif
  for (const goal of [10, 15, 25]) {
    const h = mk({ dailyGoal: goal }, Array.from({ length: 40 }, (_, i) => card(i)), [course('a'), course('b')]), S = h.t.buildSession();
    check('séance : objectif ' + goal + ' → au moins ' + goal + ' étapes comptables (cartes + exercices)', countable(S) >= goal, goal + ' → ' + countable(S) + ' ' + JSON.stringify(S.counts));
    check('séance : objectif ' + goal + ' → la section de leçon et l\'explication restent facultatives (≤ 1 explication)', S.counts.expl <= 1);
  }
  { const h = mk({ dailyGoal: 15 }, [], [course('a'), course('b')]), S = h.t.buildSession();
    check('séance : sans carte due, les exercices portent l\'objectif (15)', countable(S) >= 15, countable(S)); }
  { const h = mk({ dailyGoal: 15 }, Array.from({ length: 40 }, (_, i) => card(i)), [course('a'), course('b')]), T = h.t;
    T.db.activity.today = { date: T.today(), cards: 8, qs: 4, n: 12, done: false, sticker: '', chestShown: false };
    const S = T.buildSession();
    check('séance : n = 12 sur 15 → petite séance (≈ 10 étapes comptables, pas 15)', countable(S) === 10 && S.total <= 13, countable(S) + ' / ' + S.total);
    T.db.activity.today.n = 0; T.db.activity.today.cards = 0; T.db.activity.today.qs = 0;
    check('séance : n = 0 → séance complète', countable(T.buildSession()) >= 15); }
  { // déroulé réel : cartes seules, objectif 15 puis 25 → finir la séance atteint l'objectif et ouvre la fin avec le coffre prêt
    for (const goal of [15, 25]) {
      const h = mk({ dailyGoal: goal }, Array.from({ length: 40 }, (_, i) => card(i))), { $, $$ } = h, T = h.t;
      await h.go('#/daily/run'); if ($('#go')) $('#go').click();
      let g = 0; while (!/Mini-bilan|Séance terminée|Défi|Quête terminée/.test($('h1') ? $('h1').textContent : '') && g++ < 80) { if ($('#reveal')) { $('#reveal').disabled = false; $('#reveal').click(); $$('.rate')[2].click(); } else if ($('#nx')) $('#nx').click(); await h.wait(5); }
      const st = T.questState();
      check('séance réelle : objectif ' + goal + ' atteint en finissant la séance (n ≥ ' + goal + ', done, 1 autocollant)', st.n >= goal && st.done === true && T.db.activity.stickers.length === 1, JSON.stringify(st));
      check('séance réelle : l\'écran de fin n\'annonce pas de reste à faire', !/Encore \d+ réponse/.test($('#app').textContent));
    }
    const h = mk({ dailyGoal: 25 }, Array.from({ length: 12 }, (_, i) => card(i))), { $, $$ } = h; // peu de contenu : objectif non atteint → « Encore N réponses »
    await h.go('#/daily/run'); if ($('#go')) $('#go').click();
    let g = 0; while (!/Mini-bilan|Séance terminée|Défi|Quête terminée/.test($('h1') ? $('h1').textContent : '') && g++ < 80) { if ($('#reveal')) { $('#reveal').disabled = false; $('#reveal').click(); $$('.rate')[2].click(); } else if ($('#nx')) $('#nx').click(); await h.wait(5); }
    check('fin de séance : objectif non atteint → « Encore N réponses pour ton coffre »', /Encore 13 réponses pour ton coffre/.test($('#app').textContent), $('.endgoal') && $('.endgoal').textContent);
  }
  // --- M1 : journée déjà au-dessus de l'objectif au démarrage
  { const probe = mk({}), T0 = probe.t, td = T0.today();
    const h = mk({}, [], [], { days: [td], today: { date: td, cards: 14, qs: 2, done: false } }); await h.wait(5);
    check('démarrage : 16 réponses ≥ 15 → journée validée avant le rendu (done, autocollant)', h.t.questState().done === true && h.t.db.activity.stickers.length === 1, JSON.stringify(h.t.questState()));
    await h.go('#/'); check('accueil : jamais « Plus que 0 réponse »', !/Plus que 0 réponse/.test(h.$('.goal').textContent), h.$('.goal').textContent);
    check('démarrage : aucune erreur JS', h.errors.length === 0, h.errors.join('|')); }
  done();
})();
