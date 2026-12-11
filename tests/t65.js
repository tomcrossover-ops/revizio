/* Atelier de calcul : déroulé d'un exercice (createRun), diagnostics (diagnose, CALC_MSG).
   Les attendus sont écrits ici, indépendamment de calc.js : énoncés fixés calculés à la main, arithmétique en entiers pour les tirages. */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t; await h.wait(80);
  const { genOp, solve, createRun, diagnose, CALC_MSG, CALC_OPS, CALC_MAXP } = T;

  const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const ex = (op, p, terms, dec = 0) => ({ op, p, terms, dec });
  const mkRun = e => createRun(e);
  const idsOf = r => r.grid.order.map(c => c.id);
  /* valeur à taper pour la case courante, d'après les chiffres de l'énoncé (la virgule : nombre de décimales de l'énoncé) */
  const goodFor = (c, e) => /^comma/.test(c.kind) ? String(e.dec) : c.expected;
  const wrongFor = (c, e) => String((Number(goodFor(c, e)) + 1) % 10);
  const finish = (r, e) => { let last = null; while (r.active()) last = r.type(goodFor(r.active(), e)); return last; };
  const advance = (r, k, e) => { for (let i = 0; i < k; i++) r.type(goodFor(r.active(), e)); };
  const cellById = (r, id) => { for (const l of r.grid.lines) for (const c of l.cells) if (c && c.id === id) return c; return null; };
  const snap = r => JSON.stringify({ a: r.active() && r.active().id, d: r.done(), e: r.result().errors, v: r.grid.lines.map(l => l.cells.map(c => c && [c.value, c.state])) });

  check('API exposée', typeof createRun === 'function' && typeof diagnose === 'function' && CALC_MSG && typeof CALC_MSG === 'object');
  const KEYS = ['carry-forgot', 'carry-doubled', 'borrow-forgot', 'borrow-same', 'reversed', 'table', 'carry-forgot-mul', 'shift-zero', 'shift-column', 'comma', 'generic'];
  check('CALC_MSG : toutes les clés, textes non vides sans aucun chiffre', KEYS.every(k => typeof CALC_MSG[k] === 'string' && CALC_MSG[k].length > 8 && !/\d/.test(CALC_MSG[k])), Object.keys(CALC_MSG || {}).join());
  check('CALC_MSG generic : « Revérifie cette colonne »', /Revérifie cette colonne/.test(CALC_MSG.generic));

  /* ---- addition P2 fixée : 478 + 356 = 834 ---- */
  {
    const e = ex('add', 2, ['478', '356']);
    let r = mkRun(e);
    check('add 478+356 : ordre attendu 4, 3, 8', r.grid.order.map(c => c.expected).join('') === '438' && r.active().id === r.grid.order[0].id);
    const st = []; for (const d of ['4', '3', '8']) st.push(r.type(d).status);
    check('add : bonnes valeurs ok, ok, done', st.join() === 'ok,ok,done', st.join());
    check('add : done(), result ok sans erreur, plus de case active', r.done() && r.result().ok === true && r.result().errors.length === 0 && r.active() === null);

    r = mkRun(e); r.type('4');
    const w = r.type('2');   // retenue oubliée : 7+5 = 12 → 2
    check('retenue oubliée : wrong + code + msg', w.status === 'wrong' && w.code === 'carry-forgot' && w.msg === CALC_MSG['carry-forgot'] && w.cell && w.cell.id === 'r1', JSON.stringify(w.status + w.code));
    check('la case reste active après une erreur', r.active().id === 'r1' && !r.done());
    check('msg sans la bonne valeur', !/3/.test(w.msg));
    const s2 = r.type('9');
    check('second échec : revealed, valeur écrite, curseur avance', s2.status === 'revealed' && r.active().id === 'r2' && cellById(r, 'r1').value === '3', s2.status);
    check('erreur comptée une seule fois', r.result().errors.length === 1 && r.result().errors[0].cellId === 'r1' && r.result().errors[0].code === 'carry-forgot');
    r.type('8');
    check('exercice terminé avec une case révélée : pas réussi', r.done() && r.result().ok === false && r.result().errors.length === 1);

    r = mkRun(e); r.type('4'); r.type('9'); const g = r.type('3');
    check('juste au second essai : ok', g.status === 'ok' && r.active().id === 'r2');
    r.type('8');
    check('… mais exercice non réussi (une erreur)', r.done() && r.result().ok === false && r.result().errors.length === 1 && r.result().errors[0].code === 'generic');

    r = mkRun(e); r.type('4'); const dd = r.type('4');   // (7+5+2) % 10 = 4 : retenue doublée
    check('retenue doublée', dd.status === 'wrong' && dd.code === 'carry-doubled' && dd.msg === CALC_MSG['carry-doubled']);

    /* facultatives : retenues */
    r = mkRun(e);
    check('retenue facultative : mauvaise valeur sur c1 attendue 1 → wrong', r.typeOptional('c1', '0').status === 'wrong');
    const rc = r.typeOptional('c1', '0');
    check('seconde mauvaise frappe : wrong, pas revealed, pas de doublon', rc.status === 'wrong' && r.result().errors.length === 1 && r.result().errors[0].cellId === 'c1');
    check('jamais bloquant : la case active ne bouge pas', r.active().id === 'r0');
    const okc = r.typeOptional('c1', '1');
    check('bonne retenue : ok, mais l\'erreur reste comptée', okc.status === 'ok' && r.result().errors.length === 1);
    finish(r, e);
    check('exercice fini avec retenue facultative fausse : non réussi', r.done() && r.result().ok === false);
    r = mkRun(e); check('retenue juste : ok', r.typeOptional('c1', '1').status === 'ok' && r.typeOptional('c2', '1').status === 'ok' && r.result().errors.length === 0);
    finish(r, e); check('retenues justes : exercice réussi', r.result().ok === true);
    r = mkRun(e); finish(r, e); check('retenues laissées vides : réussi', r.result().ok === true);
    r = mkRun(e);
    check('case facultative sans retenue attendue (c3 : vide) : un chiffre est faux', r.typeOptional('c3', '1').status === 'wrong' && r.result().errors.length === 1);
    check('typeOptional sur une case requise ou inconnue → ignored', r.typeOptional('r0', '4').status === 'ignored' && r.typeOptional('zz', '1').status === 'ignored' && r.typeOptional('t0_0', '1').status === 'ignored');
    check('typeOptional : entrées invalides ignorées', ['a', '', '12', ' '].every(x => r.typeOptional('c1', x).status === 'ignored') && r.result().errors.length === 1);

    /* entrées pathologiques */
    r = mkRun(e); r.type('4'); const before = snap(r);
    check('entrées non chiffre / vide / 2 chiffres → ignored', ['a', '', '12', '-', ' 3', '3 ', '٣', undefined, null, 5].every(x => r.type(x).status === 'ignored'));
    check('… état inchangé', snap(r) === before);
    finish(r, e); const fin = snap(r);
    check('après done, type et typeOptional → ignored, état inchangé', r.type('1').status === 'ignored' && r.type('a').status === 'ignored' && r.typeOptional('c1', '1').status === 'ignored' && snap(r) === fin);
  }

  /* ---- multiplication P3 fixée : 47 × 36 = 1692 (ligne 1 : 282 ; ligne 2 : 141 décalée) ---- */
  {
    const e = ex('mul', 3, ['47', '36']);
    const r = mkRun(e);
    check('mul 47×36 : ordre 2,8,2 puis 0,1,4,1 puis 1692 de droite à gauche', r.grid.order.map(c => c.expected).slice(0, 7).join('') === '2820141' && r.grid.order.length === 11);
    ['2', '8', '2'].forEach(d => r.type(d));
    check('case de décalage requise, attendue 0', r.active().id === 'p1_0' && r.active().expected === '0');
    const w = r.type('1');   // 47×3 = 141 : le chiffre des unités de la ligne 2 posé sans décalage
    check('zéro de décalage oublié : shift-zero', w.status === 'wrong' && w.code === 'shift-zero' && w.msg === CALC_MSG['shift-zero'] && !/0/.test(w.msg), w.code);
    check('table fausse (chiffre des unités du produit)', (() => { const r2 = mkRun(e); const c = r2.active(); const t = c.alt.table; const x = r2.type(t); return x.status === 'wrong' && x.code === 'table'; })());
    check('retenue de multiplication oubliée (4×6+4 = 28, sans retenue 24 → 4)', (() => { const r2 = mkRun(e); r2.type('2'); const x = r2.type('4'); return x.status === 'wrong' && x.code === 'carry-forgot-mul' && x.msg === CALC_MSG['carry-forgot-mul']; })());
  }

  /* ---- soustraction avec chaîne d'emprunt : 5003 − 1234 = 3769 ---- */
  {
    const e = ex('sub', 3, ['5003', '1234']);
    const r = mkRun(e);
    check('sub 5003−1234 : ordre 9,6,7,3', r.grid.order.map(c => c.expected).join('') === '9673');
    const w = r.type('1');   // 4 − 3 posé à l'envers
    check('reversed : message pédagogique (haut moins bas, emprunter), sans chiffre ni ancien texte', /toujours/.test(CALC_MSG.reversed) && /emprunter/.test(CALC_MSG.reversed) && !/\d/.test(CALC_MSG.reversed) && !/mauvais sens/.test(CALC_MSG.reversed), CALC_MSG.reversed);
    check('soustraction à l\'envers : reversed', w.status === 'wrong' && w.code === 'reversed' && w.msg === CALC_MSG.reversed, w.code);
    const rb = mkRun(e); rb.type('9');
    const f = rb.type(String(Number(rb.active().alt['borrow-forgot'])));
    check('emprunt non rendu : borrow-forgot (colonne 2)', f.status === 'wrong' && f.code === 'borrow-forgot' && f.msg === CALC_MSG['borrow-forgot'], f.code);
  }

  /* ---- emprunt écrit : « 1 à côté » (bt) et « nouvelle valeur » (bn), facultatives, mutations de chaque chiffre ---- */
  {
    check('CALC_MSG borrow-same : chiffre barré non diminué, sans chiffre', /barré/.test(CALC_MSG['borrow-same']) && /une dizaine de moins/.test(CALC_MSG['borrow-same']) && !/\d/.test(CALC_MSG['borrow-same']), CALC_MSG['borrow-same']);
    const mutate = (e, label, needAlt = true) => {
      const bad = []; let n = 0, nAlt = 0, nEmpty = 0;
      const g0 = mkRun(e).grid, cells = g0.lines.flatMap(l => l.cells.filter(c => c && (c.kind === 'borrow-ten' || c.kind === 'borrow-new')));
      for (const c0 of cells) for (let d = 0; d <= 9; d++) {
        const r = mkRun(e), c = cellById(r, c0.id), v = String(d), res = r.typeOptional(c.id, v); n++;
        if (v === c.expected) { if (res.status !== 'ok' || r.state(c.id).status !== 'ok' || r.result().errors.length) bad.push('ok ' + c.id + v); continue; }
        const code = c.alt['borrow-same'] === v ? 'borrow-same' : 'generic';
        if (code === 'borrow-same') nAlt++;
        if (c.expected === '') nEmpty++;
        if (res.status !== 'wrong' || res.code !== code || res.msg !== CALC_MSG[code] || /\d/.test(res.msg) || r.state(c.id).status !== 'wrong' || r.state(c.id).value !== v) bad.push('wrong ' + c.id + v + ' ' + res.code);
        finish(r, e); const rs = r.result();
        if (rs.ok !== false || rs.errors.length !== 1 || rs.errors[0].cellId !== c.id || rs.errors[0].code !== code || !r.done()) bad.push('résultat ' + c.id + v);
        /* mutation de l'alt : le diagnostic suit l'alt, rien d'autre */
        if (c.kind === 'borrow-new' && c.expected !== '') { const r2 = mkRun(e), c2 = cellById(r2, c.id); c2.alt = {}; if (r2.typeOptional(c2.id, c.alt['borrow-same']).code !== 'generic') bad.push('alt vidée ' + c.id); const r3 = mkRun(e), c3 = cellById(r3, c.id); c3.alt = { 'borrow-same': c.expected }; if (r3.typeOptional(c3.id, c.expected).status !== 'ok') bad.push('alt = attendu ne doit pas masquer le juste ' + c.id); }
      }
      check(label + ' : ' + n + ' saisies (chaque chiffre dans chaque case bt/bn) : juste = ok, chiffre non diminué = borrow-same, le reste = generic, jamais la valeur', bad.length === 0 && (nAlt > 0 || !needAlt), bad.slice(0, 4).join(' | ') + ' nAlt=' + nAlt);
      return { nEmpty, n };
    };
    const m1 = mutate(ex('sub', 3, ['5003', '1234']), 'sub 5003−1234');
    const m2 = mutate(ex('sub', 1, ['789', '345']), 'sub 789−345 (aucun emprunt : toutes les cases bt/bn attendues vides)', false);
    check('sub 789−345 : cases bt/bn vides attendues, n\'importe quel chiffre est faux (generic)', m2.n > 0 && m2.nEmpty === m2.n, m2.nEmpty + '/' + m2.n);
    const r = mkRun(ex('sub', 3, ['5003', '1234']));
    const w = r.typeOptional('bn1', '0');
    check('bn : « 0 » au lieu de 9 (0 non diminué) → borrow-same, message sans la bonne valeur', w.status === 'wrong' && w.code === 'borrow-same' && w.msg === CALC_MSG['borrow-same'] && !w.msg.includes('9'), JSON.stringify(w));
    check('bt : « 2 » au lieu de 1 → generic', r.typeOptional('bt0', '2').code === 'generic');
    check('bn/bt facultatives : jamais dans order, vide = valide (run parfaite sans elles réussit)', !r.grid.order.some(c => /^b[tn]/.test(c.id)) && (() => { const q = mkRun(ex('sub', 3, ['5003', '1234'])); finish(q, ex('sub', 3, ['5003', '1234'])); return q.result().ok === true; })());
    const r4 = mkRun(ex('sub', 3, ['5003', '1234'])); for (const id of ['bt0', 'bt1', 'bt2']) r4.typeOptional(id, '1'); for (const [id, v] of [['bn1', '9'], ['bn2', '9'], ['bn3', '4']]) r4.typeOptional(id, v);
    finish(r4, ex('sub', 3, ['5003', '1234']));
    check('toutes les cases d\'emprunt justes + résultat juste : réussi', r4.result().ok === true && r4.state('bn3').status === 'ok');
  }

  /* ---- décimaux P5 ---- */
  {
    const e = ex('mul', 5, ['12,45', '6'], 2);   // 1245 × 6 = 7470 → 74,70
    const r = mkRun(e);
    const last = r.grid.order[r.grid.order.length - 1];
    check('P5 mul : dernière case = choix de la virgule', last.kind === 'comma' && r.grid.comma && r.grid.comma.after === 2);
    for (let i = 0; i < r.grid.order.length - 1; i++) r.type(r.active().expected);
    check('P5 : le curseur arrive sur la virgule', r.active().kind === 'comma-choice' && r.active().id === 'comma' && !r.done());
    const w = r.type('1');
    check('virgule mal placée : wrong code comma + msg', w.status === 'wrong' && w.code === 'comma' && w.msg === CALC_MSG.comma && !/2/.test(w.msg), w.code);
    const s = r.type('3');
    check('virgule : second échec revealed, écrit la bonne position, done()', s.status === 'revealed' && r.done() && r.result().errors.length === 1 && r.result().ok === false);
    const r2 = mkRun(e); for (let i = 0; i < r2.grid.order.length - 1; i++) r2.type(r2.active().expected);
    const d = r2.type(String(2));
    check('virgule juste : done, réussi', d.status === 'done' && r2.result().ok === true);
    const r3 = mkRun(ex('add', 5, ['45,36', '27,85'], 2));
    check('P5 add : la virgule n\'est pas une case à taper', r3.grid.order.every(c => c.kind === 'digit'));
    finish(r3, ex('add', 5, ['45,36', '27,85'], 2)); check('P5 add : exercice réussi', r3.result().ok === true);
    const r4 = mkRun(ex('mul', 5, ['1,5', '4'], 1));
    for (let i = 0; i < r4.grid.order.length - 1; i++) r4.type(r4.active().expected);
    check('P5 : 1,5×4 = 6,0 → position 1', r4.type('1').status === 'done' && r4.result().ok === true);
  }

  /* ---- multiplicateur d'un chiffre : la dernière ligne partielle sert de résultat ---- */
  {
    const e = ex('mul', 2, ['468', '7']); const r = mkRun(e);
    check('mul à un chiffre : 468×7 = 3276 → ordre 6,7,2,3', r.grid.order.map(c => c.expected).join('') === '6723');
    const st = []; while (r.active()) st.push(r.type(r.active().expected).status);
    check('mul à un chiffre : done sur la dernière case partielle', st[st.length - 1] === 'done' && st.slice(0, -1).every(x => x === 'ok') && r.result().ok === true);
  }

  /* ---- diagnose ---- */
  {
    const c = { id: 'x', kind: 'digit', expected: '3', alt: { 'carry-forgot': '2', 'carry-doubled': '4' } };
    check('diagnose : valeur présente dans alt', diagnose(c, '2') === 'carry-forgot' && diagnose(c, '4') === 'carry-doubled');
    check('diagnose : generic sinon', diagnose(c, '9') === 'generic' && diagnose(c, '3') === 'generic' && diagnose({ alt: {} }, '1') === 'generic' && diagnose({}, '1') === 'generic');
  }

  /* ---- retours exploitables par l'écran : msg au second échec, state/value, diagnose déterministe, étape virgule neutre ---- */
  {
    const e = ex('add', 2, ['478', '356']);
    let r = mkRun(e); r.type('4');
    check('state initial : pending, valeur vide', JSON.stringify(r.state('r1')) === '{"status":"pending","value":""}' && r.state('r0').status === 'ok' && r.state('r0').value === '4' && r.state('inconnu').status === 'pending');
    const w = r.type('2');
    const c1 = cellById(r, 'r1');
    check('première erreur : cell.state wrong, cell.value = saisie, state() cohérent', c1.state === 'wrong' && c1.value === '2' && r.state('r1').status === 'wrong' && r.state('r1').value === '2' && w.cell.state === 'wrong' && w.cell.value === '2');
    const rv = r.type('9');
    check('revealed : code + msg du diagnostic de la saisie (generic ici), jamais vides', rv.status === 'revealed' && rv.code === 'generic' && rv.msg === CALC_MSG.generic && rv.cell.id === 'r1');
    const rq = mkRun(e); rq.type('4'); rq.type('9'); const rv2 = rq.type('4');
    check('revealed : msg du code nommé de la seconde saisie (carry-doubled)', rv2.status === 'revealed' && rv2.code === 'carry-doubled' && rv2.msg === CALC_MSG['carry-doubled'] && rq.result().errors[0].code === 'generic');
    check('revealed : state() = revealed + bonne valeur', r.state('r1').status === 'revealed' && r.state('r1').value === '3' && c1.state === 'revealed' && c1.value === '3');
    r = mkRun(e); r.type('4'); r.type('2'); r.type('3');
    check('juste au second essai : state ok + valeur juste', r.state('r1').status === 'ok' && r.state('r1').value === '3');
    /* retenues facultatives */
    r = mkRun(e);
    const wo = r.typeOptional('c1', '0');
    check('retenue fausse : wrong, cell.state wrong, state() wrong + saisie', wo.status === 'wrong' && wo.cell.state === 'wrong' && wo.cell.value === '0' && r.state('c1').status === 'wrong' && r.state('c1').value === '0' && cellById(r, 'c1').state === 'wrong');
    const sn = snap(r);
    check('typeOptional(id, \'\') sur une retenue fausse : ignored, état inchangé et cohérent', r.typeOptional('c1', '').status === 'ignored' && snap(r) === sn && r.state('c1').status === 'wrong' && r.state('c1').value === '0' && r.result().errors.length === 1);
    r.typeOptional('c1', '1');
    check('retenue corrigée : state ok + valeur', r.state('c1').status === 'ok' && r.state('c1').value === '1');
    check('retenue jamais touchée : pending', r.state('c2').status === 'pending' && r.state('c2').value === '');
  }
  {
    /* diagnose : en cas de collision, le premier code dans l'ordre des clés gagne */
    const c = { alt: { 'carry-forgot': '5', 'carry-doubled': '5', reversed: '5' } };
    check('diagnose : collision → premier code', diagnose(c, '5') === 'carry-forgot' && diagnose({ alt: { reversed: '5', 'borrow-forgot': '5' } }, '5') === 'reversed');
    check('diagnose : valeur numérique comparée comme chaîne', diagnose({ alt: { table: '7' } }, 7) === 'table');
  }
  {
    /* étape finale P5 : active() neutre, sans la bonne position */
    const e = ex('mul', 5, ['12,45', '6'], 2);   // 74,70 → 4 chiffres + 7470 : R = 4, positions 1..3
    const r = mkRun(e); advance(r, r.grid.order.length - 1, e);
    const a = r.active();
    check('étape virgule : objet neutre { id comma, kind comma-choice, slots }', a.id === 'comma' && a.kind === 'comma-choice' && a.slots === 3 && Object.keys(a).sort().join() === 'id,kind,slots', JSON.stringify(a));
    check('étape virgule : active() identique quelle que soit la bonne position', (() => { const r2 = mkRun(ex('mul', 5, ['1,245', '6'], 3)); advance(r2, r2.grid.order.length - 1, ex('mul', 5, ['1,245', '6'], 3)); const b = r2.active(); return b.kind === 'comma-choice' && b.id === 'comma' && Object.keys(b).sort().join() === 'id,kind,slots' && b.slots === 3; })());
    check('étape virgule : pas de fuite dans l\'état', r.state('comma').status === 'pending' && r.state('comma').value === '' && r.state('cs2').status === 'pending');
    const w = r.type('1');
    check('virgule fausse : cell neutre, grille inchangée, state(comma) = saisie', w.status === 'wrong' && w.cell.id === 'comma' && w.cell.kind === 'comma-choice' && !('expected' in w.cell) && r.state('comma').status === 'wrong' && r.state('comma').value === '1' && cellById(r, 'cs2').value === undefined && cellById(r, 'cs2').state === undefined);
    const rv = r.type('3');
    check('virgule révélée : cell neutre, msg présent, state(comma) = revealed + position', rv.status === 'revealed' && rv.msg === CALC_MSG.comma && rv.cell.kind === 'comma-choice' && r.state('comma').status === 'revealed' && r.state('comma').value === '2' && r.result().errors[0].cellId === 'comma');
    const r3 = mkRun(e); advance(r3, r3.grid.order.length - 1, e);
    const ok = r3.type('2');
    check('virgule juste : done, cell neutre, state ok', ok.status === 'done' && ok.cell.kind === 'comma-choice' && r3.state('comma').status === 'ok' && r3.active() === null);
  }

  /* ---- 200 exercices, tous paliers et opérations ---- */
  {
    const rng = lcg(65), bad = [];
    let nOpt = 0, nMsg = 0, nAlt = 0, nEx = 0;
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const op = CALC_OPS[i % 3], p = 1 + (Math.floor(i / 3) % CALC_MAXP), e = genOp(op, p, rng);
      nEx++;
      const n = createRun(e).grid.order.length;
      /* run parfaite */
      let r = mkRun(e), sts = [];
      while (r.active()) sts.push(r.type(goodFor(r.active(), e)).status);
      if (!(sts.length === n && sts.slice(0, -1).every(x => x === 'ok') && sts[n - 1] === 'done' && r.done() && r.result().ok === true && r.result().errors.length === 0)) bad.push('parfaite ' + e.terms + ' ' + sts);
      /* parfaite avec toutes les retenues justes */
      r = mkRun(e);
      for (const l of r.grid.lines) for (const c of l.cells) if (c && c.optional) { nOpt++; if (c.expected !== '' && r.typeOptional(c.id, c.expected).status !== 'ok') bad.push('opt ok ' + c.id); }
      finish(r, e); if (!r.result().ok) bad.push('parfaite+retenues ' + e.terms);
      /* une erreur injectée à chaque case, une par run */
      for (let k = 0; k < n; k++) {
        r = mkRun(e); let j = 0, inj = null;
        while (r.active()) { const c = r.active(); if (j === k) { const w = r.type(wrongFor(c, e)); inj = c.kind === 'comma-choice' ? 'comma' : c.id; if (w.status !== 'wrong' || !w.code || !w.msg || r.active().id !== c.id) bad.push('wrong ' + e.terms + c.id); } r.type(goodFor(c, e)); j++; }
        const res = r.result();
        if (res.ok !== false || res.errors.length !== 1 || res.errors[0].cellId !== inj || !r.done()) bad.push('inj ' + e.terms + ' ' + k);
      }
      /* une erreur à chaque case dans la même run */
      r = mkRun(e); while (r.active()) { const c = r.active(); r.type(wrongFor(c, e)); r.type(goodFor(c, e)); }
      if (r.result().ok !== false || r.result().errors.length !== n || new Set(r.result().errors.map(x => x.cellId)).size !== n) bad.push('toutes ' + e.terms);
      /* double échec partout : tout révélé, une erreur par case */
      r = mkRun(e); const stR = []; while (r.active()) { const c = r.active(), w = wrongFor(c, e); stR.push(r.type(w).status, r.type(w).status); }
      if (r.result().errors.length !== n || stR.some((x, q) => q % 2 === 0 ? x !== 'wrong' : x !== 'revealed') || !r.done()) bad.push('revealed ' + e.terms);
      /* erreur sur une retenue facultative : non réussi */
      r = mkRun(e); const oc = []; for (const l of r.grid.lines) for (const c of l.cells) if (c && c.optional) oc.push(c);
      if (oc.length) { const c = oc[0], v = c.expected === '' ? '1' : String((Number(c.expected) + 1) % 10); r.typeOptional(c.id, v); finish(r, e); if (r.result().ok !== false || r.result().errors.length !== 1) bad.push('opt faux ' + e.terms); }
      /* les messages ne contiennent jamais la bonne valeur ; toutes les alt sont diagnostiquées */
      r = mkRun(e);
      for (const c of r.grid.order) {
        for (const key of Object.keys(c.alt || {})) {
          nAlt++;
          if (!(key in CALC_MSG)) bad.push('clé sans msg ' + key);
          const rr = mkRun(e); advance(rr, r.grid.order.indexOf(c), e);
          const w = rr.type(c.alt[key]);
          nMsg++;
          if (w.status !== 'wrong' || w.code !== key || w.msg !== CALC_MSG[key] || (c.kind !== 'comma' && w.msg.includes(c.expected))) bad.push('alt ' + key + ' ' + e.terms + c.id);
          seen.add(key);
        }
        const rr = mkRun(e); advance(rr, r.grid.order.indexOf(c), e);
        const w = rr.type(wrongFor(c, e));
        if (w.status !== 'wrong' || typeof w.msg !== 'string' || (c.kind !== 'comma' && w.msg.includes(c.expected)) || /\d/.test(w.msg)) bad.push('msg ' + e.terms + c.id);
      }
    }
    check('200 exercices : runs parfaites, erreurs injectées, révélations (aucun écart)', bad.length === 0, bad.slice(0, 5).join(' | '));
    check('200 exercices : retenues facultatives et diagnostics bien exercés', nOpt > 500 && nAlt > 300, nOpt + ' ' + nAlt);
    check('200 exercices : tous les diagnostics d\'alt rencontrés (add/sub/mul)', ['carry-forgot', 'carry-doubled', 'borrow-forgot', 'reversed', 'table', 'carry-forgot-mul', 'shift-zero'].every(k => seen.has(k)), [...seen].join());
  }

  /* ---- rafales de frappes aléatoires : l'invariant tient toujours ---- */
  {
    const rng = lcg(6565), bad = [];
    const junk = ['a', '', '12', '-', ' ', '99', 'é', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    for (let it = 0; it < 120; it++) {
      const op = CALC_OPS[it % 3], p = 1 + (Math.floor(it / 3) % CALC_MAXP), e = genOp(op, p, rng), r = mkRun(e);
      const n = r.grid.order.length, optIds = []; for (const l of r.grid.lines) for (const c of l.cells) if (c && c.optional) optIds.push(c.id);
      let resolved = 0, lastDone = false;
      for (let k = 0; k < 100; k++) {
        const u = rng(), before = r.done() ? snap(r) : null;
        let res;
        if (u < 0.12 && optIds.length) res = r.typeOptional(optIds[Math.floor(rng() * optIds.length)], junk[Math.floor(rng() * junk.length)]);
        else {
          const c = r.active(), good = rng() < 0.55 && c ? goodFor(c, e) : junk[Math.floor(rng() * junk.length)];
          res = r.type(good);
          if (res.status === 'ok' || res.status === 'revealed' || res.status === 'done') resolved++;
        }
        if (before !== null && (res.status !== 'ignored' || snap(r) !== before)) bad.push('après done ' + it + ':' + k);
        const ids = r.result().errors.map(x => x.cellId);
        if (new Set(ids).size !== ids.length) bad.push('doublon ' + it);
        if (r.done() !== (resolved === n)) bad.push('done() incohérent ' + it + ':' + k + ' ' + resolved + '/' + n);
        if (r.done() && r.active() !== null) bad.push('active après done ' + it);
        if (!r.done() && !r.active()) bad.push('pas de case active ' + it);
        if (lastDone && !r.done()) bad.push('done réversible ' + it);
        if (res.status === 'done' && !r.done()) bad.push('statut done sans done() ' + it);
        lastDone = r.done();
      }
      const res = r.result();
      if (r.done() && res.ok !== (res.errors.length === 0)) bad.push('ok incohérent ' + it);
      if (!r.done() && res.ok) bad.push('ok avant la fin ' + it);
    }
    check('rafales : 120 × 100 frappes aléatoires, invariants tenus', bad.length === 0, bad.slice(0, 5).join(' | '));
  }
  done();
})();
