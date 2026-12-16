/* Atelier de géométrie : famille « Placer un point sur une droite » (pla), paliers 1 à 4, mode de réponse `tap-mark` (moteur pur de geo.js).
   Les attendus (ensemble des repères valables d'après le texte de la consigne, diagnostic, gabarits) sont recalculés ici, indépendamment de geo.js :
   la consigne est relue par expression régulière puis évaluée par des inégalités écrites à la main (min/max), jamais par la table du moteur. */
const { make, check, done } = require('./harness'); const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'geo.js'), 'utf8');
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const btw = (i, x, y) => i >= Math.min(x, y) && i <= Math.max(x, y);
/* les 9 gabarits (exactement) → prédicat sur les indices (a, b, c, d = A, B, C, D ; i = repère) */
const TPL = {
  'Place M sur le segment [AB].': (i, a, b) => i >= Math.min(a, b) && i <= Math.max(a, b),
  'Place M sur la droite (AB), mais pas sur [AB].': (i, a, b) => i < Math.min(a, b) || i > Math.max(a, b),
  'Place M sur la demi-droite [AB).': (i, a, b) => b > a ? i >= a : i <= a,
  'Place M sur la droite (AB), mais pas sur la demi-droite [AB).': (i, a, b) => b > a ? i < a : i > a,
  'Place M sur [AB), mais pas sur [AB].': (i, a, b) => b > a ? i > b : i < b,
  'Place M sur la demi-droite [AB) et sur la demi-droite [BA).': (i, a, b) => (b > a ? i >= a : i <= a) && (b > a ? i <= b : i >= b),
  'Place le milieu M du segment [AB].': (i, a, b) => 2 * i === a + b,
  'Place M pour que A soit le milieu de [MB].': (i, a, b) => i + b === 2 * a,
  'Place M sur [AB] et sur [CD].': (i, a, b, c, d) => btw(i, a, b) && btw(i, c, d),
  'Place M sur la droite (AB), mais ni sur [AB] ni sur [CD].': (i, a, b, c, d) => !btw(i, a, b) && !btw(i, c, d)
};
const BY_P = {
  1: ['Place M sur le segment [AB].', 'Place M sur la droite (AB), mais pas sur [AB].'],
  2: ['Place M sur la demi-droite [AB).', 'Place M sur la droite (AB), mais pas sur la demi-droite [AB).', 'Place M sur [AB), mais pas sur [AB].', 'Place M sur la demi-droite [AB) et sur la demi-droite [BA).'],
  3: ['Place le milieu M du segment [AB].', 'Place M pour que A soit le milieu de [MB].'],
  4: ['Place M sur [AB] et sur [CD].', 'Place M sur la droite (AB), mais ni sur [AB] ni sur [CD].']
};
const CODES = ['pla-wrong-side', 'pla-beyond-end', 'pla-inside', 'pla-endpoint', 'pla-near-mid', 'pla-mid-end', 'pla-sym-side', 'pla-sym-center', 'pla-one-cond', 'pla-wrong-mark'];

/* indices de A, B (et C, D au palier 4), repères valables recalculés */
function oracle(q) {
  const c = q.fig.cands, ix = id => { const pt = q.fig.points.find(x => x.id === id); return pt ? c.findIndex(m => m.x === pt.x && m.y === pt.y) : -1; };
  const a = ix('A'), b = ix('B'), cc = q.p === 4 ? ix('C') : -2, d = q.p === 4 ? ix('D') : -3, f = TPL[q.prompt];
  if (!f || a < 0 || b < 0 || a === b || (q.p === 4 && (cc < 0 || d < 0 || new Set([a, b, cc, d]).size < 4))) return null;
  return { a, b, c: cc, d, n: c.length, ids: c.map((m, i) => f(i, a, b, cc, d) ? m.id : null).filter(Boolean) };
}
/* code de diagnostic attendu d'un repère non valable, écrit ici d'après la description du modèle de question (pas d'après geo.js) */
function expectCode(prompt, i, o) {
  const { a, b, c, d } = o, dir = b > a ? 1 : -1, ends = i === a || i === b, inSeg = btw(i, a, b), behind = dir * (i - a) < 0;
  if (prompt === 'Place M sur le segment [AB].') return 'pla-beyond-end';
  if (prompt === 'Place M sur la droite (AB), mais pas sur [AB].') return ends ? 'pla-endpoint' : 'pla-inside';
  if (prompt === 'Place M sur la demi-droite [AB).') return 'pla-wrong-side';
  if (prompt === 'Place M sur la droite (AB), mais pas sur la demi-droite [AB).') return i === a ? 'pla-endpoint' : 'pla-inside';
  if (prompt === 'Place M sur [AB), mais pas sur [AB].') return behind ? 'pla-wrong-side' : ends ? 'pla-endpoint' : 'pla-inside';
  if (prompt === 'Place M sur la demi-droite [AB) et sur la demi-droite [BA).') return 'pla-one-cond';
  if (prompt === 'Place le milieu M du segment [AB].') return ends ? 'pla-mid-end' : Math.abs(i - (a + b) / 2) === 1 ? 'pla-near-mid' : !inSeg ? 'pla-beyond-end' : 'pla-wrong-mark'; // une extrémité n'est jamais « presque » le milieu : testée avant
  if (prompt === 'Place M sur [AB] et sur [CD].') return btw(i, a, b) !== btw(i, c, d) ? 'pla-one-cond' : 'pla-wrong-mark';
  if (prompt === 'Place M sur la droite (AB), mais ni sur [AB] ni sur [CD].') return btw(i, a, b) && btw(i, c, d) ? 'pla-inside' : 'pla-one-cond';
  return i === a ? 'pla-sym-center' : !behind ? 'pla-sym-side' : Math.abs(i - (2 * a - b)) === 1 ? 'pla-near-mid' : 'pla-wrong-mark';
}
/* un message pédagogique : ni chiffre, ni crochet/parenthèse, ni lettre de point isolée, ni oui/non */
const msgBad = msg => typeof msg !== 'string' || !msg || /repère/i.test(msg) || /\d/.test(msg) || /[()[\]]/.test(msg) || /(?<![\p{L}])[A-Z](?![\p{L}])/u.test(msg) || /\b(oui|non)\b/i.test(msg);
/* balayage de fuite : rien dans la figure ni la consigne ne désigne un repère valable */
const leaks = q => {
  const s = JSON.stringify(Object.assign({}, q, { answer: undefined, alt: undefined, sol: undefined, explain: undefined }));
  return /valid|valable|good|correct|answer|right|ok"/i.test(s.replace(/"family":"pla"/, '')) || q.fig.cands.some(m => Object.keys(m).sort().join() !== 'id,x,y');
};


const GEO_U = [[1, 0], [2, 1], [2, -1]];
const rangeErrIn = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
/* Batterie : ne dépend que de genQ / checkQ / figCheck / GEO_MSG / geoFallback ; elle tourne sur le vrai moteur puis sur des copies mutées de geo.js (qui doivent toutes échouer).
   Retourne la liste des constats { name, ok, extra } (un seul par nom : le premier échec, sinon un succès). */
function suite(api, N) {
  const { genQ, checkQ, figCheck, GEO_MSG } = api, res = new Map(), stats = {};
  const note = (name, ok, extra = '') => { const r = res.get(name); if (!r || (r.ok && !ok)) res.set(name, { name, ok, extra: String(extra).slice(0, 240) }); };
  for (let p = 1; p <= 4; p++) {
    const rng = lcg(90 + p), seen = new Set(), codes = new Set(), orient = new Set(), ys = new Set(), sizes = new Set(), dirs = new Set(), ns = new Set();
    const win = { k: Array(9).fill(0), r: Array(9).fill(0), L: { A: 0, B: 0, C: 0, D: 0 }, H: {}, HT: {} }; let prev = null, prevKey, rep = 0, bad = 0; const keyMap = new Map(), keyBack = new Map();
    const P = 'P' + p + ' (' + N + ' tirages) : ';
    for (let i = 0; i < N; i++) {
      const q = genQ('pla', p, rng, prevKey), o = oracle(q), tag = 'P' + p + ' #' + i + ' ';
      const f = (n, ok, d) => { if (!ok) bad++; note(P + n, ok, tag + d); return ok; };
      if (!f('structure', q && q.family === 'pla' && q.p === p && q.mode === 'tap-mark' && typeof q.prompt === 'string' && typeof q.explain === 'string' && q.explain && Array.isArray(q.answer) && q.alt && typeof q.alt === 'object' && q.sol && same(q.sol.cands, q.answer), JSON.stringify(q).slice(0, 150))) continue;
      if (!f('gabarit du palier', BY_P[p].includes(q.prompt), q.prompt)) continue;
      if (!f('A, B' + (p === 4 ? ', C, D' : '') + ' sur des repères distincts', !!o, '')) continue;
      seen.add(q.prompt); orient.add(o.b > o.a);
      const key = q.prompt + [o.a, o.b, o.c, o.d, o.n, q.fig.cands[1].x - q.fig.cands[0].x, q.fig.cands[1].y - q.fig.cands[0].y].join(',');
      if (prev !== null && key === prev) rep++;
      prev = key; prevKey = q.key;
      f('q.key : chaîne, sans identifiant de repère, fonction de la question (même clé ⇔ mêmes gabarit, indices, repères)', typeof q.key === 'string' && q.key.length > 0 && !/\bm\d/.test(q.key) && (keyMap.get(key) === undefined || keyMap.get(key) === q.key) && (keyBack.get(q.key) === undefined || keyBack.get(q.key) === key), q.key);
      keyMap.set(key, q.key); keyBack.set(q.key, key);
      f('answer = ensemble recalculé', same(q.answer, o.ids), q.prompt + ' ' + JSON.stringify([o.a, o.b, o.c, o.d]) + ' ' + JSON.stringify(q.answer) + ' vs ' + JSON.stringify(o.ids));
      f('1 ≤ |answer| ≤ ' + (p === 3 ? '1' : p === 4 ? '3 ou 4 selon le gabarit' : '4'), q.answer.length >= 1 && q.answer.length <= (p === 3 ? 1 : p === 4 && / et sur \[CD\]/.test(q.prompt) ? 3 : 4), JSON.stringify(q.answer));
      sizes.add(q.answer.length);
      const fg = q.fig, c = fg.cands, sx = c[1].x - c[0].x, sy = c[1].y - c[0].y;
      f('figCheck', figCheck(fg).ok, JSON.stringify(figCheck(fg).problems));
      if (p < 4) f('9 repères alignés, horizontaux, m0.. dans l’ordre', c.length === 9 && c.every((m, k) => m.id === 'm' + k && m.x === 2 + k && m.y === c[0].y && m.y >= 2 && m.y <= 6), JSON.stringify(c));
      else {
        f('palier 4 : droite horizontale de pas 1 (9 marques pour « et », 6 ou 7 pour « ni… ni »), m0.. dans l’ordre, à 2 unités au moins du bord', sx === 1 && sy === 0 && (/ et sur /.test(q.prompt) ? c.length === 9 : c.length === 6 || c.length === 7) && c.every((m, k) => m.id === 'm' + k && m.x === c[0].x + k && m.y === c[0].y && m.x >= 2 && m.x <= 10 && m.y >= 2 && m.y <= 6), JSON.stringify(c));
        f('palier 4 : les quatre points sont distincts', fg.points.length === 4 && new Set(fg.points.map(x => x.x + ',' + x.y)).size === 4 && same(fg.points.map(x => x.id), ['A', 'B', 'C', 'D']), JSON.stringify(fg.points));
        dirs.add(sx + ',' + sy); ns.add(c.length);
      }
      f('modèle de figure', fg.view && fg.view.xmin === 0 && fg.view.xmax === 12 && fg.view.ymin === 0 && fg.view.ymax === 8 && fg.grid === null && same(fg.marks, []) && fg.objs.length === 1 && fg.objs[0].kind === 'line' && fg.objs[0].a === 'A' && fg.objs[0].b === 'B' && fg.objs[0].name === '' && fg.points.length === (p === 4 ? 4 : 2), '');
      f('aucune fuite dans la figure ni la consigne', !leaks(q), '');
      f('ni la consigne ni le corrigé ne donnent la valeur', !q.answer.some(id => q.prompt.includes(id)) && !/\d/.test(q.explain) && !/\bm\d\b/.test(q.explain), q.explain);
      f('aucun texte vu par l’élève (consigne, explication) ne dit « repère » (mot du repère de coordonnées de pts)', !/repère/i.test(q.prompt) && !/repère/i.test(q.explain), q.explain);
      ys.add(c[0].y);
      for (const m of c) {
        const r = checkQ(q, m.id), good = o.ids.includes(m.id);
        if (good) { f('repère valable accepté', r && r.ok === true, m.id); continue; }
        if (!f('repère faux : code connu, message sans chiffre ni lettre ni notation', r && r.ok === false && CODES.includes(r.code) && r.msg === GEO_MSG[r.code] && !msgBad(r.msg), JSON.stringify(r))) continue;
        codes.add(r.code);
        f('code de diagnostic attendu', r.code === expectCode(q.prompt, Number(m.id.slice(1)), o), q.prompt + ' ' + JSON.stringify([o.a, o.b, o.c, o.d]) + ' ' + m.id + ' ' + r.code);
        f('pla-one-cond : seulement pour les gabarits à deux conditions', r.code !== 'pla-one-cond' || / et sur /.test(q.prompt) || /ni sur/.test(q.prompt), q.prompt);
      }
      for (const bd of ['zz', 3, null, undefined, {}, 'm' + c.length, 'm-1', ['m0']]) f('réponse hors des repères → RangeError', rangeErrIn(() => checkQ(q, bd)), JSON.stringify(bd));
      c.forEach((m, k) => { if (o.ids.includes(m.id)) { win.k[k]++; win.r[c.length - 1 - k]++; } });
      ['A', 'B', 'C', 'D'].forEach((L, j) => { const ii = [o.a, o.b, o.c, o.d][j]; if (ii >= 0 && o.ids.includes('m' + ii)) win.L[L]++; });
      /* heuristiques « au hasard dans un ensemble défini sans lire la géométrie » : probabilité de réussir = part de valables dans l'ensemble */
      { const idxL = [o.a, o.b, o.c, o.d].filter(x => x >= 0), val = new Set(o.ids.map(id => Number(id.slice(1)))), all = c.map((m, k) => k);
        const H = { 'un repère SANS lettre': all.filter(k => !idxL.includes(k)), 'un repère AVEC lettre': idxL, 'A ou B': [o.a, o.b], 'C ou D': p === 4 ? [o.c, o.d] : [] };
        Object.keys(H).forEach(nm => { const pr = H[nm].length ? H[nm].filter(k => val.has(k)).length / H[nm].length : 0; win.H[nm] = (win.H[nm] || 0) + pr; const t = win.HT[q.prompt] = win.HT[q.prompt] || {}; t[nm] = (t[nm] || 0) + pr; }); }
      if (bad > 40) break;
    }
    note(P + 'tous les gabarits du palier apparaissent, et eux seuls', same([...seen].sort(), BY_P[p].slice().sort()), JSON.stringify([...seen]));
    note(P + 'aucune question identique deux fois d’affilée (anti-répétition)', rep === 0, rep + ' répétitions');
    note(P + 'A à gauche comme à droite de B', orient.size === 2);
    note(P + 'plusieurs tailles d’ensemble valable (sauf palier 3 : un seul repère)', p === 3 ? same([...sizes], [1]) : sizes.size >= 2, JSON.stringify([...sizes]));
    note(P + 'des diagnostics variés (≥ ' + (p === 3 ? 3 : 2) + ' codes)', codes.size >= (p === 3 ? 3 : 2), JSON.stringify([...codes]));
    if (p < 4) note(P + 'la droite change de hauteur', ys.size >= 4, JSON.stringify([...ys]));
    else { note(P + 'une seule direction : horizontale de pas 1 (les obliques ne portent pas 7 marques dans la vue)', same([...dirs], ['1,0']), JSON.stringify([...dirs])); note(P + '6, 7 et 9 marques apparaissent', ns.has(6) && ns.has(7) && ns.has(9) && ns.size === 3, JSON.stringify([...ns])); }
    /* sonde : aucune position constante (depuis la gauche ou depuis la droite), ni « toujours A, B, C ou D », ne gagne plus de 45 % des tirages */
    const rate = x => x / N;
    win.k.forEach((x, k) => note(P + 'sonde : repère constant d’indice ' + k + ' ≤ 45 % (' + (100 * rate(x)).toFixed(1) + ' %)', rate(x) <= 0.45));
    win.r.forEach((x, k) => note(P + 'sonde : repère constant d’indice ' + k + ' depuis la droite ≤ 45 % (' + (100 * rate(x)).toFixed(1) + ' %)', rate(x) <= 0.45));
    Object.keys(win.L).forEach(L => note(P + 'sonde : « toujours le repère de ' + L + ' » ≤ 45 % (' + (100 * rate(win.L[L])).toFixed(1) + ' %)', p === 4 || (L !== 'C' && L !== 'D') ? rate(win.L[L]) <= 0.45 : true));
    Object.keys(win.H).forEach(nm => note(P + 'sonde : ' + nm + ', au hasard ≤ 45 % (' + (100 * rate(win.H[nm])).toFixed(1) + ' %)', rate(win.H[nm]) <= 0.45));
    /* élève qui lit seulement le gabarit puis applique la meilleure règle de lettres (sans lettre / avec lettre / A ou B / C ou D) : plafond 50 % (palier 4 seulement : aux paliers 1 et 2, A et B sont des réponses légitimes de « sur [AB] » / « sur [AB) », la règle atteint 60 à 64 % par construction) */
    if (p === 4) { const best = Object.values(win.HT).reduce((acc, t) => acc + Math.max(...Object.values(t)), 0); note(P + 'sonde : meilleure règle de lettres choisie gabarit par gabarit ≤ 50 % (' + (100 * rate(best)).toFixed(1) + ' %)', rate(best) <= 0.5); }
    stats[p] = win;
  }
  return [...res.values()];
}
/* Sondes PAR GABARIT (l'élève lit la consigne, c'est donc par gabarit que la devinette compte) : au moins `NT` questions de chaque gabarit (le gabarit est « forcé » en tirant jusqu'à l'obtenir).
   Position constante depuis la gauche / la droite : plafond 45 %, sauf les gabarits dont l'ensemble valable contient toujours une marque extrême (complément d'un segment ou d'une demi-droite, demi-droite) :
   là, p(extrême gauche) + p(extrême droite) ≥ 1, donc ≥ 50 % est inévitable (plafond 58 %). Règles de LETTRES : plafond 45 % sauf les règles légitimes listées dans LETTER_OK (A et B font partie de « sur [AB] »,
   l'intersection de deux segments est toujours [2e lettre, 3e lettre] en ordre de position, « hors de » se règle sur les marques sans lettre hors de l'enveloppe des lettres…). */
const INHERENT = ['Place M sur la droite (AB), mais pas sur [AB].', 'Place M sur la demi-droite [AB).', 'Place M sur la droite (AB), mais pas sur la demi-droite [AB).', 'Place M sur [AB), mais pas sur [AB].'];
const LETTER_OK = {
  'Place M sur le segment [AB].': /^(lettre|libre dans)/, 'Place M sur la demi-droite [AB).': /^(lettre|libre dans)/, 'Place M sur la demi-droite [AB) et sur la demi-droite [BA).': /^(lettre|libre dans)/,
  'Place M sur la droite (AB), mais pas sur [AB].': /^(libre hors|marque sans lettre extrême)/, 'Place M sur la droite (AB), mais pas sur la demi-droite [AB).': /^(libre hors|marque sans lettre extrême)/, 'Place M sur [AB), mais pas sur [AB].': /^(libre hors|marque sans lettre extrême)/,
  'Place le milieu M du segment [AB].': /^libre dans/, 'Place M sur [AB] et sur [CD].': /^lettre/, 'Place M sur la droite (AB), mais ni sur [AB] ni sur [CD].': /^libre hors/
};
function templateProbes(api, NT, out) {
  const { genQ } = api, res = [], per = {};
  for (let p = 1; p <= 4; p++) {
    const rng = lcg(7 + p); let guard = 0;
    while (BY_P[p].some(t => (per[t] ? per[t].n : 0) < NT) && guard++ < 40 * NT) {
      const q = genQ('pla', p, rng), o = oracle(q), e = per[q.prompt] = per[q.prompt] || { n: 0, w: {} };
      if (e.n >= NT) continue; e.n++;
      const c = q.fig.cands, n = c.length, ans = new Set(q.answer), ok = i => ans.has('m' + i) ? 1 : 0, win = (k, v) => { e.w[k] = (e.w[k] || 0) + v; };
      for (let i = 0; i < 9; i++) { win('L' + i, i < n ? ok(i) : 0); win('R' + i, i < n ? ok(n - 1 - i) : 0); }
      const lab = { A: o.a, B: o.b, C: o.c, D: o.d }, ls = Object.values(lab).filter(x => x >= 0).sort((x, y) => x - y), free = c.map((m, i) => i).filter(i => !ls.includes(i));
      ['A', 'B', 'C', 'D'].forEach(L => { if (lab[L] >= 0) win('lettre ' + L, ok(lab[L])); });
      ls.forEach((i, j) => win('lettre de rang ' + j + ' (de gauche à droite)', ok(i)));
      const avg = l => l.length ? l.reduce((x, i) => x + ok(i), 0) / l.length : 0;
      win('lettre au hasard', avg(ls)); win('marque sans lettre au hasard', avg(free)); win('marque sans lettre extrême', (ok(free[0]) + ok(free[free.length - 1])) / 2);
      win('libre hors de l’enveloppe des lettres', avg(free.filter(i => i < ls[0] || i > ls[ls.length - 1]))); win('libre dans l’enveloppe des lettres', avg(free.filter(i => i > ls[0] && i < ls[ls.length - 1])));
    }
  }
  for (const t of Object.keys(TPL)) {
    const e = per[t]; res.push({ name: 'sonde par gabarit « ' + t + ' » : au moins ' + NT + ' questions', ok: !!e && e.n >= NT, extra: e ? e.n : 0 });
    if (!e) continue;
    const rows = Object.entries(e.w).map(([k, v]) => [k, v / e.n]).sort((x, y) => y[1] - x[1]);
    if (out) out.push(t + ' (' + e.n + ') : ' + rows.filter(r => r[1] > 0.4).map(r => r[0] + ' ' + (100 * r[1]).toFixed(0) + ' %').join(' ; '));
    const posMax = rows.filter(r => /^[LR]\d$/.test(r[0]))[0], cap = INHERENT.includes(t) ? 0.58 : 0.45;
    res.push({ name: 'sonde par gabarit « ' + t + ' » : position constante ≤ ' + (100 * cap) + ' % (' + posMax[0] + ' ' + (100 * posMax[1]).toFixed(1) + ' %)', ok: posMax[1] <= cap, extra: posMax[0] });
    const letters = rows.filter(r => !/^[LR]\d$/.test(r[0]) && !(LETTER_OK[t] && LETTER_OK[t].test(r[0]))), worst = letters[0];
    res.push({ name: 'sonde par gabarit « ' + t + ' » : règles de lettres hors liste légitime ≤ 45 % (' + (worst ? worst[0] + ' ' + (100 * worst[1]).toFixed(1) + ' %' : 'aucune') + ')', ok: !worst || worst[1] <= 0.45, extra: worst ? worst[0] : '' });
  }
  return res;
}
const loadEngine = text => vm.runInNewContext(text + '\n;({genQ,checkQ,figCheck,GEO_MSG,geoFallback})', {});

(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  check('GEO_FAMS contient pla (5 familles)', same(T.GEO_FAMS, ['pts', 'dds', 'par', 'bis', 'pla']), JSON.stringify(T.GEO_FAMS));
  check('GEO_LIVE contient pla (3.45 : l’écran rend la famille jouable, tests/t91.js)', same(T.GEO_LIVE, ['pts', 'dds', 'par', 'bis', 'pla']), JSON.stringify(T.GEO_LIVE));
  check('GEO_MSG : un message par code de diagnostic', CODES.every(k => typeof T.GEO_MSG[k] === 'string' && !msgBad(T.GEO_MSG[k])), JSON.stringify(CODES.filter(k => msgBad(T.GEO_MSG[k]))));
  check('constantes de série inchangées', T.GEO_SERIES === 6 && T.GEO_PASS === 5 && T.GEO_PALIERS === 4);

  /* batterie complète sur le vrai moteur : 2 000 tirages par palier */
  for (const r of suite(T, 2000)) check(r.name, r.ok, r.extra);

  /* sondes par gabarit (≥ 1 000 questions par gabarit) ; le tableau des règles > 40 % est imprimé pour le rapport */
  { const table = []; for (const r of templateProbes(T, 1000, table)) check(r.name, r.ok, r.extra); console.log('# règles à plus de 40 % par gabarit :\n# ' + table.join('\n# ')); }

  /* mutants de geo.js : chacun doit être refusé par la batterie */
  const mutants = [
    ['inversion [AB) / [BA)', 'ray: (i, a, b) => Math.sign(b - a) * (i - a) >= 0,', 'ray: (i, a, b) => Math.sign(a - b) * (i - a) >= 0,'],
    ['origine de la demi-droite exclue', 'ray: (i, a, b) => Math.sign(b - a) * (i - a) >= 0,', 'ray: (i, a, b) => Math.sign(b - a) * (i - a) > 0,'],
    ['extrémités du segment exclues', 'seg: (i, a, b) => i >= Math.min(a, b) && i <= Math.max(a, b),', 'seg: (i, a, b) => i > Math.min(a, b) && i < Math.max(a, b),'],
    ['answer complet (tous les repères)', "const answer = good.map(i => 'm' + i);", "const answer = cands.map((m, i) => 'm' + i);"],
    ['symétrie : mauvaise formule', 'sym: (i, a, b) => i + b === 2 * a', 'sym: (i, a, b) => i + b === 2 * a + 1'],
    ['palier 4 : extrémité D exclue du segment [CD]', 'segCD: (i, a, b, c, d) => i >= Math.min(c, d) && i <= Math.max(c, d)', 'segCD: (i, a, b, c, d) => i >= Math.min(c, d) && i < Math.max(c, d)'],
    ['palier 4 : union remplacée par un seul segment', "neither: { text: 'Place M sur la droite (AB), mais ni sur [AB] ni sur [CD].', pos: [], neg: ['seg', 'segCD'],", "neither: { text: 'Place M sur la droite (AB), mais ni sur [AB] ni sur [CD].', pos: [], neg: ['segCD'],"],
    ['anti-répétition retirée', 'if (key !== avoid) break;', 'break;'],
    ['palier 4 : « et sur » ne retient que [AB]', "pos: ['seg', 'segCD'], neg: [],", "pos: ['seg'], neg: [],"],
    ['milieu : « presque » testé avant l’extrémité', "end ? 'pla-mid-end' : Math.abs(2 * i - (a + b)) === 2 ? 'pla-near-mid' :", "Math.abs(2 * i - (a + b)) === 2 ? 'pla-near-mid' : end ? 'pla-mid-end' :"],
    ['symétrique : le centre touché reçoit « presque »', "i === a ? 'pla-sym-center' : s * (i - a) > 0", "s * (i - a) > 0"],
    ['diagnostic : une seule contrainte non reconnue', "return inAB !== inCD ? 'pla-one-cond' : null;", 'return null;']
  ];
  /* contrôle : le moteur intact passe la batterie à 300 tirages (hors sondes statistiques, trop bruitées à cet effectif) : un mutant n'est « refusé » que pour une vraie raison */
  check('contrôle des mutants : moteur intact, batterie à 300 tirages sans échec hors sondes', suite(loadEngine(SRC), 300).filter(r => !r.ok && !/sonde/.test(r.name)).length === 0);
  for (const [name, from, to] of mutants) {
    let killed = false, why = '';
    if (SRC.split(from).length !== 2) { check('mutant « ' + name + ' » : ancre trouvée une fois', false, from.slice(0, 60)); continue; }
    try { const bad = suite(loadEngine(SRC.replace(from, to)), 300).filter(r => !r.ok && !/sonde/.test(r.name)); killed = bad.length > 0; why = bad.length ? bad[0].name : ''; } catch (e) { killed = true; why = 'exception ' + e.message.slice(0, 60); }
    check('mutant « ' + name + ' » refusé par la batterie (' + why.slice(0, 70) + ')', killed);
  }

  /* mutants des sondes par gabarit : le retour en arrière de chaque correctif doit faire échouer une sonde */
  for (const [name, from, to] of [
    ['« sur… et sur » : intersection tirée au hasard parmi les quadruplets (centrée presque toujours)', 'geoPlaPickBoth(rng, quads, n, st) : geoPickOf', 'geoPickOf(rng, quads) : geoPickOf'],
    ['« hors de [AB] » : un segment sur deux seulement touche un bord', 'geoInt(rng, 0, 3) > 0', 'geoCoin(rng)'],
    ['« sur… et sur » : 5 marques', 'both: [[0, 1, 9]],', 'both: [[0, 1, 5]],']
  ]) {
    if (SRC.split(from).length !== 2) { check('mutant de sonde « ' + name + ' » : ancre trouvée une fois', false, from.slice(0, 60)); continue; }
    let killed = false, why = ''; try { const bad = templateProbes(loadEngine(SRC.replace(from, from === 'both: [[0, 1, 9]],' ? to : to)), 1000).filter(r => !r.ok); killed = bad.length > 0; why = bad.length ? bad[0].name : ''; } catch (e) { killed = true; why = 'exception'; }
    check('mutant de sonde « ' + name + ' » refusé (' + why.slice(0, 80) + ')', killed);
  }

  /* geoOkPla (filet de sécurité, non exposé par le harnais) : accepte les replis, refuse des questions trafiquées */
  { const E = vm.runInNewContext(SRC + '\n;({geoOkPla,geoFallback})', {}), ok = q => E.geoOkPla(q), cl = q => JSON.parse(JSON.stringify(q));
    check('geoOkPla accepte les 4 replis', [1, 2, 3, 4].every(p => ok(E.geoFallback('pla', p))));
    const f4 = E.geoFallback('pla', 4), f1 = E.geoFallback('pla', 1);
    const bad = (name, q) => check('geoOkPla refuse : ' + name, ok(q) === false);
    bad('answer faux', Object.assign(cl(f1), { answer: ['m0'] }));
    bad('ensemble total', Object.assign(cl(f1), { answer: f1.fig.cands.map(m => m.id) }));
    bad('ensemble vide', Object.assign(cl(f1), { answer: [] }));
    bad('consigne inconnue', Object.assign(cl(f1), { prompt: 'Place M quelque part.' }));
    bad('consigne d’un autre palier', Object.assign(cl(f1), { prompt: 'Place le milieu M du segment [AB].' }));
    bad('explication contenant un chiffre', Object.assign(cl(f1), { explain: 'Il y en a 3.' }));
    bad('palier 4 : C confondu avec A', (() => { const q = cl(f4); q.fig.points[2].x = q.fig.points[0].x; q.fig.points[2].y = q.fig.points[0].y; return q; })());
    bad('palier 4 : pas des repères hors de GEO_U', (() => { const q = cl(f4), at = q.fig.points.map(pt => q.fig.cands.findIndex(m => m.x === pt.x && m.y === pt.y)); q.fig.cands.forEach((m, i) => { m.x = 2 + i; m.y = 2 + i; }); q.fig.points.forEach((pt, j) => { pt.x = 2 + at[j]; pt.y = 2 + at[j]; }); return q; })());
    bad('palier 4 : repère hors des marges', (() => { const q = cl(f4); q.fig.cands.forEach(m => { m.x += 1; }); return q; })());
    bad('palier 4 : un point manquant', (() => { const q = cl(f4); q.fig.points.pop(); return q; })());
    bad('code de diagnostic inconnu', (() => { const q = cl(f1); q.alt = { 'pla-zzz': ['m0'] }; return q; })());
    bad('diagnostic sur un repère valable', (() => { const q = cl(f1); q.alt = { 'pla-inside': [q.answer[0]] }; return q; })()); }

  /* pureté : sans `avoid`, genQ('pla', p, rng) est une fonction pure de (p, rng) (même moteur, appels répétés) ; avec `avoid`, jamais la même clé ; les autres familles ignorent `avoid` */
  { let same2 = 0, tot = 0, chainBad = 0;
    for (let p = 1; p <= 4; p++) for (let k = 0; k < 200; k++) { tot++; if (same(T.genQ('pla', p, lcg(1000 + k)), T.genQ('pla', p, lcg(1000 + k)))) same2++; }
    check('genQ(pla, p, rng) sans avoid : même graine, même question, dans un même moteur (' + same2 + '/' + tot + ')', same2 === tot);
    for (let p = 1; p <= 4; p++) { const rng = lcg(55 + p); let prevKey; for (let i = 0; i < 500; i++) { const q = T.genQ('pla', p, rng, prevKey); if (q.key === prevKey) chainBad++; prevKey = q.key; } }
    check('500 tirages enchaînés par palier avec avoid = clé précédente : aucune répétition', chainBad === 0, chainBad);
    check('avoid qui ne correspond à aucune question : ignoré (même question que sans avoid)', same(T.genQ('pla', 3, lcg(9), 'zzz'), T.genQ('pla', 3, lcg(9))));
    check('les autres familles ignorent avoid', ['pts', 'dds', 'par', 'bis'].every(f => [1, 2, 3, 4].every(p => same(T.genQ(f, p, lcg(4), 'x'), T.genQ(f, p, lcg(4))))));
    check('la clé ne change pas la réponse : question identique avec et sans avoid quand avoid ≠ clé', (() => { const q0 = T.genQ('pla', 2, lcg(21)); return same(T.genQ('pla', 2, lcg(21), q0.key + 'x'), q0); })());
    check('avoid = clé de la question qu’on obtiendrait : une autre question est tirée', (() => { const q0 = T.genQ('pla', 2, lcg(21)), q1 = T.genQ('pla', 2, lcg(21), q0.key); return q1.key !== q0.key; })()); }
  check('même graine → même question ; graines différentes → questions différentes', new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(T.genQ('pla', 2, lcg(100 + i))))).size > 10);

  /* rng dégénéré, déterminisme, erreurs de palier / famille */
  for (const [name, r] of [['0', () => 0], ['0,999…', () => 0.999999999], ['1', () => 1], ['NaN', () => NaN], ['-1', () => -1]]) {
    let okAll = true; for (let p = 1; p <= 4; p++) { const q = T.genQ('pla', p, r), o = oracle(q); if (!(o && same(q.answer, o.ids) && T.figCheck(q.fig).ok)) okAll = false; }
    check('rng dégénéré (' + name + ') : questions valides aux paliers 1 à 4', okAll);
  }
  check('rng par défaut (Math.random) accepté', ['1', '2', '3', '4'].every(p => { const q = T.genQ('pla', Number(p)); return !!oracle(q) && same(q.answer, oracle(q).ids); }));
  check('genQ(pla, palier invalide) → RangeError', [0, 5, -1, 1.5, NaN, '1', null, undefined].every(p => rangeErr(() => T.genQ('pla', p, lcg(1)))));
  check('checkQ : mode inconnu → RangeError (inchangé)', rangeErr(() => T.checkQ({ mode: 'zzz' }, 'm0')));

  /* replis déterministes */
  for (let p = 1; p <= 4; p++) {
    const f1 = T.geoFallback('pla', p), f2 = T.geoFallback('pla', p), o = oracle(f1);
    check('repli pla P' + p + ' : déterministe, valide, bon palier', same(f1, f2) && f1.family === 'pla' && f1.p === p && f1.mode === 'tap-mark' && !!o && same(f1.answer, o.ids) && T.figCheck(f1.fig).ok && T.checkQ(f1, f1.answer[0]).ok === true, JSON.stringify(f1).slice(0, 150));
    check('repli pla P' + p + ' : GEO_FALLBACK.pla[' + (p - 1) + '] n’est pas modifié par la construction', same(T.GEO_FALLBACK.pla[p - 1], Object.assign({}, T.GEO_FALLBACK.pla[p - 1])) && Array.isArray(T.GEO_FALLBACK.pla) && T.GEO_FALLBACK.pla.length === 4);
  }
  check('geoFallback(pla, 0 / invalide) → RangeError', [0, -1, 1.5, '1', null, 5].every(p => rangeErr(() => T.geoFallback('pla', p))));

  /* figCheck : repères (cands) — contrôles négatifs, sans effet sur les autres familles */
  { const q = T.genQ('pla', 1, lcg(11)), cl = () => JSON.parse(JSON.stringify(q.fig));
    /* chaque contrôle est isolé : le message attendu figure dans les problèmes, et c'est le seul problème portant sur les repères */
    const bad = (name, re, mut) => { const f = cl(); mut(f); const pr = T.figCheck(f).problems, own = pr.filter(s => /repère|point nommé/.test(s)); check('figCheck refuse : ' + name, T.figCheck(f).ok === false && own.length === 1 && re.test(own[0]), JSON.stringify(pr)); };
    check('figCheck accepte une figure à repères saine', T.figCheck(cl()).ok === true);
    bad('cands qui n’est pas un tableau', /au moins deux repères/, f => { f.cands = {}; });
    bad('un seul repère', /au moins deux repères/, f => { f.cands = f.cands.slice(0, 1); });
    bad('repères non alignés', /non alignés/, f => { f.cands[4].y += 1; });
    bad('repères non équidistants', /non alignés ou non équidistants/, f => { f.cands.slice(5).forEach(m => { m.x += 1; }); });
    bad('repères confondus (pas nul)', /repères confondus/, f => { f.cands[1].x = f.cands[0].x; });
    bad('identifiant en double', /identifiant de repère inattendu : m1/, f => { f.cands[2].id = 'm1'; });
    bad('identifiant hors suite m0, m1…', /identifiant de repère inattendu : x2/, f => { f.cands[2].id = 'x2'; });
    bad('repères alignés au-delà de la vue (A et B restent sur des repères)', /repère hors de la vue/, f => { [11, 12, 13].forEach((x, k) => f.cands.push({ id: 'm' + (9 + k), x, y: f.cands[0].y })); });
    bad('coordonnée non entière', /repères mal formés/, f => { f.cands[2].x = 4.5; });
    bad('un point nommé sur la droite mais pas sur un repère', /point nommé hors des repères/, f => { f.points[0].x = 1; });
    bad('repère mal formé', /repères mal formés/, f => { f.cands[2] = null; });
    const g = T.genQ('pts', 1, lcg(3)); check('figures sans cands : validation inchangée', T.figCheck(g.fig).ok === true && T.figCheck(T.genQ('dds', 3, lcg(3)).fig).ok === true);
  }

  /* état : la famille pla se joue comme les autres (séries de 6, passage à 5) */
  { const hh = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }); await hh.wait(80); const U = hh.t;
    check('geoState(pla) : état neuf', same(U.geoState('pla'), { p: 1, r: [], done: 0, mastered: false }));
    let r; for (const ok of [true, true, true, true, true, false]) r = U.geoFinish('pla', U.geoState('pla').p, ok);
    check('geoFinish(pla) : 5 sur 6 → palier 2 débloqué', r.series === 'passed' && r.p === 2 && U.geoState('pla').p === 2 && hh.errors.length === 0, JSON.stringify(r));
    check('geoFinish(pla) : les autres familles ne bougent pas', U.geoState('pts').p === 1 && U.geoState('bis').done === 0); }
  done();
})();
