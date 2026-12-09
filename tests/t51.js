/* Interface de l'habitude quotidienne : anneau d'objectif, coffre, collection, ligue. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path');
(async () => {
  const mk = (act, st) => make({ store: { v: 2, settings: Object.assign({ apiKey: 'k', level: '6e', profileDone: true, lastBackup: Date.now() }, st || {}), courses: [], cards: [], decks: [], activity: Object.assign({ days: [] }, act || {}) } });
  const setToday = (T, o) => { T.db.activity.today = Object.assign({ date: T.today(), cards: 0, qs: 0, n: 0, done: false, sticker: '', chestShown: false }, o); };
  const parse = (w, s) => new w.DOMParser().parseFromString(s, 'image/svg+xml').documentElement;

  // --- anneau d'objectif sur l'accueil
  { const h = mk({ days: [] }), T = h.t; setToday(T, { cards: 5, qs: 2 }); await h.go('#/');
    const pb = h.$('.goalring [role="progressbar"]');
    check('accueil : anneau role=progressbar, valuenow 7, max 15, min 0', !!pb && pb.getAttribute('aria-valuenow') === '7' && pb.getAttribute('aria-valuemax') === '15' && pb.getAttribute('aria-valuemin') === '0', pb && pb.outerHTML);
    check('accueil : « 7 / 15 » lisible', /7\s*\/\s*15/.test(h.$('.goal').textContent), h.$('.goal') && h.$('.goal').textContent);
    check('accueil : l\'ancienne ligne statusline est remplacée', !h.$('.statusline') && !!h.$('.goal'));
    const html = h.$('#app').innerHTML;
    check('accueil : ordre bouton principal, anneau, matières', html.indexOf('card hero go') < html.indexOf('class="card goal') && html.indexOf('class="card goal') < html.indexOf('subjgrid'));
    check('accueil : série 🔥, pas de 🃏 sans joker', /🔥\s*0/.test(h.$('.goal').textContent) && !/🃏/.test(h.$('.goal').textContent));
    check('accueil : rang de ligue affiché', /Bronze/.test(h.$('.goal').textContent));
    check('accueil : mascotte « content » avant l\'objectif', parse(h.w, h.$('.goal svg.mascot').outerHTML).getAttribute('aria-label') === parse(h.w, T.mascot('content')).getAttribute('aria-label'));
    T.db.activity.jokers = 2; T.db.activity.days = [T.today(), T.addDays(T.today(), -1)]; await h.go('#/progress'); await h.go('#/');
    check('accueil : série et 🃏 × jokers', /🔥\s*2/.test(h.$('.goal').textContent) && /🃏\s*×\s*2/.test(h.$('.goal').textContent), h.$('.goal').textContent);
    setToday(T, { cards: 40, qs: 3 }); h.t.viewHome ? 0 : 0; await h.go('#/progress'); await h.go('#/');
    const pb2 = h.$('.goalring [role="progressbar"]');
    check('accueil : aria-valuenow plafonné à l\'objectif (43 réponses → 15)', pb2.getAttribute('aria-valuenow') === '15' && /15\s*\/\s*15/.test(h.$('.goal').textContent), pb2.outerHTML);
    T.db.settings.dailyGoal = 25; await h.go('#/progress'); await h.go('#/');
    check('accueil : objectif 25 → max 25', h.$('.goalring [role="progressbar"]').getAttribute('aria-valuemax') === '25' && h.$('.goalring [role="progressbar"]').getAttribute('aria-valuenow') === '25');
    check('accueil : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  }
  // --- mascotte fête quand l'objectif est atteint
  { const h = mk(), T = h.t; setToday(T, { cards: 15, n: 15, done: true, sticker: 'livres', chestShown: true }); await h.go('#/');
    const lab = h.$('.goal svg.mascot').getAttribute('aria-label');
    check('accueil : mascotte « fete » quand l\'objectif est atteint', lab === parse(h.w, T.mascot('fete')).getAttribute('aria-label') && !h.$('.goal.todo'), lab);
    check('accueil : « Objectif atteint » annoncé et anneau rempli', /atteint/i.test(h.$('.goal').textContent) && h.$('.goalring [role="progressbar"]').getAttribute('aria-valuenow') === '15' && h.$('.goal').classList.contains('done'));
  }
  // --- statusHtml : une seule ligne d'objectif
  { const h = mk(), T = h.t; setToday(T, { cards: 4, qs: 3 }); await h.go('#/progress');
    check('statusHtml : une seule ligne d\'objectif, 7 / 15', h.$$('.status .qline').length === 1 && /7\s*\/\s*15/.test(h.$('.status .qline').textContent));
    check('statusHtml : plus de « Réviser N cartes » ni « Répondre à N questions »', !/Réviser \d+ cartes|Répondre à \d+ questions/.test(h.$('.status').textContent));
  }
  // --- progrès : collection
  { const h = mk({ stickers: [{ id: 'livres', day: '2026-12-01' }, { id: 'fusee', day: '2026-12-02' }, { id: 'etoile', day: '2026-12-03' }] }), T = h.t; await h.go('#/progress');
    const cells = h.$$('.collection .stk');
    check('progrès : collection de 20 cases', cells.length === 20, cells.length);
    check('progrès : 3 possédés en couleur, 17 verrouillés avec ?', h.$$('.collection .stk.own').length === 3 && h.$$('.collection .stk.lock').length === 17 && h.$$('.collection .stk.lock').every(c => c.textContent.trim() === '?'));
    check('progrès : emoji et nom accessible des possédés', h.$('.collection .stk.own').textContent.includes('📚') && h.$$('.collection .stk.own [role="img"]').every(e => (e.getAttribute('aria-label') || '').length > 2) && h.$$('.collection .stk.lock [role="img"]').every(e => /découvrir/.test(e.getAttribute('aria-label') || '')));
    check('progrès : titre « Ma collection » avec 3 / 20', /Ma collection/.test(h.$('#app').textContent) && /3\s*\/\s*20/.test(h.$('.collection').parentElement.textContent));
    // cycle suivant : tout est possédé une fois + 1
    T.db.activity.stickers = T.STICKERS.map(s => ({ id: s.id, day: '2026-12-01' })).concat([{ id: 'livres', day: '2026-12-09' }]); await h.go('#/'); await h.go('#/progress');
    check('progrès : nouveau cycle → 1 possédé, 19 verrouillés, « Série 2 »', h.$$('.collection .stk.own').length === 1 && h.$$('.collection .stk.lock').length === 19 && /Série 2/.test(h.$('#app').textContent));
  }
  // --- progrès : ligue
  { const h = mk(), T = h.t; T.db.activity.league = { rank: 1, weekStart: T.weekStart(T.today()), goal: 120, promoted: false, celebrated: '' }; T.db.activity.weeks[T.weekStart(T.today())] = 60; await h.go('#/progress');
    const lg = h.$('.league');
    check('progrès : carte ligue avec rang et pourcentage', !!lg && /Argent/.test(lg.textContent) && /50\s*%/.test(lg.textContent) && /60\s*\/\s*120/.test(lg.textContent), lg && lg.textContent);
    const pb = lg.querySelector('[role="progressbar"]');
    check('progrès : barre de ligue role=progressbar aria-valuenow 50', !!pb && pb.getAttribute('aria-valuenow') === '50' && pb.getAttribute('aria-valuemax') === '100');
    check('progrès : pas de félicitations sans promotion', !lg.querySelector('.promo'));
    T.db.activity.weeks[T.weekStart(T.today())] = 5000; await h.go('#/'); await h.go('#/progress');
    check('progrès : pourcentage plafonné à 100', /100\s*%/.test(h.$('.league').textContent) && h.$('.league [role="progressbar"]').getAttribute('aria-valuenow') === '100');
  }
  // --- ligue : promotion célébrée une seule fois
  { const h = mk(), T = h.t, A = T.db.activity, ws = T.weekStart(T.today());
    A.league = { rank: 2, weekStart: ws, goal: 100, promoted: true, celebrated: '' }; await h.go('#/progress');
    check('ligue : promotion → message de félicitations (rang Or)', !!h.$('.league .promo') && /Or/.test(h.$('.league .promo').textContent), h.$('.league').textContent);
    check('ligue : célébration mémorisée (celebrated = weekStart)', A.league.celebrated === ws && A.league.promoted === true);
    await h.go('#/'); await h.go('#/progress');
    check('ligue : plus de message au rendu suivant, même semaine', !h.$('.league .promo'));
    A.league.celebrated = T.addDays(ws, -14); A.league.weekStart = T.addDays(ws, -7); A.league.promoted = false; A.league.rank = 2; A.weeks[A.league.weekStart] = 999; A.league.goal = 100; T.rollWeek(); await h.go('#/');
    check('ligue : une nouvelle promotion à une autre semaine est célébrée à nouveau (dès l\'accueil, quel que soit le jour)', A.league.promoted === true && A.league.rank === 3 && !!h.$('.home-league .promo') && A.league.celebrated === ws, JSON.stringify(A.league));
  }
  // --- schéma : celebrated migré et fusionné avec des valeurs sûres
  { const h = mk(), T = h.t;
    check('schéma : celebrated par défaut vide', T.migrate({}).activity.league.celebrated === '');
    check('schéma : celebrated invalide ramené à vide', ['x', 5, null, {}, '2026-13'].every(v => T.migrate({ activity: { days: [], league: { celebrated: v } } }).activity.league.celebrated === ''));
    check('schéma : celebrated valide conservé', T.migrate({ activity: { days: [], league: { celebrated: '2026-12-07' } } }).activity.league.celebrated === '2026-12-07');
    T.db.activity.league.celebrated = '2026-11-30';
    T.applyBackup({ courses: [], cards: [], decks: [], activity: { days: [], league: { rank: 1, celebrated: '2026-12-07' } } }, 'merge');
    check('fusion : celebrated = plus récent', T.db.activity.league.celebrated === '2026-12-07');
    T.applyBackup({ courses: [], cards: [], decks: [], activity: { days: [] } }, 'merge');
    check('fusion : sauvegarde ancienne sans celebrated → inchangé', T.db.activity.league.celebrated === '2026-12-07');
    const old = migrate0 => 0; void old;
    setToday(T, { cards: 3 }); check('schéma : chestShown faux par défaut, remis à faux le lendemain', T.questState().chestShown === false && (T.db.activity.today.chestShown = true, T.db.activity.today.date = '2000-01-01', T.questState().chestShown === false));
    check('schéma : today ancien sans chestShown → false', (() => { T.db.activity.today = { date: T.today(), cards: 1, qs: 0, n: 1, done: false, sticker: '' }; return T.questState().chestShown === false; })());
    check('schéma : migrate pose chestShown', T.migrate({}).activity.today.chestShown === false);
  }
  // --- revue : rendu pur, restauration, accessibilité, anneau
  { const h = mk(), T = h.t, A = T.db.activity, ws = T.weekStart(T.today());
    A.league = { rank: 2, weekStart: ws, goal: 100, promoted: true, celebrated: '' };
    const snap = JSON.stringify(T.db); const html = T.leagueCardHtml(false), html2 = T.leagueCardHtml(true), ring = T.goalRingHtml();
    check('rendu pur : leagueCardHtml / goalRingHtml n\'écrivent pas dans db', JSON.stringify(T.db) === snap && /promo/.test(html) && /promo/.test(html2));
    await h.go('#/progress'); check('célébration marquée par la vue après affichage', A.league.celebrated === ws);
    for (const [n, txt] of [[0, '0 réponse sur 15'], [1, '1 réponse sur 15'], [2, '2 réponses sur 15']]) { setToday(T, { cards: n }); const d = new h.w.DOMParser().parseFromString(T.goalRingHtml(), 'text/html'); check('aria-valuetext : ' + txt, d.querySelector('[role="progressbar"]').getAttribute('aria-valuetext') === txt); }
    const hb = mk({ today: { date: '2000-01-01' } }), Tb = hb.t; setToday(Tb, { cards: 15, n: 15, done: true, sticker: 'livres', chestShown: false });
    Tb.db.activity.league = { rank: 1, weekStart: Tb.weekStart(Tb.today()), goal: 100, promoted: true, celebrated: '' };
    const bk = JSON.parse(JSON.stringify(Tb.backupData())); const hc = mk(), Tc = hc.t;
    Tc.applyBackup(bk, 'replace');
    check('restauration (replace) le jour même : pas de coffre rejoué, pas de félicitation rejouée', Tc.db.activity.today.chestShown === true && Tc.db.activity.league.celebrated === Tc.db.activity.league.weekStart);
    await hc.go('#/'); check('restauration : aucun overlay', !hc.$('#chest'));
    const hd = mk(); setToday(hd.t, { cards: 15, n: 15, done: true, sticker: 'livres', chestShown: false }); const stored = JSON.parse(JSON.stringify(hd.t.db)); hd.t.migrate(stored);
    check('chargement : un coffre non ouvert reste à ouvrir (migrate ne le marque pas)', stored.activity.today.chestShown === false);
    const he = mk(); await he.go('#/'); let pops = 0; const m0 = he.$('.goal').classList.contains('pop'); setToday(he.t, { cards: 15, n: 15, done: true, sticker: 'x', chestShown: true }); await he.go('#/progress'); await he.go('#/');
    const popNow = he.$('.goal').classList.contains('pop'); await he.go('#/progress'); await he.go('#/');
    check('anneau : animation seulement à l\'atteinte de l\'objectif, pas à chaque rendu', !m0 && popNow && !he.$('.goal').classList.contains('pop'));
    const td = new Date(), tds = td.getFullYear() + '-' + String(td.getMonth() + 1).padStart(2, '0') + '-' + String(td.getDate()).padStart(2, '0'); const hf = mk({ today: { date: tds, cards: 15, qs: 0, n: 15, done: true, sticker: 'x', chestShown: true } }); await hf.go('#/progress'); await hf.go('#/');
    check('anneau : objectif déjà atteint au chargement → pas d\'animation', !hf.$('.goal').classList.contains('pop'));
    check('phrases du coffre : coffre déjà ouvert', hf.t.MASCOT_LINES.coffre.length === 3 && !hf.t.MASCOT_LINES.coffre.some(l => /attend|ouvre ton|est à toi/i.test(l)));
    const hg = mk(); hg.t.rollWeek(); const w = hg.w, RD = w.Date, fx = new RD('2026-12-07T10:00:00').getTime(); w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fx); } static now() { return fx; } };
    hg.t.rollWeek(); await hg.go('#/progress'); await hg.go('#/');
    check('accueil : carte ligue lisible par les lecteurs d\'écran (pas d\'aria-label qui masque)', !hg.$('.home-league').hasAttribute('aria-label'));
    const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
    check('styles : override du h2 du coffre plus spécifique que les thèmes', /html\[data-theme\] \.chest-box h2\s*\{[^}]*border:\s*0[^}]*background:\s*none/.test(css));
  }
  // --- accueil : ligue visible brièvement le dimanche et le lundi seulement
  for (const [day, expect, label] of [['2026-12-06', true, 'dimanche'], ['2026-12-07', true, 'lundi'], ['2026-12-09', false, 'mercredi'], ['2026-12-12', false, 'samedi']]) {
    const h = mk(); const w = h.w, RealDate = w.Date, fixed = new RealDate(day + 'T10:00:00').getTime();
    w.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(fixed); } static now() { return fixed; } };
    h.t.rollWeek(); await h.go('#/progress'); await h.go('#/');
    check('accueil : carte ligue le ' + label + (expect ? ' (visible)' : ' (masquée)'), !!h.$('.home-league') === expect, h.$('#app').textContent.slice(0, 80));
    if (expect) check('accueil (' + label + ') : rang, barre et pourcentage', /Bronze/.test(h.$('.home-league').textContent) && /%/.test(h.$('.home-league').textContent) && !!h.$('.home-league [role="progressbar"]'));
  }
  // --- coffre
  { const h = mk(), T = h.t, w = h.w; setToday(T, { cards: 15, n: 15, done: true, sticker: 'fusee' });
    T.db.activity.stickers = [{ id: 'fusee', day: T.today() }];
    const nav = h.$('a[data-nav="settings"]'); nav.focus();
    await h.go('#/progress');
    const ov = h.$('#chest');
    check('coffre : overlay role=dialog aria-modal=true', !!ov && ov.getAttribute('role') === 'dialog' && ov.getAttribute('aria-modal') === 'true' && !!ov.getAttribute('aria-labelledby') && !!w.document.getElementById(ov.getAttribute('aria-labelledby')));
    const btn = h.$('#chest button');
    check('coffre : bouton « Super ! » seul, focus dessus', !!btn && /^Super\s!$/.test(btn.textContent.trim()) && w.document.activeElement === btn && h.$$('#chest button').length === 1);
    check('coffre : autocollant et mascotte « fete »', ov.textContent.includes('🚀') && /Fusée/.test(ov.textContent) && ov.querySelector('svg.mascot').getAttribute('aria-label') === parse(w, T.mascot('fete')).getAttribute('aria-label'));
    check('coffre : chestShown posé à l\'ouverture, autocollant non retiré', T.questState().chestShown === true && T.db.activity.stickers.length === 1);
    check('coffre : pas de scroll du fond, fond inerte', w.document.body.classList.contains('chest-open') && h.$('#app').hasAttribute('inert'));
    await h.wait(30);
    check('coffre : le focus reste sur le bouton après le changement d\'écran', w.document.activeElement === btn);
    const tab = new w.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }); w.document.dispatchEvent(tab);
    check('coffre : Tab piégé (focus reste, défaut empêché)', tab.defaultPrevented && w.document.activeElement === btn);
    nav.focus(); await h.wait(2);
    check('coffre : le focus qui s\'échappe revient au bouton', w.document.activeElement === btn);
    await h.go('#/'); 
    check('coffre : une seule instance même après une autre navigation', h.$$('#chest').length === 1);
    w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    check('coffre : Échap ferme, fond restauré, focus rendu', !h.$('#chest') && !w.document.body.classList.contains('chest-open') && !h.$('#app').hasAttribute('inert') && w.document.activeElement !== btn && !!w.document.activeElement);
    await h.go('#/progress'); await h.go('#/'); await h.go('#/revise');
    check('coffre : ne revient pas après fermeture (une fois par jour)', !h.$('#chest'));
    check('coffre : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  }
  // --- coffre : fermé par le bouton, pas de coffre sans objectif ni autocollant, jamais en plein exercice
  { const h = mk(), T = h.t, w = h.w; setToday(T, { cards: 3, n: 3 }); await h.go('#/progress');
    check('coffre : rien avant l\'objectif', !h.$('#chest'));
    setToday(T, { cards: 15, n: 15, done: true, sticker: '' }); await h.go('#/'); await h.go('#/progress');
    check('coffre : rien sans autocollant', !h.$('#chest'));
    setToday(T, { cards: 15, n: 15, done: true, sticker: 'inconnu' }); await h.go('#/'); await h.go('#/progress');
    check('coffre : autocollant inconnu → pas d\'overlay, pas d\'erreur, marqué montré', !h.$('#chest') && T.questState().chestShown === true && h.errors.length === 0, h.errors.join('|'));
    T.db.courses.push({ id: 'a', subject: 'maths', level: '6e', title: 'Cours a', createdAt: 1, lastOpened: 1, summary: 's', lesson: [], keyPoints: [], questions: [{ id: 'q0', type: 'qcm', q: 'Question ?', choices: ['A', 'B', 'C'], answer: 1, explanation: 'e', skill: 'S' }], scores: [], skills: {}, mistakes: [], path: {} });
    setToday(T, { cards: 15, n: 15, done: true, sticker: 'livres' }); await h.go('#/quiz/a'); await h.wait(10);
    check('coffre : jamais pendant un exercice (le coffre attend)', !h.$('#chest') && T.questState().chestShown === false);
    await h.go('#/'); await h.wait(5);
    check('coffre : s\'ouvre au retour à l\'accueil', !!h.$('#chest'));
    h.$('#chest button').click();
    check('coffre : le bouton Super ! ferme', !h.$('#chest') && !w.document.body.classList.contains('chest-open'));
  }
  // --- coffre : son et confettis
  { const mkc = async (sons, reduce) => { const h = mk({}, sons === null ? {} : { sons }); const w = h.w; const rs = w.setTimeout; w.setTimeout = (f, ms, ...a) => (ms >= 1000 ? 0 : rs(f, ms, ...a)); let ac = 0; w.AudioContext = function () { ac++; this.currentTime = 0; this.state = 'running'; this.destination = {}; this.createOscillator = () => ({ connect() {}, start() {}, stop() {}, frequency: {}, type: '' }); this.createGain = () => ({ connect() {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, value: 0 } }); };
      w.matchMedia = q => ({ matches: reduce && /reduce/.test(q), addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      setToday(h.t, { cards: 15, n: 15, done: true, sticker: 'livres' }); await h.go('#/progress'); return { h, ac, conf: !!h.$('#chest .confetti') }; };
    let r = await mkc(true, false); check('coffre : son joué si Sons activé', r.ac === 1, r.ac); check('coffre : confettis si animations autorisées', r.conf);
    r = await mkc(false, false); check('coffre : aucun son si Sons désactivé', r.ac === 0, r.ac);
    r = await mkc(true, true); check('coffre : aucun confetti sous prefers-reduced-motion', !r.conf && !!r.h.$('#chest'));
  }
  // --- séance : écran de fin avec série et objectif
  { const store = { v: 2, settings: { name: 'Léo', apiKey: 'k', level: '6e', profileDone: true }, courses: [], cards: [{ id: 'k1', subject: 'maths', chapter: 'Ch', courseId: null, tag: 'definition', front: 'Carte 1 ?', back: 'Rép 1', explain: '', emoji: '🔢', reversible: false, image: null, createdAt: 1, fwd: { step: 0, due: '2000-01-01', lapses: 1 }, rev: null }], decks: [], activity: { days: [], jokers: 1 } };
    const h = make({ store }), { $, $$ } = h; await h.go('#/daily/run'); if ($('#go')) $('#go').click();
    let g = 0; while (!/Mini-bilan|Quête terminée|Séance terminée|Défi/.test($('h1') ? $('h1').textContent : '') && g++ < 20) { if ($('#reveal')) { $('#reveal').disabled = false; $('#reveal').click(); $$('.rate')[2].click(); } else if ($('#nx')) $('#nx').click(); await h.wait(5); }
    const end = $('.endgoal');
    check('séance : l\'écran de fin affiche la série et l\'objectif', !!end && /🔥\s*1\s*jour/.test(end.textContent) && /1\s*\/\s*15/.test(end.textContent) && /🃏\s*×\s*1/.test(end.textContent), end ? end.textContent : $('#app').textContent.slice(0, 200));
    check('séance : écran de fin conserve cartes sues, XP et recommandation', /cartes sues/.test($('#app').textContent) && /XP/.test($('#app').textContent) && /Recommandation/.test($('#app').textContent));
    check('séance : écran de fin avec mascotte', !!$('.endgoal svg.mascot'));
  }
  // --- toasts du joker : phrases de la mascotte
  { const h = mk(), T = h.t, A = T.db.activity, t = T.today(); A.days = [T.addDays(t, -3), T.addDays(t, -2)]; A.jokers = 1; T.applyJoker();
    check('joker utilisé : toast = phrase jokerUtilise', T.MASCOT_LINES.jokerUtilise.some(s => h.$('#toast').textContent.includes(s)), h.$('#toast').textContent);
    const h2 = mk(), T2 = h2.t; T2.db.activity.days = Array.from({ length: 7 }, (_, i) => T2.addDays(T2.today(), -i)); T2.applyJoker();
    check('joker gagné : toast = phrase jokerGagne', T2.db.activity.jokers === 1 && T2.MASCOT_LINES.jokerGagne.some(s => h2.$('#toast').textContent.includes(s)), h2.$('#toast').textContent);
  }
  // --- styles : variables de thème, mouvements seulement si autorisés
  { const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
    const start = css.indexOf('/* Habitude quotidienne'); const blk = start >= 0 ? css.slice(start) : '';
    check('styles : bloc « Habitude quotidienne » présent', blk.length > 500);
    const noMedia = blk.replace(/@media \(prefers-reduced-motion: no-preference\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
    check('styles : aucune couleur en dur (#hex, rgb, hsl) dans le bloc', !/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(blk), (blk.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/ig) || []).join());
    check('styles : animation/transition seulement sous no-preference', !/animation\s*:|transition\s*:/.test(noMedia) && /@media \(prefers-reduced-motion: no-preference\)/.test(blk) && /animation\s*:/.test(blk));
    check('styles : anneau en conic-gradient sur variables', /conic-gradient\([^;]*var\(--/.test(blk));
    check('styles : overlay fixe, scroll du fond bloqué', /\.chest-overlay\s*\{[^}]*position:\s*fixed/.test(blk) && /body\.chest-open[^{]*\{[^}]*overflow:\s*hidden/.test(blk));
  }
  done();
})();
