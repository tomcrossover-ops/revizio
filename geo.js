/* Révizio — atelier de géométrie : moteur de figures (section « moteur », pure).
   Aucune dépendance au DOM ni à l'état ; `rng` injecté (défaut Math.random) ; coordonnées entières, décisions par arithmétique entière.
   genQ(famille, palier, rng) → Question { family, p, prompt, mode, fig, answer, alt, explain, sol }
   checkQ(question, réponse) → { ok, code?, msg? } ; figCheck(fig) → { ok, problems }.
   Fig { grid: { xmin, xmax, ymin, ymax, labels } | null, points: [{ id, x, y, label, lx, ly }], objs: [], marks: [] }
   `lx`/`ly` ∈ {−1, 0, 1} : direction (choisie par le moteur) dans laquelle l'étiquette du point est dessinée. */
'use strict';

const GEO_FAMS = ['pts', 'dds', 'par', 'bis'], GEO_LIVE = ['pts', 'dds'], GEO_PALIERS = 4, GEO_SERIES = 6, GEO_PASS = 5;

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
  'wrong-point': 'Ce n’est pas le bon point. Relis : l’abscisse (axe horizontal) d’abord, puis l’ordonnée (axe vertical).'
};

/* ---------- Contrôle de lisibilité d'une figure ---------- */
/* Géométrie des étiquettes en centièmes d'unité de repère (entiers) : l'étiquette est un carré de côté 50 centré à 45 du point, dans la direction (lx, ly). */
const GEO_L = { off: 45, half: 25, mark: 15, axis: 3, tick: 60 };
const GEO_DIRS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]];
const geoBox = p => { const cx = p.x * 100 + GEO_L.off * p.lx, cy = p.y * 100 + GEO_L.off * p.ly; return [cx - GEO_L.half, cx + GEO_L.half, cy - GEO_L.half, cy + GEO_L.half]; };
const geoMarker = p => [p.x * 100 - GEO_L.mark, p.x * 100 + GEO_L.mark, p.y * 100 - GEO_L.mark, p.y * 100 + GEO_L.mark];
const geoOverlap = (a, b) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
const geoDirOk = p => Number.isInteger(p.lx) && Number.isInteger(p.ly) && Math.abs(p.lx) <= 1 && Math.abs(p.ly) <= 1 && (p.lx !== 0 || p.ly !== 0);

/* l'étiquette de `p` est-elle gênante ? (hors du repère, sur un axe ou ses nombres, sur un point, sur une étiquette de `labeled`) → description, sinon '' */
function geoLabelClash(fig, p, labeled) {
  const box = geoBox(p), g = fig.grid;
  if (g) {
    if (box[0] < g.xmin * 100 || box[1] > g.xmax * 100 || box[2] < g.ymin * 100 || box[3] > g.ymax * 100) return 'étiquette hors du repère';
    if (g && (geoOverlap(box, [-GEO_L.axis, GEO_L.axis, g.ymin * 100, g.ymax * 100]) || geoOverlap(box, [g.xmin * 100, g.xmax * 100, -GEO_L.axis, GEO_L.axis]) ||
      geoOverlap(box, [-GEO_L.tick, 0, g.ymin * 100, g.ymax * 100]) || geoOverlap(box, [g.xmin * 100, g.xmax * 100, -GEO_L.tick, 0]))) return 'étiquette sur un axe ou ses graduations';
  }
  /* Inatteignable en coordonnées entières avec ces constantes (étiquette à 0,45 du point, marqueur de 0,15) : garde-fou si GEO_L change,
     et utile dès que des traits d'objet (droites, segments) pourront passer sous une étiquette. Non couvert par un test. */
  if (fig.points.some(o => geoOverlap(box, geoMarker(o)))) return 'étiquette sur un point';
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
  const seen = new Set(), ids = new Set(), good = [];
  fig.points.forEach((pt, i) => {
    if (!pt || typeof pt !== 'object' || typeof pt.id !== 'string' || !pt.id || typeof pt.label !== 'string' || !pt.label || !Number.isInteger(pt.x) || !Number.isInteger(pt.y)) { problems.push('point ' + i + ' mal formé'); return; }
    if (ids.has(pt.id)) problems.push('identifiant en double : ' + pt.id);
    ids.add(pt.id);
    const k = pt.x + ',' + pt.y;
    if (seen.has(k)) problems.push('points confondus : ' + pt.id + ' en ' + k);
    seen.add(k);
    if (gridOk && g && (pt.x < g.xmin || pt.x > g.xmax || pt.y < g.ymin || pt.y > g.ymax)) problems.push('point hors du repère : ' + pt.id);
    good.push(pt);
  });
  fig.objs.forEach((o, i) => {
    if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !GEO_KINDS.includes(o.kind) || !ids.has(o.a) || !ids.has(o.b) || o.a === o.b) problems.push('objet ' + i + ' mal formé ou qui référence un point inconnu');
  });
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
const GEO_CHECK = { 'tap-point': geoCheckPoint, pair: geoCheckPoint };
/* checkQ : RangeError pour une réponse mal formée (absente, non entière, mauvais type) et, en tap-point, pour un point hors repère.
   En pair (saisie au pavé), un entier hors repère renvoie { ok: false, code: 'out-of-range', msg } : c'est une faute de saisie que l'écran
   ne doit PAS compter comme un essai (ni transmettre à geoFinish) ; la question reste ouverte. */
function checkQ(q, resp) {
  if (!q || !GEO_CHECK[q.mode]) throw new RangeError('Mode de réponse non pris en charge : ' + (q && q.mode));
  return GEO_CHECK[q.mode](q, resp);
}

/* ---------- Génération ---------- */
const GEO_GEN = { pts: geoGenPts };
const GEO_OK = { pts: geoOkPts };
const GEO_BUILD = { pts: geoBuildPts };
/* Replis déterministes (jamais tirés au hasard) si 50 essais n'ont rien donné : une spec par palier. */
const GEO_FALLBACK = {
  pts: [
    { p: 1, mode: 'tap-point', letter: 'C', x: 3, y: 2, others: [] },
    { p: 2, mode: 'pair', letter: 'A', x: 7, y: 4, others: [] },
    { p: 3, mode: 'tap-point', letter: 'B', x: -4, y: 3, others: [] },
    { p: 4, mode: 'pair', letter: 'A', x: -5, y: 2, others: [{ x: 2, y: -5 }] }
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

/* ---------- État : paliers et séries (tâche 3) ---------- */
