# Atelier « Placer un point sur une droite » — design (2026-12-16)

## Intention
Tom veut que l'élève **place lui-même** un point sur une droite, une demi-droite ou un segment, pour maîtriser la notion « sur / hors de la demi-droite ou du segment » (réponse de Tom à ma question : c'est la notion qui compte, pas la précision). Aujourd'hui l'atelier de géométrie ne pose que « C appartient-il à [AB) ? » (oui/non) : l'élève ne place rien. Le repérage par coordonnées reste dans la famille `pts` (5ᵉ-4ᵉ, décision de Tom).

## Décisions de Tom
- Atelier **séparé**, en un lot propre, après les conversions.
- Notion centrale : sur / hors de la demi-droite ou du segment.
- Approche 1 validée : **droite à positions marquées** (l'élève touche un repère), quadrillage oblique en palier avancé ; pas de point glissé librement.

## Objectifs
1. Une 5ᵉ famille `pla` de l'Atelier de géométrie (**mon choix** : on réutilise hub, séries de 6, passage à 5/6, `figSvg`, `normGeo/mergeGeo`, `db.activity.geo.pla = {p,r,done,m}` ; une sauvegarde 3.44 reste valide, `GEO_FAMS` et le littéral de `normGeo` sont mis à jour, test t76 inclus).
2. Moteur pur (`geo.js`, `rng` injecté, arithmétique entière) : `genQ('pla', p, rng)` → figure + consigne + `mode: 'tap-point'` ; la validité d'un repère est **calculée** par appartenance (jamais écrite à la main) ; **tout repère valable est accepté** (plusieurs bonnes réponses possibles, sans ambiguïté sur chacune).
3. Messages d'erreur nommés : bon côté de la droite mais hors du segment, de l'autre côté de l'origine, sur l'extrémité alors qu'elle est exclue (le cas échéant), à côté du milieu d'un repère, hors de la droite ; solution montrée sur la figure après le second échec (un repère valable entouré).

## Non-objectifs / anti-goals
- Pas de glisser libre ni de tolérance « à l'œil » ; pas de tracé aux instruments ; pas de coordonnées (famille `pts`).
- Aucune réponse visible avant l'essai (DOM, `aria-label`, `data-*`, ordre des repères) : les repères valables et non valables sont rendus de façon identique ; le nombre de bonnes réponses n'est jamais publié.
- Pas de question à zone grise : un repère « presque sur » l'extrémité ou la frontière n'existe pas.

## Figure
Une droite (d) horizontale ou oblique avec A et B nommés et 8 à 10 repères régulièrement espacés (positions entières), certains hors de [AB]. L'élève touche un repère (≥ 44 px). Les repères ne sont ni numérotés ni colorés selon leur validité. Au palier 4 : quadrillage, droites obliques à nœuds entiers.

## Paliers (**mon choix**, à ajuster)
1. **Sur le segment** : « Place M sur [AB] », « Place M sur (d), hors de [AB] » ; extrémités A et B comptées dans [AB].
2. **Sur la demi-droite** : « Place M sur [AB) », « Place M sur (AB) mais pas sur [AB) », « place M sur [AB) mais pas sur [AB] » ; l'origine A est sur [AB).
3. **Milieu et symétrie** : « Place le milieu M de [AB] » (un seul repère valable : A et B à distance paire), « Place M tel que A soit le milieu de [MB] ».
4. **Deux contraintes sur une même droite** (version finale, tâche 2 ; l'intersection de deux droites est déjà dans `par` P3 : écart à signaler à Tom) : droite horizontale ou oblique à 5 à 7 repères, quatre points A, B, C, D ; « Place M sur [AB] et sur [CD]. » (intersection de deux segments) et « Place M sur la droite (AB), mais ni sur [AB] ni sur [CD]. » (complément de l'union), avec un diagnostic « une seule des deux contraintes respectée ». Réglages anti-devinette : « ni… ni » seulement avec 6 ou 7 repères et au moins autant de repères sans lettre non valables que de valables ; sondes (plafond 45 %) sur la position, les lettres (avec, sans, A ou B, C ou D).
   Palier 2, 4ᵉ gabarit borné : « Place M sur la demi-droite [AB) et sur la demi-droite [BA). » (valables : le segment [AB]) pour que la meilleure position constante reste sous 45 %.

Série de 6, 5 réussites du premier coup pour passer ; mêmes règles que les autres familles.

## Approches considérées (choisie : droite à positions marquées)
- **Repères sur la droite** (retenue) : correction exacte, simple à lire sur téléphone, convient au palier 1-3.
- Quadrillage seul : plus riche, mais chargé dès le palier 1 ; gardé pour le palier 4.
- Point glissé librement : écarté (zone grise, contraire à la règle « jamais ambigu »).

## Laissé au constructeur
Positions exactes des repères, taille de la figure à 390 px, textes des messages, tirage anti-répétition, test de lisibilité (pas deux repères confondus, étiquettes sans chevauchement), sondes statistiques (réponses non devinables par la position : ≤ 1/3 pour un tirage), tuile d'accueil/sous-titre inchangés (famille ajoutée au hub existant).
