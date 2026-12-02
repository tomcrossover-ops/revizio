const { make, check, done } = require('./harness');
const store = () => ({ v: 2, settings: { level: '5e', apiKey: '', name: 'Léo' }, courses: [], cards: [], decks: [], activity: { days: [] } });
(async () => {
  const h = make({ store: store() }), T = h.t;
  const G = n => Array.from({ length: n }, (_, i) => ({ id: 'g' + i, type: 'guide', q: 'Guide numéro ' + i, steps: [], answer: '1' }));
  const Tr = n => Array.from({ length: n }, (_, i) => ({ id: 't' + i, type: 'trous', q: 'Trou numéro ' + i + ' ___', answer: 'x' }));
  const nG = l => l.filter(q => q.type === 'guide').length, uniq = l => new Set(l.map(q => T.qKey(q))).size === l.length;
  let wp = 0, wt = 0, dup = true, shortP = 99;
  for (let i = 0; i < 60; i++) {
    const p = T.pickWithMethod(G(12).concat(Tr(6)), 15); wp = Math.max(wp, nG(p)); dup = dup && uniq(p); shortP = Math.min(shortP, p.length);
    const c = { id: 'c', questions: G(12).concat(Tr(6)), lastTrain: [] }, t = T.pickTrain(c, 8); wt = Math.max(wt, nG(t)); dup = dup && uniq(t) && t.length === 8;
  }
  check('pickWithMethod(…,15) : au plus 5 guides', wp <= 5 && wp > 0, wp);
  check('pickWithMethod : série non vide (≥ 11 = 6 trous + 5 guides)', shortP >= 11, shortP);
  check('pickTrain 8 : au plus 2 guides', wt <= 2, wt);
  check('aucun doublon, séries pleines', dup);
  const small = T.pickTrain({ id: 'c', questions: G(3).concat(Tr(1)), lastTrain: [] }, 4);
  check('3 guides + 1 trous demandant 4 : les 4', small.length === 4 && nG(small) === 3 && uniq(small), small.length);
  const only = T.pickWithMethod(G(6), 6);
  check('guides seuls : série non vidée', only.length === 6);
  const nog = Tr(5); check('sans guide : inchangé', T.capGuides(nog, 4) === nog || (T.capGuides(nog, 4).length === 5));
  const cg = T.capGuides(G(9).concat(Tr(9)), 9); check('capGuides garde ≤3 guides en gardant l\'ordre', nG(cg.slice(0, 9)) <= 3);
  // séance
  T.db.courses.push({ id: 'cc', title: 'x', subject: 'maths', questions: G(12).concat(Tr(6)), skills: {}, lastTrain: [] });
  let ws = 0, sd = true;
  for (let i = 0; i < 40; i++) { const s = T.pickExercises(6); ws = Math.max(ws, nG(s.map(x => x.q))); sd = sd && uniq(s.map(x => x.q)) && s.length === 6; }
  check('pickExercises(6) : au plus 2 guides, série pleine, sans doublon', ws <= 2 && sd, ws);
  done();
})();
