/* Atelier de grammaire, lot 1, tâche 1 : le lexique gramlex.js (données pures) et son validateur.
   Tout est vérifié ICI par des règles écrites séparément du lexique (le lexique n'a aucune règle : tout y est écrit en toutes lettres) :
   - formes présentes, sans espace, sans doublon ; pluriels, féminins et conjugaisons recoupés avec des règles simples et des tables écrites à la main ;
   - aucun homographe nom/verbe (liste noire + comparaison automatique avec TOUTES les formes des verbes du lexique) ;
   - chaque thème a de quoi bâtir des phrases plausibles (≥ 8 noms, ≥ 4 verbes, ≥ 3 compléments ; chaque verbe a un sujet et un complément possibles dans ses thèmes) ;
   - gramlex.js est chargé par index.html (avant app.js) et mis en cache par sw.js. */
const { check, done } = require('./harness');
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..') + '/';
const exists = fs.existsSync(dir + 'gramlex.js');
check('gramlex.js existe', exists);
if (!exists) { done(); return; }
const src = fs.readFileSync(dir + 'gramlex.js', 'utf8');
const L = vm.runInNewContext(src + '\n;({ GRAM_NOUNS, GRAM_ADJ, GRAM_VERBS, GRAM_DET, GRAM_PRON, GRAM_CC, GRAM_THEMES, GRAM_CLASSES, GRAM_TENSES, GRAM_VOYELLE })', {});
const { GRAM_NOUNS: N, GRAM_ADJ: A, GRAM_VERBS: V, GRAM_DET: D, GRAM_PRON: P, GRAM_CC: CC, GRAM_THEMES: TH, GRAM_CLASSES: CL, GRAM_TENSES: TS, GRAM_VOYELLE: VOY } = L;
const OKW = /^[a-zàâäçéèêëîïôöùûüÿœæ]+(-[a-zàâäçéèêëîïôöùûüÿœæ]+)*$/;      /* un mot : lettres minuscules accentuées, traits d'union internes */
const str = x => typeof x === 'string' && x.length > 0 && OKW.test(x);
const deepFrozen = o => o === null || typeof o !== 'object' || (Object.isFrozen(o) && Object.values(o).every(deepFrozen));
const uniq = a => new Set(a).size === a.length;
const PERS = ['je', 'tu', 'il', 'nous', 'vous', 'ils'];

/* ---------- forme générale ---------- */
check('globaux gelés en profondeur', [N, A, V, D, P, CC, TH, CL, TS].every(deepFrozen));
check('thèmes : liste de 5 identifiants distincts (ecole, maison, animaux, sport, nature)', Array.isArray(TH) && TH.join() === 'ecole,maison,animaux,sport,nature');
check('classes : humain, animal, aliment, chose, meuble, lieu, jouet, ecrit, image, plante, arbre, meteo, astre', CL.join() === 'humain,animal,aliment,chose,meuble,lieu,jouet,ecrit,image,plante,arbre,meteo,astre');
check('temps : present, imparfait, futur, pc', TS.join() === 'present,imparfait,futur,pc');
check('taille : ≥ 120 noms, ≥ 25 adjectifs, ≥ 25 verbes', N.length >= 120 && A.length >= 25 && V.length >= 25, `${N.length}/${A.length}/${V.length}`);

/* ---------- noms ---------- */
check('noms : champs exacts {id, sg, pl, genre, classe, themes} (+ h seulement pour les h initiaux)', N.every(n => {
  const k = Object.keys(n).sort().join(); return k === 'classe,genre,id,pl,sg,themes' || k === 'classe,genre,h,id,pl,sg,themes'; }));
check('noms : sg et pl écrits (lettres, accents, traits d\'union), pl ≠ sg', N.every(n => str(n.sg) && str(n.pl) && n.pl !== n.sg && str(n.id)));
check('noms : id uniques, formes uniques (aucun mot n\'est deux noms)', uniq(N.map(n => n.id)) && uniq(N.flatMap(n => [n.sg, n.pl])));
check('noms : genre m|f, classe connue, thèmes connus et non vides', N.every(n => (n.genre === 'm' || n.genre === 'f') && CL.includes(n.classe) && Array.isArray(n.themes) && n.themes.length > 0 && uniq(n.themes) && n.themes.every(t => TH.includes(t))));
{ /* pluriels recoupés : règle simple + exceptions écrites ici */
  const EXC = { cheval: 'chevaux', animal: 'animaux', journal: 'journaux', travail: 'travaux', hibou: 'hiboux', 'cerf-volant': 'cerfs-volants', 'grand-père': 'grands-pères', 'grand-mère': 'grands-mères' };
  const exp = s => EXC[s] || (/eau$/.test(s) ? s + 'x' : s + 's');
  const bad = N.filter(n => n.pl !== exp(n.sg)).map(n => n.sg + '→' + n.pl);
  check('noms : pluriels conformes (-s, -x après -eau, exceptions cheval/animal/journal/travail/hibou/composés)', bad.length === 0, bad.join(' '));
  check('noms : les pluriels irréguliers exigés sont présents (chevaux, travaux, journaux, hiboux, bureaux, tableaux, œufs)', ['chevaux', 'travaux', 'journaux', 'hiboux', 'bureaux', 'tableaux', 'oiseaux'].every(p => N.some(n => n.pl === p)) && N.some(n => n.sg === 'œuf' && n.pl === 'œufs')); }
{ /* genre recoupé : liste des féminins écrite ici, tout le reste est masculin */
  const FEM = new Set(('maitresse ecoliere directrice fille amie voisine soeur cousine grand-mere femme joueuse nageuse coureuse championne spectatrice promeneuse fermiere bergere ' +
    'vache poule tortue fleur herbe feuille tulipe photo carte image peinture pluie lune etoile pomme soupe banane orange tarte salade carotte poire balle poupee voiture peluche ' +
    'lettre histoire lecon dictee phrase chanson trousse assiette lampe couverture raquette medaille table chaise armoire fenetre etagere horloge ' +
    'ecole cantine bibliotheque salle chambre piscine foret riviere montagne etable maison').split(' '));
  const wrong = N.filter(n => (n.genre === 'f') !== FEM.has(n.id)).map(n => n.id + ':' + n.genre);
  const unknown = [...FEM].filter(id => !N.some(n => n.id === id));
  check('noms : genre conforme à la liste des féminins relue séparément', wrong.length === 0 && unknown.length === 0, wrong.join(' ') + ' | manquants ' + unknown.join(' ')); }
{ /* h initial : drapeau obligatoire et exact ; voyelle initiale détectable */
  const HASP = ['hibou', 'hérisson', 'hamster', 'haricot'], HMUET = ['homme', 'herbe', 'histoire', 'horloge'];
  const hs = N.filter(n => /^h/i.test(n.sg));
  check('h initial : drapeau muet|aspiré sur tous les noms en h, et sur eux seuls', hs.every(n => n.h === 'muet' || n.h === 'aspire') && N.every(n => /^h/i.test(n.sg) || !('h' in n)));
  check('h initial : valeurs exactes (aspiré : hibou, hérisson, hamster, haricot ; muet : homme, herbe, histoire, horloge)', HASP.every(w => hs.find(n => n.sg === w)?.h === 'aspire') && HMUET.every(w => hs.find(n => n.sg === w)?.h === 'muet') && hs.length === 8, hs.map(n => n.sg + '=' + n.h).join(' '));
  const elid = N.filter(n => VOY.test(n.sg) || n.h === 'muet');
  check('élision : ≥ 10 noms qui élident (voyelle ou h muet), dont des deux genres et des humains', elid.length >= 10 && elid.some(n => n.genre === 'f') && elid.some(n => n.genre === 'm') && elid.some(n => n.classe === 'humain'), String(elid.length));
  check('GRAM_VOYELLE : voyelles accentuées et œ, pas le h', ['âne', 'école', 'étoile', 'île', 'oiseau', 'œuf', 'ami', 'usine', 'orage'].every(w => VOY.test(w)) && !VOY.test('homme') && !VOY.test('chat') && !VOY.test('hibou')); }
check('noms : chaque classe de nom est représentée (≥ 3 noms par classe)', CL.every(c => N.filter(n => n.classe === c).length >= 3), CL.map(c => c + N.filter(n => n.classe === c).length).join(' '));

/* ---------- adjectifs ---------- */
check('adjectifs : champs {id, ms, fs, mp, fp, pos, classes} (+ sauf : id de noms existants des classes de l\'adjectif)', A.every(a => { const k = Object.keys(a).sort().join(); return (k === 'classes,fp,fs,id,mp,ms,pos' || k === 'classes,fp,fs,id,mp,ms,pos,sauf') && (!a.sauf || a.sauf.every(id => N.some(n => n.id === id && a.classes.includes(n.classe)))); }));
check('adjectifs : quatre formes écrites, id uniques, formes ms uniques', A.every(a => ['ms', 'fs', 'mp', 'fp'].every(k => str(a[k]))) && uniq(A.map(a => a.id)) && uniq(A.map(a => a.ms)));
check('adjectifs : pos apres|avant, classes connues et non vides', A.every(a => (a.pos === 'apres' || a.pos === 'avant') && a.classes.length > 0 && uniq(a.classes) && a.classes.every(c => CL.includes(c))));
{ const bad = A.filter(a => !(/e$/.test(a.fs) && a.fp === a.fs + 's' && (a.mp === a.ms + 's' || (/[sx]$/.test(a.ms) && a.mp === a.ms)))).map(a => a.id);
  check('adjectifs : fs en -e, fp = fs + s, mp = ms + s (ou ms en -s/-x)', bad.length === 0, bad.join(' ')); }
check('adjectifs : pas de « beau », « nouveau », « vieux » (formes bel/nouvel/vieil non gérées) ; des adjectifs avant ET après', !A.some(a => /^(beau|bel|nouveau|nouvel|vieux|vieil)/.test(a.ms)) && A.filter(a => a.pos === 'avant').length >= 5 && A.filter(a => a.pos === 'apres').length >= 15 && ['grand', 'petit', 'joli', 'bon'].every(m => A.some(a => a.ms === m && a.pos === 'avant')));
check('adjectifs : couleurs et accords irréguliers présents (heureux/heureuse, gentil/gentille, blanc/blanche, neuf/neuve, léger/légère, doux/douce)', [['heureux', 'heureuse'], ['gentil', 'gentille'], ['blanc', 'blanche'], ['neuf', 'neuve'], ['léger', 'légère'], ['doux', 'douce'], ['sportif', 'sportive'], ['long', 'longue']].every(([m, f]) => A.some(a => a.ms === m && a.fs === f)));

/* ---------- verbes : forme ---------- */
check('verbes : champs {id, inf, groupe, aux, pp, forms, sujets, objets, transitif, themes, lieux} (+ attr, cc, eau, sujetsNon, objetsNon, objetsNonAnimal, ccNon en option)', V.every(v => { const ks = Object.keys(v); const base = 'aux,forms,groupe,id,inf,objets,pp,sujets,themes,transitif,lieux'.split(','); return base.every(k => ks.includes(k)) && ks.every(k => base.concat(['attr', 'cc', 'eau', 'sujetsNon', 'objetsNon', 'objetsNonAnimal', 'ccNon']).includes(k)); }));
const PREPS = ['dans', 'a', 'sur', 'sous', 'devant', 'derriere'];
check('verbes : lieux = prépositions connues non vides ; sujetsNon/objetsNon = id de noms existants de classe admise par le verbe ; ccNon = id de compléments existants', V.every(v => (v.lieux.length > 0 || v.attr === true) && uniq(v.lieux) && v.lieux.every(p => PREPS.includes(p)) &&
  (!v.sujetsNon || v.sujetsNon.every(id => N.some(n => n.id === id && v.sujets.includes(n.classe)))) && (!v.objetsNon || (v.objets && v.objetsNon.every(id => N.some(n => n.id === id && v.objets.includes(n.classe))))) && (!v.objetsNonAnimal || (v.objets && v.objetsNonAnimal.every(id => N.some(n => n.id === id && v.objets.includes(n.classe))))) && (!v.ccNon || v.ccNon.every(id => CC.some(c => c.id === id)))));
check('verbes : id et infinitif uniques ; groupe 1|2|3 ; aux avoir|etre', uniq(V.map(v => v.id)) && uniq(V.map(v => v.inf)) && V.every(v => [1, 2, 3].includes(v.groupe) && (v.aux === 'avoir' || v.aux === 'etre') && str(v.inf)));
check('verbes : 3 temps × 6 formes non vides (je, tu, il, nous, vous, ils), pp ms/fs/mp/fp', V.every(v => ['present', 'imparfait', 'futur'].every(t => Array.isArray(v.forms[t]) && v.forms[t].length === 6 && v.forms[t].every(str)) && Object.keys(v.forms).length === 3 && ['ms', 'fs', 'mp', 'fp'].every(k => str(v.pp[k]))));
check('verbes : être, avoir, aller, faire présents, thèmes [\'*\']', ['etre', 'avoir', 'aller', 'faire'].every(id => { const v = V.find(x => x.id === id); return v && v.themes.length === 1 && v.themes[0] === '*'; }) && V.filter(v => v.themes.includes('*')).length === 4);
check('verbes : thèmes connus (ou \'*\' seul), sujets/objets : classes connues', V.every(v => (v.themes.length === 1 && v.themes[0] === '*') || (v.themes.length > 0 && v.themes.every(t => TH.includes(t)))) && V.every(v => v.sujets.length > 0 && v.sujets.every(c => CL.includes(c)) && (v.objets === null || (v.objets.length > 0 && v.objets.every(c => CL.includes(c))))));
check('verbes : transitif ⇔ objets non nul ; être : attributif, intransitif', V.every(v => (v.transitif === true) === (v.objets !== null)) && V.find(v => v.id === 'etre').attr === true && V.find(v => v.id === 'etre').objets === null);
check('verbes : auxiliaire être exactement pour aller, tomber, arriver, entrer', V.filter(v => v.aux === 'etre').map(v => v.id).sort().join() === 'aller,arriver,entrer,tomber');
check('verbes : verbes de lieu (aller, arriver, entrer) exigent un complément de lieu (cc), nager seul dans l\'eau', ['aller', 'arriver', 'entrer'].every(id => V.find(v => v.id === id).cc === 'lieu') && V.find(v => v.id === 'nager').eau === 'seul');

/* ---------- verbes : conjugaisons recoupées ---------- */
const IRR = { /* tables écrites ici, indépendamment du lexique */
  etre: { pr: 'suis es est sommes êtes sont', im: 'étais étais était étions étiez étaient', fu: 'serai seras sera serons serez seront', pp: 'été été été été', g: 3 },
  avoir: { pr: 'ai as a avons avez ont', im: 'avais avais avait avions aviez avaient', fu: 'aurai auras aura aurons aurez auront', pp: 'eu eue eus eues', g: 3 },
  aller: { pr: 'vais vas va allons allez vont', im: 'allais allais allait allions alliez allaient', fu: 'irai iras ira irons irez iront', pp: 'allé allée allés allées', g: 3 },
  faire: { pr: 'fais fais fait faisons faites font', im: 'faisais faisais faisait faisions faisiez faisaient', fu: 'ferai feras fera ferons ferez feront', pp: 'fait faite faits faites', g: 3 },
  courir: { pr: 'cours cours court courons courez courent', im: 'courais courais courait courions couriez couraient', fu: 'courrai courras courra courrons courrez courront', pp: 'couru courue courus courues', g: 3 },
  ecrire: { pr: 'écris écris écrit écrivons écrivez écrivent', im: 'écrivais écrivais écrivait écrivions écriviez écrivaient', fu: 'écrirai écriras écrira écrirons écrirez écriront', pp: 'écrit écrite écrits écrites', g: 3 },
  lire: { pr: 'lis lis lit lisons lisez lisent', im: 'lisais lisais lisait lisions lisiez lisaient', fu: 'lirai liras lira lirons lirez liront', pp: 'lu lue lus lues', g: 3 },
  dormir: { pr: 'dors dors dort dormons dormez dorment', im: 'dormais dormais dormait dormions dormiez dormaient', fu: 'dormirai dormiras dormira dormirons dormirez dormiront', pp: 'dormi dormie dormis dormies', g: 3 }
};
const reg1 = inf => { /* règles du 1er groupe, avec les cas -ger, -cer, -yer */
  const st = inf.slice(0, -2), ger = /ger$/.test(inf), cer = /cer$/.test(inf), yer = /yer$/.test(inf);
  const E = ['e', 'es', 'e', 'ons', 'ez', 'ent'], I = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'], F = ['ai', 'as', 'a', 'ons', 'ez', 'ont'];
  const pr = E.map((e, i) => yer && [0, 1, 2, 5].includes(i) ? st.slice(0, -1) + 'i' + e : ger && i === 3 ? st + 'eons' : cer && i === 3 ? st.slice(0, -1) + 'çons' : st + e);
  const im = I.map((e, i) => ger && [0, 1, 2, 5].includes(i) ? st + 'e' + e : cer && [0, 1, 2, 5].includes(i) ? st.slice(0, -1) + 'ç' + e : st + e);
  const base = yer ? st.slice(0, -1) + 'ier' : inf;
  return { pr: pr.join(' '), im: im.join(' '), fu: F.map(e => base + e).join(' '), pp: ['é', 'ée', 'és', 'ées'].map(e => st + e).join(' '), g: 1 };
};
const reg2 = inf => { const st = inf.slice(0, -2); return { pr: ['is', 'is', 'it', 'issons', 'issez', 'issent'].map(e => st + e).join(' '), im: ['issais', 'issais', 'issait', 'issions', 'issiez', 'issaient'].map(e => st + e).join(' '),
  fu: ['ai', 'as', 'a', 'ons', 'ez', 'ont'].map(e => inf + e).join(' '), pp: ['i', 'ie', 'is', 'ies'].map(e => st + e).join(' '), g: 2 }; };
const GRP2 = ['finir', 'grandir', 'choisir'];
{ const bad = [];
  for (const v of V) {
    const key = v.inf.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), o = IRR[key] || (GRP2.includes(v.inf) ? reg2(v.inf) : /er$/.test(v.inf) ? reg1(v.inf) : null);
    if (!o) { bad.push(v.id + ': infinitif non couvert'); continue; }
    if (v.forms.present.join(' ') !== o.pr) bad.push(v.id + ' présent ' + v.forms.present.join(' '));
    if (v.forms.imparfait.join(' ') !== o.im) bad.push(v.id + ' imparfait ' + v.forms.imparfait.join(' '));
    if (v.forms.futur.join(' ') !== o.fu) bad.push(v.id + ' futur ' + v.forms.futur.join(' '));
    if ([v.pp.ms, v.pp.fs, v.pp.mp, v.pp.fp].join(' ') !== o.pp) bad.push(v.id + ' pp ' + Object.values(v.pp).join(' '));
    if (v.groupe !== o.g) bad.push(v.id + ' groupe ' + v.groupe);
  }
  check('verbes : présent, imparfait, futur, participes et groupe conformes aux règles et tables écrites séparément', bad.length === 0, bad.join(' | ')); }
check('verbes : -ger (mangeons, nageais), -cer (lançons, lançais), -yer (nettoie, nettoyions, nettoierai) présents et justes', (() => {
  const f = id => V.find(v => v.id === id)?.forms; const m = f('manger'), n = f('nager'), l = f('lancer'), y = f('nettoyer'); return !!(m && n && l && y) && m.present[3] === 'mangeons' && n.imparfait[0] === 'nageais' && n.imparfait[3] === 'nagions' && l.present[3] === 'lançons' && l.imparfait[2] === 'lançait' && l.imparfait[3] === 'lancions' && y.present[2] === 'nettoie' && y.present[3] === 'nettoyons' && y.imparfait[3] === 'nettoyions' && y.futur[0] === 'nettoierai'; })());

/* ---------- déterminants et pronoms ---------- */
const quad = o => o && ['ms', 'fs', 'mp', 'fp'].every(k => str(o[k]));
check('déterminants : def (le la les les), indef (un une des des), poss par personne (je tu il nous vous ils)', Object.keys(D).sort().join() === 'def,indef,poss' && quad(D.def) && quad(D.indef) &&
  [D.def.ms, D.def.fs, D.def.mp, D.def.fp].join() === 'le,la,les,les' && [D.indef.ms, D.indef.fs, D.indef.mp, D.indef.fp].join() === 'un,une,des,des');
check('déterminants possessifs : mon/ma/mes, ton/ta/tes, son/sa/ses, notre/nos, votre/vos, leur/leurs', Object.keys(D.poss).join() === PERS.join() && PERS.every(p => quad(D.poss[p])) &&
  [['je', 'mon', 'ma', 'mes', 'mes'], ['tu', 'ton', 'ta', 'tes', 'tes'], ['il', 'son', 'sa', 'ses', 'ses'], ['nous', 'notre', 'notre', 'nos', 'nos'], ['vous', 'votre', 'votre', 'vos', 'vos'], ['ils', 'leur', 'leur', 'leurs', 'leurs']]
    .every(([p, a, b, c, d]) => [D.poss[p].ms, D.poss[p].fs, D.poss[p].mp, D.poss[p].fp].join() === [a, b, c, d].join()));
check('pronoms sujets : je tu il elle nous vous ils elles, avec indice de forme (0..5) et genre (null pour je, tu, nous, vous)', P.length === 8 && P.map(p => p.w).join() === 'je,tu,il,elle,nous,vous,ils,elles' && P.every(p => Object.keys(p).sort().join() === 'genre,id,idx,w' && p.id === p.w) &&
  P.map(p => p.idx).join() === '0,1,2,2,3,4,5,5' && P.map(p => String(p.genre)).join() === 'null,null,m,f,null,null,m,f');

/* ---------- compléments circonstanciels ---------- */
check('compléments : champs {id, w, kind, themes, prep (lieu) | tps (temps), eau?}, id uniques, kind lieu|temps', CC.every(c => ['id', 'w', 'kind', 'themes'].every(k => k in c) && Object.keys(c).every(k => ['id', 'w', 'kind', 'themes', 'prep', 'tps', 'eau'].includes(k)) && typeof c.id === 'string' && typeof c.w === 'string' && c.w.trim() === c.w && !/\s{2}/.test(c.w) && (c.kind === 'lieu' || c.kind === 'temps') && (c.kind === 'lieu' ? PREPS.includes(c.prep) : !('prep' in c))) && uniq(CC.map(c => c.id)) && uniq(CC.map(c => c.w)));
check('compléments : la préposition de chaque lieu correspond à son premier mot (dans, à/au→a, sur, sous, devant, derrière)', CC.filter(c => c.kind === 'lieu').every(c => ({ dans: /^dans /, a: /^(à|au) /, sur: /^sur /, sous: /^sous /, devant: /^devant /, derriere: /^derrière /})[c.prep].test(c.w)));
check('compléments : thèmes connus ; les temps ont tps (sous-ensemble de present/imparfait/futur/pc), pas les lieux', CC.every(c => c.themes.length > 0 && c.themes.every(t => TH.includes(t)) && (c.kind === 'temps' ? Array.isArray(c.tps) && c.tps.length > 0 && c.tps.every(t => TS.includes(t)) : !('tps' in c))));
check('compléments : chaque temps verbal (present, imparfait, futur) a au moins un complément de temps par thème', TH.every(t => ['present', 'imparfait', 'futur'].every(tp => CC.some(c => c.kind === 'temps' && c.themes.includes(t) && c.tps.includes(tp)))));
check('compléments : blocs de mots complets (« dans la cour », « le matin »), élisions écrites (à l\'école), apostrophe droite \'', CC.every(c => /^[a-zàâäçéèêëîïôöùûüÿœæ' -]+$/.test(c.w) && !/ '|' /.test(c.w)) && CC.some(c => c.w === 'à l\'école') && CC.some(c => c.w === 'dans la cour') && CC.some(c => c.w === 'le matin') && CC.some(c => c.w === 'au stade'));
check('compléments : lieux d\'eau marqués (piscine, rivière, lac)', CC.filter(c => c.eau === true).length >= 3 && CC.filter(c => c.eau === true).every(c => c.kind === 'lieu' && /piscine|rivière|lac/.test(c.w)));

/* ---------- thèmes : de quoi bâtir ---------- */
for (const t of TH) {
  const ns = N.filter(n => n.themes.includes(t)), vs = V.filter(v => v.themes.includes(t)), vstar = V.filter(v => v.themes.includes('*')), cs = CC.filter(c => c.themes.includes(t));
  check(`thème ${t} : ≥ 8 noms, ≥ 4 verbes (les verbes '*' comptent), ≥ 4 verbes propres au thème, ≥ 3 compléments dont ≥ 2 lieux`, ns.length >= 8 && vs.length + vstar.length >= 4 && vs.length >= 4 && cs.length >= 3 && cs.filter(c => c.kind === 'lieu').length >= 2, `${ns.length} noms, ${vs.length}+${vstar.length} verbes, ${cs.length} CC`);
  check(`thème ${t} : des humains, des deux genres, parmi les noms`, ns.some(n => n.classe === 'humain' && n.genre === 'm') && ns.some(n => n.classe === 'humain' && n.genre === 'f'));
  const miss = [];
  for (const v of vs) {
    if (!ns.some(n => v.sujets.includes(n.classe))) miss.push(v.id + ': aucun sujet');
    if (v.transitif && !ns.some(n => v.objets.includes(n.classe))) miss.push(v.id + ': aucun objet');
    if (v.cc === 'lieu' && !cs.some(c => c.kind === 'lieu')) miss.push(v.id + ': aucun lieu');
    if (v.eau === 'seul' && !cs.some(c => c.eau)) miss.push(v.id + ': aucun lieu d\'eau');
  }
  check(`thème ${t} : chaque verbe du thème a un sujet et, s'il est transitif, un objet plausibles dans le thème`, miss.length === 0, miss.join(' | '));
  check(`thème ${t} : au moins 3 verbes du thème acceptent un sujet humain`, vs.filter(v => v.sujets.includes('humain')).length >= 3);
}
check('verbes : chaque classe de sujet et d\'objet citée existe parmi les noms', V.every(v => v.sujets.concat(v.objets || []).every(c => N.some(n => n.classe === c))));
check('adjectifs : chaque adjectif a au moins un nom de sa classe, et il y en a pour chaque classe de nom courante', A.every(a => a.classes.some(c => N.some(n => n.classe === c))) && ['humain', 'animal', 'chose', 'meuble', 'jouet', 'lieu'].every(c => A.filter(a => a.classes.includes(c)).length >= 4));

/* ---------- homographes ---------- */
{ const BLACK = ['ferme', 'fermes', 'porte', 'portes', 'couvent', 'couvents', 'garde', 'gardes', 'marche', 'marches', 'danse', 'danses', 'joue', 'joues', 'chante', 'chantes', 'cours', 'court', 'courts', 'lit', 'lits', 'élève', 'élèves', 'souris', 'nage', 'nages', 'cuisine', 'classe', 'classes', 'neige', 'équipe', 'branche', 'coupe', 'pêche', 'pousse', 'sort', 'vol', 'tour', 'poste', 'signe', 'compte', 'conte', 'bois', 'voile', 'cadre', 'règle', 'colle', 'trace', 'saute', 'lance', 'arrive', 'entre', 'tombe', 'écoute', 'range', 'lave', 'dort', 'brille', 'cherche', 'trouve', 'dessine', 'prépare'];
  const nounForms = N.flatMap(n => [n.sg, n.pl]);
  check('liste noire : aucun nom du lexique n\'est un homographe interdit (ferme, porte, couvent, garde, marche, danse, joue, chante, cours, court, lit, élève…)', nounForms.every(w => !BLACK.includes(w)), nounForms.filter(w => BLACK.includes(w)).join(' '));
  const verbForms = new Set(V.flatMap(v => [v.inf, ...v.forms.present, ...v.forms.imparfait, ...v.forms.futur, v.pp.ms, v.pp.fs, v.pp.mp, v.pp.fp]));
  const clash = nounForms.filter(w => verbForms.has(w));
  check('homographes : aucune forme de nom (sg, pl) n\'est une forme de verbe du lexique (infinitif, 3 temps × 6, participes)', clash.length === 0, clash.join(' '));
  const adjForms = A.flatMap(a => [a.ms, a.fs, a.mp, a.fp]), aclash = adjForms.filter(w => verbForms.has(w));
  check('homographes : aucune forme d\'adjectif n\'est une forme de verbe du lexique', aclash.length === 0, aclash.join(' '));
  const small = new Set([...Object.values(D.def), ...Object.values(D.indef), ...Object.values(D.poss).flatMap(o => Object.values(o)), ...P.map(p => p.w)]);
  const sclash = nounForms.concat(adjForms).filter(w => small.has(w)), vclash = [...verbForms].filter(w => small.has(w));
  check('homographes : aucun nom/adjectif/verbe ne s\'écrit comme un déterminant ou un pronom sujet du lexique', sclash.length === 0 && vclash.length === 0, sclash.concat(vclash).join(' '));
  /* dérogations nommées : homographes d'un verbe courant HORS lexique, acceptés (voir l'en-tête de gramlex.js) ; toute autre forme de la liste est refusée, noms, adjectifs et mots des compléments compris */
  const EXC = { noms: ['livre', 'livres', 'table', 'tables', 'chambre', 'chambres', 'trousse', 'trousses'], adjectifs: ['calme', 'calmes', 'poli', 'polie', 'polis', 'polies', 'propre', 'propres', 'fatigué', 'fatiguée', 'fatigués', 'fatiguées'] };
  const VHOM = BLACK.concat(['livre', 'livres', 'gomme', 'gommes', 'table', 'tables', 'chambre', 'chambres', 'trousse', 'trousses', 'calme', 'calmes', 'poli', 'polie', 'polis', 'polies', 'propre', 'propres', 'fatigué', 'fatiguée', 'fatigués', 'fatiguées',
    'cuisine', 'tire', 'colle', 'pose', 'pense', 'change', 'passe', 'reste', 'monte', 'tourne', 'visite', 'rêve', 'décore', 'peint', 'plie', 'brosse', 'frotte', 'essuie', 'range', 'mélange', 'pèse', 'mesure', 'compare', 'dicte', 'copie', 'souligne', 'efface']);
  const nomsBad = nounForms.filter(w => VHOM.includes(w) && !EXC.noms.includes(w)), adjBad = adjForms.filter(w => VHOM.includes(w) && !EXC.adjectifs.includes(w)), ccTok = CC.flatMap(c => c.w.split(/[ ']/)).filter(w => VHOM.includes(w) && !EXC.noms.includes(w));
  check('homographes de verbes courants hors lexique : aucun nom, adjectif ni mot de complément, hors dérogations nommées (noms : livre, table, chambre, trousse ; adjectifs : calme, poli, propre, fatigué)', nomsBad.length === 0 && adjBad.length === 0 && ccTok.length === 0, [...nomsBad, ...adjBad, ...ccTok].join(' '));
  check('dérogations : celles qui sont nommées sont bien les seules présentes dans le lexique', EXC.noms.filter(w => nounForms.includes(w)).length === 8 && nounForms.filter(w => VHOM.includes(w)).every(w => EXC.noms.includes(w)) && adjForms.filter(w => VHOM.includes(w)).every(w => EXC.adjectifs.includes(w)));
  const toks = CC.flatMap(c => c.w.split(/[ ']/)), tclash = toks.filter(w => verbForms.has(w) || BLACK.includes(w));
  check('compléments : aucun mot des blocs de lieu/temps n\'est une forme de verbe du lexique ni un homographe interdit', tclash.length === 0, [...new Set(tclash)].join(' ')); }
/* ---------- plausibilité : toutes les combinaisons permises par les données (sujet × verbe × objet × complément) ---------- */
{ const byId = id => N.find(n => n.id === id), ccById = id => CC.find(c => c.id === id);
  const JOUR = ['matin', 'midi', 'ce-matin'], SOIR = ['soir', 'ce-soir', 'hier-soir'];
  const GROS = ['cheval', 'vache', 'loup', 'éléphant', 'âne', 'mouton', 'cochon', 'renard', 'tortue'].map(x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
  const PLANT_LIEU = ['jardin', 'pre', 'champ', 'herbe', 'foret', 'montagne'];
  const PAS_LAVABLE = ['cahier', 'stylo', 'crayon', 'ordinateur', 'lampe', 'sifflet', 'medaille', 'filet', 'classeur', 'raquette'];
  const PAS_ECOUTE = ['livre', 'lettre', 'exercice', 'probleme', 'phrase', 'mot', 'travail', 'journal', 'dictionnaire'];
  const PAS_PORT = ['histoire', 'lecon', 'dictee', 'poeme', 'phrase', 'mot', 'travail', 'chanson', 'texte', 'exercice', 'probleme'];
  /* table indépendante des combinaisons interdites : [nom, (verbe, thème, sujet, objet, complément) → vrai si la phrase est absurde] */
  const FORBID = [
    ['être + un complément de lieu (« la maison est sous la table »)', (v, t, s, o, c) => v.id === 'etre' && c && c.kind === 'lieu'],
    ['grandir : arbre, buisson, fleur, plante (ils poussent)', (v, t, s) => v.id === 'grandir' && ['arbre', 'plante', 'meteo', 'astre'].includes(s.classe)],
    ['tomber : un arbre ou un buisson (« l\'arbre tombe sur le canapé »)', (v, t, s) => v.id === 'tomber' && s.classe === 'arbre'],
    ['manger : un animal avec chocolat, raisin, orange, haricot, tarte, gâteau, biscuit, soupe', (v, t, s, o) => v.id === 'manger' && s.classe === 'animal' && o && ['chocolat', 'raisin', 'orange', 'haricot', 'tarte', 'gateau', 'biscuit', 'soupe'].includes(o.id)],
    ['avoir : un éléphant, une vache, un loup, un cheval, un cochon, un renard, un hibou… (animaux non domestiques ou de ferme)', (v, t, s, o) => v.id === 'avoir' && o && o.classe === 'animal' && ['elephant', 'vache', 'loup', 'cheval', 'cochon', 'renard', 'hibou', 'herisson', 'ecureuil', 'ane', 'mouton', 'coq', 'canard'].includes(o.id)],
    ['lancer, porter ou ramasser : un train, une voiture (jouets trop gros) ; lancer un bateau ; porter/ramasser un vélo', (v, t, s, o) => ['lancer', 'porter', 'ramasser'].includes(v.id) && o && (['train', 'voiture'].includes(o.id) || v.id === 'lancer' && o.id === 'bateau' || v.id !== 'lancer' && o.id === 'velo')],
    ['entrer + autre chose que dans/à/au', (v, t, s, o, c) => v.id === 'entrer' && c && c.kind === 'lieu' && !['dans', 'a'].includes(c.prep)],
    ['entrer/arriver dans un lieu d\'eau', (v, t, s, o, c) => ['entrer', 'arriver'].includes(v.id) && c && c.eau],
    ['pousser hors du thème nature', (v, t) => v.id === 'pousser' && t !== 'nature'],
    ['pousser ailleurs que dans un lieu de plantes', (v, t, s, o, c) => v.id === 'pousser' && c && c.kind === 'lieu' && !PLANT_LIEU.includes(c.id)],
    ['pousser en hiver, le matin, le soir, à midi…', (v, t, s, o, c) => v.id === 'pousser' && c && c.kind === 'temps' && ['hiver', 'matin', 'soir', 'midi', 'ce-matin', 'ce-soir', 'hier-soir', 'mercredi', 'samedi', 'recre', 'repas'].includes(c.id)],
    ['briller : lune/étoile le jour', (v, t, s, o, c) => v.id === 'briller' && ['lune', 'etoile'].includes(s.id) && c && JOUR.includes(c.id)],
    ['briller : soleil le soir', (v, t, s, o, c) => v.id === 'briller' && s.id === 'soleil' && c && SOIR.includes(c.id)],
    ['briller : complément de temps non astronomique (hiver, mercredi, tous les jours…)', (v, t, s, o, c) => v.id === 'briller' && c && c.kind === 'temps' && !['hier', 'aujourdhui', 'maintenant', 'demain', 'bientot'].includes(c.id)],
    ['ramasser un arbre, un buisson, de l\'herbe, un plat cuisiné', (v, t, s, o) => v.id === 'ramasser' && o && (o.classe === 'arbre' || ['herbe', 'gateau', 'pain', 'fromage', 'soupe', 'tarte', 'biscuit', 'chocolat', 'haricot', 'salade', 'oeuf', 'banane', 'ordinateur', 'rideau'].includes(o.id))],
    ['écrire ou lire un dessin, une image, une photo', (v, t, s, o) => ['ecrire', 'lire'].includes(v.id) && o && o.classe === 'image'],
    ['écrire un dictionnaire', (v, t, s, o) => v.id === 'ecrire' && o && o.id === 'dictionnaire'],
    ['écouter un livre, un exercice, un mot, un journal, un dictionnaire…', (v, t, s, o) => v.id === 'ecouter' && o && PAS_ECOUTE.includes(o.id)],
    ['laver un cahier, un stylo, un ordinateur, une lampe…', (v, t, s, o) => v.id === 'laver' && o && PAS_LAVABLE.includes(o.id)],
    ['laver ou nettoyer : aliment, forêt, lac…', (v, t, s, o) => ['laver', 'nettoyer'].includes(v.id) && o && (o.classe === 'aliment' || ['foret', 'montagne', 'lac', 'riviere', 'champ', 'pre'].includes(o.id))],
    ['attraper un gros animal (cheval, vache, loup, éléphant…)', (v, t, s, o) => v.id === 'attraper' && o && GROS.includes(o.id)],
    ['attraper : sujet vache, mouton, cochon, âne, éléphant, cheval, tortue, poule', (v, t, s) => v.id === 'attraper' && ['vache', 'mouton', 'cochon', 'ane', 'elephant', 'cheval', 'tortue', 'poule', 'coq', 'canard', 'lapin', 'hamster', 'herisson', 'oiseau', 'ecureuil'].includes(s.id)],
    ['manger une graine, du foin (graine/foin ne sont plus des aliments du lexique)', (v, t, s, o) => v.id === 'manger' && o && ['graine', 'foin'].includes(o.id)],
    ['chanter : animal autre que oiseau ou coq', (v, t, s) => v.id === 'chanter' && s.classe === 'animal' && !['oiseau', 'coq'].includes(s.id)],
    ['courir ou sauter : tortue ; sauter : éléphant', (v, t, s) => ['courir', 'sauter'].includes(v.id) && s.id === 'tortue' || v.id === 'sauter' && s.id === 'elephant'],
    ['nager hors d\'un lieu d\'eau, et lieu d\'eau avec un verbe qui ne nage pas', (v, t, s, o, c) => c && c.kind === 'lieu' && (v.id === 'nager' ? !c.eau : c.eau && !['aller', 'regarder', 'jouer', 'etre'].includes(v.id) && v.eau !== 'ok')],
    ['porter : arbre, plante, ou écrit non portable (mot, leçon, phrase…)', (v, t, s, o) => v.id === 'porter' && o && (o.classe === 'arbre' || o.classe === 'plante' || PAS_PORT.includes(o.id))],
    ['ranger : écrit non rangeable (mot, leçon, phrase…)', (v, t, s, o) => v.id === 'ranger' && o && PAS_PORT.includes(o.id)],
    ['lancer autre chose qu\'un jouet', (v, t, s, o) => v.id === 'lancer' && o && o.classe !== 'jouet'],
    ['manger autre chose qu\'un aliment', (v, t, s, o) => v.id === 'manger' && o && o.classe !== 'aliment'],
    ['tomber : herbe', (v, t, s) => v.id === 'tomber' && ['herbe', 'buisson'].includes(s.id)],
    ['avoir : écrit non possédable (phrase, mot, leçon…)', (v, t, s, o) => ['avoir'].includes(v.id) && o && PAS_PORT.includes(o.id)],
    ['entrer/arriver/travailler/grandir/nager/chanter avec « sous » ou « derrière »', (v, t, s, o, c) => ['entrer', 'arriver', 'travailler', 'grandir', 'nager', 'chanter'].includes(v.id) && c && c.kind === 'lieu' && ['sous', 'derriere'].includes(c.prep)],
    ['lieu dans la salle/école avec un animal de ferme (vache, cochon, âne, mouton, éléphant, cheval) pour entrer/arriver', (v, t, s, o, c) => ['entrer', 'arriver'].includes(v.id) && c && c.kind === 'lieu' && ['vache', 'cochon', 'ane', 'mouton', 'elephant', 'cheval'].includes(s.id) && ['salle', 'biblio', 'cantine', 'ecole', 'gymnase', 'chambre', 'salon'].includes(c.id)]
  ];
  let combos = 0; const hits = {}, noAdm = [], starLow = [];
  for (const v of V) {
    const ths = v.themes[0] === '*' ? TH : v.themes;
    for (const t of ths) {
      const ns = N.filter(n => n.themes.includes(t)), S = ns.filter(n => v.sujets.includes(n.classe) && !(v.sujetsNon || []).includes(n.id));
      const O = v.transitif ? ns.filter(n => v.objets.includes(n.classe) && !(v.objetsNon || []).includes(n.id)) : [null];
      const cs = CC.filter(c => c.themes.includes(t) && !(v.ccNon || []).includes(c.id) && (c.kind === 'temps' || (v.lieux.includes(c.prep) && (c.eau ? v.eau === 'seul' || v.eau === 'ok' : v.eau !== 'seul'))));
      if (S.length < 3) noAdm.push(`${v.id}/${t}: ${S.length} sujets`);
      if (v.transitif && O.length < 3) { if (v.themes[0] === '*') starLow.push(`${v.id}/${t}`); else noAdm.push(`${v.id}/${t}: ${O.length} objets`); }
      if (v.cc === 'lieu' && cs.filter(c => c.kind === 'lieu').length < 2) noAdm.push(`${v.id}/${t}: lieux`);
      if (v.eau === 'seul' && !cs.some(c => c.eau)) noAdm.push(`${v.id}/${t}: eau`);
      for (const s of S) for (const o of O) { if (o && s.classe === 'animal' && (v.objetsNonAnimal || []).includes(o.id)) continue; for (const c of [null, ...cs]) {
        combos++;
        for (const [nom, f] of FORBID) if (f(v, t, s, o, c)) (hits[nom] = hits[nom] || []).push(`${s.id} ${v.id} ${o ? o.id : ''} ${c ? c.id : ''} [${t}]`);
      } }
    }
  }
  check(`plausibilité : ${combos} combinaisons (sujet × verbe × objet × complément) énumérées ; aucune ne tombe dans la table indépendante des phrases absurdes (${FORBID.length} règles)`, Object.keys(hits).length === 0, Object.entries(hits).map(([k, a]) => k + ' → ' + a.slice(0, 3).join(' ; ')).join(' || '));
  check('plausibilité : les verbes \'*\' transitifs (avoir, faire) ont ≥ 3 objets admissibles dans au moins 3 thèmes', ['avoir', 'faire'].every(id => TH.length - starLow.filter(x => x.startsWith(id + '/')).length >= 3), starLow.join(' '));
  check('plausibilité : chaque verbe garde ≥ 3 sujets admissibles et, s\'il est transitif, ≥ 3 objets admissibles dans chacun de ses thèmes (≥ 2 lieux pour aller/arriver/entrer, un lieu d\'eau pour nager)', noAdm.length === 0, noAdm.join(' | '));
  check('plausibilité : la table interdite détecte vraiment (contrôle : elle rejette « entre sur le canapé », « la lune brille le matin », « écrit un dessin », « lave le cahier », « le chat attrape l\'éléphant »)', (() => {
    const hit = (vid, sid, oid, cid, t) => FORBID.some(([, f]) => f(V.find(v => v.id === vid), t, byId(sid), oid ? byId(oid) : null, cid ? ccById(cid) : null));
    return hit('entrer', 'garcon', null, 'canape', 'maison') && hit('briller', 'lune', null, 'matin', 'nature') && hit('ecrire', 'fille', 'dessin', null, 'ecole') && hit('laver', 'fille', 'cahier', null, 'maison') && hit('attraper', 'chat', 'elephant', null, 'animaux') && !hit('entrer', 'garcon', null, 'salon', 'maison'); })());
  const ADJNO = [['fort', n => n.classe === 'meteo'], ['violent', n => n.id === 'brouillard' || n.classe !== 'meteo'], ['doux', n => n.id === 'orage'], ['froid', n => n.id === 'orage'], ...['grand', 'petit', 'jeune'].map(a => [a, n => /^grand-/.test(n.sg)])];
  const adjBadComb = []; let adjCombos = 0;
  for (const a of A) for (const n of N) if (a.classes.includes(n.classe) && !(a.sauf || []).includes(n.id)) { adjCombos++; for (const [ms, f] of ADJNO) if (a.ms === ms && f(n)) adjBadComb.push(ms + '+' + n.id); }
  check(`adjectifs : ${adjCombos} combinaisons adjectif × nom ; ni « orage fort », « brouillard violent », « orage doux/froid », « grand/petit/jeune grand-père » ; « violent » ne qualifie que la météo`, adjBadComb.length === 0, adjBadComb.join(' '));
}

/* ---------- branchement ---------- */
{ const html = fs.readFileSync(dir + 'index.html', 'utf8'), sw = fs.readFileSync(dir + 'sw.js', 'utf8'), harness = fs.readFileSync(dir + 'tests/harness.js', 'utf8'), t3 = fs.readFileSync(dir + 'tests/t3.js', 'utf8');
  check('index.html : gramlex.js chargé après convscreen.js et avant app.js', html.indexOf('src="gramlex.js"') > html.indexOf('src="convscreen.js"') && html.indexOf('src="gramlex.js"') < html.indexOf('src="app.js"'));
  check('sw.js : ASSETS contient gramlex.js après convscreen.js, avant app.js', sw.indexOf("'gramlex.js'") > sw.indexOf("'convscreen.js'") && sw.indexOf("'gramlex.js'") < sw.indexOf("'app.js'"));
  check('harness.js et t3.js déclarent gramlex.js', /'convscreen\.js', 'gramlex\.js', ('gram\.js', )?('gramscreen\.js', )?'app\.js'/.test(harness) && /convscreen\.js,gramlex\.js,(gram\.js,)?(gramscreen\.js,)?app\.js/.test(t3));
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check('gramlex.js : données pures (ni DOM, ni stockage, ni aléa, ni fonction de conjugaison)', !/\b(document|window|localStorage|sessionStorage|navigator|Math\.random|db)\b/.test(code), '');
  check('version inchangée (3.47) : core.js ligne 4 et sw.js ligne 1', /^const APP_VERSION = '3\.47'/.test(fs.readFileSync(dir + 'core.js', 'utf8').split('\n')[3]) && /^const VERSION = '3\.47'/.test(sw.split('\n')[0])); }
done();
