/* Atelier de grammaire, lot 2, tâche 1 : générateur Analyser P4 (nature d'un mot) et P5 (fonction d'un groupe), annotations de fonction (gram.js, partie 1).
   (a) groups.cfn aligné sur cplts : 6 000 phrases P1–P3, vérificateur indépendant tests/gramcheck2.js ; (b) P4/P5 : tgt/ans, cibles interdites, 6 000 phrases par palier, plus la structure (gramcheck) ;
   (c) répartition, variété des séries ; (d) sondes de position ; (e) mutations du générateur et des phrases ; (f) avoid ; (g) rng dégénéré ; RangeError ; puces figées. */
const { check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { makeChecker } = require('./gramcheck'), { makeChecker2 } = require('./gramcheck2');
const dir = path.join(__dirname, '..') + '/', cpu0 = process.cpuUsage();
const LEX = fs.readFileSync(dir + 'gramlex.js', 'utf8'), SRC = fs.readFileSync(dir + 'gram.js', 'utf8');
const load = src => vm.runInNewContext(LEX + '\n' + src + '\n;({ genGram, gramGenerate, GRAM_GABS, GRAM_NATS: typeof GRAM_NATS === "undefined" ? null : GRAM_NATS, GRAM_FNS: typeof GRAM_FNS === "undefined" ? null : GRAM_FNS,' +
  ' GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS, GRAM_DET, GRAM_PRON, GRAM_CC, GRAM_THEMES })', {});
const G = load(SRC), gcheck = makeChecker(G), C2 = makeChecker2(G);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const J = JSON.stringify, clone = s => JSON.parse(J(s)), pct = x => (100 * x).toFixed(1) + ' %';
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const low = (s, id) => s.tokens.find(t => t.id === id).w.toLowerCase();
const NAT = ['det', 'nom', 'adj', 'verbe', 'pron', 'adv', 'prep'], FN = ['sujet', 'cod', 'ccl', 'cct', 'attr'], TARGET = { 4: 'nat', 5: 'fn' };

/* ---------- puces, gabarits ---------- */
check('GRAM_NATS et GRAM_FNS : ids, libellés et ordre fixes, gelés', !!G.GRAM_NATS && !!G.GRAM_FNS &&
  J(G.GRAM_NATS.map(x => [x.id, x.label])) === J([['det', 'déterminant'], ['nom', 'nom'], ['adj', 'adjectif'], ['verbe', 'verbe'], ['pron', 'pronom'], ['adv', 'adverbe'], ['prep', 'préposition']]) &&
  J(G.GRAM_FNS.map(x => [x.id, x.label])) === J([['sujet', 'sujet'], ['cod', 'COD'], ['ccl', 'CC de lieu'], ['cct', 'CC de temps'], ['attr', 'attribut du sujet']]) &&
  [G.GRAM_NATS, G.GRAM_FNS].every(a => Object.isFrozen(a) && a.every(Object.isFrozen)));
check('GRAM_GABS : P4 = tous les gabarits P1–P3, P5 = svo, svcc, ccsv, long, sep, pc, inv', J([...(G.GRAM_GABS[4] || [])].sort()) === J([...new Set([1, 2, 3].flatMap(p => [...G.GRAM_GABS[p]]))].sort()) &&
  J([...(G.GRAM_GABS[5] || [])].sort()) === J(['svo', 'svcc', 'ccsv', 'long', 'sep', 'pc', 'inv'].sort()));

/* ---------- (a) cfn sur P1–P3 ---------- */
const LOW = [];
{
  const errs = [], seen = {};
  for (const p of [1, 2, 3]) { const rng = lcg(9800 + p); for (let i = 0; i < 2000; i++) { const s = G.genGram('ana', p, rng); LOW.push(s); const e = C2.check(s); if (e.length) errs.push(s.text + ' → ' + e.join(' ; '));
    (s.groups.cfn || []).forEach((f, k) => { const n = f === 'cod' && s.groups.cplts[k].length === 1 ? 'pronom COD' : f; seen[n] = (seen[n] || 0) + 1; }); } }
  check('P1–P3 : cfn aligné sur cplts, 6 000 phrases acceptées par gramcheck2', errs.length === 0, errs.slice(0, 4).join('\n   ') + ` (${errs.length})`);
  check('P1–P3 : COD, pronom COD, attribut, CC de lieu, CC de temps tous rencontrés (≥ 60 chacun)', ['cod', 'pronom COD', 'attr', 'ccl', 'cct'].every(k => seen[k] >= 60), J(seen));
}
let ready = true; try { G.genGram('ana', 4, lcg(1)); G.genGram('ana', 5, lcg(1)); } catch (e) { ready = false; }
check('genGram accepte les paliers 4 et 5', ready); if (!ready) { done(); return; }

/* ---------- (b) P4 et P5 ---------- */
const gen = (g, p, seed, n) => { const rng = lcg(seed), a = []; let prev = ''; for (let i = 0; i < n; i++) { const s = g.genGram('ana', p, rng, prev); prev = s.key; a.push(s); } return a; }; // enchaînées par avoid, comme à l'écran
const S = { 4: gen(G, 4, 984, 6000), 5: gen(G, 5, 985, 6000) };
for (const p of [4, 5]) {
  const e2 = [], e1 = [];
  for (const s of S[p]) { const a = C2.check(s); if (a.length) e2.push(s.text + ' → ' + a.join(' ; ')); const b = gcheck({ ...s, p: 3, target: 'verb' }); if (b.length) e1.push(s.text + ' → ' + b.join(' ; ')); }
  check(`P${p} : 6 000 phrases, tgt et ans acceptés par gramcheck2 (cible jamais interdite ni discutable)`, e2.length === 0, e2.slice(0, 4).join('\n   ') + ` (${e2.length})`);
  check(`P${p} : structure des phrases toujours acceptée par gramcheck (accords, groupes, plausibilité)`, e1.length === 0, e1.slice(0, 4).join('\n   ') + ` (${e1.length})`);
  check(`P${p} : p, target, gabarit, clé 'ana|p|gab|cible|verbe|texte|tgt|ans'`, S[p].every(s => s.fam === 'ana' && s.p === p && s.target === TARGET[p] && G.GRAM_GABS[p].includes(s.gab) && s.key === ['ana', p, s.gab, s.target, s.vid, s.text, s.tgt.join(','), s.ans].join('|')));
  check(`P${p} : variété (≥ 25 verbes, ≥ 4 000 phrases distinctes, tous les gabarits)`, new Set(S[p].map(s => s.vid)).size >= 25 && new Set(S[p].map(s => s.text)).size >= 4000 && new Set(S[p].map(s => s.gab)).size === G.GRAM_GABS[p].length);
}
check('P4 : jamais au, aux, du, et, ne, n’', S[4].every(s => !['au', 'aux', 'du', 'et', 'ne', 'n’'].includes(low(s, s.tgt[0]))));
{
  const n = f => S[4].filter(f).length, w = s => low(s, s.tgt[0]);
  check('P4 : pièges présents (pronom COD le/la/les/l’, « pas », participe, auxiliaire, adjectif attribut, « de » préposition ; ≥ 30 chacun)', [s => ['le', 'la', 'les', 'l’'].includes(w(s)) && s.ans === 'pron', s => w(s) === 'pas',
    s => s.groups.verb[1] === s.tgt[0], s => s.groups.verb.length === 2 && s.groups.verb[0] === s.tgt[0], s => s.ans === 'adj' && s.groups.cplts.some(g => g.length === 1 && g[0] === s.tgt[0]), s => w(s) === 'de'].every(f => n(f) >= 30));
  const m = f => S[5].filter(f).length;
  check('P5 : pièges présents (pronom COD, sujet inversé, sujet pronom, CC en tête ; ≥ 60 chacun)', [s => s.ans === 'cod' && s.tgt.length === 1, s => s.ans === 'sujet' && s.gab === 'inv', s => s.ans === 'sujet' && s.tgt.length === 1, s => /^cc/.test(s.ans) && s.tgt[0] === 0].every(f => m(f) >= 60));
}
{ /* COD nominal + lieu collé, relu ici sur les groupes : jamais une cible ; la phrase sert encore pour son sujet, et COD comme lieu restent demandés ailleurs */
  const glue = s => s.groups.cplts.findIndex((g, k) => s.groups.cfn[k] === 'cod' && g.length > 1 && s.groups.cfn[k + 1] === 'ccl' && s.groups.cplts[k + 1][0] === g[g.length - 1] + 1);
  const T = S[5].filter(s => glue(s) >= 0), bad = T.filter(s => { const k = glue(s); return [s.groups.cplts[k][0], s.groups.cplts[k + 1][0]].includes(s.tgt[0]); });
  console.log(`P5 : ${T.length} phrases avec COD nominal + lieu collé (cibles : ${[...new Set(T.map(s => s.ans))].join(', ')}), ${bad.length} cible fautive`);
  check('P5 : COD nominal suivi aussitôt d\'un CC de lieu : ni l\'un ni l\'autre n\'est la cible ; ces phrases servent encore (sujet)', bad.length === 0 && T.length >= 30 && T.every(s => s.ans === 'sujet') &&
    S[5].filter(s => s.ans === 'cod' && s.tgt.length > 1).length >= 300, bad.slice(0, 3).map(s => s.text).join(' | ') + ' ' + T.length);
}
{ /* chaque gabarit porte exactement les réponses attendues (liste écrite ici) */
  const N6 = ['det', 'nom', 'adj', 'verbe', 'adv'], want = { 4: { sv: [...N6, 'pron'], svo: [...N6, 'pron'], long: [...N6, 'prep'], coord: [...N6, 'prep'], inv: [...N6, 'prep'] }, 5: { svo: ['sujet', 'cod', 'attr'], svcc: ['sujet', 'cod', 'ccl', 'cct'], pc: ['sujet', 'cod', 'ccl', 'cct'], inv: ['sujet', 'ccl'] } };
  const bad = []; for (const p of [4, 5]) for (const gab of G.GRAM_GABS[p]) { const got = [...new Set(S[p].filter(s => s.gab === gab).map(s => s.ans))].sort(), w = [...(want[p][gab] || (p === 4 ? NAT : FN))].sort(); if (J(got) !== J(w)) bad.push(`P${p} ${gab} : ${got}`); }
  check('chaque gabarit fait jouer toutes les réponses qu\'il peut porter', bad.length === 0, bad.join(' | '));
}

/* ---------- (c) répartition ---------- */
const share = (a, f) => { const m = {}; let n = 0; for (const s of a) if (f(s)) { m[s.ans] = (m[s.ans] || 0) + 1; n++; } const top = Object.entries(m).sort((x, y) => y[1] - x[1])[0] || ['-', 0]; return { n, top: top[0], r: n ? top[1] / n : 0, m }; };
for (const p of [4, 5]) {
  const ids = p === 4 ? NAT : FN, bad = [];
  for (let k = 0; k < 6000; k += 2000) { const x = share(S[p].slice(k, k + 2000), () => true); for (const id of ids) if ((x.m[id] || 0) / 2000 < 0.08) bad.push(id + ' ' + pct((x.m[id] || 0) / 2000)); if (x.r > 0.45) bad.push(x.top + ' ' + pct(x.r)); }
  const all = share(S[p], () => true); console.log(`P${p} répartition : ` + ids.map(i => i + ' ' + pct((all.m[i] || 0) / all.n)).join(' · '));
  check(`P${p} : chaque réponse ≥ 8 %, la plus fréquente ≤ 45 % (3 échantillons de 2 000)`, bad.length === 0, bad.join(' | '));
  const T = []; for (let q = 0; q < 1500; q++) T.push(new Set(gen(G, p, 50000 + q * 7919, 5).map(s => s.ans)).size); // 1 500 séries indépendantes
  const poor = T.filter(n => n < 3).length / T.length; console.log(`P${p} séries de 5 avec moins de 3 puces : ${pct(poor)}`);
  check(`P${p} : au moins 3 puces différentes dans ≥ 95 % des séries de 5`, poor <= 0.05, pct(poor));
}

/* ---------- (d) sondes de position ---------- */
const groupsOf = s => [s.groups.subj, ...s.groups.cplts].sort((a, b) => a[0] - b[0]);
const probes4 = a => { const o = []; for (let i = 0; i < 20; i++) for (const [n, f] of [['rang ' + i, s => s.tgt[0] === i], ['rang depuis la fin ' + i, s => s.tokens.length - 1 - s.tgt[0] === i]]) { const x = share(a, f); if (x.n >= 100) o.push({ ...x, nb: x.n, n, max: 0.45 }); }
  const d = share(a, s => ['le', 'la', 'les', 'l’'].includes(low(s, s.tgt[0]))); o.push({ ...d, nb: d.n, n: 'le/la/les/l’', max: 0.75 }); return o; };
const probes5 = a => { const last = s => s.groups.verb[s.groups.verb.length - 1]; return [
  ['premier groupe', s => groupsOf(s)[0][0] === s.tgt[0]], ['dernier groupe', s => groupsOf(s).pop()[0] === s.tgt[0]],
  ['groupe juste après le verbe', s => { const g = groupsOf(s).find(x => x[0] > last(s)); return !!g && g[0] === s.tgt[0]; }], ['groupe après le verbe', s => s.tgt[0] > last(s)], ['groupe avant le verbe', s => s.tgt[0] < s.groups.verb[0]],
  ['groupe juste avant le verbe', s => { const g = groupsOf(s).filter(x => x[0] < s.groups.verb[0]).pop(); return !!g && g[0] === s.tgt[0]; }]].map(([n, f]) => { const x = share(a, f); return { ...x, nb: x.n, n, max: 0.55 }; }); };
for (const [p, o] of [[4, probes4(S[4])], [5, probes5(S[5])]]) {
  console.log(`P${p} sondes de position :\n  ` + o.map(x => `${x.nb} × ${x.n} : ${x.top} ${pct(x.r)}`).join('\n  '));
  check(`P${p} : la position de la cible ne livre pas la réponse (${p === 4 ? 'rang du mot ≤ 45 %, « le = déterminant » ≤ 75 %' : 'premier, dernier, juste après, juste avant ≤ 55 %'})`, o.length > 5 && o.every(x => x.r <= x.max), o.filter(x => x.r > x.max).map(x => x.n + ' ' + x.top + ' ' + pct(x.r)).join(' | '));
}

/* ---------- (e) mutations ---------- */
{ /* le générateur faussé : une substitution dans gram.js, puis le vérificateur ou une sonde doit le voir */
  const errs = (g, p, n = 1500) => { const c = makeChecker2(g); return gen(g, p, 4300 + p, n).flatMap(s => c.check(s)); };
  const seen = (re, ...ps) => g => ps.every(p => errs(g, p).some(m => re.test(m)));
  const muts = [
    ['CC de lieu et de temps échangés', "c.kind === 'lieu' ? 'ccl' : 'cct'", "c.kind === 'lieu' ? 'cct' : 'ccl'", seen(/fonction de/, 1, 3, 5)],
    ['attribut annoncé COD', "v.attr ? 'attr' : 'cod'", "'cod'", seen(/fonction de/, 1, 3)],
    ['cfn dans l\'ordre inverse', 'order.map(k => segs[k].fn)', 'order.map(k => segs[k].fn).reverse()', seen(/fonction de/, 3, 5)],
    ['« le/la/les » toujours déterminant', "'le', nature: 'pron' }]", "'le', nature: 'det' }]", seen(/nature de « l/, 1, 3, 4)],
    ['contractés admis comme cible', 'GRAM_NATSET.includes(t.nature) &&', "(t.nature === 'prep+det' ? (t.nature = 'prep') : GRAM_NATSET.includes(t.nature)) &&", seen(/cible interdite « (au|aux|du|des) »/, 4)],
    ['« ne » admis comme cible', "!['ne', 'n’', 'tous']", "!['tous']", seen(/cible interdite « n/, 4)],
    ['« tous » admis comme cible', "['ne', 'n’', 'tous']", "['ne', 'n’']", g => errs(g, 4, 15000).some(m => /discutable « tous »/.test(m))],
    ['« de » article admis comme cible', "!(W[i] === 'de' && t.nature === 'det')", 'true', seen(/discutable « de »/, 4)],
    ['« fatigué » admis comme cible', '!GRAM_PPFORMS.has(W[i])', 'true', seen(/discutable « fatigué/, 4)],
    ['« soir » de « hier soir » admis', "!(W[i] === 'soir' && W[i - 1] === 'hier')", 'true', g => errs(g, 4, 15000).some(m => /discutable « soir »/.test(m))],
    ['lieu essentiel admis comme cible', "!(c.ans === 'ccl' && v.cc)", 'true', seen(/complément essentiel/, 5)],
    ['lieu collé au COD nominal admis (les deux cibles)', '!glued.has(c.tgt[0]) &&', '', seen(/lieu collé au COD/, 5)],
    ['lieu collé au COD : COD seul encore admis', 'glued.add(g[0]).add(nx[0])', 'glued.add(nx[0])', seen(/lieu collé au COD/, 5)],
    ['lieu collé au COD : lieu seul encore admis', 'glued.add(g[0]).add(nx[0])', 'glued.add(g[0])', seen(/lieu collé au COD/, 5)],
    ['lieu de « ranger » admis', "!(c.ans === 'ccl' && GRAM_LIEUX.includes(v.id))", 'true', seen(/complément essentiel/, 5)],
    ['« violent » admis comme cible', "'violent', 'violente'", "'violente'", g => errs(g, 4, 60000).some(m => /homographe « violent »/.test(m))],
    ['« bord » admis comme cible', "W[i] !== 'bord'", 'true', g => errs(g, 4, 15000).some(m => /discutable « bord »/.test(m))],
    ['« fort » après le verbe admis comme cible', "!(W[i] === 'fort' && i > s.groups.verb[0])", 'true', g => errs(g, 4, 15000).some(m => /discutable « fort »/.test(m))],
    ['« calme » admis comme cible', '!GRAM_ADJHOMO.includes(W[i])', 'true', seen(/adjectif homographe/, 4)],
    ['« le soir » collé au verbe admis', "!(c.ans === 'cct' && !cfn.includes('cod') && W[c.tgt[0]] === 'le' && verb.includes(c.tgt[0] - 1))", 'true', seen(/collé à un verbe/, 5)],
    ['« pousse le sapin » admis', ' && GRAM_IMPER.includes(v.id))', ' && false)', seen(/impératif/, 5)],
    ['pronoms sujets non freinés', "=== 'pron' && s.groups.subj.includes(c.tgt[0]) ? 0.3 : 1", "=== 'pron' && !s.groups.subj.includes(c.tgt[0]) ? 0.1 : 1", g => probes4(gen(g, 4, 7, 6000)).some(x => x.r > x.max)],
    ['réponse précédente non freinée', 'id === av[7] ? GRAM_SAMEKEEP[target] : 1', '1', g => { let n = 0; for (let q = 0; q < 1500; q++) if (new Set(gen(g, 5, 50000 + q * 7919, 5).map(s => s.ans)).size < 3) n++; return n / 1500 > 0.05; }]
  ];
  const bad = []; for (const [name, a, b, killed] of muts) { if (SRC.split(a).length !== 2) { bad.push(name + ' : motif trouvé ' + (SRC.split(a).length - 1) + ' fois'); continue; } if (!killed(load(SRC.replace(a, () => b)))) bad.push(name + ' : non détecté'); }
  check(`mutations de gram.js toutes détectées (${muts.length})`, bad.length === 0, bad.join(' | '));
}
{ /* phrases faussées : le vérificateur n'est pas complaisant */
  const muts = [
    ['deux fonctions échangées', /fonction de/, [...LOW, ...S[5]], s => { const f = s.groups.cfn; if (f.length < 2) return null; [f[0], f[1]] = [f[1], f[0]]; return s; }],
    ['cfn trop court', /non aligné/, LOW, s => { if (!s.groups.cfn.length) return null; s.groups.cfn.pop(); return s; }],
    ['autre nature en réponse', /P4 : réponse/, S[4], s => { s.ans = NAT[(NAT.indexOf(s.ans) + 1 + s.text.length % 6) % 7]; return s; }],
    ['autre fonction en réponse', /P5 : réponse/, S[5], s => { s.ans = FN[(FN.indexOf(s.ans) + 1 + s.text.length % 4) % 5]; return s; }],
    ['groupe cible incomplet', /groupe entier/, S[5], s => { if (s.tgt.length < 2) return null; s.tgt.pop(); return s; }],
    ['verbe marqué comme groupe', /groupe entier/, S[5], s => { s.tgt = s.groups.verb.slice(); return s; }],
    ['cible sur « et »', /interdite « et »/, S[4], s => { const t = s.tokens.find(x => x.w === 'et'); if (!t) return null; s.tgt = [t.id]; return s; }],
    ['deux mots marqués en P4', /un seul mot/, S[4], s => { s.tgt = [0, 1]; return s; }]
  ];
  const bad = []; for (const [name, re, src, f] of muts) { let n = 0, miss = 0; for (const s0 of src) { const s = f(clone(s0)); if (!s) continue; n++; if (!C2.check(s).some(m => re.test(m))) miss++; } if (n < 100 || miss) bad.push(`${name} ×${n}, manquées ${miss}`); }
  check(`gramcheck2 : chaque faute injectée est rejetée par la règle attendue (${muts.length} fautes, ≥ 100 essais chacune)`, bad.length === 0, bad.join(' | '));
}

/* ---------- (f) avoid ---------- */
{
  let bad = 0; const again = (a, b) => a.text === b.text || a.key === b.key || (a.gab === b.gab && a.vid === b.vid);
  for (const p of [4, 5]) { for (let i = 1; i < S[p].length; i++) if (again(S[p][i - 1], S[p][i])) bad++;
    for (const gab of G.GRAM_GABS[p]) { const rng = lcg(77 + p); let prev = null; for (let i = 0; i < 300; i++) { const s = G.gramGenerate(p, gab, TARGET[p], rng, prev ? prev.key : ''); if (prev && again(prev, s)) bad++; prev = s; } } }
  check('avoid : jamais la même phrase ni le même gabarit + verbe deux fois de suite (enchaînement réel, puis gabarit imposé)', bad === 0, String(bad));
}

/* ---------- (g) rng dégénéré, RangeError, déterminisme ---------- */
{
  const bad = []; let worst = 0;
  for (const r of [() => 0, () => 0.999999, () => NaN, () => 1]) for (const p of [4, 5]) for (const gab of G.GRAM_GABS[p]) { let prev = '';
    for (let k = 0; k < 2; k++) { const t = Date.now(); let s; try { s = G.gramGenerate(p, gab, TARGET[p], r, prev); } catch (e) { bad.push(`P${p} ${gab} : ${e.message}`); break; } worst = Math.max(worst, Date.now() - t);
      const e = [...C2.check(s), ...gcheck({ ...s, p: 3, target: 'verb' })]; if (e.length || s.key === prev || s.gab !== gab) bad.push(`P${p} ${gab} : ${s.text} ${e.join(' ; ')}`); prev = s.key; } }
  check('rng dégénéré (0, 0,999…, NaN, 1) : phrase valide pour chaque gabarit, avec ou sans avoid, en moins de 1 s', bad.length === 0 && worst < 1000, bad.slice(0, 4).join(' | ') + ' ' + worst + ' ms');
}
check('RangeError : palier hors 1..5, gabarit sans cible admissible, cible d\'un autre palier', [0, 6, 4.5, '4', null, NaN].every(p => rangeErr(() => G.genGram('ana', p))) && rangeErr(() => G.genGram('acc', 4)) &&
  [[5, 'sv', 'fn'], [5, 'coord', 'fn'], [4, 'sv', 'fn'], [4, 'sv', 'verb'], [5, 'svo', 'nat'], [5, 'svo', 'subj'], [3, 'long', 'nat'], [1, 'svo', 'fn'], [4, 'x', 'nat']].every(a => rangeErr(() => G.gramGenerate(...a, Math.random, ''))));
check('déterminisme : même graine → même phrase', [4, 5].every(p => J(G.genGram('ana', p, lcg(9))) === J(G.genGram('ana', p, lcg(9)))));
const cpu = process.cpuUsage(cpu0), secs = (cpu.user + cpu.system) / 1e6; console.log(`temps processeur : ${secs.toFixed(1)} s`); // pas l'horloge : une machine chargée ne doit pas faire échouer le test
check('t98 : moins de 90 s de temps processeur', secs < 90, secs + ' s');
done();
