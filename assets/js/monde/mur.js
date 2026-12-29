/* Toutes les images et tous les films du site, une fois pour toutes : la voile de la fin et les souvenirs puisent dans la même texture (monde-src/mur.py). */
import * as THREE from '../../lib/three.module.min.js';
import { BASE, image } from './donnees.js';

let J = null, F = null; const P = new WeakMap();
/* { M la liste, col, lig, films, t la texture }. Une texture par carte graphique : la visite a la sienne, les dossiers aussi. at : la file de la carte (chauffe.js) */
export const mur = (at, petit) => {
  if (!P.has(at.r)) P.set(at.r, (async () => { const [j, t] = await Promise.all([J ||= fetch(BASE + 'mur.json').then(r => r.json()).catch(x => { J = null; throw x; }), image(petit ? 'mur-sm.webp' : 'mur.webp', { ani: 4, droit: 1 })]); await at.poser(t); return { ...j, t }; })().catch(x => { P.delete(at.r); throw x; }));
  return P.get(at.r);
};

/* ---------- les films ---------- */
/* un iPhone en économie d'énergie, ou un navigateur réglé sur « pas de lecture automatique », refuse de lancer une vidéo sans un geste, même muette :
   la photo reste en place, et le film part au geste suivant */
const REFUS = new Set();
['pointerup', 'touchend', 'keydown'].forEach(n => addEventListener(n, () => { for (const v of [...REFUS]) joue(v); }, { capture: true, passive: true }));
export const joue = v => { REFUS.delete(v); const p = v.play(); if (p) p.catch(x => { if (x && x.name === 'NotAllowedError') REFUS.add(v); }); };
export const arrete = v => { REFUS.delete(v); v.pause(); };
export const lecteur = src => { const v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto'; if (src) v.src = src; return v; };

/* une vidéo devenue texture. Chaque image n'est envoyée qu'une fois : sans requestVideoFrameCallback (Firefox et Safari un peu anciens),
   three les renvoyait soixante fois par seconde, même en pause */
export const filme = v => {
  const t = new THREE.VideoTexture(v); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false;
  if (!v.requestVideoFrameCallback) { let vu = -1; t.update = () => { const k = Math.floor(v.currentTime * 30); if (v.readyState > 1 && k !== vu) { vu = k; t.needsUpdate = true; } }; } return t;
};
/* f, dès que la vidéo joue et qu'elle a vraiment donné une image : « playing » arrive parfois avant elle, et l'on verrait un éclair noir. Tant qu'elle ne joue pas, la photo reste */
export const premiereImage = (v, f) => v.addEventListener('playing', () => { v.requestVideoFrameCallback ? v.requestVideoFrameCallback(() => f()) : f(); }, { once: true });

/* les huit films en une seule vidéo muette : { v, t, on } ; chacun de ceux qui la montrent la réclame, elle s'arrête quand personne n'en veut */
export const films = () => { if (F) return F; const v = lecteur(BASE + 'mur-films.mp4'), t = filme(v), Q = new Set(); premiereImage(v, () => { F.on = true; }); return F = { v, t, on: false, veut(q, oui) { oui ? Q.add(q) : Q.delete(q); Q.size ? joue(v) : arrete(v); } }; };
