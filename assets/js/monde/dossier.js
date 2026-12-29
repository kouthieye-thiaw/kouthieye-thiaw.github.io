/* Les souvenirs, dans le dossier d'un projet : mêmes bras, mêmes plaques que dans la visite (souvenirs.js), sans le décor.
   La page fournit une liste de boutons avec leurs images ; ils deviennent transparents et suivent les plaques :
   la souris, le clavier et les lecteurs d'écran passent toujours par eux. Sans 3D, la liste reste une grille ordinaire. */
import * as THREE from '../../lib/three.module.min.js';
import { image } from './donnees.js';
import { grain } from './calcul.js';
import { toile } from './matiere.js';
import { Souvenirs } from './souvenirs.js';
import { Atelier } from './chauffe.js';

const v = value => ({ value }), rien = () => {}, muet = { bruit: rien, ton: rien, clic: rien, boucle: rien };
let M = null, fin = 0;

/* une toile transparente et les réglages de nuit de la visite ; elle sert tant qu'on passe d'un dossier à l'autre */
const moteur = () => { clearTimeout(fin); return M ||= (async () => {
  const pano = await image('piece-lampe.webp'), r = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' }); r.autoClear = false; r.setClearColor(0, 0); r.setPixelRatio(1); r.outputColorSpace = THREE.LinearSRGBColorSpace;
  r.debug.checkShaderErrors = false; const at = new Atelier(r), noir = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noir.needsUpdate = true;
  return { r, e: { r, at, cam: new THREE.Camera(), scene: new THREE.Scene(), image: { halo: noir, U: { uExpo: v(1), uSat: v(1.16), uVig: v(0), uForce: v(1.18), uNoir: v(1), uJour: v(0), uGrain: v(0), uHalo: v(0) } }, U: { tPanoB: v(pano), tGrain: v(toile(grain())) } } };
})().catch(x => { M = null; throw x; }); };

class Murale extends Souvenirs { _annonce(d, dit) { super._annonce(d, dit); this.change(d); } }

/* { hote la section, place le cadre à remplir, id le projet, boutons { nom : élément }, calme, change(nom, rang, total, légende), ouvre(nom) } → { voisin(sens), ouvrir(), fermer() } */
export async function ouvrir({ hote, place, id, boutons, calme, change, ouvre, arrete }) {
  const { r, e } = await moteur(); if (arrete()) { liberer(); return null; }
  const c = r.domElement; c.className = 'mem__toile'; c.setAttribute('aria-hidden', 'true'); hote.prepend(c);
  const nom = d => d.m.court, S = new Murale({ e, hote: document.createElement('div'), calme, son: muet, petit: innerWidth < 700, dossier: true, leg: 8, legende: m => m.cap, change: d => change(nom(d), d.i, S.D.length, d.m.cap), ouvre: rien });
  let raf = 0, der = 0, vu = false, sx = 0, sy = 0, W = 0, H = 0, w2 = 0, h2 = 0, mort = false;
  if (!await S.preparer(8, 8) || mort || arrete()) { c.remove(); S.jeter(); liberer(); return null; }
  S.M.forEach(m => { m.court = (m.v || m.i).split('/').pop().replace(/\.\w+$/, ''); });
  const mesure = () => {
    const a = hote.getBoundingClientRect(), b = place.getBoundingClientRect(); if (!a.width || !b.width) return; W = Math.round(a.width); H = Math.round(a.height); const k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (W * H))); w2 = Math.round(W * k); h2 = Math.round(H * k); if (c.width !== w2 || c.height !== h2) r.setSize(w2, h2, false);
    const large = b.width > 459; S.cadre(W, H, [b.left - a.left, b.top - a.top, large ? W - (b.left - a.left) - 18 : b.width, b.height]); suivre(true);
  };
  /* chaque bouton se pose sur sa plaque */
  let cle = ''; const suivre = force => { const h = S.heros, k = S.D.length + '|' + (h ? h.k : ''); if (!force && k === cle) return; cle = k; for (const d of S.D) { const b = boutons[nom(d)], q = d === h ? d.g : d.s; if (!b || !q) continue; b.style.cssText = `left:${(q.x - q.w / 2 + W / 2).toFixed(1)}px;top:${(H / 2 - q.y - q.h / 2).toFixed(1)}px;width:${q.w.toFixed(1)}px;height:${q.h.toFixed(1)}px`; b.classList.toggle('est-tenue', d === h); } };
  const tour = t => { raf = requestAnimationFrame(tour); const dt = Math.min(.05, (t - der) / 1000 || 0); der = t; if (!vu || !W || document.hidden) return; e.image.U.uGrain.value = t / 1000; S.maj(dt, sx, sy, w2, h2); r.setRenderTarget(null); r.clear(); S.net(w2, h2); suivre(); };
  const souris = q => { const a = hote.getBoundingClientRect(), x = q.clientX - a.left, y = q.clientY - a.top; sx = x / W * 2 - 1; sy = y / H * 2 - 1; S.survol(x, y); }, sort = () => { sx = sy = 0; S.survol(null); };
  const focus = q => { const n = q.target.closest && q.target.closest('[data-n]'); S.vise = n ? S.D.find(d => nom(d) === n.dataset.n) || null : null; };
  const RO = new ResizeObserver(mesure), IO = new IntersectionObserver(E => { vu = E[E.length - 1].isIntersecting; if (vu && !S.id) { mesure(); S.montrer(id); hote.classList.add('est-vive'); mesure(); } }, { rootMargin: '-12% 0px' });
  RO.observe(hote); IO.observe(place); hote.addEventListener('pointermove', souris); hote.addEventListener('pointerleave', sort); hote.addEventListener('focusin', focus); raf = requestAnimationFrame(tour);
  /* une main posée arrête le défilement automatique pour de bon */
  const prend = d => { S.main = 1e9; S.appeler(d.k, null, true); S.main = 1e9; };
  return {
    prendre(n) { const d = S.D.find(d => nom(d) === n); if (!d) return false; if (d === S.heros) return false; prend(d); return true; },
    voisin(s) { const D = S.D, i = D.indexOf(S.veut ? S.veut.d : S.heros); if (i >= 0 && D.length > 1) prend(D[(i + s + D.length) % D.length]); },
    tenue: () => S.heros && nom(S.heros),
    pause(oui) { vu = !oui; },
    fermer() { mort = true; cancelAnimationFrame(raf); RO.disconnect(); IO.disconnect(); hote.removeEventListener('pointermove', souris); hote.removeEventListener('pointerleave', sort); hote.removeEventListener('focusin', focus); S.jeter(); e.scene.clear(); c.remove(); liberer(); }
  };
}
/* plus aucun dossier depuis un moment : on rend la mémoire de la carte graphique */
const liberer = () => { clearTimeout(fin); fin = setTimeout(() => { const m = M; M = null; if (m) m.then(({ r }) => { r.dispose(); r.forceContextLoss(); }, rien); }, 15000); };
