/* Révizio — atelier de grammaire : le lexique (données pures, aucun calcul).
   TOUT est écrit en toutes lettres : pluriels, féminins, conjugaisons, participes (cheval/chevaux, travail/travaux, ils/elles…). Aucune règle de grammaire ici : le générateur (gram.js)
   assemble, ce fichier ne fait que dire. Les listes sont gelées en profondeur. Validé par tests/t93.js (règles écrites séparément du lexique, homographes, couverture des thèmes).

   RÈGLES DU LEXIQUE
   - Niveau 6e, vocabulaire d'enfant. Un mot ambigu (homographe nom/verbe : « ferme », « porte », « couvent », « garde », « marche », « danse », « joue », « chante », « cours », « court », « lit »,
     « classe », « cuisine », « neige », « équipe »…) n'entre JAMAIS comme nom ; aucune forme de nom ou d'adjectif ne s'écrit comme une forme d'un verbe du lexique (le test le vérifie).
   - DÉROGATIONS NOMMÉES (homographes d'un verbe courant HORS lexique, acceptés parce que les phrases n'emploient que les verbes du lexique et qu'un déterminant précède toujours le nom,
     donc l'analyse reste univoque) : noms livre (livrer), table (tabler), chambre (chambrer), trousse (trousser) ; adjectifs calme (calmer), poli (polir), propre, fatigué (participe de fatiguer).
     Toute autre entrée de ce genre est refusée par t93 (liste noire de verbes courants, noms + adjectifs + mots des compléments). « gomme » (gommer : « il gomme son dessin ») a été remplacé par « classeur ».
   - Pas d'adjectifs à forme de liaison (beau/bel, nouveau/nouvel, vieux/vieil) : aucune forme « bel », « nouvel », « vieil » n'existe ici.
   - Mots simples : lettres minuscules accentuées, traits d'union internes (grand-père, cerf-volant) ; compléments : apostrophe droite ' (à l'école).

   FORMES (binding pour gram.js)
   GRAM_THEMES  : ['ecole','maison','animaux','sport','nature'] (identifiants ; pas de libellé ici).
   GRAM_CLASSES : classes sémantiques des noms, vocabulaire fermé, utilisé par les sujets/objets des verbes et par les adjectifs :
                  humain, animal, aliment (se mange), chose (petit objet portatif), meuble, lieu (bâtiment, endroit), jouet (se lance, se ramasse), ecrit (se lit, s'écrit : livre, mot, leçon…),
                  image (se regarde, se dessine, se fait, ne se lit pas : dessin, photo, carte), plante (fleur, herbe, feuille, tulipe : se ramasse), arbre (arbre, buisson, sapin, chêne : fixe),
                  meteo (pluie, vent, orage, brouillard), astre (soleil, lune, étoile).
   GRAM_TENSES  : ['present','imparfait','futur','pc'] (pc = passé composé : pas de table de formes, on l'assemble avec aux + pp).
   GRAM_NOUNS   : [{ id, sg, pl, genre:'m'|'f', classe, themes:[…], h? }]. id = singulier sans accent. `h` n'existe que pour les noms écrits avec h initial : 'muet' (homme, herbe, histoire,
                  horloge : élision l'homme) ou 'aspire' (hibou, hérisson, hamster, haricot : le hibou). Un nom élide devant lui s'il commence par une voyelle (GRAM_VOYELLE, accentuée ou œ)
                  ou si h === 'muet' ; l'assembleur fait l'élision (le/la → l', de → d', ma/ta/sa → mon/ton/son devant un féminin qui élide) : le lexique n'élide rien.
   GRAM_ADJ     : [{ id, ms, fs, mp, fp, pos:'apres'|'avant', classes:[…], sauf?:[id de noms] }] ; classes = classes de noms que l'adjectif peut qualifier, sauf = noms de ces classes exclus
                  (« un brouillard violent », « un orage doux »). Les adjectifs 'avant' sont grand, petit, joli, bon, gros, jeune :
                  « des » devient « de » devant (de grands arbres), c'est l'affaire de l'assembleur.
   GRAM_VERBS   : [{ id, inf, groupe:1|2|3, aux:'avoir'|'etre', pp:{ms,fs,mp,fp}, forms:{ present:[6], imparfait:[6], futur:[6] }, sujets:[classes], objets:[classes]|null, transitif:bool, themes:[…] }].
                  Les 6 formes sont dans l'ordre je, tu, il/elle, nous, vous, ils/elles. Champs facultatifs : attr:true (être : attribut du sujet, pas de complément d'objet), cc:'lieu' (le verbe veut un
                  complément de lieu : aller, arriver, entrer), eau:'seul' (ne s'emploie qu'avec un lieu d'eau : nager) ou 'ok' (accepte aussi un lieu d'eau : aller). Sans `eau`, jamais de lieu d'eau.
                  themes:['*'] = être, avoir, aller, faire : sans thème, compté pour chaque thème.
                  Plausibilité (OBLIGATOIRE pour gram.js) : le sujet est un nom de classe ∈ `sujets` ET dont l'id ∉ `sujetsNon` ; le complément d'objet un nom de classe ∈ `objets` ET d'id ∉ `objetsNon` ;
                  tous deux tirés dans un thème du verbe (les verbes '*' : n'importe lequel, mais un seul thème par phrase). Champs de plausibilité de verbe :
                    lieux:[prépositions] (toujours présent) : prépositions de GRAM_CC[].prep admises pour un complément de lieu avec ce verbe (dans, a, sur, sous, devant, derriere) ;
                    sujetsNon / objetsNon:[id de noms] (facultatifs) : exclusions fines à l'intérieur d'une classe (« tortue » ne court pas, on ne « lave » pas un cahier) ;
                    objetsNonAnimal:[id de noms] (facultatif) : objets interdits quand le SUJET est un animal (le chat ne mange ni chocolat ni orange) ;
                    ccNon:[id de GRAM_CC] (facultatif) : compléments (de temps surtout) incompatibles avec le verbe (la lune ne brille pas « le matin »).
                  Être (attr:true) : lieux:[] = jamais de complément de lieu (« la maison est sous la table » absurde) ; seul l'attribut (adjectif) et les compléments de temps se combinent avec lui.
                  INVARIANTS QUE gram.js DOIT FAIRE RESPECTER LUI-MÊME (le lexique ne peut pas les exprimer) : (1) le nom d'un complément de lieu ne doit être ni le sujet ni l'objet de la phrase
                  (« l'herbe pousse sur l'herbe », « l'arbre pousse sous l'arbre » interdits : comparer GRAM_CC[].id avec les id de noms, ex. arbre, herbe, jardin, table, tableau, buisson, filet) ;
                  (2) sujet et objet de noms différents (« le chat regarde le chat ») ; (3) un seul thème par phrase, adjectifs pris dans la classe du nom et hors `sauf` ;
                  (4) les verbes '*' (avoir, faire) ne s'emploient que dans un thème où ils ont ≥ 3 objets admissibles ; (5) respecter lieux, sujetsNon, objetsNon, objetsNonAnimal, ccNon, eau.
   GRAM_DET     : { def:{ms,fs,mp,fp}, indef:{ms,fs,mp,fp}, poss:{ je, tu, il, nous, vous, ils : {ms,fs,mp,fp} } } ; les formes de base (le, la, les, les ; un, une, des, des ; mon, ma, mes, mes…).
                  poss.il vaut pour il et elle, poss.ils pour ils et elles. Aucune élision ni contraction ici (l', au, aux, du, des : assembleur).
   GRAM_PRON    : [{ id, w, idx, genre:'m'|'f'|null }] : pronoms sujets ; idx = indice de la forme verbale (0 je, 1 tu, 2 il/elle, 3 nous, 4 vous, 5 ils/elles).
   GRAM_CC      : [{ id, w, kind:'lieu'|'temps', themes:[…], prep?, tps?:[…], eau?:true }] : blocs prêts. Lieu : « dans la cour », avec prep ∈ dans|a|sur|sous|devant|derriere (a = à, au, à l', à la ;
                  à comparer à verbe.lieux) ; Temps : « le matin », avec tps = temps verbaux compatibles (GRAM_TENSES) ; les lieux d'eau portent eau:true (réservés aux verbes avec eau:'seul' ou 'ok'). */
const GRAM_THEMES = Object.freeze(['ecole', 'maison', 'animaux', 'sport', 'nature']);
const GRAM_CLASSES = Object.freeze(['humain', 'animal', 'aliment', 'chose', 'meuble', 'lieu', 'jouet', 'ecrit', 'image', 'plante', 'arbre', 'meteo', 'astre']);
const GRAM_TENSES = Object.freeze(['present', 'imparfait', 'futur', 'pc']);
const GRAM_VOYELLE = /^[aeiouyàâäéèêëîïôöùûüœ]/i;
/* [singulier, pluriel, genre, classe, thèmes (E école, M maison, A animaux, S sport, N nature), h] — simple empaquetage de données écrites en entier. */
const GRAM_NOUNS = (() => {
  const TH = { E: 'ecole', M: 'maison', A: 'animaux', S: 'sport', N: 'nature' };
  const rows = [
    /* humains */
    ['maître', 'maîtres', 'm', 'humain', 'E'], ['maîtresse', 'maîtresses', 'f', 'humain', 'E'],
    ['écolier', 'écoliers', 'm', 'humain', 'ES'], ['écolière', 'écolières', 'f', 'humain', 'ES'],
    ['directeur', 'directeurs', 'm', 'humain', 'E'], ['directrice', 'directrices', 'f', 'humain', 'E'],
    ['garçon', 'garçons', 'm', 'humain', 'EMASN'], ['fille', 'filles', 'f', 'humain', 'EMASN'],
    ['ami', 'amis', 'm', 'humain', 'EMASN'], ['amie', 'amies', 'f', 'humain', 'EMASN'],
    ['voisin', 'voisins', 'm', 'humain', 'MAN'], ['voisine', 'voisines', 'f', 'humain', 'MAN'],
    ['frère', 'frères', 'm', 'humain', 'MSN'], ['sœur', 'sœurs', 'f', 'humain', 'MSN'],
    ['cousin', 'cousins', 'm', 'humain', 'MSN'], ['cousine', 'cousines', 'f', 'humain', 'MSN'],
    ['grand-père', 'grands-pères', 'm', 'humain', 'MAN'], ['grand-mère', 'grands-mères', 'f', 'humain', 'MAN'],
    ['homme', 'hommes', 'm', 'humain', 'MSN', 'muet'], ['femme', 'femmes', 'f', 'humain', 'MSN'],
    ['joueur', 'joueurs', 'm', 'humain', 'S'], ['joueuse', 'joueuses', 'f', 'humain', 'S'],
    ['nageur', 'nageurs', 'm', 'humain', 'S'], ['nageuse', 'nageuses', 'f', 'humain', 'S'],
    ['coureur', 'coureurs', 'm', 'humain', 'S'], ['coureuse', 'coureuses', 'f', 'humain', 'S'],
    ['champion', 'champions', 'm', 'humain', 'S'], ['championne', 'championnes', 'f', 'humain', 'S'],
    ['entraîneur', 'entraîneurs', 'm', 'humain', 'S'],
    ['spectateur', 'spectateurs', 'm', 'humain', 'S'], ['spectatrice', 'spectatrices', 'f', 'humain', 'S'],
    ['promeneur', 'promeneurs', 'm', 'humain', 'N'], ['promeneuse', 'promeneuses', 'f', 'humain', 'N'],
    ['fermier', 'fermiers', 'm', 'humain', 'AN'], ['fermière', 'fermières', 'f', 'humain', 'AN'],
    ['berger', 'bergers', 'm', 'humain', 'AN'], ['bergère', 'bergères', 'f', 'humain', 'AN'],
    ['jardinier', 'jardiniers', 'm', 'humain', 'MN'],
    /* animaux */
    ['chat', 'chats', 'm', 'animal', 'MA'], ['chien', 'chiens', 'm', 'animal', 'MAN'], ['cheval', 'chevaux', 'm', 'animal', 'AN'],
    ['lapin', 'lapins', 'm', 'animal', 'MAN'], ['mouton', 'moutons', 'm', 'animal', 'AN'], ['vache', 'vaches', 'f', 'animal', 'AN'],
    ['cochon', 'cochons', 'm', 'animal', 'A'], ['âne', 'ânes', 'm', 'animal', 'AN'], ['poule', 'poules', 'f', 'animal', 'A'], ['coq', 'coqs', 'm', 'animal', 'A'],
    ['canard', 'canards', 'm', 'animal', 'AN'], ['oiseau', 'oiseaux', 'm', 'animal', 'MAN'], ['hibou', 'hiboux', 'm', 'animal', 'AN', 'aspire'],
    ['hérisson', 'hérissons', 'm', 'animal', 'AN', 'aspire'], ['hamster', 'hamsters', 'm', 'animal', 'MA', 'aspire'], ['écureuil', 'écureuils', 'm', 'animal', 'AN'],
    ['renard', 'renards', 'm', 'animal', 'AN'], ['loup', 'loups', 'm', 'animal', 'AN'], ['éléphant', 'éléphants', 'm', 'animal', 'A'], ['tortue', 'tortues', 'f', 'animal', 'AN'],
    /* plantes, météo, astres */
    ['arbre', 'arbres', 'm', 'arbre', 'EMAN'], ['buisson', 'buissons', 'm', 'arbre', 'MN'], ['sapin', 'sapins', 'm', 'arbre', 'MN'], ['chêne', 'chênes', 'm', 'arbre', 'N'],
    ['fleur', 'fleurs', 'f', 'plante', 'MAN'], ['herbe', 'herbes', 'f', 'plante', 'AN', 'muet'], ['feuille', 'feuilles', 'f', 'plante', 'MN'], ['tulipe', 'tulipes', 'f', 'plante', 'MN'],
    ['pluie', 'pluies', 'f', 'meteo', 'N'], ['orage', 'orages', 'm', 'meteo', 'N'], ['vent', 'vents', 'm', 'meteo', 'NS'], ['brouillard', 'brouillards', 'm', 'meteo', 'N'],
    ['soleil', 'soleils', 'm', 'astre', 'N'], ['lune', 'lunes', 'f', 'astre', 'N'], ['étoile', 'étoiles', 'f', 'astre', 'N'],
    /* aliments */
    ['pomme', 'pommes', 'f', 'aliment', 'MAE'], ['gâteau', 'gâteaux', 'm', 'aliment', 'ME'], ['pain', 'pains', 'm', 'aliment', 'MAE'], ['fromage', 'fromages', 'm', 'aliment', 'ME'],
    ['soupe', 'soupes', 'f', 'aliment', 'ME'], ['banane', 'bananes', 'f', 'aliment', 'MES'], ['orange', 'oranges', 'f', 'aliment', 'MES'], ['tarte', 'tartes', 'f', 'aliment', 'ME'],
    ['biscuit', 'biscuits', 'm', 'aliment', 'ME'], ['chocolat', 'chocolats', 'm', 'aliment', 'M'], ['haricot', 'haricots', 'm', 'aliment', 'M', 'aspire'],
    ['salade', 'salades', 'f', 'aliment', 'MAE'], ['carotte', 'carottes', 'f', 'aliment', 'MA'], ['œuf', 'œufs', 'm', 'aliment', 'MA'],
    ['poire', 'poires', 'f', 'aliment', 'MAE'], ['raisin', 'raisins', 'm', 'aliment', 'MAN'],
    /* jouets */
    ['ballon', 'ballons', 'm', 'jouet', 'MSE'], ['balle', 'balles', 'f', 'jouet', 'AMSE'], ['cerceau', 'cerceaux', 'm', 'jouet', 'SE'], ['cerf-volant', 'cerfs-volants', 'm', 'jouet', 'MSN'],
    ['poupée', 'poupées', 'f', 'jouet', 'M'], ['train', 'trains', 'm', 'jouet', 'M'], ['voiture', 'voitures', 'f', 'jouet', 'M'],
    ['bateau', 'bateaux', 'm', 'jouet', 'MN'], ['peluche', 'peluches', 'f', 'jouet', 'M'], ['jouet', 'jouets', 'm', 'jouet', 'M'],
    /* images (ce qu'on regarde, dessine ou fait, mais ne lit pas) */
    ['dessin', 'dessins', 'm', 'image', 'EMASN'], ['photo', 'photos', 'f', 'image', 'EMASN'], ['carte', 'cartes', 'f', 'image', 'E'], ['image', 'images', 'f', 'image', 'EMASN'], ['peinture', 'peintures', 'f', 'image', 'E'],
    /* écrits */
    ['livre', 'livres', 'm', 'ecrit', 'EM'], ['lettre', 'lettres', 'f', 'ecrit', 'EM'], ['histoire', 'histoires', 'f', 'ecrit', 'EM', 'muet'], ['leçon', 'leçons', 'f', 'ecrit', 'E'],
    ['exercice', 'exercices', 'm', 'ecrit', 'E'], ['dictée', 'dictées', 'f', 'ecrit', 'E'], ['problème', 'problèmes', 'm', 'ecrit', 'E'], ['poème', 'poèmes', 'm', 'ecrit', 'E'],
    ['phrase', 'phrases', 'f', 'ecrit', 'E'], ['mot', 'mots', 'm', 'ecrit', 'E'], ['travail', 'travaux', 'm', 'ecrit', 'EM'],
    ['journal', 'journaux', 'm', 'ecrit', 'M'], ['chanson', 'chansons', 'f', 'ecrit', 'EM'], ['texte', 'textes', 'm', 'ecrit', 'E'], ['dictionnaire', 'dictionnaires', 'm', 'ecrit', 'E'],
    /* choses */
    ['cahier', 'cahiers', 'm', 'chose', 'E'], ['cartable', 'cartables', 'm', 'chose', 'E'], ['trousse', 'trousses', 'f', 'chose', 'E'], ['crayon', 'crayons', 'm', 'chose', 'E'],
    ['stylo', 'stylos', 'm', 'chose', 'E'], ['classeur', 'classeurs', 'm', 'chose', 'E'], ['sac', 'sacs', 'm', 'chose', 'EMS'], ['ordinateur', 'ordinateurs', 'm', 'chose', 'EM'],
    ['assiette', 'assiettes', 'f', 'chose', 'ME'], ['verre', 'verres', 'm', 'chose', 'ME'], ['bol', 'bols', 'm', 'chose', 'M'], ['lampe', 'lampes', 'f', 'chose', 'M'],
    ['vase', 'vases', 'm', 'chose', 'M'], ['coussin', 'coussins', 'm', 'chose', 'M'], ['couverture', 'couvertures', 'f', 'chose', 'M'], ['rideau', 'rideaux', 'm', 'chose', 'M'],
    ['casque', 'casques', 'm', 'chose', 'S'], ['maillot', 'maillots', 'm', 'chose', 'S'], ['raquette', 'raquettes', 'f', 'chose', 'S'], ['médaille', 'médailles', 'f', 'chose', 'S'],
    ['sifflet', 'sifflets', 'm', 'chose', 'S'], ['vélo', 'vélos', 'm', 'chose', 'MS'], ['filet', 'filets', 'm', 'chose', 'S'], ['panier', 'paniers', 'm', 'chose', 'MS'],
    /* meubles */
    ['table', 'tables', 'f', 'meuble', 'EM'], ['chaise', 'chaises', 'f', 'meuble', 'EM'], ['bureau', 'bureaux', 'm', 'meuble', 'EM'], ['tableau', 'tableaux', 'm', 'meuble', 'E'],
    ['armoire', 'armoires', 'f', 'meuble', 'EM'], ['fenêtre', 'fenêtres', 'f', 'meuble', 'EM'], ['canapé', 'canapés', 'm', 'meuble', 'M'], ['étagère', 'étagères', 'f', 'meuble', 'EM'],
    ['horloge', 'horloges', 'f', 'meuble', 'EM', 'muet'], ['miroir', 'miroirs', 'm', 'meuble', 'M'],
    /* lieux (« cour » n'est pas un nom du lexique : son pluriel « cours » est une forme de courir ; on l'emploie seulement dans « dans la cour ») */
    ['école', 'écoles', 'f', 'lieu', 'E'], ['cantine', 'cantines', 'f', 'lieu', 'E'], ['gymnase', 'gymnases', 'm', 'lieu', 'ES'], ['bibliothèque', 'bibliothèques', 'f', 'lieu', 'E'],
    ['salle', 'salles', 'f', 'lieu', 'E'], ['salon', 'salons', 'm', 'lieu', 'M'], ['chambre', 'chambres', 'f', 'lieu', 'M'],
    ['jardin', 'jardins', 'm', 'lieu', 'MAN'], ['garage', 'garages', 'm', 'lieu', 'M'], ['escalier', 'escaliers', 'm', 'lieu', 'EM'], ['maison', 'maisons', 'f', 'lieu', 'M'],
    ['terrain', 'terrains', 'm', 'lieu', 'S'], ['stade', 'stades', 'm', 'lieu', 'S'], ['piscine', 'piscines', 'f', 'lieu', 'S'], ['vestiaire', 'vestiaires', 'm', 'lieu', 'S'],
    ['forêt', 'forêts', 'f', 'lieu', 'AN'], ['rivière', 'rivières', 'f', 'lieu', 'N'], ['montagne', 'montagnes', 'f', 'lieu', 'N'], ['lac', 'lacs', 'm', 'lieu', 'N'],
    ['champ', 'champs', 'm', 'lieu', 'AN'], ['pré', 'prés', 'm', 'lieu', 'AN'], ['étable', 'étables', 'f', 'lieu', 'A']
  ];
  const idOf = w => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').toLowerCase();
  const deep = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') deep(v); }); return Object.freeze(o); };
  return deep(rows.map(([sg, pl, genre, classe, th, h]) => { const n = { id: idOf(sg), sg, pl, genre, classe, themes: [...th].map(c => TH[c]) }; if (h) n.h = h; return n; }));
})();

/* [ms, fs, mp, fp, pos, classes] */
const GRAM_ADJ = (() => {
  const H = 'humain', A = 'animal';
  const rows = [
    /* après le nom */
    ['content', 'contente', 'contents', 'contentes', 'apres', [H, A]],
    ['heureux', 'heureuse', 'heureux', 'heureuses', 'apres', [H, A]],
    ['joyeux', 'joyeuse', 'joyeux', 'joyeuses', 'apres', [H, A]],
    ['fatigué', 'fatiguée', 'fatigués', 'fatiguées', 'apres', [H, A]],
    ['calme', 'calme', 'calmes', 'calmes', 'apres', [H, A, 'lieu']],
    ['sage', 'sage', 'sages', 'sages', 'apres', [H, A]],
    ['gentil', 'gentille', 'gentils', 'gentilles', 'apres', [H, A]],
    ['curieux', 'curieuse', 'curieux', 'curieuses', 'apres', [H, A]],
    ['courageux', 'courageuse', 'courageux', 'courageuses', 'apres', [H, A]],
    ['poli', 'polie', 'polis', 'polies', 'apres', [H]],
    ['sportif', 'sportive', 'sportifs', 'sportives', 'apres', [H]],
    ['rapide', 'rapide', 'rapides', 'rapides', 'apres', [H, A]],
    ['lent', 'lente', 'lents', 'lentes', 'apres', [H, A]],
    ['fort', 'forte', 'forts', 'fortes', 'apres', [H, A]],
    ['violent', 'violente', 'violents', 'violentes', 'apres', ['meteo'], ['brouillard']],
    ['bruyant', 'bruyante', 'bruyants', 'bruyantes', 'apres', [H, A, 'lieu']],
    ['doux', 'douce', 'doux', 'douces', 'apres', [A, 'meteo'], ['orage']],
    ['chaud', 'chaude', 'chauds', 'chaudes', 'apres', ['aliment', 'astre']],
    ['froid', 'froide', 'froids', 'froides', 'apres', ['aliment', 'meteo'], ['orage']],
    ['propre', 'propre', 'propres', 'propres', 'apres', ['chose', 'meuble', 'lieu']],
    ['neuf', 'neuve', 'neufs', 'neuves', 'apres', ['chose', 'meuble', 'jouet']],
    ['léger', 'légère', 'légers', 'légères', 'apres', ['chose', 'jouet']],
    ['long', 'longue', 'longs', 'longues', 'apres', ['ecrit', 'meuble']],
    ['rouge', 'rouge', 'rouges', 'rouges', 'apres', ['chose', 'jouet', 'aliment', 'meuble', 'plante', 'arbre']],
    ['jaune', 'jaune', 'jaunes', 'jaunes', 'apres', ['chose', 'jouet', 'aliment', 'meuble', 'plante', 'arbre', 'astre']],
    ['bleu', 'bleue', 'bleus', 'bleues', 'apres', ['chose', 'jouet', 'meuble', 'plante', 'arbre']],
    ['vert', 'verte', 'verts', 'vertes', 'apres', ['chose', 'jouet', 'meuble', 'plante', 'arbre', 'aliment']],
    ['noir', 'noire', 'noirs', 'noires', 'apres', [A, 'chose', 'jouet', 'meuble']],
    ['blanc', 'blanche', 'blancs', 'blanches', 'apres', [A, 'chose', 'jouet', 'meuble', 'aliment']],
    ['gris', 'grise', 'gris', 'grises', 'apres', [A, 'chose', 'jouet', 'meuble']],
    /* avant le nom */
    ['grand', 'grande', 'grands', 'grandes', 'avant', [H, A, 'plante', 'arbre', 'chose', 'meuble', 'lieu', 'jouet', 'aliment', 'ecrit', 'meteo', 'image'], ['grand-pere', 'grand-mere', 'ami', 'amie', 'homme', 'maitre']], // pas « grand ami/amie » ni « grand homme » (expressions figées, double sens)
    ['petit', 'petite', 'petits', 'petites', 'avant', [H, A, 'plante', 'arbre', 'chose', 'meuble', 'lieu', 'jouet', 'aliment', 'ecrit', 'meteo', 'image'], ['grand-pere', 'grand-mere', 'ami', 'amie', 'maitre']], // pas « petit ami / petite amie » (double sens)
    ['joli', 'jolie', 'jolis', 'jolies', 'avant', [H, A, 'plante', 'arbre', 'chose', 'meuble', 'lieu', 'jouet', 'ecrit', 'astre', 'image']],
    ['bon', 'bonne', 'bons', 'bonnes', 'avant', [H, A, 'aliment', 'ecrit'], ['ami', 'amie', 'soeur', 'femme']], // pas « bonne amie », « bonne sœur », « bonne femme » (expressions figées)
    ['gros', 'grosse', 'gros', 'grosses', 'avant', [A, 'plante', 'arbre', 'chose', 'meuble', 'jouet', 'aliment']],
    ['jeune', 'jeune', 'jeunes', 'jeunes', 'avant', [H, A, 'plante', 'arbre'], ['grand-pere', 'grand-mere']]
  ];
  const deep = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') deep(v); }); return Object.freeze(o); };
  return deep(rows.map(([ms, fs, mp, fp, pos, classes, sauf]) => { const a = { id: ms, ms, fs, mp, fp, pos, classes }; if (sauf) a.sauf = sauf; return a; }));
})();

/* Les verbes : tout est écrit (présent, imparfait, futur : je, tu, il/elle, nous, vous, ils/elles ; participes ms, fs, mp, fp). */
const GRAM_VERBS = (() => {
  const list = [
  { id: 'etre', inf: 'être', groupe: 3, aux: 'avoir',
    pp: { ms: 'été', fs: 'été', mp: 'été', fp: 'été' },
    forms: {
      present: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'],
      imparfait: ['étais', 'étais', 'était', 'étions', 'étiez', 'étaient'],
      futur: ['serai', 'seras', 'sera', 'serons', 'serez', 'seront'] },
    sujets: ['humain', 'animal', 'aliment', 'chose', 'meuble', 'lieu', 'jouet', 'ecrit', 'image', 'plante', 'arbre', 'meteo', 'astre'], objets: null, transitif: false,
    lieux: [],
    themes: ['*'], attr: true },
  { id: 'avoir', inf: 'avoir', groupe: 3, aux: 'avoir',
    pp: { ms: 'eu', fs: 'eue', mp: 'eus', fp: 'eues' },
    forms: {
      present: ['ai', 'as', 'a', 'avons', 'avez', 'ont'],
      imparfait: ['avais', 'avais', 'avait', 'avions', 'aviez', 'avaient'],
      futur: ['aurai', 'auras', 'aura', 'aurons', 'aurez', 'auront'] },
    sujets: ['humain'], objets: ['chose', 'jouet', 'ecrit', 'image', 'aliment', 'animal'], transitif: true,
    lieux: ['dans', 'a', 'sur'],
    objetsNon: ['histoire', 'lecon', 'exercice', 'dictee', 'probleme', 'poeme', 'phrase', 'mot', 'travail', 'chanson', 'texte', 'cheval', 'mouton', 'vache', 'cochon', 'ane', 'coq', 'canard', 'hibou', 'herisson', 'ecureuil', 'renard', 'loup', 'elephant'],
    themes: ['*'] },
  { id: 'aller', inf: 'aller', groupe: 3, aux: 'etre',
    pp: { ms: 'allé', fs: 'allée', mp: 'allés', fp: 'allées' },
    forms: {
      present: ['vais', 'vas', 'va', 'allons', 'allez', 'vont'],
      imparfait: ['allais', 'allais', 'allait', 'allions', 'alliez', 'allaient'],
      futur: ['irai', 'iras', 'ira', 'irons', 'irez', 'iront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a', 'sur', 'sous', 'devant', 'derriere'],
    themes: ['*'], cc: 'lieu', eau: 'ok' },
  { id: 'faire', inf: 'faire', groupe: 3, aux: 'avoir',
    pp: { ms: 'fait', fs: 'faite', mp: 'faits', fp: 'faites' },
    forms: {
      present: ['fais', 'fais', 'fait', 'faisons', 'faites', 'font'],
      imparfait: ['faisais', 'faisais', 'faisait', 'faisions', 'faisiez', 'faisaient'],
      futur: ['ferai', 'feras', 'fera', 'ferons', 'ferez', 'feront'] },
    sujets: ['humain'], objets: ['ecrit', 'aliment', 'image'], transitif: true,
    lieux: ['dans', 'a'],
    objetsNon: ['livre', 'journal', 'dictionnaire', 'mot', 'banane', 'orange', 'pomme', 'poire', 'raisin', 'carotte', 'haricot', 'oeuf', 'chocolat'],
    themes: ['*'] },
  { id: 'manger', inf: 'manger', groupe: 1, aux: 'avoir',
    pp: { ms: 'mangé', fs: 'mangée', mp: 'mangés', fp: 'mangées' },
    forms: {
      present: ['mange', 'manges', 'mange', 'mangeons', 'mangez', 'mangent'],
      imparfait: ['mangeais', 'mangeais', 'mangeait', 'mangions', 'mangiez', 'mangeaient'],
      futur: ['mangerai', 'mangeras', 'mangera', 'mangerons', 'mangerez', 'mangeront'] },
    sujets: ['humain', 'animal'], objets: ['aliment'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'sous'],
    objetsNonAnimal: ['chocolat', 'raisin', 'orange', 'haricot', 'tarte', 'gateau', 'biscuit', 'soupe'],
    themes: ['ecole', 'maison', 'animaux'] },
  { id: 'regarder', inf: 'regarder', groupe: 1, aux: 'avoir',
    pp: { ms: 'regardé', fs: 'regardée', mp: 'regardés', fp: 'regardées' },
    forms: {
      present: ['regarde', 'regardes', 'regarde', 'regardons', 'regardez', 'regardent'],
      imparfait: ['regardais', 'regardais', 'regardait', 'regardions', 'regardiez', 'regardaient'],
      futur: ['regarderai', 'regarderas', 'regardera', 'regarderons', 'regarderez', 'regarderont'] },
    sujets: ['humain', 'animal'], objets: ['humain', 'animal', 'jouet', 'chose', 'meuble', 'plante', 'arbre', 'ecrit', 'image', 'astre'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'sous', 'devant', 'derriere'],
    themes: ['ecole', 'maison', 'animaux', 'sport', 'nature'] },
  { id: 'aimer', inf: 'aimer', groupe: 1, aux: 'avoir',
    pp: { ms: 'aimé', fs: 'aimée', mp: 'aimés', fp: 'aimées' },
    forms: {
      present: ['aime', 'aimes', 'aime', 'aimons', 'aimez', 'aiment'],
      imparfait: ['aimais', 'aimais', 'aimait', 'aimions', 'aimiez', 'aimaient'],
      futur: ['aimerai', 'aimeras', 'aimera', 'aimerons', 'aimerez', 'aimeront'] },
    sujets: ['humain', 'animal'], objets: ['humain', 'animal', 'aliment', 'jouet', 'plante', 'arbre', 'chose', 'ecrit', 'image'], transitif: true,
    lieux: ['dans', 'a', 'sur'],
    themes: ['ecole', 'maison', 'animaux', 'sport', 'nature'] },
  { id: 'jouer', inf: 'jouer', groupe: 1, aux: 'avoir',
    pp: { ms: 'joué', fs: 'jouée', mp: 'joués', fp: 'jouées' },
    forms: {
      present: ['joue', 'joues', 'joue', 'jouons', 'jouez', 'jouent'],
      imparfait: ['jouais', 'jouais', 'jouait', 'jouions', 'jouiez', 'jouaient'],
      futur: ['jouerai', 'joueras', 'jouera', 'jouerons', 'jouerez', 'joueront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a', 'sur', 'sous', 'devant', 'derriere'],
    themes: ['ecole', 'maison', 'animaux', 'sport'] },
  { id: 'courir', inf: 'courir', groupe: 3, aux: 'avoir',
    pp: { ms: 'couru', fs: 'courue', mp: 'courus', fp: 'courues' },
    forms: {
      present: ['cours', 'cours', 'court', 'courons', 'courez', 'courent'],
      imparfait: ['courais', 'courais', 'courait', 'courions', 'couriez', 'couraient'],
      futur: ['courrai', 'courras', 'courra', 'courrons', 'courrez', 'courront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a', 'sur', 'devant', 'derriere'],
    sujetsNon: ['tortue'],
    themes: ['ecole', 'animaux', 'sport', 'nature'] },
  { id: 'sauter', inf: 'sauter', groupe: 1, aux: 'avoir',
    pp: { ms: 'sauté', fs: 'sautée', mp: 'sautés', fp: 'sautées' },
    forms: {
      present: ['saute', 'sautes', 'saute', 'sautons', 'sautez', 'sautent'],
      imparfait: ['sautais', 'sautais', 'sautait', 'sautions', 'sautiez', 'sautaient'],
      futur: ['sauterai', 'sauteras', 'sautera', 'sauterons', 'sauterez', 'sauteront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'sur', 'devant', 'derriere'],
    sujetsNon: ['tortue', 'elephant'],
    themes: ['ecole', 'animaux', 'sport'] },
  { id: 'nager', inf: 'nager', groupe: 1, aux: 'avoir',
    pp: { ms: 'nagé', fs: 'nagée', mp: 'nagés', fp: 'nagées' },
    forms: {
      present: ['nage', 'nages', 'nage', 'nageons', 'nagez', 'nagent'],
      imparfait: ['nageais', 'nageais', 'nageait', 'nagions', 'nagiez', 'nageaient'],
      futur: ['nagerai', 'nageras', 'nagera', 'nagerons', 'nagerez', 'nageront'] },
    sujets: ['humain'], objets: null, transitif: false,
    lieux: ['dans'],
    themes: ['sport', 'nature'], eau: 'seul' },
  { id: 'lancer', inf: 'lancer', groupe: 1, aux: 'avoir',
    pp: { ms: 'lancé', fs: 'lancée', mp: 'lancés', fp: 'lancées' },
    forms: {
      present: ['lance', 'lances', 'lance', 'lançons', 'lancez', 'lancent'],
      imparfait: ['lançais', 'lançais', 'lançait', 'lancions', 'lanciez', 'lançaient'],
      futur: ['lancerai', 'lanceras', 'lancera', 'lancerons', 'lancerez', 'lanceront'] },
    sujets: ['humain'], objets: ['jouet'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'devant'],
    objetsNon: ['train', 'voiture', 'bateau'],
    themes: ['ecole', 'maison', 'sport'] },
  { id: 'attraper', inf: 'attraper', groupe: 1, aux: 'avoir',
    pp: { ms: 'attrapé', fs: 'attrapée', mp: 'attrapés', fp: 'attrapées' },
    forms: {
      present: ['attrape', 'attrapes', 'attrape', 'attrapons', 'attrapez', 'attrapent'],
      imparfait: ['attrapais', 'attrapais', 'attrapait', 'attrapions', 'attrapiez', 'attrapaient'],
      futur: ['attraperai', 'attraperas', 'attrapera', 'attraperons', 'attraperez', 'attraperont'] },
    sujets: ['humain', 'animal'], objets: ['jouet', 'animal'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'devant'],
    sujetsNon: ['cheval', 'lapin', 'mouton', 'vache', 'cochon', 'ane', 'poule', 'coq', 'canard', 'oiseau', 'herisson', 'hamster', 'ecureuil', 'elephant', 'tortue'],
    objetsNon: ['chat', 'chien', 'cheval', 'mouton', 'vache', 'cochon', 'ane', 'coq', 'hibou', 'herisson', 'hamster', 'renard', 'loup', 'elephant', 'tortue'],
    themes: ['maison', 'animaux', 'sport'] },
  { id: 'ecrire', inf: 'écrire', groupe: 3, aux: 'avoir',
    pp: { ms: 'écrit', fs: 'écrite', mp: 'écrits', fp: 'écrites' },
    forms: {
      present: ['écris', 'écris', 'écrit', 'écrivons', 'écrivez', 'écrivent'],
      imparfait: ['écrivais', 'écrivais', 'écrivait', 'écrivions', 'écriviez', 'écrivaient'],
      futur: ['écrirai', 'écriras', 'écrira', 'écrirons', 'écrirez', 'écriront'] },
    sujets: ['humain'], objets: ['ecrit'], transitif: true,
    lieux: ['dans', 'a', 'sur'],
    objetsNon: ['dictionnaire'],
    themes: ['ecole', 'maison'] },
  { id: 'lire', inf: 'lire', groupe: 3, aux: 'avoir',
    pp: { ms: 'lu', fs: 'lue', mp: 'lus', fp: 'lues' },
    forms: {
      present: ['lis', 'lis', 'lit', 'lisons', 'lisez', 'lisent'],
      imparfait: ['lisais', 'lisais', 'lisait', 'lisions', 'lisiez', 'lisaient'],
      futur: ['lirai', 'liras', 'lira', 'lirons', 'lirez', 'liront'] },
    sujets: ['humain'], objets: ['ecrit'], transitif: true,
    lieux: ['dans', 'a', 'sur'],
    themes: ['ecole', 'maison'] },
  { id: 'dessiner', inf: 'dessiner', groupe: 1, aux: 'avoir',
    pp: { ms: 'dessiné', fs: 'dessinée', mp: 'dessinés', fp: 'dessinées' },
    forms: {
      present: ['dessine', 'dessines', 'dessine', 'dessinons', 'dessinez', 'dessinent'],
      imparfait: ['dessinais', 'dessinais', 'dessinait', 'dessinions', 'dessiniez', 'dessinaient'],
      futur: ['dessinerai', 'dessineras', 'dessinera', 'dessinerons', 'dessinerez', 'dessineront'] },
    sujets: ['humain'], objets: ['animal', 'plante', 'arbre', 'jouet', 'astre'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'devant'],
    themes: ['ecole', 'maison', 'animaux', 'nature'] },
  { id: 'ramasser', inf: 'ramasser', groupe: 1, aux: 'avoir',
    pp: { ms: 'ramassé', fs: 'ramassée', mp: 'ramassés', fp: 'ramassées' },
    forms: {
      present: ['ramasse', 'ramasses', 'ramasse', 'ramassons', 'ramassez', 'ramassent'],
      imparfait: ['ramassais', 'ramassais', 'ramassait', 'ramassions', 'ramassiez', 'ramassaient'],
      futur: ['ramasserai', 'ramasseras', 'ramassera', 'ramasserons', 'ramasserez', 'ramasseront'] },
    sujets: ['humain'], objets: ['chose', 'jouet', 'aliment', 'plante'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'devant'],
    objetsNon: ['train', 'voiture', 'velo', 'herbe', 'ordinateur', 'rideau', 'lampe', 'filet', 'gateau', 'pain', 'fromage', 'soupe', 'tarte', 'biscuit', 'chocolat', 'haricot', 'salade', 'oeuf', 'banane'],
    themes: ['ecole', 'maison', 'sport', 'nature'] },
  { id: 'porter', inf: 'porter', groupe: 1, aux: 'avoir',
    pp: { ms: 'porté', fs: 'portée', mp: 'portés', fp: 'portées' },
    forms: {
      present: ['porte', 'portes', 'porte', 'portons', 'portez', 'portent'],
      imparfait: ['portais', 'portais', 'portait', 'portions', 'portiez', 'portaient'],
      futur: ['porterai', 'porteras', 'portera', 'porterons', 'porterez', 'porteront'] },
    sujets: ['humain'], objets: ['chose', 'jouet', 'ecrit', 'image'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'devant'],
    objetsNon: ['histoire', 'lecon', 'exercice', 'dictee', 'probleme', 'poeme', 'phrase', 'mot', 'travail', 'chanson', 'texte', 'rideau', 'lampe', 'filet', 'carte', 'peinture', 'train', 'voiture', 'velo'],
    themes: ['ecole', 'maison', 'sport'] },
  { id: 'chercher', inf: 'chercher', groupe: 1, aux: 'avoir',
    pp: { ms: 'cherché', fs: 'cherchée', mp: 'cherchés', fp: 'cherchées' },
    forms: {
      present: ['cherche', 'cherches', 'cherche', 'cherchons', 'cherchez', 'cherchent'],
      imparfait: ['cherchais', 'cherchais', 'cherchait', 'cherchions', 'cherchiez', 'cherchaient'],
      futur: ['chercherai', 'chercheras', 'cherchera', 'chercherons', 'chercherez', 'chercheront'] },
    sujets: ['humain', 'animal'], objets: ['chose', 'jouet', 'animal', 'aliment', 'ecrit', 'image'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'devant', 'derriere'],
    themes: ['ecole', 'maison', 'animaux', 'sport', 'nature'] },
  { id: 'laver', inf: 'laver', groupe: 1, aux: 'avoir',
    pp: { ms: 'lavé', fs: 'lavée', mp: 'lavés', fp: 'lavées' },
    forms: {
      present: ['lave', 'laves', 'lave', 'lavons', 'lavez', 'lavent'],
      imparfait: ['lavais', 'lavais', 'lavait', 'lavions', 'laviez', 'lavaient'],
      futur: ['laverai', 'laveras', 'lavera', 'laverons', 'laverez', 'laveront'] },
    sujets: ['humain'], objets: ['chose', 'meuble', 'animal'], transitif: true,
    lieux: ['dans', 'a'],
    objetsNon: ['cahier', 'stylo', 'crayon', 'ordinateur', 'lampe', 'sifflet', 'medaille', 'filet', 'classeur', 'raquette', 'horloge', 'miroir', 'loup', 'renard', 'hibou', 'herisson', 'ecureuil', 'oiseau', 'poule', 'coq', 'canard', 'tortue'],
    themes: ['maison', 'animaux'] },
  { id: 'preparer', inf: 'préparer', groupe: 1, aux: 'avoir',
    pp: { ms: 'préparé', fs: 'préparée', mp: 'préparés', fp: 'préparées' },
    forms: {
      present: ['prépare', 'prépares', 'prépare', 'préparons', 'préparez', 'préparent'],
      imparfait: ['préparais', 'préparais', 'préparait', 'préparions', 'prépariez', 'préparaient'],
      futur: ['préparerai', 'prépareras', 'préparera', 'préparerons', 'préparerez', 'prépareront'] },
    sujets: ['humain'], objets: ['aliment', 'ecrit'], transitif: true,
    lieux: ['dans', 'a'],
    objetsNon: ['livre', 'journal', 'dictionnaire', 'mot', 'phrase'],
    themes: ['ecole', 'maison'] },
  { id: 'ranger', inf: 'ranger', groupe: 1, aux: 'avoir',
    pp: { ms: 'rangé', fs: 'rangée', mp: 'rangés', fp: 'rangées' },
    forms: {
      present: ['range', 'ranges', 'range', 'rangeons', 'rangez', 'rangent'],
      imparfait: ['rangeais', 'rangeais', 'rangeait', 'rangions', 'rangiez', 'rangeaient'],
      futur: ['rangerai', 'rangeras', 'rangera', 'rangerons', 'rangerez', 'rangeront'] },
    sujets: ['humain'], objets: ['chose', 'jouet', 'ecrit', 'image'], transitif: true,
    lieux: ['dans', 'a', 'sur'],
    objetsNon: ['histoire', 'lecon', 'exercice', 'dictee', 'probleme', 'poeme', 'phrase', 'mot', 'travail', 'chanson', 'texte', 'carte', 'peinture'],
    themes: ['ecole', 'maison', 'sport'] },
  { id: 'nettoyer', inf: 'nettoyer', groupe: 1, aux: 'avoir',
    pp: { ms: 'nettoyé', fs: 'nettoyée', mp: 'nettoyés', fp: 'nettoyées' },
    forms: {
      present: ['nettoie', 'nettoies', 'nettoie', 'nettoyons', 'nettoyez', 'nettoient'],
      imparfait: ['nettoyais', 'nettoyais', 'nettoyait', 'nettoyions', 'nettoyiez', 'nettoyaient'],
      futur: ['nettoierai', 'nettoieras', 'nettoiera', 'nettoierons', 'nettoierez', 'nettoieront'] },
    sujets: ['humain'], objets: ['meuble', 'chose', 'lieu'], transitif: true,
    lieux: ['dans', 'a'],
    objetsNon: ['cahier', 'stylo', 'crayon', 'ordinateur', 'lampe', 'sifflet', 'medaille', 'filet', 'classeur', 'raquette', 'horloge', 'miroir', 'foret', 'montagne', 'lac', 'riviere', 'champ', 'pre'],
    themes: ['ecole', 'maison'] },
  { id: 'dormir', inf: 'dormir', groupe: 3, aux: 'avoir',
    pp: { ms: 'dormi', fs: 'dormie', mp: 'dormis', fp: 'dormies' },
    forms: {
      present: ['dors', 'dors', 'dort', 'dormons', 'dormez', 'dorment'],
      imparfait: ['dormais', 'dormais', 'dormait', 'dormions', 'dormiez', 'dormaient'],
      futur: ['dormirai', 'dormiras', 'dormira', 'dormirons', 'dormirez', 'dormiront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a', 'sur', 'sous'],
    themes: ['maison', 'animaux', 'nature'] },
  { id: 'chanter', inf: 'chanter', groupe: 1, aux: 'avoir',
    pp: { ms: 'chanté', fs: 'chantée', mp: 'chantés', fp: 'chantées' },
    forms: {
      present: ['chante', 'chantes', 'chante', 'chantons', 'chantez', 'chantent'],
      imparfait: ['chantais', 'chantais', 'chantait', 'chantions', 'chantiez', 'chantaient'],
      futur: ['chanterai', 'chanteras', 'chantera', 'chanterons', 'chanterez', 'chanteront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a', 'sur'],
    sujetsNon: ['chat', 'chien', 'cheval', 'lapin', 'mouton', 'vache', 'cochon', 'ane', 'poule', 'canard', 'hibou', 'herisson', 'hamster', 'ecureuil', 'renard', 'loup', 'elephant', 'tortue'],
    themes: ['ecole', 'maison', 'nature'] },
  { id: 'finir', inf: 'finir', groupe: 2, aux: 'avoir',
    pp: { ms: 'fini', fs: 'finie', mp: 'finis', fp: 'finies' },
    forms: {
      present: ['finis', 'finis', 'finit', 'finissons', 'finissez', 'finissent'],
      imparfait: ['finissais', 'finissais', 'finissait', 'finissions', 'finissiez', 'finissaient'],
      futur: ['finirai', 'finiras', 'finira', 'finirons', 'finirez', 'finiront'] },
    sujets: ['humain'], objets: ['ecrit', 'aliment', 'image'], transitif: true,
    lieux: ['dans', 'a'],
    themes: ['ecole', 'maison'] },
  { id: 'grandir', inf: 'grandir', groupe: 2, aux: 'avoir',
    pp: { ms: 'grandi', fs: 'grandie', mp: 'grandis', fp: 'grandies' },
    forms: {
      present: ['grandis', 'grandis', 'grandit', 'grandissons', 'grandissez', 'grandissent'],
      imparfait: ['grandissais', 'grandissais', 'grandissait', 'grandissions', 'grandissiez', 'grandissaient'],
      futur: ['grandirai', 'grandiras', 'grandira', 'grandirons', 'grandirez', 'grandiront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a'],
    themes: ['maison', 'animaux', 'nature'] },
  { id: 'choisir', inf: 'choisir', groupe: 2, aux: 'avoir',
    pp: { ms: 'choisi', fs: 'choisie', mp: 'choisis', fp: 'choisies' },
    forms: {
      present: ['choisis', 'choisis', 'choisit', 'choisissons', 'choisissez', 'choisissent'],
      imparfait: ['choisissais', 'choisissais', 'choisissait', 'choisissions', 'choisissiez', 'choisissaient'],
      futur: ['choisirai', 'choisiras', 'choisira', 'choisirons', 'choisirez', 'choisiront'] },
    sujets: ['humain'], objets: ['chose', 'jouet', 'aliment', 'ecrit', 'image', 'animal'], transitif: true,
    lieux: ['dans', 'a', 'sur', 'devant'],
    objetsNon: ['loup', 'renard', 'hibou', 'herisson', 'ecureuil', 'elephant'],
    themes: ['ecole', 'maison', 'sport', 'animaux'] },
  { id: 'tomber', inf: 'tomber', groupe: 1, aux: 'etre',
    pp: { ms: 'tombé', fs: 'tombée', mp: 'tombés', fp: 'tombées' },
    forms: {
      present: ['tombe', 'tombes', 'tombe', 'tombons', 'tombez', 'tombent'],
      imparfait: ['tombais', 'tombais', 'tombait', 'tombions', 'tombiez', 'tombaient'],
      futur: ['tomberai', 'tomberas', 'tombera', 'tomberons', 'tomberez', 'tomberont'] },
    sujets: ['meteo', 'plante', 'humain', 'animal', 'jouet', 'chose'], objets: null, transitif: false,
    lieux: ['dans', 'sur', 'devant', 'derriere', 'sous'],
    sujetsNon: ['herbe'],
    themes: ['maison', 'sport', 'nature'] },
  { id: 'briller', inf: 'briller', groupe: 1, aux: 'avoir',
    pp: { ms: 'brillé', fs: 'brillée', mp: 'brillés', fp: 'brillées' },
    forms: {
      present: ['brille', 'brilles', 'brille', 'brillons', 'brillez', 'brillent'],
      imparfait: ['brillais', 'brillais', 'brillait', 'brillions', 'brilliez', 'brillaient'],
      futur: ['brillerai', 'brilleras', 'brillera', 'brillerons', 'brillerez', 'brilleront'] },
    sujets: ['astre'], objets: null, transitif: false,
    lieux: ['sur', 'dans'],
    ccNon: ['matin', 'soir', 'midi', 'jours', 'recre', 'repas', 'mercredi', 'samedi', 'vacances', 'printemps', 'hiver', 'hier-soir', 'ce-matin', 'ce-soir'],
    themes: ['nature'] },
  { id: 'pousser', inf: 'pousser', groupe: 1, aux: 'avoir',
    pp: { ms: 'poussé', fs: 'poussée', mp: 'poussés', fp: 'poussées' },
    forms: {
      present: ['pousse', 'pousses', 'pousse', 'poussons', 'poussez', 'poussent'],
      imparfait: ['poussais', 'poussais', 'poussait', 'poussions', 'poussiez', 'poussaient'],
      futur: ['pousserai', 'pousseras', 'poussera', 'pousserons', 'pousserez', 'pousseront'] },
    sujets: ['plante', 'arbre'], objets: null, transitif: false,
    lieux: ['dans', 'sur'],
    ccNon: ['matin', 'soir', 'midi', 'recre', 'repas', 'mercredi', 'samedi', 'hiver', 'hier-soir', 'ce-matin', 'ce-soir'],
    themes: ['nature'] },
  { id: 'arriver', inf: 'arriver', groupe: 1, aux: 'etre',
    pp: { ms: 'arrivé', fs: 'arrivée', mp: 'arrivés', fp: 'arrivées' },
    forms: {
      present: ['arrive', 'arrives', 'arrive', 'arrivons', 'arrivez', 'arrivent'],
      imparfait: ['arrivais', 'arrivais', 'arrivait', 'arrivions', 'arriviez', 'arrivaient'],
      futur: ['arriverai', 'arriveras', 'arrivera', 'arriverons', 'arriverez', 'arriveront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a', 'sur', 'devant'],
    themes: ['ecole', 'maison', 'sport', 'nature'], cc: 'lieu' },
  { id: 'entrer', inf: 'entrer', groupe: 1, aux: 'etre',
    pp: { ms: 'entré', fs: 'entrée', mp: 'entrés', fp: 'entrées' },
    forms: {
      present: ['entre', 'entres', 'entre', 'entrons', 'entrez', 'entrent'],
      imparfait: ['entrais', 'entrais', 'entrait', 'entrions', 'entriez', 'entraient'],
      futur: ['entrerai', 'entreras', 'entrera', 'entrerons', 'entrerez', 'entreront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a'],
    themes: ['ecole', 'maison', 'sport'], cc: 'lieu' },
  { id: 'marcher', inf: 'marcher', groupe: 1, aux: 'avoir',
    pp: { ms: 'marché', fs: 'marchée', mp: 'marchés', fp: 'marchées' },
    forms: {
      present: ['marche', 'marches', 'marche', 'marchons', 'marchez', 'marchent'],
      imparfait: ['marchais', 'marchais', 'marchait', 'marchions', 'marchiez', 'marchaient'],
      futur: ['marcherai', 'marcheras', 'marchera', 'marcherons', 'marcherez', 'marcheront'] },
    sujets: ['humain', 'animal'], objets: null, transitif: false,
    lieux: ['dans', 'a', 'sur', 'devant', 'derriere'],
    themes: ['ecole', 'animaux', 'sport', 'nature'] },
  { id: 'travailler', inf: 'travailler', groupe: 1, aux: 'avoir',
    pp: { ms: 'travaillé', fs: 'travaillée', mp: 'travaillés', fp: 'travaillées' },
    forms: {
      present: ['travaille', 'travailles', 'travaille', 'travaillons', 'travaillez', 'travaillent'],
      imparfait: ['travaillais', 'travaillais', 'travaillait', 'travaillions', 'travailliez', 'travaillaient'],
      futur: ['travaillerai', 'travailleras', 'travaillera', 'travaillerons', 'travaillerez', 'travailleront'] },
    sujets: ['humain'], objets: null, transitif: false,
    lieux: ['dans', 'a'],
    themes: ['ecole', 'maison'] },
  { id: 'ecouter', inf: 'écouter', groupe: 1, aux: 'avoir',
    pp: { ms: 'écouté', fs: 'écoutée', mp: 'écoutés', fp: 'écoutées' },
    forms: {
      present: ['écoute', 'écoutes', 'écoute', 'écoutons', 'écoutez', 'écoutent'],
      imparfait: ['écoutais', 'écoutais', 'écoutait', 'écoutions', 'écoutiez', 'écoutaient'],
      futur: ['écouterai', 'écouteras', 'écoutera', 'écouterons', 'écouterez', 'écouteront'] },
    sujets: ['humain', 'animal'], objets: ['humain', 'ecrit', 'animal'], transitif: true,
    lieux: ['dans', 'a', 'sur'],
    objetsNon: ['livre', 'lettre', 'exercice', 'probleme', 'phrase', 'mot', 'travail', 'journal', 'dictionnaire'],
    themes: ['ecole', 'maison', 'nature'] }
  ];
  const deep = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') deep(v); }); return Object.freeze(o); };
  return deep(list);
})();

const GRAM_DET = Object.freeze({
  def: Object.freeze({ ms: 'le', fs: 'la', mp: 'les', fp: 'les' }),
  indef: Object.freeze({ ms: 'un', fs: 'une', mp: 'des', fp: 'des' }),
  poss: Object.freeze({
    je: Object.freeze({ ms: 'mon', fs: 'ma', mp: 'mes', fp: 'mes' }),
    tu: Object.freeze({ ms: 'ton', fs: 'ta', mp: 'tes', fp: 'tes' }),
    il: Object.freeze({ ms: 'son', fs: 'sa', mp: 'ses', fp: 'ses' }),
    nous: Object.freeze({ ms: 'notre', fs: 'notre', mp: 'nos', fp: 'nos' }),
    vous: Object.freeze({ ms: 'votre', fs: 'votre', mp: 'vos', fp: 'vos' }),
    ils: Object.freeze({ ms: 'leur', fs: 'leur', mp: 'leurs', fp: 'leurs' })
  })
});

const GRAM_PRON = Object.freeze([
  Object.freeze({ id: 'je', w: 'je', idx: 0, genre: null }),
  Object.freeze({ id: 'tu', w: 'tu', idx: 1, genre: null }),
  Object.freeze({ id: 'il', w: 'il', idx: 2, genre: 'm' }),
  Object.freeze({ id: 'elle', w: 'elle', idx: 2, genre: 'f' }),
  Object.freeze({ id: 'nous', w: 'nous', idx: 3, genre: null }),
  Object.freeze({ id: 'vous', w: 'vous', idx: 4, genre: null }),
  Object.freeze({ id: 'ils', w: 'ils', idx: 5, genre: 'm' }),
  Object.freeze({ id: 'elles', w: 'elles', idx: 5, genre: 'f' })
]);

/* [id, bloc, genre, préposition (lieux seulement), thèmes (E M A S N), temps verbaux (temps seulement), eau] */
const GRAM_CC = (() => {
  const TH = { E: 'ecole', M: 'maison', A: 'animaux', S: 'sport', N: 'nature' }, ALL = ['present', 'imparfait', 'futur'];
  const rows = [
    ['ecole', 'à l\'école', 'lieu', 'a', 'ES'], ['cour', 'dans la cour', 'lieu', 'dans', 'ES'], ['biblio', 'dans la bibliothèque', 'lieu', 'dans', 'E'], ['cantine', 'à la cantine', 'lieu', 'a', 'E'],
    ['gymnase', 'au gymnase', 'lieu', 'a', 'ES'], ['salle', 'dans la salle', 'lieu', 'dans', 'E'], ['tableau', 'devant le tableau', 'lieu', 'devant', 'E'], ['escalier-e', 'dans l\'escalier', 'lieu', 'dans', 'EM'],
    ['jardin', 'dans le jardin', 'lieu', 'dans', 'MAN'], ['chambre', 'dans la chambre', 'lieu', 'dans', 'M'], ['salon', 'dans le salon', 'lieu', 'dans', 'M'], ['garage', 'dans le garage', 'lieu', 'dans', 'M'],
    ['maison', 'à la maison', 'lieu', 'a', 'M'], ['canape', 'sur le canapé', 'lieu', 'sur', 'M'], ['table', 'sous la table', 'lieu', 'sous', 'M'], ['fenetre', 'devant la fenêtre', 'lieu', 'devant', 'M'],
    ['pre', 'dans le pré', 'lieu', 'dans', 'AN'], ['champ', 'dans le champ', 'lieu', 'dans', 'AN'], ['etable', 'dans l\'étable', 'lieu', 'dans', 'A'], ['herbe', 'sur l\'herbe', 'lieu', 'sur', 'AN'],
    ['arbre', 'sous l\'arbre', 'lieu', 'sous', 'AN'], ['buisson', 'derrière le buisson', 'lieu', 'derriere', 'AN'],
    ['terrain', 'sur le terrain', 'lieu', 'sur', 'S'], ['stade', 'au stade', 'lieu', 'a', 'S'], ['vestiaire', 'dans le vestiaire', 'lieu', 'dans', 'S'], ['filet', 'devant le filet', 'lieu', 'devant', 'S'],
    ['foret', 'dans la forêt', 'lieu', 'dans', 'AN'], ['montagne', 'sur la montagne', 'lieu', 'sur', 'N'], ['bord', 'au bord du chemin', 'lieu', 'a', 'N'],
    ['piscine', 'dans la piscine', 'lieu', 'dans', 'S', null, true], ['riviere', 'dans la rivière', 'lieu', 'dans', 'N', null, true], ['lac', 'dans le lac', 'lieu', 'dans', 'N', null, true],
    ['matin', 'le matin', 'temps', null, 'EMASN', ALL], ['soir', 'le soir', 'temps', null, 'MASN', ALL], ['midi', 'à midi', 'temps', null, 'EMASN', ALL], ['jours', 'tous les jours', 'temps', null, 'EMASN', ALL],
    ['recre', 'pendant la récréation', 'temps', null, 'ES', ALL], ['repas', 'avant le repas', 'temps', null, 'EM', ALL], ['mercredi', 'le mercredi', 'temps', null, 'MASN', ALL], ['samedi', 'le samedi', 'temps', null, 'MASN', ALL],
    ['vacances', 'pendant les vacances', 'temps', null, 'MASN', ALL], ['printemps', 'au printemps', 'temps', null, 'MASN', ALL], ['hiver', 'en hiver', 'temps', null, 'MASN', ALL],
    ['hier', 'hier', 'temps', null, 'EMASN', ['imparfait', 'pc']], ['hier-soir', 'hier soir', 'temps', null, 'MASN', ['imparfait', 'pc']],
    ['aujourdhui', 'aujourd\'hui', 'temps', null, 'EMASN', ['present', 'pc']], ['ce-matin', 'ce matin', 'temps', null, 'EMASN', ['present', 'pc']], ['maintenant', 'maintenant', 'temps', null, 'EMASN', ['present']],
    ['demain', 'demain', 'temps', null, 'EMASN', ['futur']], ['bientot', 'bientôt', 'temps', null, 'EMASN', ['futur']], ['ce-soir', 'ce soir', 'temps', null, 'MASN', ['present', 'futur']]
  ];
  const deep = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') deep(v); }); return Object.freeze(o); };
  return deep(rows.map(([id, w, kind, prep, th, tps, eau]) => {
    const c = { id, w, kind, themes: [...th].map(x => TH[x]) };
    if (kind === 'lieu') c.prep = prep; else c.tps = [...tps];
    if (eau) c.eau = true; return c; }));
})();
