/* Contrôle générique des lots de problèmes de maths guidés (packs/fixes-guides-maths-<niveau>.json) :
   structure, longueurs, résultat absent des énoncés/étapes, recalcul de la réponse par l'expression `check`, doublons, déclaration dans corrections.json, application dans l'appli. */
const { make, check, done } = require('./harness');
const fs = require('fs');
const P = __dirname + '/../packs/', rd = n => JSON.parse(fs.readFileSync(P + n, 'utf8'));
const normText = s => String(s ?? '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const CHAPS = {
  CM2: ['Les quatre opérations', 'Fractions', 'Nombres décimaux', 'Proportionnalité', 'Périmètres et aires', 'Volumes, durées, grandeurs'],
  '6e': ['Les quatre opérations', 'Fractions', 'Proportionnalité', 'Périmètres et aires', 'Volumes et durées']
};
const NUM_RE = /\d+(?:[.,]\d+)?/g;
/* nombres entiers de mots d'un texte (jamais une sous-chaîne d'un autre nombre) ; « 1 200 » est lu 1200 */
const numsOf = s => (String(s ?? '').replace(/(\d)[   ](?=\d{3}(?!\d))/g, '$1').match(NUM_RE) || []).map(x => Number(x.replace(',', '.')));
const leaks = (text, ans) => { const a = Number(String(ans).replace(/[   ]/g, '').replace(',', '.')); return numsOf(text).some(n => Math.abs(n - a) < 1e-9); };
const evalCheck = e => { if (typeof e !== 'string' || !e.trim() || !/^[0-9+\-*/().,\s]+$/.test(e)) return NaN; try { return Number(Function('"use strict";return (' + e.replace(/,/g, '.') + ')')()); } catch (x) { return NaN; } };
const fetchImpl = async u => { const n = String(u).replace(/^packs\//, ''); if (!fs.existsSync(P + n)) return { ok: false }; const j = rd(n); return { ok: true, json: async () => j }; };
const empty = lvl => ({ v: 2, settings: { level: lvl, apiKey: '', name: 'Léo', profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } });
(async () => {
  const T0 = require('./harness').make({ store: empty('6e') }).t; // pour isNumAnswer
  const files = fs.readdirSync(P).filter(f => /^fixes-guides-maths-.+\.json$/.test(f)).sort();
  check('lots présents pour CM2 et 6e', ['CM2', '6e'].every(l => files.includes('fixes-guides-maths-' + l + '.json')), files.join(','));
  const corr = rd('corrections.json');
  const lots = {};
  for (const f of files) {
    const lvl = f.replace(/^fixes-guides-maths-/, '').replace(/\.json$/, '');
    const d = rd(f), items = Array.isArray(d.items) ? d.items : [];
    check(f + ' : niveau connu', !!CHAPS[lvl], lvl);
    if (!CHAPS[lvl]) continue;
    check(f + ' : format revizio-guides v1, matière maths, items non vides', d.format === 'revizio-guides' && d.version === 1 && d.subject === 'maths' && items.length > 0, JSON.stringify({ f: d.format, v: d.version, s: d.subject, n: items.length }));
    const pack = rd(lvl + '-maths.json');
    const chap = {}; pack.courses.forEach(c => { chap[c.catalogTitle] = c; });
    const seen = new Set(), bad = { lvl: '', cat: '', pack: '', str: '', len: '', num: '', chk: '', leak: '', dup: '' };
    items.forEach((it, i) => {
      const id = f + '#' + i, q = it && it.question;
      if (!it || !q) { bad.str += id + ' vide|'; return; }
      if (it.level !== lvl) bad.lvl += id + '|';
      if (!CHAPS[lvl].includes(it.catalogTitle)) bad.cat += id + ':' + it.catalogTitle + '|';
      if (!chap[it.catalogTitle]) bad.pack += id + '|';
      const st = q.steps;
      const okSteps = Array.isArray(st) && st.length >= 2 && st.length <= 5 && st.every(s => s && typeof s.ask === 'string' && s.ask.trim() && Array.isArray(s.choices) && s.choices.length >= 2 && s.choices.length <= 5 && s.choices.every(c => typeof c === 'string' && c.trim()) && new Set(s.choices.map(normText)).size === s.choices.length && Number.isInteger(s.answer) && s.answer >= 0 && s.answer < s.choices.length && typeof s.why === 'string' && s.why.trim());
      if (q.type !== 'guide' || typeof q.q !== 'string' || !q.q.trim() || !okSteps || !String(q.explanation || '').trim() || !String(q.skill || '').trim() || !String(q.pitfall || '').trim() || !(Number.isInteger(q.level) && q.level >= 1 && q.level <= 3) || (q.accept !== undefined && !Array.isArray(q.accept))) bad.str += id + '|';
      if (okSteps) st.forEach((s, j) => { if (s.ask.length > 90 || s.why.length > 140 || s.choices.some(c => c.length > 40)) bad.len += id + '.' + j + '|'; });
      if (!T0.isNumAnswer(q.answer)) bad.num += id + ':' + q.answer + '|';
      const r = evalCheck(it.check), a = Number(String(q.answer).replace(/[   ]/g, '').replace(',', '.'));
      if (!Number.isFinite(r) || !(Math.abs(r - a) < 1e-9)) bad.chk += id + ':' + it.check + '→' + r + '≠' + q.answer + '|';
      if (okSteps && T0.isNumAnswer(q.answer) && (leaks(q.q, q.answer) || st.some(s => leaks(s.ask, q.answer) || s.choices.some(c => leaks(c, q.answer))))) bad.leak += id + '|';
      const k = normText(q.q);
      if (seen.has(k) || (chap[it.catalogTitle] && chap[it.catalogTitle].questions.some(x => normText(x.q) === k))) bad.dup += id + '|'; seen.add(k);
    });
    check(f + ' : ' + items.length + ' item(s), niveau = celui du fichier', !bad.lvl, bad.lvl);
    check(f + ' : chapitre de la liste du niveau', !bad.cat, bad.cat);
    check(f + ' : chapitre présent dans le pack ' + lvl + '-maths', !bad.pack, bad.pack);
    check(f + ' : guide valide (2–5 étapes, choix distincts, bornes, skill/pitfall/explication, level 1–3)', !bad.str, bad.str);
    check(f + ' : longueurs ask ≤ 90, why ≤ 140, choix ≤ 40', !bad.len, bad.len);
    check(f + ' : réponse finale numérique', !bad.num, bad.num);
    check(f + ' : recalcul `check` = réponse', !bad.chk, bad.chk);
    check(f + ' : résultat absent de q, ask et choix', !bad.leak, bad.leak);
    check(f + ' : aucun énoncé en doublon (lot, chapitre du pack)', !bad.dup, bad.dup);
    const b = corr.batches.find(x => x.id === 'v339-guides-maths-' + lvl);
    check(f + ' : déclaré dans corrections.json (sans replace)', !!b && b.file === f && fs.existsSync(P + b.file) && !b.replace, JSON.stringify(b));
    lots[lvl] = { d, items, pack };
  }
  /* appli (jsdom) */
  for (const lvl of Object.keys(lots)) {
    const { items, pack } = lots[lvl];
    const nGuides = cs => cs.reduce((n, c) => n + c.questions.filter(q => q.type === 'guide').length, 0);
    const mine = h => h.t.db.courses.filter(c => c.origin === 'pack' && c.subject === 'maths' && c.level === lvl);
    // 1) pack installé avant l'arrivée des lots
    {
      const h = make({ store: empty(lvl), fetchImpl }), T = h.t; await h.wait(80);
      T.importPack(pack);
      T.db.courses.push({ id: 'fr', origin: 'pack', subject: 'francais', level: lvl, catalogTitle: 'Les quatre opérations', title: 'Les quatre opérations', lesson: [], questions: [{ id: 'f1', type: 'short', q: 'Autre matière', answer: 'x', explanation: '' }] });
      T.db.settings.guidesDone = [];
      const before = JSON.stringify(T.db.courses.filter(c => c.id === 'fr'));
      const n = await T.applyCorrections();
      const ok = items.every(it => { const c = mine(h).find(x => x.catalogTitle === it.catalogTitle); return c && c.questions.some(q => q.type === 'guide' && q.q === it.question.q && q.steps.length === it.question.steps.length && q.answer === String(it.question.answer)); });
      check(lvl + ' : guides ajoutés au bon chapitre maths', ok && n === items.length && nGuides(mine(h)) === items.length, n + '/' + items.length);
      check(lvl + ' : autre matière non touchée', JSON.stringify(T.db.courses.filter(c => c.id === 'fr')) === before);
      check(lvl + ' : lot marqué fait', T.db.settings.guidesDone.includes('v339-guides-maths-' + lvl));
      const n2 = await T.applyCorrections();
      T.db.settings.guidesDone = []; const n3 = await T.applyCorrections();
      check(lvl + ' : second passage = 0, rejeu sans doublon', n2 === 0 && n3 === 0 && nGuides(mine(h)) === items.length, n2 + ',' + n3);
      check(lvl + ' : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
    }
    // 2) chapitre non installé : ignoré
    {
      const h = make({ store: empty(lvl), fetchImpl }), T = h.t; await h.wait(80);
      const titles = new Set(items.map(i => i.catalogTitle));
      T.importPack({ ...pack, courses: pack.courses.filter(c => !titles.has(c.catalogTitle)) });
      const nc = T.db.courses.length; T.db.settings.guidesDone = [];
      const n = await T.applyCorrections();
      check(lvl + ' : chapitre non installé ignoré (aucun cours créé, 0 ajout)', n === 0 && T.db.courses.length === nc && nGuides(T.db.courses) === 0, n + '/' + T.db.courses.length + '/' + nc);
    }
    // 3) import tardif : lots appliqués sur base vide, puis chapitres qui arrivent (restauration fusionnée : remet guidesDone à zéro)
    {
      const h = make({ store: empty(lvl), fetchImpl }), T = h.t; await h.wait(80);
      T.db.settings.guidesDone = []; await T.applyCorrections();
      check(lvl + ' : base vide, lot marqué fait sans cours créé', T.db.settings.guidesDone.includes('v339-guides-maths-' + lvl) && T.db.courses.length === 0);
      const late = pack.courses.find(c => c.catalogTitle === items[0].catalogTitle), rest = pack.courses.filter(c => c !== late);
      T.importPack({ ...pack, courses: rest });
      await T.applyCorrections();
      check(lvl + ' : chapitres déjà là : aucun guide tant que le chapitre visé manque', nGuides(mine(h)) === 0);
      T.importPack({ ...pack, courses: [late] }); // import tardif du chapitre visé : le lot est déjà marqué fait
      const viaPack = nGuides(mine(h)) + (await T.applyCorrections());
      console.log(lvl + ' : import tardif par importPack seul -> ' + viaPack + ' guide(s) (lot déjà marqué fait)');
      const t = T.db.courses.find(c => c.catalogTitle === late.catalogTitle && c.origin === 'pack'); T.db.courses = T.db.courses.filter(c => c !== t);
      T.applyBackup({ courses: [{ ...JSON.parse(JSON.stringify(t)), id: 'zz' }] }, 'merge'); // chapitre qui arrive par restauration : remet guidesDone à zéro
      await T.applyCorrections();
      check(lvl + ' : import tardif reçoit les guides', nGuides(mine(h)) === items.length, nGuides(mine(h)) + '/' + items.length);
    }
  }
  done();
})();
