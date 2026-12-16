/* Révizio — atelier de calcul : opérations posées en colonnes.
   Fonctions pures (aucun accès au DOM ni à `db`), `rng` injecté (défaut Math.random).
   genOp(op, p, rng) → Ex { op, p, terms: chaînes de chiffres (virgule « , » pour les décimaux), dec }
   solve(ex) → Grid { width, lines, order, answer } : la grille attendue (cases requises dans `order`, de droite à gauche). */
'use strict';

const CALC_OPS = ['add', 'sub', 'mul', 'div'], CALC_MAXP = 5, CALC_SERIES = 5, CALC_PASS = 4;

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
   need = emprunts minimum, none = aucun, chain = chaîne d'emprunt qui traverse un zéro de a.
   Emprunt écrit (3.40.1) : une colonne qui reçoit une dizaine (bin) et en prête une aussi vaut toujours 0 en haut (nouvelle valeur 9, un seul chiffre) :
   un chiffre non nul du haut ne prête donc jamais ET n'emprunte, et un emprunt tiré au hasard ne suit jamais directement un emprunt. */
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
    const want = !top && !none && (forced.has(pos) || (!chain && bin === 0 && calcCoin(rng)));
    const borrow = want ? canBorrow || !canKeep : !canKeep && canBorrow;
    let da, db;
    if (borrow) { db = calcInt(rng, Math.max(lb, la - bin + 1), hb); da = bin ? 0 : calcInt(rng, la, Math.min(ha, db + bin - 1)); } // reçoit ET prête : un 0 (devient 9)
    else { db = calcInt(rng, lb, Math.min(hb, ha - bin - s)); da = calcInt(rng, Math.max(la, db + bin + s), ha); }
    A.push(da); B.push(db); bin = borrow ? 1 : 0;
  }
  return [calcJoin(A, dec), calcJoin(B.slice(0, lenB), dec)];
}

/* Multiplication a × b : le multiplicande est construit chiffre par chiffre (de droite à gauche) en suivant la retenue de la ligne partielle
   où une retenue est voulue ; aucun tirage-filtre. Multiplicateur : chiffres des unités d'abord (B[0] = unités). */
function calcBuildMul(rng, p) {
  const dec = p === 5 ? calcInt(rng, 1, 2) : 0;
  let lenA, B;
  if (p === 1) { lenA = calcInt(rng, 2, 3); B = [calcInt(rng, 2, 4)]; } // ×2, ×3 ou ×4 : sans retenue, chiffres variés (×5 à ×9 ne laissaient que 0 et 1)
  else if (p === 2) { lenA = calcInt(rng, 3, 4); B = [calcInt(rng, 2, 9)]; }
  else if (p === 3) { lenA = calcInt(rng, 2, 3); B = [calcInt(rng, 1, 9), calcInt(rng, 1, 9)]; }
  else if (p === 4) { lenA = calcInt(rng, 3, 4); const K = calcInt(rng, 2, 3); B = [calcInt(rng, 0, 9)]; for (let i = 1; i < K; i++) B.push(calcInt(rng, i === K - 1 ? 1 : 0, 9)); }
  else { lenA = calcInt(rng, 1, 3) + dec; B = [calcInt(rng, 2, 9)]; }
  /* une retenue n'existe que si un chiffre du multiplicateur vaut ≥ 2 (11, 101, 110… ne peuvent donc pas être tirés en P3/P4) */
  if (p >= 3 && B.every(d => d < 2)) B[0] = 2;
  let line = -1;
  if (p >= 2 && p <= 4) { const c = B.map((d, k) => d >= 2 ? k : -1).filter(k => k >= 0); line = c[calcInt(rng, 0, c.length - 1)]; }
  const f = line >= 0 ? calcInt(rng, 0, lenA - 1) : -1, m = line >= 0 ? B[line] : B[0], A = [];
  let cin = 0;
  for (let pos = 0; pos < lenA; pos++) {
    let lo = (pos === lenA - 1 || (p === 5 && pos === 0)) ? 1 : 0;
    if (p === 1 && pos === lenA - 1) lo = 2; // le chiffre de tête est ≥ 2 (jamais un multiplicande fait que de 0 et de 1)
    const hi = p === 1 ? Math.floor(9 / m) : 9;
    if (pos === f) lo = Math.max(lo, Math.ceil((10 - cin) / m));
    const d = calcInt(rng, lo, hi); A.push(d); cin = Math.floor((d * m + cin) / 10);
  }
  return { terms: [calcJoin(A, dec), B.slice().reverse().join('')], dec };
}
/* nombre de colonnes à retenue, sur l'ensemble des produits partiels */
function calcMulCarries(a, b) {
  let n = 0;
  for (let k = 0; k < b.length; k++) { const m = calcCol(b, k); let c = 0; for (let i = 0; i < calcDigitsStr(a).length; i++) { c = Math.floor((calcCol(a, i) * m + c) / 10); if (c) n++; } }
  return n;
}
function calcOkMul(ex) {
  const t = ex.terms;
  if (!Array.isArray(t) || t.length !== 2 || !/^[1-9]\d*(,\d+)?$/.test(t[0]) || !/^[1-9]\d*$/.test(t[1])) return false;
  if (/,\d*0$/.test(t[0])) return false; // jamais de zéro décimal final (« 53,0 »)
  const [a, b] = t, ca = t[0].includes(',') ? a.length - a.indexOf(',') - 1 : 0;
  if (ca !== ex.dec) return false;
  const la = calcDigitsStr(a).length, lb = b.length, B = Number(b), n = calcMulCarries(a, b);
  switch (ex.p) {
    case 1: return ex.dec === 0 && calcIn(la, 2, 3) && lb === 1 && calcIn(B, 2, 4) && n === 0 && a[0] >= '2';
    case 2: return ex.dec === 0 && calcIn(la, 3, 4) && lb === 1 && B >= 2 && n >= 1;
    case 3: return ex.dec === 0 && calcIn(la, 2, 3) && lb === 2 && B >= 11 && B % 10 !== 0 && n >= 1;
    case 4: return ex.dec === 0 && calcIn(la, 3, 4) && calcIn(lb, 2, 3) && n >= 1;
    default: return calcIn(ex.dec, 1, 2) && calcIn(la - ex.dec, 1, 3) && lb === 1 && B >= 2;
  }
}

/* Division a ÷ b (quotient entier, reste) : on construit b, un quotient q aux propriétés du palier et un reste r (0 ≤ r < b), puis a = q·b + r.
   Aucun tirage-filtre : chaque borne est calculée pour que a ait le bon nombre de chiffres. Renvoie [dividende, diviseur] (chaînes). */
function calcBuildDiv(rng, p) {
  let b, q, r;
  if (p === 1) { // sans reste, aucun 0 dans le quotient
    b = calcInt(rng, 2, 9); r = 0;
    const nq = calcInt(rng, 1, 2);
    q = nq === 1 ? calcInt(rng, Math.max(1, Math.ceil(10 / b)), 9) : calcInt(rng, 1, 9) * 10 + calcInt(rng, 1, 9);
  } else if (p === 2) { // dividende à 3 chiffres, reste > 0
    b = calcInt(rng, 2, 9); r = calcInt(rng, 1, b - 1);
    q = calcInt(rng, Math.ceil((100 - r) / b), Math.floor((999 - r) / b));
  } else if (p === 3) { // quotient avec un 0 hors chiffre de tête
    b = calcInt(rng, 2, 9); r = calcCoin(rng) ? 0 : calcInt(rng, 1, b - 1);
    const lead4 = Math.floor((Math.floor((9999 - (b - 1)) / b) - 999) / 1000), nq = lead4 >= 1 ? calcInt(rng, 3, 4) : 3;
    const ds = [nq === 4 ? calcInt(rng, 1, lead4) : calcInt(rng, 1, 9)];
    for (let i = 1; i < nq; i++) ds.push(calcInt(rng, 0, 9));
    ds[calcInt(rng, 1, nq - 1)] = 0;
    q = Number(ds.join(''));
  } else if (p === 4) { // diviseur à 2 chiffres, quotient à 1 ou 2 chiffres
    b = calcInt(rng, 11, 99); r = calcCoin(rng) ? 0 : calcInt(rng, 1, b - 1);
    q = calcInt(rng, Math.ceil((100 - r) / b), Math.min(99, Math.floor((9999 - r) / b)));
  } else { // dividende à 4 ou 5 chiffres, quotient à 3 ou 4 chiffres
    b = calcInt(rng, 2, 99); r = calcCoin(rng) ? 0 : calcInt(rng, 1, b - 1);
    q = calcInt(rng, Math.max(100, Math.ceil((1000 - r) / b)), Math.min(9999, Math.floor((99999 - r) / b)));
  }
  return [String(q * b + r), String(b)];
}
function calcOkDiv(ex) {
  const t = ex.terms;
  if (!Array.isArray(t) || t.length !== 2 || ex.dec !== 0 || !/^[1-9]\d*$/.test(t[0]) || !/^[1-9]\d*$/.test(t[1])) return false;
  const a = Number(t[0]), b = Number(t[1]), q = Math.floor(a / b), r = a % b, la = t[0].length, lq = String(q).length;
  if (!Number.isSafeInteger(a) || b < 2 || a < b) return false;
  switch (ex.p) {
    case 1: return calcIn(b, 2, 9) && calcIn(la, 2, 3) && r === 0 && !String(q).includes('0');
    case 2: return calcIn(b, 2, 9) && la === 3 && r > 0;
    case 3: return calcIn(b, 2, 9) && calcIn(la, 3, 4) && String(q).slice(1).includes('0');
    case 4: return calcIn(b, 11, 99) && calcIn(la, 3, 4) && calcIn(lq, 1, 2);
    case 5: return calcIn(b, 2, 99) && calcIn(la, 4, 5) && calcIn(lq, 3, 4);
    default: return false;
  }
}

/* Compteurs calculés à partir de l'énoncé (validation du générateur). */
function calcStats(ex) {
  const L = Math.max(...ex.terms.map(t => calcDigitsStr(t).length));
  let n = 0, chain = false, clash = false;
  if (ex.op === 'add') { let c = 0; for (let i = 0; i < L; i++) { const s = ex.terms.reduce((a, t) => a + calcCol(t, i), 0) + c; c = Math.floor(s / 10); if (c) n++; } }
  else { let br = 0; for (let i = 0; i < L; i++) { if (br && calcCol(ex.terms[0], i) === 0) chain = true; const v = calcCol(ex.terms[0], i) - calcCol(ex.terms[1], i) - br; if (br && v < 0 && calcCol(ex.terms[0], i) !== 0) clash = true; br = v < 0 ? 1 : 0; if (br) n++; } }
  return { n, chain, clash, lens: ex.terms.map(t => calcDigitsStr(t).length), pos: ex.op !== 'sub' || Number(calcDigitsStr(ex.terms[0])) > Number(calcDigitsStr(ex.terms[1])) };
}
const calcIn = (n, lo, hi) => n >= lo && n <= hi;
/* l'énoncé respecte-t-il son palier ? */
function calcOk(ex) {
  if (ex.op === 'mul') return calcOkMul(ex);
  if (ex.op === 'div') return calcOkDiv(ex);
  const s = calcStats(ex), l = s.lens, I = l.map(x => x - ex.dec);
  if (!s.pos || ex.terms.some(t => !/^[1-9]\d*(,\d+)?$/.test(t))) return false;
  if (ex.op === 'sub' && s.clash) return false; // chiffre non nul qui prête et emprunte : sa nouvelle valeur aurait deux chiffres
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
  sub: [['789', '345'], ['592', '389'], ['5000', '1234'], ['83507', '25318'], ['58,3', '12,6']],
  mul: [['213', '3'], ['468', '7'], ['67', '48'], ['3478', '265'], ['12,45', '6']],
  div: [['96', '3'], ['487', '6'], ['8125', '4'], ['957', '28'], ['48392', '7']]
};
function calcFallback(op, p) { const t = CALC_FALLBACK[op][p - 1]; return { op, p, terms: t.slice(), dec: p === 5 ? (t[0].split(',')[1] || '').length : 0 }; }

function genOp(op, p, rng = Math.random) {
  if (!CALC_OPS.includes(op)) throw new RangeError('Opération inconnue : ' + op);
  if (!Number.isInteger(p) || p < 1 || p > CALC_MAXP) throw new RangeError('Palier hors 1..' + CALC_MAXP + ' : ' + p);
  for (let essai = 0; essai < 50; essai++) {
    let terms, dec = 0;
    if (op === 'mul') { const r = calcBuildMul(rng, p); terms = r.terms; dec = r.dec; }
    else if (op === 'div') terms = calcBuildDiv(rng, p);
    else if (op === 'add') {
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
  if (ex && ex.op === 'mul') return calcSolveMul(ex);
  if (ex && ex.op === 'div') return solveDiv(ex);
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
      cols.push({ pos, da, cin: carry, digit: v + 10 * out, cout: out, alt: { 'borrow-forgot': noBin < 0 ? noBin + 10 : noBin, ...(Math.abs(v) <= 9 ? { reversed: Math.abs(v) } : {}) } });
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
    /* Emprunt « comme à l'écrit » : nouvelle valeur du chiffre qui prête (au-dessus, `bn`, 1 chiffre) puis « 1 à côté » du chiffre du haut qui emprunte (`bt`, rendu dans la cellule de ce chiffre).
       Un chiffre non nul qui prête ET emprunte (exercice que le générateur ne tire pas) n'a pas de valeur à un chiffre : case attendue vide. */
    const n = blank(), t = blank();
    for (let pos = 1; pos < D; pos++) {
      const c = cols[pos], now = c.da + 10 * c.cout - 1, ok = c.cin === 1 && now >= 0 && now <= 9;
      n[gcol(pos)] = { id: 'bn' + pos, kind: 'borrow-new', expected: ok ? String(now) : '', optional: true, alt: ok ? { 'borrow-same': String(c.da) } : {} };
    }
    for (let pos = 0; pos < D - 1; pos++) t[gcol(pos)] = optCell('bt' + pos, 'borrow-ten', cols[pos].cout ? '1' : '');
    lines.push({ label: 'borrow-new', cells: n }, { label: 'borrow-ten', cells: t });
  }
  terms.forEach((t, k) => {
    const c = blank(), ds = calcDigitsStr(t);
    for (let pos = 0; pos < ds.length; pos++) c[gcol(pos)] = given('t' + k + '_' + pos, ds[ds.length - 1 - pos]);
    if (dec > 0) c[commaCol] = given('t' + k + '_comma', ',');
    if (k === terms.length - 1) c[0] = given('op', add ? '+' : '−');
    lines.push({ label: 'term', cells: c });
  });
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

/* ---------- Grille attendue : multiplication ---------- */
/* Cases : lignes `carry` (une par chiffre du multiplicateur, retenues facultatives du produit partiel), `term` ×2, `partial` (de droite à gauche,
   la ligne de rang k ≥ 1 commence par k zéros de décalage requis), puis, si plusieurs lignes partielles, `carry` de la somme et `result`.
   Avec un seul chiffre au multiplicateur la ligne partielle EST le résultat (pas de ligne `result`).
   Décimaux : tout se calcule sur les entiers ; ligne `comma` (cases kind 'comma' ids cs1…, une par intervalle entre deux chiffres du résultat ;
   cs<k> = k chiffres après la virgule) et Grid.comma = { after: nombre de décimales } ; le bon intervalle est la dernière case de `order`. */
function calcSolveMul(ex) {
  const dec = ex.dec || 0, t = ex.terms;
  if (!Array.isArray(t) || t.length !== 2 || String(t[1]).includes(',')) throw new RangeError('Multiplication : deux termes, multiplicateur entier');
  const A = calcDigitsStr(t[0]), B = String(t[1]), n = A.length, K = B.length, val = x => Number(calcDigitsStr(x));
  const prod = val(t[0]) * val(B);
  /* produits partiels : chiffres du rang le plus faible au plus fort */
  const parts = [];
  for (let k = 0; k < K; k++) {
    const m = calcCol(B, k), cols = []; let c = 0;
    for (let i = 0; i < n; i++) { const a = calcCol(A, i), v = a * m + c; cols.push({ a, m, cin: c, digit: v % 10, cout: Math.floor(v / 10) }); c = Math.floor(v / 10); }
    const digits = cols.map(x => x.digit);
    if (c > 0) digits.push(c);
    parts.push({ k, m, cols, digits });
  }
  /* somme des lignes décalées */
  const rowLen = Math.max(...parts.map(q => q.digits.length + q.k));
  const sums = []; let carry = 0;
  if (K > 1) for (let pos = 0; pos < rowLen || carry > 0; pos++) {
    const sum = parts.reduce((s, q) => s + (pos >= q.k && pos - q.k < q.digits.length ? q.digits[pos - q.k] : 0), 0), S = sum + carry;
    sums.push({ pos, sum, cin: carry, digit: S % 10, cout: Math.floor(S / 10) }); carry = Math.floor(S / 10);
  }
  const resDigits = K > 1 ? sums.map(x => x.digit) : parts[0].digits;
  if (Number(resDigits.slice().reverse().join('')) !== prod) throw new Error('Multiplication : grille incohérente');
  const R = resDigits.length, D = Math.max(n, K, rowLen, R), width = 1 + D, gcol = pos => width - 1 - pos;
  const answer = (s => dec ? s.slice(0, -dec) + ',' + s.slice(-dec) : s)(String(prod).padStart(dec + 1, '0'));
  if (dec > 0 && R <= dec) throw new RangeError('Multiplication : résultat trop court pour la virgule');
  const blank = () => Array(width).fill(null);
  const given = (id, ch) => ({ id, kind: 'given', expected: String(ch), optional: false, alt: {} });
  const optCell = (id, expected) => ({ id, kind: 'carry', expected, optional: true, alt: {} });
  const cleanAlt = (expected, cand) => { const out = {}, seen = new Set([String(expected)]); for (const key of Object.keys(cand)) { const v = String(cand[key]); if (/^\d$/.test(v) && !seen.has(v)) { seen.add(v); out[key] = v; } } return out; };
  const lines = [];
  parts.forEach(q => { const c = blank(); for (let pos = 1; pos < n; pos++) c[gcol(pos)] = optCell('mc' + q.k + '_' + pos, q.cols[pos - 1].cout ? String(q.cols[pos - 1].cout) : ''); lines.push({ label: 'carry', cells: c }); });
  const ta = blank(), tb = blank();
  for (let pos = 0; pos < n; pos++) ta[gcol(pos)] = given('t0_' + pos, A[n - 1 - pos]);
  for (let pos = 0; pos < K; pos++) tb[gcol(pos)] = given('t1_' + pos, B[K - 1 - pos]);
  tb[0] = given('op', '×');
  lines.push({ label: 'term', cells: ta }, { label: 'term', cells: tb });
  const order = [], partLines = [];
  parts.forEach(q => {
    const c = blank(), units = q.digits[0];
    for (let j = 0; j < q.k; j++) c[gcol(j)] = { id: 'p' + q.k + '_' + j, kind: 'digit', expected: '0', optional: false, alt: j === 0 ? cleanAlt('0', { 'shift-zero': q.m === 0 ? '' : units }) : {} };
    q.digits.forEach((d, i) => {
      const x = q.cols[i], alt = {};
      if (x) {
        const forgot = x.cin > 0 ? (x.a * x.m) % 10 : -1;
        let table = -1;
        for (const off of [1, 9, 2, 8, 3, 7, 4, 6, 5]) { const v = ((x.a + off) * x.m + x.cin) % 10; if (v !== d && v !== forgot) { table = v; break; } }
        for (let v = 0; table < 0 && v < 10; v++) if (v !== d && v !== forgot) table = v;
        Object.assign(alt, cleanAlt(d, { table, 'carry-forgot-mul': forgot }));
      }
      c[gcol(q.k + i)] = { id: 'p' + q.k + '_' + (q.k + i), kind: 'digit', expected: String(d), optional: false, alt };
    });
    partLines.push(c); lines.push({ label: 'partial', cells: c });
    for (let pos = 0; pos < width; pos++) if (c[gcol(pos)]) order.push(c[gcol(pos)]);
  });
  if (K > 1) {
    const fc = blank();
    for (let pos = 1; pos < R; pos++) fc[gcol(pos)] = optCell('fc' + pos, sums[pos - 1].cout ? String(sums[pos - 1].cout) : '');
    lines.push({ label: 'carry', cells: fc });
    const r = blank();
    sums.forEach(x => {
      const alt = x.cin > 0 && x.sum > 0 ? cleanAlt(x.digit, { 'carry-forgot': x.sum % 10, 'carry-doubled': (x.sum + 2 * x.cin) % 10 }) : {};
      r[gcol(x.pos)] = { id: 'r' + x.pos, kind: 'digit', expected: String(x.digit), optional: false, alt };
    });
    lines.push({ label: 'result', cells: r });
    for (let pos = 0; pos < R; pos++) order.push(r[gcol(pos)]);
  }
  const grid = { width, lines, order, answer };
  if (dec > 0) {
    const cs = blank();
    for (let k = 1; k < R; k++) cs[gcol(k)] = { id: 'cs' + k, kind: 'comma', expected: k === dec ? ',' : '', optional: false, alt: {} };
    lines.push({ label: 'comma', cells: cs });
    order.push(cs[gcol(dec)]);
    grid.comma = { after: dec };
  }
  return grid;
}

/* ---------- Grille attendue : division posée (potence) ---------- */
/* Colonnes : le dividende occupe les colonnes 0…nd-1 (chiffre d'indice i depuis la gauche = colonne i) ; `sep` = nd = première colonne à droite du trait vertical ;
   diviseur (donné) et quotient (cases `q<k>`, tous visibles au départ) commencent en colonne `sep`. width = nd + max(nb, nq).
   Étape k (un chiffre du quotient) : le nombre à diviser `cur` se termine à la colonne e = s-1+k (s = longueur du premier dividende partiel, le plus petit préfixe ≥ diviseur).
   Chiffre du quotient 0 (cur < diviseur, jamais à l'étape 0) : ni ligne produit ni ligne différence ; le chiffre abaissé suivant se colle au nombre affiché.
   Produit `p<k>_<pos>` et différence `d<k>_<pos>` (pos 0 = unités) sont alignés à droite sur la colonne e ; la différence a exactement les chiffres de sa valeur (0 → une case).
   Chiffre abaissé `g<j>` (donné) = chiffre du dividende d'indice s+j, abaissé après l'étape j, écrit sur la ligne de la dernière différence ; jamais un zéro de tête
   (nombre affiché 0 puis 0 abaissé : aucune case). `after` : id de la case d'`order` qui doit être juste/révélée pour que la case apparaisse (null = visible au départ). */
function solveDiv(ex) {
  const t = ex && ex.terms;
  if (!Array.isArray(t) || t.length !== 2 || ex.dec || !t.every(x => /^[1-9]\d*$/.test(String(x)))) throw new RangeError('Division : deux entiers sans zéro de tête ni virgule');
  const A = String(t[0]), B = String(t[1]), a = Number(A), b = Number(B);
  if (a < b) throw new RangeError('Division : dividende inférieur au diviseur');
  const nd = A.length, nb = B.length;
  let s = 1; while (Number(A.slice(0, s)) < b) s++;
  const nq = nd - s + 1, sep = nd, width = nd + Math.max(nb, nq);
  const blank = () => Array(width).fill(null);
  const mk = (id, kind, expected, alt, after) => ({ id, kind, expected: String(expected), optional: false, alt: alt || {}, after: after === undefined ? null : after });
  const cleanAlt = (expected, cand) => { const out = {}, seen = new Set([String(expected)]); for (const key of Object.keys(cand)) { const v = String(cand[key]); if (/^\d$/.test(v) && !seen.has(v)) { seen.add(v); out[key] = v; } } return out; };
  const range = (lo, hi) => { const r = []; for (let d = lo; d <= hi; d++) r.push(String(d)); return r; };
  /* étapes */
  const steps = []; let cur = Number(A.slice(0, s));
  for (let k = 0; k < nq; k++) {
    const qd = Math.floor(cur / b), prod = qd * b, rem = cur - prod;
    steps.push({ k, cur, qd, prod, rem, e: s - 1 + k });
    if (k < nq - 1) cur = rem * 10 + Number(A[s + k]);
  }
  const quotient = steps.map(x => x.qd).join(''), last = steps[nq - 1];
  if (Number(quotient) !== Math.floor(a / b) || last.rem !== a % b) throw new Error('Division : grille incohérente');
  /* lignes de tête */
  const dl = blank();
  for (let i = 0; i < nd; i++) dl[i] = mk('t0_' + (nd - 1 - i), 'given', A[i]);
  for (let i = 0; i < nb; i++) dl[sep + i] = mk('t1_' + (nb - 1 - i), 'given', B[i]);
  const ql = blank(), qCells = steps.map(x => {
    const alt = x.qd === 0 ? { 'zero-forgot': range(1, 9) } : { ...(x.qd < 9 ? { 'quotient-too-big': range(x.qd + 1, 9) } : {}), 'quotient-too-small': range(0, x.qd - 1) };
    return (ql[sep + x.k] = mk('q' + x.k, 'qdigit', x.qd, alt));
  });
  const lines = [{ label: 'dividend', cells: dl }, { label: 'quotient', cells: ql }], order = [], remLines = {}, lastId = [];
  let prev = null;
  const push = (c, line, col) => { c.after = prev; prev = c.id; line[col] = c; order.push(c); };
  steps.forEach(x => {
    const { k, qd, prod, rem, e } = x;
    order.push(qCells[k]); prev = qCells[k].id;
    if (qd > 0) {
      const pl = blank(), rl = blank(), cs = String(x.cur), ps = String(prod), pcols = []; let c = 0;
      for (let i = 0; i < nb; i++) { const m = calcCol(B, i), v = m * qd + c; pcols.push({ a: m, cin: c, digit: v % 10 }); c = Math.floor(v / 10); }
      const pd = pcols.map(y => y.digit); if (c > 0) pd.push(c);
      if (pd.slice().reverse().join('') !== ps) throw new Error('Division : produit incohérent');
      pd.forEach((d, pos) => {
        const y = pcols[pos], alt = {};
        if (y) {
          const forgot = y.cin > 0 ? (y.a * qd) % 10 : -1; let table = -1;
          for (const off of [1, 9, 2, 8, 3, 7, 4, 6, 5]) { const v = ((y.a + off) * qd + y.cin) % 10; if (v !== d && v !== forgot) { table = v; break; } }
          for (let v = 0; table < 0 && v < 10; v++) if (v !== d && v !== forgot) table = v;
          Object.assign(alt, cleanAlt(d, { table, 'carry-forgot-mul': forgot }));
        }
        push(mk('p' + k + '_' + pos, 'digit', d, alt), pl, e - pos);
      });
      const rs = String(rem); let bor = 0; const rd = [];
      for (let pos = 0; pos < rs.length; pos++) {
        const da = calcCol(cs, pos), db = calcCol(ps, pos), v = da - db - bor, out = v < 0 ? 1 : 0, noBin = da - db;
        rd.push(v + 10 * out); bor = out;
        push(mk('d' + k + '_' + pos, 'digit', v + 10 * out, cleanAlt(v + 10 * out, { 'borrow-forgot': noBin < 0 ? noBin + 10 : noBin, ...(Math.abs(v) <= 9 ? { reversed: Math.abs(v) } : {}) })), rl, e - pos);
      }
      if (rd.slice().reverse().join('') !== rs) throw new Error('Division : différence incohérente');
      lines.push({ label: 'product' + k, cells: pl, sign: '\u2212' }, { label: 'remainder' + k, cells: rl }); // `sign` : « − » dessiné dans la gouttière (donnée d'affichage, ni case ni identifiant)
      remLines[k] = rl;
    }
    lastId[k] = prev;
  });
  /* chiffres abaissés, collés à la ligne de la dernière différence */
  let hold = 0;
  steps.forEach(x => {
    if (x.qd > 0) hold = x.k;
    if (x.k < nq - 1 && x.rem * 10 + Number(A[s + x.k]) !== 0) remLines[hold][s + x.k] = mk('g' + x.k, 'given', A[s + x.k], {}, lastId[x.k]);
  });
  return { width, lines, order, answer: quotient, rest: String(last.rem), layout: 'div', div: { nd, nb, nq, sep } };
}

/* ---------- Déroulé d'un exercice et diagnostics ---------- */
/* Messages nommés : jamais la bonne valeur (ni aucun chiffre). */
const CALC_MSG = {
  'carry-forgot': 'Tu as oublié d’ajouter la retenue de la colonne précédente.',
  'carry-doubled': 'La retenue semble ajoutée deux fois, ou mal reportée.',
  'borrow-forgot': 'Tu as oublié de rendre l’emprunt à la colonne suivante.',
  'borrow-same': 'Tu as barré le chiffre : écris ce qu’il vaut maintenant, une dizaine de moins.',
  'reversed': 'Dans une soustraction on calcule toujours le chiffre du haut moins celui du bas. Si le haut est plus petit, il faut emprunter.',
  'table': 'Revois ta table de multiplication pour cette colonne.',
  'carry-forgot-mul': 'Tu as oublié d’ajouter la retenue de la multiplication.',
  'shift-zero': 'N’oublie pas le zéro de décalage sur cette ligne.',
  'shift-column': 'Ce chiffre n’est pas dans la bonne colonne : vérifie le décalage de la ligne.',
  'comma': 'La virgule n’est pas à la bonne place : compte les chiffres après la virgule dans l’énoncé.',
  'quotient-too-big': 'Ce chiffre est trop grand : son produit dépasse le nombre à diviser.',
  'quotient-too-small': 'Ce chiffre est trop petit : il reste encore assez pour le diviseur.',
  'zero-forgot': 'Le nombre à diviser est plus petit que le diviseur : il n’y a pas de quoi le diviser. Quel chiffre écris-tu au quotient dans ce cas ?',
  'sub-wrong': 'Revois ta soustraction pour cette colonne.',
  'generic': 'Revérifie cette colonne.'
};

/* clé de `cell.alt` dont la valeur égale `typed` (valeur chaîne, ou tableau de chaînes dont l'une égale `typed`), sinon 'generic' */
function diagnose(cell, typed) {
  const alt = (cell && cell.alt) || {}, v = String(typed);
  for (const k of Object.keys(alt)) { const a = alt[k]; if (Array.isArray(a) ? a.some(x => String(x) === v) : String(a) === v) return k; }
  return 'generic';
}

/* Run : les cases requises sont `grid.order` (une à une, de droite à gauche) ; les cases facultatives (retenues) se remplissent par `typeOptional`.
   Chaque case (hors virgule) porte `value` (dernier chiffre posé ou valeur révélée) et `state` ('ok' | 'wrong' | 'revealed') ; `state(cellId)` donne la même
   information pour toute case, y compris la virgule ('comma') : { status: 'pending'|'ok'|'wrong'|'revealed', value }.
   Étape finale P5 (position de la virgule) : `active()` et les `cell` des résultats renvoient un objet NEUTRE { id: 'comma', kind: 'comma-choice', slots }
   (slots = nombre de positions proposées, tapées 1…slots) sans `expected` ni indice de la bonne position : l'écran ne doit surligner ni rendre
   aucune case de la ligne `comma` d'après la grille. La case réelle de la grille n'est jamais modifiée.
   Division (`layout:'div'`) : `active()` et les `cell` des résultats sont aussi NEUTRES { id, kind } (ni `expected`, ni `alt`, ni `after`) ;
   `visible(cellId)` = vrai si la case n'a pas de `after` ou si la case `after` est ok/revealed (toujours vrai pour +, −, ×) ; l'écran ne dessine que d'après `visible()`. */
function createRun(ex) {
  const grid = solve(ex), order = grid.order, errors = [], flagged = new Set(), tries = {}, st = {};
  const optional = {};
  grid.lines.forEach(l => l.cells.forEach(c => { if (c && c.optional) optional[c.id] = c; }));
  const slots = grid.comma ? grid.lines.filter(l => l.label === 'comma').reduce((n, l) => n + l.cells.filter(Boolean).length, 0) : 0;
  let idx = 0;
  const isDigit = d => typeof d === 'string' && /^\d$/.test(d);
  const isComma = c => c.kind === 'comma';
  const expectedOf = c => isComma(c) ? String(grid.comma.after) : c.expected;
  const isDiv = grid.layout === 'div';
  const byId = {}; if (isDiv) grid.lines.forEach(l => l.cells.forEach(c => { if (c) byId[c.id] = c; }));
  const view = c => isComma(c) ? { id: 'comma', kind: 'comma-choice', slots } : isDiv ? { id: c.id, kind: c.kind } : c;
  const codeOf = (c, digit) => { const code = isComma(c) ? 'comma' : diagnose(c, digit); return isDiv && code === 'generic' && /^d\d/.test(c.id) ? 'sub-wrong' : code; };
  const flag = (c, code) => { if (!flagged.has(c.id)) { flagged.add(c.id); errors.push({ cellId: isComma(c) ? 'comma' : c.id, code }); } };
  const mark = (c, status, value) => { st[isComma(c) ? 'comma' : c.id] = { status, value }; if (!isComma(c)) { c.state = status; c.value = value; } };
  const wrongRes = (c, code) => ({ status: 'wrong', code, msg: CALC_MSG[code] || CALC_MSG.generic, cell: view(c) });
  const run = {
    grid,
    active: () => idx < order.length ? view(order[idx]) : null,
    done: () => idx >= order.length,
    visible(cellId) {
      if (!isDiv) return true;
      const c = byId[cellId]; if (!c) return false;
      if (c.after === null || c.after === undefined) return true;
      const s = st[c.after]; return !!s && (s.status === 'ok' || s.status === 'revealed');
    },
    state: id => { const s = st[id]; return s ? { status: s.status, value: s.value } : { status: 'pending', value: '' }; },
    type(digit) {
      if (run.done() || !isDigit(digit)) return { status: 'ignored' };
      const c = order[idx], want = expectedOf(c);
      if (digit === want) { mark(c, 'ok', digit); idx++; return { status: run.done() ? 'done' : 'ok', cell: view(c) }; }
      const code = codeOf(c, digit);
      flag(c, code);
      tries[c.id] = (tries[c.id] || 0) + 1;
      if (tries[c.id] >= 2) { mark(c, 'revealed', want); idx++; return { status: 'revealed', code, msg: CALC_MSG[code] || CALC_MSG.generic, cell: view(c) }; }
      mark(c, 'wrong', digit);
      return wrongRes(c, code);
    },
    typeOptional(cellId, digit) {
      const c = optional[cellId];
      if (run.done() || !c || !isDigit(digit)) return { status: 'ignored' };
      if (digit === c.expected) { mark(c, 'ok', digit); return { status: 'ok', cell: c }; }
      const code = diagnose(c, digit);
      flag(c, code); mark(c, 'wrong', digit);
      return wrongRes(c, code);
    },
    result: () => ({ ok: run.done() && errors.length === 0, errors: errors.map(e => ({ cellId: e.cellId, code: e.code })) })
  };
  return run;
}

/* ---------- État : maîtrise et paliers (seule section qui lit `db`) ----------
   db.activity.calc[op] = { p, r, done, m? } ; absent = { p: 1, r: [], done: 0 }.
   « Maîtrisé » = palier 5 validé : p reste 5 et `m: true` est mémorisé (champ facultatif, normalisé dans migrate, fusionné dans applyBackup).
   `t: { p, r }` (facultatif, 3.44.3) = série d'essai libre en cours à un palier p > p débloqué ; réussie, elle débloque ce palier (voir calcFinish et core.js, normTrial/trialStep). */
function calcCheckOp(op) { if (!CALC_OPS.includes(op)) throw new RangeError('Opération inconnue : ' + op); }
function calcState(op) {
  calcCheckOp(op);
  const c = db.activity && db.activity.calc && db.activity.calc[op];
  if (!c) return { p: 1, r: [], done: 0, mastered: false };
  const p = Number.isInteger(c.p) ? Math.min(CALC_MAXP, Math.max(1, c.p)) : 1, t = normTrial(c, p, CALC_MAXP, CALC_SERIES - 1);
  const st = { p, r: Array.isArray(c.r) ? c.r.filter(x => x === 0 || x === 1).slice(0, CALC_SERIES) : [], done: Number.isInteger(c.done) && c.done > 0 ? c.done : 0, mastered: p === CALC_MAXP && c.m === true };
  if (t) st.t = t; // essai libre en cours { p, r } (p > palier débloqué) ; absent sinon
  return st;
}
/* Un exercice terminé au palier `p` (ok = réussi sans aucune case fausse). Tout palier 1..5 est jouable : au-dessus du palier débloqué, c'est un « essai libre ». Retourne { series, p, r, t } avec p/r après coup ; t = résultats de la série d'essai libre au palier joué (vide hors essai libre ou une fois la série finie).
   Essai libre (p > palier débloqué) : le résultat s'ajoute à t ; série d'essai de CALC_SERIES réussie (≥ CALC_PASS) : series 'passed', palier p validé → p + 1 débloqué (ou maîtrisé si p est le dernier), r repart à [] ;
   ratée : series 'failed', t supprimé, rien d'autre ne change ; en cours : 'continue'. Rejouer un palier plus bas ne touche ni r, ni p, ni t. */
function calcFinish(op, p, ok) {
  calcCheckOp(op);
  const cur = calcState(op);
  if (!Number.isInteger(p) || p < 1 || p > CALC_MAXP) throw new RangeError('Palier hors 1..' + CALC_MAXP + ' : ' + p);
  ok = !!ok;
  onQuizAnswered(ok); markActivity(); // XP quizOk si réussi ; l'effort compte pour l'objectif du jour et la série
  if (!db.activity.calc || typeof db.activity.calc !== 'object' || Array.isArray(db.activity.calc)) db.activity.calc = {};
  const next = { p: cur.p, r: cur.r.slice(), done: cur.done + 1 };
  if (cur.mastered) next.m = true;
  if (cur.t) next.t = { p: cur.t.p, r: cur.t.r.slice() };
  let series = 'continue';
  if (p === cur.p) {
    next.r.push(ok ? 1 : 0);
    if (next.r.length >= CALC_SERIES) {
      const good = next.r.reduce((a, b) => a + b, 0);
      next.r = [];
      if (good >= CALC_PASS) { series = 'passed'; if (cur.p >= CALC_MAXP) next.m = true; else next.p = cur.p + 1; } else series = 'failed';
    }
  } else if (p > cur.p) { // essai libre : la série d'essai réussie débloque ce palier
    series = trialStep(cur, next, p, ok, CALC_SERIES, CALC_PASS);
    if (series === 'passed') { next.r = []; if (p >= CALC_MAXP) { next.p = CALC_MAXP; next.m = true; } else next.p = p + 1; }
  } // palier plus bas (rejeu) : la série, le palier, `m` et `t` ne bougent pas, seul `done` avance
  if (next.t && next.t.p <= next.p) delete next.t; // essai devenu sans objet (palier désormais débloqué)
  db.activity.calc[op] = next;
  save();
  return { series, p: next.p, r: next.r.slice(), t: next.t && next.t.p === p ? next.t.r.slice() : [] };
}
