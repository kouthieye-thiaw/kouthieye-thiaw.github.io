/* Le petit robot : conduite, relief, obstacles, itinéraires. Et la caméra qui le suit.
   Unités : centimètres et secondes. Cap 0 = vers la fenêtre (+y), positif vers la gauche. */
const TAU = Math.PI * 2, borne = (x, a, b) => Math.max(a, Math.min(b, x)), vers = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const ecart = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export class Terrain {
  constructor(rel, plan) {
    Object.assign(this, rel); this.plan = plan; this.L = [128.5, 145.2, 31.5, 59.8]; this.R = [134, 1.85, 7.4, 34.2]; this.lh = this.h(134, 41);   // la pile de livres, et la règle d'acier qui y monte
    // au sol, livres et règle sont des obstacles ; là-haut, seule la télé en est un
    const [a, b, c, d] = this.L, [m, l, f, g] = this.R, rect = (x, y, x0, x1, y0, y1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); this.Dh = this.D; this.D = this.D.slice();
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) { const x = (i + .5) * this.pas - 150, y = (j + .5) * this.pas - 70; if (x > 112) this.D[j * this.nx + i] = Math.min(this.D[j * this.nx + i], rect(x, y, a, b, c, d), rect(x, y, m - l, m + l, f, g)); }
  }
  _l(A, x, y) { const i = borne((x + 150) / this.pas - .5, 0, this.nx - 1.001), j = borne((y + 70) / this.pas - .5, 0, this.ny - 1.001), a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * this.nx + a; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + this.nx] * (1 - u) + A[k + this.nx + 1] * u) * v; }
  h(x, y) { return this._l(this.H, x, y); }
  d(x, y, haut) { return this._l(haut ? this.Dh : this.D, x, y); }
  c(x, y) { return this._l(this.C, x, y); }
  pente(x, y, h) { const e = .35; return [(this.d(x + e, y, h) - this.d(x - e, y, h)) / (2 * e), (this.d(x, y + e, h) - this.d(x, y - e, h)) / (2 * e)]; }
  /* itinéraire sur une grille de 1 cm, en restant loin des obstacles, puis lissé */
  chemin(x0, y0, x1, y1, gab = 1.75) {
    const W = 300, H = 140, id = (x, y) => borne(Math.floor(y + 70), 0, H - 1) * W + borne(Math.floor(x + 150), 0, W - 1), px = i => i % W - 149.5, py = i => (i / W | 0) - 69.5;
    if (!this.cout) { this.cout = new Float32Array(W * H); for (let i = 0; i < W * H; i++) { const d = this.d(px(i), py(i)); this.cout[i] = d < 1.35 ? Infinity : 1 + (d < gab ? 9 : 0) + 3.2 / (d * d + .3); } }
    const C = this.cout; let s = id(x0, y0), t = id(x1, y1);
    const libre = i => { if (C[i] < 90) return i; let m = -1, b = 1e9; const X = px(i), Y = py(i); for (let j = -9; j <= 9; j++) for (let k = -9; k <= 9; k++) { const q = id(X + k, Y + j), d = j * j + k * k; if (d < b && C[q] < 12) { b = d; m = q; } } return m; };
    s = libre(s); t = libre(t); if (s < 0 || t < 0) return null; if (s === t) return [[x1, y1]];
    const g = new Float32Array(W * H).fill(Infinity), de = new Int32Array(W * H).fill(-1), f = [], n = []; const pousse = (i, v) => { let k = n.length; n.push(i); f.push(v); while (k) { const p = (k - 1) >> 1; if (f[p] <= f[k]) break; [f[p], f[k]] = [f[k], f[p]];[n[p], n[k]] = [n[k], n[p]]; k = p; } };
    const tire = () => { const i = n[0], a = n.pop(), b = f.pop(); if (n.length) { n[0] = a; f[0] = b; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= n.length) break; if (c + 1 < n.length && f[c + 1] < f[c]) c++; if (f[k] <= f[c]) break; [f[c], f[k]] = [f[k], f[c]];[n[c], n[k]] = [n[k], n[c]]; k = c; } } return i; };
    const tx = px(t), ty = py(t); g[s] = 0; pousse(s, 0); let ok = false;
    while (n.length) { const i = tire(); if (i === t) { ok = true; break; } const X = i % W, Y = i / W | 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { if (!j && !k) continue; const a = X + k, b = Y + j; if (a < 0 || b < 0 || a >= W || b >= H) continue; const q = b * W + a; if (C[q] === Infinity || (j && k && (C[Y * W + a] === Infinity || C[b * W + X] === Infinity))) continue; const v = g[i] + (j && k ? 1.4142 : 1) * (C[i] + C[q]) / 2; if (v < g[q] - 1e-4) { g[q] = v; de[q] = i; pousse(q, v + Math.hypot(px(q) - tx, py(q) - ty)); } } }
    if (!ok) return null; let P = []; for (let i = t; i >= 0; i = de[i]) P.push([px(i), py(i)]); P.reverse(); P[P.length - 1] = [x1, y1];
    // on tend la corde
    const vue = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(L / .7); for (let i = 1; i < k; i++) if (this.d(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) < gab) return false; return true; };
    const Q = [P[0]]; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 46); while (j > i + 1 && !vue(P[i], P[j])) j--; Q.push(P[j]); i = j; }
    const R = []; for (let k = 0; k < Q.length - 1; k++) { const L = Math.hypot(Q[k + 1][0] - Q[k][0], Q[k + 1][1] - Q[k][1]), m = Math.max(1, Math.round(L)); for (let q = 0; q < m; q++) R.push([Q[k][0] + (Q[k + 1][0] - Q[k][0]) * q / m, Q[k][1] + (Q[k + 1][1] - Q[k][1]) * q / m]); } R.push([x1, y1]);
    for (let r = 0; r < 6; r++) for (let k = 1; k < R.length - 1; k++) { R[k][0] = (R[k - 1][0] + R[k][0] * 2 + R[k + 1][0]) / 4; R[k][1] = (R[k - 1][1] + R[k][1] * 2 + R[k + 1][1]) / 4; }
    return R;
  }
}

export class Robot {
  constructor(ter, plan) {
    this.t = ter; [this.x, this.y] = plan.depart; this.cap = plan.depart[2] * Math.PI / 180; this.v = 0; this.w = 0; this.z = 0; this.tang = 0; this.roul = 0; this.haut = this.regle = false;
    this.roues = [0, 0, 0, 0]; this.ant = { x: 0, y: 0, vx: 0, vy: 0 }; this.choc = 0; this.route = null; this.dist = 0; this.pousse = [0, 0];
  }
  poser(x, y, cap) { this.perche = null; this.x = x; this.y = y; this.cap = cap; this.v = this.w = 0; this.route = null; this.haut = this.regle = false; this.z = this.sol(x, y); }
  /* suit une liste de points ; fin : cap final ou null */
  suivre(P, fin = null, quand = null, vit = 1, ligne = false) { this.route = P && P.length ? { P, i: 0, fin, quand, vit, ligne, bloc: 0, bx: this.x, by: this.y, bc: this.cap } : null; }
  arreter() { this.route = null; }
  /* la vigie : sur la vergue, au-dessus de la voile, il roule de x0 à x1 puis s'arrête ; cap : où il se tourne ensuite. null : il redescend */
  percher(P) { this.perche = P; this.route = null; this.v = this.w = this.tang = this.roul = 0; if (P) { this.haut = this.regle = false; this.x = P.x0; this.y = P.y; this.cap = -Math.PI / 2; this.z = P.z(this.x); } }
  _vergue(dt) {
    const P = this.perche, d = P.x1 - this.x, q = P.cap === undefined ? 0 : ecart(this.cap, P.cap); this.v = vers(this.v, P.cap === undefined ? borne(d * .8, 0, P.v) : 0, 2.6, dt); this.x += Math.min(Math.max(0, d), this.v * dt); this.w = vers(this.w, borne(q * 2, -1.3, 1.3), 6, dt); this.cap += this.w * dt; this.z = P.z(this.x);
    const g = this.v * dt / .58, r = this.w * dt * 1.25 / .58; this.roues[0] += g - r; this.roues[2] += g - r; this.roues[1] += g + r; this.roues[3] += g + r; this.roul = Math.sin(this.x * .9) * .02 * Math.min(1, this.v); const A = this.ant, t = this.tv = (this.tv || 0) + dt; A.vx += (-(A.x - .05 * Math.sin(t * 1.7) - .03 * Math.sin(t * 3.9)) * 190 - A.vx * 5 + Math.sin(this.x * 1.7) * this.v * .8) * dt; A.vy += (-A.y * 190 - A.vy * 5) * dt; A.x += A.vx * dt; A.y += A.vy * dt;
  }
  maj(dt, cmd) {
    if (this.perche) return this._vergue(dt);
    const T = this.t; let av = cmd.av, to = cmd.to, vmax = (cmd.vite ? 27 : 17) * (this.regle ? .72 : 1); this.choc = Math.max(0, this.choc - dt * 4);
    if (this.route && (Math.abs(av) > .15 || Math.abs(to) > .15) && !cmd.auto) this.arreter();
    const R = this.route;
    if (R) {
      // poursuite d'un point situé un peu plus loin sur la ligne
      let i = R.i, b = 1e9; for (let k = R.i; k < Math.min(R.P.length, R.i + 14); k++) { const d = (R.P[k][0] - this.x) ** 2 + (R.P[k][1] - this.y) ** 2; if (d < b) { b = d; i = k; } } R.i = i;
      const reste = R.P.length - 1 - i, vise = R.P[Math.min(R.P.length - 1, i + (this.haut || this.regle ? 2 : 3))], fin = R.P[R.P.length - 1], df = Math.hypot(fin[0] - this.x, fin[1] - this.y);
      if (df < .5 || (reste === 0 && df < 1.1)) {
        const e = R.fin === null ? 0 : ecart(this.cap, R.fin); av = 0; if (Math.abs(e) > .04 && !R.tour) { to = borne(e * 2.4, -1, 1); if (Math.abs(to) < .22) to = Math.sign(to) * .22; } else { to = 0; if (Math.abs(this.v) < .5) { const q = R.quand; this.route = null; q && q(); } }
      } else { const e = ecart(this.cap, Math.atan2(-(vise[0] - this.x), vise[1] - this.y)); to = borne(e * 2.3, -1, 1); av = Math.max(0, 1 - Math.abs(e) * 1.1) * borne(df / 6, .28, 1) * (reste < 1 ? .6 : 1); vmax = 16 * R.vit; R.bloc += dt; if (Math.hypot(this.x - R.bx, this.y - R.by) > .8 || Math.abs(ecart(R.bc, this.cap)) > .5) { R.bloc = 0; R.bx = this.x; R.by = this.y; R.bc = this.cap; } else if (R.bloc > 2) { const q = R.quand; this.route = null; q && q(true); } }      // deux secondes sans avancer ni tourner : bloqué
    }
    const vc = av * (av < 0 ? 10 : vmax), wc = to * (2.5 - Math.abs(this.v) * .028); this.v = vers(this.v, vc, Math.abs(vc) > Math.abs(this.v) ? 4.2 : 7, dt); this.w = vers(this.w, wc, 11, dt);
    this.cap += this.w * dt; const s = -Math.sin(this.cap), c = Math.cos(this.cap); let nx = this.x + s * this.v * dt + this.pousse[0] * dt, ny = this.y + c * this.v * dt + this.pousse[1] * dt; this.pousse[0] *= Math.exp(-5 * dt); this.pousse[1] *= Math.exp(-5 * dt);
    const [rx, , rb, rh] = T.R, axe = ecart(this.cap, 0), monte = Math.abs(axe) < .85, descend = Math.abs(axe) > 2.3;
    if (!this.haut && !this.regle && this.y < rb && ny > rb - 3.4 && Math.abs(nx - rx) < 1.7 && monte && this.v > .3) this.regle = true;
    if (this.regle) { // sur la règle : guidé dans l'axe, on n'en tombe pas
      nx = vers(nx, rx, 7, dt); this.cap += (monte ? axe : ecart(this.cap, Math.PI)) * Math.min(1, dt * 5); if (ny < rb - 3.6) this.regle = false; else if (ny > rh + 1.6) { this.regle = false; this.haut = true; }
    } else { // on glisse le long des obstacles : trois disques de l'avant à l'arrière
      const r = this.route && this.route.ligne ? 1 : 1.5, H = this.haut; for (let k = 0; k < 3; k++) for (const o of [1.05, 0, -1.05]) { const px = nx + s * o, py = ny + c * o, d = T.d(px, py, H); if (d < r) { const [gx, gy] = T.pente(px, py, H), g = Math.hypot(gx, gy) || 1, p = Math.min(.4, r - d); nx += gx / g * p; ny += gy / g * p; if (o && Math.abs(this.v) > 2) { this.cap += (gx * c - gy * s) / g * p * (o > 0 ? -.25 : .25); } if (p > .06 && Math.abs(this.v) > 6) { this.choc = 1; this.v *= .8; } } }
      if (H) { const [a, b, q, e] = T.L; nx = borne(nx, a + 2, b - 2); if (ny < q + 4.6 && Math.abs(nx - rx) < 1.9 && descend && this.v > .3) { this.haut = false; this.regle = true; } else ny = borne(ny, q + 4.2, e - 2); } else { nx = borne(nx, -148, 148); ny = borne(ny, -68, 68); }
    }
    const dx = nx - this.x, dy = ny - this.y; this.x = nx; this.y = ny; const vr = (dx * s + dy * c) / Math.max(dt, 1e-3); this.v = vers(this.v, vr, Math.abs(vr) < Math.abs(this.v) - .5 ? 9 : 0, dt); this.dist += Math.hypot(dx, dy);
    // hauteur et assiette, d'après le sol sous les roues
    const av1 = this._h(1.05, 1.0), av2 = this._h(-1.05, 1.0), ar1 = this._h(1.05, -.9), ar2 = this._h(-1.05, -.9), m = (av1 + av2 + ar1 + ar2) / 4;
    this.z = vers(this.z, m, 26, dt); this.tang = vers(this.tang, Math.atan2((av1 + av2 - ar1 - ar2) / 2, 1.9) + borne((vc - this.v) * .0045, -.07, .07), 15, dt); this.roul = vers(this.roul, Math.atan2(av2 + ar2 - av1 - ar1, 4.2) + borne(this.w * this.v * .0013, -.06, .06), 15, dt);
    const g = this.v * dt / .58, q = this.w * dt * 1.25 / .58; this.roues[0] += g - q; this.roues[2] += g - q; this.roues[1] += g + q; this.roues[3] += g + q;
    const A = this.ant, ax = -(this.v - (this.vp || 0)) / Math.max(dt, .004) * .010, ay = this.w * this.v * .010; this.vp = this.v; A.vx += (-A.x * 190 - A.vx * 5 + borne(ax, -2.4, 2.4) * 60) * dt; A.vy += (-A.y * 190 - A.vy * 5 + borne(ay, -2, 2) * 60) * dt; A.x += A.vx * dt; A.y += A.vy * dt;
  }
  sol(x, y) { return this.haut ? this.t.lh : this.t.h(this.regle ? borne(x, this.t.R[0] - 1.2, this.t.R[0] + 1.2) : x, y); }
  _h(a, b) { const s = -Math.sin(this.cap), c = Math.cos(this.cap); return this.sol(this.x + s * b + c * a, this.y + c * b - s * a); }
}

/* caméra : derrière le robot, au ras de la table, avec un peu de retard ; se rapproche si un objet la gêne */
/* ressort critique : rejoint sa cible sans la dépasser, et sans jamais changer brusquement de vitesse */
const amorti = (x, b, o, T, dt) => { const w = 2 / T, q = w * dt, e = 1 / (1 + q + .48 * q * q + .235 * q * q * q), c = x - b, m = (o.v + w * c) * dt; o.v = (o.v - w * m) * e; return b + (c + m) * e; };
const COTES = [0, .17, -.17, .34, -.34, .55, -.55];

export class Suiveuse {
  constructor(ter) { this.t = ter; this.yaw = 0; this.site = .33; this.dist = 11; this.d = 11; this.ox = 0; this.oy = 0; this.o = 0; this.p = [0, 0, 0]; this.c = [0, 0, 0]; this.fov = 38; this.lib = 0; this.vd = { v: 0 }; this.vz = { v: 0 }; this.zf = 0; }
  caler(r) { this.yaw = r.cap; this.d = this.dist; this.ox = this.oy = 0; this.c = [r.x, r.y, r.z + 1.5]; this.maj(r, 1, true); }
  maj(r, dt, sec) {
    const e = ecart(this.yaw, r.cap), recul = r.v < -1.5; if (!recul) this.yaw += e * (sec ? 1 : 1 - Math.exp(-dt * (1.5 + Math.abs(r.v) * .10)));
    if (this.lib > 0) this.lib -= dt; else { this.ox = vers(this.ox, 0, Math.abs(r.v) > 3 ? 1.4 : 0, dt); this.oy = vers(this.oy, 0, Math.abs(r.v) > 3 ? 1.4 : 0, dt); }
    const a = this.yaw + this.ox, el = borne(this.site + this.oy, .07, 1.35), s = -Math.sin(a), c = Math.cos(a), k = sec ? 1 : 1 - Math.exp(-dt * 13), av = r.haut ? 1.2 : 2.2;
    const T = [r.x - Math.sin(r.cap) * av, r.y + Math.cos(r.cap) * av, r.z + 1.55]; for (let i = 0; i < 3; i++) this.c[i] += (T[i] - this.c[i]) * k;
    // longueur libre du bras ; on regarde aussi de chaque côté, pour raccourcir avant que l'obstacle n'arrive
    const L = this.dist, he = Math.cos(el), se = Math.sin(el); let be = L; for (const o of COTES) { const so = -Math.sin(a + o), co = Math.cos(a + o); for (let q = 1.8; q <= L; q += .6) { if (q - .7 + Math.abs(o) * 12 >= be) break; const x = this.c[0] - so * he * q, y = this.c[1] - co * he * q, z = this.c[2] + se * q; if (Math.abs(x) > 149 || y > 71 || y < -96 || (z < 13 && y > -70 && this.t.c(x, y) < .75)) { be = Math.max(3.4, q - .7 + Math.abs(o) * 12); break; } } }
    if (sec) { this.d = be; this.vd.v = 0; } else this.d = amorti(this.d, be, this.vd, be < this.d ? .5 : 1.5, dt); const m = 1 - this.d / L, e2 = Math.min(1.2, el + m * .75), h2 = Math.cos(e2), X = this.c[0] - s * h2 * this.d, Y = this.c[1] - c * h2 * this.d, sol = (Y < -70 ? 1 : this.t.h(X, Y)) + .9; this.zf = sec ? sol : amorti(this.zf, sol, this.vz, .5, dt);
    this.p = [X, Y, Math.max(this.c[2] + Math.sin(e2) * this.d, this.zf)];
  }
}
