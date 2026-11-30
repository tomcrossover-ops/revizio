# Indices des questions — design (2026-11-30)

## Intention
Tom constate que les indices sont « pas bien foufou » : une réponse courte comme « le » donne « ça commence par « l » (2 lettres) ». Un indice doit aider l'élève à comprendre quoi faire (étape de méthode), pas à deviner. Lié à l'objectif « méthode d'abord » (v3.23+).

## État mesuré (5 213 questions)
- 12 indices écrits (calcul seulement).
- 1 016 questions trous/short reçoivent l'indice auto « 1re lettre + nombre de lettres » ; 197 ont une réponse de 3 lettres ou moins (inutile).
- ~3 500 questions (qcm, vf, assoc, ordre, calcul) n'ont aucun indice : le bouton 💡 n'apparaît pas.

## Objectifs
1. Plus aucun indice « 1re lettre » sur réponse très courte.
2. Chaque question a un bouton 💡 utile.
3. Les indices écrits pointent l'étape de méthode et ne contiennent jamais la réponse.

## Non-objectifs / anti-objectifs
- Pas de relecture humaine promise : texte écrit par IA, à dire clairement.
- Un indice qui donne la réponse = échec, même s'il « marche ».
- Aucun push avant demain matin (consigne de Tom) : tout reste local, tests verts, commits locaux seulement.

## Approches (choix de Tom : C)
- A. Écrire tous les indices à la main (pertinent, long).
- B. Indices automatiques malins (rapide, général).
- **C (retenue)** : B d'abord, puis A par priorité.

## Conception
**Phase 1 — B (code, `exercise.js`)**
- `hintOf(q)` : l'indice « 1re lettre » n'est donné que si la réponse fait ≥ 4 lettres. Sinon pas d'indice automatique de ce type.
- Repli pour toutes les questions sans `hint` : rappel de la méthode du chapitre (étapes, libellés courts) si le cours a une section `method`, ex. « Rappelle-toi la méthode : 1. … 2. … ». Sans méthode → pas de bouton (comportement actuel).
- Le flag `hinted` existant reste inchangé (scoring identique).
- Tests : nouveau fichier de test (réponse « le » sans indice de lettre ; QCM d'un cours avec méthode affiche les étapes ; cours sans méthode : pas de bouton ; ancienne logique ≥4 lettres conservée).

**Phase 2 — A (contenu, `/home/claude/packsrc`)**
- Champ `hint` (court, 1 phrase) et optionnellement `hint2` (plus précis) par question, via `overrides/hints-<matière>.json` (clé = cours + normText de l'énoncé), appliqués par `build.js` et par un batch `format:'revizio-hints'` dans `corrections.json` / `applyCorrections()` (ajoute un `hint` seulement si la question n'en a pas ; ne remplace jamais).
- Validateur : l'indice ne contient pas la réponse (normText, mots entiers), ≤ 140 caractères, pas vide, mentionne une action (verbe).
- Ordre : (1) questions de méthode (`skill` « méthode : … »), (2) trous/short à réponse ≤ 3 lettres, (3) QCM, (4) le reste. Matières principales d'abord (français, maths, langues), puis les autres : mon choix, à ajuster.
- Si `hint2` est retenu : 2e clic sur 💡 affiche le niveau précis (décision d'implémentation laissée au builder, rétrocompatible).

## Contraintes
- Pas de build, JS vanilla ; SW VERSION = APP_VERSION à chaque version ; `node tests/run-all.js` doit afficher « Tout passe » avant tout commit.
- Pas de doublons de questions ; importPack n'écrase jamais.
- Ne pas pousser avant demain matin.

## Laissé au builder
Libellé exact du repli, présentation 2 niveaux, taille des lots.
