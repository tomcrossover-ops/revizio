/* Atelier de calcul : générateur de divisions posées (5 paliers). Propriétés vérifiées indépendamment de calc.js (arithmétique en entiers). */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const { genOp, calcBuildDiv, calcOk, CALC_FALLBACK, CALC_OPS } = T;
  const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const N = 1000, len = x => String(x).length;
  /* propriétés par palier, écrites ici (et non reprises de calcOk) */
  const props = {
    1: (a, b, q, r) => b >= 2 && b <= 9 && len(a) >= 2 && len(a) <= 3 && r === 0 && !String(q).includes('0'),
    2: (a, b, q, r) => b >= 2 && b <= 9 && len(a) === 3 && r > 0,
    3: (a, b, q, r) => b >= 2 && b <= 9 && len(a) >= 3 && len(a) <= 4 && String(q).slice(1).includes('0'),
    4: (a, b, q, r) => b >= 11 && b <= 99 && len(a) >= 3 && len(a) <= 4 && len(q) >= 1 && len(q) <= 2,
    5: (a, b, q, r) => b >= 2 && b <= 99 && len(a) >= 4 && len(a) <= 5 && len(q) >= 3 && len(q) <= 4
  };
  const sources = { 'graine A': lcg(12345), 'graine B': lcg(987654321), 'rng = 0': () => 0, 'rng = 0,999999': () => 0.999999, 'rng = 0,5': () => 0.5, 'rng = 0,25': () => 0.25, 'rng = 1': () => 1, 'rng = NaN': () => NaN };
  check('CALC_OPS = add, sub, mul, div', JSON.stringify(CALC_OPS) === '["add","sub","mul","div"]', JSON.stringify(CALC_OPS));
  for (let p = 1; p <= 5; p++) {
    let bad = '', big = 0, nSeed = 0, nOk = 0, nDirect = 0, restZero = 0, restPos = 0, qEnd0 = 0;
    for (const [name, mk] of Object.entries(sources)) {
      const rng = mk, runs = /graine/.test(name) ? N : 50;
      for (let i = 0; i < runs && !bad; i++) {
        const ex = genOp('div', p, rng), [A, B] = ex.terms, a = Number(A), b = Number(B), q = Math.floor(a / b), r = a - q * b;
        const shape = ex.op === 'div' && ex.p === p && ex.dec === 0 && Array.isArray(ex.terms) && ex.terms.length === 2 && ex.terms.every(t => /^[1-9]\d*$/.test(t));
        if (!shape) bad = name + ' forme : ' + JSON.stringify(ex);
        else if (!calcOk(ex)) bad = name + ' calcOk faux : ' + A + '/' + B;
        else if (!props[p](a, b, q, r)) bad = name + ' propriété P' + p + ' : ' + A + ' ÷ ' + B + ' = ' + q + ' reste ' + r;
        else if (a < b) bad = name + ' dividende < diviseur : ' + A + '/' + B;
        else if (q * b + r !== a || r < 0 || r >= b) bad = name + ' q·b+r : ' + A + '/' + B;
        else {
          if (/graine/.test(name)) { nSeed++; if (b >= 11) big++; }
          nOk++; r === 0 ? restZero++ : restPos++; if (String(q).endsWith('0')) qEnd0++;
          // le générateur lui-même (hors repli) tient le palier : aucun tirage-filtre
          const [A2, B2] = calcBuildDiv(rng, p); if (calcOk({ op: 'div', p, terms: [A2, B2], dec: 0 })) nDirect++; else bad = name + ' calcBuildDiv direct hors palier : ' + A2 + '/' + B2;
        }
      }
    }
    check('P' + p + ' : ' + nOk + ' tirages (graines + rng dégénérés) respectent le palier, q·b + r = a, r < b', !bad && nOk === 2 * N + 6 * 50, bad || nOk);
    check('P' + p + ' : calcBuildDiv direct (sans repli ni filtre) toujours dans le palier', nDirect === nOk, nDirect + '/' + nOk);
    if (p >= 2 && p !== 1) check('P' + p + ' : variété (restes nuls ou non selon le palier)', p === 2 ? restZero === 0 && restPos > 0 : (p === 3 || p >= 4 ? restPos > 0 : true), restZero + '/' + restPos);
    if (p === 1) check('P1 : tous les restes nuls', restPos === 0 && restZero > 0);
    if (p === 4 || p === 5 || p === 3) check('P' + p + ' : restes nuls et non nuls tous deux tirés', restZero > 0 && restPos > 0, restZero + '/' + restPos);
    if (p === 5) check('P5 : diviseurs à 2 chiffres tirés (≥ 1/3 des tirages à graine), pas seulement 1 chiffre', big * 3 >= nSeed && big > 0, big + '/' + nSeed);
    if (p === 5 || p === 3) check('P' + p + ' : quotients finissant par 0 tirés', qEnd0 > 0, qEnd0);
    // repli déterministe
    const fb = CALC_FALLBACK.div[p - 1], fex = { op: 'div', p, terms: fb, dec: 0 };
    check('P' + p + ' : repli ' + fb.join(' ÷ ') + ' respecte calcOk et le palier', calcOk(fex) && props[p](Number(fb[0]), Number(fb[1]), Math.floor(fb[0] / fb[1]), fb[0] % fb[1]));
  }
  check('replis exacts', JSON.stringify(CALC_FALLBACK.div) === JSON.stringify([['96', '3'], ['487', '6'], ['8125', '4'], ['957', '28'], ['48392', '7']]), JSON.stringify(CALC_FALLBACK.div));
  // tirage un peu varié (le générateur n'est pas figé)
  const seen = new Set(); const g = lcg(7); for (let i = 0; i < 200; i++) seen.add(genOp('div', 4, g).terms.join('/'));
  check('P4 : énoncés variés (> 100 distincts sur 200)', seen.size > 100, seen.size);
  // calcOk refuse les énoncés hors palier (dont ceux qui ignorent le reste)
  const bad = (p, A, B, why) => check('calcOk refuse : ' + why, calcOk({ op: 'div', p, terms: [A, B], dec: 0 }) === false);
  bad(1, '97', '3', 'P1 avec reste'); bad(1, '504', '5', 'P1 avec 0 au quotient'); bad(1, '96', '12', 'P1 diviseur à 2 chiffres');
  bad(2, '486', '6', 'P2 sans reste'); bad(2, '87', '6', 'P2 dividende à 2 chiffres');
  bad(3, '487', '6', 'P3 sans 0 au quotient'); bad(3, '100', '1', 'P3 diviseur 1');
  bad(4, '957', '8', 'P4 diviseur à 1 chiffre'); bad(4, '9999', '11', 'P4 quotient à 3 chiffres');
  bad(5, '957', '28', 'P5 dividende à 3 chiffres'); bad(5, '99999', '2', 'P5 quotient à 5 chiffres'); bad(5, '1000', '99', 'P5 quotient à 2 chiffres');
  bad(2, '05', '3', 'zéro de tête'); bad(2, '5', '6', 'dividende < diviseur'); bad(2, '487', '06', 'diviseur avec zéro de tête');
  check('calcOk accepte : 504 ÷ 5 (P3), 1250 ÷ 5 (P3), 957 ÷ 28 (P4)', calcOk({ op: 'div', p: 3, terms: ['504', '5'], dec: 0 }) && calcOk({ op: 'div', p: 3, terms: ['1250', '5'], dec: 0 }) && calcOk({ op: 'div', p: 4, terms: ['957', '28'], dec: 0 }));
  check('calcOk : dec ≠ 0 refusé', calcOk({ op: 'div', p: 2, terms: ['487', '6'], dec: 1 }) === false);
  // erreurs
  const thr = (f, why) => { let e = null; try { f(); } catch (x) { e = x; } check(why + ' → RangeError', e && e.name === 'RangeError', e && e.name); };
  thr(() => genOp('div', 0, lcg(1)), 'genOp(div, palier 0)'); thr(() => genOp('div', 6, lcg(1)), 'genOp(div, palier 6)');
  thr(() => genOp('pow', 1, lcg(1)), 'genOp opération inconnue'); thr(() => genOp('div', 1.5, lcg(1)), 'genOp(div, palier 1,5)');
  // +, −, × inchangés
  for (const op of ['add', 'sub', 'mul']) { let ok = true; for (let p = 1; p <= 5; p++) { const e = genOp(op, p, lcg(p)); ok = ok && e.op === op && calcOk(e); } check(op + ' : toujours généré conforme', ok); }
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})();
