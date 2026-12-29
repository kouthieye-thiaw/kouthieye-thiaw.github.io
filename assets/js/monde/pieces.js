/* Les onze feuilles oubliées à bord : dessinées d'un coup, éclairées comme la table, une par document. */
import * as THREE from '../../lib/three.module.min.js';
import { papiers } from './matiere.js';
import { image } from './donnees.js';
import { PIECES } from './recit.js';

export const LARG = 2.7, HAUTP = 3.8;
export class Pieces {
  constructor(e, ter) {
    this.e = e; this.P = PIECES.filter(p => p.p).map((p, k) => ({ ...p, x: p.p[0], y: p.p[1], a: p.p[2] * Math.PI / 180, z: ter.h(p.p[0], p.p[1]) + .06, k, g: 0, but: 0, l: 0 })); this.vis = null;
    image('pieces.webp', { ani: 8 }).then(t => e.at.poser(t)).then(t => { const L = this.P.map(p => ({ ...p, i: PIECES.findIndex(q => q.id === p.id) })), o = this.o = papiers(e.U, t, PIECES.length, L, LARG, HAUTP); return e.at.preparer([[o.m, e.image.p]]).then(() => e.scene.add(o.m)); }).catch(() => {});
  }
  /* la feuille d'un lieu renvoie un peu de lumière quand on s'y arrête ; celle qu'on pointe se soulève */
  maj(dt, T, ou, vues) { if (!this.o) return; for (const p of this.P) { const b = p === this.vis ? 1 : ou === p.ou && !vues.has(p.id) ? .32 + .22 * Math.sin(T * 2.1 + p.k) : 0; p.g += (b - p.g) * Math.min(1, dt * 5); p.l += ((p === this.vis ? 1 : 0) - p.l) * Math.min(1, dt * 9); this.o.iG.setXY(p.k, p.g, p.l); } this.o.iG.needsUpdate = true; }
  _dans(p, x, y, m) { const c = Math.cos(p.a), s = Math.sin(p.a), u = x - p.x, v = y - p.y; return Math.abs(u * c + v * s) < LARG / 2 + m && Math.abs(-u * s + v * c) < HAUTP / 2 + m; }
  touche(O, V, m = .25) { if (!this.o || V.z > -.01) return null; for (const p of this.P) { const t = (p.z - O.z) / V.z; if (t > 0 && this._dans(p, O.x + V.x * t, O.y + V.y * t, m)) return p; } return null; }
  sous(x, y) { return this.P.find(p => this._dans(p, x, y, .3)) || null; }
}
