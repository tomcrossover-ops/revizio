/* Révizio — Atelier de conversions : écrans (hub des paliers, question au tableau, récapitulatif).
   Dépend de conv.js (genConv, createConvRun, CONV_MSG, convState, convShown, convFinish, CONV_SERIES, CONV_PASS, CONV_LIVEP) et de core.js.
   Règles d'écran :
   - aucun champ éditable (le clavier du téléphone ne s'ouvre jamais) : tout est <button> ; les cases sont des boutons, le pavé a les chiffres 0 à 9, la virgule « , », Effacer et Terminé ;
     à l'étape 2 la virgule du résultat se choisit sur une frontière ou une colonne ; à l'étape 3 (3.46.2) l'élève pose LUI-MÊME la virgule de lecture avec la touche « , » (active pendant « Lire » seulement) :
     ordre imposé chiffres entiers, virgule, décimales ; un résultat entier n'a pas de virgule (Terminé directement) ; la virgule n'est dessinée qu'une fois posée, au rang où l'élève l'a posée ;
   - l'écran ne lit JAMAIS la grille attendue (ni solveConv, ni expected, ni alt) : il ne voit que ce que le run publie (layout, active(), state(), les résultats de type) ;
     la bonne valeur d'une case n'est écrite que si `run.state(id)` la donne (juste, ou révélée au second échec) ; l'explication n'est écrite qu'après un second échec ;
   - étape 2 (3.46.1) : la virgule se pose SOIT en choisissant une frontière, SOIT en touchant une colonne (en-tête ou case) : la virgule va à DROITE de la colonne touchée, donc la colonne c = la frontière c + 1 ;
     toutes les colonnes se rendent et se touchent de façon identique (même balise, mêmes attributs, nom accessible de même forme, jamais la mention de la réponse) ; hors de cette étape, toucher une colonne ne fait rien ;
   - les cases de lecture sont créées une à une (une seule case en attente à la fois) : la longueur du résultat, sa nature (entier ou décimal) et le rang de la virgule ne sont jamais publiés ni dessinés d'avance ;
     le côté « avant / après la virgule » d'une case ne vient que de la virgule posée par l'élève (jamais de la longueur du résultat) ;
   - un exercice terminé = un seul appel à convFinish ; quitter en cours d'exercice ne compte pas ; l'écouteur clavier est retiré à la fin de l'exercice et à la sortie. */
'use strict';

const CONV_PAL = ['Longueurs : nombres entiers', 'Masses et capacités : nombres entiers', 'Nombres décimaux, dans les deux sens, pour toutes les grandeurs', 'Aires : m², dm², cm², ha…', 'Volumes et litres : m³, dm³, L…'];
const CONV_MARK = { ok: '✓', ko: '✗', rev: '!' };
const CONV_STEP = {
  place: 'Étape 1 sur 3 : place d’abord les unités, puis complète vers la gauche, puis vers la droite, avec des 0.',
  frontier: 'Étape 2 sur 3 : où va la virgule ? Touche une colonne (à sa droite) ou une frontière.',
  read: 'Étape 3 sur 3 : lis le résultat de gauche à droite, sans zéros inutiles à la fin, puis touche Terminé.'
};
/* nombre décimal (chaîne) → affichage, partie entière groupée par trois avec une espace insécable */
/* Aires et volumes (lot 2) : une unité occupe 2 sous-colonnes (d, u) ou 3 (c, d, u). Le nom d'une colonne dit l'unité ET la sous-colonne ; les capacités (hL daL L, dL cL mL)
   sont des noms portés par des sous-colonnes du volume, et ha / a par la colonne des unités de hm² / dam² : ces noms fixes du tableau sont écrits sur une rangée sous d/u (c/d/u) et repris dans le nom accessible de la colonne ;
   les sous-colonnes s'écrivent C, D, U en capitales (un « d » minuscule se lirait « déci »). */
const CONV_SUBW = { c: 'centaines', d: 'dizaines', u: 'unités' };
const convColName = c => c.sub ? c.unit + ' ' + CONV_SUBW[c.sub] : c.unit;
const convColLabel = (c, fam) => convColName(c) + (c.aliases && c.aliases.length ? ' (' + c.aliases[0] + ')' : '');
const convNum = t => { const [i, d] = String(t).split(','); return i.replace(/\B(?=(\d{3})+$)/g, ' ') + (d !== undefined ? ',' + d : ''); };

/* ---------- Rendu du tableau (pur) ----------
   Ne lit que `run.layout`, `run.active()` et `run.state(id)` ; ui = { hidden: Set d'ids dont la saisie fausse a été effacée (⌫) }.
   Les colonnes ajoutées (sans case) sont dessinées comme de vraies colonnes : en-tête d'unité et case vide, sans identifiant ni état. */
function convTableHtml(run, ui) {
  ui = ui || {};
  const hidden = ui.hidden || new Set(), L = run.layout, act = run.active(), byCol = new Map(L.place.map(c => [c.col, c.id]));
  const showStart = !act || act.kind === 'frontier' || act.kind === 'read'; // la virgule du nombre de départ n'est dessinée qu'une fois l'étape « Placer » terminée
  const fs = run.state('frontier'), fcol = (fs.status === 'ok' || fs.status === 'revealed') && /^\d+$/.test(fs.value) ? Number(fs.value) - 1 : -1;
  const fr = !!act && act.kind === 'frontier', bad = fs.status === 'wrong' ? fs.value : '', dc = i => fr ? ` data-col="${i}"` : ''; // étape 2 : colonnes et en-têtes touchables (data-col), les mêmes pour toutes
  const two = L.cols.some(c => !!c.sub), gstart = i => i > 0 && L.cols[i - 1].unit !== L.cols[i].unit; // aires et volumes : en-tête à deux niveaux, filet entre deux unités
  let head;
  if (!two) head = `<div class="vrow vhead">${L.cols.map((c, i) => `<span class="vh"${dc(i)}>${esc(c.unit)}</span>`).join('')}</div>`;
  else { // identique pour toutes les colonnes et à chaque état : il ne dépend que des colonnes publiées (jamais de la colonne d'arrivée ni de la réponse)
    const top = L.family === 'volume' ? 'c' : 'd', groups = [];
    L.cols.forEach(c => { const g = groups[groups.length - 1]; if (g && g.unit === c.unit) { g.n++; g.last = c.sub; } else groups.push({ unit: c.unit, n: 1, first: c.sub, last: c.sub }); }); // une fenêtre peut couper une unité : un seul nom, sur ses sous-colonnes visibles
    let at = 0;
    const g1 = groups.map(g => { const i = at; at += g.n; return `<span class="vh vg g${g.n}${i > 0 ? ' gs' : ''}${g.first !== top ? ' cutl' : ''}${g.last !== 'u' ? ' cutr' : ''}"${dc(i)}>${esc(g.unit)}</span>`; }).join(''); // étape 2 : data-col = première sous-colonne de l'unité, la sous-colonne touchée est celle sous le doigt
    const sub = L.cols.map((c, i) => `<span class="vs${gstart(i) ? ' gs' : ''}"${dc(i)}>${esc(c.sub.toUpperCase())}</span>`).join('');
    const cap = `<div class="vrow vcap" aria-hidden="true">${L.cols.map((c, i) => `<span class="vc${gstart(i) ? ' gs' : ''}"${dc(i)}>${esc((c.aliases || [])[0] || '')}</span>`).join('')}</div>`;
    head = `<div class="vrow vhead" aria-hidden="true">${g1}</div><div class="vrow vsub" aria-hidden="true">${sub}</div>${cap}`;
  }
  const body = L.cols.map((c, i) => {
    const id = byCol.get(i), start = showStart && i === L.fromCol, res = i === fcol, gs = two && gstart(i) ? ' gs' : '';
    const struck = start && fcol >= 0; // la virgule d'arrivée est posée : celle du nombre de départ est barrée (un trait, pas seulement une couleur)
    if (fr) { // étape 2 : chaque colonne est un bouton, placée ou non, strictement semblable aux autres ; seule la position déjà essayée à tort se distingue (comme sa frontière)
      const s = id === undefined ? null : run.state(id), dg = s && (s.status === 'ok' || s.status === 'revealed' || s.status === 'wrong') ? s.value : '', k = s ? (s.status === 'ok' ? 'ok' : s.status === 'wrong' ? 'ko' : s.status === 'revealed' ? 'rev' : '') : '', tried = String(i + 1) === bad;
      const lab = 'Placer la virgule à droite de la colonne ' + convColLabel(c, L.family) + (dg ? ', chiffre ' + dg : ', vide') + (start ? ', virgule du nombre de départ à droite' : '') + (tried ? ', essayée : faux' : '');
      return `<button type="button" class="vcell vcol${gs}${k ? ' ' + k : ''}${tried ? ' fko' : ''}" data-col="${i}"${tried ? ' aria-disabled="true"' : ''} aria-label="${esc(lab)}">${dg ? `<span class="v">${esc(dg)}</span>` : ''}${start ? '<span class="vcm start" aria-hidden="true">,</span>' : ''}${k ? `<span class="mk" aria-hidden="true">${CONV_MARK[k]}</span>` : ''}</button>`;
    }
    const cm = (start ? '<span class="vcm start' + (struck ? ' struck' : '') + '" aria-hidden="true">,</span>' : '') + (res ? '<span class="vcm res" aria-hidden="true">,</span>' : '');
    if (id === undefined) return res ? `<span class="vcell vx${gs}" data-col="${i}" role="img" aria-label="${esc('Colonne ' + convColLabel(c, L.family) + ', vide, virgule du résultat à droite')}">${cm}</span>` : `<span class="vcell vx${gs}" data-col="${i}" aria-hidden="true">${cm}</span>`; // la virgule du résultat peut tomber dans une colonne que le nombre ne remplit pas (conversion vers une unité plus grande)
    const s = run.state(id), wasHidden = hidden.has(id) && s.status === 'wrong', status = wasHidden ? 'pending' : s.status, v = status === 'pending' ? '' : esc(s.value);
    const cls = status === 'ok' ? 'ok' : status === 'wrong' ? 'ko' : status === 'revealed' ? 'rev' : '', active = !!act && act.id === id;
    const state = status === 'ok' ? ', juste : ' + s.value : status === 'wrong' ? ', faux : ' + s.value : status === 'revealed' ? ', corrigé : ' + s.value : wasHidden ? ', effacée' : active ? ', à remplir' : ', vide';
    const label = 'Colonne ' + convColLabel(c, L.family) + state + (start ? (struck ? ', virgule du nombre de départ barrée' : ', virgule du nombre de départ à droite') : '') + (res ? ', virgule du résultat à droite' : '');
    return `<button type="button" class="vcell${gs}${active ? ' active' : ''}${cls ? ' ' + cls : ''}" data-id="${esc(id)}" data-col="${i}" data-st="${status}"${active ? ' aria-current="true"' : ' disabled'} aria-label="${esc(label)}"><span class="v">${v}</span>${cm}${cls ? `<span class="mk" aria-hidden="true">${CONV_MARK[cls]}</span>` : ''}</button>`;
  }).join('');
  return `${head}<div class="vrow vbody">${body}</div>`;
}
/* Cases de lecture (pure) : celles déjà posées + la case active (ou rien une fois l'exercice fini) ; ui.sides[i] = côté de la virgule noté quand la case i était active ;
   ui.commaAt = rang où l'élève a posé la virgule (3.46.2). La virgule n'est dessinée QU'une fois posée par l'élève, juste avant la case de ce rang : jamais d'avance, jamais d'après la longueur du résultat.
   La case en attente a le même rendu pour un résultat entier et pour un décimal (côté « avant » tant que l'élève n'a pas posé la virgule). */
function convReadHtml(run, ui) {
  ui = ui || {};
  const hidden = ui.hidden || new Set(), sides = ui.sides || [], act = run.active(), live = !!act && act.kind === 'read', cs = run.state('comma'), placed = cs.status === 'ok' || cs.status === 'revealed', at = placed && Number.isInteger(ui.commaAt) ? ui.commaAt : -1;
  let total = 0;
  if (live) total = Number(act.id.slice(1)) + 1; else while (run.state('r' + total).status !== 'pending') total++;
  let out = '';
  for (let i = 0; i < total; i++) {
    const id = 'r' + i, active = live && i === total - 1, side = sides[i] || (active ? act.side : 'left');
    const s = run.state(id), wasHidden = hidden.has(id) && s.status === 'wrong', status = wasHidden ? 'pending' : s.status, v = status === 'pending' ? '' : esc(s.value);
    if (i === at) out += `<span class="vdot"><span aria-hidden="true">,</span><span class="sr">virgule</span></span>`; // posée par l'élève (juste, ou révélée au second échec) : au rang où il l'a posée
    const cls = status === 'ok' ? 'ok' : status === 'wrong' ? 'ko' : status === 'revealed' ? 'rev' : '', sv = s.value === ',' ? 'virgule' : s.value; // une virgule posée trop tôt reste visible dans la case (faux), lue « virgule »
    const state = status === 'ok' ? ', juste : ' + sv : status === 'wrong' ? ', faux : ' + sv : status === 'revealed' ? ', corrigé : ' + sv : wasHidden ? ', effacée' : active ? ', à remplir' : '';
    const label = 'Chiffre du résultat, ' + (side === 'left' ? 'avant' : 'après') + ' la virgule' + state;
    out += `<button type="button" class="vcell vr${active ? ' active' : ''}${cls ? ' ' + cls : ''}" data-id="${id}" data-st="${status}"${active ? ' aria-current="true"' : ' disabled'} aria-label="${esc(label)}"><span class="v">${v}</span>${cls ? `<span class="mk" aria-hidden="true">${CONV_MARK[cls]}</span>` : ''}</button>`;
  }
  return `<p class="vrl muted">Ce que tu lis :</p><div class="vrd" role="group" aria-label="Chiffres du résultat">${out}</div>`;
}
/* Frontières (pure) : toutes, dans l'ordre fixe de gauche à droite, strictement indiscernables entre elles (une seule peut avoir été essayée à tort) */
function convFrontHtml(run) {
  const L = run.layout, a = run.active(), n = L.cols.length, two = L.cols.some(c => !!c.sub), slots = a && a.kind === 'frontier' ? a.slots : 0, st = run.state('frontier'), bad = st.status === 'wrong' ? st.value : '';
  let out = '';
  for (let i = 0; i < slots; i++) {
    const lc = i > 0 ? L.cols[i - 1] : null, rc = i < n ? L.cols[i] : null, left = lc ? convColName(lc) : '', right = rc ? convColName(rc) : '', ko = String(i) === bad;
    const label = (i === 0 ? 'Virgule avant la colonne ' + right : i === n ? 'Virgule après la colonne ' + left : 'Virgule entre la colonne ' + left + ' et la colonne ' + right) + (ko ? ', essayée : faux' : '');
    const side = c => !c ? '' : c.sub ? esc(c.unit) + '<i class="sb">' + esc(c.sub.toUpperCase()) + '</i>' : esc(c.unit); // aires et volumes : l'unité, puis sa sous-colonne en petit (deux colonnes voisines portent la même unité)
    out += `<button type="button" class="vfront${two ? ' two' : ''}${ko ? ' ko' : ''}" data-i="${i}"${ko ? ' aria-disabled="true"' : ''} aria-label="${esc(label)}"><span class="u">${side(lc)}</span><span class="c" aria-hidden="true">,</span><span class="u">${side(rc)}</span></button>`;
  }
  return out;
}
/* nombre de boutons par ligne de la bande de frontières : jamais un bouton seul sur la dernière ligne */
const convFrontCols = slots => slots <= 4 ? slots : slots === 5 || slots === 6 || slots === 9 ? 3 : 4;
/* aires et volumes : chaque bouton porte deux unités et deux sous-colonnes (« dam² u , m² d ») : 4 boutons (une rangée) deviennent 2 × 2, le reste comme au lot 1 (jamais un bouton seul sur la dernière ligne) */
const convFrontColsTwo = slots => slots === 4 ? 2 : convFrontCols(slots);

/* ---------- État de l'écran ---------- */
let convCur = null, convOff = null, convPrevKey = '';
const convCurrent = () => convCur ? { p: convCur.p, pinned: convCur.pinned, series: convCur.series, ex: convCur.ex, finished: convCur.finished, n: convCur.n, good: convCur.good } : null;
function convStop() { const f = convOff; convOff = null; convCur = null; if (f) f(); }
window.addEventListener('hashchange', convStop); // quitter l'écran (changement de route) : écouteur clavier retiré, rien n'est enregistré

/* Sous-titre de la tuile d'accueil : « Commence ici », « Palier n » (plafonné au dernier palier jouable) ou « Maîtrisé ✔ » */
function convTileSub() {
  const s = convShown();
  if (s.mastered) return 'Maîtrisé ✔';
  return s.beyond || s.p > 1 || s.done > 0 || s.r.length ? 'Palier ' + s.p : 'Commence ici';
}

/* ---------- Hub ---------- */
function viewConv() {
  convStop();
  const s = convShown(), n = Math.min(s.r.length, CONV_SERIES);
  const pals = Array.from({ length: CONV_LIVEP }, (_, k) => k + 1).map(i => {
    const replay = s.beyond || i < s.p, now = !s.beyond && i === s.p, free = !s.beyond && i > s.p; // au-dessus du palier débloqué : essai libre (jouable ; une série d'essai réussie débloque ce palier)
    const word = now ? 'Palier courant' : free ? 'Essai libre' : s.beyond ? 'Rejeu' : 'Validé ✔';
    const long = now ? 'palier courant, série ' + n + ' sur ' + CONV_SERIES
      : free ? 'essai libre : pas encore débloqué, réussis ' + CONV_PASS + ' exercices sur ' + CONV_SERIES + ' pour le débloquer'
      : s.beyond ? 'rejeu : ta progression n’est pas modifiée' : 'validé, rejeu : ta série en cours n’est pas modifiée';
    return `<li><a class="vpal${replay ? ' done replay' : ''}${now ? ' now' : ''}${free ? ' free' : ''}" data-p="${i}" href="#/conv/${i}" aria-label="${esc('P' + i + ', ' + CONV_PAL[i - 1] + ' : ' + long)}"><span class="pn">P${i}</span><span class="pt">${esc(CONV_PAL[i - 1])}</span><span class="ps">${esc(word)}</span></a></li>`; // le nom accessible commence par le texte visible (WCAG 2.5.3)
  }).join('');
  $app.innerHTML = `
    <h1>Atelier de conversions</h1>
    <div class="atl-intro"><span class="empty-art" aria-hidden="true">${mascot('content', 64, { decorative: true })}</span><p class="muted">Convertis des longueurs, des masses, des capacités, des aires et des volumes avec le tableau : place le nombre, choisis où va la virgule, lis le résultat. Réussis ${CONV_PASS} exercices sur ${CONV_SERIES} sans erreur pour passer au palier suivant.</p></div>
    <section class="card atelier-op conv-card" aria-label="Atelier de conversions">
      <div class="row between"><b class="opname"><span aria-hidden="true">📏</span> Conversions</b><span class="chip">${s.mastered ? 'Maîtrisé ✔' : 'Palier ' + s.p + ' sur ' + CONV_LIVEP}</span></div>
      <p class="pdesc muted">${esc(CONV_PAL[s.p - 1])}</p>
      ${s.beyond ? '' : `<div class="serie"><div class="qbar" role="progressbar" aria-label="Série en cours : conversions" aria-valuemin="0" aria-valuemax="${CONV_SERIES}" aria-valuenow="${n}"><i style="width:${n / CONV_SERIES * 100}%"></i></div><span class="muted">${n} / ${CONV_SERIES}</span></div>`}
      <ol class="vpals" aria-label="Paliers">${pals}</ol>
      <a class="btn" href="#/conv/${s.p}" aria-label="Commencer : Atelier de conversions">Commencer</a>
    </section>`;
}

/* ---------- Question ---------- */
function viewConvRun(pArg) {
  convStop();
  const t = String(pArg === undefined || pArg === null ? '' : pArg), p = /^\d$/.test(t) ? Number(t) : 0;
  if (p < 1 || p > CONV_LIVEP) { location.replace('#/conv'); return; } // palier hors 1..CONV_LIVEP (ou mal écrit) : retour au hub
  convStart(p, { n: 0, good: 0 });
}

/* tire un énoncé du palier p, jamais deux fois de suite le même (le repli déterministe, qui peut se répéter, est toléré) */
const convKey = ex => ex.family + '|' + ex.from.value + '|' + ex.from.unit + '|' + ex.to.unit;
function convNextEx(p) {
  let ex = genConv(p);
  for (let i = 0; i < 20 && convKey(ex) === convPrevKey; i++) ex = genConv(p);
  convPrevKey = convKey(ex);
  return ex;
}

function convStart(pinned, carry, focus) {
  convStop();
  const st0 = convState(), p = pinned, series = p === st0.p, free = p > st0.p; // série seulement au palier courant ; au-dessus : essai libre ; en dessous (ou sauvegarde plus récente) : rejeu
  const ex = convNextEx(p), run = createConvRun(ex), n = ex.cols;
  const inst = { p, pinned, series, free, ex, run, finished: false, msg: '', hidden: new Set(), sides: [], commaAt: -1, explain: '', root: null, tg: Date.now(), focusCol: null, n: carry.n, good: carry.good, carry: null, isSeries: series, phase: 'place' };
  const chip = series ? 'Question ' + (st0.r.length + 1) + ' / ' + CONV_SERIES : free ? 'Essai libre · ' + ((st0.t && st0.t.p === p ? st0.t.r.length : 0) + 1) + ' / ' + CONV_SERIES : 'Rejeu · ' + (carry.n + 1) + ' / ' + CONV_SERIES;
  const dk = d => `<button type="button" class="key" data-k="${d}">${d}</button>`; // pavé à 4 colonnes (3.46.2) : 1 2 3 ⌫ / 4 5 6 , / 7 8 9 Terminé (2 rangées) / 0 ; l'ordre du DOM suit l'ordre de lecture
  const keys = dk(1) + dk(2) + dk(3) + '<button type="button" class="key back ghost" data-k="back" aria-label="Effacer">⌫</button>' + dk(4) + dk(5) + dk(6) + '<button type="button" class="key comma" data-k="," aria-label="Virgule" disabled>,</button>'
    + dk(7) + dk(8) + dk(9) + '<button type="button" class="key ok" data-k="ok" disabled>Terminé</button>' + dk(0).replace('class="key"', 'class="key zero"');
  $app.innerHTML = `
    <div class="atelier-run conv-run" id="vrun">
      <div class="qtop"><button type="button" class="ghost quit" aria-label="Quitter" data-quit="#/conv" data-msg="Quitter ? Cet exercice ne sera pas compté.">✕</button><h1 class="atl-title">Conversions · palier ${p}</h1><span class="chip atl-series">${esc(chip)}</span></div>
      <div class="sr" id="vlive" role="status" aria-live="polite"></div>
      <p class="stmt" id="vprompt" tabindex="-1">Convertis : <b>${esc(convNum(ex.from.value))} ${esc(ex.from.unit)} = ? ${esc(ex.to.unit)}</b></p>
      <p class="muted vstep" id="vstep"></p>
      <div class="vtabwrap" id="vtabwrap"><div class="vtab" id="vtab" role="group" aria-label="${esc('Tableau de conversion, ' + n + ' colonnes : ' + run.layout.cols.map(convColName).join(', '))}" style="--n:${n}"></div><div class="vread" id="vread" hidden></div></div>
      <div class="padwrap" id="vpadwrap"><div id="vmsg" class="cmsg" role="status" aria-live="polite"></div><div class="vfronts" id="vfronts" role="group" aria-label="Position de la virgule du résultat" hidden></div><div class="pad vpad" role="group" aria-label="Pavé numérique">${keys}</div></div>
    </div>`;
  inst.root = document.getElementById('vrun');
  convCur = inst;
  if (location.hash !== '#/conv/' + p) { try { history.replaceState(null, '', '#/conv/' + p); } catch (e) { /* facultatif */ } } // « Continuer au palier N » : l'adresse suit le palier joué (sans hashchange)
  const $ = s => inst.root.querySelector(s);
  const live = () => convCur === inst && !inst.finished;
  const two = run.layout.cols.some(c => !!c.sub); // aires et volumes (en-tête à deux niveaux)
  const phaseOf = () => { const a = run.active(); return run.done() ? 'done' : a ? a.kind : ''; };
  const fresh = () => !window.REVIZIO_NOGUARD && Date.now() - inst.tg < 450; // anti double-tap : un contrôle qui vient d'apparaître ne répond qu'après 0,45 s

  /* ---- affichage ---- */
  const paint = refocus => {
    if (convCur !== inst) return;
    const act = run.active(), ph = phaseOf();
    if (act && act.kind === 'read') inst.sides[Number(act.id.slice(1))] = act.side;
    if (inst.commaAt < 0 && ['ok', 'revealed'].includes(run.state('comma').status)) inst.commaAt = act && act.kind === 'read' ? Number(act.id.slice(1)) : 0; // rang de la virgule posée : le nombre de chiffres lus à cet instant (la case en attente porte ce rang)
    $('#vtab').innerHTML = convTableHtml(run, inst);
    const rd = $('#vread'); rd.hidden = ph !== 'read' && ph !== 'done'; rd.innerHTML = ph === 'read' || ph === 'done' ? convReadHtml(run, inst) : '';
    const fr = $('#vfronts'); fr.hidden = ph !== 'frontier'; fr.innerHTML = ph === 'frontier' ? convFrontHtml(run) : ''; if (act && act.kind === 'frontier') fr.style.setProperty('--k', (run.layout.cols.some(c => !!c.sub) ? convFrontColsTwo : convFrontCols)(act.slots));
    const pad = $('.vpad'); if (pad) { pad.hidden = ph === 'frontier'; const ok = pad.querySelector('.key.ok'); if (ok) ok.disabled = ph !== 'read'; const cm = pad.querySelector('.key.comma'); if (cm) cm.disabled = ph !== 'read'; }
    const st = $('#vstep'); if (st) st.textContent = CONV_STEP[ph] || '';
    const mg = $('#vmsg'); if (mg) mg.textContent = inst.msg;
    if (ph !== inst.phase) { inst.phase = ph; inst.tg = Date.now(); const lv = $('#vlive'); if (lv && CONV_STEP[ph]) lv.textContent = CONV_STEP[ph]; } // nouveaux contrôles : garde anti double-tap, étape annoncée
    if (refocus && ph !== 'done') { // focus après chaque case
      let el = ph === 'frontier' ? $('.vfront:not(.ko)') : $('.vcell.active');
      if (ph === 'frontier' && inst.focusCol !== null) { const cs = [...inst.root.querySelectorAll('#vtab .vcol')], n = cs.length; for (let k = 1; k <= n; k++) { const x = cs[(inst.focusCol + k) % n]; if (x && !x.classList.contains('fko')) { el = x; break; } } } // colonne touchée à tort : le focus passe à la colonne suivante non essayée
      if (el && el.focus) el.focus({ preventScroll: true });
    }
    if ((ph === 'read' && inst.msg) || (two && (ph === 'read' || ph === 'place'))) { // message long (révélation + explication) : « Terminé » ne doit pas rester sous le bord de l'écran ; aires et volumes : en-tête à trois rangées, le pavé descend (aussi pendant le placement, qui demande les 0 du bas du pavé)
      const ok = $('.key.ok'), r = ok && ok.getBoundingClientRect ? ok.getBoundingClientRect() : null;
      if (r && r.height && r.bottom > window.innerHeight && window.scrollBy) {
        let dy = Math.ceil(r.bottom - window.innerHeight) + 8;
        if (two) { const pr = $('#vprompt'), bar = document.querySelector('.topbar'), pt = pr && pr.getBoundingClientRect ? pr.getBoundingClientRect().top : 0, bb = bar && bar.getBoundingClientRect ? bar.getBoundingClientRect().bottom : 0; dy = Math.max(0, Math.min(dy, Math.floor(pt - bb - 4))); } // aires et volumes : l'énoncé reste sous la barre du haut
        if (dy > 0) { try { window.scrollBy(0, dy); } catch (e) { /* facultatif */ } }
      }
    }
  };

  /* ---- fin d'exercice : un seul convFinish ---- */
  const end = () => {
    inst.finished = true; if (convOff) convOff();
    const res = run.result(), before = convState(), isSeries = p === before.p, isFree = p > before.p;
    let fin;
    try { fin = convFinish(p, res.ok); } catch (e) { toast('Cet exercice ne peut plus être enregistré.'); location.hash = '#/conv'; return; }
    const after = convState(), good = before.r.reduce((a, b) => a + b, 0) + (res.ok ? 1 : 0), cnt = inst.n + 1, localGood = inst.good + (res.ok ? 1 : 0);
    const tried = isFree && !isSeries; // essai libre : sa série (t, mémorisée) se termine comme une série ; un rejeu se termine après CONV_SERIES exercices locaux
    const recap = isSeries || tried ? fin.series !== 'continue' : cnt >= CONV_SERIES;
    const trialGood = (before.t && before.t.p === p ? before.t.r.reduce((a, b) => a + b, 0) : 0) + (res.ok ? 1 : 0); // réussis dans la série d'essai libre
    let note = isSeries ? 'Série : ' + fin.r.length + ' / ' + CONV_SERIES : isFree ? 'Essai libre du palier ' + p + ' : ' + fin.t.length + ' / ' + CONV_SERIES + '.' : 'Rejeu du palier ' + p + ' : ta série en cours n’est pas modifiée.';
    let title = '';
    if (recap) {
      if (isSeries) {
        title = fin.series === 'passed' && after.p > p ? 'Série réussie : ' + good + ' sur ' + CONV_SERIES + '. Palier ' + after.p + ' débloqué !'
          : fin.series === 'passed' ? 'Série réussie : ' + good + ' sur ' + CONV_SERIES + '. Palier ' + p + ' validé !' // palier plafond du lot : jamais « palier suivant »
          : 'Série terminée : ' + good + ' sur ' + CONV_SERIES + ' (il en faut ' + CONV_PASS + ' pour passer). On recommence ce palier.';
        note = '';
      } else if (tried) {
        title = fin.series === 'passed' && after.p > p ? 'Essai libre réussi : ' + trialGood + ' sur ' + CONV_SERIES + '. Palier ' + p + ' validé ! Palier ' + after.p + ' débloqué.'
          : fin.series === 'passed' ? 'Essai libre réussi : ' + trialGood + ' sur ' + CONV_SERIES + '. Palier ' + p + ' validé !' // palier plafond du lot : jamais « palier suivant »
          : 'Série d’essai libre terminée : ' + trialGood + ' sur ' + CONV_SERIES + ', il en faut ' + CONV_PASS + ' ; ta progression n’est pas modifiée.';
        note = '';
      } else title = 'Rejeu terminé : ' + localGood + ' sur ' + CONV_SERIES + ' réussies du premier coup.';
    }
    const L = run.layout, where = id => id === 'frontier' ? 'la virgule du résultat' : id === 'comma' ? 'la virgule de la lecture' : id === 'finish' ? 'le bouton Terminé' : /^r\d+$/.test(id) ? 'chiffre ' + (Number(id.slice(1)) + 1) + ' du résultat' : (() => { const c = L.place.find(x => x.id === id); return c ? 'colonne ' + convColName(L.cols[c.col]) : ''; })();
    const groups = {}; res.errors.forEach(e => { (groups[e.code] || (groups[e.code] = [])).push(where(e.cellId)); });
    const errs = Object.keys(groups).map(code => `<li>${esc(CONV_MSG[code] || CONV_MSG.generic)} <span class="muted">${esc([...new Set(groups[code].filter(Boolean))].join(' ; '))}</span></li>`).join('');
    const answer = run.answer(), eq = convNum(ex.from.value) + ' ' + ex.from.unit + ' = ' + convNum(answer) + ' ' + ex.to.unit;
    const sum = document.createElement('section');
    sum.id = recap ? 'vrecap' : 'vsum'; sum.className = 'card csum'; sum.setAttribute('role', 'region'); sum.setAttribute('aria-label', recap ? 'Récapitulatif de la série' : 'Récapitulatif de l’exercice'); sum.dataset.result = res.ok ? 'ok' : 'ko'; sum.tabIndex = -1;
    sum.innerHTML = `<div class="csum-head"><span aria-hidden="true">${mascot(res.ok ? 'fete' : 'content', 64, { decorative: true })}</span><div><h2>${res.ok ? 'Exercice réussi !' : 'Exercice terminé'}</h2><p class="muted">${res.ok ? esc(mascotLine('bravo')) : 'Chaque erreur repérée t’aide à progresser.'}</p></div></div>
      <p>Résultat : <b>${esc(eq)}</b>${res.ok ? ` <span class="chip">+${XP_GAIN.quizOk} XP</span>` : ''}</p>
      ${errs ? `<h3>Ce qu’on a repéré</h3><ul class="errs">${errs}</ul>` : ''}
      ${inst.explain ? `<p class="gexp"><b>À retenir :</b> ${esc(inst.explain)}</p>` : ''}
      <p class="series"><b>${esc(recap && (isSeries || tried) ? title : note)}</b></p>${recap && !isSeries && !tried ? `<p class="series">${esc(title)}</p>` : ''}
      <div class="row">${recap ? `<button type="button" class="btn" id="vagain">${(isSeries || tried) && fin.series === 'passed' && after.p > p ? 'Continuer au palier ' + after.p : 'Rejouer'}</button>` : '<button type="button" class="btn" id="vnext">Un autre</button>'}<a class="btn ghost" href="#/conv">Retour à l’Atelier</a></div>`;
    inst.msg = ''; inst.tg = Date.now(); paint();
    const padwrap = $('#vpadwrap'); if (padwrap) padwrap.replaceWith(sum);
    const quit = $('.quit'); if (quit) quit.hidden = true;
    inst.carry = { n: recap ? 0 : cnt, good: recap ? 0 : localGood }; inst.isSeries = isSeries || (tried && fin.series === 'passed'); // « Rejouer » après un essai libre réussi : palier courant (le palier d'essai est débloqué)
    if (res.ok) sfx('good');
    if (fin.series === 'passed' && (isSeries || tried)) confetti(inst.root);
    const lv = $('#vlive'); if (lv) lv.textContent = (res.ok ? 'Exercice réussi !' : 'Exercice terminé.') + ' Résultat : ' + eq + '.' + (res.ok ? '' : ' ' + Object.keys(groups).length + ' type(s) d’erreur repéré(s).');
    if (sum.focus) sum.focus({ preventScroll: true });
    if (sum.scrollIntoView) { try { sum.scrollIntoView({ block: 'nearest' }); } catch (e) { /* facultatif */ } }
  };

  /* ---- actions ---- */
  const announce = (r, again, revealedWord) => {
    inst.msg = r.status === 'wrong' ? r.msg + ' ' + again : r.status === 'revealed' ? r.msg + ' ' + revealedWord + ' ' + r.explain : '';
    if (r.status === 'revealed') inst.explain = r.explain;
  };
  const press = d => {
    if (!live() || !/^\d$/.test(String(d))) return;
    d = String(d);
    const a = run.active(); if (!a || a.kind === 'frontier') return; // chiffre pendant le choix de la virgule : ignoré
    const s = run.state(a.id), cs = run.state('comma');
    if (s.status === 'wrong' && s.value === d) { inst.msg = 'Tu as déjà essayé ce chiffre : change-le avant de continuer.'; paint(true); return; } // une touche répétée ne brûle pas l'essai
    if (a.kind === 'read' && cs.status === 'wrong' && cs.value === d) { inst.msg = 'Tu as déjà essayé ce chiffre : pose d’abord la virgule.'; paint(true); return; } // même garde pour le chiffre tapé quand la virgule était due
    const r = run.type(d);
    if (r.status === 'ignored') return;
    inst.hidden.delete(a.id);
    if (r.status === 'refused') { inst.msg = r.msg; paint(true); return; }
    announce(r, 'Essaie encore.', r.cell && r.cell.id === 'comma' ? 'La virgule est posée pour toi, on continue.' : 'La bonne valeur est affichée, on continue.');
    paint(true);
    if (r.status === 'revealed' && r.cell && r.cell.id === 'comma') { const lv = $('#vlive'); if (lv) lv.textContent = 'Virgule posée pour toi.'; }
  };
  const pressComma = () => { // 3.46.2 : la virgule de lecture se pose à la main, pendant « Lire » seulement
    if (!live()) return;
    const a = run.active(); if (!a || a.kind !== 'read') return;
    const s = run.state(a.id);
    if (s.status === 'wrong' && s.value === ',') { inst.msg = 'Tu as déjà essayé la virgule ici : change-la avant de continuer.'; paint(true); return; } // une touche répétée ne brûle pas l'essai
    const r = run.typeComma();
    if (r.status === 'ignored') return;
    inst.hidden.delete(a.id);
    if (r.status === 'refused') { inst.msg = r.msg; paint(true); return; }
    announce(r, 'Essaie encore.', 'La bonne valeur est affichée, on continue.');
    paint(true);
    if (r.status === 'ok') { const lv = $('#vlive'); if (lv) lv.textContent = 'Virgule posée. Lis maintenant les chiffres après la virgule.'; }
    else if (r.status === 'revealed') { const lv = $('#vlive'); if (lv) lv.textContent = 'Virgule corrigée.'; }
  };
  const chooseFront = (i, col) => {
    if (!live()) return;
    inst.focusCol = Number.isInteger(col) ? col : null; // le focus reste dans les colonnes si l'élève a touché une colonne
    const a = run.active(); if (!a || a.kind !== 'frontier' || !Number.isInteger(i) || i < 0 || i >= a.slots) return;
    const s = run.state('frontier');
    if (s.status === 'wrong' && s.value === String(i)) { inst.msg = 'Tu as déjà essayé cette position : choisis-en une autre.'; paint(true); return; }
    const r = run.typeFrontier(i);
    if (r.status === 'ignored') return;
    announce(r, 'Essaie encore.', 'La bonne position est affichée, on continue.');
    paint(true);
  };
  const chooseCol = c => { // la virgule va à droite de la colonne c : c'est la frontière c + 1 (même essai, même diagnostic)
    if (!live()) return;
    const a = run.active(); if (!a || a.kind !== 'frontier' || !Number.isInteger(c) || c < 0 || c >= run.layout.cols.length) return;
    chooseFront(c + 1, c);
  };
  const finishRead = () => {
    if (!live()) return;
    const a = run.active(); if (!a || a.kind !== 'read') return;
    const r = run.finish();
    if (r.status === 'ignored') return;
    if (r.status === 'refused') { inst.msg = r.msg; paint(true); return; }
    end();
  };
  const erase = () => {
    if (!live()) return;
    const a = run.active(); if (!a || a.kind === 'frontier') return;
    if (run.state(a.id).status === 'wrong') inst.hidden.add(a.id); // seule la saisie fausse s'efface ; l'essai déjà fait reste compté
    inst.msg = ''; paint(true);
  };

  inst.root.addEventListener('click', e => {
    if (convCur !== inst) return; // exercice périmé (déjà quitté ou remplacé)
    const hd = e.target && e.target.closest ? e.target.closest('#vtab .vh, #vtab .vs, #vtab .vc') : null; // en-tête touché : data-col n'existe que pendant l'étape 2
    if (hd && inst.root.contains(hd) && hd.hasAttribute('data-col')) {
      if (!live() || fresh()) return;
      let c = Number(hd.dataset.col);
      if (hd.classList.contains('vg')) { // unité de deux ou trois sous-colonnes : la sous-colonne est celle sous le doigt
        const r = hd.getBoundingClientRect ? hd.getBoundingClientRect() : null, k = Number((/\bg(\d)\b/.exec(hd.className) || [])[1]) || 1;
        if (!r || !(r.width > 0) || typeof e.clientX !== 'number') return;
        c += Math.max(0, Math.min(k - 1, Math.floor((e.clientX - r.left) / r.width * k)));
      }
      chooseCol(c); return;
    }
    const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !inst.root.contains(b) || b.disabled) return;
    if (b.id === 'vnext' || b.id === 'vagain') {
      if (!inst.finished || fresh()) return;
      if (b.id === 'vnext') convStart(p, inst.carry, true);
      else convStart(inst.isSeries ? convShown().p : p, { n: 0, good: 0 }, true);
      return;
    }
    if (!live() || fresh()) return;
    if (b.classList.contains('key')) { const k = b.dataset.k; if (k === 'back') erase(); else if (k === 'ok') finishRead(); else if (k === ',') pressComma(); else press(k); }
    else if (b.classList.contains('vfront')) chooseFront(Number(b.dataset.i));
    else if (b.classList.contains('vcol')) chooseCol(Number(b.dataset.col));
  });
  const onKey = e => {
    if (convCur !== inst || !inst.root.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (inst.finished || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('chest-open')) return;
    const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    const k = e.key;
    if (/^\d$/.test(k)) { e.preventDefault(); if (!e.repeat) press(k); return; }
    if (k === ',' || k === '.') { e.preventDefault(); if (!e.repeat) pressComma(); return; }
    if (k === 'Backspace') { e.preventDefault(); if (!e.repeat) erase(); return; }
    const grp = t && t.classList ? (t.classList.contains('vfront') ? '.vfront' : t.classList.contains('vcol') ? '.vcol' : '') : '';
    if (grp && /^Arrow(Left|Right|Up|Down)$/.test(k)) { // flèches : d'une frontière à l'autre, ou d'une colonne à l'autre
      e.preventDefault();
      const all = [...inst.root.querySelectorAll(grp)], i = all.indexOf(t), j = Math.max(0, Math.min(all.length - 1, i + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1)));
      if (all[j] && all[j].focus) all[j].focus({ preventScroll: true });
      return;
    }
    /* Entrée garde le clic natif de l'élément focalisé (en-tête, frontière, Terminé, lien) : elle ne termine jamais la lecture toute seule, « Terminé » est un bouton explicite */
  };
  document.addEventListener('keydown', onKey);
  convOff = () => document.removeEventListener('keydown', onKey);
  paint(false);
  const lv = $('#vlive'); if (lv) lv.textContent = CONV_STEP.place;
  if (focus) { const f = $('#vprompt'); if (f && f.focus) f.focus({ preventScroll: true }); } // nouvel exercice : la consigne est lue, puis Tab mène aux contrôles
}
