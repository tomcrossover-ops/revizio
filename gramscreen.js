/* Révizio — Atelier de grammaire : écrans (hub des paliers, question, récapitulatif). Deux familles de 5 paliers : Analyser (`ana`) et Accorder (`acc`). Analyser :
   P1 à P3 = run à SÉLECTION (toucher les mots), P4 et P5 = run à CHOIX (un mot ou un groupe marqué, des puces à ordre fixe). Le même écran sert aux deux (`choice`).
   Accorder (`acc`) = run à DEUX ÉTAPES sur le même écran : toucher le mot qui commande l'accord du mot incomplet, puis choisir sa fin (puces à ordre fixe).
   Dépend de gram.js (gramNextRun, gramState, gramFinish, GRAM_SERIES, GRAM_PASS, GRAM_LIVEP, GRAM_MAXP) et de core.js. Même patron que convscreen.js.
   Règles d'écran :
   - aucun champ éditable : tout est <button> (les mots, Valider, Suivant…) ; aucune fenêtre de saisie, le clavier du téléphone ne s'ouvre jamais ;
   - l'écran ne lit JAMAIS la solution : il ne voit que ce que le run publie (`run.layout` : mots {id, w, glue}, mots marqués, puces ; `active()` ; `state()` ; `status`, `msg` et `explain` de `validate()`).
     Le code d'erreur désigne la réponse : il n'est jamais lu (tests/t96.js l'interdit dans ce fichier). Il ne reçoit ni la phrase annotée ni sa clé (gramNextRun les garde) : tous les mots se ressemblent tant que l'élève n'a pas agi (même balise, mêmes attributs, nom accessible = le mot seul, ordre du DOM = ordre de la phrase,
     focus à la question, jamais sur un mot) ;
   - P4 et P5 : les mots sont du texte (non interactifs), la cible est encadrée, soulignée et précédée de ▸ (pas la couleur seule), nommée « mot marqué » ou « groupe marqué » ; les puces sont les mêmes,
     dans le même ordre, à chaque question, et ne portent qu'un rang (data-k). Avant la révélation, le signalement ne contient que la cible, la réponse de l'élève et le message vu ;
   - Accorder : le mot incomplet (« radical__ ») porte le libellé visible « mot incomplet » (pas la couleur seule) ; l'écran suit run.state() = { step, steps } : le mot qui commande l'accord reste marqué pendant l'étape 2, les puces
     n'apparaissent qu'à cette étape. Le bouton « Aucun mot ne commande l’accord » suit layout.noGiver, constante du palier (P5) : présent, au même endroit, à toutes ses questions. Révélation à l'étape 1 : explication et « Continuer » (#gstep),
     puis l'étape 2. À chaque changement d'étape : failKey vidé, garde anti double-tap relancée, focus sur le nouvel énoncé.
     Aucun texte fixe de l'écran ne contient un mot qui commence comme un mot incomplet possible (jamais « regarde », « cherche », « lettre », ni « phrase », d'où « Suite de mots » ; « mot » est écarté des trous par gram.js) : tests/t104.js ;
   - sélection : aria-pressed + souligné + coche ✓ (pas la couleur seule) ; « Valider » (désactivé sans sélection) ; après un échec la MÊME sélection ne se revalide pas (Valider reste désactivé
     jusqu'à ce que l'élève la change) ; le message de diagnostic est dans une zone aria-live ; au 2ᵉ échec les bons mots sont marqués (!) et l'explication s'affiche avec « Continuer » ;
   - un exercice terminé = un seul appel à gramFinish ; quitter en cours d'exercice ne compte pas ; garde anti double-tap de 0,45 s après l'apparition d'un contrôle ;
   - la question propre à la phrase (« Qui est-ce qui … ? ») n'apparaît que dans les messages d'erreur ; l'énoncé fixe (GRAM_Q) est affiché tel que le run le donne (le « … » est un texte littéral). */
'use strict';

const GRAM_FAMV = { // familles affichées (ordre du hub : GRAM_FAMS)
  ana: { name: 'Analyser', ico: '🔤', pal: ['Trouver le verbe', 'Trouver le sujet', 'Sujets et verbes difficiles', 'La nature des mots', 'Les fonctions des groupes'] },
  acc: { name: 'Accorder', ico: '🧩', pal: ['Dans le groupe nominal', 'Le verbe avec son sujet', 'Sujets éloignés ou multiples', 'L’attribut du sujet', 'Le participe passé'] }
};
const GRAM_NONE = 'Aucun mot ne commande l’accord';
const GRAM_MARK = { sel: '✓', ok: '✓', ko: '✗', rev: '!' };
const GRAM_SRW = { ok: ', juste', ko: ', faux', rev: ', bonne réponse' };

/* affichage seulement : espaces insécables avant ? ! : ; » et après « (jamais un signe seul en début ou en fin de ligne) */
const gramNb = t => String(t).replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0');

const GRAM_REPORT = '⚠️ Signaler une erreur';

let gramCur = null;
function gramStop() { gramCur = null; }
window.addEventListener('hashchange', gramStop); // quitter l'écran : rien n'est enregistré

/* progression affichée d'une famille : palier débloqué (1 à GRAM_MAXP), série en cours */
function gramShown(fam = 'ana') {
  const s = gramState(fam);
  return { p: s.p, r: s.r.slice(0, GRAM_SERIES - 1), done: s.done, mastered: s.mastered };
}
/* Sous-titre de la tuile d'accueil : « Commence ici » tant que rien n'est commencé, sinon les deux familles : « Analyser ✔ · Accorder : palier 2 » (✔ = maîtrisé) ; coupure seulement autour du point */
function gramTileSub() {
  const all = GRAM_FAMS.map(f => [GRAM_FAMV[f].name, gramShown(f)]);
  if (!all.some(([, s]) => s.mastered || s.p > 1 || s.done > 0 || s.r.length)) return 'Commence ici';
  return all.map(([name, s]) => name + (s.mastered ? '\u00a0✔' : '\u00a0:\u00a0palier\u00a0' + s.p)).join(' · ');
}

/* ---------- Hub ---------- */
function gramFamCard(fam) {
  const F = GRAM_FAMV[fam], s = gramShown(fam), n = Math.min(s.r.length, GRAM_SERIES);
  const pals = Array.from({ length: GRAM_MAXP }, (_, k) => k + 1).map(i => {
    const top = s.mastered && i === s.p, replay = i < s.p || top, now = i === s.p, free = i > s.p; // au-dessus du palier débloqué : essai libre (jouable ; une série d'essai réussie débloque ce palier)
    const word = top ? 'Maîtrisé ✔' : now ? 'Palier courant' : free ? 'Essai libre' : 'Validé ✔';
    const long = top ? 'maîtrisé, série ' + n + ' sur ' + GRAM_SERIES : now ? 'palier courant, série ' + n + ' sur ' + GRAM_SERIES
      : free ? 'essai libre : pas encore débloqué, réussis ' + GRAM_PASS + ' exercices sur ' + GRAM_SERIES + ' pour le débloquer' : 'validé, rejeu : ta série en cours n’est pas modifiée';
    return `<li><a class="vpal${replay ? ' done replay' : ''}${now ? ' now' : ''}${free ? ' free' : ''}" data-p="${i}" href="#/gram/${fam}/${i}" aria-label="${esc('P' + i + ', ' + F.pal[i - 1] + ' : ' + long)}"><span class="pn">P${i}</span><span class="pt">${esc(F.pal[i - 1])}</span><span class="ps">${esc(word)}</span></a></li>`; // le nom accessible commence par le texte visible (WCAG 2.5.3)
  }).join('');
  return `<section class="card atelier-op gram-card" data-fam="${fam}" aria-label="${F.name} : Atelier de grammaire">
      <div class="row between"><b class="opname"><span aria-hidden="true">${F.ico}</span> ${F.name}</b><span class="chip">${s.mastered ? 'Maîtrisé ✔' : 'Palier ' + s.p + ' sur ' + GRAM_MAXP}</span></div>
      <p class="pdesc muted">${s.mastered ? 'Bravo : tu as validé les ' + GRAM_MAXP + ' paliers ! Tu peux tous les rejouer.' : esc(F.pal[s.p - 1])}</p>
      <div class="serie"><div class="qbar" role="progressbar" aria-label="Série en cours : ${F.name.toLowerCase()}" aria-valuemin="0" aria-valuemax="${GRAM_SERIES}" aria-valuenow="${n}"><i style="width:${n / GRAM_SERIES * 100}%"></i></div><span class="muted">${n} / ${GRAM_SERIES}</span></div>
      <ol class="vpals" aria-label="Paliers : ${F.name}">${pals}</ol>
      <a class="btn" href="#/gram/${fam}/${s.p}" aria-label="Commencer : ${F.name}">Commencer</a>
    </section>`;
}
function viewGram() {
  gramStop();
  $app.innerHTML = `
    <h1>Atelier de grammaire</h1>
    <div class="atl-intro"><span class="empty-art" aria-hidden="true">${mascot('content', 64, { decorative: true })}</span><p class="muted">Analyser : trouve le verbe, le sujet, la nature et la fonction des mots. Accorder : choisis la bonne fin d’un mot. Réussis ${GRAM_PASS} exercices sur ${GRAM_SERIES} sans erreur pour passer au palier suivant.</p></div>
    ${GRAM_FAMS.map(gramFamCard).join('\n    ')}`;
}

/* ---------- Question ---------- */
function viewGramRun(fam, pArg) {
  gramStop();
  const t = String(pArg === undefined || pArg === null ? '' : pArg), p = /^\d$/.test(t) ? Number(t) : 0;
  if (!Object.prototype.hasOwnProperty.call(GRAM_FAMV, fam) || p < 1 || p > GRAM_LIVEP) { location.replace('#/gram'); return; } // famille inconnue, palier hors 1..GRAM_LIVEP ou mal écrit : retour au hub
  gramStart(fam, p, { n: 0, good: 0 });
}

function gramStart(fam, p, carry, focus) {
  gramStop();
  const st0 = gramState(fam), series = p === st0.p, free = p > st0.p; // série seulement au palier courant ; au-dessus : essai libre ; en dessous : rejeu
  const run = gramNextRun(p, undefined, fam), L = run.layout, q0 = run.active(), acc = fam === 'acc', choice = !acc && Array.isArray(L.options), opts = L.options || [], one = L.kind === 'nat';
  const markName = one ? 'mot marqué' : 'groupe marqué'; // P4, P5
  const inst = { p, run, finished: false, root: null, tg: Date.now(), n: carry.n, good: carry.good, carry: null, failKey: '', given: ['', ''], last: null, hold: false, question: q0 ? q0.question : '', recap: false, next: null, shown: '' };
  const valid = '<button type="button" class="gvalid" id="gvalid" disabled>Valider</button>';
  const chip = series ? 'Question ' + (st0.r.length + 1) + ' / ' + GRAM_SERIES : free ? 'Essai libre · ' + ((st0.t && st0.t.p === p ? st0.t.r.length : 0) + 1) + ' / ' + GRAM_SERIES : 'Rejeu · ' + (carry.n + 1) + ' / ' + GRAM_SERIES;
  const word = t => { const hole = acc && t.id === L.gap; // le mot incomplet a son libellé écrit, dans le même bouton
    return `<button type="button" class="gw${hole ? ' gap' : ''}" data-i="${t.id}" aria-pressed="false"><span class="wt">${esc(t.w)}</span>${hole ? ' <span class="gl">mot incomplet</span>' : ''}</button>`; };
  let sent = '';
  L.tokens.forEach((t, k) => { if (t.glue && k > 0) sent = sent.replace(/<\/span>$/, word(t) + '</span>'); else sent += `<span class="gu">${word(t)}</span>`; }); // un mot collé au précédent (« l’ » + « arbre ») reste sur la même ligne
  if (choice) { // phrase lue comme un texte ; la cible (mots qui se suivent) dans un seul cadre ; ▸ ne quitte jamais le premier mot (.g1)
    const first = L.mark[0], end = L.mark[L.mark.length - 1];
    sent = L.tokens.map((t, k) => (k > 0 && !t.glue ? ' ' : '') + (t.id === first ? `<span class="gmark" role="group" aria-label="${markName}"><span class="g1"><span class="mk" aria-hidden="true">▸</span>` : '') + `<span class="gx">${esc(t.w)}</span>` + (t.id === first ? '</span>' : '') + (t.id === end ? '</span>' : '')).join('') + '.';
  }
  const none = L.noGiver ? `<div class="gchips gnone"><button type="button" class="gc gn" aria-pressed="false"><span class="wt">${GRAM_NONE}</span></button></div>\n      ` : ''; // Accorder P5 : à toutes les questions du palier, à aucune autre
  const chips = choice || acc ? `<div class="gchips" id="gchips" role="group" aria-label="${acc ? 'Fins possibles' : 'Réponses possibles'}"${acc ? ' hidden' : ''}>${opts.map((o, k) => `<button type="button" class="gc" data-k="${k}" aria-pressed="false"><span class="wt">${esc(o.label)}</span></button>`).join('')}</div>\n      ` : '';
  $app.innerHTML = `
    <div class="atelier-run gram-run" id="grun">
      <div class="qtop"><button type="button" class="ghost quit" aria-label="Quitter" data-quit="#/gram" data-msg="Quitter ? Cette question ne sera pas comptée.">✕</button><h1 class="atl-title">Grammaire · P${p}</h1><span class="chip atl-series">${esc(chip)}</span></div>
      <p class="stmt" id="gprompt" tabindex="-1">${esc(gramNb(inst.question))}</p>
      <div class="gsent${choice ? ' gread' : ''}" id="gsent" role="group" aria-label="${acc ? 'Suite de mots' : 'Phrase'}">${sent}</div>
      ${none}${chips}<div class="gact" id="gact">${valid}</div>
      <div class="gmsg" id="gmsg" role="status" aria-live="polite"></div>
      <div class="greport"><button type="button" class="ghost small reportbtn" id="greport">${GRAM_REPORT}</button></div>
    </div>`;
  inst.root = document.getElementById('grun');
  gramCur = inst;
  const here = '#/gram/' + fam + '/' + p;
  if (location.hash !== here) { try { history.replaceState(null, '', here); } catch (e) { /* facultatif */ } } // « Continuer au palier N » : l'adresse suit le palier joué (sans hashchange)
  const $ = s => inst.root.querySelector(s);
  const live = () => gramCur === inst && !inst.finished;
  const fresh = () => !window.REVIZIO_NOGUARD && Date.now() - inst.tg < 450; // anti double-tap : un contrôle qui vient d'apparaître ne répond qu'après 0,45 s
  const setMsg = t => { const m = $('#gmsg'); if (m) m.textContent = gramNb(t); inst.shown = t; };

  const see = m => { if (m && m.scrollIntoView) { try { m.scrollIntoView({ block: 'nearest' }); } catch (e) { /* facultatif */ } } };

  /* ---- affichage : ne dépend que de run.state() et de ce que l'élève a fait ---- */
  const parts = () => acc ? run.state().steps : [run.state()]; // une partie par étape
  const step = () => acc ? run.state().step : 0;
  const pickOf = st => st.none ? 'none' : st.selected.join(','); // '' : rien de choisi
  const mark = (b, base, on, st, off) => {
    const kind = !on ? '' : st.status === 'ok' ? 'ok' : st.status === 'revealed' ? 'rev' : st.status === 'wrong' && pickOf(st) === inst.failKey ? 'ko' : 'sel';
    b.className = base + (kind ? ' ' + kind : '');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.disabled = off;
    b.querySelectorAll('.mk, .sr').forEach(x => x.remove());
    if (kind) b.insertAdjacentHTML('beforeend', `<span class="mk" aria-hidden="true">${GRAM_MARK[kind]}</span>` + (GRAM_SRW[kind] ? `<span class="sr">${GRAM_SRW[kind]}</span>` : ''));
  };
  const paint = () => {
    if (gramCur !== inst) return;
    const ps = parts(), at = step(), over = run.done(), last = ps[ps.length - 1], cur = ps[Math.min(at, ps.length - 1)];
    if (!choice) inst.root.querySelectorAll('.gw').forEach(b => { const id = Number(b.dataset.i); mark(b, acc && id === L.gap ? 'gw gap' : 'gw', ps[0].selected.includes(id), ps[0], over || at > 0); }); // Accorder : le mot touché reste marqué à l'étape 2
    const no = $('.gn'); if (no) mark(no, 'gc gn', ps[0].none, ps[0], over || at > 0);
    inst.root.querySelectorAll('#gchips .gc').forEach(b => mark(b, 'gc', last.selected.includes(opts[Number(b.dataset.k)].id), last, over));
    const v = $('#gvalid'), key = pickOf(cur); if (v) v.disabled = over || !key || key === inst.failKey; // une sélection déjà refusée ne se revalide pas : il faut la changer
  };
  /* Accorder : passage à l'étape 2, sur le même écran */
  const nextStep = () => {
    const q = run.active(); if (!q) return;
    inst.hold = false; inst.failKey = ''; inst.last = null; inst.question = q.question; inst.tg = Date.now(); // les puces apparaissent : garde anti double-tap
    $('#gprompt').textContent = gramNb(q.question); $('#gchips').hidden = false; $('#gact').innerHTML = valid;
    paint(); $('#gprompt').focus({ preventScroll: true }); see($('#gact')); // le nouvel énoncé est lu, puis Tab mène aux puces
    const bar = document.querySelector('.topbar'), low = bar ? bar.getBoundingClientRect().bottom + 8 : 8, top = $('#gprompt').getBoundingClientRect().top; // énoncé caché sous la barre du haut : on le montre si Valider reste visible
    if (top < low && $('#gact').getBoundingClientRect().bottom + low - top <= window.innerHeight) document.documentElement.scrollTop += top - low;
  };

  /* ---- fin d'une question : un seul gramFinish ---- */
  const end = r => {
    inst.finished = true;
    const res = run.result(), before = gramState(fam), isSeries = p === before.p, isFree = p > before.p;
    let fin;
    try { fin = gramFinish(fam, p, res.ok); } catch (e) { toast('Cette question ne peut plus être enregistrée.'); location.hash = '#/gram'; return; }
    const after = gramState(fam), good = before.r.reduce((a, b) => a + b, 0) + (res.ok ? 1 : 0), cnt = inst.n + 1, localGood = inst.good + (res.ok ? 1 : 0);
    const tried = isFree && !isSeries;
    const recap = isSeries || tried ? fin.series !== 'continue' : cnt >= GRAM_SERIES;
    const trialGood = (before.t && before.t.p === p ? before.t.r.reduce((a, b) => a + b, 0) : 0) + (res.ok ? 1 : 0);
    const nextP = after.p > p && after.p <= GRAM_LIVEP ? after.p : 0; // palier suivant (0 : aucun, P5 est le dernier)
    const top = ' Famille « ' + GRAM_FAMV[fam].name + ' » : Maîtrisé ✔'; // série réussie au dernier palier
    let title = '';
    if (recap) {
      if (isSeries) title = fin.series === 'passed' ? (nextP ? 'Palier ' + nextP + ' débloqué !' : 'Palier ' + p + ' validé !' + top) : before.mastered ? 'Il en fallait ' + GRAM_PASS + ' pour réussir la série. La famille « ' + GRAM_FAMV[fam].name + ' » reste maîtrisée.' : 'Il en faut ' + GRAM_PASS + ' pour passer. On recommence ce palier.';
      else if (tried) title = fin.series === 'passed' ? 'Essai libre réussi. Palier ' + p + ' validé !' + (nextP ? ' Palier ' + nextP + ' débloqué.' : top) : 'Essai libre terminé : il en faut ' + GRAM_PASS + ' ; ta progression n’est pas modifiée.';
      else title = 'Questions réussies du premier coup, sans erreur.';
    }
    const passed = recap && (isSeries || tried) && fin.series === 'passed';
    inst.carry = { n: recap ? 0 : cnt, good: recap ? 0 : localGood }; inst.recap = recap;
    inst.next = passed && nextP ? nextP : p; // « Continuer au palier N » ou « Rejouer » (même palier)
    const gd = isSeries ? good : tried ? trialGood : localGood;
    inst.recapInfo = { passed, nextP, title, good: gd, rejeu: !isSeries && !tried, happy: gd >= GRAM_PASS };
    paint();
    const q = $('.quit'); if (q) q.dataset.msg = 'Quitter ? Ta progression est enregistrée.';
    const ps = parts(), nm = ps[0].selected.length, clean = acc && ps[1].tries === 0; // 3 issues : juste du 1ᵉʳ coup ; juste au 2ᵉ essai (une erreur déjà comptée, pas d'explication) ; 2ᵉ échec (réponse révélée)
    const msg = res.ok ? 'Bravo, c’est juste !' : r.status === 'ok' ? (clean ? 'Bien vu, c’est juste !' : 'Bien vu, c’est juste cette fois !') + ' Une erreur a déjà été comptée pour cette question.'
      : 'Ce n’est toujours pas ça : ' + (acc ? 'la fin marquée ! est la bonne. ' : choice ? 'la réponse marquée ! est la bonne. ' : nm > 1 ? 'les mots marqués ! sont la bonne réponse. ' : 'le mot marqué ! est la bonne réponse. ') + (r.explain || '');
    setMsg(msg); const m = $('#gmsg'); if (m) m.classList.add(r.status === 'ok' ? 'good' : 'rev');
    inst.tg = Date.now();
    const act = $('#gact'); if (act) act.innerHTML = `<button type="button" class="btn" id="gnext">${recap ? 'Voir le bilan' : res.ok ? 'Suivant' : 'Continuer'}</button>`;
    if (r.status === 'ok') sfx('good');
    const nb = $('#gnext'); if (nb && nb.focus) nb.focus({ preventScroll: true });
    see(m);
  };

  /* ---- récapitulatif de la série ---- */
  const showRecap = () => {
    const I = inst.recapInfo, sum = document.createElement('section');
    sum.id = 'grecap'; sum.className = 'card csum'; sum.setAttribute('role', 'region'); sum.setAttribute('aria-label', 'Récapitulatif de la série'); sum.dataset.result = I.passed ? 'ok' : 'ko'; sum.tabIndex = -1;
    const primary = I.passed && I.nextP ? `<button type="button" class="btn" id="gagain">Continuer au palier ${I.nextP}</button>` : '<button type="button" class="btn" id="gagain">Rejouer</button>';
    sum.innerHTML = `<div class="csum-head"><span aria-hidden="true">${mascot(I.happy ? 'fete' : 'content', 64, { decorative: true })}</span><div><h2>${I.passed ? 'Série réussie !' : I.rejeu ? 'Rejeu terminé' : 'Série terminée'}</h2><p class="muted">${I.happy ? esc(mascotLine('bravo')) : 'Chaque erreur t’aide à progresser.'}</p></div></div>
      <p class="series"><b>Score : ${I.good} sur ${GRAM_SERIES}</b></p>
      <p class="series">${esc(gramNb(I.title))}</p>
      <div class="row">${primary}<a class="btn${primary ? ' ghost' : ''}" href="#/gram">Retour au hub</a></div>`;
    inst.root.innerHTML = '<div class="qtop"><h1 class="atl-title">Grammaire</h1></div>'; inst.root.appendChild(sum);
    inst.tg = Date.now();
    if (I.passed) confetti(inst.root);
    if (sum.focus) sum.focus({ preventScroll: true });
    see(sum);
  };

  /* ---- actions ---- */
  const touch = (b, act) => { act(); inst.last = b; paint(); };
  const optLabel = id => { const o = opts.find(x => x.id === id); return o ? o.label : ''; };
  const words = ids => { let pv = null; return L.tokens.filter(t => ids.includes(t.id)).map(t => { const r = (pv ? (t.glue && pv.id === t.id - 1 ? '' : ' ') : '') + t.w; pv = t; return r; }).join(''); };
  const answerOf = (st, at) => st.none ? GRAM_NONE : acc && !at ? words(st.selected) : optLabel(st.selected[0]); // réponse en toutes lettres ('' : aucune)
  const rearm = () => { const b = $('#greport'); if (b) { b.disabled = false; b.textContent = GRAM_REPORT; } }; // un signalement par état : avant de répondre, après chaque validation
  const validate = () => {
    if (!live()) return;
    const at = step(), st = parts()[at], key = pickOf(st);
    if (!key || key === inst.failKey) return; // rien à valider, ou la même sélection déjà refusée
    if (choice || acc) inst.given[at] = answerOf(st, at); // dernière réponse validée par l'élève (pour le signalement)
    const r = run.validate();
    if (r.status === 'ignored') return;
    if (r.status === 'refused') { setMsg(r.msg); paint(); return; }
    rearm();
    const m = $('#gmsg'); m.classList.remove('good', 'rev');
    if (acc && !run.done() && r.status !== 'wrong') { // fin de l'étape 1
      if (r.status === 'ok') { setMsg(st.tries ? 'Bien vu, c’est juste cette fois ! Une erreur a déjà été comptée pour cette question.' : 'C’est juste !'); m.classList.add('good'); nextStep(); return; }
      const now = parts()[0]; paint(); inst.hold = true; inst.tg = Date.now(); // réponse révélée : l'élève lit l'explication, puis « Continuer » mène à l'étape 2
      setMsg('Ce n’est toujours pas ça : ' + (now.none ? 'la réponse marquée ! est la bonne. ' : now.selected.length > 1 ? 'les mots marqués ! sont la bonne réponse. ' : 'le mot marqué ! est la bonne réponse. ') + r.explain); m.classList.add('rev');
      $('#gact').innerHTML = '<button type="button" class="btn" id="gstep">Continuer</button>'; $('#gstep').focus({ preventScroll: true }); see(m); return;
    }
    if (r.status === 'ok' || r.status === 'revealed') { end(r); return; }
    inst.failKey = key; paint(); // 1ᵉʳ échec : on garde la sélection, marquée ✗ ; Valider attend un changement
    setMsg(r.msg + (acc && at ? ' Choisis une autre fin, puis touche Valider.' : choice || L.noGiver ? ' Choisis une autre réponse, puis touche Valider.' : acc ? ' Touche un autre mot, puis Valider.' : ' Change ta sélection, puis touche Valider.'));
    see(m);
    if (inst.last) inst.last.focus({ preventScroll: true }); // Valider vient de se désactiver : le focus reste sur le dernier mot ou la dernière puce touchés
  };

  /* « Signaler une erreur » : même mécanisme que les exercices (db.settings.reports, copiable depuis Réglages). Le bouton est le même à chaque question (aucun indice) ;
     le rapport contient la phrase affichée, le palier, ce que l'élève a touché et le dernier message vu : seulement ce que l'écran connaît déjà. */
  const report = b => {
    const st = parts()[0], text = L.tokens.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.';
    let label = st.status === 'revealed' ? 'Réponse affichée' : 'Ma réponse', answer = st.selected.length ? (st.status === 'revealed' ? 'bonne réponse affichée : « ' : 'sélection de l’élève : « ') + words(st.selected) + ' »' : 'rien de sélectionné';
    if (choice) { // la bonne réponse seulement une fois révélée
      const mine = inst.given[0] || optLabel(st.selected[0]);
      label = 'Ma réponse';
      answer = markName + ' : « ' + words(L.mark) + ' » ; ' + (mine ? 'réponse de l’élève : « ' + mine + ' »' : 'aucune réponse choisie') + (st.status === 'revealed' ? ' ; bonne réponse affichée : « ' + optLabel(st.selected[0]) + ' »' : '');
    }
    if (acc) { // une réponse par étape atteinte ; la bonne réponse seulement une fois révélée
      label = 'Ma réponse';
      answer = 'mot incomplet : « ' + words([L.gap]) + ' »' + parts().map((s, i) => { if (i > (inst.hold ? 0 : step())) return ''; // étape 2 pas encore montrée : elle n'est pas citée
        const mine = inst.given[i] || answerOf(s, i);
        return ' ; ' + (i ? 'fin du mot' : 'mot qui commande l’accord') + ', ' + (mine ? 'réponse de l’élève : « ' + mine + ' »' : 'aucune réponse choisie') + (s.status === 'revealed' ? ', bonne réponse affichée : « ' + answerOf(s, i) + ' »' : ''); }).join('');
    }
    reportSave({ course: 'Atelier de grammaire', subject: 'Grammaire', type: 'gram', q: (acc ? 'Accorder, palier ' : 'Palier ') + p + ' (' + inst.question + ') : ' + text,
      label, answer, explanation: inst.shown });
    b.disabled = true; b.textContent = 'Merci, signalé ✔'; toast('Signalé : tu pourras l\'envoyer depuis Réglages.');
  };
  inst.root.addEventListener('click', e => {
    if (gramCur !== inst) return; // exercice périmé (déjà quitté ou remplacé)
    const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !inst.root.contains(b) || b.disabled) return;
    if (b.id === 'gnext') {
      if (!inst.finished || fresh()) return;
      if (inst.recap) showRecap(); else gramStart(fam, p, inst.carry, true);
      return;
    }
    if (b.id === 'greport') { report(b); return; }
    if (b.id === 'gagain') { if (fresh()) return; gramStart(fam, inst.next, { n: 0, good: 0 }, true); return; }
    if (!live() || fresh()) return;
    if (inst.hold) { if (b.id === 'gstep') nextStep(); return; } // explication de l'étape 1 à l'écran
    if (b.id === 'gvalid') validate();
    else if (b.classList.contains('gw')) touch(b, () => acc ? run.toggleGiver(Number(b.dataset.i)) : run.toggle(Number(b.dataset.i)));
    else if (b.classList.contains('gn')) touch(b, () => run.chooseNone());
    else if (b.classList.contains('gc') && opts[Number(b.dataset.k)]) touch(b, () => run.choose(opts[Number(b.dataset.k)].id));
  });
  paint();
  if (focus) { const f = $('#gprompt'); if (f && f.focus) f.focus({ preventScroll: true }); } // nouvelle question : l'énoncé est lu, puis Tab mène aux mots ou aux puces
}
