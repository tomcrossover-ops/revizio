# Opérations posées — « Atelier de calcul » — design (2026-12-10)

## Intention
Chantier 3 de la liste du 2 décembre. Tom veut que son fils **pratique, s'exerce et maîtrise** les opérations posées. Aujourd'hui l'appli demande seulement un résultat tapé (« 4 578 + 3 764 = ») : une retenue oubliée ou un décalage de colonne reste sans diagnostic. Ici l'élève **pose l'opération en colonnes, chiffre par chiffre**, avec les retenues, sur des nombres tirés au hasard (entraînement sans fin), et l'appli lui dit *où* il s'est trompé et mesure sa maîtrise par paliers.

## Décisions de Tom (dans la conversation)
- Usage : pratiquer, s'exercer, maîtriser (pas de simple découverte, pas de chronomètre demandé).
- Approche **C** : opération posée interactive pour **addition, soustraction, multiplication** d'abord ; **division posée = second temps**, avec sa propre conception. **Ce document ne couvre que le premier temps.**

## Objectifs
1. Un nouvel écran « Atelier de calcul » : choix de l'opération (addition, soustraction, multiplication), puis série d'exercices générés.
2. Grille posée à remplir de droite à gauche, avec ligne de retenues (addition, multiplication) ou d'emprunts (soustraction), lignes de produits partiels et zéro de décalage (multiplication à plusieurs chiffres).
3. Correction **immédiate par case**, avec un diagnostic nommé de l'erreur typique (voir plus bas).
4. Paliers de difficulté par opération, validation d'un palier par la réussite, progression visible.
5. Chaque exercice terminé compte dans l'objectif du jour et donne des XP (même règle qu'une question de quiz).
6. Zéro risque d'erreur de corrigé : les nombres et la solution sont **calculés par l'appli**.

## Non-objectifs / anti-objectifs
- Pas de division posée (second temps). Pas de nombres relatifs, pas de fractions.
- Pas de chronomètre, pas de classement entre élèves, pas de nouveau son.
- Pas d'insertion automatique dans la séance du jour ni dans les bilans (**mon choix** : une carte d'accès d'abord ; l'intégration à la séance se décidera après usage réel).
- Pas de saisie manuscrite ni de photo.
- Un exercice qui affiche la bonne case avant que l'élève ait essayé est un échec (le diagnostic ne donne le chiffre qu'après l'essai).
- Ne pas changer la notation, les packs, ni les exercices `calcul` existants.

## Approches considérées
- A : tout d'un coup, quatre opérations dont la division — plus gros, la division posée demande une grille très différente ; reporté.
- B : résultat seul avec diagnostic automatique — peu formateur, l'élève ne pose rien ; écarté.
- **C (retenue)** : grille interactive pour + − × maintenant, division ensuite.

## Conception

### Générateur (fonctions pures, testables avec un générateur aléatoire injecté)
`genOp(op, palier, rng) → {op, a, b, ...}` renvoie un exercice dont les propriétés respectent le palier ; `solve(ex)` renvoie la **grille attendue** : lignes (retenues, opérandes, produits partiels, résultat) et l'**ordre des cases** à remplir (de droite à gauche, ligne par ligne pour la multiplication).

Paliers par opération (**mon choix**, à ajuster au besoin) :
- **Addition** : P1 deux nombres jusqu'à 3 chiffres, sans retenue · P2 avec retenue(s), 3 chiffres · P3 jusqu'à 5 chiffres · P4 trois termes · P5 décimaux (1 à 2 décimales, virgules alignées).
- **Soustraction** : P1 sans emprunt, 3 chiffres · P2 avec emprunt · P3 emprunts en chaîne (zéros, ex. 5 000 − 1 234) · P4 jusqu'à 6 chiffres · P5 décimaux. Le résultat est toujours positif.
- **Multiplication** : P1 par 1 chiffre sans retenue · P2 par 1 chiffre avec retenues (nombre jusqu'à 4 chiffres) · P3 par 2 chiffres (ligne de décalage) · P4 par 2 à 3 chiffres · P5 décimal × entier.

### Écran « Atelier de calcul »
- Accès : carte sur l'accueil (sous le héros) et dans l'écran « Réviser » ; route `#/calcul`, puis `#/calcul/<op>`. Texte français, thèmes, 3D et mascotte du jeu existants.
- Pour chaque opération : palier courant, barre « 3 / 5 » de la série en cours, bouton Commencer ; l'élève peut rejouer un palier déjà débloqué.
- **Grille** : une colonne par chiffre, cases de 44 px minimum, case active surlignée, 390 px sans défilement horizontal pour les nombres du palier. Les retenues sont des petites cases au-dessus de la colonne suivante (à remplir si l'élève en a une, ou à laisser vides).
- **Saisie** : pavé numérique intégré à l'écran (0–9, effacer), pour que le clavier du téléphone ne cache pas la grille ; le clavier physique (chiffres, retour arrière) marche aussi. Choix **mon choix**.
- **Validation par case** : dès qu'un chiffre est saisi dans la case active, il est vérifié. Juste → vert, case suivante. Faux → case rouge et diagnostic ; **un second essai** par case ; au second échec la bonne valeur est montrée, l'erreur est comptée, on continue.
- **Exercice réussi** = aucune erreur sur aucune case. À la fin : récapitulatif des erreurs (« tu as oublié une retenue aux dizaines »), bouton « Un autre ».

### Diagnostics (messages nommés ; **mon choix** du jeu de base, le constructeur peut en ajouter)
Comparer la saisie fausse à des valeurs « erreurs typiques » calculées par l'appli pour cette case : retenue oubliée ; retenue ajoutée deux fois ou mal reportée ; emprunt non rendu à la colonne suivante ; petit − grand posé à l'envers ; table de multiplication fausse (chiffre des unités du produit) ; retenue de multiplication oubliée ; zéro de décalage oublié sur la ligne des dizaines ; mauvaise colonne (décalage) ; virgule mal placée (décimaux). Sinon message générique « Revérifie cette colonne ». Le message ne donne jamais la bonne valeur au premier essai.

### Maîtrise et paliers
Série de **5 exercices** par palier : le palier suivant se débloque quand l'élève en réussit **au moins 4 sur 5** (réussis sans erreur). Il ne redescend jamais, mais peut rejouer n'importe quel palier débloqué. Un palier validé affiche « Maîtrisé ✔ » ; quand le dernier palier d'une opération est validé, l'opération est « Maîtrisée » (simple statut affiché, pas de récompense supplémentaire). **Mon choix.**

### Données
`db.activity.calc = { add: {p, r:[0|1,…≤5], done}, sub: {…}, mul: {…} }` (p = palier courant, r = résultats de la série en cours, done = exercices terminés au total). Absent = défauts. Dans la sauvegarde et la fusion (déjà portées par `db.activity`) : fusion par le plus grand `p`, puis le plus grand `done`, sans régression d'un palier acquis. Aucune migration destructive.

### Intégration au jeu
Chaque exercice terminé appelle `onQuizAnswered(ok)` (XP `quizOk` seulement si réussi, +1 à l'objectif du jour via `questState().qs`) et `markActivity()` ; il alimente la série (streak) comme toute activité. Pas de `recordQuizResults` (pas de cours associé : aucun impact sur la maîtrise des chapitres).

### Accessibilité
Cases en `role="group"` avec libellés (« unités, résultat »), focus visible, annonce du diagnostic en `role="status"`, aucun mouvement sous `prefers-reduced-motion: reduce`, contraste suffisant dans les 4 thèmes.

## Précisions (relecture par un constructeur indépendant ; tous ces points sont **mes choix**)
- **XP et objectif** : un exercice terminé compte +1 à l'objectif du jour qu'il soit réussi ou non (l'effort compte) ; les XP `quizOk` ne sont donnés que s'il est réussi sans erreur. Une série ne rapporte qu'une fois par exercice : pas de rejeu infini du même énoncé (chaque exercice est tiré à neuf).
- **Série et palier** : la série de 5 exercices avance à chaque exercice terminé ; à la fin, ≥ 4 réussis sur 5 débloque le palier suivant, sinon la série repart à 0/5 au même palier. Un exercice abandonné en cours n'est pas compté ; la série en cours (`r`) est conservée telle quelle. « Réussi » = aucune case fausse ; une case juste au second essai compte quand même comme une erreur (le palier est exigeant à dessein : maîtriser).
- **Décimaux (P5)** : addition et soustraction : la virgule occupe une colonne fixe non éditable, les deux nombres ont le même nombre de décimales (générés ainsi, aucun zéro à ajouter). Multiplication décimal × entier : l'élève pose et calcule en entiers, puis une **dernière étape** lui demande de placer la virgule dans le résultat en touchant la position voulue.
- **Retenues** : cases **facultatives** (aides), jamais obligatoires : vide = valide ; remplie avec la mauvaise valeur = erreur avec diagnostic. Elles tiennent sur un seul chiffre (retenue d'addition ≤ 2, de multiplication par un chiffre ≤ 8).
- **Emprunts** (soustraction) : méthode par compensation (la plus enseignée) : petite case « +10 » au-dessus du chiffre du haut et « +1 » sous le chiffre du bas de la colonne suivante, toutes deux facultatives comme les retenues.
- **Saisie** : un chiffre par case ; la validation part au chiffre tapé (pas de touche Entrée).
- **Données** : à la fusion, `r` suit le côté qui gagne (plus grand `p`, puis plus grand `done`) ; `migrate()` doit admettre `activity.calc`, borner `p` entre 1 et 5 et `r` à 5 entrées de 0/1.

## Contraintes
- JS vanilla sans build, aucune dépendance ; `node tests/run-all.js` doit finir par « Tout passe » ; version 3.40.
- Générateur et vérificateurs en fonctions pures, hors DOM, avec `rng` injecté (tests déterministes).
- Tests : pour chaque palier, sur un millier d'exercices tirés, les propriétés du palier tiennent (retenue présente ou absente comme annoncé, résultat positif, nombre de chiffres) et la grille attendue recompose le bon résultat.

## Laissé au constructeur
Style exact de la grille et du pavé, microcopie des messages dans la liste ci-dessus, ordre de remplissage des produits partiels, animations, textes des cartes d'accès, nombre de messages de diagnostic supplémentaires.
