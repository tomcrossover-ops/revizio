# Atelier de grammaire, lot 2 (Analyser P4–P5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rendre jouables Analyser P4 (nature d'un mot) et P5 (fonction d'un groupe) dans l'atelier de grammaire (version 3.48).

**Architecture:** Même chaîne que le lot 1 : `gramlex.js` (inchangé sauf besoin prouvé) → `gram.js` (générateur annoté + run + diagnostics + état) → `gramscreen.js`. Le générateur réutilise les gabarits P1–P3 ; il ajoute des annotations de fonction et une cible « mot » ou « groupe ». Un nouveau run à CHOIX (`createGramChoiceRun`) remplace le run à sélection pour P4–P5. Lire d'abord les en-têtes de `gram.js` et `gramscreen.js` (contrats, règles d'écran) : tout ce qui n'est pas dit ici reste comme au lot 1.

**Tech Stack:** JS vanilla sans build, jsdom (`tests/harness.js`).

**Spec:** `docs/superpowers/specs/2026-12-22-atelier-grammaire-lot2-design.md` (et `2026-12-19-atelier-grammaire-design.md`, section « Précisions »).

## Global Constraints

- Français partout ; aucun clavier (tout est `<button>`). Aucun « undefined / null / NaN » dans un texte affiché ou un signalement (test générique, comme t96 `noErr`).
- Version **3.48** : `core.js` l.4 `APP_VERSION`, `sw.js` l.1 `VERSION`, `tests/t2.js`, motif de `t68`, attentes de `t73/t78/t79/t84/t87/t88/t91` (grep `3.47`). CSS nouveau avant le bloc « Atelier de calcul » (t67).
- `gram.js` sans DOM, `rng` injecté. L'écran ne lit JAMAIS la solution : il voit seulement ce que le run publie (mots {id,w,glue}, ids de la cible surlignée, liste fixe de puces, `active()`, `state()`, résultats de `validate()`).
- Une question = une phrase = une cible = une étape ; 2ᵉ échec = bonne réponse révélée + explication ; correct seulement sans erreur. Série 5, réussite 4, essai libre comptabilisé (`t:{p,r}`), `maxP = 5`, `r ≤ 4`.
- `GRAM_LIVEP` passe de 3 à 5 ; `m` (maîtrise) atteignable à p = 5 ; le plafond « débloqué = LIVEP+1 » devient min(MAXP, …) : adapter `gramFinish`, `normGram` (littéraux de core.js), t95, t96 qui testent « P4–P5 Bientôt ».
- Questions fixes (jamais propres à la phrase avant une erreur) : P4 « Quelle est la nature du mot marqué ? » ; P5 « Quelle est la fonction du groupe marqué ? ». Puces à ordre FIXE et identique à chaque question du palier ; la bonne réponse ne dépend pas de la place de la puce.
- Natures proposées P4 (ordre fixe) : déterminant, nom, adjectif, verbe, pronom, adverbe, préposition. Fonctions P5 (ordre fixe) : sujet, COD, CC de lieu, CC de temps, attribut du sujet.
- Jamais ciblés : mots contractés (nature `prep+det`), « et » (conj), le mot « ne/n’ » seul (cible adverbe : « pas » ou adverbe de fréquence/temps seulement ; « ne » reste hors cible), tout mot dont la nature est ambiguë.
- Aucune fuite de la réponse dans le DOM (ni nature, ni fonction, ni clé) ; 320 px lisible ; pas de push sans « Pousse » de Tom.

## Review Focus

- Un mot cible dont la nature se lit de deux façons (« le » devant un verbe → pronom ; devant un nom → déterminant ; « leur », « des », « ce ») : le générateur doit les écarter ou les annoter sans ambiguïté, testé sur 6 000 phrases.
- Un groupe cible lisible de deux fonctions (« hier soir » CC de temps vs « le soir » ; « dans la cour » lieu ; attribut après être vs COD) : exclu, testé.
- Devinabilité : la puce la plus fréquente ne gagne pas plus de 45 % (P4 et P5) ; « dernier groupe de la phrase », « groupe juste après le verbe » ne battent pas 55 % en P5 ; la position du mot dans la phrase ne prédit pas la nature (P4).
- Répartition : chaque nature (P4) et chaque fonction (P5) est cible dans au moins 8 % des phrases d'un échantillon de 2 000 ; pas de série de 5 sans variété (au moins 3 puces différentes sur 5 questions dans 95 % des séries).
- Écran : deux touches rapides sur la même puce, retour arrière du navigateur en cours de question, essai libre au palier 5 non débloqué (doit ne rien changer), sauvegarde importée avec p = 5.

---

### Task 1: Générateur P4–P5 et annotations de fonction

**Files:**
- Modify: `gram.js` (partie 1)
- Create: `tests/gramcheck2.js` (vérificateur INDÉPENDANT des natures et fonctions, écrit sans lire gram.js, même esprit que `tests/gramcheck.js`)
- Create: `tests/t98.js`

**Interfaces:**
- Consumes: `gramGenerate`, `genGram`, tokens `{id,w,glue,nature}`, `groups.{subj,verb,cplts}`.
- Produces:
  - `Sentence` gagne `groups.cfn: string[]` parallèle à `groups.cplts`, valeurs ∈ `'cod'|'ccl'|'cct'|'attr'` (le pronom COD vaut `'cod'`) ; les phrases P1–P3 existantes gardent leurs champs (rétrocompatible : tests t93–t97 inchangés et verts).
  - `genGram('ana', p, rng, avoid)` accepte p ∈ {1..5}. `Sentence.target` ∈ `'verb'|'subj'|'nat'|'fn'`. P4 : `target:'nat'`, `tgt:[id]` (un mot), `ans:'det'|'nom'|'adj'|'verbe'|'pron'|'adv'|'prep'`. P5 : `target:'fn'`, `tgt:[ids]` (un groupe de `subj` ou de `cplts`), `ans:'sujet'|'cod'|'ccl'|'cct'|'attr'`. `tgt` et `ans` sont des champs de phrase (le run en publie `tgt` seulement).
  - `GRAM_NATS` et `GRAM_FNS` : tableaux gelés (ordre fixe des puces) `[{ id, label }]`.
  - `gramGenerate(p, gab, target, rng, avoid)` : P4 et P5 tirent un gabarit parmi ceux de P1–P3 (liste `GRAM_GABS[4|5]` : P4 tous les gabarits P1–P3 ; P5 `svo`, `svcc`, `ccsv`, `long`, `sep`, `pc`, `inv`), puis la cible : P4 un mot à nature admise, tirée pour équilibrer les natures ; P5 un groupe de fonction connue, tiré pour équilibrer les fonctions. Gabarit sans cible admissible : `RangeError`.

- [ ] **Step 1: Write failing tests** `tests/t98.js` : (a) `cfn` aligné sur `cplts` pour 6 000 phrases P1–P3 (COD, pronom COD, attribut, CC lieu, CC temps) vérifié par `gramcheck2` ; (b) P4/P5 : `tgt`/`ans` cohérents avec `gramcheck2` sur 3 000 phrases par palier, mots jamais contractés/« et »/« ne » ; (c) répartition ≥ 8 % par nature et par fonction ; puce majoritaire ≤ 45 % ; (d) sondes de position P4 (mot à indice i prédit la nature ≤ 45 %), P5 (« dernier groupe », « groupe après le verbe » ≤ 55 %) ; (e) mutations : un mutant qui échange deux fonctions ou ignore l'ambiguïté « le » fait échouer un test ; (f) `avoid` (jamais deux fois la même phrase ni même gabarit+verbe+cible) ; (g) rng dégénéré (0, 0,999…, NaN, 1) ne bloque pas (même contrôle que t94). Run: `node tests/t98.js` → FAIL.
- [ ] **Step 2: Implement** les annotations `cfn` dans la construction des compléments (la fonction vient du gabarit, jamais d'une analyse a posteriori) ; `GRAM_NATS`, `GRAM_FNS` ; `GRAM_GABS[4]`, `GRAM_GABS[5]` ; sélection de cible équilibrée ; ambiguïtés écartées (voir Global Constraints) ; anti-devinette par rejet comme au lot 1 avec les sondes de Review Focus. `genGram` accepte p ≤ 5 (mettre à jour son RangeError et l'en-tête de `gram.js`).
- [ ] **Step 3: Run** `node tests/t98.js && node tests/t93.js && node tests/t94.js && node tests/t97.js` → tout passe (t94 : limite de temps inchangée).
- [ ] **Step 4: Commit** `feat(gram): Analyser P4–P5, générateur et annotations de fonction (3.48)` avec les lignes d'attribution.

### Task 2: Run à choix, diagnostics, état

**Files:**
- Modify: `gram.js` (partie 2), `core.js` (littéraux de `normGram` si besoin)
- Create: `tests/t99.js`
- Modify: `tests/t95.js` (constantes : LIVEP 5, plafond, `m` à p = 5)

**Interfaces:**
- Consumes: Sentence P4–P5 de la tâche 1.
- Produces:
  - `createGramChoiceRun(sentence)` → `{ layout:{ tokens:[{id,w,glue}], mark:[ids], kind:'nat'|'fn', options:[{id,label}] }, choose(id), validate(), active(), state(), done(), result() }`. `options` = `GRAM_NATS` ou `GRAM_FNS` (ordre fixe, jamais la bonne réponse en tête par construction). `layout` ne contient ni `ans`, ni nature, ni fonction, ni clé.
  - `choose(id)` : sélectionne une puce (id inconnu ou question finie : rien ne change) ; `validate()` : `{status:'ok'}` | `{status:'wrong', code, msg}` | `{status:'revealed', code, msg, explain, reveal:[id de la bonne puce]}` | `{status:'refused', code:'empty', msg}` (aucune puce choisie : refus non compté) | `{status:'ignored'}`. `active()` → `{ kind, question }` avec la question fixe. `state()`/`result()` comme `createGramRun`.
  - Diagnostics par calcul (`gramDiagnose` étendu aux cibles `nat`/`fn`, messages dans `gramMsg`) : nature `nat-det-vs-pron`, `nat-adj-vs-nom`, `nat-verbe-vs-nom`, `nat-adv-vs-adj`, `nat-prep-vs-det`, `nat-other` ; fonction `fn-cod-vs-ccl`, `fn-cod-vs-cct`, `fn-attr-vs-cod`, `fn-ccl-vs-cct`, `fn-sujet-vs-cod`, `fn-other`. Chaque message pose la question à se demander (« Peut-on le remplacer par le/la/les ? », « Ça répond à Où ? ou à Quand ? »…) sans donner la réponse au 1ᵉʳ échec.
  - `GRAM_LIVEP = 5` ; `gramFinish(fam, p, ok)` accepte p ∈ 1..5 ; `m` seulement quand une série réussie est jouée à p = 5 ; plus de palier « Bientôt ».

- [ ] **Step 1: Write failing tests** `tests/t99.js` : contrat du run (publication, refus vide, 2ᵉ échec = révélation, double tap), chaque code de diagnostic atteint par une phrase construite, mutation de l'ordre de précédence des règles, aucun « undefined/null/NaN » dans msg/explain, `layout` sans fuite (parcours récursif), état : série P4 réussie → p = 5 ; série P5 réussie → `m` ; essai libre au-dessus du palier débloqué ; sauvegarde importée p = 5 intacte. Mettre à jour `t95` (constantes). Run → FAIL.
- [ ] **Step 2: Implement** run, diagnostics, état, `normGram` si ses littéraux bloquent.
- [ ] **Step 3: Run** `node tests/t99.js && node tests/t95.js && node tests/t98.js` → tout passe.
- [ ] **Step 4: Commit** `feat(gram): run à choix, diagnostics nature et fonction, paliers 4 et 5 jouables (3.48)`.

### Task 3: Écran, route, hub, version 3.48

**Files:**
- Modify: `gramscreen.js`, `app.js` (route `#/gram/ana/<p>` pour p 1..5), `styles.css` (avant « Atelier de calcul »), `core.js` l.4, `sw.js` l.1 (+ liste de fichiers si `gram` s'y trouve déjà : rien de nouveau), `index.html` si nécessaire
- Create: `tests/t100.js`
- Modify: `tests/t96.js` (P4–P5 jouables, plus de « Bientôt »), `tests/t2.js`, `tests/t68.js`, `tests/t73.js`, `t78`, `t79`, `t84`, `t87`, `t88`, `t91` (version)

**Interfaces:**
- Consumes: `createGramChoiceRun`, `GRAM_NATS`, `GRAM_FNS`, `GRAM_LIVEP = 5`.
- Produces: écran de question à choix : phrase en mots non interactifs sauf la cible surlignée (soulignement + marque lisible sans la couleur seule, `aria-label` « mot marqué » / « groupe marqué »), puces fixes (≥ 44 px), « Valider » désactivé sans choix, après échec la même puce ne se revalide pas, message dans une zone aria-live, 2ᵉ échec : bonne puce marquée (!) + explication + « Continuer », un seul appel `gramFinish`, garde anti double-tap 0,45 s, « Signaler une erreur » (réutilise `addReportBtn`, libellés « Ma réponse » / mot ou groupe marqué + message vu dans « Copier la liste »), récapitulatif et « Continuer au palier suivant » jusqu'à P5, « Maîtrisé ✔ » à la fin de P5, hub à 5 paliers jouables, sous-titre de tuile mis à jour.

- [ ] **Step 1: Write failing tests** `tests/t100.js` : hub, route p = 4 et 5 (p = 6 ou mal écrit → retour hub), parcours complet P4 et P5 par jsdom (juste, faux puis juste, faux puis faux = révélation), série 5 sur 5 → palier suivant / maîtrise, essai libre, reprise après retour arrière, `noErr` générique, DOM sans nature ni fonction (comparer le DOM avant/après l'action), rapport. Mettre à jour t96 et les tests de version. Run → FAIL.
- [ ] **Step 2: Implement** l'écran, la route, le CSS, la version.
- [ ] **Step 3: Captures** 320 px et 390 px via Chromium `file://` (P4 et P5, avant et après erreur) pour contrôle visuel (pas de serveur HTTP) ; contrôler contraste (même méthode que t96).
- [ ] **Step 4: Run** la suite complète en arrière-plan : `node tests/run-all.js 2>&1 | tail -1` doit afficher « Tout passe (N fichiers) ».
- [ ] **Step 5: Commit** `feat(gram): écran des paliers 4 et 5, version 3.48`.
