# PC secours

Simulation du poste de commandement des secours d'un parc de spectacles, inspiré du Puy du Fou. Projet personnel, non officiel. Les personnes et les incidents sont fictifs. Il ne remplace ni les protocoles en vigueur ni une formation.

## Mettre la simulation en ligne

1. Créez un dépôt sur GitHub, par exemple `pc-secours`.
2. « Add file », puis « Upload files », et déposez **le contenu** de ce dossier. `index.html` doit être à la racine.
3. « Settings », « Pages », source « Deploy from a branch », branche `main`, dossier `/ (root)`.
4. Après une à deux minutes, le jeu est sur `https://VOTRE-COMPTE.github.io/pc-secours/`.

Aucune compilation. Le jeu s'ouvre aussi d'un double-clic sur `index.html`, mais le micro demande la version en ligne.

## Utiliser

- La bande de couleur en haut indique toujours la prochaine chose à faire.
- Un agent annonce « PC pour Nathan ». Répondez, écoutez, dites « Bien reçu », puis notez son statut, sa position et son canal.
- Un secouriste en route vers un spectacle passe sur le canal de ce spectacle, que les placeurs écoutent aussi. Appelez-le dessus, puis poursuivez sur le canal Secours, réservé aux secouristes. Réglages permet de choisir s'il change de canal de lui-même ou à votre demande.
- « Demander de changer de canal » se trouve dans un échange radio et dans la page Équipe.
- Une alerte arrive : ouvrez l'intervention, indiquez le lieu, engagez le secouriste le plus proche d'après vos positions.
- Notez l'identité et le bilan transmis, choisissez l'orientation. Pour le SAMU, envoyez la sécurité à l'accès secours.
- Vous créez les fiches vous-même, dans la partie Interventions. À l'étape « Qui envoyer », la personne qui a annoncé l'intervention est proposée en premier. Si le lieu noté est faux, les secours ne trouvent personne : corrigez-le.
- Vers l'infirmerie, choisissez : à pied, golfette (victime assise) ou ambulance (victime allongée). Un secouriste refuse un transport inadapté. Les véhicules attendent à l'infirmerie sans conducteur : vous désignez un secouriste, en poste ou non, qui va les chercher. L'équipe médicale se déclenche depuis la fiche ou la page Équipe, avant ou après le bilan. Elle a sa golfette et répond sur le canal Médecin. Vitesses et délais : `MOYENS` dans `js/config.js`.
- **Réalisme** : chaque partie se coupe dans Réglages (prise de poste et passation, radio imparfaite, bilans évolutifs, pauses, imprévus, matériel, météo, régie, appelants difficiles, événement majeur).
- **Exercices ciblés** : un cas précis, à recommencer autant que vous voulez. **Mes progrès** compare vos services, dans ce navigateur.
- **Poste formateur** : menu du jeu, « Poste formateur ». Un QR code et un code à 6 chiffres relient un téléphone ou un autre ordinateur (`formateur.html`). Le jeu doit être ouvert depuis son adresse en ligne. La mise en relation passe par le service public gratuit de PeerJS (`LIAISON` dans `js/config.js` pour en changer), puis les échanges vont directement d'un appareil à l'autre. Certains réseaux d'entreprise la bloquent.
- Zones d'ombre radio, défibrillateurs, repères et événements majeurs : tout est fictif et se modifie dans `js/evenements.js`.
- Les caméras montrent la situation réelle. L'affluence suit le programme : file avant un spectacle, vague à la sortie, restaurants pleins à midi, entrée chargée le matin et le soir. Le bouton « Caméra » d'une fiche ouvre la vue la plus proche. Un agent en déplacement apparaît aussi quand son trajet passe à moins de 45 m d'un lieu filmé. Les décors sont dessinés d'après des photos publiques des lieux ; l'emplacement des caméras est imaginaire.
- Onglet Planning : un secouriste par séance, modifiable jusqu'au dernier moment. Un changement se transmet à la radio ou par le bouton « Transmettre sans radio ». Entre deux séances, le secouriste repasse par le PC, sauf s'il n'en a pas le temps.
- Relevés des placeurs (onglet Visiteurs) : ils annoncent sur le canal du spectacle le remplissage, la fermeture et sa couleur (vert, jaune, rouge, violet, noir). Les relevés remplis par le PC font l'affluence finale du compte rendu. Une fermeture noire demande la sécurité.
- La fréquentation du jour (calme, normale, forte ou au hasard) se choisit au démarrage.
- « Autre écran », dans les caméras, ouvre une caméra ou la grille dans une fenêtre séparée, ou les envoie sur un téléphone (QR code ou code à 6 chiffres, avec PeerJS). Adresse directe sur le téléphone : `index.html#cameras`.
- Onglet Visiteurs : comptage simulé des passages et du remplissage des spectacles. Les capacités (`PLACES`) sont les chiffres arrondis publiés par le parc, les visiteurs par jour (`VISITEURS_JOUR`) sont inventés. Les deux se règlent dans `js/config.js`.
- Onglet Écrans : dix panneaux d'information, visibles aux caméras, commandés un par un, par groupe ou tous ensemble. Emplacements et groupes : `ECRANS` et `GROUPES_ECRANS` dans `js/config.js`. Le public réagit aux messages. « Accès terminé » est demandé par les placeurs : d'abord loin du spectacle (temps de marche), puis partout quand c'est plein. Affiché trop tôt et trop près, il fait perdre des spectateurs.
- Les caméras sont rendues en 3D : matériaux en relief, ombres du soleil selon l'heure et la saison, occlusion ambiante, reflets, météo et nuit éclairée. La qualité s'ajuste seule à l'ordinateur ; elle se règle dans Réglages, Caméras. Sans carte graphique, l'ancien dessin prend le relais. Pour que Chrome utilise la 3D, l'accélération graphique doit être activée dans ses paramètres, rubrique Système.
- Réglages, « Fréquence des interventions » : de « Aucune » à une toutes les 5 minutes, modifiable en cours de service.
- **Sécurité incendie** (onglet Incendie) : plus de 200 détecteurs, capteurs et boutons manuels, sur une carte où l'on voit et gère chaque élément. Quand un détecteur sonne, envoyez un équipier lever le doute à la radio (canal Incendie). Sans vérification dans le délai (5 minutes, réglable), l'évacuation part seule. Un petit feu s'éteint à l'extincteur ; un feu développé demande l'évacuation et les pompiers. Certains feux ne se voient qu'aux caméras : bouton « Alarme incendie » sur l'image. Réarmer sans vérifier fait sonner de nouveau si la cause est toujours là. Lieux, éléments, équipiers et délais : `DETECTION`, `MODELES_DET`, `POSTES_INC` et `INCENDIE` dans `js/config.js`. Installation et délais fictifs.
- En fin de service, un compte rendu donne les délais, la conformité et la main courante.
- Vous pouvez tout dire au clavier, ou au micro en maintenant « Parler » ou la barre Espace (Chrome ou Edge) : « Nathan pour le PC », « Votre position ? », « Répétez », « Passez sur le canal Secours », « Prenez le poste des Vikings », « Accompagnez la victime à l'infirmerie ».

## Modifier

| Fichier | Contenu |
| --- | --- |
| `js/config.js` | Lieux, positions, caméras, horaires, équipe par défaut |
| `js/scenarios.js` | Interventions de secours et de sécurité, âges, circonstances. Une ligne `M(…)` par incident, faciles à ajouter |
| `js/moteur.js` | Règles, déplacements, procédure radio, évaluation |
| `js/moyens.js` | Golfette, ambulance, équipe médicale |
| `js/incendie.js` | Détection, levée de doute, évacuation, onglet et carte incendie |
| `js/evenements.js` | Météo, défibrillateurs, repères, événements majeurs |
| `js/realisme.js` | Prise de poste, radio, bilans évolutifs, équipe, régie, appelants |
| `js/majeur.js` | Événement majeur : tri, renforts, évacuations |
| `js/formation.js` | Exercices, frise, progrès |
| `js/formateur.js`, `js/liaison.js`, `formateur.html` | Poste formateur et liaison entre appareils |
| `js/lib/` | PeerJS et qrcode-generator, licence MIT |
| `js/cameras.js` | Images des caméras |
| `js/mur.js` | Mur d'images, fenêtre séparée, caméras à distance |
| `js/planning.js` | Planning des secouristes |
| `js/releves.js` | Annonces des placeurs et relevés |
| `js/flux.js` | Comptage des visiteurs |
| `js/ecrans.js` | Écrans d'information et leurs messages |
| `js/rendu3d.js` | Moteur de rendu 3D (WebGL 2) |
| `js/geo3d.js` | Volumes : bâtiments, végétation, personnes, véhicules |
| `js/cameras3d.js` | Lumière, météo et mise en scène des caméras 3D |
| `js/decors.js` | Décor de chaque lieu filmé |
| `js/radio.js` | Sons de la radio, IA |
| `js/voix.js` | Voix, effet radio, micro |
| `js/voix-moteur.js` | Synthèse vocale Piper, en tâche de fond |
| `js/interface.js`, `css/style.css` | Affichage |
| `js/apparence.js`, `css/apparences.css` | Apparences au choix et logo. Le logo se charge dans le jeu (Menu, Apparence) et reste dans le navigateur : ne le déposez pas dans le dépôt |

Le plus simple pour les positions : Réglages, « Déplacer les points », puis « Copier la configuration » et collez le résultat dans `js/config.js`.

À vérifier : la position du PC, de l'accès secours et du Premier Royaume, et l'heure du Mystère de Noël.

## IA (facultative)

Sans IA, tout fonctionne avec des dialogues écrits. L'IA ajoute les questions libres à la radio et le débriefing.

- **Ollama**, gratuit, sur votre PC : installez Ollama, lancez `ollama pull mistral-nemo`, puis autorisez le site avec la variable d'environnement `OLLAMA_ORIGINS=https://VOTRE-COMPTE.github.io` et redémarrez Ollama. Le bouton « Tester l'IA » des Réglages indique ce qui bloque.
- **API Claude**, payante : collez votre clé dans Réglages. Elle reste dans votre navigateur.

N'écrivez jamais une clé, ni le nom d'un vrai collègue ou d'une vraie victime, dans les fichiers du dépôt : il peut être public.

## Voix de la radio

Dans Réglages, « Voix de la radio », deux choix :

- **Voix du navigateur** : le jeu prend d'abord les voix naturelles. Microsoft Edge en propose plusieurs en français. Le souffle et les clics s'ajoutent autour de la parole.
- **Voix naturelles Piper** : la voix elle-même passe dans l'effet radio. Chaque voix se télécharge une fois (63 à 77 Mo) et reste dans le navigateur. Il faut ouvrir le jeu en ligne (GitHub Pages), pas depuis le disque.

Les voix ne sont pas dans ce dépôt : le navigateur les prend sur https://huggingface.co/rhasspy/piper-voices. Licences indiquées par leurs auteurs : Siwis CC BY 4.0, Jessica et Pierre (UPMC) CC BY-SA 4.0, Tom AGPL v3. Pour Gilles, voir sa fiche sur cette même page. Le moteur utilise onnxruntime-web et @diffusionstudio/piper-wasm, chargés depuis jsDelivr.

## Carte

Fond de carte redessiné à partir des données © les contributeurs d'OpenStreetMap, données sous licence ODbL : https://www.openstreetmap.org/copyright
