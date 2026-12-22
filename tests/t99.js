/* Atelier de grammaire, lot 2, tâche 2 : le run à CHOIX (P4 nature, P5 fonction), ses diagnostics, ses messages et l'état (paliers 4 et 5 jouables).
   (a) contrat de createGramChoiceRun ; (b) fuites : parcours récursif de layout / active() / state(), et indépendance vis-à-vis des annotations ; (c) chaque code par une phrase construite,
   puis toutes les combinaisons réponse donnée × bonne réponse sur 3 000 phrases par palier (table des codes réécrite ici) ; (d) audit des textes sur ces mêmes phrases ;
   (e) mutations (précédence, comparaison) ; (f) gramFinish aux paliers 4 et 5, sauvegardes. */
const { make, check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..') + '/', J = x => JSON.stringify(x);
const SRC = fs.readFileSync(dir + 'gram.js', 'utf8'), LEX = fs.readFileSync(dir + 'gramlex.js', 'utf8');
const load = src => vm.runInNewContext(LEX + '\n' + src + '\n;({ genGram, createGramRun, createGramChoiceRun, gramDiagnose, gramMsg, gramExplain, GRAM_NATS, GRAM_FNS, GRAM_NRULES, GRAM_FRULES, GRAM_ADJ, GRAM_NOUNS })', { onQuizAnswered() {}, markActivity() {}, save() {}, normTrial() {}, trialStep() {}, db: {} });
const G = load(SRC);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const NAT = ['det', 'nom', 'adj', 'verbe', 'pron', 'adv', 'prep'], FN = ['sujet', 'cod', 'ccl', 'cct', 'attr'];
const LBL = { det: 'déterminant', nom: 'nom', adj: 'adjectif', verbe: 'verbe', pron: 'pronom', adv: 'adverbe', prep: 'préposition', sujet: 'sujet', cod: 'COD', ccl: 'CC de lieu', cct: 'CC de temps', attr: 'attribut' };

/* phrases à la main : « mot|nature|rôle » ; rôle s, v, - ou la fonction du complément (cod, ccl, cct, attr) ; mark = indices de la cible */
const fx = (spec, target, tgt, vid, qv) => {
  const toks = spec.split(' ').map((x, id) => { const [w, nature, role] = x.split('|'); return { id, w, glue: false, nature, role }; });
  toks.forEach((t, i) => { t.glue = i > 0 && toks[i - 1].w.endsWith('’'); });
  const ids = r => toks.filter(t => t.role === r).map(t => t.id), cfn = [...new Set(toks.map(t => t.role).filter(r => FN.includes(r)))], cplts = cfn.map(ids);
  const subj = ids('s'), k = cplts.findIndex(g => J(g) === J(tgt)), ans = target === 'nat' ? toks[tgt[0]].nature : J(subj) === J(tgt) ? 'sujet' : cfn[k];
  return { fam: 'ana', p: target === 'nat' ? 4 : 5, gab: 'svo', key: 'ana|SECRET|' + ans, tense: 'present', text: toks.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.', target, tokens: toks.map(({ role, ...t }) => t),
    groups: { subj, verb: ids('v'), cplts, cfn }, tgt, ans, vid, qv };
};
const S1 = 'Le|det|s petit|adj|s chat|nom|s regarde|verbe|v souvent|adv|- la|det|cod balle|nom|cod dans|prep|ccl la|det|ccl cour|nom|ccl';
const S2 = 'Il|pron|s ne|adv|- la|pron|cod regarde|verbe|v pas|adv|- le|det|cct matin|nom|cct';
const S3 = 'Les|det|s lapins|nom|s sont|verbe|v jeunes|adj|attr aujourd’hui|adv|cct';
const S4 = 'Dans|prep|ccl la|det|ccl cour|nom|ccl jouent|verbe|v les|det|s enfants|nom|s';
const S5 = 'La|det|s fille|nom|s a|verbe|v dormi|verbe|v à|prep|cct midi|nom|cct';
const n1 = i => fx(S1, 'nat', [i], 'regarder', 'regarde'), n2 = i => fx(S2, 'nat', [i], 'regarder', 'regarde'), n3 = i => fx(S3, 'nat', [i], 'etre', 'est'), n5 = i => fx(S5, 'nat', [i], 'dormir', 'a dormi');
const f1 = t => fx(S1, 'fn', t, 'regarder', 'regarde'), f2 = t => fx(S2, 'fn', t, 'regarder', 'regarde'), f3 = t => fx(S3, 'fn', t, 'etre', 'est'), f4 = t => fx(S4, 'fn', t, 'jouer', 'joue');
const throwsType = f => { try { f(); } catch (e) { return e.name === 'TypeError'; } return false; };

/* double touche : run NEUF, deux fois la même puce (puis une 3ᵉ) ; une bascule la retirerait */
const twice = g => { const r = g.createGramChoiceRun(n1(0)), st = J({ status: 'pending', selected: ['pron'], tries: 0 }); return r.choose('pron') === true && r.choose('pron') === true && J(r.state()) === st && r.choose('pron') === true && J(r.state()) === st; };

/* ---------- (a) contrat ---------- */
{
  let r = G.createGramChoiceRun(n1(0));
  check('layout : tokens {id,w,glue}, mark, kind, options, rien d\'autre', J(Object.keys(r.layout).sort()) === '["kind","mark","options","tokens"]' && r.layout.tokens.every(t => J(Object.keys(t).sort()) === '["glue","id","w"]') && J(r.layout.mark) === '[0]' && r.layout.kind === 'nat', J(r.layout));
  check('options P4 : les 7 natures, ordre fixe', J(r.layout.options) === J(NAT.map(id => ({ id, label: LBL[id] }))));
  check('active P4 : question fixe', J(r.active()) === J({ kind: 'nat', question: 'Quelle est la nature du mot marqué ?' }));
  const q = G.createGramChoiceRun(f1([5, 6]));
  check('active et options P5', J(q.active()) === J({ kind: 'fn', question: 'Quelle est la fonction du groupe marqué ?' }) && J(q.layout.options) === J(FN.map(id => ({ id, label: id === 'attr' ? 'attribut du sujet' : LBL[id] }))) && J(q.layout.mark) === '[5,6]');
  check('mêmes méthodes que le run à sélection, choose à la place de toggle', Object.keys(r).sort().join() === 'active,choose,done,layout,result,state,validate');
  check('état initial', J(r.state()) === J({ status: 'pending', selected: [], tries: 0 }) && !r.done());
  let v = r.validate(); r.validate();
  check('aucune puce : refusé, jamais compté', v.status === 'refused' && v.code === 'empty' && v.msg.length > 10 && r.state().tries === 0 && J(r.result()) === J({ ok: false, errors: [] }) && !r.done());
  check('choose : id inconnu sans effet', [undefined, null, 0, 'zzz', 'sujet', 'cod', '__proto__', ['det']].every(x => r.choose(x) === false) && J(r.state().selected) === '[]');
  check('choose : une seule puce, la dernière touchée', r.choose('nom') === true && r.choose('pron') === true && J(r.state().selected) === '["pron"]');
  check('double touche sur la même puce (run neuf) : elle reste choisie, aucun essai consommé', twice(G));
  check('choose : id inconnu ne défait pas le choix', r.choose('zzz') === false && J(r.state().selected) === '["pron"]');
  v = r.validate();
  check('1ᵉʳ échec : wrong, code, msg ; ni reveal ni explain ; choix gardé', J(Object.keys(v).sort()) === '["code","msg","status"]' && v.status === 'wrong' && v.code === 'nat-det-vs-pron' && J(r.state()) === J({ status: 'wrong', selected: ['pron'], tries: 1 }) && !r.done());
  r.choose('prep'); v = r.validate();
  check('2ᵉ échec : révélation, question finie', v.status === 'revealed' && v.code === 'nat-prep-vs-det' && J(v.reveal) === '["det"]' && v.explain.includes('déterminant') && v.msg.length > 20 && r.done() && r.active() === null && J(r.state()) === J({ status: 'revealed', selected: ['det'], tries: 2 }));
  check('après la fin : tout est ignoré', J(r.validate()) === J({ status: 'ignored' }) && r.choose('nom') === false && J(r.state().selected) === '["det"]');
  check('result : deux erreurs', J(r.result()) === J({ ok: false, errors: [{ code: 'nat-det-vs-pron' }, { code: 'nat-prep-vs-det' }] }));
  r = G.createGramChoiceRun(n1(0)); r.choose('det');
  check('juste du premier coup', J(r.validate()) === J({ status: 'ok' }) && J(r.validate()) === J({ status: 'ignored' }) && J(r.result()) === J({ ok: true, errors: [] }) && r.state().status === 'ok');
  r = G.createGramChoiceRun(n1(0)); r.choose('nom'); r.validate(); r.choose('det');
  check('juste au 2ᵉ essai : ok, mais une erreur comptée', r.validate().status === 'ok' && r.result().ok === false && r.result().errors.length === 1);
  const m = n1(0), copy = G.createGramChoiceRun(m); m.ans = 'nom'; m.tgt = [1]; m.tokens[0].w = 'XX'; copy.choose('det');
  check('le run copie la phrase', copy.layout.tokens[0].w === 'Le' && copy.validate().status === 'ok');
  const L = G.createGramChoiceRun(n1(0)); L.layout.mark.push(9); try { L.layout.options.push({ id: 'x' }); } catch (e) { /* gelé */ }
  check('abîmer layout n\'abîme ni le run ni le suivant', L.choose('x') === false && G.createGramChoiceRun(n1(0)).layout.options.length === 7 && J(G.createGramChoiceRun(n1(0)).layout.mark) === '[0]');
  const b = n1(0), f = f1([5, 6]);
  check('phrase mal formée ou cible incohérente : TypeError', [null, {}, { ...b, tgt: undefined }, { ...b, tgt: [] }, { ...b, tgt: [99] }, { ...b, tgt: [0, 1] }, { ...b, ans: 'zzz' }, { ...b, ans: 'nom' }, { ...b, target: 'fn' }, { ...f, ans: 'ccl' }, { ...f, tgt: [5] }, { ...f, target: 'verb' }, { ...f, target: 'x' }]
    .every(s => throwsType(() => G.createGramChoiceRun(s))));
  check('createGramRun refuse les cibles nat et fn', throwsType(() => G.createGramRun(b)) && throwsType(() => G.createGramRun(f)));
  check('gramDiagnose : réponse hors des puces refusée', [undefined, 'cod', 'zzz', []].every(x => throwsType(() => G.gramDiagnose(b, x))));
}

/* ---------- (b) fuites ---------- */
{
  const OKKEYS = ['tokens', 'id', 'w', 'glue', 'mark', 'kind', 'options', 'label', 'question', 'status', 'selected', 'tries'];
  let bad = [], n = 0;
  const walk = (o, at, s, inOpt) => {
    if (typeof o === 'string') { if (o === s.key || o.includes('|') || o.includes('SECRET')) bad.push(at + ' clé'); if (!inOpt && [...NAT, ...FN, 'conj', 'prep+det'].includes(o) && !s.tokens.some(t => t.w === o)) bad.push(at + ' = ' + o); return; }
    if (!o || typeof o !== 'object') return;
    for (const k of Reflect.ownKeys(o)) { if (Array.isArray(o)) { if (k !== 'length') walk(o[k], at + '[]', s, inOpt); continue; } if (!OKKEYS.includes(k)) bad.push(at + '.' + String(k)); walk(o[k], at + '.' + String(k), s, inOpt || k === 'options'); }
  };
  for (const p of [4, 5]) { const rng = lcg(4400 + p); for (let k = 0; k < 500; k++) {
    const s = G.genGram('ana', p, rng), r = G.createGramChoiceRun(s); n++;
    [r.layout, r.active(), r.state()].forEach((o, i) => walk(o, ['layout', 'active', 'state'][i], s, false));
    /* mêmes mots, même cible, annotations différentes : ce qui est publié est identique */
    const x = JSON.parse(J(s)); x.key = 'autre'; x.vid = 'x'; x.qv = 'x'; if (p === 4) { x.ans = NAT[(NAT.indexOf(s.ans) + 1) % 7]; x.tokens.forEach(t => { t.nature = x.ans; }); }
    else if (s.ans !== 'sujet') { x.ans = s.ans === 'cod' ? 'ccl' : 'cod'; x.groups.cfn = x.groups.cfn.map(() => x.ans); }
    const y = G.createGramChoiceRun(x); if (J([r.layout, r.active(), r.state()]) !== J([y.layout, y.active(), y.state()])) bad.push('publication qui dépend des annotations : ' + s.text);
  } }
  check('aucune fuite (récursif, ' + n + ' phrases) dans layout, active(), state()', bad.length === 0 && n === 1000, [...new Set(bad)].slice(0, 6).join(' | '));
}

/* ---------- (c) codes : cas construits ---------- */
const CASES = [ // [phrase, réponse donnée, code]
  [n1(0), 'pron', 'nat-det-vs-pron'], [n2(2), 'det', 'nat-det-vs-pron'], [n1(1), 'nom', 'nat-adj-vs-nom'], [n1(2), 'adj', 'nat-adj-vs-nom'], [n1(3), 'nom', 'nat-verbe-vs-nom'], [n1(6), 'verbe', 'nat-verbe-vs-nom'],
  [n1(4), 'adj', 'nat-adv-vs-adj'], [n3(3), 'adv', 'nat-adv-vs-adj'], [n1(7), 'det', 'nat-prep-vs-det'], [n1(5), 'prep', 'nat-prep-vs-det'], [n1(0), 'nom', 'nat-other'], [n5(2), 'prep', 'nat-other'], [n5(4), 'verbe', 'nat-other'],
  [n2(0), 'det', 'nat-other'], [fx('Un|det|s chat|nom|s dort|verbe|v', 'nat', [0], 'dormir', 'dort'), 'pron', 'nat-other'], // « il », « un » : pas de double lecture déterminant / pronom
  [f1([5, 6]), 'ccl', 'fn-cod-vs-ccl'], [f1([7, 8, 9]), 'cod', 'fn-cod-vs-ccl'], [f2([2]), 'cct', 'fn-cod-vs-cct'], [f2([5, 6]), 'cod', 'fn-cod-vs-cct'], [f3([3]), 'cod', 'fn-attr-vs-cod'], [f1([5, 6]), 'attr', 'fn-attr-vs-cod'],
  [f4([0, 1, 2]), 'cct', 'fn-ccl-vs-cct'], [f3([4]), 'ccl', 'fn-ccl-vs-cct'], [f4([4, 5]), 'cod', 'fn-sujet-vs-cod'], [f2([2]), 'sujet', 'fn-sujet-vs-cod'], [f3([3]), 'sujet', 'fn-other'], [f3([0, 1]), 'attr', 'fn-other'], [f4([0, 1, 2]), 'sujet', 'fn-other']
];
const suite = g => CASES.filter(([s, x, code]) => { let d; try { d = g.gramDiagnose(s, x); if (!g.gramDiagnose(s, s.ans).ok) return true; } catch (e) { return true; } return d.ok || d.code !== code; }).map(([s, x, c]) => s.text + ' ' + x + ' ≠ ' + c);
check('codes : ' + CASES.length + ' cas construits', suite(G).length === 0, suite(G).slice(0, 4).join(' | '));
check('codes : chacun des 12 codes a son cas', new Set(CASES.map(c => c[2])).size === 12);

/* table des codes réécrite (indépendante du moteur) */
const PAIRS = { 'adj nom': 'nat-adj-vs-nom', 'nom verbe': 'nat-verbe-vs-nom', 'adj adv': 'nat-adv-vs-adj', 'det prep': 'nat-prep-vs-det', 'ccl cod': 'fn-cod-vs-ccl', 'cct cod': 'fn-cod-vs-cct', 'attr cod': 'fn-attr-vs-cod', 'ccl cct': 'fn-ccl-vs-cct', 'cod sujet': 'fn-sujet-vs-cod' };
const expected = (s, x) => { const k = [x, s.ans].sort().join(' '); return k === 'det pron' ? (/^(le|la|les|l’|leur)$/i.test(s.tokens[s.tgt[0]].w) ? 'nat-det-vs-pron' : 'nat-other') : PAIRS[k] || (s.target === 'nat' ? 'nat-other' : 'fn-other'); };

/* ---------- (d) textes ---------- */
const bad = {}, fail = (k, why) => { (bad[k] = bad[k] || []).push(why); }, combos = new Set(), codes = {}; let nMsg = 0;
const LES_AUDIT = /le, la, l’ ou les/, EX = new Set(['avait']); // seule citation hors de la phrase : le test « a » / « avait »
const audit = (s, x, code, m, explain) => {
  nMsg++; const ctx = s.text + ' [' + s.tgt.map(i => s.tokens[i].w).join(' ') + '] ' + x + ' → ' + s.ans + ' ' + code + ' : ' + m;
  if (typeof m !== 'string' || m.length < 30) return fail('texte absent ou trop court', ctx);
  if (/undefined|null|NaN|\[object|Infinity/.test(m)) fail('undefined / null / NaN', ctx);
  if (/ {2}|«  »|« »|\.\.|\? \?|\( |^\s|\s$|[a-zé]\.[A-Z]/.test(m)) fail('ponctuation ou trou dans le texte', ctx);
  if (/'/.test(m)) fail('apostrophe droite', ctx);
  if (!/[.?]$/.test(m)) fail('fin de phrase', ctx);
  if (/(^|[ («])(de|que|le|la|ne) « ?[aeiouyàâéèêîôûœ]/i.test(m.replace(/« [^»]* »/g, q => q.startsWith('« ') ? '« ' + 'X »' : q))) fail('élision manquante', ctx);
  const text = ' ' + s.text.replace(/\.$/, '').toLowerCase() + ' ';
  for (const c of m.matchAll(/« ([^»]*?) »/g)) { const w = c[1].toLowerCase().replace(/ (où|quand|quoi|qui|qui ou quoi) \?$/, ''); if (EX.has(w) || w.startsWith('ne … pas') || /^qui est-ce qui .+ \?$/.test(w)) continue; // la question du sujet est citée en entier (sa forme est contrôlée par t97)
    const V = s.groups.verb.map(i => s.tokens[i].w).join(' ').toLowerCase(); if (w === V) continue; // l'auxiliaire et le participe se citent ensemble, même séparés
    const flat = text.replace(/’/g, '’ '), ww = ' ' + w.replace(/’/g, '’ ').trim() + ' '; if (!flat.includes(ww)) fail('citation absente de la phrase', c[1] + ' :: ' + ctx); }
  const w = s.tgt.map(i => s.tokens[i]).map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join(''), lbl = LBL[s.ans];
  if (!m.includes('« ' + w + ' »')) fail('le mot ou le groupe marqué n\'est pas cité', ctx);
  if (explain && s.ans === 'cod' && LES_AUDIT.test(m) !== (s.tgt.length > 1 && !/^(un|une|des|de|d’)$/.test(s.tokens[s.tgt[0]].w))) fail('« le, la, les » : seulement et toujours pour un COD défini ou possessif', ctx);
  if (explain) { if (!m.includes(lbl)) fail('explication sans la bonne réponse', ctx); return; }
  if (s.ans === 'cod') { const pr = s.tgt.length === 1; if (pr && /répond-il/.test(m)) fail('le pronom COD lui-même « répond » à une question', ctx); if (!pr && LES_AUDIT.test(m) && /^(un|une|des|de|d’)$/.test(s.tokens[s.tgt[0]].w)) fail('« le, la, les » pour un COD indéfini', ctx); }
  if (/ » \?/.test(m) && /\? » \?/.test(m)) fail('« ? » doublé', ctx);
  if (!m.includes('?')) fail('message sans question', ctx);
  const re = new RegExp('(^|[^a-zà-ÿœ])' + lbl + 's?(?![a-zà-ÿœ])', 'i'); if (re.test(m)) fail('le message donne la réponse', ctx);
};
{
  for (const p of [4, 5]) { const rng = lcg(9900 + p), ids = p === 4 ? NAT : FN; let prev = '';
    for (let k = 0; k < 3000; k++) { const s = G.genGram('ana', p, rng, prev); prev = s.key;
      if (!G.gramDiagnose(s, s.ans).ok) fail('bonne réponse refusée', s.text);
      audit(s, '-', 'explain', G.gramExplain(s), true);
      for (const x of ids) { if (x === s.ans) continue; const d = G.gramDiagnose(s, x), e = expected(s, x); codes[d.code] = (codes[d.code] || 0) + 1; combos.add(x + '>' + s.ans); if (d.ok || d.code !== e) fail('code inattendu', s.text + ' ' + x + ' : ' + d.code + ' ≠ ' + e); audit(s, x, d.code, G.gramMsg(s, d.code, x), false); } } }
  for (const [s, x, code] of CASES) { audit(s, x, code, G.gramMsg(s, code, x), false); audit(s, '-', 'explain', G.gramExplain(s), true); }
  check('audit : 6 000 phrases, ' + nMsg + ' textes, toutes les combinaisons (42 + 20), aucune anomalie', Object.keys(bad).length === 0 && combos.size === 62 && nMsg > 30000, combos.size + ' ' + Object.entries(bad).map(([k, a]) => k + ' (' + a.length + ') : ' + a.slice(0, 2).join(' || ')).join('\n'));
  check('chaque code : au moins 300 cas', Object.keys(codes).length === 12 && Object.values(codes).every(n => n >= 300), J(codes));
}
const T = (s, x) => G.gramMsg(s, G.gramDiagnose(s, x).code, x), has = (m, ...a) => a.every(x => m.includes(x));
const LES = 'le, la, l’ ou les';
const cod = d => fx('Il|pron|s prépare|verbe|v ' + d + '|det|cod ' + (d === 'de' ? 'petits|adj|cod ' : '') + (/^(les|leurs|des|de)$/.test(d) ? 'bananes' : 'banane') + '|nom|cod', 'fn', d === 'de' ? [2, 3, 4] : [2, 3], 'preparer', 'prépare');
const AV = fx('Il|pron|s a|verbe|v un|det|cod sac|nom|cod', 'fn', [2, 3], 'avoir', 'a');
const textSuite = g => { const X = s => { try { return g.gramExplain(s); } catch (e) { return ''; } }; const T = (s, x) => { try { return g.gramMsg(s, g.gramDiagnose(s, x).code, x); } catch (e) { return ''; } }; return [
  ['déterminant / pronom : le mot suivant est montré', has(T(n1(0), 'pron'), '« petit chat »', 'accompagne', 'remplace') && has(T(n2(2), 'det'), '« regarde »', 'remplace')],
  ['adjectif : le nom qualifié, ou le sujet pour un attribut', has(T(n1(1), 'nom'), 'comment est « chat »') && has(T(n3(3), 'nom'), 'comment est le sujet « Les lapins »')],
  ['passé composé : les deux mots ensemble', has(T(n5(3), 'adj'), '« a dormi »', 'deux mots') && has(T(n5(2), 'nom'), '« a dormi »')],
  ['a / à : test « avait »', has(T(n5(2), 'prep'), '« avait »') && has(T(n5(4), 'verbe'), '« avait »') && !T(n5(4), 'det').includes('avait')],
  ['préposition : ce qu\'elle introduit ; « à midi » n\'a pas de déterminant', has(T(n1(7), 'det'), '« la cour »', 'déjà') && !T(n5(4), 'det').includes('déjà') && has(T(n5(4), 'det'), '« midi »')],
  ['« pas » : cité avec « ne »', has(T(n2(4), 'verbe'), '« ne »') && !T(n1(4), 'verbe').includes('« ne »')],
  ['COD : quoi ? / où ? / quand ?', has(T(f1([5, 6]), 'ccl'), '« regarde quoi ? »', '« regarde où ? »') && has(T(f2([2]), 'cct'), 'qui ou quoi ?', 'quand ?')],
  ['remplacer par le, la, les : COD défini ou possessif seulement (message et explication)', ['la', 'les', 'l’', 'ma', 'leurs'].every(d => ['ccl', 'cct'].every(x => T(cod(d), x).includes(LES)) && X(cod(d)).includes(LES)) &&
    ['une', 'un', 'des', 'de'].every(d => ['ccl', 'cct'].every(x => has(T(cod(d), x), '« prépare quoi ? »') && !T(cod(d), x).includes(LES)) && has(X(cod(d)), 'COD', '« prépare quoi ? »') && !X(cod(d)).includes(LES)) && !T(f2([2]), 'ccl').includes(LES)],
  ['COD pronom : c\'est le nom remplacé qui répondrait, jamais le pronom, quelle que soit la réponse donnée', ['sujet', 'attr', 'ccl', 'cct'].every(x => has(T(f2([2]), x), 'remplace un nom qu’on n’a pas écrit', 'ce nom', 'répondrait', '« regarde qui ou quoi ? »') && !/répond-il/.test(T(f2([2]), x)))],
  ['sujet / COD : les deux questions sont citées de la même façon', has(T(f1([5, 6]), 'sujet'), 'Pose deux questions : « Qui est-ce qui regarde souvent ? » et « regarde quoi ? ».') && has(T(f2([2]), 'sujet'), 'Pose deux questions : « Qui est-ce qui ne la regarde pas ? » et « regarde qui ou quoi ? ».') && has(T(AV, 'sujet'), 'répond à la question « Qui est-ce qui a un sac ? ».')],
  ['« après le verbe » : dit pour un groupe COD, jamais pour un pronom placé avant le verbe', ['ccl', 'cct'].every(x => has(T(f1([5, 6]), x), 'Pose deux questions après le verbe : ') && has(T(f2([2]), x), 'Pose deux questions : ') && !/après le verbe/.test(T(f2([2]), x)))],
  ['avoir : la question « Qui est-ce qui » ne sert pas à tester le groupe qu\'elle contient déjà', has(T(AV, 'sujet'), 'Pose la question « a quoi ? » : le groupe « un sac » y répond-il ?')],
  ['explications de fonction', has(X(f1([0, 1, 2])), 'Qui est-ce qui regarde', 'sujet du verbe') && has(X(f2([2])), 'COD', 'pronom', 'répondrait') && has(X(f1([7, 8, 9])), 'où ?', 'le lieu') && !X(f1([7, 8, 9])).includes('quand') && has(X(f2([5, 6])), 'quand ?', 'quand cela se passe') && !X(f2([5, 6])).includes('où') && has(X(f3([3])), 'attribut', 'comment est le sujet « Les lapins »')],
  ['explications de nature', has(X(n1(0)), 'accompagne le nom « chat »', 'Devant un verbe') && has(X(n1(1)), 'comment est « chat »', 's’accorde') && has(X(n1(3)), 'le verbe regarder') && has(X(n5(2)), 'auxiliaire avoir', '« dormi »') && has(X(n5(3)), 'participe passé du verbe dormir', '« a »') && has(X(n2(0)), 'pronom personnel') && has(X(n2(2)), 'remplace un nom', 'Devant un nom') && has(X(n2(4)), '« ne »', 'négative') && has(X(n1(4)), 'à quelle fréquence') && has(X(n1(7)), 'introduit « la cour »')],
  ['question utile par nature', has(T(n1(0), 'nom'), 'accompagne-t-il le nom « chat »') && has(T(n1(2), 'det'), 'désigne-t-il une personne') && has(T(n1(1), 'det'), 'dit-il comment est « chat »') && has(T(n1(3), 'det'), 'autre temps', 'change-t-il') && has(T(n2(0), 'det'), 'à la place de « Il »') && has(T(n1(4), 'det'), 'à quelle fréquence') && has(T(n1(7), 'nom'), '« la cour »', 'relier')],
  ['sujet inversé : la place du groupe est signalée', has(T(f4([4, 5]), 'cod'), 'Qui est-ce qui joue ?', 'après le verbe') && !T(f1([0, 1, 2]), 'cod').includes('placé après')],
  ['explication d\'un nom : son déterminant à lui, jamais celui du nom complété', g.gramExplain(fx('Des|det|s amis|nom|s du|prep+det|s fermier|nom|s dorment|verbe|v', 'nat', [3], 'dormir', 'dort')).includes('Ici') === false && has(g.gramExplain(n1(2)), 'déterminant : « Le »')],
  ['pronom COD pris pour le sujet : la question garde le pronom', T(f2([2]), 'sujet').includes('Qui est-ce qui ne la regarde pas ?')]
]; };
textSuite(G).forEach(([n, ok]) => check('texte : ' + n, ok));
{ /* COD humain : qui ? ; chose : quoi ? */
  const h = fx('Le|det|s chat|nom|s regarde|verbe|v la|det|cod fille|nom|cod', 'fn', [3, 4], 'regarder', 'regarde'); check('texte : COD humain = « regarde qui ? »', has(T(h, 'ccl'), '« regarde qui ? »') && !T(h, 'ccl').includes('quoi'));
  /* le test proposé « au pluriel / au féminin » doit vraiment faire changer l'adjectif */
  const wrong = []; for (const a of G.GRAM_ADJ) for (const k of ['ms', 'fs', 'mp', 'fp']) { const s = fx('Le|det|s chat|nom|s est|verbe|v ' + a[k] + '|adj|attr', 'nat', [3], 'etre', 'est'), m = T(s, 'adv'), t = (m.match(/sujet (au pluriel|au singulier|féminin)/) || [])[1];
    const to = t === 'au pluriel' ? { ms: a.mp, fs: a.fp } : t === 'au singulier' ? { mp: a.ms, fp: a.fs } : t === 'féminin' ? { ms: a.fs, mp: a.fp } : {}, fam = ['ms', 'fs', 'mp', 'fp'].filter(q => a[q] === a[k] && to[q]);
    if (!fam.length || fam.every(q => to[q] === a[k])) wrong.push(a[k] + ' ' + t); }
  check('texte : le test d\'accord proposé fait changer les ' + G.GRAM_ADJ.length + ' adjectifs, à toutes leurs formes', wrong.length === 0, wrong.join(', '));
}

/* ---------- (e) mutations ---------- */
{
  const mut = (name, mk) => { let f; try { const g = mk(); f = suite(g).length + textSuite(g).filter(x => !x[1]).length + (twice(g) ? 0 : 1); } catch (e) { f = -1; } check('mutation tuée : ' + name, f > 0, String(f)); };
  check('précédence : hors règle finale, une seule règle vraie à la fois ; la dernière est toujours vraie', [[G.GRAM_NRULES, NAT, n1(0)], [G.GRAM_NRULES, NAT, n2(2)], [G.GRAM_FRULES, FN, f1([5, 6])]].every(([R, ids]) => /-other$/.test(R[R.length - 1][0]) && R[R.length - 1][1]({}) === true &&
    ids.every(x => ids.every(a => ['le', 'il'].every(w => R.slice(0, -1).filter(r => r[1]({ x, a, w })).length <= 1)))));
  mut('règles de nature en ordre inverse', () => { const g = load(SRC); g.GRAM_NRULES.reverse(); return g; });
  mut('règles de fonction en ordre inverse', () => { const g = load(SRC); g.GRAM_FRULES.reverse(); return g; });
  for (const tab of ['GRAM_NRULES', 'GRAM_FRULES']) for (let i = 0; i < G[tab].length - 1; i++) {
    mut(G[tab][i][0] + ' placé après la règle finale', () => { const g = load(SRC); g[tab].push(g[tab].splice(i, 1)[0]); return g; });
    mut(G[tab][i][0] + ' jamais vrai', () => { const g = load(SRC); g[tab][i][1] = () => false; return g; });
  }
  const src = (a, b) => () => { if (SRC.split(a).length !== 2) throw new Error('motif'); return load(SRC.replace(a, b)); };
  mut('choose en bascule', src('pick = id; return true;', 'pick = pick === id ? null : id; return true;'));
  mut('explication du CC de lieu avec « quand »', src('répond à la question où ? et précise le lieu', 'répond à la question quand ? et précise le moment'));
  mut('question de l\'adjectif faussée', src("return M + ' dit-il comment est '", "return M + ' remplace-t-il '"));
  mut('« le, la, les » pour tout COD', src('/^(le|la|les|l’|[mts](on|a|es)|[nv]otre|[nv]os|leurs?)$/.test(c.w)', 'true'));
  mut('déterminant / pronom déclaré pour n\'importe quel mot', src('&& GRAM_DETPRON.includes(c.w)', ''));
}

/* ---------- (f) état ---------- */
(async () => {
  const base = gram => ({ v: 2, settings: { name: 'Léo', level: '6e', profileDone: true, lastBackup: Date.now() }, courses: [], cards: [], decks: [], activity: { days: [], ...(gram ? { gram } : {}) } });
  const mk = async gram => { const h = make({ store: base(gram) }); await h.wait(80); return h.t; };
  const play = (t, a, p) => { let r; for (const ok of a) r = t.gramFinish('ana', p, !!ok); return r; };
  let t = await mk({ ana: { p: 4, r: [], done: 20 } }), r = play(t, [1, 1, 0, 1, 1], 4);
  check('constantes : LIVEP = MAXP = 5', t.GRAM_LIVEP === 5 && t.GRAM_MAXP === 5);
  check('série P4 réussie : palier 5 débloqué, pas encore de maîtrise', r.series === 'passed' && r.p === 5 && J(r.r) === '[]' && !t.gramState('ana').mastered && t.db.activity.gram.ana.m === undefined, J(r));
  r = play(t, [1, 1, 0, 0, 1], 5); check('série P5 ratée : rien', r.series === 'failed' && r.p === 5 && !t.gramState('ana').mastered);
  r = play(t, [1, 1, 1, 1], 5); check('série P5 en cours : pas de maîtrise avant la 5ᵉ question', r.series === 'continue' && !t.gramState('ana').mastered);
  r = t.gramFinish('ana', 5, false); check('série P5 réussie (4 sur 5) : maîtrise, p reste 5', r.series === 'passed' && r.p === 5 && t.gramState('ana').mastered === true && t.db.activity.gram.ana.m === true && t.gramState('ana').done === 35, J(r));
  r = play(t, [0, 0, 0, 0, 0], 5); check('la maîtrise ne se perd pas', r.series === 'failed' && t.gramState('ana').mastered === true);
  t = await mk({ ana: { p: 4, r: [], done: 0 } }); r = play(t, [1, 1, 1, 0, 0], 4); check('série P4 ratée : palier 4', r.series === 'failed' && r.p === 4);
  t = await mk({ ana: { p: 2, r: [1, 0], done: 2 } }); r = t.gramFinish('ana', 4, true);
  check('essai libre P4 au palier 2 : t avance, p et r intacts', r.series === 'continue' && r.p === 2 && J(r.t) === '[1]' && J(t.gramState('ana').r) === '[1,0]' && J(t.gramState('ana').t) === J({ p: 4, r: [1] }));
  r = play(t, [1, 1, 1, 1], 4); check('essai libre P4 réussi : palier 5 débloqué, pas de maîtrise', r.series === 'passed' && r.p === 5 && t.gramState('ana').t === undefined && !t.gramState('ana').mastered);
  t = await mk({ ana: { p: 2, r: [1, 0], done: 2 } }); r = play(t, [1, 0, 0, 1, 1], 5); check('essai libre P5 raté : rien ne bouge', r.series === 'failed' && r.p === 2 && J(t.gramState('ana')) === J({ p: 2, r: [1, 0], done: 7, mastered: false }), J(t.gramState('ana')));
  r = play(t, [1, 1, 1, 1, 0], 5); check('essai libre P5 réussi : palier 5 validé, donc maîtrise (comme calcul et géométrie)', r.series === 'passed' && r.p === 5 && J(r.t) === '[]' && t.gramState('ana').mastered === true && J(t.gramState('ana').r) === '[]', J(r));
  t = await mk({ ana: { p: 5, r: [1, 1, 0], done: 33 } }); check('sauvegarde à p = 5 non maîtrisée : intacte', J(t.gramState('ana')) === J({ p: 5, r: [1, 1, 0], done: 33, mastered: false }));
  r = t.gramFinish('ana', 4, false); check('rejeu de P4 à p = 5 : seul done avance', J(t.gramState('ana')) === J({ p: 5, r: [1, 1, 0], done: 34, mastered: false }));
  t = await mk(); const inc = t.backupData(); inc.activity = { ...JSON.parse(J(inc.activity)), gram: { ana: { p: 5, r: [1, 1], done: 40, m: true } } }; t.applyBackup(inc);
  check('sauvegarde importée (p = 5, maîtrisée) : intacte', J(t.db.activity.gram.ana) === J({ p: 5, r: [1, 1], done: 40, m: true }), J(t.db.activity.gram));
  done();
})();
