/* Atelier de grammaire, relecture finale : audit automatique des questions, messages et explications sur 2 000 phrases par palier (P1, P2, P3), les deux cibles,
   des centaines de sélections fausses par phrase (mots seuls, paires, groupes, groupes ± 1 mot, mots-outils), plus la 2ᵉ erreur (explication).
   Détecte : mots soudés (« courageuxentrent »), question vide avec être/avoir/aller/faire, question affirmative sur une phrase négative, « ne … pas » sans négation,
   verbe de la question pas à la 3ᵉ personne du singulier (contrôlé contre le lexique, indépendamment du moteur), messages contradictoires (« c'est le sujet » pour un morceau du sujet,
   « est le verbe » pour l'auxiliaire seul, « où, quand ou quoi » pour un attribut), groupes P3 ambigus (maîtresse/ami + de, adjectif après le nom + complément du nom, attribut « fatigué »). */
const { check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..') + '/';
const G = vm.runInNewContext(fs.readFileSync(dir + 'gramlex.js', 'utf8') + '\n' + fs.readFileSync(dir + 'gram.js', 'utf8') + '\n;({ genGram, gramDiagnose, gramMsg, createGramRun, GRAM_VERBS, GRAM_ADJ, GRAM_NOUNS, GRAM_DET, GRAM_PRON })', { onQuizAnswered() {}, markActivity() {}, save() {}, normTrial() {}, trialStep() {}, db: {} });
const lcg = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const t0 = Date.now();
const NEG = ['ne', 'n’', 'pas'], ADV = ['souvent', 'toujours', 'déjà', 'encore', 'parfois'];
const V = G.GRAM_VERBS, be = V.find(v => v.id === 'etre'), av = V.find(v => v.id === 'avoir');
const lex = new Set(); // tous les mots du lexique (formes) : un mot de question hors phrase et hors lexique est une soudure
V.forEach(v => { v.inf && lex.add(v.inf); Object.values(v.pp).forEach(x => lex.add(x)); Object.values(v.forms).forEach(a => a.forEach(x => lex.add(x))); });
G.GRAM_ADJ.forEach(a => [a.ms, a.fs, a.mp, a.fp].forEach(x => lex.add(x)));
const bad = {}, fail = (k, why) => { (bad[k] = bad[k] || []).push(why); };
const nSeen = { sent: 0, msg: 0, q: 0 };

const audit = (s, sel, code, msg) => {
  nSeen.msg++;
  const W = s.text.replace(/\.$/, '').split(' '), words = new Set(); W.forEach(w => { words.add(w.toLowerCase()); const k = w.indexOf('’'); if (k >= 0) { words.add(w.slice(0, k + 1).toLowerCase()); words.add(w.slice(k + 1).toLowerCase()); } });
  const neg = s.tokens.some(t => NEG.includes(t.w.toLowerCase())), ctx = s.text + ' | ' + s.target + ' [' + sel.join() + '] ' + code + ' : ' + msg;
  const SU = s.groups.subj, Vg = s.groups.verb, set = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  for (const m of msg.matchAll(/« ([^»]*?) »/g)) { // citations : chaque mot est un mot de la phrase (ou un morceau d'élision), jamais deux mots soudés
    if (['de', 'du', 'et'].includes(m[1])) continue; // exemples de la consigne (« de », « du »)
    if (m[1] === 'ne … pas') { if (!neg) fail('ne … pas sans négation', ctx); continue; }
    if (/^[A-Za-zÀ-ÿ’' -]+$/.test(m[1])) for (const w of m[1].split(' ')) if (!words.has(w.toLowerCase())) fail('mot soudé ou absent de la phrase (citation)', w + ' :: ' + ctx);
  }
  if (/(^|[ («])ne [aeiouyàâäéèêëîïôöùûüœh]/i.test(msg.replace(/« ne … pas »/g, ''))) fail('« ne » devant une voyelle (il faut « n’ »)', ctx);
  if (!neg && /ne … pas|« (ne|n’|pas) »/.test(msg)) fail('ne … pas sans négation', ctx);
  for (const m of msg.matchAll(/Qui est-ce qui ([^?]*?) \?/g)) {
    nSeen.q++; if (/(^| )(mon|ma|mes|ton|ta|tes|notre|nos|votre|vos|leur|leurs) /i.test(m[1])) fail('possessif d’une autre personne dans une question au singulier', m[1] + ' :: ' + ctx);
    const X = m[1], xs = X.replace(/’/g, '’ ').split(' ').filter(Boolean), plain = xs.filter(w => !NEG.includes(w.toLowerCase()) && !ADV.includes(w.toLowerCase()));
    if (['etre', 'avoir', 'aller', 'faire'].includes(s.vid) && !s.tokens.some(t => t.nature === 'pron' && !SU.includes(t.id)) && plain.length < (s.groups.verb.length === 2 ? 3 : 2)) fail('question vide (verbe seul)', X + ' :: ' + ctx);
    if (/^(ne |n’)/.test(X) !== neg || xs.includes('pas') !== neg) fail('question sans la négation de la phrase (ou négative sur une phrase affirmative)', X + ' :: ' + ctx);
    for (const w of xs) if (!words.has(w.toLowerCase()) && !lex.has(w.toLowerCase()) && !/^[nl]’$/.test(w) && w.length > 0) { if (!/^(est|a|va|fait|ses|son|sa|ne)$/.test(w) && !lex.has(w)) fail('mot inconnu dans la question (soudure ?)', w + ' :: ' + ctx); }
    /* verbe à la 3ᵉ personne du singulier, contrôlé dans le lexique */
    const w0 = s.tokens[Vg[0]].w.toLowerCase(), ok = new Set();
    if (Vg.length === 2) { const pp = s.tokens[Vg[1]].w.toLowerCase(); for (const v of V) if (Object.values(v.pp).includes(pp)) { const a = v.aux === 'etre' ? be : av; if (a.forms.present.includes(w0)) ok.add(a.forms.present[2] + '|' + v.pp.ms); } }
    else for (const v of V) for (const t of ['present', 'imparfait', 'futur']) if (v.forms[t].includes(w0)) ok.add(v.forms[t][2]);
    const has = [...ok].some(f => f.split('|').every(x => xs.includes(x)));
    if (!has) fail('verbe de la question pas à la 3ᵉ personne du singulier', X + ' :: ' + ctx);
  }
  /* contradictions */
  const strictSubset = sel.length > 0 && sel.every(i => SU.includes(i)) && !set(sel, SU);
  if (strictSubset && /c’est le sujet/.test(msg)) fail('« c’est le sujet » pour un morceau du sujet', ctx);
  if (code === 'verb-is-subj' && /c’est le sujet/.test(msg) && !set(sel, SU)) fail('verb-is-subj : « c’est le sujet » hors du groupe entier', ctx);
  if (/est le verbe :/.test(msg) && !set(sel, Vg)) fail('« est le verbe » pour une partie du verbe', ctx);
  const attr = sel.length === 1 && s.groups.cplts.some(g => g.length === 1 && g[0] === sel[0]) && s.tokens[sel[0]].nature === 'adj';
  if (attr && /où, quand ou quoi/.test(msg)) fail('attribut décrit comme « où, quand ou quoi »', ctx);
  if (code === 'subj-is-cplt' && attr && !/dit comment est le sujet/.test(msg)) fail('attribut non décrit comme « comment est le sujet »', ctx);
  if (code === 'verb-aux-only' && !/auxiliaire/.test(msg)) fail('auxiliaire non nommé', ctx);
  if (!/\?/.test(msg) && !/^Le verbe est/.test(msg)) fail('message sans question', ctx);
};

const per = {};
for (const p of [1, 2, 3]) {
  const rng = lcg(970 + p); per[p] = 0;
  for (let k = 0; k < 2000; k++) {
    const s0 = G.genGram('ana', p, rng); nSeen.sent++; per[p]++;
    const ids = s0.tokens.map(t => t.id), SU = s0.groups.subj, Vg = s0.groups.verb, C = s0.groups.cplts, tools = ids.filter(i => ![...SU, ...Vg, ...C.flat()].includes(i));
    const sels = [...ids.map(i => [i]), ...ids.slice(1).map((i, j) => [ids[j], i]), SU, Vg, [...SU, ...Vg], SU.slice(1), SU.slice(0, -1), Vg.slice(1), ...C, tools, [...Vg, ...tools], [...SU, ...tools], ...ids.slice(2).map((i, j) => [ids[j], ids[j + 1], i]), ids]
      .filter(a => a.length);
    for (const target of ['verb', 'subj']) {
      const s = { ...s0, target };
      for (const sel of sels) { const d = G.gramDiagnose(s, sel); if (!d.ok) audit(s, sel, d.code, G.gramMsg(s, d.code, sel)); }
      /* la 2ᵉ erreur : message + explication (mauvaise sélection répétée) */
      for (const sel of [[ids[ids.length - 1]], tools.length ? [tools[0]] : [ids[0]], Vg.slice(0, 1)]) { const d = G.gramDiagnose(s, sel); if (d.ok) continue; const r = G.createGramRun(s); sel.forEach(i => r.toggle(i)); r.validate(); const v = r.validate(); if (v.status === 'revealed') { audit(s, sel, d.code, v.msg); audit(s, sel, 'explain', v.explain); } }
    }
    /* groupes P3 et attributs */
    const nat = i => s0.tokens[i].nature, head = SU.findIndex(i => nat(i) === 'nom');
    for (let j = 0; j + 1 < SU.length; j++) if (nat(SU[j]) === 'adj' && j > head && head >= 0 && (nat(SU[j + 1]) === 'prep' || nat(SU[j + 1]) === 'prep+det')) fail('adjectif après le nom suivi d’un complément du nom', s0.text);
    if (/\b(maîtresses?|amie?s?) (?:de|du|des|d’)(?![a-zà-ÿ])/i.test(s0.text) || /\b(petite?s?|bonn?e?s?) amie?s?\b/i.test(s0.text)) fail('maîtresse/ami + complément du nom', s0.text);
    if (/\b(maîtresses?|amie?s?)\b/i.test(SU.map(i => s0.tokens[i].w).join(' ')) && SU.some(i => nat(i) === 'prep' || nat(i) === 'prep+det') && SU.findIndex(i => /^(maîtresses?|amie?s?)$/i.test(s0.tokens[i].w)) < SU.findIndex(i => nat(i) === 'prep' || nat(i) === 'prep+det')) fail('maîtresse/ami noyau d’un complément du nom', s0.text);
    if (/\b(bonnes? so(e|œ)urs?|bonnes? femmes?|grands? hommes?|(petit|grand)(e|s|es)? maîtres?)\b/i.test(s0.text)) fail('expression figée ou « petit/grand maître »', s0.text);
    { const h = SU.find(i => nat(i) === 'nom'); if (h !== undefined && /^maîtres?$/i.test(s0.tokens[h].w) && SU.some(i => nat(i) === 'prep' || nat(i) === 'prep+det')) fail('maître noyau d’un complément du nom', s0.text); }
    if (s0.vid === 'etre') C.forEach(g => { if (g.length === 1 && nat(g[0]) === 'adj' && /^fatigu/i.test(s0.tokens[g[0]].w)) fail('« fatigué » attribut après être', s0.text); });
  }
}
const keys = Object.keys(bad);
check('audit : ' + nSeen.sent + ' phrases, ' + nSeen.msg + ' messages/explications, ' + nSeen.q + ' questions « Qui est-ce qui … ? » : aucune anomalie', keys.length === 0 && nSeen.sent === 6000 && nSeen.q > 20000, keys.map(k => k + ' (' + bad[k].length + ') : ' + bad[k].slice(0, 2).join(' || ')).join('\n'));
for (const k of ['« ne » devant une voyelle (il faut « n’ »)', 'possessif d’une autre personne dans une question au singulier', 'expression figée ou « petit/grand maître »', 'maître noyau d’un complément du nom', 'ne … pas sans négation', 'mot soudé ou absent de la phrase (citation)', 'question vide (verbe seul)', 'question sans la négation de la phrase (ou négative sur une phrase affirmative)', 'verbe de la question pas à la 3ᵉ personne du singulier', 'adjectif après le nom suivi d’un complément du nom', 'maîtresse/ami noyau d’un complément du nom', '« fatigué » attribut après être', '« c’est le sujet » pour un morceau du sujet', 'attribut décrit comme « où, quand ou quoi »'])
  check('audit : ' + k + ' → 0', !bad[k], bad[k] && bad[k].length + ' : ' + bad[k][0]);

/* le détecteur voit bien les défauts : cas écrits à la main (contrôle que l'audit n'est pas aveugle) */
{
  const fx = (spec, target, extra) => { const toks = spec.split(' ').map((x, i) => { const [w, nature, role] = x.split('|'); return { id: i, w, glue: false, nature, role }; }); const ids = r => toks.filter(t => t.role === r).map(t => t.id), gs = {}; toks.filter(t => /^c/.test(t.role)).forEach(t => { (gs[t.role] = gs[t.role] || []).push(t.id); });
    return { fam: 'ana', p: 3, gab: 'fx', key: 'fx', tense: 'present', text: toks.map((t, i) => (i && !(t.glue) ? ' ' : '') + t.w).join('') + '.', target, tokens: toks.map(({ role, ...t }) => t), groups: { subj: ids('s'), verb: ids('v'), cplts: Object.values(gs) }, ...extra }; };
  const E = fx('Ton|det|s ami|nom|s est|verbe|v jeune|adj|c', 'subj', { vid: 'etre', qv: 'est' });
  check('question avec être : « Qui est-ce qui est jeune ? » (attribut au masculin singulier)', G.gramMsg(E, 'subj-other', [3]).includes('Qui est-ce qui est jeune ?') && !/Qui est-ce qui est \?/.test(G.gramMsg(E, 'subj-is-verb', [2])), G.gramMsg(E, 'subj-is-verb', [2]));
  const F = fx('Ta|det|s amie|nom|s est|verbe|v contente|adj|c', 'subj', { vid: 'etre', qv: 'est' });
  check('attribut féminin ramené au masculin dans la question : « Qui est-ce qui est content ? »', G.gramMsg(F, 'subj-is-verb', [2]).includes('Qui est-ce qui est content ?'), G.gramMsg(F, 'subj-is-verb', [2]));
  const A = fx('Les|det|s chats|nom|s ont|verbe|v un|det|c1 sac|nom|c1', 'subj', { vid: 'avoir', qv: 'a' });
  check('question avec avoir : « Qui est-ce qui a un sac ? »', G.gramMsg(A, 'subj-is-verb', [2]).includes('Qui est-ce qui a un sac ?'));
  const AL = fx('Tu|pron|s vas|verbe|v dans|prep|c1 la|det|c1 cour|nom|c1', 'subj', { vid: 'aller', qv: 'va' });
  check('question avec aller : « Qui est-ce qui va dans la cour ? »', G.gramMsg(AL, 'subj-is-verb', [1]).includes('Qui est-ce qui va dans la cour ?'));
  const N = fx('Une|det|s jolie|adj|s cousine|nom|s n’|adv|- a|verbe|v pas|adv|- rangé|verbe|v les|det|c1 paniers|nom|c1', 'subj', { vid: 'ranger', qv: 'a rangé' }); N.tokens[4].glue = true;
  check('question négative sur phrase négative : « Qui est-ce qui n’a pas rangé ? »', G.gramMsg(N, 'subj-is-cplt', [7]).includes('Qui est-ce qui n’a pas rangé ?'), G.gramMsg(N, 'subj-is-cplt', [7]));
  const FUSE = fx('Les|det|s amis|nom|s courageux|adj|s n’|adv|- entrent|verbe|v pas|adv|- dans|prep|c1 la|det|c1 salle|nom|c1', 'verb', {}); FUSE.tokens[4].glue = true;
  check('citation : « les amis courageux » + « entrent » = deux mots séparés (jamais « courageuxentrent »)', /« Les amis courageux entrent »/.test(G.gramMsg(FUSE, 'verb-other', [0, 1, 2, 4])) && /« n’ » fait partie de « ne … pas »/.test(G.gramMsg(FUSE, 'verb-tool-word', [3, 4])), G.gramMsg(FUSE, 'verb-other', [0, 1, 2, 4]));
  const NE = fx('Les|det|s frères|nom|s ne|adv|- sont|verbe|v pas|adv|- courageux|adj|c1', 'subj', { vid: 'etre', qv: 'est' });
  check('« Qui est-ce qui n’est pas courageux ? » (jamais « ne est ») ; « ne » reste « ne » devant une consonne', G.gramMsg(NE, 'subj-is-verb', [3]).includes('Qui est-ce qui n’est pas courageux ?') && !/ne est/.test(G.gramMsg(NE, 'subj-is-verb', [3])) && G.gramMsg(fx('Le|det|s chat|nom|s ne|adv|- dort|verbe|v pas|adv|-', 'subj', { vid: 'dormir', qv: 'dort' }), 'subj-is-verb', [3]).includes('Qui est-ce qui ne dort pas ?'));
  const LP = fx('Ils|pron|s ont|verbe|v leurs|det|c1 lapins|nom|c1', 'subj', { vid: 'avoir', qv: 'a' }), LI = fx('Ils|pron|s ont|verbe|v leur|det|c1 image|nom|c1', 'subj', { vid: 'avoir', qv: 'a' }), LT = fx('Ils|pron|s ont|verbe|v leur|det|c1 table|nom|c1', 'subj', { vid: 'avoir', qv: 'a' });
  check('possessif de la question à la 3ᵉ personne du singulier : « a ses lapins », « a son image », « a sa table »', G.gramMsg(LP, 'subj-is-verb', [1]).includes('Qui est-ce qui a ses lapins ?') && G.gramMsg(LI, 'subj-is-verb', [1]).includes('Qui est-ce qui a son image ?') && G.gramMsg(LT, 'subj-is-verb', [1]).includes('Qui est-ce qui a sa table ?'), G.gramMsg(LT, 'subj-is-verb', [1]));
  const aud = () => { for (const k of Object.keys(bad)) delete bad[k]; };
  aud(); audit(F, [2], 'subj-is-verb', 'Pose-toi la question : Qui est-ce qui est ? « Ta amie » est le verbe : non'); check('le détecteur repère une question vide et un verbe affirmé pour une phrase de contrôle', !!bad['question vide (verbe seul)'], J());
  aud(); audit(N, [7], 'subj-is-cplt', 'x « les » complète. Pose-toi la question : Qui est-ce qui a rangé ?'); check('le détecteur repère une question affirmative sur phrase négative', !!bad['question sans la négation de la phrase (ou négative sur une phrase affirmative)']);
  aud(); audit(F, [2], 'x', 'Pose : « courageuxentrent » ?'); check('le détecteur repère un mot soudé', !!bad['mot soudé ou absent de la phrase (citation)']);
  aud(); audit(F, [2], 'x', 'Qui est-ce qui ne est pas ? '); check('le détecteur repère « ne » devant une voyelle', !!bad['« ne » devant une voyelle (il faut « n’ »)']);
  aud(); audit(F, [2], 'x', 'Qui est-ce qui a leurs lapins ? '); check('le détecteur repère un possessif pluriel dans la question', !!bad['possessif d’une autre personne dans une question au singulier']);
  aud(); audit(F, [2], 'x', '« ne … pas » encadre ? '); check('le détecteur repère « ne … pas » sans négation', !!bad['ne … pas sans négation']);
  aud();
}
function J() { return ''; }
check('durée de l’audit < 40 s (' + Math.round((Date.now() - t0) / 1000) + ' s)', Date.now() - t0 < 40000);
done();
