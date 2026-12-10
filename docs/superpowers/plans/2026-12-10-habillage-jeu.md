# Habillage « jeu » (lot 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner à Révizio un habillage de jeu mobile (boutons 3D, retour immédiat festif sur une bonne réponse, nombres et anneau animés, petites illustrations d'états vides) sans toucher aux règles ni aux données.

**Architecture:** Presque tout est du CSS dans `styles.css` (variables de thème, couche « jeu » ajoutée en fin de fichier) plus de petits ajouts JS ciblés : bandeau de réponse (`app.js` viewQuiz, `exercise.js`), compteur animé (`theme.js`), états vides (`app.js`, `cards.js`) qui réutilisent `mascot()` du lot 1. Aucun champ de données nouveau.

**Tech Stack:** JS vanilla sans build, CSS (variables, `@property`, `color-mix`), tests jsdom (`node tests/run-all.js`).

**Spec:** `docs/superpowers/specs/2026-12-09-habitude-quotidienne-design.md` (point 7 « Lot 2 : habillage « jeu » »)

## Global Constraints

- Texte en français ; aucune dépendance ; aucune couleur en dur : variables du thème (`--primary --primary-d --ok --ko --card --line --muted --text --bg --gold`), `color-mix` pour les nuances, valables dans les 4 thèmes (systeme, défaut, parchemin, anime).
- Toute animation et tout effet de déplacement (appui du bouton, rebond, flash) uniquement sous `@media (prefers-reduced-motion: no-preference)` ; sous `reduce`, rendu statique lisible (l'épaisseur 3D des boutons reste, seul l'enfoncement animé disparaît).
- Sons soumis à `db.settings.sons` (existant) ; aucun nouveau son obligatoire.
- Aucun changement des règles de notation, XP, objectif, packs, bilan 3.36 ni du lot 1 ; aucune nouvelle donnée ni migration.
- Version 3.38 : `APP_VERSION` (core.js), `VERSION` (sw.js) et tests/t2.js (~l.151) identiques ; `node tests/run-all.js` finit par « Tout passe » avant chaque commit ; commit uniquement si les tests passent (ne jamais enchaîner commit/push sur un résultat non vérifié). Aucun nouveau fichier JS (sinon index.html, sw.js ASSETS, tests/harness.js).
- Contraste texte/fond lisible dans les 4 thèmes ; cibles tactiles ≥ 44 px ; mobile 390 px sans débordement horizontal ; défaut connu hors périmètre : thème anime, libellé de la carte héros « Choisir une matière » et onglets inactifs peu lisibles (à ne pas aggraver ; corriger si trivial dans la tâche 1).

## Review Focus

- `prefers-reduced-motion: reduce` : aucun mouvement, aucun contenu masqué par une animation qui ne tourne pas (pas d'élément coincé à `opacity: 0`).
- Boutons 3D : état `:disabled`, boutons `ghost`/`danger`/`.choice`, bouton collé en bas (`.fbanner #nx`, barre d'action) et thème parchemin/anime/systeme qui avaient déjà leur propre relief : pas de double ombre ni de bouton plus haut que son voisin ; pas de décalage de mise en page à l'appui.
- Compteur animé : la valeur finale exacte et lisible par un lecteur d'écran immédiatement (texte final dans le DOM ou `aria-label`), pas de « NaN », pas d'animation relancée à chaque rendu.
- Flash de bonne réponse : n'apparaît jamais sur une réponse fausse ou « juste à la 2e tentative » ; ne révèle pas la correction en mode bilan avant la réponse ; ne bloque pas le bouton « Continuer ».
- États vides : l'illustration est décorative (`aria-hidden`), ne pousse pas le contenu sous la barre d'onglets, ne casse aucun test de texte existant.

---

### Task 1: Boutons « 3D » dans les 4 thèmes

**Files:**
- Modify: `styles.css` (nouveau bloc « jeu » après les blocs de thèmes, avant les règles `prefers-reduced-motion` globales ; lignes de base boutons ~34-39, thèmes parchemin ~105, systeme ~198-201, anime ~244-247, `.btn.big` ~299/322)
- Test: `tests/t54.js` (create)

**Interfaces:**
- Produces: variable CSS `--btn-depth` (hauteur du « socle », `4px`) et `--btn-shade` (couleur du socle, `color-mix` du fond du bouton avec du noir) utilisables par les tâches suivantes ; classe d'appui `:active` ; les boutons primaires (`button`, `.btn` hors `.ghost`/`.danger`/`.choice`/`.nav`) ont `box-shadow: 0 var(--btn-depth) 0 var(--btn-shade)` et, sous `no-preference`, `:active { transform: translateY(var(--btn-depth)); box-shadow: 0 0 0 var(--btn-shade); }` ; `ghost`, `danger`, `disabled` sans relief.

- [ ] **Step 1: Write the failing test** (`tests/t54.js`, lecture du CSS en texte, jsdom ne calcule pas les ombres) : `boutons 3D : --btn-depth défini`, `boutons 3D : l'appui n'est déplacé que sous prefers-reduced-motion: no-preference` (le `translateY` n'apparaît que dans un bloc `@media (prefers-reduced-motion: no-preference)`), `boutons 3D : aucune couleur en dur dans le bloc jeu` (pas de `#hex`/`rgb(` dans le bloc ajouté), `boutons 3D : ghost, danger et :disabled sans socle`, `boutons 3D : chaque thème (systeme, parchemin, anime) a une règle qui évite le double relief`.
- [ ] **Step 2: Run** `node tests/t54.js` — doit échouer.
- [ ] **Step 3: Implement** le bloc CSS ; reprendre le relief existant de chaque thème (parchemin : `inset 0 -2px` or ; systeme : lueur ; anime : ombre dure `3px 3px 0 var(--ink)`) en le combinant, sans l'empiler ; capture Playwright 390 px des 4 thèmes (accueil, une carte de révision, un quiz avec bandeau) ; regarder les captures et corriger ; chemins dans le rapport.
- [ ] **Step 4: Run** `node tests/t54.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(jeu): boutons 3D dans les quatre thèmes`.

### Task 2: Retour festif sur bonne réponse

**Files:**
- Modify: `app.js` (viewQuiz : bandeau `.fbanner`, ~l.620-627), `exercise.js` (`.choice` juste/faux, `sfx`), `styles.css`
- Test: `tests/t55.js` (create) ; adapter les tests de bandeau (t43/t44) seulement si le gabarit change

**Interfaces:**
- Consumes: `mascot(mood, size, {decorative: true})`, `mascotLine('bravo')`, `sfx('good')` (existant, déjà appelé), `confetti` (existant, non utilisé ici).
- Produces: dans `.fbanner.good` une mascotte `'content'` décorative à côté du titre, dans `.fbanner.bad` une mascotte `'neutre'` décorative (jamais d'air triste ni de reproche) ; classe `.flash-ok` posée un instant (≈ 600 ms) sur la carte de question à une bonne réponse (halo `--ok`, via `animation` sous `no-preference` seulement, retirée par `animationend`/timeout) ; petit rebond de la coche ; rien de tel pour `neutral` (« juste à la 2e tentative ») ni pour une réponse fausse ; en bilan (`mode: 'bilan'`) le bandeau et le flash n'apparaissent qu'après la réponse, comme aujourd'hui.

- [ ] **Step 1: Write the failing test** : `bonne réponse : le bandeau contient une mascotte aria-hidden`, `bonne réponse : la carte reçoit .flash-ok puis la perd`, `mauvaise réponse : pas de .flash-ok`, `2e tentative juste (neutral) : pas de .flash-ok`, `bandeau : le bouton Continuer garde le focus et reste cliquable`, `bandeau : aucune erreur JS`, `reduced-motion : les animations du flash n'existent que sous no-preference` (lecture CSS).
- [ ] **Step 2: Run** `node tests/t55.js` — doit échouer.
- [ ] **Step 3: Implement** dans `finish(ok, info)` de viewQuiz (insérer la mascotte dans le gabarit du bandeau, poser/retirer `.flash-ok`) ; styles du halo et du rebond ; vérifier visuellement bonne et mauvaise réponse dans 2 thèmes.
- [ ] **Step 4: Run** `node tests/t55.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(jeu): retour festif sur bonne réponse`.

### Task 3: Nombres qui montent, anneau et barre animés

**Files:**
- Modify: `theme.js` (nouvelle fonction), `app.js` (écran de fin `.endhero`, anneau `goalRingHtml`), `styles.css` (`@property --p`, transitions)
- Test: `tests/t56.js` (create)

**Interfaces:**
- Produces: `countUp(el: HTMLElement, to: number, ms = 700): void` — met d'abord le texte final dans le DOM (`el.textContent = String(to)`), puis, seulement si `matchMedia('(prefers-reduced-motion: no-preference)').matches` et `to > 0`, ré-affiche de 0 à `to` par `requestAnimationFrame` et finit exactement sur `to` ; ne se relance pas sur le même élément ; entier uniquement ; `to` non fini → texte inchangé. Exposée au harness.
- Consumes: structure existante `.endhero .endxp` (XP gagnés) et `.ring-in b` (réponses du jour).
- CSS : `@property --p` (nombre) pour que `.ring` anime son remplissage (`transition: --p .6s`) sous `no-preference` ; la barre `.xpbar > i` transitionne sa largeur.

- [ ] **Step 1: Write the failing test** : `countUp : texte final posé immédiatement`, `countUp : sous no-preference termine exactement sur la valeur`, `countUp : sous reduce aucun rAF et valeur directe`, `countUp : to non fini ou négatif → texte inchangé`, `countUp : un second appel sur le même élément ne relance pas`, `écran de fin : +X XP animé et valeur finale exacte`, `anneau : @property --p déclaré et transition seulement sous no-preference`.
- [ ] **Step 2: Run** `node tests/t56.js` — doit échouer.
- [ ] **Step 3: Implement** `countUp` dans `theme.js` et son appel à l'écran de fin et à l'anneau (uniquement au premier rendu après une réponse, pas à chaque ouverture de l'accueil) ; CSS de l'anneau et de la barre.
- [ ] **Step 4: Run** `node tests/t56.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(jeu): compteurs, anneau et barre animés`.

### Task 4: Illustrations d'états vides, version 3.38 et vérification d'ensemble

**Files:**
- Modify: `app.js` (~l.293 « Rien à revoir », ~l.343 « Aucun cours »), `cards.js` (~l.40, ~l.273), `session.js` (~l.134), `styles.css`, `core.js` (`APP_VERSION`), `sw.js` (`VERSION`), `tests/t2.js` (~l.151)
- Test: `tests/t57.js` (create)

**Interfaces:**
- Consumes: `mascot(mood, size, {decorative: true})` (humeurs `'fete'` pour « rien à revoir », `'endormi'` pour « aucune carte / aucun cours »).
- Produces: classe `.empty-art` (illustration centrée, `aria-hidden="true"`, 96 px) placée avant le texte existant des cinq états vides ; les textes existants restent identiques.

- [ ] **Step 1: Write the failing test** : `état vide « rien à revoir » : mascotte fete décorative et texte conservé`, `état vide cartes/cours : mascotte endormie décorative`, `les textes d'états vides existants sont inchangés`, `version 3.38 identique dans core.js, sw.js et t2.js`.
- [ ] **Step 2: Run** `node tests/t57.js` — doit échouer.
- [ ] **Step 3: Implement** les ajouts ; passer les trois versions à 3.38 ; captures 390 px (4 thèmes : accueil, quiz bonne réponse, écran de fin, un état vide), les regarder, corriger, chemins dans le rapport.
- [ ] **Step 4: Run** `node tests/run-all.js` — « Tout passe » ; relecture finale de toute la branche (modèle le plus capable), une seule vague de corrections.
- [ ] **Step 5: Commit** `chore: version 3.38` puis `git push origin main` seulement si les tests passent ; vérifier le déploiement Vercel (`list_deployments`, projet « revizio ») ; indiquer à Tom `git pull origin main` ou Réglages → « Rechercher une mise à jour ».
