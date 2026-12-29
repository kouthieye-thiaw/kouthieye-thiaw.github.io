/* Fabrique les pages du site à partir des projets (assets/js/data.js), des légendes (outils/images.json)
   et des coordonnées (outils/contact.json).
   Après une modification de l'un de ces fichiers : node outils/pages.mjs */
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { NOMS, COURTS, BOUCLES, UNE, REELS, PLANCHES, DOMAINES, COMPETENCES, OUTILS, FORMATIONS, EXPERIENCES, COP1, PASSIONS, TERMINAL } from './textes.mjs';

const ICI = join(dirname(fileURLToPath(import.meta.url)), '..'), lis = f => readFileSync(join(ICI, f), 'utf8');
const boite = { window: {} }; vm.runInNewContext(lis('assets/js/data.js'), boite);
const P = boite.window.PROJECTS, U = boite.window.UNIVERS, IMG = JSON.parse(lis('outils/images.json')), MOI = JSON.parse(lis('outils/contact.json'));
const parId = Object.fromEntries(P.map(p => [p.id, p])), SITE = 'https://kouthieye-thiaw.github.io/';

/* ---------- petits outils ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const virg = s => esc(s).replace(/ · /g, ', ').replace(/ — /g, ', ').replace(/ ([:;!?»%])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
const version = f => createHash('sha1').update(lis(f)).digest('hex').slice(0, 8);
const domaine = p => p.univers[0];
const nombre = (v, d = 0) => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });

/* taille réelle des images : la page garde leur place avant leur arrivée */
const tailles = new Map();
const taille = f => {
  if (tailles.has(f)) return tailles.get(f);
  const b = readFileSync(join(ICI, f)); let t = [800, 600];
  if (f.endsWith('.svg')) { const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(b.toString('utf8')); if (m) t = [Math.round(m[1]), Math.round(m[2])]; } else {
    const c = b.toString('latin1', 12, 16);
    if (c === 'VP8X') t = [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    else if (c === 'VP8 ') t = [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    else if (c === 'VP8L') { const n = b.readUInt32LE(21); t = [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  }
  tailles.set(f, t); return t;
};
const grande = n => 'assets/img/' + (/\.svg$/.test(n) ? n : n + '.webp');
const petite = n => { const s = 'assets/img/' + n + '-sm.webp'; return !/\.svg$/.test(n) && existsSync(join(ICI, s)) ? s : grande(n); };
const nomDe = im => (typeof im === 'string' ? im : im.src);

/* une image et ses deux tailles ; `sizes` dit la largeur affichée */
const image = (r, n, { alt = '', sizes = '(max-width: 700px) 100vw, 33vw', presse = false } = {}) => {
  const p = petite(n), g = grande(n), [w, h] = taille(p), [W] = taille(g);
  return `<img src="${r}${p}"${p !== g ? ` srcset="${r}${p} ${w}w, ${r}${g} ${W}w" sizes="${sizes}"` : ''} width="${w}" height="${h}" alt="${esc(alt)}"${presse ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
};

/* une boucle Blender : muette, sans fin, avec son bouton pause */
const boucle = (r, id, presse) => `<video class="boucle" data-boucle muted loop playsinline preload="${presse ? 'auto' : 'none'}" poster="${r}assets/boucles/${id}.webp" width="${BOUCLES[id].l}" height="${BOUCLES[id].h}" aria-label="${esc(BOUCLES[id].alt)}"><source src="${r}assets/boucles/${id}.webm" type="video/webm"><source src="${r}assets/boucles/${id}.mp4" type="video/mp4"></video><button type="button" class="pause" data-pause aria-label="Mettre l’animation en pause"><svg viewBox="0 0 16 16" aria-hidden="true"><path class="pause__stop" d="M5.5 3.5v9M10.5 3.5v9"/><path class="pause__va" d="M5 3l8 5-8 5z"/></svg></button>`;

/* une image qu'on agrandit */
const LOUPE = '<span class="loupe" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9"/></svg></span>';
/* la hauteur des rangées de photos est choisie pour que la dernière soit assez remplie et aille jusqu'au bord */
const rangees = L => {
  const large = 1312, jeu = 20, reste = haut => { let x = 0; for (const n of L) { const [W, H] = taille(grande(n)), l = Math.max(.64, W / H) * haut; x = x && x + jeu + l > large ? l : x + (x ? jeu : 0) + l; } return x / large; };
  const T = [300, 280, 320, 265, 340, 360, 250].map(h => [h, reste(h)]), [h, k] = T.find(t => t[1] > .82) || T.reduce((a, b) => (b[1] > a[1] ? b : a));
  return `class="rangees${k > .62 ? ' rangees--pleines' : ''}"${h !== 300 ? ` style="--haut:${h}px"` : ''}`;
};
const vue = (r, n, o = {}) => {
  const i = IMG[n] || { cap: o.cap || '', genre: 'photo' }, [W, H] = taille(grande(n)), plan = i.genre !== 'photo' && i.genre !== 'document';
  return `<figure class="vue${plan ? ' vue--plan' : ''}${plan && H > W * 1.1 ? ' vue--haute' : ''}${i.grand && o.pleine ? ' vue--pleine' : ''}${i.nuit ? ' vue--nuit' : ''}${o.rangee && W / H > 1.15 ? ' vue--large' : ''}"${o.rangee ? ` style="--k:${Math.max(.64, W / H).toFixed(3)}"` : ''}>
          <button type="button" data-vue="${r}${grande(n)}" data-l="${W}" data-h="${H}" data-nom="${esc(n.replace(/\.svg$/, ''))}" data-cap="${virg(i.cap)}"${o.projet ? ` data-projet="${o.projet}" data-page="${r}projets/${o.projet}.html"` : ''} aria-label="Agrandir : ${virg(i.cap)}">${image(r, n, { sizes: i.grand && o.pleine ? '(max-width: 1440px) 94vw, 1312px' : o.sizes })}${plan ? LOUPE : ''}</button>
          <figcaption>${virg(i.cap)}${o.projet ? ` <a href="${r}projets/${o.projet}.html">${esc(COURTS[o.projet])}</a>` : ''}</figcaption>
        </figure>`;
};

const LIRE = '<span class="lire" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg></span>';
const film = (r, v, o = {}) => `<figure class="film${o.debout ? ' film--debout' : ''}">
          <div class="film__cadre" data-film><video src="${r}${v.src}" poster="${r}${v.poster}" controls playsinline preload="none" data-nom="${v.src.split('/').pop().replace(/\.\w+$/, '')}" data-cap="${virg(v.label)}" aria-label="${virg(v.label)}"></video>${LIRE}</div>
          <figcaption>${virg(v.label)}${o.projet ? ` <a href="${r}projets/${o.projet}.html">${esc(COURTS[o.projet])}</a>` : ''}</figcaption>
        </figure>`;

const carte = (r, p) => `<a class="carte" href="${r}projets/${p.id}.html" data-domaines="${p.univers.join(' ')}">
          <span class="mat mat--${domaine(p)}${/\.svg$/.test(p.cover) ? ' mat--dessin' : p.coverFit ? ' mat--dessin mat--entier' : ''}">${image(r, p.cover, { alt: p.alt, sizes: '(max-width: 640px) 100vw, (max-width: 1080px) 50vw, 33vw' }).replace('<img ', `<img style="view-transition-name:p-${p.id}${p.coverPos ? `;object-position:${p.coverPos}` : ''}" `)}</span>
          <span class="carte__nom">${esc(NOMS[p.id])}</span>
          <span class="carte__dit">${virg(p.short)}</span>
        </a>`;

/* ---------- le cadre commun ---------- */
const MENU = [['projets.html', 'Projets'], ['galerie.html', 'En images'], ['parcours.html', 'Parcours'], ['apropos.html', 'À propos'], ['cv.html', 'CV']];
const ICONE = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23001011'/%3E%3Ccircle cx='16' cy='16' r='5' fill='%23fd5321'/%3E%3C/svg%3E`;
const page = ({ fichier, titre, dit, corps, og = 'assets/img/og-vogue-merry.jpg', classe = '' }) => {
  const r = fichier.includes('/') ? '../' : '', ici = fichier.startsWith('projets/') ? 'projets.html' : fichier;
  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(titre)}</title>
  <meta name="description" content="${esc(dit)}">
  <meta name="theme-color" content="#fcfbf8">
  <link rel="canonical" href="${SITE}${fichier}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="fr_FR">
  <meta property="og:title" content="${esc(titre)}">
  <meta property="og:description" content="${esc(dit)}">
  <meta property="og:url" content="${SITE}${fichier}">
  <meta property="og:image" content="${SITE}${og}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="${ICONE}">
  <link rel="preload" href="${r}assets/fonts/geist.woff2" as="font" type="font/woff2" crossorigin>
  <script>addEventListener('unhandledrejection', function (e) { if (e.reason && /ViewTransition/.test(e.reason.message)) e.preventDefault(); }); // un fondu sauté par le navigateur n'est pas une erreur</script>
  <link rel="stylesheet" href="${r}assets/css/site.css?v=${version('assets/css/site.css')}">
  <script type="module" src="${r}assets/js/site.js?v=${version('assets/js/site.js')}"></script>
</head>
<body${classe ? ` class="${classe}"` : ''}>
  <a class="saut" href="#contenu">Aller au contenu</a>
  <header class="tete">
    <a class="tete__nom" href="${r}accueil.html"${fichier === 'accueil.html' ? ' aria-current="page"' : ''}>Kouthieye Thiaw</a>
    <nav class="tete__nav" aria-label="Pages du site">
      ${MENU.map(([u, n]) => `<a href="${r}${u}"${u === ici ? ' aria-current="page"' : ''}>${n}</a>`).join('\n      ')}
    </nav>
    <a class="bouton bouton--feu tete__visite" href="${r || './'}">Visite 3D</a>
  </header>
  <main id="contenu"${corps.attr || ''}>
${corps.html || corps}
  </main>
  <footer class="pied" id="contact">
    <div class="bord pied__in">
      <div>
        <h2>Une question sur un projet&nbsp;? Écrivez-moi.</h2>
        <p>Je suis à Bordeaux, mobile dans toute la France.</p>
        <p class="pied__mail"><a href="mailto:${MOI.mail}">${MOI.mail}</a> <button type="button" class="bouton bouton--clair" data-copie="${MOI.mail}">Copier l’adresse</button></p>
      </div>
      <ul class="pied__liens">
        <li><a href="tel:${MOI.tel}">${MOI.telDit}</a></li>
        <li><a href="${MOI.linkedin}" target="_blank" rel="noopener">LinkedIn</a></li>
        <li><a href="${r}Kouthieye_Thiaw_CV.pdf" download>CV en PDF</a></li>
      </ul>
      <nav class="pied__nav" aria-label="Pages du site, en bas">
        <a href="${r}accueil.html">Accueil</a>
        ${MENU.map(([u, n]) => `<a href="${r}${u}">${n}</a>`).join('\n        ')}
        <a href="${r || './'}">Visite 3D</a>
      </nav>
    </div>
  </footer>
</body>
</html>
`;
  mkdirSync(dirname(join(ICI, fichier)), { recursive: true });
  writeFileSync(join(ICI, fichier), html); return fichier;
};
const titre2 = (t, lien) => `<div class="titre"><h2>${t}</h2>${lien ? `<a class="lien" href="${lien[0]}">${lien[1]}</a>` : ''}</div>`;

/* ---------- la page d'un projet ---------- */
const MOTS = { schema: ['Schéma', 'Schémas'], vue: ['Vue 3D', 'Vues 3D'], courbe: ['Courbe', 'Courbes'], code: ['Code', 'Code'] };
const intitule = L => { const g = ['schema', 'vue', 'courbe', 'code'].map(k => [k, L.filter(n => IMG[n].genre === k).length]).filter(x => x[1]).map(([k, n], i) => { const m = MOTS[k][n > 1 ? 1 : 0]; return i && !/3D/.test(m) ? m.toLowerCase() : i ? m[0].toLowerCase() + m.slice(1) : m; }); return g.length > 1 ? g.slice(0, -1).join(', ') + ' et ' + g[g.length - 1] : g[0]; };
const colonnes = n => (n === 1 ? 'une' : n === 2 || n === 4 ? 'deux' : 'trois');

const projet = (p, k) => {
  const r = '../', av = P[(k + P.length - 1) % P.length], ap = P[(k + 1) % P.length], loop = Object.keys(BOUCLES).find(b => BOUCLES[b].projets.includes(p.id));
  const folios = ((p.schema && p.schema.folios) || []).map(nomDe), tout = p.images.map(nomDe), plans = tout.filter(n => MOTS[IMG[n].genre] && !IMG[n].photos && !(n === p.cover && !loop)), photos = tout.filter(n => (IMG[n].genre === 'photo' || IMG[n].photos) && !(n === p.cover && !loop)), papiers = tout.filter(n => IMG[n].genre === 'document');
  const f = p.figures.map(x => `<li><b>${x.p || ''}${nombre(x.v, x.d)}${x.u ? (x.u === '°' ? '°' : `&nbsp;${esc(x.u)}`) : ''}</b> ${virg(x.l)}</li>`).join('\n            ');
  const html = `    <header class="une une--${(loop && BOUCLES[loop].ton) || domaine(p)}">
      <div class="bord une__in">
        <div class="une__dit">
          <a class="lien une__retour" href="${r}projets.html" data-hors-visite>Tous les projets</a>
          <h1 id="titre-projet">${esc(NOMS[p.id])}</h1>
          <p class="chapo">${virg(p.short)}</p>
          <dl class="fiche">
            <div><dt>Cadre</dt><dd>${virg(p.frame)}</dd></div>
            <div><dt>Période</dt><dd>${virg(p.duration)}</dd></div>
            <div><dt>Mon rôle</dt><dd>${virg(p.role)}</dd></div>
          </dl>
        </div>
        <figure class="une__img${loop ? ' une__img--boucle' : /\.svg$/.test(p.cover) || p.coverFit ? ' une__img--dessin' : ''}"${loop ? ` style="view-transition-name:p-${p.id};aspect-ratio:${BOUCLES[loop].l}/${BOUCLES[loop].h}"` : ''}>
          ${loop ? boucle(r, loop, true) : `<button type="button" data-vue="${r}${grande(p.cover)}" data-l="${taille(grande(p.cover))[0]}" data-h="${taille(grande(p.cover))[1]}" data-nom="${esc(p.cover.replace(/\.svg$/, ''))}" data-cap="${virg((IMG[p.cover] || {}).cap || p.alt)}" aria-label="Agrandir : ${esc(p.alt)}">${image(r, p.cover, { alt: p.alt, sizes: '(max-width: 900px) 100vw, 55vw', presse: true }).replace('<img ', `<img style="view-transition-name:p-${p.id}" `)}</button>`}
        </figure>
      </div>
    </header>
${p.film ? `
    <section class="bord bloc" aria-label="Le film du projet">
      ${film(r, p.film)}
    </section>
` : ''}
    <section class="bord bloc recit">
      <div class="recit__col">
        <h2>Le projet</h2>
        <p>${virg(p.context)}</p>${f ? `
        <ul class="mesures">
            ${f}
        </ul>` : ''}
      </div>
      <div class="recit__col">
        <h2>Ce que j’ai fait</h2>
        <ul class="faits">
          ${p.missions.map(m => `<li>${virg(m)}</li>`).join('\n          ')}
        </ul>
      </div>
    </section>
${p.videos ? `
    <section class="bord bloc">
      ${titre2('En vidéo')}
      <div class="films films--${p.videos.length}">
        ${p.videos.map(v => film(r, v, { debout: true })).join('\n        ')}
        ${p.videosNote ? `<p class="films__note">${virg(p.videosNote)}</p>` : ''}
      </div>
    </section>
` : ''}${p.terminal ? `
    <section class="bord bloc">
      ${titre2('Une requête, puis le menu en Python')}
      <pre class="terminal" tabindex="0" aria-label="Extrait du terminal">${TERMINAL}</pre>
    </section>
` : ''}${folios.length ? `
    <section class="bord bloc" data-galerie>
      ${titre2('Schéma électrique')}
      <p class="chapo">${virg(p.schema.note)}</p>
      <div class="grille grille--deux">
        ${folios.map(n => vue(r, n, { sizes: '(max-width: 640px) 100vw, 48vw' })).join('\n        ')}
      </div>
    </section>
` : ''}${plans.length ? `
    <section class="bord bloc" data-galerie>
      ${titre2(folios.length ? 'Le programme' : intitule(plans))}
      <div class="grille grille--${colonnes(plans.length)}">
        ${plans.map(n => vue(r, n, { pleine: true, sizes: `(max-width: 640px) 100vw, ${{ une: 90, deux: 48, trois: 32 }[colonnes(plans.length)]}vw` })).join('\n        ')}
      </div>
    </section>
` : ''}${p.live ? `
    <section class="bord bloc--suite">
      <details class="essai">
        <summary><span class="bouton">Essayer la carte dans le navigateur</span></summary>
        <p class="chapo">${virg(p.live.note).replace('« See-through »', 'le bouton See-through')}</p>
        <iframe class="maquette" src="${r}${p.live.src}" title="La carte Module Joueur en 3D, interactive" loading="lazy"></iframe>
      </details>
    </section>
` : ''}${photos.length ? `
    <section class="bord bloc" data-galerie>
      ${titre2(photos.some(n => IMG[n].photos) ? 'La carte, de la vue 3D aux mesures' : photos.length > 1 ? 'Photos' : 'Photo')}
      <div ${rangees(photos)}>
        ${photos.map(n => vue(r, n, { sizes: '(max-width: 640px) 100vw, 36vw', rangee: true })).join('\n        ')}
      </div>
    </section>
` : ''}${p.learned ? `
    <section class="bord bloc">
      ${titre2('Ce qui a coincé')}
      <dl class="noeuds">
        ${p.learned.map(x => `<div><dt>${virg(x.pb)}</dt><dd>${virg(x.fix)}</dd></div>`).join('\n        ')}
      </dl>
    </section>
` : ''}
    <section class="bord bloc outils">
      <div>
        <h2>Outils et savoir-faire</h2>
        <p>${[...p.tools, ...p.skills].map(virg).join(', ')}.</p>
      </div>${p.docs.length || papiers.length ? `
      <div>
        <h2>Documents</h2>
        <ul class="docs">
          ${p.docs.map(d => `<li><a href="${/^https?:/.test(d.href) ? d.href : r + d.href}" target="_blank" rel="noopener">${virg(d.label)}</a></li>`).join('\n          ')}
        </ul>${papiers.length ? `
        <div class="papiers">${papiers.map(n => vue(r, n, { sizes: '220px' })).join('')}</div>` : ''}
      </div>` : ''}
    </section>

    <section class="bord bloc" data-hors-visite>
      <a class="appel" href="${r}?escale=${p.id}">
        <span>Ce projet est aussi à bord du Vogue Merry, ma visite en 3D. Le robot vous y dépose, le narrateur le raconte.</span>
        <span class="bouton bouton--feu">Voir ce projet en 3D</span>
      </a>
    </section>

    <nav class="bord voisins" aria-label="Autres projets" data-hors-visite>
      ${[[av, 'Projet précédent'], [ap, 'Projet suivant']].map(([q, m]) => `<a href="${q.id}.html"><span class="mat mat--${domaine(q)}${/\.svg$/.test(q.cover) ? ' mat--dessin' : q.coverFit ? ' mat--dessin mat--entier' : ''}">${image(r, q.cover, { sizes: '200px' }).replace('<img ', q.coverPos ? `<img style="object-position:${q.coverPos}" ` : '<img ')}</span><span><small>${m}</small>${esc(NOMS[q.id])}</span></a>`).join('\n      ')}
    </nav>`;
  return page({ fichier: `projets/${p.id}.html`, titre: `${NOMS[p.id]} | Kouthieye Thiaw`, dit: p.short, corps: { html, attr: ` class="projet" data-projet="${p.id}" data-titre="${esc(NOMS[p.id])}"` }, og: /\.svg$/.test(p.cover) ? undefined : grande(p.cover) });
};

/* ---------- les autres pages ---------- */
const visite = r => `    <section class="nuit">
      ${boucle(r, 'robot')}
      <div class="bord nuit__in">
        <h2>Visiter mes projets en&nbsp;3D</h2>
        <p>Un petit robot traverse le Vogue Merry, ma table de travail, et un narrateur raconte chaque projet. Comptez 4&nbsp;minutes pour l’essentiel, 9 pour toute l’histoire.</p>
        <a class="bouton bouton--feu" href="${r || './'}">Commencer la visite</a>
      </div>
    </section>`;

const accueil = () => page({
  fichier: 'accueil.html', titre: 'Kouthieye Thiaw, électronique et systèmes embarqués', dit: 'Le portfolio de Kouthieye Thiaw, en BUT GEII à Bordeaux : dix-neuf projets d’électronique, d’énergie et d’automatisme, avec leurs photos, leurs vidéos et leurs schémas.',
  corps: `    <p class="avis" id="sans-3d" role="status">La visite 3D a besoin d’une carte graphique que ce navigateur ne propose pas. Tous les projets sont ici, en pages.</p>
    <section class="salut">
      <div class="salut__dit">
        <h1>Bonjour, moi c’est Kouthieye.</h1>
        <p class="chapo">Je suis en 3<sup>e</sup> année de BUT GEII à l’IUT de Bordeaux, parcours Électronique et Systèmes Embarqués. Je conçois des cartes, je programme des automates, et je vérifie le tout au banc de test.</p>
        <p class="actes"><a class="bouton" href="projets.html">Voir mes projets</a> <a class="bouton bouton--feu" href="./">Faire la visite en 3D</a></p>
      </div>
      <figure class="salut__img">${boucle('', 'jrc', true)}<figcaption><a href="projets/jrc.html">Le Module Joueur, la carte USB conçue en équipe cette année</a></figcaption></figure>
    </section>

    <section class="bord bloc">
      ${titre2('Mes projets', ['projets.html', `Voir les ${P.length} projets`])}
      <div class="cartes">
        ${UNE.map(id => carte('', parId[id])).join('\n        ')}
      </div>
    </section>

    <section class="bord bloc">
      ${titre2('En vidéo', ['galerie.html#videos', 'Toutes les vidéos'])}
      <div class="ecran">
        ${film('', parId.tri.film, { projet: 'tri' })}
      </div>
      <div class="films films--rangee">
        ${REELS.slice(0, 4).map(([id, k]) => film('', parId[id].videos[k], { debout: true, projet: id })).join('\n        ')}
      </div>
    </section>

    <section class="bord bloc">
      ${titre2('Trois domaines')}
      <div class="domaines">
        ${DOMAINES.map(d => { const n = P.filter(p => p.univers.includes(d.id)).length; return `<article class="domaine"><div class="domaine__img">${boucle('', d.boucle)}</div><h3><a href="projets.html#${d.id}">${d.nom}</a></h3><p>${d.dit}</p><p class="domaine__n">${n} projets</p></article>`; }).join('\n        ')}
      </div>
    </section>

    <section class="bord bloc">
      ${titre2('Schémas', ['galerie.html#schemas', 'Tous les schémas'])}
      <div class="grille grille--trois">
        ${PLANCHES.map(([id, n]) => vue('', n, { projet: id })).join('\n        ')}
      </div>
    </section>

${visite('')}`
});

const listeProjets = () => page({
  fichier: 'projets.html', titre: 'Projets | Kouthieye Thiaw', dit: 'Les dix-neuf projets de Kouthieye Thiaw en électronique, énergie et automatisme, plus six comptes rendus de travaux pratiques.',
  corps: `    <header class="bord entree">
      <h1>Projets</h1>
      <p class="chapo">Projets de BUT, stage, travaux pratiques et projet personnel. Chacun a sa page, avec les photos, les vidéos, les schémas et ce qui a coincé.</p>
      <div class="filtres" role="group" aria-label="Filtrer par domaine">
        <a href="#tous" data-filtre="" aria-current="true">Tous (${P.length})</a>
        ${DOMAINES.map(d => `<a href="#${d.id}" data-filtre="${d.id}">${d.nom} (${P.filter(p => p.univers.includes(d.id)).length})</a>`).join('\n        ')}
      </div>
      ${U.map(u => `<div class="propos" data-propos="${u.id}" hidden><p>${virg(u.lead)}</p><p class="propos__outils">${u.skills.map(virg).join(', ')}.</p></div>`).join('\n      ')}
    </header>
    <section class="bord" aria-label="Liste des projets">
      <div class="cartes" data-cartes aria-live="polite">
        ${P.map(p => carte('', p)).join('\n        ')}
      </div>
    </section>

    <section class="bord bloc" id="comptes-rendus">
      ${titre2('Comptes rendus de travaux pratiques')}
      <ul class="rendus">
        ${U.flatMap(u => (u.docs || []).map(d => `<li data-domaines="${u.id}"><h3><a href="${d.href}" target="_blank" rel="noopener">${virg(d.title).replace(/^TP(\d), /, 'TP$1, ')}</a></h3><p class="rendus__quand">${virg(d.date)}, ${virg(d.tool)}</p><p>${virg(d.summary)}</p><p>Ce que j’en retiens : ${virg(d.learned[0].toLowerCase() + d.learned.slice(1))}</p></li>`)).join('\n        ')}
      </ul>
    </section>`
});

const galerie = () => {
  const de = g => P.flatMap(p => [...((p.schema && p.schema.folios) || []), ...p.images].map(nomDe).filter(n => g.includes(IMG[n].genre)).map(n => [p.id, n]));
  const S = de(['schema', 'vue']), C = de(['courbe', 'code']), F = de(['photo']), V = P.reduce((n, p) => n + (p.film ? 1 : 0) + (p.videos ? p.videos.length : 0), 0);
  const mur = L => `<div class="grille grille--trois grille--mur">
        ${L.map(([id, n]) => vue('', n, { projet: id })).join('\n        ')}
      </div>`;
  return page({
    fichier: 'galerie.html', titre: 'En images | Kouthieye Thiaw', dit: 'Toutes les vidéos, tous les schémas, toutes les courbes et toutes les photos des projets de Kouthieye Thiaw.',
    corps: `    <header class="bord entree">
      <h1>En images</h1>
      <p class="chapo">Tout ce que j’ai filmé, dessiné, mesuré et photographié. Cliquez pour agrandir, puis suivez le nom du projet pour en savoir plus.</p>
      <nav class="filtres" aria-label="Aller à">
        <a href="#videos">Vidéos (${V})</a>
        <a href="#schemas">Schémas et vues 3D (${S.length})</a>
        <a href="#courbes">Courbes et code (${C.length})</a>
        <a href="#photos">Photos (${F.length})</a>
      </nav>
    </header>
    <section class="bord bloc bloc--haut" id="videos">
      ${titre2('Vidéos')}
      <div class="ecran">
        ${film('', parId.tri.film, { projet: 'tri' })}
      </div>
      <div class="films films--rangee">
        ${REELS.map(([id, k]) => film('', parId[id].videos[k], { debout: true, projet: id })).join('\n        ')}
      </div>
    </section>
    <section class="bord bloc" id="schemas">
      ${titre2('Schémas et vues 3D')}
      ${mur(S)}
    </section>
    <section class="bord bloc" id="courbes">
      ${titre2('Courbes et code')}
      ${mur(C)}
    </section>
    <section class="bord bloc" id="photos">
      ${titre2('Photos')}
      <div class="rangees rangees--serrees">
        ${F.map(([id, n]) => vue('', n, { projet: id, sizes: '(max-width: 640px) 60vw, 26vw', rangee: true })).join('\n        ')}
      </div>
    </section>`
  });
};

const parcours = () => page({
  fichier: 'parcours.html', titre: 'Parcours | Kouthieye Thiaw', dit: 'Formations, stage, expériences, compétences du BUT GEII et certifications de Kouthieye Thiaw.',
  corps: `    <header class="bord entree">
      <h1>Parcours</h1>
      <p class="chapo">De Dakar à Rouen, puis Bordeaux. Je me forme au métier de technicien en électronique, en énergie et en automatisme.</p>
      <p class="actes"><a class="bouton" href="Kouthieye_Thiaw_CV.pdf" download>Télécharger le CV en PDF</a> <a class="lien" href="cv.html">Lire le CV en ligne</a></p>
    </header>
    <section class="bord bloc bloc--haut etapes" id="formations">
      ${titre2('Formations')}
      <ol class="frise">
        ${FORMATIONS.map(f => `<li><p class="frise__quand">${f.quand}</p><div><h3>${f.quoi}</h3><p class="frise__ou">${f.ou}</p><p>${f.dit}</p></div></li>`).join('\n        ')}
      </ol>
    </section>
    <section class="bord bloc etapes" id="experiences">
      ${titre2('Expériences')}
      <ol class="frise">
        ${EXPERIENCES.map(f => `<li><p class="frise__quand">${f.quand}</p><div><h3>${f.quoi}</h3><p class="frise__ou">${f.ou}</p><p>${f.dit}</p>${f.liens ? `<p class="frise__liens">${f.liens.map(([u, t]) => `<a href="${u}"${/\.pdf$/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`).join(' ')}</p>` : ''}</div></li>`).join('\n        ')}
      </ol>
    </section>
    <section class="bord bloc" id="competences">
      ${titre2('Compétences')}
      <p class="chapo">Les quatre compétences du BUT GEII, parcours ESE, et les projets qui les prouvent.</p>
      <div class="quatre">
        ${COMPETENCES.map(c => `<article><h3>${c.nom}</h3><p>${c.dit}</p><ul>${c.projets.map(id => `<li><a href="projets/${id}.html">${esc(NOMS[id])}</a></li>`).join('')}</ul></article>`).join('\n        ')}
      </div>
      <dl class="trousse">
        ${OUTILS.map(([n, t]) => `<div><dt>${n}</dt><dd>${t}</dd></div>`).join('\n        ')}
      </dl>
    </section>
    <section class="bord bloc" id="certifications">
      ${titre2('Certifications')}
      <div class="licence">
        <figure class="vue vue--plan licence__img"><button type="button" data-vue="assets/img/cert-anfr.webp" data-l="${taille('assets/img/cert-anfr.webp')[0]}" data-h="${taille('assets/img/cert-anfr.webp')[1]}" data-nom="cert-anfr" data-cap="Certificat d’opérateur des services d’amateur, ANFR. Date et lieu de naissance masqués." aria-label="Agrandir le certificat">${image('', 'cert-anfr', { alt: 'Certificat d’opérateur des services d’amateur délivré par l’ANFR à Kouthieye Thiaw, date et lieu de naissance masqués', sizes: '(max-width: 900px) 100vw, 40vw' })}</button></figure>
        <div>
          <h3>Certificat d’opérateur des services d’amateur</h3>
          <p>L’examen de radioamateur, équivalent HAREC (recommandation CEPT T/R 61-02), délivré par l’Agence nationale des fréquences le 19&nbsp;janvier 2026 sous le numéro 37059. Il couvre l’électronique, la radiofréquence et la réglementation.</p>
          <p class="frise__liens"><a href="assets/pdf/certificat-radioamateur-anfr.pdf" target="_blank" rel="noopener">Ouvrir le certificat</a> <a href="projets/radio.html">Mon antenne HB9CV</a></p>
          <h3>CLES d’anglais, niveau B1</h3>
          <p>Certificat de compétences en langues de l’enseignement supérieur, délivré par l’IUT de Rouen en juin 2025.</p>
          <h3>Certification Pix</h3>
          <p>Certification nationale des compétences numériques, passée en mai 2025. Identifiant P-THBKVQYR.</p>
        </div>
      </div>
    </section>`
});

const apropos = () => page({
  fichier: 'apropos.html', titre: 'À propos | Kouthieye Thiaw', dit: 'Qui est Kouthieye Thiaw : ses études, ses langues, son bénévolat chez COP1 et ce qu’il aime en dehors du labo.'.replace('ce qu’il aime', 'ses passions'),
  corps: `    <section class="bord moi">
      <div>
        <h1>À propos</h1>
        <p class="chapo">Bachelier à Dakar, je me suis formé à Rouen puis à Bordeaux. Je conçois des cartes électroniques, je mesure des signaux et je fiabilise des systèmes.</p>
        <p>Je suis en 3<sup>e</sup> année de BUT GEII à l’IUT de Bordeaux et je vise un métier de technicien en électronique, en énergie ou en automatisme, partout en France. En dehors de l’IUT, je m’intéresse aux nouvelles technologies et à la façon d’y appliquer l’IA.</p>
        <p>Le wolof est ma langue maternelle, je suis bilingue en français et certifié B1 en anglais.</p>
        <p class="actes"><a class="bouton" href="parcours.html">Voir mon parcours</a> <a class="lien" href="#contact">Me contacter</a></p>
      </div>
      <figure><img src="assets/img/profil-carte.webp" width="${taille('assets/img/profil-carte.webp')[0]}" height="${taille('assets/img/profil-carte.webp')[1]}" alt="La carte Module Joueur, fabriquée et soudée, avec ses quatre boutons, ses LED et son connecteur USB" fetchpriority="high" decoding="async"><figcaption>Ma carte JRC, soudée en BUT 3.</figcaption></figure>
    </section>
    <section class="bord bloc" id="engagement">
      ${titre2('Bénévole chez COP1')}
      <p class="chapo">Depuis décembre 2025, j’aide COP1 – Solidarités Étudiantes, à Bordeaux : des distributions alimentaires gratuites, organisées par et pour les étudiants. J’installe les stands et les cagettes, j’accueille les étudiants, et je participe à la communication de l’association.</p>
      <div class="grille grille--trois">
        ${COP1.map(([n, cap, alt]) => { const g = `assets/img/cop1/${n}.webp`, s = existsSync(join(ICI, `assets/img/cop1/${n}-sm.webp`)) ? `assets/img/cop1/${n}-sm.webp` : g, [W, H] = taille(g), [w, h] = taille(s); return `<figure class="vue"><button type="button" data-vue="${g}" data-l="${W}" data-h="${H}" data-nom="${n}" data-cap="${esc(cap)}" aria-label="Agrandir : ${esc(alt)}"><img src="${s}" width="${w}" height="${h}" alt="${esc(alt)}" loading="lazy" decoding="async"></button><figcaption>${cap}</figcaption></figure>`; }).join('\n        ')}
      </div>
    </section>
    <section class="bord bloc" id="passions">
      ${titre2('En dehors du labo')}
      <div class="passions">
        ${PASSIONS.map(([n, t, d, alt]) => `<figure><img src="assets/img/passion-${n}.webp" width="608" height="810" alt="${esc(alt)}" loading="lazy" decoding="async"><figcaption><h3>${t}</h3><p>${d}</p></figcaption></figure>`).join('\n        ')}
      </div>
    </section>`
});

/* ---------- tout écrire ---------- */
const faites = [accueil(), listeProjets(), galerie(), parcours(), apropos(), ...P.map(projet)];

/* chaque lien interne et chaque média doivent exister */
const manque = new Set();
for (const f of [...faites, 'index.html']) {
  const html = lis(f), base = dirname(f);
  for (const [, , u] of html.matchAll(/\b(href|src|poster|data-vue|data-page)="([^"#?][^"]*)"/g)) {
    if (/^(https?:|mailto:|tel:|data:)/.test(u)) continue;
    const c = join(base, u.split(/[?#]/)[0]); if (!existsSync(join(ICI, c)) || (statSync(join(ICI, c)).isDirectory() && !existsSync(join(ICI, c, 'index.html')))) manque.add(`${f} : ${u}`);
  }
}
console.log(`${faites.length} pages écrites.`); if (manque.size) { console.log(`Liens sans fichier (${manque.size}) :\n` + [...manque].slice(0, 30).join('\n')); process.exitCode = 1; }
