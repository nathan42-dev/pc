// CONFIGURATION DU PARC. C'est le fichier à modifier en premier.
// x et y sont en pixels sur assets/carte.jpg (1485 × 2070). 1 pixel vaut environ 0,51 m.
// Astuce : Réglages, « Déplacer les points », puis « Copier la configuration » vous donne les nouvelles valeurs.
// Ce dépôt peut être public : n'y mettez pas de vrais noms. L'équipe se règle dans le jeu et reste dans votre navigateur.
const METRE = 0.513;
const LIEUX = {
  pc:          { n: 'PC secours', x: 212, y: 345, t: 'pc' },
  infirmerie:  { n: 'Infirmerie', x: 187, y: 285, t: 'soin' },
  acces:       { n: 'Accès secours', x: 290, y: 262, t: 'acces' },
  // Spectacles
  mousquetaire:{ n: 'Mousquetaire de Richelieu', c: 'Mousquetaire', x: 345, y: 185, t: 'spec' },
  lance:       { n: 'Le Secret de la Lance', c: 'La Lance', x: 640, y: 505, t: 'spec' },
  mime:        { n: 'Le Mime et l’Étoile', c: 'Le Mime', x: 330, y: 600, t: 'spec' },
  panache:     { n: 'Le Dernier Panache', c: 'Dernier Panache', x: 285, y: 800, t: 'spec' },
  arthur:      { n: 'L’Épée du Roi Arthur', c: 'Roi Arthur', x: 1075, y: 1375, t: 'spec' },
  vikings:     { n: 'Les Vikings', c: 'Vikings', x: 900, y: 1535, t: 'spec' },
  oiseaux:     { n: 'Le Bal des Oiseaux Fantômes', c: 'Oiseaux', x: 1205, y: 1185, t: 'spec' },
  triomphe:    { n: 'Le Signe du Triomphe', c: 'Triomphe', x: 1090, y: 1830, t: 'spec' },
  mystere:     { n: 'Le Mystère de Noël', c: 'Mystère de Noël', x: 1090, y: 1830, t: 'spec' },
  noces:       { n: 'Les Noces de Feu', c: 'Noces de Feu', x: 950, y: 1000, t: 'spec' },
  // Parcours et villages
  chateau:     { n: 'La Renaissance du Château', x: 700, y: 330, t: 'zone' },
  royaume:     { n: 'Le Premier Royaume', x: 712, y: 1090, t: 'zone' },
  perouse:     { n: 'Le Mystère de la Pérouse', x: 722, y: 1235, t: 'zone' },
  verdun:      { n: 'Les Amoureux de Verdun', x: 560, y: 1125, t: 'zone' },
  entree:      { n: 'Entrée du parc', x: 455, y: 292, t: 'zone' },
  bourg:       { n: 'Bourg Bérard', x: 420, y: 492, t: 'zone' },
  lafontaine:  { n: 'Monde imaginaire de La Fontaine', x: 400, y: 680, t: 'zone' },
  roseraie:    { n: 'La Roseraie', x: 640, y: 690, t: 'zone' },
  jets:        { n: 'Les Jets Sauteurs', x: 640, y: 765, t: 'zone' },
  village18:   { n: 'Village XVIIIe', x: 560, y: 1270, t: 'zone' },
  fort:        { n: 'Fort de l’An Mil', x: 895, y: 1395, t: 'zone' },
  cite:        { n: 'Cité médiévale', x: 1205, y: 1345, t: 'zone' },
  // Restauration
  orangerie:   { n: 'L’Orangerie', x: 330, y: 330, t: 'resto' },
  madelon:     { n: 'Café de la Madelon', x: 330, y: 430, t: 'resto' },
  mijoterie:   { n: 'La Mijoterie du Roy Henry', x: 480, y: 890, t: 'resto' },
  etang:       { n: 'La Queue de l’Étang', x: 830, y: 975, t: 'resto' },
  ventres:     { n: 'Le Rendez-Vous des Ventres Faims', x: 920, y: 1260, t: 'resto' },
  relais:      { n: 'Le Relais de Poste', x: 545, y: 1330, t: 'resto' },
  chaudron:    { n: 'Le Chaudron', x: 1010, y: 1400, t: 'resto' },
  popina:      { n: 'La Popina', x: 1062, y: 1560, t: 'resto' }
};
// Horaires : modifiables aussi dans Réglages. duree en minutes.
const PROGRAMMES = {
  noel: { n: 'Noël', nuit: 17.4, froid: 1, s: {
    vikings: [26, '11:45 14:45'], lance: [29, '13:45 16:00'], mousquetaire: [32, '10:45 14:30'], panache: [34, '11:30 14:00 15:15'],
    mime: [28, '11:45 13:00 16:30'], arthur: [22, '10:45 12:45 13:45 15:45'], noces: [30, '17:30'], mystere: [30, '18:45'] } },
  saison: { n: 'Pleine saison', nuit: 21.5, froid: 0, s: {
    triomphe: [35, '14:00 17:00'], vikings: [26, '11:30 13:00 16:15'], oiseaux: [33, '10:30 13:15 15:00'], lance: [29, '10:15 12:15 18:15'],
    mousquetaire: [32, '11:00 14:45 16:00'], panache: [34, '11:15 14:15 15:30 17:30'], mime: [28, '09:45 11:00 12:15 15:00'], arthur: [22, '10:45 11:45 15:30 18:30'] } }
};
// Équipe fictive par défaut. Un secouriste par spectacle, dans l'ordre du programme.
const EQUIPE = { secouristes: ['Nathan', 'Léa', 'Hugo', 'Manon', 'Bastien', 'Chloé', 'Romain', 'Élise'], securite: ['Marc', 'Sonia', 'Yann', 'Karim', 'Julie'], incendie: ['Thierry', 'Sandra', 'Damien'] };
// Moyens basés à l'infirmerie. v : vitesse en m/s, prep : secondes entre la prise du véhicule et le départ, charge : secondes pour installer la victime.
const MOYENS = {
  golf: { n: 'Golfette', v: 4, prep: 60, charge: 60 },
  amb: { n: 'Ambulance', v: 5.5, prep: 90, charge: 150 },
  med: { n: 'Équipe médicale', v: 4, prep: 60 } // elle a sa propre golfette, avec le matériel médical
};
const POSTES_SECU = ['entree', 'bourg', 'roseraie', 'cite', 'popina'];
// Sécurité incendie. Tout est fictif : ce n'est pas l'installation réelle du parc.
// tempo : minutes avant l'évacuation automatique si personne n'a vérifié. levee : secondes de recherche sur place. pompiers : minutes jusqu'à l'accès secours.
const POSTES_INC = ['pc', 'roseraie', 'fort'];
const INCENDIE = { tempo: 5, levee: [40, 95], pompiers: [9, 13] };
// Types : opt fumée, lin fumée en grand volume, th chaleur, flm flammes, gaz et tmp capteurs, dm bouton manuel. Une ligne par élément : [local, type].
const MODELES_DET = {
  salle: [['Hall d’accueil', 'opt'], ['Salle, côté gauche', 'lin'], ['Salle, côté droit', 'lin'], ['Dessus de scène', 'opt'], ['Local machinerie', 'opt'], ['Local électrique', 'opt'], ['Local électrique', 'tmp'], ['Loges et costumes', 'opt'], ['Entrée du public', 'dm'], ['Coulisses', 'dm']],
  tribune: [['Dessous de tribune', 'opt'], ['Local machinerie', 'opt'], ['Local électrique', 'opt'], ['Local électrique', 'tmp'], ['Local des effets de flammes', 'flm'], ['Loges et costumes', 'opt'], ['Entrée des tribunes', 'dm'], ['Coulisses', 'dm']],
  resto: [['Cuisine', 'th'], ['Cuisine', 'gaz'], ['Salle', 'opt'], ['Réserve', 'opt'], ['Local électrique', 'opt'], ['Local électrique', 'tmp'], ['Sortie de secours', 'dm'], ['Cuisine', 'dm']],
  parcours: [['Première salle', 'opt'], ['Dernière salle', 'opt'], ['Local machinerie', 'opt'], ['Local électrique', 'opt'], ['Local électrique', 'tmp'], ['Entrée', 'dm'], ['Sortie', 'dm']],
  village: [['Boutiques', 'opt'], ['Ateliers des artisans', 'opt'], ['Réserve', 'opt'], ['Local électrique', 'opt'], ['Local électrique', 'tmp'], ['Boutiques', 'dm']],
  technique: [['Local machinerie', 'opt'], ['Local électrique', 'opt'], ['Local électrique', 'tmp'], ['Local machinerie', 'dm']],
  bureau: [['Couloir', 'opt'], ['Local électrique', 'opt'], ['Couloir', 'dm']]
};
const DETECTION = {
  mousquetaire: 'salle', mime: 'salle', panache: 'salle', lance: 'tribune', arthur: 'tribune', vikings: 'tribune', oiseaux: 'tribune', triomphe: 'tribune', noces: 'technique',
  chateau: 'parcours', royaume: 'parcours', perouse: 'parcours', verdun: 'parcours', entree: 'village', bourg: 'village', village18: 'village', fort: 'village', cite: 'village', lafontaine: 'technique', roseraie: 'technique', jets: 'technique',
  orangerie: 'resto', madelon: 'resto', mijoterie: 'resto', etang: 'resto', ventres: 'resto', relais: 'resto', chaudron: 'resto', popina: 'resto', pc: 'bureau', infirmerie: 'bureau'
};
// Lieux filmés (emplacements fictifs). Pas de caméra à l'infirmerie ni au PC. Le décor de chaque vue est indiqué à droite.
const CAMERAS = {
  mousquetaire: 'salle', panache: 'salle', mime: 'salle', lance: 'tribune', arthur: 'tribune', vikings: 'tribune', oiseaux: 'tribune', triomphe: 'tribune', mystere: 'tribune', noces: 'lac',
  acces: 'route', entree: 'entree', bourg: 'village', village18: 'village', cite: 'village', fort: 'village', chateau: 'village', roseraie: 'parc', jets: 'parc', lafontaine: 'parc',
  madelon: 'resto', orangerie: 'resto', mijoterie: 'resto', popina: 'resto', chaudron: 'resto', ventres: 'resto'
};
// Options PeerJS du poste formateur à distance. Vide : service public gratuit de PeerJS pour la mise en relation.
const LIAISON = {};
// Écrans d'information visiteurs (emplacements fictifs). l : lieu filmé par une caméra, g : groupe,
// p : position dans l'image de la caméra, en mètres [gauche/droite, profondeur, orientation en radians].
const GROUPES_ECRANS = { nord: 'Nord, entrée et bourg', centre: 'Centre', sud: 'Sud, villages' };
const ECRANS = [
  { id: 'E1', n: 'Entrée du parc', l: 'entree', g: 'nord', p: [-8.6, 10.5, .22] }, { id: 'E2', n: 'Parvis du Mousquetaire', l: 'mousquetaire', g: 'nord', p: [-8.8, 10.5, .2] }, { id: 'E3', n: 'Bourg Bérard', l: 'bourg', g: 'nord', p: [-3.6, 13, .1] },
  { id: 'E4', n: 'Parvis du Mime', l: 'mime', g: 'centre', p: [-9.6, 11, .22] }, { id: 'E5', n: 'La Roseraie', l: 'roseraie', g: 'centre', p: [-7.6, 9.4, .2] }, { id: 'E6', n: 'Parvis du Dernier Panache', l: 'panache', g: 'centre', p: [-6.6, 13, .16] },
  { id: 'E7', n: 'Village XVIIIe', l: 'village18', g: 'sud', p: [-7.4, 11, .2] }, { id: 'E8', n: 'Fort de l’An Mil', l: 'fort', g: 'sud', p: [9, 11, -.22] }, { id: 'E9', n: 'Cité médiévale', l: 'cite', g: 'sud', p: [-3.6, 15.5, .14] }, { id: 'E10', n: 'La Popina', l: 'popina', g: 'sud', p: [-9.4, 10.5, .22] }
];
// Comptage des visiteurs. PLACES : capacités arrondies publiées par le parc (décembre 2026). Arthur : tribune agrandie en 2025, sources entre 1 500 et 2 000.
// Mystère de Noël : même arène que le Signe du Triomphe. VISITEURS_JOUR : valeurs inventées, à ajuster (le parc annonce 3 000 à 30 000 selon les jours).
const PLACES = { mousquetaire: 3000, lance: 4000, mime: 2000, panache: 2400, arthur: 1800, vikings: 3500, oiseaux: 3000, triomphe: 7000, mystere: 7000, noces: 10000 };
const VISITEURS_JOUR = { noel: 9500, saison: 16500 };
