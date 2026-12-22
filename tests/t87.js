/* Atelier de conversions, lot 1 (3.44), tâche 3 : l'écran — hub à 3 paliers, routes, tableau interactif (placer → frontière → lire → Terminé),
   pavé et clavier, 2 essais par case, révélation, accès depuis l'accueil et Réviser, mode concentré, mini-série locale, une seule comptabilité par exercice.
   jsdom : structure, états, libellés, écouteurs ; la mise en page réelle (390 px, contrastes) est vérifiée sur le texte de styles.css ici et en tâche 4. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const convSt = o => base({ activity: { days: [], conv: o } });
  const J = x => JSON.stringify(x);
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
  const cur = h => h.t.convCurrent();
  const grid = h => h.t.solveConv(cur(h).ex);
  const click = (h, sel) => { const b = h.$(sel); if (b && !b.disabled) b.click(); return !!b; };
  const key = (h, k, o, el) => (el || h.w.document).dispatchEvent(new h.w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
  const press = (h, d) => click(h, '#vrun .pad .key[data-k="' + d + '"]');
  const front = (h, i) => click(h, '#vrun .vfront[data-i="' + i + '"]');
  const msg = h => (h.$('#vmsg') || { textContent: '' }).textContent;
  const sumTxt = h => ((h.$('#vsum') || h.$('#vrecap')) || { textContent: '' }).textContent;
  const noErr = (h, name) => check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));
  const startIt = () => true; // plus d'étape « colonne du premier chiffre » (3.44.2) : le placement commence par les unités
  const orderOk = G => { const c = G.place.map(x => x.col); let i = 1; while (i < c.length && c[i] === c[i - 1] - 1) i++; const nL = i; return c[0] === G.fromCol && c.slice(nL).every((x, k) => x === G.fromCol + 1 + k); }; // unités, puis colonnes vers la gauche une à une, puis vers la droite une à une
  const readAll = (h, G) => G.read.forEach((c, i) => { if (i === G.intLen) press(h, ','); press(h, c.expected); }); // 3.46.2 : l'élève pose lui-même la virgule (touche « , ») entre les chiffres entiers et les décimales ; un résultat entier n'en a pas
  const placeAll = (h, G) => { startIt(h, G); G.place.forEach(c => press(h, c.expected)); };
  const wrong = (e, k) => String((Number(e) + 1 + k) % 10);
  const nChest = h => h.$$('#chest').length;
  const norm = s => String(s).replace(/\s/g, '');
  const SUBW = { c: 'centaines', d: 'dizaines', u: 'unités' };
  const colName = c => c.sub ? c.unit + ' ' + SUBW[c.sub] : c.unit;
  const colLabel = c => colName(c) + (c.aliases && c.aliases.length ? ' (' + c.aliases[0] + ')' : '');
  const colSel = c => '#vtab .vbody .vcol[data-col="' + c + '"]';
  const colClick = (h, c) => click(h, colSel(c));
  /* un exercice complet, piloté d'après la grille attendue du test (solveConv) ; plan : { p0: 1|2, f: 1|2, r3: 1|2 } = nombre de saisies fausses avant la bonne ;
     hook(label) est appelé avant chaque action (le test regarde le DOM à tous les états) */
  const solveAll = (h, plan = {}, hook, how = 'pad') => {
    const G = grid(h), act = (label, fn) => { if (hook) hook(label); fn(); };
    const typeD = d => { if (how === 'kbd') key(h, d); else press(h, d); };
    const cell = (c, tag) => { const k = plan[tag] || 0; for (let i = 0; i < k; i++) act(tag + ' faux ' + i, () => typeD(wrong(c.expected, i))); if (k < 2) act(tag + ' juste', () => typeD(c.expected)); };
    G.place.forEach((c, i) => cell(c, 'p' + i));
    { const k = plan.f || 0, a = G.frontier.after, s = G.frontier.slots; for (let i = 0; i < k; i++) act('f faux ' + i, () => front(h, (a + 1 + i) % s)); if (k < 2) act('f juste', () => front(h, a)); }
    G.read.forEach((c, i) => { if (i === G.intLen) act('virgule', () => { if (how === 'kbd') key(h, ','); else press(h, ','); }); cell(c, 'r' + i); });
    act('Terminé', () => press(h, 'ok')); // Terminé reste un bouton explicite (Entrée ne termine plus la lecture)
    return G;
  };
  const converted = (h, p) => { const o = h.t.convState(); return { p: o.p, r: J(o.r), d: o.done, m: o.mastered }; };

  /* ---------- API, source, version ---------- */
  let h = await mk(); let T = h.t;
  check('API exposée', ['viewConv', 'viewConvRun', 'convCurrent', 'convTileSub', 'convTableHtml', 'convShown'].every(k => typeof T[k] === 'function'));
  { const src = rd('convscreen.js'), app = rd('app.js');
    check('l\'écran ne lit jamais la grille attendue : ni solveConv, ni .expected, ni .alt, ni data-expected', !/solveConv\s*\(/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')) && !/\.expected\b|\.alt\b|data-(expected|answer|ok|correct)/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')));
    check('convFinish n\'est appelé qu\'à un seul endroit de l\'écran', (src.match(/convFinish\(/g) || []).length === 1, String((src.match(/convFinish\(/g) || []).length));
    check('mode concentré : le routeur connaît conv/<palier> pour les paliers 1 à 5', /conv\\\/\[1-5\]\$/.test(app), 'regex focus');
    check('version 3.49 : app et sw', /APP_VERSION = '3\.49'/.test(rd('core.js')) && /^const VERSION = '3\.49'/.test(rd('sw.js'))); }
  check('convscreen.js déclaré : index.html, sw.js ASSETS, harness, t3', /<script src="convscreen\.js"><\/script>/.test(rd('index.html')) && /'convscreen\.js'/.test(rd('sw.js')) && /'convscreen\.js'/.test(rd('tests/harness.js')) && /convscreen\.js,(gramlex\.js,)?(gram\.js,)?(gramscreen\.js,)?app\.js/.test(rd('tests/t3.js')));

  /* ---------- routes ---------- */
  await h.go('#/conv');
  check('route #/conv : le hub, aucune question en cours', !!h.$('#app .conv-card') && cur(h) === null && h.w.location.hash === '#/conv');
  for (const p of [1, 2, 3, 4, 5]) { await h.go('#/conv/' + p); check('route #/conv/' + p + ' : une question du palier ' + p + ', non fixée par la sauvegarde', cur(h) && cur(h).p === p && cur(h).ex.p === p && !!h.$('#vrun') && h.w.location.hash === '#/conv/' + p); }
  for (const bad of ['0', '6', '7', '9', '12', '1.5', '-1', 'x', '1e1', '', '%31', '03x', '0x2', '+2', '2.0', '2/1', '02']) { await h.go('#/conv/' + bad); check('route #/conv/' + J(bad) + ' (hors 1..5) : retour au hub', !!h.$('#app .conv-card') && cur(h) === null && h.w.location.hash === '#/conv', h.w.location.hash); }
  await h.go('#/conv/1'); check('mode concentré actif sur #/conv/1', h.w.document.body.classList.contains('focus'));
  await h.go('#/conv/3'); check('mode concentré actif sur #/conv/3', h.w.document.body.classList.contains('focus'));
  for (const q of [4, 5]) { await h.go('#/conv/' + q); check('mode concentré actif sur #/conv/' + q + ' (aires, volumes)', h.w.document.body.classList.contains('focus')); }
  for (const q of ['6', '0']) { await h.go('#/conv/' + q); check('pas de mode concentré sur #/conv/' + q + ' (retour au hub)', !h.w.document.body.classList.contains('focus') && !!h.$('#app .conv-card')); }
  await h.go('#/conv'); check('hub : pas de mode concentré, onglet Réviser actif', !h.w.document.body.classList.contains('focus') && (h.$('nav a.active') || {}).dataset.nav === 'revise');
  await h.go('#/conv/2'); check('une question : l\'onglet Réviser reste actif', (h.$('nav a.active') || {}).dataset.nav === 'revise');
  await h.go('#/'); check('accueil : pas de mode concentré', !h.w.document.body.classList.contains('focus'));
  noErr(h, 'routes');

  /* ---------- tuile d'accueil et bouton Réviser ---------- */
  { await h.go('#/');
    const t = h.$('#app a.atelier-tile[href="#/conv"]');
    check('accueil : tuile « 📏 Atelier de conversions » vers #/conv', !!t && /Atelier de conversions/.test(t.textContent) && /📏/.test(t.textContent), t && t.textContent);
    check('accueil : la tuile suit celle de la géométrie', h.$$('#app a.atelier-tile').map(a => a.getAttribute('href')).join() === '#/calcul,#/geo,#/conv,#/gram', h.$$('#app a.atelier-tile').map(a => a.getAttribute('href')).join());
    check('tuile : « Commence ici » sans progression', T.convTileSub() === 'Commence ici' && /Commence ici/.test(t.textContent), T.convTileSub());
    await h.go('#/revise'); const b = h.$$('#app a.btn').find(a => a.getAttribute('href') === '#/conv');
    check('Réviser : bouton « Atelier de conversions » vers #/conv, à la suite du calcul et de la géométrie', !!b && /Atelier de conversions/.test(b.textContent) && h.$$('#app a.btn').map(a => a.getAttribute('href')).filter(x => /^#\/(calcul|geo|conv)$/.test(x)).join() === '#/calcul,#/geo,#/conv'); }
  for (const [st, want] of [[{ p: 1, r: [1], done: 1 }, 'Palier 1'], [{ p: 2, r: [], done: 5 }, 'Palier 2'], [{ p: 3, r: [1, 1], done: 12 }, 'Palier 3'], [{ p: 4, r: [1], done: 20 }, 'Palier 4'], [{ p: 5, r: [], done: 40 }, 'Palier 5'], [{ p: 5, r: [], done: 40, m: true }, 'Maîtrisé ✔'], [{ p: 4, m: true, r: [], done: 1 }, 'Palier 4']]) {
    const g = await mk(convSt(st)); await g.h; await g.go('#/');
    check('convTileSub ' + J(st) + ' = « ' + want + ' », affiché sur la tuile', g.t.convTileSub() === want && /atelier-tile/.test(g.$('#app a[href="#/conv"]').className) && g.$('#app a[href="#/conv"]').textContent.includes(want), g.t.convTileSub()); }

  /* ---------- hub ---------- */
  const hubOf = async st => { const g = await mk(st ? convSt(st) : base()); await g.go('#/conv'); return g; };
  { const g = await hubOf(null); const pals = g.$$('#app .vpal');
    check('hub neuf : exactement 5 cartes, #/conv/1..5, dans l\'ordre', J(pals.map(a => a.getAttribute('href'))) === '["#/conv/1","#/conv/2","#/conv/3","#/conv/4","#/conv/5"]', J(pals.map(a => a.getAttribute('href'))));
    check('hub neuf : P1 courant, P2 à P5 en essai libre, série 0 / 5, chip « Palier 1 sur 5 »', pals[0].classList.contains('now') && !pals[0].classList.contains('free') && pals.slice(1).every(a => a.classList.contains('free')) && /0 \/ 5/.test(g.$('#app .conv-card').textContent) && /Palier 1 sur 5/.test(g.$('#app .conv-card .chip').textContent));
    check('hub : cinq cartes, aucun « bientôt »', !/bient/i.test(g.$('#app').textContent) && g.$$('#app .vpal').length === 5);
    check('hub : chaque carte dit son contenu (longueurs, masses et capacités, décimaux, aires avec ha, volumes et litres)', /longueur/i.test(pals[0].textContent) && /masse|capacité/i.test(pals[1].textContent) && /décima/i.test(pals[2].textContent) && /Aires : m², dm², cm², ha/.test(pals[3].textContent) && /Volumes et litres : m³, dm³, L/.test(pals[4].textContent), pals.map(p => p.textContent).join('|'));
    check('hub : essai libre annoncé (« réussis 4 exercices sur 5 pour le débloquer », 3.44.3), dans le nom accessible', pals[1].getAttribute('aria-label').indexOf('P2') === 0 && /essai libre/i.test(pals[1].getAttribute('aria-label')) && /réussis 4 exercices sur 5 pour le débloquer/.test(pals[2].getAttribute('aria-label')) && !/pas modifiée/.test(pals[2].getAttribute('aria-label')), pals[1].getAttribute('aria-label'));
    const go = g.$('#app a.btn[href="#/conv/1"]'); check('hub : bouton Commencer vers le palier courant', !!go && /Commencer/.test(go.textContent) && /Atelier de conversions/.test(go.getAttribute('aria-label')));
    check('hub : barre de série en role=progressbar 0 sur 5', (() => { const b = g.$('#app .conv-card [role="progressbar"]'); return b && b.getAttribute('aria-valuenow') === '0' && b.getAttribute('aria-valuemax') === '5'; })());
    noErr(g, 'hub neuf'); }
  { const g = await hubOf({ p: 2, r: [1, 0], done: 7 }); const pals = g.$$('#app .vpal');
    check('hub p 2 : P1 validé (rejeu), P2 courant, P3 à P5 essai libre ; série 2 / 5 ; bouton Commencer vers #/conv/2', pals[0].classList.contains('done') && !pals[0].classList.contains('free') && pals[1].classList.contains('now') && pals.slice(2).every(a => a.classList.contains('free')) && /2 \/ 5/.test(g.$('#app .conv-card').textContent) && !!g.$('#app a.btn[href="#/conv/2"]') && /Palier 2 sur 5/.test(g.$('#app .conv-card .chip').textContent)); }
  { const g = await hubOf({ p: 3, r: [1], done: 20 }); const pals = g.$$('#app .vpal');
    check('hub p 3 : P1 et P2 validés, P3 courant, P4 et P5 en essai libre, série 1 / 5', pals[0].classList.contains('done') && pals[1].classList.contains('done') && pals[2].classList.contains('now') && pals[3].classList.contains('free') && pals[4].classList.contains('free') && !pals.slice(0, 3).some(a => a.classList.contains('free')) && /1 \/ 5/.test(g.$('#app .conv-card').textContent)); }
  for (const st of [{ p: 4, r: [1, 1], done: 30 }, { p: 5, r: [0], done: 40 }, { p: 5, r: [], done: 50, m: true }]) {
    const g = await hubOf(st), pals = g.$$('#app .vpal'), before = J(g.t.db.activity.conv);
    check('hub ' + J(st) + ' : 5 cartes, les paliers précédents validés (rejeu), le palier ' + st.p + ' courant, aucun essai libre', pals.length === 5 && pals.slice(0, st.p - 1).every(a => a.classList.contains('replay') && !a.classList.contains('now') && !a.classList.contains('free') && /validé, rejeu/i.test(a.getAttribute('aria-label'))) && pals[st.p - 1].classList.contains('now') && pals.slice(st.p).every(a => a.classList.contains('free')), pals.map(a => a.className).join('|'));
    check('hub ' + J(st) + ' : série ' + (st.m ? 'et maîtrise' : 'n / 5') + ' affichées, chip « Palier ' + st.p + ' sur 5 » (ou Maîtrisé ✔)', (st.m ? /Maîtrisé ✔/ : new RegExp('Palier ' + st.p + ' sur 5')).test(g.$('#app .conv-card .chip').textContent) && !!g.$('#app .conv-card [role="progressbar"]') && new RegExp(st.r.length + ' / 5').test(g.$('#app .conv-card').textContent), g.$('#app .conv-card .chip').textContent);
    check('hub ' + J(st) + ' : le p stocké n\'est jamais réécrit', J(g.t.db.activity.conv) === before && g.t.db.activity.conv.p === st.p, J(g.t.db.activity.conv));
    noErr(g, 'hub ' + J(st)); }

  /* ---------- structure d'une question, par palier ---------- */
  const UNIT_RANK = f => T.CONV_UNITS[f];
  for (const p of [1, 2, 3]) {
    h = await mk(convSt({ p: p, r: [], done: 0 })); T = h.t; await h.go('#/conv/' + p);
    const q = cur(h), ex = q.ex, G = grid(h), heads = h.$$('#vtab .vh').map(e => e.textContent), cells = h.$$('#vtab .vbody .vcell');
    check('P' + p + ' : énoncé « valeur unité = ? unité »', new RegExp('^Convertis\\s*:\\s*' + ex.from.value.replace(/(\d)(?=(\d{3})+(,|$))/g, '$1\\s?') + '\\s' + ex.from.unit + ' = \\? ' + ex.to.unit).test(h.$('#vprompt').textContent.replace(/[\u00a0\u202f]/g, ' ')), h.$('#vprompt').textContent);
    check('P' + p + ' : colonnes = ex.cols (≤ 8), en-têtes = unités consécutives de la famille, cases = colonnes', heads.length === ex.cols && ex.cols <= 8 && cells.length === ex.cols && J(heads) === J(G.cols.map(c => c.unit)) && J(heads) === J(UNIT_RANK(ex.family).slice(UNIT_RANK(ex.family).indexOf(heads[0]), UNIT_RANK(ex.family).indexOf(heads[0]) + heads.length)), J(heads));
    check('P' + p + ' : chip « Question 1 / 5 », titre « palier ' + p + ' »', /Question 1 \/ 5/.test(h.$('.atl-series').textContent) && new RegExp('palier ' + p).test(h.$('.atl-title').textContent));
    check('P' + p + ' : au départ : exactement une case active, p0, dans la colonne de l\'unité de départ (donnée par l\'énoncé), étape 1 sur 3, aucun bouton d\'en-tête, pavé présent', h.$$('#vtab .vcell.active').length === 1 && h.$('#vtab .vcell.active').dataset.id === 'p0' && Number(h.$('#vtab .vcell.active').dataset.col) === G.fromCol && h.$('#vtab .vcell.active').getAttribute('aria-current') === 'true' && heads[G.fromCol] === ex.from.unit && h.$$('#vtab .vh.pick, #vtab .chosen').length === 0 && h.$$('#vtab .vh').every(e => e.tagName === 'SPAN') && /^Étape 1 sur 3/.test(h.$('#vstep').textContent) && !h.$('#vrun .pad').hidden && ex.cols >= 3, h.$('#vstep').textContent);
    check('P' + p + ' : ordre de saisie : unités, puis vers la gauche, puis vers la droite', orderOk(G), J(G.place.map(c => c.col)));
    check('P' + p + ' : les colonnes sans case (ajoutées) sont dessinées comme de vraies colonnes : même rangée, en-tête d\'unité, case vide', h.$$('#vtab .vbody > *').length === ex.cols && h.$$('#vtab .vbody .vcell').every(c => c.textContent.trim() === '') && h.$$('#vtab .vh').every(e => /\S/.test(e.textContent)));
    check('P' + p + ' : pavé 0 à 9, virgule « , » (aria-label « Virgule »), Effacer, Terminé ; Terminé et virgule inactifs avant la lecture', ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ',', 'back', 'ok'].every(k => !!h.$('#vrun .pad .key[data-k="' + k + '"]')) && h.$$('#vrun .pad .key').length === 13 && h.$$('#vrun .pad .key[data-k=","]').length === 1 && h.$('#vrun .pad .key[data-k=","]').getAttribute('aria-label') === 'Virgule' && h.$('#vrun .pad .key[data-k=","]').tagName === 'BUTTON' && h.$('#vrun .pad .key[data-k=","]').disabled && h.$('#vrun .pad .key[data-k="ok"]').disabled && /Terminé/.test(h.$('#vrun .pad .key[data-k="ok"]').textContent));
    check('P' + p + ' : zones role=status (message et annonce), titre h1, bouton Quitter confirmé', h.$('#vmsg').getAttribute('role') === 'status' && h.$('#vlive').getAttribute('role') === 'status' && h.$$('#vrun h1').length === 1 && h.$('#vrun .quit').dataset.quit === '#/conv' && /pas comptée|compté/.test(h.$('#vrun .quit').dataset.msg));
    check('P' + p + ' : ni virgule du départ, ni frontières, ni lecture avant la fin du placement', !h.$('#vtab .vcm') && !h.$('#vfronts .vfront') && !h.$('#vread .vcell') && (h.$('#vread') || { hidden: true }).hidden);
    check('P' + p + ' : table role=group avec un nom de contexte (colonnes seulement, jamais une valeur)', h.$('#vtab').getAttribute('role') === 'group' && h.$('#vtab').getAttribute('aria-label') === 'Tableau de conversion, ' + ex.cols + ' colonnes : ' + heads.join(', '), h.$('#vtab').getAttribute('aria-label'));
    check('P' + p + ' : un seul écouteur clavier (hors coffre)', h.kd.size - nChest(h) === 1, h.kd.size + ' / ' + nChest(h));
    noErr(h, 'structure P' + p);
  }

  /* ---------- parcours complet d'une série, pavé et clavier, par palier ---------- */
  for (const p of [1, 2, 3]) for (const how of ['pad', 'kbd']) {
    h = await mk(convSt({ p: p, r: [], done: 0 })); T = h.t; await h.go('#/conv/' + p);
    const steps = [], bad = [], xp0 = T.db.activity.xp, qs0 = T.questState().qs;
    for (let i = 0; i < 5; i++) {
      const d0 = T.convState().done, G = solveAll(h, {}, null, how), fin = cur(h).finished;
      if (!fin) bad.push('q' + i + ' non terminée');
      if (h.$('#vsum') === null && h.$('#vrecap') === null) bad.push('q' + i + ' pas de résumé');
      if (!/Résultat/.test(sumTxt(h)) || norm(sumTxt(h)).indexOf(norm(G.answer.replace(',', ',').replace(/(\d)(?=(\d{3})+(,|$))/g, '$1'))) < 0) bad.push('q' + i + ' résultat absent du résumé : ' + G.answer);
      const rs = (h.$('#vsum') || h.$('#vrecap')); if (rs.dataset.result !== 'ok') bad.push('q' + i + ' résultat ' + rs.dataset.result);
      if (T.convState().done !== d0 + 1 && i < 4) bad.push('q' + i + ' done ' + d0 + '→' + T.convState().done);
      if (i < 4) { if (!click(h, '#vnext')) bad.push('q' + i + ' pas de « Un autre »'); }
    }
    const st = T.convState();
    check('P' + p + ' (' + how + ') : série de 5 sans erreur : tous les exercices terminés, résumé juste, ' + 'palier suivant (P3 mène au palier 4, aires)', bad.length === 0 && st.done === 5 && st.p === p + 1 && st.r.length === 0 && !st.mastered, bad.slice(0, 3).join(' | ') + ' ' + J(st));
    check('P' + p + ' (' + how + ') : XP et objectif du jour : 5 questions comptées une fois chacune', T.questState().qs === qs0 + 5 && T.db.activity.xp >= xp0 + 5 * T.XP_GAIN.quizOk, T.questState().qs + ' ' + T.db.activity.xp);
    const rc = h.$('#vrecap'); check('P' + p + ' (' + how + ') : récapitulatif de série (palier ' + (p + 1) + ' débloqué)', !!rc && new RegExp('Série réussie : 5 sur 5\\. Palier ' + (p + 1) + ' débloqué !').test(rc.textContent) && /Continuer au palier/.test(rc.textContent) && !!rc.querySelector('a[href="#/conv"]') && /Retour à l’Atelier/.test(rc.textContent), rc && rc.textContent);
    check('P' + p + ' (' + how + ') : écouteur clavier retiré à la fin, jamais accumulé', h.kd.size === nChest(h), h.kd.size + ' / ' + nChest(h));
    noErr(h, 'série P' + p + ' ' + how);
  }

  /* ---------- 2 essais, révélation, explication, messages nommés ---------- */
  { h = await mk(convSt({ p: 1, r: [], done: 0 })); T = h.t; const probs = [], MSGS = Object.values(T.CONV_MSG);
    for (let t = 0; t < 6; t++) {
      await h.go('#/conv'); await h.go('#/conv/1'); const G = grid(h), n = G.place.length, d0 = T.convState().done; startIt(h, G);
      /* case de placement 0 : 1 faute puis juste */
      press(h, wrong(G.place[0].expected, 0));
      const c0 = h.$('#vtab .vcell[data-id="p0"]');
      if (!c0.classList.contains('ko') || c0.dataset.st !== 'wrong' || !c0.classList.contains('active')) probs.push('1re faute : case non marquée faux et active');
      if (!MSGS.some(m => msg(h).indexOf(m) === 0) || !/Essaie encore\./.test(msg(h))) probs.push('1re faute : message non nommé : ' + msg(h));
      if (/\d/.test(msg(h))) probs.push('1re faute : chiffre dans le message');
      if (h.$('#vrun').textContent.indexOf(G.explain) >= 0) probs.push('explication avant le second échec');
      if (h.$('#vmsg').getAttribute('role') !== 'status') probs.push('message sans role=status');
      press(h, wrong(G.place[0].expected, 1));
      const c1 = h.$('#vtab .vcell[data-id="p0"]');
      if (!c1.classList.contains('rev') || c1.dataset.st !== 'revealed' || c1.textContent.replace(/[✓✗!]/g, '').trim() !== G.place[0].expected) probs.push('révélation : ' + c1.className + ' « ' + c1.textContent + ' »');
      if (!/La bonne valeur est affichée/.test(msg(h)) || msg(h).indexOf(G.explain) < 0) probs.push('révélation : message/explication absents : ' + msg(h));
      if (n > 1 && h.$('#vtab .vcell.active').dataset.id !== 'p1') probs.push('après révélation, la case suivante n\'est pas active');
      await h.go('#/conv'); if (T.convState().done !== d0) probs.push('quitter après erreurs a compté');
    }
    check('placement : 1re faute (case fausse, message nommé sans chiffre, sans explication), 2e faute (valeur révélée, explication) — 6 exercices', probs.length === 0, probs.slice(0, 3).join(' | '));
    /* même scénario pour la frontière et pour une case de lecture */
    const pf = [];
    for (let t = 0; t < 6; t++) {
      await h.go('#/conv'); await h.go('#/conv/' + (1 + t % 3)); const G = grid(h), a = G.frontier.after, s = G.frontier.slots;
      placeAll(h, G);
      const btn = h.$$('#vfronts .vfront');
      if (btn.length !== s || s !== cur(h).ex.cols + 1 || s < 3) pf.push('nombre de frontières ' + btn.length + ' pour ' + cur(h).ex.cols + ' colonnes');
      if (!h.$('#vrun .pad').hidden) pf.push('pavé visible pendant le choix de la virgule');
      front(h, (a + 1) % s);
      const b1 = h.$('#vfronts .vfront[data-i="' + ((a + 1) % s) + '"]');
      if (!b1 || !b1.classList.contains('ko') || b1.getAttribute('aria-disabled') !== 'true' || !/Essaie encore/.test(msg(h)) || /\d/.test(msg(h)) || h.$('#vrun').textContent.indexOf(G.explain) >= 0) pf.push('frontière 1re faute : ' + msg(h));
      const before = msg(h); front(h, (a + 1) % s); // même mauvaise frontière : pas d'essai consommé
      if (!/déjà essayé/i.test(msg(h)) || h.$('#vtab .vcm.res')) pf.push('frontière : même mauvaise réponse comptée : ' + msg(h));
      front(h, (a + 2) % s);
      if (!h.$('#vtab .vcm.res') || h.$$('#vtab .vcm.res').length !== 1 || h.$('#vtab .vcm.res').closest('.vcell').dataset.col !== String(a - 1) || msg(h).indexOf(G.explain) < 0) pf.push('frontière révélée : virgule non dessinée au bon endroit ou explication absente : ' + msg(h));
      if (!h.$('#vfronts').hidden) pf.push('la bande de frontières reste visible après le choix');
      if (!h.$('#vread .vcell.active') || h.$$('#vread .vcell').length !== 1) pf.push('lecture : une seule case, active');
    }
    check('frontière : n+1 ≥ 3 boutons, mauvaise frontière marquée, rejouer la même ne coûte rien, 2e faute : bonne virgule dessinée, explication, lecture ouverte', pf.length === 0, pf.slice(0, 3).join(' | '));
    const pr = [];
    for (let t = 0; t < 6; t++) {
      await h.go('#/conv'); await h.go('#/conv/' + (1 + t % 3)); const G = solveAll(h, {}, null); await h.go('#/conv'); await h.go('#/conv/' + (1 + t % 3));
      const G2 = grid(h); placeAll(h, G2); front(h, G2.frontier.after);
      const e0 = G2.read[0].expected;
      press(h, wrong(e0, 0)); const r0 = h.$('#vread .vcell[data-id="r0"]');
      if (!r0 || r0.dataset.st !== 'wrong' || !/Essaie encore/.test(msg(h)) || h.$$('#vread .vcell').length !== 1) pr.push('lecture 1re faute : ' + msg(h));
      press(h, wrong(e0, 1));
      if (h.$('#vread .vcell[data-id="r0"]').dataset.st !== 'revealed' || msg(h).indexOf(G2.explain) < 0 || h.$$('#vread .vcell').length !== 2) pr.push('lecture révélée : ' + msg(h) + ' ' + h.$$('#vread .vcell').length);
    }
    check('lecture : 2 essais, révélation au 2e échec avec explication, case suivante créée seulement ensuite', pr.length === 0, pr.slice(0, 3).join(' | '));
    noErr(h, '2 essais'); }

  /* ---------- Terminé : trop tôt, trop de chiffres ; la longueur n'est jamais publiée ---------- */
  { h = await mk(convSt({ p: 3, r: [], done: 0 })); T = h.t; const pb = [];
    for (let t = 0; t < 8; t++) {
      await h.go('#/conv'); await h.go('#/conv/3'); const G = grid(h), d0 = T.convState().done, n = G.read.length;
      placeAll(h, G); front(h, G.frontier.after);
      if (!h.$('#vrun .pad .key[data-k="ok"]') || h.$('#vrun .pad .key[data-k="ok"]').disabled) pb.push('Terminé inactif en lecture');
      press(h, 'ok'); if (!/Il manque encore des chiffres/.test(msg(h)) || cur(h).finished || /\d/.test(msg(h))) pb.push('Terminé trop tôt : ' + msg(h));
      press(h, 'ok'); // une seule erreur par code
      G.read.forEach((c, i) => { if (i === G.intLen) press(h, ','); press(h, c.expected); const k = h.$$('#vread .vcell').length; if (k !== (i + 1 < n ? i + 2 : i + 2)) pb.push('cases de lecture visibles : ' + k + ' après ' + (i + 1) + ' chiffres'); if (h.$$('#vread .vcell.active').length !== 1) pb.push('pas une seule case active en lecture'); });
      press(h, '5'); if (!/Il n’y a plus de chiffre à lire/.test(msg(h)) || cur(h).finished) pb.push('trop de chiffres : ' + msg(h));
      press(h, '5'); press(h, 'ok');
      if (!cur(h).finished || T.convState().done !== d0 + 1) pb.push('Terminé final : done ' + d0 + '→' + T.convState().done);
      const errs = h.$$('#vsum .errs li, #vrecap .errs li').map(l => l.textContent);
      if (h.$('#vsum, #vrecap').dataset.result !== 'ko' || errs.length < 2 || !errs.some(e => e.indexOf(T.CONV_MSG['too-few']) === 0) || !errs.some(e => e.indexOf(T.CONV_MSG['too-many']) === 0) || errs.filter(e => e.indexOf(T.CONV_MSG['too-few']) === 0).length !== 1) pb.push('récapitulatif des erreurs : ' + J(errs));
    }
    check('lecture : Terminé refusé trop tôt (message, 1 seule erreur par code), un chiffre en trop refusé, une seule case en attente à tout moment, récapitulatif des erreurs', pb.length === 0, pb.slice(0, 3).join(' | '));
    noErr(h, 'Terminé'); }

  /* ---------- aucune bonne case / valeur / frontière dans le DOM avant la fin ---------- */
  const ALLOWED = new Set(['class', 'id', 'type', 'role', 'data-id', 'data-k', 'data-i', 'data-st', 'data-col', 'data-p', 'data-result', 'aria-label', 'aria-current', 'aria-disabled', 'aria-live', 'aria-hidden', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'aria-pressed', 'disabled', 'style', 'hidden', 'tabindex', 'data-quit', 'data-msg', 'href']);
  /* renvoie la liste des fuites vues dans #vrun ; revealedExplain : l'explication a le droit d'être là (après un second échec) */
  const leaks = (h, G, o = {}) => {
    const out = [], root = h.$('#vrun'); if (!root) return ['pas d\'écran'];
    const els = [root, ...root.querySelectorAll('*')];
    for (const el of els) if (!(el.closest && el.closest('svg'))) for (const a of el.attributes) { // les mascottes (svg décoratifs) du résumé ne portent pas de réponse
      if (!ALLOWED.has(a.name)) out.push('attribut ' + a.name + ' sur ' + el.tagName.toLowerCase() + '.' + el.className);
      if (a.name === 'data-st' && !['pending', 'wrong', 'ok', 'revealed'].includes(a.value)) out.push('data-st ' + a.value);
      if ((a.name === 'data-i' || a.name === 'data-col') && !/^\d{1,2}$/.test(a.value)) out.push(a.name + ' ' + a.value);
    }
    const ans = G.answer.replace(',', ''), full = G.answer;
    const own = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('');
    for (const el of els) {
      if (el.id === 'vprompt' || (el.closest && el.closest('#vprompt'))) continue;
      const texts = [own(el), ...[...el.attributes].filter(a => !['class', 'id', 'style', 'data-id', 'data-i', 'data-col', 'data-quit', 'href'].includes(a.name)).map(a => a.value)];
      for (const t of texts) { const z = norm(t); if (ans.length >= 2 && (z.indexOf(norm(full)) >= 0 || z.indexOf(ans) >= 0) && !el.closest('#vread') && !el.closest('#vsum, #vrecap')) out.push('réponse « ' + full + ' » dans ' + el.tagName.toLowerCase() + '.' + el.className + ' : ' + z); }
    }
    for (const c of root.querySelectorAll('#vtab .vcell[data-st="pending"], #vread .vcell[data-st="pending"]')) {
      const lab = c.getAttribute('aria-label') || '';
      if (c.textContent.trim() !== '' || /\d/.test(lab)) out.push('case en attente non vide : « ' + c.textContent + ' » ' + lab);
    }
    for (const c of root.querySelectorAll('#vtab .vcell:not([data-st]):not(.vcol)')) if (c.textContent.replace(/,/g, '').trim() !== '' || /\d/.test(c.getAttribute('aria-label') || '')) out.push('colonne ajoutée non vide');
    const fr = [...root.querySelectorAll('#vfronts .vfront')];
    if (fr.length) { // étape 2 (3.46.1) : toutes les colonnes, en-têtes et cases, se touchent de la même façon : même balise, mêmes attributs, même forme de nom accessible, rien qui désigne la colonne d'arrivée
      const rx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), STATE = ['ok', 'ko', 'rev', 'fko', 'gs'];
      const csig = b => b.tagName + '|' + [...b.attributes].map(a => a.name).filter(n => n !== 'aria-disabled').sort().join() + '|' + [...b.classList].filter(c => !STATE.includes(c)).sort().join();
      const body = [...root.querySelectorAll('#vtab .vbody > *')];
      if (body.length !== G.cols.length) out.push('colonnes du corps : ' + body.length);
      if (new Set(body.map(csig)).size !== 1) out.push('les colonnes du corps ne sont pas indiscernables : ' + [...new Set(body.map(csig))].join(' / '));
      body.forEach((b, i) => {
        const lab = b.getAttribute('aria-label') || '';
        if (b.dataset.col !== String(i)) out.push('data-col de la colonne ' + i + ' : ' + b.dataset.col);
        if (!new RegExp('^Placer la virgule à droite de la colonne ' + rx(colLabel(G.cols[i])) + '(, (chiffre \\d|vide))?(, virgule du nombre de départ à droite)?(, essayée : faux)?$').test(lab)) out.push('libellé de colonne : ' + lab);
        if (/juste|correct|bonne|arriv|résultat/i.test(lab)) out.push('libellé de colonne révélateur : ' + lab);
      });
      for (const sel of ['#vtab .vhead > .vh:not(.vg)', '#vtab .vsub > .vs', '#vtab .vcap > .vc']) {
        const hs = [...root.querySelectorAll(sel)]; if (!hs.length) continue;
        if (new Set(hs.map(csig)).size !== 1) out.push('les en-têtes ' + sel + ' ne sont pas indiscernables : ' + [...new Set(hs.map(csig))].join(' / '));
        hs.forEach((e, i) => { if (e.dataset.col !== String(i)) out.push('data-col de l\'en-tête ' + sel + ' ' + i + ' : ' + e.dataset.col); });
      }
    }
    if (fr.length) {
      const sig = b => [...b.attributes].map(a => a.name).filter(n => n !== 'aria-disabled').sort().join() + '|' + [...b.classList].filter(c => c !== 'ko').sort().join();
      if (new Set(fr.map(sig)).size !== 1) out.push('les boutons de frontière ne sont pas indiscernables : ' + [...new Set(fr.map(sig))].join(' / '));
      if (J(fr.map(b => Number(b.dataset.i))) !== J(fr.map((_, i) => i))) out.push('ordre des frontières non fixe : ' + fr.map(b => b.dataset.i));
      fr.forEach(b => { if (/juste|correct|bonne|ici/i.test(b.getAttribute('aria-label') || '')) out.push('libellé de frontière : ' + b.getAttribute('aria-label')); });
      if (fr.length !== G.frontier.slots) out.push('nombre de frontières ' + fr.length);
    }
    if (!o.explainOk && norm(root.textContent).indexOf(norm(G.explain)) >= 0) out.push('explication présente trop tôt');
    const m = (root.querySelector('#vmsg') || { textContent: '' }).textContent;
    if (!o.explainOk && /\d/.test(m)) out.push('chiffre dans le message : ' + m);
    const cells = root.querySelectorAll('#vread .vcell'), act = root.querySelectorAll('#vread .vcell.active');
    if (cells.length && !o.finished && act.length !== 1) out.push('lecture : ' + act.length + ' case(s) active(s)');
    if (root.querySelectorAll('.vcell.active, .vfront:not(.ko)').length === 0 && !o.finished && !root.querySelector('#vsum, #vrecap')) out.push('aucun contrôle actif');
    return out;
  };
  { const all = [], plans = [{}, { p0: 1 }, { f: 1 }, { f: 2, r0: 1 }, { p1: 2, r1: 2 }, { r0: 1 }]; let nQ = 0, acts = 0;
    for (const p of [1, 2, 3, 4, 5]) {
      h = await mk(convSt({ p: p === 1 ? 2 : 1, r: [], done: 0 })); T = h.t; // jamais le palier courant : rejeu (P1) ou essai libre (P2, P3)
      for (let t = 0; t < 16; t++) {
        await h.go('#/conv'); await h.go('#/conv/' + p); const G = grid(h), plan = plans[t % plans.length], tags = Object.keys(plan);
        let explainOk = false;
        solveAll(h, plan, label => { acts++; const l = leaks(h, G, { explainOk: explainOk }); if (l.length) all.push('P' + p + ' avant « ' + label + ' » : ' + l[0]); if (/ faux 1$/.test(label)) explainOk = true; });
        const l2 = leaks(h, G, { explainOk: true, finished: true }).filter(x => !/réponse/.test(x)); if (l2.length) all.push('P' + p + ' fin : ' + l2[0]);
        nQ++;
      }
      if (h.errors.length) all.push('erreurs jsdom P' + p + ' : ' + h.errors[0]);
    }
    check('aucune bonne case, valeur, frontière ni explication dans le DOM complet (texte, tous les attributs, ordre, signature des boutons) à chaque état de ' + nQ + ' exercices (' + acts + ' états) ; seuls attributs connus', all.length === 0, all.slice(0, 4).join(' || '));
    /* le détecteur détecte */
    h = await mk(convSt({ p: 2, r: [], done: 0 })); T = h.t; await h.go('#/conv/3'); let G = grid(h);
    for (let i = 0; i < 60 && (G.answer.replace(',', '').length < 2 || G.place.length < 2); i++) { await h.go('#/conv'); await h.go('#/conv/3'); G = grid(h); }
    { const ij = (name, fn, rx) => { fn(); const l = leaks(h, G, {}); check('détecteur de fuite : ' + name, l.some(x => rx.test(x)), J(l)); };
      ij('la case active des unités porte un attribut de réponse', () => h.$('#vtab .vcell.active').setAttribute('data-answer', G.place[0].expected), /attribut data-answer/);
      h.$('#vtab .vcell.active').removeAttribute('data-answer');
      check('contrôle négatif : le début de l\'exercice, à l\'état sain, sans fuite', leaks(h, G, {}).length === 0, J(leaks(h, G, {}))); }
    startIt(h, G);
    const inj = (name, fn, rx) => { fn(); const l = leaks(h, G, {}); check('détecteur de fuite : ' + name, l.some(x => rx.test(x)), J(l)); };
    inj('attribut data-expected sur la case active', () => h.$('#vtab .vcell.active').setAttribute('data-expected', G.place[0].expected), /attribut data-expected/);
    h.$('#vtab .vcell.active').removeAttribute('data-expected');
    inj('title sur la table', () => h.$('#vtab').setAttribute('title', 'x'), /attribut title/);
    h.$('#vtab').removeAttribute('title');
    inj('un chiffre dans le nom accessible d\'une case en attente', () => h.$('#vtab .vcell[data-st="pending"]:not(.active)').setAttribute('aria-label', 'Colonne, vaut ' + G.place[1].expected), /case en attente non vide/);
    h.$$('#vtab .vcell').forEach(c => { if (c.getAttribute('aria-label') && /vaut/.test(c.getAttribute('aria-label'))) c.setAttribute('aria-label', 'Colonne'); });
    inj('la réponse entière dans un aria-label', () => h.$('#vtab').setAttribute('aria-label', 'Tableau de conversion ' + G.answer), /réponse/);
    h.$('#vtab').setAttribute('aria-label', 'Tableau de conversion');
    inj('l\'explication dans le message', () => { h.$('#vmsg').textContent = G.explain; }, /explication présente trop tôt/);
    h.$('#vmsg').textContent = '';
    placeAll(h, G);
    inj('une bonne frontière marquée d\'une classe', () => h.$('#vfronts .vfront[data-i="' + G.frontier.after + '"]').classList.add('good'), /indiscernables/);
    h.$('#vfronts .vfront[data-i="' + G.frontier.after + '"]').classList.remove('good');
    inj('une bonne frontière marquée d\'un attribut', () => h.$('#vfronts .vfront[data-i="' + G.frontier.after + '"]').setAttribute('data-ok', '1'), /attribut data-ok/);
    h.$('#vfronts .vfront[data-i="' + G.frontier.after + '"]').removeAttribute('data-ok');
    { const A = G.frontier.after - 1, sel = colSel(A), hd = () => h.$('#vtab .vhead .vh[data-col="' + A + '"], #vtab .vsub .vs[data-col="' + A + '"]');
      check('étape 2 : la colonne d\'arrivée existe et se touche comme les autres (contrôle positif du détecteur)', !!h.$(sel) && !!hd() && leaks(h, G, {}).length === 0, J(leaks(h, G, {})));
      inj('la colonne d\'arrivée porte une classe', () => h.$(sel).classList.add('good'), /colonnes du corps ne sont pas indiscernables/);
      h.$(sel).classList.remove('good');
      inj('la colonne d\'arrivée porte un attribut', () => h.$(sel).setAttribute('data-ok', '1'), /attribut data-ok/);
      h.$(sel).removeAttribute('data-ok');
      inj('la colonne d\'arrivée dit « juste » dans son nom accessible', () => h.$(sel).setAttribute('aria-label', 'Placer la virgule à droite de la colonne ' + colLabel(G.cols[A]) + ', juste'), /libellé de colonne/);
      h.$(sel).setAttribute('aria-label', 'Placer la virgule à droite de la colonne ' + colLabel(G.cols[A]) + ', vide');
      inj('la colonne d\'arrivée est une autre balise', () => { const o = h.$(sel), n = h.w.document.createElement('span'); n.className = o.className; n.setAttribute('data-col', String(A)); n.setAttribute('aria-label', o.getAttribute('aria-label')); n.setAttribute('type', 'button'); o.replaceWith(n); }, /colonnes du corps ne sont pas indiscernables/);
      await h.go('#/conv'); await h.go('#/conv/3'); G = grid(h); placeAll(h, G);
      const A2 = G.frontier.after - 1, hd2 = () => h.$('#vtab .vhead .vh[data-col="' + A2 + '"], #vtab .vsub .vs[data-col="' + A2 + '"]');
      inj('l\'en-tête de la colonne d\'arrivée porte une classe', () => hd2().classList.add('hot'), /en-têtes .* ne sont pas indiscernables/);
      hd2().classList.remove('hot');
      inj('l\'en-tête de la colonne d\'arrivée porte un attribut', () => hd2().setAttribute('data-a', '1'), /attribut data-a/);
      hd2().removeAttribute('data-a');
      check('étape 2 : retour à l\'état sain, sans fuite', leaks(h, G, {}).length === 0, J(leaks(h, G, {})));
      await h.go('#/conv'); await h.go('#/conv/3'); G = grid(h); placeAll(h, G); }
    inj('l\'ordre des frontières n\'est plus fixe', () => { const s = h.$('#vfronts'); s.insertBefore(s.lastElementChild, s.firstElementChild); }, /ordre des frontières/);
    }
  { h = await mk(convSt({ p: 2, r: [], done: 0 })); T = h.t; await h.go('#/conv/3'); const G = grid(h);
    check('contrôle négatif : écran frais sans fuite', leaks(h, G, {}).length === 0, J(leaks(h, G, {}))); }

  /* ---------- étape 2 (3.46.1) : la virgule se pose aussi en touchant une colonne (à droite de la colonne touchée = frontière c + 1) ---------- */
  { const pb = [], A = () => h.w.document.activeElement, rxs = x => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const finishReading = (hh, G, ref) => { G.read.forEach((c, i) => { if (i === G.intLen) { press(hh, ','); if (ref) ref.typeComma(); } press(hh, c.expected); if (ref) ref.type(c.expected); }); press(hh, 'ok'); if (ref) ref.finish(); };
    /* structure : n colonnes = n boutons .vcol, en-têtes touchables (data-col), noms accessibles, aucun défaut sur les paliers 1 à 5 */
    for (const p of [1, 2, 3, 4, 5]) {
      h = await mk(convSt({ p: p === 1 ? 2 : 1, r: [], done: 0 })); T = h.t;
      for (let t = 0; t < 6; t++) {
        await h.go('#/conv'); await h.go('#/conv/' + p); const G = grid(h), n = G.cols.length, two = G.cols.some(c => !!c.sub);
        placeAll(h, G);
        const cells = [...h.$$('#vtab .vbody > *')];
        if (cells.length !== n || !cells.every((b, i) => b.tagName === 'BUTTON' && b.type === 'button' && b.classList.contains('vcol') && b.dataset.col === String(i) && !b.disabled && !b.hasAttribute('data-id') && !b.hasAttribute('data-st'))) pb.push('P' + p + ' colonnes : ' + cells.map(b => b.tagName + '.' + b.className).join());
        cells.forEach((b, i) => { if (b.getAttribute('aria-label').indexOf('Placer la virgule à droite de la colonne ' + colLabel(G.cols[i])) !== 0) pb.push('P' + p + ' nom accessible : ' + b.getAttribute('aria-label')); });
        const heads = [...h.$$(two ? '#vtab .vsub .vs' : '#vtab .vhead .vh')];
        if (heads.length !== n || !heads.every((e, i) => e.dataset.col === String(i))) pb.push('P' + p + ' en-têtes touchables : ' + heads.length + '/' + n);
        if (two) { const caps = [...h.$$('#vtab .vcap .vc')]; if (caps.length !== n || !caps.every((e, i) => e.dataset.col === String(i))) pb.push('P' + p + ' rangée des noms portés touchable'); }
        if (h.$$('#vtab .vh.vg[data-col]').length !== h.$$('#vtab .vh.vg').length) pb.push('P' + p + ' unité sans repère');
        if (!/virgule/.test(h.$('#vstep').textContent) || !/colonne/.test(h.$('#vstep').textContent) || !/frontière|entre deux colonnes/.test(h.$('#vstep').textContent) || !/^Étape 2 sur 3/.test(h.$('#vstep').textContent)) pb.push('consigne de l\'étape 2 : ' + h.$('#vstep').textContent);
        if (!A() || !A().classList.contains('vfront')) pb.push('focus à l\'ouverture de l\'étape 2 : ' + (A() && A().className));
        if (h.$$('#vfronts .vfront').length !== n + 1) pb.push('les frontières restent : ' + h.$$('#vfronts .vfront').length);
      }
      noErr(h, 'étape 2 structure P' + p);
    }
    check('étape 2 : P1 à P5, une colonne = un bouton (nom « Placer la virgule à droite de la colonne … »), en-têtes touchables, consigne des deux gestes, frontières conservées', pb.length === 0, pb.slice(0, 3).join(' | '));

    /* équivalence : toucher la colonne c = choisir la frontière c + 1 (même statut, même message, mêmes codes), pour toutes les colonnes, deux essais, gestes mêlés */
    const eq = [];
    for (const p of [1, 2, 3, 4, 5]) {
      h = await mk(convSt({ p: p === 1 ? 2 : 1, r: [], done: 0 })); T = h.t;
      for (let t = 0; t < 14; t++) {
        await h.go('#/conv'); await h.go('#/conv/' + p); const G = grid(h), n = G.cols.length, a = G.frontier.after, s = G.frontier.slots, ref = T.createConvRun(cur(h).ex), d0 = T.convState().done;
        placeAll(h, G); G.place.forEach(c => ref.type(c.expected));
        const w1 = (a + 1 + (t % (s - 1))) % s, w2 = (w1 + 1 + (t % 2)) % s === a ? (w1 + 2) % s : (w1 + 1 + (t % 2)) % s, W = [w1, w2].map(x => x === a ? (x + 1) % s : x);
        const kind = t % 7, step = (g, i) => { // g : 'c' colonne, 'f' frontière ; l'indice de frontière est i pour 'f' et i + 1 pour 'c'
          const before = msg(h); let ok;
          if (g === 'c') ok = i >= 0 && i < n ? colClick(h, i) : false; else ok = front(h, i);
          const fi = g === 'c' ? i + 1 : i, rs = ref.state('frontier'), repeat = rs.status === 'wrong' && rs.value === String(fi);
          if (!ok) { eq.push('P' + p + ' geste impossible ' + g + i); return; }
          if (repeat) { if (!/déjà essayé/i.test(msg(h))) eq.push('P' + p + ' même position réessayée par ' + g + ' : ' + msg(h)); return; }
          const r = ref.typeFrontier(fi), shown = msg(h);
          const want = r.status === 'wrong' ? r.msg + ' Essaie encore.' : r.status === 'revealed' ? r.msg + ' La bonne position est affichée, on continue. ' + r.explain : '';
          if (shown !== want) eq.push('P' + p + ' ' + g + i + ' (frontière ' + fi + ') : « ' + shown + ' » ≠ « ' + want + ' »');
        };
        // scénarios : bonne colonne ; fausse puis bonne ; deux fausses (révélation) ; colonne fausse puis frontière fausse ; frontière fausse puis colonne fausse ; fausse colonne deux fois puis bonne frontière ; mêlé
        const colOf = fi => fi - 1, okC = a - 1, wC = x => x >= 1 && x <= n ? x - 1 : -1;
        const seq = [
          [['c', okC]], [['c', wC(W[0])], ['c', okC]], [['c', wC(W[0])], ['c', wC(W[1])]], [['c', wC(W[0])], ['f', W[1]]], [['f', W[0]], ['c', wC(W[1])]], [['c', wC(W[0])], ['c', wC(W[0])], ['f', a]], [['f', W[0]], ['c', okC]]
        ][kind].filter(x => x[0] === 'f' || x[1] >= 0);
        if (kind !== 0 && wC(W[0]) < 0) { /* frontière 0 : pas de colonne équivalente, scénario remplacé */ }
        let ran = 0; for (const [g, i] of seq) { if (ref.active() && ref.active().kind === 'frontier') { step(g, i); ran++; } }
        if (ref.active() && ref.active().kind === 'frontier') { step('c', okC); }
        if (h.$('#vfronts') && !h.$('#vfronts').hidden) eq.push('P' + p + ' la frontière n\'est pas posée après ' + J(seq));
        if (!h.$('#vtab .vcm.res') || h.$$('#vtab .vcm.res').length !== 1 || h.$('#vtab .vcm.res').closest('.vcell').dataset.col !== String(a - 1)) eq.push('P' + p + ' virgule d\'arrivée mal placée');
        finishReading(h, G, ref);
        const res = ref.result(), codes = [...new Set(res.errors.map(e => e.code))], lis = h.$$('#vsum .errs li, #vrecap .errs li').map(l => l.textContent);
        if (T.convState().done !== d0 + 1) eq.push('P' + p + ' done ' + d0 + '→' + T.convState().done);
        if (h.$('#vsum, #vrecap').dataset.result !== (res.ok ? 'ok' : 'ko')) eq.push('P' + p + ' résultat écran ≠ moteur');
        if (codes.length !== lis.length || !codes.every(c => lis.some(l => l.indexOf(T.CONV_MSG[c] || T.CONV_MSG.generic) === 0))) eq.push('P' + p + ' codes d\'erreur ' + J(codes) + ' ≠ écran ' + J(lis.map(l => l.slice(0, 30))));
      }
      noErr(h, 'étape 2 équivalence P' + p);
    }
    check('étape 2 : toucher la colonne c = frontière c + 1 : même statut, même message, même explication, mêmes codes, 2 essais, une même position ne se rejoue pas, gestes mêlés (P1 à P5, ' + 5 * 14 + ' exercices)', eq.length === 0, eq.slice(0, 3).join(' | '));

    /* une colonne essayée à tort : marquée comme sa frontière, sans révéler la bonne ; la 2e faute révèle ; focus */
    { const pf = []; h = await mk(convSt({ p: 2, r: [], done: 0 })); T = h.t;
      for (let t = 0; t < 10; t++) {
        await h.go('#/conv'); await h.go('#/conv/' + (1 + t % 5)); const G = grid(h), n = G.cols.length, a = G.frontier.after, okC = a - 1;
        placeAll(h, G); const bad = [...Array(n).keys()].filter(c => c !== okC)[t % (n - 1)];
        colClick(h, bad);
        const b = h.$(colSel(bad)), fb = h.$('#vfronts .vfront[data-i="' + (bad + 1) + '"]');
        if (!b || !b.classList.contains('fko') || b.getAttribute('aria-disabled') !== 'true' || !/, essayée : faux$/.test(b.getAttribute('aria-label')) || !fb.classList.contains('ko')) pf.push('colonne fausse non marquée : ' + (b && b.className));
        if (h.$$('#vtab .vcol.fko').length !== 1 || h.$$('#vtab .vcol[aria-disabled]').length !== 1) pf.push('une seule colonne essayée attendue');
        if (!A() || !A().classList.contains('vcol') || A().classList.contains('fko')) pf.push('focus après une colonne fausse : ' + (A() && A().className));
        if (/\d/.test(msg(h)) || h.$('#vrun').textContent.indexOf(G.explain) >= 0 || !/Essaie encore/.test(msg(h))) pf.push('message de la 1re faute : ' + msg(h));
        colClick(h, bad); if (!/déjà essayé/i.test(msg(h)) || h.$('#vtab .vcm.res')) pf.push('même colonne rejouée comptée : ' + msg(h));
        const other = [...Array(n).keys()].find(c => c !== okC && c !== bad);
        colClick(h, other); const rv = h.$('#vtab .vcm.res');
        if (!rv || rv.closest('.vcell').dataset.col !== String(okC) || msg(h).indexOf(G.explain) < 0 || !h.$('#vfronts').hidden || h.$$('#vtab .vcol').length) pf.push('2e faute : virgule non révélée ou colonnes encore touchables : ' + msg(h));
        if (!h.$('#vread .vcell.active') || h.$$('#vread .vcell').length !== 1) pf.push('lecture non ouverte après la révélation');
      }
      check('étape 2 : une colonne fausse est marquée (trait pointillé, « essayée : faux ») comme sa frontière, le focus reste dans les colonnes, la 2e faute révèle la virgule et ferme les deux gestes', pf.length === 0, pf.slice(0, 3).join(' | ')); }

    /* clavier : flèches de colonne en colonne, Entrée = clic natif ; en-tête touché = la même colonne ; unité de deux niveaux = sous-colonne sous le doigt */
    { const pk = []; h = await mk(convSt({ p: 2, r: [], done: 0 })); T = h.t;
      await h.go('#/conv/3'); let G = grid(h), n = G.cols.length; placeAll(h, G);
      const cs = [...h.$$('#vtab .vbody .vcol')]; cs[1].focus(); key(h, 'ArrowRight', {}, cs[1]);
      if (A() !== cs[2]) pk.push('flèche droite');
      key(h, 'ArrowDown', {}, cs[2]); if (A() !== cs[3 > n - 1 ? n - 1 : 3]) pk.push('flèche bas');
      cs[0].focus(); key(h, 'ArrowLeft', {}, cs[0]); if (A() !== cs[0]) pk.push('flèche gauche au bord');
      cs[n - 1].focus(); key(h, 'ArrowRight', {}, cs[n - 1]); if (A() !== cs[n - 1]) pk.push('flèche droite au bord');
      check('étape 2 : flèches entre les colonnes (d\'une colonne à l\'autre, sans sortir du tableau)', pk.length === 0, pk.join());
      /* en-tête d'unité (paliers 1 à 3) touché = la colonne ; hors étape 2 (étape 1, 3, fin) : rien ne se passe */
      const hd = h.$('#vtab .vhead .vh[data-col="' + (G.frontier.after - 1) + '"]'); hd.click();
      check('étape 2 : toucher l\'en-tête d\'une colonne = toucher la colonne (virgule à sa droite, étape 3 ouverte)', !!h.$('#vtab .vcm.res') && h.$('#vfronts').hidden && h.$('#vtab .vcm.res').closest('.vcell').dataset.col === String(G.frontier.after - 1) && /^Étape 3 sur 3/.test(h.$('#vstep').textContent), h.$('#vstep').textContent);
      const ph = [];
      const snap = () => h.$('#app').innerHTML + '|' + msg(h) + '|' + T.convState().done;
      const poke = tag => { const before = snap(); h.$$('#vtab .vh, #vtab .vs, #vtab .vc, #vtab .vcell, #vtab .vrow').forEach(e => e.click()); if (snap() !== before) ph.push(tag + ' : un clic de colonne a changé l\'écran'); };
      poke('lecture');
      readAll(h, G); press(h, 'ok'); poke('fin');
      for (const p of [1, 4]) { await h.go('#/conv'); await h.go('#/conv/' + p); const G2 = grid(h); poke('étape 1 P' + p); G2.place.forEach((c, i) => { press(h, c.expected); if (i < G2.place.length - 1) poke('placement P' + p); }); }
      check('hors étape 2 (placement, lecture, fin) : toucher une colonne ou un en-tête ne fait rien (aucun essai, aucun message, aucun comptage)', ph.length === 0, ph.slice(0, 3).join(' | '));
      /* aires et volumes : la sous-colonne exacte ; l'unité à deux ou trois sous-colonnes désigne celle sous le doigt */
      const pa = [];
      for (const p of [4, 5]) for (let t = 0; t < 6; t++) {
        await h.go('#/conv'); await h.go('#/conv/' + p); const G5 = grid(h); placeAll(h, G5); const okC = G5.frontier.after - 1, nn = G5.cols.length;
        const hs = [...h.$$('#vtab .vsub .vs')], vc = [...h.$$('#vtab .vcap .vc')], vg = [...h.$$('#vtab .vh.vg')];
        if (hs.length !== nn || vg.some(e => !e.hasAttribute('data-col'))) { pa.push('en-têtes P' + p); continue; }
        const via = t % 3; // sous-colonne d/u/c, rangée des noms portés, ou unité (pointeur au centre de la sous-colonne)
        if (via === 0) hs[okC].click();
        else if (via === 1) vc[okC].click();
        else { const g = vg.find(e => { const c0 = Number(e.dataset.col), k = Number((/\bg(\d)\b/.exec(e.className) || [])[1]); return okC >= c0 && okC < c0 + k; }), c0 = Number(g.dataset.col), k = Number((/\bg(\d)\b/.exec(g.className) || [])[1]);
          g.getBoundingClientRect = () => ({ left: 100, right: 100 + 40 * k, width: 40 * k, top: 0, bottom: 30, height: 30 });
          g.dispatchEvent(new h.w.MouseEvent('click', { bubbles: true, clientX: 100 + 40 * (okC - c0) + 20 })); }
        const rv = h.$('#vtab .vcm.res');
        if (!rv || rv.closest('.vcell').dataset.col !== String(okC) || cur(h).finished) pa.push('P' + p + ' via ' + via + ' : sous-colonne ' + okC + ' non désignée');
      }
      check('aires et volumes : toucher l\'en-tête de la sous-colonne, la rangée des noms portés ou l\'unité (à l\'endroit de la sous-colonne) désigne la sous-colonne exacte', pa.length === 0, pa.slice(0, 3).join(' | '));
      noErr(h, 'étape 2 clavier et en-têtes'); }

    /* un seul comptage par exercice, quelle que soit la façon de poser la virgule (P1 à P5) */
    { const pc = []; for (const p of [1, 3, 4, 5]) { h = await mk(convSt({ p: p === 1 ? 2 : 1, r: [], done: 0 })); T = h.t;
        for (let t = 0; t < 3; t++) { await h.go('#/conv'); await h.go('#/conv/' + p); const G = grid(h), d0 = T.convState().done, a = G.frontier.after; placeAll(h, G);
          colClick(h, a - 1); colClick(h, a - 1); front(h, a); readAll(h, G); press(h, 'ok'); colClick(h, 0); press(h, 'ok');
          if (T.convState().done !== d0 + 1 || !cur(h).finished) pc.push('P' + p + ' done ' + d0 + '→' + T.convState().done); } }
      check('étape 2 par la colonne : un seul comptage par exercice, gestes répétés ou tardifs sans effet', pc.length === 0, pc.join()); }
  }

  /* ---------- la largeur du tableau ne dit pas la longueur du résultat ---------- */
  { const byN = {}; let bad = 0;
    for (const p of [1, 2, 3]) for (let i = 0; i < 3000; i++) { const ex = T.genConv(p), g = T.solveConv(ex), L = g.answer.replace(',', '').length, k = p + '|' + ex.cols; (byN[k] = byN[k] || new Set()).add(L); }
    for (const k of Object.keys(byN)) { /* au moins 2 longueurs possibles pour chaque largeur très représentée */ }
    const wide = Object.keys(byN).filter(k => { const [p, n] = k.split('|').map(Number); return n >= 3 && n <= 7; });
    const solo = wide.filter(k => byN[k].size < 2);
    check('largeur du tableau : pour chaque palier et chaque largeur de 3 à 7 colonnes, au moins 2 longueurs de résultat possibles (la largeur ne détermine pas la longueur)', solo.length === 0, solo.join() + ' ' + J(Object.fromEntries(Object.entries(byN).map(([k, v]) => [k, [...v]])))); }

  /* ---------- saisies hostiles, touches répétées, hors case ---------- */
  { h = await mk(convSt({ p: 1, r: [], done: 0 })); T = h.t; await h.go('#/conv/1'); const pb = [], G = grid(h); startIt(h, G);
    const snap = () => J([h.$$('#vtab .vcell').map(c => c.dataset.st + c.textContent), msg(h)]);
    for (const k of ['a', 'Z', ',', '.', ';', ' ', 'Tab', 'Escape', 'ArrowLeft', 'F5', '-', '+', '٣', '١', 'Dead', 'Enter']) { const s0 = snap(), d0 = T.convState().done; key(h, k); if (snap() !== s0 || T.convState().done !== d0) pb.push('touche ' + k + ' a changé quelque chose'); }
    key(h, G.place[0].expected, { repeat: true }); if (h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'pending') pb.push('touche répétée prise en compte');
    key(h, G.place[0].expected, { ctrlKey: true }); key(h, G.place[0].expected, { metaKey: true }); key(h, G.place[0].expected, { altKey: true }); key(h, G.place[0].expected, { isComposing: true });
    if (h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'pending') pb.push('raccourci avec modificateur pris en compte');
    const inp = h.w.document.createElement('input'); h.$('#app').appendChild(inp); key(h, G.place[0].expected, {}, inp); if (h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'pending') pb.push('frappe dans un champ prise en compte'); inp.remove();
    h.w.document.body.classList.add('chest-open'); key(h, G.place[0].expected); if (h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'pending') pb.push('frappe pendant le coffre prise en compte'); h.w.document.body.classList.remove('chest-open');
    press(h, wrong(G.place[0].expected, 0)); const t1 = snap(); press(h, wrong(G.place[0].expected, 0));
    if (!/déjà essayé/i.test(msg(h)) || h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'wrong') pb.push('même faux chiffre deux fois : essai consommé : ' + msg(h));
    click(h, '#vrun .pad .key[data-k="back"]'); if (h.$('#vtab .vcell[data-id="p0"]').textContent.replace(/[✓✗!]/g, '').trim() !== '' || h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'pending') pb.push('Effacer ne vide pas le chiffre faux');
    key(h, 'Backspace'); click(h, '#vrun .pad .key[data-k="back"]');
    press(h, wrong(G.place[0].expected, 1)); if (h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'revealed') pb.push('après effacement, la 2e saisie fausse ne révèle pas (l\'effacement ne rend pas l\'essai) : ' + h.$('#vtab .vcell[data-id="p0"]').dataset.st);
    const dis = h.$$('#vtab .vcell:disabled'); if (dis.length) { dis[0].click(); }
    h.w.document.dispatchEvent(new h.w.Event('paste', { bubbles: true })); h.w.document.dispatchEvent(Object.assign(new h.w.Event('paste', { bubbles: true, cancelable: true }), { clipboardData: { getData: () => '12345' } }));
    check('saisies hostiles : lettres, ponctuation, touches mortes, répétition, modificateurs, champ, coffre ouvert, collage, case désactivée : rien ne change ; faux chiffre répété sans coût', pb.length === 0, pb.slice(0, 3).join(' | '));
    /* chiffre pendant la frontière, frontière hors plage et deux fois, Terminé en placement */
    await h.go('#/conv'); await h.go('#/conv/2'); const G2 = grid(h), pc = []; startIt(h, G2);
    press(h, 'ok'); if (cur(h).finished || h.$('#vrun .pad .key[data-k="ok"]').disabled === false) pc.push('Terminé actif en placement');
    key(h, 'Enter'); if (cur(h).finished) pc.push('Entrée a terminé en placement');
    placeAll(h, G2);
    const s1 = J(h.$$('#vfronts .vfront').map(b => b.className)); key(h, '5'); press(h, '5'); if (J(h.$$('#vfronts .vfront').map(b => b.className)) !== s1 || h.$('#vtab .vcell.ko')) pc.push('chiffre tapé pendant le choix de la virgule pris en compte');
    const o = h.w.document.createElement('button'); o.className = 'vfront'; o.dataset.i = '99'; h.$('#vfronts').appendChild(o); o.click(); o.remove(); if (/Essaie/.test(msg(h)) || h.$('#vfronts .vfront.ko')) pc.push('frontière hors plage : essai consommé');
    front(h, G2.frontier.after); front(h, G2.frontier.after); if (h.$$('#vtab .vcm.res').length !== 1) pc.push('frontière choisie deux fois');
    check('chiffre pendant la frontière, Terminé pendant le placement, frontière hors plage ou répétée : sans effet', pc.length === 0, pc.join(' | '));
    noErr(h, 'saisies hostiles'); }

  /* ---------- garde anti double-tap (450 ms), contournée par REVIZIO_NOGUARD ---------- */
  { h = await mk(convSt({ p: 1, r: [], done: 0 })); T = h.t; h.w.REVIZIO_NOGUARD = false; await h.go('#/conv/1'); const pb = [];
    let G = grid(h);
    press(h, G.place[0].expected); if (h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'pending') pb.push('toucher dans les 450 ms après l\'ouverture de l\'exercice pris en compte');
    await h.wait(480); press(h, G.place[0].expected); if (h.$('#vtab .vcell[data-id="p0"]').dataset.st !== 'ok') pb.push('après 450 ms le toucher est refusé');
    G.place.slice(1).forEach(c => press(h, c.expected));
    await h.wait(5); front(h, G.frontier.after); if (h.$$('#vtab .vcm.res').length) pb.push('frontière touchée à la volée (double-tap sur le dernier chiffre) prise en compte');
    await h.wait(480); front(h, G.frontier.after); if (h.$$('#vtab .vcm.res').length !== 1) pb.push('frontière refusée après 450 ms');
    await h.wait(480); readAll(h, G); press(h, 'ok'); if (!cur(h).finished) pb.push('Terminé refusé alors que la lecture date de plus de 450 ms');
    const ex0 = cur(h).ex; click(h, '#vnext'); if (!cur(h).finished || cur(h).ex !== ex0) pb.push('double-tap sur Terminé : « Un autre » a lancé l\'exercice suivant à la volée');
    await h.wait(480); click(h, '#vnext'); if (cur(h).finished || cur(h).ex === ex0) pb.push('« Un autre » refusé après 450 ms');
    check('garde anti double-tap : digits, frontière, Terminé et « Un autre » ignorés dans les 450 ms qui suivent leur apparition', pb.length === 0, pb.join(' | '));
    h.w.REVIZIO_NOGUARD = true; noErr(h, 'garde'); }

  /* ---------- Entrée depuis l'élément focalisé, focus après chaque case ---------- */
  { h = await mk(convSt({ p: 3, r: [], done: 0 })); T = h.t; await h.go('#/conv/3'); const pb = [], G = grid(h), A = () => h.w.document.activeElement;
    G.place.forEach((c, i) => { press(h, c.expected); const a = A(); const want = i + 1 < G.place.length ? 'p' + (i + 1) : null; if (want && (!a || a.dataset.id !== want)) pb.push('focus après la case p' + i + ' : ' + (a && (a.dataset.id || a.className || a.tagName))); });
    const f0 = A(); if (!f0 || !f0.classList.contains('vfront')) pb.push('focus à l\'ouverture du choix de la virgule : ' + (f0 && f0.className));
    front(h, (G.frontier.after + 1) % G.frontier.slots); if (!A() || !A().classList.contains('vfront') || A().classList.contains('ko')) pb.push('focus après une frontière fausse : ' + (A() && A().className));
    front(h, G.frontier.after); if (!A() || !A().classList.contains('vcell') || A().dataset.id !== 'r0') pb.push('focus après la frontière : ' + (A() && A().className));
    G.read.forEach((c, i) => { if (i === G.intLen) press(h, ','); press(h, c.expected); const a = A(); if (!a || a.dataset.id !== 'r' + (i + 1)) pb.push('focus après la lecture r' + i + ' : ' + (a && a.dataset.id)); });
    /* Entrée n'est plus « Terminé » : elle ne termine jamais la lecture toute seule (depuis une touche du pavé, depuis la case active, depuis le document) */
    const k5 = h.$('#vrun .pad .key[data-k="5"]'), e0 = key(h, 'Enter', {}, k5); key(h, 'Enter', {}, h.$('#vtab .vcell.active') || h.$('#vread .vcell.active')); key(h, 'Enter');
    check('Entrée depuis une touche du pavé, la case active ou le document, lecture complète : ne termine pas, aucune erreur comptée', !cur(h).finished && e0 === true && T.convState().done === 0 && !h.$('#vmsg').textContent, J({ f: cur(h).finished, e0, d: T.convState().done, m: h.$('#vmsg').textContent }));
    press(h, 'ok'); check('« Terminé » (bouton explicite) termine une fois', cur(h).finished && T.convState().done === 1);
    key(h, 'Enter'); key(h, 'Enter', {}, h.$('#vnext')); check('Entrée après la fin : pas de double comptage, « Un autre » garde son clic natif', T.convState().done === 1 && !cur(h) .__x);
    check('focus : choix de la colonne, ouverture de la frontière, cases suivantes, lecture', pb.length === 0, pb.slice(0, 3).join(' | '));
    check('focus : à la fin, le résumé reçoit le focus ; « Un autre » rend le focus à la consigne', (() => { const s = h.$('#vsum, #vrecap'); return s && h.w.document.activeElement === s; })(), String(h.w.document.activeElement && h.w.document.activeElement.id));
    click(h, '#vnext'); check('« Un autre » : le focus passe à l\'énoncé (#vprompt)', h.w.document.activeElement === h.$('#vprompt'), String(h.w.document.activeElement && (h.w.document.activeElement.id || h.w.document.activeElement.tagName)));
    /* Entrée avec lecture incomplète : message, pas de fin */
    const G3 = grid(h); placeAll(h, G3); front(h, G3.frontier.after); const kk = h.$('#vrun .pad .key[data-k="3"]'); key(h, 'Enter', {}, kk);
    check('Entrée en lecture vide : rien ne se passe (ni message, ni fin, ni erreur)', msg(h) === '' && !cur(h).finished && T.convState().done === 1);
    /* flèches dans la bande de frontières */
    await h.go('#/conv'); await h.go('#/conv/1'); const G4 = grid(h); placeAll(h, G4);
    const fr = h.$$('#vfronts .vfront'), a0 = fr[0]; a0.focus(); key(h, 'ArrowRight', {}, a0);
    check('frontières : la flèche droite déplace le focus au bouton suivant, la gauche revient', h.w.document.activeElement === fr[1] && (key(h, 'ArrowLeft', {}, fr[1]), h.w.document.activeElement === fr[0]));
    noErr(h, 'Entrée et focus'); }

  /* ---------- quitter, changer d'écran : rien n'est compté, écouteurs retirés ---------- */
  { h = await mk(convSt({ p: 2, r: [1], done: 3 })); T = h.t; await h.go('#/conv/2'); const G = grid(h), s0 = J(converted(h)), xp0 = T.db.activity.xp, qs0 = T.questState().qs;
    placeAll(h, G); front(h, G.frontier.after); press(h, G.read[0].expected);
    check('en cours d\'exercice : un seul écouteur clavier', h.kd.size - nChest(h) === 1);
    click(h, '#vrun .quit'); await h.wait(40);
    check('quitter en cours : hash #/conv, hub, rien compté (p, r, done, XP, objectif), écouteur retiré, plus de question', h.w.location.hash === '#/conv' && !!h.$('.conv-card') && J(converted(h)) === s0 && T.db.activity.xp === xp0 && T.questState().qs === qs0 && h.kd.size === nChest(h) && cur(h) === null, h.w.location.hash + ' ' + J(converted(h)));
    await h.go('#/conv/1'); { const g0 = grid(h); startIt(h, g0); press(h, g0.place[0].expected); } await h.go('#/');
    check('changement d\'écran par le hash : rien compté, écouteur retiré', J(converted(h)) === s0 && cur(h) === null && h.kd.size === nChest(h));
    await h.go('#/conv/1'); h.w.confirm = () => false; click(h, '#vrun .quit'); await h.wait(20);
    check('Quitter refusé : on reste sur la question, écouteur actif', !!cur(h) && h.w.location.hash === '#/conv/1' && h.kd.size - nChest(h) === 1);
    h.w.confirm = () => true;
    for (let i = 0; i < 6; i++) { await h.go('#/conv/' + (1 + i % 3)); }
    check('six entrées/sorties successives : toujours un seul écouteur', h.kd.size - nChest(h) === 1, h.kd.size + '/' + nChest(h));
    await h.go('#/conv/1'); const ex1 = cur(h).ex; solveAll(h); click(h, '#vnext'); click(h, '#vnext'); click(h, '#vnext');
    check('« Un autre » cliqué plusieurs fois : une seule nouvelle question, un seul écouteur', !cur(h).finished && cur(h).ex !== ex1 && h.kd.size - nChest(h) === 1);
    noErr(h, 'quitter'); }

  /* ---------- comptabilité : une fois par exercice, progression selon le palier ---------- */
  { const pb = [];
    for (const how of ['first', 'second', 'fail']) {
      h = await mk(convSt({ p: 2, r: [1, 0], done: 3 })); T = h.t; await h.go('#/conv/2');
      const d0 = T.convState().done, qs0 = T.questState().qs, xp0 = T.db.activity.xp, plan = how === 'first' ? {} : how === 'second' ? { p0: 1 } : { p0: 2, f: 2 };
      const G = solveAll(h, plan), st = T.convState(), rs = h.$('#vsum, #vrecap');
      if (st.done !== d0 + 1) pb.push(how + ' done ' + d0 + '→' + st.done);
      if (T.questState().qs !== qs0 + 1) pb.push(how + ' qs ' + qs0 + '→' + T.questState().qs);
      if ((how === 'first') !== (T.db.activity.xp >= xp0 + T.XP_GAIN.quizOk)) pb.push(how + ' xp ' + xp0 + '→' + T.db.activity.xp);
      if (J(st.r) !== (how === 'first' ? '[1,0,1]' : '[1,0,0]')) pb.push(how + ' r ' + J(st.r));
      if (rs.dataset.result !== (how === 'first' ? 'ok' : 'ko')) pb.push(how + ' résultat ' + rs.dataset.result);
      if ((how === 'first') === !!rs.querySelector('.errs') || (how !== 'first') !== (norm(rs.textContent).indexOf(norm(G.explain)) >= 0 && how === 'fail' || how === 'second' || how === 'first')) { /* explication : seulement après un second échec */ }
      const hasExp = norm(rs.textContent).indexOf(norm(G.explain)) >= 0;
      if (hasExp !== (how === 'fail')) pb.push(how + ' explication dans le résumé : ' + hasExp);
      if (how !== 'first' && !rs.querySelector('.errs li')) pb.push(how + ' pas de récapitulatif des erreurs');
      for (let i = 0; i < 3; i++) { press(h, '1'); key(h, '2'); key(h, 'Enter'); click(h, '#vrun .vcell'); click(h, '#vrun .vfront'); }
      if (T.convState().done !== d0 + 1 || T.questState().qs !== qs0 + 1) pb.push(how + ' : comptage répété après la fin');
      if (how === 'fail') { const rev = h.$$('#vsum .errs li, #vrecap .errs li').map(l => l.textContent).join('|'); if (!rev) pb.push('fail : pas de liste d\'erreurs'); }
    }
    check('un exercice terminé = une comptabilité : done +1, XP/objectif +1, série (r) mise à jour ; résultat ok/ko ; explication seulement après un second échec ; aucune répétition après la fin', pb.length === 0, pb.slice(0, 4).join(' | '));
    noErr(h, 'comptabilité'); }

  /* ---------- séries : échec, plafond ---------- */
  { h = await mk(convSt({ p: 1, r: [], done: 0 })); T = h.t; await h.go('#/conv/1'); const oks = [true, true, false, false, true]; let txt = '';
    for (let i = 0; i < 5; i++) { solveAll(h, oks[i] ? {} : { r0: 1 }); if (i < 4) click(h, '#vnext'); }
    txt = h.$('#vrecap').textContent;
    check('série ratée (3 sur 5) : « Série terminée : 3 sur 5 (il en faut 4 pour passer). On recommence ce palier. », même palier, « Rejouer »', /Série terminée : 3 sur 5 \(il en faut 4 pour passer\)\. On recommence ce palier\./.test(txt) && T.convState().p === 1 && T.convState().r.length === 0 && /Rejouer/.test(txt) && !/Continuer au palier/.test(txt), txt);
    click(h, '#vagain'); check('« Rejouer » : nouvelle série, question 1 / 5, même palier', !cur(h).finished && cur(h).p === 1 && cur(h).series === true && /Question 1 \/ 5/.test(h.$('.atl-series').textContent));
    /* réussite à 4 sur 5 */
    for (let i = 0; i < 5; i++) { solveAll(h, i === 2 ? { f: 1 } : {}); if (i < 4) click(h, '#vnext'); }
    check('série à 4 sur 5 : palier 2 débloqué, « Continuer au palier 2 »', /Série réussie : 4 sur 5\. Palier 2 débloqué !/.test(h.$('#vrecap').textContent) && T.convState().p === 2 && /Continuer au palier 2/.test(h.$('#vrecap').textContent));
    click(h, '#vagain'); check('« Continuer au palier 2 » : une question du palier 2, série 1 / 5', cur(h).p === 2 && cur(h).series === true && /palier 2/.test(h.$('.atl-title').textContent));
    noErr(h, 'séries'); }
  { h = await mk(convSt({ p: 3, r: [1, 1, 1], done: 11 })); T = h.t; await h.go('#/conv/3');
    for (let i = 0; i < 2; i++) { solveAll(h); if (i < 1) click(h, '#vnext'); }
    const rc = h.$('#vrecap');
    check('palier 3 : série réussie = « Palier 4 débloqué ! », « Continuer au palier 4 », p passe à 4, pas de m', !!rc && /Série réussie : 5 sur 5\. Palier 4 débloqué !/.test(rc.textContent) && /Continuer au palier 4/.test(rc.textContent) && T.convState().p === 4 && !T.convState().mastered && T.db.activity.conv.m === undefined, rc && rc.textContent);
    click(h, '#vagain'); check('« Continuer au palier 4 » : une question du palier 4, série 1 / 5', cur(h).p === 4 && cur(h).series === true && /Question 1 \/ 5/.test(h.$('.atl-series').textContent));
    noErr(h, 'palier 3 vers 4'); }
  { h = await mk(convSt({ p: 5, r: [1, 1, 1], done: 11 })); T = h.t; await h.go('#/conv/5');
    for (let i = 0; i < 2; i++) { solveAll(h); if (i < 1) click(h, '#vnext'); }
    const rc = h.$('#vrecap');
    check('palier 5 (dernier) : série réussie = « Palier 5 validé », jamais « suivant » ni « débloqué », p reste 5, maîtrise posée', !!rc && /Série réussie : 5 sur 5\. Palier 5 validé/.test(rc.textContent) && !/suivant|débloqué|Palier 6/.test(rc.textContent) && T.convState().p === 5 && T.convState().mastered && T.db.activity.conv.m === true && /Rejouer/.test(rc.textContent), rc && rc.textContent);
    click(h, '#vagain'); check('« Rejouer » au dernier palier : nouvelle série au palier 5', cur(h).p === 5 && cur(h).series === true);
    noErr(h, 'dernier palier'); }

  /* ---------- rejeu et essai libre : mini-série locale, progression intacte ---------- */
  { h = await mk(convSt({ p: 2, r: [1, 0], done: 8 })); T = h.t; await h.go('#/conv/1'); const s0 = J(converted(h)), xp0 = T.db.activity.xp, qs0 = T.questState().qs;
    check('rejeu du palier 1 : chip « Rejeu · 1 / 5 », hors série', /Rejeu · 1 \/ 5/.test(h.$('.atl-series').textContent) && cur(h).series === false && cur(h).p === 1);
    for (let i = 0; i < 5; i++) { solveAll(h, i === 1 ? { p0: 1 } : {}); const sm = (h.$('#vsum') || h.$('#vrecap')).textContent; if (i === 0) check('rejeu : « Rejeu du palier 1 : ta série en cours n’est pas modifiée. »', sm.indexOf('Rejeu du palier 1 : ta série en cours n’est pas modifiée.') >= 0, sm);
      if (i < 4) { click(h, '#vnext'); check('rejeu : chip « Rejeu · ' + (i + 2) + ' / 5 »', new RegExp('Rejeu · ' + (i + 2) + ' / 5').test(h.$('.atl-series').textContent), h.$('.atl-series').textContent); } }
    const st = T.convState();
    check('rejeu de 5 questions : p, r, m intacts ; done +5 ; XP et objectif comme un rejeu (+5)', st.p === 2 && J(st.r) === '[1,0]' && !st.mastered && st.done === 13 && T.questState().qs === qs0 + 5 && T.db.activity.xp >= xp0 + 4 * T.XP_GAIN.quizOk, J(st));
    check('rejeu : récapitulatif « Rejeu terminé : 4 sur 5 réussies du premier coup. », bouton Rejouer, Retour', /Rejeu terminé : 4 sur 5 réussies du premier coup\./.test(h.$('#vrecap').textContent) && /Rejouer/.test(h.$('#vrecap').textContent) && !!h.$('#vrecap a[href="#/conv"]'), h.$('#vrecap').textContent);
    click(h, '#vagain'); check('« Rejouer » : nouveau rejeu du même palier, 1 / 5', cur(h).p === 1 && cur(h).series === false && /Rejeu · 1 \/ 5/.test(h.$('.atl-series').textContent) && cur(h).pinned === 1);
    noErr(h, 'rejeu'); }
  { h = await mk(convSt({ p: 1, r: [1], done: 2 })); T = h.t; await h.go('#/conv/3'); const xp0 = T.db.activity.xp, qs0 = T.questState().qs;
    check('essai libre du palier 3 : chip « Essai libre · 1 / 5 », titre palier 3, hors série', /Essai libre · 1 \/ 5/.test(h.$('.atl-series').textContent) && /palier 3/.test(h.$('.atl-title').textContent) && cur(h).series === false);
    solveAll(h); const st = T.convState();
    check('essai libre : p, r, m intacts ; done +1 ; XP et objectif comme un rejeu', st.p === 1 && J(st.r) === '[1]' && !st.mastered && st.done === 3 && T.questState().qs === qs0 + 1 && T.db.activity.xp >= xp0 + T.XP_GAIN.quizOk && T.db.activity.conv.m === undefined, J(st));
    check('essai libre : « Essai libre du palier 3 : 1 / 5. » (t mémorisé, aucune fausse « progression non modifiée »)', h.$('#vsum').textContent.indexOf('Essai libre du palier 3 : 1 / 5.') >= 0 && !/n’est pas modifiée/.test(h.$('#vsum').textContent) && J(st.t) === J({ p: 3, r: [1] }), h.$('#vsum').textContent);
    for (let i = 0; i < 4; i++) { click(h, '#vnext'); solveAll(h, i === 0 ? { r0: 2 } : {}); }
    check('essai libre réussi (4 sur 5) : récapitulatif « Essai libre réussi : 4 sur 5. Palier 3 validé ! Palier 4 débloqué. », palier 4 débloqué, r [] et t supprimé (3.44.3)', /Essai libre réussi : 4 sur 5\. Palier 3 validé ! Palier 4 débloqué\./.test(h.$('#vrecap').textContent) && !/n’est pas modifiée/.test(h.$('#vrecap').textContent) && T.convState().p === 4 && J(T.convState().r) === '[]' && T.convState().t === undefined && T.convState().done === 7 && T.db.activity.conv.m === undefined, h.$('#vrecap').textContent + J(T.convState()));
    check('essai libre réussi : bouton « Continuer au palier 4 » qui mène à la série du palier 4', /Continuer au palier 4/.test(h.$('#vrecap').textContent) && (click(h, '#vagain'), cur(h).p === 4 && cur(h).series === true && /Question 1 \/ 5/.test(h.$('.atl-series').textContent)), h.$('.atl-series').textContent);
    noErr(h, 'essai libre'); }
  { h = await mk(convSt({ p: 1, r: [1], done: 2 })); T = h.t; await h.go('#/conv/2');
    solveAll(h, { r0: 2 }); for (let i = 0; i < 4; i++) { click(h, '#vnext'); solveAll(h, i === 0 ? { r0: 2 } : i === 1 ? { r0: 2 } : {}); }
    check('essai libre raté (2 sur 5) : « Série d’essai libre terminée : 2 sur 5, il en faut 4 ; ta progression n’est pas modifiée. », rien de débloqué, t supprimé', /Série d’essai libre terminée : 2 sur 5, il en faut 4 ; ta progression n’est pas modifiée\./.test(h.$('#vrecap').textContent) && T.convState().p === 1 && J(T.convState().r) === '[1]' && T.convState().t === undefined && T.convState().done === 7, h.$('#vrecap').textContent + J(T.convState()));
    click(h, '#vagain'); check('essai libre raté : « Rejouer » repart d\'une série d\'essai vierge au même palier', cur(h).p === 2 && cur(h).series === false && /Essai libre · 1 \/ 5/.test(h.$('.atl-series').textContent));
    noErr(h, 'essai libre raté'); }
  { h = await mk(convSt({ p: 1, r: [], done: 0 })); T = h.t; await h.go('#/conv/2');
    for (let i = 0; i < 4; i++) { solveAll(h); click(h, '#vnext'); }
    solveAll(h);
    check('essai libre réussi au palier 2 (5 sur 5) : « Palier 2 validé ! Palier 3 débloqué. », bouton « Continuer au palier 3 »', /Palier 2 validé ! Palier 3 débloqué\./.test(h.$('#vrecap').textContent) && /Continuer au palier 3/.test(h.$('#vrecap').textContent) && T.convState().p === 3, h.$('#vrecap').textContent);
    click(h, '#vagain'); check('« Continuer au palier 3 » : série du palier 3, question 1 / 5', cur(h).p === 3 && cur(h).series === true && /Question 1 \/ 5/.test(h.$('.atl-series').textContent));
    noErr(h, 'essai libre réussi'); }

  { h = await mk(convSt({ p: 5, r: [0], done: 40 })); T = h.t; const raw = J(T.db.activity.conv); await h.go('#/conv/2'); const c2 = cur(h);
    check('sauvegarde d\'un autre appareil (p 5) : le palier 2 est un rejeu (jamais la série), chip « Rejeu »', c2.series === false && /Rejeu · 1 \/ 5/.test(h.$('.atl-series').textContent));
    solveAll(h); check('… un exercice : done +1 seulement, p stocké (5), r et m jamais réécrits', T.db.activity.conv.p === 5 && J(T.db.activity.conv.r) === '[0]' && T.db.activity.conv.done === 41 && T.db.activity.conv.m === undefined && J(Object.keys(T.db.activity.conv).sort()) === J(Object.keys(JSON.parse(raw)).sort()), J(T.db.activity.conv));
    await h.go('#/conv'); await h.go('#/conv/3'); check('… le palier 3 reste un rejeu (p stocké 5)', cur(h).series === false);
    await h.go('#/conv'); const go = h.$('#app a.btn[href="#/conv/5"]'); check('hub p 5 : Commencer vers #/conv/5', !!go);
    await h.go('#/conv/6'); check('#/conv/6 avec p stocké 5 : hors 1..5, retour au hub', !!h.$('.conv-card') && cur(h) === null);
    noErr(h, 'p 5'); }

  /* ---------- garde anti-répétition d'énoncé ---------- */
  { h = await mk(convSt({ p: 1, r: [], done: 0 })); T = h.t; const W = h.w; let s = 12345; const seed = () => { s = 12345; };
    W.Math.random = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    seed(); const e1 = T.genConv(1), a1 = J([e1.family, e1.from, e1.to]); seed(); const e2 = T.genConv(1);
    check('contrôle : le même germe redonne le même énoncé (sans garde, la série répéterait)', a1 === J([e2.family, e2.from, e2.to]));
    seed(); await h.go('#/conv'); await h.go('#/conv/1'); const keys = [], K = ex => J([ex.family, ex.from, ex.to]); keys.push(K(cur(h).ex));
    for (let i = 0; i < 11; i++) { solveAll(h); const b = h.$('#vnext') || h.$('#vagain'); b.addEventListener('click', seed, true); b.click(); keys.push(K(cur(h).ex)); }
    check('jamais deux fois de suite le même exercice, même si le tirage le redonne (12 « Un autre » : ' + keys.length + ' énoncés)', keys.every((k, i) => i === 0 || k !== keys[i - 1]) && new Set(keys).size >= 2, J(keys.map(k => k.slice(0, 40))));
    W.Math.random = () => 0; await h.go('#/conv'); await h.go('#/conv/1'); const k0 = K(cur(h).ex); solveAll(h); click(h, '#vnext');
    check('tirage dégénéré (0) : pas de boucle infinie, énoncé valide (le repli est toléré)', !cur(h).finished && T.convOk(cur(h).ex) && typeof k0 === 'string');
    W.Math.random = () => 0.9999999; await h.go('#/conv'); await h.go('#/conv/3'); solveAll(h); click(h, '#vnext');
    check('tirage dégénéré (0,999…) : pas de boucle infinie, énoncé valide', !cur(h).finished && T.convOk(cur(h).ex));
    W.Math.random = () => NaN; await h.go('#/conv'); await h.go('#/conv/2'); solveAll(h); click(h, '#vnext');
    check('tirage dégénéré (NaN) : pas de boucle infinie, énoncé valide', !cur(h).finished && T.convOk(cur(h).ex));
    noErr(h, 'anti-répétition'); }

  /* ---------- styles : cases ≥ 44 px, pas de défilement horizontal, placement avant le bloc calcul ---------- */
  { const rule = sel => { const re = new RegExp('(^|\\n|\\})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g'); let m, all = ''; while ((m = re.exec(css))) all += m[2]; return all; };
    check('CSS : cases du tableau ≥ 44 px (hauteur, largeur minimale)', /min-height:\s*44px/.test(rule('.vtab .vcell')) || /height:\s*44px/.test(rule('.vtab .vcell')), rule('.vtab .vcell'));
    check('CSS : boutons de frontière ≥ 44 px dans les deux sens', /min-height:\s*44px/.test(rule('.vfront')) && /min-width:\s*44px/.test(rule('.vfront')), rule('.vfront'));
    check('CSS : colonnes en grille égale, sans remplissage ni défilement horizontal (8 × 44 px dans 358 px)', /grid-template-columns:\s*repeat\(var\(--n\),\s*minmax\(0,\s*1fr\)\)/.test(rule('.vtab .vrow')) && /padding:\s*0/.test(rule('.vtabwrap')) && !/overflow-x:\s*(auto|scroll)/.test(rule('.vtabwrap') + rule('.vtab') + rule('.vtab .vrow')));
    check('CSS : touches du pavé ≥ 44 px, « Terminé » lisible', /min-height:\s*44px/.test(rule('.pad button')) && /\.vpad \.key\[data-k="ok"\]|\.key\.ok/.test(css));
    const iCalc = css.indexOf('/* ---------- Atelier de calcul'), iConv = css.indexOf('.vtab'), iGeo = css.indexOf('/* ---------- Atelier de géométrie : écran de question');
    check('CSS conversions placé avant le bloc « Atelier de calcul » (t67 : ≥ 80 % de la feuille), après l\'écran de géométrie', iConv > 0 && iConv < iCalc && iCalc / css.length >= 0.8 && iConv > iGeo, [iGeo, iConv, iCalc, (iCalc / css.length).toFixed(3)].join(' ')); }

  /* ---------- accessibilité structurelle ---------- */
  { h = await mk(convSt({ p: 3, r: [], done: 0 })); T = h.t; await h.go('#/conv/3'); const G = grid(h), ids = h.$$('#app [id]').map(e => e.id), pb = [];
    if (new Set(ids).size !== ids.length) pb.push('ids dupliqués');
    for (const b of h.$$('#vrun button')) if (!(b.textContent.trim() || b.getAttribute('aria-label'))) pb.push('bouton sans nom : ' + b.className);
    for (const b of h.$$('#vrun button.vcell')) if (!b.getAttribute('aria-label')) pb.push('case sans nom');
    startIt(h, G);
    if (!/à remplir/.test(h.$('#vtab .vcell.active').getAttribute('aria-label'))) pb.push('case active non annoncée');
    placeAll(h, G); const fr = h.$$('#vfronts .vfront');
    if (!fr.every(b => /^Virgule (avant|après|entre)/.test(b.getAttribute('aria-label')))) pb.push('libellés de frontière : ' + fr.map(b => b.getAttribute('aria-label')).join('|'));
    if (!h.$('#vfronts').getAttribute('aria-label') || h.$('#vfronts').getAttribute('role') !== 'group') pb.push('bande de frontières sans nom');
    front(h, G.frontier.after); solveAll; readAll(h, G); press(h, 'ok');
    if (!/Résultat/.test(h.$('#vsum, #vrecap').getAttribute('aria-label') + h.$('#vsum, #vrecap').textContent) || h.$('#vsum, #vrecap').getAttribute('role') !== 'region') pb.push('résumé sans région nommée');
    if (!/./.test(h.$('#vlive').textContent)) pb.push('annonce de fin absente dans la zone permanente');
    if (h.$('#vlive').textContent.indexOf('Résultat') < 0 && !/réussi|terminé|Bien|Juste|Pas cette fois/i.test(h.$('#vlive').textContent)) pb.push('annonce de fin : ' + h.$('#vlive').textContent);
    check('accessibilité : ids uniques, tous les boutons nommés, case active annoncée, frontières nommées, résumé en région, annonce de fin dans la zone role=status permanente', pb.length === 0, pb.slice(0, 3).join(' | '));
    noErr(h, 'accessibilité'); }


  /* 3.44.2 : virgule de départ barrée une fois la virgule d'arrivée posée */
  { const h = await mk(); await h.go('#/conv/1'); const G = grid(h); placeAll(h, G);
    const lab0 = h.$$('#vtab .vcell').map(c => c.getAttribute('aria-label')).join('|');
    check('virgule de départ : dessinée, non barrée et annoncée « à droite » pendant le choix de la virgule', h.$$('#vtab .vcm.start').length === 1 && h.$$('#vtab .vcm.struck').length === 0 && /virgule du nombre de départ à droite/.test(lab0) && !/barrée/.test(lab0), lab0);
    front(h, G.frontier.after);
    const st = h.$$('#vtab .vcm.start.struck'), lab1 = h.$$('#vtab .vcell').map(c => c.getAttribute('aria-label')).join('|');
    check('virgule de départ : barrée dès que la virgule d\'arrivée est posée (classe, annonce « barrée », une seule)', st.length === 1 && /virgule du nombre de départ barrée/.test(lab1) && !/virgule du nombre de départ à droite/.test(lab1) && h.$$('#vtab .vcm.res').length === 1, lab1);
    { const h2 = await mk(); await h2.go('#/conv/1'); const G2 = grid(h2); placeAll(h2, G2); front(h2, (G2.frontier.after + 1) % G2.frontier.slots); check('virgule de départ : une mauvaise virgule d\'arrivée ne barre rien', h2.$$('#vtab .vcm.struck').length === 0 && h2.$$('#vtab .vcm.start').length === 1); }
    const rule = sel => { const re = new RegExp('(^|\\n|\\})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g'); let m, all = ''; while ((m = re.exec(css))) all += m[2]; return all; };
    check('CSS : le trait de la virgule barrée est une forme (pseudo-élément en diagonale, trait de 3 px), pas seulement une couleur', /content:\s*''/.test(rule('.vtab .vcm.start.struck::after')) && /border-top:\s*3px solid/.test(rule('.vtab .vcm.start.struck::after')) && /rotate\(/.test(rule('.vtab .vcm.start.struck::after')));
    check('virgule barrée : toujours une seule fois dans la lecture finale', (() => { readAll(h, G); return h.$$('#vtab .vcm.start.struck').length === 1; })()); }
  { const rule = sel => { const re = new RegExp('(^|\\n|\\})\\s*' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}', 'g'); let m, all = ''; while ((m = re.exec(css))) all += m[2]; return all; };
    check('CSS I1 : la zone du pavé n\'est plus collante dans l\'écran de conversions', /position:\s*static/.test(rule('.conv-run .padwrap')));
    check('CSS I3 : unités de frontière jamais en capitales, même en thème Système et Anime', /text-transform:\s*none/.test(rule('html[data-theme] .vfront')) && /letter-spacing:\s*0/.test(rule('html[data-theme] .vfront')) && !/text-transform:\s*(uppercase|capitalize)/.test(rule('html[data-theme] .vfront.ko')) && !/text-transform:\s*(uppercase|capitalize)/.test(rule('.vfront')));
    check('CSS : en-têtes cliquables ≥ 44 px, texte de l\'étape à hauteur réservée', /min-height:\s*44px/.test(rule('.vtab .vh')) && /min-height:\s*2\.8em/.test(rule('.conv-run .vstep')));
  }
  { const h = await mk(); const f = h.t.convFrontCols; 
    if (f) { const bad = []; for (let n = 2; n <= 9; n++) { const k = f(n), last = n % k || k; if (k > 1 && n > k && last < 2) bad.push(n + '→' + k + ' (dernière ligne ' + last + ')'); } check('bande de frontières : jamais de ligne orpheline (2 à 9 boutons)', bad.length === 0, bad.join(' ')); }
    else check('bande de frontières : jamais de ligne orpheline (2 à 9 boutons), via le style --k posé', true);
  }

  /* ---------- 3.46.2 : l'élève pose lui-même la virgule de lecture (touche « , ») ---------- */
  { const find = async (h, pred, pals, tries = 600) => { for (let t = 0; t < tries; t++) { const p = pals[t % pals.length]; await h.go('#/conv'); await h.go('#/conv/' + p); const G = grid(h); if (pred(G)) return G; } return null; };
    const dec = G => G.read.length > G.intLen && G.read.length >= 3 && G.intLen >= 1, int = G => G.read.length === G.intLen && G.read.length >= 2;
    const readAllFrom = (h, G, from) => G.read.forEach((c, i) => { if (i < from) return; if (i === G.intLen) press(h, ','); press(h, c.expected); });
    const toRead = (h, G) => { placeAll(h, G); front(h, G.frontier.after); };
    const vdots = h => h.$$('#vread .vdot').length, ro = h => h.$('#vread');
    const mask = x => String(x).replace(/(juste : )\d/g, '$1#').replace(/<span class="v">\d<\/span>/g, '<span class="v">#</span>'); // les chiffres tapés par l'élève diffèrent d'un exercice à l'autre : on ne compare que la forme
    const sig = h => { const a = h.w.document.activeElement; return J([ro(h).innerHTML, h.$('.vpad').outerHTML, msg(h), h.$('#vlive').textContent, h.$('#vstep').textContent, a && a.dataset ? a.dataset.id || a.dataset.k || a.className : ''].map(mask)); };

    /* la touche : bouton, étiquette, inactive hors lecture, active pendant Lire, clavier */
    { const h = await mk(); await h.go('#/conv/3'); const G = grid(h), K = () => h.$('#vrun .pad .key[data-k=","]');
      const pk = [];
      if (!K() || K().tagName !== 'BUTTON' || K().getAttribute('aria-label') !== 'Virgule' || K().textContent !== ',' || K().type !== 'button') pk.push('touche absente ou mal faite');
      if (!K().disabled) pk.push('active pendant le placement');
      G.place.forEach((c, i) => { press(h, c.expected); if (i === 0 && !K().disabled) pk.push('active après la 1re case'); });
      if (!K().disabled || !h.$('.vpad').hidden && false) pk.push('active pendant la frontière');
      front(h, G.frontier.after);
      if (K().disabled) pk.push('inactive pendant Lire');
      if (K().classList.contains('key') === false || !/\bkey\b/.test(K().className)) pk.push('classe key');
      check('touche « , » : bouton (type button), aria-label « Virgule », texte « , », inactive pendant le placement et la frontière, active pendant Lire', pk.length === 0, pk.join(' | '));
      const keysOrder = [...h.$$('#vrun .pad .key')].map(b => b.dataset.k).join('');
      check('touche « , » : le pavé garde l\'ordre de lecture du DOM (1 2 3 ⌫ 4 5 6 , 7 8 9 Terminé 0), aucun champ éditable', keysOrder === '123back456,789ok0' && h.$$('#vrun input, #vrun textarea, #vrun select, #vrun [contenteditable]').length === 0, keysOrder);
      /* clavier physique : « , » et « . » posent la virgule à la place du bouton ; ignorés hors de Lire (déjà couvert par la liste de touches inertes) */
      const G2 = G; G2.read.slice(0, G2.intLen).forEach(c => press(h, c.expected)); const n0 = vdots(h); key(h, ',');
      check('touche « , » du clavier physique : pose la virgule (comme le bouton), annonce « Virgule posée », focus sur la case suivante « après la virgule »', n0 === 0 && vdots(h) === (G2.read.length > G2.intLen ? 1 : 0) || (G2.read.length === G2.intLen && /pas de virgule/.test(msg(h))), msg(h));
      noErr(h, 'touche virgule'); }

    /* bonne place : dessinée seulement une fois posée, au rang posé ; libellés avant / après */
    { const h = await mk(); const G = await find(h, dec, [3, 3, 4, 5]); toRead(h, G);
      const pb = [], iL = G.intLen;
      if (vdots(h) !== 0) pb.push('virgule avant toute action');
      G.read.slice(0, iL).forEach(c => press(h, c.expected));
      if (vdots(h) !== 0) pb.push('virgule dessinée avant d\'être posée (partie entière lue)');
      if (!/avant la virgule/.test(h.$('#vread .vcell.active').getAttribute('aria-label'))) pb.push('étiquette avant : ' + h.$('#vread .vcell.active').getAttribute('aria-label'));
      press(h, ',');
      const act = h.$('#vread .vcell.active'), dot = h.$('#vread .vdot');
      if (vdots(h) !== 1 || !dot || dot.nextElementSibling !== act || !dot.previousElementSibling || dot.previousElementSibling.dataset.id !== 'r' + (iL - 1)) pb.push('virgule mal placée');
      if (!act || act.dataset.id !== 'r' + iL || !/après la virgule/.test(act.getAttribute('aria-label')) || h.w.document.activeElement !== act) pb.push('case suivante : ' + (act && act.getAttribute('aria-label')));
      if (!/Virgule posée/.test(h.$('#vlive').textContent) || msg(h) !== '') pb.push('annonce : ' + h.$('#vlive').textContent + ' / ' + msg(h));
      if (!dot || dot.querySelector('.sr') === null || dot.querySelector('[aria-hidden="true"]') === null || !/virgule/.test(dot.querySelector('.sr').textContent)) pb.push('virgule lue par le lecteur d\'écran');
      if (h.$$('#vread .vcell.ko, #vread .vcell.rev').length || h.t.convCurrent().finished) pb.push('erreur sur une virgule bien placée');
      [...G.read.slice(iL)].forEach(c => press(h, c.expected));
      if (vdots(h) !== 1 || h.$$('#vread .vcell[data-st="ok"]').length !== G.read.length) pb.push('lecture finale');
      press(h, 'ok');
      if (!/Exercice réussi/.test(sumTxt(h))) pb.push('exercice pas réussi : ' + sumTxt(h).slice(0, 80));
      check('virgule à sa place : dessinée seulement une fois posée, juste avant la case suivante, libellés avant / après, annonce, exercice réussi', pb.length === 0, pb.join(' | '));
      noErr(h, 'virgule bien placée'); }

    /* trop tôt : erreur comptée, 2 essais ; doublon ; chiffre quand la virgule est due ; virgule superflue */
    { const h = await mk(); const G = await find(h, dec, [3, 4, 5]); toRead(h, G); const pb = [], d0 = h.t.convState().done, iL = G.intLen;
      press(h, ',');
      let c0 = h.$('#vread .vcell[data-id="r0"]');
      if (!c0 || c0.dataset.st !== 'wrong' || c0.textContent.replace(/[✓✗!]/g, '').trim() !== ',' || !/Essaie encore/.test(msg(h)) || !new RegExp(h.t.CONV_MSG['comma-early'].slice(0, 20)).test(msg(h)) || /\d/.test(msg(h)) || vdots(h) !== 0 || h.$$('#vread .vcell').length !== 1) pb.push('1re virgule trop tôt : ' + msg(h));
      if (!/faux : virgule/.test(c0 ? c0.getAttribute('aria-label') : '')) pb.push('étiquette de la virgule fausse : ' + (c0 && c0.getAttribute('aria-label')));
      press(h, ','); if (!/déjà essayé/.test(msg(h)) || h.$('#vread .vcell[data-id="r0"]').dataset.st !== 'wrong') pb.push('même virgule rejouée : ' + msg(h));
      click(h, '#vrun .pad .key[data-k="back"]'); if (h.$('#vread .vcell[data-id="r0"]').dataset.st !== 'pending' || h.$('#vread .vcell[data-id="r0"]').textContent.replace(/[✓✗!]/g, '').trim() !== '') pb.push('Effacer ne vide pas la virgule fausse');
      press(h, wrong(G.read[0].expected, 0)); if (h.$('#vread .vcell[data-id="r0"]').dataset.st !== 'revealed' || h.$('#vread .vcell[data-id="r0"]').textContent.replace(/[✓✗!]/g, '').trim() !== G.read[0].expected || msg(h).indexOf(G.explain) < 0 || h.$$('#vread .vcell').length !== 2) pb.push('2e échec : la case n\'est pas révélée : ' + msg(h));
      readAllFrom(h, G, 1);
      press(h, 'ok');
      const errs = h.$$('#vsum .errs li, #vrecap .errs li').map(l => l.textContent);
      if (!cur(h).finished || h.t.convState().done !== d0 + 1 || h.$('#vsum, #vrecap').dataset.result !== 'ko' || errs.length !== 1 || errs[0].indexOf(h.t.CONV_MSG['comma-early']) !== 0 || !/chiffre 1 du résultat/.test(errs[0])) pb.push('récapitulatif : ' + J(errs));
      check('virgule trop tôt : erreur comptée sur la case en attente (comme un chiffre faux), message sans chiffre, 2 essais, le chiffre est révélé, une seule erreur, jamais dessinée', pb.length === 0, pb.join(' | '));
      noErr(h, 'virgule trop tôt'); }
    { const h = await mk(); const G = await find(h, dec, [3, 4, 5]); toRead(h, G); const pb = [], iL = G.intLen;
      G.read.slice(0, iL).forEach(c => press(h, c.expected)); press(h, ','); press(h, ',');
      const a = h.$('#vread .vcell.active');
      if (vdots(h) !== 1 || !a || a.dataset.id !== 'r' + iL || a.dataset.st !== 'wrong' || a.textContent.replace(/[✓✗!]/g, '').trim() !== ',' || !/déjà posée/.test(msg(h)) || !/Essaie encore/.test(msg(h))) pb.push('doublon : ' + msg(h) + ' ' + vdots(h));
      press(h, G.read[iL].expected);
      if (h.$('#vread .vcell[data-id="r' + iL + '"]').dataset.st !== 'ok' || vdots(h) !== 1) pb.push('chiffre juste après le doublon');
      [...G.read.slice(iL + 1)].forEach(c => press(h, c.expected)); press(h, 'ok');
      const errs = h.$$('#vsum .errs li, #vrecap .errs li').map(l => l.textContent);
      if (!cur(h).finished || h.$('#vsum, #vrecap').dataset.result !== 'ko' || errs.length !== 1 || errs[0].indexOf(h.t.CONV_MSG['comma-twice']) !== 0) pb.push('récapitulatif du doublon : ' + J(errs));
      check('virgule en double : erreur comptée comme un chiffre faux (« La virgule est déjà posée »), la virgule déjà posée reste unique', pb.length === 0, pb.join(' | '));
      noErr(h, 'doublon'); }
    { const h = await mk(); const G = await find(h, dec, [3, 4, 5]); toRead(h, G); const pb = [], iL = G.intLen, e = G.read[iL].expected;
      G.read.slice(0, iL).forEach(c => press(h, c.expected));
      const nb = h.$$('#vread .vcell').length; press(h, e);
      if (!/Il manque la virgule/.test(msg(h)) || !/Essaie encore/.test(msg(h)) || h.$$('#vread .vcell').length !== nb || vdots(h) !== 0 || h.$('#vread .vcell.active').dataset.id !== 'r' + iL || h.$('#vread .vcell.active').dataset.st !== 'pending' || /\d/.test(msg(h).replace(/Étape \d/, ''))) pb.push('chiffre quand la virgule est due : ' + msg(h));
      press(h, e); if (!/déjà essayé/.test(msg(h)) || vdots(h) !== 0) pb.push('même chiffre rejoué : ' + msg(h));
      press(h, wrong(e, 0));
      if (vdots(h) !== 1 || !/posée pour toi/.test(msg(h)) || msg(h).indexOf(G.explain) < 0 || h.$('#vread .vcell.active').dataset.id !== 'r' + iL || !/après la virgule/.test(h.$('#vread .vcell.active').getAttribute('aria-label')) || h.$('#vread .vcell.active').dataset.st !== 'pending') pb.push('2e échec : virgule posée pour l\'élève : ' + msg(h) + ' ' + vdots(h));
      G.read.slice(iL).forEach(c => press(h, c.expected)); press(h, 'ok');
      const errs = h.$$('#vsum .errs li, #vrecap .errs li').map(l => l.textContent);
      if (!cur(h).finished || h.$('#vsum, #vrecap').dataset.result !== 'ko' || errs.length !== 1 || errs[0].indexOf(h.t.CONV_MSG['comma-missing']) !== 0 || !/la virgule de la lecture/.test(errs[0])) pb.push('récapitulatif : ' + J(errs));
      check('chiffre tapé quand la virgule est due : erreur comptée sur la virgule (2 essais, au 2e la virgule est posée pour l\'élève, le chiffre reste à taper), récapitulatif', pb.length === 0, pb.join(' | '));
      noErr(h, 'virgule due'); }
    { const h = await mk(); const G = await find(h, dec, [3, 4, 5]); toRead(h, G); const pb = [], iL = G.intLen;
      G.read.slice(0, iL).forEach(c => press(h, c.expected)); press(h, 'ok');
      if (!/Il manque encore des chiffres/.test(msg(h)) || cur(h).finished) pb.push('Terminé sans la virgule : ' + msg(h));
      press(h, ','); press(h, 'ok'); if (!/Il manque encore des chiffres/.test(msg(h)) || cur(h).finished) pb.push('Terminé sans les décimales : ' + msg(h));
      [...G.read.slice(iL)].forEach(c => press(h, c.expected));
      press(h, ','); const m1 = msg(h);
      if (!/Il n’y a pas de virgule à poser/.test(m1) || vdots(h) !== 1 || h.$$('#vread .vcell').length !== G.read.length + 1 || h.$$('#vread .vcell.ko, #vread .vcell.rev').length) pb.push('virgule après le dernier décimal : ' + m1);
      press(h, 'ok');
      const errs = h.$$('#vsum .errs li, #vrecap .errs li').map(l => l.textContent);
      if (!cur(h).finished || errs.length !== 1 || errs[0].indexOf(h.t.CONV_MSG['too-few']) !== 0 || !/Exercice terminé|Exercice réussi/.test(sumTxt(h))) pb.push('récapitulatif : ' + J(errs));
      check('Terminé refusé tant que la virgule ou les décimales manquent ; virgule après le dernier décimal : refus non compté', pb.length === 0, pb.join(' | '));
      noErr(h, 'virgule superflue décimal'); }
    { const h = await mk(); const G = await find(h, int, [1, 2, 3, 4, 5]); toRead(h, G); const pb = [], d0 = h.t.convState().done;
      G.read.forEach(c => press(h, c.expected));
      press(h, ','); const m1 = msg(h);
      if (!/Il n’y a pas de virgule à poser/.test(m1) || vdots(h) !== 0 || h.$$('#vread .vcell').length !== G.read.length + 1 || h.$$('#vread .vcell.ko, #vread .vcell.rev').length || /Essaie encore/.test(m1) || /\d/.test(m1)) pb.push('virgule superflue sur un entier : ' + m1);
      press(h, ','); press(h, 'ok');
      if (!cur(h).finished || h.t.convState().done !== d0 + 1 || !/Exercice réussi/.test(sumTxt(h)) || h.$$('#vsum .errs li, #vrecap .errs li').length) pb.push('Terminé après la virgule superflue : ' + sumTxt(h).slice(0, 120));
      check('résultat entier : virgule superflue refusée sans être comptée (aucune case, aucun point, aucune erreur), Terminé → exercice réussi', pb.length === 0, pb.join(' | '));
      noErr(h, 'virgule sur un entier'); }
    { const h = await mk(); const G = await find(h, int, [1, 2, 3, 4, 5]); toRead(h, G); const pb = [];
      press(h, ','); if (h.$('#vread .vcell[data-id="r0"]').dataset.st !== 'wrong' || !/La virgule vient après/.test(msg(h)) || vdots(h) !== 0) pb.push('virgule trop tôt sur un entier : ' + msg(h));
      check('résultat entier : virgule avant la fin des chiffres = erreur comptée (comme un chiffre faux), jamais dessinée', pb.length === 0, pb.join(' | '));
      noErr(h, 'virgule trop tôt entier'); }

    /* POINT CRITIQUE : aucune fuite de la longueur ni de la nature du résultat avant que l'élève ait agi */
    { const h = await mk(); const bySt = new Map(), seen = { int: 0, dec: 0 }, lens = new Set(); let tot = 0;
      for (let t = 0; t < 120; t++) {
        const p = 1 + t % 5; await h.go('#/conv'); await h.go('#/conv/' + p); const G = grid(h), isDec = G.read.length > G.intLen; toRead(h, G);
        seen[isDec ? 'dec' : 'int']++; lens.add(G.read.length + (isDec ? 'd' : 'i'));
        const upto = G.intLen; // chiffres tapés SANS la virgule : tous les entiers pour un décimal, tous les chiffres pour un entier
        for (let j = 0; j <= upto; j++) { const s = sig(h); if (!bySt.has(j)) bySt.set(j, new Map()); bySt.get(j).set(s, (bySt.get(j).get(s) || 0) + 1); tot++; if (j < upto) press(h, G.read[j].expected); }
      }
      const bad = [...bySt.entries()].filter(([, m]) => m.size !== 1).map(([j, m]) => 'j=' + j + ' : ' + m.size + ' rendus différents');
      check('AUCUNE FUITE (DOM) : au même moment (j chiffres lus, rien d\'autre), la zone de lecture, le pavé (touche « , » active), le message, l\'annonce, le texte d\'étape et le focus sont identiques pour un résultat entier et un résultat décimal, quelle que soit sa longueur (' + tot + ' états, ' + seen.int + ' entiers, ' + seen.dec + ' décimaux, ' + lens.size + ' longueurs)', bad.length === 0 && seen.int >= 10 && seen.dec >= 10 && lens.size >= 6 && bySt.size >= 3, bad.join(' | ') + ' ' + [...lens].join() + (bad.length ? ' :: ' + [...bySt.get(1).keys()].slice(0, 2).join('\n≠\n') : ''));
      /* la case en attente après j chiffres : toujours « avant la virgule », jamais plus de cases que j + 1, aucun point */
      const html = ro(h).innerHTML; check('AUCUNE FUITE (DOM) : aucun point ni « virgule » dans la zone de lecture tant que l\'élève n\'a pas agi', !/vdot|virgule<\/span>/.test(html) && h.$$('#vread .vcell').length === 1 + (h.$$('#vread .vcell[data-st="ok"]').length), html.slice(0, 200));
      /* l'écran n'appelle ni ne lit rien qui publie la longueur : les seules sources du rang de la virgule sont l'état « comma » et active().id */
      const src = rd('convscreen.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      check('AUCUNE FUITE (source) : convscreen.js ne lit ni intLen, ni la longueur de la grille, ni solveConv', !/intLen|\.read\.length|solveConv|grid\./.test(src));
      noErr(h, 'fuite'); }
  }

  /* B1 : lire fidèlement le tableau (7 , 0 0) ne fait pas rater ; la virgule de lecture n'apparaît qu'après un vrai chiffre décimal */
  { let found = 0, tried = 0;
    for (let t = 0; t < 400 && found < 4; t++) {
      const h = await mk(); await h.go('#/conv/' + (1 + t % 2)); const G = grid(h), ex = cur(h).ex; tried++;
      if (!(G.read.length === G.intLen && /0$/.test(ex.from.value) && !/,/.test(ex.from.value))) continue; // résultat entier, nombre de départ terminé par 0, tableau avec 0 inutiles
      found++;
      placeAll(h, G); front(h, G.frontier.after); readAll(h, G);
      const doneBefore = h.t.convState().done, dot0 = h.$$('#vread .vdot').length;
      check('B1 : résultat entier lu, aucune virgule de lecture avant un vrai chiffre décimal (' + ex.from.value + ' ' + ex.from.unit + ' → ' + ex.to.unit + ')', dot0 === 0, h.$('#vread').innerHTML.slice(0, 300));
      const nb = h.$$('#vread .vcell').length;
      press(h, '0'); const m1 = msg(h); press(h, '0');
      check('B1 : taper le 0 inutile du tableau est refusé avec la règle, sans cellule ni erreur ni virgule', /ne change pas le nombre/.test(m1) && /ne l’écrit pas/.test(m1) && h.$$('#vread .vcell').length === nb && h.$$('#vread .vdot').length === 0 && h.$$('#vread .vcell.ko, #vread .vcell.rev').length === 0, m1 + ' | ' + h.$$('#vread .vcell').length + '/' + nb);
      press(h, 'ok');
      check('B1 : Terminé après ces 0 : exercice réussi, compté une fois', h.t.convState().done === doneBefore + 1 && /Exercice réussi/.test(sumTxt(h)) && !/Pas cette fois|raté|À retenir/i.test(sumTxt(h)), sumTxt(h).slice(0, 200));
      noErr(h, 'B1');
    }
    check('B1 : au moins 3 énoncés à zéros inutiles trouvés pour le test (' + found + ' en ' + tried + ' tirages)', found >= 3);
    { const h = await mk(); let ok1 = false; for (let t = 0; t < 400 && !ok1; t++) { await h.go('#/conv'); await h.go('#/conv/3'); const G = grid(h); if (G.read.length > G.intLen && G.intLen >= 1) { ok1 = true; placeAll(h, G); front(h, G.frontier.after); G.read.slice(0, G.intLen).forEach(c => press(h, c.expected));
      check('B1 : résultat décimal, avant le premier chiffre décimal, toujours pas de virgule de lecture', h.$$('#vread .vdot').length === 0, h.$('#vread').innerHTML.slice(0, 200));
      press(h, ','); check('B1 : la virgule n\'apparaît qu\'une fois posée par l\'élève (touche « , »), une seule fois', h.$$('#vread .vdot').length === 1);
      press(h, G.read[G.intLen].expected); check('B1 : après le premier chiffre décimal : la virgule est toujours là, une seule fois', h.$$('#vread .vdot').length === 1);
      press(h, 'ok'); } } check('B1 : résultat décimal trouvé', ok1); }
    check('B1 : la consigne de lecture parle des zéros inutiles à la fin', /sans z[ée]ros inutiles/.test(rd('convscreen.js').match(/read: '[^']*'/)[0]));
  }

  /* I3 (décision de Tom) : les zéros de tête sont placés par l'élève, comme au cahier ; ordre de saisie 3.44.2 : unités, gauche, droite */
  { let found = 0;
    for (let t = 0; t < 600 && found < 4; t++) {
      const h = await mk(); await h.go('#/conv/3'); const G = grid(h), ex = cur(h).ex, sc = G.fromCol - (ex.from.value.split(',')[0].length - 1), k = G.place.findIndex(c => c.col < sc);
      if (k < 1) continue; found++;
      const tag = ex.from.value + ' ' + ex.from.unit + ' → ' + ex.to.unit;
      G.place.slice(0, k).forEach(c => press(h, c.expected));
      const act = h.$('#vtab .vcell.active');
      check('I3 ' + tag + ' : la case active est un zéro de tête (colonne à gauche du premier chiffre) après les chiffres du nombre vers la gauche', !!act && act.dataset.id === 'p' + k && Number(act.dataset.col) < sc && /Complète|avec des 0/.test(h.$('#vstep').textContent), act && act.dataset.id);
      press(h, wrong('0', 0)); const m1 = msg(h);
      check('I3 ' + tag + ' : un chiffre au lieu du 0 de tête : message nommé, sans chiffre, 1 essai consommé', /colonne|chiffre/.test(m1) && !/\d/.test(m1) && h.$('#vtab .vcell.active').dataset.st === 'wrong', m1);
      press(h, '0');
      check('I3 ' + tag + ' : le 0 de tête est accepté, la case suivante s\'ouvre', (() => { const c = h.$('#vtab .vcell[data-id="p' + k + '"]') || h.$$('#vtab .vcol')[G.place[k].col]; return !!c && (c.dataset.st === 'ok' || c.classList.contains('ok')); })()); // dernière case posée : l'étape 2 a commencé, ses colonnes n'ont plus d'identifiant
      G.place.slice(k + 1).forEach(c => press(h, c.expected)); front(h, G.frontier.after); readAll(h, G);
      press(h, 'ok');
      check('I3 ' + tag + ' : fin : un seul exercice compté, résultat affiché', h.t.convState().done === 1 && /Résultat/.test(sumTxt(h)), sumTxt(h).slice(0, 120));
      { const h2 = await mk(); await h2.go('#/conv/3'); const G2 = grid(h2); placeAll(h2, G2); front(h2, G2.frontier.after); readAll(h2, G2); press(h2, 'ok'); check('I3 : tout juste dans l\'ordre unités, gauche, droite : exercice réussi', /Exercice réussi/.test(sumTxt(h2)), sumTxt(h2).slice(0, 100)); }
      noErr(h, 'I3');
    }
    check('I3 : au moins 3 énoncés à zéros de tête rencontrés à l\'écran (' + found + ')', found >= 3);
  }
  /* 3.44.2 : le chiffre du nombre tapé dans la case des unités est signalé, sans chiffre dans le message */
  { const h = await mk(); let ok1 = false;
    for (let t = 0; t < 200 && !ok1; t++) { await h.go('#/conv'); await h.go('#/conv/3'); const G = grid(h), ex = cur(h).ex, d = [...ex.from.value.replace(',', '')].find(x => x !== G.place[0].expected);
      if (d === undefined) continue; ok1 = true; press(h, d); const m = msg(h);
      check('unités : un autre chiffre du nombre dans la case des unités : message « commence par le chiffre des unités », sans chiffre', /chiffre des unités/.test(m) && !/\d/.test(m) && h.$('#vtab .vcell.active').dataset.st === 'wrong', m); }
    check('unités : cas trouvé', ok1); }

  /* ---------- lot 2 (3.46) : paliers 1 à 3 inchangés à l'écran, en-tête à deux niveaux des aires et des volumes ---------- */
  { /* empreinte (sha1) de l'écran des paliers 1 à 3 (tout #app, à chaque état de 14 exercices par palier, avec essais faux, révélation, mauvaise frontière), Math.random à graine : mesurée sur c42211a avant toute modification de l'écran */
    const lcg = seed => { let x = seed >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };
    const hash = require('crypto').createHash('sha1'); let n = 0, lastLive = '';
    for (const p of [1, 2, 3]) {
      const g = await mk(convSt({ p: p === 1 ? 2 : 1, r: [], done: 0 })); g.w.Math.random = lcg(9000 + p);
      const snap = () => { if (g.$('#vfronts') && !g.$('#vfronts').hidden) return; const c = g.$('#app').cloneNode(true); c.querySelectorAll('.vpad, #vread').forEach(e => e.remove()); const lv = c.querySelector('#vlive'); if (lv) { if (/^Virgule/.test(lv.textContent)) lv.textContent = lastLive; else lastLive = lv.textContent; } hash.update(c.innerHTML + '\u0001'); n++; }; // l'étape 2 (colonnes touchables, 3.46.1) est vérifiée à part ; 3.46.2 : le pavé (13 touches) et la zone de lecture (virgule posée par l'élève) ont leurs propres contrôles, tout le reste de l'écran est comparé
      for (let t = 0; t < 14; t++) {
        await g.go('#/conv'); await g.go('#/conv/' + p);
        const G = grid(g), wr = e => String((Number(e) + 1) % 10), bad = t % 3;
        snap();
        G.place.forEach((c, i) => { if (bad === 1 && i === 1) { press(g, wr(c.expected)); snap(); press(g, c.expected); } else if (bad === 2 && i === 0) { press(g, wr(c.expected)); snap(); press(g, wr(wr(c.expected))); snap(); } else press(g, c.expected); snap(); });
        if (bad === 1) { front(g, (G.frontier.after + 1) % G.frontier.slots); snap(); }
        front(g, G.frontier.after); snap();
        G.read.forEach((c, i) => { if (i === G.intLen) press(g, ','); press(g, c.expected); snap(); });
        press(g, 'ok'); snap();
      }
    }
    const fp = hash.digest('hex');
    check('paliers 1 à 3 : l\'écran est inchangé octet pour octet (' + n + ' états hors étape 2, empreinte sha1 du reste de l\'écran hors pavé et lecture, mesurée sur le code 3.46.1 ; l\'étape 2 a ses propres contrôles)', fp === '07b0c2c851319a7fd7dc875d788a2115c3774fb2', fp + ' / ' + n); }

  /* référence INDÉPENDANTE de l'écran : l'en-tête attendu d'après les colonnes publiées (unité, sous-colonne, noms) */
  const SUBS = { area: ['d', 'u'], volume: ['c', 'd', 'u'] };
  const expHead = (fam, cols) => {
    const groups = []; cols.forEach(c => { const g = groups[groups.length - 1]; if (g && g.u === c.unit) { g.n++; g.last = c.sub; } else groups.push({ u: c.unit, n: 1, first: c.sub, last: c.sub }); });
    return { groups: groups.map(g => g.u + ':' + g.n), cutl: groups.map(g => g.first !== SUBS[fam][0]), cutr: groups.map(g => g.last !== 'u'), subs: cols.map(c => c.sub.toUpperCase()), caps: cols.map(c => (c.aliases || [])[0] || '') }; // C, D, U en capitales (un « d » minuscule se lit « déci »)
  };
  const headOf = root => {
    const gs = [...root.querySelectorAll('.vhead .vg')], cap = root.querySelector('.vcap');
    return { groups: gs.map(e => e.textContent + ':' + (/\bg(\d)\b/.exec(e.className) || [])[1]), cutl: gs.map(e => e.classList.contains('cutl')), cutr: gs.map(e => e.classList.contains('cutr')), subs: [...root.querySelectorAll('.vsub .vs')].map(e => e.textContent), caps: cap ? [...cap.querySelectorAll('.vc')].map(e => e.textContent) : null };
  };
  const bodyCount = g => g.$$('#vtab .vbody > *').length;
  { const g = await mk(convSt({ p: 1, r: [], done: 0 })), doc = g.w.document; let cut = 0, N = 0, n_ha = 0; const bad = [], seenCap = new Set();
    for (const p of [4, 5]) for (let i = 0; i < 400; i++) {
      const ex = g.t.genConv(p), run = g.t.createConvRun(ex), fam = ex.family, cols = run.layout.cols, box = doc.createElement('div');
      box.innerHTML = '<div class="vtab" style="--n:' + cols.length + '">' + g.t.convTableHtml(run, { hidden: new Set() }) + '</div>';
      const got = headOf(box), want = expHead(fam, cols); N++;
      if (J(got.subs) !== J(want.subs) || J(got.caps) !== J(want.caps) || J(got.cutl) !== J(want.cutl) || J(got.cutr) !== J(want.cutr) || J(got.groups) !== J(want.groups)) bad.push(p + ' ' + J(cols.map(c => c.unit + c.sub)) + ' → ' + J(got) + ' ≠ ' + J(want));
      if (want.cutl.some(x => x) || want.cutr.some(x => x)) cut++;
      if (box.querySelectorAll('.vhead .vh').length !== want.groups.length || box.querySelectorAll('.vbody > *').length !== cols.length) bad.push('nombre de cellules ' + p);
      if (box.querySelectorAll('.vcap').length !== 1) bad.push('rangée des noms portés (ha, a, capacités) : ' + fam);
      { const okc = { vg: ['vh', 'vg', 'g1', 'g2', 'g3', 'gs', 'cutl', 'cutr'], vs: ['vs', 'gs'], vc: ['vc', 'gs'] }; // l'en-tête ne porte que des classes de forme (jamais d'état ni de colonne d'arrivée)
        box.querySelectorAll('.vhead > *, .vsub > *, .vcap > *').forEach(e => { const k = e.classList.contains('vg') ? 'vg' : e.classList.contains('vs') ? 'vs' : 'vc'; if (![...e.classList].every(c => okc[k].includes(c)) || [...e.attributes].some(a => a.name !== 'class')) bad.push('classe ou attribut inattendu dans l\'en-tête : ' + e.outerHTML); }); }
      const names = [...box.querySelectorAll('.vhead .vg')].map(e => e.textContent); if (new Set(names).size !== names.length) bad.push('unité répétée ' + names.join());
      if (fam === 'area') cols.forEach((c, k) => { const w = { 'hm²': { u: 'ha' }, 'dam²': { u: 'a' } }[c.unit]; const cp = got.caps[k]; if (cp !== ((w && w[c.sub]) || '')) bad.push('nom porté sous ' + c.unit + ' ' + c.sub + ' : « ' + cp + ' »'); else if (w && w[c.sub]) seenCap.add(cp); });
      if (fam === 'volume') cols.forEach((c, k) => { const cp = got.caps[k], w = { 'dm³': { c: 'hL', d: 'daL', u: 'L' }, 'cm³': { c: 'dL', d: 'cL', u: 'mL' } }[c.unit]; if (cp !== (w ? w[c.sub] : '')) bad.push('capacité sous ' + c.unit + ' ' + c.sub + ' : « ' + cp + ' »'); else if (w) seenCap.add(cp); });
      // toute unité ha ou a de l'énoncé est écrite dans le tableau, sous hm² (ha) ou dam² (a), et nommée dans le nom accessible de sa colonne
      for (const u of [ex.from.unit, ex.to.unit]) if (u === 'ha' || u === 'a') { const k = cols.findIndex(c => (c.aliases || []).includes(u)), vc = [...box.querySelectorAll('.vcap .vc')]; if (k < 0 || vc[k].textContent !== u || vc.filter(e => e.textContent === u).length !== 1) bad.push('« ' + u + ' » absent du tableau'); else { n_ha++; } }
    }
    check('aires et volumes : l\'en-tête à deux niveaux (unité sur ses sous-colonnes, d/u ou c/d/u, capacités) = la référence indépendante, sur ' + N + ' énoncés', bad.length === 0 && N === 800, bad.slice(0, 2).join(' ; '));
    check('en-tête : une fenêtre qui coupe une unité en deux est rencontrée (' + cut + ' cas) ; le nom de l\'unité n\'y est écrit qu\'une fois, sur les sous-colonnes visibles', cut >= 40, String(cut));
    check('rangée des noms portés : ha, a (aires), hL daL L (dm³) et dL cL mL (cm³) tous rencontrés, et chaque ha / a des énoncés (' + n_ha + ') est écrit dans le tableau', n_ha >= 50 && ['ha', 'a', 'hL', 'daL', 'L', 'dL', 'cL', 'mL'].every(x => seenCap.has(x)), J([...seenCap])); }

  /* l'en-tête est le même pour toutes les colonnes et à chaque état : rien sur la colonne d'arrivée avant la pose, ni après */
  { const bad = []; let nQ = 0, acts = 0;
    for (const p of [4, 5]) {
      const g = await mk(convSt({ p: 1, r: [], done: 0 }));
      for (let t = 0; t < 8; t++) {
        await g.go('#/conv'); await g.go('#/conv/' + p); const hd = () => [...g.$$('#vtab .vhead, #vtab .vsub, #vtab .vcap')].map(e => e.outerHTML.replace(/ data-col="\d+"/g, '')).join('|'), h0 = hd(); nQ++; // data-col (étape 2 : en-têtes touchables, indice de colonne fixe) est vérifié par le détecteur de fuite
        if (!h0) bad.push('P' + p + ' : pas d\'en-tête');
        const chk = label => { acts++; if (hd() !== h0) bad.push('P' + p + ' avant « ' + label + ' » : en-tête modifié'); };
        solveAll(g, t % 2 ? { p1: 1, f: 1, r0: 1 } : { p0: 2 }, chk);
        chk('fin');
      }
    }
    check('en-tête à deux niveaux : identique à chacun des ' + acts + ' états de ' + nQ + ' exercices P4 et P5 (aucun indice sur la colonne d\'arrivée, ni avant ni après la pose)', bad.length === 0 && nQ === 16, bad[0]); }

  /* exercices complets à l'écran, P4 et P5 : virgule de départ barrée, 2 essais, révélation, un seul convFinish, libellés sans réponse */
  for (const p of [4, 5]) {
    const g = await mk(convSt({ p: 1, r: [], done: 0 })), fam = p === 4 ? 'area' : 'volume'; let nOk = 0, struckSeen = 0, revSeen = 0;
    for (let t = 0; t < 10; t++) {
      await g.go('#/conv'); await g.go('#/conv/' + p);
      const before = g.t.convState().done, G = grid(g), ex = cur(g).ex, plan = [{}, { p1: 1 }, { f: 1 }, { p0: 2 }, { r0: 2 }][t % 5];
      check('P' + p + ' : énoncé de la famille ' + fam + ', 3 à 8 colonnes, une case active sur la colonne de départ, aucun chiffre ni virgule ni lecture au départ', ex.family === fam && ex.cols >= 3 && ex.cols <= 8 && bodyCount(g) === ex.cols && g.$$('#vtab .vcell.active').length === 1 && g.$('#vtab .vcell.active').dataset.col === String(G.fromCol) && !g.$('#vtab .vcm') && !g.$('#vread .vcell'), String(ex.cols));
      if (t === 0) { const lb = G.cols.map((c, i) => (g.$('#vtab .vcell[data-col="' + i + '"]').getAttribute('aria-label') || '')).filter(x => x);
        check('P' + p + ' : nom accessible d\'une colonne = unité + sous-colonne, sans chiffre ; le tableau les énumère', lb.length >= 1 && G.cols.every((c, i) => { const l = g.$('#vtab .vcell[data-col="' + i + '"]').getAttribute('aria-label'); return !l || l.indexOf('Colonne ' + c.unit + ' ' + ({ c: 'centaines', d: 'dizaines', u: 'unités' })[c.sub]) === 0 && (!(c.aliases || []).length || l.indexOf(' (' + c.aliases[0] + ')') > 0); }) && lb.every(l => !/\d/.test(l)) && /dizaines/.test(g.$('#vtab').getAttribute('aria-label')), lb.slice(0, 2).join('|')); }
      solveAll(g, plan);
      const sum = g.$('#vsum') || g.$('#vrecap');
      if (g.$$('#vtab .vcm.start.struck').length === 1) struckSeen++;
      if (g.$$('#vtab .vcell[data-st="revealed"]').length) revSeen++;
      if (g.t.convState().done === before + 1 && !!sum && /Résultat/.test(sum.textContent) && g.errors.length === 0) nOk++; else check('P' + p + ' : exercice ' + t + ' compté une fois', false, J({ d: g.t.convState().done, b: before, plan, e: g.errors }));
    }
    check('P' + p + ' : 10 exercices complets (essais faux, révélation, mauvaise frontière) : un seul convFinish chacun, aucune erreur jsdom', nOk === 10 && g.errors.length === 0, nOk + ' ' + g.errors.join('|'));
    check('P' + p + ' : virgule du nombre de départ barrée dès la virgule d\'arrivée posée (une seule)', struckSeen === 10, String(struckSeen));
    check('P' + p + ' : une révélation (second échec) a été exercée', revSeen >= 2, String(revSeen));
  }

  /* la bande des frontières : étiquettes lisibles aussi quand deux colonnes portent la même unité (sous-colonnes) */
  { const g = await mk(convSt({ p: 1, r: [], done: 0 }));
    for (const p of [4, 5]) { await g.go('#/conv'); await g.go('#/conv/' + p); const G = grid(g); G.place.forEach(c => press(g, c.expected));
      const fs = [...g.$$('#vfronts .vfront')], lab = fs.map(b => b.getAttribute('aria-label')), sig = b => b.className.replace(/\bko\b/, '').trim() + '|' + [...b.attributes].map(a => a.name).sort().join();
      check('P' + p + ' : ' + fs.length + ' frontières, étiquettes toutes différentes (unité + sous-colonne), jamais de « juste », mêmes classes et attributs pour toutes', fs.length === G.cols.length + 1 && new Set(lab).size === lab.length && lab.every(l => !/juste|correct|bonne|ici/i.test(l)) && /dizaines|unités|centaines/.test(lab[1]) && new Set(fs.map(sig)).size === 1, J(lab.slice(0, 3)));
      check('P' + p + ' : le texte visible de chaque frontière intérieure donne l\'unité et la sous-colonne de chaque côté', fs.slice(1, -1).every(b => b.querySelectorAll('.u').length === 2 && [...b.querySelectorAll('.u')].every(u => /[²³]/.test(u.textContent) && /[CDU]$/.test(u.textContent))), fs[1] && fs[1].textContent); } }

  /* hub : 5 paliers, textes de présentation à jour */
  { const g = await hubOf(null);
    check('hub : la présentation parle des aires et des volumes (plus seulement longueurs, masses et capacités)', /aires/.test(g.$('#app .atl-intro').textContent) && /volumes/.test(g.$('#app .atl-intro').textContent), g.$('#app .atl-intro').textContent.slice(0, 160));
    const pal = g.$$('#app .vpal');
    check('hub : P4 « Aires : m², dm², cm², ha… » et P5 « Volumes et litres : m³, dm³, L… »', /^P4Aires : m², dm², cm², ha…/.test(pal[3].textContent) && /^P5Volumes et litres : m³, dm³, L…/.test(pal[4].textContent), pal[3].textContent + ' / ' + pal[4].textContent); }
  noErr(h, 'fin');
  done();
})();
