/* L'air de trois saisons du récit : le sable du départ, la neige de janvier, les feuilles de l'automne.
   Le sable et la neige passent pendant le vol puis se taisent. Les feuilles sont à leur vraie taille : elles tombent dans la lampe, se posent sur la table, et le robot les bouscule. */
import * as THREE from '../../lib/three.module.min.js';
import { COMMUN } from './matiere.js';

const AIRS = { depart: 'sable', echelon: 'neige', trame: 'feuilles' }, al = (a = 0, b = 1) => a + (b - a) * Math.random();
const Qa = new THREE.Quaternion(), Qb = new THREE.Quaternion(), Ax = new THREE.Vector3(), Zz = new THREE.Vector3(0, 0, 1), Ps = new THREE.Vector3(), Sc = new THREE.Vector3();

/* la lumière reçue en un point de l'air : celle du sol, prise là où le rayon de la lampe qui passe par ce point touche la table */
const LUMIERE = /* glsl */`
vec4 recu(vec3 P) { vec4 l = solLod(P.xy, 3.); float h = uLampe.z - P.z, k = uLampe.z / max(h, 2.); l.z = h > 2. ? solLod(uLampe.xy + (P.xy - uLampe.xy) * k, 2.).z * min(k * k, 7.) : 0.; return l; }
vec3 phare(vec3 P) { vec3 d = P - uPhareP; float r2 = dot(d, d) + .01; return uPhareC * smoothstep(.76, .965, dot(d / sqrt(r2), uPhareD)) * 2.2 / (r2 * .010 + 1.); }
`;

function grains(U, image, n) {
  const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), 2)); g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 300);
  const m = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, defines: { TAPS: 4 }, uniforms: { ...U, uFoc: image.U.uFoc, uA: image.U.uA, uR: image.U.uR, uH: { value: 900 }, uNeige: { value: 0 }, uK: { value: 0 }, uVent: { value: new THREE.Vector3() }, uVit: { value: new THREE.Vector3() }, uOu: { value: new THREE.Vector2() }, uAlb: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: `precision highp float; precision highp sampler2D; in vec2 position; in vec4 aA; uniform mat4 viewMatrix, projectionMatrix; uniform sampler2D tGrain; uniform vec3 uVent, uVit; uniform vec2 uOu; uniform float uTemps, uH, uNeige, uK, uFoc, uA, uR; out vec2 u; out vec3 vP; out float vA;
void main() {
  float w = .75 + aA.w * .5, t = uTemps * w, r, a = uK; vec3 p;
  if (uNeige > .5) { vec3 b = vec3(210., 140., 60.), q = fract(aA.xyz + uVent * w / b); p = (q - vec3(.5, .5, 0.)) * b; p.xy += vec2(sin(t * .9 + aA.z * 40.), cos(t * .73 + aA.x * 40.)) * 1.8; r = .12 + .17 * aA.w * aA.w; a *= smoothstep(0., .03, q.z) * (1. - smoothstep(.9, 1., q.z)); }
  else { const vec2 b = vec2(124., 86.); vec2 q = fract(aA.xy + (uVent.xy * w - uOu) / b); p = vec3(uOu + (q - .5) * b, .12 + 6. * pow(max(aA.z, 1e-4), 3.4) + .4 * aA.z * sin(t * 2.2 + aA.x * 50.)); p.y += sin(p.x * .06 + uTemps * .7) * 2.4; r = .017 + .02 * aA.w * aA.w;
    float n = textureLod(tGrain, p.xy * vec2(.0042, .0105) - uVent.xy * vec2(.0016, .0040), 3.).r; a *= smoothstep(.38, .68, n) * smoothstep(0., .1, q.x) * (1. - smoothstep(.9, 1., q.x)) * smoothstep(0., .1, q.y) * (1. - smoothstep(.9, 1., q.y)); }
  vec4 v = viewMatrix * vec4(p, 1.); float px = projectionMatrix[1][1] * uH * .5 / max(-v.z, 1.), f = min(uR, abs(uA * (1. - uFoc / max(-v.z, .3)))) * 1.6 / px, R = sqrt(r * r + f * f + .5 / (px * px)); vec2 o;
  if (uNeige > .5) { a *= min(1., 1.5 * r * r / (R * R)); o = position * R * 1.45; }
  else { vec2 d = (viewMatrix * vec4(uVit * w, 0.)).xy * .014; float L = length(d) + 1e-4; d /= L; a *= min(1., 1.6 * r / R) * L / (L + R); o = d * position.x * (L * .5 + R) + vec2(-d.y, d.x) * position.y * R * 1.3; }
  v.xy += o; u = position; vP = p; vA = a; gl_Position = v.z > -3. || a < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
}`,
    fragmentShader: COMMUN + LUMIERE + `in vec2 u; in vec3 vP; in float vA; out vec4 s; uniform vec3 uAlb; uniform float uNeige;
void main() { float d = dot(u, u); if (d > 1.) discard; vec3 c = vec3(.050, .066, .092) * uNeige + uAlb * (eclat(recu(vP), vP.xy) + solS(vP.xy, 2.) * uCS + phare(vP)); float a = vA * (1. - d) * (1. - d * .5); s = vec4(serre(c) * a, a); }`
  });
  // la profondeur du décor reste celle du décor. Le sable couvre ; la neige ajoute sa lumière : dans une image comprimée en c / (1 + c), c'est le mode « écran » qui additionne sans brûler
  m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 7; o.visible = false; return o;
}

/* deux feuilles : l'une ovale et dentée, l'autre à cinq lobes. Longueur 1, pliées le long de la nervure, un peu enroulées. aV : distance à la nervure, rang des nervures fines, distance au bord */
function feuille(lobes) {
  const P = [], V = [], I = [], sommet = (x, y, z, a, b, c) => { P.push(x, y, z); V.push(a, b, c); return P.length / 3 - 1; }, quad = (a, b, c, d) => I.push(a, b, c, b, d, c);
  if (!lobes) {
    const N = 26, M = 8; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const t = i / N, s = j / M * 2 - 1, k = Math.abs(s), w = .29 * Math.sin(Math.PI * Math.pow(t, .8)) ** .8 * (1 + .09 * (i % 2 ? 1 : -1) * k ** 6), x = s * w, y = t - .5 + k * w * .12; sommet(x, y, k * w * .34 + .20 * (t - .45) ** 2 + .014 * Math.sin(t * 34) * k + .03 * s, k * w, (t - k * .30) * 9, (1 - k) * w * 2.4); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; quad(a, a + 1, a + M + 1, a + M + 2); }
  } else {
    const A = [[0, .62], [.98, .54], [-.98, .54], [1.98, .34], [-1.98, .34]], N = 96, M = 7, bord = th => { let r = .17; for (const [a, l] of A) { const d = Math.abs(th - a); r = Math.max(r, l * Math.max(0, 1 - (d / .47) ** 1.15) * (1 + .13 * Math.max(0, Math.cos(d * 26)) * (d > .08 ? 1 : 0))); } return r * (1 - .75 * Math.max(0, Math.abs(th) - 2.6) / .54); };
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const th = (i / N * 2 - 1) * Math.PI, q = j / M, r = bord(th) * q; let m = 9, a0 = 0; for (const [a] of A) { const d = Math.abs(th - a); if (d < m) { m = d; a0 = a; } } const dv = r * Math.sin(Math.min(m, 1.5)), x = Math.sin(th) * r, y = Math.cos(th) * r - .12; sommet(x, y, dv * .30 + .55 * r * r * (.5 + .5 * Math.sin(th * 2 + .8)) + .01 * Math.sin(r * 40), dv, (r * Math.cos(m) - dv * .8) * 12, (1 - q) * bord(th)); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j; quad(a, a + 1, a + M + 1, a + M + 2); }
  }
  // le pétiole
  const y0 = lobes ? -.12 : -.5, b = P.length / 3; for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) sommet(s * (.011 + (i > 4 ? .008 : 0)) + .05 * (i / 5) ** 2, y0 - i / 5 * .3, (lobes ? 0 : .045) + .06 * (i / 5) ** 2, 0, .1, 9); for (let i = 0; i < 5; i++) quad(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const limbe = (U, k, t) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide, defines: { TAPS: 6 }, uniforms: { ...U, uF: { value: new THREE.Vector2(k, t) } },
  vertexShader: `precision highp float; in vec3 position, normal, aV; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vP, vN, vV; out vec2 vQ; out float vZ; void main() { vec4 p = modelMatrix * vec4(position, 1.), v = viewMatrix * p; vP = p.xyz; vN = mat3(modelMatrix) * normal; vV = aV; vQ = position.xy; vZ = -v.z; gl_Position = projectionMatrix * v; }`,
  fragmentShader: COMMUN + LUMIERE + `in vec3 vP, vN, vV; in vec2 vQ; in float vZ; out vec4 s; uniform vec2 uF;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), L = normalize(uLampe - vP); if (dot(N, V) < 0.) N = -N; vec4 g = texture(tGrain, vQ * .23 + uF.x), h = texture(tGrain, vQ * 1.3 + uF.x);
  vec3 c = mix(vec3(.60, .25, .035), vec3(.36, .062, .016), clamp(uF.y + (g.r - .5) * 1.3, 0., 1.)); c = mix(c, vec3(.58, .38, .06), smoothstep(.02, .10, vV.z) * smoothstep(.44, .66, g.r) * .45); c *= .72 + .56 * h.a;
  float ner = max(1. - smoothstep(.004, .013, vV.x), (1. - smoothstep(.03, .12, abs(fract(vV.y) - .5))) * .45 * step(vV.z, 5.)); c = mix(c, c * 1.35 + vec3(.05, .028, .008), ner); c = mix(c, vec3(.075, .032, .014), (1. - smoothstep(.0, .055, vV.z + (h.r - .5) * .05)) * .7);
  vec4 l = recu(vP); float om = ombre(tOmbreL, tLoinL, uMatL, uOmL, vP + L * .16), nl = dot(N, L); l.z *= mix(.05, 1., om) / max(L.z, .35);
  // à contre-jour, la lampe passe à travers
  vec3 lam = l.z * uCL, irr = (eclat(vec4(l.xy, 0., l.w), vP.xy) + solS(vP.xy, 1.) * uCS) * (.7 + .3 * N.z) + phare(vP) * .8 + solLod(vP.xy, 5.).z * uCL * vec3(.68, .43, .25);      // la table éclairée renvoie sa lumière chaude vers le haut
  vec3 r = c * (irr + lam * max(nl, 0.)) + c * c * vec3(3.4, 2.2, 1.6) * lam * max(-nl, 0.) * (1. - ner * .5);
  r += lam * ggx(max(dot(N, normalize(L + V + 1e-5)), 0.), .30) * .035 * step(0., nl); s = vec4(serre(r), vZ);
}` });

export class Air {
  constructor(scene, U, image, q) {
    this.image = image; this.g = grains(U, image, q.flou ? 12000 : 3000); this.f = []; this.k = 0; this.but = 0; this.reste = 0; this.x = this.y = 0; this.n = q.flou ? 24 : 16; this.scene = scene; this.U = U; scene.add(this.g);
  }
  recettes() { this.formes ||= [feuille(0), feuille(1)]; return [this.g, new THREE.Mesh(this.formes[0], limbe(this.U, 0, 0))].map(o => [o, this.image.p]); }
  /* o : { de, a, ter } le vol qui commence, et le relief de la table */
  saison(nom, o) {
    this.nom = AIRS[nom]; this.partent(); const u = this.g.material.uniforms, n = this.g.geometry.attributes.aA.count; if (this.nom === 'sable' || this.nom === 'neige') { const z = this.nom === 'neige'; this.reste = z ? 8.5 : 5; this.g.material.blendSrc = z ? THREE.OneMinusDstColorFactor : THREE.OneFactor; this.g.material.blendDst = z ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; u.uNeige.value = z ? 1 : 0; u.uVit.value.set(...(z ? [3.2, -1.4, -9] : [34, 7, 0])); u.uAlb.value.set(...(z ? [1.05, 1.05, 1.05] : [.80, .55, .30])); this.g.geometry.instanceCount = z ? Math.round(n * .3) : n; } else this.reste = 0;
    if (this.nom === 'feuilles' && o) this.semer(o);
  }
  semer({ de, a, ter }) {
    this.formes ||= [feuille(0), feuille(1)]; const pris = [], haut = this.cam && this.cam.aspect < 1;      // écran en hauteur : on voit moins large, et bien plus près du bord de la table
    for (let i = 0; i < this.n; i++) {
      let x, y, ok = false;      // jamais juste devant l'objectif, qui vole 58 cm en retrait du robot (monde.js, suitVol)
      for (let e = 0; e < 40 && !ok; e++) { const k = Math.pow(i / this.n, .8), r = al(6, 46), t = al(0, 6.283); x = (de[0] + (a[0] - de[0]) * k) * (haut ? .76 : .86) + Math.cos(t) * r * (haut ? .55 : 1.25); y = (de[1] + (a[1] - de[1]) * k) * (haut ? .74 : .86) - (haut ? 12 : 0) + Math.sin(t) * r * (haut ? .95 : .8); ok = Math.abs(x) < 138 && Math.abs(y) < 62 && y > (de[1] + (a[1] - de[1]) * k) * .72 - (haut ? 26 : 32) && ter.d(x, y) > 3.4 && ter.h(x, y) < .9 && pris.every(p => Math.hypot(p[0] - x, p[1] - y) > 7); }
      if (!ok) continue; pris.push([x, y]); const m = new THREE.Mesh(this.formes[i % 3 ? 0 : 1], limbe(this.U, Math.random() * 9, al(-.1, 1))), v = al(9, 13), z0 = al(47, 62); m.matrixAutoUpdate = false; m.frustumCulled = false; m.layers.enable(2); m.visible = false; this.scene.add(m);
      this.f.push({ m, x, y, z: z0, X: x, Y: y, ter, etat: 0, t: i % 3 ? -(i / this.n * 4.2 + al(0, .8)) : al(0, 2.4), d: z0 / v, v, s: al(4.6, 6.6) * (i % 3 ? 1 : 1.12), A: al(3.5, 7), w: al(1.9, 2.8), dir: al(0, 6.283), lac: al(0, 6.283), tl: al(-.7, .7), tilt: 0, vx: 0, vy: 0, vz: 0, e: 0 });
    }
  }
  partent() { for (const f of this.f) if (f.etat < 3) { f.etat = 3; f.t = 0; f.vx = al(24, 44); f.vy = al(-6, 14); f.vz = al(9, 18); } }
  pas(dt, rob, cam) {
    this.cam = cam; const u = this.g.material.uniforms; this.reste -= dt; const but = this.reste > 0 ? 1 : 0; this.k += (but - this.k) * (1 - Math.exp(-dt * (but ? 1.5 : 1.1))); this.g.visible = this.k > .01;
    if (this.g.visible) { u.uK.value = this.k; u.uVent.value.addScaledVector(u.uVit.value, dt); u.uH.value = this.image.h2; cam.getWorldDirection(Ax); const l = Math.min(95, cam.position.z / Math.max(.12, -Ax.z)); u.uOu.value.set(cam.position.x + Ax.x * l, cam.position.y + Ax.y * l); }
    let vx = (rob.x - this.x) / Math.max(dt, .004), vy = (rob.y - this.y) / Math.max(dt, .004); this.x = rob.x; this.y = rob.y; const v = Math.hypot(vx, vy); if (v > 260) vx = vy = 0;
    for (let i = this.f.length - 1; i >= 0; i--) {
      const f = this.f[i], sol = f.ter.h(f.x, f.y) + .10; f.t += dt; if (f.etat === 0 && f.t < 0) continue; if (f.etat < 3) f.e = Math.min(1, f.e + dt * 2.2);
      if (f.etat === 0) {           // elle tombe en se balançant, et arrive exactement là où il y a de la place
        const r = f.d - f.t, k = Math.min(1, r / 1.1), s = Math.sin(f.w * r), a = f.A * k; f.x = f.X + Math.cos(f.dir) * a * s; f.y = f.Y + Math.sin(f.dir) * a * s; f.z = sol + Math.max(0, r * f.v - Math.cos(f.w * r * 2) * a * .22 + a * .22); f.tilt = Math.cos(f.w * r) * .85 * k; f.lac += f.tl * dt * k; if (r <= 0) { f.etat = 1; f.z = sol; f.tilt = 0; }
      } else if (f.etat === 1) { const dx = f.x - rob.x, dy = f.y - rob.y, d = Math.hypot(dx, dy) || 1; if (d < 4.3 && v > 4 && v < 260 && rob.z < 3) { f.etat = 2; f.vx = vx * al(.5, .95) + dx / d * 7; f.vy = vy * al(.5, .95) + dy / d * 7; f.vz = al(7, 15); f.dir = Math.atan2(f.vy, f.vx); f.t = 0; f.tl = al(-3, 3); } }
      else if (f.etat === 2) { f.vz = Math.max(-11, f.vz - 46 * dt); const fr = f.z <= sol + .02 ? 7 : 1.5; f.vx *= Math.exp(-fr * dt); f.vy *= Math.exp(-fr * dt); const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt; if (f.ter.d(nx, ny) > 2.4) { f.x = nx; f.y = ny; } else { f.vx *= -.3; f.vy *= -.3; } f.z = Math.max(sol, f.z + f.vz * dt); const air = f.z > sol + .05; f.tilt += ((air ? Math.sin(f.t * 9) * .7 : 0) - f.tilt) * Math.min(1, dt * 9); f.lac += f.tl * dt * (air ? 1 : .2); if (!air && Math.hypot(f.vx, f.vy) < .6) { f.etat = 1; f.tilt = 0; } }
      else { f.x += f.vx * dt * Math.min(1, f.t * 2); f.y += f.vy * dt; f.z += f.vz * dt * Math.min(1, f.t * 2); f.tilt = Math.sin(f.t * 6 + f.A) * .9; f.lac += dt * 2; f.e = Math.min(f.e, Math.max(0, 1 - Math.max(0, f.t - .9) / .8)); if (f.e <= 0) { this.scene.remove(f.m); f.m.material.dispose(); this.f.splice(i, 1); continue; } }
      Ax.set(-Math.sin(f.dir), Math.cos(f.dir), 0); Qa.setFromAxisAngle(Ax, f.tilt); Qb.setFromAxisAngle(Zz, f.lac); const s = f.s * f.e; f.m.matrix.compose(Ps.set(f.x, f.y, f.z + Math.abs(Math.sin(f.tilt)) * s * .42), Qa.multiply(Qb), Sc.set(s, s, s)); f.m.matrixWorldNeedsUpdate = true; f.m.visible = true;
    }
  }
}
