# Problèmes de maths guidés — design (2026-12-10)

## Intention
Chantier 2 de la liste du 2 décembre (voir `2026-12-02-exercices-guides-design.md`) : faire *jouer* la démarche d'un problème (« que cherche-t-on ? quelles données ? quelle opération ? ») avant de calculer. L'élève bute moins sur le calcul que sur « quoi faire ». Même esprit que les guidés de français : correction immédiate par étape en apprentissage, réponse finale seule en bilan.

## Décisions de Tom (dans la conversation)
- Ordre : problèmes guidés → opérations posées → géométrie visuelle ; une conception par chantier. **Ce document ne couvre que les problèmes guidés.**
- Tranche de départ **CM2 + 6e** (le gabarit est validé sur deux niveaux, puis étendu). Design validé tel quel (« Oui »).

## Objectifs
1. 8 à 10 problèmes guidés par chapitre, niveaux de difficulté 1 à 3, énoncés neufs (jamais ceux des questions existantes du chapitre).
2. Chapitres cibles : CM2 « Les quatre opérations », « Fractions », « Nombres décimaux », « Proportionnalité », « Périmètres et aires », « Volumes, durées, grandeurs » ; 6e « Les quatre opérations », « Fractions », « Proportionnalité », « Périmètres et aires », « Volumes et durées ».
3. Étapes : 3 à 4, à choix — (1) ce qu'on cherche, (2) les données utiles (et celles en trop), (3) l'opération (distracteurs = opération voisine plausible, ex. × au lieu de ÷), (4) au besoin l'unité. Puis réponse finale saisie.
4. Le moteur `guide` est réutilisé tel quel pour l'affichage, les modes apprentissage/bilan, le plafond de 1 guide sur 3 questions et le diagnostic `stepErrors`.

## Non-objectifs / anti-objectifs
- Pas de figures ni de tableaux dessinés (chantier « géométrie visuelle »).
- Pas de saisie libre aux étapes, pas de générateur automatique d'énoncés.
- Un guide dont les étapes ou les choix contiennent le résultat final est un échec.
- Pas de relecture humaine promise : contenu écrit par IA, à dire clairement (changelog), jamais dans l'interface.
- Les guides de français et leur comparaison stricte ne changent pas.

## Approches considérées
- **A (retenue)** : problèmes écrits à la main par IA, sur le moteur `guide` existant, avec un mode de comparaison numérique et un validateur renforcé.
- B : générateur de problèmes à gabarits (nombres tirés au hasard, résultat toujours juste) — zéro erreur de calcul, mais énoncés répétitifs et gros chantier ; reporté.
- C : étapes ajoutées aux `calcul`/`qcm` existants — mal adapté (ce ne sont pas des problèmes) ; écarté.

## Conception

### Le seul changement de moteur : réponse finale numérique
`sameGuide` (exercise.js) compare strictement des chaînes ; inadapté à « 140 », « 140 € », « 1,5 » vs « 1.5 ». Règle ajoutée (**mon choix**) : un guide est *numérique* si `answer` est un nombre seul (chiffres, espaces, une virgule ou un point, signe éventuel). Dans ce cas la réponse saisie est acceptée si le **premier nombre** qu'elle contient (espaces et séparateur de milliers ignorés, virgule = point) vaut `answer` à 1e‑9 près, quelle que soit l'unité écrite après (« 140 », « 140 € », « 140 euros »). Les unités chiffrées collées (« cm2 ») ne sont pas supportées : les réponses finales s'écrivent sans exposant et l'énoncé donne l'unité demandée (« en euros », « en cm² » → l'élève tape le nombre). Les guides de français (réponse non numérique) gardent la comparaison stricte actuelle, y compris leurs tests (t46).

### Données
Mêmes champs que les guides existants (`type:'guide'`, `q`, `steps` 2–5, `answer`, `accept`, `explanation`, `skill`, `pitfall`, `level`), `answer` = un nombre en chiffres (ex. « 12,5 »). `accept` facultatif (autre écriture du même nombre). Pas de nouveau champ.

### Validation (contrôle générique des guides des packs, étendu)
- Structure et longueurs comme pour le français.
- Le résultat final (formes « 12,5 » et « 12.5 », mot entier) est absent de `q`, des `ask` et des choix d'étapes ; toléré dans `why` et `explanation` (affichés après correction).
- Pas de doublon d'énoncé dans le chapitre (`normText(q)`), distracteurs distincts, `answer` d'étape dans les bornes.
- **Recalcul** : chaque item porte, dans le fichier source d'écriture, une expression de contrôle (ex. `36*4`) évaluée par le script de build/test et comparée à `answer` ; un écart fait échouer. L'expression n'est pas embarquée dans l'appli.

### Contenu et livraison
- Écrit par lots d'agents par niveau, **seconde passe indépendante** qui résout chaque problème sans voir la réponse, puis compare ; le bouton « Signaler une erreur » reste le filet.
- Livré comme les guides de français : lots `format:'revizio-guides'` (un fichier par niveau, sujet `maths`) listés dans `packs/corrections.json`, pour les chapitres déjà installés ; pour les nouveaux imports, mêmes guides compilés dans les packs si la chaîne de build le permet (sinon le lot s'applique au premier import). Ajout seulement des guides absents, jamais d'écrasement.
- Version 3.39.

## Dosage
Inchangé : au plus 1 guide sur 3 questions dans une série.

## Contraintes
- Appli vanilla JS sans build ; `node tests/run-all.js` doit finir par « Tout passe ».
- Contenu sans mention d'IA dans l'interface ; accents/ponctuation français ; nombres à virgule.

## Laissé au constructeur
Répartition exacte des problèmes par chapitre et par niveau de difficulté ; choix des contextes (courses, recettes, trajets…) ; libellé des étapes dans les limites de longueur.
