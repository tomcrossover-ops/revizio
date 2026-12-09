/* Mascotte « Bulle » : SVG inline original, couleurs par variables, phrases positives. */
const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { apiKey: 'k', level: '6e', profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } });
  const T = h.t, w = h.w;
  const MOODS = ['neutre', 'content', 'fete', 'endormi'];
  const parse = s => new w.DOMParser().parseFromString(s, 'image/svg+xml');

  { let ok = true, why = '';
    for (const m of MOODS) {
      const s = T.mascot(m, 64), d = parse(s), svg = d.documentElement;
      const good = !d.querySelector('parsererror') && svg.nodeName === 'svg' && svg.getAttribute('role') === 'img'
        && (svg.getAttribute('aria-label') || '').trim().length > 3 && svg.getAttribute('width') === '64' && svg.getAttribute('height') === '64'
        && svg.getAttribute('class').includes('mascot') && svg.getAttribute('viewBox');
      if (!good) { ok = false; why += m + ' '; }
    }
    check('mascotte : 4 humeurs, SVG valide, aria-label non vide', ok, why);
    const labels = new Set(MOODS.map(m => parse(T.mascot(m)).documentElement.getAttribute('aria-label')));
    check('mascotte : aria-label distinct par humeur, en français', labels.size === 4 && [...labels].every(l => /[a-zéèêàç]/i.test(l)), [...labels].join('|'));
    check('mascotte : taille par défaut 72', parse(T.mascot()).documentElement.getAttribute('width') === '72');
    check('mascotte : humeurs distinctes', new Set(MOODS.map(m => T.mascot(m))).size === 4);
  }

  { const all = MOODS.map(m => T.mascot(m)).join('');
    check('mascotte : aucune couleur en dur (#hex, rgb())', !/#[0-9a-f]{3,8}\b/i.test(all) && !/rgba?\(|hsla?\(/i.test(all));
    const named = /(fill|stroke)="(?!none|currentColor|var\()[^"]*"/i;
    check('mascotte : fill/stroke uniquement var(--…) ou none', !named.test(all));
    const vars = new Set((all.match(/var\(--[a-z-]+\)/g) || []));
    check('mascotte : variables autorisées seulement', [...vars].every(v => ['var(--primary)', 'var(--card)', 'var(--text)', 'var(--gold)', 'var(--line)'].includes(v)), [...vars].join());
    check('mascotte : pas d\'id fixe (plusieurs mascottes sur la page)', !/\sid="/.test(all) && !/url\(#/.test(all));
    const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'styles.css'), 'utf8');
    const blk = (css.match(/[^}]*\.mascot[^{]*\{[^}]*\}/g) || []).join('\n');
    check('mascotte : CSS .mascot sans couleur en dur', blk.length > 0 && !/#[0-9a-f]{3,8}\b|rgba?\(/i.test(blk));
    check('mascotte : respiration seulement sous no-preference', /@media \(prefers-reduced-motion: no-preference\)\s*\{[^}]*\.mascot[^}]*animation/.test(css) && !/^[^@\n]*\.mascot[^{]*\{[^}]*animation/m.test(css));
  }

  check('mascotte : humeur inconnue → repli sur « content »', T.mascot('colère') === T.mascot('content') && T.mascot(undefined) === T.mascot('content') && T.mascot(null, 40) === T.mascot('content', 40));
  check('mascotte : taille invalide → 72', parse(T.mascot('content', 'x')).documentElement.getAttribute('width') === '72' && parse(T.mascot('content', -5)).documentElement.getAttribute('width') === '72');

  { const banned = /rat[ée]|perd|[ée]chec|dommage|honte|retard|oubli|\bnul|manqu|d[ée][çc]u|culpab|tant pis|enfin|paresse|abandon|\bmal\b|pas assez|encore une fois|(?:^|\W)trop tard|reproch|faute/i;
    let ok = true, why = '';
    for (const k of ['accueil', 'bravo', 'rappel', 'coffre', 'joker']) {
      const lines = T.MASCOT_LINES[k];
      if (!Array.isArray(lines) || lines.length < 2) { ok = false; why += k + ':liste '; continue; }
      for (let i = 0; i < 30; i++) { const s = T.mascotLine(k); if (typeof s !== 'string' || !s.trim() || !lines.includes(s)) { ok = false; why += k + ':vide '; break; } }
      for (const s of lines) if (banned.test(s) || s.length > 80) { ok = false; why += k + ':«' + s + '» '; }
    }
    check('mascotte : chaque kind renvoie une phrase non vide sans mots de reproche', ok, why);
    check('mascotte : kind inconnu → phrase d\'accueil', T.MASCOT_LINES.accueil.includes(T.mascotLine('zzz')) && T.MASCOT_LINES.accueil.includes(T.mascotLine()));
  }
  done();
})();
