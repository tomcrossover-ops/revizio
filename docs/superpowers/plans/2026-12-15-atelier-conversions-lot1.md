# Atelier de conversions — lot 1 (3.44) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Livrer l'Atelier de conversions (paliers P1 à P3 : longueurs entières, masses et capacités entières, décimaux dans les deux sens) avec tableau de conversion interactif ; version 3.44.

**Architecture:** `conv.js` (pur, `rng` injecté, nombres traités en **chaînes de chiffres**, jamais en flottants) génère un exercice et sa grille attendue, et porte un « run » de correction par case (même API que `createRun` de calc.js) ; une section « état » (seule à lire `db`) gère paliers et séries ; `convscreen.js` porte le hub, les routes et l'écran. Normalisation et fusion via `normSeries/mergeSeries` (core.js).

**Tech Stack:** JS vanilla sans build, jsdom (tests/harness.js), Chromium/Playwright `file://` pour les captures.

**Spec:** docs/superpowers/specs/2026-12-15-atelier-conversions-design.md. **Modèles à imiter :** calc.js (`genOp`, `solve`, `createRun`, `diagnose`, `CALC_MSG`, `calcState/calcFinish` avec essai libre), atelier.js (grille, pavé, hub, récapitulatif), geoscreen.js (hub à paliers jouables, garde anti double-tap, focus, `role=status`), core.js (`normSeries/mergeSeries/normGeo/mergeGeo`).

## Global Constraints
- `node tests/run-all.js` doit finir par « Tout passe (N fichiers) » avant tout commit ; jamais de `git push` ; commits en français terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` puis `Claude-Session: https://claude.ai/code/session_01PXnVgGLoLsJnSoiSiXW8vN`. Aucun serveur HTTP en arrière-plan.
- Version **3.44** : core.js l.4, sw.js l.1, tests/t2.js, motif t68, attentes de version de t79 et tests de géométrie (voir le commit 5ee08bd pour la liste). Nouveaux scripts (`conv.js`, `convscreen.js`) déclarés dans index.html, sw.js `ASSETS`, tests/harness.js et la liste exacte de tests/t3.js.
- Moteur pur : aucune dépendance DOM, `rng` injecté (tolère un rng dégénéré : 0, 0,999…, ≥ 1, NaN), **aucun flottant** pour décider ou calculer une valeur (chaînes décimales), génération bornée (≤ 50 tentatives) avec repli déterministe par palier.
- Messages d'erreur nommés **sans jamais donner la bonne valeur** (ni aucun chiffre) ; explication seulement après le second échec ; aucune bonne case visible avant l'essai (DOM, `aria-label`, `data-*`, `title`, ordre des choix) ; clés `alt`/`expected`/`answer` jamais sérialisées dans le DOM.
- Essai libre : tous les paliers disponibles (P1–P3) sont jouables ; au-dessus du palier débloqué, `convFinish` ne change ni `p`, ni `r`, ni `m`, incrémente `done` ; RangeError seulement pour p non entier ou hors 1..`CONV_LIVEP` (3 au lot 1).
- Une question terminée = `onQuizAnswered(ok)` + `markActivity()` (ok = aucune erreur) ; quitter en cours ne compte pas ; une seule comptabilisation par exercice.
- Séries de **5**, **4** réussies pour monter (comme le calcul) : `CONV_SERIES=5`, `CONV_PASS=4`, `CONV_MAXP=5` (P4–P5 non disponibles : `CONV_LIVEP=3`, `m` seulement à `p === CONV_MAXP`, donc impossible au lot 1).
- Ne pas modifier le comportement de l'Atelier de calcul ni de géométrie (leurs tests ne changent pas, hormis les attentes de version).
- t67 : tout CSS ajouté **avant** le bloc « Atelier de calcul » de styles.css (le bloc doit rester au-delà de 80 % de la feuille ; il est à ~82 %) ; si l'ajout fait basculer ce seuil, réorganiser plutôt que d'assouplir t67 sans le dire.
- Accessibilité : `role=status` pour les messages, focus visible, `prefers-reduced-motion`, cases ≥ 44 px, 390 px sans défilement horizontal, contrastes ≥ 4,5:1 (texte) / ≥ 3:1 (graphique), 4 thèmes + système sombre.

## Décisions de conception du lot 1 (rulings du contrôleur ; Tom peut ajuster)
- **Unités** (rang décroissant) : longueurs `km hm dam m dm cm mm` ; masses `t q kg hg dag g dg cg mg` ; capacités `hL daL L dL cL mL`. Le tableau des masses affiche toutes ses colonnes, `q` (quintal) comprise, mais `q` n'est **jamais** une unité de départ ni d'arrivée (le quintal n'est pas utilisé en lot 1) ; `t ↔ kg` saute donc deux colonnes dont `q`. Le tableau n'affiche que les colonnes utiles à l'exercice (de la plus forte unité à la plus faible entre départ, arrivée et chiffres du nombre).
- **Une question** : `{ p, family, from:{value, unit}, to:{unit}, digits, cols }`. `value` est une chaîne décimale canonique (virgule « , », pas de zéro inutile en tête hors « 0, », pas de zéro final après la virgule). Résultat canonique de même forme.
- **P1** : longueurs, valeur entière 1..999 (ou 1..99 pour km↔m), unités adjacentes ou à 2–3 rangs ; sens descendant (m→cm, km→m, cm→mm) majoritaire, ascendant (cm→m) possible seulement si le résultat reste entier. **P2** : masses et capacités entières, mêmes règles, `t↔kg`, `hL↔L`, `L↔cL`, `L↔mL`. **P3** : valeurs décimales (1 à 3 décimales) **et** sens montant avec résultat décimal ; écart de 1 à 4 rangs ; au plus 5 chiffres au résultat. Chaque palier mélange les trois grandeurs (P1 seulement les longueurs).
- **Étapes du tableau** (le « run » est une suite de cases dans cet ordre, chaque case vérifiée dès qu'un chiffre est tapé, 2 essais par case, au 2ᵉ échec la valeur est révélée) :
  1. **Placer** : une case par colonne, de **gauche à droite**, depuis la colonne du chiffre le plus fort du nombre de départ jusqu'à la colonne de l'**unité d'arrivée** (incluse). Le chiffre attendu est celui du nombre de départ pour cette colonne, ou `0` si le nombre n'a pas de chiffre dans la colonne (zéros de complément). Les colonnes à gauche du nombre ne sont pas demandées. La virgule du nombre de départ n'est jamais demandée ; elle est dessinée **après** que la dernière colonne de l'unité de départ est remplie.
  2. **Lire** : le résultat est saisi chiffre par chiffre de gauche à droite (cases du nombre canonique d'arrivée, `0` initial compris pour « 0,5 »), puis, si le résultat est décimal, la **position de la virgule** est choisie parmi les positions proposées (case neutre `comma-choice`, comme le calcul P5 : aucun indice de la bonne position).
- **Diagnostics** (`CONV_MSG`, jamais de chiffre) : `shift-column` (chiffre de la colonne voisine), `zero-forgot` (0 attendu, autre chiffre tapé… ou inversement), `wrong-digit` (autre chiffre du nombre dans la mauvaise colonne), `unit-confused` (a lu dans l'unité de départ : la lecture reprend les chiffres jusqu'à la colonne de départ), `comma` (virgule mal placée d'un rang ou plus), `reversed-direction` (a lu comme si on multipliait au lieu de diviser, ou l'inverse), `generic`. Chaque case calcule ses `alt` (valeurs fausses typiques → code).
- **Hub** : une carte par palier disponible (1..3), palier courant, série n/5, tous cliquables ; au-dessus du palier débloqué = « Essai libre du palier N : ta progression n'est pas modifiée. » ; récapitulatif de série (palier validé / à recommencer), « Rejouer », « Retour à l'Atelier ». Mini-série locale pour rejeu/essai libre comme geoscreen.js.
- **Accès** : route `#/conv` et `#/conv/<p>` ; tuile « 📏 Atelier de conversions » sur l'accueil (sous-titre : « Commence ici », « Palier n » ou « Maîtrisé ✔ ») et bouton dans Réviser ; regex `area` et mode concentré d'app.js à étendre (voir comment `geo` y a été ajouté).
- **Pavé** : chiffres 0–9, effacer ; touche « , » seulement pour la saisie du résultat décimal si le constructeur choisit la saisie de virgule ; sinon choix de position (décision ci-dessus : choix de position, donc **pas** de touche « , »).

---

### Task 1: Moteur `conv.js` (génération, grille, run, diagnostics)

**Files:** Create `conv.js`, `tests/t85.js` ; Modify `tests/harness.js` (exposer le moteur), `index.html`, `sw.js` (`ASSETS`), `tests/t3.js` (liste exacte).

**Interfaces:**
- Produces : `CONV_UNITS` (familles et rangs), `genConv(p, rng) → Ex` (p = 1..3, RangeError sinon), `solveConv(ex) → Grid { cols:[{unit}], place:[cells], read:[cells], comma?: {slots, after}, answer }` (cellules `{ id, kind, expected, alt }`), `createConvRun(ex)` avec la même API que `createRun` de calc.js (`active()` NEUTRE `{ id, kind }` sans `expected`/`alt`, `type(digit)` → `{status:'ok'|'wrong'|'revealed'|'done'|'ignored', code?, msg?, cell}`, `typeComma(i)` pour le choix de virgule, `state(id)`, `done()`, `result()` → `{ ok, errors }`), `CONV_MSG`, `convFallback(p)`.
- [ ] **Step 1: Tests `tests/t85.js`** : ≥ 1000 tirages par palier avec recalcul **indépendant** dans le test (conversion en entiers/chaînes, sans flottants) : résultat correct, canonique (pas de zéro final après la virgule, pas de zéro de tête inutile), unités d'une même famille et distinctes, bornes de chiffres, cases `place` = nombre de colonnes attendu, zéros de complément, sens montant/descendant, aucune question à réponse ambiguë ; parcours complet réussi d'un run (type tous les bons chiffres → `done`, `result().ok`) ; erreurs typiques : chaque `alt` produit le code annoncé (mutations sur chaque code), 2ᵉ échec révèle ; `active()` ne contient ni `expected` ni `alt` ; messages sans chiffre ni bonne valeur ; repli valide pour p=1..3 ; RangeError pour p=0, 4, 1.5, 'x' ; reproductibilité à `rng` égal ; rng dégénérés ; pureté (aucun DOM/`db`).
- [ ] **Step 2:** `node tests/t85.js` → FAIL. **Step 3:** implémenter. **Step 4:** t85 puis suite complète. **Step 5:** Commit `feat(conv): moteur de l'atelier de conversions`.

### Task 2: État — paliers, séries, essai libre, sauvegarde

**Files:** Modify `conv.js` (section « État », seule à lire `db`), `core.js` (`normConv`/`mergeConv` branchés dans `migrate` et `applyBackup` à côté de `normGeo`/`mergeGeo`, via `normSeries/mergeSeries`), `tests/harness.js` ; Create `tests/t86.js`.
**Interfaces:** `convState() → { p, r, done, mastered }`, `convFinish(p, ok) → { series, p, r }` (essai libre, RangeError hors 1..`CONV_LIVEP`), `db.activity.conv = { p, r (≤ 4), done, m? }`.
- [ ] **Step 1: Tests `tests/t86.js`** (modèle : t76 et t69–t70) : défauts, série passée (4/5) → palier suivant, série ratée, `p` ne dépasse jamais `CONV_MAXP`, essai libre ne change pas p/r/m mais `done`+1 et XP/objectif comme un rejeu, RangeError, un seul `onQuizAnswered` par appel, sauvegarde sans `conv` valide, import hostile/corrompu (valeurs aberrantes, HTML, tableaux géants) sans effet, fusion multi-appareils (plus grand `p`, puis `done`, sans régression), aller-retour export/import identique, `normCalc`/`normGeo` inchangés (non-régression par comparaison de sorties avant/après sur 5000 entrées aléatoires).
- [ ] **Steps 2–5** : FAIL → implémenter → suite complète → Commit `feat(conv): paliers, séries et sauvegarde de l'atelier de conversions`.

### Task 3: Écran — hub, routes, tableau interactif, accès

**Files:** Create `convscreen.js`, `tests/t87.js` ; Modify `app.js` (routes, regex area/focus, tuile d'accueil, bouton Réviser), `index.html`, `sw.js`, `tests/harness.js`, `tests/t3.js`, `styles.css` (avant le bloc Atelier de calcul).
**Interfaces:** `viewConv()` (hub), `viewConvRun(pArg)`, `convTileSub()`.
Écran de question : énoncé (« 2,35 km = ? m »), tableau (colonnes d'unités, case active surlignée, cases ≥ 44 px, virgule dessinée une fois l'étape « Placer » terminée), pavé numérique + clavier physique, message `role=status` (diagnostic nommé), choix de position de virgule (boutons ≥ 44 px, ordre fixe de gauche à droite), 2 essais par case, révélation au 2ᵉ échec, récapitulatif des erreurs à la fin, « Un autre » / « Retour à l'Atelier », mini-série locale pour rejeu et essai libre, `convFinish` appelé **une seule fois** par exercice, quitter ne compte pas, écouteurs clavier retirés à la sortie, garde anti double-tap (contournable par `REVIZIO_NOGUARD` en test), focus après chaque case, Entrée/clavier depuis l'élément focalisé.
- [ ] **Step 1: Tests `tests/t87.js`** (modèle : t78/t83) : parcours complet de séries pour P1, P2, P3 via le pavé et le clavier ; 2 essais, révélation, explication ; aucune bonne case/valeur dans le DOM avant la fin (scan du HTML complet : texte et tous attributs, avec un détecteur de contrôle qui prouve qu'il voit une fuite injectée) ; `convFinish` une fois par exercice ; quitter ne compte pas ; essai libre ; hub à 3 cartes ; routes `#/conv`, `#/conv/<p>` (p hors 1..3 → hub) ; tuile d'accueil + bouton Réviser ; mode concentré actif sur `#/conv/…` ; écouteurs retirés (compteur) ; version intacte.
- [ ] **Steps 2–5** : FAIL → implémenter → suite complète → Commit `feat(conv): hub et écran de l'Atelier de conversions`.

### Task 4: Version 3.44, contrôle visuel, accessibilité

**Files:** `core.js` l.4, `sw.js` l.1, `tests/t2.js`, `tests/t68.js` (motif), attentes de version des tests de géométrie (t78, t79 et celles listées par le commit 5ee08bd) ; au besoin `styles.css`, `convscreen.js` ; Create `tests/t88.js` (pas de défilement horizontal à 390 px, contrastes des états du tableau dans les 4 thèmes + système sombre).
- [ ] **Step 1:** test de version 3.44 partout et contrastes (échouent). **Step 2:** FAIL. **Step 3:** passer la version ; captures Chromium `file://` 390×667 dans les 4 thèmes + système sombre : hub ; P1 (placer, case fausse + message, lire, solution révélée) ; P2 ; P3 décimal avec choix de virgule ; **regarder chaque type d'écran** (Read) et corriger les chevauchements, débordements, illisibilités, pavé qui masque le tableau, bouton atteignable à 667 px ; dépôt dans `/tmp/claude-0/-home-claude/9f31e48c-3335-5016-ba53-b25dd9d4bbc6/scratchpad/shots-conv/`. **Step 4:** suite complète deux fois « Tout passe ». **Step 5:** Commit `feat(conv): version 3.44, contrôle visuel de l'atelier de conversions`.

## Review Focus
- **Corrigé juste** : conversions décimales exactes (chaînes), zéros de complément, forme canonique du résultat, pas de flottant ; jamais deux réponses possibles (virgule, zéros finals) ; unités toujours de la même famille.
- **Pas devinable** : position de la virgule parmi ≥ 3 positions ; une case fausse ne se corrige pas par balayage évident ; aucun indice par l'ordre ou le nombre de cases (la longueur du tableau ne doit pas révéler le résultat : tester que le nombre de colonnes affichées ne donne pas le nombre de chiffres du résultat de façon exploitable, ou l'accepter explicitement dans le rapport).
- **Fuites** : `expected`/`alt`/`answer` jamais dans le DOM avant la fin ; aria-label du tableau = contexte seulement.
- **Saisie** : touche répétée, chiffre hors case, effacer, double-tap, clavier physique, paste.
- **Sauvegarde** : ancienne sauvegarde sans `conv`, `conv` corrompu/hostile, restauration entre appareils.
- **Régression** : calcul et géométrie (états, écrans, tests), tuile d'accueil, regex area/focus, sw.js.
