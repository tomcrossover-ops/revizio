/* Rappels : fichier calendrier .ics, bandeau de fin de journée, notification locale, réglages. */
const { make, check, done } = require('./harness');
(async () => {
  const mk = (act, st) => make({ store: { v: 2, settings: Object.assign({ apiKey: 'k', level: '6e', profileDone: true, lastBackup: Date.now() }, st || {}), courses: [], cards: [], decks: [], activity: Object.assign({ days: [] }, act || {}) } });
  const at = (h, m = 0) => { const d = new Date(); d.setHours(h, m, 0, 0); return d; };
  const withStreak = T => { T.db.activity.days = [T.today(), T.addDays(T.today(), -1)]; };
  const setToday = (T, o) => { T.db.activity.today = Object.assign({ date: T.today(), cards: 0, qs: 0, n: 0, done: false, sticker: '', chestShown: false }, o); };
  const unfold = s => s.replace(/\r\n[ \t]/g, '');
  const bytes = s => Buffer.byteLength(s, 'utf8');

  // --- .ics
  { const h = mk(), T = h.t, ics = T.icsReminder(18), lines = ics.split('\r\n');
    check('ics : CRLF partout, finit par CRLF, aucun LF isolé', /\r\n$/.test(ics) && !/(^|[^\r])\n/.test(ics));
    check('ics : structure VCALENDAR > VEVENT > VALARM', lines[0] === 'BEGIN:VCALENDAR' && lines.includes('VERSION:2.0') && lines.includes('BEGIN:VEVENT') && lines.includes('BEGIN:VALARM') && lines.includes('END:VALARM') && lines.includes('END:VEVENT') && lines[lines.length - 2] === 'END:VCALENDAR' && lines.indexOf('BEGIN:VALARM') > lines.indexOf('BEGIN:VEVENT') && lines.indexOf('END:VALARM') < lines.indexOf('END:VEVENT'), ics);
    check('ics : RRULE quotidien et UID stable quelle que soit l\'heure', lines.includes('RRULE:FREQ=DAILY') && lines.includes('UID:revizio-rappel@revizio') && /^UID:revizio-rappel@revizio$/m.test(T.icsReminder(9)) && /^RRULE:FREQ=DAILY$/m.test(T.icsReminder(9)));
    check('ics : DTSTAMP UTC présent, DTSTART flottant (sans Z ni TZID)', /^DTSTAMP:\d{8}T\d{6}Z$/m.test(ics) && /^DTSTART:\d{8}T\d{6}$/m.test(ics) && !/TZID|DTSTART[^:\r]*;/.test(ics));
    check('ics : alarme à l\'heure (TRIGGER:PT0S, ACTION:DISPLAY, DESCRIPTION)', /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:[^\r]+\r\nTRIGGER:PT0S\r\nEND:VALARM/.test(ics) || (lines.includes('TRIGGER:PT0S') && lines.includes('ACTION:DISPLAY') && lines.some(l => l.startsWith('DESCRIPTION:'))), ics);
    check('ics : titre « Révizio — ta séance du jour »', unfold(ics).includes('SUMMARY:Révizio — ta séance du jour'));
    check('ics : aucune ligne > 75 octets', lines.every(l => bytes(l) <= 75), lines.filter(l => bytes(l) > 75).join('|'));
    check('ics : lignes de continuation seulement avec espace initial, texte déplié intact', unfold(ics).split('\r\n').every(l => !/^[ \t]/.test(l)));
    check('ics : DTSTART = jour courant à l\'heure choisie', new RegExp('^DTSTART:' + T.today().replace(/-/g, '') + 'T180000$', 'm').test(ics), ics);
    check('ics : pas de virgule ni point-virgule non échappé dans les textes', unfold(ics).split('\r\n').filter(l => /^(SUMMARY|DESCRIPTION):/.test(l)).every(l => !/(^|[^\\])[,;]/.test(l.replace(/^[A-Z]+:/, ''))));
  }
  { const T = mk().t;
    check('ics : l\'heure apparaît dans DTSTART (7 et 21)', /^DTSTART:\d{8}T070000$/m.test(T.icsReminder(7)) && /^DTSTART:\d{8}T210000$/m.test(T.icsReminder(21)));
    check('ics : heure hors bornes ou invalide → 18 (6, 22, NaN, texte, 18.5, null)', [6, 22, NaN, 'abc', 18.5, null, undefined, -1].every(v => /^DTSTART:\d{8}T180000$/m.test(T.icsReminder(v))));
    check('ics : DTSTART jour courant local (tolère minuit : égal à today)', T.icsReminder(8).includes('DTSTART:' + T.today().replace(/-/g, '') + 'T080000'));
  }
  { const T = mk().t; const ics = T.icsReminder(18); // texte replié puis déplié : caractères intacts
    check('ics : texte déplié sans caractère coupé (pas de U+FFFD), accents conservés', !/\uFFFD/.test(unfold(ics)) && unfold(ics).includes('séance'));
  }
  // --- heure du rappel
  { const h = mk({}, { reminderHour: 20 }), T = h.t; // règle : chaîne de 1-2 chiffres acceptée (sauvegarde ancienne), puis bornée 7-21
    const rh = v => (T.db.settings.reminderHour = v, T.reminderHour());
    check('heure : valeur enregistrée relue, défaut 18 si absente', (T.db.settings.reminderHour = 20, T.reminderHour() === 20) && rh(undefined) === 18);
    check('heure : invalide → 18 (3, 25, \'x\', 7.5, null)', [3, 25, 'x', 7.5, null].every(v => rh(v) === 18));
    check('heure : chaîne \'9\' → 9, chaîne \'25\' → 18, entier 21 et 7 acceptés', rh('9') === 9 && rh('25') === 18 && rh(21) === 21 && rh(7) === 7);
  }
  // --- reminderDue
  { const T = mk().t; withStreak(T); setToday(T, { n: 3, cards: 3 });
    check('rappel : dû à 17 h avec série ≥ 1 et objectif non atteint', T.reminderDue(at(17)) === true && T.reminderDue(at(23, 59)) === true);
  }
  { const T = mk().t; withStreak(T); setToday(T, { n: 3, cards: 3 });
    const before = T.reminderDue(at(16, 59));
    setToday(T, { n: 15, cards: 15, done: true }); const doneQ = T.reminderDue(at(19));
    setToday(T, { n: 3, cards: 3 }); T.db.activity.days = []; const noStreak = T.reminderDue(at(19));
    withStreak(T); T.db.settings.remindSnooze = T.today(); const snoozed = T.reminderDue(at(19));
    T.db.settings.remindSnooze = T.addDays(T.today(), -1); const old = T.reminderDue(at(19));
    check('rappel : pas dû avant 17 h, ni objectif atteint, ni série 0, ni après fermeture du jour', before === false && doneQ === false && noStreak === false && snoozed === false, [before, doneQ, noStreak, snoozed]);
    check('rappel : fermeture d\'hier ne bloque pas aujourd\'hui', old === true);
    check('rappel : toujours un booléen', [before, doneQ, noStreak, snoozed, old].every(v => typeof v === 'boolean'));
  }
  // --- bandeau
  { const h = mk({}, { profileDone: true }), T = h.t; withStreak(T); setToday(T, { n: 3, cards: 3 });
    const RealDate = h.w.Date; const fake = hr => { h.w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(at(hr).getTime()); } static now() { return at(hr).getTime(); } }; };
    fake(19); await h.go('#/'); await h.go('#/progress'); await h.go('#/');
    const bn = h.$('#rm');
    check('bandeau : rappel affiché en fin de journée (région nommée, phrase rappel, sans mascotte propre)', !!bn && bn.getAttribute('role') === 'region' && !!bn.getAttribute('aria-label') && !bn.querySelector('svg') && T.MASCOT_LINES.rappel.some(s => bn.textContent.includes(s)), bn && bn.outerHTML.slice(0, 300));
    const ringSvg = h.$('.goal svg.mascot'), parseL = x => x && x.getAttribute('aria-label');
    check('anneau : mascotte endormie seule (sans phrase) quand le bandeau de rappel est visible', parseL(ringSvg) === new h.w.DOMParser().parseFromString(T.mascot('endormi'), 'image/svg+xml').documentElement.getAttribute('aria-label') && h.$('.goal-say').textContent.trim() === '' && h.$$('.goal-say span').length === 0, parseL(ringSvg));
    check('bandeau : cible de fermeture >= 44 px (classe remind-x)', h.$('#rmLater').classList.contains('remind-x'));
    check('bandeau : ton positif (aucun mot culpabilisant)', bn && !/perdu|rate|raté|dommage|oubli|déçu|manqu|dernière chance|vite|urgent/i.test(bn.textContent), bn && bn.textContent);
    check('bandeau : un seul bandeau à la fois', h.$$('.banner').length === 1);
    h.$('#rmLater').click(); await h.wait(5);
    check('bandeau : fermer pose remindSnooze = aujourd\'hui et masque jusqu\'à demain', T.db.settings.remindSnooze === T.today() && !h.$('#rm'));
    await h.go('#/progress'); await h.go('#/'); check('bandeau : reste fermé après navigation', !h.$('#rm'));
    // priorité profil / sauvegarde
    T.db.settings.remindSnooze = ''; T.db.settings.profileDone = false; await h.go('#/progress'); await h.go('#/');
    check('bandeau : profil prioritaire sur rappel', !!h.$('#pf') && !h.$('#rm') && h.$$('.banner').length === 1);
    check('anneau : sans bandeau de rappel (profil affiché), mascotte endormie AVEC sa phrase de rappel', !!h.$('.goal-say span') && T.MASCOT_LINES.rappel.some(s => h.$('.goal-say').textContent.includes(s)));
    T.db.settings.profileDone = true; T.db.settings.lastBackup = 0; T.db.activity.days = [T.today(), T.addDays(T.today(), -1), T.addDays(T.today(), -2)]; await h.go('#/progress'); await h.go('#/');
    check('bandeau : sauvegarde prioritaire sur rappel', !!h.$('#bk') && !h.$('#rm') && h.$$('.banner').length === 1);
    fake(10); T.db.settings.lastBackup = Date.now(); await h.go('#/progress'); await h.go('#/');
    check('bandeau : absent le matin, mascotte de l\'anneau « content »', !h.$('#rm') && parseL(h.$('.goal svg.mascot')) === new h.w.DOMParser().parseFromString(T.mascot('content'), 'image/svg+xml').documentElement.getAttribute('aria-label'));
    check('bandeau : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  }
  { const h = mk(), T = h.t; withStreak(T); setToday(T, { n: 3, cards: 3 }); const snap = JSON.stringify(T.db);
    const RealDate = h.w.Date; h.w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(at(19).getTime()); } static now() { return at(19).getTime(); } };
    const html = T.homeBanner(), html2 = T.homeBanner(); const ring = T.goalRingHtml();
    check('rendu pur : homeBanner et goalRingHtml n\'écrivent pas dans db', JSON.stringify(T.db) === snap && /endormi|sieste/i.test(ring) && /id="rm"/.test(html) && /id="rm"/.test(html2));
  }
  // --- notification locale : décision pure, puis livraison
  { const T = mk().t; withStreak(T); setToday(T, { n: 3, cards: 3 }); const W = (hr, perm) => T.remindNotifyWanted(at(hr), perm);
    check('décision : permission accordée + dû → oui', W(19, 'granted') === true);
    check('décision : permission default/denied/absente → non', ['default', 'denied', ''].every(p => W(19, p) === false));
    check('décision : avant 17 h → non', W(16, 'granted') === false);
    setToday(T, { n: 15, done: true }); check('décision : objectif atteint → non', W(19, 'granted') === false);
    setToday(T, { n: 3 }); T.db.settings.remindSnooze = T.today(); check('décision : bandeau fermé aujourd\'hui → non', W(19, 'granted') === false);
    T.db.settings.remindSnooze = ''; T.db.settings.lastRemindNotif = T.today(); check('décision : déjà notifié aujourd\'hui → non', W(19, 'granted') === false);
    T.db.settings.lastRemindNotif = T.addDays(T.today(), -1); check('décision : notifié hier → oui', W(19, 'granted') === true);
  }
  { const sw = require('fs').readFileSync(require('path').join(__dirname, '..', 'sw.js'), 'utf8'), app = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8');
    check('sw.js : gestionnaire notificationclick qui ferme, focalise ou ouvre l\'appli', /addEventListener\('notificationclick'/.test(sw) && /notification\.close\(\)/.test(sw) && /focus\(\)/.test(sw) && /openWindow\(/.test(sw));
    check('app : pas de setInterval ni de déclenchement au passage en arrière-plan pour la notification', !/setInterval\(remindNotify|visibilitychange'[^)]*remindNotify/.test(app) && !/addEventListener\('visibilitychange', \(\) => \{ remindNotify/.test(app));
  }
  { const mkn = (perm, sw, ctor) => {
      const h = mk(); const T = h.t; withStreak(T); setToday(T, { n: 3, cards: 3 }); const calls = { ctor: [], sw: [] }; let asked = 0;
      if (perm !== null) { h.w.Notification = ctor || function (title, o) { calls.ctor.push([title, o]); }; h.w.Notification.permission = perm; h.w.Notification.requestPermission = () => { asked++; return Promise.resolve('granted'); }; }
      if (sw) Object.defineProperty(h.w.navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => sw === 'none' ? undefined : { showNotification: async (t, o) => { if (sw === 'fail') throw new Error('x'); calls.sw.push([t, o]); } } } });
      return { h, T, calls, get asked() { return asked; }, run: (hr = 19) => T.remindNotify(at(hr)) };
    };
    let c = mkn('granted', 'ok'); const r1 = await c.run(), r2 = await c.run();
    check('notif : via service worker quand une registration existe (une seule fois par jour)', r1 === true && r2 === false && c.calls.sw.length === 1 && c.calls.ctor.length === 0, JSON.stringify([r1, r2, c.calls.sw.length, c.calls.ctor.length]));
    check('notif : lastRemindNotif posé après succès, texte positif, aucune demande de permission', c.T.db.settings.lastRemindNotif === c.T.today() && c.asked === 0 && /Révizio/.test(c.calls.sw[0][0]) && !/perdu|raté|vite|urgent/i.test(JSON.stringify(c.calls.sw[0])));
    c = mkn('granted', 'none'); check('notif : service worker sans registration → repli sur le constructeur', await c.run() === true && c.calls.ctor.length === 1 && c.calls.sw.length === 0);
    c = mkn('granted', 'fail'); check('notif : showNotification échoue → repli constructeur', await c.run() === true && c.calls.ctor.length === 1);
    c = mkn('granted', null); check('notif : pas de service worker → constructeur', await c.run() === true && c.calls.ctor.length === 1);
    const boom = function () { throw new Error('Illegal constructor'); };
    c = mkn('granted', 'fail', boom); let threw = false, r = null; try { r = await c.run(); } catch (e) { threw = true; }
    check('notif : tout échoue → pas d\'exception, false, lastRemindNotif NON posé', !threw && r === false && !c.T.db.settings.lastRemindNotif);
    c.h.w.Notification = function (t, o) { c.calls.ctor.push([t, o]); }; c.h.w.Notification.permission = 'granted';
    check('notif : nouvel essai possible après un échec', await c.run() === true && c.T.db.settings.lastRemindNotif === c.T.today());
    c = mkn('default', 'ok'); check('notif : permission non accordée → rien, aucune demande', await c.run() === false && !c.calls.sw.length && !c.calls.ctor.length && c.asked === 0);
    c = mkn(null, null); check('notif : API absente → false sans exception', await c.run() === false);
    c = mkn('granted', 'ok'); const both = await Promise.all([c.run(), c.run()]);
    check('notif : deux déclenchements simultanés → une seule notification', c.calls.sw.length === 1 && both.filter(Boolean).length === 1, JSON.stringify(both));
  }
  // --- réglages
  { const h = mk({}, {}), T = h.t; await h.go('#/settings');
    const sel = h.$('#remindHour'), lab = sel && h.$('label[for="remindHour"]');
    check('réglages : sélecteur d\'heure avec label associé', !!sel && !!lab && lab.textContent.trim().length > 3, h.$('#app').innerHTML.slice(0, 200));
    check('réglages : options 7 à 21, 18 sélectionné par défaut', sel && sel.options.length === 15 && sel.options[0].value === '7' && sel.options[14].value === '21' && sel.value === '18', sel && sel.value);
    sel.value = '20'; h.change(sel);
    check('réglages : l\'heure est enregistrée dans db.settings.reminderHour', T.db.settings.reminderHour === 20 && JSON.parse(h.w.localStorage.getItem('revizio.v1')).settings.reminderHour === 20);
    let blob = null; h.w.URL.createObjectURL = b => { blob = b; return 'blob:x'; };
    const btn = h.$('#icsBtn');
    check('réglages : l\'aide précise retéléchargement et seuil de 17 h', /retélécharge/.test(h.$('#app').textContent) && /17\s*h/.test(h.$('#app').textContent));
    check('réglages : bouton « Ajouter un rappel à mon calendrier »', !!btn && /Ajouter un rappel à mon calendrier/.test(btn.textContent) && btn.type === 'button');
    btn.click();
    check('réglages : le bouton déclenche un téléchargement text/calendar revizio-rappel.ics', h.w.__clicked === 'revizio-rappel.ics' && !!blob && blob.type === 'text/calendar;charset=utf-8', blob && blob.type);
    const txt = await new Promise(r => { const fr = new h.w.FileReader(); fr.onload = () => r(fr.result); fr.readAsText(blob); });
    check('réglages : le fichier téléchargé contient l\'heure choisie', /^DTSTART:\d{8}T200000$/m.test(txt) && txt.startsWith('BEGIN:VCALENDAR'), txt.slice(0, 200));
    check('réglages : exporter JSON inchangé (nom revizio-AAAA-MM-JJ.json, application/json)', (() => { h.w.URL.createObjectURL = b => { blob = b; return 'blob:y'; }; h.$('#exp').click(); return h.w.__clicked === `revizio-${T.today()}.json` && blob.type === 'application/json'; })());
    check('réglages : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  }
  { const h = mk({}, { lastBackup: 0 }), T = h.t; await h.go('#/settings'); const before = T.db.settings.lastBackup; h.$('#icsBtn').click();
    check('réglages : .ics ne marque pas la sauvegarde JSON comme faite', T.db.settings.lastBackup === before);
    check('réglages : aucun débordement horizontal prévu (select pleine largeur dans le formulaire)', !!h.$('#remindHour').closest('.card'));
  }
  done();
})();
