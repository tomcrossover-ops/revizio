/* Révizio — atelier de grammaire : le moteur. Fonctions pures (aucun accès à l'écran ni au stockage), `rng` injecté (défaut Math.random). Données : gramlex.js (lire son en-tête).
   Partie 1 (lot 1, tâche 2) : assembleur et générateur de phrases annotées, famille Analyser (`ana`), paliers 1 à 5 (4 et 5 : lot 2, tâche 1). Partie 2 (run, diagnostics, état et séries) : en bas, avec son contrat (la seule partie qui lit `db`).

   CONTRAT
   genGram(fam, p, rng = Math.random, avoid = '') → Sentence. fam = 'ana' seulement, p ∈ {1, 2, 3, 4, 5} (entier) ; sinon RangeError.
     Gabarit tiré uniformément dans GRAM_GABS[p] ; cible : P1 'verb', P2 'subj', P3 l'une ou l'autre (une chance sur deux), P4 'nat', P5 'fn' (voir PALIERS 4 ET 5).
   gramGenerate(p, gab, target, rng, avoid) → Sentence, gabarit et cible imposés (RangeError si le couple n'existe pas à ce palier) ; sert à genGram et aux sondes de tests/t94.js.
   Sentence = { fam:'ana', p, gab, key, tense, text, tokens:[{ id, w, glue, nature }], groups:{ subj:[ids], verb:[ids], cplts:[[ids]…], cfn:[…] }, target:'verb'|'subj'|'nat'|'fn' (, tgt:[ids], ans) }
   - tokens : les MOTS de la phrase, dans l'ordre, SANS ponctuation ; id = entier (indice du mot) ; w garde la majuscule du premier mot ; glue = pas d'espace avant
     (vrai exactement pour le mot qui suit une élision : « L’ » + « arbre ») ; nature ∈ det, nom, adj, verbe, pron, adv, prep, 'prep+det' (au, aux, du, des contractés), conj.
   - text = mots joints (une espace, sauf glue) + « . ». Jamais de virgule : un complément en tête n'en porte pas (« Dans la cour le chat dort. »), comme l'inversion
     (« Dans la cour jouent les enfants. ») : la ponctuation ne trahit pas la place du sujet.
   - groups.subj : groupe sujet COMPLET (déterminant, adjectifs, complément du nom « de mon voisin », sujets coordonnés avec « et ») ou pronom seul ; jamais un complément du verbe.
     groups.verb : [verbe] ou, au passé composé, [auxiliaire, participe] (un adverbe ou « pas » peut se trouver entre les deux). groups.cplts : un groupe par complément, dans l'ordre
     de la phrase (COD nominal, pronom COD, attribut, CC de lieu, CC de temps). Hors de tout groupe : ne, n’, pas, souvent, toujours, déjà, encore.
     groups.cfn : fonction de chaque groupe de cplts, même ordre, ∈ 'cod' (nominal ou pronom), 'ccl', 'cct', 'attr' ; posée par le gabarit au moment où il écrit le groupe, jamais déduite de la phrase.
   - tgt, ans (P4 et P5 seulement) : la cible et sa réponse. SOLUTION : le run ne publie que tgt.
   - qv : forme du verbe pour la question « Qui est-ce qui … ? » (3ᵉ personne du singulier du même temps : « dort », « attrapera », « a mangé », « est tombé ») ; CHAMP PRIVÉ, jamais publié par le run
     (ni layout, ni active()) : il ne sert qu'aux messages d'erreur et à l'explication.
   - vid : id du verbe du lexique (CHAMP PRIVÉ comme qv) : sert à compléter la question pour être, avoir, aller, faire (« Qui est-ce qui est jeune ? »).
   - tense ∈ present (P1, P2), present | imparfait | futur | pc (P3). key = 'ana|p|gab|cible|verbe|texte' (unique par phrase et gabarit) ; P4 et P5 ajoutent '|tgt|ans' (la clé contient donc la réponse : ne jamais la publier).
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
   P3 (verbe ou sujet) : long « Le petit chien de mon voisin dort. » (GN + adjectif AVANT le nom + complément du nom ; jamais d'adjectif après le nom devant « de » : « Les maîtresses contentes de la directrice » se lit de deux façons ;
     le noyau n'est jamais maîtresse, ami, amie (GRAM_NOCN : double sens) ; l'adjectif et le verbe s'accordent avec le nom noyau, pas avec le complément) ;
     coord « Le chat et la poule dorment. » ; sep « Le chat ne dort pas. » / « Le chat la regarde. » / « Il ne la regarde pas. » (ne et/ou pronom COD entre sujet et verbe) ;
     pc « Les filles sont tombées. » / « Le chat a souvent joué. » / « Le chien n’a pas dormi. » (participe accordé avec le sujet si l'auxiliaire est être, invariable avec avoir ;
     jamais de COD avant le verbe au passé composé) ; inv « Dans la cour jouent les enfants. » (CC de lieu en tête, verbe intransitif de GRAM_INV, sujet = GN après le verbe, en fin de phrase).
     Formes P3 : long/coord adverbe après le verbe 20 % ou en tête 10 % ; inv adverbe 30 % ; sep pronom COD 45 %, pronom + négation 20 %, négation 35 % ; pc adverbe 40 %, négation 20 %.
     inv varie : sujet avec complément du nom (« … jouaient les chiens de notre voisine »), adverbe entre verbe et sujet (« … travaillaient toujours les écoliers »).
     Temps P3 : pc pour pc, présent ou imparfait pour inv, présent, imparfait ou futur sinon. Un CC est ajouté 2 fois sur 5, placé en tête près d'une fois sur deux
     (obligatoire : CC de lieu pour aller, arriver, entrer, toujours après le verbe). long, coord : adverbe après le verbe 3 fois sur 10.
     Adverbes de fréquence (souvent, toujours, déjà, encore) : jamais avec un CC de temps (« il a souvent dormi hier soir »).

   ATTRIBUTS : jamais un adjectif de GRAM_PPLIKE (« fatigué » et tout adjectif dont une forme est un participe passé du lexique) après être : « sont fatigués » se lit comme un passé composé.
   MESSAGES (partie 2) : la question propre à la phrase est « Qui est-ce qui … ? » avec le verbe à la 3ᵉ personne du singulier (qv), la négation et le pronom COD gardés, et pour être/avoir/aller/faire la suite du verbe
   (« Qui est-ce qui est jeune ? », « …n’a pas rangé ? »). « ne … pas » n'est cité que si la phrase est négative ; un adverbe est présenté comme un adverbe. tests/t97.js audite 6 000 phrases.

   PLAUSIBILITÉ (tout ce que l'en-tête de gramlex.js exige) : un thème par phrase (verbes '*' : tous les thèmes, sauf avoir/faire là où ils ont < 3 objets admissibles) ;
   sujet de classe ∈ sujets, hors sujetsNon (un pronom sujet vaut un humain) ; COD de classe ∈ objets, hors objetsNon, hors objetsNonAnimal si un sujet est un animal ;
   CC de lieu : thème, préposition ∈ lieux, eau (lieu d'eau seulement pour eau 'seul'|'ok' ; eau 'seul' : seulement un lieu d'eau), hors ccNon ; être n'a jamais de lieu (lieux:[]) ;
   CC de temps : thème, temps ∈ tps, hors ccNon ; tous les noms d'une phrase (sujets, complément du nom, COD, noms des CC) sont distincts ; adjectifs pris dans la classe du nom,
   hors `sauf`, jamais deux du même genre (couleur, taille, vitesse…) dans une phrase. Météo et soleil/lune : singulier défini. Possessif seulement devant ce qu'on peut avoir à soi
   (noms de parenté, animaux possédables, objets…) ; possessif du sujet et du complément du nom à la 1ʳᵉ/2ᵉ personne (mon, ton, notre, votre : jamais « de leurs grands-mères » sans
   antécédent), le même pour deux sujets coordonnés ; avoir ne prend pas de CC de lieu (« Sur la montagne tu as l’oiseau »).
   Pas d'article indéfini sous la négation (« ne mange pas une pomme »). Être + attribut : pronom je/tu/nous/vous seulement avec un adjectif invariable en genre.

   PALIERS 4 ET 5 (gramGenerateMark) : gabarit tiré uniformément dans GRAM_GABS[4|5] (sv, svo, svcc, ccsv écrits comme en P1, les autres comme en P3), puis la RÉPONSE voulue (GRAM_WANTS : réponses possibles
     du gabarit ; GRAM_WANTW : poids), puis des phrases jusqu'à en trouver une qui la porte ; la cible est tirée parmi ses mots ou groupes de cette réponse. P4 : tgt = [id] d'un mot, ans ∈ ids de GRAM_NATS ;
     P5 : tgt = groupe sujet ou un groupe de cplts entier, ans ∈ ids de GRAM_FNS. Un attribut demande le verbe être (imposé au tirage ; en P4, une fois sur quatre pour un adjectif : l'adjectif attribut est un piège voulu). avoid : ni même phrase, ni même gabarit + verbe, et la réponse
     précédente devient rare (GRAM_SAMEKEEP), pour qu'une série de 5 fasse jouer au moins 3 puces.
     CIBLES ÉCARTÉES (gramTargets). P4 : au, aux, du, des contractés ; et ; ne, n’ ; tous (« tous les jours ») ; de article (« de petits chats ») ; fatigué (participe ou adjectif) ; adjectifs homographes d'un verbe ou d'un nom (GRAM_ADJHOMO : calme, poli, propre, contente, grise, violente) ; soir dans « hier soir ».
     P5 : COD nominal ET CC de lieu quand le second suit immédiatement le premier (« regarde une fille dans la chambre » : complément du nom ?) ; les autres groupes de la phrase restent des cibles ;
     CC de lieu exigé par le verbe (aller, arriver, entrer, ranger : complément essentiel) ; « le matin / soir / mercredi / samedi » juste après un verbe sans COD (« Elle chante le soir » a la forme d'un COD) ;
     sujet inversé singulier au présent après jouer, sauter, chanter, pousser (GRAM_IMPER : « pousse le sapin » se lit aussi comme un ordre).
     Rejet (gramMarkKeep) : pronom sujet en P4 et sujet collé au verbe en P5 gardés moins souvent. Sondes : tests/t98.js ; vérificateur indépendant : tests/gramcheck2.js.

   ANTI-DEVINETTE (P1 à P3) : rejet d'échantillons. Une phrase que réussit une stratégie naïve n'est gardée qu'avec la probabilité GRAM_HITKEEP ^ (poids des stratégies réussies) :
   verbe : 2ᵉ mot, mot le plus long, mot après le 1ᵉʳ déterminant, dernier mot, avant-dernier mot, mot avant le dernier dét./prép. (sinon dernier), mot avant le 2ᵉ dét./prép.
   (sinon dernier), dernier mot non précédé d'un déterminant, cascade « avant pas > avant l'adverbe > dernier mot libre » (poids 1 chacune) ; sujet : 1ᵉʳ groupe jusqu'au premier nom ou pronom, dont le cas « 1ᵉʳ mot » (poids 1,5),
   et en P3 le plus long morceau entre déterminants/prépositions/pronoms/verbes/adverbes (poids 1). tests/t94.js : sondes du brief ≤ 45 % par palier × gabarit × cible ;
   sondes fortes ≤ 55 % sur le mélange réel (P1 verbe, P3 verbe, P3 sujet).
   REPLI : après GRAM_TRIES tirages sans phrase acceptée, la première phrase valide tirée (même devinable) ; s'il n'y en a aucune (rng dégénéré), tirage déterministe
   par un générateur à graine fixe (gramLcg), puis Error (jamais atteint : tests/t94.js essaie chaque gabarit avec rng = 0, 0,999…, NaN, 1). */
'use strict';

const GRAM_GABS = Object.freeze({ 1: Object.freeze(['sv', 'svo', 'svcc', 'ccsv']), 2: Object.freeze(['sv', 'svo', 'svcc', 'ccsv']), 3: Object.freeze(['long', 'coord', 'sep', 'pc', 'inv']),
  4: Object.freeze(['sv', 'svo', 'svcc', 'ccsv', 'long', 'coord', 'sep', 'pc', 'inv']), 5: Object.freeze(['svo', 'svcc', 'ccsv', 'long', 'sep', 'pc', 'inv']) });
/* puces des paliers 4 et 5, dans leur ordre FIXE (publié tel quel par le run) */
const gramChips = a => Object.freeze(a.map(([id, label]) => Object.freeze({ id, label })));
const GRAM_NATS = gramChips([['det', 'déterminant'], ['nom', 'nom'], ['adj', 'adjectif'], ['verbe', 'verbe'], ['pron', 'pronom'], ['adv', 'adverbe'], ['prep', 'préposition']]);
const GRAM_FNS = gramChips([['sujet', 'sujet'], ['cod', 'COD'], ['ccl', 'CC de lieu'], ['cct', 'CC de temps'], ['attr', 'attribut du sujet']]);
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
/* adjectifs à forme de participe passé (« fatigué », participe de fatiguer, et toute forme égale à un participe d'un verbe du lexique) : jamais attribut après être (« sont fatigués » se lit comme un passé composé) */
const GRAM_PPLIKE = Object.freeze(new Set([...GRAM_ADJ.filter(a => a.id === 'fatigué' || GRAM_VERBS.some(v => Object.values(v.pp).some(f => [a.ms, a.fs, a.mp, a.fp].includes(f)))).map(a => a.id)]));
/* noyaux écartés d'un groupe « nom + complément du nom » (double sens : « les maîtresses du directeur », « le petit ami de la femme ») */
const GRAM_NOCN = Object.freeze(['maitresse', 'maitre', 'ami', 'amie']);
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
  const c = gramSubjCands(v, t, ctx).filter(x => x.classe !== 'meteo' && x.classe !== 'astre' && !GRAM_NOCN.includes(x.id) && (x.classe !== 'humain' || GRAM_REL.includes(x.id))), nh = c.filter(x => x.classe !== 'humain');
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
function gramBuild(p, gab, target, rng, mod = 'none', only = null) { // only = id du seul verbe admis (P5 : être, pour un attribut)
  const wantPron = mod === 'pron' || mod === 'pronneg', negm = mod === 'neg' || mod === 'pronneg';
  const t = gramPick(rng, GRAM_THEMES), v = gramPick(rng, GRAM_IX.inTheme[t].filter(x => (!only || x.id === only) && gramFits(x, gab) && (!wantPron || (x.transitif && x.id !== 'avoir')) && (!negm || x.id !== 'avoir'))); if (!v) return null;
  const tense = gab === 'pc' ? 'pc' : p < 3 ? 'present' : gramPick(rng, gab === 'inv' ? ['present', 'imparfait'] : ['present', 'imparfait', 'futur']);
  const ctx = { used: [], adj: [], neg: false, pers: 'il', own: null };
  const S = gab === 'long' ? gramSubjLong(rng, v, t, ctx, 'av') : gab === 'coord' ? gramSubjCoord(rng, v, t, ctx)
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
    const a = gramPick(rng, gramAdjs(S.cls, S.ids, null, ctx.adj).filter(x => !GRAM_PPLIKE.has(x.id)).filter(x => S.g || (x.ms === x.fs && x.mp === x.fp))); if (!a) return null;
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
  const segs = [], seg = (k, parts, fn) => { if (parts) segs.push({ k, parts, fn }); }; // fn : fonction du complément, connue ICI (par le gabarit)
  const fnO = v.attr ? 'attr' : 'cod', fnC = c => c && (c.kind === 'lieu' ? 'ccl' : 'cct');
  const ccp = c => c && gramCcParts(c.w);
  const finite = (tense === 'pc' ? (v.aux === 'etre' ? GRAM_IX.verb.etre : GRAM_IX.verb.avoir).forms.present : v.forms[tense])[S.idx];
  if (tense === 'pc' && v.aux === 'etre' && !S.g) return null; // participe accordé : genre du sujet connu
  const ppw = tense === 'pc' ? v.pp[v.aux === 'etre' ? S.g + S.num : 'ms'] : null;
  const neg = ctx.neg ? [{ w: 'ne', nature: 'adv' }] : null, pas = ctx.neg ? [{ w: 'pas', nature: 'adv' }] : null;
  seg('n', advI && [{ w: advI, nature: 'adv' }]); seg('c', ccp(lead), fnC(lead));
  if (gab === 'inv') { seg('v', [{ w: finite, nature: 'verbe' }]); seg('n', adv && [{ w: adv, nature: 'adv' }]); seg('s', S.parts); }
  else {
    seg('s', S.parts); seg('n', neg); if (pron) seg('c', O, fnO);
    seg('v', [{ w: finite, nature: 'verbe' }]); seg('n', pas); seg('n', adv && [{ w: adv, nature: 'adv' }]);
    if (ppw) seg('v', [{ w: ppw, nature: 'verbe' }]);
    if (!pron) seg('c', O, fnO);
  }
  seg('c', ccp(tail), fnC(tail));
  /* assemblage et annotations */
  const parts = segs.flatMap((s, i) => s.parts.map(x => Object.assign({}, x, { grp: i })));
  const toks = gramAssemble(parts), groups = { subj: [], verb: [], cplts: [], cfn: [] }, byGrp = new Map();
  toks.forEach(tk => { const k = segs[tk.grp].k; if (k === 's') groups.subj.push(tk.id); else if (k === 'v') groups.verb.push(tk.id); else if (k === 'c') { if (!byGrp.has(tk.grp)) byGrp.set(tk.grp, []); byGrp.get(tk.grp).push(tk.id); } });
  const order = [...byGrp.keys()].sort((a, b) => a - b); groups.cplts = order.map(k => byGrp.get(k)); groups.cfn = order.map(k => segs[k].fn);
  const tokens = toks.map(tk => ({ id: tk.id, w: tk.w, glue: tk.glue, nature: tk.nature }));
  /* analyses discutables refusées : « Dans la cour des écoliers… » (CC sans virgule + des/de/du : complément du nom ?) ; « De … » en tête (on y lit une préposition) */
  if (lead && gab !== 'inv') { const f = tokens.find(tk => groups.subj.includes(tk.id)); if (['des', 'de', 'du', 'd’'].includes(f.w)) return null; }
  if (tokens[0].w === 'de') return null;
  tokens[0].w = tokens[0].w[0].toUpperCase() + tokens[0].w.slice(1);
  const text = tokens.map((tk, i) => (i && !tk.glue ? ' ' : '') + tk.w).join('') + '.';
  const qv = (tense === 'pc' ? (v.aux === 'etre' ? GRAM_IX.verb.etre : GRAM_IX.verb.avoir).forms.present[2] + ' ' + v.pp.ms : v.forms[tense][2]); // verbe de la question « Qui est-ce qui … ? » : 3ᵉ personne du singulier, même temps
  return { fam: 'ana', p, gab, key: ['ana', p, gab, target, v.id, text].join('|'), tense, text, tokens, groups, target, qv, vid: v.id };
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

/* ---------- Paliers 4 et 5 : une cible (mot ou groupe) dans une phrase des gabarits P1–P3 ---------- */
/* réponses possibles par gabarit (les autres n'y existent pas ou n'y sont jamais une cible) */
const GRAM_WANTS = Object.freeze({
  nat: { sv: 'det nom adj verbe pron adv', svo: 'det nom adj verbe pron adv', svcc: 'det nom adj verbe pron adv prep', ccsv: 'det nom adj verbe pron adv prep', long: 'det nom adj verbe adv prep',
    coord: 'det nom adj verbe adv prep', sep: 'det nom adj verbe pron adv prep', pc: 'det nom adj verbe pron adv prep', inv: 'det nom adj verbe adv prep' },
  fn: { svo: 'sujet cod attr', svcc: 'sujet cod ccl cct', ccsv: 'sujet cod ccl cct attr', long: 'sujet cod ccl cct attr', sep: 'sujet cod ccl cct attr', pc: 'sujet cod ccl cct', inv: 'sujet ccl' } });
const GRAM_IMPER = Object.freeze(['jouer', 'sauter', 'chanter', 'pousser']); // « Dans le jardin pousse le sapin » : la forme est aussi un impératif suivi d'un COD
const GRAM_LIEUX = Object.freeze(['ranger']); // le sens exige un lieu, sans que la phrase en ait besoin (pas de cc:'lieu' au lexique)
/* adjectifs dont la forme est aussi celle d'un verbe hors lexique (calmer, polir, contenter, griser, violenter) ou d'un nom (le propre) */
const GRAM_ADJHOMO = Object.freeze(['calme', 'calmes', 'poli', 'polie', 'polis', 'polies', 'propre', 'propres', 'contente', 'contentes', 'grise', 'grises', 'violente', 'violentes']);
const GRAM_NATSET = Object.freeze(GRAM_NATS.map(x => x.id)); // ni 'prep+det', ni conj
const GRAM_PPFORMS = Object.freeze(new Set(GRAM_ADJ.filter(a => GRAM_PPLIKE.has(a.id)).flatMap(a => [a.ms, a.fs, a.mp, a.fp])));
/* cibles admissibles de la phrase : [{ tgt:[ids], ans }] ; tout ce qui se discute est écarté (voir CIBLES ÉCARTÉES) */
function gramTargets(s, target) {
  const T = s.tokens, W = T.map(t => t.w.toLowerCase());
  if (target === 'nat') return T.filter((t, i) => GRAM_NATSET.includes(t.nature) && !['ne', 'n’', 'tous'].includes(W[i]) && !(W[i] === 'de' && t.nature === 'det') && !GRAM_PPFORMS.has(W[i]) && !GRAM_ADJHOMO.includes(W[i]) && !(W[i] === 'soir' && W[i - 1] === 'hier'))
    .map(t => ({ tgt: [t.id], ans: t.nature }));
  const v = GRAM_IX.verb[s.vid], { subj, verb, cplts, cfn } = s.groups;
  const glued = new Set(); cplts.forEach((g, k) => { const nx = cplts[k + 1]; if (cfn[k] === 'cod' && g.length > 1 && cfn[k + 1] === 'ccl' && nx[0] === g[g.length - 1] + 1) glued.add(g[0]).add(nx[0]); }); // COD nominal + lieu collé
  return [{ tgt: subj.slice(), ans: 'sujet' }, ...cplts.map((g, k) => ({ tgt: g.slice(), ans: cfn[k] }))]
    .filter(c => !glued.has(c.tgt[0]) && !(c.ans === 'ccl' && v.cc) && !(c.ans === 'ccl' && GRAM_LIEUX.includes(v.id)) && !(c.ans === 'sujet' && subj[0] > verb[0] && s.tense === 'present' && !W[verb[0]].endsWith('nt') && GRAM_IMPER.includes(v.id)) && !(c.ans === 'cct' && !cfn.includes('cod') && W[c.tgt[0]] === 'le' && verb.includes(c.tgt[0] - 1)));
}
/* poids des réponses (pronom et préposition n'existent pas dans tous les gabarits ; le sujet existe dans tous) ; la réponse de la question précédente est rendue rare (série variée) */
const GRAM_WANTW = Object.freeze({ det: 1, nom: 1, adj: 1, verbe: 1, pron: 1.5, adv: 1, prep: 1.2, sujet: 0.75, cod: 1, ccl: 1, cct: 1, attr: 1 }), GRAM_SAMEKEEP = Object.freeze({ nat: 0.3, fn: 0.15 });
/* anti-devinette par rejet : probabilité de garder une cible trop facile à deviner sans analyser */
function gramMarkKeep(s, target, c) {
  if (target === 'nat') return c.ans === 'pron' && s.groups.subj.includes(c.tgt[0]) ? 0.3 : 1; // pronom sujet (liste apprise par cœur) : le/la/les pronom COD doit revenir souvent, sinon « le = déterminant » gagne
  return c.ans === 'sujet' && c.tgt[c.tgt.length - 1] + 1 === s.groups.verb[0] ? 0.5 : 1; // « collé avant le verbe = sujet »
}
/* tirage pondéré dans [[valeur, poids]…] */
function gramWeighted(rng, a) { let r = gramR(rng) * a.reduce((x, y) => x + y[1], 0); for (const [v, w] of a) { if (r < w) return v; r -= w; } return a[a.length - 1][0]; }
function gramGenerateMark(p, gab, target, rng, avoid) {
  const av = String(avoid || '').split('|'), sub = GRAM_GABS[1].includes(gab) ? 1 : 3, ids = GRAM_WANTS[target][gab].split(' ');
  const clash = s => s.text === av[5] || (av[2] === gab && av[4] === s.vid);
  const round = (r, n) => { // une réponse voulue, puis au plus n phrases pour la trouver
    const want = gramWeighted(r, ids.map(id => [id, GRAM_WANTW[id] * (id === av[7] ? GRAM_SAMEKEEP[target] : 1)]));
    for (let i = 0; i < n; i++) {
      const s = gramBuild(sub, gab, target, r, gramMod(sub, gab, r), want === 'attr' || (want === 'adj' && gramFits(GRAM_IX.verb.etre, gab) && gramCoin(r, 0.25)) ? 'etre' : null); if (!s || clash(s)) continue;
      const c = gramPick(r, gramTargets(s, target).filter(x => x.ans === want)); if (!c || gramR(r) >= gramMarkKeep(s, target, c)) continue;
      return Object.assign(s, { p, key: ['ana', p, gab, target, s.vid, s.text, c.tgt.join(','), c.ans].join('|'), tgt: c.tgt, ans: c.ans });
    }
    return null;
  };
  for (let k = 0; k < 12; k++) { const s = round(rng, 100); if (s) return s; }
  const fixed = gramLcg(p * 7919 + gab.length * 104729 + 3); // rng dégénéré : tirage déterministe à graine fixe
  for (let k = 0; k < 200; k++) { const s = round(fixed, 100); if (s) return s; }
  throw new Error('Aucune phrase pour P' + p + ' ' + gab + ' ' + target);
}

function gramGenerate(p, gab, target, rng = Math.random, avoid = '') {
  if (!Object.prototype.hasOwnProperty.call(GRAM_GABS, p) || !GRAM_GABS[p].includes(gab) || !(p === 1 ? target === 'verb' : p === 2 ? target === 'subj' : p === 3 ? target === 'verb' || target === 'subj' : target === (p === 4 ? 'nat' : 'fn')))
    throw new RangeError('Gabarit ou cible inconnus : P' + p + ' ' + gab + ' ' + target);
  if (p > 3) return gramGenerateMark(p, gab, target, rng, avoid);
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
  if (!Number.isInteger(p) || p < 1 || p > 5) throw new RangeError('Palier hors 1..5 : ' + String(p));
  if (p > 3) return gramGenerate(p, gramPick(rng, GRAM_GABS[p]), p === 4 ? 'nat' : 'fn', rng, avoid);
  const gab = p < 3 && gramCoin(rng, GRAM_P2CCSV) ? 'ccsv' : gramPick(rng, p < 3 ? GRAM_GABS[p].filter(g => g !== 'ccsv') : GRAM_GABS[p]), target = p === 1 ? 'verb' : p === 2 ? 'subj' : gramCoin(rng) ? 'verb' : 'subj';
  return gramGenerate(p, gab, target, rng, avoid);
}

/* =====================================================================================================================
   PARTIE 2 — run, diagnostics, état et séries (lot 1, tâche 3).

   CONTRAT DU RUN
   createGramRun(sentence) → { layout:{ tokens:[{ id, w, glue }], target }, toggle(id), validate(), active(), state(), done(), result() }
   - layout.tokens : SEULEMENT id, w, glue (ni nature, ni groupe, ni clé) ; target ('verb'|'subj') n'y figure que pour que l'écran formule le bouton : il est déjà public dans la question.
     Tous les mots sont des boutons, y compris ne, n’, pas et les adverbes de fréquence (« mots-outils », hors de tout groupe) : les toucher ne révèle rien, c'est une mauvaise sélection comme une autre.
   - toggle(id) : sélectionne / désélectionne un mot ; renvoie true si le mot est maintenant sélectionné, false sinon (et pour un id inconnu ou une fois la question finie : rien ne change).
     Un doublon ne s'ajoute pas. La sélection se COMPARE comme un ENSEMBLE d'ids (jamais par contiguïté ni par ordre de saisie) : « a souvent dormi » = [a, dormi] même si pas / un adverbe / un pronom s'intercale.
   - validate() : { status:'ok' } | { status:'wrong', code, msg } (1ᵉʳ échec) | { status:'revealed', code, msg, explain, reveal:[ids] } (2ᵉ échec : la bonne sélection est publiée et la question se termine)
     | { status:'refused', code:'empty', msg } (rien de sélectionné : refus NON compté, aucun essai consommé) | { status:'ignored' } (question déjà terminée). Après un 1ᵉʳ échec, la sélection reste en place.
   - active() → { kind:'verb'|'subj', question } (null une fois terminée). La question ne dépend JAMAIS de la phrase : verbe « Touche le verbe (tous les mots qui le forment). » ;
     sujet « Touche le sujet du verbe. Pose-toi la question : Qui est-ce qui … ? ». La question propre à la phrase (« Qui est-ce qui range ? ») n'apparaît qu'APRÈS une erreur (msg, explain).
   - state() → { status:'pending'|'wrong'|'ok'|'revealed', selected:[ids dans l'ordre de la phrase], tries } ; une fois révélée, selected = la bonne sélection.
   - result() → { ok, errors:[{ code }] } : une entrée par validation fausse (au plus 2) ; ok vrai ssi aucune erreur. Une question = une phrase = une cible = une étape.

   DIAGNOSTICS (gramDiagnose(sentence, selection) → { ok:true } | { ok:false, code } ; messages : gramMsg)
   Classés par CALCUL : ensembles d'ids de la sélection contre groups.subj / groups.verb / groups.cplts et natures des mots ; jamais de chaîne écrite par phrase. Mot-outil = mot dans AUCUN groupe.
   Chaque liste est parcourue dans l'ordre, la 1ʳᵉ règle vraie gagne (GRAM_VRULES, GRAM_SRULES : c'est l'ordre de précédence, testé par mutation dans tests/t95.js).
   verbe : verb-tool-word (un mot-outil est sélectionné) › verb-aux-only (seul l'auxiliaire) › verb-pp-only (seul le participe) › verb-is-subj (que des mots du sujet)
           › verb-is-noun (aucun mot du verbe et au moins un nom) › verb-other.
   sujet : subj-tool-word › subj-includes-verb-cplt (touche le sujet ET d'autres mots : verbe ou complément) › subj-is-verb (que le verbe) › subj-is-cplt (que des compléments)
           › subj-other (aucun mot du sujet, autre mélange) › subj-partial-coord (sujets coordonnés : un nom noyau ou « et » manque, au moins un noyau est pris) › subj-only-cn (que des mots du complément du nom « de … »)
           › subj-missing-head (aucun nom noyau) › subj-is-noun-only (le seul nom noyau, groupe plus long) › subj-missing-cn (noyau pris mais un mot du complément du nom manque)
           › subj-incomplete (reste : la sélection est DANS le sujet, noyau compris, mais il manque un déterminant ou un adjectif). subj-other ne reste donc que pour une sélection sans aucun mot du sujet.
   Noyau : le 1ᵉʳ nom du groupe sujet, ou chaque nom AVANT le complément du nom d'un sujet coordonné (présence d'un mot de nature conj). Les codes subj-is-verb, subj-is-cplt, subj-partial-coord, subj-missing-cn, subj-only-cn et subj-incomplete
   s'ajoutent à la liste du plan (verb-tool-word et subj-tool-word : décision du contrôleur). Phrase mal formée (cible inconnue, groupe vide) : TypeError.

   ÉTAT : GRAM_SERIES = 5 (série), GRAM_PASS = 4 (réussites pour passer), GRAM_LIVEP = 3 (paliers jouables au lot 1), GRAM_MAXP = 5, GRAM_MAXR = 4 ; db.activity.gram[fam] = { p, r, done, m?, t? } pour fam ∈ GRAM_FAMS
   (même forme que geo et que conv, normalisée dans migrate et fusionnée dans applyBackup par core.js : normGram / mergeGram). Cette section est la seule de gram.js qui lit `db`.
   Le palier débloqué plafonne à GRAM_LIVEP + 1 (= 4 : « Bientôt » à l'écran) ; la maîtrise `m` n'est atteignable qu'à p = GRAM_MAXP. Un p = 4 ou 5 lu dans une sauvegarde plus récente reste intact.
   ===================================================================================================================== */
const GRAM_SERIES = 5, GRAM_PASS = 4, GRAM_LIVEP = 3, GRAM_MAXP = 5, GRAM_MAXR = GRAM_SERIES - 1, GRAM_FAMS = Object.freeze(['ana', 'acc']); // core.js (normGram) en garde des littéraux (5, 4, ['ana','acc']) : tests/t95.js
const GRAM_Q = Object.freeze({ verb: 'Touche le verbe (tous les mots qui le forment).', subj: 'Touche le sujet du verbe. Pose-toi la question : Qui est-ce qui … ?' });

/* contexte d'analyse : rôle de chaque mot (subj | verb | cplt | tool), noyaux, mots du complément du nom */
function gramCtx(s, sel) {
  if (!s || !Array.isArray(s.tokens) || !s.groups || !Array.isArray(s.groups.subj) || !Array.isArray(s.groups.verb) || !s.groups.subj.length || !s.groups.verb.length) throw new TypeError('Phrase mal formée');
  if (s.target !== 'verb' && s.target !== 'subj') throw new TypeError('Cible inconnue : ' + String(s.target));
  const role = Object.create(null); s.tokens.forEach(t => { role[t.id] = 'tool'; });
  (s.groups.cplts || []).forEach(g => g.forEach(i => { role[i] = 'cplt'; })); s.groups.subj.forEach(i => { role[i] = 'subj'; }); s.groups.verb.forEach(i => { role[i] = 'verb'; });
  const tok = Object.create(null); s.tokens.forEach(t => { tok[t.id] = t; });
  const SU = s.groups.subj.slice().sort((a, b) => a - b), V = s.groups.verb.slice().sort((a, b) => a - b);
  const nat = i => tok[i].nature, coord = SU.some(i => nat(i) === 'conj'), cnAt = SU.findIndex(i => nat(i) === 'prep' || nat(i) === 'prep+det'), cn = cnAt < 0 ? [] : SU.slice(cnAt);
  const noms = (cnAt < 0 ? SU : SU.slice(0, cnAt)).filter(i => nat(i) === 'nom'), heads = coord ? noms : noms.slice(0, 1); // un nom du complément du nom n'est jamais un noyau
  const S = new Set(sel), has = a => a.filter(i => S.has(i));
  return { s, tok, role, SU, V, S, sel: [...sel].sort((a, b) => a - b), nat, heads, coord, cn, conj: SU.filter(i => nat(i) === 'conj'),
    all: a => sel.length > 0 && sel.every(i => a.includes(i)), any: a => has(a).length > 0, ofRole: r => sel.every(i => role[i] === r), anyRole: r => sel.some(i => role[i] === r) };
}
/* deux sélections sont égales si elles ont les MÊMES ids (ensemble) : jamais par contiguïté ni par ordre */
const gramSameSet = (a, b) => a.length === b.length && a.every(i => b.includes(i));
/* précédence : la 1ʳᵉ règle vraie gagne (tableaux modifiables exprès : tests/t95.js les renverse pour vérifier que l'ordre compte) */
const GRAM_VRULES = [
  ['verb-tool-word', c => c.anyRole('tool')],
  ['verb-aux-only', c => c.V.length === 2 && c.sel.length === 1 && c.S.has(c.V[0])],
  ['verb-pp-only', c => c.V.length === 2 && c.sel.length === 1 && c.S.has(c.V[1])],
  ['verb-is-subj', c => c.ofRole('subj')],
  ['verb-is-noun', c => !c.any(c.V) && c.sel.some(i => c.nat(i) === 'nom')],
  ['verb-other', () => true]
];
const GRAM_SRULES = [
  ['subj-tool-word', c => c.anyRole('tool')],
  ['subj-includes-verb-cplt', c => c.any(c.SU) && c.sel.some(i => !c.SU.includes(i))],
  ['subj-is-verb', c => !c.any(c.SU) && c.all(c.V)],
  ['subj-is-cplt', c => !c.any(c.SU) && c.ofRole('cplt')],
  ['subj-other', c => !c.any(c.SU)],
  ['subj-partial-coord', c => c.coord && c.any(c.heads) && (c.heads.some(i => !c.S.has(i)) || c.conj.some(i => !c.S.has(i)))],
  ['subj-only-cn', c => c.cn.length > 0 && c.sel.every(i => c.cn.includes(i))],
  ['subj-missing-head', c => !c.any(c.heads)],
  ['subj-is-noun-only', c => c.sel.length === 1 && c.heads.length === 1 && c.S.has(c.heads[0])],
  ['subj-missing-cn', c => c.cn.length > 0 && c.S.has(c.heads[0]) && c.cn.some(i => !c.S.has(i))],
  ['subj-incomplete', () => true]
];
function gramDiagnose(s, selection) {
  const sel = [...new Set((Array.isArray(selection) ? selection : []).filter(Number.isInteger))].sort((a, b) => a - b), c = gramCtx(s, sel);
  if (gramSameSet(sel, s.target === 'verb' ? c.V : c.SU)) return { ok: true };
  return { ok: false, code: (s.target === 'verb' ? GRAM_VRULES : GRAM_SRULES).find(r => r[1](c))[0] };
}
/* texte d'un ensemble de mots : un mot n'est collé au précédent (élision « n’ » + « entrent ») que si le mot précédent DE LA PHRASE est aussi dans l'ensemble ; sinon une espace */
function gramWords(s, ids) { let prev = null; return s.tokens.filter(t => ids.includes(t.id)).map(t => { const r = (prev && t.glue && prev.id === t.id - 1 ? '' : prev ? ' ' : '') + t.w; prev = t; return r; }).join(''); }
/* messages : ils portent la question à se poser ; la question propre à la phrase n'apparaît qu'ici (après une erreur) */
const gramQuote = a => a.map(w => '« ' + w + ' »').join(', ');
const GRAM_NEGW = Object.freeze(['ne', 'n’', 'pas']);
const GRAM_CCTIME = Object.freeze(new Set(GRAM_CC.filter(c => c.kind === 'temps').map(c => c.w.replace(/'/g, '’').toLowerCase())));
const GRAM_POSS3 = Object.freeze({ mon: 's', ma: 's', mes: 'p', ton: 's', ta: 's', tes: 'p', notre: 's', nos: 'p', votre: 's', vos: 'p', leur: 's', leurs: 'p' }); // possessifs d'une autre personne que « il » : n'existent pas dans la question
const GRAM_PLAIN = Object.freeze(['etre', 'avoir', 'aller', 'faire']); // verbes dont la question « Qui est-ce qui est ? » resterait vide : on y ajoute ce qui suit le verbe
/* texte de la question de la phrase : « Qui est-ce qui … ? ». Verbe à la 3ᵉ personne du singulier du même temps (qv, privé), négation et pronom COD gardés, suite du verbe pour être, avoir, aller, faire
   (attribut mis au masculin singulier, complément tel quel). Calculé depuis les annotations : fenêtre = entre le sujet et le verbe, verbe, mots-outils qui le suivent. */
function gramQtext(s, c) {
  const V = c.V, parts = typeof s.qv === 'string' && s.qv ? s.qv.split(' ') : null, last = V[V.length - 1], sEnd = c.SU[c.SU.length - 1];
  const form = id => parts && parts.length === V.length && V.includes(id) ? parts[V.indexOf(id)] : c.tok[id].w;
  const from = sEnd < V[0] ? sEnd + 1 : V[0];
  let to = last; while (c.tok[to + 1] && c.role[to + 1] === 'tool') to++;
  const ids = s.tokens.map(t => t.id).filter(i => i >= from && i <= to && !c.SU.includes(i));
  const out = ids.map(i => ({ id: i, w: V.includes(i) ? form(i) : c.tok[i].w }));
  const pron = ids.some(i => c.role[i] === 'cplt');
  if (GRAM_PLAIN.includes(s.vid) && !pron) { // ce qui suit le verbe : le 1ᵉʳ groupe de complément (attribut, COD, lieu), sauf un complément de temps
    const g = (s.groups.cplts || []).filter(x => x[0] > to)[0];
    if (g) {
      const txt = gramWords(s, g).toLowerCase();
      if (!GRAM_CCTIME.has(txt)) g.forEach(i => { let w = c.tok[i].w;
        if (s.vid === 'etre' && g.length === 1 && c.nat(i) === 'adj') { const a = GRAM_ADJ.find(x => [x.ms, x.fs, x.mp, x.fp].includes(w.toLowerCase())); if (a) w = a.ms; } // attribut : masculin singulier
        out.push({ id: i, w }); });
    }
  }
  /* possessifs de l'objet : la question est à la 3ᵉ personne du singulier (« a leurs lapins » → « a ses lapins ») */
  out.forEach(t => { const k = GRAM_POSS3[t.w.toLowerCase()]; if (!k) return; const at = out.indexOf(t), nn = out.slice(at + 1).find(x => c.nat(x.id) === 'nom'), n = nn && GRAM_NOUNS.find(x => x.sg === nn.w || x.pl === nn.w), nx = out[at + 1];
    if (k === 'p') t.w = 'ses'; else if (n) t.w = n.genre === 'f' && !(nx && GRAM_VOYELLE.test(nx.w) || (nx === nn && n.h === 'muet')) ? 'sa' : 'son'; });
  /* « ne » / « n’ » selon le mot suivant (jamais « ne est ») */
  const glue = out.map(t => c.tok[t.id].glue);
  out.forEach((t, i) => { if (!/^n(e|’)$/i.test(t.w) || !out[i + 1]) return; const nx = out[i + 1], v = GRAM_VOYELLE.test(nx.w); t.w = v ? 'n’' : 'ne'; glue[i + 1] = v; });
  let prev = null;
  return out.map((t, i) => { const w = t.id === 0 ? t.w[0].toLowerCase() + t.w.slice(1) : t.w, r = (prev && glue[i] && prev.id === t.id - 1 ? '' : prev ? ' ' : '') + w; prev = t; return r; }).join('');
}
const gramQuestion = (s, c) => 'Qui est-ce qui ' + gramQtext(s, c) + ' ?';
const gramIsPrep = (c, ids) => ids.length > 0 && ids.every(i => c.nat(i) === 'prep' || c.nat(i) === 'prep+det');
function gramMsg(s, code, selection) {
  const c = gramCtx(s, selection), w = '« ' + gramWords(s, c.sel) + ' »', Q = gramQuestion(s, c);
  const toolIds = c.sel.filter(i => c.role[i] === 'tool'), negs = toolIds.filter(i => GRAM_NEGW.includes(c.tok[i].w.toLowerCase())).map(i => c.tok[i].w), advs = toolIds.filter(i => !GRAM_NEGW.includes(c.tok[i].w.toLowerCase())).map(i => c.tok[i].w);
  const toolText = tail => [negs.length ? gramQuote(negs) + (negs.length > 1 ? ' font' : ' fait') + ' partie de « ne … pas », qui encadre le verbe ' + tail + '.' : '',
    advs.length ? gramQuote(advs) + (advs.length > 1 ? ' sont des adverbes : ils accompagnent' : ' est un adverbe : il accompagne') + ' le verbe ' + tail + '.' : ''].filter(Boolean).join(' ');
  const nounIds = c.sel.filter(i => c.nat(i) === 'nom'), nouns = gramQuote(nounIds.map(i => c.tok[i].w)), noun1 = nounIds.length === 1;
  const whole = gramSameSet(c.sel, c.SU), attr = c.sel.length > 0 && c.sel.every(i => (s.groups.cplts || []).some(g => g.length === 1 && g[0] === i && c.nat(i) === 'adj')), part = c.V.length === 2 && c.sel.length < 2;
  const cnNote = c.cn.length ? ' et son complément du nom' : '';
  const M = {
    'verb-tool-word': toolText('sans être le verbe') + ' Quel mot dit l’action ou l’état, celui qui se conjugue ?',
    'verb-aux-only': w + ' est l’auxiliaire : il fait partie du verbe mais ne suffit pas. Au passé composé, le verbe est formé de deux mots. Quel est l’autre mot du verbe (le participe passé) ?',
    'verb-pp-only': w + ' est le participe passé : il fait partie du verbe mais ne suffit pas. Au passé composé, le verbe est formé de deux mots. Quel est l’autre mot du verbe (l’auxiliaire avoir ou être) ?',
    'verb-is-subj': whole ? w + ' dit de qui ou de quoi on parle : c’est le sujet, pas le verbe. Pose-toi la question : que fait (ou comment est) ce sujet ? Le mot qui répond est le verbe.'
      : gramIsPrep(c, c.sel) ? w + ' est un petit mot de liaison (une préposition) qui fait partie du groupe sujet : ce n’est pas le verbe. Pose-toi la question : que fait (ou comment est) le sujet ?'
      : w + ' fait partie du groupe sujet (de qui ou de quoi on parle) : ce n’est pas le verbe. Pose-toi la question : que fait (ou comment est) ce sujet ? Le mot qui répond est le verbe.',
    'verb-is-noun': nouns + (noun1 ? ' est un nom' : ' sont des noms') + ' : un nom désigne une personne, un animal ou une chose. Le verbe dit l’action ou l’état et se conjugue. Change le temps (hier, demain) : quel mot change ?',
    'verb-other': w + ' n’est pas (ou pas seulement) le verbe. Le verbe dit ce que fait le sujet ou comment il est. Mets la phrase à un autre temps (hier, demain) : quels mots changent ? Ils forment le verbe.',
    'subj-tool-word': toolText('sans faire partie du sujet') + ' Pose-toi la question : ' + Q,
    'subj-includes-verb-cplt': 'Ta sélection contient des mots qui ne sont pas dans le sujet (le verbe ou un complément : où ? quand ? quoi ?). Le sujet répond à la question : ' + Q + ' Garde seulement le groupe qui répond.',
    'subj-is-verb': part ? w + ' fait partie du verbe (au passé composé, le verbe a deux mots) : il dit ce que fait le sujet, il n’est pas le sujet. Pose-toi la question : ' + Q : w + ' est le verbe : il dit ce que fait le sujet, il n’est pas le sujet. Pose-toi la question : ' + Q,
    'subj-is-cplt': attr ? w + ' dit comment est le sujet (c’est un attribut du sujet) : ce n’est pas le sujet. Pose-toi la question : ' + Q
      : gramIsPrep(c, c.sel) ? w + ' est un petit mot de liaison (une préposition) : il introduit un complément (où ? quand ?), ce n’est pas le sujet. Pose-toi la question : ' + Q
      : w + ' complète le verbe (il dit où, quand ou quoi) : ce n’est pas le sujet. Pose-toi la question : ' + Q,
    'subj-other': w + ' n’est pas le sujet. Pose-toi la question : ' + Q + ' Le sujet est le groupe qui répond.',
    'subj-partial-coord': 'Il y a plusieurs sujets : le groupe sujet peut contenir « et ». Pose-toi la question : ' + Q + ' Prends tous les mots du groupe qui répond, jusqu’au bout.',
    'subj-only-cn': gramIsPrep(c, c.sel) ? w + ' est un petit mot de liaison (une préposition) : il fait partie du groupe sujet, mais il ne peut pas être toute la réponse. Pose-toi la question : ' + Q
      : w + ' complète le nom (complément du nom) : il fait partie du sujet, mais le sujet est le nom qu’il complète avec tout son groupe. Pose-toi la question : ' + Q,
    'subj-missing-head': 'Il manque le nom (ou le pronom) dont on parle : c’est le noyau du sujet. Pose-toi la question : ' + Q,
    'subj-is-noun-only': 'Le nom tout seul ne suffit pas : le sujet est le groupe entier, avec son déterminant, ses adjectifs' + cnNote + '. Pose-toi la question : ' + Q,
    'subj-missing-cn': 'Il manque un mot du groupe sujet : un complément du nom (introduit par « de », « du »…) appartient au sujet. Pose-toi la question : ' + Q,
    'subj-incomplete': w + ' fait partie du sujet, mais il est incomplet. Il manque des mots : le sujet est tout le groupe qui fait l’action (déterminant, adjectifs' + (c.cn.length ? ', complément du nom' : '') + '). Pose-toi la question : ' + Q
  };
  return M[code];
}
/* explication après le 2ᵉ échec : la bonne réponse et la façon de la trouver (calculée depuis les groupes de CETTE phrase ; « ne … pas » et adverbes cités seulement s'ils y sont) */
function gramExplain(s) {
  const c = gramCtx(s, []), vw = gramWords(s, c.V), sw = gramWords(s, c.SU), tools = s.tokens.filter(t => c.role[t.id] === 'tool').map(t => t.w);
  const neg = tools.some(x => GRAM_NEGW.includes(x.toLowerCase())), advs = tools.filter(x => !GRAM_NEGW.includes(x.toLowerCase()));
  if (s.target === 'verb') return 'Le verbe est « ' + vw + ' ». ' + (c.V.length > 1 ? 'Au passé composé il est formé de deux mots (l’auxiliaire et le participe)' + (tools.length ? ', même si d’autres mots s’y glissent' : '') + '. ' : 'C’est le mot qui change quand on change le temps (hier, demain). ')
    + (neg ? '« ne … pas » encadre le verbe mais n’en fait pas partie. ' : '') + (advs.length ? (advs.length > 1 ? 'Les adverbes ' : 'L’adverbe ') + gramQuote(advs) + (advs.length > 1 ? ' accompagnent' : ' accompagne') + ' le verbe mais n’en ' + (advs.length > 1 ? 'font' : 'fait') + ' pas partie. ' : '') + 'Le verbe dit ce que fait le sujet ou comment il est.';
  return gramQuestion(s, c) + ' C’est « ' + sw + ' ». Le sujet est tout le groupe qui répond' + (c.cn.length ? ' : son complément du nom (« ' + gramWords(s, c.cn) + ' ») en fait partie' : '') + (c.coord ? ' ; les sujets coordonnés avec « et » sont tous dans le sujet' : '') + '. '
    + (c.SU[0] > c.V[0] ? 'Ici le sujet est placé après le verbe. ' : '') + 'Le sujet ne comprend jamais un complément du verbe (où ? quand ? quoi ?)' + (neg ? ', ni « ne … pas »' : '') + (advs.length ? ', ni ' + (advs.length > 1 ? 'les adverbes ' : 'l’adverbe ') + gramQuote(advs) : '') + '.';
}

function createGramRun(sentence) {
  gramCtx(sentence, []); // refuse une phrase mal formée
  const s = JSON.parse(JSON.stringify(sentence)), // copie : aucune référence vivante à la phrase de l'appelant
     ids = s.tokens.map(t => t.id), want = (s.target === 'verb' ? s.groups.verb : s.groups.subj).slice().sort((a, b) => a - b), sel = [], errors = [];
  let status = 'pending', tries = 0, over = false;
  const ordered = () => ids.filter(i => sel.includes(i));
  const run = {
    layout: { tokens: s.tokens.map(t => ({ id: t.id, w: t.w, glue: !!t.glue })), target: s.target },
    toggle(id) {
      if (over || !ids.includes(id)) return false;
      const k = sel.indexOf(id); if (k >= 0) { sel.splice(k, 1); return false; }
      sel.push(id); return true;
    },
    validate() {
      if (over) return { status: 'ignored' };
      if (!sel.length) return { status: 'refused', code: 'empty', msg: 'Touche d’abord un ou plusieurs mots.' };
      const d = gramDiagnose(s, sel);
      if (d.ok) { status = 'ok'; over = true; return { status: 'ok' }; }
      tries++; errors.push({ code: d.code });
      const msg = gramMsg(s, d.code, sel);
      if (tries >= 2) { over = true; status = 'revealed'; sel.length = 0; sel.push(...want); return { status: 'revealed', code: d.code, msg, explain: gramExplain(s), reveal: want.slice() }; }
      status = 'wrong'; return { status: 'wrong', code: d.code, msg };
    },
    active: () => over ? null : { kind: s.target, question: GRAM_Q[s.target] },
    state: () => ({ status, selected: ordered(), tries }),
    done: () => over,
    result: () => ({ ok: over && errors.length === 0, errors: errors.map(e => ({ code: e.code })) })
  };
  return run;
}

/* ---------- État : paliers et séries (seule section qui lit `db`) ---------- */
function gramCheckFam(fam) { if (!GRAM_FAMS.includes(fam)) throw new RangeError('Famille inconnue : ' + String(fam)); }
function gramState(fam) {
  gramCheckFam(fam);
  const c = db.activity && db.activity.gram && typeof db.activity.gram === 'object' && db.activity.gram[fam];
  if (!c || typeof c !== 'object' || Array.isArray(c)) return { p: 1, r: [], done: 0, mastered: false };
  const p = Number.isInteger(c.p) ? Math.min(GRAM_MAXP, Math.max(1, c.p)) : 1, t = normTrial(c, p, GRAM_MAXP, GRAM_MAXR);
  const st = { p, r: Array.isArray(c.r) ? c.r.filter(x => x === 0 || x === 1).slice(0, GRAM_MAXR) : [], done: Number.isInteger(c.done) && c.done > 0 ? c.done : 0, mastered: p === GRAM_MAXP && c.m === true };
  if (t) st.t = t; // essai libre en cours { p, r } (p > palier débloqué) ; absent sinon
  return st;
}
/* Une question terminée au palier `p` (1..GRAM_LIVEP ; ok = aucune erreur). Retourne { series, p, r, t } (p, r après coup ; t = résultats de l'essai libre au palier joué, [] sinon).
   Mêmes règles que convFinish / geoFinish (3.44.3) : série du palier débloqué = GRAM_SERIES questions, ≥ GRAM_PASS réussies → 'passed' et palier suivant, sinon 'failed' (r repart à []) ;
   essai libre (p > palier débloqué) : résultats dans t ; série d'essai réussie → palier p validé (p + 1 débloqué), ratée → t supprimé, rien d'autre ne bouge ; rejeu d'un palier plus bas : seul `done` avance.
   PLAFOND : le palier débloqué ne dépasse jamais GRAM_LIVEP + 1 (palier « Bientôt ») ; `m` seulement quand la série réussie est jouée à p = GRAM_MAXP (inatteignable au lot 1). */
function gramFinish(fam, p, ok) {
  gramCheckFam(fam);
  if (!Number.isInteger(p) || p < 1 || p > GRAM_LIVEP) throw new RangeError('Palier hors 1..' + GRAM_LIVEP + ' : ' + String(p));
  const cur = gramState(fam), top = Math.min(GRAM_MAXP, GRAM_LIVEP + 1); ok = !!ok;
  onQuizAnswered(ok); markActivity(); // XP quizOk si réussi ; l'effort compte pour l'objectif du jour et la série (une seule fois par appel)
  if (!db.activity.gram || typeof db.activity.gram !== 'object' || Array.isArray(db.activity.gram)) db.activity.gram = {};
  const next = { p: cur.p, r: cur.r.slice(), done: cur.done + 1 };
  if (cur.mastered) next.m = true;
  if (cur.t) next.t = { p: cur.t.p, r: cur.t.r.slice() };
  let series = 'continue';
  if (p === cur.p) {
    next.r.push(ok ? 1 : 0);
    if (next.r.length >= GRAM_SERIES) {
      const good = next.r.reduce((a, b) => a + b, 0);
      next.r = [];
      if (good >= GRAM_PASS) { series = 'passed'; if (cur.p >= GRAM_MAXP) next.m = true; else next.p = Math.min(top, cur.p + 1); } else series = 'failed';
    }
  } else if (p > cur.p) { // essai libre
    series = trialStep(cur, next, p, ok, GRAM_SERIES, GRAM_PASS);
    if (series === 'passed') { next.r = []; next.p = Math.min(top, p + 1); }
  } // palier plus bas : rejeu, seul `done` avance
  if (next.t && next.t.p <= next.p) delete next.t; // essai devenu sans objet
  db.activity.gram[fam] = next;
  save();
  return { series, p: next.p, r: next.r.slice(), t: next.t && next.t.p === p ? next.t.r.slice() : [] };
}
