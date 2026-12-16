/* Atelier de géométrie : famille « Placer un point sur une droite » (pla), paliers 1 à 3, mode de réponse `tap-mark` (moteur pur de geo.js).
   Les attendus (ensemble des repères valables d'après le texte de la consigne, diagnostic, gabarits) sont recalculés ici, indépendamment de geo.js :
   la consigne est relue par expression régulière puis évaluée par des inégalités écrites à la main (min/max), jamais par la table du moteur. */
const { make, check, done } = require('./harness');
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* les 7 gabarits (exactement) → prédicat sur les indices (a = A, b = B, i = repère) */
const TPL = {
  'Place M sur le segment [AB].': (i, a, b) => i >= Math.min(a, b) && i <= Math.max(a, b),
  'Place M sur la droite (AB), mais pas sur [AB].': (i, a, b) => i < Math.min(a, b) || i > Math.max(a, b),
  'Place M sur la demi-droite [AB).': (i, a, b) => b > a ? i >= a : i <= a,
  'Place M sur la droite (AB), mais pas sur la demi-droite [AB).': (i, a, b) => b > a ? i < a : i > a,
  'Place M sur [AB), mais pas sur [AB].': (i, a, b) => b > a ? i > b : i < b,
  'Place M sur la demi-droite [AB) et sur la demi-droite [BA).': (i, a, b) => (b > a ? i >= a : i <= a) && (b > a ? i <= b : i >= b),
  'Place le milieu M du segment [AB].': (i, a, b) => 2 * i === a + b,
  'Place M pour que A soit le milieu de [MB].': (i, a, b) => i + b === 2 * a
};
const BY_P = {
  1: ['Place M sur le segment [AB].', 'Place M sur la droite (AB), mais pas sur [AB].'],
  2: ['Place M sur la demi-droite [AB).', 'Place M sur la droite (AB), mais pas sur la demi-droite [AB).', 'Place M sur [AB), mais pas sur [AB].', 'Place M sur la demi-droite [AB) et sur la demi-droite [BA).'],
  3: ['Place le milieu M du segment [AB].', 'Place M pour que A soit le milieu de [MB].']
};
const CODES = ['pla-wrong-side', 'pla-beyond-end', 'pla-inside', 'pla-endpoint', 'pla-near-mid', 'pla-sym-side', 'pla-one-cond', 'pla-wrong-mark'];

/* indices de A et B, ids valables recalculés */
function oracle(q) {
  const c = q.fig.cands, at = id => c.findIndex(m => { const pt = q.fig.points.find(x => x.id === id); return pt && m.x === pt.x && m.y === pt.y; });
  const a = at('A'), b = at('B'), f = TPL[q.prompt];
  if (!f || a < 0 || b < 0 || a === b) return null;
  return { a, b, ids: c.map((m, i) => f(i, a, b) ? m.id : null).filter(Boolean) };
}
/* code de diagnostic attendu d'un repère non valable, écrit ici d'après la description du modèle de question (pas d'après geo.js) */
function expectCode(prompt, i, a, b) {
  const dir = b > a ? 1 : -1, ends = i === a || i === b, inSeg = i >= Math.min(a, b) && i <= Math.max(a, b), behind = dir * (i - a) < 0;
  if (prompt === 'Place M sur le segment [AB].') return 'pla-beyond-end';
  if (prompt === 'Place M sur la droite (AB), mais pas sur [AB].') return ends ? 'pla-endpoint' : 'pla-inside';
  if (prompt === 'Place M sur la demi-droite [AB).') return 'pla-wrong-side';
  if (prompt === 'Place M sur la droite (AB), mais pas sur la demi-droite [AB).') return i === a ? 'pla-endpoint' : 'pla-inside';
  if (prompt === 'Place M sur [AB), mais pas sur [AB].') return behind ? 'pla-wrong-side' : ends ? 'pla-endpoint' : 'pla-inside';
  if (prompt === 'Place M sur la demi-droite [AB) et sur la demi-droite [BA).') return 'pla-one-cond';
  if (prompt === 'Place le milieu M du segment [AB].') return Math.abs(i - (a + b) / 2) === 1 ? 'pla-near-mid' : ends ? 'pla-endpoint' : !inSeg ? 'pla-beyond-end' : 'pla-wrong-mark';
  return !behind && i !== a ? 'pla-sym-side' : Math.abs(i - (2 * a - b)) === 1 ? 'pla-near-mid' : 'pla-wrong-mark';
}
/* un message pédagogique : ni chiffre, ni crochet/parenthèse, ni lettre de point isolée, ni oui/non */
const msgBad = msg => typeof msg !== 'string' || !msg || /\d/.test(msg) || /[()[\]]/.test(msg) || /(?<![\p{L}])[A-Z](?![\p{L}])/u.test(msg) || /\b(oui|non)\b/i.test(msg);
/* balayage de fuite : rien dans la figure ni la consigne ne désigne un repère valable */
const leaks = q => {
  const s = JSON.stringify(Object.assign({}, q, { answer: undefined, alt: undefined, sol: undefined, explain: undefined }));
  return /valid|valable|good|correct|answer|right|ok"/i.test(s.replace(/"family":"pla"/, '')) || q.fig.cands.some(m => Object.keys(m).sort().join() !== 'id,x,y');
};

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  check('GEO_FAMS contient pla (5 familles)', same(T.GEO_FAMS, ['pts', 'dds', 'par', 'bis', 'pla']), JSON.stringify(T.GEO_FAMS));
  check('GEO_LIVE inchangé (le hub n’affiche pas encore pla)', same(T.GEO_LIVE, ['pts', 'dds', 'par', 'bis']), JSON.stringify(T.GEO_LIVE));
  check('GEO_MSG : un message par code de diagnostic', CODES.every(k => typeof T.GEO_MSG[k] === 'string' && !msgBad(T.GEO_MSG[k])), JSON.stringify(CODES.filter(k => msgBad(T.GEO_MSG[k]))));
  check('constantes de série inchangées', T.GEO_SERIES === 6 && T.GEO_PASS === 5 && T.GEO_PALIERS === 4);

  const N = 2000, stat = {};
  for (let p = 1; p <= 3; p++) {
    const rng = lcg(90 + p), seen = new Set(), codes = new Set(), orient = new Set(), ys = new Set(), sizes = new Set();
    const win = { k: Array(9).fill(0), A: 0, B: 0 }; let bad = {};
    const fail = (n, d) => { if (!(n in bad)) bad[n] = String(d).slice(0, 220); };
    for (let i = 0; i < N; i++) {
      const q = T.genQ('pla', p, rng), o = oracle(q), tag = 'P' + p + ' #' + i;
      if (!(q && q.family === 'pla' && q.p === p && q.mode === 'tap-mark' && typeof q.prompt === 'string' && typeof q.explain === 'string' && q.explain && Array.isArray(q.answer) && q.alt && typeof q.alt === 'object' && q.sol && same(q.sol.cands, q.answer))) { fail('structure', tag + JSON.stringify(q).slice(0, 150)); continue; }
      if (!BY_P[p].includes(q.prompt)) { fail('gabarit du palier', tag + q.prompt); continue; }
      if (!o) { fail('A et B sur des repères distincts', tag); continue; }
      seen.add(q.prompt); orient.add(o.b > o.a);
      if (!same(q.answer, o.ids)) fail('answer = ensemble recalculé', tag + ' ' + q.prompt + ' a=' + o.a + ' b=' + o.b + ' ' + JSON.stringify(q.answer) + ' vs ' + JSON.stringify(o.ids));
      if (!(q.answer.length >= 1 && q.answer.length <= (p === 3 ? 1 : 4))) fail('1 ≤ |answer| ≤ 4 (palier 3 : 1)', tag + JSON.stringify(q.answer));
      sizes.add(q.answer.length);
      /* figure */
      const f = q.fig, c = f.cands;
      if (!T.figCheck(f).ok) fail('figCheck', tag + JSON.stringify(T.figCheck(f).problems));
      if (!(c.length === 9 && c.every((m, k) => m.id === 'm' + k && m.x === 2 + k && m.y === c[0].y && m.y >= 2 && m.y <= 6))) fail('9 repères alignés, horizontaux, m0.. dans l’ordre', tag + JSON.stringify(c));
      ys.add(c[0].y);
      if (!(f.view && f.view.xmin === 0 && f.view.xmax === 12 && f.view.ymin === 0 && f.view.ymax === 8 && f.grid === null && same(f.marks, []) && f.objs.length === 1 && f.objs[0].kind === 'line' && f.objs[0].a === 'A' && f.objs[0].b === 'B' && f.objs[0].name === '' && f.points.length === 2)) fail('modèle de figure', tag);
      if (leaks(q)) fail('aucune fuite dans la figure ni la consigne', tag);
      if (q.answer.some(id => q.prompt.includes(id)) || /\d/.test(q.explain) || /\bm\d\b/.test(q.explain)) fail('ni la consigne ni le corrigé ne donnent la valeur', tag + q.explain);
      /* correction de tous les repères */
      for (const m of c) {
        const r = T.checkQ(q, m.id), good = o.ids.includes(m.id);
        if (good) { if (!(r && r.ok === true)) fail('repère valable accepté', tag + m.id); continue; }
        if (!(r && r.ok === false && CODES.includes(r.code) && r.msg === T.GEO_MSG[r.code] && !msgBad(r.msg))) { fail('repère faux : code connu, message sans chiffre ni lettre ni notation', tag + JSON.stringify(r)); continue; }
        codes.add(r.code);
        { const k = Number(m.id.slice(1)); if (r.code !== expectCode(q.prompt, k, o.a, o.b)) fail('code de diagnostic attendu', tag + q.prompt + ' a=' + o.a + ' b=' + o.b + ' ' + m.id + ' ' + r.code); }
        if (r.code === 'pla-one-cond' && !/ et sur /.test(q.prompt)) fail('pla-one-cond : seulement pour le gabarit à deux conditions', tag);
      }
      for (const bad2 of ['zz', 3, null, undefined, {}, 'm9', 'm-1', ['m0']]) if (!rangeErr(() => T.checkQ(q, bad2))) fail('réponse hors des repères → RangeError', tag + JSON.stringify(bad2));
      /* sonde : positions constantes, A, B */
      c.forEach((m, k) => { if (o.ids.includes(m.id)) win.k[k]++; });
      if (o.ids.includes('m' + o.a)) win.A++; if (o.ids.includes('m' + o.b)) win.B++;
    }
    Object.keys(bad).forEach(n => check('P' + p + ' (' + N + ' tirages) : ' + n, false, bad[n]));
    check('P' + p + ' : aucune anomalie sur ' + N + ' tirages', Object.keys(bad).length === 0);
    check('P' + p + ' : tous les gabarits du palier apparaissent, et eux seuls', same([...seen].sort(), BY_P[p].slice().sort()), JSON.stringify([...seen]));
    check('P' + p + ' : A à gauche comme à droite de B', orient.size === 2);
    check('P' + p + ' : la droite change de hauteur', ys.size >= 4, JSON.stringify([...ys]));
    check('P' + p + ' : plusieurs tailles d’ensemble valable (sauf palier 3 : un seul repère)', p === 3 ? same([...sizes], [1]) : sizes.size >= 2, JSON.stringify([...sizes]));
    check('P' + p + ' : des diagnostics variés (≥ ' + (p === 3 ? 3 : 2) + ' codes)', codes.size >= (p === 3 ? 3 : 2), JSON.stringify([...codes]));
    /* sonde statistique : aucune position constante (ni A, ni B, ni le repère central) ne gagne plus de 45 % des tirages.
       Palier 2 : les gabarits à demi-droite non bornée contiennent toujours un repère extrême ; le 4ᵉ gabarit (borné : segment [AB]) pèse 25 % des tirages pour que le meilleur repère constant reste sous 45 %. */
    const rate = x => x / N;
    win.k.forEach((x, k) => check('P' + p + ' sonde : repère constant d’indice ' + k + ' ≤ 45 % (' + (100 * rate(x)).toFixed(1) + ' %)', rate(x) <= 0.45));
    check('P' + p + ' sonde : « toujours le repère de A » ≤ 45 % (' + (100 * rate(win.A)).toFixed(1) + ' %)', rate(win.A) <= 0.45);
    check('P' + p + ' sonde : « toujours le repère de B » ≤ 45 % (' + (100 * rate(win.B)).toFixed(1) + ' %)', rate(win.B) <= 0.45);
    stat[p] = win;
  }

  /* contrôle positif du balayage de fuite : une fuite injectée est détectée */
  { const q = T.genQ('pla', 1, lcg(5)), q2 = JSON.parse(JSON.stringify(q)); q2.fig.cands[3].valid = true; const q3 = JSON.parse(JSON.stringify(q)); q3.fig.cands[0].aria = 'valable';
    check('balayage de fuite : sain → rien ; champ injecté / mot « valable » → détecté', !leaks(q) && leaks(q2) && leaks(q3)); }

  /* rng dégénéré, déterminisme, erreurs de palier / famille */
  for (const [name, r] of [['0', () => 0], ['0,999…', () => 0.999999999], ['1', () => 1], ['NaN', () => NaN], ['-1', () => -1]]) {
    let okAll = true; for (let p = 1; p <= 3; p++) { const q = T.genQ('pla', p, r), o = oracle(q); if (!(o && same(q.answer, o.ids) && T.figCheck(q.fig).ok)) okAll = false; }
    check('rng dégénéré (' + name + ') : questions valides aux paliers 1 à 3', okAll);
  }
  check('même graine → même question ; graines différentes → questions différentes', same(T.genQ('pla', 2, lcg(7)), T.genQ('pla', 2, lcg(7))) && new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(T.genQ('pla', 2, lcg(100 + i))))).size > 10);
  check('rng par défaut (Math.random) accepté', ['1', '2', '3'].every(p => { const q = T.genQ('pla', Number(p)); return !!oracle(q) && same(q.answer, oracle(q).ids); }));
  check('genQ(pla, palier invalide) → RangeError', [0, 5, -1, 1.5, NaN, '1', null, undefined].every(p => rangeErr(() => T.genQ('pla', p, lcg(1)))));
  check('checkQ : mode inconnu → RangeError (inchangé)', rangeErr(() => T.checkQ({ mode: 'zzz' }, 'm0')));

  /* replis déterministes */
  for (let p = 1; p <= 3; p++) {
    const f1 = T.geoFallback('pla', p), f2 = T.geoFallback('pla', p), o = oracle(f1);
    check('repli pla P' + p + ' : déterministe, valide, bon palier', same(f1, f2) && f1.family === 'pla' && f1.p === p && f1.mode === 'tap-mark' && !!o && same(f1.answer, o.ids) && T.figCheck(f1.fig).ok && T.checkQ(f1, f1.answer[0]).ok === true, JSON.stringify(f1).slice(0, 150));
    check('repli pla P' + p + ' : GEO_FALLBACK.pla[' + (p - 1) + '] n’est pas modifié par la construction', same(T.GEO_FALLBACK.pla[p - 1], Object.assign({}, T.GEO_FALLBACK.pla[p - 1])) && Array.isArray(T.GEO_FALLBACK.pla) && T.GEO_FALLBACK.pla.length >= 3);
  }
  check('geoFallback(pla, 0 / invalide) → RangeError', [0, -1, 1.5, '1', null].every(p => rangeErr(() => T.geoFallback('pla', p))));

  /* figCheck : repères (cands) — contrôles négatifs, sans effet sur les autres familles */
  { const q = T.genQ('pla', 1, lcg(11)), cl = () => JSON.parse(JSON.stringify(q.fig));
    /* chaque contrôle est isolé : le message attendu figure dans les problèmes, et c'est le seul problème portant sur les repères */
    const bad = (name, re, mut) => { const f = cl(); mut(f); const pr = T.figCheck(f).problems, own = pr.filter(s => /repère|point nommé/.test(s)); check('figCheck refuse : ' + name, T.figCheck(f).ok === false && own.length === 1 && re.test(own[0]), JSON.stringify(pr)); };
    check('figCheck accepte une figure à repères saine', T.figCheck(cl()).ok === true);
    bad('cands qui n’est pas un tableau', /au moins deux repères/, f => { f.cands = {}; });
    bad('un seul repère', /au moins deux repères/, f => { f.cands = f.cands.slice(0, 1); });
    bad('repères non alignés', /non alignés/, f => { f.cands[4].y += 1; });
    bad('repères non équidistants', /non alignés ou non équidistants/, f => { f.cands.slice(5).forEach(m => { m.x += 1; }); });
    bad('repères confondus (pas nul)', /repères confondus/, f => { f.cands[1].x = f.cands[0].x; });
    bad('identifiant en double', /identifiant de repère inattendu : m1/, f => { f.cands[2].id = 'm1'; });
    bad('identifiant hors suite m0, m1…', /identifiant de repère inattendu : x2/, f => { f.cands[2].id = 'x2'; });
    bad('repères alignés au-delà de la vue (A et B restent sur des repères)', /repère hors de la vue/, f => { [11, 12, 13].forEach((x, k) => f.cands.push({ id: 'm' + (9 + k), x, y: f.cands[0].y })); });
    bad('coordonnée non entière', /repères mal formés/, f => { f.cands[2].x = 4.5; });
    bad('un point nommé sur la droite mais pas sur un repère', /point nommé hors des repères/, f => { f.points[0].x = 1; });
    bad('repère mal formé', /repères mal formés/, f => { f.cands[2] = null; });
    const g = T.genQ('pts', 1, lcg(3)); check('figures sans cands : validation inchangée', T.figCheck(g.fig).ok === true && T.figCheck(T.genQ('dds', 3, lcg(3)).fig).ok === true);
  }

  /* état : la famille pla se joue comme les autres (séries de 6, passage à 5) */
  { const hh = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }); await hh.wait(80); const U = hh.t;
    check('geoState(pla) : état neuf', same(U.geoState('pla'), { p: 1, r: [], done: 0, mastered: false }));
    let r; for (const ok of [true, true, true, true, true, false]) r = U.geoFinish('pla', U.geoState('pla').p, ok);
    check('geoFinish(pla) : 5 sur 6 → palier 2 débloqué', r.series === 'passed' && r.p === 2 && U.geoState('pla').p === 2 && hh.errors.length === 0, JSON.stringify(r));
    check('geoFinish(pla) : les autres familles ne bougent pas', U.geoState('pts').p === 1 && U.geoState('bis').done === 0); }
  done();
})();
