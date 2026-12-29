/* Deux façons de rester fluide sur une machine qui peine, la moins visible d'abord :
   – quand presque rien ne bouge, une image sur deux suffit : l'œil n'y voit rien, et la machine garde son souffle pour les plans où tout bouge ;
   – la finesse de la scène baisse jusqu'à ce que la machine tienne soixante images par seconde.
   Baisser la finesse n'aide que si c'est la carte graphique qui peine. Un écran bridé à 30 ou 50 images par seconde, un processeur occupé ailleurs :
   l'image deviendrait floue sans devenir plus fluide. On demande donc à la carte, de temps en temps, combien de temps elle a mis.
   Et l'on juge sur l'image médiane : un gel isolé ne dit rien de la puissance. */
const FENETRE = 60, milieu = T => T.length ? [...T].sort((a, b) => a - b)[T.length >> 1] : 0;

/* de combien l'image glisse-t-elle, en pixels de la page par seconde ? Trois points posés au plan de netteté, retrouvés à l'image suivante */
export class Glisse {
  constructor() { this.P = null; }
  mesure(cam, loin, W, H, dt) {
    const m = cam.projectionMatrix.elements, i = cam.matrixWorldInverse.elements, c = cam.matrixWorld.elements, z = loin * .8; let d = 0;
    if (this.P) for (const [x, y, zz, u, v] of this.P) { const a = i[0] * x + i[4] * y + i[8] * zz + i[12], b = i[1] * x + i[5] * y + i[9] * zz + i[13], k = -(i[2] * x + i[6] * y + i[10] * zz + i[14]); d = k > .01 ? Math.max(d, Math.hypot(((m[0] * a - m[8] * k) / k - u) * W, ((m[5] * b - m[9] * k) / k - v) * H) / 2) : 1e3; }
    this.P = [[0, 0], [.7, .6], [-.7, -.6]].map(([u, v]) => { const a = (u + m[8]) * z / m[0], b = (v + m[9]) * z / m[5]; return [c[0] * a + c[4] * b - c[8] * z + c[12], c[1] * a + c[5] * b - c[9] * z + c[13], c[2] * a + c[6] * b - c[10] * z + c[14], u, v]; }); return d / dt;
  }
}

export class Regulateur {
  /* q : { min, max, depart } */
  constructor(gl, q) { this.gl = gl; this.min = q.min; this.max = q.max; this.v = Math.min(q.max, q.depart ?? q.max); this.T = []; this.G = []; this.repos = 30; this.n = 0; this.aise = 0; this.plafond = 9; this.fin = 0; this.echecs = 0; this.enVol = false; this.pas = 1; this.saut = 0; this.vu = 0; this.R = []; this.menage = false; }
  /* un écran à 120 ou 144 Hz réclame deux fois plus d'images qu'il n'en faut : on en saute une sur deux, régulièrement, plutôt que d'en manquer au hasard. Rend false quand il faut passer son tour */
  tour(now) {
    const d = now - this.vu; this.vu = now; if (d > 2 && d < 100 && this.R.push(d) > 90) { this.pas = Math.max(1, Math.floor(17 / this.R.sort((a, b) => a - b)[9])); this.R = []; }
    if (++this.saut < this.pas) return false; this.saut = 0; return true;
  }
  /* avant la visite : combien de temps la carte met-elle, seule, pour une image ? Mieux vaut le mesurer derrière la porte que de chercher la bonne finesse sous les yeux du visiteur.
     Environ un tiers de ce temps ne dépend pas de la finesse. Rend true si elle change */
  async etalonner(dessine) {
    const gl = this.gl, G = []; for (let i = 0; i < 6 && !gl.isContextLost(); i++) { const t0 = performance.now(); dessine(); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return false; gl.flush(); do await new Promise(r => setTimeout(r, 1)); while (performance.now() - t0 < 200 && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED); gl.deleteSync(s); G.push(performance.now() - t0); }
    const g = this.g0 = Math.min(...G), v = this.v; this.menage = g > 9; if (g > 12) this.v = Math.max(this.min, Math.min(v, v * Math.sqrt(Math.max(0, 12 - .35 * g) / (.65 * g)))); return this.v !== v;
  }
  /* ms : le temps écoulé depuis l'image précédente ; t : l'horloge de la visite (s). Rend true quand la finesse vient de changer */
  image(ms, t) {
    if (this.repos > 0) { this.repos--; return false; } if (ms > 250) return false; this.T.push(ms); if (this.T.length < FENETRE) return false;
    const T = this.T.sort((a, b) => a - b), med = T[FENETRE >> 1], lente = med > 18.6 || T[FENETRE * .8 | 0] > 27, tenue = med < 17.6 && T[FENETRE * .93 | 0] < 21, g = milieu(this.G); this.T = []; this.G = []; if (t > this.fin) this.plafond = 9; let v = this.v;
    if (lente) { this.aise = 0; this.menage = true; if (g > 12.5 && v > this.min) { this.echecs = Math.min(4, this.echecs + 1); this.plafond = v * .97; this.fin = t + 20 * 2 ** this.echecs; v = Math.max(this.min, v * (g > 24 ? .78 : .88)); } }
    else if (tenue && g && g < 9.5) { if (++this.aise > 2) { this.aise = 0; if (g < 8) this.menage = false; v = Math.min(this.max, v * 1.1); if (v > this.plafond) v = this.v; } } else this.aise = 0;
    if (v === this.v) return false; this.v = v; this.repos = 12; return true;
  }
  /* après le dernier dessin d'une image commencée à t0 : une fois sur dix, on guette le moment où la carte a fini */
  guetter(t0) {
    if (this.enVol || ++this.n % 10) return; const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); this.enVol = true;
    const voir = () => { const d = performance.now() - t0; if (gl.isContextLost()) return; if (d < 100 && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) { setTimeout(voir, 1); return; } gl.deleteSync(s); this.enVol = false; this.G.push(d); }; setTimeout(voir, 5);
  }
}
