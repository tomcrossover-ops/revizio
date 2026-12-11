# Atelier de géométrie — design (2026-12-11)

## Intention
Tom veut de la **mise en pratique sur des problèmes de géométrie** : des figures sur lesquelles l'élève agit (placer un point, reconnaître, désigner, repérer), du CM1 à la 3ᵉ, « classiques du programme de fin de primaire et du collège ». Même esprit que l'Atelier de calcul : **pratiquer, s'exercer, maîtriser**, avec des exercices en nombre illimité dont le corrigé est **calculé** par l'appli (jamais écrit à la main). Aujourd'hui l'appli n'affiche aucune figure : les chapitres de géométrie ne sont travaillés qu'en texte.

## Décision de Tom
Approche **A** (confirmée) : un **« Atelier de géométrie »** sur le modèle de l'Atelier de calcul, avec un **moteur de figures conçu pour être réutilisé plus tard** (chapitres, séance du jour).

## Familles d'exercices demandées par Tom
Placer un point ; reconnaître droite / demi-droite / segment ; bissectrice ; identifier parallèles et perpendiculaires ; sécantes et leur point d'intersection. Regroupées en **4 ateliers** (**mon choix** : les parallèles, perpendiculaires et sécantes partagent les mêmes figures).

## Objectifs
1. Un hub « Atelier de géométrie » à 4 cartes (palier courant, série, « Maîtrisé ✔ »), même logique que l'Atelier de calcul.
2. Des **figures dessinées par code** (SVG) à partir de coordonnées entières exactes : toujours justes, jamais ambiguës à l'œil.
3. Des réponses **par action sur la figure** (toucher un point, des droites, un nom) plutôt que par texte libre, avec **2 essais** par question, un **message d'erreur nommé** (« tu as pris l'ordonnée pour l'abscisse »…) et la solution montrée **sur la figure** après le second échec.
4. Mêmes règles de progression : série, passage de palier, XP, objectif du jour, rejeu, sauvegarde/fusion.
5. Le moteur est **pur et testable** (`rng` injecté, aucune dépendance DOM) : même discipline que `calc.js`.

## Non-objectifs / anti-objectifs
- Pas de **tracé aux instruments** (règle, équerre, compas, rapporteur) ni de constructions : impossible fidèlement sur téléphone.
- Pas de rédaction ni de démonstration ; pas de Pythagore, Thalès, aires, périmètres, volumes, solides, symétries, médiatrice (lots ultérieurs possibles : le moteur doit les accepter).
- Aucune figure **ambiguë** : un exercice où deux réponses sont défendables à l'œil est un défaut, même si le corrigé « calculé » est juste.
- Aucune bonne réponse visible avant l'essai (DOM, `aria-label`, `data-*`, messages).
- Ne pas toucher à l'Atelier de calcul ni à ses tests.

## Approches considérées (choisie : A + moteur réutilisable)
- **A (retenue)** : Atelier à part, figures générées, paliers et maîtrise.
- B : figures écrites à la main dans les chapitres (type d'exercice « figure ») : plus simple mais stock fini et risque d'erreur dans chaque figure ; écarté.
- C : moteur partagé branché ensuite sur les chapitres et la séance du jour — **prévu pour plus tard**, le moteur est conçu pour (une question = `{figure, consigne, mode de réponse, corrigé, erreurs typiques}`).

## Conception

### Les 4 ateliers et leurs paliers (**mon choix**, à ajuster)
1. **Placer un point** (`pts`) — repérage.
   - P1 quadrillage 6×6, point désigné par colonne et ligne (« place C(3 ; 2) »), on touche une intersection.
   - P2 repère à graduations, entiers de 0 à 10 ; on place, puis on **lit** les coordonnées d'un point (deux nombres au pavé).
   - P3 repère à 4 quadrants (nombres négatifs, de −6 à 6), on place et on lit.
   - P4 mélange avec pièges : points sur les axes, abscisse/ordonnée inversées, points proches.
2. **Droite, demi-droite, segment** (`dds`) — vocabulaire et notations (AB), [AB), [AB].
   - P1 reconnaître l'objet dessiné (3 figures : droite, demi-droite, segment) parmi 3 noms.
   - P2 donner la notation d'un objet dessiné parmi des notations ( (AB), [AB), [AB] ).
   - P3 demi-droites : [AB) ou [BA) selon l'origine ; « le point C appartient-il à [AB) ? » (alignement avec position).
   - P4 figure chargée : plusieurs points et objets, consigne du type « touche la demi-droite d'origine C passant par E ».
3. **Parallèles, perpendiculaires, sécantes** (`par`).
   - P1 quadrillage, droites horizontales/verticales : touche les parallèles à (d) / perpendiculaires à (d).
   - P2 droites obliques à pentes entières sur quadrillage.
   - P3 sécantes : toucher le **point d'intersection** de deux droites ; dire si deux droites sont sécantes ou parallèles ; nommer le point (A est le point d'intersection de (d) et (e)).
   - P4 raisonnement avec codage : « (d) ⊥ (e) et (e) ⊥ (f) : que dire de (d) et (f) ? » ; droites concourantes (trois droites par un même point).
4. **Bissectrice** (`bis`).
   - P1 figure avec angles codés égaux : toucher la demi-droite qui est la bissectrice.
   - P2 sans codage mais avec les mesures affichées (ex. 25° et 25°) : toucher la bissectrice.
   - P3 calcul : « OC est la bissectrice de AOB = 80° : combien mesure AOC ? » (pavé).
   - P4 réciproque et pièges : AOC donné → AOB ; angle droit coupé en deux (45°) ; AOB de 140°, etc.

### Moteur de figures (`geo.js`, pur)
- `genQ(family, p, rng) → Question` : `{ family, p, fig, prompt, mode, answer, alt, explain }`.
  - `fig` : modèle de figure (points nommés à coordonnées **entières** ou, pour les angles, angles entiers en degrés ; droites, demi-droites, segments, repère/quadrillage, codages d'angle droit, de parallélisme, d'égalité d'angles ; étiquettes) — **indépendant du DOM**.
  - `mode` ∈ `tap-point` (toucher une intersection du quadrillage), `tap-objects` (sélection multiple d'objets, validation), `tap-object` (un seul), `choose` (boutons de noms/notations), `number` (un ou deux nombres au pavé).
  - `answer` : calculé (arithmétique entière exacte : produits en croix pour parallèle/perpendiculaire, etc.) ; `alt` : réponses fausses typiques → code de diagnostic (comme `cell.alt`).
- `checkQ(q, response) → { ok, code?, msg? }` ; `explain` = phrase affichée après le second échec, sans jargon.
- **Garanties de lisibilité (testées sur de grands tirages)** : pas deux points confondus ni à moins d'une distance minimale d'une droite qui ne les porte pas ; deux droites censées être parallèles ont exactement le même vecteur directeur ; angles à comparer différant d'au moins 8° quand la consigne les oppose ; étiquettes sans chevauchement (positions candidates choisies par le moteur, avec repli).
- Corrigé **sans ambiguïté** : un exercice pour lequel deux objets seraient également corrects est rejeté au tirage (le générateur retire ce cas **par construction**, pas par filtre aléatoire sans borne ; repli déterministe par palier comme `CALC_FALLBACK`).

### Rendu (`geoscreen.js` ou extension d'`atelier.js`)
- SVG généré par code à partir de `fig` ; zones tactiles ≥ 44 px (traits « épais invisibles » pour toucher une droite) ; sélection/état visibles par la forme **et** la couleur (pas la couleur seule) ; thème clair/sombre/anime/système comme les autres écrans.
- Après un mauvais essai : message nommé, objet fautif signalé ; après le second échec : solution **dessinée sur la figure** + phrase d'explication.
- Pavé numérique et clavier physique comme l'Atelier de calcul pour les réponses numériques ; clavier pour désigner (flèches/Entrée) sur les modes de choix ; focus visible ; `role="status"` pour les messages.
- **Limite d'accessibilité assumée** : l'alternative textuelle de la figure ne peut pas décrire ce que l'exercice demande de trouver ; elle décrit seulement le contexte (le repère, les noms). Le public visé est un élève voyant.

### Progression et données (**mon choix** : une question courte, donc série plus longue que pour les opérations)
- Série de **6 questions** ; **5 sur 6** réussies du premier coup pour passer au palier suivant, sinon on recommence le palier (mêmes règles que le calcul pour le reste : jamais de redescente, rejeu d'un palier débloqué qui compte pour l'XP et l'objectif mais pas pour la série, « Maîtrisé ✔ » quand le dernier palier est validé).
- Réussi = bonne réponse **au premier essai** ; bonne au second essai = compte comme une erreur pour la série mais l'élève avance.
- État : `db.activity.geo[famille] = { p, r, done, m }` (même forme que `calc`), famille ∈ `pts|dds|par|bis` ; `normGeo` dans `migrate`, `mergeGeo` dans `applyBackup` (mêmes règles que `mergeCalc`) ; une sauvegarde sans `geo` reste valide. **Mon choix** : on **généralise** le code de normalisation/fusion plutôt que de le dupliquer.

### Accès
- Nouvelle tuile « 📐 Atelier de géométrie » dans l'accueil (sous-titre = palier de l'atelier le moins avancé) et bouton dans Réviser ; routes `#/geo` et `#/geo/(pts|dds|par|bis)[/p]`.
- Le moteur est découpé de façon que la séance du jour puisse plus tard en tirer des questions (non fait ici).

### Livraison en 2 lots (**mon choix**, chaque lot est publiable seul)
- **Lot 1 (3.42)** : moteur de figures + rendu SVG + hub + `pts` + `dds`.
- **Lot 2 (3.43)** : `par` et `bis`.

## Précisions (après relecture par un constructeur indépendant ; tous ces points sont **mes choix**)
- **Placer un point sans erreur de doigt** : on ne « tape pas la réponse ». Un toucher déplace un **viseur** vers l'intersection la plus proche, bien visible, avec ses coordonnées affichées ; des flèches permettent d'ajuster d'un cran ; un bouton **Valider** engage la réponse. Même fonctionnement pour tous les paliers (le repère 0–10 ou −6/6 n'a donc pas besoin de cases de 44 px). Les zones tactiles de 44 px s'appliquent aux boutons, aux droites et aux objets à désigner.
- **Une question = un résultat enregistré.** Chaque question terminée est comptée tout de suite (la série de 6 se garde d'une visite à l'autre : `r` conserve jusqu'à 5 résultats). Quitter en cours de question ne compte pas. Comptabilité comme **une question de quiz** (XP et objectif du jour via le même mécanisme que `onQuizAnswered`, XP seulement si juste du premier coup), **pas** comme un exercice entier de l'Atelier de calcul.
- **Pas de question en deux temps** : « placer » et « lire » sont deux questions distinctes ; le mode `number` accepte un nombre ou un couple (abscisse ; ordonnée).
- **État** : on généralise `normCalc`/`mergeCalc` en fonctions paramétrées par (liste de clés, nombre de paliers, longueur de série), `normCalc`/`mergeCalc` restant de fines enveloppes pour que les tests du calcul ne changent pas. `normGeo` accepte **les 4 familles dès le lot 1** (pour qu'une sauvegarde du lot 2 ne perde rien si elle est restaurée sur le lot 1). `CALC_SERIES`/`CALC_PASS` du calcul ne bougent pas ; la géométrie a les siens (6 et 5).
- **Hub du lot 1** : seuls `pts` et `dds` sont affichés ; les routes `#/geo/par` et `#/geo/bis` renvoient au hub ; le sous-titre de la tuile ignore les ateliers non disponibles.
- **Sélection multiple** (`tap-objects`) : la bonne réponse est l'**ensemble exact** ; un objet manquant ou en trop donne un message nommé (« il en manque » / « une de trop ») et compte comme faux. D'autres codes d'erreur nommés sont laissés au constructeur mais chaque famille en a au moins deux, calculés comme les `alt` du calcul.
- **Angles** : uniquement des angles convexes entre 0° et 180° ; demi-droites dessinées depuis le sommet avec un rayon fixe ; jamais de demi-droite cachée derrière une autre ; écart minimal entre deux demi-droites de 8°.
- **Intégration à l'existant** : `app.js` a deux expressions régulières propres au calcul (zone « area » ligne ~38, mode concentré ligne ~40) : ajouter `geo` aux deux (sinon le menu s'affiche pendant un exercice) ; les endroits de version à mettre à jour sont ceux de la 3.41 (`core.js` l.4, `sw.js` l.1 et `ASSETS`, `tests/t2.js`, le motif de `tests/t68.js`, la liste de `tests/t3.js` et `tests/harness.js`).
- **Leurres** : en `pts` P4 (placer), deux points repères sont affichés (dont le symétrique (y ; x) du point demandé) ; l'`aria-label` de la figure ne liste jamais leurs coordonnées. Une saisie **hors repère** (nombre tapé) n'est pas un essai : message « en dehors du repère » sans consommer d'essai.

## Contraintes
- JS vanilla sans build ; `node tests/run-all.js` finit par « Tout passe » ; versions mises à jour aux endroits habituels (core.js l.4, sw.js l.1 et ASSETS, tests/t2.js, t68-type) ; nouveaux scripts déclarés dans index.html, sw.js, harness et la liste exacte vérifiée par t3.js.
- Moteur pur, `rng` injecté, arithmétique entière (pas de tolérance flottante pour décider d'un parallélisme ou d'une perpendicularité).
- Tests : propriétés sur ≥ 1000 questions par palier (corrigé juste, une seule bonne réponse, lisibilité), mutations sur les `alt`, tests d'écran en jsdom, captures Chromium 390 px dans les 4 thèmes regardées à l'œil.
- Aucune fuite de la réponse avant l'essai.

## Laissé au constructeur
Formes exactes du modèle `fig`, algorithmes de placement d'étiquettes, géométrie du SVG (échelle, marges), textes des messages et explications, couleurs/trames de sélection, ordre de balayage clavier, découpage en fichiers.
