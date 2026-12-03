const { make, check, done } = require('./harness');
(async () => {
  const base = () => ({ settings: { name: 'Léo', apiKey: 'sk-test', model: 'claude-sonnet-5-5', level: '6e' }, courses: [], cards: [], decks: [], activity: { days: [] } });
  const mk = (id, o = {}) => ({ id, subject: 'anglais', chapter: 'Animaux', courseId: null, tag: 'vocabulaire', front: 'un lapin', back: 'a rabbit', explain: '', reversible: true, image: null, createdAt: 1, fwd: { step: 1, due: '2999-01-01', lapses: 0 }, rev: { step: 0, due: '2000-01-01', lapses: 0 }, ...o });
  let s = base(); s.cards = [mk('v')];
  let h = make({ store: s }); await h.go('#/review');
  let t = h.$('.flash').textContent;
  check('sens inverse vocabulaire : consigne de traduction et de même forme', /traduis dans l'autre langue/.test(t) && /singulier ou pluriel/.test(t) && !/retrouve ce qui correspond/.test(t), t);
  check('sens inverse : le verso est la question', /a rabbit/.test(t));
  s = base(); s.cards = [mk('d', { tag: 'definition', subject: 'svt', front: 'Qu\'est-ce que la photosynthèse ?', back: 'La fabrication de matière organique grâce à la lumière' })];
  h = make({ store: s }); await h.go('#/review'); t = h.$('.flash').textContent;
  check('sens inverse définition : retrouve la question ou le terme', /retrouve la question ou le terme de départ/.test(t) && !/traduis/.test(t), t);
  check('la consigne de l\'IA interdit l\'inversion si recto et verso diffèrent de forme', /exactement la même forme/.test(h.t.CARD_RULES || '') );
  check('aucune erreur JS', h.errors.length === 0, h.errors.join('|'));
  done();
})();
