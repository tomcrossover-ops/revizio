/* Lot 2, tâche 1 : boutons « 3D ». jsdom ne calcule pas les ombres : on lit le CSS en texte. */
const fs = require('fs');
const { check, done } = require('./harness');
const css = fs.readFileSync(require('path').join(__dirname, '..', 'styles.css'), 'utf8');
const START = '/* ---------- Jeu : boutons « 3D »';
const i0 = css.indexOf(START);
const rest = i0 < 0 ? '' : css.slice(i0 + START.length);
const i1 = rest.indexOf('/* fin bloc 3D */');
const block = i0 < 0 ? '' : START + (i1 < 0 ? rest : rest.slice(0, i1));
const rules = []; // [sélecteur, corps, contexte@media]
(function parse(src, ctx) { const re = /([^{}]+)\{([^{}]*)\}|([^{}]+)\{/g; let m, depth = 0;
  // analyse minimale : on repère les @media et on lit les règles imbriquées
  let s = src, pos = 0;
  while (pos < s.length) {
    const o = s.indexOf('{', pos); if (o < 0) break;
    const head = s.slice(pos, o).replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (head.startsWith('@media')) { let d = 1, k = o + 1; while (k < s.length && d) { if (s[k] === '{') d++; else if (s[k] === '}') d--; k++; } parse(s.slice(o + 1, k - 1), head); pos = k; }
    else { const c = s.indexOf('}', o); rules.push([head, s.slice(o + 1, c), ctx]); pos = c + 1; }
  }
})(block, '');

check('boutons 3D : bloc « jeu » présent et terminé par /* fin bloc 3D */', i0 >= 0 && i1 >= 0 && rules.length > 0);
check('boutons 3D : --btn-depth défini (4px) et --btn-shade défini', /--btn-depth:\s*4px/.test(block) && /--btn-shade:\s*color-mix\(/.test(block));
check('boutons 3D : les boutons primaires ont le socle 0 var(--btn-depth) 0 var(--btn-shade)', /0 var\(--btn-depth\) 0 var\(--btn-shade\)/.test(block));
const nopref = '@media (prefers-reduced-motion: no-preference)';
const moving = rules.filter(r => /translate/.test(r[1]));
check('boutons 3D : l\'appui (translateY) existe', moving.some(r => /translateY\(var\(--btn-depth\)\)/.test(r[1]) && /:active/.test(r[0])));
check('boutons 3D : l\'appui n\'est déplacé que sous prefers-reduced-motion: no-preference', moving.length > 0 && moving.every(r => r[2] === nopref), JSON.stringify(moving.map(r => [r[0], r[2]])));
check('boutons 3D : aucun déplacement (translate) d\'appui hors no-preference dans tout le CSS des boutons', !/button:active[^{]*\{[^}]*translate/.test(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, '').replace(/@media \(prefers-reduced-motion: no-preference\) \{[^{}]*\{[^}]*\}[^}]*\}/g, '')));
check('boutons 3D : aucune couleur en dur dans le bloc jeu', !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(block), (block.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/) || [])[0]);
const rel = rules.filter(r => /box-shadow:\s*var\(--btn-lift\)/.test(r[1]) || /0 var\(--btn-depth\) 0 var\(--btn-shade\)/.test(r[1]) && /box-shadow/.test(r[1]));
check('boutons 3D : ghost, danger et :disabled sans socle', rel.length > 0 && rel.every(r => /:not\([^)]*\.ghost/.test(r[0]) && /\.danger/.test(r[0]) && /:disabled/.test(r[0])) && rules.some(r => r[0].trim() === 'button:disabled' && /--btn-depth:\s*0/.test(r[1])), rel.map(r => r[0]).join(' | '));
check('boutons 3D : .choice, boutons de défilement (.act .arow2 .av .tg .say .tile) exclus du socle', rel.every(r => ['.choice', '.act', '.arow2', '.av', '.tg', '.say', '.tile'].every(c => r[0].includes(c))));
for (const th of ['systeme', 'parchemin', 'anime']) {
  const rr = rules.filter(r => r[0].includes('html[data-theme="' + th + '"]') && /button/.test(r[0]) && /--btn-lift/.test(r[1]));
  check('boutons 3D : thème ' + th + ' a une règle qui combine son relief avec le socle (pas de double ombre)', rr.length > 0 && rr.every(r => /--btn-lift:\s*[^;]*var\(--btn-shade\)|--btn-lift:\s*[^;]*var\(--btn-depth\)/.test(r[1])), rr.map(r => r[1]).join(' | '));
}
check('boutons 3D : thème anime : l\'appui d\'origine n\'est plus déplacé hors no-preference', !/html\[data-theme="anime"\] button:active[^{]*\{[^}]*translate/.test(css.replace(/@media \(prefers-reduced-motion: no-preference\)[^{]*\{[\s\S]*?\n\}/g, '')));
check('boutons 3D : aucun margin modifié à l\'appui (pas de décalage de mise en page)', !rules.some(r => /:active/.test(r[0]) && /margin|top:|padding/.test(r[1])));
check('boutons 3D : le bloc est avant les règles prefers-reduced-motion: reduce globales', i0 >= 0 && i0 < css.indexOf('@media (prefers-reduced-motion: reduce)'));
const all = [];
(function walk(src, ctx) { let pos = 0; while (pos < src.length) { const o = src.indexOf('{', pos); if (o < 0) break;
  const head = src.slice(pos, o).replace(/\/\*[\s\S]*?\*\//g, '').trim(); let d = 1, k = o + 1; while (k < src.length && d) { if (src[k] === '{') d++; else if (src[k] === '}') d--; k++; }
  if (head.startsWith('@')) walk(src.slice(o + 1, k - 1), head); else all.push([head, src.slice(o + 1, k - 1), ctx]); pos = k; } })(css, '');
const mv = all.filter(r => /:active/.test(r[0]) && /transform:\s*[^;]*translate/.test(r[1]));
check('boutons 3D : TOUT :active avec transform du CSS est sous no-preference', mv.length > 0 && mv.every(r => r[2] === nopref), JSON.stringify(mv.filter(r => r[2] !== nopref).map(r => r[0])));
const shadeRules = all.filter(r => /--btn-shade:/.test(r[1]) && /\.rate/.test(r[0]) && !/data-theme/.test(r[0]));
const animeRate = all.filter(r => /data-theme="anime"/.test(r[0]) && /button\.rate/.test(r[0]) && /--btn-shade:\s*var\(--ink\)/.test(r[1]));
const spec = sel => { const ids = (sel.match(/#[\w-]+/g) || []).length, cl = (sel.match(/\.[\w-]+|\[[^\]]+\]|:(?!not|is)[\w-]+/g) || []).length, ty = (sel.replace(/\[[^\]]*\]/g, '').match(/(^|[\s>+~])[a-z][\w-]*/g) || []).length; return ids * 1e6 + cl * 1e3 + ty; };
check('boutons 3D : anime, .rate.yes/.no/.almost ont un socle d\'encre (spécificité > règles .rate génériques)', animeRate.length > 0 && ['yes', 'no', 'almost'].every(v => animeRate.some(r => r[0].split(',').some(x => x.includes('.rate.' + v) && shadeRules.every(g => g[0].split(',').filter(y => y.includes('.rate.' + v)).every(y => spec(x) > spec(y)))))));
check('boutons 3D : :disabled ne retire que le socle (aucun box-shadow: none sur :disabled hors .ghost/.danger)', !all.some(r => /:disabled/.test(r[0]) && !/not\(/.test(r[0]) && /box-shadow:\s*none/.test(r[1]) && r[0].includes('{') === false && /button:disabled/.test(r[0]) && r[0].indexOf('.choice') < 0 && r[0].indexOf('ghost') < 0) && /button:disabled\s*\{\s*--btn-depth:\s*0/.test(block));
check('boutons 3D : .arow2.act:disabled garde son anneau de sélection', !all.some(r => /\.arow2\.act:disabled|\.arow2:disabled/.test(r[0]) && /box-shadow:\s*none/.test(r[1])) && !all.some(r => /^button:disabled(:not\([^)]*\))*$/.test(r[0].trim()) && /box-shadow:\s*none/.test(r[1])));
const lisi = (css.match(/\/\* -+ Lisibilité[\s\S]*?\/\* fin lisibilité \*\//) || [''])[0];
check('boutons 3D / lisibilité : bloc « Lisibilité » présent et sans couleur en dur (--on-primary)', lisi.length > 0 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(lisi), (lisi.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/) || [])[0]);
done();
