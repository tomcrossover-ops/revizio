/* Révizio — atelier de géométrie : moteur de figures (section « moteur », pure).
   Aucune dépendance au DOM ni à l'état ; `rng` injecté (défaut Math.random) ; coordonnées entières, décisions par arithmétique entière.
   genQ(famille, palier, rng) → Question { family, p, prompt, mode, fig, answer, alt, explain, sol }
   checkQ(question, réponse) → { ok, code?, msg? } ; figCheck(fig) → { ok, problems }.
   Fig { grid: { xmin, xmax, ymin, ymax, labels } | null, points: [{ id, x, y, label, lx, ly }], objs: [], marks: [] }
   `lx`/`ly` ∈ {−1, 0, 1} : direction (choisie par le moteur) dans laquelle l'étiquette du point est dessinée.
   Sans repère (`grid: null`), la figure peut porter `view: { xmin, xmax, ymin, ymax }` : la zone visible (le dessin y prolonge droites et demi-droites),
   dans laquelle doivent tenir points et étiquettes. Les noms d'objets (`objs[].name`) restent vides quand ils donneraient la réponse.
   Droite à repères (famille pla) : `fig.cands = [{ id: 'm0', x, y }, …]`, alignés et équidistants, A, B… posés sur des repères ; mode de réponse `tap-mark` (id d'un repère) ; `genQ(famille, palier, rng, avoid)` : `avoid` n'est lu que par pla. */
'use strict';

const GEO_FAMS = ['pts', 'dds', 'par', 'bis', 'pla'], GEO_LIVE = ['pts', 'dds', 'par', 'bis', 'pla'], GEO_PALIERS = 4, GEO_SERIES = 6, GEO_PASS = 5, GEO_MAXR = GEO_SERIES - 1; // GEO_MAXR : résultats de série conservés (une série se réinitialise à la 6e) ; core.js (normGeo) en garde un littéral, vérifié par tests/t76.js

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
  'wrong-choice': 'Ce n’est pas la bonne réponse : relis la figure et la question.',
  /* bis : ni chiffre, ni notation, ni opération nommée ; jamais la bonne valeur */
  'ray-side': 'Cette demi-droite est un côté de l’angle : la bissectrice est à l’intérieur de l’angle, entre les deux côtés.',
  'ray-outside': 'Cette demi-droite est en dehors de l’angle : la bissectrice est toujours à l’intérieur de l’angle.',
  'ray-near': 'Presque : cette demi-droite est proche du milieu de l’angle, mais elle ne le partage pas en deux angles tout à fait égaux. Compare-les avec soin.',
  'wrong-ray': 'Ce n’est pas la bissectrice : elle doit partager l’angle en deux angles égaux. Compare les deux angles que cette demi-droite forme avec les côtés.',
  'num-same': 'Tu as recopié un nombre de l’énoncé : relis quel angle on te demande, et ce que fait la bissectrice.',
  'num-inverse': 'Attention au sens du calcul : l’angle entier est plus grand que chacun des deux angles que la bissectrice forme avec ses côtés.',
  'num-compl': 'Tu as cherché ce qui manque pour faire un angle droit : ce n’est pas ce que la question demande.',
  'num-suppl': 'Tu as cherché ce qui manque pour faire un angle plat : ce n’est pas ce que la question demande.',
  'wrong-number': 'Ce n’est pas la bonne mesure : relis l’énoncé et rappelle-toi que la bissectrice partage l’angle en deux angles égaux.',
  'out-of-range-deg': 'Écris un nombre entier de degrés, sans virgule et sans signe moins : un angle ne dépasse pas un tour complet.',
  /* par : replis propres au repère sans nombres et aux droites (ni origine, ni abscisse) */
  'wrong-line': 'Ce n’est pas la bonne droite : compare sa direction à celle de la droite de référence, carreau par carreau.',
  'wrong-node': 'Ce n’est pas le point demandé : regarde où se croisent exactement les deux droites nommées.',
  /* par : jamais la bonne valeur ; X-for-T = X choisi à la place de T (le message ne parle que de X) */
  'same-line': 'Cette droite est la droite de référence : cherche une autre droite.',
  'obj-perp-for-par': 'Cette droite coupe la droite de référence en formant un angle droit : elle lui est perpendiculaire, elle n’est pas parallèle.',
  'obj-par-for-perp': 'Cette droite ne coupe jamais la droite de référence : elle lui est parallèle, elle n’est pas perpendiculaire.',
  'near-par': 'Cette droite ressemble à une parallèle, mais sa direction n’est pas tout à fait la même : compte les carreaux pour comparer.',
  'near-perp': 'Cette droite ressemble à une perpendiculaire, mais l’angle n’est pas tout à fait droit : compte les carreaux pour comparer.',
  'other-intersection': 'Ce point est bien un croisement de deux droites, mais pas celui des deux droites demandées : regarde quelles droites s’y coupent.',
  'near-node': 'Presque : ce point est tout près, mais les deux droites demandées ne se coupent pas exactement ici.',
  'par-for-perp': 'Deux droites parallèles ne se coupent jamais : regarde si ces droites se croisent.',
  'par-for-sec': 'Deux droites parallèles ne se coupent jamais : regarde si ces droites se croisent.',
  'perp-for-par': 'Deux droites perpendiculaires se coupent : regarde si ces droites se croisent.',
  'perp-for-sec': 'Deux droites perpendiculaires se coupent en formant un angle droit : regarde l’angle que forment ces droites.',
  'sec-for-par': 'Deux droites sécantes se coupent en un point : regarde si ces droites se croisent.',
  'sec-for-perp': 'Ces droites se coupent bien, mais regarde de plus près l’angle qu’elles forment.',
  'unknown-for-par': 'Les deux informations de l’énoncé suffisent pour conclure : relis-les une à une, en pensant à la figure.',
  'unknown-for-perp': 'Les deux informations de l’énoncé suffisent pour conclure : relis-les une à une, en pensant à la figure.',
  'unknown-for-sec': 'Les deux informations de l’énoncé suffisent pour conclure : relis-les une à une, en pensant à la figure.',
  'one-line-through': 'Une de ces deux droites passe bien par ce point, mais pas l’autre : regarde-le de plus près.',
  /* « Ces trois droites sont… » : X-for-T ne parle que de X (le choix fait), jamais de la bonne valeur ni du troisième choix */
  'tri-for-conc': 'Trois droites forment un triangle quand elles se coupent deux à deux en trois points différents : regarde les points où elles se coupent.',
  'tri-for-par2': 'Trois droites forment un triangle quand elles se coupent deux à deux en trois points différents : regarde les points où elles se coupent.',
  'conc-for-tri': 'Des droites concourantes passent toutes par un même point : regarde si ces trois droites se croisent toutes au même endroit.',
  'conc-for-par2': 'Des droites concourantes passent toutes par un même point : regarde si ces trois droites se croisent toutes au même endroit.',
  'par2-for-conc': 'Deux droites parallèles ne se coupent jamais : regarde si deux de ces droites ont la même direction.',
  'par2-for-tri': 'Deux droites parallèles ne se coupent jamais : regarde si deux de ces droites ont la même direction.',
  /* pla (pla-one-cond : gabarit « sur [AB) et sur [BA) » ; réservé aussi aux deux contraintes du palier 4) : ni chiffre, ni lettre de point, ni notation ; jamais la bonne valeur ni le nombre de bonnes réponses */
  'pla-wrong-side': 'Cette marque est bien sur la droite, mais du mauvais côté : une demi-droite commence à son origine et ne part que dans un sens. Regarde de quel côté de l’origine tu as touché.',
  'pla-beyond-end': 'Cette marque est au-delà d’une extrémité : un segment s’arrête à ses deux extrémités. Regarde où il s’arrête.',
  'pla-inside': 'Cette marque se trouve dans la partie que la consigne exclut : relis bien ce qui est interdit.',
  'pla-endpoint': 'Fais attention aux extrémités : relis la consigne pour savoir si une extrémité est comprise ou exclue.',
  'pla-near-mid': 'Presque : cette marque est tout près du bon endroit, mais les deux distances ne sont pas tout à fait égales. Compare-les avec soin.',
  'pla-sym-side': 'Cette marque est du mauvais côté : quand un point est le milieu, les deux autres sont de part et d’autre de lui.',
  'pla-one-cond': 'Cette marque ne respecte que l’une des deux conditions de la consigne : il doit les respecter toutes les deux à la fois.',
  'pla-mid-end': 'Une extrémité n’est jamais le milieu : le milieu est entre les deux extrémités, à la même distance de chacune.',
  'pla-sym-center': 'Tu as touché le milieu lui-même : le point à placer est une extrémité, de l’autre côté du milieu, à la même distance.',
  'pla-wrong-mark': 'Ce n’est pas la bonne marque : relis la consigne, puis regarde où est cette marque sur la droite.'
};

/* ---------- Contrôle de lisibilité d'une figure ---------- */
/* Géométrie des étiquettes en centièmes d'unité de repère (entiers) : l'étiquette est un carré de côté 50 centré à 45 du point, dans la direction (lx, ly). */
const GEO_L = { off: 45, half: 25, mark: 15, axis: 3, tick: 60, stroke: 4 }; // stroke : demi-épaisseur d'un trait d'objet
const GEO_DIRS = [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]];
const geoBox = p => { const cx = p.x * 100 + GEO_L.off * p.lx, cy = p.y * 100 + GEO_L.off * p.ly; return [cx - GEO_L.half, cx + GEO_L.half, cy - GEO_L.half, cy + GEO_L.half]; };
const geoMarker = p => p.hidden ? [NaN, NaN, NaN, NaN] : [p.x * 100 - GEO_L.mark, p.x * 100 + GEO_L.mark, p.y * 100 - GEO_L.mark, p.y * 100 + GEO_L.mark];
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
  fig.points.filter(p => !p.hidden).forEach(p => {
    const dir = GEO_DIRS.find(([lx, ly]) => { p.lx = lx; p.ly = ly; return !geoLabelClash(fig, p, placed); }) || GEO_DIRS[0];
    p.lx = dir[0]; p.ly = dir[1]; placed.push(p);
  });
  return fig;
}

const GEO_KINDS = ['line', 'ray', 'segment'];
/* repères d'une droite (atelier pla) : cands[i] = O + i·S (S entier non nul, repères distincts), ids m0, m1…, dans la vue, tous les points nommés posés sur un repère */
function geoCandProblems(fig) {
  const c = fig.cands, out = [];
  if (!Array.isArray(c) || c.length < 2) return ['repères : au moins deux repères attendus'];
  if (!c.every(m => m && typeof m === 'object' && typeof m.id === 'string' && Number.isInteger(m.x) && Number.isInteger(m.y))) return ['repères mal formés'];
  c.forEach((m, i) => { if (m.id !== 'm' + i) out.push('identifiant de repère inattendu : ' + m.id); });
  const sx = c[1].x - c[0].x, sy = c[1].y - c[0].y;
  if (sx === 0 && sy === 0) out.push('repères confondus');
  else if (c.some((m, i) => m.x !== c[0].x + i * sx || m.y !== c[0].y + i * sy)) out.push('repères non alignés ou non équidistants');
  const vw = fig.grid ? null : geoViewOf(fig);
  if (vw && c.some(m => m.x < vw.xmin || m.x > vw.xmax || m.y < vw.ymin || m.y > vw.ymax)) out.push('repère hors de la vue');
  if (Array.isArray(fig.points) && fig.points.some(pt => pt && !c.some(m => m.x === pt.x && m.y === pt.y))) out.push('point nommé hors des repères');
  return out;
}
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
    const k = pt.x + ',' + pt.y; // les points d'ancrage (`hidden`) ne sont ni dessinés ni étiquetés : ils peuvent coïncider avec un autre point
    if (!pt.hidden) { if (seen.has(k)) problems.push('points confondus : ' + pt.id + ' en ' + k); seen.add(k); }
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
    us.forEach(u => good.forEach(P => { if (!P.hidden && P !== u.A && P !== u.B && geoTooClose(u.kind, u.A, u.B, P)) problems.push('point trop près d’un objet : ' + P.id + ' près de ' + u.o.id); }));
  }
  if (!Array.isArray(fig.marks)) problems.push('marks doit être un tableau');
  if (good.length === fig.points.length) { // étiquettes : seulement si tous les points sont lisibles
    const labeled = [];
    fig.points.forEach(pt => {
      if (pt.hidden) return;
      if (!geoDirOk(pt)) { problems.push('position d’étiquette absente ou invalide : ' + pt.id); return; }
      if (gridOk) { const c = geoLabelClash(fig, pt, labeled); if (c) problems.push(c + ' : ' + pt.id); }
      labeled.push(pt);
    });
  }
  if (fig.objs.some(o => o && typeof o === 'object' && 'tag' in o)) geoParProblems(fig).forEach(s => problems.push(s)); // figure de droites étiquetables (atelier par)
  if (fig.angles !== undefined) geoAngleProblems(fig).forEach(s => problems.push(s)); // figure d'angle (atelier bis)
  if (fig.cands !== undefined) geoCandProblems(fig).forEach(s => problems.push(s)); // droite à repères (atelier pla)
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

/* ---------- Atelier « Parallèles, perpendiculaires, sécantes » (par) ---------- */
/* Repère 0..10 sans nombres ; chaque droite est définie par deux points d'ancrage à coordonnées entières, CONSÉCUTIFS sur la droite (b − a = vecteur directeur primitif ou son opposé).
   Les ancrages sont des points `hidden: true` (jamais dessinés, jamais étiquetés, jamais comptés dans les contrôles de lisibilité des points). Seul un point nommé (ex. A) est visible.
   `objs[i].tag` : étiquette de la droite ('(d)', '(e)', '(f)', ou '' si la droite n'est pas nommée) ; `tagEnd` ∈ {0, 1} : extrémité visible de la droite près de laquelle l'étiquette est dessinée
   (0 = côté du paramètre le plus petit de a vers b). Le cadre d'une étiquette est DEHORS du repère (geoTagBox, centièmes d'unité) : jamais sur un trait, jamais sur un point.
   marks : { kind: 'right', a, b } (angle droit entre deux droites, ids d'objets) et { kind: 'par', objs: [id, id] } (codage de parallélisme). */
const GEO_PGRID = { xmin: 0, ymin: 0, xmax: 10, ymax: 10, labels: false };
const GEO_TAG = { hw: 40, hh: 25, gap: 5 }; // demi-largeur, demi-hauteur du cadre d'une étiquette, écart au repère (centièmes d'unité)
const GEO_DIR14 = [[1, 1], [1, -1], [1, 2], [1, -2], [1, 3], [1, -3], [2, 1], [2, -1], [2, 3], [2, -3], [3, 1], [3, -1], [3, 2], [3, -2]].map(([x, y]) => ({ x, y })); // directions primitives obliques, |x|,|y| ≤ 3, x > 0
const GEO_TAGS = ['(d)', '(e)', '(f)'];
const GEO_CONC_LABEL = { conc: 'concourantes', tri: 'sécantes deux à deux, non concourantes (elles forment un triangle)', par2: 'deux sont parallèles' };
const GEO_REL_NAME = { par: 'parallèles', perp: 'perpendiculaires', sec: 'sécantes, non perpendiculaires' };

const geoVec = l => ({ x: l.b.x - l.a.x, y: l.b.y - l.a.y });
const geoVCross = (u, v) => u.x * v.y - u.y * v.x;
const geoVDot = (u, v) => u.x * v.x + u.y * v.y;
const geoVN = u => u.x * u.x + u.y * u.y;
const geoGcd = (a, b) => b ? geoGcd(b, a % b) : Math.abs(a);
/* deux directions : identiques, ou séparées d'au moins 10° (sin² 10° = 0,03015 ; seuil 0,03016) */
const geoApart = (u, v) => { const c = geoVCross(u, v); return c === 0 || 100000 * c * c >= 3016 * geoVN(u) * geoVN(v); };
/* num (produit en croix ou scalaire) dans la bande 10°..25° : sin² (ou cos²) entre 0,0302 et 0,1786 — « presque parallèle » (num = produit en croix) ou « presque perpendiculaire » (num = scalaire) */
const geoBand = (num, u, v) => 100000 * num * num >= 3016 * geoVN(u) * geoVN(v) && 10000 * num * num <= 1786 * geoVN(u) * geoVN(v);
const geoParRel = (u, v) => geoVCross(u, v) === 0 ? 'par' : geoVDot(u, v) === 0 ? 'perp' : 'sec';
const geoNormV = v => v.x < 0 || (v.x === 0 && v.y < 0) ? { x: -v.x, y: -v.y } : v;
const geoPerpV = v => geoNormV({ x: -v.y, y: v.x });
const geoSamePt = (p, q) => p.x === q.x && p.y === q.y;

/* intersection exacte de deux droites (a, b) : null si parallèles, sinon { x, y } rationnels nx/D, ny/D (D > 0), entiers si `int` */
function geoIsect(l1, l2) {
  const u = geoVec(l1), v = geoVec(l2);
  let D = geoVCross(u, v); if (D === 0) return null;
  const tn = geoVCross({ x: l2.a.x - l1.a.x, y: l2.a.y - l1.a.y }, v);
  let nx = l1.a.x * D + tn * u.x, ny = l1.a.y * D + tn * u.y;
  if (D < 0) { D = -D; nx = -nx; ny = -ny; }
  const int = nx % D === 0 && ny % D === 0;
  return { nx, ny, D, int, x: int ? nx / D : null, y: int ? ny / D : null };
}
/* le point rationnel I (nx/D, ny/D) est-il sur la droite l ? */
const geoOnLineR = (l, I) => { const u = geoVec(l); return u.x * (I.ny - l.a.y * I.D) - u.y * (I.nx - l.a.x * I.D) === 0; };
const geoOnLine = (l, P) => geoCross(l.a, l.b, P) === 0;
/* P est-il à au moins 1,5 unité de la droite l ? (4·cross² ≥ 9·|ab|²) */
const geoFarFrom = (l, P) => { const c = geoCross(l.a, l.b, P); return 4 * c * c >= 9 * geoD2(l.a, l.b); };
/* trois droites parmi `ls` passent-elles par un même point ? */
function geoHasConcurrent(ls) {
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) {
    const I = geoIsect(ls[i], ls[j]); if (!I) continue;
    for (let k = j + 1; k < ls.length; k++) if (geoOnLineR(ls[k], I)) return true;
  }
  return false;
}

/* portion visible d'une droite : paramètres [lo, hi] de a vers b dans le repère, et longueur (unités) — mise en page seulement, jamais une décision de réponse */
function geoClip(fig, A, B) {
  const g = fig.grid, dx = B.x - A.x, dy = B.y - A.y; let lo = -Infinity, hi = Infinity;
  for (const [a0, d, mn, mx] of [[A.x, dx, g.xmin, g.xmax], [A.y, dy, g.ymin, g.ymax]]) {
    if (d === 0) { if (a0 < mn || a0 > mx) return null; } else { const t1 = (mn - a0) / d, t2 = (mx - a0) / d; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); }
  }
  return lo < hi ? { lo, hi, len: (hi - lo) * Math.sqrt(dx * dx + dy * dy) } : null;
}
/* cadre [x0, x1, y0, y1] (centièmes) de l'étiquette d'une droite `u` ({ A, B }) à son extrémité visible `end` ; null si la droite ne coupe pas le repère */
function geoTagBox(fig, u, end) {
  const c = geoClip(fig, u.A, u.B); if (!c) return null;
  const t = end ? c.hi : c.lo, g = fig.grid, T = GEO_TAG, ex = Math.round((u.A.x + t * (u.B.x - u.A.x)) * 100), ey = Math.round((u.A.y + t * (u.B.y - u.A.y)) * 100);
  if (ex <= g.xmin * 100 + 1) return [ex - T.gap - 2 * T.hw, ex - T.gap, ey - T.hh, ey + T.hh];
  if (ex >= g.xmax * 100 - 1) return [ex + T.gap, ex + T.gap + 2 * T.hw, ey - T.hh, ey + T.hh];
  if (ey <= g.ymin * 100 + 1) return [ex - T.hw, ex + T.hw, ey - T.gap - 2 * T.hh, ey - T.gap];
  return [ex - T.hw, ex + T.hw, ey + T.gap, ey + T.gap + 2 * T.hh];
}
/* choisit, droite par droite, l'extrémité dont l'étiquette ne chevauche aucune étiquette déjà placée (repli : l'extrémité 0, que figCheck signalera) */
function geoTagPlace(fig) {
  const placed = [];
  geoObjs(fig).filter(u => u.o.tag).forEach(u => {
    const ends = [0, 1].map(e => ({ e, box: geoTagBox(fig, u, e) })).filter(x => x.box), pick = ends.find(x => !placed.some(b => geoOverlap(x.box, b))) || ends[0];
    if (pick) { u.o.tagEnd = pick.e; placed.push(pick.box); }
  });
  return fig;
}

/* contrôles propres aux figures de droites étiquetables (au moins un objet porte un champ `tag`) */
function geoParProblems(fig) {
  const out = [], g = fig.grid;
  if (!g) return ['figure de droites sans repère'];
  const us = geoObjs(fig);
  if (us.length !== fig.objs.length) return out; // objets mal formés : déjà signalés
  if (us.some(u => u.kind !== 'line')) out.push('une figure de droites ne contient que des droites');
  const L = us.map(u => ({ id: u.o.id, tag: u.o.tag, a: u.A, b: u.B, d: geoVec({ a: u.A, b: u.B }) }));
  if (L.some(l => typeof l.tag !== 'string')) { out.push('tag manquant ou mal formé'); return out; }
  const tagged = L.filter(l => l.tag);
  if (new Set(tagged.map(l => l.tag)).size !== tagged.length) out.push('deux droites portent la même étiquette');
  L.forEach((l, i) => {
    const c = geoClip(fig, l.a, l.b);
    if (!c) out.push('droite hors du repère : ' + l.id); else if (c.len < 3) out.push('droite trop courte dans le repère : ' + l.id);
    L.slice(i + 1).forEach(m => {
      const cr = geoVCross(l.d, m.d);
      if (cr !== 0 && !geoApart(l.d, m.d)) out.push('directions trop proches (moins de 10°) : ' + l.id + ' et ' + m.id);
      if (cr === 0) { const w = geoCross(l.a, m.a, { x: l.a.x + l.d.x, y: l.a.y + l.d.y }); if (w * w < geoVN(l.d)) out.push('droites parallèles à moins d’une unité : ' + l.id + ' et ' + m.id); }
      else if (l.tag && m.tag) { const I = geoIsect(l, m); if (!I.int || !geoInGrid(g, I.x, I.y)) out.push('intersection hors du quadrillage ou non entière : ' + l.id + ' et ' + m.id); }
    });
  });
  const boxes = [];
  tagged.forEach(l => {
    const u = us.find(x => x.o.id === l.id), box = (l.tag && (u.o.tagEnd === 0 || u.o.tagEnd === 1)) ? geoTagBox(fig, u, u.o.tagEnd) : null;
    if (!box) { out.push('étiquette de droite sans position : ' + l.id); return; }
    if (boxes.some(b => geoOverlap(box, b))) out.push('étiquettes de droites qui se chevauchent : ' + l.id);
    boxes.push(box);
  });
  const byId = id => L.find(l => l.id === id);
  (Array.isArray(fig.marks) ? fig.marks : []).forEach((m, i) => {
    if (m && m.kind === 'right') { const a = byId(m.a), b = byId(m.b); if (!a || !b || a === b || geoVDot(a.d, b.d) !== 0) out.push('angle droit mal placé : repère ' + i); }
    else if (m && m.kind === 'par') { const a = Array.isArray(m.objs) && m.objs.length === 2 ? byId(m.objs[0]) : null, b = a ? byId(m.objs[1]) : null; if (!a || !b || a === b || geoVCross(a.d, b.d) !== 0) out.push('codage de parallélisme mal placé : repère ' + i); }
    else out.push('repère inconnu : ' + i);
  });
  return out;
}

/* ---- construction ---- */
const geoN = (n, w) => n + ' ' + w + (n > 1 ? 'x' : '');
/* « avance de 2 carreaux vers la droite et monte de 1 carreau » (v normalisé : x ≥ 0) */
function geoMoveWords(v) {
  const m = [];
  if (v.x) m.push('avance de ' + geoN(Math.abs(v.x), 'carreau') + ' vers la droite');
  if (v.y) m.push((v.y > 0 ? 'monte de ' : 'descend de ') + geoN(Math.abs(v.y), 'carreau'));
  return m.join(' et ');
}
const geoTagOf = (l, i) => l.tag || GEO_TAGS[i];

/* lines : [{ a, b, tag }] dans l'ordre d'affichage ; vis : points visibles [{ l, x, y }] ; marks : [{ kind:'right', a:i, b:j } | { kind:'par', objs:[i, j] }] (indices de lignes) */
function geoParFig(lines, vis, marks) {
  const points = [], objs = [];
  lines.forEach((l, i) => {
    const ia = 'h' + (2 * i + 1), ib = 'h' + (2 * i + 2);
    points.push({ id: ia, x: l.a.x, y: l.a.y, label: ia, hidden: true }, { id: ib, x: l.b.x, y: l.b.y, label: ib, hidden: true });
    objs.push({ id: 'o' + (i + 1), kind: 'line', a: ia, b: ib, name: '', tag: l.tag || '' });
  });
  (vis || []).forEach(v => points.push({ id: v.l, x: v.x, y: v.y, label: v.l }));
  const oid = i => 'o' + (i + 1);
  const mk = (marks || []).map(m => m.kind === 'right' ? { kind: 'right', a: oid(m.a), b: oid(m.b) } : { kind: 'par', objs: [oid(m.objs[0]), oid(m.objs[1])] });
  const fig = { grid: { ...GEO_PGRID }, points, objs, marks: mk };
  geoPlaceLabels(fig); geoTagPlace(fig);
  return fig;
}

/* codes de confusion X-for-T (X choisi à la place de T), jamais la bonne valeur */
const geoRelAlt = (ids, truth) => { const alt = {}; Object.keys(ids).forEach(r => { if (r !== truth) alt[r + '-for-' + truth] = [ids[r]]; }); return alt; };

/* spec.sub ∈ touch (P1, P2) | point, rel, which (P3) | deduce, conc (P4) ; spec.lines = [{ a, b, tag }] dans l'ordre d'affichage */
function geoBuildPar(spec) {
  const { p, sub } = spec, L = spec.lines, vec = i => geoVec(L[i]), oid = i => 'o' + (i + 1), tg = i => geoTagOf(L[i], i);
  const perm = spec.perm || [0, 1, 2, 3];
  if (sub === 'touch') {
    const fig = geoParFig(L), ref = spec.ref, rel = spec.rel, rv = vec(ref), alt = {};
    const hits = L.map((l, i) => i).filter(i => i !== ref && geoParRel(rv, vec(i)) === rel), answer = hits.length === 1 ? oid(hits[0]) : undefined;
    L.forEach((l, i) => {
      if (oid(i) === answer) return;
      const r = i === ref ? null : geoParRel(rv, vec(i));
      const code = i === ref ? 'same-line' : rel === 'par' ? (r === 'perp' ? 'obj-perp-for-par' : r === 'sec' && geoBand(geoVCross(rv, vec(i)), rv, vec(i)) ? 'near-par' : null)
        : (r === 'par' ? 'obj-par-for-perp' : r === 'sec' && geoBand(geoVDot(rv, vec(i)), rv, vec(i)) ? 'near-perp' : null);
      if (code) (alt[code] = alt[code] || []).push(oid(i));
    });
    const nv = geoNormV({ x: rv.x / geoGcd(rv.x, rv.y), y: rv.y / geoGcd(rv.x, rv.y) });
    const axis = nv.x === 0 || nv.y === 0;
    const explain = rel === 'par'
      ? 'Deux droites parallèles ont exactement la même direction et ne se coupent jamais. ' + (axis ? 'Ici, (d) est ' + (nv.y === 0 ? 'horizontale' : 'verticale') + ' : la parallèle l’est aussi.' : 'La droite (d) ' + geoMoveWords(nv) + ' : la parallèle fait exactement pareil.')
      : 'Deux droites perpendiculaires se coupent en formant un angle droit. ' + (axis ? 'Ici, (d) est ' + (nv.y === 0 ? 'horizontale' : 'verticale') + ' : une perpendiculaire est ' + (nv.y === 0 ? 'verticale' : 'horizontale') + '.' : 'La droite (d) ' + geoMoveWords(nv) + ' : une perpendiculaire échange les deux nombres, avec un sens changé, et ' + geoMoveWords(geoPerpV(nv)) + '.');
    return { family: 'par', p, prompt: 'Touche la droite ' + (rel === 'par' ? 'parallèle' : 'perpendiculaire') + ' à (d).', mode: 'tap-object', fig, answer, alt, explain, sol: { objs: [answer] } };
  }
  if (sub === 'point') {
    const [i, j] = spec.asked, fig = geoParFig(L), I = geoIsect(L[i], L[j]), alt = {};
    const k = [0, 1, 2].find(x => x !== i && x !== j), others = [geoIsect(L[i], L[k]), geoIsect(L[j], L[k])].filter(o => o && o.int).map(o => ({ x: o.x, y: o.y }));
    const answer = I && I.int ? { x: I.x, y: I.y } : undefined;
    if (answer) {
      alt['other-intersection'] = others.filter(o => !geoSamePt(o, answer));
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: answer.x + dx, y: answer.y + dy })).filter(q => geoInGrid(GEO_PGRID, q.x, q.y) && !others.some(o => geoSamePt(o, q)));
      alt['near-node'] = near;
    }
    return { family: 'par', p, prompt: 'Touche le point d’intersection de ' + tg(i) + ' et ' + tg(j) + '.', mode: 'tap-point', fig, answer, alt,
      explain: 'Le point d’intersection de ' + tg(i) + ' et ' + tg(j) + ' est le seul point qui est sur les deux droites à la fois' + (answer ? ' : c’est le point où elles se croisent.' : '.'), sol: { points: answer ? [answer] : [], objs: [oid(i), oid(j)] } };
  }
  if (sub === 'rel') {
    const fig = geoParFig(L), truth = geoParRel(vec(0), vec(1)), ids = ['par', 'perp', 'sec'];
    const explain = truth === 'par' ? tg(0) + ' et ' + tg(1) + ' ont la même direction et ne se coupent jamais : elles sont parallèles.'
      : truth === 'perp' ? tg(0) + ' et ' + tg(1) + ' se coupent en formant un angle droit : elles sont perpendiculaires.'
      : tg(0) + ' et ' + tg(1) + ' se coupent, mais pas à angle droit : elles sont sécantes, non perpendiculaires.';
    return { family: 'par', p, prompt: 'Les droites ' + tg(0) + ' et ' + tg(1) + ' sont…', mode: 'choose', fig, choices: perm.slice(0, 3).map(k => ({ id: ids[k], label: GEO_REL_NAME[ids[k]] })), answer: truth,
      alt: geoRelAlt({ par: 'par', perp: 'perp', sec: 'sec' }, truth), explain, sol: { objs: [oid(0), oid(1)] } };
  }
  if (sub === 'which') {
    const A = spec.A, fig = geoParFig(L, [{ l: 'A', x: A.x, y: A.y }]), on = [0, 1, 2].filter(i => geoOnLine(L[i], A)), pairs = [[0, 1], [0, 2], [1, 2]];
    const pid = pr => String(tg(pr[0])[1]) + tg(pr[1])[1], good = on.length === 2 ? pid(on) : undefined, alt = {};
    pairs.forEach(pr => { if (pid(pr) !== good) (alt['one-line-through'] = alt['one-line-through'] || []).push(pid(pr)); });
    return { family: 'par', p, prompt: 'A est le point d’intersection de deux de ces droites. Lesquelles ?', mode: 'choose', fig,
      choices: perm.slice(0, 3).map(k => ({ id: pid(pairs[k]), label: tg(pairs[k][0]) + ' et ' + tg(pairs[k][1]) })), answer: good, alt,
      explain: on.length === 2 ? 'Le point A est sur ' + tg(on[0]) + ' et sur ' + tg(on[1]) + ' : c’est leur point d’intersection. La droite ' + tg([0, 1, 2].find(x => !on.includes(x))) + ' ne passe pas par A.' : '', sol: { objs: on.map(oid) } };
  }
  if (sub === 'deduce') {
    const idx = t => L.findIndex(l => l.tag === t), d = idx('(d)'), e = idx('(e)'), f = idx('(f)'), [g1, g2] = spec.given, sym = { par: '∥', perp: '⊥' };
    const marks = [[g1, d, e], [g2, e, f]].filter(g => g[0] !== 'sec').map(([g, x, y]) => ({ kind: g === 'perp' ? 'right' : 'par', a: x, b: y, objs: [x, y] })); // la relation « sécantes » n'est pas codée
    const fig = geoParFig(L, [], marks), truth = geoParRel(vec(d), vec(f)), ids = ['par', 'perp', 'sec', 'unknown'];
    const part = (g, x, y) => g === 'sec' ? '(' + x + ') coupe (' + y + ') sans lui être perpendiculaire' : '(' + x + ') ' + sym[g] + ' (' + y + ')'; // jamais le libellé d'un choix dans l'énoncé
    const explain = g1 === 'perp' && g2 === 'perp' ? 'Deux droites perpendiculaires à une même droite sont parallèles entre elles : (d) et (f) sont parallèles.'
      : g1 === 'par' && g2 === 'par' ? 'Deux droites parallèles à une même droite sont parallèles entre elles : (d) et (f) sont parallèles.'
      : g1 === 'par' && g2 === 'perp' ? 'Si (d) est parallèle à (e) et (e) perpendiculaire à (f), alors (d) est aussi perpendiculaire à (f).'
      : g1 === 'perp' && g2 === 'par' ? 'Si (d) est perpendiculaire à (e) et (e) parallèle à (f), alors (d) est aussi perpendiculaire à (f).'
      : g1 === 'par' ? 'Comme (d) est parallèle à (e), (d) coupe (f) exactement comme (e) la coupe : sans angle droit. (d) et (f) sont donc sécantes, non perpendiculaires.'
      : g2 === 'par' ? 'Comme (e) est parallèle à (f), (d) coupe (f) exactement comme (d) coupe (e) : sans angle droit. (d) et (f) sont donc sécantes, non perpendiculaires.'
      : g1 === 'perp' ? 'Comme (d) est perpendiculaire à (e) et que (f) coupe (e) sans angle droit, (f) n’est ni parallèle ni perpendiculaire à (d). (d) et (f) sont donc sécantes, non perpendiculaires.'
      : 'Comme (e) est perpendiculaire à (f) et que (d) coupe (e) sans angle droit, (d) n’est ni parallèle ni perpendiculaire à (f). (d) et (f) sont donc sécantes, non perpendiculaires.';
    return { family: 'par', p, prompt: part(g1, 'd', 'e') + (g1 === 'sec' || g2 === 'sec' ? ' ; ' : ' et ') + part(g2, 'e', 'f') + ' : que dire de (d) et (f) ?', mode: 'choose', fig,
      choices: perm.map(k => ({ id: ids[k], label: ids[k] === 'unknown' ? 'on ne peut pas savoir' : GEO_REL_NAME[ids[k]] })), answer: truth,
      alt: geoRelAlt({ par: 'par', perp: 'perp', sec: 'sec', unknown: 'unknown' }, truth), explain, sol: { objs: [oid(d), oid(f)] } };
  }
  /* conc : que dire de ces trois droites ? (concourantes, triangle, deux parallèles : trois choix exclusifs) */
  const fig = geoParFig(L), par = [[0, 1], [0, 2], [1, 2]].filter(([i, j]) => geoVCross(vec(i), vec(j)) === 0);
  const truth = par.length ? 'par2' : geoHasConcurrent(L) ? 'conc' : 'tri', ids = ['conc', 'tri', 'par2'], I = truth === 'conc' ? geoIsect(L[0], L[1]) : null;
  const explain = truth === 'conc' ? 'Les trois droites passent par le même point : elles sont concourantes.'
    : truth === 'tri' ? 'Les trois droites se coupent deux à deux, mais pas toutes au même point : elles forment un triangle, elles ne sont pas concourantes.'
    : par.length === 1 ? tg(par[0][0]) + ' et ' + tg(par[0][1]) + ' ont la même direction et ne se coupent jamais : elles sont parallèles. La troisième droite les coupe toutes les deux.' : '';
  return { family: 'par', p, prompt: 'Ces trois droites sont…', mode: 'choose', fig, choices: perm.filter(k => k < 3).map(k => ({ id: ids[k], label: GEO_CONC_LABEL[ids[k]] })), answer: truth,
    alt: geoRelAlt({ conc: 'conc', tri: 'tri', par2: 'par2' }, truth), explain,
    sol: truth === 'conc' ? { points: [{ x: I.x, y: I.y }] } : truth === 'tri' ? { objs: [oid(0), oid(1), oid(2)] } : { objs: (par[0] || []).map(oid) } };
}

/* ---- tirages ---- */
const geoInner = (rng, lo, hi) => ({ x: geoInt(rng, lo, hi), y: geoInt(rng, lo, hi) });
/* n valeurs de [lo, hi] deux à deux distantes d'au moins `gap` (null si le tirage échoue) */
function geoPickSpaced(rng, n, lo, hi, gap) {
  const out = [];
  geoShuffle(rng, geoRange(lo, hi)).forEach(v => { if (out.length < n && out.every(c => Math.abs(c - v) >= gap)) out.push(v); });
  return out.length === n ? out : null;
}
/* deux points consécutifs P0 + m·w, P0 + (m+1)·w dans le repère et hors de `avoid`, dans un sens tiré au hasard ; null si aucun */
function geoAnchors(P0, w, avoid, rng, tag) {
  const c = [];
  for (let m = -10; m <= 10; m++) {
    const a = { x: P0.x + m * w.x, y: P0.y + m * w.y }, b = { x: a.x + w.x, y: a.y + w.y };
    if (geoInGrid(GEO_PGRID, a.x, a.y) && geoInGrid(GEO_PGRID, b.x, b.y) && ![a, b].some(q => avoid.some(r => geoSamePt(q, r)))) c.push([a, b]);
  }
  if (!c.length) return null;
  const [a, b] = geoPickOf(rng, c);
  return geoCoin(rng) ? { a, b, tag: tag || '' } : { a: b, b: a, tag: tag || '' };
}
/* [{ P0, w, tag }] → [{ a, b, tag }] (null si une droite n'a pas d'ancrage) */
function geoAnchorAll(defs, avoid, rng) {
  const out = defs.map(d => geoAnchors(d.P0, d.w, avoid, rng, d.tag));
  return out.every(Boolean) ? out : null;
}
/* parallèles trop proches ? (au moins 2 unités entre deux droites de même direction, à partir de leurs définitions) */
const geoSpacedDefs = defs => defs.every((x, i) => defs.every((y, j) => { if (i >= j || geoVCross(x.w, y.w) !== 0) return true; const c = geoCross(x.P0, { x: x.P0.x + x.w.x, y: x.P0.y + x.w.y }, y.P0); return c * c >= 4 * geoVN(x.w); }));

function geoSpecTouch(p, rng, rel) {
  let defs;
  if (p === 1) {
    const hor = geoCoin(rng), dW = hor ? { x: 1, y: 0 } : { x: 0, y: 1 }, oW = hor ? { x: 0, y: 1 } : { x: 1, y: 0 }, nDec = 2; // toujours 4 droites : (d) + 3 candidats (avec 2 candidats, un élève qui ne connaît pas le mot réussit une fois sur deux au hasard)
    const nSame = rel === 'par' ? 1 : nDec, nOther = rel === 'par' ? nDec : 1;
    const cs = geoPickSpaced(rng, 1 + nSame, 1, 9, 2), os = geoPickSpaced(rng, nOther, 1, 9, 2);
    if (!cs || !os) return null;
    const along = c => hor ? { x: geoInt(rng, 1, 9), y: c } : { x: c, y: geoInt(rng, 1, 9) }, across = c => hor ? { x: c, y: geoInt(rng, 1, 9) } : { x: geoInt(rng, 1, 9), y: c };
    defs = cs.map((c, i) => ({ P0: along(c), w: dW, tag: i === 0 ? '(d)' : '' })).concat(os.map(c => ({ P0: across(c), w: oW, tag: '' })));
  } else {
    const v0 = geoPickOf(rng, GEO_DIR14), pw = geoPerpV(v0), partner = rel === 'par' ? pw : v0; // le leurre « de l'autre orientation »
    const pool = GEO_DIR14.filter(w => { const c = geoVCross(v0, w), d = geoVDot(v0, w); return c !== 0 && d !== 0 && geoApart(v0, w) && geoApart(pw, w) && geoApart(partner, w); });
    const near = pool.filter(w => rel === 'par' ? geoBand(geoVCross(v0, w), v0, w) : geoBand(geoVDot(v0, w), v0, w));
    const third = geoPickOf(rng, near.length && geoCoin(rng) ? near : pool);
    if (!third) return null;
    defs = [{ P0: geoInner(rng, 2, 8), w: v0, tag: '(d)' }, { P0: geoInner(rng, 2, 8), w: rel === 'par' ? v0 : pw, tag: '' }, { P0: geoInner(rng, 2, 8), w: partner, tag: '' }, { P0: geoInner(rng, 2, 8), w: third, tag: '' }];
  }
  if (!geoSpacedDefs(defs)) return null;
  const order = geoShuffle(rng, defs.map((d, i) => i)), lines = geoAnchorAll(order.map(i => defs[i]), [], rng);
  return lines ? { p, sub: 'touch', rel, ref: order.indexOf(0), lines } : null;
}

/* triangle I, J, K : (I, u), (I, v), (J, K − J) ; les trois sommets sont entiers par construction */
function geoTriDefs(rng) {
  for (let k = 0; k < 20; k++) { const T = geoTriDefs1(rng); if (T) return T; } // tirages bon marché (aucune figure construite)
  return null;
}
function geoTriDefs1(rng) {
  const u = geoPickOf(rng, GEO_DIR14), v = geoPickOf(rng, GEO_DIR14.filter(w => geoVCross(u, w) !== 0)), I = geoInner(rng, 3, 7), nz = [-3, -2, -1, 1, 2, 3];
  const s = geoPickOf(rng, nz), t = geoPickOf(rng, nz), J = { x: I.x + s * u.x, y: I.y + s * u.y }, K = { x: I.x + t * v.x, y: I.y + t * v.y };
  if (![J, K].every(q => geoInGrid({ xmin: 1, xmax: 9, ymin: 1, ymax: 9 }, q.x, q.y)) || geoD2(I, J) < 4 || geoD2(I, K) < 4 || geoD2(J, K) < 4) return null;
  const f = { x: K.x - J.x, y: K.y - J.y }, g = geoGcd(f.x, f.y), w = { x: f.x / g, y: f.y / g };
  if (Math.abs(w.x) > 3 || Math.abs(w.y) > 3) return null; // des ancrages consécutifs, hors des sommets, doivent exister sur la troisième droite
  if (![[u, v], [u, w], [v, w]].every(([a, b]) => geoVCross(a, b) !== 0 && geoApart(a, b))) return null;
  return { I, J, K, defs: [{ P0: I, w: u }, { P0: I, w: v }, { P0: J, w }] };
}

function geoSpecPoint(rng) {
  const T = geoTriDefs(rng); if (!T) return null;
  const order = geoShuffle(rng, [0, 1, 2]), lines = geoAnchorAll(order.map(i => T.defs[i]), [T.I, T.J, T.K], rng);
  if (!lines) return null;
  lines.forEach((l, i) => { l.tag = GEO_TAGS[i]; });
  const asked = geoPickOf(rng, [[0, 1], [0, 2], [1, 2]]);
  return { p: 3, sub: 'point', asked, lines };
}
function geoSpecRel(rng, rel) {
  let defs;
  if (rel === 'par') {
    const u = geoPickOf(rng, GEO_DIR14); defs = [{ P0: geoInner(rng, 2, 8), w: u }, { P0: geoInner(rng, 2, 8), w: u }];
  } else {
    const I = geoInner(rng, 3, 7), u = geoPickOf(rng, GEO_DIR14);
    const cand = rel === 'perp' ? [geoPerpV(u)] : GEO_DIR14.filter(w => geoVDot(u, w) !== 0 && geoVCross(u, w) !== 0 && geoApart(u, w) && 100000 * geoVDot(u, w) * geoVDot(u, w) >= 3016 * geoVN(u) * geoVN(w));
    if (!cand.length) return null;
    defs = [{ P0: I, w: u }, { P0: I, w: geoPickOf(rng, cand) }];
  }
  if (!geoSpacedDefs(defs)) return null;
  const lines = geoAnchorAll(defs, [], rng);
  if (!lines) return null;
  lines[0].tag = '(d)'; lines[1].tag = '(e)';
  return { p: 3, sub: 'rel', lines, perm: geoShuffle(rng, [0, 1, 2]) };
}
function geoSpecWhich(rng) {
  const T = geoTriDefs(rng); if (!T) return null;
  const V = [T.I, T.J, T.K], A = geoPickOf(rng, V), order = geoShuffle(rng, [0, 1, 2]), lines = geoAnchorAll(order.map(i => T.defs[i]), V, rng);
  if (!lines) return null;
  const off = lines.filter(l => !geoOnLine(l, A)); // la droite qui ne passe pas par A en est à au moins 1,5 unité (comme les sommets de « conc »)
  if (off.length !== 1 || !geoFarFrom(off[0], A)) return null;
  lines.forEach((l, i) => { l.tag = GEO_TAGS[i]; });
  return { p: 3, sub: 'which', A: { x: A.x, y: A.y }, lines, perm: geoShuffle(rng, [0, 1, 2]) };
}

/* énoncés de raisonnement par réponse (la réponse est tirée d'abord : les trois bonnes réponses sont équilibrées, « on ne peut pas savoir » n'est jamais juste).
   Valides et déterminés : ∥ ∥ → ∥ ; ⊥ ⊥ → ∥ ; ∥ ⊥ et ⊥ ∥ → ⊥ ; une seule relation « sécantes, non perpendiculaires » avec ∥ ou ⊥ → sécantes, non perpendiculaires (l'angle avec la transversale est conservé ou complété à 90°, jamais 0 ni 90). */
const GEO_GIVEN_BY = { par: [['perp', 'perp'], ['par', 'par']], perp: [['par', 'perp'], ['perp', 'par']], sec: [['par', 'sec'], ['sec', 'par'], ['perp', 'sec'], ['sec', 'perp']] };
function geoSpecDeduce(rng, given) {
  const b = geoPickOf(rng, GEO_DIR14), pb = geoPerpV(b), swap = geoCoin(rng), u = swap ? pb : b, v = swap ? b : pb;
  const I = geoInner(rng, 3, 7), lam = geoPickOf(rng, [-3, -2, 2, 3]), at = k => ({ x: I.x + k * v.x, y: I.y + k * v.y });
  let defs;
  if (given[0] === 'perp' && given[1] === 'perp') defs = [{ P0: I, w: u, tag: '(d)' }, { P0: I, w: v, tag: '(e)' }, { P0: at(lam), w: u, tag: '(f)' }]; // d ∥ f, e transversale
  else if (given[0] === 'par' && given[1] === 'perp') defs = [{ P0: I, w: u, tag: '(d)' }, { P0: at(lam), w: u, tag: '(e)' }, { P0: I, w: v, tag: '(f)' }]; // d ∥ e, f transversale
  else if (given[0] === 'perp' && given[1] === 'par') defs = [{ P0: I, w: v, tag: '(d)' }, { P0: I, w: u, tag: '(e)' }, { P0: at(lam), w: u, tag: '(f)' }]; // d transversale, e ∥ f
  else if (given[0] === 'par' && given[1] === 'par') { const ls = geoPickSpaced(rng, 3, -3, 3, 2); if (!ls) return null; defs = ls.map((k, i) => ({ P0: at(k), w: u, tag: GEO_TAGS[i] })); }
  else { // une relation « sécantes, non perpendiculaires » ; les trois sommets d'intersection sont des nœuds entiers, la troisième direction est à au moins 10° de ∥ et de ⊥
    if (given[0] === 'par' || given[1] === 'par') {
      const pool = GEO_DIR14.filter(w => geoVCross(u, w) !== 0 && geoVDot(u, w) !== 0 && geoApart(u, w) && geoApart(v, w)), w = geoPickOf(rng, pool);
      if (!w) return null;
      const K = { x: I.x + lam * w.x, y: I.y + lam * w.y }; // un nœud de la transversale, loin de I
      defs = given[0] === 'par' ? [{ P0: K, w: u, tag: '(d)' }, { P0: I, w: u, tag: '(e)' }, { P0: I, w, tag: '(f)' }] : [{ P0: I, w, tag: '(d)' }, { P0: I, w: u, tag: '(e)' }, { P0: K, w: u, tag: '(f)' }];
    } else { // ⊥ et sécante : triangle I, P (sur la direction u), Q (sur la direction v) ; la droite PQ coupe les deux à 45° ou presque
      const a = geoPickOf(rng, [-3, -2, -1, 1, 2, 3]), bb = geoPickOf(rng, [-3, -2, -1, 1, 2, 3]), P = { x: I.x + a * u.x, y: I.y + a * u.y }, w0 = { x: a * u.x - bb * v.x, y: a * u.y - bb * v.y }, g = geoGcd(w0.x, w0.y), w = geoNormV({ x: w0.x / g, y: w0.y / g });
      if (!geoApart(u, w) || !geoApart(v, w) || geoVCross(u, w) === 0 || geoVDot(u, w) === 0) return null;
      defs = given[0] === 'perp' ? [{ P0: I, w: v, tag: '(d)' }, { P0: I, w: u, tag: '(e)' }, { P0: P, w, tag: '(f)' }] : [{ P0: P, w, tag: '(d)' }, { P0: I, w: u, tag: '(e)' }, { P0: I, w: v, tag: '(f)' }];
    }
  }
  if (!defs.every(d => geoInGrid({ xmin: 1, xmax: 9, ymin: 1, ymax: 9 }, d.P0.x, d.P0.y)) || !geoSpacedDefs(defs)) return null;
  const order = geoShuffle(rng, [0, 1, 2]), lines = geoAnchorAll(order.map(i => defs[i]), [], rng);
  return lines && !(given.includes('sec') && geoHasConcurrent(lines)) ? { p: 4, sub: 'deduce', given, lines, perm: geoShuffle(rng, [0, 1, 2, 3]) } : null;
}
function geoSpecConc(rng, kind) {
  let defs, avoid;
  if (kind === 'conc') { // concourantes
    const I = geoInner(rng, 3, 7), ws = geoShuffle(rng, GEO_DIR14).slice(0, 3);
    if (!ws.every((a, i) => ws.every((c, j) => i >= j || (geoVCross(a, c) !== 0 && geoApart(a, c))))) return null;
    defs = ws.map(w => ({ P0: I, w })); avoid = [I];
  } else if (kind === 'par2') { // deux parallèles (écart d'au moins 2 unités) et une transversale qui les coupe en deux nœuds entiers ; jamais trois parallèles
    const u = geoPickOf(rng, GEO_DIR14), ws = GEO_DIR14.filter(w => geoVCross(u, w) !== 0 && geoApart(u, w));
    const I = geoInner(rng, 2, 8), w = geoPickOf(rng, ws), t = geoPickOf(rng, [-3, -2, 2, 3]), K = { x: I.x + t * w.x, y: I.y + t * w.y };
    if (!geoInGrid({ xmin: 1, xmax: 9, ymin: 1, ymax: 9 }, K.x, K.y)) return null;
    defs = [{ P0: I, w: u }, { P0: K, w: u }, { P0: I, w }]; avoid = [I, K];
    if (!geoSpacedDefs(defs)) return null;
  } else { // triangle : chaque sommet à au moins 1,5 unité de la droite opposée
    const T = geoTriDefs(rng); if (!T) return null;
    const V = [T.I, T.J, T.K], opp = [{ a: T.J, b: T.K }, { a: T.I, b: T.K }, { a: T.I, b: T.J }]; // I est sur (I,u) et (I,v) : la droite opposée est (JK), etc. — vérifié par géométrie
    if (!(geoFarFrom(opp[0], V[0]) && geoFarFrom(opp[1], V[1]) && geoFarFrom(opp[2], V[2]))) return null;
    defs = T.defs; avoid = V;
  }
  const lines = geoAnchorAll(geoShuffle(rng, defs), avoid, rng);
  if (!lines) return null;
  lines.forEach((l, i) => { l.tag = GEO_TAGS[i]; });
  return { p: 4, sub: 'conc', lines, perm: geoShuffle(rng, [0, 1, 2]) };
}
/* la variante (et son paramètre : relation demandée, concourantes ou non, énoncé) est tirée UNE fois, puis ses tirages, bon marché, sont répétés jusqu'à 25 fois :
   une variante plus difficile à réussir ne devient ni un repli, ni plus rare (la répartition des variantes reste celle du tirage initial) */
function geoSpecPar(p, rng) {
  let one;
  if (p <= 2) { const rel = geoCoin(rng) ? 'par' : 'perp'; one = r => geoSpecTouch(p, r, rel); }
  else if (p === 3) { const k = geoInt(rng, 0, 2), rel = geoPickOf(rng, ['par', 'perp', 'sec']); one = r => k === 0 ? geoSpecPoint(r) : k === 1 ? geoSpecRel(r, rel) : geoSpecWhich(r); }
  else if (geoCoin(rng)) { const truth = geoPickOf(rng, ['par', 'perp', 'sec']), given = geoPickOf(rng, GEO_GIVEN_BY[truth]); one = r => geoSpecDeduce(r, given); }
  else { const kind = geoPickOf(rng, ['conc', 'tri', 'par2']); one = r => geoSpecConc(r, kind); }
  for (let i = 0; i < 25; i++) { const s = one(rng); if (s) return s; }
  return null;
}
function geoGenPar(p, rng) {
  for (let essai = 0; essai < 40; essai++) {
    const spec = geoSpecPar(p, rng); if (!spec) continue;
    const q = geoBuildPar(spec), ck = figCheck(q.fig);
    if (ck.ok && geoOkPar(q)) return q;
  }
  return geoFallback('par', p);
}

/* filet de sécurité : la question respecte-t-elle son palier, avec une seule bonne réponse ? (tout est recalculé à partir de la figure, par produits en croix et scalaires entiers) */
function geoOkPar(q) {
  if (!q || q.family !== 'par' || !q.fig || !q.alt || !Array.isArray(q.fig.objs) || !Array.isArray(q.fig.points) || !Array.isArray(q.fig.marks)) return false;
  const fig = q.fig, us = geoObjs(fig);
  if (!fig.grid || fig.grid.labels !== false || ['xmin', 'xmax', 'ymin', 'ymax'].some(k => fig.grid[k] !== GEO_PGRID[k]) || us.length !== fig.objs.length || us.some(u => u.kind !== 'line')) return false;
  const L = us.map(u => ({ id: u.o.id, tag: u.o.tag, a: u.A, b: u.B, d: geoVec({ a: u.A, b: u.B }) })), vis = fig.points.filter(x => !x.hidden), tagged = L.filter(l => l.tag);
  if (L.some(l => typeof l.tag !== 'string') || fig.points.filter(x => x.hidden).length !== 2 * L.length) return false;
  const prim = d => geoGcd(d.x, d.y) === 1;
  let m;
  if ((m = /^Touche la droite (parallèle|perpendiculaire) à \(d\)\.$/.exec(q.prompt))) {
    const want = m[1] === 'parallèle' ? 'par' : 'perp', ref = L.find(l => l.tag === '(d)');
    if (q.mode !== 'tap-object' || q.p > 2 || !ref || tagged.length !== 1 || vis.length || fig.marks.length || L.length !== 4) return false;
    if (!L.every(l => prim(l.d) && (q.p === 1 ? (l.d.x === 0) !== (l.d.y === 0) : l.d.x !== 0 && l.d.y !== 0 && Math.abs(l.d.x) <= 3 && Math.abs(l.d.y) <= 3))) return false;
    const hits = L.filter(l => l !== ref && geoParRel(ref.d, l.d) === want), opp = want === 'par' ? 'perp' : 'par';
    return hits.length === 1 && q.answer === hits[0].id && L.some(l => l !== ref && geoParRel(ref.d, l.d) === opp) && !geoHasConcurrent(L);
  }
  if (q.p === 3 && /^Touche le point d’intersection de \((d|e|f)\) et \((d|e|f)\)\.$/.test(q.prompt)) {
    m = /\((.)\) et \((.)\)/.exec(q.prompt);
    const A = L.find(l => l.tag === '(' + m[1] + ')'), B = L.find(l => l.tag === '(' + m[2] + ')'), C = L.find(l => l !== A && l !== B), I = A && B && A !== B ? geoIsect(A, B) : null;
    if (q.mode !== 'tap-point' || L.length !== 3 || tagged.length !== 3 || vis.length || fig.marks.length || !I || !I.int || !q.answer || q.answer.x !== I.x || q.answer.y !== I.y) return false;
    const J = geoIsect(A, C), K = geoIsect(B, C);
    if (![I, J, K].every(x => x && x.int) || [[I, J], [I, K], [J, K]].some(([a, b]) => a.x === b.x && a.y === b.y) || geoHasConcurrent(L)) return false;
    return !L.some((l, i) => L.some((o, j) => i < j && geoVCross(l.d, o.d) === 0));
  }
  if (q.p === 3 && /^Les droites \(d\) et \(e\) sont…$/.test(q.prompt)) {
    const A = L.find(l => l.tag === '(d)'), B = L.find(l => l.tag === '(e)'), ch = q.choices;
    if (q.mode !== 'choose' || L.length !== 2 || !A || !B || vis.length || fig.marks.length || !Array.isArray(ch) || ch.length !== 3 || new Set(ch.map(c => c.id)).size !== 3) return false;
    const truth = geoParRel(A.d, B.d);
    if (truth === 'sec' && !(100000 * geoVDot(A.d, B.d) ** 2 >= 3016 * geoVN(A.d) * geoVN(B.d))) return false; // une sécante non perpendiculaire est à plus de 10° de la perpendiculaire
    return ['par', 'perp', 'sec'].every(id => ch.filter(c => c.id === id && c.label === GEO_REL_NAME[id]).length === 1) && q.answer === truth;
  }
  if (q.p === 3 && q.prompt === 'A est le point d’intersection de deux de ces droites. Lesquelles ?') {
    const A = vis[0], ch = q.choices;
    if (q.mode !== 'choose' || L.length !== 3 || tagged.length !== 3 || vis.length !== 1 || !A || A.id !== 'A' || fig.marks.length || !Array.isArray(ch) || ch.length !== 3 || geoHasConcurrent(L)) return false;
    const on = L.filter(l => geoOnLine(l, A));
    if (on.length !== 2 || !geoFarFrom(L.find(l => !on.includes(l)), A)) return false;
    const pid = (a, b) => a.tag[1] + b.tag[1], pairs = [[L.find(l => l.tag === '(d)'), L.find(l => l.tag === '(e)')], [L.find(l => l.tag === '(d)'), L.find(l => l.tag === '(f)')], [L.find(l => l.tag === '(e)'), L.find(l => l.tag === '(f)')]];
    if (pairs.some(pr => !pr[0] || !pr[1])) return false;
    const good = pairs.filter(pr => on.includes(pr[0]) && on.includes(pr[1]));
    return good.length === 1 && q.answer === pid(good[0][0], good[0][1]) && pairs.every(pr => ch.filter(c => c.id === pid(pr[0], pr[1]) && c.label === pr[0].tag + ' et ' + pr[1].tag).length === 1);
  }
  if (q.p === 4 && (m = /^(\(d\) (∥|⊥) \(e\)|\(d\) coupe \(e\) sans lui être perpendiculaire)( et | ; )(\(e\) (∥|⊥) \(f\)|\(e\) coupe \(f\) sans lui être perpendiculaire) : que dire de \(d\) et \(f\) \?$/.exec(q.prompt))) {
    const d = L.find(l => l.tag === '(d)'), e = L.find(l => l.tag === '(e)'), f = L.find(l => l.tag === '(f)'), ch = q.choices, rel = s => s === '∥' ? 'par' : s === '⊥' ? 'perp' : 'sec';
    const g1 = rel(m[2]), g2 = rel(m[5]), nSec = [g1, g2].filter(g => g === 'sec').length;
    if (q.mode !== 'choose' || L.length !== 3 || !d || !e || !f || vis.length || !Array.isArray(ch) || ch.length !== 4 || nSec > 1 || (m[3] === ' ; ') !== (nSec === 1)) return false;
    if (geoParRel(d.d, e.d) !== g1 || geoParRel(e.d, f.d) !== g2) return false; // la figure est le cas vrai de l’énoncé
    const farSec = (a, b) => geoApart(a.d, b.d) && geoApart(geoPerpV(a.d), b.d); // « sécantes » : à au moins 10° de ∥ et de ⊥ (la figure ne se lit pas comme l’un ou l’autre)
    if ((g1 === 'sec' && !farSec(d, e)) || (g2 === 'sec' && !farSec(e, f)) || (nSec && geoHasConcurrent(L))) return false;
    const truth = geoParRel(d.d, f.d), want = nSec ? 'sec' : g1 === g2 ? 'par' : 'perp', mk = fig.marks, id = { d: d.id, e: e.id, f: f.id };
    if (truth !== want || q.answer !== truth || fig.marks.length !== 2 - nSec) return false;
    if (truth === 'sec' && !farSec(d, f)) return false;
    const has = (kind, a, b) => mk.filter(x => kind === 'right' ? x.kind === 'right' && ((x.a === id[a] && x.b === id[b]) || (x.a === id[b] && x.b === id[a])) : x.kind === 'par' && x.objs.includes(id[a]) && x.objs.includes(id[b])).length === 1;
    if ((g1 !== 'sec' && !has(g1 === 'perp' ? 'right' : 'par', 'd', 'e')) || (g2 !== 'sec' && !has(g2 === 'perp' ? 'right' : 'par', 'e', 'f'))) return false;
    return ['par', 'perp', 'sec', 'unknown'].every(i => ch.filter(c => c.id === i).length === 1) && ch.find(c => c.id === 'unknown').label === 'on ne peut pas savoir' && q.answer !== 'unknown';
  }
  if (q.p === 4 && q.prompt === 'Ces trois droites sont…') {
    if (q.mode !== 'choose' || L.length !== 3 || tagged.length !== 3 || vis.length || fig.marks.length) return false;
    const ch = q.choices, ids = ['conc', 'tri', 'par2'];
    if (!Array.isArray(ch) || ch.length !== 3 || !ids.every(i => ch.filter(c => c.id === i && c.label === GEO_CONC_LABEL[i]).length === 1)) return false;
    const par = [[0, 1], [0, 2], [1, 2]].filter(([i, j]) => geoVCross(L[i].d, L[j].d) === 0);
    if (par.length > 1) return false; // jamais trois parallèles : deux libellés seraient vrais
    if (par.length === 1) {
      const [i, j] = par[0], k = 3 - i - j, a = L[k], I = geoIsect(a, L[i]), J = geoIsect(a, L[j]);
      return q.answer === 'par2' && geoVCross(a.d, L[i].d) !== 0 && geoApart(a.d, L[i].d) && !!I && !!J && I.int && J.int && geoSpacedDefs([L[i], L[j]].map(l => ({ P0: l.a, w: l.d })));
    }
    const I = geoIsect(L[0], L[1]);
    if (!I || !I.int) return false;
    if (geoOnLineR(L[2], I)) return q.answer === 'conc';
    const J = geoIsect(L[0], L[2]), K = geoIsect(L[1], L[2]);
    return q.answer === 'tri' && !!J && !!K && J.int && K.int && geoFarFrom(L[2], { x: I.x, y: I.y }) && geoFarFrom(L[0], { x: K.x, y: K.y }) && geoFarFrom(L[1], { x: J.x, y: J.y });
  }
  return false;
}

/* ---------- Atelier « Bissectrice » (bis) ---------- */
/* Un seul angle AOB de sommet O ; les rayons sont des demi-droites de O à angles ENTIERS en degrés : `deg` est la direction absolue (0 = vers la droite, 90 = vers le haut, sens trigonométrique),
   toujours dans 0..180 (la figure reste au-dessus de O). Le dessin (cos/sin, arrondis) est l'affaire de geofig.js ; ce moteur ne décide jamais qu'avec des entiers.
   fig = { grid: null, view: GEO_BIS.view, points: [O], objs: [], marks: [],
           angles: [{ o: 'O', sides: [idA, idB], rays: [{ id, deg, label }], marks: [...] }] }
   marks (dans angles[0].marks) : { kind: 'deg', a, b, deg } (mesure affichée de l'angle entre les rayons a et b), { kind: 'eq', arcs: [[a, b], [c, d]], n } (arcs de même mesure, n hachures),
   { kind: 'right', a, b } (angle droit). Les ids de rayons sont neutres (r1…rn dans l'ordre de la liste, qui est mélangée) ; les étiquettes C, D, E sont attribuées au hasard.
   Dessin : rayon de GEO_BIS.ray unités, étiquette à GEO_BIS.label unités de O (au moins 10° d'écart entre deux rayons : deux étiquettes ne se chevauchent jamais) ; l'étiquette de O est en dessous (lx 0, ly −1).
   sol : { rays: [ids], marks?: [marques à ajouter] }. */
const GEO_BIS = { o: { x: 6, y: 1 }, view: { xmin: 0, xmax: 12, ymin: 0, ymax: 6 }, ray: 4, label: 4.6, gap: 10, min: 8 };
const GEO_BIS_LETTERS = ['C', 'D', 'E'];

/* contrôles propres aux figures d'angle (la figure porte `angles`) */
function geoAngleProblems(fig) {
  const out = [], A = fig.angles;
  if (!Array.isArray(A) || A.length !== 1 || !A[0] || typeof A[0] !== 'object') return ['angles : exactement un angle attendu'];
  const an = A[0], rays = an.rays;
  if (!Array.isArray(rays) || !Array.isArray(an.marks) || !Array.isArray(an.sides) || an.sides.length !== 2) return ['angle mal formé (rayons, marques ou côtés)'];
  if (rays.length < 3) return ['angle : au moins trois rayons'];
  const O = fig.points.find(p => p && p.id === an.o), v = geoViewOf(fig);
  if (!O || O.hidden) out.push('sommet de l’angle absent ou caché');
  else if (!v || O.x - 5 < v.xmin || O.x + 5 > v.xmax || O.y < v.ymin || O.y + 5 > v.ymax) out.push('rayons hors de la vue');
  const byId = new Map(), labels = new Set(); let good = true;
  rays.forEach((r, i) => {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id || typeof r.label !== 'string' || !r.label || !Number.isInteger(r.deg) || r.deg < 0 || r.deg > 180) { good = false; out.push('rayon ' + i + ' mal formé (degrés entiers de 0 à 180)'); return; }
    if (byId.has(r.id)) out.push('identifiant de rayon en double : ' + r.id);
    if (labels.has(r.label)) out.push('nom de rayon en double : ' + r.label);
    byId.set(r.id, r); labels.add(r.label);
  });
  if (!good) return out;
  rays.forEach((r, i) => rays.forEach((s, j) => { if (i < j && Math.abs(r.deg - s.deg) < GEO_BIS.min) out.push('rayons trop proches (moins de ' + GEO_BIS.min + ' degrés) : ' + r.id + ' et ' + s.id); }));
  const M = (a, b) => Math.abs(byId.get(a).deg - byId.get(b).deg), two = (a, b) => typeof a === 'string' && typeof b === 'string' && a !== b && byId.has(a) && byId.has(b);
  if (!two(an.sides[0], an.sides[1])) out.push('côtés de l’angle inconnus ou confondus');
  else if (M(an.sides[0], an.sides[1]) <= 0 || M(an.sides[0], an.sides[1]) >= 180) out.push('angle des côtés : strictement entre 0 et 180 degrés');
  an.marks.forEach((m, i) => {
    if (m && m.kind === 'deg') { if (!two(m.a, m.b) || !Number.isInteger(m.deg) || m.deg !== M(m.a, m.b)) out.push('mesure affichée incohérente : repère ' + i); }
    else if (m && m.kind === 'right') { if (!two(m.a, m.b) || M(m.a, m.b) !== 90) out.push('angle droit mal placé : repère ' + i); }
    else if (m && m.kind === 'eq') {
      const ar = m.arcs;
      if (!Array.isArray(ar) || ar.length !== 2 || !ar.every(x => Array.isArray(x) && x.length === 2 && two(x[0], x[1])) || M(ar[0][0], ar[0][1]) !== M(ar[1][0], ar[1][1]) || [...ar[0]].sort().join() === [...ar[1]].sort().join() || !Number.isInteger(m.n) || m.n < 1 || m.n > 3) out.push('codage d’égalité mal placé : repère ' + i);
    } else out.push('repère d’angle inconnu : ' + i);
  });
  return out;
}

/* ---- construction ---- */
/* codes de diagnostic d'un mode `number` : x = nombre de l'énoncé, a = bonne réponse ; jamais a, sans doublon, entiers de 1 à 360 */
function geoAltNum(x, a, recip) {
  const alt = {}, seen = new Set([a]);
  [['num-same', x], ['num-inverse', recip ? (x % 2 === 0 ? x / 2 : 0) : 2 * x], ['num-compl', 90 - x], ['num-suppl', 180 - x]].forEach(([code, v]) => {
    if (Number.isInteger(v) && v >= 1 && v <= 360 && !seen.has(v)) { seen.add(v); alt[code] = [v]; }
  });
  return alt;
}

/* spec = { p, sub, T, base, sigma, rays: [{ l, r }], ask? } ; sub ∈ code (P1) | meas (P2) | half (P3) | recip, right, obtus (P4) ;
   r = mesure de l'angle AOX (A : 0, B : T) ; deg = base + sigma·r ; `rays` dans l'ordre d'affichage (donc des ids) */
function geoBuildBis(spec) {
  const { p, sub, T } = spec, h = T / 2;
  const rays = spec.rays.map((x, i) => ({ id: 'r' + (i + 1), deg: spec.base + spec.sigma * x.r, label: x.l }));
  const idOf = l => rays.find(x => x.label === l).id, A = idOf('A'), B = idOf('B');
  const an = { o: 'O', sides: [A, B], rays, marks: [] };
  const fig = { grid: null, view: { ...GEO_BIS.view }, points: [{ id: 'O', x: GEO_BIS.o.x, y: GEO_BIS.o.y, label: 'O', lx: 0, ly: -1 }], objs: [], marks: [], angles: [an] };
  const deg = (a, b, d) => ({ kind: 'deg', a, b, deg: d }), eq = c => ({ kind: 'eq', arcs: [[A, c], [c, B]], n: 1 });
  if (sub === 'code' || sub === 'meas') {
    const cands = spec.rays.filter(x => x.l !== 'A' && x.l !== 'B'), hits = cands.filter(x => x.r > 0 && x.r < T && 2 * x.r === T), alt = {};
    const ans = hits.length === 1 ? idOf(hits[0].l) : undefined, lab = hits.length === 1 ? hits[0].l : '?';
    spec.rays.forEach(x => {
      const id = idOf(x.l); if (id === ans) return;
      const code = x.l === 'A' || x.l === 'B' ? 'ray-side' : x.r > T ? 'ray-outside' : Math.abs(2 * x.r - T) <= 40 ? 'ray-near' : null;
      if (code) (alt[code] = alt[code] || []).push(id);
    });
    if (sub === 'code') { if (ans) an.marks.push(eq(ans)); }
    else spec.rays.forEach(x => { if (x.l === 'B') an.marks.push(deg(A, B, T)); else if (x.l !== 'A') an.marks.push(deg(A, idOf(x.l), x.r)); });
    const explain = sub === 'code'
      ? 'La bissectrice d’un angle le partage en deux angles égaux. Ici, la demi-droite [O' + lab + ') forme deux angles codés pareil avec les côtés de l’angle AOB : c’est la bissectrice.'
      : 'L’angle AOB mesure ' + T + '°. Sa bissectrice le partage en deux angles égaux de ' + h + '° : c’est la demi-droite [O' + lab + '), car l’angle AO' + lab + ' mesure ' + h + '°.';
    return { family: 'bis', p, prompt: 'Touche la bissectrice de l’angle AOB.', mode: 'tap-object', fig, answer: ans, alt, explain, sol: { rays: [ans] } };
  }
  const C = idOf('C'), recip = sub === 'recip', given = sub === 'half' || sub === 'obtus' ? T : sub === 'right' ? 90 : h, answer = recip ? T : h;
  an.marks.push(eq(C));
  if (sub === 'half' || sub === 'obtus') an.marks.push(deg(A, B, T)); else if (sub === 'right') an.marks.push({ kind: 'right', a: A, b: B }); else an.marks.push(spec.ask === 'A' ? deg(A, C, h) : deg(B, C, h));
  const prompt = sub === 'half' ? 'OC est la bissectrice de l’angle AOB = ' + T + '°. Combien mesure l’angle AOC ?'
    : sub === 'obtus' ? 'OC est la bissectrice de l’angle AOB = ' + T + '°. Combien mesure l’angle AOC ?'
    : sub === 'right' ? 'OC est la bissectrice de l’angle droit AOB. Combien mesure l’angle AOC ?'
    : 'OC est la bissectrice de l’angle AOB. L’angle ' + spec.ask + 'OC mesure ' + h + '°. Combien mesure l’angle AOB ?';
  const explain = recip ? 'La bissectrice partage l’angle AOB en deux angles égaux. L’angle AOB est donc le double de l’angle ' + spec.ask + 'OC, soit le double de ' + h + '°, c’est-à-dire ' + T + '°.'
    : sub === 'right' ? 'Un angle droit mesure 90°. La bissectrice le partage en deux angles égaux : l’angle AOC est la moitié de 90°, soit 45°.'
    : 'La bissectrice partage l’angle AOB en deux angles égaux. L’angle AOC est donc la moitié de ' + T + '°, soit ' + h + '°.';
  return { family: 'bis', p, prompt, mode: 'number', fig, answer, alt: geoAltNum(given, answer, recip), explain, sol: { rays: [C], marks: [recip ? deg(A, B, T) : deg(A, C, h)] } };
}

/* ---- tirages ---- */
/* orientation : deg = base + sigma·r doit tenir dans 0..180 et éviter les valeurs de `avoid` (jamais la mesure cherchée) ; null si aucune */
function geoBisOrient(rng, rs, avoid) {
  const sigma = geoCoin(rng) ? 1 : -1, rmax = Math.max(...rs), lo = sigma > 0 ? 0 : rmax, hi = sigma > 0 ? 180 - rmax : 180;
  const ok = geoRange(lo, hi).filter(b => rs.every(r => !avoid.includes(b + sigma * r)));
  return ok.length ? { sigma, base: geoPickOf(rng, ok) } : null;
}
function geoSpecBisTouch(p, rng) {
  const T = 2 * geoInt(rng, 20, p === 1 ? 80 : 70), h = T / 2, gap = GEO_BIS.gap, picks = [];
  const allowed = geoRange(gap, 170).filter(r => Math.abs(r - T) >= gap && Math.abs(r - h) >= gap); // des leurres dedans (près ou loin du milieu) ou au-delà de B
  geoShuffle(rng, allowed).forEach(r => { if (picks.length < 2 && picks.every(s => Math.abs(s - r) >= gap)) picks.push(r); });
  if (picks.length < 2) return null;
  const L = geoShuffle(rng, GEO_BIS_LETTERS), rays = geoShuffle(rng, [{ l: 'A', r: 0 }, { l: 'B', r: T }, { l: L[0], r: h }, { l: L[1], r: picks[0] }, { l: L[2], r: picks[1] }]);
  const o = geoBisOrient(rng, rays.map(x => x.r), []);
  return o ? { p, sub: p === 1 ? 'code' : 'meas', T, base: o.base, sigma: o.sigma, rays } : null;
}
function geoSpecBisNum(p, rng) {
  let sub, T, ask = 'A';
  if (p === 3) { sub = 'half'; T = 2 * geoPickOf(rng, geoRange(10, 85).filter(h => h !== 45)); } // 20..170, sauf l'angle droit (palier 4)
  else {
    const k = geoInt(rng, 0, 9);
    if (k < 4) { sub = 'recip'; T = 2 * geoInt(rng, 10, 85); ask = geoCoin(rng) ? 'A' : 'B'; }
    else if (k < 6) { sub = 'right'; T = 90; }
    else { sub = 'obtus'; T = 2 * geoInt(rng, 50, 85); }
  }
  const h = T / 2, rays = geoShuffle(rng, [{ l: 'A', r: 0 }, { l: 'B', r: T }, { l: 'C', r: h }]), o = geoBisOrient(rng, rays.map(x => x.r), [sub === 'recip' ? T : h]);
  return o ? { p, sub, T, base: o.base, sigma: o.sigma, rays, ask } : null;
}
function geoGenBis(p, rng) {
  for (let essai = 0; essai < 40; essai++) {
    const spec = p <= 2 ? geoSpecBisTouch(p, rng) : geoSpecBisNum(p, rng); if (!spec) continue;
    const q = geoBuildBis(spec), ck = figCheck(q.fig);
    if (ck.ok && geoOkBis(q)) return q;
  }
  return geoFallback('bis', p);
}

/* filet de sécurité : tout est recalculé à partir de la figure et de la consigne, en entiers */
function geoOkBis(q) {
  if (!q || q.family !== 'bis' || !q.fig || !q.alt || typeof q.alt !== 'object' || !Array.isArray(q.fig.angles) || q.fig.angles.length !== 1 || !Array.isArray(q.fig.points) || q.fig.points.length !== 1 || q.fig.objs.length || q.fig.marks.length) return false;
  const an = q.fig.angles[0], rays = an.rays, by = l => rays.find(r => r.label === l), A = by('A'), B = by('B'), M = (a, b) => Math.abs(a.deg - b.deg);
  if (!A || !B || !Array.isArray(an.sides) || an.sides[0] !== A.id || an.sides[1] !== B.id || rays.some((r, i) => rays.some((s, j) => i < j && M(r, s) < GEO_BIS.gap))) return false;
  const T = M(A, B), side = r => (r.deg - A.deg) * (B.deg - A.deg) > 0, isBis = r => r !== A && r !== B && side(r) && 2 * M(r, A) === T, mk = an.marks;
  if (T % 2 !== 0 || !Array.isArray(mk)) return false;
  const eqOn = c => mk.filter(m => m.kind === 'eq' && m.n === 1 && m.arcs.length === 2 && m.arcs[0].join() === [A.id, c.id].join() && m.arcs[1].join() === [c.id, B.id].join()).length === 1;
  const degOn = (a, b, d) => mk.filter(m => m.kind === 'deg' && m.deg === d && ((m.a === a.id && m.b === b.id) || (m.a === b.id && m.b === a.id))).length === 1;
  if (q.mode === 'tap-object') {
    const cands = rays.filter(r => r !== A && r !== B), hits = cands.filter(isBis);
    if (q.prompt !== 'Touche la bissectrice de l’angle AOB.' || q.p > 2 || rays.length !== 5 || cands.length !== 3 || !cands.every(side) || T < 40 || T > (q.p === 1 ? 160 : 140) || hits.length !== 1 || q.answer !== hits[0].id) return false;
    if (!cands.every(r => r === hits[0] || (Math.abs(M(r, A) - T / 2) >= GEO_BIS.gap && Math.abs(M(r, A) - T) >= GEO_BIS.gap))) return false;
    if (q.p === 1) return mk.length === 1 && eqOn(hits[0]) && M(A, hits[0]) === M(hits[0], B);
    return mk.length === 4 && degOn(A, B, T) && cands.every(r => degOn(A, r, M(A, r)));
  }
  if (q.mode !== 'number' || q.p < 3 || rays.length !== 3 || !Number.isInteger(q.answer)) return false;
  const C = by('C'); if (!C || !isBis(C) || M(C, B) !== M(C, A) || !eqOn(C)) return false;
  let m, a;
  if ((m = /^OC est la bissectrice de l’angle AOB = (\d+)°\. Combien mesure l’angle AOC \?$/.exec(q.prompt))) {
    a = T / 2; if (Number(m[1]) !== T || mk.length !== 2 || !degOn(A, B, T) || (q.p === 3 ? T < 20 || T > 170 || T === 90 : q.p !== 4 || T < 100 || T > 170)) return false;
  } else if (q.p === 4 && q.prompt === 'OC est la bissectrice de l’angle droit AOB. Combien mesure l’angle AOC ?') {
    a = 45; if (T !== 90 || mk.length !== 2 || mk.filter(x => x.kind === 'right' && x.a === A.id && x.b === B.id).length !== 1) return false;
  } else if (q.p === 4 && (m = /^OC est la bissectrice de l’angle AOB\. L’angle (AOC|BOC) mesure (\d+)°\. Combien mesure l’angle AOB \?$/.exec(q.prompt))) {
    a = T; const x = Number(m[2]); if (x !== M(m[1] === 'AOC' ? A : B, C) || x < 10 || x > 85 || mk.length !== 2 || !degOn(m[1] === 'AOC' ? A : B, C, x)) return false;
  } else return false;
  return q.answer === a && !mk.some(x => x.deg === a) && rays.every(r => r.deg !== a) && !(q.prompt.match(/\d+/g) || []).map(Number).includes(a);
}

/* ---------- Atelier « Placer un point sur une droite » (pla) ----------
   Paliers 1 à 3 : une droite horizontale portant 9 repères (indices 0..8, x = 2 + i), A et B posés sur deux d'entre eux. Palier 4 : 5 à 7 repères sur une droite horizontale (pas 1 ou 2) ou oblique (2, ±1), 4 points A, B, C, D sur des repères distincts.
   L'élève touche un repère (mode `tap-mark`, réponse = id `m<i>` de `fig.cands`). Les repères valables sont CALCULÉS par des conditions sur les indices (jamais écrits à la main) ; tout repère valable est accepté.
   Chaque question porte `key` (gabarit, indices, nombre et pas des repères ; jamais la réponse) : `genQ('pla', p, rng, avoid)` est une fonction pure de (p, rng) et, si `avoid` (la clé de la question précédente) est donné, ne la répète pas.
   Anti-devinette (mesuré par tests/t90.js, plafond 45 %) : poids des gabarits, « ni… ni » seulement avec 6 ou 7 repères et au moins autant de repères sans lettre non valables que de valables, « sur… et sur » en intersection de deux segments. */
const GEO_PLA_N = 9; // repères des paliers 1 à 3 (le palier 4 en porte 5 à 7)
const GEO_PLA_COND = { // i : repère ; a, b : indices de A et B ; c, d : indices de C et D (palier 4)
  seg: (i, a, b) => i >= Math.min(a, b) && i <= Math.max(a, b),
  segCD: (i, a, b, c, d) => i >= Math.min(c, d) && i <= Math.max(c, d),
  ray: (i, a, b) => Math.sign(b - a) * (i - a) >= 0,
  rayBA: (i, a, b) => Math.sign(a - b) * (i - b) >= 0, // demi-droite [BA)
  mid: (i, a, b) => 2 * i === a + b,
  sym: (i, a, b) => i + b === 2 * a
};
const GEO_PLA_TPL = { // gabarits exacts : pos = conditions à respecter, neg = conditions à éviter
  seg: { text: 'Place M sur le segment [AB].', pos: ['seg'], neg: [],
    why: 'Le segment [AB] est la partie de la droite comprise entre A et B, extrémités comprises : A, B et tout point marqué entre eux conviennent.' },
  outseg: { text: 'Place M sur la droite (AB), mais pas sur [AB].', pos: [], neg: ['seg'],
    why: 'Le point doit être sur la droite sans être sur le segment [AB], extrémités comprises : il est donc au-delà de A ou au-delà de B, jamais entre eux ni sur eux.' },
  ray: { text: 'Place M sur la demi-droite [AB).', pos: ['ray'], neg: [],
    why: 'La demi-droite [AB) commence en A, passe par B et continue sans fin dans ce sens : A et toutes les marques du côté de B conviennent.' },
  outray: { text: 'Place M sur la droite (AB), mais pas sur la demi-droite [AB).', pos: [], neg: ['ray'],
    why: 'La demi-droite [AB) commence en A, origine comprise, et part vers B : le point demandé est sur la droite, mais de l’autre côté de A.' },
  rayseg: { text: 'Place M sur [AB), mais pas sur [AB].', pos: ['ray'], neg: ['seg'],
    why: 'On part de la demi-droite [AB), qui commence en A et passe par B, et on enlève le segment [AB], extrémités comprises : il reste ce qui est au-delà de B.' },
  rays: { text: 'Place M sur la demi-droite [AB) et sur la demi-droite [BA).', pos: ['ray', 'rayBA'], neg: [],
    why: 'Les demi-droites [AB) et [BA) se recouvrent exactement sur le segment [AB] : un point sur les deux est entre A et B, extrémités comprises.' },
  mid: { text: 'Place le milieu M du segment [AB].', pos: ['mid'], neg: [],
    why: 'Le milieu d’un segment est le point du segment qui est à la même distance des deux extrémités : il le partage en deux parties égales.' },
  sym: { text: 'Place M pour que A soit le milieu de [MB].', pos: ['sym'], neg: [],
    why: 'Dire que A est le milieu de [MB], c’est dire que M et B sont de part et d’autre de A, à la même distance de A.' },
  both: { text: 'Place M sur [AB] et sur [CD].', pos: ['seg', 'segCD'], neg: [],
    why: 'Il faut être à la fois sur le segment [AB] et sur le segment [CD], extrémités comprises : seuls les points marqués communs aux deux segments conviennent.' },
  neither: { text: 'Place M sur la droite (AB), mais ni sur [AB] ni sur [CD].', pos: [], neg: ['seg', 'segCD'],
    why: 'Le point doit être sur la droite sans être sur le segment [AB] ni sur le segment [CD], extrémités comprises : on écarte tout ce qui est dans l’un ou dans l’autre.' }
};
const GEO_PLA_BY_P = { 1: ['seg', 'seg', 'outseg', 'outseg', 'outseg'], 2: ['ray', 'ray', 'outray', 'outray', 'outray', 'outray', 'rayseg', 'rayseg', 'rayseg', 'rays', 'rays', 'rays'], 3: ['mid', 'sym'],
  4: ['both', 'both', 'both', 'neither', 'neither', 'neither', 'neither', 'neither', 'neither', 'neither'] }; // tirage du gabarit (poids par répétition ; palier 2 : « bornée » 25 %, A et B valables au plus 5 fois sur 12 ; palier 4 : « ni… ni » 70 %, sinon le repère central gagnerait trop souvent)
const geoPlaOf = st => GEO_PLA_TPL[st];
/* indices valables (0..n−1) pour le gabarit st, A = a, B = b, C = c, D = d */
const geoPlaValid = (st, n, a, b, c, d) => geoRange(0, n - 1).filter(i => geoPlaOf(st).pos.every(k => GEO_PLA_COND[k](i, a, b, c, d)) && geoPlaOf(st).neg.every(k => !GEO_PLA_COND[k](i, a, b, c, d)));
/* diagnostic d'un repère NON valable (null : repli pla-wrong-mark) ; jamais la bonne valeur */
function geoPlaCode(st, i, a, b, c, d) {
  const s = Math.sign(b - a), end = i === a || i === b, inSeg = GEO_PLA_COND.seg(i, a, b), behind = s * (i - a) < 0;
  if (st === 'seg') return 'pla-beyond-end';
  if (st === 'rays') return 'pla-one-cond'; // sur l'une des deux demi-droites seulement
  if (st === 'outseg') return end ? 'pla-endpoint' : 'pla-inside';
  if (st === 'ray') return 'pla-wrong-side';
  if (st === 'outray') return i === a ? 'pla-endpoint' : 'pla-inside';
  if (st === 'rayseg') return behind ? 'pla-wrong-side' : end ? 'pla-endpoint' : 'pla-inside';
  if (st === 'mid') return end ? 'pla-mid-end' : Math.abs(2 * i - (a + b)) === 2 ? 'pla-near-mid' : !inSeg ? 'pla-beyond-end' : null; // l'extrémité d'abord : elle n'est jamais « presque » le milieu
  if (st === 'sym') return i === a ? 'pla-sym-center' : s * (i - a) > 0 ? 'pla-sym-side' : Math.abs(i + b - 2 * a) === 1 ? 'pla-near-mid' : null;
  if (st === 'both') { const inAB = inSeg, inCD = GEO_PLA_COND.segCD(i, a, b, c, d); return inAB !== inCD ? 'pla-one-cond' : null; } // une seule des deux contraintes
  if (st === 'neither') return inSeg && GEO_PLA_COND.segCD(i, a, b, c, d) ? 'pla-inside' : 'pla-one-cond'; // dans les deux segments exclus, ou dans un seul
  return null;
}
/* spec = { p, st, a, b, [c, d], n?, O?, S?, y? } : indices des points sur les n repères O + i·S ; sans O/S/n : 9 repères horizontaux de x = 2 à 10, à la hauteur y */
function geoBuildPla(spec) {
  const { p, st, a, b, c, d } = spec, T = geoPlaOf(st), n = spec.n || GEO_PLA_N, O = spec.O || { x: 2, y: spec.y }, S = spec.S || { x: 1, y: 0 };
  const cands = geoRange(0, n - 1).map(i => ({ id: 'm' + i, x: O.x + i * S.x, y: O.y + i * S.y }));
  const pt = (id, i) => ({ id, x: cands[i].x, y: cands[i].y, label: id });
  const fig = geoPlaceLabels({
    grid: null, view: { xmin: GEO_VIEW.xmin, xmax: GEO_VIEW.xmax, ymin: GEO_VIEW.ymin, ymax: GEO_VIEW.ymax },
    points: p === 4 ? [pt('A', a), pt('B', b), pt('C', c), pt('D', d)] : [pt('A', a), pt('B', b)],
    objs: [{ id: 'd', kind: 'line', a: 'A', b: 'B', name: '' }], marks: [], cands
  });
  const good = geoPlaValid(st, n, a, b, c, d), alt = {};
  geoRange(0, n - 1).forEach(i => { if (!good.includes(i)) { const k = geoPlaCode(st, i, a, b, c, d); if (k) (alt[k] = alt[k] || []).push('m' + i); } });
  const answer = good.map(i => 'm' + i);
  return { family: 'pla', p, prompt: T.text, mode: 'tap-mark', fig, answer, alt, explain: T.why, sol: { cands: answer.slice() }, key: geoPlaKey(spec) };
}
/* tailles admises de l'ensemble valable : 1 à 4 repères (palier 3 : un seul ; palier 4 : au plus 3 pour « sur… et sur… », 4 pour « ni… ni ») */
const geoPlaSizeOk = (p, st, k) => p === 3 ? k === 1 : k >= 1 && k <= (st === 'both' ? 3 : 4);
/* couples (a, b) des paliers 1 à 3 dont l'ensemble valable respecte la taille du palier */
function geoPlaPairs(st, p) {
  const out = [];
  geoRange(0, GEO_PLA_N - 1).forEach(a => geoRange(0, GEO_PLA_N - 1).forEach(b => { if (a !== b && geoPlaSizeOk(p, st, geoPlaValid(st, GEO_PLA_N, a, b).length)) out.push([a, b]); }));
  return out;
}
/* palier 4 : repères O + i·S (droite horizontale ou oblique de GEO_U, pas × 1 ou 2, 5 à 7 repères), à 2 unités au moins du bord ; positions possibles de l'origine */
function geoPlaLayouts(u, k, n) {
  const out = [];
  geoRange(2, 10).forEach(x => geoRange(2, 6).forEach(y => {
    const ex = x + (n - 1) * k * u[0], ey = y + (n - 1) * k * u[1];
    if (ex >= 2 && ex <= 10 && ey >= 2 && ey <= 6) out.push({ n, O: { x, y }, S: { x: k * u[0], y: k * u[1] } });
  }));
  return out;
}
/* dispositions tirées par gabarit : [indice dans GEO_U, pas, nombre de repères] (poids par répétition). « ni… ni » : 6 ou 7 repères (avec 5, le seul repère sans lettre serait toujours la réponse) */
const GEO_PLA_L4 = {
  both: [[0, 1, 9]],
  neither: [[0, 1, 6], [0, 1, 7], [0, 1, 7]]
};
/* repères sans lettre : valables (V) et non valables (I) */
function geoPlaFree(st, n, a, b, c, d) {
  const val = geoPlaValid(st, n, a, b, c, d), free = geoRange(0, n - 1).filter(i => ![a, b, c, d].includes(i));
  return { V: free.filter(i => val.includes(i)).length, I: free.filter(i => !val.includes(i)).length };
}
/* quadruplets (a, b, c, d) de repères distincts dont l'ensemble valable respecte la taille du gabarit ; « ni… ni » : au moins autant de repères sans lettre non valables que de valables (sinon « taper un repère sans lettre » suffirait) */
const GEO_PLA_QUADS = new Map(); // mémo (fonction pure de (gabarit, nombre de repères))
function geoPlaQuads(st, n) {
  const mk = st + n; if (GEO_PLA_QUADS.has(mk)) return GEO_PLA_QUADS.get(mk);
  const out = [], R = geoRange(0, n - 1);
  R.forEach(a => R.forEach(b => R.forEach(c => R.forEach(d => {
    if (new Set([a, b, c, d]).size < 4 || !geoPlaSizeOk(4, st, geoPlaValid(st, n, a, b, c, d).length)) return;
    if (st === 'neither') { const f = geoPlaFree(st, n, a, b, c, d); if (f.I < f.V) return; }
    out.push([a, b, c, d]);
  }))));
  GEO_PLA_QUADS.set(mk, out); return out;
}
/* « sur [AB] et sur [CD] » : l'intersection est toujours [2e lettre, 3e lettre] ; on tire d'abord l'intersection (début et taille, uniformément parmi celles qui existent), puis un quadruplet qui la donne
   (sinon l'intersection est presque toujours centrée : « toujours le repère du milieu » gagnait 86 %) */
/* « ni… ni » : une fois sur deux, l'ensemble valable ne contient aucun des deux repères extrêmes (sinon « toujours le premier repère » gagnait près de 45 %) */
const geoPlaInner = (quads, n, st) => { const k = quads.filter(q => { const v = geoPlaValid(st, n, ...q); return !v.includes(0) && !v.includes(n - 1); }); return k.length ? k : quads; };
const GEO_PLA_GROUPS = new Map(); // mémo d'une fonction pure de (gabarit, nombre de repères) : aucun effet sur les tirages
function geoPlaPickBoth(rng, quads, n, st) {
  const mk = st + n; if (!GEO_PLA_GROUPS.has(mk)) { const g = new Map(); quads.forEach(q => { const v = geoPlaValid(st, n, ...q), k = v[0] + ':' + v.length; if (!g.has(k)) g.set(k, []); g.get(k).push(q); }); GEO_PLA_GROUPS.set(mk, [...g.values()]); }
  const gs = GEO_PLA_GROUPS.get(mk); return geoPickOf(rng, geoPickOf(rng, gs.concat(gs.filter(l => geoPlaValid(st, n, ...l[0]).length === 2)))); // les intersections de 2 repères comptent double (3 repères : le centre gagnerait trop souvent)
}
/* clé d'une question : gabarit, indices, nombre et pas des repères (jamais la réponse ni la hauteur de la droite) */
const geoPlaKey = s => [s.st, s.a, s.b, s.c, s.d, s.n || GEO_PLA_N, s.S ? s.S.x : 1, s.S ? s.S.y : 0].join();
/* genQ('pla', p, rng, avoid) : fonction pure de (p, rng) ; si `avoid` (clé de la question précédente) est donné, jamais la même clé (8 essais au plus) */
function geoGenPla(p, rng, avoid) {
  if (!Number.isInteger(p) || p < 1 || p > 4) throw new RangeError('Palier de pla hors 1..4 : ' + p);
  let spec = null;
  for (let t = 0; t < 8; t++) {
    const st = geoPickOf(rng, GEO_PLA_BY_P[p]);
    if (p === 4) {
      const [ui, k, n] = geoPickOf(rng, GEO_PLA_L4[st]), lay = geoPickOf(rng, geoPlaLayouts(GEO_U[ui], k, n)), quads = geoPlaQuads(st, n);
      if (!quads.length) return geoFallback('pla', p);
      const [a, b, c, d] = st === 'both' ? geoPlaPickBoth(rng, quads, n, st) : geoPickOf(rng, st === 'neither' && geoCoin(rng) ? geoPlaInner(quads, n, st) : quads);
      spec = { p, st, a, b, c, d, n, O: lay.O, S: lay.S };
    } else {
      const y = geoInt(rng, 2, 6);
      let pairs = geoPlaPairs(st, p);
      /* « hors de [AB] » : une fois sur deux, un segment qui touche un bord de la droite (sinon les repères extrêmes seraient presque toujours valables) */
      if (st === 'outseg' && geoInt(rng, 0, 3) > 0) pairs = pairs.filter(([a, b]) => Math.min(a, b) === 0 || Math.max(a, b) === GEO_PLA_N - 1);
      if (!pairs.length) return geoFallback('pla', p);
      const [a, b] = geoPickOf(rng, pairs);
      spec = { p, st, a, b, y };
    }
    const key = geoPlaKey(spec);
    if (key !== avoid) break;
  }
  return geoBuildPla(spec);
}
/* filet de sécurité : la question respecte-t-elle son palier ? (tout est recalculé à partir de la figure et de la consigne) */
function geoOkPla(q) {
  if (!q || q.family !== 'pla' || q.mode !== 'tap-mark' || !q.fig || !Array.isArray(q.fig.cands) || !Array.isArray(q.fig.points) || !Array.isArray(q.answer) || !q.alt || typeof q.explain !== 'string') return false;
  const st = Object.keys(GEO_PLA_TPL).find(k => GEO_PLA_TPL[k].text === q.prompt), c = q.fig.cands, n = c.length, p4 = q.p === 4;
  if (!st || !(GEO_PLA_BY_P[q.p] || []).includes(st) || (p4 ? (st === 'both' ? n !== 9 : n !== 6 && n !== 7) : n !== GEO_PLA_N) || q.fig.points.length !== (p4 ? 4 : 2)) return false;
  const sx = c[1].x - c[0].x, sy = c[1].y - c[0].y;
  if (c.some(m => m.x < 2 || m.x > 10 || m.y < 2 || m.y > 6) || (sx !== 1 || sy !== 0)) return false;
  const at = id => { const pt = q.fig.points.find(x => x.id === id); return pt ? c.findIndex(m => m.x === pt.x && m.y === pt.y) : -1; };
  const a = at('A'), b = at('B'), cc = p4 ? at('C') : undefined, d = p4 ? at('D') : undefined;
  if (a < 0 || b < 0 || a === b || (p4 && (cc < 0 || d < 0 || new Set([a, b, cc, d]).size < 4))) return false;
  const good = geoPlaValid(st, n, a, b, cc, d).map(i => c[i].id), k = good.length;
  if (JSON.stringify(good) !== JSON.stringify(q.answer) || k >= n || !geoPlaSizeOk(q.p, st, k)) return false;
  if (/\d/.test(q.explain) || /\bm\d\b/.test(q.explain) || good.some(id => q.prompt.includes(id))) return false;
  const seen = new Set();
  return Object.keys(q.alt).every(code => !!GEO_MSG[code] && q.alt[code].every(id => { const ok = c.some(m => m.id === id) && !good.includes(id) && !seen.has(id); seen.add(id); return ok; }));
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
  const wp = q.family === 'par' ? 'wrong-node' : 'wrong-point';
  return { ok: false, code: wp, msg: GEO_MSG[wp] };
}
/* choose / tap-object : la réponse est l'id d'un choix (choose) ou d'un objet (tap-object) ; un id inconnu est une erreur de programmation (RangeError) */
function geoCheckPick(q, resp) {
  const ids = q.mode === 'choose' ? q.choices.map(c => c.id) : q.family === 'bis' ? q.fig.angles[0].rays.map(r => r.id) : q.fig.objs.map(o => o.id); // bis : les demi-droites d'un angle ne sont pas des objets de la figure
  if (typeof resp !== 'string' || !ids.includes(resp)) throw new RangeError('Réponse hors des choix');
  if (resp === q.answer) return { ok: true };
  for (const code of Object.keys(q.alt)) if (q.alt[code].includes(resp)) return { ok: false, code, msg: GEO_MSG[code] };
  const code = q.mode === 'choose' ? 'wrong-choice' : q.family === 'par' ? 'wrong-line' : q.family === 'bis' ? 'wrong-ray' : 'wrong-object';
  return { ok: false, code, msg: GEO_MSG[code] };
}
/* number : un entier de degrés. Un nombre non entier ou hors 0..360 est une faute de saisie (out-of-range : ne consomme pas d'essai) ; autre chose qu'un nombre est une erreur de programmation (RangeError). */
function geoCheckNumber(q, resp) {
  if (typeof resp !== 'number') throw new RangeError('Réponse mal formée');
  if (!Number.isInteger(resp) || resp < 0 || resp > 360) return { ok: false, code: 'out-of-range', msg: GEO_MSG['out-of-range-deg'] };
  if (q.answer === resp) return { ok: true };
  for (const code of Object.keys(q.alt)) if (q.alt[code].includes(resp)) return { ok: false, code, msg: GEO_MSG[code] };
  return { ok: false, code: 'wrong-number', msg: GEO_MSG['wrong-number'] };
}
/* tap-mark : la réponse est l'id d'un repère de la droite (m0, m1…) ; tout repère valable est accepté ; un id inconnu est une erreur de programmation (RangeError) */
function geoCheckMark(q, resp) {
  if (typeof resp !== 'string' || !q.fig.cands.some(m => m.id === resp)) throw new RangeError('Réponse hors des repères');
  if (q.answer.includes(resp)) return { ok: true };
  for (const code of Object.keys(q.alt)) if (q.alt[code].includes(resp)) return { ok: false, code, msg: GEO_MSG[code] };
  return { ok: false, code: 'pla-wrong-mark', msg: GEO_MSG['pla-wrong-mark'] };
}
const GEO_CHECK = { 'tap-point': geoCheckPoint, pair: geoCheckPoint, choose: geoCheckPick, 'tap-object': geoCheckPick, number: geoCheckNumber, 'tap-mark': geoCheckMark };
/* checkQ : RangeError pour une réponse mal formée (absente, non entière, mauvais type) et, en tap-point, pour un point hors repère.
   En pair (saisie au pavé), un entier hors repère renvoie { ok: false, code: 'out-of-range', msg } : c'est une faute de saisie que l'écran
   ne doit PAS compter comme un essai (ni transmettre à geoFinish) ; la question reste ouverte. */
function checkQ(q, resp) {
  if (!q || !GEO_CHECK[q.mode]) throw new RangeError('Mode de réponse non pris en charge : ' + (q && q.mode));
  return GEO_CHECK[q.mode](q, resp);
}

/* ---------- Génération ---------- */
const GEO_GEN = { pts: geoGenPts, dds: geoGenDds, par: geoGenPar, bis: geoGenBis, pla: geoGenPla };
const GEO_OK = { pts: geoOkPts, dds: geoOkDds, par: geoOkPar, bis: geoOkBis, pla: geoOkPla };
const GEO_BUILD = { pts: geoBuildPts, dds: geoBuildDds, par: geoBuildPar, bis: geoBuildBis, pla: geoBuildPla };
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
  ],
  bis: [
    { p: 1, sub: 'code', T: 80, base: 30, sigma: 1, rays: [{ l: 'B', r: 80 }, { l: 'D', r: 40 }, { l: 'A', r: 0 }, { l: 'E', r: 105 }, { l: 'C', r: 20 }] },
    { p: 2, sub: 'meas', T: 100, base: 150, sigma: -1, rays: [{ l: 'A', r: 0 }, { l: 'C', r: 30 }, { l: 'E', r: 50 }, { l: 'D', r: 70 }, { l: 'B', r: 100 }] },
    { p: 3, sub: 'half', T: 76, base: 25, sigma: 1, rays: [{ l: 'B', r: 76 }, { l: 'A', r: 0 }, { l: 'C', r: 38 }], ask: 'A' },
    { p: 4, sub: 'recip', T: 70, base: 120, sigma: -1, rays: [{ l: 'C', r: 35 }, { l: 'A', r: 0 }, { l: 'B', r: 70 }], ask: 'A' }
  ],
  par: [
    { p: 1, sub: 'touch', rel: 'par', ref: 1, lines: [{ a: { x: 3, y: 5 }, b: { x: 4, y: 5 }, tag: '' }, { a: { x: 5, y: 3 }, b: { x: 6, y: 3 }, tag: '(d)' }, { a: { x: 1, y: 4 }, b: { x: 1, y: 3 }, tag: '' }, { a: { x: 7, y: 2 }, b: { x: 7, y: 3 }, tag: '' }] },
    { p: 2, sub: 'touch', rel: 'perp', ref: 0, lines: [{ a: { x: 3, y: 5 }, b: { x: 5, y: 6 }, tag: '(d)' }, { a: { x: 2, y: 10 }, b: { x: 3, y: 8 }, tag: '' }, { a: { x: 6, y: 1 }, b: { x: 8, y: 2 }, tag: '' }, { a: { x: 5, y: 2 }, b: { x: 4, y: 3 }, tag: '' }] },
    { p: 3, sub: 'point', asked: [0, 1], lines: [{ a: { x: 7, y: 2 }, b: { x: 8, y: 0 }, tag: '(d)' }, { a: { x: 1, y: 8 }, b: { x: 0, y: 8 }, tag: '(e)' }, { a: { x: 3, y: 2 }, b: { x: 2, y: 0 }, tag: '(f)' }] },
    { p: 4, sub: 'deduce', given: ['perp', 'perp'], lines: [{ a: { x: 9, y: 8 }, b: { x: 8, y: 7 }, tag: '(e)' }, { a: { x: 6, y: 5 }, b: { x: 5, y: 6 }, tag: '(f)' }, { a: { x: 6, y: 1 }, b: { x: 5, y: 2 }, tag: '(d)' }], perm: [3, 1, 2, 0] }
  ],
  pla: [ // a, b (c, d au palier 4) : indices des repères de A, B (C, D) ; y : hauteur de la droite (paliers 1 à 3) ; n, O, S : repères du palier 4
    { p: 1, st: 'seg', a: 3, b: 5, y: 4 },
    { p: 2, st: 'ray', a: 6, b: 7, y: 3 },
    { p: 3, st: 'mid', a: 2, b: 6, y: 5 },
    { p: 4, st: 'both', a: 2, b: 5, c: 7, d: 4, n: 9, O: { x: 2, y: 4 }, S: { x: 1, y: 0 } } // 9 repères : [AB] = 2..5, [CD] = 4..7 : valables 4 et 5
  ]
};
function geoFallback(family, p) {
  if (!GEO_FALLBACK[family]) throw new RangeError('Pas de repli pour la famille : ' + family);
  if (!Number.isInteger(p) || p < 1 || p > GEO_FALLBACK[family].length) throw new RangeError('Palier hors 1..' + GEO_PALIERS + ' : ' + p);
  return GEO_BUILD[family](JSON.parse(JSON.stringify(GEO_FALLBACK[family][p - 1]))); }

function genQ(family, p, rng = Math.random, avoid) { // avoid : clé (q.key) de la question précédente, utilisée par pla seulement
  if (!GEO_FAMS.includes(family)) throw new RangeError('Famille inconnue : ' + family);
  if (!GEO_GEN[family]) throw new RangeError('Famille non disponible : ' + family); // GEO_LIVE ne gouverne que l'affichage du hub : un moteur peut exister avant son écran
  if (!Number.isInteger(p) || p < 1 || p > GEO_PALIERS) throw new RangeError('Palier hors 1..' + GEO_PALIERS + ' : ' + p);
  for (let essai = 0; essai < 50; essai++) {
    const q = GEO_GEN[family](p, rng, avoid);
    if (figCheck(q.fig).ok && GEO_OK[family](q)) return q;
  }
  return geoFallback(family, p);
}

/* ---------- État : paliers et séries (seule section qui lit `db`) ----------
   db.activity.geo[fam] = { p, r, done, m? } ; absent = { p: 1, r: [], done: 0 }. Mêmes règles que calcState/calcFinish, série de GEO_SERIES, passage à GEO_PASS.
   « Maîtrisé » = palier GEO_PALIERS validé : p reste GEO_PALIERS et `m: true` est mémorisé (normalisé dans migrate, fusionné dans applyBackup).
   `t: { p, r }` (facultatif, 3.44.3) = série d'essai libre en cours à un palier p > p débloqué ; réussie, elle débloque ce palier (voir geoFinish et core.js, normTrial/trialStep).
   `par` et `bis` sont acceptés (sauvegarde d'un lot ultérieur) mais ne sont pas jouables dans le lot 1. */
function geoCheckFam(fam) { if (!GEO_FAMS.includes(fam)) throw new RangeError('Famille inconnue : ' + fam); }
function geoState(fam) {
  geoCheckFam(fam);
  const c = db.activity && db.activity.geo && db.activity.geo[fam];
  if (!c) return { p: 1, r: [], done: 0, mastered: false };
  const p = Number.isInteger(c.p) ? Math.min(GEO_PALIERS, Math.max(1, c.p)) : 1, t = normTrial(c, p, GEO_PALIERS, GEO_MAXR);
  const st = { p, r: Array.isArray(c.r) ? c.r.filter(x => x === 0 || x === 1).slice(0, GEO_MAXR) : [], done: Number.isInteger(c.done) && c.done > 0 ? c.done : 0, mastered: p === GEO_PALIERS && c.m === true };
  if (t) st.t = t; // essai libre en cours { p, r } (p > palier débloqué) ; absent sinon
  return st;
}
/* Une question terminée au palier `p` (ok = juste du premier essai). Tout palier 1..GEO_PALIERS est jouable (au-dessus du palier débloqué : essai libre). Retourne { series, p, r, t } avec p/r après coup ; t = résultats de la série d'essai libre au palier joué (vide hors essai libre ou une fois la série finie).
   Essai libre (p > palier débloqué) : le résultat s'ajoute à t ; série d'essai de GEO_SERIES réussie (≥ GEO_PASS) : palier p validé → p + 1 débloqué ('passed') ou, au dernier palier, 'mastered' ; r repart à [] ;
   ratée : 'failed', t supprimé, rien d'autre ne change ; en cours : 'continue'. Rejouer un palier plus bas ne touche ni r, ni p, ni t.
   series (série normale) :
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
  if (cur.t) next.t = { p: cur.t.p, r: cur.t.r.slice() };
  let series = 'continue';
  if (p === cur.p) {
    next.r.push(ok ? 1 : 0);
    if (next.r.length >= GEO_SERIES) {
      const good = next.r.reduce((a, b) => a + b, 0);
      next.r = [];
      if (good >= GEO_PASS) { if (cur.p >= GEO_PALIERS) { series = cur.mastered ? 'passed' : 'mastered'; next.m = true; } else { series = 'passed'; next.p = cur.p + 1; } } else series = 'failed';
    }
  } else if (p > cur.p) { // essai libre : la série d'essai réussie débloque ce palier
    series = trialStep(cur, next, p, ok, GEO_SERIES, GEO_PASS);
    if (series === 'passed') { next.r = []; if (p >= GEO_PALIERS) { series = 'mastered'; next.p = GEO_PALIERS; next.m = true; } else next.p = p + 1; }
  } // palier plus bas (rejeu) : la série, le palier, `m` et `t` ne bougent pas, seul `done` avance
  if (next.t && next.t.p <= next.p) delete next.t; // essai devenu sans objet (palier désormais débloqué)
  db.activity.geo[fam] = next;
  save();
  return { series, p: next.p, r: next.r.slice(), t: next.t && next.t.p === p ? next.t.r.slice() : [] };
}
