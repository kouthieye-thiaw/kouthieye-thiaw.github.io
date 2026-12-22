/* =========================================================
   Une scène 3D par projet. Chaque visite a une vue d'ensemble puis trois
   étapes ; cams = une position de caméra par étape [px, py, pz, lx, ly, lz].
   Les textes reprennent les faits des fiches de data.js.
   ========================================================= */
import {
  THREE, M, C, V, PI, TAU, MONO, SANS, box, cyl, mesh, group, sphere, torus, tube, lathe, many, plate, label, screen, canvasTex, grid2d, curve2d, text2d,
  led, halo, waves, cable, chip, smds, elco, resistor, header, usb, button, pcb, on, knob, bnc, instrument, laptop, motorDC, motorAC, conveyor, carton, wheel, module, hb9cv, seven,
  clamp, lerp, seg, ease, eOut, damp, rng
} from './kit.js';

/* ---------- outils ---------- */
const O = new THREE.Object3D();
/** histogramme animé : f(i / n, t) → hauteur ; un ruban de signal en volume */
const bars = (S, n, len, f, { w = 0.6, d = 0.5, mat = M.ember } = {}) => {
  const step = len / n, m = new THREE.InstancedMesh(new THREE.BoxGeometry(step * w, 1, d).translate(0, 0.5, 0), mat, n);
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  S.on((t, p) => { for (let i = 0; i < n; i++) { const h = f(i / (n - 1), t, p, i); O.position.set((i - (n - 1) / 2) * step, h < 0 ? h : 0, 0); O.rotation.set(0, 0, 0); O.scale.set(1, Math.max(0.02, Math.abs(h)), 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; });
  return m;
};
/** grains de signal qui suivent une courbe */
const flow = (S, pts, n = 5, { r = 0.11, speed = 0.25, mat = M.glow, on: gate } = {}) => {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', 0.4), m = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 14, 10), mat, n), q = V(0, 0, 0); m.frustumCulled = false;
  S.on((t, p) => { const g = gate ? gate(t, p) : 1; for (let i = 0; i < n; i++) { const k = (t * speed + i / n) % 1; c.getPointAt(k, q); O.position.copy(q); O.rotation.set(0, 0, 0); O.scale.setScalar(Math.max(0.001, Math.min(1, k * 8, (1 - k) * 8) * g)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; });
  return m;
};
const tray = (S, w = 16, d = 11) => { const b = box(w, 0.3, d, M.white, 0.14); b.position.y = 0; S.g.add(b); return 0.3; };
const wireTo = (S, x, y, z) => S.wire([[-46, 0.12, -34], [-22, 0.12, -17], [-11, 0.12, -8], [lerp(-11, x, 0.6), 0.2, lerp(-8, z, 0.6)], [x, y, z]]);
const nano = () => on(pcb(2.6, 1.2, { seed: 31, holes: false, r: 0.08 }), [chip(0.7, 0.7, 4, '', { quad: true, h: 0.16 }), 0.2, 0], [usb(), -1, 0, -PI / 2]);
const raspberry = () => on(pcb(4.6, 3, { seed: 19, r: 0.25 }), [chip(1.1, 1.1, 5, '', { quad: true, h: 0.2, mat: M.steel }), -0.4, 0], [header(12, 2), 0, -1.15], [usb(), 1.75, 0.8, PI / 2], [usb(), 1.75, -0.5, PI / 2], [chip(0.7, 0.9, 4, '', { h: 0.18 }), 0.9, 0.3], [smds([[-1.7, 0, 0.8], [-1.7, 0, 0.2], [0.2, 0, 1.1], [0.7, 0, 1.1]]), 0, 0]);
const stm = (S, txt = 'STM32') => { const b = on(pcb(5, 3.6, { seed: 53 }), [chip(1.4, 1.4, 6, txt, { quad: true, h: 0.26 }), 0, 0], [header(10), 0, -1.45], [header(10), 0, 1.45], [usb(), -2.1, 0, -PI / 2], [smds([[1.3, 0, 0.8], [1.3, 0, 0.3], [-1.2, 0, 0.9], [-1.2, 0, -0.8]]), 0, 0]); const l = led(0.1); l.position.set(1.9, 0.16, 0.6); b.add(l); S.on(t => l.userData.set(Math.sin(t * 6) > 0 ? 1 : 0.1)); return b; };
const beep = (f, dur = 0.28, type = 'square') => { try { const a = beep.c || (beep.c = new (window.AudioContext || window.webkitAudioContext)()); a.resume(); const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.045, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0008, a.currentTime + dur); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur); } catch (e) { /* audio indisponible */ } };
const sheet2d = (x, W, H, title, rows) => { x.fillStyle = C.bone; x.fillRect(0, 0, W, H); x.fillStyle = C.ink; x.fillRect(0, 0, W, H * 0.2); text2d(x, title, W * 0.06, H * 0.105, H * 0.1, C.bone); rows.forEach((r, i) => { const y = H * (0.3 + i * 0.145); text2d(x, r, W * 0.06, y, H * 0.085, i ? '#33403f' : C.ember); x.fillStyle = 'rgba(0,16,17,.14)'; x.fillRect(W * 0.06, y + H * 0.065, W * 0.88, 1.5); }); };

export const TOURS = {
  /* ---------------- ligne de tri ---------------- */
  tri: {
    stops: [['Peser', 'Le carton s’arrête sur la balance : signal 0–10 V, une seconde de temporisation, puis classement à 450 et 625.'],
      ['Trier', 'Un Grafcet à 5 étapes n’admet qu’un carton à la fois ; le trieur l’envoie à gauche, à droite ou tout droit.'],
      ['Commander', '37 réseaux Ladder sous CODESYS, une liaison Modbus TCP avec Factory I/O et 6 folios de schéma électrique.']],
    build(S) {
      S.R = 13; S.at = V(0, 1, 0); const y = 1.8;
      const a = conveyor(7.4, 2.4, y), b = conveyor(5, 2.4, y), l = conveyor(4, 2.4, y), r = conveyor(4, 2.4, y);
      S.add(a, -6.6, 0, 0); S.add(b, 6.4, 0, 0); S.add(l, 2.4, 0, -3.9, PI / 2); S.add(r, 2.4, 0, 3.9, PI / 2);
      const pl = box(2.5, 0.22, 2.5, M.steel, 0.05); S.add(pl, -1.5, y - 0.24, 0); S.add(box(2, y - 0.3, 2, M.graph, 0.08), -1.5, 0, 0); S.add(box(2.6, y - 0.1, 2.6, M.graph, 0.1), 2.4, 0, 0);
      const wh = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) wh.push([1.6 + i * 0.4, y - 0.04, -0.8 + j * 0.4]); const wheels = many(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 16).rotateX(PI / 2), M.ember, wh); S.g.add(wheels);
      let kg = 0, cls = 0; const N = [0, 0, 0];
      const pole = cyl(0.12, 3, M.iron); S.add(pole, -1.5, 0, -1.9); const sc = screen(2.5, 1.25, (x, W, H) => { text2d(x, kg.toFixed(1).replace('.', ','), W * 0.72, H * 0.42, H * 0.46, C.ember, 'right'); text2d(x, 'kg', W * 0.78, H * 0.48, H * 0.2); text2d(x, `petits ${N[0]}  moyens ${N[1]}  grands ${N[2]}`, W * 0.06, H * 0.82, H * 0.094, 'rgba(252,251,248,.7)'); }, { fps: 12, px: 420 });
      const fr = box(2.8, 1.55, 0.25, M.ink, 0.1); fr.position.set(-1.5, 3, -1.95); S.g.add(fr); S.add(sc, -1.5, 3.78, -1.81);
      const gate = box(0.14, 1.2, 2.2, M.ember, 0.05); gate.position.set(-3.1, y, 0); S.g.add(gate);
      const cab = group(box(3.4, 4.6, 1.3, M.shell, 0.1)), rail = box(2.9, 0.1, 0.1, M.steel, 0.02); rail.position.set(0, 2.2, 0.66); cab.add(rail); const plc = module(1.6, 1.3, 0.5, { mat: M.graph, lamp: true, name: '' }), br = module(0.6, 1.3, 0.5, { lever: M.ember }), km = module(0.55, 1.3, 0.5, {}); plc.position.set(-0.6, 1.6, 0.9); br.position.set(0.55, 1.6, 0.9); km.position.set(1.15, 1.6, 0.9); cab.add(plc, br, km); const cl = label('TM241CE24R', 0.26); cl.position.set(-0.6, 3.3, 0.66); cab.add(cl); S.add(cab, -7, 0, -5, 0.35);
      const K = [[8, 0.95], [10, 1.2], [15, 1.5]].map(([w, s]) => { const c = carton(s, w + ' kg'); c.visible = false; S.g.add(c); return c; });
      const T = 7; let last = -1;
      S.on((t, p, dt) => {
        const n = Math.floor(t / T), k = (t / T) % 1 * T, i = [0, 2, 1][n % 3], c = K[i]; K.forEach((o, j) => { o.visible = j === i; }); cls = i;
        let x = -10, z = 0;
        if (k < 2) x = lerp(-10, -1.5, k / 2); else if (k < 3.4) x = -1.5; else if (k < 4.3) x = lerp(-1.5, 2.4, (k - 3.4) / 0.9); else { const q = clamp((k - 4.3) / 1.6); if (i === 1) x = lerp(2.4, 8.4, q); else { x = 2.4; z = (i ? 1 : -1) * lerp(0, 5.4, q); } }
        c.position.set(x, y + 0.01, z); c.scale.setScalar(Math.min(1, k * 4, (T - 0.7 - k) * 3) > 0.02 ? Math.min(1, k * 4, (T - 0.7 - k) * 3) : 0.001);
        kg = k > 2 && k < 3.6 ? [8, 10, 15][i] * eOut(clamp((k - 2) * 2)) : k >= 3.6 && k < 4 ? 0 : kg > 0 && k > 3.6 ? 0 : kg; if (k > 4.3 && last !== n) { last = n; N[i]++; }
        gate.position.y = damp(gate.position.y, k < 1.35 ? y - 1.3 : y, 9, dt); wheels.rotation.y = 0; plc.userData.lamp.userData.set(k > 2 && k < 3.4 ? 1 : 0.2);
        const v = k < 2 || (k > 3.4 && k < 4.3) ? 4 : 0; a.userData.run(dt * v); [b, l, r].forEach((o, j) => o.userData.run(dt * (k > 4.3 && [1, 0, 2][j] === i ? 3.6 : 0) * (j === 2 ? -1 : 1) * (j ? -1 : 1)));
      });
      return { cams: [[-6, 11, 20, 0.6, 1.4, 0], [-4.5, 5, 9, -1.5, 2.4, 0], [9, 8.5, 9.5, 2.6, 1.8, 0], [-9.5, 4.6, 6.5, -6.4, 2.4, -4]] };
    }
  },

  /* ---------------- module joueur JRC ---------------- */
  jrc: {
    stops: [['Jouer', 'Une LED s’allume : cliquez vite sur le bouton de la même couleur. Le chronomètre compte en millisecondes, comme sur la vraie carte.'],
      ['Dialoguer', 'ATmega328P et convertisseur USB-série CY7C65213 : le PC envoie des trames, la carte répond par le temps de réaction.'],
      ['Prouver', '89 mA mesurés sous 5,15 V, pour moins de 100 mA exigés ; 80 × 80 mm à ± 0,5 mm.']],
    build(S) {
      S.R = 9; S.at = V(0, 0, 0);
      const col = ['#ff3b1f', '#ffb020', '#2f7dff', '#2fbf6b'], bd = pcb(8, 8, { seed: 61, text: 'EQ15', res: 1280 }); bd.position.y = 0.5; S.g.add(bd); [[-3.5, -3.5], [3.5, -3.5], [3.5, 3.5], [-3.5, 3.5]].forEach(([x, z]) => S.add(cyl(0.2, 0.5, M.gold, { seg: 6 }), x, 0, z));
      const st = { i: -1, t0: 0, next: 1.4, ms: null, best: null, wait: true }; let now = 0;
      const pos = [[-2.6, 2.1], [-0.9, 2.1], [0.9, 2.1], [2.6, 2.1]];
      const L = pos.map(([x, z], i) => { const l = led(0.24, col[i], 3); l.position.set(x, 0.66, z - 1.75); S.g.add(l); return l; });
      const B = pos.map(([x, z], i) => { const b = button(0.44, new THREE.MeshStandardMaterial({ color: col[i], roughness: 0.45, envMapIntensity: 0.4 }), 1.25); b.position.set(x, 0.66, z); S.g.add(b); b.userData.d = 0;
        return S.pick(b, () => { b.userData.d = 0.16; if (st.i === i) { st.ms = Math.round((now - st.t0) * 1000); st.best = Math.min(st.best || 1e9, st.ms); st.i = -1; st.next = now + 0.9 + Math.random() * 1.6; beep(880); } else { st.ms = -1; beep(110, 0.35); } }, 'appuyer'); });
      on(bd, [chip(1.7, 1.7, 8, 'ATmega\n328P', { quad: true, h: 0.24 }), -0.3, -1.5], [chip(1.1, 1.3, 6, '', { h: 0.2 }), -2.5, -1.7], [usb(), 0, -3.6, PI], [smds([[1.4, 0, -2.2], [1.4, 0, -1.7], [1.4, 0, -1.2], [-1.8, 0, -0.4, 1.57], [0.9, 0, -0.35], [2.4, 0, -0.35]]), 0, 0]);
      const bz = group(cyl(0.72, 0.62, M.ink), cyl(0.16, 0.64, M.rubber)); bz.position.set(2.7, 0.66, -2.2); S.g.add(bz);
      const scr = instrument({ w: 6.4, h: 3.2, d: 0.9, shell: M.graph, knobs: 0, ports: 0, sw: 0.93, title: '', draw: (x, W, H) => { text2d(x, st.i >= 0 ? 'appuyez !' : 'temps de réaction', 22, 32, 24); text2d(x, st.i >= 0 ? String(Math.round((now - st.t0) * 1000)) : st.ms === null ? '---' : st.ms < 0 ? 'raté' : String(st.ms), W - 74, H * 0.56, H * 0.46, C.ember, 'right'); text2d(x, 'ms', W - 62, H * 0.64, 28); text2d(x, st.best ? `meilleur ${st.best} ms` : 'résolution 1 ms', 22, H - 24, 20, 'rgba(252,251,248,.6)'); } }); S.add(scr, 0.4, 0, -7.2, 0);
      S.wire([[-46, 0.12, -34], [-22, 0.12, -18], [-9, 0.12, -10], [-3, 0.12, -9.4], [0, 0.4, -6], [0, 0.88, -4.4]], 0.14);
      S.on((t, p, dt) => { now = t; if (st.i < 0 && t > st.next) { st.i = Math.floor(Math.random() * 4); st.t0 = t; } if (st.i >= 0 && t - st.t0 > 6) { st.i = -1; st.next = t + 1; } L.forEach((l, i) => l.userData.set(i === st.i ? 1 : 0)); B.forEach(b => { b.userData.d = damp(b.userData.d, 0, 10, dt); b.userData.cap.position.y = 0.36 - b.userData.d; }); });
      return { cams: [[-7, 9, 15, 0.2, 1, -1.4], [0.5, 8.5, 11.5, 0, 0.9, 0], [-6, 4.6, -1.5, -0.9, 0.7, -1.7], [2, 15, 5, 0, 0.6, -0.6]] };
    }
  },

  /* ---------------- stage Exail ---------------- */
  exail: {
    stops: [['Filtrer', 'Alimentation à découpage 600 W, puis carte filtre en π : les rails +18, −18, +6 et −6 V sortent bas bruit.'],
      ['Refroidir', 'Fusible 4 A et ventilateur 47 m³/h : l’air ne s’échauffe que d’environ 3,8 °C.'],
      ['Synthétiser', 'Un DDS AD9959 piloté en SPI par une Raspberry Pi : quatre sorties RF, 110 MHz mesurés à −5,9 dBm.']],
    build(S) {
      S.R = 12; S.at = V(0, 1, 0);
      const ch = new THREE.Group(); ch.add(box(9.4, 0.18, 6.4, M.steel, 0.05)); const fp = box(9.4, 2.5, 0.14, M.shell, 0.04); fp.position.set(0, 0, 3.15); ch.add(fp); const bs = new THREE.Shape(); bs.moveTo(-4.7, 0); bs.lineTo(4.7, 0); bs.lineTo(4.7, 2.5); bs.lineTo(-4.7, 2.5); const bh = new THREE.Path(); bh.absarc(3.5, 1.35, 0.95, 0, TAU, true); bs.holes.push(bh); ch.add(mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.14, bevelEnabled: false, curveSegments: 40 }), M.steel, 0, 0, -3.22)); [-4.65, 4.65].forEach(x => { const b = box(0.14, 2.5, 6.2, M.steel, 0.04); b.position.set(x, 0, 0); ch.add(b); }); S.add(ch, -2.6, 0.1, 0);
      const sm = box(3.1, 1.5, 4.6, M.graph, 0.08); sm.position.set(-2.7, 0.2, -0.3); ch.add(sm); const vents = []; for (let i = 0; i < 10; i++) vents.push([-3.9 + i * 0.27, 1.7, -0.3]); ch.add(many(new THREE.BoxGeometry(0.1, 0.03, 3.6), M.rubber, vents)); const sl = label('600 W', 0.44, { flat: true, color: C.bone }); sl.position.set(-2.7, 1.73, 1.72); ch.add(sl);
      const fb = pcb(3.6, 4.6, { seed: 71 }); fb.position.set(1.2, 0.4, -0.3); const toro = z => { const g = new THREE.Group(); const c = torus(0.46, 0.2, M.iron); g.add(c); const w = []; for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; w.push([Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0, 0, 0, a]); } g.add(many(new THREE.TorusGeometry(0.235, 0.045, 8, 20).rotateX(PI / 2), M.copper, w)); g.rotation.x = -PI / 2; g.position.set(0, 0.42, z); return g; };
      [-1.5, -0.5, 0.5, 1.5].forEach(z => on(fb, [elco(0.36, 0.95), -1.2, z], [elco(0.36, 0.95), 1.2, z], [toro(0), 0, z])); ch.add(fb);
      const fan = group(torus(0.98, 0.1, M.ink), cyl(0.3, 0.3, M.ink, { axis: 'z' })), bl = new THREE.Group(); for (let i = 0; i < 7; i++) { const b = box(0.36, 0.72, 0.04, M.graph, 0.02), h = new THREE.Group(); b.position.y = 0.24; b.rotation.y = 0.6; h.add(b); h.rotation.z = i / 7 * TAU; bl.add(h); } fan.add(bl); fan.position.set(3.5, 1.35, -3.15); ch.add(fan);
      const V4 = [['+18', M.ember], ['−18', M.ink], ['+6', M.ember], ['−6', M.ink]].map(([n, m], i) => { const g = group(cyl(0.24, 0.5, m, { axis: 'z' }), cyl(0.12, 0.7, M.gold, { axis: 'z' })), x = 0.3 + i * 1.12; g.position.set(x, 1.05, 3.4); ch.add(g); const t = label(n + ' V', 0.32, { weight: 600 }); t.position.set(x, 1.68, 3.225); ch.add(t); const l = led(0.09); l.rotation.x = PI / 2; l.position.set(x, 2.08, 3.22); ch.add(l); return l; });
      const sw = box(0.7, 1, 0.3, M.ink, 0.06); sw.position.set(-3.7, 0.7, 3.25); ch.add(sw);
      const R = rng(5), an = instrument({ w: 6.4, h: 3.5, d: 3, title: 'analyseur de spectre', knobs: 2, ports: 1, sw: 0.62, draw: (x, W, H, t) => { grid2d(x, W, H); curve2d(x, W, u => H * 0.86 - R() * H * 0.05 - Math.exp(-((u - 0.5) ** 2) * 9000) * H * 0.62 - Math.exp(-((u - 0.82) ** 2) * 9000) * H * 0.14, C.ember, 3, 220); text2d(x, '110 MHz', W * 0.54, H * 0.18, 24); text2d(x, '−5,9 dBm', W * 0.54, H * 0.31, 20, C.ember); } }); S.add(an, 7, 0, -2.4, -0.36);
      const rp = raspberry(); S.add(rp, 6.4, 0.1, 3.2, -0.2); S.add(cable([[7.6, 0.6, 2.4], [8.6, 0.9, 1.2], [8.9, 0.8, 0], [8.2, 0.9, -0.5]], 0.07));
      wireTo(S, -7.1, 0.9, -2.2); S.on((t, p) => { bl.rotation.z = -t * 14; V4.forEach((l, i) => l.userData.set(0.85 + 0.15 * Math.sin(t * 3 + i))); });
      return { cams: [[-7, 12, 19, 0.6, 1.1, 0], [-3.5, 8.6, 8.4, -1.5, 1, 0], [-0.6, 5, -13, 0.4, 1.2, -2.6], [6.6, 4.4, 11.5, 6.4, 1.6, -0.6]] };
    }
  },

  /* ---------------- base de données ---------------- */
  sql: {
    stops: [['Retrouver le modèle', 'Northwind reconstituée par ingénierie inverse : 77 produits, 8 catégories et des clés qui relient tout.'],
      ['Interroger', 'Jointures, GROUP BY et vues : v_stat_produit rend 518 lignes prêtes à lire.'],
      ['Exploiter', 'Un menu console en Python avec mysql.connector, puis un tableau croisé dynamique.']],
    build(S) {
      S.R = 12; S.at = V(0, 1.5, 0);
      const db = new THREE.Group(); [0, 1, 2].forEach(i => { const c = cyl(2, 1.15, i === 1 ? M.ember : M.graph, { seg: 72 }), t = cyl(2.02, 0.06, M.steel, { seg: 72 }); c.position.y = i * 1.35; t.position.y = i * 1.35 + 1.15; const l = led(0.1); l.rotation.x = PI / 2; l.position.set(0, i * 1.35 + 0.55, 1.98); db.add(c, t, l); S.on(t2 => l.userData.set(Math.sin(t2 * (5 + i * 2) + i) > 0 ? 1 : 0.15)); }); S.add(db, -0.6, 0.1, -2.4); S.add(cyl(2.6, 0.1, M.white, { seg: 72 }), -0.6, 0, -2.4);
      const T = [['Categories', ['PK CategoryID', 'CategoryName', '8 lignes'], -7, 2.8, 0.45], ['Products', ['PK ProductID', 'FK CategoryID', 'UnitPrice', '77 lignes'], -2.7, 3.9, 0.16], ['Order Details', ['PK OrderID', 'PK ProductID', 'Quantity', 'Discount'], 2, 3.9, -0.12], ['Orders', ['PK OrderID', 'FK CustomerID', 'OrderDate'], 6.6, 2.7, -0.4]];
      T.forEach(([n, r, x, z, ry], i) => { const tex = canvasTex(420, 420, (c, W, H) => sheet2d(c, W, H, n, r)), g = new THREE.Group(), b = box(3.6, 3.6, 0.16, M.white, 0.06), f = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 3.45), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, envMapIntensity: 0.4 })); f.position.set(0, 1.8, 0.085); g.add(b, f); g.rotation.x = -0.22; const h = group(g); S.add(h, x, 0.05, z, ry); S.on(t => { g.position.y = Math.sin(t * 0.9 + i) * 0.06 + 0.08; }); });
      [[[-7, 1.2, 1.9], [-4.6, 0.3, 1], [-2.2, 1, -1.2]], [[-2.7, 0.9, 3], [-1.8, 0.3, 1.6], [-1, 1, -0.6]], [[2, 0.9, 3], [1, 0.3, 1.4], [0, 1, -0.6]], [[6.6, 1.2, 1.8], [4, 0.3, 0.6], [1, 1, -1.4]]].forEach((p, i) => { S.add(tube(p, 0.06, M.graph, 40)); S.g.add(flow(S, p, 4, { speed: 0.3 + i * 0.03, r: 0.13 })); });
      const term = ['$ python northwind.py', '1 - Catégories', '2 - Statistiques', '3 - Rechercher', '> 2', 'SELECT * FROM', '  v_stat_produit;', '518 rows in set']; S.add(laptop((x, W, H, t) => { const k = (t * 2.2) % 14; term.slice(0, Math.floor(k) + 1).forEach((s, i) => text2d(x, s, 22, 36 + i * 38, 24, i === 7 || i === 4 ? C.ember : undefined)); }, { w: 4.6 }), 9.6, 0, -2.8, -0.2);
      wireTo(S, -2.6, 0.6, -3);
      return { cams: [[-5, 9, 20, 0, 1.9, 0], [-6.4, 4.6, 12.5, -4, 1.9, 2.4], [1, 7.4, 8.8, -0.4, 2.2, -1.6], [11.4, 5.6, 6.2, 9.4, 1.5, -2.8]] };
    }
  },

  /* ---------------- antenne HB9CV ---------------- */
  radio: {
    stops: [['Chercher', 'Chasse au renard sur le campus : l’antenne pointe, le signal monte, la balise est là.'],
      ['Accorder', 'HB9CV réglée à 144 MHz, adaptée avec l’abaque de Smith puis validée au VNA.'],
      ['Écouter', 'Une radio logicielle et GNU Radio pour suivre la balise à l’oreille et à l’écran.']],
    build(S) {
      S.R = 14; S.at = V(1, 2, 0); const R = rng(14);
      const mast = cyl(0.14, 4.6, M.steel), head = group(hb9cv(1.15)); S.add(mast, -3, 0, 1); head.position.set(-3, 4.8, 1); S.g.add(head); [0, 1, 2].forEach(i => { const a = i / 3 * TAU + 0.5; S.add(tube([[-3, 1.9, 1], [-3 + Math.cos(a) * 1.7, 0.05, 1 + Math.sin(a) * 1.7]], 0.08, M.iron, 4)); });
      [[5, -7, 4, 3.4, 3], [10.5, -5.5, 3, 5, 3.4], [9.6, 3.4, 4.4, 2.4, 3], [1.4, -8.4, 3, 2, 2.6]].forEach(([x, z, w, h, d]) => { S.add(box(w, h, d, M.white, 0.08), x, 0, z); const f = []; for (let i = 0; i < Math.floor(w / 0.8); i++) for (let j = 0; j < Math.floor(h / 0.9); j++) f.push([x - w / 2 + 0.55 + i * 0.8, 0.6 + j * 0.9, z + d / 2 + 0.01]); S.g.add(many(new THREE.BoxGeometry(0.4, 0.5, 0.04), M.ash, f)); });
      for (let i = 0; i < 9; i++) { R(); const x = 2 + R() * 10, z = -3.6 + R() * 6; if (Math.hypot(x - 6.6, z + 1.2) < 1.8 || (x > 7 && z > 1.4)) continue; const g = group(cyl(0.12, 0.6, M.wood), mesh(new THREE.SphereGeometry(0.62, 20, 14), M.smoke, 0, 1.1, 0)); S.add(g, x, 0, z); }
      const fox = group(box(1, 0.7, 0.8, M.ember, 0.08)), an = cyl(0.04, 1.5, M.ink), l = led(0.13); an.position.set(0.3, 0.7, 0); l.position.set(-0.22, 0.7, 0); fox.add(an, l); S.add(fox, 6.6, 0, -1.2); const w = waves({ n: 4, r0: 0.5, r1: 5.5, open: TAU, speed: 0.4 }); w.rotation.x = -PI / 2; S.add(w, 6.6, 0.8, -1.2);
      const goal = Math.atan2(1.2 + 1, 9.6); let q = 0; const hist = [];
      S.add(laptop((x, W, H, t) => { hist.unshift(q); hist.length = Math.min(hist.length, 40); hist.forEach((v, j) => { for (let i = 0; i < 40; i++) { const e = Math.exp(-((i / 40 - 0.5) ** 2) * 900) * v; x.fillStyle = `rgba(253,83,33,${0.05 + e * 0.95 + ((i * 7 + j * 13) % 9) * 0.012})`; x.fillRect(i / 40 * W, H * 0.3 + j / 40 * H * 0.7, W / 40 + 1, H * 0.7 / 40 + 1); } }); text2d(x, '144 MHz', 22, 34, 28); x.fillStyle = 'rgba(252,251,248,.2)'; x.fillRect(W * 0.42, 24, W * 0.52, 20); x.fillStyle = C.ember; x.fillRect(W * 0.42, 24, W * 0.52 * q, 20); text2d(x, 'niveau', W * 0.42, 62, 17, 'rgba(252,251,248,.6)'); }, { w: 4.4 }), -7, 0, 4.4, 0.5);
      S.on((t, p) => { const k = (t * 0.11) % 1, sw = k < 0.6 ? Math.sin(k / 0.6 * PI * 3) * 1.5 * (1 - k / 0.6 * 0.8) : 0; head.rotation.y = goal + sw; q = damp(q, Math.exp(-sw * sw * 5), 6, 0.016); l.userData.set(Math.sin(t * 8) > 0 ? 1 : 0.1); w.userData.level = 0.35 + q * 0.65; });
      wireTo(S, -3.3, 0.4, 0.4);
      return { cams: [[-10, 9, 21, 1.4, 2.6, -0.5], [2, 10.5, 17.5, 2.4, 2, -0.6], [-6.2, 7.4, 8.4, -3, 4.6, 1], [-8.4, 4.8, 11.4, -6.4, 1.6, 3.6]] };
    }
  },

  /* ---------------- modulation d'amplitude ---------------- */
  modulation: {
    stops: [['Moduler', 'Un message basse fréquence fait varier l’amplitude d’une porteuse, générée au GBF.'],
      ['Voir l’enveloppe', 'À l’oscilloscope, l’enveloppe reproduit le message ; les curseurs donnent le taux de modulation.'],
      ['Lire le spectre', 'En FFT, trois raies : la porteuse et ses deux bandes latérales, à fc ± fm.']],
    build(S) {
      S.R = 13; S.at = V(0, 1, 0); const env = (u, t) => 1 + 0.62 * Math.sin(u * 12 - t * 1.5);
      S.add(instrument({ w: 6, h: 2.6, d: 3.4, title: 'GBF', knobs: 4, ports: 2, sw: 0.46, draw: (x, W, H, t) => { curve2d(x, W, u => H * 0.42 + Math.sin(u * 60 - t * 5) * H * 0.2, C.ember, 3, 200); text2d(x, 'porteuse', 14, H - 24, 24); } }), -7, 0, -4, 0.3);
      S.add(instrument({ w: 7.4, h: 4.2, d: 3.4, title: 'DSOX1202A', knobs: 4, ports: 2, sw: 0.6, shell: M.graph, draw: (x, W, H, t) => { grid2d(x, W, H); curve2d(x, W, u => H / 2 + env(u, t) * Math.sin(u * 150) * H * 0.22, C.ember, 2, 420); curve2d(x, W, u => H / 2 - env(u, t) * H * 0.22, '#9fd3cb', 3); } }), 0.6, 0, -4.6, 0);
      const am = bars(S, 150, 17, (u, t) => env(u, t) * (0.5 + 0.5 * Math.sin(u * 150)) * 1.5 + 0.06, { w: 0.62, d: 1 }); am.position.set(-0.5, 0.3, 1.4); S.g.add(am); S.add(box(17.6, 0.3, 1.8, M.white, 0.1), -0.5, 0, 1.4);
      const base = box(6.4, 0.3, 2, M.white, 0.1); S.add(base, 5.6, 0, 5.4, -0.12); const rays = [[-1.7, 1.5, 'fc − fm'], [0, 3.8, 'fc'], [1.7, 1.5, 'fc + fm']].map(([x, h, n], i) => { const b = box(0.42, 1, 0.42, i === 1 ? M.ember : M.ink, 0.06); b.position.set(x, 0.3, 0); base.add(b); const l = label(n, 0.42); l.position.set(x, 0.16, 1.01); l.scale.setScalar(0.8); base.add(l); return [b, h]; });
      S.on((t, p) => { const k = p > 0.8 ? 1 : 0.55; rays.forEach(([b, h], i) => { b.scale.y = damp(b.scale.y, h * k * (1 + 0.03 * Math.sin(t * 6 + i)), 4, 0.016); }); });
      S.add(cable([[-5.4, 0.6, -2.2], [-4.6, 0.3, -1], [-2.4, 0.3, -1.2], [2.4, 0.4, -2.2], [2.9, 0.7, -2.6]], 0.08)); wireTo(S, -9.8, 0.9, -4.6);
      return { cams: [[-7, 9.5, 21, 0, 1.6, 0], [-8.5, 8, 7.4, -5.8, 1.2, -3.2], [1, 7.8, 8, 0.7, 2, -4.4], [7.6, 4.4, 14.5, 5.4, 1.8, 5]] };
    }
  },

  /* ---------------- diviseur de Wilkinson ---------------- */
  vna: {
    stops: [['Calibrer', 'Avant toute mesure, la procédure SOLT : Short, Open, Load, Thru.'],
      ['Mesurer', 'S21 à −3,56 dB : la puissance se partage en deux, de 300 kHz à 1,3 GHz.'],
      ['Documenter', 'Simulation microruban sous Usimics, puis une datasheet complète et un compte rendu de 12 pages.']],
    build(S) {
      S.R = 11; S.at = V(0, 0.5, 0);
      S.add(instrument({ w: 8.6, h: 4, d: 3.4, title: 'VNA · 300 kHz – 1,3 GHz', knobs: 2, ports: 2, sw: 0.62, draw: (x, W, H, t) => { grid2d(x, W, H); const k = clamp((t * 0.35) % 1.5); curve2d(x, W, u => H * (0.36 + 0.03 * Math.sin(u * 5) + u * u * 0.06), C.ember, 4, 160, k); curve2d(x, W, u => H * (0.62 + 0.22 * Math.abs(Math.sin(u * 4.4 + 0.5)) - 0.12 * u), '#9fd3cb', 3, 160, k); text2d(x, 'S21 −3,56 dB', 16, 26, 25, C.ember); text2d(x, 'S11', 16, H - 26, 22, '#9fd3cb'); } }), -1.4, 0, -5.2, 0.12);
      const W = 9, D = 6, tr = canvasTex(1350, 900, (x, w, h) => { x.fillStyle = '#e9e4d6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c98b45'; x.lineCap = 'butt'; const p = 150; x.lineWidth = 0.42 * p; x.beginPath(); x.moveTo(0, 3 * p); x.lineTo(2.6 * p, 3 * p); x.stroke(); [[1.3], [4.7]].forEach(([y]) => { x.lineWidth = 0.42 * p; x.beginPath(); x.moveTo(6.4 * p, y * p); x.lineTo(9 * p, y * p); x.stroke(); }); x.lineWidth = 0.24 * p; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(2.5 * p, 3 * p); x.bezierCurveTo(2.7 * p, (3 + s * 2.1) * p, 4.4 * p, (3 + s * 2.6) * p, 6.45 * p, (3 + s * 1.7) * p); x.stroke(); }); x.fillStyle = '#33403f'; x.font = `600 40px ${MONO}`; x.fillText('50 Ω', 60, 2.55 * p); x.fillText('P1', 40, 3.75 * p); x.fillText('P2', 8.4 * p, 0.95 * p); x.fillText('P3', 8.4 * p, 5.4 * p); });
      const bd = group(plate(W, D, 0.12, 0.22, M.white)), tp = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, D - 0.02).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tr, roughness: 0.42, metalness: 0.15 })); tp.position.y = 0.226; tp.receiveShadow = true; bd.add(tp); bd.position.y = 0.5; S.g.add(bd); [[-3.9, -2.4], [3.9, -2.4], [-3.9, 2.4], [3.9, 2.4]].forEach(([x, z]) => S.add(cyl(0.18, 0.5, M.gold, { seg: 6 }), x, 0, z));
      const rs = box(0.3, 0.2, 3, M.ink, 0.04), re = smds([[0, 0, 0, 1.57]]); re.scale.setScalar(2.6); re.position.set(1.95, 0.72, 0); S.g.add(re); const rl = label('100 Ω', 0.4, { flat: true }); rl.position.set(2.95, 0.735, 0); S.g.add(rl);
      [[-4.7, 0, PI], [4.7, -1.7, 0], [4.7, 1.7, 0]].forEach(([x, z, r]) => { const g = group(box(0.4, 0.55, 0.55, M.gold, 0.04), cyl(0.2, 0.8, M.gold, { axis: 'x' })); g.children[1].position.set(0.5, 0.28, 0); S.add(g, x, 0.52, z, r); });
      S.add(cable([[-5.5, 0.8, 0], [-7.2, 0.6, -0.8], [-6.4, 0.5, -2.6], [2, 0.6, -3], [2.3, 0.9, -3.4]], 0.12)); S.add(cable([[5.6, 0.8, -1.7], [7, 0.6, -2.2], [6, 0.5, -3.2], [3.6, 0.8, -3.4]], 0.12)); const ld = group(cyl(0.3, 0.9, M.ember, { axis: 'x' })); S.add(ld, 5.9, 0.8, 1.7);
      const A = [[-4.4, 0.85, 0], [-2.1, 0.85, 0]], arm = s => [...A, [-1.6, 0.85, s * 1.3], [0, 0.85, s * 2.05], [1.9, 0.85, s * 1.72], [4.4, 0.85, s * 1.7]]; S.g.add(flow(S, arm(-1), 7, { r: 0.14, speed: 0.22 }), flow(S, arm(1), 7, { r: 0.14, speed: 0.22 }));
      wireTo(S, -5.7, 0.8, -5.4);
      return { cams: [[-7, 9, 17, 0, 1.2, -1], [-9.5, 4.4, 6, -4.4, 1, -0.4], [-1, 5, 5.4, -1.5, 2, -4], [2.6, 9.4, 6, 0.6, 0.6, 0]] };
    }
  },

  /* ---------------- coffre-fort ---------------- */
  coffre: {
    stops: [['Capter', 'La clé émet, une radio logicielle HackRF One enregistre et l’analyseur montre le spectre.'],
      ['Comprendre', 'Démodulation, isolement, puis analyse de la trame, bit par bit.'],
      ['Rejouer', 'Reconstituée à l’identique, la trame déverrouille le coffre de laboratoire.']],
    build(S) {
      S.R = 12; S.at = V(0, 1.6, 0);
      const sf = new THREE.Group(), W = 5, H = 4.4, D = 4, T = 0.4; [[0, 0, 0, W, T, D], [0, H - T, 0, W, T, D]].forEach(([x, y, z, w, h, d]) => { const b = box(w, h, d, M.graph, 0.08); b.position.set(x, y, z); sf.add(b); }); [-1, 1].forEach(s => { const b = box(T, H, D, M.graph, 0.08); b.position.set(s * (W / 2 - T / 2), 0, 0); sf.add(b); }); const bk = box(W, H, T, M.graph, 0.06); bk.position.z = -D / 2 + T / 2; sf.add(bk);
      const door = new THREE.Group(), dr = box(W - 0.1, H - 0.1, 0.5, M.ink, 0.1); dr.position.set((W - 0.1) / 2, 0.05, 0); door.add(dr); const hd = new THREE.Group(); [0, 1, 2].forEach(i => { const b = cyl(0.09, 1.7, M.steel, { axis: 'x' }); b.rotation.z = i / 3 * PI; hd.add(b); }); hd.add(cyl(0.34, 0.3, M.steel, { axis: 'z' })); hd.position.set(1.9, H / 2, 0.5); door.add(hd); const pad = box(1.1, 1.5, 0.12, M.shell, 0.06); pad.position.set(3.7, H / 2 - 0.4, 0.27); door.add(pad); const ks = []; for (let i = 0; i < 9; i++) ks.push([3.42 + (i % 3) * 0.28, H / 2 + 0.72 - Math.floor(i / 3) * 0.32, 0.36]); door.add(many(new THREE.BoxGeometry(0.2, 0.22, 0.06), M.graph, ks)); const dl = led(0.1); dl.rotation.x = PI / 2; dl.position.set(3.7, H / 2 - 0.2, 0.33); door.add(dl); door.position.set(-W / 2 + 0.05, 0, D / 2 + 0.05); sf.add(door);
      const gem = box(1.6, 0.6, 0.9, M.gold, 0.08); gem.position.set(0, T, -0.4); sf.add(gem); const gh = halo(4); gh.position.set(0, 1.3, 0.2); sf.add(gh); S.add(sf, 3.6, 0, -1.6, -0.35);
      const fob = group(box(1.5, 0.42, 0.95, M.ink, 0.2)), fb = cyl(0.24, 0.1, M.ember), rg = torus(0.34, 0.05, M.steel); fb.position.set(0.25, 0.4, 0); rg.rotation.x = PI / 2; rg.position.set(-1, 0.2, 0); fob.add(fb, rg); S.add(fob, -7.6, 0, 3.4, 0.6); const w1 = waves({ n: 4, r0: 0.6, r1: 5, open: 1.5 }); w1.rotation.x = -PI / 2; const wg = group(w1); wg.rotation.y = 0.75; S.add(wg, -7.4, 0.5, 3.3);
      const hk = group(box(3, 0.55, 1.9, M.shell, 0.1)), al = cyl(0.07, 2.4, M.ink), ll = [0, 1, 2].map(i => { const l = led(0.08); l.position.set(-1 + i * 0.35, 0.55, 0.6); hk.add(l); return l; }); al.position.set(1.7, 0.25, 0); hk.add(al); const hl = label('HackRF One', 0.32, { flat: true }); hl.position.set(-0.1, 0.56, -0.1); hk.add(hl); S.add(hk, -3.6, 0, 1.2, 0.2); const w2 = waves({ n: 4, r0: 0.6, r1: 6, open: 1.3 }); w2.rotation.x = -PI / 2; const wh = group(w2); wh.rotation.y = 0.42; S.add(wh, -1.8, 1.6, 1);
      const BIT = '1011001110001011010011', TT = 9; let k = 0; S.add(instrument({ w: 6.6, h: 3.4, d: 2.8, title: 'analyseur de spectre', knobs: 2, ports: 1, sw: 0.66, draw: (x, WW, HH, t) => { const n = clamp((k - 1.5) / 1.4) * BIT.length, sx = WW / BIT.length; x.strokeStyle = C.ember; x.lineWidth = 4; x.beginPath(); for (let i = 0; i < n; i++) { const y = BIT[i] === '1' ? HH * 0.62 : HH * 0.84; x.lineTo(i * sx, y); x.lineTo((i + 1) * sx, y); } x.stroke(); const on2 = k < 1.5 || (k > 4 && k < 5.4); curve2d(x, WW, u => HH * 0.4 - (on2 ? Math.exp(-((u - 0.5) ** 2) * 1400) * HH * 0.3 : 0) - Math.abs(Math.sin(u * 91 + t * 40)) * HH * 0.03, '#9fd3cb', 3); text2d(x, k < 1.5 ? 'capture' : k < 4 ? 'trame isolée' : k < 5.4 ? 'rejeu' : 'ouvert', 16, 24, 23); } }), -6, 0, -3.8, 0.35);
      S.on((t, p, dt) => { k = t % TT; const o = k > 5.2 && k < 8 ? 1 : 0; door.rotation.y = damp(door.rotation.y, -o * 1.85, 3.4, dt); hd.rotation.z = damp(hd.rotation.z, k > 4.9 && k < 8.2 ? 2.2 : 0, 6, dt); w1.userData.level = k < 1.5 ? 1 : 0; w2.userData.level = k > 4 && k < 5.4 ? 1 : 0; fb.position.y = k < 1.5 ? 0.35 : 0.4; ll.forEach((l, i) => l.userData.set(k < 1.5 ? (i === 0 ? 1 : 0) : k < 4 ? (i === 1 ? 1 : 0) : k < 5.4 ? (i === 2 ? 1 : 0) : 0.1)); dl.userData.set(k > 4.9 && k < 8 ? 1 : 0.1); gh.material.opacity = clamp(-door.rotation.y / 1.8) * 0.45; });
      wireTo(S, -8.6, 0.9, -4.6);
      return { cams: [[-6, 9, 20, 0, 1.8, 0], [-6, 6.4, 12, -4.8, 1, 1.6], [-7, 4.4, 5.4, -5.2, 1.9, -2.6], [7.4, 5.4, 10, 3.2, 2, 0]] };
    }
  },

  /* ---------------- géolocalisation ---------------- */
  geo: {
    stops: [['Dialoguer', 'Deux cartes STM32 échangent en client / serveur.'], ['Mesurer', 'La distance entre les cartes, contrôlée au mètre ruban sur la paillasse.'], ['Situer', 'Des modules GPS transmettent leurs coordonnées à une interface cartographique.']],
    build(S) {
      S.R = 13; S.at = V(0, 2, 0);
      const mk = () => { const b = stm(S), g = group(box(1.1, 0.35, 1.1, M.shell, 0.06)), a = cyl(0.06, 1.6, M.ink); g.position.set(1.5, 0.16, -0.5); a.position.set(-2, 0.16, -1); b.add(g, a); return group(b); };
      const A = mk(), B = mk(); S.add(A, -6, 0.1, 0.4, 0.3); S.add(B, 5, 0.1, 0.4, -0.3);
      const tp = canvasTex(2048, 64, (x, W, H) => { x.fillStyle = '#ffe08a'; x.fillRect(0, 0, W, H); x.fillStyle = C.ink; for (let i = 0; i <= 200; i++) { const h = i % 10 === 0 ? 0.62 : i % 5 === 0 ? 0.44 : 0.26; x.fillRect(i * W / 200, 0, 2, H * h); if (i % 20 === 0) { x.font = `600 24px ${MONO}`; x.fillText(i / 2, i * W / 200 + 5, H - 8); } } }); const ta = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.9).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tp, roughness: 0.5 })); ta.receiveShadow = true; S.add(ta, 0.6, 0.02, 4); const cs = group(box(1.6, 1.4, 0.95, M.ember, 0.3)); S.add(cs, 10, 0, 4);
      const arc = new THREE.QuadraticBezierCurve3(V(-6, 1.7, 0), V(-0.5, 5, 0), V(5, 1.7, 0)), N = 26, dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 12, 8), M.glow, N); dots.frustumCulled = false; S.g.add(dots);
      let d = 0; const disp = screen(3.6, 1.3, (x, W, H) => { text2d(x, d.toFixed(2).replace('.', ',') + ' m', W / 2, H * 0.56, H * 0.56, C.ember, 'center'); }, { fps: 15, px: 360 }); const df = group(box(3.9, 1.55, 0.2, M.ink, 0.1), disp); disp.position.set(0, 0.78, 0.11); S.g.add(df); const st2 = cyl(0.07, 3, M.iron); S.g.add(st2);
      const sats = [0, 1, 2].map(i => { const g = group(box(0.9, 0.9, 0.9, M.shell, 0.08)); [-1, 1].forEach(s => { const w = box(1.9, 0.06, 0.8, M.graph, 0.02); w.position.set(s * 1.5, 0.45, 0); g.add(w); }); const di = lathe([[0, 0], [0.3, 0.05], [0.5, 0.24]], M.steel, 24); di.rotation.x = PI; di.position.y = -0.02; g.add(di); S.g.add(g); return g; });
      const rays = sats.map(() => { const l = mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), M.glow); l.castShadow = false; S.g.add(l); return l; });
      const q = V(0, 0, 0); S.on((t, p) => { B.position.x = 5 + Math.sin(t * 0.5) * 1.8; d = (B.position.x - A.position.x) / 9; arc.v2.set(B.position.x, 1.7, 0); arc.v1.x = (A.position.x + B.position.x) / 2; for (let i = 0; i < N; i++) { const k = (i / N + t * 0.09) % 1; arc.getPoint(k, q); O.position.copy(q); O.rotation.set(0, 0, 0); O.scale.setScalar(0.5 + 0.9 * Math.exp(-(((t * 0.55) % 1.3 - k) ** 2) * 60)); O.updateMatrix(); dots.setMatrixAt(i, O.matrix); } dots.instanceMatrix.needsUpdate = true; df.position.set((A.position.x + B.position.x) / 2, 0.9, -1.4); st2.position.set(df.position.x, -1.6, -1.45);
        sats.forEach((s, i) => { const a = t * 0.16 + i * TAU / 3; s.position.set(Math.cos(a) * 7.4, 8.4 + Math.sin(a * 2 + i) * 0.5, Math.sin(a) * 3.4 - 2); s.rotation.y = -a; const e = i % 2 ? A.position : B.position, l = rays[i], dx = V(e.x - s.position.x, 0.8 - s.position.y, e.z - s.position.z); l.position.set((e.x + s.position.x) / 2, (0.8 + s.position.y) / 2, (e.z + s.position.z) / 2); l.scale.y = dx.length(); l.quaternion.setFromUnitVectors(V(0, 1, 0), dx.normalize()); l.visible = Math.sin(t * 5 + i * 2) > -0.3; }); });
      wireTo(S, -8.6, 0.4, 0);
      return { z: 1.05, cams: [[-6, 9.5, 23, 0.4, 4, 0], [-10, 5, 9, -4, 1.2, 0], [1.4, 7.6, 11.5, 1, 1.2, 2], [2, 3.2, 20, 0.6, 6, -1]] };
    }
  },

  /* ---------------- drone ---------------- */
  drone: {
    stops: [['Identifier', 'Essais indiciels en boucle ouverte : sur l’axe roll, K = 61,23, τ = 2,94 s et 0,7 s de retard pur.'], ['Corriger', 'PID calculés avec pidtune, puis discrétisés à la période de 70 ms.'], ['Dédoubler', 'Le jumeau numérique donne la consigne, le drone réel le suit 0,7 s plus tard.']],
    build(S) {
      S.R = 13; S.at = V(0, 3, 0);
      const GM = new THREE.MeshBasicMaterial({ color: C.ember, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false });
      const dr = ghost => { const g = new THREE.Group(), m = x => ghost ? GM : x, body = box(2, 0.62, 1.2, m(M.ink), 0.28); g.add(body); const nose = box(0.7, 0.4, 0.8, m(M.ember), 0.18); nose.position.set(1.1, 0.06, 0); g.add(nose); const cam = sphere(0.24, m(M.graph), 20); cam.position.set(1.42, 0.22, 0); g.add(cam); const P = []; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => { const x = a * 1.7, z = b * 1.6; g.add(tube([[a * 0.7, 0.35, b * 0.4], [x, 0.42, z]], 0.1, m(M.graph), 4)); const mo = cyl(0.24, 0.4, m(M.ink)); mo.position.set(x, 0.32, z); g.add(mo); const pr = new THREE.Group(), bl = box(2, 0.03, 0.17, m(M.graph), 0.01); pr.add(bl); if (!ghost) { const dk = new THREE.Mesh(new THREE.CircleGeometry(1.02, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: C.ink, transparent: true, opacity: 0.09, depthWrite: false })); pr.add(dk); const ft = cyl(0.05, 0.5, M.graph); ft.position.set(x, -0.2, z); g.add(ft); } pr.position.set(x, 0.76, z); g.add(pr); P.push(pr); }); if (ghost) g.traverse(o => { o.castShadow = false; }); g.userData.P = P; return g; };
      const real = dr(false), gh = dr(true); S.g.add(real, gh); real.scale.setScalar(1.35); gh.scale.setScalar(1.35);
      S.add(group(cyl(3, 0.14, M.white, { seg: 80 }), (() => { const r = torus(2.4, 0.07, M.ember, TAU, 90); r.rotation.x = PI / 2; r.position.y = 0.15; return r; })(), (() => { const l = label('H', 2, { flat: true, font: SANS, weight: 700 }); l.position.y = 0.155; return l; })()), 0, 0, 0);
      const f = t => { const k = t % 8; return [k < 4 ? -2.8 : 2.8, 4.6 + Math.sin(t * 0.8) * 0.3, Math.sin(t * 0.4) * 0.8]; }, st = { x: -2.8, v: 0, h: [] }; let cons = 0;
      const c = Array.from({ length: 220 }, () => [0, 0]); S.add(laptop((x, W, H, t) => { grid2d(x, W, H); [[0, 'rgba(252,251,248,.6)'], [1, C.ember]].forEach(([k, col]) => { x.beginPath(); c.forEach((v, i) => { const y = H * 0.55 - v[k] * H * 0.075; i ? x.lineTo(i / 219 * W, y) : x.moveTo(0, y); }); x.strokeStyle = col; x.lineWidth = 4; x.stroke(); }); text2d(x, 'roll · consigne et réponse', 18, 28, 22); text2d(x, 'Te = 70 ms', 18, H - 26, 20, C.ember); }, { w: 5 }), -6.6, 0, 4, 0.5);
      let acc = 0; S.on((t, p, dt) => { const g = f(t), d = f(Math.max(0, t - 0.7)); cons = damp(cons, g[0], 9, dt); gh.position.set(cons, g[1], g[2]); const a = 14 * (d[0] - st.x) - 5.2 * st.v; st.v += a * dt; st.x += st.v * dt; real.position.set(st.x, d[1], d[2]); real.rotation.z = clamp(-a * 0.018, -0.42, 0.42); gh.rotation.z = clamp((cons - g[0]) * 0.08, -0.3, 0.3); real.userData.P.forEach((q, i) => { q.rotation.y = t * 38 * (i % 2 ? 1 : -1); }); acc += dt; if (acc > 0.033) { acc = 0; c.push([cons, st.x]); c.shift(); } });
      const cn = [[6.8, -3], [7.6, 3.4], [-7.4, -3.6]].map(([x, z]) => S.add(group(cyl(0.7, 0.12, M.ink), mesh(new THREE.ConeGeometry(0.46, 1.5, 32).translate(0, 0.86, 0), M.ember)), x, 0, z)); wireTo(S, -8.6, 0.3, 2.6);
      return { cams: [[-6, 7, 21, 0, 3.8, 0], [-8.4, 4.6, 11, -5.4, 2.4, 2.4], [0, 10, 13, 0, 4.2, 0], [7, 4, 15, 0, 4.6, 0]] };
    }
  },

  /* ---------------- identification ---------------- */
  identif: {
    stops: [['Chauffer', 'Système thermique : K = 0,54 et τ = 132,1 s, relevés sur la réponse par la méthode des 63 %.'], ['Lancer', 'Moteur à courant continu : un échelon de 20 à 40 % de rapport cyclique donne τ = 29,2 ms.'], ['Comparer', 'En fréquentiel, la coupure tombe vers 3 Hz : les frottements secs expliquent l’écart.']],
    build(S) {
      S.R = 13; S.at = V(0, 1, 0);
      const hot = new THREE.MeshStandardMaterial({ color: '#39423f', roughness: 0.5, emissive: C.ember, emissiveIntensity: 0 }), th = new THREE.Group(); th.add(box(4.6, 0.4, 3.2, M.white, 0.1)); const pl = box(2.2, 0.3, 2, hot, 0.05); pl.position.set(-0.7, 0.5, 0); th.add(pl); const fins = []; for (let i = 0; i < 9; i++) fins.push([-1.6 + i * 0.23, 0.8, 0]); th.add(many(new THREE.BoxGeometry(0.07, 0.9, 1.9).translate(0, 0.45, 0), M.steel, fins)); const fan = group(torus(0.9, 0.12, M.ink)), bl = new THREE.Group(); for (let i = 0; i < 5; i++) { const b = box(0.34, 0.7, 0.04, M.graph, 0.02), h = new THREE.Group(); b.position.y = 0.16; b.rotation.y = 0.6; h.add(b); h.rotation.z = i / 5 * TAU; bl.add(h); } fan.add(bl, cyl(0.24, 0.2, M.ink, { axis: 'z' })); fan.rotation.y = PI / 2; fan.position.set(1.7, 1.45, 0); th.add(fan); const pr = tube([[-0.7, 1.7, 0.4], [-0.7, 2.6, 0.7], [0.4, 2.8, 1.4], [1, 0.4, 1.5]], 0.05, M.ember, 40); th.add(pr); S.add(th, -6.4, 0, 1.6, 0.25); const hh = halo(4); hh.position.set(-7, 1.6, 1.6); S.g.add(hh);
      const m1 = motorDC(0.95, 2.4), m2 = motorDC(0.95, 1.9); const mt = group(m1, m2); m2.rotation.y = PI; m2.position.x = 4.6; const cp = group(cyl(0.42, 0.7, M.ember, { axis: 'x' }), box(0.2, 0.12, 0.6, M.ink, 0.02)); cp.position.set(2.25, 1.15, 0); mt.add(cp); S.add(mt, 1.4, 0.3, 1.8, -0.12); S.add(box(8.6, 0.3, 3.2, M.white, 0.1), 3.7, 0, 1.5, -0.12);
      const T = 6, rsp = (k, tau) => k < 0.6 ? 0 : 1 - Math.exp(-(k - 0.6) / tau); const cu = bars(S, 60, 15, (u, t) => { const h = t % T; const v = rsp(u * T, 0.95); return u * T < h ? v * 3 + 0.03 : 0.03; }, { w: 0.55, d: 0.7 }); cu.position.set(0, 0.24, -4.2); S.g.add(cu); S.add(box(15.6, 0.24, 1.6, M.white, 0.08), 0, 0, -4.2); const g63 = box(15, 0.05, 0.05, M.ink, 0.02); g63.position.set(0, 0.24 + 1.89, -3.78); S.g.add(g63); const l63 = label('63 %', 0.55, { weight: 600 }); l63.position.set(-8.3, 2.2, -3.78); S.g.add(l63);
      let w = 0; S.on((t, p, dt) => { const v = rsp(t % T, 0.5); w += dt * v * 16; m1.userData.rot.rotation.x = w; m2.userData.rot.rotation.x = -w; cp.rotation.x = w; const q = rsp(t % T, 1.4); hot.emissiveIntensity = q * 1.1; hh.material.opacity = q * 0.34; bl.rotation.z = t * (t % T > 4 ? 14 : 2); });
      wireTo(S, -8.4, 0.3, 0.8);
      return { cams: [[-6, 10, 20, 0, 1.4, 0], [-9.4, 5.4, 9.6, -6.2, 1.2, 1.4], [4.6, 5.6, 11, 3.7, 1.2, 1.4], [-1, 9, 5.6, 0, 1.2, -4.2]] };
    }
  },

  /* ---------------- régulation P / PI ---------------- */
  regul: {
    stops: [['Suivre la consigne', 'Avec un simple P, il manque 270 pas sur 2000. L’action intégrale annule l’erreur.'], ['Freiner', 'Cliquez sur la mâchoire orange : la vitesse plonge, le PI compense et revient à la consigne.'], ['Embarquer', 'Correcteur discrétisé par Euler, codé en C dans l’interruption périodique du STM32.']],
    build(S) {
      S.R = 12; S.at = V(0, 1.4, 0);
      const m = motorDC(1.05, 2.8); S.add(box(8.4, 0.3, 4.6, M.white, 0.1), 0.6, 0, 1.6); S.add(m, -1, 0.3, 1.6);
      const disc = group(cyl(1.9, 0.26, M.steel, { axis: 'x', seg: 72 })), mk = box(0.3, 1.3, 0.34, M.ember, 0.04); mk.position.set(0, 0.4, 0); disc.add(mk); const hs = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; hs.push([0, Math.sin(a) * 1.5, Math.cos(a) * 1.5]); } disc.add(many(new THREE.CylinderGeometry(0.17, 0.17, 0.3, 18).rotateZ(PI / 2), M.ink, hs)); disc.position.set(1.8, 1.55 + 0.6, 1.6); m.position.y += 0.6; const rs = box(2.4, 0.62, 1.9, M.graph, 0.08); rs.position.set(-1, 0.3, 1.6); S.g.add(rs, disc);
      const br = new THREE.Group(); [-1, 1].forEach(s => { const b = box(0.3, 1, 1.1, M.ember, 0.1); b.position.x = s * 0.42; br.add(b); }); const bt = box(1.3, 0.4, 1.1, M.ember, 0.12); bt.position.y = 0.95; br.add(bt); br.position.set(1.8, 3.6, 1.6); S.g.add(br);
      const s = { w: 0, i: 0, load: 0, a: 0 }, H = Array(110).fill(0), HP = Array(110).fill(0); let wp = 0, acc = 0; S.pick(br, () => { s.load = 1; }, 'freiner le disque');
      const cu = bars(S, 110, 16, (u, t, p, i) => H[i] * 2.6 + 0.03, { w: 0.62, d: 0.62 }), cp = bars(S, 110, 16, (u, t, p, i) => HP[i] * 2.6 + 0.03, { w: 0.62, d: 0.62, mat: M.smoke }); cu.position.set(0, 0.24, -3.4); cp.position.set(0, 0.24, -4.6); S.g.add(cu, cp); S.add(box(16.6, 0.24, 2.9, M.white, 0.08), 0, 0, -4); const ref = box(16, 0.06, 0.06, M.ink, 0.02); ref.position.set(0, 0.24 + 2.6, -3); S.g.add(ref); const l1 = label('consigne', 0.5, { weight: 600, align: 'left' }); l1.position.set(-8, 3.3, -3); const l2 = label('PI', 0.6, { weight: 600, color: C.ember }), l3 = label('P', 0.6, { weight: 600, color: '#56625f' }); l2.position.set(8.7, 0.7, -3.1); l3.position.set(8.7, 0.7, -4.3); S.g.add(l1, l2, l3);
      S.add(stm(S), -6.4, 0.1, 3.4, 0.3); S.add(cable([[-4.2, 0.4, 3], [-3.4, 0.5, 2.4], [-2.6, 1.4, 1.9]], 0.07));
      S.on((t, p, dt) => { const ld = s.load * 0.62; s.load = Math.max(0, s.load - dt * 0.55); const e = 1 - s.w; s.i = clamp(s.i + e * dt * 2.6, 0, 3); s.w += ((1.1 * e + s.i) - s.w - ld) * dt * 5; wp += ((6.4 * (1 - wp)) - wp - ld * 2) * dt * 2.4; s.a += s.w * dt * 11; disc.rotation.x = s.a; m.userData.rot.rotation.x = s.a; br.position.y = damp(br.position.y, s.load > 0.02 ? 3.12 : 3.7, 12, dt); acc += dt; if (acc > 0.05) { acc = 0; H.push(clamp(s.w, 0, 1.3)); H.shift(); HP.push(clamp(wp, 0, 1.3)); HP.shift(); } });
      wireTo(S, -8.8, 0.5, 2.8);
      return { cams: [[-6, 9.5, 19, 0, 1.8, 0], [2, 5.6, 9.4, 0.6, 1.8, -3], [6.6, 5.4, 8.6, 1.4, 2.4, 1.2], [-8.6, 5, 9.6, -5.4, 0.9, 2.6]] };
    }
  },

  /* ---------------- banc de mesure Python ---------------- */
  banc: {
    stops: [['Piloter', 'Un script Python parle en SCPI au générateur Siglent et au multimètre Keysight, par USB.'], ['Balayer', '20 points de 0 à 1 V, sans toucher au banc : la diode est protégée par 470 Ω.'], ['Tracer', 'Presque rien jusqu’à 0,6 V, puis l’exponentielle de la diode au silicium.']],
    build(S) {
      S.R = 12; S.at = V(0, 1, 0); const N = 20, T = 9, I = u => u < 0.55 ? 0.004 : (Math.exp((u - 0.55) * 5.2) - 1) / (Math.exp(0.45 * 5.2) - 1); let k = 0;
      S.add(instrument({ w: 6, h: 2.6, d: 3.4, title: 'SDG1032X', knobs: 2, ports: 2, sw: 0.5, draw: (x, W, H) => { text2d(x, 'DC offset', 14, 26, 22); text2d(x, (k / (N - 1)).toFixed(3).replace('.', ',') + ' V', W - 16, H * 0.62, 44, C.ember, 'right'); } }), -6, 0, -4, 0.3);
      S.add(instrument({ w: 6, h: 2.6, d: 3.4, title: '34460A', knobs: 1, ports: 2, sw: 0.6, shell: M.graph, draw: (x, W, H) => { text2d(x, 'MEAS:CURR:DC?', 14, 26, 21); text2d(x, (I(k / (N - 1)) * 0.85).toFixed(4).replace('.', ',') + ' mA', W - 16, H * 0.62, 44, C.ember, 'right'); } }), 1.2, 0, -4.6, 0);
      const bb = group(box(5.4, 0.5, 2.6, M.white, 0.1)), ho = []; for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) ho.push([-2.5 + i * 0.2, 0.5, -1 + j * 0.25]); bb.add(many(new THREE.BoxGeometry(0.07, 0.012, 0.07), M.graph, ho)); const di = group(cyl(0.2, 0.8, M.ink, { axis: 'x' }), cyl(0.205, 0.12, M.steel, { axis: 'x' }), cyl(0.045, 2, M.steel, { axis: 'x' })); di.children[1].position.x = 0.24; di.position.set(-1.1, 0.95, 0); const re = resistor(['#dcb76c', '#7a4aa0', '#6b4b2a']); re.position.set(1.3, 0.5, 0); bb.add(di, re); [[-2.1, 0], [-0.1, 0]].forEach(([x]) => { const l = cyl(0.045, 0.45, M.steel); l.position.set(x, 0.5, 0); bb.add(l); }); S.add(bb, -5.2, 0, 2, 0.12); const dh = halo(3); dh.position.set(-6.3, 1.1, 2.1); S.g.add(dh);
      S.add(laptop((x, W, H) => { grid2d(x, W, H); x.fillStyle = C.ember; for (let i = 0; i <= k; i++) { x.beginPath(); x.arc(W * 0.06 + i / (N - 1) * W * 0.88, H * 0.9 - I(i / (N - 1)) * H * 0.74, 7, 0, TAU); x.fill(); } text2d(x, 'I = f(U)', 20, 32, 27); text2d(x, `point ${Math.min(N, Math.floor(k) + 1)} / 20`, W - 20, 32, 22, 'rgba(252,251,248,.7)', 'right'); }, { w: 5.2 }), 7, 0, -1.8, -0.42);
      const cu = bars(S, N, 10.4, (u, t, p, i) => (i <= k ? I(u) * 3.6 + 0.08 : 0.04), { w: 0.6, d: 0.7 }); cu.position.set(3.4, 0.26, 4); S.g.add(cu); S.add(box(11, 0.26, 1.5, M.white, 0.08), 3.4, 0, 4); [['0 V', -5], ['0,6 V', 1.2], ['1 V', 5]].forEach(([s, x]) => { const l = label(s, 0.42); l.position.set(3.4 + x, 0.14, 4.76); l.scale.setScalar(0.6); S.g.add(l); });
      S.add(cable([[-4.6, 0.6, -2.2], [-5.4, 0.5, -0.6], [-7.4, 0.8, 0.8], [-7.3, 0.7, 1.8]], 0.07, { color: '#c23a12' })); S.add(cable([[0.6, 0.6, -2.8], [-0.6, 0.3, -1], [-2.4, 0.5, 0.6], [-3, 0.7, 1.7]], 0.07)); const us = [[-3, 0.12, -5.8], [1, 0.12, -7], [5, 0.12, -5.4], [6.4, 0.3, -3.8]]; S.add(tube(us, 0.08, M.graph, 60)); S.g.add(flow(S, us.map(([a, b, c]) => [a, b + 0.16, c]), 6, { r: 0.1 }));
      S.on(t => { k = Math.min(N - 1, (t % T) / (T - 2) * N); dh.material.opacity = I(k / (N - 1)) * 0.45; }); wireTo(S, -8.8, 0.8, -4.8);
      return { cams: [[-6, 10, 20, 0.4, 1.2, 0], [-3.4, 5.4, 6.6, -2.4, 1.3, -3.6], [-6.8, 5, 9, -4.6, 0.8, 1.6], [4.4, 5, 12.4, 4, 1.5, 2.4]] };
    }
  },

  /* ---------------- robot sumo ---------------- */
  sumo: {
    stops: [['Détecter', 'Des capteurs à ultrasons repèrent l’adversaire sur le dohyo.'], ['Pousser', 'La puissance passe par un pont en H, sur une carte routée sous KiCad.'], ['Assembler', 'Un châssis en impression 3D et un programme en C++ sur Arduino.']],
    build(S) {
      S.R = 12; S.at = V(0, 0.8, 0);
      S.add(cyl(8, 0.5, M.white, { seg: 120 })); S.add(cyl(7.4, 0.52, M.ink, { seg: 120 })); [-1.1, 1.1].forEach(x => S.add(box(0.24, 0.01, 1.9, M.wood, 0.004), x, 0.525, 0));
      const bot = (mat, board) => { const g = new THREE.Group(), b = box(2.5, 0.7, 2.5, mat, 0.1); b.position.y = 0.28; g.add(b); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(1, 0); sh.lineTo(0, 0.85); const w = mesh(new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false }).translate(0, 0, -1.3), M.steel); w.position.set(1.2, 0.03, 0); g.add(w); const W = []; [[-0.6, 1.4], [0.55, 1.4], [-0.6, -1.4], [0.55, -1.4]].forEach(([x, z]) => { const q = wheel(0.46, 0.36); q.position.set(x, 0.46, z); g.add(q); W.push(q); }); const hd = new THREE.Group(), hb = box(0.34, 0.8, 1.7, M.ink, 0.06); hb.position.set(0.9, 0.98, 0); hd.add(hb); g.add(hd); [-0.42, 0.42].forEach(z => { const e = group(cyl(0.3, 0.3, M.steel, { axis: 'x' }), cyl(0.22, 0.32, M.graph, { axis: 'x' })); e.position.set(1.15, 1.38, z); hd.add(e); }); if (board) { const p = on(pcb(1.6, 2, { seed: 17, holes: false, r: 0.08 }), [chip(0.5, 0.9, 5, '', { h: 0.14 }), 0.1, 0.3], [elco(0.2, 0.45), -0.45, -0.55], [elco(0.2, 0.45), 0.1, -0.55]); p.position.set(-0.35, 1.02, 0); g.add(p); g.userData.board = p; } Object.assign(g.userData, { W, blade: w, head: hd }); return g; };
      const a = bot(M.ember, true), b = bot(M.shell, true); S.g.add(a, b); const w = waves({ n: 3, r0: 0.4, r1: 4.4, open: 0.9, speed: 0.9 }); w.rotation.x = -PI / 2; const wg = group(w); wg.position.set(1.4, 1.4, 0); a.add(wg);
      const T = 8; S.on((t, p, dt) => { const k = t % T, det = clamp((k - 1.2) * 2); let ax = -4.2, bx = 3.6, ra = 0, rb = PI, by = 0.52, bz = 0; if (k < 1.8) { ra = Math.sin(k * 3.4) * 0.7 * (1 - clamp((k - 1) / 0.8)); } else if (k < 3) { ax = lerp(-4.2, 0.2, ease((k - 1.8) / 1.2)); } else if (k < 5.6) { const q = (k - 3) / 2.6; ax = lerp(0.2, 4.7, q * q); bx = 3.6 + Math.max(0, ax - 0.2); rb = PI + Math.sin(k * 16) * 0.03; } else { ax = lerp(4.7, -4.2, ease((k - 5.6) / 2.4)); bx = k < 6.6 ? 8.4 + (k - 5.6) * 0.8 : lerp(9.2, 3.6, ease((k - 6.6) / 1.4)); } const ex = ease(clamp((p - 0.76) / 0.2)), off = clamp((bx - 7.6) / 1.2) * (1 - ex), U = a.userData; // « Assembler » : le combat s'arrête, le robot orange s'ouvre en vue éclatée
        ax = lerp(ax, 0, ex); a.position.set(ax, 0.52 + ex * 0.5, 0); a.rotation.y = lerp(ra, -0.35 + Math.sin(t * 0.5) * 0.45, ex); b.position.set(lerp(bx, 5.7, ex), by - off * 0.45, lerp(bz, -4, ex)); b.rotation.set(0, lerp(rb, PI - 0.5, ex), off * 0.36);
        U.board.position.y = 1.02 + ex * 1.7; U.head.position.set(ex * 0.75, ex * 0.6, 0); U.blade.position.x = 1.2 + ex * 1.15; U.W.forEach(q => { q.position.z = Math.sign(q.position.z) * (1.4 + ex * 0.75); });
        w.userData.level = (k < 3 ? 1 : 0.15) * (1 - ex); const sp = (ax - (S.pa === undefined ? ax : S.pa)); S.pa = ax; a.userData.W.forEach(q => { q.rotation.z -= sp / 0.46; }); });
      wireTo(S, -7.9, 0.2, -2.6);
      return { cams: [[-6, 9, 18.5, 0, 0.9, 0], [-9, 4.4, 8, -1.2, 1.1, 0], [3.4, 4.2, 9.4, 2.4, 1, 0], [-5.4, 6.4, 9.4, 0.2, 1.7, 0]] };
    }
  },

  /* ---------------- audio STM32 ---------------- */
  stm32: {
    stops: [['Jouer', 'Huit notes, de do à do : cliquez sur les touches, la carte les joue en signal carré.'], ['Échantillonner', '44,1 kHz tenus par le Timer 4, quatre conversions de l’ADC par DMA à chaque période.'], ['Transformer', 'Volume, puis écho sur un tampon de 44 100 échantillons ; les réglages s’affichent sur l’OLED.']],
    build(S) {
      S.R = 11; S.at = V(0, 1, 0); const F = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25], NM = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si', 'do']; const st = { n: 5, a: 0 };
      const bd = pcb(12, 6.6, { seed: 47, res: 1536 }); bd.position.y = 0.4; S.add(bd, 0, 0, 1.6); on(bd, [chip(1.7, 1.7, 8, 'STM32F4', { quad: true, h: 0.28 }), -0.4, -1.3], [header(8, 2), -3.9, -2.4], [elco(0.3, 0.6), 2, -2.4], [elco(0.3, 0.6), 2.8, -2.4], [smds([[1.4, 0, -0.8], [1.4, 0, -1.3], [-2.2, 0, -0.9], [-2.2, 0, -1.4]]), 0, 0]);
      const ol = group(box(2.5, 0.16, 1.7, M.ink, 0.04)), os = screen(2.2, 1.2, (x, W, H, t) => { text2d(x, `${NM[st.n]}  ${Math.round(F[st.n])} Hz`, 14, H * 0.28, H * 0.22, C.bone); x.fillStyle = 'rgba(252,251,248,.22)'; x.fillRect(14, H * 0.56, W - 28, 14); x.fillStyle = C.ember; x.fillRect(14, H * 0.56, (W - 28) * (0.5 + 0.4 * Math.sin(t * 0.7)), 14); text2d(x, 'volume', 14, H * 0.84, H * 0.15); }, { fps: 15, px: 260 }); os.rotation.x = -PI / 2; os.position.y = 0.165; ol.add(os); ol.position.set(-4.2, 0.72, -0.7); ol.rotation.x = 0.25; bd.add(ol);
      [3.9, 5].forEach((x, i) => { const k = knob(0.4, 0.42, { mat: i ? M.ink : M.ember }); k.rotation.x = -PI / 2; k.position.set(x, 0.16, -0.9); bd.add(k); S.on(t => { k.userData.rot.rotation.z = Math.sin(t * 0.7 + i) * 1.2; }); });
      const B = F.map((f, i) => { const b = button(0.42, [0, 7].includes(i) ? M.ember : M.shell, 1.1); b.position.set(-4.9 + i * 1.4, 0.16, 1.9); bd.add(b); b.userData.d = 0; const l = label(NM[i], 0.36, { flat: true, color: '#ebe8de' }); l.position.set(-4.9 + i * 1.4, 0.175, 2.83); bd.add(l); return S.pick(b, () => { st.n = i; st.a = 1; b.userData.d = 0.17; beep(f, 0.5); }, () => `${NM[i]} · ${Math.round(f)} Hz`); });
      const cu = bars(S, 96, 15, (u, t) => { const q = (u * (F[st.n] / 90) - t * 0.35) % 1; return ((q + 1) % 1 < 0.5 ? 1 : 0.12) * (0.75 + st.a * 1.5) + 0.05; }, { w: 0.82, d: 0.6 }); cu.position.set(0, 0.24, -4); S.g.add(cu); S.add(box(15.6, 0.24, 1.4, M.white, 0.08), 0, 0, -4);
      const sp = group(box(2.4, 3.4, 2, M.ink, 0.14)), co = [[0.8, 1.15], [0.42, 2.6]].map(([r, y]) => { const c = group(torus(r, 0.1, M.graph), lathe([[0, 0], [r * 0.4, 0.06], [r * 0.92, 0.3]], M.smoke, 40)); c.children[1].rotation.x = PI / 2; c.children[1].position.z = -0.28; c.position.set(0, y, 1); sp.add(c); return c; }); S.add(sp, 8.6, 0, -1.2, -0.4); S.add(cable([[6, 0.9, 0.6], [7, 0.4, 1.4], [7.8, 0.3, 0.4], [8, 0.6, -0.6]], 0.08));
      S.on((t, p, dt) => { st.a = damp(st.a, 0, 2.2, dt); B.forEach((b, i) => { b.userData.d = damp(b.userData.d, 0, 9, dt); b.userData.cap.position.y = 0.36 - b.userData.d; }); co.forEach(c => { c.children[1].position.z = -0.28 + Math.sin(t * 70) * 0.05 * (0.2 + st.a); }); }); wireTo(S, -6, 0.6, 0.4);
      return { cams: [[-6, 9, 18.5, 0.4, 1.2, 0], [-0.9, 11, 15.4, -0.9, 0.8, 1.4], [-1.6, 4.4, 5.6, -0.6, 0.9, -1], [-7, 5.6, 7.6, -2.6, 0.9, 0.4]] };
    }
  },

  /* ---------------- bras robotisé ---------------- */
  rpi: {
    stops: [['Recevoir', 'Le PC envoie des trames de 4 octets à 19 200 bauds ; la Raspberry Pi les assemble octet par octet.'], ['Bouger', 'Trois servomoteurs, des impulsions de 1000 à 2000 µs et des angles précalculés par cinématique inverse.'], ['Saisir', 'Au bout du bras, un électroaimant commandé par la même application en C.']],
    build(S) {
      S.R = 11; S.at = V(0, 2, 0); const L1 = 3.4, L2 = 3.1, SH = 1.7;
      S.add(cyl(2, 0.5, M.white, { seg: 72 })); const turn = new THREE.Group(); turn.position.y = 0.5; S.g.add(turn); turn.add(cyl(1.3, 0.5, M.ink, { seg: 56 })); [-1, 1].forEach(s => { const b = box(0.24, 1.6, 1.2, M.ember, 0.08); b.position.set(0, 0.4, s * 0.62); turn.add(b); });
      const servo = () => { const g = group(box(1.1, 0.9, 0.62, M.graph, 0.06)); const h = cyl(0.3, 0.9, M.steel, { axis: 'z' }); h.position.y = 0.45; g.add(h); g.children.forEach(c => { c.position.y -= 0.45; }); return g; };
      const sh = new THREE.Group(); sh.position.y = SH - 0.5; turn.add(sh); sh.add(servo()); const a1 = new THREE.Group(); [-1, 1].forEach(s => { const b = box(0.6, L1, 0.12, M.shell, 0.05); b.position.set(0, 0, s * 0.42); a1.add(b); }); sh.add(a1); const el = new THREE.Group(); el.position.y = L1; sh.add(el); el.add(servo()); const a2 = box(0.46, L2, 0.46, M.shell, 0.08); el.add(a2); const wr = new THREE.Group(); wr.position.y = L2; el.add(wr); const mg = group(cyl(0.16, 0.5, M.steel), cyl(0.52, 0.55, M.ink), cyl(0.44, 0.08, M.copper)); mg.children[0].position.y = -0.5; mg.children[1].position.y = -1.05; mg.children[2].position.y = -1.13; wr.add(mg); const ml = led(0.09); ml.position.set(0.4, -0.52, 0); wr.add(ml);
      const A = V(-3.6, 0, 3.4), B = V(4, 0, 2.6); [A, B].forEach((p, i) => { S.add(cyl(1.05, 0.2, i ? M.ember : M.graph, { seg: 48 }), p.x, 0, p.z); }); const pk = group(cyl(0.62, 0.5, M.steel, { seg: 6 }), cyl(0.28, 0.52, M.ink)); S.g.add(pk);
      const pose = (x, y, z) => { turn.rotation.y = -Math.atan2(z, x); const r = Math.hypot(x, z), h = y + 1.13 - SH, d = Math.min(L1 + L2 - 0.02, Math.hypot(r, h)), a = Math.atan2(r, h), c = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), e = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)); sh.rotation.z = -(a - c); el.rotation.z = -(PI - e); wr.rotation.z = -sh.rotation.z - el.rotation.z; };
      const T = 9, q = V(0, 0, 0); S.on(t => { const k = t % T, back = Math.floor(t / T) % 2, s = back ? B : A, e = back ? A : B, top = 3; let g = false; if (k < 1.6) q.set(s.x, lerp(top, 0.72, ease(k / 1.6)), s.z); else if (k < 2) { q.set(s.x, 0.72, s.z); g = true; } else if (k < 3.2) { q.set(s.x, lerp(0.72, top, ease((k - 2) / 1.2)), s.z); g = true; } else if (k < 5.6) { const u = ease((k - 3.2) / 2.4), a0 = Math.atan2(s.z, s.x), a1b = Math.atan2(e.z, e.x), r = lerp(Math.hypot(s.x, s.z), Math.hypot(e.x, e.z), u), an = lerp(a0, a1b, u); q.set(Math.cos(an) * r, top, Math.sin(an) * r); g = true; } else if (k < 6.8) { q.set(e.x, lerp(top, 0.72, ease((k - 5.6) / 1.2)), e.z); g = true; } else q.set(e.x, lerp(0.72, top, ease(clamp((k - 6.9) / 1.4))), e.z); pose(q.x, q.y, q.z); const o = k < 1.6 ? s : e; g ? pk.position.set(q.x, q.y - 0.52, q.z) : pk.position.set(o.x, 0.2, o.z); ml.userData.set(g ? 1 : 0.08); });
      S.add(raspberry(), -6.6, 0.1, -2, 0.4); S.add(laptop((x, W, H, t) => { text2d(x, '/dev/ttyUSB0  19200', 18, 32, 25, C.ember); for (let i = 0; i < 7; i++) { const s = Math.floor(t * 3) + i, h = v => ((s * v) % 256).toString(16).toUpperCase().padStart(2, '0'); text2d(x, `${h(7)} ${h(31)} ${h(53)} ${h(97)}`, 18, 84 + i * 36, 27); } }, { w: 4.6 }), -7, 0, -6.6, 0.5); const P = [[-6.8, 0.3, -5], [-7.6, 0.3, -4.4], [-7.2, 0.4, -3], [-6, 0.4, -2.6]]; S.add(tube(P, 0.08, M.graph, 40)); S.g.add(flow(S, P.map(([a, b, c]) => [a, b + 0.16, c]), 4, { r: 0.12, speed: 0.5 })); S.add(cable([[-4.6, 0.4, -1.6], [-3.4, 0.3, -0.8], [-2, 0.4, -0.4], [-1.2, 0.8, 0]], 0.09));
      wireTo(S, -9.2, 0.4, -7);
      return { cams: [[-6, 9, 19.5, 0, 2.4, 0], [-9.6, 5, 3.6, -6.6, 1.2, -3.4], [4.6, 7, 14, 0, 2.6, 0.6], [1, 6, 15.4, 0.4, 1.7, 1.8]] };
    }
  },

  /* ---------------- carte de signalisation ---------------- */
  carte: {
    stops: [['Dessiner', 'Schéma, simulation PSpice de l’oscillateur astable, puis routage sous KiCad.'], ['Fabriquer', 'Impression, insolation, gravure, perçage, soudure : mon premier circuit imprimé.'], ['Embarquer', 'Régulée en 5 V par un L7805, elle affiche batterie, tension et vitesse sur un robot suiveur de ligne.']],
    build(S) {
      S.R = 11; S.at = V(0, 1.4, 0);
      const tr = canvasTex(1024, 1024, (x, W, H) => { x.clearRect(0, 0, W, H); x.strokeStyle = C.ink; x.lineWidth = 34; x.beginPath(); x.ellipse(W / 2, H / 2, W * 0.42, H * 0.36, 0, 0, TAU); x.stroke(); }); const line = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: tr, transparent: true, depthWrite: false })); line.position.set(0, 0.015, -8.2); S.g.add(line);
      const bot = new THREE.Group(); S.g.add(bot); const ch = box(8.6, 0.3, 5.6, M.white, 0.14); ch.position.y = 0.95; bot.add(ch); const W = [[-2.6, 3.1], [2.6, 3.1], [-2.6, -3.1], [2.6, -3.1]].map(([x, z]) => { const w = wheel(1, 0.62); w.position.set(x, 1, z); bot.add(w); return w; });
      const bd = pcb(7, 4.6, { seed: 83, text: 'SAÉ2', res: 1400 }); bd.position.y = 1.7; bot.add(bd); [[-3.1, -1.9], [3.1, -1.9], [-3.1, 1.9], [3.1, 1.9]].forEach(([x, z]) => { const c = cyl(0.14, 0.5, M.gold, { seg: 6 }); c.position.set(x, 1.22, z); bot.add(c); });
      const reg = group(box(0.9, 0.9, 0.3, M.ink, 0.04), box(0.9, 0.6, 0.1, M.steel, 0.02), box(1.7, 1.4, 0.16, M.graph, 0.03)); reg.children[0].position.y = 0.4; reg.children[1].position.set(0, 1.25, -0.1); reg.children[2].position.set(0, 0.5, -0.3); const rf = []; for (let i = 0; i < 6; i++) rf.push([-0.72 + i * 0.29, 0.5, -0.62]); reg.add(many(new THREE.BoxGeometry(0.07, 1.4, 0.5).translate(0, 0.7, 0), M.graph, rf)); const rl = label('L7805', 0.24, { color: '#cfd4d1' }); rl.position.set(0, 0.86, 0.16); reg.add(rl);
      const lcd = group(box(3, 0.4, 1.4, M.graph, 0.05)), ls = screen(2.6, 0.95, (x, w, h, t) => { text2d(x, `BAT ${(11.4 - (t % 12) * 0.1).toFixed(1).replace('.', ',')} V`, 12, h * 0.3, h * 0.36, '#0d2a16'); text2d(x, `VIT ${(0.42 + 0.03 * Math.sin(t)).toFixed(2).replace('.', ',')} m/s`, 12, h * 0.74, h * 0.36, '#0d2a16'); }, { bg: '#b9d98a', fps: 5, px: 300 }); ls.rotation.x = -PI / 2; ls.position.y = 0.41; lcd.add(ls);
      on(bd, [reg, -2.5, -1.4], [lcd, 1.3, -1.2], [chip(1.5, 0.75, 4, 'TL082', { h: 0.3 }), -1, 0.5], [chip(1.7, 0.75, 7, 'NAND', { h: 0.3 }), 1.2, 0.5], [elco(0.3, 0.7), -2.7, 0.7], [smds([[2.6, 0, 0.3], [2.6, 0, 0.8]]), 0, 0]);
      const bat = [0, 1, 2, 3].map(i => { const l = led(0.17, i ? C.ember : '#ffb020', 1.8); l.position.set(-2.6 + i * 0.55, 0.16, 1.6); bd.add(l); return l; }), tn = [-1, 1].map(s => { const l = led(0.24, '#ffb020', 3); l.position.set(3.9, 1.25, s * 2.3); bot.add(l); return l; });
      S.on((t, p) => { const lv = 4 - Math.floor((t % 12) / 3); bat.forEach((l, i) => l.userData.set(i < lv ? 1 : 0.02)); const bk = Math.sin(t * 7) > 0 ? 1 : 0.04; tn[0].userData.set(t % 12 < 6 ? bk : 0.04); tn[1].userData.set(t % 12 < 6 ? 0.04 : bk); W.forEach(w => { w.rotation.z = -t * 2.6; }); bot.position.y = Math.sin(t * 9) * 0.014; line.rotation.y = t * 0.12; });
      return { cams: [[-7.5, 9.5, 16.5, 0, 1.8, 0], [-0.6, 12.5, 4.5, -0.2, 1.8, 0], [-5.4, 5.6, 5.4, -1.6, 2.2, -0.6], [9.4, 4.8, 10.4, 0.8, 1.7, 0]] };
    }
  },

  /* ---------------- FPGA ---------------- */
  fpga: {
    stops: [['Décrire', 'Un circuit ne se dessine pas, il s’écrit : la description VHDL devient un réseau de portes logiques.'], ['Simuler', 'ModelSim vérifie les chronogrammes avant de toucher à la carte.'], ['Déployer', 'Quartus synthétise, le FPGA Altera exécute : les afficheurs 7 segments s’allument à tour de rôle.']],
    build(S) {
      S.R = 11; S.at = V(0, 1.4, 0);
      const bd = pcb(11, 7.4, { seed: 91, res: 1536 }); bd.position.y = 0.4; S.g.add(bd); const fp = chip(3.2, 3.2, 14, 'FPGA\nAltera', { quad: true, h: 0.36, ts: 0.5 }); on(bd, [fp, -2.2, 0], [header(12, 2), -2.2, -3], [usb(), -5, 2, -PI / 2], [elco(0.28, 0.6), 1.4, -2.8], [elco(0.28, 0.6), 2.2, -2.8]);
      const sg = seven(4, 0.86), hold = group(sg); hold.rotation.x = -0.62; hold.position.set(2.9, 0.75, 0.2); S.g.add(hold);
      const n = 9, cu = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), M.graph, n * n * 3), ce = new THREE.InstancedMesh(new THREE.BoxGeometry(0.21, 0.21, 0.21), M.glow, n * n * 3); cu.castShadow = true; cu.frustumCulled = ce.frustumCulled = false; S.g.add(cu, ce);
      const sw = [0, 1, 2, 3, 4, 5].map(i => { const g = group(box(0.4, 0.2, 0.8, M.graph, 0.03)), l = box(0.18, 0.3, 0.28, M.shell, 0.03); l.position.set(0, 0.16, i % 2 ? 0.16 : -0.16); g.add(l); g.position.set(0.6 + i * 0.72, 0.56, 3); S.g.add(g); return l; });
      S.add(instrument({ w: 7, h: 3.6, d: 1, title: '', shell: M.graph, knobs: 0, ports: 0, sw: 0.93, draw: (x, W, H, t) => { ['clk', 'sel0', 'sel1', 'seg'].forEach((nme, k) => { const y = H * (0.2 + k * 0.21), per = [26, 104, 208, 52][k]; text2d(x, nme, 14, y - 6, 20, 'rgba(252,251,248,.6)'); x.strokeStyle = k ? '#9fd3cb' : C.ember; x.lineWidth = 3.4; x.beginPath(); for (let i = 74; i < W; i += 2) { const v = (((i + t * 40) % per) + per) % per < per / 2; x.lineTo(i, y - (v ? 26 : 0) + 10); } x.stroke(); }); } }), 0.6, 0, -6.2, 0);
      let c = 0; S.on((t, p, dt) => { const sp = p > 0.8 ? 60 : 5, d = Math.floor(t * sp) % 4, v = String(Math.floor(t * 10) % 10000).padStart(4, '0'); sg.userData.show(p > 0.8 ? v : ' '.repeat(d) + v[d] + ' '.repeat(3 - d)); const op = 0.35 + 0.65 * ease(clamp(1 - Math.abs(p - 0.33) * 3)); let i = 0; for (let l = 0; l < 3; l++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = -2.2 + (a - 4) * 0.36, z = (b - 4) * 0.36, y = 1.25 + (l + 1) * 0.72 * op, on2 = Math.sin(a * 1.7 + b * 2.3 + l * 4 + Math.floor(t * 4 + (a + b) * 0.35) * 1.9) > 0.72; O.position.set(x, y, z); O.rotation.set(0, 0, 0); O.scale.setScalar(on2 ? 0.001 : 1); O.updateMatrix(); cu.setMatrixAt(i, O.matrix); O.scale.setScalar(on2 ? 1.12 : 0.001); O.updateMatrix(); ce.setMatrixAt(i, O.matrix); i++; } cu.instanceMatrix.needsUpdate = ce.instanceMatrix.needsUpdate = true; });
      wireTo(S, -6.4, 0.6, 1.8);
      return { cams: [[-7, 9, 17, 0.4, 1.8, 0], [-7.4, 6, 7, -2.2, 2, 0], [0.6, 4.6, 5.4, 0.4, 2.1, -4.6], [4.2, 5.4, 9, 2.7, 1.4, 0.4]] };
    }
  },

  /* ---------------- armoires électriques ---------------- */
  auto: {
    stops: [['Câbler', 'Schémas électriques industriels, armoires et départs moteurs asynchrones.'], ['Démarrer', 'Cliquez sur le bouton vert : le contacteur colle et le moteur tourne. Le rouge l’arrête.'], ['Programmer', 'Grafcet et Ladder sous Automgen, en sécurité grâce à la préhabilitation électrique.']],
    build(S) {
      S.R = 13; S.at = V(0, 3, 0); const green = new THREE.MeshStandardMaterial({ color: '#2f9e62', roughness: 0.45 }), W = 7.4, H = 8.4, D = 2.2; const cab = new THREE.Group(); S.add(cab, -2.4, 0.3, -1.4, 0.16);
      const bk = box(W, H, 0.16, M.steel, 0.04); bk.position.z = -D / 2; cab.add(bk); [-1, 1].forEach(s => { const b = box(0.16, H, D, M.shell, 0.04); b.position.x = s * W / 2; cab.add(b); }); [0, H - 0.16].forEach(y => { const b = box(W + 0.16, 0.16, D, M.shell, 0.04); b.position.y = y; cab.add(b); }); const door = new THREE.Group(), dp = box(W, H - 0.1, 0.14, M.shell, 0.05); dp.position.x = W / 2; door.add(dp); door.position.set(-W / 2, 0.05, D / 2); door.rotation.y = -1.95; cab.add(door); const warn = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 3).rotateX(PI / 2).rotateZ(PI), new THREE.MeshStandardMaterial({ color: '#ffd21a', roughness: 0.5 }), W / 2, H * 0.72, 0.1); door.add(warn);
      [6.4, 4.1, 1.9].forEach(y => { const r = box(W - 0.8, 0.34, 0.14, M.steel, 0.02); r.position.set(0, y - 0.17, -D / 2 + 0.24); cab.add(r); }); [7.4, 5.25, 3, 0.75].forEach(y => { const r = box(W - 0.6, 0.42, 0.7, M.ash, 0.03); r.position.set(0, y - 0.21, -D / 2 + 0.45); cab.add(r); });
      const put = (m, x, y) => { m.position.set(x, y - 0.75, -D / 2 + 0.75); cab.add(m); return m; }; put(module(1.5, 1.5, 0.8, { lever: M.ember, name: 'Q1' }), -2.5, 6.4); [0, 1, 2].forEach(i => put(module(0.5, 1.5, 0.8, { lever: true }), -1 + i * 0.55, 6.4)); put(module(1.7, 1.5, 0.9, { mat: M.graph }), 1.6, 6.4); const plc = put(module(3.2, 1.5, 0.9, { mat: M.graph, lamp: true }), -1.5, 4.1), io = []; for (let i = 0; i < 12; i++) { const l = led(0.05, C.ember, 0.4); l.rotation.x = PI / 2; l.position.set(-1.2 + (i % 6) * 0.26, 1.02 - Math.floor(i / 6) * 0.24, 0.63); plc.add(l); io.push(l); } const km = put(module(1.3, 1.5, 1, { name: 'KM1' }), 1.1, 4.1), arm = box(0.8, 0.5, 0.3, M.ember, 0.05); arm.position.set(0, 0.85, 0.6); km.add(arm); put(module(1.2, 1.2, 0.9, { mat: M.graph, name: 'F1' }), 2.55, 4.1); const tb = []; for (let i = 0; i < 16; i++) tb.push([-2.9 + i * 0.38, 1.35, -D / 2 + 0.7]); cab.add(many(new THREE.BoxGeometry(0.32, 1, 0.7).translate(0, 0.5, 0), M.shell, tb)); const wc = [M.ember, M.ink, M.smoke, M.ember, M.ink]; for (let i = 0; i < 5; i++) cab.add(tube([[0.7 + i * 0.2, 3.35, -0.1], [0.7 + i * 0.2, 2.9, 0.2], [0.2 + i * 0.36, 2.7, 0.2], [0.2 + i * 0.36, 2.3, -0.2]], 0.04, wc[i], 24));
      const bx = group(box(2.2, 3, 0.9, M.graph, 0.12)), st = { on: false, v: 0, a: 0 }; const pb = (y, m, nm, fn, tip) => { const g = new THREE.Group(), r = cyl(0.5, 0.12, M.steel, { axis: 'z' }), c = cyl(0.38, 0.3, m, { axis: 'z' }); c.position.z = 0.16; g.add(r, c); g.position.set(0, y, 0.5); bx.add(g); g.userData.c = c; return S.pick(g, () => { c.position.z = 0.04; fn(); }, tip); }; const go = pb(2.1, green, 'marche', () => { st.on = true; }, 'marche'), no = pb(0.95, M.ember, 'arrêt', () => { st.on = false; }, 'arrêt'); S.add(bx, 9.2, 1.9, 2.6, -0.35); S.add(cyl(0.16, 2, M.iron), 9.2, 0, 2.5); S.add(cyl(0.9, 0.12, M.ink), 9.2, 0, 2.5);
      const mo = motorAC(0.95); S.add(mo, 4.6, 0, 3.4, -0.25); const pu = group(cyl(0.9, 0.42, M.ember, { axis: 'x', seg: 48 })), hs = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; hs.push([0, Math.sin(a) * 0.56, Math.cos(a) * 0.56]); } pu.add(many(new THREE.CylinderGeometry(0.17, 0.17, 0.44, 18).rotateZ(PI / 2), M.ink, hs)); pu.position.x = 2.6; mo.userData.rot.add(pu); S.add(cable([[-1.4, 1.2, -0.6], [0.6, 0.2, 2], [2.2, 0.14, 2.6], [3.4, 0.5, 3], [4.4, 2.8, 3.3]], 0.13));
      S.on((t, p, dt) => { if (!S.auto0) { S.auto0 = 1; } st.v = damp(st.v, st.on ? 1 : 0, 1.6, dt); st.a += st.v * dt * 13; mo.userData.rot.rotation.x = st.a; arm.position.z = damp(arm.position.z, st.on ? 0.44 : 0.6, 20, dt); [go, no].forEach(b => { const c = b.userData.c; c.position.z = damp(c.position.z, 0.16, 8, dt); }); plc.userData.lamp.userData.set(1); io.forEach((l, i) => l.userData.set(st.on ? (Math.floor(t * 3 + i * 1.7) % 3 ? 1 : 0.1) : i === 0 ? 0.8 : 0.05)); }); st.on = true;
      wireTo(S, -6.4, 0.6, -2);
      return { cams: [[-3.5, 9, 25, 2, 3.8, 0], [-2.6, 6, 12, -2.2, 4.4, -1.6], [7.4, 5.4, 15.5, 6.6, 2.3, 2.8], [-3.6, 5, 7.4, -3, 4.5, -1.8]] };
    }
  }
};
