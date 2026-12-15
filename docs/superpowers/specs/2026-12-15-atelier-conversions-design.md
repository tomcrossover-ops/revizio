# Atelier de conversions — design (2026-12-15)

## Intention
Tom (15/12) : « Un atelier sur les conversions serait cool », **avec le tableau** de conversion. L'élève pratique les conversions d'unités (longueurs, masses, capacités, durées, aires/volumes) du CM1 à la 5ᵉ en **plaçant les chiffres dans le tableau**, comme on le lui enseigne, au lieu de taper seulement un résultat. Même esprit que l'Atelier de calcul : exercices illimités, corrigé **calculé** par l'appli, correction par case, erreurs typiques nommées, paliers, maîtrise.

## Décisions de Tom
- Un atelier de conversions, **avec le tableau** (placer les chiffres colonne par colonne).
- Passe **avant** « Placer un point sur une droite » (3.44 = conversions, 3.45 = point sur une droite).
- Tous les paliers jouables (« essai libre » au-dessus du palier débloqué), comme les autres ateliers.

## Objectifs
1. Écran « Atelier de conversions » : une seule progression à paliers (comme une opération du calcul), séries de 5, 4 réussies pour monter.
2. Le **tableau** : une colonne par unité (km hm dam m dm cm mm ; t q mag kg hg dag g dg cg mg ; hL daL L dL cL mL) ; on place le nombre de départ, on lit dans l'unité d'arrivée.
3. Correction par case avec diagnostic nommé ; 2 essais par case ; au second échec la bonne valeur est montrée.
4. Chaque exercice terminé compte comme une question de quiz (XP, objectif du jour, série).
5. Corrigé calculé : nombres décimaux traités **en chaîne de chiffres** (jamais en flottants) ; zéro risque de corrigé faux.

## Non-objectifs / anti-objectifs
- Pas de conversions de devises, de vitesses (km/h ↔ m/s), de températures, de pourcentages ; pas de fractions ; pas de notation scientifique.
- Pas de chronomètre, pas de saisie manuscrite.
- Ne jamais afficher la bonne case avant l'essai ; l'unité d'arrivée n'est jamais une unité « devinable » par l'ordre des choix.
- Ne pas toucher à l'Atelier de calcul ni de géométrie, ni à leurs tests.

## Approches considérées
- A : réponse tapée seule — simple, mais ne fait pas travailler le tableau ni ne diagnostique le décalage de rang ; écarté (Tom veut le tableau).
- **B (retenue)** : tableau interactif (placer les chiffres, puis lire le résultat) pour les paliers à puissances de 10 ; durées en **calcul guidé** (pas de tableau).
- C : tableau en aide facultative au-dessus d'une réponse tapée — moins formateur ; écarté.

## Conception (mes choix, à ajuster)

### Paliers
- **P1 Longueurs, entiers** : m ↔ cm, km ↔ m, cm ↔ mm. Ex. 3 m = ? cm. Tableau d'au plus 4 colonnes utiles.
- **P2 Masses et capacités, entiers** : kg ↔ g, t ↔ kg, L ↔ cL, hL ↔ L, mL ↔ L.
- **P3 Décimaux et deux sens** : 2,35 km = ? m ; 450 cm = ? m ; 0,5 L = ? mL. Toutes grandeurs (longueur, masse, capacité).
- **P4 Durées (sans tableau)** : h ↔ min ↔ s ; « 2 h 15 min = ? min », « 135 min = ? h ? min ». Calcul guidé en étapes saisies (2 × 60 = ? puis + 15 = ?), diagnostics (utilise 100 au lieu de 60, oublie d'ajouter, inverse le sens).
- **P5 Aires et volumes** : tableau à 2 colonnes par unité (m² ↔ cm², ha ↔ m², L ↔ dm³, m³ ↔ L). Ex. 3 m² = ? cm².

### Le tableau (P1–P3, P5)
Étape 1 « Place le nombre » : chaque chiffre du nombre de départ est tapé dans la colonne qui convient (le chiffre des unités sous l'unité de départ ; la virgule se place à sa droite : on ne la tape pas, elle est montrée *après* l'étape). Case vide acceptée seulement pour une colonne hors du nombre. Étape 2 « Complète avec des zéros » jusqu'à l'unité d'arrivée. Étape 3 « Place la virgule » : choisir la frontière entre colonnes à droite de l'unité d'arrivée (toujours, même pour un résultat entier). Étape 4 « Lis le résultat » : taper les chiffres un par un, puis « Terminé » (pas de touche virgule). Un chiffre par colonne : un départ en km, hL ou t n'a qu'un chiffre entier. Chaque case est vérifiée dès qu'elle est remplie.
Diagnostics (messages nommés, sans donner la valeur) : chiffre dans la mauvaise colonne, décalage d'un rang (unité d'arrivée confondue avec la voisine), zéro oublié, virgule mal placée, nombre lu dans l'unité de départ, sens inversé (multiplié au lieu de diviser), confusion d'unité (m ↔ dm, g ↔ dag).

### Génération et lisibilité
`genConv(p, rng) → { p, kind, from:{value,unit}, to:{unit}, ... }` pur, `rng` injecté ; valeurs en chaîne décimale ; `solveConv(ex)` donne les cases attendues, l'ordre, la réponse. Repli déterministe par palier. Unités d'une même question toujours de la même famille ; jamais deux unités identiques ; écart de 1 à 3 rangs (P1–P2), jusqu'à 4 (P3), 5 chiffres au plus. Tableau lisible à 390 px sans défilement horizontal (colonnes ≥ 44 px ; P5 avec 2 sous-colonnes par unité : au plus 5 unités visibles, les colonnes inutiles masquées).

### Écran, état, intégration
Route `#/conv` et `#/conv/<p>` ; tuile « 📏 Atelier de conversions » sur l'accueil et bouton dans Réviser ; hub avec les 5 paliers (cliquables, « essai libre » au-dessus du palier débloqué), série n/5, « Maîtrisé ✔ ». État `db.activity.conv = { p, r (≤ 4), done, m }`, normalisation et fusion via les fonctions généralisées (`normSeries/mergeSeries`), sauvegarde sans `conv` valide. Une question terminée = `onQuizAnswered(ok)` + `markActivity()` (ok = aucune erreur). Mode concentré, accessibilité (`role=status`, focus, `prefers-reduced-motion`, contrastes) comme les autres ateliers.

### Lots
- **Lot 1 (3.44)** : P1–P3 (tableau, saisie, diagnostics, état, écran) ; tous les paliers visibles, P4 et P5 affichés « bientôt » ? → **non** : le hub n'affiche que les paliers disponibles.
- **Lot 2 (3.44.1 ou 3.45)** : P4 (durées guidées) et P5 (aires/volumes).
(Mon choix : P1–P3 d'abord, car P4 et P5 demandent des mécaniques différentes.)

## Ce qui reste au constructeur
Libellés exacts des messages, répartition des familles/unités par tirage, gabarit visuel du tableau (couleurs de colonnes, séparation avant/après la virgule), mise en page des durées.
