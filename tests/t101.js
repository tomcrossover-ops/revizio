/* Atelier de grammaire, lot 3, tâche 1 : générateur Accorder P1–P3 (gram.js, partie 1).
   (a) puces et gabarits figés ; (b) 6 000 phrases par palier : donneur et fin refaits par tests/gramcheck3.js, une seule puce possible, structure et plausibilité par tests/gramcheck.js ; (c) forme de la Sentence, pièges ;
   (d) répartition, séries ; (e) sondes de devinabilité ; (f) mutations du générateur et des phrases ; (g) avoid ; (h) rng dégénéré, RangeError, déterminisme. */
const { check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { makeChecker } = require('./gramcheck'), { makeChecker3 } = require('./gramcheck3');
const dir = path.join(__dirname, '..') + '/', cpu0 = process.cpuUsage();
const LEX = fs.readFileSync(dir + 'gramlex.js', 'utf8'), SRC = fs.readFileSync(dir + 'gram.js', 'utf8');
const load = src => vm.runInNewContext(LEX + '\n' + src + '\n;({ genGram, gramGenerateAcc: typeof gramGenerateAcc === "undefined" ? null : gramGenerateAcc, GRAM_GABS, GRAM_ACC_CHIPS: typeof GRAM_ACC_CHIPS === "undefined" ? null : GRAM_ACC_CHIPS, GRAM_ACC_NSTEM, GRAM_ACC_ASTEM, GRAM_ACC_TWIN, GRAM_ACC_ECHO,' +
  ' GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS, GRAM_DET, GRAM_PRON, GRAM_CC, GRAM_THEMES })', {});
const G = load(SRC), C = makeChecker3(G), gcheck = makeChecker(G);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const J = JSON.stringify, clone = s => JSON.parse(J(s)), pct = x => (100 * x).toFixed(1) + ' %';
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const PS = [1, 2, 3], ENDS = { 1: ['rien', 'e', 's', 'es', 'x', 'aux'], 2: ['e', 'es', 'ons', 'ez', 'ent'], 3: ['e', 'es', 'ons', 'ez', 'ent'] };
const GABS = { 1: ['adjgn', 'nomgn'], 2: ['adj'], 3: ['cn', 'coord', 'sep', 'adv'] };

/* ---------- (a) puces, gabarits ---------- */
check('GRAM_ACC_CHIPS : ids, libellés et ordre fixes, gelés', !!G.GRAM_ACC_CHIPS && Object.isFrozen(G.GRAM_ACC_CHIPS) &&
  J(Object.fromEntries(Object.entries(G.GRAM_ACC_CHIPS).map(([k, a]) => [k, a.map(x => x.id)]))) === J({ p1: ENDS[1], p23: ENDS[2], p4: ['rien', 'e', 's', 'es'], p5: ['é', 'ée', 'és', 'ées'] }) &&
  Object.values(G.GRAM_ACC_CHIPS).every(a => Object.isFrozen(a) && a.every(x => Object.isFrozen(x) && x.label === (x.id === 'rien' ? 'rien à ajouter' : x.id))));
check('GRAM_GABS.acc : P1 adjgn, nomgn ; P2 adj ; P3 cn, coord, sep, adv', !!G.GRAM_GABS.acc && PS.every(p => J([...G.GRAM_GABS.acc[p]]) === J(GABS[p])));
let ready = !!G.gramGenerateAcc; try { PS.forEach(p => G.genGram('acc', p, lcg(1))); } catch (e) { ready = false; }
check('genGram accepte acc, paliers 1 à 3', ready); if (!ready) { done(); return; }

/* ---------- (b) cohérence ---------- */
const gen = (g, p, seed, n) => { const rng = lcg(seed), a = []; let prev = ''; for (let i = 0; i < n; i++) { const s = g.genGram('acc', p, rng, prev); prev = s.key; a.push(s); } return a; }; // enchaînées par avoid, comme à l'écran
const verify = (c3, gc, s) => { const e = c3.check(s); return e.length ? e : gc({ ...c3.fill(s), p: s.p === 3 ? 3 : 1 }); };
const S = {}; PS.forEach(p => { S[p] = gen(G, p, 1010 + p, 6000); });
for (const p of PS) {
  const e3 = [], e1 = [];
  for (const s of S[p]) { const a = C.check(s); if (a.length) e3.push(s.text + ' → ' + a.join(' ; ')); const b = gcheck({ ...C.fill(s), p: p === 3 ? 3 : 1 }); if (b.length) e1.push(s.text + ' [' + s.ans + '] → ' + b.join(' ; ')); }
  check(`P${p} : 6 000 phrases, donneur et fin retrouvés par gramcheck3, une seule puce possible`, e3.length === 0, e3.slice(0, 4).join('\n   ') + ` (${e3.length})`);
  check(`P${p} : phrase complétée acceptée par gramcheck (accords, groupes, plausibilité)`, e1.length === 0, e1.slice(0, 4).join('\n   ') + ` (${e1.length})`);
  check(`P${p} : forme de la Sentence (gap, giver, chips, clé), rien de « ana »`, S[p].every((s, i) => s.fam === 'acc' && s.p === p && GABS[p].includes(s.gab) && s.tokens.every((t, k) => t.id === k && J(Object.keys(t)) === J(['id', 'w', 'glue', 'nature'])) &&
    J(Object.keys(s.gap)) === J(['id', 'stem']) && !('target' in s) && !('tgt' in s) && s.key === ['acc', p, s.gab, s.gap.id, s.vid, C.fill({ ...s, tokens: s.tokens.map(t => t.w === 'aussi' ? { ...t, w: 'AUSSI' } : t) }).text.replace('AUSSI', 'aussi'), s.ans, s.gap.stem, i ? S[p][i - 1].ans : ''].join('|')));
  check(`P${p} : variété (≥ 4 000 phrases distinctes, tous les gabarits)`, new Set(S[p].map(s => s.text)).size >= 4000 && new Set(S[p].map(s => s.gab)).size === GABS[p].length, String(new Set(S[p].map(s => s.text)).size));
}
{
  const w = (s, i) => (s.tokens[i] || { w: '' }).w.toLowerCase(), n = (p, f) => S[p].filter(f).length, num = x => { const y = G.GRAM_NOUNS.find(z => z.sg === x || z.pl === x); return !y ? null : y.sg === x ? 's' : 'p'; };
  const near = (s, i) => num(w(s, i)), gone = s => near(s, s.giver[0]);
  const T = { 'cn, nombre du voisin ≠ donneur': n(3, s => s.gab === 'cn' && near(s, s.gap.id - 1) !== gone(s)), 'pronom COD de l\'autre nombre': n(3, s => (w(s, s.gap.id - 1) === 'les') !== (s.ans === 'ent') && ['le', 'la', 'les'].includes(w(s, s.gap.id - 1)) && ['e', 'ent'].includes(s.ans)),
    ne: n(3, s => /^n/.test(w(s, s.gap.id - 1)) && s.gab === 'sep'), 'coordonnés au singulier': n(3, s => s.gab === 'coord' && s.giver.every(i => near(s, i) === 's')), 'elle/elles/il/ils (P3)': n(3, s => /^(elles?|ils?)$/.test(w(s, s.giver[0]))), 'elle/elles/il/ils (P2)': n(2, s => /^(elles?|ils?)$/.test(w(s, s.giver[0]))),
    'nom masculin en -e, adjectif sans lettre': n(1, s => s.ans === 'rien' && /e$/.test(w(s, s.giver[0]))), 'nom féminin sans -e, adjectif en -e': n(1, s => s.ans === 'e' && !/e$/.test(w(s, s.giver[0]))), 'adjectif avant le nom': n(1, s => s.gab === 'adjgn' && s.giver[0] > s.gap.id) };
  console.log('pièges : ' + Object.entries(T).map(([k, v]) => k + ' ' + v).join(' · '));
  check('pièges voulus présents (≥ 100 chacun)', Object.values(T).every(v => v >= 100), J(T));
  const vb = p => new Set(S[p].map(s => s.gap.stem)); check('P2 et P3 : ≥ 18 verbes ; P1 : les 14 adjectifs au moins, ≥ 60 noms', vb(2).size >= 18 && vb(3).size >= 18 && new Set(S[1].filter(s => s.gab === 'adjgn').map(s => s.gap.stem)).size >= 14 && new Set(S[1].filter(s => s.gab === 'nomgn').map(s => s.gap.stem)).size >= 60, [vb(2).size, vb(3).size].join());
}

/* ---------- (c bis) table figée des mots « radical + puce » de P1 ---------- */
/* Établie au dictionnaire (paquet dictionary-fr 3.0.0, hors dépôt), puis relue mot à mot ; elle ne vient PAS de la liste du générateur. Une lettre par puce, dans l'ordre rien, e, s, es, x, aux :
   R = le pluriel attendu ; f = autre forme du même mot (le singulier) ; n = un autre NOM (loupes, cousines, tableaux) ; v = un VERBE (tu canardes) ; - = n'existe pas. Ajoutés à la main : prée(s), entraîneure(s), trave(s) (poutre), traine(s) (orthographe rectifiée de traîne).
   Tout nom admis au trou doit y figurer, sans n ni v. Un nom nouveau du lexique fait échouer le test tant qu'il n'est pas classé ici. */
const NOMS = Object.fromEntries((
'maître f-R--- maîtresse f-R--- écolier f-R--- écolière f-R--- directeur f-R--- directrice f-R--- garçon f-R--- fille f-R--- ami fnRn-- amie f-R--- voisin fnRn-- voisine f-R--- frère f-R--- sœur f-R--- ' +
    'cousin fnRn-- cousine f-R--- homme f-R--- femme f-R--- joueur f-R--- joueuse f-R--- nageur f-R--- nageuse f-R--- coureur f-R--- coureuse f-R--- champion f-R--- championne f-R--- entraîneur fnRn-- ' +
    'spectateur f-R--- spectatrice f-R--- promeneur f-R--- promeneuse f-R--- fermier f-R--- fermière f-R--- berger f-R--- bergère f-R--- jardinier f-R--- chat f-R--- chien f-R--- chev -----R lapin fnRn-- ' +
    'mouton f-R--- vache f-R--- cochon f-R--- âne f-R--- poule f-R--- coq f-R--- canard fvRv-- oiseau f---R- hibou f---R- hérisson f-R--- hamster f-R--- écureuil f-R--- renard fnRn-- loup fnRn-- éléphant fnRn-- ' +
    'tortue f-R--- arbre f-R--- buisson f-R--- sapin fnRn-- chêne f-R--- fleur fvRv-- herbe f-R--- feuille f-R--- tulipe f-R--- pluie f-R--- orage f-R--- vent fnRn-n brouillard f-R--- soleil f-R--- lune f-R--- ' +
    'étoile f-R--- pomme f-R--n gâteau f---R- pain f-R--- fromage f-R--- soupe f-R--- banane f-R--- orange f-R--- tarte f-R--- biscuit fvRv-- chocolat f-R--- haricot fvRv-- salade f-R--- carotte f-R--- œuf f-R--- ' +
    'poire f-R--n raisin f-R--- ballon f-R--- balle f-R--- cerceau f---R- poupée f-R--- train fnRn-- voiture f-R--- bateau f---R- peluche f-R--- jouet f-R--- dessin fvRv-- photo f-R--- carte f-R--- image f-R--- ' +
    'peinture f-R--- livre f-R--- lettre f-R--- histoire f-R--- leçon f-R--- exercice f-R--- dictée f-R--- problème f-R--- poème f-R--- phrase f-R--- mot f-R--- trav -n-n-R journ -----R chanson f-R--- texte f-R--- ' +
    'dictionnaire f-R--- cahier f-R--- cartable f-R--- trousse f-R--n crayon f-R--- stylo f-R--- classeur f-R--- sac f-R--- ordinateur f-R--- assiette f-R--- verre f-R--- bol f-R--- lampe f-R--- vase f-R--- ' +
    'coussin f-R--- couverture f-R--- rideau f---R- casque f-R--- maillot f-R--- raquette f-R--- médaille f-R--- sifflet f-R--- vélo f-R--- filet f-R--- panier f-R--- table f-R--n chaise f-R--- bureau f---R- ' +
    'tableau f---R- armoire f-R--- fenêtre f-R--- canapé f-R--- étagère f-R--- horloge f-R--- miroir f-R--- école f-R--- cantine f-R--- gymnase f-R--- bibliothèque f-R--- salle f-R--- salon f-R--- chambre f-R--- ' +
    'jardin fvRv-- garage f-R--- escalier f-R--- maison f-R--- terrain f-R--- stade f-R--- piscine f-R--- vestiaire f-R--- forêt f-R--- rivière f-R--- montagne f-R--- lac fvRv-- champ f-R--- pré fnRn-n étable f-R---').match(/[^ ]+ [^ ]{6}/g).map(x => x.split(' ')));
/* adjectifs : les quatre formes du même mot, jamais de x ni de aux (vérifié au même dictionnaire) */
const ADJS = 'content fatigué poli lent fort violent bruyant chaud froid bleu vert noir grand petit joli'.split(' ');
const twins = g => { const bad = [];
  for (const n of g.GRAM_NOUNS) { const x = g.GRAM_ACC_NSTEM.get(n.id); if (!x || g.GRAM_ACC_TWIN.has(n.id)) continue; const c = NOMS[x[0]];
    if (!c) bad.push(x[0] + ' : non classé'); else if (/[nv]/.test(c)) bad.push(x[0] + ' : autre mot (' + ENDS[1].filter((e, i) => /[nv]/.test(c[i])).map(e => x[0] + e) + ')'); else if (c.indexOf('R') !== ENDS[1].indexOf(x[1])) bad.push(x[0] + ' : pluriel attendu'); }
  for (const st of g.GRAM_ACC_ASTEM.values()) if (!ADJS.includes(st)) bad.push(st + ' : adjectif non classé'); return bad; };
{
  const bad = twins(G), used = new Set(S[1].filter(s => s.gab === 'nomgn').map(s => s.gap.stem)), useda = new Set(S[1].filter(s => s.gab === 'adjgn').map(s => s.gap.stem));
  check('noms et adjectifs admis en P1 : tous classés au dictionnaire, aucune autre puce ne donne un autre mot', bad.length === 0, bad.join(' | '));
  const out = [...used].filter(x => !NOMS[x] || /[nv]/.test(NOMS[x])).concat([...useda].filter(x => !ADJS.includes(x))); check('phrases P1 tirées : aucun radical hors de la table ou ambigu', out.length === 0, out.join());
  check('noms écrits par l\'écran : « mot » seulement, jamais un trou (table figée)', JSON.stringify([...G.GRAM_ACC_ECHO]) === '["mot"]' && !used.has('mot') && S[1].some(s => s.tokens.some(t => /^mots?$/.test(t.w))));
  check('table : un seul pluriel par nom, et le générateur n\'écarte aucun nom sans raison', Object.values(NOMS).every(c => /^[fnvR-]{6}$/.test(c) && c.split('R').length === 2) &&
    G.GRAM_NOUNS.filter(n => G.GRAM_ACC_TWIN.has(n.id)).every(n => /[nv]/.test(NOMS[G.GRAM_ACC_NSTEM.get(n.id)[0]] || '')));
}

/* ---------- (d) répartition, séries ---------- */
const count = (a, f) => { const m = {}; a.forEach(s => { const k = f(s); m[k] = (m[k] || 0) + 1; }); return m; };
for (const p of PS) {
  const bad = []; for (let k = 0; k < 6000; k += 2000) { const m = count(S[p].slice(k, k + 2000), s => s.ans); for (const id of ENDS[p]) { const r = (m[id] || 0) / 2000; if (r < (['x', 'aux'].includes(id) ? 0.04 : 0.08) || r > 0.45) bad.push(id + ' ' + pct(r)); } }
  const m = count(S[p], s => s.ans), g = count(S[p], s => s.gab); console.log(`P${p} fins : ` + ENDS[p].map(i => i + ' ' + pct(m[i] / 6000)).join(' · ') + ' | gabarits : ' + Object.entries(g).map(([k, v]) => k + ' ' + pct(v / 6000)).join(' · '));
  check(`P${p} : chaque fin ≥ 8 % (x, aux ≥ 4 %), la plus fréquente ≤ 45 %`, bad.length === 0, bad.join(' | '));
  let poor = 0; for (let q = 0; q < 1000; q++) if (new Set(gen(G, p, 60000 + q * 7919, 5).map(s => s.ans)).size < 3) poor++;
  console.log(`P${p} séries de 5 avec moins de 3 fins : ${pct(poor / 1000)}`); check(`P${p} : ≥ 3 fins différentes dans ≥ 95 % des séries de 5`, poor / 1000 <= 0.05, pct(poor / 1000));
}

/* ---------- (e) sondes ---------- */
const prevW = s => s.gap.id ? s.tokens[s.gap.id - 1].w.toLowerCase().replace('’', '') : '', lastL = s => prevW(s).slice(-1);
const PROBES = {
  juste: s => s.giver.includes(s.gap.id - 1), // « le donneur est le mot juste avant le trou »
  copie: s => { const l = lastL(s); return s.p === 1 ? s.ans === (['s', 'e', 'x'].includes(l) ? l : 'rien') : s.ans === (l === 's' ? 'es' : 'e'); }, // recopier la lettre du voisin
  nombre: s => /[sx]$/.test(lastL(s)) ? s.ans === (s.p === 1 ? 's' : 'ent') : s.ans === (s.p === 1 ? 'rien' : 'e') // voisin en s ou x : pluriel ; sinon singulier
};
const rate = (a, f) => a.filter(f).length / a.length;
/* la meilleure table « dernière lettre du voisin → fin », apprise sur une moitié, essayée sur l'autre */
const table = a => { const h = a.length / 2, m = {}; a.slice(0, h).forEach(s => { const l = lastL(s); (m[l] = m[l] || {})[s.ans] = (m[l][s.ans] || 0) + 1; }); const best = l => Object.entries(m[l] || { e: 1 }).sort((x, y) => y[1] - x[1])[0][0]; return rate(a.slice(h), s => best(lastL(s)) === s.ans); };
/* P2 : le voisin EST presque toujours le sujet ou son adjectif (gabarit adjacent) : « nombre » et « table » y lisent l'accord lui-même. Plafonds propres à P2, posés ici ; les 45 % valent pour P1 et P3 (voir le rapport). */
const MAX = { 1: { juste: 0.55, copie: 0.45, nombre: 0.45, table: 0.45 }, 2: { juste: 0.55, copie: 0.45, nombre: 0.62, table: 0.75 }, 3: { juste: 0.45, copie: 0.45, nombre: 0.45, table: 0.45 } };
const probe = (a, p) => Object.fromEntries([...Object.entries(PROBES).map(([k, f]) => [k, rate(a, f)]), ['table', table(a)]]);
for (const p of PS) { const o = probe(S[p], p), bad = Object.keys(o).filter(k => o[k] > MAX[p][k]);
  console.log(`P${p} sondes : ` + Object.entries(o).map(([k, v]) => k + ' ' + pct(v) + ' (≤ ' + pct(MAX[p][k]) + ')').join(' · ')); check(`P${p} : ni le donneur ni la fin ne se devinent d'après le mot voisin`, bad.length === 0, bad.map(k => k + ' ' + pct(o[k])).join(' | ')); }

/* ---------- (f) mutations ---------- */
{
  const errs = (g, p, n = 1000) => { const c = makeChecker3(g), gc = makeChecker(g); return gen(g, p, 4400 + p, n).flatMap(s => verify(c, gc, s)); };
  const seen = (re, ...ps) => g => ps.every(p => errs(g, p).some(m => re.test(m)));
  const over = (p, k) => g => probe(gen(g, p, 1010 + p, 6000), p)[k] > MAX[p][k];
  const muts = [
    ['fins e et es échangées au présent', "['e', 'es', 'e', 'ons', 'ez', 'ent']", "['es', 'e', 'es', 'ons', 'ez', 'ent']", g => { try { return errs(g, 2).length > 0; } catch (e) { return true; } }],
    ['fin d\'après le voisin (P3 cn : accord au complément du nom)', 'const giver = heads;', "const giver = heads.length === 1 && gab === 'cn' ? [gapId - 1] : heads;", seen(/donneur/, 3)],
    ['un seul noyau donné pour deux sujets', 'const giver = heads;', 'const giver = heads.slice(0, 1);', seen(/donneur/, 3)],
    ['nom : donneur = l\'adjectif ou le mot d\'avant', 'giver: [g[0]]', 'giver: [i - 1]', seen(/donneur/, 1)],
    ['« Les cousin__ » admis', '!GRAM_ACC_TWIN.has(n.id)', 'true', seen(/puces possibles/, 1)],
    ['« Les loup__ » admis (loups, loupes) : vu par la table et par gramcheck3', "'renard', 'loup', 'elephant'", "'renard', 'elephant'", g => { const c = makeChecker3(g), rng = lcg(31); let hit = 0, prev = '';
      for (let i = 0; i < 4000; i++) { const s = g.gramGenerateAcc(1, 'nomgn', rng, prev); prev = s.key; if (s.gap.stem === 'loup' && c.check(s).some(m => /puces possibles/.test(m))) hit++; } return hit > 0 && twins(g).some(m => /^loup :.*loupes/.test(m)); }],
    ['« Les canard__ » admis (tu canardes)', "'canard', 'fleur'", "'fleur'", g => twins(g).some(m => /^canard :/.test(m))],
    ['« Un chat aussi dort »', "d.det = 'def'; // « Le chat aussi", "d.det = d.det; // « Le chat aussi", seen(/un chat aussi/, 3)],
    ['« leur » admis', "/^(leurs?|tous)$/", '/^(tous)$/', seen(/« leur »/, 1, 2, 3)],
    ['« tous les jours » admis', "/^(leurs?|tous)$/", '/^(leurs?)$/', seen(/« leur » ou « tout »/, 1, 2, 3)],
    ['« De petits chat__ » : donneur « de »', "T[g[0]].w.toLowerCase() !== 'de'", 'true', seen(/sans déterminant pluriel clair/, 1)],
    ['adjectif de personne après le COD admis', '&& gramAccFree(a, s, i, g)', '', seen(/pourrait qualifier le sujet|adverbe/, 1)],
    ['radical changeant admis (verbes en -ger, -cer, adjectifs irréguliers)', 'return st && forms.every(', 'return st && forms.some(', g => seen(/verbe interdit/, 2, 3)(g) && seen(/adjectif interdit/, 1)(g)],
    ['couleurs invraisemblables admises', 'gramAccColorOk(n, a) &&', '', g => errs(g, 1, 3000).some(m => /couleur/.test(m))],
    ['« contentes aussi »', "gab === 'adv' ? ['', 'av']", "gab === 'adv' ? ['ap']", seen(/contentes aussi/, 3)],
    ['liste des puces de P1 changée', "gramChips([...GRAM_ACC_RIEN, ['e', 'e'], ['s', 's'], ['es', 'es'], ['x', 'x'], ['aux', 'aux']])", "gramChips([...GRAM_ACC_RIEN, ['s', 's'], ['e', 'e'], ['es', 'es'], ['x', 'x'], ['aux', 'aux']])", g => J(g.GRAM_ACC_CHIPS.p1.map(x => x.id)) !== J(ENDS[1])],
    ['fin précédente non freinée', 'r[1] === av[6] ? GRAM_ACC_SAMEKEEP[0] : r[1] === av[8] ? GRAM_ACC_SAMEKEEP[1] : 1', '1', g => { let n = 0; for (let q = 0; q < 1500; q++) if (new Set(gen(g, 2, 60000 + q * 7919, 5).map(s => s.ans)).size < 3) n++; return n / 1500 > 0.05; }],
    ['« aimer un frère le mercredi »', "case 'aimer': return", "case 'aimer': return true ||", seen(/« aimer/, 1, 2, 3)],
    ['« une jolie directrice »', "a.id === 'joli' && n.classe", "a.id === '' && n.classe", seen(/« joli »/, 1, 2)],
    ['P2 : noms sans adjectif non freinés', 'GRAM_ACC_P2 = Object.freeze({ pron: 0.08, bare: 0.05 })', 'GRAM_ACC_P2 = Object.freeze({ pron: 0.08, bare: 0.6 })', over(2, 'juste')],
    ['P1 : terminaison du nom non équilibrée', 'gramR(r) < gramAccKeep(s)', 'true', over(1, 'table')]
  ];
  const bad = []; for (const [name, a, b, killed] of muts) { if (SRC.split(a).length !== 2) { bad.push(name + ' : motif trouvé ' + (SRC.split(a).length - 1) + ' fois'); continue; } if (!killed(load(SRC.replace(a, () => b)))) bad.push(name + ' : non détecté'); }
  check(`mutations de gram.js toutes détectées (${muts.length})`, bad.length === 0, bad.join(' | '));
}
{ /* phrases faussées : le vérificateur n'est pas complaisant */
  const all = [...S[1], ...S[2], ...S[3]], P23 = [...S[2], ...S[3]];
  const muts = [
    ['autre fin', /fin :|puces possibles/, all, s => { const e = ENDS[s.p]; s.ans = e[(e.indexOf(s.ans) + 1 + s.text.length % (e.length - 1)) % e.length]; return s; }],
    ['donneur voisin (complément du nom)', /donneur/, S[3], s => { if (s.gab !== 'cn') return null; s.giver = [s.gap.id - 1]; return s; }],
    ['donneur = premier mot', /donneur/, P23, s => { if (s.giver[0] === 0) return null; s.giver = [0]; return s; }],
    ['« et » compté comme donneur', /donneur/, S[3], s => { if (s.gab !== 'coord') return null; const i = s.tokens.find(t => t.w === 'et').id; s.giver = [s.giver[0], i, s.giver[1]]; return s; }],
    ['nombre du sujet changé', /fin :/, P23, s => { const t = s.tokens[s.giver[0]], n = G.GRAM_NOUNS.find(x => x.sg === t.w); if (!n || s.gab === 'coord') return null; t.w = n.pl; s.text = s.tokens.map((x, i) => (i && !x.glue ? ' ' : '') + x.w).join('') + '.'; return s; }],
    ['radical trop court', /puces possibles|interdit|fin :/, all, s => { if (s.gap.stem.length < 3) return null; s.gap.stem = s.gap.stem.slice(0, -1); s.tokens[s.gap.id].w = s.gap.stem + '__'; s.text = s.tokens.map((x, i) => (i && !x.glue ? ' ' : '') + x.w).join('') + '.'; return s; }],
    ['puces d\'un autre palier', /hors liste/, all, s => { s.chips = s.chips === 'p1' ? 'p23' : 'p1'; return s; }]
  ];
  const bad = []; for (const [name, re, src, f] of muts) { let n = 0, miss = 0; for (const s0 of src) { const s = f(clone(s0)); if (!s) continue; n++; if (!C.check(s).some(m => re.test(m))) miss++; } if (n < 100 || miss) bad.push(`${name} ×${n}, manquées ${miss}`); }
  check(`gramcheck3 : chaque faute injectée est rejetée par la règle attendue (${muts.length} fautes, ≥ 100 essais chacune)`, bad.length === 0, bad.join(' | '));
}

/* ---------- (g) avoid ---------- */
{
  const again = (a, b) => a.key.split('|')[5] === b.key.split('|')[5] || (a.gab === b.gab && a.vid === b.vid && a.ans === b.ans) || (a.gab === b.gab && a.gap.stem === b.gap.stem); let bad = 0;
  for (const p of PS) { for (let i = 1; i < 6000; i++) if (again(S[p][i - 1], S[p][i])) bad++; for (const gab of GABS[p]) { const rng = lcg(78 + p); let prev = null; for (let i = 0; i < 300; i++) { const s = G.gramGenerateAcc(p, gab, rng, prev ? prev.key : ''); if (s.gab !== gab || (prev && again(prev, s))) bad++; prev = s; } } }
  check('avoid : jamais la même phrase, ni même gabarit + verbe + fin, ni même gabarit + mot incomplet deux fois de suite', bad === 0, String(bad));
}

/* ---------- (h) rng dégénéré, RangeError, déterminisme ---------- */
{
  const bad = []; let worst = 0;
  for (const r of [() => 0, () => 0.999999, () => NaN, () => 1]) for (const p of PS) for (const gab of GABS[p]) { let prev = '';
    for (let k = 0; k < 2; k++) { const t = process.cpuUsage(); let s; try { s = G.gramGenerateAcc(p, gab, r, prev); } catch (e) { bad.push(`P${p} ${gab} : ${e.message}`); break; } const u = process.cpuUsage(t); worst = Math.max(worst, (u.user + u.system) / 1000); // temps processeur : une machine chargée ne doit pas faire échouer le test
     
      const e = verify(C, gcheck, s); if (e.length || s.key === prev || s.gab !== gab) bad.push(`P${p} ${gab} : ${s.text} ${e.join(' ; ')}`); prev = s.key; } }
  check('rng dégénéré (0, 0,999…, NaN, 1) : phrase valide pour chaque gabarit, avec ou sans avoid, en moins de 1 s de temps processeur', bad.length === 0 && worst < 1000, bad.slice(0, 4).join(' | ') + ' ' + worst.toFixed(0) + ' ms');
}
check('RangeError : palier hors liste, gabarit d\'un autre palier, famille inconnue', [0, 6, 1.5, '1', null, NaN].every(p => rangeErr(() => G.genGram('acc', p))) && rangeErr(() => G.genGram('x', 1)) &&
  [[1, 'adj'], [2, 'cn'], [3, 'nomgn'], [0, 'adj'], [6, 'adj'], ['acc', 'adj']].every(a => rangeErr(() => G.gramGenerateAcc(...a, Math.random, ''))));
check('déterminisme : même graine → même phrase', PS.every(p => J(G.genGram('acc', p, lcg(9))) === J(G.genGram('acc', p, lcg(9)))));
const cpu = process.cpuUsage(cpu0), secs = (cpu.user + cpu.system) / 1e6; console.log(`temps processeur : ${secs.toFixed(1)} s`);
check('t101 : moins de 150 s de temps processeur', secs < 150, secs + ' s');
done();
