/* =========================================================
   Oscilloscope : le cerveau (sans 3D).
   Huit signaux, chacun raconte une facette du parcours. L'appareil se règle
   comme un vrai : calibre vertical, base de temps, seuil de déclenchement,
   autoset, run/stop. Un signal ne « parle » qu'une fois l'image lisible.
   L'écran est dessiné sur un canvas 2D, plaqué sur l'instrument 3D ou
   affiché tel quel quand la 3D n'est pas disponible.
   ========================================================= */
const TAU = Math.PI * 2, BONE = '252,251,248', EMBER = '#fd5321', GOLD = '#e2bd6d', AQUA = '#9fd3cb';
const MONO = '"Geist Mono", ui-monospace, monospace', SANS = 'Geist, system-ui, sans-serif';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const decade = (a, b) => { const o = []; for (let e = a; e <= b; e++) [1, 2, 5].forEach(m => o.push(+(m * 10 ** e).toPrecision(1))); return o; };
export const VDIV = decade(-2, 2).slice(2, 14);          // 50 mV … 100 V
export const TDIV = decade(-9, -1);                      // 1 ns … 500 ms
const eng = (v, u) => {
  const a = Math.abs(v), k = a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'k'] : a >= 1 || a === 0 ? [1, ''] : a >= 1e-3 ? [1e-3, 'm'] : a >= 1e-6 ? [1e-6, 'µ'] : [1e-9, 'n'];
  return `${+(v / k[0]).toPrecision(3)} ${k[1]}${u}`.replace('.', ',');
};
export const fmtV = i => eng(VDIV[i], 'V'), fmtT = i => eng(TDIV[i], 's');

/* ---------- les signaux ---------- */
const sq = (x, d = 0.5) => ((x % 1) + 1) % 1 < d ? 1 : 0;
const UART = 'DAKAR>ROUEN>BORDEAUX ', BAUD = 115200, CH = 10 / BAUD;
const uart = t => {
  const L = UART.length * CH, k = ((t % L) + L) % L, i = Math.floor(k / CH), b = Math.floor((k - i * CH) * BAUD), c = UART.charCodeAt(i);
  return 5 * (b === 0 ? 0 : b >= 9 ? 1 : (c >> (b - 1)) & 1);
};
const beat = x => { const p = ((x % 1) + 1) % 1, g = (m, s, a) => a * Math.exp(-(((p - m) / s) ** 2)); return g(0.2, 0.025, 0.12) + g(0.36, 0.008, -0.16) + g(0.385, 0.011, 1.15) + g(0.41, 0.01, -0.3) + g(0.62, 0.045, 0.28); };
const step = x => { const p = ((x % 1) + 1) % 1; if (p > 0.6) return 3.2 * Math.exp(-(p - 0.6) / 0.05); const k = p / 0.6; return 3.2 * (1 - Math.exp(-k * 9) * Math.cos(k * 16) * 1); };

export const SIGNALS = [
  { id: 'radio', name: 'radio', tag: 'porteuse', per: 1 / 144e6, set: [3, 1, 0], n: [1, 9],
    f: [t => 1.4 * Math.sin(TAU * 144e6 * t)],
    t: 'Radioamateur, à 144 MHz', d: 'Certificat d’opérateur équivalent HAREC, délivré par l’ANFR. À 144 MHz, j’ai aussi construit une antenne HB9CV pour chasser des balises cachées sur le campus.',
    go: ['#certifications', 'voir la licence'] },
  { id: 'stage', name: 'stage', tag: 'alimentation', dc: true, per: 1e-3, set: [6, 16, 0], n: [0, 1e9],
    f: [t => 18 + 0.05 * Math.sin(TAU * 1000 * t), t => -18 + 0.05 * Math.sin(TAU * 1000 * t + 1)], pp: [-18.05, 18.05],
    t: 'Deux rails propres : ±18 V', d: 'Dix semaines de stage chez Exail Quantum Systems, à Gradignan : sept alimentations bas bruit produites et validées pour les bancs de test des systèmes laser.',
    go: ['exail', 'ouvrir le stage', true] },
  { id: 'parcours', name: 'parcours', tag: 'trame série', per: UART.length * CH, set: [4, 16, 2.5], n: [0.35, 1.3],
    f: [uart], uart: true,
    t: 'Une trame qui voyage', d: 'Décodée à 115 200 bauds, elle donne mon trajet : bac à Dakar, première année de BUT GEII à Rouen, puis Bordeaux en électronique et systèmes embarqués.',
    go: ['#parcours', 'suivre le parcours'] },
  { id: 'embarque', name: 'embarqué', tag: 'sortie DAC', per: 1 / 440, set: [2, 17, 1.5], n: [1, 9],
    f: [t => 1 + sq(t * 440)],
    t: 'Un la, produit par un STM32', d: 'Ce carré à 440 Hz entre 1 et 2 V sort du DAC d’un STM32F4. Je programme en C, C++, VHDL et Python, sous interruptions et DMA quand le temps compte.',
    go: ['stm32', 'ouvrir le projet audio', true] },
  { id: 'energie', name: 'énergie', tag: 'triphasé', per: 0.02, set: [10, 20, 0], n: [1, 7],
    f: [0, 1, 2].map(k => t => 325 * Math.sin(TAU * (50 * t - k / 3))),
    t: 'Trois phases, 50 Hz', d: 'Machines synchrones et asynchrones, armoires et départs moteurs, redressement : le courant fort fait partie de ma formation autant que le signal.',
    go: ['#energie', 'voir l’univers énergie'] },
  { id: 'regulation', name: 'régulation', tag: 'réponse indicielle', per: 1, set: [4, 25, 1.75], n: [0.9, 5],
    f: [step, t => (((t % 1) + 1) % 1 < 0.6 ? 3.2 : 0)],
    t: 'La sortie rejoint la consigne', d: 'Correcteurs P et PI calculés sous Matlab, codés en C sur STM32 : l’erreur statique tombe à zéro, même quand on freine le moteur.',
    go: ['regul', 'ouvrir la régulation', true] },
  { id: 'langues', name: 'langues', tag: 'trois harmoniques', per: 1 / 110, set: [4, 19, 0], n: [1, 7],
    f: [t => 1.1 * Math.sin(TAU * 110 * t) + 0.8 * Math.sin(TAU * 220 * t + 0.6) + 0.5 * Math.sin(TAU * 330 * t + 1.4)],
    t: 'Trois langues dans une voix', d: 'Wolof, ma langue maternelle ; français, bilingue ; anglais, certifié CLES B1.',
    go: ['#profil', 'voir le profil'] },
  { id: 'horslabo', name: 'hors labo', tag: 'pouls', per: 60 / 72, set: [2, 25, 0.6], n: [1, 6],
    f: [t => beat(t * 1.2)],
    t: 'Ce qui bat en dehors du labo', d: 'Bénévole chez COP1 à Bordeaux depuis décembre 2025, et le football, le cinéma, la lecture et les mangas le reste du temps.',
    go: ['#engagement', 'sortir du labo'] }
];

/* ---------- l'appareil ---------- */
export class Scope {
  constructor() {
    this.src = 0; this.v = 3; this.h = 1; this.lvl = 0; this.run = true; this.seen = new Set();
    this.c = document.createElement('canvas'); this.c.width = 1000; this.c.height = 640; this.x = this.c.getContext('2d');
    this.subs = []; this.ok = false; this.okAt = 0; this.roll = 0; this.boot = 1; this.flash = 0;
    this.meas(); this.check();
  }
  get s() { return SIGNALS[this.src]; }
  on(fn) { this.subs.push(fn); return this; }
  emit(why) { this.meas(); this.check(why); this.subs.forEach(f => f(this, why)); }

  /** mesure le signal sur une période : crête à crête, instant de déclenchement */
  meas() {
    const s = this.s, N = 1200, P = s.per; let lo = 1e9, hi = -1e9;
    for (let i = 0; i < N; i++) { const y = s.f[0](i / N * P); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    this.lo = lo; this.hi = hi;
    [this.dlo, this.dhi] = s.pp || (s.id === 'regulation' ? [Math.min(0, lo), Math.max(hi, 3.2)] : [lo, hi]);
    // trame et échelon centrés sur l'écran, comme avec le bouton « position »
    this.off = s.uart || s.id === 'embarque' || s.id === 'regulation' || s.id === 'horslabo' ? (this.dlo + this.dhi) / 2 : 0;
    this.trig = s.dc || (this.lvl > lo && this.lvl < hi); this.t0 = 0;
    if (this.trig && !s.dc) for (let i = 0; i < N * 2; i++) { const a = (i / N - 0.5) * P, b = ((i + 1) / N - 0.5) * P; if (s.f[0](a) < this.lvl && s.f[0](b) >= this.lvl) { this.t0 = a; break; } }
    if (s.uart) this.t0 = 0;
  }
  check(why) {
    const s = this.s, vd = VDIV[this.v], n = 10 * TDIV[this.h] / s.per, pp = (this.dhi - this.dlo) / vd, pk = Math.max(this.dhi - this.off, this.off - this.dlo) / vd;
    let hint = '';
    if (pk > 4.02) hint = 'Le signal sort de l’écran : montez les V/div.';
    else if (pp < 1.15) hint = 'Le signal est écrasé : baissez les V/div.';
    else if (n > s.n[1]) hint = s.uart ? 'Trame trop serrée pour être décodée : baissez les s/div.' : 'Trop de périodes à la fois : baissez les s/div.';
    else if (n < s.n[0]) hint = 'On n’en voit qu’un bout : montez les s/div.';
    else if (!this.trig) hint = 'L’image défile : ramenez le seuil dans le signal.';
    this.hint = hint;
    const was = this.ok; this.ok = !hint;
    if (this.ok && !was) this.okAt = performance.now();
    if (this.ok) { if (!this.seen.has(s.id)) { this.seen.add(s.id); this.flash = 1; } }
  }
  source(i) { this.src = (i + SIGNALS.length) % SIGNALS.length; this.emit('src'); }
  vdiv(d) { const v = clamp(this.v + d, 0, VDIV.length - 1); if (v === this.v) return; this.v = v; this.emit('v'); }
  tdiv(d) { const h = clamp(this.h + d, 0, TDIV.length - 1); if (h === this.h) return; this.h = h; this.emit('h'); }
  /** le seuil avance par quart de division, comme sur l'appareil */
  level(d) { const q = VDIV[this.v] / 4, m = VDIV[this.v] * 4; this.lvl = clamp(Math.round((this.lvl + d * q) / q) * q, this.off - m, this.off + m); this.emit('l'); }
  autoset() { [this.v, this.h, this.lvl] = this.s.set; this.run = true; this.emit('auto'); }
  toggle() { this.run = !this.run; this.emit('run'); }

  /* ---------- écran ---------- */
  draw(now) {
    const x = this.x, W = 1000, H = 640, s = this.s, X0 = 22, Y0 = 54, GW = 956, GH = 512, vd = VDIV[this.v], td = TDIV[this.h];
    x.fillStyle = '#03191b'; x.fillRect(0, 0, W, H);
    // quadrillage 10 × 8
    x.lineWidth = 1; x.strokeStyle = `rgba(${BONE},.13)`; x.beginPath();
    for (let i = 0; i <= 10; i++) { const a = X0 + i * GW / 10; x.moveTo(a, Y0); x.lineTo(a, Y0 + GH); }
    for (let i = 0; i <= 8; i++) { const a = Y0 + i * GH / 8; x.moveTo(X0, a); x.lineTo(X0 + GW, a); }
    x.stroke();
    x.strokeStyle = `rgba(${BONE},.34)`; x.beginPath();
    for (let i = 0; i <= 50; i++) { const a = X0 + i * GW / 50; x.moveTo(a, Y0 + GH / 2 - 5); x.lineTo(a, Y0 + GH / 2 + 5); }
    for (let i = 0; i <= 40; i++) { const a = Y0 + i * GH / 40; x.moveTo(X0 + GW / 2 - 5, a); x.lineTo(X0 + GW / 2 + 5, a); }
    x.stroke();

    const yOf = v => Y0 + GH / 2 - (v - this.off) / vd * GH / 8;
    if (this.run) { this.phase = this.trig ? 0 : Math.random(); this.jit = (this.jit || 0) + 1; }
    const win = 10 * td, tA = this.t0 + (this.phase || 0) * s.per - (s.uart ? CH * 0.4 : s.dc ? 0 : win * (s.id === 'regulation' || s.id === 'horslabo' ? 0.12 : 0)), N = 478, dt = win / N;
    const alias = dt / s.per, sub = alias > 0.012 ? 14 : 3, tr = this.boot;
    x.save(); x.beginPath(); x.rect(X0, Y0, GW, GH); x.clip(); x.lineJoin = 'round';
    const cols = s.id === 'regulation' ? [EMBER, `rgba(${BONE},.5)`] : [EMBER, AQUA, GOLD];
    for (let c = s.f.length - 1; c >= 0; c--) {
      const f = s.f[c], pts = [];
      for (let i = 0; i <= N * tr; i++) {
        let lo = 1e9, hi = -1e9;
        for (let k = 0; k < sub; k++) { const t = tA + (i + (alias > 0.3 ? Math.random() : k / sub)) * dt, y = f(t); lo = Math.min(lo, y); hi = Math.max(hi, y); }
        const nz = this.run ? (Math.sin(i * 12.9 + this.jit * 7.7) * 0.5) * 0.9 : 0;
        pts.push([X0 + i / N * GW, clamp(yOf(hi), -900, 1500) + nz, clamp(yOf(lo), -900, 1500) + nz]);
      }
      const trace = () => { x.beginPath(); pts.forEach(([a, b, d], i) => { if (!i) x.moveTo(a, b); else if (d - b > 5) { const up = Math.abs(pts[i - 1][1] - b) < Math.abs(pts[i - 1][2] - d); x.lineTo(a, up ? b : d); x.lineTo(a, up ? d : b); } else x.lineTo(a, (b + d) / 2); }); x.stroke(); };
      x.strokeStyle = cols[c]; x.globalAlpha = 0.16; x.lineWidth = 12; trace(); x.globalAlpha = 1; x.lineWidth = 3.6; trace();
      if (tr < 1 && !c && pts.length) { const p = pts[pts.length - 1]; x.fillStyle = `rgb(${BONE})`; x.beginPath(); x.arc(p[0], (p[1] + p[2]) / 2, 8, 0, TAU); x.fill(); }
    }
    // décodage de la trame, octet par octet
    if (s.uart && this.ok) {
      x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = 0; i < UART.length; i++) {
        const a = X0 + (i * CH + this.t0 - tA) / win * GW, w = CH / win * GW; if (a > X0 + GW) break;
        x.fillStyle = `rgba(${BONE},.1)`; x.fillRect(a + 2, Y0 + GH - 86, w - 4, 52);
        x.fillStyle = `rgb(${BONE})`; x.font = `600 ${Math.min(34, w * 0.62)}px ${MONO}`; x.fillText(UART[i], a + w / 2, Y0 + GH - 59);
      }
    }
    x.restore();
    // seuil
    if (!s.dc) {
      const y = clamp(yOf(this.lvl), Y0, Y0 + GH); x.strokeStyle = `rgba(${BONE},.5)`; x.setLineDash([4, 9]); x.beginPath(); x.moveTo(X0, y); x.lineTo(X0 + GW, y); x.stroke(); x.setLineDash([]);
      x.fillStyle = `rgb(${BONE})`; x.beginPath(); x.moveTo(X0 + GW + 20, y - 11); x.lineTo(X0 + GW - 2, y); x.lineTo(X0 + GW + 20, y + 11); x.fill();
    }
    // bandeaux
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `600 23px ${SANS}`; x.fillStyle = `rgb(${BONE})`; x.fillText('(k)thiaw', X0, 28);
    x.font = `500 21px ${MONO}`; x.fillStyle = `rgba(${BONE},.62)`; x.fillText(`${s.name} · ${s.tag}`, X0 + 122, 29);
    const st = !this.run ? 'STOP' : this.trig ? 'TRIG’D' : 'AUTO'; x.textAlign = 'right';
    x.fillStyle = this.run && this.trig ? AQUA : EMBER; x.fillText(st, X0 + GW, 29);
    x.textAlign = 'left'; x.fillStyle = EMBER; x.font = `600 25px ${MONO}`; x.fillText(`CH1 ${fmtV(this.v)}`, X0, 604);
    x.fillStyle = `rgb(${BONE})`; x.fillText(fmtT(this.h), X0 + 212, 604);
    x.fillStyle = `rgba(${BONE},.62)`; x.fillText(`seuil ${eng(this.lvl, 'V')}`, X0 + 366, 604);
    x.textAlign = 'right'; const blink = !this.ok && Math.floor(now / 520) % 2;
    x.fillStyle = this.ok ? `rgb(${BONE})` : `rgba(${BONE},${blink ? 0.35 : 0.8})`;
    x.fillText(this.ok ? (s.dc ? '+18 V / −18 V' : s.uart ? '115200 bauds' : `f ${eng(1 / s.per, 'Hz')}`) : 'réglez-moi', X0 + GW, 604);
    if (this.flash > 0) { x.fillStyle = `rgba(253,83,33,${this.flash * 0.22})`; x.fillRect(0, 0, W, H); this.flash = Math.max(0, this.flash - 0.05); }
  }
}

/* ---------- pupitre HTML : mêmes réglages, au clavier, au doigt ou à la souris ---------- */
export function dock(root, sc) {
  const step = (k, l) => `<div class="dock__k"><span class="dock__l" id="dk-${k}">${l}</span><span class="dock__s" role="group" aria-labelledby="dk-${k}"><button type="button" data-k="${k}" data-d="-1" aria-label="${l} : diminuer">−</button><output data-o="${k}"></output><button type="button" data-k="${k}" data-d="1" aria-label="${l} : augmenter">+</button></span></div>`;
  root.innerHTML = `
    <div class="dock__src" role="radiogroup" aria-label="Signal branché sur la sonde">
      ${SIGNALS.map((s, i) => `<button type="button" role="radio" data-src="${i}" aria-checked="false">${s.name}</button>`).join('')}
    </div>
    <div class="dock__set">
      ${step('v', 'V/div')}${step('h', 's/div')}${step('l', 'seuil')}
      <button type="button" class="dock__b dock__b--auto" data-b="auto">autoset</button>
      <button type="button" class="dock__b" data-b="run" aria-pressed="false">stop</button>
    </div>
    <div class="dock__msg" aria-live="polite"><p class="dock__t"></p><p class="dock__d"></p><a class="dock__go" href="#"></a><span class="dock__n mono"></span></div>`;
  const $ = s => root.querySelector(s), src = [...root.querySelectorAll('[data-src]')], msg = $('.dock__msg');
  const act = (k, d) => (k === 'v' ? sc.vdiv(d) : k === 'h' ? sc.tdiv(d) : sc.level(d));
  // appui long : le réglage défile, comme un bouton qu'on tourne
  let hold = 0;
  const stop = () => { clearInterval(hold); clearTimeout(hold); hold = 0; };
  root.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    stop(); const k = b.dataset.k, d = +b.dataset.d;
    hold = setTimeout(() => { hold = setInterval(() => act(k, d), 85); b.dataset.held = '1'; }, 380);
  });
  addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  root.addEventListener('click', e => {
    const k = e.target.closest('[data-k]'); if (k) { if (k.dataset.held) { delete k.dataset.held; return; } return act(k.dataset.k, +k.dataset.d); }
    const s = e.target.closest('[data-src]'); if (s) return sc.source(+s.dataset.src);
    const b = e.target.closest('[data-b]'); if (b) return b.dataset.b === 'auto' ? sc.autoset() : sc.toggle();
  });
  root.addEventListener('keydown', e => {
    if (!e.target.matches('[data-src]')) return;
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); e.stopPropagation(); sc.source(sc.src + d); src[sc.src].focus();
  });
  let shown = '';
  const paint = (_, why) => {
    const s = sc.s;
    src.forEach((b, i) => { const on = i === sc.src; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; b.classList.toggle('is-seen', sc.seen.has(SIGNALS[i].id)); });
    $('[data-o="v"]').textContent = fmtV(sc.v); $('[data-o="h"]').textContent = fmtT(sc.h); $('[data-o="l"]').textContent = eng(sc.lvl, 'V');
    const r = $('[data-b="run"]'); r.textContent = sc.run ? 'stop' : 'run'; r.setAttribute('aria-pressed', !sc.run);
    const key = s.id + sc.ok + sc.hint; $('.dock__n').textContent = `${sc.seen.size} / ${SIGNALS.length} signaux lus`;
    if (key === shown) return; shown = key;
    msg.classList.toggle('is-ok', sc.ok);
    $('.dock__t').textContent = sc.ok ? s.t : `« ${s.name} » n’est pas encore lisible`;
    $('.dock__d').textContent = sc.ok ? s.d : `${sc.hint} Ou appuyez sur autoset.`;
    const a = $('.dock__go'); a.hidden = !sc.ok; a.textContent = s.go[1];
    if (s.go[2]) { a.href = '#projet-' + s.go[0]; a.dataset.open = s.go[0]; } else { a.href = s.go[0]; delete a.dataset.open; }
    if (why) { msg.classList.remove('is-in'); void msg.offsetWidth; msg.classList.add('is-in'); }
  };
  sc.on(paint); paint();
}
