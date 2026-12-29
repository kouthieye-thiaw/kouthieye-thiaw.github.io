/* La visite du Vogue Merry, de la porte au lever du jour.
   Ce fichier ne fait que la mise en scène : quand s'allume quoi, où regarde la caméra, qui parle, ce que fait chaque touche.
   La lumière est dans scene.js, la conduite dans robot.js, les vingt-sept arrêts dans lieux.js, l'ordre de l'histoire dans recit.js, ce qu'elle écrit à l'image dans planche.js, les photos et les films que tiennent les deux bras dans souvenirs.js, l'interface dans tableau.js, le son dans son.js, le générique dans epilogue.js. */
import * as THREE from '../../lib/three.module.min.js';
import { charger } from './donnees.js';
import { univers } from './matiere.js';
import { Image3 } from './image.js';
import { Atelier } from './chauffe.js';
import { Regulateur, Glisse } from './regulateur.js';
import { Merry, HEURES, copie, recettes, ombres } from './scene.js';
import { Terrain, Robot, Suiveuse, ecart } from './robot.js';
import { monter } from './ecrans.js';
import { Son } from './son.js';
import { lieux, etat } from './lieux.js';
import { RECIT, ORDRE, PROJETS19, QUAND, PIECES, CASES } from './recit.js';
import { Planche } from './planche.js';
import { Souvenirs } from './souvenirs.js';
import { Pieces } from './pieces.js';
import { Visionneuse } from './visionneuse.js';
import { Tableau } from './tableau.js';
import { Entrees } from './entrees.js';
import { Epilogue, TEMPS } from './epilogue.js';
import { VERGUE } from './voile.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x)), doux = t => { t = borne(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, vers = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), rad = d => d * Math.PI / 180, mix = (a, b, k) => a + (b - a) * k;
const garde = { lis(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }, ecris(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navigation privée */ } } };
const LOCAL = /^(localhost|127\.)/.test(location.hostname);
const longueur = P => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; };
const serre = (P, pas = 1) => { const R = []; for (let i = 0; i < P.length - 1; i++) { const n = Math.max(1, Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / pas)); for (let k = 0; k < n; k++) R.push([mix(P[i][0], P[i + 1][0], k / n), mix(P[i][1], P[i + 1][1], k / n)]); } R.push([...P[P.length - 1]]); return R; };
/* un tube ou un filament qui accroche : deux éclats, un trou, puis la pleine lumière */
const accroche = k => k < .10 ? .55 : k < .19 ? .06 : k < .31 ? .85 : k < .38 ? .22 : .8 + .2 * doux((k - .38) / .62);

/* ce que la machine peut faire tourner sans peiner */
function qualite(n) {
  const doigt = matchMedia('(pointer: coarse)').matches;
  if (doigt && Math.min(screen.width, screen.height) < 900) return { msaa: 2, flou: 0, ombre: 5, carte: 768, poussiere: 90, max: 1.5, min: .7 };
  if (/nvidia|geforce|radeon (rx|pro)|apple m\d|arc\(tm\) a/i.test(n)) return { msaa: 4, flou: 1, ombre: 18, carte: 1024, poussiere: 260, rayon: 13, prises: 34, max: 1.5, min: .7 };
  return { msaa: 4, flou: 1, ombre: 14, carte: 1024, poussiere: 180, rayon: 11, prises: 22, max: 1, min: .55, depart: .86 };
}

/* la porte pendant le chargement : un balayage d'oscilloscope qui avance avec les données */
function balayage(c) {
  const x = c.getContext('2d'); let p = 0, q = 0, vie = true, fin = 0, raf = 0;
  const d = () => {
    if (!vie) return; if (fin && (fin = Math.min(1.001, fin + .035)) > 1) vie = false; if (vie) raf = requestAnimationFrame(d); const r = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W) return; if (c.width !== (W * r | 0)) { c.width = W * r; c.height = H * r; } x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); q += (p - q) * .07;
    const t = performance.now() / 1000, X = W * q, a = (1 - fin) * 26; x.lineJoin = 'round'; x.lineWidth = 2; x.strokeStyle = `rgba(253,83,33,${.95 * (1 - fin)})`; x.beginPath(); for (let i = 0; i <= X; i += 2) { const u = i / W, y = H / 2 - a * Math.sin(u * 26 - t * 5.2) * Math.sin(u * 3.1 + .2) * (.35 + .65 * Math.sin(u * 7.3 + t * .8) ** 2); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); if (!fin && X > 2) { const u = X / W; x.fillStyle = '#fcfbf8'; x.beginPath(); x.arc(X, H / 2 - a * Math.sin(u * 26 - t * 5.2) * Math.sin(u * 3.1 + .2) * (.35 + .65 * Math.sin(u * 7.3 + t * .8) ** 2), 4, 0, 7); x.fill(); }
  };
  d(); return { avance(v) { p = Math.max(p, v); }, fin() { p = 1; fin ||= .001; }, stop() { vie = false; cancelAnimationFrame(raf); } };
}

/* o : { hote, calme, dossier(id), lire(ancre), escale le projet où commencer } */
export async function ouvrir({ hote, calme, dossier, lire, escale, fin = new AbortController() }) {
  const $ = s => hote.querySelector(s), vue = $('.m-vue'), porte = $('.m-porte'), feu = $('.m-feu'), FEU = feu.innerHTML, bson = $('.m-porte__son'), signal = fin.signal;
  const memo = garde.lis('kt-monde') || { vus: [] }, son = new Son(garde.lis('kt-muet') || false), bal = balayage($('.m-porte__ligne'));
  const muet = b => { son.muet(b); garde.ecris('kt-muet', b); bson.setAttribute('aria-pressed', b); bson.textContent = b ? 'Remettre le son' : 'Couper le son'; }; muet(son.muetv); bson.addEventListener('click', () => muet(!son.muetv), { signal });
  let veut = false, pret = null, bref = false; const feu2 = hote.querySelector('.m-porte__long'), clic = new Promise(ok => { const va = x => { if (veut) return; veut = true; bref = !(x && x.currentTarget === feu2); if (feu2) feu2.disabled = true; son.reveiller(); if (!pret) { feu.setAttribute('aria-busy', 'true'); feu.textContent = 'L’appareil chauffe…'; } ok(); }; feu.addEventListener('click', va, { signal }); if (feu2) feu2.addEventListener('click', va, { signal }); pret = null; hote._va = va; });

  /* ---------- chargement ---------- */
  // pendant que le monde arrive par le réseau, la carte graphique compile déjà ses programmes : les deux attentes se superposent au lieu de s'ajouter
  const ren = new THREE.WebGLRenderer({ canvas: vue, antialias: false, powerPreference: 'high-performance' }); ren.autoClear = false; ren.outputColorSpace = THREE.LinearSRGBColorSpace; ren.setClearColor(0, 0); ren.setPixelRatio(1); ren.debug.checkShaderErrors = /[?&]verif\b/.test(location.search);
  const at = new Atelier(ren), q = qualite(at.nom), U = univers(), tirage = new Image3(ren, q), om = ombres(ren, U, q), part = [0, 0], dire = () => bal.avance(part[0] * .8 + part[1] * .16), laisser = () => { bal.stop(); ren.dispose(); ren.forceContextLoss(); return null; };
  const chaud = at.preparer([...recettes(U, q, tirage, om), ...tirage.recettes()], k => { part[1] = k; dire(); }); chaud.catch(() => {});
  const D = await charger(p => { part[0] = p; dire(); }, at).catch(x => { if (signal.aborted) return null; throw x; }); if (signal.aborted) return laisser(); await chaud; if (signal.aborted) return laisser();
  await Promise.race([Promise.all(['600 40px Geist', '500 20px "Geist Mono"', '600 30px "Geist Mono"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
  const P = D.man.plan, e = new Merry(ren, D, q, U, tirage, om, at), ter = new Terrain(D.relief, P), rob = new Robot(ter, P), suiv = new Suiveuse(ter), S = etat(), E = monter(e, S), sc = E.scope; suiv.dist = 14; suiv.site = .27;

  /* ---------- le temps de la visite : il s'arrête avec elle ---------- */
  const temps = {
    t: 0, A: [], F: [],
    maj(dt) { this.t += dt; const F = this.F; for (let i = F.length - 1; i >= 0; i--) if (F[i].t <= this.t) { const f = F.splice(i, 1)[0]; f.f(); } const A = this.A; for (let i = A.length - 1; i >= 0; i--) { const a = A[i], k = borne((this.t - a.t) / a.d, 0, 1); a.f(k); if (k >= 1) { A.splice(A.indexOf(a), 1); a.r(); } } },
    apres(s, f) { this.F.push({ t: this.t + s, f }); }, attendre(s) { return new Promise(r => this.apres(s, r)); }, anim(d, f) { return new Promise(r => { this.A.push({ t: this.t, d: Math.max(.001, d), f, r }); }); }
  };

  /* ---------- état de la mise en scène ---------- */
  let mode = 'porte', ici = null, poste = false, refus = null, arret = 0, dedans = 0, jeton = 0, imposee = null, pause = false, jour = false, finie = false, scene = false, guideOn = false, saute = false, cible = null, main = -9, tPose = 0, jg = 0, cligno = 0, roule0 = 0, W = 0, H = 0, focale = 30, souris = [0, 0], sx = 0, sy = 0; const orb = { x: 0, y: 0, z: 1 }, dec = { x: 0, y: 0 };
  const cam = { p: [-24, 8, 9], t: [-19, 40, 9], fov: 40, ouv: .5, de: null, k: 1, d: 1, s: 0, vp: [0, 0, 0], vt: [0, 0, 0] };
  // d'un plan à l'autre, la caméra garde son élan : elle part à la vitesse qu'elle avait, sans à-coup
  const passer = d => { cam.de = { p: [...cam.p], t: [...cam.t], fov: cam.fov, ouv: cam.ouv, vp: [...cam.vp], vt: [...cam.vt] }; cam.k = calme ? 1 : 0; cam.s = 0; cam.d = Math.max(.01, d); };
  let nJ = 0; const noir = (v, d) => { const a = e.image.U.uNoir.value, j = ++nJ; return temps.anim(calme ? .12 : d, k => { if (j === nJ) e.image.U.uNoir.value = mix(a, v, k); }); };

  const tab = new Tableau(hote, {
    plan: () => plan(mode !== 'plan'), ligne: () => suivre(!guideOn), suite: () => suite(), lampe: () => lampe(), son: () => couperSon(), lire: () => partir('#hero'), dossier: id => ouvrirDossier(id), passer: () => sauteIntro(), touche: () => { main = temps.t; jeton++; imposee = null; }, rendreFocus: () => vue.focus({ preventScroll: true })
  });
  const souv = new Souvenirs({ e, hote, calme, son, petit: !q.flou, legende: m => { let c = m.cap; if (c.length > 92) c = c.replace(/ \([^)]*\)/g, ''); if (c.length > 92) c = c.split(/[,;.] /)[0]; return c; }, ouvre: k => media(k) });
  const pla = new Planche(hote, calme); pla.surFrappe = fort => son.frappe(fort); pla.surSouvenir = s => souv.appeler(s.c); pla.surFait = n => FAITS[n] && FAITS[n](); son.sur = c => { tab.dire(c); pla.dire(c, () => guideOn || souv.la); }; son.surNote = i => tab.battement(i);
  /* la première preuve dont parlera le narrateur : le bras la tient déjà quand la phrase commence */
  const premiere = l => ((CASES[l.voix || (l.id === 'exail' ? 'n-stage1' : '')] || []).find(e => e.c) || {}).c, montrer = l => { if (mode === 'visite' && zoneSouv() && l.id !== 'voyage') { tab.aide(null); souv.montrer(l.id, premiere(l)); hote.classList.add('m-bras'); tab.ditImages && tab.ditImages(); } }, oublier = () => { if (souv.la) { const [x, y] = proj(rob.x, rob.y, rob.z + 3); souv.ranger({ x: borne(x, -80, W + 80) - W / 2, y: H / 2 - borne(y, -80, H + 80) }); hote.classList.remove('m-bras'); tab.ditImages && tab.ditImages(); } };
  const pt = (i, x, y, z, r, c) => { const k = e.libre + i; e.lu.iP.setXYZW(k, x, y, z, r); e.lu.iC.setXYZ(k, ...c); }, eteindre = () => { for (let i = 0; i < 24; i++) e.lu.iC.setXYZ(e.libre + i, 0, 0, 0); };
  // panne : tout s'éteint d'un coup, juste après que l'on a vu ce qu'il y avait à voir ; salut : les bras se reconnaissent
  const FAITS = { panne() { oublier(); son.contacteur(); noir(.34, .12); temps.apres(.9, () => noir(1, .9)); }, salut() { souv.salue(); } };
  const C = { e, E, S, rob, ter, son, temps, pt, vue: (p, t, fov, d = 1.4) => { imposee = { p, t, fov }; passer(d); }, dossier: id => ouvrirDossier(id), lire: a => partir(a), ouvrir: u => window.open(u, '_blank', 'noopener'), jouer: f => jouer(f), auMot: (id, m, f) => pla.auMot(id, m, f), retourne: () => souv.retourner(), noir: (v, d) => noir(v, d), pres: id => (L.par[id].pres || 0) * (mode === 'plan' ? .2 : 1), cligno: v => { cligno = v; }, guide: () => guideOn, jour: () => aube() };
  const L = lieux(C); for (const l of L) l.quand = QUAND[l.id]; const vus = PROJETS19.map(() => false), dite = new Set(memo.dites || []);

  /* une petite scène dans la scène ; elle s'interrompt dès qu'on touche à autre chose ou qu'on s'en va */
  let enJeu = 0; const jouer = async f => { const j = enJeu = ++jeton, l = ici; imposee = null; await f(() => j === jeton && l === ici && mode === 'visite'); if (j === jeton && imposee) { imposee = null; passer(1.6); } if (enJeu === j) enJeu = 0; };

  /* ---------- lumière du jour et de la nuit ---------- */
  let hNom = 'noir';
  let hJeton = 0; const heure = (nom, d, f = doux) => { const j = ++hJeton, de = copie(e.h), a = HEURES[hNom].jour, b = HEURES[nom].jour, U = e.U; hNom = nom; if (!!a !== !!b) { U.tPanoA.value = D.I.panoL; U.tPanoB.value = D.I.panoA; } else if (!b) { U.tPanoA.value = D.I.panoN; U.tPanoB.value = D.I.panoL; } return temps.anim(calme ? .2 : d, k => { if (j !== hJeton) return; e.heure(de, nom, f(k)); if (!!a !== !!b) U.uPano.value = b ? k : 1 - k; else if (b) U.uPano.value = 1; }); };
  const lampe = () => { son.interrupteur(); const n = jour ? (hNom === 'aube' ? 'lampe' : 'aube') : hNom === 'lampe' ? 'ecran' : 'lampe'; heure(n, n === 'lampe' && !jour ? 1.1 : .7, n === 'lampe' && !jour ? accroche : doux); boutons(); };
  const boutons = () => { tab.presse('lampe', hNom === 'lampe'); tab.presse('son', !son.muetv); tab.presse('plan', mode === 'plan'); tab.presse('ligne', guideOn, guideOn ? 'Prendre la barre' : 'Écouter le récit'); tab.app.suite.hidden = !guideOn; hote.classList.toggle('m-recit', guideOn); };
  const couperSon = () => { muet(!son.muetv); if (!son.muetv) { son.reveiller(); if (epi.actif) son.finCharge(musique(), chanson ? .68 : .95).then(() => son.finA(epi.t)); } boutons(); };

  /* ---------- un coin de la table se remet sous tension ---------- */
  const allumer = (l, sec) => {
    if (l.on) return; l.on = l.vu = true; const [x, y, w, h] = l.zone, [fx, fy] = l.pieds || [w * .62 + 8, h * .62 + 8], met = k => e.foyer(l.id, x, y, fx, fy, l.teinte, l.force * k); if (sec) met(1); else { temps.anim(1.3, k => met(accroche(k))); son.tension(); }
    l.leds.forEach(([n, v], i) => temps.apres(sec ? 0 : .3 + i * .12, () => e.led(n, v))); l.ecrans.forEach((n, i) => temps.apres(sec ? 0 : .35 + i * .16, () => { E[n].on = 1; })); if (l.allume && !sec) l.allume();
    const k = PROJETS19.indexOf(l.p); if (k >= 0 && !vus[k]) { vus[k] = true; son.note(k); tab.progres(vus, sec ? -1 : k); if (vus.filter(Boolean).length > 16) preparer(); if (!sec && vus.every(Boolean)) temps.apres(1, derniere); } if (!sec) sauve();
  };
  const sauve = () => garde.ecris('kt-monde', { vus: L.filter(l => l.on).map(l => l.id), dites: [...dite], pieces: [...trouvees], x: rob.x, y: rob.y, cap: rob.cap, haut: rob.haut, jour, recit: guideOn, bref });

  /* ---------- arriver quelque part, en repartir ---------- */
  const parler = async (l, redire) => { if (!l.voix || (dite.has(l.id) && !redire)) return; dite.add(l.id); const ok = await son.dire(l.voix, { vite: !guideOn }); if (ok && ici === l && l.apresVoix && mode === 'visite') jouer(l.apresVoix); };
  const nImages = id => (window.PROJECTS ? souv.compte(id) : 0);
  const arriver = l => { ici = l; dedans = 0; refus = null; jeton++; allumer(l); if (guideOn) montrer(l); if (l.entree) l.entree(); if (mode === 'visite') { tab.fiche(l, { images: l.id !== 'voyage' && nImages(l.id) ? { n: nImages(l.id), la: () => souv.la, va: () => images(l) } : null, quand: l.quand, redire: l.voix ? () => parler(l, true) : null, main: () => { suivre(false); if (ici) tab.principal(true); } }); tab.principal(!guideOn); prevenir(l); } };
  const quitter = () => { const l = ici; ici = null; jeton++; oublier(); enJeu = 0; imposee = null; if (l.sortie) l.sortie(); tab.range(); if (poste) { poste = false; passer(guideOn ? 2.4 : 1.6); } };
  const poster = () => { if (poste || !ici) return; poste = true; refus = null; tPose = temps.t; if (!guideOn && tab.aid.classList.contains('est-la')) { hote.classList.add('m-sait'); tab.aide(null); } orb.x = orb.y = 0; orb.z = 1; passer(guideOn ? 2.6 : 2); montrer(ici); parler(ici); };
  const prevenir = l => { const i = ORDRE.indexOf(l.id), n = [l, L.par[ORDRE[i + 1]], L.par[ORDRE[i - 1]]]; n.forEach(x => { if (x && x.voix) son.prechauffe(x.voix); }); if (l.id === 'vna' || l.id === 'exail') son.prechauffe(...[1, 2, 3, 4, 5, 6].map(k => 'n-stage' + k)); };
  const loin = l => { const [x, y, w, h] = l.zone; return l.haut && !rob.haut ? 99 : Math.hypot(Math.max(0, Math.abs(rob.x - x) - w / 2), Math.max(0, Math.abs(rob.y - y) - h / 2)); };
  const zones = dt => {
    let m = null, b = 1e9; for (const l of L) { const d = loin(l); l.pres = 1 - doux((d - l.m) / 24); if (d < l.m + (l === ici ? 3 : 0)) { const a = P.lieux[l.id], v = d + .15 * Math.hypot(rob.x - a[0], rob.y - a[1]) - (l === ici ? 1.2 : 0); if (v < b) { b = v; m = l; } } }
    if (mode !== 'visite' || scene) return; if (guideOn && m && m !== ici && m !== cible) m = null;      // pendant le récit, on traverse les autres coins sans les raconter
    if (m !== ici) { if (ici) quitter(); if (m) arriver(m); } if (!ici) return; dedans += dt; const imm = Math.abs(rob.v) < 1 && !rob.route; arret = imm ? arret + dt : 0;
    // le cadre se compose pendant que le robot finit sa manœuvre ; la démonstration, elle, attend qu'il soit garé
    if (guideOn ? dedans > .25 : dedans > 1.1 && Math.abs(rob.v) < 9) parler(ici); if (!poste && refus !== ici && (arret > .4 || (rob.route && cible === ici && rob.route.P.length - rob.route.i < 15))) poster(); if (poste && arret > .4 && ici.demo && !ici.joue) { ici.joue = true; jouer(ici.demo); }
  };

  /* ---------- itinéraires ---------- */
  /* la ligne au sol, à pas d'un centimètre ; là où un composant la serre de trop près, le robot fait un détour */
  const [rx, , , ry] = ter.R, pied = [rx, 3.6], sommet = [rx, 39], long = C => C.reduce((l, q, i) => (i ? l + Math.hypot(q[0] - C[i - 1][0], q[1] - C[i - 1][1]) : 0), 0);
  const pas1 = C => { const R = [[...C[0]]]; let r = 0; for (let i = 1; i < C.length; i++) { const [a, b] = C[i - 1], [c, d] = C[i], l = Math.hypot(c - a, d - b); let q = 1 - r; for (; q <= l; q++) R.push([mix(a, c, q / l), mix(b, d, q / l)]); r = l - (q - 1); } R.push([...C[C.length - 1]]); return R; };
  const enHaut = ([x, y]) => (Math.abs(x - ter.R[0]) < 2.4 && y > 4) || (x > ter.L[0] - 1 && y > ter.L[2] - 1), degage = Q => {
    let fait = 0; for (let k = 1; k < Q.length - 1; k++) { if (enHaut(Q[k]) || ter.d(...Q[k]) >= 1.3) continue; let u = k, v = k; while (u > fait && !enHaut(Q[u - 1]) && (k - u < 3 || ter.d(...Q[u]) < 1.9)) u--; while (v < Q.length - 1 && !enHaut(Q[v + 1]) && (v - k < 3 || ter.d(...Q[v]) < 1.9 || ter.d(...Q[Math.min(Q.length - 1, v + 2)]) < 1.3)) v++; const M = ter.chemin(...Q[u], ...Q[v]); if (!M || M.length < 2) { k = fait = v; continue; } Q.splice(u, v - u + 1, Q[u], ...M.slice(1)); k = fait = u + M.length - 1; }
    return pas1(Q);
  };
  const pres = ([x, y]) => Math.abs(x - rx) < 6 && y < 14, lig = [], repere = {}; {
    let a = 0, av = null; for (const id of [...P.ordre].sort((m, n) => P.arrets[m] - P.arrets[n])) {
      const b = P.arrets[id], [x, y] = P.lieux[id]; let Q = pas1(P.chemin.slice(a, b + 1));
      if (L.par[id].haut) { const k = Q.findIndex(pres), M = k > 0 && ter.chemin(...Q[k], ...pied); if (M) Q = [...degage(Q.slice(0, k + 1)), ...M.slice(1), [x, y]]; } else if (av && L.par[av].haut) { let k = Q.length - 1; while (k > 0 && !pres(Q[k])) k--; const M = k && ter.chemin(...pied, ...Q[k]); if (M) Q = [Q[0], sommet, ...M, ...degage(Q.slice(k)).slice(1)]; } else Q = degage(Q);
      if (av) { const D = ter.chemin(...Q[0], x, y); if (D && !L.par[id].haut && !L.par[av].haut && long(Q) > long(D) * 2 + 20) Q = D; }      // la ligne fait un grand tour : on coupe au plus court
      Q = pas1(Q); lig.push(...(lig.length ? Q.slice(1) : Q)); repere[id] = lig.length - 1; a = b; av = id;
    }
  }
  const trajet = (x, y, haut) => { const debut = [rob.x, rob.y]; let A = [debut], de = debut; if (rob.haut && haut) return serre([debut, [x, y]]); if (rob.haut || rob.regle) { A = [debut, ...(rob.haut ? [sommet, [rx, ry]] : []), pied]; de = pied; } const but = haut ? pied : [x, y], M = ter.chemin(...de, ...but); if (!M) return null; return serre([...A, ...M, ...(haut ? [[x, y]] : [])]); };
  const rouler = (x, y, cap, haut, vit = 1.15) => new Promise(ok => { const T = trajet(x, y, haut); if (!T) return ok(false); rob.suivre(T, cap, bloc => ok(!bloc), vit); C.annule = () => ok(null); });
  const couper = async f => { await noir(0, .28); f(); suiv.caler(rob); passer(.01); cam.k = 1; await noir(1, .45); };
  const sauter = l => couper(() => { const [x, y, c] = P.lieux[l.id], i = repere[l.id], A = lig.slice(Math.max(0, i - 9), i + 1); if (l.haut) { rob.poser(x, y, rad(c)); rob.haut = true; rob.z = ter.lh; } else if (i > 9) { const a = A[0], b = A[2]; rob.poser(a[0], a[1], Math.atan2(-(b[0] - a[0]), b[1] - a[1])); rob.suivre(A, rad(c), null, .9, true); } else rob.poser(x, y, rad(c)); });
  const aller = async (l, sec) => { cible = l; if (ici === l && loin(l) < l.m) { refus = null; rob.arreter(); poster(); return; } const [x, y, c] = P.lieux[l.id], T = sec ? null : trajet(x, y, l.haut); if (!T || longueur(T) > 120) return sauter(l); if (poste) { poste = false; passer(1.7); } rob.suivre(T, rad(c), bloc => { if (bloc && Math.hypot(rob.x - x, rob.y - y) > 6) sauter(l); }, longueur(T) > 45 ? 1.5 : 1.15); };

  /* ---------- le récit : l'histoire dans l'ordre où elle s'est passée (recit.js) ---------- */
  /* le robot attend un peu avant l'arrêt, tourné vers lui : on le voit toujours arriver */
  const placer = (l, recul = 26) => { const [x, y, c] = P.lieux[l.id], i = repere[l.id], A = lig.slice(Math.max(0, i - recul), i + 1); if (l.haut) rob.poser(pied[0], pied[1], 0); else if (A.length > 6) rob.poser(A[0][0], A[0][1], Math.atan2(-(A[4][0] - A[0][0]), A[4][1] - A[0][1])); else rob.poser(x, y, rad(c)); };
  // la visite courte ne s'arrête qu'aux étapes marquées « cle » ; une fois finie, « Écouter le récit » montre les autres
  const passe = e => !!e.hors || (bref && (e.l ? !e.cle : !!e.long)) || dite.has(e.l || 'ch' + RECIT.indexOf(e)), aSuivre = k => RECIT.slice(k).find(e => e.l && !passe(e));
  /* d'un coin à l'autre de la table, sans couper : le robot file le long de sa ligne, la caméra l'accompagne d'en haut, puis replonge derrière lui */
  const vol = { p: [0, 0, 60], t: [0, 0, 0], fov: 42, ouv: .2, haut: 1, vol: 1 }, suitVol = (k = 1) => { const x = rob.x * .74, y = rob.y * .72; vol.t = [x, y + 3, 0]; vol.p = [x * .92, y - 58, 56 * k]; };
  const voler = async (l, d, viv) => {
    const [x, y] = P.lieux[l.id], i = repere[l.id], but = l.haut ? pied : lig[Math.max(0, i - 26)] || [x, y], T = trajet(but[0], but[1]) || [[rob.x, rob.y], but], n = longueur(T); if (d) d = Math.max(d, Math.min(6.5, n / 52)); else d = borne(n / 46, 3, 6.2);
    rob.arreter(); let c0 = rob.cap; const j = ++jeton; suitVol(); imposee = vol; passer(Math.min(2.8, d * .55)); suiv.lib = 0; let r = 0;
    await temps.anim(d, k => { if (j !== jeton || !viv()) return; const s = doux(borne((k - .05) / .9, 0, 1)) * (T.length - 1), a = Math.floor(s), u = s - a, A = T[a], B = T[Math.min(T.length - 1, a + 1)], C1 = T[Math.max(0, a - 3)], C2 = T[Math.min(T.length - 1, a + 4)], X = mix(A[0], B[0], u), Y = mix(A[1], B[1], u), cap = Math.atan2(-(C2[0] - C1[0]), C2[1] - C1[1]); c0 += ecart(c0, cap) * .16; const v = Math.hypot(X - rob.x, Y - rob.y); rob.poser(X, Y, c0); rob.roues.forEach((_, q) => { rob.roues[q] += v / .58; }); r += v; suitVol(); });
    if (j !== jeton || !viv()) return; placer(l); suiv.caler(rob); imposee = null; passer(2.7);
  };
  /* une saison : son nom monte du signal pendant le vol ; s'il y a un départ, on le suit sur la carte. Rien ne coupe, la voix enchaîne */
  const chapitre = async (et, l, viv) => {
    const ok = () => viv() && !saute, V = L.par.voyage; dite.add('ch' + RECIT.indexOf(et)); scene = true; cible = null; rob.arreter(); if (ici) quitter(); poste = false; pla.vider(); son.prechauffe(et.dit, ...(et.carte || []), l && l.voix); if (!calme) e.air.saison(et.ch[2], { de: [rob.x, rob.y], a: l ? P.lieux[l.id] : [0, 0], ter }); son.envol();
    if (et.carte) { allumer(V); suitVol(); imposee = vol; passer(2.5); await temps.attendre(.7); if (!viv()) return; pla.saison(et.ch, 3.1); await temps.attendre(1); if (!viv()) return; imposee = V.depart(et.carte[0]); passer(2.8); await temps.attendre(1.9); for (const id of et.carte) if (ok()) { await V.etape(id, ok); await temps.attendre(.4); } if (!viv()) return; scene = false; saute = false; pla.finSaison(); if (l) { const q = l.haut ? 1 : 0; placer(l); suitVol(); imposee = vol; passer(2.6); await temps.attendre(q ? 1.9 : 1.6); if (!viv()) return; suiv.caler(rob); imposee = null; passer(2.8); await temps.attendre(1); } return; }
    temps.apres(.55, () => { if (viv()) pla.saison(et.ch, 3.7); }); if (et.dit) temps.apres(1, () => { if (viv()) son.dire(et.dit); }); if (l) await voler(l, 4.6, viv); if (!viv()) return; scene = false; saute = false;
  };
  const suivre = async on => {
    if (mode !== 'visite') return; if (!on) { suivreStop(); rob.arreter(); son.taire(); return; }
    let k = RECIT.findIndex(e => !passe(e)); if (k < 0) { if (bref) bref = false; else dite.clear(); k = RECIT.findIndex(e => !passe(e)); } const repris = RECIT.some(e => e.l && dite.has(e.l)); if (k > 0 && !RECIT[k].ch && RECIT[k - 1].ch && !RECIT.slice(0, k).some(e => e.l && passe(e))) k--;
    guideOn = true; const j = ++jg, viv = () => j === jg && guideOn && mode === 'visite'; saute = false; boutons(); if (ici) tab.principal(false);
    if (repris) son.dire('n-reprise', { vite: true }); { const a = aSuivre(k); if (a) son.prechauffe(L.par[a.l].voix); }
    for (; k < RECIT.length && viv(); k++) {
      const et = RECIT[k]; if (passe(et)) continue; if (et.ch) { const a = aSuivre(k), f = RECIT.findIndex((e, i) => i > k && e.ch), m = RECIT.slice(k + 1, f < 0 ? undefined : f); if (m.every(passe)) continue; await chapitre(et, a && L.par[a.l], viv); if (!viv()) return; continue; }
      const l = cible = L.par[et.l], [x, y, c] = P.lieux[l.id]; saute = false; l.joue = false; if (poste && ici !== l) { poste = false; passer(2.4); oublier(); }
      const T = trajet(x, y, l.haut); if (!T || (longueur(T) > 95 && !l.haut)) { scene = true; if (ici) quitter(); poste = false; await voler(l, 0, viv); if (!viv()) return; scene = false; }
      const ok = await rouler(x, y, rad(c), l.haut, 1.3); if (!viv()) return; if (ok === false || (ok === null && saute)) await sauter(l);
      // on reste le temps de la phrase, de la démonstration, et tant que le visiteur touche à l'objet
      saute = false; const t0 = temps.t, min = l.demo ? 5 : 3; await temps.attendre(.35); while (viv() && !saute && (temps.t - t0 < min || son.occupe || imposee || enJeu || temps.t - main < 4)) await temps.attendre(.2); if (!viv()) return; dite.add(l.id); sauve(); if (!saute) await temps.attendre(.6);
    }
    if (j === jg) { guideOn = false; boutons(); if (ici) tab.principal(true); derniere(); }      // le récit a une fin, même si des arrêts ont été sautés
  };
  const suite = () => { if (!guideOn) return; saute = true; jeton++; enJeu = 0; if (imposee && !scene) { imposee = null; passer(1.6); } son.taire(); son.souffle(1); pla.vider(); noir(1, .4); if (rob.route) C.annule && C.annule(); };

  /* ---------- le plan ---------- */
  const enOrdre = [...ORDRE, 'voyage'].map(id => L.par[id]);
  const plan = on => {
    if (on === (mode === 'plan') || (on && mode !== 'visite')) return; son.clic(); if (on) { mode = 'plan'; oublier(); if (guideOn) suivreStop(); rob.arreter(); son.taire(); tab.fi.classList.remove('est-la'); passer(1.7); tab.plan(enOrdre, true, l => { plan(false); aller(l, Math.hypot(rob.x - l.zone[0], rob.y - l.zone[1]) > 70); }); hote.classList.add('m-en-plan'); tab.ep[0].focus({ preventScroll: true }); } else { mode = 'visite'; tab.plan(null, false); if (poste && ici) montrer(ici); hote.classList.remove('m-en-plan'); tab.fi.classList.toggle('est-la', !!ici); passer(1.5); } boutons();
  };
  const suivreStop = () => { guideOn = false; jg++; C.annule && C.annule(); boutons(); if (ici) tab.principal(true); pla.vider(); son.souffle(1); if (scene || e.image.U.uNoir.value < 1) { if (scene) { scene = false; imposee = null; suiv.caler(rob); passer(1.2); } noir(1, .4); } pla.finSaison(); };

  /* ---------- dix-neuf sur dix-neuf : le jour se lève, et le générique passe ---------- */
  // sur cette machine seulement, un morceau posé dans local/ remplace la musique du site
  let chanson = false, aChanson = false; if (LOCAL) fetch(new URL('../../../local/ending.mp3', import.meta.url), { method: 'HEAD' }).then(r => { aChanson = r.ok; chanson = r.ok && garde.lis('kt-chanson') !== false; }).catch(() => {});
  const musique = () => new URL(chanson ? '../../../local/ending.mp3' : '../../monde/ending.mp3', import.meta.url).href;
  const epi = new Epilogue({ e, hote, son, calme, role: id => ((window.PROJECTS || []).find(p => p.id === id) || {}).role || '', vigie: () => rob, sur: q => ({ large: vigie, carte, fin: dernierMot })[q](), coupe: f => couper(f), titre: () => (chanson ? 'Memories, Maki Otsuki' : null) });
  const vis = new Visionneuse({ hote, dossier: id => ouvrirDossier(id), lire: a => partir(a), trouvees: () => trouvees, nomDe: id => (id === 'voyage' ? 'la carte des villes' : L.par[id].nom), ouvre() { if (mode === 'visite') { reparle = guideOn && ici && son.occupe ? ici : null; son.taire(); pause = true; son.pause(true); } }, ferme() { if (pause && !document.body.classList.contains('case-open')) { pause = false; der = performance.now(); son.pause(false); if (reparle && ici === reparle && reparle.voix) parler(reparle, true); } reparle = null; if (mode === 'fin') epi.voile.vise = -1; else if (document.activeElement === document.body) vue.focus({ preventScroll: true }); } }); let reparle = null;
  const pieces = new Pieces(e, ter), trouvees = new Set(memo.pieces || []); let avisT = 0; const trouver = (p, lit) => { const neuf = !trouvees.has(p.id); trouvees.add(p.id); if (neuf) sauve(); if (lit) { tab.avis(null); son.feuille(); vis.piece(p.id); } else if (neuf || temps.t - avisT > 12) { avisT = temps.t; son.feuille(); tab.aide(null); tab.avis(neuf ? `Pièce trouvée : ${p.nom}` : p.nom, () => trouver(p, true)); } };
  const mur = () => { epi.voile.charger().then(() => { vis.M = epi.voile.M; vis.mur(); }); }, media = k => { vis.M = souv.base || epi.voile.M; vis.media(k); };
  const preparer = () => { son.finCharge(musique(), chanson ? .68 : .95); epi.charger(); son.prechauffe('n-fin', 'n-place'); };
  // le dernier projet a droit à sa visite entière : on attend la fin du récit, de la démonstration, et cinq secondes sans geste
  let geste = -9; for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { geste = temps.t; }, { signal });
  const derniere = async () => { if (finie) return; finie = true; let t0 = temps.t; await temps.attendre(4); while (mode === 'plan' || guideOn || ((son.occupe || imposee || Math.abs(rob.v) > 2 || temps.t - geste < 5) && temps.t - t0 < 75)) { if (guideOn) t0 = temps.t; await temps.attendre(.4); } if (mode === 'visite') await aube(); };
  const aube = async () => {
    if (mode === 'fin') return; if (mode === 'plan') plan(false); if (guideOn) suivreStop(); if (ici) quitter(); mode = 'fin'; finie = true; poste = false; rob.arreter(); tab.range(); tab.aide(null); tab.avis(null); pla.tout(); souv.ranger(); hote.classList.add('m-sans'); jeton++; son.taire(); preparer();
    L.filter(l => !l.on).forEach((l, i) => temps.apres(.3 + i * .14, () => allumer(l))); imposee = { p: [-34, -58, 30], t: [14, 60, 36], fov: 50, ouv: .22 }; passer(4.2);
    await temps.attendre(1.5); const dit = son.dire('n-fin', { vite: true }); await temps.attendre(.8); heure('avant', 6.5, k => k); await Promise.all([dit, temps.attendre(4)]); await temps.attendre(.4); generique();
  };
  /* le robot attend le soleil au bord du tapis, tourné vers lui */
  const generique = () => { imposee = null; passer(TEMPS.fil - .8); epi.commencer(0); son.finA(0); sc.va('voix'); jour = true; sauve(); heure('aube', 9.5, k => k * k * (3 - 2 * k)); temps.apres(14, () => { if (mode === 'fin' && !rob.perche) rob.poser(...VIGIE); }); };
  /* pendant que les photos se posent, le robot a grimpé : il roule sur la vergue, et se tourne vers nous au mot de la fin */
  const vigie = () => { if (mode === 'fin') rob.percher({ ...VERGUE, x0: -VERGUE.bout, x1: VERGUE.vigie, v: 6.5 }); };
  const carte = () => { if (mode !== 'fin') return; if (rob.perche) rob.perche.cap = Math.PI; const n = PROJETS19.filter(id => !dite.has(id)).length; epi.carteFin({ rester, revoir, mur, autres: bref && n ? { n, va() { rester(); bref = false; suivre(true); } } : null, pieces: trouvees.size ? `Vous avez trouvé ${trouvees.size} des onze documents cachés à bord.` : 'Onze documents restent cachés à bord.', lire: () => partir('#hero'), local: aChanson ? { dit: () => (chanson ? 'Écouter la musique du site' : 'Écouter l’ending de One Piece'), change() { chanson = !chanson; garde.ecris('kt-chanson', chanson); revoir(); } } : null }); };
  const dernierMot = async () => { if (mode !== 'fin') return; son.finArret(2.4); son.plein = true; await temps.attendre(.8); if (mode === 'fin' && epi.actif) son.dire('n-place', { vite: true }); };
  const revoir = () => { son.taire(); son.finArret(.3); epi.rangerCarte(); preparer(); couper(() => { rob.poser(...VIGIE); heure('avant', .01); imposee = { p: [-34, -58, 30], t: [14, 60, 36], fov: 50, ouv: .22 }; }).then(() => { if (mode === 'fin') generique(); }); };
  const rester = () => { son.taire(); son.finArret(); son.plein = true; epi.rangerCarte(); epi.finir(); rob.poser(...VIGIE); imposee = null; hote.classList.remove('m-sans'); mode = 'visite'; e.phare = 0; sc.va('veille'); suiv.caler(rob); passer(3.2); ici = null; poste = false; refus = null; sauve(); boutons(); vue.focus({ preventScroll: true }); };

  /* ---------- quitter la visite pour lire, ou pour ouvrir un dossier ---------- */
  const ouvrirDossier = id => { son.taire(); sauve(); dossier(id); setTimeout(() => { if (document.body.classList.contains('case-open')) { pause = true; son.pause(true); } }, calme ? 100 : 1050); };
  addEventListener('kt:dossier-ferme', () => { pause = false; der = performance.now(); son.pause(false); }, { signal });
  const partir = async ancre => { sauve(); son.taire(); hote.classList.add('m-part'); await new Promise(r => setTimeout(r, calme ? 80 : 520)); lire(ancre); };
  let ferme = false; const fermer = () => { if (ferme) return; ferme = true; fin.abort(); cancelAnimationFrame(raf); bal.stop(); son.fermer(); souv.jeter(); e.jeter(); ren.dispose(); ren.forceContextLoss(); };

  /* ---------- ce qu'on touche dans l'image ---------- */
  const O = new THREE.Vector3(), V = new THREE.Vector3(), K = new THREE.Vector3();
  const rayon = (x, y) => { const c = e.cam; O.copy(c.position); V.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(c).sub(O).normalize(); };
  let vise = null; const commande = (x, y) => { if (!ici || !ici.prises || mode !== 'visite') return null; rayon(x, y); const tol = 9 * 2 * Math.tan(rad(cam.fov) / 2) / H; let m = null, b = 1e9; for (const n in ici.prises) { const o = e.o[n]; if (!o) continue; const g = o.m.geometry.boundingSphere; K.copy(g.center).applyMatrix4(o.m.matrixWorld).sub(O); const t = K.dot(V), d = Math.sqrt(Math.max(0, K.lengthSq() - t * t)) / Math.max(g.radius, .55); if (t > 0 && d < 1.05 + tol * t / Math.max(g.radius, .55)) { const s = d * Math.min(4, g.radius); if (s < b) { b = s; m = ici.prises[n]; } } } return m; };
  const hautDe = { sumo: 9, puces: 1.4, fpga: 2.4, stm32: 1.3, passions: 23, contact: 34, auto: 7, radio: 56 }, boite = l => { const [x, y, w, h] = l.zone, o = P.obj[l.id]; return [x - w / 2, y - h / 2, l.haut ? 8 : 0, x + w / 2, y + h / 2, hautDe[l.id] || (o ? Math.max(.6, o[4]) : 1)]; }, boites = [...L.map(l => [l, boite(l)]), [L.par.auto, [-137, 56, 0, -87, 68, 42]], [L.par.auto, [-85, 48, 0, -65, 64, 16]]];
  const objet = (x, y) => { rayon(x, y); const o = [O.x, O.y, O.z], v = [V.x, V.y, V.z]; let m = null, b = 1e9; for (const [l, B] of boites) { let t0 = 0, t1 = 1e9; for (let i = 0; i < 3; i++) { const a = (B[i] - o[i]) / v[i], c = (B[i + 3] - o[i]) / v[i]; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); } if (t0 < t1 && t0 > .5 && t0 < b) { b = t0; m = l; } } return m; };
  const sol = (x, y) => { rayon(x, y); if (V.z > -.01) return null; const t = -O.z / V.z, X = O.x + V.x * t, Y = O.y + V.y * t; return Math.abs(X) < 148 && Math.abs(Y) < 68 ? [X, Y] : null; };
  const bouge = () => { if (!guideOn) return; suivreStop(); son.file.splice(0).forEach(f => f.ok(false)); if (!hote.classList.contains('m-sait')) tab.aide(conduite); };
  const feuille = (x, y) => { rayon(x, y); const p = pieces.touche(O, V); if (!p) return null; const o = objet(x, y); if (o) { const B = boite(o); if (B[5] > 3 && p.x > B[0] && p.x < B[3] && p.y > B[1] && p.y < B[4]) return null; } rayon(x, y); return p; };
  const auFil = (x, y) => { rayon(x, y); return epi.touche(O, V); }, decroche = f => f.media !== undefined ? media(f.media) : (f.id === 'libre' ? hote.querySelector('.m-fin__a--feu') || { click() { C.lire('#contact'); } } : { click() { ouvrirDossier(f.id); } }).click();

  const ent = new Entrees(vue, hote, {
    actif: () => !vis.ouverte && !document.body.classList.contains('case-open'), libre: () => mode === 'visite',
    orbite(dx, dy) { if (mode !== 'visite') return; main = temps.t; const k = 3.6 / Math.min(W, H); if (poste) { orb.x = borne(orb.x + dx * k, -.75, .75); orb.y = borne(orb.y + dy * k, -.32, .6); } else { suiv.lib = 2.2; suiv.ox -= dx * k; suiv.oy = borne(suiv.oy + dy * k, -.3, .85); } },
    zoom(k) { if (poste) orb.z = borne(orb.z * k, .5, 1.5); else suiv.dist = borne(suiv.dist * k, 6.5, 34); },
    // le bouton annoncé sous le pointeur reste saisissable même si l'image bouge encore
    prise: (x, y) => commande(x, y) || (vise && Math.hypot(vise.x - x, vise.y - y) < 5 && temps.t - vise.t < 1.2 ? vise.c : null),
    clic(x, y) { if (mode === 'porte') { const g = commandePorte(x, y); if (g) hote._va(); return; } if (mode === 'fin') { const f = epi.t > TEMPS.carte && auFil(x, y); if (f) decroche(f); return; } if (mode !== 'visite') return; if (souv.clic(x, y)) return; const pc = feuille(x, y); if (pc) { trouver(pc, true); return; } const f = auFil(x, y); if (f) { son.clic(); decroche(f); return; } const l = objet(x, y); bouge(); if (l && l !== ici) { son.clic(); aller(l); return; } const p = sol(x, y); if (p && !rob.haut) { const T = trajet(p[0], p[1]); if (T) { if (poste && !(ici && ici.libre)) { poste = false; passer(1.1); } refus = null; rob.suivre(T, null, null, longueur(T) > 45 ? 1.4 : 1.1); } } else if (l === ici) { refus = null; poster(); } },
    survol(x, y) { survolt = temps.t; if (x === null) { tab.bulle(null); vue.style.cursor = ''; pieces.vis = null; epi.voile.vise = -1; souv.survol(null); return; } souris = [x / W * 2 - 1, y / H * 2 - 1]; const sv = mode === 'visite' && souv.survol(x, y); if (sv) { vise = null; pieces.vis = null; vue.style.cursor = 'pointer'; tab.bulle(sv === souv.heros ? 'voir en grand' : sv.m.cap.split(' : ')[0], x, y); return; } if (mode === 'porte') { vue.style.cursor = commandePorte(x, y) ? 'pointer' : ''; return; } const f = (mode === 'visite' || (mode === 'fin' && epi.t > TEMPS.carte)) && auFil(x, y); if (f) { vue.style.cursor = 'pointer'; tab.bulle(f.nom, x, y); return; } if (mode !== 'visite') { tab.bulle(null); vue.style.cursor = ''; return; } const pc = pieces.vis = feuille(x, y); if (pc) { vue.style.cursor = 'pointer'; tab.bulle(trouvees.has(pc.id) ? pc.nom : 'une feuille oubliée', x, y); return; } const c = commande(x, y); vise = c ? { c, x, y, t: temps.t } : null; if (c) { vue.style.cursor = c.tourne ? 'ns-resize' : 'pointer'; tab.bulle(c.dit + (c.tourne ? ' : molette ou glisser' : c.tient ? '' : ''), x, y); return; } const l = objet(x, y); if (l && l !== ici) { vue.style.cursor = 'pointer'; tab.bulle(l.court, x, y); } else { vue.style.cursor = ''; tab.bulle(null); } },
    touche(n, i, on) {
      if (mode === 'intro') { if (n === 'echap' || n === 'action') sauteIntro(); return; } if (mode === 'fin') { if (n === 'son') couperSon(); else if (n === 'echap' && epi.actif) epi.t < TEMPS.carte - 1 ? epi.sauter() : rester(); return; } if (n === 'chiffre') { if (ici && ici.chiffre && mode === 'visite') ici.chiffre(i, on); return; }
      if (n === 'echap') { if (mode === 'plan') plan(false); else if (poste) { refus = ici; poste = false; jeton++; imposee = null; passer(1.3); } return; } if (n === 'plan') return plan(mode !== 'plan'); if (mode !== 'visite') return;
      if (n === 'ligne') suivre(!guideOn); else if (n === 'suite') suite(); else if (n === 'lampe') lampe(); else if (n === 'son') couperSon(); else if (n === 'dossier') { if (ici && ici.p) ouvrirDossier(ici.p); } else if (n === 'action' && tab.avisOuvre()) return; else if (n === 'action' && ici) { if (!poste) { refus = null; rob.arreter(); poster(); } else { const b = tab.fi.querySelector('.m-b--feu'); if (b && b.tagName === 'BUTTON') b.click(); } }
    }
  }, signal);
  let survolt = 0; const commandePorte = (x, y) => { rayon(x, y); K.set(-26.4, 39.5, 3.7).sub(O); const t = K.dot(V); return K.lengthSq() - t * t < 5; };

  const VIGIE = [5, -21, rad(-20)];

  /* ---------- le ballon : on le pousse, il roule ---------- */
  const bl = { x: 120, y: -35, vx: 0, vy: 0, q: new THREE.Quaternion(), p: new THREE.Vector3() }, axe = new THREE.Vector3(), dq = new THREE.Quaternion();
  const ballon = dt => {
    const dx = bl.x - rob.x, dy = bl.y - rob.y, d = Math.hypot(dx, dy) || 1, c = 5.9; if (d < c && !rob.haut) { const nx = dx / d, ny = dy / d, vr = -Math.sin(rob.cap) * rob.v * nx + Math.cos(rob.cap) * rob.v * ny, vb = bl.vx * nx + bl.vy * ny; if (vr > vb) { if (vr - vb > 5) son.bruit(.12, 180, 1, .35, 'lowpass'); bl.vx += nx * (vr - vb) * 1.35; bl.vy += ny * (vr - vb) * 1.35; } bl.x += nx * (c - d); bl.y += ny * (c - d); }
    const v = Math.hypot(bl.vx, bl.vy); if (v < .02 && d > c + 2) return; const f = Math.max(0, 1 - 1.6 * dt / Math.max(.4, v) - .35 * dt); bl.vx *= f; bl.vy *= f; const X = bl.x + bl.vx * dt, Y = bl.y + bl.vy * dt, r = 6.6, m = ter.d(X, Y); let nx = X, ny = Y;
    if (m < r) { const [gx, gy] = ter.pente(X, Y), g = Math.hypot(gx, gy) || 1, a = gx / g, b = gy / g, vn = bl.vx * a + bl.vy * b; nx += a * Math.min(.5, r - m); ny += b * Math.min(.5, r - m); if (vn < 0) { bl.vx -= a * vn * 1.6; bl.vy -= b * vn * 1.6; if (vn < -6) son.bruit(.1, 220, 1, .25, 'lowpass'); } }
    if (Math.abs(nx) > 142) { nx = Math.sign(nx) * 142; bl.vx *= -.6; } if (Math.abs(ny) > 62) { ny = Math.sign(ny) * 62; bl.vy *= -.6; } const mx = nx - bl.x, my = ny - bl.y, l = Math.hypot(mx, my); if (l > 1e-4) { dq.setFromAxisAngle(axe.set(-my / l, mx / l, 0), l / 7.5); bl.q.premultiply(dq); } bl.x = nx; bl.y = ny; e.poseQ('ballon', bl.p.set(bl.x, bl.y, 7.5), bl.q);
  };

  /* ---------- où regarde la caméra ---------- */
  const etroit = () => W <= 900 && H > W * .8, large = () => (W / H < 1.5 ? 1.5 / (W / H) : 1), ouvre = f => 2 * Math.atan(Math.tan(rad(f) / 2) * Math.min(1.9, large() ** .8)) * 57.3;
  /* le cadreur : dans une direction donnée, il se place pour que le sujet remplisse la partie de l'écran que l'interface laisse libre */
  const sujet = l => { if (l.pts) return l.pts; const Q = [], B = new THREE.Box3(); for (const c of l.cadre) { if (typeof c === 'string') { const o = e.o[c].m; o.geometry.computeBoundingBox(); B.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); } else B.set(new THREE.Vector3(...c.slice(0, 3)), new THREE.Vector3(...c.slice(3))); for (let i = 0; i < 8; i++) Q.push([i & 1 ? B.max.x : B.min.x, i & 2 ? B.max.y : B.min.y, i & 4 ? B.max.z : B.min.z]); } return (l.pts = Q); };
  /* où tiennent les souvenirs : la moitié droite pendant le récit, un tiers quand on conduit, le haut de l'écran sur un téléphone */
  // téléphone debout, barre du navigateur affichée : les panneaux se resserrent (monde.css) et les photos prennent ce qui reste entre les commandes et un texte de cinq lignes
  const court = () => etroit() && H <= 812;
  const zoneSouv = () => { const g = guideOn || mode === 'intro' || (enJeu && ici && ici.id === 'exail'); if (etroit()) return g || voirSouv ? (court() ? [8, 80, W - 16, Math.round(borne(H - 355, 150, H * .47))] : [8, 116, W - 16, Math.round(H * .42)]) : null; if (H < 520) return g || voirSouv ? [W * .505, 46, W * .495 - 6, H - 54] : null; if (g) return [Math.round(W * .515), 74, Math.round(W * .485), H - 74 - Math.max(158, Math.min(200, H * .215))]; return (W >= 1280 && voirSouv !== false) || voirSouv ? [Math.round(W * (W >= 1280 ? .635 : .56)), 78, Math.round(W * (W >= 1280 ? .365 : .44)), H - 78 - 74] : null; };
  let voirSouv = null; const images = l => { voirSouv = !souv.la; if (voirSouv) { montrer(l); souv.main = souv.T; } else oublier(); }; const TABLE = [-146, 146].flatMap(x => [-68, 66].map(y => [x, y, 0]));
  const lib = [0, 0, 1, 1], libre = dt => { const c = tab.rect, m = etroit(), b = mode === 'plan' ? (W <= 900 ? [0, m ? 122 : 50, W, H * .5] : [30, 84, W - 30, H - 24]) : m ? [14, 132, W - 14, (c ? c.y : H) - 14] : H < 520 && souv.place && c ? [20, 44, W - souv.place - 12, Math.max(c.y - 8, 130)] : guideOn && c && H >= 520 ? [40, 92, W - 40 - (souv.place ? souv.place + 16 : 0), c.y - 14] : [c ? c.x + c.width + 26 : 40, H < 520 ? 48 : 92, W - 40 - (souv.place && W - souv.place - (c ? c.x + c.width : 0) > W * .3 ? souv.place + 10 : 0), H - (H < 520 ? 16 : 74)], k = calme ? 1 : 1 - Math.exp(-dt * 5); for (let i = 0; i < 4; i++) lib[i] += (b[i] - lib[i]) * k; };
  const cadreur = (Q, az, el, fov, pr = .84) => {
    const f = [-Math.cos(az) * Math.cos(el), -Math.sin(az) * Math.cos(el), -Math.sin(el)], n = Math.hypot(f[0], f[1]), R = [f[1] / n, -f[0] / n, 0], U = [R[1] * f[2], -R[0] * f[2], R[0] * f[1] - R[1] * f[0]], h = Math.tan(rad(fov) / 2), g = (lib[0] / W * 2 - 1) * h * W / H, d = (lib[2] / W * 2 - 1) * h * W / H, o = (1 - lib[1] / H * 2) * h, u = (1 - lib[3] / H * 2) * h; let A = 1e9, B = -1e9, A2 = 1e9, B2 = -1e9, zm = 0;
    for (const q of Q) { const x = q[0] * R[0] + q[1] * R[1], y = q[0] * U[0] + q[1] * U[1] + q[2] * U[2], z = q[0] * f[0] + q[1] * f[1] + q[2] * f[2]; A = Math.min(A, x - g * z); B = Math.max(B, x - d * z); A2 = Math.min(A2, y - u * z); B2 = Math.max(B2, y - o * z); zm += z / Q.length; }
    let cz = Math.min((A - B) / (d - g), (A2 - B2) / (o - u)); cz = zm - Math.max(9, (zm - cz) * pr) * orb.z; const cx = (B + d * cz + A + g * cz) / 2, cy = (B2 + o * cz + A2 + u * cz) / 2, D = zm - cz, p = [0, 1, 2].map(i => cx * R[i] + cy * U[i] + cz * f[i]); return { p, t: p.map((v, i) => v + f[i] * D) };
  };
  /* le ballon peut traîner n'importe où, et les objets hauts ne bougent pas : la caméra tourne autour du sujet jusqu'à ne plus en avoir un devant elle */
  const ev = { l: null, x: 0, y: 0, a: 0, b: 0, ca: 0, cb: 0, g: 0 };
  const HAUTS = [['banc', 87, -60, 109, -44, 17.5], ['geo', 103.5, -24.5, 109.5, -17.5, 6.2], ...['scope', 'exail', 'vna', 'livres', 'cagette', 'coffre', 'sql'].map(k => { const o = P.obj[k]; return [k, o[0] - o[2] / 2, o[1] - o[3] / 2, o[0] + o[2] / 2, o[1] + o[3] / 2, o[4]]; })];
  // part du sujet cachée par un objet haut (celui de l'arrêt lui-même ne compte pas) ; 9 si la caméra est dedans
  const cache = (p, Q, id) => { let n = 0; for (const [k, x0, y0, x1, y1, h] of HAUTS) { if (k === id) continue; if (p[0] > x0 - 1.5 && p[0] < x1 + 1.5 && p[1] > y0 - 1.5 && p[1] < y1 + 1.5 && p[2] < h + 1.5) return 9; for (const q of Q) { let a = 0, b = .97; for (const [i, u, v] of [[0, x0, x1], [1, y0, y1], [2, -1, h]]) { const d = q[i] - p[i]; if (Math.abs(d) < 1e-4) { if (p[i] < u || p[i] > v) { a = 1; b = 0; } continue; } const s = (u - p[i]) / d, t = (v - p[i]) / d; a = Math.max(a, Math.min(s, t)); b = Math.min(b, Math.max(s, t)); } if (a < b) n++; } } return n / Q.length; };
  const masque = (p, Q) => { const X = bl.x - p[0], Y = bl.y - p[1], Z = 7.5 - p[2]; if (Math.hypot(X, Y, Z) < 10.5) return true; for (const q of Q) { const x = q[0] - p[0], y = q[1] - p[1], z = q[2] - p[2], n = Math.hypot(x, y, z), s = (X * x + Y * y + Z * z) / n; if (s > 0 && s < n && Math.hypot(X - x / n * s, Y - y / n * s, Z - z / n * s) < 8) return true; } return false; };
  // part de l'image que le ballon remplit : tout près de l'objectif, il ne cache pas le sujet mais mange le cadre d'une masse floue
  const envahit = (v, fov) => {
    const F = [0, 1, 2].map(i => v.t[i] - v.p[i]), l = Math.hypot(...F), [a, b, c] = F.map(x => x / l), n = Math.hypot(a, b), R = [b / n, -a / n, 0], U = [R[1] * c, -R[0] * c, R[0] * b - R[1] * a], h = Math.tan(rad(fov) / 2), w = h * W / H, B = [bl.x - v.p[0], bl.y - v.p[1], 7.5 - v.p[2]], B2 = B[0] ** 2 + B[1] ** 2 + B[2] ** 2; let k = 0;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) { const x = ((i + .5) / 6 - 1) * w, y = (1 - (j + .5) / 3.5) * h, s = (B[0] * (a + R[0] * x + U[0] * y) + B[1] * (b + R[1] * x + U[1] * y) + B[2] * (c + U[2] * y)) / Math.sqrt(1 + x * x + y * y); if (s > 0 && B2 - s * s < 56) k++; } return k / 84;
  };
  const contourne = (l, a, b, f, dt) => {
    const cl = Math.round((lib[2] - lib[0]) / 60);      // l'image se resserre quand les photos arrivent : la caméra recule, on revérifie
    if (ev.l !== l || ev.g !== cl || Math.hypot(bl.x - ev.x, bl.y - ev.y) > 1) {
      const neuf = ev.l !== l, Q = sujet(l), P = [...Q, [0, 1, 2].map(i => Q.reduce((s, q) => s + q[i], 0) / Q.length)]; ev.l = l; ev.g = cl; ev.x = bl.x; ev.y = bl.y; ev.ca = ev.cb = 0; let m = 1e9;
      cherche: for (const v of [0, .18, .36]) for (const h of [0, .2, -.2, .4, -.4, .6, -.6, .85, -.85]) { const w = cadreur(Q, a + h, Math.min(1.35, b + v), f, l.pres2), p = w.p, c = (masque(p, P) ? 2 : 0) + cache(p, P, l.id) + Math.max(0, envahit(w, f) - .04) * 5, n = c + (Math.abs(h) + v) * .12; if (n < m) { m = n; ev.ca = h; ev.cb = v; } if (!c) break cherche; }
      if (neuf) { ev.a = ev.ca; ev.b = ev.cb; }
    }
    ev.a = vers(ev.a, ev.ca, 2.4, dt); ev.b = vers(ev.b, ev.cb, 2.4, dt);
  };
  let impV = null, tImp = 0; const visee = dt => {
    if (mode === 'plan') return { ...cadreur(TABLE, -Math.PI / 2, W / H < 1 ? 1.2 : .98, 40, 1), fov: 40, ouv: .12 };
    if (imposee) { if (imposee !== impV) { impV = imposee; tImp = temps.t; } const u = calme || mode !== 'visite' ? 0 : 1 - Math.exp(-(temps.t - tImp) / 10), a = u * .17 * (imposee.sens || 1), [p, t] = [imposee.p, imposee.t], k = 1 - u * .09, x = (p[0] - t[0]) * k, y = (p[1] - t[1]) * k; return { ouv: .5, ...imposee, p: [t[0] + x * Math.cos(a) - y * Math.sin(a), t[1] + x * Math.sin(a) + y * Math.cos(a), t[2] + (p[2] - t[2]) * k], fov: ouvre(imposee.fov) }; } if (mode === 'fin') return epi.vue(W, H, temps.t);
    if (mode === 'porte' || mode === 'intro') return { p: [-41 + Math.sin(temps.t * .21) * .7, 13, 8.2 + Math.sin(temps.t * .17) * .4], t: [-31.5, 41, 9.4], fov: ouvre(44), ouv: .55 };
    if (poste && ici) {
      // le plan vit : un arc très lent, et l'image qui se resserre d'un rien pendant le récit
      const u = calme ? 0 : 1 - Math.exp(-(temps.t - tPose) / 9), [p, t, f] = ici.vue, x = p[0] - t[0], y = p[1] - t[1], z = p[2] - t[2], a0 = Math.atan2(y, x), b0 = Math.asin(z / Math.hypot(x, y, z)); contourne(ici, a0, b0, f, dt); const a = a0 + ev.a - orb.x - (calme ? 0 : sx * .05 + Math.sin(temps.t * .23) * .012) + (u - .5) * .15 * (x > 0 ? 1 : -1) * (calme ? 0 : 1), b = borne(b0 + ev.b + orb.y + (calme ? 0 : sy * .035), .03, 1.45);
      return { ...cadreur(sujet(ici), a, b, f, (ici.pres2 || .84) * (1.05 - u * .05)), fov: f, ouv: ici.ouv };
    }
    const a = suiv.yaw + suiv.ox, k = suiv.d * .30 * Math.max(0, 1 - Math.abs(suiv.ox) * .5); return { p: suiv.p, t: [suiv.c[0] - Math.sin(a) * k, suiv.c[1] + Math.cos(a) * k, suiv.c[2] + suiv.d * .012], fov: Math.min(66, ouvre(46 + Math.min(7, Math.abs(rob.v) * .26))), ouv: .52, f: suiv.d };
  };
  const cadrer = dt => {
    libre(dt); suiv.maj(rob, dt, false); sx = vers(sx, souris[0], 2.4, dt); sy = vers(sy, souris[1], 2.4, dt); const v = visee(dt); let k = 1; if (cam.k < 1) { cam.k = Math.min(1, cam.k + dt / cam.d); cam.s += dt; k = doux(cam.k); } const a = cam.de && k < 1 ? cam.de : v, g0 = a === v ? 0 : .55 * (1 - Math.exp(-cam.s / .55)), p0 = [...cam.p], t0 = [...cam.t], h = Math.hypot(a.p[0] - v.p[0], a.p[1] - v.p[1]);
    for (let i = 0; i < 3; i++) { cam.p[i] = mix(a.p[i] + (g0 && a.vp[i] * g0), v.p[i], k); cam.t[i] = mix(a.t[i] + (g0 && a.vt[i] * g0), v.t[i], k); } if (k < 1) cam.p[2] += Math.sin(k * Math.PI) * Math.min(16, h * .10); cam.fov = mix(a.fov, v.fov, k); cam.ouv = mix(a.ouv, v.ouv, k);
    for (const [V, A, B] of [[cam.vp, cam.p, p0], [cam.vt, cam.t, t0]]) { const n = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) / dt, q = n > 160 ? 0 : 1; for (let i = 0; i < 3; i++) V[i] = mix(V[i], q * (A[i] - B[i]) / dt, .4); }
    const c = e.cam, f = tab.rect && imposee && mode === 'visite', pr = f && !etroit() ? souv.place / 2 / W : 0; dec.x = vers(dec.x, f && !etroit() ? borne((tab.rect.x + tab.rect.width - 70) / 2 / W, .06, .17) * (pr ? .55 : 1) - pr * .8 : 0, 2.6, dt); dec.y = vers(dec.y, f && etroit() ? Math.min(.24, tab.rect.height / H * .5) : 0, 2.6, dt); c.position.set(...cam.p); c.lookAt(...cam.t); c.fov = cam.fov; c.setViewOffset(W, H, -dec.x * W, dec.y * H, W, H);
    // la mise au point suit ce que l'on regarde à l'instant, y compris en vol
    const loin = Math.hypot(cam.p[0] - cam.t[0], cam.p[1] - cam.t[1], cam.p[2] - cam.t[2]), net = v.f ? mix(loin, v.f, k) : loin; focale = vers(focale, net, k < 1 ? 10 : 14, dt); const g = e.cible, r = mode === 'plan' || mode === 'fin' || (imposee && (imposee.fov > 48 || imposee.haut)) ? [0, 0, 0, 90] : poste && ici ? [ici.zone[0], ici.zone[1], 2, Math.max(9, Math.max(ici.zone[2], ici.zone[3]) * .72)] : mode === 'intro' || mode === 'porte' ? [cam.t[0], cam.t[1] - 6, 1, 26] : [rob.x, rob.y, rob.z + 1, 11]; g.x = r[0]; g.y = r[1]; g.z = r[2]; g.r = vers(g.r, r[3], 3, dt);
  };

  /* ---------- une image ---------- */
  let der = performance.now(), raf = 0, tScope = 0, reglable = false, fige = false, calmeVu = false, repos = 0; const reg = new Regulateur(ren.getContext(), q), glisse = new Glisse(), cmd0 = { av: 0, to: 0 };
  // deux finesses : celle de l'écran, fixe, pour le tirage et les souvenirs ; celle de la scène, qui suit ce que la machine peut tenir
  let LE = 0, HE = 0; const taille = () => { W = innerWidth; H = innerHeight; const pr = Math.min(devicePixelRatio || 1, 2), a = Math.min(pr, 2000 / W), d = Math.min(pr, reg.v), k = Math.min(1, 1980 / (W * d)); LE = Math.round(W * a); HE = Math.round(H * a); ren.setSize(LE, HE, false); e.taille(Math.round(W * d * k), Math.round(H * d * k)); };
  let aTailler = 0; const retailler = () => { aTailler ||= setTimeout(() => { aTailler = 0; if (!ferme) taille(); }, 120); };      // une fenêtre qu'on étire envoie cent mesures à la seconde : on n'en suit que quelques-unes
  const image = now => {
    raf = requestAnimationFrame(image); if (fige || !reg.tour(now)) return; const brut = now - der;
    // derrière la porte, immobile, l'atelier passe avant l'image ; plus tard, si la machine peine et que rien ne glisse, une image sur deux
    if (mode === 'porte' && at.occupe ? brut < 62 : reg.menage && calmeVu && brut < 29) return;
    der = now; if (pause || document.hidden) return; const t0 = performance.now(), dt = borne(brut / 1000, .001, .05); if (reglable && !(reg.menage && calmeVu) && reg.image(brut, temps.t)) taille(); temps.maj(dt); avancer(dt); dessiner(dt); reg.guetter(t0);
  };
  let sousR = null; const avancer = dt => {
    let cmd = cmd0; if (mode === 'visite') { cmd = ent.lire(); if (cmd.av || cmd.to) { bouge(); arret = 0; if (enJeu) { jeton++; enJeu = 0; } if (rob.route) C.annule && C.annule(); if (poste && ici && !ici.libre) { poste = false; jeton++; imposee = null; passer(1.1); refus = null; } else if (imposee) { jeton++; imposee = null; passer(1.1); } } }
    rob.maj(dt, cmd); if (!rob.route) roule0 += Math.abs(rob.v) * dt; if (rob.choc === 1 && Math.abs(rob.v) > 4) son.choc(); son.rouler(rob.v, rob.w);
    e.pose('robot', rob.x, rob.y, rob.z, rob.cap, rob.tang, rob.roul); for (let i = 0; i < 4; i++) e.bouge('robot_roue' + i, 0, 0, 0, -rob.roues[i], 0, 0); e.bouge('robot_antenne', 0, 0, 0, rob.ant.x, rob.ant.y, 0); const b = Math.floor(temps.t * 2.9) % 2, vire = cligno || (rob.route && Math.abs(rob.w) > 1 ? -Math.sign(rob.w) : 0); e.led('robot_cligno', b && (vire === -1 || vire === 2) ? .8 : .05, 0); e.led('robot_cligno', b && (vire === 1 || vire === 2) ? .8 : .05, 1); if (cligno && (!ici || ici.id !== 'carte')) cligno = 0;
    if (survolt && temps.t - survolt > .25 && (cam.k < 1 || Math.abs(rob.v) > 2 || temps.t - survolt > 4)) { survolt = 0; tab.bulle(null); }      // l'image a bougé sous le curseur : l'étiquette n'est plus vraie
    pla.maj(son); if (mode === 'visite') { pieces.maj(dt, temps.t, poste && ici ? ici.id : scene ? 'voyage' : null, trouvees); if (!guideOn && !rob.haut && !rob.regle) { const p = pieces.sous(rob.x, rob.y); if (p !== sousR) { sousR = p; if (p) trouver(p); } } }
    zones(dt); for (const l of L) if (l.maj) l.maj(dt); ballon(dt); epi.maj(dt, temps.t); if (epi.g) epi.g.visible = mode !== 'plan';
  };
  let clair = 0, jourP = 0; const dessiner = dt => {
    cadrer(dt); { const z = zoneSouv(); if (z) souv.cadre(W, H, z); else if (souv.id) oublier(); souv.maj(dt, sx, sy, e.image.w, e.image.h2); } clair = vers(clair, mode === 'plan' ? 1 : 0, 3, dt); jourP = vers(jourP, mode === 'fin' && epi.actif ? 1 : 0, .5, dt); e.image.U.uExpo.value = e.h.X * (1 + clair * (e.h.jour ? .1 : 1.1)) * (1 + jourP * .38);      // vue d'en haut : on ouvre le diaphragme
    for (const k in E) if (k !== 'scope') { const s = E[k], l = s.lieu; s.fige = !(l && (l.pres > .02 || s.vu < .98 || mode === 'plan' && Math.random() < .1)) || !e.enVue(k); s.maj(dt, S); } tScope += dt; const ps = L.par.scope.pres > .05 || mode !== 'visite' || son.parle ? .032 : .12; if (tScope > ps && (mode !== 'visite' || e.enVue('scope'))) { sc.maj(Math.min(.2, tScope), son); tScope = 0; }
    { const p = mode === 'porte' || (jour && hNom === 'aube') ? 0 : hNom === 'lampe' ? 1.1 : 1.6; e.phare = vers(e.phare, p, 3, dt); if (!p && e.phare < .004) e.phare = 0; } e.led('robot_phare', rob.perche ? .9 : mode === 'porte' || (jour && hNom === 'aube') ? 0 : .5); e.vivant(dt, rob); e.rendre(focale, cam.ouv * (H < 620 ? .8 : 1)); souv.net(LE, HE); calmeVu = glisse.mesure(e.cam, focale, W, H, dt) < 36 && !(souv.vite > 30) && !enJeu && mode !== 'fin'; repos = calmeVu ? repos + dt : 0; tab.maj(son); if (mode === 'visite') tab.echelle(H / (2 * focale * Math.tan(rad(cam.fov) / 2))); else if (mode === 'plan') epingler();
    if (roule0 > 34 && mode === 'visite' && !hote.classList.contains('m-sait')) { hote.classList.add('m-sait'); tab.aide(null); }
  };
  const proj = (x, y, z) => { K.set(x, y, z).project(e.cam); return [(K.x * .5 + .5) * W, (.5 - K.y * .5) * H]; }, epingler = () => tab.epingles(enOrdre.map(l => { const B = boite(l); return proj((B[0] + B[3]) / 2, (B[1] + B[4]) / 2, Math.min(B[5], 16)); }), proj(rob.x, rob.y, rob.z + 2));
  for (const l of L) l.ecrans.forEach(n => { E[n].lieu = l; });

  /* ---------- la porte, puis l'allumage ---------- */
  taille(); addEventListener('resize', retailler, { signal }); document.addEventListener('visibilitychange', () => { der = performance.now(); if (!pause) son.pause(document.hidden); if (document.hidden && mode === 'visite') sauve(); }, { signal }); addEventListener('pagehide', () => { if (mode === 'visite') sauve(); }, { signal });
  // le bouton « page précédente » rend la page telle qu'on l'avait quittée, le son et l'horloge arrêtés
  addEventListener('pageshow', x => { if (!x.persisted) return; der = performance.now(); if (!pause) son.pause(false); }, { signal });
  ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(n => addEventListener(n, () => son.relancer(), { signal, capture: true, passive: true }));
  // la carte graphique peut nous lâcher : mise en veille, pilote qui redémarre, onglet oublié sur un téléphone. La progression est gardée, on rouvre la porte dès que la page est regardée ;
  // si cela recommence dans la minute, la machine ne suit pas : place au site écrit
  vue.addEventListener('webglcontextlost', x => {
    x.preventDefault(); if (ferme) return; cancelAnimationFrame(raf); son.taire(); if (mode === 'visite') sauve(); const t = Date.now(), avant = garde.lis('kt-panne') || 0; garde.ecris('kt-panne', t); if (t - avant < 60000 || garde.lis('kt-panne') !== t) { lire('#hero', true); return; }
    const va = () => { if (!document.hidden) location.reload(); }; if (document.hidden) document.addEventListener('visibilitychange', va, { signal }); else setTimeout(va, 400);
  }, { signal });
  suiv.caler(rob); tab.progres(vus); boutons(); e.led('scope', .5); e.led('phare', 0); e.U.uEcranI.value = 0; for (const n of ['tri_cell', 'auto_s', 'moteur', 'coffre_int']) e.led(n, 0);
  avancer(.016); dessiner(.016); der = performance.now(); raf = requestAnimationFrame(image); bal.avance(1); bal.fin(); hote.classList.add('m-pret'); pret = true; feu.removeAttribute('aria-busy');
  // pendant qu'on lit la porte se prépare tout ce que montreront les premières minutes : ce qui est hors champ, l'air, les souvenirs. Puis on règle la finesse
  let prepare = false; const plainte = x => { if (!signal.aborted) console.warn('préparation', x); }, prete = (async () => { const O = []; e.scene.traverse(o => { if (o.visible) O.push(o); }); await at.envoyer(O, e.image.p); await at.preparer(e.air.recettes()); await souv.preparer(LE, HE); })().catch(plainte).then(async () => {
    if (mode === 'porte' && !signal.aborted && !document.hidden) { fige = true; if (await reg.etalonner(() => dessiner(.008)).catch(() => false)) taille(); fige = false; der = performance.now(); } reglable = prepare = true;
  });
  // la voile de la fin n'est pas pressée : derrière la porte si l'on s'y attarde, sinon pendant la visite, un programme à la fois, quand l'image est au repos
  const moment = () => new Promise(r => { const va = () => { if (ferme || mode === 'porte' || mode === 'fin' || (mode === 'visite' && poste && repos > 2.5)) r(); else setTimeout(va, 400); }; mode === 'porte' ? va() : setTimeout(va, 1500); }); prete.then(() => epi.preparer(moment)).catch(plainte);
  const revient = memo.vus && memo.vus.length > 1, but = escale && L.find(l => l.p === escale) || null; if (!veut && !but) { feu.innerHTML = revient ? 'Reprendre la visite' : FEU; if (feu2) feu2.hidden = !!revient; } if (revient) bref = !!memo.bref; noir(1, 1.6);

  let sauteIntro = () => {}, conduite = []; const commencer = async () => {
    porte.classList.add('est-partie'); setTimeout(() => { porte.hidden = true; }, 700); vue.tabIndex = 0; vue.focus({ preventScroll: true }); mode = 'intro'; son.prechauffe('n-allume', 'n-taille', 'n-robot', 'n-depart', 'n-scope'); conduite = matchMedia('(pointer: coarse)').matches ? ['Glissez pour rouler', 'touchez un objet pour y aller'] : [...await touches(), 'pour rouler', '[Maj', 'pour accélérer', 'ou cliquez sur un objet']; let j = true; const T = temps;
    const libre = court => { if (!j) return; j = false; e.appoint = null; tab.passer.hidden = true; hote.classList.add('m-visite'); mode = 'visite'; imposee = null; suiv.caler(rob); passer(court ? 1.4 : 2.6); boutons(); sc.va('veille'); };
    // la première fois, le narrateur emmène le visiteur ; une touche de conduite, et il lui rend la barre
    const conte = dit => { if (dit) son.dire(dit, { vite: true }); suivre(true); tab.aide(matchMedia('(pointer: coarse)').matches ? ['Laissez-vous conduire', 'ou glissez pour prendre la barre'] : ['Laissez-vous conduire, ou', ...conduite.slice(0, 4), 'pour prendre la barre', '[P', 'arrêt suivant']); T.apres(11, () => { if (guideOn) tab.aide(null); }); };
    sauteIntro = () => { if (!j || revient || but) return; son.taire(); oublier(); if (hNom !== 'lampe') { e.U.uEcranI.value = 1; heure('lampe', .8, accroche); } inter(1); L.par.scope.on || allumer(L.par.scope, true); libre(true); conte('n-depart'); };
    // le bouton rouge, à l'avant de l'appareil
    const inter = k => { e.bouge('interrupteur', 0, 0, -.32 * k); e.led('scope', .5 + .5 * k); }; T.anim(.16, inter); son.interrupteur(); await T.attendre(.28); if (!j) return; son.tension(); sc.va('allume'); T.anim(1.2, k => { e.U.uEcranI.value = k; }); heure('ecran', 1.3);
    if (revient || but) { memo.vus.forEach(id => L.par[id] && allumer(L.par[id], true)); if (memo.jour) { jour = finie = true; } if (revient) { rob.poser(memo.x, memo.y, memo.cap); if (memo.haut) { rob.haut = true; rob.z = ter.lh; } } else L.par.scope.on || allumer(L.par.scope, true); for (const k in E) if (k !== 'scope') E[k].acc = 1; await T.attendre(.9); heure(memo.jour ? 'aube' : 'lampe', 1.3, memo.jour ? doux : accroche); libre(!!but); tab.progres(vus); if (memo.jour) { son.plein = true; T.apres(1.5, () => epi.montrer()); } if (but) { await sauter(but); tab.aide(conduite); } else if (memo.recit && !memo.jour) conte(); else if (roule0 < 34) tab.aide(conduite); return; }
    // premier plan : l'éclairage vient d'en haut, sinon la bobine d'étain projette son ombre sur l'appareil. L'appareil écrit le nom pendant que la voix le dit
    e.appoint = [[-15, -4, 24], [-16.4, 40, 9]]; tab.passer.hidden = false; const ok = () => j; imposee = { p: [-15.6, 6, 12.4], t: [-16.4, 40, 11.9], fov: 34, ouv: .4 }; passer(1.5); await T.attendre(.7); if (!ok()) return; sc.va('signature'); await T.attendre(.5); if (!ok()) return; await son.dire('n-allume', { vite: true }); if (!ok()) return;
    // la lampe s'allume, on découvre la table, et les deux bras sortent déjà quelques projets
    son.interrupteur(); allumer(L.par.scope, true); heure('lampe', 1.3, accroche); e.appoint = null; imposee = { p: [6, -92, 52], t: [0, 12, 4], fov: 46, ouv: .16 }; passer(4.6); T.apres(.3, () => { if (ok()) { souv.montrer('intro', 'rpi-servos'); hote.classList.add('m-bras'); } }); await T.attendre(.7); if (!ok()) return; await son.dire('n-taille', { vite: true }); if (!ok()) return; oublier();
    imposee = { p: [-19, -30, 8], t: [-10, -9, 1.2], fov: 36, ouv: .9 }; passer(3.2); await T.attendre(.5); if (!ok()) return; const t2 = son.dire('n-robot', { vite: true }); await T.attendre(1.7); if (!ok()) return; rob.ant.vx = 5; e.led('robot_oeil', .9); await t2; if (!ok()) return; libre(); conte('n-depart');
  };
  const touches = async () => { let k = ['Z', 'Q', 'S', 'D']; try { const m = await navigator.keyboard.getLayoutMap(); k = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map(c => m.get(c).toUpperCase()); } catch (x) { /* Firefox, Safari : disposition française supposée */ } return k.map(x => '[' + x); };
  e.led('robot_oeil', .15); clic.then(async () => {
    // entrer avant la fin de la préparation, ce serait voir l'image se figer à chaque programme : la porte garde le visiteur une seconde de plus
    if (!prepare && !signal.aborted) { feu.setAttribute('aria-busy', 'true'); feu.textContent = 'L’appareil chauffe…'; await Promise.race([prete, new Promise(r => setTimeout(r, 9000))]); feu.removeAttribute('aria-busy'); }
    if (!signal.aborted) commencer();
  });
  return { fermer, S, L, e, rob, suiv, son, temps, cam, souv, get mode() { return mode; }, aller: id => aller(L.par[id]), sauter: id => sauter(L.par[id]), plan, suivre, suite, aube, epi, pla, vis, pieces, trouvees, mur, dite, chapitre: k => chapitre(RECIT.filter(e => e.ch)[k - 1], L.par[RECIT.slice(RECIT.indexOf(RECIT.filter(e => e.ch)[k - 1])).find(e => e.l).l], () => true), passerIntro: () => sauteIntro(), fps: () => ({ ech: reg.v, W, H, carte: reg.G }), finesse(v) { reg.v = reg.min = reg.max = v; taille(); }, arrets: P.lieux, lig, repere, ballon: bl, etat: () => ({ mode, ici: ici && ici.id, poste, guide: guideOn, jeu: enJeu, scene, imposee: !!imposee, vus: vus.filter(Boolean).length }), async avance(s) { for (let i = 0; i < s * 30; i++) { temps.maj(1 / 30); avancer(1 / 30); cadrer(1 / 30); souv.maj(1 / 30, 0, 0, e.image.w, e.image.h2); await null; } } };
}
