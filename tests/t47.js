const { make, check, done } = require('./harness');
(async () => {
  const mk = (st, act) => make({ store: { v: 2, settings: Object.assign({ apiKey: 'k', level: '6e', profileDone: true }, st || {}), courses: [], cards: [], decks: [], activity: Object.assign({ days: [] }, act || {}) } });
  const course = { id: 'c1', subject: 'maths', questions: [], skills: {}, mistakes: [], scores: [] };
  const q = { type: 'vf', q: 'x ?', answer: 'Vrai', skill: 'S' };
  const ans = (T, n) => T.recordQuizResults(Array.from({ length: n }, () => ({ q, c: course, ok: true })));

  // --- objectif : défaut 15 et valeurs invalides ignorées
  { const h = mk(), T = h.t, d = () => T.db;
    check('objectif : GOALS = [10,15,25]', JSON.stringify(T.GOALS) === '[10,15,25]');
    check('objectif : défaut 15', T.dailyGoal() === 15);
    [7, '25', null, 0, 'abc', 100].forEach(v => { d().settings.dailyGoal = v; if (T.dailyGoal() !== 15) check('objectif : valeur invalide ignorée ' + v, false, T.dailyGoal()); });
    d().settings.dailyGoal = 7; check('objectif : valeurs invalides ignorées', T.dailyGoal() === 15);
    [10, 15, 25].forEach(v => { d().settings.dailyGoal = v; check('objectif : ' + v + ' accepté', T.dailyGoal() === v); });
  }

  // --- n compte cartes et questions (y compris exercices de séance)
  { const h = mk(), T = h.t, d = () => T.db; d().courses.push(course);
    const c = T.newCard({ subject: 'maths', front: 'a', back: 'b' }); d().cards.push(c);
    T.gradeItem(c, 'fwd', 'yes'); T.gradeItem(c, 'fwd', 'no'); ans(T, 2);
    const s = T.questState();
    check('objectif : n = cartes + questions', s.cards === 2 && s.qs === 2 && s.n === 4 && !s.done && s.sticker === '', JSON.stringify(s));
    T.onQuizAnswered(true); // un exercice de séance passe par onQuizAnswered
    check('objectif : n compte aussi les exercices de séance', T.questState().n === 5);
  }

  // --- objectif atteint → done, +50 XP une seule fois, un autocollant enregistré
  { const h = mk(), T = h.t, d = () => T.db; d().courses.push(course);
    ans(T, 14); const xp0 = d().activity.xp;
    check('objectif : 14/15 pas fini', !T.questState().done && d().activity.stickers.length === 0);
    ans(T, 1);
    const s = T.questState();
    check('objectif : 15/15 → done, +50 XP, un autocollant', s.done && d().activity.xp === xp0 + 6 + 50 && d().activity.stickers.length === 1 && s.sticker === d().activity.stickers[0].id && d().activity.stickers[0].day === T.today(), JSON.stringify(s));
    const xp1 = d().activity.xp; ans(T, 3);
    check('objectif : pas payé deux fois', d().activity.xp === xp1 + 18 && d().activity.stickers.length === 1);
    const st = JSON.parse(h.w.localStorage.getItem('revizio.v1'));
    check('objectif : autocollant enregistré immédiatement', st.activity.stickers.length === 1 && st.activity.today.done === true);
    // relever l'objectif après accomplissement
    d().settings.dailyGoal = 25; T.questState(); T.checkQuest();
    check('objectif : relever ne défait pas done ni ne redonne de coffre', T.questState().done && d().activity.stickers.length === 1);
    // jour suivant : remise à zéro
    d().activity.today.date = '2000-01-01';
    const n = T.questState(); check('objectif : remis à zéro le lendemain', n.n === 0 && !n.done && n.sticker === '' && n.date === T.today());
  }

  // --- abaisser l'objectif à 10 après 12 réponses accomplit la journée
  { const h = mk(), T = h.t, d = () => T.db; d().courses.push(course);
    ans(T, 12); check('objectif : 12/15 pas fini', !T.questState().done);
    d().settings.dailyGoal = 10; const xp0 = d().activity.xp; T.checkQuest();
    check('objectif : abaisser à 10 après 12 réponses accomplit', T.questState().done && d().activity.xp === xp0 + 50 && d().activity.stickers.length === 1);
  }

  // --- autocollants
  { const h = mk(), T = h.t, d = () => T.db;
    check('autocollants : 20 objets {id,emoji,name}, ids uniques, sans 🦊', T.STICKERS.length === 20 && new Set(T.STICKERS.map(s => s.id)).size === 20 && T.STICKERS.every(s => s.id && s.emoji && s.name) && !T.STICKERS.some(s => s.emoji === '🦊'));
    const first = []; for (let i = 0; i < 20; i++) first.push(T.drawSticker());
    check('autocollants : 20 tirages = 20 ids distincts, tous connus', new Set(first).size === 20 && first.every(id => T.STICKERS.some(s => s.id === id)), first.join());
    check('autocollants : enregistrés avec leur jour', d().activity.stickers.length === 20 && d().activity.stickers.every(s => s.day === T.today()));
    const second = []; for (let i = 0; i < 20; i++) second.push(T.drawSticker());
    check('autocollants : nouveau cycle de 20 sans doublon', new Set(second).size === 20 && d().activity.stickers.length === 40);
    const mid = T.drawSticker(); const cyc = d().activity.stickers.slice(40).map(s => s.id);
    check('autocollants : 41e = premier du cycle 3', cyc.length === 1 && cyc[0] === mid);
  }

  // --- autocollants : fusion de deux sauvegardes qui se recoupent, puis tirage
  { const ids = i => T0.STICKERS[i].id; const T0 = mk().t;
    const mkS = (from, to) => Array.from({ length: to - from }, (_, i) => ({ id: ids(from + i), day: '2026-12-0' + (1 + (from + i) % 9) }));
    const base = { format: 'revizio-backup', version: 2, settings: {}, courses: [], cards: [], decks: [] };
    const h = mk({}, { stickers: mkS(0, 12) }), T = h.t;
    T.applyBackup(Object.assign({}, base, { activity: { days: [], stickers: mkS(8, 18).concat([{ id: 'inconnu', day: '2026-12-01' }, { id: ids(19) }, null]) } }), 'merge');
    const own = T.db.activity.stickers;
    check('fusion : stickers recoupés sans doublon, invalides ignorés', own.length === 18 && new Set(own.map(s => s.id)).size === 18 && own.every(s => typeof s.day === 'string' && T.STICKERS.some(k => k.id === s.id)), own.length);
    const have = new Set(own.map(s => s.id)), got = [T.drawSticker(), T.drawSticker()];
    check('tirage après fusion : jamais un id déjà possédé tant qu\'il en reste un libre', got.every(id => !have.has(id)) && got[0] !== got[1], got.join());
    for (let i = 0; i < 18; i++) T.drawSticker(); // 20e : cycle complet, puis nouveau cycle
    const cnt = {}; T.db.activity.stickers.forEach(s => { cnt[s.id] = (cnt[s.id] || 0) + 1; });
    check('tirage après fusion : cycles cohérents (comptes égaux ou +1)', Math.max(...Object.values(cnt)) - Math.min(...T.STICKERS.map(k => cnt[k.id] || 0)) <= 1, JSON.stringify(cnt));
    const m = T.migrate({ activity: { days: [], jokers: Infinity, jokerMilestone: NaN, weeks: { a: NaN, b: 3 }, league: { rank: Infinity } } }).activity;
    check('schéma : nombres non finis ramenés à 0', m.jokers === 0 && m.jokerMilestone === 0 && m.weeks.a === 0 && m.weeks.b === 3 && m.league.rank === 0);
  }

  // --- autocollants : mêmes 18 ids ramenés sur deux jours différents (36 entrées, 2 ids à compte 0)
  { const T = mk().t, id = i => T.STICKERS[i].id, mkS = day => Array.from({ length: 18 }, (_, i) => ({ id: id(i), day }));
    T.db.activity.stickers = mkS('2026-12-01');
    T.applyBackup({ format: 'revizio-backup', version: 2, settings: {}, courses: [], cards: [], decks: [], activity: { days: [], stickers: mkS('2026-12-02') } }, 'merge');
    check('fusion 2 jours : 36 entrées, 18 ids à compte 2', T.db.activity.stickers.length === 36);
    const missing = [id(18), id(19)], d1 = T.drawSticker(), d2 = T.drawSticker();
    check('tirage après fusion 2 jours : les 2 ids manquants, sans doublon', missing.includes(d1) && missing.includes(d2) && d1 !== d2, d1 + ',' + d2);
  }

  // --- séance : tailles
  { const h = mk(), T = h.t, d = () => T.db;
    const exp = { 10: [7, 3], 15: [11, 4], 25: [18, 7] };
    check('séance : smartSizes 10/15/25', [10, 15, 25].every(g => { d().settings.dailyGoal = g; const s = T.smartSizes(); return s.cards === exp[g][0] && s.questions === exp[g][1]; }), JSON.stringify([10, 15, 25].map(g => { d().settings.dailyGoal = g; return T.smartSizes(); })));
    d().settings.dailyGoal = undefined; const s = T.smartSizes(); check('séance : défaut 11 + 4', s.cards === 11 && s.questions === 4);
    // smartPlan respecte les tailles
    d().settings.dailyGoal = 10;
    const cards = []; for (let i = 0; i < 30; i++) { const c = T.newCard({ subject: 'maths', front: 'f' + i, back: 'b' + i }); c.fwd.due = '2000-01-01'; cards.push(c); }
    d().cards.push(...cards);
    check('séance : smartPlan limite les cartes à smartSizes().cards', T.smartPlan().items.length === 7, T.smartPlan().items.length);
    d().settings.dailyGoal = 25; check('séance : smartPlan 25 → 18 cartes', T.smartPlan().items.length === 18);
  }

  // --- schéma et migration
  { const T = mk().t;
    const m = T.migrate({ activity: { days: ['2026-01-01'], xp: 5, today: { date: 'x', cards: 1, qs: 1, done: true } } }).activity;
    check('schéma : défauts posés sur une activité ancienne', m.jokers === 0 && Array.isArray(m.jokerDays) && m.jokerDays.length === 0 && m.jokerMilestone === 0 && Array.isArray(m.stickers) && m.stickers.length === 0 && m.weeks && typeof m.weeks === 'object' && !Array.isArray(m.weeks) && m.league && m.league.rank === 0 && m.league.weekStart === '' && m.league.goal === 0 && m.league.promoted === false, JSON.stringify(m));
    check('schéma : acquis anciens conservés', m.xp === 5 && m.days.length === 1 && m.today.done === true);
    const m2 = T.migrate({ activity: { days: [], jokers: 2, jokerDays: ['2026-01-02'], jokerMilestone: 14, stickers: [{ id: 'a', day: 'd' }], weeks: { w: 3 }, league: { rank: 4, weekStart: '2026-12-07', goal: 5, promoted: true } } }).activity;
    check('schéma : valeurs existantes préservées', m2.jokers === 2 && m2.jokerMilestone === 14 && m2.stickers.length === 1 && m2.weeks.w === 3 && m2.league.rank === 4 && m2.league.promoted === true);
    const m3 = T.migrate({ activity: { days: [], jokers: 'x', jokerDays: 5, stickers: 'y', weeks: [], league: 3 } }).activity;
    check('schéma : types invalides réparés', m3.jokers === 0 && Array.isArray(m3.jokerDays) && Array.isArray(m3.stickers) && !Array.isArray(m3.weeks) && m3.league.rank === 0);
    check('schéma : migrate({}) valide', T.migrate({}).activity.league.weekStart === '');
  }

  // --- sauvegarde
  { const h = mk({ dailyGoal: 25, reminderHour: 18 }), T = h.t, d = () => T.db;
    d().activity.jokers = 2; d().activity.jokerMilestone = 7; d().activity.jokerDays = ['2026-12-01']; d().activity.stickers = [{ id: 'livres', day: '2026-12-01' }, { id: 'cartable', day: '2026-12-02' }];
    d().activity.weeks = { '2026-12-07': 20, '2026-11-30': 5 }; d().activity.league.rank = 3;
    const b = JSON.parse(JSON.stringify(T.backupData()));
    check('sauvegarde : dailyGoal et reminderHour exportés', b.settings.dailyGoal === 25 && b.settings.reminderHour === 18, JSON.stringify(b.settings));
    check('sauvegarde : api key jamais exportée', b.settings.apiKey === undefined);
    // aller-retour (remplacement)
    const h2 = mk(), T2 = h2.t; T2.applyBackup(b, 'replace');
    check('sauvegarde : aller-retour (replace)', T2.db.settings.dailyGoal === 25 && T2.db.settings.reminderHour === 18 && T2.db.activity.jokers === 2 && T2.db.activity.stickers.length === 2 && T2.db.activity.weeks['2026-12-07'] === 20 && T2.db.activity.league.rank === 3);
    // fusion
    const h3 = mk({}, { jokers: 5, jokerMilestone: 3, jokerDays: ['2026-12-03'], stickers: [{ id: 'cartable', day: '2026-12-02' }, { id: 'boussole', day: '2026-12-03' }], weeks: { '2026-12-07': 30, '2026-11-23': 9 }, league: { rank: 1, weekStart: '', goal: 0, promoted: false } }), T3 = h3.t;
    T3.applyBackup(b, 'merge'); const a = T3.db.activity;
    check('fusion : jokers et jokerMilestone = max', a.jokers === 5 && a.jokerMilestone === 7, a.jokers + '/' + a.jokerMilestone);
    check('fusion : jokerDays union sans doublon', JSON.stringify(a.jokerDays.slice().sort()) === JSON.stringify(['2026-12-01', '2026-12-03']), JSON.stringify(a.jokerDays));
    check('fusion : stickers union par id+day', a.stickers.length === 3 && ['livres|2026-12-01', 'cartable|2026-12-02', 'boussole|2026-12-03'].every(k => a.stickers.some(s => s.id + '|' + s.day === k)), JSON.stringify(a.stickers));
    check('fusion : weeks max par semaine', a.weeks['2026-12-07'] === 30 && a.weeks['2026-11-30'] === 5 && a.weeks['2026-11-23'] === 9, JSON.stringify(a.weeks));
    check('fusion : league.rank = max', a.league.rank === 3);
    // fusion : une sauvegarde ancienne sans les nouveaux champs
    const old = { format: 'revizio-backup', version: 2, settings: {}, courses: [], cards: [], decks: [], activity: { days: ['2026-01-01'], xp: 3 } };
    T3.applyBackup(old, 'merge'); check('fusion : ancienne sauvegarde sans champs neufs', T3.db.activity.jokers === 5 && T3.db.activity.stickers.length === 3 && T3.db.activity.league.rank === 3);
  }

  // --- réglages : sélecteur #goal
  { const h = mk(), { $, $$ } = h, T = h.t; await h.go('#/settings');
    const sel = $('#goal');
    check('réglages : sélecteur #goal avec 10/15/25, 15 sélectionné', !!sel && $$('#goal option').map(o => o.value).join() === '10,15,25' && sel.value === '15');
    sel.value = '25'; h.change(sel);
    check('réglages : #goal écrit db.settings.dailyGoal (nombre)', T.db.settings.dailyGoal === 25 && T.dailyGoal() === 25, String(T.db.settings.dailyGoal));
    const saved = JSON.parse(h.w.localStorage.getItem('revizio.v1')); check('réglages : objectif enregistré', saved.settings.dailyGoal === 25);
    await h.go('#/progress'); check('affichage : « n / objectif » sur la fiche', /0 ?\/ ?25/.test($('.quest').textContent), $('.quest').textContent);
  }
  done();
})();
