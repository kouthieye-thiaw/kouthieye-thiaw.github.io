/* La voile du Vogue Merry : une toile de lin tendue entre la vergue et la table, gonflée par le vent du matin, que le soleil traverse.
   Toutes les photos et tous les films du site y sont fixés, une punaise de laiton chacun ; les rangées s'allongent vers le pied, comme la toile.
   Une texture pour les images, une vidéo muette pour les films, un seul dessin pour toutes les feuilles (monde-src/mur.py).
   Unités : centimètres, secondes. */
import * as THREE from '../../lib/three.module.min.js';
import { mur, films, lecteur, joue, arrete } from './mur.js';

const SITE = new URL('../../../', import.meta.url).href;
/* le film de la ligne de tri s'ouvre sur un carton-titre : de près, on prend le passage où elle tourne */
const EXTRAIT = { 'assets/video/tri-montage.mp4': ['assets/monde/tri-ligne.mp4', 4 / 3] };

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const LX = 86, LZ = 47.8, Y0 = 30, ZT = 165, CREUX = 27, HAUT = ZT + 3.6, RANGS = 10, PH = [.835, .815];
/* la forme de la voile. s.x : ±1 au bord de la plus longue rangée de photos ; 1 − s.y : 0 sous la vergue, 2 au pied. La même en GLSL et ici, pour savoir ce qu'on pointe */
const FORME = /* glsl */`uniform float uT, uDep, uVent; vec3 forme(vec2 s) { float h = (1. - s.y) * uDep, a = abs(s.x), z = ${ZT.toFixed(1)} - h * ${LZ.toFixed(1)} + (1. - a * a) * h * h * 1.6, g = cos(a * 1.34) * sin(min(h, 2.2) * 1.32 + .1), libre = 1. - .94 * smoothstep(.8, 1.12, a) * smoothstep(1.2, 2.05, h);
  return vec3(s.x * ${LX.toFixed(1)}, ${Y0.toFixed(1)} - ${CREUX.toFixed(1)} * g * uVent * uDep + (sin(s.x * 6.2 + uT * .85 + s.y * 1.7) * .55 + sin(s.x * 2.3 - uT * .52 + s.y * 3.1) * .8) * h * .5 * libre, z); }
  /* le contour : la tête droite, les côtés creusés, le pied en arc et les deux points d'écoute qui tirent dehors */
  float bordX(float h) { return .95 + .02 * h + .043 * h * h; } float bordZ(float u) { u *= u; return 2.05 + .09 * u * u; }
  vec2 toile(vec2 k) { float u = k.x * 2. - 1., h = mix(-.075, bordZ(u), 1. - k.y); return vec2(u * bordX(h), 1. - h); }\n`;
const forme = (sx, sy) => { const h = 1 - sy; return [sx * LX, Y0 - CREUX * Math.cos(sx * 1.34) * Math.sin(Math.min(h, 2.2) * 1.32 + .1), ZT - h * LZ + (1 - sx * sx) * h * h * 1.6]; };
const COIN = [.95 + .02 * 2.14 + .043 * 2.14 ** 2, 1 - 2.14];

/* le matin derrière la fenêtre. Le soleil est celui de la toile peinte (matiere.js, fond) : un point, à un mètre cinquante derrière la vitre.
   vitre(P) : la part de soleil qui arrive en P entre les montants ; ciel(P) : la part du ciel qu'on voit de P (facteur de forme d'un rectangle, exact) */
export const JOUR = /* glsl */`uniform vec3 uPS; float vitre(vec3 P) { float f = (81. - P.y) / (uPS.y - P.y), e = .3 + 3.4 * f; vec3 q = mix(P, uPS, f); vec2 b = smoothstep(vec2(-e), vec2(e), vec2(106. - abs(q.x), min(q.z - 18.4, 124. - q.z))); return b.x * b.y * smoothstep(-e, e, abs(abs(q.x) - 37.7) - 2.5); }
  float coinV(vec2 v) { vec2 r = inversesqrt(1. + v * v); return .159155 * (v.x * r.x * atan(v.y * r.x) + v.y * r.y * atan(v.x * r.y)); }
  float ciel(vec3 P) { float d = 1. / max(81. - P.y, 4.); vec2 a = (vec2(-106., 18.4) - P.xz) * d, b = (vec2(106., 124.) - P.xz) * d; return max(0., coinV(b) + coinV(vec2(-a.x, b.y)) + coinV(vec2(b.x, -a.y)) + coinV(-a)); }\n`;

/* n feuilles en dix rangées, de plus en plus longues */
const rangees = n => { const p = Array.from({ length: RANGS }, (_, r) => n / RANGS * (.92 + .16 * r / (RANGS - 1))), L = p.map(Math.floor); let q = n - L.reduce((a, b) => a + b, 0); for (const [r] of p.map((v, r) => [r, v - Math.floor(v)]).sort((a, b) => b[1] - a[1])) if (q-- > 0) L[r]++; return L.sort((a, b) => a - b); };

/* le dessus de la vergue, où le robot fait la vigie */
export const VERGUE = { vigie: 48.4, y: Y0 + 1.6, z: x => HAUT + 1.75 - .75 * Math.abs(x) / (LX + 9), bout: LX + 5 };

export class Voile {
  /* o : { e scène, com uniformes de lumière, tete début du fragment, petit } */
  constructor(o) { Object.assign(this, o); this.g = null; this.t = -1; this.M = []; this.vise = -1; this.vu = 0; }
  charger() {
    return this.film ||= (async () => {
      const j = await mur(this.e.at, this.petit); this.M = j.M; const L = this.L = rangees(j.M.length), C = this.C = Math.max(...L); this.S = []; L.forEach((l, r) => { for (let c = 0; c < l; c++) this.S.push([(c - (l - 1) / 2) * 2 / C, 1 - (r + .5) * 2 / RANGS]); }); this._monter(j.t, j);
    })().catch(x => { this.film = null; console.warn('voile', x); });
  }
  _monter(tMur, j) {
    const G = this.g = new THREE.Group(), n = j.M.length, C = j.col, U = this.u = { ...this.com, uT: { value: 0 }, uDep: { value: 0 }, uVent: { value: 1 }, uRev: { value: 0 }, uVise: { value: -1 }, uVu: { value: 0 }, uAm: { value: 0 }, tMur: { value: tMur }, tFilms: { value: null }, uFilms: { value: 0 }, uGrille: { value: new THREE.Vector4(C, j.lig, j.films[0], j.films[1]) }, uPas: { value: new THREE.Vector2(2 / this.C, 2 / RANGS) }, uRang: { value: this.L }, uGk: { value: new THREE.Vector2(-1, -1) }, uGm: { value: new THREE.Vector2() }, uGr: { value: new THREE.Vector2(1, 1) }, tG0: { value: null }, tG1: { value: null } };
    const TETE = this.tete + JOUR, SOMMET = 'precision highp float; precision highp int; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uGrille; uniform vec2 uPas; uniform float uVise, uVu, uRev;\n' + FORME + JOUR + 'void pose(vec3 p, out float z) { vec4 w = viewMatrix * vec4(p, 1.); z = -w.z; gl_Position = projectionMatrix * w; }\n';
    const ajoute = (geo, vs, fs, extra) => { const m = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SOMMET + vs, fragmentShader: TETE + fs, uniforms: { ...U, ...extra }, side: THREE.DoubleSide })); m.frustumCulled = false; G.add(m); return m; };
    const instances = (base, n, A) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); for (const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(A[k][0], A[k][1])); g.instanceCount = n; return g; };

    /* ---------- la toile : des laizes cousues, des gaines, des renforts aux coins ; plus il y a d'épaisseurs, moins le jour passe ---------- */
    ajoute(new THREE.PlaneGeometry(1, 1, 96, 64), `in vec2 uv; out vec2 vS; out vec3 vP, vN; out float vZ, vE; void main() { vS = toile(uv); vP = forme(vS); vec3 dx = forme(vS + vec2(.02, 0.)) - vP, dz = forme(vS + vec2(0., .02)) - vP; vN = normalize(cross(dx, dz + vec3(0., 0., 1e-4))); if (vN.y > 0.) vN = -vN; vE = ciel(vP); pose(vP, vZ); }`,
      `in vec2 vS; in float vE; uniform sampler2D tGrain; uniform vec2 uPas; uniform float uRang[${RANGS}], uRev; float bordX(float h) { return .95 + .02 * h + .043 * h * h; } float ourlet(float d, float l, float w) { return 1. - smoothstep(l - w, l + w, d); } void main() {
  float h = 1. - vS.y, e = bordX(h), a = abs(vS.x), u2 = vS.x / e; u2 *= u2; vec2 c = vec2(vS.x * ${LX.toFixed(1)}, h * ${LZ.toFixed(1)}), w = fwidth(c) * .7 + .04, b = vec2((e - a) * ${LX.toFixed(1)}, (2.05 + .09 * u2 * u2 - h) * ${LZ.toFixed(1)}); float t = (h + .075) * ${LZ.toFixed(1)}, lz = abs(mod(c.x + 10.75, 21.5) - 10.75), ris = min(abs(c.y - ${(LZ * .4).toFixed(2)}), abs(c.y - ${(LZ * .8).toFixed(2)}));
  float r1 = length(b), r2 = length(vec2(b.x, t)), ep = 1. + ourlet(lz, .7, w.x) + ourlet(ris, .75, w.y) + ourlet(min(min(b.x, b.y), t), 2.4, max(w.x, w.y)) + ourlet(r1, 19., w.x) + ourlet(r1, 11., w.x) + ourlet(r2, 10., w.x);
  // les plis : tirés vers les points d'écoute, froncés sous la vergue, et le froissement du lin
  vec4 g = texture(tGrain, c * .0045), g2 = texture(tGrain, c * .017 + .3); float th = atan(b.y, b.x), f1 = cos(th * 15. + g.r * 5.) * exp(-r1 * .038) * .5, th2 = atan(t, b.x), f2 = cos(th2 * 12. + g.r * 4.) * exp(-r2 * .06) * .35, sx = sign(vS.x); vec2 pli = vec2(sin(th) * f1 + sin(th2) * f2, 0.) * sx + vec2(sin(c.x * .85 + g.r * 7.) * exp(-t * .15) * .32, cos(th) * f1 - cos(th2) * f2) + (g.gb - .5) * vec2(.62, .5) + (g2.gb - .5) * .22;
  vec3 N = normalize(vN), X = normalize(vec3(-N.y, N.x, 0.)), Z = cross(N, X); if (Z.z < 0.) Z = -Z; N = normalize(N + X * pli.x + Z * pli.y);
  // le tissage, visible de près seulement ; de loin il n'en reste que les fils plus gros
  vec2 q = c * 7.5, fw = fwidth(q); float pres = (1. - smoothstep(.25, .8, max(fw.x, fw.y))), dam = mod(floor(q.x) + floor(q.y), 2.); vec2 s = sin(fract(q) * 3.14159); float til = mix(s.x * .6 + s.y * .4, s.y * .6 + s.x * .4, dam), gros = texture(tGrain, c * vec2(.010, .55)).a + texture(tGrain, c * vec2(.55, .010) + .37).a - 1.;
  // l'ombre que chaque photo pose sur la toile : fine sous la punaise, large au bas qui rebique
  float rg = clamp(floor(h / uPas.y), 0., ${RANGS - 1}.), nb = uRang[int(rg)], x = vS.x / uPas.x + nb * .5, co = clamp(floor(x), 0., nb - 1.); vec2 k = (vec2(x - co, h / uPas.y - rg) - .5) * uPas * vec2(${LX.toFixed(1)}, ${LZ.toFixed(1)}), hs = uPas * vec2(${(LX * PH[0] / 2).toFixed(2)}, ${(LZ * PH[1] / 2).toFixed(2)}); float bas = clamp(k.y / hs.y * .5 + .5, 0., 1.), la = smoothstep(0., .6, uRev - .45 - length(vec2((co + .5 - nb * .5) * uPas.x, 1. - (rg + .5) * uPas.y)) * 1.8); vec2 dd = max(abs(k - vec2(.12, mix(.1, .7, bas))) - hs, 0.); float om = 1. - .6 * la * exp(-dot(dd, dd) / mix(.22, 1.5, bas));
  vec3 Ls = normalize(uPS - vP), V = normalize(cameraPosition - vP), lin = vec3(.70, .635, .53) * (1. + gros * .22) * mix(1., .62 + .5 * til, pres * .75); float so = vitre(vP), mu = max(dot(-Ls, V), 0.), T = exp(-.62 * (ep - 1.)) * (1. - gros * .34) * mix(1., 1.35 - .55 * til, pres * .8);
  vec3 face = uCF * (.72 + .50 * N.z - .35 * N.y) + uCL * .8 + uCS * (.030 + .055 * (1. - smoothstep(50., 150., vP.z)) * (1. - .5 * N.z)), jour = (uCS * .15 + uCF * .55) * vE + uCS * so * (.175 * max(dot(-N, Ls), 0.) + .11 * pow(mu, 20.) + .8 * pow(mu, 460.));
  sortie = vec4(serre(lin * face * om + vec3(1., .87, .66) * jour * T * mix(1., om, .4)), vZ); }`, { tGrain: this.e.U.tGrain });

    /* ---------- la ralingue : un cordage cousu tout autour ---------- */
    const TR = `in vec3 vK; uniform vec3 uTon; void main() { vec3 N = normalize(vN), Ls = normalize(uPS - vP); float tor = .5 + .5 * sin(vK.x * 6.2832 + vK.y), k = (1. - smoothstep(.3, 1.4, fwidth(vK.x * 6.2832))), s = max(dot(N, Ls), 0.) * vitre(vP); sortie = vec4(serre(uTon * mix(1., .55 + .7 * tor, k) * (uCF * (1. + .45 * N.z - .35 * N.y) + uCS * (.30 * s + .03) + uCL * .7)), vZ); }`, corde = { uTon: { value: new THREE.Vector3(.44, .33, .195) } };
    { const P = [], D = [], A = [], I = [], F = 6, tour = [], seg = (a, b, k) => { for (let i = 0; i < k; i++) tour.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k, Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])]); }; seg([0, 1], [0, 0], 48); seg([0, 0], [1, 0], 72); seg([1, 0], [1, 1], 48); seg([1, 1], [0, 1], 72); const N = tour.length;
      tour.forEach((t, i) => { for (let c = 0; c < F; c++) { P.push(t[0], t[1], i); D.push(t[2], t[3]); A.push(c / F * Math.PI * 2); const j = (i + 1) % N, d = (c + 1) % F; I.push(i * F + c, j * F + c, i * F + d, j * F + c, j * F + d, i * F + d); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('sens', new THREE.Float32BufferAttribute(D, 2)); g.setAttribute('ang', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(I);
      ajoute(g, `in vec3 position; in vec2 sens; in float ang; out vec3 vP, vN, vK; out float vZ; void main() { vec3 p = forme(toile(position.xy)), q = forme(toile(clamp(position.xy + sens * .01, 0., 1.))) - forme(toile(clamp(position.xy - sens * .01, 0., 1.))), t = normalize(q + vec3(1e-5)), a = normalize(cross(t, vec3(0., 1., .02))), b = cross(t, a); vN = a * cos(ang) + b * sin(ang); vP = p + vN * .5; vK = vec3(position.z * 2.4, ang, 0.); pose(vP, vZ); }`, TR, corde); }

    /* ---------- les cordages : balancines, bras et écoutes. Une extrémité peut suivre un coin de la toile ; les écoutes tirent vers la table pendant le générique (uAm 0), et vont au mur quand la visite reprend, pour ne traverser aucun objet (uAm 1) ---------- */
    const cor = [[[-44, Y0 + 2, HAUT + 1.4, 0], [-36, Y0 + 6, 176.7, 0], .18], [[44, Y0 + 2, HAUT + 1.4, 0], [36, Y0 + 6, 176.7, 0], .18], [[-LX - 3, Y0 + 2, HAUT, 0], [-147, 62, 1, 7], .17], [[LX + 3, Y0 + 2, HAUT, 0], [147, 62, 1, 7], .17], [[-COIN[0], COIN[1], 0, 1], [-146, -30, 1, 3], .26], [[COIN[0], COIN[1], 0, 1], [146, -30, 1, 3], .26]];
    ajoute(instances(new THREE.CylinderGeometry(1, 1, 1, 6, 24, true), cor.length, { iA: [Float32Array.from(cor.flatMap(c => c[0])), 4], iB: [Float32Array.from(cor.flatMap(c => c[1])), 4], iR: [Float32Array.from(cor.map(c => c[2])), 1] }), `in vec3 position, normal; in vec4 iA, iB; in float iR; uniform float uAm; out vec3 vP, vN, vK; out float vZ; void main() { vec3 a = iA.w > .5 ? forme(iA.xy) : iA.xyz, d = mix(iB.xyz, vec3(sign(iB.x) * 118., 76.6, 52.), iA.w * uAm) - a, t = normalize(d), x = normalize(cross(t, vec3(.1, .2, 1.))), y = cross(t, x); float u = position.y + .5; vN = x * normal.x + y * normal.z; vP = a + d * u - vec3(0., 0., iB.w * 4. * u * (1. - u)) + vN * iR; vK = vec3(u * length(d) * 1.1, atan(normal.z, normal.x), 0.); pose(vP, vZ); }`, TR, corde);

    /* ---------- la vergue et ses rabans ---------- */
    const T = [], N = [], I = [], range = q => { const k = T.length / 3; T.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); I.push(...Array.from(q.index.array, i => i + k)); }, maille = (fs, x) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setIndex(I.slice()); T.length = N.length = I.length = 0; return ajoute(q, `in vec3 position, normal; out vec3 vP, vN, vK; out float vZ; void main() { vP = position; vN = normal; vK = vec3(position.x, 0., 0.); pose(vP, vZ); }`, fs, x); };
    for (const s of [-1, 1]) { const q = new THREE.CylinderGeometry(1.0, 1.75, LX + 9, 18, 6); q.translate(0, (LX + 9) / 2, 0); q.rotateZ(-s * Math.PI / 2); q.translate(0, Y0 + 1.6, HAUT); range(q); const b = new THREE.SphereGeometry(1.15, 12, 8); b.translate(s * (LX + 9), Y0 + 1.6, HAUT); range(b); }
    maille(`uniform sampler2D tGrain; uniform vec3 uTon; uniform vec2 uRob; void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP); vec4 g = texture(tGrain, vec2(vP.x * .012, atan(N.y, N.z) * .8)); float om = 1. - uRob.y * .72 * smoothstep(-.1, .8, N.z) * (1. - smoothstep(.7, 2.6, abs(vP.x - uRob.x))); float s = max(dot(N, normalize(uPS - vP)), 0.) * vitre(vP); vec3 c = uTon * om * (.72 + .56 * g.a) * (uCF * (1.05 + .5 * N.z - .3 * N.y) + uCS * (.3 * s + .035 - .02 * N.z) + uCL * .7); c += uCF * .10 * pow(max(dot(reflect(-V, N), normalize(vec3(-.2, -.6, .7))), 0.), 30.); sortie = vec4(serre(c), vZ); }`, { uTon: { value: new THREE.Vector3(.50, .31, .165) }, tGrain: this.e.U.tGrain, uRob: this.rob = { value: new THREE.Vector2() } });
    for (let x = -LX + 10.75; x < LX - 5; x += 10.75) { const q = new THREE.TorusGeometry(2.25, .2, 6, 20); q.rotateY(Math.PI / 2); q.rotateZ(.16); q.translate(x, Y0 + 1.3, HAUT - .55); range(q); }
    for (const s of [-1, 1]) { const q = new THREE.CylinderGeometry(1.5, 1.5, .5, 20); q.rotateX(Math.PI / 2); q.translate(s * 36, Y0 + 6, 177.8); range(q); const o = new THREE.TorusGeometry(.75, .2, 6, 18); o.rotateX(Math.PI / 2); o.translate(s * 36, Y0 + 6, 177.1); range(o); } maille(TR, corde);      // les pitons du plafond

    /* ---------- les feuilles : quadrillage léger pour épouser la courbe. Chacune se pose d'un coup sec, tenue par le haut, puis l'image monte ---------- */
    const al = k => { const q = Math.sin(k * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); }, A = new Float32Array(n * 4), B = new Float32Array(n * 3), S = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) { const s = this.S[k]; A.set([k % C, k / C | 0, k, j.M[k].f ?? -1], k * 4); B.set([(al(k) - .5) * .066, al(k + 400), .35 + Math.hypot(...s) * 1.8 + al(k + 900) * .35], k * 3); S.set(s, k * 2); }
    const I3 = { iA: [A, 4], iB: [B, 3], iS: [S, 2] };
    ajoute(instances(new THREE.PlaneGeometry(1, 1, 5, 5), n, I3), `in vec3 position; in vec2 uv, iS; in vec4 iA; in vec3 iB; out vec2 vU; out vec4 vA; out vec3 vP, vN; out float vZ, vR, vE; void main() { vA = iA; vU = uv; float v = iA.z == uVise ? uVu : 0., a = iB.x * (1. - v), t = uRev - iB.z, bas = .5 - position.y, ph = 1.5 * exp(-5.2 * max(t, 0.)) * abs(cos(max(t, 0.) * 7.)); vec2 d = position.xy * vec2(${PH}) * (1. + v * .55); d = vec2(d.x * cos(a) - d.y * sin(a) * .7, d.x * sin(a) * 1.3 + d.y * cos(a)); d.y += bas * ${PH[1]} * (1. - cos(ph));
  vec2 s = iS + d * uPas; vec3 p = forme(s), dx = forme(s + vec2(.02, 0.)) - p, dz = forme(s + vec2(0., .02)) - p, n = normalize(cross(dx, dz)); if (n.y > 0.) n = -n; vN = normalize(n * cos(ph) + normalize(dz) * (sin(ph) + .19 * bas * (.35 + iB.y))); p += n * (.16 + v * 7. + .75 * bas * bas * (.35 + iB.y) + bas * ${(LZ * 2 / RANGS * PH[1]).toFixed(2)} * sin(ph)); vP = p; vE = ciel(p); vR = clamp((t - .3) / 1.1, 0., 1.); pose(p, vZ); if (t < 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
      `in vec2 vU; in vec4 vA; in float vR, vE; uniform sampler2D tMur, tFilms, tG0, tG1; uniform vec4 uGrille; uniform float uFilms, uVise, uVu; uniform vec2 uGk, uGm, uGr; vec2 cadre(vec2 c, float r) { float a = 4. / 3., k; if (r < a) { k = r / a; return vec2(c.x, .42 * (1. - k) + c.y * k); } k = a / r; return vec2(.5 * (1. - k) + c.x * k, c.y); } void main() {
  vec4 fA = floor(vA + .5); vec2 b = vec2(.035, .045), q = (vU - b) / (1. - 2. * b); vec3 blanc = vec3(.86, .845, .81); vec2 fq = fwidth(q) * .8 + 1e-4, dq = smoothstep(-fq, fq, q) * smoothstep(-fq, fq, 1. - q); float dans = dq.x * dq.y; vec2 c = clamp(vec2(q.x, 1. - q.y), .004, .996), u = (fA.xy + c) / uGrille.xy;  vec2 gx = dFdx(vU) / uGrille.xy, gy = dFdy(vU) / uGrille.xy; vec3 f = textureGrad(tMur, u, gx, -gy).rgb;
  if (fA.w >= 0. && uFilms > .5) { float k = fA.w; vec2 uf = (vec2(mod(k, uGrille.z), floor(k / uGrille.z)) + clamp(c, .012, .988)) / uGrille.zw; f = texture(tFilms, uf).rgb; } if (fA.z == uGk.x) f = mix(f, texture(tG0, cadre(c, uGr.x)).rgb, uGm.x); else if (fA.z == uGk.y) f = mix(f, texture(tG1, cadre(c, uGr.y)).rgb, uGm.y); f *= f; float l = dot(f, vec3(.2126, .7152, .0722)), k = dans * smoothstep(l * .62, l * .62 + .34, vR * 1.02); vec3 alb = mix(blanc, f * .94 + .006, k); alb = mix(alb, vec3(dot(alb, vec3(.3, .59, .11))) * vec3(1.04, .99, .90), (1. - smoothstep(.55, 1., vR)) * k * .8);
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), Ls = normalize(uPS - vP); float so = vitre(vP), mu = max(dot(-Ls, V), 0.), v = fA.z == uVise ? uVu : 0.;
  vec3 face = uCF * (1.75 + .3 * N.z - .35 * N.y + v * .7) + uCL * .8 + uCS * (.040 + .045 * (1. - smoothstep(50., 150., vP.z))), jour = (uCS * .15 + uCF * .55) * vE * .10 + uCS * so * (.026 * max(dot(-N, Ls), 0.) + .018 * pow(mu, 26.) + .07 * pow(mu, 620.));
  vec3 col = alb * (face + jour * vec3(1.05, .96, .80)); col += uCF * .11 * pow(max(dot(reflect(-V, N), normalize(vec3(-.25, -.62, .74))), 0.), 22.); sortie = vec4(serre(col), vZ); }`);
    const cl = new THREE.SphereGeometry(.52, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2); cl.scale(1, .55, 1);
    ajoute(instances(cl, n, I3), `in vec3 position, normal; in vec2 iS; in vec4 iA; in vec3 iB; out vec3 vP, vN; out float vZ; void main() { vec2 s = iS + vec2(0., ${(PH[1] / 2 - .055).toFixed(4)} * uPas.y); vP = forme(s) + vec3(position.x, -abs(position.y) - .2, position.z); vN = vec3(normal.x, -abs(normal.y), normal.z); pose(vP, vZ); if (uRev < iB.z || (iA.z == uVise && uVu > .1)) gl_Position = vec4(2., 2., 2., 1.); }`,
      `void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP), R = reflect(-V, N), t = vec3(.80, .56, .23); vec3 c = t * (uCF * (.75 + .7 * N.z) + uCS * .05 + uCL * .7) + (uCF * 1.3 + uCS * .06) * t * pow(max(dot(R, normalize(vec3(-.3, -.5, .8))), 0.), 14.); sortie = vec4(serre(c), vZ); }`);
    this.G = G; G.visible = false; this.e.scene.add(G);
  }
  /* la toile tombe de la vergue, le vent la gonfle, puis les photos s'y posent, du centre vers les bords */
  hisser(sec) { this.charger().then(() => { if (!this.g) return; this.vues = true; this.g.visible = true; this.voulu = true; if (this.t < 0) this.t = sec ? 60 : 0; this._films(); }); }
  ranger() { this.gros(-1); this.t = -1; this.voulu = false; if (this.g) this.g.visible = false; this.arretFilms(); }
  _films() { const f = films(); this.u.tFilms.value = f.t; f.veut('voile', true); }
  arretFilms() { films().veut('voile', false); }
  _vue() { const c = this.e.cam, F = this.champ ||= new THREE.Frustum(), M = this.mc ||= new THREE.Matrix4(), B = this.boite ||= new THREE.Box3().setFromPoints(Array.from({ length: 25 }, (_, i) => new THREE.Vector3(...forme(i % 5 / 2 - 1, 1 - Math.floor(i / 5) / 4 * 2.14)))).expandByScalar(4); return F.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).intersectsBox(B); }
  /* de près, un film reprend sa vraie finesse : deux lecteurs se relaient, l'un joue pendant que l'autre charge le suivant */
  gros(k, suivant = -1) {
    if (!this.u || this.petit) return; const V = this.V ||= [0, 1].map(() => { const v = lecteur(), t = new THREE.Texture(v); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.isVideoTexture = true; t.update = () => {}; return { v, t, k: -1, on: false, vu: -1 }; });
    for (const q of [k, suivant]) { if (q < 0 || V.some(x => x.k === q)) continue; const x = V.find(x => x.k !== k && x.k !== suivant) || V[0], m = this.M[q]; x.k = q; x.on = false; x.v.src = SITE + (EXTRAIT[m.v] ? EXTRAIT[m.v][0] : m.h || m.v); x.v.onplaying = () => { x.on = x.k === q; }; }
    V.forEach((x, i) => { this.u.uGk.value.setComponent(i, x.k); if (x.k >= 0) this.u.uGr.value.setComponent(i, EXTRAIT[this.M[x.k].v] ? EXTRAIT[this.M[x.k].v][1] : this.M[x.k].r); if (x.k === k && k >= 0) joue(x.v); else if (x.v.src) arrete(x.v); if (k < 0) { x.k = -1; x.on = false; } }); this.u.tG0.value = V[0].t; this.u.tG1.value = V[1].t;
  }
  /* milieu d'une feuille, et sa normale tournée vers la pièce */
  centre(k) { const [sx, sy] = this.S[k], p = forme(sx, sy), a = forme(sx + .02, sy), b = forme(sx, sy + .02), u = a.map((v, i) => v - p[i]), w = b.map((v, i) => v - p[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], q = Math.hypot(...n) * (n[1] > 0 ? -1 : 1); return [...p, ...n.map(v => v / q)]; }
  maj(dt, T) {
    if (!this.g || this.t < 0) return; if (this.V) this.V.forEach((x, i) => { if (x.on && x.v.readyState > 1 && x.v.currentTime !== x.vu) { x.vu = x.v.currentTime; x.t.needsUpdate = true; } const v = this.u.uGm.value; v.setComponent(i, borne(v.getComponent(i) + (x.on && x.k >= 0 ? dt : -dt) * 2.5, 0, 1)); });
    // pendant la visite, la voile est presque toujours hors champ : ses films s'arrêtent alors, ils coûtaient une image sur douze
    if ((this.tv = (this.tv || 0) - dt) < 0) { this.tv = .3; const v = !this.amarre || this._vue(); if (v !== this.vues) { this.vues = v; v ? this._films() : this.arretFilms(); } }
    this.t += dt; const u = this.u, t = this.t, am = this.amarre ? 1 : 0; u.uAm.value += (am - u.uAm.value) * (am ? Math.min(1, dt * 2.2) : 1); const c = Math.max(0, t - 1.5), s = Math.max(0, t - 1.15); u.uFilms.value = films().on ? 1 : 0; u.uT.value = T;
    u.uDep.value = this.calme ? 1 : t < 1.5 ? .02 + .98 * (t / 1.5) ** 2.2 : 1 + .045 * Math.exp(-c * 3.2) * Math.sin(c * 11); u.uVent.value = (.93 + .07 * Math.sin(T * .43) + .04 * Math.sin(T * 1.07 + 1)) * (this.calme ? 1 : 1 - .85 * Math.exp(-s * 1.7) * Math.cos(s * 3.1)); u.uRev.value = this.calme ? 99 : Math.max(0, t - 2.4);
    const vu = this.vise >= 0 ? 1 : 0; this.vu += (vu - this.vu) * Math.min(1, dt * 9); u.uVu.value = this.vu; if (vu) u.uVise.value = this.vise;
  }
  /* la feuille pointée : rayon O + tV */
  touche(O, V) {
    if (!this.g || !this.g.visible || this.t < 3) return null; const dx = LX / this.C, dz = LZ / RANGS, P = this.P ||= this.S.map(s => forme(...s)); let m = -1, b = 1e9;
    P.forEach((p, k) => { const t = (p[1] - O.y) / V.y; if (t < 1) return; const x = Math.abs(O.x + V.x * t - p[0]) / dx, z = Math.abs(O.z + V.z * t - p[2]) / dz, d = Math.max(x, z); if (d < 1.02 && d < b) { b = d; m = k; } }); return m < 0 ? null : m;
  }
}
