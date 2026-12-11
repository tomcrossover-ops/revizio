# Division posée — second temps de l'« Atelier de calcul » — design (2026-12-11)

## Intention
Suite du chantier « opérations posées » (v3.40 : +, −, ×). Tom veut que son fils **pratique, s'exerce et maîtrise** aussi la **division posée** (la « potence »). Même esprit que l'Atelier existant : l'élève pose l'opération lui-même, case par case, sur des nombres tirés au hasard ; l'appli dit *où* il se trompe et mesure sa maîtrise par paliers.

## Décisions de Tom (dans la conversation)
- Division **à quotient entier avec reste** d'abord (« D'abord les paliers ») ; **la division décimale** (quotient décimal, diviseur décimal) viendra dans un lot ultérieur.
- Cinq paliers, du plus simple au plus difficile (liste ci-dessous, proposée par moi et acceptée dans l'esprit).
- On réutilise tout le dispositif de l'Atelier : cases corrigées une à une, deux essais par case, diagnostic nommé, série de 5, 4 sur 5 pour monter, XP et objectif du jour, tuile d'accès.

## Objectifs
1. Une 4ᵉ opération « Division » dans le hub de l'Atelier, même écran, même pavé numérique, mêmes statuts, même série/maîtrise (`db.activity.calc.div`).
2. Une grille en **potence** : dividende à gauche, diviseur puis quotient à droite, lignes « produit » et « reste » en escalier sous le dividende.
3. Le travail demandé à l'élève par chiffre du quotient : **écrire le chiffre du quotient**, **écrire le produit** (chiffre du quotient × diviseur), **écrire la différence** ; le chiffre suivant du dividende est **abaissé automatiquement** (affiché, non saisi).
4. Diagnostics nommés propres à la division (quotient trop grand / trop petit, zéro oublié, erreur de table, erreur de soustraction…).
5. Chaque exercice terminé compte comme dans l'Atelier (XP si réussi sans erreur, +1 à l'objectif du jour, série).
6. Corrigé **calculé par l'appli** (jamais écrit à la main) : pour tout exercice, quotient × diviseur + reste = dividende et 0 ≤ reste < diviseur.

## Non-objectifs / anti-objectifs
- Pas de division décimale, pas de diviseur décimal, pas de quotient décimal (lot ultérieur).
- Pas de division « par encadrement » ni de méthode alternative (division par soustractions successives, potence « à la belge »).
- Pas de chronomètre, pas de classement, pas d'insertion automatique dans la séance du jour (même choix que l'Atelier).
- Aucune case ne montre la bonne valeur avant l'essai ; le diagnostic ne donne le chiffre qu'après le second échec (comme l'Atelier).
- Ne pas modifier le comportement de +, −, × ni les exercices existants.

## Approches considérées
- **A (retenue)** : prolonger le moteur existant. `calc.js` produit pour `div` la même structure `Grid`/`Run` (lignes, cases, `order`, `alt`), et `atelier.js` apprend à dessiner la potence. Tout le reste (état, série, XP, hub, sauvegarde/fusion, tuile) est réutilisé tel quel avec 'div' ajouté à `CALC_OPS`.
- B : un moteur et un écran séparés pour la division — duplication de la saisie, du pavé, des statuts et de la maîtrise ; plus de code à maintenir. Écarté.
- C : division « par questions » (« combien de fois 7 dans 38 ? ») sans potence — plus simple mais l'élève ne pose rien : ce n'est pas le but (« pratiquer, s'exercer, maîtriser » la division posée). Écarté.

## Conception

### Paliers (**mon choix**, à ajuster au besoin)
- **P1** : diviseur à 1 chiffre (2–9), dividende de 2 à 3 chiffres, **sans reste**, aucun chiffre 0 dans le quotient.
- **P2** : diviseur à 1 chiffre, dividende de 3 chiffres, **avec reste** (reste > 0).
- **P3** : diviseur à 1 chiffre, dividende de 3 à 4 chiffres, **quotient contenant un 0 intercalé** (ex. 504 ÷ 5, 8 125 ÷ 4) — avec ou sans reste.
- **P4** : **diviseur à 2 chiffres** (11–99), dividende de 3 à 4 chiffres, quotient de 1 à 2 chiffres, avec ou sans reste.
- **P5** : dividende de **4 à 5 chiffres**, diviseur à 1 ou 2 chiffres, quotient de 3 à 4 chiffres, avec ou sans reste ; le quotient peut se terminer par 0 ou contenir un 0 intercalé.
Largeur : l'écran doit tenir à 390 px sans défilement horizontal pour tous les paliers (au maximum : dividende 5 chiffres + diviseur 2 chiffres + quotient 4 chiffres). Le défilement vertical est admis (comme × au palier 4).

### Générateur et solveur (fonctions pures, `rng` injecté)
- `genOp('div', p, rng) → { op:'div', p, a:dividende, b:diviseur, dec:0 }` respectant le palier ; mécanisme de repli déterministe (`CALC_FALLBACK`) si le tirage échoue, comme les autres opérations.
- `solve(ex)` renvoie une `Grid` du même format que les autres opérations, **avec des lignes étiquetées** : `dividend`/`divisor-quotient` en tête, puis pour chaque chiffre du quotient : `qdigit` (le chiffre du quotient, case obligatoire), `product` (cases obligatoires, de droite à gauche), `remainder` (cases obligatoires, de droite à gauche, + chiffre abaissé *donné*). La **dernière ligne `remainder` est le reste de la division**.
- **Ordre de remplissage** : quotient de gauche à droite, un chiffre à la fois ; pour chaque chiffre : chiffre du quotient → produit (droite à gauche) → différence (droite à gauche) → on passe au chiffre suivant. (**Mon choix** : l'ordre « chiffre après chiffre » suit le geste réel de la potence.)
- **Premier dividende partiel** : les premiers chiffres du dividende qui forment un nombre ≥ diviseur sont **mis en évidence** automatiquement (aucune saisie). **Mon choix** : l'élève ne tape pas « combien de chiffres je prends » ; en revanche le quotient a exactement le bon nombre de chiffres, donc un 0 oublié ou superflu se voit.
- **Chiffre abaissé** : affiché automatiquement après la différence (case « donnée »), jamais saisi. Quand le dividende partiel est plus petit que le diviseur après abaissement, le chiffre du quotient attendu est **0** : l'élève doit le **saisir** (c'est la difficulté du palier 3), le produit est alors 0 et la différence est le dividende partiel inchangé ; **mon choix** : dans ce cas la ligne produit et la ligne différence ne sont **pas** écrites (la potence scolaire les saute) — le chiffre abaissé suivant se colle directement au dividende partiel.
- **Différence** : écrite avec exactement le nombre de chiffres de sa valeur (0 → une case « 0 », y compris pour un reste nul final) ; pas de cases d'emprunt (**mon choix** : la soustraction du produit se fait de tête ; le diagnostic « emprunt oublié » reste valable via les valeurs alternatives).
- **Produit** : pas de cases de retenue facultatives (**mon choix**, la table suffit : diviseur ≤ 2 chiffres et chiffre du quotient ≤ 9).
- **Réponse finale** : la division se lit « quotient, reste » ; l'écran de fin rappelle « 504 = 5 × 100 + 4 ».

### Diagnostics (messages nommés ; **mon choix** du jeu de base, le constructeur peut en ajouter)
Calculés par l'appli, jamais en dur, à partir des valeurs « erreurs typiques » stockées dans `cell.alt` :
- `quotient-too-big` — le chiffre tapé donne un produit plus grand que le dividende partiel : « Ce chiffre est trop grand : son produit dépasse le nombre à diviser. »
- `quotient-too-small` — le reste de la différence serait ≥ au diviseur : « Ce chiffre est trop petit : il reste encore assez pour le diviseur. » Ces deux messages **ne donnent jamais le bon chiffre** au premier essai.
- `zero-forgot` — le quotient attendu est 0 et l'élève tape autre chose / ou a sauté : « Le nombre à diviser est plus petit que le diviseur : il n’y a pas de quoi le diviser. Quel chiffre écris-tu au quotient dans ce cas ? » (ne nomme pas le 0)
- `table` (réutilise le message existant) — chiffre du produit faux (table).
- `carry-forgot-mul` (réutilise) — retenue de la multiplication oubliée dans le produit.
- `sub-wrong` — la différence est fausse : « Revois ta soustraction pour cette colonne. » (cas d'emprunt oublié / petit − grand à l'envers : réutilise `borrow-forgot` et `reversed` quand la valeur tapée correspond.)
- Sinon `generic`.

### Écran
- Hub : 4ᵉ ligne « Division » (même carte que les autres, palier courant, série 0/5…, « Maîtrisé ✔ »). Route `#/calcul/div[/p]`. La tuile de l'accueil et le sous-titre `atelierTileSub` prennent en compte la 4ᵉ opération (**mon choix** : le sous-titre reflète le palier de l'opération la moins avancée, comme aujourd'hui).
- **Grille potence** (`gridHtml` étendu) : une grille CSS ; à gauche les lignes du dividende, produit, différence en escalier ; une colonne de séparation (le trait vertical) ; à droite le diviseur (en haut) et le quotient (sous le trait horizontal). Cases de 44 px de haut minimum comme les autres, case active surlignée, pavé numérique et clavier physique identiques, `role="status"` pour le diagnostic.
- Libellés accessibles : « dividende, millier », « quotient, centaine », « produit du 1ᵉʳ chiffre, unités », « reste ».
- Fin d'exercice : récapitulatif des erreurs + « quotient et reste » ; bouton « Un autre » (rejeu au palier courant, règles inchangées).

### Maîtrise et paliers, données, intégration
- Inchangés : série de 5, 4 sur 5 pour monter, jamais de redescente, rejeu d'un palier débloqué (compte XP/objectif mais pas la série), « Maîtrisé ✔ » quand le palier 5 est validé.
- `CALC_OPS = ['add','sub','mul','div']` ; `db.activity.calc.div` ; `normCalc` (migrate) et `mergeCalc` (fusion de sauvegarde) acceptent la clé `div` (une sauvegarde sans `div`, ou d'une ancienne version, reste valide ; une clé inconnue reste ignorée comme avant).
- Pas de nouveau champ, aucune migration destructive. Version **3.41**.

### Accessibilité
Comme l'Atelier : cases en `role="group"`/boutons avec libellés, focus visible, annonces en `role="status"`, pas de mouvement sous `prefers-reduced-motion`, contraste ≥ 4,5:1 dans les 4 thèmes (y compris les cases `ok`, `ko`, `rev`, la mise en évidence du dividende partiel et le trait de la potence).

## Précisions (relecture par un constructeur indépendant ; tous ces points sont **mes choix**)
- **Reste quand le quotient finit par 0** (ex. 504 ÷ 5 = 100 reste 4) : les chiffres abaissés restent des cases *données*, jamais saisies. Le nombre à diviser est affiché **sans zéros inutiles** (« 4 », pas « 004 ») ; quand les derniers chiffres du quotient sont des 0 saisis, le reste est donc simplement le dernier nombre affiché, sans case à remplir. `Grid.answer` porte quotient et reste calculés ; les tests recomposent q × b + r = a depuis ces valeurs, pas depuis des cases.
- **Potence dessinée au fur et à mesure** : les lignes produit/différence et les chiffres abaissés **n'apparaissent qu'au moment où l'élève y arrive**. Rien n'est pré-dessiné qui révélerait les 0 du quotient ou le nombre de chiffres d'un produit. Le quotient, lui, montre dès le départ le bon nombre de cases (voir plus haut). `Run` expose une notion de visibilité des cases ; la grille grandit vers le bas et la case active reste visible (défilement vertical). Le test de largeur 390 px se fait **sur l'état le plus rempli** du plus large exercice.
- **Zéro de liaison** (décidé après la revue de la tâche 2) : quand une différence vaut 0 et qu'un chiffre est abaissé ensuite (8 125 ÷ 4 → « 0 » puis « 1 » puis « 2 »), le « 0 » reste une case saisie, vérifiée comme les autres ; l'écran l'estompe une fois validé et suivi d'un chiffre abaissé. Le reste final se lit dans `grid.rest`, jamais dans la ligne.
- **Pas de fuite par la structure** : l'écran ne dessine que d'après `run.visible()` (cases et lignes) ; pour la division `run.active()` renvoie une vue neutre (`{ id, kind }`, sans `expected`, `alt` ni `after`).

## Contraintes
- JS vanilla sans build, aucune dépendance ; `node tests/run-all.js` doit finir par « Tout passe » ; version 3.41 (core.js ligne 4, sw.js ligne 1, tests/t2.js).
- Fonctions pures (`genOp`, `solve`, `createRun`) hors DOM avec `rng` injecté ; aucun nouveau script (on étend `calc.js` et `atelier.js`) pour ne pas toucher à la liste exacte de scripts vérifiée par t3.js.
- Tests : pour chaque palier, sur un millier d'exercices tirés, les propriétés du palier tiennent (nombre de chiffres, reste nul ou non, 0 intercalé…), `q × b + r = a` et `r < b`, la grille attendue recompose le quotient et le reste ; mutations sur les cases d'alt/diagnostic (comme t65) ; test d'écran (t67-style) sur 390 × 667 sans défilement horizontal pour le plus large exercice.
- Les opérations +, −, × ne changent pas (leurs tests restent verts, sans modification de leurs attentes).

## Laissé au constructeur
Format exact des identifiants de cases de la potence, décalages de colonnes, style du trait et de la mise en évidence, microcopie des nouveaux messages, ordre fin du focus clavier, animations, texte de la carte « Division ».
