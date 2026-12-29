/* Le portique des souvenirs : des tiges d'acier sortent du rail, au bord de l'image, et portent toutes les plaques, chacune pendue à sa pince.
   Rien ne flotte : les tiges ploient sous leur charge ; quand un bras décroche une plaque, la sienne remonte et les voisines se balancent.
   Une pince vide garde sa lampe allumée : elle attend que son souvenir revienne.
   Unités : celles de souvenirs.js, pixels de l'écran, origine au centre, z vers celui qui regarde. */
import * as THREE from '../../lib/three.module.min.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, doux = t => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, vers = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const NT = 8, NN = 20, NP = 28;      // tiges, noix et pinces au plus

/* des pièces à faces plates, une matière par boîte : le rail, les chariots, les pinces. L : [coin, coin, matière, occlusion] */
export const boites = L => { const P = [], N = [], I = [], a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const [p, q] of L) for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], p[i]); b[i] = Math.max(b[i], q[i]); } const e = a.map((v, i) => Math.max(1e-3, b[i] - v)); for (const [p, q, m, ao = 200] of L) for (let x = 0; x < 3; x++) for (const s of [0, 1]) { const y = (x + 1) % 3, z = (x + 2) % 3, o = P.length / 4; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const c = []; c[x] = s ? q[x] : p[x]; c[y] = u ? q[y] : p[y]; c[z] = v ? q[z] : p[z]; P.push(...c.map((w, i) => Math.round((w - a[i]) / e[i] * 65535)), m); const n = [0, 0, 0]; n[x] = s ? 127 : -127; N.push(...n, ao > 127 ? ao - 256 : ao); } s ? I.push(o, o + 1, o + 2, o, o + 2, o + 3) : I.push(o, o + 2, o + 1, o, o + 3, o + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Uint16Array(P), 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(N), 4, true)); g.setIndex(I); return { g, a, e }; };

/* la pince : un corps clair serré sur la tige, un axe, un mors sombre qui s'ouvre, une lampe. Origine : le bord haut de la plaque, au milieu */
const PINCE = [[[-.15, .0, -.36], [.15, .31, .02], 0], [[-.21, .12, -.22], [.21, .21, -.13], 2, 235], [[-.112, -.27, .045], [.112, .27, .135], 1, 235], [[-.112, -.27, .0], [.112, -.205, .05], 2], [[-.046, .09, .135], [.046, .19, .165], 4, 255]], MORS = 2;
/* la noix : ce qui serre une tige sur le rail, et ferme son bout */
const NOIX = [[[-.30, -.32, -.30], [.40, .32, .20], 0], [[-.37, -.19, -.19], [-.30, .19, .09], 2, 235], [[.12, -.326, -.10], [.20, .326, .206], 4, 255], [[-.17, -.09, .20], [.01, .09, .225], 1, 235]];

/* Un seul programme pour tout l'acier, choisi par uGenre : à la première visite, un programme de plus, c'est une demi-seconde de plus.
   0 : le rail, les chariots et les bras ; chaque sommet sait à quelle pièce il appartient, chaque pièce a sa matrice.
   1 : une tige, tube courbé ici ; la flèche croît comme le carré de la distance au rail.
   2 : une pince ou une noix. iP : place et angle ; iQ : mors ouvert, lampe, échelle ; aJ : ce qui tourne avec le mors */
export const V_ACIER = /* glsl */`precision highp float; in vec4 position, normal, iA, iB, iP; in vec3 iQ; in float aOs, aJ; uniform mat4 uOs[13], uVP; uniform vec3 uA, uE; uniform float uGenre; out vec3 vP, vN, vO; out float vAo, vM;
float creux(float a) { a *= 127.; return (a < 0. ? a + 256. : a) / 255.; }
void main() {
  vec3 p = position.xyz, n = normal.xyz;
  if (uGenre < .5) { mat4 os = uOs[int(aOs + .5)]; vO = p; vM = position.w; vAo = creux(normal.w); n = mat3(os) * n; p = (os * vec4(p, 1.)).xyz; }
  else if (uGenre < 1.5) { float t = p.x; vec3 d = normalize(iB.xyz - iA.xyz + vec3(0., 2. * iB.w * t, 0.) + vec3(1e-4, 0., 0.)), u = normalize(cross(d, vec3(0., 0., 1.))); n = u * p.y + vec3(0., 0., 1.) * p.z; vO = vec3(t * 14., p.yz * .06); vAo = .9; vM = 2.; p = mix(iA.xyz, iB.xyz, t) + vec3(0., iB.w * t * t, 0.) + n * iA.w; }
  else {
    p = uA + p * uE; vO = p; int m = int(position.w * 65535. + .5); float s = iQ.z, c, k;
    if (aJ > .5) { p.z += max(0., 1.9 / max(s, 1.) - .045); float w = iQ.x * 1.15; c = cos(w); k = sin(w); vec2 h = vec2(.17, .05), q = p.yz - h; p.yz = h + vec2(q.x * c + q.y * k, q.y * c - q.x * k); n.yz = vec2(n.y * c + n.z * k, n.z * c - n.y * k); }
    c = cos(iP.w); k = sin(iP.w); p = vec3(p.x * c - p.y * k, p.x * k + p.y * c, p.z) * s + iP.xyz; n = vec3(n.x * c - n.y * k, n.x * k + n.y * c, n.z); vM = m == 4 && iQ.y < .5 ? 1. : float(m); vAo = creux(normal.w);
  }
  vP = p; vN = n; gl_Position = uVP * vec4(p, 1.);
}`;

export class Portique {
  /* mat(genre, extra) : la matière des bras */
  constructor(grp, mat) {
    this.grp = grp; this.T = []; this.k = 0; this.ech = 34; this.x0 = 0; this.z = -8;
    const S = 26, C = 8, P = [], I = []; for (let i = 0; i <= S; i++) for (let j = 0; j < C; j++) { const a = j / C * 2 * Math.PI; P.push(i / S, Math.cos(a), Math.sin(a)); } for (let i = 0; i < S; i++) for (let j = 0; j < C; j++) { const a = i * C + j, b = i * C + (j + 1) % C; I.push(a, b, b + C, a, b + C, a + C); }
    const inst = (g, L) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); const o = {}; for (const [n, t, N] of L) { o[n] = new THREE.InstancedBufferAttribute(new Float32Array(N * t), t); o[n].setUsage(THREE.DynamicDrawUsage); q.setAttribute(n, o[n]); } q.instanceCount = 0; return { q, ...o }; };
    const ajoute = (o, genre, x) => { const m = new THREE.Mesh(o.q, mat(genre, x)); m.material.side = THREE.DoubleSide; m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 101; m.visible = false; grp.add(m); return Object.assign(o, { m }); };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); this.tiges = ajoute(inst(g, [['iA', 4, NT], ['iB', 4, NT]]), 1, {});
    const piece = (L, mors, N) => { const K = boites(L), n = K.g.attributes.position.count; K.g.setAttribute('aJ', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => (i / 24 | 0) >= mors ? 1 : 0), 1)); return ajoute(inst(K.g, [['iP', 4, N], ['iQ', 3, N]]), 2, { uA: { value: new THREE.Vector3(...K.a) }, uE: { value: new THREE.Vector3(...K.e) } }); };
    this.pinces = piece(PINCE, MORS, NP); this.noix = piece(NOIX, 99, NN);
  }
  /* L : les tiges, { id, y, x1 le bout, N plaques } depuis le rail, ou { id, sur, x, y1, N } pendue à une autre. Une tige déjà là garde son élan */
  regle(L, ech) { const v = this.T; this.ech = ech; this.r = borne(ech * .056, 1.1, 3.2); this.z = -(6.6 + this.r); this.T = L.map(t => { const o = v.find(o => o.id === t.id) || {}; return { ...t, f: o.f || 0, vf: o.vf || 0, w: o.w || 0, vw: o.vw || 0, n: o.n || 0, s: 0 }; }); for (const t of this.T) if (t.sur) t.sur = this.T.find(o => o.id === t.sur.id); return id => this.T.find(t => t.id === id); }
  /* où se trouve vraiment un point d'accroche : décalage et pente, une fois la tige pliée */
  ou(t, x, y) { if (!t) return [0, 0, 0]; if (t.sur) { const o = this.ou(t.sur, t.x), k = (t.sur.y - y) / Math.max(1, t.sur.y - t.y1); return [t.w * k, o[1], 0]; } const L = Math.max(1, this.x0 - t.x1), u = borne((this.x0 - x) / L, 0, 1); return [0, t.f * u * u, -2 * t.f * u / L]; }
  /* une plaque vient ou s'en va : la tige encaisse, ses voisines aussi */
  tire(t, x, v) { if (!t) return; if (t.sur) { t.vw += v * .5; this.tire(t.sur, t.x, v * .6); return; } const u = borne((this.x0 - x) / Math.max(1, this.x0 - t.x1), .15, 1); t.vf += v * u; t.s = Math.min(1.6, t.s + Math.abs(v) / 90 * (.4 + .6 * u)); }
  maj(dt, T, bx, D, calme) {
    const e = this.ech, x0 = this.x0 = bx - e * .62, pas = Math.min(dt, .033); for (const t of this.T) t.n = 0; for (const d of D) if (d.croche && d.s && d.s.tg) d.s.tg.n++;
    this.T.forEach((t, i) => {
      if (t.sur) { t.vw += (-11 * t.w - .8 * t.vw + (calme ? 0 : Math.sin(T * .8 + 2) * 1.4)) * pas; t.w += t.vw * pas; return; }
      const L = x0 - t.x1, f0 = -(1.2 + 3.4 * t.n / Math.max(1, t.N)) * borne(L / 620, .3, 2) + (calme ? 0 : Math.sin(T * .8 + i * 2.1) * .5); if (calme) { t.f = f0; return; } t.vf += (-150 * (t.f - f0) - 2.6 * t.vf) * pas; t.f += t.vf * pas; t.s = vers(t.s, 0, 5, dt);
    });
  }
  /* les places sont connues : on écrit les instances. Une tige qui sort pousse ses pinces devant elle */
  ecrit(D, vu) {
    const { T, x0, ech: e, z, r, k } = this, { iA, iB } = this.tiges, la = vu && T.length > 0 && k > .002; this.tiges.m.visible = this.pinces.m.visible = this.noix.m.visible = la; if (!la) return;
    let j = 0; const noix = (x, y, a, s) => { if (j >= NN) return; this.noix.iP.setXYZW(j, x, y, z, a); this.noix.iQ.setXYZ(j, 0, 1, e * s); j++; };
    T.forEach((t, i) => { t.k = doux(borne(t.sur ? k * 2.4 - 1.4 : k * 1.5 - (i % 3) * .16, 0, 1)); if (t.sur) { const [, y] = this.ou(t.sur, t.x), Y = t.sur.y + y; t.bout = mix(Y, t.y1, t.k); iA.setXYZW(i, t.x, Y, z - r, r * .82); iB.setXYZW(i, t.x + t.w * t.k, t.bout, z - r, 0); if (t.k > 0) noix(t.x, Y, Math.PI / 2, .46); } else { t.bout = mix(x0, t.x1, t.k); iA.setXYZW(i, x0, t.y, z, r); iB.setXYZW(i, t.bout, t.y, z, t.f * t.k); noix(x0 + e * .12, t.y, 0, 1); noix(t.bout, t.y + t.f * t.k, -2 * t.f / Math.max(60, x0 - t.x1), .44); } });
    let n = 0; const { iP, iQ } = this.pinces; for (const d of D) {
      const s = d.s, t = s && s.tg; if (!t || n >= NP) continue; let x, y, q = 0, a = 0; if (d.croche && d.etat === 'case') { const m = d.o.matrix.elements, h = d.h / 2; x = m[12] + m[4] * h; y = m[13] + m[5] * h; q = m[14] + m[6] * h; a = d.rz; } else { const o = this.ou(t, s.cx, s.cy); x = s.cx + o[0]; y = s.cy + o[1]; a = o[2]; if (t.sur) y = Math.max(y, t.bout); else x = Math.max(x, t.bout); }
      iP.setXYZW(n, x, y, q, a); iQ.setXYZ(n, d.mors ?? 1, d.croche ? 0 : 1, e * Math.min(1, t.k * 3)); n++;
    }
    this.tiges.q.instanceCount = T.length; this.pinces.q.instanceCount = n; this.noix.q.instanceCount = j; for (const a of [iA, iB, iP, iQ, this.noix.iP, this.noix.iQ]) a.needsUpdate = true;
  }
  cacher() { this.T = []; this.k = 0; this.tiges.m.visible = this.pinces.m.visible = this.noix.m.visible = false; }
  jeter() { for (const o of [this.tiges, this.pinces, this.noix]) { this.grp.remove(o.m); o.q.dispose(); o.m.material.dispose(); } }
}
