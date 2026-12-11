/* Révizio — atelier de géométrie : moteur de figures (section « moteur », pure).
   Aucune dépendance au DOM ni à l'état ; `rng` injecté (défaut Math.random) ; coordonnées entières, décisions par arithmétique entière.
   genQ(famille, palier, rng) → Question { family, p, prompt, mode, fig, answer, alt, explain, sol }
   checkQ(question, réponse) → { ok, code?, msg? } ; figCheck(fig) → { ok, problems }.
   Fig { grid: { xmin, xmax, ymin, ymax, labels } | null, points: [{ id, x, y, label, lx, ly }], objs: [], marks: [] }
   `lx`/`ly` ∈ {−1, 0, 1} : direction (choisie par le moteur) dans laquelle l'étiquette du point est dessinée.
   Sans repère (`grid: null`), la figure peut porter `view: { xmin, xmax, ymin, ymax }` : la zone visible (le dessin y prolonge droites et demi-droites),
   dans laquelle doivent tenir points et étiquettes. Les noms d'objets (`objs[].name`) restent vides quand ils donneraient la réponse. */
'use strict';

const GEO_FAMS = ['pts', 'dds', 'par', 'bis'], GEO_LIVE = ['pts', 'dds'], GEO_PALIERS = 4, GEO_SERIES = 6, GEO_PASS = 5, GEO_MAXR = GEO_SERIES - 1; // GEO_MAXR : résultats de série conservés (une série se réinitialise à la 6e) ; core.js (normGeo) en garde un littéral, vérifié par tests/t76.js

/* entier dans [lo, hi] ; tolère un rng dégénéré (0, 0,999…, ≥ 1, NaN) */
const geoInt = (rng, lo, hi) => { if (hi <= lo) return lo; let r = Number(rng()); r = r >= 1 ? 0.999999 : r > 0 ? r : 0; return lo + Math.min(hi - lo, Math.floor(r * (hi - lo + 1))); };
const geoCoin = rng => { const r = Number(rng()); return r > 0 && r < 0.5; };
const geoPickOf = (rng, arr) => arr[geoInt(rng, 0, arr.length - 1)];
const geoRange = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const geoNum = n => n < 0 ? '−' + (-n) : String(n); // vrai signe moins
const geoPt = (x, y) => '(' + geoNum(x) + ' ; ' + geoNum(y) + ')';

/* ---------- Messages nommés : jamais la bonne valeur (ni aucun chiffre) ---------- */
const GEO_MSG = {
  'swap-xy': 'Tu as inversé l’abscisse et l’ordonnée : l’abscisse se lit d’abord, sur l’axe horizontal.',
  'off-by-one-x': 'Presque : l’abscisse, sur l’axe horizontal, est décalée d’un cran. Recompte les graduations.',
  'off-by-one-y': 'Presque : l’ordonnée, sur l’axe vertical, est décalée d’un cran. Recompte les graduations.',
  'sign-x': 'Regarde le signe de l’abscisse : à gauche de l’axe vertical elle est négative, à droite elle est positive.',
  'sign-y': 'Regarde le signe de l’ordonnée : sous l’axe horizontal elle est négative, au-dessus elle est positive.',
  'out-of-range': 'Ce nombre est en dehors du repère : regarde les graduations.',
  'wrong-point': 'Ce n’est pas le bon point. Relis : l’abscisse (axe horizontal) d’abord, puis l’ordonnée (axe vertical).',
  /* dds : ni chiffre, ni notation, ni lettre de point ; jamais le nom du type de la bonne réponse (X-for-T : « X choisi à la place de T ») */
  'ray-origin-swapped': 'Attention à l’ordre des lettres : dans le nom d’une demi-droite, la première lettre est l’origine, le point où elle commence.',
  'line-for-ray': 'Une droite se prolonge sans fin des deux côtés. Regarde si la figure commence à un point précis.',
  'segment-for-ray': 'Un segment s’arrête à ses deux extrémités. Regarde si la figure continue sans fin d’un côté.',
  'segment-for-line': 'Un segment s’arrête à ses deux extrémités. Regarde si la figure continue au-delà des points marqués.',
  'ray-for-line': 'Une demi-droite commence à un point précis, son origine. Regarde si la figure s’arrête d’un côté.',
  'line-for-segment': 'Une droite n’a pas d’extrémité : elle se prolonge sans fin. Regarde si la figure s’arrête aux points marqués.',
  'ray-for-segment': 'Une demi-droite se prolonge sans fin dans un sens. Regarde si la figure s’arrête de chaque côté.',
  'not-aligned': 'Pour appartenir à une demi-droite, un point doit d’abord être aligné avec les deux points qui la définissent. Regarde la droite tracée.',
  'behind-origin': 'Ce point est bien sur la droite, mais une demi-droite ne commence qu’à son origine : regarde de quel côté de l’origine il se trouve.',
  'ray-other-point': 'Ce n’est pas la demi-droite dessinée : elle utilise le point qui n’est sur aucun trait. Regarde quel point est son origine et par quel autre elle passe.',
  'wrong-origin': 'Cette demi-droite passe bien par le point demandé, mais elle ne commence pas au bon point.',
  'wrong-through': 'Cette demi-droite commence bien au bon point, mais elle ne passe pas par le point demandé.',
  'wrong-object': 'Ce n’est pas la bonne demi-droite : relis la consigne, l’origine d’abord, puis le point par lequel elle passe.',
  'wrong-choice': 'Ce n’est pas la bonne réponse : relis la figure et la question.'
};

/* ---------- Contrôle de lisibilité d'une figure ---------- */
/* Géométrie des étiquettes en centièmes d'unité de repère (entiers) : l'étiquette est un carré de côté 50 centré à 45 du point, dans la direction (lx, ly). */
const GEO_L = { off: 45, half: 25, mark: 15, axis: 3, tick: 60, stroke: 4 }; // stroke : demi-épaisseur d'un trait d'objet
const GEO_DIRS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]];
const geoBox = p => { const cx = p.x * 100 + GEO_L.off * p.lx, cy = p.y * 100 + GEO_L.off * p.ly; return [cx - GEO_L.half, cx + GEO_L.half, cy - GEO_L.half, cy + GEO_L.half]; };
const geoMarker = p => [p.x * 100 - GEO_L.mark, p.x * 100 + GEO_L.mark, p.y * 100 - GEO_L.mark, p.y * 100 + GEO_L.mark];
const geoOverlap = (a, b) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
/* ---------- Géométrie entière : alignement, appartenance, distance (jamais de flottant) ---------- */
const geoCross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); // (a − o) ∧ (b − o)
const geoDot = (o, a, b) => (a.x - o.x) * (b.x - o.x) + (a.y - o.y) * (b.y - o.y);
const geoD2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
/* P est-il sur l'objet dessiné (droite, demi-droite [AB) d'origine A, segment [AB]) ? */
function geoOnObj(kind, A, B, P) {
  if (geoCross(A, B, P) !== 0) return false;
  if (kind === 'line') return true;
  const t = geoDot(A, B, P);
  return t >= 0 && (kind === 'ray' || t <= geoD2(A, B));
}
const GEO_MIND = 1; // distance minimale (unités) entre un point et un objet qui ne le porte pas
/* P, hors de l'objet, en est-il à moins de GEO_MIND ? (cross² < MIND²·|AB|² ; au-delà d'une extrémité, la distance est celle de l'extrémité : au moins 1) */
function geoTooClose(kind, A, B, P) {
  const cr = geoCross(A, B, P);
  if (cr === 0) return false;
  const dd = geoD2(A, B), t = geoDot(A, B, P);
  if (kind !== 'line' && (t < 0 || (kind === 'segment' && t > dd))) return false;
  return cr * cr < GEO_MIND * GEO_MIND * dd;
}
/* deux objets se recouvrent-ils (même droite, intervalles de paramètre qui se chevauchent sur une longueur non nulle) ? */
function geoConfounded(u, v) {
  if (geoCross(u.A, u.B, v.A) !== 0 || geoCross(u.A, u.B, v.B) !== 0) return false;
  const span = w => {
    const a = geoDot(u.A, u.B, w.A), b = geoDot(u.A, u.B, w.B);
    return w.kind === 'line' ? [-Infinity, Infinity] : w.kind === 'segment' ? [Math.min(a, b), Math.max(a, b)] : b > a ? [a, Infinity] : [-Infinity, a];
  };
  const s = span(u), r = span(v);
  return Math.max(s[0], r[0]) < Math.min(s[1], r[1]);
}
/* objets bien formés, résolus en points : [{ o, kind, A, B }] (les autres sont ignorés ici, figCheck les signale) */
function geoObjs(fig) {
  const at = id => fig.points.find(q => q && q.id === id), okPt = q => q && Number.isInteger(q.x) && Number.isInteger(q.y);
  return (Array.isArray(fig.objs) ? fig.objs : []).map(o => { const A = o && at(o.a), B = o && at(o.b); return o && GEO_KINDS.includes(o.kind) && okPt(A) && okPt(B) && A !== B ? { o, kind: o.kind, A, B } : null; }).filter(Boolean);
}
/* le trait de l'objet (épaissi de GEO_L.stroke, prolongé loin pour une droite ou une demi-droite) coupe-t-il le rectangle `box` (centièmes) ? Segment contre rectangle, en entiers. */
function geoStrokeHits(box, u) {
  const s = GEO_L.stroke, K = 100, ax = u.A.x * 100, ay = u.A.y * 100, dx = (u.B.x - u.A.x) * 100, dy = (u.B.y - u.A.y) * 100;
  const P = u.kind === 'line' ? [ax - K * dx, ay - K * dy] : [ax, ay], Q = u.kind === 'segment' ? [ax + dx, ay + dy] : [ax + K * dx, ay + K * dy];
  const x0 = box[0] - s, x1 = box[1] + s, y0 = box[2] - s, y1 = box[3] + s;
  if (Math.max(P[0], Q[0]) < x0 || Math.min(P[0], Q[0]) > x1 || Math.max(P[1], Q[1]) < y0 || Math.min(P[1], Q[1]) > y1) return false;
  const ex = Q[0] - P[0], ey = Q[1] - P[1], side = (cx, cy) => ex * (cy - P[1]) - ey * (cx - P[0]), c = [side(x0, y0), side(x1, y0), side(x0, y1), side(x1, y1)];
  return !(c.every(w => w > 0) || c.every(w => w < 0));
}
const geoViewOf = fig => { const v = fig && fig.view; return v && typeof v === 'object' && ['xmin', 'xmax', 'ymin', 'ymax'].every(k => Number.isInteger(v[k])) && v.xmin < v.xmax && v.ymin < v.ymax ? v : null; };
const geoDirOk = p => Number.isInteger(p.lx) && Number.isInteger(p.ly) && Math.abs(p.lx) <= 1 && Math.abs(p.ly) <= 1 && (p.lx !== 0 || p.ly !== 0);

/* l'étiquette de `p` est-elle gênante ? (hors du repère, sur un axe ou ses nombres, sur un point, sur une étiquette de `labeled`) → description, sinon '' */
function geoLabelClash(fig, p, labeled) {
  const box = geoBox(p), g = fig.grid, v = g ? null : geoViewOf(fig);
  if (v && (box[0] < v.xmin * 100 || box[1] > v.xmax * 100 || box[2] < v.ymin * 100 || box[3] > v.ymax * 100)) return 'étiquette hors de la vue';
  if (g) {
    if (box[0] < g.xmin * 100 || box[1] > g.xmax * 100 || box[2] < g.ymin * 100 || box[3] > g.ymax * 100) return 'étiquette hors du repère';
    if (g && (geoOverlap(box, [-GEO_L.axis, GEO_L.axis, g.ymin * 100, g.ymax * 100]) || geoOverlap(box, [g.xmin * 100, g.xmax * 100, -GEO_L.axis, GEO_L.axis]) ||
      geoOverlap(box, [-GEO_L.tick, 0, g.ymin * 100, g.ymax * 100]) || geoOverlap(box, [g.xmin * 100, g.xmax * 100, -GEO_L.tick, 0]))) return 'étiquette sur un axe ou ses graduations';
  }
  /* Inatteignable en coordonnées entières avec ces constantes (étiquette à 0,45 du point, marqueur de 0,15) : garde-fou si GEO_L change
     (testé dans t75 avec des constantes factices). */
  if (fig.points.some(o => geoOverlap(box, geoMarker(o)))) return 'étiquette sur un point';
  if (geoObjs(fig).some(u => geoStrokeHits(box, u))) return 'étiquette sur un objet';
  if (labeled.some(o => geoOverlap(box, geoBox(o)))) return 'étiquettes qui se chevauchent';
  return '';
}

/* choisit, point par point, la première direction d'étiquette sans gêne (repli : la première direction) */
function geoPlaceLabels(fig) {
  const placed = [];
  fig.points.forEach(p => {
    const dir = GEO_DIRS.find(([lx, ly]) => { p.lx = lx; p.ly = ly; return !geoLabelClash(fig, p, placed); }) || GEO_DIRS[0];
    p.lx = dir[0]; p.ly = dir[1]; placed.push(p);
  });
  return fig;
}

const GEO_KINDS = ['line', 'ray', 'segment'];
function figCheck(fig) {
  const problems = [];
  if (!fig || typeof fig !== 'object' || !Array.isArray(fig.points) || !Array.isArray(fig.objs)) return { ok: false, problems: ['figure invalide'] };
  const g = fig.grid;
  let gridOk = true;
  if (g !== null) {
    if (!g || typeof g !== 'object' || !['xmin', 'xmax', 'ymin', 'ymax'].every(k => Number.isInteger(g[k])) || g.xmin >= g.xmax || g.ymin >= g.ymax || typeof g.labels !== 'boolean') { gridOk = false; problems.push('repère mal formé'); }
  }
  if (fig.view !== undefined && fig.view !== null && !geoViewOf(fig)) problems.push('vue mal formée');
  const vw = g ? null : geoViewOf(fig), seen = new Set(), ids = new Set(), good = [], objIds = new Set();
  fig.points.forEach((pt, i) => {
    if (!pt || typeof pt !== 'object' || typeof pt.id !== 'string' || !pt.id || typeof pt.label !== 'string' || !pt.label || !Number.isInteger(pt.x) || !Number.isInteger(pt.y)) { problems.push('point ' + i + ' mal formé'); return; }
    if (ids.has(pt.id)) problems.push('identifiant en double : ' + pt.id);
    ids.add(pt.id);
    const k = pt.x + ',' + pt.y;
    if (seen.has(k)) problems.push('points confondus : ' + pt.id + ' en ' + k);
    seen.add(k);
    if (gridOk && g && (pt.x < g.xmin || pt.x > g.xmax || pt.y < g.ymin || pt.y > g.ymax)) problems.push('point hors du repère : ' + pt.id);
    if (vw && (pt.x < vw.xmin || pt.x > vw.xmax || pt.y < vw.ymin || pt.y > vw.ymax)) problems.push('point hors de la vue : ' + pt.id);
    good.push(pt);
  });
  fig.objs.forEach((o, i) => {
    if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !GEO_KINDS.includes(o.kind) || !ids.has(o.a) || !ids.has(o.b) || o.a === o.b) problems.push('objet ' + i + ' mal formé ou qui référence un point inconnu');
    else { if (objIds.has(o.id)) problems.push('identifiant d’objet en double : ' + o.id); objIds.add(o.id); }
  });
  if (good.length === fig.points.length) { // objets : jamais confondus, aucun point à moins de GEO_MIND d'un objet qui ne le porte pas
    const us = geoObjs(fig);
    us.forEach((u, i) => us.slice(i + 1).forEach(v => { if (geoConfounded(u, v)) problems.push('objets confondus : ' + u.o.id + ' et ' + v.o.id); }));
    us.forEach(u => good.forEach(P => { if (P !== u.A && P !== u.B && geoTooClose(u.kind, u.A, u.B, P)) problems.push('point trop près d’un objet : ' + P.id + ' près de ' + u.o.id); }));
  }
  if (!Array.isArray(fig.marks)) problems.push('marks doit être un tableau');
  if (good.length === fig.points.length) { // étiquettes : seulement si tous les points sont lisibles
    const labeled = [];
    fig.points.forEach(pt => {
      if (!geoDirOk(pt)) { problems.push('position d’étiquette absente ou invalide : ' + pt.id); return; }
      if (gridOk) { const c = geoLabelClash(fig, pt, labeled); if (c) problems.push(c + ' : ' + pt.id); }
      labeled.push(pt);
    });
  }
  return { ok: problems.length === 0, problems };
}

/* ---------- Atelier « Placer un point » (pts) ---------- */
const GEO_GRID = {
  1: { xmin: 0, xmax: 6, ymin: 0, ymax: 6 },
  2: { xmin: 0, xmax: 10, ymin: 0, ymax: 10 },
  3: { xmin: -6, xmax: 6, ymin: -6, ymax: 6 },
  4: { xmin: -6, xmax: 6, ymin: -6, ymax: 6 }
};
const GEO_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const geoInGrid = (g, x, y) => x >= g.xmin && x <= g.xmax && y >= g.ymin && y <= g.ymax;

/* réponses fausses typiques → code (jamais la bonne réponse elle-même) */
function geoAltPts(x, y, g) {
  const alt = {};
  const add = (code, list) => { const l = list.filter(([a, b]) => geoInGrid(g, a, b)).map(([a, b]) => ({ x: a, y: b })); if (l.length) alt[code] = l; };
  if (x !== y) add('swap-xy', [[y, x]]); // inversé : seulement quand cela donne un autre point
  add('off-by-one-x', [[x - 1, y], [x + 1, y]]);
  add('off-by-one-y', [[x, y - 1], [x, y + 1]]);
  if (x !== 0) add('sign-x', [[-x, y]]);
  if (y !== 0) add('sign-y', [[x, -y]]);
  return alt;
}

const geoMoves = (x, y) => {
  const m = [];
  if (x > 0) m.push(x + ' vers la droite'); else if (x < 0) m.push(-x + ' vers la gauche');
  if (y > 0) m.push(y + ' vers le haut'); else if (y < 0) m.push(-y + ' vers le bas');
  return m;
};

/* spec = { p, mode, letter, x, y, others: [{ x, y }] } : `others` = points affichés en plus (en mode pair, le point demandé est ajouté en tête) */
function geoBuildPts(spec) {
  const { p, mode, letter, x, y } = spec, g = GEO_GRID[p];
  const spare = GEO_LETTERS.filter(l => l !== letter), points = [];
  if (mode === 'pair') points.push({ id: letter, x, y, label: letter });
  spec.others.forEach((o, i) => points.push({ id: spare[i], x: o.x, y: o.y, label: spare[i] }));
  const fig = geoPlaceLabels({ grid: { xmin: g.xmin, xmax: g.xmax, ymin: g.ymin, ymax: g.ymax, labels: true }, points, objs: [], marks: [] });
  let prompt;
  if (mode === 'pair') prompt = 'Quelles sont les coordonnées du point ' + letter + ' ?';
  else prompt = 'Place le point ' + letter + geoPt(x, y) + '.';
  const moves = geoMoves(x, y);
  const explain = letter + geoPt(x, y) + ' : l’abscisse ' + geoNum(x) + ' se lit sur l’axe horizontal, l’ordonnée ' + geoNum(y) + ' sur l’axe vertical. ' +
    (moves.length ? 'Depuis l’origine, on va ' + moves.join(' puis ') + '.' : 'C’est l’origine.');
  return { family: 'pts', p, prompt, mode, fig, answer: { x, y }, alt: geoAltPts(x, y, g), explain, sol: { points: [{ x, y }] } };
}

/* un point voisin (8 directions) de (x, y), dans le repère, absent de `avoid` */
function geoNear(p, x, y, avoid, rng) {
  const g = GEO_GRID[p];
  const c = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
    .filter(q => geoInGrid(g, q.x, q.y) && !avoid.some(a => a.x === q.x && a.y === q.y));
  return geoPickOf(rng, c);
}

function geoGenPts(p, rng) {
  const letter = geoPickOf(rng, GEO_LETTERS), mode = p === 1 || geoCoin(rng) ? 'tap-point' : 'pair';
  const pick = a => geoPickOf(rng, a), nz = geoRange(-6, 6).filter(v => v !== 0);
  let x, y, others = [];
  if (p === 1) { const v = geoRange(1, 6); x = pick(v); y = pick(v.filter(w => w !== x)); }
  else if (p === 2) { const v = geoRange(1, 10); x = pick(v); y = pick(v.filter(w => w !== x)); }
  else if (p === 3) { x = pick(nz); y = pick(nz.filter(w => w !== x)); }
  else {
    const c = geoInt(rng, 0, 99); let first;
    if (c < 25) { const v = pick(nz); if (geoCoin(rng)) { x = v; y = 0; } else { x = 0; y = v; } first = { x: y, y: x }; } // sur un axe : le point inversé est sur l'autre axe
    else if (c < 90) { x = pick(nz); y = pick(nz.filter(w => w !== x)); first = { x: y, y: x }; } // piège d'inversion : (y ; x) est affiché
    else { x = pick(nz); y = x; first = geoNear(p, x, y, [{ x, y }], rng); } // x = y : un point proche
    others = [first];
    if (mode === 'tap-point') others.push(geoNear(p, x, y, [{ x, y }, first], rng)); // le point à placer n'est pas dessiné : deux points repères
  }
  return geoBuildPts({ p, mode, letter, x, y, others });
}

/* la question respecte-t-elle son palier ? (filet de sécurité du générateur) */
function geoOkPts(q) {
  if (!q || q.family !== 'pts' || !q.fig || !q.fig.grid || !q.answer) return false;
  const g = q.fig.grid, a = q.answer, at = q.fig.points.filter(pt => pt.x === a.x && pt.y === a.y).length;
  if (!geoInGrid(g, a.x, a.y)) return false;
  return q.mode === 'tap-point' ? at === 0 : q.mode === 'pair' ? at === 1 : false;
}

/* ---------- Atelier « Droite, demi-droite, segment » (dds) ---------- */
const GEO_VIEW = { xmin: 0, xmax: 12, ymin: 0, ymax: 8 }; // zone visible : le dessin y prolonge droites et demi-droites
const GEO_DDS_LETTERS = 'ABCDEFGHKLMNPRST'.split('');
const GEO_KIND_NAME = { line: 'droite', ray: 'demi-droite', segment: 'segment' };
const geoLattice = (x0, x1, y0, y1) => geoRange(x0, x1).flatMap(x => geoRange(y0, y1).map(y => ({ x, y })));
const GEO_IN23 = geoLattice(2, 10, 2, 6); // P1 à P3 : au moins 2 unités du bord, donc des « queues » visibles de part et d'autre
const GEO_IN4 = geoLattice(1, 11, 1, 7);

/* notations : (AB) droite, [AB) demi-droite d'origine A, [AB] segment */
const geoNot = (kind, a, b) => kind === 'line' ? '(' + a + b + ')' : kind === 'ray' ? '[' + a + b + ')' : '[' + a + b + ']';
/* clé d'équivalence d'une notation : (AB) = (BA) et [AB] = [BA], mais [AB) ≠ [BA) */
const geoLabelKey = s => {
  const m = /^([(\[])([A-Z])([A-Z])([)\]])$/.exec(s);
  return !m || (m[1] === '[' && m[4] === ')') ? s : m[1] + [m[2], m[3]].sort().join('') + m[4];
};
const geoNotKey = (kind, a, b) => geoLabelKey(geoNot(kind, a, b));

function geoShuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = geoInt(rng, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function geoLetters(rng, n) {
  const pool = GEO_DDS_LETTERS.slice(), out = [];
  for (let i = 0; i < n; i++) out.push(pool.splice(geoInt(rng, 0, pool.length - 1), 1)[0]);
  return out;
}
/* vrai si trois des points sont alignés (produit en croix nul) */
function geoHasTriple(pts) {
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
    if (geoCross(pts[i], pts[j], pts[k]) === 0) return true;
  }
  return false;
}

/* solution et corrigé en une phrase, sans jargon (affichés seulement après le second échec) */
const geoExplainKind = (kind, a, b) => kind === 'line' ? 'La figure passe par ' + a + ' et ' + b + ' et se prolonge sans fin des deux côtés : c’est une droite.'
  : kind === 'ray' ? 'La figure commence en ' + a + ' (son origine), passe par ' + b + ' et se prolonge sans fin d’un seul côté : c’est une demi-droite.'
  : 'La figure s’arrête aux deux points ' + a + ' et ' + b + ' : c’est un segment.';
const geoExplainNot = (kind, a, b) => kind === 'line' ? 'La droite qui passe par ' + a + ' et ' + b + ' se note ' + geoNot(kind, a, b) + '.'
  : kind === 'ray' ? 'La demi-droite d’origine ' + a + ' qui passe par ' + b + ' se note ' + geoNot(kind, a, b) + ' : l’origine s’écrit en premier.'
  : 'Le segment d’extrémités ' + a + ' et ' + b + ' se note ' + geoNot(kind, a, b) + '.';

/* P4 : classe un objet qui n'est pas la demi-droite demandée */
function geoTouchHit(fig, o, from, through) {
  const at = id => fig.points.find(q => q.id === id);
  return o.kind === 'ray' && o.a === from && geoOnObj('ray', at(o.a), at(o.b), at(through));
}
function geoTouchCode(fig, o, from, through) {
  const at = id => fig.points.find(q => q.id === id);
  if (o.kind === 'line') return 'line-for-ray';
  if (o.kind === 'segment') return 'segment-for-ray';
  if (o.a === from) return 'wrong-through';
  return geoOnObj('ray', at(o.a), at(o.b), at(through)) ? 'wrong-origin' : 'wrong-object';
}

const geoDdsFig = (pts, objs) => geoPlaceLabels({
  grid: null, view: { xmin: GEO_VIEW.xmin, xmax: GEO_VIEW.xmax, ymin: GEO_VIEW.ymin, ymax: GEO_VIEW.ymax },
  points: pts.map(q => ({ id: q.l, x: q.x, y: q.y, label: q.l })),
  objs: objs.map((o, i) => ({ id: 'o' + (i + 1), kind: o.kind, a: o.a, b: o.b, name: '' })), // le nom serait la réponse : toujours vide
  marks: []
});

/* spec.sub ∈ kind (P1) | notation (P2) | ray (P3, [AB) ou [BA)) | member (P3, appartenance) | touch (P4) ; pts = [{ l, x, y }] */
function geoBuildDds(spec) {
  const { p, sub } = spec;
  if (sub === 'kind') {
    const [A, B] = spec.pts, kind = spec.kind, alt = {};
    GEO_KINDS.filter(k => k !== kind).forEach(k => { alt[k + '-for-' + kind] = [k]; });
    return { family: 'dds', p, prompt: 'Comment s’appelle l’objet dessiné ?', mode: 'choose', fig: geoDdsFig(spec.pts, [{ kind, a: A.l, b: B.l }]),
      choices: GEO_KINDS.map(k => ({ id: k, label: GEO_KIND_NAME[k] })), answer: kind, alt, explain: geoExplainKind(kind, A.l, B.l), sol: { objs: ['o1'] } };
  }
  if (sub === 'notation') {
    const [A, B] = spec.pts, kind = spec.kind, alt = {}, good = geoNot(kind, A.l, B.l);
    const labels = [good].concat(spec.picks.map(d => geoNot(d.kind, d.flip ? B.l : A.l, d.flip ? A.l : B.l)));
    spec.picks.forEach((d, i) => { alt[d.kind + '-for-' + kind] = [labels[i + 1]]; });
    return { family: 'dds', p, prompt: 'Quelle notation désigne l’objet dessiné ?', mode: 'choose', fig: geoDdsFig(spec.pts, [{ kind, a: A.l, b: B.l }]),
      choices: spec.perm.map(i => ({ id: labels[i], label: labels[i] })), answer: good, alt, explain: geoExplainNot(kind, A.l, B.l), sol: { objs: ['o1'] } };
  }
  if (sub === 'ray') { // O origine dessinée, T point de passage, U point hors de la droite : [OT) [TO) [OU) [UO)
    const [O, T, U] = spec.pts, labels = [geoNot('ray', O.l, T.l), geoNot('ray', T.l, O.l), geoNot('ray', O.l, U.l), geoNot('ray', U.l, O.l)];
    return { family: 'dds', p, prompt: 'Quelle notation désigne la demi-droite dessinée ?', mode: 'choose', fig: geoDdsFig(spec.pts, [{ kind: 'ray', a: O.l, b: T.l }]),
      choices: spec.perm.map(i => ({ id: labels[i], label: labels[i] })), answer: geoNot('ray', spec.pts[0].l, spec.pts[1].l), alt: { 'ray-origin-swapped': [labels[1]], 'ray-other-point': [labels[2], labels[3]] },
      explain: 'La demi-droite commence en ' + O.l + ' (son origine) et passe par ' + T.l + ' : on écrit l’origine en premier, donc ' + labels[0] + '.', sol: { objs: ['o1'] } };
  }
  if (sub === 'member') { // pts = [A, B, candidat, candidat, candidat] ; la droite (AB) est dessinée
    const [A, B] = spec.pts, cands = spec.pts.slice(2), alt = {}, hit = cands.filter(c => geoOnObj('ray', A, B, c));
    cands.forEach(c => { if (!hit.includes(c)) { const code = geoCross(A, B, c) === 0 ? 'behind-origin' : 'not-aligned'; (alt[code] = alt[code] || []).push(c.l); } });
    const good = hit.length === 1 ? hit[0] : null, ray = geoNot('ray', A.l, B.l), line = geoNot('line', A.l, B.l);
    const explain = good ? good.l + ' est sur la droite ' + line + ', du même côté de ' + A.l + ' que ' + B.l + ' : il appartient à ' + ray + ', qui commence en ' + A.l + '. Un point aligné de l’autre côté de ' + A.l + ' n’y appartient pas, ni un point qui n’est pas sur la droite.' : '';
    return { family: 'dds', p, prompt: 'Quel point appartient à la demi-droite ' + ray + ' ?', mode: 'choose', fig: geoDdsFig(spec.pts, [{ kind: 'line', a: A.l, b: B.l }]),
      choices: cands.map(c => ({ id: c.l, label: c.l })), answer: good ? good.l : undefined, alt, explain, sol: { points: good ? [{ x: good.x, y: good.y }] : [] } };
  }
  /* touch : objs = [{ kind, a, b }] dans l'ordre d'affichage ; l'objet attendu est celui que la consigne désigne */
  const fig = geoDdsFig(spec.pts, spec.objs), hit = fig.objs.filter(o => geoTouchHit(fig, o, spec.from, spec.through)), alt = {};
  const answer = hit.length === 1 ? hit[0].id : undefined;
  fig.objs.forEach(o => { if (o.id !== answer) { const c = geoTouchCode(fig, o, spec.from, spec.through); (alt[c] = alt[c] || []).push(o.id); } });
  return { family: 'dds', p, prompt: 'Touche la demi-droite d’origine ' + spec.from + ' passant par ' + spec.through + '.', mode: 'tap-object', fig, answer, alt,
    explain: 'La demi-droite d’origine ' + spec.from + ' passant par ' + spec.through + ' commence en ' + spec.from + ' et passe par ' + spec.through + ' : c’est ' + geoNot('ray', spec.from, spec.through) + '.', sol: { objs: [answer] } };
}

/* ---- tirages ---- */
const pt3 = (l, q) => ({ l, x: q.x, y: q.y });
/* deux points à au moins 3 unités l'un de l'autre */
function geoDdsPair(rng) {
  const a = geoPickOf(rng, GEO_IN23);
  return [a, geoPickOf(rng, GEO_IN23.filter(q => geoD2(a, q) >= 9))];
}
const GEO_U = [[1, 0], [2, 1], [2, -1]]; // directions des droites de l'appartenance : seules ces pentes laissent la place à 4 points alignés espacés d'au moins 2 unités
function geoGenMember(rng) {
  const between = geoCoin(rng), mirror = geoCoin(rng), L = geoLetters(rng, 5);
  for (let essai = 0; essai < 12; essai++) {
    const u = geoPickOf(rng, GEO_U), P0 = geoPickOf(rng, GEO_IN23), at = m => ({ x: P0.x + m * u[0], y: P0.y + m * u[1] });
    const M = geoRange(-10, 10).filter(m => { const q = at(m); return q.x >= 2 && q.x <= 10 && q.y >= 2 && q.y <= 6; });
    let gap = 1; while (gap * gap * (u[0] * u[0] + u[1] * u[1]) < 4) gap++; // au moins 2 unités entre deux points
    const quads = [];
    M.forEach(a => M.forEach(b => { if (b >= a + gap) M.forEach(c => { if (c >= b + gap) M.forEach(d => { if (d >= c + gap) quads.push([a, b, c, d]); }); }); }));
    if (!quads.length) continue;
    const [t1, t2, t3, t4] = geoPickOf(rng, quads), o = mirror ? [t4, t3, t2, t1] : [t1, t2, t3, t4]; // o[0] derrière A, o[1] = A
    const A = at(o[1]), behind = at(o[0]), B = at(between ? o[3] : o[2]), good = at(between ? o[2] : o[3]), dd = geoD2(A, B);
    const far = GEO_IN23.filter(q => [A, B, good, behind].every(r => geoD2(q, r) >= 4) && 4 * geoCross(A, B, q) * geoCross(A, B, q) >= 9 * dd); // au moins 1,5 unité de la droite
    if (!far.length) continue;
    const cands = geoShuffle(rng, [good, behind, geoPickOf(rng, far)]);
    return { p: 3, sub: 'member', pts: [pt3(L[0], A), pt3(L[1], B), pt3(L[2], cands[0]), pt3(L[3], cands[1]), pt3(L[4], cands[2])] };
  }
  return null;
}

/* O origine, T point de passage, U hors de la droite (au moins 1,5 unité) et à au moins 2 unités de O et de T */
function geoGenRay(rng) {
  const [a, b] = geoDdsPair(rng), L = geoLetters(rng, 3), dd = geoD2(a, b);
  const far = GEO_IN23.filter(q => geoD2(q, a) >= 4 && geoD2(q, b) >= 4 && 4 * geoCross(a, b, q) * geoCross(a, b, q) >= 9 * dd);
  if (!far.length) return null;
  return { p: 3, sub: 'ray', pts: [pt3(L[0], a), pt3(L[1], b), pt3(L[2], geoPickOf(rng, far))], perm: geoShuffle(rng, [0, 1, 2, 3]) };
}

/* deux directions séparées d'au moins 15° (cos² 15° = 0,933) */
const geoAngleOk = (v, w) => { const dot = v.x * w.x + v.y * w.y; return dot <= 0 || 1000 * dot * dot <= 933 * (v.x * v.x + v.y * v.y) * (w.x * w.x + w.y * w.y); };
/* deux demi-droites de même origine, ou qui passent toutes deux par `through`, font au moins 15° (sinon leurs zones tactiles se confondent) */
function geoRaysSpaced(fig, through) {
  const at = id => fig.points.find(q => q.id === id), rays = fig.objs.filter(o => o.kind === 'ray'), E = at(through);
  const vec = o => ({ x: at(o.b).x - at(o.a).x, y: at(o.b).y - at(o.a).y });
  return rays.every((r1, i) => rays.every((r2, j) => i >= j || !(r1.a === r2.a || (geoOnObj('ray', at(r1.a), at(r1.b), E) && geoOnObj('ray', at(r2.a), at(r2.b), E))) || geoAngleOk(vec(r1), vec(r2))));
}

function geoGenTouch(rng) {
  const n = geoCoin(rng) ? 5 : 4, L = geoLetters(rng, n), pts = [];
  for (let i = 0; i < n; i++) {
    const c = GEO_IN4.filter(q => pts.every(o => geoD2(o, q) >= 4) && !geoHasTriple(pts.concat([q])));
    if (!c.length) return null;
    pts.push(geoPickOf(rng, c));
  }
  const iC = geoInt(rng, 0, n - 1), iE = geoPickOf(rng, geoRange(0, n - 1).filter(i => i !== iC));
  const rest = geoRange(0, n - 1).filter(i => i !== iC && i !== iE), objs = [{ kind: 'ray', a: iC, b: iE }], used = new Set([iC + ',' + iE, iE + ',' + iC]);
  const use = o => { used.add(o.a + ',' + o.b); used.add(o.b + ',' + o.a); return o; };
  const D = geoPickOf(rng, rest);
  objs.push(use(geoCoin(rng) ? { kind: 'ray', a: iC, b: D } : { kind: 'ray', a: D, b: iE })); // 1er leurre : même origine ou même point de passage
  const free = geoShuffle(rng, geoRange(0, n - 1).flatMap(i => geoRange(i + 1, n - 1).map(j => [i, j])).filter(([i, j]) => !used.has(i + ',' + j)));
  const third = free.find(([i, j]) => i !== iE && j !== iE); // 2e leurre demi-droite : ni de même passage ni de même origine que la cible
  if (!third) return null;
  objs.push(use({ kind: 'ray', a: third[0] === iC ? third[1] : third[0], b: third[0] === iC ? third[0] : third[1] }));
  const fourth = free.find(([i, j]) => !used.has(i + ',' + j));
  if (geoCoin(rng) && fourth) objs.push({ kind: geoPickOf(rng, GEO_KINDS), a: fourth[0], b: fourth[1] });
  return { p: 4, sub: 'touch', pts: pts.map((q, i) => pt3(L[i], q)), objs: geoShuffle(rng, objs).map(o => ({ kind: o.kind, a: L[o.a], b: L[o.b] })), from: L[iC], through: L[iE] };
}

function geoGenDds(p, rng) {
  let spec = null;
  if (p === 1) {
    const [a, b] = geoDdsPair(rng), [la, lb] = geoLetters(rng, 2);
    spec = { p, sub: 'kind', pts: [pt3(la, a), pt3(lb, b)], kind: geoPickOf(rng, GEO_KINDS) };
  } else if (p === 2) {
    const [a, b] = geoDdsPair(rng), [la, lb] = geoLetters(rng, 2), kind = geoPickOf(rng, GEO_KINDS);
    /* réserve de notations fausses : les autres types (une demi-droite dans un seul ordre, pour ne pas poser le piège du palier 3), droite et segment dans les deux ordres,
       plus l'ordre inverse de la bonne (équivalent à elle pour une droite et un segment : c'est le filtre d'équivalence qui l'écarte) */
    const rayFlip = geoCoin(rng), pool = geoShuffle(rng, GEO_KINDS.filter(k => k !== kind).flatMap(k => k === 'ray' ? [{ kind: k, flip: rayFlip }] : [{ kind: k, flip: false }, { kind: k, flip: true }]).concat(kind === 'ray' ? [] : [{ kind, flip: true }]));
    const labelOf = d => geoNot(d.kind, d.flip ? lb : la, d.flip ? la : lb), picks = [];
    pool.forEach(d => { if (picks.length < 2 && ![{ kind, flip: false }].concat(picks).some(x => geoNotKey(x.kind, x.flip ? lb : la, x.flip ? la : lb) === geoNotKey(d.kind, d.flip ? lb : la, d.flip ? la : lb))) picks.push(d); });
    spec = { p, sub: 'notation', pts: [pt3(la, a), pt3(lb, b)], kind, picks, perm: geoShuffle(rng, [0, 1, 2]) };
    if (picks.length < 2 || labelOf(picks[0]) === labelOf(picks[1])) spec = null;
  } else if (p === 3) {
    spec = geoCoin(rng) ? geoGenRay(rng) : geoGenMember(rng);
  } else spec = geoGenTouch(rng);
  return spec ? geoBuildDds(spec) : geoFallback('dds', p);
}

/* filet de sécurité : la question respecte-t-elle son palier, avec une seule bonne réponse ? (recalculé à partir de la figure) */
function geoOkDds(q) {
  if (!q || q.family !== 'dds' || !q.fig || !Array.isArray(q.fig.objs) || !Array.isArray(q.fig.points) || !q.alt) return false;
  const fig = q.fig, at = id => fig.points.find(x => x.id === id);
  if (q.mode !== (q.p === 4 ? 'tap-object' : 'choose')) return false;
  if (!fig.points.every((x, i) => fig.points.every((y, j) => i >= j || geoD2(x, y) >= 4))) return false; // au moins 2 unités entre deux points
  if (q.mode === 'choose') {
    const ch = q.choices, o = fig.objs[0];
    if (!Array.isArray(ch) || ch.length < 2 || new Set(ch.map(c => c.id)).size !== ch.length || new Set(ch.map(c => geoLabelKey(c.label))).size !== ch.length || ch.filter(c => c.id === q.answer).length !== 1) return false;
    if (fig.objs.length !== 1 || !at(o.a) || !at(o.b)) return false;
    const m = /^Quel point appartient à la demi-droite \[([A-Z])([A-Z])\) \?$/.exec(q.prompt);
    if (m) { // P3 appartenance : la droite dessinée est (AB), un seul candidat sur la demi-droite
      const A = at(m[1]), B = at(m[2]), cs = ch.map(c => at(c.id));
      return !!A && !!B && o.kind === 'line' && [o.a, o.b].sort().join('') === [m[1], m[2]].sort().join('') && fig.points.length === 5 && ch.length === 3 && cs.every(c => c && c !== A && c !== B)
        && cs.filter(c => geoOnObj('ray', A, B, c)).length === 1 && q.answer === cs.find(c => geoOnObj('ray', A, B, c)).id;
    }
    if (geoD2(at(o.a), at(o.b)) < 9) return false;
    if (q.p === 1) return ch.length === 3 && GEO_KINDS.every(k => ch.some(c => c.id === k && c.label === GEO_KIND_NAME[k])) && q.answer === o.kind && fig.points.length === 2;
    const key = geoNotKey(o.kind, o.a, o.b);
    if (q.p === 3 && !(o.kind === 'ray' && ch.length === 4 && fig.points.length === 3)) return false;
    return ch.filter(c => geoLabelKey(c.label) === key).length === 1 && geoLabelKey(q.answer) === key;
  }
  const m = /^Touche la demi-droite d’origine ([A-Z]) passant par ([A-Z])\.$/.exec(q.prompt);
  if (!m || !at(m[1]) || !at(m[2]) || fig.points.length < 4 || fig.points.length > 5 || fig.objs.length < 3 || fig.objs.length > 4 || geoHasTriple(fig.points)) return false;
  if (fig.objs.filter(o => o.kind === 'ray').length < 3 || !geoRaysSpaced(fig, m[2])) return false;
  const hit = fig.objs.filter(o => geoTouchHit(fig, o, m[1], m[2]));
  return hit.length === 1 && hit[0].id === q.answer;
}

/* ---------- Corrigé ---------- */
function geoCheckPoint(q, resp) {
  const g = q.fig.grid;
  if (!resp || typeof resp !== 'object' || !Number.isInteger(resp.x) || !Number.isInteger(resp.y)) throw new RangeError('Réponse mal formée');
  if (!geoInGrid(g, resp.x, resp.y)) {
    if (q.mode === 'pair') return { ok: false, code: 'out-of-range', msg: GEO_MSG['out-of-range'] }; // saisie d'un élève : faute de frappe, pas une erreur de programmation
    throw new RangeError('Réponse hors du repère'); // tap-point : le viseur est borné par l'écran
  }
  if (resp.x === q.answer.x && resp.y === q.answer.y) return { ok: true };
  for (const code of Object.keys(q.alt)) if (q.alt[code].some(v => v.x === resp.x && v.y === resp.y)) return { ok: false, code, msg: GEO_MSG[code] };
  return { ok: false, code: 'wrong-point', msg: GEO_MSG['wrong-point'] };
}
/* choose / tap-object : la réponse est l'id d'un choix (choose) ou d'un objet (tap-object) ; un id inconnu est une erreur de programmation (RangeError) */
function geoCheckPick(q, resp) {
  const ids = q.mode === 'choose' ? q.choices.map(c => c.id) : q.fig.objs.map(o => o.id);
  if (typeof resp !== 'string' || !ids.includes(resp)) throw new RangeError('Réponse hors des choix');
  if (resp === q.answer) return { ok: true };
  for (const code of Object.keys(q.alt)) if (q.alt[code].includes(resp)) return { ok: false, code, msg: GEO_MSG[code] };
  const code = q.mode === 'choose' ? 'wrong-choice' : 'wrong-object';
  return { ok: false, code, msg: GEO_MSG[code] };
}
const GEO_CHECK = { 'tap-point': geoCheckPoint, pair: geoCheckPoint, choose: geoCheckPick, 'tap-object': geoCheckPick };
/* checkQ : RangeError pour une réponse mal formée (absente, non entière, mauvais type) et, en tap-point, pour un point hors repère.
   En pair (saisie au pavé), un entier hors repère renvoie { ok: false, code: 'out-of-range', msg } : c'est une faute de saisie que l'écran
   ne doit PAS compter comme un essai (ni transmettre à geoFinish) ; la question reste ouverte. */
function checkQ(q, resp) {
  if (!q || !GEO_CHECK[q.mode]) throw new RangeError('Mode de réponse non pris en charge : ' + (q && q.mode));
  return GEO_CHECK[q.mode](q, resp);
}

/* ---------- Génération ---------- */
const GEO_GEN = { pts: geoGenPts, dds: geoGenDds };
const GEO_OK = { pts: geoOkPts, dds: geoOkDds };
const GEO_BUILD = { pts: geoBuildPts, dds: geoBuildDds };
/* Replis déterministes (jamais tirés au hasard) si 50 essais n'ont rien donné : une spec par palier. */
const GEO_FALLBACK = {
  pts: [
    { p: 1, mode: 'tap-point', letter: 'C', x: 3, y: 2, others: [] },
    { p: 2, mode: 'pair', letter: 'A', x: 7, y: 4, others: [] },
    { p: 3, mode: 'tap-point', letter: 'B', x: -4, y: 3, others: [] },
    { p: 4, mode: 'pair', letter: 'A', x: -5, y: 2, others: [{ x: 2, y: -5 }] }
  ],
  dds: [
    { p: 1, sub: 'kind', pts: [{ l: 'A', x: 3, y: 3 }, { l: 'B', x: 8, y: 5 }], kind: 'ray' },
    { p: 2, sub: 'notation', pts: [{ l: 'M', x: 3, y: 5 }, { l: 'N', x: 9, y: 3 }], kind: 'segment', picks: [{ kind: 'line', flip: false }, { kind: 'ray', flip: true }], perm: [1, 0, 2] },
    { p: 3, sub: 'ray', pts: [{ l: 'B', x: 8, y: 4 }, { l: 'A', x: 3, y: 3 }, { l: 'C', x: 6, y: 6 }], perm: [2, 0, 3, 1] },
    { p: 4, sub: 'touch', pts: [{ l: 'A', x: 10, y: 5 }, { l: 'R', x: 1, y: 5 }, { l: 'E', x: 4, y: 7 }, { l: 'L', x: 11, y: 2 }, { l: 'K', x: 11, y: 7 }],
      objs: [{ kind: 'segment', a: 'E', b: 'R' }, { kind: 'ray', a: 'L', b: 'K' }, { kind: 'ray', a: 'E', b: 'K' }, { kind: 'ray', a: 'L', b: 'R' }], from: 'L', through: 'R' }
  ]
};
function geoFallback(family, p) {
  if (!GEO_FALLBACK[family]) throw new RangeError('Pas de repli pour la famille : ' + family);
  if (!Number.isInteger(p) || p < 1 || p > GEO_FALLBACK[family].length) throw new RangeError('Palier hors 1..' + GEO_PALIERS + ' : ' + p);
  return GEO_BUILD[family](JSON.parse(JSON.stringify(GEO_FALLBACK[family][p - 1]))); }

function genQ(family, p, rng = Math.random) {
  if (!GEO_FAMS.includes(family)) throw new RangeError('Famille inconnue : ' + family);
  if (!GEO_LIVE.includes(family) || !GEO_GEN[family]) throw new RangeError('Famille non disponible : ' + family);
  if (!Number.isInteger(p) || p < 1 || p > GEO_PALIERS) throw new RangeError('Palier hors 1..' + GEO_PALIERS + ' : ' + p);
  for (let essai = 0; essai < 50; essai++) {
    const q = GEO_GEN[family](p, rng);
    if (figCheck(q.fig).ok && GEO_OK[family](q)) return q;
  }
  return geoFallback(family, p);
}

/* ---------- État : paliers et séries (seule section qui lit `db`) ----------
   db.activity.geo[fam] = { p, r, done, m? } ; absent = { p: 1, r: [], done: 0 }. Mêmes règles que calcState/calcFinish, série de GEO_SERIES, passage à GEO_PASS.
   « Maîtrisé » = palier GEO_PALIERS validé : p reste GEO_PALIERS et `m: true` est mémorisé (normalisé dans migrate, fusionné dans applyBackup).
   `par` et `bis` sont acceptés (sauvegarde d'un lot ultérieur) mais ne sont pas jouables dans le lot 1. */
function geoCheckFam(fam) { if (!GEO_FAMS.includes(fam)) throw new RangeError('Famille inconnue : ' + fam); }
function geoState(fam) {
  geoCheckFam(fam);
  const c = db.activity && db.activity.geo && db.activity.geo[fam];
  if (!c) return { p: 1, r: [], done: 0, mastered: false };
  const p = Number.isInteger(c.p) ? Math.min(GEO_PALIERS, Math.max(1, c.p)) : 1;
  return { p, r: Array.isArray(c.r) ? c.r.filter(x => x === 0 || x === 1).slice(0, GEO_MAXR) : [], done: Number.isInteger(c.done) && c.done > 0 ? c.done : 0, mastered: p === GEO_PALIERS && c.m === true };
}
/* Une question terminée au palier `p` (ok = juste du premier essai). Tout palier 1..GEO_PALIERS est jouable (au-dessus du palier débloqué : essai libre). Retourne { series, p, r } avec p/r après coup ;
   series : 'continue' | 'passed' (palier suivant débloqué) | 'failed' | 'mastered' (dernier palier validé pour la première fois ; si déjà maîtrisé : 'passed', comme calcFinish). */
function geoFinish(fam, p, ok) {
  geoCheckFam(fam);
  const cur = geoState(fam);
  if (!Number.isInteger(p) || p < 1 || p > GEO_PALIERS) throw new RangeError('Palier hors 1..' + GEO_PALIERS + ' : ' + p); // tout palier 1..4 est jouable : au-dessus du palier débloqué, c'est un « essai libre »
  ok = !!ok;
  onQuizAnswered(ok); markActivity(); // XP quizOk si juste ; l'effort compte pour l'objectif du jour et la série
  if (!db.activity.geo || typeof db.activity.geo !== 'object' || Array.isArray(db.activity.geo)) db.activity.geo = {};
  const next = { p: cur.p, r: cur.r.slice(), done: cur.done + 1 };
  if (cur.mastered) next.m = true;
  let series = 'continue';
  if (p === cur.p) {
    next.r.push(ok ? 1 : 0);
    if (next.r.length >= GEO_SERIES) {
      const good = next.r.reduce((a, b) => a + b, 0);
      next.r = [];
      if (good >= GEO_PASS) { if (cur.p >= GEO_PALIERS) { series = cur.mastered ? 'passed' : 'mastered'; next.m = true; } else { series = 'passed'; next.p = cur.p + 1; } } else series = 'failed';
    }
  } // palier plus bas (rejeu) ou plus haut (essai libre, p > cur.p) : la série, le palier et `m` ne bougent pas, seul `done` avance
  db.activity.geo[fam] = next;
  save();
  return { series, p: next.p, r: next.r.slice() };
}
