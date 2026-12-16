# Corrections après la revue finale (lot conversions 3.44)

Base : HEAD 021e4d8. I3 (zéros de tête) volontairement non traité : décision à Tom.

## B1 : zéros inutiles à la fin de la lecture
- Moteur (`conv.js`) : en phase Lire, un `0` tapé quand tous les chiffres du résultat sont déjà lus renvoie `{ status:'refused', code:'trailing-zero' }` : aucun `flag`, aucune erreur, aucun essai consommé, la case active reste la même. Un chiffre non nul en trop reste `too-many` (compté une fois). Message : « Ce chiffre est à la fin, après la virgule : il ne change pas le nombre, on ne l’écrit pas. Appuie sur Terminé. » (sans chiffre ni nombre en lettres ; le test « seul le message de virgule parle de virgule » admet maintenant ce second message). Contrat du run mis à jour dans l'en-tête.
- Écran (`convscreen.js`) : la virgule de lecture n'est dessinée qu'avec un chiffre décimal réellement tapé (jamais devant la case en attente vide), identique pour un résultat entier et un décimal (neutralité conservée). Consigne de l'étape 4 : « … sans zéros inutiles à la fin, puis touche Terminé. » (102 caractères, limite t88 de 105).
- Tests : t85 (dans `suite`, donc couverts par les mutants) 700 mm → dm, 30 cm → dm, 5000 m → km, 600 g → hg, 9000 g → kg, 800 cL → dL, 2000 mL → L, 45 dm → dam, 7500 g → kg : refus dédié deux fois de suite, aucune erreur, case active inchangée, Terminé donne ok et la bonne réponse, un 5 en trop reste compté ; 2 mutants ajoutés (zéro compté, refus qui consomme un essai) et le mutant « chiffre en trop » adapté. t87 : exercices à zéros inutiles tirés à l'écran (4), pas de virgule avant le chiffre décimal, message, aucune case ni erreur ajoutée, Terminé réussi compté une fois ; résultat décimal : virgule après le 1er chiffre décimal, une seule. Rouge vu avant les correctifs (code `too-many` rendu, virgule présente).

## I1 : la colonne du premier chiffre ne se devine plus par la position
- `CONV_PAD.left` passe de 1 à 3 (tout reste borné à 8 colonnes, colonnes de droite retirées d'abord) ; pour que la colonne de gauche ne reste pas sur-représentée (pas de place à gauche de l'unité de départ), `convDraw` écarte 50 % des tirages dont le 1er chiffre est en colonne 0 et 20 % de ceux en colonne 1.
- Mesures (20 000 tirages par palier, mêmes graines) : meilleure position constante depuis la gauche 65,5 % → 35,6 % (P1), 61,0 % → 29,9 % (P2), 39,5 % → 25,6 % (P3) ; depuis la droite 30,7 / 30,9 / 25,4 %. Le hasard pur reste ≤ 1/3.
- t85 : nouvelle sonde « aucune position constante (depuis la gauche ou la droite) ne gagne plus de 40 % » par palier (rouge vu à 65,5 % avant) ; mutant sur l'écart des tirages ; tests de forme adaptés (pad gauche jusqu'à 3, 4 refusé).

## I2 : étape 1 lisible dans le DOM
- `convTableHtml` : pendant l'étape 1, toutes les cellules du corps sont des `<span class="vcell vx" data-col aria-hidden>` identiques (plus de `<button data-id aria-label="Colonne …, vide">` pour les colonnes de placement).
- t87 : le détecteur compare la signature de chaque cellule du corps (balise, attributs, contenu) et refuse tout bouton, `data-id`, `data-st` ou libellé « vide/à remplir » ; deux injections de contrôle (cellule de placement redevenue bouton ; aria-hidden retiré) sont détectées. Rouge vu avant (60 états discernables).

## Vérifications
- t85, t87, t88 (captures visuelles : texte d'étape ≤ 2 lignes à 390 px, Terminé atteignable) verts ; suite complète : Tout passe (87 fichiers). Un premier passage avait montré un échec de t87 : la boucle de recherche d'un résultat décimal rechargeait la même route sans nouveau tirage ; corrigé (retour au hub entre deux tirages), 3 exécutions consécutives vertes.
