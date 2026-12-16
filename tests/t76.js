/* Atelier de géométrie : état (db.activity.geo), séries de 6 (passage à 5), migrate, sauvegarde et fusion.
   Format : geo[fam] = { p: 1..4, r: (0|1)[] ≤ 5, done: n, m?: true } ; `m` = palier 4 validé (p reste 4). 4 familles dès le lot 1, 5 avec pla (3.45). */
const { make, check, done } = require('./harness');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const mk = store => make({ store: store || base() });
  const J = x => JSON.stringify(x);
  const P = true, F = false;
  const play = (T, fam, oks) => { let last; for (const ok of oks) last = T.geoFinish(fam, T.geoState(fam).p, ok); return last; };

  let h = mk(); await h.wait(80); let T = h.t;
  check('API exposée', ['geoState', 'geoFinish', 'normGeo', 'mergeGeo', 'normSeries', 'mergeSeries'].every(k => typeof T[k] === 'function'));

  /* défauts et erreurs */
  check('défauts : geoState d\'un db neuf', J(T.geoState('pts')) === J({ p: 1, r: [], done: 0, mastered: false }), J(T.geoState('pts')));
  check('défauts : db.activity.geo normalisé à {}', J(T.db.activity.geo) === '{}', J(T.db.activity.geo));
  check('geoState ne crée rien', J(T.db.activity.geo) === '{}');
  let threw = false; try { T.geoState('xyz'); } catch (e) { threw = e.name === 'RangeError'; }
  check('geoState : famille inconnue lève RangeError', threw);
  threw = false; try { T.geoFinish('xyz', 1, true); } catch (e) { threw = e.name === 'RangeError'; }
  check('geoFinish : famille inconnue lève RangeError', threw);
  for (const bad of [0, 5, 1.5, '1', NaN, -1, null]) { threw = false; try { T.geoFinish('pts', bad, true); } catch (e) { threw = e.name === 'RangeError'; } check('geoFinish : palier ' + J(bad) + ' hors 1..4 ou non entier lève RangeError', threw); }
  check('rien touché après les erreurs', J(T.db.activity.geo) === '{}' && T.db.activity.xp === 0);

  /* séries de 6, passage à 5 */
  let r = T.geoFinish('pts', 1, true);
  check('1re question : continue, r [1], done 1', r.series === 'continue' && r.p === 1 && J(r.r) === '[1]' && T.geoState('pts').done === 1, J(r));
  h = mk(); await h.wait(80); T = h.t;
  r = play(T, 'pts', [P, P, P, P, P, F]);
  check('5 réussites + 1 échec : passage au palier 2, r []', r.series === 'passed' && r.p === 2 && J(r.r) === '[]' && T.geoState('pts').p === 2, J(r));
  h = mk(); await h.wait(80); T = h.t;
  for (let i = 0; i < 5; i++) r = T.geoFinish('pts', 1, true);
  check('après 5 réussites : la série continue (6 questions)', r.series === 'continue' && J(r.r) === '[1,1,1,1,1]' && T.geoState('pts').p === 1, J(r));
  r = T.geoFinish('pts', 1, true);
  check('6 sur 6 : passage au palier 2', r.series === 'passed' && r.p === 2 && J(r.r) === '[]', J(r));
  h = mk(); await h.wait(80); T = h.t;
  r = play(T, 'dds', [P, F, P, F, P, P]);
  check('4 + 2 échecs : failed, recommence au même palier', r.series === 'failed' && r.p === 1 && J(r.r) === '[]' && T.geoState('dds').p === 1, J(r));
  r = play(T, 'dds', [F, P, P, P, P, P]);
  check('5 sur 6 avec erreur au début : passed', r.series === 'passed' && T.geoState('dds').p === 2);
  r = play(T, 'dds', [F, F, F, F, F, F]);
  check('0 sur 6 : failed', r.series === 'failed' && T.geoState('dds').p === 2);
  check('familles indépendantes', T.geoState('pts').p === 1 && T.geoState('par').p === 1);

  /* maîtrise au palier 4 */
  h = mk(); await h.wait(80); T = h.t;
  for (let i = 0; i < 3; i++) play(T, 'pts', [P, P, P, P, P, P]);
  check('palier 4 atteint, pas encore maîtrisé', T.geoState('pts').p === 4 && !T.geoState('pts').mastered);
  r = play(T, 'pts', [P, P, P, P, P, P]);
  check('1re validation du palier 4 : mastered, p reste 4, r []', r.series === 'mastered' && r.p === 4 && T.geoState('pts').mastered && T.geoState('pts').p === 4 && J(T.geoState('pts').r) === '[]', J(r));
  check('maîtrise mémorisée par m:true', T.db.activity.geo.pts.m === true);
  r = play(T, 'pts', [P, P, P, P, P, P]);
  check('déjà maîtrisé : une série réussie renvoie passed (comme calcFinish)', r.series === 'passed' && r.p === 4 && T.geoState('pts').mastered, J(r));
  r = play(T, 'pts', [F, F, F, F, F, F]);
  check('maîtrise conservée après un échec, série failed', r.series === 'failed' && T.geoState('pts').mastered && T.geoState('pts').p === 4, J(r));
  play(T, 'pts', [P, P, P, P, P, F]);
  check('p ne dépasse jamais 4', T.geoState('pts').p === 4 && T.geoState('pts').done === 6 * 7);

  /* constante partagée : core.js garde un littéral, geo.js GEO_MAXR */
  check('GEO_MAXR = GEO_SERIES - 1 et normGeo plafonne r à GEO_MAXR', T.GEO_MAXR === T.GEO_SERIES - 1 && T.normGeo({ pts: { p: 1, r: Array(20).fill(1), done: 0 } }).pts.r.length === T.GEO_MAXR, T.GEO_MAXR);

  /* rejeu d'un palier inférieur */
  h = mk(); await h.wait(80); T = h.t;
  play(T, 'pts', [P, P, P, P, P, P]); play(T, 'pts', [P, P, P, P, P, P]); // p 3
  T.geoFinish('pts', 3, true); T.geoFinish('pts', 3, false);
  const before = T.geoState('pts'), qs0 = T.questState().qs, xp0 = T.db.activity.xp;
  r = T.geoFinish('pts', 1, true);
  let after = T.geoState('pts');
  check('rejeu palier 1 : continue, r et p intacts', r.series === 'continue' && r.p === 3 && J(after.r) === '[1,0]' && after.p === 3, J(r) + J(after));
  check('rejeu : done +1, objectif du jour +1, XP si réussi', after.done === before.done + 1 && T.questState().qs === qs0 + 1 && T.db.activity.xp >= xp0 + T.XP_GAIN.quizOk);
  T.geoFinish('pts', 2, false);
  check('rejeu raté : r intact, done +1', J(T.geoState('pts').r) === '[1,0]' && T.geoState('pts').done === before.done + 2);
  for (let i = 0; i < 8; i++) T.geoFinish('pts', 1, i % 2 === 0);
  check('rejeu répété ne fait jamais avancer ni échouer la série', J(T.geoState('pts').r) === '[1,0]' && T.geoState('pts').p === 3);

  /* essai libre : un palier au-dessus du palier débloqué est jouable, la progression ne bouge pas */
  h = mk(); await h.wait(80); T = h.t;
  play(T, 'dds', [P, P, P, P, P, P]); T.geoFinish('dds', 2, true); T.geoFinish('dds', 2, false); // p 2, r [1,0], done 8
  { const b = T.geoState('dds'), qsB = T.questState().qs, xpB = T.db.activity.xp;
    r = T.geoFinish('dds', 4, true); const aft = T.geoState('dds');
    check('essai libre (p 4 au-dessus de p 2) : pas de RangeError, series continue, p/r/m intacts, résultat mémorisé dans t (3.44.3)', r.series === 'continue' && r.p === 2 && J(r.r) === '[1,0]' && J(r.t) === '[1]' && J(aft.t) === J({ p: 4, r: [1] }) && aft.p === 2 && J(aft.r) === '[1,0]' && !aft.mastered && T.db.activity.geo.dds.m === undefined, J(r) + J(aft));
    check('essai libre : done +1, objectif du jour +1, XP si juste', aft.done === b.done + 1 && T.questState().qs === qsB + 1 && T.db.activity.xp >= xpB + T.XP_GAIN.quizOk);
    T.geoFinish('dds', 3, false);
    check('essai libre raté : r et p intacts, done +1 ; t repart de zéro au nouveau palier d\'essai (3.44.3)', J(T.geoState('dds').r) === '[1,0]' && T.geoState('dds').p === 2 && T.geoState('dds').done === b.done + 2 && J(T.geoState('dds').t) === J({ p: 3, r: [0] }));
    for (let i = 0; i < 5; i++) T.geoFinish('dds', 4, true); // changement de palier d'essai : t repart au palier 4 (5 réussies d'affilée, la série d'essai de 6 n'est pas finie)
    check('essai libre : 5 réussies sur 6, série d\'essai en cours : rien de débloqué', T.geoState('dds').p === 2 && !T.geoState('dds').mastered && J(T.geoState('dds').r) === '[1,0]' && J(T.geoState('dds').t) === J({ p: 4, r: [1, 1, 1, 1, 1] }));
    r = T.geoFinish('dds', 4, true);
    check('essai libre : série d\'essai de 6 réussie au dernier palier : \'mastered\', palier 4 maîtrisé, r [] et t supprimé (3.44.3)', r.series === 'mastered' && T.geoState('dds').p === 4 && T.geoState('dds').mastered && J(T.geoState('dds').r) === '[]' && T.geoState('dds').t === undefined && T.db.activity.geo.dds.m === true, J(r) + J(T.db.activity.geo.dds));
    T.db.activity.geo.dds = { p: 4, r: [], done: 30, m: true }; T.geoFinish('dds', 4, false); T.geoFinish('dds', 1, true);
    check('déjà maîtrisé : rejeu/essai n\'enlèvent pas m', T.geoState('dds').mastered && T.db.activity.geo.dds.m === true); }

  /* comptabilité : une question = un onQuizAnswered */
  h = mk(); await h.wait(80); T = h.t;
  const xpA = T.db.activity.xp, qq = T.questState().qs;
  T.geoFinish('pts', 1, true);
  check('XP : +quizOk exactement une fois si réussi', T.db.activity.xp === xpA + T.XP_GAIN.quizOk, T.db.activity.xp);
  T.geoFinish('pts', 1, false);
  check('XP : rien si raté', T.db.activity.xp === xpA + T.XP_GAIN.quizOk);
  check('objectif du jour : +1 par question terminée', T.questState().qs === qq + 2);
  check('markActivity : aujourd\'hui dans les jours actifs', T.db.activity.days.includes(T.today()));
  check('sauvegardé dans le stockage', JSON.parse(h.w.localStorage.getItem('revizio.v1')).activity.geo.pts.done === 2);
  check('aucune erreur jsdom (jeu)', h.errors.length === 0, h.errors.join('|'));

  /* normGeo : 4 familles, bornes, clés inconnues */
  const N = T.normGeo;
  const all = N({ pts: { p: 2, r: [1], done: 1 }, dds: { p: 3, r: [], done: 2 }, par: { p: 4, r: [0], done: 3 }, bis: { p: 1, r: [], done: 0 }, pla: { p: 2, r: [1, 1], done: 4 } });
  check('normGeo accepte les 5 familles (pla depuis 3.45)', J(Object.keys(all)) === '["pts","dds","par","bis","pla"]' && all.par.p === 4 && all.bis.done === 0 && J(all.pla) === J({ p: 2, r: [1, 1], done: 4 }), J(all));
  check('normGeo : une sauvegarde 3.44.3 (4 familles, sans pla) reste valide, sans clé pla ajoutée', J(Object.keys(N({ pts: { p: 2, r: [], done: 1 }, bis: { p: 1, r: [], done: 0 } }))) === '["pts","bis"]');
  check('normGeo : pla borné comme les autres (p 1..4, r ≤ 5, m seulement à p 4)', J(N({ pla: { p: 99, r: [1, 1, 1, 1, 1, 1, 1], done: 3, m: true } }).pla) === J({ p: 4, r: [1, 1, 1, 1, 1], done: 3, m: true }) && N({ pla: { p: 2, m: true } }).pla.m === undefined);
  check('GEO_FAMS = les 5 clés de normGeo (littéral de core.js vérifié)', J(T.GEO_FAMS) === '["pts","dds","par","bis","pla"]' && J(Object.keys(N(Object.fromEntries(T.GEO_FAMS.map(f => [f, { p: 1, r: [], done: 0 }]))))) === J(T.GEO_FAMS) && J(Object.keys(T.mergeGeo(Object.fromEntries(T.GEO_FAMS.map(f => [f, { p: 1, r: [], done: 0 }])), {}))) === J(T.GEO_FAMS));
  check('normGeo : clé inconnue (famille et champ) ignorée', J(Object.keys(N({ pts: { p: 1, zzz: 1 }, pow: { p: 2 }, add: { p: 2 } }))) === '["pts"]' && N({ pts: { p: 1, zzz: 1 } }).pts.zzz === undefined);
  let g = N({ pts: { p: 99, r: [], done: 3 }, dds: { p: -3, r: [], done: 1 }, par: { p: 'x', r: 'x', done: -3 }, bis: { p: 2.7, r: [1, 0, 2, '1', true, null, 1, 1, 1, 1], done: 2.5 } });
  check('normGeo : p borné 1..4', g.pts.p === 4 && g.dds.p === 1 && g.par.p === 1 && g.bis.p === 2, J(g));
  check('normGeo : r:\'x\' -> [], done négatif/décimal -> entier ≥ 0', J(g.par.r) === '[]' && g.par.done === 0 && g.bis.done === 2, J(g));
  check('normGeo : r filtré 0/1 et tronqué à 5', J(g.bis.r) === '[1,0,1,1,1]', J(g.bis.r));
  g = N({ pts: { p: 3, m: true, r: [], done: 2 }, dds: { p: 4, m: true, r: [], done: 2 }, par: { p: 4, m: 1 } });
  check('normGeo : m:true seulement si p === 4', g.pts.m === undefined && g.dds.m === true && g.par.m === undefined, J(g));
  for (const bad of [[], 42, 'x', null, true, undefined]) check('normGeo : ' + J(bad) + ' -> {}', J(N(bad)) === '{}');
  check('normGeo : entrée mal formée par famille ignorée', J(N({ pts: 'n', dds: [], par: null })) === '{}');
  check('normGeo : champs manquants complétés', J(N({ pts: { p: 2 } }).pts) === J({ p: 2, r: [], done: 0 }));
  check('normGeo : __proto__ ignoré', J(N(JSON.parse('{"__proto__":{"p":2},"pts":{"p":2}}'))) === J({ pts: { p: 2, r: [], done: 0 } }));

  /* migrate */
  const mig = geo => mk(base({ activity: { days: [], geo } }));
  { const hh = mig({ pts: { p: 99, r: ['x', 1, 1, 1, 1, 1, 1], done: -4 }, bis: { p: 2, m: true, r: [1], done: 2 }, pow: { p: 2 } }); await hh.wait(60);
    const c = hh.t.db.activity.geo;
    check('migrate : valeurs aberrantes normalisées, par/bis gardés', c.pts.p === 4 && J(c.pts.r) === '[1,1,1,1,1]' && c.pts.done === 0 && c.bis.p === 2 && c.bis.m === undefined && c.pow === undefined, J(c));
    check('migrate : aucune erreur jsdom', hh.errors.length === 0, hh.errors.join('|'));
    const once = J(c); hh.t.migrate(hh.t.db); check('migrate : idempotent', J(hh.t.db.activity.geo) === once); }
  for (const bad of [[], 42, 'x', null, true]) { const hh = mig(bad); await hh.wait(60); check('migrate : geo = ' + J(bad) + ' -> {}', J(hh.t.db.activity.geo) === '{}' && hh.t.geoState('pts').p === 1); }
  { const hh = mk(base()); await hh.wait(60); check('migrate : sans geo -> {}', J(hh.t.db.activity.geo) === '{}'); }

  /* sauvegarde / restauration */
  h = mk(); await h.wait(80); T = h.t;
  play(T, 'pts', [P, P, P, P, P, P]); play(T, 'dds', [P, P, F, P, P, P]); T.geoFinish('dds', 2, true); T.geoFinish('dds', 2, false);
  const snap = J(T.db.activity.geo), bk = JSON.parse(J(T.backupData()));
  check('sauvegarde : contient geo', J(bk.activity.geo) === snap);
  let h2 = mk(); await h2.wait(80); h2.t.applyBackup(bk, 'replace');
  check('restauration (replace) identique', J(h2.t.db.activity.geo) === snap, J(h2.t.db.activity.geo));
  let h3 = mk(); await h3.wait(80); h3.t.applyBackup(bk, 'merge');
  check('restauration (merge sur neuf) identique', J(h3.t.db.activity.geo) === snap);
  { const old = JSON.parse(J(bk)); delete old.activity.geo; const h4 = mk(); await h4.wait(80); h4.t.applyBackup(old, 'replace');
    check('sauvegarde sans geo : s\'applique sans erreur, défauts', J(h4.t.db.activity.geo) === '{}' && h4.errors.length === 0);
    const h5 = mk(); await h5.wait(80); play(h5.t, 'pts', [P, P, P, P, P, P]); h5.t.applyBackup(old, 'merge');
    check('sauvegarde sans geo fusionnée : palier conservé', h5.t.geoState('pts').p === 2 && h5.errors.length === 0); }
  { const lot2 = JSON.parse(J(bk)); lot2.activity.geo = { pts: { p: 2, r: [1], done: 6 }, par: { p: 3, r: [1, 0], done: 12 }, bis: { p: 4, m: true, r: [], done: 40 } };
    const hh = mk(); await hh.wait(80); hh.t.applyBackup(lot2, 'replace');
    check('sauvegarde avec par/bis : conservée telle quelle', J(hh.t.db.activity.geo) === J(lot2.activity.geo), J(hh.t.db.activity.geo));
    check('par/bis : rien n\'est affiché ni compté (état lisible, XP inchangés)', hh.t.geoState('bis').mastered && hh.t.geoState('par').p === 3 && hh.errors.length === 0);
    const hm = mk(); await hm.wait(80); hm.t.applyBackup(lot2, 'merge');
    check('par/bis : conservés aussi en fusion', J(hm.t.db.activity.geo.par) === J(lot2.activity.geo.par) && hm.t.geoState('bis').mastered);
    const re = JSON.parse(J(hm.t.backupData())); check('par/bis : ressortent dans la sauvegarde suivante', J(re.activity.geo.bis) === J(lot2.activity.geo.bis)); }

  { const withPla = JSON.parse(J(bk)); withPla.activity.geo.pla = { p: 3, r: [1, 0], done: 14 };
    const hh = mk(); await hh.wait(80); hh.t.applyBackup(withPla, 'replace');
    check('sauvegarde avec pla : conservée telle quelle (replace)', J(hh.t.db.activity.geo.pla) === J(withPla.activity.geo.pla) && hh.t.geoState('pla').p === 3 && hh.errors.length === 0, J(hh.t.db.activity.geo));
    const hm = mk(); await hm.wait(80); play(hm.t, 'pla', [P, P, P, P, P, P]); hm.t.applyBackup(withPla, 'merge');
    check('fusion de pla : le palier le plus avancé gagne', hm.t.geoState('pla').p === 3 && J(hm.t.geoState('pla').r) === '[1,0]');
    const re = JSON.parse(J(hm.t.backupData())); check('pla ressort dans la sauvegarde suivante', J(re.activity.geo.pla) === J(withPla.activity.geo.pla));
    const h4 = mk(); await h4.wait(80); play(h4.t, 'pla', [P, P, P, P, P, P]); const old = JSON.parse(J(bk)); h4.t.applyBackup(old, 'merge');
    check('sauvegarde 3.44.3 (sans pla) fusionnée : la progression pla locale est conservée', h4.t.geoState('pla').p === 2 && h4.errors.length === 0); }

  /* fusion (mêmes cas que mergeCalc) */
  const dev = async () => { const d = mk(); await d.wait(80); return d; };
  const via = (from, to, mode = 'merge') => to.t.applyBackup(JSON.parse(J(from.t.backupData())), mode);
  { const A = await dev(), B = await dev();
    play(A.t, 'pts', [P, P, P, P, P, P]); play(A.t, 'pts', [P, P, P, P, P, P]); A.t.geoFinish('pts', 3, true); A.t.geoFinish('pts', 3, false); // A : p3 r[1,0] done 14
    B.t.geoFinish('pts', 1, true); B.t.geoFinish('pts', 1, true); B.t.geoFinish('pts', 1, false);
    via(A, B);
    check('fusion : p3 sur p1 -> p3, r du gagnant', B.t.geoState('pts').p === 3 && J(B.t.geoState('pts').r) === '[1,0]' && B.t.geoState('pts').done === 14, J(B.t.db.activity.geo.pts));
    const C = await dev(); play(C.t, 'pts', [P, P, P, P, P, P]); via(C, A);
    check('fusion inverse : pas de régression', A.t.geoState('pts').p === 3 && J(A.t.geoState('pts').r) === '[1,0]');
    via(A, A); check('fusion avec soi-même : stable', A.t.geoState('pts').p === 3 && A.t.geoState('pts').done === 14);
    check('aucune erreur jsdom (fusion)', A.errors.length + B.errors.length + C.errors.length === 0); }
  { const A = await dev(), B = await dev();
    play(A.t, 'dds', [P, P, P, P, P, P]); A.t.geoFinish('dds', 2, true);
    play(B.t, 'dds', [P, P, P, P, P, P]); B.t.geoFinish('dds', 2, true); B.t.geoFinish('dds', 2, true); B.t.geoFinish('dds', 2, false);
    via(B, A); check('fusion p égal : plus grand done gagne, r suit', A.t.geoState('dds').done === 9 && J(A.t.geoState('dds').r) === '[1,1,0]', J(A.t.db.activity.geo.dds));
    via(A, B); check('fusion p égal : stable dans l\'autre sens', B.t.geoState('dds').done === 9 && J(B.t.geoState('dds').r) === '[1,1,0]'); }
  { const A = await dev(), B = await dev();
    for (let i = 0; i < 4; i++) play(A.t, 'pts', [P, P, P, P, P, P]);
    for (let i = 0; i < 3; i++) play(B.t, 'pts', [P, P, P, P, P, P]); for (let i = 0; i < 4; i++) play(B.t, 'pts', [F, F, F, F, F, F]);
    check('prérequis : B p4 non maîtrisé, done 42', B.t.geoState('pts').p === 4 && !B.t.geoState('pts').mastered && B.t.geoState('pts').done === 42, J(B.t.db.activity.geo.pts));
    via(A, B); check('fusion : mastered l\'emporte sur un done plus grand', B.t.geoState('pts').mastered && J(B.t.geoState('pts').r) === '[]');
    const C = await dev(); for (let i = 0; i < 3; i++) play(C.t, 'pts', [P, P, P, P, P, P]); play(C.t, 'pts', [P, P]);
    via(C, A); check('fusion inverse : maîtrise jamais perdue', A.t.geoState('pts').mastered); }
  { const A = await dev(), B = await dev();
    play(A.t, 'pts', [P, P, P, P, P, P]); play(B.t, 'dds', [P, P, P, P, P, P]); play(B.t, 'dds', [P, P, P, P, P, P]);
    via(B, A); via(A, B);
    check('fusion : familles indépendantes, A et B identiques', A.t.geoState('pts').p === 2 && A.t.geoState('dds').p === 3 && J(A.t.db.activity.geo) === J(B.t.db.activity.geo)); }
  { const A = await dev(); play(A.t, 'pts', [P, P, P, P, P, P]);
    const bad = JSON.parse(J(A.t.backupData())); bad.activity.geo = { pts: { p: 99, r: 'abc', done: 'x' }, dds: [], bogus: 1, par: { p: 3, r: [1], done: 4 } };
    A.t.applyBackup(bad, 'merge');
    check('fusion d\'une sauvegarde malformée : borné, rien perdu, aucune erreur', A.t.geoState('pts').p === 4 && A.t.geoState('dds').p === 1 && A.t.db.activity.geo.par.p === 3 && A.t.db.activity.geo.bogus === undefined && A.errors.length === 0, J(A.t.db.activity.geo)); }
  { const hh = mk(base({ activity: { days: [], geo: { pts: { p: 2, r: [1, 0, 1, 1, 1, 1, 0], done: 9 } } } })); await hh.wait(60);
    check('migrate : r plafonné à 5 entrées (les premières)', J(hh.t.db.activity.geo.pts.r) === '[1,0,1,1,1]');
    const out = hh.t.mergeGeo({ pts: { p: 2, r: [1, 1, 1, 1, 1, 1], done: 3 } }, {}), out2 = hh.t.mergeGeo({}, { pts: { p: 2, r: [0, 0, 0, 0, 0, 0, 0], done: 3 } });
    check('mergeGeo : r plafonné à 5 des deux côtés', J(out.pts.r) === '[1,1,1,1,1]' && J(out2.pts.r) === '[0,0,0,0,0]');
    const hs = mk(); await hs.wait(60); for (let i = 0; i < 5; i++) hs.t.geoFinish('pts', 1, true);
    check('un geoFinish ne laisse jamais plus de 5 résultats en cours', hs.t.geoState('pts').r.length === 5 && hs.t.geoFinish('pts', 1, true).r.length === 0); }
  { const L = { pts: { p: 2, r: [1], done: 5 } }, R = { pts: { p: 2, r: [0, 0], done: 5 } };
    check('mergeGeo égalité : le local garde son r', J(h.t.mergeGeo(L, R).pts) === J({ p: 2, r: [1], done: 5 }) && J(h.t.mergeGeo(R, L).pts) === J({ p: 2, r: [0, 0], done: 5 }));
    const res = h.t.mergeGeo(L, R); res.pts.r.push(1); check('mergeGeo : pas d\'alias avec les entrées', J(L.pts.r) === '[1]' && J(R.pts.r) === '[0,0]'); }

  /* généralisation : normSeries/mergeSeries paramétrés, enveloppes du calcul inchangées */
  { const K = ['a', 'b'], s = h.t.normSeries({ a: { p: 9, r: [1, 1, 1], done: 1, m: true }, c: { p: 1 } }, K, 3, 2);
    check('normSeries : paramétrée (clés, maxP, maxR)', J(s) === J({ a: { p: 3, r: [1, 1], done: 1, m: true } }), J(s));
    const m = h.t.mergeSeries({ a: { p: 1, r: [], done: 0 } }, { a: { p: 2, r: [1], done: 0 } }, K, 3, 2);
    check('mergeSeries : paramétrée', J(m) === J({ a: { p: 2, r: [1], done: 0 } }), J(m));
    check('normCalc = normSeries(add/sub/mul/div, 5, 4)', J(h.t.normCalc({ add: { p: 9, r: [1, 1, 1, 1, 1, 1], done: 1 }, pts: { p: 1 } })) === J({ add: { p: 5, r: [1, 1, 1, 1], done: 1 } })); }
  done();
})();
