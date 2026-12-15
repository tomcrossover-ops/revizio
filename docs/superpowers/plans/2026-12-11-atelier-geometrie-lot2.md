# Atelier de géométrie — lot 2 (3.43) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Ajouter les ateliers `par` (Parallèles, perpendiculaires, sécantes) et `bis` (Bissectrice) à l'Atelier de géométrie ; version 3.43.

**Architecture:** Même découpage que le lot 1 : `geo.js` (génération/correction pures, `rng` injecté, entiers exacts), `geofig.js` (SVG pur), `geoscreen.js` (écran). On étend le modèle `Fig` et on rend `par`/`bis` jouables ; l'état (`normGeo`, `geoState`, `geoFinish`, essai libre) accepte déjà les 4 familles et ne change pas.

**Tech Stack:** JS vanilla sans build, jsdom (tests/harness.js), Chromium/Playwright `file://` pour les captures.

**Spec:** docs/superpowers/specs/2026-12-11-atelier-geometrie-design.md (sections « Les 4 ateliers » 3 et 4). **Plan modèle et contrat :** docs/superpowers/plans/2026-12-11-atelier-geometrie-lot1.md (Global Constraints, Modèle de données commun, Extensions du contrat : tout reste valable). Code existant à imiter : geo.js (`geoGenDds`, `geoOkDds`, `GEO_GEN/OK/BUILD`, `GEO_FALLBACK`, `geoCheckPick`), geofig.js, geoscreen.js.

## Global Constraints
- Toutes celles du lot 1 : suite « Tout passe » avant tout commit, jamais de push, aucune bonne réponse visible avant la fin de la question (DOM, `aria-label`, `data-*`, `title`, ordre des objets/choix), arithmétique entière exacte (parallèle = produit en croix nul ; perpendiculaire = produit scalaire nul ; jamais de flottant pour décider), génération bornée (≤ 50 tentatives) avec repli déterministe dans `GEO_FALLBACK`, `figCheck` pour la lisibilité.
- Version **3.43** : core.js l.4, sw.js l.1, tests/t2.js, motif t68, attentes de version de t79 et t78 (voir le commit aca16ee pour la liste). Aucun nouveau fichier source prévu (pas de déclaration à ajouter) ; si un test ajouté est un nouveau fichier, il est déclaré là où le lot 1 l'a fait.
- t67 : le bloc CSS « Atelier de calcul » doit rester au-delà de 80 % de styles.css ; ajouter le CSS géométrie **avant** ce bloc.
- Une figure n'affiche jamais ce que la question demande de trouver (relation parallèle/perpendiculaire, nom, mesure cherchée).

## Décisions de conception du lot 2 (rulings du contrôleur ; Tom pourra ajuster)
- **Droites étiquetées** : `fig.objs[i].tag` (texte court affiché près de la droite, ex. `(d)`, `(e)`, `(f)`) distinct de `name` (qui reste `''`). Un tag est du contexte, jamais une réponse.
- **par** (repère quadrillé avec lignes, coordonnées entières, droites définies par deux points à coordonnées entières) :
  - P1 : droites horizontales/verticales, **toujours 4 droites ((d) + 3 candidats, jamais 2 choix au hasard : revue finale I1)**. Consigne « Touche la droite parallèle à (d). » ou « … perpendiculaire à (d). » (`tap-object`, 4 droites, **une seule** bonne, leurres : l'autre orientation selon le cas, jamais deux droites de même direction que (d) sauf si la question est « parallèle »).
  - P2 : droites obliques à vecteurs directeurs entiers (|a|,|b| ≤ 3, non nuls, ≥ 10° d'écart entre directions distinctes). Parallèle : même direction **exacte** (produit en croix). Perpendiculaire : (a ; b) → (−b ; a) à un facteur entier près. Une seule bonne réponse.
  - P3 : (a) `tap-point` : « Touche le point d'intersection de (d) et (e). » (intersection toujours un nœud du quadrillage, par construction ; réponse via `geoCheckPoint`) ; (b) `choose` : « Les droites (d) et (e) sont… » avec 3 choix : « parallèles », « perpendiculaires », « sécantes, non perpendiculaires » ; (c) `choose` : « A est le point d'intersection de deux de ces droites. Lesquelles ? » avec 3 droites, A sur exactement deux d'entre elles, choix = les 3 paires.
  - P4 : (a) `choose` raisonnement avec **codage** (angle droit ⌐, flèches ▷▷ de parallélisme) : « (d) ⊥ (e) et (e) ⊥ (f) : que dire de (d) et (f) ? » ; variantes (∥,⊥)→⊥, (∥,∥)→∥, (⊥,∥)→⊥, **et, depuis l'arbitrage de Tom sur I2 de la revue finale, quatre variantes où la bonne réponse est « sécantes, non perpendiculaires »** : une seule des deux relations est « (x) coupe (y) sans lui être perpendiculaire » (jamais le libellé d'un choix dans l'énoncé, aucun codage pour elle) et l'autre ∥ ou ⊥ : (∥, coupe), (coupe, ∥), (⊥, coupe), (coupe, ⊥) ⇒ sécantes, non perpendiculaires (l'angle avec la transversale est conservé ou complété à 90°, jamais 0 ni 90) ; la réponse est tirée d'abord (parallèles, perpendiculaires, sécantes : environ un tiers chacune, au moins 25 % testé) ; trois sommets d'intersection entiers, droites non concourantes, directions à au moins 10° de ∥ et de ⊥ ; message `unknown-for-sec` ;  choix : « parallèles », « perpendiculaires », « sécantes, non perpendiculaires », « on ne peut pas savoir » (ce dernier n'est **jamais** la bonne réponse dans les 8 variantes — il sert de leurre) ; la figure dessine le cas **vrai** mais ne montre que les codages donnés dans l'énoncé ; (b) `choose` « Ces trois droites sont… » avec **3 choix exclusifs** (revue de la tâche 4 : un oui/non rendait impossible la révélation après deux échecs) : « concourantes » ; « sécantes deux à deux, non concourantes (elles forment un triangle) » ; « deux sont parallèles ». Figures : `conc` = trois directions distinctes par un même nœud entier ; `tri` = triangle dont chaque sommet est à ≥ 1,5 unité de la droite opposée (nœuds entiers) ; `par2` = deux droites de même direction exacte espacées d'au moins 2 unités et une transversale à ≥ 10° qui les coupe en deux nœuds entiers (jamais trois parallèles). Aucune question à moins de 3 choix dans pts, dds, par, bis. Codes `alt` : `X-for-T` (tri/par2/conc), messages qui ne parlent que du choix fait.
  - Leurres de diagnostic (`alt`) : p.ex. « a pris la perpendiculaire pour la parallèle » (et inverse), « a pris une droite presque parallèle » ; messages nommés sans donner la valeur.
- **bis** : `fig.angles = [{ o, rays: [{ id, deg, label }] , marks }]` sommet `o` (point), rayons à **angles entiers en degrés** (la figure dessine avec cos/sin uniquement pour le dessin, jamais pour décider). Mesures affichées sont du contexte seulement quand la consigne ne les cherche pas.
  - P1 : angle AOB avec rayon OC et **codage d'égalité** (mêmes arcs hachurés) : OC bissectrice **ou** non (leurre : deux autres rayons à ≥ 8° de la vraie bissectrice, codage d'égalité seulement sur la vraie) ; `tap-object` : « Touche la bissectrice de l'angle AOB. ». 3 rayons candidats.
  - P2 : sans codage, mesure de l'angle AOB et mesure de chaque angle AOCᵢ affichées ; `tap-object` : « Touche la bissectrice de AOB. » (une seule Cᵢ avec AOCᵢ = AOB/2 ; AOB pair, 40..140°, autres Cᵢ ≥ 8° d'écart).
  - P3 : `number` (un entier au pavé) : « OC est la bissectrice de AOB = 80°. Combien mesure AOC ? » (AOB pair 20..170 : réponse AOB/2) ; leurres `alt` : l'angle total, le double, 90−x, 180−x.
  - P4 : `number` réciproque et pièges : « AOC = 35°, OC bissectrice de AOB : AOB = ? » ; angle droit coupé en deux ; AOB obtus (140°). Réponses entières, pas de décimales.
- `checkQ` mode `number` : réponse = entier ; hors 0..360 ou non entier → `{ ok:false, code:'out-of-range' }` (faute de saisie, ne consomme pas d'essai).
- Tuile d'accueil (revue de la tâche 4) : « Commence ici » / « Prochain : <Nom> P<n> » (atelier le moins avancé, ex æquo = premier du hub) / « Maîtrisé ✔ » ; mode `number` : 1 à 3 chiffres seulement (ni signe ni virgule).
- Hub : `GEO_LIVE = ['pts','dds','par','bis']` ; les routes `#/geo/par` et `#/geo/bis` jouent (plus de redirection) ; nouveau mode d'écran `number` (pavé, **un seul** champ, suffixe « ° »). Pas de `tap-objects` (aucune question ne le produit).

---

### Task 1: Moteur `par` (génération, correction, figCheck)

**Files:** Modify `geo.js`, `tests/harness.js` (exposer les nouvelles fonctions utiles) ; Create `tests/t80.js`.

**Interfaces:** 
- Consumes: `geoCheckPoint`, `geoCheckPick`, `GEO_CHECK`, `GEO_GEN/OK/BUILD`, `GEO_FALLBACK`, `figCheck`, `geoShuffle`, `geoLetters`.
- Produces: `genQ('par', p, rng)` p=1..4 conforme aux « Décisions » ci-dessus ; `fig.objs[].tag` ; `fig.marks` : `{ kind:'right', a, b }` (angle droit entre deux objets) et `{ kind:'par', objs:[id,id] }` (codage de parallélisme) ; `figCheck` étendu (droites distinctes, directions ≥ 10° si distinctes, parallèles exactement même direction, intersection éventuelle à coordonnées entières et dans la zone visible, étiquettes `tag` sans chevauchement) ; `GEO_LIVE` inchangé dans cette tâche (la famille reste cachée du hub tant que l'écran n'est pas fait).

- [ ] **Step 1: Tests `tests/t80.js`** : ≥ 1000 tirages par palier et par variante : une seule réponse correcte (recalcul indépendant par produits en croix/scalaires dans le test), aucune question ambiguë, intersections entières, figCheck ok, aucun indice (`name` vide, `aria`-contextes, ordre des objets/choix déterministe indépendant de la réponse : tester que la position de la bonne réponse varie), mutations sur chaque `alt` (le code correspond bien à l'erreur décrite), repli `GEO_FALLBACK.par` valide pour p=1..4, pureté (pas de DOM), `genQ('par', 5, …)` RangeError, tirages reproductibles à `rng` égal.
- [ ] **Step 2:** `node tests/t80.js` → FAIL.
- [ ] **Step 3:** Implémenter le moteur `par` et ses messages `GEO_MSG` (sans nommer la bonne valeur).
- [ ] **Step 4:** `node tests/t80.js` puis suite complète « Tout passe ».
- [ ] **Step 5:** Commit `feat(geo): moteur de l'atelier Parallèles, perpendiculaires, sécantes`.

### Task 2: Moteur `bis` + mode `number`

**Files:** Modify `geo.js`, `tests/harness.js` ; Create `tests/t81.js`.

**Interfaces:** `genQ('bis', p, rng)` p=1..4 (voir Décisions) ; `fig.angles` ; mode `number` géré par `checkQ` (réponse numérique entière, `out-of-range` si non entier ou hors 0..360) ; `figCheck` étendu aux angles (rayons ≥ 8° d'écart, angle AOB < 180°, mesures cohérentes avec les degrés) ; `GEO_FALLBACK.bis`.

- [ ] **Step 1: Tests `tests/t81.js`** : ≥ 1000 tirages/palier : réponse unique juste (recalcul indépendant), leurres jamais corrects, mesures affichées cohérentes, rayons séparés ≥ 8°, `number` : bonne réponse / erreurs typiques (`alt` : total, double, 90−x, 180−x) / `out-of-range` (ex. 12.5, −3, 400, NaN) sans `msg` révélant la valeur, aucune réponse dans la figure (la mesure cherchée n'apparaît jamais dans `fig`), repli valide, RangeError palier 5, reproductibilité.
- [ ] **Step 2:** FAIL. **Step 3:** Implémenter. **Step 4:** t81 + suite. **Step 5:** Commit `feat(geo): moteur de l'atelier Bissectrice, mode nombre`.

### Task 3: Rendu SVG `par` et `bis` (geofig.js, CSS)

**Files:** Modify `geofig.js`, `styles.css` (avant le bloc Atelier de calcul), `tests/harness.js` si besoin ; Create `tests/t82.js`.

**Interfaces:** `figSvg(fig, ui)` dessine : droites obliques sur quadrillage avec `tag` près d'une extrémité visible (sans chevaucher), codage d'angle droit (petit carré) et de parallélisme (chevrons), angles (arc par angle, hachures d'égalité, mesures en degrés dans une étiquette lisible), rayons sélectionnables ; `figTouch` désigne la droite/le rayon touché (zones ≥ 44 px) ; sélection et solution visibles par la forme et la couleur ; `aria-label` : contexte seulement (jamais relation, mesure cherchée, codages-réponses).

- [ ] **Step 1: Tests `tests/t82.js`** : rendu valide sur ≥ 500 figures par famille/palier (SVG bien formé, tout dans la viewBox, zones tactiles), `figTouch` sur droites obliques (le plus proche gagne ; deux droites proches → la plus proche, jamais la mauvaise à ≥ 1 unité), pas de fuite dans `aria-label`/`data-*`/`title` (scan comme t77), solution dessinée seulement quand `ui.solution`, mutations (hachures, tag absent, marque d'angle droit mal placée détectées), contraste des états ≥ 3:1.
- [ ] **Step 2:** FAIL. **Step 3:** Implémenter. **Step 4:** t82 + suite. **Step 5:** Commit `feat(geo): rendu des figures parallèles, perpendiculaires et angles`.

### Task 4: Écran — mode nombre, hub à 4 ateliers

**Files:** Modify `geoscreen.js`, `geo.js` (`GEO_LIVE` → les 4 familles), `app.js` si les routes filtrent encore `par|bis`, `styles.css`, `tests/t78.js`/`t76.js`/`t77.js` si leurs attentes « 2 ateliers » changent ; Create `tests/t83.js`.

**Interfaces:** hub : 4 cartes (palier, série, paliers cliquables, « Maîtrisé ✔ »), tuile d'accueil : sous-titre = palier du moins avancé des 4 ; routes `#/geo/(pts|dds|par|bis)[/p]` sans redirection ; mode `number` : pavé + clavier physique, un champ avec suffixe « ° », Entrée valide depuis le champ focalisé, `out-of-range` = faute de saisie sans essai consommé ; mêmes règles que le lot 1 pour 2 essais, `geoFinish` une fois par question, essai libre, récapitulatif.

- [ ] **Step 1: Tests `tests/t83.js`** : parcours complet d'une série de 6 pour chaque palier de `par` et `bis` via l'écran (pavé et clavier pour `number`, touchers via `figTouch` pour les objets/points), 2 essais + révélation + explication, aucune bonne réponse dans le DOM avant la fin (scan HTML complet, tous attributs), `geoFinish` une fois par question, essai libre ne modifie pas p/r/m, hub à 4 cartes, routes jouables, saisie `out-of-range`, Entrée depuis le champ, quitter ne compte pas.
- [ ] **Step 2:** FAIL. **Step 3:** Implémenter ; retirer les attentes obsolètes des tests du lot 1 (par/bis redirigeaient). **Step 4:** t83 + suite. **Step 5:** Commit `feat(geo): ateliers Parallèles et Bissectrice jouables`.

### Task 5: Version 3.43, contrôle visuel, accessibilité

**Files:** Modify `core.js` (l.4), `sw.js` (l.1), `tests/t2.js`, `tests/t68.js` (motif), `tests/t78.js`, `tests/t79.js` (attentes de version), au besoin `styles.css`, `geofig.js`, `geoscreen.js` ; Create `tests/t84.js` si utile (contrastes des nouveaux états, aucun défilement horizontal).

- [ ] **Step 1:** Test de version 3.43 partout (échoue) ; contrastes ≥ 4,5:1 (texte) / ≥ 3:1 (graphique) des nouveaux états dans les 4 thèmes + système sombre.
- [ ] **Step 2:** FAIL. **Step 3:** Passer la version ; captures Chromium `file://` 390×667 des 4 thèmes pour : hub à 4 cartes ; `par` P1, P2, P3 (point d'intersection + choix), P4 (codages) ; `bis` P1, P2, P3, P4 (pavé), avec mauvais essai + message et solution révélée ; **regarder chaque type d'écran** (Read) et corriger ce qui chevauche, déborde ou est illisible ; dépôt dans `/tmp/claude-0/-home-claude/9f31e48c-3335-5016-ba53-b25dd9d4bbc6/scratchpad/shots-geo2/`.
- [ ] **Step 4:** Suite complète deux fois « Tout passe ». **Step 5:** Commit `feat(geo): version 3.43, contrôle visuel du lot 2`.

## Notes issues des revues des tâches 1 et 2 (à appliquer aux tâches 3 et 4)
- Rendu (tâche 3) : jamais sérialiser dans le DOM (SVG, `data-*`, `aria-*`, `title`) : `q.alt`, `q.sol` (avant la fin), `q.answer`, ancrages `hidden:true` et leurs coordonnées, `deg` absolus des rayons, mesures cherchées. `bis` : le rendu lit `fig.angles` (pas `objs`) ; toucher près du sommet → rayon le plus proche (rayons à ≥ 10°) ; marge ≈ 0,85 unité gauche/droite et 0,55 haut/bas pour les `tag` de droites (`geoTagBox`) ; étiquettes de rayons à 0,4 unité du bord haut : vérifier à l'œil.
- Écran (tâche 4) : pas de « Tu as validé (x ; y) » pour `par` ni `bis` (aucun repère à nombres) ; champ nombre vide = faute de saisie traitée par l'écran (message « Écris un nombre avant de valider », aucun essai) ; passer `Number(texte.trim())` au moteur, jamais une chaîne ni `null` (le moteur lève RangeError hors nombre) ; dans la variante `right` de `bis`, éviter le message « tu as recopié un nombre de l'énoncé » pour 90 (énoncé sans chiffre).

## Review Focus
- **Réponse unique** : deux droites jamais confondues ; un leurre jamais parallèle/perpendiculaire par accident (vérifié sur grands tirages avec recalcul indépendant) ; `bis` : une seule bissectrice parmi les candidats.
- **Lisibilité** : étiquettes `(d)`, mesures en degrés, hachures et angles droits sans chevauchement ; figure lisible à 390 px.
- **Fuites** : relation, mesure cherchée et codage de la solution absents du DOM avant la fin ; ordre des choix/objets sans lien avec la réponse.
- **Saisie nombre** : décimaux, négatifs, vide, très grand, collage ; `out-of-range` sans essai consommé.
- **Régression lot 1** : pts/dds, hub, sauvegardes `par`/`bis` anciennes (valeurs déjà conservées), tests du lot 1 adaptés sans être affaiblis.
