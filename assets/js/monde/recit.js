/* L'histoire, dans l'ordre où elle s'est passée. Ce fichier dit quoi, dans quel ordre, et ce qui s'affiche sur quel mot.
   Une étape est soit un arrêt { l }, soit une saison { ch } : la caméra s’envole, son nom s’écrit, et l’on voyage sur la carte { carte } ou l’on écoute une phrase { dit }.
   { cle } : l'arrêt fait partie de la visite courte, celle qui montre l'essentiel. { long } : une saison que la visite courte saute. { hors } : le récit n'y passe pas, on y va soi-même.
   Le texte et les enregistrements du narrateur sont faits dans monde-src/voix (ecris-recit.py). */
export const RECIT = [
  { l: 'scope', hors: 1 },
  { ch: ['Dakar, Rouen', '2023 à 2025', 'depart'], carte: ['n-dakar', 'n-rouen'] },
  { l: 'carte', cle: 1 }, { l: 'auto' }, { l: 'fpga' },
  { ch: ['Bordeaux', 'Automne 2025', 'echantillons'], carte: ['n-bordeaux'] },
  { l: 'drone' }, { l: 'stm32' }, { l: 'rpi', cle: 1 }, { l: 'sumo' }, { l: 'identif' },
  { ch: ['L’hiver', 'Janvier et février 2026', 'echelon'], dit: 'n-hiver' },
  { l: 'banc' }, { l: 'licence' }, { l: 'regul' },
  { ch: ['Les ondes', 'Mars 2026', 'modulation'], dit: 'n-ondes' },
  { l: 'modulation' }, { l: 'radio' }, { l: 'coffre', cle: 1 }, { l: 'geo' }, { l: 'vna' },
  { ch: ['Le stage', '7 avril au 12 juin 2026', 'pure'], carte: ['n-gradignan'] },
  { l: 'exail', cle: 1 },
  { ch: ['L’automne', '2026', 'trame'], dit: 'n-automne' },
  { l: 'sql' }, { l: 'tri', cle: 1 }, { l: 'jrc', cle: 1 }, { l: 'cv' }, { l: 'puces' },
  { ch: ['Et le reste du temps', 'Passions et bénévolat', 'coeur'], long: 1 },
  { l: 'passions' }, { l: 'cop1' }, { l: 'contact', cle: 1 }
];
/* les arrêts et les dix-neuf projets, dans ce même ordre */
export const ORDRE = RECIT.filter(e => e.l).map(e => e.l);
export const PROJETS19 = ORDRE.filter(id => !['scope', 'licence', 'cv', 'puces', 'passions', 'cop1', 'contact'].includes(id));
/* le chapitre et la date de chaque arrêt, pour sa fiche */
export const QUAND = { carte: 'Rouen, 2025', auto: 'Rouen, 2025', fpga: 'Rouen, 2025', drone: 'Bordeaux, 2025', stm32: 'Novembre 2025', rpi: 'Novembre 2025', sumo: 'Bordeaux, 2025', identif: 'Décembre 2025', banc: 'Janvier 2026', licence: '19 janvier 2026', regul: 'Février 2026', modulation: 'Mars 2026', radio: 'Mars 2026', coffre: 'Mars 2026', geo: 'Mars 2026', vna: '27 mars 2026', exail: '7 avril au 12 juin 2026', sql: 'Automne 2026', tri: 'Automne 2026', jrc: 'Automne 2026' };

/* ce qui arrive pendant une phrase. Chaque élément attend son mot : m : le mot à atteindre (le nième s'il revient) ;
   c : le souvenir que le bras va chercher (le nom de l'image ou du film) ; mot : un chiffre ou un nom technique écrit en lumière ; fait : un geste de la mise en scène (monde.js, FAITS) */
const c = (m, i, n) => ({ m, c: i, n }), mot = (m, t, o) => ({ m, mot: t, ...o }), fait = (m, f) => ({ m, fait: f });
export const CASES = {
  'n-taille': [c('bras', 'rpi-servos'), c('antenne', 'radio-1'), c('coffre', 'coffre-1'), fait('éteint', 'panne')],
  'n-dakar': [mot('quatre', '4 213 km')],
  'n-carte': [c('robot', 'carte-9'), mot('batterie', 'Batterie'), mot('vitesse', 'Vitesse des roues'), c('dessinée', 'carte-1'), c('percée', 'fab-gravure'), c('soudée', 'carte-6')],
  'n-auto': [c('industrielle', 'auto-10'), c('câbler', 'auto-1'), c('programmer', 'auto-3'), mot('automate', 'Grafcet, Ladder')],
  'n-fpga': [c('puce', 'fpga'), mot('décrit', 'VHDL')],
  'n-drone': [c('drone', 'drone-5'), mot('dixièmes', '0,7 s'), c('mesure', 'drone-1'), c('correcteurs', 'drone-2'), mot('correcteurs', 'PID')],
  'n-stm32': [c('carte', 'stm32-1'), mot('Quarante', '44 100 / s')],
  'n-rpi': [c('bras', 'rpi-1'), c('octets', 'rpi-2'), mot('complet', '4 octets par ordre'), c('obéit', 'rpi-servos'), fait('copies', 'salut')],
  'n-sumo': [c('robot', 'sumo-2'), c('règle', 'sumo-3')],
  'n-identif': [c('moteur', 'identif-1'), mot('Vingt', '29,2 ms'), c('prédire', 'identif-2')],
  'n-banc': [c('courbe', 'banc-1'), mot('vingt', '20 mesures'), c('programme', 'banc-6'), c('regardent', 'banc-balayage')],
  'n-licence': [mot('certificat', 'N° 37059')],
  'n-regul': [c('moteur', 'regul-3'), c('correcteur', 'regul-6'), mot('correcteur', 'Correcteur PI')],
  'n-modulation': [c('onde', 'mod-banc'), c('écran', 'mod-1')],
  'n-radio': [c('antenne', 'radio-1'), mot('direction', '144 MHz'), c('mètre', 'radio-2')],
  'n-coffre': [c('clé', 'coffre-2'), c('capte', 'coffre-3'), c('oui', 'coffre-1')],
  'n-geo': [c('cartes', 'geo-3'), c('vérifier', 'geo-1')],
  'n-vna': [c('composant', 'vna-3'), c('mesurent', 'vna-4'), c('identifient', 'vna-1'), mot('partage', 'Diviseur de Wilkinson')],
  'n-stage1': [c('lasers', 'exail-2'), c('alimentations', 'exail-7')],
  'n-stage2': [c('trente', 'bornes')],
  'n-stage3': [c('recommence', 'exail-6')],
  'n-stage4': [c('montées', 'exail-15'), c('mesurées', 'exail-16'), mot('verte', 'Vérifié : KTH'), c('signature', 'exail-3')],
  'n-stage5': [c('signaux', 'exail-10'), c('commande', 'exail-22'), mot('Cent', '110 MHz')],
  'n-stage6': [c('livrés', 'exail-21'), c('toujours', 'attestation-exail')],
  'n-sql': [c('base', 'sql'), mot('soixante', '77 produits')],
  'n-tri': [c('ligne', 'tri-1'), c('trieur', 'tri-2'), c('règle', 'tri-3'), mot('règle', '1 carton à la fois'), c('roule', 'tri-montage')],
  'n-tri2': [c('armoire', 'tri-11'), c('automate', 'tri-12'), c('pages', 'tri-13')],
  'n-jrc': [c('jeu', 'jrc-1'), mot('milliseconde', '1 ms'), c('puce', 'jrc-2'), mot('2027', '2027 ?'), c('fonctionne', 'jrc-5')],
  'n-puces': [mot('Concevoir', 'Concevoir'), mot('vérifier', 'Vérifier'), mot('maintenir', 'Maintenir'), mot('implanter', 'Implanter')],
  'n-cop1': [c('bénévole', 'cop1-equipe'), c('cagettes', 'cop1-02'), c('étudiants', 'cop1-04')]
};

/* ---------- onze documents cachés à bord : la page où se vérifie ce que dit le narrateur ----------
   ou : l'arrêt près duquel la feuille est posée ; p : sa place sur la table [x, y, angle] ; dit : ce qu'on entend ; ecrit : ce qu'on lit dans le document */
export const PIECES = [
  { id: 'sae2', ou: 'carte', p: [-39.5, 5, 18], nom: 'Rapport technique, SAÉ 2', page: 4, pdf: 'rapport-sae2-carte', dit: 'Votre guide la porte sur son dos.', ecrit: 'une carte électronique de signalisation, destinée à être intégrée dans un robot mobile' },
  { id: 'multiplexe', ou: 'fpga', p: [73.4, 22.4, -14], nom: 'Calculs d’affichage multiplexé', page: 1, pdf: 'calculs-affichage-multiplexe', dit: 'Celui-ci allume ses chiffres un par un, trop vite pour l’œil.', ecrit: 'Les calculs écrits à la main, avant la première ligne de VHDL.', note: 1 },
  { id: 'aop', ou: 'drone', p: [73.8, -37.5, 30], nom: 'Compte rendu, asservissement d’un drone', page: 6, pdf: 'compte-rendu-aop-drones', dit: 'Ce drone obéit avec sept dixièmes de seconde de retard.', ecrit: 'un retard pur (T) de 0,7 seconde (latence système)' },
  { id: 's3', ou: 'identif', p: [-120.6, -2, -20], nom: 'Compte rendu d’automatique, semestre 3', page: 11, pdf: 'cr-automatique-s3', dit: 'Alors on lui envoie un ordre, et on chronomètre sa réaction. Vingt-neuf millisecondes.', ecrit: 'Gain statique K = 10.44. Constante de temps Tau = 29.2 ms' },
  { id: 'banc', ou: 'banc', p: [110.5, -37.5, 20], nom: 'Compte rendu, banc de mesure sous Python', page: 10, pdf: 'compte-rendu-banc-python', dit: 'Avec son binôme, il écrit plutôt un programme qui commande les appareils.', ecrit: 'Tracé du courant I en fonction de la tension V' },
  { id: 'anfr', ou: 'licence', p: [-121, -30, 25], nom: 'Certificat radioamateur, ANFR', page: 1, pdf: 'certificat-radioamateur-anfr', dit: 'Le dix-neuf janvier, il obtient son certificat de radioamateur.', ecrit: 'Certificat d’opérateur des services d’amateur, n° 37059' },
  { id: 's4', ou: 'regul', p: [-87.5, -7.5, -16], nom: 'Compte rendu d’automatique, semestre 4', page: 9, pdf: 'cr-automatique-s4', dit: 'Avec le bon correcteur, regardez : il remonte.', ecrit: 'la régulation maintient fermement l’objectif rotatif et compense instantanément la distorsion' },
  { id: 'vna', ou: 'vna', p: [102.6, 36.5, 12], nom: 'Compte rendu, mesures au VNA', page: 7, pdf: 'compte-rendu-vna', dit: 'Ils le mesurent, fréquence après fréquence, et ils l’identifient', ecrit: 'pour les deux analyses de S21 qui ont été faites, les valeurs sont très proches' },
  { id: 'wilkinson', ou: 'vna', p: [121.5, 42, -20], nom: 'Datasheet du diviseur de Wilkinson', page: 1, pdf: 'datasheet-wilkinson', dit: 'Il ne restait plus qu’à écrire sa fiche technique.', ecrit: 'S21 (Transmission) : -3.56 dB (très stable sur la bande)' },
  { id: 'stage', ou: 'exail', p: [-37, 38.5, -24], nom: 'Rapport de stage chez Exail', page: 16, pdf: 'rapport-stage-exail', dit: 'Il les fait un par un, avec soin, jusqu’au dernier… Du mauvais côté.', ecrit: 'j’ai soudé les 36 connecteurs bananes sur le mauvais côté' },
  { id: 'attestation', ou: 'voyage', p: [10, -57, -20], nom: 'Attestation de fin de stage', page: 1, pdf: 'attestation-stage-exail', dit: 'Dix semaines de stage chez Exail, à Gradignan.', ecrit: 'A effectué un stage du 07/04/26 au 12/06/26' }
];
