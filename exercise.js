/* Révizio — moteur d'exercices : QCM, vrai/faux, réponse courte, texte à trous, calcul mental, association, classement.
   Chaque exercice : consigne, indice facultatif, 1 ou 2 tentatives (1 seule en bilan, qui est une évaluation), correction immédiate partout, bilan compris (l'explication est ajoutée par l'écran appelant).
   renderExercise(q, body, done) dessine l'exercice dans `body` et appelle done(ok, {tries, hint}) quand l'élève a fini. */
'use strict';

/* ---------- Petits effets : sons (facultatifs) et confettis ---------- */
let _sfxCtx = null;
const SFX_NOTES = { good: [[660, 0], [880, .11]], bad: [[196, 0]], end: [[523, 0], [659, .12], [784, .24]] };
function sfx(kind) { // joue seulement si Réglages > Sons est coché ; n'échoue jamais
  try {
    if (!db || !db.settings || db.settings.sons !== true) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!_sfxCtx) _sfxCtx = new AC();
    const ctx = _sfxCtx; if (ctx.state === 'suspended' && ctx.resume) { const r = ctx.resume(); r && r.catch && r.catch(() => {}); }
    (SFX_NOTES[kind] || []).forEach(([freq, at]) => {
      const t0 = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = kind === 'bad' ? 'triangle' : 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.18, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .22);
      o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + .25);
    });
  } catch (e) { /* le son est un bonus : on ignore toute erreur */ }
}
function confetti(host) { // ~30 pièces qui tombent puis disparaissent ; rien sous « réduire les animations »
  try {
    if (!host || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return 0;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const cols = ['--ok', '--gold', '--primary', '--ko'], N = 30;
    for (let i = 0; i < N; i++) {
      const p = document.createElement('i'); p.className = 'cf';
      p.style.cssText = `left:${Math.round(Math.random() * 100)}%;background:var(${cols[i % cols.length]});animation-delay:${(Math.random() * .4).toFixed(2)}s;--dx:${Math.round(Math.random() * 120 - 60)}px`;
      box.appendChild(p);
    }
    host.appendChild(box); setTimeout(() => box.remove(), 1600); return N;
  } catch (e) { return 0; }
}

const EX_LABEL = { qcm: 'QCM', short: 'Réponse courte', trous: 'Texte à trous', calcul: 'Calcul mental', assoc: 'Association', ordre: 'Classement', repete: 'Prononciation', guide: 'Exercice guidé' };
const exLabel = q => (q.ecoute ? '🎧 Écoute · ' : '') + (EX_LABEL[q.type] || '');
const EX_TRIES = 2; // tentatives pour les réponses saisies, l'association et le classement

/* ---------- Comparaison de réponses ---------- */
const stripArticle = s => s.replace(/^(le|la|les|l|un|une|des|du|de la|d|au|aux)\s+/, '');
const normAns = s => normText(s).replace(/\b(\d+)\s+(?=\d{3}\b)/g, '$1');
function parseNum(s) {
  const n = Number(String(s ?? '').replace(/\s/g, '').replace(',', '.').replace(/[^0-9.\-+]/g, ''));
  return Number.isFinite(n) && /\d/.test(String(s)) ? n : null;
}
/* Exercice guidé (orthographe) : comparaison stricte de la réponse finale. Insensible à la casse, aux espaces multiples, à l'apostrophe typographique,
   à la ponctuation et aux guillemets de début/fin ; sensible aux accents et aux lettres (pas d'article, de pluriel ni de faute tolérés). */
const strictAns = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ')
  .replace(/^[\s.,;:!?…"'«»“”„]+|[\s.,;:!?…"'«»“”„]+$/g, '');
/* Réponse finale numérique (problèmes de maths) : un nombre seul ; la saisie est alors lue sur son premier nombre (unité, virgule, milliers tolérés). */
const NUM_RE = '[-+]?(?:\\d+(?:[ \\u00a0\\u202f]+\\d{3})*(?:[.,]\\d+)?|[.,]\\d+)';
const isNumAnswer = s => new RegExp('^' + NUM_RE + '$').test(String(s ?? '').trim().replace(/[\u2212\u2013\u2011]/g, '-'));
/* Premier nombre du texte (après le dernier « = » s'il y en a). Null si aucun, ou s'il est suivi d'un opérateur / « h » / « ou » / « et » + chiffre (fraction, heure, alternative).
   Point = décimale : « 1.400 » se lit 1,4 (pas 1400). */
const firstNumber = s => {
  let t = String(s ?? '').replace(/[\u2212\u2013\u2011]/g, '-'); if (t.includes('=')) t = t.slice(t.lastIndexOf('=') + 1);
  t = t.replace(/(\d)\s*€\s*(\d{1,2})(?!\d)/g, '$1,$2'); // prix écrit « 1€25 » = 1,25
  const re = new RegExp(NUM_RE), m = re.exec(t); if (!m) return null;
  if (/^\s*(\/|÷|×|\*|\+|-|h\b|ou\b|et\b)\s*\d/.test(t.slice(m.index + m[0].length))) return null;
  const n = Number(m[0].replace(/[ \u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : null;
};
const sameGuide = (mine, q) => {
  const m = strictAns(mine); if (!m) return false;
  const num = isNumAnswer(q.answer); // réponse numérique : la lecture numérique remplace la comparaison stricte de answer (« .5 » ≠ « 5 »)
  if (num) { const a = firstNumber(mine), b = firstNumber(q.answer); if (a !== null && b !== null && Math.abs(a - b) < 1e-9) return true; }
  return [...(num ? [] : [q.answer]), ...(q.accept || [])].some(c => strictAns(c) === m);
};
/* La réponse saisie correspond-elle à la réponse attendue (ou à une variante acceptée) ? */
function sameAnswer(mine, q) {
  if (q.type === 'calcul') {
    const a = parseNum(mine), b = parseNum(q.answer);
    return a !== null && b !== null && Math.abs(a - b) < 1e-9;
  }
  if (q.type === 'guide') return sameGuide(mine, q);
  const m = normAns(mine);
  if (!m) return false;
  return [q.answer, ...(q.accept || [])].some(c => { const n = normAns(c); return n && (n === m || stripArticle(n) === stripArticle(m) || closeEnough(stripArticle(m), stripArticle(n))); });
}
/* Variantes tolérées pour les réponses saisies : pluriel/singulier (s, x) et une faute de frappe sur un mot de 6 lettres ou plus.
   Jamais pour les nombres (« 12 » ≠ « 13 ») ni pour les mots très courts (« mais » ≠ « mai »). */
function closeEnough(a, b) {
  if (!a || !b || /\d/.test(a + b)) return false;
  if (a === b + 's' || b === a + 's' || a === b + 'x' || b === a + 'x') return Math.min(a.length, b.length) >= 4;
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
  return editDistanceOne(a, b);
}
function editDistanceOne(a, b) {
  if (a === b) return true;
  if (a.length === b.length) { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++d > 1) { // une transposition compte aussi
      return d === 2 && a[i - 1] === b[i] && a[i] === b[i - 1] && a.slice(i + 1) === b.slice(i + 1) && a.slice(0, i - 1) === b.slice(0, i - 1); } return true; }
  const [l, sh] = a.length > b.length ? [a, b] : [b, a];
  for (let i = 0; i < l.length; i++) if (l.slice(0, i) + l.slice(i + 1) === sh) return true;
  return false;
}
/* Une réponse courte n'est corrigée automatiquement que si une réponse précise est attendue (variantes fournies) */
const autoChecked = q => q.type === 'trous' || q.type === 'calcul' || (q.type === 'short' && Array.isArray(q.accept) && q.accept.length > 0);
/* Rappel de méthode : les libellés (texte avant le premier « : ») des étapes de la section méthode du cours, jamais de réponse */
function methodHint(course) {
  const m = course && (course.lesson || []).find(s => s && s.method && Array.isArray(s.steps) && s.steps.length);
  if (!m) return '';
  const labels = m.steps.map(x => String(x).split(' : ')[0].trim()).filter(Boolean);
  if (!labels.length) return '';
  const t = 'Rappelle-toi la méthode : ' + labels.map((l, i) => `${i + 1}. ${l}`).join(' · ');
  return t.length > 195 ? t.slice(0, 194).trimEnd() + '…' : t;
}
/* Indice : celui de la question, sinon première lettre + nombre de lettres (réponses de 4 lettres et plus), sinon rappel de la méthode du cours */
function hintOf(q, course) {
  if (q.hint) return q.hint;
  if (q.type === 'trous' || q.type === 'short') {
    const a = String(q.answer).trim(), n = a.replace(/\s/g, '').length;
    if (a && a.length <= 24 && n >= 4) return `Ça commence par « ${a[0]} » (${n} lettres).`;
  }
  return methodHint(course);
}
/* Énoncé : les trous « ___ » sont mis en évidence */
/* Mots étrangers connus (cartes avec « say » + questions d'écoute) : un texte entre « » qui en fait partie reçoit ses boutons d'écoute. */
let lexCache = { key: '', map: new Map() };
function foreignLex() {
  const key = db.cards.length + '|' + db.courses.length;
  if (lexCache.key === key) return lexCache.map;
  const map = new Map();
  db.cards.forEach(c => { const t = SPEECH_LANG[c.subject] && sayText(c); if (t) map.set(c.subject + '|' + normText(t), { text: t, lang: SPEECH_LANG[c.subject] }); });
  lexCache = { key, map };
  return map;
}
const langSubject = lang => Object.keys(SPEECH_LANG).find(k => SPEECH_LANG[k] === lang) || '';
function lexFind(text, lang) { const n = normText(text); return n ? foreignLex().get(langSubject(lang) + '|' + n) || null : null; }
function qHtml(q) {
  const html = String(q.q).split(/(«[^»]{1,60}»)/).map(part => {
    if (part[0] === '«' && q.lang) { const hit = lexFind(part.slice(1, -1), q.lang); return esc(part) + (hit ? sayBtnsLang(hit.text, hit.lang) : ''); }
    return esc(part).replace(/_{2,}/g, '<span class="blank">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>');
  }).join('');
  return html + (q.ecoute && q.audio ? ' ' + sayBtnsLang(q.audio, q.lang, true) : '');
}
const levelDots = q => (q.level ? `<span class="muted" title="Difficulté" aria-label="Difficulté ${q.level} sur 3">${'●'.repeat(q.level)}${'○'.repeat(3 - q.level)}</span>` : '');
/* Réponse attendue, en texte (corrections, cartes d'erreurs) */
function answerText(q) {
  if (q.type === 'qcm') return q.choices[q.answer];
  if (q.type === 'assoc') return q.pairs.map(p => `${p[0]} → ${p[1]}`).join(' ; ');
  if (q.type === 'ordre') return q.items.join(' → ');
  return String(q.answer);
}

/* ---------- Signaler une erreur (gardé sur l'appareil, copiable depuis Réglages) ---------- */
function reportSave(entry) { // partagé avec l'atelier de grammaire (gramscreen.js)
  const list = db.settings.reports = db.settings.reports || [];
  list.push({ at: Date.now(), ...entry });
  save();
}
function addReportBtn(q, body) {
  if (!body.isConnected || body.querySelector('.reportbtn')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost small reportbtn'; b.textContent = '⚠️ Signaler une erreur';
  const nx = body.querySelector('#nx'), anchor = nx ? (nx.closest('.actbar, .fbanner') || nx) : null;
  if (anchor && anchor.parentNode === body) body.insertBefore(b, anchor); else body.appendChild(b);
  b.onclick = () => {
    const c = db.courses.find(x => (x.questions || []).some(y => y.q === q.q));
    reportSave({ course: c ? c.title : '', subject: c ? c.subject : '', type: q.type, q: q.q, answer: answerText(q), explanation: q.explanation || '' });
    b.disabled = true; b.textContent = 'Merci, signalé ✔'; toast('Signalé : tu pourras l\'envoyer depuis Réglages.');
  };
}

/* ---------- Dessin d'un exercice ---------- */
function renderExercise(q, body, done, opts = {}) {
  let tries = 0, hinted = false, over = false, kb = null;
  const single = opts.mode === 'bilan', maxTries = single ? 1 : EX_TRIES; // bilan = évaluation : un seul essai (ni 2e tentative, ni indice automatique, ni arbitrage) ; le verdict, lui, est immédiat comme partout
  const end = (ok, extra) => {
    if (over) return; over = true;
    body.querySelectorAll('.actbar').forEach(b => b.remove());
    if (kb) document.removeEventListener('keydown', kb);
    if (q.lang && q.type !== 'repete') { // après la réponse : écouter la bonne réponse dans la langue
      const t = q.audio || (() => { const a = q.type === 'qcm' ? q.choices[q.answer] : q.type === 'short' || q.type === 'trous' ? q.answer : ''; const h = a && lexFind(a, q.lang); return h ? h.text : ''; })();
      const b = t && sayBtnsLang(t, q.lang);
      if (b) body.insertAdjacentHTML('beforeend', `<div class="sayafter muted">Écoute la bonne réponse ${b}</div>`);
    }
    done(ok, { tries, hint: hinted, ...extra });
    setTimeout(() => addReportBtn(q, body), 0); // après l'explication : « Signaler une erreur » juste avant « Suivant »
  };
  const hint = q.type === 'guide' ? '' : hintOf(q, opts.course); // un guide n'a pas d'indice : ses étapes en tiennent lieu
  const hintBox = document.createElement('div');
  const addHint = () => {
    if (!hint) return;
    hintBox.innerHTML = `<button type="button" class="ghost small" id="hintb">💡 Un indice</button>`;
    body.appendChild(hintBox);
    hintBox.querySelector('#hintb').onclick = showHint;
  };
  const showHint = () => { /* niveau 1 ; le niveau 2 (q.hint2) n'existe que derrière un indice écrit */
    hinted = true; hintBox.setAttribute('role', 'status'); hintBox.innerHTML = `<div class="explain">💡 ${esc(hint)}</div>`; // annoncé aux lecteurs d'écran
    if (q.hint && q.hint2) {
      hintBox.insertAdjacentHTML('beforeend', `<button type="button" class="ghost small" id="hintb2">💡 Un indice de plus</button>`);
      hintBox.querySelector('#hintb2').onclick = () => { hintBox.querySelector('#hintb2').remove(); hintBox.insertAdjacentHTML('beforeend', `<div class="explain">💡 ${esc(q.hint2)}</div>`); hintBox.tabIndex = -1; hintBox.focus(); };
      hintBox.querySelector('#hintb2').focus(); // le bouton 💡 vient d'être remplacé : le focus ne se perd pas
    } else { hintBox.tabIndex = -1; hintBox.focus(); }
  };
  const retry = msg => { const n = body.querySelector('#fb'); if (n) n.innerHTML = `<span class="soft">${msg}</span>`; };
  const failMsg = q.type === 'guide' ? '<span class="soft">Pas tout à fait. Relis l\'énoncé et essaie encore.</span>' : '<span class="soft">Pas tout à fait. Essaie encore, tu peux t\'aider de l\'indice.</span>';
  /* Vérification d'une réponse saisie (trous, calcul, réponse courte corrigée, réponse finale d'un guide) : 2 tentatives (1 en bilan), puis l'élève tranche. fin(ok) termine. */
  const wireTyped = (inp, chk, fin) => {
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); chk.click(); } });
    chk.onclick = () => {
      const mine = inp.value.trim(); if (!mine) { retry('Écris une réponse d\'abord.'); return; }
      tries++;
      if (sameAnswer(mine, q)) {
        inp.disabled = chk.disabled = true; inp.classList.add('good');
        body.querySelector('#fb').innerHTML = tries > 1 ? '<span class="soft">✔ Bien vu, tu as trouvé à la 2e tentative !</span>' : '<span class="okmsg">✔ Bravo !</span>';
        return fin(tries === 1, tries > 1 ? { late: true } : undefined); // juste à la 2e tentative : ok reste faux, `late` le signale à l'écran appelant
      }
      if (tries < maxTries) { body.querySelector('#fb').innerHTML = failMsg; if (hint && !hinted) showHint(); inp.select(); return; }
      inp.disabled = chk.disabled = true; inp.classList.add('bad');
      if (q.type === 'calcul' || single) { body.querySelector('#fb').innerHTML = `<div class="card"><b>La réponse attendue :</b> ${esc(q.answer)}</div>`; return fin(false); }
      // la réponse peut être juste avec d'autres mots : l'élève tranche
      body.querySelector('#fb').innerHTML = `<div class="card"><div class="muted">Ta réponse</div>${esc(mine)}<div class="muted" style="margin-top:8px">Réponse attendue</div><b>${esc(q.answer)}</b></div>
        <div class="row"><button class="ko" id="no" style="flex:1">J'avais faux</button><button class="ok" id="yes" style="flex:1">Ma réponse est juste aussi</button></div>`;
      body.querySelector('#yes').onclick = () => { body.querySelectorAll('button').forEach(b => { b.disabled = true; }); fin(true); };
      body.querySelector('#no').onclick = () => { body.querySelectorAll('button').forEach(b => { b.disabled = true; }); fin(false); };
    };
  };

  /* --- Prononciation : écouter, répéter à voix haute, se juger (micro facultatif) --- */
  if (q.type === 'repete') {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition), mic = !!(SR && db.settings.micro);
    body.innerHTML = `<div class="card repete"><div class="phrase">${esc(q.answer)}</div>${sayBtnsLang(q.answer, q.lang) || '<div class="muted">Lecture à voix haute indisponible ici.</div>'}</div>
      ${mic ? '<button type="button" class="ghost" id="mic" style="width:100%;margin-bottom:8px">🎤 Je répète (le micro écoute)</button>' : ''}
      <div id="fb" class="fb" role="status"></div><div class="muted" style="margin:6px 0">Écoute, répète à voix haute, puis juge-toi honnêtement.</div>
      <div class="row"><button class="ko" id="no" style="flex:1">À retravailler</button><button class="ok" id="yes" style="flex:1">Bien dit</button></div>`;
    const fb = body.querySelector('#fb'), judge = ok => { body.querySelectorAll('button').forEach(b => { b.disabled = true; }); tries = 1; end(ok); };
    body.querySelector('#yes').onclick = () => judge(true); body.querySelector('#no').onclick = () => judge(false);
    if (!SR && db.settings.micro) fb.innerHTML = '<span class="soft">Ce navigateur ne sait pas écouter ta voix (essaie Chrome, Edge ou Safari). Écoute, répète, puis juge-toi honnêtement.</span>';
    else if (SR && !db.settings.micro) body.querySelector('.muted').insertAdjacentHTML('beforeend', ' <a href="#/settings">Active le micro dans Réglages</a> pour que Révizio t\'écoute.');
    if (mic) body.querySelector('#mic').onclick = () => {
      fb.innerHTML = '<span class="soft">Je t\'écoute… parle maintenant.</span>';
      micListen(q.lang, res => {
        if (res.error) { fb.innerHTML = `<span class="soft">${esc(res.error === 'unsupported' ? 'Micro indisponible ici. Juge-toi sans micro.' : micErrMsg(res.error))}</span>`; return; }
        const heard = res.heard, want = normText(q.answer).split(' ').filter(Boolean);
        const best = Math.max(...heard.map(h => { const w = new Set(normText(h).split(' ')); return want.length ? want.filter(x => w.has(x)).length / want.length : 0; }));
        fb.innerHTML = `<div class="card"><div class="muted">J'ai entendu</div><b>${esc(heard[0])}</b><div style="margin-top:6px">${best >= 0.8 ? '<span class="okmsg">✔ Très proche !</span>' : best >= 0.5 ? '<span class="soft">Presque. Réécoute et recommence.</span>' : '<span class="soft">Pas tout à fait. Réécoute puis réessaie (la reconnaissance se trompe aussi parfois).</span>'}</div></div>`;
      });
    };
    return;
  }

  /* --- QCM / vrai-faux : un seul essai --- */
  if (q.type === 'qcm') {
    // l'ordre des choix est mélangé à chaque affichage (data-k garde l'indice d'origine), sauf « les deux », « aucune… »
    const fixed = q.choices.some(ch => /ci-dessus|toutes les|aucune|les deux|tous les/i.test(ch));
    const order = fixed ? q.choices.map((_, k) => k) : shuffle(q.choices.map((_, k) => k));
    const LET = 'ABCDEFGH';
    body.innerHTML = order.map((k, n) => `<button type="button" class="choice" data-k="${k}" aria-pressed="false"><span class="lt" aria-hidden="true">${LET[n] || n + 1}</span><span class="tx">${esc(q.choices[k])}</span></button>`).join('') + '<div class="actbar"><button type="button" id="ok" disabled style="width:100%">Valider ma réponse</button></div>';
    const chs = [...body.querySelectorAll('.choice')], okb = body.querySelector('#ok');
    let sel = -1;
    const pick = n => { // un tap choisit, un deuxième tap sur « Valider » confirme : on peut se corriger
      if (over) return; sel = n;
      chs.forEach((x, m) => { x.classList.toggle('sel', m === n); x.setAttribute('aria-pressed', m === n ? 'true' : 'false'); });
      okb.disabled = false; okb.textContent = 'Valider : ' + LET[n];
    };
    chs.forEach((b, n) => b.onclick = () => pick(n));
    okb.onclick = () => {
      if (sel < 0 || over) return;
      const b = chs[sel], k = +b.dataset.k;
      chs.forEach(x => { x.disabled = true; x.classList.remove('sel'); if (+x.dataset.k === q.answer) { x.classList.add('good'); x.insertAdjacentHTML('beforeend', '<span class="sr"> (bonne réponse)</span>'); } });
      if (k !== q.answer) { b.classList.add('bad'); b.insertAdjacentHTML('beforeend', '<span class="sr"> (ta réponse, incorrecte)</span>'); }
      tries = 1; end(k === q.answer);
    };
    kb = e => { // clavier : 1 à 4 (ou A à D) pour choisir, Entrée pour valider
      if (!body.isConnected) { document.removeEventListener('keydown', kb); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) return;
      if (e.key === 'Enter' && e.target && e.target.closest && e.target.closest('#hintb,#hintb2')) return; // Entrée sur 💡 : afficher l'indice, pas valider
      const n = /^[1-8]$/.test(e.key) ? +e.key - 1 : LET.indexOf(String(e.key).toUpperCase());
      if (e.key.length === 1 && n >= 0 && n < chs.length) { pick(n); e.preventDefault(); } else if (e.key === 'Enter' && sel >= 0 && !over) { okb.click(); e.preventDefault(); }
    };
    document.addEventListener('keydown', kb);
    addHint(); if (hint) body.insertBefore(hintBox, body.querySelector('.actbar')); // l'indice reste au-dessus du bouton fixe
    return;
  }

  /* --- Réponse courte « à l'ancienne » (pas de variantes connues) : l'élève s'auto-corrige --- */
  if (!autoChecked(q) && q.type === 'short') {
    body.innerHTML = `<input id="ans" placeholder="Ta réponse…" autocomplete="off"><button id="chk" style="margin-top:10px;width:100%">Vérifier</button>`;
    addHint(); if (hint) body.insertBefore(hintBox, document.getElementById('chk')); // M4 : l'indice reste proposé sans variantes d'accept
    document.getElementById('chk').onclick = () => {
      const mine = document.getElementById('ans').value.trim(); tries = 1;
      body.innerHTML = `<div class="card"><div class="muted">Ta réponse</div>${esc(mine) || '<i>(vide)</i>'}<div class="muted" style="margin-top:8px">Réponse attendue</div><b>${esc(q.answer)}</b></div>
        <div class="row"><button class="ko" id="no" style="flex:1">J'avais faux</button><button class="ok" id="yes" style="flex:1">J'avais juste</button></div>`;
      const judge = ok => { body.querySelectorAll('button').forEach(b => { b.disabled = true; }); end(ok); };
      document.getElementById('yes').onclick = () => judge(true);
      document.getElementById('no').onclick = () => judge(false);
    };
    return;
  }

  /* --- Exercice guidé : étapes à choix (mode « learn »), puis réponse finale saisie ; en « bilan », seule la saisie --- */
  if (q.type === 'guide') {
    const steps = q.steps, stepErrors = [], total = steps.length + 1;
    const recap = () => `<div class="card"><div class="muted">Les étapes</div><ol class="mine">${steps.map(s => `<li>${esc(s.ask)} <b>${esc(s.choices[s.answer])}</b><div class="muted">${esc(s.why)}</div></li>`).join('')}</ol></div>`;
    const fin = (ok, x) => { if (single) body.insertAdjacentHTML('beforeend', recap()); end(ok, { stepErrors, hint: false, ...x }); }; // en bilan, les étapes ne sont pas demandées : on les montre après la réponse finale
    const drawFinal = () => {
      body.innerHTML = `<div class="muted" id="prog">${single ? 'Ta réponse' : `Étape ${total} / ${total} · ta réponse`}</div><input id="ans" placeholder="Ta réponse…" autocomplete="off"><div id="fb" class="fb" role="status"></div><div class="actbar"><button id="chk" style="width:100%">Vérifier</button></div>`;
      const inp = body.querySelector('#ans'); wireTyped(inp, body.querySelector('#chk'), fin); inp.focus();
    };
    const drawStep = i => {
      const s = steps[i], LET = 'ABCDEFGH', idx = s.choices.map((_, k) => k);
      const order = window.REVIZIO_NOSHUFFLE ? idx : shuffle(idx); // ordre des choix mélangé à chaque affichage (data-s garde l'indice d'origine) : la position ne trahit pas la bonne réponse
      body.innerHTML = `<div class="muted" id="prog">Étape ${i + 1} / ${total}</div><div class="card"><b>${esc(s.ask)}</b></div>
        ${order.map((k, n) => `<button type="button" class="choice" data-s="${k}"><span class="lt" aria-hidden="true">${LET[n]}</span><span class="tx">${esc(s.choices[k])}</span></button>`).join('')}
        <div id="fb" class="fb" role="status"></div>`;
      const chs = [...body.querySelectorAll('.choice')];
      chs.forEach(b => b.onclick = () => {
        const k = +b.dataset.s, good = k === s.answer;
        chs.forEach(x => { x.disabled = true; if (+x.dataset.s === s.answer) { x.classList.add('good'); x.insertAdjacentHTML('beforeend', '<span class="sr"> (bonne réponse)</span>'); } });
        if (!good) { stepErrors.push(i); b.classList.add('bad'); b.insertAdjacentHTML('beforeend', '<span class="sr"> (ta réponse, incorrecte)</span>'); }
        body.querySelector('#fb').innerHTML = good ? '<span class="okmsg">✔ Bien vu !</span>' : `<div class="explain"><b>Pas tout à fait.</b> La bonne réponse : ${esc(s.choices[s.answer])}. ${esc(s.why)}</div>`;
        body.insertAdjacentHTML('beforeend', `<div class="actbar"><button type="button" id="stepnext" style="width:100%">${i + 1 < steps.length ? 'Étape suivante' : 'Ma réponse finale'}</button></div>`);
        const nb = body.querySelector('#stepnext'); nb.onclick = () => (i + 1 < steps.length ? drawStep(i + 1) : drawFinal()); nb.focus();
      });
      chs[0].focus();
    };
    if (single) drawFinal(); else drawStep(0);
    return;
  }

  /* --- Texte à trous, calcul mental, réponse courte corrigée : 2 tentatives --- */
  if (autoChecked(q)) {
    body.innerHTML = `<input id="ans" placeholder="${q.type === 'calcul' ? 'Ton résultat…' : 'Ta réponse…'}" autocomplete="off" ${q.type === 'calcul' ? 'inputmode="decimal"' : ''}><div id="fb" class="fb" role="status"></div><div class="actbar"><button id="chk" style="width:100%">Vérifier</button></div>`;
    const inp = document.getElementById('ans'), chk = document.getElementById('chk');
    wireTyped(inp, chk, end);
    addHint(); body.insertBefore(hintBox, body.querySelector('#fb'));
    inp.focus();
    return;
  }

  /* --- Association : relier chaque élément de gauche à sa réponse --- */
  if (q.type === 'assoc') {
    // on touche un élément de gauche, puis sa réponse : pas de menu déroulant, de grandes cibles
    const rights = shuffle(q.pairs.map((p, i) => ({ t: p[1], i })));
    const val = q.pairs.map(() => null); let act = 0, locked = false;
    const draw = (marks) => {
      body.innerHTML = `<div class="card assoc2">${q.pairs.map((p, i) => `<button type="button" class="arow2${act === i ? ' act' : ''}${marks ? (marks[i] ? ' good' : ' bad') : ''}" data-i="${i}" ${locked ? 'disabled' : ''} aria-label="${esc(p[0])} : ${val[i] ? esc(val[i].t) : 'à associer'}"><span class="l">${esc(p[0])}</span><span class="r">${val[i] ? esc(val[i].t) : '…'}</span></button>`).join('')}</div>
        <div class="muted" style="margin:4px 0 6px">${locked ? '' : 'Touche un élément, puis sa réponse :'}</div>
        <div class="chipsrow">${rights.filter(x => !val.includes(x)).map(x => `<button type="button" class="choice" data-r="${x.i}" ${locked ? 'disabled' : ''}><span class="tx">${esc(x.t)}</span></button>`).join('')}</div>
        <div id="fb" class="fb" role="status"></div><div class="actbar"><button id="chk" style="width:100%" ${val.every(Boolean) && !locked ? '' : 'disabled'}>Vérifier</button></div>`;
      body.querySelectorAll('.arow2').forEach(b => b.onclick = () => { const i = +b.dataset.i; val[i] = null; act = i; draw(); }); // retoucher une ligne la vide
      body.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
        val[act] = rights.find(x => x.i === +b.dataset.r);
        const nx = val.findIndex(v => !v); act = nx < 0 ? act : nx; draw();
      });
      const fbMsg = body.querySelector('#fb'); if (marks === undefined && msg0) { fbMsg.innerHTML = msg0; msg0 = ''; }
      const chk = document.getElementById('chk');
      if (hint) body.insertBefore(hintBox, body.querySelector('#fb'));
      chk.onclick = () => {
        if (!val.every(Boolean)) return;
        tries++;
        const okRows = val.map((v, i) => v.t === q.pairs[i][1]);
        if (okRows.every(Boolean)) { locked = true; draw(okRows); body.querySelector('#fb').innerHTML = tries > 1 ? '<span class="soft">✔ Bien vu, c\'est juste à la 2e tentative !</span>' : '<span class="okmsg">✔ Bravo !</span>'; return end(tries === 1, tries > 1 ? { late: true } : undefined); }
        if (tries < maxTries) { // les bonnes associations restent, on refait seulement les autres
          okRows.forEach((ok, i) => { if (!ok) val[i] = null; }); const nx = val.findIndex(v => !v); act = nx < 0 ? 0 : nx;
          msg0 = '<span class="soft">Certaines associations étaient fausses : elles sont vidées. Essaie encore !</span>'; draw(); return;
        }
        locked = true; q.pairs.forEach((p, i) => { val[i] = rights.find(x => x.i === i); });
        draw(okRows.map(() => true)); body.querySelector('#fb').innerHTML = '<span class="soft">Voici les bonnes associations.</span>'; end(false);
      };
    };
    let msg0 = '';
    addHint(); // crée le bouton d'indice une fois ; draw() le replace à chaque rafraîchissement
    draw();
    return;
  }

  /* --- Classement : toucher les éléments dans l'ordre --- */
  if (q.type === 'ordre') {
    let pool = shuffle(q.items.map((t, i) => ({ t, i }))); if (pool.length > 1 && pool.every((x, k) => x.i === k)) pool = pool.reverse();
    let mine = [];
    const draw = () => {
      body.innerHTML = `<div class="card"><div class="muted">Ma réponse (dans l'ordre)</div><ol class="mine">${mine.length ? mine.map(x => `<li>${esc(x.t)}</li>`).join('') : '<li class="muted">Touche les éléments ci-dessous…</li>'}</ol></div>
        <div class="chipsrow">${pool.filter(x => !mine.includes(x)).map(x => `<button class="choice" data-i="${x.i}">${esc(x.t)}</button>`).join('')}</div>
        <div id="fb" class="fb" role="status"></div>
        <div class="actbar"><div class="row"><button class="ghost" id="clr" ${mine.length ? '' : 'disabled'}>Effacer</button><button id="chk" ${mine.length === pool.length ? '' : 'disabled'} style="flex:1">Vérifier</button></div></div>`;
      body.querySelectorAll('.choice').forEach(b => b.onclick = () => { mine.push(pool.find(x => x.i === +b.dataset.i)); draw(); });
      document.getElementById('clr').onclick = () => { mine = []; draw(); };
      document.getElementById('chk').onclick = () => {
        tries++;
        const ok = mine.every((x, k) => x.i === k);
        if (ok) { body.querySelectorAll('button').forEach(b => { b.disabled = true; }); body.querySelector('#fb').innerHTML = tries > 1 ? '<span class="soft">✔ Bien vu, c\'est juste à la 2e tentative !</span>' : '<span class="okmsg">✔ Bravo !</span>'; return end(tries === 1, tries > 1 ? { late: true } : undefined); }
        if (tries < maxTries) { mine = []; draw(); body.querySelector('#fb').innerHTML = '<span class="soft">Ce n\'est pas le bon ordre. Réessaie !</span>'; return; }
        body.querySelectorAll('button').forEach(b => { b.disabled = true; });
        body.querySelector('#fb').innerHTML = `<div class="card"><b>Le bon ordre :</b> ${esc(q.items.join(' → '))}</div>`; end(false);
      };
    };
    draw();
    return;
  }
  body.innerHTML = '<div class="muted">Exercice non reconnu.</div>'; end(false);
}

/* ---------- Auto-explication : comparer les mots de l'élève aux mots-clés attendus ---------- */
const STOP5 = new Set(['cette', 'comme', 'alors', 'parce', 'quand', 'leurs', 'entre', 'aussi', 'ainsi', 'donc', 'elles', 'nous', 'vous', 'sont', 'avec', 'pour', 'dans', 'plus', 'tout', 'tous', 'faire', 'fait', 'etre', 'avoir', 'peut', 'peuvent', 'celui', 'celle', 'chaque', 'autre', 'autres', 'sans', 'sous', 'dont', 'mais', 'etant', 'lorsque', 'puisque', 'quelque', 'toute', 'toutes']);
const stem = w => w.slice(0, 5);
function keywordsOf(text, max = 6) {
  const seen = new Set(), out = [];
  normText(text).split(' ').filter(w => w.length >= 5 && !STOP5.has(w) && !/^\d+$/.test(w)).forEach(w => { if (!seen.has(stem(w))) { seen.add(stem(w)); out.push(w); } });
  return out.sort((a, b) => b.length - a.length).slice(0, max);
}
/* mine = texte de l'élève, ref = explication de référence. Retourne le niveau et un message bienveillant. */
function keywordFeedback(mine, ref) {
  const words = normText(mine).split(' ').filter(Boolean);
  const kws = keywordsOf(ref), have = new Set(words.map(stem));
  const found = kws.filter(k => have.has(stem(k))), missing = kws.filter(k => !have.has(stem(k)));
  let level, msg;
  if (words.length < 3) { level = 'vide'; msg = 'Essaie d\'écrire une phrase avec tes mots, même courte : expliquer aide à retenir.'; }
  else if (!kws.length || found.length / kws.length >= 0.5) { level = 'ok'; msg = found.length ? `Très bien, tu as retrouvé l'essentiel (${found.join(', ')}) !` : 'Très bien, merci d\'avoir expliqué avec tes mots !'; }
  else if (found.length) { level = 'partiel'; msg = `Bon début ! Tu as parlé de ${found.join(', ')}. Pense aussi à : ${missing.slice(0, 3).join(', ')}.`; }
  else { level = 'rien'; msg = `Merci d'avoir essayé ! Compare avec l'explication ci-dessous et pense à : ${missing.slice(0, 3).join(', ')}.`; }
  return { level, msg, found, missing, words: words.length };
}
