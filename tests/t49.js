/* Les dates sont locales ; les cas de changement d'heure sont calculés à midi, donc indépendants du fuseau (vérifié sous UTC, Paris, Sao Paulo, Auckland, Los Angeles). */
const { make, check, done } = require('./harness');
(async () => {
  const mk = act => make({ store: { v: 2, settings: { apiKey: 'k', level: '6e', profileDone: true }, courses: [], cards: [], decks: [], activity: Object.assign({ days: [] }, act || {}) } });
  const wk = (T, n) => T.addDays(T.weekStart(T.today()), 7 * n); // lundi de la semaine relative (0 = courante, -1 = précédente…)

  // --- état initial
  { const h = mk(), T = h.t, A = () => T.db.activity;
    check('ligue : LEAGUES', JSON.stringify(T.LEAGUES) === '["Bronze","Argent","Or","Saphir","Diamant"]');
    T.rollWeek(); const s = T.leagueState();
    check('ligue : début à Bronze, objectif 200 sans historique', s.rank === 0 && s.name === 'Bronze' && s.goal === 200 && s.weekXp === 0 && s.pct === 0 && s.promoted === false && A().league.weekStart === wk(T, 0), JSON.stringify(s));
    const j = JSON.stringify(T.db); T.rollWeek(); T.rollWeek();
    check('ligue : rollWeek idempotente dans la semaine', JSON.stringify(T.db) === j);
  }

  // --- XP de la semaine, bonus de quête compris
  { const h = mk(), T = h.t, A = () => T.db.activity;
    T.rollWeek(); T.addXP(30); T.addXP(25);
    check('ligue : XP de la semaine cumulé', T.leagueState().weekXp === 55 && A().weeks[wk(T, 0)] === 55, JSON.stringify(A().weeks));
    const course = { id: 'c1', subject: 'maths', questions: [], skills: {}, mistakes: [], scores: [] }; A(); T.db.courses.push(course);
    const q = { type: 'vf', q: 'x ?', answer: 'Vrai', skill: 'S' };
    const before = A().weeks[wk(T, 0)]; T.db.settings.dailyGoal = 10;
    T.recordQuizResults(Array.from({ length: 10 }, () => ({ q, c: course, ok: true })));
    check('ligue : bonus de quête inclus', T.questState().done && A().weeks[wk(T, 0)] === before + 10 * T.XP_GAIN.quizOk + T.XP_GAIN.quest, JSON.stringify(A().weeks));
    check('ligue : pct plafonné à 100', (T.addXP(100000), T.leagueState().pct === 100));
    T.addXP(NaN); T.addXP(Infinity); T.addXP(undefined);
    check('ligue : valeurs finies (NaN ignoré)', Number.isFinite(A().weeks[wk(T, 0)]) && Number.isFinite(A().xp) && Object.values(T.leagueState()).every(v => typeof v !== 'number' || Number.isFinite(v)));
  }

  // --- montée
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().league = { rank: 1, weekStart: wk(T, -1), goal: 100, promoted: false }; A().weeks[wk(T, -1)] = 100;
    T.rollWeek();
    check('ligue : objectif atteint → montée d\'un rang, promoted', A().league.rank === 2 && A().league.promoted === true && A().league.weekStart === wk(T, 0) && T.leagueState().name === 'Or');
    T.rollWeek(); check('ligue : promoted stable dans la semaine', A().league.rank === 2 && A().league.promoted === true);
    A().league = { rank: 4, weekStart: wk(T, -1), goal: 100, promoted: false }; A().weeks[wk(T, -1)] = 500; T.rollWeek();
    check('ligue : rang plafonné à 4 (Diamant)', A().league.rank === 4 && T.leagueState().name === 'Diamant');
  }

  // --- jamais de descente
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().league = { rank: 3, weekStart: wk(T, -1), goal: 200, promoted: true }; A().weeks[wk(T, -1)] = 199; T.rollWeek();
    check('ligue : objectif manqué → rang inchangé, promoted remis à false', A().league.rank === 3 && A().league.promoted === false);
    A().league = { rank: 0, weekStart: wk(T, -1), goal: 100, promoted: false }; delete A().weeks[wk(T, -1)]; A().league.weekStart = wk(T, -2); T.rollWeek();
    check('ligue : semaine vide → jamais de descente', A().league.rank === 0);
    A().league = { rank: 2, weekStart: wk(T, -1), goal: 0, promoted: false }; A().weeks[wk(T, -1)] = 50; T.rollWeek();
    check('ligue : goal 0 (donnée ancienne) → pas de montée', A().league.rank === 2 && A().league.promoted === false);
  }

  // --- objectif = 110 % de la moyenne des 3 semaines civiles précédentes, vides comprises
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().league = { rank: 0, weekStart: wk(T, -1), goal: 100, promoted: false };
    A().weeks[wk(T, -1)] = 600; A().weeks[wk(T, -2)] = 450; // wk -3 vide
    T.rollWeek();
    check('ligue : objectif = 110 % de la moyenne des 3 semaines, vides comprises', A().league.goal === Math.round(1.1 * (600 + 450 + 0) / 3), A().league.goal);
    const h2 = mk(), T2 = h2.t, B = () => T2.db.activity;
    B().league = { rank: 0, weekStart: wk(T2, -1), goal: 100, promoted: false }; B().weeks[wk(T2, -1)] = 60; B().weeks[wk(T2, -9)] = 9999; T2.rollWeek();
    check('ligue : plancher 200, semaines plus anciennes ignorées', B().league.goal === 200, B().league.goal);
    const h3 = mk(), T3 = h3.t, C = () => T3.db.activity;
    C().weeks[wk(T3, -1)] = 'abc'; C().weeks[wk(T3, -2)] = null; T3.db.activity = T3.migrate({ settings: T3.db.settings, courses: [], cards: [], decks: [], activity: C() }).activity; T3.rollWeek();
    check('ligue : valeurs invalides → objectif fini', Number.isFinite(C().league.goal) && C().league.goal === 200);
  }

  // --- objectif figé
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().league = { rank: 0, weekStart: wk(T, -1), goal: 100, promoted: false }; A().weeks[wk(T, -1)] = 900; T.rollWeek();
    const g = A().league.goal; T.addXP(5000); T.rollWeek(); T.markActivity();
    check('ligue : objectif figé pendant la semaine', A().league.goal === g && g === 330 && T.leagueState().goal === g);
  }

  // --- saut de plusieurs semaines : une seule montée
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().league = { rank: 1, weekStart: wk(T, -6), goal: 100, promoted: false }; A().weeks[wk(T, -6)] = 400; A().weeks[wk(T, -5)] = 400; A().weeks[wk(T, -4)] = 400;
    T.rollWeek();
    check('ligue : saut de plusieurs semaines → une seule montée', A().league.rank === 2 && A().league.promoted === true && A().league.weekStart === wk(T, 0));
  }

  // --- 12 semaines conservées
  { const h = mk(), T = h.t, A = () => T.db.activity;
    for (let i = 1; i <= 20; i++) A().weeks[wk(T, -i)] = i;
    A().league = { rank: 0, weekStart: wk(T, -1), goal: 100, promoted: false }; T.rollWeek();
    const ks = Object.keys(A().weeks).sort();
    check('ligue : weeks limité à 12 semaines (les plus récentes)', ks.length === 12 && ks[ks.length - 1] === wk(T, -1) && ks[0] === wk(T, -12), ks.length + ' ' + ks[0]);
  }

  // --- semaine en avance (horloge déréglée puis corrigée) : resynchronisation sans montée
  { const h = mk(), T = h.t, A = () => T.db.activity;
    A().league = { rank: 1, weekStart: wk(T, 2), goal: 150, promoted: true }; A().weeks[wk(T, 2)] = 9999; A().weeks[wk(T, -1)] = 90; A().weeks[wk(T, -2)] = 30;
    T.rollWeek();
    check('ligue : semaine en avance → resynchronisée, sans montée, promoted false', A().league.weekStart === wk(T, 0) && A().league.rank === 1 && A().league.promoted === false);
    check('ligue : objectif recalculé sans les clés futures', A().league.goal === 200 && !(wk(T, 2) in A().weeks), A().league.goal);
    const j = JSON.stringify(A()); T.rollWeek(); check('ligue : resynchronisation idempotente', JSON.stringify(A()) === j);
    const s = T.leagueState(); check('ligue : état fini après resynchronisation', Object.values(s).every(v => typeof v !== 'number' || Number.isFinite(v)) && s.pct <= 100);
  }
  { const h = mk(), T = h.t, A = () => T.db.activity;
    for (let i = 1; i <= 12; i++) { A().weeks[wk(T, -i)] = i; A().weeks[wk(T, i)] = 1000 + i; }
    A().league = { rank: 0, weekStart: wk(T, 3), goal: 100, promoted: false }; T.rollWeek();
    const ks = Object.keys(A().weeks).sort();
    check('ligue : 12 semaines passées + 12 futures → les 12 passées conservées', ks.length === 12 && ks[0] === wk(T, -12) && ks[11] === wk(T, -1), ks.join());
  }
  // --- addXP ignore <= 0 ; migrate assainit la ligue
  { const h = mk(), T = h.t, A = () => T.db.activity; T.rollWeek();
    const xp = A().xp; T.addXP(0); T.addXP(-5);
    check('ligue : addXP ignore n <= 0', A().xp === xp && T.leagueState().weekXp === 0);
    const m = T.migrate({ settings: T.db.settings, courses: [], cards: [], decks: [], activity: { days: [], league: { rank: 1, goal: 'x', weekStart: 'hier' } } }).activity.league;
    check('ligue : migrate force goal fini et weekStart valide', m.goal === 0 && m.weekStart === '' && m.rank === 1);
    const m2 = T.migrate({ settings: T.db.settings, courses: [], cards: [], decks: [], activity: { days: [], league: { goal: 120, weekStart: '2026-12-07' } } }).activity.league;
    check('ligue : migrate garde les valeurs valides', m2.goal === 120 && m2.weekStart === '2026-12-07');
  }

  // --- weekStart
  { const h = mk(), T = h.t, w = T.weekStart;
    check('weekStart : lundi → lui-même', w('2026-12-07') === '2026-12-07');
    check('weekStart : dimanche → lundi précédent', w('2026-12-13') === '2026-12-07' && w('2026-12-06') === '2026-11-30');
    check('weekStart : milieu de semaine', w('2026-12-09') === '2026-12-07');
    check('weekStart : changement d\'heure printemps 2026 (29 mars)', w('2026-03-29') === '2026-03-23' && w('2026-03-30') === '2026-03-30');
    check('weekStart : changement d\'heure automne 2026 (25 octobre)', w('2026-10-25') === '2026-10-19' && w('2026-10-26') === '2026-10-26');
    check('weekStart : changement d\'année', w('2027-01-01') === '2026-12-28');
  }
  done();
})();
