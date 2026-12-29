/* Le site de lecture : boucles 3D, films, visionneuse, filtres. Sans ce fichier, tout reste lisible.
   La visite (porte.js) s'en sert aussi pour ses dossiers. */
const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, eco = !!(navigator.connection && navigator.connection.saveData);
const joue = v => { const p = v.play(); if (p) p.catch(() => {}); };

/* ---------- les boucles 3D tournent quand on les voit, et s'arrêtent d'un clic ---------- */
const boucles = racine => {
  const L = $$('[data-boucle]', racine); if (!L.length) return () => {};
  const etat = (v, arret) => { v.classList.toggle('est-arretee', arret); const b = v.nextElementSibling; if (b) b.setAttribute('aria-label', arret ? 'Relancer l’animation' : 'Mettre l’animation en pause'); };
  const io = new IntersectionObserver(E => E.forEach(({ target: v, isIntersecting: vu }) => { v.dataset.vu = vu ? '1' : ''; if (vu && !v.classList.contains('est-arretee')) joue(v); else v.pause(); }), { threshold: .15 });
  L.forEach(v => { if (calme || eco) etat(v, true); io.observe(v); });
  const clic = e => { const b = e.target.closest('[data-pause]'); if (!b) return; e.preventDefault(); const v = b.previousElementSibling, arret = !v.classList.contains('est-arretee'); etat(v, arret); if (arret) v.pause(); else joue(v); };
  racine.addEventListener('click', clic); return () => { io.disconnect(); racine.removeEventListener('click', clic); };
};

/* ---------- les films : un grand bouton, puis les commandes du navigateur ; un seul à la fois ---------- */
const films = racine => {
  const L = $$('[data-film]', racine);
  L.forEach(c => {
    const v = $('video', c); v.controls = false; c.classList.add('est-pret'); c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', 'Lire la vidéo : ' + v.dataset.cap);
    const va = () => { if (!c.classList.contains('est-pret')) return; c.classList.remove('est-pret'); c.removeAttribute('role'); c.removeAttribute('tabindex'); c.removeAttribute('aria-label'); v.controls = true; joue(v); v.focus({ preventScroll: true }); };
    c.addEventListener('click', e => { if (c.classList.contains('est-pret')) { e.preventDefault(); va(); } });
    c.addEventListener('keydown', e => { if (e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); va(); } });
    v.addEventListener('play', () => L.forEach(d => { const w = $('video', d); if (w !== v) w.pause(); }));
  });
  return () => L.forEach(c => $('video', c).pause());
};

/* ---------- la visionneuse : flèches, balayage, et un clic pour s'approcher d'un schéma ---------- */
const FLECHE = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
let lb = null, liste = [], rang = 0, fermee = null;
const batir = () => {
  lb = document.createElement('dialog'); lb.className = 'lightbox'; lb.setAttribute('aria-label', 'Image agrandie');
  lb.innerHTML = `<div class="lightbox__aire"><img class="lightbox__img" alt=""><video class="lightbox__film" controls playsinline hidden></video></div>
    <div class="lightbox__bas"><p class="lightbox__cap" aria-live="polite"></p><div class="lightbox__touches">
      <button type="button" class="rond" data-pas="-1" aria-label="Image précédente">${FLECHE('M10 3 5 8l5 5')}</button><button type="button" class="rond" data-pas="1" aria-label="Image suivante">${FLECHE('M6 3l5 5-5 5')}</button>
      <button type="button" class="rond" data-pres aria-label="Agrandir encore">${FLECHE('M8 3v10M3 8h10')}</button><button type="button" class="rond" data-ferme aria-label="Fermer">${FLECHE('M4 4l8 8M12 4l-8 8')}</button></div></div>`;
  document.body.append(lb);
  const aire = $('.lightbox__aire', lb), img = $('.lightbox__img', lb); let x0 = null, y0 = 0;
  lb.addEventListener('click', e => {
    const p = e.target.closest('[data-pas]'); if (p) return pas(+p.dataset.pas); if (e.target.closest('[data-ferme]')) return lb.close();
    if (e.target.closest('[data-pres]')) return approche(null); if (e.target === img) return approche(e); if (e.target === aire) lb.close();
  });
  lb.addEventListener('keydown', e => { if (e.target.tagName === 'VIDEO') return; if (e.key === 'ArrowRight') { e.preventDefault(); pas(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); pas(-1); } else if (e.key === '+') approche(null, true); else if (e.key === '-') approche(null, false); });
  aire.addEventListener('touchstart', e => { x0 = e.touches.length === 1 && !lb.classList.contains('est-pres') ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  aire.addEventListener('touchend', e => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0, h = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(d) > 50 && Math.abs(d) > 1.6 * Math.abs(h)) pas(d < 0 ? 1 : -1); }, { passive: true });
  lb.addEventListener('close', () => { const v = $('.lightbox__film', lb); v.pause(); v.removeAttribute('src'); v.load(); const f = fermee; fermee = null; if (f) f(rang); });
};
const approche = (e, veut) => {
  const img = $('.lightbox__img', lb), aire = $('.lightbox__aire', lb), m = liste[rang]; if (!m || m.film) return; const pres = veut === undefined ? !lb.classList.contains('est-pres') : veut;
  const r = img.getBoundingClientRect(), fx = e ? (e.clientX - r.left) / r.width : .5, fy = e ? (e.clientY - r.top) / r.height : .5; lb.classList.toggle('est-pres', pres);
  if (pres) { const l = Math.max(m.l || 1800, r.width * 1.7), h = l * r.height / r.width; img.style.width = l + 'px'; img.style.height = h + 'px'; aire.scrollTo(fx * l - aire.clientWidth / 2, fy * h - aire.clientHeight / 2); } else img.style.width = img.style.height = '';
  $('[data-pres]', lb).setAttribute('aria-label', pres ? 'Revenir à l’image entière' : 'Agrandir encore'); $('[data-pres] path', lb).setAttribute('d', pres ? 'M3 8h10' : 'M8 3v10M3 8h10');
};
const montre = () => {
  const m = liste[rang], img = $('.lightbox__img', lb), v = $('.lightbox__film', lb), cap = $('.lightbox__cap', lb); approche(null, false); lb.classList.remove('est-pres'); img.style.width = img.style.height = '';
  img.hidden = !!m.film; v.hidden = !m.film; v.pause(); if (m.film) { v.poster = m.vignette || ''; v.src = m.film; joue(v); } else { img.src = m.vignette || m.src; img.alt = m.cap; if (m.vignette && m.vignette !== m.src) { const g = new Image(); g.src = m.src; g.decode().then(() => { if (liste[rang] === m) img.src = m.src; }).catch(() => { if (liste[rang] === m) img.src = m.src; }); } img.width = m.l || 0; img.height = m.h || 0; }
  cap.textContent = m.cap; if (m.page) { const a = document.createElement('a'); a.href = m.page; a.textContent = 'Voir le projet'; cap.append(' ', a); } const n = document.createElement('small'); n.textContent = `${rang + 1} sur ${liste.length}`; if (liste.length > 1) cap.append(n);
  $$('[data-pas]', lb).forEach(b => { b.hidden = liste.length < 2; }); $('[data-pres]', lb).hidden = !!m.film;
};
const pas = d => { if (liste.length > 1) { rang = (rang + d + liste.length) % liste.length; montre(); } };
/* L : [{ src, vignette, film, cap, l, h, page }], à partir du rang i ; fin(rang) est appelée à la fermeture */
export const agrandir = (L, i, fin = null) => { if (!lb) batir(); liste = L; rang = i; fermee = fin; if (!lb.open) lb.showModal(); montre(); $('[data-ferme]', lb).focus({ preventScroll: true }); };
export const decrire = b => { const i = $('img', b); return { src: b.dataset.vue, vignette: i && (i.currentSrc || i.src), cap: b.dataset.cap, l: +b.dataset.l, h: +b.dataset.h, nom: b.dataset.nom, page: b.dataset.page }; };
const images = racine => {
  const clic = e => { const b = e.target.closest('[data-vue]'); if (!b || !racine.contains(b)) return; const B = $$('[data-vue]', racine).filter((x, k, T) => T.findIndex(y => y.dataset.vue === x.dataset.vue) === k), i = B.findIndex(x => x.dataset.vue === b.dataset.vue); agrandir(B.map(decrire), i, () => b.focus({ preventScroll: true })); };
  racine.addEventListener('click', clic); return () => racine.removeEventListener('click', clic);
};

/* ---------- copier l'adresse ---------- */
const copie = racine => $$('[data-copie]', racine).forEach(b => { const t = b.textContent; let m = 0; b.setAttribute('aria-live', 'polite'); b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copie); b.textContent = 'Adresse copiée'; } catch (e) { b.textContent = 'Copie impossible'; } clearTimeout(m); m = setTimeout(() => { b.textContent = t; }, 2200); }); });

/* ---------- la page des projets : un domaine à la fois, gardé dans l'adresse ---------- */
const filtres = () => {
  const G = $('[data-cartes]'); if (!G) return; const F = $$('[data-filtre]'), D = F.map(f => f.dataset.filtre);
  const applique = d => { F.forEach(f => (f.dataset.filtre === d ? f.setAttribute('aria-current', 'true') : f.removeAttribute('aria-current'))); $$('[data-domaines]').forEach(c => { c.hidden = !!d && !c.dataset.domaines.split(' ').includes(d); }); $$('[data-propos]').forEach(p => { p.hidden = p.dataset.propos !== d; }); };
  const lis = () => { const h = location.hash.slice(1); if (D.includes(h)) applique(h); else if (!h || h === 'tous') applique(''); };
  F.forEach(f => f.addEventListener('click', e => { e.preventDefault(); const d = f.dataset.filtre; if (f.hasAttribute('aria-current')) return; history.pushState(null, '', d ? '#' + d : location.pathname); applique(d); }));
  addEventListener('popstate', lis); addEventListener('hashchange', lis); lis();
};

/* branche une page, ou un dossier ouvert dans la visite ; renvoie de quoi tout débrancher */
export const brancher = racine => { const F = [boucles(racine), films(racine), images(racine)]; copie(racine); return () => F.forEach(f => f()); };

if (!document.documentElement.classList.contains('porte')) { brancher(document.body); filtres(); }
