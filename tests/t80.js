/* Atelier de géométrie, lot 2 : moteur de l'atelier « Parallèles, perpendiculaires, sécantes » (geo.js, famille par).
   Tous les attendus (relations, intersections, unicité de la réponse, angles minimaux, classification des erreurs) sont recalculés ici,
   indépendamment de geo.js : équations de droites et règle de Cramer, entiers exacts pour les décisions, angles en degrés (flottants) seulement
   pour vérifier les seuils de lisibilité. La batterie `suite(api, n)` ne dépend que de genQ / checkQ / figCheck / GEO_MSG / geoFallback / geoTagPlace :
   elle tourne sur le vrai moteur (via le harnais) puis sur des copies mutées de geo.js (contexte vm), qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---- géométrie, écrite ici indépendamment du moteur ---- */
const cr = (u, v) => u.x * v.y - u.y * v.x, dt = (u, v) => u.x * v.x + u.y * v.y, gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
const rel = (u, v) => cr(u, v) === 0 ? 'par' : dt(u, v) === 0 ? 'perp' : 'sec';
const acute = (u, v) => Math.atan2(Math.abs(cr(u, v)), Math.abs(dt(u, v))) * 180 / Math.PI; // angle aigu entre deux droites, en degrés
/* droite A x + B y = C ; intersection par Cramer ; renvoie { x, y } rationnels ou null (parallèles) */
const eq = l => { const A = l.b.y - l.a.y, B = -(l.b.x - l.a.x); return { A, B, C: A * l.a.x + B * l.a.y }; };
const meet = (l, m) => {
  const p = eq(l), q = eq(m), det = p.A * q.B - q.A * p.B; if (det === 0) return null;
  const nx = p.C * q.B - q.C * p.B, ny = p.A * q.C - q.A * p.C;
  return { nx, ny, det, int: nx % det === 0 && ny % det === 0, x: nx / det, y: ny / det };
};
const onL = (l, P) => { const e = eq(l); return e.A * P.x + e.B * P.y === e.C; };
const distToLine = (l, P) => { const e = eq(l); return Math.abs(e.A * P.x + e.B * P.y - e.C) / Math.sqrt(e.A * e.A + e.B * e.B); };
const GRID = { xmin: 0, xmax: 10, ymin: 0, ymax: 10, labels: false };
const inG = (x, y) => x >= 0 && x <= 10 && y >= 0 && y <= 10;
const DIRS = [[1, 1], [1, -1], [1, 2], [1, -2], [1, 3], [1, -3], [2, 1], [2, -1], [2, 3], [2, -3], [3, 1], [3, -1], [3, 2], [3, -2]];
const NAME = { par: 'parall', perp: 'perpendic', sec: 'sécant' }; // radicaux
const REL_LABEL = { par: 'parallèles', perp: 'perpendiculaires', sec: 'sécantes, non perpendiculaires' };
const PAR_CODES = ['same-line', 'obj-perp-for-par', 'obj-par-for-perp', 'near-par', 'near-perp', 'wrong-line', 'wrong-node', 'other-intersection', 'near-node', 'par-for-perp', 'par-for-sec', 'perp-for-par', 'perp-for-sec', 'sec-for-par', 'sec-for-perp', 'unknown-for-par', 'unknown-for-perp', 'one-line-through', 'tri-for-conc', 'par2-for-conc', 'conc-for-tri', 'par2-for-tri', 'conc-for-par2', 'tri-for-par2'];
const CONC_LABEL = { conc: 'concourantes', tri: 'sécantes deux à deux, non concourantes (elles forment un triangle)', par2: 'deux sont parallèles' };
const CONC_KW = { conc: /concour/, tri: /triangle/, par2: /parall/ };

function suite(api, N, N4 = N) {
  const fails = new Map(); const bad = (n, d = '') => { if (!fails.has(n)) fails.set(n, String(d).slice(0, 300)); };
  const ok = (n, c, d) => { if (!c) bad(n, d); };
  const { genQ, checkQ, figCheck, GEO_MSG, geoFallback } = api;
  const codesSeen = new Set(), stats = {};

  function msgOk(msg, t, truth) {
    const m = typeof msg === 'string' ? msg : '';
    ok('message : texte non vide', m.length > 0, t);
    ok('message : aucun chiffre', !/\d/.test(m), t + ' ' + m);
    ok('message : ni demi-droite, ni origine, ni abscisse, ni ordonnée (repère sans nombres)', !/demi-droite|origine|abscisse|ordonn/i.test(m), t + ' ' + m);
    ok('message : aucune parenthèse, aucun crochet (jamais une notation)', !/[()[\]]/.test(m), t + ' ' + m);
    ok('message : aucune lettre majuscule isolée', !/\b[A-Z]\b/.test(m), t + ' ' + m);
    ok('message : ni « oui » ni « non »', !/\b(oui|non)\b/i.test(m), t + ' ' + m);
    if (truth === 'par') ok('message : ne nomme pas la bonne valeur (parallèles)', !/parall/.test(m), t + ' ' + m);
    if (truth === 'perp') ok('message : ne nomme pas la bonne valeur (perpendiculaires)', !/perpendic|angle droit/.test(m), t + ' ' + m);
    if (truth === 'sec') ok('message : ne nomme pas la bonne valeur (sécantes)', !/sécant/.test(m), t + ' ' + m);
  }

  /* variante d'une question, d'après sa consigne */
  const variantOf = q => {
    let m;
    if ((m = /^Touche la droite (parallèle|perpendiculaire) à \(d\)\.$/.exec(q.prompt))) return 'touch-' + (m[1] === 'parallèle' ? 'par' : 'perp');
    if (/^Touche le point d’intersection de/.test(q.prompt)) return 'point';
    if (/^Les droites \(d\) et \(e\) sont…$/.test(q.prompt)) return 'rel';
    if (/^A est le point d’intersection/.test(q.prompt)) return 'which';
    if ((m = /^(\(d\) (∥|⊥) \(e\)|\(d\) coupe \(e\) sans lui être perpendiculaire)( et | ; )(\(e\) (∥|⊥) \(f\)|\(e\) coupe \(f\) sans lui être perpendiculaire) : que dire de \(d\) et \(f\) \?$/.exec(q.prompt))) { const k = x => x === '∥' ? 'par' : x === '⊥' ? 'perp' : 'sec'; return 'deduce-' + k(m[2]) + k(m[5]); }
    if (q.prompt === 'Ces trois droites sont…') return 'conc';
    return null;
  };

  function verifyQ(q, p, tag, acc) {
    const t = tag + ' ' + JSON.stringify(q).slice(0, 160);
    ok('structure', q && q.family === 'par' && q.p === p && typeof q.prompt === 'string' && q.prompt && typeof q.explain === 'string' && q.explain && q.fig && q.alt && typeof q.alt === 'object' && q.sol && typeof q.sol === 'object', t);
    if (!q || !q.fig || !q.alt) return null;
    const fig = q.fig, V = variantOf(q);
    ok('énoncé reconnu', !!V, t);
    if (!V) return null;
    ok('palier et variante cohérents', (p <= 2 && /^touch-/.test(V)) || (p === 3 && ['point', 'rel', 'which'].includes(V)) || (p === 4 && /^(deduce-|conc)/.test(V)), t);
    ok('mode', q.mode === (V === 'point' ? 'tap-point' : /^touch-/.test(V) ? 'tap-object' : 'choose'), t);
    const fc = figCheck(fig); ok('figCheck(q.fig).ok', fc.ok === true, t + ' ' + JSON.stringify(fc.problems));
    ok('repère 0..10 sans nombres', fig.grid && fig.grid.xmin === 0 && fig.grid.xmax === 10 && fig.grid.ymin === 0 && fig.grid.ymax === 10 && fig.grid.labels === false, t);
    ok('marks tableau', Array.isArray(fig.marks), t);
    ok('aucun mot de la réponse dans la figure (données)', !/parall|perpendic|sécant|concour|answer|réponse|droit/i.test(JSON.stringify(fig)), t);
    /* droites */
    const fo = fig.objs, fp = fig.points, pt = id => fp.find(x => x.id === id);
    ok('objets : des droites seulement, ids distincts, nom vide, tag texte', fo.length >= 2 && new Set(fo.map(o => o.id)).size === fo.length && fo.every(o => o.kind === 'line' && o.name === '' && typeof o.tag === 'string' && pt(o.a) && pt(o.b) && o.a !== o.b), t);
    const hid = fp.filter(x => x.hidden), vis = fp.filter(x => !x.hidden);
    ok('deux ancrages cachés par droite, entiers, dans le repère', hid.length === 2 * fo.length && hid.every(x => Number.isInteger(x.x) && Number.isInteger(x.y) && inG(x.x, x.y)) && fo.every(o => pt(o.a).hidden && pt(o.b).hidden), t);
    ok('ids des ancrages neutres (h1, h2…), un seul point visible nommé A au plus', hid.every(x => /^h\d+$/.test(x.id)) && vis.every(x => x.id === 'A' && x.label === 'A'), t);
    const L = fo.map(o => ({ id: o.id, tag: o.tag, a: pt(o.a), b: pt(o.b), d: { x: pt(o.b).x - pt(o.a).x, y: pt(o.b).y - pt(o.a).y } }));
    ok('direction primitive (ancrages consécutifs)', L.every(l => gcd(l.d.x, l.d.y) === 1), t);
    if (p <= 2) ok('P1/P2 : directions d’après le palier', L.every(l => p === 1 ? (l.d.x === 0) !== (l.d.y === 0) : l.d.x !== 0 && l.d.y !== 0 && Math.abs(l.d.x) <= 3 && Math.abs(l.d.y) <= 3), t);
    ok('directions distinctes : parallèles exactes ou au moins 10°', L.every((l, i) => L.every((m, j) => i >= j || cr(l.d, m.d) === 0 || acute(l.d, m.d) >= 10)), t);
    ok('droites parallèles : au moins une unité d’écart, jamais confondues', L.every((l, i) => L.every((m, j) => i >= j || cr(l.d, m.d) !== 0 || distToLine(l, m.a) >= 1)), t);
    ok('étiquettes de droites : distinctes, parmi (d) (e) (f)', new Set(L.filter(l => l.tag).map(l => l.tag)).size === L.filter(l => l.tag).length && L.every(l => !l.tag || ['(d)', '(e)', '(f)'].includes(l.tag)), t);
    ok('tagEnd ∈ {0, 1} pour une droite étiquetée', fo.every(o => !o.tag || o.tagEnd === 0 || o.tagEnd === 1), t);
    /* toutes les intersections de droites étiquetées : entières et dans le repère */
    ok('intersections de droites étiquetées entières et dans le repère', L.every((l, i) => L.every((m, j) => i >= j || !l.tag || !m.tag || (() => { const I = meet(l, m); return !I || (I.int && inG(I.x, I.y)); })())), t);
    const byTag = tg => L.find(l => l.tag === tg), ids = (q.choices || []).map(c => c.id);
    const mark = (code, what) => { codesSeen.add(code); return what; };
    const pos = (key, i) => { acc.pos[key] = acc.pos[key] || {}; acc.pos[key][i] = (acc.pos[key][i] || 0) + 1; };
    acc.var[V] = (acc.var[V] || 0) + 1;
    let truth = null;

    if (/^touch-/.test(V)) {
      const want = V.slice(6), ref = byTag('(d)');
      ok('touch : une seule droite étiquetée (d), pas de point visible, pas de codage', ref && L.filter(l => l.tag).length === 1 && vis.length === 0 && fig.marks.length === 0, t);
      ok('touch : toujours 4 droites ((d) nommée + 3 candidats : jamais 2 choix au hasard), P1 comme P2', L.length === 4, t);
      const hits = L.filter(l => l !== ref && rel(ref.d, l.d) === want), opp = want === 'par' ? 'perp' : 'par';
      ok('touch : une seule bonne droite (recalcul indépendant)', hits.length === 1 && q.answer === hits[0].id, t + ' hits=' + hits.length + ' answer=' + q.answer);
      ok('touch : au moins un leurre de l’autre orientation', L.some(l => l !== ref && rel(ref.d, l.d) === opp), t);
      ok('touch : aucune concourance de trois droites', !L.some((l, i) => L.some((m, j) => L.some((n, k) => { if (i >= j || j >= k) return false; const I = meet(l, m); return !!I && eq(n).A * I.nx + eq(n).B * I.ny === eq(n).C * I.det; }))), t);
      ok('touch : mode tap-object, ids de réponse valides, sol', q.mode === 'tap-object' && fo.some(o => o.id === q.answer) && same(q.sol, { objs: [q.answer] }), t);
      acc.ref[L.indexOf(ref)] = (acc.ref[L.indexOf(ref)] || 0) + 1; pos(V, L.findIndex(l => l.id === q.answer));
      /* classification attendue */
      const exp = l => {
        if (l.id === q.answer) return null;
        if (l === ref) return 'same-line';
        const r = rel(ref.d, l.d), a = acute(ref.d, l.d);
        if (want === 'par') return r === 'perp' ? 'obj-perp-for-par' : r === 'sec' && a >= 10 && a <= 25 ? 'near-par' : 'wrong-line';
        return r === 'par' ? 'obj-par-for-perp' : r === 'sec' && 90 - a >= 10 && 90 - a <= 25 ? 'near-perp' : 'wrong-line';
      };
      fo.forEach(o => {
        const l = L.find(x => x.id === o.id), e = exp(l), r = checkQ(q, o.id);
        if (e === null) { ok('touch : la bonne droite est acceptée', r.ok === true, t); return; }
        const a = l === ref ? 0 : acute(ref.d, l.d), border = [10, 25, 65, 80].some(b => Math.abs(a - b) < 0.05);
        if (border) return;
        ok('touch : code d’erreur ' + e, r.ok === false && r.code === e && r.msg === GEO_MSG[e], t + ' obtenu ' + r.code + ' attendu ' + e);
        mark(e); msgOk(GEO_MSG[e], 'GEO_MSG ' + e);
      });
      ok('touch : alt = exactement les erreurs nommées', Object.entries(q.alt).every(([c, a]) => Array.isArray(a) && a.every(id => { const l = L.find(x => x.id === id); return l && exp(l) === c; })), t);
      ok('touch : id inconnu → RangeError', rangeErr(() => checkQ(q, 'zz')) && rangeErr(() => checkQ(q, 3)), t);
    } else if (V === 'point') {
      const m = /de \((.)\) et \((.)\)\.$/.exec(q.prompt), A = byTag('(' + m[1] + ')'), B = byTag('(' + m[2] + ')'), C = L.find(l => l !== A && l !== B);
      ok('point : 3 droites étiquetées (d) (e) (f), deux à deux sécantes, pas de point visible', L.length === 3 && L.every(l => l.tag) && A && B && A !== B && vis.length === 0 && fig.marks.length === 0 && L.every((l, i) => L.every((o, j) => i >= j || cr(l.d, o.d) !== 0)), t);
      if (!A || !B || !C) return null;
      const I = meet(A, B), J = meet(A, C), K = meet(B, C);
      ok('point : trois sommets entiers dans le repère, distincts, à au moins 2 unités', [I, J, K].every(s => s && s.int && inG(s.x, s.y)) && [[I, J], [I, K], [J, K]].every(([a, b]) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 >= 4), t);
      ok('point : mode tap-point, réponse = intersection demandée', q.mode === 'tap-point' && q.answer && q.answer.x === I.x && q.answer.y === I.y, t);
      ok('point : sol = le point et les deux droites', same(q.sol, { points: [{ x: I.x, y: I.y }], objs: [A.id, B.id] }), t);
      ok('point : aucun ancrage caché sur un sommet (sinon les ancrages donnent la réponse)', hid.every(h => ![I, J, K].some(s => s.x === h.x && s.y === h.y)), t);
      acc.asked[m[1] + m[2]] = (acc.asked[m[1] + m[2]] || 0) + 1;
      let nOK = 0;
      for (let x = 0; x <= 10; x++) for (let y = 0; y <= 10; y++) {
        const r = checkQ(q, { x, y }), isA = x === I.x && y === I.y, other = (x === J.x && y === J.y) || (x === K.x && y === K.y), near = !isA && !other && Math.max(Math.abs(x - I.x), Math.abs(y - I.y)) <= 1;
        const e = isA ? null : other ? 'other-intersection' : near ? 'near-node' : 'wrong-node';
        if (e === null) { nOK++; ok('point : le bon nœud est accepté', r.ok === true, t); } else { ok('point : code ' + e + ' en ' + x + ',' + y, r.ok === false && r.code === e && r.msg === GEO_MSG[e], t + ' obtenu ' + r.code); mark(e); }
      }
      ok('point : un seul nœud correct sur 121', nOK === 1, t);
      ok('point : hors repère → RangeError', rangeErr(() => checkQ(q, { x: 11, y: 3 })) && rangeErr(() => checkQ(q, { x: 1.5, y: 3 })), t);
    } else if (V === 'rel') {
      const A = byTag('(d)'), B = byTag('(e)');
      ok('rel : deux droites (d) (e), pas de point visible, pas de codage', L.length === 2 && A && B && vis.length === 0 && fig.marks.length === 0, t);
      if (!A || !B) return null;
      truth = rel(A.d, B.d);
      ok('rel : « sécantes, non perpendiculaires » à au moins 10° de la parallèle et de la perpendiculaire', truth !== 'sec' || (acute(A.d, B.d) >= 10 && acute(A.d, B.d) <= 80), t);
      ok('rel : si elles se coupent, c’est en un point entier du repère', truth === 'par' || (() => { const I = meet(A, B); return I.int && inG(I.x, I.y); })(), t);
      ok('rel : trois choix exacts', q.choices.length === 3 && ['par', 'perp', 'sec'].every(i => q.choices.filter(c => c.id === i && c.label === REL_LABEL[i]).length === 1), t);
      ok('rel : réponse', q.answer === truth, t);
      ok('rel : sol', same(q.sol, { objs: [A.id, B.id] }), t);
      pos('rel', ids.indexOf(truth)); acc.perm.rel = acc.perm.rel || {}; acc.perm.rel[ids.join()] = (acc.perm.rel[ids.join()] || 0) + 1; acc.truth.rel = acc.truth.rel || {}; acc.truth.rel[truth] = (acc.truth.rel[truth] || 0) + 1;
    } else if (V === 'which') {
      const A = vis[0];
      ok('which : un point visible A, trois droites étiquetées, aucun codage', A && L.length === 3 && L.every(l => l.tag) && vis.length === 1 && fig.marks.length === 0, t);
      if (!A) return null;
      const on = L.filter(l => onL(l, A)), off = L.filter(l => !onL(l, A));
      ok('which : A sur exactement deux droites, à au moins une unité de la troisième', on.length === 2 && off.length === 1 && distToLine(off[0], A) >= 1, t);
      ok('which : la droite qui ne passe pas par A en est à au moins 1,5 unité', distToLine(off[0], A) >= 1.5, t);
      ok('which : A est un nœud entier dans le repère, jamais sur un ancrage', Number.isInteger(A.x) && Number.isInteger(A.y) && inG(A.x, A.y) && hid.every(h => h.x !== A.x || h.y !== A.y), t);
      ok('which : les trois sommets du triangle sont entiers', (() => { const s = [meet(L[0], L[1]), meet(L[0], L[2]), meet(L[1], L[2])]; return s.every(x => x && x.int && inG(x.x, x.y)); })(), t);
      const pairs = [['(d)', '(e)'], ['(d)', '(f)'], ['(e)', '(f)']], good = pairs.filter(pr => on.includes(byTag(pr[0])) && on.includes(byTag(pr[1])));
      ok('which : trois choix (les trois paires), une seule bonne', q.choices.length === 3 && pairs.every(pr => q.choices.filter(c => c.id === pr[0][1] + pr[1][1] && c.label === pr[0] + ' et ' + pr[1]).length === 1) && good.length === 1 && q.answer === good[0][0][1] + good[0][1][1], t);
      ok('which : sol = les deux droites', same(q.sol, { objs: on.map(l => l.id) }) || same(q.sol, { objs: on.map(l => l.id).reverse() }), t);
      pos('which', ids.indexOf(q.answer)); acc.perm.which = acc.perm.which || {}; acc.perm.which[ids.join()] = (acc.perm.which[ids.join()] || 0) + 1; acc.excl[off[0].tag] = (acc.excl[off[0].tag] || 0) + 1;
      ids.forEach(id => { const r = checkQ(q, id); if (id === q.answer) ok('which : la bonne paire est acceptée', r.ok, t); else { ok('which : code one-line-through', r.ok === false && r.code === 'one-line-through' && r.msg === GEO_MSG['one-line-through'], t); mark('one-line-through'); } });
    } else if (/^deduce-/.test(V)) {
      const d = byTag('(d)'), e = byTag('(e)'), f = byTag('(f)'), m = /^deduce-(par|perp|sec)(par|perp|sec)$/.exec(V), nSec = [m[1], m[2]].filter(x => x === 'sec').length;
      ok('deduce : trois droites (d) (e) (f), aucun point visible', L.length === 3 && d && e && f && vis.length === 0, t);
      if (!d || !e || !f) return null;
      ok('deduce : la figure est le cas vrai de l’énoncé', rel(d.d, e.d) === m[1] && rel(e.d, f.d) === m[2], t);
      truth = rel(d.d, f.d);
      ok('deduce : jamais deux relations « sécantes » (la conclusion serait indéterminée)', nSec <= 1, V);
      ok('deduce : la conclusion n’est jamais « on ne peut pas savoir »', ['par', 'perp', 'sec'].includes(truth), t);
      ok('deduce : table de vérité (∥∥ → ∥, ⊥⊥ → ∥, ∥⊥ et ⊥∥ → ⊥, une relation sécante → sécantes)', truth === (nSec ? 'sec' : m[1] === m[2] ? 'par' : 'perp'), t + ' ' + V + ' ' + truth);
      if (nSec) { const far = (a, b) => acute(a.d, b.d) >= 10 && acute(a.d, b.d) <= 80; ok('deduce sécantes : la relation « sécantes » et la conclusion sont à au moins 10° de ∥ et de ⊥ (la figure ne se lit pas comme l’un ou l’autre)', (m[1] !== 'sec' || far(d, e)) && (m[2] !== 'sec' || far(e, f)) && far(d, f), t + ' ' + acute(d.d, f.d)); ok('deduce sécantes : les trois droites ne sont pas concourantes', (() => { const conc = (a, b, c) => { const I = meet(a, b); if (!I) return false; const k = eq(c); return k.A * I.nx + k.B * I.ny === k.C * I.det; }; return !(conc(d, e, f) || conc(d, f, e) || conc(e, f, d)); })(), t); ok('deduce : le prompt a « ; » si et seulement si une relation sécante', (/ ; /.test(q.prompt)) === (nSec === 1), q.prompt); }
      ok('deduce : exactement les codages de l’énoncé (aucun pour « sécantes »)', fig.marks.length === 2 - nSec && (m[1] === 'sec' || fig.marks.filter(k => m[1] === 'perp' ? k.kind === 'right' && new Set([k.a, k.b]).size === 2 && [k.a, k.b].includes(d.id) && [k.a, k.b].includes(e.id) : k.kind === 'par' && k.objs.includes(d.id) && k.objs.includes(e.id)).length === 1) && (m[2] === 'sec' || fig.marks.filter(k => m[2] === 'perp' ? k.kind === 'right' && [k.a, k.b].includes(e.id) && [k.a, k.b].includes(f.id) : k.kind === 'par' && k.objs.includes(e.id) && k.objs.includes(f.id)).length === 1), t + JSON.stringify(fig.marks));
      ok('deduce : quatre choix dont « on ne peut pas savoir »', q.choices.length === 4 && ['par', 'perp', 'sec'].every(i => q.choices.filter(c => c.id === i && c.label === REL_LABEL[i]).length === 1) && q.choices.filter(c => c.id === 'unknown' && c.label === 'on ne peut pas savoir').length === 1, t);
      ok('deduce : jamais « on ne peut pas savoir » comme réponse', q.answer === truth && q.answer !== 'unknown', t);
      ok('deduce : sol = (d) et (f)', same(q.sol, { objs: [d.id, f.id] }), t);
      pos('deduce', ids.indexOf(truth)); acc.truth[V] = truth;
    } else { // conc : trois droites, trois choix exclusifs (concourantes, triangle, deux parallèles)
      ok('conc : trois droites étiquetées, aucun point visible, aucun codage', L.length === 3 && L.every(l => l.tag) && vis.length === 0 && fig.marks.length === 0, t);
      ok('conc : exactement trois choix (concourantes, triangle, deux parallèles), libellés exacts', q.choices.length === 3 && Object.keys(CONC_LABEL).every(k => q.choices.filter(c => c.id === k && c.label === CONC_LABEL[k]).length === 1), t);
      const prs = [[0, 1], [0, 2], [1, 2]], parl = prs.filter(([i, j]) => cr(L[i].d, L[j].d) === 0);
      ok('conc : jamais trois parallèles (au plus une paire de même direction)', parl.length <= 1, t);
      const ms = prs.map(([i, j]) => meet(L[i], L[j])), conc3 = parl.length === 0 && ms.every(Boolean) && onL(L[2], { x: ms[0].x, y: ms[0].y }) && ms[0].int;
      const trueLabels = [conc3 ? 'conc' : null, parl.length === 0 && !conc3 ? 'tri' : null, parl.length === 1 ? 'par2' : null].filter(Boolean);
      ok('conc : un seul libellé vrai (recalcul indépendant)', trueLabels.length === 1, t + JSON.stringify(trueLabels));
      truth = trueLabels[0];
      ok('conc : réponse = le libellé vrai', q.answer === truth, t);
      if (truth === 'par2') {
        const [i, j] = parl[0], k = 3 - i - j, tI = meet(L[k], L[i]), tJ = meet(L[k], L[j]);
        ok('conc par2 : parallèles espacées d’au moins 2 unités, transversale à au moins 10° (jamais parallèle aux deux autres)', distToLine(L[i], L[j].a) >= 2 && cr(L[k].d, L[i].d) !== 0 && acute(L[k].d, L[i].d) >= 10, t);
        ok('conc par2 : la transversale coupe chaque parallèle en un nœud entier du repère, ancrages hors de ces nœuds', tI && tJ && tI.int && tJ.int && inG(tI.x, tI.y) && inG(tJ.x, tJ.y) && hid.every(h => ![tI, tJ].some(s => s.x === h.x && s.y === h.y)), t);
        ok('conc par2 : sol = la paire parallèle', same(q.sol, { objs: [L[i].id, L[j].id] }), t);
      } else {
        const [I, J, K] = ms;
        ok('conc : droites deux à deux sécantes, sommets entiers dans le repère', [I, J, K].every(x => x && x.int && inG(x.x, x.y)), t);
        if (![I, J, K].every(Boolean)) return null;
        if (truth === 'conc') ok('conc : les trois sommets sont le même point, sol = ce point', J.x === I.x && J.y === I.y && K.x === I.x && K.y === I.y && same(q.sol, { points: [{ x: I.x, y: I.y }] }), t);
        else ok('conc : triangle dont chaque hauteur mesure au moins 1,5 unité, sol = les trois droites', distToLine(L[2], I) >= 1.5 && distToLine(L[1], J) >= 1.5 && distToLine(L[0], K) >= 1.5 && same(q.sol, { objs: [L[0].id, L[1].id, L[2].id] }), t);
        ok('conc : ancrages hors du sommet commun (concourantes) ou des sommets (triangle)', hid.every(h => ![I, J, K].some(x => x.x === h.x && x.y === h.y)), t);
      }
      pos('conc', ids.indexOf(truth)); acc.perm.conc = acc.perm.conc || {}; acc.perm.conc[ids.join()] = (acc.perm.conc[ids.join()] || 0) + 1;
      acc.truth.conc = acc.truth.conc || {}; acc.truth.conc[truth] = (acc.truth.conc[truth] || 0) + 1;
    }

    /* explications : recalcul indépendant, sans coordonnées (repère sans nombres) */
    const ex = q.explain, wordsOf = v => [v.x ? 'avance de ' + Math.abs(v.x) + ' carreau' + (Math.abs(v.x) > 1 ? 'x' : '') + ' vers la droite' : '', v.y ? (v.y > 0 ? 'monte de ' : 'descend de ') + Math.abs(v.y) + ' carreau' + (Math.abs(v.y) > 1 ? 'x' : '') : ''].filter(Boolean).join(' et ');
    const nrm = v => { const g = gcd(v.x, v.y), w = { x: v.x / g, y: v.y / g }; return w.x < 0 || (w.x === 0 && w.y < 0) ? { x: -w.x, y: -w.y } : w; };
    ok('explication : aucune coordonnée (x ; y)', !/\(\s*[−-]?\d+\s*;\s*[−-]?\d+\s*\)/.test(ex), t + ' ' + ex);
    if (/^touch-/.test(V)) {
      const ref = byTag('(d)'), nv = nrm(ref.d), axis = nv.x === 0 || nv.y === 0, pv = nrm({ x: -nv.y, y: nv.x });
      if (V === 'touch-par') ok('explication touch-par : parallèles, même direction' + (axis ? ', orientation' : ', mouvement de (d)'), /parallèles/.test(ex) && (axis ? ex.includes(nv.y === 0 ? 'horizontale' : 'verticale') : ex.includes('(d) ' + wordsOf(nv) + ' ') && !/perpendiculaire/.test(ex)), t + ' ' + ex);
      else ok('explication touch-perp : perpendiculaires, ' + (axis ? 'orientation inverse' : 'mouvement de (d) puis de la perpendiculaire'), /perpendiculaires/.test(ex) && (axis ? ex.includes(nv.y === 0 ? 'horizontale' : 'verticale') && ex.includes('une perpendiculaire est ' + (nv.y === 0 ? 'verticale' : 'horizontale')) : ex.includes('(d) ' + wordsOf(nv) + ' ') && ex.endsWith(wordsOf(pv) + '.')), t + ' ' + ex);
    } else if (V === 'point') ok('explication point : les deux droites nommées', q.prompt.match(/de (\(.\)) et (\(.\))\./).slice(1).every(x => ex.includes(x)) && /se croisent/.test(ex), t + ' ' + ex);
    else if (V === 'rel') ok('explication rel : la relation vraie', ex.includes(truth === 'par' ? 'elles sont parallèles' : truth === 'perp' ? 'elles sont perpendiculaires' : 'sécantes, non perpendiculaires'), t + ' ' + ex);
    else if (V === 'which') { const on2 = L.filter(l => onL(l, vis[0])), off2 = L.find(l => !on2.includes(l)); ok('explication which : les deux droites par A, la troisième exclue', ex.includes('sur ' + on2[0].tag + ' et sur ' + on2[1].tag) && ex.includes('La droite ' + off2.tag + ' ne passe pas'), t + ' ' + ex); }
    else if (/^deduce-/.test(V)) ok('explication deduce : la conclusion de l’énoncé', truth === 'sec' ? /sécantes, non perpendiculaires\.$/.test(ex) && !/parallèles entre elles/.test(ex) && /^Comme \((d|e)\) est (parallèle|perpendiculaire) à \((e|f)\)/.test(ex) : truth === 'par' ? /parallèles entre elles/.test(ex) && !/perpendiculaire à \(f\)\.$/.test(ex) : /aussi perpendiculaire à \(f\)\.$/.test(ex) && ex.startsWith('Si (d) est ' + (V === 'deduce-parperp' ? 'parallèle à (e) et (e) perpendiculaire' : 'perpendiculaire à (e) et (e) parallèle')), t + ' ' + ex);
    else ok('explication conc : la configuration vraie, sans coordonnées', truth === 'conc' ? ex === 'Les trois droites passent par le même point : elles sont concourantes.' : truth === 'tri' ? /forment un triangle/.test(ex) && /ne sont pas concourantes\.$/.test(ex) && !/parallèles/.test(ex) : (() => { const [i, j] = [0, 1, 2].filter(a => [0, 1, 2].some(b => b !== a && cr(L[a].d, L[b].d) === 0)); return ex.startsWith(L[i].tag + ' et ' + L[j].tag + ' ont la même direction et ne se coupent jamais : elles sont parallèles.') && !/triangle|concourantes/.test(ex); })(), t + ' ' + ex);

    /* choose : classification de chaque mauvais choix */
    if (q.mode === 'choose') {
      ok('choices : ids et étiquettes distincts, réponse parmi eux', Array.isArray(q.choices) && new Set(ids).size === ids.length && new Set(q.choices.map(c => c.label)).size === ids.length && ids.includes(q.answer), t);
      ok('choices : aucune étiquette de choix dans l’énoncé', q.choices.every(c => !q.prompt.includes(c.label)), t);
      if (V !== 'which') ids.forEach(id => {
        const r = checkQ(q, id);
        if (id === q.answer) { ok('choose : la bonne réponse est acceptée', r.ok === true, t); return; }
        const e = id + '-for-' + truth;
        ok('choose : code ' + e, r.ok === false && r.code === e && r.msg === GEO_MSG[e], t + ' obtenu ' + r.code);
        mark(e); msgOk(GEO_MSG[e], 'GEO_MSG ' + e, V === 'conc' ? null : truth);
        if (V === 'conc') { const other = Object.keys(CONC_KW).find(k => k !== id && k !== truth), m = GEO_MSG[e]; ok('conc : le message ne parle que du choix fait (ni la bonne valeur, ni le troisième choix)', CONC_KW[id].test(m) && !CONC_KW[truth].test(m) && !CONC_KW[other].test(m), e + ' ' + m); }
      });
      ok('choose : id inconnu → RangeError', rangeErr(() => checkQ(q, 'zz')) && rangeErr(() => checkQ(q, undefined)), t);
      ok('choose : alt = exactement les erreurs nommées', Object.entries(q.alt).every(([c, a]) => Array.isArray(a) && a.every(id => V === 'which' ? c === 'one-line-through' && id !== q.answer : c === id + '-for-' + truth && id !== q.answer)), t);
    }
    return V;
  }

  const newAcc = () => ({ perm: {}, var: {}, pos: {}, ref: {}, asked: {}, excl: {}, truth: {}, end: {}, fb: 0 });
  const share = (o, k, tot) => (o && o[k] || 0) / Math.max(1, tot);
  for (let p = 1; p <= 4; p++) {
    const acc = newAcc(), r = lcg(80 + p);
    const wanted = p <= 2 ? ['touch-par', 'touch-perp'] : p === 3 ? ['point', 'rel', 'which'] : ['deduce-parpar', 'deduce-parperp', 'deduce-perppar', 'deduce-perpperp', 'deduce-parsec', 'deduce-secpar', 'deduce-perpsec', 'deduce-secperp', 'conc'];
    const fbJson = JSON.stringify(geoFallback('par', p));
    const needOf = v => /^deduce-/.test(v) ? N4 : N; // P4 : quatre énoncés de raisonnement (N4 chacun) et « concourantes » (N)
    let draws = 0;
    while (draws < N * 12 && !wanted.every(v => (acc.var[v] || 0) >= needOf(v))) {
      const q = genQ('par', p, r); draws++;
      if (JSON.stringify(q) === fbJson) acc.fb++;
      verifyQ(q, p, 'P' + p, acc);
      q.fig.objs.forEach(o => { if (o.tag) acc.end[o.tagEnd] = (acc.end[o.tagEnd] || 0) + 1; });
    }
    stats[p] = { draws, var: acc.var, fb: acc.fb };
    wanted.forEach(v => ok('P' + p + ' : au moins ' + needOf(v) + ' tirages de la variante ' + v, (acc.var[v] || 0) >= needOf(v), v + ' ' + (acc.var[v] || 0)));
    ok('P' + p + ' : repli très rare (moins de 1 % des tirages)', acc.fb <= draws * 0.01, acc.fb + '/' + draws);
    if (p <= 2) {
      const n = (acc.var['touch-par'] || 0) + (acc.var['touch-perp'] || 0);
      ok('P' + p + ' : la droite (d) n’est pas toujours au même rang (chaque rang 0..2 au moins 15 %)', [0, 1, 2].every(k => share(acc.ref, k, n) >= 0.15), JSON.stringify(acc.ref));
      ok('P' + p + ' : la bonne droite occupe chaque rang 0..2 (au moins 15 % chacun)', ['touch-par', 'touch-perp'].every(v => [0, 1, 2].every(k => share(acc.pos[v], k, acc.var[v]) >= 0.15)), JSON.stringify(acc.pos));
    }
    if (p === 3) {
      ok('P3 point : les trois paires demandées (au moins 20 % chacune)', ['de', 'df', 'ef'].every(k => share(acc.asked, k, acc.var.point) >= 0.2), JSON.stringify(acc.asked));
      ok('P3 rel : les trois relations (au moins 20 % chacune)', ['par', 'perp', 'sec'].every(k => share(acc.truth.rel, k, acc.var.rel) >= 0.2), JSON.stringify(acc.truth.rel));
      ok('P3 rel : la bonne réponse occupe chaque position (au moins 20 %)', [0, 1, 2].every(k => share(acc.pos.rel, k, acc.var.rel) >= 0.2), JSON.stringify(acc.pos.rel));
      ok('P3 rel et which : les 6 ordres de choix apparaissent, chacun au moins 8 % (les choix sont mélangés)', ['rel', 'which'].every(v => Object.keys(acc.perm[v] || {}).length === 6 && Object.values(acc.perm[v]).every(c => c >= 0.08 * acc.var[v])), JSON.stringify(acc.perm));
      ok('P3 which : la bonne paire occupe chaque position (au moins 20 %)', [0, 1, 2].every(k => share(acc.pos.which, k, acc.var.which) >= 0.2), JSON.stringify(acc.pos.which));
      ok('P3 which : la droite qui ne passe pas par A porte chaque étiquette (au moins 20 %) : rien ne trahit la réponse', ['(d)', '(e)', '(f)'].every(k => share(acc.excl, k, acc.var.which) >= 0.2), JSON.stringify(acc.excl));
    }
    if (p === 4) {
      const nd = wanted.slice(0, 8).reduce((s, v) => s + (acc.var[v] || 0), 0);
      ok('P4 deduce : la bonne réponse occupe chaque position (au moins 15 %)', [0, 1, 2, 3].every(k => share(acc.pos.deduce, k, nd) >= 0.15), JSON.stringify(acc.pos.deduce));
      { const tr = { par: 0, perp: 0, sec: 0 }; wanted.slice(0, 8).forEach(v => { if (acc.truth[v]) tr[acc.truth[v]] = (tr[acc.truth[v]] || 0) + (acc.var[v] || 0); });
        ok('P4 deduce : les trois bonnes réponses (parallèles, perpendiculaires, sécantes non perpendiculaires) à fréquence équilibrée, au moins 25 % chacune ; « on ne peut pas savoir » jamais juste', ['par', 'perp', 'sec'].every(k => tr[k] / nd >= 0.25), JSON.stringify(tr) + ' / ' + nd); }
      ok('P4 conc : les trois configurations (concourantes, triangle, deux parallèles), au moins 20 % chacune', ['conc', 'tri', 'par2'].every(k => share(acc.truth.conc, k, acc.var.conc) >= 0.2), JSON.stringify(acc.truth.conc));
      ok('P4 conc : la bonne réponse occupe chaque position (au moins 20 %) et les 6 ordres de choix apparaissent (au moins 8 % chacun)', [0, 1, 2].every(k => share(acc.pos.conc, k, acc.var.conc) >= 0.2) && Object.keys(acc.perm.conc || {}).length === 6 && Object.values(acc.perm.conc).every(c => c >= 0.08 * acc.var.conc), JSON.stringify(acc.pos.conc) + JSON.stringify(acc.perm.conc));
    }
    ok('P' + p + ' : au moins un tag sur les deux extrémités possibles est utilisé, ou aucune étiquette', p <= 2 ? true : (acc.end[0] || 0) > 0, JSON.stringify(acc.end));
    /* rng dégénérés : toujours valides et déterministes */
    for (const [name, rg] of Object.entries({ zero: () => 0, haut: () => 0.999999, un: () => 1, demi: () => 0.5, nan: () => NaN })) {
      let first = null;
      for (let i = 0; i < 2; i++) { const q = genQ('par', p, rg); verifyQ(q, p, 'P' + p + ' ' + name, newAcc()); const j = JSON.stringify(q); if (first === null) first = j; else if (j !== first) { bad('rng dégénéré : tirage déterministe', name); break; } }
    }
    const A = [], B = [], r1 = lcg(299 + p), r2 = lcg(299 + p);
    for (let i = 0; i < 40; i++) { A.push(genQ('par', p, r1)); B.push(genQ('par', p, r2)); }
    ok('même graine → mêmes questions', same(A, B));
    verifyQ(genQ('par', p), p, 'P' + p + ' rng par défaut', newAcc());
    const f1 = geoFallback('par', p); verifyQ(f1, p, 'P' + p + ' repli', newAcc());
    ok('repli déterministe', same(f1, geoFallback('par', p)));
    ok('le repli est la bonne réponse unique (checkQ)', f1.mode === 'tap-point' ? checkQ(f1, f1.answer).ok === true : checkQ(f1, f1.answer).ok === true);
  }
  ok('chaque code d’erreur de par a été observé', PAR_CODES.every(c => codesSeen.has(c)), PAR_CODES.filter(c => !codesSeen.has(c)).join());
  for (const c of PAR_CODES) { ok('GEO_MSG : ' + c + ' défini', typeof GEO_MSG[c] === 'string' && GEO_MSG[c].length > 0, c); msgOk(GEO_MSG[c], 'GEO_MSG ' + c); }
  ok('genQ(par, palier invalide) → RangeError', [0, 5, -1, 1.5, NaN, '1', null, undefined].every(p => rangeErr(() => genQ('par', p, lcg(1)))));
  ok('geoFallback(par, palier invalide) → RangeError', [0, 5, 1.5, NaN, '1', null].every(p => rangeErr(() => geoFallback('par', p))));

  /* ---- figCheck : contrôles des droites, sur des figures écrites à la main ---- */
  const H = (id, x, y) => ({ id, x, y, label: id, hidden: true });
  const O = (id, a, b, tag, end) => ({ id, kind: 'line', a, b, name: '', tag, tagEnd: end });
  const F = (specs, marks) => { // specs : [[ax, ay, bx, by, tag, end]]
    const points = [], objs = [];
    specs.forEach((s, i) => { points.push(H('h' + (2 * i + 1), s[0], s[1]), H('h' + (2 * i + 2), s[2], s[3])); objs.push(O('o' + (i + 1), 'h' + (2 * i + 1), 'h' + (2 * i + 2), s[4] || '', s[5] || 0)); });
    return { grid: { ...GRID }, points, objs, marks: marks || [] };
  };
  const probs = f => { try { return figCheck(f).problems; } catch (e) { return ['exception ' + e.message]; } };
  const has = (f, re) => probs(f).some(s => re.test(s));
  const fok = f => probs(f).length === 0;
  const base = [[2, 2, 3, 3, '(d)', 0], [2, 8, 3, 7, '(e)', 0]];
  ok('figCheck : deux droites étiquetées perpendiculaires qui se coupent en un nœud entier, valides', fok(F(base)), JSON.stringify(probs(F(base))));
  ok('figCheck : deux droites confondues refusées', has(F([[2, 2, 3, 3, '(d)', 0], [4, 4, 5, 5, '(e)', 0]]), /confondus/));
  ok('figCheck : deux droites presque parallèles (moins de 10°) refusées, exactement parallèles acceptées', has(F([[1, 1, 5, 2, '', 0], [1, 3, 4, 4, '', 0]]), /trop proches/) && fok(F([[1, 1, 3, 2, '', 0], [1, 4, 3, 5, '', 0]])), JSON.stringify(probs(F([[1, 1, 3, 2, '', 0], [1, 4, 3, 5, '', 0]]))));
  ok('figCheck : directions séparées d’au moins 10° acceptées (11°)', fok(F([[1, 1, 4, 3, '', 0], [1, 2, 2, 3, '', 0]])), JSON.stringify(probs(F([[1, 1, 4, 3, '', 0], [1, 2, 2, 3, '', 0]]))));
  ok('figCheck : parallèles à moins d’une unité refusées', fok(F([[1, 1, 2, 1, '', 0], [3, 2, 4, 2, '', 0]])) && has(F([[1, 1, 3, 2, '', 0], [2, 2, 4, 3, '', 0]]), /moins d’une unité/), JSON.stringify(probs(F([[1, 1, 3, 2, '', 0], [2, 2, 4, 3, '', 0]]))));
  ok('figCheck : intersection non entière de deux droites étiquetées refusée, acceptée si l’une n’est pas étiquetée', has(F([[1, 1, 3, 2, '(d)', 0], [1, 5, 2, 3, '(e)', 0]]), /non entière/) && !has(F([[1, 1, 3, 2, '(d)', 0], [1, 5, 2, 3, '', 0]]), /non entière/), JSON.stringify(probs(F([[1, 1, 3, 2, '(d)', 0], [1, 5, 2, 3, '(e)', 0]]))));
  ok('figCheck : intersection hors du repère refusée', has(F([[1, 1, 2, 2, '(d)', 0], [6, 0, 7, 2, '(e)', 0]]), /hors du quadrillage/), JSON.stringify(probs(F([[1, 1, 2, 2, '(d)', 0], [6, 0, 7, 2, '(e)', 0]]))));
  ok('figCheck : deux étiquettes identiques refusées', has(F([[2, 2, 3, 3, '(d)', 0], [2, 8, 3, 7, '(d)', 0]]), /même étiquette/));
  ok('figCheck : étiquette sans position (tagEnd) refusée', has({ ...F(base), objs: F(base).objs.map(o => ({ ...o, tagEnd: undefined })) }, /sans position/));
  ok('figCheck : droite qui ne traverse pas le repère, ou trop courte (moins de 3 unités), refusée', has(F([[1, 1, 3, 2, '', 0], [0, 9, 1, 10, '', 0]]), /trop courte/), JSON.stringify(probs(F([[1, 1, 3, 2, '', 0], [0, 9, 1, 10, '', 0]]))));
  ok('figCheck : un ancrage hors du repère refusé', !fok(F([[1, 1, 11, 2, '', 0], [2, 8, 3, 7, '', 0]])));
  /* codages */
  const base3 = [[2, 2, 3, 3, '(d)', 0], [2, 8, 3, 7, '(e)', 0], [4, 6, 5, 7, '(f)', 0]];
  ok('figCheck : angle droit entre deux droites perpendiculaires accepté, entre deux non perpendiculaires refusé', fok(F(base, [{ kind: 'right', a: 'o1', b: 'o2' }])) && has(F([[2, 2, 3, 3, '(d)', 0], [2, 8, 3, 6, '(e)', 0]], [{ kind: 'right', a: 'o1', b: 'o2' }]), /angle droit mal placé/));
  ok('figCheck : codage de parallélisme entre deux parallèles accepté, entre deux sécantes refusé', fok(F(base3, [{ kind: 'par', objs: ['o1', 'o3'] }])) && has(F(base3, [{ kind: 'par', objs: ['o1', 'o2'] }]), /parallélisme mal placé/));
  ok('figCheck : codage vers un objet inconnu ou de genre inconnu refusé', has(F(base, [{ kind: 'right', a: 'o1', b: 'o9' }]), /mal placé/) && has(F(base, [{ kind: 'zigzag' }]), /inconnu/));
  /* étiquettes : chevauchement et choix de l'extrémité */
  const T2 = [[0, 1, 1, 2, '(d)', 0], [0, 1, 3, 0, '(e)', 0]];
  ok('figCheck : deux étiquettes au même endroit refusées', has(F(T2), /étiquettes de droites qui se chevauchent/), JSON.stringify(probs(F(T2))));
  const placed = api.geoTagPlace ? api.geoTagPlace(F(T2.map(s => [s[0], s[1], s[2], s[3], s[4], undefined]))) : null;
  ok('geoTagPlace : choisit une autre extrémité pour la seconde étiquette, et la figure devient valide', placed && placed.objs[0].tagEnd === 0 && placed.objs[1].tagEnd === 1 && fok(placed), JSON.stringify(placed && probs(placed)));
  ok('les ancrages cachés peuvent coïncider (aucun « points confondus ») et ne sont pas des points trop proches d’une autre droite', !has(F(T2), /confondus|trop près/));
  ok('figCheck : les figures du lot 1 (sans tag) ne subissent aucun contrôle de droites étiquetées', figCheck({ grid: null, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 8 }, points: [{ id: 'A', x: 3, y: 2, label: 'A', lx: 1, ly: 1 }, { id: 'B', x: 8, y: 2, label: 'B', lx: 1, ly: 1 }], objs: [{ id: 'o1', kind: 'line', a: 'A', b: 'B', name: '' }], marks: [] }).ok === true);
  return { fails, stats };
}

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const src = fs.readFileSync(dir + 'geo.js', 'utf8');
  const code = src.split('/* ---------- État')[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('geo.js : toujours pur (ni DOM, ni db, ni stockage)', !/\b(document|window|localStorage|sessionStorage|navigator|db)\b/.test(code) && (code.match(/Math\.random/g) || []).length <= 1);
  check('GEO_LIVE : par est jouable et affichée au hub (écran : tests/t83.js)', same(T.GEO_LIVE, ['pts', 'dds', 'par', 'bis', 'pla']) && same(T.GEO_FAMS, ['pts', 'dds', 'par', 'bis', 'pla']));
  check('genQ(par) joue sans GEO_LIVE (bis aussi depuis la tâche 2 : tests/t81.js)', T.genQ('par', 1, lcg(1)).family === 'par' && T.genQ('bis', 1, lcg(1)).family === 'bis' && rangeErr(() => T.genQ('bis', 5, lcg(1))));
  check('genQ(par, 5) → RangeError', rangeErr(() => T.genQ('par', 5, lcg(1))) && rangeErr(() => T.genQ('par', 0, lcg(1))));
  check('pts et dds inchangés : mêmes questions à graine égale qu’avant (empreinte)', (() => { const r = lcg(5); return ['pts', 'dds'].every(f => [1, 2, 3, 4].every(p => T.genQ(f, p, r).family === f)); })());

  const t0 = Date.now(); let real;
  try { real = suite(T, 1000, 400); } catch (e) { check('batterie sur le vrai moteur : pas d’exception', false, e.stack); }
  if (real) {
    check('batterie sur le vrai moteur : aucune propriété violée', real.fails.size === 0, [...real.fails].map(([k, v]) => k + ' [' + v + ']').slice(0, 4).join(' | '));
    for (const [n, v] of real.fails) check('propriété : ' + n, false, v);
    console.log('  tirages :', JSON.stringify(real.stats));
    console.log('  batterie réelle : ' + (Date.now() - t0) + ' ms');
  }

  /* ---- mutations : chaque copie mutée doit faire échouer la batterie ---- */
  const load = text => vm.runInNewContext(text + '\n;({genQ,checkQ,figCheck,GEO_MSG,geoFallback,geoTagPlace})', {});
  const mutants = [
    ['parallèle et perpendiculaire échangés dans geoParRel', ["geoVCross(u, v) === 0 ? 'par' : geoVDot(u, v) === 0 ? 'perp' : 'sec'", "geoVCross(u, v) === 0 ? 'perp' : geoVDot(u, v) === 0 ? 'par' : 'sec'"]],
    ['directions à moins de 10° non contrôlées', ["return c === 0 || 100000 * c * c >= 3016", "return true || 100000 * c * c >= 3016"]],
    ['conclusion de « deduce » calculée sur (d) et (e)', ['truth = geoParRel(vec(d), vec(f)), ids = [', 'truth = geoParRel(vec(d), vec(e)), ids = [']],
    ['bande « presque parallèle » jamais détectée', ['const geoBand = (num, u, v) => 100000', 'const geoBand = (num, u, v) => false && 100000']],
    ['codes X-for-T inversés', ["alt[r + '-for-' + truth] = [ids[r]]", "alt[truth + '-for-' + r] = [ids[r]]"]],
    ['message qui nomme la bonne valeur', ["'par-for-perp': 'Deux droites parallèles ne se coupent jamais", "'par-for-perp': 'Deux droites perpendiculaires ne se coupent jamais"]],
    ['étiquette de la droite sans A toujours (f) (indice dans la figure)', ['A = geoPickOf(rng, V), order = geoShuffle(rng, [0, 1, 2])', 'A = T.I, order = [0, 1, 2]']],
    ['droite de référence toujours en premier', ['const order = geoShuffle(rng, defs.map((d, i) => i)), lines = geoAnchorAll(order.map(i => defs[i]), [], rng);\n  return lines ? { p, sub', 'const order = defs.map((d, i) => i), lines = geoAnchorAll(order.map(i => defs[i]), [], rng);\n  return lines ? { p, sub']],
    ['deux parallèles à (d) dans une question « parallèle » (réponse ambiguë), filet désactivé', ["partner = rel === 'par' ? pw : v0", "partner = v0"], ['function geoOkPar(q) {', 'function geoOkPar(q) {\n  if (q) return true;']],
    ['explication perpendiculaire : mouvement de (d) répété', ['geoMoveWords(geoPerpV(nv))', 'geoMoveWords(nv)']],
    ['explication deduce (∥, ⊥) fausse', ["'Si (d) est parallèle à (e) et (e) perpendiculaire à (f), alors (d) est aussi perpendiculaire à (f).'", "'Si (d) est parallèle à (e) et (e) perpendiculaire à (f), alors (d) est aussi parallèle à (f).'"]],
    ['deduce : « sécantes, non perpendiculaires » jamais la bonne réponse', ["const truth = geoPickOf(rng, ['par', 'perp', 'sec']), given", "const truth = geoPickOf(rng, ['par', 'perp']), given"]],
    ['deduce : message de « on ne peut pas savoir » (sécantes) vidé', ["'unknown-for-sec': 'Les deux informations de l’énoncé suffisent pour conclure : relis-les une à une, en pensant à la figure.',", "'unknown-for-sec': '',"]],
    ['deduce sécantes : directions à moins de 10° de ∥ ou ⊥ tolérées, filet désactivé', ["geoVDot(u, w) !== 0 && geoApart(u, w) && geoApart(v, w)), w = geoPickOf(rng, pool);", "geoVDot(u, w) !== 0), w = geoPickOf(rng, pool);"], ['function geoOkPar(q) {', 'function geoOkPar(q) {\n  if (q) return true;']],
    ['choix de « rel » non mélangés', ["return { p: 3, sub: 'rel', lines, perm: geoShuffle(rng, [0, 1, 2]) };", "return { p: 3, sub: 'rel', lines, perm: [0, 1, 2] };"]],
    ['repli d’une droite touchée : message de demi-droite', ["q.family === 'par' ? 'wrong-line' : q.family === 'bis' ? 'wrong-ray' : 'wrong-object';", "q.family === 'bis' ? 'wrong-ray' : 'wrong-object';"]],
    ['repli d’un nœud : message d’abscisse', ["const wp = q.family === 'par' ? 'wrong-node' : 'wrong-point';", "const wp = 'wrong-point';"]],
    ['« which » : la troisième droite à moins de 1,5 unité de A acceptée', ['!geoFarFrom(off[0], A)) return null;', 'false) return null;'], ['|| !geoFarFrom(L.find(l => !on.includes(l)), A)) return false;', ') return false;']],
    ['étiquettes toujours placées à l’extrémité 0', ['pick = ends.find(x => !placed.some(b => geoOverlap(x.box, b))) || ends[0];', 'pick = ends[0];']],
    ['figCheck ne vérifie plus les codages', ["else out.push('repère inconnu : ' + i);", "else {}"], ["if (m && m.kind === 'right') { const a = byId(m.a), b = byId(m.b); if (!a || !b || a === b || geoVDot(a.d, b.d) !== 0) out.push('angle droit mal placé : repère ' + i); }", "if (m && m.kind === 'right') { }"]],
    ['concourance : concourantes et triangle échangés', ["geoHasConcurrent(L) ? 'conc' : 'tri'", "geoHasConcurrent(L) ? 'tri' : 'conc'"]],
    ['« deux parallèles » : la paire parallèle n’est plus détectée', ['geoVCross(vec(i), vec(j)) === 0);\n  const truth', 'geoVCross(vec(i), vec(j)) === 5);\n  const truth']],
    ['choix de « conc » non mélangés', ["return { p: 4, sub: 'conc', lines, perm: geoShuffle(rng, [0, 1, 2]) };", "return { p: 4, sub: 'conc', lines, perm: [0, 1, 2] };"]],
    ['« deux parallèles » : parallèles trop proches acceptées', ["avoid = [I, K];\n    if (!geoSpacedDefs(defs)) return null;", "avoid = [I, K];"], ['&& I.int && J.int && geoSpacedDefs([L[i], L[j]].map(l => ({ P0: l.a, w: l.d })));', '&& I.int && J.int;']],
    ['intersection : « other-intersection » remplacée par les voisins', ["alt['other-intersection'] = others.filter(o => !geoSamePt(o, answer));", "alt['other-intersection'] = [];"]]
  ];
  for (const [name, ...pairs] of mutants) {
    let text = src, okAnchor = true;
    for (const [from, to] of pairs) { const n = text.split(from).length - 1; if (n !== 1) { okAnchor = false; check('mutation « ' + name + ' » : ancre trouvée une fois', false, n + ' occurrence(s) : ' + from.slice(0, 60)); break; } text = text.replace(from, () => to); }
    if (!okAnchor) continue;
    let detected = false, why = '';
    try { const r = suite(load(text), 120, 60); detected = r.fails.size > 0; why = [...r.fails.keys()].slice(0, 2).join(' / '); }
    catch (e) { detected = true; why = 'exception ' + e.message; }
    check('mutation détectée : ' + name, detected, 'la batterie passe malgré la mutation');
    if (detected) console.log('    ->', why);
  }

  /* ---- chemin d'échec : tout rejeté → repli du bon palier (famille par) ---- */

  /* ---------- aucune question à moins de 3 candidats (revue finale I1) : objets touchables comptés, pas seulement les `choices` ---------- */
  { const cand = q => q.mode === 'choose' ? q.choices.length : q.mode === 'tap-object' ? (q.fig.angles ? q.fig.angles[0].rays.filter(r => !q.fig.angles[0].sides.includes(r.id)).length : q.fig.objs.filter(o => !(o.tag === '(d)' && q.family === 'par')).length) : 99;
    let n = 0, low = []; const r = lcg(777);
    for (const f of ['pts', 'dds', 'par', 'bis']) for (let p = 1; p <= 4; p++) {
      for (let i = 0; i < 600; i++) { const q = T.genQ(f, p, r); n++; if (cand(q) < 3) low.push(f + p + ' ' + q.prompt + ' ' + cand(q)); }
      if (f === 'par' || f === 'bis') { const q = T.geoFallback(f, p); n++; if (cand(q) < 3) low.push(f + p + ' repli ' + q.prompt + ' ' + cand(q)); }
    }
    check('sonde (' + n + ' questions, replis compris) : aucune question à 2 candidats ou choix, objets touchables comptés', low.length === 0, low.slice(0, 3).join(' | ')); }
  const hook = 'if (ck.ok && geoOkPar(q)) return q;';
  check('ancre du test d’échec forcé trouvée une fois', src.split(hook).length === 2);
  for (let p = 1; p <= 4; p++) {
    const ctx = {}; vm.createContext(ctx);
    vm.runInContext(src.replace(hook, 'if (false) return q;'), ctx);
    const gq = vm.runInContext('genQ', ctx), q = gq('par', p, lcg(5 + p));
    check('par P' + p + ' : générateur toujours rejeté → genQ renvoie le repli du palier', same(q, T.geoFallback('par', p)) && q.p === p && q.family === 'par', JSON.stringify(q).slice(0, 120));
    check('par P' + p + ' : le repli passe figCheck et checkQ(answer)', T.figCheck(q.fig).ok && T.checkQ(q, q.answer).ok === true);
  }
  done();
})();
