/* Atelier de calcul : données de maîtrise (db.activity.calc), paliers, migrate, sauvegarde et fusion.
   Format : calc[op] = { p: 1..5, r: (0|1)[] ≤ 5, done: n, m?: true } ; `m` = palier 5 validé (p reste 5). */
const { make, check, done } = require('./harness');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const mk = store => { const h = make({ store: store || base() }); return h; };
  const J = x => JSON.stringify(x);
  /* joue une série de 5 : `oks` = tableau de 5 booléens au palier courant */
  const play = (T, op, oks) => { let last; for (const ok of oks) last = T.calcFinish(op, T.calcState(op).p, ok); return last; };
  const P = true, F = false;

  let h = mk(); await h.wait(80); let T = h.t;
  check('API exposée', typeof T.calcState === 'function' && typeof T.calcFinish === 'function');

  /* défauts */
  check('défauts : calcState d\'un db neuf', J(T.calcState('add')) === J({ p: 1, r: [], done: 0, mastered: false }), J(T.calcState('add')));
  check('défauts : db.activity.calc normalisé à {}', J(T.db.activity.calc) === '{}', J(T.db.activity.calc));
  check('calcState ne crée rien', J(T.db.activity.calc) === '{}');
  let threw = false; try { T.calcFinish('pow', 1, true); } catch (e) { threw = e.name === 'RangeError'; }
  check('calcFinish : opération inconnue lève RangeError', threw);
  for (const bad of [0, 6, 2.5, '3', NaN]) { threw = false; try { T.calcFinish('add', bad, true); } catch (e) { threw = e.name === 'RangeError'; } check('calcFinish : palier invalide ' + J(bad) + ' lève RangeError', threw); }
  check('rien touché après les erreurs', J(T.db.activity.calc) === '{}' && T.db.activity.xp === 0);
  /* essai libre : palier au-dessus du palier débloqué */
  { const qs0 = T.questState().qs;
    let r = T.calcFinish('add', 3, true);
    check('essai libre (p 3 > 1) : ne lève pas, p/r/m inchangés, done +1, résultat mémorisé dans t (3.44.3)', r.series === 'continue' && r.p === 1 && J(r.r) === '[]' && J(r.t) === '[1]' && J(T.calcState('add')) === J({ p: 1, r: [], done: 1, mastered: false, t: { p: 3, r: [1] } }), J(r) + J(T.calcState('add')));
    check('essai libre : compte comme un rejeu pour l\'objectif du jour', T.questState().qs === qs0 + 1);
    T.calcFinish('add', 5, false);
    check('essai libre p 5 raté : toujours p 1, r [], done 2 ; l\'essai change de palier : t repart de zéro au palier 5 (3.44.3)', J(T.calcState('add')) === J({ p: 1, r: [], done: 2, mastered: false, t: { p: 5, r: [0] } }));
    T.calcFinish('add', 1, true); T.calcFinish('add', 4, true);
    check('essai libre au milieu d\'une série : r intact (t suit l\'essai : palier 4)', J(T.calcState('add').r) === '[1]' && T.calcState('add').done === 4 && T.calcState('add').p === 1 && J(T.calcState('add').t) === J({ p: 4, r: [1] }));
    T.db.activity.calc = {}; }

  /* série en cours */
  let r = T.calcFinish('add', 1, true);
  check('1er exercice : continue, r [1]', r.series === 'continue' && r.p === 1 && J(r.r) === '[1]', J(r));
  check('1er exercice : done 1', T.calcState('add').done === 1);
  T.calcFinish('add', 1, false); T.calcFinish('add', 1, true);
  check('r garde l\'ordre 1,0,1', J(T.calcState('add').r) === '[1,0,1]');

  /* 5/5 */
  h = mk(); await h.wait(80); T = h.t;
  r = play(T, 'add', [P, P, P, P, P]);
  check('5/5 : passed, p 2, r []', r.series === 'passed' && r.p === 2 && J(r.r) === '[]' && T.calcState('add').p === 2 && J(T.calcState('add').r) === '[]', J(r));
  check('5/5 : done 5, pas mastered', T.calcState('add').done === 5 && !T.calcState('add').mastered);
  check('opérations indépendantes', T.calcState('sub').p === 1 && T.calcState('mul').p === 1);

  /* 4/5 passe, 3/5 échoue */
  h = mk(); await h.wait(80); T = h.t;
  r = play(T, 'sub', [P, F, P, P, P]);
  check('4/5 : passed', r.series === 'passed' && r.p === 2);
  r = play(T, 'sub', [P, F, F, P, P]);
  check('3/5 : failed, p inchangé, r []', r.series === 'failed' && r.p === 2 && J(r.r) === '[]' && T.calcState('sub').p === 2, J(r));
  r = play(T, 'sub', [F, F, F, F, F]);
  check('0/5 : failed', r.series === 'failed' && T.calcState('sub').p === 2);
  r = play(T, 'sub', [F, P, P, P, P]);
  check('4/5 avec erreur au début : passed', r.series === 'passed' && T.calcState('sub').p === 3);

  /* maîtrise */
  h = mk(); await h.wait(80); T = h.t;
  for (let i = 0; i < 4; i++) play(T, 'mul', [P, P, P, P, P]);
  check('p 5 atteint, pas encore maîtrisé', T.calcState('mul').p === 5 && !T.calcState('mul').mastered);
  r = play(T, 'mul', [P, P, F, P, P]);
  check('P5 validé : passed, p reste 5, mastered', r.series === 'passed' && r.p === 5 && T.calcState('mul').p === 5 && T.calcState('mul').mastered && J(T.calcState('mul').r) === '[]', J(r));
  check('mastered mémorisé par m:true', T.db.activity.calc.mul.m === true);
  play(T, 'mul', [F, F, F, F, F]);
  check('mastered ne se perd pas après un échec au palier 5', T.calcState('mul').mastered && T.calcState('mul').p === 5);
  play(T, 'mul', [P, P, P, P, P]);
  check('p ne dépasse jamais 5', T.calcState('mul').p === 5 && T.calcState('mul').done === 35);

  /* rejouer un palier plus bas */
  h = mk(); await h.wait(80); T = h.t;
  play(T, 'add', [P, P, P, P, P]); play(T, 'add', [P, P, P, P, P]); // p 3
  T.calcFinish('add', 3, true); T.calcFinish('add', 3, false);
  const before = J(T.calcState('add')), qs0 = T.questState().qs, days0 = T.db.activity.days.length;
  r = T.calcFinish('add', 1, true);
  const after = T.calcState('add');
  check('rejeu palier 1 : continue, r et p intacts', r.series === 'continue' && r.p === 3 && J(after.r) === '[1,0]' && after.p === 3, J(r) + J(after));
  check('rejeu : done incrémenté', after.done === JSON.parse(before).done + 1);
  check('rejeu : compte pour l\'objectif du jour', T.questState().qs === qs0 + 1);
  r = T.calcFinish('add', 2, false);
  check('rejeu palier 2 raté : r intact, done +1', J(T.calcState('add').r) === '[1,0]' && T.calcState('add').done === JSON.parse(before).done + 2);
  for (let i = 0; i < 6; i++) T.calcFinish('add', 1, true);
  check('rejeu répété ne fait jamais avancer ni échouer la série', J(T.calcState('add').r) === '[1,0]' && T.calcState('add').p === 3);

  /* XP, objectif, série (streak) */
  h = mk(); await h.wait(80); T = h.t;
  const xp0 = T.db.activity.xp, qq = T.questState().qs;
  T.calcFinish('add', 1, true);
  check('XP : +quizOk si réussi', T.db.activity.xp === xp0 + T.XP_GAIN.quizOk, T.db.activity.xp);
  T.calcFinish('add', 1, false);
  check('XP : rien si raté', T.db.activity.xp === xp0 + T.XP_GAIN.quizOk);
  check('objectif du jour : +1 par exercice terminé, réussi ou non', T.questState().qs === qq + 2);
  check('markActivity : aujourd\'hui dans les jours actifs', T.db.activity.days.includes(T.today()));
  check('sauvegardé dans le stockage', JSON.parse(h.w.localStorage.getItem('revizio.v1')).activity.calc.add.done === 2);
  check('aucune erreur jsdom (jeu)', h.errors.length === 0, h.errors.join('|'));

  /* migrate robuste */
  const mig = calc => { const hh = mk(base({ activity: { days: [], calc } })); return hh; };
  for (const [label, bad] of [['tableau', []], ['nombre', 42], ['chaîne', 'x'], ['null', null], ['booléen', true]]) {
    const hh = mig(bad); await hh.wait(60);
    check(`migrate : calc = ${label} -> {}`, J(hh.t.db.activity.calc) === '{}' && hh.t.calcState('add').p === 1, J(hh.t.db.activity.calc));
  }
  { const hh = mig({ add: { p: 99, r: [], done: 3 }, sub: { p: -3, r: [], done: 1 }, mul: { p: 'x', r: [], done: 'y' } }); await hh.wait(60);
    const c = hh.t.db.activity.calc;
    check('migrate : p 99 -> 5, -3 -> 1, \'x\' -> 1, done non entier -> 0', c.add.p === 5 && c.sub.p === 1 && c.mul.p === 1 && c.mul.done === 0 && c.add.done === 3, J(c)); }
  { const hh = mig({ add: { p: 2.7, r: ['x', 1, 1, 1, 1, 1, 1], done: -4 }, sub: { p: 2, r: [1, 0, 2, '1', true, null, 1, 1], done: 2.5 }, mul: 'n' }); await hh.wait(60);
    const c = hh.t.db.activity.calc;
    check('migrate : r tronqué à 5 et borné à 0/1', c.add.r.length <= 5 && c.add.r.every(x => x === 0 || x === 1) && c.sub.r.length <= 5 && c.sub.r.every(x => x === 0 || x === 1), J(c));
    check('migrate : p décimal -> entier borné, done négatif/décimal -> entier ≥ 0', Number.isInteger(c.add.p) && c.add.p >= 1 && c.add.p <= 5 && c.add.done === 0 && Number.isInteger(c.sub.done) && c.sub.done >= 0, J(c));
    check('migrate : entrée mal formée (chaîne) ignorée', c.mul === undefined || J(c.mul) === J({ p: 1, r: [], done: 0 }), J(c.mul)); }
  { const hh = mig({ add: { p: 2, r: [1], done: 1, zzz: 9 }, pow: { p: 3, r: [], done: 4 }, __proto__x: 1, sub: { p: 3, m: true, r: [], done: 2 } }); await hh.wait(60);
    const c = hh.t.db.activity.calc;
    check('migrate : clés inconnues supprimées (opérations et champs)', J(Object.keys(c).sort()) === '["add","sub"]' && c.add.zzz === undefined, J(c));
    check('migrate : m:true hors palier 5 retiré', c.sub.m === undefined && !hh.t.calcState('sub').mastered, J(c.sub));
    check('migrate : aucune erreur jsdom', hh.errors.length === 0, hh.errors.join('|')); }
  { const hh = mig({ mul: { p: 5, m: true, r: [1, 1], done: 30 } }); await hh.wait(60);
    check('migrate : maîtrise valide conservée', hh.t.calcState('mul').mastered && hh.t.calcState('mul').p === 5 && J(hh.t.calcState('mul').r) === '[1,1]'); }
  { const hh = mig({ add: { p: 2 } }); await hh.wait(60);
    check('migrate : champs manquants complétés', J(hh.t.db.activity.calc.add) === J({ p: 2, r: [], done: 0 }), J(hh.t.db.activity.calc.add)); }
  { const hh = mig({ add: { p: 3, r: [1, 0], done: 7 } }); await hh.wait(60);
    const once = J(hh.t.db.activity.calc); hh.t.migrate(hh.t.db); check('migrate : idempotent', J(hh.t.db.activity.calc) === once); }

  /* sauvegarde -> restauration identique */
  h = mk(); await h.wait(80); T = h.t;
  play(T, 'add', [P, P, P, P, P]); play(T, 'sub', [P, P, F, P, P]); T.calcFinish('sub', 2, true); T.calcFinish('sub', 2, false);
  for (let i = 0; i < 4; i++) play(T, 'mul', [P, P, P, P, P]); play(T, 'mul', [P, P, P, P, P]);
  const snapA = J(T.db.activity.calc);
  const bk = JSON.parse(J(T.backupData()));
  check('sauvegarde : contient calc', J(bk.activity.calc) === snapA);
  let h2 = mk(); await h2.wait(80);
  h2.t.applyBackup(bk, 'replace');
  check('restauration (replace) identique', J(h2.t.db.activity.calc) === snapA, J(h2.t.db.activity.calc));
  check('restauration : mastered et séries conservés', h2.t.calcState('mul').mastered && J(h2.t.calcState('sub').r) === '[1,0]');
  let h3 = mk(); await h3.wait(80); h3.t.applyBackup(bk, 'merge');
  check('restauration (merge sur neuf) identique', J(h3.t.db.activity.calc) === snapA, J(h3.t.db.activity.calc));
  { const old = JSON.parse(J(bk)); delete old.activity.calc; const h4 = mk(); await h4.wait(80); h4.t.applyBackup(old, 'replace');
    check('ancienne sauvegarde sans calc : défauts, aucune erreur', J(h4.t.db.activity.calc) === '{}' && h4.errors.length === 0); }

  /* fusion : deux appareils simulés */
  const dev = async () => { const d = mk(); await d.wait(80); return d; };
  const via = (from, to, mode = 'merge') => to.t.applyBackup(JSON.parse(J(from.t.backupData())), mode);
  { const A = await dev(), B = await dev();
    play(A.t, 'add', [P, P, P, P, P]); play(A.t, 'add', [P, P, P, P, P]); A.t.calcFinish('add', 3, true); A.t.calcFinish('add', 3, false); // A : p 3, r [1,0], done 12
    B.t.calcFinish('add', 1, true); B.t.calcFinish('add', 1, true); B.t.calcFinish('add', 1, false); // B : p 1, r [1,1,0]
    via(A, B);
    check('fusion : appareil p3 sur p1 -> p3, r du gagnant', B.t.calcState('add').p === 3 && J(B.t.calcState('add').r) === '[1,0]' && B.t.calcState('add').done === 12, J(B.t.db.activity.calc.add));
    check('fusion : A inchangé par l\'envoi', A.t.calcState('add').p === 3);
    const C = await dev(); play(C.t, 'add', [P, P, P, P, P]); C.t.calcFinish('add', 2, true); // C : p 2
    via(C, A);
    check('fusion inverse : pas de régression de palier', A.t.calcState('add').p === 3 && J(A.t.calcState('add').r) === '[1,0]' && A.t.calcState('add').done === 12, J(A.t.db.activity.calc.add));
    via(A, A); check('fusion avec soi-même : stable', A.t.calcState('add').p === 3 && A.t.calcState('add').done === 12);
    check('aucune erreur jsdom (fusion)', A.errors.length + B.errors.length + C.errors.length === 0); }
  { // égalité de p : le plus grand done gagne, r suit
    const A = await dev(), B = await dev();
    play(A.t, 'sub', [P, P, P, P, P]); A.t.calcFinish('sub', 2, true); // p2 done 6 r [1]
    play(B.t, 'sub', [P, P, P, P, P]); B.t.calcFinish('sub', 2, true); B.t.calcFinish('sub', 2, true); B.t.calcFinish('sub', 2, false); // p2 done 8 r [1,1,0]
    via(B, A);
    check('fusion p égal : plus grand done gagne, r suit', A.t.calcState('sub').done === 8 && J(A.t.calcState('sub').r) === '[1,1,0]', J(A.t.db.activity.calc.sub));
    via(A, B); check('fusion p égal : stable dans l\'autre sens', B.t.calcState('sub').done === 8 && J(B.t.calcState('sub').r) === '[1,1,0]'); }
  { // maîtrise : mastered gagne à p égal (5) même avec moins de done ; jamais de perte de maîtrise
    const A = await dev(), B = await dev();
    for (let i = 0; i < 5; i++) play(A.t, 'mul', [P, P, P, P, P]); // mastered done 25
    for (let i = 0; i < 4; i++) play(B.t, 'mul', [P, P, P, P, P]); for (let i = 0; i < 4; i++) play(B.t, 'mul', [F, F, F, F, F]); play(B.t, 'mul', [P, P, P]); // p5 non maîtrisé done 43
    check('prérequis : B p5 non maîtrisé, done 43', B.t.calcState('mul').p === 5 && !B.t.calcState('mul').mastered && B.t.calcState('mul').done === 43, J(B.t.db.activity.calc.mul));
    via(A, B); check('fusion : mastered l\'emporte sur un done plus grand à p égal', B.t.calcState('mul').mastered && J(B.t.calcState('mul').r) === '[]', J(B.t.db.activity.calc.mul));
    const C = await dev(); for (let i = 0; i < 4; i++) play(C.t, 'mul', [P, P, P, P, P]); play(C.t, 'mul', [P, P]);
    via(C, A); check('fusion inverse : maîtrise jamais perdue', A.t.calcState('mul').mastered); }
  { // opérations indépendantes : chaque côté gagne sur son opération
    const A = await dev(), B = await dev();
    play(A.t, 'add', [P, P, P, P, P]); play(B.t, 'sub', [P, P, P, P, P]); play(B.t, 'sub', [P, P, P, P, P]);
    via(B, A); via(A, B);
    check('fusion : opérations fusionnées indépendamment (A et B identiques)', A.t.calcState('add').p === 2 && A.t.calcState('sub').p === 3 && ['add', 'sub', 'mul'].every(o => J(A.t.db.activity.calc[o]) === J(B.t.db.activity.calc[o])), J(A.t.db.activity.calc) + J(B.t.db.activity.calc)); }
  { // sauvegarde malformée fusionnée : aucune erreur, aucune régression
    const A = await dev(); play(A.t, 'add', [P, P, P, P, P]);
    const bad = JSON.parse(J(A.t.backupData())); bad.activity.calc = { add: { p: 99, r: 'abc', done: 'x' }, sub: [], bogus: 1 };
    A.t.applyBackup(bad, 'merge');
    check('fusion d\'une sauvegarde malformée : p borné, aucune régression', A.t.calcState('add').p === 5 && A.t.calcState('sub').p === 1 && A.errors.length === 0, J(A.t.db.activity.calc)); }
  { // aucune régression si l'entrant n'a pas calc du tout
    const A = await dev(); play(A.t, 'add', [P, P, P, P, P]);
    const old = JSON.parse(J(A.t.backupData())); delete old.activity.calc; A.t.applyBackup(old, 'merge');
    check('fusion d\'une ancienne sauvegarde : palier conservé', A.t.calcState('add').p === 2); }
  { // une série se réinitialise à 5 : migrate et la fusion plafonnent r à 4 entrées (les 4 premières)
    const hh = mk(base({ activity: { days: [], calc: { add: { p: 2, r: [1, 0, 1, 1, 1, 1, 0], done: 9 }, sub: { p: 1, r: [1, 1, 1, 1], done: 4 }, mul: { p: 3, r: ['x', 1, 0, null, 1, 0, 1, 1], done: 1 } } } })); await hh.wait(60);
    const c = hh.t.db.activity.calc;
    check('migrate : r plafonné à 4 entrées (les premières)', J(c.add.r) === '[1,0,1,1]' && J(c.sub.r) === '[1,1,1,1]' && J(c.mul.r) === '[1,0,1,0]', J(c));
    check('migrate : plafond de r, calcState cohérent', hh.t.calcState('add').r.length === 4 && hh.t.calcState('mul').r.length === 4);
    const out = hh.t.mergeCalc({ add: { p: 2, r: [1, 1, 1, 1, 1], done: 3 } }, {}), out2 = hh.t.mergeCalc({}, { add: { p: 2, r: [0, 0, 0, 0, 0, 0], done: 3 } });
    check('mergeCalc : r plafonné à 4 aussi côté local seul et côté entrant seul', J(out.add.r) === '[1,1,1,1]' && J(out2.add.r) === '[0,0,0,0]', J(out) + J(out2));
    const hs = mk(); await hs.wait(60); for (let i = 0; i < 4; i++) hs.t.calcFinish('add', 1, true);
    check('un calcFinish ne laisse jamais plus de 4 résultats en cours', hs.t.calcState('add').r.length === 4 && hs.t.calcFinish('add', 1, true).r.length === 0); }
  { // égalité totale (même p, même maîtrise, même done) : le local (1er argument) reste, r compris ; le sens de l'appel décide
    const L = { add: { p: 2, r: [1], done: 5 } }, R = { add: { p: 2, r: [0, 0], done: 5 } };
    check('mergeCalc égalité : le local garde son r', J(h.t.mergeCalc(L, R).add) === J({ p: 2, r: [1], done: 5 }), J(h.t.mergeCalc(L, R)));
    check('mergeCalc égalité : sens inversé, l\'autre devient local', J(h.t.mergeCalc(R, L).add) === J({ p: 2, r: [0, 0], done: 5 }), J(h.t.mergeCalc(R, L)));
    const M = { mul: { p: 5, m: true, r: [], done: 30 } }, N = { mul: { p: 5, m: true, r: [1, 0], done: 30 } };
    const rr = x => J(x.r) + x.done + x.m;
    check('mergeCalc égalité (maîtrise) : le local reste', rr(h.t.mergeCalc(M, N).mul) === rr(M.mul) && rr(h.t.mergeCalc(N, M).mul) === rr(N.mul));
    const res = h.t.mergeCalc(L, R); res.add.r.push(1);
    check('mergeCalc égalité : résultat indépendant des entrées (pas d\'alias)', J(L.add.r) === '[1]' && J(R.add.r) === '[0,0]');
    const A = await dev(), B = await dev(); A.t.calcFinish('add', 1, true); B.t.calcFinish('add', 1, false);
    via(B, A); check('égalité par applyBackup (merge) : l\'appareil local garde sa série', J(A.t.calcState('add').r) === '[1]' && A.t.calcState('add').done === 1, J(A.t.db.activity.calc.add)); }
  done();
})();
