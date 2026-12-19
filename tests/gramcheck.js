/* Second vérificateur des phrases de l'atelier de grammaire (Analyser P1–P3), écrit SÉPARÉMENT de gram.js.
   Il ne lit que la sortie publique de genGram (Sentence) et les DONNÉES du lexique (gramlex.js) ; aucune fonction de gram.js n'est appelée
   ni recopiée. Ses règles sont simples et écrites ici : tables des déterminants, élisions, accords, analyse du groupe sujet.
   makeChecker(L) → check(sentence) → [messages] (vide = phrase acceptée). L = { GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS, GRAM_DET, GRAM_PRON, GRAM_CC, GRAM_THEMES }. */
'use strict';
exports.makeChecker = function makeChecker(L) {
  const { GRAM_NOUNS: N, GRAM_ADJ: A, GRAM_VERBS: V, GRAM_CC: CC, GRAM_THEMES: TH } = L;
  const VOW = /^[aeiouyàâäéèêëîïôöùûüœ]/;
  const AP = '’';
  /* --- tables écrites ici --- */
  const PRON = { je: [0, null], 'j’': [0, null], tu: [1, null], il: [2, 'm'], elle: [2, 'f'], nous: [3, null], vous: [4, null], ils: [5, 'm'], elles: [5, 'f'] };
  const ADVS = ['ne', 'n’', 'pas', 'souvent', 'toujours', 'déjà', 'encore', 'parfois'];
  const COD_PRON = { le: 'ms', la: 'fs', 'l’': 's', les: 'p' };
  /* déterminants : formes admises (ms, fs, mp, fp) ; 'v' = seulement devant voyelle */
  const DET = { le: ['ms'], la: ['fs'], 'l’': ['ms', 'fs'], les: ['mp', 'fp'], un: ['ms'], une: ['fs'], des: ['mp', 'fp'], de: ['mp', 'fp'],
    mon: ['ms', 'fs:v'], ton: ['ms', 'fs:v'], son: ['ms', 'fs:v'], ma: ['fs'], ta: ['fs'], sa: ['fs'], mes: ['mp', 'fp'], tes: ['mp', 'fp'], ses: ['mp', 'fp'],
    notre: ['ms', 'fs'], votre: ['ms', 'fs'], leur: ['ms', 'fs'], nos: ['mp', 'fp'], vos: ['mp', 'fp'], leurs: ['mp', 'fp'], du: ['ms'], au: ['ms'], aux: ['mp', 'fp'] };
  const ETRE = ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'], AVOIR = ['ai', 'as', 'a', 'avons', 'avez', 'ont'];
  const LIEU_PREP = ['dans', 'sur', 'sous', 'devant', 'derrière', 'à', 'au', 'aux'];
  /* règles de style écrites ici (indépendamment du générateur) */
  const SENS = { couleur: ['rouge', 'jaune', 'bleu', 'vert', 'noir', 'blanc', 'gris'], taille: ['grand', 'petit', 'gros'], vitesse: ['rapide', 'lent'], chaleur: ['chaud', 'froid'],
    bruit: ['calme', 'bruyant'], humeur: ['content', 'heureux', 'joyeux'], age: ['jeune', 'neuf'] };
  const sensOf = id => Object.keys(SENS).find(k => SENS[k].includes(id)) || id;
  const PARENTS = ['ami', 'amie', 'voisin', 'voisine', 'frere', 'soeur', 'cousin', 'cousine', 'grand-pere', 'grand-mere', 'maitre', 'maitresse'];
  const POSS12 = ['mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'notre', 'nos', 'votre', 'vos'], POSS3 = ['son', 'sa', 'ses', 'leur', 'leurs'];
  const INVERSIBLES = ['jouer', 'courir', 'sauter', 'dormir', 'chanter', 'pousser', 'briller', 'marcher', 'travailler']; // inversion naturelle après un lieu
  const FREQ = ['souvent', 'toujours', 'déjà', 'encore', 'parfois'], INITIAL = ['souvent', 'parfois'];
  const PERSON = { mon: 1, ma: 1, mes: 1, ton: 2, ta: 2, tes: 2, son: 3, sa: 3, ses: 3, notre: 4, nos: 4, votre: 5, vos: 5, leur: 6, leurs: 6 };
  const CCWORD = { 'à': 'prep', dans: 'prep', sur: 'prep', sous: 'prep', devant: 'prep', 'derrière': 'prep', pendant: 'prep', avant: 'prep', en: 'prep', au: 'prep+det', du: 'prep+det',
    le: 'det', la: 'det', les: 'det', 'l’': 'det', tous: 'det', ce: 'det', hier: 'adv', 'aujourd’hui': 'adv', maintenant: 'adv', demain: 'adv', 'bientôt': 'adv' };
  const avoirV = V.find(v => v.id === 'avoir');
  const ownable = n => n.classe === 'humain' ? PARENTS.includes(n.id) : n.classe === 'animal' ? !avoirV.objetsNon.includes(n.id) : !['lieu', 'arbre', 'meteo', 'astre'].includes(n.classe);
  /* --- index des données --- */
  const nounForm = new Map(); N.forEach(n => { nounForm.set(n.sg, { n, num: 's' }); nounForm.set(n.pl, { n, num: 'p' }); });
  const adjForm = new Map(); A.forEach(a => ['ms', 'fs', 'mp', 'fp'].forEach(k => { if (!adjForm.has(a[k])) adjForm.set(a[k], []); adjForm.get(a[k]).push(a); }));
  const ccSplit = w => w.split(' ').flatMap(x => x === 'aujourd\'hui' ? ['aujourd’hui'] : x.includes('\'') ? [x.slice(0, x.indexOf('\'')) + AP, x.slice(x.indexOf('\'') + 1)] : [x]);
  const ccByText = new Map(CC.map(c => [ccSplit(c.w).join(' '), c]));
  const vocab = new Set([...nounForm.keys(), ...adjForm.keys(), ...Object.keys(PRON), ...ADVS, ...Object.keys(DET), ...Object.keys(COD_PRON), 'et', 'de', 'd’', 'l’',
    ...V.flatMap(v => [...Object.values(v.forms).flat(), ...Object.values(v.pp)]), ...CC.flatMap(c => ccSplit(c.w))]);
  const vowelStart = w => { const f = nounForm.get(w); if (f && f.n.h) return f.n.h === 'muet'; return VOW.test(w); };
  const ccNouns = c => ccSplit(c.w).map(w => nounForm.get(w)).filter(Boolean).map(f => f.n.id);
  const objsIn = (v, t) => N.filter(n => n.themes.includes(t) && (v.objets || []).includes(n.classe) && !(v.objetsNon || []).includes(n.id)).length;

  return function check(s) {
    const E = []; const err = m => E.push(m);
    if (!s || s.fam !== 'ana' || ![1, 2, 3].includes(s.p) || typeof s.key !== 'string' || !s.key) return ['forme générale'];
    if (!['verb', 'subj'].includes(s.target)) err('cible');
    if (!['present', 'imparfait', 'futur', 'pc'].includes(s.tense)) err('temps');
    const T = s.tokens; if (!Array.isArray(T) || T.length < 2) return E.concat('jetons');
    const ids = T.map(t => t.id); if (new Set(ids).size !== ids.length) err('ids en double');
    const pos = new Map(ids.map((id, i) => [id, i]));
    /* texte, majuscule, point, colle */
    const txt = T.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.';
    if (txt !== s.text) err('texte reconstruit ≠ text : ' + txt + ' / ' + s.text);
    if (T[0].glue) err('premier jeton collé');
    if (T[0].w[0] !== T[0].w[0].toUpperCase() || T[0].w[0] === T[0].w[0].toLowerCase()) err('majuscule initiale');
    const W = T.map((t, i) => i === 0 ? t.w[0].toLowerCase() + t.w.slice(1) : t.w);
    W.forEach((w, i) => { if (i && w !== w.toLowerCase()) err('majuscule au milieu : ' + w); if (!vocab.has(w)) err('mot hors lexique : ' + w); if (w.includes('\'')) err('apostrophe droite : ' + w); });
    T.forEach((t, i) => { const el = W[i].endsWith(AP); if (i + 1 < T.length && el !== !!T[i + 1].glue) err('colle après ' + t.w); if (i === T.length - 1 && el) err('élision finale'); });
    if (/[.,;!?]/.test(T.map(t => t.w).join(''))) err('ponctuation dans un jeton');
    /* élisions et contractions (mot à mot) */
    for (let i = 0; i + 1 < W.length; i++) {
      const a = W[i], b = W[i + 1];
      if (['le', 'la', 'de', 'je', 'ne', 'ce'].includes(a) && vowelStart(b)) err('élision manquante : ' + a + ' ' + b);
      if (['l’', 'd’', 'j’', 'n’'].includes(a) && !vowelStart(b)) err('élision fautive : ' + a + b);
      if ((a === 'à' || a === 'de') && (b === 'le' || b === 'les')) err('contraction manquante : ' + a + ' ' + b);
      if (['ma', 'ta', 'sa'].includes(a) && vowelStart(b)) err('ma/ta/sa devant voyelle : ' + a + ' ' + b);
    }
    /* groupes */
    const G = s.groups || {}; const subj = G.subj || [], verb = G.verb || [], cpl = G.cplts || [];
    if (!subj.length || !verb.length || !Array.isArray(cpl)) return E.concat('groupes vides');
    const all = [subj, verb, ...cpl]; const seen = new Set();
    all.forEach(g => g.forEach(id => { if (!pos.has(id)) err('id inconnu ' + id); if (seen.has(id)) err('id dans deux groupes ' + id); seen.add(id); }));
    if (E.length) return E;
    const P = g => g.map(id => pos.get(id)).sort((x, y) => x - y);
    const contig = g => { const p = P(g); return p.every((x, k) => !k || x === p[k - 1] + 1); };
    if (!contig(subj)) err('sujet non contigu'); cpl.forEach(g => { if (!g.length || !contig(g)) err('complément non contigu ou vide'); });
    T.forEach((t, i) => { if (!seen.has(t.id) && !ADVS.includes(W[i])) err('mot hors groupe : ' + t.w); });
    const ws = g => P(g).map(i => W[i]);
    /* verbe */
    const vp = P(verb), vw = vp.map(i => W[i]);
    let vb = null, vIdx = null, aux = null;
    if (vp.length === 1) {
      if (s.tense === 'pc') err('passé composé en un mot');
      const c = V.filter(v => (v.forms[s.tense] || []).includes(vw[0]));
      if (!c.length) err('forme verbale inconnue pour ce temps : ' + vw[0]); else { vb = c[0]; vIdx = []; c.forEach(v => v.forms[s.tense].forEach((f, i) => { if (f === vw[0]) vIdx.push(i); })); }
    } else if (vp.length === 2) {
      if (s.tense !== 'pc') err('verbe en deux mots hors passé composé');
      for (let i = vp[0] + 1; i < vp[1]; i++) if (!ADVS.includes(W[i])) err('entre auxiliaire et participe : ' + W[i]);
      aux = ETRE.includes(vw[0]) ? 'etre' : AVOIR.includes(vw[0]) ? 'avoir' : null; if (!aux) err('auxiliaire inconnu : ' + vw[0]);
      const c = V.filter(v => Object.values(v.pp).includes(vw[1]) && v.aux === aux); if (!c.length) err('participe/auxiliaire : ' + vw.join(' ')); else vb = c[0];
      vIdx = [(aux === 'etre' ? ETRE : AVOIR).indexOf(vw[0])];
    } else err('verbe de ' + vp.length + ' mots');
    if (!vb) return E;
    /* sujet : analyse par règles simples */
    const sw = ws(subj); let sIdx, sG, sNum, heads = [];
    const adjUsed = [];
    const gnCheck = (toks, where) => { /* toks : mots d'un GN (det adj* nom adj*) ; renvoie { n, num, g } ou null */
      const k = toks.findIndex(w => nounForm.has(w)); if (k < 0) { err('GN sans nom (' + where + ') : ' + toks.join(' ')); return null; }
      const { n, num } = nounForm.get(toks[k]), key = n.genre + num;
      const det = toks[0]; const dk = DET[det];
      if ([...POSS12, ...POSS3].includes(det)) { if (!ownable(n)) err('possessif impossible : ' + toks.join(' ')); if (where !== 'COD' && POSS3.includes(det)) err('possessif sans antécédent : ' + toks.join(' ')); }
      if ((n.classe === 'meteo' || n.id === 'soleil' || n.id === 'lune') && (num !== 's' || !['le', 'la', 'l’'].includes(det))) err('météo, soleil, lune : singulier défini seulement : ' + toks.join(' '));
      if (!dk) err('GN sans déterminant (' + where + ') : ' + toks.join(' '));
      else if (!(dk.includes(key) || (dk.includes(key + ':v') && vowelStart(toks[1])))) err('accord du déterminant (' + where + ') : ' + toks.join(' '));
      if (det === 'des' && toks[1] && adjForm.has(toks[1]) && !nounForm.has(toks[1])) err('des devant adjectif : ' + toks.join(' '));
      if (det === 'de' && !(toks[1] && adjForm.has(toks[1]))) err('de sans adjectif : ' + toks.join(' '));
      toks.forEach((w, i) => { if (i === 0 || i === k) return; const as = adjForm.get(w); if (!as) { err('mot inattendu dans le GN : ' + w); return; }
        const a = as.find(x => x[key] === w); if (!a) err('accord de l\'adjectif : ' + toks.join(' ')); else { adjUsed.push(a.id); if (!a.classes.includes(n.classe) || (a.sauf || []).includes(n.id)) err('adjectif impossible : ' + w + ' ' + n.sg); if (i < k && a.pos !== 'avant') err('adjectif mal placé : ' + w); if (i > k && a.pos !== 'apres') err('adjectif mal placé : ' + w); } });
      if (toks.filter(w => nounForm.has(w)).length !== 1) err('GN à plusieurs noms : ' + toks.join(' '));
      return { n, num, g: n.genre };
    };
    const nounsUsed = [];
    if (sw.length === 1 && PRON[sw[0]]) { [sIdx, sG] = PRON[sw[0]]; sNum = sIdx >= 3 ? 'p' : 's'; heads = [{ classe: 'humain', id: null }]; }
    else {
      const conj = []; let cur = []; sw.forEach(w => { if (w === 'et') { conj.push(cur); cur = []; } else cur.push(w); }); conj.push(cur);
      if (conj.some(c => !c.length)) err('coordination vide');
      const pers = conj.map(c => PERSON[c[0]]).filter(Boolean); if (new Set(pers).size > 1) err('possesseurs différents dans la coordination : ' + sw.join(' '));
      const r = conj.map((c, ci) => {
        const hk = c.findIndex(x => nounForm.has(x)), d = hk < 0 ? -1 : c.findIndex((w, i) => i > hk && ['de', 'du', 'des'].includes(w));
        const main = d < 0 ? c : c.slice(0, d), cdn = d < 0 ? null : c.slice(d);
        const h = gnCheck(main, 'sujet'); if (!h) return null; nounsUsed.push(h.n.id);
        if (cdn) { const rest = ['du', 'des'].includes(cdn[0]) ? [cdn[0] === 'du' ? 'le' : 'les', ...cdn.slice(1)] : cdn.slice(1);
          const c2 = gnCheck(rest, 'complément du nom'); if (c2) { nounsUsed.push(c2.n.id); if (c2.n.classe !== 'humain') err('complément du nom non humain'); } }
        return h; });
      if (r.some(x => !x)) return E;
      heads = r.map(h => h.n); sNum = conj.length > 1 ? 'p' : r[0].num; sG = r.some(h => h.g === 'm') ? 'm' : 'f'; sIdx = sNum === 'p' ? 5 : 2;
    }
    if (!vIdx.includes(sIdx)) err('accord sujet-verbe : ' + sw.join(' ') + ' / ' + vw.join(' '));
    if (vp.length === 2) { const want = aux === 'etre' ? (sG ? vb.pp[sG + sNum] : null) : vb.pp.ms; if (!want || vw[1] !== want) err('accord du participe : ' + sw.join(' ') + ' ' + vw.join(' ')); }
    heads.forEach(h => { if (!vb.sujets.includes(h.classe) || (vb.sujetsNon || []).includes(h.id)) err('sujet impossible : ' + (h.sg || 'pronom') + ' ' + vb.id); });
    /* position du sujet */
    const sp = P(subj), inverted = sp[0] > vp[0];
    if (inverted) { const first = cpl.find(g => P(g)[0] === 0); if (!first || sp[sp.length - 1] !== T.length - 1 || vb.transitif || vb.attr) err('inversion sans complément en tête'); else { const c = ccByText.get(ws(first).join(' ')); if (!c || c.kind !== 'lieu') err('inversion : tête qui n\'est pas un lieu'); } }
    /* compléments */
    let cods = 0, attrs = 0; const ccs = [];
    cpl.forEach(g => {
      const w = ws(g), c = ccByText.get(w.join(' '));
      if (c) { ccs.push(c); return; }
      if (w.length === 1 && COD_PRON[w[0]] && P(g)[0] < vp[0]) { cods++; if (!vb.transitif) err('pronom COD avec verbe intransitif'); if (w[0] === 'l’' && !vowelStart(W[P(g)[0] + 1])) err('l’ COD'); return; }
      if (w.length === 1 && adjForm.has(w[0]) && !nounForm.has(w[0])) { attrs++; if (!vb.attr) err('attribut sans être');
        const as = adjForm.get(w[0]); const ok = as.find(a => (sG ? a[sG + sNum] === w[0] : a['m' + sNum] === w[0] && a['f' + sNum] === w[0]) && heads.every(h => a.classes.includes(h.classe) && !(a.sauf || []).includes(h.id)));
        if (!ok) err('attribut : accord ou classe : ' + w[0]); else adjUsed.push(ok.id); return; }
      const o = gnCheck(w, 'COD'); if (!o) return; cods++; nounsUsed.push(o.n.id);
      if (!vb.transitif || !(vb.objets || []).includes(o.n.classe) || (vb.objetsNon || []).includes(o.n.id) || (heads.some(h => h.classe === 'animal') && (vb.objetsNonAnimal || []).includes(o.n.id))) err('COD impossible : ' + vb.id + ' ' + w.join(' '));
      if (P(g)[0] < vp[0]) err('COD nominal avant le verbe');
    });
    if (vb.transitif && cods !== 1) err('verbe transitif sans COD unique');
    if (!vb.transitif && cods) err('COD avec intransitif');
    if (vb.attr && attrs !== 1) err('être sans attribut');
    if (new Set(adjUsed.map(sensOf)).size !== adjUsed.length) err('deux adjectifs du même champ de sens : ' + adjUsed.join(', '));
    if (inverted && !INVERSIBLES.includes(vb.id)) err('inversion peu naturelle avec ' + vb.id);
    { const lead = cpl.find(g => P(g)[0] === 0); if (lead && !inverted && ['des', 'de', 'du', 'd’'].includes(W[P(lead).length])) err('CC en tête suivi de des/de/du : analyse ambiguë'); }
    if (W[0] === 'de') err('De en tête de phrase');
    if (W.includes('ne') || W.includes('n’')) { if (!W.includes('pas')) err('ne sans pas'); cpl.forEach(g => { if (ws(g)[0] === 'un' || ws(g)[0] === 'une' || ws(g)[0] === 'des') err('négation + article indéfini'); }); }
    const lieux = ccs.filter(c => c.kind === 'lieu'), temps = ccs.filter(c => c.kind === 'temps');
    if (lieux.length > 1 || temps.length > 1) err('compléments en double');
    lieux.forEach(c => { if (!vb.lieux.includes(c.prep)) err('lieu impossible pour ' + vb.id + ' : ' + c.w); if (c.eau ? !['seul', 'ok'].includes(vb.eau) : vb.eau === 'seul') err('eau : ' + vb.id + ' ' + c.w); });
    if (vb.cc === 'lieu' && !lieux.length) err(vb.id + ' sans lieu');
    if (temps.length && W.some(w => FREQ.includes(w))) err('adverbe de fréquence avec un CC de temps');
    /* ordre de ne / pas / adverbes (règles écrites ici) */
    const iNe = W.findIndex(w => w === 'ne' || w === 'n’'), iPas = W.indexOf('pas');
    if (iNe >= 0 && iPas < 0) err('ne sans pas'); if (iPas >= 0 && iNe < 0) err('pas sans ne');
    if (iNe >= 0) { const nx = iNe + 1; const codBefore = COD_PRON[W[nx]] && cpl.some(g => g.length === 1 && g[0] === T[nx].id); if (!(nx === vp[0] || (codBefore && nx + 1 === vp[0]))) err('place de ne : juste avant le verbe (ou son pronom COD)'); }
    if (iPas >= 0 && iPas !== vp[0] + 1) err('place de pas : juste après le verbe ou l’auxiliaire');
    W.forEach((w, i) => { if (!FREQ.includes(w)) return;
      if (!((i === 0 && INITIAL.includes(w)) || i === vp[0] + 1)) err('place de l’adverbe « ' + w + ' » : après le verbe, entre auxiliaire et participe, ou en tête (souvent, parfois)');
      if (w === 'déjà' && s.tense !== 'pc') err('déjà hors passé composé'); });
    if (vb.id === 'avoir' && vp.length === 1) { if (lieux.length) err('avoir : pas de CC de lieu'); if (iNe >= 0) err('avoir : pas de négation'); if (cpl.some(g => g.length === 1 && COD_PRON[W[pos.get(g[0])]] && pos.get(g[0]) < vp[0])) err('avoir : pas de pronom COD'); }
    /* nature de chaque mot, redéduite ici */
    const inGrp = id => cpl.find(g => g.includes(id)), ccIds = new Set(cpl.filter(g => ccByText.has(ws(g).join(' '))).flat());
    T.forEach((t, i) => {
      const w = W[i], g = inGrp(t.id); let want;
      if (ccIds.has(t.id)) want = CCWORD[w] || 'nom';
      else if (verb.includes(t.id)) want = 'verbe';
      else if (ADVS.includes(w)) want = 'adv';
      else if (w === 'et') want = 'conj';
      else if (PRON[w] && subj.length === 1 && subj[0] === t.id) want = 'pron';
      else if (COD_PRON[w] && g && g.length === 1 && i < vp[0]) want = 'pron';
      else if (nounForm.has(w)) want = 'nom';
      else if (adjForm.has(w)) want = 'adj';
      else if ((w === 'du' || w === 'des') && i > 0 && ['nom', 'adj'].includes(nounForm.has(W[i - 1]) ? 'nom' : adjForm.has(W[i - 1]) ? 'adj' : '')) want = 'prep+det';
      else if (w === 'de') want = adjForm.has(W[i + 1]) ? 'det' : 'prep';
      else if (DET[w] || w === 'l’') want = 'det';
      if (t.nature !== want) err('nature de « ' + t.w + ' » : ' + t.nature + ' au lieu de ' + want);
    });
    temps.forEach(c => { if (!c.tps.includes(s.tense)) err('temps incompatible : ' + c.w + ' / ' + s.tense); });
    const ccN = []; ccs.forEach(c => { if ((vb.ccNon || []).includes(c.id)) err('complément exclu : ' + vb.id + ' ' + c.id); ccN.push(...ccNouns(c)); });
    lieux.forEach(c => { if (!LIEU_PREP.includes(ccSplit(c.w)[0])) err('lieu mal formé'); });
    if (new Set([...nounsUsed, ...ccN]).size !== nounsUsed.length + ccN.length) err('même nom deux fois : ' + [...nounsUsed, ...ccN].join(','));
    /* thème : celui des noms écrits (sujet, complément du nom, COD), des CC (leurs propres thèmes) et du verbe */
    /* un thème commun à tout */
    const nouns = nounsUsed.map(id => N.find(n => n.id === id));
    const ok = TH.some(t => (vb.themes.includes(t) || (vb.themes[0] === '*' && (!vb.objets || objsIn(vb, t) >= 3))) && nouns.every(n => n.themes.includes(t)) && ccs.every(c => c.themes.includes(t)));
    if (!ok) err('aucun thème commun');
    return E;
  };
};
