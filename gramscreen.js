/* Révizio — Atelier de grammaire : écrans (hub des paliers, question, récapitulatif). Lot 1 : famille Analyser (`ana`), paliers 1 à 3 jouables, 4 et 5 « Bientôt ».
   Dépend de gram.js (genGram, createGramRun, GRAM_Q, gramState, gramFinish, GRAM_SERIES, GRAM_PASS, GRAM_LIVEP, GRAM_MAXP) et de core.js. Même patron que convscreen.js.
   Règles d'écran :
   - aucun champ éditable : tout est <button> (les mots, Valider, Suivant…) ; aucune fenêtre de saisie, le clavier du téléphone ne s'ouvre jamais ;
   - l'écran ne lit JAMAIS la solution : il ne voit que ce que le run publie (`run.layout` : mots {id, w, glue} et cible, `active()`, `state()`, résultats de `validate()`). Il ne garde ni la phrase annotée
     ni ses groupes ni la nature des mots : tous les mots se ressemblent tant que l'élève n'a pas agi (même balise, mêmes attributs, nom accessible = le mot seul, ordre du DOM = ordre de la phrase,
     focus à la question, jamais sur un mot) ; la clé de la phrase précédente (`avoid`) vit dans une variable du module, jamais dans le DOM ;
   - sélection : aria-pressed + souligné + coche ✓ (pas la couleur seule) ; « Valider » (désactivé sans sélection) ; après un échec la MÊME sélection ne se revalide pas (Valider reste désactivé
     jusqu'à ce que l'élève la change) ; le message de diagnostic est dans une zone aria-live ; au 2ᵉ échec les bons mots sont marqués (!) et l'explication s'affiche avec « Continuer » ;
   - un exercice terminé = un seul appel à gramFinish ; quitter en cours d'exercice ne compte pas ; garde anti double-tap de 0,45 s après l'apparition d'un contrôle ;
   - la question propre à la phrase (« Qui est-ce qui … ? ») n'apparaît que dans les messages d'erreur ; l'énoncé fixe (GRAM_Q) est affiché tel que le run le donne (le « … » est un texte littéral). */
'use strict';

const GRAM_PAL = ['Trouver le verbe', 'Trouver le sujet', 'Sujets et verbes difficiles', 'La nature des mots', 'Les fonctions des groupes'];
const GRAM_MARK = { sel: '✓', ok: '✓', ko: '✗', rev: '!' };
const GRAM_SRW = { ok: ', juste', ko: ', faux', rev: ', bonne réponse' };

let gramCur = null;
function gramStop() { gramCur = null; }
window.addEventListener('hashchange', gramStop); // quitter l'écran : rien n'est enregistré

/* progression affichée : palier débloqué (1 à GRAM_MAXP), série en cours (un palier non jouable n'a pas de série) */
function gramShown() {
  const s = gramState('ana'), beyond = s.p > GRAM_LIVEP;
  return { p: s.p, beyond, r: beyond ? [] : s.r.slice(0, GRAM_SERIES - 1), done: s.done, mastered: s.mastered };
}
/* Sous-titre de la tuile d'accueil : « Commence ici », « Palier n » ou « Paliers 1 à 3 ✔ » (le palier 4 arrive bientôt) */
function gramTileSub() {
  const s = gramShown();
  if (s.mastered) return 'Maîtrisé ✔';
  if (s.beyond) return 'Paliers 1 à ' + GRAM_LIVEP + ' ✔';
  return s.p > 1 || s.done > 0 || s.r.length ? 'Palier ' + s.p : 'Commence ici';
}

/* ---------- Hub ---------- */
function viewGram() {
  gramStop();
  const s = gramShown(), n = Math.min(s.r.length, GRAM_SERIES);
  const pals = Array.from({ length: GRAM_MAXP }, (_, k) => k + 1).map(i => {
    if (i > GRAM_LIVEP) { // paliers 4 et 5 : « Bientôt », jamais jouables (ni lien, ni route), même si le palier débloqué est 4
      const long = 'bientôt disponible, pas encore jouable';
      return `<li><button type="button" class="vpal soon" data-p="${i}" disabled aria-label="${esc('P' + i + ', ' + GRAM_PAL[i - 1] + ' : ' + long)}"><span class="pn">P${i}</span><span class="pt">${esc(GRAM_PAL[i - 1])}</span><span class="ps">Bientôt</span></button></li>`;
    }
    const replay = i < s.p, now = i === s.p, free = i > s.p; // au-dessus du palier débloqué : essai libre (jouable ; une série d'essai réussie débloque ce palier)
    const word = now ? 'Palier courant' : free ? 'Essai libre' : 'Validé ✔';
    const long = now ? 'palier courant, série ' + n + ' sur ' + GRAM_SERIES
      : free ? 'essai libre : pas encore débloqué, réussis ' + GRAM_PASS + ' exercices sur ' + GRAM_SERIES + ' pour le débloquer' : 'validé, rejeu : ta série en cours n’est pas modifiée';
    return `<li><a class="vpal${replay ? ' done replay' : ''}${now ? ' now' : ''}${free ? ' free' : ''}" data-p="${i}" href="#/gram/ana/${i}" aria-label="${esc('P' + i + ', ' + GRAM_PAL[i - 1] + ' : ' + long)}"><span class="pn">P${i}</span><span class="pt">${esc(GRAM_PAL[i - 1])}</span><span class="ps">${esc(word)}</span></a></li>`; // le nom accessible commence par le texte visible (WCAG 2.5.3)
  }).join('');
  const go = Math.min(s.p, GRAM_LIVEP);
  $app.innerHTML = `
    <h1>Atelier de grammaire</h1>
    <div class="atl-intro"><span class="empty-art" aria-hidden="true">${mascot('content', 64, { decorative: true })}</span><p class="muted">Analyse des phrases : touche le verbe, puis le sujet, dans des phrases de plus en plus difficiles. Réussis ${GRAM_PASS} exercices sur ${GRAM_SERIES} sans erreur pour passer au palier suivant.</p></div>
    <section class="card atelier-op gram-card" aria-label="Analyser : Atelier de grammaire">
      <div class="row between"><b class="opname"><span aria-hidden="true">🔤</span> Analyser</b><span class="chip">${s.beyond ? 'Paliers 1 à ' + GRAM_LIVEP + ' ✔' : 'Palier ' + s.p + ' sur ' + GRAM_LIVEP}</span></div>
      <p class="pdesc muted">${s.beyond ? 'Bravo : tu as validé les paliers 1 à ' + GRAM_LIVEP + ' ! Le palier ' + (GRAM_LIVEP + 1) + ' arrive bientôt. En attendant, tu peux rejouer les paliers 1 à ' + GRAM_LIVEP + '.' : esc(GRAM_PAL[s.p - 1])}</p>
      ${s.beyond ? '' : `<div class="serie"><div class="qbar" role="progressbar" aria-label="Série en cours : analyser" aria-valuemin="0" aria-valuemax="${GRAM_SERIES}" aria-valuenow="${n}"><i style="width:${n / GRAM_SERIES * 100}%"></i></div><span class="muted">${n} / ${GRAM_SERIES}</span></div>`}
      <ol class="vpals" aria-label="Paliers">${pals}</ol>
      <p class="muted pdesc">Les paliers ${GRAM_LIVEP + 1} et ${GRAM_MAXP} arrivent bientôt.</p>
      <a class="btn" href="#/gram/ana/${go}" aria-label="${s.beyond ? 'S’entraîner au palier ' + go + ' : Atelier de grammaire' : 'Commencer : Atelier de grammaire'}">${s.beyond ? 'S’entraîner au palier ' + go : 'Commencer'}</a>
    </section>`;
}

/* ---------- Question ---------- */
function viewGramRun(fam, pArg) {
  gramStop();
  const t = String(pArg === undefined || pArg === null ? '' : pArg), p = /^\d$/.test(t) ? Number(t) : 0;
  if (fam !== 'ana' || p < 1 || p > GRAM_LIVEP) { location.replace('#/gram'); return; } // famille inconnue, palier hors 1..GRAM_LIVEP (4 et 5 = « Bientôt ») ou mal écrit : retour au hub
  gramStart(p, { n: 0, good: 0 });
}

/* tire une phrase du palier p (jamais la même que la précédente) et en tire un run ; la phrase annotée n'existe que dans cette fonction */
const gramNewRun = (() => {
  let prev = ''; // clé de la phrase précédente : vit dans cette fermeture, jamais dans le DOM ni dans la console
  return p => { const s = genGram('ana', p, Math.random, prev); prev = String(s.key); return createGramRun(s); };
})();

function gramStart(p, carry, focus) {
  gramStop();
  const st0 = gramState('ana'), series = p === st0.p, free = p > st0.p; // série seulement au palier courant ; au-dessus : essai libre ; en dessous : rejeu
  const run = gramNewRun(p), L = run.layout, q0 = run.active();
  const inst = { p, run, finished: false, root: null, tg: Date.now(), n: carry.n, good: carry.good, carry: null, failKey: '', last: -1, question: q0 ? q0.question : '', recap: false, next: null, shown: '' };
  const chip = series ? 'Question ' + (st0.r.length + 1) + ' / ' + GRAM_SERIES : free ? 'Essai libre · ' + ((st0.t && st0.t.p === p ? st0.t.r.length : 0) + 1) + ' / ' + GRAM_SERIES : 'Rejeu · ' + (carry.n + 1) + ' / ' + GRAM_SERIES;
  const word = t => `<button type="button" class="gw" data-i="${t.id}" aria-pressed="false"><span class="wt">${esc(t.w)}</span></button>`;
  let sent = '';
  L.tokens.forEach((t, k) => { if (t.glue && k > 0) sent = sent.replace(/<\/span>$/, word(t) + '</span>'); else sent += `<span class="gu">${word(t)}</span>`; }); // un mot collé au précédent (« l’ » + « arbre ») reste sur la même ligne
  $app.innerHTML = `
    <div class="atelier-run gram-run" id="grun">
      <div class="qtop"><button type="button" class="ghost quit" aria-label="Quitter" data-quit="#/gram" data-msg="Quitter ? Cette question ne sera pas comptée.">✕</button><h1 class="atl-title">Grammaire · P${p}</h1><span class="chip atl-series">${esc(chip)}</span></div>
      <p class="stmt" id="gprompt" tabindex="-1">${esc(inst.question)}</p>
      <div class="gsent" id="gsent" role="group" aria-label="Phrase">${sent}</div>
      <div class="gact" id="gact"><button type="button" class="gvalid" id="gvalid" disabled>Valider</button></div>
      <div class="gmsg" id="gmsg" role="status" aria-live="polite"></div>
      <div class="greport"><button type="button" class="ghost small reportbtn" id="greport">⚠️ Signaler une erreur</button></div>
    </div>`;
  inst.root = document.getElementById('grun');
  gramCur = inst;
  if (location.hash !== '#/gram/ana/' + p) { try { history.replaceState(null, '', '#/gram/ana/' + p); } catch (e) { /* facultatif */ } } // « Continuer au palier N » : l'adresse suit le palier joué (sans hashchange)
  const $ = s => inst.root.querySelector(s);
  const live = () => gramCur === inst && !inst.finished;
  const fresh = () => !window.REVIZIO_NOGUARD && Date.now() - inst.tg < 450; // anti double-tap : un contrôle qui vient d'apparaître ne répond qu'après 0,45 s
  const setMsg = t => { const m = $('#gmsg'); if (m) m.textContent = t; inst.shown = t; };

  /* ---- affichage : ne dépend que de run.state() et de ce que l'élève a fait ---- */
  const paint = () => {
    if (gramCur !== inst) return;
    const st = run.state(), sel = st.selected, key = sel.join(','), over = run.done();
    inst.root.querySelectorAll('.gw').forEach(b => {
      const id = Number(b.dataset.i), on = sel.includes(id);
      const kind = !on ? '' : st.status === 'ok' ? 'ok' : st.status === 'revealed' ? 'rev' : st.status === 'wrong' && key === inst.failKey ? 'ko' : 'sel';
      b.className = 'gw' + (kind ? ' ' + kind : '');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = over;
      b.querySelectorAll('.mk, .sr').forEach(x => x.remove());
      if (kind) b.insertAdjacentHTML('beforeend', `<span class="mk" aria-hidden="true">${GRAM_MARK[kind]}</span>` + (GRAM_SRW[kind] ? `<span class="sr">${GRAM_SRW[kind]}</span>` : ''));
    });
    const v = $('#gvalid'); if (v) v.disabled = over || !sel.length || key === inst.failKey; // une sélection déjà refusée ne se revalide pas : il faut la changer
  };

  /* ---- fin d'une question : un seul gramFinish ---- */
  const end = r => {
    inst.finished = true;
    const res = run.result(), before = gramState('ana'), isSeries = p === before.p, isFree = p > before.p;
    let fin;
    try { fin = gramFinish('ana', p, res.ok); } catch (e) { toast('Cet exercice ne peut plus être enregistré.'); location.hash = '#/gram'; return; }
    const after = gramState('ana'), good = before.r.reduce((a, b) => a + b, 0) + (res.ok ? 1 : 0), cnt = inst.n + 1, localGood = inst.good + (res.ok ? 1 : 0);
    const tried = isFree && !isSeries;
    const recap = isSeries || tried ? fin.series !== 'continue' : cnt >= GRAM_SERIES;
    const trialGood = (before.t && before.t.p === p ? before.t.r.reduce((a, b) => a + b, 0) : 0) + (res.ok ? 1 : 0);
    const nextP = after.p > p && after.p <= GRAM_LIVEP ? after.p : 0; // palier suivant jouable (0 : aucun, le palier 4 est « Bientôt »)
    const soon = ' Le palier ' + (GRAM_LIVEP + 1) + ' arrive bientôt.';
    let title = '';
    if (recap) {
      if (isSeries) title = fin.series === 'passed' ? (nextP ? 'Palier ' + nextP + ' débloqué !' : 'Palier ' + p + ' validé !' + soon) : 'Il en faut ' + GRAM_PASS + ' pour passer. On recommence ce palier.';
      else if (tried) title = fin.series === 'passed' ? 'Essai libre réussi. Palier ' + p + ' validé !' + (nextP ? ' Palier ' + nextP + ' débloqué.' : soon) : 'Essai libre terminé : il en faut ' + GRAM_PASS + ' ; ta progression n’est pas modifiée.';
      else title = 'Questions réussies du premier coup, sans erreur.';
    }
    const passed = recap && (isSeries || tried) && fin.series === 'passed';
    inst.carry = { n: recap ? 0 : cnt, good: recap ? 0 : localGood }; inst.recap = recap;
    inst.next = passed && nextP ? nextP : p; // « Continuer au palier N » ou « Rejouer » (même palier)
    const gd = isSeries ? good : tried ? trialGood : localGood;
    inst.recapInfo = { passed, nextP, title, good: gd, rejeu: !isSeries && !tried, happy: gd >= GRAM_PASS };
    paint();
    const q = $('.quit'); if (q) q.dataset.msg = 'Quitter ? Ta progression est enregistrée.';
    const nm = run.state().selected.length; // 3 issues : juste du 1ᵉʳ coup ; juste au 2ᵉ essai (une erreur déjà comptée, pas d'explication) ; 2ᵉ échec (réponse révélée)
    const msg = res.ok ? 'Bravo, c’est juste !' : r.status === 'ok' ? 'Bien vu, c’est juste cette fois ! Une erreur a déjà été comptée pour cette question.'
      : 'Ce n’est toujours pas ça : ' + (nm > 1 ? 'les mots marqués ! sont la bonne réponse. ' : 'le mot marqué ! est la bonne réponse. ') + (r.explain || '');
    setMsg(msg); const m = $('#gmsg'); if (m) m.classList.add(r.status === 'ok' ? 'good' : 'rev');
    inst.tg = Date.now();
    const act = $('#gact'); if (act) act.innerHTML = `<button type="button" class="btn" id="gnext">${recap ? 'Voir le bilan' : res.ok ? 'Suivant' : 'Continuer'}</button>`;
    if (r.status === 'ok') sfx('good');
    const nb = $('#gnext'); if (nb && nb.focus) nb.focus({ preventScroll: true });
    if (m && m.scrollIntoView) { try { m.scrollIntoView({ block: 'nearest' }); } catch (e) { /* facultatif */ } }
  };

  /* ---- récapitulatif de la série ---- */
  const showRecap = () => {
    const I = inst.recapInfo, sum = document.createElement('section');
    sum.id = 'grecap'; sum.className = 'card csum'; sum.setAttribute('role', 'region'); sum.setAttribute('aria-label', 'Récapitulatif de la série'); sum.dataset.result = I.passed ? 'ok' : 'ko'; sum.tabIndex = -1;
    const primary = I.passed && I.nextP ? `<button type="button" class="btn" id="gagain">Continuer au palier ${I.nextP}</button>` : I.passed ? '' : '<button type="button" class="btn" id="gagain">Rejouer</button>';
    sum.innerHTML = `<div class="csum-head"><span aria-hidden="true">${mascot(I.happy ? 'fete' : 'content', 64, { decorative: true })}</span><div><h2>${I.passed ? 'Série réussie !' : I.rejeu ? 'Rejeu terminé' : 'Série terminée'}</h2><p class="muted">${I.happy ? esc(mascotLine('bravo')) : 'Chaque erreur t’aide à progresser.'}</p></div></div>
      <p class="series"><b>Score : ${I.good} sur ${GRAM_SERIES}</b></p>
      <p class="series">${esc(I.title)}</p>
      <div class="row">${primary}<a class="btn${primary ? ' ghost' : ''}" href="#/gram">Retour au hub</a></div>`;
    inst.root.innerHTML = '<div class="qtop"><h1 class="atl-title">Grammaire</h1></div>'; inst.root.appendChild(sum);
    inst.tg = Date.now();
    if (I.passed) confetti(inst.root);
    if (sum.focus) sum.focus({ preventScroll: true });
    if (sum.scrollIntoView) { try { sum.scrollIntoView({ block: 'nearest' }); } catch (e) { /* facultatif */ } }
  };

  /* ---- actions ---- */
  const toggleWord = id => {
    if (!live() || !Number.isInteger(id)) return;
    run.toggle(id); inst.last = id; paint();
  };
  const validate = () => {
    if (!live()) return;
    const st = run.state(), key = st.selected.join(',');
    if (!st.selected.length || key === inst.failKey) return; // rien à valider, ou la même sélection déjà refusée
    const r = run.validate();
    if (r.status === 'ignored') return;
    if (r.status === 'refused') { setMsg(r.msg); paint(); return; }
    if (r.status === 'ok' || r.status === 'revealed') { end(r); return; }
    inst.failKey = key; paint(); // 1ᵉʳ échec : on garde la sélection, marquée ✗ ; Valider attend un changement
    setMsg(r.msg + ' Change ta sélection, puis touche Valider.');
    const m = $('#gmsg'); if (m) { m.classList.remove('good', 'rev'); if (m.scrollIntoView) { try { m.scrollIntoView({ block: 'nearest' }); } catch (e) { /* facultatif */ } } }
    const lw = inst.last >= 0 ? inst.root.querySelector('.gw[data-i="' + inst.last + '"]') : null; if (lw && lw.focus) lw.focus({ preventScroll: true }); // Valider vient de se désactiver : le focus reste sur le dernier mot touché
  };

  /* « Signaler une erreur » : même mécanisme que les exercices (db.settings.reports, copiable depuis Réglages). Le bouton est le même à chaque question (aucun indice) ;
     le rapport contient la phrase affichée, le palier, ce que l'élève a touché et le dernier message vu : seulement ce que l'écran connaît déjà. */
  const report = b => {
    const words = ids => { let pv = null; return L.tokens.filter(t => ids.includes(t.id)).map(t => { const r = (pv ? (t.glue && pv.id === t.id - 1 ? '' : ' ') : '') + t.w; pv = t; return r; }).join(''); }, st = run.state(), text = L.tokens.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.';
    reportSave({ course: 'Atelier de grammaire', subject: 'Grammaire', type: 'gram', q: 'Palier ' + p + ' (' + inst.question + ') : ' + text,
      label: st.status === 'revealed' ? 'Réponse affichée' : 'Ma réponse', answer: st.selected.length ? (st.status === 'revealed' ? 'bonne réponse affichée : « ' : 'sélection de l’élève : « ') + words(st.selected) + ' »' : 'rien de sélectionné', explanation: inst.shown });
    b.disabled = true; b.textContent = 'Merci, signalé ✔'; toast('Signalé : tu pourras l\'envoyer depuis Réglages.');
  };
  inst.root.addEventListener('click', e => {
    if (gramCur !== inst) return; // exercice périmé (déjà quitté ou remplacé)
    const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !inst.root.contains(b) || b.disabled) return;
    if (b.id === 'gnext') {
      if (!inst.finished || fresh()) return;
      if (inst.recap) showRecap(); else gramStart(p, inst.carry, true);
      return;
    }
    if (b.id === 'greport') { report(b); return; }
    if (b.id === 'gagain') { if (fresh()) return; gramStart(inst.next, { n: 0, good: 0 }, true); return; }
    if (!live() || fresh()) return;
    if (b.id === 'gvalid') validate();
    else if (b.classList.contains('gw')) toggleWord(Number(b.dataset.i));
  });
  paint();
  if (focus) { const f = $('#gprompt'); if (f && f.focus) f.focus({ preventScroll: true }); } // nouvelle question : l'énoncé est lu, puis Tab mène aux mots
}
