# Atelier de grammaire — lot 2 (Analyser P4–P5) — note de conception

Suite de `2026-12-19-atelier-grammaire-design.md` (lot 1, poussé en 3.47). Approuvé par Tom (« Go », 22/12/2026).

## But
Analyser P4 « nature d'un mot » et P5 « fonction d'un groupe », sur le moteur du lot 1 (phrases générées, annotations issues des gabarits, jamais d'analyse a posteriori).

## Palier 4 — nature
- Une phrase, un mot surligné, une étape : choisir la nature parmi des puces à ordre fixe : déterminant, nom, adjectif, verbe, pronom, adverbe, préposition.
- Phrases des paliers 1 à 3. Pièges : « le/la/les » pronom COD vs déterminant, « ne/pas » adverbes, participe d'un passé composé = verbe, adjectif attribut, « et » jamais ciblé (conjonction hors liste).
- Jamais ciblés : mots contractés (au, aux, du, des contractés), « et ».
- Question fixe : « Quelle est la nature du mot marqué ? » ; question propre au mot seulement après une erreur ou révélation.

## Palier 5 — fonction
- Un groupe surligné, choisir la fonction : sujet, COD, CC de lieu, CC de temps, attribut du sujet (« sujet » ajouté par choix du constructeur, pour que la cible ne soit pas toujours un complément).
- Le pronom COD (le/la/les) est un groupe COD. Messages de diagnostic : COD vs CC, attribut vs COD.
- Cible jamais ambiguë (pas de groupe pouvant être lu de deux fonctions).

## Reste inchangé
Une question = une phrase = une cible = une étape ; 2ᵉ échec = révélation ; « Signaler une erreur » ; anti-devinette ; second vérificateur indépendant ; aucune fuite de la réponse dans le DOM ; aucun clavier ; 320 px ; état `db.activity.gram` inchangé (maxP = 5 déjà) ; maîtrise `m` atteignable à P5 ; GRAM_LIVEP 3 → 5 ; version 3.48.

## Approches écartées
Gabarits dédiés P4/P5 (plus long, plus de risque) ; phrases écrites à la main (option 2, reportée par Tom).

## Hors périmètre
COI, compléments du nom comme fonction, Accorder (lot 3), durées. Pas de push sans « Pousse ».
