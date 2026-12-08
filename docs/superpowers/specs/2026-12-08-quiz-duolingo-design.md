# Quiz et bilan « à la Duolingo » — design (2026-12-08)

## Intention
Tom veut que les quiz et le bilan d'évaluation de Révizio ressemblent davantage à Duolingo : un parcours plus ludique, avec un retour immédiat et la sensation d'avancer, pour donner envie à son fils de continuer. Ses mots : « Proposer un UX et UI un peu plus proche de Duolingo. Notamment dans les quizz et Bilan évaluation. » Il a validé, après discussion, l'approche A ci-dessous et le comportement du bilan.

## Décisions de Tom
- Approche **A** : habillage et retour d'information façon Duolingo **sans toucher aux règles de notation** (pas de vies/cœurs, pas de refonte en parcours plein écran).
- **Bilan** : le retour n'est plus immédiat. Après chaque réponse, un message neutre (« Réponse enregistrée »), les corrections n'apparaissent qu'à la fin. Hors bilan (quiz ciblé, questions ratées, mini-quiz) : correction immédiate.
- Pour le reste, Tom a laissé la main (« tu peux faire tes propositions »).

## Objectifs
1. Écran de quiz repensé : barre de progression épaisse avec bouton quitter, compteur de bonnes réponses, choix larges tapables au pouce.
2. Bandeau de retour qui monte du bas après la réponse : vert « Correct ! » ou rouge « Pas tout à fait », explication, bouton « Continuer » collé en bas.
3. Petites animations (choix qui s'enfonce, secousse si faux, saut si juste), respectant `prefers-reduced-motion`.
4. Sons courts, **désactivés par défaut**, activables dans les Réglages.
5. Écran de fin plus festif : confettis, XP gagnés, précision, puis l'analyse de compétences actuelle inchangée.
6. En bilan : réponse enregistrée neutre pendant le quiz, corrections et « Revoir mes erreurs » à la fin.
7. Compatible avec les quatre thèmes (défaut, parchemin, système, anime) : aucune couleur en dur, uniquement les variables CSS existantes (`--ok`, `--ko`, `--primary`, `--card`…).

## Non-objectifs / anti-objectifs
- Pas de vies/cœurs, pas d'arrêt du quiz après des erreurs.
- Pas de modification de la notation (`ok` reste `tries === 1`, scores, XP, maîtrise inchangés), sauf la conséquence assumée du bilan ci-dessous.
- Pas de parcours en chemin ni d'écran leçon plein écran (approche C écartée).
- Un son ou une animation ne doit jamais bloquer le quiz ni empêcher d'y répondre au clavier.
- Rien de punitif : le compteur affiche les bonnes réponses, pas une série qui se brise.

## Approches considérées
- **A (retenue)** : habillage et retour d'information, règles inchangées.
- B : A plus des vies — écartée (stress, touche à la notation, mauvais choix en évaluation).
- C : refonte complète en leçon plein écran — écartée (plusieurs versions, bouscule la navigation).

## Conception

### Périmètre de la première version
- Écran `viewQuiz` (app.js) et ses modes : bilan, quiz ciblé, questions ratées, mini-quiz.
- La mise en forme partagée (choix, boutons, retour) dans `renderExercise` (exercise.js) et styles.css bénéficie aussi aux écrans Entraînement et Séance, sans que leur flux change.
- Le bandeau de retour inférieur et le compteur ne sont mis en place **que dans le quiz/bilan** (ma décision : Entraînement et Séance pourront suivre dans une version ultérieure).

### Écran de quiz
```
 ✕  ██████████░░░░░░░░░░  ✔ 7
 Bilan de compétence · 8 / 15

   [question]
   [choix larges…]

 ┌─ bandeau (après réponse) ────────────┐
 │ ✔ Correct !          explication     │
 │ [          CONTINUER           ]     │
 └──────────────────────────────────────┘
```
- Barre épaisse (≥ 14 px), animée ; ✕ ouvre la confirmation « Quitter ? » existante (reprise de bilan conservée).
- Compteur « ✔ n » = nombre de bonnes réponses au premier coup depuis le début de la série (jamais remis à zéro dans une série).
- Le bandeau remplace le bloc actuel « explication + Suivant » : mêmes informations (`explanation`, `pitfall`, « Signaler une erreur ») dans un panneau fixe en bas, qui donne le focus au bouton « Continuer » et est annoncé (`role="status"`, `aria-live`).

### Bilan (changement de comportement assumé)
> 2026-12-08 (après livraison) : Tom demande de rétablir le verdict immédiat en bilan ; l'essai unique est conservé. Le bandeau, les marques vert/rouge, la bonne réponse, l'écoute de la réponse, les corrections d'association/ordre, le récapitulatif des étapes d'un guide (après la réponse finale), les sons (selon le réglage) et le compteur « ✔ n » sont de nouveau affichés en bilan ; seuls restent propres au bilan : un seul essai (ni 2e tentative, ni indice automatique, ni « Ma réponse est juste aussi ») et un guide réduit à sa réponse finale. Les points ci-dessous qui décrivent un bilan neutre sont remplacés par cette note.

- Pendant le bilan, une réponse est validée **une fois** : plus de seconde tentative ni d'indice 💡 de fin d'essai ; le bandeau est neutre (« Réponse enregistrée »), sans vert/rouge ni bonne réponse.
- `ok` = réponse juste du premier coup (inchangé pour une bonne réponse ; une réponse fausse reste fausse). Conséquences à connaître : la seconde tentative qui comptait « Bien vu » mais `ok=false` disparaît en bilan ; l'auto-arbitrage « Ma réponse est juste aussi » (réponse courte) n'existe plus en bilan.
- À la fin : l'écran actuel (score, compétences, plan) + « Revoir mes erreurs » existant, qui montre la réponse attendue, l'explication et l'erreur fréquente.
- Les exercices guidés en bilan restent « réponse finale seule » (déjà le cas) ; les types à saisie multiple (association, ordre) gardent leur contrôle avant validation mais n'affichent pas la correction avant la fin.

### Animations et sons
- Animations CSS uniquement, désactivées sous `prefers-reduced-motion: reduce`.
- Sons produits par WebAudio (aucun fichier à embarquer) : bip montant (juste), bip grave (faux), petite fanfare (fin). Réglage `db.settings.sons` (booléen, **faux par défaut**), case à cocher dans Réglages ; aucune erreur si l'audio est indisponible ou refusé.

### Écran de fin
- Confettis en CSS (≈ 30 pièces, ~1,5 s, supprimés du DOM ensuite), uniquement si précision ≥ 50 % ; pas de confettis sous `prefers-reduced-motion`.
- Bloc « +X XP », « précision n % », message existant (`msg`), puis tout le contenu actuel (compétences, plan, actions) inchangé.

## Contraintes
Pas de build, JS vanilla ; SW VERSION = APP_VERSION (3.34) ; `node tests/run-all.js` « Tout passe » avant tout commit ; tests jsdom pour : bandeau juste/faux, bandeau neutre en bilan, une seule tentative en bilan, aucune couleur en dur (variables), focus sur « Continuer », réglage des sons, confettis absents si précision < 50 %, quitter/reprendre le bilan toujours fonctionnels ; accessibilité clavier ; sauvegarde/restauration (le réglage `sons` y est inclus) ; texte en français.

## Laissé au builder
Libellés exacts des messages, hauteur et animation précises du bandeau, courbe des sons, nombre exact de confettis, découpage en lots, nom des classes CSS (préfixe libre), emplacement du réglage « Sons ».
