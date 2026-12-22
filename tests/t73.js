/* Atelier de calcul : la potence de la division à l'écran (tâche 5) — atelier.js, styles.css, version 3.41.
   jsdom : structure du DOM, libellés, visibilité progressive, saisie au pavé et au clavier physique, défilement vers la case active, texte de la feuille de style.
   La mise en page réelle (aucun défilement horizontal à 390 px, captures, contraste mesuré dans le navigateur) est vérifiée à part avec Chromium (voir le rapport de la tâche 5). */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const unlocked = base({ activity: { days: [], calc: { div: { p: 5, r: [], done: 0 } } } });
  const lcg = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const J = x => JSON.stringify(x);
  const mk = async (store, reduce) => {
    const h = make({ store: store || unlocked, forceEx: true }); await h.wait(60);
    h.scrolls = [];
    h.w.HTMLElement.prototype.scrollIntoView = function (o) { h.scrolls.push({ el: this, o }); };
    h.w.matchMedia = q => ({ matches: !!reduce && /prefers-reduced-motion: reduce/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    return h;
  };
  const cur = h => h.t.atelierCurrent();
  const answers = run => run.grid.order.map(c => c.expected);
  const press = (h, d) => { const b = h.$('#app .pad .key[data-k="' + d + '"]'); if (b) b.click(); return !!b; };
  const key = (h, k) => h.w.document.dispatchEvent(new h.w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const fix = (h, a, b, p) => { h.w.__forceEx = (op, pp) => op === 'div' ? { op: 'div', p: p || pp, terms: [a, b], dec: 0 } : null; };
  const open = async (h, a, b, p) => { fix(h, a, b, p); await h.go('#/calcul'); await h.go('#/calcul/div/' + (p || 3)); return cur(h); };
  const noErr = (h, name) => check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));
  const q = (h, s) => h.$$('#app ' + s);
  const lab = el => el.getAttribute('aria-label') || '';
  const sumTxt = h => (h.$('#csum') || { textContent: '' }).textContent.replace(/\s+/g, ' ');

  /* ---------- version ---------- */
  check('version 3.41 : core.js ligne 4, sw.js ligne 1, identiques', /^const APP_VERSION = '3\.4[123456789](\.\d+)?'/.test(rd('core.js').split('\n')[3]) && /^const VERSION = '3\.4[123456789](\.\d+)?'/.test(rd('sw.js').split('\n')[0]));
  check('version 3.41 : tests/t2.js et t68.js attendent 3.41', /Version installée : 3\\\.4[123456789]/.test(rd('tests/t2.js')) && /3\\\.4[123456789]/.test(rd('tests/t68.js')));

  /* ---------- 504 ÷ 5 : rien avant l'essai, puis la potence grandit ---------- */
  let h = await mk(); let T = h.t;
  let c = await open(h, '504', '5');
  check('504 ÷ 5 : écran d\'exercice division, palier 3', c && c.op === 'div' && c.p === 3 && /504 ÷ 5/.test(h.$('.stmt').textContent.replace(/\s/g, ' ')), h.$('.stmt') && h.$('.stmt').textContent);
  check('potence : classe .div, nombre de colonnes = width', !!h.$('#app .cgrid.div') && h.$('#app .cgrid').dataset.n === String(c.run.grid.width));
  check('avant toute saisie : lignes dividende et quotient seulement, aucune ligne produit/différence', q(h, '.crow').map(r => r.dataset.line).join() === 'dividend,quotient', q(h, '.crow').map(r => r.dataset.line).join());
  check('avant toute saisie : aucune case produit/différence ni chiffre abaissé dans le DOM', q(h, '[data-id^="p"], [data-id^="d"], [data-id^="g"]').length === 0 && !/product|remainder|data-id="[pdg]\d/.test(h.$('#cgrid').innerHTML));
  check('avant toute saisie : 3 cases de quotient, toutes en attente, vides', q(h, '.cell[data-id^="q"]').length === 3 && q(h, '.cell[data-id^="q"]').every(x => x.dataset.st === 'pending' && x.textContent.trim() === ''));
  { const html = h.$('#cgrid').innerHTML, exps = answers(c.run);
    const cellsNoGiven = q(h, '.cell:not(.given):not(.empty)');
    check('avant toute saisie : aucune valeur attendue dans le DOM (texte, aria-label, data-*, title)', cellsNoGiven.every(x => x.textContent.trim() === '' && !/\d/.test(lab(x)) && !x.hasAttribute('title') && x.getAttributeNames().filter(n => n.startsWith('data-')).every(n => ['data-id', 'data-kind', 'data-st'].includes(n))) && !/expected|alt|after/.test(html), html.slice(0, 200));
    void exps; }
  check('une seule case active : q0, libellé « Quotient, centaine, à remplir »', q(h, '.cell.active').length === 1 && h.$('.cell.active').dataset.id === 'q0' && lab(h.$('.cell.active')) === 'Quotient, centaine, à remplir', lab(h.$('.cell.active')));
  check('libellés des cases du quotient : Quotient, centaine / dizaine / unité (pas de chiffre)', J(q(h, '.cell[data-id^="q"]').map(lab)) === J(['Quotient, centaine, à remplir', 'Quotient, dizaine', 'Quotient, unité']), J(q(h, '.cell[data-id^="q"]').map(lab)));
  check('rôles : lignes en groupes étiquetés, jamais de champ éditable, cases = boutons', q(h, '.crow').every(r => r.getAttribute('role') === 'group' && lab(r)) && q(h, 'input, textarea, select, [contenteditable]').length === 0 && q(h, '.cell:not(.given):not(.empty)').every(x => x.tagName === 'BUTTON'));
  check('dividende et diviseur : chiffres donnés visibles, trait vertical et trait sous le diviseur', q(h, '.crow[data-line="dividend"] .cell.given').map(x => x.textContent.trim()).join('') === '5045' && q(h, '.crow[data-line="dividend"] .vbar').length === 1 && q(h, '.crow[data-line="dividend"] .hbar').length >= 1, h.$('.crow[data-line="dividend"]').outerHTML);
  check('nombre partiel surligné : un seul surlignage, sur le premier chiffre du dividende (5)', q(h, '.cell.part').length === 1 && h.$('.cell.part').textContent.trim() === '5', q(h, '.cell.part').map(x => x.textContent).join());
  check('pas de phrase sur les petites cases (aucune case facultative)', !!h.$('.atl-hint') && h.$('.atl-hint').hidden);

  /* mauvais quotient : message sans code, sans bonne valeur */
  press(h, '9');
  check('quotient trop grand : msg lisible, jamais le code, case rouge', h.$('#cmsg').textContent.includes(T.CALC_MSG['quotient-too-big']) && !/quotient-too|zero-forgot|sub-wrong|generic|carry-forgot/.test(h.$('#cmsg').textContent) && h.$('.cell[data-id="q0"]').classList.contains('ko'), h.$('#cmsg').textContent);
  check('après une erreur : toujours aucune ligne produit', q(h, '.crow').length === 2);
  press(h, '1');
  check('bonne saisie du quotient : la ligne produit apparaît, case p0_0 active', q(h, '.crow').map(r => r.dataset.line).join() === 'dividend,quotient,product0' && h.$('.cell.active').dataset.id === 'p0_0', q(h, '.crow').map(r => r.dataset.line).join());
  check('produit : libellé « Produit du premier chiffre, unités, à remplir » et groupe « Produit du premier chiffre »', lab(h.$('.cell.active')) === 'Produit du premier chiffre, unités, à remplir' && lab(h.$('.crow[data-line="product0"]')) === 'Produit du premier chiffre, précédé du signe moins', lab(h.$('.cell.active')));
  check('la différence n\'est pas encore dessinée', !h.$('.crow[data-line="remainder0"]') && !h.$('[data-id^="d"]'));
  press(h, '5');
  check('produit juste : ligne différence apparaît, d0_0 active', !!h.$('.crow[data-line="remainder0"]') && h.$('.cell.active').dataset.id === 'd0_0' && lab(h.$('.cell.active')) === 'Différence du premier chiffre, unités, à remplir', lab(h.$('.cell.active')));
  check('chiffre abaissé : pas encore visible', !h.$('[data-id="g1"]') && !q(h, '.cell.given').some(x => x.dataset.id === 'g1'));
  press(h, '0');
  check('différence 0 : validée mais pas encore suivie d\'un chiffre abaissé, donc pas estompée', h.$('.cell[data-id="d0_0"]').classList.contains('ok') && !h.$('.cell[data-id="d0_0"]').classList.contains('link0') && !h.$('[data-id="g1"]'), h.$('.crow[data-line="remainder0"]').outerHTML);
  check('chiffre abaissé pas encore visible ; nombre partiel surligné = un seul', q(h, '.cell.part').length === 1 && h.$('.cell.active').dataset.id === 'q1', q(h, '.cell.part').map(x => x.textContent).join());
  press(h, '0');
  check('0 du quotient saisi (504 ÷ 5) : q1 verte « 0 », pas de ligne produit pour ce chiffre', h.$('.cell[data-id="q1"]').classList.contains('ok') && h.$('.cell[data-id="q1"]').textContent.includes('0') && q(h, '.crow').map(r => r.dataset.line).join() === 'dividend,quotient,product0,remainder0', q(h, '.crow').map(r => r.dataset.line).join());
  check('zéro de liaison : estompé (.link0) une fois suivi du chiffre abaissé « 4 », toujours étiqueté « juste : 0 »', h.$('.cell[data-id="d0_0"]').classList.contains('link0') && h.$('.cell[data-id="d0_0"]').classList.contains('ok') && /juste : 0$/.test(lab(h.$('.cell[data-id="d0_0"]'))) && q(h, '.cell.given').some(x => x.textContent.trim() === '4' && x.closest('.crow').dataset.line === 'remainder0'), h.$('.crow[data-line="remainder0"]').outerHTML);
  check('nombre partiel du chiffre suivant = le chiffre abaissé « 4 » seul (pas de « 04 »)', q(h, '.cell.part').length === 1 && h.$('.cell.part').textContent.trim() === '4' && h.$('.cell.active').dataset.id === 'q2', q(h, '.cell.part').map(x => x.textContent).join());
  key(h, '0');
  check('clavier physique : q2 = 0 saisi, exercice terminé', !!h.$('#csum') && c.run.done(), c.run.done());
  check('fin : récapitulatif « quotient, reste » et égalité 504 = 5 × 100 + 4', /Résultat : 100, reste 4/.test(sumTxt(h)) && /504 = 5 × 100 \+ 4/.test(sumTxt(h)) && h.$('#csum').dataset.result === 'ko' && /1 erreur|trop grand/.test(sumTxt(h)), sumTxt(h));
  check('fin : le reste « 4 » (pas « 004 »), lu dans la grille terminée', !/004|reste 0\b/.test(sumTxt(h)));
  check('fin : toutes les cases requises vertes, toutes les lignes dessinées', q(h, '.cell.ok[data-kind="digit"], .cell.ok[data-kind="qdigit"]').length === c.run.grid.order.length && q(h, '.crow').length === 4);
  check('fin : la dernière ligne différence est nommée « Reste »', lab(h.$('.crow[data-line="remainder0"]')) === 'Reste', lab(h.$('.crow[data-line="remainder0"]')));
  noErr(h, '504 ÷ 5');

  /* ---------- « Un autre » deux fois ---------- */
  h.w.__forceEx = (op, p) => ({ op: 'div', p, terms: ['957', '28'], dec: 0 });
  h.$('#cnext').click();
  check('« Un autre » : nouvel exercice, plus de récapitulatif, retour à 2 lignes', !h.$('#csum') && !!h.$('#cpadwrap') && q(h, '.crow').map(r => r.dataset.line).join() === 'dividend,quotient' && cur(h).ex.terms[0] === '957');
  check('« Un autre » : focus sur la case active', h.w.document.activeElement === h.$('.cell.active'), h.w.document.activeElement && h.w.document.activeElement.outerHTML.slice(0, 60));
  { const run = cur(h).run; const a = answers(run); a.forEach(d => press(h, d));
    check('957 ÷ 28 par le pavé : réussi, « 34, reste 5 », 957 = 28 × 34 + 5', h.$('#csum') && h.$('#csum').dataset.result === 'ok' && /Résultat : 34, reste 5/.test(sumTxt(h)) && /957 = 28 × 34 \+ 5/.test(sumTxt(h)), sumTxt(h)); }
  h.w.__forceEx = (op, p) => ({ op: 'div', p, terms: ['96', '3'], dec: 0 });
  h.$('#cnext').click();
  { const run = cur(h).run; answers(run).forEach(d => press(h, d));
    check('« Un autre » (2e) : 96 ÷ 3 exact, « reste 0 », 96 = 3 × 32 + 0', h.$('#csum') && /Résultat : 32, reste 0/.test(sumTxt(h)) && /96 = 3 × 32 \+ 0/.test(sumTxt(h)), sumTxt(h)); }
  noErr(h, 'Un autre');

  /* ---------- erreurs : récapitulatif sans code, sans « undefined » ---------- */
  h = await mk(); await open(h, '504', '5');
  press(h, '9'); press(h, '8'); // quotient faux deux fois : révélé
  check('second essai faux : bonne valeur révélée (rev), message, on continue', h.$('.cell[data-id="q0"]').classList.contains('rev') && /bonne valeur/.test(h.$('#cmsg').textContent) && h.$('.cell.active').dataset.id === 'p0_0', h.$('#cmsg').textContent);
  answers(cur(h).run).slice(1).forEach(d => press(h, d));
  check('fin avec erreur : récapitulatif « Exercice terminé », texte sans code ni « undefined »', h.$('#csum').dataset.result === 'ko' && !/quotient-too|zero-forgot|undefined|generic/.test(sumTxt(h)) && /Ce chiffre est trop grand/.test(sumTxt(h)) && /quotient, centaine/i.test(sumTxt(h)), sumTxt(h));
  noErr(h, 'erreurs');

  /* ---------- 0 oublié : message sans la bonne valeur ---------- */
  h = await mk(); await open(h, '504', '5');
  { const a = answers(cur(h).run); press(h, a[0]); press(h, a[1]); press(h, a[2]); press(h, '3');
    check('quotient attendu 0 : tapé 3 → zero-forgot, message lisible sans le code', cur(h).run.active().id === 'q1' && h.$('#cmsg').textContent.includes(T.CALC_MSG['zero-forgot']) && !/zero-forgot/.test(h.$('#cmsg').textContent), h.$('#cmsg').textContent); }

  /* ---------- parcours complets, un par palier : pavé + clavier physique, ids, libellés sans fuite ---------- */
  for (const p of [1, 2, 3, 4, 5]) {
    const hh = await mk(); await hh.go('#/calcul'); const rg = lcg(7000 + p); hh.w.__forceEx = (op, pp) => { const f = hh.w.__forceEx; hh.w.__forceEx = null; try { return hh.t.genOp(op, pp, rg); } finally { hh.w.__forceEx = f; } };
    await hh.go('#/calcul/div/' + p); const run = cur(hh).run, a = answers(run);
    let okLeak = true, scrolled = true;
    a.forEach((d, i) => {
      const act = run.active(), el = hh.$('.cell.active');
      if (!act || !el || el.dataset.id !== act.id) scrolled = false;
      const before = hh.scrolls.length; // la case active est amenée dans la vue après chaque dessin
      if (i % 2) key(hh, d); else press(hh, d);
      const vis = q(hh, '.cell[data-id]').map(x => x.dataset.id);
      if (vis.some(id => !run.visible(id))) okLeak = false; // aucune case invisible dans le DOM
      if (q(hh, '.cell:not(.given):not(.empty)[data-st="pending"]').some(x => x.textContent.trim() !== '' || /\d/.test(lab(x)))) okLeak = false;
      void before;
    });
    check('P' + p + ' (' + cur(hh).ex.terms.join(' ÷ ') + ') : parcours pavé + clavier, réussi, récapitulatif quotient/reste', run.done() && hh.$('#csum') && hh.$('#csum').dataset.result === 'ok' && /Résultat : [\d ]+, reste \d+/.test(sumTxt(hh)) && /=\s*\d[\d ]* × [\d ]+ \+ \d+/.test(sumTxt(hh)), sumTxt(hh));
    check('P' + p + ' : la case active du Run était toujours la case surlignée de l\'écran', scrolled);
    check('P' + p + ' : à chaque étape le DOM ne contient que des cases visibles du Run, aucune valeur en attente', okLeak);
    check('P' + p + ' : lignes dessinées = lignes de la grille (état final)', q(hh, '.crow').length === run.grid.lines.length, q(hh, '.crow').length + '/' + run.grid.lines.length);
    noErr(hh, 'P' + p);
  }

  /* ---------- défilement vers la case active, sans animation si mouvement réduit ---------- */
  for (const reduce of [true, false]) {
    const hh = await mk(unlocked, reduce); await open(hh, '957', '28', 4); hh.scrolls.length = 0;
    const a = answers(cur(hh).run); a.slice(0, 5).forEach(d => press(hh, d));
    const last = hh.scrolls[hh.scrolls.length - 1];
    check('défilement (mouvement ' + (reduce ? 'réduit' : 'normal') + ') : la case active est amenée dans la vue après chaque saisie', hh.scrolls.length >= 5 && last && last.el === hh.$('.cell.active') && last.el.classList.contains('active'), hh.scrolls.length);
    check('défilement (mouvement ' + (reduce ? 'réduit' : 'normal') + ') : ' + (reduce ? 'jamais smooth' : 'doux autorisé'), reduce ? hh.scrolls.every(s => !s.o || s.o.behavior !== 'smooth') : hh.scrolls.every(s => s.o && s.o.block === 'nearest'), J(hh.scrolls.map(s => s.o)));
  }

  /* ---------- le plus large exercice : tous les états finaux ---------- */
  for (const [a, b] of [['48392', '28'], ['99999', '97']]) {
    const hh = await mk(); const c5 = await open(hh, a, b, 5), run = c5.run; answers(run).forEach(d => press(hh, d));
    const root = hh.$('#app .cgrid'), cols = root.getAttribute('style').match(/--cols:([^;]*)/)[1].trim().split(/\s+(?![^(]*\))/), n = run.grid.width;
    const cgw = +/\.cgridwrap \{[^}]*padding: \d+px (\d+)px/.exec(css)[1], mainPad = +/main \{[^}]*padding: (\d+)px/.exec(css)[1];
    const gut = +/--gut:\s*(\d+)px/.exec(css)[1], avail = 390 - 2 * mainPad - 2 - 2 * cgw - gut - 2; // gouttière du signe « − » et son interstice déduits
    check(a + ' ÷ ' + b + ' : état final, ' + n + ' colonnes rétrécissables (minmax(0,1fr)), pas de colonne fixe', n === 9 && cols.length === n && cols.every(x => x === 'minmax(0,1fr)'), cols.join('|'));
    check(a + ' ÷ ' + b + ' : toutes les lignes dessinées (' + run.grid.lines.length + '), chacune de ' + n + ' cellules + la gouttière', q(hh, '.crow').length === run.grid.lines.length && q(hh, '.crow').every(r => r.children.length === n + 1 && r.children[0].classList.contains('gut') && q(hh, '.crow .cell').length > 0));
    check(a + ' ÷ ' + b + ' : largeur de colonne ≥ 30 px à 390 px (' + ((avail - 8 * 2) / n).toFixed(1) + ' px) : lisible sans défilement horizontal', (avail - 8 * 2) / n >= 30 && n * 30 + 8 * 2 <= 390, avail);
    check(a + ' ÷ ' + b + ' : réussi, hauteur de case ≥ 44 px dans la feuille de style', hh.$('#csum') && hh.$('#csum').dataset.result === 'ok' && /\.cgrid button\.cell \{[^}]*min-height: 44px/.test(css));
  }

  /* ---------- gridHtml pure : aucune dépendance aux valeurs attendues (division) ---------- */
  { const hh = await mk(); const TT = hh.t; let n = 0, bad = [];
    const swap = d => String((Number(d) + 3) % 10);
    for (let p = 1; p <= 5; p++) for (let i = 0; i < 12; i++) {
      const ex = TT.genOp('div', p, lcg(900 * p + i)), run = TT.createRun(ex), g = run.grid;
      const g2 = JSON.parse(JSON.stringify(g));
      g2.lines.forEach(l => l.cells.forEach(c => { if (c && c.kind !== 'given') { if (/^\d$/.test(c.expected)) c.expected = swap(c.expected); c.alt = { x: ['9'] }; } }));
      const a = answers(run), steps = [() => 0, () => { run.type(String((+a[0] + 1) % 10)); }, () => { run.type(a[0]); run.type(a[1]); }, () => { for (let k = 2; k < Math.min(a.length, 7); k++) run.type(a[k]); }];
      for (const st of steps) { st(); n++;
        const h1 = TT.gridHtml(g, run, {}), h2 = TT.gridHtml(g2, run, {});
        if (h1 !== h2) bad.push('P' + p + '#' + i);
        const d = hh.w.document.createElement('div'); d.innerHTML = h1;
        if ([...d.querySelectorAll('[data-id]')].some(x => !run.visible(x.dataset.id))) bad.push('invisible P' + p + '#' + i);
        if (/expected|after|"alt"/.test(h1)) bad.push('attr P' + p + '#' + i); } }
    check('fuite : ' + n + ' rendus de potence identiques avec des valeurs attendues altérées ; aucune case invisible rendue', n >= 200 && bad.length === 0, bad.slice(0, 5).join(' ')); }

  /* ---------- nombre à diviser surligné : les cases exactes, à chaque étape, reste non nul compris ----------
     attendu calculé à part : 1re étape = plus petit préfixe du dividende ≥ diviseur (cases du dividende) ; ensuite = reste précédent × 10 + chiffre abaissé,
     écrit sur la ligne du reste (sans zéro de liaison) ; « Reste » n'est jamais le nom d'une ligne avant la fin */
  { const partial = (a, b, k, qs) => { const B = +b; let sN = 1; while (+a.slice(0, sN) < B) sN++; let r = +a.slice(0, sN); for (let i = 0; i < k; i++) r = (r - qs[i] * B) * 10 + +a[sN + i]; return k === 0 ? a.slice(0, sN) : String(r); };
    const walk = async (hh, a, b) => {
      const run = cur(hh).run, ans = answers(run), bad = []; const qs = []; let seen = 0;
      for (let i = 0; i < ans.length; i++) {
        const act = run.active(), k = +/^[qpd](\d+)/.exec(act.id)[1], B = +b;
        const got = q(hh, '.cell.part').map(x => x.textContent.replace(/[✓✗!]/g, '').trim()).join(''), ids = q(hh, '.cell.part').map(x => x.dataset.id).join();
        const want = partial(a, b, k, qs);
        if (got !== want) bad.push(a + '÷' + b + ' ' + act.id + ' : « ' + got + ' » (' + ids + ') au lieu de « ' + want + ' »');
        if (k === 0 && !q(hh, '.cell.part').every(x => /^t0_/.test(x.dataset.id))) bad.push('étape 0 hors dividende ' + ids);
        if (k > 0 && !q(hh, '.cell.part').every(x => !/^t0_/.test(x.dataset.id))) bad.push('étape ' + k + ' sur le dividende ' + ids);
        if (q(hh, '.crow').some(r => lab(r) === 'Reste')) bad.push('« Reste » avant la fin à ' + act.id);
        if (/^q/.test(act.id)) qs[k] = +ans[i];
        seen++; press(hh, ans[i]);
      }
      return { bad, seen };
    };
    for (const [a, b, p] of [['957', '28', 4], ['48392', '28', 5], ['504', '9', 1], ['99999', '97', 5], ['504', '5', 3], ['8125', '4', 3], ['2004', '5', 3]]) {
      const hh = await mk(); await open(hh, a, b, p); const r = await walk(hh, a, b);
      check('surlignage exact à chaque étape : ' + a + ' ÷ ' + b + ' (' + r.seen + ' cases)', r.bad.length === 0, r.bad.slice(0, 3).join(' ; '));
      check(a + ' ÷ ' + b + ' : la ligne « Reste » apparaît à la fin seulement', hh.$('#csum') && q(hh, '.crow').filter(r2 => lab(r2) === 'Reste').length === 1 && q(hh, '.cell.part').length === 0);
    }
    { const hh = await mk(); await open(hh, '957', '28', 4); const ans = answers(cur(hh).run);
      ans.slice(0, 5).forEach(d => press(hh, d)); // q0, p0 (2 cases), d0 (2 cases) → q1 actif
      check('957 ÷ 28 à l\'étape 2 : « 117 » surligné sur la ligne du reste (d0_1, d0_0, g0), pas « 957 »', J(q(hh, '.cell.part').map(x => x.dataset.id)) === '["d0_1","d0_0","g0"]' && q(hh, '.crow[data-line="dividend"] .cell.part').length === 0, J(q(hh, '.cell.part').map(x => x.dataset.id))); }
    { const hh = await mk(); await open(hh, '48392', '28', 5); const ans = answers(cur(hh).run);
      let i = 0; while (cur(hh).run.active() && cur(hh).run.active().id !== 'q2') press(hh, ans[i++]);
      check('48 392 ÷ 28 à q2 : « 79 » (d1_0, g1) et non « 39 » du dividende', J(q(hh, '.cell.part').map(x => x.dataset.id)) === '["d1_0","g1"]' && q(hh, '.cell.part').map(x => x.textContent.replace(/[✓✗!]/g, '').trim()).join('') === '79'); }
  }

  /* ---------- trait vertical : du dividende jusqu'à la ligne du quotient ---------- */
  { const hh = await mk(); await open(hh, '957', '28', 4);
    check('trait vertical : classe .vbar sur la ligne du dividende ET .qbar sur la 1re case du quotient (colonne du trait)', q(hh, '.crow[data-line="dividend"] .vbar').length === 1 && q(hh, '.crow[data-line="quotient"] .qbar').length === 1 && q(hh, '.crow[data-line="quotient"] .qbar')[0].dataset.id === 'q0' && /\.cgrid \.cell\.qbar::before \{[^}]*background: var\(--text\)/.test(css));
    const sep = cur(hh).run.grid.div.sep; check('trait du quotient : même colonne que le trait du dividende', [...q(hh, '.crow[data-line="dividend"]')[0].children].findIndex(x => x.classList.contains('vbar')) === sep + 1 && [...q(hh, '.crow[data-line="quotient"]')[0].children].findIndex(x => x.classList.contains('qbar')) === sep + 1); }

  /* ---------- signe « − » devant la ligne produit (3.41.1) ---------- */
  { const hh = await mk(); const cc = await open(hh, '957', '28', 4), g = cc.run.grid;
    check('modèle : seules les lignes product<k> portent sign = « − » (U+2212)', g.lines.filter(l => l.sign !== undefined).every(l => /^product\d+$/.test(l.label) && l.sign === '\u2212') && g.lines.filter(l => /^product\d+$/.test(l.label)).every(l => l.sign === '\u2212') && g.lines.filter(l => l.sign).length === 2, J(g.lines.map(l => l.label + ':' + (l.sign || ''))));
    check('modèle : ordre et identifiants des cases inchangés (q0 p0_* d0_* g0 q1 …)', /^q0,p0_0,p0_1,/.test(g.order.map(x => x.id).join()), g.order.map(x => x.id).join());
    const gut = () => q(hh, '.crow .gut');
    check('avant le bon chiffre du quotient : gouttières vides, aucun « − » à l\'écran', gut().length === 2 && gut().every(x => x.textContent === '' && x.getAttribute('aria-hidden') === 'true') && !/\u2212/.test(hh.$('#app').textContent));
    press(hh, answers(cc.run)[0] === '0' ? '1' : String((+answers(cc.run)[0] + 1) % 10)); // faux : rien ne change
    check('quotient faux : toujours aucun « − »', !/\u2212/.test(hh.$('#app').textContent) && q(hh, '.crow').length === 2);
    press(hh, answers(cc.run)[0]);
    const pr = hh.$('.crow[data-line="product0"]');
    check('quotient juste : la ligne produit apparaît avec son « − » dans la gouttière (1re cellule, aria-hidden)', !!pr && pr.children[0].classList.contains('gut') && pr.children[0].textContent === '\u2212' && pr.children[0].getAttribute('aria-hidden') === 'true' && pr.children.length === cc.run.grid.width + 1);
    check('le « − » est le seul de l\'écran : dividende, quotient et autres gouttières vides', gut().filter(x => x.textContent !== '').length === 1 && hh.$('.crow[data-line="dividend"] .gut').textContent === '' && hh.$('.crow[data-line="quotient"] .gut').textContent === '');
    check('libellé de groupe de la ligne produit : dit « moins »', /moins/.test(lab(pr)) && /^Produit du premier chiffre/.test(lab(pr)), lab(pr));
    check('la gouttière n\'est pas une case : aucun bouton, pas dans .cell, pas de focus', !pr.children[0].matches('button, .cell') && pr.children[0].tabIndex < 0 && q(hh, '.crow .gut button').length === 0);
    check('les cases du produit gardent leurs libellés (« Produit du premier chiffre, unités, à remplir »)', lab(hh.$('.cell.active')) === 'Produit du premier chiffre, unités, à remplir', lab(hh.$('.cell.active')));
    const a = answers(cc.run); const k0 = a.indexOf(a[0]);
    cc.run.grid.order.forEach((cl, i) => { if (i >= 1 && hh.$('.cell.active') && hh.$('.cell.active').dataset.id === cl.id) press(hh, a[i]); });
    const labels = q(hh, '.crow').map(r => r.dataset.line + ':' + r.querySelector('.gut').textContent);
    check('progressivité : chaque ligne product<k> porte « − » dès qu\'elle est dessinée, les autres jamais', labels.every(x => /^product\d+:\u2212$/.test(x) || /^(dividend|quotient|remainder\d+):$/.test(x)), labels.join(' '));
    for (let i = 0; i < a.length && !cur(hh).run.done(); i++) { const act = hh.$('.cell.active'); if (!act) break; const idx = cc.run.grid.order.findIndex(x => x.id === act.dataset.id); press(hh, a[idx]); }
    const fin = q(hh, '.crow').map(r => r.dataset.line + ':' + r.querySelector('.gut').textContent);
    check('957 ÷ 28 terminé : « − » devant chaque produit (2), jamais ailleurs, toutes les lignes ont leur gouttière', hh.$('#csum') && fin.filter(x => /\u2212$/.test(x)).length === 2 && fin.every(x => /^product\d+:\u2212$/.test(x) || /^(dividend|quotient|remainder\d+):$/.test(x)), fin.join(' '));
    noErr(hh, 'signe moins'); }
  { /* toutes les divisions de la suite : une seule gouttière par ligne, première, vide hors produit */
    const hh = await mk(); let bad = [];
    for (const [a, b, p] of [['504', '5', 3], ['957', '28', 4], ['48392', '28', 5], ['99999', '97', 5], ['72', '8', 2]]) {
      const cc = await open(hh, a, b, p); answers(cc.run).forEach(d => press(hh, d));
      q(hh, '.crow').forEach(r => { const gs = [...r.children].filter(x => x.classList.contains('gut')); const isP = /^product/.test(r.dataset.line);
        if (gs.length !== 1 || r.children[0] !== gs[0] || (isP ? gs[0].textContent !== '\u2212' : gs[0].textContent !== '')) bad.push(a + '÷' + b + ' ' + r.dataset.line); });
      if (!q(hh, '.crow[data-line^="product"]').length && !/^\d+$/.test('x')) bad.push('pas de produit ' + a); }
    check('gouttière : une par ligne, en 1re position, « − » uniquement sur les produits (5 divisions)', bad.length === 0, bad.join(' ')); }
  { const blk = (css.match(/\.cgrid\.div \.crow \{[^}]*\}/) || [''])[0], bk = css.slice(css.indexOf('division posée (3.41)'));
    const gw = +(/--gut:\s*(\d+)px/.exec(css) || [0, 0])[1];
    check('CSS : gouttière entre 16 et 20 px (--gut), colonnes de la potence après elle', gw >= 16 && gw <= 20 && /grid-template-columns:\s*var\(--gut\)\s+var\(--cols\)/.test(blk), blk + gw);
    check('CSS : la gouttière ne capte aucun toucher et reste décorative (pointer-events none, couleur du texte, centrée)', /\.cgrid\.div \.gut \{[^}]*pointer-events: none/.test(bk) && /\.cgrid\.div \.gut \{[^}]*color: var\(--text\)/.test(bk) && /\.cgrid\.div \.gut \{[^}]*text-align: center/.test(bk)); }

  /* ---------- feuille de style ---------- */
  { const at = css.indexOf('Atelier de calcul'), blk = css.slice(at);
    check('CSS : traits de la potence (vbar, hbar), surlignage du nombre partiel, zéro de liaison estompé', /\.cgrid \.cell\.vbar/.test(blk) && /\.cgrid \.cell\.hbar/.test(blk) && /\.cgrid \.cell\.part/.test(blk) && /\.cgrid button\.cell\.link0/.test(blk));
    check('CSS : bloc potence sans couleur en dur ni animation hors no-preference', !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(blk) && !/scroll-behavior/.test(blk));
    const dark = css.indexOf('@media (prefers-color-scheme: dark)');
    const blockOf = start => { const i = css.indexOf(start); return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)); };
    const vars = txt => Object.fromEntries([...txt.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map(m => [m[1], m[2]]));
    const light = vars(blockOf(':root {')), dk = vars(css.slice(dark, dark + 700));
    const themes = { 'parchemin (clair)': light, 'parchemin (sombre)': Object.assign({}, light, dk), 'système': Object.assign({}, light, vars(blockOf('html[data-theme="systeme"] {'))), 'anime': Object.assign({}, light, vars(blockOf('html[data-theme="anime"] {'))) };
    const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
    const mix = (a, pct, b) => rgb(a).map((v, i) => v * pct / 100 + rgb(b)[i] * (100 - pct) / 100);
    const lum = cc => { const l = cc.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const part = /\.cgrid \.cell\.part \{[^}]*color-mix\(in srgb, var\(--(\w+)\) (\d+)%, var\(--card\)\)/.exec(blk), link = /\.cgrid button\.cell\.link0[^{]*\{[^}]*color: var\(--(\w+)\)/.exec(blk), bar = /\.cgrid \.cell\.vbar \{[^}]*var\(--(\w+)\)/.exec(blk);
    check('CSS : surlignage (mélange de variables), zéro estompé (variable), trait (variable) bien lus', !!part && !!link && !!bar, [part, link, bar].map(x => x && x[0]).join(' / '));
    for (const [tn, v] of Object.entries(part && link && bar ? themes : {})) {
      const bgPart = mix(v[part[1]], +part[2], v.card), bgOk = mix(v.ok, 16, v.card), bgRev = mix(v.warn, 18, v.card);
      const rs = [['texte sur surlignage', ratio(rgb(v.text), bgPart)], ['zéro estompé sur case verte', ratio(rgb(v[link[1]]), bgOk)], ['zéro estompé sur case corrigée', ratio(rgb(v[link[1]]), bgRev)], ['trait sur fond de carte', ratio(rgb(v[bar[1]]), rgb(v.card))]];
      const worst = rs.sort((x, y) => x[1] - y[1])[0];
      check('contraste ≥ 4,5 : potence, thème ' + tn + ' (pire cas ' + worst[0] + ' ' + worst[1].toFixed(1) + ':1)', worst[1] >= 4.5, J(rs)); }
  }
  noErr(h, 'fin');
  done();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
