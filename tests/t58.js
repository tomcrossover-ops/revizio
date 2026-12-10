/* Lot de finition 3.38.2 : mineurs des lots 1 et 2 (✨ en double, mascotte endormie, anneau derrière le coffre, --on-primary, aria du « +N XP », halo, garde anti double-tap, animationend filtré). */
const fs = require('fs');
const path = require('path');
const { make, check, done } = require('./harness');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const css = rd('styles.css');
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const mm = (h, noPref) => { h.w.matchMedia = q => ({ matches: noPref ? /no-preference/.test(q) : /: reduce\)/.test(q), media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }); };
  const raf = h => { const o = { q: [], n: 0 }; h.w.requestAnimationFrame = f => { o.n++; o.q.push(f); return o.n; }; o.pump = ts => { const q = o.q; o.q = []; q.forEach(f => f(ts)); }; return o; };

  // 1. « Rien à revoir » : plus de ✨ (la mascotte « fete » suffit), texte inchangé
  let h = make({ store: base() }); await h.go('#/revise');
  check('Réviser vide : pas de ✨ en double de la mascotte', !!h.$('.hero .empty-art') && !/✨/.test(h.$('.hero').textContent) && !h.$('.hero .big'), h.$('.hero').innerHTML.slice(0, 200));
  check('Réviser vide : texte conservé', /Rien à revoir aujourd'hui — crée ta première carte !/.test(h.$('.hero').textContent));
  h = make({ store: base() }); await h.go('#/review');
  check('Révision vide : pas de ✨ en double de la mascotte', !!h.$('.hero .empty-art') && !/✨/.test(h.$('.hero').textContent) && !h.$('.hero .big'));
  check('Révision vide : texte conservé', /Rien à revoir aujourd'hui\. Reviens demain !/.test(h.$('.hero').textContent));

  // 2. Mascotte endormie : seulement s'il n'y a vraiment rien ; filtre vide → texte seul
  h = make({ store: base({ courses: [{ id: 'c1', subject: 'maths', level: '6e', title: 'Fractions', createdAt: 1, lastOpened: 1, summary: '', lesson: [], keyPoints: [], questions: [], scores: [], skills: {}, mistakes: [], path: {} }] }) });
  await h.go('#/courses');
  h.$('#fq').value = 'zzzzzz'; h.input(h.$('#fq'));
  check('cours : filtre sans résultat → texte seul, aucune mascotte', /Aucun cours ne correspond\./.test(h.$('#list').textContent) && !h.$('#list .empty-art') && !h.$('#list svg'), h.$('#list').innerHTML.slice(0, 160));
  h.$('#fq').value = ''; h.input(h.$('#fq'));
  check('cours : liste revenue, toujours sans mascotte', !!h.$('#list .course') || !h.$('#list .empty-art'));
  h = make({ store: base() }); await h.go('#/courses');
  check('cours : vraiment aucun cours → mascotte endormie', !!h.$('#list .empty-art svg.mascot') && /Aucun cours pour l'instant\./.test(h.$('#list').textContent));
  h = make({ store: base({ cards: [{ id: 'c1', front: 'a', back: 'b', subject: 'maths', fwd: { step: 1, due: 0 } }] }) }); await h.go('#/library');
  h.$('#fq').value = 'zzzzzz'; h.input(h.$('#fq'));
  check('cartes : filtre sans résultat → texte seul, aucune mascotte', /Aucune carte avec ces filtres\./.test(h.$('#list').textContent) && !h.$('#list .empty-art') && !h.$('#list svg'), h.$('#list').innerHTML.slice(0, 160));
  h = make({ store: base() }); await h.go('#/library');
  check('cartes : vraiment aucune carte → mascotte endormie', !!h.$('#list .empty-art svg.mascot') && /Aucune carte pour l'instant\./.test(h.$('#list').textContent));

  const qs = () => [{ id: 'q0', type: 'qcm', q: 'Question zéro', choices: ['Faux', 'Juste', 'Autre'], answer: 1, explanation: 'e', pitfall: 'p', skill: 'S' }];
  const course = { id: 'a', subject: 'maths', level: '6e', title: 'Cours a', createdAt: 1, lastOpened: 1, summary: 's', lesson: [], keyPoints: [], questions: qs(), scores: [], skills: {}, mistakes: [], path: {} };
  // 3. Anneau : sous le coffre, rien ne se joue ; à la fermeture, l'animation démarre ; valeurs finales toujours dans le DOM
  const ringScenario = async chestShown => {
    const hh = make({ store: base({ courses: [JSON.parse(JSON.stringify(course))], activity: { days: [] } }) }); mm(hh, true); const R = raf(hh); const T = hh.t; T.db.courses[0].lastMissed = ['q0'];
    const set = o => { T.db.activity.today = Object.assign({ date: T.today(), cards: 0, qs: 0, n: 0, done: false, sticker: '', chestShown: false }, o); };
    set({ cards: 5, n: 5 }); await hh.go('#/'); await hh.wait(10);
    await hh.go('#/quiz/a/missed'); await hh.wait(10); // écran « focus » : pas de coffre ici, comme après une réponse en quiz
    set({ cards: 15, n: 15, done: true, sticker: 'livres', chestShown }); R.q = []; R.n = 0;
    await hh.go('#/'); await hh.wait(10);
    return { h: hh, R };
  };
  let S = await ringScenario(false);
  const ring = () => S.h.$('.ring'), val = () => S.h.$('.ring-in b').textContent;
  check('anneau + coffre : le coffre est ouvert', !!S.h.$('#chest'));
  check('anneau + coffre : valeur finale déjà dans le DOM et aria exact', val() === '15' && ring().getAttribute('aria-valuenow') === '15', val());
  check('anneau + coffre : rien ne se joue derrière l\'overlay (aucun rAF, --p pas encore final)', S.R.n === 0 && !/--p:\s*100\b/.test(ring().getAttribute('style')), S.R.n + ' ' + ring().getAttribute('style'));
  S.h.$('.chest-ok').click(); await S.h.wait(5);
  check('anneau + coffre : à la fermeture, l\'anneau part (--p final) et le compteur s\'anime', !S.h.$('#chest') && /--p:\s*100\b/.test(ring().getAttribute('style')) && S.R.n > 0, S.R.n + ' ' + ring().getAttribute('style'));
  S.R.pump(0); S.R.pump(2000); for (let k = 0; k < 20; k++) S.R.pump(2000 + k * 100);
  check('anneau + coffre : fin exacte sur 15, plus aucun data-* d\'animation', val() === '15' && !S.h.$('[data-cu-to]') && !S.h.$('.ring[data-pto]'), val());
  S = await ringScenario(true);
  check('anneau sans coffre (déjà ouvert) : l\'animation part tout de suite', !S.h.$('#chest') && S.R.n > 0 && /--p:\s*100\b/.test(ring().getAttribute('style')), S.R.n + ' ' + ring().getAttribute('style'));
  check('anneau : aucune erreur JS', S.h.errors.length === 0, S.h.errors.join('|'));

  // flushPlay : Échap ferme le coffre et lance aussi l'animation ; rien à ouvrir → l'accueil joue tout de suite
  S = await ringScenario(false);
  check('coffre Échap : l\'animation est encore en attente', !!S.h.$('#chest') && S.R.n === 0);
  S.h.w.document.dispatchEvent(new S.h.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await S.h.wait(5);
  check('coffre Échap : fermé, anneau lancé (--p final, rAF)', !S.h.$('#chest') && S.R.n > 0 && /--p:\s*100\b/.test(S.h.$('.ring').getAttribute('style')), S.R.n + '');
  { const hh = make({ store: base() }); mm(hh, true); const R2 = raf(hh), T = hh.t, set = o => { T.db.activity.today = Object.assign({ date: T.today(), cards: 0, qs: 0, n: 0, done: false, sticker: 'zzz-inconnu', chestShown: false }, o); };
    set({ cards: 5, n: 5 }); await hh.go('#/'); await hh.wait(10); set({ cards: 15, n: 15, done: true }); R2.n = 0; R2.q = [];
    await hh.go('#/review'); await hh.go('#/'); await hh.wait(10);
    check('coffre qui ne s\'ouvre pas (autocollant inconnu) : l\'animation part quand même', !hh.w.document.getElementById('chest') && R2.n > 0 && /--p:\s*100\b/.test(hh.$('.ring').getAttribute('style')), R2.n + ' ' + hh.$('.ring').getAttribute('style'));
    check('coffre qui ne s\'ouvre pas : aucune erreur JS', hh.errors.length === 0, hh.errors.join('|')); }

  // 4. --on-primary dans chaque thème, plus de #fff dans le bloc « Lisibilité »
  const lis = (css.match(/\/\* -+ Lisibilité[\s\S]*?\/\* fin lisibilité \*\//) || [''])[0];
  check('lisibilité : bloc délimité par /* fin lisibilité */', lis.length > 0 && /\.hero\.go/.test(lis));
  check('lisibilité : aucune couleur en dur dans le bloc', !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(lis), (lis.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/) || [])[0]);
  check('lisibilité : le bloc utilise var(--on-primary)', /color:\s*var\(--on-primary\)/.test(lis));
  const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const blocks = { 'clair/parchemin hérité': ':root {', 'sombre': '@media (prefers-color-scheme: dark) {', systeme: 'html[data-theme="systeme"] {', anime: 'html[data-theme="anime"] {' };
  for (const [nm, sel] of Object.entries(blocks)) {
    const i = css.indexOf(sel), body = css.slice(i, css.indexOf('}', i)), g = v => { const m = body.match(new RegExp('--' + v + ':\\s*([^;]+);')); return m ? m[1].trim() : ''; };
    let on = g('on-primary'); const vm = on.match(/^var\(--([\w-]+)\)$/); if (vm) on = g(vm[1]);
    const full = x => /^#[0-9a-f]{3}$/i.test(x) ? '#' + [...x.slice(1)].map(c => c + c).join('') : x; on = full(on);
    const pr = full(g('primary')), ok = /^#[0-9a-f]{6}$/i.test(on) && /^#[0-9a-f]{6}$/i.test(pr);
    check('contraste --on-primary sur --primary ≥ 4,5:1 : ' + nm, ok && ratio(on, pr) >= 4.5, ok ? ratio(on, pr).toFixed(2) : on + ' / ' + pr);
  }
  const def = sel => { const i = css.indexOf(sel); return i >= 0 && /--on-primary:/.test(css.slice(i, css.indexOf('}', i))); };
  check('--on-primary défini : :root clair', def(':root {'));
  check('--on-primary défini : :root sombre', /prefers-color-scheme: dark\)\s*\{\s*:root\s*\{[^}]*--on-primary:/.test(css));
  check('--on-primary défini : thème systeme', def('html[data-theme="systeme"] {'));
  check('--on-primary défini : thème anime', def('html[data-theme="anime"] {'));

  // 5. « +N XP » : libellé final, compteur animé masqué
  const mkQ = async () => { const hh = make({ store: base({ courses: [JSON.parse(JSON.stringify(course))] }) }); hh.w.REVIZIO_NOAUTOOK = true; await hh.wait(60); hh.t.db.courses[0].lastMissed = ['q0']; await hh.go('#/quiz/a/missed'); await hh.wait(20); return hh; };
  const pick = (hh, k) => { hh.$(`.choice[data-k="${k}"]`).click(); hh.$('#ok').click(); };
  h = await mkQ(); pick(h, 1); h.$('#nx').click(); await h.wait(20);
  const xp = h.$('.endxp');
  check('fin : « +N XP » a un aria-label avec la valeur finale', !!xp && /^\+\d+\sXP$/.test((xp.getAttribute('aria-label') || '').replace(/\u00a0/g, ' ')) && xp.getAttribute('aria-label').replace(/\D/g, '') === xp.textContent.replace(/\D/g, ''), xp && xp.outerHTML);
  check('fin : le chiffre animé est masqué aux lecteurs d\'écran', !!xp && (xp.getAttribute('role') === 'img' || xp.querySelector('[aria-hidden="true"]')) && !!xp.querySelector('span[aria-hidden="true"]'), xp && xp.outerHTML);
  check('fin : texte visible inchangé (+N XP)', !!xp && /^\+\d+ XP$/.test(xp.textContent.trim()));

  // 6. Halo : plus d'animation de box-shadow (l'ombre de la carte ne saute plus), contour à la place
  const kf = (css.match(/@keyframes fb-halo\s*\{[\s\S]*?\}\s*\}/) || [''])[0];
  check('halo : @keyframes fb-halo présent', kf.length > 0);
  check('halo : n\'anime plus box-shadow', !/box-shadow/.test(kf), kf.slice(0, 120));
  check('halo : anime un contour (outline)', /outline/.test(kf));
  check('halo : aucune couleur en dur', !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(kf));
  check('halo : .flash-ok ne pose aucun box-shadow', !/\.flash-ok[^{]*\{[^}]*box-shadow/.test(css));
  const flashRule = (css.match(/\.flash-ok\s*\{[^}]*\}/) || [''])[0];
  check('halo : .flash-ok animé seulement sous no-preference', /\.flash-ok\s*\{[^}]*fb-halo/.test(flashRule) && css.indexOf(flashRule) > css.lastIndexOf('@media (prefers-reduced-motion: no-preference)', css.indexOf(flashRule)) && css.lastIndexOf('\n}', css.indexOf(flashRule)) < css.lastIndexOf('@media (prefers-reduced-motion: no-preference)', css.indexOf(flashRule)));

  // 7a. Garde anti double-tap : focus rendu à #nx quand il l'avait perdu (minuteries pilotées à la main ; blur() sur un bouton réactivé, sinon sans effet)
  const guarded = async (mid) => {
    const hh = await mkQ(); hh.w.REVIZIO_NOGUARD = false;
    const real = hh.w.setTimeout, tq = []; hh.w.setTimeout = f => { tq.push(f); return 0; };
    pick(hh, 1); await hh.wait(5);
    for (let k = 0; k < 10 && tq.length; k++) { const f = tq.shift(); f(); if (hh.$('#nx') && hh.$('#nx').disabled) break; }
    const n = hh.$('#nx'); const dis = !!n && n.disabled === true && n.dataset.g === '1';
    n.disabled = false; n.blur(); n.disabled = true; if (mid) mid(hh);
    while (tq.length) tq.shift()();
    hh.w.setTimeout = real; return { hh, dis };
  };
  let G = await guarded();
  check('garde : #nx désactivé par la garde', G.dis);
  check('garde : réactivé, #nx reprend le focus perdu (blur)', !G.hh.$('#nx').disabled && G.hh.w.document.activeElement === G.hh.$('#nx'), String(G.hh.w.document.activeElement && G.hh.w.document.activeElement.id));
  G = await guarded(hh => { const o = hh.w.document.createElement('input'); hh.w.document.body.appendChild(o); o.focus(); hh.__o = o; });
  check('garde : un focus déjà ailleurs n\'est pas volé', G.hh.w.document.activeElement === G.hh.__o && !G.hh.$('#nx').disabled);

  // 7b. animationend : seul celui de la carte retire .flash-ok
  h = await mkQ(); { const real = h.w.setTimeout; h.w.setTimeout = () => 0; pick(h, 1); h.w.setTimeout = real; }
  const qc = h.$('.qcard'), child = qc.querySelector('*') || qc;
  check('animationend : .flash-ok posée (timeout de secours bloqué)', qc.classList.contains('flash-ok'));
  child.dispatchEvent(new h.w.Event('animationend', { bubbles: true }));
  check('animationend d\'un descendant : .flash-ok conservée', qc.classList.contains('flash-ok') && child !== qc);
  qc.dispatchEvent(new h.w.Event('animationend', { bubbles: true }));
  check('animationend de la carte : .flash-ok retirée', !qc.classList.contains('flash-ok'));

  // 8. Version
  const v = (rd('core.js').match(/APP_VERSION = '([^']+)'/) || [])[1], s = (rd('sw.js').match(/VERSION = '([^']+)'/) || [])[1];
  check('version 3.38.2 identique dans core.js, sw.js et t2.js', v === '3.38.2' && s === '3.38.2' && /Version installée : 3\\\.38\\\.2/.test(rd('tests/t2.js')), `${v} ${s}`);
  done();
})().catch(e => { console.error('CRASH', e); process.exit(1); });
