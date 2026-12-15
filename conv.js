/* Révizio — atelier de conversions : le tableau de conversion.
   Fonctions pures (aucun accès à l'écran ni au stockage), `rng` injecté (défaut Math.random).
   Les nombres sont des CHAÎNES de chiffres (virgule « , »), jamais des flottants : forme canonique = pas de zéro final après la virgule,
   un seul zéro de tête et seulement avant « 0, ».
   genConv(p, rng) → Ex { p, family, from:{ value, unit }, to:{ unit }, digits, cols }
   solveConv(ex) → Grid { family, cols:[{ unit }], fromCol, toCol, place:[cases], read:[cases], comma?:{ slots, after }, answer, explain }
   Rangs : l'indice dans CONV_UNITS[famille] (0 = plus grande unité). */
'use strict';

const CONV_UNITS = Object.freeze({
  length: Object.freeze(['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm']),
  mass: Object.freeze(['t', 'q', 'kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg']),
  capacity: Object.freeze(['hL', 'daL', 'L', 'dL', 'cL', 'mL'])
});
const CONV_FAMILIES = Object.freeze(['length', 'mass', 'capacity']);
const CONV_SKIP = Object.freeze(['q']); // dans le tableau, mais jamais unité de départ ni d'arrivée (le quintal n'est pas utilisé au lot 1)
const CONV_LIVEP = 3, CONV_MAXCOLS = 7, CONV_MAXDIGITS = 5;

/* entier dans [lo, hi] ; tolère un rng dégénéré (0, 0,999…, ≥ 1, NaN, non numérique) */
const convInt = (rng, lo, hi) => { if (hi <= lo) return lo; let r = Number(rng()); r = r >= 1 ? 0.999999 : r > 0 ? r : 0; return lo + Math.min(hi - lo, Math.floor(r * (hi - lo + 1))); };
const convRange = (lo, hi) => { const a = []; for (let i = lo; i <= hi; i++) a.push(i); return a; };
/* n chiffres, le premier n'est jamais 0 */
const convDigits = (rng, n) => { let s = ''; for (let i = 0; i < n; i++) s += convInt(rng, i === 0 ? 1 : 0, 9); return s; };
/* d décimales, la dernière n'est jamais 0 (pas de zéro final après la virgule) */
const convFrac = (rng, d) => { let s = ''; for (let i = 0; i < d; i++) s += convInt(rng, i === d - 1 ? 1 : 0, 9); return s; };

/* ---------- Arithmétique décimale sur des chaînes ---------- */
const convIsValue = s => typeof s === 'string' && /^(0|[1-9]\d*)(,\d*[1-9])?$/.test(s) && /[1-9]/.test(s);
const convSplit = s => { const i = s.indexOf(','); return i < 0 ? { I: s, F: '' } : { I: s.slice(0, i), F: s.slice(i + 1) }; };
/* s × 10^k (k entier, positif ou négatif), forme canonique */
function convShift(s, k) {
  const { I, F } = convSplit(s); let ds = I + F, pt = I.length + k;
  if (pt > ds.length) ds = ds.padEnd(pt, '0');
  if (pt < 1) { ds = '0'.repeat(1 - pt) + ds; pt = 1; }
  const i = ds.slice(0, pt).replace(/^0+(?=\d)/, ''), f = ds.slice(pt).replace(/0+$/, '');
  return f ? i + ',' + f : i;
}

/* ---------- Géométrie du tableau ---------- */
/* Valide la question et calcule ses colonnes. Lève RangeError si elle est mal formée. */
function convGeom(ex) {
  if (!ex || typeof ex !== 'object' || !ex.from || typeof ex.from !== 'object' || !ex.to || typeof ex.to !== 'object') throw new RangeError('Question de conversion mal formée');
  if (typeof ex.family !== 'string' || !Object.prototype.hasOwnProperty.call(CONV_UNITS, ex.family)) throw new RangeError('Famille inconnue : ' + String(ex.family));
  const U = CONV_UNITS[ex.family], rf = U.indexOf(ex.from.unit), rt = U.indexOf(ex.to.unit);
  if (rf < 0 || rt < 0) throw new RangeError('Unité inconnue pour cette famille');
  if (rf === rt) throw new RangeError('Unités identiques');
  if (CONV_SKIP.includes(U[rf]) || CONV_SKIP.includes(U[rt])) throw new RangeError('Unité non utilisée au lot 1 : ' + CONV_SKIP.join());
  if (!convIsValue(ex.from.value)) throw new RangeError('Valeur non canonique : ' + String(ex.from.value));
  const { I, F } = convSplit(ex.from.value), left = rf - (I.length - 1), right = rf + F.length;
  if (left < 0 || right > U.length - 1) throw new RangeError('Le nombre ne tient pas dans le tableau');
  const lo = Math.min(left, rt), hi = Math.max(right, rt);
  return { U, rf, rt, I, F, left, right, lo, hi, cols: hi - lo + 1, s: Math.abs(rt - rf), down: rt > rf, res: convShift(ex.from.value, rt - rf) };
}

/* ---------- Énoncés ---------- */
function convMake(p, family, value, from, to) {
  const U = CONV_UNITS[family], ex = { p, family, from: { value, unit: U[from] }, to: { unit: U[to] }, digits: 0, cols: 0 }, g = convGeom(ex);
  ex.digits = g.I.length + g.F.length; ex.cols = g.cols;
  return ex;
}
/* l'énoncé respecte-t-il son palier ? */
function convOk(ex) {
  let g; try { g = convGeom(ex); } catch (e) { return false; }
  const p = ex.p, { I, F, s, down, res } = g;
  if (!Number.isInteger(p) || p < 1 || p > CONV_LIVEP || ex.digits !== I.length + F.length || ex.cols !== g.cols) return false;
  if (res.replace(',', '').length > CONV_MAXDIGITS || g.cols > CONV_MAXCOLS) return false;
  const dec = F.length > 0, resDec = res.includes(',');
  if (p < 3) {
    if ((p === 1) !== (ex.family === 'length') || dec || I.length > 3 || s < 1 || s > 3) return false;
    if (s === 3 && I.length > 2) return false; // écart de 3 rangs : valeur de 1 à 99
    return down || (s <= 2 && !resDec);        // sens montant : seulement si le résultat reste entier
  }
  if (s < 1 || s > 4) return false;
  return (dec && F.length <= 3 && I.length <= 2) || (!dec && !down && resDec && I.length <= 4);
}

/* Construit un énoncé du palier p, sans filtre : chaque borne est calculée pour que le nombre tienne dans le tableau. Renvoie null si le tirage est impossible. */
function convDraw(rng, p) {
  const family = p === 1 ? 'length' : p === 2 ? ['mass', 'capacity'][convInt(rng, 0, 1)] : CONV_FAMILIES[convInt(rng, 0, 2)];
  const U = CONV_UNITS[family], last = U.length - 1, okU = r => r >= 0 && r <= last && !CONV_SKIP.includes(U[r]);
  const pick = list => list.length ? list[convInt(rng, 0, list.length - 1)] : -1;
  const down = s => pick(convRange(0, last - s).filter(r => okU(r) && okU(r + s)));  // départ d'une conversion descendante (vers l'unité plus petite)
  const up = s => pick(convRange(s, last).filter(r => okU(r) && okU(r - s)));        // départ d'une conversion montante
  let rf, rt, value;
  if (p < 3) {
    const s = convInt(rng, 1, 3), desc = s === 3 || convInt(rng, 1, 4) <= 3;
    if (desc) { rf = down(s); if (rf < 0) return null; rt = rf + s; value = convDigits(rng, convInt(rng, 1, Math.min(s === 3 ? 2 : 3, rf + 1))); }
    else { // montant : la valeur est un multiple de 10^s (résultat entier)
      rf = up(s); if (rf < 0) return null; rt = rf - s;
      value = convDigits(rng, convInt(rng, 1, Math.min(3, rf + 1) - s)) + '0'.repeat(s);
    }
  } else {
    const k = convInt(rng, 1, 10), kind = k <= 4 ? 'dd' : k <= 7 ? 'au' : 'da', s = convInt(rng, 1, 4);
    if (kind === 'au') { // entier, sens montant : le résultat est décimal
      rf = up(s); if (rf < 0) return null; rt = rf - s;
      value = convDigits(rng, convInt(rng, 1, Math.min(4, rf + 1)));
    } else { // décimal, sens descendant (dd) ou montant (da)
      rf = kind === 'dd' ? down(s) : up(s); if (rf < 0 || last - rf < 1) return null; rt = kind === 'dd' ? rf + s : rf - s;
      const ni = convInt(rng, 1, Math.min(2, rf + 1)), d = convInt(rng, 1, Math.min(3, last - rf));
      value = (ni === 1 ? String(convInt(rng, 0, 9)) : convDigits(rng, 2)) + ',' + convFrac(rng, d);
    }
  }
  try { return convMake(p, family, value, rf, rt); } catch (e) { return null; }
}

/* Replis déterministes (jamais tirés au hasard) si 50 essais n'ont rien donné. */
const CONV_FALLBACK = { 1: ['length', '45', 3, 5], 2: ['capacity', '36', 2, 4], 3: ['length', '450', 5, 3] };
function convFallback(p) {
  if (!Number.isInteger(p) || p < 1 || p > CONV_LIVEP) throw new RangeError('Palier hors 1..' + CONV_LIVEP + ' : ' + p);
  const f = CONV_FALLBACK[p]; return convMake(p, f[0], f[1], f[2], f[3]);
}

function genConv(p, rng = Math.random) {
  if (!Number.isInteger(p) || p < 1 || p > CONV_LIVEP) throw new RangeError('Palier hors 1..' + CONV_LIVEP + ' : ' + p);
  for (let essai = 0; essai < 50; essai++) { const ex = convDraw(rng, p); if (ex && convOk(ex)) return ex; }
  return convFallback(p);
}

/* ---------- Grille attendue ---------- */
/* Diagnostics : pour un chiffre faux `t`, le code d'erreur typique, ou 'generic'. Une même valeur ne porte jamais deux codes (le premier de la liste l'emporte). */
function convAlt(expected, classify) {
  const alt = {};
  for (let d = 0; d <= 9; d++) { const t = String(d); if (t === expected) continue; const code = classify(t); if (code !== 'generic') (alt[code] = alt[code] || []).push(t); }
  return alt;
}

function solveConv(ex) {
  const g = convGeom(ex), U = g.U, { I, F, rf, rt, left, right, lo, hi, res } = g;
  const dAt = o => o <= 0 ? (I.length - 1 + o >= 0 ? I[I.length - 1 + o] : '0') : (o <= F.length ? F[o - 1] : '0'); // chiffre à `o` colonnes de l'unité de départ (0 hors du nombre)
  const cols = []; for (let r = lo; r <= hi; r++) cols.push({ unit: U[r] });
  const own = I + F;
  /* 1. Placer : du chiffre le plus fort jusqu'à la colonne de l'unité d'arrivée (au moins jusqu'au dernier chiffre du nombre) */
  const place = [];
  for (let r = left; r <= hi; r++) {
    const o = r - rf, e = dAt(o), i = r - left;
    place.push({ id: 'p' + i, kind: 'place', col: r - lo, expected: e, alt: convAlt(e, t => t === '0' ? 'zero-forgot' : (t === dAt(o - 1) || t === dAt(o + 1)) ? 'shift-column' : own.includes(t) ? 'wrong-digit' : e === '0' ? 'zero-forgot' : 'generic') });
  }
  /* 2. Lire : les colonnes donnent le résultat, unité d'arrivée en colonne des unités */
  let ip = ''; for (let r = left; r <= rt; r++) ip += dAt(r - rf);
  ip = ip.replace(/^0+(?=\d)/, '') || '0';
  let fp = ''; for (let r = rt + 1; r <= right; r++) fp += dAt(r - rf);
  fp = fp.replace(/0+$/, '');
  if ((fp ? ip + ',' + fp : ip) !== res) throw new Error('Conversion : grille incohérente');
  const D = res.replace(',', ''), Ud = own, RV = convShift(ex.from.value, rf - rt).replace(',', '');
  const read = [...D].map((e, i) => ({ id: 'r' + i, kind: 'read', expected: e, alt: convAlt(e, t =>
    (i < RV.length && t === RV[i]) ? 'reversed-direction' : (i < Ud.length && t === Ud[i]) ? 'unit-confused' : (t === D[i - 1] || t === D[i + 1]) ? 'shift-column' : D.includes(t) ? 'wrong-digit' : (t === '0' || e === '0') ? 'zero-forgot' : 'generic') }));
  const grid = {
    family: ex.family, cols, fromCol: rf - lo, toCol: rt - lo, place, read, answer: res,
    explain: 'De ' + U[rf] + ' à ' + U[rt] + ', on se déplace de ' + g.s + ' colonne' + (g.s > 1 ? 's' : '') + ' vers la ' + (g.down ? 'droite' : 'gauche') + ' : le chiffre des unités se place dans la colonne ' + U[rt] + ', et on lit le nombre à partir de là.'
  };
  if (res.includes(',')) grid.comma = { slots: D.length + 1, after: res.indexOf(',') }; // positions 0..chiffres : nombre de chiffres à gauche de la virgule
  return grid;
}

/* ---------- Déroulé d'un exercice et diagnostics ---------- */
/* Messages nommés : jamais la bonne valeur (ni aucun chiffre, ni aucun nombre en lettres). */
const CONV_MSG = {
  'shift-column': 'Ce chiffre est celui de la colonne voisine : vérifie dans quelle colonne tu le lis ou le places.',
  'zero-forgot': 'Vérifie les colonnes vides : celles que le nombre ne remplit pas se complètent, celles qu’il remplit gardent leur chiffre.',
  'wrong-digit': 'Ce chiffre fait partie du nombre, mais pas de cette colonne : relis le tableau de gauche à droite.',
  'unit-confused': 'Tu as lu le nombre dans l’unité de départ : relis-le en partant de la colonne de l’unité d’arrivée.',
  'comma': 'La virgule n’est pas à la bonne place : elle se met juste à droite du chiffre de la colonne de l’unité d’arrivée.',
  'reversed-direction': 'Vérifie le sens de la conversion : vers l’unité plus petite le nombre grandit, vers l’unité plus grande il diminue.',
  'generic': 'Revérifie ce chiffre en relisant le tableau.'
};

/* clé de `cell.alt` dont la liste contient `typed`, sinon 'generic' */
function convDiagnose(cell, typed) {
  const alt = (cell && cell.alt) || {}, v = String(typed);
  for (const k of Object.keys(alt)) if (alt[k].some(x => String(x) === v)) return k;
  return 'generic';
}

/* Run : les cases sont posées une à une, dans l'ordre place → lecture → position de la virgule (si le résultat est décimal).
   Deux essais par case ; au second échec la valeur est révélée. `active()`, les `cell` des résultats et `layout` sont NEUTRES : ni `expected`, ni `alt`,
   ni nombre de chiffres du résultat ni présence d'une virgule avant d'y arriver. Le choix de la virgule est { id: 'comma', kind: 'comma-choice', slots } :
   `typeComma(i)` avec i = nombre de chiffres à gauche de la virgule (0..slots-1), sans indice sur la bonne position. */
function createConvRun(ex) {
  const grid = solveConv(ex), cells = grid.place.concat(grid.read), errors = [], flagged = new Set(), tries = {}, st = {};
  let comma = null, idx = 0;
  if (grid.comma) { comma = { id: 'comma', kind: 'comma-choice', expected: String(grid.comma.after), alt: {}, slots: grid.comma.slots }; cells.push(comma); }
  const view = c => c.kind === 'comma-choice' ? { id: 'comma', kind: 'comma-choice', slots: c.slots } : c.kind === 'place' ? { id: c.id, kind: 'place', col: c.col } : { id: c.id, kind: 'read' };
  const mark = (c, status, value) => { st[c.id] = { status, value }; };
  const attempt = (c, typed, code) => {
    if (typed === c.expected) { mark(c, 'ok', typed); idx++; return { status: idx >= cells.length ? 'done' : 'ok', cell: view(c) }; }
    if (!flagged.has(c.id)) { flagged.add(c.id); errors.push({ cellId: c.id, code }); }
    tries[c.id] = (tries[c.id] || 0) + 1;
    const msg = CONV_MSG[code] || CONV_MSG.generic;
    if (tries[c.id] >= 2) { mark(c, 'revealed', c.expected); idx++; return { status: 'revealed', code, msg, explain: grid.explain, cell: view(c) }; }
    mark(c, 'wrong', typed);
    return { status: 'wrong', code, msg, cell: view(c) };
  };
  const run = {
    layout: { family: grid.family, cols: grid.cols.map(c => ({ unit: c.unit })), fromCol: grid.fromCol, toCol: grid.toCol, place: grid.place.map(c => ({ id: c.id, col: c.col })) },
    active: () => idx < cells.length ? view(cells[idx]) : null,
    done: () => idx >= cells.length,
    state: id => { const s = Object.prototype.hasOwnProperty.call(st, id) ? st[id] : null; return s ? { status: s.status, value: s.value } : { status: 'pending', value: '' }; },
    type(digit) {
      if (run.done() || typeof digit !== 'string' || !/^\d$/.test(digit) || cells[idx].kind === 'comma-choice') return { status: 'ignored' };
      return attempt(cells[idx], digit, convDiagnose(cells[idx], digit));
    },
    typeComma(i) {
      if (run.done() || cells[idx].kind !== 'comma-choice' || !Number.isInteger(i) || i < 0 || i >= comma.slots) return { status: 'ignored' };
      return attempt(comma, String(i), 'comma');
    },
    answer: () => run.done() ? grid.answer : null,
    result: () => ({ ok: run.done() && errors.length === 0, errors: errors.map(e => ({ cellId: e.cellId, code: e.code })) })
  };
  return run;
}
