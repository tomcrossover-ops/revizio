/* Lot 2, tâche 1 : boutons « 3D ». jsdom ne calcule pas les ombres : on lit le CSS en texte. */
const fs = require('fs');
const { check, done } = require('./harness');
const css = fs.readFileSync(require('path').join(__dirname, '..', 'styles.css'), 'utf8');
const START = '/* ---------- Jeu : boutons « 3D »';
const i0 = css.indexOf(START);
const rest = i0 < 0 ? '' : css.slice(i0 + START.length);
const i1 = rest.indexOf('/* ---------- ');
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

check('boutons 3D : bloc « jeu » présent dans styles.css', i0 >= 0 && rules.length > 0);
check('boutons 3D : --btn-depth défini (4px) et --btn-shade défini', /--btn-depth:\s*4px/.test(block) && /--btn-shade:\s*color-mix\(/.test(block));
check('boutons 3D : les boutons primaires ont le socle 0 var(--btn-depth) 0 var(--btn-shade)', /0 var\(--btn-depth\) 0 var\(--btn-shade\)/.test(block));
const nopref = '@media (prefers-reduced-motion: no-preference)';
const moving = rules.filter(r => /translate/.test(r[1]));
check('boutons 3D : l\'appui (translateY) existe', moving.some(r => /translateY\(var\(--btn-depth\)\)/.test(r[1]) && /:active/.test(r[0])));
check('boutons 3D : l\'appui n\'est déplacé que sous prefers-reduced-motion: no-preference', moving.length > 0 && moving.every(r => r[2] === nopref), JSON.stringify(moving.map(r => [r[0], r[2]])));
check('boutons 3D : aucun déplacement (translate) d\'appui hors no-preference dans tout le CSS des boutons', !/button:active[^{]*\{[^}]*translate/.test(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, '').replace(/@media \(prefers-reduced-motion: no-preference\) \{[^{}]*\{[^}]*\}[^}]*\}/g, '')));
check('boutons 3D : aucune couleur en dur dans le bloc jeu', !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(block), (block.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/) || [])[0]);
const rel = rules.filter(r => /box-shadow:\s*var\(--btn-lift\)/.test(r[1]) || /0 var\(--btn-depth\) 0 var\(--btn-shade\)/.test(r[1]) && /box-shadow/.test(r[1]));
check('boutons 3D : ghost, danger et :disabled sans socle', rel.length > 0 && rel.every(r => /:not\([^)]*\.ghost/.test(r[0]) && /\.danger/.test(r[0]) && /:disabled/.test(r[0])) && rules.some(r => /:disabled/.test(r[0]) && /box-shadow:\s*none/.test(r[1]) && !/:not\(:disabled\)/.test(r[0])), rel.map(r => r[0]).join(' | '));
check('boutons 3D : .choice, boutons de défilement (.act .arow2 .av .tg .say .tile) exclus du socle', rel.every(r => ['.choice', '.act', '.arow2', '.av', '.tg', '.say', '.tile'].every(c => r[0].includes(c))));
for (const th of ['systeme', 'parchemin', 'anime']) {
  const rr = rules.filter(r => r[0].includes('html[data-theme="' + th + '"]') && /button/.test(r[0]) && /--btn-lift/.test(r[1]));
  check('boutons 3D : thème ' + th + ' a une règle qui combine son relief avec le socle (pas de double ombre)', rr.length > 0 && rr.every(r => /--btn-lift:\s*[^;]*var\(--btn-shade\)|--btn-lift:\s*[^;]*var\(--btn-depth\)/.test(r[1])), rr.map(r => r[1]).join(' | '));
}
check('boutons 3D : thème anime : l\'appui d\'origine n\'est plus déplacé hors no-preference', !/html\[data-theme="anime"\] button:active[^{]*\{[^}]*translate/.test(css.replace(/@media \(prefers-reduced-motion: no-preference\)[^{]*\{[\s\S]*?\n\}/g, '')));
check('boutons 3D : aucun margin modifié à l\'appui (pas de décalage de mise en page)', !rules.some(r => /:active/.test(r[0]) && /margin|top:|padding/.test(r[1])));
check('boutons 3D : le bloc est avant les règles prefers-reduced-motion: reduce globales', i0 >= 0 && i0 < css.indexOf('@media (prefers-reduced-motion: reduce)'));
done();
