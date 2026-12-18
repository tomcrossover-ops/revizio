/* Atelier de conversions : moteur pur conv.js (génération, grille, run de correction, diagnostics).
   Tout est recalculé ici, indépendamment de conv.js : arithmétique exacte en BigInt (jamais de flottant), géométrie du tableau, classification des erreurs.
   La batterie `suite(api, N)` ne dépend que de l'API publique du moteur : elle tourne sur le vrai moteur (via le harnais), puis sur des copies mutées
   de conv.js (contexte vm) qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const UN = { length: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'], mass: ['t', 'q', 'mag', 'kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg'], capacity: ['hL', 'daL', 'L', 'dL', 'cL', 'mL'] };
const FAMS = Object.keys(UN);
/* exposants absolus (base : m, g, L) : écrits ici, sans lien avec les indices du moteur */
const EXP = { km: 3, hm: 2, dam: 1, m: 0, dm: -1, cm: -2, mm: -3, t: 6, q: 5, mag: 4, kg: 3, hg: 2, dag: 1, g: 0, dg: -1, cg: -2, mg: -3, hL: 2, daL: 1, L: 0, dL: -1, cL: -2, mL: -3 };
const SKIPPED = ['q', 'mag'];
const CANON = /^(0|[1-9]\d*)(,\d*[1-9])?$/;
const CODES = ['units-first', 'shift-column', 'zero-forgot', 'wrong-digit', 'unit-confused', 'comma', 'reversed-direction', 'too-few', 'too-many', 'generic', 'comma-early', 'comma-twice', 'comma-missing', 'trailing-comma'];

/* ---------- référence indépendante : décimaux exacts en BigInt, exposants absolus ---------- */
const canon = (n, dec) => { let s = n.toString(); if (dec <= 0) return s; s = s.padStart(dec + 1, '0'); const i = s.slice(0, -dec), f = s.slice(-dec).replace(/0+$/, ''); return f ? i + ',' + f : i; };
const refShift = (v, k) => { const [i, f = ''] = v.split(','), n = BigInt(i + f), e = k - f.length; return e >= 0 ? canon(n * 10n ** BigInt(e), 0) : canon(n, -e); }; // v × 10^k
const refCmp = (a, b) => { const [ai, af = ''] = a.split(','), [bi, bf = ''] = b.split(','), n = Math.max(af.length, bf.length), x = BigInt(ai + af.padEnd(n, '0')), y = BigInt(bi + bf.padEnd(n, '0')); return x < y ? -1 : x > y ? 1 : 0; };
const digitsOf = s => s.replace(',', '');
/* tout ce que le test sait d'une question ; le résultat vient des EXPOSANTS (jamais des rangs du moteur) */
function refOf(ex) {
  const U = UN[ex.family], rf = U.indexOf(ex.from.unit), rt = U.indexOf(ex.to.unit), v = ex.from.value, [I, F = ''] = v.split(',');
  const dAt = o => o <= 0 ? (I.length - 1 + o >= 0 ? I[I.length - 1 + o] : '0') : (o <= F.length ? F[o - 1] : '0'); // chiffre à `o` colonnes de l'unité de départ (0 hors du nombre)
  const left = rf - (I.length - 1), right = rf + F.length, last = U.length - 1;
  /* fenêtre affichée : placement + jusqu'à pad.left colonnes à gauche et pad.right à droite si elles existent, 8 colonnes au plus (extras retirés d'abord à droite) */
  const blo = Math.min(left, rt), bhi = Math.max(right, rt), pad = ex.pad || { left: 0, right: 0 };
  let eL = Math.min(pad.left, blo), eR = Math.min(pad.right, last - bhi); while (bhi - blo + 1 + eL + eR > 8) { if (eR > 0) eR--; else eL--; }
  const lo = blo - eL, hi = bhi + eR;
  const R = refShift(v, EXP[ex.from.unit] - EXP[ex.to.unit]), D = digitsOf(R), Ud = digitsOf(v);
  const RV = digitsOf(refShift(v, EXP[ex.to.unit] - EXP[ex.from.unit])), S1 = digitsOf(refShift(R, 1)), S2 = digitsOf(refShift(R, -1));
  const order = []; for (let r = rf; r >= blo; r--) order.push(r); for (let r = rf + 1; r <= bhi; r++) order.push(r); // ordre de saisie : unités, vers la gauche (chiffres puis 0 de tête), vers la droite (décimales puis 0 de complément)
  const place = order.map(r => dAt(r - rf));
  return { U, rf, rt, v, I, F, dAt, left, right, last, lo, hi, blo, bhi, eL, eR, baseCols: bhi - blo + 1, cols: hi - lo + 1, R, D, RV, Ud, S1, S2, place, order, s: Math.abs(rt - rf), down: rt > rf, slots: hi - lo + 2, after: rt - lo + 1, startCol: left - lo, fromCol: rf - lo, intLen: R.includes(',') ? R.indexOf(',') : R.length };
}
/* code attendu d'un chiffre faux `t` dans la case de placement `i` */
function refPlaceCode(ref, i, t) {
  const e = ref.place[i], o = ref.order[i] - ref.rf;
  if (i === 0) return ref.Ud.includes(t) ? 'units-first' : 'generic'; // case des unités : tout chiffre du nombre tapé à la place du chiffre des unités
  if (t === '0') return 'zero-forgot';
  if (t === ref.dAt(o - 1) || t === ref.dAt(o + 1)) return 'shift-column';
  if (ref.Ud.includes(t)) return 'wrong-digit';
  if (e === '0') return 'zero-forgot';
  return 'generic';
}
/* code attendu d'un chiffre faux `t` à la lecture du chiffre k : lectures fautives complètes, préfixe cohérent, premier écart */
function refReadCode(ref, k, t) {
  const P = ref.D.slice(0, k);
  for (const [code, W] of [['reversed-direction', ref.RV], ['unit-confused', ref.Ud], ['shift-column', ref.S1], ['shift-column', ref.S2]]) if (W.slice(0, k) === P && W[k] === t && W[k] !== ref.D[k]) return code;
  if (ref.D.includes(t)) return 'wrong-digit';
  return t === '0' || ref.D[k] === '0' ? 'zero-forgot' : 'generic';
}
/* code attendu d'une mauvaise frontière f : d'après la valeur composée (unité = colonne à gauche de la frontière) */
function refFrontCode(ref, f) {
  const expCu = EXP[ref.U[ref.lo]] - (f - 1), comp = refShift(ref.v, EXP[ref.U[ref.rf]] - expCu); // exposant de la colonne à gauche de la frontière f
  if (comp === ref.v) return 'unit-confused';
  if (comp === refShift(ref.R, 1) || comp === refShift(ref.R, -1)) return 'comma';
  return (refCmp(comp, ref.v) > 0) !== (refCmp(ref.R, ref.v) > 0) ? 'reversed-direction' : 'comma';
}
/* étiquette que porte le moteur pour la valeur `t` dans `alt` */
const labelOf = (alt, t) => { for (const k of Object.keys(alt)) if (alt[k].includes(t)) return k; return 'generic'; };

function suite(api, N) {
  const fails = new Map(), seen = [];
  const ok = (n, c, d = '') => { if (!seen.includes(n)) seen.push(n); if (!c && !fails.has(n)) fails.set(n, String(d).slice(0, 700)); };
  const { genConv, solveConv, createConvRun, CONV_MSG, convFallback, CONV_UNITS, CONV_LIVEP } = api;
  const fresh = ex => createConvRun(ex);
  const LIVE = 3, NUMW = /\b(z[eé]ro|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|cent|mille|premi[eè]re?|seconde?)\b/i;

  /* ---------- constantes et messages ---------- */
  ok('CONV_UNITS : familles, unités et rangs', same(CONV_UNITS, UN), JSON.stringify(CONV_UNITS));
  ok('CONV_LIVEP = 5 (paliers 4 et 5 : aires et volumes, voir t92) ; ce fichier couvre les paliers 1 à 3', CONV_LIVEP === 5, CONV_LIVEP);
  ok('CONV_MSG : tous les codes nommés, textes non vides', CODES.every(c => typeof CONV_MSG[c] === 'string' && CONV_MSG[c].length > 15), Object.keys(CONV_MSG).join());
  ok('CONV_MSG : aucun chiffre, aucun nombre en lettres, aucun nom d’unité', Object.values(CONV_MSG).every(m => !/\d/.test(m) && !NUMW.test(m) && !/\b(km|hm|dam|dm|cm|mm|kg|hg|dag|dg|cg|mg|daL|hL|dL|cL|mL)\b/.test(m)), JSON.stringify(Object.values(CONV_MSG).filter(m => /\d/.test(m) || NUMW.test(m))));
  ok('CONV_MSG : seuls les messages de virgule, de zéro final et des unités parlent de virgule', Object.entries(CONV_MSG).every(([k, m]) => ['comma', 'trailing-zero', 'units-first', 'comma-early', 'comma-twice', 'comma-missing', 'trailing-comma'].includes(k) ? /virgule/.test(m) : !/virgule/.test(m)), '');
  ok('CONV_MSG : codes distincts, textes distincts', new Set(Object.values(CONV_MSG)).size === Object.keys(CONV_MSG).length, '');

  /* ---------- erreurs de domaine ---------- */
  ok('genConv : RangeError hors 1..5 ou non entier', [0, 6, 7, -1, 1.5, '1', 'x', NaN, null, undefined, Infinity, {}].every(p => rangeErr(() => genConv(p, () => 0.5))), '');
  ok('convFallback : RangeError hors 1..5 ou non entier', [0, 6, 1.5, '1', 'x', NaN, null, undefined].every(p => rangeErr(() => convFallback(p))), '');
  const base = { p: 3, family: 'length', from: { value: '450', unit: 'cm' }, to: { unit: 'm' }, digits: 3, cols: 3, pad: { left: 0, right: 0 } };
  const withEx = f => { const e = JSON.parse(JSON.stringify(base)); f(e); return e; };
  ok('solveConv : question saine acceptée', !rangeErr(() => solveConv(base)) && solveConv(base).answer === '4,5', '');
  const bad = {
    'null': null, 'chaîne': 'x', 'sans from': withEx(e => { delete e.from; }), 'sans to': withEx(e => { delete e.to; }),
    'famille inconnue': withEx(e => { e.family = 'time'; }), 'famille __proto__': withEx(e => { e.family = '__proto__'; }), 'famille constructor': withEx(e => { e.family = 'constructor'; }),
    'unité d’une autre famille': withEx(e => { e.to.unit = 'g'; }), 'unités identiques': withEx(e => { e.to.unit = 'cm'; }), 'unité inconnue': withEx(e => { e.to.unit = 'x'; }),
    'quintal au départ': withEx(e => { e.family = 'mass'; e.from.unit = 'q'; e.to.unit = 'kg'; }), 'quintal à l’arrivée': withEx(e => { e.family = 'mass'; e.from.unit = 'kg'; e.to.unit = 'q'; }), 'myriagramme au départ': withEx(e => { e.family = 'mass'; e.from.unit = 'mag'; e.to.unit = 'kg'; }), 'myriagramme à l’arrivée': withEx(e => { e.family = 'mass'; e.from.unit = 'kg'; e.to.unit = 'mag'; }),
    'zéro final': withEx(e => { e.from.value = '4,50'; }), 'zéro de tête': withEx(e => { e.from.value = '04'; }), 'valeur nulle': withEx(e => { e.from.value = '0'; }), 'valeur nulle décimale': withEx(e => { e.from.value = '0,0'; }),
    'virgule finale': withEx(e => { e.from.value = '4,'; }), 'point décimal': withEx(e => { e.from.value = '4.5'; }), 'valeur nombre': withEx(e => { e.from.value = 450; }), 'valeur vide': withEx(e => { e.from.value = ''; }),
    'chiffres à gauche du tableau': withEx(e => { e.from.unit = 'km'; e.to.unit = 'm'; e.from.value = '99'; }),
    'décimales à droite du tableau': withEx(e => { e.from.unit = 'mm'; e.to.unit = 'm'; e.from.value = '2,5'; }),
    'pad absent': withEx(e => { delete e.pad; }), 'pad gauche 4': withEx(e => { e.pad.left = 4; }), 'pad droite 3': withEx(e => { e.pad.right = 3; }), 'pad négatif': withEx(e => { e.pad.left = -1; }),
    'pad décimal': withEx(e => { e.pad.right = 0.5; }), 'pad chaîne': withEx(e => { e.pad.right = '1'; }), 'pad nul': withEx(e => { e.pad = null; }),
    'objet unité': withEx(e => { e.from.unit = { toString: () => 'cm' }; })
  };
  for (const [k, e] of Object.entries(bad)) ok('solveConv : RangeError — ' + k, rangeErr(() => solveConv(e)), k);
  ok('createConvRun : RangeError sur question malformée', rangeErr(() => createConvRun(bad['unités identiques'])), '');

  /* ---------- fenêtre affichée : cas fixés (largeur 8 au plus, extras retirés à droite d'abord) ---------- */
  const exa = (family, value, from, to, pad, units) => { const ex = { p: 3, family, from: { value, unit: from }, to: { unit: to }, digits: value.replace(',', '').length, pad, cols: units.split(' ').length }; let r; try { r = solveConv(ex).cols.map(c => c.unit).join(' '); } catch (e) { r = 'ERR ' + e.message; } return r; };
  ok('fenêtre : t → g, 7 colonnes de placement + extras : 8 colonnes, extra de droite retiré', exa('mass', '5', 't', 'g', { left: 1, right: 2 }, 't q mag kg hg dag g dg') === 't q mag kg hg dag g dg', exa('mass', '5', 't', 'g', { left: 1, right: 2 }, 'a b'));
  ok('fenêtre : 6 colonnes de placement, une à gauche et deux à droite possibles : on garde celle de gauche, on retire une à droite', exa('mass', '12', 'kg', 'dg', { left: 1, right: 2 }, 'q mag kg hg dag g dg cg') === 'q mag kg hg dag g dg cg', exa('mass', '12', 'kg', 'dg', { left: 1, right: 2 }, 'a b'));
  ok('fenêtre : sans colonne disponible à droite (mm) ni à gauche (km), rien n’est ajouté', exa('length', '3', 'm', 'mm', { left: 0, right: 2 }, 'm dm cm mm') === 'm dm cm mm' && exa('length', '3', 'km', 'hm', { left: 1, right: 0 }, 'km hm') === 'km hm', '');
  ok('fenêtre : colonnes ajoutées à gauche et à droite quand elles existent', exa('length', '3', 'm', 'cm', { left: 1, right: 2 }, 'dam m dm cm mm') === 'dam m dm cm mm', exa('length', '3', 'm', 'cm', { left: 1, right: 2 }, 'a'));
  ok('fenêtre : pad à zéro = placement seul', exa('capacity', '4', 'L', 'cL', { left: 0, right: 0 }, 'L dL cL') === 'L dL cL', '');

  /* ---------- fallback ---------- */
  const fbEx = [1, 2, 3].map(p => convFallback(p));
  ok('convFallback : déterministe, objets neufs à chaque appel', [1, 2, 3].every(p => same(convFallback(p), convFallback(p)) && convFallback(p) !== convFallback(p) && convFallback(p).from !== convFallback(p).from), '');

  /* ---------- une question : propriétés indépendantes ---------- */
  const stat = { p: { 1: {}, 2: {}, 3: {} } };
  const bump = (p, k) => { stat.p[p][k] = (stat.p[p][k] || 0) + 1; };
  function verifyEx(ex, p, tag) {
    const w = tag + ' P' + p + ' ' + JSON.stringify(ex);
    const shape = !!ex && typeof ex === 'object' && ex.p === p && FAMS.includes(ex.family) && !!ex.from && !!ex.to && typeof ex.from.value === 'string' && typeof ex.from.unit === 'string' && typeof ex.to.unit === 'string' && Number.isInteger(ex.digits) && Number.isInteger(ex.cols) && !!ex.pad && Number.isInteger(ex.pad.left) && ex.pad.left >= 0 && ex.pad.left <= 3 && Number.isInteger(ex.pad.right) && ex.pad.right >= 0 && ex.pad.right <= 2;
    ok('forme { p, family, from:{value,unit}, to:{unit}, digits, cols }', shape, w); if (!shape) return null;
    ok('aucune clé superflue (ni réponse, ni résultat dans la question)', Object.keys(ex).sort().join() === 'cols,digits,family,from,p,pad,to' && Object.keys(ex.from).sort().join() === 'unit,value' && Object.keys(ex.to).join() === 'unit' && Object.keys(ex.pad).sort().join() === 'left,right', w);
    const U = UN[ex.family], rf = U.indexOf(ex.from.unit), rt = U.indexOf(ex.to.unit);
    ok('unités de la même famille, distinctes, jamais le quintal ni le myriagramme', rf >= 0 && rt >= 0 && rf !== rt && !SKIPPED.includes(ex.from.unit) && !SKIPPED.includes(ex.to.unit), w);
    ok('valeur de départ canonique (pas de zéro final, un seul zéro de tête avant « 0, »)', CANON.test(ex.from.value) && /[1-9]/.test(ex.from.value), w);
    if (rf < 0 || rt < 0 || rf === rt || !CANON.test(ex.from.value)) return null;
    const ref = refOf(ex), { I, F, s, down, R, D } = ref;
    ok('le nombre de départ tient dans le tableau (une colonne par chiffre)', ref.left >= 0 && ref.right <= ref.last, w);
    ok('digits et cols exacts', ex.digits === digitsOf(ex.from.value).length && ex.cols === ref.cols, w + ' cols=' + ref.cols);
    ok('placement de 7 colonnes au plus, tableau affiché de 8 colonnes au plus', ref.baseCols <= 7 && ref.cols <= 8 && ref.cols >= ref.baseCols, w);
    ok('colonnes supplémentaires : au plus 3 à gauche et 2 à droite, seulement si elles existent (famille), 8 colonnes au plus', ref.eL <= 3 && ref.eR <= 2 && ref.lo >= 0 && ref.hi <= ref.last && (ref.cols === 8 || (ref.eL === Math.min(ex.pad.left, ref.blo) && ref.eR === Math.min(ex.pad.right, ref.last - ref.bhi))), w + JSON.stringify([ref.eL, ref.eR, ex.pad]));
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
    ok('place : une case par colonne demandée, dans l’ordre de saisie (unités, vers la gauche, vers la droite)', g.place.length === ref.place.length && g.place.map(c => c.expected).join('') === ref.place.join('') && g.place.every((c, i) => c.col === ref.order[i] - ref.lo && c.id === 'p' + i), w + ' ' + g.place.map(c => c.expected).join('') + ' vs ' + ref.place.join(''));
    { const lead = ref.left - ref.blo, own = ref.right - ref.left + 1, trail = Math.max(0, ref.rt - ref.right), nL = ref.rf - ref.blo;
      ok('place : unités d’abord, dans la colonne de l’unité de départ, chiffre juste avant la virgule (dernier chiffre d’un entier)', g.place[0].col === ref.fromCol && g.place[0].expected === ref.Ud.slice(0, ref.I.length).slice(-1) && g.place[0].expected === ref.I[ref.I.length - 1], w);
      ok('place : puis vers la gauche (chiffres entiers, puis 0 de tête), puis vers la droite (décimales, puis 0 de complément)', g.place.length === lead + own + trail && g.place.slice(1, 1 + nL).every((c, i) => c.col === ref.fromCol - 1 - i) && g.place.slice(1 + nL).every((c, i) => c.col === ref.fromCol + 1 + i), w);
      ok('place : zéros de tête = cases à 0 entre la colonne d’arrivée et le nombre, jamais le premier chiffre', g.place.filter(c => c.col < ref.startCol).every(c => c.expected === '0') && g.place.filter(c => c.col < ref.startCol).length === lead, w);
      bump(p, lead > 0 ? 'zéros de tête' : 'sans zéro de tête'); }
    ok('place : les cases sont des chiffres, ids distincts', g.place.every(c => /^\d$/.test(c.expected) && typeof c.id === 'string' && c.kind === 'place'), w);
    ok('read : chiffres du résultat canonique de gauche à droite', g.read.map(c => c.expected).join('') === D && g.read.every(c => c.kind === 'read'), w);
    const fr = g.frontier;
    ok('frontière : toujours présente, toutes les frontières du tableau (colonnes + 1 ≥ 3), la bonne à droite de la colonne d’arrivée', !!fr && fr.slots === ref.cols + 1 && fr.slots >= 3 && fr.after === ref.rt - ref.lo + 1 && g.toCol + 1 === fr.after, w + JSON.stringify(fr && { slots: fr.slots, after: fr.after }));
    ok('intLen = chiffres à gauche de la virgule du résultat', g.intLen === ref.intLen, w);
    const ids = g.place.concat(g.read).map(c => c.id).concat(['frontier']);
    ok('ids de cases distincts', new Set(ids).size === ids.length, w);
    /* alt : chaque valeur fausse annoncée porte le code attendu ; aucune ne vaut la bonne valeur ; tout chiffre sans alt est « generic » */
    const altOk = (cells, ref2) => cells.every((c, i) => {
      const seenD = new Set();
      return c.alt && typeof c.alt === 'object' && Object.keys(c.alt).every(code => CODES.includes(code) && code !== 'generic' && Array.isArray(c.alt[code]) && c.alt[code].every(t => { const dup = seenD.has(t); seenD.add(t); return !dup && /^\d$/.test(t) && t !== c.expected && ref2(i, t) === code; }))
        && [...'0123456789'].every(t => t === c.expected || seenD.has(t) || ref2(i, t) === 'generic');
    });
    ok('place.alt : codes et valeurs conformes à la classification indépendante', altOk(g.place, (i, t) => refPlaceCode(ref, i, t)), w);
    ok('read.alt : codes conformes aux lectures fautives complètes (préfixe + premier écart)', altOk(g.read, (i, t) => refReadCode(ref, i, t)), w);
    ok('frontier.alt : toute mauvaise frontière porte le code déduit de la valeur composée', Array.from({ length: fr.slots }, (_, f) => f).every(f => f === fr.after || labelOf(fr.alt, String(f)) === refFrontCode(ref, f)) && !(fr.alt.generic) && !Object.values(fr.alt).flat().includes(String(fr.after)), w + JSON.stringify(fr.alt));
    ok('Grid.explain : texte non vide, seulement des unités visibles', typeof g.explain === 'string' && g.explain.length > 20 && (g.explain.match(/\b(km|hm|dam|dm|cm|mm|kg|hg|dag|dg|cg|mg|daL|hL|dL|cL|mL|t|q|mag|m|g|L)\b/g) || []).every(u => g.cols.some(c => c.unit === u)), w + ' ' + g.explain);
    ok('Grid.explain : bon sens et bon nombre de colonnes', g.explain.includes(down ? 'droite' : 'gauche') && !g.explain.includes(down ? 'gauche' : 'droite') && g.explain.includes(' ' + s + ' colonne'), w + ' ' + g.explain);
    if (/graine/.test(tag)) { // répartition : seulement les tirages à graine (les rng dégénérés ne comptent pas)
      bump(p, down ? 'down' : 'up'); bump(p, 'fam:' + ex.family); bump(p, 's' + s); bump(p, resDec ? 'resDec' : 'resInt'); bump(p, dec ? 'startDec' : 'startInt'); bump(p, 'frac' + F.length);
      if (dec && up) bump(p, 'decUp'); if (dec && down) bump(p, 'decDown'); if (!dec && up && resDec) bump(p, 'intUpDec');
      bump(p, 'int' + I.length); bump(p, 'pair:' + ex.from.unit + '>' + ex.to.unit); bump(p, 'cols' + ref.cols); bump(p, 'padL' + ex.pad.left); bump(p, 'padR' + ex.pad.right); bump(p, 'idx' + ref.after); bump(p, 'fromRight' + (ref.slots - 1 - ref.after));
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
  ok('zéros de tête : au moins 100 énoncés de P3 sur l’échantillon, aucun en P1/P2 (leur sens montant est un multiple, sans zéro de tête)', S[3]['zéros de tête'] >= 100 && !S[1]['zéros de tête'] && !S[2]['zéros de tête'], [1, 2, 3].map(q => S[q]['zéros de tête']).join('/'));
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
  ok('colonnes supplémentaires tirées : 0 ou 1 à gauche, 0, 1 ou 2 à droite, à tous les paliers', [1, 2, 3].every(p => S[p].padL0 > 0 && S[p].padL1 > 0 && S[p].padR0 > 0 && S[p].padR1 > 0 && S[p].padR2 > 0), '');
  ok('P3 : tableaux de 2 à 6 colonnes au moins quatre largeurs différentes', Object.keys(S[3]).filter(k => /^cols\d/.test(k)).length >= 4, Object.keys(S[3]).filter(k => /^cols/.test(k)).join());

  /* ---------- run : parcours, unicité, diagnostics ---------- */
  const NEUTRAL = new Set(['id', 'kind', 'col', 'slots', 'side']);
  const neutral = v => v && typeof v === 'object' && Object.keys(v).every(k => NEUTRAL.has(k)) && typeof v.id === 'string' && ['place', 'frontier', 'read', 'comma'].includes(v.kind) && !/expected|alt|answer/.test(JSON.stringify(v));
  /* séquence des cases : placement, frontière, lecture */
  /* 3.46.2 : la virgule de lecture est posée par l'élève (typeComma) entre les chiffres entiers et les décimales ; un résultat entier n'en a pas */
  const seqOf = ref => ref.place.map(e => ({ kind: 'place', e })).concat([{ kind: 'frontier', e: ref.after }], [...ref.D].flatMap((e, k) => k === ref.intLen && ref.R.includes(',') ? [{ kind: 'comma', e: ',' }, { kind: 'read', e }] : [{ kind: 'read', e }]));
  const step = (run, it) => it.kind === 'frontier' ? run.typeFrontier(it.e) : it.kind === 'comma' ? run.typeComma() : run.type(it.e);
  const rIdx = (sq, i) => sq.slice(0, i).filter(x => x.kind === 'read').length; // rang du chiffre de lecture à l'indice i (la virgule n'a pas de rang)
  /* avance un run neuf jusqu'à la case d'indice i de la séquence (bonnes réponses) */
  const runTo = (ex, ref, i) => { const run = fresh(ex), sq = seqOf(ref); for (let q = 0; q < i; q++) step(run, sq[q]); return run; };
  const hit = {}; const markSeen = (kind, code) => { hit[kind + ':' + code] = 1; };
  const M = Math.min(N, 120);
  const wrongDigits = e => [...'0123456789'].filter(t => t !== e);
  for (let p = 1; p <= LIVE; p++) {
    let fullOk = 0;
    for (const { ex, r } of pool[p].slice(0, M)) {
      const { g, ref } = r, sq = seqOf(ref), L = sq.length, nP = ref.place.length, iF = nP, hasC = ref.R.includes(',');
      const run = fresh(ex);
      ok('run : pas de clé grid/expected/answer exposée ; layout neutre (ni lecture, ni frontière)', !('grid' in run) && !/expected|alt|answer|comma|read|frontier/.test(JSON.stringify(run.layout)) && same(Object.keys(run.layout).sort(), ['cols', 'family', 'fromCol', 'place', 'toCol']) && run.layout.place.length === nP && run.layout.cols.map(c => c.unit).join() === g.cols.map(c => c.unit).join(), JSON.stringify(run.layout));
      ok('run : answer() absent avant la fin', run.answer() === null && !run.done(), '');
      { const rs = createConvRun(ex), a0 = rs.active();
        ok('place : la première étape du run est la case des unités (colonne de l’unité de départ), neutre', same(a0, { id: 'p0', kind: 'place', col: ref.fromCol }) && neutral(a0) && rs.typeFrontier(ref.after).status === 'ignored' && rs.finish().status === 'ignored', JSON.stringify(a0));
        ok('place : un chiffre du nombre dans la case des unités porte units-first, message sans chiffre', (() => { const t = [...ref.Ud].find(d => d !== ref.place[0]); if (t === undefined) return true; const x = createConvRun(ex).type(t); return x.status === 'wrong' && x.code === 'units-first' && x.msg === CONV_MSG['units-first']; })(), ''); }
      /* mauvaise phase : ignoré, rien n'est consommé */
      ok('run : frontière, « Terminé » et chiffre de lecture avant leur tour : ignorés', run.typeFrontier(ref.after).status === 'ignored' && run.finish().status === 'ignored', '');
      /* parcours complet réussi */
      let activeOk = true, order = [], sideOk = true;
      for (let q = 0; q < L; q++) {
        const a = run.active(); if (!neutral(a)) { activeOk = false; break; } order.push(a.kind);
        if (a.kind === 'frontier') { ok('frontière : slots = colonnes + 1 (≥ 3)', a.slots === ref.cols + 1 && a.slots >= 3, JSON.stringify(a)); if (run.type('3').status !== 'ignored') activeOk = false; }
        if (a.kind === 'read') { const k = rIdx(sq, q); if (a.side !== (sq[q].kind === 'read' && k >= ref.intLen && hasC ? 'right' : 'left') || a.id !== 'r' + k) sideOk = false; }
        const x = step(run, sq[q]);
        ok('run : bonne réponse → ok (jamais done avant « Terminé »)', x.status === 'ok' && neutral(x.cell) && x.code === undefined && !run.done(), JSON.stringify(x));
      }
      const ph = run.active();
      ok('run : active() neutre à chaque étape (ni expected, ni alt)', activeOk && neutral(ph), '');
      ok('run : côté gauche/droite de la virgule correct, ids r<k>', sideOk && ph.kind === 'read' && ph.side === (hasC ? 'right' : 'left') && ph.id === 'r' + ref.D.length, JSON.stringify(ph)); // côté « droite » seulement si l'élève a posé la virgule : un résultat entier reste « gauche »
      ok('run : ordre place → frontière → lecture, sans fin automatique', order.join() === [...Array(nP).fill('place'), 'frontier', ...Array(L - nP - 1).fill('read')].join() && !run.done(), order.join());
      ok('run : tous les chiffres posés, la lecture reste ouverte : chiffre en trop refusé sans essai consommé', (() => { const y = run.type('4'), y2 = run.type('4'); return y.status === 'refused' && y.code === 'too-many' && y.msg === CONV_MSG['too-many'] && y2.status === 'refused' && !run.done() && run.state('r' + ref.D.length).status === 'pending'; })(), '');
      const fin = run.finish();
      ok('run : « Terminé » accepté quand tout est lu → done, answer() = résultat', fin.status === 'done' && run.done() && run.active() === null && run.answer() === ref.R && run.finish().status === 'ignored', JSON.stringify(fin));
      ok('run : le refus « en trop » est enregistré une fois (cellId finish) et la réussite n’est pas parfaite', same(run.result(), { ok: false, errors: [{ cellId: 'finish', code: 'too-many' }] }), JSON.stringify(run.result()));
      /* parcours parfait */
      const rp = fresh(ex); for (const it of sq) step(rp, it);
      ok('run : parcours parfait + « Terminé » → result ok, aucune erreur', rp.finish().status === 'done' && same(rp.result(), { ok: true, errors: [] }) && rp.answer() === ref.R, JSON.stringify(rp.result()));
      if (rp.result().ok) fullOk++;
      ok('run : après la fin, tout est ignoré', rp.type('1').status === 'ignored' && rp.typeFrontier(0).status === 'ignored' && rp.finish().status === 'ignored', '');
      ok('run : state() des cases saisies', g.place.every((c, i) => rp.state(c.id).status === 'ok' && rp.state(c.id).value === ref.place[i]) && rp.state('frontier').status === 'ok' && rp.state('frontier').value === String(ref.after) && rp.state('zzz').status === 'pending', '');
      /* « Terminé » trop tôt : refusé, aucun essai consommé, une seule erreur enregistrée */
      const rf2 = runTo(ex, ref, iF + 1), a0 = rf2.active(), t1 = rf2.finish(), t2 = rf2.finish();
      ok('« Terminé » trop tôt : refusé (too-few), message, aucune case consommée, même case active', t1.status === 'refused' && t1.code === 'too-few' && t1.msg === CONV_MSG['too-few'] && t2.status === 'refused' && same(rf2.active(), a0) && rf2.state(a0.id).status === 'pending' && !rf2.done(), JSON.stringify([t1, t2]));
      ok('« Terminé » trop tôt : erreur enregistrée une fois par code ; ok = false après la réussite', (() => { for (const it of sq.slice(iF + 1)) step(rf2, it); const f = rf2.finish(); return f.status === 'done' && same(rf2.result(), { ok: false, errors: [{ cellId: 'finish', code: 'too-few' }] }); })(), '');
      if (ref.D.length > 1) ok('« Terminé » après quelques chiffres seulement : refusé tant qu’il en manque', (() => { const q = runTo(ex, ref, L - 1); return q.finish().status === 'refused' && q.type(ref.D[ref.D.length - 1]).status === 'ok' && q.finish().status === 'done'; })(), '');
      /* entrées invalides : jamais d'essai consommé */
      const r2 = fresh(ex), junk = ['', 'a', '12', null, undefined, 5, ' ', '٣', '-1', {}, [], '1.5'];
      ok('run : entrées invalides ignorées (chiffre hors case, vide, nombre, objet)', junk.every(x => r2.type(x).status === 'ignored') && [0, 1, -1, 2.5, '1', NaN, null].every(x => r2.typeFrontier(x).status === 'ignored'), '');
      ok('run : state() d’un id étranger (constructor, __proto__, toString) = en attente', ['constructor', '__proto__', 'toString', 'hasOwnProperty'].every(k => r2.state(k).status === 'pending' && r2.state(k).value === ''), '');
      ok('run : entrées ignorées sans effet', r2.result().errors.length === 0 && r2.type(ref.place[0]).status === 'ok', '');
      /* chaque case : un seul chiffre accepté, chaque faux chiffre porte son code, 2ᵉ échec révèle */
      for (let i = 0; i < L; i++) {
        const { kind, e } = sq[i];
        if (kind === 'frontier') {
          const accC = []; for (let f = 0; f < ref.slots; f++) if (runTo(ex, ref, i).typeFrontier(f).status === 'ok') accC.push(f);
          ok('aucune réponse ambiguë : une seule frontière acceptée', same(accC, [ref.after]), p + ' ' + accC + ' après ' + ref.after);
          for (let f = 0; f < ref.slots; f++) {
            if (f === ref.after) continue; const q = runTo(ex, ref, i), want = refFrontCode(ref, f), x = q.typeFrontier(f); markSeen('frontier', want);
            ok('frontière fausse : status wrong, code déduit de la valeur composée, message du code, cellule neutre', x.status === 'wrong' && x.code === want && x.msg === CONV_MSG[want] && neutral(x.cell) && x.cell.id === 'frontier' && x.explain === undefined && q.active().id === 'frontier', JSON.stringify(x) + ' attendu ' + want);
            ok('codes de frontière : seulement comma, unit-confused, reversed-direction', ['comma', 'unit-confused', 'reversed-direction'].includes(want), want);
            const y = q.typeFrontier(f);
            ok('frontière : 2ᵉ échec révèle, explication, la lecture commence', y.status === 'revealed' && y.code === want && typeof y.explain === 'string' && y.explain === g.explain && q.state('frontier').status === 'revealed' && q.state('frontier').value === String(ref.after) && q.active().kind === 'read' && q.active().id === 'r0' && same(q.result().errors, [{ cellId: 'frontier', code: want }]), JSON.stringify(y));
          }
          const q1 = runTo(ex, ref, i); [ref.slots, ref.slots + 3, -1].forEach(f => q1.typeFrontier(f));
          ok('frontière : position hors bornes ignorée, aucun essai consommé', q1.result().errors.length === 0 && q1.typeFrontier(ref.after).status === 'ok', '');
          continue;
        }
        if (kind === 'comma') continue; // la virgule a ses propres tests (section « virgule de lecture »)
        const j = kind === 'place' ? i : rIdx(sq, i), id = kind === 'place' ? g.place[j].id : g.read[j].id;
        const accepted = wrongDigits('x').filter(t => runTo(ex, ref, i).type(t).status === 'ok');
        ok('aucune réponse ambiguë : un seul chiffre accepté par case', accepted.length === 1 && accepted[0] === e, p + ' ' + i + ' ' + accepted);
        for (const t of wrongDigits(e)) {
          const rn = runTo(ex, ref, i), act = rn.active(), want = kind === 'place' ? refPlaceCode(ref, j, t) : refReadCode(ref, j, t), x = rn.type(t);
          markSeen(kind, want);
          ok('faux chiffre : status wrong, code attendu, message du code, cellule neutre', x.status === 'wrong' && x.code === want && x.msg === CONV_MSG[want] && neutral(x.cell) && x.cell.id === act.id && x.explain === undefined, p + ' ' + kind + j + ' t=' + t + ' ' + JSON.stringify(x) + ' attendu ' + want);
          ok('faux chiffre : active() ne change pas, la case n’est pas révélée', rn.active().id === act.id && rn.state(act.id).status === 'wrong' && rn.state(act.id).value === t, '');
          ok('codes cohérents avec le type de case (lecture seulement : unit-confused, reversed-direction)', !(kind === 'place' && (want === 'unit-confused' || want === 'reversed-direction')), want);
          if (t === wrongDigits(e)[0] || (want !== 'generic' && i % 3 === 0)) {
            const y = rn.type(t);
            ok('2ᵉ échec : révélée, même code, explication présente, valeur montrée, case suivante', y.status === 'revealed' && y.code === want && y.msg === CONV_MSG[want] && typeof y.explain === 'string' && y.explain === g.explain && rn.state(act.id).status === 'revealed' && rn.state(act.id).value === e && rn.active().id !== act.id, JSON.stringify(y));
            ok('2ᵉ échec : une seule erreur enregistrée pour la case, run non réussi', same(rn.result().errors, [{ cellId: act.id, code: want }]) && rn.result().ok === false, JSON.stringify(rn.result()));
          }
        }
        /* faux puis bon : la case est validée mais l'erreur est comptée */
        const rw = runTo(ex, ref, i); rw.type(e === '0' ? '1' : '0'); const z = rw.type(e);
        ok('faux puis bon : ok, erreur comptée, run non réussi', z.status === 'ok' && rw.result().errors.length === 1 && rw.result().ok === false && rw.state(id).status === 'ok', JSON.stringify(z));
      }
    }
    ok('P' + p + ' : tous les parcours réussis menés à terme', fullOk === Math.min(M, pool[p].length) && fullOk > 0, fullOk);
  }
  const wantSeen = ['place:units-first', 'place:zero-forgot', 'place:shift-column', 'place:wrong-digit', 'place:generic', 'read:reversed-direction', 'read:wrong-digit', 'read:zero-forgot', 'read:generic', 'frontier:comma', 'frontier:unit-confused', 'frontier:reversed-direction'];
  ok('tous les codes de diagnostic sont atteints sur l’échantillon', wantSeen.every(k => hit[k]), wantSeen.filter(k => !hit[k]).join());

  /* ---- B1 : les zéros inutiles à la fin, après la virgule, ne font pas rater une lecture fidèle du tableau ---- */
  { const mkx = (family, value, from, to) => { for (let l = 0; l <= 3; l++) for (let r = 0; r <= 2; r++) for (let c = 1; c <= 8; c++) { const ex = { p: 1, family, from: { value, unit: from }, to: { unit: to }, digits: value.replace(',', '').length, cols: c, pad: { left: l, right: r } }; try { solveConv(ex); return ex; } catch (e) { /* essai suivant */ } } return null; };
    const cases = [['length', '700', 'mm', 'dm', '7'], ['length', '30', 'cm', 'dm', '3'], ['length', '5000', 'm', 'km', '5'], ['mass', '600', 'g', 'hg', '6'], ['mass', '9000', 'g', 'kg', '9'], ['capacity', '800', 'cL', 'dL', '80'], ['capacity', '2000', 'mL', 'L', '2'], ['length', '45', 'dm', 'dam', '0,45'], ['mass', '7500', 'g', 'kg', '7,5']];
    for (const [fam, v, f, t, res] of cases) {
      const ex = mkx(fam, v, f, t), tag = v + ' ' + f + ' → ' + t; if (!ex) { ok('B1 : énoncé constructible ' + tag, false, ''); continue; }
      const G = solveConv(ex), r = createConvRun(ex); G.place.forEach(c => r.type(c.expected));
      const digits = G.read.map(c => c.expected);
      let fr = null; if (r.active() && r.active().kind === 'frontier') fr = r.typeFrontier(Number(G.frontier.expected));
      digits.forEach((d, i) => { if (i === G.intLen) r.typeComma(); r.type(d); });
      const z1 = r.type('0'), z2 = r.type('0'), act = r.active();
      ok('B1 ' + tag + ' : un 0 inutile à la fin est refusé (code dédié), sans être compté', z1.status === 'refused' && z1.code === 'trailing-zero' && z2.status === 'refused' && z2.code === 'trailing-zero' && !!z1.msg && r.result().errors.length === 0, JSON.stringify([z1, r.result()]));
      ok('B1 ' + tag + ' : la case active reste la même (rien n’est consommé)', !!act && act.kind === 'read' && act.id === 'r' + digits.length, JSON.stringify(act));
      r.finish(); ok('B1 ' + tag + ' : Terminé après le refus : exercice réussi', r.done() && r.result().ok === true && r.answer() === res, JSON.stringify([r.result(), r.answer()]));
      const r2 = createConvRun(ex); G.place.forEach(c => r2.type(c.expected)); r2.typeFrontier(Number(G.frontier.expected)); digits.forEach((d, i) => { if (i === G.intLen) r2.typeComma(); r2.type(d); });
      const nz = r2.type('5'); ok('B1 ' + tag + ' : un chiffre non nul en trop reste compté (too-many)', nz.status === 'refused' && nz.code === 'too-many' && r2.result().errors.length === 1, JSON.stringify(nz));
    }
    ok('B1 : le message du refus explique la règle sans chiffre ni nom de nombre', /virgule/.test(CONV_MSG['trailing-zero'] || '') && /[ée]cri/.test(CONV_MSG['trailing-zero'] || '') && !/\d/.test(CONV_MSG['trailing-zero'] || ''), CONV_MSG['trailing-zero']);
  }

  /* ---- 3.46.2 : la virgule de lecture est posée par l'élève (typeComma), ordre imposé chiffres entiers → virgule → décimales ---- */
  { let nDec = 0, nInt = 0;
    for (let p = 1; p <= LIVE; p++) for (const { ex, r } of pool[p].slice(0, M)) {
      const { ref } = r, hasC = ref.R.includes(','), iL = ref.intLen, D = ref.D, tag = 'P' + p + ' ' + ex.from.value + ' ' + ex.from.unit + ' → ' + ex.to.unit + ' (' + ref.R + ')';
      if (hasC) nDec++; else nInt++;
      const toRead = () => { const q = fresh(ex); ref.place.forEach(e => q.type(e)); q.typeFrontier(ref.after); return q; };
      const upTo = n => { const q = toRead(); for (let i = 0; i < n; i++) q.type(D[i]); return q; };
      const ro = toRead(), p0 = fresh(ex), fr0 = fresh(ex); ref.place.forEach(e => fr0.type(e));
      ok('virgule : ignorée pendant le placement et pendant la frontière, rien d’enregistré', p0.typeComma().status === 'ignored' && fr0.typeComma().status === 'ignored' && p0.result().errors.length === 0 && fr0.result().errors.length === 0, tag);
      /* trop tôt : erreur comptée sur la case en attente, 2 essais */
      { const q = toRead(), a0 = q.active(), x = q.typeComma();
        ok('virgule trop tôt : 1er échec wrong comma-early, message, cellule neutre, la case garde la virgule fausse, rien d’avancé', x.status === 'wrong' && x.code === 'comma-early' && x.msg === CONV_MSG['comma-early'] && x.cell.id === 'r0' && same(q.active(), a0) && q.state('r0').status === 'wrong' && q.state('r0').value === ',' && q.state('comma').status === 'pending', tag + JSON.stringify(x));
        const y = q.typeComma();
        ok('virgule trop tôt : 2e échec révèle le bon chiffre et la lecture continue (une seule erreur enregistrée)', y.status === 'revealed' && y.code === 'comma-early' && q.state('r0').status === 'revealed' && q.state('r0').value === D[0] && q.active().id === 'r1' && same(q.result().errors, [{ cellId: 'r0', code: 'comma-early' }]), tag + JSON.stringify([y, q.result()]));
        const q2 = toRead(); q2.typeComma(); const z = q2.type(D[0]);
        ok('virgule trop tôt puis bon chiffre : la case est validée, l’erreur reste comptée', z.status === 'ok' && q2.state('r0').status === 'ok' && q2.result().ok === false && q2.result().errors.length === 1, tag); }
      /* active() avant toute action de l'élève : même forme pour un entier et un décimal */
      { const q = upTo(iL), a1 = q.active();
        ok('lecture : avant la virgule, la case en attente est toujours { id r<k>, kind read, side left } (aucune trace de la nature du résultat)', same(a1, { id: 'r' + iL, kind: 'read', side: 'left' }), tag + JSON.stringify(a1)); }
      if (hasC) {
        /* la virgule due : bonne place */
        { const q = upTo(iL), x = q.typeComma();
          ok('virgule à sa place : ok, côté droit ensuite, state(comma) ok, aucune erreur', x.status === 'ok' && same(q.active(), { id: 'r' + iL, kind: 'read', side: 'right' }) && q.state('comma').status === 'ok' && q.state('comma').value === ',' && q.result().errors.length === 0, tag + JSON.stringify(x));
          const y = q.typeComma();
          ok('virgule en double : wrong comma-twice sur la case en attente, comptée comme un chiffre faux', y.status === 'wrong' && y.code === 'comma-twice' && y.msg === CONV_MSG['comma-twice'] && q.state('r' + iL).value === ',' && q.state('comma').status === 'ok', tag + JSON.stringify(y));
          const y2 = q.typeComma();
          ok('virgule en double : 2e échec révèle le chiffre, la lecture continue', y2.status === 'revealed' && y2.code === 'comma-twice' && q.state('r' + iL).status === 'revealed' && q.state('r' + iL).value === D[iL] && same(q.result().errors, [{ cellId: 'r' + iL, code: 'comma-twice' }]), tag);
          const q3 = upTo(iL); q3.typeComma(); [...D.slice(iL)].forEach(d => q3.type(d));
          const t1 = q3.typeComma();
          ok('virgule après le dernier décimal : refus non compté (trailing-comma), rien d’enregistré, Terminé réussit', t1.status === 'refused' && t1.code === 'trailing-comma' && t1.msg === CONV_MSG['trailing-comma'] && q3.result().errors.length === 0 && q3.finish().status === 'done' && q3.result().ok === true && q3.answer() === ref.R, tag + JSON.stringify(t1)); }
        /* un chiffre quand la virgule est due : erreur comptée sur la case virgule */
        { const q = upTo(iL), x = q.type(D[iL]);
          ok('chiffre quand la virgule est due : wrong comma-missing sur la case virgule, rien de consommé, côté toujours gauche', x.status === 'wrong' && x.code === 'comma-missing' && x.msg === CONV_MSG['comma-missing'] && x.cell.id === 'comma' && q.state('comma').status === 'wrong' && q.state('r' + iL).status === 'pending' && q.active().side === 'left' && q.active().id === 'r' + iL, tag + JSON.stringify(x));
          const y = q.type(D[iL]);
          ok('chiffre quand la virgule est due : 2e échec pose la virgule pour l’élève, le chiffre reste à taper', y.status === 'revealed' && y.code === 'comma-missing' && q.state('comma').status === 'revealed' && q.active().side === 'right' && q.state('r' + iL).status === 'pending' && same(q.result().errors, [{ cellId: 'comma', code: 'comma-missing' }]) && q.type(D[iL]).status === 'ok', tag + JSON.stringify(y));
          const q2 = upTo(iL); q2.type(D[iL]); const z = q2.typeComma();
          ok('chiffre trop tôt puis bonne virgule : ok, l’erreur reste comptée', z.status === 'ok' && q2.state('comma').status === 'ok' && q2.result().errors.length === 1 && q2.result().ok === false, tag); }
        { const q = upTo(iL), f = q.finish();
          ok('Terminé sans la virgule ni les décimales : refusé (too-few)', f.status === 'refused' && f.code === 'too-few' && !q.done(), tag);
          q.typeComma(); const f2 = q.finish(); ok('Terminé après la virgule mais sans les décimales : refusé', f2.status === 'refused' && f2.code === 'too-few', tag); }
      } else {
        /* résultat entier : jamais de virgule, Terminé directement */
        { const q = upTo(D.length), x = q.typeComma();
          ok('résultat entier : virgule superflue refusée sans être comptée (trailing-comma), côté toujours gauche, Terminé réussit', x.status === 'refused' && x.code === 'trailing-comma' && q.result().errors.length === 0 && q.active().side === 'left' && q.state('comma').status === 'pending' && q.finish().status === 'done' && q.result().ok === true, tag + JSON.stringify(x)); }
        if (D.length > 1) { const q = upTo(D.length - 1), x = q.typeComma();
          ok('résultat entier : virgule avant le dernier chiffre = erreur comptée (comma-early), pas de virgule publiée', x.status === 'wrong' && x.code === 'comma-early' && q.state('comma').status === 'pending' && q.active().side === 'left', tag + JSON.stringify(x)); }
      }
    }
    ok('virgule de lecture : l’échantillon contient des résultats entiers ET décimaux', nDec > 0 && nInt > 0, nDec + ' / ' + nInt);
  }

  return { fails, seen };
}

/* Sonde sur de grands tirages : hasard de la frontière et cohérence de TOUS les diagnostics avec la classification indépendante */
function probe(api, n) {
  const res = { bad: [], worst: 0, codes: {}, info: [] };
  for (let p = 1; p <= 3; p++) {
    const rng = lcg(1000 + p); let sumGuess = 0, rightEnd = 0, labelled = 0; const hAfter = {}, hRight = {};
    for (let i = 0; i < n; i++) {
      const ex = api.genConv(p, rng), ref = refOf(ex), g = api.solveConv(ex), bump = k => { res.codes[k] = (res.codes[k] || 0) + 1; };
      res.worst = Math.max(res.worst, 1 / g.frontier.slots); sumGuess += 1 / g.frontier.slots; if (g.frontier.after === g.frontier.slots - 1) rightEnd++; hAfter[g.frontier.after] = (hAfter[g.frontier.after] || 0) + 1; hRight[g.frontier.slots - 1 - g.frontier.after] = (hRight[g.frontier.slots - 1 - g.frontier.after] || 0) + 1;
      const chk = (kind, cell, want, t) => { const lab = labelOf(cell.alt, t); labelled++; bump(kind + ':' + lab); if (lab !== want && res.bad.length < 5) res.bad.push(kind + ' P' + p + ' ' + JSON.stringify(ex) + ' t=' + t + ' ' + lab + ' ≠ ' + want); };
      g.place.forEach((c, k) => { for (const t of [...'0123456789']) if (t !== c.expected) chk('place', c, refPlaceCode(ref, k, t), t); });
      g.read.forEach((c, k) => { for (const t of [...'0123456789']) if (t !== c.expected) chk('read', c, refReadCode(ref, k, t), t); });
      for (let f = 0; f < g.frontier.slots; f++) if (f !== g.frontier.after) chk('frontier', g.frontier, refFrontCode(ref, f), String(f));
    }
    res.info.push('P' + p + ' : hasard moyen sur la frontière ' + (100 * sumGuess / n).toFixed(1) + ' %, pire cas ' + (100 * res.worst).toFixed(1) + ' %, bonne frontière tout à droite dans ' + (100 * rightEnd / n).toFixed(1) + ' % des questions');
    const share = h => Object.values(h).reduce((a, b) => Math.max(a, b), 0) / n, fmt = h => Object.keys(h).sort((a, b) => a - b).map(k => k + ':' + (100 * h[k] / n).toFixed(0) + '%').join(' ');
    res.info.push('P' + p + ' : index de la bonne frontière ' + fmt(hAfter) + ' | distance au bord droit ' + fmt(hRight));
    res['spread' + p] = { shareAfter: share(hAfter), shareRight: share(hRight), rightEnd: rightEnd / n, nAfter: Object.keys(hAfter).length, nRight: Object.keys(hRight).length };
    res.info.push('P' + p + ' : meilleure position constante de la bonne frontière : depuis la gauche ' + (100 * share(hAfter)).toFixed(1) + ' %, depuis la droite ' + (100 * share(hRight)).toFixed(1) + ' %');
    res['worstP' + p] = res.worst; res.worst = 0;
  }
  return res;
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

  /* ---- sonde : 20 000 questions par palier ---- */
  const t0 = Date.now(), pr = probe(T, 20000);
  pr.info.forEach(l => console.log('INFO ' + l + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)'));
  check('frontière : au hasard, jamais plus d’une chance sur trois (20 000 questions par palier)', pr.worstP1 <= 1 / 3 && pr.worstP2 <= 1 / 3 && pr.worstP3 <= 1 / 3, pr.worstP1 + ' ' + pr.worstP2 + ' ' + pr.worstP3);
  check('frontière : aucune position constante (depuis la gauche ou depuis la droite) ne gagne plus de 40 % du temps (20 000 questions par palier)', [1, 2, 3].every(p => pr['spread' + p].shareAfter <= 0.40 && pr['spread' + p].shareRight <= 0.40), [1, 2, 3].map(p => pr['spread' + p].shareAfter.toFixed(3) + '/' + pr['spread' + p].shareRight.toFixed(3)).join(' '));
  check('diagnostics : 0 étiquette incohérente sur 20 000 questions par palier (place, lecture, frontière)', pr.bad.length === 0, pr.bad.join(' | '));
  for (const p of [1, 2, 3]) { const sp = pr['spread' + p]; check('P' + p + ' : la bonne frontière n’est ni constante, ni presque toujours la plus à droite (index et distance au bord variés)', sp.rightEnd <= 0.5 && sp.shareAfter <= 0.6 && sp.nRight >= 3 && sp.nAfter >= 4, JSON.stringify(sp)); }
  const wantCodes = ['place:zero-forgot', 'place:shift-column', 'place:wrong-digit', 'place:generic', 'read:reversed-direction', 'read:unit-confused', 'read:shift-column', 'read:wrong-digit', 'read:zero-forgot', 'read:generic', 'frontier:comma', 'frontier:unit-confused', 'frontier:reversed-direction'];
  check('diagnostics : chaque code a des cas où il se déclenche légitimement', wantCodes.every(k => pr.codes[k] > 0), wantCodes.filter(k => !pr.codes[k]).join() + ' ' + JSON.stringify(pr.codes));

  /* ---- mutants : chacun doit faire échouer la batterie ---- */
  const mutants = [
  /* [nom, motif exact dans conv.js, remplacement] */
  ['masses : colonne du myriagramme absente', "'t', 'q', 'mag', 'kg'", "'t', 'q', 'kg'"],
  ['masses : le myriagramme devient unité de départ ou d’arrivée', "Object.freeze(['q', 'mag'])", "Object.freeze(['q'])"],
  ['le quintal et le myriagramme deviennent unités de départ ou d’arrivée', "const CONV_SKIP = Object.freeze(['q', 'mag'])", 'const CONV_SKIP = Object.freeze([])'],
  ['place : s’arrête à l’unité d’arrivée (chiffres du nombre oubliés en sens montant)', 'for (let r = rf + 1; r <= bhi; r++) order.push(r);', 'for (let r = rf + 1; r <= rt; r++) order.push(r);'],
  ['place : décimales et zéros de complément oubliés (vers la droite)', 'for (let r = rf + 1; r <= bhi; r++) order.push(r);', ''],
  ['place : zéros de tête non demandés (le placement s’arrête au premier chiffre)', 'const blo = Math.min(left, rt);', 'const blo = left;'],
  ['place : unités demandées en dernier (ordre de gauche à droite)', 'for (let r = rf; r >= blo; r--) order.push(r);\n  for (let r = rf + 1; r <= bhi; r++) order.push(r);', 'for (let r = blo; r <= bhi; r++) order.push(r);'],
  ['place : zéros de complément remplacés par un autre chiffre', ": (o <= F.length ? F[o - 1] : '0')", ": (o <= F.length ? F[o - 1] : '1')"],
  ['décalage : le résultat garde un zéro final après la virgule', ".slice(pt).replace(/0+$/, '')", '.slice(pt)'],
  ['décalage : zéro de tête conservé', ".slice(0, pt).replace(/^0+(?=\\d)/, '')", '.slice(0, pt)'],
  ['décalage : mauvais exposant en sens montant', 'let ds = I + F, pt = I.length + k;', 'let ds = I + F, pt = I.length + (k < 0 ? k + 1 : k);'],
  ['tableau : aucune colonne supplémentaire', 'let eL = Math.min(pad.left, blo), eR = Math.min(pad.right, U.length - 1 - bhi);', 'let eL = 0, eR = 0;'],
  ['tableau : colonnes supplémentaires à droite toujours au maximum', 'eR = Math.min(pad.right, U.length - 1 - bhi)', 'eR = Math.min(CONV_PAD.right, U.length - 1 - bhi)'],
  ['tableau : colonnes supplémentaires à gauche toujours au maximum', 'let eL = Math.min(pad.left, blo)', 'let eL = Math.min(CONV_PAD.left, blo)'],
  ['tableau : largeur non bornée', 'bhi - blo + 1 + eL + eR > CONV_MAXWIN', 'bhi - blo + 1 + eL + eR > 99'],
  ['tableau : extras retirés à gauche d’abord', 'if (eR > 0) eR--; else eL--;', 'if (eL > 0) eL--; else eR--;'],
  ['génération : colonnes à gauche toujours ajoutées', 'left: convInt(rng, 0, CONV_PAD.left)', 'left: CONV_PAD.left'],
  ['génération : tout à droite non écarté (frontière devinable par la position)', 'if (g.hi === g.rt && convInt(rng, 0, 99) < 30) return null;', ''],
  ['place : chiffre du nombre dans la case des unités non reconnu', "i === 0 ? (own.includes(t) ? 'units-first' : 'generic')", "i === 0 ? 'generic'"],
  ['génération : colonnes à droite toujours ajoutées', 'right: convInt(rng, 0, CONV_PAD.right)', 'right: CONV_PAD.right'],
  ['frontière : seulement les frontières intérieures (moins de 3 choix)', 'const slots = cols.length + 1,', 'const slots = cols.length,'],
  ['frontière : une frontière de trop', 'const slots = cols.length + 1,', 'const slots = cols.length + 2,'],
  ['frontière : bonne position décalée', 'after = rt - lo + 1,', 'after = rt - lo,'],
  ['frontière : valeur de départ non reconnue (unit-confused → comma)', "comp === v ? 'unit-confused'", "comp === v ? 'comma'"],
  ['frontière : mauvais sens jamais reconnu', "(convCmp(comp, v) > 0) !== startUp ? 'reversed-direction'", "false ? 'reversed-direction'"],
  ['frontière : comparaison de décimaux inversée', "return x.I.length < y.I.length ? -1 : 1;", "return x.I.length < y.I.length ? 1 : -1;"],
  ['frontière : valeur composée mal décalée', 'convShift(v, lo + f - 1 - rf)', 'convShift(v, lo + f - rf)'],
  ['frontière : toute mauvaise frontière décalée dans alt', '.push(String(f));', '.push(String(f + 1));'],
  ['fuite : active() de lecture porte expected', "{ id: c.id, kind: 'read', side: sideOf(", "{ id: c.id, kind: 'read', expected: c.expected, side: sideOf("],
  ['fuite : active() de placement porte alt', 'col: c.col } : {', 'col: c.col, alt: c.alt } : {'],
  ['fuite : la frontière porte la bonne position', "kind: 'frontier', slots: c.slots }", "kind: 'frontier', slots: c.slots, after: c.expected }"],
  ['fuite : layout porte les chiffres attendus', 'place: grid.place.map(c => ({ id: c.id, col: c.col }))', 'place: grid.place.map(c => ({ id: c.id, col: c.col, expected: c.expected }))'],
  ['fuite : le run expose la grille', 'layout: { family: grid.family', 'grid, layout: { family: grid.family'],
  ['fuite : answer() disponible avant la fin', "answer: () => phase === 'done' ? grid.answer : null", 'answer: () => grid.answer'],
  ['essais : la valeur est révélée au 3ᵉ échec', 'tries[c.id] >= 2', 'tries[c.id] >= 3'],
  ['essais : la valeur est révélée au 1er échec', 'tries[c.id] >= 2', 'tries[c.id] >= 1'],
  ['essais : l’erreur est enregistrée à chaque tentative', 'if (!flagged.has(key)) {', 'if (true) {'],
  ['révélation : la valeur montrée est celle tapée', "mark(c, 'revealed', c.expected)", "mark(c, 'revealed', typed)"],
  ['lecture : fin automatique après le dernier chiffre', "convDiagnose(c, digit), () => { k++; });", "convDiagnose(c, digit), () => { k++; if (k >= n) phase = 'done'; });"],
  ['« Terminé » accepté alors qu’il manque des chiffres', "if (k < n) return refuse('too-few');", ''],
  ['chiffre en trop ignoré au lieu d’être refusé', ": refuse('too-many'); // un 0 tapé", ": { status: 'ignored' }; // un 0 tapé"],
  ['zéro inutile compté comme erreur (too-many)', "digit === '0' ? { status: 'refused', code: 'trailing-zero', msg: CONV_MSG['trailing-zero'] } : refuse", "refuse"],
  ['zéro inutile : refus qui consomme un essai', "{ status: 'refused', code: 'trailing-zero', msg", "{ status: 'refused', code: (flag('finish', 'trailing-zero'), 'trailing-zero'), msg"],
  ['refus de « Terminé » non enregistré', "const refuse = code => { flag('finish', code); return", 'const refuse = code => { return'],
  ['côté de la virgule : bascule un chiffre trop tard', "commaAt >= 0 && i >= commaAt ? 'right'", "commaAt >= 0 && i > commaAt ? 'right'"],
  ['fuite : le côté vient de la longueur du résultat, pas de la virgule posée', "const hasComma = grid.intLen < n, sideOf = i => commaAt >= 0 && i >= commaAt ? 'right' : 'left';", "const hasComma = grid.intLen < n, sideOf = i => i >= grid.intLen ? 'right' : 'left';"],
  ['virgule : une virgule superflue après le dernier chiffre est comptée', "if (k >= n) return { status: 'refused', code: 'trailing-comma', msg: CONV_MSG['trailing-comma'] };", "if (k >= n) return refuse('trailing-comma');"],
  ['virgule : acceptée trop tôt', "if (hasComma && commaAt < 0 && k === grid.intLen) { commaAt = k;", "if (hasComma && commaAt < 0 && k >= grid.intLen - 1) { commaAt = k;"],
  ['virgule : un chiffre à la place de la virgule due n’est plus une erreur', "if (hasComma && commaAt < 0 && k === grid.intLen) { // la virgule", "if (false) { // la virgule"],
  ['virgule : le doublon n’est plus une erreur comptée', "commaAt >= 0 ? 'comma-twice' : 'comma-early'", "commaAt >= 0 ? 'trailing-comma' : 'comma-early'"],
  ['chiffres entiers du résultat décimal mal comptés', "res.includes(',') ? res.indexOf(',') : res.length", 'res.length'],
  ['étape de frontière sautée', "if (idx >= grid.place.length) phase = 'frontier';", "if (idx >= grid.place.length) phase = 'read';"],
  ['frontière : la lecture ne commence jamais', "() => { phase = 'read'; }", "() => { phase = 'frontier'; }"],
  ['phase : un chiffre est accepté pendant le choix de la frontière', "if (phase !== 'read') return { status: 'ignored' };\n      if (k >= n)", "if (phase === 'done') return { status: 'ignored' };\n      if (k >= n)"],
  ['phase : « Terminé » accepté hors lecture', "if (phase !== 'read') return { status: 'ignored' };\n      if (k < n)", "if (phase === 'done') return { status: 'ignored' };\n      if (k < n)"],
  ['saisie : un nombre est accepté comme chiffre', "typeof digit !== 'string' || ", ''],
  ['saisie : frontière hors bornes (= slots) acceptée', 'i >= grid.frontier.slots', 'i > grid.frontier.slots'],
  ['explication donnée dès le premier échec', "return { status: 'wrong', code, msg, cell: view(c) };", "return { status: 'wrong', code, msg, explain: grid.explain, cell: view(c) };"],
  ['explication : sens inversé', "(g.down ? 'droite' : 'gauche')", "(g.down ? 'gauche' : 'droite')"],
  ['explication : mauvais nombre de colonnes', "g.s + ' colonne'", "(g.s + 1) + ' colonne'"],
  ['message de virgule : donne un chiffre', "relis l’unité demandée dans l’énoncé", "relis l’unité 3 demandée dans l’énoncé"],
  ['message générique : donne un chiffre', "'Revérifie ce chiffre en relisant le tableau.'", "'Revérifie ce chiffre : ce n’est pas le 7.'"],
  ['message de zéro : annonce zéro', "celles que le nombre ne remplit pas se complètent", "celles que le nombre ne remplit pas se complètent par zéro"],
  ['place : le zéro tapé ne prime plus sur la colonne voisine', "i === 0 ? (own.includes(t) ? 'units-first' : 'generic') : t === '0' ? 'zero-forgot'", "i === 0 ? (own.includes(t) ? 'units-first' : 'generic') : (t === dAt(o - 1) || t === dAt(o + 1)) ? 'shift-column' : t === '0' ? 'zero-forgot'"],
  ['place : seule la colonne de gauche compte pour shift-column', '(t === dAt(o - 1) || t === dAt(o + 1))', '(t === dAt(o - 1))'],
  ['place : wrong-digit supprimé', 'own.includes(t) ? \'wrong-digit\'', 'false ? \'wrong-digit\''],
  ['lecture : préfixe déjà tapé ignoré (étiquette incohérente)', 'W.slice(0, k) === D.slice(0, k) && ', ''],
  ['lecture : sens inverse confondu avec la bonne lecture', "['reversed-direction', dg(convShift(v, rf - rt))]", "['reversed-direction', dg(convShift(v, rt - rf))]"],
  ['lecture : nombre de départ remplacé par la bonne valeur décalée', "['unit-confused', dg(v)]", "['unit-confused', dg(up)]"],
  ['lecture : décalage d’un rang d’un seul côté', ", ['shift-column', dg(dn)]", ''],
  ['lecture : wrong-digit supprimé', "D.includes(t) ? 'wrong-digit'", "false ? 'wrong-digit'"],
  ['état : un id étranger n’est pas en attente', 'Object.prototype.hasOwnProperty.call(st, id) ? st[id] : null', 'st[id] || null'],
  ['diagnostic : une seule valeur de la liste suffit → toutes', 'alt[k].some(x', 'alt[k].every(x'],
  ['diagnostic : la bonne valeur figure dans alt', 'if (t === expected) continue;', ''],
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
  const base60 = suite(vmReal, 40).fails; // les propriétés statistiques peuvent échouer à 60 tirages sur le vrai moteur : un mutant doit en faire échouer d'autres
  for (const [name, from, to] of mutants) {
    const n = src.split(from).length - 1;
    if (n !== 1) { check('mutant « ' + name + ' » : motif trouvé exactement une fois', false, n + ' occurrences'); continue; }
    let killed = false, how = '';
    try { const r = suite(load(src.replace(from, to)), 40); how = [...r.fails.keys()].find(k => !base60.has(k)); killed = !!how; } catch (e) { killed = true; how = 'exception : ' + e.message; }
    check('mutant tué : ' + name, killed, 'SURVIVANT');
  }
  done();
})();
