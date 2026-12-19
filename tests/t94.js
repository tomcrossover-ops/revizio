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
    'participe non accordé': s => { if (s.groups.verb.length !== 2) return null; const a = W(s, s.groups.verb[0]), pp = W(s, s.groups.verb[1]); if (!['est', 'sont'].includes(a.w)) return null; const v = L.GRAM_VERBS.find(x => Object.values(x.pp).includes(pp.w)); const o = Object.values(v.pp).find(f => f !== pp.w); pp.w = o; return s; },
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

/* ---------- (f) RangeError ---------- */
check('RangeError : palier hors 1..3, famille autre que « ana »', [0, 4, 5, 1.5, '1', null, undefined].every(p => rangeErr(() => genGram('ana', p))) && rangeErr(() => genGram('acc', 1)) && rangeErr(() => genGram('x', 2)) && rangeErr(() => gramGenerate(1, 'inv', 'verb', Math.random, '')) && rangeErr(() => gramGenerate(3, 'pc', 'cod', Math.random, '')));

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
  check('index.html : gram.js chargé juste après gramlex.js, avant app.js', /<script src="gramlex\.js"><\/script>\s*<script src="gram\.js"><\/script>\s*<script src="app\.js"><\/script>/.test(html));
  check('sw.js : ASSETS contient gram.js entre gramlex.js et app.js ; harness et t3 le déclarent', /'gramlex\.js', 'gram\.js', 'app\.js'/.test(sw) && /'gramlex\.js', 'gram\.js', 'app\.js'/.test(harness) && /gramlex\.js,gram\.js,app\.js/.test(t3));
  check('version inchangée (3.46.2)', /^const APP_VERSION = '3\.46\.2'/.test(fs.readFileSync(dir + 'core.js', 'utf8').split('\n')[3]) && /^const VERSION = '3\.46\.2'/.test(sw.split('\n')[0]));
}
const secs = (Date.now() - t0) / 1000; console.log(`durée : ${secs.toFixed(1)} s`);
check('t94 tourne en moins de 30 s', secs < 30, secs + ' s');
done();
