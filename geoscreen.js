/* Révizio — Atelier de géométrie : écrans (hub des paliers, question, récapitulatif).
   Dépend de geo.js (genQ, checkQ, geoState, geoFinish, GEO_LIVE, GEO_SERIES, GEO_PASS, GEO_PALIERS), de geofig.js (figSvg, figTouch, FIG_W, figCmp) et de core.js.
   Règles d'écran :
   - aucun champ éditable (le clavier du téléphone ne s'ouvre jamais) : tout est <button> ou toucher sur la figure ; le mode `number` (bis) a un seul
     « champ » (un bouton, suffixe °), rempli au pavé, au clavier physique ou par collage filtré ;
   - la bonne réponse, l'explication et la solution ne sont écrites qu'à la fin de la question (après le second échec ou une bonne réponse) ;
   - le toucher est écouté sur le SVG et converti par figTouch (jamais e.target) ; un toucher qui ne désigne rien (`miss`) donne un retour visible
     sans consommer d'essai ; une saisie hors repère (`out-of-range`) est une faute de saisie, pas un essai ;
   - une question terminée = un seul appel à geoFinish ; quitter en cours de question ne compte pas ; l'écouteur clavier est retiré à la fin
     de la question et à la sortie de l'écran. */
'use strict';

const GEO_NAMES = { pts: 'Placer un point', dds: 'Droite, demi-droite, segment', par: 'Parallèles, perpendiculaires, sécantes', bis: 'Bissectrice', pla: 'Placer un point sur une droite' };
const GEO_RUN_NAME = { pts: GEO_NAMES.pts, dds: GEO_NAMES.dds, par: 'Parallèles', bis: GEO_NAMES.bis, pla: 'Point sur une droite' }; // titre de la question : court (« Parallèles et perpendiculaires · palier 2 » passait sur 3 lignes à 390 px ; le nom complet reste sur le hub)
const GEO_SHORT = { pts: 'Points', dds: 'Droites', par: 'Parallèles', bis: 'Bissectrice', pla: 'Sur une droite' };
const GEO_ICO = { pts: '📍', dds: '📏', par: '🛤️', bis: '✂️', pla: '🎯' };
const GEO_PAL = {
  pts: ['Placer un point sur un quadrillage', 'Lire et placer sur un repère de 0 à 10', 'Repère à quatre quadrants', 'Pièges : axes, inversions, points proches'],
  dds: ['Reconnaître droite, demi-droite, segment', 'Donner la notation de l’objet', 'Demi-droites : origine et appartenance', 'Figure chargée : toucher la bonne demi-droite'],
  par: ['Droites horizontales et verticales : parallèle ou perpendiculaire', 'Droites obliques : repérer la parallèle et la perpendiculaire', 'Intersections : point, position relative, droites qui se coupent', 'Raisonner avec les codages ; droites concourantes'],
  bis: ['Reconnaître la bissectrice grâce au codage', 'Trouver la bissectrice avec les mesures', 'Calculer la moitié d’un angle', 'Réciproque et pièges : angle droit, angle obtus'],
  pla: ['Sur le segment [AB] ou hors de lui : touche le bon repère', 'Demi-droites : sur, hors de, extrémités comprises ou non', 'Milieu d’un segment : le repère à égale distance', 'Deux contraintes à la fois sur une même droite']
};
/* messages d'écran propres à un atelier */
const GEO_SELF = { par: ['droite', 'Choisir une droite', 'Droite précédente', 'Droite suivante', '◀ Droite', 'Droite ▶', 'Choisis d’abord une droite.', 'Rien n’est touché : touche une droite, au plus près de son tracé.'],
  bis: ['demi-droite', 'Choisir une demi-droite', 'Demi-droite précédente', 'Demi-droite suivante', '◀ Demi-droite', 'Demi-droite ▶', 'Choisis d’abord une demi-droite.', 'Rien n’est touché : touche une demi-droite de l’angle, au plus près de son tracé.'],
  pla: ['repère', 'Choisir un repère', 'Repère précédent', 'Repère suivant', '◀ Repère', 'Repère ▶', 'Choisis d’abord un repère.', 'Rien n’est touché : touche un repère de la droite, plus près de lui que de son voisin (ou avance avec ◀ et ▶).'] };
/* « Tu as recopié un nombre de l'énoncé » : faux quand l'énoncé n'a aucun chiffre (OC bissectrice d'un angle droit : 90 est l'angle droit lui-même) */
const GEO_NUM_NOPROMPT = 'Tu as redonné la mesure de l’angle droit en entier : on te demande l’angle AOC. Relis la question et ce que fait la bissectrice.';
const GEO_MARK = { ko: '✗', ok: '✓' };
const GEO_ARROWS = { left: ['◀', 'Viseur d’un cran vers la gauche'], down: ['▼', 'Viseur d’un cran vers le bas'], up: ['▲', 'Viseur d’un cran vers le haut'], right: ['▶', 'Viseur d’un cran vers la droite'] };
const GEO_MOVE = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };
const GEO_KEYMOVE = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

/* lecture à voix haute d'une notation de choix : « [AB) » → « demi-droite d'origine A passant par B » */
function geoSpeak(label) {
  let m = /^\[([A-Z])([A-Z])\)$/.exec(label); if (m) return label + ', demi-droite d’origine ' + m[1] + ' passant par ' + m[2];
  m = /^\(([A-Z])([A-Z])\)$/.exec(label); if (m) return label + ', droite ' + m[1] + m[2];
  m = /^\[([A-Z])([A-Z])\]$/.exec(label); if (m) return label + ', segment ' + m[1] + m[2];
  return label;
}
/* par et bis : libellé de choix en mots (« sécantes, non perpendiculaires ») en corps de texte courant ; pts et dds (notations [AB) (AB) [AB], lettres, « Droite ») gardent les gros caractères aérés du lot 1 */
const geoWordy = label => label.length > 3 && !/^[\[(][A-Z]{2}[\])]$/.test(label);
/* « −3 » ou « 12 » → entier ; sinon null */
const geoParse = s => { const t = String(s).replace('−', '-'); return /^-?\d{1,2}$/.test(t) ? Number(t) : null; };

/* ---------- Etat de l'écran ---------- */
let geoCur = null, geoOff = null;
const geoCurrent = () => geoCur ? { fam: geoCur.fam, p: geoCur.p, pinned: geoCur.pinned, series: geoCur.series, q: geoCur.q, tries: geoCur.tries, finished: geoCur.finished,
  cursor: geoCur.cursor ? { x: geoCur.cursor.x, y: geoCur.cursor.y } : null, sel: geoCur.sel.slice(), n: geoCur.n } : null;
function geoStop() { const f = geoOff; geoOff = null; geoCur = null; if (f) f(); }
window.addEventListener('hashchange', geoStop); // quitter l'écran (changement de route) : écouteur clavier retiré, rien n'est enregistré

/* Sous-titre de la tuile d'accueil : « Commence ici » tant qu'aucun des 5 ateliers n'est commencé ; sinon « Prochain : <atelier le moins avancé> P<n> »
   (même format « Nom Pn » que la tuile du calcul ; un atelier jamais commencé est au palier 1 ; ex æquo : le premier dans l'ordre du hub ;
   un atelier maîtrisé n'est jamais le prochain) ; tout maîtrisé : « Maîtrisé ✔ ». */
function geoTileSub() {
  let started = false, best = null;
  for (const f of GEO_LIVE) {
    let c; try { c = geoState(f); } catch (e) { c = null; }
    if (c && (c.p > 1 || c.done > 0 || c.r.length || c.mastered)) started = true;
    if (c && c.mastered) continue;
    const p = c ? c.p : 1;
    if (!best || p < best.p) best = { f, p };
  }
  return !started ? 'Commence ici' : !best ? 'Maîtrisé ✔' : 'Prochain : ' + GEO_SHORT[best.f] + ' P' + best.p;
}

/* ---------- Hub ---------- */
function viewGeo() {
  geoStop();
  const card = fam => {
    const st = geoState(fam), n = Math.min(st.r.length, GEO_SERIES);
    const pals = [1, 2, 3, 4].map(i => {
      const valid = i < st.p || (i === GEO_PALIERS && st.mastered), free = i > st.p; // au-dessus du palier débloqué : essai libre (jouable ; une série d'essai réussie débloque ce palier)
      const lab = 'P' + i + (valid ? ' Maîtrisé ✔' : '') + ', ' + (free ? 'essayer le palier ' + i + ' (pas encore débloqué : essai libre, réussis ' + GEO_PASS + ' questions sur ' + GEO_SERIES + ' du premier coup pour le débloquer) : ' : 'rejouer le palier ' + i + ' : ') + GEO_PAL[fam][i - 1]; // commence par le texte visible (WCAG 2.5.3)
      return `<li><a class="pl${valid ? ' done' : ''}${i === st.p ? ' now' : ''}${free ? ' free' : ''}" href="#/geo/${fam}/${i}" aria-label="${esc(lab)}">P${i}${valid ? ' <span class="md">Maîtrisé ✔</span>' : ''}</a></li>`;
    }).join('');
    return `<section class="card atelier-op geo-card" data-fam="${fam}" aria-label="${esc(GEO_NAMES[fam])}">
      <div class="row between"><b class="opname"><span aria-hidden="true">${GEO_ICO[fam]}</span> ${esc(GEO_NAMES[fam])}</b><span class="chip">${st.mastered ? 'Maîtrisé ✔' : 'Palier ' + st.p + ' sur ' + GEO_PALIERS}</span></div>
      <p class="pdesc muted">${esc(GEO_PAL[fam][st.p - 1])}</p>
      <div class="serie"><div class="qbar" role="progressbar" aria-label="${esc('Série en cours : ' + GEO_NAMES[fam])}" aria-valuemin="0" aria-valuemax="${GEO_SERIES}" aria-valuenow="${n}"><i style="width:${n / GEO_SERIES * 100}%"></i></div><span class="muted">${n} / ${GEO_SERIES}</span></div>
      <ol class="pals" aria-label="Paliers">${pals}</ol>
      <a class="btn" href="#/geo/${fam}" aria-label="${esc('Commencer : ' + GEO_NAMES[fam])}">Commencer</a>
    </section>`;
  };
  $app.innerHTML = `
    <h1>Atelier de géométrie</h1>
    <div class="atl-intro"><span class="empty-art" aria-hidden="true">${mascot('content', 64, { decorative: true })}</span><p class="muted">Place des points, reconnais des droites, des demi-droites et des segments, trouve des parallèles et des perpendiculaires, partage des angles en deux, place un point sur une droite. Réussis ${GEO_PASS} questions sur ${GEO_SERIES} du premier coup pour passer au palier suivant.</p></div>
    ${GEO_LIVE.map(card).join('')}`;
}

/* ---------- Question ---------- */
function viewGeoRun(fam, pArg) {
  geoStop();
  const pinned = pArg === undefined || pArg === null ? undefined : Number(pArg);
  if (!GEO_LIVE.includes(fam) || (pinned !== undefined && (!Number.isInteger(pinned) || pinned < 1 || pinned > GEO_PALIERS))) { location.replace('#/geo'); return; } // famille ou palier inconnu : retour au hub
  geoStart(fam, pinned, { n: 0, good: 0 });
}

function geoStart(fam, pinned, carry, focus) {
  geoStop();
  const st0 = geoState(fam), p = pinned !== undefined ? pinned : st0.p, series = pinned === undefined || p === st0.p, free = p > st0.p; // free : seulement pour le libellé de la pastille
  const q = genQ(fam, p, undefined, carry.key), mode = q.mode; // carry.key : clé de la question précédente (pla ne la répète pas ; les autres familles l'ignorent)
  const inst = { fam, p, pinned, series, q, tries: 0, finished: false, cursor: null, sel: [], field: 'x', ent: { x: '', y: '', n: '' }, t0: Date.now(),
    tried: new Set(), wrong: new Set(), revealed: false, msg: '', root: null, n: carry.n, good: carry.good };
  const order = mode === 'choose' ? (window.REVIZIO_NOSHUFFLE ? q.choices.slice() : shuffle(q.choices)) : [];
  const objIds = (q.fig.cands ? q.fig.cands : q.fig.angles ? q.fig.angles[0].rays : q.fig.objs).map(o => o.id).sort(figCmp); // pla : les repères, dans l'ordre de la droite (m0, m1…) // bis : les objets sont les demi-droites de l'angle
  const chip = series ? 'Question ' + (st0.r.length + 1) + ' / ' + GEO_SERIES : free ? 'Essai libre · ' + ((st0.t && st0.t.p === p ? st0.t.r.length : 0) + 1) + ' / ' + GEO_SERIES : 'Rejeu · ' + (carry.n + 1) + ' / ' + GEO_SERIES;
  const key = (k, txt, extra) => `<button type="button" class="key gkey${extra ? ' ' + extra : ''}" data-k="${k}"${k === 'minus' ? ' aria-label="Signe moins"' : k === 'back' ? ' aria-label="Effacer"' : ''}>${txt}</button>`;
  const fldNum = () => `<button type="button" class="gfld gnum-fld" data-f="n" aria-label="Mesure en degrés, vide"><span class="v"></span><span class="sfx" aria-hidden="true">°</span></button>`;
  const fld = (f, lab, name) => `<button type="button" class="gfld" data-f="${f}" aria-pressed="false" aria-label="${esc(name)}"><span class="lab" aria-hidden="true">${lab}</span><span class="v"></span></button>`;
  const SELF = GEO_SELF[fam] || ['trait', 'Choisir un trait', 'Trait précédent', 'Trait suivant', '◀ Trait', 'Trait ▶', 'Choisis d’abord un trait.', 'Rien n’est touché : touche un trait de la figure, au plus près de son tracé.'];
  let ctl = '';
  if (mode === 'tap-point') {
    ctl = `<div class="gcur" id="gcur"></div><div class="gdpad" role="group" aria-label="Déplacer le viseur">${['left', 'down', 'up', 'right'].map(d => `<button type="button" class="garrow" data-d="${d}" aria-label="${GEO_ARROWS[d][1]}"><span aria-hidden="true">${GEO_ARROWS[d][0]}</span></button>`).join('')}</div>`;
  } else if (mode === 'pair') {
    const keys = '123456789'.split('').map(d => key(d, d)).join('') + key('minus', '−', 'sign') + key('0', '0') + key('back', '⌫', 'back ghost');
    ctl = `<div class="gflds" role="group" aria-label="Coordonnées du point"><span class="gsep" aria-hidden="true">(</span>${fld('x', 'x', 'Abscisse')}<span class="gsep" aria-hidden="true">;</span>${fld('y', 'y', 'Ordonnée')}<span class="gsep" aria-hidden="true">)</span></div>
      <div class="pad gpad" role="group" aria-label="Pavé numérique">${keys}</div>`;
  } else if (mode === 'number') {
    const keys = '1234567890'.split('').map(d => key(d, d)).join('') + key('back', '⌫', 'back ghost');
    ctl = `<div class="gflds gnum" role="group" aria-label="Mesure de l’angle">${fldNum()}</div>
      <div class="pad gpad" role="group" aria-label="Pavé numérique">${keys}</div>`;
  } else if (mode === 'choose') {
    ctl = `<div class="gchoices" role="group" aria-label="Réponses possibles">${order.map(c => `<button type="button" class="gchoice${(fam === 'par' || fam === 'bis') && geoWordy(c.label) ? ' gtxt' : ''}" data-id="${esc(c.id)}" aria-label="${esc(geoSpeak(c.label))}"><span class="gl">${esc(c.label)}</span><span class="mk" aria-hidden="true"></span></button>`).join('')}</div>`;
  } else if (mode === 'tap-object' || mode === 'tap-mark') {
    ctl = `<div class="gobjs" role="group" aria-label="${esc(SELF[1])}"><button type="button" class="gobjnav gbtn ghost" data-d="-1" aria-label="${esc(SELF[2])}">${esc(SELF[4])}</button><button type="button" class="gobjnav gbtn ghost" data-d="1" aria-label="${esc(SELF[3])}">${esc(SELF[5])}</button></div>`;
  }
  $app.innerHTML = `
    <div class="atelier-run geo-run" id="grun">
      <div class="qtop"><button type="button" class="ghost quit" aria-label="Quitter" data-quit="#/geo" data-msg="Quitter ? Cette question ne sera pas comptée.">✕</button><h1 class="atl-title">${esc(GEO_RUN_NAME[fam])} · palier ${p}</h1><span class="chip atl-series">${esc(chip)}</span></div>
      <div class="sr" id="glive" role="status" aria-live="polite"></div>
      <p class="stmt" id="gprompt" tabindex="-1">${esc(q.prompt)}</p>
      <div class="gfigwrap" id="gfigwrap"></div>
      <div class="padwrap gpadwrap${mode === 'number' ? ' gnumwrap' : ''}" id="gpadwrap"><div id="gmsg" class="cmsg" role="status" aria-live="polite"></div>${ctl}${mode === 'choose' ? '' : '<button type="button" class="btn gbtn" id="gok">Valider</button>'}</div>
    </div>`;
  inst.root = document.getElementById('grun');
  geoCur = inst;
  const $ = s => inst.root.querySelector(s);
  const live = () => geoCur === inst && !inst.finished;

  /* ---- réponse en cours ---- */
  const respOf = () => {
    if (mode === 'tap-point') return inst.cursor ? { x: inst.cursor.x, y: inst.cursor.y } : null;
    if (mode === 'pair') { const x = geoParse(inst.ent.x), y = geoParse(inst.ent.y); return x === null || y === null ? null : { x, y }; }
    if (mode === 'tap-object' || mode === 'tap-mark') return inst.sel.length === 1 ? inst.sel[0] : null;
    if (mode === 'number') { const t = inst.ent.n.trim(); return t === '' ? null : Number(t); } // toujours un nombre pour le moteur (jamais une chaîne ni null) ; le champ ne contient que 1 à 3 chiffres
    return null;
  };
  const ready = () => mode === 'number' || respOf() !== null; // number : Valider reste actif, un champ vide donne un message (un bouton grisé n'explique rien)
  /* nom de la droite ou de la demi-droite choisie (par, bis) : annoncé à la sélection, jamais une relation */
  const selMsg = id => {
    if (fam === 'bis') { const r = q.fig.angles[0].rays.find(x => x.id === id); return r ? 'Demi-droite [O' + r.label + ') choisie.' : ''; }
    if (fam === 'pla') { const i = objIds.indexOf(id), pt = q.fig.points.find(x => { const m = q.fig.cands.find(c => c.id === id); return m && x.x === m.x && x.y === m.y; }); return i < 0 ? '' : 'Repère ' + (i + 1) + ' sur ' + objIds.length + (pt ? ', point ' + pt.label : '') + ', choisi.'; } // position seulement : rien sur sa validité
    if (fam === 'par') { const o = q.fig.objs.find(x => x.id === id); return o ? (o.tag ? 'Droite ' + o.tag + ' choisie.' : 'Droite choisie.') : ''; }
    return '';
  };

  /* ---- affichage ---- */
  const sync = () => {
    if (geoCur !== inst) return;
    const ui = { width: FIG_W, sel: inst.sel };
    if (mode === 'tap-point' && !inst.finished) { ui.cursor = inst.cursor; ui.cursorLabel = fam === 'pts' && p === 1; } // pts palier 1 : coordonnées du viseur affichées (aide d'apprentissage) ; pts 2 à 4 : à lire sur les axes ; par : jamais (repère sans nombres)
    if (mode === 'tap-mark' && !inst.finished) ui.wrong = [...inst.wrong]; // repères déjà essayés (faux) : une croix
    if (inst.finished && inst.revealed) { ui.reveal = q.sol; ui.sel = []; }
    $('#gfigwrap').innerHTML = figSvg(q.fig, ui);
    const mg = $('#gmsg'); if (mg && !inst.finished) mg.textContent = inst.msg;
    const ok = $('#gok'); if (ok) ok.disabled = !ready();
    const cu = $('#gcur'); if (cu) cu.textContent = inst.cursor ? (fam === 'par' ? 'Viseur placé. Ajuste-le si besoin, puis valide.' : p === 1 ? 'Viseur en ' + geoPt(inst.cursor.x, inst.cursor.y) + '. Ajuste, puis valide.' : 'Viseur placé. Lis ses coordonnées sur les axes, puis valide.') : 'Touche la figure pour placer le viseur.';
    const nf = $('.gnum-fld'); if (nf) { const v = inst.ent.n; nf.querySelector('.v').textContent = v; nf.setAttribute('aria-label', 'Mesure en degrés' + (v ? ' : ' + v : ', vide')); }
    inst.root.querySelectorAll('.gfld:not(.gnum-fld)').forEach(b => {
      const f = b.dataset.f, on = inst.field === f, v = inst.ent[f];
      b.querySelector('.v').textContent = v; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on);
      b.setAttribute('aria-label', (f === 'x' ? 'Abscisse' : 'Ordonnée') + (v ? ' : ' + v : ', vide') + (on ? ', champ actif' : ''));
    });
    inst.root.querySelectorAll('.gchoice').forEach(b => {
      const bad = inst.wrong.has(b.dataset.id), c = order.find(x => x.id === b.dataset.id);
      b.classList.toggle('ko', bad); b.setAttribute('aria-disabled', String(bad)); b.querySelector('.mk').textContent = bad ? GEO_MARK.ko : '';
      b.setAttribute('aria-label', geoSpeak(c.label) + (bad ? ', essayé : faux' : ''));
    });
  };

  /* ---- fin de question : un seul geoFinish ---- */
  const end = firstOk => {
    inst.finished = true; if (geoOff) geoOff();
    const before = geoState(fam), isSeries = pinned === undefined || p === before.p, isFree = p > before.p;
    let fin;
    try { fin = geoFinish(fam, p, firstOk); } catch (e) { toast('Cette question ne peut plus être enregistrée.'); location.hash = '#/geo'; return; }
    const after = geoState(fam), good = before.r.reduce((a, b) => a + b, 0) + (firstOk ? 1 : 0), n = inst.n + 1, localGood = inst.good + (firstOk ? 1 : 0);
    const mastered = fin.series === 'mastered';
    const tried = isFree && !isSeries; // essai libre : sa série (t, mémorisée) se termine comme une série ; un rejeu se termine après GEO_SERIES questions locales
    const recap = isSeries || tried ? fin.series !== 'continue' : n >= GEO_SERIES;
    const trialGood = (before.t && before.t.p === p ? before.t.r.reduce((a, b) => a + b, 0) : 0) + (firstOk ? 1 : 0); // réussies du premier coup dans la série d'essai libre
    let note = isSeries ? 'Série : ' + fin.r.length + ' / ' + GEO_SERIES : isFree ? 'Essai libre du palier ' + p + ' : ' + fin.t.length + ' / ' + GEO_SERIES + '.' : 'Rejeu du palier ' + p + ' : ta série en cours n’est pas modifiée.';
    let title = '';
    if (recap) {
      if (isSeries) {
        title = mastered ? 'Palier ' + GEO_PALIERS + ' validé : l’atelier est maîtrisé ! Maîtrisé ✔'
          : fin.series === 'passed' && after.p > p ? 'Série réussie : ' + good + ' sur ' + GEO_SERIES + '. Palier ' + after.p + ' débloqué !'
          : fin.series === 'passed' ? 'Série réussie : ' + good + ' sur ' + GEO_SERIES + ' (palier ' + GEO_PALIERS + ' déjà maîtrisé).'
          : 'Série terminée : ' + good + ' sur ' + GEO_SERIES + ' (il en faut ' + GEO_PASS + ' pour passer). On recommence ce palier.';
        note = '';
      } else if (tried) {
        title = mastered ? 'Essai libre réussi : ' + trialGood + ' sur ' + GEO_SERIES + '. Palier ' + p + ' validé ! L’atelier est maîtrisé ! Maîtrisé ✔'
          : fin.series === 'passed' ? 'Essai libre réussi : ' + trialGood + ' sur ' + GEO_SERIES + '. Palier ' + p + ' validé ! Palier ' + after.p + ' débloqué.'
          : 'Série d’essai libre terminée : ' + trialGood + ' sur ' + GEO_SERIES + ', il en faut ' + GEO_PASS + ' ; ta progression n’est pas modifiée.';
        note = '';
      } else title = 'Rejeu terminé : ' + localGood + ' sur ' + GEO_SERIES + ' réussies du premier coup.';
    }
    const second = !firstOk && !inst.revealed; // bonne réponse au 2e essai (le second échec a fixé `revealed` avant d'appeler end)
    const verdict = firstOk ? 'Bien joué !' : second ? 'Juste, mais au deuxième essai' : 'Pas cette fois';
    const line = firstOk ? mascotLine('bravo') : second ? 'C’est juste, mais cette question compte comme une erreur dans la série.' : 'Voici la solution, dessinée sur la figure.';
    const sum = document.createElement('section');
    sum.id = recap ? 'grecap' : 'gsum'; sum.className = 'card csum'; sum.setAttribute('role', 'region'); sum.setAttribute('aria-label', recap ? 'Récapitulatif' : 'Résultat de la question'); sum.dataset.result = firstOk ? 'ok' : 'ko'; sum.tabIndex = -1;
    sum.innerHTML = `<div class="csum-head"><span aria-hidden="true">${mascot(firstOk ? 'fete' : 'content', 64, { decorative: true })}</span><div><h2>${esc(verdict)}</h2><p id="gmsg" class="muted">${esc(line)}</p></div></div>
      ${firstOk ? `<p><span class="chip">+${XP_GAIN.quizOk} XP</span></p>` : `<p class="gexp"><b>À retenir :</b> ${esc(q.explain)}</p>`}
      ${recap ? `<p class="series"><b>${esc(title)}</b></p>${isSeries || tried ? '' : `<p class="series">${esc(note)}</p>`}` : `<p class="series"><b>${esc(note)}</b></p>`}
      <div class="row">${recap ? `<button type="button" class="btn gbtn" id="gagain">${(isSeries || tried) && fin.series === 'passed' && after.p > p ? 'Continuer au palier ' + after.p : 'Rejouer'}</button><a class="btn ghost gbtn" href="#/geo">Retour à l’Atelier</a>` : '<button type="button" class="btn gbtn" id="gnext">Question suivante</button><a class="btn ghost gbtn" href="#/geo">Retour à l’Atelier</a>'}</div>`;
    inst.cursor = null; inst.msg = ''; sync();
    const pad = $('#gpadwrap'); if (pad) pad.replaceWith(sum);
    const quit = $('.quit'); if (quit) quit.hidden = true;
    inst.carry = { n: recap ? 0 : n, good: recap ? 0 : localGood, key: q.key }; inst.isSeries = isSeries || (tried && (fin.series === 'passed' || fin.series === 'mastered')); // « Rejouer » après un essai libre réussi : palier courant (le palier d'essai est débloqué)
    if (firstOk) sfx('good');
    if (recap && fin.series !== 'failed' && (isSeries || tried)) confetti(inst.root);
    const lv = $('#glive'); if (lv) lv.textContent = verdict + '. ' + line + (firstOk ? '' : ' ' + q.explain); // zone live permanente : annonce fiable du résultat
    if (sum.focus) sum.focus({ preventScroll: true });
    const fw = $('#gfigwrap'); /* solution dessinée : on montre la figure (le résultat est juste dessous) ; sinon le résultat suffit */
    const tgt = inst.revealed && fw && fw.scrollIntoView ? fw : sum;
    if (tgt.scrollIntoView) { try { tgt.scrollIntoView({ block: tgt === fw ? 'start' : 'nearest' }); } catch (e) { /* facultatif */ } }
  };

  /* ---- soumettre une réponse ---- */
  const submit = resp => {
    if (!live() || resp === null || resp === undefined) return;
    const k = JSON.stringify(resp);
    if (mode === 'choose' && !window.REVIZIO_NOGUARD && Date.now() - inst.t0 < 450) return; // anti double-tap : le toucher qui a lancé la question ne répond pas à la suivante
    if (inst.tried.has(k)) { inst.msg = 'Tu as déjà essayé cette réponse : change-la avant de valider.'; sync(); return; }
    let r;
    try { r = checkQ(q, resp); } catch (e) { inst.msg = 'Cette réponse ne peut pas être vérifiée ici.'; sync(); return; }
    if (r.code === 'out-of-range') { inst.msg = r.msg; sync(); return; } // faute de saisie : aucun essai consommé (hors repère, ou angle hors 0..360 / non entier)
    if (r.code === 'num-same' && !/\d/.test(q.prompt)) r = { ok: false, code: r.code, msg: GEO_NUM_NOPROMPT };
    inst.tries++; inst.tried.add(k);
    if (r.ok) { end(inst.tries === 1); return; }
    if (inst.tries >= 2) { inst.revealed = true; end(false); return; }
    if (mode === 'choose') inst.wrong.add(resp);
    if (mode === 'tap-mark') { inst.wrong.add(resp); inst.sel = []; } // repère faux : croix, sélection levée (Valider attend un nouveau choix)
    inst.msg = (fam === 'pts' && mode === 'tap-point' && p > 1 ? 'Tu as validé ' + geoPt(resp.x, resp.y) + '. ' : '') + r.msg + ' Essaie encore.'; // palier 2+ : ses coordonnées n'apparaissent qu'après la validation
    sync();
  };

  /* ---- actions ---- */
  const move = d => {
    if (!live() || mode !== 'tap-point') return;
    const g = q.fig.grid;
    const from = inst.cursor || { x: Math.round((g.xmin + g.xmax) / 2), y: Math.round((g.ymin + g.ymax) / 2) }; // sans viseur : on part du centre du repère
    const nx = from.x + GEO_MOVE[d][0], ny = from.y + GEO_MOVE[d][1];
    if (nx < g.xmin || nx > g.xmax || ny < g.ymin || ny > g.ymax) { inst.msg = 'Bord du repère : le viseur ne peut pas aller plus loin.'; sync(); return; }
    inst.cursor = { x: nx, y: ny }; inst.msg = ''; sync();
  };
  const typeKey = k => {
    if (!live() || mode !== 'pair') return;
    const f = inst.field; let s = inst.ent[f];
    if (/^\d$/.test(k)) { if (s.replace('−', '').length >= 2) return; s += k; }
    else if (k === 'minus') s = s.charAt(0) === '−' ? s.slice(1) : '−' + s;
    else if (k === 'back') s = s.slice(0, -1);
    else return;
    inst.ent[f] = s; inst.msg = ''; sync();
  };
  const typeNum = k => { // champ de mesure : 1 à 3 chiffres seulement (angle entier, positif) ; signe, virgule, lettres : ignorés
    if (!live() || mode !== 'number') return;
    let s = inst.ent.n;
    if (/^\d$/.test(k)) { if (s.length >= 3) return; s += k; }
    else if (k === 'back') s = s.slice(0, -1);
    else return;
    inst.ent.n = s; inst.msg = ''; sync();
  };
  const onPaste = e => { // collage : 1 à 3 chiffres (espaces autour retirés) ; tout le reste est refusé avec un message, sans essai
    if (!live() || mode !== 'number') return;
    e.preventDefault();
    const t = String(((e.clipboardData || window.clipboardData || { getData: () => '' }).getData('text')) || '').trim();
    if (!/^[0-9]{1,3}$/.test(t)) { inst.msg = 'Colle seulement un nombre entier écrit avec des chiffres (trois au plus).'; sync(); return; }
    inst.ent.n = t; inst.msg = ''; sync();
  };
  const setField = f => { if (!live() || mode !== 'pair') return; inst.field = f; inst.msg = ''; sync(); };
  const cycle = d => {
    if (!live() || (mode !== 'tap-object' && mode !== 'tap-mark') || !objIds.length) return;
    const i = inst.sel.length ? objIds.indexOf(inst.sel[inst.sel.length - 1]) : (d > 0 ? -1 : 0);
    const id = objIds[(i + d + objIds.length) % objIds.length];
    inst.sel = [id]; inst.msg = selMsg(id); sync();
  };
  const validate = () => {
    if (!live()) return;
    const r = respOf();
    if (r === null) { inst.msg = mode === 'pair' ? 'Écris l’abscisse et l’ordonnée avant de valider.' : mode === 'number' ? 'Écris un nombre avant de valider.' : mode === 'tap-point' ? 'Place d’abord le viseur.' : SELF[6]; sync(); return; }
    submit(r);
  };

  /* toucher sur la figure : jamais e.target, toujours figTouch */
  $('#gfigwrap').addEventListener('click', e => {
    if (!live() || !['tap-point', 'tap-object', 'tap-mark'].includes(mode)) return;
    const svg = $('#gfigwrap').querySelector('svg.gfig'); if (!svg) return;
    const r = svg.getBoundingClientRect(), t = figTouch(q.fig, r.width, r.height, e.clientX - r.left, e.clientY - r.top, FIG_W);
    if (mode === 'tap-point') {
      if (t.gx === undefined) { inst.msg = 'Touche à l’intérieur du repère : le viseur se place sur l’intersection la plus proche.'; sync(); return; }
      inst.cursor = { x: t.gx, y: t.gy }; inst.msg = ''; sync(); return;
    }
    if (mode === 'tap-mark') { // repère touché ; entre deux repères ou loin : aucun, message neutre, aucun essai
      if (t.cand === undefined) { inst.msg = SELF[7]; sync(); return; }
      if (inst.wrong.has(t.cand)) { inst.msg = 'Tu as déjà essayé ce repère : choisis-en un autre.'; inst.sel = []; sync(); return; }
      inst.sel = [t.cand]; inst.msg = selMsg(t.cand); sync(); return;
    }
    if (t.obj === undefined) { inst.msg = SELF[7]; sync(); return; } // par : gx/gy sont ignorés (seul tap-point s'en sert)
    inst.sel = [t.obj];
    inst.msg = selMsg(t.obj); sync();
  });
  inst.root.addEventListener('click', e => {
    if (geoCur !== inst) return; // question périmée (déjà quittée ou remplacée)
    const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !inst.root.contains(b) || b.disabled) return;
    if (b.id === 'gnext') { if (inst.finished) geoStart(fam, pinned, inst.carry, true); return; }
    if (b.id === 'gagain') { if (inst.finished) geoStart(fam, inst.isSeries ? undefined : pinned, inst.isSeries ? { n: 0, good: 0, key: q.key } : inst.carry, true); return; }
    if (!live()) return;
    if (b.id === 'gok') validate();
    else if (b.classList.contains('garrow')) move(b.dataset.d);
    else if (b.classList.contains('gkey')) { if (mode === 'number') typeNum(b.dataset.k); else typeKey(b.dataset.k); }
    else if (b.classList.contains('gnum-fld')) { /* champ unique : rien à choisir */ }
    else if (b.classList.contains('gfld')) setField(b.dataset.f);
    else if (b.classList.contains('gobjnav')) cycle(Number(b.dataset.d));
    else if (b.classList.contains('gchoice')) submit(b.dataset.id);
  });
  const onKey = e => {
    if (geoCur !== inst || !inst.root.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (inst.finished || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('chest-open')) return;
    const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    /* Entrée : les boutons d'action (Valider, Question suivante, Rejouer, Quitter, choix, liens) gardent leur clic natif ; sur un champ, une touche du pavé,
       une flèche ou un bouton de navigation, Entrée valide la réponse (preventDefault : pas de second clic natif) */
    const native = !!(t && t.closest && t.closest('a, #gok, #gnext, #gagain, .quit, .gchoice')), k = e.key;
    if (mode === 'tap-point' && GEO_KEYMOVE[k]) { e.preventDefault(); move(GEO_KEYMOVE[k]); return; }
    if ((mode === 'tap-object' || mode === 'tap-mark') && GEO_KEYMOVE[k]) { e.preventDefault(); cycle(k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1); return; }
    if (mode === 'number') {
      if (e.repeat && k !== 'Backspace') return;
      if (/^\d$/.test(k)) { e.preventDefault(); typeNum(k); return; }
      if (k === 'Backspace') { e.preventDefault(); typeNum('back'); return; }
    }
    if (mode === 'pair') {
      if (e.repeat && k !== 'Backspace') return;
      if (/^\d$/.test(k)) { e.preventDefault(); typeKey(k); return; }
      if (k === '-' || k === '−') { e.preventDefault(); typeKey('minus'); return; }
      if (k === 'Backspace') { e.preventDefault(); typeKey('back'); return; }
      if (k === ';' || k === ',') { e.preventDefault(); setField('y'); return; }
    }
    if (k === 'Enter' && !native && mode !== 'choose') {
      e.preventDefault();
      if (mode === 'pair' && inst.field === 'x' && geoParse(inst.ent.x) !== null && inst.ent.y === '') { setField('y'); return; }
      validate();
    }
  };
  document.addEventListener('keydown', onKey);
  if (mode === 'number') document.addEventListener('paste', onPaste);
  geoOff = () => { document.removeEventListener('keydown', onKey); document.removeEventListener('paste', onPaste); };
  sync();
  if (focus) { const f = $('#gprompt'); if (f && f.focus) f.focus({ preventScroll: true }); } // nouvelle question : la consigne est lue, puis Tab mène aux contrôles
}
