const { make, check, done } = require('./harness');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const mk = store => make({ store: store || base() });
  const J = x => JSON.stringify(x);
  const P = true, F = false;
  const play = (T, oks, p) => { let last; for (const ok of oks) last = T.convFinish(p || T.convState().p, ok); return last; };

  let h = mk(); await h.wait(80); let T = h.t;
  check('API exposée', ['convState', 'convFinish', 'normConv', 'mergeConv', 'normSeries', 'mergeSeries'].every(k => typeof T[k] === 'function'));
  check('constantes : série 5, passage 4, palier max 5, paliers jouables 5 (lot 2 : aires et volumes)', T.CONV_SERIES === 5 && T.CONV_PASS === 4 && T.CONV_MAXP === 5 && T.CONV_LIVEP === 5, [T.CONV_SERIES, T.CONV_PASS, T.CONV_MAXP, T.CONV_LIVEP].join());

  /* défauts et erreurs */
  check('défauts : convState d\'un db neuf', J(T.convState()) === J({ p: 1, r: [], done: 0, mastered: false }), J(T.convState()));
  check('défauts : db.activity.conv normalisé à {}', J(T.db.activity.conv) === '{}', J(T.db.activity.conv));
  check('convState ne crée rien', J(T.db.activity.conv) === '{}');
  for (const bad of [0, 6, 7, 1.5, '1', NaN, -1, null, undefined, Infinity, [1], {}]) {
    let threw = false; try { T.convFinish(bad, true); } catch (e) { threw = e.name === 'RangeError'; }
    check('convFinish : palier ' + J(bad) + ' hors 1..5 ou non entier lève RangeError', threw);
  }
  check('rien touché après les erreurs (ni état, ni XP, ni objectif)', J(T.db.activity.conv) === '{}' && T.db.activity.xp === 0 && T.questState().qs === 0);

  /* séries de 5, passage à 4 */
  let r = T.convFinish(1, true);
  check('1re question : continue, r [1], done 1', r.series === 'continue' && r.p === 1 && J(r.r) === '[1]' && T.convState().done === 1, J(r));
  h = mk(); await h.wait(80); T = h.t;
  r = play(T, [P, P, P, P, F]);
  check('4 réussites + 1 échec : palier 2, r []', r.series === 'passed' && r.p === 2 && J(r.r) === '[]' && T.convState().p === 2, J(r));
  h = mk(); await h.wait(80); T = h.t;
  for (let i = 0; i < 4; i++) r = T.convFinish(1, true);
  check('après 4 réussites : la série continue (5 questions)', r.series === 'continue' && J(r.r) === '[1,1,1,1]' && T.convState().p === 1, J(r));
  r = T.convFinish(1, true);
  check('5 sur 5 : palier 2', r.series === 'passed' && r.p === 2 && J(r.r) === '[]', J(r));
  h = mk(); await h.wait(80); T = h.t;
  r = play(T, [P, P, P, F, F]);
  check('3 sur 5 : failed, même palier, r []', r.series === 'failed' && r.p === 1 && J(r.r) === '[]' && T.convState().p === 1, J(r));
  r = play(T, [F, P, P, P, P]);
  check('4 sur 5 avec erreur au début : passed', r.series === 'passed' && T.convState().p === 2);
  r = play(T, [F, F, F, F, F]);
  check('0 sur 5 : failed', r.series === 'failed' && T.convState().p === 2);
  check('done compte toutes les questions (3 séries de 5 = 15)', T.convState().done === 15, T.convState().done);

  /* paliers 1 à 5 : chaque série réussie monte d'un palier, la réussite du palier 5 pose la maîtrise (lot 2 : aires et volumes) */
  h = mk(); await h.wait(80); T = h.t;
  play(T, [P, P, P, P, P]); play(T, [P, P, P, P, P]);
  check('palier 3 atteint', T.convState().p === 3 && !T.convState().mastered);
  r = play(T, [P, P, P, P, P]);
  check('palier 3 réussi : series passed, p passe à 4 (aires), r [], m absent', r.series === 'passed' && r.p === 4 && J(r.r) === '[]' && T.convState().p === 4 && !T.convState().mastered && T.db.activity.conv.m === undefined, J(r) + J(T.db.activity.conv));
  r = play(T, [P, P, F, P, P]);
  check('palier 4 réussi (4 sur 5) : passed, p passe à 5 (volumes), m absent', r.series === 'passed' && r.p === 5 && T.convState().p === 5 && T.convState().r.length === 0 && !T.convState().mastered && T.db.activity.conv.m === undefined, J(r) + J(T.db.activity.conv));
  r = play(T, [F, F, F, F, F]);
  check('palier 5 raté : failed, p 5, pas de maîtrise', r.series === 'failed' && r.p === 5 && J(T.db.activity.conv.p) === '5' && !T.convState().mastered && T.db.activity.conv.m === undefined);
  r = play(T, [P, P, F, P, P]);
  check('palier 5 réussi : passed, maîtrise posée (m), p reste 5, r []', r.series === 'passed' && r.p === 5 && J(r.r) === '[]' && T.convState().mastered === true && T.db.activity.conv.m === true, J(r) + J(T.db.activity.conv));
  for (let i = 0; i < 10; i++) play(T, [P, P, P, P, P]);
  check('p ne dépasse jamais CONV_MAXP (5), la maîtrise reste posée', T.convState().p === 5 && T.db.activity.conv.m === true && T.convState().mastered);
  r = play(T, [F, F, F, F, F]);
  check('une série ratée après la maîtrise ne la retire pas', r.series === 'failed' && r.p === 5 && T.db.activity.conv.m === true);
  check('la série suivante repart bien de zéro (jamais bloqué)', (() => { const x = T.convFinish(5, true); return x.series === 'continue' && J(x.r) === '[1]'; })());
  h = mk(); await h.wait(80); T = h.t;
  T.db.activity.conv = { p: 4, r: [], done: 0 };
  check('palier 4 raté (3 sur 5) : failed, p reste 4, m jamais posé avant le palier 5', (() => { const x = play(T, [P, P, P, F, F]); return x.series === 'failed' && x.p === 4 && T.db.activity.conv.m === undefined; })());

  /* p 4 ou 5 venu d'une sauvegarde (autre appareil) : lu tel quel, les paliers plus bas sont des rejeux */
  h = mk(); await h.wait(80); T = h.t;
  T.db.activity.conv = { p: 5, r: [1], done: 7, m: true };
  check('convState : p 5 maîtrisé lu fidèlement', J(T.convState()) === J({ p: 5, r: [1], done: 7, mastered: true }), J(T.convState()));
  r = T.convFinish(3, true);
  check('p 5 maîtrisé déjà acquis : jouer le palier 3 est un rejeu (p, r, m intacts, done +1)', r.series === 'continue' && r.p === 5 && J(r.r) === '[1]' && T.db.activity.conv.m === true && T.convState().done === 8 && J(T.db.activity.conv) === J({ p: 5, r: [1], done: 8, m: true }), J(T.db.activity.conv));
  T.db.activity.conv = { p: 4, r: [], done: 2 };
  for (let i = 0; i < 8; i++) T.convFinish(3, i % 2 === 0);
  check('p 4 : les rejeux ne font ni monter ni descendre', J(T.db.activity.conv) === J({ p: 4, r: [], done: 10 }), J(T.db.activity.conv));

  /* rejeu d'un palier inférieur */
  h = mk(); await h.wait(80); T = h.t;
  play(T, [P, P, P, P, P]); play(T, [P, P, P, P, P]); // p 3
  T.convFinish(3, true); T.convFinish(3, false);
  const before = T.convState(), qs0 = T.questState().qs, xp0 = T.db.activity.xp;
  r = T.convFinish(1, true);
  let after = T.convState();
  check('rejeu palier 1 : continue, r et p intacts', r.series === 'continue' && r.p === 3 && J(after.r) === '[1,0]' && after.p === 3, J(r) + J(after));
  check('rejeu : done +1, objectif +1, XP si réussi', after.done === before.done + 1 && T.questState().qs === qs0 + 1 && T.db.activity.xp >= xp0 + T.XP_GAIN.quizOk);
  T.convFinish(2, false);
  check('rejeu raté : r intact, done +1', J(T.convState().r) === '[1,0]' && T.convState().done === before.done + 2);
  for (let i = 0; i < 8; i++) T.convFinish(1, i % 2 === 0);
  check('rejeu répété ne fait jamais avancer ni échouer la série', J(T.convState().r) === '[1,0]' && T.convState().p === 3);

  /* essai libre : au-dessus du palier débloqué (p > courant), la progression ne bouge pas */
  h = mk(); await h.wait(80); T = h.t;
  play(T, [P, P, P, P, P]); T.convFinish(2, true); T.convFinish(2, false); // p 2, r [1,0], done 7
  { const b = T.convState(), qsB = T.questState().qs, xpB = T.db.activity.xp;
    r = T.convFinish(3, true); const aft = T.convState();
    check('essai libre (3 au-dessus de 2) : pas d\'erreur, continue, p/r/m intacts', r.series === 'continue' && r.p === 2 && J(r.r) === '[1,0]' && aft.p === 2 && J(aft.r) === '[1,0]' && !aft.mastered && T.db.activity.conv.m === undefined, J(r) + J(aft));
    check('essai libre : done +1, objectif +1, XP si juste', aft.done === b.done + 1 && T.questState().qs === qsB + 1 && T.db.activity.xp >= xpB + T.XP_GAIN.quizOk);
    T.convFinish(3, false);
    check('essai libre raté : seulement done +1', J(T.convState().r) === '[1,0]' && T.convState().p === 2 && T.convState().done === b.done + 2);
    check('essai libre : t suit l\'essai (3.44.3)', J(T.convState().t) === J({ p: 3, r: [1, 0] }));
    T.convFinish(3, true); T.convFinish(3, true); r = T.convFinish(3, true);
    check('essai libre : série d\'essai réussie (1,0,1,1,1 : 4 sur 5) : palier 3 validé : p passe à 4, jamais de maîtrise, r [] et t supprimé (3.44.3)', r.series === 'passed' && r.p === 4 && T.convState().p === 4 && !T.convState().mastered && J(T.convState().r) === '[]' && T.convState().t === undefined && T.db.activity.conv.m === undefined, J(r) + J(T.db.activity.conv)); }
  h = mk(); await h.wait(80); T = h.t;
  play(T, [P, P, P, P, P]); // p 2
  for (const ok of [P, P, F, P, P]) r = T.convFinish(5, ok);
  check('essai libre jusqu\'au palier 5 depuis le palier 2 : série réussie, palier 5 débloqué (p 5), pas de maîtrise, t supprimé, r []', r.series === 'passed' && r.p === 5 && T.convState().p === 5 && !T.convState().mastered && T.convState().t === undefined && J(T.convState().r) === '[]' && T.db.activity.conv.m === undefined, J(r) + J(T.db.activity.conv));
  h = mk(); await h.wait(80); T = h.t;
  T.db.activity.conv = { p: 3, r: [1], done: 4 };
  for (const ok of [P, P, P, P, P]) r = T.convFinish(4, ok);
  check('essai libre au palier 4 depuis le palier 3 : série réussie, p passe à 5', r.series === 'passed' && r.p === 5 && T.convState().p === 5 && J(T.convState().r) === '[]', J(r) + J(T.db.activity.conv));
  h = mk(); await h.wait(80); T = h.t;
  T.convFinish(3, true); T.convFinish(3, true);
  check('db neuf : essai libre au palier 3 depuis le palier 1 (t mémorisé, 3.44.3)', J(T.db.activity.conv) === J({ p: 1, r: [], done: 2, t: { p: 3, r: [1, 1] } }), J(T.db.activity.conv));

  /* comptabilité : une question = un onQuizAnswered + un markActivity */
  h = mk(); await h.wait(80); T = h.t;
  {
    const xpA = T.db.activity.xp, qq = T.questState().qs;
    T.convFinish(1, true);
    check('XP : +quizOk exactement une fois si réussi', T.db.activity.xp === xpA + T.XP_GAIN.quizOk, T.db.activity.xp);
    T.convFinish(1, false);
    check('XP : rien si raté', T.db.activity.xp === xpA + T.XP_GAIN.quizOk);
    check('objectif du jour : +1 par question terminée', T.questState().qs === qq + 2);
    T.convFinish(2, true); T.convFinish(3, false);
    check('objectif du jour : +1 aussi en essai libre', T.questState().qs === qq + 4);
    check('markActivity : aujourd\'hui dans les jours actifs', T.db.activity.days.includes(T.today())); }
  check('sauvegardé dans le stockage', JSON.parse(h.w.localStorage.getItem('revizio.v1')).activity.conv.done === 4);
  check('aucune erreur jsdom (jeu)', h.errors.length === 0, h.errors.join('|'));
  h = mk(); await h.wait(80); T = h.t;
  { const xp = T.db.activity.xp, qs = T.questState().qs; T.convFinish(1, true); T.convFinish(3, false); T.convFinish(2, true); for (let i = 0; i < 5; i++) T.convFinish(1, true);
    check('8 appels (dont une clôture de série) : exactement 8 questions comptées et 7 XP de réussite', T.questState().qs === qs + 8 && T.db.activity.xp === xp + 7 * T.XP_GAIN.quizOk, (T.questState().qs - qs) + '/' + (T.db.activity.xp - xp)); }

  /* normConv : bornes, forme, clés inconnues */
  const N = T.normConv;
  let g = N({ p: 99, r: [], done: 3 });
  check('normConv : p plafonné à CONV_MAXP (5)', g.p === 5 && g.done === 3, J(g));
  check('normConv : p ≤ 0 / NaN / texte -> 1, décimal tronqué', N({ p: -3 }).p === 1 && N({ p: 0 }).p === 1 && N({ p: 'x' }).p === 1 && N({ p: NaN }).p === 1 && N({ p: Infinity }).p === 1 && N({ p: 2.7 }).p === 2);
  check('normConv : r filtré 0/1 et tronqué à 4 (premières)', J(N({ p: 1, r: [1, 0, 2, '1', true, null, 1, 1, 1, 1] }).r) === '[1,0,1,1]', J(N({ p: 1, r: [1, 0, 2, '1', true, null, 1, 1, 1, 1] }).r));
  check('normConv : r non tableau -> []', J(N({ p: 1, r: 'x' }).r) === '[]' && J(N({ p: 1, r: { 0: 1, length: 3 } }).r) === '[]');
  check('normConv : done négatif/décimal/texte -> entier ≥ 0', N({ done: -3 }).done === 0 && N({ done: 2.5 }).done === 2 && N({ done: 'x' }).done === 0 && N({ done: NaN }).done === 0 && N({ done: Infinity }).done === 0);
  check('normConv : m:true seulement si p === 5', N({ p: 4, m: true }).m === undefined && N({ p: 5, m: true }).m === true && N({ p: 5, m: 1 }).m === undefined && N({ p: 99, m: true }).m === true, J(N({ p: 99, m: true })));
  check('normConv : champ inconnu ignoré', N({ p: 1, zzz: 1, __proto__: { q: 1 } }).zzz === undefined);
  for (const bad of [[], 42, 'x', null, true, undefined, NaN, () => 1]) check('normConv : ' + (typeof bad === 'function' ? 'fonction' : J(bad)) + ' -> {}', J(N(bad)) === '{}');
  check('normConv : champs manquants complétés', J(N({ p: 2 })) === J({ p: 2, r: [], done: 0 }) && J(N({ zzz: 1 })) === J({ p: 1, r: [], done: 0 }) && J(N({})) === '{}');
  check('normConv : HTML dans les champs -> valeurs sûres, rien de conservé', J(N({ p: '<img src=x onerror=1>', r: ['<b>'], done: '<script>', m: '<i>' })) === J({ p: 1, r: [], done: 0 }));
  check('normConv : tableau géant -> r ≤ 4, sortie bornée', N({ p: 1, r: Array(5e6).fill(1) }).r.length === 4);
  check('normConv : __proto__ en JSON ignoré', J(N(JSON.parse('{"__proto__":{"p":3},"p":2}'))) === J({ p: 2, r: [], done: 0 }) && ({}).p === undefined);
  check('normConv : n\'altère pas son entrée et ne l\'aliase pas', (() => { const i = { p: 2, r: [1, 0], done: 1 }, o = N(i); o.r.push(1); o.p = 9; return J(i) === J({ p: 2, r: [1, 0], done: 1 }); })());
  check('normConv : idempotent', (() => { const o = N({ p: 99, r: [1, 1, 1, 1, 1, 1], done: 4.9, m: true }); return J(N(o)) === J(o); })());
  check('CONV_SERIES - 1 = r max de normConv (littéral de core.js) et CONV_MAXP = p max', T.normConv({ p: 1, r: Array(20).fill(1) }).r.length === T.CONV_SERIES - 1 && N({ p: 1e9 }).p === T.CONV_MAXP);

  /* migrate */
  const mig = conv => mk(base({ activity: { days: [], conv } }));
  { const hh = mig({ p: 99, r: ['x', 1, 1, 1, 1, 1, 1], done: -4, m: true, pow: 1 }); await hh.wait(60);
    const c = hh.t.db.activity.conv;
    check('migrate : valeurs aberrantes normalisées', c.p === 5 && J(c.r) === '[1,1,1,1]' && c.done === 0 && c.m === true && c.pow === undefined, J(c));
    check('migrate : aucune erreur jsdom', hh.errors.length === 0, hh.errors.join('|'));
    const once = J(c); hh.t.migrate(hh.t.db); check('migrate : idempotent', J(hh.t.db.activity.conv) === once); }
  for (const bad of [[], 42, 'x', null, true, '<script>alert(1)</script>']) { const hh = mig(bad); await hh.wait(60); check('migrate : conv = ' + J(bad) + ' -> {}', J(hh.t.db.activity.conv) === '{}' && hh.t.convState().p === 1 && hh.errors.length === 0); }
  { const hh = mk(base()); await hh.wait(60); check('migrate : sans conv -> {}', J(hh.t.db.activity.conv) === '{}'); }
  { const hh = mk(base({ activity: { days: [], conv: { p: 2, r: [1], done: 5, m: true } } })); await hh.wait(60); check('migrate : m ignoré si p < 5', J(hh.t.db.activity.conv) === J({ p: 2, r: [1], done: 5 })); }
  { const hh = mk(base({ activity: { days: [], calc: { add: { p: 3, r: [1], done: 4 } }, geo: { pts: { p: 2, r: [], done: 1 } }, conv: { p: 2, r: [], done: 1 } } })); await hh.wait(60);
    check('migrate : calc et geo intacts à côté de conv', hh.t.db.activity.calc.add.p === 3 && hh.t.db.activity.geo.pts.p === 2 && hh.t.db.activity.conv.p === 2); }

  /* sauvegarde / restauration */
  h = mk(); await h.wait(80); T = h.t;
  play(T, [P, P, P, P, P]); T.convFinish(2, true); T.convFinish(2, false); T.convFinish(3, true);
  const snap = J(T.db.activity.conv), bk = JSON.parse(J(T.backupData()));
  check('sauvegarde : contient conv', J(bk.activity.conv) === snap && snap !== '{}', snap);
  let h2 = mk(); await h2.wait(80); h2.t.applyBackup(bk, 'replace');
  check('restauration (replace) identique', J(h2.t.db.activity.conv) === snap, J(h2.t.db.activity.conv));
  let h3 = mk(); await h3.wait(80); h3.t.applyBackup(bk, 'merge');
  check('restauration (merge sur neuf) identique', J(h3.t.db.activity.conv) === snap);
  { const again = JSON.parse(J(h2.t.backupData())); check('aller-retour export -> import -> export identique', J(again.activity.conv) === J(bk.activity.conv) && J(again.activity) === J(bk.activity));
    const rt = JSON.parse(J(JSON.parse(J(bk)))); const h6 = mk(); await h6.wait(80); h6.t.applyBackup(rt, 'replace'); h6.t.applyBackup(JSON.parse(J(h6.t.backupData())), 'replace');
    check('deux allers-retours : toujours identique', J(h6.t.db.activity.conv) === snap); }
  { const old = JSON.parse(J(bk)); delete old.activity.conv; const h4 = mk(); await h4.wait(80); h4.t.applyBackup(old, 'replace');
    check('ancienne sauvegarde sans conv : replace -> défauts, sans erreur', J(h4.t.db.activity.conv) === '{}' && h4.t.convState().p === 1 && h4.errors.length === 0);
    const h5 = mk(); await h5.wait(80); play(h5.t, [P, P, P, P, P]); h5.t.applyBackup(old, 'merge');
    check('ancienne sauvegarde sans conv fusionnée : palier conservé', h5.t.convState().p === 2 && h5.errors.length === 0);
    const h7 = mk(); await h7.wait(80); h7.t.applyBackup(old, 'merge');
    check('sans conv des deux côtés : {} (fusion)', J(h7.t.db.activity.conv) === '{}'); }
  /* import hostile */
  for (const [name, evil] of [
    ['valeurs aberrantes', { p: 1e300, r: 'abc', done: 'x', m: 'oui' }],
    ['HTML', { p: '<img src=x onerror=alert(1)>', r: ['<b>x</b>'], done: '<script>1</script>', m: '<i>' }],
    ['tableaux géants', { p: 2, r: Array(2e6).fill(1), done: 5 }],
    ['types faux : tableau', [1, 2, 3]], ['types faux : chaîne', '<b>conv</b>'], ['types faux : nombre', 7], ['types faux : null', null], ['types faux : booléen', true],
    ['__proto__', JSON.parse('{"__proto__":{"p":5,"m":true},"p":2,"r":[1],"done":3}')],
    ['p négatif et done énorme', { p: -9, r: [1], done: 1e308 }]]) {
    for (const mode of ['replace', 'merge']) {
      const hh = mk(); await hh.wait(60); play(hh.t, [P, P, P, P, P]);
      const bad = JSON.parse(J(hh.t.backupData())); bad.activity.conv = evil;
      let threw = null; try { hh.t.applyBackup(bad, mode); } catch (e) { threw = e; }
      const c = hh.t.db.activity.conv, s = hh.t.convState();
      check('import hostile (' + name + ', ' + mode + ') : pas d\'exception, forme valide, rien d\'hostile conservé', !threw && hh.errors.length === 0 && J(Object.keys(c).filter(k => !['p', 'r', 'done', 'm'].includes(k))) === '[]' && Number.isInteger(c.p || 1) && (c.p === undefined || (c.p >= 1 && c.p <= 5)) && (c.r === undefined || (c.r.length <= 4 && c.r.every(x => x === 0 || x === 1))) && (c.done === undefined || (Number.isFinite(c.done) && c.done >= 0)) && s.p >= 1 && ({}).p === undefined, (threw && threw.message) + J(c));
      if (mode === 'merge') check('import hostile (' + name + ', merge) : jamais de régression du palier local', s.p >= 2, J(s));
      const out = J(hh.t.backupData()); check('import hostile (' + name + ', ' + mode + ') : la sauvegarde ressortie reste saine et petite', out.length < 20000 && !out.includes('<img') && !out.includes('<script'), out.length);
    } }
  { const lot2 = JSON.parse(J(bk)); lot2.activity.conv = { p: 5, r: [1, 0], done: 60, m: true };
    const hh = mk(); await hh.wait(80); hh.t.applyBackup(lot2, 'replace');
    check('sauvegarde d\'un lot ultérieur (p 5 maîtrisé) : conservée telle quelle', J(hh.t.db.activity.conv) === J(lot2.activity.conv), J(hh.t.db.activity.conv));
    const hm = mk(); await hm.wait(80); hm.t.applyBackup(lot2, 'merge');
    check('… et en fusion', J(hm.t.db.activity.conv) === J(lot2.activity.conv));
    const re = JSON.parse(J(hm.t.backupData())); check('… ressort dans la sauvegarde suivante', J(re.activity.conv) === J(lot2.activity.conv)); }

  /* fusion multi-appareils */
  const dev = async () => { const d = mk(); await d.wait(80); return d; };
  const via = (from, to, mode = 'merge') => to.t.applyBackup(JSON.parse(J(from.t.backupData())), mode);
  { const A = await dev(), B = await dev();
    play(A.t, [P, P, P, P, P]); play(A.t, [P, P, P, P, P]); A.t.convFinish(3, true); A.t.convFinish(3, false); // A : p3 r[1,0] done 12
    B.t.convFinish(1, true); B.t.convFinish(1, true); B.t.convFinish(1, false);
    via(A, B);
    check('fusion : p3 sur p1 -> p3, r du gagnant', B.t.convState().p === 3 && J(B.t.convState().r) === '[1,0]' && B.t.convState().done === 12, J(B.t.db.activity.conv));
    const C = await dev(); play(C.t, [P, P, P, P, P]); via(C, A);
    check('fusion inverse : pas de régression', A.t.convState().p === 3 && J(A.t.convState().r) === '[1,0]');
    via(A, A); check('fusion avec soi-même : stable', A.t.convState().p === 3 && A.t.convState().done === 12);
    check('aucune erreur jsdom (fusion)', A.errors.length + B.errors.length + C.errors.length === 0); }
  { const A = await dev(), B = await dev();
    play(A.t, [P, P, P, P, P]); A.t.convFinish(2, true);
    play(B.t, [P, P, P, P, P]); B.t.convFinish(2, true); B.t.convFinish(2, true); B.t.convFinish(2, false);
    via(B, A); check('fusion p égal : plus grand done gagne, r suit', A.t.convState().done === 8 && J(A.t.convState().r) === '[1,1,0]', J(A.t.db.activity.conv));
    via(A, B); check('fusion p égal : stable dans l\'autre sens', B.t.convState().done === 8 && J(B.t.convState().r) === '[1,1,0]');
    via(B, A); via(A, B); check('fusion répétée : A et B identiques', J(A.t.db.activity.conv) === J(B.t.db.activity.conv)); }
  { const A = await dev(), B = await dev(); // un appareil sans rien : l'autre l'emporte, dans les deux sens
    play(A.t, [P, P, P, P, P]); via(B, A); check('fusion avec un appareil vierge : rien de perdu', A.t.convState().p === 2);
    via(A, B); check('… et l\'appareil vierge reçoit l\'état', J(B.t.db.activity.conv) === J(A.t.db.activity.conv)); }
  { const A = await dev(); play(A.t, [P, P, P, P, P]);
    const bad = JSON.parse(J(A.t.backupData())); bad.activity.conv = { p: 99, r: 'abc', done: 'x' };
    A.t.applyBackup(bad, 'merge');
    check('fusion d\'une sauvegarde malformée : borné, aucune erreur', A.t.convState().p === 5 && A.errors.length === 0, J(A.t.db.activity.conv)); }
  { const hh = mk(base({ activity: { days: [], conv: { p: 2, r: [1, 0, 1, 1, 1, 1], done: 9 } } })); await hh.wait(60);
    check('migrate : r plafonné à 4 entrées (les premières)', J(hh.t.db.activity.conv.r) === '[1,0,1,1]');
    const out = hh.t.mergeConv({ p: 2, r: [1, 1, 1, 1, 1], done: 3 }, {}), out2 = hh.t.mergeConv({}, { p: 2, r: [0, 0, 0, 0, 0, 0], done: 3 });
    check('mergeConv : r plafonné à 4 des deux côtés', J(out.r) === '[1,1,1,1]' && J(out2.r) === '[0,0,0,0]');
    const hs = mk(); await hs.wait(60); for (let i = 0; i < 4; i++) hs.t.convFinish(1, true);
    check('un convFinish ne laisse jamais plus de 4 résultats en cours', hs.t.convState().r.length === 4 && hs.t.convFinish(1, true).r.length === 0); }
  { const L = { p: 2, r: [1], done: 5 }, R = { p: 2, r: [0, 0], done: 5 };
    check('mergeConv égalité : le local garde son r', J(h.t.mergeConv(L, R)) === J({ p: 2, r: [1], done: 5 }) && J(h.t.mergeConv(R, L)) === J({ p: 2, r: [0, 0], done: 5 }));
    const res = h.t.mergeConv(L, R); res.r.push(1); check('mergeConv : pas d\'alias avec les entrées', J(L.r) === '[1]' && J(R.r) === '[0,0]');
    check('mergeConv : p, puis maîtrise, puis done', J(h.t.mergeConv({ p: 5, r: [], done: 1 }, { p: 5, m: true, r: [], done: 0 })) === J({ p: 5, r: [], done: 0, m: true }) && J(h.t.mergeConv({ p: 3, r: [], done: 99 }, { p: 4, r: [], done: 0 })) === J({ p: 4, r: [], done: 0 }));
    check('mergeConv : {} des deux côtés ou entrée invalide -> {}', J(h.t.mergeConv({}, {})) === '{}' && J(h.t.mergeConv(null, 'x')) === '{}' && J(h.t.mergeConv(undefined, [1])) === '{}'); }

  /* non-régression : normCalc/normGeo/mergeCalc/mergeGeo = copie figée des fonctions d'origine (HEAD 8cdbca1), 5000+ entrées aléatoires dont hostiles */
  { const REF_norm = (c, keys, maxP, maxR) => {
      const out = {}; if (!c || typeof c !== 'object' || Array.isArray(c)) return out;
      keys.forEach(k => { const e = Object.prototype.hasOwnProperty.call(c, k) ? c[k] : undefined; if (!e || typeof e !== 'object' || Array.isArray(e)) return;
        const p = typeof e.p === 'number' && isFinite(e.p) ? Math.min(maxP, Math.max(1, Math.trunc(e.p))) : 1;
        const r = (Array.isArray(e.r) ? e.r : []).filter(x => x === 0 || x === 1).slice(0, maxR);
        const done = typeof e.done === 'number' && isFinite(e.done) ? Math.max(0, Math.floor(e.done)) : 0;
        out[k] = { p, r, done }; if (p === maxP && e.m === true) out[k].m = true; });
      return out; };
    const REF_merge = (a, b, keys, maxP, maxR) => {
      const A = REF_norm(a, keys, maxP, maxR), B = REF_norm(b, keys, maxP, maxR), out = {};
      keys.forEach(k => { const x = A[k], y = B[k]; if (!x || !y) { if (x || y) out[k] = x || y; return; }
        const key = e => [e.p, e.m ? 1 : 0, e.done]; const kx = key(x), ky = key(y); let win = x;
        for (let i = 0; i < 3; i++) { if (kx[i] !== ky[i]) { win = ky[i] > kx[i] ? y : x; break; } }
        out[k] = { ...win, r: win.r.slice() }; });
      return out; };
    let seed = 86; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = a => a[Math.floor(rnd() * a.length)];
    const num = () => pick([0, 1, 2, 3, 4, 5, 6, 99, -1, -7, 2.7, 0.5, NaN, Infinity, -Infinity, 1e308, 1e-9, '3', 'x', null, undefined, true, [], {}, [2], '<b>']);
    const rr = () => pick([[], [1], [0, 1, 1], [1, 0, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1], [0, 2, '1', null, true, 1], 'abc', null, 7, {}, Array(40).fill(1), [1, 0, NaN, 1]]);
    const ent = keys => { const t = rnd(); if (t < 0.06) return pick([null, 3, 'x', [], [1], true, undefined]); const e = {}; if (rnd() < 0.9) e.p = num(); if (rnd() < 0.85) e.r = rr(); if (rnd() < 0.85) e.done = num(); if (rnd() < 0.5) e.m = pick([true, false, 1, 'true', null, true]); if (rnd() < 0.1) e.extra = 1; return e; };
    const env = keys => { const t = rnd(); if (t < 0.07) return pick([null, undefined, 3, 'x', [], [1, 2], true, NaN]); const o = {}; keys.concat(['bogus', 'pts', 'add', 'conv']).forEach(k => { if (rnd() < 0.6) o[k] = ent(keys); }); if (rnd() < 0.04) return JSON.parse('{"__proto__":{"p":3},"' + keys[0] + '":{"p":2}}'); return o; };
    const CA = ['add', 'sub', 'mul', 'div'], GE = ['pts', 'dds', 'par', 'bis'];
    let bad = 0, cnt = 0, first = '';
    const cmp = (got, exp, tag, inp) => { cnt++; let a, b; try { a = J(got); } catch (e) { a = 'ERR' + e.message; } b = J(exp); if (a !== b) { bad++; if (!first) first = tag + ' ' + J(inp) + ' => ' + a + ' vs ' + b; } };
    for (let i = 0; i < 6000; i++) {
      const c = env(CA), g = env(GE), c2 = env(CA), g2 = env(GE);
      cmp(T.normCalc(c), REF_norm(c, CA, 5, 4), 'normCalc', c); cmp(T.normGeo(g), REF_norm(g, GE, 4, 5), 'normGeo', g);
      cmp(T.mergeCalc(c, c2), REF_merge(c, c2, CA, 5, 4), 'mergeCalc', [c, c2]); cmp(T.mergeGeo(g, g2), REF_merge(g, g2, GE, 4, 5), 'mergeGeo', [g, g2]);
    }
    check('non-régression : normCalc/normGeo/mergeCalc/mergeGeo identiques à la copie figée (24 000 comparaisons, entrées hostiles comprises)', bad === 0 && cnt === 24000, cnt + ' comparaisons, ' + bad + ' écarts ; ' + first);
    /* conv : mêmes entrées, même règle que les séries d'origine */
    let bad2 = 0, f2 = '';
    for (let i = 0; i < 6000; i++) { const a = ent(['conv']), b = ent(['conv']);
      const ne = x => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length ? x : undefined; // {} = vierge = absent
      const en = x => REF_norm({ conv: ne(x) }, ['conv'], 5, 4).conv || {}, mr = (x, y) => REF_merge({ conv: ne(x) }, { conv: ne(y) }, ['conv'], 5, 4).conv || {};
      if (J(T.normConv(a)) !== J(en(a)) || J(T.mergeConv(a, b)) !== J(mr(a, b))) { bad2++; if (!f2) f2 = J([a, b]); } }
    check('normConv/mergeConv = règle des séries sur l\'objet unique (12 000 comparaisons, hostiles comprises)', bad2 === 0, f2);
    check('mergeConv : sortie toujours normalisée (idempotence sur 3000 paires)', (() => { for (let i = 0; i < 3000; i++) { const o = T.mergeConv(ent(['conv']), ent(['conv'])); if (J(T.normConv(o)) !== J(o) && J(o) !== '{}') return false; } return true; })()); }

  /* convShown : lecture d'un état pour l'écran ; ne réécrit jamais le p stocké (CONV_LIVEP = CONV_MAXP = 5 : `beyond` n'est plus atteignable) */
  { h = mk(); await h.wait(80); T = h.t;
    check('convShown exposé', typeof T.convShown === 'function');
    const sh = (c, arg) => { T.db.activity.conv = c; const before = J(T.db.activity.conv); const o = arg === undefined ? T.convShown() : T.convShown(arg); return { o, same: J(T.db.activity.conv) === before }; };
    let x = sh({ p: 2, r: [1, 0], done: 7 });
    check('convShown p 2 : tel quel, pas beyond, série visible', x.o.p === 2 && x.o.beyond === false && J(x.o.r) === '[1,0]' && x.o.mastered === false && x.same, J(x.o));
    x = sh({ p: 3, r: [1], done: 3 });
    check('convShown p 3 : pas beyond, série visible', x.o.p === 3 && x.o.beyond === false && J(x.o.r) === '[1]' && x.same, J(x.o));
    x = sh({ p: 4, r: [1, 1], done: 9 });
    check('convShown p 4 (aires) : tel quel, pas beyond, série visible, p stocké intact', x.o.p === 4 && x.o.beyond === false && J(x.o.r) === '[1,1]' && x.o.mastered === false && x.same && T.db.activity.conv.p === 4 && J(T.db.activity.conv.r) === '[1,1]', J(x.o));
    x = sh({ p: 5, r: [0], done: 30 });
    check('convShown p 5 (volumes) : tel quel, pas beyond, série visible', x.o.p === 5 && x.o.beyond === false && J(x.o.r) === '[0]' && x.o.mastered === false && x.same, J(x.o));
    x = sh({ p: 5, r: [], done: 40, m: true });
    check('convShown p 5 avec m : maîtrisé, pas beyond', x.o.p === 5 && x.o.beyond === false && x.o.mastered === true && x.same, J(x.o));
    x = sh({ p: 4, m: true, r: [], done: 1 });
    check('convShown p 4 avec m : pas maîtrisé (m n\'existe qu\'à p 5)', x.o.mastered === false && x.o.beyond === false, J(x.o));
    check('convShown sur un état vierge : p 1, pas beyond, série vide', J(sh({}).o) === J({ p: 1, beyond: false, r: [], mastered: false, done: 0 }), J(sh({}).o));
    check('convShown accepte un état passé en argument (convState())', J(T.convShown({ p: 4, r: [1], done: 2, mastered: false })) === J({ p: 4, beyond: false, r: [1], mastered: false, done: 2 }), J(T.convShown({ p: 4, r: [1], done: 2, mastered: false })));
    for (const bad of [null, 'x', 7, [], { p: 'x' }, { p: 1.5 }, { p: NaN }, { p: -3 }, { p: 99, r: 'zz' }, { p: Infinity }]) {
      let o, thr = false; try { o = T.convShown(bad); } catch (e) { thr = true; }
      check('convShown ' + J(bad) + ' : ne lève pas, p entier dans 1..5, r tableau', !thr && Number.isInteger(o.p) && o.p >= 1 && o.p <= 5 && Array.isArray(o.r) && typeof o.beyond === 'boolean', thr ? 'lève' : J(o)); }
  }
  check('aucune erreur jsdom (fin)', h.errors.length === 0, h.errors.join('|'));
  done();
})();
