const { make, check, done } = require('./harness');
(async () => {
  const files = {
    'packs/corrections.json': { fixes: [], batches: [{ id: 'hints-test', file: 'h.json' }, { id: 'hints-bad', file: 'h2.json' }] },
    'packs/h.json': { format: 'revizio-hints', version: 1, subject: 'Français', items: [
      { level: '6e', catalogTitle: 'Sujet et verbe', match: 'Quel mot est le verbe ?', hint: 'Cherche ce qui change au passé.', hint2: 'Mets la phrase à l\'imparfait.' },
      { level: '6e', catalogTitle: 'Sujet et verbe', match: 'Qui est le sujet ?', hint: 'nouveau' },
      { level: '6e', catalogTitle: 'Sujet et verbe', match: 'Sans indice ?', hint2: 'seul' }] },
    'packs/h2.json': { format: 'revizio-hints', version: 1, subject: 'Français', items: [null, { level: '6e', catalogTitle: 'Sujet et verbe', hint: 'sans match' }, { level: '6e', catalogTitle: 'Sujet et verbe', match: 'Question tardive ?', hint: 'tardif' }] }
  };
  const fetchImpl = async u => { const j = files[u]; return j ? { ok: true, json: async () => j } : { ok: false }; };
  const q1 = { id: 'a', type: 'short', q: 'Quel mot est le verbe ?', answer: 'mange', explanation: '' };
  const q2 = { id: 'b', type: 'short', q: 'Qui est le sujet ?', answer: 'le chat', explanation: '', hint: 'déjà' };
  const q3 = { id: 'c', type: 'short', q: 'Sans indice ?', answer: 'rien', explanation: '' };
  const st = { v: 2, settings: { profileDone: true, level: '6e' }, courses: [{ id: 'c1', origin: 'pack', subject: 'Français', level: '6e', catalogTitle: 'Sujet et verbe', title: 'Sujet et verbe', lesson: [], questions: [q1, q2, q3] }], cards: [], decks: [], activity: { days: [] } };
  const h = make({ store: st, fetchImpl }), T = h.t; await h.wait(80);
  const qs = () => T.db.courses[0].questions;
  T.db.settings.fixesDone = ['hints-test']; // I1 : un JS 3.28 a pu marquer le lot dans fixesDone sans l'appliquer
  T.db.settings.hintsDone = [];
  await T.applyCorrections();
  check('batch : 1re question reçoit hint+hint2', qs()[0].hint === 'Cherche ce qui change au passé.' && qs()[0].hint2 === 'Mets la phrase à l\'imparfait.', JSON.stringify(qs()[0]));
  check('batch : question avec hint conservée', qs()[1].hint === 'déjà' && !qs()[1].hint2);
  check('batch : hint2 sans hint ignoré', qs()[2].hint === undefined && qs()[2].hint2 === undefined, JSON.stringify(qs()[2]));
  check('I1 : lot marqué dans hintsDone (clé séparée)', T.db.settings.hintsDone.includes('hints-test') && T.db.settings.hintsDone.includes('hints-bad'), JSON.stringify(T.db.settings.hintsDone));
  check('M1 : item null / sans match ne plante pas, lot suivant traité', true);
  check('I1 : fixesDone ne reçoit pas de lot d\'indices', !T.db.settings.fixesDone.includes('hints-bad'), JSON.stringify(T.db.settings.fixesDone));
  const n2 = await T.applyCorrections();
  check('second passage : 0 changement', n2 === 0, String(n2));
  // rejeu (hintsDone vidé) avec une question sans indice ajoutée entre-temps : elle reçoit son indice, les autres ne bougent pas
  qs().push({ id: 'd', type: 'short', q: 'Question tardive ?', answer: 'x', explanation: '' });
  T.db.settings.hintsDone = [];
  const n3 = await T.applyCorrections();
  check('rejeu : la question tardive reçoit son indice', qs()[3].hint === 'tardif' && n3 === 1, n3 + ' ' + JSON.stringify(qs()[3]));
  check('rejeu : indices existants intacts', qs()[0].hint === 'Cherche ce qui change au passé.' && qs()[1].hint === 'déjà' && qs()[2].hint === undefined);
  // restauration d'une sauvegarde apportant des chapitres : fixesDone ET hintsDone remis à zéro
  T.applyBackup({ courses: [{ subject: 'Français', level: '6e', title: 'Autre', catalogTitle: 'Autre', lesson: [{ title: 'x', content: 'y' }], questions: [{ type: 'short', q: 'z ?', answer: 'zz' }] }] }, 'merge');
  check('restauration : hintsDone remis à zéro', Array.isArray(T.db.settings.hintsDone) && T.db.settings.hintsDone.length === 0, JSON.stringify(T.db.settings.hintsDone));
  const nq = T.normQuestions([{ type: 'short', q: 'x', answer: 'y', hint2: 'seul' }, { type: 'short', q: 'z', answer: 'y', hint: 'a'.repeat(200), hint2: 'b'.repeat(200) }]);
  check('hint2 sans hint ignoré', nq[0].hint2 === undefined && nq[0].hint === undefined);
  check('hint et hint2 tronqués à 140', nq[1].hint.length === 140 && nq[1].hint2.length === 140);
  const dup = T.normQuestions([{ type: 'short', q: 'x', answer: 'y', hint: 'a', hint2: 'b' }, { type: 'short', q: 'x', answer: 'y', hint: 'a' }]);
  check('hint2 ignoré pour les doublons', dup.length === 1);
  const q = { type: 'qcm', q: 'Quel ?', choices: ['a', 'b'], answer: 0, hint: 'niv1', hint2: 'niv2' };
  const mk = qq => { const body = h.w.document.createElement('div'); h.w.document.body.appendChild(body); let res = null; h.t.renderExercise(qq, body, (ok, info) => { res = info; }); return { body, res: () => res }; };
  let r = mk(q);
  r.body.querySelector('#hintb').click();
  check('UI : niveau 1 affiché, niveau 2 pas encore', /niv1/.test(r.body.textContent) && !/niv2/.test(r.body.textContent));
  const b2 = r.body.querySelector('#hintb2');
  check('UI : bouton « Un indice de plus »', !!b2 && /Un indice de plus/.test(b2.textContent));
  b2.click();
  check('UI : niveau 2 affiché', /niv2/.test(r.body.textContent) && !r.body.querySelector('#hintb2'));
  h.w.REVIZIO_NOAUTOOK = true; // le harnais valide sinon dès le clic sur un choix
  r.body.querySelectorAll('.choice')[1].click(); const okb = r.body.querySelector('#ok'); check('UI : bouton Valider présent', !!okb); okb.click(); await h.wait(30);
  check('UI : done reçoit hint:true', !!r.res() && r.res().hint === true);
  // M2 : Entrée sur 💡 ne valide pas la réponse choisie
  r = mk(q); r.body.querySelectorAll('.choice')[0].click();
  const hb = r.body.querySelector('#hintb'); hb.focus();
  hb.dispatchEvent(new h.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  check('M2 : Entrée sur 💡 ne valide pas', r.res() === null && !r.body.querySelector('.choice').disabled, String(r.res()));
  // M3 : indice annoncé (role=status) et focus sur « Un indice de plus »
  hb.click();
  check('M3 : boîte d\'indice role=status', !!r.body.querySelector('[role="status"] .explain'));
  check('M3 : focus sur « Un indice de plus »', h.w.document.activeElement === r.body.querySelector('#hintb2'));
  const b2b = r.body.querySelector('#hintb2'); b2b.click();
  check('M3 : après niveau 2, focus conservé dans la boîte', !!r.body.querySelector('[role="status"]').contains(h.w.document.activeElement) || h.w.document.activeElement === r.body.querySelector('[role="status"]'));
  r.body.querySelector('#ok').click(); await h.wait(30);
  check('M2 : Valider fonctionne ensuite', r.res() !== null);
  // M4 : réponse courte sans variantes (auto-évaluation) : le bouton 💡 est proposé
  const sh = mk({ type: 'short', q: 'Capitale ?', answer: 'Paris', hint: 'Sur la Seine.' });
  check('M4 : short sans accept : bouton indice présent', !!sh.body.querySelector('#hintb'));
  sh.body.querySelector('#hintb').click();
  check('M4 : short sans accept : indice affiché', /Sur la Seine/.test(sh.body.textContent));
  r = mk({ ...q, hint2: undefined }); r.body.querySelector('#hintb').click();
  check('UI : sans hint2, pas de bouton de plus', !r.body.querySelector('#hintb2'));
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})();
