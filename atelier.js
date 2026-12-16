/* Révizio — Atelier de calcul : écrans (hub des paliers, grille posée, pavé numérique, correction, récapitulatif).
   Dépend de calc.js (genOp, createRun, CALC_MSG, calcState, calcFinish). `gridHtml(grid, run, ui)` est pure : elle ne lit que la grille, l'état du Run et `ui`.
   Règles d'écran : les cases sont des <button> (aucun champ éditable : le clavier du téléphone ne s'ouvre jamais) ; la bonne valeur d'une case n'est écrite
   que si `run.state(id)` la donne (juste, ou révélée au second échec) ; rien n'est enregistré avant la fin de l'exercice (calcFinish) ; l'écouteur clavier
   est retiré dès qu'on quitte l'écran ou qu'on recommence. */
'use strict';

const ATL_NAMES = { add: 'Addition', sub: 'Soustraction', mul: 'Multiplication', div: 'Division' };
const ATL_ICO = { add: '➕', sub: '➖', mul: '✖️', div: '➗' };
const ATL_PAL = {
  add: ['Deux nombres de 3 chiffres, sans retenue', 'Deux nombres de 3 chiffres, avec retenues', 'Nombres jusqu’à 5 chiffres', 'Trois nombres', 'Nombres décimaux'],
  sub: ['Trois chiffres, sans emprunt', 'Avec emprunts', 'Emprunts en chaîne (zéros)', 'Nombres jusqu’à 6 chiffres', 'Nombres décimaux'],
  mul: ['Par un chiffre, sans retenue', 'Par un chiffre, avec retenues', 'Par un nombre à 2 chiffres', 'Par un nombre à 2 ou 3 chiffres', 'Nombre décimal par un entier'],
  div: ['Un chiffre, sans reste', 'Un chiffre, avec reste', 'Quotient avec un zéro', 'Diviseur à 2 chiffres', 'Grands nombres'],
};
const ATL_PLACE = ['unités', 'dizaines', 'centaines', 'milliers', 'dizaines de milliers', 'centaines de milliers', 'millions', 'dizaines de millions'];
const ATL_DEC = ['dixièmes', 'centièmes', 'millièmes', 'dix-millièmes'];
const ATL_ORD = ['premier', 'deuxième', 'troisième', 'quatrième'];
const ATL_ORDF = ['première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième'];
const ATL_COMMA_ASK = 'Où mettre la virgule dans le résultat ? Touche l’endroit.';
const ATL_MARK = { ok: '✓', ko: '✗', rev: '!' };
const ATL_QPLACE = ['unité', 'dizaine', 'centaine', 'millier', 'dizaine de milliers', 'centaine de milliers'];
const atlCap = s => s.charAt(0).toUpperCase() + s.slice(1);
const atlNum = t => { const [i, d] = String(t).split(','); return i.replace(/\B(?=(\d{3})+$)/g, ' ') + (d !== undefined ? ',' + d : ''); };

/* ---------- Repères de la grille (noms de lignes et de colonnes, pour les libellés) : fonctions pures ---------- */
/* Division : nom d'une case d'après son seul identifiant (q<k>, p<k>_<pos>, d<k>_<pos>) ; jamais de valeur ni d'indication sur la suite */
function atlDivName(grid, id) {
  let m = /^q(\d+)$/.exec(id);
  if (m) return { row: 'Quotient', place: ATL_QPLACE[grid.div.nq - 1 - Number(m[1])] || 'rang supérieur' };
  m = /^([pd])(\d+)_(\d+)$/.exec(id);
  if (m) return { row: (m[1] === 'p' ? 'Produit' : 'Différence') + ' du ' + (ATL_ORD[Number(m[2])] || (Number(m[2]) + 1) + 'ᵉ') + ' chiffre', place: ATL_PLACE[Number(m[3])] || 'rang supérieur' };
  return null;
}
function atlInfo(grid) {
  if (grid.layout === 'div') return { n: grid.width, commaCol: -1, dec: 0, mdec: 0, isMul: false, colName: () => '', rowName: () => 'Ligne', where: id => { const d = atlDivName(grid, id); return d ? d.row.toLowerCase() + ', ' + d.place : ''; } };
  const n = grid.width; let commaCol = -1, isMul = false;
  grid.lines.forEach(l => l.cells.forEach((c, i) => { if (c && c.kind === 'given' && c.expected === ',') commaCol = i; if (c && c.id === 'op' && c.expected === '×') isMul = true; }));
  const dec = commaCol >= 0 ? n - 1 - commaCol : 0, mdec = grid.comma ? grid.comma.after : 0;
  const colName = col => {
    let pos = n - 1 - col;
    if (mdec) return (ATL_ORDF[pos] || 'dernière') + ' colonne en partant de la droite';
    if (commaCol >= 0 && col < commaCol) pos -= 1;
    if (dec && pos < dec) return ATL_DEC[dec - pos - 1] || 'décimales';
    return ATL_PLACE[pos - dec] || 'rang supérieur';
  };
  const count = (li, label) => grid.lines.slice(0, li).filter(l => l.label === label).length;
  const rowName = li => {
    const line = grid.lines[li], k = count(li, line.label), first = line.cells.find(Boolean), id = first ? first.id : '';
    switch (line.label) {
      case 'carry': { const m = /^mc(\d+)_/.exec(id); return m ? 'Retenues du produit par les ' + (ATL_PLACE[+m[1]] || 'rangs suivants') : /^fc/.test(id) ? 'Retenues de la somme des produits' : 'Retenues'; }
      case 'borrow-new': return 'Nouvelles valeurs des chiffres barrés';
      case 'borrow-ten': return 'Dizaines empruntées à côté des chiffres du haut';
      case 'term': { const withComma = line.cells.some(c => c && c.kind === 'given' && c.expected === ',') || (mdec && k === 0); return (isMul ? ['Multiplicande', 'Multiplicateur'][k] : atlCap(ATL_ORD[k] || 'autre') + ' nombre') + (withComma ? ' (avec une virgule)' : ''); }
      case 'partial': return grid.lines.filter(l => l.label === 'partial').length === 1 ? 'Résultat' : 'Produit partiel par les ' + (ATL_PLACE[k] || 'rangs suivants');
      case 'result': return 'Résultat';
      case 'comma': return 'Place de la virgule';
      default: return 'Ligne';
    }
  };
  const where = id => {
    if (id === 'comma') return 'la virgule';
    for (let li = 0; li < grid.lines.length; li++) { const col = grid.lines[li].cells.findIndex(c => c && c.id === id); if (col >= 0) return colName(col) + ' (' + rowName(li).toLowerCase() + ')'; }
    return '';
  };
  return { n, commaCol, dec, mdec, isMul, colName, rowName, where };
}

/* ---------- Rendu de la grille (pure) ----------
   ui = { opt: id de la retenue sélectionnée, hidden: Set d'ids dont la saisie fausse a été effacée (⌫), flash: id de la case qui vient de changer } */
function gridHtml(grid, run, ui) {
  if (grid.layout === 'div') return atlDivHtml(grid, run, ui || {});
  ui = ui || {}; const hidden = ui.hidden || new Set(), sel = ui.opt || null;
  const I = atlInfo(grid), act = run.active(), first = grid.lines.findIndex(l => l.label === 'term');
  const cols = Array.from({ length: I.n }, (_, i) => i === 0 ? '22px' : i === I.commaCol ? '14px' : 'minmax(0,1fr)').join(' ');
  /* emprunt écrit : la case « 1 à côté » (borrow-ten) est dessinée DANS la cellule du chiffre du haut (pas de rangée à part) ; le chiffre dont la
     « nouvelle valeur » (borrow-new) est juste s'affiche barré. Tout dépend de l'état du Run, jamais de la valeur attendue. */
  const lineOf = label => { const l = grid.lines.find(x => x.label === label); return l ? l.cells : []; };
  const tenAt = lineOf('borrow-ten'), newAt = lineOf('borrow-new');
  const cell = (c, col, li) => {
    if (!c) return '<span class="cell empty" aria-hidden="true"></span>';
    if (c.kind === 'given') {
      const cm = I.mdec && li === first && I.n - 1 - col === I.mdec - 1;
      const top = li === first, bt = top && tenAt[col] ? cell(tenAt[col], col, li) : '', nb = top && newAt[col], struck = !!nb && !hidden.has(nb.id) && run.state(nb.id).status === 'ok';
      return `<span class="cell given${c.id === 'op' ? ' op' : ''}${c.expected === ',' ? ' dot' : ''}${cm ? ' cm' : ''}${bt ? ' hasbt' : ''}${struck ? ' struck' : ''}" data-pos="${I.n - 1 - col}">${bt}${cm ? '<span class="sr">virgule avant </span>' : ''}${esc(c.expected)}${struck ? '<span class="sr"> barré</span>' : ''}</span>`;
    }
    if (c.kind === 'comma') {
      const k = Number(String(c.id).slice(2)), s = run.state('comma'), mine = !hidden.has('comma') && s.status !== 'pending' && s.value === String(k);
      const status = mine ? s.status : 'pending', cls = status === 'ok' ? 'ok' : status === 'wrong' ? 'ko' : status === 'revealed' ? 'rev' : '';
      const live = !!act && act.kind === 'comma-choice' && !run.done();
      const word = { ok: ', juste', ko: ', faux', rev: ', corrigé' }[cls] || '';
      return `<button type="button" class="slot${cls ? ' ' + cls : ''}" data-k="${k}" data-st="${status}"${live ? '' : ' disabled'} aria-label="${esc('Virgule avec ' + k + (k > 1 ? ' chiffres' : ' chiffre') + ' après elle' + word)}"><span class="cmg">,</span>${cls ? `<span class="mk" aria-hidden="true">${ATL_MARK[cls]}</span>` : ''}</button>`;
    }
    const opt = !!c.optional, s = run.state(c.id), wasHidden = hidden.has(c.id) && s.status === 'wrong';
    const status = wasHidden ? 'pending' : s.status, v = status === 'pending' ? '' : esc(s.value);
    const cls = status === 'ok' ? 'ok' : status === 'wrong' ? 'ko' : status === 'revealed' ? 'rev' : '';
    const active = !opt && !!act && act.id === c.id, selected = opt && sel === c.id;
    const disabled = opt ? (status === 'ok' || run.done()) : !active;
    const name = opt ? (c.kind === 'carry' ? 'Retenue facultative au-dessus des ' + I.colName(col) : c.kind === 'borrow-ten' ? 'Dizaine empruntée à côté des ' + I.colName(col) : c.kind === 'borrow-new' ? 'Nouvelle valeur du chiffre des ' + I.colName(col) + ' barré' : 'Case facultative, ' + I.colName(col)) : I.rowName(li) + ', ' + I.colName(col);
    const state = status === 'ok' ? ', juste : ' + s.value : status === 'wrong' ? ', faux : ' + s.value : status === 'revealed' ? ', corrigé : ' + s.value : wasHidden ? ', effacée' : selected ? ', sélectionnée' : active ? ', à remplir' : '';
    const body = opt ? `<span class="bx"><span class="v">${v}</span></span>` : `<span class="v">${v}</span>`;
    return `<button type="button" class="cell${opt ? ' opt' : ''}${c.kind === 'borrow-ten' ? ' bt' : c.kind === 'borrow-new' ? ' bn' : ''}${active ? ' active' : ''}${selected ? ' sel' : ''}${cls ? ' ' + cls : ''}${ui.flash === c.id ? ' fresh' : ''}" data-id="${esc(c.id)}" data-kind="${opt ? 'opt' : esc(c.kind)}" data-st="${status}"${active ? ' aria-current="true"' : ''}${opt ? ` aria-pressed="${selected}"` : ''}${disabled ? ' disabled' : ''} aria-label="${esc(name + state)}">${body}${cls ? `<span class="mk" aria-hidden="true">${ATL_MARK[cls]}</span>` : ''}</button>`;
  };
  const rows = grid.lines.map((line, li) => line.label === 'borrow-ten' ? '' : `<div class="crow" role="group" data-line="${line.label}" aria-label="${esc(I.rowName(li))}">${line.cells.map((c, col) => cell(c, col, li)).join('')}</div>`).join('');
  return `<div class="cgrid${I.n >= 6 ? ' dense' : ''}${I.n >= 8 ? ' tight' : ''}${sel ? ' optmode' : ''}" data-n="${I.n}" style="--n:${I.n};--cols:${cols}">${rows}</div>`;
}

/* ---------- Rendu de la potence (pure) ----------
   Dessin progressif : seules les cases dont `run.visible(id)` est vrai sont rendues (une ligne sans case visible n'est pas dessinée) ; la valeur attendue
   n'est jamais lue pour une case à saisir (ni dans le texte, ni dans un attribut). `grid.answer` / `grid.rest` ne sont pas lus ici (réservés à l'écran de fin).
   Les chiffres du dividende et du diviseur sont des cases données : seuls leurs chiffres servent à surligner le nombre partiel en cours. */
function atlPartial(grid, run) {
  const act = run.active(); if (!act || run.done()) return null;
  const m = /^[qpd](\d+)/.exec(act.id); if (!m) return null;
  const k = Number(m[1]), sep = grid.div.sep;
  if (k > 0) { // le nombre à diviser s'écrit sur la ligne du dernier reste : ses chiffres (sans le zéro de liaison) et les chiffres abaissés déjà visibles
    for (let j = k - 1; j >= 0; j--) {
      const ln = grid.lines.find(l => l.label === 'remainder' + j); if (!ln) continue;
      const cs = ln.cells.filter(c => c && run.visible(c.id) && (c.kind === 'given' || run.state(c.id).status === 'ok' || run.state(c.id).status === 'revealed'));
      const lowered = cs.some(c => c.kind === 'given');
      const ids = cs.filter(c => !(lowered && c.kind === 'digit' && cs.filter(x => x.kind === 'digit').length === 1 && run.state(c.id).value === '0')).map(c => c.id);
      return { label: 'remainder' + j, ids };
    }
    return null;
  }
  const dvd = grid.lines.find(l => l.label === 'dividend'); if (!dvd) return null;
  const dig = c => (c && c.kind === 'given' ? Number(c.expected) : 0);
  let b = 0; dvd.cells.forEach((c, i) => { if (i >= sep && c) b = b * 10 + dig(c); });
  let s = 0, v = 0; while (s < sep && v < b) { v = v * 10 + dig(dvd.cells[s]); s++; } // premier nombre à diviser = plus petit préfixe ≥ diviseur
  return { label: 'dividend', ids: dvd.cells.slice(0, s).map(c => c.id) };
}
function atlDivHtml(grid, run, ui) {
  const hidden = ui.hidden || new Set(), act = run.active(), sep = grid.div.sep, n = grid.width, part = atlPartial(grid, run);
  const lastRem = grid.lines.map(l => l.label).filter(x => /^remainder\d+$/.test(x)).pop();
  const cols = Array.from({ length: n }, () => 'minmax(0,1fr)').join(' ');
  const lineName = label => {
    if (label === 'dividend') return 'Dividende et diviseur';
    if (label === 'quotient') return 'Quotient';
    const m = /^(product|remainder)(\d+)$/.exec(label); if (!m) return 'Ligne';
    if (m[1] === 'remainder' && label === lastRem && run.done()) return 'Reste';
    return (m[1] === 'product' ? 'Produit' : 'Différence') + ' du ' + (ATL_ORD[Number(m[2])] || (Number(m[2]) + 1) + 'ᵉ') + ' chiffre' + (m[1] === 'product' ? ', précédé du signe moins' : '');
  };
  const rows = grid.lines.map(line => {
    if (!line.cells.some(c => c && run.visible(c.id))) return ''; // ligne pas encore dessinée
    const isDvd = line.label === 'dividend';
    const dcells = line.cells.filter(c => c && c.kind === 'digit');
    const lowered = line.cells.some(c => c && c.kind === 'given' && run.visible(c.id));
    const link0 = lowered && dcells.length === 1 && ['ok', 'revealed'].includes(run.state(dcells[0].id).status) && run.state(dcells[0].id).value === '0';
    const cells = line.cells.map((c, col) => {
      const bar = isDvd ? (col === sep ? ' vbar hbar' : col > sep ? ' hbar' : '') : line.label === 'quotient' && col === sep ? ' qbar' : '';
      if (!c || !run.visible(c.id)) return `<span class="cell empty${bar}" aria-hidden="true"></span>`;
      if (c.kind === 'given') return `<span class="cell given${bar}${part && part.label === line.label && part.ids.includes(c.id) ? ' part' : ''}" data-id="${esc(c.id)}">${esc(c.expected)}</span>`;
      const s = run.state(c.id), wasHidden = hidden.has(c.id) && s.status === 'wrong';
      const status = wasHidden ? 'pending' : s.status, v = status === 'pending' ? '' : esc(s.value);
      const cls = status === 'ok' ? 'ok' : status === 'wrong' ? 'ko' : status === 'revealed' ? 'rev' : '';
      const active = !!act && act.id === c.id;
      const nm = atlDivName(grid, c.id), name = nm ? nm.row + ', ' + nm.place : 'Case';
      const state = status === 'ok' ? ', juste : ' + s.value : status === 'wrong' ? ', faux : ' + s.value : status === 'revealed' ? ', corrigé : ' + s.value : wasHidden ? ', effacée' : active ? ', à remplir' : '';
      return `<button type="button" class="cell${bar}${active ? ' active' : ''}${cls ? ' ' + cls : ''}${link0 && c === dcells[0] ? ' link0' : ''}${part && part.label === line.label && part.ids.includes(c.id) ? ' part' : ''}${ui.flash === c.id ? ' fresh' : ''}" data-id="${esc(c.id)}" data-kind="${esc(c.kind)}" data-st="${status}"${active ? ' aria-current="true"' : ''}${active ? '' : ' disabled'} aria-label="${esc(name + state)}"><span class="v">${v}</span>${cls ? `<span class="mk" aria-hidden="true">${ATL_MARK[cls]}</span>` : ''}</button>`;
    }).join('');
    return `<div class="crow" role="group" data-line="${esc(line.label)}" aria-label="${esc(lineName(line.label))}"><span class="gut" aria-hidden="true">${line.sign ? esc(line.sign) : ''}</span>${cells}</div>`; // gouttière : « − » décoratif devant la ligne produit (la phrase accessible le dit dans le libellé du groupe)
  }).join('');
  return `<div class="cgrid div${n >= 6 ? ' dense' : ''}${n >= 8 ? ' tight' : ''}" data-n="${n}" style="--n:${n};--cols:${cols}">${rows}</div>`;
}

/* ---------- État de l'écran ---------- */
let atlCur = null, atlOff = null;
/* la phrase « petites cases facultatives » ne s'affiche que s'il y a de telles cases, et pas à l'étape virgule */
const atlHintOn = (grid, comma) => !comma && grid.lines.some(l => l.cells.some(c => c && c.optional));
const atelierCurrent = () => atlCur ? { op: atlCur.op, p: atlCur.p, ex: atlCur.ex, run: atlCur.run, finished: atlCur.finished } : null;
function atlStop() { const f = atlOff; atlOff = null; atlCur = null; if (f) f(); }
window.addEventListener('hashchange', atlStop); // quitter l'écran (changement de route) : écouteur clavier retiré, rien n'est enregistré

/* ---------- Hub ---------- */
function viewAtelier() {
  atlStop();
  const card = op => {
    const st = calcState(op), n = Math.min(st.r.length, CALC_SERIES);
    const pals = [1, 2, 3, 4, 5].map(i => {
      const valid = i < st.p || (i === CALC_MAXP && st.mastered), free = i > st.p; // au-dessus du palier débloqué : essai libre (jouable ; une série d'essai réussie débloque ce palier)
      const lab = free ? 'Essayer le palier ' + i + ' (pas encore débloqué : essai libre, réussis ' + CALC_PASS + ' exercices sur ' + CALC_SERIES + ' pour le débloquer) : ' + ATL_PAL[op][i - 1] : 'Rejouer le palier ' + i + (valid ? ', maîtrisé' : '') + ' : ' + ATL_PAL[op][i - 1];
      return `<li><a class="pl${valid ? ' done' : ''}${i === st.p ? ' now' : ''}${free ? ' free' : ''}" href="#/calcul/${op}/${i}" aria-label="${esc(lab)}">P${i}${valid ? ' <span class="md">Maîtrisé ✔</span>' : ''}</a></li>`;
    }).join('');
    return `<section class="card atelier-op" data-op="${op}" aria-label="${ATL_NAMES[op]}">
      <div class="row between"><b class="opname"><span aria-hidden="true">${ATL_ICO[op]}</span> ${ATL_NAMES[op]}</b><span class="chip">${st.mastered ? 'Maîtrisée ✔' : 'Palier ' + st.p + ' sur ' + CALC_MAXP}</span></div>
      <p class="pdesc muted">${esc(ATL_PAL[op][st.p - 1])}</p>
      <div class="serie"><div class="qbar" role="progressbar" aria-label="${esc('Série en cours : ' + ATL_NAMES[op])}" aria-valuemin="0" aria-valuemax="${CALC_SERIES}" aria-valuenow="${n}"><i style="width:${n / CALC_SERIES * 100}%"></i></div><span class="muted">${n} / ${CALC_SERIES}</span></div>
      <ol class="pals" aria-label="Paliers">${pals}</ol>
      <a class="btn" href="#/calcul/${op}" aria-label="${esc('Commencer : ' + ATL_NAMES[op])}">Commencer</a>
    </section>`;
  };
  $app.innerHTML = `
    <h1>Atelier de calcul</h1>
    <div class="atl-intro"><span class="empty-art" aria-hidden="true">${mascot('content', 64, { decorative: true })}</span><p class="muted">Pose l’opération en colonnes, chiffre par chiffre. Réussis ${CALC_PASS} exercices sur ${CALC_SERIES} sans erreur pour passer au palier suivant.</p></div>
    ${CALC_OPS.map(card).join('')}`;
}

/* ---------- Exercice ---------- */
function viewAtelierRun(op, pArg) {
  atlStop();
  const st = CALC_OPS.includes(op) ? calcState(op) : null, pinned = pArg === undefined || pArg === null ? undefined : Number(pArg);
  if (!st || (pinned !== undefined && (!Number.isInteger(pinned) || pinned < 1 || pinned > CALC_MAXP))) { location.replace('#/calcul'); return; } // palier inconnu ou hors 1..5 (au-dessus du palier débloqué : essai libre)
  atlStart(op, pinned);
}

function atlStart(op, pinned, focus) {
  atlStop();
  const p = pinned !== undefined ? pinned : calcState(op).p, ex = genOp(op, p), run = createRun(ex), st0 = calcState(op);
  const inst = { op, p, pinned, ex, run, finished: false, opt: null, hidden: new Set(), flash: null, msg: '', root: null };
  const sym = { add: ' + ', sub: ' − ', mul: ' × ', div: ' ÷ ' }[op];
  const keys = '123456789'.split('').map(d => `<button type="button" class="key" data-k="${d}">${d}</button>`).join('') + '<span aria-hidden="true"></span><button type="button" class="key" data-k="0">0</button><button type="button" class="key back ghost" data-k="back" aria-label="Effacer">⌫</button>';
  $app.innerHTML = `
    <div class="atelier-run" id="arun">
      <div class="qtop"><button type="button" class="ghost quit" aria-label="Quitter" data-quit="#/calcul" data-msg="Quitter ? Cet exercice ne sera pas compté.">✕</button><h1 class="atl-title">${ATL_NAMES[op]} · palier ${p}</h1><span class="chip atl-series">${pinned !== undefined && pinned > st0.p ? 'Essai libre · ' + ((st0.t && st0.t.p === p ? st0.t.r.length : 0) + 1) + ' / ' + CALC_SERIES : pinned !== undefined && pinned !== st0.p ? 'Rejeu' : 'Série ' + st0.r.length + ' / ' + CALC_SERIES}</span></div>
      <p class="stmt">Pose et calcule : <b>${ex.terms.map(atlNum).join(sym)}</b></p>
      <div class="card cgridwrap" id="cgridwrap"><div id="cgrid"></div></div>
      <p class="muted atl-hint">Les petites cases (retenues, emprunts) sont facultatives : touche-en une pour y écrire.</p>
      <div class="padwrap" id="cpadwrap"><div id="cmsg" class="cmsg" role="status" aria-live="polite"></div><div class="pad" role="group" aria-label="Pavé numérique">${keys}</div></div>
    </div>`;
  inst.root = document.getElementById('arun');
  atlCur = inst;
  const paint = () => {
    if (atlCur !== inst) return;
    inst.root.querySelector('#cgrid').innerHTML = gridHtml(run.grid, run, inst);
    const act = run.active(), comma = !!act && act.kind === 'comma-choice';
    const mg = inst.root.querySelector('#cmsg'); if (mg) mg.textContent = inst.msg || (comma ? ATL_COMMA_ASK : ''); // étape virgule : la consigne tient lieu de message tant qu'il n'y a pas de diagnostic
    const hint = inst.root.querySelector('.atl-hint'); if (hint) hint.hidden = !atlHintOn(run.grid, comma); // la phrase sur les petites cases ne s'applique ni à l'étape virgule ni sans case facultative
    const a = inst.root.querySelector('.cell.active, .slot:not(:disabled)');
    if (a && typeof a.scrollIntoView === 'function') { // la potence grandit pendant la saisie : la case active reste dans la vue, sans animation si le mouvement est réduit
      const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      try { a.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); } catch (e) { /* facultatif */ }
    }
  };
  const press = d => {
    if (atlCur !== inst || inst.finished || !/^\d$/.test(String(d))) return;
    let r, id;
    if (inst.opt) { id = inst.opt; inst.opt = null; r = run.typeOptional(id, d); }
    else {
      const a = run.active(); if (!a) return;
      if (a.kind === 'comma-choice') { if (+d < 1 || +d > a.slots) return; } // seules les positions proposées comptent (0 ou hors plage : pas une erreur)
      id = a.id; r = run.type(d);
    }
    if (r.status === 'ignored') return;
    inst.hidden.delete(id); inst.flash = id;
    const optional = id !== 'comma' && !run.grid.order.some(c => c.id === id);
    inst.msg = r.status === 'wrong' ? r.msg + (optional ? ' Cette petite case est facultative : tu peux l’effacer ou continuer.' : ' Essaie encore.') : r.status === 'revealed' ? r.msg + ' La bonne valeur est affichée, on continue.' : '';
    paint();
    if (run.done()) finish();
  };
  const erase = () => {
    if (atlCur !== inst || inst.finished) return;
    const a = run.active(), id = inst.opt || (a ? a.id : null); inst.opt = null;
    if (id && run.state(id).status === 'wrong') inst.hidden.add(id);
    inst.flash = null; paint();
  };
  const onKey = e => {
    if (atlCur !== inst || !inst.root.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (inst.finished || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('chest-open')) return;
    const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
    if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key); }
    else if (e.key === 'Backspace') { e.preventDefault(); erase(); }
  };
  document.addEventListener('keydown', onKey);
  atlOff = () => document.removeEventListener('keydown', onKey);
  inst.root.addEventListener('click', e => {
    if (atlCur !== inst) return; // exercice périmé (déjà quitté ou remplacé)
    const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || !inst.root.contains(b) || b.disabled) return;
    if (b.id === 'cnext') { if (inst.finished) atlStart(op, inst.series ? undefined : pinned, true); return; }
    if (b.classList.contains('key')) { if (b.dataset.k === 'back') erase(); else press(b.dataset.k); return; }
    if (b.classList.contains('slot')) { press(b.dataset.k); return; }
    if (b.classList.contains('cell') && !inst.finished) {
      if (b.classList.contains('opt')) { inst.opt = inst.opt === b.dataset.id ? null : b.dataset.id; inst.flash = null; paint(); const f = inst.root.querySelector('.cell[data-id="' + b.dataset.id + '"]'); if (f && f.focus) f.focus({ preventScroll: true }); }
      else if (inst.opt) { inst.opt = null; paint(); }
    }
  });
  const finish = () => {
    inst.finished = true; if (atlOff) atlOff();
    const res = run.result(), before = calcState(op), series = pinned === undefined || p === before.p, free = p > before.p;
    let fin;
    try { fin = calcFinish(op, p, res.ok); } catch (e) { toast('Cet exercice ne peut plus être enregistré.'); location.hash = '#/calcul'; return; }
    const after = calcState(op);
    const good = before.r.reduce((a, b) => a + b, 0) + (res.ok ? 1 : 0);
    const trialGood = (before.t && before.t.p === p ? before.t.r.reduce((a, b) => a + b, 0) : 0) + (res.ok ? 1 : 0); // réussis dans la série d'essai libre (si free)
    const note = free ? (fin.series === 'passed' ? (after.mastered ? 'Palier ' + CALC_MAXP + ' validé ! L’opération est maîtrisée.' : 'Palier ' + p + ' validé ! Palier ' + fin.p + ' débloqué.')
        : fin.series === 'failed' ? 'Série d’essai libre terminée : ' + trialGood + ' sur ' + CALC_SERIES + ', il en faut ' + CALC_PASS + ' ; ta progression n’est pas modifiée.'
        : 'Essai libre du palier ' + p + ' : ' + fin.t.length + ' / ' + CALC_SERIES + '.')
      : fin.series === 'passed' ? (after.mastered ? 'Palier ' + CALC_MAXP + ' validé : l’opération est maîtrisée !' : 'Palier ' + fin.p + ' débloqué !')
      : fin.series === 'failed' ? 'Série terminée : ' + good + ' sur ' + CALC_SERIES + ' (il en faut ' + CALC_PASS + ' pour passer). On repart de zéro sur ce palier.'
      : series ? 'Série : ' + fin.r.length + ' / ' + CALC_SERIES : 'Rejeu du palier ' + p + ' : ta série en cours n’est pas modifiée.';
    const I = atlInfo(run.grid), groups = {};
    res.errors.forEach(e => { (groups[e.code] || (groups[e.code] = [])).push(I.where(e.cellId)); });
    const errs = Object.keys(groups).map(code => `<li>${esc(CALC_MSG[code] || CALC_MSG.generic)} <span class="muted">${esc([...new Set(groups[code].filter(Boolean))].join(' ; '))}</span></li>`).join('');
    const sum = document.createElement('section');
    inst.series = series || (free && fin.series === 'passed'); sum.id = 'csum'; sum.className = 'card csum'; sum.setAttribute('role', 'region'); sum.setAttribute('aria-label', 'Récapitulatif de l’exercice'); sum.dataset.result = res.ok ? 'ok' : 'ko'; sum.tabIndex = -1;
    sum.innerHTML = `<div class="csum-head"><span aria-hidden="true">${mascot(res.ok ? 'fete' : 'content', 64, { decorative: true })}</span><div><h2>${res.ok ? 'Exercice réussi !' : 'Exercice terminé'}</h2><p class="muted">${res.ok ? esc(mascotLine('bravo')) : 'Chaque erreur repérée t’aide à progresser.'}</p></div></div>
      <p>Résultat : <b>${esc(atlNum(run.grid.answer))}</b>${run.grid.layout === 'div' ? `, reste <b>${esc(atlNum(run.grid.rest))}</b>` : ''}${res.ok ? ` <span class="chip">+${XP_GAIN.quizOk} XP</span>` : ''}</p>
      ${run.grid.layout === 'div' ? `<p class="muted deq">${esc(atlNum(ex.terms[0]) + ' = ' + atlNum(ex.terms[1]) + ' × ' + atlNum(run.grid.answer) + ' + ' + atlNum(run.grid.rest))}</p>` : ''}
      ${errs ? `<h3>Ce qu’on a repéré</h3><ul class="errs">${errs}</ul>` : ''}
      <p class="series"><b>${esc(note)}</b></p>
      <div class="row"><button type="button" class="btn" id="cnext">Un autre</button><a class="btn ghost" href="#/calcul">Retour à l’Atelier</a></div>`;
    inst.flash = null; inst.msg = ''; paint();
    const pad = inst.root.querySelector('#cpadwrap'); if (pad) pad.replaceWith(sum);
    const quit = inst.root.querySelector('.quit'); if (quit) quit.hidden = true;
    if (res.ok) {
      sfx('good');
      const w = inst.root.querySelector('#cgridwrap');
      if (w) { const off = () => { w.classList.remove('flash-ok'); w.removeEventListener('animationend', onEnd); }, onEnd = ev => { if (ev.target === w) off(); }; w.classList.add('flash-ok'); w.addEventListener('animationend', onEnd); setTimeout(off, 900); }
    }
    if (fin.series === 'passed') confetti(inst.root);
    if (sum.focus) sum.focus({ preventScroll: true });
    if (sum.scrollIntoView) { try { sum.scrollIntoView({ block: 'nearest' }); } catch (e) { /* facultatif */ } }
  };
  paint();
  if (focus) { const f = inst.root.querySelector('.cell.active'); if (f && f.focus) f.focus({ preventScroll: true }); } // « Un autre » : le focus passe à la case active
}
