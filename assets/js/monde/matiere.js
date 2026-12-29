/* Les matières : une seule recette pour tout le Vogue Merry.
   Lumière diffuse calculée d'avance en quatre voies (fenêtre, écran, lampe, éclairages locaux) que l'on dose en direct,
   reflets sur la pièce, la table et l'écran de l'oscilloscope, ombres vives de la lampe et des phares du robot. */
import * as THREE from '../../lib/three.module.min.js';

export const CLASSES = ['plast', 'satin', 'mat', 'metal', 'brosse', 'encre', 'papier', 'bois', 'tapis', 'cv', 'mur', 'ruban', 'verre', 'ecran', 'bande', 'ampoule'];
//            rugosité, métal, relief, traces
const CL = [[.46, 0, .5, .5], [.24, 0, .16, .6], [.86, 0, .9, .3], [.2, 1, .10, .7], [.36, 1, .3, .5], [.55, 0, 0, .2], [.92, 0, .9, 0], [.44, 0, .6, .8], [.66, 0, 1.5, .5], [.8, 0, .5, .1], [.95, 0, 1, 0], [.34, 0, .2, .4], [.05, 0, 0, .3], [.1, 0, 0, .5], [.7, 0, 1.2, .3], [.5, 0, 0, 0]];
export const NOCC = 8;

/* le grain (calcul.js), prêt à servir */
export const toile = px => { const t = new THREE.DataTexture(px, 512, 512, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t; };

/* les réglages communs ; les images les rejoignent quand elles arrivent (garnir), pour que les programmes n'attendent pas les téléchargements */
export function univers() {
  const v3 = (...a) => new THREE.Vector3(...a);
  return {
    uEch: { value: new THREE.Vector4() }, uEchS: { value: 1.4 }, uCS: { value: v3() }, uSoleil: { value: v3(-.4145, .8498, .3256) }, uMode: { value: 0 }, tSolS: { value: null }, uCF: { value: v3() }, uCE: { value: v3() }, uCL: { value: v3() }, uLampe: { value: v3(-3, 12, 43.2) }, uLampeK: { value: 8700 },
    uPhareP: { value: v3() }, uPhareD: { value: v3(0, 1, 0) }, uPhareC: { value: v3() }, uMatL: { value: new THREE.Matrix4() }, uMatP: { value: new THREE.Matrix4() },
    tOmbreL: { value: null }, tOmbreP: { value: null }, tLoinL: { value: null }, tLoinP: { value: null }, uOmL: { value: new THREE.Vector4(1, 1, 1, 1) }, uOmP: { value: new THREE.Vector4(1, 1, 1, 1) }, uOcc: { value: Array.from({ length: NOCC }, () => new THREE.Vector4(0, 0, -99, .01)) }, uCl: { value: CL.map(c => new THREE.Vector4(...c)) },
    tSolF: { value: null }, tSolE: { value: null }, tSolL: { value: null }, tSolX: { value: null }, tBois: { value: null }, tCv: { value: null }, tGrain: { value: null }, tPuiss: { value: null },
    tPanoA: { value: null }, tPanoB: { value: null }, uPano: { value: 0 }, uPanoI: { value: 1 }, tVilleN: { value: null }, tVilleA: { value: null }, uVille: { value: 0 }, uVilleI: { value: 1 }, uToile: { value: new THREE.Vector4(.257, 0, 10.6, 150) }, uToileK: { value: 0 }, uPS: { value: v3(-101.9, 231, 33) }, tEcran: { value: null }, uEcranI: { value: 0 }, uTemps: { value: 0 }, uPluie: { value: 0 }
  };
}

export const garnir = (U, I, grain) => { for (const [u, k] of [['tSolF', 'solF'], ['tSolE', 'solE'], ['tSolL', 'solL'], ['tSolX', 'solX'], ['tSolS', 'solS'], ['tBois', 'bois'], ['tCv', 'cv'], ['tPanoA', 'panoN'], ['tPanoB', 'panoL'], ['tVilleN', 'villeN'], ['tVilleA', 'villeA']]) U[u].value = I[k]; U.tGrain.value = toile(grain); };

export const COMMUN = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
#if TAPS > 6
uniform int uPrises;      // une vraie boucle : déroulée, elle déborde des registres de certaines puces
#define PRISES uPrises
#else
#define PRISES TAPS
#endif
uniform vec3 cameraPosition;
uniform vec4 uEch; uniform float uEchS, uMode; uniform vec3 uCF, uCE, uCL, uCS, uSoleil, uLampe, uPhareP, uPhareD, uPhareC; uniform float uLampeK, uPano, uPanoI, uEcranI, uTemps; uniform mat4 uMatL, uMatP; uniform vec4 uOcc[${NOCC}];
uniform sampler2D tSolF, tSolE, tSolL, tSolX, tSolS, tBois, tCv, tGrain, tPuiss, tPanoA, tPanoB, tEcran, tLoinL, tLoinP; uniform sampler2DShadow tOmbreL, tOmbreP; uniform vec4 uOmL, uOmP;
const float PI = 3.14159265;
vec2 uvSol(vec2 p) { return p / vec2(300., 140.) + .5; }
float cinq(float c) { float m = clamp(1. - c, 0., 1.), k = m * m; return k * k * m; }      // (1 - c)^5 ; pow() d'un nombre à peine négatif donne un pixel noir, que le halo étale
vec3 pano(vec3 d, float lod) { vec2 u = vec2(atan(d.x, d.y + 1e-6) / (2. * PI) + .5, asin(clamp(d.z, -1., 1.)) / PI + .5); vec3 c = vec3(0.); if (uPano < 1.) { vec3 a = textureLod(tPanoA, u, lod).rgb; c = a * a * (1. - uPano); } if (uPano > 0.) { vec3 b = textureLod(tPanoB, u, lod).rgb; c += b * b * uPano; } return c * 4. * uPanoI; }
vec4 solLod(vec2 p, float lod) { vec2 u = uvSol(p); vec4 g = vec4(textureLod(tSolF, u, lod).r, textureLod(tSolE, u, max(0., lod - 1.)).r, textureLod(tSolL, u, lod).r, textureLod(tSolX, u, lod).r); return g * g * uEch; }
float solS(vec2 p, float lod) { float g = textureLod(tSolS, uvSol(p), lod).r; return g * g * uEchS; }
vec3 eclat(vec4 l, vec2 p) { return l.x * uCF + l.y * uCE + l.z * uCL + l.w * textureLod(tPuiss, uvSol(p), 0.).rgb * 4.; }
/* ce que voit un rayon réfléchi : la pièce, la table éclairée, l'écran allumé */
vec3 reflet(vec3 P, vec3 R, float r) {
  vec3 c = pano(R, r * 8.);
  if (R.z < .14 && P.z > .02) { float t = min(P.z / max(-R.z, .03), 70.); vec2 q = P.xy + R.xy * t, qc = clamp(q, vec2(-150., -70.), vec2(150., 70.)); float lo = clamp(log2(1. + (r * r * t + .02) * 30.), 0., 7.); vec3 tab = (eclat(solLod(qc, lo), q) + solS(qc, lo) * uCS) * vec3(.17, .125, .095); vec2 b = 1. - smoothstep(vec2(148., 68.), vec2(152., 72.), abs(q)); c = mix(tab * b.x * b.y + c * .15, c, smoothstep(-.14, .14, R.z)); }
  if (uEcranI > 0. && R.y > .03 && P.y < 39.) { float t = (39.3 - P.y) / R.y; vec2 s = (P.xz + R.xz * t - vec2(-16.4, 11.95)) / vec2(19.2, 12.); float e = r * r * t * .10 + .004; vec2 m = 1. - smoothstep(vec2(.5 - e), vec2(.5 + e), abs(s)); c += textureLod(tEcran, clamp(s + .5, 0., 1.), log2(1. + r * r * t * 26.)).rgb * uEcranI * m.x * m.y; }
  return c;
}
/* une vraie source a une taille : l'ombre est nette là où l'objet touche la table, et s'adoucit à mesure qu'il s'en éloigne.
   On cherche d'abord ce qui cache la lumière et à quelle distance ; o : taille de la source / ouverture, ouverture, pente de la profondeur, 1 / portée */
const mat2 OR = mat2(-.7373688, .6754904, -.6754904, -.7373688);
float ombre(sampler2DShadow t, sampler2D g, mat4 m, vec4 o, vec3 p) {
  vec4 q = m * vec4(p, 1.); if (q.w <= 0.) return 1.; vec3 c = q.xyz / q.w * .5 + .5; if (c.z >= 1. || min(c.x, c.y) < 0. || max(c.x, c.y) > 1.) return 1.;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831, r = .0026; vec2 v0 = vec2(cos(a), sin(a)), v = v0;
  #if TAPS > 5
  float n = 0., d = 0., z0 = (q.w - .10) * o.w; for (int i = 0; i < 7; i++) { float k = sqrt((float(i) + .4) / 7.) * .019, z = dot(textureLod(g, c.xy + v * k, 0.).rgb, vec3(1., 1. / 255., 1. / 65025.)); if (z < z0) { d += z; n += 1.; } v = OR * v; }
  if (n < .5) return 1.; if (n > 6.5) return 0.; d /= n * o.w; r = clamp(o.x * (q.w - d) / (d * q.w), .0011, .019);
  #endif
  float s = 0., b = (.03 + r * o.y * q.w * .35) * o.z / (q.w * q.w); v = v0; for (int i = 0; i < PRISES; i++) { float k = sqrt((float(i) + .5) / float(PRISES)) * r; s += textureLod(t, vec3(c.xy + v * k, c.z - b), 0.); v = OR * v; }
  return s / float(PRISES);
}
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
vec3 serre(vec3 c) { c = max(c, 0.); return c / (1. + max(c.r, max(c.g, c.b))); }
vec2 brdfEnv(float r, float nv) { vec4 c = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(c.x * c.x, exp2(-9.28 * nv)) * c.x + c.y; return vec2(-1.04, 1.04) * a + c.zw; }
`;
const VERT = /* glsl */`
precision highp float; precision highp int;
in vec3 position; in vec4 normal; in vec4 aC; in vec4 aL; 
#ifdef UV
in vec2 uv; out vec2 vUv;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uEch;
out vec3 vP, vN, vC, vO, vQ; out vec4 vL, vM; out float vZ, vS, vK; uniform float uEchS; uniform vec4 uCl[16];
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal.xyz; vO = position; vQ = normal.xyz; vS = normal.w * normal.w * uEchS; vC = pow(aC.rgb, vec3(2.2)); vK = floor(aC.a * 255. + .5); vM = uCl[int(vK)];
  #ifdef MOBILE
  vL = aL;
  #else
  vL = aL * aL * uEch;
  #endif
  #ifdef UV
  vUv = uv;
  #endif
  vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; if (vK == 5.) gl_Position.z -= .00005 * gl_Position.w;
}`;
const FRAG = COMMUN + /* glsl */`
in vec3 vP, vN, vC, vO, vQ; in vec4 vL, vM; in float vZ, vS, vK; out vec4 sortie;
#ifdef UV
in vec2 vUv; uniform float uDefil;
#endif
#ifdef MOBILE
uniform vec4 uSonde; uniform float uSondeS, uAlu; uniform vec3 uTeinte;
#else
uniform float uVerre;
#endif
// Un seul texte et trois programmes : la table, ce qui a une image (uv), ce qui bouge. Le verre, l'aluminium et le tapis roulant sont des réglages, pas des programmes de plus :
// à la première visite, chacun coûtait jusqu'à une demi-seconde de compilation (monde-src/README, « Vitesse »).
void main() {
  int cK = int(vK + .5); vec3 V = normalize(cameraPosition - vP), N0 = normalize(vN); if (dot(N0, V) < 0.) N0 = -N0;
  float om0 = 1., occ = 1., fP = 0., so;
  #ifdef MOBILE
  float ao = vL.x; om0 = ombre(tOmbreL, tLoinL, uMatL, uOmL, vP + N0 * .07); so = clamp(uSondeS / uSoleil.z, 0., 1.) * mix(1., om0, uMode); occ = ao * .8 + .2;
  #else
  vec4 l = vL; so = vS; { vec2 fw = fwidth(vP.xy); float fin = max(0., log2((fw.x + fw.y) * 13.7 + 1e-6) - .6), s = smoothstep(.9, .985, N0.z) * (1. - smoothstep(.74, .82, vP.z)); if (s > 0.) { l = mix(l, solLod(vP.xy, fin), s); so = mix(so, solS(vP.xy, fin), s); } }
  if (l.z > .01 || uMode > .5) om0 = ombre(tOmbreL, tLoinL, uMatL, uOmL, vP + N0 * .05);
  for (int i = 0; i < ${NOCC}; i++) { vec3 d = uOcc[i].xyz - vP; float r = uOcc[i].w, d2 = dot(d, d) + r * r * .12; if (d2 < r * r * 40.) { float a = clamp(dot(N0, d) / sqrt(d2) + .15, 0., 1.) * min(1., r * r / d2); occ *= 1. - a * .92; } }
  #endif
  // phares du robot : lumière rasante, ombres longues
  vec3 DP = vP - uPhareP; { float r2 = dot(DP, DP); DP /= sqrt(r2); float cone = dot(DP, uPhareD);
    if (cone > .72 && uPhareC.x > 0.) { fP = smoothstep(.76, .965, cone) * (.55 + .45 * smoothstep(.93, .99, cone)) * 9. / (r2 * .010 + 1.) * (1. - smoothstep(40., 95., sqrt(r2))); if (fP > .001 && dot(N0, DP) < .4) fP *= ombre(tOmbreP, tLoinP, uMatP, uOmP, vP + N0 * .04); } }

  // la matière : relief fin, projeté sur l'axe dominant de l'objet
  vec3 N, alb = vC; float ru = vM.x, me = vM.y; {
    vec3 an = abs(vQ), A, B; vec2 q; if (an.z > max(an.x, an.y)) { q = vO.xy; A = vec3(1, 0, 0); B = vec3(0, 1, 0); } else if (an.x > an.y) { q = vO.yz; A = vec3(0, 1, 0); B = vec3(0, 0, 1); } else { q = vO.xz; A = vec3(1, 0, 0); B = vec3(0, 0, 1); }
    float loin = clamp(1.5 - vZ * .018, 0., 1.); vec4 g1 = texture(tGrain, cK == 7 ? q * vec2(.16, 1.7) : cK == 4 ? q * vec2(.05, 3.1) : q * .42 + .13); vec2 g2 = texture(tGrain, q * .061).ra;
    if (cK == 7) {   // bois : lames, fibre, usure
      vec2 u = vP.xy / vec2(100., 50.); u.x += floor((vP.y + 70.) / 50.) * .37; vec3 b = texture(tBois, u).rgb; alb = b * b * vec3(.80, .74, .70) * (.80 + .4 * g1.a); ru = .40 + (1. - b.r) * .28 + (g2.r - .5) * .30; N = normalize(N0 + (A * (g1.g - .5) * .12 + B * (g1.b - .5) * .34) * loin);
    } else {
      if (cK == 4) { N = normalize(N0 + (A * (g1.g - .5) * .05 + B * (g1.b - .5) * .42) * loin); ru += (g1.a - .5) * .1; } else N = normalize(N0 + (A * (g1.g - .5) + B * (g1.b - .5)) * vM.z * loin * .55);
      ru += (g2.r - .5) * .34 * vM.w; if (cK == 8) { alb *= .82 + .36 * g1.a; } if (cK == 6 || cK == 10) alb *= .93 + .14 * g1.a;
    }
    #ifdef UV
    if (cK == 9) { vec3 b = texture(tCv, vUv).rgb; alb = b * b * vec3(.86, .84, .79); }
    if (cK == 14) { float k = vO.x - uDefil; alb *= (.72 + .56 * texture(tGrain, vec2(k * .06, vO.y * .5)).a) * (1. + .9 * (1. - smoothstep(.05, .13, abs(fract(k / 4.) - .5) * 4.))); }   // tapis : agrafes tous les 4 cm
    #endif
    #ifdef MOBILE
    // le bras du Raspberry Pi, comme sur la photo : tôles d'aluminium satinées, servos au bloc bleu, électroaimant en acier
    if (uAlu < .5) {} else if (cK == 4) { me = .22; ru = .46; alb = vec3(.36, .375, .38) * (.9 + .2 * g1.a); } else if (cK == 1) { me = .75; ru = .34; alb = vec3(.56, .56, .54); } else if (cK == 2) { float b = vO.x < 4. ? vO.z - 3. : vO.z - .1; alb = mix(vec3(.020, .022, .024), vec3(.010, .27, .56), step(abs(b), .62)); ru = .42; }
    #endif
    // poussière posée sur les surfaces horizontales
    float pou = smoothstep(.62, .95, g2.r) * smoothstep(.7, 1., N0.z) * loin; alb = mix(alb, vec3(.42, .40, .37), pou * .16 * (1. - me)); ru = clamp(ru + pou * .2, .05, 1.);
  }
  vec3 env = reflet(vP, reflect(-V, N), ru);

  // la lumière
  vec3 dL = uLampe - vP; float d2 = dot(dL, dL), vis; dL /= sqrt(d2); float om = mix(om0, 1., uMode); vec3 irr;
  #ifdef MOBILE
  vis = clamp(uSonde.z * d2 / (uLampeK * max(dL.z, .2)) * 1.05, 0., 1.1);
  irr = ao * (uSonde.x * uCF * (.52 + .48 * N.y + .18 * N.z) * 1.5 + uSonde.y * uCE * (.35 + .75 * max(N.y, 0.)) * 1.6 + uSonde.w * uTeinte * (.45 + .55 * N.z)) + uCL * (uLampeK / d2 * max(dot(N, dL), 0.) * vis * om * mix(1., ao, .5) + uSonde.z * .11 * ao * (1.2 - .5 * N.z)) + uCS * (max(dot(N, uSoleil), 0.) * so * mix(1., ao, .4) + uSondeS * .22 * ao);
  if (uAlu > .5) irr += uCL * (.52 + .80 * uSonde.z) * mix(.35, 1., ao) * (.62 - .50 * N.y - .18 * N.z) + uCS * .03 * (.6 - .5 * N.y);      // la table et la pièce, côté spectateur
  #else
  l.z *= mix(.06, 1., om); so *= mix(1., mix(.05, 1., om0), uMode); l.xyw *= occ;
  vis = clamp(l.z * d2 / (uLampeK * max(dot(N0, dL), .06)), 0., 1.); vis *= vis;
  irr = eclat(l, vP.xy) + so * uCS; so = clamp(so / max(dot(N0, uSoleil), .08), 0., 1.); occ *= clamp(l.x * 1.7 + .16, 0., 1.);
  #endif
  if (cK == 10) irr += uCS * vec3(1., .9, .8) * (.017 + .042 * exp(-vP.z / 70.));      // de jour, la table ensoleillée éclaire le mur de la fenêtre
  fP *= max(-dot(N, DP), 0.); irr += uPhareC * fP;
  float a = max(ru * ru, .0025), nv = max(dot(N, V), .001); vec3 F0 = mix(vec3(.04), alb, me); vec2 eb = brdfEnv(ru, nv);
  env *= mix(occ, 1., .25); env = mix(env, irr * .55, me * ru * .8); vec3 col = alb * (1. - me) * irr + env * (F0 * eb.x + eb.y);
  { vec3 H = normalize(V + dL + 1e-5); float a2 = min(1., a + 1.7 / (2. * sqrt(d2))), nl = max(dot(N, dL), 0.), D = ggx(max(dot(N, H), 0.), a2) * (a * a) / (a2 * a2); vec3 F = F0 + (1. - F0) * cinq(max(dot(V, H), 0.)); col += uCL * uLampeK / d2 * PI * D * F * nl * vis * om * .25 / max(.2, nl + nv) * 1.4; }
  if (uCS.x > 0.) { vec3 H = normalize(V + uSoleil); float nl = max(dot(N, uSoleil), 0.), a2 = min(1., a + .012); vec3 F = F0 + (1. - F0) * cinq(max(dot(V, H), 0.)); col += uCS * 3.14 * min(ggx(max(dot(N, H), 0.), a2), 60.) * F * nl * so * so * .25 / max(.2, nl + nv); }
  if (fP > .001) { vec3 H = normalize(V - DP); col += uPhareC * fP * F0 * ggx(max(dot(N, H), 0.), max(a, .02)) * .5; }
  #ifndef MOBILE
  if (uVerre > .5) { float fr = eb.x * .04 + eb.y; sortie = vec4(env * (.05 + fr * 1.6) + alb * irr * .05 + uCL * uLampeK / d2 * vis * .02, .10 + fr * .5); return; }
  #endif
  sortie = vec4(serre(col), vZ);
}`;

export function matiere(U, o = {}) {
  const def = { TAPS: o.taps || 8 }; if (o.mobile) def.MOBILE = 1; if (o.uv) def.UV = 1;
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: def, uniforms: { ...U, uPrises: { value: def.TAPS }, uVerre: { value: o.verre ? 1 : 0 }, uAlu: { value: o.alu ? 1 : 0 }, ...(o.mobile ? { uSonde: { value: new THREE.Vector4() }, uSondeS: { value: 0 }, uTeinte: { value: new THREE.Vector3() } } : {}) }, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  if (o.verre) { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
  return m;
}
/* additif qui laisse intacte la profondeur rangée dans l'alpha */
export const additif = m => { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };

/* écran : image dessinée en direct, trame de pixels visible de près, reflet du verre */
export function matiereEcran(U, tex, px, force = 1, trame = 1) {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: { TAPS: 4, UV: 1 }, uniforms: { ...U, tImage: { value: tex }, uPx: { value: new THREE.Vector2(...px) }, uForce: { value: force }, uTrame: { value: trame } }, vertexShader: VERT,
    fragmentShader: COMMUN + /* glsl */`
in vec3 vP, vN, vO; in float vZ; in vec2 vUv; out vec4 sortie; uniform sampler2D tImage; uniform vec2 uPx; uniform float uForce, uTrame;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), c = texture(tImage, vUv).rgb; c *= c; vec2 u = vUv * uPx, w = fwidth(u); float f = uTrame * (1. - smoothstep(.16, .55, max(w.x, w.y)));
  if (f > 0.) { vec2 k = fract(u); vec3 s = (1. - smoothstep(vec3(.12), vec3(.5), abs(vec3(k.x) - vec3(.17, .5, .83)) * vec3(2.4))) * 2.1; float li = (1. - smoothstep(.36, .5, abs(k.y - .5))) * 1.18; c = mix(c, c * s * li, f); }
  vec4 g = texture(tGrain, vO.xy * .045); float r = .10 + g.r * .10; vec3 R = reflect(-V, N); vec2 e = brdfEnv(r, max(dot(N, V), .001)); vec3 b = reflet(vP, R, r) * (.04 * e.x + e.y);
  sortie = vec4(serre(c * uForce + b + vec3(.0012, .0022, .0024)), vZ);
}` });
}

/* fond : la pièce, projetée sur une boîte à ses vraies dimensions */
export function fond(U) {
  const g = new THREE.BoxGeometry(1160, 1700, 460); g.translate(20, 200, 90);
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: { TAPS: 1 }, uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: `precision highp float; in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: COMMUN + `in vec3 vP; out vec4 sortie; uniform sampler2D tVilleN, tVilleA; uniform float uVille, uVilleI, uToileK; uniform vec4 uToile; void main() {
      vec3 d = vP - cameraPosition, a = (vec3(-270., -350., -75.) - cameraPosition) / d, b = (vec3(310., 78., 178.) - cameraPosition) / d, t = max(a, b); float k = min(min(t.x, t.y), t.z); vec3 p = cameraPosition + d * k, c;
      if (d.y > 0. && (cameraPosition.y > 77. || (p.y > 77.9 && p.z < 140.))) { d = normalize(d); vec2 u = vec2(degrees(atan(d.x, d.y)), degrees(asin(d.z)));
        // à la fin, la ville devient une toile peinte tendue derrière la fenêtre, comme au studio : d'où que la caméra recule, on voit les toits, le soleil et les nuages
        if (uToileK > 0.) { vec2 h = p.xz + d.xz / d.y * uToile.w; u = mix(u, h * uToile.x + uToile.yz, uToileK); } u = (u + vec2(75., 8.)) / vec2(150., 56.); u = clamp(u, .002, .998); vec3 n = texture(tVilleN, u).rgb, j = texture(tVilleA, u).rgb; j *= j; c = mix(n * n * .4, j / (1.0625 - j), uVille) * uVilleI; } else c = pano(normalize(p - vec3(0., 0., 12.)), 1.2);
      sortie = vec4(serre(c), 420.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/* lueurs des diodes : un seul dessin pour toutes. Rayon négatif : une bille pleine, qui garde sa couleur même devant un fond clair */
export function lueurs(n) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const iP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iC = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); iP.setUsage(THREE.DynamicDrawUsage); iC.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', iP); g.setAttribute('iC', iC); g.instanceCount = n;
  const m = additif(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `precision highp float; in vec3 position; in vec4 iP; in vec3 iC; uniform mat4 viewMatrix, projectionMatrix; out vec2 u; out vec3 c; out float o; void main() { u = position.xy; c = iC; o = step(iP.w, 0.); vec4 v = viewMatrix * vec4(iP.xyz, 1.); float s = abs(iP.w) * 7.; v.xy += position.xy * s; v.z += abs(iP.w) * 1.6; gl_Position = dot(iC, iC) > 0. ? projectionMatrix * v : vec4(2., 2., 2., 1.); }`,
    fragmentShader: `precision highp float; in vec2 u; in vec3 c; in float o; out vec4 sortie; void main() { float d = length(u); float co = (1. - smoothstep(.10, .24, d)), h = pow(max(0., 1. - d), 3.), b = o * (1. - smoothstep(.21, .24, d)); vec3 k = o > .5 ? c * (b * mix(1.5, .75, smoothstep(0., .22, d)) + (1. - b) * h * .16) : c * (co * 2.6 + h * .20) + vec3(co * dot(c, vec3(.16))); sortie = vec4(k / (1. + max(k.r, max(k.g, k.b))), b); }` }));
  m.blendDst = THREE.OneMinusSrcAlphaFactor; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; return { o, iP, iC };
}

/* poussière dans le faisceau */
export function poussiere(U, n) {
  const p = new Float32Array(n * 4); for (let i = 0; i < n; i++) p.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aA', new THREE.BufferAttribute(p, 4));
  const m = additif(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uCam: { value: new THREE.Vector3() }, uDpr: { value: 1 } }, vertexShader: `precision highp float; in vec4 aA; uniform mat4 viewMatrix, projectionMatrix; uniform float uTemps, uDpr, uLampeK; uniform vec3 uLampe, uCL, uCF, uCS, uPhareP, uPhareD, uPhareC, uCam; out vec3 c;
void main() { vec3 b = vec3(46., 46., 26.); vec3 p = aA.xyz * b + vec3(uTemps * (.25 + aA.w * .3), sin(uTemps * .21 + aA.w * 40.) * .8, sin(uTemps * .3 + aA.x * 30.) * .6 - uTemps * .12); p = mod(p - uCam, b) - vec3(b.xy * .5, 6.) + uCam; vec3 d = p - uLampe; float r2 = dot(d, d), k = smoothstep(.36, .62, -d.z / sqrt(r2)) * uLampeK / r2 * .5; vec3 e = p - uPhareP; float q = dot(e, e); float f = smoothstep(.8, .97, dot(normalize(e), uPhareD)) / (1. + q * .02);
c = (uCL * k * .05 + uCF * .012 + uCS * .10 + uPhareC * f * .03) * (.3 + aA.w); vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; if (p.z < .6 || v.z > -2.) gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = clamp((.5 + aA.w) * 26. * uDpr / -v.z, 1., 9. * uDpr); }`,
    fragmentShader: `precision highp float; in vec3 c; out vec4 sortie; void main() { float d = length(gl_PointCoord - .5) * 2.; sortie = vec4(c * (1. - smoothstep(.2, 1., d)), 0.); }` }));
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 7; return o;
}
/* traits de lumière (laser, faisceaux) */
export function trait(c, r = .05) { const g = new THREE.CylinderGeometry(r, r, 1, 8, 1, true); g.rotateZ(-Math.PI / 2); g.translate(.5, 0, 0); return new THREE.Mesh(g, additif(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uC: { value: new THREE.Color(...c) } }, vertexShader: `precision highp float; in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `precision highp float; uniform vec3 uC; out vec4 s; void main() { s = vec4(uC, 0.); }` }))); }

/* la profondeur, pour les ombres ; rangée aussi en couleur, pour savoir à quelle distance se trouve ce qui cache la lumière */
export const profondeur = () => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uInv: { value: 1 } }, vertexShader: `precision highp float; in vec3 position; uniform mat4 modelViewMatrix, projectionMatrix; uniform float uInv; out float vZ; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); vZ = -v.z * uInv; gl_Position = projectionMatrix * v; }`, fragmentShader: `precision highp float; in float vZ; out vec4 s; void main() { vec3 e = fract(clamp(vZ, 0., .9999) * vec3(1., 255., 65025.)); e.xy -= e.yz / 255.; s = vec4(e, 1.); }` });

/* feuilles posées sur la table : la lumière du sol, un coin qui rebique, un liseré quand on les remarque. L : [{ x, y, z, a, i }] */
export function papiers(U, tex, N, L, l, h) {
  const p = new THREE.PlaneGeometry(1, 1, 6, 6), g = new THREE.InstancedBufferGeometry(); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); g.instanceCount = L.length;
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(Float32Array.from(L.flatMap(q => [q.x, q.y, q.z, q.a])), 4)); g.setAttribute('iI', new THREE.InstancedBufferAttribute(Float32Array.from(L.map(q => q.i)), 1)); const iG = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 2), 2); iG.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iG', iG);
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: { TAPS: 6 }, uniforms: { ...U, tPages: { value: tex } }, side: THREE.DoubleSide, vertexShader: `precision highp float; in vec3 position; in vec2 uv; in vec4 iP; in float iI; in vec2 iG; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; out vec2 vU, vG; out float vZ, vH, vI;
void main() { vec2 q = position.xy * vec2(${l.toFixed(2)}, ${h.toFixed(2)}); float k = smoothstep(.15, 1., position.x + position.y), z = k * k * .55 + iG.y * (.25 + .5 * (position.y + .5)), c = cos(iP.w), s = sin(iP.w); q -= vec2(.2, .28) * k * k; vP = vec3(iP.x + q.x * c - q.y * s, iP.y + q.x * s + q.y * c, iP.z + z); vH = z; vU = uv; vG = iG; vI = iI; vec4 v = viewMatrix * vec4(vP, 1.); vZ = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: COMMUN + `in vec3 vP; in vec2 vU, vG; in float vZ, vH, vI; out vec4 sortie; uniform sampler2D tPages; void main() {
  vec2 u = vec2((floor(vI + .5) + clamp(vU.x, .01, .99)) / ${N}., vU.y); vec3 f = texture(tPages, u).rgb; f = f * f * vec3(.86, .84, .79); vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); if (N.z < 0.) N = -N; vec4 l = solLod(vP.xy, 1.5); float om = ombre(tOmbreL, tLoinL, uMatL, uOmL, vP + vec3(0., 0., .12)); l.z *= mix(mix(.06, 1., om), 1., uMode); vec3 irr = eclat(l, vP.xy) + solS(vP.xy, 1.) * mix(1., om, uMode) * uCS; irr *= .75 + .25 * N.z + vH * .1;
  vec3 dP = vP - uPhareP; float r2 = dot(dP, dP), co = dot(dP / sqrt(r2), uPhareD); if (co > .72 && uPhareC.x > 0.) irr += uPhareC * smoothstep(.76, .965, co) * 2.2 / (r2 * .010 + 1.);
  vec2 b = min(vU, 1. - vU) * vec2(${l.toFixed(2)}, ${h.toFixed(2)}); float e = (1. - smoothstep(.05, .16, min(b.x, b.y))); vec3 c = f * irr + vec3(.99, .087, .015) * e * vG.x * .8 + f * vG.x * vec3(.05, .04, .03); sortie = vec4(serre(c), vZ); }` }));
  m.frustumCulled = false; return { m, iG };
}
