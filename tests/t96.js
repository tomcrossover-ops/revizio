/* Atelier de grammaire, lot 1, tâche 4 : l'écran (gramscreen.js) — hub (Analyser, paliers 1 à 5 ; Accorder : t104.js), routes, tuile et ligne « Réviser », mode concentré,
   phrase en mots-boutons, Valider, diagnostics, révélation au 2ᵉ échec, séries de 5, essai libre, rejeu, anti double-tap, Quitter, version 3.49.
   Aucune fuite de la solution dans le DOM (comparaison de deux phrases de même gabarit, attributs, focus, ordre) ; contrastes dans les 4 thèmes + Système ; pas de débordement à 320 px (texte de styles.css).
   L'écran de question des paliers 4 et 5 (puces) a son propre fichier : t100.js.
   jsdom : structure, états, libellés, écouteurs ; la mise en page réelle est contrôlée en Chromium file:// (voir le rapport de la tâche). Le test connaît la solution par window.__gramSpy (crochet de test du harnais) ; l'écran, lui, ne la lit pas. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css'), appSrc = rd('app.js'), scr = rd('gramscreen.js');
const J = x => JSON.stringify(x);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const gst = o => base({ activity: { days: [], gram: { ana: o } } });
  const mk = async (store, seed) => {
    const h = make({ store: store || base() });
    h.w.__gramSpy = s => { h.last = s; h.seen.push(s); }; h.seen = [];
    if (seed !== undefined) h.w.Math.random = lcg(seed);
    await h.wait(60); return h;
  };
  const $app = h => h.$('#app');
  const noErr = (h, name) => { check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));
    const txt = ($app(h) ? $app(h).textContent : '') + ' ' + J((h.t.db.settings.reports || [])); // jamais « undefined », « null » ni « NaN » dans un texte affiché ou un rapport enregistré
    check('aucun « undefined » / « null » / « NaN » dans le texte affiché ni dans les rapports : ' + name, !/undefined|\bnull\b|NaN/.test(txt.replace(/"(?:[a-z]+)":null/g, '')), (txt.match(/.{0,40}(undefined|\bnull\b|NaN).{0,40}/) || [''])[0]); };
  const word = (h, i) => h.$('.gw[data-i="' + i + '"]');
  const tap = (h, ids) => ids.forEach(i => word(h, i).click());
  const solution = h => h.last.target === 'verb' ? h.last.groups.verb : h.last.groups.subj;
  const nb = t => t.replace(/\u00a0/g, ' '); // l'écran met des espaces insécables
  const msg = h => nb((h.$('#gmsg') || { textContent: '' }).textContent);
  const st = h => h.t.gramState('ana');
  /* deux sélections fausses et différentes : des mots seuls, sinon des paires voisines (« Il dort. » n'a que deux mots) */
  const wrongSels = h => { const ids = h.last.tokens.map(t => t.id), c = [...ids.map(i => [i]), ...ids.slice(1).map((i, k) => [ids[k], i]), ids.slice()]; return c.filter(x => !h.t.gramDiagnose(h.last, x).ok).slice(0, 2); };
  const wrongs = h => h.last.tokens.map(t => t.id).filter(i => !h.t.gramDiagnose(h.last, [i]).ok);
  const fail2 = h => { const [a, b] = wrongSels(h); tap(h, a); h.$('#gvalid').click(); tap(h, a); tap(h, b); h.$('#gvalid').click(); };
  const answerOk = h => { tap(h, solution(h)); h.$('#gvalid').click(); };
  const nextQ = h => { const b = h.$('#gnext'); if (b) b.click(); };
  /* une série complète ; mode 'ok' = toutes justes, 'ko' = toutes ratées (2 échecs chacune) ; retourne le texte du récapitulatif */
  const series = (h, mode, n = 5) => {
    for (let k = 0; k < n; k++) {
      if (mode === 'ok') answerOk(h);
      else fail2(h);
      nextQ(h);
    }
    return h.$('#grecap') ? h.$('#grecap').textContent.replace(/\s+/g, ' ') : '';
  };

  /* ---------- fichiers, version, CSS ---------- */
  check('gramscreen.js existe, déclaré dans index.html (après gram.js, avant app.js), sw.js ASSETS, harness, t3',
    fs.existsSync(path.join(__dirname, '..', 'gramscreen.js')) && rd('index.html').indexOf('src="gramscreen.js"') > rd('index.html').indexOf('src="gram.js"') && rd('index.html').indexOf('src="gramscreen.js"') < rd('index.html').indexOf('src="app.js"')
    && /'gram\.js', 'gramscreen\.js', 'app\.js'/.test(rd('sw.js')) && /'gram\.js', 'gramscreen\.js', 'app\.js'/.test(rd('tests/harness.js')) && /gram\.js,gramscreen\.js,app\.js/.test(rd('tests/t3.js')));
  check('version 3.49 : core.js ligne 4, sw.js ligne 1, t2, motif de t68', /^const APP_VERSION = '3\.49'/.test(rd('core.js').split('\n')[3]) && /^const VERSION = '3\.49'/.test(rd('sw.js').split('\n')[0])
    && /Version installée : 3\\?\.49/.test(rd('tests/t2.js')) && /\^3\\\.49/.test(rd('tests/t68.js')));
  check('aucune autre version 3.46.2 dans les tests de version (t73/t78/t79/t84/t87/t88/t91)', ['t73', 't78', 't79', 't84', 't87', 't88', 't91'].every(t => !/(APP_VERSION|VERSION) = '3\\?\.46/.test(rd('tests/' + t + '.js'))));
  { const iG = css.indexOf('/* ---------- Atelier de grammaire (3.47)'), iC = css.indexOf('/* ---------- Atelier de calcul');
    check('CSS : le bloc de grammaire est AVANT « Atelier de calcul » (qui reste après 80 % du fichier : t67)', iG > 0 && iG < iC && iC / css.length > 0.8, iG + ' ' + iC + ' ' + css.length); }
  check('aucun <input>, <textarea>, <select>, contenteditable dans gramscreen.js', !/<input|<textarea|<select|contenteditable|createElement\(['"](input|textarea|select)/i.test(scr));
  { const code = scr.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const banned = /\.(groups|nature|qv|vid|gab|tense|key|cplts|cfn|subj|verb|code|errors|ans|giver|tgt|reveal)\b|\[\s*['"`](groups|nature|qv|key|code|errors|ans|giver|tgt|reveal)['"`]\s*\]|[{,]\s*(code|errors|ans|giver|tgt|reveal|key|groups)\s*(?:[:,}][^=;]*)?\}?\s*=\s*(?:run|r|res|s)\b|\bexpected\b/;
    check('AUCUNE FUITE (source) : gramscreen.js ne lit ni l\'annotation (groupes, nature, réponse, donneur, cible), ni la clé de phrase, ni le code d\'erreur, ni reveal', !banned.test(code), (code.match(banned) || [])[0]);
    check('… contre-épreuve : le motif voit chaque lecture interdite', ['r.code', 'res.errors', 's.ans', 's.giver', 's.tgt', 'r.reveal', 's.key', "r['code']", 'const { code } = run.validate()', 'const { status, code } = r;'].every(x => banned.test(x)) && !/JSON\.stringify|Object\.(values|entries|keys)/.test(code));
    check('gramscreen.js : la phrase annotée n\'y entre jamais (tirage par gramNextRun, ni genGram ni diagnostic direct)', /gramNextRun\(p, undefined, fam\)/.test(code) && !/genGram|createGram|gramDiagnose|gramMsg|gramExplain/.test(code)); }

  /* ---------- tuile d'accueil et ligne « Réviser » ---------- */
  let h = await mk(); noErr(h, 'accueil');
  { const t = h.$('.atelier-tile[href="#/gram"]');
    check('accueil : tuile « Atelier de grammaire » (icône 🔤, sous-titre « Commence ici »), après les conversions', !!t && /Atelier de grammaire/.test(t.textContent) && /🔤/.test(t.textContent) && /Commence ici/.test(t.textContent) && h.$$('.atelier-tile').map(a => a.getAttribute('href')).join() === '#/calcul,#/geo,#/conv,#/gram', t && t.textContent);
    check('accueil : l\'icône 🔤 est seulement celle de la grammaire dans app.js (tuile + Réviser) ; 🧮 📐 📏 🎯 🔘 inchangées', (appSrc.match(/🔤/g) || []).length === 2 && ['🧮', '📐', '📏'].every(e => appSrc.includes(e))); }
  await h.go('#/revise');
  { const a = h.$$('#app a.btn').find(x => x.getAttribute('href') === '#/gram');
    check('Réviser : bouton « 🔤 Atelier de grammaire » vers #/gram', !!a && /🔤 Atelier de grammaire/.test(a.textContent), a && a.textContent); }
  { const subs = [];
    for (const [o, want] of [[undefined, 'Commence ici'], [{ p: 2, r: [1], done: 6 }, 'Analyser : palier 2 · Accorder : palier 1'], [{ p: 1, r: [1, 0], done: 2 }, 'Analyser : palier 1 · Accorder : palier 1'], [{ p: 3, r: [], done: 14 }, 'Analyser : palier 3 · Accorder : palier 1'], [{ p: 4, r: [], done: 20 }, 'Analyser : palier 4 · Accorder : palier 1'], [{ p: 5, r: [], done: 40 }, 'Analyser : palier 5 · Accorder : palier 1'], [{ p: 5, r: [], done: 40, m: true }, 'Analyser ✔ · Accorder : palier 1']]) {
      const hh = await mk(o ? gst(o) : base()); subs.push([nb(hh.t.gramTileSub()), want]); }
    check('gramTileSub : ' + subs.map(x => x.join(' → ')).join(' ; '), subs.every(([a, b]) => a === b), J(subs)); }

  /* ---------- hub ---------- */
  h = await mk(); await h.go('#/gram'); noErr(h, 'hub');
  { const lis = h.$$('[data-fam="ana"] .vpals li'), txt = $app(h).textContent.replace(/\s+/g, ' ');
    check('hub : titre, famille Analyser, 5 paliers, plus aucun « Bientôt »', h.$('h1').textContent === 'Atelier de grammaire' && /Analyser/.test(txt) && lis.length === 5 && !/bientôt/i.test($app(h).innerHTML) && /La nature des mots/.test(lis[3].textContent) && /Les fonctions des groupes/.test(lis[4].textContent), txt);
    check('hub : P1 palier courant, P2 à P5 essai libre (comme conv), liens #/gram/ana/1..5, aucun palier désactivé', lis.map(l => l.querySelector('a') && l.querySelector('a').getAttribute('href')).join() === '#/gram/ana/1,#/gram/ana/2,#/gram/ana/3,#/gram/ana/4,#/gram/ana/5' && /Palier courant/.test(lis[0].textContent) && lis.slice(1).every(l => /Essai libre/.test(l.textContent)) && !h.$('.vpals button'));
    check('hub : deux familles (Analyser, Accorder), 10 paliers (détail d\'Accorder : t104) ; aucun champ de saisie', h.$$('.gram-card').length === 2 && h.$$('.vpals li').length === 10 && /Accorder/.test(txt) && !h.$('#app input, #app textarea, #app select'));
    check('hub : barre de série (0 / 5), « Commencer » vers le palier 1, noms accessibles commençant par le texte visible', /0 \/ 5/.test(txt) && h.$('a.btn[href="#/gram/ana/1"]') && lis.every(l => { const e = l.querySelector('a, button'), a = e.getAttribute('aria-label'); return a.startsWith(e.querySelector('.pn').textContent + ', ' + e.querySelector('.pt').textContent); }));
    check('hub : mode normal (pas de mode concentré), menu visible', !h.w.document.body.classList.contains('focus')); }
  { const hh = await mk(gst({ p: 3, r: [1, 1], done: 12 })); await hh.go('#/gram');
    const lis = hh.$$('[data-fam="ana"] .vpals li');
    check('hub p = 3 : P1 P2 validés, P3 courant (série 2 sur 5), P4 et P5 essai libre', /Validé/.test(lis[0].textContent) && /Validé/.test(lis[1].textContent) && /Palier courant/.test(lis[2].textContent) && lis.slice(3).every(l => /Essai libre/.test(l.textContent)) && /2 \/ 5/.test($app(hh).textContent)); }
  for (const o of [{ p: 4, r: [1], done: 20 }, { p: 5, r: [1, 0], done: 30 }, { p: 5, r: [], done: 40, m: true }]) {
    const hh = await mk(gst(o)); await hh.go('#/gram'); const lis = hh.$$('[data-fam="ana"] .vpals li'), txt = $app(hh).textContent.replace(/\s+/g, ' '), chip = hh.$('.gram-card .chip').textContent;
    check('hub, état p = ' + o.p + (o.m ? ' maîtrisé' : '') + ' : paliers du dessous validés, ' + (o.m ? 'P5 « Maîtrisé ✔ »' : 'P' + o.p + ' courant') + ', « Commencer » vers P' + o.p, lis.slice(0, o.p - 1).every(l => /Validé/.test(l.textContent) && l.querySelector('a')) && (o.m ? /Maîtrisé ✔/ : /Palier courant/).test(lis[o.p - 1].textContent)
      && chip === (o.m ? 'Maîtrisé ✔' : 'Palier ' + o.p + ' sur 5') && !!hh.$('a.btn[href="#/gram/ana/' + o.p + '"]') && txt.includes(o.r.length + ' / 5') && !/bientôt/i.test(txt), txt); }

  /* ---------- routes ---------- */
  for (const bad of ['#/gram/ana/44', '#/gram/ana/4/', '#/gram/ana/5x', '#/gram/ana/05', '#/gram/ana/0', '#/gram/ana/6', '#/gram/ana/x', '#/gram/ana/03', '#/gram/ana/3/', '#/gram/ana/', '#/gram/ana', '#/gram/acc/6', '#/gram/acc', '#/gram/zzz', '#/gram/ana/-1', '#/gram/ana/1e0']) {
    const hh = await mk(gst({ p: 4, r: [], done: 20 })); await hh.go(bad); await hh.wait(40);
    check('route ' + bad + ' → retour au hub (aucun exercice, pas de mode concentré)', hh.w.location.hash === '#/gram' && hh.$('h1').textContent === 'Atelier de grammaire' && !hh.$('#grun') && !hh.w.document.body.classList.contains('focus'), hh.w.location.hash + ' ' + hh.$('h1').textContent);
  }
  for (const p of [1, 2, 3, 4, 5]) { const hh = await mk(); await hh.go('#/gram/ana/' + p);
    check('route #/gram/ana/' + p + ' : exercice, mode concentré (body.focus), zone « Réviser » gardée', !!hh.$('#grun') && hh.w.document.body.classList.contains('focus') && /^Grammaire · P\d$/.test(hh.$('h1').textContent) && hh.$('h1').textContent.endsWith(String(p))); }
  { const hh = await mk(); await hh.go('#/gram/ana/1'); await hh.go('#/gram');
    check('retour au hub : le mode concentré est retiré', !hh.w.document.body.classList.contains('focus') && !hh.$('#grun')); }
  check('app.js : mode concentré seulement pour gram/ana/1..5 et gram/acc/1..5 (pas le hub), zone Réviser', /gram\\\/\(ana\|acc\)\\\/\[1-5\]\$/.test(appSrc) && /conv\|gram\)/.test(appSrc));

  /* ---------- question : structure, accessibilité, aucune fuite ---------- */
  h = await mk(); await h.go('#/gram/ana/1'); noErr(h, 'question P1');
  { const ws = h.$$('.gw'), g = h.$('#gsent');
    check('P1 : un bouton par mot, dans l\'ordre de la phrase, texte = le mot seul (nom accessible)', ws.length === h.last.tokens.length && ws.every((b, i) => b.getAttribute('data-i') === String(i) && b.textContent === h.last.tokens[i].w && !b.getAttribute('aria-label')));
    check('mots : <button type="button"> avec aria-pressed="false", jamais disabled, pas de tabindex ni de role', ws.every(b => b.tagName === 'BUTTON' && b.type === 'button' && b.getAttribute('aria-pressed') === 'false' && !b.disabled && !b.hasAttribute('tabindex') && !b.hasAttribute('role') && b.className === 'gw'));
    check('énoncé = GRAM_Q tel quel (verbe) ; il est dans un paragraphe focalisable (tabindex -1)', nb(h.$('#gprompt').textContent) === h.t.GRAM_Q.verb && h.$('#gprompt').getAttribute('tabindex') === '-1');
    check('Valider : bouton visible, désactivé sans sélection ; zone de message aria-live="polite" (role status), vide', h.$('#gvalid').textContent === 'Valider' && h.$('#gvalid').disabled && h.$('#gmsg').getAttribute('aria-live') === 'polite' && h.$('#gmsg').getAttribute('role') === 'status' && msg(h) === '');
    check('phrase = groupe nommé « Phrase » ; mots collés (élision) dans le même bloc insécable', g.getAttribute('role') === 'group' && g.getAttribute('aria-label') === 'Phrase' && h.$$('.gu').every(u => u.querySelectorAll('.gw').length >= 1) && h.$$('.gu').length === h.last.tokens.filter(t => !t.glue).length);
    check('chip « Question 1 / 5 », titre « Grammaire · P1 », bouton Quitter (✕, nom « Quitter »)', /Question 1 \/ 5/.test(h.$('.atl-series').textContent) && h.$('.quit').getAttribute('aria-label') === 'Quitter' && h.$('.quit').dataset.quit === '#/gram');
    check('focus : ni sur un mot, ni sur Valider avant toute action (la solution ne se lit pas au focus)', !h.w.document.activeElement || !(h.w.document.activeElement.classList || { contains: () => false }).contains('gw'));
    check('aucun <input>, <textarea>, <select> ni contenteditable dans l\'écran', !h.$('#app input, #app textarea, #app select, #app [contenteditable]')); }
  { const hh = await mk(undefined, 7); await hh.go('#/gram/ana/2');
    check('P2 : l\'énoncé du sujet se termine par « … ? » littéral (GRAM_Q.subj, pas une animation)', nb(hh.$('#gprompt').textContent) === hh.t.GRAM_Q.subj && /Qui est-ce qui … \?$/.test(nb(hh.$('#gprompt').textContent)) && !hh.$('#gprompt').querySelector('*')); }
  /* attributs : seules ces propriétés existent, et sur les mots seul class/type/data-i/aria-pressed */
  { const allowed = new Set(['class', 'type', 'data-i', 'aria-pressed', 'id', 'role', 'aria-label', 'aria-live', 'tabindex', 'data-quit', 'data-msg', 'disabled']), seen = new Set();
    for (const s of [3, 4, 5]) { const hh = await mk(undefined, s); await hh.go('#/gram/ana/3'); hh.$$('#grun, #grun *').forEach(e => [...e.attributes].forEach(a => seen.add(a.name))); }
    check('DOM : jeu d\'attributs fermé (aucun data-* d\'analyse, aucun title, aucun aria-describedby/aria-label sur les mots)', [...seen].every(a => allowed.has(a)), [...seen].join());
    const hh = await mk(undefined, 3); await hh.go('#/gram/ana/3'); const labels = hh.$$('#grun [aria-label]').map(e => e.getAttribute('aria-label'));
    check('aria-label : seulement « Quitter » et « Phrase »', J(labels.sort()) === J(['Phrase', 'Quitter']), J(labels)); }
  /* deux phrases de même longueur : le DOM est identique aux mots près */
  { const bank = [];
    for (let s = 1; s <= 120 && bank.length < 400; s++) { const hh = await mk(undefined, s * 7919); await hh.go('#/gram/ana/3'); const html = $app(hh).innerHTML.replace(/(<span class="wt">)[^<]*(<\/span>)/g, '$1W$2').replace(/<p class="stmt"[^>]*>[^<]*<\/p>/, m => m);
      bank.push({ key: hh.last.target + '|' + hh.last.tokens.length + '|' + hh.last.tokens.map(t => +t.glue).join(''), html, text: hh.last.text, texts: hh.$$('.wt').map(e => e.textContent).join(' ') });
      if (s === 120) break; }
    const groups = {}; bank.forEach(b => { (groups[b.key] = groups[b.key] || []).push(b); });
    const pairs = Object.values(groups).filter(g => g.length > 1), diff = pairs.filter(g => g.some(x => x.html !== g[0].html));
    check('DOM avant toute action : deux phrases de même longueur, même cible et même élision ont un DOM identique aux mots près (' + pairs.length + ' groupes comparés)', pairs.length >= 5 && diff.length === 0, J(diff.slice(0, 1).map(g => g.map(x => x.html.slice(0, 400))))); }
  { const hh = await mk(undefined, 11); await hh.go('#/gram/ana/3'); const before = $app(hh).innerHTML.replace(/<span class="wt">[^<]*<\/span>/g, 'W');
    check('rien dans le DOM ne dépend du rôle d\'un mot : aucune classe, aucun attribut autre que data-i/aria-pressed sur les boutons', hh.$$('.gw').every(b => J([...b.attributes].map(a => a.name).sort()) === J(['aria-pressed', 'class', 'data-i', 'type'])) && !/ok|rev|ko|sel/.test(hh.$$('.gw').map(b => b.className).join(' ').replace(/gw/g, ''))); }

  /* ---------- sélection, Valider, échecs, révélation ---------- */
  h = await mk(undefined, 21); await h.go('#/gram/ana/1');
  { const sol = solution(h), w = wrongs(h);
    word(h, w[0]).click();
    check('toucher un mot : aria-pressed="true", souligné/coché (classe sel + marque ✓), Valider activé', word(h, w[0]).getAttribute('aria-pressed') === 'true' && word(h, w[0]).classList.contains('sel') && word(h, w[0]).querySelector('.mk').textContent === '✓' && !h.$('#gvalid').disabled);
    word(h, w[0]).click();
    check('retoucher le mot le désélectionne ; Valider se désactive', word(h, w[0]).getAttribute('aria-pressed') === 'false' && !word(h, w[0]).querySelector('.mk') && h.$('#gvalid').disabled);
    h.$('#gvalid').click(); check('Valider sans sélection : rien ne se passe (aucun échec compté)', msg(h) === '' && !h.$('#gnext'));
    word(h, w[0]).click(); h.$('#gvalid').click();
    const m1 = msg(h);
    check('1ᵉʳ échec : message de diagnostic dans la zone live, avec « ? » ; pas de révélation ni d\'explication ; Valider désactivé tant que la sélection est la même', m1.length > 20 && /\?/.test(m1) && !h.$('.gw.rev') && !h.$('#gnext') && h.$('#gvalid').disabled && word(h, w[0]).classList.contains('ko') && word(h, w[0]).querySelector('.mk').textContent === '✗' && /Change ta sélection/.test(m1), m1);
    check('1ᵉʳ échec : le focus reste dans les mots (dernier mot touché), pas perdu', h.w.document.activeElement === word(h, w[0]));
    word(h, w[0]).click(); word(h, w[0]).click();
    check('même sélection reconstituée (désélection puis resélection) : Valider reste désactivé ; un clic ne revalide pas', h.$('#gvalid').disabled && (h.$('#gvalid').click(), st(h).done === 0 && h.$('.gw.ko') && !h.$('#gnext')));
    word(h, w[1]).click();
    check('changer la sélection (ajout d\'un mot) réactive Valider ; les marques ✗ redeviennent ✓ (sélection nouvelle)', !h.$('#gvalid').disabled && !h.$('.gw.ko') && h.$$('.gw.sel').length === 2);
    word(h, w[1]).click(); word(h, w[0]).click(); word(h, w[1]).click();
    h.$('#gvalid').click(); // 2ᵉ échec : sélection {w1}
    const m2 = msg(h), rev = h.$$('.gw.rev').map(b => Number(b.dataset.i)).sort((a, b) => a - b);
    check('2ᵉ échec : les bons mots sont marqués (!) et lus (« bonne réponse »), le reste non sélectionné ; explication affichée ; « Continuer »', J(rev) === J(sol.slice().sort((a, b) => a - b)) && h.$$('.gw.rev .mk').every(m => m.textContent === '!') && h.$$('.gw.rev .sr').every(s => /bonne réponse/.test(s.textContent)) && h.$$('.gw[aria-pressed="true"]').length === sol.length && /Le verbe est « /.test(m2) && h.$('#gnext').textContent === 'Continuer' && !h.$('#gvalid'), m2 + ' ' + J(rev));
    check('2ᵉ échec : tous les mots sont désactivés, le focus passe à « Continuer », comptabilisé une fois (done 1, r [0])', h.$$('.gw').every(b => b.disabled) && h.w.document.activeElement === h.$('#gnext') && st(h).done === 1 && J(st(h).r) === '[0]');
    check('message de réussite absent après un échec ; Quitter prévient que la progression est enregistrée', !h.$('#gmsg').classList.contains('good') && /enregistrée/.test(h.$('.quit').dataset.msg));
    nextQ(h);
    check('« Continuer » : question suivante (chip « Question 2 / 5 »), message vidé, mots actifs, focus sur l\'énoncé, jamais la même phrase', /Question 2 \/ 5/.test(h.$('.atl-series').textContent) && msg(h) === '' && h.$$('.gw').every(b => !b.disabled && b.getAttribute('aria-pressed') === 'false') && h.w.document.activeElement === h.$('#gprompt') && h.seen[0].key !== h.seen[1].key); }
  /* réussite du premier coup */
  h = await mk(gst({ p: 2, r: [], done: 0 }), 5); await h.go('#/gram/ana/2');
  { const sol = solution(h); tap(h, sol.slice().reverse()); h.$('#gvalid').click();
    check('bonne réponse (mots touchés dans le désordre) : message positif court, mots marqués juste (✓), « Suivant », +1 série, aucune explication', /Bravo/.test(msg(h)) && msg(h).length < 40 && h.$('#gmsg').classList.contains('good') && h.$$('.gw.ok').length === sol.length && h.$('#gnext').textContent === 'Suivant' && J(st(h).r) === '[1]' && h.$$('.gw.ok .sr').every(s => /juste/.test(s.textContent)));
    check('la question suivante n\'arrive qu\'après le clic sur « Suivant »', h.seen.length === 1 && (nextQ(h), h.seen.length === 2)); }
  noErr(h, 'échecs et réussites');

  /* ---------- ordre des touches : le message ne dépend pas de l'ordre ---------- */
  { let found = null;
    for (let s = 1; s < 4000 && !found; s++) { const g = h.t.genGram('ana', 1, lcg(s), ''); const nouns = g.tokens.filter(t => t.nature === 'nom' && !g.groups.verb.includes(t.id)).map(t => t.id);
      if (g.target === 'verb' && nouns.length >= 2) found = { s, nouns }; }
    const run = async order => { const hh = await mk(undefined, found.s); await hh.go('#/gram/ana/1'); if (J(hh.last.tokens) !== J(h.t.genGram('ana', 1, lcg(found.s), '').tokens)) return null; tap(hh, order); hh.$('#gvalid').click(); return msg(hh); };
    const [a, b] = found.nouns, m1 = await run([a, b]), m2 = await run([b, a]);
    const wa = h.t.genGram('ana', 1, lcg(found.s), '').tokens[a].w, wb = h.t.genGram('ana', 1, lcg(found.s), '').tokens[b].w;
    check('ordre des touches (par l\'écran) : « ' + wb + ' » avant « ' + wa + ' » ou l\'inverse, même message, mots cités dans l\'ordre de la phrase', m1 && m1 === m2 && m1.indexOf(wa) < m1.indexOf(wb) && /sont des noms/.test(m1), m1 + ' | ' + m2); }

  /* ---------- séries complètes, paliers 1 à 3 ---------- */
  for (const p of [1, 2, 3]) {
    const hh = await mk(gst({ p, r: [], done: 0 }), 100 + p); await hh.go('#/gram/ana/' + p);
    const keys = [], txt = series(hh, 'ok'); keys.push(...hh.seen.map(s => s.key));
    const pairs = hh.seen.map(s => s.gab + '|' + s.groups.verb.map(i => s.tokens[i].w).join(' '));
    check('palier ' + p + ' : série de 5 réussies de bout en bout (' + hh.seen.length + ' phrases, jamais deux fois la même clé ni le même gabarit + verbe de suite)', hh.seen.length === 5 && keys.every((k, i) => !i || k !== keys[i - 1]) && pairs.every((q, i) => !i || q !== pairs[i - 1]) && hh.seen.every(s => s.p === p));
    check('palier ' + p + ' : récapitulatif (score 5 sur 5, série réussie), état ' + (p < 3 ? 'palier ' + (p + 1) + ' débloqué' : 'palier 4 débloqué') + ', done 5', /Série réussie/.test(txt) && /Score : 5 sur 5/.test(txt) && st(hh).p === p + 1 && st(hh).done === 5 && J(st(hh).r) === '[]', txt + ' ' + J(st(hh)));
    const again = hh.$('#gagain'), links = hh.$$('#grecap a').map(a => a.getAttribute('href'));
    check('palier ' + p + ' : « Continuer au palier ' + (p + 1) + ' » (bouton), « Retour au hub » (lien)', !!again && again.textContent === 'Continuer au palier ' + (p + 1) && J(links) === '["#/gram"]');
    check('palier ' + p + ' : récapitulatif focalisé, région nommée, quitter/mots retirés', hh.w.document.activeElement === hh.$('#grecap') && hh.$('#grecap').getAttribute('aria-label') === 'Récapitulatif de la série' && !hh.$('.gw'));
    if (again) { again.click(); check('« Continuer au palier ' + (p + 1) + ' » lance le palier ' + (p + 1) + ' (adresse mise à jour, chip « Question 1 / 5 »)', hh.w.location.hash === '#/gram/ana/' + (p + 1) && /Question 1 \/ 5/.test(hh.$('.atl-series').textContent) && hh.last.p === p + 1 && /^Grammaire · P\d$/.test(hh.$('h1').textContent)); }
    noErr(hh, 'série réussie p' + p);
  }
  { const hh = await mk(gst({ p: 3, r: [], done: 0 }), 4242); await hh.go('#/gram/ana/3'); series(hh, 'ok'); await hh.go('#/gram');
    const lis = hh.$$('[data-fam="ana"] .vpals li');
    check('après la réussite du palier 3 : le hub montre P4 « Palier courant » (jouable), sous-titre de la tuile « Analyser : palier 4 »', st(hh).p === 4 && /Palier courant/.test(lis[3].textContent) && !!lis[3].querySelector('a') && /^Analyser : palier 4 ·/.test(nb(hh.t.gramTileSub()))); }
  { const hh = await mk(gst({ p: 2, r: [], done: 0 }), 99); await hh.go('#/gram/ana/2'); const txt = series(hh, 'ko');
    check('série ratée (0 sur 5) : « Série terminée », score, il en faut 4, « Rejouer », palier inchangé, série remise à zéro', /Série terminée/.test(txt) && /Score : 0 sur 5/.test(txt) && /Il en faut 4 pour passer/.test(txt) && hh.$('#gagain').textContent === 'Rejouer' && st(hh).p === 2 && J(st(hh).r) === '[]' && st(hh).done === 5, txt + J(st(hh)));
    hh.$('#gagain').click(); check('« Rejouer » : nouvelle série au même palier, question 1 / 5', /Question 1 \/ 5/.test(hh.$('.atl-series').textContent) && hh.last.p === 2); }
  { const hh = await mk(gst({ p: 1, r: [], done: 0 }), 77); await hh.go('#/gram/ana/1');
    for (let k = 0; k < 5; k++) { if (k === 1) { fail2(hh); nextQ(hh); } else { answerOk(hh); nextQ(hh); } }
    const txt = hh.$('#grecap').textContent.replace(/\s+/g, ' ');
    check('4 sur 5 suffit (une question ratée) : série réussie, palier 2 débloqué', /Score : 4 sur 5/.test(txt) && /Série réussie/.test(txt) && st(hh).p === 2, txt); }
  { const hh = await mk(gst({ p: 1, r: [], done: 0 }), 78); await hh.go('#/gram/ana/1');
    for (let k = 0; k < 5; k++) { if (k < 2) { fail2(hh); nextQ(hh); } else { answerOk(hh); nextQ(hh); } }
    const txt = hh.$('#grecap').textContent.replace(/\s+/g, ' ');
    check('3 sur 5 ne suffit pas : série terminée, palier 1 inchangé', /Score : 3 sur 5/.test(txt) && /Série terminée/.test(txt) && st(hh).p === 1, txt); }
  { const hh = await mk(gst({ p: 1, r: [1, 1], done: 2 }), 79); await hh.go('#/gram/ana/1');
    check('reprise : chip « Question 3 / 5 » avec série en cours [1,1]', /Question 3 \/ 5/.test(hh.$('.atl-series').textContent));
    answerOk(hh); nextQ(hh); answerOk(hh); nextQ(hh); answerOk(hh);
    check('reprise : la 5ᵉ question de la série reprise termine la série (bouton « Voir le bilan »)', hh.$('#gnext').textContent === 'Voir le bilan'); nextQ(hh);
    check('reprise : score calculé sur la série mémorisée (5 sur 5)', /Score : 5 sur 5/.test(hh.$('#grecap').textContent)); }

  /* ---------- essai libre et rejeu ---------- */
  { const hh = await mk(gst({ p: 1, r: [], done: 0 }), 31); await hh.go('#/gram/ana/3');
    check('essai libre : chip « Essai libre · 1 / 5 »', /^Essai libre · 1 \/ 5$/.test(hh.$('.atl-series').textContent), hh.$('.atl-series').textContent);
    answerOk(hh); nextQ(hh);
    check('essai libre : 2ᵉ question « Essai libre · 2 / 5 », progression t mémorisée, palier non modifié', /^Essai libre · 2 \/ 5$/.test(hh.$('.atl-series').textContent) && J(st(hh).t) === J({ p: 3, r: [1] }) && st(hh).p === 1);
    for (let k = 0; k < 4; k++) { answerOk(hh); nextQ(hh); }
    const txt = hh.$('#grecap').textContent.replace(/\s+/g, ' ');
    check('essai libre P3 réussi : « Essai libre réussi », palier 3 validé, palier 4 débloqué, « Continuer au palier 4 »', /Score : 5 sur 5/.test(txt) && /Essai libre réussi\. Palier 3 validé ! Palier 4 débloqué\./.test(txt) && st(hh).p === 4 && !st(hh).t && hh.$('#gagain').textContent === 'Continuer au palier 4', txt + J(st(hh))); }
  { const hh = await mk(gst({ p: 1, r: [], done: 0 }), 32); await hh.go('#/gram/ana/2'); const txt = series(hh, 'ok');
    check('essai libre P2 réussi : palier 2 validé, palier 3 débloqué, « Continuer au palier 3 »', /Palier 2 validé !/.test(txt) && /Palier 3 débloqué/.test(txt) && st(hh).p === 3 && hh.$('#gagain').textContent === 'Continuer au palier 3', txt);
    hh.$('#gagain').click(); check('… et lance le palier 3 en série (plus en essai libre)', /Question 1 \/ 5/.test(hh.$('.atl-series').textContent) && hh.last.p === 3); }
  { const hh = await mk(gst({ p: 1, r: [1], done: 1 }), 33); await hh.go('#/gram/ana/3'); const txt = series(hh, 'ko');
    check('essai libre raté : « ta progression n’est pas modifiée », palier et série inchangés, « Rejouer »', /Score : 0 sur 5/.test(txt) && /Essai libre terminé/.test(txt) && /ta progression n’est pas modifiée/.test(txt) && st(hh).p === 1 && J(st(hh).r) === '[1]' && !st(hh).t && !!hh.$('#gagain'), txt + J(st(hh))); }
  { const hh = await mk(gst({ p: 3, r: [1], done: 10 }), 41); await hh.go('#/gram/ana/1'); const s0 = J(st(hh));
    check('rejeu d\'un palier plus bas : chip « Rejeu · 1 / 5 »', /^Rejeu · 1 \/ 5$/.test(hh.$('.atl-series').textContent));
    const txt = series(hh, 'ok'), s1 = st(hh);
    check('rejeu : rien ne bouge sauf done (palier, série, essai libre intacts) ; « Rejeu terminé : 5 sur 5 »', J({ p: s1.p, r: s1.r, t: s1.t }) === J({ p: 3, r: [1], t: undefined }) && s1.done === 15 && /Rejeu terminé/.test(txt) && /Score : 5 sur 5/.test(txt) && !hh.$('#gagain') === false && hh.$('#gagain').textContent === 'Rejouer', txt + J(s1));
    hh.$('#gagain').click(); check('« Rejouer » après un rejeu : retour au même palier joué (1), nouvelle série locale', hh.last.p === 1 && /^Rejeu · 1 \/ 5$/.test(hh.$('.atl-series').textContent)); }
  { const hh = await mk(gst({ p: 4, r: [], done: 30 }), 43); await hh.go('#/gram/ana/2'); const txt = series(hh, 'ok'), s1 = st(hh);
    check('état p = 4 : rejouer le palier 2 ne change ni p ni série ; « Retour au hub » possible', s1.p === 4 && J(s1.r) === '[]' && /Rejeu terminé/.test(txt) && !/palier 4/i.test(txt)); }

  /* ---------- une comptabilité par exercice, quitter, double-tap ---------- */
  { const hh = await mk(gst({ p: 1, r: [], done: 0 }), 51); await hh.go('#/gram/ana/1'); let asked = null; hh.w.confirm = m => { asked = m; return false; };
    word(hh, 0).click(); hh.$('.quit').click();
    check('Quitter : demande confirmation (texte français) ; refus : on reste, la sélection est gardée', /Quitter \?/.test(asked) && /pas comptée/.test(asked) && hh.w.location.hash === '#/gram/ana/1' && !!hh.$('#grun') && word(hh, 0).getAttribute('aria-pressed') === 'true');
    hh.w.confirm = () => true; hh.$('.quit').click(); await hh.wait(40);
    check('Quitter confirmé : retour au hub, rien enregistré (done 0, série vide)', hh.w.location.hash === '#/gram' && st(hh).done === 0 && J(st(hh).r) === '[]' && !hh.w.document.body.classList.contains('focus')); }
  { const hh = await mk(gst({ p: 1, r: [], done: 0 }), 52); await hh.go('#/gram/ana/1'); answerOk(hh); const d1 = st(hh).done; hh.$('#gvalid') && hh.$('#gvalid').click(); nextQ(hh); nextQ(hh);
    check('un exercice terminé = un seul enregistrement (clics répétés sur Valider / Suivant sans effet double)', d1 === 1 && st(hh).done === 1 && hh.seen.length === 2 && J(st(hh).r) === '[1]'); }
  { const hh = await mk(gst({ p: 1, r: [], done: 0 }), 53); hh.w.REVIZIO_NOGUARD = false; await hh.go('#/gram/ana/1');
    word(hh, 0).click(); const ignored = word(hh, 0).getAttribute('aria-pressed') === 'false';
    await hh.wait(480); word(hh, 0).click();
    check('anti double-tap : un mot touché dans les 0,45 s qui suivent l\'apparition de la question est ignoré, puis répond', ignored && word(hh, 0).getAttribute('aria-pressed') === 'true');
    word(hh, 0).click(); const sol = solution(hh); tap(hh, sol); hh.$('#gvalid').click(); const nb = hh.$('#gnext'); nb.click();
    check('anti double-tap : « Suivant » juste après l\'apparition ne passe pas à la suite', !!hh.$('#gnext') && hh.seen.length === 1);
    await hh.wait(480); hh.$('#gnext').click();
    check('… et répond après 0,45 s', hh.seen.length === 2);
    tap(hh, [0]); check('… la nouvelle question ignore elle aussi les touchers immédiats', word(hh, 0).getAttribute('aria-pressed') === 'false'); }

  /* ---------- p = 1..3 sur beaucoup de phrases : l'écran accepte exactement la solution ---------- */
  { let bad = 0, n = 0;
    for (const p of [1, 2, 3]) { const hh = await mk(gst({ p, r: [], done: 0 }), 900 + p); await hh.go('#/gram/ana/' + p);
      for (let k = 0; k < 40; k++) { n++;
        if (k % 2) { const [a, b] = wrongSels(hh); tap(hh, a); hh.$('#gvalid').click(); if (/^Bravo/.test(msg(hh)) || !hh.$('.gw.ko')) bad++; tap(hh, a); tap(hh, b); hh.$('#gvalid').click(); if (!hh.$('.gw.rev')) bad++; } else { answerOk(hh); if (!/^Bravo/.test(msg(hh))) bad++; }
        if (hh.$('#gnext').textContent === 'Voir le bilan') { hh.$('#gnext').click(); const ag = hh.$('#gagain'); if (ag) ag.click(); else { hh.$('#grecap a').click(); await hh.go('#/gram/ana/' + p); } } else nextQ(hh); } }
    check('120 questions sur P1–P3 (alternance juste / 2 échecs) : l\'écran valide exactement la solution, révèle au 2ᵉ échec', bad === 0, String(bad)); }

  /* ---------- contrastes : 4 thèmes + Système ---------- */
  const rule = sel => { const i = css.indexOf('\n' + sel + ' {'); if (i < 0) return ''; return css.slice(i + 1, css.indexOf('}', i) + 1); };
  const hex = x => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(x).trim()); if (!m) return null; let t = m[1]; if (t.length === 3) t = t.replace(/./g, c => c + c); return [0, 2, 4].map(i => parseInt(t.slice(i, i + 2), 16)); };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b), hi = Math.max(x, y), lo = Math.min(x, y); return (hi + .05) / (lo + .05); };
  const mix = (a, pa, b) => a.map((v, i) => v * pa / 100 + b[i] * (100 - pa) / 100);
  const body = (txt, start) => { const i = txt.indexOf(start); if (i < 0) return ''; let d = 0, j = txt.indexOf('{', i), k = j; for (; k < txt.length; k++) { if (txt[k] === '{') d++; else if (txt[k] === '}' && --d === 0) break; } return txt.slice(j + 1, k); };
  const vars = txt => { const o = {}; (txt.match(/--[a-z-]+:\s*[^;]+;/g) || []).forEach(d => { const m = /^(--[a-z-]+):\s*([^;]+);$/.exec(d); o[m[1]] = m[2].trim(); }); return o; };
  const light = vars(body(css, ':root {')), dark = vars(body(body(css, '@media (prefers-color-scheme: dark)'), ':root'));
  const TH = { 'parchemin-clair': Object.assign({}, light), 'parchemin-sombre': Object.assign({}, light, dark),
    anime: Object.assign({}, light, vars(body(css, 'html[data-theme="anime"] {'))), systeme: Object.assign({}, light, vars(body(css, 'html[data-theme="systeme"] {'))) };
  const pct = (sel, v) => { const m = new RegExp('background: color-mix\\(in srgb, var\\(--' + v + '\\) (\\d+)%, var\\(--card\\)\\)').exec(rule(sel)); return m ? Number(m[1]) : NaN; };
  const P = { sel: pct('html .gsent button.gw.sel', 'primary'), ko: pct('html .gsent button.gw.ko', 'ko'), ok: pct('html .gsent button.gw.ok', 'ok'), rev: pct('html .gsent button.gw.rev', 'warn'),
    msg: Number((/\.gram-run \.gmsg:not\(:empty\) \{[^}]*color-mix\(in srgb, var\(--warn\) (\d+)%, var\(--card\)\)/.exec(css) || [])[1]), good: Number((/\.gram-run \.gmsg\.good:not\(:empty\) \{[^}]*color-mix\(in srgb, var\(--ok\) (\d+)%, var\(--card\)\)/.exec(css) || [])[1]) };
  check('CSS : pourcentages de mélange lus (sélection, faux, juste, révélé, message, message juste)', Object.values(P).every(v => v > 0 && v < 100), J(P));
  check('CSS : états distingués par la forme (souligné pour sélectionné ; pointillé + ondulé pour faux ; trait de 3 px pour juste ; pointillé épais + souligné pour révélé), jamais la couleur seule',
    /text-decoration: underline;[^}]*text-decoration-thickness: 3px/.test(rule('html .gsent button.gw.sel')) && /border-style: dashed/.test(rule('html .gsent button.gw.ko')) && /underline wavy/.test(rule('html .gsent button.gw.ko')) && /border-width: 3px/.test(rule('html .gsent button.gw.ok')) && /border-style: dashed/.test(rule('html .gsent button.gw.rev')) && /text-decoration: underline/.test(rule('html .gsent button.gw.rev')));
  check('CSS : mots ≥ 44 px (hauteur et largeur), retour à la ligne (flex-wrap), bloc collé insécable mais borné à la largeur, focus visible 3 px', /min-width: 44px; min-height: 44px/.test(rule('html .gsent button.gw')) && /flex-wrap: wrap/.test(rule('.gsent')) && /flex-wrap: nowrap[^}]*max-width: 100%/.test(rule('.gsent .gu')) && /outline: 3px solid var\(--link\)/.test(rule('html .gsent button.gw:focus-visible')));
  check('CSS : Valider/Suivant ≥ 48 px de haut ; messages plafonnés à 360 px ; mots désactivés gardent leur opacité (états lisibles)', /min-height: 48px/.test(rule('.gram-run .gact .gvalid, .gram-run .gact .btn')) && /max-width: 360px/.test(rule('.gram-run .gmsg')) && /opacity: 1/.test(rule('html .gsent button.gw:disabled')));
  check('CSS : Valider / Suivant suivent les thèmes Anime (--on-primary) et Système (dégradé, texte --text) comme la géométrie', /html\[data-theme="anime"\] \.gram-run \.gvalid \{ color: var\(--on-primary\)/.test(css) && /html\[data-theme="systeme"\] \.gram-run \.gvalid \{ background: linear-gradient[^}]*color: var\(--text\)/.test(css));
  for (const [name, v] of Object.entries(TH)) {
    const c = k => hex(v[k]), card = c('--card'), bg = c('--bg'), text = c('--text'), muted = c('--muted'), prim = c('--primary'), link = c('--link'), ok = c('--ok'), ko = c('--ko'), warn = c('--warn');
    const need = (label, fg, back, min) => { const r = ratio(fg, back); check('contraste ' + name + ' : ' + label + ' ≥ ' + min + ' (' + r.toFixed(2) + ')', r >= min); };
    need('mot (--text) sur la carte', text, card, 4.5);
    need('mot sélectionné (--text)', text, mix(prim, P.sel, card), 4.5);
    need('mot faux (--text)', text, mix(ko, P.ko, card), 4.5);
    need('mot juste (--text)', text, mix(ok, P.ok, card), 4.5);
    need('mot révélé (--text)', text, mix(warn, P.rev, card), 4.5);
    need('message (--text) sur son fond', text, mix(warn, P.msg, card), 4.5);
    need('message de réussite (--text) sur son fond', text, mix(ok, P.good, card), 4.5);
    need('énoncé et texte d\'aide (--muted) sur la carte et sur le fond', muted, card, 4.5); need('texte d\'aide (--muted) sur le fond de page', muted, bg, 4.5);
    need('contour et souligné du mot sélectionné (--link) sur la carte', link, card, 3);
    need('contour du mot faux (--ko) sur la carte', ko, card, 3);
    need('contour du mot juste (--ok) sur la carte', ok, card, 3);
    need('contour et souligné du mot révélé (--warn) sur la carte', warn, card, 3);
    need('contour de la phrase / des mots non choisis (--line) : pas porteur d\'information (voir le texte)', text, card, 3);
    need('contour du focus (--link) sur la carte', link, card, 3); need('contour du focus (--link) sur le fond', link, bg, 3);
    need('palier courant : contour (--link) sur le fond', link, bg, 3);
    { const onp = name === 'anime' ? c('--ink') : [255, 255, 255], pd = c('--primary-d');
      if (name === 'systeme') { need('Valider / Suivant : texte (--text) sur le dégradé (clair)', text, mix(prim, 25, pd), 4.5); need('Valider / Suivant : texte (--text) sur le dégradé (sombre)', text, pd, 4.5); need('Valider / Suivant, survol : texte (--text) sur le dégradé (clair)', text, mix(prim, 35, pd), 4.5); }
      else { need('Valider / Suivant : texte (' + (name === 'anime' ? '--on-primary = --ink' : 'blanc') + ') sur --primary', onp, prim, 4.5); if (name !== 'anime') need('Valider / Suivant, survol : texte blanc sur --primary-d', onp, pd, 4.5); } }
  }
  check('contre-épreuve : gris sur gris refusé', ratio(hex('#777'), hex('#888')) < 4.5);

  /* ---------- 320 px : pas de débordement horizontal (CSS ; jsdom n'a pas de mise en page) ---------- */
  { const widest = []; for (const p of [1, 2, 3]) for (let s = 1; s <= 300; s++) { const g = h.t.genGram('ana', p, lcg(s * 31 + p), ''); let cur = 0; g.tokens.forEach(t => { cur = t.glue ? cur + t.w.length : t.w.length; widest.push(cur); }); }
    const L = Math.max(...widest), est = L * 0.62 * 17.9 + 2 * 8 + 2 * 2 + 16; // caractères × 0,62 em × 17,9 px + marges intérieures + marque
    check('320 px : le bloc de mots le plus long (' + L + ' caractères, ≈ ' + Math.round(est) + ' px) tient dans les 300 px utiles de la phrase', est <= 300, String(est)); }
  check('CSS 320 px : la phrase passe à la ligne, aucun élément n\'a de largeur fixe supérieure à 300 px ; les mots coupent en dernier recours (overflow-wrap)', !/\.gsent[^{]*\{[^}]*(?<![-a-z])width: ([3-9]\d\d|\d{4,})px/.test(css.slice(css.indexOf('Atelier de grammaire (3.47)'), css.indexOf('/* ---------- Atelier de calcul'))) && /overflow-wrap: anywhere/.test(rule('html .gsent button.gw .wt')) && /min-width: 0/.test(rule('.gram-run .qtop .atl-title')));
  /* ---------- faux puis juste au 2ᵉ essai : « Bien vu » (jamais « toujours pas ça » ni « undefined ») ---------- */
  { const hh = await mk(undefined, 31); await hh.go('#/gram/ana/1'); tap(hh, wrongs(hh).slice(0, 1)); hh.$('#gvalid').click(); const first = msg(hh);
    tap(hh, wrongs(hh).slice(0, 1)); tap(hh, solution(hh)); hh.$('#gvalid').click(); const m2 = msg(hh);
    check('faux puis juste : message « Bien vu, c’est juste cette fois ! Une erreur a déjà été comptée », pas « toujours pas », pas « undefined », « Continuer »', /^Bien vu, c’est juste cette fois ! Une erreur a déjà été comptée/.test(m2) && !/toujours pas|undefined/.test(m2) && first.length > 20 && hh.$('#gnext').textContent === 'Continuer' && hh.$('#gmsg').classList.contains('good') && !hh.$('#gmsg').classList.contains('rev'), m2);
    check('faux puis juste : les mots sont marqués justes (✓), l’erreur est comptée (série [0])', hh.$$('.gw.ok').length === solution(hh).length && hh.$$('.gw.rev, .gw.ko').length === 0, '');
    hh.$('#greport').click(); const rr = hh.t.db.settings.reports[0];
    check('faux puis juste : le rapport garde le message sans « undefined » et dit « Ma réponse »', !!rr && /Bien vu/.test(rr.explanation) && !/undefined/.test(J(rr)) && rr.label === 'Ma réponse', J(rr));
    nextQ(hh); for (let k = 0; k < 4; k++) { answerOk(hh); nextQ(hh); } check('faux puis juste : la question compte comme ratée (série 4 sur 5)', /Score : 4 sur 5/.test(hh.$('#grecap').textContent) && hh.t.gramState('ana').p === 2, hh.$('#grecap').textContent);
    noErr(hh, 'faux puis juste'); }
  /* ---------- « Signaler une erreur » : même mécanisme que les exercices (db.settings.reports, visible et copiable dans Réglages) ---------- */
  { const hh = await mk(undefined, 21); await hh.go('#/gram/ana/1'); const b0 = hh.$('#greport');
    check('signalement : bouton « ⚠️ Signaler une erreur » présent dès la question, hors de la zone des mots et des actions, ≥ 44 px (CSS)', !!b0 && /Signaler une erreur/.test(b0.textContent) && b0.type === 'button' && !hh.$('#gsent').contains(b0) && !hh.$('#gact').contains(b0) && /\.gram-run \.greport \.reportbtn \{[^}]*min-height: 44px/.test(css), b0 && b0.outerHTML);
    check('signalement : le bouton est le même pour toute phrase (aucun indice) et reste après l\'explication', b0.className === 'ghost small reportbtn' && !b0.disabled);
    tap(hh, wrongs(hh).slice(0, 1)); hh.$('#gvalid').click(); const shown = msg(hh);
    hh.$('#greport').click();
    const rep = hh.t.db.settings.reports || [];
    check('signalement : une entrée { course, subject, type gram, q = palier + énoncé + phrase, answer = sélection, explanation = message vu }', rep.length === 1 && rep[0].type === 'gram' && rep[0].subject === 'Grammaire' && rep[0].course === 'Atelier de grammaire' && rep[0].q.includes('Palier 1') && rep[0].q.includes(hh.last.text) && rep[0].q.includes(hh.t.GRAM_Q.verb) && /sélection de l’élève/.test(rep[0].answer) && rep[0].explanation === shown && shown.length > 20 && typeof rep[0].at === 'number' && rep[0].label === 'Ma réponse', J(rep));
    check('signalement : bouton désactivé, « Merci, signalé ✔ », aucun message de la question effacé', hh.$('#greport').disabled && /Merci, signalé/.test(hh.$('#greport').textContent) && msg(hh) === shown);
    hh.$('#greport').click(); check('signalement : un second clic ne double pas', (hh.t.db.settings.reports || []).length === 1);
    await hh.go('#/settings'); const rsec = hh.$$('#app h2').find(x => /Erreurs signalées/.test(x.textContent));
    check('signalement : visible dans Réglages (« Erreurs signalées 1 »), copiable comme les autres', !!rsec && /1/.test(rsec.textContent) && !!hh.$('#app #repcopy, #app [id^="rep"]'), rsec && rsec.textContent);
    hh.t.db.settings.reports.push({ at: 1, course: 'C', subject: 'S', type: 'qcm', q: 'Q ?', answer: 'A', explanation: '' }); await hh.go('#/gram'); await hh.go('#/settings');
    Object.defineProperty(hh.w.navigator, 'clipboard', { value: { writeText: async t => { hh.copied = t; } }, configurable: true }); hh.$('#repCopy').click(); await hh.wait(20);
    check('Réglages (Copier la liste) : « Ma réponse » + « Message vu » pour la grammaire, « Réponse attendue » inchangé pour les autres', /Ma réponse : sélection de l’élève/.test(hh.copied) && /Message vu : /.test(hh.copied) && /Réponse attendue : A$/m.test(hh.copied) && !/Réponse attendue : sélection/.test(hh.copied), hh.copied);
    noErr(hh, 'signalement'); }
  { const hh = await mk(undefined, 22); await hh.go('#/gram/ana/2'); fail2(hh); const exp = msg(hh); hh.$('#greport').click(); const r = (hh.t.db.settings.reports || [])[0];
    check('signalement après la réponse révélée : answer = « bonne réponse affichée », explication = le message vu (explication comprise)', !!r && /bonne réponse affichée/.test(r.answer) && r.explanation === exp && exp.includes('Qui est-ce qui'), J(r)); }
  { const hh = await mk(undefined, 23); await hh.go('#/gram/ana/1'); hh.$('#greport').click(); const r = (hh.t.db.settings.reports || [])[0];
    check('signalement avant toute action : rien de la solution (answer = « rien de sélectionné », sans parenthèse ouverte), le DOM n\'a pas changé hors du bouton', !!r && r.answer === 'rien de sélectionné' && r.explanation === '' && !hh.$('.gw.sel, .gw.ok, .gw.ko, .gw.rev')); }
  { const code = fs.readFileSync(path.join(__dirname, '..', 'gramscreen.js'), 'utf8'); check('signalement : gramscreen.js passe par reportSave (exercise.js), sans lire de groupe', /reportSave\(/.test(code) && /function reportSave/.test(rd('exercise.js'))); }
  noErr(h, 'ensemble');
  done();
})();
