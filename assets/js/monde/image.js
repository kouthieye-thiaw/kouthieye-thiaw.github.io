/* L'image : rendu en grande dynamique, flou d'objectif macro, halo, courbe de film, grain.
   La scène est calculée à la finesse que la machine tient ; le tirage final, lui, se fait toujours à la finesse de l'écran.
   La profondeur voyage dans l'alpha ; les couleurs sont comprimées avant l'anticrénelage pour que les éclats ne scintillent pas. */
import * as THREE from '../../lib/three.module.min.js';

const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const V = 'precision highp float; in vec3 position; out vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const T = 'precision highp float; precision highp sampler2D; in vec2 u; out vec4 s; vec3 inv(vec3 c) { return c / max(1. - max(c.r, max(c.g, c.b)), .012); } float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }\n';
const passe = (f, uniforms, defines = {}) => { const m = new THREE.Mesh(TRI, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: T + f, uniforms, defines, depthTest: false, depthWrite: false })); m.frustumCulled = false; return m; };
/* le tirage : courbe de film, virage des ombres, vignette, grain. Partagé avec souvenirs.js, qui se redessine par-dessus à pleine finesse */
export const FILM = /* glsl */`uniform float uVig, uNoir, uGrain, uSat, uForce, uJour;
vec3 agx(vec3 v) { v = mat3(.842479062, .0423282422, .0423756549, .0784336, .878468636, .0784336, .0792237451, .0791661275, .879142974) * v; v = clamp((log2(max(v, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 b = v * v, d = b * b; v = 15.5 * d * b - 40.14 * d * v + 31.96 * d - 6.868 * b * v + .4298 * b + .1191 * v - .00232; float l = lum(v); v = pow(max(v, 0.), vec3(uForce)); v = max(vec3(0.), l + uSat * (v - l)); return mat3(1.196879005, -.0528968518, -.0529716355, -.0980208811, 1.15190313, -.0980434501, -.0990297441, -.0989611768, 1.151073673) * v; }
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 c, float r2) { c *= mix(1., (1. - smoothstep(.12, 1.25, r2)), uVig); c = agx(c); float l = lum(c); c = mix(c, c * vec3(.90, 1.015, 1.03) + vec3(-.002, .003, .0045), (1. - smoothstep(0., .42, l)) * (1. - uJour)); c = mix(c, c * vec3(1.025, 1., .965), smoothstep(.45, .95, l)); float g = h(gl_FragCoord.xy + fract(uGrain) * 61.) + h(gl_FragCoord.yx * 1.31 + fract(uGrain * 1.7) * 47.) - 1.; return (c + g * (.013 + .010 * (1. - l))) * uNoir; }
`;
/* on ne relit jamais la profondeur d'une cible anticrénelée : three la recopierait pourtant à chaque image, pour rien. À redire après chaque changement de taille */
export const sansProfondeur = (ren, t) => { ren.properties.get(t).__ignoreDepthValues = true; return t; };
const cible = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });

export class Image3 {
  constructor(ren, q) {
    this.r = ren; this.q = q; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene();
    this.p = cible({ depthBuffer: true, samples: q.msaa }); this.d = cible(); this.f = cible(); this.g = cible();
    this.s1 = cible(); this.s2 = cible(); this.n = 5; this.b = Array.from({ length: this.n }, () => cible()); this.h = Array.from({ length: this.n }, () => cible());
    const v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() });
    this.U = { uFoc: { value: 12 }, uA: { value: 8 }, uR: { value: 10 }, uPas: { value: 1.7 }, uPix: v2(), uExpo: { value: 1 }, uHalo: { value: .5 }, uVig: { value: .85 }, uNoir: { value: 0 }, uGrain: { value: 0 }, uTaille: v2(), uRatio: { value: 1.7 }, uSat: { value: 1.16 }, uForce: { value: 1.18 }, uJour: { value: 0 }, uSol: { value: new THREE.Vector3() } };
    const U = this.U, tx = () => ({ value: null });
    // sain() : si une carte graphique rate un pixel, il reste seul ; sans cela le halo et le flou en font une tache noire
    this.pDemi = passe(`uniform sampler2D tC; vec3 sain(vec3 c) { return mix(vec3(0.), min(inv(c), 24.), greaterThan(c, vec3(0.))); } void main() { ivec2 p = ivec2(gl_FragCoord.xy) * 2; vec4 a = texelFetch(tC, p, 0), b = texelFetch(tC, p + ivec2(1, 0), 0), c = texelFetch(tC, p + ivec2(0, 1), 0), d = texelFetch(tC, p + 1, 0); vec3 A = sain(a.rgb), B = sain(b.rgb), C = sain(c.rgb), D = sain(d.rgb); vec4 w = 1. / (1. + vec4(lum(A), lum(B), lum(C), lum(D))); s = vec4((A * w.x + B * w.y + C * w.z + D * w.w) / dot(w, vec4(1.)), min(min(a.a, b.a), min(c.a, d.a))); }`, { tC: tx() });
    // une profondeur négative marque ce qui flotte devant le décor (souvenirs.js) : −512 est net, au-delà c'est un flou en seizièmes de pixel
    const COC = 'uniform float uFoc, uA, uR; float coc(float d) { return d < 0. ? clamp((-d - 512.) / 16., 0., uR) : min(uR, abs(uA * (1. - uFoc / max(d, .3)))); }\n';
    // neuf spirales décalées, une par pixel d'un carreau de 3 × 3 ; la moyenne 3 × 3 qui suit les réunit exactement, sans laisser de trame
    this.pFlou = passe(COC + `uniform sampler2D tD; uniform vec2 uPix; uniform float uPas; void main() { vec4 c0 = texture(tD, u); float k0 = coc(c0.a), t = 1., pr = 0.; ivec2 g = ivec2(gl_FragCoord.xy) % 3; float n = float(3 * ((g.x + g.y) % 3) + (g.x + 2 * g.y) % 3) / 9., a = n * 6.2831853, r = sqrt(2. * uPas * (.35 + n)); vec2 v = vec2(cos(a), sin(a)); vec3 c = c0.rgb;
      for (int i = 0; i < 64; i++) { if (r > uR) break; vec4 q = textureLod(tD, u + v * r * uPix, 0.); float k = coc(q.a); bool lq = q.a < 0., lc = c0.a < 0.; if (lq == lc ? (lc ? q.a < c0.a : q.a > c0.a) : lc) k = min(k, k0 * 2.); float m = smoothstep(r - .6, r + .6, k); c += mix(c / t, q.rgb, m); if (lq == lc ? (!lc && q.a < min(c0.a, uFoc) * .93) : lq) pr += m; t += 1.; r = sqrt(r * r + 2. * uPas); v = mat2(-.7373688, .6754904, -.6754904, -.7373688) * v; }
      s = vec4(c / t, clamp(pr / t * 2.2, 0., 1.)); }`, { tD: tx(), uFoc: U.uFoc, uA: U.uA, uR: U.uR, uPix: U.uPix, uPas: U.uPas });
    const LIS = `uniform sampler2D tF; uniform vec2 uPix; void main() { s = (texture(tF, u - uPix * .5) * 4. + texture(tF, u + uPix * vec2(1., -.5)) * 2. + texture(tF, u + uPix * vec2(-.5, 1.)) * 2. + texture(tF, u + uPix)) / 9.; }`; this.pLis = passe(LIS, { tF: tx(), uPix: U.uPix }); this.pLisR = passe(LIS, { tF: tx(), uPix: v2() });
    // rayons du soleil : calculés au quart, avec le même carreau de 3 × 3, puis lissés
    this.pRais = passe(`uniform sampler2D tB; uniform vec3 uSol; uniform float uRatio; void main() { vec2 e = (uSol.xy - u) / 30.; ivec2 g = ivec2(gl_FragCoord.xy) % 3; float j = (float(3 * ((g.x + g.y) % 3) + (g.x + 2 * g.y) % 3) + .5) / 9.; vec3 c = vec3(0.); for (int i = 0; i < 30; i++) { float n = float(i) + j; vec2 q = u + e * n, m = step(vec2(0.), q) * step(q, vec2(1.)); c += min(textureLod(tB, q, 0.).rgb, 9.) * m.x * m.y * (1. - n / 43.); } s = vec4(c * .467 * (1. - smoothstep(.1, 1.5, length((uSol.xy - u) * vec2(uRatio, 1.)))), 1.); }`, { tB: tx(), uSol: U.uSol, uRatio: U.uRatio });
    this.pBas = passe(`uniform sampler2D tI; uniform vec2 uP; uniform float uSeuil; void main() { vec3 c = texture(tI, u).rgb * .25; c += (texture(tI, u + uP * vec2(1, 1)).rgb + texture(tI, u + uP * vec2(-1, 1)).rgb + texture(tI, u + uP * vec2(1, -1)).rgb + texture(tI, u + uP * vec2(-1, -1)).rgb) * .125; c += (texture(tI, u + uP * vec2(2, 0)).rgb + texture(tI, u + uP * vec2(-2, 0)).rgb + texture(tI, u + uP * vec2(0, 2)).rgb + texture(tI, u + uP * vec2(0, -2)).rgb) * .0625; if (uSeuil > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uSeuil * .4, uSeuil * 2.4, l); c = min(c, 9.); } s = vec4(c, 1.); }`, { tI: tx(), uP: v2(), uSeuil: { value: 0 } });
    this.pHaut = passe(`uniform sampler2D tI, tB; uniform vec2 uP; uniform float uK; void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(tI, u + uP * vec2(x, y), 0.).rgb * float((2 - abs(x)) * (2 - abs(y))); s = vec4(texture(tB, u).rgb + c / 16. * uK, 1.); }`, { tI: tx(), tB: tx(), uP: v2(), uK: { value: 1 } });
    // la scène est souvent plus petite que l'écran : on l'agrandit au noyau de Catmull-Rom, puis on rend aux arêtes leur netteté, sans jamais dépasser ce que valent les voisins
    this.pFin = passe(COC + FILM + `uniform sampler2D tC, tF, tB, tR; uniform vec2 uPix, uTaille; uniform float uExpo, uHalo, uRatio, uAir; uniform vec3 uSol, uOb, uAv, uLaP, uLaC, uPhP, uPhD, uPhC; uniform mat4 uVers;
      // l'air éclairé : la lumière que renvoie la poussière entre l'œil et l'objet, dans le cône d'une source (intégrale exacte pour un point, le cône est pris au plus près)
      float air(vec3 d, float t, vec3 L, vec3 axe, float a, float b0, float r0) { vec3 v = L - uOb; float b = dot(v, d), h = sqrt(max(dot(v, v) - b * b, 0.) + r0 * r0); vec3 q = uOb + d * clamp(b, 0., t) - L; return (atan((t - b) / h) + atan(b / h)) / h * smoothstep(a, b0, dot(q, axe) / max(length(q), .05)); }
      vec3 fine(vec2 u) { vec2 p = u * uTaille, b = floor(p - .5) + .5, f = p - b, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (b - 1.) / uTaille, m = (b + w2 / w) / uTaille, z = (b + 2.) / uTaille, e = 1. / uTaille;
        vec4 c = vec4(textureLod(tC, m, 0.).rgb, 1.) * w.x * w.y + vec4(textureLod(tC, vec2(m.x, a.y), 0.).rgb, 1.) * w.x * w0.y + vec4(textureLod(tC, vec2(a.x, m.y), 0.).rgb, 1.) * w0.x * w.y + vec4(textureLod(tC, vec2(z.x, m.y), 0.).rgb, 1.) * w3.x * w.y + vec4(textureLod(tC, vec2(m.x, z.y), 0.).rgb, 1.) * w.x * w3.y; vec3 k = c.rgb / c.a;
        vec3 N = textureLod(tC, u + vec2(0., e.y), 0.).rgb, S = textureLod(tC, u - vec2(0., e.y), 0.).rgb, E = textureLod(tC, u + vec2(e.x, 0.), 0.).rgb, O = textureLod(tC, u - vec2(e.x, 0.), 0.).rgb, mn = min(k, min(min(N, S), min(E, O))), mx = max(k, max(max(N, S), max(E, O))), q = sqrt(clamp(min(mn, 1. - mx) / max(mx, 1e-4), 0., 1.)) * -.145; return clamp((k + (N + S + E + O) * q) / (1. + 4. * q), mn, mx); }
      void main() { vec2 q = u - .5; float r2 = dot(q * vec2(uRatio, 1.), q * vec2(uRatio, 1.)); vec4 c0 = textureLod(tC, u, 0.); vec3 c = inv(max(c0.rgb, 0.)); float k = 0.;
        #ifdef FLOU
        vec4 f = textureLod(tF, u, 0.); k = max(smoothstep(.55, 1.7, coc(c0.a)), f.a);
        #endif
        // la version fine et nette, onze lectures, ne se calcule que là où on la verra : ni sous un flou complet, ni sous une plaque, que souvenirs.js redessine par-dessus
        if (k < .996 && c0.a > -500.) { vec2 ab = c0.a < 0. ? vec2(0.) : q * r2 * .0052; vec3 k0 = fine(u); vec4 r = textureLod(tC, u + ab, 0.), b = textureLod(tC, u - ab, 0.); if (min(r.a, b.a) >= 0.) { k0.r += r.r - c0.r; k0.b += b.b - c0.b; } c = inv(max(k0, 0.)); }
        #ifdef FLOU
        c = mix(c, f.rgb, k);
        #endif
        if (uAir > 0. && c0.a >= 0.) { vec4 w = uVers * vec4(u * 2. - 1., 1., 1.); vec3 d = normalize(w.xyz / w.w - uOb); float t = c0.a / max(dot(d, uAv), .2); c += uAir * (uLaC * air(d, t, uLaP, vec3(0., 0., -1.), .30, .80, 2.) + uPhC * air(d, t, uPhP, uPhD, .78, .995, .35)); }
        c += texture(tB, u).rgb * uHalo; if (uSol.z > .01) c += texture(tR, u).rgb * uSol.z * .0095; s = vec4(film(c * uExpo, r2), 1.); }`, { tC: tx(), tF: tx(), tB: tx(), tR: tx(), uAir: { value: 0 }, uOb: v3(), uAv: v3(), uLaP: v3(), uLaC: v3(), uPhP: v3(), uPhD: v3(), uPhC: v3(), uVers: { value: new THREE.Matrix4() }, ...U }, q.flou ? { FLOU: 1 } : {});
  }
  /* chaque passe et la cible où elle se dessine (chauffe.js) */
  recettes() { return [[this.pDemi, this.d], ...(this.q.flou ? [[this.pFlou, this.f], [this.pLis, this.g]] : []), [this.pLisR, this.s2], [this.pRais, this.s1], [this.pBas, this.b[0]], [this.pHaut, this.h[0]], [this.pFin, null]]; }
  taille(w, h) {
    w = Math.max(8, w & ~1); h = Math.max(8, h & ~1); if (this.w === w && this.h2 === h) return; this.w = w; this.h2 = h; this.U.uTaille.value.set(w, h); const a = w >> 1, b = h >> 1; this.p.setSize(w, h); sansProfondeur(this.r, this.p);
    [this.d, this.f, this.g].forEach(t => t.setSize(a, b)); for (let i = 0; i < this.n; i++) { const x = Math.max(2, a >> (i + 1)), y = Math.max(2, b >> (i + 1)); this.b[i].setSize(x, y); this.h[i].setSize(x, y); if (!i) { this.s1.setSize(x, y); this.s2.setSize(x, y); this.pLisR.material.uniforms.uPix.value.set(1 / x, 1 / y); } }
    this.U.uPix.value.set(1 / a, 1 / b); this.U.uRatio.value = w / h; this.U.uR.value = Math.min(this.q.rayon || 13, b * .021); this.U.uPas.value = Math.max(1.1, this.U.uR.value ** 2 / 2 / (this.q.prises || 34));
  }
  _p(m, t) { this.sc.children[0] !== m && (this.sc.clear(), this.sc.add(m)); this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  /* ouv : ouverture relative, 1 = macro prononcée */
  rendre(scene, cam, { foyer, ouv, vers = null }) {
    const r = this.r, U = this.U; U.uFoc.value = foyer; U.uA.value = ouv * this.h2 * .0105;
    r.setRenderTarget(this.p); r.clear(); r.render(scene, cam);
    this.pDemi.material.uniforms.tC.value = this.p.texture; this._p(this.pDemi, this.d); let net = this.d;
    if (this.q.flou) { this.pFlou.material.uniforms.tD.value = this.d.texture; this._p(this.pFlou, this.f); this.pLis.material.uniforms.tF.value = this.f.texture; this._p(this.pLis, this.g); net = this.g; }
    const B = this.pBas.material.uniforms, H = this.pHaut.material.uniforms; let src = net;
    for (let i = 0; i < this.n; i++) { B.tI.value = src.texture; B.uP.value.set(1 / src.width, 1 / src.height); B.uSeuil.value = i ? 0 : .95; this._p(this.pBas, this.b[i]); src = this.b[i]; }
    for (let i = this.n - 2; i >= 0; i--) { H.tI.value = src.texture; H.tB.value = this.b[i].texture; H.uP.value.set(1 / src.width, 1 / src.height); H.uK.value = .92; this._p(this.pHaut, this.h[i]); src = this.h[i]; }
    if (U.uSol.value.z > .01) { this.pRais.material.uniforms.tB.value = src.texture; this._p(this.pRais, this.s1); this.pLisR.material.uniforms.tF.value = this.s1.texture; this._p(this.pLisR, this.s2); }
    const F = this.pFin.material.uniforms; F.tR.value = this.s2.texture; F.tC.value = this.p.texture; F.tF.value = this.g.texture; F.tB.value = src.texture; this.halo = src.texture; this._p(this.pFin, vers); r.setRenderTarget(null);
  }
  jeter() { [this.p, this.d, this.f, this.g, this.s1, this.s2, ...this.b, ...this.h].forEach(t => t.dispose()); [this.pDemi, this.pFlou, this.pLis, this.pLisR, this.pRais, this.pBas, this.pHaut, this.pFin].forEach(p => p.material.dispose()); }
}
