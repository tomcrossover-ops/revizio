const { make, check, done } = require('./harness');
(async () => {
  const mk = act => make({ store: { v: 2, settings: { apiKey: 'k', level: '6e', profileDone: true }, courses: [], cards: [], decks: [], activity: Object.assign({ days: [] }, act || {}) } });
  const off = (T, ...ns) => ns.map(n => T.addDays(T.today(), n)); // jours relatifs à aujourd'hui (0 = aujourd'hui, -1 = hier…)
  const run = (T, from, len) => Array.from({ length: len }, (_, i) => T.addDays(T.today(), from - i)).reverse();

  // --- ancien comportement inchangé sans joker
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().days = off(T, -2, -1, 0); check('série : aujourd\'hui + 2 jours précédents = 3', T.streak() === 3);
    A().days = off(T, -2, -1); check('série : aujourd\'hui vide, hier compte', T.streak() === 2);
    A().days = off(T, -3, -2); check('série : rien hier ni aujourd\'hui = 0', T.streak() === 0);
    A().days = off(T, -4, -3, -1, 0); check('série : trou d\'un jour sans joker = 2', T.streak() === 2);
    const before = JSON.stringify(T.db); T.streak(); T.realStreak();
    check('série : streak() et realStreak() sont pures', JSON.stringify(T.db) === before);
    A().days = off(T, -3, -2); A().jokers = 0; A().jokerMilestone = 14;
    check('série : sans joker, 2 jours manqués → brisée, palier remis à 0', T.applyJoker() === 'broken' && A().jokerMilestone === 0 && A().jokers === 0 && A().jokerDays.length === 0);
    A().days = off(T, -2, -1, 0); check('série : jours à jour → none', T.applyJoker() === 'none');
    A().days = []; check('série : aucun jour → none, pas d\'exception', T.applyJoker() === 'none' && T.streak() === 0);
  }

  // --- 1 jour manqué + joker
  { const h = mk({ days: [], jokers: 1 }), T = h.t, A = () => T.db.activity;
    A().days = off(T, -4, -3, -2); const d0 = A().days.slice();
    check('joker : 1 jour manqué + joker → used', T.applyJoker() === 'used');
    check('joker : joker consommé, hier couvert, days intact', A().jokers === 0 && JSON.stringify(A().jokerDays) === JSON.stringify(off(T, -1)) && JSON.stringify(A().days) === JSON.stringify(d0));
    check('joker : la série continue (4)', T.streak() === 4, T.streak());
    const t = h.$('#toast'); check('joker : message bienveillant affiché', t && !t.hidden && h.t.MASCOT_LINES.jokerUtilise.some(l => t.textContent.includes(l)) && !/rat|perdu|échou|tard/i.test(t.textContent), t && t.textContent);
    // réouverture le même jour
    A().jokers = 2; const j = JSON.stringify(A());
    check('joker : réouverture le même jour → none, aucun second joker', T.applyJoker() === 'none' && T.applyJoker() === 'none' && JSON.stringify(A()) === j);
  }

  // --- 2 jours manqués + joker : brisée, joker conservé
  { const h = mk({ jokers: 1, jokerMilestone: 7 }), T = h.t, A = () => T.db.activity;
    A().days = off(T, -4, -3);
    check('série : 2 jours manqués + joker → broken', T.applyJoker() === 'broken');
    check('série : joker conservé, rien couvert, palier à 0, série 0', A().jokers === 1 && A().jokerDays.length === 0 && A().jokerMilestone === 0 && T.streak() === 0);
  }

  // --- markActivity : le joker couvre hier avant que aujourd'hui soit compté
  { const h = mk({ jokers: 1 }), T = h.t, A = () => T.db.activity;
    A().days = off(T, -3, -2); T.markActivity();
    check('joker : markActivity après 1 jour manqué couvre hier', A().jokers === 0 && A().jokerDays.includes(off(T, -1)[0]) && A().days.includes(T.today()) && T.streak() === 4, JSON.stringify(A()));
    T.markActivity(); T.markActivity();
    check('joker : markActivity répété ne consomme pas un second joker', A().jokers === 0 && A().jokerDays.length === 1 && A().days.filter(d => d === T.today()).length === 1);
  }

  // --- paliers de 7
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().days = run(T, 0, 6); T.applyJoker(); check('joker : 6 jours → pas de joker', A().jokers === 0 && A().jokerMilestone === 0);
    A().days = run(T, 0, 7); T.applyJoker();
    check('joker : 7 jours → +1 joker, palier 7', A().jokers === 1 && A().jokerMilestone === 7);
    T.applyJoker(); T.applyJoker(); T.markActivity();
    check('joker : palier de 7 accordé une fois', A().jokers === 1 && A().jokerMilestone === 7);
    A().days = run(T, 0, 14); T.applyJoker(); check('joker : 14 jours → 2e joker', A().jokers === 2 && A().jokerMilestone === 14);
    A().days = run(T, 0, 21); T.applyJoker(); check('joker : réserve max 2', A().jokers === 2 && A().jokerMilestone === 21);
    A().days = run(T, 0, 30); A().jokers = 0; A().jokerMilestone = 0; T.applyJoker();
    check('joker : longue série existante → un seul joker, palier = 28', A().jokers === 1 && A().jokerMilestone === 28);
    // palier non regagné après restauration d'une sauvegarde plus ancienne (palier déjà acquis)
    const h2 = mk({ jokers: 1, jokerMilestone: 7 }), T2 = h2.t; T2.db.activity.days = run(T2, 0, 8); T2.applyJoker();
    check('joker : palier déjà mémorisé non réaccordé', T2.db.activity.jokers === 1);
  }

  // --- paliers sur la série affichée (jours couverts inclus)
  { const h = mk({ jokers: 1, jokerMilestone: 7 }), T = h.t, A = () => T.db.activity;
    A().days = run(T, -2, 7); // 7 jours réels (palier 7 déjà acquis), puis hier manqué
    check('joker : 7 jours réels puis un jour manqué → used', T.applyJoker() === 'used' && A().jokers === 0 && A().jokerMilestone === 7);
    A().days = run(T, 0, 7).concat(run(T, -8, 7)); // 7 réels, jour couvert, 7 réels
    A().jokerDays = off(T, -7); A().jokers = 0; A().jokerMilestone = 7;
    check('joker : série affichée 15 (7 + couvert + 7), réelle 7', T.streak() === 15 && T.realStreak() === 7, T.streak() + '/' + T.realStreak());
    T.applyJoker(); T.applyJoker(); T.markActivity();
    check('joker : palier 14 accordé une seule fois', A().jokers === 1 && A().jokerMilestone === 14, JSON.stringify([A().jokers, A().jokerMilestone]));
    A().jokers = 2; A().jokerMilestone = 7; T.applyJoker();
    check('joker : jour couvert franchissant un multiple de 7, réserve plafonnée à 2', A().jokers === 2 && A().jokerMilestone === 14);
    // le jour couvert lui-même franchit le multiple : 6 réels + couvert = 7
    const h2 = mk({ jokers: 1 }), T2 = h2.t, B = () => T2.db.activity;
    B().days = run(T2, -2, 6); T2.applyJoker();
    check('joker : jour couvert qui atteint 7 → joker accordé (0 consommé, +1)', B().jokers === 1 && B().jokerMilestone === 7 && B().jokerDays.length === 1 && T2.streak() === 7, JSON.stringify(B()));
  }

  // --- jours couverts : streak oui, realStreak non
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().days = off(T, -3, -2, 0); A().jokerDays = off(T, -1);
    check('joker : jours couverts comptés dans streak()', T.streak() === 4, T.streak());
    check('joker : mais pas dans realStreak()', T.realStreak() === 1, T.realStreak());
    A().days = off(T, -2, -1); check('joker : realStreak() part d\'hier si aujourd\'hui vide', T.realStreak() === 2);
  }

  // --- jokerDays : sans doublon, limité
  { const h = mk({ jokers: 1 }), T = h.t, A = () => T.db.activity;
    const old = Array.from({ length: 70 }, (_, i) => T.addDays(T.today(), -200 + i));
    A().jokerDays = old.concat(old.slice(-5)); A().days = off(T, -3, -2);
    T.applyJoker();
    const jd = A().jokerDays;
    check('joker : jokerDays sans doublon et ≤ 60, trié, contient hier', new Set(jd).size === jd.length && jd.length <= 60 && jd.join() === jd.slice().sort().join() && jd.includes(off(T, -1)[0]), jd.length);
    A().jokerDays = ['x', 7, off(T, -1)[0], off(T, -1)[0]]; T.applyJoker();
    check('joker : valeurs invalides retirées', JSON.stringify(A().jokerDays) === JSON.stringify(off(T, -1)));
  }

  // --- horloge qui recule
  { const h = mk({ jokers: 1, jokerMilestone: 7 }), T = h.t, A = () => T.db.activity;
    A().days = off(T, 2, 3, 4); const j = JSON.stringify(A());
    const s = T.streak(), r = T.realStreak(), res = T.applyJoker();
    check('série : horloge qui recule → ni NaN ni négatif', Number.isInteger(s) && s >= 0 && Number.isInteger(r) && r >= 0, s + '/' + r);
    check('série : horloge qui recule → joker non consommé, rien cassé', res === 'none' && JSON.stringify(A()) === j, res);
    A().days = off(T, -2, 5); A().jokerMilestone = 0;
    check('série : un jour futur n\'empêche pas le joker de couvrir hier', T.applyJoker() === 'used' && A().jokers === 0 && A().jokerDays.includes(off(T, -1)[0]) && Number.isInteger(T.streak()) && T.streak() >= 0, JSON.stringify(A()));
    A().jokers = 1; A().jokerDays = []; A().days = off(T, -5, 4); check('série : un jour futur parmi d\'anciens ne consomme rien de faux', T.applyJoker() === 'broken' && A().jokers === 1);
    T.markActivity(); check('série : markActivity après recul reste sain', Number.isInteger(T.streak()) && T.streak() >= 0);
  }

  // --- démarrage : applyJoker appelé avant le premier rendu, et enregistré
  { const T0 = mk().t, ds = n => T0.addDays(T0.today(), n);
    const h = mk({ days: [ds(-3), ds(-2)], jokers: 1 }), T = h.t;
    check('démarrage : joker appliqué à l\'ouverture', T.db.activity.jokers === 0 && T.db.activity.jokerDays.includes(ds(-1)) && T.streak() === 3, JSON.stringify(T.db.activity));
    const st = JSON.parse(h.w.localStorage.getItem('revizio.v1'));
    check('démarrage : enregistré', st.activity.jokers === 0 && st.activity.jokerDays.includes(ds(-1)));
    check('démarrage : aucune erreur', h.errors.length === 0, h.errors.join('|'));
    const s2 = make({ store: st }); check('démarrage : seconde ouverture sans second joker', s2.t.db.activity.jokers === 0 && s2.t.db.activity.jokerDays.length === 1);
  }
  // --- revue finale I1 : deux jours manqués d'affilée, même si l'appli est ouverte entre-temps sans réviser
  { const h = mk({ jokers: 1, jokerMilestone: 0 }), T = h.t, A = () => T.db.activity, day = n => T.addDays(T.today(), n);
    A().days = [day(-4), day(-3), day(-2)]; // actif jusqu'à avant-hier... (scénario : actif le 9, ouverture le 11 = « aujourd'hui − 1 », puis le 12)
    const r1 = T.applyJoker(); // hier manqué : joker utilisé
    check('I1 : 1 jour manqué + joker marche toujours (used, hier couvert)', r1 === 'used' && A().jokers === 0 && A().jokerDays.length === 1 && A().jokerDays[0] === day(-1));
    const snap = JSON.stringify(A()); check('I1 : idempotent : réouverture le même jour = none, rien ne change', T.applyJoker() === 'none' && T.applyJoker() === 'none' && JSON.stringify(A()) === snap);
    // le lendemain : toujours aucune activité réelle depuis day(-2) ; on simule en reculant les jours de 1
    A().days = A().days.map(d => T.addDays(d, -1)); A().jokerDays = A().jokerDays.map(d => T.addDays(d, -1)); A().jokers = 1;
    const r2 = T.applyJoker();
    check('I1 : 2e jour manqué d\'affilée (ouverture sans réviser) → broken, aucun joker consommé, jokerDays inchangé', r2 === 'broken' && A().jokers === 1 && A().jokerDays.length === 1 && T.streak() === 0, JSON.stringify([r2, A().jokers, A().jokerDays, T.streak()]));
  }
  { const h = mk({ jokers: 1 }), T = h.t, A = () => T.db.activity, day = n => T.addDays(T.today(), n); // scénario daté : actif le 9, joker le 10 (ouverture le 11), ouverture le 12
    A().days = [day(-3)]; A().jokerDays = [day(-2)]; // aujourd'hui = 12 : actif le 9, joker posé le 10 à l'ouverture du 11
    check('I1 : actif le 9, ouverture le 12 (10 couvert) → broken, jokers inchangés', T.applyJoker() === 'broken' && A().jokers === 1 && A().jokerDays.length === 1 && A().jokerDays[0] === day(-2));
  }
  done();
})();
