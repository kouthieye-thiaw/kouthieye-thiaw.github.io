/* Le tableau de bord : tout ce qui est écrit par-dessus l'image. De vrais boutons, de vrais curseurs,
   utilisables au clavier et lus par un lecteur d'écran ; la 3D n'est qu'une autre façon d'y toucher. */
const el = (t, cl, txt) => { const n = document.createElement(t); if (cl) n.className = cl; if (txt !== undefined) n.textContent = txt; return n; };
const VOIX = { n: ['narrateur', '#e2bd6d'] };

export class Tableau {
  /* o : { jeu de fonctions appelées par les boutons } */
  constructor(hote, o) {
    this.h = hote; this.o = o; this.app = {};
    // en haut à gauche : le nom, et dix-neuf graduations qui s'allument
    const t = this.tete = el('div', 'm-tete'); t.append(el('p', 'm-tete__nom', '(k)thiaw')); const j = this.jauge = el('div', 'm-jauge'); j.setAttribute('role', 'img'); for (let i = 0; i < 19; i++) j.append(el('i')); this.compte = el('p', 'm-tete__n'); t.append(j, this.compte);
    // à droite : les touches de l'appareil
    const k = this.touches = el('nav', 'm-touches'); k.setAttribute('aria-label', 'Commandes de la visite');
    for (const [id, nom, cle, bas] of [['plan', 'Plan', 'M', 1], ['suite', 'Suivant', 'P', 0], ['ligne', 'Écouter le récit', 'G', 1], ['lampe', 'Lampe', 'L', 1], ['son', 'Son', 'N', 1], ['lire', 'Lire le site', '', 0]]) { const b = this.app[id] = el('button', 'm-touche'); b.type = 'button'; b.append(el('span', 'm-touche__t', nom)); if (cle) { b.append(el('kbd', 'm-touche__k', cle)); b.setAttribute('aria-keyshortcuts', cle); } if (bas) b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => o[id]()); k.append(b); } this.app.suite.hidden = true;
    // en bas : la fiche du lieu, la voix, la règle graduée
    const b = this.bas = el('div', 'm-bas'); this.fi = el('article', 'm-fiche'); this.fi.hidden = true; b.classList.add('m-bas--nu'); this.fi.setAttribute('aria-live', 'polite');
    const d = this.di = el('div', 'm-dit'); d.hidden = true; this.onde = el('canvas', 'm-dit__onde'); this.onde.width = 120; this.onde.height = 40; this.onde.setAttribute('aria-hidden', 'true'); this.qui = el('span', 'm-dit__qui'); this.mots = el('p', 'm-dit__t'); const l = el('div', 'm-dit__l'); l.append(this.onde, this.qui); d.append(l, this.mots);
    const r = this.regl = el('div', 'm-regle'); r.setAttribute('aria-hidden', 'true'); this.trait = el('i'); this.cote = el('span'); r.append(this.trait, this.cote); b.append(this.fi, d, r);
    this.aid = el('p', 'm-aide'); this.aid.hidden = true; this.etiq = el('div', 'm-etiq'); this.etiq.hidden = true; this.etiq.setAttribute('aria-hidden', 'true');
    this.passer = el('button', 'm-passer', 'Passer l’introduction'); this.passer.type = 'button'; this.passer.hidden = true; this.passer.addEventListener('click', () => o.passer());
    this.pl = el('div', 'm-plan'); this.pl.hidden = true; this.pl.setAttribute('role', 'group'); this.pl.setAttribute('aria-label', 'Plan du Vogue Merry : choisissez un arrêt');
    hote.append(this.passer, t, b, k, this.pl, this.aid, this.etiq); this.rect = null; new ResizeObserver(() => { const f = this.fi; this.rect = f.hidden || !this.L ? null : { x: f.offsetLeft + b.offsetLeft, y: f.offsetTop + b.offsetTop, width: f.offsetWidth, height: f.offsetHeight }; }).observe(b); this.buf = new Float32Array(120); this.cx = this.onde.getContext('2d', { willReadFrequently: true });
  }
  presse(id, on, dit) { const b = this.app[id]; b.setAttribute('aria-pressed', !!on); if (dit) b.firstChild.textContent = dit; }
  progres(vus, neuf = -1) { const n = vus.filter(Boolean).length; [...this.jauge.children].forEach((i, k) => { i.classList.toggle('est-lu', vus[k]); if (k === neuf) { i.classList.remove('est-neuf'); void i.offsetWidth; i.classList.add('est-neuf'); } }); this.compte.textContent = n ? `${n} projet${n > 1 ? 's' : ''} sur 19 sous tension` : '19 projets à rallumer'; this.jauge.setAttribute('aria-label', this.compte.textContent); }
  battement(i) { const s = this.jauge.children[i]; if (!s || !s.animate) return; s.animate([{ transform: 'scaleY(1.9)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' }); }

  /* ---------- la fiche d'un lieu, et ses commandes ---------- */
  fiche(L, o) {
    clearTimeout(this.tf); this.L = L; const f = this.fi; f.hidden = false; this.bas.classList.remove('m-bas--nu'); f.classList.remove('est-la'); f.classList.toggle('m-fiche--large', !!L.large); f.replaceChildren(); L.msg = null; L.cur = null;
    const t = el('h2', 'm-fiche__t', L.nom); if (o.quand) f.append(el('p', 'm-fiche__d', o.quand)); f.append(t, el('p', 'm-fiche__l', L.l)); const c = el('div', 'm-fiche__c'); f.append(c);
    c.addEventListener('pointerdown', () => this.o.touche(), true); c.addEventListener('keydown', e => { if (/^(Arrow|Enter| )/.test(e.key)) this.o.touche(); }, true);
    if (L.panneau) L.panneau(this.outils(c));
    if (L.p || L.voix || o.main || o.images) { const p = el('div', 'm-fiche__p'); if (L.p) { const b = el('button', 'm-lien m-lien--fort', 'Ouvrir le dossier du projet'); b.type = 'button'; b.addEventListener('click', () => this.o.dossier(L.p)); p.append(b); } if (o.main) { const b = el('button', 'm-lien m-fiche__main', 'Prendre la main'); b.type = 'button'; b.addEventListener('click', o.main); p.append(b); } if (o.images) { const b = el('button', 'm-lien m-fiche__im'), dit = () => { b.textContent = o.images.la() ? 'Ranger les images' : o.images.n > 1 ? `Voir les ${o.images.n} images et films` : 'Voir l’image'; }; b.type = 'button'; b.addEventListener('click', () => { o.images.va(); dit(); }); this.ditImages = dit; dit(); p.append(b); } else this.ditImages = null; if (o.redire) { const b = el('button', 'm-lien m-fiche__re', 'Réécouter'); b.type = 'button'; b.addEventListener('click', o.redire); p.append(b); } f.append(p); }
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('est-la')));
  }
  /* pendant le récit, la fiche se fait petite : le titre, la date, et de quoi prendre la main */
  principal(on) { this.fi.classList.toggle('m-fiche--recit', !on); }
  /* un avis court en haut de l'image, avec une seule chose à faire */
  avis(txt, f) { clearTimeout(this.ta); const a = this.av ||= (() => { const n = el('div', 'm-avis'); n.setAttribute('role', 'status'); n.hidden = true; this.h.append(n); return n; })(); this.avF = null; if (!txt) { a.hidden = true; return; } const b = el('button', 'm-lien m-lien--fort', 'Lire'); b.type = 'button'; b.addEventListener('click', f); a.replaceChildren(el('span', '', txt), b); a.hidden = false; this.avF = f; this.ta = setTimeout(() => this.avis(null), 7000); }
  avisOuvre() { const f = this.avF; if (!f) return false; f(); return true; }
  range() { const f = this.fi; if (f.hidden) return; this.L = this.rect = null; f.classList.remove('est-la'); if (f.contains(document.activeElement)) this.o.rendreFocus(); clearTimeout(this.tf); this.tf = setTimeout(() => { f.hidden = true; this.bas.classList.add('m-bas--nu'); f.replaceChildren(); }, 320); }
  outils(c) {
    let rang = null; const ligne = () => { if (!rang || rang.parentNode !== c) { rang = el('div', 'm-rang'); c.append(rang); } return rang; }, bouton = (txt, feu) => { const b = el('button', 'm-b' + (feu ? ' m-b--feu' : ''), txt); b.type = 'button'; return b; };
    return {
      boite: cl => { rang = null; const d = el('div', cl); c.append(d); return d; },
      bouton: (txt, f, o = {}) => { const b = bouton(txt, o.feu); b.addEventListener('click', f); ligne().append(b); return b; },
      lien: (txt, href, o = {}) => { const a = el('a', 'm-b' + (o.feu ? ' m-b--feu' : ''), txt); a.href = href; if (o.neuf) { a.target = '_blank'; a.rel = 'noopener'; } ligne().append(a); return a; },
      maintien: (txt, f, o = {}) => { const b = bouton(txt, o.feu); b.append(el('small', '', 'maintenez')); let on = false; const va = v => { if (v === on) return; on = v; b.classList.toggle('est-tenu', v); f(v); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); va(true); }); ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => b.addEventListener(n, () => va(false))); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); va(true); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') va(false); }); b.addEventListener('contextmenu', e => e.preventDefault()); ligne().append(b); return b; },
      curseur: (nom, min, max, pas, val, f, dit) => { rang = null; const l = el('label', 'm-cur'), t = el('span', 'm-cur__n', nom), s = el('output', 'm-cur__v', dit(val)), i = el('input'); Object.assign(i, { type: 'range', min, max, step: pas }); i.value = val; const peint = v => { l.style.setProperty('--k', (v - min) / (max - min)); s.textContent = dit(+v); i.setAttribute('aria-valuetext', dit(+v)); }; i.addEventListener('input', () => { peint(i.value); f(+i.value); }); peint(val); l.append(t, s, i); c.append(l); return { pose: v => { i.value = v; peint(v); } }; },
      choix: (nom, V, val, f) => { rang = null; const g = el('div', 'm-choix'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', nom); const B = V.map(([v, txt]) => { const b = el('button', 'm-choix__b', txt); b.type = 'button'; b.setAttribute('role', 'radio'); b.addEventListener('click', () => { pose(v); f(v); }); g.append(b); return b; }); const pose = v => { const k = V.findIndex(x => x[0] === v); B.forEach((b, i) => { b.setAttribute('aria-checked', i === k); b.tabIndex = i === Math.max(0, k) ? 0 : -1; }); }; g.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = (B.indexOf(document.activeElement) + d + B.length) % B.length; B[i].focus(); B[i].click(); }); pose(val); c.append(g); return { pose }; },
      couleurs: (V, f) => { rang = null; const g = el('div', 'm-coul'); V.forEach(([n, h], i) => { const b = el('button', 'm-coul__b'); b.type = 'button'; b.style.setProperty('--c', h); b.append(el('i'), el('span', '', n)); b.addEventListener('pointerdown', () => f(i)); b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); f(i); } }); g.append(b); }); c.append(g); return g; },
      touches: (V, f) => { rang = null; const g = el('div', 'm-clav'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Huit notes'); V.forEach((n, i) => { const b = el('button', 'm-clav__t', n); b.type = 'button'; b.addEventListener('pointerdown', () => f(i, true)); b.addEventListener('pointerenter', e => { if (e.buttons || e.pressure) f(i, true); }); ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(q => b.addEventListener(q, () => f(i, false))); b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); f(i, true); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') f(i, false); }); g.append(b); }); c.append(g); return g; },
      texte: s => { rang = null; const p = el('p', 'm-fiche__m', s); c.append(p); return p; }
    };
  }

  /* ---------- la voix, écrite mot à mot ---------- */
  dire(c) {
    clearTimeout(this.td); const d = this.di; this.cour = c; if (!c) { d.classList.remove('est-la'); this.td = setTimeout(() => { d.hidden = true; }, 380); return; }
    const [n, h] = VOIX[c.v]; this.qui.textContent = n; d.style.setProperty('--v', h); const M = c.T.t.split(/ (?![:;!?»])/); this.M = M.map(m => el('span', '', m.replace(/ (?=[:;!?»])/g, '\u00a0'))); this.mots.replaceChildren(...this.M.flatMap((s, i) => (i ? [' ', s] : [s]))); this.mi = -1; d.hidden = false; requestAnimationFrame(() => d.classList.add('est-la'));
  }
  maj(son) {
    const c = this.cour; if (!c) return; const t = (performance.now() - c.t0) / 1000, T = c.T.m || [], n = this.M.length; let k = T.length === n ? T.filter(x => x <= t + .06).length : Math.ceil(n * Math.min(1, t / c.d)); if (k !== this.mi) { this.mi = k; this.M.forEach((s, i) => s.classList.toggle('est-dit', i < k)); }
    if (Math.abs(t - (this.tw || 0)) < .03) return; this.tw = t;      // trente fois par seconde suffisent, et le tracé se fait au processeur : confié à la carte graphique, ce petit trait coûtait deux millisecondes par image
    this.buf.fill(0); son.onde(this.buf); const x = this.cx; x.clearRect(0, 0, 120, 40); x.strokeStyle = VOIX[c.v][1]; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i < 120; i += 1.5) { const w = Math.sin(i / 119 * Math.PI), y = 20 - Math.max(-1, Math.min(1, this.buf[i | 0] * 2.2)) * 18 * w; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke();
  }

  /* ---------- la règle graduée : la taille réelle de ce qu'on voit ---------- */
  echelle(pxParCm) { let c = 1; for (const v of [.2, .5, 1, 3, 10, 30, 100]) { c = v; if (v * pxParCm > 46) break; } const L = Math.min(170, c * pxParCm); if (Math.abs(L - (this.lr || 0)) > .5) { this.lr = L; this.trait.style.width = L.toFixed(1) + 'px'; } if (c !== this.cr) { this.cr = c; this.cote.textContent = c < 1 ? c * 10 + ' mm' : c + ' cm'; } }
  aide(txt) { const a = this.aid; if (!txt) { a.classList.remove('est-la'); setTimeout(() => { if (!a.classList.contains('est-la')) a.hidden = true; }, 350); return; } a.replaceChildren(...txt.map(m => (m[0] === '[' ? el('kbd', '', m.slice(1)) : el('span', '', m)))); a.hidden = false; requestAnimationFrame(() => a.classList.add('est-la')); }
  bulle(txt, x, y) { const b = this.etiq; if (!txt) { b.hidden = true; return; } if (b.textContent !== txt) b.textContent = txt; b.hidden = false; b.style.transform = `translate(${x + 16 | 0}px,${y + 18 | 0}px)`; }

  /* ---------- le plan : une étiquette par objet, et la même liste au clavier ---------- */
  plan(L, on, choisir) {
    const p = this.pl; if (!on) { p.classList.remove('est-la'); if (p.contains(document.activeElement)) this.o.rendreFocus(); setTimeout(() => { if (!p.classList.contains('est-la')) p.hidden = true; }, 300); return; }
    p.replaceChildren(); this.ep = L.map(l => { const b = el('button', 'm-pin' + (l.on ? ' est-lu' : '') + (l.p ? '' : ' m-pin--lieu')); b.type = 'button'; b.append(el('i'), el('span', '', l.court)); b.setAttribute('aria-label', (l.quand ? l.quand + ' : ' : '') + l.nom + (l.on ? ', déjà sous tension' : ', éteint')); b.addEventListener('click', () => choisir(l)); p.append(b); return b; }); const m = this.moi = el('span', 'm-moi'); m.append(el('i'), el('span', '', 'vous')); m.setAttribute('aria-hidden', 'true'); p.append(m); p.hidden = false; requestAnimationFrame(() => p.classList.add('est-la'));
  }
  /* P : [x, y] en pixels pour chaque lieu, puis pour le robot ; les étiquettes qui se touchent se décalent */
  epingles(P, moi) {
    if (!this.ep || this.pl.hidden) return; if (getComputedStyle(this.pl).getPropertyValue('--liste').trim() === '1') { this.ep.forEach(b => { b.style.transform = ''; }); return; }
    this.larg ||= new Map(); const R = this.ep.map((b, i) => { let w = this.larg.get(b); if (!w) { w = b.offsetWidth; this.larg.set(b, w); } return { b, x: P[i][0], y: P[i][1], w, h: 30, dy: 0 }; }); const O = [...R].sort((a, b) => a.y - b.y);
    for (let k = 0; k < O.length; k++) for (let q = 0; q < 6; q++) { const a = O[k]; let bouge = false; for (let j = 0; j < k; j++) { const c = O[j]; if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 + 4 && Math.abs(a.y + a.dy - c.y - c.dy) < 28) { a.dy = c.y + c.dy + 28 - a.y; bouge = true; } } if (!bouge) break; }
    R.forEach(r => { r.b.style.transform = `translate(${r.x - r.w / 2 | 0}px,${r.y + r.dy - 15 | 0}px)`; }); this.moi.style.transform = `translate(${moi[0] | 0}px,${moi[1] | 0}px)`;
  }
}
