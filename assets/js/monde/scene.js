/* La scène : objets, lumières, ombres, ambiances. Aucune logique de visite ici. */
import * as THREE from '../../lib/three.module.min.js';
import { garnir, matiere, matiereEcran, fond, lueurs, poussiere, trait, profondeur, NOCC } from './matiere.js';
import { Air } from './air.js';

const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };                 // THREE.Color convertit en linéaire
const FONDC = new THREE.Color(), M4 = new THREE.Matrix4(), M4b = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), P3b = new THREE.Vector3(), P3c = new THREE.Vector3(), S3 = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1);
export const copie = o => JSON.parse(JSON.stringify(o));      // structuredClone manque avant Safari 15.4
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

/* réglages de lumière selon l'heure : fenêtre, écran, lampe, pièce, exposition */
export const HEURES = {
  noir:  { F: [.100, .160, .240], E: [.030, .050, .060], L: [0, 0, 0], S: [0, 0, 0], p: 0, i: .16, v: 4.0, X: 2.5, h: .10 },
  ecran: { F: [.020, .036, .052], E: [.050, .200, .190], L: [0, 0, 0], S: [0, 0, 0], p: 0, i: .10, v: 4.2, X: 1.4, h: .10 },
  lampe: { F: [.034, .064, .098], E: [.040, .150, .145], L: [.330, .211, .119], S: [0, 0, 0], p: 1, i: .15, v: 5.2, X: 1.12, h: .085 },
  avant: { F: [.300, .310, .390], E: [.03, .11, .11], L: [0, 0, 0], S: [0, 0, 0], p: 1, i: .42, v: 1.6, X: .92, h: .10, jour: .72 },   // l'heure bleue, juste avant le soleil
  aube:  { F: [.420, .400, .450], E: [.03, .10, .10], L: [0, 0, 0], S: [6.4, 3.5, 1.5], p: 1, i: .80, v: 1.15, X: .80, h: .10, jour: 1 }
};

/* les deux cartes d'ombre, la lampe et les phares */
export const ombres = (ren, U, q) => {
  const [oL, oP] = [0, 1].map(() => { const n = q.carte, c = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), d = c.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; ren.setRenderTarget(c); ren.clear(); return c; });
  ren.setRenderTarget(null); U.tOmbreL.value = oL.depthTexture; U.tOmbreP.value = oP.depthTexture; U.tLoinL.value = oL.texture; U.tLoinP.value = oP.texture; return { oL, oP };
};
/* une matière de chaque, sur un triangle factice au format du monde (calcul.js) : leurs programmes se préparent pendant que le monde arrive (chauffe.js) */
export const recettes = (U, q, image, om) => {
  const g = new THREE.BufferGeometry(), a = (n, T, k) => g.setAttribute(n, new THREE.BufferAttribute(new T(k * 3), k, T !== Float32Array)); a('position', Float32Array, 3); a('normal', Int16Array, 4); a('aC', Uint8Array, 4); a('aL', Uint8Array, 4); a('uv', Uint16Array, 2); g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1));
  const f = m => new THREE.Mesh(g, m), M = [{}, { uv: 1 }, { mobile: 1 }].map(x => f(matiere(U, { taps: q.ombre, ...x }))); return [...M, f(matiereEcran(U, null, [1, 1])), fond(U), lueurs(1).o, poussiere(U, 1), trait([1, 1, 1])].map(o => [o, image.p]).concat([[f(profondeur()), om.oL]]);
};

export class Merry {
  constructor(ren, data, q, U, image, om, at) {
    const { man, I, zones, objets, grain, sondes } = data; this.r = ren; this.at = at; this.q = q; this.I = I; this.U = U; garnir(U, I, grain); this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cam = new THREE.PerspectiveCamera(38, 1.7, .5, 1500); this.cam.up.set(0, 0, 1); this.cam.layers.enable(1);
    this.image = image; this.o = {}; this.leds = {}; this.ec = {}; this.t = 0; this.im = 0;
    const o = { taps: q.ombre }, base = matiere(U, o), feuille = matiere(U, { ...o, uv: 1 }), verre = matiere(U, { ...o, verre: 1 });
    for (const z of zones) { const m = new THREE.Mesh(z.g, z.z === 33 ? verre : z.z === 34 ? feuille : base); m.matrixAutoUpdate = false; if (z.z === 33) m.renderOrder = 5; else if (z.z !== 32) m.layers.enable(2); this.scene.add(m); }
    this.scene.add(fond(U));
    // objets animés : matrice de repos, puis décalage et rotation propres à chacun
    for (const k in objets) {
      const s = objets[k], X = s.X, n = new THREE.Group(); n.matrixAutoUpdate = false; const W = new THREE.Matrix4().set(...X, 0, 0, 0, 1); let mat = base;
      if (s.mob) { mat = s.parent ? this.o[s.parent].mat : matiere(U, { ...o, mobile: 1, alu: k === 'bras0' }); }
      if (k.startsWith('bande')) mat = matiere({ ...U, uDefil: { value: 0 } }, { ...o, uv: 1 });
      const m = new THREE.Mesh(s.g, mat); m.matrixAutoUpdate = false; if (s.mob) { m.layers.set(1); if (!k.startsWith('robot')) m.layers.enable(3); m.layers.enable(4); }
      const it = this.o[k] = { nom: k, n, m, mat, W: W.clone(), base: W.clone(), mob: s.mob, parent: s.parent || null, s }; n.add(m);
      if (s.parent) { const p = this.o[s.parent]; it.base = p.W.clone().invert().multiply(W); p.n.add(n); } else this.scene.add(n);
      n.matrix.copy(it.base); n.matrixWorldNeedsUpdate = true;
    }
    // diodes et repères
    const L = man.vides.filter(v => v.t === 'led'); this.lu = lueurs(L.length + 24); this.scene.add(this.lu.o); this.rep = {};
    L.forEach((v, i) => { const e = { i, p: v.p, lp: v.lp, par: v.parent, r: v.r, c: lin(v.c), e: v.e || 1, v: 0, w: 0 }; (this.leds[v.nom] ||= []).push(e); this.lu.iP.setXYZW(i, ...v.p, v.r); }); this.libre = L.length; man.vides.filter(v => v.t === 'rep').forEach(v => { this.rep[v.nom] = v; });
    this.ledL = Object.values(this.leds).flat(); this.pous = poussiere(U, q.poussiere); this.scene.add(this.pous); this.air = new Air(this.scene, U, this.image, q);
    // puissance locale : une petite carte peinte quand un coin de la table se remet sous tension
    this.pw = 120; this.ph = 56; this.pd = new Float32Array(this.pw * this.ph * 4); this.pt = new THREE.DataTexture(new Uint8Array(this.pw * this.ph * 4), this.pw, this.ph, THREE.RGBAFormat); this.pt.minFilter = this.pt.magFilter = THREE.LinearFilter; this.pt.needsUpdate = true; U.tPuiss.value = this.pt; this.foyers = {};
    // ombres
    Object.assign(this, om); this.cL = new THREE.PerspectiveCamera(20, 1, 8, 130); this.cL.up.set(0, 1, 0); this.cL.layers.set(4); this.cP = new THREE.PerspectiveCamera(84, 1, .25, 95); this.cP.up.set(0, 0, 1); this.cP.layers.set(2); this.cP.layers.enable(3); this.prof = profondeur();
    this.cible = { x: 0, y: 0, z: 1, r: 9 }; this.sondes(sondes); this.h = copie(HEURES.noir); this.appliquer(); this.phare = 0; this.vieux = [[new THREE.Matrix4(), 9], [new THREE.Matrix4(), 9]];
  }
  /* éclairement moyen du sol, calculé d'avance (monde-src/avance.py), pour les objets qui bougent */
  sondes(S) { const e = this.ech = [1.8, 3.4, 6, 3.2, 1.4], n = 10500; this.so = e.map((k, j) => S.subarray(j * n, (j + 1) * n).map(v => v * k)); this.sw = 150; this.sh = 70; this.U.uEch.value.set(...e.slice(0, 4)); this.U.uEchS.value = e[4]; }
  sonde(x, y, out) { const W = this.sw, H = this.sh, i = Math.max(0, Math.min(W - 1.001, (x + 150) / 2 - .5)), j = Math.max(0, Math.min(H - 1.001, (70 - y) / 2 - .5)), a = i | 0, b = j | 0, u = i - a, v = j - b, k = b * W + a, k2 = k + (b < H - 1 ? W : 0), f = s => (s[k] * (1 - u) + s[k + 1] * u) * (1 - v) + (s[k2] * (1 - u) + s[k2 + 1] * u) * v; this.sS = f(this.so[4]); return out.set(f(this.so[0]), f(this.so[1]), f(this.so[2]), f(this.so[3])); }
  puissance(x, y) { const i = Math.max(0, Math.min(this.pw - 1, (x + 150) / 300 * this.pw | 0)), j = Math.max(0, Math.min(this.ph - 1, (y + 70) / 140 * this.ph | 0)), k = (j * this.pw + i) * 4; return [this.pd[k] * 4, this.pd[k + 1] * 4, this.pd[k + 2] * 4]; }
  /* un coin de table s'allume : disque doux de rayon r (cm) */
  foyer(id, x, y, rx, ry, c, v) { this.foyers[id] = { x, y, rx, ry, c: typeof c === 'string' ? lin(c) : c, v }; this.peindre = true; }
  _peint() {
    this.peindre = false; const { pw, ph, pd } = this, px = this.pt.image.data; pd.fill(0);
    for (const k in this.foyers) { const f = this.foyers[k]; if (f.v <= 0) continue; for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) { const x = (i + .5) / pw * 300 - 150, y = (j + .5) / ph * 140 - 70, d = Math.hypot((x - f.x) / f.rx, (y - f.y) / f.ry); if (d > 1.35) continue; const g = Math.min(1, Math.max(0, (1.35 - d) / .75)) ** 1.5 * f.v, q = (j * pw + i) * 4; for (let c = 0; c < 3; c++) pd[q + c] = Math.max(pd[q + c], f.c[c] * g); } }
    for (let i = 0; i < pd.length; i += 4) { for (let c = 0; c < 3; c++) px[i + c] = Math.min(255, pd[i + c] * 255); px[i + 3] = 255; } this.pt.needsUpdate = true;
  }
  led(nom, v, k) { const L = this.leds[nom]; if (!L) return; if (k === undefined) for (const e of L) e.v = v; else if (L[k]) L[k].v = v; }
  teinte(nom, c, k) { const L = this.leds[nom], C = lin(c); (k === undefined ? L : [L[k]]).forEach(e => { e.c = C; }); }
  /* décalage (cm) puis rotation (radians) dans le repère propre de l'objet */
  bouge(nom, dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0) { const o = this.o[nom]; if (!o) return; Q.setFromEuler(E.set(rx, ry, rz)); M4.compose(P3.set(dx, dy, dz), Q, S3); o.n.matrix.multiplyMatrices(o.base, M4); o.n.matrixWorldNeedsUpdate = true; }
  /* pose absolue d'un objet racine */
  pose(nom, x, y, z, rz = 0, rx = 0, ry = 0) { const o = this.o[nom]; Q.setFromEuler(E.set(rx, ry, rz, 'ZXY')); E.order = 'XYZ'; o.n.matrix.compose(P3.set(x, y, z), Q, S3); o.n.matrixWorldNeedsUpdate = true; }
  /* idem, à l'échelle s (un carton qui entre ou sort de la ligne) */
  poseE(nom, x, y, z, rz, s) { const o = this.o[nom]; Q.setFromEuler(E.set(0, 0, rz)); o.n.matrix.compose(P3.set(x, y, z), Q, P3b.set(s, s, s)); o.n.matrixWorldNeedsUpdate = true; }
  poseQ(nom, p, q) { const o = this.o[nom]; o.n.matrix.compose(p, q, S3); o.n.matrixWorldNeedsUpdate = true; }
  ecran(nom, tex, px, force = 1, trame = 1) { const o = this.o['ecran_' + nom]; o.m.material = matiereEcran(this.U, tex, px, force, trame); this.ec[nom] = o.m.material; o.m.onBeforeRender = (r, s, c) => { if (c === this.cam) o.im = this.im; }; return o.m.material; }
  /* un écran hors champ n'a pas besoin d'être redessiné */
  enVue(nom) { return this.im - (this.o['ecran_' + nom].im || 0) < 3; }
  trait(a, b, c, r) { const t = trait(c, r); t.position.set(...a); const d = new THREE.Vector3(...b).sub(t.position), L = d.length(); t.scale.set(L, 1, 1); t.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize()); t.renderOrder = 6; t.visible = false; this.scene.add(t); return t; }
  /* passe doucement d'une heure à l'autre : t de 0 à 1 */
  heure(a, b, t) { const A = typeof a === 'string' ? HEURES[a] : a, B = HEURES[b]; this.h = { F: mix3(A.F, B.F, t), E: mix3(A.E, B.E, t), L: mix3(A.L, B.L, t), S: mix3(A.S, B.S, t), p: mix(A.p, B.p, t), i: mix(A.i, B.i, t), v: mix(A.v, B.v, t), X: mix(A.X, B.X, t), h: mix(A.h, B.h, t), jour: mix(A.jour || 0, B.jour || 0, t) }; this.appliquer(); return this.h; }
  appliquer() { const h = this.h, U = this.U; U.uCF.value.set(...h.F); U.uCE.value.set(...h.E); U.uCL.value.set(...h.L); U.uCS.value.set(...h.S); U.uMode.value = h.S[0] > .001 && h.L[0] < .02 ? 1 : 0; U.uPano.value = h.p; U.uPanoI.value = h.i; U.uVilleI.value = h.v; U.uVille.value = h.jour || 0; this.image.U.uExpo.value = h.X; this.image.U.uHalo.value = h.h * (this.voile ?? 1); this.image.U.uJour.value = h.jour || 0; }
  aube(oui) { this.U.tPanoB.value = oui ? this.I.panoA : this.I.panoL; }
  taille(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.image.taille(w, h); }
  /* robot et compagnie : sonde de lumière, taches d'ombre, phares */
  vivant(dt, rob) {
    this.air.pas(dt, rob, this.cam);
    this.t += dt; const U = this.U, O = U.uOcc.value; U.uTemps.value = this.image.U.uGrain.value = this.t; if (this.peindre) this._peint(); let n = 0;
    for (const k of ['robot', 'sumo_robot', 'drone_corps', 'ballon', 'carton_petit', 'carton_moyen', 'carton_grand', 'piece0', 'piece1', 'piece2', 'bras0']) {
      const o = this.o[k]; if (!o) continue; const e = o.n.matrix.elements, x = e[12], y = e[13], z = e[14], u = o.mat.uniforms; this.sonde(x, y, u.uSonde.value); u.uSondeS.value = this.sS; if (k === 'bras0') { u.uSonde.value.x *= 2.2; u.uSonde.value.w *= 1.15; } const p = this.puissance(x, y); u.uTeinte.value.set(...p); if (k === 'robot' && rob.perche) { const S = U.uCS.value, F = U.uCF.value; u.uSonde.value.set(1, .2, 0, 1); u.uSondeS.value = .09; u.uTeinte.value.set(S.x * .10 + F.x * 1.5, S.y * .10 + F.y * 1.5, S.z * .10 + F.z * 1.5); }      // sur la vergue : la voile et le plafond l'éclairent de partout
      const r = { robot: 1.5, sumo_robot: 4.6, drone_corps: 5.5, ballon: 7.2 }[k]; if (r && n < NOCC - 3) { const c = Math.cos(rob.cap), s = Math.sin(rob.cap); if (k === 'robot') { O[n++].set(x - s * .75, y + c * .75, z + 1.05, 1.3); O[n++].set(x + s * .75, y - c * .75, z + 1.05, 1.3); } else O[n++].set(x, y, z + (k === 'ballon' ? 0 : r * .55), k === 'ballon' ? r : r * .82); }
    }
    // zone couverte par l'ombre nette de la lampe
    const c = this.cible, L = P3b.copy(U.uLampe.value); if (U.uMode.value) L.copy(U.uSoleil.value).multiplyScalar(320).add(P3.set(c.x, c.y, c.z)); const d = P3.set(c.x - L.x, c.y - L.y, c.z - L.z).length(); this.cL.position.copy(L); this.cL.fov = Math.min(80, 2 * Math.atan(c.r / Math.max(6, d)) * 57.3); this.cL.near = Math.max(2, d - c.r * (U.uMode.value ? 3 : 1) - 26); this.cL.far = d + c.r * (U.uMode.value ? 3 : 1) + 8; this.cL.lookAt(c.x, c.y, c.z); this.cL.updateProjectionMatrix(); this.cL.updateMatrixWorld(); U.uMatL.value.multiplyMatrices(this.cL.projectionMatrix, this.cL.matrixWorldInverse);
    const s = -Math.sin(rob.cap), k = Math.cos(rob.cap); U.uPhareP.value.set(rob.x + s * 1.75, rob.y + k * 1.75, rob.z + 1.05); const t = rob.tang - .10; U.uPhareD.value.set(s * Math.cos(t), k * Math.cos(t), Math.sin(t)); if (this.appoint) { U.uPhareP.value.set(...this.appoint[0]); U.uPhareD.value.set(...this.appoint[1]).sub(U.uPhareP.value).normalize(); } const f = this.phare; U.uPhareC.value.set(1.0 * f, .86 * f, .66 * f);
    this.cP.position.copy(U.uPhareP.value); this.cP.lookAt(P3.copy(U.uPhareP.value).add(U.uPhareD.value)); this.cP.updateMatrixWorld(); U.uMatP.value.multiplyMatrices(this.cP.projectionMatrix, this.cP.matrixWorldInverse);
    // taille des sources : l'ampoule et son réflecteur, le soleil (un demi-degré), les phares
    for (const [o, c, R] of [[U.uOmL.value, this.cL, U.uMode.value ? 1.5 : 2.3], [U.uOmP.value, this.cP, .16]]) { const w = 2 * Math.tan(c.fov * Math.PI / 360); o.set(R / w, w, c.near * c.far / (c.far - c.near), 1 / c.far); }
    // diodes : montée et descente douces, comme un vrai filament de phosphore
    const iP = this.lu.iP, iC = this.lu.iC; for (const e of this.ledL) { e.w += (e.v - e.w) * Math.min(1, dt * 26); const i = e.i; if (e.par) { P3.set(...e.lp).applyMatrix4(this.o[e.par].n.matrixWorld); iP.setXYZW(i, P3.x, P3.y, P3.z, e.r); } const g = e.w * e.e; iC.setXYZ(i, e.c[0] * g, e.c[1] * g, e.c[2] * g); } iP.needsUpdate = iC.needsUpdate = true;
  }
  /* faut-il redessiner cette carte d'ombre ? Lumière éteinte : non. Lumière fixe : seuls quelques petits objets bougent, une image sur n suffit. Dès que la lumière bouge : à chaque image, la carte et sa matrice doivent s'accorder */
  _ombre(i, M, on, n) { const v = this.vieux[i]; if (!on) { v[1] = 9; return false; } const b = v[0].elements; if (++v[1] < n && M.elements.every((a, k) => Math.abs(a - b[k]) < 1e-4)) return false; v[1] = 0; v[0].copy(M); return true; }
  rendre(foyer, ouv) {
    this.im++; const r = this.r, sc = this.scene; this.pous.material.uniforms.uCam.value.copy(this.cam.position); this.pous.material.uniforms.uDpr.value = this.image.h2 / 900;
    sc.updateMatrixWorld(); r.getClearColor(FONDC); const fa = r.getClearAlpha(), inv = this.prof.uniforms.uInv; r.setClearColor(0xffffff, 1); sc.overrideMaterial = this.prof; const V = this.U, L = V.uCL.value, lampe = this._ombre(0, V.uMatL.value, L.x + L.y + L.z + V.uMode.value > 0, 2), phares = this._ombre(1, V.uMatP.value, this.phare > 0, 3); for (const [c, o, oui] of [[this.cL, this.oL, lampe], [this.cP, this.oP, phares]]) { if (!oui) continue; inv.value = 1 / c.far; this.prof.uniformsNeedUpdate = true; r.setRenderTarget(o); r.clear(); r.render(sc, c); } sc.overrideMaterial = null; r.setClearColor(FONDC, fa); { const s = this.image.U.uSol.value, j = this.h.jour || 0; P3.copy(this.U.uSoleil.value).multiplyScalar(900).add(this.cam.position); if (this.U.uToileK.value > .5) P3.copy(this.U.uPS.value); this.cam.getWorldDirection(P3b); const f = P3b.dot(P3c.copy(P3).sub(this.cam.position).normalize()) > .2; P3.project(this.cam); s.set(P3.x * .5 + .5, P3.y * .5 + .5, f ? j * (this.rais ?? 1) : 0); } { const F = this.image.pFin.material.uniforms, V = this.U, c = this.cam; F.uLaC.value.copy(V.uCL.value).multiplyScalar(V.uLampeK.value); F.uPhC.value.copy(V.uPhareC.value).multiplyScalar(this.phare > 0 ? 900 : 0); F.uAir.value = V.uMode.value ? 0 : 2.2e-5; F.uOb.value.copy(c.position); c.getWorldDirection(F.uAv.value); F.uLaP.value.copy(V.uLampe.value); F.uPhP.value.copy(V.uPhareP.value); F.uPhD.value.copy(V.uPhareD.value); F.uVers.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); }
    this.image.rendre(sc, this.cam, { foyer, ouv });
  }
  jeter() { this.scene.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose && o.material.dispose(); }); Object.values(this.I).forEach(t => t.dispose && t.dispose()); this.oL.dispose(); this.oP.dispose(); this.image.jeter(); }
}
