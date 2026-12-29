/* Les souvenirs : quand le robot s'arrête, deux bras sortent du bord de l'image, pendent toutes les preuves du projet à un portique
   (portique.js), puis décrochent et présentent celle dont on parle. Rien n'est caché : ce qui n'est pas tenu reste accroché autour.
   Les tracés (schémas, programmes, courbes) se dessinent en lumière, puis le courant y court (cartes calculées par monde-src/traces.py).
   Tout est dessiné deux fois : dans la scène, pour la lumière que cela y répand, puis par-dessus, à la pleine finesse de l'écran.
   Unités : pixels de l'écran, origine au centre, z vers celui qui regarde ; le plan z = 0 est celui de l'écran. */
import * as THREE from '../../lib/three.module.min.js';
import { BASE, photo } from './donnees.js';
import { mur, films, filme, lecteur, joue, arrete, premiereImage } from './mur.js';
import { FILM, sansProfondeur } from './image.js';
import { Portique, boites, V_ACIER } from './portique.js';

const SITE = new URL('../../../', import.meta.url).href, PI = Math.PI;
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, doux = t => { t = borne(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, vers = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), al = k => { const q = Math.sin(k * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); };
const NET = 5;      // couche de ce qui ne se dessine qu'au tirage
const court = a => a - 2 * PI * Math.round(a / (2 * PI)), nom = i => i.split('/').pop().replace(/(-poster)?\.\w+$|-poster$/, '');

/* la courbe de film, à l'envers : ce qu'il faut émettre pour que l'écran montre exactement la couleur voulue */
const envers = force => { const n = 256, d = new Uint16Array(n * 4), f = v => { const b = v * v, c = b * b; return Math.max(0, 15.5 * c * b - 40.14 * c * v + 31.96 * c - 6.868 * b * v + .4298 * b + .1191 * v - .00232) ** force; }; for (let i = 0; i < n; i++) { let a = 0, b = 1; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; f(m) < i / (n - 1) ? a = m : b = m; } d[i * 4] = THREE.DataUtils.toHalfFloat(a * 16.5 - 12.47393); d[i * 4 + 3] = THREE.DataUtils.toHalfFloat(1); } const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
const TETE = /* glsl */`precision highp float; precision highp int; precision highp sampler2D;
uniform float uExpo, uNet, uHalo, uFl; uniform vec2 uEcr; uniform vec3 uOeil; uniform sampler2D tInv, tPano, tHalo;
const vec3 W = vec3(.2126, .7152, .0722); float lum(vec3 c) { return dot(c, W); }
// pow() d'un nombre négatif n'a pas de valeur : selon la carte, un trou noir dans la plaque
float carre(float x) { return x * x; } float cinq(float c) { float m = clamp(1. - c, 0., 1.), k = m * m; return k * k * m; }
` + FILM + /* glsl */`vec3 ecran(vec3 y) { vec3 v = mat3(.842479062, .0423282422, .0423756549, .0784336, .878468636, .0784336, .0792237451, .0791661275, .879142974) * clamp(y, 0., 1.); float l = dot(v, W); v = clamp(l + (v - l) / uSat, .003, .955); vec3 x = vec3(textureLod(tInv, vec2(v.r, .5), 0.).r, textureLod(tInv, vec2(v.g, .5), 0.).r, textureLod(tInv, vec2(v.b, .5), 0.).r); return max(mat3(1.196879005, -.0528968518, -.0529716355, -.0980208811, 1.15190313, -.0980434501, -.0990297441, -.0989611768, 1.151073673) * exp2(x), 0.); }
float coin() { vec2 q = (gl_FragCoord.xy / uEcr - .5) * vec2(uEcr.x / uEcr.y, 1.); return 1. / mix(1., (1. - smoothstep(.12, 1.25, dot(q, q))), uVig * .8); }
vec3 serre(vec3 c) { c = max(c, 0.); return c / (1. + max(c.r, max(c.g, c.b))); }
vec4 rendu(vec3 em) { if (uNet < .5) return vec4(serre(em / uExpo), -(512. + 16. * uFl)); vec2 u = gl_FragCoord.xy / uEcr, q = (u - .5) * vec2(uEcr.x / uEcr.y, 1.); return vec4(film(max(em, 0.) + texture(tHalo, u).rgb * uHalo * uExpo, dot(q, q)), 1.); }
vec3 pano(vec3 d, float lod) { d = d.xzy * vec3(1., -1., 1.); vec2 u = vec2(atan(d.x, d.y + 1e-6) / 6.2831853 + .5, asin(clamp(d.z, -1., 1.)) / 3.14159265 + .5); vec3 a = textureLod(tPano, u, lod).rgb; return a * a * 4.; }
`;

/* ---------- la plaque : un verre aux arêtes polies, dont la taille se règle sans toucher au maillage ---------- */
const plaque = () => {
  const C = [], n = 5; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * PI / 2; C.push([sx, sy, Math.cos(a), Math.sin(a)]); }
  const A = [], B = [], I = [], m = C.length, anneau = (ins, z, k) => { const o = A.length / 4; C.forEach(c => { A.push(...c); B.push(ins, z, k); }); return o; }, bande = (a, b) => { for (let i = 0; i < m; i++) { const j = (i + 1) % m; I.push(a + i, a + j, b + j, a + i, b + j, b + i); } }, fond = (z, k, ins, dos) => { const o = anneau(ins, z, k), c = A.length / 4; A.push(0, 0, 0, 0); B.push(0, z, k); for (let i = 0; i < m; i++) { const j = (i + 1) % m; dos ? I.push(c, o + j, o + i) : I.push(c, o + i, o + j); } };
  const E = 4.5, b = 1.7; bande(anneau(0, -E, 2), anneau(0, 0, 2)); bande(anneau(0, 0, 1), anneau(b, b * .8, 1)); fond(b * .8, 0, b); bande(anneau(b, -E - b * .8, 4), anneau(0, -E, 4)); fond(-E - b * .8, 3, b, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(B), 3)); g.setIndex(I); return g;
};
const V_PLAQUE = /* glsl */`precision highp float; in vec4 position; in vec3 aB; uniform mat4 modelMatrix, uVP; uniform vec2 uT; uniform float uR; out vec2 vS; out vec3 vN, vP; out float vK;
void main() { vec2 q = position.xy * (uT * .5 - uR) + position.zw * (uR - aB.x); vS = q; vK = aB.z; vec3 n = vK < .5 ? vec3(0., 0., 1.) : vK < 1.5 ? normalize(vec3(position.zw, .9)) : vK < 2.5 ? vec3(position.zw, 0.) : vK < 3.5 ? vec3(0., 0., -1.) : normalize(vec3(position.zw, -.9)); vN = mat3(modelMatrix) * n; vec4 w = modelMatrix * vec4(q, aB.y, 1.); vP = w.xyz; gl_Position = uVP * w; }`;
const F_PLAQUE = TETE + /* glsl */`in vec2 vS; in vec3 vN, vP; in float vK; out vec4 sortie;
uniform vec2 uT; uniform float uG, uDev, uAct, uVif, uHaut, uTr, uPu, uFilm, uRn, uGr, uDos, uBal; uniform vec3 uLo; uniform vec4 uCase, uGrille, uPi; uniform vec4 uSeg[6]; uniform vec3 uSegR[6]; uniform sampler2D tMur, tHaut, tTrace, tFilms, tGrain;
float ombre(vec3 p, vec4 s, vec3 r) { vec2 a = p.xy + vec2(-16., 24.) - s.xy, b = s.zw - s.xy; float t = clamp(dot(a, b) / max(dot(b, b), 1.), 0., 1.); return (1. - smoothstep(r.x * .55, r.x * 1.75, length(a - b * t))) * smoothstep(-6., 22., mix(r.y, r.z, t) - p.z); }
void main() {
  vec2 q = vec2(vS.x, -vS.y) / uT + .5, n = q; float s = uT.x / uT.y, A = 4. / 3., k;      // q : la plaque, n : l'image entière
  if (vK > 2.5) q.x = 1. - q.x; vec2 z = uLo.xy + (q - .5) / uLo.z; n = z;      // en petit, un schéma montre un détail ; il recule jusqu'à la page entière quand on le prend
  if (s > uRn) { k = uRn / s; n.y = .42 * (1. - k) + z.y * k; } else { k = s / uRn; n.x = .5 * (1. - k) + z.x * k; }
  vec2 a = n; if (A > uRn) { k = uRn / A; a.y = (n.y - .42 * (1. - k)) / k; } else { k = A / uRn; a.x = (n.x - .5 * (1. - k)) / k; }
  vec2 d = step(vec2(0.), a) * step(a, vec2(1.)); float fin = uG == 1. ? .55 : .85; vec2 c = clamp(a, .004, .996), gx = dFdx(a) * fin / uGrille.xy, gy = dFdy(a) * fin / uGrille.xy; vec3 f = textureGrad(tMur, (uCase.xy + c) / uGrille.xy, gx, gy).rgb;
  if (uCase.z >= 0. && uFilm > .5) f = texture(tFilms, (vec2(mod(uCase.z, uGrille.z), floor(uCase.z / uGrille.z)) + clamp(c, .012, .988)) / uGrille.zw).rgb;
  f *= d.x * d.y; if (uHaut > 0. && !(uDos > .5 && vK > 2.5)) f = mix(f, texture(tHaut, n).rgb, uHaut); if (uDos > .5 && vK > 2.5) f = texture(tTrace, vec2(n.x, n.y)).rgb;
  float l = dot(f, W), bord = min(min(q.x, 1. - q.x) * uT.x, min(q.y, 1. - q.y) * uT.y); vec3 y, lueur = vec3(0.), verre = uG == 1. ? vec3(.030, .082, .086) : vec3(.026, .047, .050);
  if (uG == 1.) {      // un tracé : l'encre devient lumière, le papier devient verre
    vec3 e = clamp(f + 1. - 2. * l, 0., 1.); float en = max(e.r, max(e.g, e.b)); e *= smoothstep(.04, .22, en); e = mix(min(pow(e * 1.9, vec3(.62)), 1.), pow(e, vec3(.92)), uAct) * vec3(1., .955, .875); en = max(e.r, max(e.g, e.b));
    if (uTr >= 0.) { float t = texture(tTrace, n).r, h = uTr * 1.07, v = smoothstep(t - .008, t + .008, h), tete = v * exp(-(h - t) * 22.) * step(uTr, .995), pu = exp(-carre((t - uPu) * 24.)) + .6 * exp(-carre((t - uPu + .07) * 9.)) * step(t, uPu); e *= v * .80; lueur = en * v * (tete * vec3(3.4, 1.5, .5) + pu * vec3(3.2, .70, .16)); }
    y = verre + e * mix(.80, 1., uAct);
  } else if (uG == 3.) y = f * vec3(.90, .865, .79) * mix(.74, .88, uAct); else y = f;
  if (uG != 1.) { float g = mix(.80, 1., max(uAct, uVif)); y = mix(vec3(dot(y, W)), y, mix(.78, 1., max(uAct, uVif))) * g; }
  y = mix(y, y * y * (3. - 2. * y), .10); y *= mix(.72, 1., smoothstep(0., 7., bord)); if (uPi.w > 0.) { vec2 z = (vS - uPi.xy) / uPi.z; y *= 1. - uPi.w * .62 * exp(-dot(z, z)); }
  // le souvenir remonte : l'image prend par taches, de gauche à droite, sur le verre sombre
  float b = texture(tGrain, vS * .0021 + uGr).r * .8 + q.x * .34 + texture(tGrain, vS * .011 + uGr).a * .16, h = uDev * 1.55 - .06, r = smoothstep(b - .05, b + .05, h), front = exp(-carre((h - b) * 13.)) * step(.001, uDev) * step(uDev, .999); y = mix(verre * (1.1 + l * 1.6), y, r); lueur = lueur * r + front * (vec3(1.5, .46, .12) * (.25 + l));
  // premier passage, dans la scène : seule compte la lumière répandue ; le détail viendra par-dessus, au tirage
  if (uNet < .5) { sortie = rendu((vK < .5 ? ecran(y) + lueur : ecran(y * .6 + .1)) * coin()); return; }
  // l'ombre des bras sur le verre
  float o = 0.; for (int i = 0; i < 6; i++) o = max(o, ombre(vP, uSeg[i], uSegR[i])); y *= 1. - o * .34; lueur *= 1. - o * .3;
  vec3 N = normalize(vN), V = normalize(uOeil - vP); vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.), fr = .04 + .96 * cinq(nv); vec3 em;
  if (vK < .5 || (vK > 2.5 && vK < 3.5)) { if (vK > 2.5 && uDos < .5) y = verre + y * .10; float fil = (1. - smoothstep(.6, 1.7, bord)); em = ecran(mix(y, max(y, vec3(.80, .77, .70)) * mix(.62, 1., max(uAct, uVif)), fil * .72)) * coin(); em += lueur * coin();
    em += pano(R, 3.6) * fr * 1.1; float tr = (vS.x + vS.y * .55) / (uT.x + uT.y) * 2.2 - uBal; em += vec3(1., .93, .82) * (exp(-tr * tr * 26.) * .10 + exp(-carre(tr - .24) * 90.) * .05) * (.4 + uVif * .8);
  } else { vec3 g = ecran(clamp(y * .7 + vec3(.34, .33, .30), 0., 1.)) * coin(); float arete = vK < 1.5 || vK > 3.5 ? 1. : .42; em = g * arete * (.55 + .6 * max(dot(N, normalize(vec3(-.5, .75, .45))), 0.)) * mix(.6, 1.05, max(uAct, uVif)) + pano(R, 2.) * fr * 2.; }
  sortie = rendu(em);
}`;

/* ---------- le bras : une copie du vrai, celui du projet Raspberry Pi (monde-src/bras.py) ----------
   matières : 0 tôle d'aluminium brossé, 1 noir, 2 acier, 3 gomme, 4 témoins, 5 gaine, 6 servomoteur bleu, 7 fil orange, 8 brun, 9 étiquette verte, 10 fil bleu, 11 rouge */
const FEU = 'vec3(2.6, .52, .085) * uFeu * (.55 + .45 * max(dot(N, V), 0.)) * coin()';      // les lampes
/* le rail, les chariots et les deux bras tiennent en une seule géométrie : chaque sommet sait à quelle pièce il appartient, chaque pièce a sa matrice. Un envoi à la carte au lieu de treize */
const assemble = L => {
  const S = (f, n) => L.reduce((a, G) => a + f(G.g), n), n = S(g => g.attributes.position.count, 0), P = new Float32Array(n * 4), N = new Int8Array(n * 4), O = new Float32Array(n), I = new Uint32Array(S(g => g.index.count, 0)); let a = 0, b = 0;
  L.forEach(({ g, a: A, e: E }, k) => { const p = g.attributes.position.array, i = g.index.array, c = p.length / 4; for (let j = 0; j < c; j++) { const q = (a + j) * 4; for (let x = 0; x < 3; x++) P[q + x] = A[x] + p[j * 4 + x] / 65535 * E[x]; P[q + 3] = p[j * 4 + 3]; O[a + j] = k; } N.set(g.attributes.normal.array, a * 4); for (let j = 0; j < i.length; j++) I[b + j] = i[j] + a; a += c; b += i.length; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 4)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aOs', new THREE.BufferAttribute(O, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
};
/* les petites lampes des bras, seules : dans la scène, elles répandent leur lueur */
const lampes = g => { const P = g.attributes.position.array, I = g.index.array, f = new THREE.BufferGeometry(); for (const n in g.attributes) f.setAttribute(n, g.attributes[n]); f.setIndex(new THREE.BufferAttribute(I.filter((_, i) => P[I[i - i % 3] * 4 + 3] === 4), 1)); return f; };
const F_BRAS = TETE + /* glsl */`in vec3 vP, vN, vO; in float vAo, vM; out vec4 sortie; uniform vec3 uCle, uRas, uAmb, uHP, uHC; uniform vec2 uHT; uniform float uFeu; uniform sampler2D tGrain;
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
void main() {
  vec3 N = normalize(vN), V = normalize(uOeil - vP), B; float ru, me = 0.; int cM = int(vM + .5); vec4 g = texture(tGrain, vO.xy * .11 + vO.z * .07), g2 = texture(tGrain, vO.xy * .5);
  if (cM == 0) { float br = texture(tGrain, vec2(vO.x * .012, vO.y * 1.7 + vO.z * .9)).r; B = vec3(.60, .615, .62) * (.86 + .28 * br); ru = .30 + (br - .5) * .20 + (g.r - .5) * .12; me = .88; } else if (cM == 1) { B = vec3(.018, .025, .027); ru = .42; } else if (cM == 2) { B = vec3(.60, .60, .58); ru = .24; me = 1.; } else if (cM == 3) { B = vec3(.02); ru = .8; } else if (cM == 4) { sortie = rendu(${FEU}); return; } else if (cM == 6) { B = vec3(.012, .20, .42); ru = .26; } else if (cM == 7) { B = vec3(.78, .21, .018); ru = .44; } else if (cM == 8) { B = vec3(.13, .042, .016); ru = .5; } else if (cM == 9) { B = vec3(.055, .42, .12); ru = .55; } else if (cM == 10) { B = vec3(.03, .06, .40); ru = .4; } else if (cM == 11) { B = vec3(.55, .022, .016); ru = .44; } else { B = vec3(.024, .029, .030); ru = .58; }
  N = normalize(N + vec3(g2.gb - .5, 0.) * .05); float nv = max(dot(N, V), .02), a = max(ru * ru, .02); vec3 F0 = mix(vec3(.04), B, me), c = B * (1. - me) * uAmb * vAo * (1. + .35 * N.y);
  // la lampe du décor, un contre-jour, et la lumière du souvenir que l'on tient
  for (int i = 0; i < 3; i++) { vec3 L, E; float w = 1.; if (i == 0) { L = normalize(vec3(-.55, .70, .46)); E = uCle; w = mix(1., vAo, .7); } else if (i == 1) { L = normalize(vec3(.80, .42, -.30)); E = uRas; w = vAo; } else { vec3 p = clamp(vP - uHP, vec3(-uHT, 0.), vec3(uHT, 0.)) + uHP, d = p - vP; float r = length(d); L = d / r; E = uHC / (1. + r * r * .00006); w = mix(1., vAo, .6); }
    float nl = max(dot(N, L), 0.); vec3 H = normalize(L + V + 1e-5); vec3 F = F0 + (1. - F0) * cinq(max(dot(V, H), 0.)); c += E * w * (B * (1. - me) * (i == 2 ? .75 * nl + .25 * max(dot(N, L) * .5 + .5, 0.) : nl) + F * ggx(max(dot(N, H), 0.), a) * nl * .8 / max(.25, nl + nv)); }
  vec3 R = reflect(-V, N); float fr = cinq(nv); c += pano(R, 1. + ru * 6.) * (F0 + (max(vec3(1. - ru), F0) - F0) * fr) * mix(.25, 1., vAo) * 1.3;
  sortie = rendu(c * coin());
}`;

const F_LAMPES = TETE + /* glsl */`in vec3 vP, vN; out vec4 sortie; uniform float uFeu; void main() { vec3 N = normalize(vN), V = normalize(uOeil - vP); sortie = rendu(${FEU} * .46); }`;      // rien ne les cache ici : on en retire ce que le corps du bras aurait masqué

/* le voile sombre derrière les plaques ; et le report de leur tirage sur l'image */
const voileSombre = uniforms => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms, vertexShader: 'precision highp float; in vec3 position; out vec2 u; void main() { u = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; in vec2 u; out vec4 s; uniform vec4 uZ; uniform float uO; void main() { vec2 d = max(abs(u - uZ.xy) - uZ.zw * .86, 0.) / vec2(.42, .55); s = vec4(vec3(1. - uO * (1. - smoothstep(0., 1., length(d)))), 1.); }' });
const decalque = () => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: null } }, vertexShader: 'precision highp float; in vec3 position; out vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; uniform sampler2D t; in vec2 u; out vec4 s; void main() { s = texture(t, u); }' });
const matPlaque = uniforms => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V_PLAQUE, fragmentShader: F_PLAQUE, transparent: true, blending: THREE.NoBlending, uniforms }), matPiece = (uniforms, fs = F_BRAS) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V_ACIER, fragmentShader: fs, transparent: true, blending: THREE.NoBlending, uniforms });

const chargeBras = async () => { const [j, b] = await Promise.all([fetch(BASE + 'bras.json').then(r => r.json()), fetch(BASE + 'bras.bin').then(r => r.arrayBuffer())]), G = {}; for (const n in j.pieces) { const p = j.pieces[n], g = new THREE.BufferGeometry(); let o = p.o; g.setAttribute('position', new THREE.BufferAttribute(new Uint16Array(b, o, p.n * 4), 4, true)); o += p.n * 8; g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, o, p.n * 4), 4, true)); o += p.n * 4; g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, o, p.i), 1)); G[n] = { g, a: p.a, e: p.e }; } return { L1: j.L1, L2: j.L2, main: j.main, G }; };

/* le rail, au bord de l'image : deux profilés, une vis au milieu. Le chariot de chaque bras porte un plateau tournant, comme le socle du vrai (bras.py) */
/* ce que les bras sortent dès l'allumage, le temps d'une phrase : de quoi donner envie de voir la suite */
const INTRO = ['rpi-servos', 'radio-1', 'coffre-1', 'tri-1', 'jrc-1', 'carte-9', 'exail-3', 'sumo-2', 'banc-balayage', 'mod-1'];
const RAIL = () => boites([[[-.62, -30, -2.2], [-.18, 30, -1.5], 1], [[.18, -30, -2.2], [.62, 30, -1.5], 1], [[-.30, -30, -2.5], [.30, 30, -2.1], 1, 90], [[-.52, -30, -1.52], [-.42, 30, -1.42], 2], [[.42, -30, -1.52], [.52, 30, -1.42], 2]]);

/* deux segments, un poignet : on dit où poser les doigts et sous quel angle, les articulations suivent */
class Bras {
  /* M : les matrices de ses six pièces */
  constructor(o, sens, M) {
    this.o = o; this.sens = sens; this.p = { x: 900, y: 0, z: 60, a: PI, g: .3, r: 0 }; this.v = 0; this.q = [0, 0]; this.j = 0; this.tient = null; this.suit = null; this.cale = 0; this.M = M; this.bx = 900; this.by = this.cy = 0; this.zo = 0;
  }
  /* but : un point { x, y, z, a angle, g ouverture, r rotation du poignet } ou une fonction qui le donne, s'il bouge */
  va(but, d, arc = 0) { const j = ++this.j, de = { ...this.p }; this.suit = null; return this.o.anim(d, k => { if (j !== this.j) return; const q = doux(k), b = typeof but === 'function' ? but() : but; this.cale = b.cale ? q : 0; for (const n of ['x', 'y', 'z', 'g', 'r']) this.p[n] = mix(de[n], b[n] ?? de[n], q); if (b.a !== undefined) this.p.a = de.a + court(b.a - de.a) * q; this.p.z += Math.sin(q * PI) * arc; }); }
  maj(dt, T) {
    if (this.suit) Object.assign(this.p, this.suit()); const { geo, ech: s, calme } = this.o, p = this.p, k = calme || this.suit ? 0 : this.tient ? .5 : 1 - this.cale * .85, n = this.sens * 2.1, x = p.x + Math.sin(T * .9 + n) * 3 * k, y = p.y + Math.sin(T * 1.23 + n * 2) * 3.4 * k, a = p.a + Math.sin(T * .7 + n) * .012 * k; this.pt = { x, y, z: p.z, a };
    const R = (geo.L1 + geo.L2) * s, wx = x - Math.cos(a) * (geo.main - .32) * s, wy = y - Math.sin(a) * (geo.main - .32) * s, l1 = geo.L1 * s, l2 = geo.L2 * s, bx = this.bx;
    // l'épaule glisse sur son rail ; près du bord, elle s'écarte assez pour que le coude sorte de l'image et que l'avant-bras arrive droit : rien n'est caché
    const ec = bx - wx, lg = borne(ec / R, 0, 1), der = doux(1 - borne((lg - .12) / .40, 0, 1)); this.zo = calme ? der : vers(this.zo, der, 9, dt); const zo = this.zo, vise = borne(wy + this.sens * mix(-mix(.55, 2.6, lg) * s, Math.sqrt(Math.max(0, l1 * l1 - (l2 - ec) ** 2)), zo), this.bas, this.haut); this.cy = this.cy === null || calme ? vise : vers(this.cy, vise, 5.5, dt);
    let by = this.cy, dx = wx - bx, dy = wy - by, d = Math.hypot(dx, dy); if (d > R * .985) { const m = Math.sqrt(Math.max(0, (R * .985) ** 2 - dx * dx)); by = this.cy = wy - Math.sign(dy) * m; dy = wy - by; d = Math.hypot(dx, dy); }
    d = borne(d, Math.abs(l1 - l2) * 1.05, R * .999); const a1 = Math.atan2(dy, dx) + this.sens * Math.acos(borne((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), ex = bx + Math.cos(a1) * l1, ey = by + Math.sin(a1) * l1, a2 = Math.atan2(wy - ey, wx - ex);
    const w = (Math.abs(court(a1 - this.q[0])) + Math.abs(court(a2 - this.q[1]))) / Math.max(dt, .001); this.v = vers(this.v, Math.min(w, 9), 12, dt); this.q = [a1, a2]; const zw = p.z, zb = 46, ze = zw + 8; this.S = [[bx, by, ex, ey, .9 * s, zb, ze], [ex, ey, wx, wy, .62 * s, ze, zw], [wx, wy, x, y, .5 * s, zw, zw]];
    const [ch, bras, avant, main, doigt, doigt2] = this.M, pose = (m, X, Y, A, z, inc = 0, r = 0, dz = 0) => { const c = Math.cos(A) * s, S = Math.sin(A) * s, cr = Math.cos(r), sr = Math.sin(r); m.set(c, -S * cr, S * sr, X + S * sr * dz, S, c * cr, -c * sr, Y - c * sr * dz, inc * s, sr * s, cr * s, z + cr * s * dz, 0, 0, 0, 1); };
    pose(ch, bx, by, 0, zb); pose(bras, bx, by, a1, zb, (ze - zb) / l1); pose(avant, ex, ey, a2, ze, (zw - ze) / l2); pose(main, wx, wy, a, zw, 0, p.r); pose(doigt, wx, wy, a, zw, 0, p.r, p.g); pose(doigt2, wx, wy, a, zw, 0, p.r, -p.g);
  }
}

/* ---------- la mise en place : un grand au milieu, tous les autres autour, à la même taille ---------- */
const placeTout = (x0, y0, w, h, N, leg) => {
  if (N === 1) return { C: [], H: [x0, y0, w, h - leg] }; let best = null; const g = w < 460 ? 7 : borne(w * .0165, 11, 22);
  for (const [t, b, l] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1], [2, 1, 0], [2, 1, 1], [1, 2, 0], [2, 2, 0], [2, 2, 1]]) for (let s = Math.min(210, w * .3); s >= 38; s -= 3) {
    const c = s * .75, nl = Math.floor((w + g) / (s + g)), hh = h - (t + b) * (c + g), hw = w - l * (s + g), nc = l ? Math.floor((hh + g) / (c + g)) : 0; if ((t + b) * nl + nc < N || hh - leg < h * .3 || hw < w * .45) continue; const vide = ((t + b) * nl + nc - N) / N, G = Math.min(hw, (hh - leg) * 1.42), n = G / w + 4 * s / w - Math.min(.12, vide * .16) - (s < w * .125 ? .2 : 0); if (!best || n > best.n) best = { n, t, b, l, s, c, nl, nc, hh, hw }; break; }
  if (!best) return { C: [], H: [x0, y0, w, h - leg] }; const { t, b, l, s, c, nl, nc, hh, hw } = best, C = []; let q = N; const cap = (t + b) * nl, col = l ? Math.max(q - cap, Math.min(nc, Math.round(q * nc / (cap + nc)))) : 0; q -= col; const L = t + b, par = Array.from({ length: L }, (_, i) => Math.floor(q / L) + (i < q % L ? 1 : 0));
  const rang = (n, y, t) => { const p = n > 1 ? Math.min((w - s) / (n - 1), (s + g) * 1.35) : 0, a = x0 + (w - (n - 1) * p - s) / 2; for (let i = 0; i < n; i++) C.push([a + i * p, y, s, c, t]); };
  for (let i = 0; i < t; i++) rang(par[i], y0 + i * (c + g), 'h' + i); const yc = y0 + t * (c + g); for (let i = 0; i < col; i++) { const p = col > 1 ? Math.min((hh - g - c) / (col - 1), (c + g) * 1.3) : 0; C.push([x0, yc + (hh - g - c - (col - 1) * p) / 2 + i * p, s, c, 'c']); } for (let i = 0; i < b; i++) rang(par[t + i], yc + hh + i * (c + g), 'b' + i);
  return { C, H: [x0 + l * (s + g), yc, hw, hh - leg - g] };
};

export class Souvenirs {
  /* o : { e, hote, calme, son, legende(m), ouvre(k), petit } ; dans un dossier (dossier.js) : dossier, et leg, la place d'une légende sous l'image */
  constructor(o) {
    Object.assign(this, o); this.D = []; this.vu = 0; this.T = 0; this.An = []; this.F = []; this.W = this.H = 1; this.ech = 40; this.jeton = 0; this.heros = null; this.veut = null; this.id = null; this.occupe = false; this.sx = this.sy = 0; this.vise = null; this.Z = [0, 0, 1, 1]; this.auto = 0; this.main = -9;
    this.grp = new THREE.Group(); this.grp.matrixAutoUpdate = false; this.e.scene.add(this.grp); const I = this.e.image.U, v3 = (...a) => ({ value: new THREE.Vector3(...a) }), S = this.S = { uVP: { value: new THREE.Matrix4() }, uExpo: I.uExpo, uSat: I.uSat, uVig: I.uVig, uForce: I.uForce, uNoir: I.uNoir, uJour: I.uJour, uGrain: I.uGrain, uHalo: I.uHalo, tHalo: { value: null }, uNet: { value: 0 }, uEcr: { value: new THREE.Vector2(1, 1) }, uOeil: v3(0, 0, 1000), tInv: { value: envers(I.uForce.value) }, tPano: this.e.U.tPanoB, tGrain: this.e.U.tGrain, tMur: { value: null }, tFilms: { value: null }, uFilm: { value: 0 }, uGrille: { value: new THREE.Vector4(14, 10, 4, 2) }, uSeg: { value: Array.from({ length: 6 }, () => new THREE.Vector4(9e3, 9e3, 9e3, 9e3)) }, uSegR: { value: Array.from({ length: 6 }, () => new THREE.Vector3(1, 0, 0)) }, uCle: v3(2.1, 1.62, 1.12), uRas: v3(.5, .8, .95), uAmb: v3(.16, .18, .19), uHP: v3(), uHC: v3(), uHT: { value: new THREE.Vector2(1, 1) }, uFeu: { value: 1 } };
    // le voile sombre derrière les plaques, qui remet aussi la profondeur à zéro : à partir d'ici, on est devant le décor
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.zone = { value: new THREE.Vector4() }; this.ombre = { value: 0 };
    const m = voileSombre({ uZ: this.zone, uO: this.ombre });
    const f = this.fond = new THREE.Mesh(q, m); f.frustumCulled = false; f.matrixAutoUpdate = false; f.renderOrder = 100; f.visible = false; f.onBeforeRender = r => r.clearDepth(); this.grp.add(f); this.gP = plaque();
    const n = this.n = document.createElement('div'); n.className = 'm-souv'; n.setAttribute('aria-hidden', 'true'); this.nt = document.createElement('p'); this.nt.className = 'm-souv__t'; this.nk = document.createElement('p'); this.nk.className = 'm-souv__k'; n.append(this.nt, this.nk); this.hote.append(n);
  }
  matBras(genre, x, fs) { return matPiece({ ...this.S, ...x, uGenre: { value: genre }, uFl: { value: 0 } }, fs); }
  charger() { return this.pret ||= (async () => { const [w, geo] = await Promise.all([mur(this.e.at, this.petit), chargeBras()]); this.base = w.M; this.M = [...w.M]; this.S.tMur.value = w.t; this.S.uGrille.value.set(w.col, w.lig, ...w.films); this.geo = geo; const un = ['chariot', 'bras', 'avant', 'main', 'doigt', 'doigt2'].map(n => geo.G[n]), os = this.os = Array.from({ length: 13 }, () => new THREE.Matrix4()), g = assemble([RAIL(), ...un, ...un]), x = { uOs: { value: os } }; this.bras = new THREE.Mesh(g, this.matBras(0, x)); this.feux = new THREE.Mesh(lampes(g), this.matBras(0, x, F_LAMPES)); for (const m of [this.bras, this.feux]) { m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 102; m.visible = false; this.grp.add(m); } this.port = new Portique(this.grp, (genre, x) => this.matBras(genre, x));
    // les bras et les tiges ne passent qu'au tirage (net) : dans la scène, ils étaient dessinés une première fois pour être entièrement recouverts
    this.grp.traverse(o => { if (o.isMesh && o !== this.fond && o !== this.feux) o.layers.set(NET); }); this.B = [new Bras(this, 1, os.slice(1, 7)), new Bras(this, -1, os.slice(7))]; this.par = {}; w.M.forEach((m, k) => { (this.par[m.l] ||= []).push(k); }); this.nomme = {}; w.M.forEach((m, k) => { this.nomme[nom(m.v || m.i)] = k; }); this.par.intro = INTRO.map(n => this.nomme[n]).filter(k => k !== undefined); this.nomme.bornes = this.M.push({ l: 'exail', i: 'bornes', r: 4 / 3, t: 0, plat: 1, cap: 'Trente-six connecteurs, à souder un par un' }) - 1; return true; })().catch(x => { this.pret = null; console.warn('souvenirs', x); return false; }); }
  /* tout ce que les bras montreront, et où : l'image (absente d'un dossier), puis le tirage à la finesse de l'écran */
  async preparer(W2, H2) {
    if (!await this.charger()) return false; const n = this.tirage(W2, H2), p = this.e.image.p, P = new THREE.Mesh(this.gP, matPlaque({ ...this.S, ...this._cadreVide() })), O = [P]; this.grp.traverse(o => { if (o.isMesh && o !== this.fond && o !== this.feux) O.push(o); });
    await this.e.at.preparer([...(p ? [[this.fond, p], [this.feux, p], [P, p]] : []), ...O.map(o => [o, n.rt]), [n.m, null]]); return true;
  }
  compte(id) { return (this.par && this.par[id] || []).length; }

  /* ---------- le temps ---------- */
  anim(d, f) { return new Promise(r => { this.An.push({ t: this.T, d: Math.max(.001, this.calme ? .001 : d), f, r }); }); }
  attendre(s) { return new Promise(r => this.F.push({ t: this.T + (this.calme ? 0 : s), f: r })); }

  /* ---------- où ---------- */
  /* zone : la partie de l'écran à remplir, en pixels depuis le coin haut gauche [x, y, l, h] ; marge à droite pour les bras */
  cadre(W, H, Z) { const k = [W, H, ...Z].join(); if (k === this.cle) return; this.cle = k; this.W = W; this.H = H; this.Z = Z; this.De = H * 1.6; this.ech = borne(Z[2] / 21.5, 15, 68); this.marge = Z[2] < 460 ? 0 : borne(Z[2] * .205, 74, 206); if (this.D.length) this._place(); }
  _place() {
    const [x, y, w, h] = this.Z, { W, H, ech: e } = this, n = this.D.length, jeu = n > 1 ? Math.round(borne(e * .34, 6, 20)) : 0, L = placeTout(x, y + jeu, w - (this.marge || (h < 400 ? 22 : 6)), h - jeu, n, this.leg ?? (w < 460 ? 44 : 64)), c = (a, b) => [a - W / 2, H / 2 - b], off = borne(e * .165, 2.6, 10), G = {}; this.zoneH = L.H;
    this.D.forEach((d, i) => { const q = L.C[i]; if (!q) { d.s = null; return; } const [X, Y] = c(q[0] + q[2] / 2, q[1] + q[3] / 2), cx = X + (q[4] === 'c' ? 0 : (al(d.k) - .5) * 5); d.s = { x: cx, y: Y, z: (al(d.k + 90) - .5) * 3, w: q[2], h: q[3], r: (al(d.k + 7) - .5) * .024, t: q[4], cx, cy: Y + q[3] / 2 }; (G[q[4]] ||= []).push(d.s); });
    // les tiges : une par rangée ; la colonne pend de la dernière rangée du haut, ou d'une tige posée pour elle
    const T = Object.keys(G).filter(t => t !== 'c').sort().reverse().map(t => ({ id: t, y: G[t][0].cy + off, x1: Math.min(...G[t].map(s => s.cx - s.w / 2)) - 7, N: G[t].length })); if (G.c) { const a = G.c[0].cx; let t = T.filter(t => t.id[0] === 'h').sort((p, q) => p.y - q.y)[0]; if (!t) T.push(t = { id: 'h', y: c(0, y + jeu)[1] + off, x1: 1e9, N: 1 }); t.x1 = Math.min(t.x1, a - 9); T.push({ id: 'c', sur: t, x: a, y1: G.c[G.c.length - 1].cy, N: G.c.length }); }
    if (this.port) { const tige = this.port.regle(T, e); for (const d of this.D) if (d.s) d.s.tg = tige(d.s.t); }
    this._heros(); if (this.B) { const [b0, b1] = this.B; b0.by = H / 2 - (y + h * .2); b1.by = H / 2 - (y + h * .86); for (const b of this.B) { b.haut = H / 2 - y - e * 1.2; b.bas = Math.max(-H / 2 + 30, H / 2 - (y + h) - 110); } }
  }
  _heros() { const [x, y, w, h] = this.zoneH, { W, H } = this; for (const d of this.D) { const r = d.m.r, l = Math.min(w, h * r) * (this.D.length === 1 ? .96 : 1), g = { w: l, h: l / r, x: x + w / 2 - W / 2, y: H / 2 - (y + h / 2) }; if (r > 2.2) { g.w = Math.min(w * 1.0, h * r); g.h = g.w / r; } d.g = g; } }
  get place() { return this.id ? this.W - this.Z[0] : 0; }

  /* ---------- arrivée ---------- */
  async montrer(id, premier) {
    if (this.id === id) return; this.demande = id; const j = ++this.jeton; if (!await this.charger() || j !== this.jeton) return; if (this.id || this.D.length) this._vide(); const L = [...(this.par[id] || []), ...(id === 'exail' && !this.dossier ? [this.nomme.bornes] : [])]; if (!L.length) return; this.id = id; this.occupe = true; this.vu = 1; this.fond.visible = true; this.film = films(); this.S.tFilms.value = this.film.t; this.film.veut('souvenirs', L.some(k => this.M[k].f !== undefined));
    this.D = L.map((k, i) => this._plaque(k, i)); this._place(); const viv = () => j === this.jeton, k0 = premier !== undefined && this.nomme[premier] !== undefined ? this.D.find(d => d.k === this.nomme[premier]) : null, un = k0 || this.D[0]; this._haut(un); this.auto = 1e9;
    this.B.forEach((b, i) => { b.tient = null; b.j++; Object.assign(b.p, { x: this.W / 2 + 40, y: b.by - (i ? -70 : 70), z: 70, a: PI, g: .34, r: 0 }); }); this.B.forEach(b => { b.cy = null; }); this.sortie = 1; this.port.k = 0; this.anim(.75, k => { this.sortie = 1 - doux(k); this.ombre.value = Math.max(this.ombre.value, .58 * doux(k)); }); this.anim(1.05, k => { if (viv()) this.port.k = k; });
    if (this.D.length === 1) { un.etat = 'tenu'; const b = this.B[0]; b.tient = un; un.b = b; un.e = 0; un.taille = .7; un.vis = true; this.anim(1.1, k => { un.taille = mix(.7, 1, doux(k)); un.e = 1; }); this.heros = un; this._annonce(un); await b.va(() => this._prise(un, 1), 1.15, 30); if (!viv()) return; this._remonte(un); this.B[1].va(() => this._bord(un, -.30), .9, 30).then(() => { if (viv()) this.B[1].suit = () => this._bord(un, -.30); }); this.occupe = false; this.auto = this.T + 99; return; }
    // comme on distribue des cartes : chaque bras balaie son rang et sème les plaques au passage
    const [x, y, w, h] = this.Z, mi = this.H / 2 - (y + h / 2), T = [[], []]; this.D.forEach(d => T[d.s && d.s.y > mi ? 0 : 1].push(d)); if (!T[0].length || !T[1].length) { const t = [...T[0], ...T[1]]; T[0] = t.filter((_, i) => i % 2 === 0); T[1] = t.filter((_, i) => i % 2); } T.forEach(t => t.sort((a, b) => b.s.x - a.s.x || b.s.y - a.s.y));
    await Promise.all(T.map(async (t, i) => { const b = this.B[i]; if (i) await this.attendre(.12); for (const d of t) { if (!viv()) return; const l = Math.hypot(b.p.x - d.s.x, b.p.y - d.s.y); b.va({ x: d.s.x + d.s.w * .3, y: d.s.y, z: 78, a: this._angle(b, d.s.x, d.s.y), g: .30 }, borne(l / 1500, .10, .42)); await this.attendre(borne(l / 1500, .10, .42) * .82); if (!viv()) return; this._seme(d, b); } }));
    if (!viv()) return; if (!this.veut) this.veut = { d: un }; this.occupe = false; this._suite();
  }
  _cadreVide() { return { uT: { value: new THREE.Vector2(10, 8) }, uR: { value: 6 }, uG: { value: 0 }, uDev: { value: 0 }, uAct: { value: 0 }, uVif: { value: 0 }, uHaut: { value: 0 }, uTr: { value: -1 }, uPu: { value: -1 }, uFl: { value: 0 }, uRn: { value: 1 }, uGr: { value: 0 }, uDos: { value: 0 }, uBal: { value: -2 }, uCase: { value: new THREE.Vector4(0, 0, -1, 0) }, uPi: { value: new THREE.Vector4(0, 0, 1, 0) }, uLo: { value: new THREE.Vector3(.5, .5, 1) }, tHaut: { value: null }, tTrace: { value: null } }; }
  _plaque(k, i) {
    const m = this.M[k], col = this.S.uGrille.value.x, u = { ...this.S, ...this._cadreVide() }; u.uG.value = m.t || 0; u.uRn.value = m.r; u.uGr.value = al(k); u.uCase.value.set(k % col, k / col | 0, m.f ?? -1, 0);
    const o = new THREE.Mesh(this.gP, matPlaque(u)); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = 101; o.visible = false; this.grp.add(o); const d = { k, i, m, u, o, x: 0, y: 0, z: 0, w: 1, h: 1, rx: 0, ry: 0, rz: 0, vx: 0, vy: 0, vz: 0, ph: 0, vph: 0, mors: 1, croche: false, etat: 'attend', taille: 1, e: 0, dev: 0, vif: 0, plat: m.plat }; if (m.i === 'bornes') { this._bornes(d); u.uCase.value.set(0, 0, -1, 0); d.charge = true; u.tHaut.value = d.canevas; u.uHaut.value = 1; } return d;
  }
  _seme(d, b) { d.etat = 'case'; d.o.visible = true; d.x = b.p.x; d.y = b.p.y; d.z = b.p.z + 6; d.taille = .16; d.rz = (al(d.k + 21) - .5) * 1.5; d.ry = -1.1; d.vx = -260; d.vy = (d.s.y - b.p.y) * 4; d.croche = false; this.anim(.55, k => { d.taille = mix(.16, 1, doux(k)); }); this.anim(1.1 + al(d.k) * .5, k => { d.dev = Math.max(d.dev, k); }); this.son.bruit(.05, 2500 + al(d.k) * 1600, 1.1, .055); }

  /* ---------- prendre, tenir, rendre ---------- */
  _angle(b, x, y) { return PI + borne(Math.atan2(b.by - y, b.bx - x) * .42, -.6, .6); }
  _pince(d, e) { return d.plat ? 0 : (d.b === this.B[0] ? -.15 : .2) * e; }
  _biais(d, e) { return d.plat ? 0 : (d.b === this.B[0] ? -.09 : .10) * e; }
  /* où pincer une plaque : milieu du bord droit dans sa case, un peu plus bas quand elle est grande */
  _prise(d, e) { const s = d.s || d.g, o = this.port && d.s ? this.port.ou(s.tg, s.cx, s.cy) : [0, 0], w = mix(s.w, d.g.w, e), h = mix(s.h, d.g.h, e), x = mix(s.x + o[0], d.g.x, e), y = mix(s.y + o[1], d.g.y, e), v = this._pince(d, e); return { x: x + w / 2 - this.ech * .28, y: y - h * v, z: mix(2, 46, e), a: PI + this._biais(d, e), g: this.serre }; }
  /* les doigts, de part et d'autre du verre : il fait toujours la même épaisseur, pas la main */
  get serre() { return borne(3.9 / this.ech, .06, .30); }
  /* un point du bord droit d'une plaque tenue, v en fraction de sa hauteur : l'autre bras s'y pose quand elle est seule */
  _bord(d, v) { const m = d.o.matrix.elements, a = d.w / 2 - this.ech * .28, b = d.h * v; return { x: m[12] + m[0] * a + m[4] * b, y: m[13] + m[1] * a + m[5] * b, z: m[14] + m[2] * a + m[6] * b, a: PI + d.rz + .12, g: this.serre, r: 0 }; }
  /* au repos, un bras tient la tige la plus proche : il stabilise le portique pendant que l'autre présente */
  _repos(b) { const [x, y, w, h] = this.Z, i = this.B.indexOf(b), X = x + w - this.marge * .74 - this.W / 2, t = this.marge && this.port && (i ? this.port.T.find(t => t.id[0] === 'b') : this.port.T.find(t => !t.sur && t.id[0] === 'h')); if (t) return { x: X, y: t.y + this.port.ou(t, X)[1], z: this.port.z, a: PI + (i ? .16 : -.16), g: .075, r: 0, cale: 1 }; return { x: x + w - this.marge * .74 - this.W / 2, y: this.H / 2 - (y + h * (i ? .90 : .13)), z: 74, a: PI + (i ? .42 : -.42), g: .24, r: 0 }; }
  _suite() { if (this.occupe || !this.veut || !this.id) return; const v = this.veut; this.veut = null; this._apporte(v.d, v.dit); }
  /* un nom d'image du récit, ou un numéro : le bras va la chercher dès qu'il est libre */
  appeler(n, dit, main) { const k = typeof n === 'number' ? n : this.nomme && this.nomme[n], d = this.D.find(d => d.k === k); if (!d) return false; if (main) this.main = this.T; else if (this.T - this.main < 9) return false; this.veut = { d, dit }; this._haut(d); this.auto = this.T + 7; this._suite(); return true; }
  async _apporte(d, dit) {
    if (d === this.heros) { if (dit) this._annonce(d, dit); return; } const j = this.jeton, viv = () => j === this.jeton, vieux = this.heros, A = vieux ? this.B.find(b => b.tient === vieux) : null, b = this.B.find(b => b !== A && !b.tient) || this.B[1]; this.occupe = true; this._haut(d);
    const s = d.s, l = Math.hypot(b.p.x - s.x, b.p.y - s.y), t1 = borne(l / 1250, .34, .62); this.annonce && this._tait(); const reste = vieux ? this._rend(A, vieux, viv, t1 * .55) : null;
    const bord = dx => () => ({ x: d.x + d.w / 2 - this.ech * .28 + dx, y: d.y, z: d.z + 2, a: this._angle(b, s.x, s.y), g: .30, r: 0 }); await b.va(bord(this.ech * .8), t1, 52); if (!viv()) return; await b.va(bord(0), .13); if (!viv()) return; await b.va({ g: this.serre }, .09); if (!viv()) return; this.son.bruit(.03, 1500, 2, .16); this.son.ton(210, .05, .04, 'triangle', 0, 150);
    if (d.croche) { d.croche = false; this.port.tire(s.tg, s.cx, 120); } d.etat = 'tenu'; d.b = b; b.tient = d; d.e = 0; d.rz0 = d.rz; d.px = undefined; this.heros = d; const t2 = .78; this.anim(t2, k => { d.e = doux(k); }); this.anim(t2 * 1.1, k => { d.act = k; }); const va = b.va(() => this._prise(d, d.e), t2, 46); await this.attendre(t2 * .5); if (!viv()) return; this._remonte(d); this._annonce(d, dit); await va; if (reste) await reste; if (!viv()) return; const libre = this.B.find(x => !x.tient); if (libre) libre.va(this._repos(libre), .8); this.occupe = false; this.auto = Math.max(this.auto, this.T + 4.6); this._suite();
  }
  async _rend(b, d, viv, apres) { await this.attendre(apres); if (!viv() || !b) return; this._arrete(d); this.anim(.7, k => { d.e = 1 - doux(k); d.act = 1 - k; }); await b.va(() => { const p = this._prise(d, d.e); return { ...p, a: mix(p.a, this._angle(b, d.s.x, d.s.y), 1 - d.e) }; }, .74, 14); if (!viv()) return; b.va({ g: .32 }, .1); b.tient = null; d.b = null; d.etat = 'case'; d.vx = d.vy = d.vz = 0; this.son.bruit(.03, 900, 1.6, .10); await this.attendre(.1); if (viv() && !b.tient) b.va(this._repos(b), .7); }
  /* les trente-six connecteurs : posés un par un d'un côté ; de l'autre, qui aurait dû les porter, rien que des points de soudure */
  _bornes(d) {
    const toile = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 768; return c; }, A = toile(), B = toile(), a = A.getContext('2d'), b = B.getContext('2d'), C = ['#c8283c', '#15191a', '#2563c4', '#168a72', '#15191a', '#dcae1c'], P = (i, x) => [x(232 + (i % 6) * 112), 118 + (i / 6 | 0) * 106];
    const tole = x => { const g = x.createLinearGradient(0, 0, 1024, 768); g.addColorStop(0, '#c3c7c4'); g.addColorStop(.42, '#8f9694'); g.addColorStop(.62, '#d3d6d2'); g.addColorStop(1, '#7e8584'); x.fillStyle = g; x.fillRect(0, 0, 1024, 768); x.globalAlpha = .05; for (let i = 0; i < 900; i++) { x.fillStyle = i % 2 ? '#fff' : '#000'; x.fillRect(0, al(i) * 768, 1024, 1); } x.globalAlpha = 1; for (const [X, Y] of [[44, 44], [980, 44], [44, 724], [980, 724]]) { x.fillStyle = '#565d5c'; x.beginPath(); x.arc(X, Y, 15, 0, 7); x.fill(); x.fillStyle = '#23292a'; x.beginPath(); x.arc(X, Y, 7, 0, 7); x.fill(); } }, rond = (x, X, Y, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
    tole(a); tole(b); b.fillStyle = 'rgba(12,20,21,.58)'; b.fillRect(0, 0, 1024, 768); for (let i = 0; i < 36; i++) { const [X, Y] = P(i, x => x); rond(a, X, Y, 26, 'rgba(0,10,11,.32)'); rond(a, X, Y, 22, '#0d1415'); const [U, V] = P(i, x => 1024 - x); rond(b, U, V, 24, '#0a1011'); rond(b, U, V, 11, '#9aa09e'); rond(b, U - 3, V - 4, 4, '#eef0ec'); }
    const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; return t; }; d.tex = tex(A); d.tt = tex(B); d.canevas = d.tex; d.u.tTrace.value = d.tt; d.u.uDos.value = 1;
    d.souder = () => { if (d.fait) return; d.fait = true; let n = 0; this.anim(4.2, k => { const m = Math.ceil(k * 36); while (n < m) { const [X, Y] = P(n, x => x), f = C[n % 6]; rond(a, X + 4, Y + 7, 37, 'rgba(0,10,11,.35)'); rond(a, X, Y, 35, f); a.lineWidth = 3; a.strokeStyle = 'rgba(255,255,255,.28)'; a.beginPath(); a.arc(X, Y, 31, 3.5, 5.2); a.stroke(); rond(a, X, Y, 18, '#d9dcd8'); rond(a, X, Y, 12, '#0c1213'); n++; d.tex.needsUpdate = true; if (n % 3 === 1) this.son.bruit(.03, 2600, 1.4, .10); } }); };
  }
  /* un salut : le bras libre lève la main et la secoue, celui qui tient une image la fait osciller */
  async salue() {
    if (!this.B || !this.id || this.calme || this.salut) return; this.salut = true; const j = this.jeton, viv = () => j === this.jeton, b = this.B.find(b => !b.tient && !b.suit) || null, c = this.B.find(b => b.tient);
    if (c) { let k0 = 0; this.anim(1.7, k => { const r = Math.sin(k * PI * 6) * .03 * (1 - k); c.p.a += r - k0; k0 = r; }); }
    if (b) { const [x, y, w, h] = this.Z, s = this.ech, P = { x: x + w - this.marge * .5 - this.W / 2 - s * 1.2, y: this.H / 2 - (y + h * .5), z: 120 }; await b.va({ ...P, a: PI - 1.05, g: .34 }, .55, 30); for (let i = 0; i < 5 && viv() && !b.tient; i++) { this.son.ton(150 + (i % 2) * 40, .06, .016, 'triangle'); await b.va({ ...P, a: PI - (i % 2 ? 1.35 : .75), g: i % 2 ? .10 : .34 }, .19); } if (viv() && !b.tient) b.va(this._repos(b), .7); }
    this.salut = false;
  }
  /* le poignet tourne : la plaque montre son dos */
  retourner(oui = true) { const b = this.B && this.B.find(b => b.tient === this.heros); if (!b || !this.heros) return; this.son.bruit(.2, 700, .6, .12); b.va({ ...this._prise(this.heros, 1), r: oui ? PI : 0 }, .85, 60); }

  /* ---------- l'image en grand ---------- */
  _haut(d) {
    if (d.charge) return; d.charge = true; const u = d.u, m = d.m; if (d.canevas) { u.tHaut.value = d.canevas; u.uHaut.value = 1; return; }
    if (m.v) { const v = d.v = lecteur(SITE + (m.h || m.v)); d.tex = filme(v); premiereImage(v, () => { if (d.mort) return; u.tHaut.value = d.tex; this.anim(.3, k => { u.uHaut.value = k; }); }); return; }
    // décodée à part, envoyée quand la carte est libre ; si elle manque, la plaque garde l'image de la planche, et l'on redemandera la prochaine fois
    const va = async (url, f) => { const t = await photo(SITE + url, this.petit ? 1100 : 0); if (!d.mort) await this.e.at.poser(t); if (d.mort) t.dispose(); else f(t); };
    va(m.g, t => { d.tex = t; u.tHaut.value = t; this.anim(.35, k => { u.uHaut.value = k; }); }).catch(() => { d.charge = false; });
    if (m.m) va(m.m, t => { d.tt = t; u.tTrace.value = t; d.trace = true; if (d === this.heros && d.etat === 'tenu') this._dessine(d); }).catch(() => {});
  }
  _remonte(d) { if (d.souder) d.souder(); if (d.v) { d.v.currentTime = d.m.h ? 4 : 0; joue(d.v); } this.anim(1.3, k => { d.u.uBal.value = mix(-1.6, 2.4, k); }); if (d.dev < 1) this.anim(1.2, k => { d.dev = Math.max(d.dev, k); }); this._dessine(d); }
  _dessine(d) { if (!d.trace) return; d.u.uTr.value = 0; d.u.uPu.value = -1; d.puls = 0; this.anim(3, k => { if (d.etat === 'tenu') d.u.uTr.value = 1 - (1 - k) ** 1.5; }).then(() => { if (d.etat === 'tenu') d.puls = this.T + .4; }); }
  _arrete(d) { if (d.v) arrete(d.v); d.puls = 0; d.u.uTr.value = -1; d.u.uPu.value = -1; }
  _annonce(d, dit) { const t = dit || this.legende(d.m); this.annonce = t; clearTimeout(this.tn); this.tn = setTimeout(() => { this.nt.textContent = t; this.nk.textContent = this.D.length > 1 ? `${d.i + 1} sur ${this.D.length}` : ''; this.n.classList.add('est-la'); }, this.calme ? 0 : 260); }
  _tait() { clearTimeout(this.tn); this.annonce = null; this.n.classList.remove('est-la'); }

  /* ---------- départ : les souvenirs retournent dans la mémoire du robot ---------- */
  get la() { return !!(this.id || this.demande); }
  ranger(vers) {
    this.demande = null; this.jeton++; if (!this.id) return; const p = this.depart = {}, viv = () => p === this.depart; this.id = null;      // rappelé pendant un départ, il ne l'interrompt pas
    this.veut = null; this.occupe = false; this._tait(); this.vise = null; const P = vers || { x: this.W / 2 + 300, y: 0 }, D = this.D;
    D.forEach((d, i) => { if (d.v) arrete(d.v); d.etat = 'part'; const x = d.x, y = d.y, z = d.z, t = d.taille, q = (i % 6) * .035; d.croche = false; this.anim(.62 + q, k => { const e = borne((k * (.62 + q) - q) / .62, 0, 1) ** 2.2; d.x = mix(x, P.x, e); d.y = mix(y, P.y, e) + Math.sin(e * PI) * 46; d.z = mix(z, 0, e); d.taille = t * (1 - e) ** .8; d.ry = -e * 1.4; if (k >= 1) d.o.visible = false; }); });
    this.B.forEach((b, i) => { b.tient = null; b.va({ x: this.W / 2 + 260, y: b.by + (i ? 60 : -60), g: .3, r: 0 }, .7, 0); }); { const k0 = this.port.k; this.anim(.6, k => { if (viv()) this.port.k = k0 * (1 - k); }); } this.anim(.85, k => { if (!viv()) return; this.sortie = doux(borne((k - .25) / .75, 0, 1)); this.ombre.value *= 1 - k * .3; if (k >= 1) this._vide(); }); if (this.film) this.film.veut('souvenirs', false);
  }
  jeter() { this._vide(); if (this.nn) { this.nn.rt.dispose(); this.nn.m.material.dispose(); } if (this.bras) for (const m of [this.bras, this.feux]) { m.geometry.dispose(); m.material.dispose(); } if (this.port) this.port.jeter(); }
  _vide() { this.depart = null; for (const d of this.D) { d.mort = true; this.grp.remove(d.o); d.o.material.dispose(); if (d.v) { arrete(d.v); d.v.removeAttribute('src'); d.v.load(); } [d.tex, d.tt].forEach(t => t && t.dispose()); } this.D = []; this.heros = null; this.id = null; this.vu = 0; this.occupe = false; this.fond.visible = false; this.ombre.value = 0; if (this.B) for (const b of this.B) b.tient = null; if (this.bras) this.bras.visible = this.feux.visible = false; if (this.port) this.port.cacher(); }

  /* ---------- la main du visiteur ---------- */
  _sous(x, y) { if (!this.id || !this.D.length) return null; const X = x - this.W / 2, Y = this.H / 2 - y, D = this.De, [ex, ey] = this.oeil || [0, 0]; let m = null, z = -1e9; for (const d of this.D) { if (d.etat !== 'case' && d.etat !== 'tenu') continue; const f = D / (D - d.z), cx = ex + (d.x - ex) * f, cy = ey + (d.y - ey) * f; if (Math.abs(X - cx) < d.w * d.taille * f / 2 && Math.abs(Y - cy) < d.h * d.taille * f / 2 && d.z > z) { z = d.z; m = d; } } return m; }
  survol(x, y) { this.vise = x === null ? null : this._sous(x, y); return this.vise; }
  clic(x, y) { const d = this._sous(x, y); if (!d) return false; if (d === this.heros) this.ouvre(d.m.i === 'bornes' ? this.nomme['exail-6'] : d.k); else { this.son.clic(); this.appeler(d.k, null, true); } return true; }

  /* ---------- le tirage à la finesse de l'écran ---------- */
  tirage(W2, H2) {
    const n = this.nn ||= (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new THREE.Mesh(g, decalque()); m.frustumCulled = false; return { m, rt: new THREE.WebGLRenderTarget(W2, H2, { samples: 4, generateMipmaps: false }) }; })(); n.rt.setSize(W2, H2); sansProfondeur(this.e.r, n.rt); return n;
  }
  net(W2, H2) {
    if (!this.vu || !this.geo) return; const r = this.e.r, S = this.S, n = this.tirage(W2, H2);
    S.uNet.value = 1; S.uEcr.value.set(W2, H2); S.tHalo.value = this.e.image.halo; const c = this.e.cam, f = this.feux.visible; this.fond.visible = this.feux.visible = false; c.layers.enable(NET); r.setRenderTarget(n.rt); r.clear(); r.render(this.grp, c); r.setRenderTarget(null); c.layers.disable(NET); this.fond.visible = true; this.feux.visible = f; S.uNet.value = 0; n.m.material.uniforms.t.value = n.rt.texture; r.render(n.m, this.e.cam);
  }

  /* ---------- une image ---------- */
  maj(dt, sx, sy, W2, H2) {
    if (!this.id && !this.D.length && !this.An.length) return; this.T += dt; const { T, S } = this; for (let i = this.F.length - 1; i >= 0; i--) if (this.F[i].t <= T) this.F.splice(i, 1)[0].f(); for (const a of [...this.An]) { const k = borne((T - a.t) / a.d, 0, 1); a.f(k); if (k >= 1) { this.An.splice(this.An.indexOf(a), 1); a.r(); } }
    // la fenêtre reste calée sur l'écran, l'œil se déplace un peu : les plaques et les bras glissent les uns devant les autres
    const { W, H, De: D } = this; if (!D) return; const ex = (this.calme ? 0 : sx * 46 + Math.sin(T * .31) * 9) + W * .16, ey = (this.calme ? 0 : -sy * 30 + Math.sin(T * .23) * 6); this.oeil = [ex, ey]; const n = D * .2, f = D * 5, a = (-W / 2 - ex) * n / D, b = (W / 2 - ex) * n / D, c = (-H / 2 - ey) * n / D, d = (H / 2 - ey) * n / D, M = (this.mp ||= new THREE.Matrix4()); M.set(2 * n / (b - a), 0, (b + a) / (b - a), 0, 0, 2 * n / (d - c), (d + c) / (d - c), 0, 0, 0, -(f + n) / (f - n), -2 * f * n / (f - n), 0, 0, -1, 0); S.uVP.value.copy(M).multiply((this.mt ||= new THREE.Matrix4()).makeTranslation(-ex, -ey, -D)); S.uOeil.value.set(ex, ey, D); S.uEcr.value.set(W2, H2); const Z = this.Z; this.zone.value.set((Z[0] + Z[2] / 2) / W * 2 - 1, 1 - (Z[1] + Z[3] / 2) / H * 2, Z[2] / W, Z[3] / H); S.uFilm.value = this.film && this.film.on ? 1 : 0;
    if (this.B) { const bx = W / 2 - (this.marge ? 17 : -8) + (this.sortie || 0) * this.ech * 9; for (const b of this.B) b.bx = bx; { const s = this.ech; this.bras.visible = this.feux.visible = this.vu > 0; this.os[0].set(s, 0, 0, bx, 0, s, 0, 0, 0, 0, s, 46, 0, 0, 0, 1); } let v = 0; this.B.forEach((b, i) => { b.maj(dt, T); b.S.forEach((s, k) => { S.uSeg.value[i * 3 + k].set(s[0], s[1], s[2], s[3]); S.uSegR.value[i * 3 + k].set(s[4], s[5], s[6]); }); v = Math.max(v, b.v); }); this.son.boucle('servo', this.vu && v > .12 ? Math.min(.02, .004 + v * .0045) : 0, 170 + v * 92, 'triangle', 700 + v * 260); S.uFeu.value = 1 + .14 * Math.sin(T * 2.1); }
    if (this.port) this.port.maj(dt, T, this.B[0].bx, this.D, this.calme); for (const d of this.D) this._bouge(d, dt, T); if (this.port) this.port.ecrit(this.D, this.vu > 0); const h = this.heros; if (h) { S.uHP.value.set(h.x, h.y, h.z); S.uHT.value.set(h.w / 2, h.h / 2); } const l = h ? (h.m.t === 1 ? .55 : 1.5) * h.dev : 0; S.uHC.value.set(vers(S.uHC.value.x, l * 1.02, 3, dt), vers(S.uHC.value.y, l * .95, 3, dt), vers(S.uHC.value.z, l * .82, 3, dt));
    if (h && this.annonce && this.n.classList.contains('est-la')) { const g = h.g, l = Math.max(g.w, Math.min(this.zoneH[2], 300)), x = Math.max(6, Math.min(g.x - g.w / 2 + W / 2, W - l - 8)), y = H / 2 - (g.y - g.h / 2) + 9; const t = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; if (t !== this.pn) { this.pn = this.n.style.transform = t; this.n.style.width = l.toFixed(0) + 'px'; } }
    // à quelle vitesse tout cela bouge à l'écran (pixels par seconde) : la boucle d'images s'en sert pour savoir si une image sur deux suffit
    { let v = 0; const suit = (o, M, a, b) => { const m = M.elements, A = o.av || (o.av = new Float32Array(6)), n = [m[12], m[13], m[0] * a, m[1] * a, m[4] * b, m[5] * b]; v = Math.max(v, Math.abs(n[0] - A[0]) + Math.abs(n[2] - A[2]) + Math.abs(n[4] - A[4]), Math.abs(n[1] - A[1]) + Math.abs(n[3] - A[3]) + Math.abs(n[5] - A[5])); A.set(n); }; if (this.vu > 0) { for (const d of this.D) if (d.o.visible) suit(d, d.o.matrix, d.w / 2, d.h / 2); for (const b of this.B) suit(b, b.M[3], 1, 1); } this.vite = v / Math.max(dt, .001); }
    // quand le récit ne demande plus rien, les bras continuent tout seuls
    if (this.id && !this.occupe && !this.veut && T > this.auto && T - this.main > 9 && this.D.length > 1 && !this.calme) { const i = this.D.indexOf(this.heros); for (let k = 1; k < this.D.length; k++) { const d = this.D[(i + k) % this.D.length]; if (!d.montre) { this.appeler(d.k); break; } } if (!this.veut && !this.occupe) { this.D.forEach(d => { d.montre = false; }); } this.auto = T + 5.2; }
  }
  _bouge(d, dt, T) {
    const u = d.u, s = d.s, vif = d === this.vise && d.etat === 'case' ? 1 : 0, P = this.port, libre = this.calme ? 0 : 1; d.vif = vers(d.vif, vif, 12, dt); d.mors = vers(d.mors, d.croche ? 0 : 1, 16, dt); if (d.etat === 'attend') return; d.o.visible = d.taille > .01;
    if (d.etat === 'case' && s) {
      // accrochée, la plaque est un pendule : elle suit sa pince, qui suit la tige ; en l'air, un ressort l'amène à sa place
      const n = d.k * 1.7, o = P.ou(s.tg, s.cx, s.cy), pas = Math.min(dt, .033), r0 = s.r * (1 - d.vif), w = d.croche ? 24 : 11, sec = s.tg ? (s.tg.sur || s.tg).s : 0; d.w = s.w; d.h = s.h;
      if (d.croche && libre) { d.vph += (-46 * (d.ph - r0) - 1.25 * d.vph + Math.sin(T * 1.1 + n) * .16 + Math.sin(T * 7.4 + n * 3) * sec * 3.2 - o[2] * 20) * pas; d.ph += d.vph * pas; } else d.ph = vers(d.ph, r0, 7, dt);
      const X = s.cx + o[0] + Math.sin(d.ph) * s.h / 2, Y = s.cy + o[1] - Math.cos(d.ph) * s.h / 2, Z = s.z + d.vif * 40; for (const [p, v, b] of [['x', 'vx', X], ['y', 'vy', Y], ['z', 'vz', Z]]) { d[v] += (-2 * w * .9 * d[v] - w * w * (d[p] - b)) * pas; d[p] += d[v] * pas; } if (!libre) { d.x = X; d.y = Y; d.z = Z; }
      if (!d.croche && d.taille > .96 && Math.hypot(d.x - X, d.y - Y) < 7) { d.croche = true; d.ph = borne(d.rz, -.2, .2); d.vph = borne(d.vx * .004, -1.2, 1.2) + (al(d.k + T) - .5) * 1.1; P.tire(s.tg, s.cx, -78); this.son.bruit(.014, 3300 + al(d.k) * 900, 3.2, .034); }
      d.rz = d.croche ? d.ph : vers(d.rz, d.ph, 7, dt); d.ry = vers(d.ry, (d.croche ? 0 : borne(-d.vx * .0009, -.6, .6)) + Math.sin(T * .37 + n) * .035 * libre, 6, dt); d.rx = vers(d.rx, (d.croche ? -.02 - sec * .05 : borne(d.vy * .0007, -.5, .5)) + Math.sin(T * .29 + n) * .028 * libre, 6, dt);
    } else if (d.etat === 'tenu' && d.b) {
      // tenue, elle pivote autour des doigts : ce sont eux le point fixe, jamais son milieu
      const p = d.b.pt, sl = d.s || { w: d.g.w * .5, h: d.g.h * .5 }, e = d.e, f = Math.min(1, e * 3), r = d.b.p.r, l = Math.max(dt, .004), vx = d.px === undefined ? 0 : (p.x - d.px) / l, vy = d.px === undefined ? 0 : (p.y - d.py) / l; d.px = p.x; d.py = p.y; d.w = mix(sl.w, d.g.w, e); d.h = mix(sl.h, d.g.h, e);
      d.sx = vers(d.sx || 0, borne(-vx * .00040, -.30, .30), 7, dt); d.sy = vers(d.sy || 0, borne(vy * .00036, -.30, .30), 7, dt); d.rz = (d.rz0 || 0) * (1 - f) + court(p.a - PI) * f - this._biais(d, e); d.ry = d.sx + libre * (Math.sin(T * .55) * .030 - this.S.uOeil.value.x / this.W * .10) * f; d.rx = r + d.sy + libre * Math.sin(T * .43 + 1) * .022 * f;
      const cx = Math.cos(d.rx), sx = Math.sin(d.rx), cy = Math.cos(d.ry), sy = Math.sin(d.ry), cz = Math.cos(d.rz), sz = Math.sin(d.rz), a = -(d.w / 2 - this.ech * .28) * d.taille, b = d.h * this._pince(d, e) * d.taille; d.x = p.x + cz * cy * a + (cz * sy * sx - sz * cx) * b; d.y = p.y + sz * cy * a + (sz * sy * sx + cz * cx) * b; d.z = p.z + 2.2 * Math.cos(r) - sy * a + cy * sx * b; d.vx = d.vy = d.vz = 0; if (e > .9) d.montre = true;
    }
    if (d.m.z) { const g = d.etat === 'tenu' ? doux(Math.min(1, d.e * 1.1)) : doux(d.vif); u.uLo.value.set(mix(d.m.z[0], .5, g), mix(d.m.z[1], .5, g), mix(1.8, 1, g)); }
    u.uPi.value.set(0, d.h / 2, this.ech * .40, d.croche ? 1 - d.mors : 0);
    u.uT.value.set(d.w, d.h); u.uR.value = Math.min(7, d.w * .05); u.uDev.value = d.dev; const act = d.etat === 'tenu' ? borne(d.act ?? 1, 0, 1) : d.etat === 'case' ? 0 : u.uAct.value; u.uAct.value = vers(u.uAct.value, act, 9, dt); u.uVif.value = d.vif; if (d.vif > .02 && d.etat === 'case') u.uBal.value = mix(-1.4, 1.6, d.vif); if (d.puls && T > d.puls) { u.uPu.value = (T - d.puls) * .34; if (u.uPu.value > 1.25) { d.puls = T + .9; u.uPu.value = -1; } }
    const cx = Math.cos(d.rx), sx = Math.sin(d.rx), cy = Math.cos(d.ry), sy = Math.sin(d.ry), cz = Math.cos(d.rz), sz = Math.sin(d.rz), k = d.taille; d.o.matrixWorldNeedsUpdate = true; d.o.matrix.set((cz * cy) * k, (cz * sy * sx - sz * cx) * k, (cz * sy * cx + sz * sx) * k, d.x, (sz * cy) * k, (sz * sy * sx + cz * cx) * k, (sz * sy * cx - cz * sx) * k, d.y, -sy * k, cy * sx * k, cy * cx * k, d.z, 0, 0, 0, 1);
  }
}
