/* Atelier de géométrie, lot 1, tâche 6 : version 3.42, fichiers déclarés, pas de défilement horizontal à 390 px,
   contraste des états (sélection, viseur, solution, texte d'aide) dans les 4 thèmes, contre-épreuve « Système » en mode sombre. */
const { check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');

/* ---------- version 3.42 partout ---------- */
const core = rd('core.js'), sw = rd('sw.js');
check('core.js ligne 4 : APP_VERSION 3.42.1', /^const APP_VERSION = '3\.42\.1'/.test(core.split('\n')[3]), core.split('\n')[3]);
check('sw.js ligne 1 : VERSION 3.42.1', /^const VERSION = '3\.42\.1'/.test(sw.split('\n')[0]), sw.split('\n')[0]);
check('tests/t2.js attend 3.42.1', /Version installée : 3\\\.42\\\.1/.test(rd('tests/t2.js')) && /version affichée 3\.42\.1/.test(rd('tests/t2.js')));
check('tests/t68.js : motif 3.42', /3\\\.42/.test(rd('tests/t68.js')));

/* ---------- scripts déclarés ---------- */
const assets = (sw.match(/const ASSETS = \[([^\]]*)\]/) || [])[1] || '', html = rd('index.html');
for (const f of ['geo.js', 'geofig.js', 'geoscreen.js']) {
  check(f + ' dans sw.js ASSETS', assets.includes("'" + f + "'"));
  check(f + ' dans index.html', html.includes('src="' + f + '"'));
}
{ const i = f => html.indexOf('src="' + f + '"'); check('index.html : geo.js < geofig.js < geoscreen.js < app.js', i('geo.js') > 0 && i('geofig.js') > i('geo.js') && i('geoscreen.js') > i('geofig.js') && i('app.js') > i('geoscreen.js')); }

/* ---------- 390 px : aucun défilement horizontal ---------- */
{
  const fig = rd('geofig.js'), W = +(fig.match(/const FIG_W = (\d+)/) || [])[1], WMAX = +(fig.match(/FIG_WMAX = (\d+)/) || [])[1];
  const mainPad = +((css.match(/\nmain \{[^}]*padding: (\d+)px/) || [])[1]);
  const wrapBlk = (css.match(/\.gfigwrap \{[^}]*\}/) || [''])[0], pad = +((wrapBlk.match(/padding: (\d+)px/) || [])[1] || 0), bord = /border: 1px/.test(wrapBlk) ? 1 : 0;
  check('figure : largeur du viewBox + marges de la page ≤ 390', W + 2 * mainPad <= 390 && WMAX <= 390, W + ' + 2×' + mainPad);
  check('figure : cadre (bordure + marge intérieure) dans la largeur disponible', (390 - 2 * mainPad) >= 2 * (pad + bord) + 1, wrapBlk);
  check('figure : le SVG s\'adapte (width 100 %, max-width ≤ 390)', /\.gfig \{[^}]*width: 100%[^}]*max-width: 390px/.test(css) || /\.gfig \{[^}]*max-width: 390px[^}]*width: 100%/.test(css));
  check('écran de géométrie : min-width 0 et max-width 100 %', /\.geo-run \{[^}]*min-width: 0[^}]*max-width: 100%/.test(css));
  const blocks = css.split('\n').filter(l => /^\.geo-run \.(gdpad|gflds|gchoices|gobjs)\b/.test(l));
  check('commandes : colonnes à minmax(0, 1fr) et largeur ≤ 360', blocks.length === 4 && blocks.every(l => /max-width: 360px/.test(l)) && /minmax\(0, 1fr\)/.test(blocks.join('')), String(blocks.length));
}

/* ---------- contraste ---------- */
const hex = s => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(s).trim()); if (!m) return null; let h = m[1]; if (h.length === 3) h = h.replace(/./g, c => c + c); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + .05) / (lo + .05); };
const mix = (a, pa, b) => a.map((v, i) => v * pa / 100 + b[i] * (100 - pa) / 100); // color-mix(in srgb, a pa%, b)
const body = (src, start) => { const i = src.indexOf(start); if (i < 0) return ''; let d = 0, j = src.indexOf('{', i), k = j; for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) break; } return src.slice(j + 1, k); };
const vars = txt => { const o = {}; (txt.match(/--[a-z-]+:\s*[^;]+;/g) || []).forEach(d => { const m = /^(--[a-z-]+):\s*([^;]+);$/.exec(d); o[m[1]] = m[2].trim(); }); return o; };
const light = vars(body(css, ':root {')), dark = vars(body(body(css, '@media (prefers-color-scheme: dark)'), ':root'));
const T = {
  'parchemin-clair': Object.assign({}, light),
  'parchemin-sombre': Object.assign({}, light, dark),
  anime: Object.assign({}, light, vars(body(css, 'html[data-theme="anime"] {'))),
  systeme: Object.assign({}, light, vars(body(css, 'html[data-theme="systeme"] {')))
};
const gSol = v => { const ok = hex(v['--ok']), tx = hex(v['--text']); return mix(ok, 60, tx); }; // .gfig { --g-sol: color-mix(in srgb, var(--ok) 60%, var(--text)) }
check('CSS : --g-sol = mélange ok 60 % / texte, --g-obj = lien', /--g-obj: var\(--link\)/.test(css) && /--g-sol: color-mix\(in srgb, var\(--ok\) 60%, var\(--text\)\)/.test(css));
check('contre-épreuve du calcul : un gris sur gris est détecté (< 4,5)', ratio(hex('#777'), hex('#888')) < 4.5 && ratio(hex('#000'), hex('#fff')) > 20);
for (const [name, v] of Object.entries(T)) {
  const c = k => hex(v[k]), card = c('--card'), bg = c('--bg');
  const need = (label, fg, back, min) => { const r = ratio(fg, back); check('contraste ' + name + ' : ' + label + ' ≥ ' + min + ' (' + r.toFixed(2) + ')', r >= min); };
  need('sélection : trait et viseur (--link) sur la carte', c('--link'), card, 4.5);
  need('solution : trait, anneau et coche sur la carte', gSol(v), card, 4.5);
  need('texte d\'aide (--muted) sur la carte', c('--muted'), card, 4.5);
  need('texte d\'aide (--muted) sur le fond de page', c('--muted'), bg, 4.5);
  need('texte et étiquettes de la figure (--text) sur la carte', c('--text'), card, 4.5);
  need('étiquette de champ (--text) sur le champ actif', c('--text'), mix(c('--primary'), 14, card), 4.5);
  need('texte sur le champ actif', c('--text'), mix(c('--primary'), 14, card), 4.5);
  need('texte sur un choix déjà essayé (faux)', c('--text'), mix(c('--ko'), 12, card), 4.5);
  need('bordure d\'un choix essayé (--ko) : élément graphique', c('--ko'), card, 3);
  need('contour des boutons (--link) : élément graphique', c('--link'), card, 3);
  need('palier rejouable (--ok) : bordure', c('--ok'), card, 3);
}
check('CSS : étiquette de champ en --text, contour des boutons en --link (pas --muted / --primary, trop pâles en sombre)', /\.geo-run \.gfld \.lab \{[^}]*color: var\(--text\)/.test(css) && /button\.gchoice[^{]*\{[^}]*border: 2px solid var\(--link\)/.test(css));
check('CSS : pavé de géométrie non collé (il masquait la figure) et figure bornée en hauteur', /\.geo-run \.gpadwrap \{[^}]*position: static/.test(css) && /\.geo-run \.gfig \{[^}]*max-height: max\(280px, calc\(100svh - 380px\)\)/.test(css));
check('CSS : choix de notation en gros caractères aérés, état « essayé » sans trait barré', /\.geo-run \.gchoice \{[^}]*font-size: 1\.35rem[^}]*letter-spacing: \.06em/.test(css) && !/button\.gchoice\.ko \{[^}]*line-through/.test(css) && /button\.gchoice\.ko \{[^}]*border-style: dashed/.test(css) && /\.gchoice \.mk \{[^}]*position: absolute/.test(css));
/* texte des boutons d'action (Commencer, Valider, Question suivante) sur leur fond, repos et survol */
{
  const res = (v, k) => { let x = String(v[k]).trim(); const m = /^var\((--[a-z-]+)\)$/.exec(x); return m ? res(v, m[1]) : x; };
  const btn = (name, fg, bgs) => bgs.forEach((bg, i) => { const r = ratio(fg, bg); check('contraste ' + name + ' : texte des boutons d\'action ≥ 4,5 (' + (i ? 'survol ' : '') + r.toFixed(2) + ')', r >= 4.5); });
  for (const n of ['parchemin-clair', 'parchemin-sombre']) { const v = T[n]; btn(n, [255, 255, 255], [hex(v['--primary']), hex(v['--primary-d'])]); }
  { const v = T.anime, on = hex(res(v, '--on-primary')); btn('anime', on, [hex(v['--primary']), hex(v['--primary'])]);
    check('CSS anime : texte --on-primary sur les boutons d\'action de géométrie, survol sans assombrissement', /html\[data-theme="anime"\] \.geo-run \.btn:not\(\.ghost\) \{ color: var\(--on-primary\); \}/.test(css) && /\.geo-run \.btn:not\(\.ghost\):hover \{ background: var\(--primary\); \}/.test(css)); }
  { const v = T.systeme, p = hex(v['--primary']), d = hex(v['--primary-d']), tx = hex(v['--text']);
    btn('systeme (haut et bas du dégradé)', tx, [mix(p, 25, d), d, mix(p, 35, d), mix(p, 20, d)]);
    check('CSS système : dégradé 25 % → primary-d et survol 35 % → 20 %, texte --text', /html\[data-theme="systeme"\] \.geo-run \.btn:not\(\.ghost\) \{ background: linear-gradient\(180deg, color-mix\(in srgb, var\(--primary\) 25%, var\(--primary-d\)\), var\(--primary-d\)\); color: var\(--text\); \}/.test(css) && /color-mix\(in srgb, var\(--primary\) 35%, var\(--primary-d\)\), color-mix\(in srgb, var\(--primary\) 20%, var\(--primary-d\)\)/.test(css)); }
  check('contre-épreuve : blanc sur le rose Anime (3,07) serait refusé', ratio([255, 255, 255], hex(T.anime['--primary'])) < 4.5);
}
/* contre-épreuve : « Système » reste sombre même si le système demande le mode sombre — il redéfinit tout ce que le mode sombre change */
{
  const sysOwn = vars(body(css, 'html[data-theme="systeme"] {')), keys = Object.keys(dark);
  check('Système : redéfinit chaque variable du mode sombre (rien ne fuit)', keys.every(k => k in sysOwn), keys.filter(k => !(k in sysOwn)).join(' '));
  const merged = T.systeme, withDark = Object.assign({}, light, dark, sysOwn);
  check('Système en mode sombre : mêmes couleurs que Système seul', keys.every(k => merged[k] === withDark[k]));
  check('Système : color-scheme dark déclaré', /html\[data-theme="systeme"\] \{\s*color-scheme: dark/.test(css));
  const dk = T.systeme;
  check('Système en mode sombre : sélection lisible sur la carte (≥ 4,5)', ratio(hex(dk['--link']), hex(dk['--card'])) >= 4.5);
}
done();
