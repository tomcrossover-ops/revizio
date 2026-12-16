/* Atelier de géométrie : rendu SVG des figures (geofig.js) et résolution d'un toucher (figHit).
   Tous les attendus (distance au trait, case d'intersection, absence de fuite, contraste) sont recalculés ici, indépendamment de geofig.js.
   La batterie `suite(api, n)` ne dépend que de figSvg / figHit : elle tourne sur le vrai code (via le harnais) puis sur des copies mutées
   de geofig.js (contexte vm), qui doivent toutes échouer. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const { JSDOM } = require('jsdom');
const dir = path.join(__dirname, '..') + '/';
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const num = n => n < 0 ? '−' + (-n) : String(n); // écrit ici, comme geoNum du moteur
const dom = new JSDOM('<!doctype html><p>'); const DP = new dom.window.DOMParser(), XS = new dom.window.XMLSerializer();
const parse = s => { const d = DP.parseFromString(s, 'image/svg+xml'); return d.querySelector('parsererror') || d.documentElement.nodeName !== 'svg' ? null : d; };
const ser = n => XS.serializeToString(n);
const all = (d, sel) => [...d.querySelectorAll(sel)];
const sansSol = d => { const c = DP.parseFromString(ser(d), 'image/svg+xml'); all(c, '[class~="gfig-sol"]').forEach(e => e.remove()); return ser(c); };
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
const J = x => JSON.stringify(x);

/* distance au trait, écrite autrement que dans geofig.js (produit en croix sur la norme) */
const refDist = (kind, A, B, P) => {
  const vx = B.x - A.x, vy = B.y - A.y, wx = P.x - A.x, wy = P.y - A.y, dot = vx * wx + vy * wy, l2 = vx * vx + vy * vy, perp = Math.abs(vx * wy - vy * wx) / Math.sqrt(l2);
  if (kind === 'line') return perp;
  if (dot <= 0) return Math.hypot(wx, wy);
  if (kind === 'ray') return perp;
  return dot >= l2 ? Math.hypot(P.x - B.x, P.y - B.y) : perp;
};
const refHit = (fig, x, y, ppu) => {
  const pt = id => fig.points.find(p => p.id === id), use = new Map(), out = {};
  fig.objs.forEach(o => [o.a, o.b].forEach(i => use.set(i, (use.get(i) || 0) + 1)));
  if ([...use].some(([i, n]) => n >= 2 && Math.hypot(pt(i).x - x, pt(i).y - y) * ppu <= 14)) return out;
  const c = fig.objs.map(o => ({ id: o.id, d: refDist(o.kind, pt(o.a), pt(o.b), { x, y }) * ppu })).filter(e => e.d <= 22).sort((a, b) => a.d - b.d);
  if (c.length && (c.length === 1 || c[1].d - c[0].d >= 1.5)) out.obj = c[0].id;
  return out;
};

(async () => {
  const h = make(); await h.wait(60); const T = h.t;
  const rangeQs = (fam, p, n, seed) => { const rng = lcg(seed + p * 7919 + fam.length), out = []; for (let i = 0; i < n; i++) out.push(T.genQ(fam, p, rng)); return out; };
  const FAMP = ['pts', 'dds'].flatMap(f => [1, 2, 3, 4].map(p => [f, p]));

  /* ---------- batterie : ne dépend que de api.figSvg / api.figHit ---------- */
  const suite = (api, N) => {
    const R = []; const ok = (name, c, extra) => R.push([name, !!c, extra || '']);
    const { figSvg, figHit } = api;
    let bad = {};
    const flag = (k, extra) => { if (!bad[k]) bad[k] = extra || ''; };
    for (const [fam, p] of FAMP) {
      for (const [idx, q] of rangeQs(fam, p, N, 1000).entries()) {
        const heavy = idx % 5 === 0; // les contrôles qui reparsent plusieurs SVG ne portent que sur une question sur cinq (le temps de jsdom)
        const fig = q.fig, s = figSvg(fig), d = parse(s), tag = fam + ' P' + p;
        if (!d) { flag('SVG bien formé (XML) ' + tag); continue; }
        const root = d.documentElement, vb = (root.getAttribute('viewBox') || '').split(' ').map(Number);
        if (root.getAttribute('role') !== 'img' || !(root.getAttribute('aria-label') || '').length) flag('role=img et aria-label ' + tag);
        if (!(vb.length === 4 && vb[2] > 0 && vb[2] <= 390 && vb[3] > 0)) flag('largeur de viewBox ≤ 390 ' + tag, vb.join());
        if (Number(parse(figSvg(fig, { width: 999 })).documentElement.getAttribute('viewBox').split(' ')[2]) > 390) flag('largeur de viewBox ≤ 390 (width 999) ' + tag);
        /* chaque objet une fois, zone tactile ≥ 44 */
        const hz = all(d, '[data-obj]');
        if (hz.length !== fig.objs.length || !fig.objs.every(o => hz.filter(e => e.getAttribute('data-obj') === o.id).length === 1)) flag('une zone tactile par objet ' + tag);
        if (!hz.every(e => Number(e.getAttribute('stroke-width')) >= 44)) flag('zone tactile ≥ 44 unités ' + tag);
        if (all(d, '[data-oid]').length !== fig.objs.length) flag('chaque objet dessiné une fois ' + tag);
        if (all(d, 'circle.gfig-pt').length !== fig.points.length) flag('un marqueur par point ' + tag);
        const labs = all(d, 'text.gfig-lbl').map(e => e.textContent).sort().join();
        if (labs !== fig.points.map(x => x.label).sort().join()) flag('une étiquette par point ' + tag, labs);
        /* aucun indice de rang : l'ordre des points et des objets en entrée ne change rien au SVG (le moteur range [origine, passage, leurre]) */
        { const pr = lcg(idx * 31 + p + 5), shuf = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(pr() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
          const f3 = { ...fig, points: shuf(fig.points), objs: shuf(fig.objs) }, f4 = { ...fig, points: [...fig.points].reverse(), objs: [...fig.objs].reverse() }, ui3 = { sel: fig.objs.slice(0, 2).map(o => o.id), reveal: q.sol, cursor: fig.grid ? { x: 1, y: 1 } : null };
          if (figSvg(f3) !== s || figSvg(f4) !== s || figSvg(f3, ui3) !== figSvg(fig, ui3) || figSvg(f4, ui3) !== figSvg(fig, ui3)) flag('permutation des points et des objets : SVG identique (aucun indice de rang) ' + tag);
          const nm = /Points : (.*)\.$/.exec(root.getAttribute('aria-label')); const lst = nm ? nm[1].split(', ') : [];
          if (fig.points.length && (!nm || J(lst) !== J([...lst].sort()))) flag('aria-label : noms en ordre alphabétique ' + tag, root.getAttribute('aria-label'));
          if (all(d, '[data-oid]').map(e => e.getAttribute('data-oid')).join() !== [...fig.objs.map(o => o.id)].sort().join()) flag('objets dessinés dans l\'ordre des identifiants ' + tag);
          if (all(d, 'text.gfig-lbl').map(e => e.textContent).join() !== [...fig.points.map(e => e.label)].sort().join()) flag('étiquettes dessinées dans l\'ordre alphabétique ' + tag); }
        /* étiquettes : à la place calculée par le moteur (côté lx/ly), sans recouvrir un trait ; marqueurs aux coordonnées des points */
        { const sp = [...fig.points].sort((a, b) => a.label < b.label ? -1 : a.label > b.label ? 1 : 0), cs = all(d, 'circle.gfig-pt'), ts = all(d, 'text.gfig-lbl'), u = Number(root.getAttribute('data-u'));
          const c0 = cs[0] && [Number(cs[0].getAttribute('cx')), Number(cs[0].getAttribute('cy'))];
          sp.forEach((pt, i) => {
            const cx = Number(cs[i].getAttribute('cx')), cy = Number(cs[i].getAttribute('cy')), tx = Number(ts[i].getAttribute('x')), ty = Number(ts[i].getAttribute('y'));
            if (ts[i].textContent !== pt.label) flag('étiquette ↔ marqueur dans le même ordre ' + tag);
            if (Math.abs(tx - cx - .45 * u * pt.lx) > .05 || Math.abs(ty - cy + .45 * u * pt.ly) > .05) flag('étiquette du côté calculé par le moteur (lx, ly) ' + tag, J([pt, tx - cx, ty - cy, u]));
            if (Math.abs(cx - c0[0] - u * (pt.x - sp[0].x)) > .05 || Math.abs(cy - c0[1] + u * (pt.y - sp[0].y)) > .05) flag('marqueurs aux coordonnées des points ' + tag);
            const c = { x: pt.x + .45 * pt.lx, y: pt.y + .45 * pt.ly };
            for (const o of fig.objs) if (traitHitsBox(o.kind, fig.points.find(e => e.id === o.a), fig.points.find(e => e.id === o.b), c, .29)) flag('étiquette sans recouvrir un trait ' + tag, pt.label + ' ' + o.id);
          }); }
        /* tout reste dans le cadre */
        const W = vb[2], H = vb[3];
        const inside = all(d, 'circle.gfig-pt, text.gfig-lbl').every(e => { const x = Number(e.getAttribute('cx') ?? e.getAttribute('x')), y = Number(e.getAttribute('cy') ?? e.getAttribute('y')); return x >= 4 && x <= W - 4 && y >= 4 && y <= H - 4; });
        if (!inside) flag('points et étiquettes dans le cadre ' + tag);
        /* repère : une case par intersection, gradué */
        if (fig.grid) {
          const g = fig.grid, zs = all(d, '[data-gx]');
          if (zs.length !== (g.xmax - g.xmin + 1) * (g.ymax - g.ymin + 1)) flag('une zone par intersection ' + tag, zs.length);
          const nums = all(d, 'text.gfig-num').map(e => e.textContent);
          const want = [...Array(g.xmax - g.xmin + 1)].map((_, i) => num(g.xmin + i)).concat([...Array(g.ymax - g.ymin + 1)].map((_, i) => num(g.ymin + i)).filter(t => t !== '0'));
          if (!want.every(t => nums.includes(t))) flag('graduations numérotées ' + tag);
          if (all(d, 'line.gfig-axis').length !== 2) flag('deux axes ' + tag);
        } else if (all(d, '[data-gx]').length || all(d, 'line.gfig-axis').length) flag('pas de repère : ni axes ni zones ' + tag);
        if (heavy) {
        /* aucune fuite : la figure ne contient jamais la réponse (hors consigne) ni aucune étiquette de choix */
        const aria = root.getAttribute('aria-label'), leak = all(d, '*').flatMap(e => [...e.attributes].map(a => '\u0001' + a.value + '\u0001').concat(e.childNodes.length === 1 && e.firstChild.nodeType === 3 ? ['\u0001' + e.textContent + '\u0001'] : [])).join(''); // textes et valeurs d'attributs, pas les noms de balises
        if (q.mode === 'tap-point' || q.mode === 'pair') {
          const a = q.answer, pats = [num(a.x) + ' ; ' + num(a.y), a.x + ' ; ' + a.y, num(a.x) + ';' + num(a.y)];
          if (pats.some(t => leak.includes(t))) flag('réponse en clair dans le SVG ' + tag);
        } else if (q.mode === 'choose') {
          const isPt = c => fig.points.some(pt => pt.label === c); // « quel point appartient à… » : les candidats sont des points de la figure, tous dessinés
          if (!isPt(String(q.answer)) && leak.includes(String(q.answer))) flag('réponse en clair dans le SVG ' + tag, q.answer);
          if ((q.choices || []).some(c => !isPt(c.label) && (leak.includes(c.label) || leak.includes(c.id)))) flag('étiquette de choix dans le SVG ' + tag);
        } else if (q.mode === 'tap-object') {
          const cnt = id => s.split(id).length - 1; // les identifiants d'objets apparaissent tous pareillement : la bonne réponse ne se distingue pas
          if (!fig.objs.every(o => cnt('"' + o.id + '"') === 2)) flag('identifiants symétriques ' + tag);
        }
        if (/[;\[\]()]/.test(aria) || /droite|segment|demi|rayon/i.test(aria)) flag('aria-label : ni notation, ni type, ni coordonnées ' + tag, aria);
        if (fig.points.some(pt => aria.includes(num(pt.x) + ' ; ' + num(pt.y)) || aria.includes(pt.x + ' ; ' + pt.y))) flag('aria-label sans coordonnées de point ' + tag);
        if (!fig.points.every(pt => aria.includes(pt.label))) flag('aria-label cite les noms des points ' + tag);
        const attrs = all(d, '*').flatMap(e => [...e.attributes].filter(a => a.name === 'class' || /^(data-|aria-)/.test(a.name) || a.name === 'id').map(a => a.value)).filter(v => v !== aria);
        if (attrs.some(v => /line|ray|segment|droite|demi|\[|\]/i.test(v.replace(/gfig-/g, '')))) flag('aucun type d\'objet dans les classes ni les data-* ' + tag, attrs.find(v => /line|ray|segment|droite|demi/i.test(v.replace(/gfig-/g, ''))));
        /* pureté */
        const f2 = JSON.parse(J(fig)); deepFreeze(f2); const u0 = deepFreeze({ sel: fig.objs.map(o => o.id).slice(0, 1) });
        let pure = true; try { pure = figSvg(f2) === s && figSvg(f2, {}) === s && figSvg(f2, undefined) === s && figSvg(f2, u0) === figSvg(f2, u0); } catch (e) { pure = false; }
        if (!pure || J(f2) !== J(fig)) flag('pureté (deux appels, fig non modifiée) ' + tag);
        /* sélection : épaisseur et motif, rien d'autre ne change */
        if (fig.objs.length) {
          const pick = [fig.objs[fig.objs.length - 1].id], s2 = parse(figSvg(fig, { sel: pick })), id = pick[0];
          const g0 = d.querySelector('[data-oid="' + id + '"]'), g1 = s2.querySelector('[data-oid="' + id + '"]');
          const w0 = Number(g0.querySelector('.gfig-stroke').getAttribute('stroke-width')), w1 = Number(g1.querySelector('.gfig-stroke').getAttribute('stroke-width'));
          if (!(w1 >= w0 * 1.7)) flag('sélection plus épaisse ' + tag, w0 + ' → ' + w1);
          if (g0.querySelector('.gfig-halo') || !g1.querySelector('.gfig-halo') || !g1.querySelector('.gfig-halo').getAttribute('stroke-dasharray')) flag('sélection : halo en pointillés (motif, pas seulement la couleur) ' + tag);
          const others = fig.objs.filter(o => o.id !== id).map(o => o.id);
          if (!others.every(o => ser(d.querySelector('[data-oid="' + o + '"]')) === ser(s2.querySelector('[data-oid="' + o + '"]')))) flag('objets non choisis inchangés ' + tag);
          if (all(s2, '[data-obj]').map(ser).join() !== hz.map(ser).join()) flag('zones tactiles indépendantes de la sélection ' + tag);
          if (figSvg(fig, { sel: ['inconnu'] }) !== s) flag('identifiant inconnu ignoré ' + tag);
        }
        /* solution : seulement des éléments `gfig-sol` en plus */
        const rv = parse(figSvg(fig, { reveal: q.sol }));
        if (!all(rv, '[class~="gfig-sol"]').length || all(d, '[class~="gfig-sol"]').length) flag('la solution ajoute des éléments gfig-sol (et seulement si demandée) ' + tag);
        if (sansSol(rv) !== sansSol(d)) flag('la solution ne change rien d\'autre ' + tag);
        if (!all(rv, 'g[class~="gfig-sol"] *').every(e => /(^| )gfig-sol( |$)/.test(e.getAttribute('class') || ''))) flag('la solution ajoute des éléments gfig-sol (et seulement si demandée) (sous-éléments) ' + tag);
        { const sp = [...fig.points].sort((a, b) => a.label < b.label ? -1 : a.label > b.label ? 1 : 0), cs = all(rv, 'circle.gfig-pt'), rings = all(rv, '.gfig-solr'), txts = all(rv, '.gfig-solt').map(e => e.textContent);
          (q.sol.points || []).forEach((pt, i) => {
            const ctr = fig.grid ? zoneC(rv, pt.x, pt.y) : (k => k >= 0 ? [Number(cs[k].getAttribute('cx')), Number(cs[k].getAttribute('cy'))] : null)(sp.findIndex(e => e.x === pt.x && e.y === pt.y));
            if (!rings[i] || !near2(ctr, [Number(rings[i].getAttribute('cx')), Number(rings[i].getAttribute('cy'))])) flag('anneau de solution centré sur le point à montrer ' + tag, J([pt, ctr]));
            if (fig.grid && !txts.includes('✓ (' + num(pt.x) + ' ; ' + num(pt.y) + ')')) flag('texte de la solution « ✓ (x ; y) » dans l\'ordre abscisse, ordonnée ' + tag, J([pt, txts]));
          });
          if (rings.length !== (q.sol.points || []).length) flag('un anneau par point de solution ' + tag);
          const og = rv.querySelector('.gfig-objs'); all(rv, '.gfig-solh').forEach(e => { if (!(og.compareDocumentPosition(e) & 2)) flag('solution d\'objet : bande sous le trait ' + tag); });
          all(rv, '.gfig-sold').forEach(e => { if (!(og.compareDocumentPosition(e) & 4)) flag('solution d\'objet : pointillés par-dessus le trait (visibles) ' + tag); }); }
        if (figSvg(fig, { reveal: null }) !== s) flag('reveal nul = défaut ' + tag);
        if (q.sol.objs && q.sol.objs.length && !q.sol.points && all(rv, '[class~="gfig-sol"]').length < q.sol.objs.length) flag('un tracé de solution par objet ' + tag);
        /* viseur */
        if (fig.grid) {
          const g = fig.grid, cx = Math.round((g.xmin + g.xmax) / 2) + 1, cy = g.ymin + 1, s3 = parse(figSvg(fig, { cursor: { x: cx, y: cy }, cursorLabel: true })), s4 = figSvg(fig, { cursor: { x: cx, y: cy } }), s5 = figSvg(fig, { cursor: { x: cx, y: cy }, cursorLabel: false });
          const pill = s3.querySelector('.gfig-pillt');
          if (!pill || pill.textContent !== '(' + num(cx) + ' ; ' + num(cy) + ')') flag('viseur : coordonnées affichées ' + tag, pill && pill.textContent);
          if (s4 !== s5 || /gfig-pill/.test(s4) || s4.indexOf(num(cx) + ' ; ' + num(cy)) >= 0 || !/gfig-curr/.test(s4) || !/gfig-curx/.test(s4) || !/gfig-curg/.test(s4)) flag('viseur sans cursorLabel : ni pastille ni coordonnées, mais anneau, croix et pointillés ' + tag);
          if (/<title|aria-live|aria-describedby/.test(s4)) flag('viseur : aucun title / aria-live dans le SVG ' + tag);
          { const r = s3.querySelector('.gfig-curr'); if (!r || !near2(zoneC(s3, cx, cy), [Number(r.getAttribute('cx')), Number(r.getAttribute('cy'))])) flag('viseur : anneau centré sur l\'intersection ' + tag); }
          const far = parse(figSvg(fig, { cursor: { x: 99, y: -99 }, cursorLabel: true })).querySelector('.gfig-pillt');
          if (!far || far.textContent !== '(' + num(g.xmax) + ' ; ' + num(g.ymin) + ')') flag('viseur : ramené dans le repère ' + tag, far && far.textContent);
          if (sansCur(s3) !== sansCur(d)) flag('viseur : rien d\'autre ne change ' + tag);
          if (figSvg(fig, { cursor: null }) !== s) flag('viseur nul = défaut ' + tag);
        } else if (figSvg(fig, { cursor: { x: 3, y: 3 } }) !== s) flag('viseur ignoré sans repère ' + tag);
        }
        /* toucher : la case de l'intersection contient le toucher que figHit désigne ; les objets suivent la distance exacte */
        if (fig.grid) {
          const g = fig.grid, u = Number(root.getAttribute('data-u')), rect = zones(d), rng = lcg(7 + p);
          for (let k = 0; k < 12; k++) {
            const x = g.xmin - .4 + rng() * (g.xmax - g.xmin + .8), y = g.ymin - .4 + rng() * (g.ymax - g.ymin + .8), hit = figHit(fig, x, y, u);
            const inside = x >= g.xmin && x <= g.xmax && y >= g.ymin && y <= g.ymax, near = x >= g.xmin - .5 && x <= g.xmax + .5 && y >= g.ymin - .5 && y <= g.ymax + .5;
            const z = near ? rect(x, y) : null, clampv = (v, a, b) => Math.min(b, Math.max(a, v));
            const good = near ? z && hit.gx === z.gx && hit.gy === z.gy : hit.gx === undefined && hit.gy === undefined;
            if (!good) { flag('figHit : même intersection que la zone tactile ' + tag, J([x, y, hit, z])); break; }
          }
        } else if (fig.objs.length) {
          const v = fig.view, u = Number(root.getAttribute('data-u')), rng = lcg(11 + p * 13);
          const rev = { ...fig, objs: [...fig.objs].reverse() };
          for (let k = 0; k < 30; k++) {
            let x = v.xmin + rng() * (v.xmax - v.xmin), y = v.ymin + rng() * (v.ymax - v.ymin);
            if (k % 3 === 0) { const o = fig.objs[Math.floor(rng() * fig.objs.length)], A = fig.points.find(e => e.id === o.a), B = fig.points.find(e => e.id === o.b), t = rng() * 1.5 - .25; x = A.x + t * (B.x - A.x) + (rng() - .5) * 1.4; y = A.y + t * (B.y - A.y) + (rng() - .5) * 1.4; }
            const a = figHit(fig, x, y, u), e = refHit(fig, x, y, u);
            if (J(a) !== J(e)) { flag('figHit = distance exacte au trait ' + tag, J([x, y, a, e])); break; }
            if (J(figHit(rev, x, y, u)) !== J(a)) { flag('figHit indépendant de l\'ordre des objets ' + tag); break; }
          }
        }
      }
    }
    const names = ['SVG bien formé (XML)', 'role=img et aria-label', 'largeur de viewBox ≤ 390', 'une zone tactile par objet', 'zone tactile ≥ 44 unités', 'chaque objet dessiné une fois', 'un marqueur par point', 'une étiquette par point', 'points et étiquettes dans le cadre', 'une zone par intersection', 'graduations numérotées', 'deux axes', 'pas de repère : ni axes ni zones', 'réponse en clair dans le SVG', 'étiquette de choix dans le SVG', 'identifiants symétriques', 'aria-label : ni notation, ni type, ni coordonnées', 'aria-label sans coordonnées de point', 'aria-label cite les noms des points', 'permutation des points et des objets : SVG identique (aucun indice de rang)', 'aria-label : noms en ordre alphabétique', 'objets dessinés dans l\'ordre des identifiants', 'étiquettes dessinées dans l\'ordre alphabétique', 'étiquette ↔ marqueur dans le même ordre', 'étiquette du côté calculé par le moteur (lx, ly)', 'marqueurs aux coordonnées des points', 'étiquette sans recouvrir un trait', 'anneau de solution centré sur le point à montrer', 'texte de la solution « ✓ (x ; y) » dans l\'ordre abscisse, ordonnée', 'un anneau par point de solution', 'solution d\'objet : bande sous le trait', 'solution d\'objet : pointillés par-dessus le trait (visibles)', 'viseur : anneau centré sur l\'intersection', 'aucun type d\'objet dans les classes ni les data-*', 'pureté (deux appels, fig non modifiée)', 'sélection plus épaisse', 'sélection : halo en pointillés (motif, pas seulement la couleur)', 'objets non choisis inchangés', 'zones tactiles indépendantes de la sélection', 'identifiant inconnu ignoré', 'la solution ajoute des éléments gfig-sol (et seulement si demandée)', 'la solution ne change rien d\'autre', 'reveal nul = défaut', 'un tracé de solution par objet', 'viseur : coordonnées affichées', 'viseur sans cursorLabel : ni pastille ni coordonnées, mais anneau, croix et pointillés', 'viseur : aucun title / aria-live dans le SVG', 'viseur : ramené dans le repère', 'viseur : rien d\'autre ne change', 'viseur nul = défaut', 'viseur ignoré sans repère', 'figHit : même intersection que la zone tactile', 'figHit = distance exacte au trait', 'figHit indépendant de l\'ordre des objets'];
    for (const n of names) { const k = Object.keys(bad).find(b => b.startsWith(n)); ok(n + ' (' + N + ' questions × 8 familles/paliers)', !k, k ? k + ' ' + bad[k] : ''); }
    return R.concat(unit(api));
  };
  const sansCur = d => { const c = typeof d === 'string' ? parse(d) : DP.parseFromString(ser(d), 'image/svg+xml'); all(c, '.gfig-cur').forEach(e => e.remove()); return ser(c); };
  /* case d'intersection qui contient le toucher (x, y en unités de la figure), lue dans les rectangles du SVG : l'origine du repère est le coin haut-gauche des cases */
  const zones = d => (x, y) => {
    const u = Number(d.documentElement.getAttribute('data-u')), g0 = all(d, '[data-gx]').map(z => ({ gx: Number(z.getAttribute('data-gx')), gy: Number(z.getAttribute('data-gy')), x: Number(z.getAttribute('x')), y: Number(z.getAttribute('y')), w: Number(z.getAttribute('width')), h: Number(z.getAttribute('height')) }));
    const xmin = Math.min(...g0.map(z => z.gx)), ymax = Math.max(...g0.map(z => z.gy)), c0 = g0.find(z => z.gx === xmin), r0 = g0.find(z => z.gy === ymax);
    const px = c0.x + u / 2 + (x - xmin) * u, py = r0.y + u / 2 + (ymax - y) * u; // les cases sont entières : le centre de la première est l'intersection (xmin, ymax)
    return g0.find(z => px >= z.x - 1e-6 && px < z.x + z.w + 1e-6 && py >= z.y - 1e-6 && py < z.y + z.h + 1e-6) || null;
  };
  const zoneC = (d, gx, gy) => { const z = d.querySelector('[data-gx="' + gx + '"][data-gy="' + gy + '"]'); return z && [Number(z.getAttribute('x')) + Number(z.getAttribute('width')) / 2, Number(z.getAttribute('y')) + Number(z.getAttribute('height')) / 2]; };
  const near2 = (a, b) => a && Math.abs(a[0] - b[0]) < .06 && Math.abs(a[1] - b[1]) < .06;
  /* le trait (droite, demi-droite, segment) rencontre-t-il le carré de centre c et de demi-côté h ? Intervalle de paramètre, écrit indépendamment du moteur */
  const traitHitsBox = (kind, A, B, c, h) => {
    let lo = kind === 'line' ? -Infinity : 0, hi = kind === 'segment' ? 1 : Infinity;
    for (const k of ['x', 'y']) { const dd = B[k] - A[k], mn = c[k] - h, mx = c[k] + h;
      if (dd === 0) { if (A[k] <= mn || A[k] >= mx) return false; continue; }
      const t1 = (mn - A[k]) / dd, t2 = (mx - A[k]) / dd; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); }
    return lo < hi - 1e-9;
  };

  /* ---------- cas écrits à la main : figHit ---------- */
  const unit = api => {
    const R = [], ok = (name, c, extra) => R.push([name, !!c, extra || '']), { figHit } = api;
    const P = (id, x, y) => ({ id, x, y, label: id });
    const fig = { grid: null, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 8 }, points: [P('A', 2, 2), P('B', 8, 2), P('C', 5, 6), P('D', 5, 4)], objs: [{ id: 'o1', kind: 'segment', a: 'A', b: 'B', name: '' }, { id: 'o2', kind: 'line', a: 'C', b: 'D', name: '' }], marks: [] };
    const rev = { ...fig, objs: [...fig.objs].reverse() }, hit = (f, x, y, ppu) => figHit(f, x, y, ppu || 30);
    ok('figHit : le trait le plus proche gagne (o2 à 9 px, o1 à 12 px)', hit(fig, 5.3, 2.4).obj === 'o2' && hit(rev, 5.3, 2.4).obj === 'o2');
    ok('figHit : le trait le plus proche gagne (o1 à 9 px, o2 à 12 px), même figure', hit(fig, 5.4, 2.3).obj === 'o1' && hit(rev, 5.4, 2.3).obj === 'o1');
    ok('figHit : à l\'intersection de deux traits (distances égales) : aucun objet', hit(fig, 5, 2).obj === undefined && hit(rev, 5, 2).obj === undefined, J(hit(fig, 5, 2)));
    ok('figHit : presque à égale distance (écart < 1,5 px) : aucun objet', hit(fig, 5.2, 2.2).obj === undefined, J(hit(fig, 5.2, 2.2)));
    ok('figHit : loin de tout trait (> 22 px) : rien', J(hit(fig, 9.5, 5)) === '{}' && J(hit(fig, 1, 6)) === '{}', J(hit(fig, 9.5, 5)));
    ok('figHit : dans la zone d\'un segment (15 px) puis hors de la zone (30 px au-delà de l\'extrémité)', hit(fig, 8.5, 2).obj === 'o1' && hit(fig, 9, 2).obj === undefined);
    ok('figHit : la droite se prolonge sans fin', hit(fig, 5.1, 7.9).obj === 'o2');
    ok('figHit : la zone suit l\'échelle réelle (0,6 unité = 18 px à 30 px/u, 30 px à 50 px/u)', hit(fig, 3, 2.6, 30).obj === 'o1' && hit(fig, 3, 2.6, 50).obj === undefined);
    ok('figHit : arguments absurdes → {}', [[NaN, 1, 30], [1, NaN, 30], [1, 1, 0], [1, 1, -3], [1, 1, NaN], [1, 1, undefined]].every(a => J(figHit(fig, ...a)) === '{}') && J(figHit(null, 1, 1, 30)) === '{}' && J(figHit({}, 1, 1, 30)) === '{}');
    /* point partagé */
    const f2 = { grid: null, view: fig.view, points: [P('A', 2, 2), P('B', 8, 2), P('C', 6, 6)], objs: [{ id: 'o1', kind: 'segment', a: 'A', b: 'B', name: '' }, { id: 'o2', kind: 'ray', a: 'A', b: 'C', name: '' }], marks: [] };
    const dir = { x: 4 / Math.hypot(4, 4), y: 4 / Math.hypot(4, 4) }, along = px => hit(f2, 2 + dir.x * px / 30, 2 + dir.y * px / 30);
    ok('figHit : sur le marqueur d\'un point partagé : aucun objet', hit(f2, 2, 2).obj === undefined && along(8).obj === undefined && along(13).obj === undefined, J([hit(f2, 2, 2), along(8)]));
    ok('figHit : un peu plus loin sur la demi-droite (18 px), elle gagne', along(18).obj === 'o2', J(along(18)));
    ok('figHit : sur le marqueur d\'une extrémité NON partagée, l\'objet qui la porte', hit(f2, 8, 2).obj === 'o1' && hit(f2, 8.1, 2.1).obj === 'o1');
    ok('figHit : derrière l\'origine d\'une demi-droite, la distance est celle à l\'origine', hit({ ...f2, objs: [f2.objs[1]] }, 1.5, 1.5).obj === 'o2' && hit({ ...f2, objs: [f2.objs[1]] }, 0.8, 0.8).obj === undefined);
    /* repère */
    const g = { grid: { xmin: -6, xmax: 6, ymin: -6, ymax: 6, labels: true }, points: [], objs: [], marks: [] };
    ok('figHit : intersection la plus proche', J(hit(g, 2.4, -3.6)) === J({ gx: 2, gy: -4 }) && J(hit(g, 0.49, 0.49)) === J({ gx: 0, gy: 0 }), J(hit(g, 2.4, -3.6)));
    ok('figHit : à mi-chemin, résultat déterministe (arrondi vers le haut) et jamais -0', J(hit(g, 2.5, -3.5)) === J({ gx: 3, gy: -3 }) && Object.is(hit(g, -0.4, -0.2).gx, 0) && Object.is(hit(g, -0.4, -0.2).gy, 0), J(hit(g, 2.5, -3.5)));
    ok('figHit : jamais hors repère (bord), rien au-delà d\'une demi-case', J(hit(g, 6.4, -6.4)) === J({ gx: 6, gy: -6 }) && J(hit(g, -6.5, 6.5)) === J({ gx: -6, gy: 6 }) && J(hit(g, 6.6, 0)) === '{}' && J(hit(g, 0, -6.6)) === '{}', J(hit(g, 6.4, -6.4)));
    ok('figHit : un repère sans objet ne désigne jamais d\'objet', hit(g, 1, 1).obj === undefined);
    /* figTouch : pixels relatifs au SVG affiché (échelle, centrage) → même résultat que figHit à l'échelle réelle */
    const { figTouch, figLayout } = api, lay = figLayout(fig, 358); let bad = null;
    for (const [sc, ex, ey] of [[1, 0, 0], [.8, 0, 0], [1.2, 0, 0], [.9, 0, 30], [1, 12, 0], [1.1, 25, 0]]) {
      const W = lay.W * sc + 2 * ex, H = lay.H * sc + 2 * ey, rel = (x, y) => [lay.X(x) * sc + ex, lay.Y(y) * sc + ey], rng = lcg(5 + Math.round(sc * 10)), ppu = lay.u * sc;
      for (let k = 0; k < 40 && !bad; k++) {
        const x = 1 + rng() * 10, y = 1 + rng() * 6, [rx, ry] = rel(x, y), r = figTouch(fig, W, H, rx, ry, 358), e = refHit(fig, x, y, ppu);
        if (r.obj !== e.obj || r.miss !== (e.obj === undefined)) bad = [sc, ex, ey, x, y, r, e];
      }
      const off = d => { const [rx, ry] = rel(3.2, 2 + d / ppu); return figTouch(fig, W, H, rx, ry, 358); };
      if (!bad && !(off(15).obj === 'o1' && off(15).miss === false && off(30).obj === undefined && off(30).miss === true)) bad = [sc, 'zone 22 px réels', off(15), off(30)];
    }
    ok('figTouch : même résultat que figHit à l\'échelle réelle (échelles 0,8 à 1,2, SVG centré dans une boîte plus large ou plus haute)', !bad, J(bad));
    { const W = lay.W * .8, H = lay.H * .8, gl = figLayout(g, 358), gw = gl.W * .8, gh = gl.H * .8, r = figTouch(g, gw, gh, gl.X(2) * .8, gl.Y(-3) * .8, 358), r2 = figTouch(g, gw, gh, gl.X(2.4) * .8, gl.Y(-3.6) * .8, 358);
      ok('figTouch : repère, intersection la plus proche à l\'échelle 0,8, miss:false', r.gx === 2 && r.gy === -3 && r.miss === false && r2.gx === 2 && r2.gy === -4, J([r, r2]));
      ok('figTouch : hors du SVG, valeurs absurdes ou SVG sans taille → miss:true', [[-5, 10], [10, -5], [gw + 5, 10], [10, gh + 5], [NaN, 3], [3, undefined]].every(([a, b]) => figTouch(g, gw, gh, a, b, 358).miss === true) && figTouch(g, 0, 100, 5, 5).miss === true && figTouch(null, 100, 100, 5, 5).miss === true);
      ok('figTouch : un repère sans objet ne rend jamais d\'objet, une figure sans repère jamais gx', figTouch(g, gw, gh, 40, 40, 358).obj === undefined && figTouch(fig, W, H, 50, 50, 358).gx === undefined);
      ok('figTouch : loin de tout dans une figure sans repère → miss:true', figTouch(fig, lay.W, lay.H, lay.X(10) , lay.Y(6.5), 358).miss === true); }
    return R;
  };

  /* ---------- exécution sur le vrai code ---------- */
  check('API exposée : figSvg, figHit, figLayout, figFromPx, FIG_HIT', ['figSvg', 'figHit', 'figLayout', 'figFromPx'].every(k => typeof T[k] === 'function') && T.FIG_HIT && T.FIG_HIT.zone === 22);
  if (typeof T.figSvg !== 'function') return done();
  const t0 = Date.now(), real = suite({ figSvg: T.figSvg, figHit: T.figHit, figTouch: T.figTouch, figLayout: T.figLayout }, Number(process.env.GEO_N) || 50);
  real.forEach(([n, c, x]) => check(n, c, x));
  console.log('(batterie réelle : ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');

  /* ---------- largeur et mise en page ---------- */
  { const q = rangeQs('pts', 3, 1, 5)[0], vbw = w => Number((parse(T.figSvg(q.fig, { width: w })).documentElement.getAttribute('viewBox') || '').split(' ')[2]);
    check('largeur : par défaut 358 (390 − marges de page), plafonnée à 390, plancher 240, valeur absurde ignorée', vbw() === 358 && vbw(999) === 390 && vbw(100) === 240 && vbw(NaN) === 358 && vbw('x') === 358 && vbw(300) === 300, [vbw(), vbw(999), vbw(100), vbw(NaN)].join());
    const lay = T.figLayout(q.fig, 358), p = q.fig.points[0], back = T.figFromPx(lay, lay.X(p.x), lay.Y(p.y));
    check('figLayout / figFromPx : aller-retour exact et échelle entière-lisible', Math.abs(back.x - p.x) < 1e-9 && Math.abs(back.y - p.y) < 1e-9 && lay.W === 358 && lay.u > 20 && lay.pw <= lay.W);
    for (const fam of [['pts', 1], ['pts', 2], ['pts', 3], ['dds', 1], ['dds', 4]]) { const qq = rangeQs(fam[0], fam[1], 1, 9)[0], l = T.figLayout(qq.fig, 358);
      check('mise en page ' + fam.join(' P') + ' : tient dans 390 sans défilement horizontal', l.ox >= 0 && l.ox + l.pw <= l.W && l.W <= 390 && l.H > 100 && l.H < 420, J([l.W, l.H, l.u])); } }

  /* ---------- fichiers, CSS, contraste ---------- */
  const css = fs.readFileSync(dir + 'styles.css', 'utf8'), src = fs.readFileSync(dir + 'geofig.js', 'utf8'), html = fs.readFileSync(dir + 'index.html', 'utf8'), sw = fs.readFileSync(dir + 'sw.js', 'utf8');
  check('index.html : geofig.js entre geo.js et app.js', html.indexOf('src="geo.js"') > 0 && html.indexOf('src="geofig.js"') > html.indexOf('src="geo.js"') && html.indexOf('src="geofig.js"') < html.indexOf('src="app.js"'));
  check('sw.js : ASSETS contient geofig.js après geo.js', sw.indexOf("'geofig.js'") > sw.indexOf("'geo.js'") && sw.indexOf("'geofig.js'") < sw.indexOf("'app.js'"));
  { const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    check('geofig.js : pur (ni DOM, ni stockage, ni horloge, ni hasard)', !/\b(document|window|localStorage|sessionStorage|navigator|db|Date|Math\.random|setTimeout)\b/.test(code)); }
  const rule = sel => { const i = css.indexOf('\n' + sel + ' {'); return i < 0 ? '' : css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)); };
  check('CSS : zones d\'objets non interactives (le toucher est résolu par figHit, pas par l\'ordre du DOM), cases d\'intersection actives', /pointer-events: none/.test(rule('.gfig-hito')) && /pointer-events: all/.test(rule('.gfig-hitg')));
  check('CSS : figure à 100 % de largeur, toucher sans zoom, pas de sélection de texte', /width: 100%/.test(rule('.gfig')) && /touch-action: manipulation/.test(rule('.gfig')) && /user-select: none/.test(rule('.gfig')) && /max-width: 390px/.test(rule('.gfig')));
  check('CSS : classes de rendu définies', ['.gfig-stroke', '.gfig-halo', '.gfig-pt', '.gfig-lbl', '.gfig-num', '.gfig-curr', '.gfig-pill', '.gfig-solh', '.gfig-solr', '.gfig-solp'].every(c => css.includes(c + ',') || css.includes(c + ' {') || css.includes(c + ' ')), '');
  check('CSS : couleurs = variables du thème, aucune couleur en dur dans le bloc des figures', (() => { const i = css.indexOf('Atelier de géométrie : figures'), blk = css.slice(i, css.indexOf('fin figures', i)); return i > 0 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(blk); })());
  check('CSS : sélection = épaisseur (attribut) + halo en pointillés, solution = trait plein large + pointillés ronds (≠ sélection)', /stroke-linecap: round/.test(rule('.gfig-sold')) && /stroke-linecap: butt/.test(rule('.gfig-halo')));
  { const blockOf = start => { const i = css.indexOf(start); return css.slice(css.indexOf('{', i) + 1, css.indexOf('}', i)); };
    const vars = txt => Object.fromEntries([...txt.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map(m => [m[1], m[2]]));
    const di = css.indexOf('@media (prefers-color-scheme: dark)'), light = vars(blockOf(':root {')), dk = vars(css.slice(di, di + 700));
    const themes = { 'parchemin (clair)': light, 'parchemin (sombre)': Object.assign({}, light, dk), 'système': Object.assign({}, light, vars(blockOf('html[data-theme="systeme"] {'))), 'anime': Object.assign({}, light, vars(blockOf('html[data-theme="anime"] {'))) };
    const rgb = hx => [1, 3, 5].map(i => parseInt(hx.slice(i, i + 2), 16)), mix = (a, pct, b) => rgb(a).map((v, i) => v * pct / 100 + rgb(b)[i] * (100 - pct) / 100);
    const lum = c => { const l = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * l[0] + .7152 * l[1] + .0722 * l[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const gf = rule('.gfig'), m = /--g-sol:\s*color-mix\(in srgb,\s*var\(--ok\)\s*(\d+)%,\s*var\(--text\)\)/.exec(gf);
    check('CSS : --g-obj = --link, --g-sol = mélange ok/texte (lu dans le CSS)', /--g-obj:\s*var\(--link\)/.test(gf) && !!m, gf.slice(0, 200));
    const opM = /stroke-opacity:\s*([\d.]+)/.exec(rule('.gfig-solh')), op = opM ? Number(opM[1]) : 0;
    for (const [tn, v] of Object.entries(themes)) {
      const band = m ? mix(v.ok, Number(m[1]), v.text).map((c, i) => c * op + rgb(v.card)[i] * (1 - op)) : [0, 0, 0];
      check('contraste ≥ 3:1 de la bande de solution (graphique porteur d\'information) : thème ' + tn + ' (' + ratio(band, rgb(v.card)).toFixed(1) + ':1)', ratio(band, rgb(v.card)) >= 3 && op > 0, String(op));
      const bgs = [v.card], tok = { texte: rgb(v.text), graduations: rgb(v.muted), 'objets et viseur (--link)': rgb(v.link), solution: m ? mix(v.ok, Number(m[1]), v.text) : rgb(v.ok) };
      const worst = Object.entries(tok).map(([n, c]) => [n, Math.min(...bgs.map(b => ratio(c, rgb(b))))]).sort((a, b) => a[1] - b[1])[0];
      check('contraste ≥ 4,5 sur le fond de la figure : thème ' + tn + ' (pire cas ' + worst[0] + ' ' + worst[1].toFixed(1) + ':1)', worst[1] >= 4.5, J(v)); } }

  /* ---------- mutations : chacune doit faire échouer la batterie ---------- */
  const esc = /const esc = [^\n]+/.exec(fs.readFileSync(dir + 'core.js', 'utf8'))[0];
  const geoSrc = fs.readFileSync(dir + 'geo.js', 'utf8');
  const load = text => vm.runInNewContext(esc + '\n' + geoSrc + '\n' + text + '\n;({figSvg,figHit,figTouch,figLayout})', {});
  const muts = [
    ['étiquette du côté opposé en y', s => s.replace('lay.Y(p.y + p.ly * GEO_L.off / 100)', 'lay.Y(p.y - p.ly * GEO_L.off / 100)')],
    ['pastille de solution (y ; x)', s => s.replace("const txt = '✓ ' + '(' + geoNum(p.x) + ' ; ' + geoNum(p.y) + ')';", "const txt = '✓ ' + '(' + geoNum(p.y) + ' ; ' + geoNum(p.x) + ')';")],
    ['pastille du viseur (y ; x)', s => s.replace("const txt = '(' + geoNum(x) + ' ; ' + geoNum(y) + ')', bw", "const txt = '(' + geoNum(y) + ' ; ' + geoNum(x) + ')', bw")],
    ['anneau de solution décalé', s => s.replace('class="gfig-sol gfig-solr" cx="${figN(cx)}"', 'class="gfig-sol gfig-solr" cx="${figN(cx + 5)}"')],
    ['anneau du viseur décalé', s => s.replace('class="gfig-curr" cx="${figN(cx)}"', 'class="gfig-curr" cx="${figN(cx + 5)}"')],
    ['noms de l\'aria-label dans l\'ordre du moteur', s => s.replace('.map(String).sort(figCmp);', '.map(String);')],
    ['points dessinés dans l\'ordre du moteur', s => s.replace('.sort((a, b) => figCmp(a.label, b.label) || figCmp(a.id, b.id));', ';')],
    ['objets dessinés dans l\'ordre du moteur', s => s.replace('geoObjs(fig).sort((a, b) => figCmp(a.o.id, b.o.id)), sel', 'geoObjs(fig), sel')],
    ['pointillés de solution sous le trait (masqués)', s => s.replace("over.push(figLine('gfig-sol gfig-sold'", "under.push(figLine('gfig-sol gfig-sold'")],
    ['figTouch sans l\'échelle d\'affichage', s => s.replace('lay.u * s)', 'lay.u)')],
    ['figTouch sans le centrage', s => s.replace('px = (relX - (svgW - lay.W * s) / 2) / s', 'px = relX / s')],
    ['toucher résolu dans l\'ordre des objets (pas par la distance)', s => s.replace('.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))', '.sort(() => 0)')],
    ['marqueur partagé ignoré', s => s.replace('n >= 2 &&', 'n >= 99 &&')],
    ['pas de règle d\'égalité de distance', s => s.replace('near[1].d - near[0].d >= FIG_HIT.tie', 'true')],
    ['intersection : arrondi vers le bas', s => s.replace('Math.floor(x + .5)', 'Math.floor(x)')],
    ['zone tactile trop étroite (30)', s => s.replace('width: 48', 'width: 30')],
    ['le type de l\'objet dans un data-*', s => s.replace('data-oid="${esc(u.o.id)}"', 'data-oid="${esc(u.o.id)}" data-kind="${u.kind}"')],
    ['le type de l\'objet dans une classe', s => s.replace('class="gfig-o${sel ? \' sel\' : \'\'}"', 'class="gfig-o ${u.kind}${sel ? \' sel\' : \'\'}"')],
    ['coordonnées des points dans l\'aria-label', s => s.replace("map(p => p && p.label).filter(Boolean)", "map(p => p && p.label + ' ' + p.x + ' ; ' + p.y).filter(Boolean)")],
    ['sélection sans épaisseur', s => s.replace('w = sel ? 6 : 3', 'w = 3')],
    ['sélection par la couleur seule (pas de halo)', s => s.replace("${sel ? figLine('gfig-halo', e.p, e.q, 16, ' stroke-dasharray=\"7 5\"') : ''}", '')],
    ['la solution change aussi la sélection', s => s.replace('sel = new Set(Array.isArray(ui.sel) ? ui.sel : [])', 'sel = new Set(ui.reveal && ui.reveal.objs ? ui.reveal.objs : Array.isArray(ui.sel) ? ui.sel : [])')],
    ['élément de solution sans la classe gfig-sol', s => s.replace("figLine('gfig-sol gfig-solh', e.p, e.q, 17)", "figLine('gfig-solh', e.p, e.q, 17)")],
    ['viseur non ramené dans le repère', s => s.replace('const x = Math.min(lay.xmax, Math.max(lay.xmin, Number(c.x))), y = Math.min(lay.ymax, Math.max(lay.ymin, Number(c.y)));', 'const x = Number(c.x), y = Number(c.y);')],
    ['viseur sans coordonnées', s => s.replace('text-anchor="middle">${txt}</text>` : \'\')', 'text-anchor="middle"></text>` : \'\')')],
    ['viseur : étiquette toujours affichée (cursorLabel ignoré)', s => s.replace('(label ? `<rect class="gfig-pill"', '(true ? `<rect class="gfig-pill"')],
    ['viseur : cursorLabel vrai par défaut', s => s.replace('ui.cursorLabel === true', 'ui.cursorLabel !== false')],
    ['figSvg impure (horloge dans la sortie)', s => s.replace('data-u="${figN(lay.u)}"', 'data-u="${figN(lay.u)}" data-t="${Math.random()}"')],
    ['largeur de viewBox non plafonnée', s => s.replace('Math.min(FIG_WMAX, Math.max(FIG_WMIN, n))', 'n')],
    ['une zone d\'objet en double', s => s.replace('`<g class="gfig-hit">${hitO}${hitC}${hitG}</g></svg>`', '`<g class="gfig-hit">${hitO}${hitO}${hitC}${hitG}</g></svg>`')],
    ['étiquette de point absente', s => s.replace('const labels = pts.filter(geoDirOk)', 'const labels = pts.filter(() => false)')],
    ['rayon d\'une demi-droite pris pour une droite (distance)', s => s.replace("if (u.kind !== 'line') t = Math.max(0, t);", '')]
  ];
  for (const [name, f] of muts) {
    const m = f(src); let res, status;
    if (m === src) { check('mutation applicable : ' + name, false, 'motif introuvable dans geofig.js'); continue; }
    try { res = suite(load(m), 4); status = res.some(([, c]) => !c); } catch (e) { status = true; }
    check('mutation détectée : ' + name, status);
  }
  done();
})();
