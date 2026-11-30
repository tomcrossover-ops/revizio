const { make, check, done } = require('./harness');
(async () => {
  const course = { title: 'Analyse', subject: 'Français', lesson: [
    { title: 'Intro', content: 'x', examples: [] },
    { title: 'Méthode', content: 'm', examples: [], method: true, steps: ['Verbe : cherche le verbe', 'Sujet : qui fait l\'action ?'] }] };
  const sans = { title: 'Autre', subject: 'Français', lesson: [{ title: 'Intro', content: 'x', examples: [] }] };
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } });
  const { hintOf, methodHint } = h.t;
  const qcm = { type: 'qcm', q: 'Quel mot est le verbe ?', choices: ['chat', 'mange', 'vite'], answer: 1 };
  check('trous réponse courte sans cours : pas d\'indice', hintOf({ type: 'trous', q: 'x ___', answer: 'le' }) === '');
  check('trous réponse courte avec méthode : rappel', hintOf({ type: 'trous', q: 'x ___', answer: 'le' }, course).startsWith('Rappelle-toi la méthode : 1. Verbe'));
  check('trous réponse de 6 lettres : première lettre conservée', hintOf({ type: 'trous', q: 'x ___', answer: 'dictée' }) === 'Ça commence par « d » (6 lettres).');
  const m = hintOf(qcm, course);
  check('qcm : rappel de méthode sans libellé de choix', m.includes('1. Verbe · 2. Sujet') && !/chat|mange|vite/.test(m), m);
  check('qcm sans méthode ou sans cours : vide', hintOf(qcm, sans) === '' && hintOf(qcm) === '');
  check('indice écrit prioritaire', hintOf({ ...qcm, hint: 'piste' }, course) === 'piste');
  const long = { lesson: [{ method: true, steps: Array.from({ length: 8 }, (_, i) => 'Étape numéro ' + i + ' très longue pour dépasser : détail') }] };
  check('méthode tronquée à 195 caractères', methodHint(long).length <= 195 && methodHint(long).length > 100);
  const mk = opts => { const body = h.w.document.createElement('div'); h.w.document.body.appendChild(body); let res = null; h.t.renderExercise(qcm, body, (ok, info) => { res = info; }, opts); return { body, res: () => res }; };
  let r = mk({ course });
  check('UI : bouton d\'indice présent avec la méthode', !!r.body.querySelector('#hintb'));
  r.body.querySelector('#hintb').click();
  check('UI : clic affiche le rappel', /Rappelle-toi la méthode/.test((r.body.querySelector('.explain') || {}).textContent || ''));
  r = mk({ course: sans }); check('UI : cours sans méthode, pas de #hintb', !r.body.querySelector('#hintb'));
  r = mk(); check('UI : sans opts, pas de #hintb', !r.body.querySelector('#hintb'));
  r = mk({ course }); r.body.querySelector('#hintb').click();
  r.body.querySelector('.choice').click(); r.body.querySelector('#ok').click();
  await h.wait(30);
  check('UI : done reçoit hint:true', !!r.res() && r.res().hint === true, JSON.stringify(r.res()));
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})();
