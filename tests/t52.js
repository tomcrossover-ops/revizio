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
  { const h = mk({}, { reminderHour: 20 }), T = h.t;
    check('heure : valeur enregistrée relue, défaut 18, invalide → 18', T.reminderHour() === 20 && (T.db.settings.reminderHour = undefined, T.reminderHour() === 18) && [3, 25, 'x', 7.5, null].every(v => (T.db.settings.reminderHour = v, T.reminderHour() === 18)) && (T.db.settings.reminderHour = '9', T.reminderHour() === 9 || T.reminderHour() === 18));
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
    check('bandeau : rappel affiché en fin de journée (région nommée, mascotte endormi, phrase rappel)', !!bn && bn.getAttribute('role') === 'region' && !!bn.getAttribute('aria-label') && !!bn.querySelector('svg.mascot') && /endormi|sieste/i.test(bn.querySelector('svg.mascot').getAttribute('aria-label') || '') && T.MASCOT_LINES.rappel.some(s => bn.textContent.includes(s)), bn && bn.outerHTML.slice(0, 300));
    check('bandeau : ton positif (aucun mot culpabilisant)', bn && !/perdu|rate|raté|dommage|oubli|déçu|manqu|dernière chance|vite|urgent/i.test(bn.textContent), bn && bn.textContent);
    check('bandeau : un seul bandeau à la fois', h.$$('.banner').length === 1);
    h.$('#rmLater').click(); await h.wait(5);
    check('bandeau : fermer pose remindSnooze = aujourd\'hui et masque jusqu\'à demain', T.db.settings.remindSnooze === T.today() && !h.$('#rm'));
    await h.go('#/progress'); await h.go('#/'); check('bandeau : reste fermé après navigation', !h.$('#rm'));
    // priorité profil / sauvegarde
    T.db.settings.remindSnooze = ''; T.db.settings.profileDone = false; await h.go('#/progress'); await h.go('#/');
    check('bandeau : profil prioritaire sur rappel', !!h.$('#pf') && !h.$('#rm') && h.$$('.banner').length === 1);
    T.db.settings.profileDone = true; T.db.settings.lastBackup = 0; T.db.activity.days = [T.today(), T.addDays(T.today(), -1), T.addDays(T.today(), -2)]; await h.go('#/progress'); await h.go('#/');
    check('bandeau : sauvegarde prioritaire sur rappel', !!h.$('#bk') && !h.$('#rm') && h.$$('.banner').length === 1);
    fake(10); T.db.settings.lastBackup = Date.now(); await h.go('#/progress'); await h.go('#/');
    check('bandeau : absent le matin', !h.$('#rm'));
    check('bandeau : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  }
  { const h = mk(), T = h.t; withStreak(T); setToday(T, { n: 3, cards: 3 }); const snap = JSON.stringify(T.db);
    const RealDate = h.w.Date; h.w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(at(19).getTime()); } static now() { return at(19).getTime(); } };
    const html = T.homeBanner(), html2 = T.homeBanner();
    check('rendu pur : homeBanner n\'écrit pas dans db', JSON.stringify(T.db) === snap && /id="rm"/.test(html) && /id="rm"/.test(html2));
  }
  // --- notification locale
  { const mkn = async (perm, hr, extra) => {
      const h = mk(); const T = h.t; withStreak(T); setToday(T, { n: 3, cards: 3 }); const calls = []; let asked = 0;
      if (perm !== null) { h.w.Notification = function (title, o) { calls.push([title, o]); }; h.w.Notification.permission = perm; h.w.Notification.requestPermission = () => { asked++; return Promise.resolve('granted'); }; }
      if (extra) extra(T);
      return { h, T, calls, get asked() { return asked; }, run: () => T.remindNotify(at(hr)) };
    };
    let c = await mkn('granted', 19); const r1 = c.run(), r2 = c.run();
    check('notif : une seule notification par jour si permission accordée', r1 === true && r2 === false && c.calls.length === 1, c.calls.length);
    check('notif : texte positif, pas de demande de permission', c.asked === 0 && c.calls[0] && /Révizio/.test(c.calls[0][0]) && !/perdu|raté|vite|urgent/i.test(JSON.stringify(c.calls[0])));
    c = await mkn('default', 19); check('notif : aucune notification ni demande si permission non accordée', c.run() === false && c.calls.length === 0 && c.asked === 0);
    c = await mkn('denied', 19); check('notif : refusée → rien', c.run() === false && c.calls.length === 0 && c.asked === 0);
    c = await mkn(null, 19); check('notif : API absente → aucune exception', c.run() === false);
    c = await mkn('granted', 16); check('notif : pas avant 17 h', c.run() === false && c.calls.length === 0);
    c = await mkn('granted', 19, T => setToday(T, { n: 15, done: true })); check('notif : pas si objectif atteint', c.run() === false && c.calls.length === 0);
    c = await mkn('granted', 19, T => { T.db.settings.remindSnooze = T.today(); }); check('notif : pas si bandeau fermé aujourd\'hui', c.run() === false && c.calls.length === 0);
    c = await mkn('granted', 19); c.h.w.Notification = function () { throw new Error('boom'); }; c.h.w.Notification.permission = 'granted';
    let threw = false; try { c.run(); } catch (e) { threw = true; } check('notif : constructeur qui échoue → aucune exception', !threw);
    c = await mkn('granted', 19); c.T.db.settings.lastRemindNotif = c.T.addDays(c.T.today(), -1); check('notif : la veille ne bloque pas', c.run() === true);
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
    check('réglages : bouton « Ajouter un rappel à mon calendrier »', !!btn && /Ajouter un rappel à mon calendrier/.test(btn.textContent) && btn.type === 'button');
    btn.click();
    check('réglages : le bouton déclenche un téléchargement text/calendar revizio-rappel.ics', h.w.__clicked === 'revizio-rappel.ics' && !!blob && /^text\/calendar/.test(blob.type), blob && blob.type);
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
