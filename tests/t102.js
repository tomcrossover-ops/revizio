/* Atelier de grammaire, lot 3, tâche 2 : générateur Accorder P4–P5 (gram.js, partie 1).
   P4 : attribut du sujet (être) ; P5 : participe passé avec être (accord avec le sujet) ou avoir (toujours « é », aucun donneur, noGiver).
   Mêmes familles de tests que t101 : (b) 6 000 phrases par palier contre tests/gramcheck3.js et tests/gramcheck.js, pièges ; (c) table figée des participes et des adjectifs ; (d) répartition, séries ;
   (e) devinabilité ; (f) mutations ; (g) avoid ; (h) rng dégénéré, RangeError, déterminisme. */
const { check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { makeChecker } = require('./gramcheck'), { makeChecker3 } = require('./gramcheck3');
const dir = path.join(__dirname, '..') + '/', cpu0 = process.cpuUsage();
const LEX = fs.readFileSync(dir + 'gramlex.js', 'utf8'), SRC = fs.readFileSync(dir + 'gram.js', 'utf8');
const load = src => vm.runInNewContext(LEX + '\n' + src + '\n;({ genGram, gramGenerateAcc, GRAM_GABS, GRAM_ACC_CHIPS, GRAM_ACC_PSTEM: typeof GRAM_ACC_PSTEM === "undefined" ? null : GRAM_ACC_PSTEM, GRAM_ACC_TSTEM: typeof GRAM_ACC_TSTEM === "undefined" ? null : GRAM_ACC_TSTEM,' +
  ' GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS, GRAM_DET, GRAM_PRON, GRAM_CC, GRAM_THEMES })', {});
const G = load(SRC), C = makeChecker3(G), gcheck = makeChecker(G);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const J = JSON.stringify, clone = s => JSON.parse(J(s)), pct = x => (100 * x).toFixed(1) + ' %';
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const PS = [4, 5], ENDS = { 4: ['rien', 'e', 's', 'es'], 5: ['é', 'ée', 'és', 'ées'] }, GABS = { 4: ['attr'], 5: ['pce', 'pca'] };

/* ---------- (a) paliers jouables ---------- */
check('GRAM_GABS.acc : P4 attr ; P5 pce, pca', PS.every(p => J([...(G.GRAM_GABS.acc[p] || [])]) === J(GABS[p])));
let ready = true; try { PS.forEach(p => G.genGram('acc', p, lcg(1))); } catch (e) { ready = false; }
check('genGram accepte acc, paliers 4 et 5', ready); if (!ready) { done(); return; }

/* ---------- (b) cohérence ---------- */
const gen = (g, p, seed, n) => { const rng = lcg(seed), a = []; let prev = ''; for (let i = 0; i < n; i++) { const s = g.genGram('acc', p, rng, prev); prev = s.key; a.push(s); } return a; };
const verify = (c3, gc, s) => { const e = c3.check(s); return e.length ? e : gc({ ...c3.fill(s), p: 3 }); };
const S = {}; PS.forEach(p => { S[p] = gen(G, p, 2020 + p, 6000); });
const vi = s => s.tokens.findIndex(t => t.nature === 'verbe'), W = (s, i) => (s.tokens[i] || { w: '' }).w.toLowerCase();
for (const p of PS) {
  const e3 = [], e1 = [];
  for (const s of S[p]) { const a = C.check(s); if (a.length) e3.push(s.text + ' [' + s.ans + '] → ' + a.join(' ; ')); const b = gcheck({ ...C.fill(s), p: 3 }); if (b.length) e1.push(s.text + ' [' + s.ans + '] → ' + b.join(' ; ')); }
  check(`P${p} : 6 000 phrases, donneur et fin retrouvés par gramcheck3, une seule puce possible`, e3.length === 0, e3.slice(0, 5).join('\n   ') + ` (${e3.length})`);
  check(`P${p} : phrase complétée acceptée par gramcheck (accords, groupes, plausibilité)`, e1.length === 0, e1.slice(0, 5).join('\n   ') + ` (${e1.length})`);
  check(`P${p} : forme de la Sentence (gap, giver, chips, clé, noGiver)`, S[p].every((s, i) => s.fam === 'acc' && s.p === p && s.chips === 'p' + p && GABS[p].includes(s.gab) && s.tokens.every((t, k) => t.id === k && J(Object.keys(t)) === J(['id', 'w', 'glue', 'nature'])) &&
    J(Object.keys(s.gap)) === J(['id', 'stem']) && !('target' in s) && !('tgt' in s) && !('qv' in s) && (s.gab === 'pca' ? s.noGiver === true && s.giver.length === 0 && s.ans === 'é' : !('noGiver' in s) && s.giver.length > 0) &&
    s.key === ['acc', p, s.gab, s.gap.id, s.vid, C.fill(s).text, s.ans, s.gap.stem, i ? S[p][i - 1].ans : ''].join('|')));
  check(`P${p} : variété (≥ 4 000 phrases distinctes, tous les gabarits)`, new Set(S[p].map(s => s.text)).size >= 4000 && new Set(S[p].map(s => s.gab)).size === GABS[p].length, String(new Set(S[p].map(s => s.text)).size));
}
{
  const n = (p, f) => S[p].filter(f).length, noun = x => G.GRAM_NOUNS.find(z => z.sg === x || z.pl === x), sig = x => { const y = noun(x); return y ? y.genre + (y.sg === x ? 's' : 'p') : null; };
  const subjNouns = s => s.groups.subj.map(i => W(s, i)).filter(noun), cn = s => s.giver.length === 1 && subjNouns(s).length === 2, coord = s => s.giver.length === 2, pca = s => s.gab === 'pca', mixed = s => coord(s) && new Set(s.giver.map(i => sig(W(s, i))[0])).size === 2;
  const T = {}; for (const p of PS) Object.assign(T, { [`P${p} complément du nom d'un autre genre ou nombre`]: n(p, s => cn(s) && sig(subjNouns(s)[0]) !== sig(subjNouns(s)[1])), [`P${p} coordonnés`]: n(p, coord), [`P${p} coordonnés, féminin et masculin`]: n(p, mixed),
    [`P${p} négation`]: n(p, s => /( pas) [^ ]*__/.test(s.text)), [`P${p} il, elle, ils, elles`]: n(p, s => s.giver.length === 1 && /^(ils?|elles?)$/.test(W(s, s.giver[0]))) });
  Object.assign(T, { 'P4 imparfait': n(4, s => s.tense === 'imparfait'), 'P4 futur': n(4, s => s.tense === 'futur'), 'P5 adverbe entre auxiliaire et participe': n(5, s => /(souvent|toujours|déjà|encore) [^ ]*__/.test(s.text)),
    'avoir, sujet féminin ou pluriel': n(5, s => pca(s) && (/^elles?$|^ils$/.test(W(s, s.groups.subj[0])) || (subjNouns(s)[0] && sig(subjNouns(s)[0]) !== 'ms'))), 'avoir, COD pluriel ou féminin après': n(5, s => pca(s) && s.tokens.slice(s.gap.id + 1).some(t => sig(t.w) && sig(t.w) !== 'ms')) });
  console.log('pièges : ' + Object.entries(T).map(([k, v]) => k + ' ' + v).join(' · ')); check('pièges voulus présents (≥ 100 chacun)', Object.values(T).every(v => v >= 100), J(T));
  check('P5 avec avoir : jamais de COD (le, la, l’, les, nom) avant le verbe', S[5].filter(pca).every(s => s.groups.cplts.every((g, k) => s.groups.cfn[k] !== 'cod' || g[0] > s.gap.id)));
  check('P4 et P5 avec être : jamais je, tu, nous, vous (genre inconnu)', [...S[4], ...S[5]].filter(s => !pca(s)).every(s => !s.groups.subj.some(i => /^(je|j’|tu|nous|vous)$/.test(W(s, i)))));
  const st = (p, g) => new Set(S[p].filter(s => s.gab === g).map(s => s.gap.stem)).size; check('P4 : ≥ 13 adjectifs ; P5 : 4 verbes avec être, ≥ 20 avec avoir', st(4, 'attr') >= 13 && st(5, 'pce') === 4 && st(5, 'pca') >= 20, [st(4, 'attr'), st(5, 'pce'), st(5, 'pca')].join());
}

/* ---------- (c) table figée « radical + puce » ---------- */
/* Établie au dictionnaire (dictionary-fr 3.0.0, hors dépôt), puis relue mot à mot ; elle ne vient pas du générateur. Une lettre par puce, dans l'ordre des puces :
   f = forme du mot lui-même (participe ou adjectif) ; h = la même forme s'écrit aussi comme un nom ou un verbe (une allée, une portée, le marché ; tu contentes, ils violent) : après être ou avoir, sans déterminant, seul le participe
   ou l'attribut est possible, et la réponse serait la même puce ; - = forme non attestée (brillée) ; n, v = un AUTRE mot possible à cette place : refusé. Tout radical admis doit y figurer. */
const MOTS = Object.fromEntries(('all fhfh arriv fhfh entr fhfh tomb hhhh mang ffff regard ffff aim hhhh jou fhfh saut hfhf nag fhfh lanc fhfh attrap ffff dessin ffff ramass ffff port fhfh cherch ffff lav ffff prépar ffff rang fhfh nettoy ffff chant ffff ' +
  'brill f--- pouss fhfh march h-h- travaill ffff écout ffff | content fhfh poli fhhh lent ffff fort hfhf violent hhfh bruyant ffff chaud hfff froid hfhf bleu hfhf vert hfhf noir hhhh grand hhhh petit hhhh joli ffff').match(/[^ |]+ [fhnv-]{4}/g).map(x => x.split(' ')));
const strange = g => { const bad = []; for (const [id, st] of [...g.GRAM_ACC_PSTEM, ...g.GRAM_ACC_TSTEM]) { const c = MOTS[st]; if (!c) bad.push(st + ' : non classé'); else if (/[nv]/.test(c)) bad.push(st + ' : autre mot'); else if (c.includes('-') && g.GRAM_VERBS.some(v => v.id === id && v.aux !== 'avoir')) bad.push(st + ' : forme absente'); } return bad; };
{
  const bad = strange(G); check('participes et attributs admis : tous classés au dictionnaire, aucune puce ne donne un autre mot à cette place', bad.length === 0, bad.join(' | '));
  const st = new Set([...S[4], ...S[5]].map(s => s.gap.stem)), out = [...st].filter(x => !MOTS[x]); check('phrases tirées : aucun radical hors de la table', out.length === 0, out.join());
}

/* ---------- (d) répartition, séries ---------- */
const count = (a, f) => { const m = {}; a.forEach(s => { const k = f(s); m[k] = (m[k] || 0) + 1; }); return m; };
const share = a => a.filter(s => s.gab === 'pca').length / a.length;
for (const p of PS) {
  const m = count(S[p], s => s.ans), g = count(S[p], s => s.gab), bad = []; for (let k = 0; k < 6000; k += 3000) { const c = count(S[p].slice(k, k + 3000), s => s.ans); for (const id of ENDS[p]) { const r = (c[id] || 0) / 3000; if (r < 0.08 || r > 0.45) bad.push(id + ' ' + pct(r)); } }
  console.log(`P${p} fins : ` + ENDS[p].map(i => i + ' ' + pct(m[i] / 6000)).join(' · ') + ' | gabarits : ' + Object.entries(g).map(([k, v]) => k + ' ' + pct(v / 6000)).join(' · '));
  check(`P${p} : chaque fin ≥ 8 %, la plus fréquente ≤ 45 %`, bad.length === 0, bad.join(' | '));
  let poor = 0; for (let q = 0; q < 1000; q++) if (new Set(gen(G, p, 60000 + q * 7919, 5).map(s => s.ans)).size < 3) poor++;
  console.log(`P${p} séries de 5 avec moins de 3 fins : ${pct(poor / 1000)}`); check(`P${p} : ≥ 3 fins différentes dans ≥ 95 % des séries de 5`, poor / 1000 <= 0.05, pct(poor / 1000));
}
check('P5 : avoir entre 35 et 50 % des phrases', share(S[5]) >= 0.35 && share(S[5]) <= 0.5, pct(share(S[5])));
{ const e = S[5].filter(s => s.gab === 'pce' && s.ans === 'é').length / 6000; console.log('P5 : « é » avec être ' + pct(e)); check('P5 : « é » existe aussi avec être (≥ 5 % des phrases)', e >= 0.05, pct(e)); }

/* ---------- (e) sondes ---------- */
const rate = (a, f) => a.filter(f).length / a.length, last = w => w.replace('’', '').slice(-1);
/* la meilleure table « indice → fin », apprise sur une moitié, essayée sur l'autre */
const table = (a, f) => { const h = a.length / 2, m = {}; a.slice(0, h).forEach(s => { const l = f(s); (m[l] = m[l] || {})[s.ans] = (m[l][s.ans] || 0) + 1; }); const best = l => Object.entries(m[l] || { é: 1 }).sort((x, y) => y[1] - x[1])[0][0]; return rate(a.slice(h), s => best(f(s)) === s.ans); };
const beforeVerb = s => { const i = vi(s) - 1; return /^n[e’]$/.test(W(s, i)) ? i - 1 : i; }; // le mot plein avant le verbe conjugué
const PROBES = {
  juste: a => rate(a, s => s.giver.includes(s.gap.id - 1)), // donneur = mot juste avant le trou
  avant: a => rate(a, s => s.giver.includes(vi(s) - 1)), // donneur = mot avant être ou l'auxiliaire
  lettre: a => table(a, s => last(W(s, s.gap.id - 1))), // dernière lettre du mot voisin
  aux: a => table(a, s => s.gab), // P5 : fin d'après l'auxiliaire (être ou avoir) seul
  forme: a => table(a, s => W(s, vi(s))), // forme conjuguée (est, sont, a, ont…) : le NOMBRE s'y lit, c'est la règle elle-même
  sujet: a => table(a, s => last(W(s, beforeVerb(s)))) // dernière lettre du mot avant le verbe
};
/* seuils du brief : juste, avant, aux ≤ 55 %, lettre ≤ 45 %. « forme » et « sujet » : bornes de surveillance posées ici (voir le rapport) */
const MAX = { 4: { juste: 0.55, avant: 0.55, lettre: 0.45, forme: 0.6, sujet: 0.6 }, 5: { juste: 0.55, avant: 0.55, lettre: 0.45, aux: 0.55, forme: 0.8, sujet: 0.6 } };
const probe = (a, p) => Object.fromEntries(Object.keys(MAX[p]).map(k => [k, PROBES[k](a)]));
for (const p of PS) { const o = probe(S[p], p), bad = Object.keys(o).filter(k => o[k] > MAX[p][k]);
  console.log(`P${p} sondes : ` + Object.entries(o).map(([k, v]) => k + ' ' + pct(v) + ' (≤ ' + pct(MAX[p][k]) + ')').join(' · ')); check(`P${p} : ni le donneur ni la fin ne se devinent sans analyser`, bad.length === 0, bad.map(k => k + ' ' + pct(o[k])).join(' | ')); }

/* ---------- (f) mutations ---------- */
{
  const seen = (re, ...ps) => g => ps.every(p => { const c = makeChecker3(g), rng = lcg(4400 + p); let prev = ''; // s'arrête à la première faute vue
    for (let i = 0; i < 4000; i++) { const s = g.genGram('acc', p, rng, prev); prev = s.key; if (c.check(s).some(m => re.test(m))) return true; } return false; });
  /* [nom, [[ancien, nouveau]…], détecteur] */
  const muts = [
    ['accord du participe avec avoir (« elles ont mangées »)', [["if (gab === 'pca') return [{ id, stem, ans: 'é', giver: [] }];", "if (gab === 'pca') return [{ id, stem, ans: GRAM_ACC_PEND[k], giver: [] }];"], ["v.pp[v.aux === 'etre' ? S.g + S.num : 'ms']", 'v.pp[(S.g || "m") + S.num]'], ["['pca', 'é', 74]", "['pca', 'ées', 74]"]], seen(/fin :/, 5)],
    ['avoir : le sujet donné comme donneur', [["if (gab === 'pca') return [{ id, stem, ans: 'é', giver: [] }];", '']], seen(/donneur/, 5)],
    ['noGiver oublié avec avoir', [["if (g === 'pca') s.noGiver = true;", '']], seen(/noGiver/, 5)],
    ['noGiver aussi avec être', [["if (g === 'pca') s.noGiver = true;", 's.noGiver = true;']], g => gen(g, 5, 3, 200).some(s => s.gab === 'pce' && s.noGiver)],
    ['complément du nom compté comme donneur', [['(cut < 0 ? subj : subj.slice(0, cut))', 'subj']], seen(/donneur/, 4, 5)],
    ['sujets coordonnés : féminin dès qu\'un nom est féminin', [["a.some(x => x.g === 'm') ? 'm' : 'f'", "a.every(x => x.g === 'm') ? 'm' : 'f'"], ["gns.some(x => x.g === 'm') ? 'm' : 'f'", "gns.every(x => x.g === 'm') ? 'm' : 'f'"]], seen(/fin :/, 4, 5)],
    ['un seul noyau pour deux sujets', [["GRAM_ACC_PEND[k], giver: gramAccHeads(T, subj)", "GRAM_ACC_PEND[k], giver: gramAccHeads(T, subj).slice(0, 1)"]], seen(/donneur/, 4, 5)],
    ['pronom COD avant l\'auxiliaire', [["pca: [['neg', 0.15]", "pca: [['pron', 0.15]"]], seen(/COD/, 5)],
    ['« fatigué » admis comme attribut', [['.filter(([id]) => !GRAM_PPLIKE.has(id))', '']], g => strange(g).some(m => /^fatigué/.test(m))],
    ['radical d\'un participe irrégulier admis', [['return st && forms.every(', 'return st && forms.some(']], g => strange(g).length > 0],
    ['« il est joli »', [["adjs[adjs.length - 1] === 'joli' && /^ils?$/", "false && /^ils?$/"]], seen(/« joli » pour une personne/, 4)],
    ['« le problème est grand »', [["case 'petit': case 'grand': return", "case 'petit': case 'grand': return true ||"]], seen(/attribut : taille/, 4)],
    ['« le matin elle sera contente »', [["!(s.tense === 'futur' &&", '!(false &&']], seen(/futur et moment/, 4)],
    ['« elle a aimé la fille hier »', [["if (s.vid === 'aimer') return !!O &&", "if (s.vid === 'aimer') return true || !!O &&"]], seen(/« a aimé »/, 5)],
    ['« toujours tombée »', [["if (has('toujours') &&", 'if (false &&']], seen(/« toujours tombé »/, 5)],
    ['« chercher le pain »', [["O.classe === 'aliment' || O.id === 'elephant'", "O.id === 'elephant'"]], seen(/chercher le pain/, 5)],
    ['« entrée à la maison »', [["case 'entrer': return place !== 'à la maison';", "case 'entrer': return true;"]], seen(/« entré à la maison »/, 5)],
    ['avoir trop fréquent', [["['pca', 'é', 74]", "['pca', 'é', 300]"]], g => { const a = gen(g, 5, 2025, 6000); return share(a) > 0.5 || (count(a, s => s.ans)['é'] || 0) / 6000 > 0.45; }],
    ['avoir trop rare', [["['pca', 'é', 74]", "['pca', 'é', 40]"]], g => share(gen(g, 5, 2025, 6000)) < 0.35],
    ['« é » non freiné dans les séries', [["(p === 5 ? gramAccSeries5(r[1], av[6], av[8]) : 1)", '1']], g => { let n = 0; for (let q = 0; q < 1500; q++) if (new Set(gen(g, 5, 60000 + q * 7919, 5).map(s => s.ans)).size < 3) n++; return n / 1500 > 0.05; }],
    ['P4 : sujet presque toujours collé au verbe', [["attr: [['pron', 0.12], ['bare', 0.2]", "attr: [['pron', 0.12], ['bare', 2]"]], g => probe(gen(g, 4, 2024, 6000), 4).avant > MAX[4].avant]
  ];
  const bad = []; for (const [name, subs, killed] of muts) { let src = SRC, ok = true; for (const [a, b] of subs) { if (src.split(a).length !== 2) { bad.push(name + ' : motif trouvé ' + (src.split(a).length - 1) + ' fois : ' + a); ok = false; break; } src = src.replace(a, () => b); }
    if (ok && !killed(load(src))) bad.push(name + ' : non détecté'); }
  check(`mutations de gram.js toutes détectées (${muts.length})`, bad.length === 0, bad.join(' | '));
}
{ /* phrases faussées : le vérificateur n'est pas complaisant */
  const all = [...S[4], ...S[5]], join = s => { s.text = s.tokens.map((x, i) => (i && !x.glue ? ' ' : '') + x.w).join('') + '.'; return s; };
  const fem = s => s.gab === 'pca' && (/^elles?$/.test(W(s, s.groups.subj[0])) || (G.GRAM_NOUNS.find(n => [n.sg, n.pl].includes(W(s, s.groups.subj[1]))) || {}).genre === 'f');
  const muts = [
    ['autre fin', /fin :/, all, s => { const e = ENDS[s.p]; s.ans = e[(e.indexOf(s.ans) + 1 + s.text.length % 3) % 4]; return s; }],
    ['accord avec avoir', /fin :/, S[5], s => { if (!fem(s)) return null; s.ans = 'ée'; return s; }],
    ['avoir : un donneur annoncé', /donneur/, S[5], s => { if (s.gab !== 'pca') return null; s.giver = [s.groups.subj[s.groups.subj.length - 1]]; return s; }],
    ['avoir : noGiver absent', /noGiver/, S[5], s => { if (s.gab !== 'pca') return null; delete s.noGiver; return s; }],
    ['être : noGiver posé', /noGiver/, S[5], s => { if (s.gab !== 'pce') return null; s.noGiver = true; return s; }],
    ['donneur = être ou auxiliaire', /donneur/, all, s => { if (s.gab === 'pca') return null; s.giver = [vi(s)]; return s; }],
    ['donneur = complément du nom', /donneur/, all, s => { const n = s.groups.subj.filter(i => s.tokens[i].nature === 'nom'); if (s.giver.length !== 1 || n.length !== 2) return null; s.giver = [n[1]]; return s; }],
    ['un seul donneur pour deux sujets', /donneur/, all, s => { if (s.giver.length !== 2) return null; s.giver = s.giver.slice(0, 1); return s; }],
    ['COD antéposé (« les a mangé__ »)', /COD/, S[5], s => { if (s.gab !== 'pca' || s.text.includes(' pas ')) return null; const i = vi(s); s.tokens.splice(i, 0, { id: 0, w: 'les', glue: false, nature: 'pron' }); s.tokens.forEach((t, k) => { t.id = k; }); s.gap.id++; return join(s); }],
    ['auxiliaire échangé (« sont mangé__ »)', /auxiliaire/, S[5], s => { const t = s.tokens[vi(s)], x = { est: 'a', sont: 'ont', a: 'est', ont: 'sont' }[t.w]; if (!x) return null; t.w = x; return join(s); }],
    ['nombre du sujet changé', /mal accordé/, all, s => { if (s.giver.length !== 1) return null; const t = s.tokens[s.giver[0]], n = G.GRAM_NOUNS.find(x => x.sg === t.w); if (!n) return null; t.w = n.pl; return join(s); }],
    ['puces d\'un autre palier', /hors liste/, all, s => { s.chips = s.p === 4 ? 'p1' : 'p4'; return s; }]
  ];
  const bad = []; for (const [name, re, src, f] of muts) { let n = 0, miss = 0; for (const s0 of src) { const s = f(clone(s0)); if (!s) continue; n++; if (!C.check(s).some(m => re.test(m))) miss++; } if (n < 100 || miss) bad.push(`${name} ×${n}, manquées ${miss}`); }
  check(`gramcheck3 : chaque faute injectée est rejetée par la règle attendue (${muts.length} fautes, ≥ 100 essais chacune)`, bad.length === 0, bad.join(' | '));
}

/* ---------- (g) avoid ---------- */
{ /* en P4 le verbe est toujours être et le gabarit toujours attr : seule la répétition de la phrase et du mot incomplet y est interdite */
  const again = (a, b) => a.key.split('|')[5] === b.key.split('|')[5] || (a.p !== 4 && a.gab === b.gab && a.vid === b.vid && a.ans === b.ans) || (a.gab === b.gab && a.gap.stem === b.gap.stem); let bad = 0;
  for (const p of PS) { for (let i = 1; i < 6000; i++) if (again(S[p][i - 1], S[p][i])) bad++; for (const gab of GABS[p]) { const rng = lcg(78 + p); let prev = null; for (let i = 0; i < 300; i++) { const s = G.gramGenerateAcc(p, gab, rng, prev ? prev.key : ''); if (s.gab !== gab || (prev && again(prev, s))) bad++; prev = s; } } }
  check('avoid : jamais la même phrase, ni le même mot incomplet deux fois de suite', bad === 0, String(bad));
}

/* ---------- (h) rng dégénéré, RangeError, déterminisme ---------- */
{
  const bad = []; let worst = 0;
  for (const r of [() => 0, () => 0.999999, () => NaN, () => 1]) for (const p of PS) for (const gab of GABS[p]) { let prev = '';
    for (let k = 0; k < 2; k++) { const t = process.cpuUsage(); let s; try { s = G.gramGenerateAcc(p, gab, r, prev); } catch (e) { bad.push(`P${p} ${gab} : ${e.message}`); break; } const u = process.cpuUsage(t); worst = Math.max(worst, (u.user + u.system) / 1000);
      const e = verify(C, gcheck, s); if (e.length || s.key === prev || s.gab !== gab) bad.push(`P${p} ${gab} : ${s.text} ${e.join(' ; ')}`); prev = s.key; } }
  check('rng dégénéré (0, 0,999…, NaN, 1) : phrase valide pour chaque gabarit, avec ou sans avoid, en moins de 1 s de temps processeur', bad.length === 0 && worst < 1000, bad.slice(0, 4).join(' | ') + ' ' + worst.toFixed(0) + ' ms');
}
check('RangeError : palier hors 1..5, gabarit d\'un autre palier', [0, 6, 4.5, '4', '5', null, NaN].every(p => rangeErr(() => G.genGram('acc', p))) && [[4, 'pce'], [4, 'adj'], [5, 'attr'], [3, 'attr'], [6, 'attr'], ['4', 'attr']].every(a => rangeErr(() => G.gramGenerateAcc(...a, Math.random, ''))));
check('déterminisme : même graine → même phrase', PS.every(p => J(G.genGram('acc', p, lcg(9))) === J(G.genGram('acc', p, lcg(9)))));
const cpu = process.cpuUsage(cpu0), secs = (cpu.user + cpu.system) / 1e6; console.log(`temps processeur : ${secs.toFixed(1)} s`);
check('t102 : moins de 150 s de temps processeur', secs < 150, secs + ' s');
done();
