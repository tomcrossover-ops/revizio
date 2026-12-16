# Placer un point sur une droite — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à l'Atelier de géométrie une 5ᵉ famille `pla` : l'élève place un point sur une droite à repères (sur / hors d'un segment ou d'une demi-droite, milieu, deux contraintes), version 3.45.

**Architecture:** Moteur pur dans `geo.js` (indices entiers sur une droite portant 5 à 9 repères ; validité calculée par intervalles d'indices, jamais écrite à la main), nouveau mode de réponse `tap-mark` (réponse = id d'un repère `m0…`), rendu SVG des repères dans `geofig.js` (tous identiques), écran `geoscreen.js` (toucher + clavier + hub). Série de 6, 5 pour passer, état `db.activity.geo.pla` (même forme que les autres familles).

**Tech Stack:** JS vanilla sans build, jsdom (`tests/harness.js`), Playwright/Chromium en `file://` pour les captures.

**Spec:** `docs/superpowers/specs/2026-12-16-placer-un-point-design.md` (+ `2026-12-11-atelier-geometrie-design.md` pour le moteur, `.superpowers/sdd/2026-12-11-atelier-geometrie-lot2/final-review.md` pour les pièges déjà vus).

## Global Constraints

- Version **3.45** : `core.js` l.4 `APP_VERSION`, `sw.js` l.1 `VERSION`, `tests/t2.js`, `tests/t68.js` (motif), attentes de version de t73/t78/t79/t84/t87/t88… (grep `3\.44\.3`). Tout script nouveau déclaré dans `index.html`, `sw.js` ASSETS, la liste de `tests/harness.js` et la liste exacte de `tests/t3.js` (aucun nouveau script prévu : tout va dans `geo.js`, `geofig.js`, `geoscreen.js`).
- `genQ('pla', p, rng)` : `rng` injecté, aucune dépendance au DOM, arithmétique entière ; 50 essais puis repli déterministe par palier (`GEO_FALLBACK.pla`).
- **Aucune réponse devinable ni visible avant l'essai** : repères valables et non valables rendus de façon identique (mêmes balises, attributs, aria, ordre) ; aucun `data-*`, `title` ni `aria-label` ne dit « valable » ; le nombre de bonnes réponses n'est jamais publié ; messages d'erreur sans chiffre, sans lettre de point, sans notation, jamais la bonne valeur.
- Une bonne réponse = **tout repère valable** (plusieurs possibles) ; au palier 3 un seul.
- Série `GEO_SERIES = 6`, `GEO_PASS = 5`, `GEO_PALIERS = 4` inchangés ; 2 essais par question ; `geoFinish` une seule fois par question ; quitter ne compte pas ; essai libre déjà géré par `geoFinish` (3.44.3).
- Tout palier 1–4 jouable (essai libre) ; sauvegardes 3.44.3 valides sans la clé `pla` ; `normGeo/mergeGeo` (core.js) et le littéral de `GEO_FAMS` vérifiés par `tests/t76.js`.
- Ne pas modifier le rendu de `pts`, `dds`, `par`, `bis` (octet pour octet) ; ne pas affaiblir les tests existants.
- Textes : français, tutoiement, « sur », « hors de », notations `[AB]`, `[AB)`, `(AB)` ; 390 px sans défilement horizontal ; zones tactiles ≥ 44 px ; contrastes des 4 thèmes + Système ; `role="status"` pour les messages.
- Le quadrillage « droites obliques + intersection de deux droites » est déjà couvert par `par` P3 : le palier 4 de `pla` (deux contraintes sur une même droite) remplace l'intersection de la description (choix à signaler à Tom).

## Modèle de question (décisions)

- `fig` : `{ grid: null, view: {xmin:0,xmax:12,ymin:0,ymax:8}, points: [A, B (et C, D au palier 4)], objs: [{id:'d', kind:'line', a:'A', b:'B', name:''}], marks: [], cands: [{id:'m0',x,y}, …] }`. Les repères `cands` sont **alignés** : `cand[i] = O + i·S` (O, S entiers) ; les points nommés A, B, … sont posés sur des repères (même coordonnées).
- Palier 1–3 : droite **horizontale** (y ∈ 2..6), 9 repères `x = 2..10` (S = (1,0)). Palier 4 : droite horizontale ou oblique parmi `GEO_U = [[1,0],[2,1],[2,-1]]`, 5 à 7 repères (S = vecteur primitif × 1 ou 2 pour tenir dans la vue, au moins 2 unités du bord comme `GEO_IN23`).
- Question : `{ family:'pla', p, prompt, mode:'tap-mark', fig, answer: ['m3','m4',…] (ids valables, trié), alt: { code: [ids] }, explain, sol: { cands: answer }, key }`. `key` : chaîne déterministe (gabarit, indices, nombre et pas des repères, sans la réponse ni la hauteur). **`genQ(family, p, rng, avoid)`** : 4ᵉ paramètre facultatif lu par `pla` seulement (les autres familles l'ignorent) ; sans `avoid`, `genQ('pla', p, rng)` est une fonction pure de (p, rng) ; avec `avoid` (la `key` de la question précédente, que l'écran garde dans l'état de la série et passe en tâche 3), jamais deux questions de même `key` d'affilée (8 essais au plus ; le repli, atteint après 50 rejets, n'est pas varié). Aucun état de module. `checkQ(q, 'm4')` → `{ok:true}` ou `{ok:false, code, msg}` ; id inconnu ou non-chaîne → `RangeError`.
- Indices : A = a, B = b (b ≠ a), `s = sign(b − a)`. Conditions (validité par intervalles d'indices) : `seg(a,b)` = i entre a et b inclus ; `ray(a→b)` = `s·(i − a) ≥ 0` ; `out(seg)` = complément sur la droite ; `strictRay` etc. Les prompts et leur validité (**exactement ces gabarits**) :
  - P1 : « Place M sur le segment [AB]. » (valables : i dans [a,b], effectif |b−a|+1 ≤ 4) ; « Place M sur la droite (AB), mais pas sur [AB]. » (|b−a|+1 ≥ 5, valables = 9 − (|b−a|+1) ≤ 4).
  - P2 : « Place M sur la demi-droite [AB). » ; « Place M sur la droite (AB), mais pas sur la demi-droite [AB). » ; « Place M sur [AB), mais pas sur [AB]. » (valables : au-delà de B) ; « Place M sur la demi-droite [AB) et sur la demi-droite [BA). » (valables : le segment [AB], extrémités comprises ; gabarit borné ajouté après la tâche 1 pour que la position constante gagnante passe sous 45 %, poids 3/12 au palier 2 ; poids complets 2/12 `[AB)`, 4/12 `(AB)` hors `[AB)`, 3/12 `[AB)` hors `[AB]`, 3/12 borné : A et B valables au plus 5 fois sur 12 ; code d'erreur du borné : `pla-one-cond`). Chaque ensemble valable : 1 à 4 repères.
  - P3 : « Place le milieu M du segment [AB]. » (b − a pair, valable unique : (a+b)/2) ; « Place M pour que A soit le milieu de [MB]. » (valable unique : 2a − b, dans 0..8).
  - P4 (deux contraintes sur une droite à 4 points A, B, C, D, version finale après la revue de la tâche 2) : « Place M sur [AB] et sur [CD]. » (intersection de deux segments, 1 à 3 repères ; la demi-droite [AB) de la première version rendait C ou D valables 81 % du temps) ; « Place M sur la droite (AB), mais ni sur [AB] ni sur [CD]. » (complément de l'union, 1 à 3 repères atteints). Poids 4/10 et 6/10 ; « ni… ni » seulement avec 6 ou 7 repères et au moins autant de repères SANS lettre non valables que de valables (sinon « taper un repère sans lettre » réussissait 91 %) ; dispositions : horizontale pas 1 (5, 6, 7 repères), horizontale pas 2 (5), obliques (2, 1) et (2, −1) (5).
  - **Anti-devinette (sondes de t90, plafond 45 %)** : position constante depuis la gauche et depuis la droite, « toujours A/B/C/D », « un repère SANS lettre », « un repère AVEC lettre », « A ou B », « C ou D » (au hasard dans l'ensemble) ; palier 4 : meilleure règle de lettres choisie gabarit par gabarit ≤ 50 %. Paliers 1 et 2 : A et B sont des réponses légitimes de « sur [AB] » / « sur [AB) » (règle par gabarit : 60 à 64 %, non plafonnée).
- Hasard : orientation (A à gauche ou à droite de B), position de A/B, énoncé choisi au hasard ; **sonde** : la meilleure position constante (toujours le repère d'indice k) gagne ≤ 45 % des tirages d'un palier, et `answer` n'est jamais devinable par « le repère le plus proche de A/B/du milieu de la droite » ≥ 45 %.
- Codes de diagnostic (alt, jamais la bonne valeur, sans chiffre ni lettre) : `pla-wrong-side` (sur la droite mais de l'autre côté de l'origine), `pla-beyond-end` (au-delà de l'extrémité demandée), `pla-inside` (dans le segment alors qu'on le refuse), `pla-endpoint` (extrémité, demandée ou exclue à tort), `pla-near-mid` (un repère à côté du milieu), `pla-sym-side` (du mauvais côté de A au palier 3), `pla-one-cond` (respecte une seule des deux contraintes, palier 4), repli `pla-wrong-mark`.

---

## Review Focus

1. Une bonne réponse devinable par la position (toujours le repère de rang k, toujours le plus proche de B) : sonde statistique sur ≥ 400 tirages par palier, plafond 45 %.
2. Fuite de la réponse dans le DOM / les `aria-label` / les `data-*` / l'ordre des repères : scan HTML complet + contrôle positif (fuite injectée détectée), repères valables et non valables identiques.
3. Ambiguïté : un repère « presque sur » l'extrémité n'existe pas (repères entiers espacés ≥ 1 unité entière, A/B exactement sur des repères) ; énoncé dont deux lectures donnent deux ensembles différents (extrémité incluse ou non : les gabarits la nomment toujours explicitement) ; ensemble valable vide ou total interdit.
4. Interaction : toucher entre deux repères (aucun choisi, pas un essai consommé), double-tap, essai libre, quitter en cours, clavier (flèches pour passer d'un repère à l'autre, Entrée valide), focus visible, `role="status"`, 2 essais puis solution entourée.
5. Compatibilité : sauvegarde 3.44.3 sans `pla` valide ; 3.45 → 3.44.3 : clé `pla` inconnue conservée ou ignorée sans erreur (vérifier `git show <3.44.3>:core.js`) ; fusion multi-appareils ; sous-titre d'accueil « Prochain : … » compte maintenant 5 ateliers ; tuile sans régression sur `pts/dds/par/bis`.

---

### Task 1: Moteur `pla` — paliers 1 à 3, mode `tap-mark`, état

**Files:**
- Modify: `geo.js` (GEO_FAMS, GEO_MSG, GEO_GEN/GEO_OK/GEO_BUILD/GEO_FALLBACK, `geoCheckMark`, `GEO_CHECK`, `figCheck`)
- Modify: `core.js` (`normGeo`, `mergeGeo` : ajouter `'pla'` ; commentaire l.169)
- Test: `tests/t90.js` (nouveau, moteur pur), `tests/t76.js` (littéral de familles)

**Interfaces:**
- Consumes: `geoInt, geoCoin, geoPickOf, geoShuffle, geoLetters`, `figCheck(fig)`, `GEO_MSG`, `genQ`, `geoFinish`.
- Produces: `genQ('pla', 1..3, rng)` → question du « Modèle de question » ; `checkQ` accepte `mode:'tap-mark'` ; `GEO_FAMS` contient `'pla'` (`GEO_LIVE` inchangé dans cette tâche) ; `q.fig.cands` (tableau `{id,x,y}`) ; `geoFallback('pla', p)` pour p = 1..4 (le palier 4 est complété en tâche 2).

- [ ] **Step 1: tests rouges (t90)** — `genQ('pla',p,rng)` pour p = 1,2,3 sur 2 000 tirages chacun avec un rng graine : (a) `answer` recalculé indépendamment par une fonction écrite dans le test à partir de `fig.cands`, A, B et du texte du prompt (parser les 5 gabarits) est égal ; (b) 1 ≤ |answer| ≤ 4 (p3 : = 1) ; (c) toute réponse non valable renvoie `ok:false` avec un code connu de `GEO_MSG`, sans chiffre ni lettre de point dans `msg` ; (d) `checkQ(q,'zz')` et `checkQ(q,3)` → `RangeError` ; (e) cands alignés, distincts, dans la vue, A et B sur des repères ; (f) sonde de position constante ≤ 45 % ; (g) `genQ('pla',4,…)` hors périmètre de cette tâche (non testé) ; (h) `geoFallback('pla',1..3)` valides et déterministes ; (i) ni `fig` ni `prompt` ne contiennent la liste `answer`.
- [ ] **Step 2:** lancer `node tests/t90.js` : attendu FAIL (famille inconnue).
- [ ] **Step 3: implémenter** `geoGenPla(p, rng)`, `geoBuildPla(spec)`, `geoOkPla(q)` (vérifie en plus : ensemble non vide, non total, un seul gabarit reconnu, `explain` sans valeur), `geoCheckMark(q, resp)`, messages `GEO_MSG['pla-…']` (un message par code du « Modèle de question », texte pédagogique sans chiffre ni lettre), `GEO_FALLBACK.pla` (3 premiers paliers, palier 4 en tâche 2), entrée dans `GEO_CHECK`. `figCheck` accepte `fig.cands` (alignés, dans la vue, ≥ 1 unité d'écart, étiquettes sans chevauchement) sans modifier la validation des autres familles.
- [ ] **Step 4:** `core.js` : `normGeo/mergeGeo` avec `'pla'` ; `tests/t76.js` : mettre à jour les attentes (5 familles) + test qu'un export 3.44.3 sans `pla` s'importe ; `node tests/t90.js tests/t76.js` PASS.
- [ ] **Step 5:** suite complète `node tests/run-all.js 2>&1 | tail -3` → « Tout passe » ; commit `feat(geo): moteur de la famille pla (paliers 1 à 3)` avec les trailers du dépôt.

### Task 2: Palier 4 (deux contraintes) et durcissement du moteur

**Files:** Modify `geo.js`, `tests/t90.js`.

**Interfaces:**
- Consumes: Task 1 (`geoBuildPla`, `geoOkPla`, `geoCheckMark`, `GEO_FALLBACK.pla`).
- Produces: `genQ('pla', 4, rng)` (droites horizontales ou obliques `GEO_U`, 5 à 7 repères, 4 points A, B, C, D nommés sur des repères distincts) ; codes `pla-one-cond`, `pla-inside`.

- [ ] **Step 1: tests rouges** — palier 4 sur 2 000 tirages : réponses recalculées indépendamment (intersection `[AB)` ∩ `[CD]`, complément de `[AB] ∪ [CD]`), 1 ≤ |answer| ≤ 3 ou 4 selon le gabarit, A, B, C, D distincts et alignés, les quatre points non confondus avec le même repère, repères dans la vue avec marge ≥ 1 unité, étiquettes sans chevauchement (`geoLabelClash`), un repère respectant une seule contrainte reçoit `pla-one-cond`.
- [ ] **Step 2:** FAIL attendu. **Step 3:** implémenter `geoGenPla` palier 4 + repli palier 4 ; mutants de test (un mutant qui inverse `[AB)` en `[BA)`, un qui rend l'extrémité exclue, un qui renvoie `answer` complet) tués par t90.
- [ ] **Step 4:** sondes globales sur les 4 paliers (≥ 400 tirages chacun) : position constante ≤ 45 %, aucune question répétée 2 fois d'affilée, couverture de tous les gabarits (chacun tiré ≥ 1 fois sur 500) ; `tests/t90.js` PASS puis suite complète.
- [ ] **Step 5:** commit `feat(geo): palier 4 de la famille pla`.

### Task 3: Rendu, écran, hub, version 3.45

**Files:**
- Modify: `geofig.js` (rendu des `cands`, `figHit`/`figTouch` → `{cand}`, solution entourée, aria sans révélation)
- Modify: `geoscreen.js` (mode `tap-mark` : toucher, flèches/Tab, Entrée, 2 essais, anti-double-tap, `GEO_NAMES/GEO_SHORT/GEO_ICO/GEO_PAL`, hub `GEO_LIVE` + `pla`, sous-titre d'accueil, clé de l'intro du hub)
- Modify: `styles.css` (avant le bloc « Atelier de calcul », t67 exige ≥ 80 %), `core.js` l.4, `sw.js` l.1, tests de version
- Test: `tests/t91.js` (nouveau : écran, DOM sans fuite, clavier), `tests/t88.js`/captures

**Interfaces:**
- Consumes: Tasks 1-2 (`genQ('pla',…)`, `checkQ` mode `tap-mark`, `fig.cands`, `q.sol.cands`).
- Produces: route `#/geo/pla[/p]` ; hub à 5 cartes ; `figHit` renvoie `{ cand: 'm3' }` quand un toucher est à moins de 22 px d'un repère (ambiguïté entre deux repères : aucun) ; `ui.reveal.cands` entoure les repères valables.

- [ ] **Step 1: tests rouges (t91)** — écran jsdom : hub contient la carte `pla` (nom « Placer un point sur une droite », icône, palier, 4 pastilles) ; une question `pla` P1–P4 se joue au toucher sur le SVG (via `figTouch`) et au clavier (flèches, Entrée) ; mauvais repère → message nommé, 2ᵉ mauvais → solution entourée et question comptée une seule fois (`geoFinish`) ; toucher entre deux repères → message neutre sans essai consommé ; scan complet du HTML (tous attributs) avant réponse : les repères valables et non valables sont identiques (`outerHTML` normalisé hors `id`), aucun id/aria/data/title ne distingue, détecteur de contrôle positif (fuite injectée détectée) ; quitter en cours ne compte pas ; essai libre d'un palier non débloqué (3.44.3) fonctionne ; sous-titre d'accueil compte 5 familles.
- [ ] **Step 2:** FAIL attendu. **Step 3:** implémenter `geofig.js` (repères = petits anneaux identiques `class="gfig-cand"`, zone `data-cand` déclarative en `pointer-events:none` comme `data-obj`, tri par id, `aria-label` de la figure = contexte seulement « Droite avec les points A et B », aucun nombre) puis `geoscreen.js` (mode `tap-mark` réutilise la machinerie de `tap-object` : sélection d'un repère, bouton Valider, flèches/Tab pour parcourir, focus visible) et le hub.
- [ ] **Step 4:** version 3.45 partout (core.js, sw.js, t2, t68, t73, t78, t79, t84, t87, t88… : `grep -rn "3\.44\.3" . --include=*.js`) ; `styles.css` : règles de `.gfig-cand` + états sélectionné/entouré (forme ET couleur), 4 thèmes + Système, contrastes ≥ 3:1 ; captures Playwright `file://` à 390×667 : P1…P4, sélection, erreur, solution entourée, fin de série, sur Système, Anime, Parchemin ; « Valider » atteignable, pas de défilement horizontal ; t88 étendu (mise en page + contrastes).
- [ ] **Step 5:** `node tests/t91.js` PASS ; suite complète « Tout passe » (≈ 10 min, un seul run) ; 10 runs de t91 (flakiness) ; commit `feat(geo): famille pla (écran, hub), version 3.45`.

### Self-review (plan)

- Spec : objectifs 1–3 → tâches 1, 3 ; paliers 1–3 → T1, palier 4 → T2 (écart signalé : intersection de deux droites déjà dans `par` P3) ; hub/routes/état → T1 (core.js), T3 ; non-objectifs respectés (pas de glisser libre ni de coordonnées).
- Types : `cands`/`tap-mark`/`pla-*` identiques dans T1–T3 ; `q.sol.cands` produit par T1, consommé par T3.
- Proportion : plan ≈ spec ×4, limité aux décisions (gabarits, codes, seuils) sans corps de fonctions.
