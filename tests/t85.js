/* Atelier de conversions : moteur pur conv.js (génération, grille, run de correction, diagnostics).
   Tout est recalculé ici, indépendamment de conv.js : arithmétique exacte en BigInt (jamais de flottant), géométrie du tableau, classification des erreurs.
   La batterie `suite(api, N)` ne dépend que de l'API publique du moteur : elle tourne sur le vrai moteur (via le harnais), puis sur des copies mutées
   de conv.js (contexte vm) qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const UN = { length: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'], mass: ['t', 'q', 'kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg'], capacity: ['hL', 'daL', 'L', 'dL', 'cL', 'mL'] };
const FAMS = Object.keys(UN);
const CANON = /^(0|[1-9]\d*)(,\d*[1-9])?$/;
const CODES = ['shift-column', 'zero-forgot', 'wrong-digit', 'unit-confused', 'comma', 'reversed-direction', 'generic'];

/* ---------- référence indépendante : décimaux exacts en BigInt ---------- */
const canon = (n, dec) => { let s = n.toString(); if (dec <= 0) return s; s = s.padStart(dec + 1, '0'); const i = s.slice(0, -dec), f = s.slice(-dec).replace(/0+$/, ''); return f ? i + ',' + f : i; };
const refShift = (v, k) => { const [i, f = ''] = v.split(','), n = BigInt(i + f), e = k - f.length; return e >= 0 ? canon(n * 10n ** BigInt(e), 0) : canon(n, -e); }; // v × 10^k
const digitsOf = s => s.replace(',', '');
/* tout ce que le test sait d'une question */
function refOf(ex) {
  const U = UN[ex.family], rf = U.indexOf(ex.from.unit), rt = U.indexOf(ex.to.unit), v = ex.from.value, [I, F = ''] = v.split(',');
  const dAt = o => o <= 0 ? (I.length - 1 + o >= 0 ? I[I.length - 1 + o] : '0') : (o <= F.length ? F[o - 1] : '0'); // chiffre à `o` colonnes de l'unité de départ (0 hors du nombre)
  const left = rf - (I.length - 1), right = rf + F.length, last = U.length - 1, lo = Math.min(left, rt), hi = Math.max(right, rt);
  const R = refShift(v, rt - rf), D = digitsOf(R), RV = digitsOf(refShift(v, rf - rt)), Ud = digitsOf(v);
  const place = []; for (let r = left; r <= hi; r++) place.push(dAt(r - rf));
  return { U, rf, rt, v, I, F, dAt, left, right, last, lo, hi, cols: hi - lo + 1, R, D, RV, Ud, place, s: Math.abs(rt - rf), down: rt > rf, commaAfter: R.includes(',') ? R.indexOf(',') : -1 };
}
/* classification attendue d'un chiffre faux `t` dans la case d'indice `i` de la séquence place + lecture (écrite ici, d'après les décisions du lot) */
function refCode(ref, kind, i, t) {
  if (kind === 'place') {
    const e = ref.place[i], o = ref.left - ref.rf + i;
    if (t === '0') return 'zero-forgot';
    if (t === ref.dAt(o - 1) || t === ref.dAt(o + 1)) return 'shift-column';
    if (ref.Ud.includes(t)) return 'wrong-digit';
    if (e === '0') return 'zero-forgot';
    return 'generic';
  }
  const e = ref.D[i];
  if (i < ref.RV.length && t === ref.RV[i]) return 'reversed-direction';
  if (i < ref.Ud.length && t === ref.Ud[i]) return 'unit-confused';
  if (t === ref.D[i - 1] || t === ref.D[i + 1]) return 'shift-column';
  if (ref.D.includes(t)) return 'wrong-digit';
  if (t === '0' || e === '0') return 'zero-forgot';
  return 'generic';
}

function suite(api, N) {
  const fails = new Map(), seen = [];
  const ok = (n, c, d = '') => { if (!seen.includes(n)) seen.push(n); if (!c && !fails.has(n)) fails.set(n, String(d).slice(0, 700)); };
  const { genConv, solveConv, createConvRun, CONV_MSG, convFallback, CONV_UNITS, CONV_LIVEP } = api;
  const LIVE = 3, NUMW = /\b(z[eé]ro|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|cent|mille|premi[eè]re?|seconde?)\b/i;

  /* ---------- constantes et messages ---------- */
  ok('CONV_UNITS : familles, unités et rangs', same(CONV_UNITS, UN), JSON.stringify(CONV_UNITS));
  ok('CONV_LIVEP = 3', CONV_LIVEP === LIVE, CONV_LIVEP);
  ok('CONV_MSG : tous les codes nommés, textes non vides', CODES.every(c => typeof CONV_MSG[c] === 'string' && CONV_MSG[c].length > 15), Object.keys(CONV_MSG).join());
  ok('CONV_MSG : aucun chiffre, aucun nombre en lettres, aucun nom d’unité', Object.values(CONV_MSG).every(m => !/\d/.test(m) && !NUMW.test(m) && !/\b(km|hm|dam|dm|cm|mm|kg|hg|dag|dg|cg|mg|daL|hL|dL|cL|mL)\b/.test(m)), JSON.stringify(Object.values(CONV_MSG).filter(m => /\d/.test(m) || NUMW.test(m))));
  ok('CONV_MSG : seul le message de virgule parle de virgule', Object.entries(CONV_MSG).every(([k, m]) => k === 'comma' ? /virgule/.test(m) : !/virgule/.test(m)), '');
  ok('CONV_MSG : codes distincts, textes distincts', new Set(Object.values(CONV_MSG)).size === Object.keys(CONV_MSG).length, '');

  /* ---------- erreurs de domaine ---------- */
  ok('genConv : RangeError hors 1..3 ou non entier', [0, 4, 5, -1, 1.5, '1', 'x', NaN, null, undefined, Infinity, {}].every(p => rangeErr(() => genConv(p, () => 0.5))), '');
  ok('convFallback : RangeError hors 1..3 ou non entier', [0, 4, 1.5, '1', 'x', NaN, null, undefined].every(p => rangeErr(() => convFallback(p))), '');
  const base = { p: 3, family: 'length', from: { value: '450', unit: 'cm' }, to: { unit: 'm' }, digits: 3, cols: 3 };
  const withEx = f => { const e = JSON.parse(JSON.stringify(base)); f(e); return e; };
  ok('solveConv : question saine acceptée', !rangeErr(() => solveConv(base)) && solveConv(base).answer === '4,5', '');
  const bad = {
    'null': null, 'chaîne': 'x', 'sans from': withEx(e => { delete e.from; }), 'sans to': withEx(e => { delete e.to; }),
    'famille inconnue': withEx(e => { e.family = 'time'; }), 'famille __proto__': withEx(e => { e.family = '__proto__'; }), 'famille constructor': withEx(e => { e.family = 'constructor'; }),
    'unité d’une autre famille': withEx(e => { e.to.unit = 'g'; }), 'unités identiques': withEx(e => { e.to.unit = 'cm'; }), 'unité inconnue': withEx(e => { e.to.unit = 'x'; }),
    'quintal au départ': withEx(e => { e.family = 'mass'; e.from.unit = 'q'; e.to.unit = 'kg'; }), 'quintal à l’arrivée': withEx(e => { e.family = 'mass'; e.from.unit = 'kg'; e.to.unit = 'q'; }),
    'zéro final': withEx(e => { e.from.value = '4,50'; }), 'zéro de tête': withEx(e => { e.from.value = '04'; }), 'valeur nulle': withEx(e => { e.from.value = '0'; }), 'valeur nulle décimale': withEx(e => { e.from.value = '0,0'; }),
    'virgule finale': withEx(e => { e.from.value = '4,'; }), 'point décimal': withEx(e => { e.from.value = '4.5'; }), 'valeur nombre': withEx(e => { e.from.value = 450; }), 'valeur vide': withEx(e => { e.from.value = ''; }),
    'chiffres à gauche du tableau': withEx(e => { e.from.unit = 'km'; e.to.unit = 'm'; e.from.value = '99'; }),
    'décimales à droite du tableau': withEx(e => { e.from.unit = 'mm'; e.to.unit = 'm'; e.from.value = '2,5'; }),
    'objet unité': withEx(e => { e.from.unit = { toString: () => 'cm' }; })
  };
  for (const [k, e] of Object.entries(bad)) ok('solveConv : RangeError — ' + k, rangeErr(() => solveConv(e)), k);
  ok('createConvRun : RangeError sur question malformée', rangeErr(() => createConvRun(bad['unités identiques'])), '');

  /* ---------- fallback ---------- */
  const fbEx = [1, 2, 3].map(p => convFallback(p));
  ok('convFallback : déterministe, objets neufs à chaque appel', [1, 2, 3].every(p => same(convFallback(p), convFallback(p)) && convFallback(p) !== convFallback(p) && convFallback(p).from !== convFallback(p).from), '');

  /* ---------- une question : propriétés indépendantes ---------- */
  const stat = { p: { 1: {}, 2: {}, 3: {} } };
  const bump = (p, k) => { stat.p[p][k] = (stat.p[p][k] || 0) + 1; };
  function verifyEx(ex, p, tag) {
    const w = tag + ' P' + p + ' ' + JSON.stringify(ex);
    const shape = !!ex && typeof ex === 'object' && ex.p === p && FAMS.includes(ex.family) && !!ex.from && !!ex.to && typeof ex.from.value === 'string' && typeof ex.from.unit === 'string' && typeof ex.to.unit === 'string' && Number.isInteger(ex.digits) && Number.isInteger(ex.cols);
    ok('forme { p, family, from:{value,unit}, to:{unit}, digits, cols }', shape, w); if (!shape) return null;
    ok('aucune clé superflue (ni réponse, ni résultat dans la question)', Object.keys(ex).sort().join() === 'cols,digits,family,from,p,to' && Object.keys(ex.from).sort().join() === 'unit,value' && Object.keys(ex.to).join() === 'unit', w);
    const U = UN[ex.family], rf = U.indexOf(ex.from.unit), rt = U.indexOf(ex.to.unit);
    ok('unités de la même famille, distinctes, jamais le quintal', rf >= 0 && rt >= 0 && rf !== rt && ex.from.unit !== 'q' && ex.to.unit !== 'q', w);
    ok('valeur de départ canonique (pas de zéro final, un seul zéro de tête avant « 0, »)', CANON.test(ex.from.value) && /[1-9]/.test(ex.from.value), w);
    if (rf < 0 || rt < 0 || rf === rt || !CANON.test(ex.from.value)) return null;
    const ref = refOf(ex), { I, F, s, down, R, D } = ref;
    ok('le nombre de départ tient dans le tableau (une colonne par chiffre)', ref.left >= 0 && ref.right <= ref.last, w);
    ok('digits et cols exacts', ex.digits === digitsOf(ex.from.value).length && ex.cols === ref.cols, w + ' cols=' + ref.cols);
    ok('tableau de 7 colonnes au plus', ref.cols <= 7, w);
    ok('résultat de 5 chiffres au plus', D.length <= 5, w);
    ok('résultat canonique', CANON.test(R), R);
    const dec = F.length > 0, up = !down, resDec = R.includes(',');
    if (p === 1 || p === 2) {
      ok('P1/P2 : famille attendue', p === 1 ? ex.family === 'length' : ex.family !== 'length', w);
      ok('P1/P2 : entier de 1 à 999, écart de 1 à 3 rangs', !dec && +I >= 1 && +I <= 999 && s >= 1 && s <= 3, w);
      ok('P1/P2 : écart de 3 rangs → valeur de 1 à 99', s < 3 || +I <= 99, w);
      ok('P1/P2 : sens montant seulement si le résultat reste entier (écart ≤ 2)', down || (s <= 2 && !resDec), w);
    } else {
      ok('P3 : écart de 1 à 4 rangs', s >= 1 && s <= 4, w);
      ok('P3 : décimal au départ (1 à 3 décimales, 2 chiffres entiers au plus) ou sens montant à résultat décimal',
        (dec && F.length <= 3 && I.length <= 2) || (!dec && up && resDec && I.length <= 4), w);
    }
    /* grille */
    let g; try { g = solveConv(ex); } catch (e) { ok('solveConv ne lève pas sur une question générée', false, w + ' ' + e.message); return null; }
    ok('Grid.answer = résultat exact (BigInt)', g.answer === R, w + ' ' + g.answer + ' ≠ ' + R);
    ok('Grid.cols : colonnes contiguës de la famille, une par rang utile', Array.isArray(g.cols) && g.cols.length === ref.cols && g.cols.every((c, i) => c.unit === U[ref.lo + i]), w + JSON.stringify(g.cols));
    ok('Grid : colonnes de départ et d’arrivée repérées', g.fromCol === ref.rf - ref.lo && g.toCol === ref.rt - ref.lo, w);
    ok('place : une case par colonne, de gauche à droite, du chiffre le plus fort à l’unité d’arrivée (au moins le nombre)', g.place.length === ref.place.length && g.place.map(c => c.expected).join('') === ref.place.join(''), w + ' ' + g.place.map(c => c.expected).join('') + ' vs ' + ref.place.join(''));
    ok('place : zéros de complément = cases à 0', g.place.slice(ref.right - ref.left + 1).every(c => c.expected === '0') && g.place.length - (ref.right - ref.left + 1) === Math.max(0, ref.rt - ref.right), w);
    ok('place : les cases sont des chiffres, ids distincts', g.place.every(c => /^\d$/.test(c.expected) && typeof c.id === 'string' && c.kind === 'place'), w);
    ok('read : chiffres du résultat canonique de gauche à droite', g.read.map(c => c.expected).join('') === D && g.read.every(c => c.kind === 'read'), w);
    ok('comma seulement si le résultat est décimal ; position et nombre de positions', resDec ? (g.comma && g.comma.after === R.indexOf(',') && g.comma.slots === D.length + 1 && g.comma.slots >= 3) : !g.comma, w + JSON.stringify(g.comma));
    const ids = g.place.concat(g.read).map(c => c.id).concat(g.comma ? ['comma'] : []);
    ok('ids de cases distincts', new Set(ids).size === ids.length, w);
    /* alt : chaque valeur fausse annoncée porte le code attendu ; aucune ne vaut la bonne valeur */
    const altOk = (cells, kind, off) => cells.every((c, i) => {
      const seenD = new Set();
      return c.alt && typeof c.alt === 'object' && Object.keys(c.alt).every(code => CODES.includes(code) && code !== 'generic' && (Array.isArray(c.alt[code]) ? c.alt[code] : [c.alt[code]]).every(t => { const dup = seenD.has(t); seenD.add(t); return !dup && /^\d$/.test(t) && t !== c.expected && refCode(ref, kind, i, t) === code; }))
        && [...'0123456789'].every(t => t === c.expected || seenD.has(t) || refCode(ref, kind, i, t) === 'generic');
    });
    ok('place.alt : codes et valeurs conformes à la classification indépendante', altOk(g.place, 'place'), w);
    ok('read.alt : codes et valeurs conformes à la classification indépendante', altOk(g.read, 'read'), w);
    ok('Grid.explain : texte non vide, seulement des unités visibles', typeof g.explain === 'string' && g.explain.length > 20 && (g.explain.match(/\b(km|hm|dam|dm|cm|mm|kg|hg|dag|dg|cg|mg|daL|hL|dL|cL|mL|t|q|m|g|L)\b/g) || []).every(u => g.cols.some(c => c.unit === u)), w + ' ' + g.explain);
    ok('Grid.explain : bon sens et bon nombre de colonnes', g.explain.includes(down ? 'droite' : 'gauche') && !g.explain.includes(down ? 'gauche' : 'droite') && g.explain.includes(' ' + s + ' colonne'), w + ' ' + g.explain);
    if (/graine/.test(tag)) { // répartition : seulement les tirages à graine (les rng dégénérés ne comptent pas)
      bump(p, down ? 'down' : 'up'); bump(p, 'fam:' + ex.family); bump(p, 's' + s); bump(p, resDec ? 'resDec' : 'resInt'); bump(p, dec ? 'startDec' : 'startInt'); bump(p, 'frac' + F.length);
      if (dec && up) bump(p, 'decUp'); if (dec && down) bump(p, 'decDown'); if (!dec && up && resDec) bump(p, 'intUpDec');
      bump(p, 'int' + I.length); bump(p, 'pair:' + ex.from.unit + '>' + ex.to.unit); if (g.comma) bump(p, 'after' + g.comma.after);
      if (ex.family === 'mass' && ref.lo <= 1 && ref.hi >= 1) bump(p, 'qShown');
    }
    return { g, ref };
  }

  /* ---------- tirages ---------- */
  const sources = { 'graine A': lcg(12345), 'graine B': lcg(987654321), 'rng = 0': () => 0, 'rng = 0,999999': () => 0.999999, 'rng = 0,5': () => 0.5, 'rng = 0,25': () => 0.25, 'rng = 1': () => 1, 'rng = NaN': () => NaN, 'rng = 7': () => 7, 'rng = −1': () => -1, 'rng alterné': (i => () => (i++ % 2 ? 0.9999 : 0.0001))(0), 'rng non numérique': () => 'x', 'rng indéfini': () => undefined };
  const pool = { 1: [], 2: [], 3: [] };
  for (let p = 1; p <= LIVE; p++) {
    for (const [name, rng] of Object.entries(sources)) {
      const n = /graine/.test(name) ? N : 20; let calls = 0;
      const counted = () => { calls++; return rng(); };
      for (let i = 0; i < n; i++) {
        const before = calls, ex = genConv(p, counted), r = verifyEx(ex, p, name);
        ok('génération bornée : au plus 50 essais, peu d’appels de rng', calls - before <= 3000, name + ' ' + (calls - before));
        if (r && /graine/.test(name)) pool[p].push({ ex, r });
      }
    }
    verifyEx(convFallback(p), p, 'repli');
    const fb = JSON.stringify(convFallback(p)); let nfb = 0, tot = 0; const rr = lcg(4242 + p);
    for (let i = 0; i < 500; i++) { tot++; if (JSON.stringify(genConv(p, rr)) === fb) nfb++; }
    ok('P' + p + ' : le repli n’est (presque) jamais tiré', nfb <= tot * 0.02, nfb + '/' + tot);
    /* reproductibilité et indépendance des objets */
    const a = [], b = []; let ra = lcg(777), rb = lcg(777);
    for (let i = 0; i < 30; i++) { a.push(genConv(p, ra)); b.push(genConv(p, rb)); }
    ok('P' + p + ' : reproductible à rng égal', same(a, b), '');
    a[0].from.value = '999999'; a[0].from.unit = 'zz'; const rc = lcg(777);
    ok('P' + p + ' : questions indépendantes (aucun objet partagé)', same(genConv(p, rc), b[0]) && convFallback(p).from.value !== '999999', '');
  }

  /* ---------- répartition ---------- */
  const S = stat.p, sum = (p, ks) => ks.reduce((n, k) => n + (S[p][k] || 0), 0);
  ok('P1 : seulement des longueurs', sum(1, ['fam:mass', 'fam:capacity']) === 0 && S[1]['fam:length'] > 0, JSON.stringify(S[1]));
  ok('P1 : sens descendant majoritaire, sens montant présent', S[1].down > 2 * (S[1].up || 0) && S[1].up > 0, S[1].down + '/' + S[1].up);
  ok('P1 : écarts de 1, 2 et 3 rangs tous présents', S[1].s1 > 0 && S[1].s2 > 0 && S[1].s3 > 0, '');
  ok('P1 : valeurs à 1, 2 et 3 chiffres présentes', S[1].int1 > 0 && S[1].int2 > 0 && S[1].int3 > 0, '');
  ok('P1 : km → m et m → cm tirés', S[1]['pair:km>m'] > 0 && S[1]['pair:m>cm'] > 0 && S[1]['pair:cm>mm'] > 0, '');
  ok('P2 : masses et capacités, jamais de longueurs', S[2]['fam:mass'] > 0 && S[2]['fam:capacity'] > 0 && !S[2]['fam:length'], '');
  ok('P2 : t ↔ kg tiré', S[2]['pair:t>kg'] > 0, '');
  ok('P2 : hL ↔ L tiré', S[2]['pair:hL>L'] > 0, '');
  ok('P2 : L ↔ cL tiré', S[2]['pair:L>cL'] > 0, '');
  ok('P2 : L ↔ mL tiré', S[2]['pair:L>mL'] > 0, '');
  ok('P2 : la colonne du quintal est affichée quand elle est entre le départ et l’arrivée', S[2].qShown > 0, '');
  ok('P2 : sens descendant majoritaire, sens montant présent', S[2].down > 2 * (S[2].up || 0) && S[2].up > 0, S[2].down + '/' + S[2].up);
  ok('P3 : les trois grandeurs', S[3]['fam:length'] > 0 && S[3]['fam:mass'] > 0 && S[3]['fam:capacity'] > 0, '');
  ok('P3 : décimal au départ, sens descendant', S[3].decDown > 0, '');
  ok('P3 : décimal au départ, sens montant', S[3].decUp > 0, '');
  ok('P3 : entier au départ, sens montant, résultat décimal', S[3].intUpDec > 0, JSON.stringify(S[3]));
  ok('P3 : 1, 2 et 3 décimales ; écarts de 1 à 4', S[3].frac1 > 0 && S[3].frac2 > 0 && S[3].frac3 > 0 && S[3].s1 > 0 && S[3].s2 > 0 && S[3].s3 > 0 && S[3].s4 > 0, '');
  ok('P3 : résultats entiers et décimaux (étape virgule présente et absente)', S[3].resDec > 0 && S[3].resInt > 0, '');
  ok('P3 : la position de la virgule varie (au moins 3 valeurs de « after »)', Object.keys(S[3]).filter(k => /^after\d/.test(k)).length >= 3, Object.keys(S[3]).filter(k => /^after/.test(k)).join());

  /* ---------- run : parcours, unicité, diagnostics ---------- */
  const NEUTRAL = new Set(['id', 'kind', 'col', 'slots']);
  const neutral = v => v && typeof v === 'object' && Object.keys(v).every(k => NEUTRAL.has(k)) && typeof v.id === 'string' && ['place', 'read', 'comma-choice'].includes(v.kind) && !/expected|alt|answer/.test(JSON.stringify(v));
  const seqOf = ref => ref.place.map(e => ({ kind: 'place', e })).concat([...ref.D].map(e => ({ kind: 'read', e })));
  /* avance un run neuf jusqu'à la case d'indice i (bonnes réponses) */
  const runTo = (ex, ref, i) => { const run = createConvRun(ex), sq = seqOf(ref); for (let k = 0; k < i; k++) run.type(sq[k].e); return run; };
  const hit = {}; const markSeen = (kind, code) => { hit[kind + ':' + code] = 1; };
  const M = Math.min(N, 120);
  for (let p = 1; p <= LIVE; p++) {
    let fullOk = 0, nCells = 0;
    for (const { ex, r } of pool[p].slice(0, M)) {
      const { g, ref } = r, sq = seqOf(ref), L = sq.length, hasComma = ref.commaAfter >= 0;
      const run = createConvRun(ex);
      ok('run : pas de clé grid/expected/answer exposée ; layout neutre', !('grid' in run) && !/expected|alt|answer|comma|read/.test(JSON.stringify(run.layout)) && same(Object.keys(run.layout).sort(), ['cols', 'family', 'fromCol', 'place', 'toCol']) && run.layout.place.length === ref.place.length && run.layout.cols.map(c => c.unit).join() === g.cols.map(c => c.unit).join(), JSON.stringify(run.layout));
      ok('run : answer() absent avant la fin', run.answer() === null && !run.done(), '');
      /* parcours complet réussi */
      let last = null, steps = 0, activeOk = true, order = [];
      while (!run.done() && steps++ < 40) {
        const a = run.active(); if (!neutral(a)) { activeOk = false; break; } order.push(a.kind);
        if (a.kind === 'comma-choice') { ok('comma-choice : slots = chiffres + 1 (≥ 3)', a.slots === ref.D.length + 1 && a.slots >= 3, JSON.stringify(a)); last = run.typeComma(ref.commaAfter); }
        else last = run.type(sq[steps - 1].e);
        ok('run : bonne réponse → ok, puis done à la dernière case', last.status === (run.done() ? 'done' : 'ok') && neutral(last.cell) && last.code === undefined, JSON.stringify(last));
      }
      ok('run : active() neutre à chaque étape (ni expected, ni alt)', activeOk, '');
      ok('run : ordre place → read → virgule', order.join() === [...Array(ref.place.length).fill('place'), ...Array(ref.D.length).fill('read'), ...(hasComma ? ['comma-choice'] : [])].join(), order.join());
      ok('run : parcours réussi → done, result ok, aucune erreur, answer() = résultat', run.done() && run.active() === null && same(run.result(), { ok: true, errors: [] }) && run.answer() === ref.R, JSON.stringify(run.result()));
      if (run.done() && run.result().ok) fullOk++;
      ok('run : après la fin, la saisie est ignorée', run.type('1').status === 'ignored' && run.typeComma(0).status === 'ignored', '');
      ok('run : state() des cases saisies', g.place.every((c, i) => run.state(c.id).status === 'ok' && run.state(c.id).value === ref.place[i]) && run.state('zzz').status === 'pending', '');
      /* entrées invalides : jamais d'essai consommé */
      const r2 = createConvRun(ex), junk = ['', 'a', '12', null, undefined, 5, ' ', '٣', '-1', {}, [], '1.5'];
      ok('run : entrées invalides ignorées (chiffre hors case, vide, nombre, objet)', junk.every(x => r2.type(x).status === 'ignored') && [0, 1, -1, 2.5, '1', NaN, null].every(x => r2.typeComma(x).status === 'ignored'), '');
      ok('run : state() d’un id étranger (constructor, __proto__, toString) = en attente', ['constructor', '__proto__', 'toString', 'hasOwnProperty'].every(k => r2.state(k).status === 'pending' && r2.state(k).value === ''), '');
      ok('run : entrées ignorées sans effet', r2.result().errors.length === 0 && r2.type(ref.place[0]).status === (L === 1 ? 'done' : 'ok'), '');
      /* chaque case : un seul chiffre accepté, chaque faux chiffre porte son code, 2ᵉ échec révèle */
      for (let i = 0; i < L; i++) {
        const { kind, e } = sq[i], j = kind === 'place' ? i : i - ref.place.length; nCells++;
        const accepted = [...'0123456789'].filter(t => runTo(ex, ref, i).type(t).status !== 'wrong' && runTo(ex, ref, i).type(t).status !== 'ignored');
        ok('aucune réponse ambiguë : un seul chiffre accepté par case', accepted.length === 1 && accepted[0] === e, p + ' ' + i + ' ' + accepted);
        for (const t of [...'0123456789']) {
          if (t === e) continue;
          const rn = runTo(ex, ref, i), act = rn.active(), want = refCode(ref, kind, j, t), x = rn.type(t);
          markSeen(kind, want);
          ok('faux chiffre : status wrong, code attendu, message du code, cellule neutre', x.status === 'wrong' && x.code === want && x.msg === CONV_MSG[want] && neutral(x.cell) && x.cell.id === act.id && x.explain === undefined, p + ' ' + kind + i + ' t=' + t + ' ' + JSON.stringify(x) + ' attendu ' + want);
          ok('faux chiffre : active() ne change pas, la case n’est pas révélée', rn.active().id === act.id && rn.state(act.id).status === 'wrong' && rn.state(act.id).value === t, '');
          ok('codes cohérents avec le type de case (lecture seulement : unit-confused, reversed-direction)', !(kind === 'place' && (want === 'unit-confused' || want === 'reversed-direction')), want);
          if (t === [...'0123456789'].find(d => d !== e) || want !== 'generic' && i % 3 === 0) {
            const y = rn.type(t);
            ok('2ᵉ échec : révélée, même code, explication présente, valeur montrée, case suivante', y.status === 'revealed' && y.code === want && y.msg === CONV_MSG[want] && typeof y.explain === 'string' && y.explain === g.explain && rn.state(act.id).status === 'revealed' && rn.state(act.id).value === e && (i === L - 1 && !hasComma ? rn.done() : rn.active().id !== act.id), JSON.stringify(y));
            ok('2ᵉ échec : une seule erreur enregistrée pour la case, run non réussi', same(rn.result().errors, [{ cellId: act.id, code: want }]) && rn.result().ok === false, JSON.stringify(rn.result()));
          }
        }
        /* faux puis bon : la case est validée mais l'erreur est comptée */
        const rw = runTo(ex, ref, i); rw.type(e === '0' ? '1' : '0'); const z = rw.type(e);
        ok('faux puis bon : ok, erreur comptée, run non réussi', (z.status === 'ok' || z.status === 'done') && rw.result().errors.length === 1 && rw.result().ok === false && rw.state(sq[i].kind === 'place' ? g.place[i].id : g.read[i - g.place.length].id).status === 'ok', JSON.stringify(z));
      }
      /* étape de la virgule */
      if (hasComma) {
        const rn0 = () => { const q = runTo(ex, ref, L); return q; };
        const q0 = rn0(), a0 = q0.active();
        ok('virgule : case neutre comma-choice (id comma), sans indice', neutral(a0) && a0.id === 'comma' && a0.kind === 'comma-choice' && a0.slots === ref.D.length + 1 && q0.type('3').status === 'ignored', JSON.stringify(a0));
        const accC = []; for (let j = 0; j < a0.slots; j++) { const q = rn0(), x = q.typeComma(j); if (x.status === 'ok' || x.status === 'done') accC.push(j); }
        ok('aucune réponse ambiguë : une seule position de virgule acceptée', same(accC, [ref.commaAfter]), p + ' ' + accC + ' after ' + ref.commaAfter);
        for (let j = 0; j < a0.slots; j++) {
          if (j === ref.commaAfter) continue; const q = rn0(), x = q.typeComma(j), y = q.typeComma(j); markSeen('comma', x.code);
          ok('virgule fausse : code comma, message, puis 2ᵉ échec révèle avec explication', x.status === 'wrong' && x.code === 'comma' && x.msg === CONV_MSG.comma && neutral(x.cell) && x.cell.id === 'comma' && y.status === 'revealed' && y.code === 'comma' && typeof y.explain === 'string' && q.done() && q.state('comma').status === 'revealed' && q.answer() === ref.R && same(q.result(), { ok: false, errors: [{ cellId: 'comma', code: 'comma' }] }), JSON.stringify([x, y]));
        }
        const q1 = rn0(); [a0.slots, a0.slots + 3, -1].forEach(j => q1.typeComma(j));
        ok('virgule : position hors bornes ignorée, aucun essai consommé', q1.result().errors.length === 0 && q1.typeComma(ref.commaAfter).status === 'done', '');
      }
    }
    ok('P' + p + ' : tous les parcours réussis menés à terme', fullOk === Math.min(M, pool[p].length) && fullOk > 0, fullOk);
  }
  const wantSeen = ['place:zero-forgot', 'place:shift-column', 'place:wrong-digit', 'place:generic', 'read:reversed-direction', 'read:unit-confused', 'read:shift-column', 'read:wrong-digit', 'read:zero-forgot', 'read:generic', 'comma:comma'];
  ok('tous les codes de diagnostic sont atteints sur l’échantillon', wantSeen.every(k => hit[k]), wantSeen.filter(k => !hit[k]).join());
  return { fails, seen };
}

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const src = fs.existsSync(dir + 'conv.js') ? fs.readFileSync(dir + 'conv.js', 'utf8') : '';
  const html = fs.readFileSync(dir + 'index.html', 'utf8'), sw = fs.readFileSync(dir + 'sw.js', 'utf8'), harness = fs.readFileSync(dir + 'tests/harness.js', 'utf8'), t3 = fs.readFileSync(dir + 'tests/t3.js', 'utf8');
  check('conv.js existe', src.length > 0);
  check('index.html : conv.js entre calc.js et atelier.js', html.indexOf('src="conv.js"') > html.indexOf('src="calc.js"') && html.indexOf('src="conv.js"') < html.indexOf('src="atelier.js"'));
  check('sw.js : ASSETS contient conv.js après calc.js', sw.indexOf("'conv.js'") > sw.indexOf("'calc.js'") && sw.indexOf("'conv.js'") < sw.indexOf("'atelier.js'"));
  check('harness.js et t3.js déclarent conv.js', /'calc\.js', 'conv\.js', 'atelier\.js'/.test(harness) && /calc\.js,conv\.js,atelier\.js/.test(t3));
  const code = src.split('/* ---------- État')[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('conv.js : moteur pur (ni DOM, ni db, ni stockage, un seul Math.random : le défaut de rng)', !/\b(document|window|localStorage|sessionStorage|navigator|db)\b/.test(code) && (code.match(/Math\.random/g) || []).length <= 1, (code.match(/\b(document|window|localStorage|db)\b/) || [''])[0]);
  check('conv.js : aucun flottant pour décider (pas de parseFloat, ni Number(valeur), ni division décimale)', !/parseFloat|toFixed|Math\.pow|\*\*/.test(code) && !/Number\([^)]*(value|from|terms)/.test(code), '');
  const names = ['genConv', 'solveConv', 'createConvRun', 'CONV_MSG', 'convFallback', 'CONV_UNITS', 'CONV_LIVEP'];
  const exposed = names.every(k => T[k] !== undefined);
  check('harnais : moteur de conversions exposé', exposed, names.filter(k => T[k] === undefined).join());
  if (!exposed) return done();

  /* ---- batterie sur le vrai moteur ---- */
  let real;
  try { real = suite(T, 1000); } catch (e) { check('batterie sur le vrai moteur : pas d’exception', false, e.stack); }
  if (real) for (const n of real.seen) check(n, !real.fails.has(n), real.fails.get(n));

  /* ---- mutants : chacun doit faire échouer la batterie ---- */
  const mutants = [
  /* [nom, motif exact dans conv.js, remplacement] */
  ['place : s’arrête à l’unité d’arrivée (chiffres du nombre oubliés en sens montant)', 'for (let r = left; r <= hi; r++) {\n    const o', 'for (let r = left; r <= rt; r++) {\n    const o'],
  ['place : commence à la colonne d’arrivée (colonnes à gauche du nombre demandées)', 'for (let r = left; r <= hi; r++) {\n    const o', 'for (let r = lo; r <= hi; r++) {\n    const o'],
  ['place : zéros de complément remplacés par un autre chiffre', ": (o <= F.length ? F[o - 1] : '0')", ": (o <= F.length ? F[o - 1] : '1')"],
  ['décalage : le résultat garde un zéro final après la virgule', ".slice(pt).replace(/0+$/, '')", '.slice(pt)'],
  ['décalage : zéro de tête conservé', ".slice(0, pt).replace(/^0+(?=\\d)/, '')", '.slice(0, pt)'],
  ['décalage : mauvais exposant en sens montant', 'let ds = I + F, pt = I.length + k;', 'let ds = I + F, pt = I.length + (k < 0 ? k + 1 : k);'],
  ['virgule : seulement les positions intérieures (moins de 3 choix)', 'slots: D.length + 1', 'slots: D.length - 1'],
  ['virgule : bonne position décalée', 'after: res.indexOf(\',\') }', 'after: res.indexOf(\',\') + 1 }'],
  ['virgule : étape supprimée', "if (res.includes(',')) grid.comma", 'if (false) grid.comma'],
  ['fuite : active() de lecture porte expected', "{ id: c.id, kind: 'read' }", "{ id: c.id, kind: 'read', expected: c.expected }"],
  ['fuite : active() de placement porte alt', 'col: c.col } : {', 'col: c.col, alt: c.alt } : {'],
  ['fuite : choix de virgule porte la bonne position', "kind: 'comma-choice', slots: c.slots }", "kind: 'comma-choice', slots: c.slots, after: c.expected }"],
  ['fuite : layout porte les chiffres attendus', 'place: grid.place.map(c => ({ id: c.id, col: c.col }))', 'place: grid.place.map(c => ({ id: c.id, col: c.col, expected: c.expected }))'],
  ['fuite : le run expose la grille', 'layout: { family: grid.family', 'grid, layout: { family: grid.family'],
  ['fuite : answer() disponible avant la fin', 'answer: () => run.done() ? grid.answer : null', 'answer: () => grid.answer'],
  ['essais : la valeur est révélée au 3ᵉ échec', 'tries[c.id] >= 2', 'tries[c.id] >= 3'],
  ['essais : la valeur est révélée au 1er échec', 'tries[c.id] >= 2', 'tries[c.id] >= 1'],
  ['essais : l’erreur est enregistrée à chaque tentative', 'if (!flagged.has(c.id)) {', 'if (true) {'],
  ['révélation : la valeur montrée est celle tapée', "mark(c, 'revealed', c.expected)", "mark(c, 'revealed', typed)"],
  ['fin : la dernière case ne renvoie pas done', "idx >= cells.length ? 'done' : 'ok'", "'ok'"],
  ['explication donnée dès le premier échec', "return { status: 'wrong', code, msg, cell: view(c) };", "return { status: 'wrong', code, msg, explain: grid.explain, cell: view(c) };"],
  ['explication : sens inversé', "(g.down ? 'droite' : 'gauche')", "(g.down ? 'gauche' : 'droite')"],
  ['explication : mauvais nombre de colonnes', "g.s + ' colonne'", "(g.s + 1) + ' colonne'"],
  ['message de virgule : donne un chiffre', "elle se met juste à droite du chiffre de la colonne", "elle se met après le chiffre 3 de la colonne"],
  ['message générique : donne la valeur', "'Revérifie ce chiffre en relisant le tableau.'", "'Revérifie ce chiffre : ce n’est pas le 7.'"],
  ['message de zéro : annonce zéro', "celles que le nombre ne remplit pas se complètent", "celles que le nombre ne remplit pas se complètent par zéro"],
  ['place : le zéro tapé ne prime plus sur la colonne voisine', "t => t === '0' ? 'zero-forgot' : (t === dAt(o - 1) || t === dAt(o + 1)) ? 'shift-column'", "t => (t === dAt(o - 1) || t === dAt(o + 1)) ? 'shift-column' : t === '0' ? 'zero-forgot'"],
  ['place : seule la colonne de gauche compte pour shift-column', '(t === dAt(o - 1) || t === dAt(o + 1))', '(t === dAt(o - 1))'],
  ['place : wrong-digit supprimé', 'own.includes(t) ? \'wrong-digit\'', 'false ? \'wrong-digit\''],
  ['lecture : reversed-direction étiqueté unit-confused', "? 'reversed-direction' :", "? 'unit-confused' :"],
  ['lecture : sens inverse confondu avec le bon sens', 'RV = convShift(ex.from.value, rf - rt)', 'RV = convShift(ex.from.value, rt - rf)'],
  ['lecture : unit-confused décalé', 't === Ud[i])', 't === Ud[i + 1])'],
  ['lecture : wrong-digit supprimé', "D.includes(t) ? 'wrong-digit'", "false ? 'wrong-digit'"],
  ['virgule fausse : code generic', "attempt(comma, String(i), 'comma')", "attempt(comma, String(i), 'generic')"],
  ['virgule : la position hors bornes (= slots) est acceptée', 'i >= comma.slots', 'i > comma.slots'],
  ['saisie : un nombre est accepté comme chiffre', "typeof digit !== 'string' || ", ''],
  ['saisie : la virgule est saisie comme un chiffre', " || cells[idx].kind === 'comma-choice') return { status: 'ignored' };\n      return attempt(cells[idx], digit", ") return { status: 'ignored' };\n      return attempt(cells[idx], digit"],
  ['saisie : après la fin la saisie n’est pas ignorée', 'if (run.done() || typeof digit', 'if (typeof digit'],
  ['état : un id étranger n’est pas en attente', 'Object.prototype.hasOwnProperty.call(st, id) ? st[id] : null', 'st[id] || null'],
  ['diagnostic : une seule valeur de la liste suffit → toutes', 'alt[k].some(x', 'alt[k].every(x'],
  ['diagnostic : la bonne valeur figure dans alt', 'if (t === expected) continue;', ''],
  ['le quintal devient unité de départ ou d’arrivée', "const CONV_SKIP = Object.freeze(['q'])", 'const CONV_SKIP = Object.freeze([])'],
  ['repli tiré à tous les coups', 'if (ex && convOk(ex))', 'if (false && convOk(ex))'],
  ['aucun filtre de palier', 'if (ex && convOk(ex))', 'if (ex)'],
  ['un seul essai de génération', 'essai < 50', 'essai < 1'],
  ['sens descendant minoritaire', 'convInt(rng, 1, 4) <= 3', 'convInt(rng, 1, 4) <= 1'],
  ['P2 : masses seulement', "['mass', 'capacity'][convInt(rng, 0, 1)]", "['mass', 'mass'][convInt(rng, 0, 1)]"],
  ['P3 : jamais d’entier montant à résultat décimal', "k <= 7 ? 'au'", "k <= 7 ? 'dd'"],
  ['colonne de départ mal repérée', 'fromCol: rf - lo', 'fromCol: rf - left'],
  ['colonne d’arrivée mal repérée', 'toCol: rt - lo', 'toCol: rt - left'],
  ['tableau : colonnes décalées', 'for (let r = lo; r <= hi; r++) cols.push', 'for (let r = lo + 1; r <= hi; r++) cols.push']
];
  const load = text => { const ctx = vm.createContext({}); return vm.runInContext(text + '\n;({ genConv, solveConv, createConvRun, CONV_MSG, convFallback, CONV_UNITS, CONV_LIVEP })', ctx); };
  const vmReal = load(src);
  check('contrôle : conv.js chargé seul (vm) donne les mêmes questions que le harnais', same(vmReal.genConv(3, lcg(5)), T.genConv(3, lcg(5))) && same(vmReal.genConv(1, lcg(9)), T.genConv(1, lcg(9))), '');
  const base60 = suite(vmReal, 60).fails; // les propriétés statistiques peuvent échouer à 60 tirages sur le vrai moteur : un mutant doit en faire échouer d'autres
  for (const [name, from, to] of mutants) {
    const n = src.split(from).length - 1;
    if (n !== 1) { check('mutant « ' + name + ' » : motif trouvé exactement une fois', false, n + ' occurrences'); continue; }
    let killed = false, how = '';
    try { const r = suite(load(src.replace(from, to)), 60); how = [...r.fails.keys()].find(k => !base60.has(k)); killed = !!how; } catch (e) { killed = true; how = 'exception : ' + e.message; }
    check('mutant tué : ' + name, killed, 'SURVIVANT');
  }
  done();
})();
