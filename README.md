# PC secours

Jeu de simulation du poste de commandement des secours d'un parc de spectacles, inspiré du Puy du Fou. Projet personnel, non officiel. Les personnes et les incidents sont fictifs. Il ne remplace ni les protocoles en vigueur ni une formation.

## Mettre le jeu en ligne

1. Créez un dépôt sur GitHub, par exemple `pc-secours`.
2. « Add file », puis « Upload files », et déposez **le contenu** de ce dossier. `index.html` doit être à la racine.
3. « Settings », « Pages », source « Deploy from a branch », branche `main`, dossier `/ (root)`.
4. Après une à deux minutes, le jeu est sur `https://VOTRE-COMPTE.github.io/pc-secours/`.

Aucune compilation. Le jeu s'ouvre aussi d'un double-clic sur `index.html`, mais le micro demande la version en ligne.

## Jouer

- La bande de couleur en haut indique toujours la prochaine chose à faire.
- Un agent annonce « PC pour Nathan ». Répondez, écoutez, dites « Bien reçu », puis notez son statut, sa position et son canal.
- Un secouriste en route vers un spectacle passe sur le canal de ce spectacle. Si votre tableau est faux, votre appel reste sans réponse.
- Une alerte arrive : ouvrez l'intervention, indiquez le lieu, engagez le secouriste le plus proche d'après vos positions.
- Notez l'identité et le bilan transmis, choisissez l'orientation. Pour une ambulance, envoyez la sécurité à l'accès secours.
- Un spectacle qui joue sans secouriste coûte des points.
- Vous pouvez tout dire au clavier, ou au micro en maintenant « Parler » ou la barre Espace (Chrome ou Edge) : « Nathan pour le PC », « Votre position ? », « Répétez », « Prenez le poste des Vikings », « Accompagnez la victime à l'infirmerie ».

## Modifier

| Fichier | Contenu |
| --- | --- |
| `js/config.js` | Lieux, positions, horaires, équipe par défaut |
| `js/scenarios.js` | Interventions de secours et de sécurité |
| `js/moteur.js` | Règles, déplacements, notation |
| `js/radio.js` | Voix, micro, sons, IA |
| `js/interface.js`, `css/style.css` | Affichage |

Le plus simple pour les positions : Réglages, « Déplacer les points », puis « Copier la configuration » et collez le résultat dans `js/config.js`.

À vérifier : la position du PC, de l'accès secours et du Premier Royaume, et l'heure du Mystère de Noël.

## IA (facultative)

Sans IA, tout fonctionne avec des dialogues écrits. L'IA ajoute les questions libres à la radio et le débriefing.

- **Ollama**, gratuit, sur votre PC : installez Ollama, lancez `ollama pull mistral`, puis autorisez le site avec la variable d'environnement `OLLAMA_ORIGINS=https://VOTRE-COMPTE.github.io` et redémarrez Ollama.
- **API Claude**, payante : collez votre clé dans Réglages. Elle reste dans votre navigateur.

N'écrivez jamais une clé, ni le nom d'un vrai collègue ou d'une vraie victime, dans les fichiers du dépôt : il peut être public.

## Carte

Fond de carte redessiné à partir des données © les contributeurs d'OpenStreetMap, données sous licence ODbL : https://www.openstreetmap.org/copyright
