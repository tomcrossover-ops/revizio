/* Atelier de grammaire, lot 3, tâche 3 : le run à DEUX ÉTAPES d'Accorder (donneur, puis fin), ses diagnostics, ses messages et l'état de la famille `acc`.
   (a) contrat de createGramAccRun ; (b) fuites : parcours récursif de layout / active() / state(), et indépendance vis-à-vis des annotations ; (c) chaque code par une phrase construite ;
   (d) toutes les réponses fausses des deux étapes sur 3 000 phrases par palier : code comparé à une table réécrite ici, texte audité (rien d'indéfini, citations, fin jamais donnée trop tôt, explication vraie) ;
   (e) mutations (précédence, sujets coordonnés, noGiver, textes) ; (f) gramFinish / gramState('acc'), sauvegardes ; gramNextRun. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..') + '/', J = x => JSON.stringify(x);
const SRC = fs.readFileSync(dir + 'gram.js', 'utf8'), LEX = fs.readFileSync(dir + 'gramlex.js', 'utf8');
const load = src => vm.runInNewContext(LEX + '\n' + src + '\n;({ genGram, createGramAccRun, gramDiagnose, gramMsg, gramExplain, gramNextRun, GRAM_AGRULES, GRAM_AERULES, GRAM_ACC_CHIPS, GRAM_NOUNS, GRAM_VERBS })', { onQuizAnswered() {}, markActivity() {}, save() {}, normTrial() {}, trialStep() {}, db: {} });
const G = load(SRC);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const ENDS = { p1: ['rien', 'e', 's', 'es', 'x', 'aux'], p23: ['e', 'es', 'ons', 'ez', 'ent'], p4: ['rien', 'e', 's', 'es'], p5: ['é', 'ée', 'és', 'ées'] };
const GCODES = ['none', 'receiver', 'det', 'cn', 'neighbour', 'other'].map(x => 'acc-giver-' + x), ECODES = ['avoir-trap', 'person-wrong', 'plural-forgot', 'plural-extra', 'other', 'feminine-forgot', 'feminine-extra'].map(x => 'acc-' + x);
const Q1 = 'Quel mot commande l’accord du mot incomplet ? Touche-le.', Q2 = 'Choisis la fin du mot.';
const throwsType = f => { try { f(); } catch (e) { return e.name === 'TypeError'; } return false; };

/* phrases à la main : « mot|nature|rôle » (s, v, cod, ccl, cct, attr, -), le mot du trou écrit « radical+fin » */
const fx = (spec, p, gab, giver, vid, tense = 'present') => {
  let gap = null, ans = '';
  const toks = spec.split(' ').map((x, id) => { let [w, nature, role] = x.split('|'); if (w.includes('+')) { const [stem, end] = w.split('+'); gap = { id, stem }; ans = end || 'rien'; w = stem + '__'; } return { id, w, glue: false, nature, role }; });
  toks.forEach((t, i) => { t.glue = i > 0 && toks[i - 1].w.endsWith('’'); });
  const ids = r => toks.filter(t => t.role === r).map(t => t.id), cfn = [...new Set(toks.map(t => t.role).filter(r => !['s', 'v', '-'].includes(r)))];
  const s = { fam: 'acc', p, gab, key: 'acc|SECRET|' + ans, tense, text: toks.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.', tokens: toks.map(({ role, ...t }) => t), gap, giver, chips: p === 1 ? 'p1' : p < 4 ? 'p23' : 'p' + p, ans, groups: { subj: ids('s'), verb: ids('v'), cplts: cfn.map(ids), cfn }, vid };
  if (gab === 'pca') s.noGiver = true; return s;
};
const A1 = fx('Les|det|s petits|adj|s chevaux|nom|s noir+s|adj|s cherchent|verbe|v souvent|adv|- la|det|cod balle|nom|cod', 1, 'adjgn', [2], 'chercher');
const A2 = fx('La|det|s fille|nom|s noir+e|adj|s chante|verbe|v', 1, 'adjgn', [1], 'chanter');
const A3 = fx('Le|det|s chat|nom|s noir+|adj|s saute|verbe|v', 1, 'adjgn', [1], 'sauter');
const A4 = fx('Les|det|s poules|nom|s noir+es|adj|s sautent|verbe|v', 1, 'adjgn', [1], 'sauter');
const N1 = fx('Les|det|s grands|adj|s chev+aux|nom|s sautent|verbe|v', 1, 'nomgn', [0], 'sauter');
const N2 = fx('Il|pron|s regarde|verbe|v les|det|cod bateau+x|nom|cod', 1, 'nomgn', [2], 'regarder');
const N3 = fx('Il|pron|s regarde|verbe|v les|det|cod chat+s|nom|cod', 1, 'nomgn', [2], 'regarder');
const N4 = fx('Il|pron|s regarde|verbe|v les|det|cod hibou+x|nom|cod', 1, 'nomgn', [2], 'regarder');
const V1 = fx('Les|det|s chiens|nom|s de|prep|s mon|det|s voisin|nom|s saut+ent|verbe|v', 3, 'cn', [1], 'sauter');
const V2 = fx('Le|det|s chat|nom|s et|conj|s la|det|s poule|nom|s saut+ent|verbe|v', 3, 'coord', [1, 4], 'sauter');
const V3 = fx('Tu|pron|s ne|adv|- les|pron|cod regard+es|verbe|v pas|adv|-', 3, 'sep', [0], 'regarder');
const V4 = fx('Elle|pron|s chant+e|verbe|v', 2, 'adj', [0], 'chanter');
const V5 = fx('J’|pron|s aim+e|verbe|v la|det|cod tarte|nom|cod', 2, 'adj', [0], 'aimer');
const T1 = fx('Les|det|s filles|nom|s de|prep|s mon|det|s voisin|nom|s sont|verbe|v content+es|adj|attr', 4, 'attr', [1], 'etre');
const T2 = fx('La|det|s fille|nom|s et|conj|s le|det|s garçon|nom|s ne|adv|- seront|verbe|v pas|adv|- content+s|adj|attr', 4, 'attr', [1, 4], 'etre', 'futur');
const T3 = fx('La|det|s soupe|nom|s est|verbe|v chaud+e|adj|attr', 4, 'attr', [1], 'etre');
const T4 = fx('Il|pron|s n’|adv|- est|verbe|v pas|adv|- content+|adj|attr', 4, 'attr', [0], 'etre');
const E1 = fx('Les|det|s filles|nom|s ne|adv|- sont|verbe|v pas|adv|- tomb+ées|verbe|v dans|prep|ccl la|det|ccl cour|nom|ccl', 5, 'pce', [1], 'tomber', 'pc');
const E2 = fx('Le|det|s loup|nom|s lent|adj|s est|verbe|v all+é|verbe|v derrière|prep|ccl le|det|ccl buisson|nom|ccl', 5, 'pce', [1], 'aller', 'pc');
const E3 = fx('Les|det|s filles|nom|s de|prep|s mon|det|s voisin|nom|s sont|verbe|v tomb+ées|verbe|v', 5, 'pce', [1], 'tomber', 'pc');
const H2 = fx('Les|det|s filles|nom|s de|prep|s mon|det|s voisin|nom|s ont|verbe|v chant+é|verbe|v', 5, 'pca', [], 'chanter', 'pc');
const N5 = fx('Les|det|s gros|adj|s chev+aux|nom|s calmes|adj|s sautent|verbe|v', 1, 'nomgn', [0], 'sauter');
const N6 = fx('Il|pron|s regarde|verbe|v mes|det|cod chat+s|nom|cod', 1, 'nomgn', [2], 'regarder');
const H1 = fx('Les|det|s filles|nom|s ont|verbe|v mang+é|verbe|v la|det|cod tarte|nom|cod', 5, 'pca', [], 'manger', 'pc');
const ALL = [A1, A2, A3, A4, N1, N2, N3, N4, V1, V2, V3, V4, V5, T1, T2, T3, T4, E1, E2, E3, H1, H2, N5, N6];

/* ---------- (a) contrat ---------- */
{
  let r = G.createGramAccRun(V1);
  check('interface : exactement les méthodes prévues', Object.keys(r).sort().join() === 'active,choose,chooseNone,done,layout,result,state,toggleGiver,validate');
  check('layout : tokens {id,w,glue}, gap, noGiver, options, rien d\'autre', Object.keys(r.layout).sort().join() === 'gap,noGiver,options,tokens' && r.layout.tokens.every(t => Object.keys(t).sort().join() === 'glue,id,w') && r.layout.gap === 5 && r.layout.noGiver === false && r.layout.tokens[5].w === 'saut__', J(r.layout));
  check('options : puces fixes de chaque palier', ALL.every(s => J(G.createGramAccRun(s).layout.options.map(o => o.id)) === J(ENDS[s.chips])));
  check('étape 1 d\'abord : question fixe', J(r.active()) === J({ kind: 'giver', question: Q1 }));
  const S0 = { step: 0, steps: [{ kind: 'giver', status: 'pending', selected: [], none: false, tries: 0 }, { kind: 'ending', status: 'pending', selected: [], none: false, tries: 0 }] };
  check('état initial', J(r.state()) === J(S0) && !r.done() && J(r.result()) === J({ ok: false, errors: [] }));
  let v = r.validate(); r.validate();
  check('étape 1 vide : refusé, jamais compté', v.status === 'refused' && v.code === 'empty' && /mot/.test(v.msg) && !/bouton/.test(v.msg) && J(r.state()) === J(S0));
  check('étape 1 : choose et chooseNone (hors P5) sans effet, id inconnu ignoré', r.choose('ent') === false && r.chooseNone() === false && [99, -1, '1', null, undefined, 'none'].every(x => r.toggleGiver(x) === false) && J(r.state()) === J(S0));
  check('toggleGiver : un seul mot, le dernier ; retoucher désélectionne', r.toggleGiver(0) === true && r.toggleGiver(4) === true && J(r.state().steps[0].selected) === '[4]' && r.toggleGiver(4) === false && r.state().steps[0].selected.length === 0);
  r.toggleGiver(4); v = r.validate();
  check('1ᵉʳ échec : wrong, code, msg seulement ; choix gardé, même étape', J(Object.keys(v).sort()) === '["code","msg","status"]' && v.status === 'wrong' && v.code === 'acc-giver-cn' && r.state().step === 0 && J(r.state().steps[0]) === J({ kind: 'giver', status: 'wrong', selected: [4], none: false, tries: 1 }));
  r.toggleGiver(0); v = r.validate();
  check('2ᵉ échec de l\'étape 1 : révélation, puis étape 2 (question non finie)', v.status === 'revealed' && v.code === 'acc-giver-other' && J(v.reveal) === '[1]' && v.explain.includes('« chiens »') && !r.done() && J(r.active()) === J({ kind: 'ending', question: Q2 }) && J(r.state().steps[0]) === J({ kind: 'giver', status: 'revealed', selected: [1], none: false, tries: 2 }));
  check('étape 2 : le donneur ne bouge plus ; double touche sur Valider = refusé, non compté', r.toggleGiver(0) === false && r.chooseNone() === false && J(r.state().steps[0].selected) === '[1]' && r.validate().status === 'refused' && r.state().steps[1].tries === 0);
  check('choose : id inconnu sans effet ; double touche idempotente ; la dernière puce gagne', [null, undefined, 0, 'rien', 'é', '__proto__', ['ent']].every(x => r.choose(x) === false) && r.choose('e') === true && r.choose('e') === true && J(r.state().steps[1].selected) === '["e"]' && r.choose('es') === true && J(r.state().steps[1].selected) === '["es"]');
  v = r.validate(); const v2 = (r.choose('e'), r.validate());
  check('étape 2 : wrong, puis révélation et fin', v.status === 'wrong' && v.code === 'acc-person-wrong' && v2.status === 'revealed' && v2.code === 'acc-plural-forgot' && J(v2.reveal) === '["ent"]' && v2.explain.includes('« sautent »') && r.done() && r.active() === null && r.state().step === 2 && J(r.state().steps[1]) === J({ kind: 'ending', status: 'revealed', selected: ['ent'], none: false, tries: 2 }));
  check('après la fin : tout est ignoré', J(r.validate()) === J({ status: 'ignored' }) && r.choose('e') === false && r.toggleGiver(1) === false && J(r.state().steps[1].selected) === '["ent"]');
  check('result : quatre erreurs, dans l\'ordre', J(r.result()) === J({ ok: false, errors: ['acc-giver-cn', 'acc-giver-other', 'acc-person-wrong', 'acc-plural-forgot'].map(code => ({ code })) }));
  r = G.createGramAccRun(V1); r.toggleGiver(1); v = r.validate();
  check('étape 1 juste : ok, étape 2 ; result pas encore ok', J(v) === J({ status: 'ok' }) && r.state().step === 1 && !r.done() && r.result().ok === false);
  r.choose('ent'); check('tout juste : ok', J(r.validate()) === J({ status: 'ok' }) && r.done() && J(r.result()) === J({ ok: true, errors: [] }));
  r = G.createGramAccRun(V1); r.toggleGiver(4); r.validate(); r.toggleGiver(1); r.validate(); r.choose('ent');
  check('une erreur à l\'étape 1 suffit : question non réussie', r.validate().status === 'ok' && r.done() && r.result().ok === false && r.result().errors.length === 1);
  r = G.createGramAccRun(V1); r.toggleGiver(1); r.validate(); r.choose('e'); r.validate(); r.choose('ent');
  check('une erreur à l\'étape 2 aussi', r.validate().status === 'ok' && r.result().ok === false && r.result().errors.length === 1);
  /* P5 */
  r = G.createGramAccRun(H1); v = r.validate();
  check('P5 : bouton « aucun » annoncé dans le refus', v.status === 'refused' && v.msg.includes('« Aucun mot ne commande l’accord »'));
  check('avoir : « aucun » remplace le mot choisi, et un mot remplace « aucun »', r.toggleGiver(1) && r.chooseNone() && r.chooseNone() && J(r.state().steps[0]) === J({ kind: 'giver', status: 'pending', selected: [], none: true, tries: 0 }) && r.toggleGiver(1) && r.state().steps[0].none === false && J(r.state().steps[0].selected) === '[1]');
  r.chooseNone(); check('avoir : « aucun » est la bonne réponse', r.validate().status === 'ok' && r.state().steps[0].none === true);
  r = G.createGramAccRun(H1); r.toggleGiver(1); r.validate(); v = r.validate();
  check('avoir : révélation de « aucun »', v.status === 'revealed' && J(v.reveal) === '[]' && /aucun mot/.test(v.explain) && r.state().steps[0].none === true && r.state().steps[0].selected.length === 0);
  r = G.createGramAccRun(E1); r.chooseNone(); v = r.validate(); const w = r.validate();
  check('être : « aucun » est faux, puis le donneur est révélé', v.status === 'wrong' && v.code === 'acc-giver-other' && w.status === 'revealed' && J(w.reveal) === '[1]' && r.state().steps[0].none === false && J(r.state().steps[0].selected) === '[1]');
  const m = JSON.parse(J(V1)), copy = G.createGramAccRun(m); m.ans = 'e'; m.giver[0] = 4; m.tokens[0].w = 'XX'; copy.toggleGiver(1);
  check('le run copie la phrase', copy.layout.tokens[0].w === 'Les' && copy.validate().status === 'ok');
  const L = G.createGramAccRun(V1); try { L.layout.options.push({ id: 'zz' }); } catch (e) { /* gelé */ } L.layout.tokens.length = 0; L.state().steps[0].selected.push(7);
  check('abîmer ce qui est publié n\'abîme pas le run', G.createGramAccRun(V1).layout.options.length === 5 && L.toggleGiver(1) && L.validate().status === 'ok' && L.choose('zz') === false && J(L.state().steps[0].selected) === '[1]');
  const alt = o => ({ ...JSON.parse(J(V1)), ...o });
  check('phrase incohérente : TypeError', [null, {}, alt({ fam: 'ana' }), alt({ ans: 'zz' }), alt({ ans: 'e' }), alt({ giver: [4] }), alt({ giver: [] }), alt({ giver: [], noGiver: true }), alt({ noGiver: true }), alt({ gap: { id: 1, stem: 'saut' } }), alt({ gap: { id: 99, stem: 'x' } }), alt({ chips: 'p4' }), alt({ groups: null }), alt({ gab: 'pca' }), { ...JSON.parse(J(H1)), ans: 'ées' }, { ...JSON.parse(J(H1)), noGiver: undefined }, { ...JSON.parse(J(V2)), giver: [1] }]
    .every(s => throwsType(() => G.createGramAccRun(s))));
  check('gramDiagnose : réponse inconnue refusée', [undefined, null, 99, -1, 'zz', 'rien', []].every(x => throwsType(() => G.gramDiagnose(V1, x))));
}
/* sujets coordonnés : l'UN des deux noyaux suffit, « et » et les autres mots sont faux */
const coordOk = g => [[1, 'ok'], [4, 'ok'], [0, 'wrong'], [2, 'wrong'], [3, 'wrong'], [5, 'wrong']].every(([i, st]) => { const r = g.createGramAccRun(V2); r.toggleGiver(i); return r.validate().status === st; });
check('sujets coordonnés : chaque noyau est juste, le reste est faux', coordOk(G));
{ const r = G.createGramAccRun(V2); r.toggleGiver(2); r.validate(); const v = r.validate(); check('sujets coordonnés : la révélation montre les deux noyaux', J(v.reveal) === '[1,4]' && J(r.state().steps[0].selected) === '[1,4]' && v.explain.includes('« chat » et « poule »')); }

/* ---------- (b) fuites ---------- */
const leaks = g => {
  const OK = ['tokens', 'id', 'w', 'glue', 'gap', 'noGiver', 'options', 'label', 'kind', 'question', 'step', 'steps', 'status', 'selected', 'none', 'tries'], bad = [];
  const walk = (o, at, s) => {
    if (typeof o === 'function') { bad.push(at + ' fonction'); return; }
    if (typeof o === 'string') { if (o.includes('|') || o.includes('SECRET') || o === s.gap.stem || (s.ans !== 'rien' && o === s.gap.stem + s.ans)) bad.push(at + ' = ' + o); return; }
    if (!o || typeof o !== 'object') return;
    for (const k of Reflect.ownKeys(o)) { if (Array.isArray(o)) { if (k !== 'length') walk(o[k], at + '[]', s); continue; } if (!OK.includes(k)) bad.push(at + '.' + String(k)); walk(o[k], at + '.' + String(k), s); }
  };
  for (const p of [1, 2, 3, 4, 5]) { const rng = lcg(5100 + p), shared = new Set(); for (let k = 0; k < 200; k++) {
    const s = g.genGram('acc', p, rng), r = g.createGramAccRun(s), pub = () => [r.layout, r.active(), r.state()]; pub().forEach((o, i) => walk(o, ['layout', 'active', 'state'][i], s));
    if (r.layout.noGiver !== (p === 5)) bad.push('noGiver dépend de la phrase : ' + s.text);
    shared.add(J([r.layout.noGiver, r.layout.options, r.active(), r.state()]));
    const wrong = s.tokens.find(t => !s.giver.includes(t.id)).id; r.toggleGiver(wrong); r.validate(); pub().forEach((o, i) => walk(o, 'après erreur ' + i, s)); if (J(r.state().steps[0].selected) !== J([wrong])) bad.push('état après erreur');
  } if (shared.size !== 1) bad.push('P' + p + ' : publication qui dépend de la phrase (' + shared.size + ')'); }
  return bad;
};
{ const b = leaks(G); check('aucune fuite (récursif, 1 000 phrases) ; hors mots et place du trou, tout est identique d\'une question à l\'autre', b.length === 0, [...new Set(b)].slice(0, 5).join(' | ')); }

/* ---------- (c) codes : cas construits ---------- */
const CASES = [
  [A1, 3, 'receiver'], [A1, 0, 'det'], [A1, 4, 'neighbour'], [A1, 1, 'other'], [A1, 6, 'other'], [A2, 0, 'det'], [N1, 0, null], [N1, 1, 'neighbour'], [N1, 2, 'receiver'], [N2, 0, 'other'],
  [V1, 4, 'cn'], [V1, 2, 'cn'], [V1, 3, 'cn'], [V1, 0, 'other'], [V1, 5, 'receiver'], [V2, 2, 'other'], [V2, 1, null], [V2, 4, null], [V3, 2, 'neighbour'], [V3, 4, 'neighbour'], [V3, 1, 'other'],
  [T1, 4, 'cn'], [T1, 5, 'neighbour'], [T1, 6, 'receiver'], [E1, 4, 'neighbour'], [E1, 3, 'other'], [E1, 'none', 'other'], [H1, 1, 'none'], [H1, 3, 'none'], [H1, 2, 'none'], [H1, 'none', null]
].map(([s, x, c]) => [s, x, c && 'acc-giver-' + c]).concat([
  [A1, 'rien', 'plural-forgot'], [A1, 'e', 'plural-forgot'], [A1, 'es', 'feminine-extra'], [A1, 'x', 'other'], [A1, 'aux', 'other'], [A2, 'rien', 'feminine-forgot'], [A2, 's', 'plural-extra'], [A2, 'es', 'plural-extra'], [A2, 'x', 'plural-extra'], [A3, 'e', 'feminine-extra'], [A3, 'aux', 'plural-extra'], [A4, 's', 'feminine-forgot'], [A4, 'x', 'other'],
  [N1, 'rien', 'plural-forgot'], [N1, 'e', 'plural-forgot'], [N1, 's', 'other'], [N1, 'es', 'other'], [N2, 's', 'other'], [N3, 'es', 'other'], [N3, 'x', 'other'],
  [V1, 'e', 'plural-forgot'], [V1, 'es', 'person-wrong'], [V2, 'e', 'plural-forgot'], [V3, 'e', 'person-wrong'], [V3, 'ent', 'person-wrong'], [V4, 'ent', 'plural-extra'], [V4, 'es', 'person-wrong'], [V5, 'ent', 'person-wrong'],
  [T1, 's', 'feminine-forgot'], [T1, 'e', 'plural-forgot'], [T2, 'es', 'feminine-extra'], [T2, 'rien', 'plural-forgot'], [T3, 'rien', 'feminine-forgot'], [T3, 's', 'plural-extra'], [E1, 'ée', 'plural-forgot'], [E1, 'és', 'feminine-forgot'], [H1, 'ée', 'avoir-trap'], [H1, 'és', 'avoir-trap'], [H1, 'ées', 'avoir-trap']
].map(([s, x, c]) => [s, x, 'acc-' + c]));
const suite = g => CASES.filter(([s, x, code]) => { try { const d = g.gramDiagnose(s, x); return code === null ? !d.ok : d.ok || d.code !== code; } catch (e) { return true; } }).map(([s, x, c]) => s.text + ' ' + x + ' ≠ ' + c);
check('codes : ' + CASES.length + ' cas construits', suite(G).length === 0, suite(G).slice(0, 5).join(' | '));
check('codes : chacun des 13 codes a son cas', [...GCODES, ...ECODES].every(c => CASES.some(x => x[2] === c)) && new Set(CASES.map(c => c[2]).filter(Boolean)).size === 13);

/* ---------- (d) toutes les réponses fausses de 3 000 phrases par palier ---------- */
const noun = w => G.GRAM_NOUNS.find(n => n.sg === w || n.pl === w), low = w => w.toLowerCase();
const FEAT = { rien: 'ms', e: 'fs', s: 'mp', es: 'fp', x: 'mp', aux: 'mp', 'é': 'ms', 'ée': 'fs', 'és': 'mp', 'ées': 'fp' };
/* table réécrite d'après le plan, sans lire les règles du moteur */
const expected = (s, x) => {
  const T = s.tokens, SU = s.groups.subj, g = s.giver[0], a = s.ans;
  if (typeof x === 'number' || x === 'none') {
    if (s.ans === 'é' && !s.giver.length) return 'acc-giver-none'; if (x === 'none') return 'acc-giver-other'; if (x === s.gap.id) return 'acc-giver-receiver';
    if (s.gab === 'adjgn' && T[x].nature === 'det' && x < g && T.slice(x + 1, g).every(t => t.nature === 'adj')) return 'acc-giver-det';
    const de = SU.find(i => /^prep/.test(T[i].nature)); if (de !== undefined && SU.includes(x) && x >= de) return 'acc-giver-cn';
    return Math.abs(x - s.gap.id) === 1 ? 'acc-giver-neighbour' : 'acc-giver-other';
  }
  if (!s.giver.length) return 'acc-avoir-trap';
  if (s.p === 2 || s.p === 3) return [x, a].sort().join() !== 'e,ent' || ['je', 'j’'].includes(low(T[g].w)) ? 'acc-person-wrong' : a === 'ent' ? 'acc-plural-forgot' : 'acc-plural-extra';
  const [fx0, nx] = FEAT[x], [fa, na] = FEAT[a]; if (nx !== na) return na === 'p' ? 'acc-plural-forgot' : 'acc-plural-extra';
  return s.gab === 'nomgn' || x === 'x' || x === 'aux' ? 'acc-other' : fa === 'f' ? 'acc-feminine-forgot' : 'acc-feminine-extra';
};
const FREE = new Set(['je', 'il', 'elle', 'tu', 'nous', 'vous', 'ils', 'elles', 'un', 'une', 'aucun mot ne commande l’accord']); // citations d'exemple, hors de la phrase
/* un mot du message, hors citations et mot incomplet lui-même (« Qui est-ce qui saut__ ? »), qui commence par le radical du trou (« Regarde » pour « regard__ ») : il ferait croire à la réponse */
const echo = (s, m) => (low(m.replace(/« [^»]* »|[^\s«]+__/g, ' ')).match(/[a-zà-ÿœ]+/g) || []).find(w => w.startsWith(low(s.gap.stem))) || '';
const auditOne = (s, x, code, m, step, fail) => { // step : null = message d'erreur, 'giver' | 'ending' = explication
  const full = s.gap.stem + (s.ans === 'rien' ? '' : s.ans), ctx = s.text + ' [' + x + ' / ' + s.ans + '] ' + code + ' : ' + m, first = typeof x === 'number' || x === 'none';
  if (typeof m !== 'string' || m.length < 40) return fail('texte absent ou trop court', ctx);
  if (/undefined|null|NaN|\[object|Infinity/.test(m)) fail('undefined / null / NaN', ctx);
  if (/ {2}|«  »|« »|\.\.|\? \?|^\s|\s$|[a-zé»]\.[A-Z]| [.,]/.test(m) || !/[.?]$/.test(m)) fail('ponctuation', ctx);
  if (/'/.test(m)) fail('apostrophe droite', ctx);
  if (/(^|[ (])(ne|de|le|la|que) [aeiouyàâéèêîôû]/i.test(m.replace(/« [^»]* »/g, '« X »'))) fail('élision manquante', ctx);
  if (m.length > 300) fail('trop long pour un enfant', m.length + ' ' + ctx);
  const text = ' ' + low(s.text.slice(0, -1)).replace(/’/g, '’ ') + ' ';
  for (const q of m.matchAll(/« ([^»]*?) »/g)) { const w = low(q[1]); if (FREE.has(w) || text.includes(' ' + w.replace(/’$/, '’').replace(/’(?=.)/g, '’ ') + ' ')) continue;
    if (step === 'ending' && (w === low(full) || (s.p === 5 && w === s.gap.stem + 'é'))) continue; if (!first && (ENDS[s.chips].includes(w) || w === s.gap.stem || noun(w) && s.giver.concat(s.gap.id).some(i => noun(w).pl === s.tokens[i].w || noun(w).sg === s.tokens[i].w || noun(w).pl === full))) continue; fail('citation étrangère à la phrase', q[1] + ' :: ' + ctx); }
  /* règles fausses */
  if (/on ajoute un s/i.test(m) && !(step === 'ending' && ['s', 'es', 'és', 'ées'].includes(s.ans))) fail('« on ajoute un s » hors de propos', ctx);
  if (/« aussi »/.test(m) && x !== s.tokens.findIndex(t => t.w === 'aussi')) fail('« aussi » pris dans une question', ctx);
  if (step === null) {
    if (!m.includes('?')) fail('message sans question', ctx);
    const near = echo(s, m); if (near) fail('mot du message qui commence par le radical du trou', near + ' :: ' + ctx);
    const bare = m.replace(/un gâteau, des gâteaux ; un cheval, des chevaux/, ''); if (!(s.ans === 'rien' || full === s.gap.stem) && new RegExp('(^|[^a-zà-ÿœ])' + full + '(?![a-zà-ÿœ_-])', 'i').test(bare.replace(/« [^»]* »/g, q => s.tokens.some(t => t.id !== s.gap.id && low(t.w) === low(q.slice(2, -2))) || noun(q.slice(2, -2)) ? '' : q))) fail('mot complet donné', ctx);
    if (!first && new RegExp('« ' + s.ans + ' »').test(m)) fail('bonne fin donnée', ctx);
    if (!first && /se termine par|on écrit|on ajoute /i.test(m)) fail('règle donnée trop tôt', ctx);
    return;
  }
  if (step === 'giver') { if (m.includes('« ' + full + ' »') && !s.tokens.some(t => t.w === full)) fail('explication 1 : fin donnée', ctx); if (/masculin|féminin/.test(m)) fail('explication 1 : genre donné', ctx);
    if (s.giver.length ? !s.giver.every(i => low(m).includes('« ' + low(s.tokens[i].w).replace('j’', 'je') + ' »')) : !/aucun mot ne commande/.test(m)) fail('explication 1 : donneur absent', ctx); return; }
  if (!m.includes('« ' + full + ' »')) fail('explication 2 : mot complet absent', ctx);
  if (!s.giver.length) { if (!/ne s’accorde pas avec le sujet/.test(m)) fail('explication 2 : règle d\'avoir', ctx); return; }
  if (s.gab === 'nomgn' || s.p === 2 || s.p === 3) return;
  /* accord expliqué : genre et nombre recalculés depuis le lexique */
  const hs = s.giver.map(i => { const w = low(s.tokens[i].w), n = noun(s.tokens[i].w); return n ? [n.genre, n.pl === s.tokens[i].w ? 'p' : 's'] : [/^elle/.test(w) ? 'f' : 'm', /s$/.test(w) ? 'p' : 's']; });
  const gn = (hs.some(h => h[0] === 'm') ? 'masculin ' : 'féminin ') + (hs.length > 1 || hs[0][1] === 'p' ? 'pluriel' : 'singulier'); if (!m.includes('au ' + gn)) fail('explication 2 : genre ou nombre faux', gn + ' :: ' + ctx);
  if (/pour le féminin/.test(m) !== gn.startsWith('f') || /pour le pluriel/.test(m) !== gn.endsWith('pluriel')) fail('explication 2 : marques fausses', ctx);
};
const sweep = (g, n) => { const bad = {}, codes = {}, combos = new Set(), fail = (k, w) => { (bad[k] = bad[k] || []).push(w); }; let texts = 0;
  const one = s => { const xs = [...s.tokens.map(t => t.id), ...(s.p === 5 ? ['none'] : []), ...ENDS[s.chips]];
    for (const x of xs) { const d = g.gramDiagnose(s, x), good = x === 'none' ? !s.giver.length : s.giver.includes(x) || x === s.ans; if (d.ok || good) { if (!!d.ok !== good) fail('juste / faux', s.text + ' ' + x); continue; }
      const e = expected(s, x); if (d.code !== e) fail('code inattendu', s.text + ' ' + x + ' : ' + d.code + ' ≠ ' + e); codes[d.code] = (codes[d.code] || 0) + 1; if (typeof x === 'string' && x !== 'none') combos.add(s.chips + s.p + ' ' + x + '>' + s.ans); texts++; auditOne(s, x, d.code, g.gramMsg(s, d.code, x), null, fail); }
    for (const st of ['giver', 'ending']) { texts++; auditOne(s, st === 'giver' ? 0 : s.ans, 'explain', g.gramExplain(s, st), st, fail); } };
  for (const p of [1, 2, 3, 4, 5]) { const rng = lcg(6200 + p); let prev = ''; for (let k = 0; k < n; k++) { const s = g.genGram('acc', p, rng, prev); prev = s.key; one(s); } } ALL.forEach(one);
  return { bad, codes, combos, texts }; };
{ const R = sweep(G, 3000), want = 6 * 5 + 20 + 20 + 12 + 3 * 4; // P1 : 6 × 5 ; P2 et P3 : 5 × 4 ; P4 : 4 × 3 ; P5 : 4 × 3
  check('audit : 15 000 phrases, ' + R.texts + ' textes, ' + R.combos.size + ' couples fin donnée × fin attendue, aucune anomalie', Object.keys(R.bad).length === 0 && R.combos.size === want && R.texts > 150000, R.combos.size + '/' + want + ' ' + Object.entries(R.bad).map(([k, a]) => k + ' (' + a.length + ') : ' + a.slice(0, 2).join(' || ')).join('\n'));
  check('chaque code : au moins 300 cas', [...GCODES, ...ECODES].every(c => R.codes[c] >= 300), J(R.codes)); }

/* textes : le contenu utile, cas par cas */
const textSuite = g => { const T = (s, x) => { try { return g.gramMsg(s, g.gramDiagnose(s, x).code, x); } catch (e) { return ''; } }, X = (s, st) => { try { return g.gramExplain(s, st); } catch (e) { return ''; } }, has = (m, ...a) => a.every(x => m.includes(x)); return [
  ['donneur, adjectif : quel nom décrit-il ?', has(T(A1, 0), '« Les » accompagne le nom', '« noir__ » est un adjectif : quel nom décrit-il ?')],
  ['donneur, nom : le petit mot placé devant', has(T(N2, 0), 'quel déterminant (', 's’il y en a un seul ou plusieurs ?') && [N1, N2, N5, N6].every(s => { const m = T(s, s.gap.id), l = (m.match(/\(([^)]*)…\)/) || [])[1] || ''; return l.split(', ').length > 3 && !l.split(', ').includes(low(s.tokens[s.giver[0]].w)); })],
  ['adjectif touché : il ne commande pas l’accord, et la question ne l’admet plus', [T(N5, 1), T(N5, 3), T(N1, 1)].every(m => has(m, 'est un adjectif : il s’accorde avec le nom qu’il décrit, il ne commande pas l’accord.', 'quel déterminant (') && !/petit mot|aussi/.test(m)) && [[V1, 0], [fx('La|det|s fille|nom|s joyeuse|adj|s chant+e|verbe|v', 2, 'adj', [1], 'chanter'), 2]].every(([s, x]) => !/lui aussi/.test(T(s, x)))],
  ['complément du nom cité en entier', has(T(V1, 4), '« voisin »', '« de mon voisin »', 'Qui est-ce qui saut__ ?')],
  ['question : négation et pronom COD gardés, verbe incomplet', has(T(V3, 2), '« les »', 'Qui est-ce qui ne les regard__ pas ?')],
  ['question : être au singulier, « n’est » mais « ne sera »', has(T(T4, 1), 'Qui est-ce qui n’est pas content__ ?') && has(T(T2, 2), 'relie deux noms', 'Qui est-ce qui ne sera pas content__ ?') ],
  ['déterminant d’un autre nom', has(T(A1, 6), 'accompagne un autre nom') && has(T(T1, 0), 'pas le mot principal') && has(T(H1, 0), 'auxiliaire') && has(T(V2, 3), 'l’un des mots principaux')],
  ['question : « Qu’est-ce qui » pour une chose', has(T(T3, 2), 'Qu’est-ce qui est chaud__ ?')],
  ['mot voisin : avant ou après', has(T(V3, 4), 'juste après') && has(T(V3, 2), 'juste avant')],
  ['P5 : même question sur l’auxiliaire, avoir (mot touché) comme être (« aucun »)', has(T(H1, 1), '« ont »', 'être ou le verbe avoir') && has(T(E1, 'none'), '« sont »', 'être ou le verbe avoir')],
  ['P5, mot mal touché : même message avec être et avec avoir, à l’auxiliaire et au verbe près', [0, 2, 3, 4, 5, 6].every(i => { const n = m => m.replace(/« (sont|ont) »/g, '« AUX »').replace(/« (tomb|chant)__ »/g, '« PP »'); return n(T(E3, i)).includes('« AUX » : est-ce le verbe être ou le verbe avoir ?') && n(T(E3, i)) === n(T(H2, i)); })],
  ['nombre : déterminant et nom', has(T(V1, 'e'), '« chiens »', '« Les »', 'au singulier ou au pluriel ?')],
  ['nombre et genre faux : le nombre d’abord, le genre signalé', has(T(A1, 'e'), 'pluriel ?', 'Vérifie aussi le genre.') && !T(A1, 'rien').includes('genre')],
  ['sujets coordonnés : les deux ensemble', has(T(V2, 'e'), '« chat » et « poule »', 'ensemble') && has(T(T2, 'es'), 'un nom masculin parmi eux')],
  ['personne : pronom de remplacement ; -s n’est pas le pluriel d’un verbe', has(T(V1, 'es'), '« tu »', 'il, elle, ils ou elles', 'ne marque pas le pluriel comme un nom') && has(T(V3, 'ent'), '« ils » ou « elles »', 'le sujet est « tu »') && has(T(V5, 'ent'), '« je »')],
  ['« un verbe ne marque pas le pluriel » : seulement si la bonne fin est « ent »', [V1, V2].every(s => T(s, 'es').includes('ne marque pas le pluriel')) && [fx('La|det|s maîtresse|nom|s sage|adj|s ramass+e|verbe|v le|det|cod crayon|nom|cod', 2, 'adj', [1], 'ramasser'), V4].every(s => has(T(s, 'es'), '« tu »') && !T(s, 'es').includes('pluriel'))],
  ['genre : un ou une devant le nom au singulier', has(T(A4, 's'), 'Devant le nom « poule », dit-on « un » ou « une » ?')],
  ['avoir : que dit la règle ?', has(T(H1, 'ées'), '« ont » est l’auxiliaire avoir', 'que dit la règle')],
  ['pluriel des noms : pas de règle fausse', has(T(N2, 's'), 'la plupart des noms, mais pas avec celui-ci', 'au singulier ?') && has(T(N3, 'x'), 'noms en -eau') && has(T(N3, 'es'), 'un e de trop') && has(T(N3, 'aux'), 'noms en -al') && has(T(A1, 'x'), 'certains mots', 'Que faut-il ajouter à « noir »')],
  ['explication 1', has(X(V1, 'giver'), '« chiens »', '« de mon voisin » ne fait que compléter') && has(X(V2, 'giver'), 'Les deux noms') && has(X(V3, 'giver'), '« tu »', '« les » est un pronom COD') && has(X(H1, 'giver'), 'verbe avoir') && has(X(E1, 'giver'), 'verbe être')],
  ['explication 2, noms : -s, -x, -aux, -oux', has(X(N3, 'ending'), 'on ajoute un s à « chat »') && has(X(N2, 'ending'), 'noms en -eau', '« bateaux »') && has(X(N1, 'ending'), 'noms en -al', '« cheval »', '« chevaux »') && has(X(N4, 'ending'), '-ou', '« hiboux »') && [N1, N2, N4].every(s => !/ajoute un s/.test(X(s, 'ending')))],
  ['explication 2, verbes', has(X(V1, 'ending'), 'par « ils »', 'comme sauter', '« ent »', '« sautent »') && has(X(V3, 'ending'), '« tu »', '« es »') && has(X(V2, 'ending'), 'par « ils »') && has(X(V5, 'ending'), '« je »', '« aime »')],
  ['explication 2, accord avec être', has(X(T2, 'ending'), 'L’un des deux est masculin', 'masculin pluriel') && has(X(E1, 'ending'), 'féminin pluriel', '« tombées »') && has(X(A3, 'ending'), 'On n’ajoute rien', '« noir »')],
  ['explication 2, participe avec être : on part du participe', has(X(E2, 'ending'), 'Le participe passé est « allé » : on n’y ajoute rien', 'fin « é »') && !/On n’ajoute rien/.test(X(E2, 'ending')) && has(X(E1, 'ending'), 'Le participe passé est « tombé »', 'on écrit « tombées »')],
  ['explication 2, avoir : invariable même au féminin pluriel', has(X(H1, 'ending'), 'ne s’accorde pas avec le sujet', '« mangé »', 'même si le sujet « Les filles » est au féminin pluriel')]
]; };
check('texte : le contrôle du radical voit « Regarde », « cherche », pas une citation', echo({ gap: { stem: 'regard' } }, 'Regarde l’auxiliaire') === 'regarde' && echo({ gap: { stem: 'cherch' } }, 'S’il s’accorde ici, cherche le mot.') === 'cherche' && echo({ gap: { stem: 'cherch' } }, '« cherch__ » est le verbe') === '');
// « regard__ » : le mot « Regarde » dans un message écrirait la réponse (trouvé par l'audit)
check('texte : jamais « Regarde » quand le trou est « regard__ » au présent', ['e', 'es', 'ez'].every(x => !/regarde(?!r)/i.test(G.gramMsg(fx('Les|det|s chiens|nom|s regard+ent|verbe|v la|det|cod balle|nom|cod', 2, 'adj', [1], 'regarder'), x === 'e' ? 'acc-plural-forgot' : 'acc-person-wrong', x))));
textSuite(G).forEach(([n, ok]) => check('texte : ' + n, ok));

/* ---------- (e) mutations ---------- */
{
  const mut = (name, mk) => { let f; try { const g = mk(); f = suite(g).length + textSuite(g).filter(x => !x[1]).length + (coordOk(g) ? 0 : 1) + leaks(g).length; } catch (e) { f = 'erreur ' + e.message; } check('mutation tuée : ' + name, typeof f === 'number' && f > 0, String(f)); };
  for (const [tab, codes] of [['GRAM_AGRULES', GCODES], ['GRAM_AERULES', ECODES]]) {
    check(tab + ' : ordre de précédence, dernière règle toujours vraie', J(G[tab].map(r => r[0])) === J(codes) && G[tab][codes.length - 1][1]({}) === true);
    mut(tab + ' en ordre inverse', () => { const g = load(SRC); g[tab].reverse(); return g; });
    for (let i = 0; i < codes.length - 1; i++) {
      mut(codes[i] + ' placé après la règle finale', () => { const g = load(SRC); g[tab].push(g[tab].splice(i, 1)[0]); return g; });
      mut(codes[i] + ' jamais vrai', () => { const g = load(SRC); g[tab][i][1] = () => false; return g; });
    }
  }
  const swap = (tab, i, j) => () => { const g = load(SRC), t = g[tab]; [t[i], t[j]] = [t[j], t[i]]; return g; };
  mut('avoir après le mot incomplet', swap('GRAM_AGRULES', 0, 1)); mut('mot voisin avant complément du nom', swap('GRAM_AGRULES', 3, 4)); mut('genre avant nombre', swap('GRAM_AERULES', 2, 5));
  const src = (a, b) => () => { if (SRC.split(a).length !== 2) throw new Error('motif'); return load(SRC.replace(a, b)); };
  mut('noGiver publié depuis la phrase', src('noGiver = s.p === 5', 'noGiver = !!s.noGiver'));
  mut('sujets coordonnés : premier noyau seulement', src('s.giver.includes(x)) : x === s.ans', 's.giver[0] === x) : x === s.ans'));
  mut('question sur le verbe complet', src("let w = be && i === c.verb[0] ? be : T[i].w;", "let w = be && i === c.verb[0] ? be : i === gap ? s.gap.stem + s.ans : T[i].w;"));
  mut('« on ajoute un s » pour tous les noms', src("why = s.ans === 's' ?", 'why = true ?'));
}

/* ---------- (f) état et tirage ---------- */
(async () => {
  const base = gram => ({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [], ...(gram ? { gram } : {}) } });
  const mk = async gram => { const h = make({ store: base(gram) }); await h.wait(80); return h.t; };
  const play = (t, a, p) => { let r; for (const ok of a) r = t.gramFinish('acc', p, !!ok); return r; };
  let t = await mk({ ana: { p: 3, r: [1], done: 11 } }), r = play(t, [1, 1, 0, 1, 1], 1);
  check('acc : série P1 réussie, palier 2 ; Analyser intact', r.series === 'passed' && r.p === 2 && J(t.gramState('acc')) === J({ p: 2, r: [], done: 5, mastered: false }) && J(t.gramState('ana')) === J({ p: 3, r: [1], done: 11, mastered: false }), J(t.gramState('acc')));
  r = play(t, [1, 1, 0, 0, 1], 2); check('acc : série P2 ratée, palier 2', r.series === 'failed' && r.p === 2);
  t.gramFinish('acc', 2, true); r = play(t, [1, 1, 1], 5); check('acc : essai libre P5 en cours, compté à part', r.series === 'continue' && r.p === 2 && J(r.t) === '[1,1,1]' && J(t.gramState('acc').t) === J({ p: 5, r: [1, 1, 1] }) && J(t.gramState('acc').r) === '[1]');
  r = play(t, [0, 0], 5); check('acc : essai libre raté, rien ne bouge', r.series === 'failed' && r.p === 2 && t.gramState('acc').t === undefined && J(t.gramState('acc').r) === '[1]' && !t.gramState('acc').mastered);
  r = play(t, [1, 1, 1, 1, 0], 5); check('acc : essai libre P5 réussi, palier 5 et maîtrise', r.series === 'passed' && r.p === 5 && t.gramState('acc').mastered === true && !t.gramState('ana').mastered);
  t = await mk({ acc: { p: 4, r: [], done: 0 } }); r = play(t, [1, 1, 1, 1, 1], 4); check('acc : série P4 réussie, palier 5 sans maîtrise', r.series === 'passed' && r.p === 5 && !t.gramState('acc').mastered && t.db.activity.gram.acc.m === undefined);
  r = play(t, [1, 1, 1, 0, 1], 5); check('acc : série P5 réussie, maîtrise', r.series === 'passed' && r.p === 5 && t.db.activity.gram.acc.m === true);
  check('acc : palier hors 1..5 refusé', [0, 6, 1.5, '1'].every(p => { try { t.gramFinish('acc', p, true); } catch (e) { return e.name === 'RangeError'; } return false; }));
  t = await mk({ acc: { p: 5, r: [1, 1, 0], done: 33 } }); check('acc : sauvegarde à p = 5 intacte', J(t.gramState('acc')) === J({ p: 5, r: [1, 1, 0], done: 33, mastered: false }));
  t = await mk(); const inc = t.backupData(); inc.activity = { ...JSON.parse(J(inc.activity)), gram: { acc: { p: 5, r: [1, 1], done: 40, m: true } } }; t.applyBackup(inc);
  check('acc : sauvegarde importée (p = 5, maîtrisée) intacte', J(t.db.activity.gram.acc) === J({ p: 5, r: [1, 1], done: 40, m: true }), J(t.db.activity.gram));
  /* gramNextRun(p, rng, 'acc') : n tirages de suite par palier, une question d'Analyser entre deux ; jamais deux fois de suite le même gabarit et le même radical */
  const again = a => a.filter((s, i) => i && (s.text === a[i - 1].text || (s.gab === a[i - 1].gab && s.gap.stem === a[i - 1].gap.stem))).length;
  const drawn = (src, p, n) => { const seen = [], g = load(src.replace('function genGram(', 'function genGram(...a) { const s = genGram0(...a); genGram.seen.push(s); return s; }\ngenGram.seen = [];\nfunction genGram0(')), rng = lcg(7700 + p);
    for (let k = 0; k < n; k++) { const L = g.gramNextRun(p, rng, 'acc').layout; if (!Number.isInteger(L.gap)) return null; if ('gap' in g.gramNextRun(p, rng).layout) return null; } g.genGram.seen.forEach(s => { if (s.fam === 'acc') seen.push(s); }); return seen; };
  for (const p of [1, 2, 3, 4, 5]) { const a = drawn(SRC, p, 2000), rng = lcg(7700 + p), free = Array.from({ length: 2000 }, () => G.genGram('acc', p, rng, ''));
    check('gramNextRun acc P' + p + ' : 2 000 tirages, aucune répétition (sans protection : ' + again(free) + ')', !!a && a.length === 2000 && again(a) === 0 && again(free) > 0, a && String(again(a))); }
  for (const [name, a, b] of [['avoid vidé pour acc', 'rng, prev[fam]);', "rng, fam === 'acc' ? '' : prev[fam]);"], ['mémoire partagée entre ana et acc', "const prev = { ana: '', acc: '' };", "const one = { k: '' }, prev = { get ana() { return one.k; }, set ana(v) { one.k = v; }, get acc() { return one.k; }, set acc(v) { one.k = v; } };"]]) {
    const n = SRC.split(a).length === 2 ? [1, 2, 3, 4, 5].map(p => again(drawn(SRC.replace(a, b), p, 600))) : []; check('mutation tuée à chaque palier : ' + name, n.length === 5 && n.every(x => x > 0), J(n)); }
  done();
})();
