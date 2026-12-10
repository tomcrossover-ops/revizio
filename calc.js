/* Révizio — atelier de calcul : opérations posées en colonnes.
   Fonctions pures (aucun accès au DOM ni à `db`), `rng` injecté (défaut Math.random).
   genOp(op, p, rng) → Ex { op, p, terms: chaînes de chiffres (virgule « , » pour les décimaux), dec }
   solve(ex) → Grid { width, lines, order, answer } : la grille attendue (cases requises dans `order`, de droite à gauche). */
'use strict';

const CALC_OPS = ['add', 'sub', 'mul'], CALC_MAXP = 5, CALC_SERIES = 5, CALC_PASS = 4;

/* entier dans [lo, hi] ; tolère un rng dégénéré (0, 0,999…, ≥ 1, NaN) */
const calcInt = (rng, lo, hi) => { if (hi <= lo) return lo; let r = Number(rng()); r = r >= 1 ? 0.999999 : r > 0 ? r : 0; return lo + Math.min(hi - lo, Math.floor(r * (hi - lo + 1))); };
const calcCoin = rng => { const r = Number(rng()); return r > 0 && r < 0.5; };
/* k positions distinctes tirées dans [0, n) */
const calcPick = (rng, n, k) => { const a = Array.from({ length: n }, (_, i) => i), out = []; while (out.length < k && a.length) out.push(a.splice(calcInt(rng, 0, a.length - 1), 1)[0]); return out; };
const calcDigitsStr = t => String(t).replace(',', '');
const calcCol = (t, i) => { const d = calcDigitsStr(t); return i < d.length ? Number(d[d.length - 1 - i]) : 0; };
/* chiffres (du rang le plus faible au plus fort) → chaîne avec virgule */
const calcJoin = (ds, dec) => { const s = ds.slice().reverse().join(''); return dec ? s.slice(0, s.length - dec) + ',' + s.slice(s.length - dec) : s; };

/* Addition : construit colonne par colonne, de la droite vers la gauche, une somme de colonne qui donne (ou non) une retenue.
   lens = nombre de chiffres de chaque terme ; need = nombre minimal de colonnes à retenue ; none = aucune retenue. */
function calcBuildAdd(rng, lens, dec, need, none) {
  const L = Math.max(...lens), minLen = Math.min(...lens);
  const forced = new Set(none ? [] : calcPick(rng, minLen, need));
  const out = lens.map(() => []);
  let cin = 0;
  for (let pos = 0; pos < L; pos++) {
    const lo = lens.map(n => pos >= n ? 0 : (pos === n - 1 || (pos === 0 && dec > 0)) ? 1 : 0), hi = lens.map(n => pos >= n ? 0 : 9);
    const sLo = lo.reduce((a, b) => a + b, 0), sHi = hi.reduce((a, b) => a + b, 0);
    const want = !none && (forced.has(pos) || calcCoin(rng));
    const cLo = Math.max(10 - cin, sLo), nHi = Math.min(9 - cin, sHi);
    const carry = want ? cLo <= sHi : !(sLo <= nHi);
    let S = carry ? calcInt(rng, cLo, sHi) : calcInt(rng, sLo, nHi);
    for (let j = 0; j < lens.length; j++) {
      const restLo = lo.slice(j + 1).reduce((a, b) => a + b, 0), restHi = hi.slice(j + 1).reduce((a, b) => a + b, 0);
      const d = calcInt(rng, Math.max(lo[j], S - restHi), Math.min(hi[j], S - restLo));
      out[j].push(d); S -= d;
    }
    cin = carry ? Math.floor((out.reduce((a, t) => a + t[pos], 0) + cin) / 10) : 0;
  }
  return out.map(ds => calcJoin(ds, dec));
}

/* Soustraction a − b (a > b) : emprunts voulus construits colonne par colonne.
   need = emprunts minimum, none = aucun, chain = chaîne d'emprunt qui traverse un zéro de a. */
function calcBuildSub(rng, lenA, lenB, dec, need, none, chain) {
  const forced = new Set(); let zero = -1;
  if (chain) { zero = calcInt(rng, 1, Math.min(lenB, lenA - 2)); forced.add(zero - 1); forced.add(zero); }
  else if (!none) calcPick(rng, Math.min(lenB, lenA - 1), need).forEach(i => forced.add(i));
  const A = [], B = [], strict = lenA === lenB ? 1 : 0;
  let bin = 0;
  for (let pos = 0; pos < lenA; pos++) {
    const top = pos === lenA - 1, z = pos === zero;
    const la = z ? 0 : (top || (pos === 0 && dec > 0)) ? 1 : 0, ha = z ? 0 : 9;
    const hasB = pos < lenB, lb = !hasB ? 0 : (pos === lenB - 1 || (pos === 0 && dec > 0)) ? 1 : 0, hb = hasB ? 9 : 0;
    const s = top ? strict : 0;
    const canBorrow = !top && la < hb + bin, canKeep = ha >= Math.max(la, lb + bin + s);
    const want = !top && !none && (forced.has(pos) || (!chain && calcCoin(rng)));
    const borrow = want ? canBorrow || !canKeep : !canKeep && canBorrow;
    let da, db;
    if (borrow) { db = calcInt(rng, Math.max(lb, la - bin + 1), hb); da = calcInt(rng, la, Math.min(ha, db + bin - 1)); }
    else { db = calcInt(rng, lb, Math.min(hb, ha - bin - s)); da = calcInt(rng, Math.max(la, db + bin + s), ha); }
    A.push(da); B.push(db); bin = borrow ? 1 : 0;
  }
  return [calcJoin(A, dec), calcJoin(B.slice(0, lenB), dec)];
}

/* Compteurs calculés à partir de l'énoncé (validation du générateur). */
function calcStats(ex) {
  const L = Math.max(...ex.terms.map(t => calcDigitsStr(t).length));
  let n = 0, chain = false;
  if (ex.op === 'add') { let c = 0; for (let i = 0; i < L; i++) { const s = ex.terms.reduce((a, t) => a + calcCol(t, i), 0) + c; c = Math.floor(s / 10); if (c) n++; } }
  else { let br = 0; for (let i = 0; i < L; i++) { if (br && calcCol(ex.terms[0], i) === 0) chain = true; const v = calcCol(ex.terms[0], i) - calcCol(ex.terms[1], i) - br; br = v < 0 ? 1 : 0; if (br) n++; } }
  return { n, chain, lens: ex.terms.map(t => calcDigitsStr(t).length), pos: ex.op !== 'sub' || Number(calcDigitsStr(ex.terms[0])) > Number(calcDigitsStr(ex.terms[1])) };
}
const calcIn = (n, lo, hi) => n >= lo && n <= hi;
/* l'énoncé respecte-t-il son palier ? */
function calcOk(ex) {
  const s = calcStats(ex), l = s.lens, I = l.map(x => x - ex.dec);
  if (!s.pos || ex.terms.some(t => !/^[1-9]\d*(,\d+)?$/.test(t))) return false;
  if (ex.op === 'add') switch (ex.p) {
    case 1: return ex.dec === 0 && l.every(x => x === 3) && s.n === 0;
    case 2: return ex.dec === 0 && l.every(x => x === 3) && s.n >= 1;
    case 3: return ex.dec === 0 && l.every(x => calcIn(x, 4, 5)) && s.n >= 2;
    case 4: return ex.dec === 0 && l.length === 3 && l.every(x => calcIn(x, 3, 4)) && s.n >= 1;
    default: return calcIn(ex.dec, 1, 2) && I.every(x => calcIn(x, 1, 3)) && s.n >= 1;
  }
  switch (ex.p) {
    case 1: return ex.dec === 0 && l.every(x => x === 3) && s.n === 0;
    case 2: return ex.dec === 0 && l.every(x => calcIn(x, 3, 4)) && s.n >= 1;
    case 3: return ex.dec === 0 && calcIn(l[0], 4, 5) && calcIn(l[1], 3, 4) && s.chain;
    case 4: return ex.dec === 0 && l.every(x => calcIn(x, 5, 6)) && s.n >= 2;
    default: return calcIn(ex.dec, 1, 2) && I.every(x => calcIn(x, 1, 3)) && s.n >= 1;
  }
}

/* Replis déterministes (jamais tirés au hasard) si 50 essais n'ont rien donné. */
const CALC_FALLBACK = {
  add: [['123', '456'], ['478', '359'], ['4578', '3764'], ['345', '278', '196'], ['45,36', '27,85']],
  sub: [['789', '345'], ['542', '387'], ['5000', '1234'], ['83407', '25618'], ['52,3', '18,6']]
};
function calcFallback(op, p) { const t = CALC_FALLBACK[op][p - 1]; return { op, p, terms: t.slice(), dec: p === 5 ? (t[0].split(',')[1] || '').length : 0 }; }

function genOp(op, p, rng = Math.random) {
  if (!CALC_OPS.includes(op)) throw new RangeError('Opération inconnue : ' + op);
  if (!Number.isInteger(p) || p < 1 || p > CALC_MAXP) throw new RangeError('Palier hors 1..' + CALC_MAXP + ' : ' + p);
  if (op === 'mul') throw new Error('Multiplication : non implémenté');
  for (let essai = 0; essai < 50; essai++) {
    let terms, dec = 0;
    if (op === 'add') {
      if (p === 1 || p === 2) terms = calcBuildAdd(rng, [3, 3], 0, p === 1 ? 0 : 1, p === 1);
      else if (p === 3) { const n = calcInt(rng, 4, 5); terms = calcBuildAdd(rng, [n, n], 0, 2, false); }
      else if (p === 4) { const n = calcInt(rng, 3, 4); terms = calcBuildAdd(rng, [n, n, n], 0, 1, false); }
      else { dec = calcInt(rng, 1, 2); terms = calcBuildAdd(rng, [calcInt(rng, 1, 3) + dec, calcInt(rng, 1, 3) + dec], dec, 1, false); }
    } else if (p === 1) terms = calcBuildSub(rng, 3, 3, 0, 0, true, false);
    else if (p === 2) { const n = calcInt(rng, 3, 4); terms = calcBuildSub(rng, n, n, 0, 1, false, false); }
    else if (p === 3) { const a = calcInt(rng, 4, 5); terms = calcBuildSub(rng, a, calcInt(rng, 3, Math.min(4, a)), 0, 0, false, true); }
    else if (p === 4) { const a = calcInt(rng, 5, 6); terms = calcBuildSub(rng, a, a - calcInt(rng, 0, 1), 0, 2, false, false); }
    else { dec = calcInt(rng, 1, 2); const ia = calcInt(rng, 1, 3); terms = calcBuildSub(rng, ia + dec, calcInt(rng, 1, ia) + dec, dec, 1, false, false); }
    const ex = { op, p, terms, dec };
    if (calcOk(ex)) return ex;
  }
  return calcFallback(op, p);
}

/* ---------- Grille attendue ---------- */
function solve(ex) {
  if (!ex || (ex.op !== 'add' && ex.op !== 'sub')) throw new Error('Opération non implémentée : ' + (ex && ex.op));
  const dec = ex.dec || 0, add = ex.op === 'add', terms = ex.terms;
  const lens = terms.map(t => calcDigitsStr(t).length), L = Math.max(...lens);
  const val = t => Number(calcDigitsStr(t));
  if (!add && val(terms[0]) < val(terms[1])) throw new RangeError('Soustraction négative');
  const D = add ? L + 1 : L, width = 1 + D + (dec > 0 ? 1 : 0), commaCol = width - 1 - dec;
  const gcol = pos => width - 1 - pos - (dec > 0 && pos >= dec ? 1 : 0);
  /* colonnes : retenue / emprunt entrant, chiffre attendu, sortant, + variantes fautives */
  const cols = []; let carry = 0;
  for (let pos = 0; pos < D; pos++) {
    if (add) {
      const sum = terms.reduce((a, t) => a + calcCol(t, pos), 0), S = sum + carry;
      cols.push({ pos, cin: carry, digit: S % 10, cout: Math.floor(S / 10), alt: pos < L && carry ? { 'carry-forgot': sum % 10, 'carry-doubled': (sum + 2 * carry) % 10 } : {} });
      carry = Math.floor(S / 10);
    } else {
      const da = calcCol(terms[0], pos), db = calcCol(terms[1], pos), v = da - db - carry, out = v < 0 ? 1 : 0, noBin = da - db;
      cols.push({ pos, cin: carry, digit: v + 10 * out, cout: out, alt: { 'borrow-forgot': noBin < 0 ? noBin + 10 : noBin, ...(Math.abs(v) <= 9 ? { reversed: Math.abs(v) } : {}) } });
      carry = out;
    }
  }
  const answer = (n => { const s = String(n).padStart(dec + 1, '0'); return dec ? s.slice(0, -dec) + ',' + s.slice(-dec) : s; })(add ? terms.reduce((a, t) => a + val(t), 0) : val(terms[0]) - val(terms[1]));
  const blank = () => Array(width).fill(null);
  const given = (id, ch) => ({ id, kind: 'given', expected: String(ch), optional: false, alt: {} });
  const optCell = (id, kind, expected) => ({ id, kind, expected, optional: true, alt: {} });
  const lines = [];
  if (add) {
    const c = blank();
    for (let pos = 1; pos < D; pos++) c[gcol(pos)] = optCell('c' + pos, 'carry', cols[pos].cin ? String(cols[pos].cin) : '');
    lines.push({ label: 'carry', cells: c });
  } else {
    const t = blank();
    for (let pos = 0; pos < D - 1; pos++) t[gcol(pos)] = optCell('bt' + pos, 'borrow-top', cols[pos].cout ? '1' : '');
    lines.push({ label: 'borrow-top', cells: t });
  }
  terms.forEach((t, k) => {
    const c = blank(), ds = calcDigitsStr(t);
    for (let pos = 0; pos < ds.length; pos++) c[gcol(pos)] = given('t' + k + '_' + pos, ds[ds.length - 1 - pos]);
    if (dec > 0) c[commaCol] = given('t' + k + '_comma', ',');
    if (k === terms.length - 1) c[0] = given('op', add ? '+' : '−');
    lines.push({ label: 'term', cells: c });
  });
  if (!add) {
    const b = blank();
    for (let pos = 1; pos < D; pos++) b[gcol(pos)] = optCell('bb' + pos, 'borrow-bottom', cols[pos - 1].cout ? '1' : '');
    lines.push({ label: 'borrow-bottom', cells: b });
  }
  const r = blank(), order = [], keep = Math.max(dec, 0); // on garde au moins le chiffre des unités
  let lead = true;
  for (let pos = D - 1; pos >= 0; pos--) {
    if (lead && cols[pos].digit === 0 && pos > keep) continue;
    lead = false;
    const alt = {};
    Object.keys(cols[pos].alt).forEach(k => { const v = String(cols[pos].alt[k]); if (v !== String(cols[pos].digit)) alt[k] = v; });
    r[gcol(pos)] = { id: 'r' + pos, kind: 'digit', expected: String(cols[pos].digit), optional: false, alt };
  }
  if (dec > 0) r[commaCol] = given('r_comma', ',');
  for (let pos = 0; pos < D; pos++) if (r[gcol(pos)]) order.push(r[gcol(pos)]);
  lines.push({ label: 'result', cells: r });
  return { width, lines, order, answer };
}
