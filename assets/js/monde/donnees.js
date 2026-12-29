/* Chargement du monde : un fichier compressé (géométrie + lumière calculée d'avance) et ses images.
   Ce qui pèse se fait hors du fil principal : le décodage dans decodeur.js, les images par createImageBitmap. Un navigateur qui n'a ni l'un ni l'autre passe par le chemin ordinaire. */
import * as THREE from '../../lib/three.module.min.js';
import { degonfler, maille, relief, grain } from './calcul.js';
import { souffler } from './chauffe.js';

export const BASE = new URL('../../monde/', import.meta.url).href;

/* un fichier du monde : la page a peut-être déjà lancé son téléchargement (index.html) */
export const prendre = async nom => {
  const A = window.avance, a = A && A[nom]; if (a) { delete A[nom]; try { const r = await a; if (r.ok) return r; } catch (x) { /* coupure : on redemande */ } }
  const r = await fetch(BASE + nom); if (!r.ok) throw new Error(nom + ' ' + r.status); return r;
};
const lire = async (nom, taille, avance) => {
  const r = await prendre(nom); if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); avance(1); return new Uint8Array(b); }
  const lec = r.body.getReader(), bouts = []; let n = 0;
  for (;;) { const { done, value } = await lec.read(); if (done) break; bouts.push(value); n += value.length; avance(Math.min(1, n / taille)); }
  const out = new Uint8Array(n); let o = 0; for (const b of bouts) { out.set(b, o); o += b.length; }
  return out;
};

/* décode à côté ; si le fil ne part pas, ne répond pas ou se plaint, on décode ici, par petites tranches */
const decoder = async t => {
  let w = null; try {
    return await new Promise((ok, non) => { w = new Worker(new URL('./decodeur.js', import.meta.url), { type: 'module' }); const g = setTimeout(() => non(new Error('décodeur muet')), 9000); w.onmessage = e => { clearTimeout(g); e.data.panne ? non(new Error(e.data.panne)) : ok(e.data); }; w.onerror = e => { clearTimeout(g); e.preventDefault && e.preventDefault(); non(new Error('pas de décodeur')); }; w.postMessage(t); });
  } catch (x) {
    const u8 = await degonfler(t.bin); if (u8.length !== t.taille) throw new Error('monde.bin incomplet'); const M = []; let q = performance.now(); for (const m of t.pieces) { M.push(maille(u8, m, t.pal)); if (performance.now() - q > 12) { await souffler(); q = performance.now(); } }
    const R = relief(await degonfler(t.rel)); await souffler(); return { M, R, G: grain() };
  } finally { if (w) w.terminate(); }
};
const geometrie = (m, r) => {
  const g = new THREE.BufferGeometry(), a = (n, t, k, norme) => g.setAttribute(n, new THREE.BufferAttribute(t, k, norme)); a('position', r.pos, 3); a('normal', r.nor, 4, true); a('aC', r.aC, 4, true); a('aL', r.aL, 4, true); if (r.uv) a('uv', r.uv, 2, true); g.setIndex(new THREE.BufferAttribute(r.idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(m.a[0] + m.e[0] / 2, m.a[1] + m.e[1] / 2, m.a[2] + m.e[2] / 2), Math.hypot(...m.e) / 2 + .01); return g;
};

/* le navigateur sait-il décoder à part, et retourner l'image en la décodant ? Il lit l'option, donc il la connaît */
const BITMAP = (() => { let ok = false; try { createImageBitmap(document.createElement('canvas'), { get imageOrientation() { ok = true; return 'flipY'; } }).then(b => b.close(), () => {}); } catch (x) { /* non */ } return ok; })();
const balise = (url, retour) => new Promise((ok, non) => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().then(() => ok(im), () => ok(im)) : ok(im)); im.onerror = () => non(new Error('image ' + url)); im.src = url; });
/* une image prête à partir vers la carte graphique : { im, retourne } ; retourne dit si three doit encore la mettre à l'endroit */
export const pixels = async (url, { flip = true, lu = null, opt = {} } = {}) => {
  if (BITMAP) try { const r = lu ? await lu : await fetch(url); if (!r.ok) throw 0; const im = await createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...opt }); return { im, retourne: false }; } catch (x) { /* format refusé, réseau coupé : la balise dira si c'est vraiment perdu */ }
  return { im: await balise(url), retourne: flip };
};
/* une fois l'image dans la carte graphique, sa copie en mémoire ne sert plus */
export const liberer = t => { const im = t.image; if (im && im.close) t.onUpdate = () => { t.onUpdate = null; im.close(); }; return t; };
export const image = async (nom, opt = {}) => {
  const { im, retourne } = await pixels(BASE + nom, { flip: !opt.droit }), t = new THREE.Texture(im); t.flipY = retourne; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = opt.rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (opt.rouge) t.format = THREE.RedFormat; t.anisotropy = opt.ani || 1; t.needsUpdate = true; return liberer(t);
};

/* une photo pour les plaques. max : son plus long côté, pour ne pas remplir la mémoire d'un téléphone */
export const photo = async (url, max = 0) => {
  let { im } = await pixels(url, { flip: false }); const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = max / Math.max(w, h); if (max && k < 1 && im.close) { const p = await createImageBitmap(im, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: 'medium' }).catch(() => null); if (p) { im.close(); im = p; } }
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; return liberer(t);
};

export async function charger(avance, atelier) {
  const man = await (await prendre('monde.json')).json(), P = { bin: 0, img: 0 }, dire = () => avance(P.bin * .82 + P.img * .18);
  const I = {}, liste = [['solF', 'sol-fenetre.webp', { rouge: 1, ani: 8 }], ['solE', 'sol-ecran.webp', { rouge: 1, ani: 4 }], ['solL', 'sol-lampe.webp', { rouge: 1, ani: 8 }], ['solX', 'sol-locaux.webp', { rouge: 1, ani: 8 }], ['solS', 'sol-soleil.webp', { rouge: 1, ani: 8 }], ['bois', 'bois.webp', { rep: 1, ani: 8 }],
    ['villeN', 'ville-nuit.webp', {}], ['villeA', 'ville-aube.webp', {}], ['panoN', 'piece-nuit.webp', {}], ['panoL', 'piece-lampe.webp', {}], ['panoA', 'piece-aube.webp', {}], ['cv', 'cv.webp', { ani: 8 }]];
  const images = Promise.all(liste.map(([k, f, o]) => image(f, o).then(t => { I[k] = t; return atelier.poser(t); }).then(() => { P.img += 1 / liste.length; dire(); }))), rel = lire('relief.bin', 1, () => {});
  images.catch(() => {}); rel.catch(() => {});      // un échec se dit plus bas, une seule fois
  const pal = new Uint8Array(man.palette.length * 3); man.palette.forEach((h, i) => { for (let k = 0; k < 3; k++) pal[i * 3 + k] = parseInt(h.substr(k * 2, 2), 16); });
  const bin = await lire('monde.bin', man.octets, p => { P.bin = p * .97; dire(); }), { M, R, G } = await decoder({ bin, taille: man.taille, rel: await rel, pal, pieces: [...man.zones, ...man.objets] });
  const zones = man.zones.map((z, i) => ({ z: z.z, g: geometrie(z, M[i]) })), objets = {}; man.objets.forEach((o, i) => { objets[o.nom] = { ...o, g: geometrie(o, M[man.zones.length + i]) }; });
  await images; P.bin = 1; dire(); return { man, I, zones, objets, grain: G, sondes: R.S, relief: { H: R.H, D: R.D, C: R.C, nx: 600, ny: 280, pas: .5 } };
}
