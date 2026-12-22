/* Quatrième vérificateur de l'atelier de grammaire (famille Accorder, P1–P3) : le DONNEUR et la FIN refaits ici à partir des seuls mots de la phrase, par des règles simples.
   Rien n'est repris de gram.js. Il lit : text, tokens (id, w, glue, nature), gap, giver, chips, ans ; et les FORMES du lexique (noms, adjectifs, verbes). Il n'utilise ni groups, ni gab
   (sauf pour vérifier que le gabarit annoncé correspond à ce qu'on lit). Un mot ou un bloc inconnu est une erreur, pas une supposition.
   makeChecker3({ GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS }) → { check(s) → [messages], fill(s) → phrase complète lisible par tests/gramcheck.js (« aussi » retiré) }.
   Idée directrice : (1) retrouver le donneur sans regarder `giver` ; (2) essayer TOUTES les puces : une seule doit donner un mot français possible à cette place, et c'est `ans`. */
'use strict';
exports.makeChecker3 = function makeChecker3({ GRAM_NOUNS: N, GRAM_ADJ: A, GRAM_VERBS: V }) {
  const CHIPS = { p1: ['rien', 'e', 's', 'es', 'x', 'aux'], p23: ['e', 'es', 'ons', 'ez', 'ent'] };
  const PRON = { je: 0, 'j’': 0, tu: 1, il: 2, elle: 2, nous: 3, vous: 4, ils: 5, elles: 5 };
  const PLUR = ['les', 'des', 'mes', 'tes', 'ses', 'nos', 'vos'];
  /* verbes admis au trou : liste écrite à la main (1ᵉʳ groupe, radical fixe ; ni -ger, ni -cer, ni -yer) */
  const VERBES = ['regarder', 'aimer', 'jouer', 'sauter', 'attraper', 'dessiner', 'ramasser', 'porter', 'chercher', 'laver', 'préparer', 'chanter', 'tomber', 'briller', 'pousser', 'arriver', 'entrer', 'marcher', 'travailler', 'écouter'];
  /* adjectifs admis au trou : ceux qui s'écrivent X, Xe, Xs, Xes */
  const ADJS = ['content', 'fatigué', 'poli', 'lent', 'fort', 'violent', 'bruyant', 'chaud', 'froid', 'bleu', 'vert', 'noir', 'grand', 'petit', 'joli'];
  /* pluriels qui existent HORS du lexique et s'écrivent « nom du lexique + es » (« Les lapin__ » : lapines) ou « + aux » (« Les poire__ » : poireaux) */
  const FRERES = ['poireaux', 'pommeaux', 'trousseaux', 'tableaux', 'lapines', 'renardes', 'loupes', 'entraîneures', 'éléphantes', 'sapines', 'prées', 'cousines', 'voisines', 'amies', 'ventes', 'chattes'];
  const TETE = [/^(souvent|parfois) /, /^(dans|sur|sous|devant|derrière) (la |le |l’ )[a-zàâéèêîôûœ-]+ /, /^à (l’ école|la cantine|la maison|midi) /, /^au (gymnase|stade|printemps|bord du chemin) /,
    /^le (matin|soir|mercredi|samedi) /, /^pendant (la récréation|les vacances) /, /^avant le repas /, /^en hiver /, /^(aujourd’hui|ce matin|ce soir|maintenant) /];
  const nouns = new Map(); N.forEach(n => { nouns.set(n.sg, { g: n.genre, num: 's' }); nouns.set(n.pl, { g: n.genre, num: 'p' }); });
  const adjs = new Set(A.flatMap(a => [a.ms, a.fs, a.mp, a.fp]));
  const plurals = new Set([...N.map(n => n.pl), ...FRERES]);
  const COUL = ['rouge', 'jaune', 'bleu', 'vert', 'noir', 'blanc', 'gris'];
  const add = (stem, c) => stem + (c === 'rien' ? '' : c);

  function fill(s) {
    const tokens = s.tokens.filter(t => t.w !== 'aussi').map(t => ({ ...t, w: t.id === s.gap.id ? add(s.gap.stem, s.ans) : t.w }));
    return { ...s, fam: 'ana', target: 'verb', tokens, text: tokens.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.' };
  }

  function check(s) {
    const E = [], err = m => { E.push(m); }, T = s && s.tokens;
    if (!s || s.fam !== 'acc' || ![1, 2, 3].includes(s.p) || !Array.isArray(T) || !s.gap || !Array.isArray(s.giver)) return ['forme générale'];
    if (s.tense !== 'present') err('temps');
    if (s.chips !== (s.p === 1 ? 'p1' : 'p23') || !CHIPS[s.chips].includes(s.ans)) return E.concat('puces ou réponse hors liste : ' + s.chips + ' ' + s.ans);
    const txt = T.map((t, i) => (i && !t.glue ? ' ' : '') + t.w).join('') + '.'; if (txt !== s.text) err('texte ≠ jetons');
    if (s.text.split('__').length !== 2 || /undefined|null|NaN/.test(s.text)) err('un trou, et un seul');
    const W = T.map(t => t.w.toLowerCase()), h = T.findIndex(t => t.id === s.gap.id);
    if (h < 0 || T[h].w !== s.gap.stem + '__' || !s.gap.stem) return E.concat('trou mal écrit');
    if (W.some(w => /^(leur|leurs|tout|toute|tous|toutes)$/.test(w))) err('« leur » ou « tout » dans la phrase');
    if (W.some(w => /^(se|s’|me|m’|te|t’)$/.test(w))) err('verbe pronominal');
    const stem = s.gap.stem, chips = CHIPS[s.chips];
    const possible = f => chips.filter(c => f(add(stem, c)));
    const verdict = (ok, giver) => {
      if (ok.length !== 1) err('puces possibles : [' + ok.join(', ') + '] pour « ' + s.text + ' »'); else if (ok[0] !== s.ans) err('fin : ' + s.ans + ' au lieu de ' + ok[0]);
      const g = giver.map(i => T[i].id); if (g.length !== s.giver.length || g.some((x, i) => x !== s.giver[i])) err('donneur : ' + s.giver + ' au lieu de ' + g);
    };
    /* couleurs invraisemblables (règle écrite ici : un arbre est vert ; les aliments ont leurs couleurs) */
    W.forEach((w, i) => { const a = A.find(x => [x.ms, x.fs, x.mp, x.fp].includes(i === h ? add(stem, s.ans) : w)); if (!a || !COUL.includes(a.id)) return;
      const nw = i - 1 === h ? add(stem, s.ans) : W[i - 1], n = N.find(x => x.sg === nw || x.pl === nw); if (n && n.classe === 'arbre' && a.id !== 'vert') err('couleur invraisemblable : ' + nw + ' ' + w);
      if (n && n.classe === 'aliment' && a.id === 'bleu') err('couleur invraisemblable : ' + nw + ' ' + w); });

    /* sens : quelques absurdités relevées en relisant des phrases (règles écrites sur les mots) */
    { const F = W.map((w, i) => i === h ? add(stem, s.ans) : w), vi = T.findIndex(t => t.nature === 'verbe'), vb = V.find(v => v.forms.present.includes(F[vi])), rest = F.slice(vi + 1), id = vb && vb.inf, txtF = F.join(' '), FQ = /(^| )(souvent|parfois|toujours)( |$)/;
      const od = rest.find(w => !['pas', 'souvent', 'toujours', 'encore'].includes(w)), first = N.find(n => F.slice(0, vi).some(w => (n.sg === w || n.pl === w)) && n.classe === 'animal');
      if (id === 'aimer' && ['un', 'une', 'des', 'de'].includes(od)) err('« aimer un… »'); if (id === 'aimer' && /(^| )(dans|sur|sous|devant|derrière|au|en|à|pendant|avant|matin|soir|midi|mercredi|samedi|maintenant|aujourd’hui)( |$)/.test(txtF)) err('« aimer » avec un lieu ou un moment');
      if (id === 'être' && ['un', 'une', 'des'].includes(F[0])) err('« des chats sont… »'); if (id === 'grandir' && FQ.test(txtF)) err('« grandir souvent »');
      if (first && ['aimer', 'chercher', 'regarder', 'attraper', 'manger'].includes(id) && ['son', 'sa', 'ses'].includes(od)) err('animal propriétaire');
      F.forEach((w, i) => { const k = [F[i - 1], F[i + 1]].map(x => N.find(n => n.sg === x || n.pl === x)).find(Boolean); if (!k || T[i].nature !== 'adj') return;
        if (/^chaud/.test(w) && ['banane', 'poire', 'pomme', 'orange', 'raisin', 'salade', 'lune', 'étoile'].includes(k.sg)) err('« ' + k.sg + ' chaude »'); if (/^joli/.test(w) && k.classe === 'humain' && !['fille', 'garçon'].includes(k.sg)) err('« joli » pour une personne'); });
      if (F.some((w, i) => /^maître/.test(w) && /^(petit|grand|bon)/.test(F[i - 1] || ''))) err('« petite maîtresse »'); }

    if (s.p === 1) {
      const isDet = i => T[i].nature === 'det';
      if (T[h].nature === 'nom') {
        if (s.gab !== 'nomgn') err('gabarit');
        let d = h - 1; while (d >= 0 && adjs.has(W[d])) d--; // Les (petits) chat__
        if (d < 0 || !PLUR.includes(W[d]) || !isDet(d)) return E.concat('nom sans déterminant pluriel clair');
        verdict(possible(w => plurals.has(w)), [d]);
      } else if (T[h].nature === 'adj') {
        if (s.gab !== 'adjgn') err('gabarit');
        if (!ADJS.includes(stem)) err('adjectif interdit : ' + stem);
        const after = nouns.has(W[h - 1]), k = after ? h - 1 : h + 1, n = nouns.get(W[k]); if (!n) return E.concat('adjectif loin de son nom');
        const a = A.find(x => x.ms === stem); if (!a) return E.concat('adjectif inconnu');
        if ((a.pos === 'apres') !== after) err('adjectif mal placé');
        const verbAt = T.findIndex(t => t.nature === 'verbe');
        if (after && h > verbAt) { if (stem === 'fort') err('« fort » après le verbe : adverbe ?'); // « écoute la voisine fort »
          if (['content', 'fatigué', 'poli', 'lent', 'bruyant'].includes(stem)) err('adjectif de personne après le COD : il pourrait qualifier le sujet'); }
        verdict(possible(w => a[n.g + n.num] === w), [k]);
      } else err('nature du mot incomplet : ' + T[h].nature);
      return E;
    }
    /* P2, P3 : le sujet est ce qui reste avant le trou une fois ôtés le bloc de tête, les petits mots placés devant le verbe et « aussi » */
    if (T[h].nature !== 'verbe') err('le trou n\'est pas un verbe');
    const v = V.find(x => VERBES.includes(x.inf) && x.forms.present[3] === stem + 'ons'); if (!v) return E.concat('verbe interdit au trou : ' + stem);
    let before = W.slice(0, h).join(' ') + ' ', start = 0;
    for (const re of TETE) { const m = before.match(re); if (m) { start = m[0].trim().split(' ').length; break; } }
    let end = h, ne = false, cod = false, aussi = false;
    if (['le', 'la', 'les', 'l’'].includes(W[end - 1])) { end--; cod = true; } if (['ne', 'n’'].includes(W[end - 1])) { end--; ne = true; } if (W[end - 1] === 'aussi') { end--; aussi = true; }
    if (ne !== W.includes('pas') || (ne && W[h + 1] !== 'pas')) err('ne … pas mal placé');
    const S = W.slice(start, end), at = i => start + i; if (!S.length) return E.concat('pas de sujet');
    let pers, giver;
    if (S.length === 1) { if (!(S[0] in PRON)) return E.concat('sujet d\'un mot inconnu : ' + S[0]); pers = PRON[S[0]]; giver = [at(0)]; if (aussi) err('pronom + aussi'); }
    else {
      const heads = [], cut = []; let own = false; // own : on est dans « de … » (complément du nom)
      S.forEach((w, i) => { if (w === 'et') { cut.push(i); own = false; } else if (i > 0 && ['de', 'du', 'des', 'd’'].includes(w) && S[i - 1] !== 'et') own = true;
        else if (nouns.has(w)) { if (!own) heads.push(i); } else if (T[at(i)].nature !== 'det' && !adjs.has(w)) err('mot inattendu dans le sujet : ' + w); });
      if (heads.length !== cut.length + 1) return E.concat('noyaux du sujet : ' + S.join(' '));
      if (own && cut.length) err('complément du nom et « et » ensemble'); // « le chien de mon frère et le chat » : qui avec qui ?
      const last = heads[heads.length - 1]; if (own && adjs.has(S[S.length - 1])) err('adjectif après le complément du nom'); if (aussi && S.length - 1 !== last) err('« contentes aussi »'); if (aussi && ['un', 'une', 'des', 'de'].includes(S[0])) err('« un chat aussi »');
      if (own && S.filter(w => /^grands?-/.test(w)).length > 1) err('grand-parent de grand-parent');
      pers = cut.length || nouns.get(S[heads[0]]).num === 'p' ? 5 : 2; giver = heads.map(at);
      const kind = own ? 'cn' : cut.length ? 'coord' : null; if (s.p === 2 && kind) err('P2 : sujet trop long'); if (kind && s.gab !== kind) err('gabarit : ' + s.gab + ' au lieu de ' + kind);
      if (cut.length && s.ans !== 'ent') err('sujets coordonnés : pluriel');
    }
    if (s.p === 2 && (ne || cod || aussi || s.gab !== 'adj')) err('P2 : sujet et verbe non adjacents');
    if (s.p === 3) { if ((ne || cod) !== (s.gab === 'sep')) err('gabarit sep'); if (aussi !== (s.gab === 'adv')) err('gabarit adv'); if (S.length === 1 && s.gab !== 'sep') err('P3 : pronom sujet collé au verbe'); }
    verdict(possible(w => v.forms.present[pers] === w), giver);
    return E;
  }
  return { check, fill };
};
