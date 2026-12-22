# Atelier de grammaire — lot 3 (Accorder P1–P5) — note de conception

Suite de `2026-12-19-atelier-grammaire-design.md` (section Accorder, approuvée par Tom) ; lots 1 et 2 poussés (3.47, 3.48). « Lot 3 go ! » (Tom, 22/12/2026). Cette note précise les choix que la spec laissait au constructeur.

## But
Famille **Accorder** (`acc`) : l'élève complète la fin d'un mot dont l'accord dépend d'un autre mot de la phrase. Phrases générées par code depuis le lexique vérifié (option 1), comme Analyser.

## Interaction (deux étapes, une cible)
- Une phrase avec UN trou en fin de mot : « Les filles sont content__. » Le mot à compléter affiche son radical + « __ ».
- Étape 1 : toucher le mot qui commande l'accord (le **donneur**). Étape 2 : choisir la fin du mot parmi des puces à ordre FIXE, identiques à chaque question d'un palier ; la bonne puce est équilibrée.
- Question étape 1 fixe : « Quel mot commande l'accord du mot incomplet ? Touche-le. » Question étape 2 fixe : « Choisis la fin du mot. » Les messages propres à la phrase n'apparaissent qu'après une erreur.
- Une question = une phrase = un trou. Juste seulement sans erreur à aucune étape ; 2ᵉ échec PAR ÉTAPE = bonne réponse révélée + explication ; question terminée dans tous les cas.
- Aucun clavier ; l'écran ne lit jamais la solution (mêmes règles de non-fuite que le lot 2 : jamais code, ans, tgt, clé).

## Paliers
- **P1 groupe nominal** : trou sur l'adjectif (rien, e, s, es) ou sur un nom pluriel (s, x, aux) ; donneur = le nom (adjectif) ou le déterminant (nom pluriel : « Les chev__ » : le pluriel est porté par « les »). Puces : rien, e, s, es, x, aux.
- **P2 sujet-verbe adjacent**, présent, verbes du 1ᵉʳ groupe réguliers : puces e, es, ons, ez, ent ; donneur = le sujet (nom noyau ou pronom).
- **P3 sujet éloigné ou séparé** : complément du nom (« Les chiens de mon voisin aboi__ »), pronom COD ou « ne » intercalé, sujets coordonnés, adverbe ; mêmes puces que P2. Piège : le mot voisin du trou n'est pas le donneur.
- **P4 attribut du sujet** (verbe être) : « Les filles de ma voisine sont content__ » ; puces rien, e, s, es ; donneur = noyau du sujet.
- **P5 participe passé** : avec être (accord avec le sujet : puces é, ée, és, ées) et avec avoir (jamais d'accord, jamais de COD avant le verbe : bonne réponse « é »). Un bouton fixe « Aucun mot ne commande l'accord » est présent à CHAQUE question de P5 (donneur = « aucun » avec avoir) ; l'écran ne le présente jamais comme indice.

## Choix du constructeur (rulings)
- Radicaux et fins calculés explicitement depuis les formes du lexique (jamais de règle dans le lexique) ; seuls entrent les mots dont la forme = radical + une fin de la liste du palier.
- Verbes P2–P3 : 1ᵉʳ groupe dont les 6 formes du présent = radical + {e, es, e, ons, ez, ent} (donc pas manger/commencer/aller).
- Pas de « tout », « leur », accord avec COD antéposé, accord des adjectifs de couleur composés, pluriels exceptionnels hors liste, ni verbes pronominaux.
- Série 5, réussite 4, essai libre comptabilisé, `maxP = 5` : état `db.activity.gram.acc` déjà prévu depuis 3.47.
- Version 3.49 ; le hub montre deux familles (Analyser, Accorder) ; la tuile d'accueil résume les deux.

## Approches écartées
Saisie au clavier de la terminaison (interdit : aucun clavier) ; trou au milieu des mots ; phrases écrites à la main (option 2 reportée par Tom).

## Hors périmètre
Accords du participe avec COD antéposé, verbes des 2ᵉ et 3ᵉ groupes, conjugaison hors présent (sauf P5 passé composé), orthographe lexicale. Pas de push sans « Pousse ».
