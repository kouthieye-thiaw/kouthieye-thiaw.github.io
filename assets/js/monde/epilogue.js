/* L'épilogue, comme la fin d'un épisode : le jour se lève sur un fil tendu au-dessus de la table.
   Vingt feuilles de papier photo y sèchent ; le soleil en révèle dix-neuf, une par projet, au rythme de la musique.
   La vingtième reste blanche. Puis la caméra recule : une voile tombe de la vergue, le vent la gonfle, le soleil la traverse ;
   toutes les autres photos, et les films, viennent s'y poser (voile.js).
   Au pont de la musique, elle s'en approche et passe d'un film à l'autre, un par mesure ; au dernier refrain elle s'éloigne, et l'on remercie.
   Unités : centimètres, secondes. */
import * as THREE from '../../lib/three.module.min.js';
import { PROJETS19, PIECES } from './recit.js';
import { Voile, JOUR, VERGUE } from './voile.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x)), doux = t => { t = borne(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k, vers = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);

/* dans l'ordre du récit, donc dans celui où ils ont été faits (recit.js) */
const TITRES = {
  carte: ['Carte de signalisation', 'BUT 1, 2025', 'carte-1'], auto: ['Armoire électrique', 'BUT 1, 2025', 'auto-1'], fpga: ['Circuit logique sur FPGA', 'BUT 1, 2025', 'fpga.svg'], drone: ['Drone et jumeau numérique', 'BUT 2, 2025', 'drone.svg'], stm32: ['Son sur STM32', 'Novembre 2025', 'stm32-1'],
  rpi: ['Bras sur Raspberry Pi', 'Novembre 2025', 'rpi-1'], sumo: ['Robot sumo', 'BUT 2, 2025', 'sumo-2'], identif: ['Identification d’un moteur', 'Décembre 2025', 'identif-1'], banc: ['Banc de mesure', 'Janvier 2026', 'banc-1'], regul: ['Régulation de vitesse', 'Février 2026', 'regul-3'],
  modulation: ['Modulation d’amplitude', 'Mars 2026', 'mod-1'], radio: ['Antenne HB9CV', 'Mars 2026', 'radio-1'], coffre: ['Coffre-fort', 'Mars 2026', 'coffre-1'], geo: ['Géolocalisation', 'Mars 2026', 'geo-1'], vna: ['Datasheet RF', 'Mars 2026', 'vna-1'],
  exail: ['Stage chez Exail', 'Printemps 2026', 'exail-1'], sql: ['Base Northwind', 'Automne 2026', 'sql.svg'], tri: ['Ligne de tri par poids', 'Automne 2026', 'tri-1'], jrc: ['Module Joueur JRC', 'Automne 2026', 'jrc-1']
};
export const FIL = PROJETS19.map(id => [id, ...TITRES[id]]);
/* la partition des deux musiques : mêmes appuis (secondes). À « large », la voile se déroule ; « films », le pont, un film par mesure ; « retour », le dernier refrain */
export const TEMPS = { fil: 8.1, pas: 2.687, large: 57.3, films: 80.06, retour: 101.55, carte: 112.5, fin: 122 };

const L = 12.8, H = 11.6, MARGE = .62, PAS = 14.6, COL = 10, RANG = [[-14, 67], [-21, 51.5]], ACCROCHE = .55;
const fleche = x => 1.5 * (1 - (x / 80) ** 2);      // le fil ploie un peu sous le papier
const place = k => { const r = k < COL ? 0 : 1, c = r ? 2 * COL - 1 - k : k, x = (c - (COL - 1) / 2) * PAS; return { x, y: RANG[r][0], z: RANG[r][1] - fleche(x), r }; };

const SOMMET = /* glsl */`precision highp float; in vec3 position; in vec3 normal; in vec2 uv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uA, uB, uT, uG; out vec2 vU; out vec3 vP, vN; out float vZ;
void main() { float d = -position.z, k = d / ${H.toFixed(1)}, a = uA * (.35 + .65 * k); vec3 p = vec3(position.x, 0., 0.); float o = sin(position.x * .42 + uT * 1.3 + uG) * .16 * k + sin(k * 5. - uT * 2.1 + uG * 2.) * .10 * k + (position.x / 6.4) * uB * k * 2.2; p.y = position.y - sin(a) * d + o; p.z = -cos(a) * d;
  vec3 n = normalize(vec3(.42 * .16 * k * cos(position.x * .42 + uT * 1.3 + uG) + uB * k * .34, -1., sin(a) * 1.2)); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; vU = uv; vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`;
const TETE = /* glsl */`precision highp float; precision highp sampler2D; uniform vec3 cameraPosition, uCF, uCS, uCL, uSoleil; in vec3 vP, vN; in float vZ; out vec4 sortie; vec3 serre(vec3 c) { c = max(c, 0.); return c / (1. + max(c.r, max(c.g, c.b))); }\n`;
/* papier : la pièce l'éclaire de face, le soleil passe au travers */
const PAPIER = TETE + JOUR + /* glsl */`in vec2 vU; uniform sampler2D tPhoto; uniform float uRev, uVif; void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP), f = texture(tPhoto, vU).rgb, blanc = vec3(.86, .845, .81); f *= f; float l = dot(f, vec3(.2126, .7152, .0722)), k = smoothstep(l * .62, l * .62 + .34, uRev * 1.02); vec3 alb = mix(blanc, f * .94 + .006, k); alb = mix(alb, vec3(dot(alb, vec3(.3, .59, .11))) * vec3(1.04, .99, .90), (1. - smoothstep(.55, 1., uRev)) * k * .8);
  float dos = max(dot(-N, normalize(uPS - vP)), 0.) * vitre(vP), haut = .5 + .5 * N.z, bord = smoothstep(0., .5, min(min(vU.x, 1. - vU.x), min(vU.y, 1. - vU.y)) * 12.);
  vec3 face = uCF * (1.55 + .35 * haut) + uCL * .9 + uCS * (.035 + .035 * uVif), trans = uCS * (.050 + .135 * dos) * (.55 + .45 * (1. - k * .7)) * mix(1.5, 1., bord);
  vec3 c = alb * face + alb * trans * vec3(1.05, .96, .82); vec3 R = reflect(-V, N); float s = pow(max(dot(R, normalize(vec3(-.25, -.62, .74))), 0.), 26.); c += (uCF * .22 + uCS * .012) * s; sortie = vec4(serre(c), vZ); }`;
const BOIS = TETE + /* glsl */`uniform vec3 uTon; void main() { vec3 N = normalize(vN); float s = max(dot(N, uSoleil), 0.); sortie = vec4(serre(uTon * (uCF * (1.1 + .5 * N.z - .3 * N.y) + uCS * (.35 * s + .03) + uCL * .7)), vZ); }`;

const matFeuille = uniforms => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SOMMET, fragmentShader: PAPIER, uniforms, side: THREE.DoubleSide });
const matBois = uniforms => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: `precision highp float; in vec3 position, normal; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP, vN; out float vZ; void main() { vP = position; vN = normal; vec4 v = viewMatrix * vec4(position, 1.); vZ = -v.z; gl_Position = projectionMatrix * v; }`, fragmentShader: BOIS, uniforms });

export class Epilogue {
  /* o : { e scène, hote, son, calme, role(id), sur(quoi), coupe() } */
  constructor(o) {
    Object.assign(this, o); this.t = -1; this.actif = this.pose = this.pret = false; this.k = -1; this.F = []; this.g = null; this.vent = 0; this.film = null; { const U = this.e.U; this.voile = new Voile({ e: this.e, tete: TETE, com: { uCF: U.uCF, uCS: U.uCS, uCL: U.uCL, uSoleil: U.uSoleil, uPS: U.uPS }, calme: this.calme, petit: matchMedia('(pointer: coarse)').matches }); }
    const el = this.el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
    const g = this.gen = el('div', 'm-gen'); g.hidden = true; g.setAttribute('aria-hidden', 'true'); this.gT = el('p', 'm-gen__t'); this.gD = el('p', 'm-gen__d'); this.gR = el('p', 'm-gen__r'); g.append(this.gD, this.gT, this.gR); this.fond = el('div', 'm-gen-fond');
    const f = this.car = el('section', 'm-fin'); f.hidden = true; f.setAttribute('aria-label', 'Fin de la visite'); this.pas = el('button', 'm-passer', 'Passer le générique'); this.pas.type = 'button'; this.pas.hidden = true; this.pas.addEventListener('click', () => this.sauter()); this.hote.append(this.fond, g, f, this.pas);
  }

  /* ---------- le fil, les pinces, les feuilles ---------- */
  monter() {
    if (this.g) return; const U = this.e.U, com = { uCF: U.uCF, uCS: U.uCS, uCL: U.uCL, uSoleil: U.uSoleil, uPS: U.uPS }, G = this.g = new THREE.Group();
    // une feuille : pendue par le bord haut, tournée vers la pièce (−y)
    const pl = new THREE.PlaneGeometry(L, H, 10, 10); pl.rotateX(Math.PI / 2); pl.translate(0, 0, -H / 2); const vide = this._toile();
    for (let k = 0; k < FIL.length + 1; k++) { const p = place(k), u = { ...com, uA: { value: 0 }, uB: { value: 0 }, uT: { value: 0 }, uG: { value: k * 1.7 }, tPhoto: { value: vide }, uRev: { value: 0 }, uVif: { value: 0 } }, m = new THREE.Mesh(pl, matFeuille(u)); m.position.set(p.x, p.y, p.z - ACCROCHE); m.frustumCulled = false; G.add(m); this.F.push({ ...p, m, u, a: 0, v: 0, b: 0, vb: 0, rev: 0, but: 0, vif: 0, id: k < FIL.length ? FIL[k][0] : 'libre' }); }
    const T = [], N = [], I = [], pose = (g, x, y, z) => { g.translate(x, y, z); const n = T.length / 3; T.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); I.push(...Array.from(g.index.array, i => i + n)); };
    const maille = ton => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I.slice()); T.length = N.length = I.length = 0; const m = new THREE.Mesh(g, matBois({ ...com, uTon: { value: new THREE.Vector3(...ton) } })); m.frustumCulled = false; G.add(m); };
    for (const f of this.F) for (const s of [-1, 1]) for (const c of [-1, 1]) pose(new THREE.BoxGeometry(.52, .34, 1.7), f.x + s * L * .33, f.y + c * .24, f.z - .35); maille([.62, .43, .25]);
    for (const [y, z] of RANG) { const C = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => { const x = -160 + i * 16; return new THREE.Vector3(x, y, z - (Math.abs(x) > 80 ? .5 : 1) * fleche(x)); })); pose(new THREE.TubeGeometry(C, 80, .075, 5), 0, 0, 0); } maille([.05, .045, .04]);
    this.e.scene.add(G);
  }
  _toile(img) {
    const q = 60, W = L * q, h = H * q, c = document.createElement('canvas'); c.width = W; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#f1efe9'; x.fillRect(0, 0, W, h);
    if (img) { const X = MARGE * q, w = W - 2 * X, v = h - 2 * X, iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(w / iw, v / ih); x.save(); x.beginPath(); x.rect(X, X, w, v); x.clip(); x.drawImage(img, X + (w - iw * s) / 2, X + (v - ih * s) * .42, iw * s, ih * s); x.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t;
  }
  /* les photos arrivent une à une, hors du chemin de l'image en cours */
  charger() {
    return this.film ||= (async () => {
      this.monter(); const base = new URL('../../img/', import.meta.url).href;
      const prend = async k => { const n = FIL[k][3], i = new Image(); i.decoding = 'async'; i.src = base + (/\./.test(n) ? n : n + '-sm.webp'); await i.decode(); await new Promise(r => setTimeout(r, 16)); const t = await this.e.at.poser(this._toile(i)); this.F[k].u.tPhoto.value = t; this.F[k].la = true; };
      const file = FIL.map((_, k) => k), un = async () => { while (file.length) await prend(file.shift()).catch(() => {}); }; await Promise.all([un(), un(), un()]); this.pret = true; await this.voile.charger();
    })();
  }

  /* bien avant la fin : la voile est cousue, ses programmes et ceux du fil sont prêts. Sinon le générique s'ouvre sur une image figée. quand : voir Atelier.preparer */
  async preparer(quand) {
    await this.voile.charger(); const p = this.e.image.p, g = new THREE.PlaneGeometry(1, 1), v = this.voile.g; await this.e.at.preparer([...(v ? v.children : []), new THREE.Mesh(g, matFeuille({})), new THREE.Mesh(g, matBois({}))].map(o => [o, p]), undefined, quand);
  }

  /* ---------- le déroulé ---------- */
  commencer(t0 = 0) { this.monter(); this.charger(); this.voile.ranger(); this.actif = this.pose = true; this.fini = this.large = this.carte = false; this.t = t0; this.k = -1; this.q = null; this.films = null; this.voile.gros(-1); this.F.forEach(f => { f.rev = f.but = 0; }); this.pas.hidden = false; this.gT.textContent = ''; this.gen.hidden = false; this.gen.classList.remove('est-la'); this.fond.classList.remove('est-la'); }
  /* une fois : on va à la voile ; deux fois : au mot de la fin */
  sauter() { if (!this.actif || this.t >= TEMPS.carte - 1) return; const a = this.t < TEMPS.large ? TEMPS.large : TEMPS.carte - .6; if (a > TEMPS.large) this.pas.hidden = true; this._texte(null); this.coupe(() => { this.son.finA(a); this.t = a; this.F.forEach((f, k) => { if (k < 19) f.but = f.rev = 1; }); this.k = 18; if (a > TEMPS.large) { this.large = true; this.voile.hisser(true); this.sur('large'); } }); }
  /* les photos déjà développées, quand on revient de jour */
  montrer() { this.monter(); this.pose = true; this.charger(); this.voile.hisser(true); this.F.forEach((f, k) => { if (k < 19) f.but = 1; }); }
  finir() { this.actif = false; this.voile.vise = -1; this.fond.classList.remove('est-la'); this.pas.hidden = true; this.gen.classList.remove('est-la'); setTimeout(() => { if (!this.actif) this.gen.hidden = true; }, 500); }
  _titre(k) { if (k === null) return this._texte(null); const [id, t, d] = FIL[k]; this._texte(d, t, this.role(id)); }
  _texte(d, t, r = '') { const g = this.gen; g.classList.remove('est-la'); clearTimeout(this.tt); this.fond.classList.toggle('est-la', d !== null); if (d === null) return; this.tt = setTimeout(() => { this.gD.textContent = d; this.gT.textContent = t; this.gR.textContent = r; g.classList.toggle('m-gen--long', t.length > 34); g.classList.add('est-la'); }, this.gT.textContent ? 300 : 0); }
  /* ce qu'on lit pendant le pont et le dernier refrain : le nom de chaque film, puis les remerciements. Les noms viennent des fiches du site */
  _pont(i) { const M = this.voile.M, V = this.films ||= M.map((m, k) => (m.v ? k : -1)).filter(k => k >= 0), m = M[V[i]]; if (!m) return; this.voile.gros(V[i], V[i + 1]); this._texte('En film', m.nom, m.cap.length < 70 ? m.cap : m.cap.split(/[.;] /)[0].replace(/, (?=[^,]*,[^,]*,).*$/, '')); }
  _merci(i) {
    const M = this.voile.M, N = [...new Set((window.PROJECTS || []).map(p => (/Binôme avec (.+)/.exec(p.role || '') || [])[1]).filter(Boolean))], A = N.filter(n => !N.some(m => m !== n && m.startsWith(n + ' '))), musique = this.titre ? this.titre() : null;
    const L = [A.length && ['Avec', A.join(', '), 'en binôme, et toutes les équipes des autres projets'], ['À bord', `${M.length} photos et films, ${PIECES.length} documents`, 'de quoi vérifier ce que dit le récit'], ['Musique', musique || 'Valse pour dix-neuf notes', musique ? '' : 'une note par projet. Narration : voix de synthèse']].filter(Boolean); if (L[i]) this._texte(...L[i]);
  }

  /* t : l'heure de la musique si elle joue, sinon la sienne */
  maj(dt, T) {
    if (!this.pose) return; if (this.actif) {
      const a = this.son.heureFin(); this.t = a === null ? this.t + dt : a; const t = this.t, k = Math.floor((t - TEMPS.fil) / TEMPS.pas + .22);
      if (t < TEMPS.large - .4 && k >= 0 && k !== this.k && k < 19) { this.k = k; this._titre(k); for (let i = 0; i <= k; i++) this.F[i].but = 1; for (const [i, v] of [[k + 1, .56], [k + 2, .3]]) if (i < 19) this.F[i].but = Math.max(this.F[i].but, v); const f = this.F[k]; f.v += .35; f.vb += (k % 2 ? 1 : -1) * .25; }
      if (t > TEMPS.large - .5 && !this.large) { this.large = true; this._texte(null); for (let i = 0; i < 19; i++) this.F[i].but = 1; this.vent = 1; this.voile.hisser(); this.sur('large'); }
      // le pont, puis les remerciements
      const q = t < TEMPS.films - .5 || t > TEMPS.carte - .5 ? -1 : t < TEMPS.retour - .3 ? Math.min(7, Math.floor((t - TEMPS.films) / TEMPS.pas + .2)) : 10 + Math.floor((t - TEMPS.retour - 1.2) / 3.1); if (this.large && !this.calme && q !== this.q) { this.q = q; if (q >= 0 && q < 8) this._pont(q); else if (q >= 10) { this.voile.gros(-1); this._merci(q - 10); } else if (q < 0 || q === 9) this._texte(null); }
      if (t > TEMPS.carte && !this.carte) { this.carte = true; this.pas.hidden = true; this._texte(null); this.sur('carte'); } if (t > TEMPS.fin && !this.fini) { this.fini = true; this.sur('fin'); }
    }
    this.e.rais = vers(this.e.rais ?? 1, this.actif && this.large ? .12 : 1, 1.2, dt); this.e.voile = vers(this.e.voile ?? 1, this.actif && this.large ? .5 : 1, 1.2, dt); this.e.image.U.uHalo.value = this.e.h.h * this.e.voile; { const K = this.e.U.uToileK; K.value = this.actif ? Math.min(1, K.value + dt / 7) : Math.max(0, K.value - dt / 3); } this.voile.amarre = !this.actif; this.voile.maj(dt, T); if (this.voile.rob) { const r = this.vigie(); this.voile.rob.value.set(r.x, r.perche ? 1 : 0); } this.vent = Math.max(0, this.vent - dt * .28); const front = (1.1 - this.vent) * 1.5;
    this.F.forEach((f, k) => {
      const c = (f.x + 80) / 160, g = this.vent > 0 ? Math.exp(-(((front - c) / .22) ** 2)) * 1.15 : 0, w = (Math.sin(T * .7 + k * 1.9) + Math.sin(T * 1.13 + k * .8) * .6) * .05, u = f.u; f.v += (-(f.a + w) * 11 - f.v * 1.35 - g * 9) * dt; f.a += f.v * dt; f.vb += (-f.b * 9 - f.vb * 1.2 + Math.sin(T * .9 + k) * .03) * dt; f.b += f.vb * dt;
      if (f.but > f.rev && f.la) f.rev = Math.min(f.but, f.rev + dt / (this.calme ? .3 : 1.5)); f.vif = vers(f.vif, this.actif && k === this.k && !this.large ? 1 : k === 19 && this.carte ? 2 + .5 * Math.sin(T * 1.6) : 0, k === 19 ? 1.2 : 3, dt);      // à la fin, la feuille blanche prend la lumière
      u.uA.value = f.a; u.uB.value = f.b; u.uT.value = T; u.uRev.value = f.rev; u.uVif.value = f.vif;
    });
  }

  /* ---------- la caméra du générique ---------- */
  vue(W, Hh, T) {
    const t = this.t, por = W < Hh * .9, u = borne((t - TEMPS.fil) / TEMPS.pas - .2, -1.7, 18.4), i = Math.floor(u), r = u - i, s = i + r - .142 * Math.sin(r * Math.PI * 2), P = k => { if (k < 0) { const a = this.F[0]; return [a.x + k * PAS * 1.05, a.y, a.z + k * 9]; } const f = this.F[Math.min(19, k)]; return [f.x, f.y, f.z]; };
    const large = () => { const tour = t < TEMPS.films ? 0 : -.46 * (1 - doux((t - TEMPS.retour - .5) / 13)), calme = this.calme, pan = por && !calme ? Math.sin((t - TEMPS.large) * .16) * 46 : 0, c = calme ? (t > TEMPS.carte - .1 ? 1 : 0) : doux((t - TEMPS.carte + 2.5) / 6), av = Math.sin(Math.min(1, (t - TEMPS.large) / 26) * 1.57) * 10, a = { p: [(por ? 50 : 82) + pan - av - (this.calme ? 0 : Math.sin((t - TEMPS.carte) * .09) * 14 * c), (por ? (calme ? -335 : -215) : -272) + av - (por ? 0 : c * 72), 116], t: [2 + pan, 22, 91 - (por ? 0 : c * 23.5)], fov: por ? 47 : 2 * Math.atan(Math.max(90, 114 * Hh / W) / 294) * 57.2958, ouv: .05 }; if (tour) { const x = a.p[0] - a.t[0], y = a.p[1] - a.t[1], C = Math.cos(tour), S = Math.sin(tour); a.p = [a.t[0] + x * C - y * S, a.t[1] + x * S + y * C, a.p[2] - 26 * Math.sin(-tour)]; }
      // sur un téléphone, les liens prennent le bas de l'écran : on finit sur la feuille blanche, en haut, au bout du fil
      if (c && (por || Hh < 521)) { const b = this.F[19], [X, D, Z] = por ? [8, 118, 40] : [31, 93, 27.6], m = (g, h) => g.map((v, q) => mix(v, h[q], c)); a.p = m(a.p, [b.x + X + 26 + (calme ? 0 : Math.sin((t - TEMPS.carte) * .11) * 7), b.y - D, b.z + 6]); a.t = m(a.t, [b.x + X, b.y, b.z - Z]); a.ouv = mix(a.ouv, .16, c); } return a; };
    // le pont : on longe la voile d'un film à l'autre, en ralentissant sur chacun
    if (!this.calme && t > TEMPS.films - 4.2 && t < TEMPS.retour + 11 && this.voile.g) {
      const V = this.films ||= this.voile.M.map((m, k) => (m.v ? k : -1)).filter(k => k >= 0), u = borne((t - TEMPS.films) / TEMPS.pas - .12, 0, V.length - 1), i = Math.min(V.length - 2, Math.floor(u)), r = u - i, e = r - .15 * Math.sin(r * Math.PI * 2), Q = j => this.voile.centre(V[borne(j, 0, V.length - 1)]), A = Q(i - 1), B = Q(i), C = Q(i + 1), D = Q(i + 2), cr = n => .5 * (2 * B[n] + (C[n] - A[n]) * e + (2 * A[n] - 5 * B[n] + 4 * C[n] - D[n]) * e * e + (3 * B[n] - A[n] - 3 * C[n] + D[n]) * e * e * e), c = [0, 1, 2].map(cr), n = [3, 4, 5].map(cr);
      const loin = Math.hypot(C[0] - B[0], C[2] - B[2]), haut = Math.min(20, loin * .32) * Math.sin(r * Math.PI) ** 2, d = (por ? 27 : 21) + haut, dec = por ? 0 : 5.4, X = c[0] - dec, Z = c[2] - (por ? 3.4 : .4), P2 = { p: [X + n[0] * d * .8 - 2.6, c[1] - d, Z + n[2] * d * .45 + Math.sin(T * .5) * .2 - 1], t: [X, c[1], Z], fov: por ? 46 : 39, ouv: .5 }, G = large(), z = (g, h, m) => g.map((v, q) => mix(v, h[q], m)), entre = (A, B, m) => ({ p: z(A.p, B.p, m), t: z(A.t, B.t, m), fov: mix(A.fov, B.fov, m), ouv: mix(A.ouv, B.ouv, m) });
      if (t < TEMPS.retour - .6) return entre(G, P2, doux((t - TEMPS.films + 4.2) / 4.4));
      // au retour, la caméra monte jusqu'à la vigie : le robot, sur la vergue ; puis elle recule jusqu'à voir tout le navire
      const X3 = VERGUE.vigie, Z3 = VERGUE.z(X3) + 1.1, u3 = borne((t - TEMPS.retour) / 5, 0, 1), P3 = { p: [X3 + (por ? 1 : 3) + u3 * 3, VERGUE.y - 27 - u3 * 2, Z3 + 2.6], t: [X3 - (por ? 0 : 5.2), VERGUE.y, Z3 - 1.4], fov: por ? 40 : 34, ouv: .5 }; return entre(entre(P2, P3, doux((t - TEMPS.retour + .6) / 3.4)), G, doux((t - TEMPS.retour - 3.6) / 7));
    }
    if (this.calme || t >= TEMPS.large + 7) return large();
    const k = Math.floor(s), q = s - k, A = P(k - 1), B = P(k), C = P(k + 1), D = P(k + 2), c = [0, 1, 2].map(n => .5 * (2 * B[n] + (C[n] - A[n]) * q + (2 * A[n] - 5 * B[n] + 4 * C[n] - D[n]) * q * q + (3 * B[n] - A[n] - 3 * C[n] + D[n]) * q * q * q));
    const sens = 1 - 2 * doux((s - 8.7) / 1.6), tour = Math.exp(-(((s - 9.5) / .55) ** 2)), d = (por ? 30 : 25.5) + tour * 9, h = H * .52, dec = por ? 0 : 6.2;
    const pres = { p: [c[0] - sens * 5.2 - dec, c[1] - d, c[2] - h - 1.6 + Math.sin(T * .5) * .25], t: [c[0] + sens * .9 - dec, c[1], c[2] - h + (por ? -3.4 : .2)], fov: por ? 46 : 39, ouv: .62 }; if (t < TEMPS.large - .1) return pres;
    const G = large(), m = doux((t - TEMPS.large + .1) / 6.6), z = (a, b) => a.map((v, n) => mix(v, b[n], m)); return { p: z(pres.p, G.p), t: z(pres.t, G.t), fov: mix(pres.fov, G.fov, m), ouv: mix(pres.ouv, G.ouv, m) };
  }
  /* la feuille sous le pointeur : une photo de la voile, ou l'un des dix-neuf dossiers du fil */
  touche(O, V) { if (!this.pose) return null; const f = this._fil(O, V); if (f) { this.voile.vise = -1; return f; } const k = this.voile.touche(O, V); this.voile.vise = k === null ? -1 : k; if (k === null) return null; const m = this.voile.M[k]; return { media: k, nom: m.cap ? `${m.nom} : ${m.cap}` : m.nom }; }
  _fil(O, V) { let m = null, b = 1e9; for (const f of this.F) { const t = (f.y - O.y) / V.y; if (t < 1 || t > b) continue; const x = O.x + V.x * t - f.x, z = O.z + V.z * t - f.z + ACCROCHE; if (Math.abs(x) < L / 2 && z < 0 && z > -H) { b = t; m = f; } } return m && { id: m.id, nom: m.id === 'libre' ? 'le vingtième projet' : FIL.find(f => f[0] === m.id)[1], d: b }; }

  /* ---------- le mot de la fin : les liens, repris de la section contact de la page ---------- */
  carteFin({ rester, revoir, lire, mur, pieces, local, autres }) {
    const f = this.car, el = this.el, page = s => document.querySelector('#contact ' + s), n = el('nav', 'm-fin__n'), s = el('div', 'm-fin__s'); n.setAttribute('aria-label', 'Me joindre');
    const lien = (haut, src, bas, neuf) => { const href = typeof src === 'string' ? src : src && src.getAttribute('href'); if (!href) return; const a = el('a', 'm-fin__a' + (n.children.length ? '' : ' m-fin__a--feu')); a.href = href; if (neuf) { a.target = '_blank'; a.rel = 'noopener'; } a.append(el('span', 'm-fin__h', haut), el('span', 'm-fin__b', bas || href.replace(/^mailto:/, ''))); n.append(a); };
    const but = (t, fn) => { const b = el('button', 'm-lien', t); b.type = 'button'; b.addEventListener('click', fn); s.append(b); return b; };
    lien('M’écrire', page('a[href^="mailto:"]')); lien('LinkedIn', page('a[href*="linkedin.com"]'), 'in/kouthieye-thiaw', 1); const tel = page('a[href^="tel:"]'); lien('Téléphone', tel, tel && tel.textContent.trim()); lien('CV', 'cv.html', 'une page', 1);
    if (autres) but(`Écouter les ${autres.n} autres projets`, autres.va);      // la visite courte n'en a raconté qu'une partie
    but(`Voir les ${this.voile.M.length || 132} photos et films`, mur); but('Rester à bord', rester); but('Revoir le générique', revoir); but('Lire le site', lire); if (local) { const b = but(local.dit(), () => { local.change(); b.textContent = local.dit(); }); }
    const g = el('div', 'm-fin__g'); g.append(el('h2', 'm-fin__t', 'Kouthieye Thiaw'), el('p', 'm-fin__l', 'Dix-neuf projets sur le fil, et une place pour le vôtre. ' + pieces)); f.replaceChildren(g, n, s); f.hidden = false; f.tabIndex = -1; requestAnimationFrame(() => requestAnimationFrame(() => { f.classList.add('est-la'); this.hote.classList.add('m-finale'); this.hote.style.setProperty('--fin', f.offsetHeight - 70 + 'px'); f.focus({ preventScroll: true }); }));
  }
  rangerCarte() { const f = this.car; this.hote.classList.remove('m-finale'); this.hote.style.removeProperty('--fin'); f.classList.remove('est-la'); setTimeout(() => { if (!f.classList.contains('est-la')) f.hidden = true; }, 500); }
}
