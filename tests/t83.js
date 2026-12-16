/* Atelier de géométrie, lot 2 (3.43), tâche 4 : l'écran rend `par` et `bis` jouables — hub à 4 ateliers, routes sans redirection, mode `number`
   (pavé et clavier, un champ « ° »), objets droites et demi-droites, viseur de par P3, deux essais, une seule comptabilité par question,
   essai libre, quitter, Entrée depuis l'élément focalisé, garde anti double-tap, aucune réponse dans le DOM avant la fin.
   jsdom : structure, états, libellés, écouteurs ; le toucher passe par figTouch (clic sur le SVG, jamais e.target). */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const geoSt = o => base({ activity: { days: [], geo: o } });
  const J = x => JSON.stringify(x);
  const FIGW = 358;
  const mk = async store => {
    const h = make({ store: store || base() }); await h.wait(60);
    h.kd = new Set(); h.pst = new Set();
    for (const tgt of [h.w.document, h.w]) {
      const add = tgt.addEventListener.bind(tgt), rem = tgt.removeEventListener.bind(tgt);
      tgt.addEventListener = (t, f, o) => { if (t === 'keydown') h.kd.add(f); if (t === 'paste') h.pst.add(f); return add(t, f, o); };
      tgt.removeEventListener = (t, f, o) => { if (t === 'keydown') h.kd.delete(f); if (t === 'paste') h.pst.delete(f); return rem(t, f, o); };
    }
    const E = h.w.Element.prototype, orig = E.getBoundingClientRect;
    E.getBoundingClientRect = function () {
      if (this.classList && this.classList.contains('gfig')) { const v = this.getAttribute('viewBox').split(' ').map(Number); return { left: 0, top: 0, width: v[2], height: v[3], right: v[2], bottom: v[3] }; }
      return orig.call(this);
    };
    return h;
  };
  const cur = h => h.t.geoCurrent();
  const click = (h, sel) => { const b = h.$(sel); if (b) b.click(); return !!b; };
  const keyOn = (h, el, k, o) => el.dispatchEvent(new h.w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
  const key = (h, k) => keyOn(h, h.w.document, k);
  const touchPx = (h, px, py) => h.$('#gfigwrap svg.gfig').dispatchEvent(new h.w.MouseEvent('click', { bubbles: true, clientX: px, clientY: py }));
  const tapGrid = (h, x, y) => { const lay = h.t.figLayout(cur(h).q.fig, FIGW); touchPx(h, lay.X(x), lay.Y(y)); };
  const msgTxt = h => (h.$('#gmsg') || { textContent: '' }).textContent;
  const noErr = (h, name) => check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));
  /* un point du trait de l'objet `id` (droite de par par ses ancrages, rayon de bis par son angle), désigné sans ambiguïté par figHit, puis touché sur le SVG */
  const objIds = q => q.fig.angles ? q.fig.angles[0].rays.map(r => r.id) : q.fig.objs.map(o => o.id);
  const tapId = (h, id) => {
    const q = cur(h).q, lay = h.t.figLayout(q.fig, FIGW), cand = [], P = i => q.fig.points.find(p => p.id === i);
    if (q.fig.angles) { const an = q.fig.angles[0], O = P(an.o), r = an.rays.find(x => x.id === id), rad = r.deg * Math.PI / 180; for (const s of [3, 2.5, 2, 3.5, 1.5, 4]) cand.push([O.x + s * Math.cos(rad), O.y + s * Math.sin(rad)]); }
    else { const o = q.fig.objs.find(x => x.id === id), A = P(o.a), B = P(o.b); for (let k = -12; k <= 12; k++) cand.push([A.x + k * (B.x - A.x), A.y + k * (B.y - A.y)]); }
    for (const [x, y] of cand) { const g = q.fig.grid; if (g && (x < g.xmin || x > g.xmax || y < g.ymin || y > g.ymax)) continue; if (h.t.figHit(q.fig, x, y, lay.u).obj === id) { touchPx(h, lay.X(x), lay.Y(y)); return true; } }
    return false;
  };
  const typeStr = (h, s) => { for (const ch of String(s)) click(h, '.gkey[data-k="' + ch + '"]'); };
  const clearNum = h => { for (let i = 0; i < 9; i++) click(h, '.gkey[data-k="back"]'); };
  const shifts = (v, lo, hi) => [v + 1, v - 1, v + 2, v - 2].filter(w => w >= lo && w <= hi);
  const wrongNum = (a, k) => [a + 7, a + 13, a + 21, a + 31].filter(v => v !== a && v <= 360)[k];
  const answer = (h, good, k = 0) => {
    const q = cur(h).q, a = q.answer;
    if (q.mode === 'tap-point') { const g = q.fig.grid; tapGrid(h, good ? a.x : shifts(a.x, g.xmin, g.xmax)[k], a.y); click(h, '#gok'); }
    else if (q.mode === 'number') { clearNum(h); typeStr(h, good ? a : wrongNum(a, k)); click(h, '#gok'); }
    else if (q.mode === 'choose') { const id = good ? a : q.choices.map(x => x.id).filter(i => i !== a)[k]; click(h, '.gchoice[data-id="' + id.replace(/"/g, '\\"') + '"]'); }
    else if (q.mode === 'tap-object') { const ids = objIds(q), id = good ? a : ids.filter(i => i !== a)[k]; if (!tapId(h, id)) return false; click(h, '#gok'); }
    return true;
  };
  const playQ = (h, how) => { if (how === 'first') return answer(h, true); if (how === 'second') return answer(h, false) && answer(h, true); return answer(h, false, 0) && answer(h, false, 1); };
  const variant = q => q.family === 'par' ? (q.mode === 'tap-point' ? 'point' : /^Les droites/.test(q.prompt) ? 'rel' : /^A est le point/.test(q.prompt) ? 'which' : /que dire/.test(q.prompt) ? 'deduce' : /^Ces trois droites/.test(q.prompt) ? 'conc' : 'obj')
    : q.mode === 'tap-object' ? (q.fig.angles[0].marks.some(m => m.kind === 'deg') ? 'meas' : 'code') : /angle droit/.test(q.prompt) ? 'right' : /AOB\. Combien|mesure l’angle AOB \?/.test(q.prompt) ? 'recip' : /= \d+°\. Combien/.test(q.prompt) ? (q.p === 4 ? 'obtus' : 'half') : 'recip';
  const redraw = async (h, fam, p) => { await h.go('#/geo'); await h.go('#/geo/' + fam + '/' + p); };

  /* ---------- API, source ---------- */
  let h = await mk(); let T = h.t;
  check('GEO_LIVE = les 5 ateliers, dans l\'ordre (pla depuis 3.45)', J(T.GEO_LIVE) === '["pts","dds","par","bis","pla"]', J(T.GEO_LIVE));
  { const src = rd('geoscreen.js'), app = rd('app.js');
    check('plus aucune redirection par/bis vers le hub dans l\'écran ni dans le routeur', !/par\/bis \(lot suivant\)/.test(src) && !/par et bis \(lot suivant\)/.test(app) && !/lot suivant/.test(src));
    check('le toucher sur la figure passe par figTouch, jamais par e.target', /figTouch\(q\.fig/.test(src) && !/e\.target\.(dataset|getAttribute)\([^)]*(oid|obj)/.test(src));
    check('mode concentré : le routeur connaît par et bis', /geo\\\/\(pts\|dds\|par\|bis\|pla\)/.test(app)); }

  /* ---------- hub ---------- */
  await h.go('#/geo');
  let cards = h.$$('#app .geo-card');
  check('hub : cinq cartes, dans l\'ordre pts, dds, par, bis, pla', J(cards.map(c => c.dataset.fam)) === '["pts","dds","par","bis","pla"]', J(cards.map(c => c.dataset.fam)));
  check('hub : noms français de par et bis', /Parallèles/.test(cards[2].textContent) && /perpendiculaires/.test(cards[2].textContent) && /Bissectrice/.test(cards[3].textContent), cards[2].textContent + cards[3].textContent);
  check('hub : chaque carte à palier 1 sur 4, série 0 / 6, Commencer, 4 paliers cliquables, rien de verrouillé',
    cards.every(c => /Palier 1 sur 4/.test(c.textContent) && /0 \/ 6/.test(c.textContent) && !!c.querySelector('a[href="#/geo/' + c.dataset.fam + '"]') && [1, 2, 3, 4].every(i => !!c.querySelector('a[href="#/geo/' + c.dataset.fam + '/' + i + '"]')) && !c.querySelector('.lock')));
  check('hub : chaque carte a une description de palier distincte et non vide', new Set(cards.map(c => c.querySelector('.pdesc').textContent)).size === 5 && cards.every(c => c.querySelector('.pdesc').textContent.length > 8));
  { const pal = f => [1, 2, 3, 4].map(i => { const c = h.$('.geo-card[data-fam="' + f + '"] a[href="#/geo/' + f + '/' + i + '"]'); return c.getAttribute('aria-label'); });
    check('hub : par et bis, le nom accessible des paliers commence par le texte visible et décrit le palier (WCAG 2.5.3)', ['par', 'bis'].every(f => pal(f).every((l, i) => l.indexOf('P' + (i + 1)) === 0 && l.length > 30 && new Set(pal(f)).size === 4)), J(pal('par'))); }
  h = await mk(geoSt({ pts: { p: 2, r: [1, 0], done: 7 }, dds: { p: 4, m: true, r: [], done: 40 }, par: { p: 3, r: [1, 1, 0], done: 12 }, bis: { p: 4, m: true, r: [], done: 31 } }));
  await h.go('#/geo'); cards = h.$$('#app .geo-card');
  check('hub : la progression de par est affichée (palier 3, série 3 / 6, un palier validé × 2, essai libre au-dessus)', /Palier 3 sur 4/.test(cards[2].textContent) && /3 \/ 6/.test(cards[2].textContent) && cards[2].querySelector('[role=progressbar]').getAttribute('aria-valuenow') === '3' && (cards[2].textContent.match(/Maîtrisé ✔/g) || []).length === 2 && cards[2].querySelector('a[href="#/geo/par/4"]').classList.contains('free') && !cards[2].querySelector('a[href="#/geo/par/3"]').classList.contains('free'), cards[2].textContent);
  check('hub : bis maîtrisé → pastille et 4 « Maîtrisé ✔ »', /Maîtrisé/.test(cards[3].querySelector('.chip').textContent) && (cards[3].textContent.match(/Maîtrisé ✔/g) || []).length >= 4, cards[3].textContent);
  check('hub : lire l\'état ne le modifie pas', J(h.t.geoState('par')) === J({ p: 3, r: [1, 1, 0], done: 12, mastered: false }) || (h.t.geoState('par').p === 3 && h.t.geoState('par').done === 12 && J(h.t.geoState('par').r) === '[1,1,0]'), J(h.t.geoState('par')));
  noErr(h, 'hub');

  /* ---------- tuile d'accueil : palier du moins avancé des 5 (4 ateliers du lot 2 + pla) ---------- */
  const tileSub = async st => { const hh = await mk(st); await hh.go('#/'); const t = hh.$('#app a.atelier-tile[href="#/geo"]'); const s = hh.t.geoTileSub(); return { s, txt: t ? t.textContent : '', err: hh.errors.length }; };
  { let r = await tileSub(base());
    check('tuile : sans activité → « Commence ici »', r.s === 'Commence ici' && /Commence ici/.test(r.txt), r.s);
    r = await tileSub(geoSt({ pts: { p: 3, r: [], done: 9 }, dds: { p: 2, r: [], done: 4 }, par: { p: 4, r: [], done: 20 }, bis: { p: 3, r: [1], done: 15 }, pla: { p: 3, r: [], done: 7 } }));
    check('tuile : cinq ateliers commencés → « Prochain : <atelier le moins avancé> P2 » (dds)', r.s === 'Prochain : Droites P2' && /Prochain : Droites P2/.test(r.txt), r.s);
    r = await tileSub(geoSt({ pts: { p: 4, m: true, r: [], done: 30 }, dds: { p: 4, m: true, r: [], done: 30 }, par: { p: 3, r: [], done: 20 }, bis: { p: 4, m: true, r: [], done: 30 }, pla: { p: 4, m: true, r: [], done: 30 } }));
    check('tuile : un atelier maîtrisé ne compte pas comme le moins avancé (« Prochain : Parallèles P3 »)', r.s === 'Prochain : Parallèles P3', r.s);
    r = await tileSub(geoSt({ pts: { p: 2, r: [], done: 6 }, par: { p: 3, r: [], done: 4 } }));
    check('tuile : un atelier jamais commencé est au palier 1 : c\'est le prochain (dds, premier des ex æquo avec bis)', r.s === 'Prochain : Droites P1', r.s);
    r = await tileSub(geoSt({ pts: { p: 2, r: [], done: 6 }, dds: { p: 2, r: [], done: 6 }, par: { p: 2, r: [], done: 6 }, bis: { p: 2, r: [], done: 6 }, pla: { p: 2, r: [], done: 6 } }));
    check('tuile : ex æquo → le premier atelier dans l\'ordre du hub (Points)', r.s === 'Prochain : Points P2', r.s);
    r = await tileSub(geoSt({ par: { p: 3, r: [1], done: 4 } }));
    check('tuile : seul par commencé → « Prochain : Points P1 » (par compte comme les autres, pas « Commence ici »)', r.s === 'Prochain : Points P1', r.s);
    r = await tileSub(geoSt({ pts: { p: 4, m: true, r: [], done: 30 }, dds: { p: 4, m: true, r: [], done: 30 }, par: { p: 4, m: true, r: [], done: 30 }, bis: { p: 4, m: true, r: [], done: 30 }, pla: { p: 4, m: true, r: [], done: 30 } }));
    check('tuile : tout maîtrisé → « Maîtrisé ✔ »', r.s === 'Maîtrisé ✔' && !/Prochain/.test(r.s), r.s);
    r = await tileSub(base({ activity: { days: [], geo: [] } }));
    check('tuile : geo mal formé → « Commence ici », sans erreur', r.s === 'Commence ici' && r.err === 0, r.s);
    r = await tileSub(geoSt({ pts: { p: 'x', r: 'y', done: -4 }, bis: null }));
    check('tuile : valeurs aberrantes → pas d\'exception, « Commence ici »', r.s === 'Commence ici' && r.err === 0, r.s); }

  /* ---------- routes : plus de redirection ---------- */
  h = await mk(); T = h.t;
  for (const [hash, fam, p] of [['#/geo/par', 'par', 1], ['#/geo/bis', 'bis', 1], ['#/geo/par/3', 'par', 3], ['#/geo/bis/2', 'bis', 2]]) {
    await h.go(hash); await h.wait(30);
    check('route ' + hash + ' : écran de question (pas de redirection)', h.w.location.hash === hash && !!cur(h) && cur(h).fam === fam && (hash.length < 11 || cur(h).p === p) && !!h.$('#grun'), h.w.location.hash);
    check('route ' + hash + ' : mode concentré', h.w.document.body.classList.contains('focus'));
  }
  for (const hash of ['#/geo/par/5', '#/geo/bis/0', '#/geo/par/9', '#/geo/pts/9', '#/geo/dds/0']) {
    await h.go(hash); await h.wait(30);
    check('route ' + hash + ' → hub (palier hors 1..4)', h.w.location.hash === '#/geo' && h.$$('#app .geo-card').length === 5 && !cur(h), h.w.location.hash);
  }
  await h.go('#/geo/par'); await h.go('#/geo'); check('retour au hub : plus de question, mode concentré retiré, clavier libéré', !cur(h) && !h.w.document.body.classList.contains('focus') && h.kd.size === 0);
  noErr(h, 'routes');

  /* ---------- structure : par (tap-object), bis (tap-object), figure ---------- */
  h = await mk(); T = h.t; await h.go('#/geo/par');
  { const c = cur(h), q = c.q;
    check('par P1 : tap-object, titre de l\'atelier, chip « Question 1 / 6 », figure SVG', q.mode === 'tap-object' && /Parallèles/.test(h.$('#app .atl-title').textContent) && /palier 1/.test(h.$('#app .atl-title').textContent) && /Question 1 \/ 6/.test(h.$('#app .atl-series').textContent) && !!h.$('#gfigwrap svg.gfig'));
    check('par P1 : aucun champ éditable, aucun viseur ni zone de coordonnées, Valider désactivé, boutons de navigation entre droites', h.$$('#app input, #app textarea, #app select, #app [contenteditable]').length === 0 && !h.$('#gcur') && !h.$('.garrow') && h.$('#gok').disabled && h.$$('.gobjnav').length === 2 && /droite/i.test(h.$('.gobjs').getAttribute('aria-label')), h.$('.gobjs') && h.$('.gobjs').getAttribute('aria-label'));
    touchPx(h, 3, 3);
    check('par : toucher hors figure → retour visible, rien de choisi, aucun essai', cur(h).tries === 0 && cur(h).sel.length === 0 && /rien|droite|trait/i.test(msgTxt(h)), msgTxt(h));
    const lay = T.figLayout(q.fig, FIGW); let empty = null;
    for (let x = 0.5; x < 10 && !empty; x += 1) for (let y = 0.5; y < 10 && !empty; y += 1) { const r = T.figHit(q.fig, x, y, lay.u); if (r.obj === undefined && r.gx !== undefined) empty = [x, y]; }
    if (empty) { touchPx(h, lay.X(empty[0]), lay.Y(empty[1])); check('par : toucher du quadrillage vide → rien de choisi (gx/gy ignorés pour un objet)', cur(h).sel.length === 0 && cur(h).tries === 0 && h.$('#gok').disabled && !h.$('#gfigwrap .gfig-cur'), J(cur(h).sel)); }
    const ids = objIds(q), wrong = ids.find(i => i !== q.answer);
    check('par : toucher le trait d\'une droite la sélectionne (halo), Valider requis', tapId(h, wrong) && J(cur(h).sel) === J([wrong]) && !!h.$('#gfigwrap .gfig-o.sel') && cur(h).tries === 0 && !h.$('#gok').disabled);
    check('par : la sélection est annoncée par son nom, jamais par sa relation', /droite/i.test(msgTxt(h)) && !/parall|perpend/i.test(msgTxt(h)) && !/Tu as validé/.test(msgTxt(h)), msgTxt(h));
    const n0 = J(cur(h).sel); click(h, '.gobjnav[data-d="1"]'); const n1 = J(cur(h).sel); click(h, '.gobjnav[data-d="-1"]');
    check('par : navigation suivant / précédent parmi les droites, boucle', n1 !== n0 && J(cur(h).sel) === n0 && (() => { for (let i = 0; i < ids.length; i++) click(h, '.gobjnav[data-d="1"]'); return J(cur(h).sel) === n0; })());
    key(h, 'ArrowRight'); check('par : flèches du clavier physique = navigation entre droites', J(cur(h).sel) !== n0);
    tapId(h, wrong);
    click(h, '#gok'); check('par : mauvaise droite validée → message nommé, 1 essai, pas de « Tu as validé », droite fautive toujours signalée', cur(h).tries === 1 && !cur(h).finished && msgTxt(h).length > 25 && /Essaie encore/.test(msgTxt(h)) && !/Tu as validé/.test(msgTxt(h)) && !/\(\s*-?\d+\s*;/.test(msgTxt(h)) && !!h.$('#gfigwrap .gfig-o.sel') && !h.$('#gnext'), msgTxt(h)); }
  noErr(h, 'par P1');
  h = await mk(); T = h.t; await h.go('#/geo/bis');
  { const q = cur(h).q;
    check('bis P1 : tap-object, objets = demi-droites de l\'angle, navigation « demi-droite », pas de viseur', q.mode === 'tap-object' && q.fig.objs.length === 0 && !!q.fig.angles && !h.$('#gcur') && !h.$('.garrow') && /demi-droite/i.test(h.$('.gobjs').getAttribute('aria-label')) && /Demi-droite/i.test(h.$$('.gobjnav')[0].getAttribute('aria-label')), h.$('.gobjs') && h.$('.gobjs').getAttribute('aria-label'));
    const ids = objIds(q), wrong = ids.find(i => i !== q.answer);
    touchPx(h, 2, 2);
    check('bis : toucher dans le vide → rien de choisi, aucun essai', cur(h).tries === 0 && cur(h).sel.length === 0 && /rien|demi-droite/i.test(msgTxt(h)), msgTxt(h));
    check('bis : toucher un rayon le sélectionne, annoncé par sa lettre', tapId(h, wrong) && J(cur(h).sel) === J([wrong]) && !!h.$('#gfigwrap .gfig-o.sel') && /Demi-droite \[O[A-Z]\)/.test(msgTxt(h)), msgTxt(h));
    check('bis : navigation parcourt tous les rayons (côtés compris), dans l\'ordre des identifiants', (() => { const seen = new Set(); for (let i = 0; i < ids.length + 1; i++) { click(h, '.gobjnav[data-d="1"]'); seen.add(cur(h).sel[0]); } return seen.size === ids.length; })());
    tapId(h, wrong); click(h, '#gok');
    check('bis : mauvais rayon → message nommé, pas de « Tu as validé », on réessaie', cur(h).tries === 1 && !cur(h).finished && msgTxt(h).length > 25 && !/Tu as validé/.test(msgTxt(h)) && !/ray-|wrong-/.test(msgTxt(h)), msgTxt(h)); }
  noErr(h, 'bis P1');

  /* ---------- mode number : bis P3 ---------- */
  h = await mk(geoSt({ bis: { p: 3, r: [], done: 0 } })); T = h.t;
  { let ok = false; for (let i = 0; i < 20 && !ok; i++) { await redraw(h, 'bis', 3); ok = cur(h).q.mode === 'number'; }
    const q0 = cur(h).q, a0 = q0.answer;
    check('number : un seul champ « ° », pavé 0-9 et ⌫ (ni signe moins, ni virgule), Valider, aucun champ éditable', ok && h.$$('.gfld').length === 1 && /°/.test(h.$('.gfld').textContent) && '0123456789'.split('').every(d => !!h.$('.gkey[data-k="' + d + '"]')) && !!h.$('.gkey[data-k="back"]') && !h.$('.gkey[data-k="minus"]') && !!h.$('#gok') && h.$$('#app input, #app textarea, #app select, #app [contenteditable]').length === 0 && !h.$('#gcur') && !h.$('.garrow'));
    check('number : écouteur de collage posé pendant la question (et seulement en mode number)', h.pst.size === 1);
    check('number : le champ porte une étiquette lisible (vide) et la figure n\'a pas de viseur', /vide/.test(h.$('.gfld').getAttribute('aria-label')) && /degrés/.test(h.$('.gfld').getAttribute('aria-label')) && !h.$('#gfigwrap .gfig-cur'), h.$('.gfld').getAttribute('aria-label'));
    click(h, '#gok');
    check('number : champ vide → « Écris un nombre avant de valider », aucun essai', cur(h).tries === 0 && !cur(h).finished && /Écris un nombre avant de valider/.test(msgTxt(h)) && T.geoState('bis').done === 0, msgTxt(h));
    key(h, 'Enter'); check('number : Entrée sur champ vide → même message, aucun essai', cur(h).tries === 0 && /Écris un nombre/.test(msgTxt(h)));
    typeStr(h, 9); typeStr(h, 9); typeStr(h, 9); typeStr(h, 9);
    check('number : saisie au pavé, 3 chiffres au plus (aucun angle n\'en demande davantage)', h.$('.gfld .v').textContent === '999' && /999/.test(h.$('.gfld').getAttribute('aria-label')) && !h.$('.gfld .v').isContentEditable, h.$('.gfld .v').textContent);
    click(h, '#gok');
    check('number : 999 (hors 0..360) → faute de saisie : message du moteur (pas « ne peut pas être vérifiée »), aucun essai, question ouverte', cur(h).tries === 0 && !cur(h).finished && msgTxt(h) === T.GEO_MSG['out-of-range-deg'] && T.geoState('bis').done === 0, msgTxt(h));
    click(h, '#gok'); check('number : le même nombre hors plage revalidé ne consomme toujours rien (pas « déjà essayé »)', cur(h).tries === 0 && msgTxt(h) === T.GEO_MSG['out-of-range-deg']);
    clearNum(h); typeStr(h, 361); click(h, '#gok');
    check('number : 361 → hors plage, aucun essai', cur(h).tries === 0 && msgTxt(h) === T.GEO_MSG['out-of-range-deg']);
    clearNum(h); for (const k of ['-', '−', ',', '.', 'a', ' ', 'e', '+']) key(h, k);
    check('number : « - », « − », « , », « . », lettres, espace, « + » ignorés au clavier (angles entiers positifs : ces touches ne servent à rien)', h.$('.gfld .v').textContent === '' && cur(h).tries === 0, h.$('.gfld .v').textContent);
    key(h, '1'); key(h, '-'); key(h, '2'); key(h, ','); key(h, '5');
    check('number : au milieu d\'une saisie aussi, seuls les chiffres comptent (« 1-2,5 » → « 125 »)', h.$('.gfld .v').textContent === '125', h.$('.gfld .v').textContent);
    key(h, 'Enter'); check('number : 125 est un angle possible → compté comme réponse (1 essai)', cur(h).tries === 1 || cur(h).finished, String(cur(h).tries));
    if (!cur(h).finished) { clearNum(h); for (let i = 0; i < 20; i++) key(h, '9'); check('number : très long → plafonné à 3 chiffres', h.$('.gfld .v').textContent === '999', h.$('.gfld .v').textContent);
      key(h, 'Enter'); check('number : 999 → hors plage, aucun essai de plus', cur(h).tries === 1 && msgTxt(h) === T.GEO_MSG['out-of-range-deg']); }
    h = await mk(geoSt({ bis: { p: 3, r: [], done: 0 } })); T = h.t; { let ok2 = false; for (let i = 0; i < 20 && !ok2; i++) { await redraw(h, 'bis', 3); ok2 = cur(h).q.mode === 'number'; } }
    /* collage : seulement 1 à 3 chiffres */
    const paste = txt => { const ev = new h.w.Event('paste', { bubbles: true, cancelable: true }); ev.clipboardData = { getData: () => txt }; h.w.document.dispatchEvent(ev); return ev; };
    const q = cur(h).q, a = q.answer;
    clearNum(h); const ev1 = paste(' ' + String(a) + ' ');
    check('number : collage d\'un nombre (espaces autour retirés) → champ rempli, collage intercepté', h.$('.gfld .v').textContent === String(a) && ev1.defaultPrevented, h.$('.gfld .v').textContent);
    clearNum(h); const rej = ['0x10', '1e2', '12abc', 'Infinity', '', '-3', '−3', '+5', '12,5', '12.5', '.5', '5.', '1000', '99999999999', '1 2', '٣٤']; rej.forEach(t => paste(t));
    check('number : collage refusé (champ vide, aucun essai) pour ' + rej.map(x => '« ' + x + ' »').join(' '), h.$('.gfld .v').textContent === '' && cur(h).tries === 0 && /chiffres|nombre/i.test(msgTxt(h)), h.$('.gfld .v').textContent + '|' + msgTxt(h));
    clearNum(h); paste('361'); click(h, '#gok'); check('number : collage « 361 » → faute de saisie sans essai', cur(h).tries === 0 && msgTxt(h) === T.GEO_MSG['out-of-range-deg']);
    key(h, 'Enter'); key(h, 'Enter'); check('number : Entrée répétée sur une faute de saisie ne consomme jamais d\'essai', cur(h).tries === 0 && !cur(h).finished);
    /* mauvaise réponse */
    clearNum(h); const w0 = wrongNum(a, 0); typeStr(h, w0); click(h, '#gok');
    check('number : mauvaise réponse → 1 essai, message nommé sans la bonne valeur, pas de « Tu as validé »', cur(h).tries === 1 && !cur(h).finished && msgTxt(h).length > 20 && /Essaie encore/.test(msgTxt(h)) && !/Tu as validé/.test(msgTxt(h)) && msgTxt(h).indexOf(String(a) + '°') < 0 && !!h.$('.gkey[data-k="1"]') && !h.$('#gnext') && !h.$('#gfigwrap .gfig-sol') && h.$('#app').innerHTML.indexOf(q.explain) < 0, msgTxt(h));
    click(h, '#gok'); check('number : même mauvaise réponse revalidée → « déjà essayé », pas de second essai', cur(h).tries === 1 && /déjà essayé/.test(msgTxt(h)), msgTxt(h));
    clearNum(h); typeStr(h, a); click(h, '#gok');
    check('number : bonne réponse au 2e essai → terminée, comptée fausse (r [0]), une seule fois, pas de solution dessinée', cur(h).finished && J(T.geoState('bis').r) === '[0]' && T.geoState('bis').done === 1 && !h.$('#gfigwrap .gfig-sol') && !!h.$('#gnext'), J(T.geoState('bis')));
    click(h, '#gok'); key(h, 'Enter'); click(h, '.gkey[data-k="1"]');
    check('number : question terminée → plus rien ne compte, écouteurs clavier et collage retirés', T.geoState('bis').done === 1 && h.kd.size === 0 && h.pst.size === 0);
    const ev2 = paste('12'); check('number : après la fin, le collage n\'est plus intercepté', !ev2.defaultPrevented); }
  noErr(h, 'number');
  /* deux échecs : solution */
  h = await mk(geoSt({ bis: { p: 3, r: [], done: 0 } })); T = h.t;
  { let ok = false; for (let i = 0; i < 20 && !ok; i++) { await redraw(h, 'bis', 3); ok = cur(h).q.mode === 'number'; }
    const q = cur(h).q; answer(h, false, 0); answer(h, false, 1);
    check('number : deux erreurs → solution dessinée sur la figure, explication, comptée fausse (r [0], done 1)', cur(h).finished && !!h.$('#gfigwrap .gfig-sol') && h.$('#app').textContent.indexOf(q.explain) >= 0 && T.geoState('bis').done === 1 && J(T.geoState('bis').r) === '[0]');
    check('number : le résultat annonce l\'explication (zone live permanente)', /Pas cette fois/.test(h.$('#glive').textContent) && h.$('#glive').textContent.indexOf(q.explain) >= 0); }
  /* Entrée depuis l'élément focalisé */
  for (const via of ['champ', 'pavé']) {
    h = await mk(geoSt({ bis: { p: 3, r: [], done: 0 } })); T = h.t;
    let ok = false; for (let i = 0; i < 20 && !ok; i++) { await redraw(h, 'bis', 3); ok = cur(h).q.mode === 'number'; }
    const a = cur(h).q.answer, src = via === 'champ' ? h.$('.gfld') : h.$('.gkey[data-k="0"]'); src.focus();
    for (const ch of String(a)) keyOn(h, src, ch);
    check('number : clavier depuis l\'élément focalisé (' + via + ') → chiffres saisis', h.$('.gfld .v').textContent === String(a), h.$('.gfld .v').textContent);
    keyOn(h, src, 'Enter');
    check('number : Entrée depuis l\'élément focalisé (' + via + ') valide : juste du 1er coup, une seule fois', cur(h).finished && J(T.geoState('bis').r) === '[1]' && T.geoState('bis').done === 1, J(T.geoState('bis')));
  }
  /* variante « angle droit » : pas de « recopié un nombre de l'énoncé » quand l'énoncé n'a pas de chiffre */
  h = await mk(geoSt({ bis: { p: 4, r: [], done: 0 } })); T = h.t;
  { let ok = false; for (let i = 0; i < 80 && !ok; i++) { await redraw(h, 'bis', 4); ok = variant(cur(h).q) === 'right'; }
    check('tirage : une question « angle droit » au palier 4 de bis', ok);
    if (ok) { clearNum(h); typeStr(h, 90); click(h, '#gok');
      check('bis right : 90 → message nommé, sans « recopié un nombre de l\'énoncé » (l\'énoncé n\'a pas de chiffre)', cur(h).tries === 1 && !/recopi/.test(msgTxt(h)) && /Essaie encore/.test(msgTxt(h)) && msgTxt(h).length > 25, msgTxt(h));
      check('bis right : le message ne donne pas 45', msgTxt(h).indexOf('45') < 0, msgTxt(h)); }
    ok = false; for (let i = 0; i < 80 && !ok; i++) { await redraw(h, 'bis', 4); ok = variant(cur(h).q) === 'recip'; }
    if (ok) { const q = cur(h).q, x = Number(/mesure (\d+)°/.exec(q.prompt)[1]); clearNum(h); typeStr(h, x); click(h, '#gok');
      check('bis recip : recopier le nombre de l\'énoncé garde le message « recopié » (l\'énoncé contient bien ce nombre)', /recopi/.test(msgTxt(h)), msgTxt(h)); } }

  /* ---------- par P3 : viseur (tap-point), coordonnées jamais affichées ---------- */
  h = await mk(geoSt({ par: { p: 3, r: [], done: 0 } })); T = h.t;
  { let ok = false; for (let i = 0; i < 60 && !ok; i++) { await redraw(h, 'par', 3); ok = cur(h).q.mode === 'tap-point'; }
    check('tirage : une question « point d\'intersection » au palier 3 de par', ok);
    const q = cur(h).q, g = q.fig.grid, a = q.answer, sg = n => (n < 0 ? '(?:−|-)' : '') + Math.abs(n), numRe = (x, y) => new RegExp('\\(\\s*' + sg(x) + '\\s*;\\s*' + sg(y) + '\\s*\\)');
    const coordsAnywhere = (x, y) => { const root = h.$('#app'), attrs = [...root.querySelectorAll('*')].flatMap(el => [...el.attributes].filter(t => /^(aria-|title$)/.test(t.name)).map(t => t.value)); return numRe(x, y).test(root.innerHTML.replace(q.prompt, '')) || attrs.some(v => numRe(x, y).test(v)); };
    check('par P3 : aucun viseur au départ, 4 flèches, Valider désactivé, texte d\'aide sans « axes »', cur(h).cursor === null && h.$('#gok').disabled && h.$$('.garrow').length === 4 && !/axe/i.test(h.$('#gcur').textContent) && !h.$('#gfigwrap .gfig-cur'), h.$('#gcur').textContent);
    let bad = [], n = 0;
    const seq = [['touch', 2, 3], ['right'], ['up'], ['left'], ['down'], ['key', 'ArrowRight'], ['touch', g.xmax, g.ymin], ['touch', g.xmin, g.ymax], ['touch', 5, 5]];
    for (const st of seq) {
      if (st[0] === 'touch') tapGrid(h, st[1], st[2]); else if (st[0] === 'key') key(h, st[1]); else click(h, '.garrow[data-d="' + st[0] + '"]');
      const c = cur(h).cursor; if (!c) { bad.push('pas de viseur'); continue; } n++;
      if (!h.$('#gfigwrap .gfig-curr')) bad.push('anneau absent');
      if (h.$('#gfigwrap .gfig-pillt') || numRe(c.x, c.y).test(h.$('#gcur').textContent) || coordsAnywhere(c.x, c.y)) bad.push('coordonnées visibles ' + J(c));
      if (/axe|lis ses coordonn/i.test(h.$('#gcur').textContent) || /\d/.test(h.$('#gcur').textContent) || /\d/.test(h.$('#glive').textContent)) bad.push('texte du viseur : ' + h.$('#gcur').textContent);
    }
    check('par P3 : coordonnées du viseur jamais affichées (SVG, texte, aria, title, HTML complet), texte neutre, après chaque déplacement', bad.length === 0 && n === seq.length, bad.slice(0, 3).join(' | '));
    for (let i = 0; i < 20; i++) { click(h, '.garrow[data-d="right"]'); click(h, '.garrow[data-d="up"]'); }
    check('par P3 : impossible de sortir du repère', J(cur(h).cursor) === J({ x: g.xmax, y: g.ymax }) && /bord/i.test(msgTxt(h)));
    touchPx(h, 2, 2); check('par P3 : toucher hors repère → retour visible, viseur et essai inchangés', J(cur(h).cursor) === J({ x: g.xmax, y: g.ymax }) && cur(h).tries === 0 && /repère/i.test(msgTxt(h)));
    const wx = shifts(a.x, g.xmin, g.xmax)[0]; tapGrid(h, wx, a.y);
    check('par P3 : avant validation, les coordonnées du viseur ne sont nulle part', !coordsAnywhere(wx, a.y));
    click(h, '#gok');
    check('par P3 : mauvais point → message nommé, jamais « Tu as validé (x ; y) », jamais de coordonnées, 1 essai', cur(h).tries === 1 && !cur(h).finished && !/Tu as validé/.test(msgTxt(h)) && !numRe(wx, a.y).test(msgTxt(h)) && !numRe(a.x, a.y).test(msgTxt(h)) && /Essaie encore/.test(msgTxt(h)) && msgTxt(h).length > 25, msgTxt(h));
    check('par P3 : après la 1re erreur le viseur reste posé sans coordonnées', !h.$('#gfigwrap .gfig-pillt') && !coordsAnywhere(wx, a.y));
    tapGrid(h, a.x, a.y); click(h, '#gok');
    check('par P3 : bon point au 2e essai → terminé, comptée fausse', cur(h).finished && J(T.geoState('par').r) === '[0]' && T.geoState('par').done === 1, J(T.geoState('par')));
    check('par P3 : la fin n\'affiche pas non plus les coordonnées de la réponse', !numRe(a.x, a.y).test(h.$('#app').textContent.replace(q.prompt, '')) && !h.$('#gfigwrap .gfig-pillt')); }
  noErr(h, 'par P3 point');

  /* ---------- séries de 6 pour chaque palier de par et de bis ---------- */
  for (const fam of ['par', 'bis']) for (const p of [1, 2, 3, 4]) {
    h = await mk(geoSt({ [fam]: { p, r: [], done: 0 } })); T = h.t; await h.go('#/geo/' + fam);
    const modes = new Set(), vars = new Set(); let okSeries = true;
    for (let i = 0; i < 6; i++) { modes.add(cur(h).q.mode); vars.add(variant(cur(h).q)); const d0 = T.geoState(fam).done; if (!playQ(h, 'first')) okSeries = false; if (T.geoState(fam).done !== d0 + 1 && i < 5) okSeries = false; if (i < 5) { if (!h.$('#gnext') || h.$('#grecap')) okSeries = false; click(h, '#gnext'); } }
    const st = T.geoState(fam);
    check('série ' + fam + ' P' + p + ' (' + [...modes].join('/') + ') : 6 questions, une comptée à la fois, récapitulatif, ' + (p < 4 ? 'palier suivant débloqué' : 'maîtrisé'),
      okSeries && !!h.$('#grecap') && (p < 4 ? st.p === p + 1 && /débloqué/.test(h.$('#grecap').textContent) && /Continuer au palier/.test(h.$('#gagain').textContent) : st.mastered && /ma[iî]tris/i.test(h.$('#grecap').textContent)) && st.done === 6, J(st) + (h.$('#grecap') ? h.$('#grecap').textContent : ''));
    noErr(h, 'série ' + fam + p);
  }
  /* série ratée */
  h = await mk(); T = h.t; await h.go('#/geo/bis');
  for (let i = 0; i < 6; i++) { playQ(h, i < 3 ? 'fail' : 'first'); if (i < 5) click(h, '#gnext'); }
  check('série ratée bis (3 sur 6) : « à recommencer », palier inchangé, r []', !!h.$('#grecap') && /3 sur 6/.test(h.$('#grecap').textContent) && /recommenc/i.test(h.$('#grecap').textContent) && T.geoState('bis').p === 1 && T.geoState('bis').r.length === 0 && /^Rejouer$/.test(h.$('#gagain').textContent));

  /* ---------- couverture de toutes les variantes : comptabilité, essai libre, fuites ---------- */
  const leaks = (h, q, fresh) => {
    const out = [], root = h.$('#app'), html = root.innerHTML;
    if (html.indexOf(q.explain) >= 0) out.push('explication');
    if (/gfig-sol|gfig-solp/.test(html)) out.push('solution dessinée');
    for (const k of Object.keys(q.alt || {})) if (html.indexOf(k) >= 0) out.push('code alt « ' + k + ' »');
    const attrs = [...root.querySelectorAll('*')].flatMap(el => [...el.attributes].filter(a => /^(data-|aria-|title$)/.test(a.name)).map(a => ({ el, n: a.name, v: a.value })));
    const allowed = a => ['data-id', 'data-oid', 'data-obj', 'data-gx', 'data-gy', 'data-u', 'data-f', 'data-k', 'data-d', 'data-fam', 'data-quit', 'data-msg', 'data-result', 'data-nav', 'data-ai'].includes(a.n);
    const blob = attrs.map(a => a.v).join('\n') + '\n' + root.textContent.replace(q.prompt, '');
    if (attrs.some(t => /^(data-)?(ok|answer|correct|good|right|solution|sol)/i.test(t.n))) out.push('attribut de correction');
    if (/\b(correct|bonne réponse|good)\b/i.test(attrs.filter(t => t.n.startsWith('aria-')).map(t => t.v).join(' '))) out.push('aria de correction');
    const strong = attrs.filter(t => !allowed(t));
    if (q.mode === 'tap-point') {
      const a = q.answer, sig = n => n < 0 ? '(?:−|-)' + (-n) : String(n);
      if (new RegExp(sig(a.x) + '\\s*[;,]\\s*' + sig(a.y)).test(blob)) out.push('couple de la réponse');
      if (fresh && (h.$('#gfigwrap .gfig-cur') || !h.$('#gok').disabled)) out.push('viseur déjà posé');
    } else if (q.mode === 'number') {
      const re = new RegExp('(^|[^\\d.,])' + q.answer + '(?![\\d])\\s*°'); if (re.test(blob)) out.push('mesure cherchée affichée « ' + q.answer + '° »');
      if (strong.some(t => new RegExp('(^|[^\\d])' + q.answer + '(?![\\d])').test(t.v) && !/^(width|height)/.test(t.n))) out.push('mesure cherchée dans un attribut');
    } else {
      if (strong.some(t => !(t.n === 'aria-label' && (t.el.classList.contains('gchoice') || t.el.tagName.toLowerCase() === 'svg')) && String(q.answer).length && t.v.split(/[\s,]+/).includes(String(q.answer)))) out.push('identifiant de la réponse dans un attribut');
      if (q.mode === 'choose' && h.$$('.gchoice').filter(b => b.classList.contains('ok') || b.classList.contains('on') || b.getAttribute('aria-pressed')).length) out.push('un choix est marqué');
      if (fresh && q.mode === 'tap-object' && h.$$('#gfigwrap .gfig-o.sel').length) out.push('un objet est déjà sélectionné');
      if (q.mode === 'choose') { const lab = h.$$('.gchoice').map(b => b.getAttribute('aria-label')); if (lab.some(l => /essayé|faux/.test(l)) && fresh) out.push('un choix déjà marqué faux'); }
    }
    return out;
  };
  const need = { par: { 1: ['obj'], 2: ['obj'], 3: ['point', 'rel', 'which'], 4: ['deduce', 'conc'] }, bis: { 1: ['code'], 2: ['meas'], 3: ['half'], 4: ['recip', 'right', 'obtus'] } };
  const leakAll = [], coverBad = [], acct = []; let nQ = 0;
  for (const fam of ['par', 'bis']) for (const p of [1, 2, 3, 4]) {
    h = await mk(geoSt({ [fam]: { p: p === 1 ? 2 : 1, r: [], done: 0 } })); T = h.t; // jamais le palier courant : rejeu (P1) ou essai libre (P2 à P4), p, r, m intouchables
    const seen = new Set(), hows = ['first', 'second', 'fail']; let i = 0, doneN = 0; const want = need[fam][p];
    for (let t = 0; t < 140 && (want.some(v => !seen.has(v)) || t < 15); t++) {
      await redraw(h, fam, p); const q = cur(h).q; seen.add(variant(q)); const how = hows[t % 3]; if (q.mode === 'choose' && q.choices.length < 3) acct.push(fam + p + ' : question à ' + q.choices.length + ' choix (au moins 3 exigés : une vraie révélation doit rester possible)');
      leakAll.push(...leaks(h, q, true).map(x => fam + p + ' avant : ' + x));
      const d0 = T.geoState(fam).done, snap = J(T.geoState(fam).r) + T.geoState(fam).p + T.geoState(fam).mastered;
      if (how !== 'first') { answer(h, false, 0); if (!cur(h).finished) leakAll.push(...leaks(h, q, false).map(x => fam + p + ' après 1re erreur : ' + x)); if (cur(h).tries !== 1 || cur(h).finished || /Tu as validé|wrong-|-for-|ray-|num-/.test(msgTxt(h)) || msgTxt(h).length < 20) acct.push(fam + p + ' 1re erreur : ' + msgTxt(h)); }
      if (how === 'fail') answer(h, false, 1); else answer(h, true);
      const fin = cur(h).finished, txt = h.$('#app').textContent;
      if (!fin) acct.push(fam + p + ' ' + how + ' non terminée');
      if (T.geoState(fam).done !== d0 + 1) acct.push(fam + p + ' ' + how + ' : done ' + d0 + ' → ' + T.geoState(fam).done);
      if (J(T.geoState(fam).r) + T.geoState(fam).p + T.geoState(fam).mastered !== snap) acct.push(fam + p + ' : progression modifiée par un rejeu');
      if ((how === 'fail') !== !!h.$('#gfigwrap .gfig-sol')) acct.push(fam + p + ' ' + how + ' : solution dessinée ' + !!h.$('#gfigwrap .gfig-sol'));
      if ((how !== 'first') !== (txt.indexOf(q.explain) >= 0)) acct.push(fam + p + ' ' + how + ' : explication ' + (txt.indexOf(q.explain) >= 0));
      if ((h.$('#gsum') || h.$('#grecap')).dataset.result !== (how === 'first' ? 'ok' : 'ko')) acct.push(fam + p + ' ' + how + ' : résultat ' + (h.$('#gsum') || h.$('#grecap')).dataset.result);
      if (h.kd.size !== h.$$('#chest').length) acct.push(fam + p + ' : écouteur clavier encore là en fin de question'); // le coffre de quête du jour (boîte de dialogue, écouteur Échap/Tab) peut s'ouvrir à la fin d'une question : ce n'est pas l'écouteur de l'écran (instable environ 1 fois sur 10 avant 3.43)
      nQ++;
    }
    for (const v of want) if (!seen.has(v)) coverBad.push(fam + p + ' sans ' + v);
    if (h.errors.length) acct.push(fam + p + ' erreurs jsdom : ' + h.errors.slice(0, 2).join('|'));
  }
  check('couverture : toutes les variantes de par et de bis jouées (' + nQ + ' questions : 3 modes de réussite en alternance)', coverBad.length === 0 && nQ >= 100, coverBad.join(' | ') + ' nQ=' + nQ);
  check('comptabilité sur toutes les variantes : une seule fois par question (done +1), progression intacte en rejeu, solution seulement après 2 échecs, explication dès qu\'il y a eu une erreur, message nommé sans code ni « Tu as validé »', acct.length === 0, acct.slice(0, 4).join(' || '));
  check('aucune bonne réponse dans le HTML complet (texte, data-*, aria-*, title) avant la fin ni après une 1re erreur, ni codes de diagnostic : par et bis, 4 paliers, toutes variantes', leakAll.length === 0, leakAll.slice(0, 4).join(' | '));
  { /* le détecteur détecte */
    h = await mk(geoSt({ bis: { p: 3, r: [], done: 0 } })); let ok = false; for (let i = 0; i < 20 && !ok; i++) { await redraw(h, 'bis', 3); ok = cur(h).q.mode === 'number'; }
    const q = cur(h).q; h.$('#gprompt').setAttribute('aria-label', 'Angle de ' + q.answer + '°');
    check('détecteur de fuite : une mesure cherchée dans un aria-label est vue', leaks(h, q, true).some(x => /mesure/.test(x)), J(leaks(h, q, true)));
    h.$('#gprompt').removeAttribute('aria-label'); h.$('#gmsg').textContent = 'num-same'; h.$('#gfigwrap').setAttribute('title', 'ray-near');
    check('détecteur de fuite : un code de diagnostic dans le DOM est vu', leaks(h, { ...q, alt: { 'num-same': [1], 'ray-near': [2] } }, true).length >= 1);
    h.$('#gmsg').textContent = ''; h.$('#gfigwrap').removeAttribute('title');
    await redraw(h, 'bis', 1); const q1 = cur(h).q; h.$('#gfigwrap').setAttribute('data-ray', q1.answer);
    check('détecteur de fuite : l\'identifiant de la réponse dans un data-* inconnu est vu', leaks(h, q1, true).some(x => /identifiant/.test(x)), J(leaks(h, q1, true))); }

  /* ---------- essai libre : par et bis ---------- */
  h = await mk(geoSt({ par: { p: 2, r: [1, 0], done: 8 }, bis: { p: 2, r: [1], done: 3 } })); T = h.t;
  await h.go('#/geo/par/4');
  check('essai libre par : chip « Essai libre », titre au palier 4', /Essai libre/.test(h.$('#app .atl-series').textContent) && /palier 4/.test(h.$('#app .atl-title').textContent) && cur(h).series === false);
  { const xp0 = T.db.activity.xp, qs0 = T.questState().qs; playQ(h, 'first'); const st = T.geoState('par');
    check('essai libre par : p, r, m intacts ; done +1 ; XP et objectif du jour comme un rejeu', st.p === 2 && J(st.r) === '[1,0]' && !st.mastered && st.done === 9 && T.questState().qs === qs0 + 1 && T.db.activity.xp >= xp0 + T.XP_GAIN.quizOk && !T.db.activity.geo.par.m, J(st));
    check('essai libre par : « Essai libre du palier 4 : 1 / 6. » (t mémorisé)', h.$('#gsum').textContent.indexOf('Essai libre du palier 4 : 1 / 6.') >= 0 && J(st.t) === J({ p: 4, r: [1] })); }
  await h.go('#/geo/bis/3'); playQ(h, 'fail');
  { const st = T.geoState('bis'); check('essai libre bis : deux échecs ne touchent ni r ni p', st.p === 2 && J(st.r) === '[1]' && st.done === 4 && !st.mastered, J(st)); }
  await h.go('#/geo/par/1'); check('rejeu d\'un palier inférieur (par) : chip « Rejeu »', /Rejeu/.test(h.$('#app .atl-series').textContent) && cur(h).series === false);
  playQ(h, 'first'); check('rejeu par : série en cours intacte, message « Rejeu du palier 1 »', J(T.geoState('par').r) === '[1,0]' && /Rejeu du palier 1 : ta série en cours n’est pas modifiée\./.test(h.$('#gsum').textContent));
  await h.go('#/geo/par/2'); check('palier courant ouvert depuis le hub : c\'est la série, reprise à la question 3', cur(h).series === true && /Question 3 \/ 6/.test(h.$('#app .atl-series').textContent), h.$('#app .atl-series').textContent);
  noErr(h, 'essai libre');

  /* ---------- quitter ---------- */
  for (const [fam, p] of [['par', 1], ['par', 3], ['bis', 1], ['bis', 3]]) {
    h = await mk(geoSt({ [fam]: { p, r: [], done: 0 } })); T = h.t; await h.go('#/geo/' + fam);
    const before = J(T.db.activity.geo), xpB = T.db.activity.xp, qsB = T.questState().qs;
    answer(h, false);
    check('quitter ' + fam + p + ' : écouteur clavier présent pendant la question', h.kd.size >= 1);
    await h.go('#/geo');
    check('quitter ' + fam + p + ' en cours de question : activity.geo, XP et objectif inchangés, écouteur retiré, plus de question', J(T.db.activity.geo) === before && T.db.activity.xp === xpB && T.questState().qs === qsB && h.kd.size === 0 && h.pst.size === 0 && !cur(h));
    key(h, 'Enter'); key(h, '1'); key(h, 'ArrowRight');
    check('quitter ' + fam + p + ' : après la sortie, les touches ne font rien', J(T.db.activity.geo) === before);
    await h.go('#/geo/' + fam + '/' + p); await h.go('#/calcul');
    check('quitter ' + fam + p + ' vers le calcul : question abandonnée, rien de compté', !cur(h) && J(T.db.activity.geo) === before && h.kd.size === 0);
  }

  /* ---------- clavier : Entrée depuis l'élément focalisé (objets), focus, double-tap ---------- */
  h = await mk(); T = h.t; await h.go('#/geo/par');
  { const q = cur(h).q; tapId(h, q.answer); const nav = h.$('.gobjnav[data-d="1"]'); nav.focus(); const sel0 = J(cur(h).sel);
    keyOn(h, nav, 'Enter');
    check('par : Entrée depuis un bouton de navigation focalisé valide la droite choisie (une seule fois)', cur(h).finished && T.geoState('par').done === 1 && J(T.geoState('par').r) === '[1]' && sel0 === J([q.answer]), J(T.geoState('par'))); }
  h = await mk(); T = h.t; await h.go('#/geo/bis');
  { const q = cur(h).q; tapId(h, q.answer); const b = h.$('.gobjnav[data-d="-1"]'); b.focus(); keyOn(h, b, 'Enter');
    check('bis : Entrée depuis un bouton de navigation focalisé valide le rayon choisi', cur(h).finished && J(T.geoState('bis').r) === '[1]' && T.geoState('bis').done === 1); }
  for (const [fam, p, mode] of [['par', 3, 'choose'], ['par', 4, 'choose']]) {
    h = await mk(geoSt({ [fam]: { p, r: [], done: 0 } })); T = h.t; await h.go('#/geo/' + fam);
    check('choose ' + fam + p + ' : question de choix, boutons dans l\'ordre du moteur, textes = étiquettes', await (async () => { for (let i = 0; i < 60 && cur(h).q.mode !== 'choose'; i++) await redraw(h, fam, p); const q = cur(h).q; return q.mode === 'choose' && q.choices.length >= 3 && J(h.$$('.gchoice').map(b => b.dataset.id)) === J(q.choices.map(x => x.id)) && h.$$('.gchoice').every((b, i) => b.textContent.indexOf(q.choices[i].label) >= 0); })());
    const q = cur(h).q;
    check('choose ' + fam + p + ' : l\'aria-label d\'un choix est son texte (pas de relation lue de la figure), aucun marquage', h.$$('.gchoice').every((b, i) => b.getAttribute('aria-label') === q.choices[i].label) && !h.$('.gchoice.ko'));
    answer(h, false, 0);
    check('choose ' + fam + p + ' : 1re erreur → bouton marqué et désactivé (✗), message nommé, on réessaie', cur(h).tries === 1 && !cur(h).finished && h.$$('.gchoice[aria-disabled="true"]').length === 1 && /✗/.test(h.$('.gchoice.ko .mk').textContent) && /essayé|faux/i.test(h.$('.gchoice.ko').getAttribute('aria-label')) && msgTxt(h).length > 20);
    answer(h, false, 1);
    check('choose ' + fam + p + ' : 2e erreur → solution dessinée, explication, boutons inertes', cur(h).finished && !!h.$('#gfigwrap .gfig-sol') && h.$('#app').textContent.indexOf(q.explain) >= 0 && (h.$$('.gchoice').forEach(b => b.click()), T.geoState(fam).done === 1));
  }
  { const hn = await mk(geoSt({ par: { p: 3, r: [], done: 0 } })); await hn.go('#/geo/par'); for (let i = 0; i < 40 && cur(hn).q.mode !== 'choose'; i++) await redraw(hn, 'par', 3);
    playQ(hn, 'first'); const lv = hn.$('#glive');
    check('zone live permanente hors du bloc remplacé, annonce le résultat', !!lv && lv.getAttribute('role') === 'status' && /Bien joué/.test(lv.textContent) && !hn.$('#gsum').contains(lv));
    hn.w.REVIZIO_NOGUARD = false; click(hn, '#gnext');
    check('après « Question suivante » : focus sur la consigne', hn.w.document.activeElement === hn.$('#gprompt'), hn.w.document.activeElement.tagName);
    if (cur(hn).q.mode === 'choose') { hn.$$('.gchoice')[0].click(); check('double-tap : le toucher suivant immédiat ne répond pas à la question suivante (choix de par)', cur(hn).tries === 0 && !cur(hn).finished); await hn.wait(520); hn.$$('.gchoice')[0].click(); check('après 450 ms : la réponse est prise', cur(hn).tries === 1 || cur(hn).finished); }
    noErr(hn, 'focus / double-tap'); }
  { /* focus après « Question suivante » en number et en tap-object */
    for (const [fam, p] of [['bis', 3], ['bis', 1], ['par', 1]]) { const hn = await mk(geoSt({ [fam]: { p, r: [], done: 0 } })); await hn.go('#/geo/' + fam); playQ(hn, 'first'); click(hn, '#gnext');
      check('après « Question suivante » (' + fam + p + ') : focus sur la consigne, Valider ' + (fam === 'bis' && p === 3 ? 'actif (message si vide)' : 'désactivé'), hn.w.document.activeElement === hn.$('#gprompt') && !cur(hn).finished && cur(hn).tries === 0); } }

  /* ---------- styles ---------- */
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim(), body: m[2] }));
  const minH = cls => Math.max(0, ...rules.filter(r => r.sel.split(',').some(s => s.trim().endsWith(cls) && /geo-run/.test(s))).map(r => { const m = /min-height:\s*(\d+)px/.exec(r.body); return m ? +m[1] : 0; }));
  check('styles : champ nombre, touches et boutons de navigation ≥ 44 px', minH('.gfld') >= 44 && minH('.gkey') >= 44 && minH('.gbtn') >= 44);
  check('styles : le suffixe « ° » et le champ nombre sont stylés dans le bloc géométrie, avant l\'Atelier de calcul', (() => { const i = css.indexOf('.geo-run .gnum'), j = css.indexOf('Atelier de calcul : hub'); return i > 0 && i < j; })());
  check('styles : le bloc Atelier de calcul reste au-delà de 80 % de la feuille', css.indexOf('Atelier de calcul : hub') / css.length > 0.8, (css.indexOf('Atelier de calcul : hub') / css.length).toFixed(3));
  done();
})();
