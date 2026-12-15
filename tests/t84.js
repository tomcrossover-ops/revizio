/* Atelier de géométrie, lot 2 (3.43), tâche 5 : contrôle visuel et accessibilité des ateliers `par` et `bis`.
   - aucun défilement horizontal à 390 px : largeur des figures générées, colonnes des nouveaux contrôles, titres courts (une à deux lignes) ;
   - contrastes des nouveaux états (sélection d'un rayon ou d'une droite, étiquettes, grille, message, champ « ° », choix en mots, solution) dans les 4 thèmes
     + contre-épreuve Système en mode sombre : 4,5:1 pour le texte, 3:1 pour les éléments graphiques porteurs d'information ;
   - Valider atteignable à 667 px : figure bornée plus bas, champ et Valider côte à côte pour la mesure, choix en mots sur 2 lignes. */
const { make, check, done } = require('./harness');
const fs = require('fs'), vm = require('vm'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');

/* ---------- CSS : contrôles qui tiennent dans 390 px, Valider atteignable ---------- */
check('CSS : figure bornée à max(240px, 100svh − 410px) (la zone d\'actions ne masque jamais la figure, Valider reste à l\'écran à 667 px)', /\.geo-run \.gfig \{[^}]*max-height: max\(240px, calc\(100svh - 410px\)\)/.test(css));
check('CSS : mesure (bis) = champ et Valider côte à côte, colonnes minmax(0, 1fr), largeur ≤ 360', /\.geo-run \.gnumwrap \{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)[^}]*max-width: 360px/.test(css) && /\.geo-run \.gnumwrap #gok \{[^}]*grid-column: 2[^}]*grid-row: 2/.test(css) && /\.geo-run \.gnumwrap \.gnum \{[^}]*grid-column: 1[^}]*grid-row: 2/.test(css) && /\.geo-run \.gnumwrap \.gpad \{ grid-row: 3; \}/.test(css));
check('CSS : choix en mots (.gtxt) en corps de texte courant, pas en gros caractères espacés', /\.geo-run \.gchoice\.gtxt \{[^}]*font-size: 1\.05rem[^}]*letter-spacing: \.01em/.test(css));
{ const iw = css.indexOf('Atelier de calcul');
  check('CSS : nouveaux blocs avant « Atelier de calcul », qui reste au-delà de 80 % (t67)', iw > css.length * 0.8 && css.indexOf('.geo-run .gnumwrap') < iw && css.indexOf('.geo-run .gchoice.gtxt') < iw, iw + '/' + css.length); }
check('CSS : suffixe « ° » en --text (--muted donnait 4,46:1 en parchemin clair)', /\.geo-run \.gnum \.gfld \.sfx \{[^}]*color: var\(--text\)/.test(css));
check('CSS : « ° » du champ collé au nombre', /\.geo-run \.gnum \.gfld \.v \{[^}]*text-align: right/.test(css));

/* ---------- écran : titres courts, classes ---------- */
(async () => {
  const h = make({ store: { v: 2, settings: { name: 'T', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [], geo: {} } } });
  const lens = {}; let wordy = 0, notWordyOk = true, numWrap = 0, cho = 0;
  for (const [f, ps] of [['par', [1, 2, 3, 4]], ['bis', [1, 2, 3, 4]]]) for (const p of ps) for (let k = 0; k < 12; k++) {
    await h.go('#/geo'); await h.go('#/geo/' + f + '/' + p);
    const t = h.$('#app .atl-title').textContent.trim(); lens[f + p] = Math.max(lens[f + p] || 0, t.length);
    h.$$('#app .gchoice').forEach(b => { cho++; const lab = b.querySelector('.gl').textContent, w = lab.length > 3 && !/^[\[(][A-Z]{2}[\])]$/.test(lab); if (w) wordy++; if (w !== b.classList.contains('gtxt')) notWordyOk = false; });
    if (h.$('#app .gnum-fld') && h.$('#gpadwrap').classList.contains('gnumwrap')) numWrap++;
  }
  check('titre de question : ≤ 24 caractères (au plus 2 lignes à 390 px, y compris en capitales espacées du thème Système)', Object.values(lens).every(n => n <= 24), JSON.stringify(lens));
  check('titre de par : « Parallèles · palier n » (3 lignes avant correction)', /^Parallèles · palier \d$/.test((await (async () => { await h.go('#/geo'); await h.go('#/geo/par/4'); return h.$('#app .atl-title').textContent.trim(); })())));
  check('choix en mots de par et bis : classe gtxt (et seulement eux), rencontrés', cho > 0 && wordy > 0 && notWordyOk, cho + ' ' + wordy);
  check('mesure : le bloc de commandes porte gnumwrap (bis P3/P4)', numWrap > 0, String(numWrap));
  for (const f of ['pts', 'dds']) for (let p = 1; p <= 4; p++) for (let k = 0; k < 6; k++) { await h.go('#/geo'); await h.go('#/geo/' + f + '/' + p); if (h.$$('#app .gchoice.gtxt').length) notWordyOk = false; }
  check('pts et dds : aucun choix .gtxt (gros caractères du lot 1 conservés)', notWordyOk);

  /* ---------- figures générées : largeur ≤ 390, couleurs du thème seulement ---------- */
  const esc = /const esc = [^\n]+/.exec(rd('core.js'))[0];
  const api = vm.runInNewContext(esc + '\n' + rd('geo.js') + '\n' + rd('geofig.js') + '\n;({genQ, figSvg, FIG_W, FIG_WMAX})', {});
  let s = 12345; const rng = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let n = 0, wide = 0, hard = 0, noViewBox = 0;
  for (const f of ['par', 'bis']) for (let p = 1; p <= 4; p++) for (let i = 0; i < 60; i++) {
    const q = api.genQ(f, p, rng), ids = (q.fig.angles ? q.fig.angles[0].rays : q.fig.objs).map(o => o.id);
    for (const ui of [{ width: api.FIG_W }, { width: api.FIG_W, sel: ids.slice(0, 1) }, { width: api.FIG_W, reveal: q.sol }, { width: 999 }]) {
      const svg = api.figSvg(q.fig, ui); n++;
      const vb = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svg); if (!vb) noViewBox++; else if (+vb[1] > 390) wide++;
      const w = /<svg[^>]*\swidth="(\d+(?:\.\d+)?)"/.exec(svg); if (w && +w[1] > 390) wide++;
      if (/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(svg.replace(/&#\d+;/g, ''))) hard++;
    }
  }
  check('figures par et bis (' + n + ' rendus : repos, sélection, solution, largeur 999) : viewBox et largeur ≤ 390 px', n > 0 && noViewBox === 0 && wide === 0, noViewBox + ' / ' + wide);
  check('figures par et bis : aucune couleur en dur (tout vient des variables du thème)', hard === 0, String(hard));

  /* ---------- contraste ---------- */
  const hex = x => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(x).trim()); if (!m) return null; let t = m[1]; if (t.length === 3) t = t.replace(/./g, c => c + c); return [0, 2, 4].map(i => parseInt(t.slice(i, i + 2), 16)); };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + .05) / (lo + .05); };
  const mix = (a, pa, b) => a.map((v, i) => v * pa / 100 + b[i] * (100 - pa) / 100);
  const body = (src, start) => { const i = src.indexOf(start); if (i < 0) return ''; let d = 0, j = src.indexOf('{', i), k = j; for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) break; } return src.slice(j + 1, k); };
  const vars = txt => { const o = {}; (txt.match(/--[a-z-]+:\s*[^;]+;/g) || []).forEach(d => { const m = /^(--[a-z-]+):\s*([^;]+);$/.exec(d); o[m[1]] = m[2].trim(); }); return o; };
  const light = vars(body(css, ':root {')), dark = vars(body(body(css, '@media (prefers-color-scheme: dark)'), ':root'));
  const T = { 'parchemin-clair': Object.assign({}, light), 'parchemin-sombre': Object.assign({}, light, dark),
    anime: Object.assign({}, light, vars(body(css, 'html[data-theme="anime"] {'))), systeme: Object.assign({}, light, vars(body(css, 'html[data-theme="systeme"] {'))) };
  check('CSS : --g-sel = mélange warn 72 % / texte ; grille par = texte 35 % / carte ; message = warn 14 % / carte ; champ = primary 14 % / carte', /--g-sel: color-mix\(in srgb, var\(--warn\) 72%, var\(--text\)\)/.test(css) && /\.gfig-2 \.gfig-gl \{ stroke: color-mix\(in srgb, var\(--text\) 35%, var\(--card\)\)/.test(css) && /\.cmsg:not\(:empty\) \{[^}]*color-mix\(in srgb, var\(--warn\) 14%, var\(--card\)\)/.test(css) && /button\.gnum-fld \{[^}]*color-mix\(in srgb, var\(--primary\) 14%, var\(--card\)\)/.test(css));
  check('contre-épreuve du calcul : gris sur gris refusé', ratio(hex('#777'), hex('#888')) < 4.5);
  for (const [name, v] of Object.entries(T)) {
    const c = k => hex(v[k]), card = c('--card'), text = c('--text'), warn = c('--warn'), prim = c('--primary');
    const need = (label, fg, back, min) => { const r = ratio(fg, back); check('contraste ' + name + ' : ' + label + ' ≥ ' + min + ' (' + r.toFixed(2) + ')', r >= min); };
    const gSel = mix(warn, 72, text), gSol = mix(c('--ok'), 60, text), grid = mix(text, 35, card);
    need('par/bis : droite ou rayon sélectionné (--g-sel) sur la carte', gSel, card, 3);
    need('par/bis : droite ou rayon sélectionné face au quadrillage (le quadrillage, 2:1, est fixé par t82 : il porte la pente)', gSel, grid, 2);
    need('par : droites (--link) face au quadrillage', c('--link'), grid, 2);
    need('par : droites (--link) sur la carte', c('--link'), card, 4.5);
    need('par/bis : étiquettes (d) (e) (f), A B C, mesures (°) sur la carte', text, card, 4.5);
    need('par/bis : arcs, hachures, angle droit, codages (--text) sur la carte', text, card, 3);
    need('par : le quadrillage reste visible sur la carte (décoratif, 1,5:1 minimum ; 2:1 accepté en parchemin clair)', grid, card, 1.5);
    need('solution par/bis : trait (--g-sol) sur la carte', gSol, card, 4.5);
    need('solution par/bis : surlignage (--g-sol à 70 %) sur la carte', mix(gSol, 70, card), card, 3);
    need('message d\'erreur (--text) sur son fond', text, mix(warn, 14, card), 4.5);
    need('champ « ° » : nombre (--text) sur son fond', text, mix(prim, 14, card), 4.5);
    need('champ « ° » : suffixe du degré (--text) sur son fond', text, mix(prim, 14, card), 4.5);
    need('choix en mots : texte sur la carte', text, card, 4.5);
    need('choix en mots : texte au survol', text, mix(prim, 12, card), 4.5);
    need('choix en mots essayé (faux) : texte', text, mix(c('--ko'), 12, card), 4.5);
    need('choix : contour (--link) sur la carte', c('--link'), card, 3);
  }
  { const sysOwn = vars(body(css, 'html[data-theme="systeme"] {')), merged = Object.assign({}, light, dark, sysOwn), alone = T.systeme, keys = Object.keys(dark);
    check('Système en mode sombre : mêmes couleurs que Système seul (nouveaux états inclus)', keys.every(k => merged[k] === alone[k]));
    const card = hex(alone['--card']), text = hex(alone['--text']), warn = hex(alone['--warn']);
    check('Système en mode sombre : rayon sélectionné ≥ 3 et texte ≥ 4,5 sur la carte', ratio(mix(warn, 72, text), card) >= 3 && ratio(text, card) >= 4.5); }
  done();
})();
