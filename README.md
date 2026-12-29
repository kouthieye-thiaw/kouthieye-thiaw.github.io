# Portfolio — Kouthieye Thiaw

Étudiant en 3ᵉ année de BUT GEII, parcours Électronique et Systèmes Embarqués, à l’IUT de Bordeaux.

**En ligne : https://kouthieye-thiaw.github.io/** (GitHub Pages, branche `main`)

## Contenu

| Fichier | Rôle |
| --- | --- |
| `index.html` | la porte d’entrée : la visite en 3D du Vogue Merry |
| `accueil.html` | l’accueil du site, sans la visite : projets choisis, vidéos, domaines, schémas |
| `projets.html` · `projets/<projet>.html` | les 19 projets, puis une page chacun : vidéos, schémas, photos, ce qui a coincé |
| `galerie.html` | toutes les vidéos, tous les schémas, courbes et photos |
| `parcours.html` · `apropos.html` | formations, expériences, compétences, certifications ; présentation, bénévolat, passions |
| `cv.html` · `Kouthieye_Thiaw_CV.pdf` | le CV A4 et son export PDF |
| `assets/js/data.js` | les projets : textes, images, vidéos, documents |
| `outils/` | le générateur des pages (`pages.mjs`), les textes des autres pages (`textes.mjs`), les légendes (`images.json`), les coordonnées (`contact.json`) |
| `assets/css/site.css` · `assets/js/site.js` | le style des pages, les vidéos, la visionneuse, les filtres |
| `assets/boucles/` | cinq petites boucles rendues dans Blender : carte JRC, ligne de tri, bras, moteur, robot |
| `assets/js/porte.js` | le lien entre la visite et les pages : lancement, dossier d’un projet, bouton retour |
| `assets/js/monde/` · `assets/css/monde.css` | le Vogue Merry, monde ouvert de l’accueil (Three.js) : `monde` pour la visite, `recit` pour l’ordre de l’histoire, les images appelées par le narrateur et les documents cachés, `lieux` pour les 27 arrêts, `souvenirs` pour les deux bras qui présentent les photos, films et schémas de chaque projet, `portique` pour les tringles et les pinces où elles s’accrochent, `mur` pour leur texture commune, `dossier` pour les mêmes bras dans la fiche d’un projet, `planche` pour les saisons et les mots écrits en lumière, `pieces` et `visionneuse` pour les onze documents, `ecrans` pour les appareils, `robot` pour la conduite et la caméra, `scene`, `matiere` et `image` pour la lumière et le rendu, `air` pour le sable, la neige et les feuilles qui accompagnent trois des saisons, `son` pour la voix et la musique, `epilogue` et `voile` pour la fin |
| `assets/monde/` | la géométrie, la lumière précalculée, le relief, les bras, les tracés des schémas, la voix, la musique de fin, les pages des documents cachés et la voile de photos du Vogue Merry |
| `assets/js/lab/scope-core.js` | l’oscilloscope réglable de la visite |
| `assets/img` · `assets/video` · `assets/pdf` | médias, rapports et certificat |

## Modifier le site

Les pages sont générées : ne pas les retoucher à la main. Changer `assets/js/data.js` ou un fichier de `outils/`, puis :

```bash
node outils/pages.mjs
```

Le script réécrit les 24 pages et signale tout lien ou média manquant. `index.html` et `cv.html` s’éditent directement.

## La visite

À l’arrivée, on choisit entre la visite courte (l’essentiel, sept arrêts) et toute l’histoire (les dix-neuf projets). Un oscilloscope s’allume, un robot de trois centimètres traverse une table de travail, le Vogue Merry, et un narrateur décrit chaque projet dans l’ordre où il a été fait : ce que c’est, ce qui coinçait, ce qui a marché. À chaque arrêt, deux bras sortent du bord de l’image, montent un petit portique et y accrochent toutes les preuves du projet, photos, films, courbes, programmes et schémas électriques, puis présentent celle dont on parle. Ces bras sont des copies du vrai, celui du projet Raspberry Pi : tôles d’aluminium rainurées, servomoteurs bleus, électroaimant. On peut prendre la barre à tout moment. Onze documents réels (rapports, comptes rendus, certificat, attestation) sont cachés près des objets : chacun s’ouvre à la page qui prouve ce que dit le narrateur. À la fin, le jour se lève, le générique passe, une voile de lin tombe devant la fenêtre et toutes les photos et tous les films du site viennent s’y épingler. « Lire le site » mène aux pages, et le bouton retour du navigateur ramène à la visite, là où on l’avait laissée. Chaque page de projet propose l’inverse : « Voir ce projet en 3D » (`./?escale=<projet>`). Sans WebGL 2 ou en économie de données, la porte renvoie directement vers `accueil.html`.

Site statique : chaque push sur `main` est publié par GitHub Pages. Aperçu en local :

```bash
python3 -m http.server 8000
```

Contact : thiawkouthieye@gmail.com
