/* Lot 2, tâche 3 : compteurs, anneau et barre animés (texte final toujours posé d'abord ; animation seulement sous no-preference). */
const fs = require('fs');
const { make, check, done } = require('./harness');
const css = fs.readFileSync(require('path').join(__dirname, '..', 'styles.css'), 'utf8');
(async () => {
  const mm = (h, noPref) => { h.w.matchMedia = q => ({ matches: noPref ? /no-preference/.test(q) : /: reduce\)/.test(q), media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }); };
  // rAF piloté à la main : file de rappels, horloge fictive
  const raf = h => { const o = { q: [], n: 0 }; h.w.requestAnimationFrame = f => { o.n++; o.q.push(f); return o.n; }; o.pump = ts => { const q = o.q; o.q = []; q.forEach(f => f(ts)); }; o.run = (ms = 2000, step = 50) => { for (let t = 0; t <= ms; t += step) o.pump(t); }; return o; };
  const mkH = (act, courses) => make({ store: { v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: courses || [], cards: [], decks: [], activity: Object.assign({ days: [] }, act || {}) } });
  const el = (h, txt = 'x') => { const e = h.w.document.createElement('b'); e.textContent = txt; h.w.document.body.appendChild(e); return e; };

  // --- countUp : unité
  let h = mkH(); mm(h, true); let R = raf(h); let e = el(h);
  h.t.countUp(e, 42);
  check('countUp : texte final posé immédiatement', e.textContent === '42', e.textContent);
  check('countUp : sous no-preference une animation est planifiée', R.q.length === 1);
  const seen = []; for (let t = 0; t <= 800; t += 100) { R.pump(t); seen.push(e.textContent); }
  check('countUp : sous no-preference termine exactement sur la valeur', e.textContent === '42' && seen.every(s => /^\d+$/.test(s) && +s >= 0 && +s <= 42), seen.join(','));
  check('countUp : monte en partant de moins que la valeur (pas de NaN)', seen.some(s => +s < 42) && !seen.some(s => /NaN/.test(s)), seen.join(','));
  check('countUp : plus aucun rappel en attente à la fin', R.q.length === 0);
  // from : part de l'ancienne valeur
  h = mkH(); mm(h, true); R = raf(h); e = el(h); h.t.countUp(e, 6, 700, 3);
  const sf = []; for (let t = 0; t <= 800; t += 50) { R.pump(t); sf.push(+e.textContent); }
  check('countUp : paramètre from → va de 3 à 6, jamais en dessous de 3', sf.every(v => v >= 3 && v <= 6) && sf[sf.length - 1] === 6, sf.join(','));
  h = mkH(); mm(h, true); R = raf(h); e = el(h); h.t.countUp(e, 5, 700, 9);
  check('countUp : from invalide (> to) → repart de 0', R.q.length === 1 && (R.pump(0), e.textContent === '0'));
  // second appel
  h = mkH(); mm(h, true); R = raf(h); e = el(h);
  h.t.countUp(e, 10); h.t.countUp(e, 10);
  check('countUp : un second appel sur le même élément ne relance pas', R.q.length === 1, R.q.length);
  R.run(); const n1 = R.n; h.t.countUp(e, 10);
  check('countUp : ni après la fin de l\'animation', R.n === n1 && e.textContent === '10');
  // reduce
  h = mkH(); mm(h, false); R = raf(h); e = el(h);
  h.t.countUp(e, 42);
  check('countUp : sous reduce aucun rAF et valeur directe', R.n === 0 && e.textContent === '42');
  h = mkH(); R = raf(h); e = el(h); // pas de matchMedia du tout (jsdom)
  h.t.countUp(e, 7);
  check('countUp : sans matchMedia aucun rAF, valeur directe', R.n === 0 && e.textContent === '7');
  // invalides
  h = mkH(); mm(h, true); R = raf(h);
  for (const bad of [NaN, Infinity, -Infinity, -3, 2.5, '5', null, undefined]) { e = el(h, 'garde'); h.t.countUp(e, bad); check(`countUp : to=${String(bad)} → texte inchangé, aucun rAF`, e.textContent === 'garde' && R.n === 0, e.textContent); }
  e = el(h, 'x'); h.t.countUp(e, 0);
  check('countUp : 0 → "0" sans animation', e.textContent === '0' && R.n === 0);
  check('countUp : élément absent toléré', (() => { try { h.t.countUp(null, 5); return true; } catch (x) { return false; } })());
  // détaché
  h = mkH(); mm(h, true); R = raf(h); e = el(h); h.t.countUp(e, 50); R.pump(0); R.pump(100);
  const mid = e.textContent; e.remove(); R.run(1000);
  check('countUp : élément détaché en cours de route → l\'animation s\'arrête sans toucher au DOM', e.textContent === mid && R.q.length === 0, mid + '/' + e.textContent);
  h = mkH(); mm(h, true); R = raf(h); e = h.w.document.createElement('b'); h.t.countUp(e, 9);
  check('countUp : élément jamais attaché → valeur posée, pas d\'animation', e.textContent === '9' && R.n === 0);

  // --- écran de fin
  const qsFor = () => [0, 1, 2].map(i => ({ id: 'q' + i, type: 'qcm', q: 'Question ' + i, choices: ['Faux', 'Juste', 'Autre'], answer: 1, explanation: 'E', pitfall: 'P', skill: 'S' }));
  const course = () => ({ id: 'a', subject: 'maths', level: '6e', title: 'Cours a', createdAt: 1, lastOpened: 1, summary: 's', lesson: [], keyPoints: [], questions: qsFor(), scores: [], skills: {}, mistakes: [], path: {} });
  const playQuiz = async (noPref) => {
    const h = mkH({}, [course()]); h.w.REVIZIO_NOAUTOOK = true; await h.wait(60); mm(h, noPref); const R = raf(h); R.held = []; { const rs = h.w.setTimeout; h.w.setTimeout = (f, ms, ...a) => (ms === 200 ? (R.held.push(f), 0) : rs(f, ms, ...a)); }
    h.t.db.courses[0].lastMissed = ['q0', 'q1', 'q2']; await h.go('#/quiz/a/missed'); await h.wait(20);
    for (let i = 0; i < 3; i++) { h.$('.choice[data-k="1"]').click(); h.$('#ok').click(); await h.wait(5); h.$('#nx').click(); await h.wait(5); }
    return { h, R };
  };
  let g = await playQuiz(true);
  const xp = g.h.$('.endxp');
  const m = xp && /^\+(\d+) XP$/.exec(xp.textContent.replace(/\u00a0/g, ' '));
  check('écran de fin : +X XP présent, texte final exact dès le rendu', !!m && +m[1] > 0, xp && xp.textContent);
  check('écran de fin : le compteur attend le délai du fondu (aucun rAF au rendu, texte final déjà là)', g.R.n === 0 && xp.textContent.replace(/\u00a0/g, ' ') === '+' + m[1] + ' XP', g.R.n);
  g.R.held.forEach(f => f());
  check('écran de fin : après le délai le compteur est animé (rAF planifié)', g.R.q.length >= 1, g.R.n);
  g.R.run();
  check('écran de fin : valeur finale exacte après l\'animation', !!xp && /^\+(\d+) XP$/.exec(xp.textContent.replace(/\u00a0/g, ' ')) && xp.textContent.replace(/\u00a0/g, ' ') === '+' + m[1] + ' XP', xp && xp.textContent);
  check('écran de fin : aucune erreur JS', g.h.errors.length === 0, g.h.errors.join('|'));
  g = await playQuiz(false);
  g.R.held.forEach(f => f()); check('écran de fin sous reduce : aucun rAF, valeur directe', g.R.n === 0 && g.R.held.length === 0 && /^\+\d+ XP$/.test(g.h.$('.endxp').textContent.replace(/\u00a0/g, ' ')));

  // --- anneau d'objectif sur l'accueil
  const setToday = (T, o) => { T.db.activity.today = Object.assign({ date: T.today(), cards: 0, qs: 0, n: 0, done: false, sticker: '', chestShown: false }, o); };
  const d0 = new Date(), ymd0 = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
  h = mkH({ today: { date: ymd0, cards: 3, qs: 0, n: 3, done: false, sticker: '', chestShown: false } }); const T = h.t; mm(h, true); R = raf(h); await h.go('#/'); await h.wait(10);
  check('anneau : au premier rendu de la journée, valeur directe sans animation', h.$('.ring-in b').textContent === '3' && R.n === 0 && /--p:\s*20\b/.test(h.$('.ring').getAttribute('style')), h.$('.ring').getAttribute('style'));
  await h.go('#/courses'); await h.go('#/'); await h.wait(10);
  check('anneau : ré-ouvrir l\'accueil sans nouvelle réponse ne rejoue rien', R.n === 0 && h.$('.ring-in b').textContent === '3', R.n);
  setToday(T, { cards: 6 }); await h.go('#/courses'); await h.go('#/'); await h.wait(10);
  check('anneau : après une réponse, texte final posé (6) et aria cohérents', h.$('.ring-in b').textContent === '6' && h.$('.ring').getAttribute('aria-valuenow') === '6' && /6 réponses/.test(h.$('.ring').getAttribute('aria-valuetext')));
  check('anneau : après une réponse, le compteur est animé (rAF planifié)', R.q.length >= 1);
  R.pump(0); check('anneau : le chiffre part de l\'ancienne valeur (3), jamais de 0', +h.$('.ring-in b').textContent >= 3, h.$('.ring-in b').textContent);
  R.run();
  check('anneau : fin exacte sur 6 et --p = 40', h.$('.ring-in b').textContent === '6' && /--p:\s*40\b/.test(h.$('.ring').getAttribute('style')), h.$('.ring').getAttribute('style'));
  check('anneau : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  // reduce : pas d'animation même après une réponse
  h = mkH(); mm(h, false); R = raf(h); setToday(h.t, { cards: 3 }); await h.go('#/'); setToday(h.t, { cards: 6 }); await h.go('#/courses'); await h.go('#/'); await h.wait(10);
  check('anneau sous reduce : valeur finale directe, --p final, aucun rAF', R.n === 0 && h.$('.ring-in b').textContent === '6' && /--p:\s*40\b/.test(h.$('.ring').getAttribute('style')));
  // navigation pendant l'animation : rien ne casse
  h = mkH(); mm(h, true); R = raf(h); setToday(h.t, { cards: 3 }); await h.go('#/'); setToday(h.t, { cards: 6 }); await h.go('#/courses'); await h.go('#/'); await h.go('#/courses'); R.run();
  check('anneau : quitter l\'accueil pendant l\'animation ne produit aucune erreur', h.errors.length === 0, h.errors.join('|'));

  // --- barre d'XP (progrès)
  h = mkH(); mm(h, true); R = raf(h); await h.go('#/progress'); await h.wait(10); const pct0 = h.t.playerStats().pct;
  h.t.addXP(7); await h.go('#/courses'); await h.go('#/progress'); await h.wait(10);
  const bar = h.$('.xpbar > i'), p1 = h.t.playerStats();
  check('barre XP : texte/aria finaux exacts dès le rendu', h.$('.xpbar').getAttribute('aria-valuenow') === String(p1.pct));
  R.run();
  check('barre XP : largeur finale exacte après l\'animation', bar.getAttribute('style').replace(/\s/g, '').includes('width:' + p1.pct + '%'), bar.getAttribute('style'));
  h = mkH(); mm(h, false); R = raf(h); await h.go('#/progress'); h.t.addXP(7); await h.go('#/courses'); await h.go('#/progress'); await h.wait(10);
  check('barre XP sous reduce : largeur finale directe, aucun rAF', R.n === 0 && h.$('.xpbar > i').getAttribute('style').replace(/\s/g, '').includes('width:' + h.t.playerStats().pct + '%'));

  // --- CSS
  const blocks = re => [...css.matchAll(re)].map(x => { let d = 1, k = x.index + x[0].length; while (k < css.length && d) { if (css[k] === '{') d++; else if (css[k] === '}') d--; k++; } return css.slice(x.index, k); });
  const noPref = blocks(/@media \(prefers-reduced-motion: no-preference\)\s*\{/g).join('\n');
  let rest = css; for (const b of blocks(/@media \(prefers-reduced-motion: no-preference\)\s*\{/g)) rest = rest.replace(b, '');
  check('anneau : @property --p déclaré (nombre)', /@property --p\s*\{[^}]*syntax:\s*['"]<number>['"][^}]*inherits:\s*false[^}]*initial-value:\s*0/.test(css));
  check('anneau : transition de --p seulement sous no-preference', /\.ring\s*\{[^}]*transition:\s*--p/.test(noPref) && !/transition:[^;}]*--p/.test(rest));
  check('barre : transition de largeur seulement sous no-preference', /\.xpbar > i[^{]*\{[^}]*transition:\s*width/.test(noPref) && !/\.xpbar[^{]*\{[^}]*transition:/.test(rest), (rest.match(/\.xpbar[^{]*\{[^}]*transition:[^}]*\}/) || [])[0]);
  const blk = (css.match(/\/\* -+ Jeu : compteurs[\s\S]*?\/\* fin compteurs \*\//) || [''])[0];
  check('compteurs : bloc CSS présent et sans couleur en dur', blk.length > 0 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(blk));
  done();
})();
