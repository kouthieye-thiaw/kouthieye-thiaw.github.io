/* Ce que le récit écrit dans l'image : le nom d'une saison qui monte d'un signal puis se dissipe, et le chiffre qui compte, écrit en lumière
   au moment où le narrateur le dit. C'est aussi ici que chaque mot déclenche son souvenir (souvenirs.js) ou son geste (lieux.js).
   Rien ici n'est nécessaire pour comprendre : tout est dit et sous-titré. */
import { CASES } from './recit.js';

const el = (t, cl, txt) => { const n = document.createElement(t); if (cl) n.className = cl; if (txt !== undefined) n.textContent = txt; return n; };
const net = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

/* le signal de chaque saison : u de 0 à 1 sur la largeur, valeur entre −1 et 1 */
const S = Math.sin, SIGNAL = {
  depart: u => (u < .2 ? 0 : S((u - .2) * 14) * Math.min(1, (u - .2) * 2.2)),
  echantillons: u => { const q = Math.round(u * 46) / 46; return Math.round(S(q * 17) * 5) / 6; },
  echelon: u => (u < .16 ? -.8 : -.8 + 1.6 * (1 - Math.exp(-(u - .16) * 9)) + .05 * S(u * 160) * Math.exp(-(u - .16) * 4)),
  modulation: u => S(u * 210) * (.55 + .4 * S(u * 15)) * .95,
  pure: u => S(u * 62) * .8,
  trame: u => ('110100101110010110100111010010'[Math.min(29, u * 30 | 0)] === '1' ? .7 : -.7),
  coeur: u => { const q = (u * 4.2) % 1, b = (c, l, h) => h * Math.exp(-(((q - c) / l) ** 2)); return b(.24, .04, .18) - b(.38, .012, .2) + b(.42, .016, 1) - b(.46, .016, .42) + b(.64, .055, .28); }
};
/* un texte lettre par lettre : l'œil le lit en une fois, la lecture d'écran aussi */
const lettres = (n, t) => { n.setAttribute('aria-label', t); let i = 0; n.replaceChildren(...t.split(' ').flatMap((m, k) => { const g = el('span', 'm-mot'); g.setAttribute('aria-hidden', 'true'); g.append(...[...m].map(c => { const s = el('i', '', c); s.style.setProperty('--i', i++); return s; })); return k ? [' ', g] : [g]; })); return i; };

export class Planche {
  constructor(hote, calme) {
    this.calme = calme; this.ev = []; this.att = []; this.id = null; this.surSouvenir = this.surFrappe = this.surDire = () => {};
    const c = this.sa = el('section', 'm-saison'); c.hidden = true; this.sig = el('canvas', 'm-saison__s'); this.sig.setAttribute('aria-hidden', 'true'); this.sd = el('p', 'm-saison__d'); this.st = el('h2', 'm-saison__t'); c.append(this.sig, this.sd, this.st);
    this.fr = el('div', 'm-frappe'); this.fr.setAttribute('aria-hidden', 'true'); hote.append(c); (hote.querySelector('.m-bas') || hote).append(this.fr);      // sur un petit écran, il se loge dans le coin libre de la fiche
  }

  /* ---------- la saison ---------- */
  saison([titre, date, signal], duree = 4.6) {
    const c = this.sa; clearTimeout(this.tc); clearTimeout(this.tf); this.sd.textContent = date; const n = lettres(this.st, titre); c.hidden = false; c.className = 'm-saison'; c.style.setProperty('--n', n); void c.offsetWidth; c.classList.add('est-la');
    const v = this.sig, x = v.getContext('2d'), r = Math.min(2, devicePixelRatio || 1), W = v.width = v.clientWidth * r, H = v.height = v.clientHeight * r, f = SIGNAL[signal], t0 = performance.now(), N = Math.min(1100, W / 1.6 | 0), j = this.js = (this.js || 0) + 1, d = duree * 1000;
    const trace = () => {
      if (j !== this.js || c.hidden) return; const t = performance.now() - t0, a = this.calme ? 1 : Math.min(1, t / 1700), b = this.calme ? 0 : Math.max(0, (t - d + 500) / 1100), A = 1 - (1 - a) ** 2.4, B = Math.min(1, b) ** 1.8; x.clearRect(0, 0, W, H); if (B >= 1) return;
      const P = new Path2D(); let p = 0; for (let i = Math.floor(N * B); i <= N * A; i++) { const u = i / N, y = H / 2 - f(u) * H * .36 * Math.min(1, u * 6); p++ ? P.lineTo(u * W, y) : P.moveTo(u * W, y); }
      x.lineJoin = 'round'; x.strokeStyle = 'rgba(253,83,33,.20)'; x.lineWidth = 7 * r; x.stroke(P); x.strokeStyle = 'rgba(253,116,64,.95)'; x.lineWidth = 1.7 * r; x.stroke(P); if (a < 1) { const y = H / 2 - f(A) * H * .36 * Math.min(1, A * 6), g = x.createRadialGradient(A * W, y, 0, A * W, y, 15 * r); g.addColorStop(0, 'rgba(255,236,210,1)'); g.addColorStop(.25, 'rgba(255,150,80,.8)'); g.addColorStop(1, 'rgba(253,83,33,0)'); x.fillStyle = g; x.fillRect(A * W - 15 * r, y - 15 * r, 30 * r, 30 * r); }
      requestAnimationFrame(trace); }; trace(); this.tf = setTimeout(() => this.finSaison(), d);
  }
  finSaison() { const c = this.sa; clearTimeout(this.tf); if (c.hidden) return; c.classList.add('est-partie'); clearTimeout(this.tc); this.tc = setTimeout(() => { c.hidden = true; }, this.calme ? 60 : 1500); }

  /* ---------- pendant une phrase ---------- */
  mots(T) { return T.split(/ (?![:;!?»])/).map(net); }
  /* prépare ce qui doit arriver sur quel mot. « montre » est redemandé à chaque mot : en conduite libre, la voix commence parfois avant que les photos ne soient sorties */
  dire(c, montre) {
    this.ev = []; this.id = c ? c.id : null; if (!c) return; const M = this.mots(c.T.t), ou = (m, n = 1) => { const q = net(m); for (let i = 0; i < M.length; i++) if (M[i].includes(q) && !--n) return i; return -1; };
    for (const a of this.att) if (a.id === c.id) this.ev.push({ k: ou(a.m), f: a.f }); this.att = this.att.filter(a => a.id !== c.id);
    for (const e of CASES[c.id] || []) { const k = ou(e.m, e.n); if (k < 0) { console.warn('récit : « ' + e.m + ' » absent de ' + c.id); continue; } this.ev.push({ k, f: () => { if (montre()) e.mot ? this.frappe(e.mot, e.fort) : e.fait ? this.surFait(e.fait) : this.surSouvenir(e); } }); }
  }
  /* appelle f quand ce mot de cette phrase est prononcé */
  auMot(id, m, f) { this.att = this.att.filter(a => a.id !== id || a.m !== m); this.att.push({ id, m, f }); }
  maj(son) { if (!this.id || !this.ev.length) return; const n = son.mot(this.id); if (n < 0) return; for (let i = this.ev.length - 1; i >= 0; i--) if (this.ev[i].k < n) this.ev.splice(i, 1)[0].f(); }
  tout() { this.ev = []; this.att = []; this.id = null; this.fr.replaceChildren(); this.finSaison(); }
  vider() { this.fr.replaceChildren(); }

  /* ---------- le chiffre, écrit en lumière ; quand c'est une mesure, il se compte ---------- */
  frappe(t, fort) {
    const p = el('p', 'm-frappe__m' + (fort ? ' m-frappe__m--fort' : '')), m = /^(\d[\d  ]*(?:,\d+)?)(\s.*)$/.exec(t); this.fr.replaceChildren(p); if (this.surFrappe) this.surFrappe(fort);
    if (!m || this.calme || /^\d{4} \?/.test(t)) { lettres(p, t); p.classList.toggle('m-frappe__m--long', t.split(' ').length > 2); return; }
    const v = parseFloat(m[1].replace(/[  ]/g, '').replace(',', '.')), dec = (m[1].split(',')[1] || '').length, d = t.startsWith('0,7') ? 700 : 900, t0 = performance.now(), a = el('b', '', '0'), g = el('span', '', m[2]); p.classList.add('m-frappe__m--n'); p.setAttribute('aria-label', t); a.style.minWidth = m[1].length + 'ch'; p.append(a, g);
    const pas = () => { if (!p.isConnected) return; const k = Math.min(1, (performance.now() - t0) / d), q = t.startsWith('0,7') ? k : 1 - (1 - k) ** 3; a.textContent = k < 1 ? (v * q).toFixed(dec).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : m[1]; if (k < 1) requestAnimationFrame(pas); }; pas();
  }
}
