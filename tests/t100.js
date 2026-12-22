/* Atelier de grammaire, lot 2, tâche 3 : l'écran des paliers 4 (nature d'un mot) et 5 (fonction d'un groupe) — run à choix dans gramscreen.js.
   Structure (cible marquée, puces fixes), juste / faux puis juste / deux échecs, même puce non revalidable, deux touches rapides sur Valider, aucune fuite (DOM et signalement) avant la révélation,
   séries P4 → P5 → « Maîtrisé ✔ », essai libre, rejeu, Quitter, retour arrière, sauvegarde importée à p = 5, contrastes de la cible. La solution vient de l'espion du harnais (window.__gramSpy). */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const J = x => JSON.stringify(x);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
(async () => {
  const base = o => ({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [], ...(o ? { gram: { ana: o } } : {}) } });
  const mk = async (o, seed) => { const h = make({ store: base(o) }); h.seen = []; h.w.__gramSpy = s => { h.last = s; h.seen.push(s); }; if (seed !== undefined) h.w.Math.random = lcg(seed); await h.wait(60); return h; };
  const open = async (p, seed, o) => { const h = await mk(o || { p, r: [], done: 0 }, seed); await h.go('#/gram/ana/' + p); return h; };
  const T0 = (await mk()).t, NATS = T0.GRAM_NATS, FNS = T0.GRAM_FNS, opts = h => h.last.target === 'nat' ? NATS : FNS;
  const app = h => h.$('#app'), nb = t => t.replace(/\u00a0/g, ' '), msg = h => nb((h.$('#gmsg') || { textContent: '' }).textContent), st = h => h.t.gramState('ana'), reps = h => h.t.db.settings.reports || [];
  const label = (h, id) => opts(h).find(o => o.id === id).label, chip = (h, id) => h.$('.gc[data-k="' + opts(h).findIndex(o => o.id === id) + '"]');
  const wrongs = h => opts(h).map(o => o.id).filter(id => id !== h.last.ans), marked = h => h.last.tgt.map((i, k) => (k && !h.last.tokens[i].glue ? ' ' : '') + h.last.tokens[i].w).join('');
  const ok = h => h.$('#gvalid').click(), next = h => { const b = h.$('#gnext'); if (b) b.click(); };
  const right = h => { chip(h, h.last.ans).click(); ok(h); }, fail1 = h => { chip(h, wrongs(h)[0]).click(); ok(h); }, fail2 = h => { fail1(h); chip(h, wrongs(h)[1]).click(); ok(h); };
  const series = (h, good, n = 5) => { for (let k = 0; k < n; k++) { if (good) right(h); else fail2(h); next(h); } return h.$('#grecap') ? h.$('#grecap').textContent.replace(/\s+/g, ' ') : ''; };
  const names = (txt, lbl) => new RegExp('(^|[^a-zà-ÿœ])' + lbl.replace(' du sujet', '') + 's?(?![a-zà-ÿœ])', 'i').test(txt);
  const noErr = (h, name) => { check('aucune erreur jsdom : ' + name, h.errors.length === 0, h.errors.join('|'));
    const t = app(h).textContent + ' ' + J(reps(h)); check('aucun « undefined » / « null » / « NaN » : ' + name, !/undefined|\bnull\b|NaN/.test(t), (t.match(/.{0,40}(undefined|\bnull\b|NaN).{0,40}/) || [''])[0]); };

  /* ---------- structure ---------- */
  for (const [p, q, name, list] of [[4, 'Quelle est la nature du mot marqué ?', 'mot marqué', NATS], [5, 'Quelle est la fonction du groupe marqué ?', 'groupe marqué', FNS]]) {
    const h = await open(p, 10 + p), cs = h.$$('.gc'), m = h.$$('.gmark'); noErr(h, 'question P' + p);
    check('P' + p + ' : énoncé fixe, titre, « Question 1 / 5 », mode concentré', nb(h.$('#gprompt').textContent) === q && /\u00a0\?$/.test(h.$('#gprompt').textContent) && h.$('h1').textContent === 'Grammaire · P' + p && /Question 1 \/ 5/.test(h.$('.atl-series').textContent) && h.w.document.body.classList.contains('focus'));
    check('P' + p + ' : la phrase est du texte (aucun bouton dedans), complète, dans l\'ordre', !h.$('#gsent button, #gsent a, #gsent [tabindex]') && h.$('#gsent').textContent.replace('▸', '') === h.last.text, h.$('#gsent').textContent);
    check('P' + p + ' : une seule cible, nommée « ' + name + ' », exactement les bons mots, avec ▸ masqué aux lecteurs d\'écran', m.length === 1 && m[0].getAttribute('aria-label') === name && m[0].getAttribute('role') === 'group' && m[0].textContent === '▸' + marked(h) && m[0].querySelector('.mk').getAttribute('aria-hidden') === 'true');
    check('P' + p + ' : puces = liste fixe et complète, boutons aria-pressed="false", groupe nommé', J(cs.map(b => b.textContent)) === J(list.map(o => o.label)) && cs.every(b => b.type === 'button' && b.getAttribute('aria-pressed') === 'false' && !b.disabled && b.className === 'gc') && h.$('#gchips').getAttribute('aria-label') === 'Réponses possibles');
    check('P' + p + ' : Valider désactivé sans choix, zone aria-live vide, aucun champ de saisie', h.$('#gvalid').disabled && h.$('#gmsg').getAttribute('aria-live') === 'polite' && msg(h) === '' && !h.$('#app input, #app textarea, #app select, #app [contenteditable]'));
    ok(h); check('P' + p + ' : toucher Valider sans choix ne compte rien', msg(h) === '' && st(h).done === 0);
    const a = chip(h, wrongs(h)[0]), b = chip(h, wrongs(h)[1]); a.click(); a.click();
    check('P' + p + ' : deux touches rapides sur la même puce : elle reste choisie (✓), Valider actif', a.getAttribute('aria-pressed') === 'true' && a.classList.contains('sel') && a.querySelector('.mk').textContent === '✓' && !h.$('#gvalid').disabled);
    b.click(); check('P' + p + ' : une seule puce choisie à la fois', h.$$('.gc[aria-pressed="true"]').length === 1 && b.getAttribute('aria-pressed') === 'true' && !a.querySelector('.mk'));
  }

  /* ---------- aucune fuite ---------- */
  for (const p of [4, 5]) {
    const h = await open(p, 400 + p, { p: 1, r: [], done: 0 }), shapes = new Set(), answers = new Set(); let bad = [], n = 0;
    for (let k = 0; k < 60; k++) { // questions successives, ouvertes et quittées sans répondre
      await h.go('#/gram'); await h.go('#/gram/ana/' + p); const s = h.last, html = h.$('#grun').innerHTML; n++; answers.add(s.ans);
      shapes.add(html.replace(/<div class="gsent[\s\S]*?(?=<div class="gchips")/, 'PHRASE')); // hors de la phrase : rien ne dépend de la question
      const sent = h.$('#gsent').innerHTML.replace(/(<span class="gx">)[^<]*(<\/span>)/g, '$1W$2').replace(/ (?=<|$)/g, '');
      const words = s.tokens.map(t => t.id), want = words.map(i => (i === s.tgt[0] ? '<span class="gmark" role="group" aria-label="' + (p === 4 ? 'mot' : 'groupe') + ' marqué"><span class="g1"><span class="mk" aria-hidden="true">▸</span>' : '') + '<span class="gx">W</span>' + (i === s.tgt[0] ? '</span>' : '') + (i === s.tgt[s.tgt.length - 1] ? '</span>' : '')).join('') + '.';
      if (sent !== want) bad.push(sent);
      if (html.includes(s.key) || html.includes('ana|')) bad.push('clé ' + s.key);
    }
    check('P' + p + ', DOM avant toute action : hors de la phrase il est identique pour ' + n + ' questions (' + answers.size + ' réponses différentes) ; dans la phrase, seuls les mots et la place du cadre changent', shapes.size === 1 && bad.length === 0 && answers.size === opts(h).length, shapes.size + ' ' + answers.size + ' ' + bad.slice(0, 2).join(' || '));
  }
  { let bad = [], n = 0; const h4 = await open(4, 71), h5 = await open(5, 72);
    for (const h of [h4, h5]) for (let k = 0; k < 40; k++) { n++; // 1ᵉʳ échec : ni le message, ni les puces, ni le signalement ne donnent la réponse
      const s = h.last, lbl = label(h, s.ans), wr = wrongs(h), x = wr[k % wr.length], before = h.$('#gsent').outerHTML, had = reps(h).length;
      const attrs = () => h.$$('#grun, #grun *').flatMap(e => [...e.attributes].map(a => a.name + '=' + a.value)).join('\n');
      h.$('#greport').click(); let r = reps(h)[had]; if (!r || r.answer !== (h === h4 ? 'mot' : 'groupe') + ' marqué : « ' + marked(h) + ' » ; aucune réponse choisie' || r.explanation !== '') bad.push('signalement sans action ' + J(r));
      chip(h, x).click(); ok(h); h.$('#greport').click(); r = reps(h)[had + 1];
      const others = h.$$('.gc').filter(b => b !== chip(h, x));
      if (names(msg(h), lbl)) bad.push('message : ' + lbl + ' : ' + msg(h));
      if (!r || names(r.answer.replace('« ' + marked(h) + ' »', '').replace('« ' + label(h, x) + ' »', ''), lbl) || names(r.explanation, lbl) || !r.answer.includes('réponse de l’élève : « ' + label(h, x) + ' »') || /bonne réponse/.test(J(r)) || r.explanation !== msg(h) || r.label !== 'Ma réponse' || !r.q.includes(s.text)) bad.push('signalement : ' + lbl + ' : ' + J(r));
      if (J(r).includes(J(s.key).slice(1, -1)) || /ana\||nat-|fn-/.test(J(r) + app(h).innerHTML)) bad.push('clé ou code');
      if (new RegExp('=(' + opts(h).map(o => o.id).join('|') + ')$', 'm').test(attrs())) bad.push('id de puce dans un attribut');
      if (!others.every(b => b.className === 'gc' && !b.querySelector('.mk, .sr') && !b.disabled) || h.$('#gsent').outerHTML !== before) bad.push('DOM changé hors de la puce choisie');
      right(h); if (h.$('#gnext').textContent === 'Voir le bilan') { next(h); h.$('#gagain').click(); if (h.last.p !== s.p) bad.push('palier changé'); } else next(h); }
    check('après un 1ᵉʳ échec (' + n + ' questions) : message, DOM et signalement sans la bonne réponse, ni clé, ni code', bad.length === 0 && n === 80, bad.length + ' ' + bad.slice(0, 3).join(' || ')); noErr(h4, 'fuites P4'); noErr(h5, 'fuites P5'); }

  /* ---------- un signalement par état : le bouton revient après chaque validation ---------- */
  for (const p of [2, 5]) { const h = await open(p, 90 + p), b = h.$('#greport'), txt = b.textContent, tell = () => { b.click(); b.click(); };
    const pick = i => p === 5 ? chip(h, i) : h.$('.gw[data-i="' + i + '"]'), bad = p === 5 ? wrongs(h) : h.last.tokens.map(t => t.id).filter(i => !h.t.gramDiagnose(h.last, [i]).ok);
    tell(); check('P' + p + ' : avant de répondre, un seul signalement, bouton désactivé', reps(h).length === 1 && b.disabled && /Merci/.test(b.textContent));
    pick(bad[0]).click(); check('P' + p + ' : choisir ne le réactive pas', b.disabled);
    ok(h); check('P' + p + ' : 1ᵉʳ échec : bouton réactivé, texte d\'origine', !b.disabled && b.textContent === txt); const m1 = msg(h); tell();
    check('P' + p + ' : le message d\'erreur vu est signalé, une seule fois', reps(h).length === 2 && reps(h)[1].explanation === m1 && m1.length > 20 && b.disabled);
    if (p === 2) pick(bad[0]).click(); pick(bad[1]).click(); ok(h); check('P' + p + ' : 2ᵉ échec : réactivé', !b.disabled && !!h.$('#gnext')); tell(); check('P' + p + ' : l\'explication est signalée, une seule fois', reps(h).length === 3 && reps(h)[2].explanation === msg(h) && msg(h) !== m1 && b.disabled); noErr(h, 'signalements P' + p); }

  /* ---------- anti-répétition du tirage de l'écran (gramNextRun) ---------- */
  { const h = await mk(), N = 2000, same = a => a.filter((s, i) => i && (s.text === a[i - 1].text || (s.gab === a[i - 1].gab && s.vid === a[i - 1].vid))).length; h.w.__gramSpy = s => h.seen.push(s);
    for (const p of [1, 2, 3, 4, 5]) { h.seen = []; const r1 = lcg(7000 + p); for (let k = 0; k < N; k++) h.t.gramNextRun(p, r1); const n = h.seen.length, rep = same(h.seen);
      h.seen = []; const r2 = lcg(7000 + p); for (let k = 0; k < N; k++) h.t.genGram('ana', p, r2, ''); // contre-épreuve : sans la clé précédente, l'échantillon contient des répétitions
      check('P' + p + ' : ' + N + ' tirages de suite, jamais la même phrase ni le même gabarit + verbe (sans protection : ' + same(h.seen) + ')', n === N && rep === 0 && same(h.seen) > 0, n + ' ' + rep); } }

  /* ---------- parcours ---------- */
  for (const p of [4, 5]) {
    let h = await open(p, 20 + p); right(h);
    check('P' + p + ' juste : « Bravo », puce ✓ (« , juste »), « Suivant » avec le focus, compté une fois', /^Bravo/.test(msg(h)) && chip(h, h.last.ans).classList.contains('ok') && /juste/.test(chip(h, h.last.ans).querySelector('.sr').textContent) && h.$('#gnext').textContent === 'Suivant' && h.w.document.activeElement === h.$('#gnext') && J(st(h).r) === '[1]' && h.$$('.gc').every(b => b.disabled));
    next(h); check('P' + p + ' : question 2, puces remises à zéro, focus sur l\'énoncé', /Question 2 \/ 5/.test(h.$('.atl-series').textContent) && !h.$('.gc[aria-pressed="true"]') && h.w.document.activeElement === h.$('#gprompt') && h.seen[0].text !== h.seen[1].text);
    const w = wrongs(h), a = chip(h, w[0]); a.click(); ok(h); const m1 = msg(h);
    check('P' + p + ' faux : message avec une question, puce ✗, Valider désactivé, focus sur la puce, rien d\'enregistré', /\?/.test(m1) && /Choisis une autre réponse, puis touche Valider\.$/.test(m1) && a.classList.contains('ko') && a.querySelector('.mk').textContent === '✗' && h.$('#gvalid').disabled && h.w.document.activeElement === a && st(h).done === 1, m1);
    a.click(); ok(h); check('P' + p + ' : la même puce ne se revalide pas', h.$('#gvalid').disabled && msg(h) === m1 && !h.$('#gnext') && st(h).done === 1);
    chip(h, w[1]).click(); const onNew = !h.$('#gvalid').disabled; a.click(); check('P' + p + ' : une autre puce réactive Valider ; revenir à la puce refusée le désactive', onNew && h.$('#gvalid').disabled && a.classList.contains('ko'));
    right(h); check('P' + p + ' faux puis juste : « Bien vu », erreur comptée', /^Bien vu/.test(msg(h)) && J(st(h).r) === '[1,0]' && h.$('#gnext').textContent === 'Continuer' && !h.$('.gc.rev, .gc.ko'));
    next(h); fail2(h); const c = chip(h, h.last.ans);
    check('P' + p + ' deux échecs : bonne puce marquée ! (« , bonne réponse »), explication, « Continuer »', h.$$('.gc.rev').length === 1 && c.classList.contains('rev') && c.querySelector('.mk').textContent === '!' && /bonne réponse/.test(c.querySelector('.sr').textContent) && /^Ce n’est toujours pas ça : la réponse marquée ! est la bonne\. /.test(msg(h)) && names(msg(h), label(h, h.last.ans)) && msg(h).includes(h.t.gramExplain(h.last)) && h.$('#gnext').textContent === 'Continuer' && J(st(h).r) === '[1,0,0]', msg(h));
    h.$('#greport').click(); const r = reps(h)[0];
    check('P' + p + ' : signalement après révélation : cible, réponse de l\'élève, bonne réponse, message vu', !!r && r.answer === (p === 4 ? 'mot' : 'groupe') + ' marqué : « ' + marked(h) + ' » ; réponse de l’élève : « ' + label(h, wrongs(h)[1]) + ' » ; bonne réponse affichée : « ' + label(h, h.last.ans) + ' »' && r.explanation === msg(h) && r.type === 'gram' && r.q.startsWith('Palier ' + p + ' ('), J(r));
    await h.go('#/settings'); Object.defineProperty(h.w.navigator, 'clipboard', { value: { writeText: async t => { h.copied = t; } }, configurable: true }); h.$('#repCopy').click(); await h.wait(20);
    check('P' + p + ' : « Copier la liste » : « Ma réponse » et « Message vu »', /Ma réponse : (mot|groupe) marqué : « /.test(h.copied) && /Message vu : /.test(h.copied), h.copied); noErr(h, 'parcours P' + p);
  }

  /* ---------- deux touches rapides (garde de 0,45 s active) ---------- */
  { const h = await mk({ p: 4, r: [], done: 0 }, 55); h.w.REVIZIO_NOGUARD = false; await h.go('#/gram/ana/4'); const w = wrongs(h);
    chip(h, w[0]).click(); check('garde : une puce touchée dès l\'apparition est ignorée', !h.$('.gc.sel')); await h.wait(480);
    chip(h, w[0]).click(); const v = h.$('#gvalid'); v.click(); v.click(); v.dispatchEvent(new h.w.MouseEvent('click', { bubbles: true }));
    check('deux touches rapides sur Valider : un seul échec, pas de révélation', !h.$('.gc.rev') && !h.$('#gnext') && !!h.$('.gc.ko') && st(h).done === 0);
    chip(h, h.last.ans).click(); v.click(); v.click(); h.$('#gnext').click();
    check('deux touches rapides sur la bonne réponse : un seul enregistrement, la question reste affichée', st(h).done === 1 && h.seen.length === 1 && !!h.$('#gnext')); await h.wait(480); next(h); check('… puis « Continuer » répond', h.seen.length === 2); }

  /* ---------- séries, maîtrise ---------- */
  { const h = await open(4, 61); let t = series(h, true);
    check('P4 réussi : palier 5 débloqué, « Continuer au palier 5 »', /Score : 5 sur 5/.test(t) && /Palier 5 débloqué !/.test(t) && st(h).p === 5 && !st(h).mastered && h.$('#gagain').textContent === 'Continuer au palier 5', t);
    h.$('#gagain').click(); check('… lance P5 (adresse, chip, puces de fonction)', h.w.location.hash === '#/gram/ana/5' && h.last.p === 5 && /Question 1 \/ 5/.test(h.$('.atl-series').textContent) && h.$$('.gc').length === 5);
    fail2(h); next(h); t = series(h, true, 4);
    check('P5 réussi (4 sur 5) : « Palier 5 validé ! », « Maîtrisé ✔ », pas de palier 6, « Rejouer »', /Score : 4 sur 5/.test(t) && /Série réussie/.test(t) && /Palier 5 validé !/.test(t) && /Maîtrisé ✔/.test(t) && !/Palier 6|palier 6|débloqué|bientôt/.test(t) && st(h).mastered && st(h).p === 5 && h.$('#gagain').textContent === 'Rejouer', t);
    await h.go('#/'); check('tuile d\'accueil : « Analyser ✔ · Accorder : palier 1 »', /Analyser ✔ · Accorder : palier 1/.test(nb(h.$('.atelier-tile[href="#/gram"]').textContent)));
    await h.go('#/gram/ana/5'); t = series(h, false); check('série ratée après la maîtrise : elle reste acquise et le bilan le dit', st(h).mastered && /reste maîtrisé/.test(t), t); noErr(h, 'maîtrise'); }
  { const h = await open(5, 62), t = series(h, false); check('P5 raté : il en faut 4, « Rejouer », pas de maîtrise', /Score : 0 sur 5/.test(t) && /Il en faut 4/.test(t) && !st(h).mastered && !/Maîtrisé/.test(t) && h.$('#gagain').textContent === 'Rejouer', t); }
  for (const [s, r, want] of [[4, [1, 0], 'Analyser : palier 4'], [5, [], 'Analyser : palier 5']]) { const h = await mk({ p: s, r, done: 20 }); check('tuile, p = ' + s + ' : « ' + want + ' »', nb(h.$('.atelier-tile[href="#/gram"]').textContent).includes(want)); }

  /* ---------- essai libre, rejeu, sortie, import ---------- */
  { const h = await open(5, 63, { p: 2, r: [1], done: 8 }); check('essai libre P5 : chip « Essai libre · 1 / 5 »', h.$('.atl-series').textContent === 'Essai libre · 1 / 5'); const t = series(h, false);
    check('essai libre P5 raté : palier et série inchangés', st(h).p === 2 && J(st(h).r) === '[1]' && !st(h).t && !st(h).mastered && /ta progression n’est pas modifiée/.test(t), t);
    h.$('#gagain').click(); const t2 = series(h, true); check('essai libre P5 réussi : palier 5 validé et « Maîtrisé ✔ »', /Essai libre réussi\. Palier 5 validé !/.test(t2) && /Maîtrisé ✔/.test(t2) && st(h).p === 5 && st(h).mastered, t2); }
  { const h = await open(4, 64, { p: 1, r: [], done: 0 }), t = series(h, true); check('essai libre P4 réussi : palier 5 débloqué', /Palier 4 validé ! Palier 5 débloqué\./.test(t) && st(h).p === 5 && h.$('#gagain').textContent === 'Continuer au palier 5', t); }
  { const h = await open(4, 65, { p: 5, r: [1, 1], done: 30 }); check('sauvegarde à p = 5 : P4 est un rejeu', /^Rejeu/.test(h.$('.atl-series').textContent)); const t = series(h, true); check('rejeu de P4 : série de P5 intacte', st(h).p === 5 && J(st(h).r) === '[1,1]' && /Rejeu terminé/.test(t)); await h.go('#/gram/ana/5'); check('reprise à P5 : « Question 3 / 5 »', /Question 3 \/ 5/.test(h.$('.atl-series').textContent)); }
  { const h = await mk({ p: 4, r: [1], done: 1 }, 66); await h.go('#/gram'); await h.go('#/gram/ana/4'); fail1(h); h.w.history.back(); await h.wait(80);
    check('retour arrière en cours de question : hub, rien d\'enregistré', h.w.location.hash === '#/gram' && !h.$('#grun') && st(h).done === 1 && J(st(h).r) === '[1]', h.w.location.hash);
    await h.go('#/gram/ana/4'); check('… puis reprise : même rang (2 / 5), question neuve sans marque ni message', /Question 2 \/ 5/.test(h.$('.atl-series').textContent) && msg(h) === '' && !h.$('.gc .mk')); right(h); check('… et la réponse compte', J(st(h).r) === '[1,1]'); noErr(h, 'retour arrière');
    next(h); let asked = ''; h.w.confirm = m => { asked = m; return true; }; h.$('.quit').click(); await h.wait(40); check('Quitter : confirmation, hub, rien de plus', /pas comptée/.test(asked) && h.w.location.hash === '#/gram' && st(h).done === 2); }

  /* ---------- CSS de la cible et des puces ---------- */
  check('CSS : contour des puces non choisies en --muted (≥ 4,5:1 sur la carte et sur le fond, contrôlé par t96)', /\nhtml \.gchips button\.gc \{[^}]*border-color: var\(--muted\)/.test(css));
  { const rule = sel => { const i = css.indexOf('\n' + sel + ' {'); return i < 0 ? '' : css.slice(i + 1, css.indexOf('}', i) + 1); }, m = rule('.gsent .gmark');
    check('CSS : la cible se voit sans la couleur (cadre 2 px, souligné 3 px, gras), même coupée sur deux lignes', /border: 2px solid var\(--link\)/.test(m) && /text-decoration: underline; text-decoration-thickness: 3px/.test(m) && /font-weight: 800/.test(m) && /box-decoration-break: clone/.test(m) && /white-space: nowrap/.test(rule('.gsent .gmark .g1')));
    check('CSS : les puces partagent les règles des mots-boutons (44 px, états, focus : contrastes contrôlés par t96)', ['', '.sel', '.ko', '.ok', '.rev', ':disabled', ':focus-visible'].every(x => css.includes('\nhtml .gchips button.gc' + x + ',\nhtml .gsent button.gw' + x + ' {')) && /min-width: 44px; min-height: 44px/.test(rule('html .gsent button.gw')) && /flex-wrap: wrap/.test(rule('.gchips')) && !/min-|height|width/.test(rule('html .gchips button.gc')));
    check('CSS : la marque d\'une puce est hors du flux (les puces ne bougent pas), titre sur une ligne', /position: absolute/.test(rule('html .gchips button.gc .mk')) && /white-space: nowrap/.test(rule('.gram-run .qtop .atl-title')));
    check('CSS : fond de la cible = fond d\'un mot choisi (contraste contrôlé par t96)', /color-mix\(in srgb, var\(--primary\) 12%, var\(--card\)\)/.test(m) && /color-mix\(in srgb, var\(--primary\) 12%, var\(--card\)\)/.test(rule('html .gsent button.gw.sel'))); }
  done();
})();
