# Atelier de géométrie — lot 1 (3.42) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Livrer le moteur de figures, le rendu SVG, le hub « Atelier de géométrie » et les deux premiers ateliers (`pts` Placer un point, `dds` Droite / demi-droite / segment), version 3.42.

**Architecture:** `geo.js` (pur, `rng` injecté, arithmétique entière) génère des questions `{ fig, prompt, mode, answer, alt… }` et les corrige (`checkQ`) ; une section « état » de `geo.js` (seule à lire `db`) gère paliers et séries ; `geofig.js` rend `fig` en SVG (fonction pure) ; `geoscreen.js` porte le hub, les routes et l'écran de question. Normalisation et fusion de sauvegarde généralisées dans `core.js`.

**Tech Stack:** JS vanilla sans build, jsdom (tests/harness.js), Chromium/Playwright en `file://` pour les captures (aucun serveur HTTP).

**Spec:** docs/superpowers/specs/2026-12-11-atelier-geometrie-design.md (y compris « Précisions »). Modèle à imiter : calc.js / atelier.js et docs/superpowers/specs/2026-12-10-operations-posees-design.md.

## Global Constraints
- `node tests/run-all.js` doit finir par « Tout passe (N fichiers) » ; ne jamais committer une suite rouge. Version **3.42** : core.js l.4, sw.js l.1 (+ `ASSETS`), tests/t2.js, motif de tests/t68.js ; les nouveaux scripts `geo.js`, `geofig.js`, `geoscreen.js` sont déclarés dans index.html, sw.js, tests/harness.js et la liste exacte vérifiée par tests/t3.js.
- Moteur pur : aucune dépendance DOM, `rng` injecté (`() => nombre dans [0,1[`), **arithmétique entière exacte** (parallèle, perpendiculaire, alignement, appartenance, intersection décidés par produits en croix, jamais par tolérance flottante).
- Constantes : `GEO_FAMS=['pts','dds','par','bis']`, `GEO_LIVE=['pts','dds']`, `GEO_PALIERS=4`, `GEO_SERIES=6`, `GEO_PASS=5`. Séries de 6, 5 réussies **du premier coup** pour monter ; `r` garde au plus 5 résultats ; `m` (maîtrisé) seulement si `p === 4`.
- Une question terminée = un résultat enregistré (`geoFinish`), comptabilité = **une question de quiz** : `onQuizAnswered(ok)` + `markActivity()`, `ok` = bonne réponse au premier essai. Quitter en cours de question ne compte pas.
- Aucune bonne réponse visible avant l'essai (DOM, `aria-label`, `data-*`, messages, `active`/vues de l'état).
- Le calcul (calc.js, atelier.js, ses tests) ne change pas de comportement ; `normCalc`/`mergeCalc` restent des enveloppes minces des fonctions généralisées.
- Aucun `git push`. Commits en français terminés par `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` puis `Claude-Session: https://claude.ai/code/session_01PXnVgGLoLsJnSoiSiXW8vN`. Aucun serveur HTTP en arrière-plan ; ne jamais contourner un blocage de sécurité.

## Modèle de données commun (produit par la tâche 1, consommé par toutes les autres)
- `Fig` (donnée pure) : `{ grid: { xmin, xmax, ymin, ymax, labels: boolean } | null, points: [{ id, x, y, label }], objs: [{ id, kind: 'line'|'ray'|'segment', a, b, name }], marks: [...] }` ; `objs[i].a/b` sont des `id` de points ; pour un rayon `a` est l'origine ; `name` est le nom affiché lisible (ex. `(AB)`, `[AB)`, `[AB]`). Coordonnées entières.
- `Question` : `{ family, p, prompt, mode, fig, answer, choices?, alt, explain, sol }` avec `mode ∈ 'tap-point' | 'number' | 'pair' | 'choose' | 'tap-object' | 'tap-objects'` ; `sol` = ce qu'il faut dessiner en solution (`{ points?:[{x,y}], objs?:[id] }`) ; `choices` = `[{ id, label }]` (étiquettes **toutes non équivalentes** : jamais à la fois (AB) et (BA), ni [AB] et [BA]).
- `checkQ(q, resp) → { ok: boolean, code?: string, msg?: string }` ; `resp` : `{x,y}` (tap-point, pair), nombre (number), id (choose, tap-object), tableau d'ids (tap-objects). `GEO_MSG[code]` : messages sans jamais nommer la bonne valeur.
- `genQ(family, p, rng) → Question` ; lève `RangeError` si famille inconnue, non disponible ou palier hors 1..4 ; `GEO_FALLBACK` déterministe par famille et palier (repli si les tentatives bornées — au plus 50 — échouent).
- `figCheck(fig) → { ok, problems: string[] }` : contrôles de lisibilité (voir spec : points distincts et à distance minimale des objets qui ne les portent pas, étiquettes sans chevauchement, deux objets de la figure jamais confondus).

### Extensions du contrat décidées après la revue des tâches 1–2 (valables pour les tâches 4 et 5)
- `fig.view = { xmin, xmax, ymin, ymax }` : zone visible quand `fig.grid` est `null` (dessiner avec `fig.grid || fig.view`). Étiquettes : constantes `GEO_L` du moteur partagées avec `figSvg`.
- `objs[].name` est **vide** (`''`) : le moteur ne le remplit jamais pour ne pas donner la réponse ; l'écran n'affiche jamais de nom d'objet tiré de `fig`.
- `sol` peut contenir `{ points:[...] }` sans repère (ex. `dds` P3 « appartient » : le point à montrer), `{ objs:[ids] }`, ou les deux.
- `aria-label` de la figure : contexte seulement (nom du repère, noms des points) ; **jamais** le type d'un objet, sa notation, ni les coordonnées des leurres.
- `checkQ` en saisie hors repère renvoie `code:'out-of-range'` : faute de saisie, **ne consomme pas d'essai**, n'appelle pas `geoFinish`.
- `dds` P3/P4 (décisions de revue) : notation de demi-droite à **4 choix** ([OT), [TO), [OU), [UO) avec un point U hors de la droite) ; appartenance « Quel point appartient à [AB) ? » avec 3 candidats ; P4 avec **au moins 3 demi-droites** et deux demi-droites de même origine séparées d'au moins 15°.

### Décision de Tom du 11/12 (après le lot de calcul 3.41.1) : tous les paliers sont jouables
Dans le hub de géométrie aussi, **tous les paliers sont cliquables** ; jouer un palier au-dessus du palier débloqué est un **essai libre** : `geoFinish(fam, p, ok)` ne change ni `p`, ni `r`, ni `m`, incrémente `done`, compte comme un rejeu pour l'XP/objectif du jour (même chemin que le rejeu d'un palier inférieur) et ne lève plus `RangeError` pour 1 ≤ p ≤ `GEO_PALIERS` (RangeError pour p non entier ou hors 1..4). L'écran de fin d'un essai libre dit « Essai libre du palier N : ta progression n'est pas modifiée. ». Modèle à copier : le commit a9aeca2 (3.41.1) dans calc.js/atelier.js. À faire dans la **tâche 5** (adapter `geoFinish` et t76).
### Notes de revue pour la tâche 5
- Écouter le toucher sur le SVG (jamais `e.target`), convertir avec `figTouch(fig, svgW, svgH, relX, relY, vbWidth)` (geofig.js) ; un toucher qui ne désigne rien (`miss:true`) donne un retour visible et **ne consomme pas d'essai**.
- Le viseur de `tap-point` : toucher → viseur sur l'intersection la plus proche ; flèches ± ; **Valider**.

## Review Focus
- **Réponse unique** : demi-droite [AB) ≠ [BA) mais (AB) = (BA) ; une question dont deux objets/étiquettes sont équivalents est défectueuse (points alignés dans la même direction, notations équivalentes dans `choices`).
- **Viseur** : jamais de réponse validée par erreur de doigt ; point hors repère impossible ; abscisse/ordonnée inversées détectées uniquement si x ≠ y.
- Réponse **non visible** avant l'essai ; solution montrée sur la figure seulement après le second échec.
- Zones tactiles ≥ 44 px pour droites/objets/boutons, état visible sans couleur seule, SVG à 390 px sans défilement horizontal, thèmes et contraste.
- Sauvegarde : ancienne sauvegarde sans `geo`, `geo` aux valeurs aberrantes, restauration d'une sauvegarde avec `par`/`bis` dans le lot 1 (rien ne se perd, rien n'est affiché).

---

### Task 1: Moteur de figures et atelier « Placer un point » (`pts`)

**Files:**
- Create: `geo.js` (section moteur), `tests/t74.js`
- Modify: `tests/harness.js` (expose `genQ`, `checkQ`, `figCheck`, `GEO_*`), `index.html`/`sw.js`/`tests/t3.js` (déclaration de `geo.js`)

**Interfaces:**
- Produces: constantes et fonctions listées dans « Modèle de données commun » ; `genQ('pts', p, rng)` pour p = 1..4 :
  - P1 : repère 0–6 sur les deux axes, mode `tap-point`, consigne « Place le point C(3 ; 2). » ;
  - P2 : repère 0–10, alternance **placer** (`tap-point`) et **lire** (`pair` : consigne « Quelles sont les coordonnées du point A ? ») ;
  - P3 : repère −6..6 (4 quadrants), placer et lire ;
  - P4 : repère −6..6, avec points sur les axes, x ≠ y fréquent et pièges d'inversion, deux points affichés dont un seul est demandé.
  - `alt` : au minimum `swap-xy` (coordonnées inversées, seulement si x ≠ y), `off-by-one-x`, `off-by-one-y` ; `GEO_MSG` : « Tu as inversé l’abscisse et l’ordonnée : l’abscisse se lit d’abord, sur l’axe horizontal. » etc.
- Consumes: rien.

- [ ] **Step 1: Write the failing tests** `tests/t74.js` : pour chaque palier, 1000 tirages (graine fixe + rng dégénérés 0, 0.999999, constante) : `figCheck(q.fig).ok`, la réponse est dans le repère, la consigne contient les coordonnées **seulement pour `tap-point`** (jamais pour `pair`), pas de coordonnées de la réponse dans `fig.points[].label` en mode `pair` ; `checkQ` : bonne réponse → ok ; coordonnées inversées (x≠y) → `code:'swap-xy'` ; décalage d'un cran → `off-by-one-x`/`-y` ; réponse hors repère → `RangeError` ; `GEO_MSG[code]` ne contient jamais la valeur de la bonne réponse ; P4 : au moins 5 % des tirages ont un point sur un axe et au moins 30 % x ≠ y avec piège ; `genQ('par',1,rng)` et `genQ('pts',0,rng)` lèvent `RangeError`. Mutations (à lancer dans une copie) : `checkQ` qui accepte une coordonnée voisine, `swap-xy` sans la condition x≠y, repère décalé → échec attendu.
- [ ] **Step 2: Run** `node tests/t74.js` → FAIL.
- [ ] **Step 3: Implement** `geo.js` (moteur + `pts`) avec la section d'état laissée vide ; `figCheck` implémenté pour les contrôles qui concernent `pts` (points distincts, un seul point par intersection, étiquettes hors des axes).
- [ ] **Step 4: Run** `node tests/t74.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(geo): moteur de figures et atelier « Placer un point »`.

### Task 2: Atelier « Droite, demi-droite, segment » (`dds`)

**Files:**
- Modify: `geo.js` (famille `dds`, `figCheck` étendu), `tests/harness.js` si besoin
- Test: `tests/t75.js`

**Interfaces:**
- Consumes: modèle de données commun, `genQ`/`checkQ`/`figCheck` de la tâche 1.
- Produces: `genQ('dds', p, rng)` pour p = 1..4 :
  - P1 : un objet dessiné (droite, demi-droite ou segment, noms de points A, B…), mode `choose` parmi 3 noms (« droite », « demi-droite », « segment ») ;
  - P2 : même figure, mode `choose` parmi des notations non équivalentes (jamais (AB) avec (BA) ; jamais [AB] avec [BA]) ;
  - P3 : demi-droites : `choose` entre [AB) et [BA) selon l'origine dessinée ; et questions « Le point C appartient-il à [AB) ? » (`choose` Oui/Non) où C est aligné avec A et B (de l'un ou l'autre côté, jamais confondu avec A ou B) ou nettement hors de la droite (au moins 1 unité de distance entière) ;
  - P4 : figure chargée (4 à 5 points **sans trois alignés** sauf demande explicite, 2 à 4 objets), consigne « Touche la demi-droite d'origine C passant par E », mode `tap-object` (une seule bonne réponse par construction) ;
  - `alt` / `GEO_MSG` : au minimum `ray-origin-swapped` ([AB) pris pour [BA)), `line-for-ray`, `segment-for-line`, `not-aligned` ; aucun message ne nomme la bonne notation.

- [ ] **Step 1: Write the failing tests** `tests/t75.js` : 1000 tirages par palier + rng dégénérés : `figCheck(q.fig).ok` ; `choices` jamais deux étiquettes équivalentes (utiliser une fonction d'équivalence **indépendante** dans le test : normaliser (AB)=(BA), [AB]=[BA], [AB)≠[BA)) et exactement une bonne réponse ; en P3 « appartient » : réponse recalculée par produit en croix et paramètre t ≥ 0 de façon indépendante ; en P4 : exactement un objet satisfait la consigne (recompter par le test), aucun triple de points alignés ; `checkQ` pour chaque `alt` donne le code attendu ; chaque message sans la bonne notation ; mutations : équivalence de notations non filtrée, P4 avec trois points alignés, `[AB)`/`[BA)` inversés dans la correction → échec attendu.
- [ ] **Step 2: Run** `node tests/t75.js` → FAIL.
- [ ] **Step 3: Implement** la famille `dds` ; étendre `figCheck` (objets non confondus, points hors objets à distance minimale, étiquettes sans chevauchement avec repli de position choisie par le moteur et stockée dans `points[].lx/ly`).
- [ ] **Step 4: Run** `node tests/t75.js` puis la suite complète.
- [ ] **Step 5: Commit** `feat(geo): atelier « Droite, demi-droite, segment »`.

### Task 3: État, séries et sauvegarde (généralisation de `normCalc`/`mergeCalc`)

**Files:**
- Modify: `core.js` (normalisation/fusion paramétrées + `normGeo`/`mergeGeo`, appel dans `migrate` ~l.109 et `applyBackup` ~l.232), `geo.js` (section « état »)
- Test: `tests/t76.js` ; `tests/t66.js` ne doit pas changer

**Interfaces:**
- Produces: `normSeries(c, keys, maxP, maxR) → objet` et `mergeSeries(a, b, keys, maxP, maxR) → objet` (mêmes règles que `normCalc`/`mergeCalc` : `p` borné, `r` filtré 0/1 et tronqué à `maxR`, `done` entier ≥ 0, `m` seulement si `p === maxP`, fusion = plus grand p, puis maîtrisé, puis plus grand done, le gagnant copié avec son `r`) ; `normCalc(c) = normSeries(c, ['add','sub','mul','div'], 5, 4)`, `mergeCalc` idem ; `normGeo(g) = normSeries(g, ['pts','dds','par','bis'], 4, 5)`, `mergeGeo` idem ; `db.activity.geo` normalisé et fusionné.
  - Dans `geo.js` : `geoState(fam) → { p, r, done, mastered }` (`fam` ∈ `GEO_FAMS`, sinon `RangeError`), `geoFinish(fam, p, ok) → { series: 'continue'|'passed'|'failed'|'mastered', p, r }` : mêmes règles que `calcFinish` mais série de 6, passage à 5 ; rejouer un palier inférieur ne compte que pour `done`/XP/objectif ; `p` > palier débloqué → `RangeError` ; appelle `onQuizAnswered(ok)` et `markActivity()` une fois par question.
- Consumes: `genQ`, `GEO_*`.

- [ ] **Step 1: Write the failing tests** `tests/t76.js` : `normGeo` accepte les 4 familles, borne `p` (1..4), tronque `r` à 5, ignore une clé inconnue, valeurs aberrantes (`p:99`, `r:'x'`, `done:-3`, `m:true` avec `p<4`) ; `mergeGeo` avec les mêmes cas que le test de `mergeCalc` ; une sauvegarde **sans** `geo` s'applique sans erreur ; une sauvegarde contenant `par`/`bis` est conservée telle quelle (non affichée) ; `geoFinish` : 5 réussites + 1 échec → passage ; 4 + 2 échecs → recommence ; 6 sur 6 au palier 4 → `mastered` ; question rejouée à un palier inférieur → pas de changement de `r` ; chaque appel appelle `onQuizAnswered` une fois (compter via les XP). Les tests existants du calcul (t66…) restent verts sans modification.
- [ ] **Step 2: Run** `node tests/t76.js` → FAIL.
- [ ] **Step 3: Implement** les fonctions ci-dessus (extraire de `normCalc`/`mergeCalc` sans changer leur comportement ; enveloppes minces).
- [ ] **Step 4: Run** `node tests/t76.js` puis la suite complète.
- [ ] **Step 5: Commit** `feat(geo): état, séries et sauvegarde de l'atelier de géométrie`.

### Task 4: Rendu SVG des figures (`geofig.js`)

**Files:**
- Create: `geofig.js`, `tests/t77.js`
- Modify: `index.html`, `sw.js` (`ASSETS`), `tests/harness.js`, `tests/t3.js`, `styles.css` (classes `.gfig…`)

**Interfaces:**
- Consumes: `Fig`, `Question.sol`.
- Produces: `figSvg(fig, ui) → string` (pure) avec `ui = { sel?: id[], cursor?: {x,y}|null, reveal?: sol|null, width?: number }` : un `<svg role="img" viewBox=…>` avec `aria-label` décrivant **seulement le contexte** (nom du repère, noms des points) sans la réponse ; repère gradué (axes, graduations et nombres) ou aucun ; points avec étiquettes (positions `lx/ly` du moteur) ; droites prolongées jusqu'aux bords avec petites flèches, demi-droites avec origine marquée, segments avec extrémités marquées ; zones tactiles invisibles de 44 px de large minimum autour de chaque objet (`data-obj="<id>"`) et de chaque intersection du repère (`data-gx`, `data-gy`) ; sélection visible par épaisseur et motif (pas seulement par couleur) ; viseur (`ui.cursor`) très visible avec ses coordonnées ; `ui.reveal` dessine la solution (points ou objets) dans un style distinct.
  - Les couleurs viennent de variables CSS déjà utilisées par l'Atelier (4 thèmes) ; contraste ≥ 4,5:1.

- [ ] **Step 1: Write the failing tests** `tests/t77.js` : pour 200 questions par famille/palier : le SVG se parse (jsdom/DOMParser), contient chaque objet une fois, une zone tactile par objet de largeur ≥ 44 unités à l'échelle 390 px ; aucune chaîne de la bonne réponse (ex. « 3 ; 2 » ou le nom de l'objet correct comme `data-*`/`aria-label`) hors du texte de consigne ; `ui.sel` change l'épaisseur/le motif des objets choisis ; `ui.reveal` ajoute des éléments avec la classe de solution et rien d'autre ; largeur de viewBox ≤ 390 ; état par défaut (sans `ui`) identique entre deux appels (pureté).
- [ ] **Step 2: Run** `node tests/t77.js` → FAIL.
- [ ] **Step 3: Implement** `figSvg` et le CSS ; vérifier visuellement avec Chromium en `file://` (une figure `pts` P3 et une `dds` P4) et regarder les captures.
- [ ] **Step 4: Run** `node tests/t77.js` puis la suite complète.
- [ ] **Step 5: Commit** `feat(geo): rendu SVG des figures`.

### Task 5: Écran de l'Atelier de géométrie (hub, routes, questions, accès)

**Files:**
- Create: `geoscreen.js`, `tests/t78.js`
- Modify: `app.js` (routes `#/geo` et `#/geo/(pts|dds)[/p]` ; ajouter `geo` aux deux expressions régulières « area » ~l.38 et mode concentré ~l.40 ; tuile d'accueil « 📐 Atelier de géométrie » avec sous-titre ; bouton dans Réviser), `index.html`, `sw.js`, `tests/harness.js`, `tests/t3.js`, `styles.css`

**Interfaces:**
- Consumes: `genQ`, `checkQ`, `GEO_MSG`, `geoState`, `geoFinish`, `figSvg`, `GEO_LIVE`.
- Produces: `viewGeo()` (hub : une carte par atelier de `GEO_LIVE`, palier, série n/6, paliers cliquables, « Maîtrisé ✔ ») et `viewGeoRun(fam, pArg)` ; `#/geo/par` et `#/geo/bis` redirigent vers `#/geo` ; sous-titre de tuile `geoTileSub()` ignorant les ateliers non disponibles. Écran de question :
  - `tap-point` : un toucher place un **viseur** sur l'intersection la plus proche (coordonnées affichées), flèches ± d'un cran, bouton **Valider** ; hors repère impossible ;
  - `number` / `pair` : pavé numérique comme l'Atelier de calcul (négatifs : touche « − ») et clavier physique ;
  - `choose` : boutons de ≥ 44 px, ordre mélangé à l'affichage (`window.REVIZIO_NOSHUFFLE` respecté par les tests) ;
  - `tap-object` / `tap-objects` : toucher sélectionne, **Valider** engage ; ensemble exact pour `tap-objects`.
  - 2 essais : 1ʳᵉ erreur → message nommé (`msg`, jamais `code`) et on peut réessayer ; 2ᵉ erreur → `reveal` + `explain`, question comptée fausse, bouton « Question suivante » ; bonne réponse au 2ᵉ essai → comptée fausse mais on avance ; `geoFinish` appelé **une seule fois** par question, à la fin de la question ; série de 6 : écran récapitulatif (palier validé / à recommencer / maîtrisé, « Rejouer », « Retour à l'Atelier ») ; quitter en cours de question ne compte pas ; rejeu d'un palier choisi dans le hub (`/geo/pts/2`) suit les règles de `geoFinish`.
  - `role="status"` pour les messages, focus visible, `prefers-reduced-motion` respecté.

- [ ] **Step 1: Write the failing tests** `tests/t78.js` (style de t67 : jsdom + harness) : hub avec 2 cartes seulement, routes `par`/`bis` → hub ; parcours complet d'une série de 6 au pavé/clavier pour chaque mode ; viseur : toucher → coordonnées affichées, **Valider** requis, flèches, impossible de sortir du repère ; deux essais et révélation ; aucune bonne réponse dans le DOM avant l'essai (rechercher les valeurs attendues dans le HTML complet) ; `geoFinish` appelé une fois par question (compter via `done`) ; quitter avant la fin ne change pas `db.activity.geo` ; tuile d'accueil et bouton Réviser présents ; mode concentré actif sur `#/geo/pts` ; version intacte.
- [ ] **Step 2: Run** `node tests/t78.js` → FAIL.
- [ ] **Step 3: Implement** l'écran et l'accès ; suivre la structure et le style de `atelier.js` (carte hub, récapitulatif, libellés `aria`, écouteur clavier retiré à la sortie de l'écran).
- [ ] **Step 4: Run** `node tests/t78.js` puis la suite complète.
- [ ] **Step 5: Commit** `feat(geo): hub et écran de l'Atelier de géométrie`.

### Task 6: Vérification visuelle, accessibilité, version 3.42

**Files:**
- Modify: `core.js` (l.4), `sw.js` (l.1), `tests/t2.js`, `tests/t68.js` (motif), au besoin `styles.css`, `geofig.js`, `geoscreen.js`
- Test: `tests/t79.js`

**Interfaces:** aucune nouvelle.

- [ ] **Step 1: Write the failing test** `tests/t79.js` : version `3.42` partout ; `geo.js`, `geofig.js`, `geoscreen.js` dans `sw.js` `ASSETS` et `index.html` ; aucun défilement horizontal prévu à 390 px (largeur de la figure + marges ≤ 390) ; contraste calculé ≥ 4,5:1 pour les états sélection, viseur, solution et texte d'aide dans les 4 thèmes (lire les variables CSS) ; contre-épreuve : le thème « système » en mode sombre.
- [ ] **Step 2: Run** `node tests/t79.js` → FAIL.
- [ ] **Step 3: Implement** la version, puis captures Chromium/Playwright en `file://` à 390×667 dans les 4 thèmes (`parchemin-clair`, `parchemin-sombre`, `anime`, `systeme`) pour : hub ; `pts` P1 viseur posé, P3 placer et lire ; `dds` P2, P3, P4 (objet sélectionné, mauvais essai avec message, solution révélée) ; **regarder chaque capture** (Read) et corriger ce qui est illisible, chevauche ou déborde ; dépôt dans `/tmp/claude-0/-home-claude/9f31e48c-3335-5016-ba53-b25dd9d4bbc6/scratchpad/shots-geo/`.
- [ ] **Step 4: Run** la suite complète deux fois (« Tout passe » les deux fois).
- [ ] **Step 5: Commit** `feat(geo): version 3.42, contrôle visuel et accessibilité`.
