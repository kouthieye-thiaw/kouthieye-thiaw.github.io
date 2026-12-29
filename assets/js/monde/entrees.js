/* Clavier, souris, doigts. Traduit tout en trois choses : une consigne de conduite, une caméra qu'on tourne, un point qu'on touche. */
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const AXES = { KeyW: ['av', 1], ArrowUp: ['av', 1], KeyS: ['av', -1], ArrowDown: ['av', -1], KeyA: ['to', 1], ArrowLeft: ['to', 1], KeyD: ['to', -1], ArrowRight: ['to', -1] };

export class Entrees {
  /* o : { actif(), libre(), orbite(dx, dy), zoom(k), clic(x, y, doigt), survol(x, y | null), prise(x, y) → prise saisie ou null, touche(nom, e) } */
  constructor(vue, hote, o, signal) {
    this.t = new Set(); this.vite = false; this.manche = null; const P = new Map(); let bouge = false, pince = 0, saisie = null; const S = { signal };
    const ecrit = e => e.target.matches && e.target.matches('input, select, textarea, [contenteditable]');
    addEventListener('keydown', e => {
      if (!o.actif() || e.ctrlKey || e.metaKey || e.altKey) return; this.vite = e.shiftKey;
      if (AXES[e.code]) { if (ecrit(e) && e.code.startsWith('Arrow')) return; if (e.target.closest && e.target.closest('[role="radiogroup"]') && e.code.startsWith('Arrow')) return; e.preventDefault(); this.t.add(e.code); return; }
      if (/^(Digit|Numpad)[1-8]$/.test(e.code)) { if (!e.repeat) o.touche('chiffre', +e.code.slice(-1) - 1, true); return; }
      const k = e.key.toLowerCase(); if (e.repeat) return;
      if (k === ' ' || k === 'enter') { if (e.target === document.body || e.target === vue) { e.preventDefault(); o.touche('action'); } return; }
      const n = { m: 'plan', g: 'ligne', p: 'suite', l: 'lampe', n: 'son', e: 'dossier', escape: 'echap' }[k]; if (n) { e.preventDefault(); o.touche(n); }
    }, S);
    addEventListener('keyup', e => { this.vite = e.shiftKey; this.t.delete(e.code); if (/^(Digit|Numpad)[1-8]$/.test(e.code)) o.touche('chiffre', +e.code.slice(-1) - 1, false); }, S);
    addEventListener('blur', () => { this.t.clear(); this.vite = false; }, S);
    // le manche virtuel naît sous le pouce
    const m = this.m = document.createElement('div'); m.className = 'm-manche'; m.hidden = true; m.append(document.createElement('i')); hote.append(m);
    vue.addEventListener('contextmenu', e => e.preventDefault(), S);
    vue.addEventListener('pointerdown', e => {
      if (!o.actif()) return; vue.focus({ preventScroll: true }); vue.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, d: e.pointerType === 'touch' }); if (P.size === 1) { bouge = false; saisie = o.prise(e.clientX, e.clientY); if (saisie && saisie.tient) saisie.tient(true); } else { this._lache(); const [a, b] = [...P.values()]; pince = Math.hypot(a.x - b.x, a.y - b.y); bouge = true; }
    }, S);
    vue.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) { if (e.pointerType !== 'touch') o.survol(e.clientX, e.clientY); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (Math.hypot(p.x - p.x0, p.y - p.y0) > (p.d ? 10 : 5)) bouge = true; if (!bouge) return;
      if (P.size === 2) { const [a, b] = [...P.values()], q = Math.hypot(a.x - b.x, a.y - b.y); if (pince) o.zoom(pince / q); pince = q; o.orbite(dx * .5, dy * .5); return; }
      if (saisie) { if (saisie.tourne) { saisie.acc = (saisie.acc || 0) + dx - dy; while (Math.abs(saisie.acc) > 22) { const s = Math.sign(saisie.acc); saisie.acc -= 22 * s; saisie.tourne(s); } } return; }
      if (p.d && o.libre()) { const X = borne((p.x - p.x0) / 58, -1, 1), Y = borne((p.y - p.y0) / 58, -1, 1); this.manche = { av: Math.abs(Y) < .14 ? 0 : -Y, to: Math.abs(X) < .14 ? 0 : -X }; m.hidden = false; m.style.transform = `translate(${p.x0 | 0}px,${p.y0 | 0}px)`; m.firstChild.style.transform = `translate(${X * 34}px,${Y * 34}px)`; } else o.orbite(dx, dy);
    }, S);
    const fin = e => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); if (saisie && saisie.tient) saisie.tient(false); if (e.type === 'pointerup' && !bouge && !P.size) { if (saisie && saisie.clic) saisie.clic(e.shiftKey); else if (!saisie) o.clic(p.x, p.y, p.d); } saisie = null; if (!P.size) this._lache(); pince = 0; };
    vue.addEventListener('pointerup', fin, S); vue.addEventListener('pointercancel', fin, S); vue.addEventListener('pointerleave', () => o.survol(null), S);
    vue.addEventListener('wheel', e => { e.preventDefault(); const s = o.prise(e.clientX, e.clientY); if (s && s.tourne) { this.mol = (this.mol || 0) + e.deltaY; if (Math.abs(this.mol) > 40) { s.tourne(-Math.sign(this.mol)); this.mol = 0; } return; } o.zoom(Math.exp(borne(e.deltaY, -120, 120) * .0016)); }, { signal, passive: false });
  }
  _lache() { this.manche = null; this.m.hidden = true; }
  lire() { let av = 0, to = 0; for (const c of this.t) { const [a, v] = AXES[c]; a === 'av' ? av += v : to += v; } if (this.manche) { av += this.manche.av; to += this.manche.to; } return { av: borne(av, -1, 1), to: borne(to, -1, 1), vite: this.vite || (this.manche && this.manche.av > .97) }; }
}
