/* Atelier de calcul : grille de la potence (division posée) — `solve` pour op:'div'. Tout est relu avec une arithmétique indépendante de calc.js. */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const { genOp, solve, createRun } = T;
  const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const ex = (A, B) => ({ op: 'div', p: 1, terms: [String(A), String(B)], dec: 0 });
  const ids = g => g.order.map(c => c.id);
  const cellsOf = (g, label) => g.lines.filter(l => l.label === label).flatMap(l => l.cells.filter(Boolean));
  const allCells = g => g.lines.flatMap(l => l.cells.filter(Boolean));

  /* ---- exemples exacts ---- */
  { const g = solve(ex(504, 5));
    check('504 ÷ 5 : quotient 100, reste 4, layout div', g.answer === '100' && g.rest === '4' && g.layout === 'div', JSON.stringify([g.answer, g.rest, g.layout]));
    check('504 ÷ 5 : order = q0, p0_0, d0_0, q1, q2', JSON.stringify(ids(g)) === '["q0","p0_0","d0_0","q1","q2"]', JSON.stringify(ids(g)));
    check('504 ÷ 5 : div = { nd 3, nb 1, nq 3, sep }', g.div && g.div.nd === 3 && g.div.nb === 1 && g.div.nq === 3 && g.div.sep === 3, JSON.stringify(g.div));
    const rem = g.lines.find(l => l.label === 'remainder0');
    check('504 ÷ 5 : reste affiché « 4 » (le 0 abaissé n’est pas écrit, le 4 est une case donnée en colonne 2)', rem && rem.cells[2] && rem.cells[2].kind === 'given' && rem.cells[2].expected === '4' && rem.cells[1] === null && rem.cells.length === g.width, JSON.stringify(rem && rem.cells));
    check('504 ÷ 5 : aucune case reste à saisir (order ne contient que q, p0_0, d0_0, q1, q2)', g.order.every(c => !/^g/.test(c.id)));
    check('504 ÷ 5 : lignes product1/remainder1/product2/remainder2 absentes', !g.lines.some(l => /^(product|remainder)[12]$/.test(l.label)));
  }
  { const g = solve(ex(96, 3));
    check('96 ÷ 3 : quotient 32, reste 0', g.answer === '32' && g.rest === '0');
    check('96 ÷ 3 : order', JSON.stringify(ids(g)) === '["q0","p0_0","d0_0","q1","p1_0","d1_0"]', JSON.stringify(ids(g)));
    check('96 ÷ 3 : dernière différence = une case « 0 »', g.order[g.order.length - 1].expected === '0' && cellsOf(g, 'remainder1').length === 1);
    check('96 ÷ 3 : chiffre abaissé g0 = 6 donné', allCells(g).some(c => c.id === 'g0' && c.kind === 'given' && c.expected === '6'));
  }
  { const g = solve(ex(957, 28));
    check('957 ÷ 28 : quotient 34, reste 5', g.answer === '34' && g.rest === '5');
    check('957 ÷ 28 : order', JSON.stringify(ids(g)) === '["q0","p0_0","p0_1","d0_0","d0_1","q1","p1_0","p1_1","p1_2","d1_0"]', JSON.stringify(ids(g)));
    const val = id => g.order.find(c => c.id === id).expected;
    check('957 ÷ 28 : produit 84 (3×28), différence 11, produit 112, différence 5', val('p0_1') + val('p0_0') === '84' && val('d0_1') + val('d0_0') === '11' && val('p1_2') + val('p1_1') + val('p1_0') === '112' && val('d1_0') === '5');
    check('957 ÷ 28 : g0 = 7 (abaissé, donné, en colonne 2)', (() => { const l = g.lines.find(x => x.label === 'remainder0'); return l.cells[2] && l.cells[2].id === 'g0' && l.cells[2].expected === '7' && l.cells[2].kind === 'given'; })());
    check('957 ÷ 28 : quotient à droite du trait, diviseur donné', g.div.sep === 3 && g.lines.find(l => l.label === 'quotient').cells[3].id === 'q0' && g.lines.find(l => l.label === 'dividend').cells[3].expected === '2' && g.lines.find(l => l.label === 'dividend').cells[4].expected === '8');
    const after = id => allCells(g).find(c => c.id === id).after;
    check('957 ÷ 28 : after (q null, produit après le précédent, g0 après la dernière différence)', after('q0') === null && after('q1') === null && after('p0_0') === 'q0' && after('p0_1') === 'p0_0' && after('d0_0') === 'p0_1' && after('d0_1') === 'd0_0' && after('g0') === 'd0_1' && after('p1_0') === 'q1', [after('p0_0'), after('g0'), after('p1_0')].join());
  }
  { const g = solve(ex(8125, 4)); // 2031 reste 1 : 0 intercalé
    check('8125 ÷ 4 : quotient 2031 reste 1, step 1 sauté', g.answer === '2031' && g.rest === '1' && !g.lines.some(l => /1$/.test(l.label) && /^(product|remainder)/.test(l.label)), g.answer + '/' + g.rest);
    const g0 = allCells(g).find(c => c.id === 'g1');
    check('8125 ÷ 4 : g0 et g1 (chiffres abaissés) collés à la ligne remainder0', JSON.stringify(g.lines.find(l => l.label === 'remainder0').cells.map(c => c && c.id)) === '["d0_0","g0","g1",null,null,null,null,null]', JSON.stringify(g.lines.find(l => l.label === 'remainder0').cells.map(c => c && c.id)));
    check('8125 ÷ 4 : g1 s’affiche après la saisie de q1 (zéro du quotient)', g0 && g0.after === 'q1', JSON.stringify(g0));
  }
  { const g = solve(ex(1250, 5)); // 250 reste 0 : quotient finissant par 0
    check('1250 ÷ 5 : quotient 250, reste 0 (une seule case « 0 », pas de zéros de tête)', g.answer === '250' && g.rest === '0' && cellsOf(g, 'remainder1').length === 1 && !allCells(g).some(c => c.id === 'g1'), JSON.stringify(ids(g)));
  }
  { const T2 = (f, why) => { let e = null; try { f(); } catch (x) { e = x; } check(why + ' → RangeError', e && e.name === 'RangeError', e && e.name); };
    T2(() => solve(ex(5, 6)), 'dividende < diviseur'); T2(() => solve(ex(5, 0)), 'diviseur nul'); T2(() => solve({ op: 'div', p: 1, terms: ['96'], dec: 0 }), 'un seul terme'); T2(() => solve({ op: 'div', p: 1, terms: ['9,6', '3'], dec: 1 }), 'décimal'); }

  /* ---- 1000 exercices par palier : relecture indépendante ---- */
  const digs = n => String(n).split('').map(Number);
  for (let p = 1; p <= 5; p++) {
    const rng = lcg(1000 + p); let bad = '', n = 0, maxW = 0, nSkip = 0, nRest0 = 0, nAltQ = 0, nAltP = 0, nAltD = 0;
    for (let i = 0; i < 1000 && !bad; i++) {
      const e = genOp('div', p, rng), [A, B] = e.terms, a = Number(A), b = Number(B), tag = A + '÷' + B + ' : ';
      let g; try { g = solve(e); } catch (x) { bad = tag + 'exception ' + x.message; break; }
      const q = Math.floor(a / b), r = a - q * b, nd = A.length, nb = B.length, nq = String(q).length;
      const cells = allCells(g), byId = {}; cells.forEach(c => { if (byId[c.id]) bad = tag + 'id en double ' + c.id; byId[c.id] = c; });
      if (bad) break;
      // quotient et reste
      const qc = cellsOf(g, 'quotient'), qStr = qc.map(c => c.expected).join('');
      if (g.layout !== 'div' || g.answer !== String(q) || qStr !== String(q)) { bad = tag + 'quotient ' + qStr + ' / ' + g.answer + ' attendu ' + q; break; }
      if (g.rest !== String(r) || !/^(0|[1-9]\d*)$/.test(g.rest)) { bad = tag + 'reste ' + g.rest + ' attendu ' + r; break; }
      if (Number(qStr) * b + Number(g.rest) !== a || Number(g.rest) >= b) { bad = tag + 'q·b+r ≠ a'; break; }
      if (g.div.nd !== nd || g.div.nb !== nb || g.div.nq !== nq || g.div.sep !== nd || qc.length !== nq) { bad = tag + 'div ' + JSON.stringify(g.div); break; }
      if (g.width > 12) { bad = tag + 'largeur ' + g.width; break; }
      maxW = Math.max(maxW, g.width);
      if (g.lines.some(l => l.cells.length !== g.width)) { bad = tag + 'ligne de mauvaise largeur'; break; }
      if (r === 0) nRest0++;
      // structure par étape, recalculée ici
      const s = nd - nq + 1; let cur = Number(A.slice(0, s)), expectedOrder = [], stepLast = [];
      if (cur < b || (s > 1 && Number(A.slice(0, s - 1)) >= b)) { bad = tag + 'premier dividende partiel incohérent'; break; }
      const remLineCells = {}; let holder = 0, shown = '';
      for (let k = 0; k < nq && !bad; k++) {
        const qd = Math.floor(cur / b), prod = qd * b, rem = cur - prod, e_ = s - 1 + k;
        if (byId['q' + k].expected !== String(qd) || byId['q' + k].kind !== 'qdigit') { bad = tag + 'q' + k; break; }
        expectedOrder.push('q' + k);
        const pl = g.lines.find(l => l.label === 'product' + k), rl = g.lines.find(l => l.label === 'remainder' + k);
        if (qd === 0) {
          nSkip++;
          if (pl || rl || cells.some(c => new RegExp('^[pd]' + k + '_').test(c.id))) { bad = tag + 'étape ' + k + ' (chiffre 0) a une ligne produit/différence'; break; }
        } else {
          holder = k;
          if (!pl || !rl) { bad = tag + 'étape ' + k + ' sans ligne'; break; }
          const ps = digs(prod), ds = digs(rem);
          // cases produit : ids p<k>_<pos>, colonne e_ - pos
          const pc = ps.map((_, pos) => pl.cells[e_ - pos]);
          if (pc.some((c, pos) => !c || c.id !== 'p' + k + '_' + pos || c.kind !== 'digit' || c.expected !== String(ps[ps.length - 1 - pos])) || pl.cells.filter(Boolean).length !== ps.length) { bad = tag + 'produit ' + k + ' attendu ' + prod; break; }
          const dc = ds.map((_, pos) => rl.cells[e_ - pos]);
          if (dc.some((c, pos) => !c || c.id !== 'd' + k + '_' + pos || c.kind !== 'digit' || c.expected !== String(ds[ds.length - 1 - pos]))) { bad = tag + 'différence ' + k + ' attendue ' + rem; break; }
          if (rl.cells.filter(c => c && /^d/.test(c.id)).length !== String(rem).length) { bad = tag + 'la différence ' + k + ' n’a pas exactement ' + String(rem).length + ' chiffre(s)'; break; }
          ps.forEach((_, pos) => expectedOrder.push('p' + k + '_' + pos)); ds.forEach((_, pos) => expectedOrder.push('d' + k + '_' + pos));
        }
        stepLast[k] = expectedOrder[expectedOrder.length - 1];
        if (k < nq - 1) cur = rem * 10 + Number(A[s + k]); else if (rem !== r) bad = tag + 'dernier reste';
      }
      if (bad) break;
      if (JSON.stringify(ids(g)) !== JSON.stringify(expectedOrder)) { bad = tag + 'order ' + ids(g).join(',') + ' attendu ' + expectedOrder.join(','); break; }
      // chiffres abaissés : donnés, au bon endroit, sur la dernière ligne différence précédente, jamais de zéro de tête
      { let rem = 0, hold = 0; cur = Number(A.slice(0, s));
        for (let k = 0; k < nq; k++) {
          const qd = Math.floor(cur / b), rm = cur - qd * b; if (qd > 0) hold = k;
          if (k < nq - 1) {
            const nxt = rm * 10 + Number(A[s + k]), gc = byId['g' + k], rl = g.lines.find(l => l.label === 'remainder' + hold);
            if (nxt === 0) { if (gc) { bad = tag + 'g' + k + ' est un zéro de tête affiché'; break; } }
            else if (!gc || gc.kind !== 'given' || gc.expected !== A[s + k] || rl.cells[s + k] !== gc || gc.after !== stepLast[k] || gc.optional) { bad = tag + 'g' + k + ' mal placé/mal chaîné'; break; }
            cur = nxt;
          }
        }
        if (bad) break; }
      // after : jamais vers une case plus tardive de order ; visibles au départ = dividende, diviseur, quotient exactement
      const pos = {}; g.order.forEach((c, j) => { pos[c.id] = j; });
      for (const c of cells) {
        if (typeof c.after !== 'string' && c.after !== null) { bad = tag + 'after absent sur ' + c.id; break; }
        if (c.after !== null) {
          if (!(c.after in pos)) { bad = tag + c.id + '.after inconnu ' + c.after; break; }
          if (c.id in pos && pos[c.after] >= pos[c.id]) { bad = tag + c.id + '.after pointe en avant'; break; }
        }
      }
      if (bad) break;
      const gBad = cells.find(c => /^g/.test(c.id) && !(pos[c.after] < Infinity)); if (gBad) { bad = tag + 'after de ' + gBad.id; break; }
      const vis = cells.filter(c => c.after === null).map(c => c.id).sort().join(','), want = [...cells.filter(c => /^t[01]_/.test(c.id)).map(c => c.id), ...qc.map(c => c.id)].sort().join(',');
      if (vis !== want || cells.filter(c => c.after === null).length !== nd + nb + nq) { bad = tag + 'cases visibles au départ : ' + vis; break; }
      if (cells.some(c => c.kind === 'given' && /^t/.test(c.id) && c.after !== null)) { bad = tag + 'dividende/diviseur pas visibles'; break; }
      // aucune case facultative (pas de retenue/emprunt en division)
      if (cells.some(c => c.optional)) { bad = tag + 'case facultative'; break; }
      // alt : chaque valeur ≠ expected, chiffres seuls, tableaux disjoints
      for (const c of cells) {
        const seen = new Set([c.expected]);
        for (const k of Object.keys(c.alt || {})) {
          const vals = Array.isArray(c.alt[k]) ? c.alt[k] : [c.alt[k]];
          for (const v of vals) {
            if (typeof v !== 'string' || !/^\d$/.test(v)) { bad = tag + c.id + ' alt ' + k + ' non chiffre : ' + JSON.stringify(v); break; }
            if (seen.has(v)) { bad = tag + c.id + ' alt ' + k + ' = ' + v + ' (égale expected ou autre alt)'; break; }
            seen.add(v);
          }
          if (bad) break;
        }
        if (bad) break;
        if (c.kind === 'qdigit') {
          nAltQ++; const qd = Number(c.expected), A_ = c.alt, mk = f => [...Array(10).keys()].filter(f).map(String);
          const bigW = qd === 0 ? undefined : mk(d => d > qd), smallW = qd === 0 ? undefined : mk(d => d < qd), zW = qd === 0 ? mk(d => d > 0) : undefined;
          const same = (x, y) => JSON.stringify(x || null) === JSON.stringify(y && y.length ? y : null);
          if (!same(A_['quotient-too-big'], bigW) || !same(A_['quotient-too-small'], smallW) || !same(A_['zero-forgot'], zW) || Object.keys(A_).some(k => !/^(quotient-too-big|quotient-too-small|zero-forgot)$/.test(k))) { bad = tag + c.id + ' alt quotient ' + JSON.stringify(A_) + ' pour ' + qd; break; }
        } else if (/^p/.test(c.id) && c.kind === 'digit') nAltP += Object.keys(c.alt).length ? 1 : 0;
        else if (/^d/.test(c.id) && c.kind === 'digit') { nAltD += Object.keys(c.alt).length ? 1 : 0; if (Object.keys(c.alt).some(k => !/^(borrow-forgot|reversed)$/.test(k))) { bad = tag + c.id + ' alt diff ' + Object.keys(c.alt); break; } }
        if (/^p/.test(c.id) && Object.keys(c.alt).some(k => !/^(table|carry-forgot-mul)$/.test(k))) { bad = tag + c.id + ' alt produit ' + Object.keys(c.alt); break; }
      }
      if (bad) break;
      // le run se déroule jusqu'au bout avec les bonnes réponses
      const run = createRun(e); let guard = 0;
      while (!run.done() && guard++ < 200) run.type(cells.find(c => c.id === run.active().id).expected); // active() est neutre (tâche 3)
      if (!run.done() || !run.result().ok) { bad = tag + 'run non terminé sans erreur'; break; }
      n++;
    }
    check('P' + p + ' : 1000 grilles relues (quotient, q·b+r=a, r<b, étapes sautées, différences, after, visibilité, alt, largeur ≤ 12, run)', !bad && n === 1000, bad || n);
    check('P' + p + ' : variété (largeur max ' + maxW + ', restes nuls ' + nRest0 + ', étapes sautées ' + nSkip + ', cases alt q/p/d ' + nAltQ + '/' + nAltP + '/' + nAltD + ')', maxW > 0 && nAltQ > 0 && nAltP > 0 && (p !== 3 && p !== 5 || nSkip > 0), '');
  }

  /* ---- mutations sur alt (exemples ciblés) ---- */
  { const g = solve(ex(504, 5)), q1 = g.order.find(c => c.id === 'q1'), q0 = g.order.find(c => c.id === 'q0');
    check('alt q (bon chiffre 0) : seulement zero-forgot = 1…9', JSON.stringify(q1.alt) === '{"zero-forgot":["1","2","3","4","5","6","7","8","9"]}', JSON.stringify(q1.alt));
    check('alt q (bon chiffre 1) : trop grand 2…9, trop petit 0, pas de zero-forgot', JSON.stringify(q0.alt) === '{"quotient-too-big":["2","3","4","5","6","7","8","9"],"quotient-too-small":["0"]}', JSON.stringify(q0.alt)); }
  { const g = solve(ex(957, 28)), p00 = g.order.find(c => c.id === 'p0_0'), d00 = g.order.find(c => c.id === 'd0_0');
    // 3 × 8 = 24 → 4 ; retenue oubliée sur le chiffre des dizaines : 3 × 2 = 6 → + 2 = 8, « carry-forgot-mul » = 6
    const p01 = g.order.find(c => c.id === 'p0_1');
    check('alt produit : p0_1 (3×2 + retenue 2 = 8) porte carry-forgot-mul = 6 et table ≠ 8', p01.expected === '8' && p01.alt['carry-forgot-mul'] === '6' && p01.alt.table && p01.alt.table !== '8' && p01.alt.table !== '6', JSON.stringify(p01.alt));
    check('alt produit : p0_0 (pas de retenue entrante) n’a que table', Object.keys(p00.alt).join() === 'table', JSON.stringify(p00.alt));
    // 95 − 84 : unités 5 − 4 = 1 ; dizaines 9 − 8 = 1
    check('alt différence : d0_0 = 1, borrow-forgot absent (pas d’emprunt), reversed absent (v ≥ 0)', d00.expected === '1' && !('borrow-forgot' in d00.alt) && !('reversed' in d00.alt), JSON.stringify(d00.alt));
    const g2 = solve(ex(100, 7)); // 100 ÷ 7 : cur 10 → q 1, prod 7, diff 3
    check('P : 100 ÷ 7 = 14 reste 2', g2.answer === '14' && g2.rest === '2', g2.answer + '/' + g2.rest); }
  { // différence avec emprunt : 53 ÷ 7 = 7 reste 4 ; unités 3 − 9 → 4 avec emprunt ; borrow-forgot (4) égale la bonne valeur donc écartée, reversed = 6
    const g = solve(ex(53, 7)), d0 = g.order.find(c => c.id === 'd0_0');
    check('53 ÷ 7 : quotient 7 reste 4 ; d0_0 = 4, alt = { reversed: 6 }', g.answer === '7' && g.rest === '4' && d0.expected === '4' && JSON.stringify(d0.alt) === '{"reversed":"6"}', JSON.stringify(d0.alt)); }
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})();
