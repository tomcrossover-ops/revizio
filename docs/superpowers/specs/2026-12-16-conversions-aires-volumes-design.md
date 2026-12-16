# Atelier de conversions, lot 2 : aires et volumes — design (2026-12-16)

## Intention
Tom (16/12) : « Conversions, lot 2 : durées, aires et volumes, avec le lien litre / décimètre cube », puis « pour l'instant pas besoin des durées ». Le lot 2 = **aires et volumes** dans le **même tableau** que le lot 1, avec le lien L ↔ dm³ (1 L = 1 dm³, 1 mL = 1 cm³). Les durées restent de côté (spec d'origine : `2026-12-15-atelier-conversions-design.md`). Tom a validé la proposition ci-dessous (« Go »).

## Objectifs
1. **P4 Aires** : m², dm², cm², mm², km², avec l'hectare (ha = hm²) et l'are (a = dam²) ; **P5 Volumes et capacités** : m³, dm³, cm³ et L, hL, daL, dL, cL, mL (1 L = 1 dm³, 1 mL = 1 cm³). « Maîtrisé ✔ » au palier 5 (CONV_MAXP = 5 déjà prévu).
2. Même contrat de run qu'au lot 1 (unités d'abord, frontière toujours demandée, lecture sans longueur publiée, refus des zéros inutiles, zéros de tête et de complément placés par l'élève), même écran, mêmes paliers jouables en essai libre, mêmes séries (5, 4 pour passer).
3. Le tableau découpe chaque unité de surface en **2 sous-colonnes** (dizaines, unités) et chaque unité de volume en **3** (centaines, dizaines, unités) : une sous-colonne vaut toujours 10 fois la suivante, donc le moteur reste inchangé dans son principe. Les capacités s'affichent **sous** les sous-colonnes du dm³ (hL, daL, L) et du cm³ (dL, cL, mL).
4. Erreurs typiques **nommées** : une seule colonne par unité au lieu de deux/trois (× 10 ou × 1000 au lieu de × 100/× 1000 000…), unité des aires prise comme celle des longueurs, 1 L = 1 m³, chiffre des unités posé dans la mauvaise sous-colonne.

## Non-objectifs / anti-objectifs
- Pas de durées ; pas de calcul d'aire ou de volume (formules) ; pas de conversions entre familles autres que L/dm³/cm³/mL (pas de masse d'eau).
- Aucune réponse devinable (colonne des unités fixée par l'énoncé, frontière ≥ 3 positions avec hasard ≤ 1/3, aucune longueur de résultat publiée, aucune fuite dans le DOM).
- L et dm³ occupent la même sous-colonne (de même mL et cm³) : une question « L → dm³ » n'a pas de colonne d'écart, elle n'est jamais posée.
- Aucun changement de comportement pour les paliers 1 à 3 ni pour les familles longueurs/masses/capacités du lot 1.

## Approches considérées (choisie : A)
- **A (retenue)** : étendre le tableau actuel (sous-colonnes) ; même moteur, même écran.
- B : second moteur pour les aires/volumes ; écarté (double le travail de test et de relecture).
- C : formules « × 100 » sans tableau ; écarté (contredit « avec le tableau »).

## Conception
- **Modèle de colonnes** (`conv.js`) : chaque famille est une liste de colonnes ordonnées de la plus grande à la plus petite ; une colonne porte son nom d'unité principal quand c'est une colonne des unités (`area` : km² … mm² chacune sur 2 sous-colonnes ; `volume` : m³, dm³, cm³ chacune sur 3) et, pour `volume`, des **noms d'unités de capacité** sur les sous-colonnes du dm³ (hL, daL, L) et du cm³ (dL, cL, mL). Une unité de départ/arrivée est toujours une colonne des unités ; une unité partageant la colonne d'une autre (L = dm³, mL = cm³) n'est pas utilisée avec elle (pas d'écart de colonnes). Le moteur lit le rang d'une unité = l'indice de SA colonne ; `ha` = colonne des unités de hm², `a` = colonne des unités de dam².
- **Énoncés** : P4 : écart de 1 à 3 unités de surface (donc 2 à 6 sous-colonnes) entre m², dm², cm², mm², dam²/a, hm²/ha, km² ; P5 : m³, dm³, cm³, L et leurs sous-multiples ; valeurs entières ou décimales, mêmes bornes de chiffres que le palier 3 (≤ 5 chiffres au résultat), fenêtre de 8 colonnes au plus avec 2 à 3 colonnes vides à gauche et jusqu'à 2 à droite ; palier ajoute les cas montants/décimaux (sens montant : résultat décimal). Les replis déterministes P4 et P5 sont écrits à la main et vérifiés.
- **Écran** (`convscreen.js`) : en-tête du tableau à deux niveaux (nom de l'unité sur ses sous-colonnes, puis d/u ou c/d/u), rangée supplémentaire des capacités pour P5, séparations visibles entre unités ; au plus 8 colonnes de 44 px à 390 px ; contrastes des 4 thèmes + Système ; la virgule de départ barrée une fois la nouvelle posée comme au lot 1.
- **État** : `db.activity.conv` inchangé ; `CONV_LIVEP` passe de 3 à 5 (le plafond du lot 1 se lève seul, `convShown` inchangé) ; tout palier 1-5 jouable ; un appareil 3.46 qui reçoit une sauvegarde au palier 4/5 la lit telle quelle, un appareil 3.45 (CONV_LIVEP = 3) la plafonne sans perdre p (comportement déjà prévu au lot 1 : à vérifier).
- **Hub** : libellés de palier P4 (« Aires : m², dm², cm², ha… ») et P5 (« Volumes et litres : m³, dm³, L… ») ; sous-titre et nom court inchangés.
- **Version** 3.46.

## Laissé au constructeur
Répartition exacte des unités par tirage, libellés d'erreur, gabarit visuel (couleurs, filets), replis, nombre exact de colonnes vides.
