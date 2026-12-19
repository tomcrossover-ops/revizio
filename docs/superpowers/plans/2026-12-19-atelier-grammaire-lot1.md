# Atelier de grammaire, lot 1 (Analyser P1–P3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Livrer la tuile « Atelier de grammaire » (3.47) avec la famille **Analyser** jouable aux paliers 1 à 3 (trouver le verbe, trouver le sujet, sujets et verbes difficiles), phrases générées par code depuis un lexique vérifié.

**Architecture:** `gramlex.js` (données pures) → `gram.js` (assemblage, génération annotée, run, diagnostics, état/séries ; aucune dépendance au DOM) → `gramscreen.js` (hub + question + récapitulatif). Même patron que conv.js / convscreen.js (lire leurs en-têtes : contrat du run, règles d'écran, `normSeries`, essai libre `t`). Familles `ana` et `acc` dans l'état dès la 3.47 ; seule `ana` est visible.

**Tech Stack:** JS vanilla sans build, jsdom (tests/harness.js), Chromium Playwright via `file://` seulement pour les captures.

**Spec:** `docs/superpowers/specs/2026-12-19-atelier-grammaire-design.md` (lire aussi sa section « Précisions »).

## Global Constraints

- Tout texte visible par l'élève est en français ; aucun clavier (tout est `<button>`, jamais d'`<input>`).
- Version **3.47** : `core.js` ligne 4 `APP_VERSION`, `sw.js` ligne 1 `VERSION`, `tests/t2.js`, motif de `tests/t68.js`, attentes de `t73/t78/t79/t84/t87/t88/t91` (grep `3.46.2`).
- CSS nouveau placé **avant** le bloc « Atelier de calcul » de `styles.css` (t67 : ce bloc reste après 80 % du fichier).
- `gram.js` sans DOM ni stockage, `rng` injecté (défaut `Math.random`) ; l'écran ne lit **jamais** la solution (ni groupes annotés, ni `expected`) : il ne voit que ce que le run publie (`active()`, `state()`, ce que le run révèle après échec).
- Série de 5, réussite à 4 (`GRAM_SERIES = 5`, `GRAM_PASS = 4`), essai libre comptabilisé comme en 3.44.3 (`t:{p,r}`), `maxP = 5`, `r ≤ 4`.
- Palier jouable en lot 1 : `GRAM_LIVEP = 3`. P4–P5 affichés « Bientôt », non jouables.
- Un mot ambigu (homographe nom/verbe) n'entre jamais au lexique.
- Pas de push ; un commit par tâche ; attribution en fin de message : `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` puis `Claude-Session: https://claude.ai/code/session_01PXnVgGLoLsJnSoiSiXW8vN`.
- `node tests/run-all.js` doit finir par « Tout passe (N fichiers) » (≈ 10 min : lancer en arrière-plan).

## Review Focus

1. Phrase dont l'analyse est discutable (nom/verbe ambigu, sujet inversé sans mot interrogatif clair) : le test d'invariants doit la rejeter.
2. Élision/contraction fausse (« le arbre », « de les », « à le », « ce ami ») : tests exhaustifs de l'assembleur sur tout le lexique.
3. Sujet : le groupe sujet comprend son complément du nom et les sujets coordonnés ; ne comprend jamais un complément du verbe.
4. Réponse devinable par la forme (verbe toujours 2ᵉ mot, sujet toujours premier groupe, mot le plus long) : sondes ≤ 45 % par gabarit.
5. Fuite de la solution dans le DOM (attributs, `aria-label`, ordre des boutons, focus) avant que l'élève ait agi.

---

### Task 1: Lexique `gramlex.js` + validateur

**Files:**
- Create: `gramlex.js`, `tests/t93.js`
- Modify: `index.html` (balise `<script src="gramlex.js">` avant `gram.js` à venir), `sw.js` (ASSETS)

**Interfaces:**
- Produces (globaux, objets gelés) : `GRAM_NOUNS` : `[{ id, sg, pl, genre:'m'|'f', classe:'humain'|'animal'|'chose', themes:[…] }]` ; `GRAM_ADJ` : `[{ id, ms, fs, mp, fp, pos:'apres'|'avant', classes:[…] }]` ; `GRAM_VERBS` : `[{ id, inf, groupe:1|2|3, aux:'avoir'|'etre', pp:{ms,fs,mp,fp}, forms:{ present:[6], imparfait:[6], futur:[6] }, sujets:[classes], objets:[classes]|null, transitif:bool, themes:[…] }]` (les 6 formes dans l'ordre je, tu, il/elle, nous, vous, ils/elles) ; `GRAM_DET` (`{ def:{ms,fs,mp,fp}, indef:{…}, poss:{…} }`, formes pour `m/f` × `sg/pl`, ex. « mon/ma/mes ») ; `GRAM_PRON` (sujets il, elle, ils, elles, nous, vous, je, tu) ; `GRAM_CC` : `[{ id, w, kind:'lieu'|'temps', themes:[…] }]` (blocs prêts, ex. « dans la cour », « le matin ») ; `GRAM_THEMES` (liste).
- Taille de départ : ≈ 60 noms, 25 adjectifs, 20 verbes (dont être/avoir/aller/faire), ≥ 4 thèmes (école, maison, animaux, sport), mots de niveau 6e, aucun homographe nom/verbe (« ferme », « porte », « couvent », « garde »…), pluriels/féminins irréguliers écrits en toutes lettres.

- [ ] **Step 1: Write the failing test `tests/t93.js`** — exigences en assertions : toutes les entrées ont leurs formes non vides ; pas de doublon d'`id` ni de forme (noms) ; chaque verbe a 3 temps × 6 formes et `pp` 4 formes ; chaque thème a ≥ 8 noms, ≥ 4 verbes, ≥ 3 CC ; chaque classe de sujet d'un verbe existe parmi les noms ; liste noire d'homographes testée ; `gramlex.js` chargé dans `index.html` et `sw.js`.
- [ ] **Step 2: Run** `node tests/t93.js` → échoue (fichier absent).
- [ ] **Step 3: Écrire `gramlex.js`** (données seules, en-tête qui documente les formes et les règles du lexique) et brancher index.html / sw.js.
- [ ] **Step 4: Run** `node tests/t93.js` → passe.
- [ ] **Step 5: Commit** `feat(gram): lexique de l'atelier de grammaire (noms, adjectifs, verbes, compléments)`.

### Task 2: Assembleur et générateur annoté `gram.js` (partie 1)

**Files:**
- Create: `gram.js`, `tests/t94.js`, `tests/gramcheck.js` (second vérificateur indépendant, écrit à part, aucune réutilisation du code de `gram.js`)
- Modify: `index.html`, `sw.js`

**Interfaces:**
- Consumes: constantes de `gramlex.js`.
- Produces : `genGram(fam, p, rng = Math.random, avoid = '') → Sentence` avec `fam='ana'`, `p ∈ {1,2,3}` (autres → `RangeError`) ; `Sentence = { fam, p, key, tense, text, tokens:[{ id, w, glue:boolean, nature }], groups:{ subj:[ids], verb:[ids], cplts:[[ids]…] }, target:'verb'|'subj' }` (`glue` = pas d'espace avant le mot : l'apostrophe d'une élision reste collée) ; `gramAssemble(parts)` (élisions/contractions : le/la→l′, de→d′, à+le→au, à+les→aux, de+le→du, de+les→des, ce→cet, je→j′, apostrophe typographique ’) ; `key` unique par phrase + gabarit (sert à l'anti-répétition via `avoid`).
- Gabarits : P1 = SV, SVO, SV+CC, CC+SV (cible `verb`, présent, 1 verbe) ; P2 = mêmes gabarits, cible `subj` (GN, ou pronom sujet) ; P3 = sujet long (GN + adjectif + complément du nom « de mon voisin »), sujets coordonnés (« Léa et Tom »), sujet séparé du verbe (adverbe ou pronom COD intercalé), passé composé (verbe en 2 mots, `verb` = [aux, pp]), sujet inversé après CC en tête (« Dans la cour jouent les enfants. »), cibles `verb` ou `subj`. Sujet toujours plausible (classe du sujet ∈ `sujets` du verbe).
- Rejet d'échantillons : la position du verbe, du sujet, la longueur de la phrase ne dépendent pas de la cible de façon exploitable (sondes dans t94 : stratégies naïves « verbe = 2ᵉ mot », « sujet = 1ᵉʳ groupe », « mot le plus long », « mot après le 1ᵉʳ déterminant » ≤ 45 % de réussite par gabarit sur 2 000 tirages).

- [ ] **Step 1: Écrire les tests** `t94.js` : (a) assembleur sur tous les mots du lexique pour chaque contexte d'élision (jamais « le arbre », « de les »…) ; (b) 3 000 phrases par palier validées par `tests/gramcheck.js` (accord sujet-verbe, genre/nombre du GN, groupes cohérents, aucun mot hors lexique) ; (c) sujet comprend son complément du nom et les coordonnés, jamais un complément du verbe ; (d) `avoid` évite la répétition ; (e) sondes anti-devinette ; (f) `RangeError` hors paliers ; (g) tokens `glue` corrects (texte reconstruit = `text`).
- [ ] **Step 2: Run** `node tests/t94.js` → échoue.
- [ ] **Step 3: Implémenter** `genGram` et l'assembleur dans `gram.js` (en-tête de contrat comme conv.js) ; rejet par échantillonnage jusqu'à vérification des invariants (repli déterministe documenté si trop d'échecs).
- [ ] **Step 4: Run** `node tests/t94.js` → passe.
- [ ] **Step 5: Commit** `feat(gram): générateur de phrases annotées pour Analyser P1-P3`.

### Task 3: Run, diagnostics, état et séries (`gram.js` partie 2 + `core.js`)

**Files:**
- Modify: `gram.js`, `core.js` (migration/fusion `db.activity.gram`)
- Create: `tests/t95.js`

**Interfaces:**
- Consumes: `genGram`, `Sentence`.
- Produces : `createGramRun(sentence) → { layout:{ tokens:[{id,w,glue}], target:'verb'|'subj' }, toggle(id), validate(), active(), state(), done(), result() }` — `toggle` sélectionne/désélectionne un mot (aucune information sur la solution) ; `validate()` → `{status:'ok'}` | `{status:'wrong', code, msg}` (1ᵉʳ échec) | `{status:'revealed', code, msg, explain, reveal:[ids]}` (2ᵉ échec : la bonne sélection est publiée) | `{status:'refused', code:'empty'}` (rien de sélectionné, non compté) ; `active()` → `{ kind:'verb'|'subj', question }` où `question` est la phrase guide à l'élève (« Quel est le verbe ? », « Qui est-ce qui … ? » sans nommer la réponse) ; `result() → { ok, errors:[{code}] }`, `ok` vrai si aucune erreur.
- Diagnostics (codes + messages avec la question à se poser) : `verb-is-noun`, `verb-aux-only`, `verb-pp-only`, `verb-is-subj`, `verb-other`, `subj-missing-head`, `subj-includes-verb-cplt`, `subj-is-noun-only` (nom noyau seul sans déterminant/adjectif/complément), `subj-partial-coord`, `subj-other`. Chaque erreur est classée par **calcul** à partir des annotations (jamais écrite en dur par phrase).
- État : `GRAM_SERIES = 5`, `GRAM_PASS = 4`, `GRAM_LIVEP = 3`, `gramState(fam)`, `gramFinish(fam, p, ok) → {series, p, r, t}` (comportement 3.44.3 : essai libre au-dessus du palier débloqué dans `t`, série entière réussie valide, rejouer un palier inférieur ne touche rien ; le palier débloqué plafonne à `GRAM_LIVEP + 1` ; la maîtrise `m` seulement à `p = 5`) ; `core.js` : `normGram/mergeGram` basés sur `normSeries/mergeSeries` avec clés `['ana','acc']`, `maxP = 5`, `r ≤ 4`, appelés dans `migrate` et la fusion de sauvegardes (modèle : geo/conv).

- [ ] **Step 1: Écrire `tests/t95.js`** : contrat du run (sélection, doublon, vide refusé non compté, 2 échecs = révélation par étape, `result().ok`), classification de chaque code d'erreur par construction (tests dédiés qui fabriquent la mauvaise sélection), absence de fuite (`active()`/`layout` identiques pour deux phrases de même longueur), états `gramFinish` (série réussie / ratée, essai libre `t`, rejeu, plafond), migration et fusion de sauvegardes anciennes (sans `gram`) et plus récentes.
- [ ] **Step 2: Run** `node tests/t95.js` → échoue.
- [ ] **Step 3: Implémenter** le run, les diagnostics, `gramState/gramFinish` et les wrappers de `core.js`.
- [ ] **Step 4: Run** `node tests/t95.js` puis `node tests/t2.js` → passent.
- [ ] **Step 5: Commit** `feat(gram): run, diagnostics et séries de l'atelier de grammaire`.

### Task 4: Écrans, tuile, accessibilité, version 3.47

**Files:**
- Create: `gramscreen.js`, `tests/t96.js`
- Modify: `app.js` (routes `#/gram`, `#/gram/<fam>/<p>` ; tuile d'accueil + lien ligne « Réviser » ; mode concentré pendant l'exercice), `index.html`, `sw.js`, `styles.css`, `core.js` (version), tests de version listés plus haut

**Interfaces:**
- Consumes: `genGram`, `createGramRun`, `gramState`, `gramFinish`, `GRAM_*`.
- Produces : `viewGram()` (hub : famille Analyser, paliers 1–5, P4–P5 « Bientôt » désactivés, P1–P3 jouables selon l'état ; reprise ; texte d'aide), `viewGramRun(fam, p)` (séries, essai libre « Essai libre · X / N », rejeu), `gramTileSub()` ; icône de tuile 🔤 (vérifier l'absence de conflit avec 🧮 📐 📏 🎯 🔘).
- Écran : phrase en mots-boutons (≥ 44 px, retours à la ligne propres, `glue` respecté), mots sélectionnés visibles sans la couleur seule (soulignement + coche), bouton « Valider », message de diagnostic (`aria-live`), phrase guide `question`, révélation après le 2ᵉ échec (mots corrects marqués), `Quitter` avec confirmation, fin de série (récapitulatif, palier débloqué, « Continuer au palier N »), lecteur d'écran (annonces, noms accessibles sans la réponse). Garde anti double-tap 0,45 s comme conv.

- [ ] **Step 1: Écrire `tests/t96.js`** : route et tuile ; aucun `<input>` ; aucun attribut/`aria-label`/ordre qui trahit la solution (comparaison de DOM entre deux phrases de même gabarit) ; 100 % des paliers 1–3 jouables de bout en bout dans jsdom (série réussie → palier suivant débloqué ; série ratée) ; P4–P5 non jouables (désactivés, aucune route valide : retour au hub) ; essai libre au-dessus du palier débloqué ; mode concentré ; contraste des états (4,5:1 texte / 3:1 graphique dans les 4 thèmes + Système) ; CSS avant « Atelier de calcul » (t67) ; version 3.47 partout.
- [ ] **Step 2: Run** `node tests/t96.js` → échoue.
- [ ] **Step 3: Implémenter** `gramscreen.js`, les routes/tuile de `app.js`, le CSS (avant « Atelier de calcul »), l'inscription dans `index.html` / `sw.js` et la version.
- [ ] **Step 4: Captures Chromium** `file://` seulement (390 et 320 px) du hub, d'une question P1, P2, P3 (sujet long, passé composé), d'une erreur et du récapitulatif ; regarder les images, corriger les débordements.
- [ ] **Step 5: Run** la suite complète en arrière-plan : `node tests/run-all.js 2>&1 | tail -3` → « Tout passe (N fichiers) ».
- [ ] **Step 6: Commit** `feat(gram): atelier de grammaire, Analyser paliers 1 à 3 (3.47)`.
