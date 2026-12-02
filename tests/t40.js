const { make, check, done } = require('./harness');
(async () => {
  const step = (extra) => ({ ask: 'Quelle est la nature du mot ?', choices: ['nom', 'verbe', 'adjectif'], answer: 1, why: 'Il se conjugue.', ...extra });
  const guide = (q, extra) => ({ type: 'guide', q, steps: [step(), step({ ask: 'Étape 2 ?' })], answer: 'Il mange', accept: ['il mange.'], explanation: 'Expl', ...extra });
  const L = { level: '6e', catalogTitle: 'Sujet et verbe' };
  const files = {
    'packs/corrections.json': { fixes: [], batches: [{ id: 'v333-guides-6e', file: 'g.json' }, { id: 'v333-guides-bad', file: 'g2.json' }] },
    'packs/g.json': { format: 'revizio-guides', version: 1, subject: 'Français', items: [
      { ...L, question: guide('Analyse la phrase A') },
      { ...L, question: guide('Analyse la phrase B') },
      { ...L, question: guide('Quel mot est le verbe ?') },
      { ...L, question: guide('Analyse avec trous') },
      { ...L, question: guide('Étape sans choix', { steps: [step({ choices: undefined }), step()] }) },
      null, { ...L }, { catalogTitle: 'Sujet et verbe', question: guide('Sans niveau') }, { level: '6e', question: guide('Sans titre') },
      { level: '6e', catalogTitle: 'Autre', question: guide('Autre chapitre') },
      { ...L, question: guide('Analyse la phrase C') }] },
    'packs/g2.json': { format: 'revizio-guides', version: 1, subject: 'Français', items: [{ ...L, question: guide('Analyse la phrase D') }] }
  };
  const fetchImpl = async u => { const j = files[u]; return j ? { ok: true, json: async () => j } : { ok: false }; };
  const q1 = { id: 'a', type: 'short', q: 'Quel mot est le verbe ?', answer: 'mange', explanation: '' };
  const q2 = { id: 'b', type: 'short', q: 'Analyse avec trous', answer: 'x', explanation: '' };
  const st = { v: 2, settings: { profileDone: true, level: '6e' }, courses: [{ id: 'c1', origin: 'pack', subject: 'Français', level: '6e', catalogTitle: 'Sujet et verbe', title: 'Sujet et verbe', lesson: [], questions: [q1, q2] }], cards: [], decks: [], activity: { days: [] } };
  const h = make({ store: st, fetchImpl }), T = h.t; await h.wait(80);
  const qs = () => T.db.courses[0].questions;
  const before = JSON.stringify(qs().slice(0, 2));
  await T.applyCorrections(); // (le démarrage de l'appli l'a déjà appliqué : ce passage est sans effet)
  const gs = qs().filter(q => q.type === 'guide').map(q => q.q);
  check('guides absents ajoutés (A, B, C, D)', JSON.stringify(gs) === JSON.stringify(['Analyse la phrase A', 'Analyse la phrase B', 'Analyse la phrase C', 'Analyse la phrase D']), JSON.stringify(gs));
  check('questions existantes intactes', JSON.stringify(qs().slice(0, 2)) === before);
  check('même énoncé (qcm/trous) ignoré, mal formé / null / incomplets ignorés', qs().length === 6, String(qs().length));
  check('autre chapitre non touché (pas de cours créé)', T.db.courses.length === 1);
  check('guide ajouté a un id et ses steps', qs()[2].id && qs()[2].steps.length === 2 && qs()[2].steps[0].why === 'Il se conjugue.');
  check('guidesDone contient les lots', T.db.settings.guidesDone.includes('v333-guides-6e') && T.db.settings.guidesDone.includes('v333-guides-bad'), JSON.stringify(T.db.settings.guidesDone));
  check('fixesDone / hintsDone ne les contiennent pas', !(T.db.settings.fixesDone || []).some(x => /guides/.test(x)) && !(T.db.settings.hintsDone || []).some(x => /guides/.test(x)));
  const n2 = await T.applyCorrections();
  check('second passage : 0', n2 === 0 && qs().length === 6, String(n2));
  // rejeu après retrait des guides : 4 ajouts comptés
  T.db.courses[0].questions = qs().filter(q => q.type !== 'guide'); T.db.settings.guidesDone = [];
  const n1 = await T.applyCorrections();
  check('compte des changements', n1 === 4 && qs().length === 6, String(n1));
  // rejeu : rien ne se duplique
  T.db.settings.guidesDone = [];
  const n3 = await T.applyCorrections();
  check('rejeu : 0 changement, pas de doublon', n3 === 0 && qs().length === 6, String(n3));
  // sauvegarde : steps conservés
  const bk = JSON.parse(JSON.stringify(T.backupData()));
  check('export : steps conservés', JSON.stringify(bk.courses[0].questions[2].steps) === JSON.stringify(qs()[2].steps));
  T.applyBackup(bk, 'replace');
  const g = T.db.courses[0].questions.find(q => q.q === 'Analyse la phrase A');
  check('import replace : guide et steps intacts', g && g.type === 'guide' && JSON.stringify(g.steps) === JSON.stringify(guide('x').steps) && g.answer === 'Il mange', JSON.stringify(g));
  // restauration apportant des chapitres : guidesDone remis à zéro
  T.db.settings.guidesDone = ['v333-guides-6e'];
  T.applyBackup({ courses: [{ subject: 'Français', level: '6e', title: 'Autre', catalogTitle: 'Autre', lesson: [{ title: 'x', content: 'y' }], questions: [{ type: 'short', q: 'z ?', answer: 'zz' }] }] }, 'merge');
  check('restauration : guidesDone remis à zéro', Array.isArray(T.db.settings.guidesDone) && T.db.settings.guidesDone.length === 0, JSON.stringify(T.db.settings.guidesDone));
  done();
})();
