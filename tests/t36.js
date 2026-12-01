const { make, check, done } = require('./harness');
(async () => {
  const files = {
    'packs/corrections.json': { fixes: [], batches: [{ id: 'v331-hints-test', file: 'h.json', replace: true }] },
    'packs/h.json': { format: 'revizio-hints', version: 1, subject: 'Français', items: [
      { level: '6e', catalogTitle: 'Sujet et verbe', match: 'Q1 ?', hint: 'neuf 1', hint2: 'neuf 2' },
      { level: '6e', catalogTitle: 'Sujet et verbe', match: 'Q2 ?', hint: 'neuf sans h2' },
      { level: '6e', catalogTitle: 'Sujet et verbe', match: 'Q4 ?', hint: 'identique' }] }
  };
  const fetchImpl = async u => { const j = files[u]; return j ? { ok: true, json: async () => j } : { ok: false }; };
  const mkq = (id, q, extra) => ({ id, type: 'short', q, answer: 'xx', explanation: '', ...extra });
  const st = { v: 2, settings: { profileDone: true, level: '6e' }, courses: [{ id: 'c1', origin: 'pack', subject: 'Français', level: '6e', catalogTitle: 'Sujet et verbe', title: 'Sujet et verbe', lesson: [], questions: [
    mkq('a', 'Q1 ?', { hint: 'vieux 1', hint2: 'vieux 2' }), mkq('b', 'Q2 ?', { hint: 'vieux', hint2: 'vieux h2' }), mkq('c', 'Q3 ?', { hint: 'main' }),
    mkq('d', 'Q4 ?', { hint: 'identique' }), mkq('e', 'Q5 ?', { audio: 'x', hint: 'audio' })] }], cards: [], decks: [], activity: { days: [] } };
  const h = make({ store: st, fetchImpl }), T = h.t; await h.wait(80);
  T.db.settings.hintsDone = [];
  const qs = () => T.db.courses[0].questions;
  const n = await T.applyCorrections();
  check('replace : indice et hint2 remplacés', qs()[0].hint === 'neuf 1' && qs()[0].hint2 === 'neuf 2', JSON.stringify(qs()[0]));
  check('replace : ancien hint2 supprimé si le nouveau lot n\'en a pas', qs()[1].hint === 'neuf sans h2' && qs()[1].hint2 === undefined, JSON.stringify(qs()[1]));
  check('replace : question non listée intacte', qs()[2].hint === 'main');
  check('replace : rejeu sur indices déjà à jour = 0 changement', n === 0, String(n));
  check('lot marqué dans hintsDone', T.db.settings.hintsDone.includes('v331-hints-test'));
  check('second passage : 0 changement', (await T.applyCorrections()) === 0);
  done();
})();
