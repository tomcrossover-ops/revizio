/* Révizio — atelier de conversions : le tableau de conversion.
   Fonctions pures (aucun accès à l'écran ni au stockage), `rng` injecté (défaut Math.random).
   Les nombres sont des CHAÎNES de chiffres (virgule « , »), jamais des flottants : forme canonique = pas de zéro final après la virgule,
   un seul zéro de tête et seulement avant « 0, ».
   genConv(p, rng) → Ex { p, family, from:{ value, unit }, to:{ unit }, digits, cols }
   solveConv(ex) → Grid { family, cols:[{ unit }], fromCol, toCol, place:[cases], frontier:{ slots, after, … }, read:[cases], intLen, answer, explain }
   TABLEAU AFFICHÉ (`cols`) : colonnes de placement + `ex.pad.left` (0..3) colonnes à gauche et `ex.pad.right` (0..2) à droite, tirées au hasard à la génération
   (indépendamment du résultat) et seulement si elles existent dans la famille ; 8 colonnes au plus (au-delà, on retire d'abord les colonnes de droite puis celles de gauche) ;
   q et mag restent affichées. Ces colonnes sont vides et jamais demandées ; la frontière se choisit parmi TOUTES les frontières affichées.
   Rangs : l'indice de COLONNE dans CONV_COLS[famille] (0 = la plus grande) ; chaque colonne vaut 10 fois la suivante (le tableau des masses compte q et mag entre t et kg).
   Longueurs, masses et capacités : une colonne par unité (CONV_COLS = CONV_UNITS, rang = indice de l'unité). Aires : 2 sous-colonnes par unité (d dizaines, u unités), ha = colonne u de hm², a = colonne u de dam².
   Volumes : 3 sous-colonnes par unité (c centaines, d dizaines, u unités) ; hL, daL, L = c, d, u de dm³ et dL, cL, mL = c, d, u de cm³ (1 L = 1 dm³, 1 mL = 1 cm³). Une unité désigne UNE colonne
   (CONV_RANK) : le chiffre des unités s'y place, et deux unités de la même colonne (L et dm³, mL et cm³, ha et hm², a et dam²) ne sont jamais posées ensemble (RangeError).

   CONTRAT DU RUN (createConvRun), dans l'ordre :
   1. PLACER : type(chiffre), un chiffre par colonne, DANS CET ORDRE : d'abord le chiffre des unités (celui juste avant la virgule, ou le dernier chiffre d'un entier) dans la colonne de
      l'unité de départ donnée par l'énoncé, puis les colonnes vers la GAUCHE, une à une, jusqu'à la colonne la plus à gauche demandée (chiffres entiers du nombre, puis 0 de tête jusqu'à la
      colonne d'arrivée quand elle est plus à gauche), puis vers la DROITE (décimales, puis 0 de complément jusqu'à la colonne d'arrivée). active() = { id:'p<i>', kind:'place', col } : la
      colonne de la case active suit cet ordre ; le premier chiffre du nombre n'est pas demandé (plus d'étape « colonne du premier chiffre »). Un chiffre du nombre tapé dans la case des
      unités porte 'units-first'. Les ids p0, p1, … suivent l'ordre de saisie, pas l'ordre des colonnes.
   2. FRONTIÈRE (toujours, même si le résultat est entier) : typeFrontier(i), i = 0..slots-1 parmi TOUTES les frontières du tableau (n colonnes → n+1 frontières,
      donc au moins 3 : hasard ≤ 1/3). La bonne est à droite de la colonne de l'unité d'arrivée. active() = { id:'frontier', kind:'frontier', slots }.
   3. LIRE (3.46.2 : la virgule est posée PAR L'ÉLÈVE) : ordre imposé « chiffres entiers, puis virgule (typeComma()), puis décimales ». type(chiffre), un chiffre à la fois, de gauche à droite ;
      le « 0 » de tête n'est jamais pré-saisi. Un résultat entier n'a pas de virgule : l'élève passe directement à finish().
      Le nombre de chiffres, la présence d'une virgule et son rang ne sont publiés nulle part : active() = { id:'r<k>', kind:'read', side:'left'|'right' } où side vaut 'right' SEULEMENT
      après que l'élève a posé la virgule (jamais déduit du résultat) ; la case en attente est donc la même, tant que l'élève n'a rien fait, pour un résultat entier et pour un décimal.
      typeComma() : à sa place (tous les chiffres entiers posés, résultat décimal, pas encore de virgule) → { status:'ok' }, state('comma') = ok. Ailleurs :
        - AVANT la fin de la partie entière (ou résultat entier, chiffres restant à lire) : erreur COMPTÉE sur la case en attente r<k>, code 'comma-early' ; DOUBLON (virgule déjà posée, chiffres restant à lire) : code 'comma-twice' ;
          mêmes essais qu'un chiffre faux : 1er échec { status:'wrong' } (la case montre la virgule fausse), 2e échec { status:'revealed' } : le bon chiffre est révélé et la lecture continue ;
        - APRÈS le dernier chiffre (résultat entier, ou dernier décimal posé) : refus NON compté { status:'refused', code:'trailing-comma' }, rien d'enregistré (comme 'trailing-zero').
      type(chiffre) quand la virgule est due (résultat décimal, partie entière lue, virgule pas posée) : erreur COMPTÉE sur la case virgule (id 'comma'), code 'comma-missing' (sinon taper un chiffre serait
        un moyen gratuit de sonder la longueur) ; 1er échec { status:'wrong' }, 2e échec { status:'revealed' } : la virgule est posée pour l'élève (state('comma') = revealed), le chiffre n'est pas consommé.
      finish() (touche « Terminé ») clôt la lecture : refusée { status:'refused', code:'too-few' } si des chiffres manquent ; type() refusé { status:'refused', code:'too-many' } (sauf un 0 : refus { code:'trailing-zero' } non compté, zéro inutile à la fin, le tableau peut montrer 7,00)
      quand il n'y a plus de chiffre à lire. Un refus de Terminé ou de too-many ne consomme aucun essai de case mais est enregistré UNE fois par code dans result().errors (cellId 'finish').
   done() n'est vrai qu'après un finish() accepté (status 'done'). */
'use strict';

const CONV_UNITS = Object.freeze({
  length: Object.freeze(['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm']),
  mass: Object.freeze(['t', 'q', 'mag', 'kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg']),
  capacity: Object.freeze(['hL', 'daL', 'L', 'dL', 'cL', 'mL'])
});
const CONV_FAMILIES = Object.freeze(['length', 'mass', 'capacity']); // familles des paliers 1 à 3 (tirage inchangé) ; les aires (palier 4) et les volumes (palier 5) sont dans CONV_COLS
/* Colonnes de chaque famille, de la plus grande à la plus petite : { unit, sub?, aliases? }. `unit` = unité de la colonne (ou du groupe de sous-colonnes), `sub` = c, d ou u,
   `aliases` = autres noms portés par la colonne (ha, a, capacités). Données fixes du tableau : aucune information sur une question. */
const convCol = (unit, sub, alias) => { const c = { unit }; if (sub) c.sub = sub; if (alias) c.aliases = Object.freeze([alias]); return Object.freeze(c); };
const CONV_COLS = Object.freeze({
  length: Object.freeze(CONV_UNITS.length.map(u => convCol(u))),
  mass: Object.freeze(CONV_UNITS.mass.map(u => convCol(u))),
  capacity: Object.freeze(CONV_UNITS.capacity.map(u => convCol(u))),
  area: Object.freeze([['km²'], ['hm²', 'ha'], ['dam²', 'a'], ['m²'], ['dm²'], ['cm²'], ['mm²']].flatMap(([u, al]) => [convCol(u, 'd'), convCol(u, 'u', al)])),
  volume: Object.freeze([['m³'], ['dm³', 'hL', 'daL', 'L'], ['cm³', 'dL', 'cL', 'mL']].flatMap(([u, ...al]) => ['c', 'd', 'u'].map((sub, i) => convCol(u, sub, al[i]))))
});
/* rang (indice de colonne) de chaque nom d'unité : une colonne sans sous-colonne ou la colonne u porte le nom de son unité, une colonne porte aussi ses alias */
const CONV_RANK = Object.freeze(Object.fromEntries(Object.keys(CONV_COLS).map(f => { const R = Object.create(null); CONV_COLS[f].forEach((c, i) => { if (!c.sub || c.sub === 'u') R[c.unit] = i; (c.aliases || []).forEach(a => { R[a] = i; }); }); return [f, Object.freeze(R)]; })));
const CONV_CUBIC = Object.freeze(['m³', 'dm³', 'cm³']); // palier 5 : au moins une des deux unités est un volume (jamais deux capacités seules)
const convRank = (family, unit) => typeof unit === 'string' && Object.prototype.hasOwnProperty.call(CONV_RANK[family], unit) ? CONV_RANK[family][unit] : -1;
const convView = c => { const o = { unit: c.unit }; if (c.sub) o.sub = c.sub; if (c.aliases) o.aliases = c.aliases.slice(); return o; }; // colonne telle que publiée (layout, grille)
const CONV_SKIP = Object.freeze(['q', 'mag']); // dans le tableau (quintal, myriagramme), mais jamais unité de départ ni d'arrivée
const CONV_SERIES = 5, CONV_PASS = 4, CONV_MAXP = 5, CONV_MAXR = CONV_SERIES - 1; // séries de 5 (4 réussies pour monter) ; core.js (normConv) en garde des littéraux 5 et 4, vérifiés par tests/t86.js
const CONV_LIVEP = 5, CONV_MAXCOLS = 7, CONV_MAXDIGITS = 5; // CONV_MAXCOLS : colonnes de placement au plus
const CONV_PAD = Object.freeze({ left: 3, right: 2 }), CONV_MAXWIN = 8, CONV_MINCOLS = 3; // CONV_MINCOLS : tableau d'au moins 3 colonnes, pour que le choix de la colonne du premier chiffre se devine au plus 1 fois sur 3
// // colonnes vides ajoutées (au plus) et largeur maximale affichée (8 × 44 px tiennent à 390 px)

/* entier dans [lo, hi] ; tolère un rng dégénéré (0, 0,999…, ≥ 1, NaN, non numérique) */
const convInt = (rng, lo, hi) => { if (hi <= lo) return lo; let r = Number(rng()); r = r >= 1 ? 0.999999 : r > 0 ? r : 0; return lo + Math.min(hi - lo, Math.floor(r * (hi - lo + 1))); };
const convRange = (lo, hi) => { const a = []; for (let i = lo; i <= hi; i++) a.push(i); return a; };
/* n chiffres, le premier n'est jamais 0 */
const convDigits = (rng, n) => { let s = ''; for (let i = 0; i < n; i++) s += convInt(rng, i === 0 ? 1 : 0, 9); return s; };
/* d décimales, la dernière n'est jamais 0 (pas de zéro final après la virgule) */
const convFrac = (rng, d) => { let s = ''; for (let i = 0; i < d; i++) s += convInt(rng, i === d - 1 ? 1 : 0, 9); return s; };

/* ---------- Arithmétique décimale sur des chaînes ---------- */
const convIsValue = s => typeof s === 'string' && /^(0|[1-9]\d*)(,\d*[1-9])?$/.test(s) && /[1-9]/.test(s);
const convSplit = s => { const i = s.indexOf(','); return i < 0 ? { I: s, F: '' } : { I: s.slice(0, i), F: s.slice(i + 1) }; };
/* s × 10^k (k entier, positif ou négatif), forme canonique */
function convShift(s, k) {
  const { I, F } = convSplit(s); let ds = I + F, pt = I.length + k;
  if (pt > ds.length) ds = ds.padEnd(pt, '0');
  if (pt < 1) { ds = '0'.repeat(1 - pt) + ds; pt = 1; }
  const i = ds.slice(0, pt).replace(/^0+(?=\d)/, ''), f = ds.slice(pt).replace(/0+$/, '');
  return f ? i + ',' + f : i;
}

/* ---------- Géométrie du tableau ---------- */
/* Valide la question et calcule ses colonnes. Lève RangeError si elle est mal formée. */
function convGeom(ex) {
  if (!ex || typeof ex !== 'object' || !ex.from || typeof ex.from !== 'object' || !ex.to || typeof ex.to !== 'object') throw new RangeError('Question de conversion mal formée');
  if (typeof ex.family !== 'string' || !Object.prototype.hasOwnProperty.call(CONV_COLS, ex.family)) throw new RangeError('Famille inconnue : ' + String(ex.family));
  const U = CONV_COLS[ex.family], rf = convRank(ex.family, ex.from.unit), rt = convRank(ex.family, ex.to.unit);
  if (rf < 0 || rt < 0) throw new RangeError('Unité inconnue pour cette famille');
  if (rf === rt) throw new RangeError(ex.from.unit === ex.to.unit ? 'Unités identiques' : 'Deux unités de la même colonne : ' + ex.from.unit + ', ' + ex.to.unit);
  if (CONV_SKIP.includes(ex.from.unit) || CONV_SKIP.includes(ex.to.unit)) throw new RangeError('Unité non utilisée au lot 1 : ' + CONV_SKIP.join());
  if (!convIsValue(ex.from.value)) throw new RangeError('Valeur non canonique : ' + String(ex.from.value));
  const { I, F } = convSplit(ex.from.value), left = rf - (I.length - 1), right = rf + F.length;
  if (left < 0 || right > U.length - 1) throw new RangeError('Le nombre ne tient pas dans le tableau');
  const pad = ex.pad;
  if (!pad || typeof pad !== 'object' || !Number.isInteger(pad.left) || pad.left < 0 || pad.left > CONV_PAD.left || !Number.isInteger(pad.right) || pad.right < 0 || pad.right > CONV_PAD.right) throw new RangeError('Colonnes supplémentaires invalides');
  /* Fenêtre affichée = colonnes de placement [blo, bhi] + `pad.left` colonnes vides à gauche et `pad.right` à droite, quand elles existent dans la famille ;
     si la largeur dépasse CONV_MAXWIN, les colonnes de droite sont retirées d'abord, puis celles de gauche. */
  const blo = Math.min(left, rt), bhi = Math.max(right, rt);
  let eL = Math.min(pad.left, blo), eR = Math.min(pad.right, U.length - 1 - bhi);
  while (bhi - blo + 1 + eL + eR > CONV_MAXWIN && eL + eR > 0) { if (eR > 0) eR--; else eL--; }
  const lo = blo - eL, hi = bhi + eR;
  return { U, rf, rt, I, F, left, right, blo, bhi, baseCols: bhi - blo + 1, lo, hi, cols: hi - lo + 1, s: Math.abs(rt - rf), down: rt > rf, res: convShift(ex.from.value, rt - rf) };
}

/* ---------- Énoncés ---------- */
function convMake(p, family, value, from, to, pad) { // from, to : rang d'une unité des familles du lot 1, ou nom d'unité
  const nm = x => typeof x === 'number' ? CONV_UNITS[family][x] : x, ex = { p, family, from: { value, unit: nm(from) }, to: { unit: nm(to) }, digits: 0, cols: 0, pad: { left: pad.left, right: pad.right } }, g = convGeom(ex);
  ex.digits = g.I.length + g.F.length; ex.cols = g.cols;
  return ex;
}
/* l'énoncé respecte-t-il son palier ? */
function convOk(ex) {
  let g; try { g = convGeom(ex); } catch (e) { return false; }
  const p = ex.p, { I, F, s, down, res } = g;
  if (!Number.isInteger(p) || p < 1 || p > CONV_LIVEP || ex.digits !== I.length + F.length || ex.cols !== g.cols) return false;
  if (res.replace(',', '').length > CONV_MAXDIGITS || g.baseCols > CONV_MAXCOLS || g.cols < CONV_MINCOLS) return false;
  if (p >= 4) { // palier 4 = aires, palier 5 = volumes (au moins une unité de volume) ; entier descendant, entier montant à résultat décimal, ou décimal
    const dec4 = F.length > 0;
    return ex.family === (p === 4 ? 'area' : 'volume') && s >= 1 && s <= 6 && (p === 4 || CONV_CUBIC.includes(ex.from.unit) || CONV_CUBIC.includes(ex.to.unit))
      && ((!dec4 && down && I.length <= 3) || (!dec4 && !down && res.includes(',') && I.length <= 4) || (dec4 && F.length <= 3 && I.length <= 2));
  }
  if (!CONV_FAMILIES.includes(ex.family)) return false;
  const dec = F.length > 0, resDec = res.includes(',');
  if (p < 3) {
    if ((p === 1) !== (ex.family === 'length') || dec || I.length > 3 || s < 1 || s > 3) return false;
    if (s === 3 && I.length > 2) return false; // écart de 3 rangs : valeur de 1 à 99
    return down || (s <= 2 && !resDec);        // sens montant : seulement si le résultat reste entier
  }
  if (s < 1 || s > 4) return false;
  return (dec && F.length <= 3 && I.length <= 2) || (!dec && !down && resDec && I.length <= 4);
}

/* Construit un énoncé du palier p, sans filtre : chaque borne est calculée pour que le nombre tienne dans le tableau. Renvoie null si le tirage est impossible. */
function convDraw(rng, p) {
  if (p >= 4) return convDrawGeo(rng, p);
  const family = p === 1 ? 'length' : p === 2 ? ['mass', 'capacity'][convInt(rng, 0, 1)] : CONV_FAMILIES[convInt(rng, 0, 2)];
  const U = CONV_UNITS[family], last = U.length - 1, okU = r => r >= 0 && r <= last && !CONV_SKIP.includes(U[r]);
  const pick = list => list.length ? list[convInt(rng, 0, list.length - 1)] : -1;
  const down = s => pick(convRange(0, last - s).filter(r => okU(r) && okU(r + s)));  // départ d'une conversion descendante (vers l'unité plus petite)
  const up = s => pick(convRange(s, last).filter(r => okU(r) && okU(r - s)));        // départ d'une conversion montante
  let rf, rt, value;
  if (p < 3) {
    const s = convInt(rng, 1, 3), desc = s === 3 || convInt(rng, 1, 4) <= 3;
    if (desc) { rf = down(s); if (rf < 0) return null; rt = rf + s; value = convDigits(rng, convInt(rng, 1, Math.min(s === 3 ? 2 : 3, rf + 1))); }
    else { // montant : la valeur est un multiple de 10^s (résultat entier)
      rf = up(s); if (rf < 0) return null; rt = rf - s;
      value = convDigits(rng, convInt(rng, 1, Math.min(3, rf + 1) - s)) + '0'.repeat(s);
    }
  } else {
    const k = convInt(rng, 1, 10), kind = k <= 4 ? 'dd' : k <= 7 ? 'au' : 'da', s = convInt(rng, 1, 4);
    if (kind === 'au') { // entier, sens montant : le résultat est décimal
      rf = up(s); if (rf < 0) return null; rt = rf - s;
      value = convDigits(rng, convInt(rng, 1, Math.min(4, rf + 1)));
    } else { // décimal, sens descendant (dd) ou montant (da)
      rf = kind === 'dd' ? down(s) : up(s); if (rf < 0 || last - rf < 1) return null; rt = kind === 'dd' ? rf + s : rf - s;
      const ni = convInt(rng, 1, Math.min(2, rf + 1)), d = convInt(rng, 1, Math.min(3, last - rf));
      value = (ni === 1 ? String(convInt(rng, 0, 9)) : convDigits(rng, 2)) + ',' + convFrac(rng, d);
    }
  }
  const pad = { left: convInt(rng, 0, CONV_PAD.left), right: convInt(rng, 0, CONV_PAD.right) }; // indépendant du résultat : ne dit rien de la bonne frontière
  const mk = pd => { try { return convMake(p, family, value, rf, rt, pd); } catch (e) { return null; } };
  let ex = mk(pad);
  if (ex && ex.cols < CONV_MINCOLS) { // tableau trop étroit pour que le choix de la colonne du premier chiffre se devine au plus 1 fois sur 3 : on ajoute des colonnes vides
    for (const pd of [{ left: pad.left, right: Math.max(pad.right, 1) }, { left: 1, right: pad.right }, { left: 1, right: Math.max(pad.right, 1) }, { left: 1, right: CONV_PAD.right }]) { const e2 = mk(pd); if (e2 && e2.cols >= CONV_MINCOLS) { ex = e2; break; } }
  }
  if (ex) { // la frontière ne doit pas se deviner par la position : « virgule tout à droite du tableau » est sur-représentée (sens descendant), on en écarte une partie
    const g = convGeom(ex);
    if (g.hi === g.rt && convInt(rng, 0, 99) < 30) return null;
  }
  return ex;
}

/* Paliers 4 (aires) et 5 (volumes) : tire une paire d'unités de colonnes différentes (de 1 à 6 colonnes d'écart ; à 5 ou 6 colonnes d'écart, des valeurs « 0,025 → 25 000 » ou « 4 500 → 0,0045 » dont le résultat tient en 5 chiffres), puis une valeur du type voulu.
   Au palier 5, au moins une des deux unités est un volume : les litres se convertissent en passant par les colonnes (1 L = 1 dm³, 1 mL = 1 cm³). */
function convDrawGeo(rng, p) {
  const family = p === 4 ? 'area' : 'volume', last = CONV_COLS[family].length - 1, R = CONV_RANK[family];
  const names = Object.keys(R), w = convInt(rng, 1, 10), kind = w <= 2 ? 'whole-down' : w <= 5 ? 'dec-down' : w <= 8 ? 'whole-up' : 'dec-up', down = kind.endsWith('down');
  const pairs = [];
  for (const a of names) for (const b of names) {
    const d = R[b] - R[a];
    if (down ? d < 1 || d > 6 : d > -1 || d < -6) continue;
    if (p === 5 && !CONV_CUBIC.includes(a) && !CONV_CUBIC.includes(b)) continue;
    pairs.push([a, b]);
  }
  if (!pairs.length) return null;
  const [from, to] = pairs[convInt(rng, 0, pairs.length - 1)], rf = R[from], s = Math.abs(R[to] - rf);
  let value;
  if (s >= 5) { // grands écarts (km² ↔ m², m² ↔ mm², m³ ↔ cm³ …) : seules des valeurs « creuses » donnent un résultat de 5 chiffres au plus
    const sg = n => String(convInt(rng, 1, 9)) + (n > 1 ? String(convInt(rng, 1, 9)) : ''); // n chiffres significatifs, jamais de zéro final
    if (down) { // 0,025 m³ = 25 000 cm³ : zéros de tête après la virgule
      const z = convInt(rng, Math.max(0, s - 5), 2), sl = convInt(rng, 1, Math.max(1, 3 - z)), d = z + sl;
      if (last - rf < d) return null;
      value = '0,' + '0'.repeat(z) + sg(sl);
    } else { // 4 500 mm² = 0,0045 m² : un ou deux chiffres suivis de zéros
      const sl = convInt(rng, 1, 2), lo = s - 4 + sl, hi = Math.min(4, rf + 1);
      if (lo > hi) return null;
      const t = sg(sl); value = t + '0'.repeat(convInt(rng, lo, hi) - t.length);
    }
  } else if (kind === 'whole-down') value = convDigits(rng, convInt(rng, 1, Math.min(3, rf + 1, CONV_MAXDIGITS - s)));
  else if (kind === 'whole-up') value = convDigits(rng, convInt(rng, 1, Math.min(4, rf + 1)));
  else {
    if (last - rf < 1) return null;
    const ni = convInt(rng, 1, Math.min(down && s > 3 ? 1 : 2, rf + 1)), d = convInt(rng, 1, Math.min(3, last - rf, down ? 3 : Math.max(1, CONV_MAXDIGITS - 1 - s)));
    value = (ni === 1 ? String(convInt(rng, 0, 9)) : convDigits(rng, 2)) + ',' + convFrac(rng, d);
  }
  const mx = CONV_PAD, pad = { left: convInt(rng, 0, mx.left), right: convInt(rng, 0, mx.right) }; // indépendant du résultat
  const mk = pd => { try { return convMake(p, family, value, from, to, pd); } catch (e) { return null; } };
  let ex = mk(pad);
  if (ex && ex.cols < CONV_MINCOLS) { // tableau trop étroit : on ajoute des colonnes vides (la frontière garde au moins 4 positions)
    for (const pd of [{ left: pad.left, right: Math.max(pad.right, 1) }, { left: 1, right: pad.right }, { left: 1, right: Math.max(pad.right, 1) }, { left: 1, right: CONV_PAD.right }]) { const e2 = mk(pd); if (e2 && e2.cols >= CONV_MINCOLS) { ex = e2; break; } }
  }
  return ex;
}

/* Replis déterministes (jamais tirés au hasard) si 50 essais n'ont rien donné. */
const CONV_FALLBACK = { 1: ['length', '45', 3, 5], 2: ['capacity', '36', 2, 4], 3: ['length', '450', 5, 3], 4: ['area', '45', 'm²', 'dm²'], 5: ['volume', '2,5', 'L', 'cm³'] };
function convFallback(p) {
  if (!Number.isInteger(p) || p < 1 || p > CONV_LIVEP) throw new RangeError('Palier hors 1..' + CONV_LIVEP + ' : ' + p);
  const f = CONV_FALLBACK[p]; return convMake(p, f[0], f[1], f[2], f[3], { left: 1, right: 1 });
}

function genConv(p, rng = Math.random) {
  if (!Number.isInteger(p) || p < 1 || p > CONV_LIVEP) throw new RangeError('Palier hors 1..' + CONV_LIVEP + ' : ' + p);
  for (let essai = 0; essai < 50; essai++) { const ex = convDraw(rng, p); if (ex && convOk(ex)) return ex; }
  return convFallback(p);
}

/* ---------- Grille attendue ---------- */
/* compare deux décimaux canoniques (chaînes) : −1, 0 ou 1 */
function convCmp(a, b) {
  const x = convSplit(a), y = convSplit(b);
  if (x.I.length !== y.I.length) return x.I.length < y.I.length ? -1 : 1;
  const n = Math.max(x.F.length, y.F.length), sa = x.I + x.F.padEnd(n, '0'), sb = y.I + y.F.padEnd(n, '0');
  return sa === sb ? 0 : sa < sb ? -1 : 1;
}

/* Diagnostics : pour un chiffre faux `t`, le code d'erreur typique, ou 'generic'. Une même valeur ne porte jamais deux codes (le premier de la liste l'emporte). */
function convAlt(expected, classify) {
  const alt = {};
  for (let d = 0; d <= 9; d++) { const t = String(d); if (t === expected) continue; const code = classify(t); if (code !== 'generic') (alt[code] = alt[code] || []).push(t); }
  return alt;
}

function solveConv(ex) {
  const g = convGeom(ex), U = g.U, { I, F, rf, rt, left, right, bhi, lo, hi, res } = g, v = ex.from.value, fam = ex.family;
  const dAt = o => o <= 0 ? (I.length - 1 + o >= 0 ? I[I.length - 1 + o] : '0') : (o <= F.length ? F[o - 1] : '0'); // chiffre à `o` colonnes de l'unité de départ (0 hors du nombre)
  const cols = []; for (let r = lo; r <= hi; r++) cols.push(convView(U[r]));
  const own = I + F;
  /* 1. Placer : du chiffre le plus fort jusqu'à la colonne de l'unité d'arrivée (au moins jusqu'au dernier chiffre du nombre) ; les colonnes ajoutées à gauche et à droite restent vides, non demandées */
  const place = [], order = []; // ordre de saisie : unités, puis vers la gauche (chiffres, puis 0 de tête), puis vers la droite (décimales, puis 0 de complément)
  const blo = Math.min(left, rt);
  for (let r = rf; r >= blo; r--) order.push(r);
  for (let r = rf + 1; r <= bhi; r++) order.push(r);
  order.forEach((r, i) => {
    const o = r - rf, e = dAt(o);
    place.push({ id: 'p' + i, kind: 'place', col: r - lo, expected: e, alt: convAlt(e, t => i === 0 ? (own.includes(t) ? 'units-first' : 'generic') : t === '0' ? 'zero-forgot' : (t === dAt(o - 1) || t === dAt(o + 1)) ? 'shift-column' : own.includes(t) ? 'wrong-digit' : e === '0' ? 'zero-forgot' : 'generic') });
  });
  /* contrôle : lire les colonnes donne bien le résultat décimal exact (la virgule est à droite de la colonne d'arrivée) */
  let ip = ''; for (let r = left; r <= rt; r++) ip += dAt(r - rf);
  ip = ip.replace(/^0+(?=\d)/, '') || '0';
  let fp = ''; for (let r = rt + 1; r <= right; r++) fp += dAt(r - rf);
  fp = fp.replace(/0+$/, '');
  if ((fp ? ip + ',' + fp : ip) !== res) throw new Error('Conversion : grille incohérente');
  /* 2. Frontière de la virgule : toutes les frontières du tableau. Code d'une mauvaise frontière : déduit de la valeur que l'élève lirait avec elle. */
  const slots = cols.length + 1, after = rt - lo + 1, up = convShift(res, 1), dn = convShift(res, -1), startUp = convCmp(res, v) > 0;
  const frontAlt = {};
  /* Aires et volumes : « une seule colonne par unité » = la colonne atteinte en ne comptant qu'un rang par unité de surface (2 colonnes) ou de volume (3 colonnes), seulement si l'écart est un nombre entier d'unités ;
     « 1 L = 1 m³ » = arrivée en litres depuis des m³ ou des cm³ : la frontière qui suit la colonne des unités du m³. Ces deux codes passent avant « unit-confused » et « comma ». */
  const gsz = fam === 'area' ? 2 : fam === 'volume' ? 3 : 0, oneCol = gsz && g.s % gsz === 0 ? rf + (g.down ? 1 : -1) * (g.s / gsz) : NaN; // NaN : jamais égal à une colonne
  const volCol = fam === 'volume' && ex.to.unit === 'L' && (ex.from.unit === 'm³' || ex.from.unit === 'cm³') ? convRank('volume', 'm³') : NaN;
  for (let f = 0; f < slots; f++) {
    if (f === after) continue;
    const comp = convShift(v, lo + f - 1 - rf); // le nombre lu si l'unité était la colonne à gauche de la frontière f
    const code = lo + f - 1 === volCol ? 'volume-capacity' : comp === v ? 'unit-confused' : lo + f - 1 === oneCol ? 'one-rank-per-unit' : (comp === up || comp === dn) ? 'comma' : (convCmp(comp, v) > 0) !== startUp ? 'reversed-direction' : 'comma';
    (frontAlt[code] = frontAlt[code] || []).push(String(f));
  }
  const frontier = { id: 'frontier', kind: 'frontier', expected: String(after), alt: frontAlt, slots, after };
  /* 3. Lire : les chiffres du résultat canonique. Une lecture fautive complète (sens inverse, nombre de départ, bonne valeur décalée d'un rang) n'étiquette
     un chiffre que si les chiffres déjà posés suivent cette lecture et que ce chiffre est le premier à s'écarter de la bonne. */
  const D = res.replace(',', ''), dg = x => x.replace(',', '');
  const wrong = [['reversed-direction', dg(convShift(v, rf - rt))], ['unit-confused', dg(v)], ['shift-column', dg(up)], ['shift-column', dg(dn)]];
  const read = [...D].map((e, k) => ({ id: 'r' + k, kind: 'read', expected: e, alt: convAlt(e, t => {
    for (const [code, W] of wrong) if (W.slice(0, k) === D.slice(0, k) && W[k] === t) return code;
    return D.includes(t) ? 'wrong-digit' : (t === '0' || e === '0') ? 'zero-forgot' : 'generic';
  }) }));
  return {
    family: ex.family, cols, fromCol: rf - lo, toCol: rt - lo, place, frontier, read, intLen: res.includes(',') ? res.indexOf(',') : res.length, answer: res,
    explain: 'De ' + ex.from.unit + ' à ' + ex.to.unit + (gsz ? ' (chaque unité de ' + (fam === 'area' ? 'surface' : 'volume') + ' occupe ' + gsz + ' colonnes)' : '') + ', on se déplace de ' + g.s + ' colonne' + (g.s > 1 ? 's' : '') + ' vers la ' + (g.down ? 'droite' : 'gauche')
      + ' : la virgule se place juste après la colonne ' + (gsz ? (U[rt].aliases && U[rt].aliases.includes(ex.to.unit) ? ex.to.unit : 'u de ' + U[rt].unit) : U[rt].unit) + ', et on lit le nombre à partir de là.'
  };
}

/* ---------- Déroulé d'un exercice et diagnostics ---------- */
/* Messages nommés : jamais la bonne valeur (ni aucun chiffre, ni aucun nombre en lettres). */
const CONV_MSG = {
  'shift-column': 'Ce chiffre est celui de la colonne voisine : vérifie dans quelle colonne tu le lis ou le places.',
  'units-first': 'Commence par le chiffre des unités, celui qui précède la virgule ; sans virgule, c’est le dernier chiffre du nombre.',
  'zero-forgot': 'Vérifie les colonnes vides : celles que le nombre ne remplit pas se complètent, celles qu’il remplit gardent leur chiffre.',
  'wrong-digit': 'Ce chiffre fait partie du nombre, mais pas de cette colonne : relis le tableau de gauche à droite.',
  'unit-confused': 'Tu es resté dans l’unité de départ : repère bien la colonne de l’unité d’arrivée.',
  'comma': 'Ta virgule n’est pas au bon endroit : relis l’unité demandée dans l’énoncé et repère sa colonne dans le tableau.',
  'reversed-direction': 'Vérifie le sens de la conversion : vers l’unité plus petite le nombre grandit, vers l’unité plus grande il diminue.',
  'one-rank-per-unit': 'Chaque unité de surface ou de volume occupe plusieurs colonnes : compte toutes les colonnes qui séparent l’unité de départ et l’unité d’arrivée.',
  'volume-capacity': 'Le litre n’est pas le mètre cube : repère où se trouve le litre dans le tableau, parmi les colonnes du décimètre cube.',
  'too-few': 'Il manque encore des chiffres : relis le tableau jusqu’au bout avant de terminer.',
  'trailing-zero': 'Ce chiffre est à la fin, après la virgule : il ne change pas le nombre, on ne l’écrit pas. Appuie sur Terminé.',
  'too-many': 'Il n’y a plus de chiffre à lire : appuie sur Terminé.',
  'comma-early': 'La virgule vient après les chiffres entiers : lis d’abord ces chiffres, de gauche à droite.',
  'comma-twice': 'La virgule est déjà posée : continue avec les chiffres qui suivent.',
  'comma-missing': 'Il manque la virgule : après les chiffres entiers, pose-la avec la touche « , » avant de lire la suite.',
  'trailing-comma': 'Il n’y a pas de virgule à poser ici : tous les chiffres sont lus, appuie sur Terminé.',
  'generic': 'Revérifie ce chiffre en relisant le tableau.'
};

/* clé de `cell.alt` dont la liste contient `typed`, sinon 'generic' */
function convDiagnose(cell, typed) {
  const alt = (cell && cell.alt) || {}, v = String(typed);
  for (const k of Object.keys(alt)) if (alt[k].some(x => String(x) === v)) return k;
  return 'generic';
}

/* Run (contrat complet en tête de fichier). Deux essais par case ; au second échec la valeur est révélée. `active()`, les `cell` des résultats et `layout`
   sont NEUTRES : ni `expected`, ni `alt`, ni nombre de chiffres du résultat. */
function createConvRun(ex) {
  const grid = solveConv(ex), n = grid.read.length, errors = [], flagged = new Set(), tries = {}, st = {};
  let phase = 'place', idx = 0, k = 0, commaAt = -1; // phase : place → frontier → read → done ; commaAt : nombre de chiffres lus quand l'élève a posé la virgule (−1 : pas posée)
  const hasComma = grid.intLen < n, sideOf = i => commaAt >= 0 && i >= commaAt ? 'right' : 'left'; // le côté ne vient QUE de la virgule posée par l'élève : jamais de la longueur du résultat
  const view = c => c.kind === 'frontier' ? { id: 'frontier', kind: 'frontier', slots: c.slots } : c.kind === 'place' ? { id: c.id, kind: 'place', col: c.col } : { id: c.id, kind: 'read', side: sideOf(Number(c.id.slice(1))) };
  const mark = (c, status, value) => { st[c.id] = { status, value }; };
  const flag = (id, code) => { const key = id === 'finish' ? id + ':' + code : id; if (!flagged.has(key)) { flagged.add(key); errors.push({ cellId: id, code }); } }; // une erreur par case ; par code pour « Terminé »
  const refuse = code => { flag('finish', code); return { status: 'refused', code, msg: CONV_MSG[code] }; };
  const attempt = (c, typed, code, advance) => {
    if (typed === c.expected) { mark(c, 'ok', typed); advance(); return { status: 'ok', cell: view(c) }; }
    flag(c.id, code);
    tries[c.id] = (tries[c.id] || 0) + 1;
    const msg = CONV_MSG[code] || CONV_MSG.generic;
    if (tries[c.id] >= 2) { mark(c, 'revealed', c.expected); advance(); return { status: 'revealed', code, msg, explain: grid.explain, cell: view(c) }; }
    mark(c, 'wrong', typed);
    return { status: 'wrong', code, msg, cell: view(c) };
  };
  const run = {
    layout: { family: grid.family, cols: grid.cols.map(convView), fromCol: grid.fromCol, toCol: grid.toCol, place: grid.place.map(c => ({ id: c.id, col: c.col })) },
    active: () => phase === 'place' ? view(grid.place[idx]) : phase === 'frontier' ? view(grid.frontier) : phase === 'read' ? (k < n ? view(grid.read[k]) : { id: 'r' + k, kind: 'read', side: sideOf(k) }) : null,
    done: () => phase === 'done',
    state: id => { const s = Object.prototype.hasOwnProperty.call(st, id) ? st[id] : null; return s ? { status: s.status, value: s.value } : { status: 'pending', value: '' }; },
    type(digit) {
      if (typeof digit !== 'string' || !/^\d$/.test(digit)) return { status: 'ignored' };
      if (phase === 'place') { const c = grid.place[idx]; return attempt(c, digit, convDiagnose(c, digit), () => { idx++; if (idx >= grid.place.length) phase = 'frontier'; }); }
      if (phase !== 'read') return { status: 'ignored' };
      if (hasComma && commaAt < 0 && k === grid.intLen) { // la virgule est due : un chiffre ici est une erreur comptée sur la case virgule (essais comme un chiffre)
        const c = { id: 'comma' }; flag('comma', 'comma-missing'); tries.comma = (tries.comma || 0) + 1;
        const msg = CONV_MSG['comma-missing'];
        if (tries.comma >= 2) { commaAt = k; mark(c, 'revealed', ','); return { status: 'revealed', code: 'comma-missing', msg, explain: grid.explain, cell: { id: 'comma', kind: 'comma' } }; }
        mark(c, 'wrong', digit); return { status: 'wrong', code: 'comma-missing', msg, cell: { id: 'comma', kind: 'comma' } };
      }
      if (k >= n) return digit === '0' ? { status: 'refused', code: 'trailing-zero', msg: CONV_MSG['trailing-zero'] } : refuse('too-many'); // un 0 tapé après le dernier chiffre est un zéro inutile (le tableau peut en montrer, 7,00) : refusé, jamais compté
      const c = grid.read[k]; return attempt(c, digit, convDiagnose(c, digit), () => { k++; });
    },
    typeComma() {
      if (phase !== 'read') return { status: 'ignored' };
      if (k >= n) return { status: 'refused', code: 'trailing-comma', msg: CONV_MSG['trailing-comma'] }; // virgule superflue (résultat entier lu, ou dernier décimal posé) : jamais comptée, rien d'enregistré
      if (hasComma && commaAt < 0 && k === grid.intLen) { commaAt = k; mark({ id: 'comma' }, 'ok', ','); return { status: 'ok', cell: { id: 'comma', kind: 'comma' } }; }
      const c = grid.read[k]; return attempt(c, ',', commaAt >= 0 ? 'comma-twice' : 'comma-early', () => { k++; }); // trop tôt ou doublon : un chiffre faux (la case en attente garde la virgule fausse, 2e échec : le chiffre est révélé)
    },
    typeFrontier(i) {
      if (phase !== 'frontier' || !Number.isInteger(i) || i < 0 || i >= grid.frontier.slots) return { status: 'ignored' };
      return attempt(grid.frontier, String(i), convDiagnose(grid.frontier, i), () => { phase = 'read'; });
    },
    finish() {
      if (phase !== 'read') return { status: 'ignored' };
      if (k < n) return refuse('too-few');
      phase = 'done'; return { status: 'done' };
    },
    answer: () => phase === 'done' ? grid.answer : null,
    result: () => ({ ok: phase === 'done' && errors.length === 0, errors: errors.map(e => ({ cellId: e.cellId, code: e.code })) })
  };
  return run;
}

/* ---------- État : paliers et séries (seule section qui lit `db`) ----------
   db.activity.conv = { p, r, done, m? } : UNE seule progression (pas une famille par clé comme calc/geo) ; absent ou {} = { p: 1, r: [], done: 0 }.
   Mêmes règles que calcState/calcFinish : série de CONV_SERIES, passage à CONV_PASS, r ≤ CONV_MAXR (normalisé dans migrate, fusionné dans applyBackup via core.js).
   `m` (maîtrisé) n'existe qu'à p === CONV_MAXP : une série réussie au palier 5 (aires et volumes, lot 2) le pose.
   PLAFOND : quand la série du palier courant est réussie et que ce palier est CONV_LIVEP (ou plus), p ne monte pas (il n'y a pas de palier suivant jouable) : series = 'passed', r repart à zéro,
   p reste CONV_LIVEP, l'enfant n'est jamais bloqué sur un palier inexistant. Depuis le lot 2, CONV_LIVEP = CONV_MAXP = 5 : le plafond coïncide avec la maîtrise (au lot 1, il valait 3 : « palier 3 validé »).
   `t: { p, r }` (facultatif, 3.44.3) = série d'essai libre en cours à un palier p > p débloqué ; réussie, elle débloque ce palier (voir convFinish et core.js, normTrial/trialStep).
   Un p > CONV_LIVEP serait lu tel quel (rien ne se perd) et tous les paliers jouables seraient alors des rejeux. Une sauvegarde au palier 4 ou 5 ouverte sur un appareil 3.45 (CONV_LIVEP = 3) est lue ainsi : p intact, affichage plafonné à 3, `beyond`. */
function convState() {
  const c = db.activity && db.activity.conv;
  if (!c || typeof c !== 'object' || Array.isArray(c)) return { p: 1, r: [], done: 0, mastered: false };
  const p = Number.isInteger(c.p) ? Math.min(CONV_MAXP, Math.max(1, c.p)) : 1, t = normTrial(c, p, CONV_MAXP, CONV_MAXR);
  const st = { p, r: Array.isArray(c.r) ? c.r.filter(x => x === 0 || x === 1).slice(0, CONV_MAXR) : [], done: Number.isInteger(c.done) && c.done > 0 ? c.done : 0, mastered: p === CONV_MAXP && c.m === true };
  if (t) st.t = t; // essai libre en cours { p, r } (p > palier débloqué) ; absent sinon
  return st;
}
/* Un exercice terminé au palier `p` (ok = réussi sans aucune case fausse). Tout palier 1..CONV_LIVEP est jouable : au-dessus du palier débloqué, c'est un « essai libre ».
   Retourne { series, p, r, t } avec p/r après coup ; t = résultats de la série d'essai libre au palier joué (vide hors essai libre ou une fois la série finie) ;
   series : 'continue' | 'passed' | 'failed' (une série réussie au palier 5 pose `m` : series reste 'passed').
   Essai libre (p > palier débloqué) : le résultat s'ajoute à t ; série d'essai de CONV_SERIES réussie (≥ CONV_PASS) : series 'passed', palier p validé → min(p + 1, CONV_LIVEP) débloqué (plafond), r repart à [] ;
   ratée : 'failed', t supprimé, rien d'autre ne change ; en cours : 'continue'. Rejouer un palier plus bas ne touche ni r, ni p, ni t. */
function convFinish(p, ok) {
  if (!Number.isInteger(p) || p < 1 || p > CONV_LIVEP) throw new RangeError('Palier hors 1..' + CONV_LIVEP + ' : ' + p);
  const cur = convState();
  ok = !!ok;
  onQuizAnswered(ok); markActivity(); // XP quizOk si réussi ; l'effort compte pour l'objectif du jour et la série (une seule fois par appel)
  const next = { p: cur.p, r: cur.r.slice(), done: cur.done + 1 };
  if (cur.mastered) next.m = true;
  if (cur.t) next.t = { p: cur.t.p, r: cur.t.r.slice() };
  let series = 'continue';
  if (p === cur.p) {
    next.r.push(ok ? 1 : 0);
    if (next.r.length >= CONV_SERIES) {
      const good = next.r.reduce((a, b) => a + b, 0);
      next.r = [];
      if (good >= CONV_PASS) { series = 'passed'; if (cur.p >= CONV_MAXP) next.m = true; else if (cur.p < CONV_LIVEP) next.p = cur.p + 1; /* sinon : plafond, p reste */ } else series = 'failed';
    }
  } else if (p > cur.p) { // essai libre (p ≤ CONV_LIVEP, vérifié plus haut) : la série d'essai réussie débloque ce palier, dans la limite du plafond
    series = trialStep(cur, next, p, ok, CONV_SERIES, CONV_PASS);
    if (series === 'passed') { next.r = []; next.p = Math.min(p + 1, CONV_LIVEP); }
  } // palier plus bas (rejeu) : la série, le palier, `m` et `t` ne bougent pas, seul `done` avance
  if (next.t && next.t.p <= next.p) delete next.t; // essai devenu sans objet (palier désormais débloqué)
  db.activity.conv = next;
  save();
  return { series, p: next.p, r: next.r.slice(), t: next.t && next.t.p === p ? next.t.r.slice() : [] };
}
/* Lecture d'un état pour l'écran (hub, tuile) : ne réécrit jamais le p stocké. Un p > CONV_LIVEP (impossible depuis le lot 2 : CONV_LIVEP = CONV_MAXP = 5, mais la garde reste) :
   on l'affiche plafonné à CONV_LIVEP, `beyond` vrai, et la série n/5 (qui appartient à un autre palier) masquée ; tous les paliers jouables sont alors des rejeux.
   `st` = un état comme celui de convState() ; tout autre argument (absent, null, non objet) donne l'état courant. */
function convShown(st) {
  const s = st && typeof st === 'object' && !Array.isArray(st) ? st : convState();
  const p = Number.isInteger(s.p) ? Math.min(CONV_MAXP, Math.max(1, s.p)) : 1, beyond = p > CONV_LIVEP;
  return { p: Math.min(p, CONV_LIVEP), beyond, r: beyond || !Array.isArray(s.r) ? [] : s.r.filter(x => x === 0 || x === 1).slice(0, CONV_MAXR), mastered: p === CONV_MAXP && s.mastered === true, done: Number.isInteger(s.done) && s.done > 0 ? s.done : 0 };
}
