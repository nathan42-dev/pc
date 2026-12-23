// Interventions fictives. Elles servent au jeu et ne remplacent aucun protocole de secours.
const pick = a => a[Math.floor(Math.random() * a.length)], ent = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const NOMS = 'Lefort Morineau Guilbaud Chauvin Barreau Rousselot Delmas Petit Aubert Da-Costa Haddad Vasseur Renaudin Girard Lemaître Bonnet Caron Traoré Schmitt Gauthier'.split(' ').map(n => n.replace('-', ' '));
const PRE = { f: 'Martine Julie Aïcha Sylvie Emma Camille Françoise Louise Inès Nathalie Zoé Colette'.split(' '), h: 'Gérard Thomas Mehdi Paul Lucas Bernard Enzo Olivier Jules Stéphane Arthur Michel'.split(' ') };
const ROLES = { mousquetaire: 'bretteur', lance: 'cavalière', mime: 'danseur', panache: 'comédien', arthur: 'cascadeur', vikings: 'cascadeur', oiseaux: 'fauconnier', triomphe: 'aurige', mystere: 'figurant', noces: 'danseuse' };
const MOTIFS = { malaise: 'Malaise', chute: 'Chute', trauma: 'Traumatisme', plaie: 'Plaie', brulure: 'Brûlure', thorax: 'Douleur thoracique', respi: 'Gêne respiratoire', allergie: 'Allergie', arret: 'Arrêt cardiaque', convulsion: 'Convulsions', avc: 'Suspicion d’AVC', froid: 'Hypothermie', chaleur: 'Coup de chaleur', hypo: 'Hypoglycémie', digestif: 'Douleur abdominale', angoisse: 'Crise d’angoisse', autre: 'Autre' };
const CONSC = { ok: 'Consciente, orientée', trouble: 'Confuse ou somnolente', non: 'Inconsciente' }, VENT = { ok: 'Normale', rapide: 'Rapide', gene: 'Difficile', non: 'Absente' };
const ORIENT = { place: 'Soins sur place', infirm: 'Transport à l’infirmerie', samu: 'Appel du 15 et évacuation' };
// qui : v visiteur, a acteur, p personnel. ou : spec, zone, tout. g gravité 1 à 3. o orientation attendue. r renfort utile. s sécurité utile.
const SCM = [
  { m: 'malaise', w: 9, qui: 'v', ou: 'tout', g: 3, o: 'infirm', dit: ['fait un malaise', 'a la tête qui tourne et s’est assis par terre'], pl: 'Tête qui tourne, debout depuis longtemps, n’a presque rien mangé.', b: { fc: 96, ta: '10/6' } },
  { m: 'chute', w: 8, qui: 'v', ou: 'tout', g: 3, o: 'infirm', dit: ['est tombé dans les marches', 'a glissé et ne peut plus poser le pied'], pl: 'Cheville gonflée, ne peut pas prendre appui.', b: { eva: 6 } },
  { m: 'chute', w: 4, qui: 'v', ou: 'zone', g: 2, o: 'samu', age: [68, 86], dit: ['est tombé lourdement et ne peut plus se relever'], pl: 'Forte douleur à la hanche, jambe raccourcie et tournée vers l’extérieur.', b: { eva: 9, fc: 104 } },
  { m: 'plaie', w: 7, qui: 'v', ou: 'tout', g: 3, o: 'place', dit: ['s’est ouvert le genou', 's’est coupé la main'], pl: 'Plaie simple, saignement arrêté par compression.', b: { eva: 3 } },
  { m: 'thorax', w: 4, qui: 'v', ou: 'tout', g: 1, o: 'samu', r: 1, age: [52, 78], dit: ['a très mal à la poitrine'], pl: 'Douleur qui serre dans la poitrine et descend dans le bras gauche depuis vingt minutes.', b: { eva: 8, fc: 112, ta: '9/6', fr: 24, spo2: 93, v: 'rapide' } },
  { m: 'arret', w: 1.6, qui: 'v', ou: 'tout', g: 1, o: 'samu', r: 1, s: 1, age: [55, 80], dit: ['s’est effondré et ne répond plus'], pl: 'Inconscient, ne respire pas. Massage en cours, défibrillateur posé.', b: { c: 'non', v: 'non', fr: 0, spo2: 0, fc: 0, ta: 'imprenable', eva: 0 } },
  { m: 'convulsion', w: 3, qui: 'v', ou: 'tout', g: 2, o: 'samu', s: 1, dit: ['convulse au sol', 'fait une crise, il tremble de partout'], pl: 'Convulsions terminées après deux minutes, se réveille lentement.', b: { c: 'trouble', fc: 118, fr: 22, spo2: 95 } },
  { m: 'respi', w: 4, qui: 'v', ou: 'tout', g: 2, o: 'samu', age: [8, 40], dit: ['respire très mal', 'fait une crise d’asthme'], pl: 'Asthmatique, sa ventoline ne suffit pas.', b: { v: 'gene', fr: 30, spo2: 91, fc: 120 } },
  { m: 'allergie', w: 3, qui: 'v', ou: 'resto', g: 1, o: 'samu', r: 1, dit: ['gonfle du visage après avoir mangé'], pl: 'Allergie aux fruits à coque, visage gonflé, voix modifiée.', b: { v: 'gene', fr: 28, spo2: 92, fc: 126, ta: '9/5' } },
  { m: 'hypo', w: 4, qui: 'v', ou: 'tout', g: 3, o: 'infirm', dit: ['est tout pâle et tient des propos bizarres'], pl: 'Diabétique, repas sauté, sueurs. Se ressucre bien.', b: { c: 'trouble', fc: 102 } },
  { m: 'avc', w: 2, qui: 'v', ou: 'tout', g: 1, o: 'samu', age: [60, 84], dit: ['n’arrive plus à parler correctement'], pl: 'Bouche déviée, bras droit sans force, début il y a quinze minutes.', b: { c: 'trouble', ta: '18/10' } },
  { m: 'brulure', w: 3, qui: 'v', ou: 'resto', g: 3, o: 'infirm', dit: ['s’est renversé une boisson brûlante dessus'], pl: 'Brûlure de l’avant-bras, cloques, refroidissement en cours.', b: { eva: 6 } },
  { m: 'digestif', w: 3, qui: 'v', ou: 'tout', g: 3, o: 'infirm', dit: ['a très mal au ventre'], pl: 'Douleur au ventre depuis une heure, nausées, pas de fièvre.', b: { eva: 5 } },
  { m: 'angoisse', w: 4, qui: 'v', ou: 'spec', g: 3, o: 'place', dit: ['panique et n’arrive plus à se calmer'], pl: 'Crise d’angoisse dans la foule, se calme à l’écart.', b: { v: 'rapide', fr: 28, fc: 110 } },
  { m: 'froid', w: 5, qui: 'v', ou: 'zone', g: 3, o: 'infirm', saison: 'froid', dit: ['tremble de froid et n’avance plus'], pl: 'Vêtements mouillés, frissons, assis dehors depuis longtemps.', b: { temp: '35,1', fc: 62 } },
  { m: 'chaleur', w: 6, qui: 'v', ou: 'tout', g: 3, o: 'infirm', saison: 'chaud', dit: ['est rouge et ne se sent pas bien au soleil'], pl: 'Exposition prolongée au soleil, maux de tête, a peu bu.', b: { temp: '38,9', fc: 112 } },
  { m: 'trauma', w: 6, qui: 'a', ou: 'spec', g: 3, o: 'infirm', dit: ['s’est tordu la cheville à la réception d’une cascade', 's’est fait mal au poignet pendant le combat'], pl: 'Entorse probable, gonflement, ne peut pas reprendre.', b: { eva: 5 } },
  { m: 'trauma', w: 3, qui: 'a', ou: 'spec', g: 2, o: 'samu', r: 1, dit: ['a chuté de plusieurs mètres pendant sa cascade', 'est tombé de cheval et se plaint du dos'], pl: 'Douleur du rachis, fourmillements dans une jambe, tête maintenue.', b: { eva: 8, fc: 100 } },
  { m: 'plaie', w: 4, qui: 'a', ou: 'spec', g: 3, o: 'infirm', dit: ['a reçu un coup d’épée à la main', 's’est ouvert l’arcade'], pl: 'Plaie nette de trois centimètres, à suturer.', b: { eva: 4 } },
  { m: 'brulure', w: 2, qui: 'a', ou: 'spec', g: 2, o: 'samu', dit: ['a été touché par un effet pyrotechnique'], pl: 'Brûlure de la main et de l’avant-bras, cloques étendues.', b: { eva: 8, fc: 108 } },
  { m: 'malaise', w: 3, qui: 'a', ou: 'spec', g: 3, o: 'infirm', dit: ['a fait un malaise en coulisses'], pl: 'Malaise à l’effort en costume, jamais perdu connaissance.', b: { fc: 104, ta: '10/6' } },
  { m: 'plaie', w: 2, qui: 'p', ou: 'resto', g: 3, o: 'infirm', dit: ['s’est coupé en cuisine'], pl: 'Coupure profonde du doigt, saignement contrôlé.', b: { eva: 4 } }
];
const SCS = [
  { m: 'Enfant perdu', w: 7, dl: 8, du: 9, dit: e => `Une maman ne retrouve plus son enfant, ${e.p}, ${e.a} ans, ${e.v}.`, ok: 'Enfant retrouvé et rendu à ses parents.' },
  { m: 'Altercation', w: 5, dl: 6, du: 7, dit: () => 'Deux visiteurs en viennent aux mains dans la file d’attente.', ok: 'Les deux personnes sont séparées et calmées.' },
  { m: 'Vol', w: 4, dl: 14, du: 8, dit: () => 'Une visiteuse vient de se faire voler son sac.', ok: 'Témoignage recueilli, sac retrouvé dans une poubelle.' },
  { m: 'Intrusion en coulisses', w: 4, dl: 7, du: 6, dit: () => 'Des visiteurs sont passés derrière les barrières, côté coulisses.', ok: 'Visiteurs raccompagnés, accès refermé.' },
  { m: 'Bagage abandonné', w: 3, dl: 8, du: 10, dit: () => 'Un sac à dos est posé seul contre un mur depuis une demi-heure.', ok: 'Propriétaire retrouvé, sac récupéré.' },
  { m: 'Personne alcoolisée', w: 3, dl: 9, du: 8, dit: () => 'Un homme alcoolisé importune des familles.', ok: 'Raccompagné calmement vers la sortie.' },
  { m: 'Drone', w: 1.5, dl: 10, du: 9, dit: () => 'Un drone survole les visiteurs.', ok: 'Télépilote identifié, drone posé.' },
  { m: 'Mouvement de foule', w: 2, dl: 5, du: 9, dit: () => 'Ça pousse fort à l’entrée des tribunes, les gens sont serrés.', ok: 'Flux régulé, ouverture d’un second accès.' }
];
function victime(sc, lieu) {
  const sx = sc.dit[0].includes('visiteuse') ? 'f' : pick(['f', 'h']), a = sc.age || (sc.qui === 'v' ? [6, 82] : [20, 52]);
  const d = { c: 'ok', v: 'ok', fr: ent(14, 18), spo2: ent(96, 99), fc: ent(68, 92), ta: pick(['12/7', '13/8', '12/8', '14/8']), eva: 0, temp: '', ...sc.b };
  return { sx, nom: pick(NOMS), pre: pick(PRE[sx]), age: ent(...a), qui: sc.qui, role: sc.qui === 'a' ? (ROLES[lieu] || 'comédien') : '', b: d, atcd: pick(['Pas d’antécédent connu.', 'Traitement pour la tension.', 'Allergie à la pénicilline.', 'Pas d’allergie, pas de traitement.']), pl: sc.pl };
}
const QUI = { v: ['un visiteur', 'une visiteuse'], a: ['un acteur', 'une actrice'], p: ['un membre du personnel', 'une membre du personnel'] }, STATUT = { v: 'Visiteur', a: 'Acteur', p: 'Personnel' };
const quiDe = v => v.age < 14 ? (v.sx === 'f' ? 'une enfant' : 'un enfant') : QUI[v.qui][v.sx === 'f' ? 1 : 0];
function bilanTexte(v) { const b = v.b, f = v.sx === 'f'; return `Victime : ${v.nom} ${v.pre}, ${v.age} ans, ${v.role ? (f ? 'actrice' : 'acteur') : STATUT[v.qui].toLowerCase()}. ${{ ok: 'Conscience normale, orientée', trouble: 'Confuse, réponses lentes', non: 'Inconsciente' }[b.c]}. Ventilation ${VENT[b.v].toLowerCase()}${b.fr ? `, fréquence ${b.fr}` : ''}. ${b.spo2 ? `Saturation ${b.spo2}, pouls ${b.fc}, tension ${b.ta}.` : 'Pas de pouls.'}${b.temp ? ` Température ${b.temp}.` : ''}${b.eva ? ` Douleur ${b.eva} sur 10.` : ''} ${v.pl} ${v.atcd}`; }
