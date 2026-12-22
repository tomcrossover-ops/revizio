# Atelier de grammaire, lot 3 (Accorder P1–P5) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rendre jouable la famille **Accorder** (`acc`, paliers 1 à 5) de l'atelier de grammaire (version 3.49).

**Architecture:** Même chaîne que les lots 1 et 2 : `gramlex.js` (inchangé sauf besoin prouvé) → `gram.js` (générateur `acc`, run à deux étapes, diagnostics, état : aucune dépendance au DOM) → `gramscreen.js` (hub à deux familles, écran à deux étapes). Lire d'abord les en-têtes de `gram.js` et `gramscreen.js` (contrats, règles d'écran, non-fuite) et les comptes rendus du lot 2 (`.superpowers/sdd/2026-12-22-atelier-grammaire-lot2/task-*-report.md`) : tout ce qui n'est pas dit ici reste comme dans les lots 1 et 2.

**Tech Stack:** JS vanilla sans build, jsdom (`tests/harness.js`).

**Spec:** `docs/superpowers/specs/2026-12-22-atelier-grammaire-lot3-design.md` (et `2026-12-19-atelier-grammaire-design.md`, sections Accorder et Précisions).

## Global Constraints

- Français partout ; aucun clavier (tout est `<button>`). Aucun « undefined / null / NaN » dans un texte affiché ou un signalement (test générique).
- Version **3.49** : `core.js` l.4, `sw.js` l.1, `tests/t2.js`, motif de `t68`, attentes de `t73/t78/t79/t84/t87/t88/t91` (grep `3.48`). CSS nouveau avant le bloc « Atelier de calcul » (t67).
- `gram.js` sans DOM, `rng` injecté. L'écran ne lit JAMAIS la solution : seulement `status`, `msg`, `explain`, `state()`, `layout`, `active()` (et `result().ok`) ; jamais `.code`, `.errors`, `.ans`, `.giver`, `.reveal`, ni la clé de phrase (elle contient la réponse et ne sort pas de `gram.js`). Test de source dans t96/t104.
- Une question = une phrase = UN trou ; deux étapes (donneur, puis fin) ; juste seulement sans erreur à aucune étape ; 2ᵉ échec par étape = révélation + explication ; la question se termine toujours. Série 5, réussite 4, essai libre comptabilisé (`t:{p,r}`), `maxP = 5`, `r ≤ 4`. `GRAM_FAMS` contient déjà `'acc'`.
- Questions fixes (jamais propres à la phrase avant une erreur) : étape 1 « Quel mot commande l’accord du mot incomplet ? Touche-le. » ; étape 2 « Choisis la fin du mot. » Puces à ordre FIXE et identiques à chaque question d'un palier : P1 `rien, e, s, es, x, aux` ; P2 et P3 `e, es, ons, ez, ent` ; P4 `rien, e, s, es` ; P5 `é, ée, és, ées`. La bonne puce ne dépend pas de la place (répartition équilibrée).
- Radical et fin calculés EXPLICITEMENT depuis les formes du lexique (jamais de règle dans le lexique) ; n'entrent que les mots dont la forme = radical + une fin de la liste du palier ; le trou affiche « radical__ » (deux soulignés collés).
- Exclus : accord du participe avec COD antéposé (jamais de COD avant le verbe au passé composé), « tout », « leur », verbes des 2ᵉ/3ᵉ groupes et verbes en -ger/-cer au présent (radical changeant), verbes pronominaux. Adjectifs : uniquement ceux dont les 4 formes = radical + {rien, e, s, es}. Plausibilité sémantique des phrases comme au lot 1 (mêmes champs du lexique).
- Aucune fuite de la réponse dans le DOM (ni donneur, ni fin, ni clé, ni code) ; 320 px lisible ; pas de push sans « Pousse » de Tom.

## Review Focus

- Un trou dont la bonne fin se lit de deux façons (« les enfants joue__ » : faux par construction ; « chev__ » : aux ; homophones « é/ée » à l'oral n'ont pas d'importance, mais « -ent » nom/verbe : jamais de mot dont la forme complète est aussi une autre forme valable au même emplacement) : exclu, testé par un vérificateur indépendant sur 6 000 phrases par palier.
- Pièges voulus mais justes : mot voisin du trou ≠ donneur (P3 : « Les chiens de mon voisin aboi__ » ; « Les filles de ma voisine sont content__ »), pronom COD intercalé, sujets coordonnés (pluriel), « ne » intercalé, avoir + participe invariable (P5), pronoms sujets elles/ils/vous.
- Devinabilité : la puce majoritaire ≤ 45 % (P1 6 puces ; autres paliers ≤ 45 % aussi) ; « le donneur est le mot juste avant le trou » ≤ 45 % en P3 (et ≤ 55 % en P2, P4) ; « la fin se déduit de la dernière lettre du mot voisin » ≤ 45 % ; en P5, avoir/être équilibrés (≈ 35–50 % chacun) et la fin ne se devine pas d'après l'auxiliaire seul.
- Répartition : chaque fin est la bonne réponse dans ≥ 8 % des phrases du palier (sauf `x`/`aux` en P1 : ≥ 4 %) ; séries de 5 avec ≥ 3 fins différentes dans 95 % des cas.
- Écran : étape 1 puis 2 sur le même écran sans perte de focus, deux touches rapides, retour arrière du navigateur, essai libre à P5 non débloqué, sauvegarde importée avec `acc.p = 5`, hub avec deux familles et 320 px.

---

### Task 1: Générateur Accorder P1–P3

**Files:**
- Modify: `gram.js` (partie 1)
- Create: `tests/gramcheck3.js` (vérificateur INDÉPENDANT : règles simples, écrit sans copier la logique du générateur), `tests/t101.js`

**Interfaces:**
- Consumes: lexique (noms, adjectifs, verbes, formes), `gramAssemble`, helpers de plausibilité de P1–P5 d'Analyser.
- Produces:
  - `genGram('acc', p, rng, avoid)` pour p ∈ {1,2,3} (p 4–5 : tâche 2 ; avant elle `RangeError`). `Sentence = { fam:'acc', p, gab, key, tense, text, tokens:[{ id, w, glue, nature }], gap:{ id, stem }, giver:[id], chips:'p1'|'p23'|'p4'|'p5', ans:string, ... }` : `text` contient le mot du trou écrit « radical__ » ; `tokens[gap.id].w` = « radical__ » ; `giver` = id(s) du donneur (P1 adjectif : le nom ; P1 nom pluriel : le déterminant ; P2/P3 : le nom noyau ou pronom sujet ; sujets coordonnés : les deux noyaux ET « et » ne comptent pas, donner les noyaux) ; `ans` ∈ chips ids.
  - `GRAM_ACC_CHIPS` : `{ p1, p23, p4, p5 }`, chacun tableau gelé `[{ id, label }]` dans l'ordre fixe ci-dessus (`rien` s'affiche « rien (pas de lettre) »).
  - `GRAM_GABS` étendu pour `acc` : P1 `adjgn` (« Les petits chats noir__ » interdit : accord correct par construction), `nomgn` ; P2 `adj` sujet-verbe adjacent (nom ou pronom), jamais d'adverbe entre ; P3 `cn` (complément du nom), `coord`, `sep` (ne ou pronom COD intercalé), `adv`.
  - Anti-répétition `avoid` (jamais même phrase, ni même gabarit + verbe + fin à la suite) ; rejet anti-devinette comme au lot 1 (voir Review Focus).
- [ ] **Step 1: Write failing tests** `tests/t101.js` + `gramcheck3.js` : cohérence (6 000 phrases par palier : le mot reconstitué = radical + `ans` est une forme du lexique accordée avec le donneur, vérifié par gramcheck3), exclusions (verbes, adjectifs, mots ambigus), plausibilité, répartition et devinabilité du Review Focus, `avoid`, rng dégénéré (0, 0,999…, NaN, 1), mutations (≥ 12 : échange de fin, donneur voisin, accord au complément du nom, mutation de la liste des puces…). Run → FAIL.
- [ ] **Step 2: Implement** le générateur `acc` P1–P3 (gabarits, calcul explicite radical/fin, donneur, puces, rejet) et mettre à jour l'en-tête de `gram.js`.
- [ ] **Step 3: Run** `node tests/t101.js && node tests/t93.js && node tests/t94.js && node tests/t98.js` → tout passe.
- [ ] **Step 4: Commit** `feat(gram): Accorder P1–P3, générateur (3.49)` avec attribution.

### Task 2: Générateur Accorder P4–P5

**Files:**
- Modify: `gram.js`, `tests/gramcheck3.js`
- Create: `tests/t102.js`

**Interfaces:**
- Consumes: tâche 1.
- Produces: `genGram('acc', p, …)` pour p ∈ {4,5}. P4 `attr` (être, présent/imparfait/futur, sujet adjacent ou avec complément du nom, pronoms et sujets coordonnés admis), chips `p4`. P5 `pce` (être + participe accordé avec le sujet, verbes à auxiliaire être du lexique) et `pca` (avoir + participe invariable : `giver:[]`, `ans:'é'`), jamais de COD avant le verbe, adverbe possible entre l'auxiliaire et le participe, chips `p5` ; répartition être/avoir 35–50 %. `Sentence.noGiver:true` pour `pca` (le run affichera « Aucun mot ne commande l’accord » à toutes les questions de P5).
- [ ] **Step 1: Write failing tests** `tests/t102.js` (mêmes familles de tests que t101 pour P4–P5 ; pièges avoir ; mutation « accord avec avoir » ; sondes de devinabilité P5 : « fin d'après l'auxiliaire seul » ≤ 55 %, « donneur = mot avant l'auxiliaire » ≤ 55 %). Run → FAIL.
- [ ] **Step 2: Implement** P4–P5 dans `gram.js`.
- [ ] **Step 3: Run** `node tests/t102.js && node tests/t101.js && node tests/t97.js && node tests/t98.js`.
- [ ] **Step 4: Commit** `feat(gram): Accorder P4–P5, générateur (3.49)`.

### Task 3: Run à deux étapes, diagnostics, état

**Files:**
- Modify: `gram.js` (partie 2), `core.js` (littéraux de `normGram` si besoin)
- Create: `tests/t103.js`
- Modify: `tests/t95.js` si les constantes changent

**Interfaces:**
- Consumes: Sentence `acc` des tâches 1–2 ; `GRAM_ACC_CHIPS`.
- Produces:
  - `createGramAccRun(sentence)` → `{ layout:{ tokens:[{id,w,glue}], gap:id, noGiver:boolean, options:[{id,label}] }, toggleGiver(id)|chooseNone(), choose(id), validate(), active(), state(), done(), result() }` ; `active()` → `{ kind:'giver'|'ending', question }` (étape courante). `validate()` valide l'étape courante : `{status:'ok'}` (passe à l'étape suivante ou termine) | `{status:'wrong', code, msg}` | `{status:'revealed', code, msg, explain, reveal}` (2ᵉ échec de l'étape : bonne réponse révélée, on passe à l'étape suivante ; question terminée après l'étape 2) | `{status:'refused', code:'empty', msg}` (rien choisi : non compté) | `{status:'ignored'}`. `result()` : `{ ok, errors:[{ code }] }` (jusqu'à 4 entrées). `layout` ne contient ni `ans`, ni `giver`, ni radical séparé, ni clé.
  - `gramMsg` : diagnostics par CALCUL (jamais de texte écrit par phrase) : étape 1 `acc-giver-neighbour`, `acc-giver-cn` (noyau confondu avec le complément du nom), `acc-giver-receiver`, `acc-giver-det` (P1 adjectif : déterminant touché au lieu du nom), `acc-giver-none` (mot touché alors qu'aucun ne commande, P5 avoir), `acc-giver-other` ; étape 2 `acc-plural-forgot`, `acc-plural-extra`, `acc-feminine-forgot`, `acc-feminine-extra`, `acc-person-wrong` (P2–P3 : fin d'une autre personne), `acc-avoir-trap` (P5 : accord fait avec avoir), `acc-other`. Chaque message pose la question à se demander (« Le mot qui commande l'accord est-il au pluriel ? », « Avec avoir, que dit la règle ? »), sans donner la bonne fin au 1ᵉʳ échec ; explication complète à la révélation.
  - `gramFinish('acc', p, ok)` et `gramState('acc')` : mêmes séries que `ana` (famille `acc` déjà normalisée) ; maîtrise `m` seulement à p = 5, essai libre comptabilisé, plafond selon `GRAM_LIVEP` (= 5).
- [ ] **Step 1: Write failing tests** `tests/t103.js` : contrat du run (publication sans fuite par parcours récursif, refus vide, 2ᵉ échec = révélation, double tap, étapes dans l'ordre, `noGiver`), chaque code atteint par une phrase construite, mutation de la précédence, aucun « undefined/null/NaN » (toutes combinaisons donnée × attendue sur 3 000 phrases par palier, comme t97), justesse du français des messages (échantillon relu), état `acc` (série, essai libre, `m` à P5, sauvegarde importée p = 5). Run → FAIL.
- [ ] **Step 2: Implement** run, diagnostics, messages, état.
- [ ] **Step 3: Run** `node tests/t103.js && node tests/t95.js && node tests/t99.js && node tests/t101.js && node tests/t102.js`.
- [ ] **Step 4: Commit** `feat(gram): Accorder, run à deux étapes, diagnostics (3.49)`.

### Task 4: Écran, hub à deux familles, version 3.49

**Files:**
- Modify: `gramscreen.js`, `app.js` (route `#/gram/acc/<p>`, p 1..5), `styles.css` (avant « Atelier de calcul »), `core.js` l.4, `sw.js` l.1, `index.html` si nécessaire, `tests/harness.js` (exports), `tests/t96.js`, `tests/t100.js` (hub à deux familles, tuile), `tests/t2.js`, `tests/t68.js`, `t73`, `t78`, `t79`, `t84`, `t87`, `t88`, `t91`
- Create: `tests/t104.js`

**Interfaces:**
- Consumes: `createGramAccRun`, `GRAM_ACC_CHIPS`, états `gramState('ana'|'acc')`.
- Produces: hub « Atelier de grammaire » avec deux familles (Analyser, Accorder), chacune à 5 paliers jouables, état et pastilles par famille, sous-titre de tuile d'accueil résumant les deux (« Analyser : maîtrisé ✔ · Accorder : palier 2 », forme fixée par le test) ; écran Accorder : phrase avec le mot incomplet bien visible (« radical__ » soulignement + libellé « mot incomplet », pas la couleur seule), étape 1 mots tapables (un seul sélectionné, « Valider » désactivé sans choix), étape 2 puces fixes ≥ 44 px, bouton « Aucun mot ne commande l’accord » à toutes les questions de P5 seulement, marque (✓ ✗ !) et message dans une zone aria-live, 2ᵉ échec : bonne réponse marquée + explication + « Continuer », un seul `gramFinish`, garde anti double-tap 0,45 s, `failKey` par étape, « Signaler une erreur » (même mécanisme que le lot 2 : mot incomplet, réponse donnée, message vu ; bonne réponse seulement après révélation), récapitulatif, « Continuer au palier suivant », « Maîtrisé ✔ » à P5, route inconnue ou p hors 1..5 → hub.
- [ ] **Step 1: Write failing tests** `tests/t104.js` : hub deux familles, routes, parcours complets P1…P5 par jsdom (juste, faux puis juste, faux deux fois = révélation à chaque étape), série 5 sur 5, essai libre, retour arrière, fuite (DOM avant/après erreur, rapport, source de gramscreen.js sans lecture de `.code/.errors/.ans/.giver/.reveal`), `noErr` générique, contraste. Mettre à jour t96/t100 et les tests de version. Run → FAIL.
- [ ] **Step 2: Implement** l'écran, les routes, le CSS, la version.
- [ ] **Step 3: Captures** 320 px et 390 px via Chromium `file://` (P1, P3, P5, avant et après erreur ; hub à deux familles) ; les REGARDER (Read sur les PNG) ; contraste des puces ≥ 3:1 dans tous les thèmes.
- [ ] **Step 4: Run** la suite complète en arrière-plan : `node tests/run-all.js 2>&1 | tail -1` doit afficher « Tout passe (N fichiers) ».
- [ ] **Step 5: Commit** `feat(gram): écran Accorder, hub à deux familles, version 3.49`.
