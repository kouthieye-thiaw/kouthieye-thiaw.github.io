/* Ce qu'on prend en main : une pièce du dossier trouvée à bord, une photo ou un film décroché de la voile, ou le mur entier.
   Une seule fenêtre, au clavier comme à la souris ; elle rend le focus là où elle l'a pris. */
import { PIECES } from './recit.js';

const el = (t, cl, txt) => { const n = document.createElement(t); if (cl) n.className = cl; if (txt !== undefined) n.textContent = txt; return n; }, bouton = (t, cl, f) => { const b = el('button', cl, t); b.type = 'button'; b.addEventListener('click', f); return b; };
const RAC = new URL('../../', import.meta.url).href, IMG = RAC + 'img/', url = (n, sm) => (n.startsWith('assets') ? RAC + n.slice(7) : IMG + (/\.svg$/.test(n) ? n : n + (sm ? '-sm.webp' : '.webp')));

export class Visionneuse {
  /* o : { hote, dossier(id), lire(ancre), ouvre(), ferme(), trouvees() → Set, chercher(piece) } */
  constructor(o) {
    Object.assign(this, o); const v = this.v = el('section', 'm-vis'); v.hidden = true; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); this.hote.append(v); this.M = [];
    v.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') this.retour ? this.retour() : this.fermer(); else if (e.key === 'ArrowRight' && this.va) this.va(1); else if (e.key === 'ArrowLeft' && this.va) this.va(-1); else if (e.key === 'Tab') { const F = [...v.querySelectorAll('a[href], button, video')].filter(x => x.offsetParent), a = F[0], z = F[F.length - 1]; if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } } });
    v.addEventListener('keyup', e => e.stopPropagation()); v.addEventListener('click', e => { if (e.target === v || e.target.classList.contains('m-vis__scene')) this.retour ? this.retour() : this.fermer(); });
  }
  get ouverte() { return !this.v.hidden; }
  _ouvrir(nom, cl, ...N) { const v = this.v; if (v.hidden) { this.rend = document.activeElement; this.ouvre(); } this.va = null; v.className = 'm-vis ' + cl; v.setAttribute('aria-label', nom); v.replaceChildren(...N); v.hidden = false; requestAnimationFrame(() => { v.classList.add('est-la'); }); }
  fermer() { const v = this.v; if (v.hidden) return; v.querySelectorAll('video').forEach(x => x.pause()); v.classList.remove('est-la'); this.va = this.retour = null; v.hidden = true; v.replaceChildren(); if (this.rend && this.rend.isConnected && this.rend !== document.body) this.rend.focus({ preventScroll: true }); this.ferme(); }

  /* ---------- une pièce du dossier ---------- */
  piece(id) {
    const k = PIECES.findIndex(p => p.id === id), p = PIECES[k], T = this.trouvees(), im = el('img', 'm-vis__page'); im.src = RAC + 'monde/pieces/' + p.id + '.webp'; im.alt = `${p.nom}, page ${p.page}`; im.width = 910; im.height = 1287;
    const d = el('div', 'm-vis__d'), pdf = `${RAC}pdf/${p.pdf}.pdf#page=${p.page}`, a = el('a', 'm-b m-b--feu', p.page > 1 ? `Ouvrir le document, page ${p.page}` : 'Ouvrir le document'); a.href = pdf; a.target = '_blank'; a.rel = 'noopener';
    const q = (qui, t, cl) => { const f = el('figure', 'm-vis__q ' + cl); f.append(el('figcaption', '', qui), el('blockquote', '', t)); return f; }, r = el('div', 'm-rang'), f = bouton('Refermer', 'm-b', () => this.fermer()); r.append(a, f);
    const s = el('div', 'm-vis__s'); s.append(el('p', 'm-vis__n', T.size === PIECES.length ? 'Les onze pièces sont réunies. Tout ce que dit le narrateur est écrit quelque part.' : `${T.size} pièce${T.size > 1 ? 's' : ''} sur ${PIECES.length}. Les autres sont posées près des objets.`)); const l = el('ol', 'm-vis__l');
    PIECES.forEach(x => { const vu = T.has(x.id), li = el('li', vu ? 'est-la' : ''); if (vu) { const b = bouton(x.nom, 'm-lien', () => this.piece(x.id)); if (x.id === id) b.setAttribute('aria-current', 'true'); li.append(b); } else li.append(el('span', '', 'près de : ' + this.nomDe(x.ou))); l.append(li); }); s.append(l);
    d.append(el('h2', 'm-vis__t', p.nom), q('Le narrateur dit', p.dit, ''), q(p.note ? 'Ce que contient la page' : `Le document écrit, page ${p.page}`, p.ecrit, 'm-vis__q--fort'), r, s); this._ouvrir(p.nom, 'm-vis--piece', im, d); f.focus({ preventScroll: true });
  }

  /* ---------- une photo ou un film ---------- */
  media(k, mur) {
    const n = this.M.length, m = this.M[k = (k + n) % n], sc = el('div', 'm-vis__scene'); let o; if (m.v) { o = el('video', 'm-vis__m'); o.controls = o.playsInline = o.loop = true; o.muted = true; o.poster = url(m.i); o.src = RAC + m.v.slice(7); o.play().catch(() => {}); } else { o = el('img', 'm-vis__m'); o.alt = m.cap || m.nom; o.src = url(m.i); } if (/\.svg$/.test(m.i)) o.classList.add('m-vis__m--papier'); sc.append(o);
    const b = el('div', 'm-vis__b'), t = el('div'); t.append(el('p', 'm-vis__h', m.nom), el('p', 'm-vis__c', m.cap || '')); const c = el('div', 'm-rang'), av = bouton('Précédente', 'm-b', () => this.va(-1)), su = bouton('Suivante', 'm-b', () => this.va(1)); c.append(av, su, m.p ? bouton('Ouvrir le dossier', 'm-b m-b--feu', () => { this.fermer(); this.dossier(m.p); }) : bouton('Voir sur le site', 'm-b m-b--feu', () => { this.fermer(); this.lire(m.a); }), bouton(mur ? 'Toutes les photos' : 'Raccrocher', 'm-b', () => (mur ? this.mur(k) : this.fermer())));
    b.append(t, c, el('p', 'm-vis__k', `${k + 1} sur ${n}`)); const de = this.v.contains(document.activeElement) ? document.activeElement.textContent : ''; this._ouvrir(`${m.nom}. ${m.cap || ''}`, 'm-vis--media', sc, b); this.va = d => this.media(k + d, mur); this.retour = mur ? () => this.mur(k) : null; (de === 'Précédente' ? av : su).focus({ preventScroll: true }); for (const d of [1, -1]) { const x = this.M[(k + d + n) % n]; if (!x.v) new Image().src = url(x.i); }
  }
  /* ---------- le mur, projet par projet ---------- */
  mur(k = -1) {
    const g = el('div', 'm-mur'), h = el('div', 'm-mur__h'), f = this.M.filter(m => m.v).length; h.append(el('h2', 'm-vis__t', `${this.M.length - f} photos et ${f} films`), bouton('Refermer', 'm-b', () => this.fermer())); g.append(h); let nom = '', l = null, vise = null;
    this.M.forEach((m, i) => { if (m.nom !== nom) { nom = m.nom; const s = el('section', 'm-mur__s'); s.append(el('h3', '', nom)); l = el('div', 'm-mur__l'); s.append(l); g.append(s); } const b = bouton('', 'm-mur__b', () => this.media(i, true)), im = el('img'); im.loading = 'lazy'; im.decoding = 'async'; im.alt = m.cap || `${m.nom}, photo`; im.src = url(m.i, !m.v); b.append(im); if (m.v) b.append(el('span', '', 'film')); l.append(b); if (i === k) vise = b; }); this._ouvrir('Toutes les photos et tous les films', 'm-vis--mur', g); this.retour = null; const b = vise || h.lastChild; b.focus(); if (vise) vise.scrollIntoView({ block: 'center' });
  }
}
