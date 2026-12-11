# Atelier de calcul — opérations posées Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un écran « Atelier de calcul » où l'élève pose addition, soustraction et multiplication en colonnes, sur des nombres tirés au hasard, avec correction case par case, diagnostic nommé de l'erreur et paliers de maîtrise.

**Architecture:** Un module pur `calc.js` (générateur, grille attendue, diagnostics, déroulé d'un exercice, état de maîtrise ; aucun DOM, `rng` injecté) et un module d'écran `atelier.js` (routes, grille, pavé numérique). La progression vit dans `db.activity.calc` (portée par migrate, sauvegarde et fusion existantes). Chaque exercice terminé appelle `onQuizAnswered` et `markActivity`.

**Tech Stack:** JS vanilla sans build, CSS (variables de thème), tests jsdom (`node tests/run-all.js`).

**Spec:** `docs/superpowers/specs/2026-12-10-operations-posees-design.md` (y compris la section « Précisions »)

## Global Constraints

- Texte en français ; aucune dépendance ; aucune couleur en dur (variables du thème : `--primary --ok --ko --card --line --muted --text --bg`, `color-mix` pour les nuances, 4 thèmes) ; cibles tactiles ≥ 44 px ; 390 px sans défilement horizontal pour les nombres du palier le plus large ; mouvements seulement sous `prefers-reduced-motion: no-preference`.
- Nouveaux fichiers `calc.js` puis `atelier.js` : à déclarer dans `index.html` (avant `app.js`), `ASSETS` de `sw.js` et la liste de `tests/harness.js` (avant `app.js`) ; leurs fonctions utiles exposées dans `window.__t` du harnais.
- `calc.js` : fonctions pures, `rng` injecté (défaut `Math.random`), aucune lecture de `db` ni du DOM sauf dans la section « état » (Task 4) qui lit `db.activity.calc`.
- Constantes : `CALC_OPS = ['add','sub','mul']`, `CALC_MAXP = 5`, `CALC_SERIES = 5`, `CALC_PASS = 4`.
- Un exercice est **réussi** si aucune case n'a été fausse (même une case juste au second essai est une erreur) ; 2 essais par case ; le message d'erreur ne donne jamais la bonne valeur au premier essai ; la bonne valeur n'est montrée qu'au second échec.
- Retenues et emprunts : cases facultatives, jamais requises ; vides = valides ; remplies faux = erreur (une seule fois par case) ; un seul chiffre.
- Aucun changement de la notation, des packs, des exercices `calcul` existants ni de `recordQuizResults` (pas de cours associé).
- Version 3.40 : `APP_VERSION` (core.js:4), `VERSION` (sw.js:1) et tests/t2.js (~l.151, `Version installée : 3\.40`) identiques ; `node tests/run-all.js` finit par « Tout passe » avant tout commit ; ne jamais enchaîner commit et push sur un résultat non lu (`if … | tail -1 | grep -q "Tout passe"; then …`) ; pas de serveur HTTP en arrière-plan.

## Review Focus

- Chaque palier de chaque opération respecte ses propriétés sur 1000 tirages (carries/emprunts présents ou absents comme annoncé, résultat positif, nombre de chiffres), y compris `rng` dégénérés (tout 0, tout 0,999…) : jamais de boucle infinie, jamais de division par zéro.
- La grille attendue **recompose le bon résultat** : lire les chiffres des cases `digit` du résultat redonne `a+b`, `a−b` ou `a×b` (et la virgule des décimaux au bon rang).
- Saisies pathologiques : chiffre tapé hors de la case active, 2 chiffres collés, effacer au début, rafales de touches pendant la correction, exercice quitté en cours (aucune série ni XP touchés).
- Données : `activity.calc` absent, mal formé (`p` = 99, `r` = chaînes, `calc` = tableau), sauvegarde d'un appareil plus avancé fusionnée sur un plus ancien (jamais de régression de palier).
- Accessibilité et thèmes : case active visible sans couleur seule, annonces `role="status"`, lisible dans les 4 thèmes, pavé utilisable au pouce, le clavier du téléphone ne s'ouvre pas (cases non éditables par le clavier natif).

---

### Task 1: Générateur et grille attendue — addition et soustraction

**Files:**
- Create: `calc.js` (section générateur + grille)
- Modify: `index.html`, `sw.js` (ASSETS), `tests/harness.js` (liste + exposition)
- Test: `tests/t63.js`

**Interfaces:**
- Produces: `genOp(op: 'add'|'sub'|'mul', p: 1..5, rng?: () => number): Ex` avec `Ex = { op, p, terms: string[] (opérandes en chaînes de chiffres, avec une virgule « , » pour les décimaux), dec: number (nombre de décimales communes, 0 si entier) }` ; `solve(ex: Ex): Grid` avec `Grid = { width: number, lines: Line[], order: Cell[], answer: string }`, `Line = { label: 'carry'|'term'|'op'|'partial'|'result'|'borrow-top'|'borrow-bottom', cells: (Cell|null)[] }` (cases ou vides alignées sur `width` colonnes, de gauche à droite), `Cell = { id: string, kind: 'digit'|'carry'|'borrow-top'|'borrow-bottom'|'comma'|'given', expected: string, optional: boolean, alt: Record<string,string> }` ; `order` = cases **requises** à remplir, dans l'ordre de saisie (de droite à gauche) ; `answer` = résultat attendu en chaîne (« 8 342 » sans espace : « 8342 », virgule « , »).
- Les paliers add/sub suivent la spec ; ce task implémente `add` et `sub`, `genOp('mul', …)` lève une erreur « non implémenté » jusqu'à la Task 2.

- [ ] **Step 1: Write the failing test** `tests/t63.js` : pour chaque couple (`add`,`sub`) × palier 1 à 5, 1000 tirages avec un rng pseudo-aléatoire graine fixe (LCG défini dans le test) ; assertions : P1 add : aucune retenue et opérandes de 3 chiffres ; P2 : 3 chiffres, ≥ 1 retenue ; P3 : 4 à 5 chiffres, ≥ 2 retenues ; P4 : 3 termes de 3 à 4 chiffres, ≥ 1 retenue ; P5 : 2 décimaux de même nombre `dec` ∈ {1,2}, partie entière 1 à 3 chiffres, ≥ 1 retenue. P1 sub : a > b, 3 chiffres, aucun emprunt ; P2 : 3 à 4 chiffres, ≥ 1 emprunt ; P3 : 4 à 5 chiffres, une chaîne d'emprunt traversant ≥ 1 zéro du haut, b de 3 à 4 chiffres ; P4 : 5 à 6 chiffres, ≥ 2 emprunts ; P5 : décimaux de même `dec`, a > b, ≥ 1 emprunt. Pour chaque exercice : `solve(ex).answer` égale le résultat calculé par l'arithmétique JS (en entiers ×10^dec pour éviter les flottants) et la concaténation des cases `digit` de la ligne `result` (dans l'ordre d'affichage, virgule incluse) redonne `answer` ; `order` ne contient que des cases requises, triées de droite à gauche, et aucune case `optional` ; chaque case `carry` ou `borrow-*` porte `optional:true` ; `genOp` avec un rng constant 0 puis constant 0.999999 termine et respecte le palier ; `genOp('mul',1)` lève.
- [ ] **Step 2: Run it to verify it fails** : `node tests/t63.js` → échec (calc.js absent).
- [ ] **Step 3: Implement** `calc.js` (générateur chiffre par chiffre, qui construit les retenues/emprunts voulus plutôt que de tirer au hasard puis filtrer sans borne ; au plus 50 essais puis repli déterministe) et `solve` pour add/sub : grille avec lignes de retenues (au-dessus de la colonne suivante), termes, signe, résultat ; soustraction par **compensation** : case `borrow-top` « +10 » au-dessus du chiffre du haut et `borrow-bottom` « +1 » sous le chiffre du bas de la colonne suivante ; décimaux : colonne `comma` fixe (`kind:'given'`) ; `alt` des cases résultat prérempli pour les codes `carry-forgot` (chiffre sans la retenue), `carry-doubled`, `borrow-forgot` (emprunt non rendu), `reversed` (petit − grand posé à l'envers) quand ils diffèrent de `expected`. Déclarer `calc.js` dans `index.html`, `ASSETS` de `sw.js` et le harnais.
- [ ] **Step 4: Run** `node tests/t63.js` : PASS ; `node tests/run-all.js` : « Tout passe ».
- [ ] **Step 5: Commit** `feat(calc): générateur et grille posée, addition et soustraction`.

### Task 2: Multiplication (entiers, produits partiels, décimaux)

**Files:**
- Modify: `calc.js`
- Test: `tests/t64.js`

**Interfaces:**
- Consumes: `genOp`, `solve`, `Cell`, `Line`, `Grid` (Task 1).
- Produces: `genOp('mul', p, rng)` et `solve` pour `mul` : lignes `carry` (retenues du produit partiel courant), `term` (multiplicande), `term` (multiplicateur), `partial` (un par chiffre du multiplicateur, de droite à gauche ; la ligne du rang k ≥ 1 commence par k cases `digit` de décalage `expected:'0'` **requises**), puis, si plusieurs lignes partielles, ligne `carry` de la somme finale (facultatives) et ligne `result` ; pour P5 (`dec` ≥ 1, multiplicande décimal × multiplicateur entier de 1 chiffre) le calcul se fait sur les entiers et `Grid.comma = { after: number }` décrit la dernière étape : cases `comma-slot` (type `Cell.kind:'comma'`) entre chaque chiffre du résultat où l'élève doit toucher la position de la virgule ; `answer` contient la virgule au bon rang.

- [ ] **Step 1: Write the failing test** `tests/t64.js` : 1000 tirages par palier 1 à 5 (même LCG) ; P1 : multiplicande 2 à 3 chiffres (chiffre de tête ≥ 2) × 1 chiffre (2, 3 ou 4), aucune retenue ; P2 : 3 à 4 chiffres × 1 chiffre, ≥ 1 retenue ; P3 : 2 à 3 chiffres × 2 chiffres (11 à 99, jamais multiple de 10), ≥ 1 retenue ; P4 : 3 à 4 chiffres × 2 à 3 chiffres, ≥ 1 retenue ; P5 : décimal à 1 ou 2 décimales, partie entière 1 à 3 chiffres, × entier 2 à 9. `solve(ex).answer` égale le produit exact (arithmétique en entiers) ; la ligne partielle de rang k commence par k cases de décalage `expected:'0'` requises ; chaque ligne partielle recompose `a × chiffre_k` décalé ; `order` suit : produits partiels (de droite à gauche, ligne par ligne), puis résultat, puis (P5) la virgule ; aucun `order` ne contient de case facultative ; `alt` d'une case du produit contient `table` (autre chiffre des unités du produit) et `carry-forgot-mul` quand elles diffèrent ; la première case de décalage porte `alt['shift-zero']`. rng dégénérés (0, 0.999999) terminent et respectent le palier.
- [ ] **Step 2: Run it to verify it fails** : `node tests/t64.js` → échec (`mul` non implémenté).
- [ ] **Step 3: Implement** le générateur `mul` et `solve` (grille et `alt` comme décrit) ; réutiliser les utilitaires de la Task 1.
- [ ] **Step 4: Run** `node tests/t64.js`, `node tests/t63.js` puis `node tests/run-all.js` : PASS.
- [ ] **Step 5: Commit** `feat(calc): multiplication posée avec produits partiels et décimaux`.

### Task 3: Déroulé d'un exercice et diagnostics

**Files:**
- Modify: `calc.js`
- Test: `tests/t65.js`

**Interfaces:**
- Consumes: `Grid`, `Cell` avec `alt` (Tasks 1 et 2).
- Produces: `createRun(ex: Ex): Run` avec `Run = { grid: Grid, active(): Cell|null, type(digit: string): TypeResult, typeOptional(cellId: string, digit: string): TypeResult, done(): boolean, result(): { ok: boolean, errors: { cellId: string, code: string }[] } }` ; `TypeResult = { status: 'ok'|'wrong'|'revealed'|'done'|'ignored', code?: string, msg?: string, cell?: Cell }` (`ignored` : entrée non chiffre ou exercice terminé) ; `diagnose(cell: Cell, typed: string): string` (clé de `cell.alt` dont la valeur égale `typed`, sinon `'generic'`) ; `CALC_MSG: Record<string, string>` avec les clés `carry-forgot`, `carry-doubled`, `borrow-forgot`, `reversed`, `table`, `carry-forgot-mul`, `shift-zero`, `shift-column`, `comma`, `generic` (texte français, aucune bonne valeur dedans) ; `type()` : première erreur sur une case → `wrong` + code + msg, case reste active ; seconde erreur → `revealed` (la valeur attendue est écrite, erreur comptée, curseur avance) ; la dernière case réussie → `done` ; `typeOptional` : vide jamais appelé ; bonne valeur → `ok` ; mauvaise → `wrong` avec code (compté une seule fois par case, jamais bloquant, jamais `revealed`).

- [ ] **Step 1: Write the failing test** `tests/t65.js` : exercice add P2 fixé (`terms ['478','356']`) : suivre `order` en tapant les bonnes valeurs → `ok` puis `done`, `result().ok === true`, `errors` vide ; taper une valeur fausse correspondant à `alt['carry-forgot']` → `wrong` avec `code === 'carry-forgot'` et `msg === CALC_MSG['carry-forgot']`, la case reste active ; second échec → `revealed`, `result().ok === false` avec une seule erreur ; une case juste au second essai : `ok` mais l'exercice n'est pas réussi ; `typeOptional` : bonne retenue `ok`, retenue fausse `wrong` compté une fois (une seconde mauvaise frappe n'ajoute pas d'erreur), jamais `revealed` ; mul P3 fixé (`['47','36']`) : taper « 7 » sur la case de décalage (au lieu de 0) → code `shift-zero` ; sub fixé avec chaîne d'emprunt : taper le chiffre « à l'envers » → `reversed` ; entrées `'a'`, `''`, `'12'` → `ignored` et l'état n'a pas changé ; après `done`, toute frappe → `ignored` ; aucun `msg` ne contient le chiffre attendu de sa case (parcourir 200 exercices tirés, tous codes) ; `diagnose` renvoie `'generic'` pour une valeur sans alt.
- [ ] **Step 2: Run it to verify it fails** : `node tests/t65.js`.
- [ ] **Step 3: Implement** `createRun`, `diagnose`, `CALC_MSG` dans `calc.js` (le curseur saute les cases facultatives ; la case de virgule des décimaux P5 est tapée comme un choix de position : `type(String(index))`, vérifiée contre `Grid.comma`).
- [ ] **Step 4: Run** `node tests/t65.js` puis `node tests/run-all.js` : PASS.
- [ ] **Step 5: Commit** `feat(calc): déroulé d'un exercice posé et diagnostics nommés`.

### Task 4: Données de maîtrise, sauvegarde et fusion

**Files:**
- Modify: `calc.js` (section état), `core.js` (`migrate`, fusion `applyBackup`)
- Test: `tests/t66.js`

**Interfaces:**
- Consumes: `onQuizAnswered(ok)` (learn.js), `markActivity()`, `save()`, `db.activity`.
- Produces: `calcState(op): { p: 1..5, r: (0|1)[] (≤ 5), done: number, mastered: boolean }` (lit `db.activity.calc[op]` avec défauts `{p:1,r:[],done:0}`, `mastered` = P5 validé) ; `calcFinish(op, p, ok): { series: 'continue'|'passed'|'failed', p: number, r: (0|1)[] }` : appelle `onQuizAnswered(ok)` et `markActivity()` ; si `p` est le palier courant (`calcState(op).p`) ajoute `ok?1:0` à `r`, et à 5 résultats : ≥ `CALC_PASS` → `passed` (p + 1 plafonné à `CALC_MAXP`, `mastered` si le dernier palier est validé, `r` remis à `[]`), sinon `failed` (`r` remis à `[]`, même palier) ; si `p` est un palier **déjà débloqué plus bas**, seul `done` et `onQuizAnswered`/`markActivity` jouent (la série n'est pas touchée) ; `done` +1 dans tous les cas ; `save()`. `migrate` : `activity.calc` absent ou mal formé → `{}`, par opération `p` entier borné 1..5, `r` tableau de ≤ 5 valeurs 0/1, `done` entier ≥ 0, clés autres que `add/sub/mul` supprimées. Fusion : par opération, garder le côté au plus grand `p` puis, à égalité, au plus grand `done` ; `r` suit le gagnant ; jamais de régression de `p`.

- [ ] **Step 1: Write the failing test** `tests/t66.js` : défauts d'un `db` neuf ; série 5/5 réussies → `passed`, `p` 2, `r` []; 4/5 → passe ; 3/5 → `failed`, `p` inchangé, `r` []; P5 validé → `mastered` et `p` reste 5 ; rejouer un palier plus bas ne touche pas `r` mais incrémente `done` et l'objectif du jour (`questState().qs`) ; XP : +`XP_GAIN.quizOk` seulement si `ok` ; `migrate` : `calc` = `[]`, `p: 99`, `p: -3`, `r: ['x', 1, 1, 1, 1, 1, 1]`, clé inconnue → valeurs bornées ; sauvegarde → restauration identique ; fusion : appareil à `p:3` fusionné sur `p:1` → `p:3`, `r` du gagnant ; inverse : pas de régression ; aucune erreur jsdom.
- [ ] **Step 2: Run it to verify it fails** : `node tests/t66.js`.
- [ ] **Step 3: Implement** `calcState`, `calcFinish`, la normalisation dans `migrate` (core.js, près de `A.weeks`) et la fusion dans `applyBackup` (près de `A.league.rank`).
- [ ] **Step 4: Run** `node tests/t66.js` puis `node tests/run-all.js` : PASS.
- [ ] **Step 5: Commit** `feat(calc): paliers de maîtrise, sauvegarde et fusion`.

### Task 5: Écran de l'Atelier (hub, grille, pavé)

**Files:**
- Create: `atelier.js`
- Modify: `app.js` (routes `^/calcul$` et `^/calcul/(add|sub|mul)(?:/(\d))?$`), `styles.css` (bloc « Atelier de calcul », fin de fichier), `index.html`, `sw.js` (ASSETS), `tests/harness.js` (liste + exposition)
- Test: `tests/t67.js`

**Interfaces:**
- Consumes: `genOp`, `solve`, `createRun`, `CALC_MSG`, `calcState`, `calcFinish`, `mascot`, `mascotLine`, `esc`, `$app`, `toast`.
- Produces: `viewAtelier()` (hub : trois cartes d'opérations avec palier courant, barre `r.length / 5`, « Maîtrisé ✔ » par palier validé, lien Commencer) ; `viewAtelierRun(op, p?)` (exercice : grille, pavé, messages, récapitulatif final, « Un autre » ; `p` absent = palier courant ; `p` > palier débloqué → retour au hub) ; fonction pure de rendu `gridHtml(grid, run): string`.
- Rendu : cases `<button type="button" class="cell" data-id=… aria-label=…>` non éditables au clavier natif ; case active `.active` (contour, pas seulement la couleur), vertes `.ok`, rouges `.ko`, retenues `.opt` plus petites ; pavé `<div class="pad">` de boutons 0–9 et « ⌫ » (44 px) ; clavier physique : chiffres et retour arrière (écouteur retiré à la sortie de l'écran) ; message de diagnostic dans `<div role="status">` ; à la fin : `calcFinish`, récapitulatif des erreurs (une ligne par `code` en français), mascotte, bouton « Un autre » ; quitter en cours ne touche ni série ni XP ; grille lisible à 390 px (réduction de la taille des cases pour 6 colonnes et plus).

- [ ] **Step 1: Write the failing test** `tests/t67.js` (jsdom, harnais) : `#/calcul` affiche les trois opérations avec leur palier ; `#/calcul/add` ouvre un exercice de P1, grille et pavé présents, aucune `input` éditable ; résoudre l'exercice via le pavé en tapant les bonnes valeurs (lire `order` depuis le run exposé ou la grille) → récapitulatif « réussi », `calcState('add').done === 1`, `r` = [1] ; une erreur (retenue fausse) → message de diagnostic dans `[role=status]`, case `.ko`, bonne valeur absente du message ; deux erreurs sur une case → valeur révélée, exercice non réussi, `r` = [0] ; série de 5 réussites → palier 2 débloqué et message ; `#/calcul/add/2` avant déblocage → redirection vers le hub ; quitter en cours (`hashchange`) : `done` inchangé ; clavier physique : `keydown` « 7 » équivaut au pavé ; thèmes : `data-theme` anime et sombre sans erreur JS ; `h.errors` vide.
- [ ] **Step 2: Run it to verify it fails** : `node tests/t67.js`.
- [ ] **Step 3: Implement** `atelier.js`, les routes, le CSS (variables du thème, `prefers-reduced-motion`), les déclarations `index.html` / `sw.js` / harnais.
- [ ] **Step 4: Run** `node tests/t67.js` puis `node tests/run-all.js` : PASS.
- [ ] **Step 5: Commit** `feat(calc): écran de l'Atelier de calcul`.

### Task 6: Accès depuis l'accueil, version 3.40, vérification d'ensemble

**Files:**
- Modify: `app.js` (tuile « 🧮 Atelier de calcul » dans la grille de tuiles de `viewHome`, lien dans `viewRevise`), `core.js:4`, `sw.js:1`, `tests/t2.js` (~l.151 : `Version installée : 3\.40`)
- Test: `tests/t68.js`

**Interfaces:**
- Consumes: `viewAtelier` et les routes (Task 5), `calcState`.
- Produces: tuile d'accueil affichant le palier le plus avancé (ex. « Addition P3 · Soustraction P2 ») ou « Commence ici » ; version 3.40.

- [ ] **Step 1: Write the failing test** `tests/t68.js` : l'accueil contient un lien `#/calcul` ; l'écran Réviser aussi ; la tuile reflète `calcState` ; version 3.40 identique dans core.js, sw.js et t2.js ; `ASSETS` de `sw.js` contient `calc.js` et `atelier.js` ; `index.html` charge `calc.js` puis `atelier.js` avant `app.js`.
- [ ] **Step 2: Run it to verify it fails** : `node tests/t68.js`.
- [ ] **Step 3: Implement** la tuile, le lien, les trois versions ; vérifier que les tests de textes de l'accueil existants restent verts.
- [ ] **Step 4: Run** `node tests/run-all.js` : « Tout passe » (nouveaux fichiers inclus).
- [ ] **Step 5: Commit** `chore: version 3.40 — Atelier de calcul`, **sans pousser** : la revue finale de l'ensemble précède le push.
