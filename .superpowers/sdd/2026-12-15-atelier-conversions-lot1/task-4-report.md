# Rapport tâche 4 (lot 1) : version 3.44, contrôle visuel et accessibilité

Base 4927312 (appli en 3.43). Aucun sous-agent, aucun serveur HTTP, rien de poussé. `conv.js` non touché (aucun défaut de moteur constaté).

## État réel au départ
Suite complète lancée sur une extraction propre de 4927312 (avant toute modification) : « Tout passe (86 fichiers) ». Le dernier correctif de t85 n'a donc cassé aucun test.

## Version 3.44
`core.js` l.4, `sw.js` l.1, `tests/t2.js`, motif de `t68`, `t73` (3.41 à 3.44), `t78`, `t79`, `t87` (« version intacte » devient « version 3.44 : app et sw »). Les autres occurrences de « 3.43 » (t82, t83, t84, styles.css) ne sont que des commentaires datés des lots précédents : laissées.

## Captures (file://, Chromium, 390×667, dsf 1)
Dossier : /tmp/claude-0/-home-claude/9f31e48c-3335-5016-ba53-b25dd9d4bbc6/scratchpad/shots-conv/ ; script hors dépôt : scratchpad/convshots.js.
5 contextes (parchemin-clair, parchemin-sombre, anime, systeme, systeme-sombre = Système avec prefers-color-scheme: dark) × hub (+ pleine page) + 6 variantes (L1 longueur courte, L1w 7 colonnes, M2w masses 8 colonnes, C2 capacité, D3 décimal, D3w décimal 8 colonnes) × 2 parcours (a : mauvaise colonne, case fausse, case révélée, frontière fausse, lecture fausse, fin et récapitulatif ; b : tout faux deux fois, solution révélée jusqu'au récapitulatif) + récapitulatif de série (palier débloqué), hub en essai libre et début d'un essai libre P3. Le script relève à chaque capture : défilement horizontal, case active masquée ou sous le pli, bas de « Terminé », hauteur du titre et du texte d'étape, texte rogné.
Vues avec Read (échantillon sur tous les types d'écran et les 5 contextes) : hub (parchemin sombre, Système), étape 1 à 8 colonnes (parchemin clair, Anime, Système), colonne fausse (Système, Système sombre), placer + révélation (parchemin clair, Anime), frontière à 9 boutons (parchemin clair, Système, parchemin sombre), frontière fausse, lire (parchemin clair, Système sombre), fin et récapitulatif (parchemin clair, Anime, parchemin sombre), série réussie (Anime), hub en essai libre (Système sombre), pire cas révélé à 7 cases (Anime).

## Défauts vus et corrigés
1. **Pavé masqué à 667 px** : « Terminé » à 692-697 px dès l'étape Lire (bas du pavé coupé), jusqu'à 790 px avec un message de révélation. Cause : texte d'étape à hauteur réservée de 6,5 em (4 lignes, 40 px perdus) + titre sur 2 lignes. Corrections : texte d'étape raccourci (étapes 1, 2 et 4, 2 lignes à 390 px) et hauteur réservée à 2,8 em ; touches du pavé à 44 px (minimum tactile) avec écart de 5 px ; marges de la zone d'actions réduites ; message d'erreur compact (0,85 rem). Mesuré : « Terminé » à 610-643 px dans tous les parcours normaux (5 contextes).
2. **Pire cas (second échec en lecture : diagnostic + « bonne valeur affichée » + explication, 6 lignes)** : « Terminé » encore à 680-715 px. Le message garde l'explication (contrat de t87). L'écran défile juste ce qu'il faut pour ramener « Terminé » à l'écran (`scrollBy`, 40 px au plus) ; case active et tableau restent visibles (mesuré : bas de la case active à 333 px, « Terminé » à 659 px, seul le titre passe sous la barre du haut).
3. **Titre sur 2 lignes** en Anime (italique épais) et Système (capitales espacées) : « Conversions · palier n » (comme la géométrie au lot 2) : corps réduit, une ligne mesurée dans les 5 contextes.
4. **Contrastes < 3:1** (vus par t88, avant correction) : contour de la case active, des frontières, virgule du résultat et contour du palier courant en `--primary` : 2,82:1 en parchemin sombre, 2,80:1 en Anime ; contour du palier validé 2,96:1 en Anime. Passés en `--link` (comme la géométrie) et, pour le palier validé, en mélange `--ok` 70 % / texte.
5. **En-têtes à toucher (étape 1)** identiques à de simples titres : ajout d'une barre épaisse inférieure en `--link` (reconnaissable sans la couleur).

## Vérifié sans correction
Aucun défilement horizontal (scrollWidth = clientWidth sur toutes les captures) ; tableau à 8 colonnes de 44 px dans 358 px : unités « mag », « dag » lisibles, aucun texte rogné ; bande de frontières de 9 boutons sur 3 colonnes (jamais de ligne orpheline), 5 à 8 sur 3 à 4 ; colonnes vides et virgules (départ en gris, résultat en accent avec filet de 3 px) lisibles ; états distincts sans la couleur : ✓ juste, ✗ faux, ! révélé, contour épais actif, tirets (révélé en lecture, frontière essayée), barré (colonne essayée) ; lecture à 7 cases + virgule sur 1 ligne ; récapitulatif complet sans chevauchement ; confettis sans masquer le contenu.

## Tests
- `tests/t88.js` (nouveau, 90+ contrôles) : version 3.44 ; CSS de mise en page (grille minmax(0,1fr), 8 × 44 ≤ 358 < 9 × 44, bande de frontières, cases de lecture, titres, hauteur d'étape, pavé, message) ; 9 000 énoncés tirés (3 à 8 colonnes, n + 1 frontières, lecture ≤ 7 chiffres) ; textes d'étape ≤ 105 caractères ; marques ✓ ✗ ! dans le DOM ; défilement vers « Terminé » (mesures simulées) ; contrastes (texte 4,5:1, graphique 3:1) des états dans parchemin clair, sombre, Anime, Système, et contre-épreuve Système en mode sombre.
- Vu rouge avant les corrections (styles.css et convscreen.js de 4927312 remis) : 7 échecs de mise en page + contrastes < 3:1 vus au premier passage ; test de défilement rouge sans le correctif (mutant). Vert après.
- t87 : seule attente modifiée (hauteur d'étape 2,8 em, version).
- t67 : bloc « Atelier de conversions » avant « Atelier de calcul » (au-delà de 80 %) : vérifié dans t88 et t67.

## Suite complète
Deux exécutions consécutives de `node tests/run-all.js` : « Tout passe (87 fichiers) » chacune (première tentative écartée : t68 et t73 échouaient, mes substitutions de version étaient incomplètes ; corrigées puis relancé deux fois). Après la dernière correction de code, aucune autre modification.

## Inquiétudes / limites
- Pire cas (double révélation en lecture) : un défilement automatique de moins de 50 px ramène « Terminé » ; sans lui le bouton serait sous le pli de 13 à 48 px.
- Les textes d'étape tiennent sur 2 lignes à 390 px ; à 320 px ils passeront sur 3 (le tableau descend de 20 px, pas de chevauchement).
- La barre de titre sticky de l'app recouvre le titre de la question après le défilement automatique (sans conséquence : le titre est répété par la consigne).
- Système en capitales : l'unité des frontières reste en minuscules (neutralisé en tâche 3), vérifié sur capture.
