/* Atelier de conversions, lot 2 : aires (palier 4) et volumes (palier 5), moteur pur.
   Oracle indépendant de conv.js : la table des exposants est écrite ICI à la main (aucun rang ni indice du moteur), les résultats sont recalculés en BigInt,
   les colonnes (unité, sous-colonne, noms portés) sont comparées à un tableau écrit à la main. La batterie `suite(api, N)` ne dépend que de l'API publique :
   elle tourne sur le vrai moteur (via le harnais) puis sur des copies mutées de conv.js (contexte vm) qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const CANON = /^(0|[1-9]\d*)(,\d*[1-9])?$/;

/* ---------- table des exposants, écrite à la main (puissance de 10 de la colonne de l'unité) ---------- */
const EXP = {
  area: { 'km²': 6, 'hm²': 4, 'dam²': 2, 'm²': 0, 'dm²': -2, 'cm²': -4, 'mm²': -6, 'ha': 4, 'a': 2 },
  volume: { 'm³': 0, 'dm³': -3, 'cm³': -6, 'hL': -1, 'daL': -2, 'L': -3, 'dL': -4, 'cL': -5, 'mL': -6 }
};
const SUBOFF = { area: { d: 1, u: 0 }, volume: { c: 2, d: 1, u: 0 } }; // la colonne des dizaines vaut ×10 la colonne des unités du même nom ; les centaines ×100
const GROUPEXP = { area: { 'km²': 6, 'hm²': 4, 'dam²': 2, 'm²': 0, 'dm²': -2, 'cm²': -4, 'mm²': -6 }, volume: { 'm³': 0, 'dm³': -3, 'cm³': -6 } };
const FAMOF = { 4: 'area', 5: 'volume' };
const CUBIC = ['m³', 'dm³', 'cm³'];
/* colonnes du tableau, écrites à la main : « unité.sous-colonne » puis, après « | », les noms portés par la colonne (ha, a, capacités) */
const COLS = {
  area: ['km².d', 'km².u', 'hm².d', 'hm².u|ha', 'dam².d', 'dam².u|a', 'm².d', 'm².u', 'dm².d', 'dm².u', 'cm².d', 'cm².u', 'mm².d', 'mm².u'],
  volume: ['m³.c', 'm³.d', 'm³.u', 'dm³.c|hL', 'dm³.d|daL', 'dm³.u|L', 'cm³.c|dL', 'cm³.d|cL', 'cm³.u|mL']
};
const colStr = c => c.unit + '.' + c.sub + (c.aliases && c.aliases.length ? '|' + c.aliases.join(',') : '');
const colExp = (fam, c) => GROUPEXP[fam][c.unit] + SUBOFF[fam][c.sub];

/* ---------- référence : décimaux exacts en BigInt ---------- */
const canon = (n, dec) => { let s = n.toString(); if (dec <= 0) return s; s = s.padStart(dec + 1, '0'); const i = s.slice(0, -dec), f = s.slice(-dec).replace(/0+$/, ''); return f ? i + ',' + f : i; };
const refShift = (v, k) => { const [i, f = ''] = v.split(','), n = BigInt(i + f), e = k - f.length; return e >= 0 ? canon(n * 10n ** BigInt(e), 0) : canon(n, -e); }; // v × 10^k
const refCmp = (a, b) => { const [ai, af = ''] = a.split(','), [bi, bf = ''] = b.split(','), n = Math.max(af.length, bf.length), x = BigInt(ai + af.padEnd(n, '0')), y = BigInt(bi + bf.padEnd(n, '0')); return x < y ? -1 : x > y ? 1 : 0; };
const digitsOf = s => s.replace(',', '');
const labelOf = (alt, t) => { for (const k of Object.keys(alt)) if (alt[k].includes(t)) return k; return 'generic'; };

/* tout ce que le test sait d'une question, d'après les EXPOSANTS seulement */
function refOf(ex) {
  const fam = ex.family, e = EXP[fam], ef = e[ex.from.unit], et = e[ex.to.unit], v = ex.from.value, [I, F = ''] = v.split(',');
  const R = refShift(v, ef - et), D = digitsOf(R);
  const top = Math.max(ef + I.length - 1, et), bot = Math.min(ef - F.length, et);
  const digitAt = x => x >= ef ? (x - ef < I.length ? I[I.length - 1 - (x - ef)] : '0') : (ef - x <= F.length ? F[ef - x - 1] : '0'); // chiffre d'exposant x
  const order = [ef]; for (let x = ef + 1; x <= top; x++) order.push(x); for (let x = ef - 1; x >= bot; x--) order.push(x); // unités, vers la gauche, vers la droite
  const place = order.map(x => ({ x, d: digitAt(x) }));
  return { ex, fam, ef, et, v, I, F, R, D, top, bot, place, order, Ud: digitsOf(v), dAt: digitAt, s: Math.abs(ef - et), down: et < ef,
    RV: digitsOf(refShift(v, et - ef)), S1: digitsOf(refShift(R, 1)), S2: digitsOf(refShift(R, -1)), gsz: fam === 'area' ? 2 : 3 };
}
function refPlaceCode(ref, i, t) {
  const x = ref.place[i].x, d = ref.place[i].d;
  if (i === 0) return ref.Ud.includes(t) ? 'units-first' : 'generic';
  if (t === '0') return 'zero-forgot';
  if (t === ref.dAt(x + 1) || t === ref.dAt(x - 1)) return 'shift-column';
  if (ref.Ud.includes(t)) return 'wrong-digit';
  if (d === '0') return 'zero-forgot';
  return 'generic';
}
function refReadCode(ref, k, t) {
  const P = ref.D.slice(0, k);
  for (const [code, W] of [['reversed-direction', ref.RV], ['unit-confused', ref.Ud], ['shift-column', ref.S1], ['shift-column', ref.S2]]) if (W.slice(0, k) === P && W[k] === t && W[k] !== ref.D[k]) return code;
  if (ref.D.includes(t)) return 'wrong-digit';
  return t === '0' || ref.D[k] === '0' ? 'zero-forgot' : 'generic';
}
/* « 1 L = 1 m³ » : arrivée en litres, départ en m³ ou en cm³ ; la mauvaise frontière est alors celle qui suit la colonne des unités du m³ (exposant 0) */
const refVolCap = ref => ref.fam === 'volume' && ref.ex.to.unit === 'L' && (ref.ex.from.unit === 'm³' || ref.ex.from.unit === 'cm³');
/* code d'une mauvaise frontière f ; topExp = exposant de la première colonne affichée */
function refFrontCode(ref, topExp, f) {
  const expLeft = topExp + 1 - f; // exposant de la colonne juste à gauche de la frontière f
  const comp = refShift(ref.v, ref.ef - expLeft);
  if (refVolCap(ref) && expLeft === 0) return 'volume-capacity';
  if (comp === ref.v) return 'unit-confused';
  if (ref.s % ref.gsz === 0 && expLeft === (ref.down ? ref.ef - ref.s / ref.gsz : ref.ef + ref.s / ref.gsz)) return 'one-rank-per-unit';
  if (comp === refShift(ref.R, 1) || comp === refShift(ref.R, -1)) return 'comma';
  return (refCmp(comp, ref.v) > 0) !== (refCmp(ref.R, ref.v) > 0) ? 'reversed-direction' : 'comma';
}

/* empreinte des paliers 1 à 3 : mêmes tirages, mêmes grilles, mêmes parcours que la base 33480b6 (empreinte calculée AVANT les modifications) */
const BASE_FP = 'eac6394cecb9ad9ea54352a4279639dcb3697a61';
function fingerprint(api) {
  const h = crypto.createHash('sha1');
  for (let p = 1; p <= 3; p++) for (let seed = 1; seed <= 40; seed++) {
    const r = lcg(seed * 7919 + p);
    for (let i = 0; i < 150; i++) {
      const ex = api.genConv(p, r), g = api.solveConv(ex), run = api.createConvRun(ex), out = [];
      g.place.forEach(c => out.push(run.type(c.expected))); out.push(run.typeFrontier(Number(g.frontier.expected))); g.read.forEach((c, i) => { if (i === g.intLen) run.typeComma(); out.push(run.type(c.expected)); }); out.push(run.finish()); // 3.46.2 : la virgule posée à la main n'entre pas dans l'empreinte (mêmes résultats qu'avant)
      const r2 = api.createConvRun(ex), w = [r2.type(g.place[0].expected === '0' ? '1' : '0')];
      h.update(JSON.stringify([ex, g, run.layout, out, run.result(), w]));
    }
    h.update(String(r()));
  }
  return h.digest('hex');
}

function suite(api, N, opts = {}) {
  const fails = new Map(), seen = [];
  const ok = (n, c, d = '') => { if (!seen.includes(n)) seen.push(n); if (!c && !fails.has(n)) fails.set(n, String(d).slice(0, 700)); };
  const { genConv, solveConv, createConvRun, CONV_MSG, convFallback, CONV_COLS, CONV_LIVEP } = api;
  const CODES = ['units-first', 'shift-column', 'zero-forgot', 'wrong-digit', 'unit-confused', 'comma', 'reversed-direction', 'too-few', 'too-many', 'generic', 'trailing-zero', 'one-rank-per-unit', 'volume-capacity', 'comma-early', 'comma-twice', 'comma-missing', 'trailing-comma'];
  const NUMW = /\b(z[eé]ro|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|cent|mille|premi[eè]re?|seconde?)\b/i;

  /* ---------- constantes, colonnes, messages ---------- */
  ok('CONV_LIVEP = 5', CONV_LIVEP === 5, CONV_LIVEP);
  ok('CONV_COLS : aires et volumes, colonnes écrites à la main (unité, sous-colonne, noms portés)', !!CONV_COLS && ['area', 'volume'].every(f => Array.isArray(CONV_COLS[f]) && same(CONV_COLS[f].map(colStr), COLS[f])), JSON.stringify(CONV_COLS && CONV_COLS.area && CONV_COLS.area.map(colStr)));
  ok('CONV_COLS : une colonne vaut 10 fois la suivante (exposants −1 en −1)', !!CONV_COLS && ['area', 'volume'].every(f => CONV_COLS[f].every((c, i, a) => i === 0 || colExp(f, c) === colExp(f, a[i - 1]) - 1)), '');
  ok('CONV_COLS : chaque nom de la table des exposants est porté par exactement une colonne, d’exposant correspondant', !!CONV_COLS && ['area', 'volume'].every(f => Object.entries(EXP[f]).every(([u, x]) => { const col = CONV_COLS[f].filter(c => (c.sub === 'u' && c.unit === u) || (c.aliases || []).includes(u)); return col.length === 1 && colExp(f, col[0]) === x; })), '');
  ok('CONV_MSG : codes nommés (dont one-rank-per-unit et volume-capacity), textes non vides', CODES.every(c => typeof CONV_MSG[c] === 'string' && CONV_MSG[c].length > 15), Object.keys(CONV_MSG).join());
  ok('CONV_MSG : aucun chiffre, aucun nombre en lettres, aucune unité, textes distincts', Object.values(CONV_MSG).every(m => !/\d/.test(m) && !NUMW.test(m) && !/\b(km|hm|dam|dm|cm|mm|kg|hg|dag|dg|cg|mg|daL|hL|dL|cL|mL|ha)\b/.test(m) && !/[²³]/.test(m)) && new Set(Object.values(CONV_MSG)).size === Object.keys(CONV_MSG).length, JSON.stringify([CONV_MSG['one-rank-per-unit'], CONV_MSG['volume-capacity']]));
  ok('CONV_MSG : les messages des deux nouveaux codes ne parlent pas de virgule (ils ne donnent aucune position)', !/virgule/.test(CONV_MSG['one-rank-per-unit'] || 'virgule') && !/virgule/.test(CONV_MSG['volume-capacity'] || 'virgule'), '');

  /* ---------- erreurs de domaine ---------- */
  const base = { p: 4, family: 'area', from: { value: '45', unit: 'm²' }, to: { unit: 'dm²' }, digits: 2, cols: 6, pad: { left: 1, right: 1 } };
  const withEx = f => { const e = JSON.parse(JSON.stringify(base)); f(e); return e; };
  ok('solveConv : aire saine acceptée, 45 m² = 4500 dm²', !rangeErr(() => solveConv(base)) && solveConv(base).answer === '4500', '');
  ok('solveConv : volume sain accepté, 2,5 L = 2500 cm³', (() => { const e = withEx(x => { x.p = 5; x.family = 'volume'; x.from = { value: '2,5', unit: 'L' }; x.to = { unit: 'cm³' }; x.digits = 2; x.cols = 5; }); return !rangeErr(() => solveConv(e)) && solveConv(e).answer === '2500'; })(), '');
  const vol = (value, from, to) => withEx(e => { e.p = 5; e.family = 'volume'; e.from = { value, unit: from }; e.to = { unit: to }; });
  const bad = {
    'unité de longueur dans les aires': withEx(e => { e.to.unit = 'dm'; }), 'unité de volume dans les aires': withEx(e => { e.to.unit = 'dm³'; }), 'mètre carré dans les volumes': withEx(e => { e.family = 'volume'; }),
    'hm² et ha dans la même colonne': withEx(e => { e.from.unit = 'hm²'; e.to.unit = 'ha'; e.from.value = '3'; }), 'ha et hm² dans la même colonne': withEx(e => { e.from.unit = 'ha'; e.to.unit = 'hm²'; e.from.value = '3'; }),
    'dam² et a dans la même colonne': withEx(e => { e.from.unit = 'dam²'; e.to.unit = 'a'; e.from.value = '3'; }), 'a et dam² dans la même colonne': withEx(e => { e.from.unit = 'a'; e.to.unit = 'dam²'; e.from.value = '3'; }),
    'dm³ et L dans la même colonne': vol('3', 'dm³', 'L'), 'L et dm³ dans la même colonne': vol('3', 'L', 'dm³'), 'cm³ et mL dans la même colonne': vol('3', 'cm³', 'mL'), 'mL et cm³ dans la même colonne': vol('3', 'mL', 'cm³'),
    'unités identiques': withEx(e => { e.to.unit = 'm²'; }), 'unité inconnue': withEx(e => { e.to.unit = 'x'; }), 'sous-colonne prise pour une unité': withEx(e => { e.to.unit = 'd'; }),
    'objet unité': withEx(e => { e.to.unit = { toString: () => 'dm²' }; }),
    'chiffres à gauche du tableau (km², 3 chiffres)': withEx(e => { e.from = { value: '123', unit: 'km²' }; e.to = { unit: 'hm²' }; }),
    'décimales à droite du tableau (mm²)': withEx(e => { e.from = { value: '2,5', unit: 'mm²' }; e.to = { unit: 'cm²' }; }),
    'pad gauche 4': withEx(e => { e.pad.left = 4; }), 'pad droite 3': withEx(e => { e.pad.right = 3; })
  };
  for (const [k, e] of Object.entries(bad)) ok('solveConv : RangeError — ' + k, rangeErr(() => solveConv(e)), k);
  ok('genConv : RangeError hors 1..5 ou non entier', [0, 6, -1, 1.5, '4', 'x', NaN, null, undefined, Infinity, {}].every(p => rangeErr(() => genConv(p, () => 0.5))), '');
  ok('convFallback : RangeError hors 1..5 ou non entier', [0, 6, 1.5, '4', 'x', NaN, null, undefined].every(p => rangeErr(() => convFallback(p))), '');

  /* ---------- une question : propriétés indépendantes ---------- */
  const stat = { 4: {}, 5: {} }, bump = (p, k) => { stat[p][k] = (stat[p][k] || 0) + 1; };
  function verifyEx(ex, p, tag) {
    const w = tag + ' P' + p + ' ' + JSON.stringify(ex), fam = FAMOF[p];
    const shape = !!ex && typeof ex === 'object' && ex.p === p && ex.family === fam && !!ex.from && !!ex.to && typeof ex.from.value === 'string' && typeof ex.from.unit === 'string' && typeof ex.to.unit === 'string' && Number.isInteger(ex.digits) && Number.isInteger(ex.cols) && !!ex.pad && Number.isInteger(ex.pad.left) && ex.pad.left >= 0 && ex.pad.left <= 3 && Number.isInteger(ex.pad.right) && ex.pad.right >= 0 && ex.pad.right <= 2;
    ok('forme { p, family, from:{value,unit}, to:{unit}, digits, cols, pad } ; P4 = area, P5 = volume', shape, w); if (!shape) return null;
    ok('aucune clé superflue (ni réponse, ni résultat dans la question)', Object.keys(ex).sort().join() === 'cols,digits,family,from,p,pad,to' && Object.keys(ex.from).sort().join() === 'unit,value' && Object.keys(ex.to).join() === 'unit', w);
    const e = EXP[fam], a = ex.from.unit, b = ex.to.unit;
    ok('unités de la famille, d’exposants distincts (jamais deux unités de la même colonne : ni hm²/ha, dam²/a, dm³/L, cm³/mL)', Object.prototype.hasOwnProperty.call(e, a) && Object.prototype.hasOwnProperty.call(e, b) && e[a] !== e[b], w);
    ok('valeur de départ canonique', CANON.test(ex.from.value) && /[1-9]/.test(ex.from.value), w);
    if (!(a in e) || !(b in e) || e[a] === e[b] || !CANON.test(ex.from.value)) return null;
    if (p === 5) ok('P5 : au moins une des deux unités est un volume (m³, dm³, cm³)', CUBIC.includes(a) || CUBIC.includes(b), w);
    const ref = refOf(ex), { I, F, R, D } = ref, dec = F.length > 0, resDec = R.includes(',');
    ok('résultat canonique de 5 chiffres au plus', CANON.test(R) && D.length <= 5, w + ' ' + R);
    ok('entier descendant (3 chiffres au plus), entier montant à résultat décimal (4 au plus), ou décimal (2 chiffres entiers, 3 décimales au plus)', (!dec && ref.down && I.length <= 3) || (!dec && !ref.down && resDec && I.length <= 4) || (dec && F.length <= 3 && I.length <= 2), w);
    ok('écart de colonnes : de 1 à 6', ref.s >= 1 && ref.s <= 6, w);
    let g; try { g = solveConv(ex); } catch (err) { ok('solveConv ne lève pas sur une question générée', false, w + ' ' + err.message); return null; }
    const cx = g.cols.map(c => colExp(fam, c));
    ok('Grid.answer = résultat exact (BigInt, table des exposants)', g.answer === R, w + ' ' + g.answer + ' ≠ ' + R);
    ok('Grid.cols : colonnes contiguës (exposants −1 en −1), 3 à 8 colonnes, toutes du tableau écrit à la main', g.cols.length >= 3 && g.cols.length <= 8 && cx.every((x, i) => i === 0 || x === cx[i - 1] - 1) && g.cols.every(c => COLS[fam].includes(colStr(c))) && g.cols.length === ex.cols, w + ' ' + cx);
    ok('Grid.cols : le placement et l’arrivée tiennent dans la fenêtre ; au plus 3 colonnes vides à gauche et 2 à droite', cx[0] >= ref.top && cx[cx.length - 1] <= ref.bot && cx[0] - ref.top <= 3 && ref.bot - cx[cx.length - 1] <= 2, w + ' ' + cx + ' ' + ref.top + ' ' + ref.bot);
    ok('Grid : colonnes de départ et d’arrivée repérées par leur exposant (jamais par un rang)', cx[g.fromCol] === ref.ef && cx[g.toCol] === ref.et, w);
    ok('place : cases dans l’ordre unités, gauche, droite ; colonne et chiffre = exposant et chiffre attendus ; ids p0…', g.place.length === ref.place.length && g.place.every((c, i) => c.expected === ref.place[i].d && cx[c.col] === ref.place[i].x && c.id === 'p' + i && c.kind === 'place'), w + ' ' + g.place.map(c => c.expected).join('') + ' vs ' + ref.place.map(c => c.d).join(''));
    ok('place : première case = colonne de l’unité de départ', g.place[0].col === g.fromCol, w);
    ok('read : chiffres du résultat canonique de gauche à droite', g.read.map(c => c.expected).join('') === D, w);
    const fr = g.frontier;
    ok('frontière : toutes les frontières (colonnes + 1 ≥ 4), la bonne juste à droite de la colonne d’arrivée', fr.slots === g.cols.length + 1 && fr.slots >= 4 && fr.after === g.toCol + 1 && cx[fr.after - 1] === ref.et, w);
    ok('intLen = chiffres à gauche de la virgule du résultat', g.intLen === (R.includes(',') ? R.indexOf(',') : R.length), w);
    const altOk = (cells, ref2) => cells.every((c, i) => {
      const seenD = new Set();
      return c.alt && typeof c.alt === 'object' && Object.keys(c.alt).every(code => CODES.includes(code) && code !== 'generic' && Array.isArray(c.alt[code]) && c.alt[code].every(t => { const dup = seenD.has(t); seenD.add(t); return !dup && /^\d$/.test(t) && t !== c.expected && ref2(i, t) === code; }))
        && [...'0123456789'].every(t => t === c.expected || seenD.has(t) || ref2(i, t) === 'generic');
    });
    ok('place.alt : codes conformes à la classification indépendante', altOk(g.place, (i, t) => refPlaceCode(ref, i, t)), w);
    ok('read.alt : codes conformes aux lectures fautives complètes', altOk(g.read, (i, t) => refReadCode(ref, i, t)), w);
    const frontOk = Array.from({ length: fr.slots }, (_, f) => f).every(f => f === fr.after || labelOf(fr.alt, String(f)) === refFrontCode(ref, cx[0], f));
    ok('frontier.alt : toute mauvaise frontière porte le code déduit des exposants (dont one-rank-per-unit et volume-capacity)', frontOk && !fr.alt.generic && !Object.values(fr.alt).flat().includes(String(fr.after)), w + JSON.stringify(fr.alt));
    ok('Grid.explain : texte non vide, bon sens, bon nombre de colonnes, commence par les deux unités de la question, rappelle le nombre de colonnes par unité', typeof g.explain === 'string' && g.explain.length > 20 && g.explain.includes(ref.down ? 'droite' : 'gauche') && !g.explain.includes(ref.down ? 'gauche' : 'droite') && g.explain.includes(' ' + ref.s + ' colonne') && g.explain.startsWith('De ' + a + ' à ' + b) && g.explain.includes('occupe ' + ref.gsz + ' colonnes'), w + ' ' + g.explain);
    if (/graine/.test(tag)) {
      bump(p, ref.down ? 'down' : 'up'); bump(p, (dec ? 'dec' : 'whole') + (ref.down ? 'Down' : 'Up')); bump(p, resDec ? 'resDec' : 'resInt'); bump(p, dec ? 'startDec' : 'startInt'); bump(p, 's' + ref.s); bump(p, 'pair:' + a + '>' + b); bump(p, 'cols' + g.cols.length);
      bump(p, 'padL' + ex.pad.left); bump(p, 'padR' + ex.pad.right); bump(p, 'int' + I.length); bump(p, 'frac' + F.length);
      for (const code of Object.keys(fr.alt)) bump(p, 'front:' + code);
    }
    return { g, ref, cx };
  }

  /* ---------- tirages ---------- */
  const sources = { 'graine A': lcg(12345), 'graine B': lcg(987654321), 'rng = 0': () => 0, 'rng = 0,999999': () => 0.999999, 'rng = 0,5': () => 0.5, 'rng = 0,25': () => 0.25, 'rng = 1': () => 1, 'rng = NaN': () => NaN, 'rng = 7': () => 7, 'rng = −1': () => -1, 'rng alterné': (i => () => (i++ % 2 ? 0.9999 : 0.0001))(0), 'rng non numérique': () => 'x', 'rng indéfini': () => undefined };
  const pool = { 4: [], 5: [] };
  for (const p of [4, 5]) {
    for (const [name, rng] of Object.entries(sources)) {
      const n = /graine/.test(name) ? N : 20; let calls = 0; const counted = () => { calls++; return rng(); };
      for (let i = 0; i < n; i++) {
        const before = calls, ex = genConv(p, counted), r = verifyEx(ex, p, name);
        ok('génération bornée : au plus 50 essais, peu d’appels de rng', calls - before <= 3000, name + ' ' + (calls - before));
        if (r && /graine/.test(name)) pool[p].push({ ex, r });
      }
    }
    verifyEx(convFallback(p), p, 'repli');
    const fb = JSON.stringify(convFallback(p)); let nfb = 0; const rr = lcg(4242 + p);
    for (let i = 0; i < 500; i++) if (JSON.stringify(genConv(p, rr)) === fb) nfb++;
    ok('P' + p + ' : le repli n’est (presque) jamais tiré', nfb <= 10, nfb);
    ok('P' + p + ' : replis déterministes et indépendants', same(convFallback(p), convFallback(p)) && convFallback(p) !== convFallback(p) && convFallback(p).from !== convFallback(p).from, '');
    const a = [], b = []; const ra = lcg(777), rb = lcg(777); for (let i = 0; i < 30; i++) { a.push(genConv(p, ra)); b.push(genConv(p, rb)); }
    ok('P' + p + ' : reproductible à rng égal', same(a, b), '');
  }
  ok('replis écrits à la main : P4 = 45 m² → dm², P5 = 2,5 L → cm³', same(convFallback(4).from, { value: '45', unit: 'm²' }) && convFallback(4).to.unit === 'dm²' && same(convFallback(5).from, { value: '2,5', unit: 'L' }) && convFallback(5).to.unit === 'cm³', JSON.stringify([convFallback(4), convFallback(5)]));

  /* ---------- répartition ---------- */
  const S = stat, has = (p, k) => (S[p][k] || 0) > 0, pairs = p => Object.keys(S[p]).filter(k => k.startsWith('pair:')).map(k => k.slice(5).split('>'));
  ok('P4 : sens descendant et montant, entiers et décimaux, résultats entiers et décimaux', has(4, 'down') && has(4, 'up') && has(4, 'startInt') && has(4, 'startDec') && has(4, 'resInt') && has(4, 'resDec'), JSON.stringify(S[4]));
  ok('P5 : sens descendant et montant, entiers et décimaux, résultats entiers et décimaux', has(5, 'down') && has(5, 'up') && has(5, 'startInt') && has(5, 'startDec') && has(5, 'resInt') && has(5, 'resDec'), JSON.stringify(S[5]));
  ok('P4 et P5 : les quatre types de valeur tirés (entier descendant, décimal descendant, entier montant, décimal montant)', [4, 5].every(p => has(p, 'wholeDown') && has(p, 'decDown') && has(p, 'wholeUp') && has(p, 'decUp')), JSON.stringify([S[4], S[5]]));
  ok('P4 : ha et a tirés, au départ et à l’arrivée', ['ha', 'a'].every(u => pairs(4).some(q => q[0] === u) && pairs(4).some(q => q[1] === u)), JSON.stringify(pairs(4)));
  ok('P4 : km², hm², dam², m², dm², cm², mm² tous tirés', ['km²', 'hm²', 'dam²', 'm²', 'dm²', 'cm²', 'mm²'].every(u => pairs(4).some(q => q.includes(u))), JSON.stringify(pairs(4)));
  ok('P4 : écarts de 2 et de 4 colonnes tirés', has(4, 's2') && has(4, 's4'), JSON.stringify(S[4]));
  ok('P4 : écarts de 2, 4 et 6 colonnes tirés (m² ↔ mm², km² ↔ m², hm² ↔ dm², dam² ↔ cm² ou a ↔ cm² : les deux sens)', has(4, 's2') && has(4, 's4') && has(4, 's6') && [['m²', 'mm²'], ['mm²', 'm²'], ['km²', 'm²'], ['m²', 'km²']].every(([a, b]) => has(4, 'pair:' + a + '>' + b)), JSON.stringify(S[4]));
  ok('P5 : m³ ↔ cm³ (les deux sens), m³ → mL, cm³ → m³ et écarts de 5 et de 6 colonnes tirés ; ex. 0,025 m³ = 25 000 cm³, 4 500 mm² = 0,0045 m²', [['m³', 'cm³'], ['cm³', 'm³'], ['m³', 'mL'], ['mL', 'm³']].every(([a, b]) => has(5, 'pair:' + a + '>' + b)) && has(5, 's5') && has(5, 's6'), JSON.stringify(S[5]));
  ok('grands écarts : parts mesurées (aucune paire ne domine : au moins 8 % d’écarts de 6 colonnes en P4 et 5 % en P5, au plus 40 %)', [4, 5].every(p => { const t = Object.keys(S[p]).filter(k => /^s\d$/.test(k)).reduce((a, k) => a + S[p][k], 0), f = (S[p].s6 || 0) / t; return f >= (p === 4 ? .08 : .05) && f <= .4; }), JSON.stringify([S[4], S[5]]));
  { const hand = (p, fam, v, f, t) => { const ex = { p, family: fam, from: { value: v, unit: f }, to: { unit: t }, digits: v.replace(',', '').length, cols: 0, pad: { left: 0, right: 0 } }; try { ex.cols = api.solveConv(ex).cols.length; return ex; } catch (e) { return null; } };
    const CASES = [[4, 'area', '0,003', 'km²', 'm²', '3000'], [4, 'area', '4500', 'mm²', 'm²', '0,0045'], [4, 'area', '2500', 'm²', 'km²', '0,0025'], [4, 'area', '0,05', 'hm²', 'dm²', '50000'], [5, 'volume', '0,025', 'm³', 'cm³', '25000'], [5, 'volume', '4500', 'cm³', 'm³', '0,0045'], [5, 'volume', '0,004', 'm³', 'mL', '4000'], [5, 'volume', '3000', 'cL', 'm³', '0,03']]; // réponses calculées à la main
    ok('questions fixées à la main, grands écarts : acceptées par le moteur et résultat juste (0,025 m³ = 25 000 cm³, 4 500 mm² = 0,0045 m² …)', CASES.every(([p, fam, v, f, t, r]) => { const ex = hand(p, fam, v, f, t); return ex && api.convOk(ex) && api.solveConv(ex).answer === r; }), JSON.stringify(CASES.map(([p, fam, v, f, t, r]) => { const ex = hand(p, fam, v, f, t); return ex && api.convOk(ex) && api.solveConv(ex).answer === r; })));
    ok('grands écarts : un résultat de plus de 5 chiffres reste refusé (7 m³ → cm³, 3 m² → mm²)', [[5, 'volume', '7', 'm³', 'cm³'], [4, 'area', '3', 'm²', 'mm²']].every(([p, fam, v, f, t]) => { const ex = hand(p, fam, v, f, t); return ex && !api.convOk(ex); }), ''); }
  ok('P5 : L → cm³, cm³ → L, mL → dm³, m³ → L, dm³ → mL tirés (le lien litre / décimètre cube passe par les colonnes)', [['L', 'cm³'], ['cm³', 'L'], ['mL', 'dm³'], ['m³', 'L'], ['dm³', 'mL']].every(([a, b]) => has(5, 'pair:' + a + '>' + b)), JSON.stringify(pairs(5)));
  ok('P5 : hL, daL, dL, cL tirés aussi', ['hL', 'daL', 'dL', 'cL'].every(u => pairs(5).some(q => q.includes(u))), '');
  ok('P5 : jamais deux capacités seules (une unité de volume au moins)', pairs(5).every(q => q.some(u => CUBIC.includes(u))), '');
  ok('colonnes vides ajoutées à gauche (0 à 3) et à droite (0 à 2) tirées à tous les paliers', [4, 5].every(p => has(p, 'padL0') && has(p, 'padL1') && has(p, 'padL2') && has(p, 'padR0') && has(p, 'padR1') && has(p, 'padR2')), '');
  ok('largeurs de tableau : au moins 4 largeurs différentes par palier, jamais plus de 8', [4, 5].every(p => Object.keys(S[p]).filter(k => /^cols\d+$/.test(k)).length >= 4 && Object.keys(S[p]).filter(k => /^cols\d+$/.test(k)).every(k => Number(k.slice(4)) <= 8)), '');
  ok('codes de frontière : one-rank-per-unit en P4 et P5, volume-capacity en P5 seulement', has(4, 'front:one-rank-per-unit') && has(5, 'front:one-rank-per-unit') && has(5, 'front:volume-capacity') && !has(4, 'front:volume-capacity'), JSON.stringify([S[4], S[5]]));

  /* ---------- run : parcours complet, essais, neutralité ---------- */
  const NEUTRAL = new Set(['id', 'kind', 'col', 'slots', 'side']);
  const neutral = v => v && typeof v === 'object' && Object.keys(v).every(k => NEUTRAL.has(k)) && typeof v.id === 'string' && ['place', 'frontier', 'read'].includes(v.kind) && !/expected|alt|answer/.test(JSON.stringify(v));
  const M = Math.min(N, opts.runs || 150), hit = {};
  for (const p of [4, 5]) {
    let fullOk = 0;
    for (const { ex, r } of pool[p].slice(0, M)) {
      const { g, ref, cx } = r, nP = ref.place.length, run = createConvRun(ex);
      const layoutOk = same(Object.keys(run.layout).sort(), ['cols', 'family', 'fromCol', 'place', 'toCol']) && run.layout.cols.length === g.cols.length && run.layout.cols.every((c, i) => colStr(c) === colStr(g.cols[i])) && run.layout.fromCol === g.fromCol && run.layout.toCol === g.toCol && run.layout.family === ex.family && run.layout.place.length === nP;
      ok('run : layout = colonnes du tableau (unité, sous-colonne, noms portés), colonnes de départ et d’arrivée, cases de placement ; rien sur la lecture ni la frontière', layoutOk && !/expected|alt|answer|comma|read|frontier/.test(JSON.stringify(run.layout)), JSON.stringify(run.layout));
      ok('run : la première étape est la case des unités (colonne de l’unité de départ), neutre', same(run.active(), { id: 'p0', kind: 'place', col: g.fromCol }) && !run.done() && run.answer() === null, JSON.stringify(run.active()));
      ok('run : frontière et « Terminé » avant leur tour ignorés', run.typeFrontier(1).status === 'ignored' && run.finish().status === 'ignored', '');
      let neutralOk = true; const steps = [];
      for (const c of g.place) { const a = run.active(); if (!neutral(a) || a.col !== c.col) neutralOk = false; steps.push(run.type(c.expected).status); }
      const af = run.active();
      ok('run : placement dans l’ordre, tout est neutre, puis la frontière (slots = colonnes + 1)', neutralOk && steps.every(s => s === 'ok') && af && af.kind === 'frontier' && af.slots === g.cols.length + 1 && neutral(af), JSON.stringify(af));
      ok('run : frontière juste → lecture', run.typeFrontier(g.frontier.after).status === 'ok' && run.active().kind === 'read' && run.active().id === 'r0', '');
      const iC = ref.R.includes(',') ? ref.R.indexOf(',') : -1;
      [...ref.D].forEach((d, k) => { if (k === iC) { const a0 = run.active(); if (!same(a0, { id: 'r' + k, kind: 'read', side: 'left' })) neutralOk = false; if (run.typeComma().status !== 'ok') neutralOk = false; } const a = run.active(); if (!neutral(a)) neutralOk = false; run.type(d); }); // 3.46.2 : virgule posée par l'élève, côté « gauche » tant qu'elle n'est pas posée
      ok('run : lecture neutre, « Terminé » accepté, answer() = résultat, réussite sans erreur', neutralOk && run.finish().status === 'done' && run.done() && run.answer() === ref.R && same(run.result(), { ok: true, errors: [] }), JSON.stringify(run.result()));
      if (run.result().ok) fullOk++;
      { const q = createConvRun(ex); g.place.forEach(c => q.type(c.expected)); q.typeFrontier(g.frontier.after);
        const e1 = q.typeComma();
        ok('virgule de lecture (3.46.2) : trop tôt = erreur comptée sur la case en attente', e1.status === 'wrong' && e1.code === 'comma-early' && e1.cell.id === 'r0' && q.state('comma').status === 'pending', JSON.stringify(e1)); }
      { const q = createConvRun(ex); g.place.forEach(c => q.type(c.expected)); q.typeFrontier(g.frontier.after);
        [...ref.D].forEach((d, k) => { if (k === iC) q.typeComma(); q.type(d); }); const t1 = q.typeComma();
        ok('virgule de lecture (3.46.2) : virgule superflue après le dernier chiffre refusée sans être comptée, Terminé réussit', t1.status === 'refused' && t1.code === 'trailing-comma' && q.finish().status === 'done' && same(q.result(), { ok: true, errors: [] }), JSON.stringify(t1)); }
      /* faux chiffres : deux essais, révélation, codes cohérents avec la classification indépendante */
      const i = 1 + (fullOk % Math.max(1, nP - 1)), t = ref.place[i].d === '0' ? '1' : '0', rn = createConvRun(ex);
      for (let q = 0; q < i; q++) rn.type(ref.place[q].d);
      const x1 = rn.type(t), x2 = rn.type(t);
      ok('run : 2 échecs sur une case de placement → wrong puis revealed, code attendu, valeur révélée', x1.status === 'wrong' && x1.code === refPlaceCode(ref, i, t) && x2.status === 'revealed' && x2.code === x1.code && rn.state('p' + i).value === ref.place[i].d, JSON.stringify([x1, x2]));
      for (let f = 0; f < g.frontier.slots; f++) {
        if (f === g.frontier.after) continue;
        const rq = createConvRun(ex); for (const c of g.place) rq.type(c.expected);
        const y = rq.typeFrontier(f), want = refFrontCode(ref, cx[0], f); hit[p + ':' + want] = 1;
        ok('frontière fausse : status wrong, code attendu, message du code, sans chiffre', y.status === 'wrong' && y.code === want && y.msg === CONV_MSG[want] && !/\d/.test(y.msg), JSON.stringify(y) + ' attendu ' + want);
      }
    }
    ok('P' + p + ' : tous les parcours menés à terme', fullOk === Math.min(M, pool[p].length) && fullOk > 0, fullOk);
  }
  ok('codes de frontière atteints par le run : one-rank-per-unit (P4, P5), volume-capacity (P5)', hit['4:one-rank-per-unit'] && hit['5:one-rank-per-unit'] && hit['5:volume-capacity'], JSON.stringify(hit));

  /* ---------- situations réelles des deux codes (fixées à la main) ---------- */
  const mk = (p, family, value, from, to, pad) => ({ p, family, from: { value, unit: from }, to: { unit: to }, digits: value.replace(',', '').length, cols: 0, pad });
  const expsOf = (fam, g) => g.cols.map(c => colExp(fam, c));
  { const g = solveConv(mk(4, 'area', '4', 'm²', 'cm²', { left: 1, right: 0 })), cx = expsOf('area', g);
    /* 4 m² → cm² : 4 colonnes ; « une seule colonne par unité » = 2 colonnes vers la droite du départ (colonne d'exposant −2) */
    const f1 = cx.indexOf(-2) + 1, f2 = cx.indexOf(-1) + 1, f3 = cx.indexOf(1) + 1;
    ok('one-rank-per-unit : 4 m² → cm², la virgule 2 colonnes après m² (une colonne par unité) porte le code, ni sa voisine ni les autres', f1 > 0 && labelOf(g.frontier.alt, String(f1)) === 'one-rank-per-unit' && labelOf(g.frontier.alt, String(f2)) !== 'one-rank-per-unit' && labelOf(g.frontier.alt, String(f3)) !== 'one-rank-per-unit', JSON.stringify(g.frontier.alt) + ' ' + cx); }
  { const g = solveConv(mk(4, 'area', '45', 'dm²', 'm²', { left: 0, right: 2 })), cx = expsOf('area', g), fOne = cx.indexOf(-1) + 1, fGood = cx.indexOf(0) + 1;
    ok('one-rank-per-unit : 45 dm² → m² (sens montant), un seul rang vers la gauche porte le code, la bonne frontière non', fOne > 0 && labelOf(g.frontier.alt, String(fOne)) === 'one-rank-per-unit' && String(fGood) === g.frontier.expected && labelOf(g.frontier.alt, String(fGood)) === 'generic', JSON.stringify(g.frontier.alt) + ' ' + cx); }
  { const g = solveConv(mk(5, 'volume', '2', 'm³', 'dm³', { left: 0, right: 1 })), cx = expsOf('volume', g), f1 = cx.indexOf(-1) + 1;
    ok('one-rank-per-unit : 2 m³ → dm³ (3 colonnes), un seul rang = 1 colonne vers la droite', f1 > 0 && labelOf(g.frontier.alt, String(f1)) === 'one-rank-per-unit', JSON.stringify(g.frontier.alt) + ' ' + cx); }
  { const g = solveConv(mk(5, 'volume', '5', 'dL', 'dm³', { left: 1, right: 0 })), cx = expsOf('volume', g);
    ok('one-rank-per-unit : jamais quand l’écart n’est pas un multiple du nombre de sous-colonnes (dL → dm³ : 1 colonne)', !Object.keys(g.frontier.alt).includes('one-rank-per-unit'), JSON.stringify(g.frontier.alt) + ' ' + cx); }
  { const g = solveConv(mk(5, 'volume', '3', 'm³', 'L', { left: 0, right: 1 })), cx = expsOf('volume', g), fSame = cx.indexOf(0) + 1;
    ok('volume-capacity : 3 m³ → L, la virgule laissée à droite du m³ (« 1 L = 1 m³ ») porte volume-capacity et non unit-confused', labelOf(g.frontier.alt, String(fSame)) === 'volume-capacity', JSON.stringify(g.frontier.alt)); }
  { const g = solveConv(mk(5, 'volume', '2500', 'cm³', 'L', { left: 3, right: 0 })), cx = expsOf('volume', g), fM3 = cx.indexOf(0) + 1;
    ok('volume-capacity : 2500 cm³ → L, la virgule après la colonne des m³ porte volume-capacity', fM3 > 0 && labelOf(g.frontier.alt, String(fM3)) === 'volume-capacity', JSON.stringify(g.frontier.alt) + ' ' + cx); }
  for (const [v, a, b, why] of [['4', 'dm³', 'cm³', 'sans litre'], ['4', 'L', 'cm³', 'litre au départ'], ['4', 'cm³', 'dm³', 'entre deux volumes'], ['4', 'hL', 'm³', 'hectolitre et m³ (pas le litre)'], ['4', 'm³', 'dL', 'décilitre et m³ (pas le litre)']]) {
    const g = solveConv(mk(5, 'volume', v, a, b, { left: 3, right: 2 }));
    ok('volume-capacity : jamais ' + why + ' (' + a + ' → ' + b + ')', !Object.keys(g.frontier.alt).includes('volume-capacity'), JSON.stringify(g.frontier.alt));
  }
  { const g = solveConv(mk(4, 'area', '4', 'm²', 'dm²', { left: 3, right: 2 }));
    ok('volume-capacity : jamais dans les aires', !Object.keys(g.frontier.alt).includes('volume-capacity'), JSON.stringify(g.frontier.alt)); }
  return { fails, seen };
}

/* Sonde sur de grands tirages : hasard de la frontière, position constante de la bonne frontière et de la colonne des unités */
function probe(api, n) {
  const res = {};
  for (const p of [4, 5]) {
    const rng = lcg(2000 + p); let worst = 0; const hAfter = {}, hRight = {}, hStart = {};
    for (let i = 0; i < n; i++) {
      const ex = api.genConv(p, rng), g = api.solveConv(ex);
      worst = Math.max(worst, 1 / g.frontier.slots);
      hAfter[g.frontier.after] = (hAfter[g.frontier.after] || 0) + 1; const dr = g.frontier.slots - 1 - g.frontier.after; hRight[dr] = (hRight[dr] || 0) + 1; hStart[g.place[0].col] = (hStart[g.place[0].col] || 0) + 1;
    }
    const share = h => Math.max(...Object.values(h)) / n, fmt = h => Object.keys(h).sort((a, b) => a - b).map(k => k + ':' + (100 * h[k] / n).toFixed(0) + '%').join(' ');
    res[p] = { worst, shareAfter: share(hAfter), shareRight: share(hRight), shareStart: share(hStart), info: 'P' + p + ' : frontière depuis la gauche ' + fmt(hAfter) + ' | depuis la droite ' + fmt(hRight) + ' | colonne des unités ' + fmt(hStart) };
  }
  return res;
}

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const src = fs.readFileSync(dir + 'conv.js', 'utf8');
  const names = ['genConv', 'solveConv', 'createConvRun', 'CONV_MSG', 'convFallback', 'CONV_COLS', 'CONV_LIVEP'];
  const exposed = names.every(k => T[k] !== undefined);
  check('harnais : moteur et colonnes exposés', exposed, names.filter(k => T[k] === undefined).join());
  if (!exposed) return done();

  /* ---- régression : paliers 1 à 3 inchangés (empreinte de la base 33480b6) ---- */
  const fp = fingerprint(T);
  check('paliers 1 à 3 : à graine égale, mêmes tirages, mêmes grilles, mêmes parcours que la base (empreinte sha1)', fp === BASE_FP, fp);

  /* ---- batterie sur le vrai moteur ---- */
  let real;
  try { real = suite(T, 2500); } catch (e) { check('batterie sur le vrai moteur : pas d’exception', false, e.stack); }
  if (real) for (const n of real.seen) check(n, !real.fails.has(n), real.fails.get(n));

  /* ---- sonde : hasard de la frontière et position constante ---- */
  const pr = probe(T, 20000);
  for (const p of [4, 5]) console.log('INFO ' + pr[p].info);
  check('frontière : au hasard, jamais plus d’une chance sur trois (au moins 3 positions), P4 et P5', pr[4].worst <= 1 / 3 && pr[5].worst <= 1 / 3, pr[4].worst + ' ' + pr[5].worst);
  check('frontière : aucune position constante (depuis la gauche ou la droite) ne gagne plus de 40 % (20 000 tirages par palier)', [4, 5].every(p => pr[p].shareAfter <= 0.40 && pr[p].shareRight <= 0.40), [4, 5].map(p => pr[p].shareAfter.toFixed(3) + '/' + pr[p].shareRight.toFixed(3)).join(' '));
  check('colonne des unités : aucune position constante ne gagne plus de 40 % (20 000 tirages par palier)', [4, 5].every(p => pr[p].shareStart <= 0.40), [4, 5].map(p => pr[p].shareStart.toFixed(3)).join(' '));

  /* ---- mutants : chacun doit faire échouer la batterie ---- */
  const mutants = [
  /* [nom, motif exact dans conv.js, remplacement] */
  ['aires : une seule sous-colonne par unité', "[convCol(u, 'd'), convCol(u, 'u', al)]", "[convCol(u, 'u', al)]"],
  ['volumes : deux sous-colonnes par unité', "['c', 'd', 'u'].map((sub, i)", "['d', 'u'].map((sub, i)"],
  ['capacités : hL et L échangés dans le dm³', "['dm³', 'hL', 'daL', 'L']", "['dm³', 'L', 'daL', 'hL']"],
  ['capacités : dL, cL, mL décalés d’une colonne', "['cm³', 'dL', 'cL', 'mL']", "['cm³', 'cL', 'mL', 'dL']"],
  ['aires : l’hectare n’est plus porté par hm²', "['hm²', 'ha']", "['hm²', 'a']"],
  ['aires : l’are portée par la colonne des dizaines de dam²', "['dam²', 'a']", "['dam²', 'ha']"],
  ['rang : les alias sont décalés d’une colonne', "(c.aliases || []).forEach(a => { R[a] = i; })", "(c.aliases || []).forEach(a => { R[a] = i + 1; })"],
  ['rang : le nom de l’unité désigne la colonne des dizaines', "if (!c.sub || c.sub === 'u') R[c.unit] = i;", "if (!c.sub || c.sub === 'd') R[c.unit] = i;"],
  ['colonnes publiées sans sous-colonne', 'if (c.sub) o.sub = c.sub;', ''],
  ['colonnes publiées sans noms portés', 'if (c.aliases) o.aliases = c.aliases.slice();', ''],
  ['palier 5 : CONV_LIVEP = 4', 'const CONV_LIVEP = 5,', 'const CONV_LIVEP = 4,'],
  ['tirage géométrique : jamais de sens montant', 'if (down ? d < 1 || d > 6 : d > -1 || d < -6) continue;', 'if (d < 1 || d > 6) continue;'],
  ['tirage géométrique : écart plafonné à 4 colonnes (m³ ↔ cm³, m² ↔ mm², km² ↔ m² jamais posés)', 'if (down ? d < 1 || d > 6 : d > -1 || d < -6) continue;', 'if (down ? d < 1 || d > 4 : d > -1 || d < -4) continue;'],
  ['tirage des grands écarts : valeurs creuses du sens montant remplacées par un décimal', 'const sl = convInt(rng, 1, 2), lo = s - 4 + sl', 'const sl = convInt(rng, 3, 3), lo = s - 4 + sl'],
  ['tirage géométrique : jamais d’entier montant', "w <= 8 ? 'whole-up'", "w <= 8 ? 'dec-up'"],
  ['tirage géométrique : jamais d’entier descendant', "w <= 2 ? 'whole-down'", "w <= 2 ? 'dec-down'"],
  ['tirage géométrique : aucune colonne vide à droite', 'right: convInt(rng, 0, mx.right) }', 'right: 0 }'],
  ['tirage géométrique : jamais de colonne vide à gauche', 'left: convInt(rng, 0, mx.left)', 'left: 0'],
  ['one-rank-per-unit jamais attribué', "lo + f - 1 === oneCol ? 'one-rank-per-unit'", "false ? 'one-rank-per-unit'"],
  ['one-rank-per-unit aussi quand l’écart n’est pas un multiple de sous-colonnes', 'oneCol = gsz && g.s % gsz === 0 ? rf + (g.down ? 1 : -1) * (g.s / gsz)', 'oneCol = gsz ? rf + (g.down ? 1 : -1) * Math.round(g.s / gsz)'],
  ['one-rank-per-unit dans le mauvais sens', 'rf + (g.down ? 1 : -1) * (g.s / gsz)', 'rf + (g.down ? -1 : 1) * (g.s / gsz)'],
  ['one-rank-per-unit : 3 colonnes par unité de surface', "fam === 'area' ? 2 : fam === 'volume' ? 3 : 0", "fam === 'area' ? 3 : fam === 'volume' ? 3 : 0"],
  ['volume-capacity passe après unit-confused', "lo + f - 1 === volCol ? 'volume-capacity' : comp === v ? 'unit-confused' :", "comp === v ? 'unit-confused' : lo + f - 1 === volCol ? 'volume-capacity' :"],
  ['volume-capacity déclenché pour tout volume vers autre chose que cm³', "ex.to.unit === 'L' && (ex.from.unit === 'm³' || ex.from.unit === 'cm³')", "ex.to.unit !== 'cm³'"],
  ['volume-capacity : colonne des dm³ au lieu de celle des m³', "convRank('volume', 'm³') : NaN", "convRank('volume', 'dm³') : NaN"],
  ['explication : unité d’arrivée oubliée', "' à ' + ex.to.unit + (gsz", "' à ' + ex.from.unit + (gsz"],
  ['explication : mauvais nombre de colonnes par unité', "' occupe ' + gsz + ' colonnes)'", "' occupe ' + (gsz + 1) + ' colonnes)'"],
  ['unités à colonnes confondues : deux unités de la même colonne acceptées', "if (rf === rt) throw new RangeError(ex.from.unit === ex.to.unit ?", "if (rf === rt && ex.from.unit === ex.to.unit) throw new RangeError(ex.from.unit === ex.to.unit ?"],
  ['repli du palier 5 : 2,5 L → dm³ (même colonne)', "5: ['volume', '2,5', 'L', 'cm³']", "5: ['volume', '2,5', 'L', 'dm³']"]
  ];
  const load = text => { const ctx = vm.createContext({}); return vm.runInContext(text + '\n;({ genConv, solveConv, createConvRun, convOk, CONV_MSG, convFallback, CONV_COLS, CONV_LIVEP })', ctx); };
  const vmReal = load(src);
  check('contrôle : conv.js chargé seul (vm) donne les mêmes questions que le harnais', same(vmReal.genConv(4, lcg(5)), T.genConv(4, lcg(5))) && same(vmReal.genConv(5, lcg(9)), T.genConv(5, lcg(9))), '');
  const base60 = suite(vmReal, 60, { runs: 40 }).fails;
  for (const [name, from, to] of mutants) {
    const n = src.split(from).length - 1;
    if (n !== 1) { check('mutant « ' + name + ' » : motif trouvé exactement une fois', false, n + ' occurrences'); continue; }
    let killed = false;
    try { const r = suite(load(src.replace(from, to)), 60, { runs: 40 }); killed = !![...r.fails.keys()].find(k => !base60.has(k)); } catch (e) { killed = true; }
    check('mutant tué : ' + name, killed, 'SURVIVANT');
  }
  done();
})();
