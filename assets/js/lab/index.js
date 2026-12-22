/* =========================================================
   Visite 3D : relie le moteur (stage.js) à la page.
   boot({ scope, P, open, go, calm, tick }) → api utilisée par main.js
   ========================================================= */
import { Stage } from './stage.js';
import { buildScope, EYE } from './scope3d.js';
import { ROOMS } from './rooms.js';
import { TOURS } from './projects.js';
import { clamp } from './kit.js';

const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];

export async function boot({ scope, P, open, go, calm, tick }) {
  await Promise.all(['500 20px "Geist Mono"', '600 20px "Geist Mono"', '600 20px Geist', '900 20px Geist'].map(f => document.fonts.load(f))).catch(() => {});
  const st = new Stage({ calm }), ctx = { P, open, go };

  // bulle d'aide près du pointeur
  const tip = document.createElement('div'); tip.className = 'lab-tip mono'; tip.setAttribute('aria-hidden', 'true'); document.body.appendChild(tip);
  st.tip = s => { if (s) tip.textContent = s; tip.classList.toggle('is-on', !!s); };
  addEventListener('pointermove', e => { tip.style.transform = `translate3d(${Math.min(e.clientX + 16, innerWidth - tip.offsetWidth - 12)}px,${e.clientY + 18}px,0)`; }, { passive: true });

  // l'entrée
  const hv = st.add({
    host: $('#hero'), slot: $('.osc__slot'), live: true, ratio: 1.32, par: 0.07,
    prog: h => clamp(-h.top / h.height),
    build(S) { S.free = true; buildScope(S, scope); return { cams: [[0, 5.6, 9.6, 28.6, 0.3, 4.3, 0], [1, 13, 16, 27, 0.3, 3.2, 0]] }; }
  });
  st.warm(hv);
  // les autres salles
  $$('.room').forEach(el => {
    const id = el.dataset.room; if (!ROOMS[id]) return;
    st.add({ id, host: el, slot: $('.room__view', el), layer: $('.room__hots', el), build: S => ROOMS[id](S, ctx) });
  });
  tick(() => st.frame(performance.now()));

  // préparation des salles pendant les temps morts, dans l'ordre de la visite
  const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
  const rest = st.views.slice(1);
  const next = () => {
    const v = rest.shift(); if (!v) return;
    if (v.set || st.project) return next();
    st.warm(v).finally(() => { st.on = null; setTimeout(() => idle(next, { timeout: 4000 }), 350); });
  };
  const start = () => (document.documentElement.classList.contains('intro-on') ? setTimeout(start, 400) : setTimeout(() => idle(next, { timeout: 4000 }), 1200));
  start();

  return {
    st, hero: hv, stops: id => (TOURS[id] ? TOURS[id].stops : null),
    /** ouverture : la caméra part de l'écran allumé et recule jusqu'à l'instrument entier */
    intro(k) {
      if (k <= 0) { hv.extra = null; return; }
      const a = innerWidth / innerHeight, h = Math.min(5.31, 8.3 / a) * 0.95, d = h / 2 / Math.tan(13.5 * Math.PI / 180);
      hv.extra = { k, cam: [EYE.x, EYE.y, EYE.z + 0.14 + d, EYE.x, EYE.y, EYE.z] };
    },
    /** visite d'un projet dans sa fiche */
    openProject(id, el, scroller) {
      const T = TOURS[id]; if (!T || !el) return null;
      const pin = $('.tour3d__pin', el), n = T.stops.length;
      const cards = $$('.tour3d__stop', el), dots = $$('.tour3d__dots button', el);
      let cur = -1;
      const prog = () => clamp((scroller.scrollTop - el.offsetTop) / Math.max(1, el.offsetHeight - pin.offsetHeight));
      const sync = () => {
        const i = clamp(Math.round(prog() * n), 0, n); if (i === cur) return;
        cur = i; el.dataset.at = i;
        cards.forEach((c, k) => { c.classList.toggle('is-on', k === i); c.classList.toggle('is-past', k < i); });
        dots.forEach((c, k) => c.setAttribute('aria-current', k === i));
      };
      const to = i => scroller.scrollTo({ top: el.offsetTop + (el.offsetHeight - pin.offsetHeight) * i / n, behavior: calm ? 'auto' : 'smooth' });
      dots.forEach((b, i) => b.addEventListener('click', () => to(i)));
      scroller.addEventListener('scroll', sync, { passive: true }); sync();
      return st.openProject({
        host: $('.tour3d__view', el), slot: $('.tour3d__slot', el), prog,
        build: S => { const r = T.build(S, ctx); r.cams = r.cams.map((c, i) => [i / (r.cams.length - 1), ...c]); r.z = (r.z || 1) * 1.1; return r; },
        end: () => scroller.removeEventListener('scroll', sync)
      });
    },
    closeProject: () => st.closeProject()
  };
}
