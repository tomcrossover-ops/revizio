# Division posée (Atelier de calcul, phase 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter la division posée (potence, 5 paliers, quotient entier avec reste) comme 4ᵉ opération de l'Atelier de calcul, version 3.41.

**Architecture:** `calc.js` produit pour `div` la même structure `Grid`/`Run` que les autres opérations (nouveau `solveDiv`, cases avec visibilité progressive, diagnostics propres) ; `atelier.js` apprend à dessiner la potence ; état/hub/fusion de sauvegarde réutilisés avec `'div'` ajouté à `CALC_OPS`.

**Tech Stack:** JS vanilla sans build, jsdom (tests/harness.js), Chromium/Playwright en `file://` pour les captures (aucun serveur HTTP).

**Spec:** docs/superpowers/specs/2026-12-11-division-posee-design.md (y compris « Précisions »). Lire aussi docs/superpowers/specs/2026-12-10-operations-posees-design.md (conventions de l'Atelier, inchangées).

## Global Constraints
- `node tests/run-all.js` doit finir par « Tout passe (N fichiers) » ; ne jamais committer une suite rouge.
- Version **3.41** : core.js ligne 4 `APP_VERSION`, sw.js ligne 1 `VERSION`, tests/t2.js (`Version installée : 3\.41`), tests/t68.js (motif de version).
- Aucun nouveau script (étendre `calc.js` et `atelier.js`) : la liste exacte de scripts vérifiée par tests/t3.js ne change pas.
- Exercice division : `{ op:'div', p, terms:[dividende, diviseur] (chaînes de chiffres), dec:0 }` (même forme que les autres opérations).
- Générateurs/solveurs purs, `rng` injecté, hors DOM. Le corrigé est calculé : `q × b + r = a`, `0 ≤ r < b`.
- +, −, × : comportement et tests inchangés (sauf les endroits où le nombre d'opérations est compté).
- Aucune case ne montre sa bonne valeur avant l'essai ; messages de diagnostic sans la bonne valeur au premier essai ; textes en français.
- Ne pas faire de `git push`. Commits en français, terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` puis `Claude-Session: https://claude.ai/code/session_01PXnVgGLoLsJnSoiSiXW8vN`.
- Aucun serveur HTTP en arrière-plan ; ne jamais contourner un blocage de sécurité.

## Review Focus
- Quotient finissant par un ou plusieurs 0 (504 ÷ 5, 1 250 ÷ 5) : pas de case reste à saisir, reste affiché sans zéros inutiles (« 4 », pas « 004 »), 0 du quotient tapés et vérifiés.
- Reste nul (division exacte) : dernière différence « 0 » une case, résultat « reste 0 » correct.
- Rien ne fuit avant l'essai : lignes produit/différence et chiffres abaissés invisibles jusqu'à leur étape ; aucun `expected` dans le DOM ni dans `active()`.
- Le plus large exercice (dividende 5 chiffres + diviseur 2 chiffres + quotient 4 chiffres) à 390 px sans défilement horizontal, dans l'état le plus rempli, et case active toujours visible.
- Ancienne sauvegarde sans `div` / sauvegarde d'une autre version : migrate/fusion sans erreur ; le hub à 4 cartes tient sur 390 px.

---

### Task 1: Générateur de divisions (5 paliers)

**Files:**
- Modify: `calc.js` (`CALC_OPS`, `calcOk`, `CALC_FALLBACK`, `genOp`, nouvelle `calcBuildDiv`)
- Test: `tests/t69.js` (+ l'ajouter là où run-all les découvre, comme les autres tests)

**Interfaces:**
- Consumes: `calcInt(rng,lo,hi)`, `calcCoin(rng)`.
- Produces: `CALC_OPS = ['add','sub','mul','div']` ; `genOp('div', p, rng) → { op:'div', p, terms:[a,b], dec:0 }` ; `calcOk(ex)` gère `div` ; fallback déterministe par palier (valeurs : P1 `['96','3']`, P2 `['487','6']`, P3 `['8125','4']`, P4 `['957','28']`, P5 `['48392','7']`).

- [ ] **Step 1: Write the failing test** `tests/t69.js` : pour chaque palier, sur 1000 tirages (rng pseudo-aléatoire avec graine, plus rng dégénérés 0, 0.999999, constante) : `calcOk` vrai ; propriétés — P1 : diviseur 2–9, dividende 2–3 chiffres, reste 0, aucun 0 dans le quotient ; P2 : diviseur 2–9, dividende 3 chiffres, reste > 0 ; P3 : diviseur 2–9, dividende 3–4 chiffres, quotient contenant au moins un 0 (hors chiffre de tête) ; P4 : diviseur 11–99, dividende 3–4 chiffres, quotient 1–2 chiffres ; P5 : dividende 4–5 chiffres, diviseur 2–99, quotient 3–4 chiffres. Toujours : dividende ≥ diviseur, aucun terme avec zéro de tête, `genOp` hors paliers (0, 6) et opération inconnue lèvent `RangeError`. Les fallbacks respectent eux-mêmes `calcOk`. Mutation : un `calcOk` qui ignorerait la condition de reste doit faire échouer le test (vérifier en cassant temporairement).
- [ ] **Step 2: Run** `node tests/t69.js` → FAIL (`div` inconnu).
- [ ] **Step 3: Implement** `calcBuildDiv(rng, p) → [a, b]` (chaînes) en construisant `b`, un quotient `q` aux propriétés voulues, un reste `r` (0 ≤ r < b, imposé > 0 ou = 0 selon le palier), puis `a = q·b + r` (aucun tirage-filtre) ; brancher dans `genOp`, `calcOk`, `CALC_FALLBACK` ; ajouter `'div'` à `CALC_OPS`.
- [ ] **Step 4: Run** `node tests/t69.js` puis `node tests/run-all.js` ; si des tests existants comptent exactement 3 opérations, les adapter au strict nécessaire (noter lesquels dans le rapport).
- [ ] **Step 5: Commit** `feat(calc): générateur de divisions posées (5 paliers)`.

### Task 2: Grille de la potence (`solveDiv`) avec visibilité progressive

**Files:**
- Modify: `calc.js` (`solve` délègue à `solveDiv` pour `op:'div'`)
- Test: `tests/t70.js`

**Interfaces:**
- Consumes: `genOp('div',p,rng)` de la tâche 1.
- Produces: `solveDiv(ex) → Grid` avec les champs habituels `{ width, lines, order, answer }` plus `layout:'div'`, `answer` = quotient (chaîne), `rest` = reste (chaîne, sans zéros inutiles), `div:{ nd, nb, nq, sep }` (nombre de chiffres du dividende, diviseur, quotient ; `sep` = colonne du trait vertical). Lignes étiquetées `dividend` (chiffres du dividende à gauche du trait, chiffres du diviseur donnés à droite), `quotient` (cases `q<k>` kind `qdigit`, **toutes visibles au départ**, de gauche à droite), puis pour chaque étape non sautée `product<k>` (cases kind `digit`, ids `p<k>_<pos>`) et `remainder<k>` (cases `digit` `d<k>_<pos>` + chiffre abaissé *donné* `g<k>`). Chaque case porte `after` : id de la case d'`order` qui doit être juste/révélée pour qu'elle devienne visible (`null` = visible au départ). `order` : pour chaque étape, `q<k>`, puis les cases produit de droite à gauche, puis les cases différence de droite à gauche. Cases `alt` : `q<k>.alt` = `{ 'quotient-too-big': [chiffres supérieurs au bon], 'quotient-too-small': [chiffres inférieurs], 'zero-forgot': [...] }` (tableaux de chaînes, `zero-forgot` seulement quand le bon chiffre est 0 : tous les autres chiffres) ; produit : `table` / `carry-forgot-mul` comme dans `calcSolveMul` ; différence : `borrow-forgot` / `reversed` comme dans la soustraction.

- [ ] **Step 1: Write the failing test** `tests/t70.js` : exemples exacts (504 ÷ 5 → quotient `100`, reste `4`, `order` des ids ; 96 ÷ 3 → `32` reste 0 ; 957 ÷ 28 → `34` reste `5`, ligne produit de 3×28 = 84 puis différence 11 (957 → 95 − 84 = 11, chiffre abaissé 7 → 117 ; 4×28 = 112 ; différence 5) ; sur 1000 exercices par palier : relire la grille (quotient = concaténation des `expected` des `q<k>`, `q·b + r = a`, `r < b`, aucune ligne produit/différence pour un chiffre de quotient 0, la différence a exactement le nombre de chiffres de sa valeur, aucun `after` ne pointe vers une case plus tardive dans `order`, les cases visibles au départ sont exactement : dividende, diviseur, cases du quotient ; la largeur `width` ≤ 12 ; reste affiché sans zéro de tête). Mutations sur `alt` (chaque valeur d'`alt` ≠ `expected`, tableaux disjoints).
- [ ] **Step 2: Run** `node tests/t70.js` → FAIL.
- [ ] **Step 3: Implement** `solveDiv(ex)` dans `calc.js` (premier dividende partiel = plus petit préfixe ≥ diviseur ; chiffre du quotient attendu 0 quand le nombre à diviser est < diviseur après abaissement, ligne produit/différence alors sautée et le chiffre abaissé suivant se colle au nombre affiché).
- [ ] **Step 4: Run** `node tests/t70.js` puis la suite complète.
- [ ] **Step 5: Commit** `feat(calc): grille de la potence avec visibilité progressive`.

### Task 3: `Run` de la division : visibilité, diagnostics, fin d'exercice

**Files:**
- Modify: `calc.js` (`createRun`, `diagnose`, `CALC_MSG`)
- Test: `tests/t71.js`

**Interfaces:**
- Consumes: `solveDiv` (`after`, `alt` à valeurs tableau, `layout:'div'`).
- Produces: `run.visible(cellId) → boolean` (pour toute opération : vrai si la case n'a pas de `after`, ou si la case `after` est `ok`/`revealed` ; les cases de +,−,× restent toutes visibles) ; `diagnose(cell, typed)` accepte une valeur d'`alt` qui est un tableau ; nouveaux codes dans `CALC_MSG` : `quotient-too-big` « Ce chiffre est trop grand : son produit dépasse le nombre à diviser. », `quotient-too-small` « Ce chiffre est trop petit : il reste encore assez pour le diviseur. », `zero-forgot` « Le nombre à diviser est plus petit que le diviseur : il n’y a pas de quoi le diviser. Quel chiffre écris-tu au quotient dans ce cas ? », `sub-wrong` « Revois ta soustraction pour cette colonne. » (code `generic` pour tout autre cas) ; `run.result()` inchangé (`{ ok, errors }`), `run.grid.answer`/`rest` disponibles pour l'écran de fin.

- [ ] **Step 0 (décisions de revue de la tâche 2):** pour `layout:'div'`, `run.active()` renvoie une vue neutre `{ id, kind }` (sans `expected`, `alt`, `after`) ; tester qu'elle ne contient aucune de ces clés ; ajouter dans t70 (ou t71) la vérification que chaque case produit/différence a pour `after` la case précédente de `order` sur les 1000 tirages.
- [ ] **Step 1: Write the failing test** `tests/t71.js` : parcours complet réussi d'un exercice par palier (via `createRun`, en tapant les `expected` dans l'ordre) → `done()`, `result().ok === true` ; erreurs : quotient trop grand/trop petit/0 oublié → bon code et `msg` ne contenant pas le bon chiffre ; deuxième essai faux → `revealed` et erreur comptée ; `visible()` faux avant l'étape (ligne produit invisible avant la bonne saisie du chiffre du quotient, chiffre abaissé invisible avant la dernière case de la différence) puis vrai ; `active()` n'expose jamais `after`-future ni la bonne valeur d'une case invisible ; `visible()` toujours vrai pour une soustraction ; mutations : pour chaque case obligatoire de 200 exercices, chaque chiffre faux donne un code attendu (jamais une exception) ; `diagnose` avec alt tableau et avec alt chaîne (anciens tests inchangés).
- [ ] **Step 2: Run** `node tests/t71.js` → FAIL.
- [ ] **Step 3: Implement** `run.visible`, `diagnose` (valeur tableau), nouveaux messages ; `sub-wrong` utilisé pour une différence fausse sans alt correspondant.
- [ ] **Step 4: Run** `node tests/t71.js` puis la suite complète.
- [ ] **Step 5: Commit** `feat(calc): déroulé et diagnostics de la division`.

### Task 4: État, hub et accès pour la 4ᵉ opération

**Files:**
- Modify: `core.js` (ligne ~171 `normCalc` : liste d'opérations ; `mergeCalc` si elle énumère les opérations), `atelier.js` (`ATL_NAMES`, `ATL_ICO`, `ATL_PAL`, hub), `app.js` (`atelierTileSub`, ~l.287), routes `#/calcul/div[/p]` si elles énumèrent les opérations
- Test: adapter `tests/t66.js`, `tests/t67.js`, `tests/t68.js` ; nouveau `tests/t72.js`

**Interfaces:**
- Consumes: `CALC_OPS` à 4 entrées (tâche 1).
- Produces: `ATL_NAMES.div = 'Division'`, `ATL_ICO.div = '➗'`, `ATL_PAL.div` = les 5 intitulés `['Un chiffre, sans reste', 'Un chiffre, avec reste', 'Quotient avec un zéro', 'Diviseur à 2 chiffres', 'Grands nombres']` ; `calcState('div')`, `calcFinish('div', p, ok)` fonctionnent comme les autres ; un hub à 4 cartes.

- [ ] **Step 1: Write the failing test** `tests/t72.js` : `calcState('div')` défauts ; `calcFinish('div',1,true)` ×5 → palier 2 ; `normCalc` accepte/borne `div` et ignore toujours une clé inconnue ; sauvegarde sans `div` (ancienne) fusionnée sans erreur ; fusion avec `div` des deux côtés suit les règles existantes (plus grand `p`, puis maîtrisé, puis `done`) ; hub : 4 cartes, route `#/calcul/div` ouvre l'écran, `atelierTileSub` mentionne `Division P<n>` quand elle a été commencée.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** les points ci-dessus (ajouts minimaux, sans toucher au comportement des 3 opérations existantes).
- [ ] **Step 4: Run** la suite complète ; adapter t66/t67/t68 seulement là où le nombre d'opérations est codé en dur.
- [ ] **Step 5: Commit** `feat(atelier): la division rejoint le hub et l'état`.

### Task 5: Dessin de la potence, saisie, CSS, version 3.41

**Files:**
- Modify: `atelier.js` (`gridHtml`, `atlInfo` libellés, écran d'exercice, récapitulatif de fin), `styles.css`, `core.js` (ligne 4), `sw.js` (ligne 1)
- Test: `tests/t73.js` (écran, 390 px), `tests/t2.js`, `tests/t68.js` (version)

**Interfaces:**
- Consumes: `grid.layout === 'div'`, `grid.div`, `cell.after`, `run.visible(id)`, `grid.answer`/`grid.rest`.
- Produces: `gridHtml` dessine la potence (trait vertical après le dividende, diviseur en haut à droite, trait horizontal sous le diviseur, quotient dessous ; lignes produit/différence en escalier alignées sur la colonne du nombre partiel) ; les cases dont `run.visible(id)` est faux ne sont **pas rendues** (la ligne n'apparaît qu'au moment voulu) ; après chaque saisie la case active est amenée dans la vue (`scrollIntoView` sans mouvement sous `prefers-reduced-motion`) ; le « 0 de liaison » (différence 0 suivie d'un chiffre abaissé) est estompé une fois validé et suivi d'un chiffre abaissé ; le reste final est lu dans `grid.rest` ; libellés accessibles du type « Quotient, centaine », « Produit du premier chiffre, unités », « Reste » (`role="group"`, pas de valeur dans le libellé avant le résultat) ; écran de fin : « quotient, reste » et « 504 = 5 × 100 + 4 » ; contraste ≥ 4,5:1 dans les 4 thèmes pour les états ok/ko/rev, la mise en évidence du nombre partiel et les traits.

- [ ] **Step 1: Write the failing test** `tests/t73.js` (style de t67 : jsdom + harness) : parcours à l'écran d'un exercice par palier avec pavé et clavier physique ; avant toute saisie aucune case produit/différence dans le DOM et aucune valeur attendue dans le DOM ; après la bonne saisie du quotient, la ligne produit apparaît ; 0 du quotient saisi pour 504 ÷ 5 ; écran de fin affiche quotient et reste ; deux exercices « Un autre » ; le plus large exercice du palier 5 (`terms:['48392','28']` et `['99999','97']` dans leur état final) : `grid-template-columns` ne dépasse pas 390 px de large (colonnes minimales × nombre de colonnes) ; `prefers-reduced-motion` ; version `3.41` dans core.js/sw.js/t2.
- [ ] **Step 2: Run** `node tests/t73.js` → FAIL.
- [ ] **Step 3: Implement** le rendu et le CSS (aucun défilement horizontal à 390 px ; cases ≥ 44 px de haut comme les autres ; un seul surlignage de nombre partiel) ; version 3.41.
- [ ] **Step 4: Visual check** avec Playwright/Chromium en `file://` à 390×667 pour : P1, P3 (504 ÷ 5 en cours et terminé), P4 (957 ÷ 28), P5 (48 392 ÷ 28) dans les 4 thèmes, états vide/faux/rempli ; regarder les captures (Read) ; sauvegarder dans le dossier `scratchpad/shots-div/` ; mesurer le contraste des cases ok/ko/rev et du surlignage.
- [ ] **Step 5: Run** la suite complète (« Tout passe ») puis commit `feat(atelier): potence de la division et version 3.41`.
