# I3 : zéros de tête placés par l'élève (décision de Tom), version 3.44.1

Base : HEAD 10de7d4.

## Moteur (`conv.js`)
- `solveConv` : « Placer » commence à `min(left, rt)` : quand la colonne d'arrivée est à gauche du nombre de départ (2,6 m → km), les colonnes intermédiaires attendent `0` (zéros de tête, y compris le 0 avant la virgule). Cases ids `p0…` de gauche à droite, 2 essais, révélation, codes `zero-forgot` (0 oublié ou chiffre à la place d'un 0 selon la classification existante), `shift-column`, `wrong-digit`.
- Étape 1 : la colonne attendue est la colonne du premier chiffre du NOMBRE DE DÉPART (`left - lo`), plus la première case de « Placer » (qui peut maintenant être un 0 de tête, plus à gauche). Les ids, la frontière systématique, `intLen`, la lecture et le refus B1 des zéros inutiles à droite sont inchangés. Largeur : le tableau comptait déjà `[min(left, rt), max(right, rt)]` dans `baseCols ≤ 7` + extras, donc 8 colonnes au plus sans changement de `pad`.
- Concerne uniquement P3 (en P1/P2 le sens montant donne des multiples de 10^écart, sans zéro de tête) : mesuré, 0 énoncé P1/P2 et plus de 100 énoncés P3 sur l'échantillon de test.

## Écran (`convscreen.js`)
- Consigne de l'étape 2 : « Étape 2 sur 4 : place le nombre, un chiffre par colonne. Complète avec des 0, même à gauche. » (92 caractères, deux lignes à 390 px).
- Aucun autre changement de rendu : la première case active est simplement la colonne d'arrivée, à gauche de la colonne choisie (qui reste surlignée).

## Tests (rouge vu pour le moteur : TypeError / grille fausse avec l'ancien `conv.js`)
- t85 : référence indépendante `refOf` (placement depuis `min(left, rt)`), cases attendues et codes recalculés sur des centaines de tirages (échantillon P3 : zéros de tête dans plus de 100 énoncés), première case = colonne d'arrivée, première case non nulle = chiffre de tête du nombre, étape 1 = colonne du chiffre de départ, jamais un 0 de tête ; mutants mis à jour et 2 nouveaux (zéros de tête non demandés, étape 1 confondue avec la première case). Sondes de hasard inchangées : colonne de départ et frontière ≤ 1/3, positions ≤ 40 %.
- t87 : 4 énoncés à zéros de tête tirés à l'écran : première case active = arrivée, consigne, chiffre à la place d'un 0 (message sans chiffre, essai consommé), 0 accepté, exercice complet compté une fois, exercice tout juste réussi ; détecteur de fuite (cellules identiques à l'étape 1, aucune longueur publiée) toujours vert sur 48 exercices. Avec l'ancien `conv.js`, le test « au moins 3 énoncés à zéros de tête » échoue (0 trouvé). Les contrôles d'écran propres à I3 ont été écrits après le moteur : seul ce test a été vu rouge, pas chacun des autres.
- t88 : consigne ≤ 105 caractères, passe.
- Sonde Chromium (`file://`, 390×667, thème Système, 25 exercices P3, réponses fausses pour forcer révélations et messages longs) : « Terminé » toujours visible, aucun défilement horizontal, jusqu'à 8 colonnes.

## Version 3.44.1
`core.js` l.4, `sw.js` l.1 (le cache en dérive), `t2`, `t78`, `t79`, `t87`, `t88` ; t68 accepte déjà `3.44(.n)`.

## Suite complète
Tout passe (87 fichiers).
