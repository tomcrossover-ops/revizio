/* 3.44.3 — « essai libre » : réussir une série d'essai à un palier plus haut débloque ce palier (calc, geo, conv).
   État `t: { p, r }` (facultatif), moteur (calcFinish/geoFinish/convFinish), normalisation (normSeries & co), fusion (mergeSeries & co), migrate, sauvegarde. */
const { make, check, done } = require('./harness');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const J = x => JSON.stringify(x);
  const fresh = async store => { const h = make({ store: store || base() }); await h.wait(60); return h; };
  /* les trois ateliers derrière une même interface : state(), fin(p, ok), seed(entrée) */
  const kinds = T => ({
    calc: { SER: T.CALC_SERIES, PASS: T.CALC_PASS, MAXP: T.CALC_MAXP, LIVE: T.CALC_MAXP, state: () => T.calcState('add'), fin: (p, ok) => T.calcFinish('add', p, ok), seed: e => { T.db.activity.calc = { add: e }; }, raw: () => T.db.activity.calc.add, norm: T.normCalc, merge: T.mergeCalc, wrap: e => ({ add: e }), pick: o => o.add, top: 'mastered' },
    geo: { SER: T.GEO_SERIES, PASS: T.GEO_PASS, MAXP: T.GEO_PALIERS, LIVE: T.GEO_PALIERS, state: () => T.geoState('pts'), fin: (p, ok) => T.geoFinish('pts', p, ok), seed: e => { T.db.activity.geo = { pts: e }; }, raw: () => T.db.activity.geo.pts, norm: T.normGeo, merge: T.mergeGeo, wrap: e => ({ pts: e }), pick: o => o.pts, top: 'mastered' },
    conv: { SER: T.CONV_SERIES, PASS: T.CONV_PASS, MAXP: 5, LIVE: T.CONV_LIVEP, state: () => T.convState(), fin: (p, ok) => T.convFinish(p, ok), seed: e => { T.db.activity.conv = e; }, raw: () => T.db.activity.conv, norm: T.normConv, merge: T.mergeConv, wrap: e => e, pick: o => o, top: 'passed' },
  });
  const h0 = await fresh(); const T0 = h0.t;
  for (const name of ['calc', 'geo', 'conv']) {
    const K0 = kinds(T0)[name], SER = K0.SER, PASS = K0.PASS, MAXR = SER - 1, LIVE = K0.LIVE;
    const run = async (entry, f) => { const h = await fresh(); const T = h.t, K = kinds(T)[name]; if (entry) K.seed(entry); f(K, T, h); };
    const lab = s => name + ' : ' + s;

    /* ---- moteur ---- */
    await run({ p: 1, r: [], done: 0 }, K => {
      const r = K.fin(3, true), st = K.state();
      check(lab('1er essai libre réussi : continue, p/r inchangés, t mémorisé'), r.series === 'continue' && r.p === 1 && J(r.r) === '[]' && J(r.t) === '[1]' && J(st.t) === J({ p: 3, r: [1] }) && st.p === 1 && st.done === 1, J(r) + J(st));
      check(lab('t stocké tel quel dans db'), J(K.raw().t) === J({ p: 3, r: [1] }), J(K.raw()));
      const r2 = K.fin(3, false);
      check(lab('2e essai raté : t = [1,0]'), r2.series === 'continue' && J(r2.t) === '[1,0]' && J(K.state().t) === J({ p: 3, r: [1, 0] }));
    });
    await run({ p: 1, r: [1, 0], done: 4 }, K => {
      let last; for (let i = 0; i < SER; i++) last = K.fin(3, true);
      const st = K.state();
      const expectP = Math.min(3 + 1, LIVE);
      check(lab('série d\'essai libre 100 % : passed (palier 3 débloqué), r repart à [], t supprimé'),
        (last.series === 'passed') && last.p === expectP && J(last.r) === '[]' && J(last.t) === '[]' && st.p === expectP && J(st.r) === '[]' && st.t === undefined && K.raw().t === undefined && st.done === 4 + SER, J(last) + J(st));
    });
    await run({ p: 1, r: [], done: 0 }, K => {
      let last; for (let i = 0; i < SER; i++) last = K.fin(2, i < PASS);
      check(lab('essai libre juste au seuil (' + PASS + '/' + SER + ') : passed, palier 2 validé -> palier 3 débloqué'), last.series === 'passed' && K.state().p === 3 && K.state().t === undefined, J(last) + J(K.state()));
    });
    await run({ p: 2, r: [1], done: 3 }, K => {
      let last; for (let i = 0; i < SER; i++) last = K.fin(3, i >= SER - PASS + 1 ? true : false);
      const good = PASS - 1;
      check(lab('essai libre raté (' + good + '/' + SER + ') : failed, t supprimé, p/r intacts, done +' + SER), last.series === 'failed' && last.p === 2 && J(last.r) === '[1]' && J(last.t) === '[]' && K.state().t === undefined && K.state().p === 2 && J(K.state().r) === '[1]' && K.state().done === 3 + SER, J(last) + J(K.state()));
      const n = K.fin(3, true);
      check(lab('après un échec, nouvel essai repart de zéro'), n.series === 'continue' && J(n.t) === '[1]');
    });
    await run({ p: 1, r: [], done: 0 }, K => {
      K.fin(3, true); K.fin(3, true);
      const r = K.fin(2, false);
      check(lab('changement de palier d\'essai : t repart de zéro avec le nouveau palier'), J(K.state().t) === J({ p: 2, r: [0] }) && J(r.t) === '[0]', J(K.state()));
    });
    await run({ p: 2, r: [1, 1], done: 5, t: { p: 3, r: [1, 1, 0] } }, K => {
      const r = K.fin(1, true), st = K.state();
      check(lab('rejeu palier 1 : r, p, t inchangés'), J(st.r) === '[1,1]' && st.p === 2 && J(st.t) === J({ p: 3, r: [1, 1, 0] }) && st.done === 6 && J(r.r) === '[1,1]', J(st));
    });
    await run({ p: 1, r: Array(MAXR).fill(1), done: 4, t: { p: 3, r: [1] } }, K => {
      const r = K.fin(1, true), st = K.state();
      check(lab('la série normale du palier courant réussie (p 1 -> 2) ne touche pas un t d\'un palier plus haut'), r.series === 'passed' && st.p === 2 && J(st.t) === J({ p: 3, r: [1] }), J(st));
    });
    await run({ p: 2, r: Array(MAXR).fill(1), done: 4, t: { p: 3, r: [1] } }, K => {
      const r = K.fin(2, true), st = K.state();
      check(lab('palier courant validé : p atteint le palier du t -> t supprimé (devenu sans objet)'), r.series === 'passed' && st.p === 3 && st.t === undefined && K.raw().t === undefined && J(r.t) === '[]', J(st) + J(K.raw()));
    });
    await run({ p: 1, r: [], done: 0, t: { p: 3, r: [1, 1] } }, K => {
      const r = K.fin(1, true); // palier courant 1 : une question de série, t intact
      check(lab('une question de série garde t'), J(K.state().t) === J({ p: 3, r: [1, 1] }) && J(K.state().r) === '[1]');
    });
    /* dernier palier jouable : maîtrisé (calc/geo) ou plafond (conv) */
    await run({ p: 1, r: [1], done: 2 }, K => {
      let last; for (let i = 0; i < SER; i++) last = K.fin(LIVE, true);
      const st = K.state();
      if (name === 'conv') check(lab('dernier palier jouable (plafond lot 1) : passed, p = ' + LIVE + ', pas de maîtrise, t supprimé, r []'), last.series === 'passed' && st.p === LIVE && !st.mastered && st.t === undefined && J(st.r) === '[]' && K.raw().m === undefined, J(st) + J(K.raw()));
      else check(lab('dernier palier réussi en essai libre : maîtrisé (p reste ' + LIVE + ', m: true), r []'), last.series === (name === 'geo' ? 'mastered' : 'passed') && st.p === LIVE && st.mastered && K.raw().m === true && J(st.r) === '[]' && st.t === undefined, J(last) + J(st));
    });
    /* garde-fous */
    await run({ p: 2, r: [], done: 0, t: { p: 3, r: [1] } }, K => {
      let threw = false; try { K.fin(LIVE + 1, true); } catch (e) { threw = e && e.name === 'RangeError'; }
      check(lab('palier hors plage : RangeError, t intact'), threw && J(K.state().t) === J({ p: 3, r: [1] }));
    });
    await run({ p: 2, r: [], done: 0, t: { p: 2, r: [1] } }, K => { check(lab('état lu : t.p ≤ p ignoré'), K.state().t === undefined); });
    await run({ p: 2, r: [], done: 0, t: { p: 3, r: Array(30).fill(1), x: 9 } }, K => { check(lab('état lu : r tronqué, champ en trop ignoré'), K.state().t.r.length === MAXR && Object.keys(K.state().t).join() === 'p,r', J(K.state().t)); });
    await run({ p: 2, r: [], done: 0 }, (K, T) => {
      const before = T.questState().qs; K.fin(3, true); K.fin(3, false);
      check(lab('essai libre : un seul onQuizAnswered / markActivity par exercice (anti-triche inchangé)'), T.questState().qs === before + 2);
    });

    /* ---- normalisation ---- */
    const N = K0.norm, mk = t => K0.pick(N(K0.wrap({ p: 2, r: [], done: 0, t })));
    check(lab('norm : t valide conservé'), J(mk({ p: 3, r: [1, 0] }).t) === J({ p: 3, r: [1, 0] }));
    check(lab('norm : r filtré 0/1 et tronqué à ' + MAXR), J(mk({ p: 4, r: [1, 2, 'x', 0, 1, 1, 1, 1, 1, 1] }).t.r) === J([1, 0, 1, 1, 1, 1].slice(0, MAXR)), J(mk({ p: 4, r: [1, 2, 'x', 0, 1, 1, 1, 1, 1, 1] }).t));
    for (const bad of [null, 5, 'x', [], [1], true, { p: 'a', r: [1] }, { p: 1.5, r: [1] }, { p: 0, r: [1] }, { p: 99, r: [1] }, { p: NaN, r: [1] }, { p: 2, r: [1] }, { p: 1, r: [1] }, { p: 3, r: [] }, { p: 3, r: 'x' }, { p: 3 }, { r: [1] }])
      check(lab('norm : t hostile ' + J(bad) + ' ignoré'), mk(bad).t === undefined, J(mk(bad)));
    check(lab('norm : rien d\'autre que {p, r} (champs en trop, __proto__)'), Object.keys(mk({ p: 3, r: [1], z: 1, done: 3, m: true, constructor: 5 }).t).join() === 'p,r' && Object.keys(mk(JSON.parse('{"p":3,"r":[1],"__proto__":{"p":4,"polluted":1}}')).t).join() === 'p,r' && ({}).polluted === undefined);
    check(lab('norm : t sur un état à p = max (sans objet) ignoré'), K0.pick(N(K0.wrap({ p: 5, r: [], done: 0, t: { p: 5, r: [1] } }))).t === undefined);
    check(lab('norm : idempotent avec t'), J(N(N(K0.wrap({ p: 2, r: [1], done: 4, t: { p: 3, r: [1, 0] } })))) === J(N(K0.wrap({ p: 2, r: [1], done: 4, t: { p: 3, r: [1, 0] } }))));
    check(lab('norm : sauvegarde 3.44.2 (sans t) inchangée'), J(N(K0.wrap({ p: 2, r: [1], done: 4 }))) === J(K0.wrap({ p: 2, r: [1], done: 4 })));
    check(lab('norm : t non possédé (hérité) ignoré'), (() => { const e = Object.create({ t: { p: 3, r: [1] } }); e.p = 2; e.done = 0; return K0.pick(N(K0.wrap(e))).t === undefined; })());

    /* ---- fusion ---- */
    const M = (a, b) => K0.pick(K0.merge(K0.wrap(a), K0.wrap(b)));
    check(lab('fusion : le p plus avancé gagne, même contre un done plus grand et un t plus long (règle simple : pas de greffe)'), J(M({ p: 3, r: [], done: 1 }, { p: 2, r: [], done: 9, t: { p: 4, r: [1, 1] } })) === J({ p: 3, r: [], done: 1 }) && J(M({ p: 2, r: [], done: 9, t: { p: 4, r: [1, 1] } }, { p: 3, r: [], done: 1 })) === J({ p: 3, r: [], done: 1 }));
    check(lab('fusion : à avancement égal, le t le plus long gagne (dans les deux sens)'), (() => { const a = { p: 2, r: [], done: 9, t: { p: 3, r: [1] } }, b = { p: 2, r: [], done: 2, t: { p: 3, r: [1, 1] } }; return J(M(a, b).t) === J({ p: 3, r: [1, 1] }) && J(M(b, a).t) === J({ p: 3, r: [1, 1] }) && M(a, b).done === 2; })());
    check(lab('fusion : à avancement égal, un t vaut mieux que pas de t'), J(M({ p: 2, r: [], done: 9 }, { p: 2, r: [], done: 2, t: { p: 3, r: [1] } }).t) === J({ p: 3, r: [1] }));
    check(lab('fusion : sans t des deux côtés, le done le plus grand gagne (inchangé)'), M({ p: 2, r: [1], done: 3 }, { p: 2, r: [0], done: 8 }).done === 8);
    check(lab('fusion : t égal en longueur : le plus grand done gagne'), M({ p: 2, r: [], done: 3, t: { p: 3, r: [1] } }, { p: 2, r: [], done: 8, t: { p: 4, r: [0] } }).done === 8);
    check(lab('fusion : t sans objet (t.p ≤ p du gagnant) supprimé'), M({ p: 3, r: [], done: 3 }, { p: 2, r: [], done: 8, t: { p: 3, r: [1] } }).t === undefined && M({ p: 3, r: [], done: 3, t: { p: 3, r: [1] } }, { p: 3, r: [], done: 1 }).t === undefined);
    check(lab('fusion : un côté absent -> l\'autre, t compris'), J(K0.pick(K0.merge(K0.wrap({ p: 2, r: [], done: 1, t: { p: 3, r: [1] } }), {}))) === J({ p: 2, r: [], done: 1, t: { p: 3, r: [1] } }));
    check(lab('fusion : copie profonde (le résultat ne partage pas t avec l\'entrée)'), (() => { const a = { p: 2, r: [], done: 1, t: { p: 3, r: [1] } }; const m = M(a, { p: 2, r: [], done: 0 }); m.t.r.push(0); return a.t.r.length === 1; })());
    check(lab('fusion : t hostile ignoré'), M({ p: 2, r: [], done: 1, t: { p: 'x', r: 'y' } }, { p: 2, r: [], done: 0, t: null }).t === undefined);
    check(lab('fusion : idempotente et symétrique sur (p, t)'), (() => { const a = { p: 2, r: [1], done: 5, t: { p: 3, r: [1, 0] } }, b = { p: 2, r: [0], done: 5, t: { p: 4, r: [1] } }; const ab = M(a, b), ba = M(b, a); return J(ab.t) === J({ p: 3, r: [1, 0] }) && J(ba.t) === J({ p: 3, r: [1, 0] }) && J(M(ab, ab)) === J(ab); })());
  }

  /* ---- migrate, sauvegarde, restauration (calc comme représentant des trois) ---- */
  { const h = await fresh(base({ activity: { days: [], calc: { add: { p: 2, r: [1], done: 3, t: { p: 4, r: [1, 1] } }, sub: { p: 2, r: [], done: 1, t: { p: 1, r: [1] } }, mul: { p: 1, r: [], done: 0, t: { p: 3, r: 'x' } } }, geo: { pts: { p: 1, r: [], done: 2, t: { p: 3, r: [1, 0, 1] } } }, conv: { p: 1, r: [], done: 2, t: { p: 2, r: [0] } } } })), T = h.t;
    check('migrate : t valide conservé (calc, geo, conv)', J(T.db.activity.calc.add.t) === J({ p: 4, r: [1, 1] }) && J(T.db.activity.geo.pts.t) === J({ p: 3, r: [1, 0, 1] }) && J(T.db.activity.conv.t) === J({ p: 2, r: [0] }), J(T.db.activity));
    check('migrate : t sans objet ou hostile supprimé', T.db.activity.calc.sub.t === undefined && T.db.activity.calc.mul.t === undefined);
    const once = J(T.db.activity); T.migrate(T.db); check('migrate : idempotent avec t', J(T.db.activity) === once);
    const bk = JSON.parse(J(T.backupData()));
    check('sauvegarde : t exporté', J(bk.activity.calc.add.t) === J({ p: 4, r: [1, 1] }) && J(bk.activity.geo.pts.t) === J({ p: 3, r: [1, 0, 1] }) && J(bk.activity.conv.t) === J({ p: 2, r: [0] }));
    const h2 = await fresh(); h2.t.applyBackup(bk, 'replace');
    check('restauration (replace) : t identique', J(h2.t.db.activity.calc) === J(T.db.activity.calc) && J(h2.t.db.activity.geo) === J(T.db.activity.geo) && J(h2.t.db.activity.conv) === J(T.db.activity.conv));
    const h3 = await fresh(); h3.t.applyBackup(bk, 'merge');
    check('restauration (merge sur neuf) : t identique', J(h3.t.db.activity.calc.add) === J(T.db.activity.calc.add) && J(h3.t.db.activity.conv) === J(T.db.activity.conv));
    /* fusion hostile : aucune erreur, aucune pollution */
    const evil = JSON.parse(J(bk)); evil.activity.calc.add.t = { p: 9e9, r: [1], __proto__: { x: 1 } }; evil.activity.geo.pts.t = JSON.parse('{"p":3,"r":[1],"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}}}'); evil.activity.conv.t = 'zzz';
    const h4 = await fresh(); h4.t.applyBackup(evil, 'merge');
    check('import hostile : t invalide ignoré, rien d\'autre que {p,r}, pas de pollution, aucune erreur', h4.t.db.activity.calc.add.t === undefined && Object.keys(h4.t.db.activity.geo.pts.t).join() === 'p,r' && h4.t.db.activity.conv.t === undefined && ({}).polluted === undefined && h4.errors.length === 0, J(h4.t.db.activity));
    const old = JSON.parse(J(bk)); for (const k of ['calc', 'geo']) for (const e of Object.values(old.activity[k])) delete e.t; delete old.activity.conv.t;
    const h5 = await fresh(); h5.t.applyBackup(old, 'replace');
    check('sauvegarde 3.44.2 (sans t) : importée sans erreur, pas de t', h5.errors.length === 0 && h5.t.db.activity.calc.add.t === undefined && h5.t.calcState('add').p === 2); }
  done();
})();
