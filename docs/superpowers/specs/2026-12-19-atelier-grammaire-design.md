# Atelier de grammaire — design (2026-12-19)

## Intention
Tom (parent) veut compléter les ateliers de calcul, géométrie et conversions par deux ateliers de **français** pour la 6e : **analyser la phrase** et **accorder**. Même principe que les autres ateliers : l'élève agit sur la phrase (toucher, choisir), les exercices sont **générés par code** (jamais deux fois la même phrase, pas d'appel IA, hors ligne, zéro jeton), avec paliers, séries et essai libre. Ils prolongent les exercices guidés (sujet → verbe → terminaison) par de la répétition illimitée de la méthode. Critère de succès de Tom : « l'élève révise tous les jours sans qu'on le lui demande » ; et « la répétition des méthodes est essentielle ».

## Décisions de Tom (conversation)
- Retenu dans ma liste d'idées : n° 5 (analyse de phrase) et n° 6 (accords) « pour changer » (français plutôt que maths).
- **Phrases générées par code à partir d'un lexique vérifié** (option 1). L'option 2 (phrases naturelles écrites à la main, ≈ 300, avec analyse) est reportée : « on verra plus tard ». La conception ne doit pas l'empêcher (voir « Source de phrases »).

## Objectifs
1. Un « Atelier de grammaire » (tuile d'accueil, route `#/gram`, une famille par mode : **Analyser** `ana`, **Accorder** `acc`), 5 paliers par famille, séries de 5 (réussite à 4), essai libre comptabilisé (comportement 3.44.3), état `db.activity.gram[fam] = {p,r,done,m?,t?}` via `normSeries/mergeSeries`.
2. Accords toujours justes, phrases illimitées, analyse de chaque mot connue par construction.
3. L'élève ne peut pas deviner la réponse par la forme de la phrase (position du verbe, longueur, première lettre…) : mêmes garde-fous que les autres ateliers (échantillonnage par rejet, sondes en test).
4. Chaque erreur a un diagnostic (code + message) qui dit **où** et **pourquoi**, avec la question à se poser (« Qui est-ce qui … ? »).

## Non-objectifs / anti-objectifs
- Pas de saisie au clavier : tout est bouton (le clavier du téléphone ne s'ouvre jamais).
- Pas d'IA, pas de clé API, pas d'écriture libre corrigée.
- Pas d'homophones (a/à, ces/ses…) : couverts par les guidés.
- Pas de subjonctif, conditionnel, passé simple ; temps limités à présent, imparfait, futur, passé composé.
- Un mot ambigu (homographe nom/verbe : « ferme », « couvent », « porte »…) n'entre jamais au lexique ; une phrase à analyse discutable est un échec (pire qu'une phrase drôle).
- L'écran ne lit jamais la solution (comme conv/geo : il ne voit que ce que le run publie).
- Ne change pas les autres ateliers ; seule la tuile d'accueil et le mode « concentré » d'app.js sont étendus.

## Approches considérées
- **A (retenue)** : générateur à gabarits + lexique typé, annotation par construction. Accords exacts, illimité ; phrases parfois un peu plates.
- B : banque de ≈ 300 phrases écrites à la main et annotées. Plus naturelles mais finies, à relire une par une ; reportée (option 2 de Tom).
- C : IA à la volée. Écartée (jetons, fautes possibles, clé requise).
Source abstraite : le moteur expose `genSentence(fam, p, rng, avoid)` qui renvoie une phrase annotée ; une banque manuscrite future renverrait la même forme (**mon choix**).

## Conception

### Fichiers (**mon choix**, découpe comme geo/conv)
- `gramlex.js` : lexique (données pures).
- `gram.js` : moteur (gabarits, assemblage, annotation, run, diagnostics, séries). Aucune dépendance au DOM.
- `gramscreen.js` : hub des paliers, question, récapitulatif.
- `app.js` : route, tuile (icône 🔤, à vérifier hors conflit avec 🧮 📐 📏 🎯 🔘), mode concentré ; `core.js` : `gram` dans `db.activity`, version ; `sw.js` : cache.

### Lexique (`gramlex.js`) — tout est écrit en toutes lettres, rien de calculé
- Noms : `{ sg, pl, genre, classe (humain|animal|chose), thèmes[] }` ; pluriels et féminins **explicites** (pas de règle : « chevaux », « travaux »).
- Adjectifs : formes `ms, fs, mp, fp` explicites, position (avant/après le nom).
- Verbes : infinitif, groupe, auxiliaire du passé composé, participe passé `ms/fs/mp/fp`, tables complètes des 6 personnes (présent, imparfait, futur), contraintes de sujet (classes admises) et de complément (classes admises, transitif/intransitif, attributif).
- Déterminants, pronoms sujets, prépositions, adverbes, compléments circonstanciels (lieu, temps) en blocs prêts (« dans la cour », « hier »).
- Thèmes (école, maison, animaux, sport, nature…) : une phrase tire ses mots dans un même thème pour rester plausible. Mots d'un niveau lisible en 6e uniquement.
- Validateur de lexique (test) : toutes les formes présentes, aucun doublon, aucun homographe interdit, accent et traits d'union, élisions possibles testées.

### Assemblage
Un seul assembleur gère élisions et contractions (le/la → l′, de → d′, à + le → au, de + les → des, ce → cet) et l'apostrophe typographique. Sortie : liste de **mots** `{w, nature, fn?, groupe?, accord?}` + liste de **groupes** (sujet, verbe, COD, CC…). Les annotations viennent du gabarit, jamais d'une analyse a posteriori.

### Interaction
- Phrase affichée en mots-boutons (zone ≥ 44 px, retours à la ligne propres, lisible à 320 px).
- **Analyser** :
  - P1 toucher le verbe (présent, une proposition) ; P2 sujet (groupe de mots à toucher, puis « Valider » ; pronom sujet inclus) ; P3 sujet long / éloigné / inversé / avec complément du nom, pronoms intercalés ; P4 nature des mots (déterminant, nom, adjectif, verbe, pronom, adverbe, préposition) mot par mot ; P5 fonctions (COD, CC de lieu/temps, attribut du sujet) en touchant le groupe puis en choisissant la fonction.
  - Passé composé à partir de P3 : le verbe est formé de deux mots (auxiliaire + participe) à toucher tous deux.
- **Accorder** : phrase avec un trou terminal « content__ ». Étape 1 : toucher le mot qui commande l'accord (donneur). Étape 2 : choisir la terminaison (mêmes puces à chaque question d'un palier, ordre fixe, bonne réponse équilibrée). Un trou à plusieurs endroits n'apparaît pas avant le palier 3 (un seul à la fois).
  - P1 groupe nominal (déterminant, nom, adjectif, féminin, pluriels -s/-x/-aux) ; P2 sujet-verbe adjacent (présent) ; P3 sujet éloigné ou séparé (« Les chiens de mon voisin aboi__ », pronom COD intercalé) ; P4 attribut du sujet (« Les filles sont content__ ») ; P5 participe passé avec être et passé composé.
- Une erreur : diagnostic immédiat (code `gram-*`), deuxième échec = bonne réponse révélée avec explication, on continue (comportement existant). Palier réussi : série entière réussie.

### Diagnostics (exemples de codes, liste exacte au plan)
`verb-is-noun`, `verb-aux-only`, `subj-missing-head`, `subj-includes-verb-cplt`, `subj-is-first-word`(piège), `acc-wrong-giver`, `acc-neighbour-trap` (accord avec le mot voisin), `acc-plural-forgot`, `acc-feminine-forgot`, `nat-det-vs-pron`, `fn-cod-vs-cc`… Chaque code a un message avec la question à se poser.

### Anti-devinette
Rejet d'échantillons : le verbe n'est pas toujours le 2ᵉ mot, le sujet n'est pas toujours le premier groupe, la longueur de la phrase ne trahit pas le palier, la bonne terminaison ne dépend pas de la lettre finale du mot voisin seule. Sondes en test (stratégie naïve ≤ ≈ 45 % de réussite par gabarit, comme pla). Anti-répétition : `avoid` (clé de la question précédente) et jamais deux fois le même gabarit + lexique à la suite.

### Tests
Moteur : générer des milliers de phrases par palier, vérifier par un **second vérificateur indépendant** (écrit séparément, règles simples) l'accord et la cohérence des annotations ; lexique validé ; assembleur (élisions) ; diagnostics ; séries / essai libre (comportement de conversions) ; écran (aucun clavier, aucune fuite de la réponse dans le DOM, accessibilité, 320 px). Suite complète `node tests/run-all.js` doit finir par « Tout passe ».

## Livraison par lots (**mon choix**, ordre = ordre de Tom, et Accorder a besoin de « sujet »)
1. **Lot 1** : lexique, moteur, écran, tuile + **Analyser P1–P3** (verbe, sujet, sujet difficile). Poussé quand Tom le demande.
2. **Lot 2** : Analyser P4–P5 (nature, fonctions).
3. **Lot 3** : **Accorder** P1–P5.
Contenu du lexique relu par une seconde passe indépendante avant livraison (comme les guidés).

## Contraintes
Vanilla JS sans build ; version 3.47 au lot 1 ; CSS nouveau avant le bloc « Atelier de calcul » (t67) ; nouvelles versions attendues dans t2, t68, t73/t78/t79/t84/t87/t88 ; suite ≈ 10 min.

## Précisions (mes choix après relecture du constructeur)
- **Une question = une phrase = une cible** : Analyser P1–P3 une cible (verbe ou sujet) ; P4 un seul mot surligné dont on donne la nature ; P5 un seul groupe surligné dont on donne la fonction ; Accorder un seul trou (donneur puis terminaison).
- **Compte dans la série** : question juste = aucune erreur à aucune étape. Le « deuxième échec = révélation » s'applique **par étape**. Une erreur à l'étape 1 compte comme question ratée (diagnostic affiché, on continue à l'étape 2).
- **Sujet** : le groupe sujet complet **inclut** son complément du nom (« Les chiens de mon voisin »). `subj-includes-verb-cplt` = le sujet englobe un complément du verbe (CC, COD). `subj-missing-head` = oublie le nom noyau. Sujets coordonnés (« Léa et Tom ») admis dès P3, le groupe sujet comprend alors les deux noms et « et ».
- **État** : `normSeries` avec `maxP = 5` dès la 3.47, pour `ana` et `acc` (pas de perte de progression au lot suivant). En lot 1 le hub montre P4–P5 « bientôt » (non jouables) ; `acc` n'apparaît dans l'interface qu'au lot 3 ; la maîtrise `m` n'est donc atteignable qu'au palier 5.
- **Seconde passe du lexique** : passe automatisée indépendante (agent distinct de l'auteur) avant livraison ; Tom n'a pas à relire le lexique ; le bouton « Signaler une erreur » reste le filet.

## Reste au constructeur
Liste finale des mots du lexique (≈ 150 noms, 60 adjectifs, 40 verbes pour commencer), gabarits exacts par palier, messages, mise en page des phrases longues à 320 px, icône.
