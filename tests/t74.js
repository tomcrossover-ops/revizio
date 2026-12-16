/* Atelier de géométrie : moteur de figures et atelier « Placer un point » (geo.js, famille pts).
   Les attendus (bornes des repères, format des consignes, classification des erreurs) sont écrits ici, indépendamment de geo.js.
   La batterie `suite(api)` ne dépend que de genQ / checkQ / figCheck / GEO_MSG : elle tourne sur le vrai moteur (via le harnais)
   puis sur des copies mutées de geo.js (chargées dans un contexte vm), qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const GRID = { 1: [0, 6, 0, 6], 2: [0, 10, 0, 10], 3: [-6, 6, -6, 6], 4: [-6, 6, -6, 6] }; // xmin, xmax, ymin, ymax
const fmt = n => n < 0 ? '−' + (-n) : String(n);
const inGrid = (p, x, y) => { const g = GRID[p]; return Number.isInteger(x) && Number.isInteger(y) && x >= g[0] && x <= g[1] && y >= g[2] && y <= g[3]; };
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* classification attendue d'une réponse fausse (indépendante de geo.js) */
const expectedCode = (a, r) => {
  if (r.x === a.x && r.y === a.y) return null;
  if (a.x !== a.y && r.x === a.y && r.y === a.x) return 'swap-xy';
  if (r.y === a.y && Math.abs(r.x - a.x) === 1) return 'off-by-one-x';
  if (r.x === a.x && Math.abs(r.y - a.y) === 1) return 'off-by-one-y';
  if (a.x !== 0 && r.x === -a.x && r.y === a.y) return 'sign-x';
  if (a.y !== 0 && r.x === a.x && r.y === -a.y) return 'sign-y';
  return 'wrong-point';
};

function suite(api) {
  const fails = new Map(); const bad = (n, d = '') => { if (!fails.has(n)) fails.set(n, String(d).slice(0, 300)); };
  const ok = (n, c, d) => { if (!c) bad(n, d); };
  const { genQ, checkQ, figCheck, GEO_MSG } = api;
  const geoFallback = api.geoFallback;

  function verifyQ(q, p, tag) {
    const g = GRID[p], t = tag + ' ' + JSON.stringify(q).slice(0, 160);
    ok('structure', q && q.family === 'pts' && q.p === p && typeof q.prompt === 'string' && q.prompt && typeof q.explain === 'string' && q.explain && q.fig && q.alt && q.sol && (q.mode === 'tap-point' || q.mode === 'pair'), t);
    if (!q || !q.fig || !q.answer) return null;
    const a = q.answer, fp = q.fig.points;
    ok('réponse entière dans le repère', inGrid(p, a.x, a.y), t);
    const fc = figCheck(q.fig); ok('figCheck(q.fig).ok', fc.ok === true, t + ' ' + JSON.stringify(fc.problems));
    const gr = q.fig.grid; ok('repère exact du palier', !!gr && same([gr.xmin, gr.xmax, gr.ymin, gr.ymax], g) && gr.labels === true, t);
    ok('pas d’objet, marks tableau', Array.isArray(q.fig.objs) && q.fig.objs.length === 0 && Array.isArray(q.fig.marks), t);
    ok('points : id = étiquette = une lettre, ids distincts', fp.every(pt => /^[A-F]$/.test(pt.id) && pt.label === pt.id) && new Set(fp.map(pt => pt.id)).size === fp.length, t);
    ok('sol = le point attendu', same(q.sol, { points: [{ x: a.x, y: a.y }] }), t);
    const atAnswer = fp.filter(pt => pt.x === a.x && pt.y === a.y);
    if (p === 1) ok('P1 : toujours tap-point', q.mode === 'tap-point', t);
    if (q.mode === 'tap-point') {
      const m = /^Place le point ([A-F])\((−?\d+) ; (−?\d+)\)\.$/.exec(q.prompt);
      const num = s => Number(s.replace('−', '-'));
      ok('tap-point : consigne « Place le point C(3 ; 2). » avec les coordonnées de la réponse', !!m && num(m[2]) === a.x && num(m[3]) === a.y && m[2] === fmt(a.x) && m[3] === fmt(a.y), t);
      ok('tap-point : la lettre de la consigne n’est pas déjà dessinée', !!m && !fp.some(pt => pt.id === m[1]), t);
      ok('tap-point : le point attendu n’est pas dessiné (ni aucun point à sa place)', atAnswer.length === 0, t);
      ok('tap-point : 0 point affiché (P1-P3), 2 en P4', fp.length === (p === 4 ? 2 : 0), t);
    } else {
      const L = atAnswer.length === 1 ? atAnswer[0].id : '?';
      ok('pair : consigne « Quelles sont les coordonnées du point A ? » sans aucun chiffre', q.prompt === 'Quelles sont les coordonnées du point ' + L + ' ?' && !/\d/.test(q.prompt), t);
      ok('pair : seulement P2 à P4', p >= 2, t);
      ok('pair : exactement un point dessiné à la réponse', atAnswer.length === 1, t);
      ok('pair : aucune coordonnée dans les étiquettes', fp.every(pt => !/\d|[()]|;/.test(pt.label)), t);
      ok('pair : 1 point affiché (P2-P3), 2 en P4', fp.length === (p === 4 ? 2 : 1), t);
    }
    /* alt : swap-xy seulement si x ≠ y ; toutes les valeurs dans le repère et différentes de la réponse ; codes connus */
    const alt = q.alt;
    ok('alt : swap-xy présent exactement quand x ≠ y', (alt['swap-xy'] !== undefined) === (a.x !== a.y), t + ' alt=' + JSON.stringify(alt));
    if (alt['swap-xy']) ok('alt : swap-xy = (y ; x)', same(alt['swap-xy'], [{ x: a.y, y: a.x }]), t);
    ok('alt : off-by-one-x / -y présents quand un voisin est dans le repère', ['off-by-one-x', 'off-by-one-y'].every(k => (alt[k] !== undefined) === (inGrid(p, k === 'off-by-one-x' ? a.x - 1 : a.x, k === 'off-by-one-y' ? a.y - 1 : a.y) || inGrid(p, k === 'off-by-one-x' ? a.x + 1 : a.x, k === 'off-by-one-y' ? a.y + 1 : a.y))), t);
    for (const k of Object.keys(alt)) {
      ok('alt : code connu avec message', typeof GEO_MSG[k] === 'string' && GEO_MSG[k].length > 0, t + ' ' + k);
      ok('alt : valeurs dans le repère et ≠ réponse', Array.isArray(alt[k]) && alt[k].length > 0 && alt[k].every(v => inGrid(p, v.x, v.y) && !(v.x === a.x && v.y === a.y)), t + ' ' + k);
    }
    /* checkQ */
    try {
      const good = checkQ(q, { x: a.x, y: a.y }); ok('checkQ : bonne réponse → ok', good && good.ok === true, t);
      const cand = [{ x: a.y, y: a.x }, { x: a.x - 1, y: a.y }, { x: a.x + 1, y: a.y }, { x: a.x, y: a.y - 1 }, { x: a.x, y: a.y + 1 }, { x: -a.x, y: a.y }, { x: a.x, y: -a.y }, { x: a.x + 2, y: a.y }, { x: a.x - 2, y: a.y }, { x: a.x + 1, y: a.y + 1 }];
      for (const r of cand) {
        if (!inGrid(p, r.x, r.y)) continue;
        const want = expectedCode(a, r), got = checkQ(q, r);
        if (want === null) { ok('checkQ : réponse égale à la bonne → ok', got.ok === true, t); continue; }
        ok('checkQ : code attendu pour une réponse fausse', got && got.ok === false && got.code === want && got.msg === GEO_MSG[want] && typeof got.msg === 'string', t + ' resp=' + JSON.stringify(r) + ' want=' + want + ' got=' + JSON.stringify(got));
        ok('checkQ : le message ne contient aucun chiffre', !/\d/.test(got.msg || ''), t);
      }
      const outs = [{ x: g[1] + 1, y: a.y }, { x: a.x, y: g[2] - 1 }, { x: g[0] - 1, y: a.y }, { x: a.x, y: g[3] + 1 }, { x: 99, y: -99 }];
      if (q.mode === 'tap-point') ok('checkQ : tap-point hors repère → RangeError', outs.every(r => rangeErr(() => checkQ(q, r))), t);
      else ok('checkQ : pair hors repère → { ok:false, code:out-of-range } sans chiffre, sans exception', outs.every(r => { const o = checkQ(q, r); return o && o.ok === false && o.code === 'out-of-range' && o.msg === GEO_MSG['out-of-range'] && !/\d/.test(o.msg); }), t);
      ok('checkQ : réponse mal formée → RangeError', [null, undefined, 3, {}, { x: 1 }, { x: 1.5, y: 2 }, { x: '3', y: 2 }, { x: NaN, y: 1 }].every(r => rangeErr(() => checkQ(q, r))), t);
    } catch (e) { bad('checkQ : exception inattendue', t + ' ' + e.message); }
    return q;
  }

  const rngs = { 'rng 0': () => 0, 'rng 0,999999': () => 0.999999, 'rng constant 0,5': () => 0.5, 'rng 1': () => 1, 'rng NaN': () => NaN };
  const stats = {};
  for (let p = 1; p <= 4; p++) {
    const seen = new Set(), st = stats[p] = { n: 0, tap: 0, pair: 0, axis: 0, trap: 0, quad: { '++': 0, '-+': 0, '--': 0, '+-': 0 }, distinct: 0 };
    const rng = lcg(7400 + p);
    for (let i = 0; i < 1000; i++) {
      const q = verifyQ(genQ('pts', p, rng), p, 'P' + p + ' tirage ' + i); if (!q) continue;
      const a = q.answer; st.n++; seen.add(JSON.stringify(q));
      if (q.mode === 'tap-point') st.tap++; else st.pair++;
      if (a.x === 0 || a.y === 0) st.axis++;
      if (a.x !== a.y && q.fig.points.some(pt => pt.x === a.y && pt.y === a.x)) st.trap++;
      if (a.x !== 0 && a.y !== 0) st.quad[(a.x > 0 ? '+' : '-') + (a.y > 0 ? '+' : '-')]++;
    }
    st.distinct = seen.size;
    ok('P' + p + ' : au moins 25 questions différentes sur 1000 tirages', st.distinct >= 25, st.distinct);
    if (p >= 2) ok('P' + p + ' : placer ET lire, chacun au moins 25 %', st.tap >= 250 && st.pair >= 250, JSON.stringify([st.tap, st.pair]));
    if (p === 1) ok('P1 : jamais de point sur un axe (1..6)', st.axis === 0, st.axis);
    if (p === 3) ok('P3 : les 4 quadrants, au moins 15 % chacun, aucun point sur un axe', st.axis === 0 && Object.values(st.quad).every(n => n >= 150), JSON.stringify(st));
    if (p === 4) {
      ok('P4 : au moins 5 % des tirages ont un point sur un axe', st.axis >= 50, st.axis);
      ok('P4 : au moins 30 % ont x ≠ y avec piège d’inversion (point (y ; x) affiché)', st.trap >= 300, st.trap);
    }
    /* rng dégénérés : toujours valides et déterministes */
    for (const [name, r] of Object.entries(rngs)) {
      let first = null;
      for (let i = 0; i < 3; i++) { const q = verifyQ(genQ('pts', p, r), p, 'P' + p + ' ' + name); const j = JSON.stringify(q); if (first === null) first = j; else if (j !== first) { bad('rng dégénéré : tirage déterministe', name); break; } }
    }
    const A = [], B = [], r1 = lcg(99 + p), r2 = lcg(99 + p);
    for (let i = 0; i < 40; i++) { A.push(genQ('pts', p, r1)); B.push(genQ('pts', p, r2)); }
    ok('même graine → mêmes questions', same(A, B));
    verifyQ(genQ('pts', p), p, 'P' + p + ' rng par défaut');
    /* repli déterministe */
    ok('geoFallback exposé', typeof geoFallback === 'function');
    if (typeof geoFallback === 'function') { verifyQ(geoFallback('pts', p), p, 'P' + p + ' repli'); ok('repli déterministe', same(geoFallback('pts', p), geoFallback('pts', p))); }
  }

  ok('GEO_MSG : out-of-range défini', typeof GEO_MSG['out-of-range'] === 'string');
  ok('geoFallback : famille sans repli ou palier invalide → RangeError (pas TypeError)', rangeErr(() => geoFallback('bis', 0)) && rangeErr(() => geoFallback('bis', 5)) && rangeErr(() => geoFallback('xyz', 1)) && rangeErr(() => geoFallback('pts', 0)) && rangeErr(() => geoFallback('pts', 5)));
  ok('GEO_MSG : swap-xy, off-by-one-x/-y, sans aucun chiffre', ['swap-xy', 'off-by-one-x', 'off-by-one-y'].every(k => typeof GEO_MSG[k] === 'string') && Object.values(GEO_MSG).every(m => typeof m === 'string' && !/\d/.test(m)));
  ok('GEO_MSG : swap-xy parle d’abscisse et d’ordonnée', /invers/.test(GEO_MSG['swap-xy']) && /abscisse/.test(GEO_MSG['swap-xy']) && /ordonn/.test(GEO_MSG['swap-xy']));

  /* erreurs de contrat */
  ok('genQ(bis, palier invalide) → RangeError ; par et bis ont leur moteur depuis le lot 2 (tests/t80.js, tests/t81.js)', rangeErr(() => genQ('bis', 0, lcg(1))) && rangeErr(() => genQ('bis', 5, lcg(1))) && genQ('par', 1, lcg(1)).family === 'par' && genQ('bis', 1, lcg(1)).family === 'bis');
  ok('genQ(famille inconnue) → RangeError', rangeErr(() => genQ('xyz', 1, lcg(1))) && rangeErr(() => genQ(undefined, 1, lcg(1))) && rangeErr(() => genQ('', 1, lcg(1))));
  ok('genQ(pts, palier invalide) → RangeError', [0, 5, -1, 1.5, NaN, '1', null, undefined].every(p => rangeErr(() => genQ('pts', p, lcg(1)))));

  /* figCheck : figures écrites à la main */
  const P = (id, x, y, lx, ly) => ({ id, x, y, label: id, lx, ly });
  const F = pts => ({ grid: { xmin: 0, xmax: 6, ymin: 0, ymax: 6, labels: true }, points: pts, objs: [], marks: [] });
  const fcok = f => { try { return figCheck(f).ok === true; } catch (e) { return 'exception ' + e.message; } };
  ok('figCheck : figure valide', fcok(F([P('A', 3, 2, 1, 1)])) === true && fcok(F([])) === true);
  ok('figCheck : deux points sur la même intersection refusés', fcok(F([P('A', 3, 2, 1, 1), P('B', 3, 2, -1, 1)])) === false);
  ok('figCheck : ids en double refusés', fcok(F([P('A', 3, 2, 1, 1), P('A', 4, 5, 1, 1)])) === false);
  ok('figCheck : point hors du repère refusé', fcok(F([P('A', 7, 2, -1, 1)])) === false && fcok(F([P('A', 3, -1, 1, 1)])) === false);
  ok('figCheck : coordonnée non entière refusée', fcok(F([P('A', 2.5, 2, 1, 1)])) === false);
  const F2 = pts => ({ grid: { xmin: -6, xmax: 6, ymin: -6, ymax: 6, labels: true }, points: pts, objs: [], marks: [] }); // repère à 4 quadrants : les axes sont à l'intérieur
  ok('figCheck : étiquette posée sur un axe refusée, hors de l’axe acceptée', fcok(F2([P('A', 3, 0, 1, 0)])) === false && fcok(F2([P('A', 3, 0, 1, 1)])) === true && fcok(F2([P('A', 0, 3, 0, 1)])) === false && fcok(F2([P('A', 0, 3, 1, 1)])) === true);
  ok('figCheck : étiquette sur les nombres des graduations refusée', fcok(F2([P('A', 3, -1, 1, 1)])) === false && fcok(F2([P('A', 3, -1, 1, -1)])) === true && fcok(F2([P('A', -1, 3, 1, 1)])) === false && fcok(F2([P('A', -1, 3, -1, 1)])) === true);
  ok('figCheck : étiquette qui sort du repère à bord nul refusée', fcok(F([P('A', 3, 0, 1, -1)])) === false && fcok(F([P('A', 0, 3, -1, 1)])) === false);
  ok('figCheck : étiquette qui sort du repère refusée', fcok(F([P('A', 6, 3, 1, 1)])) === false && fcok(F([P('A', 6, 3, -1, 1)])) === true);
  ok('figCheck : deux étiquettes qui se chevauchent refusées', fcok(F([P('A', 3, 2, 1, 1), P('B', 4, 2, -1, 1)])) === false && fcok(F([P('A', 3, 2, 1, 1), P('B', 4, 2, 1, 1)])) === true);
  ok('figCheck : position d’étiquette absente ou invalide refusée', fcok(F([{ id: 'A', x: 3, y: 2, label: 'A' }])) === false && fcok(F([P('A', 3, 2, 0, 0)])) === false && fcok(F([P('A', 3, 2, 2, 1)])) === false);
  ok('figCheck : repère mal formé refusé', fcok({ grid: { xmin: 3, xmax: 3, ymin: 0, ymax: 6, labels: true }, points: [], objs: [], marks: [] }) === false && fcok({ grid: { xmin: 0, xmax: 6.5, ymin: 0, ymax: 6, labels: true }, points: [], objs: [], marks: [] }) === false);
  ok('figCheck : objet qui référence un point inconnu refusé', fcok({ ...F([P('A', 1, 1, 1, 1)]), objs: [{ id: 'o1', kind: 'line', a: 'A', b: 'Z', name: '(AZ)' }] }) === false);
  ok('figCheck : figure absurde → ok:false sans exception', [null, undefined, 3, 'x', {}, { points: 3 }].every(f => fcok(f) === false));
  ok('figCheck : repère absent (null) accepté', fcok({ grid: null, points: [], objs: [], marks: [] }) === true);
  return { fails, stats };
}

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);

  /* ---- déclaration et pureté ---- */
  const src = fs.readFileSync(dir + 'geo.js', 'utf8');
  const html = fs.readFileSync(dir + 'index.html', 'utf8'), sw = fs.readFileSync(dir + 'sw.js', 'utf8');
  check('index.html : geo.js entre atelier.js et app.js', html.indexOf('src="atelier.js"') > 0 && html.indexOf('src="geo.js"') > html.indexOf('src="atelier.js"') && html.indexOf('src="app.js"') > html.indexOf('src="geo.js"'));
  check('sw.js : ASSETS contient geo.js après atelier.js', sw.indexOf("'geo.js'") > sw.indexOf("'atelier.js'") && sw.indexOf("'geo.js'") < sw.indexOf("'app.js'"));
  const code = src.split('/* ---------- État')[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('geo.js : moteur pur (ni DOM, ni db, ni stockage, ni Math.random hors défaut de rng)', !/\b(document|window|localStorage|sessionStorage|navigator|db)\b/.test(code) && (code.match(/Math\.random/g) || []).length <= 1, (code.match(/\b(document|window|localStorage|db)\b/) || [''])[0]);

  /* ---- harnais ---- */
  const names = ['genQ', 'checkQ', 'figCheck', 'GEO_MSG', 'GEO_FAMS', 'GEO_LIVE', 'GEO_PALIERS', 'GEO_SERIES', 'GEO_PASS', 'GEO_FALLBACK', 'geoFallback'];
  check('harnais : genQ, checkQ, figCheck, GEO_* exposés', names.every(k => T[k] !== undefined), names.filter(k => T[k] === undefined).join());
  check('constantes GEO_*', same(T.GEO_FAMS, ['pts', 'dds', 'par', 'bis', 'pla']) && same(T.GEO_LIVE, ['pts', 'dds', 'par', 'bis', 'pla']) && T.GEO_PALIERS === 4 && T.GEO_SERIES === 6 && T.GEO_PASS === 5, JSON.stringify([T.GEO_FAMS, T.GEO_LIVE, T.GEO_PALIERS, T.GEO_SERIES, T.GEO_PASS]));

  /* ---- batterie sur le vrai moteur ---- */
  let real;
  try { real = suite(T); } catch (e) { check('batterie sur le vrai moteur : pas d’exception', false, e.stack); }
  if (real) {
    check('batterie sur le vrai moteur : aucune propriété violée', real.fails.size === 0, [...real.fails].map(([k, v]) => k + ' [' + v + ']').slice(0, 4).join(' | '));
    for (const [n, v] of real.fails) check('propriété : ' + n, false, v);
    const s = real.stats; console.log('  stats P4 :', JSON.stringify(s[4]));
  }

  /* ---- mutations : chaque copie mutée doit faire échouer la batterie ---- */
  const load = text => vm.runInNewContext(text + '\n;({genQ,checkQ,figCheck,GEO_MSG,geoFallback})', {});
  const mutants = [
    ['checkQ accepte une coordonnée voisine', 'resp.x === q.answer.x && resp.y === q.answer.y', 'Math.abs(resp.x - q.answer.x) <= 1 && resp.y === q.answer.y'],
    ['swap-xy sans la condition x ≠ y', "if (x !== y) add('swap-xy'", "if (true) add('swap-xy'"],
    ['repère P1 décalé', 'xmin: 0, xmax: 6, ymin: 0, ymax: 6', 'xmin: 1, xmax: 7, ymin: 0, ymax: 6'],
    ['repère P3 décalé', '3: { xmin: -6,', '3: { xmin: -5,'],
    ['repère P2 décalé', 'xmin: 0, xmax: 10, ymin: 0, ymax: 10', 'xmin: 0, xmax: 10, ymin: 1, ymax: 11'],
    ['figCheck ne voit plus les points confondus', 'if (seen.has(k))', 'if (false)'],
    ['figCheck ne voit plus les étiquettes sur un axe', 'if (g && (geoOverlap(box, [-GEO_L.axis', 'if (false && (geoOverlap(box, [-GEO_L.axis'],
    ['checkQ ne lève plus RangeError hors repère', "throw new RangeError('Réponse hors du repère');", "return { ok: false, code: 'wrong-point', msg: GEO_MSG['wrong-point'] };"],
    ['pair hors repère lève RangeError au lieu de out-of-range', "if (q.mode === 'pair') return { ok: false, code: 'out-of-range'", "if (false) return { ok: false, code: 'out-of-range'"],
    ['pair hors repère jugé wrong-point', "code: 'out-of-range', msg: GEO_MSG['out-of-range'] }; //", "code: 'wrong-point', msg: GEO_MSG['wrong-point'] }; //"],
    ['la consigne « lire » révèle les coordonnées', "prompt = 'Quelles sont les coordonnées du point ' + letter + ' ?';", "prompt = 'Quelles sont les coordonnées du point ' + letter + geoPt(x, y) + ' ?';"]
  ];
  for (const [name, from, to] of mutants) {
    const n = src.split(from).length - 1;
    if (n !== 1) { check('mutation « ' + name + ' » : ancre trouvée une fois', false, n + ' occurrence(s)'); continue; }
    let detected = false, why = '';
    try { const r = suite(load(src.replace(from, to))); detected = r.fails.size > 0; why = [...r.fails.keys()].slice(0, 2).join(' / '); }
    catch (e) { detected = true; why = 'exception ' + e.message; }
    check('mutation détectée : ' + name, detected, 'la batterie passe malgré la mutation');
    if (detected) console.log('    ->', why);
  }

  /* ---- chemin d'échec : 50 tentatives au plus, puis repli déterministe du bon palier ---- */
  const hook = "if (figCheck(q.fig).ok &&";
  check('ancre du test d’échec forcé trouvée une fois', src.split(hook).length === 2);
  for (let p = 1; p <= 4; p++) {
    const ctx = {}; vm.createContext(ctx);
    vm.runInContext(src.replace(hook, "if ((globalThis.__calls = (globalThis.__calls || 0) + 1) < 0 && figCheck(q.fig).ok &&"), ctx);
    const gq = vm.runInContext('genQ', ctx), gf = vm.runInContext('geoFallback', ctx);
    const q = gq('pts', p, lcg(5 + p)), calls = ctx.__calls;
    check('P' + p + ' : générateur toujours rejeté → genQ renvoie le repli du palier', same(q, gf('pts', p)) && same(q, T.geoFallback('pts', p)) && q.p === p, JSON.stringify(q).slice(0, 120));
    check('P' + p + ' : la boucle est bornée (50 tentatives exactement)', calls === 50, calls);
    check('P' + p + ' : le repli passe figCheck et est valide', T.figCheck(q.fig).ok && T.checkQ(q, q.answer).ok === true);
  }
  done();
})();
