/* Troisième vérificateur de l'atelier de grammaire (Analyser P4–P5) : NATURE de chaque mot et FONCTION de chaque groupe, refaites ici par des règles simples.
   Rien n'est repris de gram.js : il ne lit que la phrase produite (Sentence) et les formes du lexique (gramlex.js : noms, adjectifs, verbes). Les compléments circonstanciels sont reconnus
   par des listes écrites à la main ci-dessous (jamais par GRAM_CC[].kind, d'où le générateur tire la fonction) ; un bloc inconnu est une erreur, pas une supposition.
   makeChecker2({ GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS }) → { check(s) → [messages], nature(W, i), fonction(s, ids) }.
   La structure (accords, groupes contigus, plausibilité) reste l'affaire de tests/gramcheck.js. */
'use strict';
exports.makeChecker2 = function makeChecker2({ GRAM_NOUNS: N, GRAM_ADJ: A, GRAM_VERBS: V }) {
  const noun = new Set([...N.flatMap(n => [n.sg, n.pl]), 'cour', 'matin', 'soir', 'midi', 'jours', 'récréation', 'repas', 'mercredi', 'samedi', 'vacances', 'printemps', 'hiver', 'bord', 'chemin']);
  const adj = new Set(A.flatMap(a => [a.ms, a.fs, a.mp, a.fp]));
  const verb = new Set(V.flatMap(v => [...Object.values(v.forms).flat(), ...Object.values(v.pp)]));
  const formsOf = id => { const v = V.find(x => x.id === id); return new Set([...Object.values(v.forms).flat(), ...Object.values(v.pp)]); };
  const ETRE = formsOf('etre'), MOUV = ['aller', 'arriver', 'entrer', 'ranger'].map(formsOf);
  const LELALES = ['le', 'la', 'les', 'l’'];
  const DET = ['un', 'une', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses', 'notre', 'nos', 'votre', 'vos', 'leur', 'leurs', 'ce', 'cet', 'tous'];
  const PRON = ['je', 'j’', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles'];
  const ADV = ['ne', 'n’', 'pas', 'souvent', 'toujours', 'déjà', 'encore', 'parfois', 'hier', 'aujourd’hui', 'maintenant', 'demain', 'bientôt'];
  const PREP = ['dans', 'sur', 'sous', 'devant', 'derrière', 'à', 'pendant', 'avant', 'en', 'd’'];
  const LIEU = /^(dans|sur|sous|devant|derrière) |^à (l’ école|la (cantine|maison))$|^au (gymnase|stade|bord du chemin)$/;
  const TEMPS = /^(le (matin|soir|mercredi|samedi)|à midi|tous les jours|pendant la récréation|pendant les vacances|avant le repas|au printemps|en hiver|hier|hier soir|aujourd’hui|ce matin|ce soir|maintenant|demain|bientôt)$/;
  const NATS = ['det', 'nom', 'adj', 'verbe', 'pron', 'adv', 'prep'], FNS = ['sujet', 'cod', 'ccl', 'cct', 'attr'];

  /* nature du mot i d'une phrase W (mots en minuscules) ; null = inconnue */
  function nature(W, i) {
    const w = W[i], nx = W[i + 1], pv = W[i - 1], full = x => noun.has(x) || adj.has(x);
    if (w === 'et') return 'conj';
    if (['au', 'aux', 'du'].includes(w)) return 'prep+det';
    if (w === 'des') return full(pv) ? 'prep+det' : 'det'; // « le chien des écoliers » / « ils ont des chiens »
    if (w === 'de') return adj.has(nx) ? 'det' : 'prep'; // « de petits chats » / « de mon voisin »
    if (LELALES.includes(w)) return verb.has(nx) ? 'pron' : full(nx) ? 'det' : null; // devant un verbe : pronom ; devant un nom ou un adjectif : déterminant
    if (DET.includes(w)) return 'det'; if (PRON.includes(w)) return 'pron'; if (ADV.includes(w)) return 'adv'; if (PREP.includes(w)) return 'prep';
    const hits = [noun.has(w) && 'nom', adj.has(w) && 'adj', verb.has(w) && 'verbe'].filter(Boolean); return hits.length === 1 ? hits[0] : null;
  }
  const words = s => s.tokens.map(t => t.w.toLowerCase());
  const at = (s, id) => s.tokens.findIndex(t => t.id === id);
  const eq = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  /* fonction d'un groupe de mots ; null = aucune règle ne s'applique */
  function fonction(s, ids) {
    const W = words(s), p = ids.map(i => at(s, i)).sort((a, b) => a - b), g = p.map(i => W[i]), txt = g.join(' '), v = W.findIndex((w, i) => verb.has(w) && !(p.includes(i)));
    if (eq(ids, s.groups.subj)) return 'sujet';
    if (TEMPS.test(txt)) return 'cct'; if (LIEU.test(txt)) return 'ccl';
    if (g.length === 1 && LELALES.includes(g[0])) return p[0] + 1 === v ? 'cod' : null; // pronom juste avant le verbe conjugué
    const be = W.filter((w, i) => ETRE.has(w)).length > 0 && W.filter(w => verb.has(w)).length === 1; // être seul verbe (au passé composé, « est tombé » a deux formes)
    if (g.length === 1 && adj.has(g[0])) return be ? 'attr' : null;
    if (nature(W, p[0]) === 'det' && g.some(w => noun.has(w))) return be ? null : 'cod'; // groupe nominal sans préposition, après un verbe qui n'est pas être
    return null;
  }

  function check(s) {
    const E = [], err = m => E.push(m), W = words(s), { subj, cplts, cfn } = s.groups;
    s.tokens.forEach((t, i) => { const n = nature(W, i); if (n !== t.nature) err('nature de « ' + t.w + ' » : ' + t.nature + ' au lieu de ' + n); });
    if (!Array.isArray(cfn) || cfn.length !== cplts.length) return E.concat('cfn non aligné sur cplts');
    cplts.forEach((g, k) => { const f = fonction(s, g); if (f !== cfn[k]) err('fonction de « ' + g.map(i => W[at(s, i)]).join(' ') + ' » : ' + cfn[k] + ' au lieu de ' + f); });
    ['cod', 'attr', 'ccl', 'cct'].forEach(f => { if (cfn.filter(x => x === f).length > 1) err('deux groupes ' + f); });
    if (cfn.includes('cod') && cfn.includes('attr')) err('COD et attribut ensemble');
    if (s.p < 4) { if ('tgt' in s || 'ans' in s) err('tgt/ans avant le palier 4'); return E; }
    const tg = s.tgt; if (!Array.isArray(tg) || !tg.length || tg.some(i => at(s, i) < 0)) return E.concat('tgt');
    const i = at(s, tg[0]);
    if (s.p === 4) {
      if (s.target !== 'nat' || tg.length !== 1) err('P4 : une cible d\'un seul mot');
      if (!NATS.includes(s.ans) || s.ans !== nature(W, i)) err('P4 : réponse ' + s.ans + ' pour « ' + W[i] + ' »');
      if (['au', 'aux', 'du', 'et', 'ne', 'n’'].includes(W[i]) || nature(W, i) === 'prep+det') err('P4 : cible interdite « ' + W[i] + ' »');
      /* natures discutables en 6e : « tous » (adjectif indéfini ?), « de » article devant un adjectif, participe-adjectif « fatigué », « soir » de « hier soir » (locution adverbiale),
         « bord » de « au bord du chemin » (locution prépositive), « fort » après le verbe (adverbe) */
      if (/^(calme|poli|polie|propre|contente|grise|violente?)s?$/.test(W[i])) err('P4 : adjectif homographe « ' + W[i] + ' »');
      if (W[i] === 'tous' || (W[i] === 'de' && adj.has(W[i + 1])) || /^fatigué/.test(W[i]) || (W[i] === 'soir' && W[i - 1] === 'hier') || W[i] === 'bord' || (W[i] === 'fort' && W.slice(0, i).some(w => verb.has(w)))) err('P4 : cible discutable « ' + W[i] + ' »');
    } else {
      if (s.target !== 'fn' || ![subj, ...cplts].some(g => eq(g, tg))) err('P5 : la cible n\'est pas un groupe entier');
      if (!FNS.includes(s.ans) || s.ans !== fonction(s, tg)) err('P5 : réponse ' + s.ans + ' pour « ' + tg.map(x => W[at(s, x)]).join(' ') + ' »');
      if (s.ans === 'ccl' && MOUV.some(m => W.some(w => m.has(w)))) err('P5 : lieu exigé par le verbe (aller, arriver, entrer, ranger) : complément essentiel');
      /* « une fille dans la chambre » : un nom (ou son adjectif) hors du sujet, puis aussitôt un lieu ; ni l'un ni l'autre ne se demande */
      cplts.forEach(g => { const a = at(s, g[0]), before = s.tokens[a - 1]; if (!before || !LIEU.test(g.map(x => W[at(s, x)]).join(' ')) || !(noun.has(W[a - 1]) || adj.has(W[a - 1])) || subj.includes(before.id)) return;
        if (eq(g, tg) || tg.includes(before.id)) err('P5 : lieu collé au COD nominal, complément du nom possible'); });
      if (s.ans === 'sujet' && i > 0 && ['jouer', 'sauter', 'chanter', 'pousser'].some(id => { const f = V.find(v => v.id === id).forms.present[2]; return W.slice(0, i).includes(f); })) err('P5 : sujet inversé lisible comme le COD d\'un impératif');
      if (s.ans === 'cct' && W[i] === 'le' && i > 0 && verb.has(W[i - 1]) && !cfn.includes('cod')) err('P5 : « le + moment » collé à un verbe sans COD');
    }
    return E;
  }
  return { check, nature, fonction };
};
