/* Atelier de géométrie, 5e famille `pla` (3.45), tâche 3 : l'écran rend « Placer un point sur une droite » jouable.
   Hub à 5 cartes, routes, mode `tap-mark` (toucher sur la figure, flèches / Entrée), deux essais, une seule comptabilité par question,
   toucher entre deux repères ou loin = aucun repère et aucun essai, essai libre, quitter, anti-répétition (la clé de la question précédente est
   passée à genQ), AUCUNE fuite dans le DOM (repères valables et non valables strictement identiques ; détecteur validé par contrôle positif),
   rendu de pts / dds / par / bis inchangé octet pour octet (empreintes calculées sur le code de BASE d58d526).
   jsdom : structure, états, libellés, écouteurs ; le toucher passe par figTouch (clic sur le SVG, jamais e.target). */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const geoSt = o => base({ activity: { days: [], geo: o } });
  const J = x => JSON.stringify(x);
  const lcg = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const FIGW = 358;
  const mk = async (store, seed) => {
    const h = make({ store: store || base() }); await h.wait(60);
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
    h.w.Math.random = lcg(seed || 12345);
    return h;
  };
  const cur = h => h.t.geoCurrent();
  const click = (h, sel) => { const b = h.$(sel); if (b) b.click(); return !!b; };
  const keyOn = (h, el, k, o) => el.dispatchEvent(new h.w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o || {})));
  const key = (h, k) => keyOn(h, h.w.document, k);
  const touchPx = (h, px, py) => h.$('#gfigwrap svg.gfig').dispatchEvent(new h.w.MouseEvent('click', { bubbles: true, clientX: px, clientY: py }));
  const msgTxt = h => (h.$('#gmsg') || { textContent: '' }).textContent;
  const noErr = (h, name) => check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));
  const lay = h => h.t.figLayout(cur(h).q.fig, FIGW);
  const mark = (h, id) => cur(h).q.fig.cands.find(m => m.id === id);
  const tapMark = (h, id) => { const L = lay(h), m = mark(h, id); touchPx(h, L.X(m.x), L.Y(m.y)); };
  const goodIds = h => cur(h).q.answer.slice(), badIds = h => cur(h).q.fig.cands.map(m => m.id).filter(i => !cur(h).q.answer.includes(i));
  const pick = (h, id) => { tapMark(h, id); return J(cur(h).sel) === J([id]); };
  const answer = (h, good, k = 0) => { const id = good ? goodIds(h)[k] : badIds(h)[k]; if (!pick(h, id)) return false; click(h, '#gok'); return true; };
  const playQ = (h, how) => how === 'first' ? answer(h, true) : how === 'second' ? answer(h, false) && answer(h, true) : answer(h, false, 0) && answer(h, false, 1);
  const rs = (h, p) => { const s = h.t.geoState('pla'); return p === s.p ? s.r : s.t && s.t.p === p ? s.t.r : []; }; // résultats de la série en cours (série normale, ou essai libre au-dessus du palier débloqué)
  const startPla = async (h, p) => { await h.go('#/geo'); await h.go('#/geo/pla' + (p ? '/' + p : '')); };

  /* ---------- fuites : le détecteur (avec contrôle positif plus bas) ---------- */
  const strip = el => el.outerHTML.replace(/ (cx|cy|data-cand)="[^"]*"/g, '');
  const ALLOWED_DATA = new Set(['data-oid', 'data-cand', 'data-u', 'data-quit', 'data-msg', 'data-fam', 'data-k', 'data-d', 'data-f', 'data-id', 'data-result']);
  function leaks(h) {
    const q = cur(h).q, ans = new Set(q.answer), out = [];
    const gs = h.$$('#gfigwrap .gfig-cand'), hs = h.$$('#gfigwrap .gfig-hitc');
    if (gs.length !== q.fig.cands.length || hs.length !== gs.length) out.push('nombre de repères dessinés');
    const kinds = [gs, hs];
    kinds.forEach((list, k) => { const v = new Set(), nv = new Set(); list.forEach((g, i) => (ans.has('m' + i) ? v : nv).add(strip(g))); if (new Set([...v, ...nv]).size !== 1) out.push('repères distincts selon la validité (' + (k ? 'zones' : 'anneaux') + ')'); });
    if (hs.some((g, i) => g.getAttribute('data-cand') !== 'm' + i)) out.push('ordre des zones');
    if (gs.some((g, i) => { const c = g.querySelector('.gfig-cr'); return !c || !hs[i] || c.getAttribute('cx') !== hs[i].getAttribute('cx') || c.getAttribute('cy') !== hs[i].getAttribute('cy'); })) out.push('ordre des anneaux (position ≠ rang)');
    h.$$('#grun *').forEach(el => [...el.attributes].forEach(a => {
      if (a.name === 'title') out.push('title');
      if (/^data-/.test(a.name) && !ALLOWED_DATA.has(a.name)) out.push('attribut ' + a.name);
      if (/valab|bonne|correct|answer|solution|\bgood\b|\btrue\b|\bok\b|\bsol\b/i.test(a.name + '=' + a.value)) out.push('valeur suspecte ' + a.name + '=' + a.value);
    }));
    if (/\d/.test(h.$('#gfigwrap svg').getAttribute('aria-label'))) out.push('chiffre dans l’aria-label de la figure');
    const txt = h.$('#grun').textContent;
    if (/valable|bonne r|bonnes r|nombre de bon|\bsolution\b/i.test(txt)) out.push('texte révélateur');
    if (h.$('#gfigwrap .gfig-sol, #gfigwrap .gfig-solr')) out.push('solution dessinée avant la fin');
    return out;
  }

  /* ---------- API, source, version ---------- */
  let h = await mk(); let T = h.t;
  check('GEO_LIVE = les 5 ateliers, pla en dernier', J(T.GEO_LIVE) === '["pts","dds","par","bis","pla"]', J(T.GEO_LIVE));
  { const src = rd('geoscreen.js'), app = rd('app.js'), fig = rd('geofig.js');
    check('routeur : #/geo/pla connu (route et mode concentré)', /geo\\\/\(pts\|dds\|par\|bis\|pla\)/.test(app) && (app.match(/pts\|dds\|par\|bis\|pla/g) || []).length === 2);
    check('le toucher passe par figTouch, jamais par e.target', /figTouch\(q\.fig/.test(src) && !/e\.target\.(dataset|getAttribute)\([^)]*(cand|obj)/.test(src));
    check('l\'écran passe la clé de la question précédente à genQ (4e argument)', /genQ\(fam, p, undefined, carry\.key\)/.test(src) && /key: q\.key/.test(src));
    check('version 3.46.2 : core.js l.4 et sw.js l.1', /^const APP_VERSION = '3\.46\.2'/.test(rd('core.js').split('\n')[3]) && /^const VERSION = '3\.46\.2'/.test(rd('sw.js').split('\n')[0]));
    check('plus aucune mention 3.44.3 comme version courante (core.js, sw.js)', !/APP_VERSION = '3\.44/.test(rd('core.js')) && !/VERSION = '3\.44/.test(rd('sw.js')));
    check('geofig : zones de repères déclaratives (data-cand) en pointer-events:none, figHit gère les repères', /gfig-hitc/.test(fig) && /\.gfig-hitc \{[^}]*pointer-events: none/.test(css)); }
  { const iCalc = css.indexOf('Atelier de calcul : hub'), iCand = css.indexOf('.gfig-cr {');
    check('styles.css : règles des repères avant le bloc « Atelier de calcul » (qui reste après 80 %)', iCand > 0 && iCand < iCalc && iCalc / css.length > 0.8, iCand + ' / ' + iCalc + ' / ' + css.length); }

  /* ---------- hub ---------- */
  await h.go('#/geo');
  let cards = h.$$('#app .geo-card');
  check('hub : cinq cartes, pla en dernier', J(cards.map(c => c.dataset.fam)) === '["pts","dds","par","bis","pla"]', J(cards.map(c => c.dataset.fam)));
  { const c = cards[4];
    check('hub : carte pla : nom, icône, palier 1 sur 4, série 0 / 6, Commencer', /Placer un point sur une droite/.test(c.textContent) && /🔘/.test(c.textContent) && !/🎯/.test(c.textContent) && /Palier 1 sur 4/.test(c.textContent) && /0 \/ 6/.test(c.textContent) && !!c.querySelector('a.btn[href="#/geo/pla"]'));
    check('hub : pla : quatre pastilles de paliers cliquables vers #/geo/pla/1..4, description non vide', [1, 2, 3, 4].every(i => !!c.querySelector('a[href="#/geo/pla/' + i + '"]')) && c.querySelector('.pdesc').textContent.length > 8);
    const lab = [1, 2, 3, 4].map(i => c.querySelector('a[href="#/geo/pla/' + i + '"]').getAttribute('aria-label'));
    check('hub : pla : le nom accessible d\'un palier commence par le texte visible et le décrit (WCAG 2.5.3), 4 libellés distincts', lab.every((l, i) => l.indexOf('P' + (i + 1)) === 0 && l.length > 30) && new Set(lab).size === 4, J(lab));
    check('hub : les 4 descriptions de palier de pla sont distinctes et non vides', new Set(lab.map(l => l.split(' : ').slice(-1)[0])).size === 4 && lab.every(l => l.split(' : ').slice(-1)[0].length > 12), J(lab)); }
  check('hub : l\'introduction mentionne la droite à repères et les 5 ateliers restent des cartes', /sur une droite/.test(h.$('.atl-intro').textContent));
  noErr(h, 'hub');

  /* ---------- tuile d'accueil : 5 ateliers ---------- */
  const tileSub = async st => { const hh = await mk(st); await hh.go('#/'); const t = hh.$('#app a.atelier-tile[href="#/geo"]'); return { s: hh.t.geoTileSub(), txt: t ? t.textContent : '', err: hh.errors.length }; };
  { const M = n => ({ p: 4, m: true, r: [], done: n });
    let r = await tileSub(base());
    check('tuile : sans activité → « Commence ici »', r.s === 'Commence ici', r.s);
    r = await tileSub(geoSt({ pts: { p: 3, r: [], done: 9 }, dds: { p: 3, r: [], done: 9 }, par: { p: 3, r: [], done: 9 }, bis: { p: 3, r: [], done: 9 } }));
    check('tuile : quatre ateliers au palier 3, pla jamais commencé → « Prochain : Sur une droite P1 »', r.s === 'Prochain : Sur une droite P1' && /Prochain : Sur une droite P1/.test(r.txt), r.s);
    r = await tileSub(geoSt({ pts: M(30), dds: M(30), par: M(30), bis: M(30), pla: { p: 3, r: [1], done: 20 } }));
    check('tuile : quatre ateliers maîtrisés, pla au palier 3 → « Prochain : Sur une droite P3 »', r.s === 'Prochain : Sur une droite P3', r.s);
    r = await tileSub(geoSt({ pts: M(30), dds: M(30), par: M(30), bis: M(30), pla: M(30) }));
    check('tuile : les 5 maîtrisés → « Maîtrisé ✔ »', r.s === 'Maîtrisé ✔', r.s);
    r = await tileSub(geoSt({ pts: { p: 2, r: [], done: 6 }, dds: { p: 2, r: [], done: 6 }, par: { p: 2, r: [], done: 6 }, bis: { p: 2, r: [], done: 6 }, pla: { p: 2, r: [], done: 6 } }));
    check('tuile : ex æquo des 5 → le premier du hub (Points)', r.s === 'Prochain : Points P2', r.s);
    r = await tileSub(geoSt({ pla: { p: 2, r: [1], done: 3 } }));
    check('tuile : seul pla commencé → pla compte (pas « Commence ici ») : « Prochain : Points P1 »', r.s === 'Prochain : Points P1', r.s); }

  /* ---------- routes ---------- */
  h = await mk(); T = h.t;
  for (const [hash, p] of [['#/geo/pla', 1], ['#/geo/pla/3', 3], ['#/geo/pla/4', 4]]) {
    await h.go(hash); await h.wait(30);
    check('route ' + hash + ' : écran de question pla (pas de redirection), mode concentré', h.w.location.hash === hash && !!cur(h) && cur(h).fam === 'pla' && cur(h).p === p && !!h.$('#grun') && h.w.document.body.classList.contains('focus'), h.w.location.hash);
  }
  for (const hash of ['#/geo/pla/0', '#/geo/pla/5', '#/geo/pla/9']) {
    await h.go(hash); await h.wait(30);
    check('route ' + hash + ' → hub (palier hors 1..4)', h.w.location.hash === '#/geo' && h.$$('#app .geo-card').length === 5 && !cur(h), h.w.location.hash);
  }
  await h.go('#/geo/pla'); await h.go('#/geo'); check('retour au hub : plus de question, clavier libéré', !cur(h) && h.kd.size === 0);
  noErr(h, 'routes');

  /* ---------- structure et DOM sans fuite, paliers 1 à 4 ---------- */
  const kinds = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const p of [1, 2, 3, 4]) {
    h = await mk(null, 500 + p);
    let nbad = 0, nq = 0, nOrder = 0, ctl = 0;
    for (let n = 0; n < 14; n++) {
      await startPla(h, p); const q = cur(h).q; nq++; kinds[p]++;
      if (n === 0) {
        check('P' + p + ' : tap-mark, titre, chip, figure SVG, aucun champ éditable ni viseur', q.mode === 'tap-mark' && new RegExp('Point sur une droite · palier ' + p).test(h.$('#app .atl-title').textContent) && (p === 1 ? /Question 1 \/ 6/ : /Essai libre · 1 \/ 6/).test(h.$('#app .atl-series').textContent) && !!h.$('#gfigwrap svg.gfig') && h.$$('#app input, #app textarea, #app select, #app [contenteditable]').length === 0 && !h.$('#gcur') && !h.$('.garrow'));
        check('P' + p + ' : Valider désactivé, deux boutons de navigation entre repères, groupe nommé, consigne focalisable', h.$('#gok').disabled && h.$$('.gobjnav').length === 2 && /marque/i.test(h.$('.gobjs').getAttribute('aria-label')) && /Marque/.test(h.$$('.gobjnav')[1].getAttribute('aria-label')) && h.$('#gprompt').getAttribute('tabindex') === '-1');
        check('P' + p + ' : #gmsg et #glive en role=status', h.$('#gmsg').getAttribute('role') === 'status' && h.$('#glive').getAttribute('role') === 'status');
        check('P' + p + ' : l\'aria-label de la figure ne donne que le contexte (lettres des points), sans chiffre', /^Droite portant des marques\. Points : A, B/.test(h.$('#gfigwrap svg').getAttribute('aria-label')) && !/\d/.test(h.$('#gfigwrap svg').getAttribute('aria-label')), h.$('#gfigwrap svg').getAttribute('aria-label'));
        check('P' + p + ' : une zone tactile de 44 unités de large au moins par repère (déclarative), boutons de navigation en dessous', h.$$('#gfigwrap .gfig-hitc').length === q.fig.cands.length && h.$$('#gfigwrap .gfig-hitc').every(c => Number(c.getAttribute('r')) * 2 >= 44));
        check('P' + p + ' : A et B sont rendus avec leur lettre comme les autres repères (anneau + point + lettre)', ['A', 'B'].every(L => [...h.$$('#gfigwrap .gfig-lbl')].some(t => t.textContent === L)) && h.$$('#gfigwrap .gfig-pt').length === q.fig.points.length);
      }
      const L = leaks(h); if (L.length) { nbad++; if (nbad < 3) console.log('   fuite P' + p + ' : ' + L.join(' | ')); }
      const ids = h.$$('#gfigwrap .gfig-cand').length; if (ids === q.fig.cands.length && q.fig.cands.length >= 5 && q.fig.cands.length <= 9) nOrder++;
      /* contrôle positif (une fois par palier) : une fuite injectée est détectée */
      if (n === 0) {
        const gs = h.$$('#gfigwrap .gfig-cand'), hs = h.$$('#gfigwrap .gfig-hitc'), vi = parseInt(q.answer[0].slice(1), 10), g = gs[vi];
        const probe = (name, f, undo) => { f(); const l = leaks(h); undo(); if (l.length) ctl++; else console.log('   contrôle positif manqué : ' + name); return l.length > 0; };
        const parent = g.parentNode, moved = vi > 0 ? g : gs[1], movedNext = moved.nextSibling;
        probe('data-attribut sur un anneau valable', () => g.setAttribute('data-v', '1'), () => g.removeAttribute('data-v'));
        probe('classe sur un anneau valable', () => g.classList.add('good'), () => g.classList.remove('good'));
        probe('aria-label sur une zone valable', () => hs[vi].setAttribute('aria-label', 'repère'), () => hs[vi].removeAttribute('aria-label'));
        probe('rayon différent', () => g.querySelector('circle').setAttribute('r', '8'), () => g.querySelector('circle').setAttribute('r', '7'));
        probe('title dans un anneau valable', () => g.setAttribute('title', 'x'), () => g.removeAttribute('title'));
        probe('mot « valable » dans le texte', () => { const s = h.w.document.createElement('span'); s.id = 'zz'; s.textContent = 'repère valable'; h.$('#gprompt').appendChild(s); }, () => h.$('#zz').remove());
        probe('ordre : repère valable déplacé en tête', () => parent.insertBefore(moved, gs[0] === moved ? gs[1] : gs[0]), () => parent.insertBefore(moved, movedNext));
        probe('solution dessinée avant la fin', () => { const c = h.w.document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('class', 'gfig-sol gfig-solr'); h.$('#gfigwrap svg').appendChild(c); }, () => h.$('#gfigwrap .gfig-solr').remove());
        check('P' + p + ' : après annulation des injections, le détecteur ne signale plus rien', leaks(h).length === 0, J(leaks(h)));
      }
    }
    check('P' + p + ' : 14 questions, DOM sans fuite (anneaux et zones identiques, mêmes attributs, ordre des ids, aucun mot révélateur)', nbad === 0 && nq === 14, nbad + ' fuites');
    check('P' + p + ' : le détecteur de fuite a un contrôle positif (8 injections toutes détectées)', ctl === 8, ctl + ' / 8');
    check('P' + p + ' : 5 à 9 repères dessinés à chaque question', nOrder === 14, nOrder);
    noErr(h, 'structure P' + p);
  }

  /* ---------- toucher : la marque la plus proche gagne toujours ; plus loin que FIG_HIT.cand : rien ; « M » sur la marque choisie ---------- */
  for (const p of [1, 2, 3, 4]) {
    h = await mk(null, 90 + p); await startPla(h, p);
    const q = cur(h).q, L = lay(h), cs = q.fig.cands, step = L.u; // pas des marques : 1 unité
    touchPx(h, 3, 3);
    check('P' + p + ' toucher loin de la droite (coin) → rien de choisi, message neutre, aucun essai', cur(h).tries === 0 && cur(h).sel.length === 0 && /Rien n’est touché/.test(msgTxt(h)) && h.$('#gok').disabled, msgTxt(h));
    check('P' + p + ' : avant tout choix, aucun « M » dans la figure (rien à lire sur la réponse)', h.$$('#gfigwrap .gfig-cm').length === 0 && !/\bM\b/.test(h.$('#gfigwrap svg').textContent));
    const far = cs[2]; touchPx(h, L.X(far.x) + 3, L.Y(far.y) + 40);
    check('P' + p + ' toucher à 40 px de la droite (au-delà de FIG_HIT.cand = 30) → aucune marque, aucun essai', cur(h).tries === 0 && cur(h).sel.length === 0, J(cur(h).sel));
    touchPx(h, L.X(far.x) + 3, L.Y(far.y) + 25);
    check('P' + p + ' toucher à 25 px au-dessous de la droite (dans la zone) → la marque la plus proche est choisie', J(cur(h).sel) === J([far.id]), J(cur(h).sel));
    let all = true; for (let i = 0; i < cs.length - 1; i++) { // entre deux marques, jamais de zone morte : on choisit l'une des deux (la plus proche ; au milieu exact, la première)
      cur(h).sel.length && click(h, '.gobjnav[data-d="1"]'); touchPx(h, L.X(cs[i].x) + (L.X(cs[i + 1].x) - L.X(cs[i].x)) * .3, L.Y(cs[i].y) + (L.Y(cs[i + 1].y) - L.Y(cs[i].y)) * .3);
      all = all && J(cur(h).sel) === J([cs[i].id]);
      touchPx(h, L.X(cs[i].x) + (L.X(cs[i + 1].x) - L.X(cs[i].x)) * .7, L.Y(cs[i].y) + (L.Y(cs[i + 1].y) - L.Y(cs[i].y)) * .7);
      all = all && J(cur(h).sel) === J([cs[i + 1].id]);
      touchPx(h, (L.X(cs[i].x) + L.X(cs[i + 1].x)) / 2, (L.Y(cs[i].y) + L.Y(cs[i + 1].y)) / 2);
      all = all && cur(h).sel.length === 1 && [cs[i].id, cs[i + 1].id].includes(cur(h).sel[0]);
    }
    check('P' + p + ' : entre deux marques voisines (30 %, 70 %, milieu exact) un toucher choisit toujours une marque, la plus proche : aucune zone morte', all && cur(h).tries === 0);
    touchPx(h, L.X(far.x) + 3, L.Y(far.y) + 2);
    check('P' + p + ' toucher à 3 px d\'une marque → cette marque est choisie (anneau plein + halo + « M »), Valider actif, aucun essai, annonce par la position', J(cur(h).sel) === J([far.id]) && /^Marque 3 sur \d/.test(msgTxt(h)) && !!h.$('#gfigwrap .gfig-cand.sel .gfig-chalo') && !h.$('#gok').disabled && cur(h).tries === 0, msgTxt(h));
    { const ms = h.$$('#gfigwrap .gfig-cm'), g = h.$('#gfigwrap .gfig-cand.sel'), m = ms[0];
      check('P' + p + ' : un seul « M », dans le groupe de la marque choisie, centré sur elle, avec la couleur de sélection (classe gfig-cm)', ms.length === 1 && m.textContent === 'M' && g.contains(m) && m.getAttribute('x') === g.querySelector('.gfig-cr').getAttribute('cx') && m.getAttribute('class') === 'gfig-cm');
      const pt = q.fig.points.find(o => o.x === far.x && o.y === far.y), lab = pt && [...h.$$('#gfigwrap .gfig-lbl')].find(t => t.textContent === pt.label), cy = Number(g.querySelector('.gfig-cr').getAttribute('cy'));
      check('P' + p + ' : le « M » ne chevauche pas la lettre du point posé sur cette marque (côté opposé à la lettre, à 25 unités de la marque)', Math.abs(Number(m.getAttribute('y')) - cy) === 25 && (!lab || (Number(lab.getAttribute('y')) - cy) * (Number(m.getAttribute('y')) - cy) < 0 || Math.abs(Number(lab.getAttribute('x')) - Number(m.getAttribute('x'))) >= 10), pt ? pt.label : ''); }
    check('P' + p + ' : le « M » suit la sélection (un seul M à la fois, aucun après la fin de la question)', (() => { click(h, '.gobjnav[data-d="1"]'); return h.$$('#gfigwrap .gfig-cm').length === 1; })());
    { const step2 = step; check('P' + p + ' : pas des marques ≥ 36 px à 390 px (svg de 348 px) et ≥ 28,5 px à 320 px (278 px)', step2 * 348 / 358 >= 36 && step2 * 278 / 358 >= 28.5, step2 + ' vb'); }
    check('P' + p + ' : figure cadrée sur la droite (viewBox de hauteur ≤ 140 pour une droite horizontale)', (() => { const vb = h.$('#gfigwrap svg').getAttribute('viewBox').split(' ').map(Number); return vb[3] <= 140 && vb[3] >= 60; })(), h.$('#gfigwrap svg').getAttribute('viewBox'));
    check('P' + p + ' : un seul repère sélectionné à la fois (toucher un autre déplace la sélection)', pick(h, cs[0].id) && h.$$('#gfigwrap .gfig-cand.sel').length === 1 && J(cur(h).sel) === J([cs[0].id]));
    check('P' + p + ' : la sélection ne dit rien de la validité (même annonce pour un repère valable et un non valable, hors position et lettre)', (() => { const norm = s => s.replace(/\d+/g, 'N').replace(/, point [A-D]/, ''); pick(h, goodIds(h)[0]); const a = norm(msgTxt(h)); pick(h, badIds(h)[0]); return a === norm(msgTxt(h)); })(), msgTxt(h));
    noErr(h, 'toucher P' + p);
  }

  /* ---------- clavier ---------- */
  h = await mk(null, 77); await startPla(h, 2);
  { const n = cur(h).q.fig.cands.length;
    key(h, 'ArrowRight'); check('flèche droite sans sélection → premier repère (m0), annonce', J(cur(h).sel) === '["m0"]' && /^Marque 1 sur /.test(msgTxt(h)) && !h.$('#gok').disabled, J(cur(h).sel));
    key(h, 'ArrowRight'); key(h, 'ArrowDown'); check('flèches droite / bas : repère suivant', J(cur(h).sel) === '["m2"]');
    key(h, 'ArrowLeft'); key(h, 'ArrowUp'); key(h, 'ArrowUp'); check('flèches gauche / haut : repère précédent, boucle sur le dernier', J(cur(h).sel) === J(['m' + (n - 1)]), J(cur(h).sel));
    click(h, '.gobjnav[data-d="1"]'); check('bouton Repère suivant : boucle sur m0', J(cur(h).sel) === '["m0"]');
    click(h, '.gobjnav[data-d="-1"]'); check('bouton Repère précédent', J(cur(h).sel) === J(['m' + (n - 1)]));
    check('la sélection au clavier est dessinée (anneau plein + halo) et un seul repère est sélectionné', h.$$('#gfigwrap .gfig-cand.sel').length === 1);
    const tries0 = cur(h).tries; key(h, 'Enter'); check('Entrée valide le repère choisi (un essai)', cur(h).tries === tries0 + 1 || cur(h).finished, cur(h).tries);
    noErr(h, 'clavier'); }
  h = await mk(null, 78); await startPla(h, 1);
  key(h, 'Enter'); check('Entrée sans repère choisi : message, aucun essai', cur(h).tries === 0 && /Choisis d’abord une marque/.test(msgTxt(h)), msgTxt(h));
  key(h, 'ArrowLeft'); check('flèche gauche sans sélection → dernier repère', cur(h).sel[0] === 'm' + (cur(h).q.fig.cands.length - 1));
  { pick(h, cur(h).q.fig.cands.map(m => m.id)[0]); keyOn(h, h.$('#gok'), 'Enter'); check('Entrée sur le bouton Valider : clic natif seul (le gestionnaire clavier ne valide pas en double)', cur(h).tries === 0); }

  /* ---------- essais : bonne réponse, deuxième essai, échec ---------- */
  for (const p of [1, 2, 3, 4]) {
    h = await mk(null, 300 + p); await startPla(h, p); let q = cur(h).q;
    check('P' + p + ' juste du premier coup : fin, « Bien joué », série 1 / 6, une seule question comptée', playQ(h, 'first') && cur(h).finished && /Bien joué/.test(h.$('#gsum h2').textContent) && J(rs(h, p)) === '[1]' && h.t.geoState('pla').done === 1 && !!h.$('#gnext'));
    check('P' + p + ' : bonne réponse → pas de solution dessinée', !h.$('#gfigwrap .gfig-sol') && !!h.$('#gsum[data-result="ok"]'));
    await startPla(h, p); q = cur(h).q;
    check('P' + p + ' premier essai faux : message nommé du moteur + « Essaie encore », croix sur le repère fautif, sélection levée, aucune fuite de lettre ni de chiffre', (() => { const b = badIds(h)[0]; if (!pick(h, b)) return false; click(h, '#gok'); const m = msgTxt(h), r = h.t.checkQ(q, b); return cur(h).tries === 1 && !cur(h).finished && m.indexOf(r.msg) === 0 && /Essaie encore/.test(m) && cur(h).sel.length === 0 && h.$$('#gfigwrap .gfig-cand.ko').length === 1 && !/[0-9]|\b[A-D]\b/.test(r.msg) && h.$('#gok').disabled; })(), msgTxt(h));
    check('P' + p + ' : le même repère refusé de nouveau → « déjà essayé », pas de second essai', (() => { const b = badIds(h)[0]; tapMark(h, b); const a = /déjà essayé/.test(msgTxt(h)) && cur(h).tries === 1; return a; })(), msgTxt(h));
    check('P' + p + ' deuxième essai juste : fin, « Juste, mais au deuxième essai », compté comme une erreur (r [1,0]), done 2, pas de solution dessinée', (() => { const g = goodIds(h)[0]; pick(h, g); click(h, '#gok'); return cur(h).finished && /deuxième essai/.test(h.$('#gsum h2').textContent) && J(rs(h, p)) === '[1,0]' && h.t.geoState('pla').done === 2 && !h.$('#gfigwrap .gfig-sol'); })());
    await startPla(h, p); q = cur(h).q;
    check('P' + p + ' deux échecs : solution entourée (un anneau en tirets par repère valable, pas un de plus), explication, une seule question comptée', (() => { answer(h, false, 0); answer(h, false, 1); const rings = h.$$('#gfigwrap .gfig-solr').length, dots = h.$$('#gfigwrap .gfig-sold2').length; return cur(h).finished && !!h.$('#gsum[data-result="ko"]') && rings === q.answer.length && dots === q.answer.length && /À retenir/.test(h.$('#gsum').textContent) && J(rs(h, p)) === '[1,0,0]' && h.t.geoState('pla').done === 3; })(), J(h.t.geoState('pla')));
    check('P' + p + ' : la solution encadre exactement les repères valables (positions des anneaux = positions de answer)', (() => { const L = lay(h), ex = q.answer.map(id => { const m = q.fig.cands.find(c => c.id === id); return Math.round(L.X(m.x) * 100) / 100 + ',' + Math.round(L.Y(m.y) * 100) / 100; }).sort(); const got = h.$$('#gfigwrap .gfig-solr').map(c => Math.round(Number(c.getAttribute('cx')) * 100) / 100 + ',' + Math.round(Number(c.getAttribute('cy')) * 100) / 100).sort(); return J(ex) === J(got); })());
    check('P' + p + ' : après la fin, toucher la figure ou une flèche ne change rien (aucun second compte)', (() => { const d = h.t.geoState('pla').done; tapMark(h, 'm1'); key(h, 'ArrowRight'); key(h, 'Enter'); return h.t.geoState('pla').done === d; })());
    noErr(h, 'essais P' + p);
  }

  /* ---------- double validation ---------- */
  h = await mk(null, 401); await startPla(h, 1);
  { pick(h, badIds(h)[0]); const b = h.$('#gok'); b.click(); b.click(); b.click();
    check('triple clic sur Valider : un seul essai consommé', cur(h).tries === 1 && !cur(h).finished, cur(h).tries);
    pick(h, goodIds(h)[0]); const ok = h.$('#gok'); ok.click(); ok.click();
    check('double clic sur Valider avec la bonne réponse : une seule question comptée (done 1, r [0])', h.t.geoState('pla').done === 1 && J(h.t.geoState('pla').r) === '[0]', J(h.t.geoState('pla'))); }
  h = await mk(null, 402); await startPla(h, 1);
  { pick(h, goodIds(h)[0]); const ok = h.$('#gok'); ok.click(); ok.click(); key(h, 'Enter'); key(h, 'Enter');
    check('bonne réponse puis Entrée répétée : done 1 seulement', h.t.geoState('pla').done === 1 && J(h.t.geoState('pla').r) === '[1]'); }

  /* ---------- plusieurs bonnes réponses : toutes acceptées ---------- */
  { let multi = 0, okAll = true;
    for (let n = 0; n < 40 && multi < 4; n++) {
      h = await mk(null, 600 + n); await startPla(h, 1); const ids = goodIds(h);
      if (ids.length < 2) continue; multi++;
      const last = ids[ids.length - 1]; pick(h, last); click(h, '#gok'); if (!(cur(h).finished && /Bien joué/.test(h.$('#gsum h2').textContent))) okAll = false;
    }
    check('P1 : question à plusieurs bonnes réponses : le dernier repère valable est accepté du premier coup (4 cas)', multi === 4 && okAll, multi); }

  /* ---------- série de 6 : passage, anti-répétition (clé transmise), récapitulatif ---------- */
  h = await mk(null, 7001);
  { await startPla(h, undefined); const seq = [];
    for (let n = 0; n < 6; n++) { seq.push(cur(h).q.key); playQ(h, 'first'); if (n < 5) click(h, '#gnext'); }
    check('série de 6 réussie du premier coup : récapitulatif « Palier 2 débloqué », état p 2, r [], done 6', /Palier 2 débloqué/.test(h.$('#grecap').textContent) && h.t.geoState('pla').p === 2 && J(h.t.geoState('pla').r) === '[]' && h.t.geoState('pla').done === 6, J(h.t.geoState('pla')));
    check('récapitulatif : boutons « Continuer au palier 2 » et retour à l\'Atelier', /Continuer au palier 2/.test(h.$('#gagain').textContent) && !!h.$('#grecap a[href="#/geo"]'));
    check('anti-répétition : jamais deux questions de même clé d\'affilée dans la série', seq.every((k, i) => i === 0 || k !== seq[i - 1]), J(seq));
    click(h, '#gagain');
    check('« Continuer » : question du palier 2 en série', !!cur(h) && cur(h).p === 2 && cur(h).series === true);
    check('l\'écran n\'ajoute aucun état aux autres ateliers : genQ pts ignore avoid', (() => { const a = h.t.genQ('pts', 1, lcg(5), 'x'), b = h.t.genQ('pts', 1, lcg(5)); return J(a) === J(b); })());
    noErr(h, 'série'); }
  /* La clé de la question précédente est bien transmise à genQ : le hasard est REJOUÉ (la question suivante tire d'abord exactement les mêmes nombres que la précédente,
     donc, sans `avoid`, elle serait identique) ; avec la clé, elle doit différer. Contrôle : le même rejeu sans `avoid`, hors écran, redonne bien la même clé. */
  for (const p of [1, 3]) {
    let controls = 0, differs = 0; const K = 8;
    for (let t = 0; t < K; t++) {
      h = await mk(null, 9100 + 10 * p + t); const st = { rec: [], replay: null, base: lcg(31 * p + 7 + t) };
      h.w.Math.random = () => { const v = st.replay && st.replay.length ? st.replay.shift() : st.base(); st.rec.push(v); return v; };
      await h.go('#/geo'); st.rec = []; await h.go('#/geo/pla/' + p); // rec : les tirages à partir de la génération de la première question
      const k0 = cur(h).q.key; playQ(h, 'first');
      const replay = st.rec.slice(), r = replay.slice(), ctl = h.t.genQ('pla', p, () => r.length ? r.shift() : 0.5); // sans avoid, le même hasard redonne la même question
      if (ctl.key === k0) controls++;
      st.replay = replay.slice(); click(h, '#gnext');
      if (cur(h).q.key !== k0) differs++;
      noErr(h, 'rejeu hasard P' + p);
    }
    check('P' + p + ' : le hasard rejoué redonnerait la même question sans avoid (contrôle positif, ' + K + ' / ' + K + ')', controls === K, controls + ' / ' + K);
    check('P' + p + ' : avec la clé transmise par l\'écran, la question suivante diffère de la précédente (' + K + ' / ' + K + ')', differs === K, differs + ' / ' + K);
  }
  h = await mk(null, 7002);
  { await startPla(h, undefined);
    for (let n = 0; n < 6; n++) { playQ(h, n < 3 ? 'fail' : 'first'); if (n < 5) click(h, '#gnext'); }
    check('série ratée (3 sur 6) : « Série terminée : 3 sur 6 », on recommence ce palier (p 1, r [])', /Série terminée : 3 sur 6/.test(h.$('#grecap').textContent) && h.t.geoState('pla').p === 1 && J(h.t.geoState('pla').r) === '[]' && /Rejouer/.test(h.$('#gagain').textContent)); }
  h = await mk(null, 7003);
  { await startPla(h, undefined);
    for (let n = 0; n < 6; n++) { playQ(h, n === 2 ? 'second' : 'first'); if (n < 5) click(h, '#gnext'); }
    check('série 5 sur 6 (un deuxième essai) : passage au palier 2', h.t.geoState('pla').p === 2 && /Palier 2 débloqué/.test(h.$('#grecap').textContent)); }

  /* ---------- quitter, essai libre, rejeu ---------- */
  h = await mk(null, 8001); await startPla(h, 1);
  { answer(h, false, 0); const d = h.t.geoState('pla').done; click(h, '.quit'); await h.wait(40);
    check('quitter en cours de question : rien n\'est compté, retour au hub, clavier libéré', h.w.location.hash === '#/geo' && h.t.geoState('pla').done === d && d === 0 && !cur(h) && h.kd.size === 0, h.w.location.hash + ' ' + d); }
  h = await mk(null, 8002); await startPla(h, 3);
  { check('essai libre (palier 3 pour un élève au palier 1) : chip « Essai libre », jouable', /Essai libre · 1 \/ 6/.test(h.$('#app .atl-series').textContent) && cur(h).series === false);
    playQ(h, 'first'); const s = h.t.geoState('pla');
    check('essai libre réussi du premier coup : p inchangé (1), t = { p: 3, r: [1] }, r vide', s.p === 1 && J(s.t) === J({ p: 3, r: [1] }) && J(s.r) === '[]', J(s)); }
  h = await mk(geoSt({ pla: { p: 3, r: [1, 0], done: 9 } }), 8003); await startPla(h, 1);
  { check('rejeu d\'un palier inférieur : chip « Rejeu »', /Rejeu · 1 \/ 6/.test(h.$('#app .atl-series').textContent));
    playQ(h, 'first'); const s = h.t.geoState('pla');
    check('rejeu : la série et le palier ne bougent pas, done avance', s.p === 3 && J(s.r) === '[1,0]' && s.done === 10, J(s)); }

  /* ---------- sauvegarde 3.44.3 sans pla ---------- */
  h = await mk(geoSt({ pts: { p: 2, r: [1], done: 4 } }), 8100); await h.go('#/geo');
  check('sauvegarde 3.44.3 (sans la clé pla) : hub à 5 cartes, pla à Palier 1, aucune erreur, db inchangé tant que rien n\'est joué', h.$$('#app .geo-card').length === 5 && /Palier 1 sur 4/.test(h.$('.geo-card[data-fam="pla"]').textContent) && h.t.db.activity.geo.pla === undefined && h.errors.length === 0);

  /* ---------- non-régression : rendu de pts / dds / par / bis inchangé octet pour octet (empreintes du code de BASE d58d526) ---------- */
  { const T2 = (await mk(null, 1)).t, sha = x => crypto.createHash('sha256').update(x).digest('hex');
    const fh = crypto.createHash('sha256'); let nf = 0;
    for (const fam of ['pts', 'dds', 'par', 'bis']) for (let p = 1; p <= 4; p++) for (let seed = 1; seed <= 12; seed++) {
      const q = T2.genQ(fam, p, lcg(seed * 97 + p)), ids = (q.fig.angles ? q.fig.angles[0].rays : q.fig.objs).map(o => o.id);
      for (const ui of [{}, { width: 300 }, { sel: ids.slice(0, 1) }, { cursor: { x: 1, y: 1 }, cursorLabel: true }, { reveal: q.sol, sel: [] }]) { fh.update(T2.figSvg(q.fig, ui)); nf++; }
    }
    const fhex = fh.digest('hex');
    check('figSvg de pts, dds, par, bis (960 rendus : 4 familles × 4 paliers × 12 tirages × 5 variantes) : empreinte identique à celle du code de BASE', nf === 960 && fhex === '3237c349612ff6a0793fcfeb4159fe32f0f61a85e9f6c91ed176ca1c579591cd', fhex);
    const hh = await mk(null, 1), sc = crypto.createHash('sha256'); let m = 0;
    for (const fam of ['pts', 'dds', 'par', 'bis']) for (let p = 1; p <= 4; p++) { hh.w.Math.random = lcg(1000 + p * 7 + fam.length); await hh.go('#/geo'); await hh.go('#/geo/' + fam + '/' + p); sc.update(hh.$('#app').innerHTML); m++; }
    const shex = sc.digest('hex');
    check('écran de question de pts, dds, par, bis (16 pages) : DOM identique à celui du code de BASE', m === 16 && shex === '4a978c6a70accdf62ada1c588e9d9f6d201d5b5569db74f2dc57657663920067', shex);
    await hh.go('#/geo'); const old = hh.$$('#app .geo-card').filter(c => c.dataset.fam !== 'pla').map(c => c.outerHTML).join('');
    check('hub : les 4 cartes existantes sont identiques à celles du code de BASE', sha(old) === '555f621fb59f659e3fc9c670153c823abf71e3ec64ef6de9ab30a26c2778e166'); }

  /* ---------- CSS : les états ne reposent pas sur la couleur seule ---------- */
  check('CSS : repère sélectionné = anneau plus gros + halo en tirets (forme) et teinte ; essayé = tirets + croix ; solution = anneau en tirets + point', /\.gfig-cand\.sel \.gfig-cr/.test(css) && /\.gfig-chalo/.test(css) && /\.gfig-cand\.ko \.gfig-cr \{[^}]*stroke-dasharray/.test(css) && /\.gfig-cx/.test(css));
  { const g = rd('geofig.js');
    check('geofig : sélection (r 10, trait 4, halo r 14 en tirets) et solution (anneau r 12,5 en tirets + point) par la forme', /r = on \? 10 : 7/.test(g) && /gfig-chalo[^`]*r="14"[^`]*stroke-dasharray/.test(g) && /gfig-solr[^`]*r="12.5"[^`]*stroke-dasharray/.test(g)); }
  /* contraste ≥ 3:1 (graphique porteur d'information) des anneaux : repère (--text), sélectionné (--g-sel = mélange warn / texte), essayé (--ko), solution (--g-sol), dans les 4 thèmes */
  { const blockOf = sel => { const i = css.indexOf('\n' + sel); return i < 0 ? '' : css.slice(i, css.indexOf('}', i)); };
    const vars = txt => Object.fromEntries([...txt.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map(m => [m[1], m[2]]));
    const di = css.indexOf('@media (prefers-color-scheme: dark)'), light = vars(blockOf(':root {')), dk = vars(css.slice(di, di + 700));
    const themes = { 'parchemin (clair)': light, 'parchemin (sombre)': Object.assign({}, light, dk), 'système': Object.assign({}, light, vars(blockOf('html[data-theme="systeme"] {'))), 'anime': Object.assign({}, light, vars(blockOf('html[data-theme="anime"] {'))) };
    const rgb = hx => [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16)), mix = (a, pct, b) => rgb(a).map((v, i) => v * pct / 100 + rgb(b)[i] * (100 - pct) / 100);
    const lum = c => { const l = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    check('CSS : --g-sel = mélange warn 72 % / texte (lu dans le CSS)', /--g-sel:\s*color-mix\(in srgb,\s*var\(--warn\)\s*72%,\s*var\(--text\)\)/.test(css));
    for (const [tn, v] of Object.entries(themes)) {
      const tok = { 'anneau de repère (--text)': rgb(v.text), 'repère sélectionné (--g-sel)': mix(v.warn, 72, v.text), 'repère essayé (--ko)': rgb(v.ko) };
      const worst = Object.entries(tok).map(([n, c]) => [n, ratio(c, rgb(v.card))]).sort((a, b) => a[1] - b[1])[0];
      check('contraste ≥ 3:1 des anneaux sur le fond de la figure : thème ' + tn + ' (pire cas ' + worst[0] + ' ' + worst[1].toFixed(1) + ':1)', worst[1] >= 3, J(v)); } }
  done();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
