/* Atelier de conversions, lot 1 (3.44), tâche 4 : contrôle visuel et accessibilité.
   - pas de défilement horizontal à 390 px (358 px utiles) : tableau de 8 colonnes de 44 px au plus, bande de frontières en grille, cases de lecture qui passent à la ligne,
     titre court, texte d'étape sur deux lignes ; mesuré sur le texte de styles.css et sur 3 × 3 000 énoncés tirés (jsdom n'a pas de mise en page ; la mise en page réelle a été
     contrôlée en Chromium file:// 390 × 667, voir le rapport) ;
   - zone d'actions : la hauteur réservée au texte d'étape et les touches du pavé laissent « Terminé » à l'écran à 667 px ;
   - états (sélection, juste, faux, révélé, essayé, colonne choisie, virgules) : contrastes 4,5:1 (texte) / 3:1 (graphique) dans les 4 thèmes + Système en mode sombre, et
     distinction sans la couleur seule (marque ✓ ✗ !, trait pointillé, texte barré, épaisseur) ;
   - version 3.44 partout. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
const rule = sel => { const i = css.indexOf('\n' + sel + ' {'); if (i < 0) return ''; return css.slice(i + 1, css.indexOf('}', i) + 1); };

/* ---------- version 3.44 ---------- */
check('version 3.46.2 : core.js ligne 4, sw.js ligne 1, t2 et t68', /^const APP_VERSION = '3\.46\.2'/.test(rd('core.js').split('\n')[3]) && /^const VERSION = '3\.46\.2'/.test(rd('sw.js').split('\n')[0]) && /Version installée : 3\\\.46\\\.2/.test(rd('tests/t2.js')) && /3\\\.46/.test(rd('tests/t68.js')));

/* ---------- CSS : mise en page à 390 px ---------- */
check('CSS : tableau en grille de colonnes minmax(0, 1fr), contenu rogné par le cadre (pas de défilement horizontal)', /\.vtab \.vrow \{[^}]*grid-template-columns: repeat\(var\(--n\), minmax\(0, 1fr\)\)/.test(css) && /\.vtab \{[^}]*overflow: hidden/.test(css));
check('CSS : bande de frontières en grille minmax(0, 1fr), au plus 360 px', /\.vfronts \{[^}]*repeat\(var\(--k, 3\), minmax\(0, 1fr\)\)[^}]*max-width: 360px/.test(css));
check('CSS : cases de lecture de 44 px qui passent à la ligne', /\.vrd \{[^}]*flex-wrap: wrap/.test(css) && /\.vrd \.vcell \{[^}]*width: 44px/.test(css));
check('CSS : titre de la question sur une ligne (Système en capitales espacées, Anime en italique épais)', /\.conv-run \.qtop \.atl-title \{[^}]*font-size: 1\.05rem/.test(css) && /html\[data-theme="systeme"\] \.conv-run \.qtop \.atl-title \{[^}]*font-size: \.85rem/.test(css) && /html\[data-theme="anime"\] \.conv-run \.qtop \.atl-title \{[^}]*font-size: \.9\d?rem/.test(css));
check('CSS : texte d\'étape sur deux lignes réservées (le pavé monte, « Terminé » reste à l\'écran à 667 px)', /\.conv-run \.vstep \{[^}]*min-height: 2\.8em/.test(css) && !/\.conv-run \.vstep \{[^}]*min-height: [3-9]/.test(css));
check('CSS : touches du pavé de 44 px (minimum tactile), pas plus', /\.conv-run \.pad button \{[^}]*height: 44px/.test(css) && /\.pad button \{[^}]*min-height: 44px/.test(css));
check('CSS (3.46.2) : pavé à 4 colonnes minmax(0, 1fr) (1 2 3 ⌫ / 4 5 6 , / 7 8 9 Terminé sur 2 rangées / 0 sur 3 colonnes), touche « , » aussi grande que les chiffres', /\.conv-run \.vpad \{[^}]*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/.test(css) && /\.conv-run \.vpad \.key\.ok \{[^}]*grid-row: span 2/.test(css) && /\.conv-run \.vpad \.key\.zero \{[^}]*grid-column: span 3/.test(css) && /\.vpad \.key\.comma \{[^}]*font-size: 1\.[5-9]rem/.test(css) && !/\.vpad \.key\.comma \{[^}]*(height|width): *[0-3]\d?px/.test(css));
check('CSS : message d\'erreur compact dans la zone d\'actions (corps 0,85 rem)', /\.conv-run \.cmsg \{[^}]*font-size: \.85rem/.test(css));
{ const iw = css.indexOf('Atelier de calcul'), ic = css.indexOf('Atelier de conversions : hub');
  check('CSS : bloc des conversions avant « Atelier de calcul », qui reste au-delà de 80 % (t67)', ic > 0 && ic < iw && iw > css.length * 0.8, iw + '/' + css.length); }

/* ---------- étape 2 (3.46.1) : colonnes touchables ---------- */
check('CSS : colonne touchable = bouton de 44 px de haut au moins (.vtab .vcell), curseur main, trait pointillé en bas (forme, pas la couleur seule)', /\.vtab \.vcell \{[^}]*min-height: 44px/.test(css) && /\.vtab button\.vcol \{[^}]*cursor: pointer; border-bottom: 3px dotted var\(--link\)/.test(css));
check('CSS : focus visible des colonnes touchables = contour de 3 px (--link), après la règle de la colonne essayée', /html \.vtab button\.vcol:focus-visible \{[^}]*outline: 3px solid var\(--link\)/.test(css) && css.indexOf('html .vtab button.vcol:focus-visible') > css.indexOf('html .vtab button.vcell.fko'));
check('CSS : colonne essayée à tort = contour pointillé de 2 px (--ko) et fond teinté (pas la couleur seule)', /html \.vtab button\.vcell\.fko \{[^}]*outline: 2px dashed var\(--ko\)/.test(css));
check('CSS : en-têtes touchables (data-col) : curseur main, aucune règle de défilement horizontal ajoutée', /\.vtab \.vh\[data-col\], \.vtab \.vs\[data-col\], \.vtab \.vc\[data-col\] \{ cursor: pointer; \}/.test(css));

/* ---------- énoncés : 8 colonnes de 44 px dans 358 px, 9 frontières sur 3 colonnes, textes courts ---------- */
const src = rd('convscreen.js');
const steps = [...src.matchAll(/^\s*(start|place|frontier|read): '([^']+)'/gm)].map(m => m[2]);
check('texte d\'étape : 3 textes, 105 caractères au plus (deux lignes à 390 px, corps 0,9 rem)', steps.length === 3 && steps.every(t => t.length <= 105), steps.map(t => t.length).join(','));
check('texte de l\'étape 2 : dit les deux gestes (une colonne, une frontière), ≤ 88 caractères (deux lignes à 320 px, corps 0,9 rem : mesuré en Chromium, 85 caractères)', steps[1] && /colonne/.test(steps[1]) && /frontière/.test(steps[1]) && /à sa droite/.test(steps[1]) && steps[1].length <= 88, String(steps[1] && steps[1].length));
check('texte d\'étape : numérotés « Étape n sur 3 » dans l\'ordre', steps.every((t, i) => t.indexOf('Étape ' + (i + 1) + ' sur 3 :') === 0));
const USABLE = 358, CELL = 44, GAP = 6;
check('géométrie : 8 colonnes de 44 px tiennent dans 358 px, 9 colonnes non (largeur maximale 8)', 8 * CELL <= USABLE && 9 * CELL > USABLE);
const fc = /const convFrontCols = slots => ([^\n;]+);/.exec(src);
const frontCols = new Function('slots', 'return ' + fc[1])
check('frontières : 3 à 9 boutons, 4 colonnes au plus, chacun ≥ 44 px, jamais seul sur la dernière ligne', [3, 4, 5, 6, 7, 8, 9].every(n => { const k = frontCols(n); return k >= 1 && k <= 4 && (USABLE - (k - 1) * GAP) / k >= CELL && n % k !== 1; }), [3, 4, 5, 6, 7, 8, 9].map(n => n + ':' + frontCols(n)).join(' '));
const unitW = u => u.length * 0.62 * 13.1 + 2; // corps .82 rem gras ≈ 13 px, ≈ 0,62 em par lettre
check('en-têtes : l\'unité la plus longue (dag, mag) tient dans une colonne de 44 px au corps du tableau', ['dag', 'mag', 'daL', 'kg', 'hg'].every(u => unitW(u) <= CELL), unitW('dag').toFixed(1));

(async () => {
  const h = make({ store: { v: 2, settings: { name: 'T', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [], conv: { p: 3, r: [], done: 0 } } } });
  await h.wait(60);
  const T = h.t; let s = 424242; const rng = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let maxCols = 0, maxSlots = 0, maxRead = 0, bad = 0, n = 0; const readLen = {};
  for (let p = 1; p <= 3; p++) for (let i = 0; i < 3000; i++) {
    const ex = T.genConv(p, rng), g = T.solveConv(ex); n++;
    maxCols = Math.max(maxCols, g.cols.length); maxSlots = Math.max(maxSlots, g.frontier.slots); maxRead = Math.max(maxRead, g.read.length);
    if (g.cols.length > 8 || g.cols.length < 3 || g.frontier.slots !== g.cols.length + 1 || g.cols.some(c => c.unit.length > 3)) bad++;
  }
  check('énoncés (' + n + ') : 3 à 8 colonnes, n + 1 frontières, unités de 3 lettres au plus', bad === 0 && maxCols === 8 && maxSlots === 9, maxCols + ' / ' + maxSlots + ' / ' + bad);
  check('énoncés : une lecture de 7 chiffres au plus (cases de 44 px à la ligne : 7 cases et une virgule tiennent en 2 lignes)', maxRead <= 7, String(maxRead));

  /* titres de question ≤ 24 caractères (au plus 2 lignes avant la correction du corps, une seule après) */
  const lens = [];
  for (let p = 1; p <= 3; p++) { await h.go('#/conv'); await h.go('#/conv/' + p); lens.push(h.$('#app .atl-title').textContent.trim().length); }
  check('titre de question : ≤ 24 caractères', lens.every(l => l <= 24), lens.join(','));

  /* ---------- états distinguables sans la couleur seule (DOM) ---------- */
  await h.go('#/conv'); await h.go('#/conv/1');
  const G = () => T.solveConv(T.convCurrent().ex), click = sel => { const b = h.$(sel); if (b && !b.disabled) b.click(); };
  const wrong = e => String((Number(e) + 1) % 10);
  // start : bonne colonne, puis placer (une case juste, une fausse, une révélée), frontière, lecture
  let g = G();
  click('#vrun .key[data-k="' + g.place[0].expected + '"]');                                  // p0 juste
  click('#vrun .key[data-k="' + wrong(g.place[1] ? g.place[1].expected : '0') + '"]');          // p1 fausse (1er essai)
  const st1 = [...h.$$('#vtab .vcell[data-id]')].map(c => ({ st: c.dataset.st, mk: (c.querySelector('.mk') || { textContent: '' }).textContent }));
  const okMk = st1.find(c => c.st === 'ok'), koMk = st1.find(c => c.st === 'wrong');
  check('case juste : marque « ✓ » (pas la couleur seule)', !!okMk && okMk.mk === '✓', JSON.stringify(st1));
  check('case fausse : marque « ✗ » (pas la couleur seule)', !!koMk && koMk.mk === '✗', JSON.stringify(st1));
  if (g.place[1]) click('#vrun .key[data-k="' + wrong(wrong(g.place[1].expected)) + '"]');       // p1 révélée
  const rev = h.$('#vtab .vcell[data-st="revealed"]');
  check('case révélée : marque « ! » (ni ✓ ni ✗)', !!rev && (rev.querySelector('.mk') || {}).textContent === '!', rev ? rev.outerHTML.slice(0, 200) : 'aucune');
  check('trois marques distinctes', new Set(['✓', '✗', '!']).size === 3 && /\.vtab \.mk, \.vrd \.mk \{[^}]*position: absolute/.test(css));
  check('CSS : case active = contour épais de 3 px (pas seulement une teinte)', /\.vtab button\.vcell\.active \{[^}]*outline: 3px solid var\(--link\)/.test(css) && /\.vrd button\.vcell\.active \{[^}]*outline: 3px solid var\(--link\)/.test(css));
  check('CSS : virgule de départ barrée = un trait en diagonale de 3 px (forme, pas seulement la couleur), dans la case de 44 px', /\.vtab \.vcm\.start\.struck::after \{[^}]*border-top: 3px solid var\(--ko\)[^}]*rotate\(/.test(css) && /\.vtab \.vcm\.start\.struck::after \{[^}]*left: -5px; right: -5px/.test(css));
  check('CSS : frontière du résultat = filet de 3 px et virgule en couleur d\'accent', /\.vtab \.vcell:has\(> \.vcm\.res\) \{[^}]*border-right: 3px solid var\(--link\)/.test(css));

  /* ---------- « Terminé » ramené à l'écran quand un long message (révélation + explication) le repousse sous le bord ---------- */
  { await h.go('#/conv'); await h.go('#/conv/1'); const g2 = G();
    for (const c of g2.place) click('#vrun .key[data-k="' + c.expected + '"]');
    click('#vrun .vfront[data-i="' + g2.frontier.expected + '"]');
    const calls = [], proto = h.w.HTMLElement.prototype, oldRect = proto.getBoundingClientRect, oldScroll = h.w.scrollBy;
    proto.getBoundingClientRect = function () { const on = this.classList && this.classList.contains('key') && this.classList.contains('ok'); return { top: 0, left: 0, right: 50, width: 50, height: on ? 50 : 0, bottom: on ? h.w.innerHeight + 30 : 0 }; };
    h.w.scrollBy = (x, y) => calls.push(y);
    click('#vrun .key[data-k="' + wrong(g2.read[0].expected) + '"]'); const c1 = calls.length;
    click('#vrun .key[data-k="' + wrong(wrong(g2.read[0].expected)) + '"]');
    proto.getBoundingClientRect = oldRect; h.w.scrollBy = oldScroll;
    check('lecture : un message long qui repousse « Terminé » sous le bord fait défiler juste ce qu\'il faut (38 px)', calls.length >= 1 && calls[calls.length - 1] === 38 && h.errors.length === 0, JSON.stringify(calls) + c1 + ' ' + h.errors.join('|')); }

  /* ---------- contrastes ---------- */
  const hex = x => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(x).trim()); if (!m) return null; let t = m[1]; if (t.length === 3) t = t.replace(/./g, c => c + c); return [0, 2, 4].map(i => parseInt(t.slice(i, i + 2), 16)); };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + .05) / (lo + .05); };
  const mix = (a, pa, b) => a.map((v, i) => v * pa / 100 + b[i] * (100 - pa) / 100);
  const body = (txt, start) => { const i = txt.indexOf(start); if (i < 0) return ''; let d = 0, j = txt.indexOf('{', i), k = j; for (; k < txt.length; k++) { if (txt[k] === '{') d++; else if (txt[k] === '}' && --d === 0) break; } return txt.slice(j + 1, k); };
  const vars = txt => { const o = {}; (txt.match(/--[a-z-]+:\s*[^;]+;/g) || []).forEach(d => { const m = /^(--[a-z-]+):\s*([^;]+);$/.exec(d); o[m[1]] = m[2].trim(); }); return o; };
  const light = vars(body(css, ':root {')), dark = vars(body(body(css, '@media (prefers-color-scheme: dark)'), ':root'));
  const TH = { 'parchemin-clair': Object.assign({}, light), 'parchemin-sombre': Object.assign({}, light, dark),
    anime: Object.assign({}, light, vars(body(css, 'html[data-theme="anime"] {'))), systeme: Object.assign({}, light, vars(body(css, 'html[data-theme="systeme"] {'))) };
  check('contre-épreuve : gris sur gris refusé', ratio(hex('#777'), hex('#888')) < 4.5);
  /* les mélanges du CSS : les lire, ne pas les supposer */
  const pct = (sel, prop, v) => { const m = new RegExp('color-mix\\(in srgb, var\\(--' + v + '\\) (\\d+)%, var\\(--card\\)\\)').exec(rule(sel)); return m ? Number(m[1]) : NaN; };
  const P = { active: pct('html .vtab button.vcell.active', 'background', 'primary'), ok: pct('html .vtab button.vcell.ok', 'background', 'ok'), ko: pct('html .vtab button.vcell.ko', 'background', 'ko'), rev: pct('html .vtab button.vcell.rev', 'background', 'warn'),
    chosen: pct('.vtab .vh.chosen, .vtab .vcell.chosen', 'background', 'primary'), pick: pct('html[data-theme] .vtab button.vh.pick', 'background', 'primary'), pickko: pct('html[data-theme] .vtab button.vh.pick.ko', 'background', 'ko'),
    fko: pct('html .vtab button.vcell.fko', 'background', 'ko'), frko: pct('html[data-theme] .vfront.ko', 'background', 'ko'), msg: (/\.cmsg:not\(:empty\) \{[^}]*color-mix\(in srgb, var\(--warn\) (\d+)%, var\(--card\)\)/.exec(css) || [])[1] };
  check('CSS : pourcentages de mélange lus (actif, juste, faux, révélé, choisi, en-tête, en-tête essayé, frontière essayée, message)', Object.values(P).every(v => Number(v) > 0 && Number(v) < 100), JSON.stringify(P));
  for (const [name, v] of Object.entries(TH)) {
    const c = k => hex(v[k]), card = c('--card'), bg = c('--bg'), text = c('--text'), muted = c('--muted'), prim = c('--primary'), link = c('--link'), ok = c('--ok'), ko = c('--ko'), warn = c('--warn');
    const need = (label, fg, back, min) => { const r = ratio(fg, back); check('contraste ' + name + ' : ' + label + ' ≥ ' + min + ' (' + r.toFixed(2) + ')', r >= min); };
    need('chiffre d\'une case vide ou en attente (--text) sur la carte', text, card, 4.5);
    need('chiffre de la case active', text, mix(prim, P.active, card), 4.5);
    need('chiffre de la case juste', text, mix(ok, P.ok, card), 4.5);
    need('chiffre de la case fausse', text, mix(ko, P.ko, card), 4.5);
    need('chiffre de la case révélée', text, mix(warn, P.rev, card), 4.5);
    need('chiffre de la colonne choisie', text, mix(prim, P.chosen, card), 4.5);
    need('unité d\'en-tête (colonne du premier chiffre à toucher)', text, mix(prim, P.pick, card), 4.5);
    need('barre des en-têtes à toucher (--link) sur leur fond', link, mix(prim, P.pick, card), 3);
    need('unité d\'en-tête essayée à tort (barrée)', text, mix(ko, P.pickko, card), 4.5);
    need('frontière : texte (--text) sur la carte', text, card, 4.5);
    need('frontière essayée à tort : texte', text, mix(ko, P.frko, card), 4.5);
    need('colonne essayée à tort (étape 2) : texte', text, mix(ko, P.fko, card), 4.5);
    need('colonne essayée à tort : contour pointillé (--ko) sur la carte', ko, card, 3);
    need('colonne à toucher : trait pointillé du bas (--link) sur la carte', link, card, 3);
    need('message d\'erreur : texte sur son fond', text, mix(warn, Number(P.msg), card), 4.5);
    need('texte d\'étape et étiquettes (--muted) sur le fond de page', muted, bg, 4.5);
    need('texte d\'aide (--muted) sur la carte', muted, card, 4.5);
    need('contour de la case active (--link) sur la carte', link, card, 3);
    need('contour de la frontière (--link) sur la carte', link, card, 3);
    need('contour d\'une case de lecture juste (--ok) sur la carte', ok, card, 3);
    need('contour d\'une case de lecture fausse (--ko) sur la carte', ko, card, 3);
    need('contour d\'une case de lecture révélée (--warn) sur la carte', warn, card, 3);
    need('virgule du nombre de départ (--muted) sur la carte', muted, card, 3);
    need('virgule du résultat (--link) sur la carte', link, card, 3);
    need('trait de la virgule de départ barrée (--ko) sur la carte', ko, card, 3);
    need('virgule de départ barrée (--text) sur la carte', text, card, 4.5);
    need('palier courant : contour (--link) sur le fond', link, bg, 3);
    need('palier validé : contour (--ok 70 % / texte) sur son fond', mix(ok, 70, text), mix(ok, 12, card), 3);
    need('palier en essai libre : contour pointillé (--muted) sur le fond', muted, bg, 3);
    need('palier : texte (--text) sur le fond', text, bg, 4.5);
    need('palier validé : texte sur son fond', text, mix(ok, 12, card), 4.5);
  }

  /* ---------- lot 2 (3.46) : aires et volumes — en-tête à deux niveaux, rangée des capacités, 8 colonnes à 390 ET 320 px ---------- */
  { const px = (sel, prop) => { const m = new RegExp(prop + ': (\\d+)px').exec(rule(sel)); return m ? Number(m[1]) : NaN; };
    const hU = px('.vtab .vh.vg', 'min-height'), hS = px('.vtab .vs', 'min-height'), hC = px('.vtab .vc', 'min-height');
    check('CSS : en-tête à trois rangées compact (unité, sous-colonne, capacité : ' + [hU, hS, hC].join(' + ') + ' px) : 80 px au plus, pour que le pavé reste près de l\'écran à 667 px', hU >= 24 && hS >= 18 && hC >= 18 && hU + hS + hC <= 80);
    check('CSS : texte des sous-colonnes et des capacités ≥ 12 px (.75 rem), unité .82 rem', /\.vtab \.vs, \.vtab \.vc \{[^}]*font-size: \.75rem/.test(css) && /\.vtab \.vh\.vg \{[^}]*font-size: \.82rem/.test(css));
    check('CSS : une unité s\'étend sur ses sous-colonnes (g1, g2, g3 = grid-column: span n), dans la même grille de colonnes que le corps', [1, 2, 3].every(n => new RegExp('\\.vtab \\.g' + n + ' \\{ grid-column: span ' + n + '; \\}').test(css)) && /\.vtab \.vrow \{[^}]*repeat\(var\(--n\), minmax\(0, 1fr\)\)/.test(css));
    check('CSS : filet de 2 px entre deux unités, en pointillé quand la fenêtre coupe une unité (cutl / cutr)', /\.vtab \.gs \{[^}]*border-left: 2px solid var\(--muted\)/.test(css) && /\.vtab \.vg\.cutl \{[^}]*border-left: 2px dashed/.test(css) && /\.vtab \.vg\.cutr \{[^}]*border-right: 2px dashed/.test(css));
    check('CSS : à 340 px et moins, le nom d\'unité passe à .72 rem (colonnes de 36 px) ; frontières à deux unités après les règles des thèmes', /@media \(max-width: 340px\) \{ \.vtab \.vh\.vg \{ font-size: \.72rem; \} \}/.test(css) && css.indexOf('html .vfront.two {') > css.indexOf('html[data-theme] .vfront {') && /@media \(max-width: 340px\) \{ html \.vfront\.two \{ font-size: \.7rem/.test(css));
    const W320 = 320 - 32; // gouttières de 16 px
    check('géométrie à 320 px : 8 colonnes de 36 px tiennent dans 288 px (9 colonnes non) ; à 390 px : 44 px', 8 * 36 <= W320 && 9 * 36 > W320 && 8 * CELL <= USABLE);
    check('en-têtes à 320 px : la plus longue unité (dam², .72 rem) et les capacités (daL, .75 rem) tiennent dans une colonne de 36 px', unitW('dam²') * .72 / .82 <= 36 && (3 * 0.62 * 12 + 2) <= 36, unitW('dam²').toFixed(1));
    const fc2 = /const convFrontColsTwo = slots => ([^\n;]+);/.exec(src), frontCols2 = fc2 ? new Function('convFrontCols', 'slots', 'return ' + fc2[1]).bind(null, frontCols) : null;
    check('frontières des aires et volumes : 4 à 9 boutons, jamais seul sur la dernière ligne, 4 par ligne au plus (≥ 65 px à 320 px)', !!frontCols2 && [4, 5, 6, 7, 8, 9].every(n => { const k = frontCols2(n); return k >= 1 && k <= 4 && n % k !== 1 && (W320 - (k - 1) * 6) / k >= 65; }), frontCols2 ? [4, 5, 6, 7, 8, 9].map(n => n + ':' + frontCols2(n)).join(' ') : 'absent'); }
  { const g = await make({ store: { v: 2, settings: { name: 'T', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [], conv: { p: 1, r: [], done: 0 } } } }); await g.wait(60);
    let bad = 0, n = 0, cutMax = 0;
    for (const p of [4, 5]) for (let i = 0; i < 1500; i++) { const ex = g.t.genConv(p), gr = g.t.solveConv(ex); n++; if (gr.cols.length > 8 || gr.cols.length < 3 || gr.frontier.slots !== gr.cols.length + 1 || gr.cols.some(c => c.unit.length > 4)) bad++; cutMax = Math.max(cutMax, gr.cols.length); }
    check('énoncés P4 et P5 (' + n + ') : 3 à 8 colonnes, n + 1 frontières, noms d\'unité de 4 caractères au plus (dam²)', bad === 0 && cutMax === 8, bad + ' / ' + cutMax);
    /* « Terminé » reste atteignable : le défilement automatique couvre aussi le placement des aires et volumes (en-tête à trois rangées), jamais celui des paliers 1 à 3 */
    const scrolls = async (p, act) => { await g.go('#/conv'); await g.go('#/conv/' + p); const calls = [], proto = g.w.HTMLElement.prototype, oldRect = proto.getBoundingClientRect, oldScroll = g.w.scrollBy;
      proto.getBoundingClientRect = function () { const on = this.classList && this.classList.contains('key') && this.classList.contains('ok'), pr = this.id === 'vprompt', bar = this.classList && this.classList.contains('topbar'); return { top: pr ? 200 : 0, left: 0, right: 50, width: 50, height: on ? 50 : 0, bottom: on ? g.w.innerHeight + 30 : bar ? 56 : 0 }; };
      g.w.scrollBy = (x, y) => calls.push(y);
      try { act(g.t.solveConv(g.t.convCurrent().ex)); } finally { proto.getBoundingClientRect = oldRect; g.w.scrollBy = oldScroll; }
      return calls; };
    const key = d => { const b = g.$('#vrun .pad .key[data-k="' + d + '"]'); if (b && !b.disabled) b.click(); };
    for (const p of [4, 5]) { const c = await scrolls(p, G => { key(G.place[0].expected); }); check('P' + p + ' : « Terminé » sous le bord pendant le placement : défilement de 38 px', c.length >= 1 && c[c.length - 1] === 38, JSON.stringify(c)); }
    { // l'énoncé ne passe jamais sous la barre du haut : défilement limité à (haut de l'énoncé − bas de la barre − 4 px)
      await g.go('#/conv'); await g.go('#/conv/5'); const calls = [], proto = g.w.HTMLElement.prototype, oldRect = proto.getBoundingClientRect, oldScroll = g.w.scrollBy;
      proto.getBoundingClientRect = function () { const on = this.classList && this.classList.contains('key') && this.classList.contains('ok'), pr = this.id === 'vprompt', bar = this.classList && this.classList.contains('topbar'); return { top: pr ? 100 : 0, left: 0, right: 50, width: 50, height: on ? 50 : 0, bottom: on ? g.w.innerHeight + 300 : bar ? 56 : 0 }; };
      g.w.scrollBy = (x, y) => calls.push(y);
      try { const G = g.t.solveConv(g.t.convCurrent().ex); const b = g.$('#vrun .pad .key[data-k="' + G.place[0].expected + '"]'); b.click(); } finally { proto.getBoundingClientRect = oldRect; g.w.scrollBy = oldScroll; }
      check('aires et volumes : le défilement automatique laisse l\'énoncé sous la barre (limité à 40 px ici : énoncé à 100 px, barre à 56 px)', calls.length >= 1 && calls[calls.length - 1] === 40, JSON.stringify(calls)); }
    for (const p of [1, 2, 3]) { const c = await scrolls(p, G => { key(String((Number(G.place[0].expected) + 1) % 10)); key(G.place[0].expected); }); check('P' + p + ' : le placement ne fait jamais défiler la page (comportement du lot 1 inchangé)', c.length === 0, JSON.stringify(c)); }
    check('aucune erreur jsdom (défilement)', g.errors.length === 0, g.errors.join('|')); }
  for (const [name, v] of Object.entries(TH)) {
    const c = k => hex(v[k]), card = c('--card'), text = c('--text'), prim = c('--primary'), muted = c('--muted');
    const pc = sel => { const m = /color-mix\(in srgb, var\(--primary\) (\d+)%, var\(--card\)\)/.exec(rule(sel)); return m ? Number(m[1]) : NaN; };
    const pU = pc('.vtab .vh.vg'), pS = pc('.vtab .vs, .vtab .vc');
    const need = (label, fg, back, min) => { const r = ratio(fg, back); check('contraste ' + name + ' : ' + label + ' ≥ ' + min + ' (' + r.toFixed(2) + ')', r >= min); };
    need('nom d\'unité d\'en-tête (--text) sur son fond (' + pU + ' % primaire)', text, mix(prim, pU, card), 4.5);
    need('sous-colonne d / u / c et capacité hL… (--text) sur leur fond (' + pS + ' % primaire)', text, mix(prim, pS, card), 4.5);
    need('filet entre deux unités (--muted) sur la carte', muted, card, 3);
  }
  { const sysOwn = vars(body(css, 'html[data-theme="systeme"] {')), merged = Object.assign({}, light, dark, sysOwn), alone = TH.systeme;
    check('Système en mode sombre : mêmes couleurs que Système seul (états des conversions inclus)', Object.keys(dark).every(k => merged[k] === alone[k]));
    const card = hex(alone['--card']), text = hex(alone['--text']), bg = hex(alone['--bg']), muted = hex(alone['--muted']);
    check('Système en mode sombre : texte ≥ 4,5 sur la carte, étape (--muted) ≥ 4,5 sur le fond, contour de case active ≥ 3', ratio(text, card) >= 4.5 && ratio(muted, bg) >= 4.5 && ratio(hex(alone['--primary']), card) >= 3); }
  done();
})();
