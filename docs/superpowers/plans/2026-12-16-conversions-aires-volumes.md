# Conversions lot 2 (aires et volumes) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à l'Atelier de conversions les paliers 4 (aires, ha, a) et 5 (volumes et capacités, L ↔ dm³) dans le même tableau, version 3.46.

**Architecture:** `conv.js` passe d'une liste d'unités (une colonne par unité, rang = indice) à un modèle de colonnes : chaque famille est une liste de colonnes (sous-colonnes pour aires/volumes), une unité désigne la colonne de ses unités ; le reste du moteur (ordre de saisie, frontière, lecture, diagnostics) est inchangé car chaque colonne vaut toujours 10 fois la suivante. `convscreen.js` dessine un en-tête à deux niveaux (+ rangée des capacités) ; `CONV_LIVEP` passe à 5.

**Tech Stack:** JS vanilla sans build, jsdom (`tests/harness.js`), Playwright/Chromium en `file://` pour les captures.

**Spec:** `docs/superpowers/specs/2026-12-16-conversions-aires-volumes-design.md` (+ `2026-12-15-atelier-conversions-design.md` ; contrat du run en tête de `conv.js` ; pièges déjà vus : `.superpowers/sdd/2026-12-15-atelier-conversions-lot1/final-review.md`).

## Global Constraints

- Version **3.46** : `core.js` l.4 `APP_VERSION`, `sw.js` l.1 `VERSION`, `tests/t2.js`, `tests/t68.js` (motif), attentes de version de t73/t78/t79/t84/t87/t88… (grep `3\.45`). Aucun nouveau script (tout dans `conv.js`, `convscreen.js`, `styles.css`) ; si un test est ajouté il l'est dans `tests/run-all.js` selon le même mécanisme que les autres.
- Contrat du run inchangé : unités d'abord, frontière toujours demandée (≥ 3 positions, hasard ≤ 1/3 sur la position), lecture sans longueur publiée, refus des zéros inutiles, zéros de tête/complément placés par l'élève, virgule de départ barrée, 2 essais par case, un seul `convFinish`, `active()` et les `cell` neutres.
- Colonnes : au plus 8 colonnes affichées (44 px chacune à 390 px, sans défilement horizontal) ; `pad` : jusqu'à 3 colonnes vides à gauche et 2 à droite quand elles existent.
- **Table des exposants (test indépendant, écrite à la main)** : exposant d'une sous-colonne = 10^(2·n) pour les aires (km² 6, hm² 4, dam² 2, m² 0, dm² −2, cm² −4, mm² −6 sur la colonne des unités ; la colonne des dizaines vaut ×10 de la colonne des unités du même nom) ; volumes : 10^(3·n) (m³ 0, dm³ −3, cm³ −6 sur la colonne des unités ; centaines et dizaines ×100 et ×10) ; ha = hm² (4), a = dam² (2) ; hL, daL, L (= colonnes c, d, u de dm³ : 2, 1, 0 → en m³ : −1, −2, −3 ; L = dm³ = −3), dL, cL, mL (= colonnes c, d, u de cm³ : −4, −5, −6 ; mL = cm³ = −6).
- Unités utilisées (départ/arrivée) : P4 m², dm², cm², mm², dam² (a), hm² (ha), km² ; P5 m³, dm³, cm³, hL, daL, L, dL, cL, mL. `L` et `dm³` partagent une colonne (de même `mL` et `cm³`) : jamais ensemble dans une même question. Chaque question reste dans UNE famille (`area` ou `volume`). Les paliers 1 à 3 et les familles `length/mass/capacity` du lot 1 ne changent pas (rendu octet pour octet, mêmes tirages à graine égale).
- Textes en français, tutoiement, symboles m², dm², cm², mm², km², m³, dm³, cm³, hL, daL, L, dL, cL, mL, ha, a corrects (exposants « ² » et « ³ » en caractère Unicode) ; messages d'erreur sans chiffre, sans bonne valeur.
- Sauvegardes : `db.activity.conv` inchangé (`p ≤ 5`, `m` au palier 5) ; une sauvegarde 3.45 reste valide ; une 3.45 qui reçoit une sauvegarde au palier 4/5 la plafonne sans perdre `p` (vérifier le vrai comportement avec `git show <3.45>:conv.js` et le dire).

## Review Focus

1. Justesse mathématique : résultat canonique juste sur des milliers de tirages P4/P5 recalculés avec la table des exposants (BigInt/chaînes), jamais deux unités de la même colonne, ha/a bien alignés, L ↔ cm³ via les colonnes (1 L = 1000 cm³), valeur qui tient dans les colonnes (≤ 5 chiffres au résultat).
2. Non devinable / pas de fuite : colonne des unités fixée par l'énoncé, frontière ≥ 3 positions avec hasard ≤ 1/3 (y compris quand il y a peu de colonnes), aucune longueur de résultat ni colonne d'arrivée dans le DOM avant la pose ; en-tête à deux niveaux identique pour toutes les colonnes.
3. Erreurs typiques : un seul rang par unité (« × 10 » au lieu de « × 100 »), 1 L = 1 m³, chiffre des unités dans la mauvaise sous-colonne : les codes ne se déclenchent que dans la situation réelle, sans chiffre dans le message.
4. Écran : 8 colonnes à 390 px ET 320 px (sans défilement horizontal, texte des en-têtes d'unité lisible, rangée des capacités), « Terminé » atteignable à 667 px, 4 thèmes + Système.
5. Compatibilité : palier ≥ 4 depuis une sauvegarde 3.45 (`convShown`), essai libre jusqu'au palier 5, maîtrise au palier 5 (`m`), fusion multi-appareils, tuile d'accueil et hub (libellés P4/P5), aucune régression des paliers 1 à 3.

---

### Task 1: Moteur — modèle de colonnes, familles `area` et `volume`, paliers 4 et 5

**Files:**
- Modify: `conv.js` (`CONV_UNITS` → modèle de colonnes ; `convGeom`, `convOk`, `convDraw`, `convFallback`, `genConv`, `solveConv`, messages `CONV_MSG`, `CONV_LIVEP` = 5)
- Modify: `core.js` (commentaire/littéraux de normConv si besoin)
- Test: `tests/t85.js` (moteur : étendre), `tests/t86.js` (état), `tests/t92.js` (nouveau : table des exposants et tirages P4/P5)

**Interfaces:**
- Consumes: contrat du run de `conv.js` (en-tête du fichier), `genConv(p, rng)`, `solveConv(ex)`, `createConvRun(ex)`.
- Produces: `genConv(4|5, rng)` → `ex` avec `family` ∈ `'area'|'volume'`, `from.unit`/`to.unit` parmi les unités ci-dessus ; `CONV_COLS[family]` (liste de colonnes `{ unit?, sub?, aliases?: string[] }`, plus grande → plus petite) ; `run.layout.cols[i] = { unit, sub, aliases }` (neutres : aucune information sur la réponse) ; `CONV_LIVEP = 5` ; messages `CONV_MSG['one-rank-per-unit']`, `['volume-capacity']` (noms libres, voir diagnostics) ; `convFallback(4|5)`.

- [ ] **Step 1: tests rouges** (t92 + t85/t86) : (a) table des exposants écrite dans le test ; pour 5 000 tirages P4 et 5 000 P5, la réponse = valeur de départ × 10^(exposant départ − exposant arrivée) calculée en BigInt/chaînes, forme canonique ; (b) départ ≠ arrivée, même famille, jamais deux unités de la même colonne ; (c) `run.layout.cols` : nombre de colonnes ≤ 8, pas d'information sur la réponse ; (d) parcours complet d'un run P4 et P5 (placer → frontière → lire → finish) avec l'oracle, 2 essais, révélation ; (e) hasard de la frontière ≤ 1/3 (la meilleure position constante gagne ≤ 40 %) sur ≥ 500 tirages/palier ; (f) `CONV_LIVEP === 5` ; `convState/convFinish` jouent P4 et P5 et peuvent maîtriser (m) ; (g) régression : les tirages P1–P3 à graine égale sont identiques à ceux de HEAD (empreinte).
- [ ] **Step 2:** `node tests/t92.js` FAIL attendu.
- [ ] **Step 3: implémenter** `CONV_COLS` (area : km², hm², dam², m², dm², cm², mm² × 2 sous-colonnes `d`,`u`, `ha` alias de la colonne `u` de hm², `a` de dam² ; volume : m³, dm³, cm³ × 3 sous-colonnes `c`,`d`,`u`, aliases `hL, daL, L` sur c,d,u de dm³ et `dL, cL, mL` sur c,d,u de cm³ ; length/mass/capacity inchangées sous la même forme) ; rang = indice de colonne ; `convGeom/convOk/convDraw/convFallback/genConv/solveConv` généralisés ; palier 4 = `area`, palier 5 = `volume` ; énoncés de P4/P5 : écart de 1 à 3 unités de surface/volume pour P4 (2 à 6 colonnes), P5 de 1 à 2 unités de volume ou capacité↔volume ; valeurs entières ou décimales comme au palier 3 ; codes de diagnostic : `one-rank-per-unit` (frontière qui correspond à un décalage d'une seule colonne par unité), `volume-capacity` (frontière 1 L = 1 m³) en plus des codes existants.
- [ ] **Step 4:** `node tests/t92.js tests/t85.js tests/t86.js` PASS ; mutants (table d'exposants fausse, unités confondues, un rang par unité) tués ; suite complète « Tout passe ».
- [ ] **Step 5:** commit `feat(conv): aires et volumes (moteur, paliers 4 et 5)`.

### Task 2: Écran, hub, version 3.46

**Files:**
- Modify: `convscreen.js` (en-tête à deux niveaux, rangée des capacités, libellés P4/P5, accès aux paliers 4 et 5), `styles.css` (avant le bloc « Atelier de calcul » : t67 exige que ce bloc commence après 80 %), `core.js` l.4, `sw.js` l.1, tests de version
- Test: `tests/t87.js` (écran : étendre), `tests/t88.js` (mise en page/contrastes)

**Interfaces:**
- Consumes: Task 1 (`run.layout.cols[i] = { unit, sub, aliases }`, `CONV_LIVEP = 5`).
- Produces: route `#/conv/4` et `#/conv/5` ; hub avec 5 pastilles de palier ; libellés « Aires : m², dm², cm², ha… » et « Volumes et litres : m³, dm³, L… ».

- [ ] **Step 1: tests rouges** — hub : 5 paliers jouables, libellés ; écran P4 et P5 : en-tête à deux niveaux (nom d'unité sur ses sous-colonnes, d/u ou c/d/u, rangée des capacités au palier 5), identique pour toutes les colonnes ; parcours complet à l'écran, virgule de départ barrée, 2 essais, `convFinish` une seule fois ; scan de fuite (aucune colonne d'arrivée ni longueur dans le DOM avant la pose, contrôle positif) ; 8 colonnes à 390 et 320 px sans défilement horizontal ; `t88` : contrastes des en-têtes dans les 4 thèmes + Système.
- [ ] **Step 2:** FAIL attendu ; **Step 3:** implémenter le rendu (largeur 44 px par colonne, filets entre unités, rangée des capacités sous le dm³ et le cm³, `aria-label` de colonne = unité + sous-colonne sans révéler la réponse) ; version 3.46 partout (`grep -rn "3\.45" . --include=*.js`) ; captures `file://` à 390×667 puis 320 px, thèmes Système/Anime/Parchemin, ≥ 8 vues (P4, P5, sélection, erreur, solution, fin de série, hub) regardées avec Read.
- [ ] **Step 4:** `node tests/t87.js tests/t88.js` PASS, t87 10 fois de suite ; suite complète « Tout passe » (≈ 10 min, un seul run) ; commit `feat(conv): aires et volumes (écran, hub), version 3.46`.
