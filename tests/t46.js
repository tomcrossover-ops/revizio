/* Guides : la réponse finale est comparée strictement (accents, terminaisons) ; les autres types gardent leur tolérance. */
const fs = require('fs'), path = require('path');
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const g = (answer, accept) => ({ type: 'guide', q: 'Q', steps: [], answer, accept: accept || [] });
  const ok = (mine, answer, accept) => T.sameAnswer(mine, g(answer, accept));

  // --- les sept paires fautives sont refusées
  [['envoyé', 'envoyée'], ['parlais', 'parlait'], ['mangés', 'mangé'], ['ou', 'où'], ['a', 'à'], ['recu', 'reçu'], ['lances', 'lance']]
    .forEach(([mine, ans]) => check(`guide : « ${mine} » refusé pour « ${ans} »`, !ok(mine, ans)));
  check('guide : e ≠ è ≠ é', !ok('pere', 'père') && !ok('père', 'pere') && !ok('élève', 'eleve'));
  check('guide : article non toléré', !ok('pain', 'le pain') && !ok('le pain', 'pain'));
  check('guide : faute de frappe sur mot long refusée', !ok('boulangere', 'boulangère') && !ok('preparent', 'préparent') && !ok('visiteront', 'visiterons'));
  check('guide : pluriel en x refusé', !ok('chevals', 'cheval') && !ok('bijoux', 'bijou'));
  check('guide : réponse vide / ponctuation seule refusée', !ok('', 'a') && !ok('  ', 'a') && !ok('.', 'a'));

  // --- les formes équivalentes sont acceptées
  check('guide : exact', ok('envoyée', 'envoyée'));
  check('guide : casse', ok('ENVOYÉE', 'envoyée') && ok('Où', 'où'));
  check('guide : espaces autour et internes', ok('  il   y   a  ', 'il y a') && ok('il y a', 'il  y a'));
  check('guide : point final', ok('Le pain est préparé par le boulanger.', 'Le pain est préparé par le boulanger') && ok('Le pain est préparé par le boulanger', 'Le pain est préparé par le boulanger.'));
  check('guide : guillemets autour', ok('« Le pain est préparé par le boulanger. »', 'Le pain est préparé par le boulanger.') && ok('"jouaient"', 'jouaient'));
  check('guide : apostrophe typographique', ok('l’élève', "l'élève") && ok("l'élève", 'l’élève'));
  check('guide : NFC / NFD équivalents', ok('été', 'été') && ok('été', 'été') && ok('ça', 'ça'));
  check('guide : accept[] utilisé, strictement', ok('ils jouaient', 'jouaient', ['ils jouaient']) && !ok('ils jouait', 'jouaient', ['ils jouaient']));

  // --- les autres types sont inchangés (tolérants)
  const tr = { type: 'trous', q: 'x ___', answer: 'préparent' };
  check('trous : toujours tolérant (accents, pluriel, faute)', T.sameAnswer('preparent', tr) && T.sameAnswer('lances', { type: 'trous', q: 'x', answer: 'lance' }) && T.sameAnswer('le pain', { type: 'trous', q: 'x', answer: 'pain' }));
  check('short : toujours tolérant', T.sameAnswer('Recu', { type: 'short', q: 'x', answer: 'reçu', accept: ['reçu'] }) && T.sameAnswer('boulangere', { type: 'short', q: 'x', answer: 'boulangère', accept: ['boulangère'] }));
  check('calcul : inchangé', T.sameAnswer('12,0', { type: 'calcul', q: 'x', answer: '12' }) && !T.sameAnswer('13', { type: 'calcul', q: 'x', answer: '12' }));

  // --- guides existants des packs : réponse et accept acceptés, dernière lettre abîmée refusée
  const pdir = path.join(__dirname, '..', 'packs'), guides = [];
  const walk = (o, f) => { if (o && typeof o === 'object') { if (o.type === 'guide' && o.answer != null) guides.push([f, o]); Object.values(o).forEach(v => walk(v, f)); } };
  fs.readdirSync(pdir).filter(f => /\.json$/.test(f)).forEach(f => { try { walk(JSON.parse(fs.readFileSync(path.join(pdir, f), 'utf8')), f); } catch (e) { /* pas un pack */ } });
  check('packs : des guides trouvés (6e + CM2 français)', guides.filter(([f]) => /^(6e|CM2)-francais/.test(f)).length >= 100, String(guides.length));
  const badAcc = [], badDrop = [], badChg = [];
  const trim = s => String(s).trim().replace(/[\s.,;:!?…"«»'’“”]+$/, '');
  for (const [f, q] of guides) {
    const qq = { type: 'guide', q: q.q, answer: String(q.answer).trim(), accept: (q.accept || []).map(String) };
    [qq.answer, ...qq.accept].forEach(c => { if (!T.sameAnswer(c, qq)) badAcc.push(f + ' : ' + c); });
    const base = trim(qq.answer); if (!base) continue;
    const variants = [qq.answer, ...qq.accept].map(trim);
    const drop = base.slice(0, -1), chg = base.slice(0, -1) + (base.slice(-1).toLowerCase() === 'z' ? 'q' : 'z');
    if (drop && !variants.map(v => v.toLowerCase()).includes(drop.toLowerCase()) && T.sameAnswer(drop, qq)) badDrop.push(f + ' : ' + base);
    if (T.sameAnswer(chg, qq)) badChg.push(f + ' : ' + base);
  }
  check('packs : answer + chaque accept acceptés', badAcc.length === 0, badAcc.slice(0, 5).join(' | '));
  check('packs : dernière lettre retirée → refusé', badDrop.length === 0, badDrop.slice(0, 5).join(' | '));
  check('packs : dernière lettre changée → refusé', badChg.length === 0, badChg.slice(0, 5).join(' | '));
  console.log(`  (${guides.length} guides vérifiés)`);

  // --- l'écran guidé fonctionne toujours : bonne réponse, mauvaise (explication) puis arbitrage
  const q = T.normQuestions([{ type: 'guide', q: 'Les enfants ___ (jouer, imparfait).', steps: [{ ask: 'Sujet ?', choices: ['les enfants', 'la cour'], answer: 0, why: 'Les enfants.' }, { ask: 'Terminaison ?', choices: ['-ait', '-aient'], answer: 1, why: 'Pluriel.' }], answer: 'jouaient', accept: ['jouaient'], explanation: 'jouaient' }])[0];
  const run = (typed) => { const body = h.w.document.createElement('div'); h.w.document.body.appendChild(body); const calls = []; T.renderExercise(q, body, (o, i) => calls.push({ o, i }), {}); [0, 1].forEach(k => { body.querySelectorAll('.choice[data-s]')[k].click(); const nx = body.querySelector('#stepnext'); if (nx) nx.click(); });
    typed.forEach(v => { const i = body.querySelector('#ans'); if (!i || i.disabled) return; i.value = v; body.querySelector('#chk').click(); }); return { body, calls }; };
  let r = run(['jouaient']);
  check('écran : bonne réponse du 1er coup', r.calls.length === 1 && r.calls[0].o === true, JSON.stringify(r.calls));
  r = run(['jouait', 'jouais']);
  check('écran : 2 mauvaises → arbitrage proposé, réponse attendue affichée', !!r.body.querySelector('#yes') && r.body.textContent.includes('jouaient'), r.body.textContent.slice(0, 200));
  r = run(['jouait', 'jouaient']);
  check('écran : juste à la 2e tentative', r.calls.length === 1 && r.calls[0].o === false && r.calls[0].i && r.calls[0].i.late === true, JSON.stringify(r.calls));
  check('aucune erreur jsdom', h.errors.length === 0, h.errors.join('|'));
  done();
})();
