/* Révizio — atelier de grammaire : le moteur. Fonctions pures (aucun accès à l'écran ni au stockage), `rng` injecté (défaut Math.random). Données : gramlex.js (lire son en-tête).
   Partie 1 (lot 1, tâche 2) : assembleur et générateur de phrases annotées, famille Analyser (`ana`), paliers 1 à 3. Partie 2 (run, diagnostics, état) : en bas, réservée à la tâche 3.

   CONTRAT
   genGram(fam, p, rng = Math.random, avoid = '') → Sentence. fam = 'ana' seulement, p ∈ {1, 2, 3} (entier) ; sinon RangeError.
     Gabarit tiré uniformément dans GRAM_GABS[p] ; cible : P1 'verb', P2 'subj', P3 l'une ou l'autre (une chance sur deux).
   gramGenerate(p, gab, target, rng, avoid) → Sentence, gabarit et cible imposés (RangeError si le couple n'existe pas à ce palier) ; sert à genGram et aux sondes de tests/t94.js.
   Sentence = { fam:'ana', p, gab, key, tense, text, tokens:[{ id, w, glue, nature }], groups:{ subj:[ids], verb:[ids], cplts:[[ids]…] }, target:'verb'|'subj' }
   - tokens : les MOTS de la phrase, dans l'ordre, SANS ponctuation ; id = entier (indice du mot) ; w garde la majuscule du premier mot ; glue = pas d'espace avant
     (vrai exactement pour le mot qui suit une élision : « L’ » + « arbre ») ; nature ∈ det, nom, adj, verbe, pron, adv, prep, 'prep+det' (au, aux, du, des contractés), conj.
   - text = mots joints (une espace, sauf glue) + « . ». Jamais de virgule : un complément en tête n'en porte pas (« Dans la cour le chat dort. »), comme l'inversion
     (« Dans la cour jouent les enfants. ») : la ponctuation ne trahit pas la place du sujet.
   - groups.subj : groupe sujet COMPLET (déterminant, adjectifs, complément du nom « de mon voisin », sujets coordonnés avec « et ») ou pronom seul ; jamais un complément du verbe.
     groups.verb : [verbe] ou, au passé composé, [auxiliaire, participe] (un adverbe ou « pas » peut se trouver entre les deux). groups.cplts : un groupe par complément, dans l'ordre
     de la phrase (COD nominal, pronom COD, attribut, CC de lieu, CC de temps). Hors de tout groupe : ne, n’, pas, souvent, toujours, déjà, encore.
   - tense ∈ present (P1, P2), present | imparfait | futur | pc (P3). key = 'ana|p|gab|cible|verbe|texte' (unique par phrase et gabarit).
     avoid = key de la question précédente : jamais la même phrase, ni le même gabarit avec le même verbe (« jamais deux fois le même gabarit + lexique à la suite »).
   gramAssemble(parts) → tokens [{ id, w, glue, nature (, grp) }] ; parts = [{ w, nature, h?, grp? }] en formes de base (le, la, les, de, à, je, ne, ma, des, ce…), `h` = champ h du nom.
     Contractions : à + le → au, à + les → aux, de + le → du, de + les → des (seulement devant un déterminant le/les, et pas si « le » s'élide : « à l’école ») ;
     élisions devant voyelle ou h muet (jamais devant h aspiré : « le hibou ») : le/la → l’, de → d’, je → j’, ne → n’ ; ce → cet ; ma/ta/sa → mon/ton/son ;
     des (article indéfini) → de devant un adjectif (« de petits chats »). Apostrophe typographique ’, mot suivant collé (glue). `grp` est recopié (contraction : celui du 1er mot).

   GABARITS (GRAM_GABS)
   P1 (verbe) et P2 (sujet), présent, une proposition : sv « Le chat dort. » ; svo « Le chat regarde la balle. » / « Le chat est content. » ; svcc « Le chat dort dans le jardin. » ;
     ccsv « Le soir le chat dort. ». Sujet : pronom (seulement si le verbe admet un sujet humain), ou GN avec 0, 1 ou 2 adjectifs (avant/après le nom).
     Variété de forme (GRAM_MODS, tirée AVANT le rejet : fréquences réelles ≈ celles-ci) : P1 « ne … pas » autour du verbe 15 %, pronom COD avant le verbe 10 % (« Il les range »),
     adverbe après le verbe ≈ 30 % (« rangent souvent leurs cahiers »), adverbe en tête 10 % (« Souvent le chat dort ») ; P2 adverbe après le verbe ou en tête ;
     P1 et P2 tirent ccsv 4 fois sur 10 (GRAM_P2CCSV). Refusés : un CC en tête suivi d'un sujet en des/de/du/d’ (« Dans la cour des écoliers… » :
     complément du nom ?), une phrase qui commence par le déterminant « De ».
   P3 (verbe ou sujet) : long « Le petit chien de mon voisin dort. » (GN + adjectif + complément du nom ; l'adjectif et le verbe s'accordent avec le nom noyau, pas avec le complément) ;
     coord « Le chat et la poule dorment. » ; sep « Le chat ne dort pas. » / « Le chat la regarde. » / « Il ne la regarde pas. » (ne et/ou pronom COD entre sujet et verbe) ;
     pc « Les filles sont tombées. » / « Le chat a souvent joué. » / « Le chien n’a pas dormi. » (participe accordé avec le sujet si l'auxiliaire est être, invariable avec avoir ;
     jamais de COD avant le verbe au passé composé) ; inv « Dans la cour jouent les enfants. » (CC de lieu en tête, verbe intransitif de GRAM_INV, sujet = GN après le verbe, en fin de phrase).
     Formes P3 : long/coord adverbe après le verbe 20 % ou en tête 10 % ; inv adverbe 30 % ; sep pronom COD 45 %, pronom + négation 20 %, négation 35 % ; pc adverbe 40 %, négation 20 %.
     inv varie : sujet avec complément du nom (« … jouaient les chiens de notre voisine »), adverbe entre verbe et sujet (« … travaillaient toujours les écoliers »).
     Temps P3 : pc pour pc, présent ou imparfait pour inv, présent, imparfait ou futur sinon. Un CC est ajouté 2 fois sur 5, placé en tête près d'une fois sur deux
     (obligatoire : CC de lieu pour aller, arriver, entrer, toujours après le verbe). long, coord : adverbe après le verbe 3 fois sur 10.
     Adverbes de fréquence (souvent, toujours, déjà, encore) : jamais avec un CC de temps (« il a souvent dormi hier soir »).

   PLAUSIBILITÉ (tout ce que l'en-tête de gramlex.js exige) : un thème par phrase (verbes '*' : tous les thèmes, sauf avoir/faire là où ils ont < 3 objets admissibles) ;
   sujet de classe ∈ sujets, hors sujetsNon (un pronom sujet vaut un humain) ; COD de classe ∈ objets, hors objetsNon, hors objetsNonAnimal si un sujet est un animal ;
   CC de lieu : thème, préposition ∈ lieux, eau (lieu d'eau seulement pour eau 'seul'|'ok' ; eau 'seul' : seulement un lieu d'eau), hors ccNon ; être n'a jamais de lieu (lieux:[]) ;
   CC de temps : thème, temps ∈ tps, hors ccNon ; tous les noms d'une phrase (sujets, complément du nom, COD, noms des CC) sont distincts ; adjectifs pris dans la classe du nom,
   hors `sauf`, jamais deux du même genre (couleur, taille, vitesse…) dans une phrase. Météo et soleil/lune : singulier défini. Possessif seulement devant ce qu'on peut avoir à soi
   (noms de parenté, animaux possédables, objets…) ; possessif du sujet et du complément du nom à la 1ʳᵉ/2ᵉ personne (mon, ton, notre, votre : jamais « de leurs grands-mères » sans
   antécédent), le même pour deux sujets coordonnés ; avoir ne prend pas de CC de lieu (« Sur la montagne tu as l’oiseau »).
   Pas d'article indéfini sous la négation (« ne mange pas une pomme »). Être + attribut : pronom je/tu/nous/vous seulement avec un adjectif invariable en genre.

   ANTI-DEVINETTE : rejet d'échantillons. Une phrase que réussit une stratégie naïve n'est gardée qu'avec la probabilité GRAM_HITKEEP ^ (poids des stratégies réussies) :
   verbe : 2ᵉ mot, mot le plus long, mot après le 1ᵉʳ déterminant, dernier mot, avant-dernier mot, mot avant le dernier dét./prép. (sinon dernier), mot avant le 2ᵉ dét./prép.
   (sinon dernier), dernier mot non précédé d'un déterminant, cascade « avant pas > avant l'adverbe > dernier mot libre » (poids 1 chacune) ; sujet : 1ᵉʳ groupe jusqu'au premier nom ou pronom, dont le cas « 1ᵉʳ mot » (poids 1,5),
   et en P3 le plus long morceau entre déterminants/prépositions/pronoms/verbes/adverbes (poids 1). tests/t94.js : sondes du brief ≤ 45 % par palier × gabarit × cible ;
   sondes fortes ≤ 55 % sur le mélange réel (P1 verbe, P3 verbe, P3 sujet).
   REPLI : après GRAM_TRIES tirages sans phrase acceptée, la première phrase valide tirée (même devinable) ; s'il n'y en a aucune (rng dégénéré), tirage déterministe
   par un générateur à graine fixe (gramLcg), puis Error (jamais atteint : tests/t94.js essaie chaque gabarit avec rng = 0, 0,999…, NaN, 1). */
'use strict';

const GRAM_GABS = Object.freeze({ 1: Object.freeze(['sv', 'svo', 'svcc', 'ccsv']), 2: Object.freeze(['sv', 'svo', 'svcc', 'ccsv']), 3: Object.freeze(['long', 'coord', 'sep', 'pc', 'inv']) });
const GRAM_ADV = Object.freeze(['souvent', 'toujours', 'déjà', 'encore']); // entre auxiliaire et participe (« ont souvent joué »)
const GRAM_ADV1 = Object.freeze(['souvent', 'toujours', 'encore']); // juste après un verbe à un temps simple (« rangent souvent leurs cahiers ») ; jamais avec un CC de temps
const GRAM_ADVI = Object.freeze(['souvent', 'parfois']); // en tête de phrase (« Souvent le chat dort dans le jardin »)
const GRAM_FREQ = Object.freeze(['souvent', 'toujours', 'déjà', 'encore', 'parfois']);
/* FORME de la phrase, tirée AVANT le rejet anti-devinette (sa fréquence réelle est donc celle-ci) : neg = ne…pas, pron = pronom COD avant le verbe, pronneg = les deux,
   advA = adverbe après le verbe (entre auxiliaire et participe au pc, entre verbe et sujet en inversion), advI = adverbe en tête ; le reste : aucune. */
const GRAM_MODS = Object.freeze({ 1: [['neg', 0.15], ['pron', 0.1], ['advA', 0.26], ['advI', 0.1]], 2: [['advA', 0.15], ['advI', 0.1]], long: [['advA', 0.2], ['advI', 0.1]],
  coord: [['advA', 0.2], ['advI', 0.1]], inv: [['advA', 0.3]], sep: [['pron', 0.45], ['pronneg', 0.2], ['neg', 0.35]], pc: [['advA', 0.4], ['neg', 0.2]] });
function gramMod(p, gab, rng) {
  let r = gramR(rng), m = 'none'; for (const [k, q] of GRAM_MODS[p < 3 ? p : gab]) { if (r < q) { m = k; break; } r -= q; }
  return gab === 'sv' && m === 'pron' ? 'none' : gab === 'ccsv' && m === 'advI' ? 'advA' : m; // pas de COD en sv ; ccsv a déjà un élément en tête
}
const GRAM_PERS1 = Object.freeze(['je', 'tu', 'nous', 'vous']); // possessif sans antécédent dans la phrase : seulement 1ʳᵉ/2ᵉ personne (« de mon voisin », jamais « de leurs grands-mères »)
const GRAM_REL = Object.freeze(['ami', 'amie', 'voisin', 'voisine', 'frere', 'soeur', 'cousin', 'cousine', 'grand-pere', 'grand-mere', 'maitre', 'maitresse']); // humains « à soi » (mon voisin)
const GRAM_INV = Object.freeze(['jouer', 'courir', 'sauter', 'dormir', 'chanter', 'pousser', 'briller', 'marcher', 'travailler']); // inversion naturelle après un lieu, sujet sans ambiguïté
/* adjectifs du même genre de sens : jamais deux dans la même phrase (« le chat noir est blanc », « le petit chat est grand ») */
const GRAM_ADJGRP = Object.freeze({ rouge: 'c', jaune: 'c', bleu: 'c', vert: 'c', noir: 'c', blanc: 'c', gris: 'c', grand: 't', petit: 't', gros: 't', rapide: 'v', lent: 'v',
  chaud: 'th', froid: 'th', calme: 'b', bruyant: 'b', content: 'h', heureux: 'h', joyeux: 'h', jeune: 'a', neuf: 'a' });
const GRAM_TRIES = 400, GRAM_HITKEEP = 0.4, GRAM_P2CCSV = 0.4; // P1 et P2 : ccsv tiré 4 fois sur 10 (P2 : le sujet n'est pas « tout ce qui précède le verbe » ; P1 : un mot plein suivi d'un déterminant n'est pas toujours le verbe)
const GRAM_PERS = Object.freeze(['je', 'tu', 'il', 'nous', 'vous', 'ils']);
const GRAM_CCNAT = Object.freeze({ 'à': 'prep', dans: 'prep', sur: 'prep', sous: 'prep', devant: 'prep', 'derrière': 'prep', pendant: 'prep', avant: 'prep', en: 'prep', au: 'prep+det', du: 'prep+det',
  le: 'det', la: 'det', les: 'det', 'l’': 'det', tous: 'det', ce: 'det', hier: 'adv', 'aujourd’hui': 'adv', maintenant: 'adv', demain: 'adv', 'bientôt': 'adv' });
const GRAM_DETLIKE = Object.freeze(['le', 'la', 'les', 'l’', 'un', 'une', 'des', 'de', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'du', 'au', 'aux']);
const GRAM_DETX = Object.freeze([...GRAM_DETLIKE, 'ce', 'cet', 'tous']), GRAM_PREPX = Object.freeze(['dans', 'sur', 'sous', 'devant', 'derrière', 'à', 'au', 'aux', 'pendant', 'avant', 'en', 'de', 'du', 'des']); // repérage « à l'œil » (sondes)

/* hasard : tolère un rng dégénéré (0, 0,999…, ≥ 1, NaN) */
const gramR = rng => { const r = Number(rng()); return r >= 1 ? 0.999999 : r > 0 ? r : 0; };
const gramPick = (rng, a) => a.length ? a[Math.min(a.length - 1, Math.floor(gramR(rng) * a.length))] : null;
const gramCoin = (rng, q = 0.5) => gramR(rng) < q;
const gramLcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/* ---------- Assembleur ---------- */
const gramVow = p => !!p && (p.h ? p.h === 'muet' : GRAM_VOYELLE.test(p.w));
const GRAM_ELIDE = Object.freeze({ le: 'l’', la: 'l’', de: 'd’', je: 'j’', ne: 'n’' });
const GRAM_CONTR = Object.freeze({ 'à le': 'au', 'à les': 'aux', 'de le': 'du', 'de les': 'des' });
function gramAssemble(parts) {
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const a = parts[i], b = parts[i + 1]; let w = a.w, nature = a.nature;
    if ((w === 'à' || w === 'de') && b && b.nature === 'det' && (b.w === 'les' || (b.w === 'le' && !gramVow(parts[i + 2])))) { w = GRAM_CONTR[w + ' ' + b.w]; nature = 'prep+det'; i++; }
    else if (nature === 'det' && w === 'des' && b && b.nature === 'adj') w = 'de';
    else if (GRAM_ELIDE[w] && gramVow(b)) w = GRAM_ELIDE[w];
    else if (nature === 'det' && w === 'ce' && gramVow(b)) w = 'cet';
    else if (nature === 'det' && /^[mts]a$/.test(w) && gramVow(b)) w = w[0] + 'on';
    const prev = out[out.length - 1], tok = { id: out.length, w, glue: !!prev && prev.w.endsWith('’'), nature };
    if (a.grp !== undefined) tok.grp = a.grp;
    out.push(tok);
  }
  return out;
}

/* ---------- Index du lexique (calculés une fois) ---------- */
/* un bloc de complément (« à l'école ») en parties : apostrophe typographique, « aujourd’hui » reste un mot */
const gramCcParts = w => w.split(' ').flatMap(x => x === 'aujourd\'hui' ? ['aujourd’hui'] : x.includes('\'') ? [x.slice(0, x.indexOf('\'')) + '’', x.slice(x.indexOf('\'') + 1)] : [x])
  .map(x => ({ w: x, nature: GRAM_CCNAT[x] || 'nom' }));
const GRAM_IX = (() => {
  const bySg = Object.create(null); GRAM_NOUNS.forEach(n => { bySg[n.sg] = n.id; });
  const ccNoun = Object.create(null); GRAM_CC.forEach(c => { ccNoun[c.id] = gramCcParts(c.w).map(x => bySg[x.w]).filter(Boolean); });
  const objs = (v, t) => GRAM_NOUNS.filter(n => n.themes.includes(t) && v.objets.includes(n.classe) && !(v.objetsNon || []).includes(n.id)).length;
  const inTheme = Object.create(null);
  GRAM_THEMES.forEach(t => { inTheme[t] = GRAM_VERBS.filter(v => v.themes.includes(t) || (v.themes[0] === '*' && (!v.objets || objs(v, t) >= 3))); });
  const verb = Object.create(null); GRAM_VERBS.forEach(v => { verb[v.id] = v; });
  return { ccNoun, inTheme, verb };
})();

/* ---------- Groupes nominaux ---------- */
const gramClash = (a, ban) => ban.some(b => b === a.id || (GRAM_ADJGRP[b] && GRAM_ADJGRP[b] === GRAM_ADJGRP[a.id]));
const gramAdjs = (classes, ids, pos, ban) => GRAM_ADJ.filter(a => (!pos || a.pos === pos) && classes.every(c => a.classes.includes(c)) && !ids.some(id => (a.sauf || []).includes(id)) && !gramClash(a, ban));
/* possessif seulement devant ce qu'on peut avoir à soi : parents (GRAM_REL), animaux qu'on peut « avoir » (hors avoir.objetsNon), objets, écrits, images, meubles, aliments, plantes */
const gramOwnable = n => n.classe === 'humain' ? GRAM_REL.includes(n.id) : n.classe === 'animal' ? !GRAM_IX.verb.avoir.objetsNon.includes(n.id) : !['lieu', 'arbre', 'meteo', 'astre'].includes(n.classe);
/* déterminant et nombre d'un nom selon son rôle ('subj' | 'obj' | 'own') */
function gramDetNum(rng, n, role, ctx) {
  const num = n.classe === 'meteo' || n.id === 'soleil' || n.id === 'lune' ? 's' : gramCoin(rng, role === 'obj' ? 0.65 : role === 'own' ? 0.7 : 0.5) ? 's' : 'p';
  const r = gramR(rng); let det = r < 0.55 ? 'def' : r < 0.78 ? 'indef' : 'poss';
  if (n.classe === 'meteo' || n.classe === 'astre' || (n.classe === 'lieu' && det === 'indef') || (det === 'poss' && !gramOwnable(n))) det = 'def';
  if (det === 'indef' && (role === 'own' || (role === 'obj' && ctx.neg))) det = 'def';
  return { num, det, pers: role === 'obj' ? ctx.pers : ctx.own || gramPick(rng, GRAM_PERS1) };
}
/* GN : déterminant, adjectif avant ('av'), nom, adjectif après ('ap') ; ajoute le nom à ctx.used et les adjectifs à ctx.adj */
function gramGN(rng, n, d, shape, ctx) {
  const k = n.genre + d.num, add = pos => { const a = gramPick(rng, gramAdjs([n.classe], [n.id], pos, ctx.adj)); if (a) ctx.adj.push(a.id); return a && { w: a[k], nature: 'adj' }; };
  const av = shape.includes('av') ? add('avant') : null, ap = shape.includes('ap') ? add('apres') : null;
  if ((shape.includes('av') && !av) || (shape.includes('ap') && !ap)) return null;
  ctx.used.push(n.id);
  return { parts: [{ w: d.det === 'poss' ? GRAM_DET.poss[d.pers][k] : GRAM_DET[d.det][k], nature: 'det' }, ...(av ? [av] : []), { w: d.num === 'p' ? n.pl : n.sg, nature: 'nom', h: n.h }, ...(ap ? [ap] : [])],
    n, num: d.num, g: n.genre };
}
const gramSubjCands = (v, t, ctx) => GRAM_NOUNS.filter(n => n.themes.includes(t) && v.sujets.includes(n.classe) && !(v.sujetsNon || []).includes(n.id) && !ctx.used.includes(n.id));
/* sujet : { parts, idx (forme verbale), g ('m'|'f'|null), num, cls:[classes], ids, animal, pers (possessif du COD) } */
const gramFromGN = gn => gn && { parts: gn.parts, idx: gn.num === 'p' ? 5 : 2, g: gn.g, num: gn.num, cls: [gn.n.classe], ids: [gn.n.id], animal: gn.n.classe === 'animal', pers: gn.num === 'p' ? 'ils' : 'il' };
function gramSubjSimple(rng, v, t, ctx, pronP) {
  if (v.sujets.includes('humain') && gramCoin(rng, pronP)) {
    const pr = gramPick(rng, GRAM_PRON);
    return { parts: [{ w: pr.w, nature: 'pron' }], idx: pr.idx, g: pr.genre, num: pr.idx >= 3 ? 'p' : 's', cls: ['humain'], ids: [], animal: false, pers: GRAM_PERS[pr.idx] };
  }
  const n = gramPick(rng, gramSubjCands(v, t, ctx)); if (!n) return null;
  return gramFromGN(gramGN(rng, n, gramDetNum(rng, n, 'subj', ctx), gramPick(rng, ['', '', 'av', 'ap', 'ap', 'avap']), ctx));
}
/* sujet long : GN + un adjectif + « de » + GN humain (complément du nom) ; le noyau humain est un nom de parenté (« l’ami de ma sœur ») */
function gramSubjLong(rng, v, t, ctx, shape) {
  const c = gramSubjCands(v, t, ctx).filter(x => x.classe !== 'meteo' && x.classe !== 'astre' && (x.classe !== 'humain' || GRAM_REL.includes(x.id))), nh = c.filter(x => x.classe !== 'humain');
  const n = gramPick(rng, nh.length && gramCoin(rng, 0.75) ? nh : c); if (!n) return null;
  const d = gramDetNum(rng, n, 'subj', ctx); if (d.det === 'poss') d.det = 'def'; // « le chien de mon voisin », pas « mon chien de mon voisin »
  const S = gramFromGN(gramGN(rng, n, d, shape, ctx)); if (!S) return null;
  const o = gramPick(rng, GRAM_NOUNS.filter(x => x.classe === 'humain' && x.themes.includes(t) && !ctx.used.includes(x.id))); if (!o) return null;
  const od = gramDetNum(rng, o, 'own', ctx); od.det = GRAM_REL.includes(o.id) ? 'poss' : 'def'; // « de mon voisin », « du jardinier »
  const og = gramGN(rng, o, od, '', ctx);
  S.parts = [...S.parts, { w: 'de', nature: 'prep' }, ...og.parts];
  return S;
}
/* sujets coordonnés : GN et GN (pluriel ; masculin si l'un est masculin) */
function gramSubjCoord(rng, v, t, ctx) {
  const shapes = gramPick(rng, [['', ''], ['', ''], ['ap', ''], ['', 'ap']]), gns = []; let det = null;
  for (const sh of shapes) { // deux noms de la même classe (« le chat et la poule », jamais « la fleur et le cheval »), même sorte de déterminant
    const n = gramPick(rng, gramSubjCands(v, t, ctx).filter(x => !gns.length || x.classe === gns[0].n.classe)); if (!n) return null;
    const d = gramDetNum(rng, n, 'subj', ctx); if (det && (det !== 'poss' || gramOwnable(n))) d.det = det; det = det || d.det; ctx.own = d.pers; // même possesseur
    const gn = gramGN(rng, n, d, sh, ctx); if (!gn) return null; gns.push(gn); }
  return { parts: [...gns[0].parts, { w: 'et', nature: 'conj' }, ...gns[1].parts], idx: 5, g: gns.some(x => x.g === 'm') ? 'm' : 'f', num: 'p',
    cls: gns.map(x => x.n.classe), ids: gns.map(x => x.n.id), animal: gns.some(x => x.n.classe === 'animal'), pers: 'ils' };
}

/* ---------- Gabarits ---------- */
function gramFits(v, gab) {
  switch (gab) {
    case 'sv': return !v.transitif && !v.attr && !v.cc;
    case 'svo': return v.transitif || !!v.attr;
    case 'svcc': return !v.attr;
    case 'sep': return v.id !== 'avoir';
    case 'pc': return !v.attr && v.id !== 'avoir';
    case 'inv': return GRAM_INV.includes(v.id);
    default: return true; // ccsv, long, coord
  }
}
/* une phrase du gabarit, ou null (tirage impossible : on recommence) */
function gramBuild(p, gab, target, rng, mod = 'none') {
  const wantPron = mod === 'pron' || mod === 'pronneg', negm = mod === 'neg' || mod === 'pronneg';
  const t = gramPick(rng, GRAM_THEMES), v = gramPick(rng, GRAM_IX.inTheme[t].filter(x => gramFits(x, gab) && (!wantPron || (x.transitif && x.id !== 'avoir')) && (!negm || x.id !== 'avoir'))); if (!v) return null;
  const tense = gab === 'pc' ? 'pc' : p < 3 ? 'present' : gramPick(rng, gab === 'inv' ? ['present', 'imparfait'] : ['present', 'imparfait', 'futur']);
  const ctx = { used: [], adj: [], neg: false, pers: 'il', own: null };
  const S = gab === 'long' ? gramSubjLong(rng, v, t, ctx, gramCoin(rng) ? 'av' : 'ap') : gab === 'coord' ? gramSubjCoord(rng, v, t, ctx)
    : gab === 'inv' && gramCoin(rng, 0.35) ? gramSubjLong(rng, v, t, ctx, '') : gramSubjSimple(rng, v, t, ctx, gab === 'inv' ? 0 : p === 3 ? 0.2 : 0.3);
  if (!S) return null;
  ctx.pers = S.pers; ctx.own = null;
  /* variété de forme (tirée par gramMod) : négation, pronom COD avant le verbe, adverbe après le verbe ou en tête */
  const pron = wantPron, advI = mod === 'advI' ? gramPick(rng, GRAM_ADVI) : null, adv = mod === 'advA' ? gramPick(rng, tense === 'pc' ? GRAM_ADV : GRAM_ADV1) : null; ctx.neg = negm;
  /* COD, pronom COD ou attribut */
  let O = null;
  if (v.transitif) {
    const o = gramPick(rng, GRAM_NOUNS.filter(n => n.themes.includes(t) && v.objets.includes(n.classe) && !(v.objetsNon || []).includes(n.id) && !(S.animal && (v.objetsNonAnimal || []).includes(n.id)) && !ctx.used.includes(n.id)));
    if (!o) return null;
    const d = gramDetNum(rng, o, 'obj', ctx);
    if (pron) O = [{ w: d.num === 'p' ? 'les' : o.genre === 'f' ? 'la' : 'le', nature: 'pron' }]; // le nom tiré ne sert qu'à rendre le pronom plausible : il n'est pas écrit
    else { const gn = gramGN(rng, o, d, gramPick(rng, ['', '', '', '', 'ap', 'av']), ctx); if (!gn) return null; O = gn.parts; }
  } else if (v.attr) {
    const a = gramPick(rng, gramAdjs(S.cls, S.ids, null, ctx.adj).filter(x => S.g || (x.ms === x.fs && x.mp === x.fp))); if (!a) return null;
    ctx.adj.push(a.id); O = [{ w: a[(S.g || 'm') + S.num], nature: 'adj' }];
  }
  /* compléments circonstanciels */
  const lieux = () => v.id === 'avoir' ? [] : GRAM_CC.filter(c => c.kind === 'lieu' && c.themes.includes(t) && v.lieux.includes(c.prep) && (c.eau ? v.eau === 'seul' || v.eau === 'ok' : v.eau !== 'seul') &&
    !(v.ccNon || []).includes(c.id) && !GRAM_IX.ccNoun[c.id].some(id => ctx.used.includes(id)));
  const temps = () => adv || advI ? [] : GRAM_CC.filter(c => c.kind === 'temps' && c.themes.includes(t) && c.tps.includes(tense) && !(v.ccNon || []).includes(c.id));
  const anyCC = () => { const l = lieux(), m = temps(); return gramPick(rng, v.attr || !l.length ? m : !m.length || gramCoin(rng, 0.55) ? l : m); };
  let lead = null, tail = null;
  if (gab === 'inv') { lead = gramPick(rng, lieux()); if (!lead) return null; }
  else if (gab === 'ccsv') { lead = v.cc ? gramPick(rng, temps()) : anyCC(); if (!lead) return null; }
  if (v.cc) { tail = gramPick(rng, lieux()); if (!tail) return null; }
  else if (gab === 'svcc' || (p === 3 && gab !== 'inv' && gramCoin(rng, 0.4))) { tail = anyCC(); if (!tail && gab === 'svcc') return null;
    if (p === 3 && tail && !advI && gramCoin(rng, 0.45)) { lead = tail; tail = null; } } // P3 : le CC passe en tête près d'une fois sur deux (le sujet n'est pas « tout ce qui précède le verbe »)
  if (lead && tail && lead.kind === tail.kind) return null;
  if (advI && lead) return null;
  /* verbe */
  const segs = [], seg = (k, parts) => { if (parts) segs.push({ k, parts }); };
  const ccp = c => c && gramCcParts(c.w);
  const finite = (tense === 'pc' ? (v.aux === 'etre' ? GRAM_IX.verb.etre : GRAM_IX.verb.avoir).forms.present : v.forms[tense])[S.idx];
  if (tense === 'pc' && v.aux === 'etre' && !S.g) return null; // participe accordé : genre du sujet connu
  const ppw = tense === 'pc' ? v.pp[v.aux === 'etre' ? S.g + S.num : 'ms'] : null;
  const neg = ctx.neg ? [{ w: 'ne', nature: 'adv' }] : null, pas = ctx.neg ? [{ w: 'pas', nature: 'adv' }] : null;
  seg('n', advI && [{ w: advI, nature: 'adv' }]); seg('c', ccp(lead));
  if (gab === 'inv') { seg('v', [{ w: finite, nature: 'verbe' }]); seg('n', adv && [{ w: adv, nature: 'adv' }]); seg('s', S.parts); }
  else {
    seg('s', S.parts); seg('n', neg); if (pron) seg('c', O);
    seg('v', [{ w: finite, nature: 'verbe' }]); seg('n', pas); seg('n', adv && [{ w: adv, nature: 'adv' }]);
    if (ppw) seg('v', [{ w: ppw, nature: 'verbe' }]);
    if (!pron) seg('c', O);
  }
  seg('c', ccp(tail));
  /* assemblage et annotations */
  const parts = segs.flatMap((s, i) => s.parts.map(x => Object.assign({}, x, { grp: i })));
  const toks = gramAssemble(parts), groups = { subj: [], verb: [], cplts: [] }, byGrp = new Map();
  toks.forEach(tk => { const k = segs[tk.grp].k; if (k === 's') groups.subj.push(tk.id); else if (k === 'v') groups.verb.push(tk.id); else if (k === 'c') { if (!byGrp.has(tk.grp)) byGrp.set(tk.grp, []); byGrp.get(tk.grp).push(tk.id); } });
  groups.cplts = [...byGrp.keys()].sort((a, b) => a - b).map(k => byGrp.get(k));
  const tokens = toks.map(tk => ({ id: tk.id, w: tk.w, glue: tk.glue, nature: tk.nature }));
  /* analyses discutables refusées : « Dans la cour des écoliers… » (CC sans virgule + des/de/du : complément du nom ?) ; « De … » en tête (on y lit une préposition) */
  if (lead && gab !== 'inv') { const f = tokens.find(tk => groups.subj.includes(tk.id)); if (['des', 'de', 'du', 'd’'].includes(f.w)) return null; }
  if (tokens[0].w === 'de') return null;
  tokens[0].w = tokens[0].w[0].toUpperCase() + tokens[0].w.slice(1);
  const text = tokens.map((tk, i) => (i && !tk.glue ? ' ' : '') + tk.w).join('') + '.';
  return { fam: 'ana', p, gab, key: ['ana', p, gab, target, v.id, text].join('|'), tense, text, tokens, groups, target };
}

/* stratégies naïves réussies par la phrase (voir ANTI-DEVINETTE) */
function gramHits(s) {
  const T = s.tokens, len = t => t.w.replace('’', '').length;
  const W = T.map(t => t.w.toLowerCase()), n = T.length, D = i => GRAM_DETX.includes(W[i]), DP = i => D(i) || GRAM_PREPX.includes(W[i]);
  if (s.target === 'verb') {
    if (s.groups.verb.length !== 1) return 0;
    const pas = W.indexOf('pas'), adv = W.findIndex((w, i) => i > 0 && GRAM_FREQ.includes(w));
    const at = i => i >= 0 && !!T[i] && T[i].id === s.groups.verb[0], long = T.reduce((b, t, i) => len(t) > len(T[b]) ? i : b, 0), i1 = W.findIndex((w, i) => D(i));
    let last = -1; for (let i = n - 1; i >= 1; i--) if (DP(i)) { last = i; break; }
    let k = -1; for (let i = 2; i < n; i++) if (DP(i)) { k = i; break; }
    const free = []; for (let i = 1; i < n; i++) if (!DP(i) && !D(i - 1)) free.push(i);
    const casc = pas > 0 ? pas - 1 : adv > 0 ? adv - 1 : free.length ? free[free.length - 1] : -1; // cascade « avant pas, sinon avant l'adverbe, sinon dernier mot libre »
    const fd = W.findIndex((w, i) => i > 0 && !DP(i) && !GRAM_FREQ.includes(w) && !['ne', 'n’', 'pas', 'et'].includes(w) && D(i + 1)); // 1ᵉʳ mot plein suivi d'un déterminant
    return at(1) + at(long) + (i1 >= 0 && at(i1 + 1)) + at(n - 1) + at(n - 2) + at(last > 0 ? last - 1 : n - 1) + at(k > 0 ? k - 1 : n - 1) + (free.length > 0 && at(free[free.length - 1])) + at(casc) + at(fd);
  }
  const S = s.groups.subj, same = a => a.length === S.length && a.every(id => S.includes(id)), i = T.findIndex(t => t.nature === 'nom' || t.nature === 'pron');
  let h = 1.5 * (i >= 0 && same(T.slice(0, i + 1).map(t => t.id))); // sonde du brief (seuil 45 %) : poids 1,5 ; « 1ᵉʳ mot » en est un cas particulier, pas recompté
  if (s.p === 3) { /* plus long morceau entre déterminants, prépositions, pronoms, verbes, adverbes */
    const ch = []; let cur = []; T.forEach((t, j) => { if ((DP(j) || ['pron', 'verbe', 'adv'].includes(t.nature)) && cur.length && !(D(j) && D(j - 1))) { ch.push(cur); cur = []; } cur.push(t.id); }); ch.push(cur);
    h += same(ch.reduce((a, b) => b.length > a.length ? b : a, ch[0])); }
  return h;
}

function gramGenerate(p, gab, target, rng = Math.random, avoid = '') {
  if (!Object.prototype.hasOwnProperty.call(GRAM_GABS, p) || !GRAM_GABS[p].includes(gab) || !(p === 1 ? target === 'verb' : p === 2 ? target === 'subj' : target === 'verb' || target === 'subj'))
    throw new RangeError('Gabarit ou cible inconnus : P' + p + ' ' + gab + ' ' + target);
  const av = String(avoid || '').split('|');
  const clash = s => s.key === avoid || s.text === av[5] || (av[2] === gab && av[4] === s.key.split('|')[4]);
  let spare = null; const mod = gramMod(p, gab, rng);
  for (let i = 0; i < GRAM_TRIES; i++) {
    const s = gramBuild(p, gab, target, rng, mod); if (!s || clash(s)) continue;
    spare = spare || s;
    const h = gramHits(s); if (!h || gramR(rng) < Math.pow(GRAM_HITKEEP, h)) return s;
  }
  if (spare) return spare;
  const fixed = gramLcg(p * 7919 + gab.length * 104729 + (target === 'verb' ? 1 : 2));
  for (let i = 0; i < 5000; i++) { const s = gramBuild(p, gab, target, fixed, i < 2500 ? mod : 'none'); if (s && !clash(s)) return s; }
  throw new Error('Aucune phrase pour P' + p + ' ' + gab + ' ' + target);
}

function genGram(fam, p, rng = Math.random, avoid = '') {
  if (fam !== 'ana') throw new RangeError('Famille non jouable : ' + String(fam));
  if (!Number.isInteger(p) || p < 1 || p > 3) throw new RangeError('Palier hors 1..3 : ' + String(p));
  const gab = p < 3 && gramCoin(rng, GRAM_P2CCSV) ? 'ccsv' : gramPick(rng, p < 3 ? GRAM_GABS[p].filter(g => g !== 'ccsv') : GRAM_GABS[p]), target = p === 1 ? 'verb' : p === 2 ? 'subj' : gramCoin(rng) ? 'verb' : 'subj';
  return gramGenerate(p, gab, target, rng, avoid);
}

/* =====================================================================================================================
   PARTIE 2 — TÂCHE 3 (à écrire) : createGramRun(sentence), diagnostics (codes gram-*), GRAM_SERIES / GRAM_PASS / GRAM_LIVEP, gramState, gramFinish.
   Le run ne publie jamais groups ni target au-delà de ce que dit son contrat (layout : { id, w, glue } seulement).
   ===================================================================================================================== */
