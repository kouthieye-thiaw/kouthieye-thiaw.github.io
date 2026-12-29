/* Les vingt-sept arrêts du Vogue Merry. Chaque lieu sait se remettre sous tension, s'animer,
   et proposer ses propres commandes. Unités : centimètres, secondes. Tout ce qui est écrit ici est vrai. */
import { dock, SIGNALS } from '../lab/scope-core.js';

const TAU = Math.PI * 2, rad = d => d * Math.PI / 180, borne = (x, a, b) => Math.max(a, Math.min(b, x));
const doux = t => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, vers = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const nb = (v, d = 0) => v.toFixed(d).replace('.', ',').replace('-', '−');
const tour = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const NOTES = ['do', 'ré', 'mi', 'fa', 'sol', 'la', 'si', 'do'], HZ = [261.6, 293.7, 329.6, 349.2, 392, 440, 493.9, 523.3];

/* ce que les écrans affichent : un seul objet, lu par ecrans.js */
export const etat = () => ({
  sql: { t: 0 }, vna: { t: 0 }, modulation: { fm: 3, k: .6, ph: 0 }, banc: { u: 0, n: 0 }, exail: { rf: 1 }, tri: { poids: null, classe: '' }, identif: { ms: 0 },
  regul: { frein: 0, v: 0, pi: 1, h: new Array(90).fill(0) }, stm32: { note: -1, a: 1 }, licence: { s: 0, txt: '' }, radio: { s: .05, cap: 20 }, passions: { chaine: 0, neige: 0 }, fpga: { n: 0 }
});

/* c : { auMot(id, mot, f), retourne(), noir(v, d), e scène, E écrans, S état, rob, ter, son, temps, pt(i, x, y, z, r, rvb), vue(p, t, fov, d), dossier(id), lire(ancre), ouvrir(url), jouer(f) } */
export function lieux(c) {
  const { e, E, S, rob, son, temps } = c, L = [];
  const lieu = o => { L.push(Object.assign({ m: 6.5, ouv: .5, force: .8, teinte: '#ffd9a8', ecrans: [], leds: [], p: null, voix: null, vu: false }, o)); return L[L.length - 1]; };

  /* un bouton rotatif : molette, glissement, ou clic pour un cran (Maj : dans l'autre sens) */
  const tourneur = (dit, f) => ({ dit, tourne(d) { f(d); son.clic(); }, clic(maj) { f(maj ? -1 : 1); son.clic(); } });

  /* ---------- l'oscilloscope ---------- */
  const sc = E.scope.sc, boutons = { source: 0, vdiv: 0, tdiv: 0, seuil: 0 };
  lieu({
    id: 'scope', nom: 'L’oscilloscope', court: 'oscilloscope', l: 'Huit signaux à régler. Tournez les boutons jusqu’à ce que l’image soit nette.', voix: 'n-scope', zone: [-10, 40, 40, 6], m: 17, cadre: [[-29.5, 39, 0, 9.5, 40, 25]], vue: [[-4, -14, 14], [-10, 40, 11], 36], pres2: .98, ouv: .3, large: true,
    panneau(h) { const d = h.boite('m-dock'); dock(d, sc); d.addEventListener('click', x => { const a = x.target.closest('.dock__go'); if (!a) return; x.preventDefault(); a.dataset.open ? c.dossier(a.dataset.open) : c.lire(a.getAttribute('href')); }); },
    prises: { bouton_source: tourneur('signal', d => sc.source(sc.src + d)), bouton_vdiv: tourneur('V/div', d => sc.vdiv(d)), bouton_tdiv: tourneur('s/div', d => sc.tdiv(d)), bouton_seuil: tourneur('seuil', d => sc.level(d)), ecran_scope: { dit: 'autoset', clic() { sc.autoset(); son.bip(); } } },
    entree() { E.scope.va('scope'); }, sortie() { E.scope.va('veille'); },
    maj(dt) { const V = { source: sc.src * rad(-32) + rad(100), vdiv: -sc.v * rad(20) + rad(80), tdiv: -sc.h * rad(10) + rad(110), seuil: -sc.lvl * .25 }; for (const k in V) { boutons[k] = vers(boutons[k], V[k], 12, dt); e.bouge('bouton_' + k, 0, 0, 0, 0, 0, boutons[k]); } }
  });

  /* ---------- la carte du voyage ---------- */
  const VILLES = { dakar: [-30.71, -30.75, 1.84], rouen: [31.35, -58.59, 1.84], bordeaux: [23.13, -56.07, 1.84], gradignan: [16.73, -58.77, 1.14] }, voy = { on: 0, pont: 0, pontV: 0, tr: [] };
  const arc = (a, b, k) => { const u = doux(k); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + Math.sin(u * Math.PI) * Math.min(7, Math.hypot(b[0] - a[0], b[1] - a[1]) * .11)]; };
  /* une étape du voyage : d'où part le train, vers où, et le cadre à l'arrivée */
  const ETAPES = { 'n-dakar': { p: [-48, -37, 9], t: [-31, -31.4, 2.2] }, 'n-rouen': { de: 'dakar', a: 'rouen', d: 4.2, p: [13, -68, 10], t: [31.2, -60.4, 2.6] }, 'n-bordeaux': { de: 'rouen', a: 'bordeaux', d: 2.4, p: [7.5, -61, 8], t: [22.6, -55.2, 1.6] }, 'n-gradignan': { de: 'bordeaux', a: 'gradignan', d: 2.2, p: [6.5, -62.5, 7], t: [17.8, -59, .6] } };
  /* le cadre de départ d'une étape, pour y entrer par une coupe */
  const depart = id => { const q = ETAPES[id], v = q.de && Object.values(ETAPES).find(x => x.a === q.de), w = v || ETAPES['n-dakar']; voy.on = 1; voy.p = [...VILLES[q.de || 'dakar']]; voy.pontV = q.de === 'bordeaux' ? 1 : 0; e.led('phare', 1); return { p: w.p, t: w.t, fov: 38 }; };
  const etape = async (id, vivant, vite) => { const q = ETAPES[id]; if (q.de) { voy.on = 1; const j = voy.j = (voy.j || 0) + 1; temps.anim(q.d, k => { if (voy.j === j) voy.p = arc(VILLES[q.de], VILLES[q.a], k); }); c.vue(q.p, q.t, 38, q.d * .95); await temps.attendre(q.d * .72); } else c.vue(q.p, q.t, 38, 1.6); if (!vivant()) return false; if (q.a === 'bordeaux') voy.pontV = 1; await Promise.all([son.dire(id, { vite }), temps.attendre(3.4)]); return vivant(); };
  const trajet = async vivant => { depart('n-dakar'); for (const id in ETAPES) if (!await etape(id, vivant, id === 'n-dakar' && !c.guide())) return false; c.vue([-46, -82, 27], [-1, -45, 0], 44, 2.6); return true; };
  lieu({
    id: 'voyage', nom: 'Dakar, Rouen, Bordeaux', court: 'parcours', l: 'Bac scientifique à Dakar en 2023, première année de BUT à Rouen, puis l’électronique embarquée à Bordeaux.', zone: [0, -45, 76, 40], m: 2.5, cadre: [[-38, -65, 0, 38, -25, .5]], vue: [[-46, -82, 27], [-1, -45, 0], 44], ouv: .25, leds: [['phare', .8]], teinte: '#ffe0b4',
    panneau(h) { h.bouton('Suivre le trajet', () => c.jouer(trajet), { feu: 1 }); h.bouton('Voir le parcours', () => c.lire('#parcours')); },
    demo: trajet, etape, depart, prises: { pont_tablier: { dit: 'lever le pont', clic() { voy.pontV = voy.pontV ? 0 : 1; son.relais(); } } },
    maj(dt) { voy.pont = vers(voy.pont, voy.pontV, 1.3, dt); e.bouge('pont_tablier', 0, 0, voy.pont * 2.9); if (voy.on) { const k = .8 + .2 * Math.sin(temps.t * 5); c.pt(0, voy.p[0], voy.p[1], voy.p[2], -.24, [1.5 * k, .17 * k, .012 * k]); } }
  });

  /* ---------- la radio : modulation, coffre, antenne, licence ---------- */
  lieu({
    id: 'modulation', p: 'modulation', nom: 'Modulation d’amplitude', court: 'modulation', l: 'Un message fait varier l’amplitude d’une porteuse. Dans le spectre : fc, et deux raies à fc ± fm.', voix: 'n-modulation', zone: [-63, -54, 26, 22], cadre: [[-77, -65, 0, -50, -43, 9], 'ecran_modulation'], vue: [[-44, -62, 10], [-64.5, -54.4, 4.6], 38], ecrans: ['modulation'], leds: [['modulation', .5]],
    panneau(h) { this.c0 = h.curseur('fréquence du message, fm', 1, 6, .1, S.modulation.fm, v => { S.modulation.fm = v; }, v => 'fm × ' + nb(v, 1)); this.c1 = h.curseur('taux de modulation', 0, 1, .01, S.modulation.k, v => { S.modulation.k = v; }, v => nb(v * 100) + ' %'); },
    prises: { modulation_b0: tourneur('fm', d => { S.modulation.fm = borne(S.modulation.fm + d * .2, 1, 6); L.par.modulation.c0.pose(S.modulation.fm); }), modulation_b1: tourneur('taux', d => { S.modulation.k = borne(S.modulation.k + d * .05, 0, 1); L.par.modulation.c1.pose(S.modulation.k); }) },
    maj() { e.bouge('modulation_b0', 0, 0, 0, 0, 0, -S.modulation.fm * .8); e.bouge('modulation_b1', 0, 0, 0, 0, 0, -S.modulation.k * 4.2); }
  });

  const cof = { a: 0, but: 0, bip: 0 };
  const rejouer = async vivant => {
    if (cof.occupe) return; if (cof.but) { cof.but = 0; await temps.attendre(1.1); if (!vivant()) return; } cof.occupe = true; son.trame(); cof.bip = 1.1; await temps.attendre(1.5); e.teinte('coffre', '#36e07a'); son.bip(); await temps.attendre(.35); son.porte(); cof.but = 1; await temps.attendre(1.5); cof.occupe = false;
  };
  lieu({
    id: 'coffre', p: 'coffre', nom: 'Le coffre-fort', court: 'coffre-fort', l: 'La trame de sa clé, captée au HackRF One, démodulée, reconstituée, puis rejouée. En équipe.', voix: 'n-coffre', zone: [-98, -52, 24, 22], cadre: [[-109, -62, 0, -86, -42, 20]], vue: [[-114, -26, 12.5], [-97, -52, 8.4], 42], leds: [['coffre', .4], ['coffre_sdr', .25]],
    panneau(h) { h.bouton('Rejouer la trame', () => c.jouer(rejouer), { feu: 1 }); h.bouton('Refermer', () => { if (cof.but) { cof.but = 0; son.porte(); e.teinte('coffre', '#ff3a1c'); } }); },
    demo: async v => { await temps.attendre(2.6); if (v()) await rejouer(v); }, prises: { coffre_porte: { dit: 'rejouer la trame', clic() { c.jouer(rejouer); } } },
    maj(dt) { cof.a = vers(cof.a, cof.but, cof.but ? 1.9 : 3.4, dt); e.bouge('coffre_porte', 0, 0, 0, 0, 0, -1.78 * cof.a); e.led('coffre_int', cof.a > .06 ? .8 * cof.a : 0); if (cof.bip > 0) { cof.bip -= dt; for (let i = 0; i < 4; i++) e.led('coffre_sdr', Math.random() > .45 ? .7 : .05, i); e.led('coffre_cle', Math.random() > .5 ? .8 : .1); } else { for (let i = 0; i < 4; i++) e.led('coffre_sdr', i < 2 ? .3 : .06, i); e.led('coffre_cle', 0); } }
  });

  const BAL = 90 - Math.atan2(4, 275) * 57.3, ray = e.trait([-137, -54, 49], [138, -50, 29.9], [.10, .42, .38], .16); let capA = rad(-20), trouve = false, touchee = 0;
  lieu({
    id: 'radio', p: 'radio', nom: 'L’antenne HB9CV', court: 'antenne', l: 'Directive, accordée à 144 MHz, construite en équipe pour retrouver des balises cachées sur le campus. Une balise émet à bord : trouvez son cap.', voix: 'n-radio', zone: [-137, -54, 18, 18], m: 9, cadre: [[-146, -60, 0, -128, -46, 53]], vue: [[-103, -78, 9], [-134, -54, 22], 60], ouv: .22, ecrans: ['radio'], teinte: '#bfeee4',
    panneau(h) { this.cur = h.curseur('cap de l’antenne', 0, 359, 1, S.radio.cap, v => { S.radio.cap = v; }, v => nb(v) + '°'); this.msg = h.texte('Le signal monte quand l’antenne vise la balise.'); },
    prises: { antenne: tourneur('tourner l’antenne', d => { S.radio.cap = (S.radio.cap + d * 5 + 360) % 360; L.par.radio.cur && L.par.radio.cur.pose(S.radio.cap); }) },
    demo: async v => { const a = S.radio.cap; await temps.attendre(2.4); if (!v()) return; await temps.anim(4.6, k => { S.radio.cap = a + (BAL - a) * doux(k); L.par.radio.cur && L.par.radio.cur.pose(S.radio.cap); }); },
    maj(dt) {
      capA = vers(capA, -rad(S.radio.cap), 5, dt); e.bouge('antenne', 0, 0, 0, 0, 0, capA); const d = Math.cos(-capA - rad(BAL)), s = ((1 + d) / 2) ** 5; S.radio.s = .04 + .96 * s; const oui = S.radio.s > .93;
      if (oui && !trouve) { son.bip(); touchee = 1; if (this.msg) this.msg.textContent = 'Balise trouvée. Elle est à l’autre bout de la table, à 2,75 m.'; } else if (!oui && trouve && this.msg) this.msg.textContent = 'Le signal monte quand l’antenne vise la balise.'; trouve = oui; touchee = oui ? 1 : Math.max(0, touchee - dt); const f = touchee * Math.max(0, 1 - e.U.uToileK.value * 1.6); ray.visible = f > .004; ray.material.uniforms.uC.value.setRGB(.10 * f, .42 * f, .38 * f);      // il s'éteint quand le jour se lève : il barrerait le plan de la voile
    }
  });

  const MORSE = { '.-': 'A', '-...': 'B', '-.-.': 'C', '-..': 'D', '.': 'E', '..-.': 'F', '--.': 'G', '....': 'H', '..': 'I', '.---': 'J', '-.-': 'K', '.-..': 'L', '--': 'M', '-.': 'N', '---': 'O', '.--.': 'P', '--.-': 'Q', '.-.': 'R', '...': 'S', '-': 'T', '..-': 'U', '...-': 'V', '.--': 'W', '-..-': 'X', '-.--': 'Y', '--..': 'Z', '.----': '1', '..---': '2', '...--': '3', '....-': '4', '.....': '5', '-....': '6', '--...': '7', '---..': '8', '----.': '9', '-----': '0' };
  const mo = { P: null, t: 0, bas: false, dep: 0, code: '', rep: 0, a: 0 };
  const cle = on => { mo.P = null; mo.bas = on; if (on) { mo.dep = temps.t; if (temps.t - mo.rep > 3) S.licence.txt = ''; } else { mo.code += temps.t - mo.dep < .19 ? '.' : '-'; mo.rep = temps.t; } };
  const appel = async () => { const m = son.morse('-.-. --.-  -.-. --.-', .085); mo.P = m.P; mo.t = 0; S.licence.txt = ''; ['C', 'CQ', 'CQ C', 'CQ CQ'].forEach((s, i) => temps.apres([.95, 2.1, 3.4, 4.6][i] * m.d / 4.75, () => { if (mo.P === m.P) S.licence.txt = s; })); await temps.attendre(m.d + .3); };
  lieu({
    id: 'licence', nom: 'Le certificat radioamateur', court: 'radioamateur', l: 'Obtenu en janvier 2026. Le manipulateur est branché : un appui court pour un point, un long pour un trait.', voix: 'n-licence', zone: [-131, -21, 20, 16], cadre: [[-141.5, -29, 0, -121, -13, 8.5]], vue: [[-107, -31, 9.5], [-130, -20, 3.4], 38], ecrans: ['licence'],
    prises: { manip: { dit: 'manipuler', tient: on => cle(on) } }, panneau(h) { h.maintien('Manipuler', cle, { feu: 1 }); h.bouton('Lancer l’appel CQ', () => c.jouer(appel)); h.bouton('Voir la licence', () => c.lire('#certifications')); },
    apresVoix: appel,
    maj(dt) {
      let on = mo.bas; if (mo.P) { mo.t += dt; on = mo.P.some(([t, d]) => mo.t >= t && mo.t < t + d); if (mo.t > mo.P[mo.P.length - 1][0] + 1) mo.P = null; }
      if (!mo.bas && mo.code && temps.t - mo.rep > .5) { S.licence.txt = (S.licence.txt + (MORSE[mo.code] || '?')).slice(-9); mo.code = ''; }
      mo.a = vers(mo.a, on ? 1 : 0, 40, dt); e.bouge('manip', 0, 0, 0, -.045 * mo.a, 0, 0); e.led('licence', on ? .9 : .04); S.licence.s = vers(S.licence.s, on ? .92 : .08 + Math.random() * .05, on ? 30 : 9, dt); son.boucle('manip', mo.bas ? .085 : 0, 620, 'sine', 2600);
    }
  });

  /* ---------- l'automatique et l'automatisme ---------- */
  const id = { t: -1, w: 0, a: 0, v: 0 }; const echelon = async () => { id.t = 0; S.identif.ms = 0; son.relais(); await temps.attendre(5.2); };
  lieu({
    id: 'identif', p: 'identif', nom: 'Identifier un moteur', court: 'identification', l: 'Un échelon, une courbe, deux nombres : K = 10,44 et τ = 29,2 ms. Ici, le temps passe trente fois moins vite.', voix: 'n-identif', zone: [-132, 3, 26, 14], cadre: [[-145, -4, 0, -119, 10, 8]], vue: [[-122, -19, 16], [-131.6, 4, 3], 38], ecrans: ['identif_oled'], leds: [['identif', .35]],
    panneau(h) { h.bouton('Envoyer un échelon', () => c.jouer(echelon), { feu: 1 }); this.msg = h.texte('À 63 % de la valeur finale, on lit τ.'); },
    allume() { temps.apres(1.2, echelon); }, prises: { identif_axe: { dit: 'envoyer un échelon', clic() { c.jouer(echelon); } } },
    maj(dt) { if (id.t >= 0) { id.t += dt; S.identif.ms = id.t * 1000 / 30; if (id.t > 7) id.t = -1; id.w = 1 - Math.exp(-S.identif.ms / 29.2); } else id.w = vers(id.w, .0, .7, dt); id.a += id.w * dt * 9; id.v += dt * 13; e.bouge('identif_axe', 0, 0, 0, 0, 0, id.a); e.bouge('identif_ventilo', 0, 0, 0, 0, 0, id.v); e.led('identif_chauffe', .35 + .25 * Math.sin(temps.t * .8)); son.boucle('identif', c.pres('identif') * id.w * .022, 60 + id.w * 130, 'sawtooth', 700); }
  });

  const rg = { v: 0, i: 0, d: 0, h: 0, a: 0, acc: 0 };
  lieu({
    id: 'regul', p: 'regul', nom: 'Réguler la vitesse', court: 'régulation', l: 'Freinez le moteur. Avec un correcteur P, l’erreur reste : 270 pas sur 2000. Avec un PI, elle s’annule.', voix: 'n-regul', zone: [-98, 2, 24, 14], cadre: [[-110, -5, 0, -86, 9, 10]], vue: [[-88, -23, 9.4], [-97.6, 2.4, 3.6], 38], ecrans: ['regul_alim', 'regul_oled'], leds: [['regul', .35]],
    panneau(h) { h.maintien('Freiner', on => { rg.d = on ? 1 : 0; on && son.clic(); }, { feu: 1 }); h.choix('correcteur', [[0, 'P seul'], [1, 'PI']], S.regul.pi, v => { S.regul.pi = v; rg.i = v ? rg.i : 0; }); },
    prises: { regul_volant: { dit: 'freiner', tient(on) { rg.d = on ? 1 : 0; on && son.clic(); } } },
    demo: async v => { await temps.attendre(4.2); if (!v()) return; rg.d = 1; await temps.attendre(1.5); rg.d = 0; },
    maj(dt) {   // premier ordre K = 32 et C0 = 0,2 : en P seul, la vitesse se cale à 1 / (1 + 6,4) = 13,5 % sous la consigne, comme sur le vrai banc
      S.regul.frein = vers(S.regul.frein, rg.d, 14, dt); const n = 4, h = dt / n; for (let k = 0; k < n; k++) { const er = 1 - rg.v, P = S.regul.pi ? 2.1 : 6.4; if (S.regul.pi) rg.i = borne(rg.i + er * 5.2 * h, -1, 3); else rg.i = 0; const u = borne(P * er + rg.i, 0, 3); rg.v += (-rg.v + u - S.regul.frein * .9) * h / .22; rg.v = Math.max(0, rg.v); }
      S.regul.v = rg.v; rg.acc += dt; while (rg.acc > .05) { rg.acc -= .05; S.regul.h.push(rg.v); S.regul.h.shift(); } rg.a += rg.v * dt * 17; e.bouge('regul_volant', 0, 0, 0, 0, 0, rg.a); e.bouge('regul_frein', 0, S.regul.frein * .5, 0, 0, 0, 0); son.boucle('regul', c.pres('regul') * .026, 40 + rg.v * 96, 'sawtooth', 420 + rg.v * 700); son.boucle('frein', c.pres('regul') * S.regul.frein * .02, 1450, 'triangle', 3000);
    }
  });

  const CART = { petit: { p: 400, s: 'd' }, moyen: { p: 500, s: 'b' }, grand: { p: 750, s: 'c' } }, t3 = { marche: false, file: ['grand', 'moyen', 'petit'], x: { grand: -116, moyen: -125, petit: -134 }, ech: { grand: 1, moyen: 1, petit: 1 }, c: null, et: '', t: 0, px: 0, py: 0, n: { petit: 0, moyen: 0, grand: 0 }, d: { a: 0, b: 0, c: 0, d: 0 } };
  const V3 = 9.5;
  const compte = () => `petits ${t3.n.petit}, moyens ${t3.n.moyen}, grands ${t3.n.grand}`;
  lieu({
    id: 'tri', p: 'tri', nom: 'La ligne de tri par poids', court: 'tri par poids', l: 'Petit sous 450, grand au-dessus de 625. Un seul carton à la fois, une seconde de pesée.', voix: 'n-tri', zone: [-108, 26, 62, 12], m: 7.5, cadre: [[-119, 18, 0, -80, 34, 11]], vue: [[-92, 4, 25], [-101, 26, 4.6], 44], ouv: .4, ecrans: ['tri'], leds: [['tri_cell', .4]],
    panneau(h) { h.bouton('Marche', () => { t3.marche = true; son.relais(); }, { feu: 1 }); h.bouton('Arrêt', () => { t3.marche = false; son.relais(); }); this.msg = h.texte(compte()); },
    allume() { son.prechauffe('n-tri2'); temps.apres(.9, () => { t3.marche = true; }); },
    apresVoix: async v => { await temps.attendre(.8); if (v() && await son.dire('n-tri2') && v()) await temps.attendre(2.4); },      // la ligne était simulée ; son armoire, elle, est dessinée pour de vrai
    maj(dt) {
      const m = t3.marche, dx = m ? V3 * dt : 0, D = t3.d, va = { a: 0, b: 0, c: 0, d: 0 };
      if (m) { // la file avance derrière la barrière
        t3.file.forEach((k, i) => { const but = -116 - i * 9; if (t3.x[k] < but) { t3.x[k] = Math.min(but, t3.x[k] + dx); va.a = 1; } });
        if (!t3.c) { t3.t += dt; const k = t3.file[0]; if (t3.t > .6 && k && t3.x[k] >= -116.01 && t3.ech[k] > .98) { t3.c = t3.file.shift(); t3.et = 'entree'; t3.px = t3.x[t3.c]; t3.py = 26; t3.t = 0; } }
        else {
          const k = t3.c, s = CART[k].s; t3.t += dt;
          if (t3.et === 'entree') { va.a = 1; t3.px += dx; if (t3.px >= -100) { t3.px = -100; t3.et = 'pesee'; t3.t = 0; } }
          else if (t3.et === 'pesee') { S.tri.poids = CART[k].p * (1 - Math.exp(-t3.t * 9)) + (t3.t < .8 ? (Math.random() - .5) * 9 : 0); S.tri.classe = t3.t > .95 ? k : 'pesée'; if (t3.t > 1.25) { t3.et = 'trieur'; t3.n[k]++; if (c.pres('tri') > .2) son.bip(); if (this.msg) this.msg.textContent = compte(); } }
          else if (t3.et === 'trieur') { t3.px += dx; if (t3.px >= -89.6) { t3.px = -89.6; t3.et = 'sortie'; } }
          else if (t3.et === 'sortie') { va[s] = 1; if (s === 'b') t3.px += dx; else t3.py += dx * (s === 'c' ? 1 : -1); if (Math.abs(t3.px + 89.6) > 9.4 || Math.abs(t3.py - 26) > 8.6) { t3.et = 'fini'; t3.t = 0; S.tri.poids = null; S.tri.classe = ''; } }
          else if (t3.t > .5) { t3.ech[k] = Math.max(0, t3.ech[k] - dt * 5); if (!t3.ech[k]) { t3.file.push(k); t3.x[k] = -134; t3.c = null; t3.t = 0; } }
        }
      }
      for (const k in va) { D[k] += va[k] * dx * (k === 'd' ? -1 : 1); e.o['bande_' + k].mat.uniforms.uDefil.value = D[k]; }
      for (const k in CART) { const act = t3.c === k; if (!act && t3.ech[k] < 1) t3.ech[k] = Math.min(1, t3.ech[k] + dt * 4); e.poseE('carton_' + k, act ? t3.px : t3.x[k], act ? t3.py : 26, 5.02, 0, Math.max(.001, doux(t3.ech[k]))); }
      const coupe = x => t3.c && Math.abs(t3.px - x) < 2.4; if (this.on) { e.led('tri_cell', coupe(-109.2) ? .05 : .4, 0); e.led('tri_cell', coupe(-95.4) ? .05 : .4, 1); } son.boucle('tri', c.pres('tri') * (va.a || va.b || va.c || va.d ? .017 : 0), 78, 'square', 320);
    }
  });

  const au = { on: false, w: 0, a: 0, k: 0, bm: 0, ba: 0 }; const marche = on => { if (au.on === on) return; au.on = on; son.contacteur(); };
  lieu({
    id: 'auto', p: 'auto', nom: 'L’armoire électrique', court: 'armoire', l: 'Lire le schéma, câbler l’armoire, programmer l’automate : un départ moteur asynchrone avec auto-maintien.', voix: 'n-auto', zone: [-96, 50, 22, 9], m: 8, cadre: [[-118, 57, 6, -88, 59, 36], [-103, 45, 0, -89, 52, 6], [-84, 49, 0, -76, 63, 12]], vue: [[-86, 14, 14], [-99, 57, 14], 48], ouv: .35, leds: [['auto_e', .3]],
    panneau(h) { h.bouton('Marche', () => { au.bm = 1; marche(true); }, { feu: 1 }); h.bouton('Arrêt', () => { au.ba = 1; marche(false); }); },
    demo: async v => { await temps.attendre(3.2); if (v()) { au.bm = 1; marche(true); } }, prises: { bouton_marche: { dit: 'marche', clic() { au.bm = 1; marche(true); } }, bouton_arret: { dit: 'arrêt', clic() { au.ba = 1; marche(false); } } },
    maj(dt) {   // on peut aussi foncer dans les vrais boutons
      if (rob.y > 42.6 && rob.y < 47 && rob.v > .5) { if (Math.abs(rob.x + 99) < 1.7) { au.bm = 1; marche(true); } else if (Math.abs(rob.x + 93) < 1.7) { au.ba = 1; marche(false); } }
      au.bm = Math.max(0, au.bm - dt * 3); au.ba = Math.max(0, au.ba - dt * 3); e.bouge('bouton_marche', 0, 0, -.45 * doux(au.bm)); e.bouge('bouton_arret', 0, 0, -.45 * doux(au.ba)); au.k = vers(au.k, au.on ? 1 : 0, 45, dt); e.bouge('contacteur', 0, 0, -.3 * au.k); au.w = vers(au.w, au.on ? 1 : 0, au.on ? 1.5 : .9, dt); au.a += au.w * dt * 24; e.bouge('moteur_disque', 0, 0, 0, 0, 0, au.a); e.led('moteur', au.on ? .7 : .04);
      if (this.on) for (let i = 0; i < 8; i++) { e.led('auto_e', i === 1 || (i === 0 && !au.on) || (i === 2 && au.on) ? .5 : .05, i); e.led('auto_s', au.on && (i === 0 || i === 3) ? .55 : .04, i); } son.boucle('moteur', c.pres('auto') * au.w * .05, 49 + au.w, 'sawtooth', 260 + au.w * 240);
    }
  });

  const LA = [1.5, .10, .05], las = [e.trait([-55.3, 43.4, 3.2], [-48.6, 43.4, 3.2], LA, .05), e.trait([-48.6, 43.4, 3.2], [-37.56, 43.4, 3.2], LA, .05), e.trait([-48.6, 43.4, 3.2], [-37.56, 42.0, 3.2], LA, .05)], lz = { k: 0, f: 1, b: 1 };
  /* le stage, en six temps : le besoin, l'erreur, le recommencement, la série, le second appareil, le départ */
  const stage = async vivant => { let premiere = !c.guide();
    const pose = (p, t, fov, d) => vivant() && c.vue(p, t, fov, d), mot = (id, m, f) => c.auMot(id, m, () => vivant() && f()), dit = async (id, silence = .55) => { if (!vivant()) return false; const ok = await son.dire(id, { vite: premiere }); premiere = false; if (ok) await temps.attendre(silence); return ok && vivant(); };
    const fin = () => { lz.b = 1; son.souffle(1); c.noir(1, .8); };
    S.exail.rf = 0; lz.b = 1; pose([-39.5, 31, 6.4], [-47.4, 43.6, 3.4], 34, 2.2); mot('n-stage1', 'parasites', () => { son.souffle(0); pose([-35.6, 36.4, 4.2], [-46.6, 43.5, 3.2], 30, 4.6); }); mot('n-stage1', 'fabrique', () => { son.souffle(1); pose([-43, 30, 8.6], [-47.6, 49, 6.6], 32, 2.8); }); if (!await dit('n-stage1', .5)) return fin();
    pose([-41, 33, 9.6], [-46.5, 49, 6.9], 30, 3); mot('n-stage2', 'soin', () => { lz.brille = temps.t; }); mot('n-stage2', 'Du', () => { lz.b = 0; c.retourne(); son.contacteur(); c.noir(.3, .16); son.souffle(0); }); if (!await dit('n-stage2', 1.7)) return fin();
    mot('n-stage3', 'recommence', () => { son.souffle(1); lz.b = 1; c.noir(1, 1.1); son.tension(); }); if (!await dit('n-stage3', .9)) return fin();
    for (const m of ['montées', 'câblées', 'mesurées']) mot('n-stage4', m, () => (m === 'câblées' ? son.clic() : m === 'mesurées' ? son.bip() : son.relais())); pose([-52, 29, 9.8], [-48.6, 49, 6], 34, 6); if (!await dit('n-stage4', .6)) return fin();
    pose([-40.5, 28.5, 5.4], [-47.6, 44.6, 3.6], 36, 2.8); mot('n-stage5', 'tape', () => son.clic()); mot('n-stage5', 'Cent', () => { S.exail.rf = 1; son.relais(); son.bip(); pose([-36.8, 35, 4.6], [-45.6, 43.4, 3.1], 33, 2.4); }); if (!await dit('n-stage5', .8)) return fin();
    pose([-37, 19, 15], [-48, 47.5, 4.4], 40, 5.5); await dit('n-stage6', 1.2); fin();
  };
  lieu({
    id: 'exail', p: 'exail', nom: 'Le stage chez Exail', court: 'stage Exail', l: 'Dix semaines à Gradignan : sept alimentations bas bruit, ±18 V et ±6 V, et un synthétiseur à quatre sorties RF pour dévier des faisceaux laser.', zone: [-48, 49, 28, 16], m: 9, cadre: [[-61.5, 39.5, 0, -35, 56, 9]], vue: [[-40, 24, 13.5], [-47.6, 47, 4.6], 40], ecrans: ['exail'], leds: [['exail_rf', .5]],
    prises: { ecran_exail: { dit: 'couper ou rétablir la RF', clic() { S.exail.rf = S.exail.rf ? 0 : 1; son.relais(); L.par.exail.c0 && L.par.exail.c0.pose(S.exail.rf); } } },
    panneau(h) { this.c0 = h.choix('sorties RF', [[1, '110 MHz'], [0, 'coupées']], S.exail.rf, v => { S.exail.rf = v; son.relais(); }); h.texte('Avec la RF, le cristal dévie une partie du faisceau.'); h.bouton('Revivre le stage', () => c.jouer(stage), { feu: 1 }); },
    demo: stage, sortie() { lz.b = 1; son.souffle(1); c.noir(1, .4); },      // partir en pleine panne : la lumière et le son reviennent
    maj(dt) { lz.k = vers(lz.k, this.on && S.exail.rf ? 1 : 0, 9, dt); lz.f = vers(lz.f, lz.b, lz.b ? 2.2 : 30, dt); const k = lz.k, set = (t, v) => { v *= lz.f; t.visible = this.on && lz.f > .01; t.material.uniforms.uC.value.setRGB(LA[0] * v, LA[1] * v, LA[2] * v); }; set(las[0], 1); set(las[1], 1 - .75 * k); set(las[2], .85 * k); if (this.on) { const f = lz.f; c.pt(1, -37.6, 43.4, 3.2, .16, [1.4 * (1 - .75 * k) * f, .1 * f, .05 * f]); c.pt(2, -37.6, 42.0, 3.2, .16, [1.3 * k * f, .1 * k * f, .05 * k * f]); c.pt(3, -48.6, 43.4, 3.2, .2, [.9 * f, .08 * f, .04 * f]); for (let i = 0; i < 4; i++) e.led('exail_rf', S.exail.rf ? .55 * lz.f : .04, i); } }
  });

  /* le bras : cinématique inverse à deux segments, poignet toujours vertical */
  const B = { x: -57.4, y: 24, z: 6.7, L1: 9.4, L2: 8.6 }, PIL = [-51.2, 15.6], br = { a: 0, r: 15, z: 9.4, prise: -1, P: [[-67.4, 27.4, .1], [-67.2, 24.5, .1], [-67.4, 21.6, .1]], occ: false, n: 0 }, REP = br.P.map(p => [...p]);
  const viser = (x, y, z) => { let a = Math.atan2(y - B.y, x - B.x); while (a < br.a - Math.PI) a += TAU; while (a > br.a + Math.PI) a -= TAU; return { a, r: Math.hypot(x - B.x, y - B.y), z }; };
  const porter = async (de, vers2, k, viv) => {
    const va = async (o, d) => { const s = { a: br.a, r: br.r, z: br.z }; await temps.anim(d, q => { q = doux(q); for (const n in o) br[n] = s[n] + (o[n] - s[n]) * q; }); }, H = 7.4, BAS = 2.36 + .56;
    await va({ ...viser(de[0], de[1], H) }, 1.05); if (!viv()) return false; await va({ z: de[2] + BAS }, .6); br.prise = k; son.clic(); e.led('rpi', .9, 1); await temps.attendre(.18); await va({ z: H }, .55); await va({ ...viser(vers2[0], vers2[1], H) }, 1.15); await va({ z: vers2[2] + BAS }, .6); br.P[k] = [...vers2]; br.prise = -1; son.clic(); e.led('rpi', .05, 1); await temps.attendre(.15); await va({ z: H }, .5); return viv();
  };
  const empiler = async viv => { if (br.occ) return; br.occ = true; const mon = br.n === 0, ord = mon ? [0, 1, 2] : [2, 1, 0]; for (const k of ord) if (!await porter(br.P[k], mon ? [...PIL, .1 + k * .57] : REP[k], k, viv)) break; br.n = br.P[2][0] === PIL[0] ? 1 : 0; br.occ = false; };
  lieu({
    id: 'rpi', p: 'rpi', nom: 'Le bras sur Raspberry Pi', court: 'bras robotisé', l: 'Trois axes et un électroaimant, commandés en C par des trames de 4 octets à 19 200 bauds.', voix: 'n-rpi', zone: [-60, 22, 22, 20], cadre: [[-68, 15, 0, -49, 30, 19]], vue: [[-41, -4, 15], [-59, 22.5, 4.6], 42], leds: [['rpi', .3]],
    panneau(h) { h.bouton('Déplacer les pièces', () => c.jouer(empiler), { feu: 1 }); },
    demo: async v => { await temps.attendre(1); if (v()) await empiler(v); }, prises: Object.fromEntries(['bras1', 'bras2', 'bras3'].map(n => [n, { dit: 'déplacer les pièces', clic() { c.jouer(empiler); } }])),
    allume() { temps.anim(1.6, k => { if (!br.occ) br.r = 15 - 3 * doux(k); }); },
    maj() {
      const d = borne(Math.hypot(br.r, br.z - B.z), 1.2, B.L1 + B.L2 - .02), a1 = Math.atan2(br.z - B.z, br.r) + Math.acos(borne((B.L1 ** 2 + d * d - B.L2 ** 2) / (2 * B.L1 * d), -1, 1)), be = Math.acos(borne((B.L1 ** 2 + B.L2 ** 2 - d * d) / (2 * B.L1 * B.L2), -1, 1)), r1 = -a1, r2 = Math.PI - be;
      if (this.on) { e.bouge('bras0', 0, 0, 0, 0, 0, br.a); e.bouge('bras1', 0, 0, 0, 0, r1, 0); e.bouge('bras2', 0, 0, 0, 0, r2, 0); e.bouge('bras3', 0, 0, 0, 0, -r1 - r2, 0); }
      for (let k = 0; k < 3; k++) { const p = br.prise === k ? [B.x + Math.cos(br.a) * br.r, B.y + Math.sin(br.a) * br.r, br.z - 2.36 - .56] : br.P[k]; e.pose('piece' + k, p[0], p[1], p[2]); }
    }
  });

  const su = { x: -66, y: -7.6, cap: Math.PI, v: 0, moi: 0, lui: 0, hors: 0, dit: 0, z: .7 }, CX = -66, CY = -14;
  lieu({
    id: 'sumo', p: 'sumo', nom: 'Le robot sumo', court: 'robot sumo', l: 'Châssis imprimé en 3D, pont en H, capteurs à ultrasons. Montez sur le cercle : il vous cherche, et il pousse.', voix: 'n-sumo', zone: [-66, -14, 30, 30], m: 8, cadre: [[-83, -31, 0, -49, 3, 3]], vue: [[-45, -48, 24], [-66, -14, 0], 42], ouv: .3, libre: true, leds: [['sumo', .12]],
    panneau(h) { this.msg = h.texte('Sorties : lui 0, vous 0.'); },
    maj(dt) {
      const dr = Math.hypot(rob.x - CX, rob.y - CY), dedans = dr < 15.4 && !rob.route, vx = rob.x - su.x, vy = rob.y - su.y, d = Math.hypot(vx, vy), actif = this.on && dedans && su.hors <= 0; let but = null, vm = 0;
      if (su.hors > 0) { su.hors -= dt; if (su.hors <= 0) { su.x = CX; su.y = CY + 6.4; su.cap = Math.PI; su.v = 0; } } else if (actif) { but = Math.atan2(-vx, vy); const er = tour(su.cap, but); vm = Math.abs(er) < .5 ? 11.5 : 2; su.cap += borne(er * 3.2, -2.1, 2.1) * dt; } else { const bx = CX - su.x, by = CY + 6.4 - su.y, q = Math.hypot(bx, by); if (q > .5) { but = Math.atan2(-bx, by); su.cap += borne(tour(su.cap, but) * 3, -2, 2) * dt; vm = Math.abs(tour(su.cap, but)) < .5 ? Math.min(7, q * 2) : 0; } else su.cap += borne(tour(su.cap, Math.PI) * 2, -1.5, 1.5) * dt; }
      su.v = vers(su.v, vm, 5, dt); su.x += -Math.sin(su.cap) * su.v * dt; su.y += Math.cos(su.cap) * su.v * dt;
      if (d < 7 && su.hors <= 0) { const nx = vx / (d || 1), ny = vy / (d || 1), p = 7 - d, face = Math.cos(tour(su.cap, Math.atan2(-vx, vy))), f = Math.max(0, -(-Math.sin(rob.cap) * nx + Math.cos(rob.cap) * ny)) * Math.abs(rob.v); if (face > .6) { rob.pousse[0] = nx * (15 + p * 8); rob.pousse[1] = ny * (15 + p * 8); su.pousse = 1.2; if (f > 4) son.choc(); } else { rob.pousse[0] = nx * p * 8; rob.pousse[1] = ny * p * 8; su.x -= nx * f * dt * 1.25; su.y -= ny * f * dt * 1.25; } }
      const ds = Math.hypot(su.x - CX, su.y - CY); if (ds > 16.5 && su.hors <= 0) { su.vous = 1; su.moi++; su.hors = 2.4; son.bip(); this.score(); } if (dedans && !rob.haut) su.joue = 1; else if (dr > 16.8 && su.joue) { su.joue = 0; if (su.pousse > 0) { su.lui++; son.bip(0); this.score(); } } su.pousse = Math.max(0, (su.pousse || 0) - dt);
      su.z = vers(su.z, su.hors > 0 && ds > 16.2 ? .02 : .7, 9, dt); e.pose('sumo_robot', su.x, su.y, su.z, su.cap, su.hors > 0 ? .06 : 0); if (this.on) e.led('sumo', actif ? .55 + .3 * Math.sin(temps.t * 18) : .12); son.boucle('sumo', c.pres('sumo') * Math.min(1, Math.abs(su.v) / 9) * .03, 64 + Math.abs(su.v) * 5, 'square', 420);
    },
    score() { if (this.msg) this.msg.textContent = `Sorties : lui ${su.lui}, vous ${su.moi}.`; }
  });

  /* ---------- les cartes ---------- */
  const cl = { m: 0, bat: 100 };
  lieu({
    id: 'carte', force: .3, p: 'carte', nom: 'Ma première carte', court: 'première carte', l: 'Clignotants, niveau de batterie, régulation 5 V. Dessinée sous KiCad, insolée, gravée, percée, soudée. Votre robot en porte une.', voix: 'n-carte', zone: [-31, 2, 10, 8], m: 7.5, cadre: [[-36.4, -2.6, 0, -25.6, 6.6, 1.4]], vue: [[-37, -16, 8.4], [-31, 1.4, .8], 34], leds: [],
    panneau(h) { h.choix('clignotants', [[-1, 'gauche'], [1, 'droite'], [2, 'détresse'], [0, 'éteints']], cl.m, v => { cl.m = v; c.cligno(v); }); h.curseur('batterie', 0, 100, 1, cl.bat, v => { cl.bat = v; }, v => nb(v) + ' %'); },
    demo: async v => { for (const m of [-1, 1, 2]) { if (!v()) return; cl.m = m; c.cligno(m); await temps.attendre(1.9); } },
    allume() { if (!cl.m) cl.m = 2; },
    maj() { const b = Math.floor(temps.t * 2.9) % 2, g = cl.m === -1 || cl.m === 2, d = cl.m === 1 || cl.m === 2; if (!this.on) return; if (b !== cl.b) { cl.b = b; if (cl.m && c.pres('carte') > .55) son.clic(); } e.led('carte_0', g && b ? .5 : .04); e.led('carte_1', d && b ? .5 : .04); for (let i = 0; i < 4; i++) e.led('carte_bat' + i, cl.bat > i * 25 ? .4 : .02); }
  });

  const JP = [[8.15, 1.35], [13.68, -.03], [8.77, -1.54], [11.68, -2.26]], jr = { app: [0, 0, 0, 0], et: 'libre', k: -1, t: 0, res: [], sous: [0, 0, 0, 0] };
  const presser = k => {
    if (jr.app[k] > .55) return; jr.app[k] = 1; const M = L.par.jrc;
    if (jr.et === 'vert') { const ms = Math.round((performance.now() - jr.t0)); if (k === jr.k) { jr.res.push(ms); son.buzzer(880, .16); jr.et = 'bilan'; jr.t = 1.1; const m = Math.min(...jr.res); M.dire(`${ms} ms. ${jr.res.length < 5 ? 'Encore ' + (5 - jr.res.length) + '.' : 'Meilleur temps : ' + m + ' ms.'}`); } else { son.buzzer(110, .35); M.dire('Mauvais bouton : la carte joue 110 Hz.'); } }
    else if (jr.et === 'attente') { son.buzzer(110, .35); jr.t = 1.4; M.dire('Trop tôt.'); } else son.buzzer(880, .09);
  };
  const manche = () => { jr.res = []; jr.et = 'attente'; jr.t = 1.4 + Math.random() * 1.6; jr.k = -1; L.par.jrc.dire('Attendez la LED…'); };
  lieu({
    id: 'jrc', force: .22, p: 'jrc', nom: 'Le Module Joueur JRC', court: 'carte JRC', l: 'Une carte de 80 × 80 mm conçue en équipe. Elle chronomètre vos réflexes à la milliseconde.', voix: 'n-jrc', zone: [11, 1, 9, 9], m: 7, cadre: [[6.4, -4, 0, 15.6, 5.8, 1.4]], vue: [[14, -15, 10.5], [10.8, -.2, .6], 34], libre: true,
    panneau(h) { h.bouton('Lancer cinq manches', manche, { feu: 1 }); h.couleurs([['violet', '#9a4dff'], ['vert', '#36e07a'], ['jaune', '#ffd23a'], ['bleu', '#5b86ff']], presser); this.msg = h.texte('Quand une LED s’allume, appuyez sur la même couleur (ou touches 1 à 4).'); },
    prises: Object.fromEntries([0, 1, 2, 3].map(k => ['jrc_bouton' + k, { dit: ['violet', 'vert', 'jaune', 'bleu'][k], tient(on) { on && presser(k); } }])),
    chiffre: (k, on) => { on && k < 4 && presser(k); }, dire(t) { if (this.msg) this.msg.textContent = t; }, sortie() { jr.et = 'libre'; },
    demo: async v => { for (const k of [0, 1, 3, 2]) { if (!v()) return; presser(k); await temps.attendre(.55); } },
    maj(dt) {
      if (jr.et !== 'libre' && jr.et !== 'vert') { jr.t -= dt; if (jr.t <= 0) { if (jr.et === 'attente') { jr.k = Math.random() * 4 | 0; jr.et = 'vert'; jr.t0 = performance.now(); } else if (jr.res.length < 5) { jr.et = 'attente'; jr.t = .9 + Math.random() * 1.8; } else jr.et = 'libre'; } }
      for (let k = 0; k < 4; k++) { const d = Math.hypot(rob.x - JP[k][0], rob.y - JP[k][1]), sur = d < 2.75 && Math.abs(rob.v) > .4; if (sur && !jr.sous[k] && this.on) presser(k); jr.sous[k] = d < 3; jr.app[k] = Math.max(d < 2.6 ? .5 : 0, jr.app[k] - dt * 4.5); e.bouge('jrc_bouton' + k, 0, 0, -.3 * doux(jr.app[k] * 1.6)); if (this.on) e.led('jrc_' + k, jr.et === 'vert' ? (k === jr.k ? 1 : .02) : jr.et === 'attente' ? .02 : Math.max(.10, jr.app[k])); }
    }
  });

  lieu({ id: 'cv', force: .16, nom: 'Mon CV', court: 'cv', l: 'Une page, à votre échelle.', voix: 'n-cv', zone: [34, 7, 21, 29.7], m: 5.5, cadre: [[23, -8.5, 0, 45, 22, 0]], vue: [[29.5, -24, 23], [34, 5.5, 0], 40], ouv: .22, libre: true, panneau(h) { h.bouton('Ouvrir le CV', () => c.ouvrir('cv.html'), { feu: 1 }); h.bouton('Voir la section', () => c.lire('#cv')); } });

  const fp = { hz: 120, t: 0 };
  lieu({
    id: 'fpga', p: 'fpga', nom: 'Circuit logique sur FPGA', court: 'FPGA', l: 'Un afficheur multiplexé décrit en VHDL : les chiffres s’allument un par un, assez vite pour paraître fixes.', voix: 'n-fpga', zone: [62, 25, 13, 12], m: 6, cadre: [[55, 18, 0, 69.5, 31.5, 3]], vue: [[56.4, 7, 8.4], [62.4, 29.4, 2.1], 40], ecrans: ['seg0', 'seg1', 'seg2', 'seg3'], seuls: true,
    panneau(h) { h.curseur('balayage des chiffres', 2, 120, 1, fp.hz, v => { fp.hz = v; }, v => nb(v) + ' Hz'); h.bouton('Remettre à zéro', () => { S.fpga.n = 0; son.clic(); }); },
    prises: Object.fromEntries([0, 1, 2, 3].map(k => ['ecran_seg' + k, { dit: 'remettre à zéro', clic() { S.fpga.n = 0; son.clic(); } }])),
    demo: async v => { await temps.attendre(3); if (!v()) return; fp.hz = 4; await temps.attendre(3); fp.hz = 120; },
    maj(dt) { if (!this.on) return; S.fpga.n = (S.fpga.n + dt * 60) % 10000; fp.t += dt * fp.hz; const k = Math.floor(fp.t) % 4; for (let i = 0; i < 4; i++) { const s = E['seg' + i], on = fp.hz > 50 ? 1 : i === k ? 1 : 0; s.on = c.pres('fpga') > .02 ? 1 : 0; s.force = vers(s.force, on * 2.1, fp.hz > 50 ? 8 : 26, dt); if (s.vu > .98) s.mat.uniforms.uForce.value = s.force; } }
  });

  const C4 = [['Concevoir', 'De l’étude du besoin à la production : schématique, routage de PCB, programmation bas niveau.', [77.6, 20.4]], ['Vérifier', 'Mesurer, caractériser et valider, instruments en main, puis certifier la conformité.', [90.4, 20.4]], ['Maintenir', 'Diagnostic, rétro-ingénierie, dépannage et amélioration continue.', [77.6, 7.6]], ['Implanter', 'Programmer la cible, faire dialoguer la carte et le PC, valider face au cahier des charges.', [90.4, 7.6]]], pu = { k: -1 };
  lieu({
    id: 'puces', nom: 'Quatre compétences', court: 'compétences', l: 'Quatre puces au centre de la carte, et les projets qui les prouvent.', voix: 'n-puces', zone: [84, 14, 13, 13], m: 4, cadre: [[73.5, 3.5, 0, 94.5, 24.5, 1.4]], vue: [[72, -5.5, 13], [84.6, 14.4, 0], 42], ouv: .4, leds: [['c1', .35], ['c2', .35], ['c3', .35], ['c4', .35]],
    panneau(h) { h.choix('compétence', C4.map((x, i) => [i, x[0].toLowerCase()]), pu.k, v => { pu.k = v; son.clic(); this.msg.textContent = C4[v][1]; const [x, y] = C4[v][2]; c.vue([x - 5.4, y - 14.5, 9], [x + .6, y - .2, 1], 36, 1.2); }); this.msg = h.texte(''); h.bouton('Voir les projets associés', () => c.lire('#competences')); }, sortie() { pu.k = -1; },
    entree() { pu.dit = 0; ['Concevoir', 'Vérifier', 'Maintenir', 'Implanter'].forEach((m, i) => c.auMot('n-puces', m, () => { pu.dit = i + 1; son.relais(); })); },
    maj() { const m = son.mot('n-puces'); if (this.on) for (let i = 0; i < 4; i++) e.led('c' + (i + 1), m >= 0 ? (i < pu.dit ? 1 : .06) : pu.k === i ? .95 : pu.k < 0 ? .3 + .25 * Math.max(0, Math.sin(temps.t * 1.6 - i * 1.2)) : .12); }
  });

  const TX = [91.6, 94.3, 97, 99.7, 102.4, 105.1, 107.8, 110.5], st = { app: new Array(8).fill(0), main: -1, forme: 'square', n: -1 };
  lieu({
    id: 'stm32', p: 'stm32', nom: 'Le son sur STM32', court: 'son STM32', l: 'Échantillonnage à 44,1 kHz, volume, écho, et huit notes de do à do. Roulez sur les touches.', voix: 'n-stm32', zone: [101, -5, 22, 9], m: 4.5, cadre: [[90, -7, 0, 112, 3, 1.4], 'ecran_oled'], vue: [[101, -27, 12.5], [101, -3, .4], 40], pres2: .96, libre: true, ecrans: ['oled'],
    panneau(h) { h.touches(NOTES, (i, on) => { st.main = on ? i : -1; }); h.choix('forme d’onde', [['square', 'carré'], ['sawtooth', 'dents de scie']], st.forme, v => { st.forme = v; const b = son.boucles.stm32; if (b) b.o.type = v; }); },
    chiffre(i, on) { st.main = on ? i : -1; }, prises: Object.fromEntries(NOTES.map((n, i) => ['touche' + i, { dit: n, tient(on) { st.main = on ? i : -1; } }])),
    demo: async v => { for (const i of [0, 2, 4, 7, 4, 2, 0]) { if (!v()) break; st.main = i; await temps.attendre(.32); } st.main = -1; },
    maj(dt) {
      let n = st.main; if (rob.y > -6 && rob.y < -2.9 && rob.x > 90.2 && rob.x < 111.9 && (n < 0 || Math.abs(rob.v) > 1)) { let b = 9; TX.forEach((x, i) => { const d = Math.abs(rob.x - x); if (d < b) { b = d; n = i; } }); }
      if (n !== st.n) { st.n = n; } S.stm32.note = this.on ? n : -1; S.stm32.a = 1; for (let i = 0; i < 8; i++) { st.app[i] = vers(st.app[i], n === i ? 1 : 0, n === i ? 40 : 14, dt); e.bouge('touche' + i, 0, 0, -.27 * st.app[i]); if (this.on) e.led('touche' + i, .10 + .9 * st.app[i]); }
      son.boucle('stm32', this.on && n >= 0 ? .055 : 0, HZ[Math.max(0, n)], st.forme, 1700);
    }
  });

  lieu({ id: 'sql', p: 'sql', nom: 'La base Northwind', court: 'base SQL', l: '77 produits, 8 catégories. Administrer la base, écrire les vues, puis les interroger depuis Python.', voix: 'n-sql', zone: [76, 55, 34, 22], m: 7, cadre: [[58.5, 44, 0, 93.5, 68, 22]], vue: [[70, 27, 12.5], [76, 62, 11.4], 42], ouv: .3, ecrans: ['sql'], leds: [['sql', .5]], teinte: '#d8f0ea', panneau(h) { h.bouton('Relancer la requête', () => { S.sql.t = 0; son.clic(); }, { feu: 1 }); }, allume() { S.sql.t = -.6; }, prises: { ecran_sql: { dit: 'relancer la requête', clic() { S.sql.t = 0; son.clic(); } } } });

  const vn = { a: 0 }, balai = () => { S.vna.t = 0; vn.a += 2.2; son.clic(); };
  lieu({
    id: 'vna', p: 'vna', nom: 'La datasheet d’un inconnu', court: 'datasheet RF', l: 'Un composant sans étiquette, mesuré au VNA de 300 kHz à 1,3 GHz. C’était un diviseur de Wilkinson : S21 = −3,56 dB.', voix: 'n-vna', zone: [112, 53, 24, 16], m: 9, cadre: [[100, 44.5, 0, 124, 58, 9.6]], vue: [[105, 22, 21], [111.5, 50, 6], 38], ecrans: ['vna'], leds: [['vna', .4]],
    panneau(h) { h.bouton('Relancer le balayage', balai, { feu: 1 }); }, allume() { S.vna.t = 0; }, prises: { bouton_vna: { dit: 'relancer le balayage', clic: balai }, ecran_vna: { dit: 'relancer le balayage', clic: balai } },
    maj(dt) { vn.b = vers(vn.b || 0, vn.a, 7, dt); e.bouge('bouton_vna', 0, 0, 0, 0, 0, -vn.b); }
  });

  const PAS = [['Football', 'Sport d’équipe, discipline et endurance.'], ['Cinéma', 'Récits immersifs. Fan de Spider-Verse et de l’univers Marvel.'], ['Lecture', 'Essais contemporains et science-fiction.'], ['Manga', 'La dimension épique et stratégique des œuvres shōnen.']], pa = { a: 0 };
  const chaine = v => { S.passions.chaine = v; S.passions.neige = .34; pa.a = v * 1.2; son.clic(); son.bruit(.3, 4200, .4, .10); const M = L.par.passions; if (M.msg) M.msg.textContent = PAS[v][1]; if (M.c0) M.c0.pose(v); }, zappe = d => chaine((S.passions.chaine + d + 4) % 4);
  lieu({
    id: 'passions', nom: 'Quand le fer refroidit', court: 'passions', l: 'Quatre chaînes sur la télé, en haut de la pile de livres.', voix: 'n-passions', zone: [137, 45, 17, 25], m: 1, haut: true, force: .3, cadre: [[130, 37.5, 10, 145, 55, 21.5]], vue: [[128.5, 25.5, 19.4], [137.2, 48, 15], 42], ecrans: ['tele'],
    panneau(h) { this.c0 = h.choix('chaîne', PAS.map((x, i) => [i, x[0].toLowerCase()]), S.passions.chaine, chaine); this.msg = h.texte(PAS[S.passions.chaine][1]); h.bouton('Voir le chapitre', () => c.lire('#passions')); },
    demo: async v => { for (const k of [0, 1, 2, 3]) { if (!v()) return; chaine(k); await temps.attendre(1.7); } }, allume() { S.passions.neige = .8; }, prises: { ecran_tele: { dit: 'changer de chaîne', clic: () => zappe(1) }, tele_bouton0: tourneur('chaîne', d => zappe(d)) },
    maj(dt) { pa.b = vers(pa.b || 0, pa.a, 10, dt); e.bouge('tele_bouton0', 0, 0, 0, 0, 0, -pa.b); }
  });

  lieu({ id: 'cop1', nom: 'COP1, depuis décembre 2025', court: 'bénévolat', l: 'Installer les stands, préparer les cagettes, accueillir les étudiants : des distributions gratuites, par et pour les étudiants.', voix: 'n-cop1', zone: [134, -10, 26, 20], m: 7, cadre: [[121, -20.5, 0, 147, 0, 12]], vue: [[129, -46, 18], [134, -11, 5.4], 40], leds: [['cop1', .6]], panneau(h) { h.bouton('Voir en images', () => c.lire('#engagement'), { feu: 1 }); } });

  /* ---------- la mesure, le vol, l'adieu ---------- */
  const GA = [64.6, -24.7, 2], GB = [99.6, -15.7, 2], ge = { t: 0, n: 0 }, ecartAB = Math.hypot(GA[0] - GB[0], GA[1] - GB[1]);
  lieu({
    id: 'geo', p: 'geo', nom: 'Mesurer la distance', court: 'géolocalisation', l: 'Deux cartes STM32 se répondent, client et serveur. Le mètre ruban vérifie.', voix: 'n-geo', zone: [84, -21, 46, 9], m: 5.5, pres2: .78, cadre: [[61.5, -27, 0, 106.5, -14, 2.4]], vue: [[80, 8, 15], [83, -20.6, .6], 50], ouv: .3, leds: [['geo_0', .5], ['geo_1', .5]], teinte: '#d5e6ff',
    panneau(h) { this.msg = h.texte(''); },
    maj(dt) { if (!this.on) return; ge.t += dt * .9; const u = ge.t % 2, k = doux(u < 1 ? u : 2 - u), P = i => GA[i] + (GB[i] - GA[i]) * k; c.pt(4, P(0), P(1), 2.4 + Math.sin(k * Math.PI) * 2.2, .26, [.35, .6, 1.6]); e.led('geo_0', k < .06 ? 1 : .25); e.led('geo_1', k > .94 ? 1 : .25); ge.n -= dt; if (ge.n < 0 && this.msg) { ge.n = .2; const d = Math.hypot(rob.x - GA[0], rob.y - GA[1]), f = Math.hypot(rob.x - GB[0], rob.y - GB[1]); this.msg.textContent = `De carte à carte : ${nb(ecartAB, 1)} cm. Votre robot est à ${nb(d, 1)} cm de l’une, ${nb(f, 1)} cm de l’autre.`; } }
  });

  const dr = { z: 0, but: 0, phi: 0, phiB: 0, x: 0, h: 0, w: 0, t: -1, att: 0 };
  const voler = async on => { son.clic(); await temps.attendre(.7); dr.but = on ? 1 : 0; await temps.attendre(1.6); }, pencher = async () => { if (dr.but < 1) await voler(1); dr.t = 0; son.clic(); await temps.attendre(.7); dr.phiB = .24; await temps.attendre(1.1); dr.phiB = -.2; await temps.attendre(1); dr.phiB = 0; };
  lieu({
    id: 'drone', p: 'drone', nom: 'Le drone et son modèle', court: 'drone', l: 'Entre l’ordre et le mouvement, 0,7 s de retard pur, mesuré sur un vrai Parrot. Le correcteur doit faire avec.', voix: 'n-drone', zone: [62, -48, 24, 24], m: 6, cadre: [[50, -60, 0, 74, -36, 14]], vue: [[79, -17, 13], [62, -48, 8.4], 44], ouv: .35, leds: [['drone', .4], ['drone_pad', .2]],
    panneau(h) { h.bouton('Ordre de roulis', () => c.jouer(pencher), { feu: 1 }); h.bouton('Décoller ou se poser', () => c.jouer(() => voler(dr.but ? 0 : 1))); this.msg = h.texte('Ordre envoyé : 0,00 s'); },
    allume() { temps.apres(.8, () => voler(1)); }, prises: { drone_corps: { dit: 'ordre de roulis', clic() { c.jouer(pencher); } } },
    demo: async v => { await temps.attendre(3.6); if (v()) await pencher(); },
    maj(dt) {
      dr.w = vers(dr.w, dr.but || dr.z > .02 ? 1 : 0, 2.2, dt); dr.z = vers(dr.z, dr.but, dr.but ? 1.5 : 1.1, dt); dr.phi = vers(dr.phi, dr.phiB, 2.2, dt); dr.x += (dr.phi * 26 - dr.x * 1.1) * dt; dr.h += dr.w * dt * 38; if (dr.t >= 0) { dr.t += dt; if (this.msg) this.msg.textContent = dr.t < .7 ? `Ordre envoyé : ${nb(dr.t, 2)} s, rien ne bouge` : 'Le drone répond après 0,70 s'; if (dr.t > 4) dr.t = -1; }
      const q = dr.z * (1 + .02 * Math.sin(temps.t * 2.3)), v = dr.z * .012; e.bouge('drone_corps', -dr.x, 0, (q - 1) * 9.25, v * Math.sin(temps.t * 1.7), dr.phi + v * Math.sin(temps.t * 2.1), 0); for (let i = 0; i < 4; i++) e.bouge('drone_helice' + i, 0, 0, 0, 0, 0, dr.h * (i === 0 || i === 3 ? 1 : -1)); if (this.on) for (let i = 0; i < 12; i++) e.led('drone_pad', .12 + .6 * Math.max(0, Math.cos(temps.t * 2.4 - i * TAU / 12)) ** 6, i); son.boucle('drone', c.pres('drone') * dr.w * .03, 118 + dr.w * 60 + dr.z * 16 + dr.phi * 30, 'sawtooth', 900);
    }
  });

  const bc = { t: -1 }; const balayer = async () => { bc.t = 0; await temps.attendre(5.4); };
  lieu({
    id: 'banc', p: 'banc', nom: 'Le banc de mesure', court: 'banc de mesure', l: 'Vingt points de 0 à 1 V, relevés par un script Python sur deux appareils de marques différentes. La diode conduit dès 0,6 V.', voix: 'n-banc', zone: [98, -48, 28, 20], m: 7, cadre: [[85, -56, 0, 111, -37, 5], 'ecran_banc_gbf', 'ecran_banc_dmm'], pres2: .98, vue: [[101, -12, 19], [98, -48, 5], 42], ecrans: ['banc_gbf', 'banc_dmm'],
    panneau(h) { h.bouton('Relancer la mesure', () => c.jouer(balayer), { feu: 1 }); }, allume() { temps.apres(1.1, balayer); }, prises: { bouton_banc_gbf: { dit: 'relancer la mesure', clic() { c.jouer(balayer); } }, ecran_banc_gbf: { dit: 'relancer la mesure', clic() { c.jouer(balayer); } } },
    maj(dt) { if (bc.t >= 0) { const a = S.banc.n; bc.t += dt; S.banc.n = Math.min(20, Math.floor(bc.t / .24)); S.banc.u = S.banc.n / 20; if (a !== S.banc.n && c.pres('banc') > .5) son.clic(); if (bc.t > 6.5) bc.t = -1; } const i = Math.max(0, (S.banc.u - .55) / .45); if (this.on) e.led('banc', .02 + i * i * .98); e.bouge('bouton_banc_gbf', 0, 0, 0, 0, 0, -S.banc.u * 5); }
  });

  const ba = { P: null, t: 0, app: 0 }; const signal = async () => { const m = son.morse('-.- -', .13, 540); ba.P = m.P; ba.t = 0; ba.app = 1; await temps.attendre(m.d + .4); };
  lieu({
    id: 'contact', nom: 'M’envoyer un signal', court: 'contact', l: 'Une question sur un projet en électronique, en énergie ou en automatisme ? La balise émet, je réponds.', voix: 'n-contact', zone: [138, -50, 16, 16], m: 8, cadre: [[131, -57, 0, 146, -43, 33]], vue: [[122, -86, 14], [138.5, -50, 15], 46], ouv: .3, teinte: '#ffc9b4',
    panneau(h) { h.lien('Écrire un email', 'mailto:thiawkouthieye@gmail.com', { feu: 1 }); h.lien('LinkedIn', 'https://www.linkedin.com/in/kouthieye-thiaw', { neuf: 1 }); h.bouton('Faire émettre la balise', () => c.jouer(signal)); h.bouton('Lever le jour', () => c.jour()); h.texte('thiawkouthieye@gmail.com'); },
    demo: async v => { await temps.attendre(1.2); if (v()) await signal(); }, prises: { balise_bouton: { dit: 'émettre', clic() { c.jouer(signal); } } },
    maj(dt) { ba.app = Math.max(0, ba.app - dt * 2.5); e.bouge('balise_bouton', 0, 0, -.35 * doux(ba.app)); let v = .10 + .28 * Math.max(0, Math.sin(temps.t * 1.4)) ** 8; if (ba.P) { ba.t += dt; v = ba.P.some(([t, d]) => ba.t >= t && ba.t < t + d) ? 1 : .03; if (ba.t > ba.P[ba.P.length - 1][0] + .8) ba.P = null; } if (touchee > 0) v = Math.max(v, .5 + .5 * Math.sin(temps.t * 9)); e.led('balise', v); }
  });

  L.par = Object.fromEntries(L.map(x => [x.id, x])); L.signaux = SIGNALS; return L;
}
