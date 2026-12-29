/* =========================================================
   Boîte à pièces du labo 3D (three.js r160).
   Tout est modélisé par le code : matières, composants, instruments,
   mécanique. Convention : la base de chaque objet est à y = 0.
   Un objet qui bouge porte sa fonction dans userData.tick(t, p, dt).
   ========================================================= */
import * as THREE from '../../lib/three.module.min.js';
import { RoundedBoxGeometry } from '../../lib/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../../lib/addons/utils/BufferGeometryUtils.js';
export { THREE, mergeGeometries };

export const C = {
  ink: '#001011', graph: '#203031', smoke: '#3b4a4a', bone: '#fcfbf8', shell: '#e6e3da', ash: '#cfccc2',
  mist: '#aeb4b1', ember: '#fd5321', gold: '#dcb76c', copper: '#c4763f', screen: '#03191b'
};
export const MONO = '"Geist Mono", ui-monospace, monospace';
export const SANS = 'Geist, system-ui, sans-serif';
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (p, a, b) => clamp((p - a) / (b - a));
export const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const eOut = t => 1 - Math.pow(1 - t, 3);
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const PI = Math.PI, TAU = Math.PI * 2;
export const rng = seed => { const n = () => (seed = (seed * 16807) % 2147483647) / 2147483647; n(); n(); n(); return n; };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- matières (partagées : un seul programme GPU par famille) ---------- */
const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: metalness > 0.5 ? 1 : 0.5, ...extra });
// verre : transparent de face, dense sur les bords, pour rester lisible sur un fond clair
const rim = (m, a, b) => {
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `diffuseColor.a *= mix(${a.toFixed(2)}, ${b.toFixed(2)}, pow(1. - abs(dot(normalize(vViewPosition), normal)), 1.8));\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'rim' + a + b;
  return m;
};
export const M = {
  ink: std('#0c1718', 0.5, 0.05),
  graph: std('#1c292a', 0.55, 0.05),
  smoke: std('#56625f', 0.6),
  shell: std(C.shell, 0.55),
  ash: std(C.ash, 0.62),
  white: std('#f4f2ec', 0.5),
  rubber: std('#0c1314', 0.88),
  steel: std('#c8cccb', 0.3, 1),
  iron: std('#6d7573', 0.42, 1),
  gold: std(C.gold, 0.3, 1),
  copper: std(C.copper, 0.32, 1),
  ember: std('#f03a07', 0.5, 0, { envMapIntensity: 0.32 }),
  card: std('#c9a67c', 0.85),
  wood: std('#d8c7a8', 0.75),
  fr4: std('#b3a16c', 0.8),
  mask: std('#13211f', 0.42, 0.05),
  glow: new THREE.MeshBasicMaterial({ color: C.ember, toneMapped: false }),
  glowBone: new THREE.MeshBasicMaterial({ color: C.bone, toneMapped: false }),
  off: std('#4a2a20', 0.5)
};

/* ---------- géométrie ---------- */
const cache = new Map();
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
export const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = !mat.transparent; m.receiveShadow = true;
  return m;
};
export const group = (...kids) => { const g = new THREE.Group(); kids.flat().forEach(k => k && g.add(k)); return g; };
/** boîte arrondie, posée sur sa base */
export const box = (w, h, d, mat = M.shell, r = 0.12) => {
  const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  return mesh(memo(`b${w}|${h}|${d}|${rr}`, () => new RoundedBoxGeometry(w, h, d, 3, rr).translate(0, h / 2, 0)), mat);
};
/** cylindre posé sur sa base ; axis 'x' ou 'z' pour le coucher (centré) */
export const cyl = (r, h, mat = M.steel, { r2 = r, seg: s = 40, axis = 'y', open = false } = {}) =>
  mesh(memo(`c${r}|${r2}|${h}|${s}|${axis}|${open}`, () => {
    const g = new THREE.CylinderGeometry(r2, r, h, s, 1, open);
    if (axis === 'x') g.rotateZ(PI / 2); else if (axis === 'z') g.rotateX(PI / 2); else g.translate(0, h / 2, 0);
    return g;
  }), mat);
export const lathe = (pts, mat = M.steel, s = 48) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s), mat);
export const sphere = (r, mat, s = 32) => mesh(memo(`s${r}|${s}`, () => new THREE.SphereGeometry(r, s, s / 2)), mat);
export const torus = (r, t, mat, arc = TAU, s = 48) => mesh(memo(`t${r}|${t}|${arc}|${s}`, () => new THREE.TorusGeometry(r, t, 12, s, arc)), mat);
export const tube = (pts, r, mat, s = 64) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, 'catmullrom', 0.35), s, r, 8), mat);
/** copies multiples d'une même pièce en un seul appel de dessin */
export const many = (geo, mat, list) => {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]); o.rotation.set(p[4] || 0, p[3] || 0, p[5] || 0); o.scale.setScalar(p[6] || 1);
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = true; m.receiveShadow = true;
  return m;
};
export const plate = (w, d, r, h, mat) => mesh(memo(`p${w}|${d}|${r}|${h}`, () => {
  const s = new THREE.Shape(), x = w / 2, y = d / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5);
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(-PI / 2);
}), mat);

/* ---------- textures dessinées ---------- */
export const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
/** texte imprimé ; h = hauteur de ligne en unités. Posé face à +z (flat: couché sur le sol, face à +y) */
export const label = (text, h = 0.4, { color = C.ink, weight = 500, font = MONO, flat = false, align = 'center', opacity = 1 } = {}) => {
  const px = 64, probe = document.createElement('canvas').getContext('2d');
  probe.font = `${weight} ${px}px ${font}`;
  const w = Math.ceil(probe.measureText(text).width) + 12;
  const tex = canvasTex(w, 84, x => { x.font = `${weight} ${px}px ${font}`; x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(text, 6, 44); });
  const W = h * w / 84;
  const geo = new THREE.PlaneGeometry(W, h);
  if (align !== 'center') geo.translate(align === 'left' ? W / 2 : -W / 2, 0, 0);
  if (flat) geo.rotateX(-PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.renderOrder = 2;
  return m;
};
/** écran animé : draw(ctx, w, h, t) redessiné à `fps` images par seconde */
export const screen = (w, h, draw, { px = 384, fps = 24, bg = C.screen } = {}) => {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  let last = -1;
  const paint = (t, p) => { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); draw(x, c.width, c.height, t, p); tex.needsUpdate = true; };
  paint(0, 0);
  m.userData.tick = (t, p) => { if (t - last > 1 / fps || t < last) { last = t; paint(t, p); } };
  return m;
};
/* tracés d'écran réutilisés */
export const grid2d = (x, w, h, nx = 10, ny = 8, a = 0.14) => {
  x.strokeStyle = `rgba(252,251,248,${a})`; x.lineWidth = 1; x.beginPath();
  for (let i = 1; i < nx; i++) { x.moveTo(i * w / nx, 0); x.lineTo(i * w / nx, h); }
  for (let i = 1; i < ny; i++) { x.moveTo(0, i * h / ny); x.lineTo(w, i * h / ny); }
  x.stroke();
};
export const curve2d = (x, w, f, color = C.ember, lw = 3, n = 160, k = 1) => {
  x.beginPath(); x.lineJoin = 'round';
  for (let i = 0; i <= n * k; i++) { const y = f(i / n); i ? x.lineTo(i / n * w, y) : x.moveTo(0, y); }
  x.strokeStyle = color; x.lineWidth = lw; x.stroke();
};
export const text2d = (x, s, px, py, size = 18, color = 'rgba(252,251,248,.8)', align = 'left') => {
  x.font = `500 ${size}px ${MONO}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, px, py); x.textAlign = 'left';
};

/* ---------- lumière et ondes ---------- */
const haloTex = memo('halo', () => canvasTex(128, 128, (x, w) => {
  const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.25, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, w);
}));
export const halo = (size = 2, color = C.ember) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.setScalar(size);
  return s;
};
/** LED : userData.set(0…1) */
export const led = (r = 0.16, color = C.ember, haloSize = r * 9) => {
  const on = new THREE.Color(color), off = on.clone().multiplyScalar(0.18).lerp(new THREE.Color('#5b5f5c'), 0.4);
  const mat = new THREE.MeshStandardMaterial({ color: off, emissive: on, emissiveIntensity: 0, roughness: 0.25 });
  const dome = mesh(memo(`led${r}`, () => mergeGeometries([new THREE.CylinderGeometry(r, r, r * 1.3, 24).translate(0, r * 0.65, 0), new THREE.SphereGeometry(r, 24, 12, 0, TAU, 0, PI / 2).translate(0, r * 1.3, 0)])), mat);
  const h = halo(haloSize, color); h.position.y = r * 1.4;
  const g = group(dome, cyl(r * 1.22, r * 0.3, M.ash), h);
  g.userData.set = v => { mat.emissiveIntensity = v * 1.25; mat.color.lerpColors(off, on, v); h.material.opacity = v * 0.7; h.visible = v > 0.01; };
  g.userData.set(0);
  return g;
};
/** ondes radio : arcs qui s'éloignent dans le plan de l'écran local (axe +z), ouverture en radians */
export const waves = ({ n = 4, r0 = 0.6, r1 = 6, open = 1.5, speed = 0.45, color = C.ember, width = 0.07 } = {}) => {
  const g = new THREE.Group(), list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(1 - width / 2, 1, 64, 1, -open / 2, open), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    g.add(m); list.push(m);
  }
  g.userData.level = 1;
  g.userData.tick = t => list.forEach((m, i) => {
    const k = (t * speed + i / n) % 1, r = lerp(r0, r1, k);
    m.scale.setScalar(r); m.material.opacity = Math.sin(k * PI) * 0.85 * g.userData.level;
  });
  return g;
};
/** câble gainé ; userData.pulse(0…1) place l'impulsion ember qui le parcourt */
export const cable = (pts, r = 0.11, { color = '#101b1c', k = 26, seg: s = 120 } = {}) => {
  const mat = std(color, 0.6), u = { uP: { value: -1 }, uK: { value: k } };
  mat.defines = { USE_UV: '' };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = 'uniform float uP;\nuniform float uK;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n float gl = exp(-pow((vUv.x - uP) * uK, 2.0)); totalEmissiveRadiance += vec3(1.9, .36, .08) * gl; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.98,.32,.13), gl);');
  };
  mat.customProgramCacheKey = () => 'cable';
  const curve = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, 'catmullrom', 0.4);
  const m = mesh(new THREE.TubeGeometry(curve, s, r, 10), mat);
  m.userData.pulse = v => { u.uP.value = v; };
  m.userData.curve = curve;
  return m;
};

/* ---------- composants ---------- */
const gull = memo('gull', () => mergeGeometries([
  new THREE.BoxGeometry(0.34, 0.05, 0.13).translate(0.12, 0.3, 0),
  new THREE.BoxGeometry(0.05, 0.3, 0.13).translate(0.27, 0.17, 0),
  new THREE.BoxGeometry(0.26, 0.05, 0.13).translate(0.38, 0.03, 0)
]));
/** circuit intégré : n broches par côté, quad = 4 côtés */
export const chip = (w, d, n, text = '', { quad = false, h = 0.42, pitch, mat = M.ink, ts } = {}) => {
  const g = new THREE.Group(), list = [], pz = pitch || (d * 0.86) / n, px = pitch || (w * 0.86) / n;
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * pz;
    list.push([w / 2 - 0.02, 0, z, 0], [-w / 2 + 0.02, 0, z, PI]);
    if (quad) { const x = (i - (n - 1) / 2) * px; list.push([x, 0, d / 2 - 0.02, -PI / 2], [x, 0, -d / 2 + 0.02, PI / 2]); }
  }
  g.add(many(gull, M.steel, list));
  const b = box(w, h, d, mat, 0.05); b.position.y = 0.1; g.add(b);
  const dot = cyl(Math.min(w, d) * 0.05, 0.012, M.smoke, { seg: 20 }); dot.position.set(-w / 2 + w * 0.13, h + 0.1, -d / 2 + d * 0.13); g.add(dot);
  String(text).split('\n').forEach((s, i, a) => {
    if (!s) return;
    const l = label(s, ts || Math.min(w, d) * (i ? 0.13 : 0.19), { color: '#cfd4d1', flat: true, weight: i ? 400 : 500 });
    l.position.set(0, h + 0.115, (i - (a.length - 1) / 2) * Math.min(w, d) * 0.24); g.add(l);
  });
  g.userData.top = h + 0.1;
  return g;
};
/** petit composant CMS */
const smdGeo = memo('smd', () => new THREE.BoxGeometry(0.24, 0.16, 0.26).translate(0, 0.08, 0));
const smdEnd = memo('smdEnd', () => mergeGeometries([new THREE.BoxGeometry(0.08, 0.17, 0.27).translate(-0.16, 0.085, 0), new THREE.BoxGeometry(0.08, 0.17, 0.27).translate(0.16, 0.085, 0)]));
export const smds = (list, mat = M.graph) => group(many(smdGeo, mat, list), many(smdEnd, M.steel, list));
export const elco = (r = 0.36, h = 0.8, mat = M.ink) => group(cyl(r, h, mat), (() => { const c = cyl(r * 0.86, 0.02, M.steel); c.position.y = h; return c; })(), (() => { const c = cyl(r * 1.06, 0.1, M.rubber); return c; })());
export const resistor = (bands = [C.ember, '#dcb76c', '#6b4b2a']) => {
  const g = new THREE.Group();
  g.add(cyl(0.05, 2, M.steel, { axis: 'x', seg: 10 }));
  const b = mesh(memo('res', () => new THREE.CapsuleGeometry(0.17, 0.62, 6, 20).rotateZ(PI / 2)), M.wood); g.add(b);
  bands.forEach((c, i) => { const r = cyl(0.178, 0.07, std(c, 0.5), { axis: 'x', seg: 24 }); r.position.x = -0.2 + i * 0.18; g.add(r); });
  [-1, 1].forEach(s => { const l = cyl(0.05, 0.5, M.steel, { seg: 10 }); l.position.set(s, -0.5, 0); g.add(l); });
  g.position.y = 0.5;
  return group(g);
};
export const header = (n, rows = 1, mat = M.ink) => {
  const pins = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) pins.push([(i - (n - 1) / 2) * 0.32, 0, (j - (rows - 1) / 2) * 0.32]);
  return group(box(n * 0.32, 0.3, rows * 0.32, mat, 0.03), many(memo('pin', () => new THREE.BoxGeometry(0.08, 0.85, 0.08).translate(0, 0.42, 0)), M.gold, pins));
};
export const usb = () => { const b = box(1.1, 0.46, 1.3, M.steel, 0.12), i = box(0.8, 0.12, 0.1, M.ink, 0.03); i.position.set(0, 0.17, 0.62); return group(b, i); };
export const button = (r = 0.3, cap = M.ember, s = 0.9) => {
  const c = cyl(r, 0.2, cap); c.position.y = 0.36;
  const g = group(box(s, 0.38, s, M.ink, 0.05), c); g.userData.cap = c; g.userData.y = 0.36;
  return g;
};

/** circuit imprimé : épargne sombre, pistes, vias dorés, sérigraphie */
export const pcb = (w, d, { seed = 7, text = '', r = 0.25, h = 0.16, holes = true, dense = 1, tint = '#11201f', line = '#2c4a48', pads = [], res = 1024 } = {}) => {
  const slab = plate(w, d, r, h, M.fr4), S = res / Math.max(w, d), R = rng(seed);
  const tex = canvasTex(Math.round(w * S), Math.round(d * S), (x, W, H) => {
    x.fillStyle = tint; x.fillRect(0, 0, W, H);
    x.lineCap = 'round'; x.lineJoin = 'round';
    const via = (a, b, k = 1) => { x.fillStyle = C.gold; x.beginPath(); x.arc(a, b, S * 0.07 * k, 0, TAU); x.fill(); x.fillStyle = '#0a1414'; x.beginPath(); x.arc(a, b, S * 0.032 * k, 0, TAU); x.fill(); };
    const nb = Math.round(w * d * 0.16 * dense);
    for (let b = 0; b < nb; b++) {
      const n = 1 + Math.floor(R() * 5), gap = S * 0.14, hor = R() > 0.45, dir = R() > 0.5 ? 1 : -1;
      let a = R() * W, c = R() * H; const l1 = (0.4 + R() * 1.6) * S, dg = (0.3 + R() * 0.9) * S, l2 = (0.4 + R() * 1.8) * S;
      x.strokeStyle = line; x.lineWidth = S * (R() > 0.85 ? 0.12 : 0.045);
      for (let i = 0; i < n; i++) {
        const o = i * gap, P = hor ? [[a, c + o], [a + l1 - o * dir * 0.41, c + o], [a + l1 + dg - o * dir * 0.41, c + o + dg * dir], [a + l1 + dg + l2, c + o + dg * dir]] : [[a + o, c], [a + o, c + l1 - o * dir * 0.41], [a + o + dg * dir, c + l1 + dg - o * dir * 0.41], [a + o + dg * dir, c + l1 + dg + l2]];
        x.beginPath(); P.forEach(([u, v], k) => (k ? x.lineTo(u, v) : x.moveTo(u, v))); x.stroke();
        via(...P[0]); via(...P[3]);
      }
    }
    pads.forEach(([px, pz, pw, pd]) => { x.fillStyle = C.gold; x.fillRect((px - pw / 2 + w / 2) * S, (pz - pd / 2 + d / 2) * S, pw * S, pd * S); });
    x.strokeStyle = 'rgba(235,232,222,.55)'; x.lineWidth = S * 0.03; x.strokeRect(S * 0.16, S * 0.16, W - S * 0.32, H - S * 0.32);
    if (text) { x.fillStyle = '#ebe8de'; x.font = `600 ${S * 0.42}px ${SANS}`; x.textBaseline = 'alphabetic'; x.fillText(text, S * 0.4, H - S * 0.42); }
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, d - 0.03).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.08 }));
  top.position.y = h + 0.004; top.receiveShadow = true;
  const g = group(slab, top);
  if (holes) [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { const c = cyl(0.2, 0.012, M.gold), k = cyl(0.1, 0.014, M.rubber); [c, k].forEach(o => { o.position.set(a * (w / 2 - 0.42), h + 0.004, b * (d / 2 - 0.42)); g.add(o); }); });
  g.userData.top = h;
  return g;
};
/** pose des objets sur une carte : [objet, x, z, ry] */
export const on = (board, ...items) => { items.forEach(([o, x, z, ry = 0]) => { o.position.x += x; o.position.z += z; o.position.y += board.userData.top; o.rotation.y += ry; board.add(o); }); return board; };

/* ---------- commandes et instruments ---------- */
const fluted = (r, h, n = 28) => memo(`f${r}|${h}|${n}`, () => {
  const s = new THREE.Shape(); const N = n * 6;
  for (let i = 0; i <= N; i++) { const a = i / N * TAU, q = r * (1 - 0.035 * (0.5 + 0.5 * Math.cos(a * n))); i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); }
  return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: r * 0.09, bevelSize: r * 0.07, bevelSegments: 3, curveSegments: 1 });
});
/** bouton rotatif, axe +z ; tourne avec rotation.z */
export const knob = (r = 0.5, h = 0.4, { mat = M.ink, mark = M.glowBone, skirt = M.ash } = {}) => {
  const g = new THREE.Group(), rot = new THREE.Group();
  const body = mesh(fluted(r, h), mat); rot.add(body);
  const cap = cyl(r * 0.8, 0.03, mat === M.ember ? M.ember : M.graph, { axis: 'z' }); cap.position.z = h + r * 0.1; rot.add(cap);
  const m = new THREE.Mesh(memo(`mk${r}`, () => new RoundedBoxGeometry(r * 0.13, r * 0.52, 0.04, 2, 0.015)), mark); m.position.set(0, r * 0.46, h + r * 0.1 + 0.02); rot.add(m);
  const sk = cyl(r * 1.18, 0.06, skirt, { axis: 'z' }); sk.position.z = 0.02;
  g.add(sk, rot); g.userData.rot = rot;
  return g;
};
export const bnc = () => {
  const g = new THREE.Group();
  [[0.34, 0.14, M.steel, 0.07], [0.24, 0.5, M.steel, 0.36], [0.15, 0.52, M.white, 0.36], [0.05, 0.56, M.gold, 0.36]].forEach(([r, h, m, z]) => { const c = cyl(r, h, m, { axis: 'z', seg: 28 }); c.position.z = z; g.add(c); });
  const lug = cyl(0.05, 0.62, M.steel, { axis: 'x', seg: 10 }); lug.position.z = 0.42; g.add(lug);
  return g;
};
/** instrument de paillasse avec écran animé, boutons et prises */
export const instrument = ({ w = 5, h = 2.6, d = 3, title = '', draw, knobs = 2, shell = M.shell, ports = 2, sw = 0.52, light = false } = {}) => {
  const g = new THREE.Group(), z = d / 2;
  const body = box(w, h, d, shell, 0.2); body.position.y = 0.14; g.add(body);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => { const f = cyl(0.18, 0.16, M.rubber); f.position.set(a * (w / 2 - 0.45), 0, b * (d / 2 - 0.4)); g.add(f); });
  const W = w * sw, H = h * 0.62, sx = -w / 2 + W / 2 + 0.28, sy = h * 0.56 + 0.14;
  const fr = box(W + 0.24, H + 0.24, 0.12, M.ink, 0.08); fr.position.set(sx, sy - H / 2 - 0.12, z); g.add(fr);
  const s = screen(W, H, draw || (() => {}), { px: 420, bg: light ? '#e9efe6' : C.screen }); s.position.set(sx, sy, z + 0.07); g.add(s);
  g.userData.tick = s.userData.tick; g.userData.screen = s;
  const x0 = sx + W / 2 + 0.32, room = w / 2 - x0 - 0.1;
  g.userData.knobs = [];
  for (let i = 0; i < knobs; i++) { const k = knob(Math.min(0.32, room * 0.2), 0.24); k.position.set(x0 + room * ((i % 2) * 0.5 + 0.25), sy + H * 0.26 - Math.floor(i / 2) * 0.85, z + 0.01); g.add(k); g.userData.knobs.push(k); }
  for (let i = 0; i < ports; i++) { const b = bnc(); b.scale.setScalar(0.7); b.position.set(x0 + room * (i + 0.5) / ports, 0.62, z); g.add(b); }
  if (title) { const l = label(title, 0.2, { align: 'left' }); l.position.set(-w / 2 + 0.3, 0.42, z + 0.012); g.add(l); }
  return g;
};
/** ordinateur portable ouvert ; draw anime son écran */
export const laptop = (draw, { w = 6, open = 1.9 } = {}) => {
  const d = w * 0.68, g = new THREE.Group(), lid = new THREE.Group();
  g.add(box(w, 0.2, d, M.mistShell || (M.mistShell = std('#b9bdba', 0.38, 0.75)), 0.09));
  const keys = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) keys.push([(c - 6) * w * 0.067, 0.2, -d * 0.27 + r * d * 0.095]);
  g.add(many(memo(`key${w}`, () => new RoundedBoxGeometry(w * 0.057, 0.05, d * 0.078, 1, 0.02)), M.ink, keys));
  const pad = box(w * 0.32, 0.012, d * 0.22, M.smoke, 0.005); pad.position.set(0, 0.198, d * 0.33); g.add(pad);
  // capot : fermé à rotation 0 (couché vers +z depuis la charnière), relevé de `open` radians
  const back = box(w, 0.12, d, M.mistShell, 0.05); back.position.z = d / 2; lid.add(back);
  const s = screen(w * 0.94, d * 0.9, draw, { px: 512 }); s.rotation.x = PI / 2; s.position.set(0, -0.005, d / 2); lid.add(s);
  lid.position.set(0, 0.2, -d / 2 + 0.04); lid.rotation.x = -open; g.add(lid);
  g.userData.tick = s.userData.tick;
  return g;
};

/* ---------- électrotechnique et mécanique ---------- */
export const motorDC = (r = 0.9, l = 2.4) => {
  const g = new THREE.Group(), s = cyl(0.12, 1.3, M.steel, { axis: 'x' }); s.position.x = l / 2 + 0.6;
  const cap = cyl(r * 0.96, 0.3, M.ink, { axis: 'x' }); cap.position.x = -l / 2 - 0.1;
  const nose = cyl(r * 0.36, 0.24, M.iron, { axis: 'x' }); nose.position.x = l / 2 + 0.1;
  const rot = group(s); g.add(cyl(r, l, M.steel, { axis: 'x', seg: 56 }), cap, nose, rot);
  [-1, 1].forEach(k => { const t = box(0.3, 0.08, 0.2, M.gold, 0.02); t.position.set(-l / 2 - 0.36, k * r * 0.4, 0); g.add(t); });
  g.position.y = r + 0.2;
  const base = box(l * 0.8, 0.3, r * 1.7, M.ink, 0.06); base.position.y = -r - 0.2; g.add(base);
  const out = group(g); out.userData.rot = rot; out.userData.y = r + 0.2;
  return out;
};
export const motorAC = (k = 1) => {
  const g = new THREE.Group(), r = 1.3, l = 3.2, fins = [];
  g.add(cyl(r, l, M.graph, { axis: 'x', seg: 48 }));
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; if (Math.abs(Math.sin(a) + 1) < 0.18) continue; fins.push([0, Math.sin(a) * r, Math.cos(a) * r, 0, -a + PI / 2]); }
  g.add(many(memo('fin', () => new THREE.BoxGeometry(l * 0.9, 0.3, 0.07)), M.graph, fins));
  const f = cyl(r * 1.12, 0.7, M.ink, { axis: 'x', seg: 48 }); f.position.x = -l / 2 - 0.35; g.add(f);
  const e = cyl(r * 1.1, 0.3, M.ink, { axis: 'x', seg: 48 }); e.position.x = l / 2 + 0.1; g.add(e);
  const sh = cyl(0.24, 1.2, M.steel, { axis: 'x' }), key = box(0.8, 0.1, 0.12, M.gold, 0.02); sh.position.x = l / 2 + 0.75; key.position.set(l / 2 + 0.85, 0.2, 0);
  const rot = group(sh, key); g.add(rot);
  const t = box(1.3, 0.7, 1.2, M.ember, 0.1); t.position.set(-0.1, r + 0.05, 0); g.add(t);
  [-0.9, 0.9].forEach(x => { const b = box(0.5, 0.3, r * 2.1, M.ink, 0.05); b.position.set(x, -r - 0.3, 0); g.add(b); });
  g.position.y = r + 0.3; const out = group(g); out.scale.setScalar(k); out.userData.rot = rot;
  return out;
};
export const conveyor = (l = 10, w = 2.2, y = 1.8) => {
  const g = new THREE.Group();
  const tex = canvasTex(256, 32, (x, W, H) => { x.fillStyle = '#1a2627'; x.fillRect(0, 0, W, H); x.fillStyle = '#26383a'; for (let i = 0; i < 8; i++) x.fillRect(i * 32, 0, 3, H); });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = l / 4;
  const belt = mesh(new RoundedBoxGeometry(l, 0.3, w * 0.86, 3, 0.14), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), 0, y - 0.15, 0); g.add(belt);
  [-1, 1].forEach(s => { const r = box(l, 0.42, 0.14, M.shell, 0.05); r.position.set(0, y - 0.36, s * w / 2); g.add(r); });
  const rol = []; for (let x = -l / 2 + 0.4; x <= l / 2 - 0.3; x += 0.62) rol.push([x, y - 0.3, 0]);
  g.add(many(memo(`rol${w}`, () => new THREE.CylinderGeometry(0.11, 0.11, w * 0.94, 14).rotateX(PI / 2)), M.iron, rol));
  [-1, 1].forEach(a => [-1, 1].forEach(b => { const p = box(0.2, y - 0.35, 0.2, M.ash, 0.04); p.position.set(a * (l / 2 - 0.7), 0, b * w / 2); g.add(p); }));
  g.userData.top = y; g.userData.run = v => { tex.offset.x -= v * tex.repeat.x / l; };
  return g;
};
export const carton = (s = 1, text = '') => {
  const g = group(box(s, s, s, M.card, 0.03)), tp = box(s * 1.002, 0.01, s * 0.16, M.wood, 0.004); tp.position.y = s; g.add(tp);
  if (text) { const l = label(text, s * 0.26, { color: '#4a3620' }); l.position.set(0, s * 0.5, s / 2 + 0.006); g.add(l); }
  return g;
};
export const wheel = (r = 0.6, w = 0.34) => { const g = group(cyl(r, w, M.rubber, { axis: 'z', seg: 36 }), cyl(r * 0.62, w + 0.03, M.ember, { axis: 'z', seg: 36 }), cyl(r * 0.2, w + 0.08, M.steel, { axis: 'z' })); const s = box(r * 1.1, 0.1, w + 0.05, M.ink, 0.02); s.position.y = -0.05; g.add(s); return g; };
/** appareil modulaire sur rail DIN */
export const module = (w, h, d, { mat = M.shell, name = '', lamp = false, lever = false } = {}) => {
  const g = group(box(w, h, d, mat, 0.06)), f = box(w * 0.86, h * 0.44, 0.35, mat, 0.05); f.position.set(0, h * 0.28, d / 2); g.add(f);
  if (lever) { const l = box(w * 0.4, 0.4, 0.3, lever === true ? M.ink : lever, 0.05); l.position.set(0, h * 0.5 - 0.2, d / 2 + 0.25); g.add(l); g.userData.lever = l; }
  const sc = []; for (let i = 0, n = Math.max(1, Math.round(w / 0.42)); i < n; i++) [0.09, 0.91].forEach(k => sc.push([(i - (n - 1) / 2) * 0.4, h * k, d / 2 + 0.005]));
  g.add(many(memo('screw', () => new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14).rotateX(PI / 2)), M.iron, sc));
  if (name) { const l = label(name, 0.2); l.position.set(0, h * 0.34, d / 2 + 0.36); g.add(l); }
  if (lamp) { const l = led(0.09); l.rotation.x = PI / 2; l.position.set(w * 0.25, h * 0.64, d / 2 + 0.34); g.add(l); g.userData.lamp = l; }
  return g;
};
/** antenne HB9CV : deux brins, ligne de phase, bras ; pointe vers +x */
export const hb9cv = (k = 1) => {
  const g = new THREE.Group(), L = 6.2;
  g.add(cyl(0.1, 2.6, M.steel, { axis: 'x' }));
  [[-1.15, L], [1.15, L * 0.91]].forEach(([x, l]) => {
    const e = cyl(0.075, l, M.copper, { axis: 'z', seg: 20 }); e.position.x = x; g.add(e);
    const c = box(0.34, 0.34, 0.34, M.ink, 0.05); c.position.set(x, -0.17, 0); g.add(c);
    [-1, 1].forEach(s => { const t = sphere(0.1, M.ember, 16); t.position.set(x, 0, s * l / 2); g.add(t); });
  });
  g.add(tube([[-1.15, 0.24, 0.8], [-0.7, 0.3, 0.3], [0.7, 0.3, -0.3], [1.15, 0.24, -0.8]], 0.035, M.gold, 40));
  const b = box(0.5, 0.4, 0.5, M.ink, 0.06); b.position.set(1.0, -0.62, 0); g.add(b);
  g.scale.setScalar(k);
  return g;
};
export const bulb = () => {
  const g = new THREE.Group();
  const mat = rim(new THREE.MeshStandardMaterial({ color: '#8fa09d', roughness: 0.12, transparent: true, opacity: 1, emissive: '#ff6a2a', emissiveIntensity: 0, depthWrite: false }), 0.1, 0.85);
  const glass = lathe([[0.0, 2.1], [0.36, 2.02], [0.62, 1.74], [0.7, 1.4], [0.6, 1.05], [0.38, 0.74], [0.32, 0.5]], mat, 32); glass.castShadow = false;
  const fil = tube([[-0.18, 0.7, 0], [-0.2, 1.3, 0], [-0.07, 1.5, 0], [0, 1.32, 0], [0.07, 1.5, 0], [0.2, 1.3, 0], [0.18, 0.7, 0]], 0.025, M.off.clone(), 40);
  const base = cyl(0.33, 0.5, M.gold); const foot = cyl(0.62, 0.16, M.ink), h = halo(5); h.position.y = 1.4;
  g.add(glass, fil, base, foot, h);
  g.userData.set = v => { mat.emissiveIntensity = v * 0.9; h.material.opacity = v * 0.5; h.visible = v > 0.01; fil.material.color.set(C.ink).lerp(new THREE.Color(C.ember), v); fil.material.emissive.set(C.ember); fil.material.emissiveIntensity = v * 3; };
  g.userData.set(0);
  return g;
};
/** afficheur 7 segments : userData.show('1234') */
export const seven = (n = 4, k = 1) => {
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
  const g = group(box(n * 1.25 + 0.3, 2.1, 0.5, M.ink, 0.08)), digits = [];
  const dim = std('#2b2421', 0.6), P = { a: [0, 1.65, 1], g: [0, 1.05, 1], d: [0, 0.45, 1], b: [0.34, 1.35, 0], c: [0.34, 0.75, 0], f: [-0.34, 1.35, 0], e: [-0.34, 0.75, 0] };
  for (let i = 0; i < n; i++) { const d = {}; for (const s in P) { const [x, y, hz] = P[s]; const m = new THREE.Mesh(memo('sg' + hz, () => new RoundedBoxGeometry(hz ? 0.52 : 0.13, hz ? 0.13 : 0.46, 0.05, 2, 0.02)), dim); m.position.set((i - (n - 1) / 2) * 1.25 + x, y, 0.27); g.add(m); d[s] = m; } digits.push(d); }
  g.userData.show = str => { const s = String(str).padStart(n, ' '); digits.forEach((d, i) => { const o = SEG[s[i]] || ''; for (const k2 in d) d[k2].material = o.includes(k2) ? M.glow : dim; }); };
  g.scale.setScalar(k);
  return g;
};

/* ---------- plateau d'une scène ---------- */
export class Plateau {
  constructor() { this.g = new THREE.Group(); this.ticks = []; this.picks = []; this.R = 12; this.at = V(0, 0, 0); }
  add(o, x = 0, y = 0, z = 0, ry = 0) {
    o.position.x += x; o.position.y += y; o.position.z += z; o.rotation.y += ry;
    this.g.add(o);
    o.traverse(k => { if (k.userData.tick && !k.userData.wired) { k.userData.wired = true; this.ticks.push(k.userData.tick); } });
    return o;
  }
  on(fn) { this.ticks.push(fn); }
  /** objet cliquable : fn(objet) au clic, tip au survol */
  pick(o, fn, tip) { o.userData.pick = { fn, tip }; this.picks.push(o); return o; }
  /** le fil conducteur de la visite : le câble qui porte le signal d'une salle à l'autre */
  wire(pts, r = 0.12) { const c = cable(pts, r); this.add(c); this.on((t, p) => c.userData.pulse(this.free ? (t * 0.22) % 1.2 - 0.1 : p * 1.2 - 0.1)); return c; }
  update(t, p, dt) { for (const f of this.ticks) f(t, p, dt); }
}
