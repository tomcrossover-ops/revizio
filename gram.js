/* Révizio — atelier de grammaire : le moteur. Fonctions pures (aucun accès à l'écran ni au stockage), `rng` injecté (défaut Math.random). Données : gramlex.js (lire son en-tête).
   Partie 1 (lot 1, tâche 2) : assembleur et générateur de phrases annotées, famille Analyser (`ana`), paliers 1 à 5 (4 et 5 : lot 2, tâche 1) ; famille Accorder (`acc`), paliers 1 à 5 (lot 3, tâches 1 et 2 : voir FAMILLE ACCORDER). Partie 2 (run, diagnostics, état et séries) : en bas, avec son contrat (la seule partie qui lit `db`).

   CONTRAT
   genGram(fam, p, rng = Math.random, avoid = '') → Sentence. fam = 'ana', p ∈ {1, 2, 3, 4, 5}, ou fam = 'acc', p ∈ {1, 2, 3, 4, 5} (entiers) ; sinon RangeError. Ce qui suit décrit 'ana'.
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
     CIBLES ÉCARTÉES (gramTargets). P4 : au, aux, du, des contractés ; et ; ne, n’ ; tous (« tous les jours ») ; de article (« de petits chats ») ; fatigué (participe ou adjectif) ; adjectifs homographes d'un verbe ou d'un nom (GRAM_ADJHOMO : calme, poli, propre, contente, grise, violent) ; soir dans « hier soir » ;
     bord (« au bord du chemin » : locution prépositive ?) ; fort après le verbe (« jouait mon ami fort » : adverbe ?).
     P5 : COD nominal ET CC de lieu quand le second suit immédiatement le premier (« regarde une fille dans la chambre » : complément du nom ?) ; les autres groupes de la phrase restent des cibles ;
     CC de lieu exigé par le verbe (aller, arriver, entrer, ranger : complément essentiel) ; « le matin / soir / mercredi / samedi » juste après un verbe sans COD (« Elle chante le soir » a la forme d'un COD) ;
     sujet inversé singulier au présent après jouer, sauter, chanter, pousser (GRAM_IMPER : « pousse le sapin » se lit aussi comme un ordre).
     Rejet (gramMarkKeep) : pronom sujet en P4 et sujet collé au verbe en P5 gardés moins souvent. Sondes : tests/t98.js ; vérificateur indépendant : tests/gramcheck2.js.

   FAMILLE ACCORDER (`acc`, P1 à P5 ; gramGenerateAcc) : une phrase (au présent, sauf P4 et P5), UN mot dont il manque la fin (« Les chevaux noir__ »), son DONNEUR (le mot qui commande l'accord) et sa fin.
     Sentence = { fam:'acc', p, gab, key, tense, text, tokens:[{ id, w, glue, nature }], gap:{ id, stem }, giver:[ids], chips:'p1'|'p23'|'p4'|'p5', ans, groups, vid (, noGiver:true) } ; text et tokens[gap.id].w portent « radical__ » ;
     groups et vid : comme pour 'ana' (« aussi » hors de tout groupe). Ni target, ni qv. SOLUTION, à ne jamais publier : giver, ans, groups, nature et key.
     key = 'acc|p|gab|id du trou|verbe|phrase COMPLÈTE|fin|radical|fin de la question précédente' (la clé contient la réponse). avoid : ni même phrase, ni même gabarit + verbe + fin, ni même gabarit + mot incomplet.
     gramGenerateAcc(p, gab|null, rng, avoid) : gabarit imposé (tests) ou tiré avec la fin voulue (GRAM_ACC_MIX). GRAM_ACC_CHIPS = { p1, p23, p4, p5 } : puces gelées, ordre fixe.
     giver : le ou les ids qui commandent l'accord. SUJETS COORDONNÉS : giver contient les DEUX noms noyaux ; toucher L'UN des deux est une bonne réponse (« et » et les autres mots sont faux) : le run teste l'appartenance, jamais l'égalité des listes.
       noGiver:true et giver:[] (P5 avec avoir seulement) : aucun mot ne commande l'accord. SOLUTION elle aussi, à ne jamais publier.
     Radical et fin : gramStem compare des formes ÉCRITES au lexique ; un mot dont les formes ne sont pas radical + une fin du palier n'entre pas (verbes en -ger, -cer, -yer, 2ᵉ et 3ᵉ groupes ; gentil, heureux, calme…).
     P1 adjgn : trou sur un adjectif épithète du sujet ou du COD ; donneur = le nom. nomgn : trou sur un nom pluriel (-s, -x, -aux) ; donneur = le déterminant (jamais « de », jamais « leurs »).
     P2 adj : sujet (pronom, ou GN avec ou sans adjectif) juste avant le verbe ; donneur = nom noyau ou pronom.
     P3 cn : « Les chiens de mon voisin saut__ » (jamais d'adjectif après le complément du nom) ; coord : « Le chat et la poule jou__ », donneur = les DEUX noms (sans « et ») ; sep : ne et/ou pronom COD avant le verbe ;
     adv : « Les voisines aussi chant__ » (seule place naturelle d'un adverbe entre sujet et verbe sans virgule ; sujet défini, sans adjectif après le nom : « contentes aussi » se lirait de travers).
     P4 attr : « Les filles de ma voisine sont content__ » : être au présent, à l'imparfait ou au futur ; donneur = noyau(x) du sujet. Sujet : il, elle, ils, elles (jamais je, tu, nous, vous : le genre n'est pas écrit), nom, nom + complément
       du nom (d'un autre genre ou nombre le plus souvent), noms coordonnés (masculin dès qu'un nom est masculin). avoid : pas deux fois le même mot incomplet (le verbe, toujours être, ne compte pas).
     P5 pce : « Les filles sont tomb__ » (aller, arriver, entrer, tomber), même règle d'accord, mêmes sujets ; pca : « Les filles ont mang__ la tarte » : ans 'é', aucun donneur, jamais de COD avant le verbe, sujets de toute personne,
       surtout féminins ou pluriels. Participes en -é seulement (radical + é, ée, és, ées). Adverbe ou « pas » possible entre l'auxiliaire et le participe. avoir ≈ 36 % des phrases : au-delà, « é » dépasserait 45 % ou l'auxiliaire seul 55 %.
     SENS P4 ET P5 (gramAccSane45, en plus de gramAccSane) : attributs vraisemblables (« le poème est grand », « il est joli », « la tortue est bruyante » : non), futur sans « le matin », « a aimé » pour un aliment, un écrit ou une image,
       ni « toujours tombé » ni « souvent arrivé », « l'orage est tombé », « hier l'arbre a poussé », « le loup a mangé la salade », « chercher le pain », « la sœur de mon frère ».
     AMBIGUÏTÉS ÉCARTÉES : noms dont une autre puce fait aussi un pluriel (GRAM_ACC_TWIN : « Les cousin__ » → cousins ou cousines, « Les table__ » → tables ou tableaux, « Les trav__ » → travaux ou traves) ; après un COD, adjectif qui irait aussi au sujet
     (« La fille regarde le chien content__ ») et « fort » (adverbe) ; « leur(s) » et « tous » n'apparaissent dans aucune phrase.
     SENS (gramAccSane, en plus de PLAUSIBILITÉ) : couleurs et températures vraisemblables, « joli » réservé aux filles, garçons, animaux et choses, pas de « aimer un… », ni aimer, avoir ou être (sauf humeur) avec un moment, etc.
     ANTI-DEVINETTE : poids de GRAM_ACC_MIX, fins des deux questions précédentes rendues rares (GRAM_ACC_SAMEKEEP), P2 : noms suivis d'un adjectif majoritaires (GRAM_ACC_P2), P3 : complément du nom de l'autre nombre 2 fois sur 3,
     P1 : « Le frère content__ » et « La sœur content__ » favorisés (gramAccKeep). En P2 le voisin EST le sujet ou son adjectif : sa dernière lettre aide forcément. Sondes : tests/t101.js, t102.js (P4, P5) ; vérificateur indépendant : tests/gramcheck3.js.

   ANTI-DEVINETTE (P1 à P3 d'Analyser) : rejet d'échantillons. Une phrase que réussit une stratégie naïve n'est gardée qu'avec la probabilité GRAM_HITKEEP ^ (poids des stratégies réussies) :
   verbe : 2ᵉ mot, mot le plus long, mot après le 1ᵉʳ déterminant, dernier mot, avant-dernier mot, mot avant le dernier dét./prép. (sinon dernier), mot avant le 2ᵉ dét./prép.
   (sinon dernier), dernier mot non précédé d'un déterminant, cascade « avant pas > avant l'adverbe > dernier mot libre » (poids 1 chacune) ; sujet : 1ᵉʳ groupe jusqu'au premier nom ou pronom, dont le cas « 1ᵉʳ mot » (poids 1,5),
   et en P3 le plus long morceau entre déterminants/prépositions/pronoms/verbes/adverbes (poids 1). tests/t94.js : sondes du brief ≤ 45 % par palier × gabarit × cible ;
   sondes fortes ≤ 55 % sur le mélange réel (P1 verbe, P3 verbe, P3 sujet).
   REPLI : après GRAM_TRIES tirages sans phrase acceptée, la première phrase valide tirée (même devinable) ; s'il n'y en a aucune (rng dégénéré), tirage déterministe
   par un générateur à graine fixe (gramLcg), puis Error (jamais atteint : tests/t94.js essaie chaque gabarit avec rng = 0, 0,999…, NaN, 1). */
'use strict';

const GRAM_GABS = Object.freeze({ 1: Object.freeze(['sv', 'svo', 'svcc', 'ccsv']), 2: Object.freeze(['sv', 'svo', 'svcc', 'ccsv']), 3: Object.freeze(['long', 'coord', 'sep', 'pc', 'inv']),
  4: Object.freeze(['sv', 'svo', 'svcc', 'ccsv', 'long', 'coord', 'sep', 'pc', 'inv']), 5: Object.freeze(['svo', 'svcc', 'ccsv', 'long', 'sep', 'pc', 'inv']),
  acc: Object.freeze({ 1: Object.freeze(['adjgn', 'nomgn']), 2: Object.freeze(['adj']), 3: Object.freeze(['cn', 'coord', 'sep', 'adv']), 4: Object.freeze(['attr']), 5: Object.freeze(['pce', 'pca']) }) }); // famille Accorder
/* puces des paliers 4 et 5, dans leur ordre FIXE (publié tel quel par le run) */
const gramChips = a => Object.freeze(a.map(([id, label]) => Object.freeze({ id, label })));
const GRAM_NATS = gramChips([['det', 'déterminant'], ['nom', 'nom'], ['adj', 'adjectif'], ['verbe', 'verbe'], ['pron', 'pronom'], ['adv', 'adverbe'], ['prep', 'préposition']]);
const GRAM_FNS = gramChips([['sujet', 'sujet'], ['cod', 'COD'], ['ccl', 'CC de lieu'], ['cct', 'CC de temps'], ['attr', 'attribut du sujet']]);
/* puces de la famille Accorder (fins de mot), ordre FIXE, identiques à chaque question d'un palier (P2 et P3 : p23) */
const GRAM_ACC_RIEN = [['rien', 'rien à ajouter']];
const GRAM_ACC_CHIPS = Object.freeze({ p1: gramChips([...GRAM_ACC_RIEN, ['e', 'e'], ['s', 's'], ['es', 'es'], ['x', 'x'], ['aux', 'aux']]), p23: gramChips([['e', 'e'], ['es', 'es'], ['ons', 'ons'], ['ez', 'ez'], ['ent', 'ent']]),
  p4: gramChips([...GRAM_ACC_RIEN, ['e', 'e'], ['s', 's'], ['es', 'es']]), p5: gramChips([['é', 'é'], ['ée', 'ée'], ['és', 'és'], ['ées', 'ées']]) });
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
/* only = id du seul verbe admis (P5 : être, pour un attribut) ; acc (famille Accorder, au présent sauf tense) = { tense?: temps, adj?: adjectif → bool (attribut admis), verb?: v → bool, subj?: (rng, v, t, ctx) → sujet, obj?: nom → bool (COD admis), after?: mots placés entre le sujet et le verbe } */
function gramBuild(p, gab, target, rng, mod = 'none', only = null, acc = null) {
  const wantPron = mod === 'pron' || mod === 'pronneg', negm = mod === 'neg' || mod === 'pronneg';
  const t = gramPick(rng, GRAM_THEMES), v = gramPick(rng, GRAM_IX.inTheme[t].filter(x => (!only || x.id === only) && (!acc || !acc.verb || acc.verb(x)) && gramFits(x, gab) && (!wantPron || (x.transitif && x.id !== 'avoir')) && (!negm || x.id !== 'avoir'))); if (!v) return null;
  const tense = gab === 'pc' ? 'pc' : acc && acc.tense ? acc.tense : p < 3 || acc ? 'present' : gramPick(rng, gab === 'inv' ? ['present', 'imparfait'] : ['present', 'imparfait', 'futur']);
  const ctx = { used: [], adj: [], neg: false, pers: 'il', own: null };
  const S = acc && acc.subj ? acc.subj(rng, v, t, ctx) : gab === 'long' ? gramSubjLong(rng, v, t, ctx, 'av') : gab === 'coord' ? gramSubjCoord(rng, v, t, ctx)
    : gab === 'inv' && gramCoin(rng, 0.35) ? gramSubjLong(rng, v, t, ctx, '') : gramSubjSimple(rng, v, t, ctx, gab === 'inv' ? 0 : p === 3 ? 0.2 : 0.3);
  if (!S) return null;
  ctx.pers = S.pers; ctx.own = null;
  /* variété de forme (tirée par gramMod) : négation, pronom COD avant le verbe, adverbe après le verbe ou en tête */
  const pron = wantPron, advI = mod === 'advI' ? gramPick(rng, GRAM_ADVI) : null, adv = mod === 'advA' ? gramPick(rng, tense === 'pc' ? GRAM_ADV : GRAM_ADV1) : null; ctx.neg = negm;
  /* COD, pronom COD ou attribut */
  let O = null;
  if (v.transitif) {
    const o = gramPick(rng, GRAM_NOUNS.filter(n => (!acc || !acc.obj || acc.obj(n)) && n.themes.includes(t) && v.objets.includes(n.classe) && !(v.objetsNon || []).includes(n.id) && !(S.animal && (v.objetsNonAnimal || []).includes(n.id)) && !ctx.used.includes(n.id)));
    if (!o) return null;
    const d = gramDetNum(rng, o, 'obj', ctx);
    if (pron) O = [{ w: d.num === 'p' ? 'les' : o.genre === 'f' ? 'la' : 'le', nature: 'pron' }]; // le nom tiré ne sert qu'à rendre le pronom plausible : il n'est pas écrit
    else { const gn = gramGN(rng, o, d, gramPick(rng, ['', '', '', '', 'ap', 'av']), ctx); if (!gn) return null; O = gn.parts; }
  } else if (v.attr) {
    const a = gramPick(rng, gramAdjs(S.cls, S.ids, null, ctx.adj).filter(x => !GRAM_PPLIKE.has(x.id)).filter(x => S.g || (x.ms === x.fs && x.mp === x.fp)).filter(x => !acc || !acc.adj || acc.adj(x))); if (!a) return null;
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
    seg('s', S.parts); seg('n', acc && acc.after); seg('n', neg); if (pron) seg('c', O, fnO);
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
const GRAM_ADJHOMO = Object.freeze(['calme', 'calmes', 'poli', 'polie', 'polis', 'polies', 'propre', 'propres', 'contente', 'contentes', 'grise', 'grises', 'violent', 'violente', 'violentes']);
const GRAM_NATSET = Object.freeze(GRAM_NATS.map(x => x.id)); // ni 'prep+det', ni conj
const GRAM_PPFORMS = Object.freeze(new Set(GRAM_ADJ.filter(a => GRAM_PPLIKE.has(a.id)).flatMap(a => [a.ms, a.fs, a.mp, a.fp])));
/* cibles admissibles de la phrase : [{ tgt:[ids], ans }] ; tout ce qui se discute est écarté (voir CIBLES ÉCARTÉES) */
function gramTargets(s, target) {
  const T = s.tokens, W = T.map(t => t.w.toLowerCase());
  if (target === 'nat') return T.filter((t, i) => GRAM_NATSET.includes(t.nature) && !['ne', 'n’', 'tous'].includes(W[i]) && !(W[i] === 'de' && t.nature === 'det') && !GRAM_PPFORMS.has(W[i]) && !GRAM_ADJHOMO.includes(W[i]) && W[i] !== 'bord' && !(W[i] === 'fort' && i > s.groups.verb[0]) && !(W[i] === 'soir' && W[i - 1] === 'hier'))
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

/* ---------- Famille Accorder, P1–P5 : une phrase, un mot dont il manque la fin (voir l'en-tête, FAMILLE ACCORDER) ---------- */
/* radical commun à des formes ÉCRITES au lexique, chacune = radical + sa fin ; null si ce n'est pas le cas (le mot n'entre pas) */
function gramStem(forms, ends) { const st = forms[0].slice(0, forms[0].length - ends[0].length); return st && forms.every((f, i) => f === st + ends[i]) ? st : null; }
const GRAM_ACC_VEND = Object.freeze(['e', 'es', 'e', 'ons', 'ez', 'ent']), GRAM_ACC_AEND = Object.freeze({ ms: '', fs: 'e', mp: 's', fp: 'es' });
const GRAM_ACC_VSTEM = new Map(GRAM_VERBS.map(v => [v.id, gramStem(v.forms.present, GRAM_ACC_VEND)]).filter(x => x[1]));
const GRAM_ACC_ASTEM = new Map(GRAM_ADJ.map(a => [a.id, gramStem([a.ms, a.fs, a.mp, a.fp], Object.values(GRAM_ACC_AEND))]).filter(x => x[1]));
/* participes en -é : radical + é, ée, és, ées (P5) ; attributs (P4) : adjectifs à radical, sauf ceux qui se lisent comme un participe (« sont fatigués ») */
const GRAM_ACC_PEND = Object.freeze({ ms: 'é', fs: 'ée', mp: 'és', fp: 'ées' });
const GRAM_ACC_PSTEM = new Map(GRAM_VERBS.map(v => [v.id, gramStem([v.pp.ms, v.pp.fs, v.pp.mp, v.pp.fp], Object.values(GRAM_ACC_PEND))]).filter(x => x[1]));
const GRAM_ACC_TSTEM = new Map([...GRAM_ACC_ASTEM].filter(([id]) => !GRAM_PPLIKE.has(id)));
/* noms au pluriel : [radical, fin] ; -aux seulement pour -al, -ail (« chev__ », « trav__ ») */
const GRAM_ACC_NSTEM = new Map(GRAM_NOUNS.map(n => { for (const [sg, pl] of [['', 's'], ['', 'x'], ['al', 'aux'], ['ail', 'aux']]) { const st = gramStem([n.sg, n.pl], [sg, pl]); if (st) return [n.id, [st, pl]]; } return null; }).filter(Boolean));
/* noms écartés du trou : une AUTRE puce donnerait aussi un nom pluriel (« Les cousin__ » : cousins ou cousines) ; féminins calculés dans le lexique, plus ce qui n'y est pas (lapine, renarde, loupe, éléphante, sapine, prée, vente, entraîneure, trave, traine ; poireaux, pommeaux, trousseaux) ;
   de canard à lac : l'autre puce donne un verbe (tu canardes, dessines, jardines…), impossible après « les » mais mot français tout de même. Table complète, nom par nom : tests/t101.js */
const GRAM_ACC_TWIN = new Set([...GRAM_NOUNS.filter(n => { const x = GRAM_ACC_NSTEM.get(n.id); return x && GRAM_ACC_CHIPS.p1.some(c => c.id !== x[1] && GRAM_NOUNS.some(y => y.pl === x[0] + c.id)); }).map(n => n.id), 'lapin', 'renard', 'loup', 'elephant', 'sapin', 'pre', 'vent', 'entraineur', 'poire', 'pomme', 'trousse',
  'canard', 'fleur', 'biscuit', 'haricot', 'dessin', 'jardin', 'lac', 'travail', 'train']); // traves (poutres), traines (orthographe rectifiée de traînes)
/* noms écartés du trou parce que l'écran les écrit (« Quel mot commande… », « Suite de mots ») : la réponse serait affichée. Ils restent ailleurs dans les phrases. Contrôle : tous les radicaux possibles, tests/t104.js */
const GRAM_ACC_ECHO = new Set(['mot']);
/* couleurs d'un aliment, d'une plante ou d'un arbre : seulement celles qu'on voit (« une orange bleue », « un arbre bleu » : absurde) */
const GRAM_ACC_COLOR = Object.freeze({ pomme: 'rouge jaune vert', poire: 'jaune vert', banane: 'jaune vert', haricot: 'vert rouge blanc', raisin: 'vert blanc', salade: 'vert', pain: 'blanc', fromage: 'blanc', chocolat: 'blanc',
  fleur: 'rouge jaune bleu', tulipe: 'rouge jaune', feuille: 'rouge jaune vert', herbe: 'jaune vert', arbre: 'vert', buisson: 'vert', sapin: 'vert', chene: 'vert' });
const gramAccColorOk = (n, a) => GRAM_ADJGRP[a.id] !== 'c' || !['aliment', 'plante', 'arbre'].includes(n.classe) || (GRAM_ACC_COLOR[n.id] || '').split(' ').includes(a.id);
const GRAM_ACC_NBYW = new Map(GRAM_NOUNS.flatMap(n => [[n.sg, n], [n.pl, n]])), GRAM_ACC_ABYW = new Map(GRAM_ADJ.flatMap(a => [a.ms, a.fs, a.mp, a.fp].map(f => [f, a])));
const gramNounOf = w => GRAM_ACC_NBYW.get(w), gramAdjOf = w => GRAM_ACC_ABYW.get(w);
/* couples adjectif + nom refusés ici (le lexique les admet pour Analyser) : chaud et froid pour ce qui l'est, « joli » pour une personne (sauf fille, garçon), « petite maîtresse », « bon homme », « jeune fleur » */
const GRAM_ACC_TEMP = Object.freeze({ chaud: ['soupe', 'gateau', 'tarte', 'pain', 'chocolat', 'haricot', 'oeuf', 'soleil'], froid: ['soupe', 'tarte', 'haricot', 'vent', 'pluie', 'brouillard'] });
const gramAccAdjOk = (n, a) => gramAccColorOk(n, a) && (!GRAM_ACC_TEMP[a.id] || GRAM_ACC_TEMP[a.id].includes(n.id)) && !(a.id === 'joli' && n.classe === 'humain' && !['fille', 'garcon'].includes(n.id))
  && !(['maitre', 'maitresse'].includes(n.id) && ['petit', 'grand', 'bon'].includes(a.id)) && !(a.id === 'bon' && n.id === 'homme') && !(a.id === 'jeune' && n.classe === 'plante');
const GRAM_ACC_YOUNG = Object.freeze(['garcon', 'fille', 'ami', 'amie', 'frere', 'soeur', 'cousin', 'cousine']), GRAM_ACC_FRUIT = Object.freeze(['pomme', 'poire', 'banane', 'orange', 'raisin', 'carotte']);
const GRAM_ACC_MOOD = Object.freeze(['content', 'heureux', 'joyeux', 'calme', 'sage', 'bruyant', 'gentil', 'curieux', 'courageux']); // états qui changent : « Ce matin mes cousines sont calmes »
/* noyau(x) du sujet : jamais le complément du nom, jamais « et » */
const gramAccHeads = (T, subj) => { const cut = subj.findIndex(i => T[i].nature === 'prep' || T[i].nature === 'prep+det'); return (cut < 0 ? subj : subj.slice(0, cut)).filter(i => T[i].nature === 'nom' || T[i].nature === 'pron'); };
/* phrase admise pour Accorder : ni « leur(s) » ni « tous », et un sens qui tient (relecture de 600 phrases : voir l'en-tête, SENS) */
function gramAccSane(s) {
  const T = s.tokens, W = T.map(t => t.w.toLowerCase()), { subj, verb, cplts, cfn } = s.groups; if (W.some(w => /^(leurs?|tous)$/.test(w))) return false;
  const adjs = T.filter(t => t.nature === 'adj').map(t => gramAdjOf(t.w.toLowerCase()).id); if (adjs.includes('long') && (adjs.includes('petit') || adjs.includes('grand'))) return false;
  if (W.includes('vent') && adjs.includes('petit')) return false; // « le petit vent est violent »
  const nounsIn = g => g.filter(i => T[i].nature === 'nom').map(i => gramNounOf(W[i])).filter(Boolean), at = f => cplts[cfn.indexOf(f)] || null;
  if (!T.every((t, i) => { if (t.nature !== 'adj') return true; const a = gramAdjOf(W[i]);
    return (s.vid === 'etre' && i > verb[0] ? nounsIn(gramAccHeads(T, subj)) : [i - 1, i + 1].filter(k => T[k] && T[k].nature === 'nom').slice(0, 1).map(k => gramNounOf(W[k]))).every(n => gramAccAdjOk(n, a)); })) return false;
  const S = nounsIn(subj), O = at('cod') && nounsIn(at('cod'))[0], oDet = at('cod') && W[at('cod')[0]], beast = S.length > 0 && S[0].classe === 'animal', place = at('ccl') ? gramWords(s, at('ccl')).toLowerCase() : '', freq = W.some(w => GRAM_FREQ.includes(w));
  if (beast && O && (['ecrit', 'image', 'chose', 'meuble'].includes(O.classe) || /^(son|sa|ses)$/.test(oDet) || (O.classe === 'jouet' && s.vid === 'attraper' && !['chat', 'chien'].includes(S[0].id)))) return false; // « le lapin cherche la photo », « le canard cherche ses raisins »
  if (S.length > 1 && T.some(t => t.nature === 'conj') && S.some(n => ['astre', 'meteo'].includes(n.classe))) return false; // « le soleil et l’étoile brillent »
  if (beast && O && ['loup', 'renard'].includes(O.id) && ['aimer', 'chercher'].includes(s.vid) && !['loup', 'renard'].includes(S[0].id)) return false; // « les poules aiment les loups »
  if (O && ((s.vid === 'laver' && O.id === 'elephant') || (s.vid === 'ecrire' && O.id === 'journal'))) return false;
  if (place === 'sous la table' && S.some(n => n.classe === 'humain' && !['garcon', 'fille'].includes(n.id))) return false;
  switch (s.vid) {
    case 'aimer': return !(at('ccl') || at('cct')) && !W.includes('souvent') && !W.includes('parfois') && !(O && /^(une?|des|de)$/.test(oDet)); // « Nous aimons un frère le mercredi »
    case 'etre': return !/^(une?|des)$/.test(W[subj[0]]) && (!(at('cct') || freq) || (nounsIn(gramAccHeads(T, subj)).every(n => ['humain', 'animal'].includes(n.classe)) && GRAM_ACC_MOOD.includes(adjs[adjs.length - 1]))); // « Le mercredi le cerf-volant est neuf »
    case 'avoir': return !at('cct') && !freq;
    case 'grandir': return !freq && !(at('ccl') && S.some(n => n.classe === 'humain')) && (!at('cct') || /printemps|vacances/.test(gramWords(s, at('cct')))) && S.every(n => n.classe === 'animal' || GRAM_ACC_YOUNG.includes(n.id));
    case 'pousser': return !freq || W.includes('encore');
    case 'preparer': return !(O && GRAM_ACC_FRUIT.includes(O.id)) && place !== 'dans l’escalier';
    case 'tomber': return !S.some(n => n.id === 'vent') && (!at('cct') || (S.length > 0 && ['meteo', 'plante'].includes(S[0].classe)));
    case 'arriver': return !['sur l’herbe', 'sur le canapé'].includes(place);
    case 'entrer': return place !== 'dans l’escalier';
    default: return true;
  }
}
/* adjectif placé après un COD : écarté s'il pourrait aussi qualifier le sujet (« La fille regarde le chien content__ ») ou se lire comme un adverbe (« fort ») */
function gramAccFree(a, s, i, g) {
  if (g === s.groups.subj || i < s.groups.verb[0] || s.tokens[i + 1] && g.includes(i + 1)) return true;
  const n = s.groups.subj.map(j => s.tokens[j]).find(t => t.nature === 'nom'), cls = n ? gramNounOf(n.w).classe : 'humain';
  return a.id !== 'fort' && !a.classes.includes(cls) && !(a.classes.includes('humain') && cls === 'animal'); // « poli » aussi derrière un animal
}
/* genre et nombre du sujet ('ms', 'fs', 'mp', 'fp'), ou null si le genre n'est pas écrit (je, tu, nous, vous) */
function gramAccKey(T, subj) {
  const hs = gramAccHeads(T, subj).map(i => T[i].w.toLowerCase()), one = w => { const n = gramNounOf(w), pr = !n && GRAM_PRON.find(x => x.w === w); return n ? { g: n.genre, num: w === n.pl ? 'p' : 's' } : pr && pr.genre ? { g: pr.genre, num: pr.idx > 2 ? 'p' : 's' } : null; }, a = hs.map(one);
  return a.length && a.every(Boolean) ? (a.some(x => x.g === 'm') ? 'm' : 'f') + (a.length > 1 ? 'p' : a[0].num) : null;
}
/* P4 et P5 : sens, en plus de gramAccSane (relecture de phrases : voir l'en-tête, SENS P4 ET P5) */
const GRAM_ACC_BIG = Object.freeze(['cheval', 'ane', 'loup', 'elephant', 'chien', 'vache', 'renard']), GRAM_ACC_NOTBLACK = Object.freeze(['herisson', 'hibou', 'elephant', 'renard', 'tortue', 'ecureuil', 'canard']);
const GRAM_ACC_WRIT = Object.freeze(['livre', 'dictionnaire', 'journal', 'lettre']), GRAM_ACC_TEXT = Object.freeze(['chanson', 'histoire', 'poeme', 'texte', 'lettre', 'livre']), GRAM_ACC_NOISY = Object.freeze(['champ', 'pre', 'lac', 'montagne', 'garage', 'escalier', 'jardin', 'tortue', 'lapin', 'hamster', 'herisson']);
const GRAM_ACC_GRASS = Object.freeze(['cheval', 'ane', 'lapin', 'mouton', 'vache', 'cochon', 'poule', 'coq', 'canard', 'hamster', 'oiseau', 'ecureuil', 'elephant', 'tortue']);
const GRAM_ACC_KIN = Object.freeze([['frere', 'soeur'], ['cousin', 'cousine'], ['voisin', 'voisine']]);
const GRAM_ACC_INDOOR = /salon|chambre|garage|escalier|canapé|table|fenêtre|maison/, GRAM_ACC_ALWAYS = Object.freeze(['aimer', 'chanter', 'travailler', 'jouer', 'ranger']), GRAM_ACC_LAW = Object.freeze(['maison', 'chambre', 'jardin', 'garage', 'ecole']);
/* attribut possible pour ce nom (« le poème est grand », « la poule est forte », « le garçon est joli » : non) */
function gramAccAttrOk(n, a) {
  switch (a) {
    case 'joli': return n.classe === 'humain' ? n.id === 'fille' : n.classe !== 'ecrit' || GRAM_ACC_TEXT.includes(n.id);
    case 'petit': case 'grand': return n.classe !== 'meteo' && (n.classe !== 'ecrit' || GRAM_ACC_WRIT.includes(n.id)) && !['soupe', 'chocolat', 'salade', 'raisin', 'herbe'].includes(n.id);
    case 'fort': return n.classe === 'humain' || GRAM_ACC_BIG.includes(n.id);
    case 'noir': return n.classe !== 'animal' || !GRAM_ACC_NOTBLACK.includes(n.id);
    case 'bruyant': return !GRAM_ACC_NOISY.includes(n.id);
    default: return true;
  }
}
function gramAccSane45(s, gab) {
  const T = s.tokens, W = T.map(t => t.w.toLowerCase()), { subj, verb, cplts, cfn } = s.groups, H = gramAccHeads(T, subj).map(i => gramNounOf(W[i])).filter(Boolean), at = f => cplts[cfn.indexOf(f)] || null, words = f => at(f) ? gramWords(s, at(f)).toLowerCase() : '';
  const adjs = T.filter(t => t.nature === 'adj').map(t => gramAdjOf(t.w.toLowerCase()).id), place = words('ccl'), when = words('cct'), oi = at('cod') && at('cod').find(i => T[i].nature === 'nom'), O = oi === null || oi === undefined ? null : gramNounOf(W[oi]), has = w => W.includes(w), is = (...ids) => H.some(n => ids.includes(n.id)), cl = c => H.some(n => n.classe === c);
  if (adjs.includes('bruyant') && (adjs.includes('sage') || adjs.includes('calme'))) return false;
  if (cl('meteo') && ['petit', 'grand', 'joli', 'doux'].some(a => adjs.includes(a))) return false; // « la pluie douce est violente »
  if (T.some(t => t.nature === 'conj') && H.some(n => ['fleur', 'arbre', 'jouet', 'image', 'meuble'].includes(n.id)) && H.some(n => ['tulipe', 'sapin', 'chene', 'photo', 'dessin', 'peinture'].includes(n.id) || (n.classe === 'jouet' && n.id !== 'jouet'))) return false; // « les tulipes et la fleur »
  const kin = subj.filter(i => T[i].nature === 'nom').map(i => gramNounOf(W[i]).id); if (kin.length > H.length && GRAM_ACC_KIN.some(k => k.includes(kin[0]) && k.includes(kin[1]))) return false; // « la sœur de mon frère »
  if (gab === 'attr' && !H.length && adjs[adjs.length - 1] === 'joli' && /^ils?$/.test(W[subj[0]])) return false; // « il est joli »
  if (gab === 'attr' && s.tense === 'futur' && /^(souvent|parfois)$/.test(W[0])) return false;
  if (gab === 'attr' && is('soleil') && has('pas')) return false; // « le soleil n'est pas chaud »
  if (gab === 'attr') return W[subj[0]] !== 'de' && H.every(n => gramAccAttrOk(n, adjs[adjs.length - 1])) && !(s.tense === 'futur' && /^(le (matin|soir|mercredi|samedi)|à midi|avant le repas)$/.test(when));
  if (has('toujours') && !GRAM_ACC_ALWAYS.includes(s.vid)) return false; // « elle est toujours arrivée »
  if (gab === 'pce' && has('encore') && s.vid !== 'tomber') return false;
  if (T.some((t, i) => /^(une?|des)$/.test(W[i]) && /^(frères?|sœurs?)$/.test(W[i + 1]) && !(T[i + 2] && ['de', 'du', 'des', 'd’'].includes(W[i + 2])))) return false; // « une amie et un frère » : le frère de qui ?
  if (s.vid === 'aimer') return !!O && ['aliment', 'ecrit', 'image'].includes(O.classe) && !cl('animal') && !['mot', 'phrase', 'travail', 'dictionnaire', 'exercice', 'probleme'].includes(O.id) && !has('encore') && !has('déjà');
  switch (s.vid) {
    case 'arriver': return !/escalier/.test(place) && !has('souvent') && !has('parfois');
    case 'attraper': return !(O && ['voiture', 'train', 'bateau'].includes(O.id));
    case 'chercher': return !(O && (O.classe === 'aliment' || O.id === 'elephant'));
    case 'tomber': return !is('orage', 'grand-pere', 'grand-mere') && !(cl('meteo') && !/^((dans|sur) .*)?$/.test(place)) && !(cl('plante') && (GRAM_ACC_INDOOR.test(place) || has('souvent') || has('encore'))) && !(is('velo', 'rideau') && /table|canapé/.test(place));
    case 'entrer': return place !== 'à la maison';
    case 'manger': return !(O && cl('animal') && !(O.id === 'oeuf' ? is('renard', 'herisson') : O.id === 'fromage' ? false : H.every(n => GRAM_ACC_GRASS.includes(n.id)) || (O.id === 'pain' && is('chien')))) && !has('soupes');
    case 'briller': return !place.startsWith('dans') && !(is('lune', 'etoile') && /aujourd|hier/.test(when));
    case 'pousser': return !when && place !== 'sur l’herbe';
    case 'nettoyer': return !(O && O.classe === 'lieu' && place);
    default: return true;
  }
}
/* trous possibles de la phrase : [{ id, stem, ans, giver:[ids] }] */
function gramAccHoles(s, gab) {
  const T = s.tokens, { subj, verb, cplts, cfn } = s.groups;
  if (gab === 'attr' || gab === 'pce' || gab === 'pca') { // la fin vient du genre et du nombre des noyaux (un seul masculin suffit) ; avec avoir : « é », aucun donneur
    const id = gab === 'attr' ? cplts[cfn.indexOf('attr')][0] : verb[1], k = gramAccKey(T, subj), stem = gab === 'attr' ? GRAM_ACC_TSTEM.get(gramAdjOf(T[id].w).id) : GRAM_ACC_PSTEM.get(s.vid);
    if (gab === 'pca') return [{ id, stem, ans: 'é', giver: [] }];
    return stem && k ? [{ id, stem, ans: gab === 'attr' ? GRAM_ACC_AEND[k] || 'rien' : GRAM_ACC_PEND[k], giver: gramAccHeads(T, subj) }] : [];
  }
  if (s.p > 1) {
    const gapId = verb[0], v = GRAM_IX.verb[s.vid], stem = GRAM_ACC_VSTEM.get(v.id), heads = gramAccHeads(T, subj);
    const giver = heads;
    const k = v.forms.present.indexOf(T[gapId].w); return k < 0 ? [] : [{ id: gapId, stem, ans: GRAM_ACC_VEND[k], giver }]; // je et il : même forme, même fin
  }
  const out = [];
  [subj, ...cplts.filter((g, k) => cfn[k] === 'cod' && g.length > 1)].forEach(g => {
    const at = g.find(i => T[i].nature === 'nom'); if (at === undefined) return; // pronom sujet
    const n = gramNounOf(T[at].w), num = T[at].w === n.pl ? 'p' : 's';
    if (gab === 'nomgn') { const i = at, x = GRAM_ACC_NSTEM.get(n.id); if (num === 'p' && x && !GRAM_ACC_TWIN.has(n.id) && !GRAM_ACC_ECHO.has(n.id) && T[g[0]].w.toLowerCase() !== 'de') out.push({ id: i, stem: x[0], ans: x[1], giver: [g[0]] }); return; }
    g.filter(i => T[i].nature === 'adj').forEach(i => { const a = gramAdjOf(T[i].w); if (GRAM_ACC_ASTEM.has(a.id) && gramAccFree(a, s, i, g)) out.push({ id: i, stem: GRAM_ACC_ASTEM.get(a.id), ans: GRAM_ACC_AEND[n.genre + num] || 'rien', giver: [at] }); });
  });
  return out;
}
/* tirage : [gabarit, fin voulue, poids] par palier ; la fin de la question précédente devient rare, celle d'avant un peu moins (GRAM_ACC_SAMEKEEP), pour des séries variées */
const GRAM_ACC_MIX = Object.freeze({ 1: [['adjgn', 'rien', 14], ['adjgn', 'e', 15], ['adjgn', 's', 11], ['adjgn', 'es', 16], ['nomgn', 's', 14], ['nomgn', 'x', 14], ['nomgn', 'aux', 9]],
  2: [['adj', 'e', 30], ['adj', 'es', 10], ['adj', 'ons', 10], ['adj', 'ez', 10], ['adj', 'ent', 32]],
  3: [['cn', 'e', 14], ['cn', 'ent', 13], ['coord', 'ent', 13], ['sep', 'e', 7], ['sep', 'es', 11.5], ['sep', 'ons', 11.5], ['sep', 'ez', 11.5], ['sep', 'ent', 7], ['adv', 'e', 9], ['adv', 'ent', 6]],
  4: [['attr', 'rien', 25], ['attr', 'e', 25], ['attr', 's', 25], ['attr', 'es', 25]],
  5: [['pca', 'é', 74], ['pce', 'é', 17], ['pce', 'ée', 18.7], ['pce', 'és', 18.7], ['pce', 'ées', 18.7]] });
const GRAM_ACC_SAMEKEEP = Object.freeze([0.12, 0.4]);
/* P5 : « é » (tout avoir, un peu d'être) est presque la moitié des réponses ; pour varier les séries : rarement deux « é » de suite, mais « é » revient librement après une autre fin, et celle-ci laisse alors la place */
const gramAccSeries5 = (fin, last, before) => fin === 'é' ? (last === 'é' ? 0.25 : before === 'é' ? 2.5 : 1) : fin === before ? 0.2 : 1;
/* P2, sujet il/elle/ils/elles/je et noms sans adjectif collé au verbe : minoritaires, sinon « le donneur est le mot juste avant » gagne (tu, nous, vous sont déjà collés) */
const GRAM_ACC_P2 = Object.freeze({ pron: 0.08, bare: 0.05 });
const GRAM_ACC_WILD = Object.freeze(['loup', 'renard', 'hibou', 'herisson', 'ecureuil', 'elephant', 'oiseau', 'feuille', 'herbe']); // jamais « le loup de ma voisine », « la feuille de notre frère pousse »
const GRAM_ACC_MODS = Object.freeze({ adjgn: [['neg', 0.12], ['advA', 0.2], ['advI', 0.1]], nomgn: [['neg', 0.12], ['advA', 0.2], ['advI', 0.1]], adj: [['advA', 0.2], ['advI', 0.12]],
  cn: [['advA', 0.2], ['advI', 0.12]], coord: [['advA', 0.2], ['advI', 0.12]], sep: [['pron', 0.5], ['pronneg', 0.2], ['neg', 0.3]], adv: [],
  attr: [['neg', 0.18], ['advA', 0.12], ['advI', 0.03]], pce: [['neg', 0.15], ['advA', 0.2], ['advI', 0.05]], pca: [['neg', 0.15], ['advA', 0.2], ['advI', 0.05]] }); // « Les chats aussi dorment », sans second adverbe
/* sujet voulu : personne tirée de la fin (e : je, il/elle ou singulier ; ent : ils/elles ou pluriel) */
function gramAccSubj(gab, ans) {
  const num = ans === 'e' ? 's' : 'p';
  const pron = (rng, v, ids) => { if (!v.sujets.includes('humain')) return null; const id = gramPick(rng, ids), pr = GRAM_PRON.find(x => x.id === id);
    return { parts: [{ w: pr.w, nature: 'pron' }], idx: pr.idx, g: pr.genre, num: pr.idx >= 3 ? 'p' : 's', cls: ['humain'], ids: [], animal: false, pers: GRAM_PERS[pr.idx] }; };
  const gn = (rng, v, t, ctx, shapes) => { const n = gramPick(rng, gramSubjCands(v, t, ctx)); if (!n) return null; const d = gramDetNum(rng, n, 'subj', ctx); if (gab === 'adv' && d.det === 'indef') d.det = 'def'; // « Le chat aussi dort », jamais « Un chat aussi »
    return d.num === num ? gramFromGN(gramGN(rng, n, d, gramPick(rng, shapes), ctx)) : null; };
  return (rng, v, t, ctx) => {
    if (ans === 'es' || ans === 'ons' || ans === 'ez') return pron(rng, v, [{ es: 'tu', ons: 'nous', ez: 'vous' }[ans]]);
    const ids = ans === 'e' ? ['je', 'il', 'elle'] : ['ils', 'elles'], r = gab === 'adj' || gab === 'sep' ? gramR(rng) : 1;
    if (gab === 'adj') return r < GRAM_ACC_P2.pron ? pron(rng, v, ids) : gn(rng, v, t, ctx, r < GRAM_ACC_P2.pron + GRAM_ACC_P2.bare ? ['', 'av'] : ['ap', 'ap', 'avap']);
    if (gab === 'sep') return r < 0.5 ? pron(rng, v, ids) : gn(rng, v, t, ctx, ['', '', 'av', 'ap']);
    if (gab === 'coord') { const S = gramSubjCoord(rng, v, t, ctx); return S && S.parts.some(x => x.nature === 'nom' && gramNounOf(x.w).pl === x.w) && gramCoin(rng, 0.5) ? null : S; } // deux singuliers (« Le chat et la poule ») plus souvent : c'est le piège
    if (gab === 'adv') return gn(rng, v, t, ctx, gab === 'adv' ? ['', 'av'] : ['']);
    const S = gramSubjLong(rng, v, t, ctx, gramPick(rng, ['', 'av'])); if (!S || S.num !== num || GRAM_ACC_WILD.includes(S.ids[0]) || ctx.used.some((id, k) => k > 0 && ['homme', 'femme'].includes(id)) || ctx.used.every(id => /^grand-/.test(id))) return null; // « la cousine des hommes », « la grand-mère de mon grand-père »
    const cn = gramNounOf(S.parts[S.parts.length - 1].w), same = (S.parts[S.parts.length - 1].w === cn.pl ? 'p' : 's') === num; // complément du nom de l'autre nombre deux fois sur trois : c'est le piège du palier
    return same && !gramCoin(rng, 0.5) ? null : S;
  };
}
/* P4 et P5, sujets : [forme, poids] ; pronom et nom nu touchent le verbe, les autres non (« le donneur est le mot avant le verbe » ≤ 55 %). Avec avoir, sujets féminins ou pluriels surtout : c'est le piège */
const GRAM_ACC_SHAPES = Object.freeze({ attr: [['pron', 0.12], ['bare', 0.2], ['ap', 0.16], ['cn', 0.3], ['coord', 0.22]], pce: [['pron', 0.18], ['bare', 0.22], ['ap', 0.16], ['cn', 0.26], ['coord', 0.18]], pca: [['pron', 0.3], ['bare', 0.25], ['ap', 0.13], ['cn', 0.2], ['coord', 0.12]] });
const GRAM_ACC_WARM = Object.freeze(['chaud', 'froid', 'violent']); // sans tirage à part, ces trois attributs n'apparaîtraient presque jamais
const GRAM_ACC_KEYS = Object.freeze({ rien: 'ms', e: 'fs', s: 'mp', es: 'fp', 'é': 'ms', 'ée': 'fs', 'és': 'mp', 'ées': 'fp' });
function gramAccSubj45(gab, ans, rng0) { // → { subj, warm } ; warm : phrase sur la température ou le temps qu'il fait
  const key = gab === 'pca' ? gramWeighted(rng0, [['ms', 0.16], ['fs', 0.2], ['mp', 0.32], ['fp', 0.32]]) : GRAM_ACC_KEYS[ans], [g, num] = key;
  const shape = gramWeighted(rng0, GRAM_ACC_SHAPES[gab].filter(x => num === 'p' || x[0] !== 'coord'));
  const warm = gab === 'attr' && (shape === 'bare' || shape === 'ap') && gramCoin(rng0, 0.25);
  return { warm, subj: (rng, v, t, ctx) => {
    if (shape === 'pron') { if (!v.sujets.includes('humain')) return null;
      const pr = gramPick(rng, GRAM_PRON.filter(x => gab === 'pca' && x.genre === null ? gramCoin(rng, 0.3) : x.genre === g && (x.idx > 2 ? 'p' : 's') === num)); if (!pr) return null;
      return { parts: [{ w: pr.w, nature: 'pron' }], idx: pr.idx, g: pr.genre, num: pr.idx >= 3 ? 'p' : 's', cls: ['humain'], ids: [], animal: false, pers: GRAM_PERS[pr.idx] }; }
    if (shape === 'coord') { const S = gramSubjCoord(rng, v, t, ctx); if (!S || S.g !== g) return null; return g === 'm' && S.parts.filter(x => x.nature === 'nom').every(x => gramNounOf(x.w).genre === 'm') && !gramCoin(rng, 0.25) ? null : S; } // « La fille et le garçon » : masculin pluriel, c'est le piège
    if (shape === 'cn') {
      const S = gramSubjLong(rng, v, t, ctx, gramPick(rng, ['', '', 'av'])); if (!S || S.g !== g || S.num !== num || GRAM_ACC_WILD.includes(S.ids[0]) || ctx.used.some((id, k) => k > 0 && ['homme', 'femme'].includes(id)) || ctx.used.every(id => /^grand-/.test(id))) return null;
      if (S.cls[0] === 'lieu' && !GRAM_ACC_LAW.includes(S.ids[0])) return null; // « la montagne de ma cousine »
      const w = S.parts[S.parts.length - 1].w, cn = gramNounOf(w), same = cn.genre === g && (w === cn.pl ? 'p' : 's') === num; return same && !gramCoin(rng, 0.3) ? null : S; // complément du nom d'un autre genre ou nombre : le piège
    }
    const n = gramPick(rng, gramSubjCands(v, t, ctx).filter(x => x.genre === g && (!warm || (x.classe === 'meteo' && shape === 'bare') || GRAM_ACC_TEMP.chaud.includes(x.id) || GRAM_ACC_TEMP.froid.includes(x.id)))); if (!n) return null; const d = gramDetNum(rng, n, 'subj', ctx);
    return d.num === num ? gramFromGN(gramGN(rng, n, d, gramPick(rng, shape === 'ap' ? ['ap', 'ap', 'avap'] : ['', '', 'av']), ctx)) : null;
  } };
}
/* ce que gramBuild doit imposer en P4 et P5 */
function gramAccSpec45(gab, want, rng) {
  const { subj, warm } = gramAccSubj45(gab, want, rng);
  if (gab === 'attr') return { verb: v => v.id === 'etre', adj: a => warm ? GRAM_ACC_WARM.includes(a.id) : GRAM_ACC_TSTEM.has(a.id), subj, tense: gramWeighted(rng, [['present', 0.45], ['imparfait', 0.3], ['futur', 0.25]]) };
  return { verb: v => GRAM_ACC_PSTEM.has(v.id) && v.aux === (gab === 'pce' ? 'etre' : 'avoir'), subj, tense: 'pc' };
}
const GRAM_ACC_MOODKEEP = Object.freeze({ bruyant: 0.4, content: 0.5 }); // seuls attributs admis avec un moment ou un adverbe : sans frein, un tiers des questions
/* phrases gardées moins souvent. P2 et P3 : les plus courtes. P1 : la dernière lettre du mot voisin ne doit pas donner la fin (« Le frère content », « La sœur contente » gardés plus souvent que « Le chat content », « La fille contente ») */
function gramAccKeep(s) {
  if (s.p === 4 && GRAM_ACC_MOODKEEP[s.gap.stem]) return GRAM_ACC_MOODKEEP[s.gap.stem] * (s.tokens.length < 4 ? 0.3 : 1);
  if (s.p > 1) return s.tokens.length < 4 ? 0.15 : s.tokens.length < 5 ? 0.5 : 1; // « Vous jouez. », « Tu le portes. », « Tu ne joues pas. » : vite répétées
  if (s.gab === 'nomgn') return s.giver[0] === s.gap.id - 1 ? 0.4 : 1; // déterminant collé au nom : un peu moins souvent
  const l = s.tokens[s.gap.id - 1].w.slice(-1); return s.ans === 'rien' ? (l === 'e' ? 1 : 0.2) : s.ans === 'e' ? (l === 'e' ? 0.3 : l === 'a' ? 0.12 : 1) : 1;
}
/* P1 : on impose au sujet ou au COD ce que demande la fin voulue (genre et nombre pour un adjectif, nom en -x ou -aux) ; sans cela, des centaines d'essais par phrase */
function gramAccAim(rng, gab, want) {
  if (want === 's' && gab === 'nomgn') return {};
  const g = want === 'e' || want === 'es' ? 'f' : 'm', num = want === 'rien' || want === 'e' ? 's' : 'p';
  const ok = gab === 'adjgn' ? n => n.genre === g : n => !!GRAM_ACC_NSTEM.get(n.id) && GRAM_ACC_NSTEM.get(n.id)[1] === want;
  if (gramCoin(rng, gab === 'adjgn' ? 0.35 : 0.6)) return { obj: ok };
  return { subj: (r, v, t, ctx) => { const n = gramPick(r, gramSubjCands(v, t, ctx).filter(ok)); if (!n) return null; const d = gramDetNum(r, n, 'subj', ctx);
    return gab === 'adjgn' && d.num !== num ? null : gramFromGN(gramGN(r, n, d, gramPick(r, gab === 'adjgn' ? ['av', 'av', 'ap', 'ap', 'avap'] : ['', '', 'av', 'ap', 'avap']), ctx)); } };
}
function gramGenerateAcc(p, gab, rng = Math.random, avoid = '') { // gab null : tiré avec la fin (genGram)
  if (![1, 2, 3, 4, 5].includes(p) || (gab !== null && !GRAM_GABS.acc[p].includes(gab))) throw new RangeError('Accorder, gabarit ou palier inconnus : P' + p + ' ' + gab);
  const av = String(avoid || '').split('|'), rows = GRAM_ACC_MIX[p].filter(r => !gab || r[0] === gab);
  const round = (r, n) => { // un gabarit et une fin voulus, puis au plus n phrases pour les trouver
    const row = gramWeighted(r, rows.map(r => [r, r[2] * (r[1] === av[6] ? GRAM_ACC_SAMEKEEP[0] : r[1] === av[8] ? GRAM_ACC_SAMEKEEP[1] : 1) * (p === 5 ? gramAccSeries5(r[1], av[6], av[8]) : 1)])), [g, want] = row;
    const acc = p > 3 ? gramAccSpec45(g, want, r) : p === 1 ? gramAccAim(r, g, want) : { verb: v => GRAM_ACC_VSTEM.has(v.id), subj: gramAccSubj(g, want), after: g === 'adv' ? [{ w: 'aussi', nature: 'adv' }] : null };
    const sub = p === 4 ? 'sep' : p === 5 ? (gramCoin(r, 0.35) ? 'ccsv' : 'pc') : p === 3 ? g : gramCoin(r, GRAM_P2CCSV) ? 'ccsv' : gramPick(r, ['sv', 'svo', 'svcc']); let x = gramR(r), mod = 'none'; // forme tirée une fois : sa fréquence réelle est celle annoncée
    for (const [k, q] of GRAM_ACC_MODS[g]) { if (x < q) { mod = k; break; } x -= q; } if (sub === 'ccsv' && mod === 'advI') mod = 'advA';
    for (let i = 0; i < n; i++) {
      const b = gramBuild(Math.min(p, 3), sub, null, r, mod, null, acc); if (!b || !gramAccSane(b) || (p > 3 && !gramAccSane45(b, g))) continue; // P4, P5 : écrits comme un gabarit de P3
      const c = gramPick(r, gramAccHoles(b, g).filter(h => h.ans === want)); if (!c || !c.id) continue;
      const full = c.stem + (want === 'rien' ? '' : want); if (b.tokens[c.id].w !== full) continue; // la forme écrite au lexique = radical + fin, sinon la phrase ne sert pas
      if (av[0] === 'acc' && (b.text === av[5] || (av[2] === g && (c.stem === av[7] || (p !== 4 && av[4] === b.vid && av[6] === want))))) continue;
      const tokens = b.tokens.map(t => t.id === c.id ? Object.assign({}, t, { w: c.stem + '__' }) : t);
      const s = { fam: 'acc', p, gab: g, key: ['acc', p, g, c.id, b.vid, b.text, want, c.stem, av[0] === 'acc' ? av[6] : ''].join('|'), tense: b.tense, text: tokens.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.', tokens,
        gap: { id: c.id, stem: c.stem }, giver: c.giver.slice(), chips: p === 1 ? 'p1' : p < 4 ? 'p23' : 'p' + p, ans: want, groups: b.groups, vid: b.vid }; if (g === 'pca') s.noGiver = true;
      if (gramR(r) < gramAccKeep(s)) return s;
    }
    return null;
  };
  for (let k = 0; k < 12; k++) { const s = round(rng, 400); if (s) return s; }
  const fixed = gramLcg(p * 7919 + (gab || '').length * 104729 + 5); // rng dégénéré : tirage déterministe à graine fixe
  for (let k = 0; k < 200; k++) { const s = round(fixed, 400); if (s) return s; }
  throw new Error('Aucune phrase pour Accorder P' + p + ' ' + gab);
}

function gramGenerate(p, gab, target, rng = Math.random, avoid = '') {
  if (!Number.isInteger(p) || !Object.prototype.hasOwnProperty.call(GRAM_GABS, p) || !GRAM_GABS[p].includes(gab) || !(p === 1 ? target === 'verb' : p === 2 ? target === 'subj' : p === 3 ? target === 'verb' || target === 'subj' : target === (p === 4 ? 'nat' : 'fn')))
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
  if (fam === 'acc') { if (![1, 2, 3, 4, 5].includes(p)) throw new RangeError('Accorder : palier hors 1..5 : ' + String(p)); return gramGenerateAcc(p, null, rng, avoid); }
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

   RUN À CHOIX (paliers 4 et 5 ; lot 2, tâche 2)
   createGramChoiceRun(sentence) → { layout:{ tokens:[{ id, w, glue }], mark:[ids], kind:'nat'|'fn', options:[{ id, label }] }, choose(id), validate(), active(), state(), done(), result() }
   - layout : les mots, les ids de la cible (mark), la liste FIXE des puces (GRAM_NATS ou GRAM_FNS, gelées). Jamais la réponse, ni nature, ni fonction, ni clé (la clé contient la réponse).
   - choose(id) : choisit une puce, à la place de la précédente ; renvoie true si elle est choisie. Idempotent : retoucher la même puce la laisse choisie. Id inconnu ou question finie : false, rien ne change.
   - validate(), active(), state(), done(), result() : comme createGramRun ; reveal et state().selected portent des ids de PUCES. Revalider la même puce fausse compte comme 2ᵉ échec : c'est à l'écran de l'empêcher (failKey).
   - TypeError si la phrase est mal formée, ou si ans ne correspond pas à l'annotation de la cible (nature du mot ; fonction du groupe).
   Diagnostics : gramDiagnose(sentence, puce) → code calculé sur la PAIRE (réponse donnée, bonne réponse), sans ordre ; 1ʳᵉ règle vraie de GRAM_NRULES / GRAM_FRULES, '…-other' en dernier (les autres s'excluent).
     nat-det-vs-pron n'est déclaré que pour un mot qui peut être les deux (GRAM_DETPRON). LE CODE DÉSIGNE LA PAIRE, DONC LA RÉPONSE : l'écran ne doit pas le mettre dans le DOM.
   Messages : une question à se poser, vraie pour CETTE phrase ; le nom de la bonne réponse n'y figure jamais (tests/t99.js) ; il n'arrive qu'avec explain.

   RUN À DEUX ÉTAPES (famille Accorder, paliers 1 à 5 ; lot 3, tâche 3)
   createGramAccRun(sentence) → { layout:{ tokens:[{ id, w, glue }], gap:id, noGiver:boolean, options:[{ id, label }] }, toggleGiver(id), chooseNone(), choose(id), validate(), active(), state(), done(), result() }
   - Étape 1 'giver' (quel mot commande l'accord ?), puis étape 2 'ending' (quelle fin ?). active() → { kind, question } de l'étape courante, null à la fin ; questions fixes (GRAM_ACC_Q).
   - layout.noGiver : CONSTANTE de palier (vrai à toutes les questions de P5 : le bouton « Aucun mot ne commande l’accord » est présent), jamais Sentence.noGiver, qui est la solution. options : puces fixes du palier, gelées.
   - toggleGiver(id) : un seul mot choisi, le dernier touché ; le retoucher le désélectionne ; renvoie true s'il est choisi. chooseNone() : seulement si layout.noGiver ; remplace le mot choisi. choose(id) : puce de l'étape 2, idempotent.
     Hors de leur étape, ou avec un id inconnu : false, rien ne change.
   - validate() valide l'étape courante : 'ok' ou 'revealed' (2ᵉ échec DE L'ÉTAPE) → étape suivante, ou fin de la question ; 'wrong' (choix gardé) ; 'refused' (rien choisi, non compté) ; 'ignored' (question finie).
     Un second appel aussitôt après la fin de l'étape 1 est donc 'refused'. Revalider le même choix faux compte comme 2ᵉ échec : à l'écran de l'empêcher (failKey). reveal : ids du donneur ([] : aucun) ou [puce].
   - state() → { step: 0 | 1 | 2 (finie), steps:[{ kind, status:'pending'|'wrong'|'ok'|'revealed', selected:[ids de mots, ou puce], none:boolean, tries } × 2] } ; none = « Aucun mot… » choisi ou révélé ; une fois révélée, selected = la bonne réponse
     (les DEUX noyaux d'un sujet coordonné ; si l'élève en a touché un, seulement celui-là).
   - result() : au plus 4 erreurs ; ok vrai ssi aucune, aux deux étapes. TypeError si trou, donneur ou fin contredisent les annotations.
   Diagnostics : gramDiagnose(sentence, x), x = id d'un mot ou 'none' (étape 1), ou id de puce (étape 2) ; 1ʳᵉ règle vraie de GRAM_AGRULES / GRAM_AERULES. LE CODE DÉSIGNE SOUVENT LA RÉPONSE : l'écran ne le lit pas.
     Étape 1 : acc-giver-none (mot touché avec avoir) › -receiver (le mot incomplet) › -det (P1, déterminant du nom donneur) › -cn (complément du nom du sujet) › -neighbour (mot juste avant ou après le trou) › -other (dont « Aucun mot… » avec être).
     Étape 2 : acc-avoir-trap › acc-person-wrong (verbe, sauf e / ent à la 3ᵉ personne) › acc-plural-forgot › acc-plural-extra (le nombre passe avant le genre) › acc-other (nom : autre marque du pluriel ; adjectif : x, aux) › acc-feminine-forgot › acc-feminine-extra.
   Messages : la fin n'est jamais donnée au 1ᵉʳ échec, ni par explain de l'étape 1 ; « Qui est-ce qui saut__ ? » garde donc le mot incomplet. P5, étape 1 : même texte avec être et avec avoir.
     Aucun mot d'un message, hors citation, ne commence par le radical du trou (jamais « Regarde », « cherche »…) : tests/t103.js.

   ÉTAT : GRAM_SERIES = 5 (série), GRAM_PASS = 4 (réussites pour passer), GRAM_LIVEP = 5 (paliers jouables : tous depuis la 3.48), GRAM_MAXP = 5, GRAM_MAXR = 4 ; db.activity.gram[fam] = { p, r, done, m?, t? } pour fam ∈ GRAM_FAMS
   (même forme que geo et que conv, normalisée dans migrate et fusionnée dans applyBackup par core.js : normGram / mergeGram). Cette section est la seule de gram.js qui lit `db`.
   Le palier débloqué plafonne à GRAM_MAXP ; la maîtrise `m` n'est atteignable que par une série réussie jouée à p = GRAM_MAXP.
   ===================================================================================================================== */
const GRAM_SERIES = 5, GRAM_PASS = 4, GRAM_LIVEP = 5, GRAM_MAXP = 5, GRAM_MAXR = GRAM_SERIES - 1, GRAM_FAMS = Object.freeze(['ana', 'acc']); // core.js (normGram) en garde des littéraux (5, 4, ['ana','acc']) : tests/t95.js
const GRAM_Q = Object.freeze({ verb: 'Touche le verbe (tous les mots qui le forment).', subj: 'Touche le sujet du verbe. Pose-toi la question : Qui est-ce qui … ?',
  nat: 'Quelle est la nature du mot marqué ?', fn: 'Quelle est la fonction du groupe marqué ?' });

/* contexte d'analyse : rôle de chaque mot (subj | verb | cplt | tool), noyaux, mots du complément du nom */
function gramCtx(s, sel) {
  if (!s || !Array.isArray(s.tokens) || !s.groups || !Array.isArray(s.groups.subj) || !Array.isArray(s.groups.verb) || !s.groups.subj.length || !s.groups.verb.length) throw new TypeError('Phrase mal formée');
  if (!Object.prototype.hasOwnProperty.call(GRAM_Q, s.target)) throw new TypeError('Cible inconnue : ' + String(s.target));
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
  if (s && s.fam === 'acc') return gramAccDiagnose(s, selection);
  if (s && (s.target === 'nat' || s.target === 'fn')) return gramChoiceDiagnose(s, selection);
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
  if (s && s.fam === 'acc') return gramAccMsg(s, code, selection);
  if (s && (s.target === 'nat' || s.target === 'fn')) return s.target === 'nat' ? gramNatMsg(s, code, selection) : gramFnMsg(s, code, selection);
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
function gramExplain(s, step) { // step ('giver' | 'ending') : Accorder seulement
  if (s && s.fam === 'acc') return gramAccExplain(s, step);
  if (s && (s.target === 'nat' || s.target === 'fn')) return s.target === 'nat' ? gramNatExplain(s) : gramFnExplain(s);
  const c = gramCtx(s, []), vw = gramWords(s, c.V), sw = gramWords(s, c.SU), tools = s.tokens.filter(t => c.role[t.id] === 'tool').map(t => t.w);
  const neg = tools.some(x => GRAM_NEGW.includes(x.toLowerCase())), advs = tools.filter(x => !GRAM_NEGW.includes(x.toLowerCase()));
  if (s.target === 'verb') return 'Le verbe est « ' + vw + ' ». ' + (c.V.length > 1 ? 'Au passé composé il est formé de deux mots (l’auxiliaire et le participe)' + (tools.length ? ', même si d’autres mots s’y glissent' : '') + '. ' : 'C’est le mot qui change quand on change le temps (hier, demain). ')
    + (neg ? '« ne … pas » encadre le verbe mais n’en fait pas partie. ' : '') + (advs.length ? (advs.length > 1 ? 'Les adverbes ' : 'L’adverbe ') + gramQuote(advs) + (advs.length > 1 ? ' accompagnent' : ' accompagne') + ' le verbe mais n’en ' + (advs.length > 1 ? 'font' : 'fait') + ' pas partie. ' : '') + 'Le verbe dit ce que fait le sujet ou comment il est.';
  return gramQuestion(s, c) + ' C’est « ' + sw + ' ». Le sujet est tout le groupe qui répond' + (c.cn.length ? ' : son complément du nom (« ' + gramWords(s, c.cn) + ' ») en fait partie' : '') + (c.coord ? ' ; les sujets coordonnés avec « et » sont tous dans le sujet' : '') + '. '
    + (c.SU[0] > c.V[0] ? 'Ici le sujet est placé après le verbe. ' : '') + 'Le sujet ne comprend jamais un complément du verbe (où ? quand ? quoi ?)' + (neg ? ', ni « ne … pas »' : '') + (advs.length ? ', ni ' + (advs.length > 1 ? 'les adverbes ' : 'l’adverbe ') + gramQuote(advs) : '') + '.';
}

function createGramRun(sentence) {
  gramCtx(sentence, []); // refuse une phrase mal formée
  if (sentence.target !== 'verb' && sentence.target !== 'subj') throw new TypeError('Cible à choix : voir createGramChoiceRun');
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

/* ---------- Paliers 4 et 5 : diagnostics et messages des réponses à choix ---------- */
const GRAM_DETPRON = Object.freeze(['le', 'la', 'les', 'l’', 'leur']); // déterminant devant un nom, pronom devant un verbe
/* ce que précise un adverbe : une fréquence, un moment, ou (encore, déjà : ni l'un ni l'autre à coup sûr) le verbe */
const gramAdvWhat = (w, c) => ['souvent', 'toujours', 'parfois'].includes(w) ? 'à quelle fréquence cela se passe' : ['encore', 'déjà'].includes(w) ? 'le sens du verbe ' + c.q(c.V) : 'à quel moment cela se passe';
const gramPair = (c, u, v) => (c.x === u && c.a === v) || (c.x === v && c.a === u);
/* c = { x: réponse donnée, a: bonne réponse, w: mot marqué en minuscules } ; 1ʳᵉ règle vraie (tableaux modifiables exprès : tests/t99.js) */
const GRAM_NRULES = [
  ['nat-det-vs-pron', c => gramPair(c, 'det', 'pron') && GRAM_DETPRON.includes(c.w)],
  ['nat-adj-vs-nom', c => gramPair(c, 'adj', 'nom')],
  ['nat-verbe-vs-nom', c => gramPair(c, 'verbe', 'nom')],
  ['nat-adv-vs-adj', c => gramPair(c, 'adv', 'adj')],
  ['nat-prep-vs-det', c => gramPair(c, 'prep', 'det')],
  ['nat-other', () => true]
];
const GRAM_FRULES = [
  ['fn-cod-vs-ccl', c => gramPair(c, 'cod', 'ccl')],
  ['fn-cod-vs-cct', c => gramPair(c, 'cod', 'cct')],
  ['fn-attr-vs-cod', c => gramPair(c, 'attr', 'cod')],
  ['fn-ccl-vs-cct', c => gramPair(c, 'ccl', 'cct')],
  ['fn-sujet-vs-cod', c => gramPair(c, 'sujet', 'cod')],
  ['fn-other', () => true]
];
const gramOptions = kind => kind === 'nat' ? GRAM_NATS : GRAM_FNS;
/* contexte d'une phrase à choix ; refuse une cible incohérente avec les annotations (jamais de réponse fausse à cause d'une phrase mal construite) */
function gramMarkCtx(s) {
  const tgt = s && Array.isArray(s.tgt) ? s.tgt : [], c = gramCtx(s, tgt), cplts = s.groups.cplts || [], cfn = s.groups.cfn || [];
  const k = cplts.findIndex(g => gramSameSet(g, tgt)), i = tgt[0];
  if (!tgt.length || tgt.some(id => !c.tok[id]) || !gramOptions(s.target).some(o => o.id === s.ans)
    || !(s.target === 'nat' ? tgt.length === 1 && c.nat(i) === s.ans : s.ans === 'sujet' ? gramSameSet(tgt, s.groups.subj) : k >= 0 && cfn[k] === s.ans)) throw new TypeError('Cible incohérente');
  const q = ids => '« ' + gramWords(s, ids) + ' »', grp = [s.groups.subj, s.groups.verb, ...cplts].find(g => g.includes(i)) || [i], after = grp.filter(id => id > i);
  return Object.assign(c, { q, i, w: c.tok[i].w.toLowerCase(), W: q(tgt), grp, after, attr: grp.length === 1 && c.nat(i) === 'adj', isSubj: s.groups.subj.includes(i),
    noun: after.find(id => c.nat(id) === 'nom'), // nom qui suit dans le même groupe (déterminant, préposition)
    adjNoun: [i + 1, i - 1].find(id => grp.includes(id) && c.nat(id) === 'nom'), // nom que l'adjectif qualifie : toujours son voisin (juste après, sinon juste avant)
    inv: s.groups.subj[0] > c.V[0] });
}
function gramChoiceDiagnose(s, x) {
  const c = gramMarkCtx(s); if (!gramOptions(s.target).some(o => o.id === x)) throw new TypeError('Réponse inconnue : ' + String(x));
  if (x === s.ans) return { ok: true };
  return { ok: false, code: (s.target === 'nat' ? GRAM_NRULES : GRAM_FRULES).find(r => r[1]({ x, a: s.ans, w: c.w }))[0] };
}
const GRAM_THINGS = 'une personne, un animal, une chose, un lieu ou un moment';
/* accord à essayer pour que cet adjectif change vraiment de forme : nombre d'abord, genre si le nombre ne se voit pas (« heureux », « gros ») */
function gramAgree(w) {
  const a = GRAM_ADJ.find(x => [x.ms, x.fs, x.mp, x.fp].includes(w)); if (!a) return 'au pluriel';
  if (w === a.ms && w === a.mp) return 'féminin';
  return w === a.mp || w === a.fp ? 'au singulier' : 'au pluriel';
}
/* critère de la réponse DONNÉE (vrai en général) ; le nom de la bonne réponse `a` n'y figure pas */
const GRAM_NATCRIT = Object.freeze({
  det: a => 'Un déterminant est un petit mot comme un, la ou mes' + (a === 'nom' ? '.' : ', placé devant un nom.'),
  nom: () => 'Devant un nom, on peut mettre un, la, des ou mes.',
  adj: () => 'Un adjectif dit comment est une personne, un animal ou une chose.',
  verbe: () => 'Un verbe change de forme quand on le conjugue.',
  pron: a => 'Un pronom remplace ' + (a === 'nom' ? 'un autre groupe de mots' : 'un nom') + ' (il, elle, ils…).',
  adv: a => a === 'prep' ? 'Un adverbe (souvent, hier…) n’introduit pas d’autres mots.' : 'Un adverbe s’écrit toujours de la même façon (souvent, hier…).',
  prep: () => 'Une préposition introduit d’autres mots (dans la cour, de mon voisin).'
});
/* question qui mène à la BONNE réponse, sans la nommer */
function gramNatAsk(s, c) {
  const M = 'Le mot ' + c.W, V = c.q(c.V);
  switch (s.ans) {
    case 'det': return M + ' accompagne-t-il le nom ' + c.q([c.noun]) + ' ? Indique-t-il si ce nom est au singulier ou au pluriel ?';
    case 'nom': return M + ' désigne-t-il ' + GRAM_THINGS + ' ?';
    case 'adj': return M + ' dit-il comment est ' + (c.attr ? 'le sujet ' + c.q(c.SU) : c.q([c.adjNoun])) + ' ?';
    case 'verbe': return c.V.length > 1 ? 'Regarde ' + V + ' : ces deux mots vont ensemble. Le mot marqué est ' + c.W + '. Dis la phrase au présent ou au futur : que deviennent ces deux mots ?'
      : 'Dis la phrase à un autre temps (passé, présent ou futur) : le mot ' + c.W + ' change-t-il ?';
    case 'pron': {
      if (!c.isSubj) return M + ' est juste devant ' + c.q([c.i + 1]) + '. Remplace-t-il un nom qu’on n’a pas écrit ?';
      const who = { je: 'la personne qui parle', 'j’': 'la personne qui parle', nous: 'les personnes qui parlent', tu: 'la personne à qui l’on parle', vous: 'la ou les personnes à qui l’on parle' }[c.w];
      if (who) return M + ' désigne-t-il ' + who + ' ?';
      return 'Peut-on mettre à la place de ' + c.W + ' un nom avec son déterminant, comme ' + ({ elle: 'la fille', ils: 'les garçons', elles: 'les filles' }[c.w] || 'le garçon') + ' ?';
    }
    case 'adv': {
      const ne = c.w === 'pas' && s.tokens.find(t => /^n(e|’)$/i.test(t.w));
      if (ne) return M + ' va avec ' + c.q([ne.id]) + ' : que changent ces deux mots au sens de la phrase ?';
      return M + ' précise-t-il ' + gramAdvWhat(c.w, c) + ' ? S’écrit-il toujours de la même façon ?';
    }
    default: return 'Regarde ce qui suit : ' + c.q(c.after) + '. Le mot ' + c.W + ' sert-il à relier ' + (c.after.length > 1 ? 'ces mots' : 'ce mot') + ' au reste de la phrase ?';
  }
}
function gramNatMsg(s, code, x) {
  const c = gramMarkCtx(s), a = s.ans, M = 'Le mot ' + c.W;
  switch (code) {
    case 'nat-det-vs-pron': return 'Regarde ce qui vient juste après ' + c.W + ' : ' + c.q(a === 'det' ? c.after.filter(id => id <= c.noun) : [c.i + 1]) + '. ' + M + ' accompagne-t-il un nom, ou remplace-t-il un nom qu’on n’a pas écrit ?';
    case 'nat-adj-vs-nom': return a === 'adj' ? M + ' désigne-t-il une personne, un animal ou une chose, ou dit-il comment est ' + (c.attr ? 'le sujet ' + c.q(c.SU) : c.q([c.adjNoun])) + ' ?'
      : M + ' dit-il comment est quelqu’un ou quelque chose, ou désigne-t-il ' + GRAM_THINGS + ' ?';
    case 'nat-verbe-vs-nom': return a === 'verbe' ? (c.V.length > 1 ? '' : 'Un nom ne change pas quand on change le temps de la phrase. ') + gramNatAsk(s, c)
      : 'Dis la phrase à un autre temps (passé, présent ou futur) : le mot ' + c.W + ' change-t-il ? Désigne-t-il ' + GRAM_THINGS + ' ?';
    case 'nat-adv-vs-adj': return a === 'adj' ? 'Un adverbe s’écrit toujours de la même façon. Avec un ' + (c.attr ? 'sujet ' + gramAgree(c.w) : 'nom ' + gramAgree(c.w) + ' à la place de ' + c.q([c.adjNoun])) + ', le mot ' + c.W + ' changerait-il ?'
      : 'Un adjectif s’accorde avec un nom (petit, petite, petits). ' + M + ' peut-il changer ainsi, ou s’écrit-il toujours de la même façon ?';
    case 'nat-prep-vs-det': {
      if (a === 'det') { const pl = c.tok[c.noun].w, n = GRAM_NOUNS.find(y => y.pl === pl && y.sg !== pl), many = !!n || /^(les|des|[mts]es|[nv]os|leurs|ces)$/.test(c.w);
        return 'Une préposition ne s’accorde pas avec le nom. Remplace ' + c.q([c.noun]) + ' par un nom au ' + (many ? 'singulier' : 'pluriel') + ' : le mot ' + c.W + ' changerait-il ?'; }
      const d = c.after.length && c.nat(c.after[0]) === 'det' ? c.after[0] : -1;
      return d >= 0 ? 'Regarde ce qui suit ' + c.W + ' : dans ' + c.q(c.after) + ', il y a déjà un déterminant, ' + c.q([d]) + '. ' + M + ' accompagne-t-il un nom, ou sert-il à relier ces mots au reste de la phrase ?'
        : 'Un déterminant change avec le nom (un, une, des). ' + M + ' peut-il changer ainsi, ou sert-il seulement à introduire ' + c.q(c.after) + ' ?';
    }
    default:
      if (a === 'verbe' && x === 'prep' && c.w === 'a') return 'Attention, a et à se ressemblent. Remplace ' + c.W + ' par « avait » : la phrase a-t-elle encore un sens ?';
      if (a === 'prep' && x === 'verbe' && c.w === 'à') return 'Attention, a et à se ressemblent. Remplace ' + c.W + ' par « avait » : la phrase a-t-elle encore un sens ?';
      return GRAM_NATCRIT[x](a) + ' ' + gramNatAsk(s, c);
  }
}
/* mot interrogatif du COD : qui (nom de personne), quoi, « qui ou quoi » pour un pronom (le nom remplacé n'est pas écrit) */
function gramCodQ(c) {
  const id = c.sel.find(i => c.nat(i) === 'nom'), n = id !== undefined && GRAM_NOUNS.find(y => y.sg === c.tok[id].w || y.pl === c.tok[id].w);
  return id === undefined ? 'qui ou quoi' : n && n.classe === 'humain' ? 'qui' : 'quoi';
}
/* COD nominal défini ou possessif : lui seul se remplace par le, la, l’ ou les (avec un, une, des, de : « en ») */
const gramCodDef = c => c.sel.length > 1 && /^(le|la|les|l’|[mts](on|a|es)|[nv]otre|[nv]os|leurs?)$/.test(c.w);
function gramFnMsg(s, code, x) {
  const c = gramMarkCtx(s), a = s.ans, G = (c.sel.length > 1 ? 'Le groupe ' : 'Le mot ') + c.W, g = G[0].toLowerCase() + G.slice(1), Q = gramQuestion(s, c), v = gramWords(s, c.V), ask = w => '« ' + v + ' ' + w + ' ? »';
  const ccq = x === 'ccl' ? 'où ?' : 'quand ?', ccn = x === 'ccl' ? 'Un CC de lieu' : 'Un CC de temps';
  if (a === 'cod') {
    const o = gramCodQ(c), pron = c.sel.length === 1 && c.nat(c.i) === 'pron';
    /* pronom : on ne répond pas « les » à « aiment qui ? » ; c'est le nom remplacé qui répondrait */
    const who = pron ? 'ce nom' : g, rep = pron ? 'répondrait-il' : 'répond-il', intro = pron ? G + ' remplace un nom qu’on n’a pas écrit. ' : '';
    if (x === 'attr') return 'L’attribut dit comment est le sujet, avec le verbe être. Quel est le verbe de cette phrase ? ' + intro + 'Pose la question ' + ask(o) + ' : ' + who + ' y ' + rep + ' ?';
    if (x === 'sujet') return !pron && GRAM_PLAIN.includes(s.vid) ? 'Pose la question ' + ask(o) + ' : ' + who + ' y ' + rep + ' ? Le sujet, lui, répond à la question « ' + Q + ' ».' // avoir, faire : Q contient déjà le groupe marqué
      : intro + 'Pose deux questions : « ' + Q + ' » et ' + ask(o) + '. À laquelle ' + who + ' ' + rep + ' ?';
    return intro + 'Pose deux questions' + (pron ? '' : ' après le verbe') + ' : ' + ask(o) + ' et ' + ask(ccq.slice(0, -2)) + '. À laquelle ' + who + ' ' + rep + ' ?' + (gramCodDef(c) ? ' Peut-on remplacer ce groupe par le, la, l’ ou les ?' : '');
  }
  if (a === 'ccl' || a === 'cct') {
    if (x === 'cod') return 'Un COD répond à la question qui ? ou quoi ? posée après le verbe. ' + G + ' répond-il à l’une de ces questions, ou à une autre : où ? quand ?';
    if (x === 'attr') return 'L’attribut dit comment est le sujet, avec le verbe être. ' + G + ' dit-il comment est le sujet, ou répond-il à une autre question : où ? quand ?';
    if (x === 'sujet') return 'Pose la question : ' + Q + ' ' + G + ' répond-il à cette question, ou à une autre : où ? quand ?';
    return 'Pose les deux questions : où ? et quand ? À laquelle ' + g + ' répond-il ?';
  }
  if (a === 'attr') {
    if (x === 'cod') return 'Regarde le verbe : ' + c.q(c.V) + '. Est-ce une action faite sur quelqu’un ou sur quelque chose ? ' + G + ' désigne-t-il une autre personne ou une autre chose, ou dit-il comment est le sujet ?';
    if (x === 'sujet') return 'Le sujet dit de qui ou de quoi on parle. ' + G + ' dit-il de qui ou de quoi on parle, ou comment est cette personne, cet animal ou cette chose ?';
    return ccn + ' répond à la question ' + ccq + ' ' + G + ' répond-il à cette question, ou dit-il comment est le sujet ?';
  }
  /* bonne réponse : sujet */
  const own = 'Pose aussi cette question : ' + Q + ' ' + G + ' y répond-il ?';
  if (x === 'cod') return 'Un COD répond à la question qui ? ou quoi ? posée après le verbe. ' + own + (c.inv ? ' Attention : un groupe placé après le verbe n’est pas toujours un COD.' : '');
  return (x === 'attr' ? 'Un attribut dit comment est quelqu’un ou quelque chose, avec le verbe être.' : ccn + ' répond à la question ' + ccq) + ' ' + own;
}
/* explications (2ᵉ échec) : la bonne réponse et ce qui la prouve dans CETTE phrase */
function gramNatExplain(s) {
  const c = gramMarkCtx(s), W = c.W, V = c.q(c.V), verb = GRAM_IX.verb[s.vid], inf = verb ? ' ' + verb.inf : '';
  switch (s.ans) {
    case 'det': return W + ' est un déterminant : il accompagne le nom ' + c.q([c.noun]) + ' et indique s’il est au singulier ou au pluriel.' + (GRAM_DETPRON.includes(c.w) ? ' Devant un verbe, ce serait un pronom.' : '');
    case 'nom': { const b = c.grp.includes(c.i - 1) && c.nat(c.i - 1) === 'adj' ? c.i - 2 : c.i - 1, d = c.grp.includes(b) && c.nat(b) === 'det' ? b : undefined; // son propre déterminant (« du fermier » n'en montre pas)
      return W + ' est un nom : un nom désigne ' + GRAM_THINGS + '.' + (d !== undefined ? ' Ici, il a un déterminant : ' + c.q([d]) + '.' : ''); }
    case 'adj': return W + ' est un adjectif : il dit comment est ' + (c.attr ? 'le sujet ' + c.q(c.SU) + ', même s’il en est séparé par le verbe ' + V + ', et il s’accorde avec lui.' : c.q([c.adjNoun]) + ' et il s’accorde avec ce nom.');
    case 'verbe':
      if (c.V.length < 2) return W + ' est un verbe : c’est ' + (inf ? 'le verbe' + inf + ', conjugué' : 'un mot conjugué') + '. Il change quand on change le temps de la phrase.';
      return c.i === c.V[0] ? W + ' est un verbe : c’est l’auxiliaire ' + (verb && verb.aux === 'etre' ? 'être' : 'avoir') + '. Avec le participe passé ' + c.q([c.V[1]]) + ', il forme le passé composé.'
        : W + ' est un verbe : c’est le participe passé' + (inf ? ' du verbe' + inf : '') + '. Avec l’auxiliaire ' + c.q([c.V[0]]) + ', il forme le passé composé.';
    case 'pron': return c.isSubj ? W + ' est un pronom personnel : c’est le sujet du verbe ' + V + '. Il désigne une ou plusieurs personnes sans employer de nom.'
      : W + ' est un pronom : il remplace un nom qu’on n’a pas écrit et il est placé devant le verbe ' + V + '.' + (GRAM_DETPRON.includes(c.w) ? ' Devant un nom, ce serait un déterminant.' : '');
    case 'adv': { const ne = c.w === 'pas' && s.tokens.find(t => /^n(e|’)$/i.test(t.w));
      return W + ' est un adverbe : ' + (ne ? 'avec ' + c.q([ne.id]) + ', il met la phrase à la forme négative' : 'il précise ' + gramAdvWhat(c.w, c)) + '. Il s’écrit toujours de la même façon.'; }
    default: return W + ' est une préposition : elle introduit ' + c.q(c.after) + ' et relie ' + (c.after.length > 1 ? 'ces mots' : 'ce mot') + ' au reste de la phrase. Elle ne s’accorde jamais.';
  }
}
function gramFnExplain(s) {
  const c = gramMarkCtx(s), W = c.W, V = c.q(c.V), v = gramWords(s, c.V);
  switch (s.ans) {
    case 'sujet': return gramQuestion(s, c) + ' La réponse est ' + W + ' : c’est le sujet du verbe ' + V + '.' + (c.inv ? ' Ici, le sujet est placé après le verbe.' : '');
    case 'cod': return c.sel.length === 1 && c.nat(c.i) === 'pron' ? W + ' est le COD du verbe ' + V + ' : c’est un pronom, il remplace un nom qui répondrait à la question « ' + v + ' qui ou quoi ? ».'
      : W + ' est le COD du verbe ' + V + ' : ce groupe répond à la question « ' + v + ' ' + gramCodQ(c) + ' ? ».' + (gramCodDef(c) ? ' On peut le remplacer par le, la, l’ ou les, placé devant le verbe.' : '');
    case 'ccl': return W + ' est un CC de lieu : ce groupe répond à la question où ? et précise le lieu.';
    case 'cct': return W + ' est un CC de temps : ' + (c.sel.length > 1 ? 'ce groupe' : 'ce mot') + ' répond à la question quand ? et précise quand cela se passe.';
    default: return W + ' est un attribut du sujet : avec le verbe être (' + V + '), ce mot dit comment est le sujet ' + c.q(c.SU) + '.';
  }
}

function createGramChoiceRun(sentence) {
  if (!sentence || (sentence.target !== 'nat' && sentence.target !== 'fn')) throw new TypeError('Cible sans choix : voir createGramRun');
  gramMarkCtx(sentence); // refuse une phrase mal formée ou une réponse incohérente
  const s = JSON.parse(JSON.stringify(sentence)), options = gramOptions(s.target), errors = [];
  let status = 'pending', tries = 0, over = false, pick = null;
  return {
    layout: { tokens: s.tokens.map(t => ({ id: t.id, w: t.w, glue: !!t.glue })), mark: s.tgt.slice(), kind: s.target, options },
    choose(id) { if (over || !options.some(o => o.id === id)) return false; pick = id; return true; },
    validate() {
      if (over) return { status: 'ignored' };
      if (pick === null) return { status: 'refused', code: 'empty', msg: 'Choisis d’abord une réponse.' };
      const d = gramDiagnose(s, pick);
      if (d.ok) { status = 'ok'; over = true; return { status: 'ok' }; }
      tries++; errors.push({ code: d.code });
      const msg = gramMsg(s, d.code, pick);
      if (tries >= 2) { over = true; status = 'revealed'; pick = s.ans; return { status: 'revealed', code: d.code, msg, explain: gramExplain(s), reveal: [s.ans] }; }
      status = 'wrong'; return { status: 'wrong', code: d.code, msg };
    },
    active: () => over ? null : { kind: s.target, question: GRAM_Q[s.target] },
    state: () => ({ status, selected: pick === null ? [] : [pick], tries }),
    done: () => over,
    result: () => ({ ok: over && errors.length === 0, errors: errors.map(e => ({ code: e.code })) })
  };
}

/* ---------- Famille Accorder : run à deux étapes, diagnostics, messages (contrat : RUN À DEUX ÉTAPES, dans l'en-tête de la partie 2) ---------- */
const GRAM_ACC_Q = Object.freeze({ giver: 'Quel mot commande l’accord du mot incomplet ? Touche-le.', ending: 'Choisis la fin du mot.' });
/* genre et nombre que marque chaque puce (hors verbes) ; personnes avec lesquelles va chaque fin de verbe du 1ᵉʳ groupe au présent */
const GRAM_ACC_MARK = Object.freeze({ rien: 'ms', e: 'fs', s: 'mp', es: 'fp', x: 'mp', aux: 'mp', 'é': 'ms', 'ée': 'fs', 'és': 'mp', 'ées': 'fp' });
const GRAM_ACC_WITH = Object.freeze({ e: '« je », « il » ou « elle »', es: '« tu »', ons: '« nous »', ez: '« vous »', ent: '« ils » ou « elles »' });
const GRAM_ACC_GN = Object.freeze({ ms: 'masculin singulier', fs: 'féminin singulier', mp: 'masculin pluriel', fp: 'féminin pluriel' });
/* contexte ; refuse une phrase dont trou, donneur ou fin contredisent les annotations : on remet le mot entier et on redemande ses trous au calcul du générateur */
function gramAccCtx(s) {
  const bad = () => { throw new TypeError('Phrase à accorder incohérente'); };
  if (!s || s.fam !== 'acc' || !Array.isArray(s.tokens) || !s.groups || !Array.isArray(s.groups.subj) || !Array.isArray(s.groups.verb) || !Array.isArray(s.groups.cplts) || !Array.isArray(s.groups.cfn) || !s.gap || !Array.isArray(s.giver) || !Object.prototype.hasOwnProperty.call(GRAM_ACC_CHIPS, s.chips)) bad();
  const T = s.tokens, id = s.gap.id, stem = s.gap.stem, chips = GRAM_ACC_CHIPS[s.chips];
  if (!T[id] || T.some((t, i) => t.id !== i) || T[id].w !== stem + '__' || !chips.some(o => o.id === s.ans) || (s.noGiver === true) !== (s.gab === 'pca') || (s.giver.length === 0) !== (s.gab === 'pca')) bad();
  const full = stem + (s.ans === 'rien' ? '' : s.ans), whole = Object.assign({}, s, { tokens: T.map(t => t.id === id ? Object.assign({}, t, { w: full }) : t) });
  if (!gramAccHoles(whole, s.gab).some(h => h.id === id && h.stem === stem && h.ans === s.ans && gramSameSet(h.giver, s.giver))) bad();
  if (s.p === 2 || s.p === 3) { // le trou d'un verbe ne dit que sa forme écrite : on vérifie qu'elle va avec le sujet (personne du pronom, nombre du nom)
    const w = T[s.giver[0]].w.toLowerCase().replace('j’', 'je'), pr = GRAM_PRON.find(x => x.w === w), k = pr ? '' : gramAccKey(T, s.groups.subj);
    if (s.ans !== (pr ? GRAM_ACC_VEND[pr.idx] : k && k[1] === 'p' ? 'ent' : 'e')) bad();
  }
  const { subj, verb } = s.groups, nat = i => T[i].nature, cut = subj.findIndex(i => nat(i) === 'prep' || nat(i) === 'prep+det'), g = s.giver[0];
  const show = i => nat(i) === 'pron' ? T[i].w.toLowerCase().replace('j’', 'je') : T[i].w, q = w => '« ' + w + ' »';
  const ownDet = i => { let k = i - 1; while (T[k] && nat(k) === 'adj') k--; return T[k] && nat(k) === 'det' ? k : -1; };
  return { s, T, nat, gap: id, G: q(T[id].w), full: q(full), chips, subj, verb, cn: cut < 0 ? [] : subj.slice(cut), heads: gramAccHeads(T, subj), g, coord: s.giver.length > 1, pron: s.giver.length === 1 && nat(g) === 'pron',
    kind: s.gab === 'pca' ? 'avoir' : s.gab === 'nomgn' ? 'nom' : s.p === 2 || s.p === 3 ? 'verbe' : 'adj', q, show, ownDet, giver: s.giver.map(i => q(show(i))).join(' et '), subject: subj.length === 1 ? q(show(subj[0])) : q(gramWords(s, subj)) };
}
const gramAccPlural = e => e === 'ent' || (!!GRAM_ACC_MARK[e] && GRAM_ACC_MARK[e][1] === 'p');
const gramAccGender = e => GRAM_ACC_MARK[e][0];
/* précédence : la 1ʳᵉ règle vraie gagne (tableaux modifiables exprès : tests/t103.js). Étape 1 : c.x = id du mot touché, ou 'none' ; étape 2 : c.x = puce choisie, c.a = bonne puce */
const GRAM_AGRULES = [
  ['acc-giver-none', c => c.kind === 'avoir' && c.x !== 'none'],
  ['acc-giver-receiver', c => c.x === c.gap],
  ['acc-giver-det', c => c.s.gab === 'adjgn' && c.x === c.ownDet(c.g)],
  ['acc-giver-cn', c => c.cn.includes(c.x)],
  ['acc-giver-neighbour', c => c.x === c.gap - 1 || c.x === c.gap + 1],
  ['acc-giver-other', () => true]
];
const GRAM_AERULES = [
  ['acc-avoir-trap', c => c.kind === 'avoir'],
  ['acc-person-wrong', c => c.kind === 'verbe' && !(gramPair(c, 'e', 'ent') && c.show(c.g) !== 'je')],
  ['acc-plural-forgot', c => gramAccPlural(c.a) && !gramAccPlural(c.x)],
  ['acc-plural-extra', c => !gramAccPlural(c.a) && gramAccPlural(c.x)],
  ['acc-other', c => c.kind === 'nom' || c.x === 'x' || c.x === 'aux'],
  ['acc-feminine-forgot', c => gramAccGender(c.a) === 'f'],
  ['acc-feminine-extra', () => true]
];
/* x = id d'un mot ou 'none' : étape 1 ; id de puce : étape 2 */
const gramAccIsGiver = x => Number.isInteger(x) || x === 'none';
function gramAccDiagnose(s, x) {
  const c = gramAccCtx(s), first = gramAccIsGiver(x);
  if (first ? x !== 'none' && !c.T[x] : !c.chips.some(o => o.id === x)) throw new TypeError('Réponse inconnue : ' + String(x));
  if (first ? (x === 'none' ? c.kind === 'avoir' : s.giver.includes(x)) : x === s.ans) return { ok: true }; // sujets coordonnés : l'un des deux noyaux suffit
  return { ok: false, code: (first ? GRAM_AGRULES : GRAM_AERULES).find(r => r[1](Object.assign(c, { x, a: s.ans })))[0] };
}
/* « Qui est-ce qui saut__ ? », « Qui est-ce qui n’est pas content__ ? » : le mot incomplet reste incomplet (écrire « saute » donnerait la fin) ; être à la 3ᵉ personne du singulier */
function gramAccWho(c) {
  const { T, s, gap } = c, last = c.subj[c.subj.length - 1], be = s.p === 4 ? GRAM_IX.verb.etre.forms[s.tense][2] : '';
  const ids = T.map(t => t.id).filter(i => (i > last && i <= gap && T[i].w !== 'aussi') || (i === gap + 1 && T[i].w === 'pas'));
  let out = ''; ids.forEach((i, k) => { let w = be && i === c.verb[0] ? be : T[i].w; if (/^n(e|’)$/.test(w) && be) w = GRAM_VOYELLE.test(be) ? 'n’' : 'ne'; out += (k && !out.endsWith('’') ? ' ' : '') + w; });
  const alive = c.heads.some(i => c.nat(i) === 'pron' || ['humain', 'animal'].includes(gramNounOf(T[i].w).classe));
  return (alive ? 'Qui est-ce qui ' : 'Qu’est-ce qui ') + out + ' ?';
}
const gramAccAux = c => 'Observe l’auxiliaire ' + c.q(c.T[c.verb[0]].w) + ' : est-ce le verbe être ou le verbe avoir ? Avec lequel des deux le participe passé s’accorde-t-il avec le sujet ?';
/* étape 1 : la question à se poser (P1 à P4) */
function gramAccAsk(c) {
  if (c.s.gab === 'adjgn') return c.G + ' est un adjectif : quel nom décrit-il ?';
  if (c.s.gab === 'nomgn') return c.G + ' est un nom : quel déterminant (' + ['le', 'la', 'un', 'des', 'mes'].filter(w => w !== c.T[c.g].w.toLowerCase()).join(', ') + '…) indique s’il y en a un seul ou plusieurs ?';
  return (c.kind === 'verbe' ? c.G + ' est le verbe : il' : 'Avec le verbe être, ' + c.G) + ' s’accorde avec le sujet. Pose-toi la question : ' + gramAccWho(c) + (c.coord ? ' Touche l’un des mots principaux de la réponse.' : ' Touche le mot principal de la réponse.');
}
/* étape 2 : ce que marque la fin choisie, puis la question sur le nombre ou le genre du donneur */
function gramAccChosen(c) {
  if (c.kind === 'verbe') return 'La fin ' + c.q(c.x) + ' va avec ' + GRAM_ACC_WITH[c.x] + '. ';
  if (c.kind === 'nom') return 'Ta réponse ne marque pas le pluriel. ';
  if (c.x === 'rien') return 'Sans lettre ajoutée, l’adjectif est au masculin singulier. ';
  return 'La fin ' + c.q(c.x) + (c.x === 'x' || c.x === 'aux' ? ' marque le pluriel de certains mots. ' : ' va avec un mot ' + GRAM_ACC_GN[GRAM_ACC_MARK[c.x]] + '. ');
}
function gramAccNumQ(c) {
  if (c.kind === 'nom') return 'Le déterminant ' + c.giver + ' commande la fin du nom : annonce-t-il le singulier ou le pluriel ?';
  if (c.coord) return 'Deux noms commandent l’accord : ' + c.giver + '. Quand on parle des deux ensemble, est-ce du singulier ou du pluriel ?';
  const d = c.pron ? -1 : c.ownDet(c.g), det = d >= 0 && !/^(de|d’)$/i.test(c.T[d].w) ? ', avec le déterminant ' + c.q(c.T[d].w) : ''; // jamais « Regarde » : ce serait la réponse de « regard__ »
  return 'Le mot qui commande l’accord est ' + c.giver + det + '. Ce ' + (c.pron ? 'pronom' : 'nom') + ' est-il au singulier ou au pluriel ?';
}
function gramAccGenQ(c) {
  if (c.coord) return 'Observe les deux noms, ' + c.giver + ' : y a-t-il un nom masculin parmi eux ?';
  return c.pron ? 'Le pronom ' + c.giver + ' est-il masculin ou féminin ?' : 'Devant le nom ' + c.q(gramNounOf(c.T[c.g].w).sg) + ', dit-on « un » ou « une » ?';
}
function gramAccMsg(s, code, x) {
  const c = Object.assign(gramAccCtx(s), { x, a: s.ans });
  if (gramAccIsGiver(x)) {
    const W = x === 'none' ? '' : c.q(c.show(x));
    if (s.p === 5) { // même texte avec être et avec avoir : dire lequel des deux, ou qu'il y a un accord, répondrait à la question du palier
      if (x === 'none' || c.heads.includes(x)) return gramAccAux(c);
      return W + (x === c.gap ? ' est le mot incomplet : il ne se commande pas lui-même. ' : c.cn.includes(x) ? ' est dans le groupe ' + c.q(gramWords(s, c.cn)) + ', qui complète un autre nom. ' : ' n’est pas le mot principal du sujet. ')
        + gramAccAux(c) + ' S’il s’accorde ici, trouve le mot principal du sujet.';
    }
    const ask = gramAccAsk(c);
    if (c.nat(x) === 'adj' && x !== c.gap && !c.cn.includes(x)) return W + ' est un adjectif : il s’accorde avec le nom qu’il décrit, il ne commande pas l’accord. ' + ask;
    switch (code) {
      case 'acc-giver-receiver': return 'Tu as touché le mot incomplet : trouve le mot qui le commande. ' + ask;
      case 'acc-giver-det': return W + ' accompagne le nom, mais un adjectif s’accorde avec un nom, pas avec un déterminant. ' + ask;
      case 'acc-giver-cn': return W + ' est dans le groupe ' + c.q(gramWords(s, c.cn)) + ', qui complète un autre nom : lequel ? ' + ask;
      case 'acc-giver-neighbour': return W + ' est juste ' + (x < c.gap ? 'avant' : 'après') + ' le mot incomplet, mais le mot voisin ne commande pas toujours l’accord. ' + ask;
      default: return W + (c.nat(x) === 'conj' ? ' relie deux noms : il ne commande pas l’accord. ' : c.nat(x) === 'det' ? (s.p === 1 ? ' accompagne un autre nom. ' : c.subj.includes(x) ? ' accompagne un nom, mais ce n’est pas le mot principal du groupe. ' : ' accompagne un nom qui n’est pas le sujet. ') : ' ne commande pas cet accord. ') + ask;
    }
  }
  switch (code) {
    case 'acc-avoir-trap': return c.q(c.T[c.verb[0]].w) + ' est l’auxiliaire avoir. Avec avoir, que dit la règle : le participe passé s’accorde-t-il avec le sujet ?';
    case 'acc-person-wrong': return gramAccChosen(c) + (c.pron ? 'Ici, le sujet est ' + c.giver + '. Quelle fin le verbe prend-il avec ce pronom ?'
      : (x === 'es' && s.ans === 'ent' ? 'Un verbe ne marque pas le pluriel comme un nom. ' : '') + 'Ici, le sujet est ' + c.subject + '. Par quel pronom peux-tu le remplacer : il, elle, ils ou elles ?');
    case 'acc-plural-forgot': case 'acc-plural-extra': // le genre aussi est faux : signalé seulement
      return gramAccChosen(c) + gramAccNumQ(c) + (c.kind === 'adj' && gramAccGender(x) !== gramAccGender(s.ans) ? ' Vérifie aussi le genre.' : '');
    case 'acc-feminine-forgot': case 'acc-feminine-extra': return gramAccChosen(c) + 'Pense au genre. ' + gramAccGenQ(c);
    default: return c.kind === 'nom' ? 'Tu as pensé au pluriel. ' + { s: 'La fin « s » va avec la plupart des noms, mais pas avec celui-ci.', es: 'La fin « es » met un e de trop.', x: 'La fin « x » va surtout avec les noms en -eau.', aux: 'La fin « aux » va avec des noms en -al.' }[x]
        + ' Comment ce nom s’écrit-il au singulier ? La fin du singulier t’aide à choisir.'
      : 'Tu as pensé au pluriel, mais ' + c.q(x) + ' ne sert que pour certains mots (un gâteau, des gâteaux ; un cheval, des chevaux). Que faut-il ajouter à ' + c.q(s.gap.stem) + ' pour marquer le genre et le nombre ?';
  }
}
/* explications (2ᵉ échec d'une étape) ; celle de l'étape 1 ne dit rien de la fin, encore à trouver */
function gramAccExplain(s, step) {
  const c = gramAccCtx(s), aux = s.p === 5 ? c.q(c.T[c.verb[0]].w) : '', k = c.kind === 'nom' || c.kind === 'avoir' ? null : c.s.gab === 'adjgn' ? null : gramAccKey(c.T, c.subj);
  if (step === 'giver') {
    if (c.kind === 'avoir') return aux + ' est le verbe avoir : avec avoir, le participe passé ne s’accorde pas avec le sujet. Ici, aucun mot ne commande l’accord.';
    if (s.gab === 'adjgn') return 'C’est ' + c.giver + ' qui commande l’accord : l’adjectif ' + c.G + ' décrit ce nom et s’accorde avec lui.';
    if (s.gab === 'nomgn') return 'C’est ' + c.giver + ' qui commande l’accord : ce déterminant accompagne le nom ' + c.G + ' et indique s’il y en a un seul ou plusieurs.';
    const pc = s.p === 3 && c.T.find(t => t.id > c.subj[c.subj.length - 1] && t.id < c.gap && t.nature === 'pron');
    return (c.kind === 'verbe' ? 'Le verbe s’accorde avec son sujet. ' : s.p === 4 ? 'Avec le verbe être, l’adjectif s’accorde avec le sujet. ' : aux + ' est le verbe être : avec être, le participe passé s’accorde avec le sujet. ')
      + (c.pron ? 'Ici, le sujet est le pronom ' + c.giver + ' : c’est lui qui commande l’accord.' : 'Ici, le sujet est ' + c.subject + '. ' + (c.coord ? 'Les deux noms, ' + c.giver + ', commandent l’accord ensemble.' : 'Son mot principal est ' + c.giver + ' : c’est lui qui commande l’accord.'))
      + (c.cn.length ? ' Le groupe ' + c.q(gramWords(s, c.cn)) + ' ne fait que compléter ce nom.' : '') + (pc ? ' ' + c.q(pc.w) + ' est un pronom COD, pas le sujet.' : '');
  }
  if (c.kind === 'avoir') { const key = gramAccKey(c.T, c.subj);
    return aux + ' est le verbe avoir : avec avoir, le participe passé ne s’accorde pas avec le sujet. On écrit donc ' + c.full + (key && key !== 'ms' ? ', même si le sujet ' + c.subject + ' est au ' + GRAM_ACC_GN[key] : '') + '.'; }
  if (c.kind === 'nom') { const n = c.q(gramNounOf(s.gap.stem + s.ans).sg), why = s.ans === 's' ? 'Au pluriel, on ajoute un s à ' + n : s.ans === 'aux' ? 'Comme beaucoup de noms en -al, ' + n + ' change sa fin en -aux au pluriel'
      : /eau »$/.test(n) ? 'Les noms en -eau, comme ' + n + ', prennent un x au pluriel' : n + ' est un des quelques noms en -ou qui prennent un x au pluriel';
    return 'Le déterminant ' + c.giver + ' annonce le pluriel. ' + why + ' : on écrit ' + c.full + '.'; }
  if (c.kind === 'verbe') { const p = c.pron ? c.show(c.g) : { ms: 'il', fs: 'elle', mp: 'ils', fp: 'elles' }[k];
    return (c.pron ? 'Le sujet est ' + c.giver + '. ' : 'On peut remplacer le sujet ' + c.subject + ' par ' + c.q(p) + '. ') + 'Au présent, avec ' + c.q(p) + ', un verbe comme ' + GRAM_IX.verb[s.vid].inf + ' se termine par ' + c.q(s.ans) + ' : on écrit ' + c.full + '.'; }
  const m = GRAM_ACC_MARK[s.ans], what = s.p === 5 ? 'le participe passé' : 'l’adjectif';
  const why = c.coord ? c.giver + ' : ces deux noms ensemble font un pluriel. ' + (m === 'fp' ? 'Tous les deux sont féminins, donc l’accord se fait au féminin pluriel' : c.s.giver.every(i => gramNounOf(c.T[i].w).genre === 'm') ? 'Tous les deux sont masculins, donc l’accord se fait au masculin pluriel' : 'L’un des deux est masculin, donc l’accord se fait au masculin pluriel')
    : c.giver + ' est un ' + (c.pron ? 'pronom ' : 'nom ') + GRAM_ACC_GN[m] + ', donc ' + what + ' se met au ' + GRAM_ACC_GN[m];
  if (s.p === 5) return why + '. Le participe passé est ' + c.q(s.gap.stem + 'é') + ' : ' + (m === 'ms' ? 'on n’y ajoute rien, il garde la fin « é ».' // pas de puce « rien » en P5 : la fin à choisir est « é »
    : 'on y ajoute ' + { fs: 'un e pour le féminin', mp: 'un s pour le pluriel', fp: 'un e pour le féminin et un s pour le pluriel' }[m] + ', et on écrit ' + c.full + '.');
  return why + '. ' + { ms: 'On n’ajoute rien', fs: 'On ajoute un e pour le féminin', mp: 'On ajoute un s pour le pluriel', fp: 'On ajoute un e pour le féminin et un s pour le pluriel' }[m] + ' : on écrit ' + c.full + '.';
}

function createGramAccRun(sentence) {
  gramAccCtx(sentence); // refuse une phrase incohérente
  const s = JSON.parse(JSON.stringify(sentence)), ids = s.tokens.map(t => t.id), options = GRAM_ACC_CHIPS[s.chips], noGiver = s.p === 5, errors = []; // noGiver : constante de palier, JAMAIS s.noGiver (solution)
  const steps = ['giver', 'ending'].map(kind => ({ kind, status: 'pending', pick: null, tries: 0 }));
  let at = 0; const cur = () => steps[at] || null, on = kind => at < 2 && steps[at].kind === kind;
  const picked = st => st.pick === null || st.pick === 'none' ? [] : Array.isArray(st.pick) ? st.pick.slice() : [st.pick];
  return {
    layout: { tokens: s.tokens.map(t => ({ id: t.id, w: t.w, glue: !!t.glue })), gap: s.gap.id, noGiver, options },
    toggleGiver(id) { if (!on('giver') || !ids.includes(id)) return false; const st = cur(); st.pick = st.pick === id ? null : id; return st.pick === id; },
    chooseNone() { if (!on('giver') || !noGiver) return false; cur().pick = 'none'; return true; },
    choose(id) { const good = on('ending') && options.some(o => o.id === id); if (good) cur().pick = id; return good; },
    validate() {
      const st = cur(); if (!st) return { status: 'ignored' };
      if (st.pick === null) return { status: 'refused', code: 'empty', msg: st.kind === 'giver' ? 'Touche d’abord un mot' + (noGiver ? ', ou le bouton « Aucun mot ne commande l’accord ».' : '.') : 'Choisis d’abord une fin.' };
      const d = gramAccDiagnose(s, st.pick);
      if (d.ok) { st.status = 'ok'; at++; return { status: 'ok' }; }
      st.tries++; errors.push({ code: d.code });
      const msg = gramAccMsg(s, d.code, st.pick);
      if (st.tries < 2) { st.status = 'wrong'; return { status: 'wrong', code: d.code, msg }; }
      st.status = 'revealed'; st.pick = st.kind === 'ending' ? s.ans : s.giver.length ? s.giver.slice() : 'none'; at++;
      return { status: 'revealed', code: d.code, msg, explain: gramAccExplain(s, st.kind), reveal: st.kind === 'ending' ? [s.ans] : s.giver.slice() };
    },
    active: () => cur() ? { kind: cur().kind, question: GRAM_ACC_Q[cur().kind] } : null,
    state: () => ({ step: at, steps: steps.map(st => ({ kind: st.kind, status: st.status, selected: picked(st), none: st.pick === 'none', tries: st.tries })) }),
    done: () => at > 1,
    result: () => ({ ok: at > 1 && errors.length === 0, errors: errors.map(e => ({ code: e.code })) })
  };
}

/* Tirage pour l'écran : une phrase du palier p, jamais la même que la précédente, et son run. L'écran ne reçoit que le run : la phrase annotée et sa clé (qui contient la réponse en P4 et P5 d'Analyser et partout dans Accorder) ne sortent pas d'ici.
   fam = 'ana' (défaut) ou 'acc' ; la phrase précédente est retenue par famille. */
const gramNextRun = (() => {
  const prev = { ana: '', acc: '' };
  return (p, rng = Math.random, fam = 'ana') => { const s = genGram(fam, p, rng, prev[fam]); prev[fam] = s.key; return fam === 'acc' ? createGramAccRun(s) : s.target === 'nat' || s.target === 'fn' ? createGramChoiceRun(s) : createGramRun(s); };
})();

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
   PLAFOND : le palier débloqué ne dépasse jamais GRAM_MAXP ; `m` seulement quand la série réussie (normale ou d'essai libre, comme calcFinish et geoFinish) est jouée à p = GRAM_MAXP. */
function gramFinish(fam, p, ok) {
  gramCheckFam(fam);
  if (!Number.isInteger(p) || p < 1 || p > GRAM_LIVEP) throw new RangeError('Palier hors 1..' + GRAM_LIVEP + ' : ' + String(p));
  const cur = gramState(fam); ok = !!ok;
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
      if (good >= GRAM_PASS) { series = 'passed'; if (cur.p >= GRAM_MAXP) next.m = true; else next.p = cur.p + 1; } else series = 'failed';
    }
  } else if (p > cur.p) { // essai libre
    series = trialStep(cur, next, p, ok, GRAM_SERIES, GRAM_PASS);
    if (series === 'passed') { next.r = []; if (p >= GRAM_MAXP) next.m = true; next.p = Math.min(GRAM_MAXP, p + 1); }
  } // palier plus bas : rejeu, seul `done` avance
  if (next.t && next.t.p <= next.p) delete next.t; // essai devenu sans objet
  db.activity.gram[fam] = next;
  save();
  return { series, p: next.p, r: next.r.slice(), t: next.t && next.t.p === p ? next.t.r.slice() : [] };
}
