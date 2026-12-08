const { make, check, done } = require('./harness');
(async () => {
  const h = make({ store: { v: 2, settings: { profileDone: true }, courses: [], cards: [], decks: [], activity: { days: [] } } }), T = h.t, w = h.w; await h.wait(80);
  check('sons : faux par défaut', T.db.settings.sons !== true);
  await h.go('#/settings');
  const box = h.$('#sons');
  check('sons : case présente dans les Réglages', !!box && box.type === 'checkbox');
  box.checked = true; h.submit(h.$('#f'));
  check('sons : la case des Réglages écrit db.settings.sons', T.db.settings.sons === true);
  check('sons : dans la sauvegarde exportée', T.backupData().settings.sons === true);
  box.checked = false; h.submit(h.$('#f'));
  check('sons : décoché → false', T.db.settings.sons === false);

  let made = 0, starts = 0;
  w.AudioContext = function () { made++; this.currentTime = 0; this.destination = {}; this.state = 'running'; this.resume = () => {};
    this.createOscillator = () => ({ type: '', frequency: { value: 0 }, connect() {}, start() { starts++; }, stop() {} });
    this.createGain = () => ({ gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }); };
  T.db.settings.sons = false;
  T.sfx('good'); T.sfx('bad'); T.sfx('end');
  check('sfx : sons désactivés → aucun AudioContext créé', made === 0);
  T.db.settings.sons = true;
  T.sfx('good'); T.sfx('bad'); T.sfx('end');
  check('sfx : sons activés → un seul AudioContext réutilisé, notes jouées', made === 1 && starts >= 4, made + '/' + starts);
  w.AudioContext = undefined; w.webkitAudioContext = undefined;
  let threw = false; try { T.sfx('good'); T.sfx('zzz'); } catch (e) { threw = true; }
  check('sfx : sans AudioContext ne lève pas', !threw);

  w.matchMedia = q => ({ matches: false, media: q });
  const host = w.document.createElement('div'); w.document.body.appendChild(host);
  const n = T.confetti(host);
  check('confetti : 30 pièces puis retirées', n === 30 && host.querySelectorAll('.confetti i.cf').length === 30);
  await h.wait(60);
  check('confetti : pièces retirées après le délai', host.querySelectorAll('i.cf').length === 0);
  w.matchMedia = q => ({ matches: true, media: q });
  const host2 = w.document.createElement('div'); w.document.body.appendChild(host2);
  check('confetti : 0 sous reduced-motion', T.confetti(host2) === 0 && !host2.querySelector('.cf'));
  check('aucune erreur jsdom', h.errors.length === 0, h.errors.join('|'));
  done();
})();
