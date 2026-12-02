# Exercices guidés (français) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter un type d'exercice `guide` (étapes à choix + réponse finale écrite) et ses premiers contenus de français (CM2 et 6e), livrés aussi aux chapitres déjà installés.

**Architecture:** Un nouveau type dans `normQuestions` (core.js) et `renderExercise` (exercise.js) ; un mode `bilan` (réponse finale seule) passé depuis app.js ; un plafond « 1 guide sur 3 » dans les sélecteurs de séries ; un lot `revizio-guides` dans `applyCorrections` (pack.js) ; le contenu écrit dans `/home/claude/packsrc/overrides` puis compilé par `build.js` dans les packs ET dans des lots.

**Tech Stack:** JS vanilla sans build, tests jsdom (`node tests/run-all.js`), pipeline de contenu Node dans `/home/claude/packsrc`.

**Spec:** `docs/superpowers/specs/2026-12-02-exercices-guides-design.md`

## Global Constraints
- Sans build ; `APP_VERSION` (core.js) = `VERSION` (sw.js) = version affichée testée dans tests/t2.js : passer de `3.32` à `3.33` en fin de plan, pas avant.
- `node tests/run-all.js` doit afficher « Tout passe » avant chaque commit ; les nouveaux tests s'appellent `tests/t37.js`, `t38.js`, `t39.js`, `t40.js`.
- Jamais d'écrasement ni de suppression de questions existantes ; pas de doublon d'énoncé (`normText(q)`) dans un chapitre.
- `ok` d'un guide = réponse finale juste du premier coup, dans les deux modes ; les étapes fausses n'alimentent que `stepErrors`.
- Un guide dont la réponse finale apparaît comme mot entier (≥ 4 lettres, `normText`) dans un `ask` ou un choix d'étape est un échec.
- Contenu écrit par IA, non relu par un humain : à rappeler dans le message final. Réponses en français.
- Ne pas pousser avant la fin de la tâche 6 et d'une revue finale propre.

## Review Focus
- Sauvegarde puis restauration d'une base contenant des guides : aucun champ perdu (`steps` intact).
- Un guide dans un chapitre déjà installé reçu par lot : appliqué une seule fois, rejouable sans doublon après restauration (`guidesDone` remis à zéro comme `hintsDone`).
- Séries courtes (chapitre de 4 questions dont 3 guides) : le plafond ne vide pas la série.
- Clavier seul : on peut parcourir les étapes et saisir la réponse finale sans souris ; focus et `role="status"` après chaque étape.
- Un guide mal formé dans un pack (étape sans choix, `answer` d'étape hors bornes) est ignoré sans casser l'import du reste.

---

### Task 1: Le type `guide` dans les données
**Files:**
- Modify: `core.js` (`normQuestions`, ~l.418-447), `exercise.js` (`answerText` ~l.86-88, libellé de type si `exLabel` existe)
- Test: `tests/t37.js`

**Interfaces:**
- Produces: question normalisée `{id, type:'guide', q, steps:[{ask, choices, answer, why}], answer, accept, explanation, ...meta}` ; `answerText(q)` pour un guide = `q.answer`.

- [ ] **Step 1: Write the failing test** `tests/t37.js` (harnais `make`, appel `T.normQuestions`) avec ces assertions : un guide valide (3 étapes, 3 choix, `answer` final) est conservé avec `steps` intacts ; `ask` tronqué à 90, `why` à 140, chaque choix à 40, `accept` ≤ 4 ; rejeté (liste vide) : < 2 étapes, > 5 étapes, étape avec < 2 ou > 5 choix, `answer` d'étape non entier ou hors bornes, réponse finale vide ; deux guides au même énoncé → 1 seul ; `hint` d'un guide ignoré ; `T.answerText(guide)` renvoie la réponse finale.
- [ ] **Step 2: Run** `node tests/t37.js` — attendu : FAIL.
- [ ] **Step 3: Implement** la branche `type === 'guide'` dans `normQuestions` avant la branche générique `short` (valider `steps` comme ci-dessus, sinon `null`) et l'ajout dans `answerText`. Ajouter `guide` à la liste du harnais si `exLabel`/`qKey` en ont besoin (`qKey` = `kNorm(q.q)` suffit).
- [ ] **Step 4: Run** `node tests/t37.js` puis `node tests/run-all.js` — attendu : « Tout passe ».
- [ ] **Step 5: Commit** `feat(guide): type de question guidé dans normQuestions`.

### Task 2: L'écran guidé (apprentissage et bilan)
**Files:**
- Modify: `exercise.js` (nouvelle branche `q.type === 'guide'` dans `renderExercise`, avant `autoChecked`), `app.js:502` (passer `{ course: qc, mode: !mini && !mode ? 'bilan' : 'learn' }`), `chapter.js`/`session.js` (rien : mode `learn` par défaut)
- Test: `tests/t38.js`

**Interfaces:**
- Consumes: `renderExercise(q, body, done, opts)` ; `sameAnswer(mine, q)`, `EX_TRIES`.
- Produces: `done(ok, {tries, hint:false, stepErrors:number[]})` ; `opts.mode` ∈ `'learn' | 'bilan'` (absent = `learn`).

- [ ] **Step 1: Write the failing test** `tests/t38.js` (guide de 2 étapes, final `jouaient`) : en `learn`, la 1re étape est affichée seule avec `ask` et ses choix ; un mauvais choix affiche `why` et la bonne réponse, enregistre l'indice d'étape dans `stepErrors` puis passe à l'étape suivante ; après les étapes, un champ de saisie corrige comme un `trous` (mêmes `accept`, 2 tentatives) ; `ok` vrai si finale juste du premier coup même avec étape fausse (option 2) ; en `bilan`, seul le champ de saisie apparaît, puis à la correction les étapes sont montrées avec la bonne option ; Entrée valide la saisie ; zone de retour `role="status"`.
- [ ] **Step 2: Run** — attendu : FAIL.
- [ ] **Step 3: Implement** la branche guide dans `renderExercise` en réutilisant la vérification finale existante (`sameAnswer`, `end`, bouton « Signaler »). Pas d'indice 💡 (les étapes en tiennent lieu : `hintOf` n'est pas appelé pour `guide`). Progression « Étape 2 / 4 » dans l'écran.
- [ ] **Step 4: Run** `node tests/t38.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(guide): écran guidé, mode apprentissage et bilan`.

### Task 3: Plafond « 1 guide sur 3 » dans les séries
**Files:**
- Modify: `core.js` (`pickWithMethod` ~l.51, et le sélecteur d'entraînement `pickTrain`), `session.js` si `pickExercises` choisit lui-même (les exposer via le harnais déjà présent)
- Test: `tests/t39.js`

**Interfaces:**
- Produces: `capGuides(list, max): list` — garde au plus `Math.max(1, Math.floor(max / 3))` guides parmi `list` en conservant l'ordre ; si la série serait alors plus courte que le nombre demandé faute d'autres questions, complète avec des guides plutôt que de vider la série.

- [ ] **Step 1: Write the failing test** `tests/t39.js` : liste de 12 `guide` + 6 `trous`, `pickWithMethod(liste, 15)` et `pickTrain` renvoient ≤ 5 / ≤ 2 guides ; chapitre de 3 guides + 1 `trous` demandant 4 : la série contient les 4 questions ; aucune série ne contient de doublon.
- [ ] **Step 2: Run** — attendu : FAIL.
- [ ] **Step 3: Implement** `capGuides` et l'appeler dans `pickWithMethod`, `pickTrain` et `pickExercises` (séance).
- [ ] **Step 4: Run** `node tests/t39.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(guide): plafond de guides par série`.

### Task 4: Lot `revizio-guides` (chapitres déjà installés) et sauvegarde
**Files:**
- Modify: `pack.js` (`applyCorrections`, nouvelle branche `d.format === 'revizio-guides'` à côté de `revizio-hints`, suivi dans `db.settings.guidesDone`), `core.js` (~l.147 : remettre `guidesDone` à zéro avec `fixesDone`/`hintsDone` à la restauration d'une sauvegarde)
- Test: `tests/t40.js`

**Interfaces:**
- Consumes: `normQuestions`, `normText`, `courses[].origin === 'pack'`.
- Produces: fichier de lot `{format:'revizio-guides', version:1, subject, items:[{level, catalogTitle, question:<guide brut>}]}` ; entrée de `corrections.json` `{id:'v333-guides-<niveau>', file:'fixes-guides-<niveau>.json'}`.

- [ ] **Step 1: Write the failing test** `tests/t40.js` : un lot avec 2 guides sur un cours pack déjà présent ajoute les guides absents (clé = énoncé normalisé) sans toucher aux questions existantes ; second passage : 0 changement ; un guide au même énoncé qu'une question existante est ignoré ; un item mal formé (étape sans choix) est ignoré sans bloquer les autres ; `guidesDone` contient l'id, `fixesDone` non ; restauration d'une sauvegarde apportant des chapitres remet `guidesDone` à `[]` ; export puis `applyBackup` d'une base avec guides conserve `steps` intact.
- [ ] **Step 2: Run** — attendu : FAIL.
- [ ] **Step 3: Implement** la branche (même boucle que `revizio-hints`, mais `c.questions.push(...normQuestions([it.question]))` si la clé est absente) et la remise à zéro.
- [ ] **Step 4: Run** `node tests/t40.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(guide): lots de guides pour chapitres installés`.

### Task 5: Pipeline de contenu (validateur, build, pilote CM2 et 6e)
**Files (dans `/home/claude/packsrc`):**
- Create: `overrides/GUIDES-SPEC.md` (format, exemples, règles de fuite, consigne « phrase neuve »), `overrides/validate-guides.js`, `overrides/guides-<niveau>-francais.json` (CM2, 6e)
- Modify: `build.js` (compiler les guides dans les packs ET écrire `fixes-guides-<niveau>.json` + entrée `v333-guides-<niveau>` dans `corrections.json`)
- Test: `revizio-git/tests/t35.js` (ajouter le contrôle générique des guides des packs : structure, fuite, doublons)

**Interfaces:**
- Consumes: `normText` (même définition que core.js), les packs existants (`../revizio-git/packs/<niveau>-francais.json`).
- Produces: `validate-guides.js <niveau>` → code de sortie 0/1 ; contrôles : structure de Task 1, **réponse finale absente (mot entier ≥ 4 lettres) des `ask` et choix**, énoncé absent des questions existantes du même chapitre, pas deux exercices au même énoncé, choix distincts dans une étape.

- [ ] **Step 1: Write the failing test** : dans `tests/t35.js`, boucle sur `packs/*-francais.json` ; chaque question `guide` doit passer `normQuestions` sans être rejetée, ne pas fuiter, et ne pas dupliquer d'énoncé (le test échoue tant que le validateur n'a pas de guides à contrôler : ajouter d'abord 2 guides factices valides dans le jeu de test local, et un cas négatif qui doit être rejeté).
- [ ] **Step 2: Run** — attendu : FAIL.
- [ ] **Step 3: Implement** `GUIDES-SPEC.md`, `validate-guides.js`, la compilation dans `build.js`.
- [ ] **Step 4: Écrire le contenu pilote** : un sous-agent par niveau (CM2, 6e), 10 à 15 guides par chapitre de conjugaison, accords, homophones et sujet/verbe (liste dans la spec), phrases neuves ; puis **seconde passe indépendante** (un agent différent relit chaque guide : justesse de la langue, étapes cohérentes, fuites ; écrit les corrections dans `hints-work`-style `guides-audit-out-<niveau>.json`, appliquées par script).
- [ ] **Step 5: Run** `node validate-guides.js CM2 && node validate-guides.js 6e`, `node build.js` (attendu « 0 problèmes »), `node tests/run-all.js`.
- [ ] **Step 6: Commit** dans `revizio-git` (`content(guide): pilote CM2 et 6e`) et dans `packsrc`.

### Task 6: Autres niveaux, version 3.33 et mise en ligne
**Files:**
- Create: `/home/claude/packsrc/overrides/guides-{CM1,5e,4e,3e}-francais.json`
- Modify: `core.js` (`APP_VERSION='3.33'`), `sw.js` (`VERSION='3.33'`), `tests/t2.js:151` (`3.33`)

- [ ] **Step 1:** Répéter l'écriture, la seconde passe, la validation et le build de la tâche 5 pour CM1, 5e, 4e, 3e (un sous-agent par niveau).
- [ ] **Step 2:** Passer la version à 3.33 dans les trois fichiers ; `node tests/run-all.js` « Tout passe ».
- [ ] **Step 3:** Revue finale du diff entier (un relecteur sur le modèle le plus capable), corriger en une vague, puis commit `v3.33 — Exercices guidés (français)`.
- [ ] **Step 4:** `git push origin main`, copier l'arbre dans `/home/claude/revizio`, vérifier l'état du déploiement Vercel (`list_deployments`), donner à Tom : ce qui change, le fait que les textes sont écrits par IA et non relus, `git pull origin main` à lancer sur le PC.
