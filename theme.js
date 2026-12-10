/* Révizio — thèmes visuels et petits textes d'ambiance.
   « Système » : fenêtres bleu néon, niveaux et rangs façon jeu de chasseurs (inspiration générale, aucun personnage ni nom d'œuvre).
   « Anime »   : manga coloré, contours épais, rose et jaune.
   « Parchemin » : l'ancien thème de magie. */
'use strict';

const THEMES = {
  systeme: {
    label: '⚔️ Système — néon bleu, niveaux et rangs', color: '#060a14',
    txt: {
      hello_new: 'Bienvenue, nouveau chasseur', session_btn: 'Lancer la quête', daily_title: 'Entraînement du jour', gen_btn: 'Lancer la génération',
      gen_wait: 'Génération en cours…', gen_done: '✔ Cours généré', badges_title: 'Succès', status_title: 'Fiche du chasseur', quest_title: 'Quête quotidienne',
      title_name: 'Chasseur de savoir', session_end: 'Quête terminée',
    },
    badges: ['Régulier', 'Infatigable', 'Mémoire de fer', 'Archiviste', 'Maître de la mémoire', 'Sans faute', 'Donjon terminé', 'Chasseur de rang'],
  },
  anime: {
    label: '🌸 Anime — manga coloré', color: '#ff7eb6',
    txt: {
      hello_new: 'Bienvenue sur Révizio', session_btn: 'C\'est parti !', daily_title: 'Séance du jour', gen_btn: 'Créer mon cours',
      gen_wait: 'Ça arrive…', gen_done: '✔ Cours prêt', badges_title: 'Médailles', status_title: 'Ma fiche héros', quest_title: 'Défi du jour',
      title_name: 'Héros en progression', session_end: 'Séance terminée',
    },
    badges: ['Motivé', 'Inarrêtable', 'Super mémoire', 'Grand collectionneur', 'Légende', 'Perfect !', 'Chapitre bouclé', 'Diplômé'],
  },
  parchemin: {
    label: '📜 Parchemin — magie', color: '#3b1d5e',
    txt: {
      hello_new: 'Bienvenue à l\'Académie Révizio', session_btn: 'Lancer la séance', daily_title: 'Ma séance du jour', gen_btn: 'Écrire mon grimoire',
      gen_wait: 'Le grimoire s\'écrit…', gen_done: '✨ Grimoire prêt', badges_title: 'Distinctions', status_title: 'Ma fiche d\'apprenti', quest_title: 'Défi du jour',
      title_name: 'Apprenti sorcier', session_end: 'Séance terminée',
    },
    badges: ['Apprenti assidu', 'Sorcier assidu', 'Premier parchemin', 'Bibliothèque ensorcelée', 'Archimage', 'Sortilège parfait', 'Épreuve réussie', 'Diplôme de magie'],
  },
};
const DEFAULT_THEME = 'systeme';
const themeOf = () => THEMES[db.settings.theme] || THEMES[DEFAULT_THEME];
const tx = key => themeOf().txt[key] || key;

function applyTheme() {
  const id = THEMES[db.settings.theme] ? db.settings.theme : DEFAULT_THEME;
  document.documentElement.dataset.theme = id;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', THEMES[id].color);
}
applyTheme();

/* Mascotte « Bulle » : petite créature ronde, deux yeux, une bouche, deux pattes. Couleurs = variables du thème ; aucun id (plusieurs mascottes possibles). */
const MASCOT_MOODS = {
  neutre: { label: 'Bulle, la mascotte, est tranquille',
    eyes: '<circle cx="39" cy="53" r="5" fill="var(--card)" stroke="var(--text)" stroke-width="2"/><circle cx="61" cy="53" r="5" fill="var(--card)" stroke="var(--text)" stroke-width="2"/><circle cx="39" cy="54" r="2.2" fill="var(--text)"/><circle cx="61" cy="54" r="2.2" fill="var(--text)"/>',
    mouth: '<path d="M44 68 H56" fill="none" stroke="var(--text)" stroke-width="2.6" stroke-linecap="round"/>', extra: '' },
  content: { label: 'Bulle, la mascotte, sourit',
    eyes: '<circle cx="39" cy="53" r="5" fill="var(--card)" stroke="var(--text)" stroke-width="2"/><circle cx="61" cy="53" r="5" fill="var(--card)" stroke="var(--text)" stroke-width="2"/><circle cx="39" cy="53.5" r="2.4" fill="var(--text)"/><circle cx="61" cy="53.5" r="2.4" fill="var(--text)"/>',
    mouth: '<path d="M42 64 Q50 73 58 64" fill="none" stroke="var(--text)" stroke-width="2.6" stroke-linecap="round"/>', extra: '' },
  fete: { label: 'Bulle, la mascotte, fait la fête',
    eyes: '<path d="M33 55 Q39 47 45 55" fill="none" stroke="var(--text)" stroke-width="3" stroke-linecap="round"/><path d="M55 55 Q61 47 67 55" fill="none" stroke="var(--text)" stroke-width="3" stroke-linecap="round"/>',
    mouth: '<path d="M41 63 Q50 76 59 63 Z" fill="var(--text)" stroke="var(--text)" stroke-width="2" stroke-linejoin="round"/>',
    extra: '<path d="M12 22 l2.2 5 5 2.2 -5 2.2 -2.2 5 -2.2 -5 -5 -2.2 5 -2.2z" fill="var(--gold)" stroke="var(--line)" stroke-width="1"/><path d="M88 16 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2z" fill="var(--gold)" stroke="var(--line)" stroke-width="1"/><circle cx="84" cy="44" r="2.6" fill="var(--gold)"/><circle cx="16" cy="50" r="2.6" fill="var(--gold)"/>' },
  endormi: { label: 'Bulle, la mascotte, fait une petite sieste',
    eyes: '<path d="M33 54 Q39 59 45 54" fill="none" stroke="var(--text)" stroke-width="2.8" stroke-linecap="round"/><path d="M55 54 Q61 59 67 54" fill="none" stroke="var(--text)" stroke-width="2.8" stroke-linecap="round"/>',
    mouth: '<circle cx="50" cy="67" r="2.6" fill="none" stroke="var(--text)" stroke-width="2.2"/>',
    extra: '<path d="M78 14 h8 l-8 9 h8" fill="none" stroke="var(--gold)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M89 3 h5 l-5 6 h5" fill="none" stroke="var(--gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' },
};
function mascot(mood = 'content', size = 72, opts = {}) {
  const m = MASCOT_MOODS[Object.prototype.hasOwnProperty.call(MASCOT_MOODS, mood) ? mood : 'content'];
  const n = size === null || size === '' || typeof size === 'boolean' ? NaN : +size;
  const s = Number.isFinite(n) ? Math.min(240, Math.max(24, Math.round(n))) : 72;
  const a11y = opts && opts.decorative ? 'aria-hidden="true" focusable="false"' : `role="img" aria-label="${m.label}"`;
  return `<svg class="mascot" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${s}" height="${s}" ${a11y}>`
    + '<ellipse cx="36" cy="90" rx="9" ry="5" fill="var(--primary)" stroke="var(--line)" stroke-width="1.5"/><ellipse cx="64" cy="90" rx="9" ry="5" fill="var(--primary)" stroke="var(--line)" stroke-width="1.5"/>'
    + '<g class="mascot-body"><circle cx="50" cy="56" r="36" fill="var(--primary)" stroke="var(--line)" stroke-width="2"/>'
    + '<circle cx="50" cy="12" r="5" fill="var(--gold)" stroke="var(--line)" stroke-width="1.5"/><path d="M50 17 V21" stroke="var(--line)" stroke-width="2" stroke-linecap="round"/>'
    + '<ellipse cx="50" cy="60" rx="27" ry="23" fill="var(--card)" stroke="var(--line)" stroke-width="1.5"/>'
    + m.eyes + m.mouth + '</g>' + m.extra + '</svg>';
}
/* Phrases courtes, positives, neutres en genre ; espace insécable avant ! ? : ; */
const MASCOT_LINES = Object.fromEntries(Object.entries({
  accueil: ['Bienvenue pour cette séance !', 'On y va à ton rythme ?', 'Une petite séance, quand tu veux !', 'Un peu de révision, et c\'est parti !'],
  bravo: ['Bravo, belle séance !', 'Chaque séance compte, bravo !', 'Joli travail, continue à ton rythme !', 'Merci d\'avoir révisé, c\'est un vrai pas en avant !'],
  rappel: ['Une petite séance quand tu veux !', 'Quelques minutes suffisent pour avancer.', 'Je t\'attends pour réviser ensemble !', 'Ton objectif du jour t\'attend, sans pression.'],
  coffre: ['Bravo, ta collection s\'agrandit !', 'Un nouvel autocollant rejoint ta collection !', 'Belle journée, et un autocollant de plus !'],
  jokerUtilise: ['Ton joker a protégé ta série, elle continue.', 'Pas d\'inquiétude : ta série est en sécurité.', 'Un joker veille sur ta série, on repart ensemble !'],
  jokerGagne: ['Bravo, un joker de plus pour ta série !', 'Joker gagné : ta série est mieux protégée !', 'Un joker t\'attend, tu l\'as bien mérité !'],
}).map(([k, v]) => [k, v.map(t => t.replace(/ ([!?:;])/g, '\u00a0$1'))]));
function mascotLine(kind) {
  const l = MASCOT_LINES[Object.prototype.hasOwnProperty.call(MASCOT_LINES, kind) ? kind : 'accueil'];
  return l[Math.floor(Math.random() * l.length)];
}

/* Compteur animé : le texte final est TOUJOURS posé d'abord (lecteurs d'écran, reduce, tests) ; l'animation 0 → to n'est qu'un habillage, jouée sous no-preference seulement. */
function motionOk() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches); } catch (e) { return false; } }
function countUp(el, to, ms = 700, from = 0) {
  if (!el || typeof to !== 'number' || !Number.isInteger(to) || to < 0) return;
  if (!Number.isInteger(from) || from < 0 || from > to) from = 0; // non fini, négatif, décimal : texte inchangé
  if (el.dataset.cu && el.dataset.cu !== String(to)) delete el.dataset.cu; // autre valeur demandée : l'ancienne animation s'arrête
  el.textContent = String(to);
  if (to === 0 || from === to || el.dataset.cu || !el.isConnected || !motionOk() || typeof window.requestAnimationFrame !== 'function') return;
  const key = el.dataset.cu = String(to); let t0 = null;
  const tick = ts => {
    if (!el.isConnected || el.dataset.cu !== key) return; // détaché ou remplacé : on ne touche plus à rien
    if (t0 === null) t0 = ts;
    const k = Math.min(1, (ts - t0) / ms);
    el.textContent = String(k >= 1 ? to : from + Math.floor((to - from) * (1 - Math.pow(1 - k, 3))));
    if (k < 1) window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick); // le texte final reste en place jusqu'au premier tick (avant peinture)
}
