/* La carte graphique se prépare derrière la porte : programmes compilés et essayés, images envoyées, avant le premier plan qui s'en sert.
   Compilé au moment de s'afficher, un programme fige l'image jusqu'à une demi-seconde. Compilés tous d'un coup, ils la figent deux secondes.
   Donc une file : un travail à la fois, et l'on n'interroge la carte que lorsqu'elle a fini. Une question posée trop tôt, une image envoyée pendant une compilation, et c'est toute la page qui attend. */
import * as THREE from '../../lib/three.module.min.js';

const attendre = ms => new Promise(r => setTimeout(r, ms));
/* une image de répit ; onglet caché, on continue quand même */
export const souffler = () => new Promise(r => { let fait = false; const va = () => { if (!fait) { fait = true; r(); } }; requestAnimationFrame(() => setTimeout(va)); setTimeout(va, 60); });
/* un objet seul à l'image, sans l'ôter de sa vraie scène */
const seuls = O => { const s = new THREE.Scene(); s.matrixWorldAutoUpdate = false; s.children.push(...O); return s; };

export class Atelier {
  constructor(ren) {
    this.r = ren; const gl = this.gl = ren.getContext(), n = String(gl.getParameter(gl.RENDERER)), x = /webkit webgl/i.test(n) && ren.extensions.get('WEBGL_debug_renderer_info'); this.aPart = ren.extensions.has('KHR_parallel_shader_compile'); ren.capabilities.getMaxAnisotropy();      // demandés ici : plus tard, la réponse attendrait les compilations
    this.nom = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : n; this.file = Promise.resolve(); this.n = 0; this.vus = new Set(); this.cam = new THREE.Camera(); this.vp = new THREE.Vector4();
    // sous Windows (Direct3D) et sur Mac (Metal), la compilation se fait vraiment à côté : on en mène quatre de front, et les images n'ont pas à attendre
    this.large = this.aPart && /direct3d|d3d|metal|apple/i.test(this.nom);
  }
  get perdu() { return this.gl.isContextLost(); }
  /* la carte a-t-elle exécuté tout ce qu'on lui a envoyé ? On attend la réponse sans bloquer la page */
  async fini(pas = 5, max = 6000) { const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); for (let t = 0; t < max; t += pas) { await attendre(pas); if (this.perdu || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(s); }
  /* un travail quand la carte est libre */
  tour(job) { this.n++; const p = this.file.then(job); this.file = p.then(() => {}, () => {}).then(() => { this.n--; }); return p; }
  get occupe() { return this.n > 0; }
  /* une texture part vers la carte */
  poser(t) { return this.tour(async () => { await souffler(); if (!this.perdu) this.r.initTexture(t); return t; }); }

  /* L : des [objet, toile] ; toile : la cible où il se dessinera (null : l'écran). Deux matières au même texte partagent leur programme. avance(k) : de 0 à 1.
     quand() : une promesse à attendre avant chaque travail, pour ce qui ne presse pas. Un programme refusé par la carte lève une erreur */
  async preparer(L, avance = () => {}, quand = null) {
    let n = 0; const compte = () => avance(++n / L.length), F = [...L];
    if (quand) { for (const [o, t] of F) { await quand(); await this.tour(() => this._compile(o)); await quand(); await this.tour(() => this._essaie(o, t)); compte(); } return; }
    if (!this.large) { await Promise.all(F.map(([o, t]) => this.tour(async () => { await this._compile(o); await this._essaie(o, t); compte(); }))); return; }
    const file = async () => { while (F.length) { const [o, t] = F.shift(); await this._compile(o); await this.tour(() => this._essaie(o, t)); compte(); } }; await Promise.all([file(), file(), file(), file()]);
  }
  async _compile(o) {
    const { r, gl, vus } = this; if (this.perdu) return; r.compile(seuls([o]), this.cam); const p = r.properties.get(o.material).currentProgram; if (vus.has(p)) return; vus.add(p);
    if (this.aPart) do await attendre(4); while (!p.isReady() && !this.perdu); else await this.fini(); if (this.perdu) return;
    if (!gl.getProgramParameter(p.program, gl.LINK_STATUS) && !this.perdu) throw new Error('programme refusé : ' + gl.getProgramInfoLog(p.program)); p.getUniforms(); p.getAttributes();
  }
  /* la première fois qu'un programme dessine sur une toile, la carte l'y ajuste encore, et l'image se fige : on le fait donc à vide, dans un seul pixel */
  async _essaie(o, toile) { const k = this.r.properties.get(o.material).currentProgram; if (this.perdu || !k) return; const q = k.id + (toile ? '/' + toile.texture.type + '/' + toile.samples : ''); if (this.vus.has(q)) return; this.vus.add(q); this._dessine([o], toile); await this.fini(); }
  _dessine(O, toile) {
    const r = this.r, av = r.getRenderTarget(), vp = this.vp, E = O.map(o => { const g = o.geometry, e = [o.visible, o.frustumCulled, o.layers.mask, g && g.instanceCount]; o.visible = true; o.frustumCulled = false; o.layers.enableAll(); if (g && g.instanceCount === 0) g.instanceCount = 1; return e; });
    if (toile) { vp.copy(toile.viewport); toile.viewport.set(0, 0, 1, 1); } else { r.getViewport(vp); r.setViewport(0, 0, 1, 1); }
    r.setRenderTarget(toile); r.render(seuls(O), this.cam); if (toile) toile.viewport.copy(vp); else r.setViewport(vp); r.setRenderTarget(av);
    O.forEach((o, i) => { [o.visible, o.frustumCulled, o.layers.mask] = E[i]; if (E[i][3] === 0) o.geometry.instanceCount = 0; });
  }
  /* des objets qu'on verra plus tard : leurs formes et leurs images partent maintenant, une poignée par image affichée */
  async envoyer(O, toile, n = 8) { O = O.filter(o => o.material); for (let i = 0; i < O.length; i += n) await this.tour(async () => { await souffler(); if (!this.perdu) this._dessine(O.slice(i, i + n), toile); }); }
}
