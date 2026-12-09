# Habitude quotidienne (lot 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Faire revenir l'enfant chaque jour : objectif du jour unique avec coffre et autocollants, série avec joker, ligue personnelle, mascotte SVG et rappels sans serveur.

**Architecture:** La logique (objectif, joker, ligue, autocollants) vit dans `learn.js`/`core.js` en fonctions testables, avec de nouveaux champs dans `db.activity`, migrés et inclus dans la sauvegarde/fusion. L'interface (anneau, coffre, collection, ligue, mascotte, bandeau de rappel, réglages) est ajoutée à `app.js`, `theme.js` et `styles.css` en s'appuyant sur ces fonctions. Les rappels passent par un fichier `.ics` et un bandeau en fin de journée (pas de notification poussée).

**Tech Stack:** JS vanilla sans build, CSS (variables de thème), tests jsdom (`cd tests && npm install && node run-all.js`).

**Spec:** `docs/superpowers/specs/2026-12-09-habitude-quotidienne-design.md` (sections « Précisions décidées après relecture » incluses)

## Global Constraints

- Texte en français ; aucune dépendance ; aucune couleur en dur (variables `--ok --ko --primary --card --line --muted --text --bg --gold --warn`) valable dans les 4 thèmes ; animations seulement sous `@media (prefers-reduced-motion: no-preference)` ; sons toujours soumis à `db.settings.sons`.
- Version 3.37 : `APP_VERSION` (core.js), `VERSION` (sw.js), tests/t2.js (~l.151) identiques ; `node tests/run-all.js` « Tout passe » avant chaque commit. Aucun nouveau fichier JS (sinon index.html, sw.js ASSETS et tests/harness.js à mettre à jour).
- Le comportement du quiz/bilan 3.36, les packs, la notation et le calcul de `streak()` sur les anciens jours ne changent pas (une série existante ne baisse jamais à la mise à jour).
- Valeurs par défaut sûres : un `db` ou une sauvegarde sans les nouveaux champs doit rester valide (migration silencieuse dans `migrate`).
- Pas de faux adversaires, pas de vies, pas de ton culpabilisant, pas de notification répétée.
- Jour = `today()` local ; semaine = lundi→dimanche.
- Le dernier commit de chaque tâche inclut ses tests ; les tests existants qui supposaient `QUEST`/`SMART_*` sont modifiés vers le nouveau comportement, jamais désactivés.

## Review Focus

- Changer l'objectif en cours de journée (déjà atteint, ou abaissé après 12 réponses) : jamais un second coffre ; `done` jamais défait.
- Série : un jour manqué avec joker, deux jours manqués avec joker (rien consommé), restauration d'une sauvegarde ou réouverture de l'appli le même jour : un palier de joker n'est jamais accordé deux fois ; `jokerDays` jamais dupliqué.
- Ancienne sauvegarde (sans `jokers`, `stickers`, `weeks`…) ou `db` neuf : aucune exception, valeurs par défaut ; fusion de deux sauvegardes sans perte ni doublon d'autocollant.
- Changement d'heure, de fuseau ou horloge qui recule : pas de série négative, pas de semaine qui se recalcule en boucle.
- Coffre : fermeture de l'appli avant l'ouverture → l'autocollant est déjà enregistré ; l'overlay ne s'affiche qu'une fois par jour ; accessible au clavier.

---

### Task 1: Objectif du jour, coffre, autocollants, schéma d'activité

**Files:**
- Modify: `learn.js` (`QUEST`, `questState`, `checkQuest`, `onCardGraded`, `onQuizAnswered`, `SMART_*`/`buildSession`), `core.js` (`migrate`, `BACKUP_SETTINGS`, `backupData`, `restoreData` fusion), `app.js` (`viewSettings` : sélecteur d'objectif), `session.js` si la taille de séance est lue ailleurs
- Test: `tests/t47.js` (create) ; adapter les tests qui lisent `QUEST` ou `SMART_CARDS`/`SMART_QUESTIONS`

**Interfaces:**
- Produces: `GOALS = [10, 15, 25]` ; `dailyGoal(): number` (`db.settings.dailyGoal` si dans GOALS, sinon 15) ; `questState()` renvoie `{date, cards, qs, n, done, sticker}` (`n` = cartes notées + questions répondues du jour, exercices de séance compris car ils passent par `recordQuizResults`→`onQuizAnswered`) ; `checkQuest()` : si `!done && n >= dailyGoal()` → `done = true`, `addXP(XP_GAIN.quest)`, `sticker = drawSticker()` (enregistré immédiatement) ; `STICKERS` (20 objets `{id, emoji, name}`) ; `drawSticker(): string` (id aléatoire non possédé dans le cycle courant, cycle = `floor(stickers.length / 20)` ; ajoute `{id, day: today()}` à `db.activity.stickers`) ; `smartSizes(): {cards, questions}` avec `cards = round(goal * 0.7)`, `questions = goal - cards` (15 → 11 + 4) remplaçant les usages de `SMART_CARDS`/`SMART_QUESTIONS` (séance du jour, mini-quiz = `questions - 1`).
- Produces (schéma, utilisé par les tâches suivantes) : `db.activity` reçoit `jokers: 0, jokerDays: [], jokerMilestone: 0, stickers: [], weeks: {}, league: {rank: 0, weekStart: '', goal: 0, promoted: false}` par défaut dans `migrate` ; `BACKUP_SETTINGS` + `'dailyGoal'`, `'reminderHour'` ; fusion de sauvegardes : `jokers` = max, `jokerMilestone` = max, `jokerDays` et `stickers` (par `id`+`day`) = union sans doublon, `weeks` = max par semaine, `league.rank` = max.

- [ ] **Step 1: Write the failing tests** (`tests/t47.js`) — `objectif : défaut 15 et valeurs invalides ignorées`, `objectif : n compte cartes et questions (y compris exercices de séance)`, `objectif : atteint → done, +50 XP une seule fois, un autocollant enregistré`, `objectif : relever l'objectif après accomplissement ne défait pas done ni ne redonne de coffre`, `objectif : abaisser l'objectif à 10 après 12 réponses accomplit la journée`, `autocollants : sans doublon dans un cycle de 20 puis nouveau cycle`, `séance : tailles 10/15/25 → smartSizes` , `schéma : migrate pose les défauts sur une activité ancienne`, `sauvegarde : aller-retour et fusion des nouveaux champs (max/union)`, `réglages : le sélecteur #goal écrit db.settings.dailyGoal`.
- [ ] **Step 2: Run** `node tests/t47.js` — doit échouer.
- [ ] **Step 3: Implement** les fonctions ci-dessus aux emplacements indiqués ; la liste `STICKERS` : 20 emojis d'objets de savoir/aventure (🦊 interdit : choisir parmi 📚🎒🧭🔭🧪🎨🎵⚽🚀🌈🍀🐢🐙🦄🐝🌻⭐🧩🏆🪁) avec un nom français court ; `nextStep`/`homeBanner` ne changent pas.
- [ ] **Step 4: Run** `node tests/t47.js` puis `node tests/run-all.js` — tout passe.
- [ ] **Step 5: Commit** `feat(habitude): objectif du jour, coffre, autocollants et schéma d'activité`.

### Task 2: Série avec joker

**Files:**
- Modify: `core.js` (`streak`), `learn.js` ou `core.js` (`applyJoker`), `app.js` (appel à l'ouverture dans le démarrage de l'appli)
- Test: `tests/t48.js` (create)

**Interfaces:**
- Consumes: `db.activity.jokers`, `jokerDays`, `jokerMilestone` (Task 1).
- Produces: `streak(): number` — pure, compte les jours consécutifs présents dans `days` ∪ `jokerDays` en partant d'aujourd'hui (ou d'hier si aujourd'hui est vide) ; `realStreak(): number` (jours de `days` seuls, pour les paliers) ; `applyJoker(): 'used' | 'broken' | 'none'` appelée une fois à l'ouverture et après chaque `markActivity` : (a) si la dernière journée couverte est avant-hier exactement et `jokers > 0` → ajoute hier à `jokerDays`, `jokers--`, renvoie `'used'` (toast bienveillant) ; (b) si l'écart est ≥ 2 jours → `jokerMilestone = 0`, renvoie `'broken'`, aucun joker consommé ; (c) palier : quand `realStreak()` atteint un multiple de 7 strictement supérieur à `jokerMilestone` → `jokers = min(2, jokers + 1)`, `jokerMilestone = ce multiple` (une seule fois par palier).

- [ ] **Step 1: Write the failing tests** — `série : ancien comportement inchangé sans joker`, `série : 1 jour manqué + joker → continue, joker consommé, hier dans jokerDays`, `série : 2 jours manqués + joker → brisée, joker conservé`, `série : réouverture le même jour n'utilise pas deux jokers`, `joker : palier de 7 accordé une fois (réserve max 2)`, `joker : jours couverts comptés dans streak() mais pas dans realStreak()`, `série : horloge qui recule (dernier jour dans le futur) ne donne ni NaN ni négatif`.
- [ ] **Step 2: Run** `node tests/t48.js` — doit échouer.
- [ ] **Step 3: Implement** `streak`, `realStreak`, `applyJoker` et l'appel au démarrage (après chargement de `db`, avant le premier rendu) et dans `markActivity` ; `jokerDays` limité aux 60 derniers jours.
- [ ] **Step 4: Run** `node tests/t48.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(habitude): série avec joker`.

### Task 3: Ligue personnelle

**Files:**
- Modify: `learn.js` (`addXP` + nouvelles fonctions), `app.js` (appel à l'ouverture)
- Test: `tests/t49.js` (create)

**Interfaces:**
- Consumes: `db.activity.weeks`, `db.activity.league` (Task 1).
- Produces: `LEAGUES = ['Bronze', 'Argent', 'Or', 'Saphir', 'Diamant']` ; `weekStart(dateStr): string` (lundi de la semaine, `YYYY-MM-DD`) ; `addXP(n)` ajoute aussi `n` à `weeks[weekStart(today())]` (bonus de quête compris) ; `rollWeek(): void` appelée à l'ouverture : si `league.weekStart !== weekStart(today())` → (1) si une semaine précédente existait et `weeks[prev] >= league.goal` (et `league.goal > 0`) → `rank = min(4, rank + 1)`, `promoted = true`, sinon `promoted = false` ; (2) `league.goal = max(100, round(1.1 × moyenne des 3 semaines civiles précédentes, semaines vides comprises))` figé ; (3) `league.weekStart = semaine courante` ; ne garde que les 12 dernières semaines dans `weeks` ; `leagueState(): {rank, name, weekXp, goal, pct, promoted}` (`pct` plafonné à 100).

- [ ] **Step 1: Write the failing tests** — `ligue : début à Bronze, objectif 100 sans historique`, `ligue : XP de la semaine cumulé, bonus de quête inclus`, `ligue : objectif atteint → montée d'un rang max, promoted = true`, `ligue : objectif manqué → rang inchangé (jamais de descente)`, `ligue : objectif = 110 % de la moyenne des 3 semaines, vides comprises`, `ligue : objectif figé pendant la semaine`, `ligue : saut de plusieurs semaines → une seule montée`, `ligue : weekStart pour dimanche/lundi et changement d'heure`.
- [ ] **Step 2: Run** `node tests/t49.js` — doit échouer.
- [ ] **Step 3: Implement** ci-dessus ; appeler `rollWeek()` au démarrage avec `applyJoker()`.
- [ ] **Step 4: Run** `node tests/t49.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(habitude): ligue personnelle`.

### Task 4: Mascotte SVG

**Files:**
- Modify: `theme.js` (fonctions de mascotte), `styles.css`
- Test: `tests/t50.js` (create)

**Interfaces:**
- Produces: `mascot(mood = 'content', size = 72): string` — SVG inline, `role="img"`, `aria-label` français, 4 humeurs `'neutre' | 'content' | 'fete' | 'endormi'` ; personnage original (créature ronde « bulle » avec deux yeux, petite bouche, deux petites pattes ; ni oiseau, ni animal ou personnage existant) ; couleurs uniquement via `var(--primary)`, `var(--card)`, `var(--text)`, `var(--gold)`, `var(--line)` ; `mascotLine(kind): string` avec `kind` dans `'accueil' | 'bravo' | 'rappel' | 'coffre' | 'joker'` renvoyant une phrase courte positive tirée d'une petite liste (jamais de reproche).

- [ ] **Step 1: Write the failing tests** — `mascotte : 4 humeurs, SVG valide, aria-label non vide`, `mascotte : aucune couleur en dur (#hex, rgb())`, `mascotte : humeur inconnue → repli sur « content »`, `mascotte : chaque kind renvoie une phrase non vide sans mots de reproche (liste de mots interdits)`.
- [ ] **Step 2: Run** `node tests/t50.js` — doit échouer.
- [ ] **Step 3: Implement** `mascot` et `mascotLine` ; CSS d'une classe `.mascot` (petite animation de respiration sous `no-preference`).
- [ ] **Step 4: Run** `node tests/t50.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(habitude): mascotte SVG`.

### Task 5: Interface — anneau, coffre, collection, ligue

**Files:**
- Modify: `app.js` (`viewHome`, `statusHtml`, `viewProgress`, `route`), `session.js` (écran de fin : ligne objectif/série), `styles.css`
- Test: `tests/t51.js` (create) ; adapter les tests de `statusHtml` qui lisent « Réviser N cartes » / « Répondre à N questions »

**Interfaces:**
- Consumes: `dailyGoal`, `questState`, `STICKERS`, `streak`, `leagueState`, `mascot`, `mascotLine`, `sfx`, `confetti`.
- Produces: `goalRingHtml(): string` — anneau `role="progressbar"` (`aria-valuenow = min(n, goal)`, `aria-valuemax = goal`) avec « n / objectif », la série 🔥 (et 🃏 × jokers si > 0), le rang de ligue et la mascotte (`'fete'` si `done`, `'content'` sinon) ; placé sur l'accueil à la place de la ligne `statusline` actuelle (qui reste accessible dans Progrès) ; `statusHtml` remplace les deux lignes `qline` par une seule ligne d'objectif ; `viewProgress` ajoute « Ma collection » (grille des 20 autocollants du cycle courant, possédés en couleur et les autres grisés avec `?`) et la carte « Ligue » (affichée aussi brièvement sur l'accueil le dimanche et le lundi ; rang, barre vers l'objectif de la semaine, `promoted` → message de félicitations une fois) ; `maybeShowChest(): void` appelé en fin de `route()` : si `questState().done && sticker && !questState().chestShown` → affiche un overlay `role="dialog" aria-modal="true"` (coffre qui s'ouvre, l'autocollant, mascotte `'fete'`, bouton « Super ! » qui reçoit le focus et ferme sur Échap), `sfx('end')`, `confetti`, puis `chestShown = true`.

- [ ] **Step 1: Write the failing tests** — `accueil : l'anneau montre n/objectif, aria-valuenow plafonné`, `accueil : mascotte « fete » quand l'objectif est atteint`, `progrès : collection avec possédés et verrouillés`, `progrès : carte ligue avec rang et pourcentage`, `coffre : overlay une seule fois par jour après l'objectif, focus sur le bouton, Échap ferme`, `coffre : fermé sans ouvrir → au prochain rendu il ne revient pas (chestShown posé à l'ouverture, autocollant déjà enregistré)`, `séance : l'écran de fin affiche la série et l'objectif`, `statusHtml : une seule ligne d'objectif`.
- [ ] **Step 2: Run** `node tests/t51.js` — doit échouer.
- [ ] **Step 3: Implement** ; styles de l'anneau (`conic-gradient` sur variables, texte central lisible), de l'overlay (animation d'ouverture sous `no-preference`), de la grille de collection, mobile 390 px sans débordement horizontal ; vérifier visuellement avec Playwright (captures 390 px, 4 thèmes : accueil, Progrès, overlay du coffre) et joindre les chemins au rapport.
- [ ] **Step 4: Run** `node tests/t51.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(habitude): anneau d'objectif, coffre, collection et ligue`.

### Task 6: Rappels et réglages

**Files:**
- Modify: `app.js` (`homeBanner`, `viewSettings`), `core.js` ou `app.js` (génération `.ics`), `styles.css`
- Test: `tests/t52.js` (create)

**Interfaces:**
- Consumes: `streak`, `questState`, `mascot`, `mascotLine('rappel')`, `db.settings.reminderHour`, `db.settings.remindSnooze`.
- Produces: `icsReminder(hour: number): string` — texte `.ics` (lignes CRLF) `BEGIN:VCALENDAR … BEGIN:VEVENT`, `UID:revizio-rappel@revizio`, `DTSTART` flottant (sans fuseau) à `hour:00` le jour courant, `RRULE:FREQ=DAILY`, `SUMMARY:Révizio — ta séance du jour`, `BEGIN:VALARM` (déclenchement à l'heure), `END:VEVENT END:VCALENDAR` ; `reminderDue(now = new Date()): boolean` — vrai si `now.getHours() >= 17`, `streak() >= 1`, `!questState().done` et `remindSnooze !== today()` ; `homeBanner` ajoute, après les bandeaux existants (jamais deux à la fois), un bandeau « rappel » avec la mascotte `'endormi'` et `mascotLine('rappel')`, fermable (pose `remindSnooze = today()`) ; si `Notification.permission === 'granted'` et l'appli est ouverte, `reminderDue()` déclenche aussi une seule notification locale par jour (jamais de demande de permission automatique) ; Réglages : sélecteur d'objectif (Task 1, présent), sélecteur d'heure de rappel (`reminderHour`, 7 à 21, défaut 18) et bouton « Ajouter un rappel à mon calendrier » qui télécharge le `.ics` (même mécanisme de téléchargement que la sauvegarde JSON).

- [ ] **Step 1: Write the failing tests** — `ics : structure, CRLF, RRULE quotidien, UID stable, alarme`, `ics : l'heure choisie apparaît dans DTSTART (bornes 7 et 21)`, `rappel : dû à 17 h avec série ≥ 1 et objectif non atteint`, `rappel : pas dû avant 17 h, ni si objectif atteint, ni série 0, ni après fermeture du jour`, `bandeau : un seul bandeau à la fois (profil/sauvegarde prioritaires)`, `réglages : l'heure est enregistrée dans db.settings.reminderHour et le bouton déclenche un téléchargement text/calendar`.
- [ ] **Step 2: Run** `node tests/t52.js` — doit échouer.
- [ ] **Step 3: Implement** ci-dessus ; le fichier s'appelle `revizio-rappel.ics`.
- [ ] **Step 4: Run** `node tests/t52.js` puis `node tests/run-all.js`.
- [ ] **Step 5: Commit** `feat(habitude): rappels (bandeau de fin de journée et fichier calendrier)`.

### Task 7: Version 3.37 et vérification d'ensemble

**Files:**
- Modify: `core.js` (`APP_VERSION`), `sw.js` (`VERSION`), `tests/t2.js` (~l.151)

- [ ] **Step 1:** passer les trois versions à `3.37`.
- [ ] **Step 2:** `cd tests && npm install && node run-all.js` → « Tout passe ».
- [ ] **Step 3:** captures Playwright 390 px (accueil, séance terminée avec coffre, Progrès, Réglages) dans les 4 thèmes ; vérifier absence de débordement horizontal et lisibilité.
- [ ] **Step 4:** revue finale de la branche entière (modèle le plus capable), une seule vague de corrections.
- [ ] **Step 5:** commit `chore: version 3.37`, `git push origin main`, vérifier le déploiement Vercel (`list_deployments`, projet « revizio »), puis indiquer à Tom `git pull origin main`.
