/* Atelier de géométrie : atelier « Droite, demi-droite, segment » (geo.js, famille dds) et contrôles d'objets de figCheck.
   Tous les attendus (notations équivalentes, appartenance à une demi-droite, comptage des objets qui satisfont une consigne,
   alignements, distances, classification des erreurs) sont recalculés ici, indépendamment de geo.js.
   La batterie `suite(api, n)` ne dépend que de genQ / checkQ / figCheck / GEO_MSG / geoFallback : elle tourne sur le vrai moteur
   (via le harnais) puis sur des copies mutées de geo.js (contexte vm), qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---- géométrie entière, écrite ici indépendamment du moteur ---- */
const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); // (a − o) ∧ (b − o)
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
/* P est sur la demi-droite [A B) ⇔ P = A + t (B − A) avec t ≥ 0 : aligné, puis t lu sur une coordonnée non nulle de B − A */
const onRay = (A, B, P) => {
  if (cr(A, B, P) !== 0) return false;
  const c = B.x !== A.x ? 'x' : 'y';
  return (P[c] - A[c]) * (B[c] - A[c]) >= 0;
};
/* le point P est-il sur l'objet dessiné ? */
const onObj = (kind, A, B, P) => {
  if (cr(A, B, P) !== 0) return false;
  if (kind === 'line') return true;
  if (kind === 'ray') return onRay(A, B, P);
  return P.x >= Math.min(A.x, B.x) && P.x <= Math.max(A.x, B.x) && P.y >= Math.min(A.y, B.y) && P.y <= Math.max(A.y, B.y);
};
/* P est-il à moins d'une unité du trait dessiné sans y être ? (rationnel exact : (A∧P)² < |AB|² quand le pied est dans le trait) */
const tooClose = (kind, A, B, P) => {
  if (cr(A, B, P) === 0) return false;
  const t = (P.x - A.x) * (B.x - A.x) + (P.y - A.y) * (B.y - A.y), dd = d2(A, B);
  if ((kind === 'ray' || kind === 'segment') && t < 0) return false;
  if (kind === 'segment' && t > dd) return false;
  return cr(A, B, P) ** 2 < dd;
};
const NK = s => { // clé d'équivalence : (AB) = (BA), [AB] = [BA], [AB) ≠ [BA)
  let m;
  if ((m = /^\(([A-Z])([A-Z])\)$/.exec(s))) return '(' + [m[1], m[2]].sort().join('') + ')';
  if ((m = /^\[([A-Z])([A-Z])\]$/.exec(s))) return '[' + [m[1], m[2]].sort().join('') + ']';
  return s;
};
const kindOfLabel = s => /^\([A-Z][A-Z]\)$/.test(s) ? 'line' : /^\[[A-Z][A-Z]\]$/.test(s) ? 'segment' : /^\[[A-Z][A-Z]\)$/.test(s) ? 'ray' : null;
const notOf = (kind, a, b) => kind === 'line' ? '(' + a + b + ')' : kind === 'ray' ? '[' + a + b + ')' : '[' + a + b + ']';
const KNAME = { line: 'droite', ray: 'demi-droite', segment: 'segment' };
const INNER = { 1: [2, 10, 2, 6], 2: [2, 10, 2, 6], 3: [2, 10, 2, 6], 4: [1, 11, 1, 7] }; // xmin, xmax, ymin, ymax des points
const VIEW = { xmin: 0, xmax: 12, ymin: 0, ymax: 8 };
const DDS_CODES = ['ray-origin-swapped', 'line-for-ray', 'segment-for-ray', 'segment-for-line', 'ray-for-line', 'line-for-segment', 'ray-for-segment', 'not-aligned', 'behind-origin', 'ray-other-point', 'wrong-origin', 'wrong-through', 'wrong-object', 'wrong-choice'];
const REQUIRED = ['ray-origin-swapped', 'line-for-ray', 'segment-for-line', 'not-aligned'];
const wordIn = (name, msg) => new RegExp('(?<![-\\p{L}])' + name + '(?![-\\p{L}])', 'u').test(msg);

function suite(api, N, N4 = N) {
  const fails = new Map(); const bad = (n, d = '') => { if (!fails.has(n)) fails.set(n, String(d).slice(0, 300)); };
  const ok = (n, c, d) => { if (!c) bad(n, d); };
  const { genQ, checkQ, figCheck, GEO_MSG, geoFallback } = api;
  const codesSeen = new Set();

  /* un message ne contient ni chiffre, ni crochet/parenthèse, ni lettre de point isolée, ni « oui »/« non », ni le nom de la bonne réponse */
  function msgOk(msg, t, truthKind) {
    const m = typeof msg === 'string' ? msg.replace(/\b[A-Za-z]’/g, '') : '';
    ok('message : texte non vide', typeof msg === 'string' && msg.length > 0, t);
    ok('message : aucun chiffre', !/\d/.test(m), t + ' ' + msg);
    ok('message : aucun crochet ni parenthèse (jamais une notation)', !/[()[\]]/.test(m), t + ' ' + msg);
    ok('message : aucune lettre de point isolée', !/\b[A-Z]\b/.test(m), t + ' ' + msg);
    ok('message : ni « oui » ni « non »', !/\b(oui|non)\b/i.test(m), t + ' ' + msg);
    if (truthKind) ok('message : ne nomme pas le type de la bonne réponse', !wordIn(KNAME[truthKind], m), t + ' ' + msg + ' / ' + truthKind);
  }

  function verifyQ(q, p, tag, acc) {
    const t = tag + ' ' + JSON.stringify(q).slice(0, 200);
    ok('structure', q && q.family === 'dds' && q.p === p && typeof q.prompt === 'string' && q.prompt && typeof q.explain === 'string' && q.explain && q.fig && q.alt && typeof q.alt === 'object' && q.sol && typeof q.sol === 'object', t);
    if (!q || !q.fig || !q.alt) return null;
    const fig = q.fig, fp = fig.points, fo = fig.objs, I = INNER[p];
    ok('mode du palier', q.mode === (p === 4 ? 'tap-object' : 'choose'), t);
    const fc = figCheck(fig); ok('figCheck(q.fig).ok', fc.ok === true, t + ' ' + JSON.stringify(fc.problems));
    ok('pas de repère mais une vue fixe', fig.grid === null && same(fig.view, VIEW), t);
    ok('marks tableau', Array.isArray(fig.marks), t);
    ok('points : une lettre, id = étiquette, distincts, entiers, dans la zone du palier', Array.isArray(fp) && fp.every(pt => /^[A-Z]$/.test(pt.id) && pt.label === pt.id && Number.isInteger(pt.x) && Number.isInteger(pt.y) && pt.x >= I[0] && pt.x <= I[1] && pt.y >= I[2] && pt.y <= I[3]) && new Set(fp.map(pt => pt.id)).size === fp.length && new Set(fp.map(pt => pt.x + ',' + pt.y)).size === fp.length, t);
    ok('étiquettes : lx, ly ∈ {−1, 0, 1}', fp.every(pt => [-1, 0, 1].includes(pt.lx) && [-1, 0, 1].includes(pt.ly) && (pt.lx || pt.ly)), t);
    ok('objets : ids distincts, type connu, a ≠ b, points existants, nom vide (le nom serait la réponse)', Array.isArray(fo) && fo.length > 0 && new Set(fo.map(o => o.id)).size === fo.length && fo.every(o => ['line', 'ray', 'segment'].includes(o.kind) && o.a !== o.b && fp.some(x => x.id === o.a) && fp.some(x => x.id === o.b) && o.name === ''), t);
    ok('sol : objets existants', Array.isArray(q.sol.objs || []) && (q.sol.objs || []).every(id => fo.some(o => o.id === id)), t);
    if (!Array.isArray(fp) || !Array.isArray(fo) || !fo.length) return null;
    const pt = id => fp.find(x => x.id === id);
    ok('aucun objet confondu : une paire de points par objet', new Set(fo.map(o => [o.a, o.b].sort().join(''))).size === fo.length, t);
    /* distance minimale d'un point à un objet qui ne le porte pas */
    ok('un point hors d’un objet en est à au moins une unité', fo.every(o => fp.every(x => x.id === o.a || x.id === o.b || onObj(o.kind, pt(o.a), pt(o.b), x) || !tooClose(o.kind, pt(o.a), pt(o.b), x))), t);
    ok('points à au moins deux unités les uns des autres (trois pour la paire d’un objet seul)', fp.every((x, i) => fp.every((y, j) => i >= j || d2(x, y) >= (p < 3 ? 9 : 4))), t);
    let expect, ids, sub = '';
    if (q.mode === 'choose') {
      const ch = q.choices; ok('choices : tableau de { id, label }', Array.isArray(ch) && ch.length >= 2 && ch.every(c => c && typeof c.id === 'string' && typeof c.label === 'string' && c.label), t);
      if (!Array.isArray(ch)) return null;
      ids = ch.map(c => c.id);
      ok('choices : ids et étiquettes distincts', new Set(ids).size === ids.length && new Set(ch.map(c => c.label)).size === ch.length, t);
      ok('choices : jamais deux étiquettes équivalentes ((AB) = (BA), [AB] = [BA])', new Set(ch.map(c => NK(c.label))).size === ch.length, t);
      ok('l’énoncé ne contient aucune étiquette de choix', ch.every(c => !q.prompt.includes(c.label)), t);
      const o = fo[0], A = pt(o.a), B = pt(o.b);
      ok('un seul objet dessiné', fo.length === 1, t);
      if (p === 1) {
        sub = 'kind';
        ok('P1 : exactement les trois noms', same([...ids].sort(), ['line', 'ray', 'segment']) && ch.every(c => c.label === KNAME[c.id]), t);
        ok('P1 : deux points à au moins trois unités', d2(A, B) >= 9, t);
        expect = id => id === o.kind ? null : id + '-for-' + o.kind;
        acc.kind[o.kind] = (acc.kind[o.kind] || 0) + 1;
      } else if (p === 2) {
        sub = 'notation';
        const good = NK(notOf(o.kind, o.a, o.b));
        ok('P2 : trois notations, une de chaque type', ch.length === 3 && same(ch.map(c => kindOfLabel(c.label)).sort(), ['line', 'ray', 'segment']), t);
        ok('P2 : les notations n’emploient que les deux points de l’objet', ch.every(c => new Set(c.label.replace(/[()[\]]/g, '')).size === 2 && [...c.label.replace(/[()[\]]/g, '')].every(l => l === o.a || l === o.b)), t);
        ok('P2 : exactement une notation équivaut à l’objet dessiné', ch.filter(c => NK(c.label) === good).length === 1, t);
        expect = id => { const c = ch.find(x => x.id === id); return NK(c.label) === good ? null : kindOfLabel(c.label) + '-for-' + o.kind; };
        acc.kind[o.kind] = (acc.kind[o.kind] || 0) + 1;
        acc.pos[ch.findIndex(c => NK(c.label) === good)] = (acc.pos[ch.findIndex(c => NK(c.label) === good)] || 0) + 1;
        ok('P2 : deux points à au moins trois unités', d2(A, B) >= 9, t);
      } else if (/^Quelle notation/.test(q.prompt)) {
        sub = 'ray';
        const U = fp.find(x => x.id !== o.a && x.id !== o.b), good = '[' + o.a + o.b + ')';
        ok('P3 notation : trois points O, T, U ; la demi-droite dessinée est [OT)', o.kind === 'ray' && fp.length === 3 && !!U, t);
        if (!U) return null;
        ok('P3 notation : U est hors de la droite, à au moins 1,5 unité, et sur aucun objet', 4 * cr(A, B, U) ** 2 >= 9 * d2(A, B) && !onObj('line', A, B, U), t);
        ok('P3 notation : quatre demi-droites [OT) [TO) [OU) [UO), toutes différentes', same(ch.map(c => c.label).sort(), [good, '[' + o.b + o.a + ')', '[' + o.a + U.id + ')', '[' + U.id + o.a + ')'].sort()), t);
        ok('P3 notation : l’origine est le point a de l’objet', ch.find(c => c.label === good).id === q.answer, t);
        expect = id => { const l = ch.find(c => c.id === id).label; return l === good ? null : l === '[' + o.b + o.a + ')' ? 'ray-origin-swapped' : 'ray-other-point'; };
        acc.pos[ch.findIndex(c => c.label === good)] = (acc.pos[ch.findIndex(c => c.label === good)] || 0) + 1;
        ok('P3 notation : deux points à au moins trois unités', d2(A, B) >= 9, t);
        ok('P3 notation : sol = la demi-droite dessinée', same(q.sol, { objs: [o.id] }), t);
      } else {
        sub = 'member';
        const m = /^Quel point appartient à la demi-droite \[([A-Z])([A-Z])\) \?$/.exec(q.prompt);
        ok('P3 appartenance : énoncé « Quel point appartient à la demi-droite [AB) ? »', !!m, t);
        if (!m) return null;
        const a = pt(m[1]), b = pt(m[2]);
        ok('P3 appartenance : A et B existent, 5 points, la droite (AB) est dessinée (et rien d’autre)', !!a && !!b && fp.length === 5 && o.kind === 'line' && [o.a, o.b].sort().join('') === [m[1], m[2]].sort().join(''), t);
        if (!a || !b) return null;
        ok('P3 appartenance : trois candidats, ce sont les trois autres points', ch.length === 3 && ch.every(c => c.id === c.label && fp.some(x => x.id === c.id) && c.id !== m[1] && c.id !== m[2]), t);
        const cs = ch.map(c => pt(c.id)).filter(Boolean);
        if (cs.length !== 3) return null;
        const al = cs.filter(c => cr(a, b, c) === 0), on = cs.filter(c => onRay(a, b, c)), off = cs.filter(c => cr(a, b, c) !== 0);
        ok('P3 appartenance : un candidat sur la demi-droite, un aligné derrière A, un hors de la droite', on.length === 1 && al.length === 2 && off.length === 1, t);
        ok('P3 appartenance : le candidat hors de la droite est à au moins 1,5 unité', off.every(c => 4 * cr(a, b, c) ** 2 >= 9 * d2(a, b)), t);
        ok('P3 appartenance : les points alignés (A, B, candidats) sont à au moins deux unités les uns des autres', [a, b, ...al].every((x, i, r) => r.every((y, j) => i >= j || d2(x, y) >= 4)), t);
        if (on.length === 1) {
          const c = on[0], cas = (c.x - a.x) * (c.x - b.x) + (c.y - a.y) * (c.y - b.y) < 0 ? 'between' : 'beyond';
          acc.cas[cas] = (acc.cas[cas] || 0) + 1;
          ok('P3 appartenance : réponse = le point sur la demi-droite (produit en croix et paramètre t ≥ 0)', q.answer === c.id, t);
          ok('P3 appartenance : sol = ce point, sans repère', same(q.sol, { points: [{ x: c.x, y: c.y }] }), t);
        }
        expect = id => onRay(a, b, pt(id)) ? null : cr(a, b, pt(id)) === 0 ? 'behind-origin' : 'not-aligned';
      }
      ok('exactement une bonne réponse', ids.filter(id => expect(id) === null).length === 1 && expect(q.answer) === null, t);
    } else {
      sub = 'touch';
      ids = fo.map(o => o.id);
      const m = /^Touche la demi-droite d’origine ([A-Z]) passant par ([A-Z])\.$/.exec(q.prompt);
      ok('P4 : énoncé « Touche la demi-droite d’origine C passant par E. »', !!m, t);
      if (!m) return null;
      const C = pt(m[1]), E = pt(m[2]);
      ok('P4 : C et E sont deux points de la figure', !!C && !!E && C !== E, t);
      if (!C || !E) return null;
      ok('P4 : 4 ou 5 points, 3 ou 4 objets dont au moins 3 demi-droites', fp.length >= 4 && fp.length <= 5 && fo.length >= 3 && fo.length <= 4 && fo.filter(o => o.kind === 'ray').length >= 3, t);
      /* deux demi-droites de même origine, ou qui passent toutes deux par E : au moins 15° entre leurs directions (cos² 15° = 0,933) */
      const rays = fo.filter(o => o.kind === 'ray'), vec = o => ({ x: pt(o.b).x - pt(o.a).x, y: pt(o.b).y - pt(o.a).y });
      ok('P4 : deux demi-droites de même origine ou de même passage sont séparées d’au moins 15°', rays.every((r1, i) => rays.every((r2, j) => {
        if (i >= j || !(r1.a === r2.a || (onRay(pt(r1.a), pt(r1.b), E) && onRay(pt(r2.a), pt(r2.b), E)))) return true;
        const v = vec(r1), w = vec(r2), dot = v.x * w.x + v.y * w.y;
        return dot <= 0 || 1000 * dot * dot <= 933 * (v.x * v.x + v.y * v.y) * (w.x * w.x + w.y * w.y);
      })), t);
      let triple = false;
      for (let i = 0; i < fp.length; i++) for (let j = i + 1; j < fp.length; j++) for (let k = j + 1; k < fp.length; k++) if (cr(fp[i], fp[j], fp[k]) === 0) triple = true;
      ok('P4 : aucun triple de points alignés', !triple, t);
      const hits = fo.filter(o => o.kind === 'ray' && o.a === m[1] && onRay(pt(o.a), pt(o.b), E));
      ok('P4 : exactement un objet satisfait la consigne (recompté)', hits.length === 1 && q.answer === hits[0].id, t + ' hits=' + hits.length);
      expect = id => {
        const o = fo.find(x => x.id === id);
        if (o.kind === 'ray' && o.a === m[1] && onRay(pt(o.a), pt(o.b), E)) return null;
        if (o.kind === 'line') return 'line-for-ray';
        if (o.kind === 'segment') return 'segment-for-ray';
        if (o.a === m[1]) return 'wrong-through';
        return onRay(pt(o.a), pt(o.b), E) ? 'wrong-origin' : 'wrong-object';
      };
      const others = fo.filter(o => o.id !== q.answer);
      acc.trap += others.some(o => o.kind === 'ray' && (o.a === m[1] || onRay(pt(o.a), pt(o.b), E))) ? 1 : 0;
      acc.np[fp.length] = (acc.np[fp.length] || 0) + 1; acc.no[fo.length] = (acc.no[fo.length] || 0) + 1;
      acc.line += others.some(o => o.kind === 'line') ? 1 : 0; acc.seg += others.some(o => o.kind === 'segment') ? 1 : 0;
      acc.ai[fo.findIndex(o => o.id === q.answer)] = (acc.ai[fo.findIndex(o => o.id === q.answer)] || 0) + 1;
      ok('P4 : sol = l’objet attendu', same(q.sol, { objs: [q.answer] }), t);
    }
    /* checkQ : chaque réponse possible donne le code attendu ; alt est exact et complet */
    try {
      const truth = p <= 2 ? fo[0].kind : null;
      const good = checkQ(q, q.answer); ok('checkQ : bonne réponse → ok', good && good.ok === true && Object.keys(good).length === 1, t);
      for (const id of ids) {
        const want = expect(id), got = checkQ(q, id);
        if (want === null) { ok('checkQ : la bonne réponse est ok', got.ok === true, t); continue; }
        ok('checkQ : code attendu pour une réponse fausse', got && got.ok === false && got.code === want && got.msg === GEO_MSG[want], t + ' resp=' + id + ' want=' + want + ' got=' + JSON.stringify(got));
        codesSeen.add(want); msgOk(got.msg, t, truth);
      }
      const altIds = [];
      for (const code of Object.keys(q.alt)) {
        ok('alt : code connu avec message', DDS_CODES.includes(code) && typeof GEO_MSG[code] === 'string', t + ' ' + code);
        ok('alt : tableau d’ids non vide, jamais la bonne réponse, tous du code attendu', Array.isArray(q.alt[code]) && q.alt[code].length > 0 && q.alt[code].every(id => ids.includes(id) && id !== q.answer && expect(id) === code), t + ' ' + code);
        altIds.push(...(q.alt[code] || []));
      }
      ok('alt : couvre toutes les mauvaises réponses, une seule fois', altIds.length === ids.length - 1 && new Set(altIds).size === altIds.length, t);
      /* réponses mal formées ou hors choix : RangeError */
      ok('checkQ : réponse hors choix ou mal formée → RangeError', ['zz', '', 'o99', null, undefined, 3, {}, [], { x: 1, y: 2 }, true].every(r => rangeErr(() => checkQ(q, r))), t);
    } catch (e) { bad('checkQ : exception inattendue', t + ' ' + e.message); }
    return { q, sub };
  }

  const rngs = { 'rng 0': () => 0, 'rng 0,999999': () => 0.999999, 'rng constant 0,5': () => 0.5, 'rng 1': () => 1, 'rng NaN': () => NaN };
  const stats = {};
  for (let p = 1; p <= 4; p++) {
    const acc = { kind: {}, pos: {}, cas: {}, np: {}, no: {}, ai: {}, trap: 0, line: 0, seg: 0, sub: {} }, seen = new Set(), rng = lcg(7500 + p);
    let fallbackHits = 0; const fb = JSON.stringify(geoFallback('dds', p));
    const n = p === 4 ? N4 : N;
    for (let i = 0; i < n; i++) {
      const q = genQ('dds', p, rng), r = verifyQ(q, p, 'P' + p + ' tirage ' + i, acc); if (!r) continue;
      seen.add(JSON.stringify(q)); acc.sub[r.sub] = (acc.sub[r.sub] || 0) + 1;
      if (JSON.stringify(q) === fb) fallbackHits++;
    }
    stats[p] = acc;
    const sh = (o, k) => (o[k] || 0);
    ok('P' + p + ' : le repli n’est (presque) jamais utilisé', fallbackHits <= Math.max(1, n / 100), fallbackHits);
    ok('P' + p + ' : questions variées', seen.size >= n * 0.6, seen.size);
    if (p === 1) ok('P1 : les trois objets, au moins 25 % chacun', ['line', 'ray', 'segment'].every(k => sh(acc.kind, k) >= N * 0.25), JSON.stringify(acc.kind));
    if (p === 2) {
      ok('P2 : les trois objets, au moins 25 % chacun', ['line', 'ray', 'segment'].every(k => sh(acc.kind, k) >= N * 0.25), JSON.stringify(acc.kind));
      ok('P2 : la bonne notation occupe chaque position, au moins 20 %', [0, 1, 2].every(k => sh(acc.pos, k) >= N * 0.2), JSON.stringify(acc.pos));
    }
    if (p === 3) {
      ok('P3 : choix de notation et appartenance, au moins 30 % chacun', sh(acc.sub, 'ray') >= N * 0.3 && sh(acc.sub, 'member') >= N * 0.3, JSON.stringify(acc.sub));
      ok('P3 : bonne notation à chaque position (4 choix), au moins 15 % des questions de notation', [0, 1, 2, 3].every(k => sh(acc.pos, k) >= sh(acc.sub, 'ray') * 0.15), JSON.stringify(acc.pos));
      const mem = sh(acc.sub, 'member');
      ok('P3 appartenance : le bon point est tantôt entre A et B, tantôt au-delà de B (au moins 30 % chacun)', ['between', 'beyond'].every(k => sh(acc.cas, k) >= mem * 0.3), JSON.stringify(acc.cas));
    }
    if (p === 4) {
      ok('P4 : 4 et 5 points, au moins 25 % chacun', sh(acc.np, 4) >= n * 0.25 && sh(acc.np, 5) >= n * 0.25, JSON.stringify(acc.np));
      ok('P4 : 3 et 4 objets, au moins 25 % chacun, jamais 2', [3, 4].every(k => sh(acc.no, k) >= n * 0.25) && !acc.no[2], JSON.stringify(acc.no));
      ok('P4 : au moins un piège (même origine ou même point de passage) dans 90 % des figures', acc.trap >= n * 0.9, acc.trap);
      ok('P4 : droites et segments présents parmi les leurres (au moins 5 %)', acc.line >= n * 0.05 && acc.seg >= n * 0.05, acc.line + '/' + acc.seg);
      ok('P4 : la bonne demi-droite n’est pas toujours au même rang', Object.keys(acc.ai).length >= 2 && Object.values(acc.ai).every(v => v < n * 0.9), JSON.stringify(acc.ai));
    }
    /* rng dégénérés : toujours valides et déterministes (3 itérations suffisent : le rng est sans état) */
    for (const [name, r] of Object.entries(rngs)) {
      let first = null;
      for (let i = 0; i < 3; i++) { const q = genQ('dds', p, r); verifyQ(q, p, 'P' + p + ' ' + name, { kind: {}, pos: {}, cas: {}, np: {}, no: {}, ai: {}, trap: 0, line: 0, seg: 0, sub: {} }); const j = JSON.stringify(q); if (first === null) first = j; else if (j !== first) { bad('rng dégénéré : tirage déterministe', name); break; } }
    }
    const A = [], B = [], r1 = lcg(199 + p), r2 = lcg(199 + p);
    for (let i = 0; i < 40; i++) { A.push(genQ('dds', p, r1)); B.push(genQ('dds', p, r2)); }
    ok('même graine → mêmes questions', same(A, B));
    verifyQ(genQ('dds', p), p, 'P' + p + ' rng par défaut', { kind: {}, pos: {}, cas: {}, np: {}, no: {}, ai: {}, trap: 0, line: 0, seg: 0, sub: {} });
    /* repli déterministe et valide */
    const f1 = geoFallback('dds', p); verifyQ(f1, p, 'P' + p + ' repli', { kind: {}, pos: {}, cas: {}, np: {}, no: {}, ai: {}, trap: 0, line: 0, seg: 0, sub: {} });
    ok('repli déterministe', same(f1, geoFallback('dds', p)));
  }
  ok('les quatre codes exigés existent dans GEO_MSG', REQUIRED.every(c => typeof GEO_MSG[c] === 'string' && GEO_MSG[c]));
  ok('chaque code d’erreur recalculé a été observé (au moins une fois)', ['ray-origin-swapped', 'line-for-ray', 'segment-for-line', 'not-aligned', 'behind-origin', 'ray-other-point', 'wrong-origin', 'wrong-through', 'segment-for-ray', 'ray-for-line', 'line-for-segment', 'ray-for-segment'].every(c => codesSeen.has(c)), [...codesSeen].join());
  for (const c of DDS_CODES) { ok('GEO_MSG : ' + c + ' défini', typeof GEO_MSG[c] === 'string' && GEO_MSG[c].length > 0, c); const m = /^(line|ray|segment)-for-(line|ray|segment)$/.exec(c); msgOk(GEO_MSG[c], 'GEO_MSG ' + c, m ? m[2] : null); }
  ok('geoFallback(dds, palier invalide) → RangeError', [0, 5, 1.5, NaN, '1', null].every(p => rangeErr(() => geoFallback('dds', p))));
  ok('genQ(dds, palier invalide) → RangeError', [0, 5, -1, 1.5, NaN, '1', null, undefined].every(p => rangeErr(() => genQ('dds', p, lcg(1)))));
  ok('les ids des objets sont uniques et sans réponse : question pts inchangée', genQ('pts', 1, lcg(3)).mode === 'tap-point');

  /* ---- figCheck : les contrôles d'objets, sur des figures écrites à la main ---- */
  const P = (id, x, y, lx, ly) => ({ id, x, y, label: id, lx, ly });
  const O = (id, kind, a, b) => ({ id, kind, a, b, name: '' });
  const FV = (points, objs) => ({ grid: null, view: { ...VIEW }, points, objs, marks: [] });
  const probs = f => { try { return figCheck(f).problems; } catch (e) { return ['exception ' + e.message]; } };
  const fok = f => probs(f).length === 0;
  const has = (f, re) => probs(f).some(s => re.test(s));
  const A2 = [P('A', 3, 2, 1, 1), P('B', 8, 2, 1, 1)];
  ok('figCheck : droite horizontale, étiquettes au-dessus, valide', fok(FV(A2, [O('o1', 'line', 'A', 'B')])));
  ok('figCheck : étiquette posée sur le trait refusée', has(FV([P('A', 3, 2, 1, 0), P('B', 8, 2, 1, 1)], [O('o1', 'line', 'A', 'B')]), /objet/));
  ok('figCheck : droite oblique, étiquette dans l’axe du trait refusée, de l’autre côté refusée aussi, perpendiculaire acceptée', has(FV([P('A', 3, 2, 1, 1), P('B', 6, 5, 1, -1)], [O('o1', 'line', 'A', 'B')]), /objet/) && has(FV([P('A', 3, 2, -1, -1), P('B', 6, 5, 1, -1)], [O('o1', 'line', 'A', 'B')]), /objet/) && fok(FV([P('A', 3, 2, 1, -1), P('B', 6, 5, -1, 1)], [O('o1', 'line', 'A', 'B')])));
  ok('figCheck : un segment ne s’étend pas au-delà de ses extrémités', fok(FV([P('A', 3, 2, -1, 0), P('B', 8, 2, 1, 0)], [O('o1', 'segment', 'A', 'B')])) && has(FV([P('A', 3, 2, 1, 0), P('B', 8, 2, 1, 0)], [O('o1', 'segment', 'A', 'B')]), /objet/));
  ok('figCheck : une demi-droite ne s’étend pas derrière son origine, mais bien au-delà de l’autre point', fok(FV([P('A', 5, 4, -1, 0), P('B', 8, 4, 0, 1)], [O('o1', 'ray', 'A', 'B')])) && has(FV([P('A', 5, 4, 1, 1), P('B', 8, 4, 1, 0)], [O('o1', 'ray', 'A', 'B')]), /objet/) && has(FV([P('A', 5, 4, 0, 1), P('B', 8, 4, 1, 0)], [O('o1', 'ray', 'A', 'B')]), /objet/) && has(FV([P('A', 5, 4, -1, 0), P('B', 8, 4, 0, 1)], [O('o1', 'line', 'A', 'B')]), /objet/));
  /* d = (4 ; 3) : un point à exactement une unité de la droite (produit en croix 5, |AB|² = 25) a une étiquette en diagonale qui touche le trait */
  const Q = (lx, ly) => FV([P('A', 2, 2, -1, 1), P('B', 6, 5, 1, -1), P('C', 3, 4, lx, ly)], [O('o1', 'line', 'A', 'B')]);
  ok('figCheck : l’étiquette d’un point qui frôle un objet ne peut pas le toucher', has(Q(1, -1), /objet/) && fok(Q(-1, 1)) && fok(Q(0, 1)) && !has(Q(1, -1), /trop près/));
  const S = (kind, c) => FV([P('A', 2, 2, 1, -1), P('B', 8, 4, -1, 1), P('C', c[0], c[1], 1, 1)], [O('o1', kind, 'A', 'B')]);
  ok('figCheck : un point à moins d’une unité d’un objet qui ne le porte pas refusé (0,95 refusé, 1,26 accepté, sur la droite accepté)', has(S('line', [5, 4]), /trop près/) && !has(S('line', [4, 4]), /trop près/) && !has(S('line', [5, 3]), /trop près/) && has(S('segment', [5, 4]), /trop près/));
  ok('figCheck : la distance minimale ne s’applique pas au-delà de l’extrémité d’un segment ni derrière l’origine d’une demi-droite', !has(S('segment', [9, 5]), /trop près/) && !has(S('ray', [1, 2]), /trop près/) && has(S('line', [1, 2]), /trop près/) && has(S('line', [9, 5]), /trop près/) && has(S('ray', [9, 5]), /trop près/));
  ok('figCheck : deux objets confondus refusés (même droite qui se recouvre), côte à côte acceptés', has(FV(A2, [O('o1', 'line', 'A', 'B'), O('o2', 'segment', 'A', 'B')]), /confondus/) && has(FV(A2, [O('o1', 'ray', 'A', 'B'), O('o2', 'ray', 'B', 'A')]), /confondus/) && has(FV(A2, [O('o1', 'segment', 'A', 'B'), O('o2', 'segment', 'B', 'A')]), /confondus/));
  const L4 = [P('A', 2, 2, 1, 1), P('B', 4, 2, 1, 1), P('C', 8, 2, 1, 1), P('D', 10, 2, 1, 1)];
  ok('figCheck : objets alignés mais sans recouvrement acceptés (segments disjoints, demi-droites opposées, segments qui se touchent)', fok(FV(L4, [O('o1', 'segment', 'A', 'B'), O('o2', 'segment', 'C', 'D')])) && fok(FV(L4, [O('o1', 'ray', 'B', 'A'), O('o2', 'ray', 'C', 'D')])) && fok(FV(L4.slice(0, 3), [O('o1', 'segment', 'A', 'B'), O('o2', 'segment', 'B', 'C')])) && has(FV(L4, [O('o1', 'ray', 'A', 'B'), O('o2', 'ray', 'C', 'D')]), /confondus/));
  ok('figCheck : identifiant d’objet en double refusé', fok(FV(A2, [O('o1', 'line', 'A', 'B'), O('o1', 'line', 'A', 'B')])) === false);
  ok('figCheck : vue absente ou mal formée', fok({ grid: null, points: A2, objs: [], marks: [] }) && !fok({ ...FV(A2, []), view: { xmin: 3, xmax: 3, ymin: 0, ymax: 8 } }) && !fok({ ...FV(A2, []), view: 'x' }));
  ok('figCheck : point hors de la vue refusé, étiquette hors de la vue refusée', !fok(FV([P('A', 13, 2, -1, 1)], [])) && !fok(FV([P('A', 5, -1, 1, 1)], [])) && !fok(FV([P('A', 0, 4, -1, 1)], [])) && fok(FV([P('A', 0, 4, 1, 1)], [])));
  ok('figCheck : sans point ni objet dans la vue', fok(FV([], [])));
  return { fails, stats };
}

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const src = fs.readFileSync(dir + 'geo.js', 'utf8');
  const code = src.split('/* ---------- État')[0].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('geo.js : toujours pur (ni DOM, ni db, ni stockage)', !/\b(document|window|localStorage|sessionStorage|navigator|db)\b/.test(code) && (code.match(/Math\.random/g) || []).length <= 1);
  check('dds est disponible : GEO_LIVE (les 5 ateliers depuis 3.45)', same(T.GEO_LIVE, ['pts', 'dds', 'par', 'bis', 'pla']));

  const t0 = Date.now();
  let real;
  try { real = suite(T, 1000, 5000); } catch (e) { check('batterie sur le vrai moteur : pas d’exception', false, e.stack); }
  if (real) {
    check('batterie sur le vrai moteur : aucune propriété violée', real.fails.size === 0, [...real.fails].map(([k, v]) => k + ' [' + v + ']').slice(0, 4).join(' | '));
    for (const [n, v] of real.fails) check('propriété : ' + n, false, v);
    const s = real.stats; console.log('  stats P3 :', JSON.stringify({ sub: s[3].sub, cas: s[3].cas }), ' P4 :', JSON.stringify({ np: s[4].np, no: s[4].no, trap: s[4].trap, line: s[4].line, seg: s[4].seg, ai: s[4].ai }));
    console.log('  batterie réelle : ' + (Date.now() - t0) + ' ms');
  }

  /* ---- mutations : chaque copie mutée doit faire échouer la batterie ---- */
  const load = text => vm.runInNewContext(text + '\n;({genQ,checkQ,figCheck,GEO_MSG,geoFallback})', {});
  const mutants = [
    ['équivalence de notations non filtrée ((AB) ≠ (BA) pour le filtre)', "[m[2], m[3]].sort().join('')", "[m[2], m[3]].join('')"],
    ['P4 : l’angle minimal entre demi-droites n’est plus contrôlé', 'dot <= 0 || 1000 * dot * dot <= 933', 'true || 1000 * dot * dot <= 933'],
    ['P4 : les triples de points alignés ne sont plus détectés', 'if (geoCross(pts[i], pts[j], pts[k]) === 0)', 'if (false)'],
    ['[AB) / [BA) inversés dans la correction', "answer: geoNot('ray', spec.pts[0].l, spec.pts[1].l)", "answer: geoNot('ray', spec.pts[1].l, spec.pts[0].l)"],
    ['appartenance : demi-droite inversée (t ≤ 0 au lieu de t ≥ 0)', 't >= 0 && (kind === \'ray\'', 't <= 0 && (kind === \'ray\''],
    ['checkQ valide tout choix', 'if (resp === q.answer) return { ok: true };', 'if (true) return { ok: true };'],
    ['checkQ ne lève plus RangeError pour un id inconnu', "if (typeof resp !== 'string' || !ids.includes(resp)) throw", "if (typeof resp !== 'string') throw"],
    ['codes de confusion inversés (X-for-T devient T-for-X)', "alt[k + '-for-' + kind] = [k]", "alt[kind + '-for-' + k] = [k]"],
    ['P4 : origine et point de passage inversés dans la consigne', "'Touche la demi-droite d’origine ' + spec.from + ' passant par ' + spec.through", "'Touche la demi-droite d’origine ' + spec.through + ' passant par ' + spec.from"],
    ['figCheck ne voit plus les objets confondus', 'if (geoConfounded(u, v))', 'if (false)'],
    ['figCheck ne voit plus un point trop près d’un objet', 'geoTooClose(u.kind, u.A, u.B, P))', 'false)'],
    ['figCheck ne voit plus une étiquette sur un trait', "if (geoObjs(fig).some(u => geoStrokeHits(box, u)))", 'if (false)']
  ];
  for (const [name, from, to] of mutants) {
    const n = src.split(from).length - 1;
    if (n !== 1) { check('mutation « ' + name + ' » : ancre trouvée une fois', false, n + ' occurrence(s)'); continue; }
    let detected = false, why = '';
    try { const r = suite(load(src.replace(from, to)), 250); detected = r.fails.size > 0; why = [...r.fails.keys()].slice(0, 2).join(' / '); }
    catch (e) { detected = true; why = 'exception ' + e.message; }
    check('mutation détectée : ' + name, detected, 'la batterie passe malgré la mutation');
    if (detected) console.log('    ->', why);
  }

  /* ---- contrôle « étiquette sur un point » : inatteignable avec les constantes réelles, testé avec des constantes factices ---- */
  const geoL = 'const GEO_L = { off: 45, half: 25, mark: 15,';
  check('ancre GEO_L trouvée une fois', src.split(geoL).length === 2);
  if (src.split(geoL).length === 2) {
    const big = src.replace(geoL, 'const GEO_L = { off: 100, half: 50, mark: 15,'), pf = f => load(big).figCheck(f).problems;
    const f = { grid: null, view: { ...VIEW }, points: [{ id: 'A', x: 3, y: 2, label: 'A', lx: 1, ly: 0 }, { id: 'B', x: 4, y: 2, label: 'B', lx: 0, ly: 1 }], objs: [], marks: [] };
    check('constantes factices : étiquette posée sur un autre point refusée', pf(f).some(s => /sur un point/.test(s)), JSON.stringify(pf(f)));
    const noPt = big.replace("if (fig.points.some(o => geoOverlap(box, geoMarker(o)))) return 'étiquette sur un point';", '');
    check('mutation : contrôle « étiquette sur un point » retiré → la figure factice passe', noPt !== big && load(noPt).figCheck(f).problems.every(s => !/sur un point/.test(s)));
  }

  /* ---- chemin d'échec : 50 tentatives au plus, puis repli déterministe du bon palier (famille dds) ---- */
  const hook = "if (figCheck(q.fig).ok &&";
  check('ancre du test d’échec forcé trouvée une fois', src.split(hook).length === 2);
  for (let p = 1; p <= 4; p++) {
    const ctx = {}; vm.createContext(ctx);
    vm.runInContext(src.replace(hook, "if ((globalThis.__calls = (globalThis.__calls || 0) + 1) < 0 && figCheck(q.fig).ok &&"), ctx);
    const gq = vm.runInContext('genQ', ctx), gf = vm.runInContext('geoFallback', ctx);
    const q = gq('dds', p, lcg(5 + p)), calls = ctx.__calls;
    check('dds P' + p + ' : générateur toujours rejeté → genQ renvoie le repli du palier', same(q, gf('dds', p)) && same(q, T.geoFallback('dds', p)) && q.p === p && q.family === 'dds', JSON.stringify(q).slice(0, 120));
    check('dds P' + p + ' : la boucle est bornée (50 tentatives exactement)', calls === 50, calls);
    check('dds P' + p + ' : le repli passe figCheck et checkQ(answer)', T.figCheck(q.fig).ok && T.checkQ(q, q.answer).ok === true);
  }
  done();
})();
