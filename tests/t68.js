/* Atelier de calcul : accès depuis l'accueil et l'écran Réviser, version 3.40. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const tileOf = h => h.$$('#app a.atelier-tile')[0];
  // accueil, rien commencé
  let h = make({ store: base() }); await h.wait(60); await h.go('#/');
  let t = tileOf(h);
  check('accueil : tuile vers #/calcul', !!t && t.getAttribute('href') === '#/calcul');
  check('accueil : titre « 🧮 Atelier de calcul »', !!t && /🧮/.test(t.textContent) && /Atelier de calcul/.test(t.textContent));
  check('accueil : rien commencé → « Commence ici »', !!t && /Commence ici/.test(t.textContent) && !/Addition|Soustraction|Multiplication/.test(t.textContent), t && t.textContent);
  check('accueil : les 2 raccourcis existants intacts', h.$$('.shortcuts a').length === 2);
  check('accueil : la tuile n\'est pas dans la grille des raccourcis', !h.$('.shortcuts .atelier-tile'));
  check('accueil : structure sans débordement (classe dédiée, texte dans un conteneur)', !!t && !!t.querySelector('.ico') && !!t.querySelector('b') && !!t.querySelector('.muted'));
  const css = rd('styles.css'), rule = (css.match(/\.atelier-tile\s*\{[^}]*\}/g) || []).join(' ');
  check('styles : tuile sans couleur en dur, min-width 0 et retour à la ligne', !!rule && !/#[0-9a-f]{3,6}\b|rgb\(/i.test(rule) && /min-width:\s*0/.test(css.match(/\.atelier-tile[^{]*\{[^}]*\}/g).join(' ')) && /overflow-wrap:\s*anywhere|word-break/.test(css.match(/\.atelier-tile[^{]*\{[^}]*\}/g).join(' ')));
  check('styles : cible ≥ 44 px', /\.atelier-tile[^{]*\{[^}]*min-height:\s*(4[4-9]|[5-9]\d)px/.test(css));
  check('aucune erreur JS (accueil)', h.errors.length === 0, h.errors.join('|'));
  // palier le plus avancé
  h = make({ store: base({ activity: { days: [], calc: { add: { p: 3, r: [], done: 4 }, sub: { p: 2, r: [1], done: 1 }, mul: { p: 1, r: [], done: 0 } } } }) }); await h.wait(60); await h.go('#/');
  t = tileOf(h);
  check('accueil : « Addition P3 · Soustraction P2 »', !!t && /Addition P3 · Soustraction P2/.test(t.textContent) && !/Multiplication/.test(t.textContent) && !/Commence ici/.test(t.textContent), t && t.textContent);
  h = make({ store: base({ activity: { days: [], calc: { add: { p: 1, r: [], done: 0 }, sub: { p: 1, r: [1, 0], done: 2 }, mul: { p: 1, r: [], done: 0 } } } }) }); await h.wait(60); await h.go('#/');
  check('accueil : opération commencée au palier 1 comptée', /Soustraction P1/.test(tileOf(h).textContent) && !/Addition/.test(tileOf(h).textContent), tileOf(h).textContent);
  h = make({ store: base({ activity: { days: [], calc: [] } }) }); await h.wait(60); await h.go('#/');
  check('accueil : activity.calc mal formé → « Commence ici »', /Commence ici/.test(tileOf(h).textContent) && h.errors.length === 0, h.errors.join('|'));
  h = make({ store: base({ activity: { days: [], calc: { add: { p: 99, r: ['x'], done: 'a' } } } }) }); await h.wait(60); await h.go('#/');
  check('accueil : p = 99 borné à P5', /Addition P5/.test(tileOf(h).textContent) && h.errors.length === 0, tileOf(h).textContent);
  // Réviser
  h = make({ store: base() }); await h.wait(60); await h.go('#/revise');
  const a = h.$$('#app a[href="#/calcul"]');
  check('Réviser : lien vers #/calcul', a.length === 1 && /Atelier de calcul/.test(a[0].textContent) && /🧮/.test(a[0].textContent));
  check('Réviser : lien suffisamment grand (btn)', a.length === 1 && a[0].classList.contains('btn'));
  check('aucune erreur JS (Réviser)', h.errors.length === 0, h.errors.join('|'));
  // versions
  const v1 = (rd('core.js').match(/const APP_VERSION = '([^']+)'/) || [])[1], v2 = (rd('sw.js').match(/const VERSION = '([^']+)'/) || [])[1];
  check('version 3.40.x dans core.js et sw.js, identiques', v1 === v2 && /^3\.40(\.\d+)?$/.test(v1), v1 + ' / ' + v2);
  check('t2.js attend 3.40', /Version installée : 3\\\.40/.test(rd('tests/t2.js')) && /version affichée 3\.40/.test(rd('tests/t2.js')));
  const sw = rd('sw.js'), assets = (sw.match(/const ASSETS = \[([^\]]*)\]/) || [])[1] || '';
  check('sw.js : ASSETS contient calc.js puis atelier.js', assets.indexOf("'calc.js'") > 0 && assets.indexOf("'atelier.js'") > assets.indexOf("'calc.js'"));
  const ix = rd('index.html'), i1 = ix.indexOf('src="calc.js"'), i2 = ix.indexOf('src="atelier.js"'), i3 = ix.indexOf('src="app.js"');
  check('index.html : calc.js, atelier.js puis app.js', i1 > 0 && i2 > i1 && i3 > i2);
  done();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
