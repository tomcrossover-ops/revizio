# Quiz et bilan « à la Duolingo » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner au quiz et au bilan de Révizio un habillage et un retour d'information façon Duolingo (barre, compteur, bandeau de retour, sons optionnels, fin festive), avec un bilan à retour neutre dont les corrections n'apparaissent qu'à la fin.

**Architecture:** Les règles de notation ne changent pas. `renderExercise` (exercise.js) reçoit un mode « neutre » quand `opts.mode === 'bilan'` (une seule tentative, rien de coloré ni révélé). `viewQuiz` (app.js) change de cadre (en-tête, bandeau inférieur) et son écran de fin gagne confettis/XP. Sons WebAudio et confettis CSS sont de petits helpers globaux dans exercise.js (pas de nouveau fichier : index.html, sw.js et tests/harness.js ne changent pas). Couleurs uniquement par variables CSS existantes.

**Tech Stack:** JS vanilla sans build, CSS, tests jsdom (`cd tests && npm install && node run-all.js`).

**Spec:** `docs/superpowers/specs/2026-12-08-quiz-duolingo-design.md`

## Global Constraints

- Réponses, libellés et messages en français ; pas de nouvelle dépendance ni de fichier audio.
- Version 3.34 : `APP_VERSION` (core.js), `VERSION` (sw.js), tests/t2.js (~l.151) identiques.
- `node tests/run-all.js` doit finir par « Tout passe » avant chaque commit.
- Aucune couleur écrite en dur : variables `--ok --ko --primary --card --line --muted --text --bg --warn --gold`, valables dans les 4 thèmes (défaut, parchemin, système, anime).
- Notation inchangée : `ok` = réponse juste du premier coup ; XP du quiz = `score × XP_GAIN.quizOk` (learn.js) ; `recordQuizResults` inchangé.
- Pas de vies/cœurs ; le compteur « ✔ n » (= `score`) ne diminue jamais.
- `prefers-reduced-motion: reduce` : aucune animation ni confetti.
- Sons : `db.settings.sons` booléen, faux par défaut, ajouté à `BACKUP_SETTINGS` ; aucune exception si WebAudio est absent ou refusé.
- Bilan (`opts.mode === 'bilan'`) : une tentative, aucune bonne réponse ni vert/rouge ni message « Bravo » avant l'écran de fin, pas d'arbitrage « Ma réponse est juste aussi ». Les autres modes gardent la correction immédiate et leurs 2 tentatives.
- Quitter/reprendre un bilan (`c.bilanDraft`) et le bouton « Signaler une erreur » (`addReportBtn`, qui s'insère avant `#nx`) continuent de fonctionner.
- Le clavier reste utilisable (1–4/A–D, Entrée) ; le focus va sur « Continuer » après la réponse.

## Review Focus

- Bilan : une réponse fausse saisie (trous/calcul/réponse courte corrigée/guide) ne révèle pas la réponse attendue et ne propose pas d'arbitrage ; elle compte `ok=false`.
- Bilan : un QCM validé ne colore aucun choix et n'écrit aucun « (bonne réponse) » dans le DOM (ni pour les lecteurs d'écran).
- Bilan interrompu puis repris : le compteur « ✔ n » repart de `score` du brouillon et la barre à la bonne question.
- `sons` absent d'une ancienne sauvegarde ou d'un `db` neuf : traité comme faux, sans erreur ; AudioContext indisponible : sans erreur.
- Écran de fin avec 0 bonne réponse ou liste d'erreurs vide : pas de confettis, pas de crash, XP « +0 ».

---

### Task 1: Réglage « Sons », helpers `sfx` et `confetti`

**Files:**
- Modify: `exercise.js` (helpers globaux en tête de fichier), `app.js` (viewSettings, `read`), `core.js` (`BACKUP_SETTINGS`), `styles.css` (confetti)
- Test: `tests/t42.js` (create) ; exposer `sfx`, `confetti` dans `__t` de `tests/harness.js`

**Interfaces:**
- Produces: `sfx(kind: 'good'|'bad'|'end'): void` (joue seulement si `db.settings.sons === true`, avale toute erreur) ; `confetti(host: HTMLElement): number` (ajoute ~30 `<i class="cf">` dans un conteneur `.confetti` de `host`, les retire après ~1,6 s, renvoie le nombre de pièces, renvoie 0 sans rien ajouter si `matchMedia('(prefers-reduced-motion: reduce)').matches`).
- Produces: case `#sons` dans Réglages, qui écrit `db.settings.sons`.

- [ ] **Step 1: Write the failing test** (`tests/t42.js`) — noms : `sons : faux par défaut`, `sons : la case des Réglages écrit db.settings.sons`, `sons : dans la sauvegarde exportée`, `sfx : sans AudioContext ne lève pas`, `sfx : sons désactivés → aucun AudioContext créé`, `confetti : 30 pièces puis retirées`, `confetti : 0 sous reduced-motion`. Stub `w.AudioContext` avec un compteur d'instanciations ; stub `w.matchMedia`.
- [ ] **Step 2: Run it** (`node tests/t42.js`) — doit échouer (fonctions absentes).
- [ ] **Step 3: Implement** `sfx`/`confetti` dans exercise.js (bips WebAudio courts : juste = deux notes montantes, faux = une note grave, fin = trois notes ; un seul `AudioContext` paresseux réutilisé), la case « Sons » dans viewSettings (libellé « Jouer de petits sons pendant les quiz »), `sons` dans `BACKUP_SETTINGS`, CSS `.confetti`/`.cf` (positionnées en `fixed`, `pointer-events:none`, couleurs via `--ok --gold --primary --ko`, animation de chute).
- [ ] **Step 4: Run** `node tests/t42.js` puis `node tests/run-all.js` — tout passe.
- [ ] **Step 5: Commit** `feat(quiz): réglage sons, sfx et confettis`.

### Task 2: Mode « neutre » du bilan dans `renderExercise`

**Files:**
- Modify: `exercise.js` (`renderExercise`, toutes les branches de type), `styles.css` si utile
- Test: `tests/t43.js` (create) ; adapter les tests existants qui supposent une 2ᵉ tentative, un vert/rouge ou « Bravo » en bilan (`node tests/run-all.js` les révèle)

**Interfaces:**
- Consumes: `opts.mode` déjà passé par viewQuiz (`'bilan'` seulement pour un bilan complet).
- Produces: en `opts.mode === 'bilan'`, `done(ok, info)` est appelé après **une** validation ; le DOM ne contient ni `.good`/`.bad`, ni `.sr` « (bonne réponse) / (ta réponse, incorrecte) », ni `.okmsg`, ni la réponse attendue, ni arbitrage, ni indice automatique après un essai. Le bouton 💡 volontaire reste. Le choix posé garde la classe `sel`. Le récapitulatif des étapes d'un guide n'est plus ajouté (il est montré à la fin via « Revoir mes erreurs »). Les types à auto-évaluation (réponse courte sans variantes, prononciation) gardent leur écran d'auto-correction, c'est inhérent.

- [ ] **Step 1: Write the failing tests** (`tests/t43.js`, mêmes outils que t38) : pour chaque type en `mode:'bilan'` — `qcm` (choix posé : aucune classe good/bad, aucun `.sr`, `ok` correct dans `done`), `trous` et `calcul` (mauvaise réponse → `done(false)` immédiat après 1 essai, texte de la bonne réponse absent, pas de bouton `#yes`), `short` à variantes (idem), `guide` (saisie finale seule, pas de récap), `association` et `ordre` (1 tentative, pas de `.good/.bad`) ; et en mode `'learn'`/sans mode : comportement inchangé (2 tentatives, vert/rouge présents).
- [ ] **Step 2: Run** — doit échouer.
- [ ] **Step 3: Implement** : `const neutral = opts.mode === 'bilan'` ; tentatives max = `neutral ? 1 : EX_TRIES` ; un petit assistant de marquage (`mark(el, 'good'|'bad', srText)`) qui ne fait rien en `neutral` (sauf conserver `sel`) ; `wireTyped` : en `neutral`, bonne ou mauvaise réponse → verrouiller et `fin(tries===1 && juste)` sans message coloré, sans arbitrage, sans révéler la réponse ; adapter association/ordre de la même manière.
- [ ] **Step 4: Run** `node tests/t43.js` puis `node tests/run-all.js` ; corriger les anciens tests dont l'attente décrivait le comportement remplacé (changer l'assertion, jamais la désactiver).
- [ ] **Step 5: Commit** `feat(bilan): réponse neutre à une seule tentative`.

### Task 3: Cadre du quiz — en-tête, compteur, bandeau de retour

**Files:**
- Modify: `app.js` (`viewQuiz` : `step` et `finish`), `styles.css`
- Test: `tests/t44.js` (create)

**Interfaces:**
- Consumes: `sfx` (Task 1), mode neutre (Task 2), `score`, `i`, `qs`, `backTo`, `data-quit` existant (le gestionnaire de confirmation « Quitter ? » est déjà branché sur `[data-quit]`).
- Produces (DOM) : `.qtop` = bouton `✕` (`aria-label="Quitter"`, garde `data-quit` et `data-msg`) + `.bar.thick` (barre ≥ 14 px, largeur `i/qs.length`) + `.qcount` « ✔ n » ; ligne de titre inchangée (mode · « Question i / n » · puce de matière) ; après la réponse un bandeau `.fbanner` (`role="status"`, collé en bas, `position: sticky`) de classe `good`, `bad` ou `neutral`, contenant le titre (« Correct ! » / « Pas tout à fait » / « Réponse enregistrée »), la bonne réponse en `bad` (hors bilan), l'explication et l'erreur fréquente (hors bilan : jamais en `neutral`), puis le bouton `#nx` (« Continuer » ; « Voir mon bilan » à la dernière question) qui reçoit le focus ; `sfx('good'|'bad')` appelé hors bilan (en bilan : aucun son de verdict).

- [ ] **Step 1: Write the failing tests** : QCM juste hors bilan → bandeau `.good` « Correct ! », `#nx` focalisé, compteur « ✔ 1 », barre à 1/n ; QCM faux → `.bad`, compteur inchangé, bonne réponse affichée ; bilan → bandeau `.neutral` « Réponse enregistrée », ni explication ni vert/rouge, compteur « ✔ n » toujours à jour ; bouton ✕ ouvre la confirmation existante ; reprise d'un brouillon : compteur = `score` du brouillon ; « Signaler une erreur » apparaît avant `#nx` ; dernière question → libellé « Voir mon bilan ».
- [ ] **Step 2: Run** — doit échouer.
- [ ] **Step 3: Implement** en-tête/bandeau dans `step`/`finish` (le calcul de `ok`, `results`, `bilanDraft` et `save()` restent identiques) ; CSS `.qtop`, `.bar.thick`, `.qcount`, `.fbanner(.good|.bad|.neutral)` en variables de thème, animation d'apparition du bandeau, secousse sur `.choice.bad` et petit saut sur `.choice.good` (hors reduced-motion) ; vérifier visuellement les 4 thèmes avec Playwright (captures à 390 px de large, thème changé via `html[data-theme]`) et joindre les captures au rapport.
- [ ] **Step 4: Run** `node tests/t44.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(quiz): en-tête, compteur et bandeau de retour`.

### Task 4: Écran de fin festif

**Files:**
- Modify: `app.js` (`end` de `viewQuiz`), `styles.css`
- Test: `tests/t45.js` (create)

**Interfaces:**
- Consumes: `confetti`, `sfx('end')` (Task 1), `XP_GAIN.quizOk` (learn.js).
- Produces: bloc `.endhero` en tête de l'écran de fin : score `n/total` existant, « +X XP » avec `X = c ? score × XP_GAIN.quizOk : 0`, « Précision n % », message `msg` existant ; confettis et `sfx('end')` seulement si `pct >= 50` ; tout le reste de l'écran (compétences, plan, actions, « Revoir mes erreurs ») inchangé ; en bilan, la liste `#errs` montre toujours bonne réponse + explication + erreur fréquente.

- [ ] **Step 1: Write the failing tests** : 100 % → `.endhero` avec « +N XP » (N = score × 6 pour un cours), confettis présents puis retirés ; 40 % → aucun confetti ; 0 bonne réponse → « +0 XP », pas de crash ; mini-quiz (`id==='mini'`) → affichage cohérent ; XP affiché égal à la hausse réelle de `db.activity.xp` mesurée avant/après (hors quête) ; « Revoir mes erreurs » inchangé.
- [ ] **Step 2: Run** — doit échouer.
- [ ] **Step 3: Implement** le bloc, les appels et le CSS (`.endhero`, couleurs par variables).
- [ ] **Step 4: Run** `node tests/t45.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(quiz): écran de fin avec confettis, XP et précision`.

### Task 5: Version 3.34, vérification d'ensemble, publication

**Files:**
- Modify: `core.js` (`APP_VERSION`), `sw.js` (`VERSION`), `tests/t2.js` (~l.151)

- [ ] **Step 1:** passer les trois versions à `3.34`.
- [ ] **Step 2:** `cd tests && npm install && node run-all.js` → « Tout passe (N fichiers) ».
- [ ] **Step 3:** captures Playwright du quiz (question, bandeau juste, bandeau faux, bilan neutre, écran de fin) dans les 4 thèmes à 390 px ; vérifier aucun débordement horizontal et le focus clavier.
- [ ] **Step 4:** revue finale de la branche entière (modèle le plus capable), corriger une seule vague.
- [ ] **Step 5:** commit `chore: version 3.34`, `git push origin main`, vérifier le déploiement Vercel (`list_deployments`, projet « revizio »), puis indiquer à Tom `git pull origin main`.
