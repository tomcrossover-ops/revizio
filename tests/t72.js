/* Atelier de calcul : la division rejoint l'état, la fusion, le hub et les routes (tâche 4). */
const { make, check, done } = require('./harness');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const J = x => JSON.stringify(x);
  const mk = async store => { const h = make({ store: store || base() }); await h.wait(80); return h; };
  const tile = h => (h.$('.atelier-tile') || { textContent: '' }).textContent;

  let h = await mk(), T = h.t;
  check('défauts : calcState(div)', J(T.calcState('div')) === J({ p: 1, r: [], done: 0, mastered: false }), J(T.calcState('div')));
  let r; for (let i = 0; i < 5; i++) r = T.calcFinish('div', 1, true);
  check('5 réussites au palier 1 → palier 2', r.series === 'passed' && T.calcState('div').p === 2 && T.calcState('div').done === 5, J(r));
  check('les autres opérations restent intactes', T.calcState('add').p === 1 && T.calcState('mul').done === 0);

  check('normCalc accepte div', J(T.normCalc({ div: { p: 3, r: [1, 0], done: 4 } })) === J({ div: { p: 3, r: [1, 0], done: 4 } }), J(T.normCalc({ div: { p: 3, r: [1, 0], done: 4 } })));
  const n = T.normCalc({ div: { p: 99, r: [1, 1, 1, 1, 1, 1], done: -3, m: true }, pow: { p: 2, r: [], done: 1 } });
  check('normCalc borne div et ignore une clé inconnue', J(n) === J({ div: { p: 5, r: [1, 1, 1, 1], done: 0, m: true } }), J(n));

  const old = T.mergeCalc({ add: { p: 2, r: [], done: 5 } }, { sub: { p: 1, r: [], done: 1 } });
  check('ancienne sauvegarde sans div : fusion sans erreur', J(Object.keys(old).sort()) === '["add","sub"]' && !('div' in old), J(old));
  const side = T.mergeCalc({ add: { p: 2, r: [], done: 5 } }, { div: { p: 2, r: [1], done: 6 } });
  check('div d\'un seul côté : conservé', J(side.div) === J({ p: 2, r: [1], done: 6 }) && side.add.p === 2, J(side));
  const m1 = T.mergeCalc({ div: { p: 2, r: [], done: 9 } }, { div: { p: 3, r: [0], done: 1 } });
  check('fusion div : plus grand p', J(m1.div) === J({ p: 3, r: [0], done: 1 }), J(m1));
  const m2 = T.mergeCalc({ div: { p: 5, r: [], done: 30 } }, { div: { p: 5, m: true, r: [], done: 20 } });
  check('fusion div : maîtrisé avant done', m2.div.m === true && m2.div.done === 20, J(m2));
  const m3 = T.mergeCalc({ div: { p: 2, r: [1], done: 4 } }, { div: { p: 2, r: [], done: 7 } });
  check('fusion div : plus grand done', m3.div.done === 7 && J(m3.div.r) === '[]', J(m3));

  /* sauvegarde d'une autre version : calc sans div, ou mal formé */
  const h2 = await mk(base({ activity: { days: [], calc: { add: { p: 2, r: [], done: 3 } } } }));
  check('ancien calc sans div : état par défaut, aucune erreur', h2.t.calcState('div').p === 1 && h2.errors.length === 0, h2.errors.join('|'));

  /* hub et routes */
  await h.go('#/calcul');
  check('hub : 4 cartes, division en dernier', J(h.$$('#app .atelier-op').map(o => o.dataset.op)) === '["add","sub","mul","div"]');
  const dv = h.$('#app .atelier-op[data-op="div"]');
  check('hub : carte Division, palier 2 et lien Commencer', /Division/.test(dv.textContent) && /Palier 2\b/.test(dv.textContent) && !!dv.querySelector('a[href="#/calcul/div"]'));
  check('hub : palier 1 rejouable', !!dv.querySelector('a[href="#/calcul/div/1"]'));
  await h.go('#/calcul/div');
  const cur = T.atelierCurrent();
  check('route #/calcul/div ouvre l\'exercice', cur && cur.op === 'div' && cur.p === 2 && h.w.location.hash === '#/calcul/div', h.w.location.hash);
  check('écran div : mode concentré, titre Division', h.w.document.body.classList.contains('focus') && /Division · palier 2/.test(h.$('.atl-title').textContent));
  check('écran div : pas de « undefined »', !/undefined/.test(h.$('#app').textContent), h.$('#app').textContent);
  await h.go('#/calcul/div/1');
  check('route #/calcul/div/1 : palier 1', T.atelierCurrent() && T.atelierCurrent().p === 1);
  await h.go('#/calcul/div/4');
  check('route #/calcul/div/4 (au-dessus du palier 2) : essai libre, pas de retour au hub', h.w.location.hash === '#/calcul/div/4' && T.atelierCurrent() && T.atelierCurrent().p === 4, h.w.location.hash);
  await h.go('#/calcul/div/6');
  check('route #/calcul/div/6 : retour au hub', h.w.location.hash === '#/calcul' && !T.atelierCurrent(), h.w.location.hash);
  await h.go('#/calcul');
  check('hub : division, les 5 paliers sont des liens, P3 à P5 en essai libre', [1, 2, 3, 4, 5].every(i => !!h.$('#app .atelier-op[data-op="div"] a[href="#/calcul/div/' + i + '"]')) && h.$$('#app .atelier-op[data-op="div"] a.free').length === 3);
  check('aucune erreur jsdom (hub + routes)', h.errors.length === 0, h.errors.join('|'));

  /* tuile d'accueil */
  const h3 = await mk(base({ activity: { days: [], calc: { div: { p: 3, r: [], done: 11 } } } }));
  check('accueil : « Division P3 »', /Division P3/.test(tile(h3)) && h3.errors.length === 0, tile(h3));
  const h4 = await mk();
  check('accueil : division jamais commencée absente', !/Division/.test(tile(h4)), tile(h4));
  done();
})();
