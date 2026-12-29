/* La porte d'entrée : elle lance la visite du Vogue Merry (monde/monde.js) et la relie aux pages du site.
   - « Lire », « Voir le parcours »… : la visite mène à la page, et le bouton retour du navigateur ramène à la visite, là où on l'avait laissée.
   - Un dossier ouvert pendant la visite est la page du projet elle-même (projets/<id>.html), posée par-dessus ; retour le referme.
   - ./?escale=<projet> commence la visite devant ce projet. */
import { brancher, agrandir } from './site.js';

const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const racine = document.documentElement, calme = matchMedia('(prefers-reduced-motion: reduce)').matches, ici = location.pathname;
const FLECHE = d => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;

/* WebGL accéléré uniquement : en rendu logiciel, la visite serait un diaporama */
const carteOK = () => {
  try {
    const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!g) return false;
    let nom = String(g.getParameter(g.RENDERER)); const d = /webkit webgl/i.test(nom) && g.getExtension('WEBGL_debug_renderer_info'); if (d) nom = String(g.getParameter(d.UNMASKED_RENDERER_WEBGL));      // Firefox dit le nom de la carte tout de suite, Chrome et Safari par cette extension
    const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return !/swiftshader|llvmpipe|softpipe|software/i.test(nom);
  } catch (e) { return false; }
};
/* en économie de données, les pages d'abord ; la visite seulement si on la demande depuis le site */
const demandee = () => { try { return !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { return false; } }, eco = !!(navigator.connection && navigator.connection.saveData) && !demandee();

/* ---------- le dossier d'un projet ---------- */
const boite = $('#case'), corps = $('.case__content', boite), defile = $('.case__scroll', boite), lien = $('.case__page', boite), P = new Map();
let ouvert = null, nettoie = [], avant = null, voisins = [];
const adresse = id => new URL(`projets/${id}.html`, document.baseURI).href;
const article = id => { if (!P.has(id)) P.set(id, fetch(adresse(id)).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => new DOMParser().parseFromString(t, 'text/html').querySelector('main')).catch(e => { P.delete(id); throw e; })); return P.get(id); };
/* les chemins de la page sont relatifs à projets/ : ils deviennent absolus */
const absolus = (m, base) => { for (const a of ['src', 'href', 'poster', 'data-vue', 'data-page']) $$(`[${a}]`, m).forEach(e => { const v = e.getAttribute(a); if (v && v[0] !== '#') e.setAttribute(a, new URL(v, base).href); }); $$('[srcset]', m).forEach(e => e.setAttribute('srcset', e.getAttribute('srcset').split(', ').map(s => { const [u, l] = s.trim().split(' '); return new URL(u, base).href + ' ' + l; }).join(', '))); };

/* films, photos et schémas du projet, dans l'ordre de sa page : deux bras les présentent (monde/dossier.js) */
const court = f => f.split('/').pop().replace(/\.\w+$/, '');
const galerie = (m, id, titre) => {
  const L = [...$$('[data-film] video', m).map(v => ({ n: v.dataset.nom, film: v.getAttribute('src'), vignette: v.getAttribute('poster'), cap: v.dataset.cap })), ...$$('[data-vue]', m).map(b => ({ n: court(b.dataset.nom + '.x'), src: b.dataset.vue, vignette: $('img', b).getAttribute('src'), cap: b.dataset.cap, l: +b.dataset.l, h: +b.dataset.h }))].filter((x, i, T) => T.findIndex(y => y.n === x.n) === i);
  const G = $$('[data-galerie]', m); if (L.length < 2) return null; const f = L.filter(x => x.film).length, n = L.length - f, s = document.createElement('section'); s.className = 'mem'; s.setAttribute('aria-label', 'Photos, vidéos et schémas du projet');
  s.innerHTML = `<div class="bord mem__in"><div class="mem__dit"><h2 class="mem__h">${n} image${n > 1 ? 's' : ''}${f ? ` et ${f} vidéo${f > 1 ? 's' : ''}` : ''}</h2><p class="mem__cap"></p><div class="mem__act"><button type="button" class="rond" data-mem-d="-1" aria-label="Image précédente">${FLECHE('M10 3 5 8l5 5')}</button><button type="button" class="rond" data-mem-d="1" aria-label="Image suivante">${FLECHE('M6 3l5 5-5 5')}</button><button type="button" class="bouton bouton--clair" data-mem-o>Agrandir</button><span class="mono mem__n">1 sur ${L.length}</span></div></div><ul class="mem__liste"></ul></div>`;
  $('.mem__cap', s).textContent = L[0].cap || titre; $('.mem__liste', s).append(...L.map((x, k) => { const li = document.createElement('li'), b = document.createElement('button'), i = new Image(); b.type = 'button'; b.className = 'mem__b'; b.dataset.n = x.n; b.dataset.k = k; b.setAttribute('aria-label', x.cap || `${titre}, image ${k + 1}`); i.src = x.vignette; i.alt = ''; i.loading = 'lazy'; i.draggable = false; b.append(i); li.append(b); return li; }));
  if (G.length) { G[0].before(s); G.forEach(g => g.remove()); } else ($('.outils', m) || m.lastElementChild).before(s);
  return () => {
    const cap = $('.mem__cap', s), num = $('.mem__n', s), B = $$('.mem__b', s); let i = 0, fini = false, bras = null, tc = 0;
    const dire = k => { i = k; num.textContent = `${k + 1} sur ${L.length}`; const t = L[k].cap || titre; clearTimeout(tc); if (cap.textContent === t) return cap.classList.remove('part'); cap.classList.add('part'); tc = setTimeout(() => { cap.textContent = t; cap.classList.remove('part'); }, calme ? 0 : 200); };
    const grand = k => { if (bras) bras.pause(true); agrandir(L, k, j => { B[k].focus({ preventScroll: true }); if (fini) return; if (bras) { bras.pause(false); bras.prendre(L[j].n); } else dire(j); }); };
    s.addEventListener('click', e => { const b = e.target.closest('.mem__b'), d = e.target.closest('[data-mem-d]'); if (b) { const k = +b.dataset.k; if (!bras || !bras.prendre(L[k].n)) grand(k); } else if (d) { const v = +d.dataset.memD; if (bras) bras.voisin(v); else dire((i + v + L.length) % L.length); } else if (e.target.closest('[data-mem-o]')) grand(i); });
    const io = new IntersectionObserver(E => {
      if (!E.some(x => x.isIntersecting)) return; io.disconnect();
      import('./monde/dossier.js').then(x => (fini ? null : x.ouvrir({ hote: s, place: $('.mem__liste', s), id, calme, boutons: Object.fromEntries(B.map(b => [b.dataset.n, b])), arrete: () => fini, change: nom => { const k = L.findIndex(y => y.n === nom); if (k >= 0) dire(k); } }))).then(x => { if (!x) return; if (fini) x.fermer(); else bras = x; }).catch(() => {});
    }, { root: defile, rootMargin: '700px 0px' }); io.observe(s);
    return () => { fini = true; clearTimeout(tc); io.disconnect(); if (bras) bras.fermer(); };
  };
};
const vider = () => { nettoie.forEach(f => f()); nettoie = []; corps.textContent = ''; };
const poser = async id => {
  vider(); ouvert = id; lien.href = adresse(id); const a = document.createElement('p'); a.className = 'case__attente'; a.textContent = 'Le dossier arrive…'; corps.append(a);
  let m; try { m = await article(id); } catch (e) { if (ouvert === id) a.textContent = 'Le dossier n’a pas pu être chargé. Vérifiez la connexion, puis rouvrez-le.'; return; } if (ouvert !== id) return;
  m = m.cloneNode(true); absolus(m, adresse(id)); voisins = $$('.voisins a', m).map(x => court(x.href)); $$('[data-hors-visite]', m).forEach(e => e.remove()); const titre = m.dataset.titre, va = galerie(m, id, titre), div = document.createElement('div'); div.className = m.className; div.append(...m.childNodes);
  corps.replaceChildren(div); boite.setAttribute('aria-label', titre); defile.scrollTop = 0; nettoie.push(brancher(div)); if (va) nettoie.push(va());
};
const ouvrir = (id, dejaLa) => {
  if (ouvert) { if (ouvert !== id) { poser(id); history.replaceState({ dossier: id }, '', '#projet-' + id); } return; }
  avant = document.activeElement; poser(id); boite.hidden = false; document.body.classList.add('case-open'); boite.getBoundingClientRect(); boite.classList.remove('est-loin'); if (!dejaLa) history.pushState({ dossier: id }, '', '#projet-' + id); $('[data-case-close]', boite).focus({ preventScroll: true });
};
const refermer = () => { if (!ouvert) return; ouvert = null; boite.classList.add('est-loin'); document.body.classList.remove('case-open'); setTimeout(() => { if (ouvert) return; boite.hidden = true; vider(); }, calme ? 0 : 420); dispatchEvent(new Event('kt:dossier-ferme')); if (avant && avant.focus) avant.focus({ preventScroll: true }); };
const fermer = () => { if (history.state && history.state.dossier) history.back(); else refermer(); };
addEventListener('popstate', e => { const d = e.state && e.state.dossier; if (d) ouvrir(d, true); else refermer(); });
boite.addEventListener('click', e => { if (e.target.closest('[data-case-close]')) fermer(); const p = e.target.closest('[data-case-pas]'); if (p && voisins.length) ouvrir(voisins[+p.dataset.casePas < 0 ? 0 : 1]); });
addEventListener('keydown', e => {
  if (!ouvert || $('dialog[open]')) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); }
  else if (e.key === 'Tab') { const F = $$('a[href], button:not([disabled]), [tabindex="0"], video[controls], iframe', boite).filter(x => x.offsetParent), a = F[0], z = F[F.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
}, true);

/* ---------- la visite ---------- */
const hote = $('#monde'), revenu = () => { try { return performance.getEntriesByType('navigation')[0].type === 'back_forward' && JSON.parse(sessionStorage.getItem('kt-monde')).vus.length > 1; } catch (e) { return false; } },
  escale = revenu() ? undefined : (/[?&]escale=([\w-]+)/.exec(location.search) || [])[1],      // on revient d'une page : la visite reprend où elle était
  sansVisite = () => location.replace(eco ? 'accueil.html' : 'accueil.html#sans-3d');
if (escale) { $('.m-feu', hote).innerHTML = '<b>Voir ce projet en 3D</b><span>le robot vous y dépose</span>'; $('.m-porte__lire', hote).href = `projets/${escale}.html`; $('.m-porte__lire', hote).textContent = 'Revenir à la page du projet'; }
if (history.state && history.state.dossier) history.replaceState(null, '', ici + location.search);      // rechargée dossier ouvert : on repart de la porte
if (eco || !carteOK()) sansVisite();
else import('./monde/monde.js')
  .then(m => m.ouvrir({ hote, calme, escale, fin: new AbortController(), dossier: id => ouvrir(id), lire: (ancre, panne) => { if (panne) sansVisite(); else location.assign(versPage(ancre)); } }))
  .then(v => { if (v && /^(localhost|127\.)/.test(location.hostname)) window.visite = v; })      // banc d'essai, en local seulement
  .catch(e => { console.info('[Vogue Merry] indisponible, place aux pages :', e && e.message); sansVisite(); });

/* revenue du cache du navigateur, la visite reprend où elle était : on rend l'image que le départ avait éteinte */
addEventListener('pageshow', e => { if (e.persisted) hote.classList.remove('m-part'); });
racine.classList.add('porte');
