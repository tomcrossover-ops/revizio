/* Atelier de calcul : Run de la division (visibilité, diagnostics, fin d'exercice). */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const { genOp, solve, createRun, diagnose, CALC_MSG } = T;
  const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const ex = (A, B) => ({ op: 'div', p: 1, terms: [String(A), String(B)], dec: 0 });
  const allCells = g => g.lines.flatMap(l => l.cells.filter(Boolean));
  const digitsOf = s => String(s).split('');

  /* ---- Step 0 : vue neutre + chaînage exact des after (1000 tirages par palier) ---- */
  { let bad = '';
    for (let p = 1; p <= 5 && !bad; p++) {
      const rng = lcg(710 + p);
      for (let i = 0; i < 1000 && !bad; i++) {
        const e = genOp('div', p, rng), g = solve(e), run = createRun(e), tag = e.terms.join('÷') + ' : ';
        g.order.forEach((c, j) => { if (/^[pd]/.test(c.id) && c.after !== g.order[j - 1].id) bad = bad || tag + c.id + '.after = ' + c.after + ' attendu ' + g.order[j - 1].id; });
        let guard = 0;
        while (!run.done() && guard++ < 200) {
          const a = run.active(), keys = Object.keys(a).sort().join();
          if (keys !== 'id,kind') { bad = tag + 'active() expose ' + keys; break; }
          const want = allCells(g).find(c => c.id === a.id).expected;
          const r = run.type(want);
          if (r.cell && Object.keys(r.cell).sort().join() !== 'id,kind') { bad = tag + 'result.cell expose ' + Object.keys(r.cell); break; }
        }
      }
    }
    check('1000 × 5 paliers : p/d.after = case précédente de order ; active() et result.cell neutres { id, kind }', !bad, bad); }
  { const run = createRun(ex(957, 28)), a = run.active();
    check('active() division : exactement { id: q0, kind: qdigit }', JSON.stringify(a) === '{"id":"q0","kind":"qdigit"}', JSON.stringify(a));
    const w = run.type('9');
    check('résultat faux : cell neutre aussi (aucun expected/alt/after)', w.cell && JSON.stringify(w.cell) === '{"id":"q0","kind":"qdigit"}', JSON.stringify(w.cell)); }
  { const run = createRun({ op: 'add', p: 1, terms: ['12', '34'], dec: 0 }), a = run.active();
    check('addition : active() inchangé (cellule complète avec expected)', a && typeof a.expected === 'string'); }

  /* ---- parcours complet par palier ---- */
  for (let p = 1; p <= 5; p++) {
    const rng = lcg(7100 + p), e = genOp('div', p, rng), run = createRun(e), seen = [];
    let last = null;
    while (!run.done()) { const a = run.active(); const c = allCells(run.grid).find(x => x.id === a.id); last = run.type(c.expected); seen.push(last.status); }
    check('P' + p + ' ' + e.terms.join('÷') + ' : parcours complet → done, result ok, dernier statut « done »', run.done() && run.result().ok === true && run.result().errors.length === 0 && last.status === 'done' && seen.slice(0, -1).every(s => s === 'ok'), JSON.stringify(run.result()));
    check('P' + p + ' : active() null à la fin, grid.answer/rest disponibles', run.active() === null && /^\d+$/.test(run.grid.answer) && /^\d+$/.test(run.grid.rest));
    check('P' + p + ' : frappe après la fin ignorée', run.type('1').status === 'ignored');
  }

  /* ---- diagnostics (exemples) ---- */
  { const run = createRun(ex(957, 28)); // q0 = 3
    const r = run.type('5');
    check('957÷28 : q0 = 5 → quotient-too-big, message sans chiffre', r.status === 'wrong' && r.code === 'quotient-too-big' && r.msg === CALC_MSG['quotient-too-big'] && !/\d/.test(r.msg) && !r.msg.includes('3'), JSON.stringify(r));
    const r2 = run.type('1');
    check('deuxième essai faux (autre chiffre) → revealed, code trop petit', r2.status === 'revealed' && r2.code === 'quotient-too-small', JSON.stringify(r2));
    check('erreur comptée une seule fois, état revealed', JSON.stringify(run.result().errors) === '[{"cellId":"q0","code":"quotient-too-big"}]' && run.state('q0').status === 'revealed' && run.state('q0').value === '3', JSON.stringify(run.result()));
    check('après révélation la case suivante est active, result.ok faux', run.active().id === 'p0_0' && run.result().ok === false); }
  { const run = createRun(ex(957, 28)); run.type('2');
    check('q0 = 2 → quotient-too-small', run.result().errors[0].code === 'quotient-too-small'); }
  { const g = solve(ex(504, 5)), order = g.order.map(c => c.id);
    const run2 = createRun(ex(504, 5)); ['1', '5', '0'].forEach(d => run2.type(d)); // q0 p0_0 d0_0 ok
    check('504÷5 : état avant q1 (zéro) : active q1', run2.active().id === 'q1' && JSON.stringify(order) === '["q0","p0_0","d0_0","q1","q2"]');
    const r = run2.type('3');
    check('504÷5 : q1 (bon chiffre 0) tapé 3 → zero-forgot (le message ne nomme pas le 0)', r.code === 'zero-forgot' && r.msg === CALC_MSG['zero-forgot'], JSON.stringify(r)); }
  { const run = createRun(ex(953, 28)); // 953÷28 = 34 r 1 ; différence fausse sans alt
    run.type('3'); const prod = ['4', '8']; prod.forEach(d => run.type(d)); // 84
    const d = run.active(); const c = allCells(run.grid).find(x => x.id === d.id);
    const wrong = [...Array(10).keys()].map(String).find(v => v !== c.expected && !Object.values(c.alt).flat().includes(v));
    const r = run.type(wrong);
    check('différence fausse sans alt correspondant → sub-wrong', r.code === 'sub-wrong' && r.msg === CALC_MSG['sub-wrong'] && !/\d/.test(r.msg), JSON.stringify(r)); }
  { // messages : nouveaux codes présents, textes exacts
    const M = { 'quotient-too-big': 'Ce chiffre est trop grand : son produit dépasse le nombre à diviser.', 'quotient-too-small': 'Ce chiffre est trop petit : il reste encore assez pour le diviseur.', 'zero-forgot': 'Le nombre à diviser est plus petit que le diviseur : il n’y a pas de quoi le diviser. Quel chiffre écris-tu au quotient dans ce cas ?', 'sub-wrong': 'Revois ta soustraction pour cette colonne.' };
    check('CALC_MSG : textes exacts des 4 nouveaux codes', Object.keys(M).every(k => CALC_MSG[k] === M[k]), JSON.stringify(Object.keys(M).filter(k => CALC_MSG[k] !== M[k]))); }

  /* ---- diagnose : alt tableau et alt chaîne ---- */
  check('diagnose : alt chaîne inchangé', diagnose({ alt: { table: '7', x: '3' } }, '3') === 'x' && diagnose({ alt: { table: '7' } }, '4') === 'generic');
  check('diagnose : alt tableau', diagnose({ alt: { a: ['1', '2'], b: ['5', '6'] } }, '6') === 'b' && diagnose({ alt: { a: ['1', '2'] } }, '1') === 'a' && diagnose({ alt: { a: ['1', '2'] } }, '9') === 'generic');
  check('diagnose : alt mixte, nombre tapé, cellule sans alt', diagnose({ alt: { a: '4', b: ['5'] } }, 5) === 'b' && diagnose({}, '1') === 'generic' && diagnose(null, '1') === 'generic');
  check('diagnose : un tableau « 2,3 » ne correspond pas à la chaîne « 2,3 »', diagnose({ alt: { a: ['2', '3'] } }, '2,3') === 'generic');

  /* ---- visibilité ---- */
  { const run = createRun(ex(957, 28)), vis = id => run.visible(id);
    check('départ : dividende, diviseur, quotient visibles ; produit/différence/abaissé non', ['t0_0', 't0_2', 't1_0', 't1_1', 'q0', 'q1'].every(vis) && !['p0_0', 'p0_1', 'd0_0', 'd0_1', 'g0', 'p1_0', 'd1_0'].some(vis));
    run.type('3');
    check('q0 juste → p0_0 visible, p0_1 non', vis('p0_0') && !vis('p0_1'));
    run.type('4'); check('p0_0 juste → p0_1 visible, d0_0 non', vis('p0_1') && !vis('d0_0'));
    run.type('8'); check('p0_1 juste → d0_0 visible', vis('d0_0') && !vis('d0_1'));
    run.type('1'); check('d0_0 juste → d0_1 visible, g0 (chiffre abaissé) pas encore', vis('d0_1') && !vis('g0'));
    run.type('1'); check('dernière case de la différence juste → g0 visible', vis('g0'));
    check('p1_0 invisible tant que q1 non saisi', !vis('p1_0'));
    run.type('4'); check('q1 juste → p1_0 visible', vis('p1_0'));
    check('identifiant inconnu → faux', run.visible('zzz') === false);
    // case révélée : visible
    const r2 = createRun(ex(957, 28)); r2.type('9'); r2.type('9');
    check('q0 révélée (2 essais faux) → p0_0 visible', r2.state('q0').status === 'revealed' && r2.visible('p0_0'));
    // case fausse (1 essai) : la suivante reste invisible
    const r3 = createRun(ex(957, 28)); r3.type('9');
    check('q0 fausse (1 essai) → p0_0 toujours invisible', !r3.visible('p0_0')); }
  { const run = createRun({ op: 'sub', p: 1, terms: ['52', '17'], dec: 0 }), g = run.grid;
    check('soustraction : visible() toujours vrai pour toute case, avant toute saisie', allCells(g).every(c => run.visible(c.id)));
    const ru = createRun({ op: 'mul', p: 1, terms: ['12', '3'], dec: 0 });
    check('multiplication : visible() toujours vrai', allCells(ru.grid).every(c => ru.visible(c.id)));
    const ra = createRun({ op: 'add', p: 1, terms: ['12', '34'], dec: 0 });
    check('addition : visible() toujours vrai', allCells(ra.grid).every(c => ra.visible(c.id))); }
  { // jamais de fuite : à chaque étape, active() est visible et aucune case visible ne dépend d'une case en attente
    let bad = ''; const rng = lcg(7777);
    for (let i = 0; i < 200 && !bad; i++) {
      const e = genOp('div', 1 + (i % 5), rng), run = createRun(e), g = run.grid, cells = allCells(g);
      let guard = 0;
      while (!run.done() && guard++ < 200) {
        const a = run.active();
        if (!run.visible(a.id)) { bad = e.terms.join('÷') + ' : case active ' + a.id + ' invisible'; break; }
        for (const c of cells) if (run.visible(c.id) && c.after) { const s = run.state(c.after).status; if (s !== 'ok' && s !== 'revealed') { bad = e.terms.join('÷') + ' : ' + c.id + ' visible avant ' + c.after; break; } }
        if (bad) break;
        run.type(cells.find(c => c.id === a.id).expected);
      }
      if (!bad && !cells.every(c => run.visible(c.id))) bad = e.terms.join('÷') + ' : tout doit être visible à la fin';
    }
    check('200 exercices : case active toujours visible, rien de visible avant son `after`, tout visible à la fin', !bad, bad); }

  /* ---- mutations : chaque chiffre faux de chaque case obligatoire de 200 exercices ---- */
  { let bad = '', nCells = 0, nWrong = 0; const rng = lcg(2024), seenCodes = new Set();
    for (let i = 0; i < 200 && !bad; i++) {
      const e = genOp('div', 1 + (i % 5), rng), g = solve(e), tag = e.terms.join('÷') + ' : ';
      for (let j = 0; j < g.order.length && !bad; j++) {
        const c = g.order[j]; nCells++;
        for (const w of digitsOf('0123456789')) {
          if (w === c.expected) continue;
          const run = createRun(e);
          for (let m = 0; m < j; m++) run.type(g.order[m].expected);
          let r; try { r = run.type(w); } catch (x) { bad = tag + c.id + ' tapé ' + w + ' : exception ' + x.message; break; }
          nWrong++;
          let want = 'generic';
          for (const k of Object.keys(c.alt)) if ([].concat(c.alt[k]).includes(w)) { want = k; break; }
          if (want === 'generic' && /^d/.test(c.id)) want = 'sub-wrong';
          seenCodes.add(want);
          if (r.status !== 'wrong' || r.code !== want || typeof r.msg !== 'string' || !r.msg || /\d/.test(r.msg) || !(r.code in CALC_MSG)) { bad = tag + c.id + ' tapé ' + w + ' → ' + JSON.stringify(r) + ' attendu ' + want; break; }
          if (JSON.stringify(Object.keys(r.cell).sort()) !== '["id","kind"]') { bad = tag + c.id + ' cell non neutre'; break; }
          if (run.active().id !== c.id) { bad = tag + c.id + ' : la case active a changé après une première erreur'; break; }
          const r2 = run.type(w);
          if (r2.status !== 'revealed' || run.result().errors.length !== 1 || run.result().ok !== false || run.state(c.id).value !== c.expected) { bad = tag + c.id + ' tapé 2× ' + w + ' → ' + JSON.stringify(r2); break; }
        }
      }
    }
    check('mutations : ' + nCells + ' cases obligatoires × ' + nWrong + ' chiffres faux → code attendu, message sans chiffre, 2ᵉ essai = révélée, jamais d’exception', !bad && nWrong > 0, bad);
    check('mutations : tous les codes de division rencontrés (' + [...seenCodes].sort().join(',') + ')', ['quotient-too-big', 'quotient-too-small', 'zero-forgot', 'sub-wrong', 'table', 'generic'].every(k => seenCodes.has(k)), [...seenCodes].join()); }

  /* ---- un parcours avec erreurs mène quand même à la fin, résultat non ok ---- */
  { const e = ex(957, 28), run = createRun(e), g = run.grid;
    run.type('9'); // faux
    let guard = 0; while (!run.done() && guard++ < 100) run.type(g.order.find(c => c.id === run.active().id).expected);
    check('parcours avec une erreur : done, result.ok faux, 1 erreur', run.done() && run.result().ok === false && run.result().errors.length === 1); }
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})();
