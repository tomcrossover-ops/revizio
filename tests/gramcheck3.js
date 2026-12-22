/* Quatrième vérificateur de l'atelier de grammaire (famille Accorder, P1–P5) : le DONNEUR et la FIN refaits ici à partir des seuls mots de la phrase, par des règles simples.
   Rien n'est repris de gram.js. Il lit : text, tokens (id, w, glue, nature), gap, giver, chips, ans ; et les FORMES du lexique (noms, adjectifs, verbes). Il n'utilise ni groups, ni gab
   (sauf pour vérifier que le gabarit annoncé correspond à ce qu'on lit). Un mot ou un bloc inconnu est une erreur, pas une supposition.
   makeChecker3({ GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS }) → { check(s) → [messages], fill(s) → phrase complète lisible par tests/gramcheck.js (« aussi » retiré) }.
   P4 : le trou est l'attribut d'une phrase avec être ; P5 : le trou est un participe passé, et le vérificateur refait la règle : être → genre et nombre du sujet ; avoir → « é », aucun donneur, aucun COD avant le verbe.
   Idée directrice : (1) retrouver le donneur sans regarder `giver` ; (2) essayer TOUTES les puces : une seule doit donner un mot français possible à cette place, et c'est `ans`. */
'use strict';
exports.makeChecker3 = function makeChecker3({ GRAM_NOUNS: N, GRAM_ADJ: A, GRAM_VERBS: V }) {
  const CHIPS = { p1: ['rien', 'e', 's', 'es', 'x', 'aux'], p23: ['e', 'es', 'ons', 'ez', 'ent'], p4: ['rien', 'e', 's', 'es'], p5: ['é', 'ée', 'és', 'ées'] };
  const JEU = { 1: 'p1', 2: 'p23', 3: 'p23', 4: 'p4', 5: 'p5' };
  const ETRE = { present: ['suis', 'es', 'est', 'sommes', 'êtes', 'sont'], imparfait: ['étais', 'étais', 'était', 'étions', 'étiez', 'étaient'], futur: ['serai', 'seras', 'sera', 'serons', 'serez', 'seront'] }, AVOIR = ['ai', 'as', 'a', 'avons', 'avez', 'ont'];
  /* participes admis au trou, par auxiliaire : liste écrite à la main */
  const PPE = ['all', 'arriv', 'entr', 'tomb'], PPA = ['mang', 'regard', 'aim', 'jou', 'saut', 'nag', 'lanc', 'attrap', 'dessin', 'ramass', 'port', 'cherch', 'lav', 'prépar', 'rang', 'nettoy', 'chant', 'brill', 'pouss', 'march', 'travaill', 'écout'];
  const PRON = { je: 0, 'j’': 0, tu: 1, il: 2, elle: 2, nous: 3, vous: 4, ils: 5, elles: 5 };
  const PLUR = ['les', 'des', 'mes', 'tes', 'ses', 'nos', 'vos'];
  /* verbes admis au trou : liste écrite à la main (1ᵉʳ groupe, radical fixe ; ni -ger, ni -cer, ni -yer) */
  const VERBES = ['regarder', 'aimer', 'jouer', 'sauter', 'attraper', 'dessiner', 'ramasser', 'porter', 'chercher', 'laver', 'préparer', 'chanter', 'tomber', 'briller', 'pousser', 'arriver', 'entrer', 'marcher', 'travailler', 'écouter'];
  /* adjectifs admis au trou : ceux qui s'écrivent X, Xe, Xs, Xes */
  const ADJS = ['content', 'fatigué', 'poli', 'lent', 'fort', 'violent', 'bruyant', 'chaud', 'froid', 'bleu', 'vert', 'noir', 'grand', 'petit', 'joli'];
  /* pluriels qui existent HORS du lexique et s'écrivent « nom du lexique + es » (« Les lapin__ » : lapines) ou « + aux » (« Les poire__ » : poireaux) */
  const FRERES = ['poireaux', 'pommeaux', 'trousseaux', 'tableaux', 'lapines', 'renardes', 'loupes', 'entraîneures', 'éléphantes', 'sapines', 'prées', 'cousines', 'voisines', 'amies', 'ventes', 'chattes', 'traves', 'traines'];
  const TETE = [/^(souvent|parfois) /, /^(dans|sur|sous|devant|derrière) (la |le |l’ )[a-zàâéèêîôûœ-]+ /, /^à (l’ école|la cantine|la maison|midi) /, /^au (gymnase|stade|printemps|bord du chemin) /,
    /^le (matin|soir|mercredi|samedi) /, /^pendant (la récréation|les vacances) /, /^avant le repas /, /^en hiver /, /^(aujourd’hui|ce matin|ce soir|maintenant|hier soir|hier|demain|bientôt) /];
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
    if (!s || s.fam !== 'acc' || ![1, 2, 3, 4, 5].includes(s.p) || !Array.isArray(T) || !s.gap || !Array.isArray(s.giver)) return ['forme générale'];
    if (!(s.p < 4 ? ['present'] : s.p === 4 ? ['present', 'imparfait', 'futur'] : ['pc']).includes(s.tense)) err('temps');
    if ('noGiver' in s && s.noGiver !== true) err('noGiver');
    if (s.chips !== JEU[s.p] || !CHIPS[s.chips].includes(s.ans)) return E.concat('puces ou réponse hors liste : ' + s.chips + ' ' + s.ans);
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
    { const F = W.map((w, i) => i === h ? add(stem, s.ans) : w), vi = T.findIndex(t => t.nature === 'verbe'), vb = V.find(v => s.p === 5 ? Object.values(v.pp).includes(F[h]) : s.p === 4 ? v.inf === 'être' : v.forms.present.includes(F[vi])), rest = F.slice((s.p === 5 ? h : vi) + 1), id = vb && vb.inf, txtF = F.join(' '), FQ = /(^| )(souvent|parfois|toujours)( |$)/;
      const od = rest.find(w => !['pas', 'souvent', 'toujours', 'encore'].includes(w)), first = N.find(n => F.slice(0, vi).some(w => (n.sg === w || n.pl === w)) && n.classe === 'animal');
      if (id === 'aimer' && ['un', 'une', 'des', 'de'].includes(od)) err('« aimer un… »'); if (id === 'aimer' && /(^| )(dans|sur|sous|devant|derrière|au|en|à|pendant|avant|matin|soir|midi|mercredi|samedi|maintenant|aujourd’hui)( |$)/.test(txtF)) err('« aimer » avec un lieu ou un moment');
      if (id === 'être' && ['un', 'une', 'des'].includes(F[0])) err('« des chats sont… »'); if (id === 'grandir' && FQ.test(txtF)) err('« grandir souvent »');
      if (first && ['aimer', 'chercher', 'regarder', 'attraper', 'manger'].includes(id) && ['son', 'sa', 'ses'].includes(od)) err('animal propriétaire');
      F.forEach((w, i) => { const k = [F[i - 1], F[i + 1]].map(x => N.find(n => n.sg === x || n.pl === x)).find(Boolean); if (!k || T[i].nature !== 'adj') return;
        if (/^chaud/.test(w) && ['banane', 'poire', 'pomme', 'orange', 'raisin', 'salade', 'lune', 'étoile'].includes(k.sg)) err('« ' + k.sg + ' chaude »'); if (/^joli/.test(w) && k.classe === 'humain' && !['fille', 'garçon'].includes(k.sg)) err('« joli » pour une personne'); });
      if (F.some((w, i) => /^maître/.test(w) && /^(petit|grand|bon)/.test(F[i - 1] || ''))) err('« petite maîtresse »'); }

    /* P4, P5 : absurdités relevées en relisant des phrases (règles sur les mots ; H = noms noyaux du sujet) */
    function sens45(H) {
      const txtF = W.join(' '), has = re => re.test(' ' + txtF + ' '), some = (...ids) => H.some(n => ids.includes(n.sg)), cls = c => H.some(n => n.classe === c), od = N.find(n => W.slice(h + 1).some(w => n.sg === w || n.pl === w));
      if (s.p === 4) {
        if (['chaud', 'froid'].includes(stem) && some('banane', 'poire', 'pomme', 'orange', 'raisin', 'salade', 'lune', 'étoile')) err('attribut : température');
        if (COUL.includes(stem) && ((cls('arbre') && stem !== 'vert') || (cls('aliment') && stem === 'bleu'))) err('attribut : couleur');
        if (stem === 'joli' && (H.some(n => n.classe === 'humain' && n.sg !== 'fille') || (!H.length && /(^| )ils? /.test(txtF)))) err('attribut : « joli » pour une personne');
        if (['grand', 'petit'].includes(stem) && (cls('meteo') || some('soupe', 'mot', 'poème', 'problème'))) err('attribut : taille');
        if (s.tense === 'futur' && has(/ (le (matin|soir|mercredi|samedi)|maintenant|hier) /)) err('futur et moment');
      } else {
        if (stem === 'aim' && (has(/ (hier|matin|soir|aujourd’hui|dans|sur|souvent|encore) /) || !od || ['humain', 'animal'].includes(od.classe))) err('« a aimé » : quoi, quand ?');
        if (stem === 'tomb' && some('orage', 'vent')) err('« l’orage est tombé »'); if (stem === 'pouss' && has(/ (hier|matin|soir|aujourd’hui) /)) err('« hier l’arbre a poussé »');
        if (stem === 'mang' && some('loup', 'renard', 'hibou', 'chat') && od && ['pomme', 'poire', 'salade', 'carotte', 'banane'].includes(od.sg)) err('le loup mange la salade');
        if (stem === 'attrap' && od && ['voiture', 'train', 'bateau'].includes(od.sg)) err('attraper une voiture'); if (stem === 'cherch' && od && od.classe === 'aliment') err('chercher le pain'); if (stem === 'arriv' && has(/ (escalier|souvent|parfois) /)) err('« souvent arrivé »');
        if (stem === 'entr' && has(/ à la maison /)) err('« entré à la maison »'); if (PPE.includes(stem) && has(/ toujours /)) err('« toujours tombé »');
      }
    }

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
    /* P2 à P5 : le sujet est ce qui reste avant le verbe conjugué une fois ôtés le bloc de tête, les petits mots placés devant le verbe et « aussi » */
    const end0 = s.p > 3 ? T.findIndex(t => t.nature === 'verbe') : h; if (end0 < 0) return E.concat('pas de verbe conjugué');
    let v = null, avoir = false;
    if (s.p < 4) { if (T[h].nature !== 'verbe') err('le trou n\'est pas un verbe');
      v = V.find(x => VERBES.includes(x.inf) && x.forms.present[3] === stem + 'ons'); if (!v) return E.concat('verbe interdit au trou : ' + stem); }
    else {
      const small = W.slice(end0 + 1, h); if (h <= end0 || small.length > 1 || !small.every(w => ['pas', 'souvent', 'toujours', 'déjà', 'encore'].includes(w))) err('entre le verbe conjugué et le trou : ' + small.join(' '));
      if (s.p === 4) { if (s.gab !== 'attr') err('gabarit'); if (T[h].nature !== 'adj' || !ADJS.includes(stem) || stem === 'fatigué') return E.concat('attribut interdit : ' + stem); if (!ETRE[s.tense] || !ETRE[s.tense].includes(W[end0])) return E.concat('P4 : le verbe n\'est pas être'); }
      else { avoir = AVOIR.includes(W[end0]); if (!avoir && !ETRE.present.includes(W[end0])) return E.concat('auxiliaire inconnu : ' + W[end0]); if (T[h].nature !== 'verbe') err('le trou n\'est pas un participe');
        if (!(avoir ? PPA : PPE).includes(stem)) return E.concat('participe interdit avec cet auxiliaire : ' + stem); if (s.gab !== (avoir ? 'pca' : 'pce')) err('gabarit'); if (s.noGiver !== (avoir ? true : undefined)) err('noGiver'); }
    }
    let before = W.slice(0, end0).join(' ') + ' ', start = 0;
    for (const re of TETE) { const m = before.match(re); if (m) { start = m[0].trim().split(' ').length; break; } }
    let end = end0, ne = false, cod = false, aussi = false;
    if (['le', 'la', 'les', 'l’'].includes(W[end - 1])) { end--; cod = true; } if (['ne', 'n’'].includes(W[end - 1])) { end--; ne = true; } if (W[end - 1] === 'aussi') { end--; aussi = true; }
    if (ne !== W.includes('pas') || (ne && W[end0 + 1] !== 'pas')) err('ne … pas mal placé');
    if (s.p > 3 && (cod || aussi)) err('COD ou « aussi » avant le verbe');
    const S = W.slice(start, end), at = i => start + i; if (!S.length) return E.concat('pas de sujet');
    let pers, giver, genre = null, kind = null;
    if (S.length === 1) { if (!(S[0] in PRON)) return E.concat('sujet d\'un mot inconnu : ' + S[0]); pers = PRON[S[0]]; giver = [at(0)]; genre = /^ils?$/.test(S[0]) ? 'm' : /^elles?$/.test(S[0]) ? 'f' : null; if (aussi) err('pronom + aussi'); }
    else {
      const heads = [], cut = []; let own = false; // own : on est dans « de … » (complément du nom)
      S.forEach((w, i) => { if (w === 'et') { cut.push(i); own = false; } else if (i > 0 && ['de', 'du', 'des', 'd’'].includes(w) && S[i - 1] !== 'et') own = true;
        else if (nouns.has(w)) { if (!own) heads.push(i); } else if (T[at(i)].nature !== 'det' && !adjs.has(w)) err('mot inattendu dans le sujet : ' + w); });
      if (heads.length !== cut.length + 1) return E.concat('noyaux du sujet : ' + S.join(' '));
      if (own && cut.length) err('complément du nom et « et » ensemble'); // « le chien de mon frère et le chat » : qui avec qui ?
      const last = heads[heads.length - 1]; if (own && adjs.has(S[S.length - 1])) err('adjectif après le complément du nom'); if (aussi && S.length - 1 !== last) err('« contentes aussi »'); if (aussi && ['un', 'une', 'des', 'de'].includes(S[0])) err('« un chat aussi »');
      if (own && S.filter(w => /^grands?-/.test(w)).length > 1) err('grand-parent de grand-parent');
      pers = cut.length || nouns.get(S[heads[0]]).num === 'p' ? 5 : 2; giver = heads.map(at); genre = heads.some(i => nouns.get(S[i]).g === 'm') ? 'm' : 'f'; // un seul masculin suffit
      kind = own ? 'cn' : cut.length ? 'coord' : null;
      if (s.p < 4) { if (s.p === 2 && kind) err('P2 : sujet trop long'); if (kind && s.gab !== kind) err('gabarit : ' + s.gab + ' au lieu de ' + kind); if (cut.length && s.ans !== 'ent') err('sujets coordonnés : pluriel'); }
    }
    if (s.p > 3) {
      const forms = s.p === 4 ? ETRE[s.tense] : avoir ? AVOIR : ETRE.present; if (forms[pers] !== W[end0]) err('verbe conjugué mal accordé : ' + S.join(' ') + ' ' + W[end0]);
      const key = genre + (pers > 2 ? 'p' : 's'), fin = { ms: 0, fs: 1, mp: 2, fp: 3 }[key];
      if (!avoir && !genre) return E.concat('genre du sujet inconnu : ' + S.join(' '));
      if (s.p === 5) { verdict(possible(w => w === (avoir ? stem + 'é' : stem + CHIPS.p5[fin])), avoir ? [] : giver); const pp = V.find(x => x.pp.ms === stem + 'é' && x.aux === (avoir ? 'avoir' : 'etre')); if (!pp) err('auxiliaire du lexique : ' + stem); }
      else { const a = A.find(x => x.ms === stem); verdict(possible(w => a[key] === w), giver); }
      sens45(giver.map(i => N.find(n => n.sg === W[i] || n.pl === W[i])).filter(Boolean));
      return E;
    }
    if (s.p === 2 && (ne || cod || aussi || s.gab !== 'adj')) err('P2 : sujet et verbe non adjacents');
    if (s.p === 3) { if ((ne || cod) !== (s.gab === 'sep')) err('gabarit sep'); if (aussi !== (s.gab === 'adv')) err('gabarit adv'); if (S.length === 1 && s.gab !== 'sep') err('P3 : pronom sujet collé au verbe'); }
    verdict(possible(w => v.forms.present[pers] === w), giver);
    return E;
  }
  return { check, fill };
};
