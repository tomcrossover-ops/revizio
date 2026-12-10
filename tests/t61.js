/* Import tardif : un chapitre importé après le démarrage (importPack seul) reçoit les lots de guides (français) une fois applyCorrections rejoué. */
const fs = require('fs');
const { make, check, done } = require('./harness');
const P = __dirname + '/../packs/', rd = n => JSON.parse(fs.readFileSync(P + n, 'utf8'));
const fetchImpl = async u => { const n = String(u).replace(/^packs\//, ''); if (!fs.existsSync(P + n)) return { ok: false }; const j = rd(n); return { ok: true, json: async () => j }; };
(async () => {
  const lot = rd('fixes-guides-6e.json'), pack = rd('6e-francais.json'), title = lot.items[0].catalogTitle;
  const want = lot.items.filter(i => i.catalogTitle === title).length;
  const h = make({ store: { v: 2, settings: { level: '6e', profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } }, fetchImpl }), T = h.t; await h.wait(80);
  await T.applyCorrections(); // démarrage sur base vide : les lots sont marqués faits
  check('base vide : lot de guides marqué fait', T.db.settings.guidesDone.includes('v333-guides-6e'));
  const nG = () => T.db.courses.filter(c => c.catalogTitle === title).reduce((n, c) => n + c.questions.filter(q => q.type === 'guide').length, 0);
  const inLot = new Set(lot.items.filter(i => i.catalogTitle === title).map(i => i.question.q));
  const full = pack.courses.find(c => c.catalogTitle === title), late = { ...full, questions: full.questions.filter(q => !inLot.has(q.q)) }; // le chapitre tel qu'installé avant l'arrivée du lot
  T.importPack({ ...pack, courses: [late] });
  check('importPack remet fixesDone / hintsDone / guidesDone à zéro', ['fixesDone', 'hintsDone', 'guidesDone'].every(k => Array.isArray(T.db.settings[k]) && T.db.settings[k].length === 0));
  await T.applyCorrections();
  check('chapitre importé après coup : guides du lot reçus', nG() === want && want > 0, nG() + '/' + want);
  const n1 = nG(); await T.applyCorrections();
  check('rejeu sans doublon', nG() === n1);
  T.db.settings.guidesDone = ['x']; const r = T.importPack({ ...pack, courses: [late] });
  check('importPack sans ajout (déjà là) ne remet rien à zéro', r.added === 0 && T.db.settings.guidesDone.length === 1);
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})();
