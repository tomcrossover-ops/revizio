/* Atelier de calcul : multiplication posée (calc.js) — produits partiels, zéros de décalage, décimaux.
   Les aides de ce fichier (LCG, retenues, arithmétique en entiers) sont écrites ici, indépendamment de calc.js. */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const { genOp, solve } = T;

  /* ---- aides du test ---- */
  const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const digs = t => t.replace(',', '');
  const val = t => Number(digs(t));
  const fmt = (n, dec) => { const s = String(n).padStart(dec + 1, '0'); return dec ? s.slice(0, -dec) + ',' + s.slice(-dec) : s; };
  const inR = (n, lo, hi) => n >= lo && n <= hi;
  const shapeOk = ex => Array.isArray(ex.terms) && ex.terms.length === 2 && /^[1-9]\d*(,\d+)?$/.test(ex.terms[0]) && /^[1-9]\d*$/.test(ex.terms[1]) && !/,\d*0$/.test(ex.terms[0])
    && (ex.dec ? ex.terms[0].length - ex.terms[0].indexOf(',') - 1 === ex.dec : !ex.terms[0].includes(','));
  /* retenues de tous les produits partiels, chiffre du multiplicateur par chiffre */
  const carriesOf = (a, b) => {
    let n = 0;
    for (const d of digs(b).split('').map(Number)) { let c = 0; for (const x of digs(a).split('').reverse().map(Number)) { const t = x * d + c; c = (t - (t % 10)) / 10; if (c > 0) n++; } }
    return n;
  };

  const props = (p, ex) => {
    if (!ex || ex.op !== 'mul' || ex.p !== p || !Number.isInteger(ex.dec)) return 'forme';
    if (!shapeOk(ex)) return 'chiffres mal formés ' + ex.terms;
    const [a, b] = ex.terms, la = digs(a).length, lb = b.length, B = Number(b), c = carriesOf(a, b);
    const tag = 'P' + p + ' ' + a + '×' + b + ' c=' + c;
    if (p === 1) return ex.dec === 0 && inR(la, 2, 3) && lb === 1 && inR(B, 2, 4) && c === 0 && digs(a).split('').some(d => Number(d) >= 2) ? '' : tag; // multiplicateur 2, 3 ou 4 ; au moins un chiffre ≥ 2 (pas que des 0 et des 1)
    if (p === 2) return ex.dec === 0 && inR(la, 3, 4) && lb === 1 && inR(B, 2, 9) && c >= 1 ? '' : tag;
    if (p === 3) return ex.dec === 0 && inR(la, 2, 3) && inR(B, 11, 99) && B % 10 !== 0 && c >= 1 ? '' : tag;
    if (p === 4) return ex.dec === 0 && inR(la, 3, 4) && inR(lb, 2, 3) && c >= 1 ? '' : tag;
    return inR(ex.dec, 1, 2) && inR(la - ex.dec, 1, 3) && lb === 1 && inR(B, 2, 9) ? '' : tag;
  };

  const lineOf = (g, label) => g.lines.filter(l => l.label === label);
  const real = l => l.cells.filter(Boolean);
  const text = l => real(l).map(c => c.expected).join('');
  const posOf = (l, c) => l.cells.length - 1 - l.cells.indexOf(c);   // rang depuis la droite

  /* cohérence de la grille */
  const gridProblem = ex => {
    const g = solve(ex), [a, b] = ex.terms, A = val(a), K = b.length, want = fmt(A * val(b), ex.dec), tag = ' pour ' + a + '×' + b;
    if (g.answer !== want || /\s/.test(g.answer) || g.answer.includes('.')) return 'answer ' + g.answer + ' ≠ ' + want + tag;
    if (!g.lines.every(l => l.cells.length === g.width)) return 'largeur des lignes' + tag;
    const all = g.lines.flatMap(l => real(l)), ids = all.map(c => c.id);
    if (new Set(ids).size !== ids.length) return 'ids en double' + tag;
    /* retenues : facultatives, un seul chiffre ; aucune autre case facultative */
    const opt = all.filter(c => c.kind === 'carry');
    if (!opt.every(c => c.optional === true && /^\d?$/.test(c.expected))) return 'retenue non facultative ou multi-chiffres' + tag;
    if (all.some(c => c.optional && c.kind !== 'carry')) return 'case facultative inattendue' + tag;
    /* retenues de chaque produit partiel (mc<k>_<pos>) et de la somme (fc<pos>) : colonne, facultatives, valeur réelle */
    const carryLines = lineOf(g, 'carry'), dA0 = digs(a).split('').reverse().map(Number);
    if (carryLines.length !== K + (K > 1 ? 1 : 0)) return 'nombre de lignes carry' + tag;
    for (let k = 0; k < K; k++) {
      const mk = Number(b[K - 1 - k]); let c = 0;
      for (let pos = 1; pos < dA0.length; pos++) {
        c = Math.floor((dA0[pos - 1] * mk + c) / 10);
        const cc = carryLines[k].cells[g.width - 1 - pos];
        if (!cc || cc.id !== 'mc' + k + '_' + pos || cc.kind !== 'carry' || !cc.optional || cc.expected !== (c ? String(c) : '')) return `retenue mc${k}_${pos} : ${JSON.stringify(cc)} (attendu ${c})` + tag;
      }
      if (real(carryLines[k]).length !== dA0.length - 1) return `cases de la ligne carry ${k}` + tag;
    }
    if (K > 1) {
      const rows = []; for (let k = 0; k < K; k++) rows.push(String(A * Number(b[K - 1 - k]) * 10 ** k).padStart(String(A * val(b)).length, '0').split('').reverse().map(Number));
      const R = String(A * val(b)).length; let c = 0; const fcl = carryLines[K];
      for (let pos = 1; pos < R; pos++) {
        c = Math.floor((rows.reduce((s, r) => s + r[pos - 1], 0) + c) / 10);
        const cc = fcl.cells[g.width - 1 - pos];
        if (!cc || cc.id !== 'fc' + pos || cc.kind !== 'carry' || !cc.optional || cc.expected !== (c ? String(c) : '')) return `retenue fc${pos} : ${JSON.stringify(cc)} (attendu ${c})` + tag;
      }
      if (real(fcl).length !== R - 1) return 'cases de la ligne fc' + tag;
    }
    /* signe */
    const terms = lineOf(g, 'term');
    if (terms.length !== 2 || text(terms[0]) !== digs(a) || text(terms[1]) !== '×' + b) return 'lignes de termes' + tag;
    /* lignes partielles : un chiffre du multiplicateur par ligne, de droite à gauche, décalage requis, recomposition */
    const parts = lineOf(g, 'partial');
    if (parts.length !== K) return 'nombre de lignes partielles' + tag;
    for (let k = 0; k < K; k++) {
      const mk = Number(b[K - 1 - k]), cells = real(parts[k]);
      const wantPart = mk === 0 ? '0'.repeat(digs(a).length + k) : String(A * mk) + '0'.repeat(k);
      if (text(parts[k]) !== wantPart) return `ligne partielle ${k} : ${text(parts[k])} ≠ ${wantPart}` + tag;
      const fromRight = cells.slice().reverse();
      for (let j = 0; j < k; j++) { const c = fromRight[j]; if (c.kind !== 'digit' || c.expected !== '0' || c.optional !== false) return `décalage ${k}/${j} non requis ou non nul` + tag; }
      if (k >= 1) {
        const u = String((A * mk) % 10), alt = fromRight[0].alt;
        if (u !== '0' ? alt['shift-zero'] !== u : 'shift-zero' in alt) return `shift-zero ligne ${k} : ${JSON.stringify(alt)} (attendu ${u})` + tag;
        if (fromRight.slice(1, k).some(c => Object.keys(c.alt).length)) return 'alt sur un décalage autre que le premier' + tag;
      }
      if (cells.length !== wantPart.length) return 'longueur ligne partielle' + tag;
      /* alt des cases de produit : table toujours là, retenue oubliée si retenue entrante */
      const dA = digs(a).split('').reverse().map(Number); let cin = 0;
      for (let i = 0; i < dA.length; i++) {
        const c = fromRight[k + i], v = dA[i] * mk + cin, alt = c.alt;
        if (c.expected !== String(v % 10)) return `chiffre ${k}/${i}` + tag;
        if (!('table' in alt)) return `alt.table absent ${k}/${i}` + tag;
        if (cin > 0 ? alt['carry-forgot-mul'] !== String((dA[i] * mk) % 10) : 'carry-forgot-mul' in alt) return `carry-forgot-mul ${k}/${i} : ${JSON.stringify(alt)}` + tag;
        cin = (v - (v % 10)) / 10;
      }
      for (const c of cells) {
        const vals = Object.values(c.alt);
        if (!vals.every(x => /^\d$/.test(x) && x !== c.expected) || new Set(vals).size !== vals.length) return 'alt invalide ' + c.id + JSON.stringify(c.alt) + tag;
      }
    }
    /* résultat */
    const res = lineOf(g, 'result');
    let resLine;
    if (K === 1) { if (res.length) return 'ligne result inattendue avec un seul chiffre' + tag; resLine = parts[0]; }
    else {
      if (res.length !== 1) return 'une seule ligne result' + tag;
      resLine = res[0];
      if (text(resLine) !== String(A * val(b))) return 'result ' + text(resLine) + ' ≠ ' + A * val(b) + tag;
      for (const c of real(resLine)) { const vals = Object.values(c.alt); if (c.kind !== 'digit' || !vals.every(x => /^\d$/.test(x) && x !== c.expected) || new Set(vals).size !== vals.length) return 'alt résultat invalide ' + c.id + JSON.stringify(c.alt) + tag; }
    }
    /* order : partiels (ligne par ligne, droite à gauche), résultat, virgule ; rien de facultatif */
    const expOrder = [];
    for (const l of parts) expOrder.push(...real(l).slice().reverse());
    if (K > 1) expOrder.push(...real(resLine).slice().reverse());
    const cl = lineOf(g, 'comma');
    if (ex.dec > 0) {
      if (cl.length !== 1 || !g.comma || g.comma.after !== ex.dec) return 'ligne/descripteur de virgule' + tag;
      const slots = real(cl[0]), good = slots.filter(c => c.expected === ',');
      if (slots.length !== real(resLine).length - 1 || good.length !== 1 || !slots.every(c => c.kind === 'comma' && !c.optional)) return 'cases de virgule' + tag;
      /* la case juste est entre le chiffre de rang dec et celui de rang dec−1 : même colonne que le chiffre de rang dec */
      const rd = real(resLine).slice().reverse()[ex.dec];
      if (cl[0].cells.indexOf(good[0]) !== resLine.cells.indexOf(rd)) return 'case de virgule mal placée' + tag;
      /* virgule insérée au bon rang : redonne answer */
      const dg = text(resLine); if (dg.slice(0, dg.length - ex.dec) + ',' + dg.slice(dg.length - ex.dec) !== g.answer) return 'virgule : answer ' + g.answer + tag;
      expOrder.push(good[0]);
    } else if (cl.length || g.comma) return 'virgule inattendue' + tag;
    if (g.order.length !== expOrder.length || g.order.some((c, i) => c !== expOrder[i])) return 'order ≠ partiels, résultat, virgule' + tag;
    if (g.order.some(c => c.optional)) return 'order contient une case facultative' + tag;
    if (!g.order.every(c => ids.includes(c.id))) return 'order hors grille' + tag;
    return '';
  };

  /* ---- 1000 tirages par palier ---- */
  for (let p = 1; p <= 5; p++) {
    const rng = lcg(1000 * p + 64); let bp = '', bg = '';
    for (let i = 0; i < 1000; i++) { const ex = genOp('mul', p, rng); bp = bp || props(p, ex); bg = bg || gridProblem(ex); }
    check(`mul P${p} : propriétés du palier sur 1000 tirages`, !bp, bp);
    let fb = 0; { const r2 = lcg(5000 + p), fbt = T.calcFallback('mul', p).terms.join('|'); for (let i = 0; i < 1000; i++) if (genOp('mul', p, r2).terms.join('|') === fbt) fb++; }
    check(`mul P${p} : le repli ne sert (quasi) jamais avec un rng normal (${fb}/1000)`, fb <= 10, String(fb));
    check(`mul P${p} : grille = arithmétique, partiels recomposés, décalage, alt, order`, !bg, bg);
  }

  {
    const seen3 = new Set(), seen4 = { zero: false, unitsZero: false }, r3 = lcg(333), r4 = lcg(444);
    for (let i = 0; i < 2000; i++) { seen3.add(genOp('mul', 3, r3).terms[1]); const b = genOp('mul', 4, r4).terms[1]; if (b.includes('0')) seen4.zero = true; if (b.endsWith('0')) seen4.unitsZero = true; }
    check('mul P3 : multiplicateurs 21, 31… tirés (jamais 11 : une retenue exige un chiffre ≥ 2)', seen3.has('21') && seen3.has('91') && seen3.has('12') && !seen3.has('11') && ![...seen3].some(x => Number(x) % 10 === 0), [...seen3].slice(0, 8).join());
    check('mul P4 : multiplicateurs avec un 0 (305, 120…) tirés : lignes partielles de zéros couvertes', seen4.zero && seen4.unitsZero);
  }
  { // zéro décimal final : refusé par calcOk (via le repli) et jamais tiré
    let bad = ''; for (let p = 5, i = 0; i < 3000 && !bad; i++) { const r = genOp('mul', p, lcg(i + 9)); if (/,\d*0$/.test(r.terms[0])) bad = r.terms[0]; }
    check('mul P5 : opérande décimal jamais terminé par un zéro (53,0 / 12,50)', !bad, bad);
  }

  /* ---- rng dégénérés ---- */
  for (const [name, v] of [['0', 0], ['0,999999', 0.999999]]) {
    let bp = '', bg = '';
    for (let p = 1; p <= 5; p++) { const ex = genOp('mul', p, () => v); bp = bp || props(p, ex); bg = bg || gridProblem(ex); }
    check(`mul : rng constant ${name} termine et respecte les paliers`, !bp && !bg, bp + ' ' + bg);
  }
  {
    let same = '';
    for (let p = 1; p <= 5; p++) for (const v of [0, 0.999999]) if (genOp('mul', p, () => v).terms.join('|') === T.calcFallback('mul', p).terms.join('|')) same += `mul${p}@${v} `;
    check('mul : rng constants servis par la construction, pas par le repli', !same, same);
  }
  {
    let bp = '', bg = '';
    for (let p = 1; p <= 5; p++) for (const start of [0, 1]) { let k = start; const ex = genOp('mul', p, () => (k++ % 2 ? 0.999999 : 0)); bp = bp || props(p, ex); bg = bg || gridProblem(ex); }
    check('mul : rng alternés 0/0,999999 terminent et respectent le palier', !bp && !bg, bp + ' ' + bg);
  }
  { let bf = ''; for (let p = 1; p <= 5; p++) { const ex = T.calcFallback('mul', p); bf = bf || props(p, ex) || gridProblem(ex); } check('mul : replis déterministes valides', !bf, bf); }
  {
    /* un rng qui ne donne jamais d'énoncé valable (valeurs NaN / ≥ 1) : jamais de boucle infinie */
    let bp = ''; for (let p = 1; p <= 5; p++) for (const v of [NaN, 1, 7]) bp = bp || props(p, genOp('mul', p, () => v));
    check('mul : rng aberrant (NaN, 1, 7) termine et respecte le palier', !bp, bp);
  }
  { let t = 0; try { genOp('mul', 0); } catch (e) { t++; } try { genOp('mul', 6); } catch (e) { t++; } check('mul : palier invalide lève', t === 2); }

  /* ---- grilles à la main ---- */
  const cell = (g, id) => g.lines.flatMap(l => real(l)).find(c => c.id === id);
  {
    const g = solve({ op: 'mul', p: 2, terms: ['478', '6'], dec: 0 });
    check('478×6 : 2868, une seule ligne partielle (sans ligne result), largeur 5', g.answer === '2868' && g.width === 5 && lineOf(g, 'result').length === 0 && lineOf(g, 'partial').length === 1, g.answer + '/' + g.width);
    check('478×6 : order = 8,6,8,2 (droite à gauche), tous requis', g.order.map(c => c.expected).join('') === '8682' && g.order.every(c => !c.optional && c.kind === 'digit'), g.order.map(c => c.expected).join(''));
    check('478×6 : retenues facultatives 4 et 4 au-dessus des colonnes suivantes', cell(g, 'mc0_1').expected === '4' && cell(g, 'mc0_2').expected === '4' && cell(g, 'mc0_1').optional && !cell(g, 'mc0_3'));
    check('478×6 : alt des dizaines (7×6+4 = 46) : retenue oubliée 2', cell(g, 'p0_1').expected === '6' && cell(g, 'p0_1').alt['carry-forgot-mul'] === '2' && /^\d$/.test(cell(g, 'p0_1').alt.table), JSON.stringify(cell(g, 'p0_1').alt));
    check('478×6 : pas de retenue oubliée aux unités, table présent', !('carry-forgot-mul' in cell(g, 'p0_0').alt) && 'table' in cell(g, 'p0_0').alt, JSON.stringify(cell(g, 'p0_0').alt));
    check('478×6 : le chiffre de retenue de tête (2) n\'a pas d\'alt', cell(g, 'p0_3').expected === '2' && Object.keys(cell(g, 'p0_3').alt).length === 0);
  }
  {
    const g = solve({ op: 'mul', p: 3, terms: ['47', '36'], dec: 0 });
    check('47×36 : 1692 ; partiels 282 et 1410', g.answer === '1692' && text(lineOf(g, 'partial')[0]) === '282' && text(lineOf(g, 'partial')[1]) === '1410', g.answer);
    const p1 = cell(g, 'p1_0');
    check('47×36 : zéro de décalage requis (non facultatif) avec alt shift-zero = 1 (141 posé sans décalage)', p1.expected === '0' && p1.optional === false && p1.alt['shift-zero'] === '1', JSON.stringify(p1));
    check('47×36 : order = 3 chiffres de 282 (2,8,2), puis 0,1,4,1, puis 2,9,6,1', g.order.map(c => c.expected).join('') === '282' + '0141' + '2961', g.order.map(c => c.expected).join(''));
    check('47×36 : ligne partielle 1 : cases vides en tête, décalage dans la colonne des unités', lineOf(g, 'partial')[1].cells.indexOf(p1) === g.width - 1, String(lineOf(g, 'partial')[1].cells.indexOf(p1)));
  }
  {
    const g = solve({ op: 'mul', p: 3, terms: ['99', '99'], dec: 0 });
    check('99×99 : 9801 ; retenues de la somme 1 et 1', g.answer === '9801' && cell(g, 'fc2').expected === '1' && cell(g, 'fc3').expected === '1' && cell(g, 'fc1').expected === '' && cell(g, 'fc2').optional, g.answer);
    check('99×99 : alt du résultat avec retenue entrante (17 → 8) : oubliée 7, doublée 9', cell(g, 'r2').expected === '8' && cell(g, 'r2').alt['carry-forgot'] === '7' && cell(g, 'r2').alt['carry-doubled'] === '9', JSON.stringify(cell(g, 'r2').alt));
    check('99×99 : décalage 891 → 8910, shift-zero = 1', cell(g, 'p1_0').alt['shift-zero'] === '1');
  }
  {
    const g = solve({ op: 'mul', p: 3, terms: ['25', '21'], dec: 0 });
    check('25×21 : 525 ; shift-zero absent quand le chiffre des unités du partiel est déjà 0 (50)', g.answer === '525' && !('shift-zero' in cell(g, 'p1_0').alt), JSON.stringify(cell(g, 'p1_0').alt));
  }
  {
    const g = solve({ op: 'mul', p: 5, terms: ['12,5', '4'], dec: 1 });
    check('12,5×4 : 50,0 ; calcul en entiers 125×4 = 500', g.answer === '50,0' && text(lineOf(g, 'partial')[0]) === '500', g.answer);
    check('12,5×4 : comma.after = 1, order = 0,0,5 puis la case de virgule cs1', g.comma.after === 1 && g.order.map(c => c.id).join() === 'p0_0,p0_1,p0_2,cs1', g.order.map(c => c.id).join());
    check('12,5×4 : case cs1 (kind comma) est requise, cs2 est fausse ; aucune virgule ailleurs dans la grille', cell(g, 'cs1').kind === 'comma' && cell(g, 'cs1').expected === ',' && cell(g, 'cs2').expected === '' && g.lines.flatMap(l => real(l)).filter(c => c.expected === ',').length === 1);
    const h2 = solve({ op: 'mul', p: 5, terms: ['3,75', '8'], dec: 2 });
    check('3,75×8 : 30,00 ; virgule après 2 chiffres (case cs2)', h2.answer === '30,00' && h2.comma.after === 2 && cell(h2, 'cs2').expected === ',' && cell(h2, 'cs1').expected === '' && h2.order[h2.order.length - 1] === cell(h2, 'cs2'), h2.answer);
  }
  {
    let e = 0; for (const ex of [{ op: 'mul', terms: ['12,5', '1,5'], dec: 1 }, { op: 'mul', terms: ['12'], dec: 0 }]) { try { solve(ex); } catch (x) { e++; } }
    check('solve(mul) : multiplicateur décimal ou termes manquants lèvent', e === 2);
  }
  {
    const rg = lcg(4242), seen = new Set(), mult = new Set(); let degenerate = 0;
    for (let i = 0; i < 2000; i++) { const ex = genOp('mul', 1, rg); seen.add(ex.terms.join('x')); mult.add(ex.terms[1]); if (/^[01]+$/.test(ex.terms[0])) degenerate++; }
    check('P1 : multiplicateurs 2, 3 et 4 seulement, tous tirés', [...mult].sort().join() === '2,3,4', [...mult].join());
    check('P1 : aucun multiplicande fait que de 0 et de 1, au moins 60 énoncés distincts sur 2000', degenerate === 0 && seen.size >= 60, degenerate + ' / ' + seen.size);
    const fb = T.calcFallback('mul', 1); check('P1 : le repli respecte aussi le palier', props(1, fb) === '', props(1, fb));
  }
  done();
})();
