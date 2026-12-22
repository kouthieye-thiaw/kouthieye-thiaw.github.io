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
| `assets/js/lab/` · `assets/css/lab.css` | la visite 3D (Three.js) : `scope-core` et `scope3d` pour l’oscilloscope réglable, `rooms` pour les salles, `projects` pour les 19 visites de projet, `stage` pour le moteur, `kit` pour les pièces |
| `assets/js/univers.js` | les trois univers : vignettes animées (SVG, CSS, SMIL), projets, TP et photos |
| `assets/css/` | les styles |
| `assets/img` · `assets/video` · `assets/pdf` | médias, rapports et certificat |

Sans WebGL 2 (vieux navigateur, pilote graphique absent), le site s’affiche à plat : les salles deviennent de simples en-têtes et l’oscilloscope reste réglable.

Site statique, sans étape de build : chaque push sur `main` est publié par GitHub Pages. Aperçu en local :

```bash
python3 -m http.server 8000
```

Contact : thiawkouthieye@gmail.com
