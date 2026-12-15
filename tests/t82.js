/* Atelier de géométrie, lot 2 (3.43) : rendu SVG des figures `par` (droites étiquetées, angle droit, parallélisme) et `bis` (angle, rayons, arcs, hachures, mesures),
   résolution d'un toucher sur droites obliques et sur rayons, et gel du rendu de pts/dds.
   Tous les attendus (positions, angles, distances, recouvrements) sont recalculés ici à partir de la figure, indépendamment de geofig.js.
   La batterie `suite(api, qs)` ne dépend que de figSvg / figHit / figTouch / figLayout : elle tourne sur le vrai code puis sur des copies mutées de geofig.js (contexte vm), qui doivent toutes échouer.
   Convention du produit : la solution se demande par `ui.reveal` (comme au lot 1), jamais par un champ de la figure. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const { JSDOM } = require('jsdom');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const dom = new JSDOM('<!doctype html><p>'); const DP = new dom.window.DOMParser(), XS = new dom.window.XMLSerializer();
const parse = s => { const d = DP.parseFromString(s, 'image/svg+xml'); return d.querySelector('parsererror') || d.documentElement.nodeName !== 'svg' ? null : d; };
const ser = n => XS.serializeToString(n);
const all = (d, sel) => [...d.querySelectorAll(sel)];
const J = x => JSON.stringify(x);
const num = e => Number(e);
const nums = s => (String(s).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
const sansSol = d => { const c = DP.parseFromString(ser(d), 'image/svg+xml'); all(c, '[class~="gfig-sol"]').forEach(e => e.remove()); return ser(c); };
const hyp = Math.hypot, RAD = Math.PI / 180;
const ovl = (a, b, m) => { m = m || 0; return a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m; }; // rectangles [x0, y0, x1, y1]
const near = (a, b, e) => Math.abs(a - b) <= e;
const angDiff = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/* texte dessiné : cadre estimé (0,62 em par caractère, centré verticalement : tous nos textes sont en dominant-baseline central) */
const textBox = e => {
  const fs = num(e.getAttribute('font-size')), t = e.textContent, w = t.length * .55 * fs, x = num(e.getAttribute('x')), y = num(e.getAttribute('y')), an = e.getAttribute('text-anchor') || 'start';
  const x0 = an === 'middle' ? x - w / 2 : an === 'end' ? x - w : x; return [x0, y - fs / 2, x0 + w, y + fs / 2];
};
/* repère du SVG : le cadre donne l'origine et l'échelle (rect.gfig-frame), le repère de la figure (grid ou view) le reste */
const mapOf = (d, fig) => {
  const fr = d.querySelector('rect.gfig-frame'); if (!fr) return null;
  const v = fig.grid || fig.view, ox = num(fr.getAttribute('x')), oy = num(fr.getAttribute('y')), pw = num(fr.getAttribute('width')), ph = num(fr.getAttribute('height')), u = pw / (v.xmax - v.xmin);
  return { ox, oy, pw, ph, u, v, P: (x, y) => ({ x: ox + (x - v.xmin) * u, y: oy + (v.ymax - y) * u }) };
};
const linesOf = fig => fig.objs.map(o => { const a = fig.points.find(p => p.id === o.a), b = fig.points.find(p => p.id === o.b); return { id: o.id, tag: o.tag, tagEnd: o.tagEnd, a, b, dx: b.x - a.x, dy: b.y - a.y }; });
const clipT = (l, g) => { let lo = -Infinity, hi = Infinity; for (const [a0, dd, mn, mx] of [[l.a.x, l.dx, g.xmin, g.xmax], [l.a.y, l.dy, g.ymin, g.ymax]]) { if (dd === 0) continue; const t1 = (mn - a0) / dd, t2 = (mx - a0) / dd; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); } return [lo, hi]; };
const ptSegDist = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0; return hyp(p.x - a.x - t * dx, p.y - a.y - t * dy); };
const ptLineDist = (p, a, b) => Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / hyp(b.x - a.x, b.y - a.y);
const segRect = (a, b, r) => { // le segment [a b] rencontre-t-il le rectangle r ? (Liang-Barsky)
  let t0 = 0, t1 = 1; const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - r[0]], [dx, r[2] - a.x], [-dy, a.y - r[1]], [dy, r[3] - a.y]]) { if (p === 0) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
  return true;
};
/* centre d'un arc « M p1 A r r 0 0 0 p2 » (grand arc 0, sens trigonométrique à l'écran) en repère direct (y vers le haut) */
const arcCenter = (q1, q2, r) => {
  const mx = (q1.x + q2.x) / 2, my = (q1.y + q2.y) / 2, cx = q2.x - q1.x, cy = q2.y - q1.y, ch = hyp(cx, cy), h2 = r * r - ch * ch / 4; if (h2 < -1e-6) return null;
  const h = Math.sqrt(Math.max(0, h2)), nx = -cy / ch, ny = cx / ch;
  for (const s of [1, -1]) { const c = { x: mx + s * h * nx, y: my + s * h * ny }; if ((q1.x - c.x) * (q2.y - c.y) - (q1.y - c.y) * (q2.x - c.x) > 0) return c; }
  return null;
};

/* toucher de référence : distance exacte au trait, zone 22 px, écart d'ambiguïté 1,5 px, marqueur partagé 14 px (points visibles seulement) */
const refDist = (kind, A, B, P) => {
  const vx = B.x - A.x, vy = B.y - A.y, wx = P.x - A.x, wy = P.y - A.y, dot = vx * wx + vy * wy, l2 = vx * vx + vy * vy, perp = Math.abs(vx * wy - vy * wx) / Math.sqrt(l2);
  if (kind === 'line') return perp; if (dot <= 0) return hyp(wx, wy); if (kind === 'ray') return perp; return dot >= l2 ? hyp(P.x - B.x, P.y - B.y) : perp;
};
const refHit = (targets, shared, x, y, ppu) => { // targets : [{ id, kind, A, B }], shared : [{x, y}] marqueurs partagés
  if (shared.some(p => hyp(p.x - x, p.y - y) * ppu <= 14)) return {};
  const c = targets.map(t => ({ id: t.id, d: refDist(t.kind, t.A, t.B, { x, y }) * ppu })).filter(e => e.d <= 22).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  return c.length && (c.length === 1 || c[1].d - c[0].d >= 1.5) ? { obj: c[0].id } : {};
};
const targetsOf = fig => {
  if (fig.angles) { const an = fig.angles[0], O = fig.points.find(p => p.id === an.o); return { t: an.rays.map(r => ({ id: r.id, kind: 'segment', A: O, B: { x: O.x + 4.6 * Math.cos(r.deg * RAD), y: O.y + 4.6 * Math.sin(r.deg * RAD) } })), sh: [O] }; }
  const use = new Map(); fig.objs.forEach(o => [o.a, o.b].forEach(i => use.set(i, (use.get(i) || 0) + 1)));
  return { t: fig.objs.map(o => ({ id: o.id, kind: o.kind, A: fig.points.find(p => p.id === o.a), B: fig.points.find(p => p.id === o.b) })), sh: [...use].filter(([i, n]) => n >= 2).map(([i]) => fig.points.find(p => p.id === i)).filter(p => !p.hidden) };
};

(async () => {
  const h = make(); await h.wait(60); const T = h.t;
  const rangeQs = (fam, p, n, seed) => { const rng = lcg(seed + p * 7919 + fam.length * 31), out = []; for (let i = 0; i < n; i++) out.push(T.genQ(fam, p, rng)); return out; };
  const FAMP = ['par', 'bis'].flatMap(f => [1, 2, 3, 4].map(p => [f, p]));
  const sigOf = q => { const f = q.fig, an = f.angles && f.angles[0]; return [q.family, q.p, q.mode, (f.marks || []).map(m => m.kind).sort().join('+'), an ? an.marks.map(m => m.kind + (m.n || '')).sort().join('+') : '', f.objs.length, an ? an.rays.length : '', f.objs.some(o => o.tag) ? 't' : '', f.points.filter(p => !p.hidden).length].join('|'); };

  /* ---------- batterie : ne dépend que de api.figSvg / figHit / figTouch / figLayout ---------- */
  const NAMES = [
    'SVG bien formé (XML), role=img, aria-label, viewBox ≤ 390 (aussi à width 999)',
    'tout dans le viewBox (primitives, textes, arcs) à 358 et à 390',
    'une zone tactile ≥ 44 par objet et un objet dessiné par identifiant',
    'attributs : liste blanche (aucun data-*, title, id ni aria-* hors contexte)',
    'aria-label : contexte seulement (noms triés, aucun chiffre, aucune relation)',
    'aucune fuite : relation, réponse, alt, sol, ancrage caché, mesure cherchée absents du SVG',
    'points cachés (hidden) jamais dessinés ni sérialisés ; un marqueur par point visible',
    'identifiants symétriques (la bonne réponse ne se distingue pas dans le DOM)',
    'permutation des points, objets, rayons et marques : SVG identique',
    'pureté (fig gelée, deux appels identiques)',
    'par : droites obliques exactes (le trait passe par les ancrages) et bornées au cadre',
    'par : étiquette (d)/(e)/(f) près de l\'extrémité demandée, hors du cadre, sans chevauchement',
    'par : angle droit = petit carré dont le coin est l\'intersection, côtés le long des deux droites',
    'par : parallélisme = deux chevrons sur chacune des deux droites, même sens, loin des autres droites',
    'bis : sommet O, rayons aux bons angles, étiquettes de rayons à 4,6 unités',
    'bis : arcs centrés sur O entre les bons rayons, rayons distincts si les angles se recouvrent',
    'bis : hachures d\'égalité (n par arc, au milieu de chaque arc)',
    'bis : mesures en degrés = marques `deg`, lisibles et sans chevauchement',
    'bis : angle droit = carré au sommet entre les deux rayons',
    'étiquettes et mesures sans chevauchement entre elles ni avec le sommet',
    'sélection : plus épaisse, halo en pointillés, classe sel, autres objets inchangés',
    'solution : seulement avec ui.reveal, éléments gfig-sol seulement, rien d\'autre ne change',
    'solution : un tracé par objet/rayon à montrer, anneau sur le nœud, mesure trouvée placée sans chevauchement',
    'par : la solution n\'affiche aucune coordonnée (repère sans nombres)',
    'bis solution : les mesures sont dessinées après le tracé de la solution (le halo masque les pointillés)',
    'bis solution : la mesure donnée n\'est pas recouverte par le rayon révélé (angles étroits compris)',
    'bis solution : « ✓ x° » près de l\'arc épais, arc épais distinct de l\'arc d\'égalité',
    'figHit = distance exacte au trait (droites obliques, rayons), indépendant de l\'ordre',
    'figHit : deux droites proches → la plus proche, jamais la mauvaise',
    'figHit bis : près du sommet, le rayon touché est le plus proche (rayons à ≥ 10°)',
    'figTouch = figHit à l\'échelle réelle (SVG réduit ou centré)'
  ];
  const suite = (api, qs, o) => {
    o = o || {}; const R = [], ok = (name, c, extra) => R.push([name, !!c, extra || '']);
    const { figSvg, figHit, figTouch, figLayout } = api;
    const bad = {}, cnt = {};
    let q0 = null;
    const ck = (k, c, extra) => { cnt[k] = (cnt[k] || 0) + 1; if (!c && !bad[k] && process.env.GEO_DBG) require('fs').appendFileSync(process.env.GEO_DBG, k + ' ' + JSON.stringify({ fig: q0.fig, sol: q0.sol }) + '\n'); if (!c && !bad[k]) bad[k] = extra === undefined ? '' : String(extra); if (!c && o.stop) throw new Error('STOP'); }; // o.stop : un mutant est tué dès le premier échec
    const ALLOWED = new Set(['xmlns', 'class', 'role', 'aria-label', 'viewBox', 'data-u', 'data-oid', 'data-obj', 'data-gx', 'data-gy', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'width', 'height', 'points', 'd', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'text-anchor', 'dominant-baseline', 'font-size']);
    const one = ([fam, p, q], idx) => { q0 = q;
      const heavy = o.heavy || idx % 25 === 0, fig = q.fig, tag = fam + ' P' + p, isAng = !!fig.angles, vis = fig.points.filter(pt => !pt.hidden);
      const s = figSvg(fig), d = parse(s);
      if (!d) { ck(NAMES[0], false, 'XML mal formé ' + tag); return; }
      const root = d.documentElement, vb = (root.getAttribute('viewBox') || '').split(' ').map(Number), aria = root.getAttribute('aria-label') || '', W = vb[2], H = vb[3];
      ck(NAMES[0], root.getAttribute('role') === 'img' && aria.length > 0 && vb.length === 4 && W > 0 && W <= 390 && H > 0 && Number(/viewBox="0 0 ([\d.]+)/.exec(figSvg(fig, { width: 999 }))[1]) <= 390, tag + ' ' + vb.join());
      const M = mapOf(d, fig); ck('repère : cadre dessiné', !!M, tag); if (!M) return;
      const u = num(root.getAttribute('data-u')); ck('échelle : data-u = largeur du repère / unités', near(u, M.u, .02), tag + ' ' + u + ' ' + M.u);
      /* tout reste dans le viewBox */
      const inBox = (x, y, m) => x >= -.01 + (m || 0) && x <= W + .01 - (m || 0) && y >= -.01 + (m || 0) && y <= H + .01 - (m || 0);
      const outside = [];
      all(d, 'line, circle, polygon, path, text, rect').forEach(e => {
        const cls = e.getAttribute('class') || ''; if (/gfig-hit/.test(cls)) { if (e.tagName === 'line' && !inBox(num(e.getAttribute('x1')), num(e.getAttribute('y1'))) ) outside.push(cls); return; }
        if (e.tagName === 'text') { const b = textBox(e); if (!inBox(b[0], b[1], 1) || !inBox(b[2], b[3], 1)) outside.push(cls + ' ' + e.textContent + ' ' + b.map(Math.round)); return; }
        let pts = [];
        if (e.tagName === 'line') pts = [[e.getAttribute('x1'), e.getAttribute('y1')], [e.getAttribute('x2'), e.getAttribute('y2')]];
        else if (e.tagName === 'circle') { const r = num(e.getAttribute('r')); pts = [[num(e.getAttribute('cx')) - r, num(e.getAttribute('cy')) - r], [num(e.getAttribute('cx')) + r, num(e.getAttribute('cy')) + r]]; }
        else if (e.tagName === 'rect') pts = [[e.getAttribute('x'), e.getAttribute('y')], [num(e.getAttribute('x')) + num(e.getAttribute('width')), num(e.getAttribute('y')) + num(e.getAttribute('height'))]];
        else if (e.tagName === 'polygon') { const n = nums(e.getAttribute('points')); for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]); }
        else if (e.tagName === 'path') { const dd = e.getAttribute('d') || ''; if (/A/.test(dd)) { const n = nums(dd); pts = [[n[0], n[1]], [n[7], n[8]]]; } else { const n = nums(dd); for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]); } }
        if (pts.some(([x, y]) => !inBox(num(x), num(y)))) outside.push(cls + ' ' + J(pts));
      });
      ck(NAMES[1], !outside.length && inBox(0, 0), tag + ' ' + outside.slice(0, 2).join(' / '));
      if (heavy) { const s2 = parse(figSvg(fig, { width: 390 })); if (s2) { const W2 = num(s2.documentElement.getAttribute('viewBox').split(' ')[2]), H2 = num(s2.documentElement.getAttribute('viewBox').split(' ')[3]), M2 = mapOf(s2, fig);
          const out2 = all(s2, 'text').filter(e => { const b = textBox(e); return b[0] < 0 || b[1] < 0 || b[2] > W2 || b[3] > H2; });
          ck('tout dans le viewBox à 390 (textes)', !out2.length && W2 <= 390 && !!M2, tag + ' ' + out2.map(e => e.textContent)); } }
      /* zones tactiles et objets */
      const ids = (isAng ? fig.angles[0].rays : fig.objs).map(x => x.id), hz = all(d, '[data-obj]'), og = all(d, '[data-oid]');
      ck(NAMES[2], hz.length === ids.length && ids.every(i => hz.filter(e => e.getAttribute('data-obj') === i).length === 1 && og.filter(e => e.getAttribute('data-oid') === i).length === 1) && hz.every(e => num(e.getAttribute('stroke-width')) >= 44), tag + ' ' + hz.length + '/' + ids.length);
      /* liste blanche d'attributs */
      const strange = []; all(d, '*').forEach(e => [...e.attributes].forEach(a => { if (!ALLOWED.has(a.name)) strange.push(a.name); }));
      ck(NAMES[3], !strange.length && !all(d, 'title, desc, metadata').length && all(d, '[data-oid], [data-obj]').every(e => /^r?o?\d+$/.test(e.getAttribute('data-oid') || e.getAttribute('data-obj'))), tag + ' ' + strange.slice(0, 3).join());
      /* aria-label */
      { const tags = fig.objs.map(x => x.tag).filter(Boolean), nm = vis.map(x => x.label), rl = isAng ? fig.angles[0].rays.map(r => r.label) : [];
        let good = !/\d/.test(aria) && !/parall|perpend|s[ée]cant|concour|bissect|angle droit|°/i.test(aria);
        if (isAng) { const m = /^Angle de sommet O\. Rayons : ([A-E](?:, [A-E])*)\.$/.exec(aria); good = good && !!m && J(m[1].split(', ')) === J([...rl].sort()); }
        else { const m = /^Repère quadrillé sans graduation\.(?: Droites : ((?:\([a-z]\)(?:, )?)+)\.)?(?: Points : ([A-Z](?:, [A-Z])*)\.)?$/.exec(aria);
          good = good && !!m && J(m[1] ? m[1].split(', ') : []) === J([...tags].sort()) && J(m[2] ? m[2].split(', ') : []) === J([...nm].sort()); }
        ck(NAMES[4], good, tag + ' ' + aria); }
      /* fuites */
      if (heavy) {
        const leak = all(d, '*').flatMap(e => [...e.attributes].filter(a => !['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'width', 'height', 'points', 'd', 'viewBox', 'data-u', 'stroke-width', 'stroke-dasharray', 'font-size'].includes(a.name)).map(a => '\u0001' + a.value + '\u0001')
          .concat(e.childNodes.length === 1 && e.firstChild.nodeType === 3 ? ['\u0001' + e.textContent + '\u0001'] : [])).join('');
        const words = /parall|perpend|s[ée]cant|concour|bissect|r[ée]ponse|answer|hidden|\balt\b|\bsol\b|gfig-sol/i;
        let lk = words.test(leak.replace(/gfig-sol[a-z0-9]*/g, '')) ? 'mot interdit' : '';
        const a = q.answer;
        if (typeof a === 'string' && a.length > 1 && !fig.objs.some(x => x.id === a) && !(isAng && fig.angles[0].rays.some(r => r.id === a)) && leak.includes('\u0001' + a + '\u0001')) lk = 'réponse ' + a;
        if (typeof a === 'number' && all(d, 'text').some(t => t.textContent.replace(/[°\s]/g, '') === String(a))) lk = 'mesure cherchée ' + a;
        (q.choices || []).forEach(c => { if (leak.includes(String(c.label)) || leak.includes('\u0001' + c.id + '\u0001')) lk = 'choix ' + c.label; });
        Object.keys(q.alt || {}).forEach(k => { if (k.length > 3 && leak.includes(k)) lk = 'alt ' + k; });
        Object.keys(q.sol || {}).forEach(k => { if (leak.includes('\u0001' + k + '\u0001')) lk = 'sol ' + k; });
        if (fig.points.filter(pt => pt.hidden).some(pt => leak.includes('\u0001' + pt.id + '\u0001') || s.includes('"' + pt.id + '"'))) lk = 'ancrage caché ' + J(fig.points.filter(pt => pt.hidden).map(pt => pt.id));
        if (isAng && fig.angles[0].rays.some(r => leak.includes('\u0001' + r.deg + '\u0001'))) lk = 'deg absolu';
        ck(NAMES[5], !lk, tag + ' ' + lk);
      }
      /* points visibles / cachés */
      { const cs = all(d, 'circle.gfig-pt'), lbl = all(d, 'text.gfig-lbl').map(e => e.textContent), want = vis.map(x => x.label).concat(isAng ? fig.angles[0].rays.map(r => r.label) : []);
        const here = vis.every(pt => cs.some(c => near(num(c.getAttribute('cx')), M.P(pt.x, pt.y).x, .06) && near(num(c.getAttribute('cy')), M.P(pt.x, pt.y).y, .06)));
        ck(NAMES[6], cs.length === vis.length && here && J([...lbl].sort()) === J([...want].sort()) && !fig.points.some(pt => pt.hidden && (s.includes('>' + pt.label + '<') || s.includes('"' + pt.id + '"'))), tag + ' ' + cs.length + '/' + vis.length + ' ' + lbl); }
      /* identifiants symétriques */
      if (heavy && (q.mode === 'tap-object')) ck(NAMES[7], ids.every(i => s.split('"' + i + '"').length - 1 === 2), tag);
      /* permutation */
      if (heavy) {
        const pr = lcg(idx * 31 + p + 5), shuf = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(pr() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
        const f3 = { ...fig, points: shuf(fig.points), objs: shuf(fig.objs), marks: shuf(fig.marks) }, f4 = { ...fig, points: [...fig.points].reverse(), objs: [...fig.objs].reverse(), marks: [...fig.marks].reverse() };
        if (isAng) { const an = fig.angles[0], mk = a => a.map(m => m.arcs ? { ...m, arcs: shuf(m.arcs).map(x => shuf(x)) } : (m.a && m.b ? { ...m, a: m.b, b: m.a } : m)); f3.angles = [{ ...an, rays: shuf(an.rays), marks: shuf(mk(an.marks)), sides: [an.sides[1], an.sides[0]] }]; f4.angles = [{ ...an, rays: [...an.rays].reverse(), marks: [...an.marks].reverse() }]; }
        f3.marks = f3.marks.map(m => m.objs ? { ...m, objs: [m.objs[1], m.objs[0]] } : m.a ? { ...m, a: m.b, b: m.a } : m);
        const ui3 = { sel: ids.slice(0, 2), reveal: q.sol };
        ck(NAMES[8], figSvg(f3) === s && figSvg(f4) === s && figSvg(f3, ui3) === figSvg(fig, ui3) && figSvg(f4, ui3) === figSvg(fig, ui3), tag);
        const f2 = JSON.parse(J(fig)); deepFreeze(f2); const u0 = deepFreeze({ sel: ids.slice(0, 1), reveal: JSON.parse(J(q.sol)) });
        let pure = true; try { pure = figSvg(f2) === s && figSvg(f2, {}) === s && figSvg(f2, undefined) === s && figSvg(f2, u0) === figSvg(f2, u0); } catch (e) { pure = false; }
        ck(NAMES[9], pure && J(f2) === J(fig), tag);
      }
      /* ---- par ---- */
      const ls = isAng ? [] : linesOf(fig), g = fig.grid;
      if (!isAng) {
        const texts = all(d, 'text');
        /* droites exactes */
        let okL = true, why = '';
        ls.forEach(l => {
          const grp = d.querySelector('[data-oid="' + l.id + '"]'), st = grp && grp.querySelector('.gfig-stroke'); if (!st) { okL = false; why = 'trait absent ' + l.id; return; }
          const A = M.P(l.a.x, l.a.y), B = M.P(l.b.x, l.b.y), p1 = { x: num(st.getAttribute('x1')), y: num(st.getAttribute('y1')) }, p2 = { x: num(st.getAttribute('x2')), y: num(st.getAttribute('y2')) };
          if (ptLineDist(p1, A, B) > .15 || ptLineDist(p2, A, B) > .15) { okL = false; why = 'trait hors de la droite ' + l.id; }
          const [lo, hi] = clipT(l, g), E0 = M.P(l.a.x + lo * l.dx, l.a.y + lo * l.dy), E1 = M.P(l.a.x + hi * l.dx, l.a.y + hi * l.dy);
          if (hyp(p1.x - p2.x, p1.y - p2.y) < 20 || !(hyp(p1.x - E0.x, p1.y - E0.y) <= 16 && hyp(p2.x - E1.x, p2.y - E1.y) <= 16 || hyp(p2.x - E0.x, p2.y - E0.y) <= 16 && hyp(p1.x - E1.x, p1.y - E1.y) <= 16)) { okL = false; why = 'trait non prolongé jusqu\'au cadre ' + l.id; }
        });
        ck(NAMES[10], okL && all(d, 'line.gfig-gl').length === (g.xmax - g.xmin + 1) + (g.ymax - g.ymin + 1) && !all(d, 'line.gfig-axis, text.gfig-num, text.gfig-axn').length, tag + ' ' + why);
        /* étiquettes */
        let okT = true, whyT = '';
        const tagTexts = all(d, 'text.gfig-tag'), tl = ls.filter(l => l.tag);
        if (J(tagTexts.map(e => e.textContent).sort()) !== J(tl.map(l => l.tag).sort())) { okT = false; whyT = 'textes ' + tagTexts.map(e => e.textContent) + ' ≠ ' + tl.map(l => l.tag); }
        const frame = [M.ox, M.oy, M.ox + M.pw, M.oy + M.ph], boxes = [];
        tl.forEach(l => {
          const te = tagTexts.find(e => e.textContent === l.tag); if (!te) return;
          const b = textBox(te), [lo, hi] = clipT(l, g), tt = l.tagEnd === 1 ? hi : lo, to = l.tagEnd === 1 ? lo : hi, E = M.P(l.a.x + tt * l.dx, l.a.y + tt * l.dy), Eo = M.P(l.a.x + to * l.dx, l.a.y + to * l.dy);
          const dist = (P, bb) => hyp(Math.max(bb[0] - P.x, 0, P.x - bb[2]), Math.max(bb[1] - P.y, 0, P.y - bb[3]));
          if (ovl(b, frame, -.5)) { okT = false; whyT = 'étiquette dans le cadre ' + l.tag; }
          if (dist(E, b) > .3 * M.u) { okT = false; whyT = 'étiquette loin de l\'extrémité demandée ' + l.tag + ' ' + dist(E, b).toFixed(1); }
          if (!(dist(E, b) < dist(Eo, b))) { okT = false; whyT = 'étiquette du mauvais côté ' + l.tag; }
          const A = M.P(l.a.x, l.a.y), B = M.P(l.b.x, l.b.y);
          boxes.push(b);
          ls.forEach(m => { const A2 = M.P(m.a.x, m.a.y), B2 = M.P(m.b.x, m.b.y), [l2, h2] = clipT(m, g), a2 = M.P(m.a.x + l2 * m.dx, m.a.y + l2 * m.dy), b2 = M.P(m.a.x + h2 * m.dx, m.a.y + h2 * m.dy); if (segRect(a2, b2, [b[0] - .5, b[1] - .5, b[2] + .5, b[3] + .5])) { okT = false; whyT = 'étiquette sur un trait ' + l.tag + ' ' + m.id; } });
        });
        boxes.forEach((b, i) => boxes.forEach((c, j) => { if (i < j && ovl(b, c, 1)) { okT = false; whyT = 'étiquettes qui se chevauchent ' + J([b, c].map(z => z.map(Math.round))); } }));
        ck(NAMES[11], okT, tag + ' ' + whyT);
        /* angle droit */
        { const rs = fig.marks.filter(m => m.kind === 'right'), sq = all(d, 'path.gfig-rt'); let okR = sq.length === rs.length, whyR = okR ? '' : 'carrés ' + sq.length + '/' + rs.length;
          const used = new Set();
          rs.forEach(m => {
            const l1 = ls.find(l => l.id === m.a), l2 = ls.find(l => l.id === m.b), D = l1.dx * l2.dy - l1.dy * l2.dx; if (!D) { okR = false; whyR = 'droites parallèles'; return; }
            const t = ((l2.a.x - l1.a.x) * l2.dy - (l2.a.y - l1.a.y) * l2.dx) / D, I = M.P(l1.a.x + t * l1.dx, l1.a.y + t * l1.dy);
            const k = sq.findIndex((e, i) => !used.has(i) && (() => { const n = nums(e.getAttribute('d')); return n.length === 6 && hyp(n[0] + n[4] - n[2] - I.x, n[1] + n[5] - n[3] - I.y) < .6; })());
            if (k < 0) { okR = false; whyR = 'aucun carré dont le coin est l\'intersection'; return; }
            used.add(k); const n = nums(sq[k].getAttribute('d')), v1 = { x: n[0] - I.x, y: n[1] - I.y }, v2 = { x: n[4] - I.x, y: n[5] - I.y }, n1 = hyp(v1.x, v1.y), n2 = hyp(v2.x, v2.y);
            const par = (v, l) => Math.abs(-v.x * l.dy - v.y * l.dx) / (hyp(v.x, v.y) * hyp(l.dx, l.dy)) < .01; // v en pixels (y vers le bas), l en unités de la figure (y vers le haut) : parallèle à (dx ; −dy)
            const ok1 = par(v1, l1) && par(v2, l2), ok2 = par(v1, l2) && par(v2, l1);
            if (!(ok1 || ok2)) { okR = false; whyR = 'côtés du carré pas le long des droites'; }
            if (!(near(n1, n2, .3) && n1 >= 8 && n1 <= 18) || Math.abs(v1.x * v2.x + v1.y * v2.y) > .02 * n1 * n2) { okR = false; whyR = 'carré mal formé ' + n1.toFixed(1) + ' ' + n2.toFixed(1); }
            if (![[n[0], n[1]], [n[2], n[3]], [n[4], n[5]]].every(([x, y]) => x >= M.ox && x <= M.ox + M.pw && y >= M.oy && y <= M.oy + M.ph)) { okR = false; whyR = 'carré hors du repère'; }
          });
          if (rs.length || o.heavy) ck(NAMES[12], okR, tag + ' ' + whyR); }
        /* parallélisme */
        { const ms = fig.marks.filter(m => m.kind === 'par').sort((a, b) => [...a.objs].sort().join('|') < [...b.objs].sort().join('|') ? -1 : 1), pcs = all(d, 'path.gfig-pc'); let okP = pcs.length === 2 * ms.length, whyP = okP ? '' : 'chevrons ' + pcs.length + '/' + 2 * ms.length;
          const used = new Set(), sqPts = all(d, 'path.gfig-rt').flatMap(e => { const n = nums(e.getAttribute('d')); return [[n[0], n[1]], [n[2], n[3]], [n[4], n[5]]]; }), all2 = [];
          ms.forEach((m, mi) => {
            const cn = ms.length === 1 ? 2 : mi + 1, pair = m.objs.map(id => ls.find(l => l.id === id));
            pair.forEach(l => {
              const A = M.P(l.a.x, l.a.y), B = M.P(l.b.x, l.b.y);
              const k = pcs.findIndex((e, i) => { if (used.has(i)) return false; const n = nums(e.getAttribute('d')); if (n.length !== 6 * cn) return false; return [...Array(cn).keys()].every(c => ptLineDist({ x: n[6 * c + 2], y: n[6 * c + 3] }, A, B) < .8); });
              if (k < 0) { okP = false; whyP = 'chevrons absents de la droite ' + l.id + ' (' + cn + ')'; return; }
              used.add(k); const n = nums(pcs[k].getAttribute('d')), tips = [];
              for (let c = 0; c < cn; c++) { const q = n.slice(6 * c, 6 * c + 6), mid = { x: (q[0] + q[4]) / 2, y: (q[1] + q[5]) / 2 }, v = { x: q[2] - mid.x, y: q[3] - mid.y };
                if (hyp(v.x, v.y) < 2 || Math.abs(v.x * (B.y - A.y) - v.y * (B.x - A.x)) / (hyp(v.x, v.y) * hyp(B.x - A.x, B.y - A.y)) > .01) { okP = false; whyP = 'chevron pas orienté le long de la droite'; }
                tips.push([q[2], q[3]]); all2.push({ v, l }); }
              ls.forEach(m2 => { if (m2.id === l.id || (m2.dx * l.dy - m2.dy * l.dx) === 0) return; const A2 = M.P(m2.a.x, m2.a.y), B2 = M.P(m2.b.x, m2.b.y); if (tips.some(t => ptLineDist({ x: t[0], y: t[1] }, A2, B2) < 8)) { okP = false; whyP = 'chevrons sur une autre droite ' + m2.id; } });
              if (tips.some(t => sqPts.some(sp => hyp(sp[0] - t[0], sp[1] - t[1]) < 7))) { okP = false; whyP = 'chevrons sur un angle droit'; }
              const [lo, hi] = clipT(l, g), tl2 = tips.map(t => ((t[0] - A.x) * (B.x - A.x) + (t[1] - A.y) * (B.y - A.y)) / (hyp(B.x - A.x, B.y - A.y) ** 2));
              if (tl2.some(t => t < lo + .1 * (hi - lo) || t > hi - .1 * (hi - lo))) { okP = false; whyP = 'chevrons au bord de la droite'; }
            });
          });
          all2.forEach((a, i) => all2.forEach((b, j) => { if (i < j && a.l.dx * b.l.dy - a.l.dy * b.l.dx === 0 && a.v.x * b.v.x + a.v.y * b.v.y <= 0) { okP = false; whyP = 'chevrons de sens opposés'; } }));
          if (ms.length || o.heavy) ck(NAMES[13], okP, tag + ' ' + whyP); }
      }
      /* ---- bis ---- */
      if (isAng) {
        const an = fig.angles[0], O = fig.points.find(pt => pt.id === an.o), Op = M.P(O.x, O.y), byId = Object.fromEntries(an.rays.map(r => [r.id, r])), dirOf = deg => ({ x: Math.cos(deg * RAD), y: -Math.sin(deg * RAD) });
        const angOf = P => (Math.atan2(-(P.y - Op.y), P.x - Op.x) / RAD + 360) % 360;
        let okB = true, whyB = '';
        an.rays.forEach(r => {
          const st = d.querySelector('[data-oid="' + r.id + '"] .gfig-stroke'); if (!st) { okB = false; whyB = 'trait absent ' + r.id; return; }
          const p1 = { x: num(st.getAttribute('x1')), y: num(st.getAttribute('y1')) }, p2 = { x: num(st.getAttribute('x2')), y: num(st.getAttribute('y2')) };
          if (hyp(p1.x - Op.x, p1.y - Op.y) > .1 || angDiff(angOf(p2), r.deg) > .6 || !near(hyp(p2.x - Op.x, p2.y - Op.y), 4 * M.u - 9, 2.5)) { okB = false; whyB = 'rayon ' + r.id + ' mal dessiné ' + angOf(p2).toFixed(1) + ' / ' + r.deg; }
          const lt = all(d, 'text.gfig-lbl').find(e => e.textContent === r.label);
          if (!lt) { okB = false; whyB = 'lettre absente ' + r.label; return; }
          const c = { x: num(lt.getAttribute('x')), y: num(lt.getAttribute('y')) };
          if (!near(hyp(c.x - Op.x, c.y - Op.y), 4.6 * M.u, 1.2) || angDiff(angOf(c), r.deg) > .8) { okB = false; whyB = 'lettre ' + r.label + ' mal placée ' + angOf(c).toFixed(1) + ' / ' + r.deg; }
          const hit = d.querySelector('[data-obj="' + r.id + '"]'); if (!hit || !near(num(hit.getAttribute('x1')), Op.x, .1) || angDiff(angOf({ x: num(hit.getAttribute('x2')), y: num(hit.getAttribute('y2')) }), r.deg) > .6) { okB = false; whyB = 'zone tactile ' + r.id; }
        });
        ck(NAMES[14], okB, tag + ' ' + whyB);
        /* arcs */
        const arcs = all(d, 'path.gfig-arc').map(e => { const n = nums(e.getAttribute('d')), p1 = { x: n[0], y: n[1] }, p2 = { x: n[7], y: n[8] }, c = arcCenter({ x: p1.x, y: -p1.y }, { x: p2.x, y: -p2.y }, n[2]); return { n, r: n[2], a1: angOf(p1), a2: angOf(p2), c: c && { x: c.x, y: -c.y }, e }; });
        const expArcs = [];
        an.marks.forEach(m => { if (m.kind === 'deg') expArcs.push([m.a, m.b, 'deg', m]); if (m.kind === 'eq') m.arcs.forEach(x => expArcs.push([x[0], x[1], 'eq', m])); });
        let okA = arcs.length === expArcs.length, whyA = okA ? '' : 'arcs ' + arcs.length + '/' + expArcs.length;
        const usedA = new Set(), matched = expArcs.map(([a, b]) => { // chaque arc attendu consomme un arc dessiné distinct
          const x = arcs.find(y => !usedA.has(y) && y.c && hyp(y.c.x - Op.x, y.c.y - Op.y) < .5 && y.r >= 20 && y.r <= 4 * M.u - 8 && near(hyp(y.n[0] - Op.x, y.n[1] - Op.y), y.r, .3) &&
            ((angDiff(y.a1, byId[a].deg) < .8 && angDiff(y.a2, byId[b].deg) < .8) || (angDiff(y.a1, byId[b].deg) < .8 && angDiff(y.a2, byId[a].deg) < .8)));
          if (x) usedA.add(x); return x; });
        if (matched.some(x => !x)) { okA = false; whyA = 'arc absent ou mal centré'; }
        else matched.forEach((x, i) => matched.forEach((y, j) => { if (i < j) { const [a1, b1] = [byId[expArcs[i][0]].deg, byId[expArcs[i][1]].deg].sort((p, q) => p - q), [a2, b2] = [byId[expArcs[j][0]].deg, byId[expArcs[j][1]].deg].sort((p, q) => p - q); if (Math.max(a1, a2) < Math.min(b1, b2) && near(x.r, y.r, 3)) { okA = false; whyA = 'arcs de même rayon qui se recouvrent'; } } }));
        ck(NAMES[15], okA, tag + ' ' + whyA);
        /* hachures */
        { const hs = all(d, 'line.gfig-hash'), want = an.marks.filter(m => m.kind === 'eq').reduce((a, m) => a + 2 * m.n, 0); let okH = hs.length === want, whyH = okH ? '' : 'hachures ' + hs.length + '/' + want;
          an.marks.filter(m => m.kind === 'eq').forEach(m => m.arcs.forEach(([a, b], i) => {
            const mid = (byId[a].deg + byId[b].deg) / 2, lo = Math.min(byId[a].deg, byId[b].deg), hi = Math.max(byId[a].deg, byId[b].deg), ar = matched[expArcs.findIndex(x => x[2] === 'eq' && x[3] === m && x[0] === a && x[1] === b)];
            const mine = ar ? hs.filter(e => { const c = { x: (num(e.getAttribute('x1')) + num(e.getAttribute('x2'))) / 2, y: (num(e.getAttribute('y1')) + num(e.getAttribute('y2'))) / 2 }; return near(hyp(c.x - Op.x, c.y - Op.y), ar.r, 1) && angOf(c) > lo && angOf(c) < hi && angDiff(angOf(c), mid) < Math.max(8, (hi - lo) / 3); }) : [];
            if (mine.length !== m.n) { okH = false; whyH = 'hachures de l\'arc ' + a + b + ' : ' + mine.length + ' au lieu de ' + m.n; }
            mine.forEach(e => { const p1 = { x: num(e.getAttribute('x1')), y: num(e.getAttribute('y1')) }, p2 = { x: num(e.getAttribute('x2')), y: num(e.getAttribute('y2')) }; if (!(hyp(p1.x - p2.x, p1.y - p2.y) >= 6 && hyp(p2.x - Op.x, p2.y - Op.y) !== hyp(p1.x - Op.x, p1.y - Op.y))) { okH = false; whyH = 'hachure qui ne traverse pas l\'arc'; } });
          }));
          if (an.marks.some(m => m.kind === 'eq') || o.heavy) ck(NAMES[16], okH, tag + ' ' + whyH); }
        /* mesures */
        { const dm = an.marks.filter(m => m.kind === 'deg'), dt = all(d, 'text.gfig-deg'); let okD = J(dt.map(e => e.textContent).sort()) === J(dm.map(m => m.deg + '°').sort()), whyD = okD ? '' : 'textes ' + dt.map(e => e.textContent) + ' ≠ ' + dm.map(m => m.deg);
          dm.forEach(m => {
            const te = dt.find(e => e.textContent === m.deg + '°'); if (!te) return; const c = { x: num(te.getAttribute('x')), y: num(te.getAttribute('y')) }, lo = Math.min(byId[m.a].deg, byId[m.b].deg), hi = Math.max(byId[m.a].deg, byId[m.b].deg), a = angOf(c);
            const ar = matched[expArcs.findIndex(x => x[3] === m)];
            const ld = all(d, 'line.gfig-lead').find(e => near(num(e.getAttribute('x2')), c.x, .05) && near(num(e.getAttribute('y2')), c.y, .05)), la = ld ? angOf({ x: num(ld.getAttribute('x1')), y: num(ld.getAttribute('y1')) }) : null; /* trait de rappel : l'attribution passe par son pied, posé sur l'arc */
            if (!(ld ? la >= lo - 2 && la <= hi + 2 && ar && near(hyp(num(ld.getAttribute('x1')) - Op.x, num(ld.getAttribute('y1')) - Op.y), ar.r, 1) : a >= lo - 2 && a <= hi + 2) || (ar && Math.abs(hyp(c.x - Op.x, c.y - Op.y) - ar.r) > 40)) { okD = false; whyD = 'mesure ' + m.deg + ' hors de l\'étendue angulaire de son arc (±2°) ' + a.toFixed(0) + ' ' + lo + '-' + hi; }
          });
          if (dm.length || o.heavy) ck(NAMES[17], okD, tag + ' ' + whyD); }
        /* angle droit */
        { const rs = an.marks.filter(m => m.kind === 'right'), sq = all(d, 'path.gfig-rt'); let okR = sq.length === rs.length, whyR = okR ? '' : 'carrés ' + sq.length + '/' + rs.length;
          rs.forEach(m => {
            const k = sq.find(e => { const n = nums(e.getAttribute('d')); return n.length === 6 && hyp(n[0] + n[4] - n[2] - Op.x, n[1] + n[5] - n[3] - Op.y) < .6; }); if (!k) { okR = false; whyR = 'coin pas au sommet'; return; }
            const n = nums(k.getAttribute('d')), a1 = angOf({ x: n[0], y: n[1] }), a2 = angOf({ x: n[4], y: n[5] }), want = [byId[m.a].deg, byId[m.b].deg];
            if (!((angDiff(a1, want[0]) < .8 && angDiff(a2, want[1]) < .8) || (angDiff(a1, want[1]) < .8 && angDiff(a2, want[0]) < .8)) || !near(hyp(n[0] - Op.x, n[1] - Op.y), hyp(n[4] - Op.x, n[5] - Op.y), .3) || hyp(n[0] - Op.x, n[1] - Op.y) < 8) { okR = false; whyR = 'côtés du carré pas le long des rayons'; }
          });
          if (rs.length || o.heavy) ck(NAMES[18], okR, tag + ' ' + whyR); }
      }
      /* recouvrements de textes */
      { const boxes = all(d, 'text').map(e => ({ b: textBox(e), t: e.textContent })); let okO = true, whyO = '';
        boxes.forEach((x, i) => boxes.forEach((y, j) => { if (i < j && ovl(x.b, y.b, 1)) { okO = false; whyO = x.t + ' / ' + y.t; } }));
        all(d, 'circle.gfig-pt').forEach(c => { const cb = [num(c.getAttribute("cx")) - 4.5, num(c.getAttribute("cy")) - 4.5, num(c.getAttribute("cx")) + 4.5, num(c.getAttribute("cy")) + 4.5]; boxes.forEach(x => { if (ovl(x.b, cb)) { okO = false; whyO = x.t + ' sur un marqueur'; } }); });
        ck(NAMES[19], okO, tag + ' ' + whyO); }
      /* sélection */
      if (heavy && ids.length) {
        const id = ids[ids.length - 1], s2 = parse(figSvg(fig, { sel: [id] })), g0 = d.querySelector('[data-oid="' + id + '"]'), g1 = s2.querySelector('[data-oid="' + id + '"]');
        const w0 = num(g0.querySelector('.gfig-stroke').getAttribute('stroke-width')), w1 = num(g1.querySelector('.gfig-stroke').getAttribute('stroke-width')), hl = g1.querySelector('.gfig-halo');
        const others = ids.filter(i => i !== id);
        ck(NAMES[20], w1 >= w0 * 1.7 && !g0.querySelector('.gfig-halo') && hl && hl.getAttribute('stroke-dasharray') && /(^| )sel( |$)/.test(g1.getAttribute('class')) && !/(^| )sel( |$)/.test(g0.getAttribute('class'))
          && others.every(i => ser(d.querySelector('[data-oid="' + i + '"]')) === ser(s2.querySelector('[data-oid="' + i + '"]'))) && all(s2, '[data-obj]').map(ser).join() === hz.map(ser).join() && figSvg(fig, { sel: ['inconnu'] }) === s
          && /(^| )gfig-2( |$)/.test(root.getAttribute('class')), tag + ' ' + w0 + '→' + w1);
      }
      /* solution */
      if (heavy) {
        const rv = parse(figSvg(fig, { reveal: q.sol })), sol = q.sol || {};
        let okS = !all(d, '[class~="gfig-sol"]').length && !!rv && all(rv, '[class~="gfig-sol"]').length > 0 && sansSol(rv) === sansSol(d) && figSvg(fig, { reveal: null }) === s && all(rv, 'g[class~="gfig-sol"] *').every(e => /(^| )gfig-sol( |$)/.test(e.getAttribute('class') || ''));
        const want = (sol.objs || []).concat(sol.rays || []);
        ck(NAMES[21], okS, tag);
        if (rv) {
          let okS2 = all(rv, '.gfig-solh').length === want.length, whyS = okS2 ? '' : 'bandes ' + all(rv, '.gfig-solh').length + '/' + want.length;
          const og = rv.querySelector('.gfig-objs'); all(rv, '.gfig-solh').forEach(e => { if (!(og.compareDocumentPosition(e) & 2)) { okS2 = false; whyS = 'bande pas sous le trait'; } }); all(rv, '.gfig-sold').forEach(e => { if (!(og.compareDocumentPosition(e) & 4)) { okS2 = false; whyS = 'pointillés pas par-dessus'; } });
          if (sol.rays) sol.rays.forEach(rid => { const r = fig.angles[0].rays.find(x => x.id === rid), Op = M.P(fig.points.find(pt => pt.id === fig.angles[0].o).x, fig.points.find(pt => pt.id === fig.angles[0].o).y);
            if (!all(rv, '.gfig-solh').some(e => hyp(num(e.getAttribute('x1')) - Op.x, num(e.getAttribute('y1')) - Op.y) < 1.5 && angDiff((Math.atan2(-(num(e.getAttribute('y2')) - Op.y), num(e.getAttribute('x2')) - Op.x) / RAD + 360) % 360, r.deg) < .8)) { okS2 = false; whyS = 'bande de ' + rid + ' mal placée'; } });
          if (sol.objs) sol.objs.forEach(oid => { const l = ls.find(x => x.id === oid), A = M.P(l.a.x, l.a.y), B = M.P(l.b.x, l.b.y); if (!all(rv, '.gfig-solh').some(e => ptLineDist({ x: num(e.getAttribute('x1')), y: num(e.getAttribute('y1')) }, A, B) < .2 && ptLineDist({ x: num(e.getAttribute('x2')), y: num(e.getAttribute('y2')) }, A, B) < .2)) { okS2 = false; whyS = 'bande de ' + oid + ' mal placée'; } });
          (sol.points || []).forEach(pt => { const c = M.P(pt.x, pt.y); if (!all(rv, '.gfig-solr').some(e => near(num(e.getAttribute('cx')), c.x, .06) && near(num(e.getAttribute('cy')), c.y, .06))) { okS2 = false; whyS = 'anneau absent du nœud'; } });
          if (sol.points) ck(NAMES[23], !all(rv, 'text').some(e => /[;]|\(\d/.test(e.textContent) && /gfig-sol/.test(e.getAttribute('class'))) && !all(rv, '.gfig-solp, .gfig-solt').length && !all(rv, '.gfig-solg').length, tag);
          if (isAng && sol.marks && sol.rays) {
            const an = fig.angles[0], O = fig.points.find(pt => pt.id === an.o), Op = M.P(O.x, O.y), degT = all(rv, 'text.gfig-deg'), sold = all(rv, '.gfig-sold');
            ck(NAMES[24], degT.every(t => sold.every(e => e.compareDocumentPosition(t) & 4)), tag);
            const segs = sol.rays.map(id => { const r = an.rays.find(x => x.id === id), dd = { x: Math.cos(r.deg * RAD), y: -Math.sin(r.deg * RAD) }; return [Op, { x: Op.x + dd.x * 4 * M.u, y: Op.y + dd.y * 4 * M.u }]; });
            const covered = degT.filter(t => { const b = textBox(t); return segs.some(([a, c]) => segRect(a, c, [b[0] - .5, b[1] - .5, b[2] + .5, b[3] + .5])); });
            const wide = an.marks.filter(m => m.kind === 'deg').map(m => m.deg);
            ck(NAMES[25], !covered.length, tag + ' AOB ' + wide + ' recouverte : ' + covered.map(t => t.textContent));
            const sa = all(rv, 'path.gfig-sola'), eqR = all(rv, 'path.gfig-arc').map(e => nums(e.getAttribute('d'))[2]);
            let okA = true, whyA = '';
            sa.forEach(e => { const n = nums(e.getAttribute('d')), R = n[2], mid = { x: (n[0] + n[7]) / 2, y: (n[1] + n[8]) / 2 }; // milieu de la corde, puis texte « ✓ »
              if (eqR.some(r => Math.abs(r - R) < 5)) { okA = false; whyA = 'arc épais posé sur un arc d\'égalité ou de mesure (' + R.toFixed(1) + ')'; }
              all(rv, 'text.gfig-solt').forEach(t => { const bx = textBox(t); let dmin = Infinity; /* distance du bord du texte à l'arc */
                for (let k = 0; k <= 20; k++) { const a1 = (Math.atan2(-(n[1] - Op.y), n[0] - Op.x)), a2 = (Math.atan2(-(n[8] - Op.y), n[7] - Op.x)), a = a1 + (a2 - a1) * k / 20; { const px = Op.x + R * Math.cos(a), py = Op.y - R * Math.sin(a); dmin = Math.min(dmin, hyp(Math.max(bx[0] - px, 0, px - bx[2]), Math.max(bx[1] - py, 0, py - bx[3]))); } }
                if (dmin > 50) { okA = false; whyA = '« ' + t.textContent + ' » à ' + dmin.toFixed(0) + ' px du bord de l\'arc'; } }); });
            ck(NAMES[26], okA && sa.length > 0, tag + ' ' + whyA);
          }
          /* mesure trouvée */
          (sol.marks || []).forEach(m => {
            const an = fig.angles[0], O = fig.points.find(pt => pt.id === an.o), Op = M.P(O.x, O.y), tx = all(rv, 'text.gfig-solt').find(e => e.textContent === '✓ ' + m.deg + '°'), arc = all(rv, 'path.gfig-sola');
            if (!tx) { okS2 = false; whyS = 'mesure trouvée absente'; return; }
            const tb = textBox(tx); all(rv, 'text').forEach(e => { if (e !== tx && ovl(tb, textBox(e), 1)) { okS2 = false; whyS = 'mesure trouvée sur ' + e.textContent; } });
            const a = an.rays.find(r => r.id === m.a), b = an.rays.find(r => r.id === m.b);
            if (!arc.some(e => { const n = nums(e.getAttribute('d')), a1 = (Math.atan2(-(n[1] - Op.y), n[0] - Op.x) / RAD + 360) % 360, a2 = (Math.atan2(-(n[8] - Op.y), n[7] - Op.x) / RAD + 360) % 360; return (angDiff(a1, a.deg) < .8 && angDiff(a2, b.deg) < .8) || (angDiff(a1, b.deg) < .8 && angDiff(a2, a.deg) < .8); })) { okS2 = false; whyS = 'arc de la mesure trouvée'; }
            if (!inBox(tb[0], tb[1], 1) || !inBox(tb[2], tb[3], 1)) { okS2 = false; whyS = 'mesure trouvée hors cadre'; }
          });
          ck(NAMES[22], okS2, tag + ' ' + whyS);
        }
      }
      /* toucher */
      { const { t, sh } = targetsOf(fig), rng = lcg(7 + p + idx * 3), v = M.v, ppu = u, want = [], npts = heavy ? 24 : 8;
        let okH = true, whyH = '', okN = true, whyN = '';
        const rev = { ...fig, objs: [...fig.objs].reverse(), points: [...fig.points].reverse() }; if (isAng) rev.angles = [{ ...fig.angles[0], rays: [...fig.angles[0].rays].reverse() }];
        for (let k = 0; k < npts; k++) {
          let x = v.xmin + rng() * (v.xmax - v.xmin), y = v.ymin + rng() * (v.ymax - v.ymin);
          if (k % 2 === 0 && t.length) { const tt = t[Math.floor(rng() * t.length)], tp = rng() * (tt.kind === 'line' ? 4 : 1) - (tt.kind === 'line' ? 1 : 0); x = tt.A.x + tp * (tt.B.x - tt.A.x) + (rng() - .5) * 1.1; y = tt.A.y + tp * (tt.B.y - tt.A.y) + (rng() - .5) * 1.1; }
          const a = figHit(fig, x, y, ppu), e = refHit(t, sh, x, y, ppu), pick = a.obj;
          if (pick !== e.obj) { okH = false; whyH = J([x, y, a, e]); break; }
          if (figHit(rev, x, y, ppu).obj !== pick) { okH = false; whyH = 'dépend de l\'ordre'; break; }
        }
        t.forEach(tt => [tt.A, tt.B].forEach(E => [1, -1].forEach(sg => { const dx = tt.B.x - tt.A.x, dy = tt.B.y - tt.A.y, nn = hyp(dx, dy), x = E.x + sg * .35 * dx / nn, y = E.y + sg * .35 * dy / nn; // près des extrémités (ancrages) : même résultat que la référence
          if (okH && figHit(fig, x, y, ppu).obj !== refHit(t, sh, x, y, ppu).obj) { okH = false; whyH = 'près d\'une extrémité ' + J([x, y, figHit(fig, x, y, ppu), refHit(t, sh, x, y, ppu)]); } })));
        ck(NAMES[27], okH, tag + ' ' + whyH);
        /* proximité : autour de chaque intersection (droites) ou de chaque rayon près du sommet */
        if (!isAng) {
          for (let i = 0; i < ls.length && okN; i++) for (let j = i + 1; j < ls.length && okN; j++) {
            const l1 = ls[i], l2 = ls[j], D = l1.dx * l2.dy - l1.dy * l2.dx; if (!D) continue;
            const tt = ((l2.a.x - l1.a.x) * l2.dy - (l2.a.y - l1.a.y) * l2.dx) / D, I = { x: l1.a.x + tt * l1.dx, y: l1.a.y + tt * l1.dy };
            for (let k = 0; k < 16; k++) { const ang = rng() * 2 * Math.PI, rr = (3 + rng() * 22) / ppu, x = I.x + rr * Math.cos(ang), y = I.y + rr * Math.sin(ang), a = figHit(fig, x, y, ppu), e = refHit(t, sh, x, y, ppu);
              const dd = t.map(z => ({ id: z.id, d: refDist(z.kind, z.A, z.B, { x, y }) * ppu })).sort((m, n) => m.d - n.d);
              if (a.obj !== e.obj || (a.obj && dd.find(z => z.id === a.obj).d > dd[0].d + 1.5e-9)) { okN = false; whyN = J([x, y, a, e]); break; } }
          }
          ck(NAMES[28], okN, tag + ' ' + whyN);
        } else {
          const an = fig.angles[0], O = fig.points.find(pt => pt.id === an.o);
          an.rays.forEach(r => [24, 40, 65, 95].forEach(rp => [-2, 2].forEach(dg => { const x = O.x + rp / ppu * Math.cos((r.deg + dg) * RAD), y = O.y + rp / ppu * Math.sin((r.deg + dg) * RAD), a = figHit(fig, x, y, ppu); if (a.obj !== r.id) { okN = false; whyN = J([r.id, rp, dg, a]); } })));
          ck(NAMES[29], okN, tag + ' ' + whyN);
        }
        if (heavy) {
          let ok3 = true, why3 = '';
          for (const vbw of [358, 300, 390]) { const lay = figLayout(fig, vbw); // largeur du viewBox demandée à figSvg (ui.width) : figTouch doit en tenir compte
            for (const [sc, ex, ey] of [[1, 0, 0], [.8, 0, 0], [1.15, 0, 20], [.92, 14, 0]]) {
              const Wd = lay.W * sc + 2 * ex, Hd = lay.H * sc + 2 * ey, rng2 = lcg(5 + Math.round(sc * 10) + idx + vbw);
              for (let k = 0; k < 6 && ok3; k++) { const x = M.v.xmin + rng2() * (M.v.xmax - M.v.xmin), y = M.v.ymin + rng2() * (M.v.ymax - M.v.ymin), r = figTouch(fig, Wd, Hd, lay.X(x) * sc + ex, lay.Y(y) * sc + ey, vbw), e = refHit(t, sh, x, y, lay.u * sc);
                if (r.obj !== e.obj) { ok3 = false; why3 = J([vbw, sc, x, y, r, e]); } }
            } }
          ck(NAMES[30], ok3, tag + ' ' + why3);
        }
      }
    };
    qs.forEach((e, i) => { try { one(e, i); } catch (err) { if (o.stop && err && err.message === 'STOP') throw err; ck('aucune exception de figSvg / figHit', false, e[0] + ' P' + e[1] + ' ' + (err && err.stack || err).toString().split('\n').slice(0, 2).join(' ')); } });
    ok('aucune exception de figSvg / figHit (' + qs.length + ' figures)', !bad['aucune exception de figSvg / figHit'], bad['aucune exception de figSvg / figHit']);
    for (const n of NAMES) { const k = Object.keys(bad).find(b => b === n); ok(n + ' (' + qs.length + ' figures)', !k && (o.partial || cnt[n] > 0), k ? bad[k] : (cnt[n] > 0 ? '' : 'jamais exécuté')); }
    ['repère : cadre dessiné', 'échelle : data-u = largeur du repère / unités', 'tout dans le viewBox à 390 (textes)'].forEach(n => ok(n + ' (' + qs.length + ' figures)', !bad[n] && cnt[n] > 0, bad[n]));
    return R;
  };

  /* ---------- exécution sur le vrai code ---------- */
  const N = Number(process.env.GEO_N) || 250;
  const pool = FAMP.flatMap(([f, p]) => rangeQs(f, p, N, 2000).map(q => [f, p, q]));
  /* figures écrites à la main, ajoutées à la batterie (aussi aux mutants) : angle droit au bord du repère (le carré doit se mettre du côté du repère) ; ancrage caché partagé par deux droites */
  { const H = (id, x, y) => ({ id, x, y, label: id, hidden: true }), G = { xmin: 0, ymin: 0, xmax: 10, ymax: 10, labels: false }, L = (id, a, b, tag, tagEnd) => ({ id, kind: 'line', a, b, name: '', tag, tagEnd });
    pool.push(['par', 4, { family: 'par', p: 4, mode: 'tap-object', prompt: 'x', answer: 'o2', sol: { objs: ['o2'] }, fig: { grid: G, points: [H('h1', 8, 5), H('h2', 9, 5), H('h3', 10, 3), H('h4', 10, 4)], objs: [L('o1', 'h1', 'h2', '(d)', 1), L('o2', 'h3', 'h4', '', 0)], marks: [{ kind: 'right', a: 'o1', b: 'o2' }] } }]);
    pool.push(['par', 4, { family: 'par', p: 4, mode: 'tap-object', prompt: 'x', answer: 'o1', sol: { objs: ['o1'] }, fig: { grid: G, points: [H('h1', 4, 4), H('h2', 5, 5), H('h3', 6, 2)], objs: [L('o1', 'h1', 'h2', '(d)', 0), L('o2', 'h2', 'h3', '(e)', 1)], marks: [] } }]); }
  const t0 = Date.now(), api = { figSvg: T.figSvg, figHit: T.figHit, figTouch: T.figTouch, figLayout: T.figLayout };
  check('API exposée : figSvg, figHit, figTouch, figLayout', Object.values(api).every(f => typeof f === 'function'));
  suite(api, pool).forEach(([n, c, x]) => check(n, c, x));
  console.log('(batterie réelle : ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');

  /* ---------- couverture des variantes ---------- */
  { const sigs = new Set(pool.map(([, , q]) => sigOf(q)));
    const kinds = k => pool.filter(([f, , q]) => f === 'par' && q.fig.marks.some(m => m.kind === k)).length, an = k => pool.filter(([f, , q]) => f === 'bis' && q.fig.angles[0].marks.some(m => m.kind === k)).length;
    check('couverture : angle droit et parallélisme (par), égalité, mesure et angle droit (bis) rencontrés en nombre', kinds('right') >= 60 && kinds('par') >= 60 && an('eq') >= 100 && an('deg') >= 100 && an('right') >= 40, [kinds('right'), kinds('par'), an('eq'), an('deg'), an('right')].join());
    check('couverture : au moins 12 signatures de figures différentes', sigs.size >= 12, String(sigs.size)); }

  /* ---------- gel du rendu pts/dds : même SVG que le lot 1 (tests/fixtures/geofig-lot1.txt = geofig.js de cf7e1fe) ---------- */
  const esc = /const esc = [^\n]+/.exec(fs.readFileSync(dir + 'core.js', 'utf8'))[0];
  const geoSrc = fs.readFileSync(dir + 'geo.js', 'utf8'), src = fs.readFileSync(dir + 'geofig.js', 'utf8');
  const load = text => vm.runInNewContext(esc + '\n' + geoSrc + '\n' + text + '\n;({figSvg,figHit,figTouch,figLayout})', {});
  { const old = load(fs.readFileSync(path.join(__dirname, 'fixtures', 'geofig-lot1.txt'), 'utf8')); let diff = 0, n = 0, first = '', hd = 0;
    for (const f of ['pts', 'dds']) for (let p = 1; p <= 4; p++) rangeQs(f, p, 125, 3000).forEach((q, i) => {
      const fig = q.fig, id0 = fig.objs.length ? [fig.objs[0].id] : [], uis = [undefined, { sel: id0 }, { reveal: q.sol }, { sel: id0, reveal: q.sol, cursor: fig.grid ? { x: 1, y: 2 } : null, cursorLabel: true }, { width: 300 }, { width: 999, sel: fig.objs.map(o => o.id) }];
      uis.forEach(ui => { n++; if (T.figSvg(fig, ui) !== old.figSvg(fig, ui)) { diff++; if (!first) first = f + ' P' + p + ' #' + i; } });
      const rng = lcg(i + p), v = fig.grid || fig.view;
      for (let k = 0; k < 4; k++) { const x = v.xmin + rng() * (v.xmax - v.xmin), y = v.ymin + rng() * (v.ymax - v.ymin); if (J(T.figHit(fig, x, y, 30)) !== J(old.figHit(fig, x, y, 30)) || J(T.figTouch(fig, 300, 260, x * 20, y * 20, 358)) !== J(old.figTouch(fig, 300, 260, x * 20, y * 20, 358))) hd++; }
    });
    check('pts/dds : 1000 questions × 6 variantes d\'interface, SVG identique à celui de cf7e1fe (' + n + ' SVG)', diff === 0 && n === 6000, diff + ' différents, premier ' + first);
    check('pts/dds : figHit et figTouch identiques à cf7e1fe', hd === 0, String(hd));
    check('pts/dds : aucune classe gfig-2 (réservée aux figures par et bis)', !/gfig-2/.test(T.figSvg(rangeQs('pts', 1, 1, 1)[0].fig)) && !/gfig-2/.test(T.figSvg(rangeQs('dds', 3, 1, 1)[0].fig))); }

  /* ---------- cas écrits à la main ---------- */
  { const P = (id, x, y, hidden) => hidden ? { id, x, y, label: id, hidden: true } : { id, x, y, label: id, lx: 0, ly: 1 };
    /* par : deux droites obliques (1 ; 1) et (1 ; -2) qui se coupent en (5 ; 5) */
    const fig = { grid: { xmin: 0, ymin: 0, xmax: 10, ymax: 10, labels: false }, points: [P('h1', 4, 4, 1), P('h2', 5, 5, 1), P('h3', 4, 7, 1), P('h4', 5, 5, 1)], objs: [{ id: 'o1', kind: 'line', a: 'h1', b: 'h2', name: '', tag: '(d)', tagEnd: 0 }, { id: 'o2', kind: 'line', a: 'h3', b: 'h4', name: '', tag: '(e)', tagEnd: 1 }], marks: [] };
    const hit = (x, y, ppu) => T.figHit(fig, x, y, ppu || 30);
    check('figHit droites obliques : à 2 px de (d) et 7 px de (e), (d) gagne (écart ≥ 1,5 px)', hit(5.2, 5.1).obj === 'o1', J(hit(5.2, 5.1)));
    check('figHit droites obliques : près de (d) loin de l\'intersection, (d) gagne des deux côtés', hit(7, 7.1).obj === 'o1' && hit(7, 6.9).obj === 'o1', J([hit(7, 7.1), hit(7, 6.9)]));
    check('figHit droites obliques : sur (e) (pente −2), (e) gagne', hit(3, 9).obj === 'o2' && hit(3.1, 8.9).obj === 'o2', J([hit(3, 9), hit(3.1, 8.9)]));
    check('figHit droites obliques : à l\'intersection (distances égales), aucun objet', hit(5, 5).obj === undefined, J(hit(5, 5)));
    { const f3 = { ...fig, points: [P('h1', 4, 4, 1), P('h2', 5, 5, 1), P('h3', 6, 2, 1)], objs: [{ id: 'o1', kind: 'line', a: 'h1', b: 'h2', name: '', tag: '(d)', tagEnd: 0 }, { id: 'o2', kind: 'line', a: 'h2', b: 'h3', name: '', tag: '(e)', tagEnd: 1 }] };
      check('figHit : un ancrage caché partagé n\'est pas dessiné, il ne bloque donc pas le toucher (12 px du nœud : la droite touchée gagne)', T.figHit(f3, 5.3, 5.3, 30).obj === 'o1', J(T.figHit(f3, 5.3, 5.3, 30))); }
    const lay = T.figLayout(fig, 358);
    check('figLayout : repère de droites 0–10 : marges pour les étiquettes (≥ 0,85 unité à gauche/droite, 0,55 en haut/bas)', lay.ox >= .85 * lay.u && lay.W - lay.ox - lay.pw >= .85 * lay.u - .5 && lay.oy >= .55 * lay.u && lay.H - lay.oy - lay.ph >= .55 * lay.u, J([lay.ox, lay.u, lay.W, lay.oy, lay.H]));
    /* bis : trois rayons à 40°, 70° et 130° */
    const an = { o: 'O', sides: ['r1', 'r2'], rays: [{ id: 'r1', deg: 40, label: 'A' }, { id: 'r2', deg: 130, label: 'B' }, { id: 'r3', deg: 85, label: 'C' }], marks: [] };
    const fb = { grid: null, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 6 }, points: [{ id: 'O', x: 6, y: 1, label: 'O', lx: 0, ly: -1 }], objs: [], marks: [], angles: [an] };
    const lb = T.figLayout(fb, 358), at = (deg, rpx) => [6 + rpx / lb.u * Math.cos(deg * RAD), 1 + rpx / lb.u * Math.sin(deg * RAD)];
    check('figHit bis : le long du rayon A (40°), le rayon A', T.figHit(fb, ...at(40, 80), lb.u).obj === 'r1' && T.figHit(fb, ...at(85, 80), lb.u).obj === 'r3' && T.figHit(fb, ...at(130, 80), lb.u).obj === 'r2');
    check('figHit bis : entre deux rayons (à 40 px du sommet), le plus proche gagne ; à égale distance, aucun', T.figHit(fb, ...at(58, 40), lb.u).obj === 'r1' && T.figHit(fb, ...at(66, 40), lb.u).obj === 'r3' && T.figHit(fb, ...at(62.5, 40), lb.u).obj === undefined, J([T.figHit(fb, ...at(58, 40), lb.u), T.figHit(fb, ...at(66, 40), lb.u), T.figHit(fb, ...at(62.5, 40), lb.u)]));
    check('figHit bis : sur le marqueur du sommet : aucun rayon', T.figHit(fb, 6, 1, lb.u).obj === undefined && T.figHit(fb, 6.1, 1.1, lb.u).obj === undefined);
    check('figHit bis : loin des rayons (côté droit, 3 unités du sommet à 5°) : aucun rayon', T.figHit(fb, ...at(5, 90), lb.u).obj === undefined);
    check('figHit bis : sous le sommet, aucun rayon', T.figHit(fb, 6, 0.2, lb.u).obj === undefined);
    check('figTouch bis : rayon touché dans un SVG réduit à 80 %', (() => { const [x, y] = at(130, 70); return T.figTouch(fb, lb.W * .8, lb.H * .8, lb.X(x) * .8, lb.Y(y) * .8, 358).obj === 'r2'; })());
    check('figSvg bis : un rayon sélectionné est dessiné par-dessus les autres', (() => { const s = T.figSvg(fb, { sel: ['r1'] }), i1 = s.indexOf('data-oid="r1"'), i2 = s.indexOf('data-oid="r2"'), i3 = s.indexOf('data-oid="r3"'); return i1 > i2 && i1 > i3; })());
    check('figSvg : une figure sans rayon, sans objet ni point ne plante pas', typeof T.figSvg({ grid: null, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 6 }, points: [], objs: [], marks: [], angles: [] }) === 'string' && typeof T.figSvg({ grid: null, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 6 }, points: [], objs: [], marks: [], angles: [{ o: 'Z', sides: [], rays: [], marks: [] }] }) === 'string'); }

  /* ---------- fichiers, CSS, contraste ---------- */
  const css = fs.readFileSync(dir + 'styles.css', 'utf8');
  { const i = css.indexOf('Atelier de géométrie : angles et droites étiquetées'), j = css.indexOf('fin angles et droites', i), calc = css.indexOf('Atelier de calcul : hub'), blk = css.slice(i, j);
    check('CSS : bloc « angles et droites étiquetées » avant le bloc « Atelier de calcul » (qui reste au-delà de 80 %)', i > 0 && j > i && calc > j && calc > css.length * .8, [i, j, calc, css.length, (calc / css.length).toFixed(3)].join());
    check('CSS : classes de rendu définies (tag, arc, hachure, angle droit, chevrons, mesure, arc de solution)', ['.gfig-tag', '.gfig-arc', '.gfig-hash', '.gfig-rt', '.gfig-pc', '.gfig-deg', '.gfig-sola', '.gfig-2'].every(c => blk.includes(c)), '');
    check('CSS : aucune couleur en dur dans le nouveau bloc (variables du thème)', i > 0 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(blk));
    check('CSS : arcs, angle droit et chevrons sans remplissage ; mesures et étiquettes avec halo (lisibles sur un trait)', /\.gfig-arc[^{]*\{[^}]*fill:\s*none/.test(blk) && /\.gfig-rt[^{]*\{[^}]*fill:\s*none/.test(blk) && /\.gfig-pc[^{]*\{[^}]*fill:\s*none/.test(blk) && /\.gfig-deg[^{]*\{[^}]*paint-order:\s*stroke/.test(blk) && /\.gfig-tag[^{]*\{[^}]*paint-order:\s*stroke/.test(blk));
    const blockOf = start => { const k = css.indexOf(start); return css.slice(css.indexOf('{', k) + 1, css.indexOf('}', k)); };
    const vars = txt => Object.fromEntries([...txt.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map(m => [m[1], m[2]]));
    const di = css.indexOf('@media (prefers-color-scheme: dark)'), light = vars(blockOf(':root {')), dk = vars(css.slice(di, di + 700));
    const themes = { 'parchemin (clair)': light, 'parchemin (sombre)': Object.assign({}, light, dk), 'système': Object.assign({}, light, vars(blockOf('html[data-theme="systeme"] {'))), 'anime': Object.assign({}, light, vars(blockOf('html[data-theme="anime"] {'))) };
    const rgb = hx => [1, 3, 5].map(k => parseInt(hx.slice(k, k + 2), 16)), mix = (a, pct, b) => rgb(a).map((v, k) => v * pct / 100 + rgb(b)[k] * (100 - pct) / 100);
    const lum = c => { const l = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const selM = /\.gfig-2\s*\{[^}]*--g-sel:\s*color-mix\(in srgb,\s*var\(--warn\)\s*(\d+)%,\s*var\(--text\)\)/.exec(blk), selOn = /\.gfig-2 \.gfig-o\.sel \.gfig-stroke[^{]*\{[^}]*stroke:\s*var\(--g-sel\)/.test(blk) && /\.gfig-2 \.gfig-o\.sel \.gfig-arrow[^{]*\{[^}]*fill:\s*var\(--g-sel\)/.test(blk);
    { const gm = /\.gfig-2 \.gfig-gl\s*\{[^}]*stroke:\s*color-mix\(in srgb,\s*var\(--text\)\s*(\d+)%,\s*var\(--card\)\)/.exec(blk);
      check('CSS : quadrillage de par (porte l\'information : pente par carreaux) plus marqué que celui du lot 1 (≥ 30 % de --text, soit ≥ 2:1 sur la carte dans les 4 thèmes ; 3:1 exigerait 50 %, trop lourd)', !!gm && Number(gm[1]) >= 30, blk.slice(0, 80));
      for (const [tn, v] of Object.entries(themes)) check('contraste du quadrillage de par ≥ 2:1 : thème ' + tn, !!gm && ratio(mix(v.text, Number(gm[1]), v.card), rgb(v.card)) >= 2, J(gm)); }
    check('CSS : la sélection change aussi de couleur (--g-sel appliquée au trait et à la flèche d\'un objet `sel`), en plus de l\'épaisseur et du halo', !!selM && selOn, blk.slice(0, 120));
    for (const [tn, v] of Object.entries(themes)) {
      const selC = selM ? mix(v.warn, Number(selM[1]), v.text) : [0, 0, 0], card = rgb(v.card), link = rgb(v.link), sol = mix(v.ok, 60, v.text);
      check('contraste ≥ 3:1 de la sélection sur la carte et couleur distincte de l\'objet : thème ' + tn + ' (' + ratio(selC, card).toFixed(1) + ':1, écart de teinte ' + Math.round(Math.hypot(selC[0] - link[0], selC[1] - link[1], selC[2] - link[2])) + ')', ratio(selC, card) >= 3 && Math.hypot(selC[0] - link[0], selC[1] - link[1], selC[2] - link[2]) >= 80, J(v));
      const worst = [['texte (codages, étiquettes, mesures)', rgb(v.text)], ['objets (--link)', link], ['solution', sol]].map(([n, c]) => [n, ratio(c, card)]).sort((a, b) => a[1] - b[1])[0];
      check('contraste ≥ 3:1 des éléments graphiques sur la carte : thème ' + tn + ' (pire cas ' + worst[0] + ' ' + worst[1].toFixed(1) + ':1)', worst[1] >= 3);
    } }

  /* ---------- angles étroits en solution (bis P3/P4, AOB ≤ 40°) : batterie dédiée ---------- */
  const narrow = [];
  for (const p of [3, 4]) rangeQs('bis', p, 1500, 7000).forEach(q => { const dm = q.fig.angles[0].marks.filter(m => m.kind === 'deg'); if (q.sol && q.sol.marks && dm.length && dm[0].deg <= 40 && narrow.filter(e => e[1] === p).length < 80) narrow.push(['bis', p, q]); });
  check('angles étroits : au moins 60 figures bis P3 et 40 bis P4 avec AOB ≤ 40°', narrow.filter(e => e[1] === 3).length >= 60 && narrow.filter(e => e[1] === 4).length >= 40, narrow.length + '');
  suite(api, narrow, { heavy: true, partial: true }).filter(([n]) => /^bis solution|^solution : un tracé/.test(n)).forEach(([n, c, x]) => check('angles étroits : ' + n, c, x));

  /* ---------- ordre du DOM : la bonne réponse n'est jamais déductible de son rang ---------- */
  const rkQs = [['bis', 1], ['bis', 2], ['bis', 3], ['bis', 4], ['par', 1], ['par', 2]].map(([f, p]) => [f, p, rangeQs(f, p, 1200, 9000)]);
  const rankOf = api => rkQs.map(([f, p, qs]) => { const by = {}; qs.forEach(q => { const ids = [...api.figSvg(q.fig).matchAll(/data-oid="(\w+)"/g)].map(m => m[1]), n = ids.length, r = ids.indexOf(typeof q.answer === 'string' ? q.answer : String(q.sol.rays[0])); (by[n] = by[n] || { n: 0, r: Array(n).fill(0) }).n++; by[n].r[r]++; });
    return [f, p, by, Object.entries(by).every(([n, v]) => v.n < 100 || v.r.every(c => c / v.n >= .6 / Number(n)))]; });
  rankOf(T).forEach(([f, p, by, ok]) => check('rang de la bonne réponse dans le DOM uniforme (' + f + ' P' + p + ', au moins 60 % de 1/n pour chaque rang)', ok, J(by)));

  /* ---------- recherche des mesures bornée ; fixture du gel ---------- */
  { const rays = [...Array(4).keys()].map(k => ({ id: 'r' + (k + 1), deg: 60 + 3 * k, label: 'ABCD'[k] }));
    const fig = { grid: null, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 6 }, points: [{ id: 'O', x: 6, y: 1, label: 'O', lx: 0, ly: -1 }], objs: [], marks: [], angles: [{ o: 'O', sides: ['r1', 'r2'], rays, marks: [...Array(10).keys()].map(k => ({ kind: 'deg', a: 'r' + (1 + k % 3), b: 'r4', deg: 10 + k })) }] };
    const t1 = Date.now(); let svg = ''; try { svg = vm.runInNewContext('figSvg(f)', { figSvg: load(src).figSvg, f: fig }, { timeout: 6000 }); } catch (e) { svg = ''; } const dt = Date.now() - t1;
    check('10 mesures serrées dans un secteur de 9 degrés : figure dessinée en moins de 2 s, 10 mesures présentes (recherche bornée)', dt < 2000 && (svg.match(/class="gfig-deg"/g) || []).length === 10, dt + ' ms'); }
  check('fixture du gel pts/dds : sha256 de geofig.js de cf7e1fe (toute modification de la fixture est volontaire)', require('crypto').createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'fixtures', 'geofig-lot1.txt'))).digest('hex') === 'fe69043b71bf63bb29bf5ae6de10720a38a6c31e5be55e48cf4d0ef756918fec');

  /* ---------- mutations : chacune doit faire échouer la batterie ---------- */
  const mut = (name, a, b) => [name, src.replace(a, () => b)];
  const MUTS = [
    mut('étiquettes (d), (e), (f) absentes', '${figTagSvg(lay, fig, us)}', ''),
    mut('étiquette collée à l\'autre extrémité', 'geoTagBox(fig, u, u.o.tagEnd === 1 ? 1 : 0)', 'geoTagBox(fig, u, u.o.tagEnd === 1 ? 0 : 1)'),
    mut('points cachés dessinés', 'const pts = (Array.isArray(fig.points) ? fig.points : []).filter(p => p && !p.hidden && ', 'const pts = (Array.isArray(fig.points) ? fig.points : []).filter(p => p && '),
    mut('angle droit (par) décalé de 6 px', 'I = { x: l.a.x + t * l.d.x, y: l.a.y + t * l.d.y };', 'I = { x: l.a.x + t * l.d.x + 6, y: l.a.y + t * l.d.y };'),
    mut('angle droit (par) hors du repère toléré', '[p1, p2, p3].some(P => !inside(P)) ? 1000 : 0', '0'),
    mut('chevrons sur une seule des deux droites', 'pair.forEach(l => {\n      const sg', 'pair.slice(0, 1).forEach(l => {\n      const sg'),
    mut('chevrons placés sans regarder les autres droites', 'const score = Math.min(clear, 40) - Math.abs(t - .5) * 4;', 'const score = -Math.abs(t - .5) * 4;'),
    mut('chevrons de sens opposés sur la 2e droite', 'const sg = l.d.x * ref.x + l.d.y * ref.y < 0 ? -1 : 1,', 'const sg = 1,'),
    mut('hachures : une de moins', 'for (let i = 0; i < n; i++) { const ang', 'for (let i = 0; i < n - 1; i++) { const ang'),
    mut('mesure affichée fausse (+1)', "labels.push({ text: m.deg + '°'", "labels.push({ text: (m.deg + 1) + '°'"),
    mut('aria-label avec les angles absolus', "rl.join(', ') + '.'", "rl.join(', ') + ' ' + rays.map(r => r.deg) + '.'"),
    mut('rayon sélectionné pas plus épais', 'const w = sel ? 6 : 3, s = sel ? 1.25 : 1, d = { x: r.cos', 'const w = 3, s = sel ? 1.25 : 1, d = { x: r.cos'),
    mut('rayon dessiné à l\'envers (sin)', 'const pt = (deg, r) => ({ x: c.x + r * Math.cos(deg * D), y: c.y - r * Math.sin(deg * D) });', 'const pt = (deg, r) => ({ x: c.x + r * Math.cos(deg * D), y: c.y + r * Math.sin(deg * D) });'),
    mut('rayon avec un data-deg', 'data-oid="${esc(r.id)}">${sel', 'data-oid="${esc(r.id)}" data-deg="${r.deg}">${sel'),
    mut('arc de solution sans la classe gfig-sol', 'class="gfig-sol gfig-sola"', 'class="gfig-sola"'),
    mut('solution (par) avec guides et coordonnées', "if (lay.grid && lay.kind !== 'par') over.push(`<line class=\"gfig-sol gfig-solg\"", 'if (lay.grid) over.push(`<line class=\"gfig-sol gfig-solg\"'),
    mut('mesures placées sans éviter les autres', 'const cd = best.pick[i] || cl[i][0];', 'const cd = cl[i][0];'),
    mut('arcs de mesure au rayon des arcs d\'égalité', 'm.r = degStart + k * lane;', 'm.r = eqR;'),
    mut('angle droit (bis) décalé', 'p2 = { x: p1.x + p3.x - c.x, y: p1.y + p3.y - c.y };\n    obst.push', 'p2 = { x: p1.x + p3.x - c.x + 6, y: p1.y + p3.y - c.y };\n    obst.push'),
    mut('rayons dans l\'ordre du moteur', '.sort((a, b) => figCmp(a.id, b.id));\n  return { O, rays, an };', ';\n  return { O, rays, an };'),
    mut('angle droit (par) : coins non triés (dépend de l\'ordre a, b)', "const [ia, ib] = [m.a, m.b].map(String).sort(figCmp), l = line(ia), k = line(ib);", 'const l = line(m.a), k = line(m.b);'),
    mut('classe gfig-2 absente', "'gfig gfig-2'", "'gfig'"),
    mut('cadre du repère (par) absent', 'const frame = lay.grid && !par ?', 'const frame = lay.grid ?'),
    mut('toucher résolu dans l\'ordre des objets (pas par la distance)', '.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))', '.sort(() => 0)'),
    mut('zone tactile trop étroite (30)', 'width: 48', 'width: 30'),
    mut('figTouch sans la largeur du viewBox (vbWidth ignoré)', 'const lay = figLayout(fig, vbWidth), s =', 'const lay = figLayout(fig, undefined), s ='),
    mut('rayons triés par angle (DOM : rang de la bonne réponse déductible)', '.sort((a, b) => figCmp(a.id, b.id));\n  return { O, rays, an };', '.sort((a, b) => a.deg - b.deg);\n  return { O, rays, an };'),
    mut('rayons non tactiles (zones des rayons absentes)', 'A.rays.map(r => figLine(\'gfig-hito\'', '[].map(r => figLine(\'gfig-hito\''),
    mut('toucher des rayons : marqueur du sommet ignoré', 'n >= 2 && !p.hidden', 'n >= 99 && !p.hidden'),
    mut('point caché bloquant le toucher', 'n >= 2 && !p.hidden', 'n >= 2'),
    mut('rayon touché mesuré jusqu\'à la pointe seulement (zone raccourcie)', 'B: { x: O.x + GEO_BIS.label * r.cos, y: O.y + GEO_BIS.label * r.sin } }', 'B: { x: O.x + 1 * r.cos, y: O.y + 1 * r.sin } }'),
  ];
  const sample = (() => { const seen = new Set(), out = []; for (const [f, p, q] of pool) { const k = sigOf(q); if (!seen.has(k)) { seen.add(k); out.push([f, p, q]); } } FAMP.forEach(([f, p]) => pool.filter(e => e[0] === f && e[1] === p).slice(0, 6).forEach(e => out.push(e))); pool.slice(-2).forEach(e => out.push(e)); narrow.slice(0, 3).concat(narrow.filter(e => e[1] === 4).slice(0, 2)).forEach(e => out.push(e)); return out; })();
  for (const [name, m] of (process.env.GEO_NOMUT ? [] : MUTS)) {
    if (m === src) { check('mutation applicable : ' + name, false, 'motif introuvable dans geofig.js'); continue; }
    let res, status;
    try { res = suite(load(m), sample, { heavy: true, partial: true, stop: true }); status = res.some(([, c]) => !c) || (/triés par angle/.test(name) && rankOf(load(m)).some(r => !r[3])); } catch (e) { status = true; }
    check('mutation détectée : ' + name, status);
  }
  done();
})();
