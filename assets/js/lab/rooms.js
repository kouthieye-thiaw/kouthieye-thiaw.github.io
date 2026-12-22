/* =========================================================
   Les salles de la visite : une par section du site.
   Fil conducteur : le câble branché sur l'oscilloscope de l'entrée traverse
   chaque salle ; l'impulsion avance avec le défilement, jusqu'à l'antenne.
   Une salle reçoit (S, ctx) et renvoie { cams, hots, … } — voir stage.js.
   ========================================================= */
import {
  THREE, M, C, V, PI, TAU, MONO, SANS, box, cyl, mesh, group, sphere, torus, tube, lathe, many, plate, label, screen, canvasTex, grid2d, curve2d, text2d,
  led, halo, waves, cable, chip, smds, elco, resistor, header, usb, button, pcb, on, knob, bnc, instrument, motorAC, conveyor, carton, module, hb9cv, bulb,
  clamp, lerp, seg, ease, eOut, damp, rng
} from './kit.js';

/* ---------- objets propres aux salles ---------- */
const breadboard = (w = 8, d = 3) => {
  const tex = canvasTex(1024, 384, (x, W, H) => {
    x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, W, H); x.fillStyle = '#d6d3c9'; x.fillRect(0, H * 0.485, W, H * 0.03);
    x.fillStyle = '#23302f'; const p = W / 44;
    [0.05, 0.095, 0.2, 0.25, 0.3, 0.35, 0.4, 0.6, 0.65, 0.7, 0.75, 0.8, 0.905, 0.95].forEach((r, k) => { for (let i = 1; i < 43; i++) { if ((k < 2 || k > 11) && i % 6 === 0) continue; x.fillRect(i * p - 3, H * r - 3, 7, 7); } });
    x.fillStyle = C.ember; [0.022, 0.878].forEach(r => x.fillRect(20, H * r, W - 40, 3)); x.fillStyle = C.ink; [0.122, 0.978].forEach(r => x.fillRect(20, H * r, W - 40, 3));
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, d - 0.1).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })); top.position.y = 0.605; top.receiveShadow = true;
  return group(box(w, 0.6, d, M.white, 0.1), top);
};
const multimeter = () => {
  const g = new THREE.Group();
  g.add(box(3, 0.9, 5.4, M.ember, 0.32));
  const f = box(2.62, 0.3, 5, M.graph, 0.2); f.position.y = 0.72; g.add(f);
  const s = screen(2.1, 1.05, (x, W, H, t) => {
    const v = 5.02 + Math.sin(t * 2.1) * 0.006;
    x.fillStyle = '#12201d'; x.font = `600 ${H * 0.62}px ${MONO}`; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(v.toFixed(2).replace('.', ','), W * 0.86, H * 0.56); x.font = `600 ${H * 0.2}px ${MONO}`; x.fillText('V', W * 0.96, H * 0.72); x.textAlign = 'left'; x.fillText('DC', W * 0.05, H * 0.2);
  }, { bg: '#c9d3c4', fps: 6, px: 256 }); s.rotation.x = -PI / 2; s.position.set(0, 1.03, -1.6); g.add(s);
  const k = knob(0.72, 0.3, { mat: M.ink }); k.rotation.x = -PI / 2; k.position.set(0, 1.02, 0.35); k.userData.rot.rotation.z = 0.8; g.add(k);
  [-0.75, 0, 0.75].forEach((x, i) => { const h = cyl(0.17, 0.05, [M.ink, M.ember, M.smoke][i]); h.position.set(x, 1.01, 1.95); g.add(h); });
  return g;
};
const iron = S => {
  const g = new THREE.Group(), tip = new THREE.Group();
  const body = group(cyl(0.26, 2.6, M.ink, { axis: 'x' }), cyl(0.33, 0.24, M.ember, { axis: 'x' }), cyl(0.12, 1.4, M.steel, { axis: 'x' }), cyl(0.09, 0.5, M.copper, { axis: 'x', r2: 0.02 }));
  body.children[1].position.x = -1.35; body.children[2].position.x = -2; body.children[3].position.x = -2.92; body.children[3].rotation.y = 0;
  body.rotation.z = 0.42; body.position.set(1.4, 1.5, 0); g.add(body);
  const st = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU * 7; st.push([-0.35 + i / 90 * 1.6 - 0.9, 0.72 + i / 90 * 0.72 + Math.sin(a) * 0.42, Math.cos(a) * 0.42]); }
  g.add(tube(st, 0.035, M.steel, 260), box(2.2, 0.24, 1.8, M.ink, 0.08));
  const pole = cyl(0.07, 0.7, M.steel); pole.position.set(0.2, 0.2, 0); g.add(pole);
  return g;
};
const smoke = (x, y, z, S, n = 7) => {
  const list = Array.from({ length: n }, () => { const h = halo(0.4, '#8d9694'); h.material.opacity = 0; S.g.add(h); return h; });
  S.on(t => list.forEach((h, i) => { const k = (t * 0.22 + i / n) % 1; h.position.set(x + Math.sin(k * 5 + i) * 0.35 * k, y + k * 3.4, z + Math.cos(k * 4 + i * 2) * 0.25 * k); h.scale.setScalar(0.35 + k * 1.7); h.material.opacity = Math.sin(k * PI) * 0.26; }));
};

/* ---------- 01 · profil : la paillasse ---------- */
function profil(S) {
  S.R = 11; S.at = V(0, 0, 0);
  const bb = breadboard(8.4, 3.2); S.add(bb, -1.2, 0, 0.6, 0.1);
  const put = (o, x, z, ry = 0) => { o.position.x += x; o.position.z += z; o.position.y += 0.6; o.rotation.y += ry; bb.add(o); return o; };
  put(chip(2.1, 1, 7, 'TL082', { h: 0.45 }), -0.6, 0); put(chip(1.5, 1, 4, '555', { h: 0.45 }), 1.9, 0);
  put(resistor(), -2.9, -0.7, 0.05); put(resistor([C.gold, '#6b4b2a', C.ember]), 1.6, -1.1); put(elco(0.34, 0.95), 3.3, 0.7);
  const L = [0, 1, 2].map(i => put(led(0.2, [C.ember, C.gold, C.ember][i], 2.4), -3.3 + i * 0.8, 0.85));
  [[-3.1, -1.2, -1.2, 0.7, C.ember], [-0.2, 0.7, 1.3, 0.9, C.gold], [0.4, -0.75, 2.6, -0.7, C.graph], [2.4, 0.7, 3.4, -1.1, C.ember]].forEach(([a, b, c, d, col]) => {
    bb.add(tube([[a, 0.6, b], [lerp(a, c, 0.2), 1.35, lerp(b, d, 0.2)], [lerp(a, c, 0.8), 1.4, lerp(b, d, 0.8)], [c, 0.6, d]], 0.055, new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }), 40));
  });
  const mm = multimeter(); S.add(mm, 5.1, 0, -0.6, -0.32);
  const ir = iron(S); S.add(ir, 0.6, 0, -4.2, 0.25); smoke(-2.2, 1.5, -3.6, S);
  const bd = on(pcb(3, 2.2, { seed: 11, holes: true }), [chip(0.9, 0.9, 4, '', { quad: true, h: 0.22 }), 0, 0], [smds([[-1, 0, 0.3], [-1, 0, -0.3], [0.9, 0, 0.5, 1.57], [0.9, 0, -0.4, 1.57]]), 0, 0]); S.add(bd, -2.2, 0, 5.2, 0.35);
  S.add(tube([[4.7, 1, 1.4], [4.6, 0.9, 2.6], [2.5, 0.2, 3.6], [0.4, 0.3, 3.1], [-0.4, 0.9, 1.7]], 0.07, M.ink, 70)); S.add(tube([[5.4, 1, 1.5], [5.6, 0.7, 3.2], [3, 0.15, 4.8], [-1.4, 0.2, 3.9], [-2, 0.9, 2.1]], 0.07, M.ember, 70));
  S.wire([[-46, 0.12, -34], [-20, 0.12, -15], [-10, 0.12, -6], [-7, 0.3, -1.6], [-5.2, 0.9, -0.4]]);
  S.on((t, p) => { const i = Math.floor(t * 2.4) % 3; L.forEach((l, k) => l.userData.set(p > 0.3 ? (k === i ? 1 : 0.12) : 0)); });
  return {
    z: 1.3, cams: [[0, 13, 11, 15, 1, 0, -1], [0.5, -2, 9, 17.5, 0, 0.4, 0], [1, -13, 5.5, 11, -1, 0.6, 0]],
    hots: [
      { at: V(-1.6, 1.4, 0.6), t: 'Concevoir', d: 'Du schéma à la plaque d’essai : je teste une idée avant de router la carte.' },
      { at: V(5.1, 1.5, -1.6), t: 'Mesurer', d: 'Multimètre, oscilloscope, VNA, analyseur de spectre : je vérifie avant d’affirmer.' },
      { at: V(-0.6, 2.2, -4), t: 'Souder', d: 'J’insole, je grave, je perce et je soude mes cartes moi-même.', open: 'carte' }
    ]
  };
}

/* ---------- 02 · projets : le rack ---------- */
export const SHORT = { tri: 'ligne de tri', jrc: 'module JRC', exail: 'stage Exail', sql: 'Northwind', radio: 'antenne HB9CV', modulation: 'modulation AM', vna: 'Wilkinson', coffre: 'coffre-fort', geo: 'géolocalisation', drone: 'drone PID', identif: 'identification', regul: 'régulation PI', banc: 'banc Python', sumo: 'robot sumo', stm32: 'audio STM32', rpi: 'bras 3 axes', carte: 'signalisation', fpga: 'FPGA VHDL', auto: 'armoires' };
function projets(S, ctx) {
  S.R = 14; S.at = V(0, 4, 0);
  const n = Math.ceil(ctx.P.length / 2), pw = 1.62, W = n * pw, hh = 4.3, cards = [];
  const rail = (y, z) => { const r = box(W + 0.9, 0.3, 0.4, M.steel, 0.05); r.position.set(0, y, z); S.add(r); };
  [0.6, 0.6 + hh + 0.32, 0.6 + (hh + 0.32) * 2].forEach(y => { rail(y, 0.4); rail(y, -4.2); });
  [-1, 1].forEach(s => S.add(box(0.32, (hh + 0.32) * 2 + 0.9, 5.2, M.graph, 0.08), s * (W / 2 + 0.56), 0.3, -1.9));
  const back = box(W + 0.6, (hh + 0.32) * 2, 0.16, M.mask, 0.05); S.add(back, 0, 0.75, -4.4);
  ctx.P.forEach((p, i) => {
    const g = new THREE.Group(), R = rng(i * 91 + 17), x = (i % n - (n - 1) / 2) * pw, y = 0.92 + (i < n ? 1 : 0) * (hh + 0.32);
    const pl = box(pw - 0.07, hh - 0.04, 0.12, p.isNew ? M.white : M.shell, 0.05); g.add(pl);
    const card = box(0.1, hh * 0.86, 3.9, M.mask, 0.02); card.position.set(0.1, 0.2, -2); g.add(card);
    const l = led(0.085, C.ember, 0.9); l.rotation.x = PI / 2; l.position.set(-0.46, hh - 0.42, 0.06); g.add(l);
    const nb = label(String(i + 1).padStart(2, '0'), 0.36, { weight: 600, align: 'right' }); nb.position.set(0.62, hh - 0.42, 0.075); g.add(nb);
    const nm = label(SHORT[p.id] || p.id, 0.36, { align: 'left', font: SANS, weight: 600 }); nm.rotation.z = PI / 2; nm.position.set(-0.4, 0.36, 0.075); g.add(nm);
    // façade : chaque carte a ses commandes
    const k = Math.floor(R() * 4);
    if (k === 0) [1.1, 2.1].forEach(yy => { const q = knob(0.25, 0.2); q.position.set(0.34, yy, 0.06); q.userData.rot.rotation.z = R() * 5; g.add(q); });
    if (k === 1) [0.7, 1.35, 2].forEach(yy => { const q = bnc(); q.scale.setScalar(0.5); q.position.set(0.34, yy, 0.06); g.add(q); });
    if (k === 2) { const q = screen(0.72, 1.4, (x2, w, h, t) => { curve2d(x2, w, u => h / 2 + Math.sin(u * 9 + t * 3 + i) * h * 0.2, C.ember, 7, 40); }, { px: 90, fps: 12 }); q.position.set(0.34, 1.5, 0.075); g.add(q); g.userData.scr = q; }
    if (k === 3) { const h = []; for (let a = 0; a < 6; a++) h.push([0.34, 0.6 + a * 0.32, 0.07]); g.add(many(new THREE.BoxGeometry(0.5, 0.12, 0.06), i % 2 ? M.ember : M.graph, h)); }
    S.add(g, x, y, 0.6);
    const z = g.position.z; g.userData.to = 0; g.userData.l = l; cards.push(g);
    S.pick(g, () => ctx.open(p.id), () => `${String(i + 1).padStart(2, '0')} · ${p.title}`);
    S.on((t, pr, dt) => { const wave = Math.max(0, 1 - Math.abs(pr * 1.5 - 0.35 - (i % n) / n * 0.6 - (i >= n ? 0.08 : 0)) * 9); g.position.z = damp(g.position.z, z + g.userData.to * 1.5, 9, dt); l.userData.set(Math.max(g.userData.to, wave, 0.14 + 0.1 * Math.sin(t * 2 + i * 1.7))); });
  });
  for (let i = ctx.P.length; i < n * 2; i++) {
    const x = (i % n - (n - 1) / 2) * pw, y = 0.92, l = label('emplacement libre', 0.3, { align: 'left', font: SANS, color: C.bone, opacity: 0.55 });
    S.add(box(pw - 0.07, hh - 0.04, 0.12, M.graph, 0.05), x, y, 0.6); l.rotation.z = PI / 2; S.add(l, x - 0.1, y + 0.36, 0.68);
    [0.3, hh - 0.34].forEach(v => S.add(cyl(0.1, 0.05, M.steel, { axis: 'z', seg: 16 }), x + 0.5, y + v, 0.68));
  }
  S.wire([[-50, 0.12, -30], [-24, 0.12, -14], [-W / 2 - 4, 0.12, -6], [-W / 2 - 1.8, 0.5, -3], [-W / 2 - 0.7, 1.2, -2]]);
  return {
    dark: true, ratio: 1.5, z: 1.12, onHover: (o, h) => { o.userData.to = h ? 1 : 0; },
    cams: [[0, -26, 5, 13, -5, 4.6, 0], [0.5, -7.4, 6, 27, -0.4, 4.9, 0], [1, 13, 8, 20, 3, 5, 0]]
  };
}

/* ---------- 03 · univers : trois socles ---------- */
function univers(S, ctx) {
  S.R = 14; S.at = V(0, 1, 0);
  const base = (x, name, id) => { const g = group(cyl(3.5, 0.5, M.white, { seg: 72 }), cyl(3.56, 0.1, M.ember, { seg: 72 })); g.children[1].position.y = 0.08; S.add(g, x, 0, 0); const h = new THREE.Group(); S.add(h, x, 0.5, 0); return S.pick(h, () => ctx.go('#' + id), `entrer dans l’univers ${name}`); };
  const a = base(-8.4, 'énergie', 'energie'), b = base(0, 'électronique', 'electronique'), c = base(8.4, 'automatisme', 'automatisme');
  const mot = motorAC(0.82); mot.position.set(-0.3, 0, 0.9); mot.rotation.y = -0.35; a.add(mot);
  const tr = group(box(2.6, 2.1, 0.8, M.iron, 0.04)); [-0.75, 0.75].forEach(x => { const w = cyl(0.56, 1.15, M.copper, { seg: 40 }); w.position.set(x, 0.48, 0); w.scale.z = 1.25; tr.add(w); }); tr.position.set(0.2, 0, -1.6); a.add(tr);
  const bd = on(pcb(4.6, 4.2, { seed: 23 }), [chip(1.9, 1.9, 8, 'STM32', { quad: true, h: 0.3 }), 0, 0], [header(8), 0, -1.6], [usb(), -1.7, 0, -PI / 2], [elco(0.3, 0.6), 1.6, 1.2], [elco(0.22, 0.45), 1.6, 0.3], [smds([[-1.2, 0, 1.3], [-0.6, 0, 1.3], [0, 0, 1.3], [0.6, 0, 1.3], [1.7, 0, -0.6, 1.57]]), 0, 0]); bd.position.y = 0.9; b.add(bd);
  const lv = led(0.13); lv.position.set(1.1, 0.16, -1); bd.add(lv);
  const cv = conveyor(5.6, 1.5, 1.35); cv.rotation.y = 0.25; c.add(cv); const ct = [0, 1].map(i => { const k = carton(i ? 0.8 : 1.05); cv.add(k); k.position.y = 1.36; return k; });
  const plc = module(1.5, 1.6, 0.9, { mat: M.graph, lamp: true }); plc.position.set(0.4, 0, -2.2); c.add(plc);
  S.wire([[-50, 0.12, -28], [-26, 0.12, -14], [-14, 0.12, -7], [-8.4, 0.12, -4.6], [-4, 0.12, -3.4], [0, 0.12, -4.8], [4, 0.12, -3.4], [8.4, 0.12, -4.6], [15, 0.12, -2], [40, 0.12, 4]]);
  S.on((t, p, dt) => {
    mot.userData.rot.rotation.x = t * 7; bd.position.y = 0.95 + Math.sin(t * 1.1) * 0.12; bd.rotation.y = Math.sin(t * 0.4) * 0.25 - 0.2; lv.userData.set(Math.sin(t * 5) > 0 ? 1 : 0.1);
    cv.userData.run(dt * 0.9); ct.forEach((k, i) => { const u = (t * 0.16 + i * 0.5) % 1; k.position.x = -2.5 + u * 5; k.scale.setScalar(Math.min(1, u * 9, (1 - u) * 9) * (i ? 0.999 : 1) || 0.001); }); plc.userData.lamp.userData.set(Math.floor(t * 3) % 2);
  });
  return {
    ratio: 1.55, z: 1.05, cams: [[0, -24, 11, 16, -7, 1.4, 0], [0.5, 0, 15.5, 26.5, 0, 1.2, 0], [1, 22, 10, 15, 7, 1.4, 0]],
    hots: [
      { at: V(-8.4, 3.5, 1), t: 'Énergie', d: 'Alimentations, machines, départs moteurs et schémas : convertir et distribuer.' },
      { at: V(0, 2.4, 0), t: 'Électronique', d: 'Du schéma KiCad à la carte gravée, du microcontrôleur aux mesures RF.' },
      { at: V(8.4, 3.3, 0), t: 'Automatisme', d: 'Ladder, Grafcet, Modbus, régulation : faire tourner une ligne.' }
    ]
  };
}

/* ---------- 04 · compétences : quatre puces, quatre supports ---------- */
function competences(S) {
  S.R = 11; S.at = V(0, 0, 0);
  const T = [['C1', 'concevoir'], ['C2', 'vérifier'], ['C3', 'maintenir'], ['C4', 'implanter']], P = [[-3.1, -1.9], [3.1, -1.9], [-3.1, 2.2], [3.1, 2.2]];
  const bd = pcb(14, 10, { seed: 41, dense: 0.8, res: 1536 }); bd.position.y = 0.5; S.add(bd);
  [[-6.4, -4.4], [6.4, -4.4], [-6.4, 4.4], [6.4, 4.4]].forEach(([x, z]) => S.add(cyl(0.22, 0.5, M.gold, { seg: 6 }), x, 0, z));
  const items = P.map(([x, z], i) => {
    const so = box(3.7, 0.5, 2.5, M.graph, 0.06), inner = box(2.5, 0.06, 1.7, M.ink, 0.02); so.position.set(x, 0.66, z); inner.position.set(x, 1.12, z); S.g.add(so, inner);
    const c = chip(2.9, 1.8, 8, T[i][0] + '\n' + T[i][1], { h: 0.5, ts: 0.46, mat: i === 3 ? M.ember : M.ink }); c.position.set(x, 1.05, z); S.g.add(c);
    if (i === 3) c.traverse(o => { if (o.material && o.material.isMeshBasicMaterial) o.material.color.set('#fff'); });
    const l = led(0.15); l.position.set(x + 2.35, 0.66, z - 0.9); S.g.add(l);
    return { c, l };
  });
  [[-6, 0.2], [6, 0.2], [0, -4], [0, 4.1]].forEach(([x, z], i) => { const e = i < 2 ? elco(0.42, 0.95) : header(9); e.position.x += x; e.position.z += z; e.position.y += 0.66; S.g.add(e); });
  S.wire([[-46, 0.12, -34], [-20, 0.12, -16], [-11, 0.12, -7], [-8, 0.5, -3.2], [-6.6, 0.9, -2.4]]);
  S.on((t, p) => items.forEach((o, i) => {
    const k = ease(seg(p, 0.1 + i * 0.07, 0.25 + i * 0.07));
    o.c.position.y = lerp(1.05 + 7 + i * 0.6, 1.05, k); o.c.rotation.y = (1 - k) * (i % 2 ? -1.1 : 1.1); o.c.rotation.z = (1 - k) * 0.35; o.l.userData.set(k > 0.985 ? 0.75 + 0.25 * Math.sin(t * 3 + i) : 0);
  }));
  return {
    z: 1.2, cams: [[0, 9, 7, 19, 0, 4, 0], [0.5, -7.5, 13, 17.5, 0, 0.6, 0.2], [1, -17, 9, 6, 0, 0.6, 0]],
    hots: [
      { at: items[0].c, up: 1.7, t: 'C1 · Concevoir', d: 'De l’étude du besoin au prototype : schéma, routage, code bas niveau.' },
      { at: items[1].c, up: 1.7, t: 'C2 · Vérifier', d: 'Mesurer, caractériser, puis certifier la conformité.' },
      { at: items[2].c, up: 1.7, t: 'C3 · Maintenir', d: 'Diagnostiquer, dépanner et faire durer un système.' },
      { at: items[3].c, up: 1.7, t: 'C4 · Implanter', d: 'La compétence du parcours ESE en BUT 3 : mettre un système matériel ou logiciel sur sa cible.' }
    ]
  };
}

/* ---------- 05 · certifications : la station radio ---------- */
function certifications(S) {
  S.R = 13; S.at = V(0, 2, 0);
  const hist = [], R = rng(77);
  const rig = instrument({
    w: 8.4, h: 3.6, d: 4, title: '144 MHz · FM', shell: M.graph, knobs: 0, ports: 0, sw: 0.6, draw: (x, W, H, t) => {
      const line = []; for (let i = 0; i < 64; i++) { const f = i / 64, d = Math.abs(f - 0.5 - 0.02 * Math.sin(t)); line.push(clamp(0.1 + R() * 0.22 + Math.exp(-d * d * 1800) + 0.5 * Math.exp(-((f - 0.78) ** 2) * 2600) * (Math.sin(t * 2) > 0 ? 1 : 0.15))); }
      hist.unshift(line); hist.length = Math.min(hist.length, 34);
      const h0 = H * 0.42; x.strokeStyle = C.ember; x.lineWidth = 3; x.beginPath(); line.forEach((v, i) => { const y = h0 - v * h0 * 0.8; i ? x.lineTo(i / 63 * W, y) : x.moveTo(0, y); }); x.stroke();
      hist.forEach((l, j) => l.forEach((v, i) => { x.fillStyle = `rgba(${Math.round(60 + v * 193)},${Math.round(40 + v * 90)},${Math.round(40 + v * 20)},${0.15 + v * 0.85})`; x.fillRect(i / 64 * W, h0 + 8 + j / 34 * (H - h0), W / 64 + 1, (H - h0) / 34 + 1); }));
      text2d(x, '144,000 MHz', 14, 22, 24);
    }
  });
  const dial = knob(0.95, 0.5, { mat: M.ink }); dial.position.set(2.9, 2, 2); rig.add(dial); [[2, 0.72], [2.9, 0.72], [3.7, 0.72]].forEach(([x, y]) => { const k = knob(0.24, 0.2, { mat: M.ember }); k.position.set(x, y, 2); rig.add(k); });
  S.add(rig, -3.6, 0, -0.5, 0.3);
  // manipulateur morse
  const key = group(box(2.6, 0.24, 1.3, M.wood, 0.06)), arm = group(box(2.1, 0.12, 0.26, M.gold, 0.04)), kn = cyl(0.34, 0.16, M.ink); kn.position.set(0.95, 0.14, 0); arm.add(kn); arm.position.set(0.1, 0.62, 0); key.add(arm);
  [-0.3, 0.3].forEach(z => { const p = cyl(0.09, 0.62, M.gold); p.position.set(-0.4, 0.2, z); key.add(p); }); S.add(key, 0.4, 0, 3.6, -0.5);
  // antenne sur trépied
  const mast = cyl(0.13, 6.2, M.steel), ant = hb9cv(0.92), head = group(ant); S.add(mast, 5.2, 0, -1.6); S.add(head, 5.2, 6.3, -1.6);
  [0, 1, 2].forEach(i => { const a = i / 3 * TAU + 0.4; S.add(tube([[5.2, 2.4, -1.6], [5.2 + Math.cos(a) * 2, 0.05, -1.6 + Math.sin(a) * 2]], 0.08, M.iron, 4)); });
  const w = waves({ n: 5, r0: 1, r1: 8, open: 1.2 }); w.position.x = 1; head.add(w); S.on(w.userData.tick);
  S.add(cable([[-1.4, 0.7, -2.5], [0.2, 0.15, -3.4], [3, 0.13, -3.2], [4.7, 0.6, -2], [5.05, 3, -1.55], [5.15, 6, -1.55]], 0.08)).userData.pulse(-1);
  S.wire([[-50, 0.12, -34], [-24, 0.12, -17], [-12, 0.12, -8], [-8.8, 0.6, -4.2], [-7, 1.2, -2.6]]);
  const CQ = '1110101110100000011101110101110000000000', code = t => CQ[Math.floor(t * 7) % CQ.length] === '1';
  S.on(t => { const k = code(t) ? 1 : 0; arm.rotation.z = -k * 0.07; head.rotation.y = Math.sin(t * 0.35) * 0.5 - 0.1; w.userData.level = 0.35 + k * 0.65; dial.userData.rot.rotation.z = Math.sin(t) * 0.7; });
  return {
    z: 1.24, cams: [[0, -18, 6, 14, -3, 2, 0], [0.5, 0.6, 7, 23, -0.2, 3.3, 0], [1, 15, 9, 17, 3, 4.4, -1]],
    hots: [
      { at: V(-3.8, 4.2, 0.6), t: 'Licence radio', d: 'Équivalent HAREC, délivré par l’ANFR le 19 janvier 2026.' },
      { at: V(5.2, 7.2, -1.6), t: 'HB9CV', d: 'Mon antenne directive à 144 MHz, réglée au VNA.', open: 'radio' },
      { at: V(0.6, 1.1, 3.6), t: 'CQ, CQ', d: 'Le manipulateur bat « CQ » en morse : l’appel général des radioamateurs.' }
    ]
  };
}

/* ---------- 06 · parcours : survol d'une ville-circuit ---------- */
function parcours(S) {
  S.R = 24; S.at = V(0, 0, 0); S.grid = false;
  const bd = pcb(110, 30, { seed: 5, dense: 0.5, res: 3600, holes: false, r: 1, tint: '#f1eee6', line: '#cfcabc' }); bd.position.y = -0.17; S.add(bd);
  const R = rng(8), road = [[-50, -5], [-34, -4], [-24, -3.4], [-14, -2.4], [-4, -4], [7, -4.2], [16, -2.6], [25, -3.2], [36, -4], [52, -5]].map(([x, z]) => V(x, 0.09, z));
  const tr = cable(road, 0.17, { color: '#8a6a3c', k: 22, seg: 260 }); tr.scale.y = 0.5; S.add(tr); S.on((t, p) => tr.userData.pulse(0.14 + p * 0.68));
  const stops = [[-23, 'Dakar', 'bac scientifique', M.ink], [-6, 'Rouen', 'BUT 1', M.ink], [10, 'Bordeaux', 'BUT 2 et 3', M.ember], [24, 'Exail', 'stage', M.ink]].map(([x, a, b, m], i) => {
    const z = -7.6, c = chip(4.4, 3.4, 9, '', { quad: true, h: 1.5 + i * 0.5, mat: m }); S.add(c, x, 0, z);
    const l1 = label(a, 1.25, { font: SANS, weight: 600, color: C.bone, flat: true }), l2 = label(b, 0.6, { color: C.bone, flat: true, opacity: 0.75 }); const y = c.userData.top + 0.02; l1.position.set(x, y, z - 0.35); l2.position.set(x, y, z + 0.75); S.g.add(l1, l2);
    const d = led(0.3); d.position.set(x + 1.5, y, z - 1.2); S.g.add(d); return { x, d, c };
  });
  // les immeubles : condensateurs, connecteurs, puces
  for (let i = 0; i < 62; i++) {
    const x = -34 + R() * 68, z = -6 - R() * 8.6;
    if (stops.some(s => Math.abs(s.x - x) < 3.6 && Math.abs(z - s.c.position.z) < 3.4)) continue;
    const k = R(), o = k < 0.4 ? elco(0.5 + R() * 0.6, 1 + R() * 3.6, k < 0.1 ? M.ember : k < 0.24 ? M.smoke : M.ink) : k < 0.62 ? chip(1.6 + R(), 1.5, 4, '', { h: 0.5 + R() * 1.4 }) : k < 0.78 ? header(3 + Math.floor(R() * 5), 2) : box(1 + R(), 0.6 + R() * 1.6, 0.9 + R(), k < 0.88 ? M.steel : M.ash, 0.12);
    S.add(o, x, 0, z, R() > 0.5 ? PI / 2 : 0);
  }
  S.on((t, p) => stops.forEach(s => s.d.userData.set(clamp((-52 + (0.14 + p * 0.68) * 104 - s.x) * 0.4 + 0.5))));
  return {
    linear: true, ratio: 1.5, par: 0.05,
    cams: [[0, -44, 9, 17, -25, 1.6, -3], [0.3, -31, 8.6, 17, -17, 0.9, -4.4], [0.5, -13, 8.4, 17.5, -1, 0.9, -4.4], [0.7, 5, 8.6, 17, 14, 1, -4.4], [1, 20, 13, 20, 25, 1.6, -3]],
    hots: stops.map((s, i) => ({ at: s.d, up: 0.6, t: ['Dakar', 'Rouen', 'Bordeaux', 'Exail'][i], ...[
      { d: 'Baccalauréat sciences expérimentales au lycée Issa Laye, mention Bien.' }, { d: 'Première année de BUT GEII : premières cartes, VHDL, électrotechnique.' },
      { d: 'BUT 2 et 3, parcours électronique et systèmes embarqués.' }, { d: 'Dix semaines de stage à Gradignan, d’avril à juin 2026.', open: 'exail' }][i] }))
  };
}

/* ---------- 07 · engagement : un circuit en dérivation ---------- */
function engagement(S) {
  S.R = 13; S.at = V(0, 1, 0);
  const bat = group(box(3, 2.2, 2, M.ink, 0.16)), bl = label('12 V', 0.6, { color: C.bone, weight: 600 }); bl.position.set(0, 1.1, 1.01); bat.add(bl); [-0.8, 0.8].forEach((x, i) => { const p = cyl(0.24, 0.4, i ? M.ember : M.iron); p.position.set(x, 2.2, 0); bat.add(p); }); S.add(bat, -9.4, 0, 0);
  [[-1.5, M.copper], [1.5, M.copper]].forEach(([z, m]) => { const r = cyl(0.1, 16.4, m, { axis: 'x' }); S.add(r, 0.7, 1.2, z); [-7, 0.7, 8.4].forEach(x => S.add(cyl(0.16, 1.2, M.white), x, 0, z)); });
  S.add(tube([[-10.2, 2.5, 0], [-10, 3.1, 0.4], [-8.6, 2.2, 1.4], [-7.4, 1.2, 1.5]], 0.08, M.ink, 30)); S.add(tube([[-8.6, 2.5, 0], [-8.4, 3, -0.4], [-7.9, 2.1, -1.3], [-7.4, 1.2, -1.5]], 0.08, M.ember, 30));
  const bulbs = [0, 1, 2, 3, 4, 5].map(i => { const b = bulb(), x = -5.6 + i * 2.6; S.add(b, x, 0.9, 0); S.add(box(1.5, 0.9, 1.4, M.white, 0.08), x, 0, 0); [-1, 1].forEach(s => S.add(tube([[x, 1.1, s * 0.4], [x, 1.2, s * 1.5]], 0.05, M.copper, 4))); return b; });
  // cagettes de fruits et légumes
  const crate = (x, z, ry, m1, m2, seed) => {
    const g = new THREE.Group(), R = rng(seed), f = [];
    [0.25, 0.85, 1.45].forEach(y => { [[0, 1.3, 3.6, 0.1], [0, -1.3, 3.6, 0.1]].forEach(([a, b, w, d]) => { const s = box(w, 0.42, d, M.wood, 0.03); s.position.set(a, y - 0.2, b); g.add(s); }); [-1.75, 1.75].forEach(a => { const s = box(0.1, 0.42, 2.6, M.wood, 0.03); s.position.set(a, y - 0.2, 0); g.add(s); }); });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) f.push([-1.2 + i * 0.8 + R() * 0.1, 1.35 + R() * 0.22, -0.8 + j * 0.8 + R() * 0.1, 0, 0, 0, 0.9 + R() * 0.25]);
    g.add(many(new THREE.SphereGeometry(0.44, 24, 16), m1, f.filter((_, i) => i % 3)), many(new THREE.SphereGeometry(0.44, 24, 16), m2, f.filter((_, i) => !(i % 3))));
    S.add(g, x, 0, z, ry); return g;
  };
  crate(-3.4, 5, 0.25, M.ember, M.gold2 || (M.gold2 = new THREE.MeshStandardMaterial({ color: '#e0b04a', roughness: 0.5 })), 3); crate(2.4, 5.6, -0.2, M.leaf || (M.leaf = new THREE.MeshStandardMaterial({ color: '#6f8f5a', roughness: 0.6 })), M.ember, 9);
  S.wire([[-50, 0.12, -32], [-26, 0.12, -16], [-15, 0.12, -6], [-12, 0.5, -1.8], [-10.8, 1.1, -0.3]]);
  S.on((t, p) => bulbs.forEach((b, i) => b.userData.set(ease(seg(p, 0.24 + i * 0.045, 0.32 + i * 0.045)) * (0.94 + 0.06 * Math.sin(t * 7 + i * 2)))));
  return {
    ratio: 1.5, z: 1.12, cams: [[0, -20, 5, 14, -7, 1.6, 0], [0.5, -3, 8.5, 26, -1, 1.5, 1.2], [1, 14, 6, 15, 4, 1.6, 1]],
    hots: [
      { at: V(-0.4, 3.6, 0), t: 'En dérivation', d: 'Chaque branche reçoit la même tension. C’est aussi l’idée d’une distribution COP1.' },
      { at: V(-3.4, 2.1, 5), t: 'Mise en place', d: 'Installer les stands et préparer les cagettes avant l’ouverture.' }
    ]
  };
}

/* ---------- 08 · passions : une pile de téléviseurs, un univers par écran ---------- */
function passions(S) {
  S.R = 12; S.at = V(0, 3, 0);
  const INK = '#0a0c0d', dots = (x, W, H, col, s, f, a = 0.4) => { x.fillStyle = col; const c = Math.cos(a), n = Math.sin(a); for (let u = -W; u < W * 1.4; u += s) for (let v = -W; v < W * 1.4; v += s) { const px = u * c - v * n, py = u * n + v * c; if (px < -s || py < -s || px > W + s || py > H + s) continue; const r = f(px / W, py / H) * s; if (r > 0.4) { x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); } } };
  const P = [
    (x, W, H, t) => { x.fillStyle = C.ember; x.fillRect(0, 0, W, H); dots(x, W, H, '#ffe600', 13, (u, v) => (Math.floor((Math.atan2(v - 0.5, u - 0.5) + t * 0.25) / TAU * 16 + 32) % 2 ? 0.34 : 0)); const y = H * 0.5 - Math.abs(Math.sin(t * 2.6)) * H * 0.2; x.fillStyle = C.bone; x.strokeStyle = INK; x.lineWidth = 7; x.beginPath(); x.arc(W / 2, y + H * 0.1, H * 0.2, 0, TAU); x.fill(); x.stroke(); x.fillStyle = INK; x.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + t; x.lineTo(W / 2 + Math.cos(a) * H * 0.08, y + H * 0.1 + Math.sin(a) * H * 0.08); } x.fill(); },
    (x, W, H, t) => { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2d1d70'); g.addColorStop(1, '#0b0f24'); x.fillStyle = g; x.fillRect(0, 0, W, H); dots(x, W, H, '#ec008c', 11, (u, v) => 0.3 * (1 - v)); x.fillStyle = '#ffe600'; x.beginPath(); x.arc(W * 0.66, H * 0.34, H * 0.17, 0, TAU); x.fill(); const R = rng(4); for (let i = 0; i < 9; i++) { const h = H * (0.25 + R() * 0.35), a = i / 9 * W; x.fillStyle = INK; x.fillRect(a, H - h, W / 9 + 1, h); x.fillStyle = '#ffe600'; for (let k = 0; k < 7; k++) if (R() > 0.45 && Math.sin(t + k * 7 + i) > -0.6) x.fillRect(a + 6 + (k % 3) * 11, H - h + 10 + Math.floor(k / 3) * 15, 5, 8); } },
    (x, W, H, t) => { x.fillStyle = '#eceae2'; x.fillRect(0, 0, W, H); dots(x, W, H, INK, 9, (u, v) => 0.5 * Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.55) * 1.6)); x.fillStyle = C.bone; x.strokeStyle = INK; x.lineWidth = 6; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(W / 2, H * 0.36); x.quadraticCurveTo(W / 2 + s * W * 0.17, H * 0.26, W / 2 + s * W * 0.34, H * 0.36); x.lineTo(W / 2 + s * W * 0.34, H * 0.78); x.quadraticCurveTo(W / 2 + s * W * 0.17, H * 0.68, W / 2, H * 0.78); x.closePath(); x.fill(); x.stroke(); }); x.fillStyle = C.ember; x.fillRect(W * 0.485, H * 0.36, W * 0.03, H * 0.5); },
    (x, W, H, t) => { x.fillStyle = C.bone; x.fillRect(0, 0, W, H); x.fillStyle = INK; const R = rng(9 + Math.floor(t * 8) % 3); for (let i = 0; i < 80; i++) { const a = i / 80 * TAU, r = 0.36 + R() * 0.16, w = 0.008 + R() * 0.02; x.beginPath(); x.moveTo(W / 2 + Math.cos(a) * W * r, H / 2 + Math.sin(a) * W * r); x.lineTo(W / 2 + Math.cos(a - w) * W, H / 2 + Math.sin(a - w) * W); x.lineTo(W / 2 + Math.cos(a + w) * W, H / 2 + Math.sin(a + w) * W); x.fill(); } x.font = `900 ${H * 0.5}px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!!', W / 2, H * 0.53); x.textAlign = 'left'; },
    (x, W, H, t) => { x.fillStyle = '#ffe600'; x.fillRect(0, 0, W, H); dots(x, W, H, '#ec008c', 12, (u, v) => 0.18 + 0.2 * Math.sin(u * 7 + t * 1.6) * Math.cos(v * 6 - t)); x.font = `900 ${H * 0.82}px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; [['#00a7e1', -9, 7], ['#ec008c', 8, -5], [INK, 0, 0]].forEach(([c, a, b]) => { x.fillStyle = c; x.fillText('K', W / 2 + a, H * 0.54 + b); }); x.textAlign = 'left'; }
  ];
  const tv = (w, i, mat) => {
    const g = new THREE.Group(), h = w * 0.8, d = w * 0.8, st = { i, z: 0 };
    const b = box(w, h, d, mat, w * 0.09); b.position.y = 0.16; g.add(b); const back = box(w * 0.66, h * 0.66, d * 0.4, M.ink, 0.15); back.position.set(0, h * 0.17 + 0.16, -d * 0.6); g.add(back);
    const fr = box(w * 0.76, h * 0.78, 0.2, M.ink, w * 0.08); fr.position.set(-w * 0.075, h * 0.11 + 0.16, d / 2); g.add(fr);
    const s = screen(w * 0.68, h * 0.68, (x, W, H, t) => {
      P[st.i % 5](x, W, H, t); x.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < H; y += 4) x.fillRect(0, y, W, 1.5);
      if (st.z > t || Math.sin(t * 1.7 + i * 4) > 0.985) { for (let k = 0; k < 5; k++) { const y = Math.random() * H, hh = 6 + Math.random() * 26; x.drawImage(x.canvas, 0, y, W, hh, (Math.random() - 0.5) * 60, y, W, hh); } }
    }, { px: 300, fps: 12 }); s.position.set(-w * 0.075, h * 0.5 + 0.16, d / 2 + 0.105); g.add(s);
    [0.68, 0.44].forEach((k, j) => { const q = knob(w * 0.055, 0.16, { mat: j ? M.ember : M.ink }); q.position.set(w * 0.4, h * k + 0.16, d / 2); g.add(q); });
    let clock = 0; S.on(t => { clock = t; });
    return S.pick(g, () => { st.i++; st.z = clock + 0.5; }, 'zapper');
  };
  [[4.6, 0, M.shell, -4.2, 0, 0.4, 0.22], [5.2, 1, M.graph, 0.9, 0, 0, -0.06], [3.8, 3, M.white, 5.7, 0, 0.8, -0.34], [3.7, 4, M.ember, -2, 0, -0.1, 0.12], [3.3, 2, M.shell, 1.9, 0, 0, -0.15]].forEach(([w, i, m, x, , z, r], k) => S.add(tv(w, i, m), x, k === 3 ? 3.85 : k === 4 ? 4.32 : 0, z, r));
  [-1, 1].forEach(s => S.add(tube([[-2, 6.9, -0.4], [-2 + s * 1.3, 9.2, -0.7]], 0.04, M.steel, 4))); S.add(sphere(0.24, M.ink), -2, 6.95, -0.4);
  S.wire([[-46, 0.12, -28], [-22, 0.12, -13], [-10, 0.12, -6], [-4.4, 0.3, -4], [0.6, 0.6, -3.6], [6, 0.12, -4], [20, 0.12, -1], [44, 0.12, 5]]);
  return { z: 1.18, cams: [[0, 15, 4, 15, 2, 3, 0], [0.5, -2.5, 5, 21, 0.8, 3.6, 0], [1, -14, 8, 14, -1, 3.6, 0]], hots: [{ at: V(1, 4.3, 3), t: 'Zappez', d: 'Cinq écrans, cinq univers. Cliquez sur un téléviseur pour changer de chaîne.' }] };
}

/* ---------- 09 · cv : la table traçante ---------- */
function cv(S) {
  S.R = 11; S.at = V(0, 0, 0);
  S.add(box(11, 0.7, 13, M.shell, 0.2)); S.add(box(9.8, 0.06, 11.8, M.graph, 0.02), 0, 0.68, 0);
  const W = 640, H = 905, L = []; let y = 60; const R = rng(12);
  L.push([48, y, 330, 30, 1]); y += 46; L.push([48, y, 210, 12, 0]); y += 50;
  for (let s = 0; s < 4; s++) { L.push([48, y, 120 + R() * 60, 15, 1]); y += 34; for (let i = 0; i < 4; i++) { L.push([48, y, 300 + R() * 240, 7, 0]); y += 22; } y += 34; }
  const total = L.reduce((a, l) => a + l[2], 0), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 10.46).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 })); paper.receiveShadow = true; S.add(paper, 0, 0.75, 0);
  const gan = new THREE.Group(); gan.add(box(11.4, 0.5, 0.9, M.white, 0.12)); [-1, 1].forEach(s => { const b = box(0.7, 0.9, 1.5, M.ink, 0.1); b.position.set(s * 5.5, -0.7, 0); gan.add(b); const r = cyl(0.09, 13, M.steel, { axis: 'z' }); S.add(r, s * 5.5, 0.95, 0); }); gan.position.y = 1.6; S.g.add(gan);
  const car = group(box(1.1, 0.9, 1.2, M.ink, 0.12)), pen = group(cyl(0.16, 1.5, M.ember), cyl(0.05, 0.3, M.steel, { r2: 0.13 })); pen.children[0].position.y = 0.28; car.children[0].position.set(0, 1.5, 0); pen.position.set(0, 0.76, 0.75); car.add(pen); S.g.add(car);
  let drawn = -1;
  S.on((t, p) => {
    const k = clamp((p - 0.12) / 0.7) * total; let left = k, px = 48, py = 60;
    if (Math.abs(k - drawn) > 0.8 || drawn < 0) {
      drawn = k; x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, W, H);
      for (const [a, b, w, h, s] of L) { const q = Math.min(w, left); if (q <= 0) break; x.fillStyle = s ? '#001011' : '#8d9593'; x.fillRect(a, b, q, h); px = a + q; py = b + h / 2; left -= q; }
      if (k >= total - 1) { x.fillStyle = C.ember; x.beginPath(); x.arc(W - 78, 82, 26, 0, TAU); x.fill(); }
      tex.needsUpdate = true; S.px = (px / W - 0.5) * 7.4; S.pz = (py / H - 0.5) * 10.46;
    }
    car.position.x = lerp(car.position.x, S.px, 0.5); car.position.z = lerp(car.position.z, S.pz - 0.75, 0.5); gan.position.z = car.position.z; pen.position.y = 0.76 + (k >= total - 1 || k <= 0 ? 0.5 : Math.abs(Math.sin(t * 24)) * 0.02);
  });
  S.wire([[-46, 0.12, -24], [-20, 0.12, -14], [-8, 0.12, -10], [-2, 0.12, -8.6], [-1, 0.4, -6.4]]);
  return { z: 1.24, cams: [[0, 12, 5, 13, 0, 1, 0], [0.5, -5.5, 14, 14, 0, 0.6, 0], [1, -12, 18, 5, 0, 0.6, 0]], hots: [{ at: V(3.2, 0.9, 3.6), t: 'Une page', d: 'Le CV est imprimable, et tracé ici au rythme de votre défilement.' }] };
}

/* ---------- 10 · contact : l'antenne ---------- */
function contact(S) {
  S.R = 15; S.at = V(0, 4, 0);
  const mast = new THREE.Group(), H = 9; [0, 1, 2].forEach(i => { const a = i / 3 * TAU; mast.add(tube([[Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], [Math.cos(a) * 0.32, H, Math.sin(a) * 0.32]], 0.09, M.iron, 4)); });
  for (let k = 0; k < 9; k++) { const r = i => lerp(1.5, 0.32, i / 9), y = i => i * H / 9; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, b = (i + 1) / 3 * TAU; mast.add(tube([[Math.cos(a) * r(k), y(k), Math.sin(a) * r(k)], [Math.cos(b) * r(k + 1), y(k + 1), Math.sin(b) * r(k + 1)]], 0.045, M.iron, 2)); } }
  S.add(mast); S.add(box(4.4, 0.5, 4.4, M.white, 0.1), 0, -0.02, 0);
  const hut = group(box(3.4, 2.4, 2.4, M.shell, 0.14)), dr = box(0.9, 1.6, 0.06, M.ink, 0.03); dr.position.set(-0.8, 0, 1.2); const ld = led(0.13); ld.rotation.x = PI / 2; ld.position.set(0.8, 1.7, 1.2); hut.add(dr, ld); S.add(hut, 6.4, 0, -1.6, -0.3);
  const head = group(hb9cv(1.05)); head.position.y = H + 0.5; S.g.add(head); S.add(cyl(0.16, 1, M.steel), 0, H - 0.2, 0);
  const w = waves({ n: 6, r0: 1.2, r1: 17, open: 1.15, speed: 0.3, width: 0.05 }); w.position.x = 1.2; head.add(w); S.on(w.userData.tick);
  const bc = led(0.24, C.ember, 4); S.add(bc, 0, H + 0.75, 0);
  S.wire([[44, 0.12, -150], [24, 0.12, -70], [9, 0.12, -26], [2.4, 0.12, -9], [-1.6, 0.2, -3], [-1.3, 0.9, -0.5], [-0.9, 3, 0], [-0.4, 7, 0], [-0.1, H + 0.3, 0]], 0.13);
  const CQ = '1110101110100000011101110101110000000000';
  S.on((t, p) => { const k = CQ[Math.floor(t * 6) % CQ.length] === '1' ? 1 : 0; bc.userData.set(0.15 + k * 0.85); ld.userData.set(0.6); const lv = seg(p, 0.42, 0.6); w.userData.level = lv * (0.45 + k * 0.55); head.rotation.y = -0.25 + Math.sin(t * 0.3) * 0.22; });
  return { cams: [[0, -19, 2.4, 17, -4, 3, 0], [0.5, -7, 5, 28, 1, 5.6, 0], [1, 6, 13, 27, 4, 7.6, 0]], hots: [{ at: V(0, 9.4, 0), t: 'Fin du câble', d: 'Le signal parti de l’oscilloscope est arrivé à l’antenne. À vous de répondre.' }] };
}

export const ROOMS = { profil, projets, univers, competences, certifications, parcours, engagement, passions, cv, contact };
