/* Lot 2, tâche 2 : retour festif sur bonne réponse (mascotte dans le bandeau, flash .flash-ok sur la carte). */
const fs = require('fs');
const { make, check, done } = require('./harness');
const css = fs.readFileSync(require('path').join(__dirname, '..', 'styles.css'), 'utf8');
(async () => {
  const qsFor = () => [
    { id: 'q0', type: 'qcm', q: 'Question zéro', choices: ['Faux', 'Juste', 'Autre'], answer: 1, explanation: 'Expl 0', pitfall: 'Piège 0', skill: 'S' },
    { id: 'q1', type: 'qcm', q: 'Question un', choices: ['Faux', 'Juste', 'Autre'], answer: 1, explanation: 'Expl 1', pitfall: 'Piège 1', skill: 'S' },
    { id: 'q2', type: 'trous', q: 'Le chat ___ sur le toit.', answer: 'dort', accept: ['dort'], explanation: 'dort', hint: 'verbe dormir', skill: 'S' }];
  const course = () => ({ id: 'a', subject: 'maths', level: '6e', title: 'Cours a', createdAt: 1, lastOpened: 1, summary: 's', lesson: [], keyPoints: [], questions: qsFor(), scores: [], skills: {}, mistakes: [], path: {} });
  const mk = async () => { const h = make({ store: { v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [course()], cards: [], decks: [], activity: { days: [] } } }); h.w.REVIZIO_NOAUTOOK = true; await h.wait(60); return h; };
  const pick = (h, k) => { h.$(`.choice[data-k="${k}"]`).click(); h.$('#ok').click(); };
  const card = h => h.$('.qcard');
  const goQuiz = async (h, mode) => { h.t.db.courses[0].lastMissed = ['q0', 'q1', 'q2']; await h.go(mode || '#/quiz/a/missed'); await h.wait(20); };
  // ordre mélangé : on répond selon le type affiché
  const answer = async (h, good) => { if (h.$('#ans')) { h.$('#ans').value = good ? 'dort' : 'mange'; h.$('#chk').click(); if (!good) { await h.wait(8); if (!h.$('.fbanner') && h.$('#chk')) { h.$('#ans').value = 'mange'; h.$('#chk').click(); } if (!h.$('.fbanner') && h.$('#no')) h.$('#no').click(); } } else pick(h, good ? 1 : 0); };

  let h = await mk(); await goQuiz(h);
  check('carte de question repérable (.qcard)', !!card(h) && !card(h).classList.contains('flash-ok'));
  await answer(h, true);
  let fb = h.$('.fbanner.good');
  check('bonne réponse : le bandeau contient une mascotte aria-hidden', !!fb && !!fb.querySelector('svg.mascot[aria-hidden="true"]') && !fb.querySelector('svg.mascot[role="img"]'), fb && fb.innerHTML.slice(0, 200));
  check('bonne réponse : mascotte « content »', !!fb && !!fb.querySelector('.fbmascot[data-mood="content"] svg.mascot'));
  check('bonne réponse : la carte reçoit .flash-ok', card(h).classList.contains('flash-ok'));
  await h.wait(30);
  check('bonne réponse : la carte perd .flash-ok (timeout de secours)', !card(h).classList.contains('flash-ok'));
  // animationend retire aussi la classe
  check('bonne réponse : Continuer focalisé, activé', h.w.document.activeElement === h.$('#nx') && !h.$('#nx').disabled);
  // animationend retire aussi la classe (sans attendre le timeout) : on bloque le timeout de secours
  h.$('#nx').click(); { const real = h.w.setTimeout; h.w.setTimeout = () => 0; await answer(h, true); h.w.setTimeout = real; }
  check('animationend : .flash-ok posée puis retirée sans timeout', card(h).classList.contains('flash-ok') && (card(h).dispatchEvent(new h.w.Event('animationend')), !card(h).classList.contains('flash-ok')));

  // faux
  h = await mk(); await goQuiz(h);
  await answer(h, false);
  fb = h.$('.fbanner.bad');
  check('mauvaise réponse : pas de .flash-ok', !!fb && !card(h).classList.contains('flash-ok'));
  await h.wait(1);
  check('mauvaise réponse : pas de .flash-ok non plus juste après', !card(h).classList.contains('flash-ok'));
  const m = fb.querySelector('svg.mascot');
  check('mauvaise réponse : mascotte neutre aria-hidden (ni triste ni reproche)', !!m && m.getAttribute('aria-hidden') === 'true' && !!fb.querySelector('.fbmascot[data-mood="neutre"]'));
  check('mauvaise réponse : Continuer focalisé et cliquable', h.w.document.activeElement === h.$('#nx') && !h.$('#nx').disabled);
  const before = h.$('.qhead').textContent; h.$('#nx').click();
  check('mauvaise réponse : Continuer passe à la question suivante', h.$('.qhead').textContent !== before && !h.$('.fbanner'));

  // 2e tentative juste (neutral)
  h = await mk(); await goQuiz(h);
  let guard = 0; while (!h.$('#ans') && guard++ < 3) { pick(h, 1); h.$('#nx').click(); }
  h.$('#ans').value = 'mange'; h.$('#chk').click(); await h.wait(5);
  h.$('#ans').value = 'dort'; h.$('#chk').click(); await h.wait(5);
  fb = h.$('.fbanner');
  check('2e tentative juste : bandeau neutral', !!fb && fb.classList.contains('neutral'), fb && fb.className);
  check('2e tentative juste (neutral) : pas de .flash-ok', !!fb && !card(h).classList.contains('flash-ok'));
  const mn = fb && fb.querySelector('svg.mascot');
  check('2e tentative juste : mascotte neutre aria-hidden, pas « contente »', !!mn && mn.getAttribute('aria-hidden') === 'true' && !!fb.querySelector('.fbmascot[data-mood="neutre"]') && !fb.querySelector('[data-mood="content"]'));
  check('2e tentative juste : Continuer focalisé', h.w.document.activeElement === h.$('#nx'));

  // bilan : rien avant la réponse ; flash seulement après
  h = await mk(); await h.go('#/quiz/a'); await h.wait(20);
  check('bilan : avant la réponse, ni bandeau, ni mascotte de bandeau, ni flash', !h.$('.fbanner') && !h.$('.flash-ok') && !h.$('#body svg.mascot'));
  await answer(h, false);
  check('bilan : réponse fausse → bandeau bad sans flash', !!h.$('.fbanner.bad') && !h.$('.flash-ok'));

  // Continuer ≥ 44 px (CSS) et pas de pointer-events:none
  check('bandeau : #nx min-height ≥ 44px', (() => { const m = css.match(/\.fbanner #nx\s*\{[^}]*min-height:\s*(\d+)px/); return !!m && +m[1] >= 44; })());
  check('bandeau : aucune erreur JS', h.errors.length === 0, h.errors.join('|'));

  // CSS
  const noPref = [...css.matchAll(/@media \(prefers-reduced-motion: no-preference\)\s*\{/g)].map(x => { let d = 1, k = x.index + x[0].length; while (k < css.length && d) { if (css[k] === '{') d++; else if (css[k] === '}') d--; k++; } return css.slice(x.index, k); }).join('\n');
  const rest = (() => { let s = css; for (const b of noPref.split(/\n(?=@media)/)) s = s.replace(b, ''); return s; })();
  check('reduced-motion : .flash-ok animé seulement sous no-preference', /\.flash-ok\s*\{[^}]*animation:/.test(noPref) && !/\.flash-ok[^{]*\{[^}]*animation:/.test(rest), (rest.match(/\.flash-ok[^{]*\{[^}]*\}/) || [])[0]);
  check('reduced-motion : rebond de la coche seulement sous no-preference', /animation:\s*fb-tick/.test(noPref) && !/animation:\s*fb-tick/.test(rest));
  check('flash : halo en variable --ok, aucune couleur en dur', (() => { const blk = (css.match(/\/\* -+ Jeu : retour festif[\s\S]*?\/\* fin retour festif \*\//) || [''])[0]; return blk.length > 0 && /var\(--ok\)/.test(blk) && !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(blk); })());
  check('flash : .flash-ok ne bloque pas les clics (pas de pointer-events:none)', !/flash-ok[^{]*\{[^}]*pointer-events/.test(css));
  done();
})();
