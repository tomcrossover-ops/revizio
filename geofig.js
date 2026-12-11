/* Révizio — Atelier de géométrie : rendu SVG des figures (fonctions pures, aucune dépendance à l'état ni au DOM).
   Dépend de core.js (esc), de geo.js (GEO_L, geoNum, geoViewOf, geoObjs).
   figSvg(fig, ui) → chaîne SVG ; ui = { sel?: id[], cursor?: {x,y}|null, cursorLabel?: boolean (étiquette « (x ; y) » du viseur, fausse par défaut), reveal?: sol|null, width?: nombre }.
   figTouch(fig, svgW, svgH, relX, relY, vbWidth) → { obj?, gx?, gy?, miss } : point d'entrée de l'écran (pixels relatifs au SVG → figHit).
   figLayout(fig, width) / figFromPx(lay, px, py) : passage entre l'espace du SVG (unités du viewBox) et celui de la figure.
   figHit(fig, x, y, pxPerUnit) → { obj?, gx?, gy? } : ce qu'un toucher désigne (x, y en unités de la figure, pxPerUnit = pixels réels par unité).

   Règles de conception :
   - Rien dans le SVG ne dit ce qu'est un objet (ni type, ni notation, ni classe nommée d'après son type) : les noms de classes sont génériques et
     l'aria-label ne contient que le contexte (nom du repère, lettres des points, jamais de coordonnées ni de nombre d'objets).
   - Un toucher est résolu par la DISTANCE EXACTE au trait (figHit), jamais par l'ordre du DOM. Les zones `data-obj` (≥ 44 unités de large) déclarent
     ce qui est touchable mais sont en `pointer-events: none` (styles.css) : l'écran écoute le SVG, convertit le toucher (figFromPx) et appelle figHit.
     Un toucher sur le marqueur d'un point partagé par plusieurs objets, ou à égale distance de deux traits, ne désigne aucun objet.
   - Les zones `data-gx`/`data-gy` partagent le repère en cases entières centrées sur les intersections (le pourtour déborde d'une demi-case dans les marges, comme figHit) :
     le toucher désigne toujours l'intersection la plus proche (donc des cases de la taille d'une unité, non de 44 px : le viseur et ses flèches garantissent la précision). */
'use strict';

const FIG_W = 358, FIG_WMIN = 240, FIG_WMAX = 390; // 358 = 390 − 2 × 16 px de marge de la page
const FIG_UMAX = 48; // pixels maxi par unité (repère 0–6)
const FIG_HIT = { zone: 22, shared: 14, tie: 1.5, width: 48 }; // px : demi-largeur de la zone tactile d'un trait ; rayon du marqueur partagé ; écart d'ambiguïté ; largeur déclarée (≥ 44 même réduite de 8 % sur un petit écran)
const FIG_MARGIN = { grid: { l: 30, r: 26, t: 24, b: 28 }, view: { l: 8, r: 8, t: 8, b: 8 } };

/* Aucun ordre d'entrée ne doit sortir dans le SVG (le moteur range les points [origine, passage, leurre…]) : points triés par nom, objets par identifiant */
const figCmp = (a, b) => { a = String(a); b = String(b); return a.localeCompare(b, 'fr', { numeric: true }) || (a < b ? -1 : a > b ? 1 : 0); };
const figN = v => { const s = Math.round(v * 100) / 100; return String(s === 0 ? 0 : s); }; // jamais « -0 »
const figClampW = w => { const n = Number(w); return Number.isFinite(n) ? Math.min(FIG_WMAX, Math.max(FIG_WMIN, n)) : FIG_W; };

/* zone visible : repère, sinon `fig.view`, sinon boîte englobante des points (garde-fou) */
function figBox(fig) {
  const g = fig && fig.grid, v = g || geoViewOf(fig);
  if (v) return { xmin: v.xmin, xmax: v.xmax, ymin: v.ymin, ymax: v.ymax, grid: !!g, labels: !!(g && g.labels) };
  const ps = (fig && Array.isArray(fig.points) ? fig.points : []).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y));
  const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
  return { xmin: Math.min(0, ...xs) - 1, xmax: Math.max(1, ...xs) + 1, ymin: Math.min(0, ...ys) - 1, ymax: Math.max(1, ...ys) + 1, grid: false, labels: false };
}

function figLayout(fig, width) {
  const W = figClampW(width), b = figBox(fig), m = b.grid ? FIG_MARGIN.grid : FIG_MARGIN.view;
  const xr = b.xmax - b.xmin, yr = b.ymax - b.ymin, avail = W - m.l - m.r;
  const u = Math.floor(Math.min(FIG_UMAX, avail / xr) * 100) / 100, pw = xr * u, ph = yr * u;
  const ox = m.l + (avail - pw) / 2, oy = m.t, H = oy + ph + m.b;
  return { W, H: Math.round(H * 100) / 100, u, ox, oy, pw, ph, xmin: b.xmin, xmax: b.xmax, ymin: b.ymin, ymax: b.ymax, grid: b.grid, labels: b.labels,
    X: x => ox + (x - b.xmin) * u, Y: y => oy + (b.ymax - y) * u };
}
const figFromPx = (lay, px, py) => ({ x: lay.xmin + (px - lay.ox) / lay.u, y: lay.ymax - (py - lay.oy) / lay.u });

/* ---------- Toucher : distance exacte au trait ---------- */
/* distance d'un point P au trait de l'objet (unités de la figure) : droite entière, demi-droite depuis A, segment [A B] */
function figDist(u, P) {
  const A = u.A, B = u.B, dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy;
  let t = ((P.x - A.x) * dx + (P.y - A.y) * dy) / l2;
  if (u.kind !== 'line') t = Math.max(0, t);
  if (u.kind === 'segment') t = Math.min(1, t);
  return Math.hypot(P.x - (A.x + t * dx), P.y - (A.y + t * dy));
}
function figHit(fig, x, y, pxPerUnit) {
  const out = {}, ppu = Number(pxPerUnit);
  if (!fig || !Number.isFinite(x) || !Number.isFinite(y) || !(ppu > 0)) return out;
  const g = fig.grid;
  if (g && x >= g.xmin - .5 && x <= g.xmax + .5 && y >= g.ymin - .5 && y <= g.ymax + .5) {
    out.gx = Math.min(g.xmax, Math.max(g.xmin, Math.floor(x + .5))); out.gy = Math.min(g.ymax, Math.max(g.ymin, Math.floor(y + .5)));
  }
  const us = geoObjs(fig), P = { x, y };
  /* marqueur d'un point partagé par au moins deux objets : le toucher ne choisit rien */
  const ends = new Map();
  us.forEach(u => [u.A, u.B].forEach(p => ends.set(p, (ends.get(p) || 0) + 1)));
  for (const [p, n] of ends) if (n >= 2 && Math.hypot(p.x - x, p.y - y) * ppu <= FIG_HIT.shared) return out;
  const near = us.map(u => ({ id: u.o.id, d: figDist(u, P) * ppu })).filter(c => c.d <= FIG_HIT.zone).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (near.length && (near.length === 1 || near[1].d - near[0].d >= FIG_HIT.tie)) out.obj = near[0].id; // deux traits à égale distance : aucun
  return out;
}

/* toucher en pixels RELATIFS AU SVG (clientX − rect.left, clientY − rect.top) ; svgW × svgH = taille affichée du SVG ; vbWidth = largeur du viewBox demandée à figSvg
   (ui.width, 358 par défaut). L'échelle est celle de preserveAspectRatio « meet » (le plus petit rapport, contenu centré). → { obj?, gx?, gy?, miss } ; miss = rien de touché. */
function figTouch(fig, svgW, svgH, relX, relY, vbWidth) {
  const miss = { miss: true };
  if (!fig || ![svgW, svgH, relX, relY].every(Number.isFinite) || svgW <= 0 || svgH <= 0) return miss;
  const lay = figLayout(fig, vbWidth), s = Math.min(svgW / lay.W, svgH / lay.H), px = (relX - (svgW - lay.W * s) / 2) / s, py = (relY - (svgH - lay.H * s) / 2) / s;
  if (px < 0 || py < 0 || px > lay.W || py > lay.H) return miss;
  const f = figFromPx(lay, px, py), hit = figHit(fig, f.x, f.y, lay.u * s);
  return Object.assign({}, hit, { miss: hit.obj === undefined && hit.gx === undefined });
}

/* ---------- Dessin ---------- */
/* extrémités du trait d'un objet en pixels du SVG : une droite (ou une demi-droite) est prolongée jusqu'aux bords de la zone visible */
function figEnds(lay, u) {
  const a = { x: lay.X(u.A.x), y: lay.Y(u.A.y) }, b = { x: lay.X(u.B.x), y: lay.Y(u.B.y) }, dx = b.x - a.x, dy = b.y - a.y;
  const x0 = lay.ox + 1.5, x1 = lay.ox + lay.pw - 1.5, y0 = lay.oy + 1.5, y1 = lay.oy + lay.ph - 1.5;
  let lo = -Infinity, hi = Infinity;
  const slab = (p, d, mn, mx) => { if (d === 0) return; const t1 = (mn - p) / d, t2 = (mx - p) / d; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); };
  slab(a.x, dx, x0, x1); slab(a.y, dy, y0, y1);
  const t0 = u.kind === 'line' ? lo : 0, t1 = u.kind === 'segment' ? 1 : hi, len = Math.hypot(dx, dy);
  return { p: { x: a.x + t0 * dx, y: a.y + t0 * dy }, q: { x: a.x + t1 * dx, y: a.y + t1 * dy }, d: { x: dx / len, y: dy / len }, a, b, open0: u.kind === 'line', open1: u.kind !== 'segment' };
}
const figArrow = (tip, d, s) => { const bx = tip.x - d.x * 10 * s, by = tip.y - d.y * 10 * s, nx = -d.y * 5 * s, ny = d.x * 5 * s; return `<polygon class="gfig-arrow" points="${figN(tip.x)},${figN(tip.y)} ${figN(bx + nx)},${figN(by + ny)} ${figN(bx - nx)},${figN(by - ny)}"/>`; };
const figBar = (p, d, w) => `<line class="gfig-bar" x1="${figN(p.x - d.y * 8)}" y1="${figN(p.y + d.x * 8)}" x2="${figN(p.x + d.y * 8)}" y2="${figN(p.y - d.x * 8)}" stroke-width="${w}"/>`;
const figLine = (cls, p, q, w, extra) => `<line class="${cls}" x1="${figN(p.x)}" y1="${figN(p.y)}" x2="${figN(q.x)}" y2="${figN(q.y)}" stroke-width="${w}"${extra || ''}/>`;

/* un objet : trait, flèches aux bouts ouverts, barre à l'origine d'une demi-droite et aux deux extrémités d'un segment ; sélectionné : trait plus épais + halo en pointillés */
function figObjSvg(lay, u, sel) {
  const e = figEnds(lay, u), w = sel ? 6 : 3, s = sel ? 1.25 : 1;
  const tipP = e.open0 ? figArrow(e.p, { x: -e.d.x, y: -e.d.y }, s) : '', tipQ = e.open1 ? figArrow(e.q, e.d, s) : '';
  const p = e.open0 ? { x: e.p.x + e.d.x * 9 * s, y: e.p.y + e.d.y * 9 * s } : e.p, q = e.open1 ? { x: e.q.x - e.d.x * 9 * s, y: e.q.y - e.d.y * 9 * s } : e.q;
  const bars = (u.kind === 'ray' ? figBar(e.p, e.d, sel ? 5 : 3) : '') + (u.kind === 'segment' ? figBar(e.p, e.d, sel ? 5 : 3) + figBar(e.q, e.d, sel ? 5 : 3) : '');
  return `<g class="gfig-o${sel ? ' sel' : ''}" data-oid="${esc(u.o.id)}">${sel ? figLine('gfig-halo', e.p, e.q, 16, ' stroke-dasharray="7 5"') : ''}${figLine('gfig-stroke', p, q, w)}${tipP}${tipQ}${bars}</g>`;
}

function figAxes(lay) {
  const X = lay.X, Y = lay.Y, g = [], axX = lay.xmin <= 0 && lay.xmax >= 0 ? 0 : lay.xmin, axY = lay.ymin <= 0 && lay.ymax >= 0 ? 0 : lay.ymin;
  for (let i = lay.xmin; i <= lay.xmax; i++) g.push(`<line class="gfig-gl" x1="${figN(X(i))}" y1="${figN(Y(lay.ymax))}" x2="${figN(X(i))}" y2="${figN(Y(lay.ymin))}"/>`);
  for (let j = lay.ymin; j <= lay.ymax; j++) g.push(`<line class="gfig-gl" x1="${figN(X(lay.xmin))}" y1="${figN(Y(j))}" x2="${figN(X(lay.xmax))}" y2="${figN(Y(j))}"/>`);
  const tx = X(lay.xmax) + 9, ty = Y(lay.ymax) - 9;
  g.push(`<line class="gfig-axis" x1="${figN(X(lay.xmin))}" y1="${figN(Y(axY))}" x2="${figN(tx - 6)}" y2="${figN(Y(axY))}" stroke-width="2"/>`);
  g.push(`<line class="gfig-axis" x1="${figN(X(axX))}" y1="${figN(Y(lay.ymin))}" x2="${figN(X(axX))}" y2="${figN(ty + 6)}" stroke-width="2"/>`);
  g.push(`<polygon class="gfig-arrow ax" points="${figN(tx)},${figN(Y(axY))} ${figN(tx - 10)},${figN(Y(axY) - 4.5)} ${figN(tx - 10)},${figN(Y(axY) + 4.5)}"/>`);
  g.push(`<polygon class="gfig-arrow ax" points="${figN(X(axX))},${figN(ty)} ${figN(X(axX) - 4.5)},${figN(ty + 10)} ${figN(X(axX) + 4.5)},${figN(ty + 10)}"/>`);
  for (let i = lay.xmin; i <= lay.xmax; i++) g.push(`<line class="gfig-tick" x1="${figN(X(i))}" y1="${figN(Y(axY) - 4)}" x2="${figN(X(i))}" y2="${figN(Y(axY) + 4)}" stroke-width="2"/>`);
  for (let j = lay.ymin; j <= lay.ymax; j++) g.push(`<line class="gfig-tick" x1="${figN(X(axX) - 4)}" y1="${figN(Y(j))}" x2="${figN(X(axX) + 4)}" y2="${figN(Y(j))}" stroke-width="2"/>`);
  if (lay.labels) {
    for (let i = lay.xmin; i <= lay.xmax; i++) if (i !== 0) g.push(`<text class="gfig-num" x="${figN(X(i))}" y="${figN(Y(axY) + 17)}" text-anchor="middle">${geoNum(i)}</text>`);
    for (let j = lay.ymin; j <= lay.ymax; j++) if (j !== 0) g.push(`<text class="gfig-num" x="${figN(X(axX) - 8)}" y="${figN(Y(j) + 4)}" text-anchor="end">${geoNum(j)}</text>`);
    g.push(`<text class="gfig-num" x="${figN(X(axX) + 6)}" y="${figN(Y(axY) + 17)}" text-anchor="start">0</text>`);
  }
  g.push(`<text class="gfig-axn" x="${figN(tx + 10)}" y="${figN(Y(axY) + 5)}" text-anchor="middle">x</text>`);
  g.push(`<text class="gfig-axn" x="${figN(X(axX))}" y="${figN(ty - 6)}" text-anchor="middle">y</text>`);
  return g.join('');
}

/* Pastille (largeur w, hauteur h) autour du point (cx, cy) du SVG : huit positions essayées (dessus, dessous, droite, gauche, puis les quatre diagonales),
   celle qui recouvre le moins gagne (à égalité, la première). Obstacles : points et étiquettes, axes avec leurs graduations, anneau de la cible (poids 10),
   repères en pointillés (poids ½). Le résultat reste dans le viewBox. */
function figPillPos(lay, fig, cx, cy, w, h, gap) {
  const u = lay.u, fs = Math.max(13, Math.min(20, Math.floor(u * .5))), axX = lay.xmin <= 0 && lay.xmax >= 0 ? 0 : lay.xmin, axY = lay.ymin <= 0 && lay.ymax >= 0 ? 0 : lay.ymin, ax = lay.X(axX), ay = lay.Y(axY);
  const obs = [[lay.ox - 4, ay - 8, lay.pw + 32, lay.labels ? 34 : 16, 1], [lay.labels ? ax - 38 : ax - 8, lay.oy - 14, lay.labels ? 46 : 16, lay.ph + 22, 1],
    [cx - gap + 3, cy - gap + 3, 2 * gap - 6, 2 * gap - 6, 10], [cx - 2, Math.min(cy, ay), 4, Math.abs(cy - ay), .5], [Math.min(cx, ax), cy - 2, Math.abs(cx - ax), 4, .5]];
  (Array.isArray(fig.points) ? fig.points : []).forEach(p => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    obs.push([lay.X(p.x) - 7, lay.Y(p.y) - 7, 14, 14, 3]);
    if (geoDirOk(p)) { const lw = String(p.label).length * fs * .7 + 6, lh = fs + 4; { const d = GEO_L.off / 100; obs.push([lay.X(p.x + d * p.lx) - lw / 2, lay.Y(p.y + d * p.ly) - lh / 2, lw, lh, 3]); } }
  });
  const ov = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
  const cl = (x, y) => [Math.min(lay.W - w - 4, Math.max(4, x)), Math.min(lay.H - h - 2, Math.max(2, y)), w, h];
  const cands = [cl(cx - w / 2, cy - gap - h), cl(cx - w / 2, cy + gap), cl(cx + gap, cy - h / 2), cl(cx - gap - w, cy - h / 2),
    cl(cx + 4, cy - gap - h), cl(cx - 4 - w, cy - gap - h), cl(cx + 4, cy + gap), cl(cx - 4 - w, cy + gap)];
  let best = cands[0], bs = Infinity;
  cands.forEach(c => { const sc = obs.reduce((a, o) => a + ov(c, o) * o[4], 0); if (sc < bs - 1e-9) { bs = sc; best = c; } });
  return { x: best[0], y: best[1] };
}

/* le viseur : anneau + croix, repères en pointillés jusqu'aux axes, étiquette « (x ; y) » (ui.cursorLabel) */
function figCursorSvg(lay, c, fig, label) { // label : étiquette « (x ; y) » seulement si demandée (palier 1) : ailleurs, les coordonnées se lisent sur les axes
  const x = Math.min(lay.xmax, Math.max(lay.xmin, Number(c.x))), y = Math.min(lay.ymax, Math.max(lay.ymin, Number(c.y)));
  if (!Number.isFinite(x) || !Number.isFinite(y)) return '';
  const cx = lay.X(x), cy = lay.Y(y), axX = lay.xmin <= 0 && lay.xmax >= 0 ? 0 : lay.xmin, axY = lay.ymin <= 0 && lay.ymax >= 0 ? 0 : lay.ymin;
  const txt = '(' + geoNum(x) + ' ; ' + geoNum(y) + ')', bw = Math.round(txt.length * 8.6 + 18), bh = 26;
  const pos = label ? figPillPos(lay, fig || {}, cx, cy, bw, bh, 20) : { x: 0, y: 0 }, bx = pos.x, by = pos.y;
  return `<g class="gfig-cur"><line class="gfig-curg" x1="${figN(cx)}" y1="${figN(cy)}" x2="${figN(cx)}" y2="${figN(lay.Y(axY))}" stroke-width="2" stroke-dasharray="4 4"/>` +
    `<line class="gfig-curg" x1="${figN(cx)}" y1="${figN(cy)}" x2="${figN(lay.X(axX))}" y2="${figN(cy)}" stroke-width="2" stroke-dasharray="4 4"/>` +
    `<circle class="gfig-curr" cx="${figN(cx)}" cy="${figN(cy)}" r="11" stroke-width="3.5"/>` +
    `<line class="gfig-curx" x1="${figN(cx - 16)}" y1="${figN(cy)}" x2="${figN(cx + 16)}" y2="${figN(cy)}" stroke-width="2.5"/><line class="gfig-curx" x1="${figN(cx)}" y1="${figN(cy - 16)}" x2="${figN(cx)}" y2="${figN(cy + 16)}" stroke-width="2.5"/>` +
    (label ? `<rect class="gfig-pill" x="${figN(bx)}" y="${figN(by)}" width="${bw}" height="${bh}" rx="8" stroke-width="2"/><text class="gfig-pillt" x="${figN(bx + bw / 2)}" y="${figN(by + 18)}" text-anchor="middle">${txt}</text>` : '') + '</g>';
}

/* la solution (après le second échec) : tout ce qui est ajouté porte la classe `gfig-sol` ; rien d'autre ne change dans le SVG */
function figRevealSvg(lay, fig, rev) { // fig : aussi pour éviter les points et étiquettes
  const under = [], over = [], us = geoObjs(fig);
  (Array.isArray(rev.objs) ? [...rev.objs].sort(figCmp) : []).forEach(id => {
    const u = us.find(v => v.o.id === id); if (!u) return;
    const e = figEnds(lay, u);
    under.push(figLine('gfig-sol gfig-solh', e.p, e.q, 17));
    over.push(figLine('gfig-sol gfig-sold', e.p, e.q, 5, ' stroke-dasharray="0.1 9"')); // pointillés ronds PAR-DESSUS le trait (couleur de la carte)
  });
  (Array.isArray(rev.points) ? [...rev.points].sort((a, b) => (a && b ? a.x - b.x || a.y - b.y : 0)) : []).forEach(p => {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    const cx = lay.X(p.x), cy = lay.Y(p.y), axX = lay.xmin <= 0 && lay.xmax >= 0 ? 0 : lay.xmin, axY = lay.ymin <= 0 && lay.ymax >= 0 ? 0 : lay.ymin;
    if (lay.grid) over.push(`<line class="gfig-sol gfig-solg" x1="${figN(cx)}" y1="${figN(cy)}" x2="${figN(cx)}" y2="${figN(lay.Y(axY))}" stroke-width="2" stroke-dasharray="2 5"/>`,
      `<line class="gfig-sol gfig-solg" x1="${figN(cx)}" y1="${figN(cy)}" x2="${figN(lay.X(axX))}" y2="${figN(cy)}" stroke-width="2" stroke-dasharray="2 5"/>`);
    over.push(`<circle class="gfig-sol gfig-solr" cx="${figN(cx)}" cy="${figN(cy)}" r="12" stroke-width="3.5" stroke-dasharray="5 4"/>`);
    if (lay.grid) over.push(`<circle class="gfig-sol gfig-sold2" cx="${figN(cx)}" cy="${figN(cy)}" r="3.5"/>`);
    const txt = '✓ ' + '(' + geoNum(p.x) + ' ; ' + geoNum(p.y) + ')';
    if (lay.grid) { const bw = Math.round(txt.length * 8.2 + 14), pos = figPillPos(lay, fig, cx, cy, bw, 24, 18), bx = pos.x, by = pos.y;
      over.push(`<rect class="gfig-sol gfig-solp" x="${figN(bx)}" y="${figN(by)}" width="${bw}" height="24" rx="7" stroke-width="2"/><text class="gfig-sol gfig-solt" x="${figN(bx + bw / 2)}" y="${figN(by + 17)}" text-anchor="middle">${txt}</text>`); }
  });
  return { under: under.join(''), over: over.join('') };
}

function figAria(fig, lay) {
  const names = (Array.isArray(fig.points) ? fig.points : []).map(p => p && p.label).filter(Boolean).map(String).sort(figCmp); // triés : l'ordre du moteur trahirait l'origine d'une demi-droite
  const ctx = lay.grid ? 'Repère gradué : l’axe horizontal, celui des abscisses, va de ' + geoNum(lay.xmin) + ' à ' + geoNum(lay.xmax) + ', l’axe vertical, celui des ordonnées, va de ' + geoNum(lay.ymin) + ' à ' + geoNum(lay.ymax) + '.' : 'Figure sans repère.';
  return ctx + (names.length ? ' Points : ' + names.join(', ') + '.' : '');
}

function figSvg(fig, ui) {
  ui = ui || {};
  if (!fig || typeof fig !== 'object') return '';
  const lay = figLayout(fig, ui.width), us = geoObjs(fig).sort((a, b) => figCmp(a.o.id, b.o.id)), sel = new Set(Array.isArray(ui.sel) ? ui.sel : []);
  const pts = (Array.isArray(fig.points) ? fig.points : []).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)).sort((a, b) => figCmp(a.label, b.label) || figCmp(a.id, b.id));
  const fs = Math.max(13, Math.min(20, Math.floor(lay.u * .5)));
  const rev = ui.reveal && typeof ui.reveal === 'object' ? figRevealSvg(lay, fig, ui.reveal) : null;
  const frame = lay.grid ? '' : `<rect class="gfig-frame" x="${figN(lay.ox)}" y="${figN(lay.oy)}" width="${figN(lay.pw)}" height="${figN(lay.ph)}" rx="6"/>`;
  const objs = us.filter(u => !sel.has(u.o.id)).concat(us.filter(u => sel.has(u.o.id))).map(u => figObjSvg(lay, u, sel.has(u.o.id))).join(''); // les sélectionnés par-dessus
  const marks = pts.map(p => `<circle class="gfig-pt" cx="${figN(lay.X(p.x))}" cy="${figN(lay.Y(p.y))}" r="4.5"/>`).join('');
  const labels = pts.filter(geoDirOk).map(p => `<text class="gfig-lbl" x="${figN(lay.X(p.x + p.lx * GEO_L.off / 100))}" y="${figN(lay.Y(p.y + p.ly * GEO_L.off / 100))}" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${esc(p.label)}</text>`).join('');
  const cur = ui.cursor && lay.grid ? figCursorSvg(lay, ui.cursor, fig, ui.cursorLabel === true) : '';
  const hitO = us.map(u => { const e = figEnds(lay, u); return figLine('gfig-hito', e.p, e.q, FIG_HIT.width, ` data-obj="${esc(u.o.id)}" stroke-linecap="round"`); }).join('');
  let hitG = '';
  if (lay.grid) for (let i = lay.xmin; i <= lay.xmax; i++) for (let j = lay.ymin; j <= lay.ymax; j++) {
    const x0 = lay.X(i) - lay.u / 2, x1 = lay.X(i) + lay.u / 2, y0 = lay.Y(j) - lay.u / 2, y1 = lay.Y(j) + lay.u / 2; // cases entières, y compris sur le pourtour (dans les marges) : même règle que figHit (demi-case au-delà du repère)
    hitG += `<rect class="gfig-hitg" data-gx="${i}" data-gy="${j}" x="${figN(x0)}" y="${figN(y0)}" width="${figN(x1 - x0)}" height="${figN(y1 - y0)}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" class="gfig" role="img" aria-label="${esc(figAria(fig, lay))}" viewBox="0 0 ${figN(lay.W)} ${figN(lay.H)}" data-u="${figN(lay.u)}">` +
    frame + (lay.grid ? `<g class="gfig-axes">${figAxes(lay)}</g>` : '') + (rev && rev.under ? `<g class="gfig-sol">${rev.under}</g>` : '') +
    `<g class="gfig-objs">${objs}</g><g class="gfig-pts">${marks}${labels}</g>` + (rev && rev.over ? `<g class="gfig-sol">${rev.over}</g>` : '') + cur +
    `<g class="gfig-hit">${hitO}${hitG}</g></svg>`;
}
