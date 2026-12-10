/* Guides : l'ordre des choix d'étape est mélangé à l'affichage, la correction suit l'indice d'origine (data-s). */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const q = T.normQuestions([{ type: 'guide', q: 'Combien de pots pour 24 m² ?', steps: [{ ask: 'Quelle opération ?', choices: ['Multiplier 24 par 6', 'Diviser 24 par 6', 'Soustraire 6 de 24', 'Diviser 24 par 8'], answer: 1, why: 'On cherche combien de fois 6 tient dans 24.' }, { ask: 'Que cherche-t-on ?', choices: ['Aire', 'Pots', 'Périmètre'], answer: 1, why: 'Le nombre de pots.' }], answer: '4', explanation: 'e', level: 2 }])[0];
  const draw = () => { const r = { body: h.w.document.createElement('div'), calls: [] }; h.w.document.body.appendChild(r.body); T.renderExercise(q, r.body, (ok, info) => r.calls.push({ ok, info }), {}); return r; };
  h.w.REVIZIO_NOSHUFFLE = false;
  const seen = new Set(); let good = true;
  for (let n = 0; n < 40; n++) {
    const r = draw(), chs = [...r.body.querySelectorAll('.choice[data-s]')];
    seen.add(chs.map(c => c.dataset.s).join(''));
    good = good && chs.length === 4 && chs.map(c => c.querySelector('.lt').textContent).join('') === 'ABCD' && chs.map(c => c.dataset.s).sort().join('') === '0123';
    const right = chs.find(c => c.dataset.s === '1'); right.click();
    good = good && right.classList.contains('good') && !chs.some(c => c.classList.contains('bad')) && /Bien vu/.test(r.body.textContent);
    r.body.remove();
  }
  check('ordre des 4 choix mélangé sur 40 affichages (≥ 6 ordres distincts)', seen.size >= 6, String(seen.size));
  check('lettres A-D dans l\'ordre d\'affichage, data-s = indice d\'origine, bonne réponse reconnue', good);
  const r = draw(), chs = [...r.body.querySelectorAll('.choice[data-s]')], bad = chs.find(c => c.dataset.s === '0'); bad.click();
  check('mauvais choix : marqué, bonne réponse montrée avec son texte', bad.classList.contains('bad') && chs.find(c => c.dataset.s === '1').classList.contains('good') && /Diviser 24 par 6/.test(r.body.textContent));
  h.w.REVIZIO_NOSHUFFLE = true;
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
