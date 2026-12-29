# Portfolio — Kouthieye Thiaw

Étudiant en 3ᵉ année de BUT GEII, parcours Électronique et Systèmes Embarqués, à l’IUT de Bordeaux.

**En ligne : https://kouthieye-thiaw.github.io/** (GitHub Pages, branche `main`)

## Contenu

| Fichier | Rôle |
| --- | --- |
| `index.html` | le portfolio : projets, trois univers (énergie, électronique, automatisme), compétences, certifications, parcours, engagement, passions, CV, contact |
| `cv.html` · `Kouthieye_Thiaw_CV.pdf` | le CV A4 et son export PDF |
| `assets/js/data.js` | les projets : textes, images, vidéos, documents |
| `assets/js/main.js` · `assets/js/pcb.js` | les animations (GSAP, ScrollTrigger, Lenis) |
| `assets/js/monde/` · `assets/css/monde.css` | le Vogue Merry, monde ouvert de l’accueil (Three.js) : `monde` pour la visite, `recit` pour l’ordre de l’histoire, les images appelées par le narrateur et les documents cachés, `lieux` pour les 27 arrêts, `souvenirs` pour les deux bras qui présentent les photos, films et schémas de chaque projet, `portique` pour les tringles et les pinces où elles s’accrochent, `mur` pour leur texture commune, `dossier` pour les mêmes bras dans la fiche d’un projet, `planche` pour les saisons et les mots écrits en lumière, `pieces` et `visionneuse` pour les onze documents, `ecrans` pour les appareils, `robot` pour la conduite et la caméra, `scene`, `matiere` et `image` pour la lumière et le rendu, `air` pour le sable, la neige et les feuilles qui accompagnent trois des saisons, `son` pour la voix et la musique, `epilogue` et `voile` pour la fin |
| `assets/monde/` | la géométrie, la lumière précalculée, le relief, les bras, les tracés des schémas, la voix, la musique de fin, les pages des documents cachés et la voile de photos du Vogue Merry |
| `assets/js/lab/` · `assets/css/lab.css` | la visite 3D (Three.js) : `scope-core` et `scope3d` pour l’oscilloscope réglable, `rooms` pour les salles, `projects` pour les 19 visites de projet, `stage` pour le moteur, `kit` pour les pièces |
| `assets/js/univers.js` | les trois univers : vignettes animées (SVG, CSS, SMIL), projets, TP et photos |
| `assets/css/` | les styles |
| `assets/img` · `assets/video` · `assets/pdf` | médias, rapports et certificat |

À l’arrivée, on choisit entre la visite courte (l’essentiel, sept arrêts) et toute l’histoire (les dix-neuf projets). Un oscilloscope s’allume, un robot de trois centimètres traverse une table de travail, le Vogue Merry, et un narrateur décrit chaque projet dans l’ordre où il a été fait : ce que c’est, ce qui coinçait, ce qui a marché. À chaque arrêt, deux bras sortent du bord de l’image, montent un petit portique et y accrochent toutes les preuves du projet, photos, films, courbes, programmes et schémas électriques, puis présentent celle dont on parle. Ces bras sont des copies du vrai, celui du projet Raspberry Pi : tôles d’aluminium rainurées, servomoteurs bleus, électroaimant. On peut prendre la barre à tout moment. Onze documents réels (rapports, comptes rendus, certificat, attestation) sont cachés près des objets : chacun s’ouvre à la page qui prouve ce que dit le narrateur. À la fin, le jour se lève, le générique passe, une voile de lin tombe devant la fenêtre et toutes les photos et tous les films du site viennent s’y épingler. « Lire le site » mène à la version classique, qui s’ouvre aussi seule sans WebGL 2, en économie de données, ou avec un lien direct (`#projet-…`).

Sans WebGL 2 (vieux navigateur, pilote graphique absent), le site s’affiche à plat : les salles deviennent de simples en-têtes et l’oscilloscope reste réglable.

Site statique, sans étape de build : chaque push sur `main` est publié par GitHub Pages. Aperçu en local :

```bash
python3 -m http.server 8000
```

Contact : thiawkouthieye@gmail.com
