/* =========================================================
   L'oscilloscope de l'entrée, en volume. Chaque commande de la façade agit
   sur l'appareil de scope-core.js : on tourne (glisser), on clique, on lit.
   ========================================================= */
import { THREE, M, C, V, PI, TAU, box, cyl, mesh, group, torus, tube, knob, bnc, label, led, cable, damp, canvasTex, halo } from './kit.js';
import { SIGNALS, fmtV, fmtT } from './scope-core.js';

export const W = 15.4, H = 7.8, D = 5.2;
const SX = -3.05, SY = 0.42, SW = 8.3, SH = SW * 0.64;       // écran, en repère façade
export const EYE = V(SX, H / 2 + 0.5 + SY, D / 2);           // centre de l'écran, repère monde

export function buildScope(S, sc) {
  const tex = new THREE.CanvasTexture(sc.c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = new THREE.Group();                             // repère de la façade : (0,0) au centre
  face.position.set(0, H / 2 + 0.5, D / 2);
  const put = (o, x, y, z = 0) => { o.position.set(x, y, z); face.add(o); return o; };

  // coque
  const body = box(W, H, D - 0.3, M.shell, 0.42); body.position.y = 0.5; S.add(body);
  const front = box(W - 0.25, H - 0.25, 0.34, M.white, 0.16); front.position.set(0, 0.625, D / 2 - 0.2); S.add(front);
  const belt = box(W + 0.03, 0.05, D - 0.3, M.ash, 0.02); belt.position.y = 0.5 + H * 0.5; S.add(belt);
  [-1, 1].forEach(a => [-1, 1].forEach(b => { const f = cyl(0.42, 0.5, M.rubber); S.add(f, a * (W / 2 - 1.2), 0, b * (D / 2 - 0.9)); }));
  const h = torus(1, 0.2, M.graph, PI, 40); h.scale.set(W * 0.34, 1.5, 1); S.add(h, 0, H + 0.42, 0);
  [-1, 1].forEach(k => S.add(cyl(0.34, 0.5, M.ink), k * W * 0.34, H + 0.2, 0));
  const vents = []; for (let i = 0; i < 9; i++) { const v = box(0.05, 0.16, 2.6, M.graph, 0.02); v.position.set(W / 2 - 0.01, H * 0.42 + i * 0.36, 0); S.add(v); }

  // écran
  put(box(SW + 0.75, SH + 0.8, 0.26, M.ink, 0.2), SX, SY - (SH + 0.8) / 2, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); put(scr, SX, SY, 0.14);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(SW + 0.3, SH + 0.3), new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.16, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.2 })); put(gl, SX, SY, 0.16);
  put(label('KT-144', 0.34, { weight: 600, align: 'left' }), SX - SW / 2 - 0.2, SY - SH / 2 - 0.72, 0.02);
  put(label('oscilloscope 2026', 0.25, { align: 'left', opacity: 0.55 }), SX - SW / 2 + 1.45, SY - SH / 2 - 0.72, 0.02);
  const pw = led(0.09); pw.rotation.x = PI / 2; put(pw, SX + SW / 2 + 0.05, SY - SH / 2 - 0.72, 0.0); pw.userData.set(1);

  // filets de façade
  const rule = (x, y, w, hh) => put(box(w, hh, 0.012, M.mistLine || (M.mistLine = new THREE.MeshBasicMaterial({ color: '#b9b7ae' })), 0.004), x, y - hh / 2, 0.0);
  rule(4.55, 1.02, 5.2, 0.02); rule(4.55, -1.62, 5.2, 0.02);
  const K = {};
  const ctl = (name, k, x, y, txt, tip, act) => {
    put(k, x, y, 0); K[name] = k; k.userData.ang = 0; k.userData.to = 0;
    k.userData.grab = d => act(d > 0 ? 1 : -1, Math.abs(d));
    S.pick(k, (o, pt) => { const l = k.worldToLocal(pt.clone()); act(l.x < 0 ? -1 : 1, 1); }, tip);
    if (txt) put(label(txt, 0.27), x, y - k.userData.r - 0.4, 0.012);
    return k;
  };
  const mk = (r, hh, o) => { const k = knob(r, hh, o); k.userData.r = r; return k; };
  const turn = (n, d) => { K[n].userData.to -= d * 0.46; };
  const rep = f => (d, n) => { for (let i = 0; i < n; i++) f(d); };
  ctl('src', mk(0.72, 0.62, { mat: M.ember }), 3.35, 2.4, '', () => `sonde : ${sc.s.name} — tournez pour changer de signal`, rep(d => { sc.source(sc.src + d); }));
  ctl('v', mk(0.56, 0.5), 2.75, -0.05, 'V/div', () => `calibre : ${fmtV(sc.v)} par division`, rep(d => { sc.vdiv(d); turn('v', d); }));
  ctl('h', mk(0.56, 0.5), 4.62, -0.05, 's/div', () => `base de temps : ${fmtT(sc.h)} par division`, rep(d => { sc.tdiv(d); turn('h', d); }));
  ctl('l', mk(0.44, 0.44), 6.35, -0.05, 'seuil', () => 'seuil de déclenchement', rep(d => { sc.level(d); turn('l', d); }));
  // couronne de la sonde : un voyant par signal, allumé une fois le signal lu
  const ring = SIGNALS.map((s, i) => { const a = PI * 0.5 - i / 8 * TAU, l = led(0.075, C.ember, 0.55); l.rotation.x = PI / 2; put(l, 3.35 + Math.cos(a) * 1.16, 2.4 + Math.sin(a) * 1.16, 0.0); return l; });

  // touches
  const key = (x, y, w, txt, mat, dark, tip, fn) => {
    const g = group(); const cap = box(w, 0.5, 0.26, mat, 0.09); cap.position.set(0, -0.25, 0.1); g.add(cap);
    const l = label(txt, 0.23, { color: dark ? C.ink : C.bone, weight: 600 }); l.position.z = 0.24; g.add(l);
    put(g, x, y, 0); g.userData.z = 0; S.pick(g, () => { g.userData.z = -0.13; fn(); }, tip); return g;
  };
  const kA = key(5.98, 2.86, 1.7, 'autoset', M.ink, false, 'règle tout automatiquement', () => sc.autoset());
  const kR = key(5.98, 2.1, 1.7, 'run/stop', M.ash, true, 'fige ou relance l’image', () => sc.toggle());

  // entrées BNC, sonde branchée, câble qui part vers la suite de la visite
  ['CH1', 'CH2', 'CH3'].forEach((n, i) => { put(bnc(), 2.75 + i * 1.32, -2.42, 0); put(label(n, 0.22, { opacity: 0.8 }), 2.75 + i * 1.32, -3.06, 0.012); });
  put(cyl(0.13, 0.3, M.steel, { axis: 'z' }), 6.75, -2.42, 0.15); put(label('⏚', 0.3), 6.75, -2.98, 0.012);
  const plug = group(cyl(0.3, 0.9, M.ink, { axis: 'z' }), cyl(0.33, 0.2, M.ember, { axis: 'z' })); plug.children[1].position.z = -0.2; put(plug, 2.75, -2.42, 1.0);
  const y0 = H / 2 + 0.5 - 2.42, z0 = D / 2 + 1.35;
  const wire = cable([[2.75, y0, z0], [2.85, y0 - 0.3, z0 + 0.9], [3.3, 0.5, z0 + 2.1], [5.2, 0.13, z0 + 3.2], [9, 0.13, z0 + 2.2], [14, 0.13, z0 + 3.6], [24, 0.13, z0 + 2], [44, 0.13, z0 + 6]], 0.13, { k: 34 });
  S.add(wire);
  S.g.add(face);

  sc.on((_, why) => {
    if (why === 'src') K.src.userData.to = -sc.src / 8 * TAU;
    if (why === 'auto') { ['v', 'h', 'l'].forEach(n => { K[n].userData.to -= 1.6; }); }
    ring.forEach((l, i) => l.userData.set(sc.seen.has(SIGNALS[i].id) ? (i === sc.src ? 1 : 0.55) : 0));
  });
  sc.on(() => {}); ring[0].userData.set(1);
  S.on((t, p, dt) => {
    // la molette de la sonde prend toujours le plus court chemin
    const s = K.src.userData; s.ang = damp(s.ang, s.ang + Math.atan2(Math.sin(s.to - s.ang), Math.cos(s.to - s.ang)), 12, dt); K.src.userData.rot.rotation.z = s.ang;
    ['v', 'h', 'l'].forEach(n => { const u = K[n].userData; u.ang = damp(u.ang, u.to, 14, dt); u.rot.rotation.z = u.ang; });
    [kA, kR].forEach(k => { k.userData.z = damp(k.userData.z, 0, 9, dt); k.children[0].position.z = 0.1 + k.userData.z; k.children[1].position.z = 0.24 + k.userData.z; });
    wire.userData.pulse(sc.run ? (t * 0.16) % 1.3 - 0.1 : -1);
    if (!S.last || t - S.last > 1 / 30 || t < S.last) { S.last = t; sc.draw(t * 1000); tex.needsUpdate = true; }
  });
  S.R = 13; S.at = V(1, 3, 1);
  return { K };
}
