# Habitude quotidienne et identité « jeu » — design (2026-12-09)

## Intention
Tom veut que son fils **révise tous les jours sans qu'on le lui demande**. Ses idées de départ (style jeu mobile, boutons 3D, illustrations et micro-animations, séances d'environ 15 questions, retour immédiat avec flash/son/animation, séries, XP, ligues, mascotte) servent ce but : donner à l'enfant une raison simple et agréable de revenir demain. Priorité décidée avec Tom : **la boucle quotidienne d'abord**, l'habillage ensuite.

## Existant dont on part (learn.js, core.js, app.js, theme.js)
- Série `streak()` (jours consécutifs avec une activité, `db.activity.days`), XP et niveaux/rangs (`addXP`, `levelOf`, `rankOf`), quête du jour (`QUEST = {cards:10, qs:3}`, `db.activity.today`, `+50 XP` à l'accomplissement), badges, avatar emoji, 4 thèmes par variables CSS (système, défaut, parchemin, anime), séance du jour (`buildSession`, 12 cartes + 5 questions), bandeau d'accueil `statusline`, sons optionnels (`db.settings.sons`), écran de fin de quiz festif (v3.34+).
- Absent : objectif chiffré visible, protection de la série, récompense à l'accomplissement, mascotte, ligue, rappels.

## Objectifs
1. **Objectif du jour** unique et visible : environ 15 réponses (cartes notées + questions répondues), anneau de progression sur l'accueil et dans la séance. Il remplace la quête actuelle (même `db.activity.today.done`, même +50 XP) pour n'avoir qu'un seul objectif quotidien. Valeur réglable (10 / 15 / 25) dans Réglages, 15 par défaut.
2. **Série bienveillante** : la série garde sa définition actuelle (au moins une activité dans la journée) pour que personne ne perde la sienne à la mise à jour. Ajout d'un **joker** : 1 joker gagné tous les 7 jours de série (maximum 2 en réserve). S'il manque exactement un jour, un joker est consommé automatiquement à la prochaine ouverture et la série continue ; l'appli le dit avec douceur.
3. **Récompense de fin d'objectif** : un coffre qui s'ouvre (animation) à l'accomplissement, +50 XP (existant) et **un autocollant** tiré d'une collection d'une vingtaine d'emojis/illustrations simples, visible dans Progrès (« Ma collection »). Un seul coffre par jour.
4. **Mascotte** : un petit personnage original dessiné en SVG (pas un hibou, aucun personnage existant), avec 4 expressions (neutre, content, fête, endormi) ; elle apparaît sur l'accueil, dans l'écran de fin, dans le bandeau de bonne réponse et à l'ouverture du coffre. Ses phrases sont courtes, positives, jamais culpabilisantes. Couleurs par variables de thème.
5. **Ligue personnelle** (pas de faux adversaires) : un rang hebdomadaire (Bronze, Argent, Or, Saphir, Diamant) qui monte quand l'XP de la semaine atteint un objectif fixé d'après les semaines précédentes (110 % de la moyenne des 3 dernières semaines, minimum 100 XP). Jamais de descente. Affichée dans Progrès et brièvement sur l'accueil le dimanche/lundi.
6. **Rappels réalistes** (l'appli n'a pas de serveur, donc pas de notification poussée) : (a) message d'accueil en fin de journée quand l'objectif n'est pas atteint et que la série est en jeu ; (b) bouton « Ajouter un rappel à mon calendrier » qui télécharge un fichier `.ics` d'événement quotidien avec alarme à l'heure choisie (fonctionne sur téléphone sans serveur) ; (c) si le navigateur a déjà la permission de notifier, une notification locale à l'ouverture de l'appli seulement. Aucune notification insistante.
7. **Lot 2 : habillage « jeu »** : boutons principaux « 3D » (bordure basse épaisse, enfoncement à l'appui, toutes thèmes, sans effet sous `prefers-reduced-motion`), flash et animation de bonne réponse, petites illustrations d'états vides, compteurs qui montent, anneau et barre animés.

## Non-objectifs et anti-objectifs
- Pas de serveur, de comptes, de classement entre joueurs, ni de faux adversaires.
- Pas de vies/cœurs, pas de chronomètre, pas de pression : la série qui se brise est présentée sans reproche ; la mascotte ne gronde jamais.
- Pas de notifications répétées ni de « mascotte insistante » ; pas d'achat, pas de monnaie.
- Pas de changement des règles de notation, des packs, ni du comportement du quiz/bilan livré en 3.36.
- Pas de reprise du personnage ou du style d'une application existante.

## Approches considérées (Tom a choisi A)
- **A (retenue)** : boucle quotidienne d'abord (objectif, série avec joker, coffre/autocollants, mascotte, ligue personnelle, rappels), puis habillage 3D en lot 2. Plus court chemin vers « il y retourne tout seul ».
- B : habillage d'abord (3D, illustrations) puis boucle : plus joli tout de suite, mais rien ne le fait revenir demain.
- C : tout d'un coup avec ligues contre des adversaires : demande un serveur ou de faux joueurs trompeurs.

## Contraintes
- JS vanilla sans build ; 4 thèmes via variables CSS ; texte en français ; sons toujours optionnels (réglage existant) ; animations coupées sous `prefers-reduced-motion`.
- Nouveaux champs d'activité (jokers, jours couverts par un joker, collection d'autocollants, XP par semaine, rang de ligue) : valeurs par défaut sûres, migration silencieuse, **inclus dans la sauvegarde/restauration/fusion** (`backupData`, `restoreData`) ; une ancienne sauvegarde doit rester valide.
- Dates : jour local de l'appareil (`today()`), semaines du lundi au dimanche ; tolérer un changement de fuseau ou d'horloge sans corrompre la série.
- Version suivante 3.37 pour le lot 1, 3.38 pour le lot 2 ; `APP_VERSION`, `sw.js` VERSION et tests/t2.js identiques ; `node tests/run-all.js` « Tout passe » avant chaque commit.
- Accessibilité : rôles/aria pour l'anneau et le coffre, focus clavier, texte lisible dans les 4 thèmes.

## Décisions de conception prises (à relire)
- Une seule quête quotidienne : l'objectif du jour reprend la quête actuelle (10 cartes + 3 questions) et la remplace par un compte total de réponses (réglable).
- La série ne dépend pas de l'objectif (au moins une activité), pour ne pas faire perdre les séries existantes.
- Joker : gagné par tranche de 7 jours de série, réserve de 2, consommé automatiquement pour 1 jour manqué.
- Ligue : seuils personnels, montée seulement ; cinq rangs.
- Rappel : fichier `.ics` plutôt que notification poussée, car sans serveur la poussée est impossible de façon fiable.

## Laissé au builder
Nom et dessin exacts de la mascotte et de ses 4 expressions, liste des autocollants, textes des messages, formules exactes du joker et de la ligue dans les cas limites, emplacement de l'anneau dans l'accueil, découpage en tâches, nom des classes CSS.

## Précisions décidées après relecture (mes choix, modifiables)
- **Ce qui compte pour l'objectif** : chaque carte notée (quelle que soit la note) + chaque question ou exercice répondu, y compris dans la séance du jour (à brancher si ce n'est pas déjà le cas) ; lire une leçon ne compte pas. Un seul compteur `db.activity.today.n` ; `cards` et `qs` restent pour l'affichage. `done` = `n >= objectif`, recalculé : si l'objectif change dans la journée, on ne déclenche jamais un second coffre ; abaisser l'objectif peut accomplir la journée, relever après accomplissement ne la défait pas.
- **Ligue, montée** : la montée se juge sur la dernière semaine enregistrée, pas sur la semaine civile précédente ; une seule montée au retour.
- **Séance du jour** : redimensionnée pour valoir l'objectif (12 cartes + 5 questions = 17 aujourd'hui → ajustée à l'objectif choisi, 15 par défaut).
- **Coffre** : récompense (XP + autocollant) attribuée et enregistrée au moment où l'objectif est atteint ; l'ouverture n'est que l'animation (rien n'est perdu si l'appli se ferme). Autocollants tirés au hasard sans doublon jusqu'à épuisement de la collection (~20) ; ensuite une nouvelle série de la collection recommence (« Série 2 »).
- **Joker** : 1 joker gagné chaque fois que la série atteint un multiple de 7 (une seule fois par palier, mémorisé) ; réserve max 2. À l'ouverture, si exactement 1 jour est manqué et qu'il reste un joker, ce jour est ajouté à `db.activity.jokerDays` et le joker est consommé ; si 2 jours ou plus sont manqués, la série se brise sans consommer de joker. Les jours couverts comptent dans la série affichée mais pas dans `days` (activité réelle) ni pour la ligue. `streak()` reste pure : elle lit `days` + `jokerDays`.
- **Ligue** : XP de la semaine (lundi→dimanche) cumulé dans `db.activity.weeks[lundi]`, bonus de quête compris. Objectif de la semaine = max(100, 110 % de la moyenne des 3 dernières semaines civiles, semaines vides comprises), figé au premier lancement de la semaine. Une montée d'un rang maximum par semaine, annoncée par une courte célébration.
- **Rappels** : « fin de journée » = 17 h (constante) ; la série « en jeu » = série ≥ 1 et objectif non atteint. Réglage de l'heure du rappel `.ics` (défaut 18 h), événement quotidien (`RRULE:FREQ=DAILY`, heure flottante locale, UID stable pour qu'un second téléchargement remplace le premier).
- **Sauvegarde/fusion** : jokers = max, `jokerDays`, autocollants = union, `weeks` = max par semaine, rang de ligue = max ; `BACKUP_SETTINGS` reçoit l'objectif (`dailyGoal`) et l'heure du rappel (`reminderHour`).
- **Périmètre de ce plan** : le lot 1 seulement (3.37). Le lot 2 (habillage 3D, flash, illustrations) aura son propre plan après livraison du lot 1.
