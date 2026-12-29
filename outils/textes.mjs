/* Les textes des pages qui ne viennent pas des fiches projet (assets/js/data.js). */

/* le nom de chaque projet en titre de page, puis en légende */
export const NOMS = {
  tri: 'Ligne de tri par poids', jrc: 'Module Joueur JRC', exail: 'Stage chez Exail Quantum Systems', sql: 'Base de données Northwind', radio: 'Antenne HB9CV et radiogoniométrie',
  modulation: 'Modulation d’amplitude', vna: 'Datasheet d’un diviseur de Wilkinson', coffre: 'Coffre-fort, analyse et rejeu de signal', geo: 'Géolocalisation entre cartes', drone: 'Drone Parrot, modélisation et PID',
  identif: 'Identification d’un moteur et d’un système thermique', regul: 'Régulation P et PI d’un moteur', banc: 'Banc de mesure automatisé en Python', sumo: 'Robot sumo autonome', stm32: 'Traitement du son sur STM32',
  rpi: 'Bras robotisé sur Raspberry Pi', carte: 'Carte de signalisation pour robot', fpga: 'Circuit logique sur FPGA', auto: 'Automatisme et armoires électriques'
};
export const COURTS = {
  tri: 'Tri par poids', jrc: 'Module Joueur JRC', exail: 'Stage Exail', sql: 'Base Northwind', radio: 'Antenne HB9CV', modulation: 'Modulation d’amplitude', vna: 'Datasheet RF', coffre: 'Coffre-fort', geo: 'Géolocalisation', drone: 'Drone Parrot',
  identif: 'Identification', regul: 'Régulation PI', banc: 'Banc en Python', sumo: 'Robot sumo', stm32: 'Son sur STM32', rpi: 'Bras robotisé', carte: 'Carte de signalisation', fpga: 'FPGA', auto: 'Armoires électriques'
};

/* les boucles calculées sous Blender, et les projets dont elles ouvrent la page */
export const BOUCLES = {
  jrc: { l: 1000, h: 800, projets: ['jrc'], alt: 'La carte Module Joueur en 3D : ses quatre LED s’allument tour à tour et ses boutons s’enfoncent.' },
  tri: { l: 800, h: 600, projets: ['tri'], alt: 'La ligne de tri en 3D : trois cartons sont pesés, puis partent à gauche, à droite ou tout droit.' },
  bras: { l: 800, h: 600, projets: ['rpi'], alt: 'Le bras robotisé en 3D : son électroaimant déplace une rondelle.' },
  moteur: { ton: 'energie', l: 800, h: 600, projets: ['regul'], alt: 'Le moteur à courant continu en 3D : son disque gradué tourne.' },
  robot: { l: 1280, h: 600, projets: [], alt: 'Le petit robot de la visite, la nuit, phares allumés.' }
};

/* la page d'accueil */
export const UNE = ['jrc', 'tri', 'exail', 'rpi', 'radio', 'carte'];
export const REELS = [['rpi', 0], ['carte', 0], ['modulation', 1], ['banc', 0], ['carte', 1], ['modulation', 0], ['rpi', 1]];      // projet, rang de la vidéo
export const PLANCHES = [['tri', 'tri-11'], ['jrc', 'jrc-2'], ['carte', 'carte-1']];
export const DOMAINES = [
  { id: 'electronique', nom: 'Électronique', boucle: 'bras', dit: 'Du schéma KiCad à la carte gravée et testée, du microcontrôleur au bras robotisé, jusqu’aux mesures RF au VNA.' },
  { id: 'energie', nom: 'Énergie', boucle: 'moteur', dit: 'Alimentations, machines tournantes, départs moteurs. Je simule, je câble sur banc et je mesure.' },
  { id: 'automatisme', nom: 'Automatisme', boucle: 'tri', dit: 'Ladder, Grafcet, réseau Modbus, régulation et scripts de mesure, du cahier des charges à la ligne qui tourne.' }
];

/* le parcours */
export const FORMATIONS = [
  { quand: '2025 à 2027', quoi: 'BUT GEII, parcours ESE', ou: 'IUT de Bordeaux', dit: 'Électronique et Systèmes Embarqués : RF, microcontrôleurs, informatique industrielle, bases de données.' },
  { quand: '2024 à 2025', quoi: 'BUT GEII, 1<sup>re</sup> année', ou: 'IUT de Rouen', dit: 'Électronique, électrotechnique et automatisme, avec les premières SAÉ de conception de cartes et de VHDL.' },
  { quand: '2022 à 2023', quoi: 'Baccalauréat sciences expérimentales (S2)', ou: 'Lycée Issa Laye, Dakar', dit: 'Mention Bien.' }
];
export const EXPERIENCES = [
  { quand: 'Avril à juin 2026', quoi: 'Stagiaire en électronique', ou: 'Exail Quantum Systems, Gradignan', dit: 'Sept alimentations bas bruit ±6 V et ±18 V pour les bancs de test des systèmes laser, puis un synthétiseur de fréquence AOM à base de DDS, piloté par une Raspberry Pi.', liens: [['projets/exail.html', 'Voir le projet'], ['assets/pdf/rapport-stage-exail.pdf', 'Rapport de stage'], ['assets/pdf/attestation-stage-exail.pdf', 'Attestation']] },
  { quand: 'Depuis décembre 2025', quoi: 'Bénévole', ou: 'COP1 Bordeaux', dit: 'Distributions alimentaires et communication de l’association.', liens: [['apropos.html#engagement', 'Voir en images']] },
  { quand: 'Depuis septembre 2025', quoi: 'Équipier polyvalent', ou: 'CROUS Bordeaux Aquitaine', dit: 'Rotation entre les postes du restaurant universitaire : plonge, service, rangement, caisse. J’y ai appris à gérer mon temps, le stress et les conflits.' },
  { quand: 'Juin à août 2025', quoi: 'Commis de cuisine', ou: 'Restaurant La Chaumière, Quettehou', dit: 'Entrées et desserts pendant le service, inventaire des stocks, surveillance de la chaîne du froid.' },
  { quand: '2022 à 2023', quoi: 'Caissier saisonnier', ou: 'Auchan, Dakar', dit: 'Tenue de caisse, accueil et mise en rayon.' }
];
export const COMPETENCES = [
  { nom: 'Concevoir', dit: 'Concevoir la partie matérielle et logicielle d’un système embarqué : schématique, routage, programmation bas niveau.', projets: ['sumo', 'carte', 'radio'] },
  { nom: 'Vérifier', dit: 'Mesurer, caractériser et valider un système avec les bons instruments, puis en certifier la conformité.', projets: ['vna', 'exail', 'geo', 'banc'] },
  { nom: 'Maintenir', dit: 'Suivre un système dans le temps : diagnostic, rétro-ingénierie, dépannage et amélioration.', projets: ['coffre', 'sql', 'auto', 'identif', 'regul'] },
  { nom: 'Implanter', dit: 'Mettre un système en place sur sa cible : programmer le microcontrôleur, faire dialoguer la carte et le PC, valider face au cahier des charges. C’est la compétence de 3<sup>e</sup> année.', projets: ['jrc'] }
];
export const OUTILS = [
  ['Conception électronique', 'Routage PCB, perçage, soudure, câblage, tests, rapport technique'],
  ['Programmation', 'C, C++, VHDL, Python, assembleur, SQL, Ladder, Grafcet'],
  ['CAO et outils', 'KiCad, Quartus, Automgen, STM32CubeMX, GNU Radio'],
  ['Simulation', 'PSIM, PSpice, LTspice, ModelSim, Atmel Studio, Proteus, Usimics'],
  ['Mesure et RF', 'VNA, analyseur de spectre, oscilloscope, multimètre, abaque de Smith, SDR, SCPI et pyvisa'],
  ['Électrotechnique', 'Schémas industriels, armoires électriques, départs moteurs asynchrones, préhabilitation électrique'],
  ['Automatique', 'Identification de systèmes, correcteurs P et PI, Bode et Nichols, Matlab et Simulink, commande numérique'],
  ['Bases de données', 'MySQL et MariaDB, phpMyAdmin, jointures et vues, mysql.connector, Linux et SSH'],
  ['Gestion de projet', 'Cahier des charges, Gantt, PERT, travail d’équipe']
];

/* à propos */
export const COP1 = [
  ['cop1-equipe', 'Toute l’équipe, le 13 février 2026', 'L’équipe des bénévoles COP1 réunie devant la banderole de l’association, après une distribution'],
  ['cop1-01', 'L’équipe du soir', 'Trois bénévoles COP1 en t-shirt blanc, pouces levés, dans la cave où ont lieu les distributions'],
  ['cop1-02', 'Les cagettes sont prêtes', 'Bénévoles COP1 derrière des cagettes de fruits et légumes prêtes pour la distribution'],
  ['cop1-03', 'Derrière le stand', 'Trois bénévoles derrière le stand, devant la banderole « solidarité pour les étudiants »'],
  ['cop1-04', 'Pendant la distribution', 'Un bénévole sert une étudiante pendant une distribution alimentaire'],
  ['cop1-05', 'Avec le t-shirt COP1', 'Deux bénévoles posent avec un t-shirt COP1']
];
export const PASSIONS = [
  ['multivers', 'Les comics', 'Fan de Spider-Verse et de l’univers Marvel.', 'Portrait de Kouthieye Thiaw imprimé en trame, comme une couverture de comic'],
  ['football', 'Le football', 'Un sport d’équipe, de la discipline, de l’endurance.', 'Dessin d’un ballon lancé devant un grand numéro 10'],
  ['cinema', 'Le cinéma', 'Des récits immersifs, et de quoi suivre la technique.', 'Dessin d’une ville violette sous une lune jaune, dans une bande de film'],
  ['lecture', 'La lecture', 'Des essais contemporains et de la science-fiction.', 'Dessin d’un livre ouvert près d’une fenêtre, sous la pluie'],
  ['manga', 'Le manga', 'Les shōnen, épiques et stratégiques.', 'Dessin d’un œil orange cerné de lignes de vitesse']
];

/* le terminal du projet Northwind : la vraie requête et le vrai menu */
export const TERMINAL = `<b>MariaDB [northwind]&gt;</b> SELECT c.CategoryName, COUNT(*) AS nombre,
    -&gt; MIN(p.Price) AS min, MAX(p.Price) AS max
    -&gt; FROM Products p JOIN Categories c USING (CategoryID)
    -&gt; GROUP BY c.CategoryName;
+----------------+--------+-----+-----+
| CategoryName   | nombre | min | max |
+----------------+--------+-----+-----+
| Beverages      |     12 |   5 | 264 |
| Condiments     |     12 |  10 |  44 |
| Confections    |     13 |   9 |  81 |
| Dairy Products |     10 |   3 |  55 |
| Grains/Cereals |      7 |   7 |  38 |
| Meat/Poultry   |      6 |   7 | 124 |
| Produce        |      5 |  10 |  53 |
| Seafood        |     12 |   6 |  63 |
+----------------+--------+-----+-----+
8 rows in set (0.00 sec)

<b>but@debian:~$</b> python3 produits03.py
=================================
          MENU PRODUITS
 0 - Quitter
 1 - Lister les catégories
 2 - Lister les produits d’une catégorie
 3 - Rechercher les produits par leur nom
 4 - Statistiques de ventes par année
                   Choix : <b>4</b>
 ID produit : <b>38</b>
 Statistiques annuelles, Côte de Blaye
 Année Mois : Chiffre
  1996   10 : 36960 €
  1997    1 : 26136 €`;
