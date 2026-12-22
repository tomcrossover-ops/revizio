/* Atelier de grammaire, lot 1, tâche 2 : l'assembleur et le générateur de phrases annotées (gram.js, partie 1), famille Analyser P1–P3.
   (a) assembleur : élisions et contractions sur TOUS les mots du lexique, attendus recalculés ici par des règles écrites à part ;
   (b) 3 000 phrases par palier validées par le second vérificateur indépendant tests/gramcheck.js (accords, GN, groupes, plausibilité, lexique) ;
   (c) le groupe sujet comprend son complément du nom et les sujets coordonnés, jamais un complément du verbe ;
   (d) `avoid` évite la répétition ; (e) sondes anti-devinette (stratégies naïves ≤ 45 % par palier × gabarit × cible, 2 000 tirages) ;
   (f) RangeError hors paliers ; (g) jetons `glue` (texte reconstruit = text) ; branchement index.html / sw.js / harness / t3. */
const { check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { makeChecker } = require('./gramcheck');
const dir = path.join(__dirname, '..') + '/';
const t0 = Date.now();
const exists = fs.existsSync(dir + 'gram.js');
check('gram.js existe', exists);
if (!exists) { done(); return; }
const SRC = fs.readFileSync(dir + 'gram.js', 'utf8');
const G = vm.runInNewContext(fs.readFileSync(dir + 'gramlex.js', 'utf8') + '\n' + SRC +
  '\n;({ genGram, gramAssemble, gramGenerate, GRAM_GABS, GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS, GRAM_DET, GRAM_PRON, GRAM_CC, GRAM_THEMES })', {});
const { genGram, gramAssemble, gramGenerate, GRAM_GABS } = G;
const L = { GRAM_NOUNS: G.GRAM_NOUNS, GRAM_ADJ: G.GRAM_ADJ, GRAM_VERBS: G.GRAM_VERBS, GRAM_DET: G.GRAM_DET, GRAM_PRON: G.GRAM_PRON, GRAM_CC: G.GRAM_CC, GRAM_THEMES: G.GRAM_THEMES };
const gcheck = makeChecker(L);
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const rangeErr = f => { try { f(); } catch (e) { return !!e && e.name === 'RangeError'; } return false; };
const join = toks => toks.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('');

/* ---------- (a) assembleur, sur tout le lexique ---------- */
{
  const VOW = /^[aeiouyàâäéèêëîïôöùûüœ]/;
  const voy = n => n.h ? n.h === 'muet' : VOW.test(n.sg);
  const nounPart = (n, pl) => ({ w: pl ? n.pl : n.sg, nature: 'nom', h: n.h });
  const bad = [];
  const exp = (got, want, what) => { if (got !== want) bad.push(what + ' : « ' + got + ' » au lieu de « ' + want + ' »'); };
  const asm = parts => join(gramAssemble(parts));
  for (const n of L.GRAM_NOUNS) {
    const f = n.genre === 'f', v = voy(n), D = L.GRAM_DET;
    exp(asm([{ w: f ? 'la' : 'le', nature: 'det' }, nounPart(n)]), v ? 'l’' + n.sg : (f ? 'la ' : 'le ') + n.sg, 'défini');
    exp(asm([{ w: 'les', nature: 'det' }, nounPart(n, true)]), 'les ' + n.pl, 'défini pluriel');
    exp(asm([{ w: 'à', nature: 'prep' }, { w: f ? 'la' : 'le', nature: 'det' }, nounPart(n)]), v ? 'à l’' + n.sg : f ? 'à la ' + n.sg : 'au ' + n.sg, 'à + le');
    exp(asm([{ w: 'à', nature: 'prep' }, { w: 'les', nature: 'det' }, nounPart(n, true)]), 'aux ' + n.pl, 'à + les');
    exp(asm([{ w: 'de', nature: 'prep' }, { w: f ? 'la' : 'le', nature: 'det' }, nounPart(n)]), v ? 'de l’' + n.sg : f ? 'de la ' + n.sg : 'du ' + n.sg, 'de + le');
    exp(asm([{ w: 'de', nature: 'prep' }, { w: 'les', nature: 'det' }, nounPart(n, true)]), 'des ' + n.pl, 'de + les');
    exp(asm([{ w: 'de', nature: 'prep' }, { w: D.poss.je[n.genre + 's'], nature: 'det' }, nounPart(n)]), 'de ' + (f && v ? 'mon' : D.poss.je[n.genre + 's']) + ' ' + n.sg, 'de + possessif');
    for (const pers of ['je', 'tu', 'il']) exp(asm([{ w: D.poss[pers][n.genre + 's'], nature: 'det' }, nounPart(n)]), (f && v ? { je: 'mon', tu: 'ton', il: 'son' }[pers] : D.poss[pers][n.genre + 's']) + ' ' + n.sg, 'possessif ' + pers);
    exp(asm([{ w: f ? 'une' : 'un', nature: 'det' }, nounPart(n)]), (f ? 'une ' : 'un ') + n.sg, 'indéfini');
    exp(asm([{ w: 'des', nature: 'det' }, nounPart(n, true)]), 'des ' + n.pl, 'indéfini pluriel');
    const petit = L.GRAM_ADJ.find(a => a.id === 'petit'), k = n.genre + 'p';
    exp(asm([{ w: 'des', nature: 'det' }, { w: petit[k], nature: 'adj' }, nounPart(n, true)]), 'de ' + petit[k] + ' ' + n.pl, 'des + adjectif avant');
    exp(asm([{ w: f ? 'la' : 'le', nature: 'det' }, { w: petit[n.genre + 's'], nature: 'adj' }, nounPart(n)]), (f ? 'la ' : 'le ') + petit[n.genre + 's'] + ' ' + n.sg, 'défini + adjectif');
    if (!f) exp(asm([{ w: 'ce', nature: 'det' }, nounPart(n)]), (v ? 'cet ' : 'ce ') + n.sg, 'ce → cet');
    const toks = gramAssemble([{ w: f ? 'la' : 'le', nature: 'det' }, nounPart(n)]);
    if (v && !(toks.length === 2 && toks[0].w === 'l’' && toks[1].glue === true && toks[0].glue === false)) bad.push('élision non collée : ' + n.sg);
    if (!v && toks.some(t => t.glue)) bad.push('colle sans élision : ' + n.sg);
  }
  for (const vb of L.GRAM_VERBS) for (const tense of ['present', 'imparfait', 'futur']) vb.forms[tense].forEach((f, i) => {
    const v = VOW.test(f);
    if (i === 0) exp(asm([{ w: 'je', nature: 'pron' }, { w: f, nature: 'verbe' }]), (v ? 'j’' : 'je ') + f, 'je');
    exp(asm([{ w: 'ne', nature: 'adv' }, { w: f, nature: 'verbe' }, { w: 'pas', nature: 'adv' }]), (v ? 'n’' : 'ne ') + f + ' pas', 'ne');
    exp(asm([{ w: 'la', nature: 'pron' }, { w: f, nature: 'verbe' }]), (v ? 'l’' : 'la ') + f, 'pronom COD');
    exp(asm([{ w: 'ne', nature: 'adv' }, { w: 'le', nature: 'pron' }, { w: f, nature: 'verbe' }]), 'ne ' + (v ? 'l’' : 'le ') + f, 'ne + pronom COD');
  });
  check('assembleur : élisions et contractions exactes sur tous les noms et toutes les formes verbales (le/la → l’, de → d’, à/de + le/les, ma → mon, des → de, ce → cet, je → j’, ne → n’)', bad.length === 0, bad.slice(0, 6).join(' | ') + ` (${bad.length})`);
  const tk = gramAssemble([{ w: 'à', nature: 'prep' }, { w: 'le', nature: 'det' }, { w: 'gymnase', nature: 'nom' }]);
  check('assembleur : jetons { id, w, glue, nature }, ids distincts, contraction en un seul jeton', tk.length === 2 && tk[0].w === 'au' && tk.every(t => 'id' in t && typeof t.w === 'string' && typeof t.glue === 'boolean' && typeof t.nature === 'string') && new Set(tk.map(t => t.id)).size === 2);
}

/* ---------- (b) 3 000 phrases par palier, second vérificateur ---------- */
const S = { 1: [], 2: [], 3: [] };
for (const p of [1, 2, 3]) {
  const rng = lcg(1000 + p), errs = [];
  for (let i = 0; i < 3000; i++) { const s = genGram('ana', p, rng); S[p].push(s); const e = gcheck(s); if (e.length) errs.push(s.text + ' → ' + e.join(' ; ')); }
  check(`P${p} : 3 000 phrases acceptées par le second vérificateur (accords, GN, groupes, plausibilité, lexique)`, errs.length === 0, errs.slice(0, 5).join('\n   ') + ` (${errs.length})`);
  const verbs = new Set(S[p].map(s => s.key.split('|')[4])), texts = new Set(S[p].map(s => s.text));
  check(`P${p} : variété (≥ 25 verbes, ≥ 2 000 phrases distinctes sur 3 000)`, verbs.size >= 25 && texts.size >= 2000, verbs.size + ' / ' + texts.size);
  const gabs = new Set(S[p].map(s => s.gab));
  check(`P${p} : tous les gabarits tirés (${GRAM_GABS[p].join(', ')})`, GRAM_GABS[p].every(g => gabs.has(g)) && gabs.size === GRAM_GABS[p].length);
}
check('P1 : cible verbe, présent ; P2 : cible sujet, présent', S[1].every(s => s.target === 'verb' && s.tense === 'present' && s.p === 1) && S[2].every(s => s.target === 'subj' && s.tense === 'present' && s.p === 2));
check('P3 : cibles verbe et sujet (chacune ≥ 35 %), passé composé présent (verbe = auxiliaire + participe)', ['verb', 'subj'].every(t => S[3].filter(s => s.target === t).length >= 1050) &&
  S[3].filter(s => s.gab === 'pc').every(s => s.tense === 'pc' && s.groups.verb.length === 2) && S[3].some(s => s.tense === 'pc'));
check('P1–P2 : un seul verbe d\'un mot, pronoms sujets présents', [1, 2].every(p => S[p].every(s => s.groups.verb.length === 1) && S[p].some(s => s.groups.subj.length === 1 && s.tokens.find(t => t.id === s.groups.subj[0]).nature === 'pron')));

/* le second vérificateur n'est pas complaisant : des phrases faussées exprès sont toutes rejetées */
{
  const clone = s => JSON.parse(JSON.stringify(s)), txt = s => s.tokens.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.';
  const W = (s, id) => s.tokens.find(t => t.id === id);
  const muts = {
    'verbe à une autre personne': s => { if (s.groups.verb.length !== 1) return null; const t = W(s, s.groups.verb[0]), v = L.GRAM_VERBS.find(x => x.forms[s.tense].includes(t.w)); const o = v.forms[s.tense].find(f => f !== t.w && f !== v.forms[s.tense][v.forms[s.tense].indexOf(t.w) === 0 ? 2 : 0]) || null; if (!o) return null; t.w = o; return s; },
    'élision retirée': s => { const i = s.tokens.findIndex(t => t.w.toLowerCase() === 'l’'); if (i < 0) return null; s.tokens[i].w = i ? 'le' : 'Le'; s.tokens[i + 1].glue = false; return s; },
    'sujet qui englobe un complément': s => { const c = s.groups.cplts.find(g => g.length); if (!c) return null; s.groups.subj = [...s.groups.subj, ...c]; s.groups.cplts = s.groups.cplts.filter(g => g !== c); return s; },
    'sujet sans son premier mot': s => { if (s.groups.subj.length < 2) return null; s.groups.subj = s.groups.subj.slice(1); return s; },
    'déterminant au mauvais genre': s => { const t = s.tokens.find(x => x.nature === 'det' && ['le', 'la', 'un', 'une'].includes(x.w.toLowerCase())); if (!t) return null; const sw = { le: 'la', la: 'le', un: 'une', une: 'un' }; const lw = t.w.toLowerCase(); t.w = t.w === lw ? sw[lw] : sw[lw][0].toUpperCase() + sw[lw].slice(1); return s; },
    'verbe hors groupe': s => { s.groups.verb = []; return s; },
    'COD d\'une classe impossible': s => { const t = s.tokens.find(x => x.nature === 'nom' && !s.groups.subj.includes(x.id) && s.groups.cplts.some(g => g.includes(x.id) && !g.some(id => ['prep', 'prep+det', 'adv'].includes(W(s, id).nature)))); if (!t) return null; const n = L.GRAM_NOUNS.find(x => x.sg === t.w || x.pl === t.w); if (!n) return null; const m = L.GRAM_NOUNS.find(x => x.classe === 'meteo' && x.genre === n.genre && !x.h && /^[^aeiouéèêâîôœ]/.test(x.sg) === /^[^aeiouéèêâîôœ]/.test(n.sg)); if (!m) return null; t.w = t.w === n.sg ? m.sg : m.pl; return s; }
  };
  const miss = [], tried = {};
  for (const p of [1, 2, 3]) for (const s0 of S[p].slice(0, 400)) for (const [name, f] of Object.entries(muts)) {
    const s = f(clone(s0)); if (!s) continue; s.text = txt(s); tried[name] = (tried[name] || 0) + 1;
    if (!gcheck(s).length) miss.push(name + ' : ' + s.text);
  }
  check('second vérificateur : chaque faute injectée est rejetée (' + Object.entries(tried).map(([k, n]) => k + ' ×' + n).join(', ') + ')', miss.length === 0 && Object.keys(tried).length === Object.keys(muts).length, miss.slice(0, 4).join(' | '));
}

/* règles propres au générateur : chaque faute injectée est rejetée PAR LA BONNE RÈGLE du second vérificateur (message attendu), avec assez d'essais */
{
  const clone = s => JSON.parse(JSON.stringify(s)), txt = s => s.tokens.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.';
  const W = (s, id) => s.tokens.find(t => t.id === id), idx = (s, id) => s.tokens.findIndex(t => t.id === id);
  const pool = [...S[1], ...S[2], ...S[3]];
  const rng = lcg(4242), extra = (k, n = 400) => { const a = []; for (const g of k) for (let i = 0; i < n; i++) a.push(gramGenerate(3, g, i % 2 ? 'verb' : 'subj', rng, '')); return a; };
  const pcs = extra(['pc'], 1500), invs = extra(['inv']), coords = extra(['coord'], 1500), lead = pool.filter(s => s.groups.cplts.some(g => idx(s, g[0]) === 0) && idx(s, s.groups.subj[0]) > idx(s, s.groups.verb[0]) === false);
  const ADJ = L.GRAM_ADJ, NOUN = w => L.GRAM_NOUNS.find(n => n.sg === w || n.pl === w);
  const reglue = s => { const T = s.tokens, V = /^([aeiouéèêâîôœ]|h(omme|erbe|istoire|orloge))/i; /* élisions refaites après la mutation, pour que seule la faute visée reste */
    T.forEach((t, k) => { const nx = T[k + 1]; if (!nx) return; const lw = t.w.toLowerCase(), cap = k === 0;
      if (['je', 'le', 'la', 'ne'].includes(lw) && V.test(nx.w)) t.w = (cap ? lw[0].toUpperCase() : lw[0]) + '’';
      else if (['j’', 'n’', 'l’'].includes(lw) && !V.test(nx.w)) t.w = (cap ? lw[0].toUpperCase() : lw[0]) + (lw[0] === 'l' ? 'e' : 'e'); });
    T.forEach((t, k) => { t.glue = k > 0 && T[k - 1].w.endsWith('’'); }); return s; };
  const move = (s, i, j) => { const [t] = s.tokens.splice(i, 1); s.tokens.splice(j > i ? j - 1 : j, 0, t); return reglue(s); };
  const avoirF = (s, w) => { const v = L.GRAM_VERBS.find(x => (x.forms[s.tense] || []).includes(w)); const i = v ? v.forms[s.tense].indexOf(w) : -1; return i < 0 ? null : L.GRAM_VERBS.find(x => x.id === 'avoir').forms[s.tense][i]; };
  const SWP = { mon: 'ton', ma: 'ta', mes: 'tes', ton: 'mon', ta: 'ma', tes: 'mes', notre: 'votre', nos: 'vos', votre: 'notre', vos: 'nos' };
  const SENS = [['rouge', 'jaune', 'bleu', 'vert', 'noir', 'blanc', 'gris'], ['grand', 'petit', 'gros'], ['rapide', 'lent'], ['chaud', 'froid'], ['calme', 'bruyant'], ['content', 'heureux', 'joyeux'], ['jeune', 'neuf']];
  const muts = [
    ['CC en tête + « des »', /CC en tête suivi de des/, lead, s => { const f = W(s, s.groups.subj[0]); if (f.w !== 'les') return null; f.w = 'des'; return s; }],
    ['« De » en tête', /De en tête/, pool, s => { if (s.tokens[0].w !== 'Les' || s.tokens[1].nature !== 'adj') return null; s.tokens[0].w = 'De'; return s; }],
    ['adverbe + CC de temps', /adverbe de fréquence/, pcs, s => { const c = s.groups.cplts.find(g => g.length && ['hier', 'aujourd’hui', 'ce', 'Hier', 'Aujourd’hui', 'Ce'].includes(W(s, g[0]).w)); if (!c || s.groups.verb.length !== 2 || s.tokens.some(t => ['souvent', 'toujours', 'déjà', 'encore', 'pas'].includes(t.w))) return null;
      s.tokens.splice(idx(s, s.groups.verb[1]), 0, { id: 999, w: 'souvent', glue: false, nature: 'adv' }); return s; }],
    ['deux adjectifs du même champ', /même champ de sens/, pool, s => { if (s.groups.cplts.length < 1 || s.groups.subj.some(id => W(s, id).w === 'et')) return null; const at = s.groups.cplts.find(g => g.length === 1 && W(s, g[0]).nature === 'adj'); if (!at) return null;
      const ep = s.groups.subj.map(id => W(s, id)).find(t => t.nature === 'adj'), head = s.groups.subj.map(id => W(s, id)).find(t => t.nature === 'nom'); if (!ep || !head) return null;
      const a1 = ADJ.find(a => [a.ms, a.fs, a.mp, a.fp].includes(ep.w.toLowerCase())), grp = SENS.find(g => g.includes(a1.id)) || [a1.id], n = NOUN(head.w.toLowerCase()), k = n.genre + (head.w.toLowerCase() === n.sg ? 's' : 'p');
      const a2 = ADJ.find(a => grp.includes(a.id) && a.classes.includes(n.classe) && !(a.sauf || []).includes(n.id) && a[k] !== W(s, at[0]).w); if (!a2) return null; W(s, at[0]).w = a2[k]; return s; }],
    ['possessif devant un lieu, la météo, un astre, un arbre, un animal sauvage', /possessif impossible/, pool, s => { const gn = new Set([...s.groups.subj, ...s.groups.cplts.filter(g => W(s, g[0]).nature === 'det' && !g.some(id => /prep/.test(W(s, id).nature))).flat()]);
      const t = s.tokens.find((t, i) => gn.has(t.id) && ['le', 'la', 'les', 'Le', 'La', 'Les'].includes(t.w) && t.nature === 'det' && s.tokens[i + 1] && (n => n && (['lieu', 'meteo', 'astre', 'arbre'].includes(n.classe) || ['loup', 'renard', 'elephant'].includes(n.id)))(NOUN(s.tokens[i + 1].w)));
      if (!t) return null; const m = { le: 'mon', la: 'ma', les: 'mes' }[t.w.toLowerCase()]; t.w = t === s.tokens[0] ? m[0].toUpperCase() + m.slice(1) : m; return s; }],
    ['inversion avec un verbe qui ne s\'inverse pas', /inversion peu naturelle/, invs, s => { if (s.groups.verb.length !== 1) return null; const t = W(s, s.groups.verb[0]); const v = L.GRAM_VERBS.find(x => x.forms[s.tense].includes(t.w)); const i = v.forms[s.tense].indexOf(t.w);
      const o = L.GRAM_VERBS.find(x => ['grandir', 'tomber'].includes(x.id)); t.w = o.forms[s.tense][i] || t.w; return s; }],
    ['météo au pluriel', /météo, soleil, lune/, pool, s => { const i = s.tokens.findIndex(t => (n => n && (n.classe === 'meteo' || n.id === 'soleil' || n.id === 'lune') && n.sg === t.w)(NOUN(t.w))); if (i < 1 || !['le', 'la'].includes(s.tokens[i - 1].w.toLowerCase())) return null;
      s.tokens[i].w = NOUN(s.tokens[i].w).pl; s.tokens[i - 1].w = i - 1 ? 'les' : 'Les'; return s; }],
    ['nature fausse', /nature de/, pool, s => { const t = s.tokens[(s.text.length * 7) % s.tokens.length]; const alt = ['det', 'nom', 'adj', 'verbe', 'pron', 'adv', 'prep', 'conj'].filter(x => x !== t.nature); t.nature = alt[s.text.length % alt.length]; return s; }],
    ['« ne pas » avant le verbe', /place de pas/, pool, s => { const i = s.tokens.findIndex(t => /^n(e|’)$/i.test(t.w)), j = s.tokens.findIndex(t => t.w === 'pas'); if (i < 0 || s.groups.verb.length !== 1) return null; s.tokens[i].w = i ? 'ne' : 'Ne'; return move(s, j, i + 1); }],
    ['« pas » après le participe', /place de pas/, pcs, s => { const j = s.tokens.findIndex(t => t.w === 'pas'); if (j < 0 || s.groups.verb.length !== 2) return null; return move(s, j, idx(s, s.groups.verb[1]) + 1); }],
    ['adverbe avant le verbe (temps simple)', /place de l’adverbe/, pool, s => { if (s.groups.verb.length !== 1) return null; const v = idx(s, s.groups.verb[0]), j = s.tokens.findIndex((t, k) => k === v + 1 && ['souvent', 'toujours', 'encore'].includes(t.w)); if (j < 0 || v === 0) return null; return move(s, j, v); }],
    ['« ne » supprimé', /pas sans ne/, pool, s => { const i = s.tokens.findIndex(t => /^n(e|’)$/i.test(t.w)); if (i < 0) return null; s.tokens.splice(i, 1); if (i === 0) s.tokens[0].w = s.tokens[0].w[0].toUpperCase() + s.tokens[0].w.slice(1); return reglue(s); }],
    ['« ne » après le verbe', /place de ne/, pool, s => { const i = s.tokens.findIndex(t => /^n(e|’)$/i.test(t.w)); if (i < 0 || s.groups.verb.length !== 1) return null; s.tokens[i].w = 'ne'; return move(s, i, idx(s, s.groups.verb[0]) + 1); }],
    ['« déjà » hors passé composé', /déjà hors passé composé/, pool, s => { if (s.tense === 'pc') return null; const t = s.tokens.find(t => ['souvent', 'toujours', 'encore'].includes(t.w)); if (!t) return null; t.w = 'déjà'; return s; }],
    ['avoir + CC de lieu', /avoir : pas de CC de lieu/, pool, s => { if (s.groups.verb.length !== 1) return null; const v = W(s, s.groups.verb[0]); if (!['ai', 'as', 'a', 'avons', 'avez', 'ont'].includes(v.w) || s.groups.cplts.length !== 1) return null;
      const ids = [901, 902, 903]; ['dans', 'le', 'jardin'].forEach((w, k) => s.tokens.push({ id: ids[k], w, glue: false, nature: ['prep', 'det', 'nom'][k] })); s.groups.cplts.push(ids); return s; }],
    ['pronom COD sur avoir', /avoir : pas de pronom COD/, pool, s => { if (s.groups.verb.length !== 1) return null; const v = W(s, s.groups.verb[0]); if (!s.groups.cplts.some(g => g.length === 1 && W(s, g[0]).nature === 'pron')) return null; const a = avoirF(s, v.w); if (!a) return null; v.w = a; return reglue(s); }],
    ['négation sur avoir', /avoir : pas de négation/, pool, s => { if (s.groups.verb.length !== 1 || !s.tokens.some(t => t.w === 'pas')) return null; const v = W(s, s.groups.verb[0]); const a = avoirF(s, v.w); if (!a) return null; v.w = a; return reglue(s); }],
    ['possesseurs différents dans une coordination', /possesseurs différents/, coords, s => { const k = s.groups.subj.map(id => W(s, id)).findIndex(t => t.w === 'et'); if (k < 0) return null; const t = W(s, s.groups.subj[k + 1]); if (!SWP[t.w]) return null; t.w = SWP[t.w]; return s; }],
    ['participe non accordé (auxiliaire être)', /accord du participe/, pcs, s => { if (s.groups.verb.length !== 2) return null; const a = W(s, s.groups.verb[0]), pp = W(s, s.groups.verb[1]); if (!['est', 'sont', 'es', 'suis', 'sommes', 'êtes'].includes(a.w)) return null;
      const v = L.GRAM_VERBS.find(x => Object.values(x.pp).includes(pp.w)); pp.w = Object.values(v.pp).find(f => f !== pp.w); return s; }]
  ];
  const res = muts.map(([name, re, src, f]) => { let n = 0; const miss = []; for (const s0 of src) { const s = f(clone(s0)); if (!s) continue; s.text = txt(s); n++; const e = gcheck(s); if (!e.some(m => re.test(m))) miss.push(s.text + ' → ' + (e.join(';') || 'accepté')); } return { name, n, miss }; });
  check('second vérificateur, règles du générateur : faute rejetée par la règle attendue, ≥ 30 essais chacune (' + res.map(r => r.name + ' ×' + r.n).join(', ') + ')', res.every(r => r.n >= 30 && !r.miss.length), res.filter(r => r.n < 30 || r.miss.length).map(r => r.name + ' ×' + r.n + ' ' + r.miss.slice(0, 2).join(' | ')).join(' || '));
}

/* ---------- (g) texte et colle ---------- */
{
  const all = [...S[1], ...S[2], ...S[3]];
  const ok = all.every(s => join(s.tokens) + '.' === s.text && /^[A-ZÀÂÉÈÊ]/.test(s.text) && s.text.endsWith('.') && !s.tokens.some(t => /'/.test(t.w)) &&
    s.tokens.every((t, i) => (i > 0 && s.tokens[i - 1].w.endsWith('’')) === t.glue));
  check('texte = jetons joints (espace sauf après ’) + « . », majuscule initiale, apostrophe typographique, glue exactement après une élision', ok);
  const B = '(?:^| )', fautif = t => new RegExp(B + '(le|la|de|je|ne) [aeiouéèêâîôœ]', 'i').test(t.replace(new RegExp(B + '(le|la|de|je|ne) (hibou|hérisson|hamster|haricot)', 'gi'), ' x')) ||
    new RegExp(B + '(à|de) (le|les) ', 'i').test(t) || new RegExp(B + 'ce [aeiouéè]', 'i').test(t) || new RegExp(B + '(ma|ta|sa) [aeiouéèêâîôœ]', 'i').test(t);
  check('aucune séquence fautive dans les textes (le/la/de + voyelle, à le, de les, ce + voyelle, ma + voyelle…)', !all.some(s => fautif(s.text)), all.find(s => fautif(s.text))?.text);
}

/* ---------- (c) groupe sujet ---------- */
{
  const P3 = S[3], wd = (s, id) => s.tokens.find(t => t.id === id).w.toLowerCase();
  const sw = s => s.groups.subj.map(id => wd(s, id));
  const long = P3.filter(s => s.gab === 'long'), coord = P3.filter(s => s.gab === 'coord'), inv = P3.filter(s => s.gab === 'inv');
  check('P3 sujet long : le groupe sujet comprend le complément du nom (de/du/des + nom) et un adjectif', long.length > 300 && long.every(s => { const w = sw(s), h = s.groups.subj.findIndex(id => s.tokens.find(t => t.id === id).nature === 'nom'); const k = w.findIndex((x, i) => i > h && ['de', 'du', 'des'].includes(x)); return h > 0 && k > h && k < w.length - 1 && s.groups.subj.some(id => s.tokens.find(t => t.id === id).nature === 'adj'); }));
  check('P3 sujets coordonnés : le groupe sujet contient les deux GN et « et »', coord.length > 300 && coord.every(s => { const w = sw(s); const k = w.indexOf('et'); return k > 0 && k < w.length - 1 && s.groups.subj.filter(id => s.tokens.find(t => t.id === id).nature === 'nom').length >= 2; }));
  check('P3 sujet inversé : complément de lieu en tête, sujet après le verbe et en fin de phrase', inv.length > 300 && inv.every(s => { const i = id => s.tokens.findIndex(t => t.id === id); return i(s.groups.subj[0]) > i(s.groups.verb[0]) && i(s.groups.subj[s.groups.subj.length - 1]) === s.tokens.length - 1 && s.groups.cplts.some(g => g.some(id => i(id) === 0)); }));
  const PREP = ['dans', 'sur', 'sous', 'devant', 'derrière', 'à', 'au', 'aux', 'pendant', 'avant', 'en'];
  check('aucun sujet ne contient un complément du verbe (préposition de lieu/temps, mot d\'un complément, verbe)', [1, 2, 3].every(p => S[p].every(s => { const c = new Set(s.groups.cplts.flat()); return s.groups.subj.every(id => !c.has(id) && !s.groups.verb.includes(id) && !PREP.includes(wd(s, id))); })));
  check('le groupe sujet commence par un déterminant ou est un pronom seul', [1, 2, 3].every(p => S[p].every(s => { const f = s.tokens.find(t => t.id === s.groups.subj[0]); return f.nature === 'det' || (f.nature === 'pron' && s.groups.subj.length === 1); })));
  check('P3 séparé : sujet et verbe toujours séparés (ne, pronom COD)', (() => { const sep = P3.filter(s => s.gab === 'sep'); const i = (s, id) => s.tokens.findIndex(t => t.id === id); return sep.length > 300 && sep.every(s => i(s, s.groups.verb[0]) > i(s, s.groups.subj[s.groups.subj.length - 1]) + 1); })());
}

/* ---------- (d) avoid ---------- */
{
  let bad = 0;
  for (const p of [1, 2, 3]) { const rng = lcg(77 + p); let prev = genGram('ana', p, rng);
    for (let i = 0; i < 1000; i++) { const s = genGram('ana', p, rng, prev.key); const a = prev.key.split('|'), b = s.key.split('|');
      if (s.key === prev.key || s.text === prev.text || (a[2] === b[2] && a[4] === b[4])) bad++; prev = s; } }
  check('avoid : jamais la même phrase ni le même gabarit + verbe deux fois de suite (3 × 1 000 enchaînements)', bad === 0, String(bad));
  const s = genGram('ana', 2, lcg(5));
  check('key : « ana|p|gabarit|cible|verbe|texte », unique par phrase et gabarit', s.key === ['ana', 2, s.gab, s.target, s.key.split('|')[4], s.text].join('|') && L.GRAM_VERBS.some(v => v.id === s.key.split('|')[4]), s.key);
}

/* ---------- (e) sondes anti-devinette ---------- */
{
  const DETLIKE = ['le', 'la', 'les', 'l’', 'un', 'une', 'des', 'de', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'du', 'au', 'aux'];
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const probes = {
    verb: {
      'verbe = 2ᵉ mot': s => [s.tokens[1].id],
      'mot le plus long': s => { let b = s.tokens[0]; s.tokens.forEach(t => { if (t.w.replace('’', '').length > b.w.replace('’', '').length) b = t; }); return [b.id]; },
      'mot après le 1ᵉʳ déterminant': s => { const i = s.tokens.findIndex(t => DETLIKE.includes(t.w.toLowerCase())); return i >= 0 && i + 1 < s.tokens.length ? [s.tokens[i + 1].id] : []; }
    },
    subj: {
      'sujet = 1ᵉʳ groupe': s => { const i = s.tokens.findIndex(t => t.nature === 'nom' || t.nature === 'pron'); return i < 0 ? [] : s.tokens.slice(0, i + 1).map(t => t.id); },
      'sujet = 1ᵉʳ mot': s => [s.tokens[0].id],
      'mot le plus long (sujet)': s => { let b = s.tokens[0]; s.tokens.forEach(t => { if (t.w.replace('’', '').length > b.w.replace('’', '').length) b = t; }); return [b.id]; },
      'mot après le 1ᵉʳ déterminant (sujet)': s => { const i = s.tokens.findIndex(t => DETLIKE.includes(t.w.toLowerCase())); return i >= 0 && i + 1 < s.tokens.length ? [s.tokens[i + 1].id] : []; }
    }
  };
  const rows = [], over = [];
  for (const p of [1, 2, 3]) for (const gab of GRAM_GABS[p]) for (const target of p === 1 ? ['verb'] : p === 2 ? ['subj'] : ['verb', 'subj']) {
    const rng = lcg(p * 1000 + gab.length * 37 + (target === 'verb' ? 1 : 2)); const hit = {}; let ok = true;
    for (let i = 0; i < 2000; i++) {
      const s = gramGenerate(p, gab, target, rng, '');
      if (s.gab !== gab || s.target !== target) ok = false;
      const want = target === 'verb' ? s.groups.verb : s.groups.subj;
      for (const [name, f] of Object.entries(probes[target])) if (same(f(s), want)) hit[name] = (hit[name] || 0) + 1;
    }
    if (!ok) over.push(`P${p} ${gab} ${target} : gabarit/cible non respectés`);
    const cells = Object.keys(probes[target]).map(n => { const r = (hit[n] || 0) / 2000; if (r > 0.45) over.push(`P${p} ${gab} ${target} ${n} ${(r * 100).toFixed(1)} %`); return n + ' ' + (r * 100).toFixed(1) + ' %'; });
    rows.push(`P${p} ${gab.padEnd(5)} ${target.padEnd(4)} : ` + cells.join(' · '));
  }
  console.log('Sondes anti-devinette (2 000 tirages par ligne) :\n  ' + rows.join('\n  '));
  check('sondes anti-devinette : chaque stratégie naïve ≤ 45 % par palier × gabarit × cible', over.length === 0, over.join(' | '));
}

/* sondes plus fortes (revue de la tâche 2) sur le MÉLANGE réel de genGram : ≤ 55 % pour P1 verbe, P3 verbe, P3 sujet ; P2 mesuré seulement
   (décision : en P2, « le sujet = tout ce qui précède le verbe » reste la méthode enseignée ; ccsv ≈ 40 % la met en défaut) */
{
  const DX = ['le', 'la', 'les', 'l’', 'un', 'une', 'des', 'de', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'du', 'au', 'aux', 'ce', 'cet', 'tous'];
  const PX = ['dans', 'sur', 'sous', 'devant', 'derrière', 'à', 'au', 'aux', 'pendant', 'avant', 'en', 'de', 'du', 'des'];
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const strat = {
    verb: {
      'dernier mot': (T, W) => [T[T.length - 1].id],
      'avant-dernier mot': (T, W) => [T[T.length - 2].id],
      'mot avant le dernier dét./prép. (sinon dernier)': (T, W) => { for (let i = T.length - 1; i >= 1; i--) if (DX.includes(W[i]) || PX.includes(W[i])) return [T[i - 1].id]; return [T[T.length - 1].id]; },
      'mot avant le 2ᵉ dét./prép. (sinon dernier)': (T, W) => { for (let i = 2; i < T.length; i++) if (DX.includes(W[i]) || PX.includes(W[i])) return [T[i - 1].id]; return [T[T.length - 1].id]; },
      'dernier mot non précédé d’un dét.': (T, W) => { let r = []; for (let i = 1; i < T.length; i++) if (!DX.includes(W[i]) && !PX.includes(W[i]) && !DX.includes(W[i - 1])) r = [T[i].id]; return r; },
      'mot avant le dernier déterminant': (T, W) => { for (let i = T.length - 1; i >= 1; i--) if (DX.includes(W[i])) return [T[i - 1].id]; return []; },
      'cascade avant « pas » > avant l\'adverbe > aux + participe > dernier mot libre (mesurée)': (T, W) => { const a = W.indexOf('pas'), b = W.findIndex((w, i) => i > 0 && ['souvent', 'toujours', 'déjà', 'encore'].includes(w));
        if (a > 0) return [T[a - 1].id]; if (b > 0) return [T[b - 1].id]; const x = W.findIndex(w => ['ai', 'as', 'a', 'avons', 'avez', 'ont', 'suis', 'es', 'est', 'sommes', 'êtes', 'sont'].includes(w)); if (x >= 0 && T[x + 1]) return [T[x].id, T[x + 1].id];
        let r = []; for (let i = 1; i < T.length; i++) if (!DX.includes(W[i]) && !PX.includes(W[i]) && !DX.includes(W[i - 1])) r = [T[i].id]; return r; }
    },
    subj: {
      'tout ce qui précède le verbe': (T, W, s) => { const v = T.findIndex(t => s.groups.verb.includes(t.id)); return T.slice(0, v).map(t => t.id); },
      'plus long morceau': (T, W) => { const ch = []; let cur = []; T.forEach((t, j) => { const d = DX.includes(W[j]) || PX.includes(W[j]); if ((d || ['pron', 'verbe', 'adv'].includes(t.nature)) && cur.length && !(DX.includes(W[j]) && DX.includes(W[j - 1]))) { ch.push(cur); cur = []; } cur.push(t.id); }); ch.push(cur); return ch.reduce((a, b) => b.length > a.length ? b : a, ch[0]); }
    }
  };
  const rows = [], over = [];
  for (const p of [1, 2, 3]) {
    const rng = lcg(31337 + p), hit = {}, cnt = { verb: 0, subj: 0 };
    for (let i = 0; i < 6000; i++) { const s = genGram('ana', p, rng), T = s.tokens, W = T.map(t => t.w.toLowerCase()); cnt[s.target]++;
      const want = s.target === 'verb' ? s.groups.verb : s.groups.subj;
      for (const [n, f] of Object.entries(strat[s.target])) if (same(f(T, W, s), want)) hit[s.target + n] = (hit[s.target + n] || 0) + 1; }
    for (const tg of ['verb', 'subj']) if (cnt[tg]) for (const n of Object.keys(strat[tg])) {
      const r = (hit[tg + n] || 0) / cnt[tg]; rows.push(`P${p} ${tg} ${n} : ${(r * 100).toFixed(1)} %`);
      if (p !== 2 && r > 0.55 && !/mesurée/.test(n)) over.push(`P${p} ${tg} ${n} ${(r * 100).toFixed(1)} %`); }
  }
  console.log('Sondes fortes, mélange genGram (6 000 phrases par palier) :\n  ' + rows.join('\n  '));
  check('sondes fortes (dernier mot, avant le 2ᵉ/dernier dét.-prép., dernier mot libre, avant le dernier dét., plus long morceau, tout avant le verbe) ≤ 55 % : P1 verbe, P3 verbe, P3 sujet', over.length === 0, over.join(' | '));
}

/* recherche AUTOMATIQUE de la meilleure cascade d'indices de forme (sans liste écrite à la main) : indices = rang depuis le début / la fin, mot-outil (ou « mot plein »)
   avant / après / les deux, le mot lui-même s'il est un mot-outil. Une cascade de 4 indices choisis gloutonnement : on prend le 1ᵉʳ mot qui porte l'indice 1, sinon l'indice 2…
   Au passé composé, trouver l'auxiliaire compte comme une réussite (l'élève n'a plus qu'à ajouter le participe). Seuil : ≤ 55 % pour P1 et P3 (cible verbe), mélange réel. */
{
  const FUNC = new Set(['le', 'la', 'les', 'l’', 'un', 'une', 'des', 'de', 'd’', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'du', 'au', 'aux', 'ce', 'cet', 'tous',
    'dans', 'sur', 'sous', 'devant', 'derrière', 'à', 'pendant', 'avant', 'en', 'et', 'ne', 'n’', 'pas', 'souvent', 'toujours', 'déjà', 'encore', 'parfois', 'je', 'j’', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles',
    'hier', 'demain', 'maintenant', 'aujourd’hui', 'bientôt']);
  const best = [];
  for (const p of [1, 3]) {
    const rng = lcg(2718 + p), data = [];
    while (data.length < 3000) { const s = genGram('ana', p, rng); if (s.target !== 'verb') continue;
      const W = s.tokens.map(t => t.w.toLowerCase()), n = W.length, cl = j => j < 0 ? '^' : j >= n ? '$' : FUNC.has(W[j]) ? W[j] : '·', first = new Map();
      W.forEach((w, i) => { for (const f of ['d' + i, 'e' + (n - 1 - i), 'p:' + cl(i - 1), 'n:' + cl(i + 1), 'pn:' + cl(i - 1) + '|' + cl(i + 1), 's:' + cl(i)]) if (!first.has(f)) first.set(f, i); });
      const good = s.tokens.findIndex(t => t.id === s.groups.verb[0]); data.push({ first, good, marked: W.includes('pas') || ['souvent', 'toujours', 'déjà', 'encore'].includes(W[good + 1]) }); }
    for (const sub of ['tout', 'sans marqueur']) {
    const set = sub === 'tout' ? data : data.filter(d => !d.marked);
    const cues = [...new Set(set.flatMap(d => [...d.first.keys()]))];
    /* deux gloutons : par réussites, puis par précision (support ≥ 2 %) ; 6 indices au plus ; on garde le meilleur */
    for (const mode of ['hits', 'precision']) {
      const data = set, chosen = []; const done = new Array(data.length).fill(false); let hits = 0;
      for (let step = 0; step < 6; step++) {
        let bc = null, bs = -1, bh = 0;
        for (const c of cues) { if (chosen.includes(c)) continue; let h = 0, f = 0; data.forEach((d, k) => { if (done[k] || !d.first.has(c)) return; f++; if (d.first.get(c) === d.good) h++; });
          const sc = mode === 'hits' ? h : f >= data.length * 0.02 ? h / f : -1; if (sc > bs) { bs = sc; bc = c; bh = h; } }
        if (!bc) break; chosen.push(bc); hits += bh; data.forEach((d, k) => { if (d.first.has(bc)) done[k] = true; });
      }
      if (mode === 'precision') { const rest = cues.reduce((m, c) => { let h = 0; data.forEach((d, k) => { if (!done[k] && d.first.get(c) === d.good) h++; }); return h > m.h ? { c, h } : m; }, { c: null, h: 0 }); if (rest.c) { chosen.push(rest.c); hits += rest.h; } }
      best.push({ p, sub, mode, chosen, r: hits / data.length, share: set.length / 3000 });
    } }
  }
  console.log('Meilleure cascade automatique (3 000 phrases à cible verbe, mélange réel) :\n  ' + best.map(b => `P${b.p} ${b.sub} (${(b.share * 100).toFixed(0)} % des phrases, ${b.mode}) : ${b.chosen.join(' > ')} → ${(b.r * 100).toFixed(1)} %`).join('\n  '));
  /* « ne … pas » (≈ 15 % en P1, voulu : grammaire de 6e) et l'adverbe après le verbe (≈ 30 % en P1, voulu) désignent le verbe à coup sûr : la cascade globale vaut donc au moins
     leur part ; elle est affichée et consignée au rapport. Le seuil de 55 % porte sur les phrases SANS ces marqueurs (aucun autre indice de forme ne doit livrer le verbe). */
  check('cascade d\'indices de forme trouvée automatiquement ≤ 55 % sur les phrases sans ne…pas ni adverbe après le verbe (P1 et P3, cible verbe)', best.filter(b => b.sub !== 'tout').every(b => b.r <= 0.55),
    best.map(b => `P${b.p} ${b.sub} ${b.mode} ${(b.r * 100).toFixed(1)} %`).join(' '));
}

/* ---------- (f) RangeError ---------- */
check('RangeError : palier hors 1..5, famille autre que « ana »', [0, 6, -1, 1.5, '1', null, undefined].every(p => rangeErr(() => genGram('ana', p))) && rangeErr(() => genGram('acc', 1)) && rangeErr(() => genGram('x', 2)) && rangeErr(() => gramGenerate(1, 'inv', 'verb', Math.random, '')) && rangeErr(() => gramGenerate(3, 'pc', 'cod', Math.random, '')));

/* ---------- pureté, déterminisme, repli ---------- */
check('gram.js : aucun accès au DOM ni au stockage', !/\b(document|window|localStorage|sessionStorage|indexedDB|navigator)\b/.test(SRC));
check('déterminisme : même graine → mêmes phrases ; rng par défaut = Math.random', JSON.stringify([1, 2, 3].map(p => genGram('ana', p, lcg(9)))) === JSON.stringify([1, 2, 3].map(p => genGram('ana', p, lcg(9)))) && gcheck(genGram('ana', 3)).length === 0);
{
  const bad = [];
  for (const r of [() => 0, () => 0.999999, () => NaN, () => 1]) for (const p of [1, 2, 3]) for (const gab of GRAM_GABS[p]) for (const target of p === 1 ? ['verb'] : p === 2 ? ['subj'] : ['verb', 'subj']) {
    let s; try { s = gramGenerate(p, gab, target, r, ''); } catch (e) { bad.push(`P${p} ${gab} ${target} : ${e.message}`); continue; }
    const e = gcheck(s); if (e.length || s.gab !== gab || s.target !== target) bad.push(`P${p} ${gab} ${target} : ${s.text} ${e.join(';')}`);
  }
  check('rng dégénéré (0, 0,999…, NaN, 1) : repli déterministe valide pour chaque gabarit', bad.length === 0, bad.slice(0, 4).join(' | '));
}

/* ---------- branchement ---------- */
{
  const html = fs.readFileSync(dir + 'index.html', 'utf8'), sw = fs.readFileSync(dir + 'sw.js', 'utf8'), harness = fs.readFileSync(dir + 'tests/harness.js', 'utf8'), t3 = fs.readFileSync(dir + 'tests/t3.js', 'utf8');
  check('index.html : gram.js chargé juste après gramlex.js, avant app.js', /<script src="gramlex\.js"><\/script>\s*<script src="gram\.js"><\/script>\s*(<script src="gramscreen\.js"><\/script>\s*)?<script src="app\.js"><\/script>/.test(html));
  check('sw.js : ASSETS contient gram.js entre gramlex.js et app.js ; harness et t3 le déclarent', /'gramlex\.js', 'gram\.js', ('gramscreen\.js', )?'app\.js'/.test(sw) && /'gramlex\.js', 'gram\.js', ('gramscreen\.js', )?'app\.js'/.test(harness) && /gramlex\.js,gram\.js,(gramscreen\.js,)?app\.js/.test(t3));
  check('version inchangée (3.48)', /^const APP_VERSION = '3\.48'/.test(fs.readFileSync(dir + 'core.js', 'utf8').split('\n')[3]) && /^const VERSION = '3\.48'/.test(sw.split('\n')[0]));
}
const secs = (Date.now() - t0) / 1000; console.log(`durée : ${secs.toFixed(1)} s`);
check('t94 tourne en moins de 60 s', secs < 60, secs + ' s');
done();
