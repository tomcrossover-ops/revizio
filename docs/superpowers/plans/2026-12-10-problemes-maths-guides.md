# Problèmes de maths guidés (CM2 + 6e) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Faire jouer la démarche de résolution de problèmes (cherché, données, opération, unité) par des exercices guidés de maths en CM2 et en 6e, avec réponse finale numérique tolérante.

**Architecture:** Le type `guide` existant est réutilisé tel quel (écran, apprentissage/bilan, plafond 1 guide sur 3). Un seul changement de moteur : `sameGuide` (exercise.js) compare numériquement quand `answer` est un nombre seul. Le contenu part en lots `format:'revizio-guides'` (`packs/fixes-guides-maths-<niveau>.json`) déclarés dans `packs/corrections.json`, appliqués par `applyCorrections` aux chapitres installés (un import tardif remet `guidesDone` à zéro : core.js:204). Un test générique valide les lots (structure, fuite du résultat, recalcul).

**Tech Stack:** JS vanilla sans build, JSON, tests jsdom (`node tests/run-all.js`).

**Spec:** `docs/superpowers/specs/2026-12-10-problemes-maths-guides-design.md` (références : `2026-12-02-exercices-guides-design.md`, tests t35/t40/t46)

## Global Constraints

- Texte en français, nombres à virgule, aucune mention d'IA dans l'interface ; aucune dépendance.
- Guides existants (français) inchangés : `sameGuide` reste strict pour toute réponse non numérique ; tests t46 intacts.
- Étapes : 2 à 5 (visées 3 à 4), `ask` ≤ 90 car., `why` ≤ 140, chaque choix ≤ 40, 2 à 5 choix distincts ; niveaux de difficulté 1 à 3.
- Le résultat final est absent de `q`, des `ask` et des choix d'étapes (nombre entier de mots, formes « 12,5 » et « 12.5 ») ; toléré dans `why`/`explanation`.
- Énoncés neufs : jamais le même (`normText`) qu'une question existante du chapitre.
- Réponse finale = un nombre seul en chiffres (pas de fraction ni d'exposant ; l'énoncé nomme l'unité demandée) ; si un problème exige une fraction, `answer` « 3/4 » + `accept` des écritures voisines, comparaison stricte.
- Lots uniquement additifs (jamais d'écrasement), id `v339-guides-maths-<niveau>`, `subject: "maths"`, `level` et `catalogTitle` exacts du pack (voir la liste ci-dessous).
- Chapitres CM2 : « Les quatre opérations », « Fractions », « Nombres décimaux », « Proportionnalité », « Périmètres et aires », « Volumes, durées, grandeurs ». Chapitres 6e : « Les quatre opérations », « Fractions », « Proportionnalité », « Périmètres et aires », « Volumes et durées ». 8 à 10 guides par chapitre.
- Version 3.39 : `APP_VERSION` (core.js:4), `VERSION` (sw.js:1) et tests/t2.js (~l.151) identiques ; `node tests/run-all.js` finit par « Tout passe » avant tout commit ; ne jamais enchaîner commit/push sur un résultat non lu (`if … | tail -1 | grep -q "Tout passe"; then …`) ; pas de serveur HTTP en arrière-plan.

## Review Focus

- Saisies numériques : « 1,5 » = « 1.5 » ; « 140 € », « 140 euros », « 1 400 » pour 1400 ; « 14 » refusé pour 140 ; vide, « abc », « , » refusés ; réponse 0 et négatifs ; « 12 cm2 » ne devient jamais 122 (premier nombre lu, pas de concaténation).
- Détection « guide numérique » : un guide de français dont la réponse est un mot reste strict (t46) ; un `answer` comme « 3/4 » ou « 2 h 30 » n'est pas numérique.
- Fuite : le résultat « 12 » ne doit pas être vu dans « 120 » ou « 1,2 » comme une fuite (mots entiers), mais « 12 » seul dans un `ask`/choix est une fuite.
- Recalcul : une expression de contrôle fausse ou absente fait échouer le test ; `answer` mal formaté (« 12.50 ») fait échouer.
- Lots : un chapitre non installé est ignoré sans erreur ; un import tardif reçoit les guides ; second passage = 0 changement ; maths seulement (pas de guide ajouté à un chapitre d'une autre matière de même titre).

---

### Task 1: Réponse finale numérique dans `sameGuide`

**Files:**
- Modify: `exercise.js:52` (`sameGuide`, et `parseNum` si nécessaire)
- Test: `tests/t59.js` (nouveau)

**Interfaces:**
- Consumes: `strictAns`, `parseNum` (exercise.js), `T.sameAnswer(mine, q)` exposé par le harnais (déjà utilisé par t46).
- Produces: `isNumAnswer(s: string): boolean` (vrai si `s` est un nombre seul : signe optionnel, chiffres, espaces de milliers, une virgule ou un point) et `firstNumber(s: string): number|null` (premier nombre du texte, virgule = point, espaces de milliers ignorés) ; `sameGuide` les utilise. Exposer les deux dans `h.t` (tests/harness.js) si utile aux tests.

- [ ] **Step 1: Write the failing test** `tests/t59.js`, même squelette que t46 (`g = (answer, accept) => ({type:'guide', q:'Q', steps:[], answer, accept})`) avec ces assertions : accepté — `ok('1,5','1.5')`, `ok('1.5','1,5')`, `ok('140 €','140')`, `ok('140 euros','140')`, `ok('1 400','1400')`, `ok('1400','1 400')`, `ok(' 12,50 ','12,5')`, `ok('-3','-3')`, `ok('0','0')`, `ok('12 cm','12')` ; refusé — `!ok('14','140')`, `!ok('','140')`, `!ok('abc','140')`, `!ok(',','140')`, `ok('12 cm2','12')` (premier nombre lu = 12), `!ok('122','12')`, `!ok('1','10')` ; non numérique inchangé — `!ok('jouait','jouaient')`, `ok('jouaient','jouaient')`, `!ok('3 / 4','3/4')` (fraction : strict) et `ok('3/4','3/4')`, `ok('3 / 4','3/4',['3 / 4'])`. Ajouter que `isNumAnswer('2 h 30') === false` et `isNumAnswer('3/4') === false`.
- [ ] **Step 2: Run it to verify it fails** : `node tests/t59.js` → échecs sur les cas « 1.5 », « 140 € », « 1 400 ».
- [ ] **Step 3: Implement** `isNumAnswer`, `firstNumber` et la branche numérique de `sameGuide(mine, q)` : si `isNumAnswer(q.answer)`, vrai quand `firstNumber(mine)` est non nul et vaut `parseNum`-équivalent de `q.answer` à 1e‑9 près, ou quand une variante de `accept` est égale strictement (comportement actuel conservé en repli) ; sinon comparaison stricte actuelle inchangée.
- [ ] **Step 4: Run** `node tests/t59.js` et `node tests/t46.js` : PASS ; puis `node tests/run-all.js` : « Tout passe (58 fichiers) ».
- [ ] **Step 5: Commit** `feat(guide): réponse finale numérique tolérante (virgule, unité, milliers)`.

### Task 2: Test générique des lots de guides de maths

**Files:**
- Create: `tests/t60.js`
- Create: `packs/fixes-guides-maths-CM2.json`, `packs/fixes-guides-maths-6e.json` : le test exige ≥ 1 item par fichier, donc chaque fichier démarre avec **un item d'exemple valide** (un problème d'« Les quatre opérations » par niveau), conservé ensuite dans le lot.
- Modify: `packs/corrections.json` (entrées `v339-guides-maths-CM2` et `v339-guides-maths-6e`, sans `replace`)

**Interfaces:**
- Consumes: format de lot (voir `packs/fixes-guides-CM1.json`) ; ajout du champ **`check`** (chaîne, expression arithmétique) au niveau de l'item, à côté de `level`, `catalogTitle` et `question` ; ignoré par l'appli.
- Produces: contrôle réutilisé par les Tasks 3 et 4 ; rien d'autre.

- [ ] **Step 1: Write the test** `tests/t60.js` : pour chaque `packs/fixes-guides-maths-*.json` : `format === 'revizio-guides'`, `version === 1`, `subject === 'maths'`, items non vides ; par item : `level` ∈ {CM2, 6e} égal au fichier, `catalogTitle` ∈ liste des Global Constraints pour ce niveau **et** présent dans le pack `packs/<niveau>-maths.json` ; `question` valide (`type:'guide'`, 2–5 étapes, longueurs, choix distincts, `answer` d'étape dans les bornes, `answer` finale `isNumAnswer`, `level` 1–3) ; **recalcul** : `check` obligatoire, caractères limités à `0-9 + - * / ( ) . ,` et espaces (virgule lue comme point), évalué par `Function`, résultat égal à `answer` à 1e‑9 ; **fuite** : formes « 12,5 » et « 12.5 » absentes (nombre entier de mots, jamais sous-chaîne d'un autre nombre) de `q`, des `ask` et des choix ; aucun énoncé (`normText`) en doublon dans le lot ni avec une question du chapitre du pack ; chaque fichier a son entrée dans `corrections.json` (id `v339-guides-maths-<niveau>`, fichier existant) ; **jsdom** : importer le pack du niveau, `applyCorrections`, vérifier que les guides sont ajoutés au bon chapitre (et seulement à la matière maths), second passage = 0, chapitre non installé ignoré, import tardif (courses vides → lots appliqués → `importPack`) reçoit les guides.
- [ ] **Step 2: Run it to verify it fails** (lots absents) puis créer les deux fichiers d'exemple et les deux entrées de `corrections.json`.
- [ ] **Step 3: Run** `node tests/t60.js` : PASS ; mutations à vérifier puis annulées : un `check` faux, un résultat dans un choix, un doublon d'énoncé font échouer le test.
- [ ] **Step 4: Run** `node tests/run-all.js` : « Tout passe ».
- [ ] **Step 5: Commit** `test(guide): contrôle des lots de problèmes de maths guidés`.

### Task 3: Contenu CM2 (6 chapitres)

**Files:**
- Modify: `packs/fixes-guides-maths-CM2.json`
- Test: `tests/t60.js` (déjà écrit)

**Interfaces:**
- Consumes: gabarit d'item (Task 2) ; questions existantes du chapitre (`packs/CM2-maths.json`) à ne pas dupliquer.
- Produces: 48 à 60 guides CM2 (8 à 10 par chapitre).

- [ ] **Step 1: Écrire** pour chaque chapitre cible 8 à 10 problèmes en mots (contextes variés : courses, recettes, trajets, sport, école), difficultés 1 à 3 répartis, étapes à choix selon le gabarit du design (cherché → données utiles/en trop → opération avec distracteur plausible → unité si utile), `why` pédagogique, `pitfall` et `skill` du chapitre, `explanation` qui redonne le calcul complet, `check` = l'expression qui donne `answer`.
- [ ] **Step 2: Run** `node tests/t60.js` : PASS (rien en rouge sur les recalculs ni les fuites) ; corriger les items refusés, ne jamais assouplir le test.
- [ ] **Step 3: Run** `node tests/run-all.js` : « Tout passe » ; relire à l'œil 5 guides tirés au hasard (cohérence énoncé/étapes).
- [ ] **Step 4: Commit** `content(guide): problèmes de maths guidés CM2`.

### Task 4: Contenu 6e (5 chapitres)

**Files:**
- Modify: `packs/fixes-guides-maths-6e.json`
- Test: `tests/t60.js`

**Interfaces:**
- Consumes / Produces: comme la Task 3, pour 6e (`packs/6e-maths.json`) : 40 à 50 guides.

- [ ] **Step 1: Écrire** les problèmes 6e des cinq chapitres cibles (même gabarit ; niveau de langage et nombres adaptés : décimaux, fractions simples, pourcentages hors programme exclus).
- [ ] **Step 2: Run** `node tests/t60.js` : PASS.
- [ ] **Step 3: Run** `node tests/run-all.js` : « Tout passe ».
- [ ] **Step 4: Commit** `content(guide): problèmes de maths guidés 6e`.

### Task 5: Seconde passe indépendante et version 3.39

**Files:**
- Modify: `packs/fixes-guides-maths-CM2.json`, `packs/fixes-guides-maths-6e.json` (corrections éventuelles) ; `core.js:4`, `sw.js:1`, `tests/t2.js` (~l.151) ; note de version là où 3.38.x est annoncé (grep de « 3.38 » hors docs : aucune autre occurrence attendue).
- Test: `tests/t60.js`, `tests/t2.js`

**Interfaces:**
- Consumes: les deux lots complets.
- Produces: version 3.39 et rapport `final-review` du lot.

- [ ] **Step 1: Relecture indépendante** par un agent qui ne voit que `q`, `steps` et les choix (jamais `answer` ni `check`) : il résout chaque problème, choisit les bonnes options d'étapes et donne un nombre ; script de comparaison avec `answer` et les `answer` d'étapes ; chaque écart est examiné et corrigé dans le lot (jamais en retouchant le test).
- [ ] **Step 2: Passer** `APP_VERSION`, `VERSION` et t2.js à 3.39 ; `node tests/run-all.js` : « Tout passe ».
- [ ] **Step 3: Commit** `chore: version 3.39 — problèmes de maths guidés`, **sans pousser** : la revue finale de l'ensemble (opus) précède le push.
