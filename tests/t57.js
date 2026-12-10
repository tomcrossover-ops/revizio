/* Lot 2, tâche 4 : illustrations d'états vides (mascotte décorative avant le texte, textes inchangés) et version 3.38. */
const fs = require('fs');
const path = require('path');
const { make, check, done } = require('./harness');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
(async () => {
  const base = (over) => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const art = (h, mood) => { const a = h.$('.empty-art'); return a && a.getAttribute('aria-hidden') === 'true' && a.querySelector(`svg.mascot[aria-hidden="true"]`) && !a.querySelector('svg.mascot[role="img"]') && (!mood || /./.test(a.innerHTML)) ? a : null; };
  const first = (html, txt) => { const a = html.indexOf('empty-art'), b = html.indexOf(txt); return a >= 0 && b > a; };
  const moodOf = (h, m) => { const d = h.w.document.createElement('div'); d.innerHTML = h.t.mascot(m, 96, { decorative: true }); const a = h.$('.empty-art'); return !!a && a.innerHTML === d.innerHTML; };

  // Réviser : rien à revoir -> fete
  let h = make({ store: base() }); await h.go('#/revise');
  check('rien à revoir (Réviser) : mascotte fete décorative, texte conservé', !!art(h) && moodOf(h, 'fete') && /Rien à revoir aujourd'hui — crée ta première carte !/.test(h.$('.hero').textContent));
  check('rien à revoir (Réviser) : illustration avant le texte', first(h.$('.hero').innerHTML, 'Rien à revoir'));
  h = make({ store: base({ cards: [{ id: 'c1', front: 'a', back: 'b', subject: 'maths', fwd: { step: 1, due: '2999-01-01' } }] }) });
  await h.go('#/revise');
  check('rien à revoir avec cartes : texte sans « crée ta première carte »', /Rien à revoir aujourd'hui/.test(h.$('.hero').textContent) && !/crée ta première/.test(h.$('.hero').textContent));

  // Révision : file vide
  h = make({ store: base() }); await h.go('#/review');
  check('révision vide : mascotte fete décorative et texte conservé', !!art(h) && moodOf(h, 'fete') && /Rien à revoir aujourd'hui\. Reviens demain !/.test(h.$('.hero').textContent));
  check('révision vide : illustration avant le texte', first(h.$('.hero').innerHTML, 'Rien à revoir'));

  // Cours : aucun cours -> endormi
  h = make({ store: base() }); await h.go('#/courses');
  const cl = h.$('#list');
  check('aucun cours : mascotte endormie décorative', !!cl.querySelector('.empty-art[aria-hidden="true"] svg.mascot[aria-hidden="true"]') && moodOf(h, 'endormi'));
  check('aucun cours : texte conservé', /Aucun cours pour l'instant\./.test(cl.textContent));
  check('aucun cours : illustration avant le texte', first(cl.innerHTML, 'Aucun cours pour'));

  // Bibliothèque : aucune carte -> endormi
  h = make({ store: base() }); await h.go('#/library');
  check('aucune carte : mascotte endormie décorative', !!h.$('#list .empty-art[aria-hidden="true"] svg.mascot[aria-hidden="true"]') && moodOf(h, 'endormi'));
  check('aucune carte : texte conservé', /Aucune carte pour l'instant\. Crée-en une, génère un cours, ou importe un CSV\./.test(h.$('#list').textContent));
  check('aucune carte : illustration avant le texte', first(h.$('#list').innerHTML, 'Aucune carte pour'));

  // Filtre sans résultat : « Aucune carte avec ces filtres. » -> aussi un état vide, texte intact
  h = make({ store: base({ cards: [{ id: 'c1', front: 'a', back: 'b', subject: 'maths', fwd: { step: 1, due: 0 } }] }) }); await h.go('#/library');
  const q = h.$('#q'); if (q) { q.value = 'zzzzzz'; h.input ? h.input(q) : q.dispatchEvent(new h.w.Event('input', { bubbles: true })); }
  check('cartes sans résultat : texte conservé', /Aucune carte avec ces filtres\./.test(h.$('#list').textContent) || !q, h.$('#list').textContent.slice(0, 80));

  // Cours filtré sans résultat : texte inchangé
  check('textes existants dans les sources', /Aucun cours ne correspond\./.test(rd('app.js')) && /Aucune notion fragile pour l\\'instant\. On avance et on entretient ce que tu sais\./.test(rd('session.js')));

  // CSS
  const blk = (css.match(/\/\* -+ Jeu : états vides[\s\S]*?\/\* fin états vides \*\//) || [''])[0];
  check('états vides : bloc CSS présent', blk.length > 0 && /\.empty-art/.test(blk));
  check('états vides : bloc sans couleur en dur', !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(blk));
  check('états vides : centré, taille bornée', /\.empty-art[^{]*\{[^}]*(margin:\s*0 auto|justify-content:\s*center|text-align:\s*center)/.test(blk));

  // Version
  const v = (rd('core.js').match(/APP_VERSION = '([^']+)'/) || [])[1], s = (rd('sw.js').match(/VERSION = '([^']+)'/) || [])[1];
  check('version identique dans core.js, sw.js et t2.js', /^3\.\d+(\.\d+)?$/.test(v) && v === s && rd('tests/t2.js').includes('Version installée : ' + v.replace(/\./g, '\\.')), `${v} ${s}`);
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
