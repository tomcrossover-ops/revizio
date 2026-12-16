/* Révizio — Atelier de géométrie : rendu SVG des figures (fonctions pures, aucune dépendance à l'état ni au DOM).
   Dépend de core.js (esc), de geo.js (GEO_L, geoNum, geoViewOf, geoObjs).
   figSvg(fig, ui) → chaîne SVG ; ui = { sel?: id[], cursor?: {x,y}|null, cursorLabel?: boolean (étiquette « (x ; y) » du viseur, fausse par défaut), reveal?: sol|null, width?: nombre, wrong?: id[] (pla : repères déjà essayés, marqués d'une croix) }.
   figTouch(fig, svgW, svgH, relX, relY, vbWidth) → { obj?, gx?, gy?, miss } : point d'entrée de l'écran (pixels relatifs au SVG → figHit).
   figLayout(fig, width) / figFromPx(lay, px, py) : passage entre l'espace du SVG (unités du viewBox) et celui de la figure.
   figHit(fig, x, y, pxPerUnit) → { obj?, gx?, gy?, cand? } : ce qu'un toucher désigne (x, y en unités de la figure, pxPerUnit = pixels réels par unité).
   Droite à marques (pla, `fig.cands`) : les marques sont des anneaux IDENTIQUES (aucun attribut, aucune classe, aucun ordre ne dit lesquelles sont valables ; A et B sont des marques comme les autres, avec leur lettre) ;
   la figure est cadrée sur la droite (boîte des marques ± 0,6 unité en x, ± 1,1 en y : le pas des marques reste ≥ 36 px à 390 px, la vue 12 × 8 du moteur ne sert qu'à valider les étiquettes) ;
   un toucher désigne toujours la marque la plus proche, tant qu'elle est à moins de FIG_HIT.cand pixels (Valider confirme) ; plus loin : aucune (`cand` absent, `miss`). La marque choisie porte un « M ».

   Règles de conception :
   - Rien dans le SVG ne dit ce qu'est un objet (ni type, ni notation, ni classe nommée d'après son type) : les noms de classes sont génériques et
     l'aria-label ne contient que le contexte (nom du repère, lettres des points, jamais de coordonnées ni de nombre d'objets).
   - Un toucher est résolu par la DISTANCE EXACTE au trait (figHit), jamais par l'ordre du DOM. Les zones `data-obj` (≥ 44 unités de large) déclarent
     ce qui est touchable mais sont en `pointer-events: none` (styles.css) : l'écran écoute le SVG, convertit le toucher (figFromPx) et appelle figHit.
     Un toucher sur le marqueur d'un point partagé par plusieurs objets, ou à égale distance de deux traits, ne désigne aucun objet.
   - Lot 2 : figures `par` (repère quadrillé sans nombres, droites obliques étiquetées `tag`, angle droit, parallélisme ; points `hidden` jamais dessinés) et `bis` (`fig.angles` : rayons, arcs, hachures,
     mesures ; le dessin seul utilise cos/sin). Elles portent la classe `gfig-2` ; le rendu de pts/dds reste identique octet pour octet.
   - Les zones `data-gx`/`data-gy` partagent le repère en cases entières centrées sur les intersections (le pourtour déborde d'une demi-case dans les marges, comme figHit) :
     le toucher désigne toujours l'intersection la plus proche (donc des cases de la taille d'une unité, non de 44 px : le viseur et ses flèches garantissent la précision). */
'use strict';

const FIG_W = 358, FIG_WMIN = 240, FIG_WMAX = 390; // 358 = 390 − 2 × 16 px de marge de la page
const FIG_UMAX = 48; // pixels maxi par unité (repère 0–6)
const FIG_HIT = { zone: 22, shared: 14, tie: 1.5, width: 48, cand: 30 }; // px : demi-largeur de la zone tactile d'un trait ; rayon du marqueur partagé ; écart d'ambiguïté ; largeur déclarée (≥ 44 même réduite de 8 % sur un petit écran) ; cand : distance maximale d'un toucher à la marque la plus proche (pla)
const FIG_MARGIN = { grid: { l: 30, r: 26, t: 24, b: 28 }, par: { l: 32, r: 32, t: 24, b: 28 }, view: { l: 8, r: 8, t: 8, b: 8 } }; // par : droites étiquetées (étiquettes hors du repère)

/* Aucun ordre d'entrée ne doit sortir dans le SVG (le moteur range les points [origine, passage, leurre…]) : points triés par nom, objets par identifiant */
const figCmp = (a, b) => { a = String(a); b = String(b); return a.localeCompare(b, 'fr', { numeric: true }) || (a < b ? -1 : a > b ? 1 : 0); };
const figN = v => { const s = Math.round(v * 100) / 100; return String(s === 0 ? 0 : s); }; // jamais « -0 »
const figClampW = w => { const n = Number(w); return Number.isFinite(n) ? Math.min(FIG_WMAX, Math.max(FIG_WMIN, n)) : FIG_W; };

/* zone visible : repère, sinon `fig.view`, sinon boîte englobante des points (garde-fou) */
function figBox(fig) {
  if (figKind(fig) === 'pla') { // droite à marques : cadrage serré (pas de marque ≥ 36 px à 390 px) ; la place des lettres (0,45 unité + leur hauteur) et du « M » reste dans la boîte
    const c = fig.cands.filter(m => m && Number.isFinite(m.x) && Number.isFinite(m.y)), xs = c.map(m => m.x), ys = c.map(m => m.y);
    return { xmin: Math.min(...xs) - .6, xmax: Math.max(...xs) + .6, ymin: Math.min(...ys) - 1.1, ymax: Math.max(...ys) + 1.1, grid: false, labels: false };
  }
  const g = fig && fig.grid, v = g || geoViewOf(fig);
  if (v) return { xmin: v.xmin, xmax: v.xmax, ymin: v.ymin, ymax: v.ymax, grid: !!g, labels: !!(g && g.labels) };
  const ps = (fig && Array.isArray(fig.points) ? fig.points : []).filter(p => p && !p.hidden && Number.isFinite(p.x) && Number.isFinite(p.y));
  const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
  return { xmin: Math.min(0, ...xs) - 1, xmax: Math.max(1, ...xs) + 1, ymin: Math.min(0, ...ys) - 1, ymax: Math.max(1, ...ys) + 1, grid: false, labels: false };
}

/* nature de la figure : 'pla' (fig.cands : droite à marques), 'ang' (fig.angles), 'par' (repère + droites portant un champ `tag`), sinon 'std' (pts, dds) */
function figKind(fig) {
  if (fig && Array.isArray(fig.cands) && fig.cands.length) return 'pla';
  if (fig && Array.isArray(fig.angles) && fig.angles.length) return 'ang';
  if (fig && fig.grid && Array.isArray(fig.objs) && fig.objs.some(o => o && typeof o.tag === 'string')) return 'par';
  return 'std';
}
/* sommet et rayons de l'angle, triés par identifiant (jamais l'ordre du moteur) ; cos/sin : dessin et toucher seulement */
function figRays(fig) {
  const an = fig.angles && fig.angles[0], O = an && (Array.isArray(fig.points) ? fig.points : []).find(p => p && p.id === an.o && !p.hidden && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!O || !Array.isArray(an.rays)) return { O: null, rays: [], an };
  const rays = an.rays.filter(r => r && typeof r.id === 'string' && Number.isFinite(r.deg)).map(r => ({ id: r.id, deg: r.deg, label: r.label == null ? '' : String(r.label), cos: Math.cos(r.deg * Math.PI / 180), sin: Math.sin(r.deg * Math.PI / 180) })).sort((a, b) => figCmp(a.id, b.id));
  return { O, rays, an };
}
/* ce qu'un toucher peut désigner : objets bien formés ; pour un angle, les rayons (segments du sommet jusqu'à l'étiquette) */
function figTargets(fig) {
  if (figKind(fig) !== 'ang') return geoObjs(fig);
  const { O, rays } = figRays(fig);
  return rays.map(r => ({ o: { id: r.id }, kind: 'segment', A: O, B: { x: O.x + GEO_BIS.label * r.cos, y: O.y + GEO_BIS.label * r.sin } }));
}

function figLayout(fig, width) {
  const W = figClampW(width), b = figBox(fig), m = b.grid ? FIG_MARGIN[figKind(fig) === 'par' ? 'par' : 'grid'] : FIG_MARGIN.view;
  const xr = b.xmax - b.xmin, yr = b.ymax - b.ymin, avail = W - m.l - m.r;
  const u = Math.floor(Math.min(FIG_UMAX, avail / xr) * 100) / 100, pw = xr * u, ph = yr * u;
  const ox = m.l + (avail - pw) / 2, oy = m.t, H = oy + ph + m.b;
  return { kind: figKind(fig), W, H: Math.round(H * 100) / 100, u, ox, oy, pw, ph, xmin: b.xmin, xmax: b.xmax, ymin: b.ymin, ymax: b.ymax, grid: b.grid, labels: b.labels,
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
/* droite à marques : la marque la plus proche (distance exacte ; à égalité, le plus petit identifiant), si elle est à moins de FIG_HIT.cand pixels */
function figCandHit(fig, x, y, ppu) {
  const c = fig.cands.filter(m => m && Number.isFinite(m.x) && Number.isFinite(m.y)).map(m => ({ id: m.id, d: Math.hypot(m.x - x, m.y - y) * ppu })).sort((a, b) => a.d - b.d || figCmp(a.id, b.id));
  if (!c.length || c[0].d > FIG_HIT.cand) return {};
  return { cand: c[0].id };
}
function figHit(fig, x, y, pxPerUnit) {
  const out = {}, ppu = Number(pxPerUnit);
  if (!fig || !Number.isFinite(x) || !Number.isFinite(y) || !(ppu > 0)) return out;
  if (figKind(fig) === 'pla') return figCandHit(fig, x, y, ppu);
  const g = fig.grid;
  if (g && x >= g.xmin - .5 && x <= g.xmax + .5 && y >= g.ymin - .5 && y <= g.ymax + .5) {
    out.gx = Math.min(g.xmax, Math.max(g.xmin, Math.floor(x + .5))); out.gy = Math.min(g.ymax, Math.max(g.ymin, Math.floor(y + .5)));
  }
  const us = figTargets(fig), P = { x, y };
  /* marqueur d'un point partagé par au moins deux objets : le toucher ne choisit rien */
  const ends = new Map();
  us.forEach(u => [u.A, u.B].forEach(p => ends.set(p, (ends.get(p) || 0) + 1)));
  for (const [p, n] of ends) if (n >= 2 && !p.hidden && Math.hypot(p.x - x, p.y - y) * ppu <= FIG_HIT.shared) return out;
  const near = us.map(u => ({ id: u.o.id, d: figDist(u, P) * ppu })).filter(c => c.d <= FIG_HIT.zone).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (near.length && (near.length === 1 || near[1].d - near[0].d >= FIG_HIT.tie)) out.obj = near[0].id; // deux traits à égale distance : aucun
  return out;
}

/* toucher en pixels RELATIFS AU SVG (clientX − rect.left, clientY − rect.top) ; svgW × svgH = taille affichée du SVG ; vbWidth = largeur du viewBox demandée à figSvg
   (ui.width, 358 par défaut). L'échelle est celle de preserveAspectRatio « meet » (le plus petit rapport, contenu centré). → { obj?, gx?, gy?, cand?, miss } ; miss = rien de touché. */
function figTouch(fig, svgW, svgH, relX, relY, vbWidth) {
  const miss = { miss: true };
  if (!fig || ![svgW, svgH, relX, relY].every(Number.isFinite) || svgW <= 0 || svgH <= 0) return miss;
  const lay = figLayout(fig, vbWidth), s = Math.min(svgW / lay.W, svgH / lay.H), px = (relX - (svgW - lay.W * s) / 2) / s, py = (relY - (svgH - lay.H * s) / 2) / s;
  if (px < 0 || py < 0 || px > lay.W || py > lay.H) return miss;
  const f = figFromPx(lay, px, py), hit = figHit(fig, f.x, f.y, lay.u * s);
  return Object.assign({}, hit, { miss: hit.obj === undefined && hit.gx === undefined && hit.cand === undefined });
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

function figGl(lay) { // quadrillage seul
  const X = lay.X, Y = lay.Y, g = [];
  for (let i = lay.xmin; i <= lay.xmax; i++) g.push(`<line class="gfig-gl" x1="${figN(X(i))}" y1="${figN(Y(lay.ymax))}" x2="${figN(X(i))}" y2="${figN(Y(lay.ymin))}"/>`);
  for (let j = lay.ymin; j <= lay.ymax; j++) g.push(`<line class="gfig-gl" x1="${figN(X(lay.xmin))}" y1="${figN(Y(j))}" x2="${figN(X(lay.xmax))}" y2="${figN(Y(j))}"/>`);
  return g;
}
function figAxes(lay) {
  const X = lay.X, Y = lay.Y, g = figGl(lay), axX = lay.xmin <= 0 && lay.xmax >= 0 ? 0 : lay.xmin, axY = lay.ymin <= 0 && lay.ymax >= 0 ? 0 : lay.ymin;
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
    if (!p || p.hidden || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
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
function figRevealSvg(lay, fig, rev, A) { // fig : aussi pour éviter les points et étiquettes ; A : contexte de l'angle (bis)
  if (lay.kind === 'ang') return figAngReveal(rev, A);
  if (lay.kind === 'pla') { // repères valables : anneau en tirets + point plein (jamais la couleur seule), triés par identifiant
    const cs = Array.isArray(fig.cands) ? fig.cands : [];
    return { under: '', over: (Array.isArray(rev.cands) ? [...rev.cands].map(String).sort(figCmp) : []).map(id => cs.find(m => m.id === id)).filter(Boolean).map(m =>
      `<circle class="gfig-sol gfig-solr" cx="${figN(lay.X(m.x))}" cy="${figN(lay.Y(m.y))}" r="12.5" stroke-width="3" stroke-dasharray="5 4"/><circle class="gfig-sol gfig-sold2" cx="${figN(lay.X(m.x))}" cy="${figN(lay.Y(m.y))}" r="3.5"/>`).join('') };
  }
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
    if (lay.grid && lay.kind !== 'par') over.push(`<line class="gfig-sol gfig-solg" x1="${figN(cx)}" y1="${figN(cy)}" x2="${figN(cx)}" y2="${figN(lay.Y(axY))}" stroke-width="2" stroke-dasharray="2 5"/>`,
      `<line class="gfig-sol gfig-solg" x1="${figN(cx)}" y1="${figN(cy)}" x2="${figN(lay.X(axX))}" y2="${figN(cy)}" stroke-width="2" stroke-dasharray="2 5"/>`);
    over.push(`<circle class="gfig-sol gfig-solr" cx="${figN(cx)}" cy="${figN(cy)}" r="12" stroke-width="3.5" stroke-dasharray="5 4"/>`);
    if (lay.grid) over.push(`<circle class="gfig-sol gfig-sold2" cx="${figN(cx)}" cy="${figN(cy)}" r="3.5"/>`);
    const txt = '✓ ' + '(' + geoNum(p.x) + ' ; ' + geoNum(p.y) + ')';
    if (lay.grid && lay.kind !== 'par') { const bw = Math.round(txt.length * 8.2 + 14), pos = figPillPos(lay, fig, cx, cy, bw, 24, 18), bx = pos.x, by = pos.y;
      over.push(`<rect class="gfig-sol gfig-solp" x="${figN(bx)}" y="${figN(by)}" width="${bw}" height="24" rx="7" stroke-width="2"/><text class="gfig-sol gfig-solt" x="${figN(bx + bw / 2)}" y="${figN(by + 17)}" text-anchor="middle">${txt}</text>`); }
  });
  return { under: under.join(''), over: over.join('') };
}

/* ---------- Lot 2 : droites étiquetées (par) ---------- */
const FIG_TAGFS = 13, FIG_DEGFS = 13;
const figInflate = (r, m) => [r[0] - m, r[1] - m, r[2] + m, r[3] + m];
const figOvl = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
function figSegRect(a, b, r) { // le segment [a b] rencontre-t-il le rectangle r = [x0, y0, x1, y1] ?
  let t0 = 0, t1 = 1; const dx = b.x - a.x, dy = b.y - a.y;
  for (const [p, q] of [[-dx, a.x - r[0]], [dx, r[2] - a.x], [-dy, a.y - r[1]], [dy, r[3] - a.y]]) {
    if (p === 0) { if (q < 0) return false; } else { const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
  }
  return true;
}
/* étiquette (d), (e), (f) : dehors du repère, collée à l'extrémité visible choisie par le moteur (tagEnd) */
function figTagSvg(lay, fig, us) {
  const g = fig.grid;
  return us.filter(u => typeof u.o.tag === 'string' && u.o.tag).map(u => {
    const b = geoTagBox(fig, u, u.o.tagEnd === 1 ? 1 : 0); if (!b) return '';
    const cy = (lay.Y(b[2] / 100) + lay.Y(b[3] / 100)) / 2;
    let x = (lay.X(b[0] / 100) + lay.X(b[1] / 100)) / 2, an = 'middle';
    if (b[1] <= g.xmin * 100) { x = lay.X(b[1] / 100) - 2; an = 'end'; } else if (b[0] >= g.xmax * 100) { x = lay.X(b[0] / 100) + 2; an = 'start'; }
    return `<text class="gfig-tag" x="${figN(x)}" y="${figN(cy)}" font-size="${FIG_TAGFS}" text-anchor="${an}" dominant-baseline="central">${esc(u.o.tag)}</text>`;
  }).join('');
}
/* codages : petit carré d'angle droit à l'intersection, deux chevrons (même sens) sur chaque droite d'un couple parallèle */
function figParMarks(lay, fig, us) {
  const ms = (Array.isArray(fig.marks) ? fig.marks : []).filter(m => m && (m.kind === 'right' || m.kind === 'par'));
  const key = m => m.kind === 'right' ? '0' + [m.a, m.b].map(String).sort(figCmp).join('|') : '1' + (Array.isArray(m.objs) ? [...m.objs].map(String).sort(figCmp).join('|') : '');
  ms.sort((p, q) => figCmp(key(p), key(q)));
  const line = id => { const u = us.find(v => v.o.id === id); if (!u) return null; const a = { x: lay.X(u.A.x), y: lay.Y(u.A.y) }, b = { x: lay.X(u.B.x), y: lay.Y(u.B.y) }, n = Math.hypot(b.x - a.x, b.y - a.y); return { u, a, d: { x: (b.x - a.x) / n, y: (b.y - a.y) / n } }; };
  const lines = us.map(u => line(u.o.id)), dist = (l, P) => Math.abs((P.x - l.a.x) * l.d.y - (P.y - l.a.y) * l.d.x);
  const x0 = lay.ox - .01, x1 = lay.ox + lay.pw + .01, y0 = lay.oy - .01, y1 = lay.oy + lay.ph + .01, inside = P => P.x >= x0 && P.x <= x1 && P.y >= y0 && P.y <= y1;
  const s = Math.max(9, Math.min(14, lay.u * .42)), taken = [], out = [];
  ms.filter(m => m.kind === 'right').forEach(m => {
    const [ia, ib] = [m.a, m.b].map(String).sort(figCmp), l = line(ia), k = line(ib); if (!l || !k) return;
    const D = l.d.x * k.d.y - l.d.y * k.d.x; if (Math.abs(D) < 1e-6) return;
    const t = ((k.a.x - l.a.x) * k.d.y - (k.a.y - l.a.y) * k.d.x) / D, I = { x: l.a.x + t * l.d.x, y: l.a.y + t * l.d.y };
    let best = null;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => {
      const p1 = { x: I.x + s * sx * l.d.x, y: I.y + s * sx * l.d.y }, p3 = { x: I.x + s * sy * k.d.x, y: I.y + s * sy * k.d.y }, p2 = { x: p1.x + p3.x - I.x, y: p1.y + p3.y - I.y }, c = { x: (p1.x + p3.x) / 2, y: (p1.y + p3.y) / 2 };
      let cost = [p1, p2, p3].some(P => !inside(P)) ? 1000 : 0;
      lines.forEach(o => { if (o && o.u !== l.u && o.u !== k.u) [p1, p2, p3, c].forEach(P => { if (dist(o, P) < 4) cost += 10; }); });
      if (!best || cost < best.cost - 1e-9) best = { cost, p1, p2, p3, c };
    });
    taken.push(best.c);
    out.push(`<path class="gfig-rt" d="M${figN(best.p1.x)} ${figN(best.p1.y)}L${figN(best.p2.x)} ${figN(best.p2.y)}L${figN(best.p3.x)} ${figN(best.p3.y)}" stroke-width="2.5"/>`);
  });
  const pms = ms.filter(m => m.kind === 'par'); let ref = null;
  pms.forEach((m, k) => { // un seul couple : deux chevrons ; plusieurs couples : k + 1 chevrons (un nombre différent par couple), toujours dans le même sens
    const pair = (Array.isArray(m.objs) ? [...m.objs].map(String).sort(figCmp) : []).map(line).filter(Boolean); if (pair.length !== 2) return;
    if (!ref) ref = pair[0].d;
    const cn = pms.length === 1 ? 2 : k + 1;
    pair.forEach(l => {
      const sg = l.d.x * ref.x + l.d.y * ref.y < 0 ? -1 : 1, d = { x: sg * l.d.x, y: sg * l.d.y }, n = { x: -d.y, y: d.x }, e = figEnds(lay, l.u);
      let best = null;
      for (let i = 0; i <= 12; i++) {
        const t = .2 + .6 * i / 12, C = { x: e.p.x + t * (e.q.x - e.p.x), y: e.p.y + t * (e.q.y - e.p.y) };
        let clear = Infinity;
        lines.forEach(o => { if (o && o.u !== l.u && Math.abs(o.d.x * l.d.y - o.d.y * l.d.x) > 1e-6) clear = Math.min(clear, dist(o, C)); });
        taken.forEach(P => { clear = Math.min(clear, Math.hypot(P.x - C.x, P.y - C.y) - s); });
        const score = Math.min(clear, 40) - Math.abs(t - .5) * 4; if (!best || score > best.score + 1e-9) best = { score, C };
      }
      taken.push(best.C);
      let dd = ''; for (let j = 0; j < cn; j++) { const off = (j - (cn - 1) / 2) * 8, tip = { x: best.C.x + d.x * off, y: best.C.y + d.y * off }, a1 = { x: tip.x - d.x * 6 + n.x * 3.6, y: tip.y - d.y * 6 + n.y * 3.6 }, a2 = { x: tip.x - d.x * 6 - n.x * 3.6, y: tip.y - d.y * 6 - n.y * 3.6 };
        dd += `M${figN(a1.x)} ${figN(a1.y)}L${figN(tip.x)} ${figN(tip.y)}L${figN(a2.x)} ${figN(a2.y)}`; }
      out.push(`<path class="gfig-pc" d="${dd}" stroke-width="2.5"/>`);
    });
  });
  return out.join('');
}

/* ---------- Lot 2 : angle (bis) ---------- */
const figArcD = (c, r, lo, hi) => { const P = d => ({ x: c.x + r * Math.cos(d * Math.PI / 180), y: c.y - r * Math.sin(d * Math.PI / 180) }), a = P(lo), b = P(hi); return `M${figN(a.x)} ${figN(a.y)}A${figN(r)} ${figN(r)} 0 0 0 ${figN(b.x)} ${figN(b.y)}`; };
function figArcHits(A, a, rc) { for (let d = a.lo; d <= a.hi + 1e-9; d += 3) { const p = A.pt(d, a.r); if (p.x >= rc[0] && p.x <= rc[2] && p.y >= rc[1] && p.y <= rc[3]) return true; } return false; }
/* contexte de dessin d'un angle : sommet, rayons, arcs (rayons croissants avec l'ouverture, jamais deux arcs qui se recouvrent au même rayon), hachures, carré d'angle droit, mesures placées sans chevauchement */
function figAngCtx(lay, fig) {
  const R0 = figRays(fig); if (!R0.O) return null;
  const { O, rays, an } = R0, u = lay.u, D = Math.PI / 180, c = { x: lay.X(O.x), y: lay.Y(O.y) }, byId = new Map(rays.map(r => [r.id, r]));
  const pt = (deg, r) => ({ x: c.x + r * Math.cos(deg * D), y: c.y - r * Math.sin(deg * D) });
  const L = GEO_BIS.ray * u, LL = GEO_BIS.label * u, fs = Math.max(13, Math.min(20, Math.floor(u * .5))), lane = Math.max(17, u * .75), eqR = Math.max(30, u * 1.35);
  const mk = (Array.isArray(an.marks) ? an.marks : []).filter(m => m && typeof m === 'object');
  const two = (a, b) => { const x = byId.get(a), y = byId.get(b); return x && y && x !== y ? [x, y] : null; }, span = (a, b) => ({ lo: Math.min(a.deg, b.deg), hi: Math.max(a.deg, b.deg) });
  const arcs = [], hashes = [], obst = [], labels = [];
  const eqKey = m => m.arcs.map(x => [x[0], x[1]].map(String).sort(figCmp).join(',')).sort(figCmp).join('|');
  const eqs = mk.filter(m => m.kind === 'eq' && Array.isArray(m.arcs) && m.arcs.length === 2 && m.arcs.every(x => Array.isArray(x) && two(x[0], x[1]))).sort((p, q) => figCmp(eqKey(p), eqKey(q)));
  eqs.forEach((m, k) => {
    const r = eqR + k * lane, n = Math.max(1, Math.min(3, Math.round(Number(m.n) || 1)));
    m.arcs.map(x => span(...two(x[0], x[1]))).sort((p, q) => p.lo - q.lo || p.hi - q.hi).forEach(sp => {
      arcs.push({ kind: 'eq', r, lo: sp.lo, hi: sp.hi });
      for (let i = 0; i < n; i++) { const ang = (sp.lo + sp.hi) / 2 + (i - (n - 1) / 2) * 6 / r / D, p1 = pt(ang, r - 5), p2 = pt(ang, r + 5); hashes.push({ p1, p2 }); obst.push({ r: [Math.min(p1.x, p2.x) - 1, Math.min(p1.y, p2.y) - 1, Math.max(p1.x, p2.x) + 1, Math.max(p1.y, p2.y) + 1], w: 1000 }); }
    });
  });
  const degStart = eqs.length ? eqR + eqs.length * lane : Math.max(26, u * 1.1);
  const degs = mk.filter(m => m.kind === 'deg' && Number.isFinite(m.deg) && two(m.a, m.b)).map(m => ({ ...span(...two(m.a, m.b)), deg: m.deg, key: [m.a, m.b].map(String).sort(figCmp).join('|') }))
    .sort((p, q) => (p.hi - p.lo) - (q.hi - q.lo) || p.lo - q.lo || figCmp(p.key, q.key) || p.deg - q.deg);
  degs.forEach((m, k) => { m.r = degStart + k * lane; arcs.push({ kind: 'deg', r: m.r, lo: m.lo, hi: m.hi }); });
  const sqS = Math.max(12, Math.min(16, u * .5)), rights = mk.filter(m => m.kind === 'right' && two(m.a, m.b)).sort((p, q) => figCmp([p.a, p.b].map(String).sort(figCmp).join('|'), [q.a, q.b].map(String).sort(figCmp).join('|'))).map(m => {
    const [a, b] = two(...[m.a, m.b].map(String).sort(figCmp)), p1 = pt(a.deg, sqS), p3 = pt(b.deg, sqS), p2 = { x: p1.x + p3.x - c.x, y: p1.y + p3.y - c.y };
    obst.push({ r: [Math.min(c.x, p1.x, p2.x, p3.x) - 1, Math.min(c.y, p1.y, p2.y, p3.y) - 1, Math.max(c.x, p1.x, p2.x, p3.x) + 1, Math.max(c.y, p1.y, p2.y, p3.y) + 1], w: 1000 });
    return { p1, p2, p3 };
  });
  rays.forEach(r => { const q = pt(r.deg, LL), w = r.label.length * .62 * fs, h = fs; obst.push({ r: [q.x - w / 2 - 1, q.y - h / 2 - 1, q.x + w / 2 + 1, q.y + h / 2 + 1], w: 1000 }); });
  obst.push({ r: [c.x - 7, c.y - 7, c.x + 7, c.y + 7], w: 1000 });
  if (geoDirOk(O)) { const w = String(O.label).length * .62 * fs, h = fs, cx = lay.X(O.x + O.lx * GEO_L.off / 100), cy = lay.Y(O.y + O.ly * GEO_L.off / 100); obst.push({ r: [cx - w / 2 - 1, cy - h / 2 - 1, cx + w / 2 + 1, cy + h / 2 + 1], w: 1000 }); }
  const bis = new Set(); /* rayon commun aux deux arcs d'une égalité (la bissectrice) : c'est lui que la solution révèle, on garde ses abords libres */
  eqs.forEach(m => { const [x, y] = m.arcs.map(a => [String(a[0]), String(a[1])]); x.filter(i => y.includes(i)).forEach(i => bis.add(i)); });
  const A = { c, u, L, LL, fs, lane, eqR, degStart, rays, arcs, hashes, rights, labels, obst, W: lay.W, H: lay.H, pt, byId, two, span, nDeg: degs.length, rseg: rays.map(r => ({ a: c, b: pt(r.deg, L), w: bis.has(r.id) ? 400 : 15 })), placed: [] };
  /* candidats d'une étiquette : juste dehors de l'arc (ou dedans), à plusieurs positions le long de l'arc ; coût = recouvrements pondérés */
  A.cands = (text, fsz, arcR, lo, hi, radii, fr) => {
    const w = text.length * .62 * fsz, h = fsz, out = [];
    radii.forEach(([R, side, pen0]) => (fr || [.5, .38, .62, .26, .74, .15, .85]).forEach(f => {
      const ang = lo + f * (hi - lo), cs = Math.cos(ang * D), sn = Math.sin(ang * D), sup = Math.abs(cs) * w / 2 + Math.abs(sn) * h / 2, rho = R + side * (sup + 2); if (rho < 8) return;
      if (ang < 0 || ang > 180) return; const q = pt(ang, rho), rc = [q.x - w / 2, q.y - h / 2, q.x + w / 2, q.y + h / 2]; let cost = pen0 + Math.abs(f - .5) * 2 + (f < 0 || f > 1 ? 25 : 0); /* hors de l'étendue de l'arc : dernier recours (angle étroit), avec un trait de rappel (revue finale I3) */
      if (rc[0] < 3 || rc[1] < 3 || rc[2] > A.W - 3 || rc[3] > A.H - 3) cost += 5000;
      A.obst.forEach(o => { if (figOvl(rc, o.r)) cost += o.w; });
      A.rseg.forEach(sg => { if (figSegRect(sg.a, sg.b, figInflate(rc, 1))) cost += sg.w; });
      A.arcs.forEach(a => { if (figArcHits(A, a, figInflate(rc, 1))) cost += 30; });
      A.placed.forEach(pl => { if (figOvl(figInflate(rc, 1.5), pl)) cost += 1000; });
      out.push({ rc, x: q.x, y: q.y, cost, far: rho + sup, lead: f < 0 || f > 1 ? pt(Math.min(hi - .08 * (hi - lo), Math.max(lo + .08 * (hi - lo), ang)), arcR) : null });
    }));
    return out.sort((p, q) => p.cost - q.cost);
  };
  /* mesures : recherche exhaustive (avec élagage) de la combinaison de positions qui se recouvre le moins */
  const cl = degs.map(m => A.cands(m.deg + '°', FIG_DEGFS, m.r, m.lo, m.hi, [[m.r, 1, 0], [m.r, -1, 15]], [.5, .38, .62, .26, .74, .15, .85, -.2, 1.2, -.5, 1.5].filter(f => (f < 0 ? -f : f > 1 ? f - 1 : 0) * (m.hi - m.lo) <= 8)));
  let best = { cost: Infinity, pick: [] };
  const NS = 6; /* recherche exhaustive bornée : au-delà de NS mesures, les suivantes prennent glouton leur meilleure position */
  const head = cl.slice(0, NS); const rec2 = (i, cur, cost) => {
    if (cost >= best.cost) return; if (i === head.length) { best = { cost, pick: [...cur] }; return; }
    for (const cd of head[i]) { let k = cost + cd.cost; cur.forEach(p => { if (figOvl(figInflate(p.rc, 1.5), cd.rc)) k += 1000; }); if (k < best.cost) { cur.push(cd); rec2(i + 1, cur, k); cur.pop(); } }
  };
  rec2(0, [], 0);
  for (let i = NS; i < cl.length; i++) { let bc = null, bk = Infinity; cl[i].forEach(cd => { let k = cd.cost; best.pick.forEach(p => { if (figOvl(figInflate(p.rc, 1.5), cd.rc)) k += 1000; }); if (k < bk) { bk = k; bc = cd; } }); best.pick.push(bc); }
  degs.forEach((m, i) => { const cd = best.pick[i] || cl[i][0]; if (cd) { labels.push({ text: m.deg + '°', x: cd.x, y: cd.y, rc: cd.rc, lead: cd.lead }); A.placed.push(cd.rc); } });
  return A;
}
function figRaySvg(A, r, sel) {
  const w = sel ? 6 : 3, s = sel ? 1.25 : 1, d = { x: r.cos, y: -r.sin }, tip = A.pt(r.deg, A.L), q = { x: tip.x - d.x * 9 * s, y: tip.y - d.y * 9 * s };
  return `<g class="gfig-o${sel ? ' sel' : ''}" data-oid="${esc(r.id)}">${sel ? figLine('gfig-halo', A.c, tip, 16, ' stroke-dasharray="7 5"') : ''}${figLine('gfig-stroke', A.c, q, w)}${figArrow(tip, d, s)}</g>`;
}
function figAngCod(A) {
  const g = [];
  A.arcs.forEach(a => g.push(`<path class="gfig-arc" d="${figArcD(A.c, a.r, a.lo, a.hi)}" stroke-width="2"/>`));
  A.hashes.forEach(h => g.push(figLine('gfig-hash', h.p1, h.p2, 2)));
  A.rights.forEach(q => g.push(`<path class="gfig-rt" d="M${figN(q.p1.x)} ${figN(q.p1.y)}L${figN(q.p2.x)} ${figN(q.p2.y)}L${figN(q.p3.x)} ${figN(q.p3.y)}" stroke-width="2.5"/>`));
  return g.join('');
}
/* mesures données : émises après le tracé de la solution (leur halo masque les pointillés du rayon révélé) */
function figAngDeg(A) {
  return A.labels.map(l => (l.lead ? figLine('gfig-lead', l.lead, { x: l.x, y: l.y }, 1.5) : '') + `<text class="gfig-deg" x="${figN(l.x)}" y="${figN(l.y)}" font-size="${FIG_DEGFS}" text-anchor="middle" dominant-baseline="central">${esc(l.text)}</text>`).join('');
}
/* solution d'un angle : bande + pointillés sur les rayons à montrer, arc épais et mesure trouvée (« ✓ 27° ») placée là où il y a de la place */
function figAngReveal(rev, A) {
  const under = [], over = [];
  if (!A) return { under: '', over: '' };
  (Array.isArray(rev.rays) ? [...rev.rays].map(String).sort(figCmp) : []).forEach(id => {
    const r = A.rays.find(x => x.id === id); if (!r) return; const tip = A.pt(r.deg, A.L);
    under.push(figLine('gfig-sol gfig-solh', A.c, tip, 17)); over.push(figLine('gfig-sol gfig-sold', A.c, tip, 5, ' stroke-dasharray="0.1 9"'));
  });
  const ms = (Array.isArray(rev.marks) ? rev.marks : []).filter(m => m && m.kind === 'deg' && Number.isFinite(m.deg) && A.two(m.a, m.b)).sort((p, q) => figCmp([p.a, p.b].map(String).sort(figCmp).join('|'), [q.a, q.b].map(String).sort(figCmp).join('|')));
  const rmax = Math.max(0, ...A.arcs.map(a => a.r)), lim = A.L - 8;
  ms.forEach(m => {
    const sp = A.span(...A.two(m.a, m.b)), same = A.arcs.find(a => a.kind === 'eq' && a.lo === sp.lo && a.hi === sp.hi), R = same ? same.r + A.lane / 2 : Math.min(lim, (rmax ? rmax + A.lane : A.degStart));
    over.push(`<path class="gfig-sol gfig-sola" d="${figArcD(A.c, R, sp.lo, sp.hi)}" stroke-width="4"/>`);
    const md = (sp.lo + sp.hi) / 2, mid = A.pt(md, R), txt = '✓ ' + m.deg + '°', cd = A.cands(txt, 14, R, sp.lo, sp.hi, [[R, 1, 0], [R, -1, 4]].concat([1, 2].map(k => [Math.min(lim, R + k * A.lane), 1, 2 + k]), [1, 2].map(k => [R - k * A.lane, -1, 6 + k])), [.5, .3, .7, 0, 1, -.4, 1.4, -.9, 1.9]).map(x => ({ ...x, cost: x.cost + Math.max(0, Math.hypot(x.x - mid.x, x.y - mid.y) - 20) * 1.2 })).sort((x, y) => x.cost - y.cost).filter((x, k, all) => x.far <= A.L - 2 || k === all.length - 1 && !all.some(y => y.far <= A.L - 2))[0];
    if (cd) { A.placed.push(cd.rc); over.push(`<text class="gfig-sol gfig-solt" x="${figN(cd.x)}" y="${figN(cd.y)}" font-size="14" text-anchor="middle" dominant-baseline="central">${esc(txt)}</text>`); }
  });
  return { under: under.join(''), over: over.join('') };
}

function figAria(fig, lay) {
  const vis = (Array.isArray(fig.points) ? fig.points : []).filter(p => p && !p.hidden);
  const names = vis.map(p => p && p.label).filter(Boolean).map(String).sort(figCmp); // triés : l'ordre du moteur trahirait l'origine d'une demi-droite
  if (lay.kind === 'pla') return 'Droite portant des marques.' + (names.length ? ' Points : ' + names.join(', ') + '.' : ''); // contexte seulement : ni nombre de repères, ni rien de la réponse
  if (lay.kind === 'ang') { const { O, rays } = figRays(fig), rl = rays.map(r => r.label).filter(Boolean).sort(figCmp); return 'Angle de sommet ' + (O ? O.label : '') + '.' + (rl.length ? ' Rayons : ' + rl.join(', ') + '.' : ''); }
  if (lay.kind === 'par') {
    const tags = (Array.isArray(fig.objs) ? fig.objs : []).map(o => o && typeof o.tag === 'string' ? o.tag : '').filter(Boolean).sort(figCmp);
    return 'Repère quadrillé sans graduation.' + (tags.length ? ' Droites : ' + tags.join(', ') + '.' : '') + (names.length ? ' Points : ' + names.join(', ') + '.' : '');
  }
  const ctx = lay.grid ? 'Repère gradué : l’axe horizontal, celui des abscisses, va de ' + geoNum(lay.xmin) + ' à ' + geoNum(lay.xmax) + ', l’axe vertical, celui des ordonnées, va de ' + geoNum(lay.ymin) + ' à ' + geoNum(lay.ymax) + '.' : 'Figure sans repère.';
  return ctx + (names.length ? ' Points : ' + names.join(', ') + '.' : '');
}

function figSvg(fig, ui) {
  ui = ui || {};
  if (!fig || typeof fig !== 'object') return '';
  const lay = figLayout(fig, ui.width), kind = lay.kind, ang = kind === 'ang', par = kind === 'par';
  const us = geoObjs(fig).sort((a, b) => figCmp(a.o.id, b.o.id)), sel = new Set(Array.isArray(ui.sel) ? ui.sel : []), A = ang ? figAngCtx(lay, fig) : null;
  const pts = (Array.isArray(fig.points) ? fig.points : []).filter(p => p && !p.hidden && Number.isFinite(p.x) && Number.isFinite(p.y)).sort((a, b) => figCmp(a.label, b.label) || figCmp(a.id, b.id));
  const fs = Math.max(13, Math.min(20, Math.floor(lay.u * .5)));
  const rev = ui.reveal && typeof ui.reveal === 'object' ? figRevealSvg(lay, fig, ui.reveal, A) : null;
  const frame = lay.grid && !par ? '' : `<rect class="gfig-frame" x="${figN(lay.ox)}" y="${figN(lay.oy)}" width="${figN(lay.pw)}" height="${figN(lay.ph)}" rx="6"/>`;
  const objs = ang ? (A ? A.rays.filter(r => !sel.has(r.id)).concat(A.rays.filter(r => sel.has(r.id))).map(r => figRaySvg(A, r, sel.has(r.id))).join('') : '')
    : us.filter(u => !sel.has(u.o.id)).concat(us.filter(u => sel.has(u.o.id))).map(u => figObjSvg(lay, u, sel.has(u.o.id))).join(''); // les sélectionnés par-dessus
  const extra = par ? `<g class="gfig-tags">${figTagSvg(lay, fig, us)}</g><g class="gfig-cod">${figParMarks(lay, fig, us)}</g>` : ang && A ? `<g class="gfig-cod">${figAngCod(A)}</g>` : '';
  const wrong = new Set(Array.isArray(ui.wrong) ? ui.wrong : []);
  const cands = kind === 'pla' ? `<g class="gfig-cands">${[...fig.cands].filter(m => m && Number.isFinite(m.x) && Number.isFinite(m.y)).sort((a, b) => figCmp(a.id, b.id)).map(m => {
    const cx = figN(lay.X(m.x)), cy = figN(lay.Y(m.y)), on = sel.has(m.id), ko = wrong.has(m.id), r = on ? 10 : 7, pt = pts.find(q => q.x === m.x && q.y === m.y), below = pt && geoDirOk(pt) && pt.ly > 0; // « M » du côté opposé à la lettre du point posé sur la marque
    return `<g class="gfig-cand${on ? ' sel' : ''}${ko ? ' ko' : ''}">${on ? `<circle class="gfig-chalo" cx="${cx}" cy="${cy}" r="14" stroke-width="2.5" stroke-dasharray="4 4"/>` : ''}<circle class="gfig-cr" cx="${cx}" cy="${cy}" r="${r}" stroke-width="${on ? 4 : 2.5}"/>${on ? `<text class="gfig-cm" x="${cx}" y="${figN(lay.Y(m.y) + (below ? 25 : -25))}" font-size="18" text-anchor="middle" dominant-baseline="central">M</text>` : ''}${ko ? `<path class="gfig-cx" d="M${figN(lay.X(m.x) - 4)} ${figN(lay.Y(m.y) - 4)}L${figN(lay.X(m.x) + 4)} ${figN(lay.Y(m.y) + 4)}M${figN(lay.X(m.x) + 4)} ${figN(lay.Y(m.y) - 4)}L${figN(lay.X(m.x) - 4)} ${figN(lay.Y(m.y) + 4)}" stroke-width="2.5"/>` : ''}</g>`; }).join('')}</g>` : '';
  const marks = pts.map(p => `<circle class="gfig-pt" cx="${figN(lay.X(p.x))}" cy="${figN(lay.Y(p.y))}" r="4.5"/>`).join('');
  const lbl = (x, y, t) => `<text class="gfig-lbl" x="${figN(x)}" y="${figN(y)}" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${esc(t)}</text>`;
  const labels = pts.filter(geoDirOk).map(p => lbl(lay.X(p.x + p.lx * GEO_L.off / 100), lay.Y(p.y + p.ly * GEO_L.off / 100), p.label)).join('') + (A ? A.rays.map(r => { const q = A.pt(r.deg, A.LL); return lbl(q.x, q.y, r.label); }).join('') : '');
  const cur = ui.cursor && lay.grid ? figCursorSvg(lay, ui.cursor, fig, ui.cursorLabel === true) : '';
  const hitO = kind === 'pla' ? '' : ang ? (A ? A.rays.map(r => figLine('gfig-hito', A.c, A.pt(r.deg, A.LL), FIG_HIT.width, ` data-obj="${esc(r.id)}" stroke-linecap="round"`)).join('') : '')
    : us.map(u => { const e = figEnds(lay, u); return figLine('gfig-hito', e.p, e.q, FIG_HIT.width, ` data-obj="${esc(u.o.id)}" stroke-linecap="round"`); }).join('');
  const hitC = kind === 'pla' ? [...fig.cands].filter(m => m && Number.isFinite(m.x) && Number.isFinite(m.y)).sort((a, b) => figCmp(a.id, b.id)).map(m => `<circle class="gfig-hitc" cx="${figN(lay.X(m.x))}" cy="${figN(lay.Y(m.y))}" r="${FIG_HIT.cand}" data-cand="${esc(m.id)}"/>`).join('') : '';
  let hitG = '';
  if (lay.grid) for (let i = lay.xmin; i <= lay.xmax; i++) for (let j = lay.ymin; j <= lay.ymax; j++) {
    const x0 = lay.X(i) - lay.u / 2, x1 = lay.X(i) + lay.u / 2, y0 = lay.Y(j) - lay.u / 2, y1 = lay.Y(j) + lay.u / 2; // cases entières, y compris sur le pourtour (dans les marges) : même règle que figHit (demi-case au-delà du repère)
    hitG += `<rect class="gfig-hitg" data-gx="${i}" data-gy="${j}" x="${figN(x0)}" y="${figN(y0)}" width="${figN(x1 - x0)}" height="${figN(y1 - y0)}"/>`;
  }
  const under = par ? `<g class="gfig-axes">${figGl(lay).join('')}</g>` : lay.grid ? `<g class="gfig-axes">${figAxes(lay)}</g>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${kind === 'std' ? 'gfig' : 'gfig gfig-2'}" role="img" aria-label="${esc(figAria(fig, lay))}" viewBox="0 0 ${figN(lay.W)} ${figN(lay.H)}" data-u="${figN(lay.u)}">` +
    frame + under + (rev && rev.under ? `<g class="gfig-sol">${rev.under}</g>` : '') +
    `<g class="gfig-objs">${objs}</g>${extra}${cands}<g class="gfig-pts">${marks}${labels}</g>` + (rev && rev.over ? `<g class="gfig-sol">${rev.over}</g>` : '') + (ang && A ? `<g class="gfig-degs">${figAngDeg(A)}</g>` : '') + cur +
    `<g class="gfig-hit">${hitO}${hitC}${hitG}</g></svg>`;
}
