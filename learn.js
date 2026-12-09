/* Révizio — suivi des apprentissages : compétences, bilan de quiz, maîtrise des chapitres,
   révision intelligente (session du jour), recommandations et badges. Aucune donnée n'quitte l'appareil. */
'use strict';

/* ---------- Compétences (une « compétence » = la notion travaillée par une question) ---------- */
const SKILL_LV = { ok: 'Maîtrisée', frag: 'Fragile', ko: 'Non acquise' };
const SKILL_CLASS = { ok: 'lv-maitrisee', frag: 'lv-cours', ko: 'lv-revoir' };
const skillOf = q => (q && q.skill) || 'Général';
const ratioLevel = r => (r >= 0.8 ? 'ok' : r >= 0.5 ? 'frag' : 'ko');
/* niveau d'une compétence d'après ses 8 derniers résultats (null si jamais travaillée) */
function skillLevel(c, name) {
  const s = c.skills && c.skills[name];
  if (!s || !s.r || !s.r.length) return null;
  return ratioLevel(s.r.reduce((a, b) => a + b, 0) / s.r.length);
}
/* Enregistre le résultat d'un quiz : compétences, historique des erreurs, activité. results = [{q, c, ok}] */
function recordQuizResults(results) {
  results.forEach(({ q, c, ok }) => {
    if (!c) return;
    onQuizAnswered(ok);
    c.skills = c.skills || {}; c.mistakes = c.mistakes || [];
    const name = skillOf(q), s = c.skills[name] || (c.skills[name] = { r: [] });
    s.r.push(ok ? 1 : 0); s.r = s.r.slice(-8);
    if (!ok) {
      c.mistakes = c.mistakes.filter(m => m.q !== q.q);
      c.mistakes.push({ q: q.q, answer: answerText(q), skill: name, pitfall: q.pitfall || '', explanation: q.explanation || '', date: Date.now() });
      c.mistakes = c.mistakes.slice(-40);
    }
  });
  markActivity(); save();
}
/* Questions « ciblées » d'un cours : compétences fragiles / non acquises, ou questions déjà ratées */
function weakQuestions(c) {
  const missed = new Set((c.mistakes || []).map(m => m.q));
  return (c.questions || []).filter(q => missed.has(q.q) || ['frag', 'ko'].includes(skillLevel(c, skillOf(q))));
}
/* Cartes « Erreur fréquente » à partir des questions ratées (sans doublon) */
function cardsFromMistakes(c, wrong) {
  const out = [];
  wrong.forEach(q => {
    const isVF = q.type === 'qcm' && q.choices.length === 2 && q.choices[0] === 'Vrai';
    const front = clip((isVF ? 'Vrai ou faux : ' : '') + q.q, 200);
    if (db.cards.some(x => x.courseId === c.id && x.front === front) || out.some(x => x.front === front)) return;
    out.push(newCard({ subject: c.subject, chapter: c.title, courseId: c.id, tag: 'erreur', front, back: clip(answerText(q), MAX_BACK), explain: clip(q.explanation || q.pitfall || '', 220) }));
  });
  db.cards.push(...out); save();
  return out.length;
}

/* ---------- Niveau de maîtrise d'un chapitre ---------- */
const MASTERY_COURSE = { decouverte: '🌱 Découverte', encours: '⚡ En cours', presque: '✨ Presque acquis', maitrise: '👑 Maîtrisé' };
function courseMastery(c) {
  const cs = cardsOf(c.id), sc = avgScore(c);
  const mastered = cs.filter(x => cardLevel(x) === 'maitrisee').length, share = cs.length ? mastered / cs.length : null;
  const touched = cs.some(x => x.fwd && x.fwd.last) || sc !== null;
  const lb = (c.scores || [])[(c.scores || []).length - 1]; // dernier bilan complet réussi à 100 % : chapitre acquis, même sans avoir suivi toutes les étapes
  if (lb && lb.mode === 'full' && lb.total >= 8 && lb.score === lb.total) return 'maitrise';
  if (!touched) return 'decouverte';
  const parts = [sc !== null ? sc / 100 : null, share].filter(v => v !== null);
  const m = parts.reduce((a, b) => a + b, 0) / parts.length;
  if (m >= 0.8 && sc !== null) return 'maitrise';
  if (m >= 0.55) return 'presque';
  return 'encours';
}
const masteryChip = c => `<span class="chip mastery-${courseMastery(c)}">${MASTERY_COURSE[courseMastery(c)]}</span>`;

/* ---------- Révision intelligente : session quotidienne de 10 à 15 minutes ---------- */
/* tailles de la révision du jour selon l'objectif : 70 % de cartes, le reste en questions (15 → 11 + 4) */
function smartSizes() { const g = dailyGoal(), cards = Math.round(g * 0.7); return { cards, questions: g - cards }; }
function smartPlan() {
  const sizes = smartSizes();
  // cartes dues : d'abord les plus fragiles (beaucoup d'échecs, étape basse), jamais une file infinie
  const prio = prepSubjects(); // matières des prochains jours de cours : d'abord
  const rank = x => { const i = prio.indexOf(x.card.subject); return i < 0 ? 99 : i; };
  const items = dueItems().sort((a, b) => {
    const sa = stateOf(a.card, a.dir), sb = stateOf(b.card, b.dir);
    return rank(a) - rank(b) || (sb.lapses || 0) - (sa.lapses || 0) || sa.step - sb.step;
  }).slice(0, sizes.cards);
  // questions : uniquement sur les notions fragiles, réparties entre les cours
  const pools = db.courses.map(c => ({ c, qs: shuffle(weakQuestions(c)) })).filter(p => p.qs.length);
  const questions = [], seenK = new Set(); let k = 0;
  while (questions.length < sizes.questions && pools.some(p => p.qs.length > k)) {
    pools.forEach(p => { if (p.qs[k] && questions.length < sizes.questions && !seenK.has(qKey(p.qs[k]))) { seenK.add(qKey(p.qs[k])); questions.push({ q: p.qs[k], c: p.c }); } });
    k++;
  }
  return { items, questions, minutes: Math.max(3, Math.round(items.length * 0.5 + questions.length * 1)) };
}

/* ---------- Recommandation claire (accueil, fin de séance, fin de quiz) ---------- */
function recommend() {
  const missing = prepSubjects().find(k => !db.courses.some(c => c.subject === k));
  if (missing) return `Pour ${prepLabel()}, tu n'as pas encore de cours en ${subj(missing).label} : choisis un chapitre.`;
  let weakest = null;
  db.courses.forEach(c => Object.keys(c.skills || {}).forEach(name => {
    const lv = skillLevel(c, name);
    if (lv && lv !== 'ok' && (!weakest || (lv === 'ko' && weakest.lv !== 'ko'))) weakest = { c, name, lv };
  }));
  if (weakest) return `Revois « ${weakest.name} » (${weakest.c.title}) avant de repasser le quiz bilan.`;
  const due = dueItems();
  if (due.length) {
    const byCourse = {}; due.forEach(i => { byCourse[i.card.courseId] = (byCourse[i.card.courseId] || 0) + 1; });
    const top = Object.entries(byCourse).sort((a, b) => b[1] - a[1])[0], c = getCourse(top[0]);
    return c ? `Fais d'abord tes cartes de « ${c.title} » : ${top[1]} à revoir aujourd'hui.` : `Fais tes ${due.length} cartes à revoir aujourd'hui.`;
  }
  const todo = db.courses.filter(c => c.questions.length && courseMastery(c) !== 'maitrise' && !c.scores.length)[0];
  if (todo) return `Passe le quiz de « ${todo.title} » pour savoir où tu en es.`;
  return db.courses.length ? 'Tout est à jour, bravo ! Choisis un nouveau chapitre ou reviens demain.' : '';
}

/* ---------- Badges (sobres, sans comparaison avec d'autres élèves) ---------- */
function computeBadges() {
  const mastered = db.cards.filter(c => cardLevel(c) === 'maitrisee').length;
  const done = db.courses.filter(c => courseMastery(c) === 'maitrise').length;
  const best = Math.max(streak(), 0);
  const perfect = db.courses.some(c => c.scores.some(s => s.total >= 5 && s.score === s.total));
  const names = themeOf().badges;
  return [
    { id: 's5', ico: '🎯', desc: '5 jours de suite', got: best >= 5 },
    { id: 's20', ico: '🔥', desc: '20 jours de suite', got: best >= 20 },
    { id: 'm10', ico: '🧠', desc: '10 cartes maîtrisées', got: mastered >= 10 },
    { id: 'm50', ico: '🗃️', desc: '50 cartes maîtrisées', got: mastered >= 50 },
    { id: 'm100', ico: '👑', desc: '100 cartes maîtrisées', got: mastered >= 100 },
    { id: 'q1', ico: '⭐', desc: 'Quiz sans faute', got: perfect },
    { id: 'c1', ico: '🏆', desc: 'Chapitre terminé', got: done >= 1 },
    { id: 'c5', ico: '🎖️', desc: '5 chapitres terminés', got: done >= 5 },
  ].map((b, i) => Object.assign(b, { label: names[i] }));
}

/* ---------- Niveaux, rangs, XP et quête du jour ---------- */
const XP_GAIN = { yes: 10, almost: 5, no: 2, quizOk: 6, read: 20, quest: 50, section: 5, explain: 4 };
const RANKS = [['E', 1], ['D', 5], ['C', 10], ['B', 17], ['A', 25], ['S', 35]];
const levelOf = xp => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
const xpFloor = lv => 50 * (lv - 1) * (lv - 1);
const rankOf = lv => RANKS.reduce((r, [k, min]) => (lv >= min ? k : r), 'E');
/* objectif du jour : n réponses (cartes notées + questions répondues, exercices de séance compris) */
const GOALS = [10, 15, 25];
const dailyGoal = () => (GOALS.includes(db.settings.dailyGoal) ? db.settings.dailyGoal : 15);
/* autocollants du coffre : 20 objets de savoir et d'aventure */
const STICKERS = [
  { id: 'livres', emoji: '📚', name: 'Pile de livres' }, { id: 'cartable', emoji: '🎒', name: 'Cartable' },
  { id: 'boussole', emoji: '🧭', name: 'Boussole' }, { id: 'telescope', emoji: '🔭', name: 'Télescope' },
  { id: 'fiole', emoji: '🧪', name: 'Fiole' }, { id: 'palette', emoji: '🎨', name: 'Palette' },
  { id: 'note', emoji: '🎵', name: 'Note de musique' }, { id: 'ballon', emoji: '⚽', name: 'Ballon' },
  { id: 'fusee', emoji: '🚀', name: 'Fusée' }, { id: 'arcenciel', emoji: '🌈', name: 'Arc-en-ciel' },
  { id: 'trefle', emoji: '🍀', name: 'Trèfle' }, { id: 'tortue', emoji: '🐢', name: 'Tortue' },
  { id: 'pieuvre', emoji: '🐙', name: 'Pieuvre' }, { id: 'licorne', emoji: '🦄', name: 'Licorne' },
  { id: 'abeille', emoji: '🐝', name: 'Abeille' }, { id: 'tournesol', emoji: '🌻', name: 'Tournesol' },
  { id: 'etoile', emoji: '⭐', name: 'Étoile' }, { id: 'puzzle', emoji: '🧩', name: 'Puzzle' },
  { id: 'trophee', emoji: '🏆', name: 'Trophée' }, { id: 'cerfvolant', emoji: '🪁', name: 'Cerf-volant' },
];
/* tire un autocollant non possédé dans le cycle courant (20 par cycle) et l'enregistre */
function stickerCycle() { // cycle courant = plus petit nombre d'exemplaires ; possédé = déjà tiré dans ce cycle
  const count = {}; STICKERS.forEach(x => { count[x.id] = 0; }); db.activity.stickers.forEach(x => { if (x && Object.prototype.hasOwnProperty.call(count, x.id)) count[x.id]++; });
  const cycle = Math.min(...STICKERS.map(x => count[x.id]));
  return { cycle, owned: new Set(STICKERS.filter(x => count[x.id] > cycle).map(x => x.id)) };
}
function drawSticker() {
  const list = db.activity.stickers, owned = stickerCycle().owned;
  const free = STICKERS.filter(x => !owned.has(x.id)), id = free[Math.floor(Math.random() * free.length)].id;
  list.push({ id, day: today() });
  return id;
}
function questState() {
  const q = db.activity.today;
  if (q.date !== today()) Object.assign(q, { date: today(), cards: 0, qs: 0, n: 0, done: false, sticker: '', chestShown: false });
  q.n = (q.cards || 0) + (q.qs || 0);
  if (typeof q.sticker !== 'string') q.sticker = '';
  q.chestShown = q.chestShown === true; // le coffre ne s'ouvre qu'une fois par jour
  return q;
}
/* ---------- Ligue personnelle : on ne se mesure qu'à soi-même, jamais de descente ---------- */
const LEAGUES = ['Bronze', 'Argent', 'Or', 'Saphir', 'Diamant'], LEAGUE_WEEKS_KEPT = 12, LEAGUE_FLOOR = 100;
function weekStart(s) { const d = new Date(s + 'T12:00:00'); return addDays(s, -((d.getDay() + 6) % 7)); } // lundi de la semaine (midi : insensible au changement d'heure)
/* À l'ouverture et avant chaque gain d'XP. Idempotente. Une semaine de ligue en avance (horloge déréglée, puis corrigée) est resynchronisée
   sans montée ; les clés de semaines futures sont retirées pour ne jamais évincer le passé. */
function rollWeek() {
  const A = db.activity, cur = weekStart(today());
  if (!A.league || typeof A.league !== 'object') A.league = { rank: 0, weekStart: '', goal: 0, promoted: false, celebrated: '' };
  if (!A.weeks || typeof A.weeks !== 'object' || Array.isArray(A.weeks)) A.weeks = {};
  const L = A.league, W = A.weeks;
  let changed = false;
  Object.keys(W).filter(k => !DAY_RE.test(k) || k > cur).forEach(k => { delete W[k]; changed = true; });
  const old = Object.keys(W).sort().slice(0, -LEAGUE_WEEKS_KEPT); old.forEach(k => { delete W[k]; changed = true; });
  const prev = typeof L.weekStart === 'string' && DAY_RE.test(L.weekStart) ? L.weekStart : '';
  if (prev !== cur) {
    const goal = fin(L.goal), rank = Math.min(4, Math.max(0, Math.floor(fin(L.rank))));
    const up = !!prev && prev < cur && goal > 0 && fin(W[prev]) >= goal; // une seule montée ; semaine en avance : aucune
    L.rank = up ? Math.min(4, rank + 1) : rank; L.promoted = up;
    const avg = [1, 2, 3].reduce((t, i) => t + fin(W[addDays(cur, -7 * i)]), 0) / 3; // semaines vides comprises
    L.goal = Math.max(LEAGUE_FLOOR, Math.round(1.1 * avg)); L.weekStart = cur; changed = true;
  }
  if (changed) save();
}
function leagueState() {
  const L = db.activity.league, rank = Math.min(4, Math.max(0, Math.floor(fin(L.rank)))), goal = fin(L.goal) > 0 ? fin(L.goal) : LEAGUE_FLOOR;
  const weekXp = fin(db.activity.weeks[weekStart(today())]);
  return { rank, name: LEAGUES[rank], weekXp, goal, pct: Math.min(100, Math.round(weekXp / goal * 100)), promoted: !!L.promoted };
}
function addXP(n) {
  if (typeof n !== 'number' || !isFinite(n) || n <= 0) return;
  rollWeek(); // un jeu ouvert depuis dimanche : l'XP de lundi va dans la nouvelle semaine
  const before = levelOf(db.activity.xp);
  db.activity.xp += n;
  const ws = weekStart(today()); db.activity.weeks[ws] = fin(db.activity.weeks[ws]) + n;
  const after = levelOf(db.activity.xp);
  if (after > before) toast(`⬆ Niveau ${after} atteint !${rankOf(after) !== rankOf(before) ? ' Rang ' + rankOf(after) : ''}`);
}
function checkQuest() {
  const q = questState();
  if (!q.done && q.n >= dailyGoal()) {
    q.done = true; addXP(XP_GAIN.quest); q.sticker = drawSticker(); save(); // enregistré tout de suite : le coffre ne se rejoue pas
    toast('🏅 ' + tx('quest_title') + ' accomplie ! +' + XP_GAIN.quest + ' XP');
  }
}
function onCardGraded(rating) {
  questState().cards++; addXP(XP_GAIN[rating] || 0); checkQuest(); // checkQuest relit questState : n est recalculé
}
function onQuizAnswered(ok) {
  questState().qs++; if (ok) addXP(XP_GAIN.quizOk); checkQuest();
}
/* Statistiques de la fiche : Mémoire (cartes maîtrisées), Savoir (cours terminés), Endurance (série), Quêtes (jours actifs) */
function playerStats() {
  const lv = levelOf(db.activity.xp), lo = xpFloor(lv), hi = xpFloor(lv + 1);
  return {
    xp: db.activity.xp, level: lv, rank: rankOf(lv), into: db.activity.xp - lo, need: hi - lo,
    pct: Math.round((db.activity.xp - lo) / (hi - lo) * 100),
    memoire: db.cards.filter(c => cardLevel(c) === 'maitrisee').length,
    savoir: db.courses.filter(c => courseMastery(c) === 'maitrise').length,
    endurance: streak(),
  };
}

/* ---------- Emploi du temps : quoi préparer en priorité ---------- */
const DAY_NAMES = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const WEEK = [[1, 'Lundi'], [2, 'Mardi'], [3, 'Mercredi'], [4, 'Jeudi'], [5, 'Vendredi']];
const subjectsOfDay = dow => ((db.settings.schedule || {})[dow] || []).filter(k => SUBJECTS[k]);
const hasSchedule = () => WEEK.some(([d]) => subjectsOfDay(d).length);
/* Les 2 prochains jours de cours à partir de demain.
   Samedi, dimanche ou vendredi : lundi et mardi. Mercredi : jeudi et vendredi. */
function prepDays(now = new Date(), n = 2) {
  const out = [];
  for (let i = 1; i <= 14 && out.length < n; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
    const subs = subjectsOfDay(d.getDay());
    if (subs.length) out.push({ dow: d.getDay(), name: i === 1 ? 'demain' : DAY_NAMES[d.getDay()], subjects: subs });
  }
  return out;
}
function prepSubjects(now = new Date()) {
  const s = []; prepDays(now).forEach(d => d.subjects.forEach(k => { if (!s.includes(k)) s.push(k); }));
  return s;
}
const prepLabel = (now = new Date()) => prepDays(now).map(d => d.name).join(' et ');
/* Premier chapitre du programme pas encore travaillé dans cette matière */
function suggestChapter(level, subject) {
  const list = chaptersFor(level, subject);
  const i = list.findIndex(ch => !db.courses.some(c => c.subject === subject && c.catalogTitle === ch[0]));
  return i < 0 ? null : { i, title: list[i][0] };
}

/* ---------- Parcours guidé d'un chapitre : cours → cartes → test ---------- */
const PATH_STEPS = [['read', '1', 'Cours'], ['cards', '2', 'Cartes'], ['test', '3', 'Test']];
function pathState(c) {
  const p = c.path || {};
  return { read: !!p.read, cards: !!p.cards, test: c.scores.length > 0 };
}
function pathNext(c) {
  const s = pathState(c);
  if (!s.read) return 'read';
  if (!s.cards && cardsOf(c.id).length) return 'cards';
  if (!s.test && c.questions.length) return 'test';
  return null;
}
