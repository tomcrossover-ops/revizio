const { make, check, done } = require('./harness');
const fs = require('fs');
const P = __dirname + '/../packs/', rd = n => JSON.parse(fs.readFileSync(P + n, 'utf8'));
const normText = s => String(s ?? '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const fetchImpl = async u => { const f = P + String(u).replace(/^packs\//, ''); if (!fs.existsSync(f)) return { ok: false }; const j = rd(String(u).replace(/^packs\//, '')); return { ok: true, json: async () => j }; };
const answers = q => { const a = q.answer; if (q.type === 'qcm') return [String((q.choices || [])[a] ?? '')]; if (typeof a === 'string' || typeof a === 'number') return [String(a)]; if (Array.isArray(a)) return a.filter(x => typeof x === 'string'); return []; };
(async () => {
  const hf = fs.readdirSync(P).filter(f => /^fixes-hints-.+\.json$/.test(f));
  check('au moins un fichier d\'indices', hf.length >= 2, hf.join(','));
  const packs = fs.readdirSync(P).filter(f => /^(CM|\d)/.test(f)).map(f => ({ f, d: rd(f) }));
  const idx = {}; packs.forEach(({ d }) => d.courses.forEach(c => { const k = c.subject + '|' + c.level + '|' + c.catalogTitle; (idx[k] = idx[k] || []).push(...c.questions); }));
  const corr = rd('corrections.json');
  const bids = corr.batches.filter(b => /^v329-hints-/.test(b.id));
  check('batches v329-hints-* : fichiers existants', bids.length === hf.length && bids.every(b => hf.includes(b.file)), bids.map(b => b.id + '>' + b.file).join(' '));
  const subjects = [];
  for (const f of hf) {
    const d = rd(f), it = d.items || []; subjects.push(d.subject);
    check(f + ' : format revizio-hints v1, items non vides', d.format === 'revizio-hints' && d.version === 1 && it.length > 0);
    let bl = '', b2 = '', bm = '', br = '', ba = '';
    it.forEach(x => {
      if (!x.hint || x.hint.length > 140) bl += x.match.slice(0, 30) + '|';
      if (x.hint2 && (x.hint2.length > 140 || !x.hint)) b2 += x.match.slice(0, 30) + '|';
      const qs = (idx[(x.subject || d.subject) + '|' + x.level + '|' + x.catalogTitle] || []).filter(q => normText(q.q) === normText(x.match));
      if (!qs.length) { bm += x.match.slice(0, 40) + '|'; return; }
      qs.forEach(q => (Array.isArray(q.accept) ? q.accept : []).forEach(v => { const nv = normText(v); if (nv.length < 4 || answers(q).some(a => normText(a) === nv)) return; [x.hint, x.hint2].forEach(h => { if (h && (' ' + normText(h) + ' ').includes(' ' + nv + ' ')) ba += nv + '@' + x.match.slice(0, 30) + '|'; }); }));
      qs.forEach(q => answers(q).forEach(a => { const na = normText(a); if (na.length < 4) return; [x.hint, x.hint2].forEach(h => { if (h && (' ' + normText(h) + ' ').includes(' ' + na + ' ')) br += na + '@' + x.match.slice(0, 30) + '|'; }); }));
    });
    check(f + ' : ' + it.length + ' indices ≤140, hint2 seulement avec hint', !bl && !b2, bl + b2);
    check(f + ' : chaque match retrouve une question du pack', !bm, bm.slice(0, 300));
    check(f + ' : aucun indice ne contient la réponse', !br, br.slice(0, 300));
    check(f + ' : aucun indice ne contient une variante acceptée (accept ≥ 4 car.)', !ba, ba.slice(0, 300));
  }
  const fixes = {};
  // jsdom : 2 matières au moins
  for (const subj of subjects.slice(0, 2)) {
    const h = make({ store: { v: 2, settings: { level: '6e', apiKey: '', name: 'Léo', profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } }, fetchImpl }), T = h.t; await h.wait(80);
    packs.filter(p => p.d.courses.some(c => c.subject === subj)).forEach(p => T.importPack(p.d));
    const qs = () => T.db.courses.filter(c => c.origin === 'pack' && c.subject === subj).flatMap(c => c.questions);
    const snap = () => qs().map(q => q.hint + '|' + q.hint2);
    const withHint = () => qs().filter(q => q.hint).length;
    qs().forEach(q => { delete q.hint; delete q.hint2; }); // simule un chapitre importé avant l'arrivée des indices dans les packs
    const before = withHint(), had = qs().filter(q => q.hint).map(q => q.q + '|' + q.hint + '|' + q.hint2);
    T.db.settings.fixesDone = []; T.db.settings.hintsDone = [];
    await T.applyCorrections();
    const after = withHint(), s1 = snap();
    fixes[subj] = after - before;
    console.log(subj + ' : ' + before + ' -> ' + after + ' questions avec indice / ' + qs().length);
    check(subj + ' : indices appliqués (augmente, ≤ nb questions)', after > before && after <= qs().length, before + '>' + after);
    const now = new Set(qs().filter(q => q.hint).map(q => q.q + '|' + q.hint + '|' + q.hint2));
    check(subj + ' : questions avec indice existant inchangées', had.every(x => now.has(x)));
    check(subj + ' : batch marqué fait', T.db.settings.hintsDone.includes('v329-hints-' + subj));
    await T.applyCorrections();
    check(subj + ' : second applyCorrections sans changement', JSON.stringify(snap()) === JSON.stringify(s1) && withHint() === after);
    check(subj + ' : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  }
  // C1 : base vide -> lots appliqués (aucun cours) -> import tardif d'un pack : les indices sont dans le pack lui-même
  {
    const h = make({ store: { v: 2, settings: { level: '6e', apiKey: '', name: 'Léo', profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } }, fetchImpl }), T = h.t; await h.wait(80);
    await T.applyCorrections();
    check('C1 : lots d\'indices marqués faits sur base vide', T.db.settings.hintsDone.some(x => /^v329-hints-/.test(x)));
    const p = packs.find(x => x.f === '6e-francais.json');
    T.importPack(p.d);
    const all = T.db.courses.filter(c => c.origin === 'pack').flatMap(c => c.questions).filter(q => !q.audio && q.type !== 'guide');
    const miss = all.filter(q => !q.hint);
    check('C1 : import tardif -> indice sur chaque question non audio', all.length > 50 && miss.length <= 2, miss.length + '/' + all.length);
    const nb = T.db.courses.length; T.importPack(p.d);
    check('C1 : réimport sans doublon', T.db.courses.length === nb);
    await T.applyCorrections();
    check('C1 : applyCorrections après import ne change rien', all.filter(q => !q.hint).length === miss.length);
  }
  // couverture globale : tous les packs, tous les batches
  {
    const h = make({ store: { v: 2, settings: { level: '6e', apiKey: '', name: 'Léo', profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } }, fetchImpl }), T = h.t; await h.wait(80);
    packs.forEach(p => T.importPack(p.d));
    T.db.settings.fixesDone = []; T.db.settings.hintsDone = [];
    await T.applyCorrections();
    const all = T.db.courses.filter(c => c.origin === 'pack').flatMap(c => c.questions).filter(q => !q.audio && q.type !== 'guide');
    const miss = all.filter(q => !q.hint);
    console.log('couverture globale : ' + (all.length - miss.length) + ' avec indice / ' + all.length + ' ; sans indice : ' + miss.length);
    miss.slice(0, 10).forEach(q => console.log('  sans indice : ' + String(q.q).slice(0, 80)));
    check('couverture globale : ≤ 5 questions sans indice (hors audio)', miss.length <= 5, miss.length + '/' + all.length);
  }
  // Guides des packs : contrôle générique (structure via normQuestions, fuite, doublons d'énoncé) + cas négatifs synthétiques
  {
    const hG = make({ store: { v: 2, settings: { level: '6e', apiKey: '', name: 'Léo', profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } }, fetchImpl }), TG = hG.t; await hG.wait(80);
    const wholeWord = (txt, a) => { const na = normText(a); return na.length >= 4 && (' ' + normText(txt) + ' ').includes(' ' + na + ' '); };
    // renvoie la liste des problèmes d'un guide ; seen = Set des normText(q) déjà vus dans le chapitre
    const guideProblems = (q, seen) => {
      const pb = [];
      if (!q || q.type !== 'guide') return ['pas un guide'];
      if (TG.normQuestions([JSON.parse(JSON.stringify(q))]).length !== 1) pb.push('rejeté par normQuestions');
      const st = Array.isArray(q.steps) ? q.steps : [];
      st.forEach((s, i) => {
        if (!String(s && s.ask || '').trim()) pb.push('étape ' + (i + 1) + ' : ask vide'); else if (s.ask.length > 90) pb.push('étape ' + (i + 1) + ' : ask > 90');
        if (!String(s && s.why || '').trim()) pb.push('étape ' + (i + 1) + ' : why vide'); else if (s.why.length > 140) pb.push('étape ' + (i + 1) + ' : why > 140');
        const ch = Array.isArray(s && s.choices) ? s.choices : [];
        if (ch.some(c => !String(c).trim())) pb.push('étape ' + (i + 1) + ' : choix vide');
        if (new Set(ch.map(normText)).size !== ch.length) pb.push('étape ' + (i + 1) + ' : choix identiques');
        if (ch.some(c => String(c).length > 40)) pb.push('étape ' + (i + 1) + ' : choix > 40');
      });
      const finals = [q.answer, ...(Array.isArray(q.accept) ? q.accept : [])].filter(x => typeof x === 'string');
      st.forEach((s, i) => finals.forEach(a => [s && s.ask, s && s.why, ...((s && s.choices) || [])].forEach(t => { if (typeof t === 'string' && wholeWord(t, a)) pb.push('étape ' + (i + 1) + ' : fuite de « ' + a + ' »'); })));
      const k = normText(q.q); if (seen) { if (seen.has(k)) pb.push('énoncé en double'); seen.add(k); }
      return pb;
    };
    const ok = { type: 'guide', q: 'Les enfants ___ (jouer) dans la cour hier.', steps: [{ ask: 'Quel est le sujet du verbe ?', choices: ['les enfants', 'la cour'], answer: 0, why: 'Le sujet répond à « qui est-ce qui ? ».' }, { ask: 'Quel temps indique « hier » ?', choices: ['le présent', "l'imparfait"], answer: 1, why: 'Hier, c\'est le passé : on décrit une action qui durait.' }], answer: 'jouaient', accept: [], explanation: 'Sujet pluriel, imparfait : jou-aient.' };
    const mk = o => Object.assign(JSON.parse(JSON.stringify(ok)), o);
    check('guides : guide synthétique valide accepté', guideProblems(ok, new Set()).length === 0, guideProblems(ok, new Set()).join('|'));
    check('guides : fuite de la réponse dans un choix détectée', guideProblems(mk({ steps: [{ ...ok.steps[0], choices: ['jouaient', 'la cour'] }, ok.steps[1]] }), new Set()).some(x => /fuite/.test(x)));
    check('guides : fuite de la réponse dans un why détectée', guideProblems(mk({ steps: [ok.steps[0], { ...ok.steps[1], why: 'On écrit jouaient ici.' }] }), new Set()).some(x => /fuite/.test(x)));
    check('guides : fuite d\'une variante acceptée détectée', guideProblems(mk({ accept: ['jouèrent'], steps: [{ ...ok.steps[0], ask: 'Écris jouèrent ?' }, ok.steps[1]] }), new Set()).some(x => /fuite/.test(x)));
    { const seen = new Set(); guideProblems(ok, seen); check('guides : énoncé en double détecté', guideProblems(mk({ q: 'Les enfants ___ (jouer) dans la cour, hier !' }), seen).includes('énoncé en double')); }
    check('guides : étape à choix identiques détectée', guideProblems(mk({ steps: [{ ...ok.steps[0], choices: ['Le présent', 'le  présent'] }, ok.steps[1]] }), new Set()).some(x => /identiques/.test(x)));
    check('guides : ask vide détecté', guideProblems(mk({ steps: [{ ...ok.steps[0], ask: '  ' }, ok.steps[1]] }), new Set()).some(x => /ask vide/.test(x)));
    check('guides : une seule étape rejetée', guideProblems(mk({ steps: [ok.steps[0]] }), new Set()).includes('rejeté par normQuestions'));
    // packs réels : tous les guides des packs français (vacuous tant qu'aucun contenu)
    let nG = 0, badG = '';
    packs.filter(p => /-francais\.json$/.test(p.f)).forEach(p => p.d.courses.forEach(c => { const seen = new Set(); (c.questions || []).forEach(q => { if (q.type === 'guide') nG++; const pb = q.type === 'guide' ? guideProblems(q, seen) : (seen.add(normText(q.q)), []); if (pb.length) badG += p.f + '|' + c.catalogTitle + '|' + String(q.q).slice(0, 30) + ' : ' + pb.join(',') + '\n'; }); }));
    console.log('guides dans les packs français : ' + nG);
    const cnt = f => { const d = packs.find(p => p.f === f); return d ? d.d.courses.reduce((n, c) => n + (c.questions || []).filter(q => q.type === 'guide').length, 0) : 0; };
    check('guides pilotes : CM2 >= 72 et 6e >= 83 contrôlés (non vacuous)', cnt('CM2-francais.json') >= 72 && cnt('6e-francais.json') >= 83, cnt('CM2-francais.json') + '/' + cnt('6e-francais.json'));
    check('guides : CM1 >= 66, 5e >= 46, 4e >= 48, 3e >= 35 contrôlés', cnt('CM1-francais.json') >= 66 && cnt('5e-francais.json') >= 46 && cnt('4e-francais.json') >= 48 && cnt('3e-francais.json') >= 35, ['CM1','5e','4e','3e'].map(l => cnt(l + '-francais.json')).join('/'));
    check('guides des packs : structure, fuite, énoncés uniques', !badG, badG.slice(0, 600));
    check('guides : aucune erreur JS', hG.errors.length === 0, hG.errors.join('|'));
  }
  done();
})();
