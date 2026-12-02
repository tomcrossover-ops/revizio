# Exercices guidés — design (2026-12-02)

## Intention
Tom (parent de l'élève) constate que l'appli fait reconnaître, pas pratiquer : « il doit comprendre quelles questions se poser pour trouver l'orthographe correcte ». Un exercice guidé fait parcourir à l'élève la démarche (sujet → personne → temps → terminaison → écriture) et lui dit **où** il s'est trompé. Dans le même esprit que la « méthode d'abord » (v3.23+) et les indices (v3.29+), mais ici la démarche est *jouée*, pas seulement lue.

## Décisions de Tom (dans la conversation)
- Approche **A** : un nouveau type d'exercice « guidé », écrit chapitre par chapitre.
- **Apprentissage** : correction immédiate à chaque étape.
- **Bilan d'évaluation des acquis** : l'élève réfléchit seul (pas d'étapes), seule la réponse finale est demandée ; les étapes ne s'affichent qu'à la correction.
- Ordre des chantiers proposé et non contesté : (1) guidés en français, (2) problèmes de maths guidés (même moteur), (3) opérations posées en colonnes, (4) géométrie visuelle. **Ce document ne couvre que le chantier 1** ; les trois autres feront chacun leur conception.

## Objectifs
1. Un type `guide` : 2 à 5 étapes à choix, puis une réponse finale écrite.
2. Correction immédiate par étape en apprentissage, avec le « pourquoi » ; en bilan, réponse finale seule.
3. Le diagnostic « où ça a coincé » (étape fautive) est visible de l'élève.
4. Contenu français CM1→3e sur la conjugaison, les accords et les homophones (≈ 25 chapitres, 10 à 15 exercices guidés par chapitre).
5. Le moteur est réutilisable tel quel pour les problèmes de maths (chantier 2).

## Non-objectifs / anti-objectifs
- Pas de générateur automatique de conjugaison (approche B écartée pour l'instant, extension possible).
- Pas de saisie libre aux étapes intermédiaires : choix à toucher uniquement (mobile, correction fiable).
- Un exercice guidé qui donne la réponse finale dans ses étapes est un échec (même règle que les indices).
- Pas de relecture humaine promise : contenu écrit par IA, à dire clairement.
- Ne pas changer la notation existante des autres types.

## Approches considérées
- **A (retenue)** : nouveau type `guide` écrit à la main (par IA), validé par script.
- B : générateur de conjugaison depuis des tables vérifiées — zéro faute mais limité à la conjugaison ; reporté.
- C : étapes ajoutées aux 615 questions « trous » existantes — peu de contenu neuf mais mal adapté ; écarté.

## Conception

### Données (core.js `normQuestions`)
```
{ type:'guide', q:'« Les enfants ___ (jouer) dans la cour hier. »',
  steps:[ {ask:'Quel est le sujet ?', choices:['Les enfants','la cour','hier'], answer:0, why:'C\'est qui fait l\'action ?'}, … ],   // 2 à 5 étapes, 2 à 5 choix
  answer:'jouaient', accept:[], explanation:'…', skill, pitfall, level }
```
- `ask` ≤ 90 car., `why` ≤ 140, chaque choix ≤ 40.
- Rejeté (null) si moins de 2 étapes, un `answer` d'étape hors bornes, ou pas de réponse finale.
- Dédoublonnage : comme les autres types, deux questions d'un même chapitre ne peuvent pas avoir le même énoncé (`normText(q)`). Un guide doit donc avoir une **phrase neuve**, jamais l'énoncé d'une question existante : le validateur le contrôle contre toutes les questions du chapitre. (`questionKey` actuel = tout l'objet moins quelques champs méta ; les guides s'y plient sans changement.)
- `hint`/`hint2` ne s'appliquent pas aux guidés (les étapes en tiennent lieu).

### Écran (exercise.js `renderExercise`)
- `opts.mode` : `'bilan'` seulement pour le « Bilan de compétence » complet (app.js, `!mini && !mode`) ; tout le reste (Entraînement, séance, mini-quiz, quiz ciblé, questions ratées) = apprentissage — **mon choix** (à ajuster).
- Apprentissage : étape par étape ; une étape fausse affiche `why` et la bonne réponse, puis on continue ; l'étape finale est une saisie comme `trous`/`short` (réutiliser le code de vérification existant, mêmes `accept`, mêmes tentatives).
- Bilan : seule la saisie finale ; à la correction, les étapes sont montrées avec la bonne option cochée.
- Résultat : `done(ok, {tries, stepErrors:[indices]})`. **Décision de Tom (option 2) : `ok` = réponse finale juste du premier coup, dans les deux modes** (cohérent avec `tries === 1` des autres types, scores comparables). Les étapes fausses ne changent pas la note : elles servent uniquement au diagnostic affiché (« tu as buté sur le temps »).
- Les étapes fautives (`stepErrors`) alimentent le message « Erreur fréquente » existant (`pitfall`) et le bilan par compétence (`skill`) sans autre changement.

### Contenu et validation (packsrc)
- Écrit par lots d'agents (comme les indices) dans `overrides/guides-<niveau>-francais.json`, compilé par `build.js` **deux fois** : (a) dans les packs, pour les nouveaux imports ; (b) dans de nouveaux lots `format:'revizio-guides'` de `corrections.json` (appliqués une fois, suivis comme `hintsDone`), pour les chapitres déjà installés sur l'appareil de l'élève. Les lots ajoutent seulement les guides absents (clé = énoncé normalisé), sans jamais écraser ni supprimer. **Mon choix.**
- Vérification : après l'écriture, une **seconde passe indépendante** relit chaque guide (justesse de la conjugaison/de l'accord, étape cohérente, fuite) avant livraison ; le bouton « Signaler une erreur » existant sert de filet. Pas de mention « écrit par IA » dans l'interface (hors changelog). **Mon choix.**
- Validateur : structure, longueurs, `answer` finale **absente** des `ask`/choix d'étapes (mots entiers, normText), pas de doublon d'énoncé, étapes d'un même exercice avec choix distincts.
- Chapitres cibles : conjugaison (présent, imparfait, futur, passé simple, passé composé, plus-que-parfait, subjonctif), accords (groupe nominal, participes passés, accords complexes), homophones, sujet/verbe.

## Dosage dans les séries
Un guide prend plus de temps qu'un trou. Plafond : **au plus 1 guide sur 3 questions** dans une série (entraînement de 8, bilan de 15, séance), le reste complété comme aujourd'hui. Un guide peut donc apparaître en bilan, en mode « réponse finale seule ». **Mon choix.**

## Contraintes
Pas de build, JS vanilla ; SW VERSION = APP_VERSION (3.33) ; `node tests/run-all.js` « Tout passe » avant tout commit ; tests jsdom pour le type `guide` (étape fausse → why + correct, mode bilan sans étapes, résultat `stepErrors`, `normQuestions` rejette les formes invalides, import de pack sans doublon) ; accessibilité clavier et `role="status"` comme les autres exercices ; sauvegarde/restauration d'une base contenant des `guide` sans perte.

## Laissé au builder
Libellés exacts des messages, présentation visuelle des étapes (progression 1/4…), nombre exact d'exercices par chapitre, répartition par lots d'agents, taille de la première livraison (je propose de livrer d'abord 6e et CM2 avant les autres niveaux).
