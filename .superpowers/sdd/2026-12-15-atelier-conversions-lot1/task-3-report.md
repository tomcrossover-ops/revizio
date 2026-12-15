# Rapport tâche 3 (lot 1) : écran de l'Atelier de conversions

Base 844c911, appli restée en 3.43 (version non touchée). Fichiers : `convscreen.js` (nouveau), `tests/t87.js` (nouveau), `conv.js` (+ `convShown`), `app.js`, `core.js` (commentaire), `styles.css`, `index.html`, `sw.js` (ASSETS), `tests/harness.js`, `tests/t3.js`, `tests/t86.js`.

## Méthode
- TDD : t87 écrit d'abord, lancé contre une coquille vide de `convscreen.js` (fonctions qui lèvent) : une trentaine d'échecs (routes, tuile, hub, tableau). t86 : les tests de `convShown` ajoutés avant la fonction (échec : « non implémenté »), puis implémentation.
- Mutation à la main sur `convscreen.js` (copie de travail) : fuite d'attribut, garde 450 ms retirée, garde anti-répétition retirée, `convFinish` double, écouteur non retiré, même faux chiffre répété, focus retiré, explication trop tôt, libellé « palier suivant » au plafond : tous tués. Un survivant sans conséquence (garde `convCur !== inst` du clic, redondante : l'ancien `root` n'est plus dans le DOM).
- t87 : 211 vérifications, ~20 s.

## Corrections demandées (notes du plan)
- t86 l.41 : `done === 15` exact. Commentaire de core.js (l.167-172) : cite conv.
- `convShown(st)` (conv.js, section État, pur) : p plafonné à `CONV_LIVEP`, `beyond`, série masquée si `beyond`, `mastered` (seulement p 5 + m). Ne réécrit jamais le p stocké. Tests dans t86 (p 4, p 5, p 5 + m, p 4 + m, arguments hostiles) et t87 (hub, tuile, rejeu d'un état p 5).

## Contrat de l'écran
- Routes : `#/conv` = hub ; `#/conv/<x>` : x doit être un seul chiffre 1..3 (`/^\d$/`), sinon `location.replace('#/conv')` (0, 4, 12, 1.5, -1, x, 1e1, 0x2, +2, 2.0, 02, vide, 2/1 testés). Mode concentré : `conv\/[1-3]$` (sans le flash des routes refusées). Zone `revise` : `conv` ajouté à la regex area.
- Tuile « 📏 Atelier de conversions » (sous-titre `convTileSub()` : « Commence ici », « Palier n » plafonné à 3, « Maîtrisé ✔ » seulement p 5 + m) et bouton dans Réviser.
- Hub : une carte, 3 paliers cliquables (`a.vpal` : courant / validé / essai libre / rejeu si `beyond`), série n/5 masquée si `beyond`, « Commencer » vers le palier affiché.
- Question : énoncé, étape, tableau (`#vtab`), lecture (`#vread`), message `role=status` (`#vmsg`), annonce permanente (`#vlive`), pavé 0-9 + Effacer + Terminé (sans virgule), bande de frontières (`#vfronts`, n+1 boutons ≥ 44 px, ordre fixe), récapitulatif des erreurs, « Un autre » / « Rejouer » / « Continuer au palier N » / « Retour à l'Atelier ».
- Le run n'est lu que par `layout`, `active()`, `state()` et les résultats de `type` ; l'écran n'appelle jamais `solveConv` ni ne lit `expected`/`alt` (test de source).
- Séries : « Palier 3 validé » au plafond (jamais « suivant »), mini-série locale (rejeu / essai libre), `convFinish` appelé une seule fois (`end`), garde anti-répétition d'énoncé (`convNextEx` : 20 tirages au plus, repli toléré).

## Choix et écarts à connaître
1. **Frontière = bande de boutons sous le tableau, pas des zones entre colonnes** : 9 boutons de 44 px centrés sur les frontières demandent 396 px ; l'écran en offre 358, et les boutons des bords sortiraient de la fenêtre ou se chevaucheraient. Chaque bouton affiche « unité , unité » (« dm , cm »), libellé accessible « Virgule entre la colonne dm et la colonne cm ». À 8 colonnes (9 boutons) la bande passe sur 2 lignes (à regarder en tâche 4).
2. **Première case active = colonne du chiffre de gauche** : c'est le contrat du run (placement de gauche à droite depuis le chiffre le plus fort). L'élève voit donc d'emblée dans quelle colonne tombe le premier chiffre. Le décalage d'unité reste à trouver pour la virgule et la lecture, mais « placer » se réduit à recopier le nombre puis des zéros. À décider avec Tom, pas un défaut d'écran.
3. La largeur du tableau ne donne pas la longueur du résultat de façon exploitable (test : pour chaque palier et chaque largeur de 3 à 7 colonnes, au moins 2 longueurs possibles, ex. 4 colonnes → 1 à 4 chiffres) ; elle la borne seulement (7 colonnes en P1 → 4 ou 5 chiffres).
4. Un faux chiffre répété (touche répétée, double-tap) ou une même mauvaise frontière ne consomme pas d'essai (message « déjà essayé »). Effacer vide l'affichage du faux chiffre mais ne rend pas l'essai.
5. Un chiffre en trop en lecture (`too-many`) ou Terminé trop tôt (`too-few`) est refusé sans consommer d'essai de case et compté une fois par code (contrat du run).
6. L'explication (`explain`) n'apparaît qu'après un second échec (message du moment + « À retenir » du récapitulatif) ; une 2ᵉ tentative réussie n'en affiche pas (différence voulue avec le géométrie, qui l'affiche dès une erreur).
7. La virgule du résultat peut tomber dans une colonne sans case (conversion vers une unité plus grande que la colonne du premier chiffre) : elle est dessinée dans cette colonne vide (trouvé par t87 : première version la perdait).
8. Garde 450 ms (contournée par `REVIZIO_NOGUARD`) sur les chiffres du pavé, la bande de frontières, « Un autre » / « Rejouer », réarmée à chaque changement d'étape et à la fin ; le clavier physique n'est pas gardé.
9. (corrigé au tour 2) le hash suit désormais « Continuer au palier N » via `history.replaceState`, sans nouveau rendu.

## Non vérifié
Rendu réel (390 px, 8 colonnes, bande de frontières sur 2 lignes, hauteur de la zone collante à 667 px, contrastes des 4 thèmes + système sombre) : tâche 4. CSS ajouté avant le bloc « Atelier de calcul » : 83,5 % de la feuille (t67 OK).


## Tour 2 (revue de la tâche 3 : I1, I2 variante E, I3, mineurs)
- **I1** : `.conv-run .padwrap { position: static; }` ; sonde Chromium `file://` (390x667 et 360x640, thèmes Système, Anime, Clair, paliers 1 à 3, cases actives après chaque révélation, `elementFromPoint`) : 0 case active masquée (sur ~40 mesures), `position` calculée `static`. Test t87 : texte CSS.
- **I3** : `html[data-theme] .vfront` (+ `:hover`, `.ko`) placé après les règles de thème : `text-transform: none`, `letter-spacing: 0`. Sonde : `text-transform` calculé `none` et `letter-spacing` normal en Système, Anime, Clair ; contraste de `.vfront.ko` (texte sur fond) 13,7:1 Système, 13,8:1 Anime ; la bande est une grille `repeat(var(--k),1fr)` (`convFrontCols` : 5, 6, 9 boutons sur 3 colonnes, sinon 4) : aucune ligne orpheline mesurée (4+3, 3+3, 3+3+3, 4+1 évité...), t87 vérifie 2 à 9 boutons.
- **I2, variante E** : nouvelle étape 0 « colonne du premier chiffre » (conv.js : phase `start`, `typeStart(i)`, `grid.start`, `active()` neutre, `start-unit` / `shift-column` ; **nouveau code `start-unit`** car le message `unit-confused` cite l'unité d'arrivée) ; tableau d'au moins 3 colonnes imposé (`CONV_MINCOLS`, remplissage `pad` à la génération) : chance mesurée sur 20 000 tirages par palier, pire cas 33,3 %, moyenne 21 à 23 % ; en-têtes boutons ≥ 44 px, ordre fixe, indiscernables, 2 essais, révélation, `role=status`, focus, flèches. Aucune colonne surlignée avant le choix ; la bonne reste surlignée ensuite. Contrat mis à jour (en-tête de conv.js et plan, Décisions étape 0). Message `comma` reformulé (ne donne plus la règle).
- **Mineurs** : Entrée ne termine plus la lecture (« Terminé » reste un bouton explicite) ; hash suivi après « Continuer » ; 1er message d'erreur de frontière dit ce que l'élève a fait ; hauteur du texte d'étape réservée (6,5 em, mesure : le haut du tableau reste à la même position entre étape 1 et 2).
- Non fait : variante B (lot 2) ; M1/M3/M7/M8 comme arbitrés en revue (M3 : `.vfront .c` en `var(--text)` fait).
- Tests : t85 (étape 0, chance, alt, mutants), t87 (solveAll avec l'action, aucune bonne colonne dans le DOM avant la fin, détecteurs de fuite sur les en-têtes, clavier, CSS).
- Inquiétudes : nouveaux tests CSS/clavier ajoutés avec le code (pas tous vus rouges un à un) ; en phase Frontière, le focus fait défiler la page de quelques dizaines de pixels sur petit écran (défilement, pas de saut de mise en page).
