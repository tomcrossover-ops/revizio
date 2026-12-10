/* Atelier de calcul : générateur et grille attendue (calc.js) pour l'addition et la soustraction posées.
   Les aides de ce fichier (LCG, compteurs de retenues / d'emprunts, arithmétique en entiers) sont écrites ici, indépendamment de calc.js. */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const { genOp, solve } = T;

  /* ---- aides du test ---- */
  const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const digs = t => t.replace(',', '');
  const val = t => Number(digs(t));                 // entier ×10^dec
  const fmt = (n, dec) => { const s = String(n).padStart(dec + 1, '0'); return dec ? s.slice(0, -dec) + ',' + s.slice(-dec) : s; };
  const col = (t, i) => { const d = digs(t); return i < d.length ? Number(d[d.length - 1 - i]) : 0; };
  const nCarries = terms => { const L = Math.max(...terms.map(t => digs(t).length)); let c = 0, n = 0; for (let i = 0; i < L; i++) { const s = terms.reduce((a, t) => a + col(t, i), 0) + c; c = Math.floor(s / 10); if (c) n++; } return n; };
  const borrowsOf = (a, b) => { const L = digs(a).length; let br = 0, n = 0, chain = false; for (let i = 0; i < L; i++) { if (br && col(a, i) === 0) chain = true; const v = col(a, i) - col(b, i) - br; br = v < 0 ? 1 : 0; if (br) n++; } return { n, chain }; };
  const lens = ex => ex.terms.map(t => digs(t).length);
  const intLens = ex => ex.terms.map(t => digs(t).length - ex.dec);
  const shapeOk = ex => ex.terms.every(t => /^[1-9]\d*(,\d+)?$/.test(t) && (ex.dec ? t.length - t.indexOf(',') - 1 === ex.dec : !t.includes(',')));
  const inR = (n, lo, hi) => n >= lo && n <= hi;

  /* propriétés de chaque palier : chaîne vide = ok */
  const props = (op, p, ex) => {
    if (!ex || ex.op !== op || ex.p !== p || !Array.isArray(ex.terms) || !Number.isInteger(ex.dec)) return 'forme';
    if (!shapeOk(ex)) return 'chiffres mal formés ' + ex.terms;
    const L = lens(ex), I = intLens(ex), N = ex.terms.length;
    if (op === 'add') {
      const c = nCarries(ex.terms);
      if (p === 1) return N === 2 && ex.dec === 0 && L.every(x => x === 3) && c === 0 ? '' : 'P1 ' + ex.terms + ' c=' + c;
      if (p === 2) return N === 2 && ex.dec === 0 && L.every(x => x === 3) && c >= 1 ? '' : 'P2 ' + ex.terms + ' c=' + c;
      if (p === 3) return N === 2 && ex.dec === 0 && L.every(x => inR(x, 4, 5)) && c >= 2 ? '' : 'P3 ' + ex.terms + ' c=' + c;
      if (p === 4) return N === 3 && ex.dec === 0 && L.every(x => inR(x, 3, 4)) && c >= 1 ? '' : 'P4 ' + ex.terms + ' c=' + c;
      return N === 2 && inR(ex.dec, 1, 2) && I.every(x => inR(x, 1, 3)) && c >= 1 ? '' : 'P5 ' + ex.terms + ' c=' + c;
    }
    const [a, b] = ex.terms, B = borrowsOf(a, b), pos = val(a) > val(b);
    if (N !== 2 || !pos) return 'a>b ' + ex.terms;
    if (p === 1) return ex.dec === 0 && L.every(x => x === 3) && B.n === 0 ? '' : 'P1 ' + ex.terms;
    if (p === 2) return ex.dec === 0 && L.every(x => inR(x, 3, 4)) && B.n >= 1 ? '' : 'P2 ' + ex.terms;
    if (p === 3) return ex.dec === 0 && inR(L[0], 4, 5) && inR(L[1], 3, 4) && B.chain ? '' : 'P3 ' + ex.terms;
    if (p === 4) return ex.dec === 0 && L.every(x => inR(x, 5, 6)) && B.n >= 2 ? '' : 'P4 ' + ex.terms;
    return inR(ex.dec, 1, 2) && I.every(x => inR(x, 1, 3)) && B.n >= 1 ? '' : 'P5 ' + ex.terms;
  };
  const expectedAnswer = ex => fmt(ex.op === 'add' ? ex.terms.reduce((s, t) => s + val(t), 0) : val(ex.terms[0]) - val(ex.terms[1]), ex.dec);

  /* cohérence de la grille */
  const gridProblem = ex => {
    const g = solve(ex), want = expectedAnswer(ex);
    if (g.answer !== want) return 'answer ' + g.answer + ' ≠ ' + want + ' pour ' + ex.terms;
    if (/\s/.test(g.answer) || g.answer.includes('.')) return 'answer mal formé ' + g.answer;
    if (!g.lines.every(l => l.cells.length === g.width)) return 'largeur des lignes ' + ex.terms;
    const res = g.lines.filter(l => l.label === 'result');
    if (res.length !== 1) return 'une seule ligne result';
    const rc = res[0].cells;
    const text = rc.filter(Boolean).map(c => c.expected).join('');
    if (text !== g.answer) return 'result ' + text + ' ≠ ' + g.answer;
    const all = g.lines.flatMap(l => l.cells.filter(Boolean)), ids = all.map(c => c.id);
    if (new Set(ids).size !== ids.length) return 'ids en double';
    const opt = all.filter(c => ['carry', 'borrow-top', 'borrow-bottom'].includes(c.kind));
    if (!opt.every(c => c.optional === true && /^\d?$/.test(c.expected))) return 'retenue/emprunt non facultatif ou multi-chiffres';
    if (all.some(c => c.optional && !opt.includes(c))) return 'case facultative inattendue';
    const digitsRes = rc.filter(c => c && c.kind === 'digit');
    if (g.order.length !== digitsRes.length || g.order.some(c => c.optional || c.kind !== 'digit')) return 'order : cases requises seulement';
    if (!g.order.every(c => digitsRes.includes(c))) return 'order : hors résultat';
    const idx = g.order.map(c => rc.indexOf(c));
    if (!idx.every((x, i) => i === 0 || x < idx[i - 1])) return 'order : pas de droite à gauche';
    for (const c of all.filter(c => c.kind === 'digit')) {
      const vals = Object.values(c.alt);
      if (!vals.every(v => /^\d$/.test(v) && v !== c.expected) || new Set(vals).size !== vals.length) return 'alt invalide ' + c.id + JSON.stringify(c.alt) + ' ' + ex.terms;
    }
    if (all.some(c => c.kind !== 'digit' && Object.keys(c.alt).length)) return 'alt hors case résultat';
    const sign = g.lines.filter(l => l.label === 'term').pop().cells[0];
    if (!sign || sign.id !== 'op' || sign.expected !== (ex.op === 'add' ? '+' : '\u2212')) return 'signe ' + (sign && sign.expected);
    return '';
  };

  /* ---- 1000 tirages par (opération, palier) ---- */
  for (const op of ['add', 'sub']) for (let p = 1; p <= 5; p++) {
    const rng = lcg(1000 * p + (op === 'add' ? 17 : 91)); let bp = '', bg = '', n = 0;
    for (let i = 0; i < 1000; i++) {
      const ex = genOp(op, p, rng); n++;
      bp = bp || props(op, p, ex); bg = bg || gridProblem(ex);
    }
    check(`${op} P${p} : propriétés du palier sur ${n} tirages`, !bp, bp);
    check(`${op} P${p} : grille = arithmétique, résultat recomposé, order requis seul`, !bg, bg);
  }

  /* ---- rng dégénérés : terminent et respectent le palier ---- */
  for (const [name, v] of [['0', 0], ['0,999999', 0.999999]]) for (const op of ['add', 'sub']) {
    let bp = '', bg = '';
    for (let p = 1; p <= 5; p++) { const ex = genOp(op, p, () => v); bp = bp || props(op, p, ex); bg = bg || gridProblem(ex); }
    check(`${op} : rng constant ${name} termine et respecte les paliers`, !bp && !bg, bp + ' ' + bg);
  }

  { // les rng constants sont servis par la construction, pas par le repli
    let same = '';
    for (const op of ['add', 'sub']) for (let p = 1; p <= 5; p++) for (const v of [0, 0.999999]) if (genOp(op, p, () => v).terms.join('|') === T.calcFallback(op, p).terms.join('|')) same += `${op}${p}@${v} `;
    check('rng constants : exercice construit, pas le repli', !same, same);
  }

  { // rng alternés 0 / 0,999999 (dans les deux phases) : le repli peut servir, il doit respecter le palier
    let bp = '', bg = '';
    for (const op of ['add', 'sub']) for (let p = 1; p <= 5; p++) for (const start of [0, 1]) {
      let k = start; const ex = genOp(op, p, () => (k++ % 2 ? 0.999999 : 0));
      bp = bp || props(op, p, ex); bg = bg || gridProblem(ex);
    }
    check('rng alternés 0/0,999999 : terminent, respectent le palier (add P5 et sub P4 compris)', !bp && !bg, bp + ' ' + bg);
  }

  /* ---- replis déterministes ---- */
  let bf = '';
  for (const op of ['add', 'sub']) for (let p = 1; p <= 5; p++) { const ex = T.calcFallback(op, p); bf = bf || props(op, p, ex) || gridProblem(ex); }
  check('replis déterministes : respectent leur palier et se résolvent', !bf, bf);

  /* ---- erreurs ---- */
  const throws = f => { try { f(); return false; } catch (e) { return e; } };
  const em = throws(() => genOp('mul', 1));
  check('genOp(mul) lève « non implémenté »', em && /non implémenté/i.test(em.message), String(em));
  check('palier ou opération invalide : lève', !!throws(() => genOp('add', 0)) && !!throws(() => genOp('add', 6)) && !!throws(() => genOp('div', 1)));

  /* ---- grilles à la main ---- */
  const cellAt = (g, label, i) => g.lines.find(l => l.label === label).cells[i];
  {
    const g = solve({ op: 'add', p: 2, terms: ['478', '359'], dec: 0 });
    check('add 478+359 : réponse 837 et largeur (signe + 4 colonnes)', g.answer === '837' && g.width === 5, g.answer + '/' + g.width);
    const r = g.lines.find(l => l.label === 'result').cells;
    check('add 478+359 : résultat sans zéro de tête (case vide devant)', r[0] === null && r[1] === null && r.slice(2).map(c => c.expected).join('') === '837');
    check('add 478+359 : alt des dizaines (13 : retenue oubliée 2, doublée 4)', r[3].alt['carry-forgot'] === '2' && r[3].alt['carry-doubled'] === '4', JSON.stringify(r[3].alt));
    check('add 478+359 : pas d\'alt aux unités (pas de retenue entrante)', Object.keys(r[4].alt).length === 0, JSON.stringify(r[4].alt));
    const c = g.lines.find(l => l.label === 'carry').cells;
    check('add 478+359 : cases de retenue au-dessus de la colonne suivante, valeurs 1', c[3].expected === '1' && c[2].expected === '1' && c[3].optional && c[2].optional && !c[4], JSON.stringify(c));
  }
  {
    const g = solve({ op: 'sub', p: 3, terms: ['5000', '1234'], dec: 0 });
    check('sub 5000−1234 : réponse 3766', g.answer === '3766', g.answer);
    const bt = g.lines.find(l => l.label === 'borrow-top').cells, bb = g.lines.find(l => l.label === 'borrow-bottom').cells, r = g.lines.find(l => l.label === 'result').cells;
    check('sub 5000−1234 : compensation : +10 au-dessus des 3 colonnes qui empruntent, +1 sous la colonne suivante',
      [4, 3, 2].every(i => bt[i] && bt[i].expected === '1') && !bt[1] && [3, 2, 1].every(i => bb[i] && bb[i].expected === '1') && !bb[4] && bt.length === 5, JSON.stringify([bt, bb]));
    check('sub 5000−1234 : emprunt non rendu aux dizaines (6 devient 7)', r[3].alt['borrow-forgot'] === '7', JSON.stringify(r[3].alt));
    const g2 = solve({ op: 'sub', p: 2, terms: ['452', '379'], dec: 0 }), r2 = g2.lines.find(l => l.label === 'result').cells;
    check('sub 452−379 : 73, alt reversed aux unités (9−2 = 7 posé à l\'envers)', g2.answer === '073'.slice(1) && r2[3].alt.reversed === '7' && r2[3].expected === '3', JSON.stringify(r2[3]));
  }
  {
    const g = solve({ op: 'add', p: 5, terms: ['12,5', '8,7'], dec: 1 });
    check('add décimaux 12,5+8,7 : 21,2 ; colonne de la virgule fixe (given)', g.answer === '21,2' && g.width === 6, g.answer + '/' + g.width);
    const r = g.lines.find(l => l.label === 'result').cells, tt = g.lines.filter(l => l.label === 'term');
    check('add décimaux : virgule en colonne 4 sur chaque ligne de terme et de résultat, jamais dans order',
      r[4].expected === ',' && r[4].kind === 'given' && tt.every(l => l.cells[4] && l.cells[4].expected === ',') && !g.order.includes(r[4]), JSON.stringify(r));
    const g2 = solve({ op: 'sub', p: 5, terms: ['5,2', '1,6'], dec: 1 });
    check('sub décimaux 5,2−1,6 : 3,6', g2.answer === '3,6', g2.answer);
  }
  done();
})();
