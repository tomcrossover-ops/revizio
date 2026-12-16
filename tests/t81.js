/* Atelier de géométrie, lot 2 : moteur de l'atelier « Bissectrice » (geo.js, famille bis) et mode de réponse `number`.
   Tous les attendus (bissectrice unique, mesures, écarts de rayons, classification des erreurs, valeurs de `alt`) sont recalculés ici,
   indépendamment de geo.js, en entiers (degrés). La batterie `suite(api, n)` ne dépend que de genQ / checkQ / figCheck / GEO_MSG / geoFallback / GEO_BIS :
   elle tourne sur le vrai moteur (via le harnais) puis sur des copies mutées de geo.js (contexte vm), qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TOUCH_CODES = ['ray-side', 'ray-outside', 'ray-near', 'wrong-ray'], NUM_CODES = ['num-same', 'num-inverse', 'num-compl', 'num-suppl', 'wrong-number', 'out-of-range-deg'];
const BIS_CODES = TOUCH_CODES.concat(NUM_CODES);
const VIEW = { xmin: 0, xmax: 12, ymin: 0, ymax: 6 };
const OUT_OF_RANGE = [12.5, -3, 400, NaN, 361, -1, 360.5, Infinity, -Infinity, 1e9, -0.0001, 0.1];

function suite(api, N, N4 = N) {
  const fails = new Map(); const bad = (n, d = '') => { if (!fails.has(n)) fails.set(n, String(d).slice(0, 300)); };
  const ok = (n, c, d) => { if (!c) bad(n, d); };
  const { genQ, checkQ, figCheck, GEO_MSG, geoFallback } = api;
  const codesSeen = new Set(), stats = {};

  function msgOk(msg, t) {
    const m = typeof msg === 'string' ? msg : '';
    ok('message : texte non vide', m.length > 0, t);
    ok('message : aucun chiffre', !/\d/.test(m), t + ' ' + m);
    ok('message : ni abscisse, ni ordonnée, ni origine, ni repère, ni graduation', !/abscisse|ordonn|origine|repère|graduation|coordonn/i.test(m), t + ' ' + m);
    ok('message : aucune parenthèse, aucun crochet (jamais une notation)', !/[()[\]]/.test(m), t + ' ' + m);
    ok('message : aucune lettre majuscule isolée', !/\b[A-Z]\b/.test(m), t + ' ' + m);
    ok('message : ni moitié, ni double, ni « divis », ni « fois » (pas l’opération à faire)', !/moiti|doubl|divis|fois|multipli/i.test(m), t + ' ' + m);
  }
  const variantOf = q => {
    if (q.prompt === 'Touche la bissectrice de l’angle AOB.') return q.p === 1 ? 'code' : q.p === 2 ? 'meas' : null;
    if (/^OC est la bissectrice de l’angle AOB = \d+°\. Combien mesure l’angle AOC \?$/.test(q.prompt)) return q.p === 3 ? 'half' : q.p === 4 ? 'obtus' : null;
    if (/^OC est la bissectrice de l’angle AOB\. L’angle (AOC|BOC) mesure \d+°\. Combien mesure l’angle AOB \?$/.test(q.prompt)) return 'recip';
    if (q.prompt === 'OC est la bissectrice de l’angle droit AOB. Combien mesure l’angle AOC ?') return 'right';
    return null;
  };
  const capsOf = s => [...new Set((s.match(/(?<![A-Za-zÀ-ÿ’])[A-Z]{1,3}(?![A-Za-zà-ÿ’])/g) || []).join('').split(''))].sort().join(''); // lettres des mots tout en majuscules (AOB, [OD)…), jamais l'initiale d'une phrase
  const numsOf = s => (s.match(/\d+/g) || []).map(Number);
  const BAN_WORDS = /abscisse|ordonn|origine|repère|graduation|coordonn/i;

  function verifyQ(q, p, tag, acc) {
    const t = tag + ' ' + JSON.stringify(q).slice(0, 160);
    ok('structure', q && q.family === 'bis' && q.p === p && typeof q.prompt === 'string' && q.prompt && typeof q.explain === 'string' && q.explain && q.fig && q.alt && typeof q.alt === 'object' && !Array.isArray(q.alt) && q.sol && typeof q.sol === 'object', t);
    if (!q || !q.fig || !q.alt || !q.fig.angles) return null;
    const fig = q.fig, V = variantOf(q);
    ok('énoncé reconnu', !!V, t);
    if (!V) return null;
    ok('palier et variante cohérents', (p === 1 && V === 'code') || (p === 2 && V === 'meas') || (p === 3 && V === 'half') || (p === 4 && ['recip', 'right', 'obtus'].includes(V)), t);
    const touch = V === 'code' || V === 'meas';
    ok('mode', q.mode === (touch ? 'tap-object' : 'number'), t);
    const fc = figCheck(fig); ok('figCheck(q.fig).ok', fc.ok === true, t + ' ' + JSON.stringify(fc.problems));
    ok('aucune clé de réponse dans la figure, aucun mot de la réponse', !/"(answer|sol|alt|explain)"/.test(JSON.stringify(fig)) && !/bissectrice|réponse/i.test(JSON.stringify(fig)), t);
    ok('figure : sans repère, vue fixe, un seul point visible O, aucun objet, marks vide', fig.grid === null && same(fig.view, VIEW) && fig.points.length === 1 && same(fig.points[0], { id: 'O', x: 6, y: 1, label: 'O', lx: 0, ly: -1 }) && Array.isArray(fig.objs) && fig.objs.length === 0 && same(fig.marks, []), t);
    ok('angles : un seul angle de sommet O', Array.isArray(fig.angles) && fig.angles.length === 1 && fig.angles[0].o === 'O', t);
    const an = fig.angles[0], rays = an.rays;
    ok('rayons : id r1…rn dans l’ordre, labels distincts, degrés entiers 0..180, rien d’autre', Array.isArray(rays) && rays.every((r, i) => same(Object.keys(r).sort(), ['deg', 'id', 'label']) && r.id === 'r' + (i + 1) && Number.isInteger(r.deg) && r.deg >= 0 && r.deg <= 180 && /^[A-E]$/.test(r.label)) && new Set(rays.map(r => r.label)).size === rays.length, t);
    ok('rayons : écart d’au moins 10° (marge du générateur ; figCheck exige 8°)', rays.every((r, i) => rays.every((s, j) => i >= j || Math.abs(r.deg - s.deg) >= 10)), t);
    const by = l => rays.find(r => r.label === l), A = by('A'), B = by('B');
    ok('rayons A et B présents ; côtés de l’angle = [id de A, id de B]', A && B && same(an.sides, [A.id, B.id]), t);
    if (!A || !B) return null;
    const T = Math.abs(B.deg - A.deg), M = (a, b) => Math.abs(a.deg - b.deg), sameSide = r => (r.deg - A.deg) * (B.deg - A.deg) > 0;
    ok('angle AOB strictement entre 0° et 180° et pair', T > 0 && T < 180 && T % 2 === 0, t + ' T=' + T);
    const mk = an.marks, V1 = x => JSON.stringify(x);
    const unordered = m => m.kind === 'deg' ? 'deg:' + [m.a, m.b].sort() + ':' + m.deg : m.kind === 'right' ? 'right:' + [m.a, m.b].sort() : 'eq:' + m.arcs.map(a => [...a].sort().join('-')).sort().join('|') + ':' + m.n;
    const marksIs = want => ok('marques : exactement celles attendues (mesures, égalité, angle droit)', Array.isArray(mk) && mk.length === want.length && same(mk.map(unordered).sort(), want.map(unordered).sort()), t + ' obtenu ' + V1(mk) + ' attendu ' + V1(want));
    const pos = (key, i) => { acc.pos[key] = acc.pos[key] || {}; acc.pos[key][i] = (acc.pos[key][i] || 0) + 1; };
    acc.var[V] = (acc.var[V] || 0) + 1;

    if (touch) {
      const cands = rays.filter(r => r !== A && r !== B);
      ok('touch : 3 candidats nommés C, D, E, 5 rayons', rays.length === 5 && same(cands.map(r => r.label).sort(), ['C', 'D', 'E']), t);
      ok('touch : T pair, 40..160 (P1) ou 40..140 (P2)', T >= 40 && T <= (p === 1 ? 160 : 140), t + ' T=' + T);
      ok('touch : tous les candidats du même côté de OA que OB', cands.every(sameSide), t);
      const hits = cands.filter(r => sameSide(r) && 2 * M(r, A) === T), ans = hits[0];
      ok('touch : une seule bissectrice, recalculée (2·AOC = AOB) ; q.answer est son id', hits.length === 1 && q.answer === ans.id, t + ' hits=' + hits.length + ' answer=' + q.answer);
      if (hits.length !== 1) return V;
      ok('touch : leurres à au moins 10° de la bissectrice et des côtés', cands.every(r => r === ans || (Math.abs(M(r, A) - T / 2) >= 10 && Math.abs(M(r, A) - T) >= 10 && M(r, A) >= 10)), t);
      ok('touch : sol = { rays: [answer] }', same(q.sol, { rays: [q.answer] }), t);
      if (V === 'code') marksIs([{ kind: 'eq', arcs: [[A.id, ans.id], [ans.id, B.id]], n: 1 }]);
      else marksIs([{ kind: 'deg', a: A.id, b: B.id, deg: T }].concat(cands.map(r => ({ kind: 'deg', a: A.id, b: r.id, deg: M(r, A) }))));
      if (V === 'code') ok('code : les deux arcs codés ont la même mesure (recalcul)', M(A, ans) === M(ans, B), t);
      /* classification attendue de chaque rayon */
      const exp = r => r === ans ? null : (r === A || r === B) ? 'ray-side' : M(r, A) > T ? 'ray-outside' : Math.abs(2 * M(r, A) - T) <= 40 ? 'ray-near' : 'wrong-ray';
      rays.forEach(r => {
        const e = exp(r), res = checkQ(q, r.id);
        if (e === null) { ok('touch : la bissectrice est acceptée', res.ok === true && Object.keys(res).length === 1, t); return; }
        ok('touch : code ' + e, res.ok === false && res.code === e && res.msg === GEO_MSG[e], t + ' obtenu ' + res.code + ' attendu ' + e);
        codesSeen.add(e);
      });
      ok('touch : alt = exactement les erreurs nommées (hors repli wrong-ray)', same(Object.fromEntries(Object.entries(q.alt).map(([c, a]) => [c, [...a].sort()])), (() => { const o = {}; rays.forEach(r => { const e = exp(r); if (e && e !== 'wrong-ray') (o[e] = o[e] || []).push(r.id); }); Object.keys(o).forEach(k => o[k].sort()); return o; })()), t + ' ' + V1(q.alt));
      ok('touch : id inconnu ou mal formé → RangeError', rangeErr(() => checkQ(q, 'zz')) && rangeErr(() => checkQ(q, 3)) && rangeErr(() => checkQ(q, undefined)) && rangeErr(() => checkQ(q, { x: 1, y: 1 })), t);
      /* position de la bonne réponse : aucun indice par le nom ni par le rang */
      pos('label', ans.label); pos('rank', rays.indexOf(ans));
      acc.cnt.outside = (acc.cnt.outside || 0) + (cands.some(r => M(r, A) > T) ? 1 : 0); acc.cnt.near = (acc.cnt.near || 0) + (cands.some(r => r !== ans && Math.abs(2 * M(r, A) - T) <= 40) ? 1 : 0);
      /* explication */
      const e = q.explain;
      ok('touch : explication sans mot hors figure, sans chiffre (P1), avec A, O, B et la lettre de la bissectrice seulement', !BAN_WORDS.test(e) && capsOf(e) === ['A', 'B', 'O', ans.label].sort().join('') && (V === 'meas' ? same(numsOf(e).sort(), [T, T / 2, T / 2].sort()) : numsOf(e).length === 0), t + ' ' + e + ' ' + capsOf(e));
      ok('touch : l’explication nomme la bonne demi-droite', e.includes('[O' + ans.label + ')'), t + ' ' + e);
    } else {
      const C = by('C');
      ok('number : trois rayons A, B, C', rays.length === 3 && !!C, t);
      if (!C) return V;
      ok('number : C est la bissectrice (du même côté, 2·AOC = AOB = 2·BOC)', sameSide(C) && 2 * M(C, A) === T && M(C, B) === M(C, A), t);
      let g, a, m;
      if (V === 'half' || V === 'obtus') { m = /= (\d+)°/.exec(q.prompt); g = Number(m[1]); a = g / 2; ok(V + ' : AOB de la consigne = AOB de la figure, pair, ' + (V === 'half' ? '20..170 sauf 90' : '100..170'), g === T && (V === 'half' ? T >= 20 && T <= 170 && T !== 90 : T >= 100 && T <= 170), t + ' T=' + T); marksIs([{ kind: 'eq', arcs: [[A.id, C.id], [C.id, B.id]], n: 1 }, { kind: 'deg', a: A.id, b: B.id, deg: T }]); }
      else if (V === 'right') { g = 90; a = 45; ok('right : AOB = 90°', T === 90, t); marksIs([{ kind: 'eq', arcs: [[A.id, C.id], [C.id, B.id]], n: 1 }, { kind: 'right', a: A.id, b: B.id }]); }
      else {
        m = /L’angle (AOC|BOC) mesure (\d+)°/.exec(q.prompt); g = Number(m[2]); a = 2 * g;
        ok('recip : la mesure donnée est celle de la figure (AOC ou BOC), AOB = le double, 20..170', g === M(m[1] === 'AOC' ? A : B, C) && a === T && g >= 10 && g <= 85, t + ' g=' + g + ' T=' + T);
        marksIs([{ kind: 'eq', arcs: [[A.id, C.id], [C.id, B.id]], n: 1 }, { kind: 'deg', a: (m[1] === 'AOC' ? A : B).id, b: C.id, deg: g }]);
        acc.cnt[m[1]] = (acc.cnt[m[1]] || 0) + 1;
      }
      ok('number : réponse entière juste (recalcul indépendant)', Number.isInteger(q.answer) && q.answer === a && q.answer > 0 && q.answer < 180, t + ' answer=' + q.answer + ' attendu ' + a);
      ok('number : la mesure cherchée n’apparaît ni dans les marques, ni dans les rayons de la figure, ni dans la consigne', !mk.some(x => x.deg === a) && rays.every(r => r.deg !== a) && !numsOf(q.prompt).includes(a), t);
      ok('number : aucun nombre de la figure ne contient la réponse hors des marques de l’énoncé', !JSON.stringify(fig).replace(/"deg":\d+/g, '').includes('"answer"'), t);
      ok('number : sol = rayon C et la mesure trouvée', same(q.sol, V === 'recip' ? { rays: [C.id], marks: [{ kind: 'deg', a: A.id, b: B.id, deg: a }] } : { rays: [C.id], marks: [{ kind: 'deg', a: A.id, b: C.id, deg: a }] }), t + ' ' + V1(q.sol));
      /* alt attendu : recopie, opération inverse, complément, supplément — jamais la bonne réponse, sans doublon */
      const expAlt = new Map();
      [['num-same', g], ['num-inverse', V === 'recip' ? (g % 2 === 0 ? g / 2 : 0) : 2 * g], ['num-compl', 90 - g], ['num-suppl', 180 - g]].forEach(([c, v]) => { if (Number.isInteger(v) && v >= 1 && v <= 360 && v !== a && !expAlt.has(v)) expAlt.set(v, c); });
      const grouped = {}; expAlt.forEach((c, v) => { grouped[c] = [v]; });
      ok('number : alt = recopie / inverse / complément / supplément exacts', same(q.alt, grouped) || same(Object.fromEntries(Object.entries(q.alt).sort()), Object.fromEntries(Object.entries(grouped).sort())), t + ' obtenu ' + V1(q.alt) + ' attendu ' + V1(grouped));
      ok('number : aucune valeur de alt n’est la bonne réponse', Object.values(q.alt).every(l => Array.isArray(l) && l.every(v => v !== a && Number.isInteger(v))), t);
      for (let v = 0; v <= 360; v++) {
        const r = checkQ(q, v);
        if (v === a) { ok('number : la bonne réponse est acceptée', r.ok === true && Object.keys(r).length === 1, t); continue; }
        const e = expAlt.get(v) || 'wrong-number';
        if (!(r.ok === false && r.code === e && r.msg === GEO_MSG[e])) { ok('number : code ' + e + ' pour ' + v, false, t + ' obtenu ' + V1(r)); break; }
        codesSeen.add(e);
      }
      OUT_OF_RANGE.forEach(v => { const r = checkQ(q, v); ok('number : ' + v + ' → out-of-range, message sans chiffre', r.ok === false && r.code === 'out-of-range' && r.msg === GEO_MSG['out-of-range-deg'] && !/\d/.test(r.msg) && Object.keys(r).length === 3, t + ' ' + V1(r)); });
      codesSeen.add('out-of-range-deg');
      ok('number : « 0 » et « 360 » sont dans la plage (jamais out-of-range)', checkQ(q, 0).code !== 'out-of-range' && checkQ(q, 360).code !== 'out-of-range', t);
      ok('number : réponse non numérique → RangeError', ['12', null, undefined, {}, [], true, '', 'abc'].every(v => rangeErr(() => checkQ(q, v))), t);
      acc.cnt.T = acc.cnt.T || new Set(); acc.cnt.T.add(T);
      acc.perm = acc.perm || {}; const o = rays.map(r => r.label).join(''); acc.perm[o] = (acc.perm[o] || 0) + 1;
      pos('rankC', rays.indexOf(C));
      acc.cnt.sigma = acc.cnt.sigma || { 1: 0, '-1': 0 }; acc.cnt.sigma[B.deg > A.deg ? 1 : -1]++;
      /* explication */
      const e = q.explain, allowed = V === 'right' ? [90, 45] : V === 'recip' ? [g, a] : [g, a];
      ok('number : explication sans mot hors figure, avec la consigne et la réponse, rien d’autre', !BAN_WORDS.test(e) && numsOf(e).every(n => allowed.includes(n)) && numsOf(e).includes(a) && numsOf(e).includes(g) && /^[ABCO]*$/.test(capsOf(e)), t + ' ' + e);
      ok('number : l’explication dit la moitié (angle donné entier) ou le double (angle donné moitié)', V === 'recip' ? /double/.test(e) : /moiti/.test(e), t + ' ' + e);
    }
    return V;
  }

  const newAcc = () => ({ var: {}, pos: {}, cnt: {}, fb: 0 });
  const share = (o, k, tot) => (o && o[k] || 0) / Math.max(1, tot);
  for (let p = 1; p <= 4; p++) {
    const acc = newAcc(), r = lcg(81 + p);
    const wanted = p === 1 ? ['code'] : p === 2 ? ['meas'] : p === 3 ? ['half'] : ['recip', 'right', 'obtus'];
    const needOf = v => p === 4 ? (v === 'right' ? Math.round(N4 / 5) : Math.round(N4 / 3)) : N;
    const fbJson = JSON.stringify(geoFallback('bis', p));
    let draws = 0;
    while (draws < N * 12 && (draws < N || !wanted.every(v => (acc.var[v] || 0) >= needOf(v)))) { const q = genQ('bis', p, r); draws++; if (JSON.stringify(q) === fbJson) acc.fb++; verifyQ(q, p, 'P' + p, acc); }
    stats[p] = { draws, var: acc.var, fb: acc.fb };
    ok('P' + p + ' : au moins ' + N + ' tirages', draws >= N, String(draws));
    wanted.forEach(v => ok('P' + p + ' : au moins ' + needOf(v) + ' tirages de la variante ' + v, (acc.var[v] || 0) >= needOf(v), v + ' ' + (acc.var[v] || 0)));
    ok('P' + p + ' : repli très rare (moins de 1 % des tirages)', acc.fb <= draws * 0.01, acc.fb + '/' + draws);
    if (p <= 2) {
      ok('P' + p + ' : la bissectrice porte chaque lettre C, D, E (au moins 25 % chacune)', ['C', 'D', 'E'].every(k => share(acc.pos.label, k, draws) >= 0.25), JSON.stringify(acc.pos.label));
      ok('P' + p + ' : la bissectrice occupe chaque rang 0..4 de la liste de rayons (au moins 12 %)', [0, 1, 2, 3, 4].every(k => share(acc.pos.rank, k, draws) >= 0.12), JSON.stringify(acc.pos.rank));
      ok('P' + p + ' : des leurres en dehors de l’angle (au moins 20 % des figures) et des leurres proches du milieu (au moins 20 %)', share(acc.cnt, 'outside', draws) >= 0.2 && share(acc.cnt, 'near', draws) >= 0.2, JSON.stringify([acc.cnt.outside, acc.cnt.near, draws]));
    } else {
      ok('P' + p + ' : les 6 ordres de rayons apparaissent, chacun au moins 8 % (la liste est mélangée)', Object.keys(acc.perm || {}).length === 6 && Object.values(acc.perm).every(c => c >= 0.08 * draws), JSON.stringify(acc.perm));
      ok('P' + p + ' : la bissectrice occupe chaque rang 0..2 (au moins 20 %)', [0, 1, 2].every(k => share(acc.pos.rankC, k, draws) >= 0.2), JSON.stringify(acc.pos.rankC));
      ok('P' + p + ' : A à gauche ou à droite de B (au moins 35 % chacun)', [1, -1].every(k => (acc.cnt.sigma[k] || 0) >= 0.35 * draws), JSON.stringify(acc.cnt.sigma));
    }
    if (p === 3 && N >= 1000) ok('P3 : au moins 70 valeurs d’angle différentes sur 75, jamais 90', acc.cnt.T.size >= 70 && !acc.cnt.T.has(90), acc.cnt.T.size + '');
    if (p === 4) ok('P4 : angles de recip et d’obtus variés ; AOC et BOC demandés (au moins 30 % chacun)', (N4 < 1000 || acc.cnt.T.size >= 60) && ['AOC', 'BOC'].every(k => (acc.cnt[k] || 0) >= 0.3 * (acc.var.recip || 1)), acc.cnt.T.size + ' ' + JSON.stringify([acc.cnt.AOC, acc.cnt.BOC]));
    /* rng dégénérés : toujours valides et déterministes */
    for (const [name, rg] of Object.entries({ zero: () => 0, haut: () => 0.999999, un: () => 1, demi: () => 0.5, nan: () => NaN })) {
      let first = null;
      for (let i = 0; i < 2; i++) { const q = genQ('bis', p, rg); verifyQ(q, p, 'P' + p + ' ' + name, newAcc()); const j = JSON.stringify(q); if (first === null) first = j; else if (j !== first) { bad('rng dégénéré : tirage déterministe', name); break; } }
    }
    const A = [], B = [], r1 = lcg(399 + p), r2 = lcg(399 + p);
    for (let i = 0; i < 40; i++) { A.push(genQ('bis', p, r1)); B.push(genQ('bis', p, r2)); }
    ok('même graine → mêmes questions', same(A, B));
    ok('questions indépendantes (aucun objet partagé entre deux tirages)', A[0].fig !== A[1].fig && A[0].alt !== A[1].alt && A[0].fig.angles[0].rays !== A[1].fig.angles[0].rays);
    verifyQ(genQ('bis', p), p, 'P' + p + ' rng par défaut', newAcc());
    const f1 = geoFallback('bis', p); verifyQ(f1, p, 'P' + p + ' repli', newAcc());
    ok('repli déterministe, copie indépendante', same(f1, geoFallback('bis', p)) && f1 !== geoFallback('bis', p) && f1.fig !== geoFallback('bis', p).fig);
    ok('le repli : sa bonne réponse est acceptée par checkQ', f1.mode === 'number' ? checkQ(f1, f1.answer).ok === true : checkQ(f1, f1.answer).ok === true);
  }
  ok('chaque code d’erreur de bis a été observé', BIS_CODES.every(c => codesSeen.has(c)), BIS_CODES.filter(c => !codesSeen.has(c)).join());
  for (const c of BIS_CODES) { ok('GEO_MSG : ' + c + ' défini', typeof GEO_MSG[c] === 'string' && GEO_MSG[c].length > 0, c); msgOk(GEO_MSG[c], 'GEO_MSG ' + c); }
  ok('genQ(bis, palier invalide) → RangeError', [0, 5, -1, 1.5, NaN, '1', null, undefined].every(p => rangeErr(() => genQ('bis', p, lcg(1)))));
  ok('geoFallback(bis, palier invalide) → RangeError', [0, 5, 1.5, NaN, '1', null].every(p => rangeErr(() => geoFallback('bis', p))));

  /* ---- figCheck : contrôles des angles, sur des figures écrites à la main ---- */
  const FB = (degs, marks, sides, mut) => {
    const rays = degs.map(([l, d], i) => ({ id: 'r' + (i + 1), deg: d, label: l }));
    const f = { grid: null, view: { ...VIEW }, points: [{ id: 'O', x: 6, y: 1, label: 'O', lx: 0, ly: -1 }], objs: [], marks: [], angles: [{ o: 'O', sides: sides || ['r1', 'r2'], rays, marks: marks || [] }] };
    if (mut) mut(f);
    return f;
  };
  const probs = f => { try { return figCheck(f).problems; } catch (e) { return ['exception ' + e.message]; } };
  const has = (f, re) => probs(f).some(s => re.test(s));
  const fok = f => probs(f).length === 0;
  const base = [['A', 20], ['B', 100], ['C', 60]], EQ = { kind: 'eq', arcs: [['r1', 'r3'], ['r3', 'r2']], n: 1 };
  ok('figCheck : une figure d’angle valide (codage d’égalité, mesure, angle droit) est acceptée', fok(FB(base, [EQ, { kind: 'deg', a: 'r1', b: 'r2', deg: 80 }])) && fok(FB([['A', 20], ['B', 110], ['C', 65]], [{ kind: 'right', a: 'r1', b: 'r2' }])), JSON.stringify(probs(FB(base, [EQ]))));
  ok('figCheck : deux rayons à moins de 8° refusés (7°), à 8° acceptés', has(FB([['A', 20], ['B', 100], ['C', 27]]), /trop proches/) && fok(FB([['A', 20], ['B', 100], ['C', 28]])) && has(FB([['A', 20], ['B', 100], ['C', 20]]), /trop proches/), JSON.stringify(probs(FB([['A', 20], ['B', 100], ['C', 28]]))));
  ok('figCheck : le côté plat (180°) ou nul est refusé', has(FB([['A', 0], ['B', 180], ['C', 90]]), /entre 0 et 180/), JSON.stringify(probs(FB([['A', 0], ['B', 180], ['C', 90]]))));
  ok('figCheck : degrés non entiers, négatifs ou au-delà de 180 refusés', [20.5, -1, 181, NaN, '20'].every(d => has(FB([['A', d], ['B', 100], ['C', 60]]), /degrés entiers/)));
  ok('figCheck : mesure affichée incohérente refusée (79 pour 80), cohérente acceptée', has(FB(base, [{ kind: 'deg', a: 'r1', b: 'r2', deg: 79 }]), /mesure affichée/) && fok(FB(base, [{ kind: 'deg', a: 'r1', b: 'r3', deg: 40 }])) && has(FB(base, [{ kind: 'deg', a: 'r1', b: 'r9', deg: 40 }]), /mesure affichée/) && has(FB(base, [{ kind: 'deg', a: 'r1', b: 'r1', deg: 0 }]), /mesure affichée/));
  ok('figCheck : codage d’égalité entre deux angles inégaux refusé, deux fois le même arc refusé', has(FB(base, [{ kind: 'eq', arcs: [['r1', 'r3'], ['r3', 'r2']], n: 1 }], null, f => { f.angles[0].rays[2].deg = 70; }), /égalité/) && has(FB(base, [{ kind: 'eq', arcs: [['r1', 'r3'], ['r3', 'r1']], n: 1 }]), /égalité/) && has(FB(base, [{ kind: 'eq', arcs: [['r1', 'r3'], ['r3', 'r2']], n: 0 }]), /égalité/));
  ok('figCheck : angle droit sur un angle de 80° refusé', has(FB(base, [{ kind: 'right', a: 'r1', b: 'r2' }]), /angle droit/));
  ok('figCheck : repère inconnu refusé', has(FB(base, [{ kind: 'zigzag' }]), /inconnu/));
  ok('figCheck : identifiants ou noms de rayons en double refusés', has(FB(base, null, null, f => { f.angles[0].rays[2].id = 'r1'; }), /en double/) && has(FB(base, null, null, f => { f.angles[0].rays[2].label = 'A'; }), /en double/));
  ok('figCheck : côtés inconnus ou confondus refusés', has(FB(base, null, ['r1', 'r9']), /côtés/) && has(FB(base, null, ['r1', 'r1']), /côtés/) && has(FB(base, null, ['r1']), /mal formé/));
  ok('figCheck : sommet absent ou caché refusé', has(FB(base, null, null, f => { f.angles[0].o = 'Z'; }), /sommet/) && has(FB(base, null, null, f => { f.points[0].hidden = true; }), /sommet/));
  ok('figCheck : rayons qui sortent de la vue refusés', has(FB(base, null, null, f => { f.view.xmax = 8; }), /hors de la vue/) && has(FB(base, null, null, f => { f.view.ymax = 5; }), /hors de la vue/) && has(FB(base, null, null, f => { f.points[0].y = 0; }), /hors de la vue|étiquette/));
  ok('figCheck : un angle seulement ; moins de trois rayons refusés', has(FB(base, null, null, f => { f.angles.push(f.angles[0]); }), /exactement un angle/) && has(FB([['A', 20], ['B', 100]]), /trois rayons/));
  ok('figCheck : les figures du lot 1 (sans angles) et du lot 2 (droites) ne subissent aucun contrôle d’angles', figCheck({ grid: null, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 8 }, points: [{ id: 'A', x: 3, y: 2, label: 'A', lx: 1, ly: 1 }, { id: 'B', x: 8, y: 2, label: 'B', lx: 1, ly: 1 }], objs: [{ id: 'o1', kind: 'line', a: 'A', b: 'B', name: '' }], marks: [] }).ok === true);
  return { fails, stats };
}

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const src = fs.readFileSync(dir + 'geo.js', 'utf8');
  const code = src.split('/* ---------- État')[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('geo.js : toujours pur (ni DOM, ni db, ni stockage)', !/\b(document|window|localStorage|sessionStorage|navigator|db)\b/.test(code) && (code.match(/Math\.random/g) || []).length <= 1);
  check('le moteur bis ne décide jamais avec cos/sin/atan/sqrt (entiers seulement)', (() => { const sec = code.slice(code.indexOf('const GEO_BIS = ')).split('function geoCheckPoint')[0]; return sec.length > 2000 && !/Math\.(cos|sin|tan|atan|atan2|sqrt|hypot|PI)\b/.test(sec) && !/\d\.\d/.test(sec.replace(/^[^\n]*\n/, '')); })());
  check('GEO_LIVE : bis est jouable et affichée au hub (écran : tests/t83.js)', same(T.GEO_LIVE, ['pts', 'dds', 'par', 'bis', 'pla']) && same(T.GEO_FAMS, ['pts', 'dds', 'par', 'bis', 'pla']));
  check('GEO_BIS exposé et figé dans ses valeurs (sommet O en (6 ; 1), vue 12×6, écart 10 puis 8)', same(T.GEO_BIS && { o: T.GEO_BIS.o, view: T.GEO_BIS.view, gap: T.GEO_BIS.gap, min: T.GEO_BIS.min }, { o: { x: 6, y: 1 }, view: VIEW, gap: 10, min: 8 }), JSON.stringify(T.GEO_BIS));
  check('genQ(bis, 1..4) joue sans GEO_LIVE ; palier 5 → RangeError', [1, 2, 3, 4].every(p => T.genQ('bis', p, lcg(p)).family === 'bis') && rangeErr(() => T.genQ('bis', 5, lcg(1))) && rangeErr(() => T.genQ('bis', 0, lcg(1))));

  const t0 = Date.now(); let real;
  try { real = suite(T, 1000, 1000); } catch (e) { check('batterie sur le vrai moteur : pas d’exception', false, e.stack); }
  if (real) {
    check('batterie sur le vrai moteur : aucune propriété violée', real.fails.size === 0, [...real.fails].map(([k, v]) => k + ' [' + v + ']').slice(0, 4).join(' | '));
    for (const [n, v] of real.fails) check('propriété : ' + n, false, v);
    console.log('  tirages :', JSON.stringify(real.stats));
    console.log('  batterie réelle : ' + (Date.now() - t0) + ' ms');
  }

  /* ---- mutations : chaque copie mutée doit faire échouer la batterie ---- */
  const NM = 150; // tirages par palier des batteries mutées : la batterie réelle, à ce même effectif, doit passer (sinon une mutation serait « détectée » par le seul hasard)
  { const r = suite(T, NM, NM); check('batterie sur le vrai moteur à ' + NM + ' tirages : aucune propriété violée (référence des mutations)', r.fails.size === 0, [...r.fails].map(([k, v]) => k + ' [' + v + ']').slice(0, 3).join(' | ')); }
  const load = text => vm.runInNewContext(text + '\n;({genQ,checkQ,figCheck,GEO_MSG,geoFallback,GEO_BIS})', {});
  const NOFILET = ['function geoOkBis(q) {', 'function geoOkBis(q) {\n  if (q) return true;']; // désactive le filet : seule la batterie doit voir la mutation
  const mutants = [
    ['bissectrice calculée à 2·r = T + 2 (réponse fausse), filet désactivé', ['x.r > 0 && x.r < T && 2 * x.r === T)', 'x.r > 0 && x.r < T && 2 * x.r === T + 2)'], NOFILET],
    ['un leurre peut être à moins de 10° de la bissectrice, filet désactivé', ['filter(r => Math.abs(r - T) >= gap && Math.abs(r - h) >= gap)', 'filter(r => Math.abs(r - T) >= gap)'], NOFILET],
    ['un leurre peut être à moins de 10° d’un côté, filet désactivé', ['filter(r => Math.abs(r - T) >= gap && Math.abs(r - h) >= gap)', 'filter(r => Math.abs(r - h) >= gap)'], NOFILET],
    ['hors plage : 361 accepté', ['resp > 360)', 'resp > 361)']],
    ['hors plage : négatif accepté', ['resp < 0 ||', 'resp < -5 ||']],
    ['hors plage : non entier accepté', ['if (!Number.isInteger(resp) || resp < 0', 'if (resp < 0']],
    ['hors plage : message du repère numéroté', ["return { ok: false, code: 'out-of-range', msg: GEO_MSG['out-of-range-deg'] };", "return { ok: false, code: 'out-of-range', msg: GEO_MSG['out-of-range'] };"]],
    ['saisie non numérique tolérée (pas de RangeError)', ["if (typeof resp !== 'number') throw new RangeError('Réponse mal formée');\n  if (!Number.isInteger(resp) || resp < 0", "resp = Number(resp);\n  if (!Number.isInteger(resp) || resp < 0"]],
    ['complément calculé sur la réponse au lieu du nombre de l’énoncé', ["['num-compl', 90 - x]", "['num-compl', 90 - a]"]],
    ['la bonne réponse peut figurer dans alt', ['const alt = {}, seen = new Set([a]);', 'const alt = {}, seen = new Set();']],
    ['opération inverse d’un angle donné moitié : × 2 au lieu de ÷ 2', ['(x % 2 === 0 ? x / 2 : 0)', '(x % 2 === 0 ? x * 2 : 0)']],
    ['message qui nomme l’opération', ["'wrong-number': 'Ce n’est pas la bonne mesure : relis l’énoncé et rappelle-toi que la bissectrice partage l’angle en deux angles égaux.'", "'wrong-number': 'Ce n’est pas la bonne mesure : prends la moitié de l’angle entier, soit 40 degrés.'"]],
    ['repli bis d’une demi-droite touchée : message d’origine', ["q.family === 'bis' ? 'wrong-ray' : 'wrong-object'", "'wrong-object'"]],
    ['codage d’égalité sur le mauvais rayon (P1)', ['if (ans) an.marks.push(eq(ans));', "if (ans) an.marks.push(eq(idOf('C')));"], NOFILET],
    ['mesure affichée fausse (P2) : AOB sans la moitié', ["an.marks.push(deg(A, idOf(x.l), x.r))", "an.marks.push(deg(A, idOf(x.l), x.r + 1))"], NOFILET],
    ['liste de rayons non mélangée (P1, P2)', ["rays = geoShuffle(rng, [{ l: 'A', r: 0 }, { l: 'B', r: T }, { l: L[0], r: h }", "rays = ([{ l: 'A', r: 0 }, { l: 'B', r: T }, { l: L[0], r: h }"]],
    ['liste de rayons non mélangée (P3, P4)', ["rays = geoShuffle(rng, [{ l: 'A', r: 0 }, { l: 'B', r: T }, { l: 'C', r: h }])", "rays = ([{ l: 'A', r: 0 }, { l: 'B', r: T }, { l: 'C', r: h }])"]],
    ['lettres C, D, E non mélangées (la bissectrice est toujours C)', ['const L = geoShuffle(rng, GEO_BIS_LETTERS)', 'const L = GEO_BIS_LETTERS']],
    ['la mesure cherchée peut être la direction d’un rayon', ["geoBisOrient(rng, rays.map(x => x.r), [sub === 'recip' ? T : h])", 'geoBisOrient(rng, rays.map(x => x.r), [])'], NOFILET],
    ['orientation toujours dans le même sens', ['const sigma = geoCoin(rng) ? 1 : -1,', 'const sigma = 1,']],
    ['explication fausse (moitié devient double)', ["L’angle AOC est donc la moitié de ' + T + '°", "L’angle AOC est donc le double de ' + T + '°"]],
    ['explication de P2 : mauvaise mesure', ["car l’angle AO' + lab + ' mesure ' + h + '°.'", "car l’angle AO' + lab + ' mesure ' + T + '°.'"]],
    ['un côté de l’angle classé « en dehors »', ["x.l === 'A' || x.l === 'B' ? 'ray-side'", "x.l === 'A' || x.l === 'B' ? 'ray-outside'"]],
    ['seuil « presque » à 80 au lieu de 40', ["Math.abs(2 * x.r - T) <= 40 ? 'ray-near'", "Math.abs(2 * x.r - T) <= 80 ? 'ray-near'"]],
    ['le marquage de la figure de P4 omet la mesure donnée de BOC (toujours AOC)', ['an.marks.push(spec.ask === \'A\' ? deg(A, C, h) : deg(B, C, h))', 'an.marks.push(deg(A, C, h))'], NOFILET],
    ['P3 peut tomber sur l’angle droit', ['geoRange(10, 85).filter(h => h !== 45)', 'geoRange(10, 85)'], NOFILET],
    ['P4 réciproque jusqu’à 190° (angle plat dépassé), filet désactivé', ['T = 2 * geoInt(rng, 10, 85); ask', 'T = 2 * geoInt(rng, 10, 95); ask'], NOFILET],
    ['figCheck : rayons à moins de 8° acceptés', ['Math.abs(r.deg - s.deg) < GEO_BIS.min', 'Math.abs(r.deg - s.deg) < 0']],
    ['figCheck : mesure affichée non recalculée', ['m.deg !== M(m.a, m.b)', 'false']],
    ['figCheck : arcs codés égaux non comparés', ['M(ar[0][0], ar[0][1]) !== M(ar[1][0], ar[1][1]) ||', '']],
    ['figCheck : angle plat accepté', ['M(an.sides[0], an.sides[1]) >= 180', 'M(an.sides[0], an.sides[1]) > 180']],
    ['figCheck : angle droit non vérifié', ['M(m.a, m.b) !== 90)', 'false)']],
    ['figCheck : degrés non entiers acceptés', ['!Number.isInteger(r.deg) || r.deg < 0 || r.deg > 180', 'r.deg < 0 || r.deg > 180']],
    ['figCheck : rayons hors de la vue acceptés', ['O.x - 5 < v.xmin || O.x + 5 > v.xmax || O.y < v.ymin || O.y + 5 > v.ymax', 'false']]
  ];
  for (const [name, ...pairs] of mutants) {
    let text = src, okAnchor = true;
    for (const [from, to] of pairs) { const n = text.split(from).length - 1; if (n !== 1) { okAnchor = false; check('mutation « ' + name + ' » : ancre trouvée une fois', false, n + ' occurrence(s) : ' + from.slice(0, 60)); break; } text = text.replace(from, () => to); }
    if (!okAnchor) continue;
    let detected = false, why = '';
    try { const r = suite(load(text), NM, NM); detected = r.fails.size > 0; why = [...r.fails.keys()].slice(0, 2).join(' / '); }
    catch (e) { detected = true; why = 'exception ' + e.message; }
    check('mutation détectée : ' + name, detected, 'la batterie passe malgré la mutation');
    if (detected) console.log('    ->', why);
  }

  /* ---- chemin d'échec : tout rejeté → repli du bon palier (famille bis) ---- */
  const hook = 'if (ck.ok && geoOkBis(q)) return q;';
  check('ancre du test d’échec forcé trouvée une fois', src.split(hook).length === 2);
  for (let p = 1; p <= 4; p++) {
    const ctx = {}; vm.createContext(ctx);
    vm.runInContext(src.replace(hook, 'if (false) return q;'), ctx);
    const gq = vm.runInContext('genQ', ctx), q = gq('bis', p, lcg(5 + p));
    check('bis P' + p + ' : générateur toujours rejeté → genQ renvoie le repli du palier', same(q, T.geoFallback('bis', p)) && q.p === p && q.family === 'bis', JSON.stringify(q).slice(0, 120));
    check('bis P' + p + ' : le repli passe figCheck et checkQ(answer)', T.figCheck(q.fig).ok && T.checkQ(q, q.answer).ok === true);
  }
  done();
})();
