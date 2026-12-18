/* Atelier de géométrie : l'écran (geoscreen.js) — hub, routes, accès, questions (viseur, pavé, choix, objets), deux essais,
   comptabilité (une question = un geoFinish), essais libres, aucune fuite de la réponse, nettoyage à la sortie.
   jsdom : structure du DOM, états, libellés, écouteurs, données ; la mise en page réelle (390 px) est vérifiée sur le texte de styles.css. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const J = x => JSON.stringify(x);
  const geoOf = fam => h => h.t.geoState(fam);
  /* un écran neuf ; on suit les écouteurs « keydown » posés sur document ET window ; getBoundingClientRect du SVG : taille de son viewBox (échelle 1) */
  const mk = async (store, opts) => {
    const h = make(Object.assign({ store: store || base() }, opts || {})); await h.wait(60);
    h.kd = new Set();
    for (const tgt of [h.w.document, h.w]) {
      const add = tgt.addEventListener.bind(tgt), rem = tgt.removeEventListener.bind(tgt);
      tgt.addEventListener = (t, f, o) => { if (t === 'keydown') h.kd.add(f); return add(t, f, o); };
      tgt.removeEventListener = (t, f, o) => { if (t === 'keydown') h.kd.delete(f); return rem(t, f, o); };
    }
    const E = h.w.Element.prototype, orig = E.getBoundingClientRect;
    E.getBoundingClientRect = function () {
      if (this.classList && this.classList.contains('gfig')) { const v = this.getAttribute('viewBox').split(' ').map(Number); return { left: 0, top: 0, width: v[2], height: v[3], right: v[2], bottom: v[3] }; }
      return orig.call(this);
    };
    return h;
  };
  const cur = h => h.t.geoCurrent();
  const FIGW = 358;
  const click = (h, sel) => { const b = h.$(sel); if (b) b.click(); return !!b; };
  const key = (h, k, o) => h.w.document.dispatchEvent(new h.w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
  const touchPx = (h, px, py) => { const s = h.$('#gfigwrap svg.gfig'); s.dispatchEvent(new h.w.MouseEvent('click', { bubbles: true, clientX: px, clientY: py })); };
  const tapGrid = (h, x, y) => { const lay = h.t.figLayout(cur(h).q.fig, FIGW); touchPx(h, lay.X(x), lay.Y(y)); };
  /* un point du trait de l'objet `id`, désigné sans ambiguïté par figHit */
  const tapObj = (h, id) => {
    const q = cur(h).q, lay = h.t.figLayout(q.fig, FIGW), o = q.fig.objs.find(x => x.id === id), A = q.fig.points.find(p => p.id === o.a), B = q.fig.points.find(p => p.id === o.b);
    for (const t of [.5, .35, .65, .25, .75, .2, .8]) {
      const x = A.x + t * (B.x - A.x), y = A.y + t * (B.y - A.y), r = h.t.figHit(q.fig, x, y, lay.u);
      if (r.obj === id) { touchPx(h, lay.X(x), lay.Y(y)); return true; }
    }
    return false;
  };
  const typeStr = (h, s) => { for (const ch of s) { if (ch === '-') click(h, '.gkey[data-k="minus"]'); else click(h, '.gkey[data-k="' + ch + '"]'); } };
  const setPair = (h, x, y) => { click(h, '.gfld[data-f="x"]'); typeStr(h, String(x)); click(h, '.gfld[data-f="y"]'); typeStr(h, String(y)); };
  const other0 = (a, g) => a.y < g.ymax ? a.y + 1 : a.y - 1;
  const shifts = (v, lo, hi) => [v + 1, v - 1, v + 2, v - 2].filter(w => w >= lo && w <= hi); // valeurs fausses possibles dans le repère
  /* réponse (bonne ou fausse) donnée par l'interface, selon le mode */
  const clearFld = (h, f) => { click(h, '.gfld[data-f="' + f + '"]'); for (let i = 0; i < 4; i++) click(h, '.gkey[data-k="back"]'); };
  const answer = (h, good, k = 0) => { // k : rang de la mauvaise réponse (deux mauvaises réponses de suite doivent différer)
    const c = cur(h), q = c.q, a = q.answer;
    if (q.mode === 'tap-point') { const g = q.fig.grid; tapGrid(h, good ? a.x : shifts(a.x, g.xmin, g.xmax)[k], a.y); click(h, '#gok'); }
    else if (q.mode === 'pair') { const g = q.fig.grid; clearFld(h, 'x'); clearFld(h, 'y'); setPair(h, good ? a.x : shifts(a.x, g.xmin, g.xmax)[k], a.y); click(h, '#gok'); }
    else if (q.mode === 'choose') { const id = good ? a : q.choices.map(x => x.id).filter(i => i !== a)[k]; click(h, '.gchoice[data-id="' + id.replace(/"/g, '\\"') + '"]'); }
    else if (q.mode === 'tap-object') { const id = good ? a : q.fig.objs.map(o => o.id).filter(i => i !== a)[k]; tapObj(h, id); click(h, '#gok'); }
  };
  /* une question jusqu'au bout : 'first' (juste du premier coup), 'second' (faux puis juste), 'fail' (faux deux fois) */
  const playQ = (h, how) => {
    if (how === 'first') answer(h, true);
    else if (how === 'second') { answer(h, false); answer(h, true); }
    else { answer(h, false, 0); answer(h, false, 1); }
  };
  const noErr = (h, name) => check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));
  const msgTxt = h => (h.$('#gmsg') || { textContent: '' }).textContent;

  /* ---------- API, fichiers déclarés ---------- */
  let h = await mk(); let T = h.t;
  check('API exposée', ['viewGeo', 'viewGeoRun', 'geoCurrent', 'geoTileSub'].every(k => typeof T[k] === 'function'));
  { const ix = rd('index.html'), sw = rd('sw.js');
    check('index.html : geoscreen.js après geofig.js, avant app.js', ix.indexOf('src="geoscreen.js"') > ix.indexOf('src="geofig.js"') && ix.indexOf('src="app.js"') > ix.indexOf('src="geoscreen.js"'));
    check('sw.js : ASSETS contient geoscreen.js après geofig.js', sw.indexOf("'geoscreen.js'") > sw.indexOf("'geofig.js'") && sw.indexOf("'geoscreen.js'") < sw.indexOf("'app.js'"));
    check('version 3.46', /APP_VERSION = '3\.46\.2'/.test(rd('core.js')) && /VERSION = '3\.46\.2'/.test(sw)); }

  /* ---------- hub et routes ---------- */
  await h.go('#/geo');
  let cards = h.$$('#app .geo-card');
  check('hub : cinq cartes (pts, dds, par, bis, pla), dans l\'ordre', J(cards.map(c => c.dataset.fam)) === '["pts","dds","par","bis","pla"]', J(cards.map(c => c.dataset.fam)));
  check('hub : noms français et titre', /Placer un point/.test(cards[0].textContent) && /Droite, demi-droite, segment/.test(cards[1].textContent) && /Atelier de géométrie/.test(h.$('#app h1').textContent));
  check('hub : palier 1 sur 4, série 0 / 6', cards.every(c => /Palier 1 sur 4/.test(c.textContent) && /0 \/ 6/.test(c.textContent)), cards[0].textContent);
  check('hub : lien Commencer vers chaque atelier', cards.every(c => { const a = c.querySelector('a[href="#/geo/' + c.dataset.fam + '"]'); return a && /Commencer/.test(a.textContent); }));
  check('hub : tous les paliers 1..4 sont des liens, rien de verrouillé', cards.every(c => [1, 2, 3, 4].every(i => !!c.querySelector('a[href="#/geo/' + c.dataset.fam + '/' + i + '"]')) && !c.querySelector('.lock') && !/verrouill/i.test(c.textContent)));
  check('hub : par et bis affichés avec leurs liens (Commencer et paliers 1..4)', ['par', 'bis'].every(f => !!h.$('#app a[href="#/geo/' + f + '"]') && [1, 2, 3, 4].every(i => !!h.$('#app a[href="#/geo/' + f + '/' + i + '"]'))));
  check('hub : pas de mode concentré (menu visible)', !h.w.document.body.classList.contains('focus'));
  check('hub : zone Réviser active dans la barre', h.$('nav a.active') && h.$('nav a.active').dataset.nav === 'revise');
  T.db.activity.geo = { pts: { p: 2, r: [1, 0], done: 7 }, dds: { p: 4, m: true, r: [], done: 40 }, par: { p: 3, r: [], done: 5 } };
  T.viewGeo(); cards = h.$$('#app .geo-card');
  check('hub : palier courant et barre r.length / 6', /Palier 2 sur 4/.test(cards[0].textContent) && /2 \/ 6/.test(cards[0].textContent) && cards[0].querySelector('[role=progressbar]').getAttribute('aria-valuenow') === '2' && cards[0].querySelector('[role=progressbar]').getAttribute('aria-valuemax') === '6' && /33(\.\d+)?%/.test(cards[0].querySelector('.qbar > i').style.width), cards[0].textContent);
  { const a = n => cards[0].querySelector('a[href="#/geo/pts/' + n + '"]'), lab = n => a(n).getAttribute('aria-label');
    check('hub : « Maîtrisé ✔ » pour chaque palier validé (1 pour p 2)', (cards[0].textContent.match(/Maîtrisé ✔/g) || []).length === 1, cards[0].textContent);
    check('hub : paliers 3 et 4 = « essai libre » (liens, aria-label explicite) ; 1 = rejeu', [3, 4].every(n => a(n).classList.contains('free') && new RegExp('^P' + n + ', essayer le palier ' + n + ' \\(pas encore débloqué : essai libre, réussis 5 questions sur 6 du premier coup pour le débloquer\\)').test(lab(n))) && !a(2).classList.contains('free') && /^P1 Maîtrisé ✔, rejouer le palier 1/.test(lab(1)), lab(3));
    check('hub : le nom accessible d\'un palier commence par son texte visible (WCAG 2.5.3)', [1, 2, 3, 4].every(n => lab(n).indexOf(a(n).textContent.replace(/\s+/g, ' ').trim()) === 0), lab(1) + ' / ' + a(1).textContent); }
  check('hub : atelier maîtrisé', /Maîtrisé/.test(cards[1].querySelector('.chip').textContent) && (cards[1].textContent.match(/Maîtrisé ✔/g) || []).length >= 4, cards[1].textContent);
  check('hub : la progression de par est affichée (palier 3 sur 4) et n\'est pas modifiée', /Palier 3 sur 4/.test(cards[2].textContent) && T.geoState('par').p === 3 && T.geoState('par').done === 5);
  for (const hash of ['#/geo/par', '#/geo/bis', '#/geo/par/2', '#/geo/bis/1']) {
    await h.go(hash); await h.wait(40);
    check('route ' + hash + ' : écran de question jouable (plus de redirection vers le hub)', h.w.location.hash === hash && h.$$('#app .geo-card').length === 0 && !!cur(h) && cur(h).fam === hash.split('/')[2], h.w.location.hash);
  }
  await h.go('#/geo/pts/9'); await h.wait(40);
  check('route palier hors 1..4 → hub', h.w.location.hash === '#/geo' && h.$$('#app .geo-card').length === 5, h.w.location.hash);
  await h.go('#/geo/pts/0'); await h.wait(40);
  check('route palier 0 → hub', h.w.location.hash === '#/geo');
  noErr(h, 'hub');

  /* ---------- accès : tuile d'accueil, Réviser, mode concentré ---------- */
  const tile = hh => hh.$('#app a.atelier-tile[href="#/geo"]');
  h = await mk(); await h.go('#/');
  check('accueil : tuile « 📐 Atelier de géométrie » vers #/geo', !!tile(h) && /📐/.test(tile(h).textContent) && /Atelier de géométrie/.test(tile(h).textContent), h.$('#app').textContent.slice(0, 200));
  check('accueil : sous-titre « Commence ici » sans activité', /Commence ici/.test(tile(h).textContent) && h.$('#app a[href="#/calcul"]'));
  check('accueil : la tuile du calcul reste en place', !!h.$('#app a.atelier-tile[href="#/calcul"]'));
  h = await mk(base({ activity: { days: [], geo: { par: { p: 3, r: [], done: 4 }, bis: { p: 2, r: [1], done: 2 }, pts: { p: 2, r: [], done: 6 }, dds: { p: 3, r: [], done: 9 }, pla: { p: 3, r: [], done: 5 } } } })); await h.go('#/');
  check('accueil : sous-titre = palier du moins avancé des 5 ateliers (par P3, bis P2, pts P2, dds P3, pla P3 → « Prochain : Points P2 », premier des ex æquo)', /Prochain : Points P2/.test(tile(h).textContent) && h.t.geoTileSub() === 'Prochain : Points P2', h.t.geoTileSub());
  h = await mk(base({ activity: { days: [], geo: { par: { p: 3, r: [1], done: 4 }, bis: { p: 4, m: true, r: [], done: 40 } } } })); await h.go('#/');
  check('accueil : seuls par/bis commencés → ils comptent désormais (« Prochain : Points P1 », pas « Commence ici »)', /Prochain : Points P1/.test(tile(h).textContent) && !/Commence ici/.test(tile(h).textContent), h.t.geoTileSub());
  h = await mk(base({ activity: { days: [], geo: [] } })); await h.go('#/');
  check('accueil : geo mal formé → « Commence ici », sans erreur', /Commence ici/.test(tile(h).textContent) && h.errors.length === 0, h.errors.join('|'));
  h = await mk(); await h.go('#/revise');
  { const a = h.$$('#app a[href="#/geo"]');
    check('Réviser : bouton vers #/geo (📐 Atelier de géométrie), de la taille d\'un btn', a.length === 1 && /Atelier de géométrie/.test(a[0].textContent) && /📐/.test(a[0].textContent) && a[0].classList.contains('btn')); }
  await h.go('#/geo/pts');
  check('mode concentré actif sur #/geo/pts', h.w.document.body.classList.contains('focus'));
  await h.go('#/geo/dds/3');
  check('mode concentré actif sur #/geo/dds/3', h.w.document.body.classList.contains('focus'));
  await h.go('#/geo');
  check('mode concentré retiré au retour au hub', !h.w.document.body.classList.contains('focus'));
  noErr(h, 'accès');

  /* ---------- structure d'une question ---------- */
  h = await mk(); T = h.t; await h.go('#/geo/pts');
  let c = cur(h);
  check('question : pts palier 1, tap-point, figure SVG', c && c.fam === 'pts' && c.p === 1 && c.q.mode === 'tap-point' && !!h.$('#gfigwrap svg.gfig'));
  check('question : consigne affichée, chip « Question 1 / 6 »', h.$('#gprompt').textContent === c.q.prompt && /Question 1 \/ 6/.test(h.$('#app .atl-series').textContent), h.$('#app .atl-series').textContent);
  check('aucun champ éditable (le clavier du téléphone ne s\'ouvre jamais)', h.$$('#app input, #app textarea, #app select, #app [contenteditable]').length === 0);
  check('zone de message role=status (aria-live polite)', h.$('#gmsg').getAttribute('role') === 'status' && h.$('#gmsg').getAttribute('aria-live') === 'polite');
  check('bouton Quitter confirmé, vers le hub', h.$('#app .quit').dataset.quit === '#/geo' && /ne sera pas compt/.test(h.$('#app .quit').dataset.msg));
  check('écouteur clavier posé', h.kd.size >= 1);

  /* ---------- viseur (tap-point) ---------- */
  { const g = c.q.fig.grid, a = c.q.answer;
    check('viseur : aucun au départ, Valider désactivé, rien dans le SVG', c.cursor === null && h.$('#gok').disabled && !h.$('#gfigwrap .gfig-cur'));
    check('viseur : flèches (4 boutons ≥ 44 px par le CSS), lisibles', ['left', 'right', 'up', 'down'].every(d => /Flèche|Déplacer|vers/i.test(h.$('.garrow[data-d="' + d + '"]').getAttribute('aria-label'))));
    tapGrid(h, 2, 3);
    check('viseur : un toucher le place sur l\'intersection la plus proche', J(cur(h).cursor) === J({ x: 2, y: 3 }) && !!h.$('#gfigwrap .gfig-cur'), J(cur(h).cursor));
    check('viseur : coordonnées affichées (texte et SVG)', /2 ; 3/.test(h.$('#gcur').textContent) && /2 ; 3/.test(h.$('#gfigwrap .gfig-pillt').textContent), h.$('#gcur').textContent);
    check('viseur : rien n\'est validé par le toucher seul (aucun essai, aucun résultat)', cur(h).tries === 0 && T.geoState('pts').done === 0 && !h.$('#gok').disabled);
    const lay = T.figLayout(c.q.fig, FIGW);
    touchPx(h, lay.X(2.4), lay.Y(3.4)); // pas pile sur l'intersection : la plus proche
    check('viseur : toucher décalé → intersection la plus proche', J(cur(h).cursor) === J({ x: 2, y: 3 }));
    click(h, '.garrow[data-d="right"]'); click(h, '.garrow[data-d="up"]');
    check('viseur : flèches ± un cran', J(cur(h).cursor) === J({ x: 3, y: 4 }), J(cur(h).cursor));
    click(h, '.garrow[data-d="left"]'); click(h, '.garrow[data-d="down"]'); click(h, '.garrow[data-d="down"]');
    check('viseur : flèches gauche / bas', J(cur(h).cursor) === J({ x: 2, y: 2 }), J(cur(h).cursor));
    key(h, 'ArrowRight'); key(h, 'ArrowUp');
    check('viseur : clavier physique (flèches)', J(cur(h).cursor) === J({ x: 3, y: 3 }), J(cur(h).cursor));
    for (let i = 0; i < 20; i++) { click(h, '.garrow[data-d="right"]'); click(h, '.garrow[data-d="up"]'); }
    check('viseur : impossible de sortir du repère (haut / droite)', J(cur(h).cursor) === J({ x: g.xmax, y: g.ymax }) && /bord/i.test(msgTxt(h)), J(cur(h).cursor) + msgTxt(h));
    for (let i = 0; i < 20; i++) { key(h, 'ArrowLeft'); key(h, 'ArrowDown'); }
    check('viseur : impossible de sortir du repère (bas / gauche)', J(cur(h).cursor) === J({ x: g.xmin, y: g.ymin }), J(cur(h).cursor));
    touchPx(h, 2, 2); // dans la marge, hors repère : rien de touché
    check('toucher hors repère : retour visible, viseur et essai inchangés', J(cur(h).cursor) === J({ x: g.xmin, y: g.ymin }) && cur(h).tries === 0 && /repère/i.test(msgTxt(h)), msgTxt(h));
    /* 1re erreur */
    answer(h, false, 0);
    c = cur(h);
    check('1re erreur : message nommé (jamais le code), on peut réessayer', c.tries === 1 && !c.finished && msgTxt(h).length > 10 && !/wrong-point|swap-xy|off-by-one|sign-/.test(msgTxt(h)) && /Essaie encore/.test(msgTxt(h)) && !h.$('#gnext'), msgTxt(h));
    check('1re erreur : ni solution ni explication dans le DOM, rien d\'enregistré', !h.$('#gfigwrap .gfig-sol') && h.$('#app').innerHTML.indexOf(c.q.explain) < 0 && T.geoState('pts').done === 0);
    check('1re erreur : le message ne nomme pas la bonne valeur', msgTxt(h).indexOf('(' + a.x + ' ; ' + a.y + ')') < 0);
    answer(h, false, 1);
    c = cur(h);
    check('2e erreur : solution dessinée sur la figure, explication affichée, question terminée', c.finished && !!h.$('#gfigwrap .gfig-sol') && h.$('#app').textContent.indexOf(c.q.explain) >= 0 && !!h.$('#gnext'));
    check('2e erreur : comptée fausse, une seule fois (done 1, r [0])', T.geoState('pts').done === 1 && J(T.geoState('pts').r) === '[0]', J(T.geoState('pts')));
    click(h, '#gok'); click(h, '.garrow[data-d="left"]'); key(h, 'Enter'); key(h, 'ArrowLeft');
    check('question terminée : plus aucune action ne compte (done reste 1)', T.geoState('pts').done === 1 && J(T.geoState('pts').r) === '[0]');
    check('question terminée : écouteur clavier retiré', h.kd.size === 0, h.kd.size);
    check('question terminée : bouton Quitter masqué, focus sur le résumé', h.$('#app .quit').hidden && h.w.document.activeElement === h.$('#gsum'));
    click(h, '#gnext'); c = cur(h);
    check('« Question suivante » : nouvelle question, chip 2 / 6, clavier réarmé', !c.finished && c.tries === 0 && /Question 2 \/ 6/.test(h.$('#app .atl-series').textContent) && h.kd.size >= 1 && !h.$('#gfigwrap .gfig-sol'), h.$('#app .atl-series').textContent);
    answer(h, false, 0); answer(h, true); c = cur(h);
    check('bonne réponse au 2e essai : comptée fausse mais on avance (done 2, r [0,0])', c.finished && T.geoState('pts').done === 2 && J(T.geoState('pts').r) === '[0,0]' && !!h.$('#gnext'), J(T.geoState('pts')));
    check('bonne au 2e essai : pas de solution dessinée (juste, on avance)', !h.$('#gfigwrap .gfig-sol'));
    click(h, '#gnext'); playQ(h, 'first');
    check('bonne réponse du 1er coup : r [0,0,1], XP', J(T.geoState('pts').r) === '[0,0,1]' && T.db.activity.xp >= T.XP_GAIN.quizOk && !!h.$('#gsum') && h.$('#gsum').dataset.result === 'ok', J(T.geoState('pts')));
  }
  noErr(h, 'tap-point');

  /* ---------- série complète de 6, pts palier 1 : récapitulatif « palier validé » ---------- */
  h = await mk(); T = h.t; await h.go('#/geo/pts');
  for (let i = 0; i < 5; i++) { playQ(h, 'first'); check('série pts P1 : question ' + (i + 1) + ' → « Question suivante », pas de récap', !!h.$('#gnext') && !h.$('#grecap') && T.geoState('pts').done === i + 1 && T.geoState('pts').r.length === i + 1); click(h, '#gnext'); }
  playQ(h, 'fail');
  check('série pts P1 : 6e question → récapitulatif, palier 2 débloqué (5 sur 6)', !!h.$('#grecap') && /Palier 2 débloqué/.test(h.$('#grecap').textContent) && T.geoState('pts').p === 2 && T.geoState('pts').r.length === 0 && T.geoState('pts').done === 6, h.$('#grecap') && h.$('#grecap').textContent);
  check('récap : « Continuer au palier 2 » (palier débloqué) et « Retour à l\'Atelier »', !!h.$('#gagain') && /Continuer au palier 2/.test(h.$('#gagain').textContent) && !!h.$('#grecap a[href="#/geo"]') && /Retour à l’Atelier/.test(h.$('#grecap a[href="#/geo"]').textContent) && !h.$('#gnext'));
  check('récap : 5 sur 6 annoncé, XP', /5 sur 6/.test(h.$('#grecap').textContent));
  click(h, '#gagain');
  check('« Continuer » : nouvelle série au palier débloqué (2)', cur(h) && cur(h).p === 2 && !cur(h).finished && /palier 2/.test(h.$('#app .atl-title').textContent) && /Question 1 \/ 6/.test(h.$('#app .atl-series').textContent), h.$('#app .atl-title').textContent);
  noErr(h, 'série pts P1');

  /* ---------- pavé et clavier : pts palier 2 (pair) et 3/4 (négatifs) ---------- */
  const playMode = async (hh, fam, p, mode, how) => { // joue jusqu'à tomber sur une question du mode demandé (au plus 40 essais de tirage)
    for (let i = 0; i < 40; i++) { await hh.go('#/geo'); await hh.go('#/geo/' + fam + '/' + p); if (cur(hh).q.mode === mode) return true; }
    return false;
  };
  h = await mk(base({ activity: { days: [], geo: { pts: { p: 2, r: [], done: 0 } } } })); T = h.t;
  check('tirage : une question « pair » au palier 2', await playMode(h, 'pts', 2, 'pair'));
  { const q = cur(h).q, a = q.answer;
    check('pair : deux champs (abscisse, ordonnée) et pavé 0-9, −, ⌫', !!h.$('.gfld[data-f="x"]') && !!h.$('.gfld[data-f="y"]') && '0123456789'.split('').every(d => !!h.$('.gkey[data-k="' + d + '"]')) && !!h.$('.gkey[data-k="minus"]') && !!h.$('.gkey[data-k="back"]') && h.$('.gkey[data-k="minus"]').textContent === '−');
    check('pair : figure sans viseur, Valider désactivé tant que les champs sont vides', !h.$('#gfigwrap .gfig-cur') && h.$('#gok').disabled);
    setPair(h, 99, 3);
    check('pair : saisie hors repère (99) → message « en dehors du repère », aucun essai', !h.$('#gok').disabled && (click(h, '#gok'), cur(h).tries === 0 && /en dehors du repère/.test(msgTxt(h)) && !cur(h).finished && T.geoState('pts').done === 0), msgTxt(h));
    clearFld(h, 'y'); clearFld(h, 'x');
    check('pair : ⌫ efface le champ actif, jusqu\'au vide', h.$('.gfld[data-f="x"] .v').textContent === '' && h.$('.gfld[data-f="y"] .v').textContent === '' && h.$('#gok').disabled);
    click(h, '.gfld[data-f="x"]'); key(h, '7'); key(h, ';'); key(h, '2'); key(h, '3'); key(h, '4');
    check('pair : clavier physique (chiffres ; « ; » passe à l\'ordonnée ; 2 chiffres au plus)', h.$('.gfld[data-f="x"] .v').textContent === '7' && h.$('.gfld[data-f="y"] .v').textContent === '23', h.$('.gfld[data-f="x"] .v').textContent + '|' + h.$('.gfld[data-f="y"] .v').textContent);
    key(h, 'Backspace'); key(h, 'Backspace'); key(h, 'Backspace');
    check('pair : Backspace efface', h.$('.gfld[data-f="y"] .v').textContent === '');
    clearFld(h, 'x'); clearFld(h, 'y');
    const bad = { x: shifts(a.x, 0, 10)[0], y: a.y };
    setPair(h, bad.x, bad.y); click(h, '#gok');
    check('pair : mauvaise réponse → message nommé, 1 essai, on réessaie', cur(h).tries === 1 && !cur(h).finished && msgTxt(h).length > 10 && !/wrong-point|swap-xy|off-by-one|sign-/.test(msgTxt(h)), msgTxt(h));
    check('pair : la bonne réponse n\'est pas dans le message', msgTxt(h).indexOf(a.x + ' ; ' + a.y) < 0);
    check('pair : après une erreur les champs restent modifiables', !h.$('.gfld[data-f="x"]').disabled);
    click(h, '#gok');
    check('pair : même réponse revalidée → refusée sans consommer d\'essai', cur(h).tries === 1 && /déjà essayé/.test(msgTxt(h)), msgTxt(h));
    clearFld(h, 'x'); typeStr(h, String(a.x)); click(h, '#gok');
    check('pair : bonne réponse au 2e essai → terminée, fausse pour la série', cur(h).finished && J(T.geoState('pts').r) === '[0]', J(T.geoState('pts')));
  }
  h = await mk(base({ activity: { days: [], geo: { pts: { p: 3, r: [], done: 0 } } } })); T = h.t;
  check('tirage : une question « pair » au palier 3', await playMode(h, 'pts', 3, 'pair'));
  { const a = cur(h).q.answer;
    setPair(h, a.x, a.y); click(h, '#gok');
    check('pair P3 : négatifs saisis avec la touche « − » (et clavier « - »), juste du 1er coup', cur(h).finished && J(T.geoState('pts').r) === '[1]', J(a) + J(T.geoState('pts')));
    await h.go('#/geo'); await h.go('#/geo/pts/3'); const q = cur(h).q;
    if (q.mode === 'pair') { const aa = q.answer; click(h, '.gfld[data-f="x"]'); if (aa.x < 0) key(h, '-'); typeStr(h, String(Math.abs(aa.x))); key(h, ';'); click(h, '.gfld[data-f="y"]'); if (aa.y < 0) key(h, '-'); typeStr(h, String(Math.abs(aa.y)));
      check('pair P3 : clavier physique « - » = signe moins', h.$('.gfld[data-f="x"] .v').textContent === (aa.x < 0 ? '−' : '') + Math.abs(aa.x), h.$('.gfld[data-f="x"] .v').textContent); } }
  noErr(h, 'pair');

  /* ---------- choose : dds P1..P3 ---------- */
  h = await mk(); T = h.t; await h.go('#/geo/dds/1');
  { const q = cur(h).q;
    check('choose : une question de choix, boutons dans l\'ordre du moteur (REVIZIO_NOSHUFFLE)', q.mode === 'choose' && J(h.$$('.gchoice').map(b => b.dataset.id)) === J(q.choices.map(x => x.id)), J(h.$$('.gchoice').map(b => b.dataset.id)));
    check('choose : un bouton par choix, texte = étiquette', h.$$('.gchoice').every((b, i) => b.textContent.indexOf(q.choices[i].label) >= 0));
    const html = h.$('#app').innerHTML;
    check('choose : aucune bonne réponse signalée (data-*, classes, aria), pas d\'explication', !/data-(ok|answer|correct|good)|aria-label="[^"]*(bonne réponse|correct)/i.test(html) && html.indexOf(q.explain) < 0 && !h.$('#gfigwrap .gfig-sol'));
    check('choose : aria-label du SVG sans type ni notation d\'objet', !/droite|segment|\[|\(/.test(h.$('#gfigwrap svg').getAttribute('aria-label').replace(/\(abscisses\)/g, '')), h.$('#gfigwrap svg').getAttribute('aria-label'));
    answer(h, false, 0);
    check('choose : 1re erreur → message nommé, bouton choisi marqué et désactivé, on réessaie', cur(h).tries === 1 && !cur(h).finished && msgTxt(h).length > 10 && h.$$('.gchoice[aria-disabled="true"]').length === 1 && /essayé|faux/i.test(h.$$('.gchoice[aria-disabled="true"]')[0].getAttribute('aria-label')) && h.$$('.gchoice.ko .mk')[0].textContent === '✗', msgTxt(h));
    check('choose : 1re erreur : pas de solution', !h.$('#gfigwrap .gfig-sol') && h.$('#app').innerHTML.indexOf(q.explain) < 0);
    answer(h, false, 1);
    check('choose : 2e erreur → solution sur la figure + explication + Question suivante', cur(h).finished && !!h.$('#gfigwrap .gfig-sol') && h.$('#app').textContent.indexOf(q.explain) >= 0 && !!h.$('#gnext') && T.geoState('dds').done === 1 && J(T.geoState('dds').r) === '[0]', J(T.geoState('dds')));
    check('choose : après la fin, les boutons ne répondent plus', (h.$$('.gchoice').forEach(b => b.click()), T.geoState('dds').done === 1)); }
  { const hc = await mk(); await hc.go('#/geo/dds/2'); const chs = hc.$$('.gchoice');
    check('choose : P2 – 3 boutons de notation, étiquettes distinctes', chs.length === 3 && new Set(chs.map(b => b.textContent)).size === 3);
    check('choose : aria-label lit la notation (demi-droite d\'origine…)', chs.every(b => /droite|segment|demi/.test(b.getAttribute('aria-label'))), chs.map(b => b.getAttribute('aria-label')).join('|')); }
  /* ordre mélangé quand REVIZIO_NOSHUFFLE est levé */
  { const hs = await mk(); hs.w.REVIZIO_NOSHUFFLE = false; let differ = false;
    for (let i = 0; i < 30 && !differ; i++) { await hs.go('#/geo/dds/1'); const q = cur(hs).q; differ = J(hs.$$('.gchoice').map(b => b.dataset.id)) !== J(q.choices.map(x => x.id)); await hs.go('#/geo'); }
    check('choose : ordre mélangé à l\'affichage sans REVIZIO_NOSHUFFLE', differ); }

  /* ---------- tap-object : dds P4 ---------- */
  h = await mk(base({ activity: { days: [], geo: { dds: { p: 4, r: [], done: 0 } } } })); T = h.t; await h.go('#/geo/dds/4');
  { const q = cur(h).q;
    check('tap-object : mode, Valider désactivé, aucun objet sélectionné', q.mode === 'tap-object' && h.$('#gok').disabled && cur(h).sel.length === 0);
    const wrongId = q.fig.objs.map(o => o.id).find(i => i !== q.answer);
    touchPx(h, -5, -5);
    check('tap-object : toucher dans le vide → retour visible, aucun essai', cur(h).tries === 0 && cur(h).sel.length === 0 && /rien|trait/i.test(msgTxt(h)), msgTxt(h));
    check('tap-object : toucher le trait d\'un objet', tapObj(h, wrongId) && J(cur(h).sel) === J([wrongId]));
    check('tap-object : sélection visible (halo) et Valider requis (aucun essai consommé)', !!h.$('#gfigwrap .gfig-o.sel') && h.$('#gfigwrap .gfig-o.sel').dataset.oid === wrongId && cur(h).tries === 0 && !h.$('#gok').disabled);
    tapObj(h, q.answer);
    check('tap-object : toucher un autre objet déplace la sélection', J(cur(h).sel) === J([q.answer]) && h.$$('#gfigwrap .gfig-o.sel').length === 1);
    check('tap-object : navigation au clavier (suivant / précédent) parmi les traits', (() => { const n0 = J(cur(h).sel); click(h, '.gobjnav[data-d="1"]'); const n1 = J(cur(h).sel); click(h, '.gobjnav[data-d="-1"]'); return n1 !== n0 && J(cur(h).sel) === n0; })());
    tapObj(h, wrongId); click(h, '#gok');
    check('tap-object : mauvais objet validé → message nommé, objet fautif toujours signalé, on réessaie', cur(h).tries === 1 && !cur(h).finished && msgTxt(h).length > 10 && !!h.$('#gfigwrap .gfig-o.sel') && !/wrong-object|line-for-ray|wrong-origin/.test(msgTxt(h)), msgTxt(h));
    check('tap-object : le message ne cite ni lettre ni notation de la bonne réponse', msgTxt(h).indexOf(q.explain) < 0);
    tapObj(h, q.answer); click(h, '#gok');
    check('tap-object : bonne réponse au 2e essai → terminée, fausse', cur(h).finished && J(T.geoState('dds').r) === '[0]' && T.geoState('dds').done === 1, J(T.geoState('dds'))); }
  noErr(h, 'tap-object');

  /* ---------- viseur : coordonnées affichées au palier 1 seulement ---------- */
  for (const pal of [1, 2, 3, 4]) {
    h = await mk(base({ activity: { days: [], geo: { pts: { p: pal, r: [], done: 0 } } } })); T = h.t;
    check('tirage tap-point au palier ' + pal, await playMode(h, 'pts', pal, 'tap-point'));
    const g = cur(h).q.fig.grid, sg = n => (n < 0 ? '(?:−|-)' : '') + Math.abs(n), numRe = (x, y) => new RegExp('\\(\\s*' + sg(x) + '\\s*;\\s*' + sg(y) + '\\s*\\)');
    const coordsAnywhere = (x, y) => { const root = h.$('#app'), attrs = [...root.querySelectorAll('*')].flatMap(el => [...el.attributes].filter(a => /^(aria-|title$)/.test(a.name)).map(a => a.value)); return numRe(x, y).test(root.innerHTML.replace(cur(h).q.prompt, '')) || attrs.some(v => numRe(x, y).test(v)); };
    const seq = [['touch', 2, 3], ['right'], ['up'], ['left'], ['down'], ['key', 'ArrowRight'], ['touch', g.xmax, g.ymin], ['touch', g.xmin, g.ymax]];
    let shown = 0, hidden = 0, bad = [];
    for (const st of seq) {
      if (st[0] === 'touch') tapGrid(h, Math.min(st[1], g.xmax), Math.min(st[2], g.ymax)); else if (st[0] === 'key') key(h, st[1]); else click(h, '.garrow[data-d="' + st[0] + '"]');
      const c = cur(h).cursor; if (!c) { bad.push('pas de viseur'); continue; }
      const inSvg = !!h.$('#gfigwrap .gfig-pillt'), inTxt = numRe(c.x, c.y).test(h.$('#gcur').textContent), any = coordsAnywhere(c.x, c.y);
      if (pal === 1) { if (inSvg && inTxt && any) shown++; else bad.push('P1 : coordonnées absentes ' + J(c)); }
      else { if (!inSvg && !inTxt && !any) hidden++; else bad.push('P' + pal + ' : coordonnées visibles ' + J(c) + (inSvg ? ' svg' : '') + (inTxt ? ' texte' : '') + (any ? ' html' : '')); }
      if (!h.$('#gfigwrap .gfig-curr') || !h.$('#gfigwrap .gfig-curx') || !h.$('#gfigwrap .gfig-curg')) bad.push('anneau/croix/pointillés manquants');
    }
    check('P' + pal + ' : coordonnées du viseur ' + (pal === 1 ? 'affichées (texte + pastille)' : 'jamais affichées (SVG, texte, aria, title, HTML complet) après chaque déplacement'), bad.length === 0 && (pal === 1 ? shown : hidden) === seq.length, bad.slice(0, 3).join(' | '));
    if (pal > 1) {
      check('P' + pal + ' : texte neutre sous le viseur', h.$('#gcur').textContent === 'Viseur placé. Lis ses coordonnées sur les axes, puis valide.', h.$('#gcur').textContent);
      check('P' + pal + ' : #gcur et #glive sans annonce live ni coordonnées ; flèches et zone de message sans chiffres', !h.$('#gcur').hasAttribute('aria-live') && !h.$('#gcur').getAttribute('role') && !/\d/.test(h.$('#glive').textContent) && h.$$('.garrow').every(b => !/\d/.test(b.getAttribute('aria-label')) && !b.title) && !/\d/.test(h.$('#gmsg').textContent), h.$('#gmsg').textContent);
      /* les erreurs nommées se déclenchent toujours, et les coordonnées validées n'apparaissent qu'après la validation */
      const a = cur(h).q.answer, sw = { x: a.y, y: a.x };
      if (a.x !== a.y && sw.x >= g.xmin && sw.x <= g.xmax && sw.y >= g.ymin && sw.y <= g.ymax) {
        tapGrid(h, sw.x, sw.y);
        check('P' + pal + ' : avant validation, les coordonnées du viseur ne sont nulle part', !coordsAnywhere(sw.x, sw.y) && !numRe(sw.x, sw.y).test(msgTxt(h)));
        click(h, '#gok');
        check('P' + pal + ' : erreur nommée « abscisse/ordonnée inversées » toujours déclenchée, coordonnées validées rappelées après validation', cur(h).tries === 1 && msgTxt(h).indexOf(h.t.GEO_MSG['swap-xy']) >= 0 && numRe(sw.x, sw.y).test(msgTxt(h)) && /Tu as validé/.test(msgTxt(h)), msgTxt(h));
        check('P' + pal + ' : le retour ne donne pas la bonne réponse', !numRe(a.x, a.y).test(msgTxt(h)));
      } else { tapGrid(h, a.x, other0(a, g)); click(h, '#gok'); check('P' + pal + ' : erreur nommée après validation', cur(h).tries === 1 && /Tu as validé/.test(msgTxt(h)) && msgTxt(h).length > 40, msgTxt(h)); }
    }
    noErr(h, 'viseur P' + pal);
  }

  /* ---------- clavier : Entrée depuis l'élément focalisé, première flèche, focus, double-tap ---------- */
  const keyOn = (h, el, k) => el.dispatchEvent(new h.w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  h = await mk(); T = h.t; await h.go('#/geo/pts');
  { const g = cur(h).q.fig.grid, mid = { x: Math.round((g.xmin + g.xmax) / 2), y: Math.round((g.ymin + g.ymax) / 2) };
    click(h, '.garrow[data-d="right"]');
    check('1re flèche sans viseur : déplace réellement depuis le centre du repère (un cran)', J(cur(h).cursor) === J({ x: mid.x + 1, y: mid.y }), J(cur(h).cursor) + J(mid));
    const a = cur(h).q.answer; tapGrid(h, a.x, a.y);
    const arrow = h.$('.garrow[data-d="left"]'); arrow.focus(); keyOn(h, arrow, 'ArrowLeft'); keyOn(h, arrow, 'ArrowRight');
    keyOn(h, h.$('.garrow[data-d="up"]'), 'Enter');
    check('Entrée depuis une flèche focalisée valide la réponse (une seule fois)', cur(h).finished && T.geoState('pts').done === 1, J(T.geoState('pts'))); }
  for (const via of ['champ', 'pavé']) {
    h = await mk(base({ activity: { days: [], geo: { pts: { p: 2, r: [], done: 0 } } } })); T = h.t;
    check('tirage pair pour le test Entrée (' + via + ')', await playMode(h, 'pts', 2, 'pair'));
    const a = cur(h).q.answer, src = via === 'champ' ? h.$('.gfld[data-f="x"]') : h.$('.gkey[data-k="0"]'); src.focus();
    keyOn(h, src, String(a.x)[0]); if (String(a.x).length > 1) keyOn(h, src, String(a.x)[1]); keyOn(h, src, ';'); keyOn(h, src, String(a.y)[0]); if (String(a.y).length > 1) keyOn(h, src, String(a.y)[1]);
    check('clavier depuis l\'élément focalisé (' + via + ') : chiffres et « ; »', h.$('.gfld[data-f="x"] .v').textContent === String(a.x) && h.$('.gfld[data-f="y"] .v').textContent === String(a.y), h.$('.gfld[data-f="x"] .v').textContent + '|' + h.$('.gfld[data-f="y"] .v').textContent);
    keyOn(h, src, 'Enter');
    check('Entrée depuis l\'élément focalisé (' + via + ', pas depuis document) valide : juste du 1er coup, une seule fois', cur(h).finished && J(T.geoState('pts').r) === '[1]' && T.geoState('pts').done === 1, J(T.geoState('pts')));
  }
  { const hn = await mk(); await hn.go('#/geo/dds/1'); playQ(hn, 'first'); const lv = hn.$('#glive');
    check('zone live permanente hors du bloc remplacé, annonce le résultat', !!lv && lv.getAttribute('role') === 'status' && /Bien joué/.test(lv.textContent) && !hn.$('#gsum').contains(lv), lv && lv.textContent);
    hn.w.REVIZIO_NOGUARD = false; click(hn, '#gnext');
    check('après « Question suivante » : focus sur la consigne (annoncée)', hn.w.document.activeElement === hn.$('#gprompt'), hn.w.document.activeElement.tagName);
    const ch = hn.$$('.gchoice'); if (ch.length) ch[0].click();
    check('double-tap : le toucher suivant immédiat ne répond pas à la question suivante', cur(hn).tries === 0 && !cur(hn).finished);
    await hn.wait(520); hn.$$('.gchoice')[0].click();
    check('après 450 ms : la réponse est prise', cur(hn).tries === 1 || cur(hn).finished);
    noErr(hn, 'clavier / focus'); }

  /* ---------- séries de 6 pour chaque atelier et palier (clavier, pavé, choix, objets) ---------- */
  for (const [fam, p] of [['pts', 1], ['pts', 2], ['pts', 3], ['pts', 4], ['dds', 1], ['dds', 2], ['dds', 3], ['dds', 4]]) {
    h = await mk(base({ activity: { days: [], geo: { [fam]: { p, r: [], done: 0 } } } })); T = h.t; await h.go('#/geo/' + fam);
    const modes = new Set(); let okSeries = true;
    for (let i = 0; i < 6; i++) { modes.add(cur(h).q.mode); const d0 = T.geoState(fam).done; playQ(h, 'first'); if (T.geoState(fam).done !== d0 + 1 && i < 5) okSeries = false; if (i < 5) click(h, '#gnext'); }
    const st = T.geoState(fam);
    check('série ' + fam + ' P' + p + ' (' + [...modes].join('/') + ') : 6 questions, une comptée à la fois, récap', okSeries && !!h.$('#grecap') && (p < 4 ? st.p === p + 1 && /débloqué/.test(h.$('#grecap').textContent) : st.mastered && /ma[iî]tris/i.test(h.$('#grecap').textContent)) && st.done === 6, J(st) + (h.$('#grecap') ? h.$('#grecap').textContent : 'pas de récap'));
    noErr(h, 'série ' + fam + p);
  }

  /* ---------- série ratée : « à recommencer » ---------- */
  h = await mk(); T = h.t; await h.go('#/geo/dds');
  for (let i = 0; i < 6; i++) { playQ(h, i < 3 ? 'fail' : 'first'); if (i < 5) click(h, '#gnext'); }
  check('série ratée (3 sur 6) : « à recommencer », palier inchangé, r []', !!h.$('#grecap') && /3 sur 6/.test(h.$('#grecap').textContent) && /recommenc/i.test(h.$('#grecap').textContent) && T.geoState('dds').p === 1 && T.geoState('dds').r.length === 0, h.$('#grecap') && h.$('#grecap').textContent);
  check('série ratée : le bouton dit « Rejouer »', /^Rejouer$/.test(h.$('#gagain').textContent));
  click(h, '#gagain');
  check('série ratée : « Rejouer » relance le même palier', cur(h).p === 1 && /Question 1 \/ 6/.test(h.$('#app .atl-series').textContent));

  /* ---------- maîtrise ---------- */
  h = await mk(base({ activity: { days: [], geo: { pts: { p: 4, r: [1, 1, 1, 1, 1], done: 23 } } } })); T = h.t; await h.go('#/geo/pts');
  check('reprise d\'une série en cours : chip « Question 6 / 6 »', /Question 6 \/ 6/.test(h.$('#app .atl-series').textContent), h.$('#app .atl-series').textContent);
  playQ(h, 'first');
  check('palier 4 validé : « maîtrisé » annoncé, hub « Maîtrisé ✔ »', !!h.$('#grecap') && /maîtris/i.test(h.$('#grecap').textContent) && T.geoState('pts').mastered, h.$('#grecap') && h.$('#grecap').textContent);
  await h.go('#/geo'); check('hub après maîtrise', /Maîtrisé ✔/.test(h.$('.geo-card[data-fam="pts"] .chip').textContent));

  /* ---------- rejeu et essai libre ---------- */
  h = await mk(base({ activity: { days: [], geo: { pts: { p: 2, r: [1, 0], done: 8 } } } })); T = h.t;
  await h.go('#/geo/pts/4');
  check('essai libre : chip « Essai libre », titre au palier 4', /Essai libre/.test(h.$('#app .atl-series').textContent) && /palier 4/.test(h.$('#app .atl-title').textContent) && cur(h).p === 4 && cur(h).series === false, h.$('#app .atl-series').textContent);
  const xp0 = T.db.activity.xp, qs0 = T.questState().qs;
  playQ(h, 'first');
  { const st = T.geoState('pts');
    check('essai libre : p, r, m intacts ; done +1 ; XP et objectif du jour comme un rejeu', st.p === 2 && J(st.r) === '[1,0]' && !st.mastered && st.done === 9 && T.questState().qs === qs0 + 1 && T.db.activity.xp >= xp0 + T.XP_GAIN.quizOk && !T.db.activity.geo.pts.m, J(st));
    check('essai libre : écran de fin « Essai libre du palier 4 : 1 / 6. » (série d\'essai en cours, t = [1], rien de faux sur « progression non modifiée »)', h.$('#gsum').textContent.indexOf('Essai libre du palier 4 : 1 / 6.') >= 0 && !/n’est pas modifiée/.test(h.$('#gsum').textContent) && J(st.t) === J({ p: 4, r: [1] }), h.$('#gsum').textContent); }
  click(h, '#gnext'); check('essai libre : on enchaîne sur le même palier 4, compteur local 2 / 6', cur(h).p === 4 && /2 \/ 6/.test(h.$('#app .atl-series').textContent), h.$('#app .atl-series').textContent);
  for (let i = 0; i < 5; i++) { playQ(h, i % 2 ? 'fail' : 'first'); if (i < 4) click(h, '#gnext'); }
  check('essai libre : 6 questions (4 réussies : 1,1,0,1,0,1) → récap « Série d’essai libre terminée : 4 sur 6, il en faut 5 ; ta progression n’est pas modifiée. », rien débloqué, t supprimé', !!h.$('#grecap') && /Série d’essai libre terminée : 4 sur 6, il en faut 5 ; ta progression n’est pas modifiée\./.test(h.$('#grecap').textContent) && T.geoState('pts').p === 2 && J(T.geoState('pts').r) === '[1,0]' && T.geoState('pts').done === 14 && T.geoState('pts').t === undefined, h.$('#grecap') && h.$('#grecap').textContent);
  click(h, '#gagain'); check('essai libre raté : Rejouer reste au palier 4, nouvelle série d\'essai 1 / 6', cur(h).p === 4 && cur(h).series === false && /Essai libre · 1 \/ 6/.test(h.$('#app .atl-series').textContent));
  await h.go('#/geo/pts/1');
  check('rejeu d\'un palier inférieur : chip « Rejeu »', /Rejeu/.test(h.$('#app .atl-series').textContent) && cur(h).p === 1 && cur(h).series === false);
  playQ(h, 'first');
  check('rejeu : série en cours intacte, done +1, message « Rejeu du palier 1 »', J(T.geoState('pts').r) === '[1,0]' && T.geoState('pts').done === 15 && /Rejeu du palier 1 : ta série en cours n’est pas modifiée\./.test(h.$('#gsum').textContent), h.$('#gsum').textContent);
  await h.go('#/geo/pts/2');
  check('palier courant ouvert depuis le hub : c\'est la série (pas un rejeu)', cur(h).series === true && /Question 3 \/ 6/.test(h.$('#app .atl-series').textContent), h.$('#app .atl-series').textContent);
  /* essai libre (3.44.3) : une série d'essai complète réussie débloque ce palier ; changer de palier d'essai remet t à zéro */
  h = await mk(base({ activity: { days: [], geo: { pts: { p: 1, r: [1], done: 2 } } } })); T = h.t;
  await h.go('#/geo/pts/2');
  for (let i = 0; i < 6; i++) { playQ(h, i === 2 ? 'fail' : 'first'); if (i < 5) { if (i === 3) check('essai libre : 4 questions, t = [1,1,0,1], rien débloqué, « Essai libre du palier 2 : 4 / 6. »', J(T.geoState('pts').t) === J({ p: 2, r: [1, 1, 0, 1] }) && T.geoState('pts').p === 1 && h.$('#gsum').textContent.indexOf('Essai libre du palier 2 : 4 / 6.') >= 0, h.$('#gsum').textContent + J(T.geoState('pts'))); click(h, '#gnext'); } }
  check('essai libre : série d\'essai réussie (5 sur 6) : palier 2 validé, palier 3 débloqué (récap, état), r [] et t supprimé', !!h.$('#grecap') && /Essai libre réussi : 5 sur 6\. Palier 2 validé ! Palier 3 débloqué\./.test(h.$('#grecap').textContent) && !/n’est pas modifiée/.test(h.$('#grecap').textContent) && J(T.geoState('pts')) === J({ p: 3, r: [], done: 8, mastered: false }) && T.db.activity.geo.pts.t === undefined, h.$('#grecap') && h.$('#grecap').textContent + J(T.geoState('pts')));
  check('essai libre réussi : bouton « Continuer au palier 3 »', /Continuer au palier 3/.test(h.$('#gagain').textContent));
  click(h, '#gagain'); check('essai libre réussi : « Continuer » ouvre la série du palier 3, question 1 / 6', cur(h).p === 3 && cur(h).series === true && /Question 1 \/ 6/.test(h.$('#app .atl-series').textContent), h.$('#app .atl-series').textContent);
  await h.go('#/geo'); check('hub : palier 3 sur 4 après l\'essai libre, le palier 4 reste un essai', /Palier 3 sur 4/.test(h.$('.geo-card[data-fam="pts"] .chip').textContent) && h.$('.geo-card[data-fam="pts"] a[href="#/geo/pts/4"]').classList.contains('free') && !h.$('.geo-card[data-fam="pts"] a[href="#/geo/pts/2"]').classList.contains('free'));
  await h.go('#/geo/dds/3'); playQ(h, 'first'); await h.go('#/geo/dds/4'); playQ(h, 'fail');
  check('essai libre : changer de palier d\'essai remet t à zéro avec le nouveau palier', J(T.geoState('dds').t) === J({ p: 4, r: [0] }) && T.geoState('dds').p === 1, J(T.geoState('dds')));
  await h.go('#/geo/dds/1'); playQ(h, 'first');
  check('rejeu du palier 1 (palier courant 1 : série) ne touche pas t', J(T.geoState('dds').t) === J({ p: 4, r: [0] }) && J(T.geoState('dds').r) === '[1]', J(T.geoState('dds')));
  h = await mk(base({ activity: { days: [], geo: { pts: { p: 2, r: [], done: 0 } } } })); T = h.t; await h.go('#/geo/pts/4'); 
  for (let i = 0; i < 6; i++) { playQ(h, 'first'); if (i < 5) click(h, '#gnext'); }
  check('essai libre au dernier palier réussi (6 sur 6) : maîtrisé, « Palier 4 validé ! L’atelier est maîtrisé ! »', !!h.$('#grecap') && /Palier 4 validé ! L’atelier est maîtrisé/.test(h.$('#grecap').textContent) && T.geoState('pts').mastered && T.geoState('pts').p === 4 && T.db.activity.geo.pts.m === true && T.geoState('pts').t === undefined, (h.$('#grecap') && h.$('#grecap').textContent) + J(T.geoState('pts')));
  noErr(h, 'essai libre réussi');
  noErr(h, 'rejeu / essai libre');

  /* ---------- quitter : rien n'est compté, écouteur retiré ---------- */
  h = await mk(); T = h.t; await h.go('#/geo/pts');
  const before = J(T.db.activity.geo), xpB = T.db.activity.xp, qsB = T.questState().qs;
  answer(h, false); // un essai raté, puis on s'en va
  check('quitter : écouteur clavier présent pendant la question', h.kd.size >= 1);
  await h.go('#/geo');
  check('quitter en cours de question : db.activity.geo, XP et objectif inchangés', J(T.db.activity.geo) === before && T.db.activity.xp === xpB && T.questState().qs === qsB, J(T.db.activity.geo));
  check('quitter : écouteur clavier retiré, plus de question courante', h.kd.size === 0 && !cur(h), h.kd.size);
  key(h, 'ArrowRight'); key(h, 'Enter'); key(h, '1');
  check('après la sortie : les touches ne font rien', J(T.db.activity.geo) === before);
  await h.go('#/geo/dds/3'); await h.go('#/calcul');
  check('quitter vers un autre écran : question abandonnée, rien de compté', !cur(h) && J(T.db.activity.geo) === before && h.kd.size === 0);
  await h.go('#/geo/pts'); await h.go('#/geo/pts/2');
  check('relancer écrase la question précédente (une seule question vivante)', cur(h).p === 2 && h.kd.size === 1, h.kd.size);
  noErr(h, 'quitter');

  /* ---------- aucune fuite de la réponse avant la fin : HTML complet, tous attributs data-* / aria-* / title ---------- */
  const leaks = (h, q, fresh = true) => {
    const out = [], root = h.$('#app'), html = root.innerHTML, esc = x => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (html.indexOf(q.explain) >= 0) out.push('explication');
    if (/gfig-sol|gfig-solp/.test(html)) out.push('solution dessinée');
    const sig = n => n < 0 ? '(?:−|-)' + (-n) : String(n);
    const attrs = [...root.querySelectorAll('*')].flatMap(el => [...el.attributes].filter(a => /^(data-|aria-|title$)/.test(a.name)).map(a => ({ el, n: a.name, v: a.value })));
    const allowed = a => ['data-id', 'data-oid', 'data-obj', 'data-gx', 'data-gy', 'data-u', 'data-f', 'data-k', 'data-d', 'data-fam', 'data-quit', 'data-msg', 'data-result', 'data-nav', 'data-ai'].includes(a.n);
    const blob = attrs.map(a => a.v).join('\n') + '\n' + root.textContent.replace(q.prompt, '');
    if (q.mode === 'tap-point' || q.mode === 'pair') {
      const a = q.answer, re = new RegExp(sig(a.x) + '\\s*[;,]\\s*' + sig(a.y));
      if (re.test(blob)) out.push('couple de la réponse dans le texte ou un attribut');
      if (attrs.some(t => !allowed(t) && !t.el.classList.contains('gfld') && !(t.el.tagName.toLowerCase() === 'svg' && t.n === 'aria-label') && new RegExp('(^|\\D)' + sig(a.x) + '(\\D|$)').test(t.v) && new RegExp('(^|\\D)' + sig(a.y) + '(\\D|$)').test(t.v))) out.push('abscisse et ordonnée dans un attribut : ' + attrs.filter(t => !allowed(t) && !(t.el.tagName.toLowerCase() === 'svg' && t.n === 'aria-label') && new RegExp('(^|\\D)' + sig(a.x) + '(\\D|$)').test(t.v) && new RegExp('(^|\\D)' + sig(a.y) + '(\\D|$)').test(t.v)).map(t => t.n + '=' + t.v + ' @' + t.el.tagName + '.' + t.el.className).join(' ; ').slice(0, 300) + ' ans ' + J(a));
      if (fresh && q.mode === 'tap-point' && (h.$('#gfigwrap .gfig-cur') || !h.$('#gok').disabled)) out.push('viseur déjà posé');
    } else {
      const ans = String(q.answer);
      if (attrs.some(t => !allowed(t) && !(t.n === 'aria-label' && (t.el.classList.contains('gchoice') || t.el.tagName.toLowerCase() === 'svg')) && t.v.split(/[\s,]+/).includes(ans))) out.push('identifiant de la réponse dans un attribut de signalement');
      if (attrs.some(t => /^(data-)?(ok|answer|correct|good|right|solution)/i.test(t.n))) out.push('attribut de correction');
      if (/\b(correct|bonne réponse|good|right)\b/i.test(attrs.filter(t => t.n.startsWith('aria-')).map(t => t.v).join(' '))) out.push('aria de correction');
      if (q.mode === 'choose' && h.$$('.gchoice').filter(b => b.classList.contains('ok') || b.classList.contains('on') || b.getAttribute('aria-pressed')).length) out.push('un choix est marqué');
      if (fresh && q.mode === 'tap-object' && h.$$('#gfigwrap .gfig-o.sel').length) out.push('un objet est déjà sélectionné');
    }
    return out;
  };
  let leak = [], seen = new Set();
  for (const [fam, p] of [['pts', 1], ['pts', 2], ['pts', 3], ['pts', 4], ['dds', 1], ['dds', 2], ['dds', 3], ['dds', 4]]) {
    h = await mk(base({ activity: { days: [], geo: { [fam]: { p, r: [], done: 0 } } } })); T = h.t;
    for (let i = 0; i < 8; i++) {
      await h.go('#/geo'); await h.go('#/geo/' + fam + '/' + p); const q = cur(h).q; seen.add(q.mode);
      leak.push(...leaks(h, q).map(x => fam + p + ' avant : ' + x));
      answer(h, false, 0);
      if (!cur(h).finished) leak.push(...leaks(h, q, false).map(x => fam + p + ' après 1re erreur : ' + x));
      if (q.mode === 'choose' && String(q.answer).length > 2 && msgTxt(h).indexOf(String(q.answer)) >= 0) leak.push('message nommant la réponse');
    }
  }
  check('aucune bonne réponse dans le HTML complet (texte, data-*, aria-*, title) avant la fin ni après une 1re erreur : 8 ateliers/paliers × 8 tirages', leak.length === 0 && ['tap-point', 'pair', 'choose', 'tap-object'].every(m => seen.has(m)), leak.slice(0, 3).join(' | ') + ' modes ' + [...seen]);
  { /* le détecteur détecte : une fuite injectée est vue */
    h = await mk(); await h.go('#/geo/pts/2'); await h.go('#/geo'); await h.go('#/geo/pts/2'); let q = cur(h).q;
    for (let i = 0; i < 30 && q.mode !== 'pair'; i++) { await h.go('#/geo'); await h.go('#/geo/pts/2'); q = cur(h).q; }
    h.$('#gprompt').setAttribute('aria-label', 'Point A (' + q.answer.x + ' ; ' + q.answer.y + ')'); h.$('#gfigwrap').setAttribute('data-x', String(q.answer.x));
    check('détecteur de fuite : un aria-label contenant la réponse est vu', leaks(h, q).length > 0, J(leaks(h, q)));
    h.$('#gprompt').removeAttribute('aria-label'); h.$('#gfigwrap').removeAttribute('data-x'); h.$('#gfigwrap').setAttribute('title', 'x = ' + q.answer.x + ', y = ' + q.answer.y);
    check('détecteur de fuite : un title avec les deux valeurs est vu', leaks(h, q).length > 0, J(leaks(h, q))); }

  /* ---------- styles : accessibilité ---------- */
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), body: m[2] }));
  const minH = cls => Math.max(0, ...rules.filter(r => r.sel.split(',').some(s => s.trim().endsWith(cls) && /geo-run/.test(s))).map(r => { const m = /min-height:\s*(\d+)px/.exec(r.body); return m ? +m[1] : 0; }));
  for (const cls of ['.gchoice', '.garrow', '.gkey', '.gfld', '.gbtn']) check('styles : ' + cls + ' ≥ 44 px de haut', minH(cls) >= 44, minH(cls));
  check('styles : focus visible conservé (aucun outline:none sur l\'écran)', !/\.geo-run[^{]*\{[^}]*outline:\s*none/.test(css) && /button:focus-visible/.test(css));
  check('styles : prefers-reduced-motion pour les animations de l\'écran', /@media \(prefers-reduced-motion: no-preference\)\s*\{[^@]*\.geo-run/.test(css) || !/\.geo-run[^{]*\{[^}]*animation/.test(css));
  check('styles : l\'état n\'est pas porté par la couleur seule (marque ✗/✓ ou trait)', /\.gchoice\.ko[^{]*\{[^}]*(border-style|text-decoration|outline)/.test(css) && rd('geoscreen.js').indexOf('✗') >= 0);
  check('styles : pas de défilement horizontal (largeur max 100 %)', /\.geo-run[^{]*\{[^}]*(max-width:\s*100%|min-width:\s*0)/.test(css));
  done();
})();
