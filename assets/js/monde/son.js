/* Le son. Un narrateur, toujours sous-titré ; des bruits de labo synthétisés ; une boucle de dix-neuf pas
   où chaque projet rallumé ajoute sa note ; et la musique de fin, dont l'horloge mène le générique. */
const VOIX = new URL('../../monde/voix/', import.meta.url).href;
const R = Math.random, hz = n => 440 * 2 ** ((n - 69) / 12);
// ré majeur pentatonique : n'importe quel sous-ensemble sonne juste
const MELODIE = [62, 69, 66, 71, 69, 64, 66, 74, 71, 69, 66, 69, 76, 74, 71, 78, 76, 69, 74];
const ACCORDS = [[38, 57, 61, 64, 66], [35, 54, 57, 61, 62], [43, 55, 59, 62, 66], [45, 52, 57, 59, 64]];

/* un filtre qui glisse n'a pas besoin d'être recalculé à chaque échantillon */
const lent = (...P) => P.forEach(p => { try { p.automationRate = 'k-rate'; } catch (e) { /* navigateur plus ancien */ } });

export class Son {
  constructor(muet) { this.muetv = !!muet; this.enPause = false; this.reprises = []; this.file = []; this.cour = null; this.cache = {}; this.txt = {}; this.sur = () => {}; this.surNote = () => {}; this.notes = new Array(19).fill(false); this.pasN = 0; this.finV = .95; this.boucles = {}; this.pret = fetch(VOIX + 'voix.json').then(r => r.json()).then(j => { this.txt = j; }).catch(() => {}); }
  get parle() { return !!this.cour; }
  get occupe() { return !!(this.cour || this.att || this.file.length); }
  reveiller() {
    if (this.muetv) return; if (this.a) { this.relancer(); return; } try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* Safari seulement */ }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const a = this.a = new C({ latencyHint: 'balanced' });
    const g = v => { const n = a.createGain(); n.gain.value = v; return n; }; this.m = g(this.muetv ? 0 : 1); const cp = a.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 3; this.m.connect(cp).connect(a.destination);
    this.gV = g(1.15); this.an = a.createAnalyser(); this.an.fftSize = 1024; this.gV.connect(this.an); this.gV.connect(this.m); this.gF = g(.8); this.gF.connect(this.m); this.gA = g(0); this.gA.connect(this.m); this.gA.gain.setTargetAtTime(1, a.currentTime, 2.5); this.gN = g(1); this.gN.connect(this.gA); this.gG = g(0); this.gG.connect(this.m); this.aM = a.createAnalyser(); this.aM.fftSize = 1024; this.gN.connect(this.aM); this.gG.connect(this.aM);
    // réverbération d'une petite pièce, puis d'une grande pour la musique
    const imp = (d, k) => { const n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate); for (let c = 0; c < 1; c++) { const x = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += (R() * 2 - 1 - l) * .42; x[i] = l * (1 - i / n) ** k; } } const v = a.createConvolver(); v.buffer = b; return v; };
    this.rev = imp(2.4, 2.2); const rg = g(.9); this.rev.connect(rg).connect(this.gN); const pr = imp(.5, 3); const pg = g(.35); this.gF.connect(pr); pr.connect(pg).connect(this.m); const vg = g(.16); this.gV.connect(pr); pr.connect(vg);
    const nb = a.createBuffer(1, a.sampleRate * 3, a.sampleRate), nx = nb.getChannelData(0); for (let i = 0; i < nx.length; i++) nx[i] = R() * 2 - 1; this.bruitB = nb;
    // l'air de la pièce et la ville au loin
    const air = (f, q, v, ty) => { const s = a.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = .5 + R() * .4; const b = a.createBiquadFilter(); b.type = ty; b.frequency.value = f; b.Q.value = q; const n = g(v); s.connect(b).connect(n).connect(this.gA); s.start(); return n; }; air(150, .4, .05, 'lowpass'); this.ville = air(420, .8, .007, 'bandpass');
    // moteur du robot
    const o1 = a.createOscillator(), o2 = a.createOscillator(), lp = a.createBiquadFilter(); o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lent(lp.frequency, lp.Q, o1.frequency, o2.frequency); lp.frequency.value = 500; this.gM = g(0); o1.connect(lp); o2.connect(lp); lp.connect(this.gM).connect(this.gF); o1.start(); o2.start(); this.mo = [o1, o2, lp];
    this.t0 = a.currentTime + 1.5; this.acc = 0; this.horloge = setInterval(() => this._joue(), 120);
  }
  /* un appel, un casque débranché, l'onglet quitté : Safari met le son « interrompu », pas « suspendu ». On le relance dans les deux cas, sauf si c'est nous qui l'avons arrêté */
  relancer() { const a = this.a; if (!a || this.muetv || this.enPause || a.state === 'running' || a.state === 'closed') return; const p = a.resume(); if (p) p.catch(() => {}); }
  /* Safari d'avant 14.1 ne rend pas de promesse */
  _decode(b) { return new Promise((ok, non) => { const p = this.a.decodeAudioData(b, ok, non); if (p) p.catch(non); }); }
  /* coupé, le moteur audio s'arrête pour de bon : il ne prend plus rien au processeur */
  muet(b) { this.muetv = b; if (!this.a) return; if (!b) this.relancer(); this.m.gain.setTargetAtTime(b ? 0 : 1, this.a.currentTime, .06); if (b) setTimeout(() => { if (this.muetv && this.a) this.a.suspend(); }, 350); }
  /* en pause, la voix s'arrête au milieu du mot et reprend là : l'horloge de la réplique est décalée d'autant */
  pause(b) {
    b = !!b; const c = this.cour; if (b !== this.enPause) { this.enPause = b; if (c && b) { c.arret = performance.now(); this._desarme(c); } else if (c && c.arret) { c.t0 += performance.now() - c.arret; c.arret = 0; this._arme(c); } if (!b) this.reprises.splice(0).forEach(r => r()); } if (!this.a) return; if (b || this.muetv) { const p = this.a.suspend(); if (p) p.catch(() => {}); } else this.relancer();
  }
  fermer() { clearInterval(this.horloge); this.taire(); this.a && this.a.close(); this.a = null; }

  /* ---------- la musique ---------- */
  _joue() {
    const a = this.a; if (!a || a.state !== 'running') return; const P = .46;
    while (this.t0 < a.currentTime + .3) {
      const i = this.pasN % 19, t = this.t0; if (this.pasN % 32 === 0) this._nappe(t, ACCORDS[(this.pasN / 32) % 4], 32 * P);
      if (this.notes[i]) { const n = MELODIE[i]; this._perle(t, hz(n), .05); if (this.plein) this._perle(t + P / 2, hz(n + 12), .014); const d = Math.max(0, (t - a.currentTime) * 1000); setTimeout(() => this.surNote(i), d); }
      this.t0 += P * (i % 2 ? .94 : 1.06); this.pasN++;
    }
  }
  _nappe(t, A, d) { const a = this.a, f = a.createBiquadFilter(), g = a.createGain(); lent(f.frequency, f.Q, g.gain); g.gain.value = 0; f.frequency.value = 260; f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(this.plein ? 1500 : 720, t + d * .5); f.frequency.linearRampToValueAtTime(260, t + d * 1.15); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(this.plein ? .05 : .034, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d * 1.2); f.connect(g); g.connect(this.gN); g.connect(this.rev); A.forEach((n, i) => [-4, 5].forEach(c => { const o = a.createOscillator(); o.type = i ? 'triangle' : 'sine'; o.frequency.value = hz(n); o.detune.value = c + R() * 3; const v = a.createGain(); v.gain.value = i ? .22 : .5; o.connect(v).connect(f); o.start(t); o.stop(t + d * 1.25); })); }
  _perle(t, f, v) { const a = this.a, o = a.createOscillator(), m = a.createOscillator(), mg = a.createGain(), g = a.createGain(); o.frequency.value = f; m.frequency.value = f * 3.01; mg.gain.setValueAtTime(f * .9, t); mg.gain.exponentialRampToValueAtTime(f * .01, t + .35); m.connect(mg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + 1.5); o.connect(g); g.connect(this.gN); g.connect(this.rev); o.start(t); m.start(t); o.stop(t + 1.6); m.stop(t + 1.6); }
  /* ---------- la musique de fin ---------- */
  /* décodée d'avance : le générique se cale dessus à la milliseconde, et peut sauter dedans */
  finCharge(url, v = .95) { this.finV = v; if (!this.a) return Promise.resolve(null); if (this.finU !== url) { this.finU = url; this.finB = null; } return this.finB ||= fetch(url).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => this._decode(b)).catch(() => { this.finB = null; return null; }); }
  async finA(t) {
    this.finVeut = t; const j = this.finJ = (this.finJ || 0) + 1, a = this.a; if (!a || this.muetv) return; const w = performance.now(), b = await Promise.race([this.finB, new Promise(r => setTimeout(r, 6000, null))]); if (!b || j !== this.finJ || this.finVeut === null) return; this._finCoupe(.12); t += (performance.now() - w) / 1000; if (t >= b.duration) return;
    const s = a.createBufferSource(), g = a.createGain(), q = a.currentTime + .03; s.buffer = b; s.connect(g).connect(this.gG); g.gain.setValueAtTime(t > .5 ? 0 : 1, q); g.gain.linearRampToValueAtTime(1, q + (t > .5 ? .12 : .01)); s.start(q, t); this.gG.gain.cancelScheduledValues(q); this.gG.gain.setTargetAtTime(this.finV * (this.cour ? .45 : 1), q, .05); this.gN.gain.setTargetAtTime(0, q, .6); this.finS = { s, g, q: q - t, d: b.duration }; s.onended = () => { if (this.finS && this.finS.s === s) this.finS = null; };
  }
  _finCoupe(d) { const f = this.finS; if (!f) return; this.finS = null; const t = this.a.currentTime; f.g.gain.cancelScheduledValues(t); f.g.gain.setTargetAtTime(0, t, d / 3); f.s.stop(t + d + .05); }
  finArret(d = 1.6) { this.finVeut = null; this.finJ = (this.finJ || 0) + 1; if (!this.a) return; this._finCoupe(d); this.gN.gain.setTargetAtTime(1, this.a.currentTime + d * .6, 1.2); }
  /* l'heure dans le morceau, ou rien s'il ne joue pas : le générique compte alors tout seul */
  heureFin() { const f = this.finS, a = this.a; return !f || !a || a.state !== 'running' || this.muetv ? null : Math.max(0, a.currentTime - f.q - (a.outputLatency || 0)); }
  get joue() { return !!this.a && this.a.state === 'running' && !this.muetv && (!!this.finS || this.notes.some(Boolean)); }
  ondeMusique(D) { if (!this.aM) return; this.buM ||= new Float32Array(this.aM.fftSize); this.aM.getFloatTimeDomainData(this.buM); for (let i = 0; i < D.length; i++) D[i] = this.buM[i * 2 % this.buM.length] * 2.4; }
  /* un projet rejoint la boucle */
  note(i, on = true) { this.notes[i] = on; if (on && this.a && !this.muetv) { const t = this.a.currentTime + .22; [0, .11, .22].forEach((d, k) => this._perle(t + d, hz(MELODIE[i] + [0, 7, 12][k]), .06)); } }

  /* ---------- bruits ---------- */
  bruit(d, f, q, v, ty = 'bandpass', quand = 0, f2) { const a = this.a; if (!a || this.muetv) return; const t = a.currentTime + quand, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.bruitB; b.type = ty; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(b).connect(g).connect(this.gF); s.start(t, R() * 2); s.stop(t + d + .02); }
  ton(f, d, v = .1, ty = 'sine', quand = 0, f2) { const a = this.a; if (!a || this.muetv) return; const t = a.currentTime + quand, o = a.createOscillator(), g = a.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.setValueAtTime(v, t + Math.max(.006, d - .02)); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(this.gF); o.start(t); o.stop(t + d + .02); }
  relais() { this.bruit(.03, 2600, 1.2, .5); this.bruit(.02, 900, 1, .4, 'bandpass', .012); }
  interrupteur() { this.bruit(.05, 1500, .8, .9); this.ton(95, .09, .3, 'sine', 0, 50); this.bruit(.03, 3200, 1.5, .35, 'bandpass', .05); }
  /* une page qu'on tourne, un mot qu'on frappe, une feuille qu'on ramasse */
  page() { this.bruit(.42, 900, .5, .5, 'bandpass', 0, 4200); this.bruit(.09, 160, .8, .7, 'lowpass', .3); }
  /* un chiffre s'écrit en lumière : un coup sourd et bref, presque un battement ; plus grave quand la phrase est grave */
  frappe(fort) { this.ton(fort ? 58 : 74, fort ? 1.1 : .5, fort ? .40 : .15, 'sine', 0, fort ? 31 : 44); this.bruit(fort ? .16 : .07, fort ? 170 : 260, .6, fort ? .7 : .22, 'lowpass'); if (!fort) this.ton(1480, .22, .012, 'sine', .02, 1520); }
  /* la caméra quitte la table : de l'air, de plus en plus aigu, puis rien */
  envol() { this.bruit(2.6, 190, .5, .13, 'bandpass', 0, 900); this.bruit(1.7, 1400, .4, .03, 'bandpass', .5, 3600); }
  feuille() { this.bruit(.16, 2600, .7, .3, 'bandpass', 0, 5200); this.bip(); }
  clic() { this.bruit(.018, 3400, 1.6, .22); }
  tension() { this.relais(); this.ton(58, 1.1, .10, 'sine', .03, 118); this.ton(116, .9, .035, 'triangle', .06, 236); this.bruit(.9, 300, .6, .05, 'bandpass', .02, 5200); }
  choc() { this.bruit(.07, 340, .9, .5); this.ton(130, .07, .16, 'sine', 0, 70); }
  contacteur() { this.bruit(.05, 700, .8, 1); this.ton(74, .12, .4, 'sine', 0, 42); this.bruit(.04, 2100, 1, .5, 'bandpass', .02); }
  buzzer(f, d) { this.ton(f, d, .05, 'square'); }
  bip(ok = 1) { this.ton(ok ? 1320 : 520, .07, .045, 'triangle'); this.ton(ok ? 1760 : 390, .09, .045, 'triangle', .09); }
  trame() { for (let i = 0; i < 26; i++) this.ton(R() > .5 ? 2200 : 1200, .03, .035, 'square', i * .034); }
  porte() { this.bruit(.5, 260, .7, .4, 'lowpass', .1); this.ton(60, .5, .12, 'sawtooth', .05, 46); this.relais(); }
  morse(s, u = .07, f = 620) { let t = 0; const P = []; for (const c of s) { if (c === ' ') { t += u * 4; continue; } const d = c === '-' ? 3 * u : u; this.ton(f, d, .09, 'sine', t); P.push([t, d]); t += d + u; } return { P, d: t }; }
  /* ronflement continu, nommé, avec hauteur et volume suivis */
  boucle(nom, v, f = 100, ty = 'sawtooth', fil = 600) { const a = this.a; if (!a || this.muetv) return; let b = this.boucles[nom]; if (!b) { if (v <= .0002) return; const o = a.createOscillator(), l = a.createBiquadFilter(), g = a.createGain(); o.type = ty; l.type = 'lowpass'; g.gain.value = 0; lent(l.frequency, l.Q, o.frequency); o.connect(l).connect(g).connect(this.gF); o.frequency.value = f; o.start(); b = this.boucles[nom] = { o, l, g }; } const t = a.currentTime; b.o.frequency.setTargetAtTime(f, t, .05); b.l.frequency.setTargetAtTime(fil, t, .08); b.g.gain.setTargetAtTime(v, t, .07); if (v <= .0002 && b.v <= .0002) { b.o.stop(t + .5); delete this.boucles[nom]; } b.v = v; }
  rouler(v, w) { if (!this.a || this.muetv) return; const t = this.a.currentTime, s = Math.min(1, (Math.abs(v) + Math.abs(w) * 2.4) / 20); this.mo[0].frequency.setTargetAtTime(52 + s * 150, t, .06); this.mo[1].frequency.setTargetAtTime(104.6 + s * 298, t, .06); this.mo[2].frequency.setTargetAtTime(260 + s * 900, t, .08); this.gM.gain.setTargetAtTime(s < .02 ? 0 : (.012 + s * .020) * (this.parle ? .45 : 1), t, .07); }

  /* ---------- les voix ---------- */
  /* sous le narrateur : la fondamentale et la quinte de l'accord en cours, très bas ; elles gonflent quand il parle et se retirent après lui */
  _lit(on) {
    const a = this.a; if (!a || (!on && !this.litN)) return; const t = a.currentTime, L = this.litN ||= (() => {
      const g = a.createGain(), f = a.createBiquadFilter(), v = a.createOscillator(), vg = a.createGain(); lent(f.frequency, f.Q, v.frequency); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 310; f.Q.value = .3; v.frequency.value = .11; vg.gain.value = 80; v.connect(vg).connect(f.frequency); v.start();
      const O = [[1, 'sine', .55], [1.004, 'triangle', .34], [1.498, 'triangle', .22], [2.003, 'sawtooth', .09], [2.994, 'sawtooth', .05]].map(([k, ty, q]) => { const o = a.createOscillator(), h = a.createGain(); lent(o.frequency); o.type = ty; h.gain.value = q; o.connect(h).connect(f); o.start(); return [o, k]; }); f.connect(g).connect(this.m); return { g, O }; })();
    if (on) { let n = ACCORDS[Math.floor(Math.max(0, this.pasN - 1) / 32) % 4][0]; if (n > 40) n -= 12; for (const [o, k] of L.O) o.frequency.setTargetAtTime(hz(n) * k, t, L.vu ? .6 : .001); L.vu = true; }
    L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(on && !this.nu && !this.finS ? .085 : 0, t, this.nu ? .1 : on ? .9 : 1.4);
  }
  /* un battement, un seul, dans ses longs silences */
  battement() { this.ton(54, 1.5, .25, 'sine', 0, 32); this.bruit(.12, 130, .7, .5, 'lowpass'); }
  prechauffe(...ids) { ids.forEach(i => i && this._charge(i)); }
  /* le silence de la pièce : on coupe l'air, la ville et la musique, il ne reste que la voix */
  souffle(v) { this.nu = !v; this._lit(!!v && !!this.cour); if (this.a) this.gA.gain.setTargetAtTime(v ? (this.cour ? .55 : 1) : 0, this.a.currentTime, v ? .7 : .12); }
  _charge(id) { if (!this.a || this.muetv) return Promise.resolve(null); return this.cache[id] ||= fetch(VOIX + id + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => this._decode(b)).catch(() => { delete this.cache[id]; return null; }); }
  /* met une réplique dans la file ; « tout de suite » coupe celle en cours */
  dire(id, { vite = false, seul = false } = {}) { if (vite) this.taire(); else if (seul && (this.cour || this.file.length)) return Promise.resolve(false); return new Promise(ok => { this.file.push({ id, ok }); this._suite(); }); }
  taire() { this._lit(false); this.file.splice(0).forEach(f => f.ok(false)); if (this.cour) { const c = this.cour; this.cour = null; this._desarme(c); if (c.g) { c.g.gain.setTargetAtTime(0, this.a.currentTime, .03); c.s.stop(this.a.currentTime + .15); this.gA.gain.setTargetAtTime(1, this.a.currentTime, .8); this.gG.gain.setTargetAtTime(this.finV, this.a.currentTime, .8); } this.sur(null); c.ok(false); } this.jeton = (this.jeton || 0) + 1; this.att = false; }
  async _suite() {
    if (this.cour || this.att || !this.file.length) return; this.att = true; const j = this.jeton = this.jeton || 0, f = this.file.shift(); await this.pret; const T = this.txt[f.id]; if (!T) { this.att = false; f.ok(false); return this._suite(); }
    const b = await Promise.race([this._charge(f.id), new Promise(r => setTimeout(r, 2500, null))]); if (this.enPause) await new Promise(r => this.reprises.push(r));
    if (b && this.a && this.a.state !== 'running') { this.relancer(); await Promise.race([new Promise(r => { this.a.onstatechange = r; }), new Promise(r => setTimeout(r, 600))]); } if (j !== this.jeton) { f.ok(false); return; } this.att = false;
    const c = this.cour = { ...f, v: T.v, T, t0: performance.now(), d: (b ? b.duration : T.d) }; if (b && this.a.state === 'running') { c.s = this.a.createBufferSource(); c.s.buffer = b; c.g = this.a.createGain(); c.s.connect(c.g).connect(this.gV); c.s.start(); this.gA.gain.setTargetAtTime(this.nu ? 0 : .55, this.a.currentTime, .25); this.gG.gain.setTargetAtTime(this.finV * .45, this.a.currentTime, .25); this._lit(true); }
    this.sur(c); this._arme(c);
  }
  /* ce qui attend l'heure dite dans une réplique : ses battements, et sa fin */
  _desarme(c) { (c.H || []).forEach(clearTimeout); c.H = []; }
  _arme(c) {
    const t = performance.now() - c.t0; c.H = c.s ? (c.T.b || []).filter(q => q * 1000 > t).map(q => setTimeout(() => { if (this.cour === c) this.battement(); }, q * 1000 - t)) : [];
    c.H.push(setTimeout(() => { if (this.cour !== c) return; this.cour = null; if (this.a) { this.gA.gain.setTargetAtTime(this.nu ? 0 : 1, this.a.currentTime, .8); this.gG.gain.setTargetAtTime(this.finV, this.a.currentTime, .8); } this.sur(null); if (!this.file.length) this._lit(false); c.ok(true); setTimeout(() => this._suite(), 260); }, Math.max(0, c.d * 1000 + 180 - t)));
  }
  /* combien de mots d'une réplique sont dits ; −1 si ce n'est pas elle qu'on entend */
  mot(id) { const c = this.cour; if (!c || c.id !== id) return -1; const t = (performance.now() - c.t0) / 1000; return (c.T.m || []).filter(x => x <= t + .05).length; }
  /* forme d'onde du moment ; sans son, une onde calée sur les mots */
  onde(D) { if (this.an && this.cour && this.cour.s && !this.muetv) { this.buf ||= new Float32Array(this.an.fftSize); this.an.getFloatTimeDomainData(this.buf); for (let i = 0; i < D.length; i++) D[i] = this.buf[i * 2 % this.buf.length] * 1.5; } else if (this.cour) { const t = (performance.now() - this.cour.t0) / 1000, m = this.cour.T.m || [], k = m.filter(x => x <= t).length, e = k ? Math.max(0, 1 - (t - m[k - 1]) * 2.6) : 0; for (let i = 0; i < D.length; i++) D[i] = e * .34 * Math.sin(i * .19 + t * 40) * Math.sin(i * .031 + t * 7); } }
}
