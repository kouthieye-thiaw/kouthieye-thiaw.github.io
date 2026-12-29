/* =========================================================
   KT-26 en 3D : la carte dessinée par pcb.js, reconstruite en WebGL (three.js r160).
   Au fil du scroll : plaque cuivrée → gravure des pistes → vernis épargne →
   sérigraphie → pose des composants → mise sous tension.
   Carte montée : survol = nom du composant, clic sur SW1 = redémarrage.
   mount(canvas, data, opts) → Promise<{ setProgress(p), reboot(), steps }>
   ========================================================= */
import * as THREE from '../lib/three.module.min.js';
import { RoomEnvironment } from '../lib/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from '../lib/addons/geometries/RoundedBoxGeometry.js';

const K = 0.1;                                    // 1 unité du dessin SVG = 0,1 unité de la scène
const EMBER = '#fd5321';
const SILK = '#ebe8de';
const GOLD = '#dcb76c';
const MONO = '"Geist Mono", ui-monospace, monospace';
const SANS = 'Geist, system-ui, sans-serif';

const clamp01 = v => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const eIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const eOut = t => 1 - Math.pow(1 - t, 3);
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

// chorégraphie, en progression du scroll (0 → 1)
const PH = {
  etch: [0.1, 0.28],
  maskIn: [0.3, 0.35], maskDown: [0.32, 0.45],
  silk: [0.45, 0.53],
  parts: [0.52, 0.84],
  power: 0.86
};
// libellés du HUD, alignés sur la chorégraphie
export const STEPS = [[0, 'plaque FR-4 cuivrée'], [0.1, 'gravure du cuivre'], [0.3, 'vernis épargne'], [0.45, 'sérigraphie'], [0.52, 'placement des CMS'], [0.86, 'mise sous tension']];

// ce que fait chaque composant (survol)
const INFO = {
  U1: ['STM32F411CEU6', 'microcontrôleur ARM Cortex-M4, 100 MHz'],
  Y1: ['quartz 8 MHz', 'l’horloge du microcontrôleur'],
  J1: ['USB-C', 'alimentation 5 V et liaison USB'],
  U2: ['AMS1117-3.3', 'régulateur 5 V → 3,3 V'],
  C7: ['100 µF', 'réserve d’énergie de l’alimentation'],
  FB1: ['ferrite', 'filtre le bruit venu de l’USB'],
  SW1: ['reset', 'cliquez : la carte redémarre'],
  J2: ['connecteur SWD', 'programmation et débogage'],
  U3: ['EEPROM 24C02', 'mémoire I²C de 2 kbit'],
  J3: ['GPIO PA0 – PA7', 'huit entrées / sorties'],
  D1: ['LED PWR', 'la carte est alimentée'],
  D2: ['LED STAT', 'clignote : le programme tourne'],
  C1: ['100 nF', 'découplage du microcontrôleur'], C2: ['100 nF', 'découplage du microcontrôleur'],
  C3: ['100 nF', 'découplage du microcontrôleur'], C4: ['100 nF', 'découplage du microcontrôleur'],
  C5: ['20 pF', 'capacité de charge du quartz'], C6: ['20 pF', 'capacité de charge du quartz'],
  C8: ['10 µF', 'stabilise la sortie 3,3 V'], C9: ['100 nF', 'anti-rebond du bouton reset'],
  R1: ['22 Ω', 'adaptation de la paire USB D+ / D−'], R2: ['22 Ω', 'adaptation de la paire USB D+ / D−'],
  R3: ['1 kΩ', 'limite le courant de la LED PWR'], R4: ['1 kΩ', 'limite le courant de la LED STAT'],
  R5: ['4,7 kΩ', 'rappel du bus I²C'], R6: ['4,7 kΩ', 'rappel du bus I²C']
};

/* ---------- dessin 2D des couches (Canvas, mêmes coordonnées que le SVG) ---------- */
function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function rrect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const disc = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); };
const ring = (ctx, x, y, r1, r0) => { ctx.beginPath(); ctx.arc(x, y, r1, 0, Math.PI * 2); ctx.arc(x, y, r0, 0, Math.PI * 2, true); };
function padPath(ctx, p, grow = 0) {
  if (p.t === 'c') disc(ctx, p.x, p.y, p.r + grow);
  else rrect(ctx, p.x - p.w / 2 - grow, p.y - p.h / 2 - grow, p.w + 2 * grow, p.h + 2 * grow, (p.rx || 0) + grow);
}
function txt(ctx, s, x, y, size, color = '#8f9898') {
  ctx.fillStyle = color;
  ctx.font = `400 ${size}px ${MONO}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${0.08 * size}px`;
  ctx.textAlign = 'center';
  ctx.fillText(s, x, y);
}

async function layerTextures(D, TW, aniso) {
  const { BX, BY, BW, BH } = D.board;
  const paths = D.traces.map(t => ({ p: new Path2D(t.d), w: t.w }));
  const make = (draw, tw = TW, color = true) => {
    const S = tw / BW;
    const [c, ctx] = canvas2d(tw, Math.round(BH * S));
    ctx.setTransform(S, 0, 0, S, -BX * S, -BY * S);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    draw(ctx);
    const t = new THREE.CanvasTexture(c);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const out = {};

  // cuivre nu, avant le vernis : pistes, vias, pastilles
  out.copper = make(ctx => {
    ctx.strokeStyle = ctx.fillStyle = '#c4763f';
    paths.forEach(t => { ctx.lineWidth = t.w; ctx.stroke(t.p); });
    D.vias.forEach(([x, y]) => { ring(ctx, x, y, 6.2, 2.3); ctx.fill('evenodd'); });
    ctx.fillStyle = GOLD;
    D.pads.forEach(p => { padPath(ctx, p); ctx.fill(); });
    D.board.holes.forEach(([x, y]) => { ring(ctx, x, y, 22, 13); ctx.fill('evenodd'); });
    D.board.fids.forEach(([x, y]) => { disc(ctx, x, y, 5.5); ctx.fill(); });
  });
  await nextFrame();

  // vernis épargne : noir, le cuivre en léger relief dessous, pastilles dorées à nu
  out.mask = make(ctx => {
    ctx.fillStyle = '#0b1415'; ctx.fillRect(BX - 4, BY - 4, BW + 8, BH + 8);
    ctx.fillStyle = '#0f1b1c'; rrect(ctx, BX + 16, BY + 16, BW - 32, BH - 32, 14); ctx.fill();
    ctx.strokeStyle = '#0a1314'; paths.forEach(t => { ctx.lineWidth = t.w + 7; ctx.stroke(t.p); });
    ctx.strokeStyle = '#1f383b'; paths.forEach(t => { ctx.lineWidth = t.w; ctx.stroke(t.p); });
    D.vias.forEach(([x, y]) => {
      ctx.fillStyle = '#1c3336'; disc(ctx, x, y, 6.2); ctx.fill();
      ctx.fillStyle = '#061010'; disc(ctx, x, y, 2.3); ctx.fill();
    });
    ctx.fillStyle = '#071011';
    D.pads.forEach(p => { padPath(ctx, p, 1.4); ctx.fill(); });
    D.board.holes.forEach(([x, y]) => { disc(ctx, x, y, 25); ctx.fill(); });
    D.board.fids.forEach(([x, y]) => { disc(ctx, x, y, 9); ctx.fill(); });
    ctx.fillStyle = GOLD;
    D.pads.forEach(p => { padPath(ctx, p); ctx.fill(); });
    D.board.holes.forEach(([x, y]) => { disc(ctx, x, y, 22); ctx.fill(); });
    D.board.fids.forEach(([x, y]) => { disc(ctx, x, y, 5.5); ctx.fill(); });
  });
  // vernis brillant / pastilles métalliques : R = vernis transparent, G = rugosité, B = métal
  out.orm = make(ctx => {
    ctx.fillStyle = 'rgb(255,110,0)'; ctx.fillRect(BX - 4, BY - 4, BW + 8, BH + 8);
    ctx.fillStyle = 'rgb(0,78,255)';
    D.pads.forEach(p => { padPath(ctx, p); ctx.fill(); });
    D.board.holes.forEach(([x, y]) => { disc(ctx, x, y, 22); ctx.fill(); });
    D.board.fids.forEach(([x, y]) => { disc(ctx, x, y, 5.5); ctx.fill(); });
  }, TW / 2, false);
  await nextFrame();

  // sérigraphie : textes, cartouches, repères
  out.silk = make(ctx => {
    ctx.fillStyle = ctx.strokeStyle = SILK;
    ctx.lineWidth = 1.6;
    D.silk.forEach(s => {
      if (s.t === 'text') {
        ctx.font = `${s.title ? 600 : 400} ${s.size}px ${s.title ? SANS : MONO}`;
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${(s.title ? -0.01 : 0.05) * s.size}px`;
        ctx.textAlign = s.anchor === 'middle' ? 'center' : s.anchor === 'end' ? 'right' : 'left';
        ctx.fillText(s.s, s.x, s.y);
      } else if (s.t === 'rect') { rrect(ctx, s.x - s.w / 2, s.y - s.h / 2, s.w, s.h, s.rx); ctx.stroke(); }
      else if (s.t === 'path') ctx.stroke(new Path2D(s.d));
      else if (s.t === 'dot') { disc(ctx, s.x, s.y, s.r); ctx.fill(); }
      else if (s.t === 'ring') { disc(ctx, s.x, s.y, s.r); ctx.stroke(); }
      else if (s.t === 'cells') s.cells.forEach(([x, y]) => ctx.fillRect(x, y, s.s, s.s));
    });
  });
  return out;
}

// marquages laser des boîtiers (coordonnées locales du dessin SVG, centrées)
const MARKS = {
  lqfp: { w: 182, h: 182, draw(ctx) {
    ctx.fillStyle = '#0c1011'; ctx.strokeStyle = '#2c3334'; ctx.lineWidth = 1.2;
    disc(ctx, -68, -68, 7.5); ctx.fill(); ctx.stroke();
    txt(ctx, 'STM32F411', 0, -14, 21); txt(ctx, 'CEU6', 0, 12, 14); txt(ctx, 'GH21Q · 2614', 0, 36, 11);
  } },
  soic8: { w: 60, h: 52, draw(ctx) {
    ctx.fillStyle = '#0c1011'; disc(ctx, -21, -17, 3.6); ctx.fill();
    txt(ctx, '24C02', 0, 0, 12); txt(ctx, '2617', 0, 15, 9);
  } },
  sot223: { w: 70, h: 44, draw(ctx) { txt(ctx, 'AMS1117', 0, -3, 12); txt(ctx, '3.3 · 2611', 0, 13, 11); } },
  crystal: { w: 54, h: 36, draw(ctx) { txt(ctx, '8.000', 0, 5, 11, '#4c5251'); } }
};
function markTexture(m, aniso) {
  const s = 6;
  const [c, ctx] = canvas2d(Math.round(m.w * s), Math.round(m.h * s));
  ctx.setTransform(s, 0, 0, s, (m.w * s) / 2, (m.h * s) / 2);
  m.draw(ctx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  return t;
}
// dessus du condensateur électrolytique : aluminium, rainures, bande de polarité
function elcoTopTexture(aniso) {
  const s = 8, R = 31;
  const [c, ctx] = canvas2d(2 * R * s, 2 * R * s);
  ctx.setTransform(s, 0, 0, s, R * s, R * s);
  const g = ctx.createRadialGradient(-8, -10, 2, 0, 0, R);
  g.addColorStop(0, '#f2f3f1'); g.addColorStop(0.6, '#c3c7c5'); g.addColorStop(1, '#9a9f9d');
  ctx.fillStyle = g; disc(ctx, 0, 0, R); ctx.fill();
  ctx.fillStyle = '#1d2122';
  ctx.beginPath(); ctx.arc(0, 0, R, Math.PI * 0.72, Math.PI * 1.28); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(14, 10); ctx.moveTo(-14, 10); ctx.lineTo(14, -10); ctx.stroke();
  txt(ctx, '100µF', 12, 4, 7.5, '#4c5251');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  return t;
}
function glowTexture() {
  const [c, ctx] = canvas2d(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function barTexture() {
  const [c, ctx] = canvas2d(256, 4);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 4);
  return new THREE.CanvasTexture(c);
}

/* ---------- géométrie ---------- */
const RB = (w, h, d, r = 0.2, s = 2) => new RoundedBoxGeometry(w, h, d, s, r);
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// contour de la carte (coins arrondis, trous de fixation) dans le plan XY : x = X scène, y = −Z scène
function boardShape(D, wx, wz) {
  const { BW, BH, R } = D.board;
  const w = BW * K, h = BH * K, r = R * K, x0 = -w / 2, y0 = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x0 + w - r, y0); s.absarc(x0 + w - r, y0 + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x0 + w, y0 + h - r); s.absarc(x0 + w - r, y0 + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, y0 + h); s.absarc(x0 + r, y0 + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  D.board.holes.forEach(([hx, hy]) => {
    const p = new THREE.Path();
    p.absarc(wx(hx), -wz(hy), 13 * K, 0, Math.PI * 2, true);
    s.holes.push(p);
  });
  return s;
}
// couche plane qui épouse le contour ; UV = position sur la carte
function layerGeometry(shape, w, h) {
  const g = new THREE.ShapeGeometry(shape, 24);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  uv.needsUpdate = true;
  g.rotateX(-Math.PI / 2);
  return g;
}

// pattes « aile de mouette » : une épaule inclinée puis un pied à plat
function gullLeads(mat, list) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const sh = new THREE.InstancedMesh(geo, mat, list.length), ft = new THREE.InstancedMesh(geo, mat, list.length);
  const d = new THREE.Object3D();
  list.forEach((l, i) => {
    const yaw = Math.atan2(-l.nz, l.nx);
    const dx = 0.7, dy = l.yTop - 0.07, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    const rs = l.r0 + dx / 2;
    d.position.set(l.nx * rs + l.tx * l.o, (l.yTop + 0.07) / 2, l.nz * rs + l.tz * l.o);
    d.rotation.set(0, yaw, -ang); d.scale.set(len + 0.08, 0.13, l.w); d.updateMatrix();
    sh.setMatrixAt(i, d.matrix);
    const rf = (l.r0 + dx + l.r1) / 2;
    d.position.set(l.nx * rf + l.tx * l.o, 0.07, l.nz * rf + l.tz * l.o);
    d.rotation.set(0, yaw, 0); d.scale.set(l.r1 - l.r0 - dx, 0.13, l.w); d.updateMatrix();
    ft.setMatrixAt(i, d.matrix);
  });
  [sh, ft].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
  return [sh, ft];
}

/* ---------- composants ---------- */
function buildPart(sp, M, T) {
  const g = new THREE.Group();
  const add = (...m) => m.forEach(x => g.add(x));
  // marquage posé sur le dessus d'un boîtier
  const label = (mat, w, h, y, x = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat);
    m.position.set(x, y, z);
    m.renderOrder = 2;
    return m;
  };

  if (sp.kind === 'lqfp') {
    const H = 1.4, sb = 0.15;
    add(mesh(RB(19, H, 19, 0.35), M.epoxy, 0, sb + H / 2, 0), label(T.mark('lqfp'), 18.2, 18.2, sb + H + 0.004));
    const leads = [];
    for (let i = 0; i < 16; i++) {
      const o = (-78.75 + i * 10.5) * K;
      leads.push({ nx: 1, nz: 0, tx: 0, tz: 1, o }, { nx: -1, nz: 0, tx: 0, tz: 1, o }, { nx: 0, nz: 1, tx: 1, tz: 0, o }, { nx: 0, nz: -1, tx: 1, tz: 0, o });
    }
    add(...gullLeads(M.tin, leads.map(l => Object.assign(l, { r0: 9.5, r1: 11.2, w: 0.46, yTop: sb + H / 2 }))));
  } else if (sp.kind === 'soic8') {
    const H = 1.5, sb = 0.12;
    add(mesh(RB(6.4, H, 5.6, 0.22), M.epoxy, 0, sb + H / 2, 0), label(T.mark('soic8'), 6.0, 5.2, sb + H + 0.004));
    const leads = [];
    for (let i = 0; i < 4; i++) { const o = (-19.5 + i * 13) * K; leads.push({ nx: -1, nz: 0, tx: 0, tz: 1, o }, { nx: 1, nz: 0, tx: 0, tz: 1, o }); }
    add(...gullLeads(M.tin, leads.map(l => Object.assign(l, { r0: 3.2, r1: 4.6, w: 0.6, yTop: sb + H / 2 }))));
  } else if (sp.kind === 'sot223') {
    add(mesh(RB(7.6, 1.6, 5.0, 0.22), M.epoxy, 0, 0.9, 0.3), label(T.mark('sot223'), 7.0, 4.4, 1.704, 0, 0.3));
    add(mesh(new THREE.BoxGeometry(6.0, 0.14, 2.6), M.tin, 0, 0.07, -3.1), mesh(new THREE.BoxGeometry(6.0, 0.14, 0.9), M.tin, 0, 0.55, -2.15));
    [-2.6, 0, 2.6].forEach(x => add(mesh(new THREE.BoxGeometry(0.8, 0.14, 1.7), M.tin, x, 0.07, 3.45)));
  } else if (sp.kind === 'crystal') {
    add(mesh(RB(6.0, 1.2, 4.2, 0.35), M.can, 0, 0.66, 0), label(T.mark('crystal'), 5.4, 3.6, 1.264));
    [[-2.2, -1.3], [-2.2, 1.3], [2.2, -1.3], [2.2, 1.3]].forEach(([x, z]) => add(mesh(new THREE.BoxGeometry(1.3, 0.12, 1.0), M.tin, x, 0.06, z)));
  } else if (sp.kind === 'usbc') {
    add(mesh(RB(10, 3.2, 13.2, 0.9, 3), M.shell, 0, 1.62, 0));
    // ouverture côté bord de carte (−x) et sa languette
    add(mesh(RB(0.6, 2.1, 8.6, 0.25), M.void, -4.76, 1.62, 0), mesh(new THREE.BoxGeometry(0.12, 0.55, 5.8), M.epoxy, -5.1, 1.62, 0));
    [[-3.3, -7.0], [3.3, -7.0], [-3.3, 7.0], [3.3, 7.0]].forEach(([x, z]) => add(mesh(new THREE.BoxGeometry(1.8, 0.4, 0.8), M.shell, x, 0.2, z)));
  } else if (sp.kind === 'elco') {
    add(mesh(RB(7.6, 1.0, 7.6, 0.3), M.epoxy, 0, 0.5, 0), mesh(new THREE.CylinderGeometry(3.1, 3.1, 5.4, 48), M.can, 0, 3.7, 0));
    const top = new THREE.Mesh(new THREE.CircleGeometry(3.1, 48).rotateX(-Math.PI / 2), M.elcoTop);
    top.position.y = 6.404;
    add(top);
  } else if (sp.kind === 'tactile') {
    add(mesh(RB(6.2, 0.5, 6.2, 0.2), M.epoxy, 0, 0.25, 0), mesh(RB(6.2, 0.6, 6.2, 0.25), M.shell, 0, 0.8, 0));
    const cap = mesh(new THREE.CylinderGeometry(1.65, 1.75, 1.2, 40), M.button, 0, 1.7, 0);
    g.userData.cap = cap;
    add(cap);
    [[-4.0, -2.2], [-4.0, 2.2], [4.0, -2.2], [4.0, 2.2]].forEach(([x, z]) => add(mesh(new THREE.BoxGeometry(1.8, 0.2, 1.0), M.tin, x, 0.1, z)));
  } else if (sp.kind === 'header') {
    const len = sp.n * 2.6, v = sp.vertical;
    add(mesh(RB(v ? 2.6 : len, 2.5, v ? len : 2.6, 0.18), M.plastic, 0, 1.25, 0));
    const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.64, 8.4, 0.64), M.gold, sp.n);
    const d = new THREE.Object3D();
    for (let i = 0; i < sp.n; i++) {
      const o = -len / 2 + 1.3 + i * 2.6;
      d.position.set(v ? 0 : o, 4.4, v ? o : 0); d.updateMatrix();
      pins.setMatrixAt(i, d.matrix);
    }
    pins.castShadow = true;
    add(pins);
  } else if (sp.kind === 'passive') {
    const small = sp.size === 's';
    const L = small ? 2.4 : 3.4, W = small ? 1.2 : 1.7, H = small ? 0.62 : 0.85;
    const e = Math.round(L * 10 * 0.22) / 10;
    const body = { C: M.ceramic, R: M.resistor, F: M.ferrite, D: M.ledBody }[sp.type] || M.ceramic;
    add(mesh(new THREE.BoxGeometry(L - 2 * e + 0.02, H, W), body, 0, H / 2, 0));
    [-1, 1].forEach(s => add(mesh(RB(e, H + 0.04, W + 0.04, 0.07, 1), M.tin, s * (L / 2 - e / 2), (H + 0.04) / 2, 0)));
    if (sp.type === 'R' && sp.code) add(label(T.code(sp.code), L - 2 * e - 0.1, W - 0.2, H + 0.004));
    if (sp.type === 'D') {
      const lens = new THREE.MeshStandardMaterial({ color: '#f3e6da', emissive: new THREE.Color(EMBER), emissiveIntensity: 0, roughness: 0.25 });
      const m = mesh(new THREE.BoxGeometry(L - 2 * e - 0.2, 0.16, W - 0.3), lens, 0, H + 0.08, 0);
      m.castShadow = false;
      g.userData.lens = lens;
      add(m);
    }
  }
  return g;
}

/* ---------- montage ---------- */
export async function mount(canvas, D, opts = {}) {
  const calm = !!opts.calm, tip = opts.tip || null, host = canvas.parentElement;
  const small = Math.min(innerWidth, innerHeight) < 700;

  // la sérigraphie a besoin de ses polices avant d'être dessinée
  if (document.fonts) {
    await Promise.race([
      Promise.all([document.fonts.load(`600 28px ${SANS}`), document.fonts.load(`400 12px ${MONO}`)]),
      new Promise(r => setTimeout(r, 1500))
    ]).catch(() => {});
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;              // les ombres ne bougent qu'avec la géométrie
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  await nextFrame();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(26, 1, 20, 1500);

  // lumières : une clé haute qui porte les ombres, un ciel doux
  const key = new THREE.DirectionalLight('#ffffff', 2.4);
  key.position.set(-48, 130, -40);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 20, far: 400 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.05;
  scene.add(key, key.target, new THREE.HemisphereLight('#ffffff', '#cfc9bb', 0.55));
  await nextFrame();

  // repère : carte centrée, dessus du substrat à y = 0
  const { BX, BY, BW, BH } = D.board;
  const CXb = BX + BW / 2, CYb = BY + BH / 2;
  const wx = x => (x - CXb) * K, wz = y => (y - CYb) * K;
  const W = BW * K, H = BH * K;

  const board = new THREE.Group();
  scene.add(board);

  // ombre portée sur la page
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.17 }));
  catcher.position.y = -1.9;
  catcher.receiveShadow = true;
  board.add(catcher);

  const shape = boardShape(D, wx, wz);

  // substrat FR-4
  const subGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 24 });
  subGeo.rotateX(-Math.PI / 2);
  subGeo.translate(0, -1.68, 0);
  board.add(mesh(subGeo, new THREE.MeshStandardMaterial({ color: '#b3a16c', roughness: 0.78, envMapIntensity: 0.55 })));

  // couches
  const TX = await layerTextures(D, small ? 1536 : 2048, aniso);
  const flat = layerGeometry(shape, W, H);
  const U = { etch: { value: 0 }, silk: { value: 0 }, glow: { value: new THREE.Color(EMBER).multiplyScalar(2.2) } };
  // balayage : tout ce qui est au-delà du front est jeté, le front lui-même rougeoie
  const sweep = (mat, uniform, reverse) => {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uRev = uniform;
      sh.uniforms.uGlow = U.glow;
      sh.fragmentShader = 'uniform float uRev;\nuniform vec3 uGlow;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          float sx = ${reverse ? '1.0 - vMapUv.x' : 'vMapUv.x'};
          float front = sx - (uRev * 1.08 - 0.04);
          if (front > 0.0) discard;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += uGlow * smoothstep(-0.03, 0.0, front) * step(uRev, 0.999);`);
    };
    mat.customProgramCacheKey = () => (reverse ? 'sweep-r' : 'sweep');
  };

  // cuivre : plaque pleine tant que le laser n'est pas passé, pistes gravées derrière lui
  const copperMat = new THREE.MeshStandardMaterial({ map: TX.copper, metalness: 1, roughness: 0.3, alphaTest: 0.28 });
  copperMat.onBeforeCompile = sh => {
    sh.uniforms.uRev = U.etch;
    sh.uniforms.uGlow = U.glow;
    sh.uniforms.uSheet = { value: new THREE.Color('#c98450') };
    sh.fragmentShader = 'uniform float uRev;\nuniform vec3 uGlow;\nuniform vec3 uSheet;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float front = vMapUv.x - (uRev * 1.08 - 0.04);
        if (front > 0.0) diffuseColor = vec4(uSheet, 1.0);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlow * (1.0 - smoothstep(0.0, 0.035, abs(front))) * step(uRev, 0.999);`);
  };
  copperMat.customProgramCacheKey = () => 'etch';
  const copper = new THREE.Mesh(flat, copperMat);
  copper.receiveShadow = true;
  copper.position.y = 0.012;
  board.add(copper);

  // vernis : toujours dans la passe transparente, pour pouvoir apparaître en fondu
  const maskMat = new THREE.MeshPhysicalMaterial({
    map: TX.mask, roughnessMap: TX.orm, metalnessMap: TX.orm, clearcoatMap: TX.orm,
    roughness: 1, metalness: 1, clearcoat: 0.35, clearcoatRoughness: 0.34, envMapIntensity: 0.42,
    transparent: true, opacity: 0
  });
  const maskL = new THREE.Mesh(flat, maskMat);
  maskL.castShadow = true; maskL.receiveShadow = true;
  board.add(maskL);

  const silkMat = new THREE.MeshStandardMaterial({ map: TX.silk, transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  sweep(silkMat, U.silk, true);
  const silk = new THREE.Mesh(flat, silkMat);
  silk.receiveShadow = true;
  silk.renderOrder = 1;
  silk.position.y = 0.036;
  board.add(silk);

  // barre de balayage (le « laser » de la gravure et de l'impression)
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.3, H + 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: barTexture(), color: new THREE.Color(EMBER).multiplyScalar(1.15), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  bar.visible = false;
  bar.renderOrder = 3;
  board.add(bar);
  await nextFrame();

  // matériaux des composants
  const cache = {};
  const decal = tex => new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  const T = {
    mark: k => cache[k] || (cache[k] = decal(markTexture(MARKS[k], aniso))),
    code: c => cache['r' + c] || (cache['r' + c] = decal(markTexture({ w: 34, h: 17, draw: ctx => txt(ctx, c, 0, 4, 11, '#c9cccb') }, aniso)))
  };
  const M = {
    epoxy: new THREE.MeshStandardMaterial({ color: '#17191a', roughness: 0.55 }),
    plastic: new THREE.MeshStandardMaterial({ color: '#141617', roughness: 0.62 }),
    tin: new THREE.MeshStandardMaterial({ color: '#dfe2e0', metalness: 1, roughness: 0.3 }),
    can: new THREE.MeshStandardMaterial({ color: '#cfd3d1', metalness: 1, roughness: 0.34 }),
    shell: new THREE.MeshStandardMaterial({ color: '#d5d8d6', metalness: 1, roughness: 0.27 }),
    gold: new THREE.MeshStandardMaterial({ color: '#e3bb68', metalness: 1, roughness: 0.26 }),
    void: new THREE.MeshStandardMaterial({ color: '#070909', roughness: 0.9 }),
    ceramic: new THREE.MeshStandardMaterial({ color: '#b39b74', roughness: 0.62 }),
    resistor: new THREE.MeshStandardMaterial({ color: '#141718', roughness: 0.5 }),
    ferrite: new THREE.MeshStandardMaterial({ color: '#2c2f30', roughness: 0.72 }),
    ledBody: new THREE.MeshStandardMaterial({ color: '#efe9de', roughness: 0.35 }),
    button: new THREE.MeshStandardMaterial({ color: '#1c1f20', roughness: 0.42 }),
    elcoTop: new THREE.MeshStandardMaterial({ map: elcoTopTexture(aniso), metalness: 0.85, roughness: 0.36, polygonOffset: true, polygonOffsetFactor: -2 })
  };

  const SURF = 0.03;                                   // dessus du vernis
  const partsRoot = new THREE.Group();
  board.add(partsRoot);
  const orders = [...new Set(D.parts.map(p => p.order))].sort((a, b) => a - b);
  const parts = D.parts.map(sp => {
    const g = buildPart(sp, M, T);
    g.position.set(wx(sp.x), SURF, wz(sp.y));
    g.rotation.y = -(sp.rot || 0) * Math.PI / 180;
    Object.assign(g.userData, { sp, rank: orders.indexOf(sp.order) / Math.max(1, orders.length - 1), lift: 0, hover: 0, press: 0 });
    partsRoot.add(g);
    return g;
  });
  const leds = parts.filter(g => g.userData.lens);      // D1 (PWR), D2 (STAT)
  const sw1 = parts.find(g => g.userData.sp.ref === 'SW1');

  // halos des LED + lumière d'appoint de la LED PWR
  const glowTex = glowTexture();
  const halos = leds.map(g => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: EMBER, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    s.scale.set(7, 7, 1);
    s.position.set(g.position.x, SURF + 1.4, g.position.z);
    s.renderOrder = 4;
    board.add(s);
    return s;
  });
  const ledLight = new THREE.PointLight(EMBER, 0, 26, 2);
  if (leds[0]) { ledLight.position.set(leds[0].position.x, SURF + 2.2, leds[0].position.z); board.add(ledLight); }

  // impulsions sur les bus : une tête et sa traînée
  const buses = D.traces.filter(t => t.spark).map(t => {
    const pts = t.pts.map(([x, y]) => new THREE.Vector2(wx(x), wz(y)));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    return { pts, cum, len: cum[cum.length - 1] };
  }).filter(b => b.len > 2);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const NP = calm || !buses.length ? 0 : Math.min(26, buses.length * 2), TRAIL = 3;
  const pulses = Array.from({ length: NP }, (_, i) => ({ b: buses[i % buses.length], s: rnd(), v: 12 + rnd() * 16 }));
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(NP * TRAIL * 3), pSize = new Float32Array(NP * TRAIL), pAlpha = new Float32Array(NP * TRAIL);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1));
  const pMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(EMBER) }, uScale: { value: 400 }, uOn: { value: 0 } },
    vertexShader: `attribute float aSize; attribute float aAlpha; uniform float uScale; varying float vA;
      void main() { vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOn; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.0, 0.5, d)); a = a * a * vA * uOn;
        gl_FragColor = vec4(uColor * (1.4 + 2.0 * a), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const pts3 = new THREE.Points(pGeo, pMat);
  pts3.frustumCulled = false;
  pts3.renderOrder = 5;
  if (NP) board.add(pts3);
  const busPoint = (b, s, out) => {
    s = Math.max(0, Math.min(b.len, s));
    let i = 1;
    while (i < b.cum.length - 1 && b.cum[i] < s) i++;
    const t = (s - b.cum[i - 1]) / Math.max(1e-6, b.cum[i] - b.cum[i - 1]);
    out.set(lerp(b.pts[i - 1].x, b.pts[i].x, t), SURF + 0.35, lerp(b.pts[i - 1].y, b.pts[i].y, t));
    return out;
  };

  /* ---------- état ---------- */
  let progress = 0, portrait = false, dirty = true, shadows = true, visible = true;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let rebootUntil = 0, poweredAt = -1, wasOn = null, hovered = null, tipW = 0, tipH = 0;
  const tmpV = new THREE.Vector3(), tmpBox = new THREE.Box3(), dir = new THREE.Vector3(), target = new THREE.Vector3(0, 0.6, 0);

  // cadrage : on recule jusqu'à ce que la carte (et les couches encore en l'air) tienne dans l'écran
  const box = [];
  for (const x of [-W / 2, W / 2]) for (const z of [-H / 2, H / 2]) for (const y of [-1.7, 9]) box.push(new THREE.Vector3(x, y, z));
  const fit = top => {
    box.forEach((c, i) => { if (i % 2) c.y = top; });
    let d = 220;
    for (let k = 0; k < 4; k++) {
      camera.position.copy(target).addScaledVector(dir, d);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      let m = 0;
      for (const c of box) {
        tmpV.copy(c).applyMatrix4(board.matrixWorld).project(camera);
        m = Math.max(m, Math.abs(tmpV.x) / (portrait ? 0.9 : 0.86), Math.abs(tmpV.y) / (portrait ? 0.72 : 0.76));
      }
      d *= m;
    }
    return d;
  };

  function layout(now) {
    const p = progress;
    board.rotation.y = portrait ? -Math.PI / 2 : 0;
    board.updateMatrixWorld();

    // caméra : de rasante à trois-quarts haute, au fil de l'assemblage
    const e = eIO(clamp01(p / 0.9));
    const az = THREE.MathUtils.degToRad(lerp(-32, 6, e) + ptr.x * 5);
    const el = THREE.MathUtils.degToRad(lerp(portrait ? 36 : 23, portrait ? 66 : 54, e) - ptr.y * 4);
    dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const md = eOut(seg(p, ...PH.maskDown));
    const d = fit(lerp(26, 9, md)) * lerp(1.04, 1, e);
    camera.position.copy(target).addScaledVector(dir, d);
    camera.lookAt(target);

    // cuivre : gravé sur place par le balayage ; caché une fois sous le vernis
    U.etch.value = eIO(seg(p, ...PH.etch));
    copper.visible = md < 1;

    // vernis : apparaît au-dessus, puis descend recouvrir le cuivre
    const mi = seg(p, ...PH.maskIn);
    maskL.visible = mi > 0;
    maskMat.opacity = mi;
    maskL.position.y = lerp(24, 0.024, md);

    // sérigraphie : second balayage, en sens inverse
    U.silk.value = eIO(seg(p, ...PH.silk));
    silk.visible = U.silk.value > 0;

    // barre du laser
    const etching = U.etch.value > 0 && U.etch.value < 1, printing = U.silk.value > 0 && U.silk.value < 1;
    bar.visible = etching || printing;
    if (etching) bar.position.set(lerp(-W / 2, W / 2, U.etch.value * 1.08 - 0.04), copper.position.y + 0.06, 0);
    else if (printing) bar.position.set(lerp(W / 2, -W / 2, U.silk.value * 1.08 - 0.04), silk.position.y + 0.06, 0);

    // composants : posés un à un, dans l'ordre du montage
    const [a, b] = PH.parts, span = b - a - 0.06;
    parts.forEach(g => {
      const u = g.userData, t0 = a + u.rank * span, k = seg(p, t0, t0 + 0.06);
      g.visible = k > 0;
      g.position.y = SURF + lerp(16, 0, eOut(k)) + u.lift * 1.3;
      if (u.cap) u.cap.position.y = 1.7 - u.press * 0.32;
    });

    // alimentation
    const on = p >= PH.power && now >= rebootUntil;
    if (on && poweredAt < 0) poweredAt = now;
    if (!on) poweredAt = -1;
    const age = on ? (now - poweredAt) / 1000 : 0;
    const pwr = on ? clamp01(age / 0.15) : 0;
    const stat = on && age > 0.5 ? (calm ? 1 : (Math.floor((age - 0.5) / 0.8) % 2 === 0 ? 1 : 0)) : 0;
    [pwr, stat].forEach((v, i) => {
      if (!leds[i]) return;
      leds[i].userData.lens.emissiveIntensity = v * 3.2;
      halos[i].material.opacity = v * 0.85;
    });
    ledLight.intensity = pwr * 6;
    pMat.uniforms.uOn.value = on ? clamp01((age - 0.35) / 0.6) : 0;
    if (on !== wasOn) {
      wasOn = on;
      host.classList.toggle('is-live', on);
      if (opts.onPower) opts.onPower(on, now < rebootUntil);
    }
    // après l'allumage : rendu continu tant que quelque chose bouge (impulsions, LED qui clignote)
    return on && (NP > 0 || !calm || age < 1.2);
  }

  function stepPulses(dt) {
    if (!NP) return;
    pulses.forEach((q, i) => {
      q.s += q.v * dt / q.b.len;
      if (q.s > 1) { q.b = buses[Math.floor(rnd() * buses.length)]; q.s = 0; q.v = 12 + rnd() * 16; }
      for (let k = 0; k < TRAIL; k++) {
        const j = i * TRAIL + k;
        busPoint(q.b, q.s * q.b.len - k * 0.9, tmpV);
        pPos[j * 3] = tmpV.x; pPos[j * 3 + 1] = tmpV.y; pPos[j * 3 + 2] = tmpV.z;
        const fade = Math.min(1, q.s * 8, (1 - q.s) * 8);
        pSize[j] = 1.25 - k * 0.32;
        pAlpha[j] = fade * (1 - k * 0.32);
      }
    });
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.aSize.needsUpdate = true;
    pGeo.attributes.aAlpha.needsUpdate = true;
  }

  /* ---------- survol et clic ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const partOf = o => { while (o && o.parent !== partsRoot) o = o.parent; return o || null; };
  const ready = () => progress >= PH.parts[1];
  function pick(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(partsRoot.children, true)[0];
    return hit ? partOf(hit.object) : null;
  }
  function setHover(g) {
    if (hovered === g) return;
    if (hovered) hovered.userData.hover = 0;
    hovered = g;
    if (g) g.userData.hover = 1;
    canvas.style.cursor = g && g === sw1 ? 'pointer' : '';
    if (!tip) return;
    const info = g && INFO[g.userData.sp.ref];
    if (!info) { tip.classList.remove('is-on'); return; }
    tip.innerHTML = `<b>${g.userData.sp.ref}</b><span>${info[0]}</span><em>${info[1]}</em>`;
    tip.classList.add('is-on');
    tipW = tip.offsetWidth; tipH = tip.offsetHeight;
    placeTip();
  }
  // bulle au-dessus du composant entier (sa boîte projetée à l'écran), gardée dans le cadre
  function placeTip() {
    if (!tip || !hovered) return;
    tmpBox.setFromObject(hovered);
    const r = canvas.getBoundingClientRect();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      tmpV.set(i & 1 ? tmpBox.max.x : tmpBox.min.x, i & 2 ? tmpBox.max.y : tmpBox.min.y, i & 4 ? tmpBox.max.z : tmpBox.min.z).project(camera);
      const sx = (tmpV.x + 1) / 2 * r.width, sy = (1 - tmpV.y) / 2 * r.height;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    const x = Math.max(12, Math.min(r.width - tipW - 12, (x0 + x1) / 2 - tipW / 2));
    const y = y0 - tipH - 12 < 12 ? y1 + 12 : y0 - tipH - 12;
    tip.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    if (!calm) { ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1; ptr.ty = ((e.clientY - r.top) / r.height) * 2 - 1; }
    setHover(ready() ? pick(e.clientX, e.clientY) : null);
  });
  canvas.addEventListener('pointerleave', () => { ptr.tx = 0; ptr.ty = 0; setHover(null); });
  canvas.addEventListener('click', e => {
    if (!ready()) return;
    const g = pick(e.clientX, e.clientY);
    setHover(g);
    if (g && g === sw1) reboot();
  });

  function reboot() {
    if (!sw1) return;
    sw1.userData.press = 1;
    setTimeout(() => { sw1.userData.press = 0; dirty = shadows = true; }, 180);
    rebootUntil = performance.now() + 900;
    dirty = shadows = true;
  }

  /* ---------- taille, visibilité, boucle ---------- */
  function resize() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    portrait = w / h < 0.9;
    pMat.uniforms.uScale.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    dirty = shadows = true;
  }
  new ResizeObserver(resize).observe(host);
  resize();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; dirty = true; }).observe(canvas);

  layout(performance.now());
  await nextFrame();
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  else renderer.compile(scene, camera);
  // grandes textures envoyées au GPU une par image, pour ne pas bloquer le scroll
  for (const t of [TX.copper, TX.mask, TX.orm, TX.silk]) { await nextFrame(); renderer.initTexture(t); }
  await nextFrame();

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || document.hidden) return;
    let moving = dirty;
    // parallaxe douce
    const k = 1 - Math.pow(0.02, dt);
    if (Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 1e-4) { ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k; moving = true; }
    // composant soulevé au survol
    parts.forEach(g => {
      const u = g.userData;
      if (Math.abs(u.hover - u.lift) > 1e-3) { u.lift += (u.hover - u.lift) * Math.min(1, dt * 12); moving = shadows = true; }
    });
    if (layout(now)) { stepPulses(dt); moving = true; }
    if (now < rebootUntil + 100) moving = true;
    if (!moving) return;
    if (shadows) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    placeTip();
    dirty = shadows = false;
  }
  requestAnimationFrame(frame);

  return {
    steps: STEPS,
    setProgress(p) {
      p = clamp01(p);
      if (p === progress) return;
      progress = p;
      if (!ready()) setHover(null);
      dirty = shadows = true;
    },
    reboot
  };
}
