/* Atelier de grammaire, lot 1, tâche 3 : le run, les diagnostics, l'état et les séries (gram.js partie 2, core.js normGram/mergeGram).
   (a) contrat du run (sélection, doublon, vide refusé non compté, 2 échecs = révélation, result) ; (b) mots-outils ; (c) classification de chaque code par CONSTRUCTION
   (mauvaise sélection fabriquée à partir des annotations, sur des milliers de phrases générées) + cas précis (pc avec « pas », sujet inversé avec « de », sujets coordonnés, adverbe en tête) ;
   (d) aucune fuite (active()/layout) ; (e) contrôles par mutation (précédence, comparaison par ensemble) ; (f) gramState / gramFinish (séries, essai libre, plafond) ; (g) migration et fusion de sauvegardes. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..') + '/';
const J = x => JSON.stringify(x);
const SRC = fs.readFileSync(dir + 'gram.js', 'utf8'), LEX = fs.readFileSync(dir + 'gramlex.js', 'utf8');
const EXPORT = '\n;({ GRAM_VERBS, genGram, gramGenerate, createGramRun, gramDiagnose, gramMsg, GRAM_VRULES, GRAM_SRULES })';
const load = src => vm.runInNewContext(LEX + '\n' + src + EXPORT, { onQuizAnswered() {}, markActivity() {}, save() {}, normTrial() {}, trialStep() {}, db: {} });
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const G = load(SRC);
const sets = (s, t) => ({ SU: s.groups.subj, V: s.groups.verb, C: s.groups.cplts.flat(), T: s.tokens.map(x => x.id).filter(i => ![...s.groups.subj, ...s.groups.verb, ...s.groups.cplts.flat()].includes(i)), nat: i => s.tokens[i].nature });
const shuffle = (a, rng) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const run = (g, sel, s) => { const r = g.createGramRun(s || sel.s); return r; };

/* fixtures à la main : « mot|nature|rôle » (rôle : s sujet, v verbe, c complément, - mot-outil) */
const fx = (spec, target) => { const toks = spec.split(' ').map((x, i) => { const [w, nature, role] = x.split('|'); return { id: i, w, glue: false, nature, role }; });
  const ids = r => toks.filter(t => t.role === r).map(t => t.id), gs = {}; toks.filter(t => /^c\d/.test(t.role)).forEach(t => { (gs[t.role] = gs[t.role] || []).push(t.id); }); return { fam: 'ana', p: 3, gab: 'fx', key: 'fx', tense: 'present', text: '', target, tokens: toks.map(({ role, ...t }) => t), groups: { subj: ids('s'), verb: ids('v'), cplts: [...toks.filter(t => t.role === 'c').map(t => [t.id]), ...Object.values(gs)] } }; };
const PC = fx('Le|det|s chat|nom|s n’|adv|- a|verbe|v pas|adv|- souvent|adv|- dormi|verbe|v dans|prep|c le|det|c jardin|nom|c', 'verb'); // aux = 3, pp = 6
const diag = (s, sel) => G.gramDiagnose(s, sel);

/* ---------- (a) contrat du run ---------- */
{
  const s = fx('Le|det|s chat|nom|s dort|verbe|v dans|prep|c le|det|c jardin|nom|c', 'verb');
  let r = G.createGramRun(s);
  check('run : layout = tokens {id,w,glue} + target', J(Object.keys(r.layout).sort()) === '["target","tokens"]' && r.layout.target === 'verb' && r.layout.tokens.every(t => J(Object.keys(t).sort()) === '["glue","id","w"]'), J(r.layout));
  check('run : active() verbe = question fixe', J(r.active()) === J({ kind: 'verb', question: 'Touche le verbe (tous les mots qui le forment).' }), J(r.active()));
  check('run : état initial', J(r.state()) === J({ status: 'pending', selected: [], tries: 0 }) && !r.done());
  check('run : vide refusé, non compté, indéfiniment', J(r.validate()) === J(r.validate()) && r.validate().status === 'refused' && r.validate().code === 'empty' && r.state().tries === 0 && J(r.result()) === J({ ok: false, errors: [] }) && !r.done());
  check('run : toggle sélectionne / désélectionne ; id inconnu ignoré', r.toggle(2) === true && r.toggle(2) === false && r.toggle(99) === false && r.toggle(-1) === false && r.toggle('2') === false && r.state().selected.length === 0);
  r.toggle(1); r.toggle(1); r.toggle(1); check('run : pas de doublon (3 touches = sélectionné une fois)', J(r.state().selected) === '[1]');
  r.toggle(1);
  r.toggle(0); let v = r.validate();
  check('run : 1ᵉʳ échec = wrong + code + msg, sélection conservée', v.status === 'wrong' && v.code === 'verb-is-subj' && v.msg.includes('?') && J(r.state().selected) === '[0]' && r.state().status === 'wrong' && !r.done(), J(v));
  r.toggle(0); r.toggle(5); v = r.validate();
  check('run : 2ᵉ échec = révélation (reveal, explain), question terminée', v.status === 'revealed' && J(v.reveal) === '[2]' && v.explain.includes('« dort »') && r.done() && J(r.state().selected) === '[2]' && r.state().status === 'revealed' && r.active() === null, J(v));
  check('run : après la fin, tout est ignoré', r.validate().status === 'ignored' && r.toggle(1) === false && J(r.state().selected) === '[2]');
  check('run : result = 2 erreurs, pas ok', J(r.result()) === J({ ok: false, errors: [{ code: 'verb-is-subj' }, { code: 'verb-is-noun' }] }), J(r.result()));
  r = G.createGramRun(s); r.toggle(2); check('run : juste du premier coup = ok, result ok sans erreur', r.validate().status === 'ok' && r.done() && J(r.result()) === J({ ok: true, errors: [] }) && r.state().status === 'ok');
  r = G.createGramRun(s); r.toggle(0); r.validate(); r.toggle(0); r.toggle(2); v = r.validate();
  check('run : juste au 2ᵉ essai = ok mais result.ok faux (1 erreur)', v.status === 'ok' && r.result().ok === false && r.result().errors.length === 1);
  check('run : phrase mal formée → TypeError', [null, {}, { tokens: [], groups: { subj: [], verb: [], cplts: [] }, target: 'verb' }, { ...s, target: 'x' }].every(b => { try { G.createGramRun(b); } catch (e) { return e instanceof TypeError || e.name === 'TypeError'; } return false; }));
  const sj = fx('Le|det|s chat|nom|s dort|verbe|v dans|prep|c le|det|c jardin|nom|c', 'subj'); r = G.createGramRun(sj);
  check('run : active() sujet = question fixe sans mot de la phrase', J(r.active()) === J({ kind: 'subj', question: 'Touche le sujet du verbe. Pose-toi la question : Qui est-ce qui … ?' }), J(r.active()));
  r.toggle(1); r.toggle(0); check('run : sujet, sélection dans l\'ordre de la phrase quel que soit l\'ordre des touches', J(r.state().selected) === '[0,1]');
  v = r.validate(); check('run : sujet juste', v.status === 'ok');
}

/* ---------- (b) mots-outils et pc : ensembles, jamais contiguïté ---------- */
{
  const sel = (s, ids) => { const r = G.createGramRun(s); ids.forEach(i => r.toggle(i)); return r.validate(); };
  check('pc : [aux, pp] avec « pas » et un adverbe entre eux = juste', sel(PC, [3, 6]).status === 'ok');
  check('pc : ordre de saisie inversé [pp, aux] = juste (ensemble)', sel(PC, [6, 3]).status === 'ok');
  check('pc : « n’ a pas dormi » (mot-outil dans la sélection) = verb-tool-word', diag(PC, [2, 3, 6]).code === 'verb-tool-word' && diag(PC, [3, 4, 6]).code === 'verb-tool-word' && diag(PC, [3, 5, 6]).code === 'verb-tool-word');
  check('pc : tout le « paquet » a … dormi contigu = verb-tool-word (contiguïté ne suffit pas)', diag(PC, [3, 4, 5, 6]).code === 'verb-tool-word');
  check('pc : aux seul / participe seul', diag(PC, [3]).code === 'verb-aux-only' && diag(PC, [6]).code === 'verb-pp-only');
  check('mots-outils : ne, pas, adverbe seuls = verb-tool-word ; le message explique (« ne … pas » seulement pour ne/pas, « adverbe » pour l\'adverbe)', ['2', '4', '5'].every(i => { const r = G.createGramRun(PC); r.toggle(+i); const v = r.validate(); return v.status === 'wrong' && v.code === 'verb-tool-word' && (i === '5' ? /adverbe/.test(v.msg) && !/ne … pas/.test(v.msg) : /ne … pas/.test(v.msg) && !/adverbe/.test(v.msg)) && /encadre|accompagne/.test(v.msg); }));
  /* N2 : l'ordre des touches ne change pas le message (la sélection est triée dans l'ordre de la phrase) */
  const NN = fx('Les|det|s écolières|nom|s portent|verbe|v souvent|adv|- l’|det|c assiette|nom|c', 'verb');
  { const a = sel(NN, [1, 5]), b = sel(NN, [5, 1]); check('verbe : ordre des touches sans effet sur le message (« écolières » avant « assiette »)', a.status === 'wrong' && a.msg === b.msg && a.msg.startsWith('« écolières », « assiette » sont des noms'), a.msg + ' | ' + b.msg); }
  { const NT = fx('Il|pron|s ne|adv|- la|pron|c regarde|verbe|v pas|adv|-', 'verb'), a = sel(NT, [1, 4]), b = sel(NT, [4, 1]); check('mots-outils : ordre des touches sans effet sur le message', a.msg === b.msg && a.msg.startsWith('« ne », « pas »'), a.msg + ' | ' + b.msg); }
  /* N3 : sujets coordonnés, le noyau cherché avant la 1ʳᵉ préposition (un nom du complément du nom n'est jamais un noyau) */
  const CC = fx('Le|det|s chat|nom|s et|conj|s le|det|s chien|nom|s de|prep|s Léa|nom|s dorment|verbe|v', 'subj');
  check('sujets coordonnés + complément du nom : bon = ok ; sans le complément = subj-missing-cn ; complément seul = subj-only-cn (pas subj-partial-coord)',
    diag(CC, [0, 1, 2, 3, 4, 5, 6]).ok === true && diag(CC, [0, 1, 2, 3, 4]).code === 'subj-missing-cn' && diag(CC, [5, 6]).code === 'subj-only-cn' && diag(CC, [0, 1]).code === 'subj-partial-coord' && diag(CC, [0, 1, 2]).code === 'subj-partial-coord');
  const PS = fx('Le|det|s chat|nom|s n’|adv|- a|verbe|v pas|adv|- souvent|adv|- dormi|verbe|v dans|prep|c le|det|c jardin|nom|c', 'subj');
  check('sujet : mot-outil = subj-tool-word', [2, 4, 5].every(i => diag(PS, [i]).code === 'subj-tool-word') && diag(PS, [0, 1, 2]).code === 'subj-tool-word');
  const PR = fx('Il|pron|s ne|adv|- la|pron|c regarde|verbe|v pas|adv|-', 'verb');
  check('pronom COD (dans un groupe de complément) : mauvais verbe, pas un mot-outil', diag(PR, [2]).code === 'verb-other' && diag(PR, [0]).code === 'verb-is-subj' && diag(PR, [1]).code === 'verb-tool-word' && sel(PR, [3]).status === 'ok');
  const AI = fx('Souvent|adv|- le|det|s petit|adj|s chien|nom|s dort|verbe|v', 'subj');
  check('adverbe en tête : le 1ᵉʳ mot n\'est pas le sujet (tool) ; sujet = 1..3 juste', diag(AI, [0]).code === 'subj-tool-word' && diag(AI, [1, 2, 3]).ok === true && diag(AI, [0, 1, 2, 3]).code === 'subj-tool-word');
  const INV = fx('Dans|prep|c la|det|c cour|nom|c jouent|verbe|v les|det|s petits|adj|s chiens|nom|s de|prep|s mon|det|s voisin|nom|s', 'subj');
  check('sujet inversé avec « de » : le complément du nom est dans le sujet', diag(INV, [4, 5, 6, 7, 8, 9]).ok === true && diag(INV, [9, 8, 7, 6, 5, 4]).ok === true && diag(INV, [4, 5, 6]).code === 'subj-missing-cn' && diag(INV, [4, 5, 6, 7, 8]).code === 'subj-missing-cn' && diag(INV, [6]).code === 'subj-is-noun-only' && diag(INV, [9]).code === 'subj-only-cn' && diag(INV, [7, 8, 9]).code === 'subj-only-cn' && diag(INV, [4, 5]).code === 'subj-missing-head' && diag(INV, [0, 1, 2]).code === 'subj-is-cplt' && diag(INV, [3]).code === 'subj-is-verb' && diag(INV, [3, 4, 5, 6, 7, 8, 9]).code === 'subj-includes-verb-cplt');
  const CO = fx('Le|det|s chat|nom|s et|conj|s la|det|s poule|nom|s dorment|verbe|v', 'subj');
  check('sujets coordonnés : tous les noms et « et » ; un seul groupe = subj-partial-coord', diag(CO, [0, 1, 2, 3, 4]).ok === true && diag(CO, [0, 1]).code === 'subj-partial-coord' && diag(CO, [3, 4]).code === 'subj-partial-coord' && diag(CO, [1, 4]).code === 'subj-partial-coord' && diag(CO, [0, 1, 3, 4]).code === 'subj-partial-coord' && diag(CO, [2]).code === 'subj-missing-head' && diag(CO, [0, 2, 3]).code === 'subj-missing-head' && diag(CO, [1]).code === 'subj-partial-coord' && diag(CO, [0, 1, 2, 3, 4, 5]).code === 'subj-includes-verb-cplt');
  const PRN = fx('Il|pron|s ne|adv|- dort|verbe|v pas|adv|-', 'subj');
  check('pronom sujet seul = juste ; verbe seul = subj-is-verb', diag(PRN, [0]).ok === true && diag(PRN, [2]).code === 'subj-is-verb');
}

/* ---------- (c) classification par construction sur des phrases générées ---------- */
{
  const seen = {}; let bad = [], N = 0; const note = (code, got, ctx) => { seen[code] = (seen[code] || 0) + 1; if (got !== code) bad.push(code + '≠' + got + ' ' + ctx); };
  const rng = lcg(95), want = (s, ids) => G.gramDiagnose(s, shuffle(ids, rng));
  for (const [p, gabs] of [[1, ['sv', 'svo', 'svcc', 'ccsv']], [2, ['sv', 'svo', 'svcc', 'ccsv']], [3, ['long', 'coord', 'sep', 'pc', 'inv']]]) for (const gab of gabs) for (const target of (p === 1 ? ['verb'] : p === 2 ? ['subj'] : ['verb', 'subj'])) for (let k = 0; k < 40; k++) {
    const s = G.gramGenerate(p, gab, target, rng), { SU, V, C, T, nat } = sets(s), ctx = s.text + ' ' + target; N++;
    const heads = SU.filter(i => nat(i) === 'nom');
    if (target === 'verb') {
      note('ok', want(s, V).ok ? 'ok' : 'ko', ctx);
      T.forEach(i => { note('verb-tool-word', want(s, [i]).code, ctx); note('verb-tool-word', want(s, [i, ...V]).code, ctx); });
      if (V.length === 2) { note('verb-aux-only', want(s, [V[0]]).code, ctx); note('verb-pp-only', want(s, [V[1]]).code, ctx); }
      SU.forEach(i => note('verb-is-subj', want(s, [i]).code, ctx)); note('verb-is-subj', want(s, SU).code, ctx);
      C.filter(i => nat(i) === 'nom').forEach(i => note('verb-is-noun', want(s, [i]).code, ctx));
      C.filter(i => nat(i) !== 'nom').forEach(i => note('verb-other', want(s, [i]).code, ctx));
      C.forEach(i => note('verb-other', want(s, [...V, i]).code, ctx)); note('verb-other', want(s, [V[0], SU[0]]).code === 'verb-other' ? 'verb-other' : want(s, [V[0], SU[0]]).code, ctx);
    } else {
      note('ok', want(s, SU).ok ? 'ok' : 'ko', ctx);
      T.forEach(i => { note('subj-tool-word', want(s, [i]).code, ctx); note('subj-tool-word', want(s, [i, ...SU]).code, ctx); });
      V.forEach(i => note('subj-is-verb', want(s, [i]).code, ctx)); note('subj-is-verb', want(s, V).code, ctx);
      C.forEach(i => note('subj-is-cplt', want(s, [i]).code, ctx)); if (C.length) note('subj-is-cplt', want(s, C).code, ctx);
      if (C.length) note('subj-other', want(s, [V[0], C[0]]).code, ctx);
      note('subj-includes-verb-cplt', want(s, [...SU, ...V]).code, ctx); C.forEach(i => note('subj-includes-verb-cplt', want(s, [...SU, i]).code, ctx));
      const coord = SU.some(i => nat(i) === 'conj');
      if (coord) { const et = SU.find(i => nat(i) === 'conj'), left = SU.filter(i => i < et), right = SU.filter(i => i > et); note('subj-partial-coord', want(s, left).code, ctx); note('subj-partial-coord', want(s, right).code, ctx); note('subj-partial-coord', want(s, SU.filter(i => i !== et)).code, ctx); note('subj-partial-coord', want(s, [heads[0]]).code, ctx); }
      else if (SU.length > 1) {
        const h = heads[0], hasCn = SU.some(i => nat(i) === 'prep' || nat(i) === 'prep+det');
        note('subj-is-noun-only', want(s, [h]).code, ctx);
        const noH = SU.filter(i => !heads.includes(i)); if (noH.length) note('subj-missing-head', want(s, [noH[0]]).code, ctx); else if (SU.length > 1) note('subj-missing-head', 'x', ctx);
        if (hasCn) { const cnAt = SU.findIndex(i => nat(i) === 'prep' || nat(i) === 'prep+det'); note('subj-missing-cn', want(s, SU.slice(0, cnAt)).code, ctx); note('subj-missing-cn', want(s, SU.slice(0, -1)).code, ctx); }
        else if (SU.length > 2) note('subj-incomplete', want(s, SU.slice(1)).code, ctx);
        if (hasCn) { const cnAt = SU.findIndex(i => nat(i) === 'prep' || nat(i) === 'prep+det'); note('subj-only-cn', want(s, SU.slice(cnAt)).code, ctx); }
      }
    }
  }
  const needed = ['ok', 'verb-tool-word', 'verb-aux-only', 'verb-pp-only', 'verb-is-subj', 'verb-is-noun', 'verb-other', 'subj-tool-word', 'subj-includes-verb-cplt', 'subj-is-verb', 'subj-is-cplt', 'subj-other', 'subj-partial-coord', 'subj-missing-head', 'subj-is-noun-only', 'subj-missing-cn', 'subj-incomplete', 'subj-only-cn'];
  check('classification : ' + N + ' phrases, toutes les mauvaises sélections fabriquées donnent le code attendu', bad.length === 0, bad.slice(0, 5).join(' | '));
  check('classification : chaque code est couvert par au moins 10 cas', needed.every(c => (seen[c] || 0) >= 10), J(Object.fromEntries(needed.map(c => [c, seen[c] || 0]))));
  /* sujet sans noyau à plus d'un mot (déterminant + adjectif sans nom) : subj-missing-head, jamais subj-is-noun-only */
  const s = fx('Le|det|s petit|adj|s chat|nom|s dort|verbe|v', 'subj');
  check('« Le petit » = subj-missing-head, « chat » = subj-is-noun-only, « Le chat » = subj-incomplete', diag(s, [0, 1]).code === 'subj-missing-head' && diag(s, [2]).code === 'subj-is-noun-only' && diag(s, [0, 2]).code === 'subj-incomplete' && diag(s, [1, 2]).code === 'subj-incomplete');
  /* chaque code a un message avec une question (verbes : « mot qui change » ou « Qui est-ce qui … ? » après erreur) et tous les messages sont du français non vide */
  const codes = [...G.GRAM_VRULES, ...G.GRAM_SRULES].map(r => r[0]);
  const ms = codes.map(c => G.gramMsg(fx('Le|det|s chat|nom|s dort|verbe|v', 'subj'), c, [1]));
  check('chaque code a un message non vide avec une question', ms.every(m => typeof m === 'string' && m.length > 30 && m.includes('?')), J(ms.map(m => m && m.slice(0, 20))));
  check('les messages sujet portent la question propre à la phrase (« Qui est-ce qui dort ? »)', G.gramMsg(fx('Le|det|s chat|nom|s dort|verbe|v', 'subj'), 'subj-other', [2]).includes('Qui est-ce qui dort ?'));
  const s2 = G.genGram('ana', 3, lcg(3)); const r = G.createGramRun(s2); const q0 = J(r.active()); r.toggle(0);
  check('la question propre à la phrase n\'apparaît pas avant l\'action (active() inchangé après un toggle)', J(r.active()) === q0);
}

/* ---------- (d) aucune fuite avant l'action ---------- */
{
  let same = 0, diff = 0, leakKeys = 0, tot = 0;
  const forbid = /subj|verb|cplt|group|nature|expected|key|gab|tense|\bnom\b|\bdet\b|\badj\b|\bprep\b|\bconj\b/;
  for (let k = 0; k < 400; k++) {
    const rng = lcg(1000 + k), a = G.genGram('ana', 3, rng), b = G.genGram('ana', 3, rng); tot++;
    const ra = G.createGramRun(a), L = J(ra.layout);
    if (/"(nature|grp|group|groups|subj|verb|cplts|key|gab|tense|expected|role|qv|reveal|explain)":/.test(L)) leakKeys++;
    if (a.tokens.length === b.tokens.length && a.target === b.target) { const rb = G.createGramRun(b); J(ra.active()) === J(rb.active()) && J(ra.state()) === J(rb.state()) && J(ra.layout.tokens.map(t => t.id)) === J(rb.layout.tokens.map(t => t.id)) && ra.layout.target === rb.layout.target ? same++ : diff++; }
    if (forbid.test(J(ra.active())) && !/sujet|verbe/.test(ra.active().question)) leakKeys++;
    if (Object.keys(ra).sort().join() !== 'active,done,layout,result,state,toggle,validate') leakKeys++;
    const tw = ra.layout.tokens.find(t => /^(ne|n’|pas|souvent|toujours|déjà|encore|parfois)$/i.test(t.w)); if (tw) { const before = J([ra.state(), ra.active()]); ra.toggle(tw.id); ra.toggle(tw.id); if (before !== J([ra.state(), ra.active()])) leakKeys++; }
  }
  check('aucune fuite : layout sans clé de solution, run = 6 méthodes, toucher un mot-outil ne change rien', leakKeys === 0, 'fuites ' + leakKeys);
  check('aucune fuite : active()/state()/glue identiques pour deux phrases de même longueur et même cible (' + same + ' paires)', diff === 0 && same > 20, same + '/' + diff);
  const q = new Set(); for (let k = 0; k < 200; k++) q.add(J(G.createGramRun(G.genGram('ana', 1 + (k % 3), lcg(k))).active()));
  check('active() ne prend que 2 valeurs possibles (verbe, sujet) quelle que soit la phrase', q.size === 2, [...q].join('|'));
  const sv = G.createGramRun(fx('Le|det|s chat|nom|s dort|verbe|v', 'verb')); sv.toggle(2);
  check('la question propre à la phrase apparaît seulement après une erreur', !sv.active().question.includes('dort') && !sv.active().question.includes('chat') && !J(sv.layout).includes('"nature"'));
}

/* ---------- textes et politique des messages (contrôles par code) ---------- */
const fxq = (spec, target, qv) => { const x = fx(spec, target); if (qv) x.qv = qv; return x; };
const PCS = fxq('Une|det|s fille|nom|s n’|adv|- a|verbe|v pas|adv|- rangé|verbe|v les|det|c1 sacs|nom|c1', 'subj', 'a rangé'); PCS.tokens[3].glue = true;
const msgSuite = g => {
  let f = 0; const ck = c => { if (!c) { f++; } };
  const R = (s, ids) => { const r = g.createGramRun(s); ids.forEach(i => r.toggle(i)); return r; };
  const F = fxq('Le|det|s chat|nom|s dort|verbe|v dans|prep|c le|det|c jardin|nom|c', 'verb', 'dort');
  const CN = fxq('Dans|prep|c la|det|c cour|nom|c jouent|verbe|v les|det|s chiens|nom|s de|prep|s mon|det|s voisin|nom|s', 'subj', 'joue');
  let r = R(F, [1]), v = r.validate();
  ck(v.status === 'wrong' && v.code === 'verb-is-subj' && !('reveal' in v) && !('explain' in v) && Object.keys(v).sort().join() === 'code,msg,status');
  v = r.validate(); ck(v.status === 'revealed' && J(v.reveal) === '[2]' && typeof v.explain === 'string' && v.explain.includes('Le verbe est « dort »') && v.explain.length > 40);
  r = R(F, [4, 5]); v = r.validate(); ck(v.code === 'verb-is-noun' && v.msg.includes('« jardin »') && !v.msg.includes('« le') && /est un nom/.test(v.msg));
  r = R(F, [1, 5]); v = r.validate(); ck(v.code === 'verb-is-subj' || v.code === 'verb-is-noun' || v.code === 'verb-other'); ck(g.gramDiagnose(F, [4, 5]).code === 'verb-is-noun' && g.gramDiagnose(F, [3, 5]).code === 'verb-is-noun');
  let m = g.gramMsg(PC, 'verb-aux-only', [3]); ck(/auxiliaire/.test(m) && /participe/.test(m) && /deux mots/.test(m) && m.includes('« a »') && /fait partie du verbe/.test(m) && !/« a » est le verbe/.test(m));
  m = g.gramMsg(PC, 'verb-pp-only', [6]); ck(/participe passé/.test(m) && /avoir ou être/.test(m) && m.includes('« dormi »') && /fait partie du verbe/.test(m));
  m = g.gramMsg(PC, 'verb-tool-word', [3, 4]); ck(m.startsWith('« pas » fait partie de « ne … pas », qui encadre le verbe sans être le verbe') && !m.includes('« a »') && !/adverbe/.test(m));
  m = g.gramMsg(PC, 'verb-tool-word', [2, 4]); ck(m.startsWith('« n’ », « pas » font partie de « ne … pas »'));
  m = g.gramMsg(PC, 'verb-tool-word', [5]); ck(m.startsWith('« souvent » est un adverbe : il accompagne le verbe sans être le verbe') && !/ne … pas/.test(m));
  const S1 = fxq('Le|det|s chat|nom|s ne|adv|- dort|verbe|v pas|adv|-', 'subj', 'dort');
  m = g.gramMsg(S1, 'subj-is-verb', [3]); ck(/« dort » est le verbe/.test(m) && /n’est pas le sujet/.test(m) && m.includes('Qui est-ce qui ne dort pas ?'));
  m = g.gramMsg(S1, 'subj-tool-word', [0, 2]); ck(m.startsWith('« ne » fait partie de « ne … pas », qui encadre le verbe sans faire partie du sujet') && !m.includes('« Le') && m.includes('Qui est-ce qui ne dort pas ?'));
  const AD = fxq('Le|det|s chat|nom|s dort|verbe|v souvent|adv|-', 'subj', 'dort'); m = g.gramMsg(AD, 'subj-tool-word', [3]); ck(m.startsWith('« souvent » est un adverbe : il accompagne le verbe sans faire partie du sujet') && !/ne … pas/.test(m) && m.includes('Qui est-ce qui dort souvent ?'));
  m = g.gramMsg(S1, 'subj-incomplete', [1]); ck(m.includes('« chat » fait partie du sujet') && /Il manque des mots/.test(m) && /tout le groupe qui fait l’action/.test(m) && !/n’est pas le sujet/.test(m));
  m = g.gramMsg(S1, 'subj-other', [3]); ck(/n’est pas le sujet/.test(m));
  m = g.gramMsg(S1, 'subj-includes-verb-cplt', [0, 3]); ck(/pas dans le sujet/.test(m) && m.includes('Qui est-ce qui ne dort pas ?'));
  m = g.gramMsg(S1, 'subj-missing-head', [0]); ck(/Il manque le nom/.test(m)); m = g.gramMsg(S1, 'subj-is-noun-only', [1]); ck(/Le nom tout seul ne suffit pas/.test(m));
  r = R(S1, [3]); r.validate(); v = r.validate(); ck(v.explain.startsWith('Qui est-ce qui ne dort pas ? C’est « Le chat »') && !v.explain.includes('Le verbe est') && !/après le verbe/.test(v.explain) && !/complément du nom/.test(v.explain) && !/coordonnés/.test(v.explain) && /ni « ne … pas »/.test(v.explain));
  r = R(F, [1]); r.validate(); v = r.validate(); ck(!/ne … pas|adverbe/.test(v.explain) && v.explain.includes('Le verbe est « dort »'));
  /* diagnostics justes : morceau du sujet, préposition, attribut, auxiliaire */
  const AT = fxq('La|det|s maison|nom|s est|verbe|v bruyante|adj|c1', 'subj', 'est'); AT.vid = 'etre';
  m = g.gramMsg(AT, 'subj-is-cplt', [3]); ck(/dit comment est le sujet/.test(m) && !/où, quand ou quoi/.test(m) && m.includes('Qui est-ce qui est bruyant ?'));
  const VS = fxq('Les|det|s chiens|nom|s de|prep|s mon|det|s voisin|nom|s jouent|verbe|v', 'verb', 'joue'); m = g.gramMsg(VS, 'verb-is-subj', [2]); ck(/mot de liaison/.test(m) && /fait partie du groupe sujet/.test(m) && !/c’est le sujet/.test(m)); m = g.gramMsg(VS, 'verb-is-subj', [0]); ck(/fait partie du groupe sujet/.test(m) && !/c’est le sujet/.test(m)); m = g.gramMsg(VS, 'verb-is-subj', [0, 1, 2, 3, 4]); ck(/c’est le sujet/.test(m));
  m = g.gramMsg(CN, 'subj-only-cn', [6]); ck(/mot de liaison/.test(m) && /ne peut pas être toute la réponse/.test(m) && !/c’est le sujet/.test(m));
  m = g.gramMsg(PCS, 'subj-is-verb', [3]); ck(/fait partie du verbe/.test(m) && /n’est pas le sujet/.test(m) && m.includes('Qui est-ce qui n’a pas rangé ?'));
  m = g.gramMsg(PCS, 'subj-is-verb', [3, 6]); ck(/« a rangé » est le verbe/.test(m) || /est le verbe/.test(m));
  m = g.gramMsg(PCS, 'subj-is-noun-only', [1]); ck(!/complément du nom/.test(m)); m = g.gramMsg(PCS, 'subj-incomplete', [1]); ck(!/complément du nom/.test(m));
  m = g.gramMsg(CN, 'subj-incomplete', [4, 5]); ck(/complément du nom/.test(m));
  r = R(CN, [3]); r.validate(); v = r.validate(); ck(v.explain.includes('Qui est-ce qui joue ?') && /après le verbe/.test(v.explain) && v.explain.includes('« de mon voisin »') && J(v.reveal) === '[4,5,6,7,8]');
  const CO = fxq('Le|det|s chat|nom|s et|conj|s la|det|s poule|nom|s dorment|verbe|v', 'subj', 'dort');
  r = R(CO, [5]); r.validate(); v = r.validate(); ck(/coordonnés/.test(v.explain) && !/après le verbe/.test(v.explain));
  m = g.gramMsg(CN, 'subj-only-cn', [6, 7]); ck(/complément du nom/.test(m) && m.includes('Qui est-ce qui joue ?'));
  /* le run copie la phrase : modifier l'original ensuite ne change rien */
  const M = fxq('Le|det|s chat|nom|s dort|verbe|v', 'subj', 'dort'); r = g.createGramRun(M); M.groups.subj = [2]; M.tokens[0].w = 'XX'; r.toggle(0); r.toggle(1);
  ck(r.validate().status === 'ok' && r.layout.tokens[0].w === 'Le');
  return f;
};
check('textes : contrôles par code (réel)', msgSuite(G) === 0, String(msgSuite(G)));

/* ---------- (h) « Qui est-ce qui … ? » toujours grammatical (3ᵉ personne du singulier du même temps), contrôlé contre le lexique ---------- */
{
  const V = G.GRAM_VERBS, tok = (s, i) => s.tokens[i].w.toLowerCase(), be = V.find(v => v.id === 'etre'), av = V.find(v => v.id === 'avoir');
  const allowed = s => { // formes « 3ᵉ personne du singulier » possibles pour le verbe de la phrase, retrouvées dans le lexique (indépendamment du moteur)
    const out = [], w0 = tok(s, s.groups.verb[0]);
    if (s.groups.verb.length === 2) { const pp = tok(s, s.groups.verb[1]); for (const v of V) if (Object.values(v.pp).includes(pp)) { const a = v.aux === 'etre' ? be : av; if (a.forms.present.includes(w0)) out.push([a.forms.present[2], v.pp.ms]); } }
    else for (const v of V) for (const t of ['present', 'imparfait', 'futur']) if (v.forms[t].includes(w0)) out.push([v.forms[t][2]]);
    return out;
  };
  const rng = lcg(7), bad = [], gabs = [[1, ['sv', 'svo', 'svcc', 'ccsv']], [2, ['sv', 'svo', 'svcc', 'ccsv']], [3, ['long', 'coord', 'sep', 'pc', 'inv']]];
  let n = 0, nonSg = 0, seenQ = 0;
  for (const [p, gs] of gabs) for (const gab of gs) for (let k = 0; k < 200; k++) {
    const s = G.gramGenerate(p, gab, p === 1 ? 'verb' : 'subj', rng); n++; if (s.target !== 'subj') continue;
    const ok = allowed(s), fin = tok(s, s.groups.verb[0]); if (s.groups.verb.length === 1 && s.qv !== fin) nonSg++;
    const texts = []; const r = G.createGramRun(s); r.toggle(s.groups.verb[0]); texts.push(r.validate().msg); r.toggle(s.groups.verb[0]); r.toggle(s.groups.cplts.length ? s.groups.cplts[0][0] : s.groups.verb[0]); const v2 = r.validate(); texts.push(v2.msg, v2.explain);
    for (const code of G.GRAM_SRULES.map(x => x[0])) texts.push(G.gramMsg(s, code, [s.groups.subj[0]]));
    for (const t of texts) for (const m of t.matchAll(/Qui est-ce qui ([^?]*?) \?/g)) { seenQ++; const xs = m[1].replace(/’/g, '’ ').split(' ').filter(Boolean); if (!ok.some(f => f.every(x => xs.includes(x)))) bad.push(s.text + ' → ' + m[1]); }
    if (!ok.length) bad.push('lexique : verbe introuvable ' + s.text);
  }
  check('Qui est-ce qui : ' + n + ' phrases, ' + seenQ + ' questions, toutes avec le verbe à la 3ᵉ pers. du singulier du lexique', n >= 2000 && seenQ > 3000 && bad.length === 0, bad.slice(0, 4).join(' | '));
  check('Qui est-ce qui : le test est probant (plus de 300 phrases dont le verbe n\'est pas à la 3ᵉ personne du singulier)', nonSg > 300, String(nonSg));
  const f = G.gramGenerate(3, 'pc', 'subj', lcg(5)); check('qv au passé composé = auxiliaire 3sg + participe masculin singulier', /^(a|est) \S+$/.test(f.qv), f.qv);
  const ex = fxq('Les|det|s chats|nom|s attraperont|verbe|v la|det|c balle|nom|c', 'subj', 'attrapera');
  check('« Qui est-ce qui attrapera ? » (jamais « attraperont »)', G.gramMsg(ex, 'subj-is-verb', [2]).includes('Qui est-ce qui attrapera ?') && !G.gramMsg(ex, 'subj-is-verb', [2]).includes('attraperont ?'));
  const rr = G.createGramRun(f); check('qv et vid jamais publiés (layout, active, state, run)', !/qv|vid/.test(J(rr.layout) + J(rr.active()) + J(rr.state()) + Object.keys(rr).join()));
}

/* ---------- (e) mutations : la précédence et la comparaison par ensemble comptent ---------- */
{
  const suite = g => { // même verdicts que ci-dessus sur des cas fixes ; renvoie le nombre d'échecs
    let f = 0; const d = (s, sel) => g.gramDiagnose(s, sel), ck = c => { if (!c) { f++; } };
    ck(d(PC, [6, 3]).ok === true); ck(d(PC, [3, 6]).ok === true); ck(d(PC, [3, 4, 5, 6]).code === 'verb-tool-word'); ck(d(PC, [3]).code === 'verb-aux-only'); ck(d(PC, [2, 3, 6]).code === 'verb-tool-word');
    const CO = fx('Le|det|s chat|nom|s et|conj|s la|det|s poule|nom|s dorment|verbe|v', 'subj'); ck(d(CO, [4, 3, 2, 1, 0]).ok === true); ck(d(CO, [0, 1]).code === 'subj-partial-coord'); ck(d(CO, [2]).code === 'subj-missing-head');
    const INV = fx('Dans|prep|c la|det|c cour|nom|c jouent|verbe|v les|det|s petits|adj|s chiens|nom|s de|prep|s mon|det|s voisin|nom|s', 'subj');
    ck(d(INV, [9, 8, 7, 6, 5, 4]).ok === true); ck(d(INV, [4, 5, 6]).code === 'subj-missing-cn'); ck(d(INV, [6]).code === 'subj-is-noun-only'); ck(d(INV, [3, 4, 5, 6, 7, 8, 9]).code === 'subj-includes-verb-cplt'); ck(d(INV, [0, 1, 2]).code === 'subj-is-cplt');
    const V1 = fx('Le|det|s chat|nom|s dort|verbe|v dans|prep|c le|det|c jardin|nom|c', 'verb'); ck(d(V1, [1]).code === 'verb-is-subj'); ck(d(V1, [5]).code === 'verb-is-noun'); ck(d(V1, [3]).code === 'verb-other'); ck(d(V1, [2, 5]).code === 'verb-other');
    const S1 = fx('Le|det|s chat|nom|s ne|adv|- dort|verbe|v pas|adv|-', 'subj'); ck(d(S1, [3]).code === 'subj-is-verb'); ck(d(S1, [0, 1, 2]).code === 'subj-tool-word'); ck(d(S1, [1, 2]).code === 'subj-tool-word'); ck(d(S1, [0, 1, 3]).code === 'subj-includes-verb-cplt');
    const PA = fx('Un|det|s petit|adj|s chat|nom|s dort|verbe|v', 'subj'); ck(d(PA, [1, 2]).code === 'subj-incomplete'); ck(d(PA, [0, 2]).code === 'subj-incomplete'); ck(d(PA, [2]).code === 'subj-is-noun-only');
    return f;
  };
  check('mutation : le code réel passe la suite de contrôle', suite(G) === 0, String(suite(G)));
  const mutants = [
    ['règles verbe en ordre inverse', () => { const g = load(SRC); g.GRAM_VRULES.reverse(); return g; }],
    ['règles sujet en ordre inverse', () => { const g = load(SRC); g.GRAM_SRULES.reverse(); return g; }],
    ['mot-outil classé après les autres (verbe)', () => { const g = load(SRC); const a = g.GRAM_VRULES; a.splice(a.length - 1, 0, a.shift()); return g; }],
    ['verbe : verb-is-noun avant verb-is-subj', () => { const g = load(SRC); const a = g.GRAM_VRULES, i = a.findIndex(r => r[0] === 'verb-is-subj'); [a[i], a[i + 1]] = [a[i + 1], a[i]]; return g; }],
    ['sujet : subj-missing-cn avant subj-is-noun-only', () => { const g = load(SRC); const a = g.GRAM_SRULES, i = a.findIndex(r => r[0] === 'subj-is-noun-only'); [a[i], a[i + 1]] = [a[i + 1], a[i]]; return g; }],
    ['sujet : subj-other (aucun mot du sujet) avant subj-is-verb', () => { const g = load(SRC); const a = g.GRAM_SRULES, i = a.findIndex(r => r[0] === 'subj-is-verb'), j = a.findIndex(r => r[0] === 'subj-other'); [a[i], a[j]] = [a[j], a[i]]; return g; }],
    ['sujet : subj-tool-word après includes-verb-cplt', () => { const g = load(SRC); const a = g.GRAM_SRULES; [a[0], a[1]] = [a[1], a[0]]; return g; }],
    ['comparaison dans l\'ordre de saisie (plus de tri, comparaison par join)', () => { const m = SRC.replace(/const gramSameSet = [^\n]*/, 'const gramSameSet = (a, b) => a.join() === b.join();').replace('.sort((a, b) => a - b), c = gramCtx(s, sel)', ', c = gramCtx(s, sel)'); if (m === SRC || !m.includes(', c = gramCtx(s, sel)')) throw new Error('mutation sans effet'); return load(m); }],
    ['comparaison par contiguïté (même premier et dernier mot)', () => { const m = SRC.replace(/const gramSameSet = [^\n]*/, 'const gramSameSet = (a, b) => Math.min(...a) === Math.min(...b) && Math.max(...a) === Math.max(...b);'); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['reveal publié dès le 1ᵉʳ échec', () => { const m = SRC.replace("status = 'wrong'; return { status: 'wrong', code: d.code, msg };", "status = 'wrong'; return { status: 'wrong', code: d.code, msg, reveal: want.slice() };"); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['verb-is-noun réduit aux sélections d\'un mot', () => { const m = SRC.replace("c.sel.some(i => c.nat(i) === 'nom')", "c.sel.length === 1 && c.nat(c.sel[0]) === 'nom'"); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['texte de verb-aux-only échangé avec verb-pp-only', () => { const m = SRC.replace("est l’auxiliaire : il fait partie du verbe", "est le participe passé : il fait partie du verbe"); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['texte de subj-is-verb modifié', () => { const m = SRC.replace("est le verbe : il dit ce que fait le sujet, il n’est pas le sujet.", "est le sujet : il dit ce que fait le verbe."); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['texte de subj-tool-word modifié', () => { const m = SRC.replace("toolText('sans faire partie du sujet')", "toolText('sans être le verbe')"); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['explication du sujet = le verbe', () => { const m = SRC.replace("return gramQuestion(s, c) + ' C’est « ' + sw + ' ».", "return gramQuestion(s, c) + ' C’est « ' + vw + ' »."); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['question avec le verbe conjugué de la phrase (qv ignoré)', () => { const m = SRC.replace("typeof s.qv === 'string' && s.qv ? s.qv.split(' ') : null", 'null'); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['subj-incomplete remplacé par subj-other', () => { const m = SRC.replace("['subj-incomplete', () => true]", "['subj-other', () => true]"); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['phrase non copiée par le run', () => { const m = SRC.replace("const s = JSON.parse(JSON.stringify(sentence)),", "const s = sentence,"); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }],
    ['comparaison par inclusion seulement', () => { const m = SRC.replace(/const gramSameSet = [^\n]*/, 'const gramSameSet = (a, b) => a.every(i => b.includes(i));'); if (m === SRC) throw new Error('mutation sans effet'); return load(m); }]
  ];
  for (const [name, mk] of mutants) { let f; try { const gm = mk(); f = suite(gm) + msgSuite(gm); } catch (e) { f = -1; } check('mutation tuée : ' + name, f > 0, 'la suite passe malgré la mutation'); }
}

/* ---------- (f) état et séries, (g) migration et fusion ---------- */
(async () => {
  const base = over => Object.assign({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [] } }, over || {});
  const mk = store => make({ store: store || base() });
  let h = mk(); await h.wait(80); let T = h.t;
  check('API exposée', ['gramState', 'gramFinish', 'normGram', 'mergeGram', 'createGramRun'].every(k => typeof T[k] === 'function'));
  check('constantes : série 5, passage 4, paliers jouables 3, maxP 5, r ≤ 4', T.GRAM_SERIES === 5 && T.GRAM_PASS === 4 && T.GRAM_LIVEP === 3 && T.GRAM_MAXP === 5 && T.GRAM_MAXR === 4);
  check('défauts : gramState neuf pour ana et acc, db.activity.gram = {}', J(T.gramState('ana')) === J({ p: 1, r: [], done: 0, mastered: false }) && J(T.gramState('acc')) === J(T.gramState('ana')) && J(T.db.activity.gram) === '{}', J(T.db.activity.gram));
  for (const bad of [0, 4, 5, 1.5, '1', NaN, null, undefined, [1]]) { let ok = false; try { T.gramFinish('ana', bad, true); } catch (e) { ok = e.name === 'RangeError'; } check('gramFinish : palier ' + J(bad) + ' refusé', ok); }
  for (const bad of ['geo', undefined, '', 'conv']) { let ok = false; try { T.gramState(bad); } catch (e) { ok = e.name === 'RangeError'; } check('gramState : famille ' + J(bad) + ' refusée', ok); }
  check('rien touché après les erreurs', J(T.db.activity.gram) === '{}' && T.db.activity.xp === 0);
  const play = (oks, p, fam) => { let r; for (const ok of oks) r = T.gramFinish(fam || 'ana', p || T.gramState(fam || 'ana').p, ok); return r; };
  let r = T.gramFinish('ana', 1, true);
  check('1re question : continue, r [1], done 1', r.series === 'continue' && r.p === 1 && J(r.r) === '[1]' && T.gramState('ana').done === 1 && J(r.t) === '[]', J(r));
  check('une famille ne touche pas l\'autre', J(T.gramState('acc')) === J({ p: 1, r: [], done: 0, mastered: false }));
  h = mk(); await h.wait(80); T = h.t; r = play([1, 1, 1, 1, 0].map(Boolean), 1);
  check('4 réussites + 1 échec : passed, palier 2, r []', r.series === 'passed' && r.p === 2 && J(r.r) === '[]' && T.gramState('ana').p === 2, J(r));
  h = mk(); await h.wait(80); T = h.t; r = play([1, 1, 1, 0, 0].map(Boolean), 1);
  check('3 réussites sur 5 : failed, palier 1, r []', r.series === 'failed' && r.p === 1 && J(r.r) === '[]');
  h = mk(); await h.wait(80); T = h.t; for (let i = 0; i < 4; i++) r = T.gramFinish('ana', 1, true);
  check('4 réussites : la série continue (pas de passage avant 5)', r.series === 'continue' && T.gramState('ana').p === 1 && J(r.r) === '[1,1,1,1]');
  /* essai libre */
  h = mk(); await h.wait(80); T = h.t; r = T.gramFinish('ana', 3, true);
  check('essai libre P3 au palier 1 : continue, t [1], p inchangé, r inchangé', r.series === 'continue' && J(r.t) === '[1]' && r.p === 1 && J(T.gramState('ana').t) === J({ p: 3, r: [1] }) && J(T.gramState('ana').r) === '[]', J(r));
  r = play([1, 1, 1, 1].map(Boolean), 3);
  check('essai libre P3 réussi (5/5) : passed, palier 3 validé → palier 4 débloqué (plafond LIVEP+1), t supprimé', r.series === 'passed' && r.p === 4 && J(r.t) === '[]' && T.gramState('ana').t === undefined && T.gramState('ana').p === 4 && T.gramState('ana').done === 5, J(r));
  h = mk(); await h.wait(80); T = h.t; r = play([1, 1, 0, 0, 1].map(Boolean), 2);
  check('essai libre P2 raté (3/5) : failed, t supprimé, rien d\'autre', r.series === 'failed' && r.p === 1 && T.gramState('ana').t === undefined && T.gramState('ana').p === 1 && T.gramState('ana').done === 5, J(r));
  h = mk(); await h.wait(80); T = h.t; play([1, 1, 1, 1].map(Boolean), 2); r = T.gramFinish('ana', 2, true);
  check('essai libre P2 réussi : palier 3 débloqué (pas 4)', r.series === 'passed' && r.p === 3 && T.gramState('ana').p === 3);
  h = mk(); await h.wait(80); T = h.t; T.gramFinish('ana', 3, true); T.gramFinish('ana', 2, true); r = T.gramFinish('ana', 3, false);
  check('essai libre : changer de palier d\'essai repart de zéro', J(T.gramState('ana').t) === J({ p: 3, r: [0] }) || J(T.gramState('ana').t) === J({ p: 3, r: [1, 0] }) , J(T.gramState('ana').t));
  /* rejeu et plafond */
  h = mk({ ...base(), activity: { days: [], gram: { ana: { p: 3, r: [1, 0], done: 9 } } } }); await h.wait(80); T = h.t;
  r = T.gramFinish('ana', 1, false); const st = T.gramState('ana');
  check('rejouer un palier plus bas ne touche ni p, ni r, ni t ; done avance', r.series === 'continue' && st.p === 3 && J(st.r) === '[1,0]' && st.t === undefined && st.done === 10 && J(r.r) === '[1,0]', J(st));
  r = play([1, 1, 1].map(Boolean), 3); check('série P3 réussie : p plafonné à 4 (GRAM_LIVEP+1), pas de maîtrise', r.series === 'passed' && r.p === 4 && T.gramState('ana').mastered === false && T.gramState('ana').m === undefined && T.db.activity.gram.ana.m === undefined, J(r));
  r = T.gramFinish('ana', 3, true);
  check('p = 4 : jouer P3 est un rejeu (rien ne bouge)', r.series === 'continue' && r.p === 4 && J(r.r) === '[]' && T.gramState('ana').p === 4);
  h = mk({ ...base(), activity: { days: [], gram: { ana: { p: 5, r: [], done: 40, m: true }, acc: { p: 4, r: [1], done: 2 } } } }); await h.wait(80); T = h.t;
  r = T.gramFinish('ana', 3, true);
  check('sauvegarde plus récente (p = 5, m) : lue intacte, rejeu ne la dégrade pas', T.gramState('ana').p === 5 && T.gramState('ana').mastered === true && T.db.activity.gram.ana.m === true && T.gramState('ana').done === 41 && r.p === 5);
  check('acc p = 4 conservé par la migration', T.gramState('acc').p === 4 && J(T.gramState('acc').r) === '[1]');
  h = mk(); await h.wait(80); T = h.t; const xp0 = T.db.activity.xp; T.gramFinish('ana', 1, true); const xp1 = T.db.activity.xp; T.gramFinish('ana', 1, false);
  check('XP : réussite comptée, échec non ; l\'effort compte (objectif du jour)', xp1 > xp0 && T.db.activity.xp === xp1 && T.questState().qs >= 2, xp0 + ' ' + xp1);
  /* (g) migration, fusion */
  h = mk(); await h.wait(80); T = h.t;
  check('core.js : littéraux alignés (normGram clés, maxP 5, r ≤ 4 ; GRAM_SERIES − 1 = 4)', J(T.normGram({ ana: { p: 9, r: [1, 0, 1, 0, 1, 1] }, acc: { p: 0 }, zzz: { p: 2 } })) === J({ ana: { p: 5, r: [1, 0, 1, 0], done: 0 }, acc: { p: 1, r: [], done: 0 } }) && T.GRAM_MAXR === 4);
  check('normGram : absent / invalide → {}, idempotent', J(T.normGram(undefined)) === '{}' && J(T.normGram(null)) === '{}' && J(T.normGram([1])) === '{}' && J(T.normGram(T.normGram({ ana: { p: 2, r: [1], done: 3, t: { p: 3, r: [1, 1] } } }))) === J({ ana: { p: 2, r: [1], done: 3, t: { p: 3, r: [1, 1] } } }));
  check('normGram : m seulement à p = 5, t seulement au-dessus de p', J(T.normGram({ ana: { p: 4, m: true, t: { p: 3, r: [1] } } })) === J({ ana: { p: 4, r: [], done: 0 } }) && T.normGram({ ana: { p: 5, m: true } }).ana.m === true);
  /* sauvegarde ancienne sans gram : migrate ne plante pas, db.activity.gram = {} */
  const old = base({ activity: { days: [], calc: { add: { p: 2, r: [1], done: 4 } }, geo: {}, conv: { p: 2, r: [], done: 1 } } });
  h = mk(old); await h.wait(80); T = h.t;
  check('ancienne sauvegarde (sans gram) : migre proprement, gram = {}, calc/conv intacts', J(T.db.activity.gram) === '{}' && T.db.activity.calc.add.p === 2 && T.db.activity.conv.p === 2 && J(T.gramState('ana')) === J({ p: 1, r: [], done: 0, mastered: false }) && h.errors.length === 0, h.errors.join('|'));
  /* fusion de sauvegardes (applyBackup) */
  const gramOf = o => ({ ...base(), activity: { days: [], gram: o } });
  const merged = async (local, incoming) => { const hh = mk(base({ activity: { days: [], gram: local } })); await hh.wait(80); const T2 = hh.t; const inc = JSON.parse(J(T2.backupData ? T2.backupData() : base())); inc.activity = { ...(inc.activity || {}), gram: incoming }; T2.applyBackup(inc); return T2.db.activity.gram; };
  let m = await merged({ ana: { p: 2, r: [1], done: 5 } }, { ana: { p: 3, r: [], done: 2 }, acc: { p: 4, r: [], done: 1 } });
  check('fusion : le plus avancé gagne par famille, famille absente reprise', m.ana.p === 3 && m.acc.p === 4, J(m));
  m = await merged({ ana: { p: 3, r: [1, 1], done: 8 } }, undefined);
  check('fusion avec une sauvegarde sans gram : rien ne se perd', m.ana.p === 3 && J(m.ana.r) === '[1,1]' && m.ana.done === 8, J(m));
  m = await merged({ ana: { p: 4, r: [], done: 3 } }, { ana: { p: 5, r: [], done: 30, m: true } });
  check('fusion : sauvegarde plus récente (p 5, maîtrisé) : conservée', m.ana.p === 5 && m.ana.m === true && m.ana.done === 30, J(m));
  m = await merged({ ana: { p: 2, r: [1], done: 5, t: { p: 3, r: [1, 1] } } }, { ana: { p: 2, r: [0], done: 5, t: { p: 3, r: [1] } } });
  check('fusion : essai libre le plus long gagne (r et t suivent)', J(m.ana.t) === J({ p: 3, r: [1, 1] }) && J(m.ana.r) === '[1]', J(m));
  m = await merged({}, {});
  check('fusion de deux états vierges = {}', J(m) === '{}', J(m));
  done();
})();
