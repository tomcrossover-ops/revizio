/* Atelier de calcul : écran (hub, grille posée, pavé, correction, récapitulatif) — atelier.js.
   jsdom : on vérifie la structure du DOM, les classes d'état, les libellés, les écouteurs et les données ; pas de mise en page réelle
   (largeur à 390 px, taille tactile) : ces points sont vérifiés sur le texte de styles.css et sur le nombre de colonnes des grilles. */
const { make, check, done } = require('./harness');
const fs = require('fs');
const css = fs.readFileSync(require('path').join(__dirname, '..', 'styles.css'), 'utf8');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const lcg = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const J = x => JSON.stringify(x);
  /* un écran neuf ; on suit les écouteurs « keydown » posés sur document ET window */
  const mk = async store => {
    const h = make({ store: store || base() }); await h.wait(60);
    h.kd = new Set();
    for (const tgt of [h.w.document, h.w]) {
      const add = tgt.addEventListener.bind(tgt), rem = tgt.removeEventListener.bind(tgt);
      tgt.addEventListener = (t, f, o) => { if (t === 'keydown') h.kd.add(f); return add(t, f, o); };
      tgt.removeEventListener = (t, f, o) => { if (t === 'keydown') h.kd.delete(f); return rem(t, f, o); };
    }
    return h;
  };
  const cur = h => h.t.atelierCurrent();
  const answers = run => run.grid.order.map(c => c.kind === 'comma' ? String(run.grid.comma.after) : c.expected);
  const press = (h, d) => { const b = h.$('#app .pad .key[data-k="' + d + '"]'); if (b) b.click(); return !!b; };
  const solve = (h, from = 0) => { const a = answers(cur(h).run); for (let i = from; i < a.length; i++) press(h, a[i]); };
  const key = (h, k, o) => h.w.document.dispatchEvent(new h.w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
  const unlock = (h, p) => { h.t.db.activity.calc = { add: { p, r: [], done: 0 }, sub: { p, r: [], done: 0 }, mul: { p, r: [], done: 0 } }; };
  const wrongOf = e => String((Number(e) + 1) % 10);
  const sumTxt = h => (h.$('#csum') || { textContent: '' }).textContent;
  const noErr = (h, name) => check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));

  /* ---------- hub ---------- */
  let h = await mk(); let T = h.t;
  check('API exposée', ['viewAtelier', 'viewAtelierRun', 'gridHtml', 'atelierCurrent'].every(k => typeof T[k] === 'function'));
  await h.go('#/calcul');
  let ops = h.$$('#app .atelier-op');
  check('hub : quatre opérations dans l\'ordre', J(ops.map(o => o.dataset.op)) === '["add","sub","mul","div"]', J(ops.map(o => o.dataset.op)));
  check('hub : noms français', /Addition/.test(ops[0].textContent) && /Soustraction/.test(ops[1].textContent) && /Multiplication/.test(ops[2].textContent));
  check('hub : palier 1 et série 0 / 5 par défaut', ops.every(o => /Palier 1\b/.test(o.textContent) && /0 \/ 5/.test(o.textContent)));
  check('hub : lien Commencer vers l\'opération', ops.every(o => { const a = o.querySelector('a[href="#/calcul/' + o.dataset.op + '"]'); return a && /Commencer/.test(a.textContent); }));
  check('hub : pas de mode exercice (menu visible)', !h.w.document.body.classList.contains('focus'));
  check('hub : tous les paliers sont des liens (rien de verrouillé), 5 par opération', ops.every(o => [1, 2, 3, 4, 5].every(i => !!o.querySelector('a[href="#/calcul/' + o.dataset.op + '/' + i + '"]')) && !o.querySelector('.lock') && !/verrouill/i.test(o.textContent)));
  T.db.activity.calc = { add: { p: 3, r: [1, 0], done: 7 }, mul: { p: 5, m: true, r: [], done: 30 } };
  T.viewAtelier(); ops = h.$$('#app .atelier-op');
  check('hub : palier courant et barre r.length / 5', /Palier 3\b/.test(ops[0].textContent) && /2 \/ 5/.test(ops[0].textContent) && ops[0].querySelector('[role=progressbar]').getAttribute('aria-valuenow') === '2' && ops[0].querySelector('.qbar > i').style.width === '40%', ops[0].textContent);
  check('hub : « Maîtrisé ✔ » pour chaque palier validé (2 pour p 3)', (ops[0].textContent.match(/Maîtrisé ✔/g) || []).length === 2, ops[0].textContent);
  { const a = n => ops[0].querySelector('a[href="#/calcul/add/' + n + '"]'), lab = n => a(n).getAttribute('aria-label');
    check('hub : paliers 4 et 5 (au-dessus du palier 3) = liens « essai libre » distincts, aria-label explicite', [4, 5].every(n => a(n).classList.contains('free') && /^Essayer le palier \d \(pas encore débloqué : essai libre, réussis 4 exercices sur 5 pour le débloquer\)/.test(lab(n))) && !a(3).classList.contains('free') && !a(1).classList.contains('free') && /^Rejouer le palier 1/.test(lab(1)), lab(4));
    check('hub : un palier d\'essai libre garde son numéro lisible (P4) et ne se dit pas verrouillé', /P4/.test(a(4).textContent) && !/verrouill/i.test(ops[0].querySelector('.pals').textContent)); }
  check('hub : opération maîtrisée', /Maîtrisée/.test(ops[2].textContent) && (ops[2].textContent.match(/Maîtrisé ✔/g) || []).length === 5, ops[2].textContent);
  check('hub : l\'opération sans données reste au palier 1', /Palier 1\b/.test(ops[1].textContent));
  noErr(h, 'hub');

  /* ---------- structure de l'exercice ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/add');
  let c = cur(h);
  check('exercice : add palier 1, grille attendue', c && c.op === 'add' && c.p === 1 && c.run && c.run.grid.order.length > 0);
  check('exercice : mode concentré (pas de menu)', h.w.document.body.classList.contains('focus'));
  check('aucun champ éditable (le clavier du téléphone ne s\'ouvre jamais)', h.$$('#app input, #app textarea, #app select, #app [contenteditable]').length === 0);
  let cells = h.$$('#app .cell');
  check('cases : toutes des <button type="button">, étiquetées', cells.filter(x => x.tagName === 'BUTTON').length > 0 && cells.filter(x => x.tagName === 'BUTTON').every(x => x.getAttribute('type') === 'button' && (x.getAttribute('aria-label') || '').length > 3));
  check('une seule case active, = première case requise', h.$$('#app .cell.active').length === 1 && h.$('#app .cell.active').dataset.id === c.run.grid.order[0].id && h.$('#app .cell.active').getAttribute('aria-current') === 'true');
  check('case active : libellé « à remplir »', /à remplir/.test(h.$('#app .cell.active').getAttribute('aria-label')));
  const keys = h.$$('#app .pad .key');
  check('pavé : 10 chiffres + ⌫', keys.length === 11 && '0123456789'.split('').every(d => keys.filter(k => k.dataset.k === d && k.textContent.trim() === d).length === 1) && keys.filter(k => k.dataset.k === 'back' && k.textContent.trim() === '⌫' && /Effacer/.test(k.getAttribute('aria-label'))).length === 1);
  check('pavé : boutons non soumettants', keys.every(k => k.getAttribute('type') === 'button'));
  const st = h.$('#app [role=status]');
  check('message de diagnostic : role=status, vide au départ', !!st && st.textContent.trim() === '' && st.id === 'cmsg');
  check('cases en attente : aucun texte visible (la bonne valeur n\'est jamais écrite)', h.$$('#app .cell[data-st="pending"]').every(x => x.textContent.trim() === ''));
  check('cases à saisir : libellé sans aucun chiffre', h.$$('#app .cell[data-kind="digit"]').every(x => !/\d/.test(x.getAttribute('aria-label'))), h.$$('#app .cell[data-kind="digit"]').map(x => x.getAttribute('aria-label')).join('|'));
  check('énoncé affiché', new RegExp('^' + c.ex.terms[0].replace(',', '[,.]')).test(h.$('#app .stmt').textContent.replace(/[\s  ]/g, '')) || h.$('#app .stmt').textContent.replace(/[\s  ]/g, '').includes(c.ex.terms[0].replace(/[\s  ]/g, '')), h.$('#app .stmt').textContent);
  check('retenues : plus petites (.opt) et facultatives', h.$$('#app .cell.opt').length > 0 && h.$$('#app .cell.opt').every(x => x.tagName === 'BUTTON' && !x.classList.contains('active')));
  check('un écouteur clavier pendant l\'exercice', h.kd.size === 1, h.kd.size);
  noErr(h, 'structure');

  /* ---------- réussite par le pavé ---------- */
  const xp0 = T.db.activity.xp;
  solve(h);
  check('réussi : récapitulatif « réussi »', h.$('#csum') && h.$('#csum').dataset.result === 'ok' && /réussi/i.test(h.$('#csum h2').textContent), sumTxt(h));
  check('réussi : done 1, r [1]', T.calcState('add').done === 1 && J(T.calcState('add').r) === '[1]', J(T.calcState('add')));
  check('réussi : XP donnés', T.db.activity.xp === xp0 + T.XP_GAIN.quizOk, T.db.activity.xp);
  check('réussi : toutes les cases requises vertes, symbole ✓', h.$$('#app .cell.ok').length === c.run.grid.order.length && h.$$('#app .cell.ok .mk').every(m => m.textContent === '✓' && m.getAttribute('aria-hidden') === 'true'));
  check('réussi : « Un autre » et retour à l\'Atelier', !!h.$('#cnext') && /Un autre/.test(h.$('#cnext').textContent) && !!h.$('#csum a[href="#/calcul"]'));
  check('réussi : plus de pavé', !h.$('#app .pad'));
  check('réussi : écouteur clavier retiré dès la fin', h.kd.size === 0, h.kd.size);
  check('réussi : série affichée 1 / 5', /1 \/ 5/.test(sumTxt(h)), sumTxt(h));
  check('réussi : aria-label de case juste', h.$$('#app .cell.ok').every(x => /juste/.test(x.getAttribute('aria-label'))));
  noErr(h, 'réussite');

  /* ---------- retenue fausse : diagnostic, cases ko ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/add'); c = cur(h);
  const xpK = T.db.activity.xp, qsK = T.questState().qs;
  const opt = h.$('#app .cell.opt'); opt.click();
  const optId = opt.dataset.id, optNow = () => h.$('#app .cell[data-id="' + optId + '"]');
  check('retenue touchée : sélectionnée, case active conservée', optNow().classList.contains('sel') && optNow().getAttribute('aria-pressed') === 'true' && h.$$('#app .cell.active').length === 1);
  press(h, '5');
  check('retenue fausse : case .ko avec ✗ et libellé « faux »', optNow().classList.contains('ko') && optNow().querySelector('.mk').textContent === '✗' && /faux/.test(optNow().getAttribute('aria-label')), optNow().outerHTML);
  check('retenue fausse : message nommé dans role=status, sans chiffre', h.$('#cmsg').textContent.trim().length > 5 && !/\d/.test(h.$('#cmsg').textContent) && h.$('#cmsg').getAttribute('role') === 'status', h.$('#cmsg').textContent);
  check('retenue fausse : sélection terminée, case active toujours la première requise', !optNow().classList.contains('sel') && h.$('#app .cell.active').dataset.id === c.run.grid.order[0].id);
  check('retenue fausse : aucune case requise touchée', c.run.state(c.run.grid.order[0].id).status === 'pending');
  solve(h);
  check('retenue fausse : exercice terminé non réussi, r [0]', h.$('#csum').dataset.result === 'ko' && !/réussi/i.test(h.$('#csum h2').textContent) && J(T.calcState('add').r) === '[0]' && T.calcState('add').done === 1, sumTxt(h));
  check('retenue fausse : aucun XP, mais +1 à l\'objectif du jour', T.db.activity.xp === xpK && T.questState().qs === qsK + 1);
  check('récapitulatif : une ligne par code, en français', h.$$('#csum .errs li').length === 1 && h.$$('#csum .errs li')[0].textContent.includes(T.CALC_MSG.generic), h.$$('#csum .errs li').map(x => x.textContent).join('|'));
  check('récapitulatif : indique la colonne', /unités|dizaines|centaines|retenue/i.test(h.$('#csum .errs li').textContent), h.$('#csum .errs').textContent);
  noErr(h, 'retenue fausse');

  /* ---------- diagnostic d'une erreur typique (alt) ---------- */
  h = await mk(base({ activity: { days: [], calc: { add: { p: 2, r: [], done: 0 } } } })); T = h.t; await h.go('#/calcul/add/2'); c = cur(h);
  for (let t = 0; t < 40 && !c.run.grid.order.some(x => x.alt && Object.keys(x.alt).length); t++) { await h.go('#/calcul'); await h.go('#/calcul/add/2'); c = cur(h); }
  check('palier 2 ouvert (débloqué)', c && c.p === 2);
  const a2 = answers(c.run), ai2 = c.run.grid.order.findIndex(x => x.alt && Object.keys(x.alt).length), k2 = Object.keys(c.run.grid.order[ai2].alt)[0];
  for (let i = 0; i < ai2; i++) press(h, a2[i]);
  press(h, c.run.grid.order[ai2].alt[k2]);
  check('erreur typique : message nommé exact', h.$('#cmsg').textContent.includes(T.CALC_MSG[k2]), h.$('#cmsg').textContent + ' / ' + k2);
  check('erreur typique : message sans aucun chiffre (donc sans la bonne valeur)', !/\d/.test(h.$('#cmsg').textContent) && h.$('#cmsg').textContent.length > 10, h.$('#cmsg').textContent);
  check('erreur typique : case .ko montre la saisie, jamais la bonne valeur', h.$('#app .cell.ko').textContent.replace('✗', '').trim() === c.run.grid.order[ai2].alt[k2] && h.$('#app .cell.ko').classList.contains('active'));

  /* ---------- deux erreurs : valeur révélée ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/add'); c = cur(h);
  let a = answers(c.run); const w = wrongOf(a[0]);
  press(h, w);
  check('1re erreur : saisie visible, bonne valeur invisible', h.$('#app .cell.ko').textContent.replace('✗', '').trim() === w && !h.$('#app .cell.rev'));
  check('1re erreur : la case reste active (second essai)', h.$('#app .cell.active') === h.$('#app .cell.ko') || h.$('#app .cell.ko').classList.contains('active'));
  press(h, w);
  const rev = h.$('#app .cell.rev');
  check('2e erreur : valeur révélée (pointillés, « ! », libellé « corrigé »)', rev && rev.querySelector('.mk').textContent === '!' && rev.textContent.replace('!', '').trim() === a[0] && /corrigé/.test(rev.getAttribute('aria-label')), rev && rev.outerHTML);
  check('2e erreur : on passe à la case suivante', c.run.active() && c.run.active().id !== c.run.grid.order[0].id && h.$('#app .cell.active').dataset.id === c.run.active().id);
  solve(h, 1);
  check('révélée : exercice non réussi, r [0], erreur comptée une fois', h.$('#csum').dataset.result === 'ko' && J(T.calcState('add').r) === '[0]' && c.run.result().errors.length === 1, J(c.run.result()));
  check('révélée : récapitulatif sans « réussi »', !/réussi/i.test(h.$('#csum h2').textContent));
  noErr(h, 'révélée');

  /* ---------- série de 5, déblocage ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/add/2');
  check('palier 2 avant déblocage : essai libre (jouable, p 2)', h.w.location.hash === '#/calcul/add/2' && !!cur(h) && cur(h).p === 2 && T.calcState('add').p === 1, h.w.location.hash);
  for (const bad of ['0', '9', '7']) { await h.go('#/calcul/add/' + bad); check('palier ' + bad + ' hors plage : retour au hub', h.w.location.hash === '#/calcul' && h.$$('#app .atelier-op').length === 4, h.w.location.hash); }
  await h.go('#/calcul/add');
  let prev = null;
  for (let i = 0; i < 5; i++) {
    check('série ' + (i + 1) + '/5 : un seul écouteur clavier', h.kd.size === 1, h.kd.size);
    check('série ' + (i + 1) + '/5 : exercice neuf à chaque fois', cur(h).run !== prev); prev = cur(h).run;
    solve(h);
    if (i < 4) h.$('#cnext').click();
  }
  check('5/5 : palier 2 débloqué, message', T.calcState('add').p === 2 && J(T.calcState('add').r) === '[]' && T.calcState('add').done === 5 && /Palier 2 débloqué/.test(sumTxt(h)), sumTxt(h));
  h.$('#cnext').click();
  check('« Un autre » après déblocage : joue le palier courant (2)', cur(h).p === 2 && h.kd.size === 1, cur(h) && cur(h).p);
  solve(h);
  check('exercice du palier 2 : compté dans la série du palier 2', T.calcState('add').p === 2 && J(T.calcState('add').r) === '[1]' && T.calcState('add').done === 6, J(T.calcState('add')));
  await h.go('#/calcul/add/1');
  check('rejeu du palier 1 débloqué', cur(h).p === 1);
  const r0 = J(T.calcState('add').r), d0 = T.calcState('add').done; solve(h);
  check('rejeu : série intacte, done +1', J(T.calcState('add').r) === r0 && T.calcState('add').done === d0 + 1 && /rejeu|Rejeu/.test(sumTxt(h)), sumTxt(h));
  h.$('#cnext').click();
  check('rejeu : « Un autre » reste au palier 1', cur(h).p === 1);
  noErr(h, 'série');

  /* essai libre : palier au-dessus du palier débloqué */
  { const hh = await mk(base({ activity: { days: [], calc: { add: { p: 2, r: [1, 0], done: 9 } } } })); await hh.go('#/calcul/add/5');
    check('essai libre : la route #/calcul/add/5 s\'ouvre (palier 2 débloqué)', !!cur(hh) && cur(hh).p === 5 && hh.w.location.hash === '#/calcul/add/5', hh.w.location.hash);
    check('essai libre : puce « Essai libre », pas « Rejeu » ni « Série »', /Essai libre/.test(hh.$('.atl-series').textContent) && !/Rejeu|Série/.test(hh.$('.atl-series').textContent), hh.$('.atl-series').textContent);
    const qs0 = hh.t.questState().qs; solve(hh);
    const st = hh.t.calcState('add');
    check('essai libre : p/r/m inchangés, done +1, compte pour l\'objectif ; le résultat est mémorisé (t, 3.44.3)', st.p === 2 && J(st.r) === '[1,0]' && !st.mastered && st.done === 10 && J(st.t) === J({ p: 5, r: [1] }) && hh.t.questState().qs === qs0 + 1, J(st));
    check('essai libre : phrase de fin « Essai libre du palier 5 : 1 / 5. » (la série d\'essai n\'est pas finie : ni « Rejeu », ni passage de palier, ni « progression non modifiée »)', /Essai libre du palier 5 : 1 \/ 5\./.test(sumTxt(hh)) && !/Rejeu|débloqué|validé|n’est pas modifiée/.test(sumTxt(hh)), sumTxt(hh));
    hh.$('#cnext').click();
    check('essai libre : « Un autre » rejoue le même palier en essai libre', cur(hh).p === 5 && /Essai libre/.test(hh.$('.atl-series').textContent) && !cur(hh).finished);
    for (let k = 0; k < 3; k++) { solve(hh); hh.$('#cnext').click(); }
    check('essai libre : 4 exercices réussis, la série d\'essai n\'est pas finie : rien de débloqué', J(hh.t.calcState('add')) === J({ p: 2, r: [1, 0], done: 13, mastered: false, t: { p: 5, r: [1, 1, 1, 1] } }), J(hh.t.calcState('add')));
    solve(hh);
    check('essai libre : 5e exercice réussi = série d\'essai réussie, palier 5 validé : maîtrisé (3.44.3)', J(hh.t.calcState('add')) === J({ p: 5, r: [], done: 14, mastered: true }) && /Palier 5 validé ! L’opération est maîtrisée\./.test(sumTxt(hh)), J(hh.t.calcState('add')) + sumTxt(hh));
    hh.$('#cnext').click(); solve(hh); hh.$('#cnext').click(); solve(hh);
    check('essai libre réussi : « Un autre » passe au palier courant (série du palier 5, plus un essai)', J(hh.t.calcState('add')) === J({ p: 5, r: [1, 1], done: 16, mastered: true }) && cur(hh).p === 5 && !/Essai libre/.test(hh.$('.atl-series').textContent), J(hh.t.calcState('add')));
    await hh.go('#/calcul/add/6'); check('route palier 6 : retour au hub', hh.w.location.hash === '#/calcul' && !hh.t.atelierCurrent(), hh.w.location.hash);
    await hh.go('#/calcul/add/0'); check('route palier 0 : retour au hub', hh.w.location.hash === '#/calcul' && !hh.t.atelierCurrent(), hh.w.location.hash);
    noErr(hh, 'essai libre'); }

  /* essai libre (3.44.3) : une série d'essai complète réussie débloque ce palier ; ratée, rien ; changer de palier d'essai remet t à zéro */
  { const bad = hh => { const a = answers(cur(hh).run); press(hh, wrongOf(a[0])); solve(hh); };
    let hh = await mk(base({ activity: { days: [], calc: { add: { p: 1, r: [1], done: 2 } } } })); await hh.go('#/calcul/add/3');
    solve(hh); hh.$('#cnext').click(); bad(hh); hh.$('#cnext').click();
    check('essai libre : 2 exercices (1 réussi, 1 raté) : t = [1,0], rien débloqué, texte « Essai libre du palier 3 : 2 / 5. »', J(hh.t.calcState('add').t) === J({ p: 3, r: [1, 0] }) && hh.t.calcState('add').p === 1 && J(hh.t.calcState('add').r) === '[1]' && /^Essai libre · 3 \/ 5/.test(hh.$('.atl-series').textContent), hh.$('.atl-series').textContent + J(hh.t.calcState('add')));
    solve(hh); hh.$('#cnext').click(); solve(hh); hh.$('#cnext').click(); solve(hh);
    check('essai libre : 5 exercices dont 4 réussis : palier 3 validé, palier 4 débloqué (affichage et état), r [] et t supprimé', /Palier 3 validé ! Palier 4 débloqué\./.test(sumTxt(hh)) && !/n’est pas modifiée/.test(sumTxt(hh)) && J(hh.t.calcState('add')) === J({ p: 4, r: [], done: 7, mastered: false }) && hh.t.db.activity.calc.add.t === undefined, sumTxt(hh) + J(hh.t.calcState('add')));
    hh.$('#cnext').click();
    check('essai libre réussi : « Un autre » joue le palier 4 (nouveau palier courant), série 1', cur(hh).p === 4 && /Série 0 \/ 5/.test(hh.$('.atl-series').textContent) && !/Essai libre|Rejeu/.test(hh.$('.atl-series').textContent), hh.$('.atl-series').textContent);
    await hh.go('#/calcul'); check('hub : l\'addition est au palier 4 après l\'essai libre', /Palier 4 sur 5/.test(hh.$('.atelier-op[data-op="add"] .chip').textContent) && !hh.$('.atelier-op[data-op="add"] a[href="#/calcul/add/3"]').classList.contains('free') && hh.$('.atelier-op[data-op="add"] a[href="#/calcul/add/5"]').classList.contains('free'));
    noErr(hh, 'essai libre réussi');
    hh = await mk(base({ activity: { days: [], calc: { add: { p: 2, r: [1, 0], done: 9 } } } })); await hh.go('#/calcul/add/4');
    bad(hh); hh.$('#cnext').click(); bad(hh); hh.$('#cnext').click(); bad(hh); hh.$('#cnext').click(); solve(hh); hh.$('#cnext').click(); solve(hh);
    check('essai libre raté (2 sur 5) : « Série d’essai libre terminée : 2 sur 5, il en faut 4 ; ta progression n’est pas modifiée. », rien débloqué, t supprimé', /Série d’essai libre terminée : 2 sur 5, il en faut 4 ; ta progression n’est pas modifiée\./.test(sumTxt(hh)) && J(hh.t.calcState('add')) === J({ p: 2, r: [1, 0], done: 14, mastered: false }) && hh.t.db.activity.calc.add.t === undefined, sumTxt(hh) + J(hh.t.calcState('add')));
    hh.$('#cnext').click();
    check('essai libre raté : « Un autre » repart d\'une série d\'essai vierge au même palier', cur(hh).p === 4 && /Essai libre · 1 \/ 5/.test(hh.$('.atl-series').textContent), hh.$('.atl-series').textContent);
    solve(hh); await hh.go('#/calcul/add/5'); solve(hh);
    check('essai libre : quitter puis changer de palier d\'essai remet t à zéro avec le nouveau palier', J(hh.t.calcState('add').t) === J({ p: 5, r: [1] }) && hh.t.calcState('add').p === 2, J(hh.t.calcState('add')));
    await hh.go('#/calcul/add/1'); solve(hh);
    check('rejeu d\'un palier plus bas pendant un essai : t, r, p intacts', J(hh.t.calcState('add').t) === J({ p: 5, r: [1] }) && J(hh.t.calcState('add').r) === '[1,0]' && hh.t.calcState('add').p === 2, J(hh.t.calcState('add')));
    noErr(hh, 'essai libre raté'); }

  /* ---------- quitter en cours ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/add'); c = cur(h); a = answers(c.run);
  press(h, a[0]); press(h, a[1]); const xpQ = T.db.activity.xp, qsQ = T.questState().qs;
  await h.go('#/calcul');
  check('quitter : ni série ni done ni XP ni objectif', T.calcState('add').done === 0 && J(T.calcState('add').r) === '[]' && T.db.activity.xp === xpQ && T.questState().qs === qsQ && (T.db.activity.calc.add === undefined));
  check('quitter : écouteur clavier retiré, plus d\'exercice courant', h.kd.size === 0 && cur(h) === null, h.kd.size);
  for (const k of '1234567890') key(h, k); key(h, 'Backspace');
  check('quitter : les touches n\'agissent plus (aucun état, aucune erreur)', T.calcState('add').done === 0 && c.run.result().errors.length === 0 && c.run.active().id === c.run.grid.order[2].id && h.errors.length === 0);
  await h.go('#/calcul/add');
  check('revenir : exercice neuf, rien de posé, un seul écouteur', cur(h).run !== c.run && h.$$('#app .cell[data-st="pending"]').length === h.$$('#app .cell:not(.given):not(.empty)').length && h.kd.size === 1, h.kd.size);
  for (const dest of ['#/', '#/revise', '#/progress', '#/calcul', '#/calcul/sub', '#/settings']) { await h.go(dest); }
  check('enchaîner les écrans : plus aucun écouteur', h.kd.size === 0 && T.calcState('add').done === 0 && T.calcState('sub').done === 0, h.kd.size);
  await h.go('#/calcul/mul'); press(h, answers(cur(h).run)[0]);
  h.$('[data-quit]').click(); await h.wait(30);
  check('bouton ✕ : retour à l\'Atelier, rien compté, écouteur retiré', h.w.location.hash === '#/calcul' && h.kd.size === 0 && T.calcState('mul').done === 0, h.w.location.hash);
  noErr(h, 'quitter');

  /* ---------- clavier physique ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/add'); c = cur(h); a = answers(c.run);
  const before = J(c.run.result());
  key(h, '77'); key(h, 'a'); key(h, 'Enter'); key(h, a[0], { repeat: true }); key(h, a[0], { ctrlKey: true }); key(h, a[0], { metaKey: true }); key(h, a[0], { altKey: true });
  check('touches ignorées : répétition, modificateurs, 2 chiffres, lettres', c.run.state(c.run.grid.order[0].id).status === 'pending' && J(c.run.result()) === before);
  key(h, 'Backspace');
  check('effacer au début : sans effet ni erreur', c.run.state(c.run.grid.order[0].id).status === 'pending' && h.errors.length === 0);
  key(h, a[0]);
  check('keydown d\'un chiffre = pavé', c.run.state(c.run.grid.order[0].id).status === 'ok' && h.$$('#app .cell.ok').length === 1);
  const wk = wrongOf(a[1]); key(h, wk);
  check('clavier : mauvaise valeur → .ko et message', h.$$('#app .cell.ko').length === 1 && h.$('#cmsg').textContent.length > 5);
  key(h, 'Backspace');
  check('⌫ : vide la case fausse (la saisie reste comptée)', h.$('#app .cell.active').textContent.replace(/[✗✓!]/g, '').trim() === '' && c.run.state(c.run.grid.order[1].id).status === 'wrong' && c.run.result().errors.length === 1);
  check('⌫ : la case reste active, non rouge de texte', h.$$('#app .cell.active').length === 1 && h.$('#app .cell.active').dataset.id === c.run.grid.order[1].id);
  key(h, a[1]);
  check('après ⌫ : la bonne valeur est acceptée', c.run.state(c.run.grid.order[1].id).status === 'ok');
  for (let i = 2; i < a.length; i++) key(h, a[i]);
  check('exercice entièrement au clavier : terminé, non réussi (une erreur)', h.$('#csum') && h.$('#csum').dataset.result === 'ko' && T.calcState('add').done === 1);
  const ev = h.w.document.createEvent('Event'); ev.initEvent('keydown', true, true); ev.key = '5'; h.w.document.dispatchEvent(ev);
  check('touche après la fin : aucun effet', T.calcState('add').done === 1 && h.errors.length === 0);
  { // pavé ⌫
    h = await mk(); T = h.t; await h.go('#/calcul/add'); c = cur(h); a = answers(c.run);
    press(h, wrongOf(a[0])); press(h, 'back');
    check('⌫ du pavé : vide la case fausse', h.$('#app .cell.active').textContent.replace(/[✗✓!]/g, '').trim() === '' && c.run.state(c.run.grid.order[0].id).status === 'wrong');
    press(h, a[0]); check('⌫ puis bonne valeur : ok', c.run.state(c.run.grid.order[0].id).status === 'ok');
    press(h, 'back'); check('⌫ sur case juste : sans effet', c.run.state(c.run.grid.order[0].id).status === 'ok' && h.$$('#app .cell.ok').length === 1); }
  noErr(h, 'clavier');

  /* ---------- rafales ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/add'); c = cur(h);
  const rnd = lcg(7); let guard = 0;
  while (!h.$('#csum') && guard++ < 2000) { const k = Math.floor(rnd() * 12); if (k === 10) press(h, 'back'); else if (k === 11) key(h, String(Math.floor(rnd() * 10))); else press(h, String(k)); }
  check('rafale de pavé/clavier : terminée une seule fois', !!h.$('#csum') && T.calcState('add').done === 1 && T.calcState('add').r.length === 1, J(T.calcState('add')));
  check('rafale : invariants du run (pas de doublon d\'erreur)', (() => { const ids = c.run.result().errors.map(e => e.cellId); return new Set(ids).size === ids.length && c.run.done(); })());
  const stale = h.$('#cnext');
  for (let i = 0; i < 30; i++) { key(h, '3'); key(h, 'Backspace'); }
  check('après la fin : 30 rafales sans effet', T.calcState('add').done === 1 && h.errors.length === 0);
  stale.click(); const run2 = cur(h).run; stale.click(); stale.click(); stale.click();
  check('« Un autre » cliqué 4 fois : un seul nouvel exercice, un seul écouteur', cur(h).run === run2 && run2 !== c.run && h.kd.size === 1 && T.calcState('add').done === 1, h.kd.size);
  { const staleKey = h.$('#app .pad .key[data-k="4"]'); // touche du pavé de l'exercice courant, qui sera périmée
    const stRun = cur(h).run; solve(h); h.$('#cnext').click(); const next = cur(h).run;
    staleKey.click(); staleKey.click();
    check('touche d\'un exercice périmé : sans effet sur le courant', next !== stRun && next.state(next.grid.order[0].id).status === 'pending' && T.calcState('add').done === 2, T.calcState('add').done); }
  { // rafale de clics pendant la correction : 2 mauvaises valeurs puis tout le pavé
    const a3 = answers(cur(h).run); for (let i = 0; i < 25; i++) press(h, wrongOf(a3[0]));
    check('25 clics rapides sur une case : une seule erreur comptée pour elle, exercice avance', cur(h).run.state(cur(h).run.grid.order[0].id).status === 'revealed' && cur(h).run.result().errors.filter(e => e.cellId === cur(h).run.grid.order[0].id).length === 1); }
  noErr(h, 'rafales');

  /* ---------- thèmes ---------- */
  for (const th of ['parchemin', 'systeme', 'anime']) {
    h = await mk(base({ settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now(), theme: th } })); T = h.t; T.applyTheme();
    await h.go('#/calcul'); await h.go('#/calcul/sub'); solve(h);
    check('thème ' + th + ' : exercice terminé sans erreur', h.w.document.documentElement.getAttribute('data-theme') === th && h.$('#csum') && h.$('#csum').dataset.result === 'ok' && h.errors.length === 0, h.errors.join('|')); }

  /* ---------- toutes les opérations et tous les paliers par le pavé ---------- */
  h = await mk(); T = h.t; unlock(h, 5); let widest = 0, summary = [];
  for (const op of ['add', 'sub', 'mul']) for (let p = 1; p <= 5; p++) {
    for (let n = 0; n < 4; n++) {
      await h.go('#/calcul'); await h.go('#/calcul/' + op + '/' + p); c = cur(h);
      const d0 = T.calcState(op).done; widest = Math.max(widest, c.run.grid.width);
      const nOrd = c.run.grid.order.length; solve(h);
      const okAll = h.$('#csum') && h.$('#csum').dataset.result === 'ok' && T.calcState(op).done === d0 + 1 && h.$$('#app .cell.ok').length === nOrd - (c.run.grid.comma ? 1 : 0);
      if (!okAll) summary.push(op + p + ':' + J(c.ex.terms));
    }
  }
  check('60 exercices (3 op × 5 paliers × 4) résolus au pavé, tous réussis', summary.length === 0, summary.join(' '));
  check('largeur maximale des grilles : 8 colonnes ou moins', widest <= 8, widest);
  noErr(h, 'toutes opérations');

  /* ---------- multiplication : un seul chiffre au multiplicateur ---------- */
  h = await mk(); T = h.t; await h.go('#/calcul/mul'); c = cur(h);
  check('mul P1 : la ligne de produit EST le résultat (libellé « Résultat »)', c.run.grid.lines.every(l => l.label !== 'result') && h.$$('#app .crow').some(r => /Résultat/.test(r.getAttribute('aria-label'))) && h.$$('#app .crow[data-line="partial"]').length === 1);
  check('mul P1 : multiplicateur et multiplicande visibles', h.$$('#app .crow[data-line="term"]').length === 2);
  solve(h); check('mul P1 : résolue', h.$('#csum').dataset.result === 'ok');
  h = await mk(); T = h.t; unlock(h, 5); await h.go('#/calcul/mul/3'); c = cur(h);
  check('mul P3 : lignes partielles étiquetées (premier / deuxième produit)', h.$$('#app .crow[data-line="partial"]').length === 2 && /unités/.test(h.$$('#app .crow[data-line="partial"]')[0].getAttribute('aria-label')) && /dizaines/.test(h.$$('#app .crow[data-line="partial"]')[1].getAttribute('aria-label')), h.$$('#app .crow[data-line="partial"]').map(r => r.getAttribute('aria-label')).join('|'));
  check('mul P3 : le zéro de décalage est une case à saisir', c.run.grid.order.some(x => x.id === 'p1_0') && !!h.$('#app .cell[data-id="p1_0"]'));

  /* ---------- décimaux ---------- */
  h = await mk(); T = h.t; unlock(h, 5);
  for (const op of ['add', 'sub']) {
    await h.go('#/calcul/' + op + '/5'); c = cur(h);
    const commas = h.$$('#app .cell.given').filter(x => x.textContent.trim() === ',');
    check(op + ' P5 : virgule = case fixe non éditable (span, pas un bouton)', commas.length >= 2 && commas.every(x => x.tagName !== 'BUTTON') && h.$$('#app .cell[data-kind="comma"]').length === 0);
    check(op + ' P5 : la case active n\'est jamais la virgule', h.$$('#app .cell.active').length === 1 && h.$('#app .cell.active').textContent.trim() === '');
    solve(h); check(op + ' P5 : résolu', h.$('#csum').dataset.result === 'ok');
  }
  await h.go('#/calcul/mul/5'); c = cur(h); a = answers(c.run); const dec = c.run.grid.comma.after;
  const t0 = h.$$('#app .crow[data-line="term"]')[0];
  check('mul P5 : le multiplicande s\'affiche avec sa virgule', t0.querySelectorAll('.cm').length === 1 && t0.querySelector('.cm').dataset.pos === String(dec - 1) && /virgule/.test(t0.getAttribute('aria-label')), t0.outerHTML);
  check('mul P5 : avant l\'étape virgule, zones inactives', h.$$('#app .slot').length >= 1 && h.$$('#app .slot').every(s => s.disabled && !s.classList.contains('active')));
  for (let i = 0; i < a.length - 1; i++) press(h, a[i]);
  const act = c.run.active();
  check('mul P5 : à l\'étape virgule, active() neutre', act.kind === 'comma-choice' && act.expected === undefined);
  const slots = h.$$('#app .slot');
  check('mul P5 : zones tactiles entre les chiffres, aucune surlignée, aucune case .active', slots.length === act.slots && slots.length >= 1 && h.$$('#app .cell.active').length === 0 && slots.every(s => !s.disabled && !s.classList.contains('active') && s.getAttribute('aria-current') === null));
  check('mul P5 : les zones sont indiscernables (même classe, pas d\'attribut de bonne réponse)', new Set(slots.map(s => s.className)).size === 1 && slots.every(s => !/expected|answer|correct/.test(s.outerHTML)), slots.map(s => s.outerHTML).join('\n'));
  check('mul P5 : zones ≥ 44 px (feuille de style)', /\.slot[^{]*\{[^}]*min-height: 44px/.test(css));
  const badK = slots.map(s => Number(s.dataset.k)).find(k => k !== dec);
  if (badK !== undefined) {
    h.$$('#app .slot').find(s => Number(s.dataset.k) === badK).click();
    const sl = () => h.$$('#app .slot');
    check('virgule : mauvais choix → zone .ko (✗), message « virgule »', sl().find(s => Number(s.dataset.k) === badK).classList.contains('ko') && h.$('#cmsg').textContent.includes(T.CALC_MSG.comma) && sl().filter(s => s.classList.contains('ok') || s.classList.contains('rev')).length === 0, h.$('#cmsg').textContent);
    h.$$('#app .slot').find(s => Number(s.dataset.k) === badK).click();
    check('virgule : second échec → bonne zone révélée (.rev), exercice non réussi', h.$$('#app .slot').find(s => Number(s.dataset.k) === dec).classList.contains('rev') && h.$('#csum').dataset.result === 'ko' && /virgule/i.test(h.$('#csum .errs').textContent));
  } else check('virgule : un seul choix possible', true);
  await h.go('#/calcul'); await h.go('#/calcul/mul/5'); c = cur(h); a = answers(c.run); solve(h);
  check('mul P5 : bonne virgule → réussi, zone .ok visible', h.$('#csum').dataset.result === 'ok' && h.$$('#app .slot.ok').length === 1 && Number(h.$('#app .slot.ok').dataset.k) === c.run.grid.comma.after);
  await h.go('#/calcul'); await h.go('#/calcul/mul/5'); c = cur(h); a = answers(c.run);
  for (let i = 0; i < a.length - 1; i++) press(h, a[i]);
  press(h, '0'); press(h, String(c.run.active().slots + 1 > 9 ? 9 : c.run.active().slots + 1));
  check('virgule : 0 ou hors plage ignorés (pas une erreur)', c.run.result().errors.length === 0 && c.run.active() && c.run.active().kind === 'comma-choice');
  key(h, String(c.run.grid.comma.after));
  check('virgule : le clavier physique (nombre de décimales) marche', h.$('#csum') && h.$('#csum').dataset.result === 'ok');
  noErr(h, 'décimaux');

  /* ---------- retenues facultatives : toucher puis taper ---------- */
  h = await mk(base({ activity: { days: [], calc: { add: { p: 2, r: [], done: 0 } } } })); T = h.t; await h.go('#/calcul/add/2'); c = cur(h);
  const oc = (() => { for (const l of c.run.grid.lines) for (const x of l.cells) if (x && x.optional && x.expected) return x; })();
  check('prérequis : une retenue attendue existe au palier 2', !!oc);
  const el = () => h.$('#app .cell[data-id="' + oc.id + '"]');
  const act0 = h.$('#app .cell.active').dataset.id;
  el().click(); press(h, oc.expected);
  check('retenue juste : verte (✓), curseur inchangé', el().classList.contains('ok') && el().querySelector('.mk').textContent === '✓' && h.$('#app .cell.active').dataset.id === act0 && !el().classList.contains('sel'));
  el().click();
  check('retenue juste : non resélectionnable', !el().classList.contains('sel'));
  h.$$('#app .cell.opt').filter(x => !x.classList.contains('ok'))[0].click(); h.$('#app .cell.active').click();
  check('toucher la case active annule la sélection d\'une retenue', h.$$('#app .cell.sel').length === 0);
  const a4 = answers(c.run); press(h, a4[0]);
  check('sans sélection : la saisie va à la case active', c.run.state(c.run.grid.order[0].id).status === 'ok');
  { const empties = h.$$('#app .cell.opt'); check('retenues : jamais la case active du curseur', empties.every(x => !x.classList.contains('active'))); }

  /* ---------- styles : texte de la feuille ---------- */
  const at = css.indexOf('Atelier de calcul'); const blk = at >= 0 ? css.slice(at) : '';
  const stripped = (() => { let s = blk, out = '', i = 0; const re = /@media[^{]*\{/g; let m, last = 0; while ((m = re.exec(s))) { let d = 1, j = m.index + m[0].length; while (j < s.length && d) { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; } const body = s.slice(m.index, j); out += s.slice(last, m.index) + (/no-preference/.test(m[0]) ? '' : body); last = j; re.lastIndex = j; } return out + s.slice(last); })();
  check('CSS : bloc « Atelier de calcul » en fin de feuille', at > css.length * 0.8, at + '/' + css.length);
  check('CSS : aucune couleur en dur (variables du thème)', !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(blk), (blk.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g) || []).join(' '));
  check('CSS : mouvement seulement sous no-preference', !/\b(animation|transition)\s*:/.test(stripped) && /prefers-reduced-motion: no-preference/.test(blk), (stripped.match(/\b(animation|transition)\s*:[^;]*/g) || []).join(' '));
  check('CSS : cases 44 px minimum et pavé 44 px minimum', /\.cgrid button\.cell[^{]*\{[^}]*min-height: 44px/.test(blk) && /\.pad button[^{]*\{[^}]*min-height: 44px/.test(blk) && /\.pad button[^{]*\{[^}]*min-width: 44px/.test(blk) || /\.pad \.key[^{]*\{[^}]*min-height: 44px/.test(blk));
  check('CSS : grille rétrécissable (minmax(0), pas de débordement)', /minmax\(0/.test(blk) && /\.cgrid[^{]*\{[^}]*max-width: 100%/.test(blk) || /minmax\(0/.test(blk));
  check('CSS : cases réduites dès 6 colonnes (.dense)', /\.cgrid\.dense/.test(blk));
  { const rule = (sel) => { const m = new RegExp('(?:^|\\n)' + sel.replace(/[.]/g, '\\.') + ' \\{([^}]*)\\}').exec(blk); return m ? m[1] : ''; };
    const ra = rule('html .cgrid button.cell.active');
    check('CSS : case active = contour 3 px ET bordure 3 px (pas la couleur seule), règle de base sans mode .optmode', /outline: [3-9]px solid/.test(ra) && /border-width: [3-9]px/.test(ra), ra);
    check('CSS : texte des cases ok / ko / révélée / active explicite, prioritaire sur « html[data-theme] button.ok »', ['ok', 'ko', 'rev', 'active'].every(k => /color: var\(--text\)/.test(rule('html .cgrid button.cell.' + k))) && ['ok', 'ko', 'rev'].every(k => /color: var\(--text\)/.test(rule('html .cgrid button.slot.' + k))), ['ok', 'ko', 'rev', 'active'].map(k => k + ':' + rule('html .cgrid button.cell.' + k).length).join(' ')); }
  check('CSS : états ok / ko / révélée distincts autrement que par la couleur', /\.cell\.rev[^{]*\{[^}]*dashed/.test(blk) && /\.cell\.ok[^{]*\{[^}]*border/.test(blk) && /\.mk/.test(blk));
  check('CSS : pavé collant en bas (pouce)', /\.pad[^{]*\{[^}]*sticky/.test(blk) || /\.padwrap[^{]*\{[^}]*sticky/.test(blk));
  check('CSS : toucher sans zoom (manipulation)', /touch-action: manipulation/.test(blk));

  /* ---------- contraste du texte des cases dans les 4 thèmes (variables lues dans styles.css, mélange color-mix en sRGB) ---------- */
  { const blockOf = start => { const i = css.indexOf(start); return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)); };
    const vars = txt => Object.fromEntries([...txt.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map(m => [m[1], m[2]]));
    const dark = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'));
    const light = vars(blockOf(':root {')), dk = vars(css.slice(css.indexOf('@media (prefers-color-scheme: dark)'), css.indexOf('@media (prefers-color-scheme: dark)') + 700));
    const themes = { 'parchemin (clair)': light, 'parchemin (sombre)': Object.assign({}, light, dk), 'système': Object.assign({}, light, vars(blockOf('html[data-theme="systeme"] {'))), 'anime': Object.assign({}, light, vars(blockOf('html[data-theme="anime"] {'))) };
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, pct, b) => rgb(a).map((v, i) => v * pct / 100 + rgb(b)[i] * (100 - pct) / 100);
    const lum = c => { const l = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const specs = [['ok', 'ok', 16], ['ko', 'ko', 14], ['révélée', 'warn', 18], ['active', 'primary', 14]];
    for (const [tn, v] of Object.entries(themes)) {
      const worst = specs.map(([n, k, pc]) => [n, ratio(rgb(v.text), mix(v[k], pc, v.card))]).concat([['neutre', ratio(rgb(v.text), rgb(v.card))]]).sort((x, y) => x[1] - y[1])[0];
      check('contraste ≥ 4,5 : thème ' + tn + ' (pire cas ' + worst[0] + ' ' + worst[1].toFixed(1) + ':1)', worst[1] >= 4.5 && v.text && v.card && v.ok && v.ko && v.warn && v.primary, JSON.stringify(v)); }
  }

  /* ---------- aucune fuite de la bonne valeur, ≥ 200 exercices : la grille rendue ne dépend pas de ce qui est attendu ---------- */
  { const hh = await mk(); const TT = hh.t; let n = 0, bad = [];
    const swap = d => String((Number(d) + 3) % 10);
    for (const op of ['add', 'sub', 'mul']) for (let p = 1; p <= 5; p++) for (let i = 0; i < 15; i++) {
      const ex = TT.genOp(op, p, lcg(1000 * p + i + op.length)), run = TT.createRun(ex), g = run.grid;
      const g2 = JSON.parse(JSON.stringify(g));
      g2.lines.forEach(l => l.cells.forEach(c => { if (c && c.kind !== 'given') { if (c.kind === 'comma') c.expected = c.expected === ',' ? '' : ','; else if (/^\d$/.test(c.expected)) c.expected = swap(c.expected); else if (c.optional) c.expected = '7'; c.alt = { x: '9' }; } }));
      const a = answers(run), steps = [() => 0, () => { run.type(wrongOf(a[0])); }, () => { run.type(a[0]); run.type(a[1]); }];
      for (const st of steps) { st(); n++;
        const h1 = TT.gridHtml(g, run, { opt: null }), h2 = TT.gridHtml(g2, run, { opt: null });
        if (h1 !== h2) bad.push(op + p + '#' + i); } }
    check('fuite : ' + n + ' rendus de grille identiques avec des valeurs attendues altérées (tous attributs : data-*, title, aria-*, classes)', n >= 600 && bad.length === 0, bad.slice(0, 5).join(' ')); }

  /* ---------- ⌫ sur une retenue fausse puis nouvelle saisie fausse : la nouvelle valeur est visible ---------- */
  { const hh = await mk(); await hh.go('#/calcul/add'); const o = hh.$('#app .cell.opt').dataset.id, el = () => hh.$('#app .cell[data-id="' + o + '"]');
    el().click(); press(hh, '5'); check('retenue : 1re saisie fausse visible', /5/.test(el().textContent));
    el().click(); press(hh, 'back'); check('retenue : ⌫ vide l\'affichage', el().textContent.replace(/[✓✗!]/g, '').trim() === '' && !el().classList.contains('ko'));
    el().click(); press(hh, '6'); check('retenue : nouvelle saisie fausse après ⌫ visible (ko, « 6 »)', el().classList.contains('ko') && /6/.test(el().textContent), el().outerHTML); }

  /* ---------- « Un autre », focus, récapitulatif nommé, message visible, hub ---------- */
  { const hh = await mk(base({ activity: { days: [], calc: { add: { p: 2, r: [1, 1, 1, 1], done: 4 } } } })); await hh.go('#/calcul'); await hh.go(hh.$('a[href="#/calcul/add/2"]').getAttribute('href'));
    check('lien du palier courant : pas de « Rejeu »', cur(hh).p === 2 && !/Rejeu/.test(hh.$('.atl-series').textContent));
    solve(hh);
    check('série gagnée : palier 3 débloqué', /Palier 3 débloqué/.test(sumTxt(hh)) && hh.t.calcState('add').p === 3);
    check('récapitulatif : région nommée', hh.$('#csum').getAttribute('role') === 'region' && /Récapitulatif/.test(hh.$('#csum').getAttribute('aria-label')));
    hh.$('#cnext').click();
    check('« Un autre » après un lien du palier courant : reprend le palier courant (3), pas de « Rejeu »', cur(hh).p === 3 && !/Rejeu/.test(hh.$('.atl-series').textContent), cur(hh).p);
    check('« Un autre » : focus sur la case active', hh.w.document.activeElement === hh.$('#app .cell.active') && !!hh.$('#app .cell.active'), hh.w.document.activeElement && hh.w.document.activeElement.outerHTML.slice(0, 80));
    solve(hh); await hh.go('#/calcul'); await hh.go(hh.$('a[href="#/calcul/add/1"]').getAttribute('href')); solve(hh); hh.$('#cnext').click();
    check('rejeu d\'un vrai palier inférieur : « Un autre » reste à ce palier', cur(hh).p === 1 && /Rejeu/.test(hh.$('.atl-series').textContent));
    const hb = await mk(); await hb.go('#/calcul');
    check('hub : liens et barres nommés par opération', hb.$$('#app .atelier-op a.btn').every(a => /Commencer : /.test(a.getAttribute('aria-label'))) && new Set(hb.$$('#app [role=progressbar]').map(x => x.getAttribute('aria-label'))).size === 4);
    const hm = await mk(); await hm.go('#/calcul/add'); const cm = hm.$('#cmsg');
    check('message de diagnostic : dans le bloc collant du pavé (toujours visible avec lui)', !!cm && cm.parentElement.id === 'cpadwrap' && /sticky/.test(css.slice(css.indexOf('Atelier de calcul')).match(/\.padwrap \{[^}]*\}/)[0]), cm && cm.parentElement.id); }

  /* ---------- consigne de l'étape virgule, phrase sur les petites cases, pavé et repères d'emprunt ---------- */
  { const hh = await mk(base({ activity: { days: [], calc: { mul: { p: 5, r: [], done: 0 } } } })); await hh.go('#/calcul/mul/5'); const cc = cur(hh), aa = answers(cc.run);
    const hint = () => hh.$('.atl-hint'), shown = () => !!hint() && !hint().hidden;
    check('avant l\'étape virgule : phrase sur les petites cases affichée, pas de consigne virgule', shown() && !/virgule/i.test(hh.$('#cmsg').textContent));
    for (let i = 0; i < aa.length - 1; i++) press(hh, aa[i]);
    check('étape virgule : consigne claire dans le statut', hh.$('#cmsg').textContent.includes('Où mettre la virgule dans le résultat ? Touche l’endroit.') && hh.$('#cmsg').getAttribute('role') === 'status', hh.$('#cmsg').textContent);
    check('étape virgule : phrase sur retenues/emprunts masquée', !shown());
    check('phrase facultative : seulement avec des cases facultatives, jamais à l\'étape virgule', hh.t.atlHintOn(cc.run.grid, false) === true && hh.t.atlHintOn(cc.run.grid, true) === false && hh.t.atlHintOn({ lines: [{ cells: [{ id: 'a', kind: 'digit', optional: false }, null] }] }, false) === false && hh.t.atlHintOn({ lines: [] }, false) === false);
    const h2 = await mk(); await h2.go('#/calcul/add'); check('addition : pas de consigne virgule', !/virgule/i.test(h2.$('#cmsg').textContent) && !h2.$('.atl-hint').hidden); }
  { const hs = await mk(base({ activity: { days: [], calc: { sub: { p: 2, r: [], done: 0 } } } })); await hs.go('#/calcul/sub/2');
    const run = cur(hs).run, g = run.grid, W = g.width, q = sel => hs.$$('#app ' + sel);
    const bts = q('.cell[data-id^="bt"]'), bns = q('.cell[data-id^="bn"]'), t0 = q('.crow[data-line="term"]')[0];
    check('emprunt écrit : cases « 1 à côté » (bt) dans la cellule du chiffre du haut, facultatives (data-kind opt), une par colonne sauf la tête', bts.length === W - 2 && bts.every(x => x.tagName === 'BUTTON' && x.dataset.kind === 'opt' && x.classList.contains('opt') && x.classList.contains('bt') && x.parentElement.classList.contains('given') && t0.contains(x)), bts.length + '/' + W);
    check('emprunt écrit : « 1 à côté » : libellé « Dizaine empruntée à côté des … », sans chiffre, sans ancien libellé', bts.every(x => /^Dizaine empruntée à côté des (unités|dizaines|centaines|milliers)(, faux : \d|, juste : \d|, sélectionnée)?$/.test(x.getAttribute('aria-label')) && !/\d/.test(x.getAttribute('aria-label'))) && !q('.cell').some(x => /Emprunt facultatif/.test(x.getAttribute('aria-label'))), bts.map(x => x.getAttribute('aria-label')).join('|'));
    check('emprunt écrit : « nouvelle valeur » (bn) : ligne au-dessus du terme du haut, une case par colonne sauf les unités, libellé « Nouvelle valeur du chiffre des … barré »', bns.length === W - 2 && bns.every(x => x.tagName === 'BUTTON' && x.dataset.kind === 'opt' && /^Nouvelle valeur du chiffre des (dizaines|centaines|milliers|dizaines de milliers) barré$/.test(x.getAttribute('aria-label')) && x.closest('.crow').dataset.line === 'borrow-new') && q('.crow').findIndex(r => r.dataset.line === 'borrow-new') < q('.crow').indexOf(t0) && q('.crow[data-line="borrow-new"]').length === 1, bns.map(x => x.getAttribute('aria-label')).join('|'));
    check('emprunt écrit : ligne bt fondue dans le terme du haut (pas de rangée à part), rien sous le chiffre du bas, aucun repère +10 / +1', q('.crow[data-line="borrow-ten"]').length === 0 && q('.crow[data-line="borrow-bottom"]').length === 0 && q('.crow[data-line="borrow-top"]').length === 0 && q('.crow').every(r => r.children.length === W) && q('.cell .v').every(v => v.dataset.ph === undefined));
    check('emprunt écrit : cases vides sans texte, groupe étiqueté', bts.concat(bns).every(x => x.textContent === '') && /Nouvelles valeurs/.test(q('.crow[data-line="borrow-new"]')[0].getAttribute('aria-label')));
    const lend = g.lines.find(l => l.label === 'borrow-new').cells.findIndex(c => c && c.expected !== ''), bn = g.lines.find(l => l.label === 'borrow-new').cells[lend], top = () => q('.crow[data-line="term"]')[0].children[lend];
    check('chiffre du haut non barré avant toute saisie', !top().classList.contains('struck') && !/barré/.test(top().textContent));
    const gb = id => hs.$('#app .cell[data-id="' + id + '"]');
    gb(bn.id).click(); press(hs, bn.alt['borrow-same']);
    check('nouvelle valeur fausse (chiffre non diminué) : pas de chiffre barré, message borrow-same, facultative', !top().classList.contains('struck') && gb(bn.id).classList.contains('ko') && /Tu as barré le chiffre/.test(hs.$('#cmsg').textContent) && /facultative/.test(hs.$('#cmsg').textContent), hs.$('#cmsg').textContent);
    gb(bn.id).click(); press(hs, bn.expected);
    check('nouvelle valeur juste : le chiffre du haut de la colonne est barré (classe + « barré » pour le lecteur d\'écran), case verte avec ✓', top().classList.contains('struck') && /barré/.test(top().textContent) && top().textContent.replace(/\s*barré/, '').trim() !== '' && gb(bn.id).classList.contains('ok') && gb(bn.id).querySelector('.mk').textContent === '✓');
    check('un seul chiffre barré', q('.cell.given.struck').length === 1);
    const allCells = g.lines.flatMap(l => l.cells.filter(Boolean)), bt = bts.find(x => { const c = allCells.find(k => k.id === x.dataset.id); return c && c.expected === '1'; }) || bts[0]; gb(bt.dataset.id).click(); press(hs, '1');
    check('« 1 à côté » juste : verte (✓), sans barrer quoi que ce soit', gb(bt.dataset.id).classList.contains('ok') && q('.cell.given.struck').length === 1 && hs.$('#app .cell.active') !== null);
    const html0 = hs.t.gridHtml(run.grid, run, {});
    check('gridHtml pure : déterministe et chiffre barré présent', html0 === hs.t.gridHtml(run.grid, run, {}) && /given[^"]*struck/.test(html0));
    const ha = await mk(); await ha.go('#/calcul/add'); check('retenues d\'addition : pas de repère', ha.$$('#app .cell.opt .v').every(v => v.dataset.ph === undefined));
    check('CSS : plus de repère +10/+1 (data-ph) ; chiffre barré = line-through épais ; « 1 à côté » : bouton posé à gauche du chiffre du haut, ≥ 24 px de large, sans toucher la colonne voisine', !/data-ph/.test(blk) && /\.cell\.given\.struck[^{]*\{[^}]*text-decoration:[^;}]*line-through/.test(blk) && /\.cgrid button\.cell\.opt\.bt[^{]*\{[^}]*position: absolute/.test(blk) && /\.cgrid button\.cell\.opt\.bt[^{]*\{[^}]*left: 0/.test(blk)); }
  { const rule = /html \.pad button\.key \{([^}]*)\}/.exec(blk); const rr = rule ? rule[1] : '';
    check('CSS : touches du pavé = texte et fond du thème (contraste mesuré plus haut), prioritaire sur les styles par thème', /color: var\(--text\)/.test(rr) && /background: var\(--card\)/.test(rr), rr); }

  /* ---------- gridHtml pure ---------- */
  h = await mk(); T = h.t; const html = (op, p, seed) => { const ex = T.genOp(op, p, lcg(seed)), run = T.createRun(ex); return { ex, run, html: T.gridHtml(run.grid, run) }; };
  /* les grilles les plus larges de chaque palier (cherchées sur 600 tirages) : réduites, rétrécissables, et ≥ 44 px par case à 390 px */
  const dom = s => { const d = h.w.document.createElement('div'); d.innerHTML = s; return d; };
  const widestOf = (op, p) => { const rg = lcg(100 + p); let best = null; for (let i = 0; i < 600; i++) { const ex = T.genOp(op, p, rg), run = T.createRun(ex); if (!best || run.grid.width > best.run.grid.width) best = { ex, run, html: T.gridHtml(run.grid, run) }; } return best; };
  const mainPad = +/main \{[^}]*padding: (\d+)px/.exec(css)[1], wrapPad = +/\.cgridwrap \{[^}]*padding: \d+px (\d+)px/.exec(css)[1];
  const dense = /\.crow \{[^}]*gap: (\d+)px/.exec(css), denseGap = +/\.cgrid\.dense \.crow \{ gap: (\d+)px/.exec(css)[1];
  void dense;
  const avail = 390 - 2 * mainPad - 2 * 1 - 2 * wrapPad;
  for (const [name, op, p, minN] of [['sub P4', 'sub', 4, 7], ['add P3', 'add', 3, 7], ['mul P4', 'mul', 4, 8], ['add P5', 'add', 5, 8]]) {
    const g = widestOf(op, p), d = dom(g.html), root = d.querySelector('.cgrid'), tpl = root.getAttribute('style').match(/--cols:([^;]*)/)[1].split(/\s+(?![^(]*\))/);
    const fixed = tpl.filter(x => /^\d+px$/.test(x)).reduce((a, x) => a + parseInt(x), 0), fr = tpl.filter(x => /^minmax\(0,1fr\)$/.test(x)).length;
    const cellW = (avail - fixed - denseGap * (tpl.length - 1)) / fr;
    check(name + ' : ' + g.run.grid.width + ' colonnes, .dense, data-n, colonnes rétrécissables', g.run.grid.width >= minN && root.classList.contains('dense') && root.getAttribute('data-n') === String(g.run.grid.width) && tpl.length === g.run.grid.width && fr === tpl.filter(x => /minmax\(0/.test(x)).length, tpl.join('|'));
    check(name + ' : cases ≥ 44 px à 390 px (calcul : ' + cellW.toFixed(1) + ' px)', cellW >= 44, cellW);
    check(name + ' : rendu sans la moindre bonne valeur', [...d.querySelectorAll('.cell:not(.given):not(.empty)')].every(x => x.textContent.replace(/[✓✗!]/g, '').trim() === '' && x.dataset.st === 'pending'));
    check(name + ' : chaque ligne est un groupe étiqueté', [...d.querySelectorAll('.crow')].every(r => r.getAttribute('role') === 'group' && r.getAttribute('aria-label')));
    check(name + ' : un seul nombre de colonnes par ligne', [...d.querySelectorAll('.crow')].every(r => r.children.length === g.run.grid.width));
  }
  check('.tight à partir de 8 colonnes', dom(widestOf("mul", 4).html).querySelector('.cgrid').classList.contains('tight') && !dom(widestOf("add", 1).html).querySelector('.cgrid').classList.contains('dense'));
  check('gridHtml : déterministe', html('add', 2, 11).html === html('add', 2, 11).html);

  noErr(h, 'gridHtml');
  done();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
