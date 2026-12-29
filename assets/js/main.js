/* =========================================================
   Kouthieye Thiaw — Portfolio GEII · interactions & animations
   GSAP + ScrollTrigger + Lenis (assets/lib, servis par le site lui-même).
   Sans eux, le site reste entièrement lisible. Avec « réduire les
   animations » (réglage fréquent sous Windows), les animations restent
   actives mais plus calmes : ni défilement à inertie, ni parallaxe,
   ni bandeaux défilant en continu.
   ========================================================= */
(() => {
  'use strict';
  window.KT = true;      // le navigateur sait lire ce fichier : la page peut compter dessus

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let HAS_GSAP = !!window.gsap, ANIM = HAS_GSAP;      // ScrollTrigger et Lenis ne servent qu'à la lecture : ils arrivent avec elle (defilement)
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // WebGL accéléré uniquement : en rendu logiciel, la 3D ferait saccader le scroll
  const gpuOK = () => {
    try {
      const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      if (!g || !('noModule' in HTMLScriptElement.prototype)) return false;
      // Firefox donne le nom de la carte tout de suite ; Chrome et Safari ne le disent que par cette extension
      let name = String(g.getParameter(g.RENDERER));
      const d = /webkit webgl/i.test(name) && g.getExtension('WEBGL_debug_renderer_info');
      if (d) name = String(g.getParameter(d.UNMASKED_RENDERER_WEBGL));
      const lose = g.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return !/swiftshader|llvmpipe|softpipe|software/i.test(name);
    } catch (e) { return false; }
  };
  const LAB = gpuOK();
  root.classList.toggle('lab-on', LAB);
  const range = (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) { /* navigation privée */ } };

  // le Vogue Merry tient la page tant qu'on le visite ; sans 3D, ou en économie de données, on passe à la lecture
  const MONDE = root.classList.contains('monde-on') && LAB && !(navigator.connection && navigator.connection.saveData);
  if (!MONDE && root.classList.contains('monde-on')) { root.classList.remove('monde-on'); let vu = null; try { vu = sessionStorage.getItem('kt-intro'); } catch (e) { /* idem */ } if (!vu) root.classList.add('intro-on'); }

  const P = window.PROJECTS || [];
  const UNIV = window.UNIVERS || [];
  // filtres de l'index : les trois univers, puis les projets personnels
  const tagsOf = p => [...(p.univers || []), ...(p.cat === 'perso' ? ['perso'] : [])];
  const labelOf = p => [...(p.cat === 'perso' ? ['projet perso'] : []), ...(p.univers || []).map(u => (UNIV.find(x => x.id === u) || {}).short)].filter(Boolean).join(' · ');
  // une image de galerie : 'nom' ou { src: 'nom', cap: 'légende' }
  const imgName = im => typeof im === 'string' ? im : im.src;
  const imgCap = im => typeof im === 'string' ? '' : im.cap || '';
  // image floutée et non agrandissable (cartes confidentielles)
  const imgLock = im => typeof im === 'object' && !!im.lock;
  const openable = p => p.images.filter(im => !imgLock(im));
  const byId = Object.fromEntries(P.map(p => [p.id, p]));
  const pad = n => String(n).padStart(2, '0');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const src = (name, size) => /\.svg$/.test(name) ? `assets/img/${name}` : `assets/img/${name}${size === 'sm' ? '-sm' : ''}.webp`;
  const ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h11M9 3.5 13.5 8 9 12.5"/></svg>';
  const fmt = (v, d = 0) => Number(v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const tick = fn => HAS_GSAP ? gsap.ticker.add(fn) : (function loop() { fn(); requestAnimationFrame(loop); })();

  if (ANIM) root.classList.add('anim');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const initialHash = location.hash;

  /* ---------- Rendu des projets ---------- */
  function renderProjects() {
    const feat = P.filter(p => p.featured);
    $('.hpanel--end').insertAdjacentHTML('beforebegin', feat.map((p, i) => `
      <a class="pcard" href="#projet-${p.id}" data-open="${p.id}" data-cursor="ouvrir">
        <div class="pcard__media"><div class="pcard__par"><img src="${src(p.cover, 'sm')}" alt="${esc(p.alt || '')}" decoding="async"></div></div>
        <div class="pcard__body">
          <div class="pcard__meta mono"><span>${esc(p.frame)}</span><span>${p.year}</span></div>
          <h3 class="pcard__title">${esc(p.title)}</h3>
          <p class="pcard__desc">${esc(p.short)}</p>
        </div>
      </a>`).join(''));
    $('.hscroll__count').textContent = `01 / ${pad(feat.length)}`;

    const chips = [['all', 'Tous'], ...UNIV.map(u => [u.id, u.short.charAt(0).toUpperCase() + u.short.slice(1)]), ['perso', 'Projets perso']];
    $('.filters').innerHTML = chips
      .map(([k, v]) => [k, v, k === 'all' ? P.length : P.filter(p => tagsOf(p).includes(k)).length])
      .filter(([, , n]) => n)
      .map(([k, v, n]) => `<button type="button" class="chip${k === 'all' ? ' is-active' : ''}" data-filter="${k}" aria-pressed="${k === 'all'}">${v}<sup>${n}</sup></button>`)
      .join('');

    $('.index__list').innerHTML = P.map((p, i) => `
      <li class="irow" data-tags="${tagsOf(p).join(' ')}">
        <a class="irow__link" href="#projet-${p.id}" data-open="${p.id}" data-preview="${p.id}">
          <span class="irow__in">
            <span class="irow__n mono">${pad(i + 1)}</span>
            <span class="irow__title">${esc(p.title)}${p.isNew ? '<em>nouveau</em>' : ''}${p.wip ? '<em>en cours</em>' : ''}</span>
            <span class="irow__frame">${esc(p.frame)}</span>
            <span class="irow__year mono">${p.year}</span>
            <span class="irow__arrow">${ARROW}</span>
          </span>
        </a>
      </li>`).join('');
  }

  /* ---------- Découpage du texte ---------- */
  function splitWords(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    const words = text.split(' ');
    el.setAttribute('aria-label', text);
    el.innerHTML = words.map((w, i) => {
      const inner = i === words.length - 1 && w.endsWith('.') ? esc(w.slice(0, -1)) + '<span class="dot">.</span>' : esc(w);
      return `<span class="w" aria-hidden="true"><span class="wi">${inner}</span></span>`;
    }).join(' ');
    return $$('.wi', el);
  }

  function splitPlain(el) {
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(' ').map(w => `<span class="sw" aria-hidden="true">${esc(w)}</span>`).join(' ');
    return $$('.sw', el);
  }

  function splitChars(el) {
    const nodes = Array.from(el.childNodes);
    el.textContent = '';
    nodes.forEach(n => {
      if (n.nodeType === 3) {
        Array.from(n.textContent).forEach(c => {
          const s = document.createElement('span');
          s.className = 'ch';
          s.textContent = c === ' ' ? ' ' : c;
          el.appendChild(s);
        });
      } else el.appendChild(n);
    });
    return $$('.ch', el);
  }

  function rollify(scope = document) {
    if (!matchMedia('(hover: hover)').matches) return; // au doigt, pas de survol : le libellé reste un texte normal, qui peut passer à la ligne
    $$('[data-roll]:not([data-rolled])', scope).forEach(el => {
      const t = el.textContent.trim();
      el.dataset.rolled = '';
      el.innerHTML = `<span class="sr">${esc(t)}</span><span class="roll" aria-hidden="true">${Array.from(t).map((c, i) => {
        const ch = c === ' ' ? ' ' : esc(c);
        return `<span class="roll__c" style="--i:${i}"><span>${ch}</span><span>${ch}</span></span>`;
      }).join('')}</span>`;
    });
  }

  /* ---------- Défilement fluide ---------- */
  let lenis = null, defile = null;
  const script = f => new Promise((ok, non) => { const s = document.createElement('script'); s.src = 'assets/lib/' + f; s.onload = ok; s.onerror = () => non(new Error(f)); document.head.append(s); });
  // les deux bibliothèques du défilement, une seule fois ; sans elles, la page reste une page
  const defilement = () => defile ||= (HAS_GSAP ? Promise.all([script('ScrollTrigger.min.js'), script('lenis.min.js').catch(() => {})]) : Promise.reject()).then(() => gsap.registerPlugin(ScrollTrigger)).catch(() => { HAS_GSAP = ANIM = false; root.classList.remove('anim'); });
  function inertie() {
    if (!ANIM || CALM || !window.Lenis) return;
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  function goTo(target) {
    if (target === 0) {
      if (lenis) lenis.scrollTo(0, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
      else scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: t => 1 - Math.pow(1 - t, 4) });
    else el.scrollIntoView({ behavior: 'smooth' });
  }

  /* ---------- Ouverture : un oscilloscope qui se met sous tension, puis l'écran s'ouvre ---------- */
  const SCOPE = { t: 0, last: 0 };
  function intro() {
    const ov = $('.intro');
    window.scrollTo(0, 0);
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    const done = () => {
      try { sessionStorage.setItem('kt-intro', '1'); } catch (e) { /* navigation privée : l'intro rejouera */ }
      root.classList.remove('intro-on');
      ov && ov.remove();
      if (HAS_GSAP) ScrollTrigger.refresh();
    };
    if (!ov || !ANIM || !root.classList.contains('intro-on')) { done(); return Promise.resolve(); }

    lenis && lenis.stop();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const ready = Promise.race([document.fonts ? document.fonts.ready : wait(0), wait(1500)]);

    return ready.then(() => new Promise(resolve => {
      ScrollTrigger.refresh();
      const ly = innerHeight * 0.5, sh = Math.min(innerHeight * 0.62, 460);
      ov.style.setProperty('--ly', ly + 'px');

      // le nom, cloné à l'endroit exact du titre du hero
      const title = $('.hero__title'), tr = title.getBoundingClientRect();
      const name = title.cloneNode(true);
      name.removeAttribute('aria-label');
      name.classList.add('intro__name');
      Object.assign(name.style, { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px' });
      ov.appendChild(name);
      const chars = $$('.hero__line', name).flatMap(splitChars);
      const dot = $('.hero__dot', name);

      // tracé sur toute la largeur
      const cv = $('.intro__trace', ov), ctx = cv.getContext('2d');
      const dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const W = innerWidth, st = { sweep: 0, amp: 0, glow: 1 };
      const fEl = $('.intro__f', ov), status = $('.intro__status', ov);
      const draw = () => {
        if (performance.now() - SCOPE.last > 120) SCOPE.t += 1 / 60;   // l'oscilloscope du hero n'avance pas : on fait avancer la phase ici
        const t = SCOPE.t, A = st.amp * 0.56 * sh;
        ctx.clearRect(0, 0, W, innerHeight);
        const xEnd = W * st.sweep;
        const yAt = u => ly - A * Math.sin(u * 2.88 * Math.PI * 2);
        // grille discrète
        ctx.lineWidth = 1; ctx.strokeStyle = `rgba(252,251,248,${0.07 * st.glow})`; ctx.beginPath();
        const cols = Math.max(4, Math.round(W / 90));
        for (let i = 1; i < cols; i++) { const x = Math.round(i * W / cols) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, innerHeight); }
        ctx.stroke();
        if (xEnd > 1) {
          ctx.beginPath();
          for (let x = 0; x <= xEnd; x += 2) { const y = yAt(x / W); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.strokeStyle = `rgba(253,83,33,${0.95 * st.glow})`; ctx.lineWidth = 3; ctx.stroke();
          ctx.fillStyle = `rgba(252,251,248,${st.glow})`;
          ctx.beginPath(); ctx.arc(xEnd, yAt(xEnd / W), 5, 0, Math.PI * 2); ctx.fill();
        }
      };
      gsap.ticker.add(draw);

      const f = { v: 0 };
      const hud = $$('.intro__hud > span', ov), skip = $('.intro__skip', ov);
      const panels = $$('.intro__panel', ov);
      const heroBits = $$('.hero__meta > *, .hero__lead, .hero__ctas > *, .dock');
      gsap.set(chars, { yPercent: 160 });
      gsap.set(dot, { scale: 0 });

      const finish = () => { gsap.ticker.remove(draw); done(); lenis && lenis.start(); resolve(); };
      // sortie : la caméra 3D recule depuis l'écran ; sans 3D, l'écran s'ouvre en deux volets
      const exit = () => {
        const out = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: finish }), at = lab ? 0.75 : 0;
        out.to([...hud, skip], { opacity: 0, duration: 0.3, ease: 'power1.out' }, 0);
        if (lab) {
          const k = { v: 1 }; lab.intro(1);
          out.to([...panels, cv], { opacity: 0, duration: 0.7, ease: 'power1.inOut' }, 0.05)
            .to(k, { v: 0, duration: 2.3, ease: 'power3.inOut', onUpdate: () => lab.intro(k.v) }, 0.2);
        } else out.to(panels[0], { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 0)
          .to(panels[1], { yPercent: 100, duration: 1.1, ease: 'expo.inOut' }, 0)
          .to(st, { glow: 0, duration: 0.6, ease: 'power1.inOut' }, 0.35);
        out.to(name, { color: '#001011', duration: 0.6, ease: 'power2.inOut' }, 0.15 + at)
          .from('.nav', { yPercent: -100, duration: 1, ease: 'expo.out', clearProps: 'transform' }, 0.6 + at)
          .to(heroBits, { opacity: 1, duration: 1, ease: 'expo.out', stagger: 0.06, clearProps: 'opacity' }, 0.6 + at);
      };
      gsap.set(heroBits, { opacity: 0 });
      let left = false;
      const leave = () => { if (left) return; left = true; if (LAB && !lab) status.textContent = 'chargement du labo'; Promise.race([labReady, wait(3500)]).then(exit); };
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: leave });
      tl.to(hud, { opacity: 1, duration: 0.6, stagger: 0.06 }, 0)
        .to(skip, { opacity: 1, duration: 0.4 }, 0.4)
        .to(st, { sweep: 1, duration: 0.85, ease: 'power2.inOut' }, 0.15)
        .to(st, { amp: 1, duration: 1.1, ease: 'power2.out' }, 0.9)
        .to(f, { v: 144, duration: 1.4, ease: 'expo.out', onUpdate: () => { fEl.textContent = f.v.toFixed(3).padStart(7, '0'); } }, 0.9)
        .to(chars, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: 0.045 }, 1.0)
        .to(dot, { scale: 1, duration: 0.8, ease: 'back.out(3)' }, 1.9)
        .add(() => { status.textContent = 'signal verrouillé'; }, 2.1)
        .to({}, { duration: 0.35 }, 2.4);

      const skipTo = () => { if (!left) tl.progress(1); };
      skip.addEventListener('click', skipTo);
      ov.addEventListener('click', skipTo);
      addEventListener('keydown', skipTo, { once: true });
    }));
  }

  /* ---------- Navigation ---------- */
  let menuOpen = false;
  const navEl = $('.nav');
  const menu = $('#menu');
  const burger = $('.nav__burger');

  function openMenu() {
    menuOpen = true;
    menu.hidden = false;
    navEl.classList.add('is-menu');
    navEl.classList.remove('is-hidden');
    burger.setAttribute('aria-expanded', 'true');
    lenis && lenis.stop();
    document.body.style.overflow = 'hidden';
    if (HAS_GSAP) {
      gsap.fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.85, ease: 'expo.inOut' });
      gsap.from($$('a, .menu__foot', menu), { yPercent: 60, opacity: 0, stagger: 0.05, duration: 1, ease: 'expo.out', delay: 0.3 });
    } else menu.style.clipPath = 'none';
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    navEl.classList.remove('is-menu');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    lenis && lenis.start();
    const done = () => { menu.hidden = true; };
    if (HAS_GSAP) gsap.to(menu, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.7, ease: 'expo.inOut', onComplete: done });
    else done();
  }

  function nav() {
    const bar = $('.progress span');
    let lastY = scrollY;
    const onScroll = () => {
      const y = scrollY, max = root.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      navEl.classList.toggle('is-scrolled', y > 24);
      if (!menuOpen && Math.abs(y - lastY) > 4) {
        navEl.classList.toggle('is-hidden', y > lastY && y > 420);
        lastY = y;
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    burger.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));

    // lien actif + soulignement glissant
    const links = $$('.nav__links a');
    const ind = $('.nav__ind');
    const map = new Map(links.flatMap(a => [a.getAttribute('href').slice(1), ...(a.dataset.also || '').split(' ').filter(Boolean)].map(id => [id, a])));
    const setActive = a => {
      links.forEach(l => l.classList.toggle('is-active', l === a));
      if (!a) { ind.style.opacity = 0; return; }
      ind.style.opacity = 1;
      ind.style.width = a.offsetWidth + 'px';
      ind.style.transform = `translateX(${a.offsetLeft}px)`;
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setActive(map.get(e.target.id) || null); });
    }, { rootMargin: '-48% 0px -51% 0px' });
    $$('main > section[id]').forEach(s => io.observe(s));

    // une seule touche « ember » par écran : le bouton de la nav s'éteint
    // quand un autre bouton orange est visible
    const vis = new Set();
    const io2 = new IntersectionObserver(es => {
      es.forEach(e => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)));
      document.body.classList.toggle('ember-elsewhere', vis.size > 0);
    });
    $$('.btn-ember').filter(b => !b.classList.contains('nav__cta')).forEach(b => io2.observe(b));
  }

  /* ---------- Section sombre (projets) ---------- */
  function themeSwitch() {
    const meta = $('meta[name="theme-color"]');
    const io = new IntersectionObserver(([e]) => {
      document.body.classList.toggle('theme-dark', e.isIntersecting);
      meta.content = e.isIntersecting ? '#001011' : '#fcfbf8';
    }, { rootMargin: '-50% 0px -50% 0px' });
    io.observe($('#projets'));
  }

  /* ---------- Pastille contextuelle : « ouvrir », « voir »… à côté du pointeur, sur les médias ---------- */
  function cursor() {
    if (!FINE || !HAS_GSAP) return;
    root.classList.add('has-label', 'c-hidden');
    const lab = $('.c-label'), labTxt = $('.c-label span');
    let mx = innerWidth / 2, my = innerHeight / 2, lx = mx, ly = my, on = false;
    addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; root.classList.remove('c-hidden'); }, { passive: true });
    document.addEventListener('mouseleave', () => root.classList.add('c-hidden'));
    gsap.ticker.add(() => {
      if (!on && Math.abs(mx - lx) < 0.5 && Math.abs(my - ly) < 0.5) return;
      lx += (mx - lx) * 0.22; ly += (my - ly) * 0.22;
      lab.style.transform = `translate3d(${lx.toFixed(1)}px,${ly.toFixed(1)}px,0)`;
    });
    document.addEventListener('mouseover', e => {
      const t = e.target.closest('[data-cursor]');
      on = !!t;
      if (t) labTxt.textContent = t.dataset.cursor;
      root.classList.toggle('c-lab', on);
    });
  }

  /* ---------- Boutons magnétiques ---------- */
  function magnetic() {
    if (!FINE || !ANIM) return;
    $$('[data-magnetic]').forEach(el => {
      const k = parseFloat(el.dataset.magnetic) || 0.3;
      const xTo = gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.9, ease: 'power3.out' });
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * k);
        yTo((e.clientY - r.top - r.height / 2) * k);
      });
      el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
    });
  }

  /* ---------- Cartes « offre » : remplissage depuis le point d'entrée ---------- */
  function spots() {
    $$('[data-spot]').forEach(el => {
      const set = e => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', e.clientX - r.left + 'px');
        el.style.setProperty('--my', e.clientY - r.top + 'px');
      };
      el.addEventListener('pointerenter', set);
      el.addEventListener('pointerleave', set);
    });
  }

  /* ---------- Apparitions au scroll ---------- */
  // Révèle les éléments dès qu'ils atteignent le bas de l'écran — y compris ceux
  // qu'un saut de scroll (lien d'ancre, barre de défilement) a fait dépasser.
  function revealer(els, onReveal) {
    let pending = els.slice(), raf = 0;
    const check = () => {
      raf = 0;
      const lim = innerHeight * 0.92;
      const atEnd = scrollY + innerHeight >= root.scrollHeight - 4;
      let k = 0;
      // texte épinglé dans une salle : il ne remonte pas, c'est l'arrivée de la salle qui le dévoile
      const topOf = el => { const r = root.classList.contains('lab-on') && el.closest('.room__in'); return r ? r.getBoundingClientRect().top + innerHeight * 0.45 : el.getBoundingClientRect().top; };
      pending = pending.filter(el => {
        if (!atEnd && topOf(el) >= lim) return true;
        onReveal(el, Math.min(k++, 6) * 0.08);
        return false;
      });
    };
    const schedule = () => { if (!raf && pending.length) raf = requestAnimationFrame(check); };
    return schedule;
  }

  function reveals() {
    if (!ANIM) return;
    const schedule = revealer($$('[data-reveal]'), (el, d) => {
      el.style.setProperty('--d', d + 's');
      el.classList.add('is-in');
    });
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    schedule();
  }

  function scrollAnims() {
    // titres : mots qui montent (dans une salle épinglée, dès que la salle arrive)
    const when = (el, start) => { const room = LAB && el.closest('.room'); return room ? { trigger: room, start: 'top 55%' } : { trigger: el, start }; };
    $$('[data-split]').forEach(el => {
      gsap.from($$('.wi', el), { yPercent: 105, duration: 1.3, ease: 'power4.out', stagger: 0.045, scrollTrigger: when(el, 'top 88%') });
    });

    // déclaration du profil : les mots s'allument au fil du scroll
    $$('[data-scrub-text]').forEach(el => {
      gsap.fromTo(splitPlain(el), { opacity: 0.12 }, {
        opacity: 1, ease: 'none', stagger: 0.1,
        scrollTrigger: LAB && el.closest('.room') ? { trigger: el.closest('.room'), start: 'top 55%', end: 'top 2%', scrub: 0.6 } : { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 }
      });
    });

    // portrait : rideau + parallaxe
    $$('[data-img-reveal]').forEach(fig => {
      gsap.fromTo(fig, { clipPath: 'inset(100% 0% 0% 0% round 20px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: fig, start: 'top 80%' } });
      gsap.from($('img', fig), { scale: 1.4, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: fig, start: 'top 80%' } });
    });
    if (!CALM) $$('[data-parallax]').forEach(el => {
      gsap.fromTo(el, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    // compteurs
    $$('[data-count]').forEach(el => {
      const end = parseFloat(el.dataset.count), o = { v: 0 };
      el.textContent = '0';
      ScrollTrigger.create({
        trigger: el, start: 'top 92%', once: true,
        onEnter: () => gsap.to(o, { v: end, duration: 2.2, ease: 'expo.out', onUpdate: () => { el.textContent = Math.round(o.v); } })
      });
    });

    // entrée : le texte s'efface pendant que l'appareil part vers le haut
    gsap.to('.hero__col', { yPercent: LAB ? -14 : 0, opacity: LAB ? 0.2 : 1, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    // offres
    gsap.from('.offer', { y: 40, opacity: 0, duration: 1.2, ease: 'power3.out', stagger: 0.1, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.offers', start: 'top 85%' } });

    // frise chronologique : le trait se remplit
    $$('.tl').forEach(tl => {
      gsap.fromTo($('.tl__fill', tl), { height: '0%' }, { height: '100%', ease: 'none', scrollTrigger: { trigger: tl, start: 'top 70%', end: 'bottom 70%', scrub: 0.5 } });
    });

    // accordéon univers
    gsap.from('.acc__item', { y: 40, opacity: 0, duration: 1.2, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity', scrollTrigger: { trigger: '.acc', start: 'top 85%' } });

    // contact : grandes lettres
    gsap.from($$('.contact__big .ch, .contact__big .ember-dot'), { yPercent: 110, duration: 1.4, ease: 'expo.out', stagger: 0.025, scrollTrigger: when($('.contact__big'), 'top 85%') });

  }

  /* ---------- Entrée : l'oscilloscope réglable, puis la visite 3D (assets/js/lab) ---------- */
  let lab = null, labReady = Promise.resolve(null);
  function osc() {
    const dock = $('.dock'); if (!dock) return;
    const url = f => new URL('assets/js/lab/' + f, document.baseURI).href;
    const core = import(url('scope-core.js')).then(m => { const s = new m.Scope(); m.dock(dock, s); return s; });
    // à plat : l'écran seul, avec les mêmes réglages
    const flat = s => {
      const box = $('.osc__flat'); let vis = true;
      box.appendChild(s.c);
      new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(box);
      tick(() => { if (vis && !document.hidden) s.draw(performance.now()); });
    };
    if (!LAB) { core.then(flat).catch(() => {}); return; }
    // 3D impossible (réseau, pilote graphique) : le site revient à plat, sans rien perdre
    const giveUp = (err, api) => {
      console.info('[visite 3D] indisponible, le site reste à plat :', err && err.message);
      lab = null; root.classList.remove('lab-on');
      if (caseOpen) renderCase(caseIdx); // fiche ouverte : même projet, version sans 3D
      if (api) api.st.c.remove();
      core.then(flat).catch(() => {});
      if (HAS_GSAP) ScrollTrigger.refresh();
      return null;
    };
    const boot = () => Promise.all([core, import(url('index.js'))])
      .then(([scope, m]) => m.boot({ scope, P, calm: CALM, tick, open: id => openCase(id), go: h => goTo(h) }))
      .then(api => { lab = api; api.st.onDead = () => giveUp(new Error('contexte graphique perdu'), api); return api; })
      .catch(e => giveUp(e));
    labReady = boot();
  }

  /* ---------- Le Vogue Merry : la visite à la première personne d'un robot (assets/js/monde) ---------- */
  function monde() {
    const hote = $('#monde');
    $$('[data-monde]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); range('kt-mode', null); location.assign(location.pathname); }));
    if (!MONDE) { hote.remove(); return; }
    let visite = null, sorti = false; const fin = new AbortController();
    // retour à la lecture : la scène libère la carte graphique, puis le site reprend à l'endroit demandé
    // seul le choix du visiteur est retenu : après une panne ou un chargement coupé, la visite sera reproposée
    const lire = async (ancre, panne) => {
      if (sorti) return; sorti = true; fin.abort(); if (visite) visite.fermer(); if (!panne) range('kt-mode', 'lecture');
      if (caseOpen) closeCase();
      await defilement(); root.classList.remove('monde-on'); batir(); hote.remove(); await intro(); if (caseOpen) lenis && lenis.stop();
      const t = ancre && ancre !== '#hero' && $(ancre); if (t) { lenis ? lenis.scrollTo(t, { immediate: true, force: true }) : t.scrollIntoView(); }
      $('.nav__logo').focus({ preventScroll: true });
    };
    $('.m-porte__lire', hote).addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); lire('#hero'); });
    import(new URL('assets/js/monde/monde.js', document.baseURI).href)
      .then(m => m.ouvrir({ hote, calme: CALM, fin, dossier: id => openCase(id), lire }))
      .then(v => { visite = v; if (sorti && v) v.fermer(); if (v && /^(localhost|127\.)/.test(location.hostname)) window.visite = v; })      // banc d'essai, en local seulement
      .catch(e => { console.info('[Vogue Merry] indisponible, place à la lecture :', e && e.message); lire('#hero', true); });
  }

  /* ---------- Plan de la visite : les salles, et la visite guidée ---------- */
  function plan() {
    if (!LAB) return;
    const R = [['#hero', 'oscilloscope'], ['#profil', 'profil'], ['.circuit', 'carte KT-26'], ['#projets', 'projets'], ['#univers', 'univers'], ['#competences', 'compétences'], ['#certifications', 'certifications'], ['#parcours', 'parcours'], ['#engagement', 'engagement'], ['#passions', 'passions'], ['#cv', 'cv'], ['#contact', 'contact']];
    const el = document.createElement('nav'); el.className = 'plan'; el.setAttribute('aria-label', 'Plan de la visite');
    el.innerHTML = R.map(([s, n], i) => `<a href="${s[0] === '#' ? s : '#top'}" data-i="${i}"><span>${n}</span></a>`).join('') + (lenis ? '<button type="button" aria-pressed="false" aria-label="Visite guidée"><span>visite guidée</span></button>' : '');
    document.body.appendChild(el);
    const at = R.map(([s]) => $(s)), links = $$('a', el), btn = $('button', el);
    const topOf = i => (at[i].closest('.pin-spacer') || at[i]).getBoundingClientRect().top + scrollY;
    let raf = 0, cur = -1, on = false, timer = 0;
    const mark = () => { raf = 0; let k = 0; at.forEach((a, i) => { if ((a.closest('.pin-spacer') || a).getBoundingClientRect().top <= innerHeight * 0.5) k = i; }); if (k !== cur) { cur = k; links.forEach((l, i) => l.setAttribute('aria-current', i === k)); } };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(mark); }, { passive: true }); mark();
    el.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); e.stopPropagation(); stop(); const y = topOf(+a.dataset.i); lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo({ top: y }); });
    // guidée : on entre dans chaque salle, on la traverse lentement, puis on passe à la suivante
    const stop = () => { if (!on) return; on = false; clearTimeout(timer); btn.setAttribute('aria-pressed', 'false'); if (lenis) lenis.scrollTo(scrollY, { immediate: true }); };
    const run = i => {
      if (!on) return;
      if (i >= R.length) return stop();
      const y = topOf(i), more = R[i][0] === '.circuit' ? at[i].closest('.pin-spacer').offsetHeight - innerHeight : i ? innerHeight * 0.55 : 0, slow = R[i][0] === '.circuit' ? 8 : 5;
      lenis.scrollTo(y, { duration: 1.8, easing: u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2) });
      timer = setTimeout(() => { if (!on) return; if (more) lenis.scrollTo(y + more, { duration: slow, easing: u => u }); timer = setTimeout(() => run(i + 1), more ? slow * 1000 : 3000); }, 1900);
    };
    if (btn) btn.addEventListener('click', () => { if (on) return stop(); on = true; btn.setAttribute('aria-pressed', 'true'); run(Math.min(cur, R.length - 1)); });
    ['wheel', 'touchstart', 'keydown'].forEach(t => addEventListener(t, e => { if (on && !el.contains(e.target)) stop(); }, { passive: true }));
  }

  /* ---------- Interlude : une carte électronique qui s'assemble au scroll ----------
     Dessinée d'abord en SVG (repli). Dès que possible, la version WebGL
     (assets/js/board3d.js, three.js) prend le relais, pilotée par le même scroll. */
  function circuit() {
    const sec = $('.circuit'), svg = $('.circuit__svg');
    if (!sec || !svg || !window.buildPCB) return;
    const pcb = window.buildPCB(svg);
    // sur mobile : plan rapproché sur le microcontrôleur
    const narrow = matchMedia('(max-width: 900px)');
    const frame = () => svg.setAttribute('viewBox', narrow.matches ? '400 110 800 680' : '0 0 1600 900');
    frame();
    narrow.addEventListener('change', frame);
    const pct = $('.circuit__pct'), stepEl = $('.circuit__step');
    const glowPwr = $('.pcb-glow--pwr', svg);
    const POWER = 5.45, END = POWER + 0.9;
    // étapes du SVG (secondes de sa timeline → progression) ; la 3D fournit les siennes
    const STEPS = [[0, 'substrat'], [0.7, 'gravure du cuivre'], [2.3, 'vernis & sérigraphie'], [3.1, 'placement des CMS'], [POWER, 'mise sous tension']].map(([t, l]) => [t / END, l]);
    let gl = null, prog = 0;

    const hud = p => {
      pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
      let label = '';
      (gl ? gl.steps : STEPS).forEach(([at, l]) => { if (p >= at) label = l; });
      if (stepEl.textContent !== label) stepEl.textContent = label;
    };
    const hint = $('.circuit__hint');
    if (hint) hint.textContent = `${FINE ? 'Survolez' : 'Touchez'} un composant pour l’identifier. Le bouton SW1 redémarre la carte.`;

    // vue 3D : chargée une fois, au repos après l'intro, ou plus tôt si la section approche
    const canvas = $('.circuit__gl');
    let started = false;
    const go = () => {
      if (started || !canvas || !pcb.data) return;
      started = true;
      if (!LAB) { canvas.remove(); return; }
      import(new URL('assets/js/board3d.js', document.baseURI).href)
        .then(m => m.mount(canvas, pcb.data, {
          calm: CALM,
          tip: $('.circuit__tip'),
          onPower: (on, rebooting) => { if (rebooting) stepEl.textContent = 'redémarrage'; else hud(prog); }
        }))
        .then(api => { gl = api; gl.setProgress(prog); hud(prog); sec.classList.add('is-3d'); })
        .catch(err => { console.info('[KT-26] vue 3D indisponible, la carte reste en SVG :', err && err.message); canvas.remove(); });
    };
    if (canvas) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '120% 0px' });
      io.observe(sec);
      const idle = window.requestIdleCallback || (f => setTimeout(f, 300));
      const whenFree = () => (root.classList.contains('intro-on') ? setTimeout(whenFree, 500) : idle(go, { timeout: 3000 }));
      if (document.readyState === 'complete') setTimeout(whenFree, 600);
      else addEventListener('load', () => setTimeout(whenFree, 600), { once: true });
    }

    if (!ANIM) {
      prog = 1;
      svg.classList.add('is-on');
      pcb.leds[0].setAttribute('opacity', 1);
      glowPwr.style.opacity = 0.85;
      hud(1);
      return;
    }

    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const lines = [...pcb.clear, ...pcb.traces], n = pcb.traces.length;
    const order = pcb.traces.map(() => rnd());
    lines.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = `${L} ${L}`; p.style.strokeDashoffset = L; });
    gsap.set(pcb.traces, { stroke: '#d38f4c' });
    gsap.set([pcb.pads, pcb.vias, pcb.silk], { opacity: 0 });
    gsap.set(pcb.parts, { opacity: 0, y: -60, scale: 1.15, transformOrigin: '50% 50%' });

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
    tl.fromTo(svg, { rotationX: 42, scale: 0.84, y: 60, opacity: 0, transformPerspective: 1600, transformOrigin: '50% 60%' },
      { rotationX: 0, scale: 1, y: 0, opacity: 1, duration: 1, ease: 'power2.out' }, 0)
      .to(pcb.pads, { opacity: 1, duration: 0.3 }, 0.6)
      .to(lines, { strokeDashoffset: 0, duration: 0.9, stagger: i => order[i % n] * 0.7 }, 0.75)
      .to(pcb.vias, { opacity: 1, duration: 0.3 }, 2.0)
      .to(pcb.traces, { stroke: '#1d3336', duration: 0.5 }, 2.35)
      .to(pcb.silk, { opacity: 1, duration: 0.5 }, 2.5)
      .to(pcb.parts, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power3.out', stagger: 0.045 }, 3.1)
      .to(pcb.leds[0], { opacity: 1, duration: 0.12 }, POWER)
      .to(glowPwr, { opacity: 0.85, duration: 0.2 }, POWER)
      .to({}, { duration: 0.7 }, POWER + 0.2);

    // un seul pilote pour les deux rendus : la progression du scroll
    const drive = { p: 0 };
    const update = () => {
      prog = drive.p;
      if (gl) gl.setProgress(prog);
      else { tl.progress(prog); svg.classList.toggle('is-on', tl.time() >= POWER); }
      hud(prog);
    };
    ScrollTrigger.create({
      animation: gsap.to(drive, { p: 1, duration: 1, ease: 'none', onUpdate: update }),
      trigger: sec, start: 'top top', end: '+=190%', pin: true, scrub: 0.6
    });

    // impulsions orange sur les bus (version SVG), une fois la carte alimentée
    const NSV = 'http://www.w3.org/2000/svg';
    const sparks = Array.from({ length: 22 }, (_, k) => {
      const p = pcb.sparkPaths[k % pcb.sparkPaths.length];
      const c = document.createElementNS(NSV, 'circle');
      c.setAttribute('r', 3.6); c.setAttribute('class', 'pcb-spark'); c.setAttribute('opacity', 0);
      pcb.fx.appendChild(c);
      return { p, c, len: p.getTotalLength(), t: rnd(), sp: 0.004 + rnd() * 0.006, vis: false };
    });
    let visible = false;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(sec);
    gsap.ticker.add(() => {
      if (!visible || gl) return;
      const on = svg.classList.contains('is-on');
      sparks.forEach(s => {
        if (!on) { if (s.vis) { s.c.setAttribute('opacity', 0); s.vis = false; } return; }
        s.t = (s.t + s.sp) % 1;
        const q = s.p.getPointAtLength(s.t * s.len);
        s.c.setAttribute('cx', q.x.toFixed(1));
        s.c.setAttribute('cy', q.y.toFixed(1));
        const f = s.t < 0.08 ? s.t / 0.08 : s.t > 0.92 ? (1 - s.t) / 0.08 : 1;
        s.c.setAttribute('opacity', (f * 0.95).toFixed(2));
        s.vis = true;
      });
    });

    // légère inclinaison à la souris (version SVG ; la 3D a sa propre parallaxe)
    if (FINE) {
      const stage = $('.circuit__stage');
      gsap.set(stage, { transformPerspective: 1600 });
      const rx = gsap.quickTo(stage, 'rotationX', { duration: 1.4, ease: 'power3' });
      const ry = gsap.quickTo(stage, 'rotationY', { duration: 1.4, ease: 'power3' });
      sec.addEventListener('mousemove', e => {
        if (gl) return;
        ry((e.clientX / innerWidth - 0.5) * 6);
        rx(-(e.clientY / innerHeight - 0.5) * 5);
      });
    }
  }

  /* ---------- Projets : défilement horizontal épinglé ---------- */
  function hscroll() {
    const cards = $$('.pcard');
    if (FINE) {
      cards.forEach(c => {
        const m = $('.pcard__media', c);
        gsap.set(m, { transformPerspective: 900 });
        const rx = gsap.quickTo(m, 'rotationX', { duration: 0.8, ease: 'power3' });
        const ry = gsap.quickTo(m, 'rotationY', { duration: 0.8, ease: 'power3' });
        c.addEventListener('mousemove', e => {
          const r = m.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 6);
          rx(-((e.clientY - r.top) / r.height - 0.5) * 5);
        });
        c.addEventListener('mouseleave', () => { rx(0); ry(0); });
      });
    }

    const mm = gsap.matchMedia();
    mm.add('(min-width: 901px)', () => {
      const wrap = $('.hscroll'), track = $('.hscroll__track');
      const bar = $('.hscroll__bar span'), count = $('.hscroll__count');
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      const tween = gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: wrap, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.9,
          invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: self => {
            bar.style.transform = `scaleX(${self.progress})`;
            count.textContent = `${pad(Math.min(cards.length, Math.round(self.progress * (cards.length - 1)) + 1))} / ${pad(cards.length)}`;
          }
        }
      });
      // au clavier : la bande défile jusqu'à la carte qui reçoit le focus
      cards.forEach(c => c.addEventListener('focus', () => {
        if (!c.matches(':focus-visible')) return;
        const s = tween.scrollTrigger, k = Math.min(1, Math.max(0, (c.offsetLeft - innerWidth * 0.3) / dist())), y = s.start + k * (s.end - s.start);
        lenis ? lenis.scrollTo(y, { duration: 0.8 }) : scrollTo({ top: y });
      }));
      if (!CALM) cards.forEach(c => {
        gsap.fromTo($('.pcard__par', c), { xPercent: 7 }, { xPercent: -7, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      });
      gsap.from(cards, { y: 60, opacity: 0, duration: 1.3, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity', scrollTrigger: { trigger: wrap, start: 'top 70%' } });
    });
    mm.add('(max-width: 900px)', () => {
      cards.forEach(c => gsap.from(c, { y: 40, opacity: 0, duration: 1.1, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: c, start: 'top 90%' } }));
    });
  }

  /* ---------- Index : filtres + aperçu qui suit la souris ---------- */
  function indexList() {
    const list = $('.index__list'), rows = $$('.irow', list);
    $('.filters').addEventListener('click', e => {
      const b = e.target.closest('.chip');
      if (!b) return;
      const f = b.dataset.filter;
      $$('.chip').forEach(c => { const on = c === b; c.classList.toggle('is-active', on); c.setAttribute('aria-pressed', on); });
      rows.forEach(r => {
        const hide = f !== 'all' && !r.dataset.tags.split(' ').includes(f);
        r.classList.toggle('is-hidden', hide);
        $('a', r).tabIndex = hide ? -1 : 0;
      });
      if (HAS_GSAP) setTimeout(() => ScrollTrigger.refresh(), 800);
    });

    if (!FINE || !HAS_GSAP) return;
    const prev = $('.hover-preview'), inner = $('.hover-preview__inner'), imgs = {};
    let loaded = false, mx = 0, my = 0, px = 0, py = 0, active = null;
    const st = { s: 0.6, o: 0 };
    const load = () => {
      if (loaded) return;
      loaded = true;
      P.forEach(p => { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.src = src(p.cover, 'sm'); inner.appendChild(i); imgs[p.id] = i; });
    };
    list.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
    list.addEventListener('mouseenter', e => { load(); px = mx = e.clientX; py = my = e.clientY; gsap.to(st, { s: 1, o: 1, duration: 0.7, ease: 'expo.out', overwrite: true }); });
    list.addEventListener('mouseleave', () => gsap.to(st, { s: 0.6, o: 0, duration: 0.45, ease: 'power3.out', overwrite: true }));
    rows.forEach(r => r.addEventListener('mouseenter', () => {
      load();
      const img = imgs[$('a', r).dataset.preview];
      if (img === active) return;
      active && active.classList.remove('is-active');
      active = img;
      active.classList.add('is-active');
    }));
    gsap.ticker.add(() => {
      if (st.o === 0) { prev.style.opacity = 0; return; }
      const dx = mx - px;
      px += dx * 0.12; py += (my - py) * 0.12;
            prev.style.opacity = st.o;
      prev.style.transform = `translate3d(${px}px,${py}px,0) translate(6%,-58%) scale(${st.s.toFixed(3)})`;
    });
  }

  /* ---------- Terminal SQL / Python ---------- */
  const TERM = [
    ['c', 'MariaDB [northwind]> ', 'SELECT c.CategoryName, COUNT(*) AS nombre,'],
    ['c', '    -> ', 'MIN(p.Price) AS min, MAX(p.Price) AS max'],
    ['c', '    -> ', 'FROM Products p JOIN Categories c USING (CategoryID)'],
    ['c', '    -> ', 'GROUP BY c.CategoryName;'],
    ['o', '+----------------+--------+-----+-----+'],
    ['o', '| CategoryName   | nombre | min | max |'],
    ['o', '+----------------+--------+-----+-----+'],
    ['o', '| Beverages      |     12 |   5 | 264 |'],
    ['o', '| Condiments     |     12 |  10 |  44 |'],
    ['o', '| Confections    |     13 |   9 |  81 |'],
    ['o', '| Dairy Products |     10 |   3 |  55 |'],
    ['o', '| Grains/Cereals |      7 |   7 |  38 |'],
    ['o', '| Meat/Poultry   |      6 |   7 | 124 |'],
    ['o', '| Produce        |      5 |  10 |  53 |'],
    ['o', '| Seafood        |     12 |   6 |  63 |'],
    ['o', '+----------------+--------+-----+-----+'],
    ['o', '8 rows in set (0.00 sec)', 'hl'],
    ['o', ''],
    ['c', 'but@debian:~$ ', 'python3 produits03.py'],
    ['o', '================================='],
    ['o', '          MENU PRODUITS'],
    ['o', ' 0 - Quitter'],
    ['o', ' 1 - Lister les catégories'],
    ['o', ' 2 - Lister les produits d’une catégorie'],
    ['o', ' 3 - Rechercher les produits par leur nom'],
    ['o', ' 4 - Statistiques de ventes par année'],
    ['c', '                   Choix : ', '4'],
    ['c', ' ID produit : ', '38'],
    ['o', ' Statistiques annuelles — Côte de Blaye', 'hl'],
    ['o', ' Année Mois : Chiffre'],
    ['o', '  1996   10 : 36960 €'],
    ['o', '  1997    1 : 26136 €']
  ];
  const TERM_BAR = '<div class="term__bar"><i></i><i></i><i></i><span class="mono">but@debian — northwind</span><button type="button" class="term__replay mono">rejouer</button></div><div class="term__body mono"></div>';

  function mountTerminal(term, rootEl = null) {
    if (!term) return null;
    const body = $('.term__body', term);
    let run = 0, started = false;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const kw = s => esc(s).replace(/\b(SELECT|FROM|JOIN|USING|GROUP BY|AS|COUNT|MIN|MAX|python3)\b/g, '<span class="kw">$1</span>');
    async function play() {
      const id = ++run;
      body.innerHTML = '';
      const caret = document.createElement('span');
      caret.className = 'term__caret';
      for (const [type, a, b] of TERM) {
        if (id !== run) return;
        const line = document.createElement('div');
        line.className = 'l';
        body.appendChild(line);
        if (type === 'c') {
          line.innerHTML = `<span class="pr">${esc(a)}</span><span class="cmd"></span>`;
          const cmd = line.lastChild;
          line.appendChild(caret);
          for (const ch of b) {
            if (id !== run) return;
            cmd.textContent += ch;
            await sleep(12 + Math.random() * 34);
          }
          cmd.innerHTML = kw(b);
          await sleep(240);
        } else {
          line.textContent = a;
          if (b === 'hl') line.classList.add('hl');
          await sleep(40);
        }
        body.scrollTop = body.scrollHeight;
      }
      const end = document.createElement('div');
      end.className = 'l';
      end.innerHTML = '<span class="pr">but@debian:~$ </span>';
      end.appendChild(caret);
      body.appendChild(end);
      body.scrollTop = body.scrollHeight;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !started) { started = true; play(); io.disconnect(); }
    }, { root: rootEl, threshold: 0.3 });
    io.observe(term);
    $('.term__replay', term).addEventListener('click', play);
    return { stop: () => { run++; io.disconnect(); } };
  }

  /* ---------- Extraits de code (coloration C / Arduino) ---------- */
  const C_TOK = /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*")|(#\w+)|\b(void|bool|uint8_t|uint16_t|uint32_t|const|if|else|for|return|typedef|struct)\b|\b(0x[0-9A-Fa-f]+|\d+(?:UL)?)\b/g;
  const hlC = s => {
    let out = '', last = 0;
    s.replace(C_TOK, (m, com, str, pre, kw, num, at) => {
      out += esc(s.slice(last, at));
      const cls = com ? 'com' : str ? 'str' : pre ? 'pre' : kw ? 'kw' : 'num';
      out += `<span class="${cls}">${esc(m)}</span>`;
      last = at + m.length;
      return m;
    });
    return out + esc(s.slice(last));
  };
  const codeHTML = c => `
    <figure class="code" data-cr>
      <div class="term__bar"><i></i><i></i><i></i><span class="mono">robot2wd.ino — ${esc(c.file)}</span></div>
      <pre class="code__body mono"><code>${hlC(c.src)}</code></pre>
      <figcaption class="code__cap mono">${esc(c.label)}</figcaption>
    </figure>`;

  /* ---------- Étude de cas (fenêtre projet) ---------- */
  const caseEl = $('#case'), caseScroll = $('.case__scroll'), caseContent = $('.case__content'), caseBar = $('.case__bar');
  let caseOpen = false, caseIdx = -1, lastFocus = null, caseCleanup = [];

  function caseHTML(p, i) {
    const n = P.length, next = P[(i + 1) % n];
    const isSvg = /\.svg$/.test(p.cover) || p.coverFit === 'contain'; // schémas et courbes : affichés en entier
    const tags = arr => arr.map(t => `<span class="tag">${esc(t)}</span>`).join('');
    const figs = (p.figures || []).map(f => `
      <div class="fig" data-cr>
        <span class="fig__v">${f.p || ''}<span data-cnt="${f.v}" data-dec="${f.d || 0}">${fmt(f.v, f.d)}</span>${f.u ? `<small>${esc(f.u)}</small>` : ''}</span>
        <span class="fig__l">${esc(f.l)}</span>
      </div>`).join('');
    const stops = lab && lab.stops(p.id);
    const cat = `<p class="case__cat mono"><span>${esc(labelOf(p))}</span></p>`;
    const meta = `<dl class="case__meta">
          <div><dt>année</dt><dd>${esc(p.year)}</dd></div>
          <div><dt>cadre</dt><dd>${esc(p.frame)}</dd></div>
          <div><dt>période</dt><dd>${esc(p.duration)}</dd></div>
          <div><dt>rôle</dt><dd>${esc(p.role)}</dd></div>
        </dl>`;
    return `${stops ? `
      <section class="tour3d" style="height:${100 + stops.length * 62}svh" aria-label="Visite 3D du projet">
        <div class="tour3d__pin">
          <div class="tour3d__view"><div class="tour3d__slot"></div></div>
          <div class="tour3d__txt"><div class="wrap">
            <div class="tour3d__stop is-on">${cat}<h2 class="case__title" id="case-title">${esc(p.title)}</h2><p class="tour3d__short">${esc(p.short)}</p></div>
            ${stops.map(([h, d]) => `<div class="tour3d__stop"><h3 class="tour3d__h">${esc(h)}</h3><p class="tour3d__p" style="margin-top:14px">${esc(d)}</p></div>`).join('')}
            <div class="tour3d__dots no3d">${[p.title, ...stops.map(s => s[0])].map((n2, k) => `<button type="button" aria-label="Étape ${k + 1} : ${esc(n2)}" aria-current="${!k}"></button>`).join('')}<a class="tour3d__skip" href="#case-after" data-skip3d>aller au dossier</a></div>
          </div></div>
        </div>
      </section>
      <div class="case__after wrap" id="case-after">${meta}</div>` : `
      <header class="case__head wrap">
        <p class="case__cat mono"><span>${esc(labelOf(p))}</span>${p.isNew ? `<span class="badge-new mono">${p.isNew === true ? 'nouveau · BUT 3' : esc(p.isNew)}</span>` : ''}${p.wip ? '<span class="badge-new mono">en cours</span>' : ''}</p>
        <h2 class="case__title" id="case-title">${esc(p.title)}</h2>
        <dl class="case__meta">
          <div><dt>année</dt><dd>${esc(p.year)}</dd></div>
          <div><dt>cadre</dt><dd>${esc(p.frame)}</dd></div>
          <div><dt>période</dt><dd>${esc(p.duration)}</dd></div>
          <div><dt>rôle</dt><dd>${esc(p.role)}</dd></div>
        </dl>
      </header>`}
      <figure class="case__cover${isSvg ? ' case__cover--svg' : ''}" data-lb="0" data-cursor="zoom">
        <div class="case__cover-par"><img src="${src(p.cover)}" alt="${esc(p.alt || '')}"></div>
      </figure>
      ${p.schema ? `
      <section class="case__schema wrap" aria-label="${esc(p.schema.title)}">
        <div class="case__schema-head" data-cr>
          <h3 class="case__schema-title">${esc(p.schema.title)}</h3>
          <p class="case__schema-note">${esc(p.schema.note)}</p>
        </div>
        <div class="case__folios">${p.schema.folios.map((f, k) => `
          <figure class="folio" data-slb="${k}" data-cursor="zoom" data-cr>
            <span class="folio__frame"><img src="${src(f.src)}" alt="${esc(f.cap)}" loading="lazy" decoding="async"></span>
            <figcaption><span class="mono">folio ${k + 1} / ${p.schema.folios.length}</span>${esc(f.cap.replace(/^Folio \d+ · /, ''))}</figcaption>
          </figure>`).join('')}
        </div>
      </section>` : ''}
      <div class="wrap case__grid">
        <aside class="case__aside">
          ${figs ? `<p class="mono case__aside-title" data-cr>en chiffres</p>${figs}` : `<p class="mono case__aside-title" data-cr>outils</p><div class="tags" data-cr>${tags(p.tools)}</div>`}
        </aside>
        <div class="case__main">
          <h3 data-cr>contexte</h3>
          <p class="case__context" data-cr>${esc(p.context)}</p>
          <h3 data-cr>missions</h3>
          <ol class="case__missions">${p.missions.map((m, k) => `<li data-cr><span class="mono">${pad(k + 1)}</span><span>${esc(m)}</span></li>`).join('')}</ol>
          ${p.learned ? `<h3 data-cr>ce que j’ai appris</h3>
          <div class="learn">
            <div class="learn__row learn__head mono" data-cr><span>problème rencontré</span><span>solution</span></div>${p.learned.map((l, k) => `
            <div class="learn__row" data-cr><span class="learn__pb"><span class="mono">${pad(k + 1)}</span><span>${esc(l.pb)}</span></span><span class="learn__fix">${esc(l.fix)}</span></div>`).join('')}
          </div>` : ''}
          <h3 data-cr>acquis</h3>
          <div class="tags" data-cr>${tags(p.skills)}</div>
          ${figs ? `<h3 data-cr>outils</h3><div class="tags" data-cr>${tags(p.tools)}</div>` : ''}
          ${p.code ? `<h3 data-cr>extraits de code</h3>${p.code.map(codeHTML).join('')}${p.codeNote ? `<p class="code__note" data-cr>${esc(p.codeNote)}</p>` : ''}` : ''}
          ${p.terminal ? `<h3 data-cr>démo</h3><div class="term case__term" data-cr>${TERM_BAR}</div>` : ''}
          ${p.docs && p.docs.length ? `<h3 data-cr>documents</h3><div class="case__docs" data-cr>${p.docs.map(d => `
            <a class="pill" href="${esc(d.href)}" target="_blank" rel="noopener"><span class="pill__icon">${ARROW}${ARROW}</span><span data-roll>${esc(d.label)}</span></a>`).join('')}</div>` : ''}
        </div>
      </div>
      ${p.film ? `
      <section class="case__filmsec" aria-label="Vidéo de présentation">
        <div class="wrap case__gallery-head"><h3 class="mono">en vidéo — ${esc(p.film.length)}</h3><span class="mono">sans son · sous-titrée</span></div>
        <div class="wrap">
          <figure class="case__film" data-cr><video src="${esc(p.film.src)}" poster="${esc(p.film.poster)}" controls playsinline preload="none"></video></figure>
          <p class="case__film-cap" data-cr>${esc(p.film.label)}</p>
        </div>
      </section>` : ''}
      ${p.live ? `
      <section class="case__livesec" aria-label="${esc(p.live.title)}">
        <div class="wrap case__gallery-head"><h3 class="mono">${esc(p.live.title)}</h3><a class="mono" href="${esc(p.live.src)}" target="_blank" rel="noopener">plein écran ↗</a></div>
        <div class="wrap">
          <figure class="case__live" data-cr><iframe src="${esc(p.live.src)}" title="${esc(p.live.title)}" loading="lazy"></iframe></figure>
          <p class="case__film-cap" data-cr>${esc(p.live.note)}</p>
        </div>
      </section>` : ''}
      ${p.videos ? `
      <section class="case__reels" aria-label="Vidéos">
        <div class="wrap case__gallery-head"><h3 class="mono">en vidéo — ${p.videos.length} séquences</h3><span class="mono">lecture automatique, sans son</span></div>
        <div class="wrap case__reels-row">${p.videos.map(reelHTML).join('')}${p.videosNote ? `<p class="case__reels-note" data-cr>${esc(p.videosNote)}</p>` : ''}</div>
      </section>` : ''}
      ${memHTML(p)}
      <a class="case__next" href="#projet-${next.id}" data-next="${next.id}" data-cursor="suivant">
        <span class="case__next-in">
          <span><span class="mono">projet suivant — ${pad(((i + 1) % n) + 1)} / ${pad(n)}</span><span class="case__next-title">${esc(next.title)}</span></span>
          <span class="case__next-img"><img src="${src(next.cover, 'sm')}" alt="" loading="lazy"></span>
        </span>
      </a>`;
  }

  /* tout ce qui prouve le projet, dans le même ordre que dans la visite : films, photos, schémas */
  const court = f => f.split('/').pop().replace(/\.\w+$/, '');
  const preuves = p => [
    ...(p.film ? [{ film: p.film.src, i: p.film.poster, cap: p.film.label }] : []),
    ...(p.videos || []).map(v => ({ film: v.src, i: v.poster, cap: v.label })),
    ...p.images.map(im => ({ nom: imgName(im), i: src(imgName(im), 'sm'), full: src(imgName(im)), cap: imgCap(im), lock: imgLock(im) })),
    ...((p.schema && p.schema.folios) || []).map(f => ({ nom: f.src, i: src(f.src, 'sm'), full: src(f.src), cap: f.cap }))
  ].map(m => ({ ...m, n: court(m.film || m.nom) }));

  /* la galerie : une liste de boutons, que deux bras présentent quand la 3D est là (monde/dossier.js) */
  function memHTML(p) {
    const L = preuves(p); if (L.length < 2) return '';
    const f = L.filter(m => m.film).length, n = L.length - f;
    return `
      <section class="mem" data-mem aria-label="Photos, films et schémas du projet">
        <div class="wrap mem__in">
          <div class="mem__dit">
            <h3 class="mono mem__h">galerie — ${n} image${n > 1 ? 's' : ''}${f ? `, ${f} film${f > 1 ? 's' : ''}` : ''}</h3>
            <p class="mem__cap">${esc(L[0].cap || p.title)}</p>
            <div class="mem__act">
              <button type="button" class="circ circ--line" data-mem-d="-1" aria-label="Image précédente"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 8h-11M7 3.5 2.5 8 7 12.5"/></svg></button>
              <button type="button" class="circ circ--line" data-mem-d="1" aria-label="Image suivante">${ARROW}</button>
              <button type="button" class="pill" data-mem-o><span class="pill__icon"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9"/></svg></span><span data-roll>agrandir</span></button>
              <span class="mono mem__n">1 sur ${L.length}</span>
            </div>
          </div>
          <ul class="mem__liste">${L.map((m, k) => `<li><button type="button" class="mem__b" data-mem-k="${k}" data-n="${esc(m.n)}" aria-label="${esc(m.cap || `${p.title}, image ${k + 1}`)}"><img src="${esc(m.i)}" alt="" loading="lazy" draggable="false"></button></li>`).join('')}</ul>
        </div>
      </section>`;
  }

  function initMem(sec, p) {
    const L = preuves(p), cap = $('.mem__cap', sec), num = $('.mem__n', sec), B = $$('.mem__b', sec); let i = 0, fini = false, bras = null, tc = 0;
    const dire = k => { i = k; num.textContent = `${k + 1} sur ${L.length}`; const t = L[k].cap || p.title; clearTimeout(tc); if (cap.textContent === t) return cap.classList.remove('part'); cap.classList.add('part'); tc = setTimeout(() => { cap.textContent = t; cap.classList.remove('part'); }, ANIM ? 200 : 0); };
    const grand = k => {
      const O = L.filter(m => !m.lock), m = L[k]; if (m.lock) return; if (bras) bras.pause(true);
      openLB(O.map(m => ({ full: m.full || m.i, film: m.film, alt: m.cap || p.title, cap: m.cap })), O.indexOf(m), B[k], j => { if (fini) return; const q = L.indexOf(O[j]); if (bras) { bras.pause(false); bras.prendre(O[j].n); } else dire(q); });
    };
    const clic = e => {
      const b = e.target.closest('.mem__b'), d = e.target.closest('[data-mem-d]');
      if (b) { const k = +b.dataset.memK; if (!bras || !bras.prendre(L[k].n)) grand(k); }
      else if (d) { const s = +d.dataset.memD; if (bras) bras.voisin(s); else dire((i + s + L.length) % L.length); }
      else if (e.target.closest('[data-mem-o]')) grand(i);
    };
    sec.addEventListener('click', clic);
    const io = LAB && new IntersectionObserver(es => {
      if (!es.some(x => x.isIntersecting)) return; io.disconnect();
      import('./monde/dossier.js').then(m => fini ? null : m.ouvrir({
        hote: sec, place: $('.mem__liste', sec), id: p.id, calme: CALM, boutons: Object.fromEntries(B.map(b => [b.dataset.n, b])), arrete: () => fini,
        change: (n, _, __, legende) => { const k = L.findIndex(m => m.n === n); if (k < 0) return; if (!L[k].cap) { L[k].cap = legende; B[k].setAttribute('aria-label', legende); } dire(k); }
      })).then(x => { if (!x) return; if (fini) x.fermer(); else bras = x; }).catch(() => {});
    }, { root: caseScroll, rootMargin: '700px 0px' });
    if (io) io.observe(sec);
    return () => { fini = true; clearTimeout(tc); if (io) io.disconnect(); sec.removeEventListener('click', clic); if (bras) bras.fermer(); };
  }

  function renderCase(i) {
    caseCleanup.forEach(fn => fn());
    caseCleanup = [];
    const p = P[i];
    caseIdx = i;
    caseContent.innerHTML = caseHTML(p, i);
    $('.case__count').textContent = `${pad(i + 1)} / ${pad(P.length)}`;
    splitWords($('.case__title', caseContent));
    rollify(caseContent);
    caseScroll.scrollTop = 0;
    history.replaceState(null, '', '#projet-' + p.id);
    const tour = $('.tour3d', caseContent);
    if (tour) { const L = lab; L.openProject(p.id, tour, caseScroll); caseCleanup.push(() => L.closeProject()); }
    else if (LAB && !lab) { // fiche ouverte avant la fin du chargement : la 3D arrive dès qu'elle est prête
      let live = true; caseCleanup.push(() => { live = false; });
      labReady.then(() => { if (live && lab && caseOpen && caseScroll.scrollTop < 40) swapCase(i); });
    }

    // apparitions dans la fenêtre + compteurs
    const schedule = revealer($$('[data-cr]', caseContent), (el, d) => {
      el.style.transitionDelay = d + 's';
      el.classList.add('in');
      if (!ANIM) return;
      $$('[data-cnt]', el).forEach(c => {
        const end = parseFloat(c.dataset.cnt), dec = +c.dataset.dec, o = { v: 0 };
        gsap.to(o, { v: end, duration: 2, ease: 'expo.out', onUpdate: () => { c.textContent = fmt(o.v, dec); } });
      });
    });
    caseScroll.addEventListener('scroll', schedule, { passive: true });
    caseCleanup.push(() => caseScroll.removeEventListener('scroll', schedule));
    setTimeout(schedule, ANIM ? 700 : 0);

    // parallaxe de la couverture : selon la place du cadre à l'écran, dans la marge de 12 % prévue en CSS
    const par = $('.case__cover-par', caseContent), cadre = par.parentElement, fixe = !ANIM || CALM || cadre.classList.contains('case__cover--svg');
    const onScroll = () => {
      caseBar.classList.toggle('is-stuck', caseScroll.scrollTop > 8);
      if (fixe) return;
      const r = cadre.getBoundingClientRect(), H = innerHeight;
      if (r.bottom < 0 || r.top > H) return;
      const k = Math.max(-1, Math.min(1, (H - r.top * 2 - r.height) / (H + r.height)));
      par.style.transform = `translate3d(0,${(k * r.height * 0.11).toFixed(1)}px,0)`;
    };
    caseScroll.addEventListener('scroll', onScroll, { passive: true });
    caseCleanup.push(() => caseScroll.removeEventListener('scroll', onScroll));
    onScroll();

    const mem = $('[data-mem]', caseContent);
    if (mem) caseCleanup.push(initMem(mem, p));
    if (p.videos) caseCleanup.push(initReels(caseContent));
    if (p.film) caseCleanup.push(() => { const v = $('.case__film video', caseContent); if (v) v.pause(); });
    if (p.terminal) {
      const ctl = mountTerminal($('.case__term', caseContent), caseScroll);
      caseCleanup.push(() => ctl && ctl.stop());
    }
  }

  function animateCaseIn(delay = 0) {
    if (!ANIM) return;
    const c = caseContent;
    gsap.from($$('.case__title .wi', c), { yPercent: 105, duration: 1.3, ease: 'power4.out', stagger: 0.045, delay });
    gsap.from($$('.case__cat > *, .case__meta > div', c), { y: 24, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.05, delay: delay + 0.15 });
    const cover = $('.case__cover', c);
    gsap.fromTo(cover, { clipPath: 'inset(12% 4% 0% 4% round 20px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.5, ease: 'power4.out', delay: delay + 0.1 });
    gsap.from($('img', cover), { scale: 1.15, duration: 1.8, ease: 'power4.out', delay: delay + 0.1 });
  }

  function openCase(id, pt) {
    const i = P.findIndex(p => p.id === id);
    if (i < 0) return;
    if (caseOpen) { if (i !== caseIdx) swapCase(i); return; }
    lastFocus = document.activeElement;
    caseOpen = true;
    closeMenu();
    caseEl.hidden = false;
    renderCase(i);
    document.body.classList.add('case-open');
    lenis && lenis.stop();
    root.classList.remove('c-lab', 'c-link');
    if (ANIM) {
      gsap.fromTo(caseEl, { clipPath: 'inset(100% 0% 0% 0%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut',
        onComplete: () => gsap.set(caseEl, { clearProps: 'clipPath' })
      });
      animateCaseIn(0.45);
    }
    setTimeout(() => $('[data-case-close]').focus({ preventScroll: true }), ANIM ? 950 : 0);
  }

  function swapCase(i) {
    if (!ANIM) { renderCase(i); return; }
    gsap.to(caseContent, {
      opacity: 0, y: -40, duration: 0.4, ease: 'power3.in',
      onComplete: () => { renderCase(i); gsap.set(caseContent, { opacity: 1, y: 0 }); animateCaseIn(0); }
    });
  }

  function closeCase() {
    if (!caseOpen) return;
    caseOpen = false;
    history.replaceState(null, '', location.pathname + location.search);
    const done = () => {
      caseCleanup.forEach(fn => fn());
      caseCleanup = [];
      caseEl.hidden = true;
      if (HAS_GSAP) gsap.set(caseEl, { clearProps: 'all' });
      caseContent.innerHTML = '';
      document.body.classList.remove('case-open');
      if (!root.classList.contains('monde-on')) lenis && lenis.start();
      dispatchEvent(new Event('kt:dossier-ferme'));
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    };
    if (ANIM) gsap.fromTo(caseEl, { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.85, ease: 'expo.inOut', onComplete: done });
    else done();
  }

  const stepCase = d => openCase(P[(caseIdx + d + P.length) % P.length].id);

  /* ---------- Visionneuse ---------- */
  const lb = $('.lightbox'), lbImg = $('.lightbox__img'), lbCount = $('.lightbox__count'), lbCap = $('.lightbox__cap'), lbFilm = $('.lightbox__film');
  let lbList = [], lbI = 0, lbFocus = null, lbFin = null;

  // fin(i) : appelée à la fermeture, avec la dernière image regardée
  function openLB(list, i, fromEl, fin) {
    lbList = list; lbI = i; lbFocus = document.activeElement; lbFin = fin || null;
    $$('[data-lb-prev], [data-lb-next]', lb).forEach(btn => { btn.hidden = list.length < 2; });
    lb.hidden = false;
    lenis && lenis.stop();
    if (ANIM) gsap.fromTo(lb, { backgroundColor: 'rgba(0,16,17,0)' }, { backgroundColor: 'rgba(0,16,17,.94)', duration: 0.5 });
    if (ANIM) gsap.from('.lightbox__ui', { y: 40, opacity: 0, duration: 0.8, ease: 'expo.out', delay: 0.2 });
    showLB(fromEl && $('img', fromEl));
    $('[data-lb-close]').focus({ preventScroll: true });
  }

  function showLB(thumb) {
    const item = lbList[lbI];
    lbCount.textContent = `${lbI + 1} / ${lbList.length}`;
    lbImg.alt = item.alt || '';
    if (lbCap) lbCap.textContent = item.cap || '';
    lbFilm.hidden = !item.film; lbImg.hidden = !!item.film; lbFilm.pause();
    if (item.film) { lbFilm.poster = item.full; lbFilm.src = item.film; lbFilm.setAttribute('aria-label', item.alt || ''); lbFilm.play().catch(() => {}); if (ANIM) gsap.fromTo(lbFilm, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out' }); return; }
    lbImg.src = thumb ? thumb.currentSrc || thumb.src : item.full;
    const go = () => {
      if (ANIM && thumb) {
        const r0 = thumb.getBoundingClientRect(), r1 = lbImg.getBoundingClientRect();
        gsap.fromTo(lbImg,
          { x: r0.left + r0.width / 2 - (r1.left + r1.width / 2), y: r0.top + r0.height / 2 - (r1.top + r1.height / 2), scale: r0.width / r1.width, opacity: 1 },
          { x: 0, y: 0, scale: 1, duration: 0.9, ease: 'expo.out' });
      } else if (ANIM) {
        gsap.fromTo(lbImg, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, x: 0, y: 0, duration: 0.6, ease: 'expo.out' });
      }
      if (!lbImg.src.endsWith(item.full)) {
        const hi = new Image();
        hi.src = item.full;
        hi.decode().then(() => { if (lbList[lbI] === item) lbImg.src = item.full; }).catch(() => {});
      }
    };
    lbImg.decode ? lbImg.decode().then(go, go) : go();
  }

  function closeLB() {
    const done = () => {
      lb.hidden = true; lbFilm.pause(); lbFilm.removeAttribute('src'); lbFilm.load();
      if (lbFin) { const f = lbFin; lbFin = null; f(lbI); }
      if (!caseOpen) lenis && lenis.start();
      lbFocus && lbFocus.focus && lbFocus.focus({ preventScroll: true });
    };
    if (ANIM) gsap.to(lb, { opacity: 0, duration: 0.35, onComplete: () => { gsap.set(lb, { clearProps: 'opacity' }); done(); } });
    else done();
  }
  const stepLB = d => { lbI = (lbI + d + lbList.length) % lbList.length; showLB(null); };

  /* ---------- Passions « Multivers » : couverture imprimée en trame + cases actives sur mobile ----------
     La photo est réimprimée sur trois plaques (noir 45°, cyan 15°, magenta + jaune 75°/0°) dessinées
     point par point sur des canvas ; les plaques couleur se recalent quand la case s'ouvre (CSS).
     Sans canvas, la photo reste affichée telle quelle. */
  function multivers() {
    const sec = $('.mv'); if (!sec) return;
    // mobile : la case bien visible dans la planche est « ouverte » (et seules les cases visibles s'animent)
    const seen = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-in', e.intersectionRatio >= 0.6)), { threshold: [0, 0.6] });
    $$('.mv-item', sec).forEach(f => seen.observe(f));

    const box = $('.mv-photo', sec), img = box && $('img', box);
    if (!img) return;
    const idle = window.requestIdleCallback ? fn => requestIdleCallback(fn, { timeout: 800 }) : fn => setTimeout(fn, 16);
    const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const print = () => {
      const W = innerWidth < 760 ? 640 : 900, H = Math.round(W * img.naturalHeight / img.naturalWidth);
      // luminance lue sur une copie réduite, puis accentuée (masque flou) : les traits du visage
      // restent lisibles une fois tramés ; les niveaux étalent les tons sans délaver la peau
      const S = 3, sw = Math.ceil(W / S), sh = Math.ceil(H / S), n = sw * sh;
      const src = document.createElement('canvas'); src.width = sw; src.height = sh;
      const sg = src.getContext('2d', { willReadFrequently: true });
      sg.imageSmoothingQuality = 'high'; sg.drawImage(img, 0, 0, sw, sh);
      const px = sg.getImageData(0, 0, sw, sh).data;
      const raw = new Float32Array(n), tmp = new Float32Array(n), lv = new Float32Array(n);
      for (let i = 0; i < n; i++) raw[i] = (px[i * 4] * 0.2126 + px[i * 4 + 1] * 0.7152 + px[i * 4 + 2] * 0.0722) / 255;
      const box2 = (from, to, dx, dy, len, count) => { // flou boîte r = 2, séparable
        for (let a = 0; a < count; a++) for (let b = 0; b < len; b++) {
          let s = 0, c = 0;
          for (let k = -2; k <= 2; k++) { const q = b + k; if (q >= 0 && q < len) { s += from[a * dy + q * dx]; c++; } }
          to[a * dy + b * dx] = s / c;
        }
      };
      box2(raw, tmp, 1, sw, sw, sh); box2(tmp, lv, sw, 1, sh, sw);
      for (let i = 0; i < n; i++) {
        const l = raw[i] + 0.7 * (raw[i] - lv[i]);
        lv[i] = Math.pow(Math.min(1, Math.max(0, (l - 0.04) / 0.76)), 0.95);
      }
      const L = (x, y) => {
        x = Math.min(sw - 1.001, Math.max(0, x / S)); y = Math.min(sh - 1.001, Math.max(0, y / S));
        const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * sw + x0, j = i + sw;
        return (lv[i] * (1 - fx) + lv[i + 1] * fx) * (1 - fy) + (lv[j] * (1 - fx) + lv[j + 1] * fx) * fy;
      };
      const screen = (g, ink, deg, pitch, size) => {
        const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), R = Math.hypot(W, H) / 2 + pitch;
        const path = new Path2D();
        for (let v = -R; v < R; v += pitch) for (let u = -R; u < R; u += pitch) {
          const x = W / 2 + u * ca - v * sa, y = H / 2 + u * sa + v * ca;
          if (x < -pitch || y < -pitch || x > W + pitch || y > H + pitch) continue;
          const r = size(L(x, y)) * pitch;
          if (r > 0.3) { path.moveTo(x + r, y); path.arc(x, y, r, 0, 6.2832); }
        }
        g.fillStyle = ink; g.fill(path);
      };
      const plate = cls => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        c.className = 'mv-plate ' + cls; c.setAttribute('aria-hidden', 'true');
        return c;
      };
      // fond en Ben-Day (jaune + magenta, gros points) ; sujet en noir + cyan, trame fine
      const plates = [plate('mv-plate--my'), plate('mv-plate--c'), plate('mv-plate--k')];
      const jobs = [
        () => { const g = plates[0].getContext('2d');
          screen(g, '#ffe600', 0, 9, l => 0.46 * smooth(0.82, 0.94, l));
          g.globalCompositeOperation = 'multiply';
          screen(g, '#ec008c', 75, 9, l => 0.4 * smooth(0.84, 0.96, l)); },
        () => screen(plates[1].getContext('2d'), '#00a7e1', 15, 6, l => 0.4 * Math.sqrt(Math.max(0, (0.22 - l) / 0.22))),
        () => screen(plates[2].getContext('2d'), '#0a0c0d', 45, 6, l => 0.6 * Math.sqrt(Math.max(0, (0.84 - l) / 0.84))),
        () => { plates.forEach(c => box.appendChild(c)); requestAnimationFrame(() => box.classList.add('is-printed')); }
      ];
      // une plaque par tâche pour ne pas bloquer le défilement ; en cas d'échec, la photo reste
      const run = () => { const job = jobs.shift(); if (!job) return; try { job(); idle(run); } catch (e) { jobs.length = 0; } };
      idle(run);
    };
    const go = new IntersectionObserver(es => {
      if (!es.some(e => e.isIntersecting)) return;
      go.disconnect();
      const ready = img.complete && img.naturalWidth ? Promise.resolve()
        : new Promise((ok, ko) => { img.addEventListener('load', ok, { once: true }); img.addEventListener('error', ko, { once: true }); });
      ready.then(print).catch(() => {});
    }, { rootMargin: '600px 0px' });
    go.observe(box);
  }

  // photo qui se dévoile de bas en haut, image en léger parallaxe dans son cadre
  function photoReveal(items, frameSel, innerSel) {
    if (!ANIM) return;
    items.forEach(it => {
      const frame = $(frameSel, it), inner = $(innerSel, it);
      gsap.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0% round 14px)' }, { clipPath: 'inset(0% 0% 0% 0% round 14px)', duration: 1.4, ease: 'power4.inOut', scrollTrigger: { trigger: it, start: 'top 88%' } });
      if (!CALM) gsap.fromTo(inner, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: it, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  /* ---------- Engagement : COP1 ---------- */
  const COP1_LIST = $$('.cop__frame img').map(img => ({ full: img.getAttribute('src').replace('-sm.webp', '.webp'), alt: img.alt }));
  function engagement() {
    const items = $$('.cop__it');
    if (!items.length) return;
    photoReveal(items, '.cop__frame', '.cop__in');
    if (!ANIM) return;
    // profondeur : chaque photo défile à sa propre vitesse (grand écran)
    gsap.matchMedia().add('(min-width: 901px)', () => {
      items.forEach((it, k) => {
        const sp = [0, 0, 70, -30, 50, -20][k] || 0;
        if (sp && !CALM) gsap.fromTo(it, { y: sp }, { y: -sp, ease: 'none', scrollTrigger: { trigger: it, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    });
  }

  /* ---------- Vidéos courtes : fabrication des cartes ---------- */
  const playV = v => { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); };
  const reelHTML = (v, k) => `
    <figure class="reel reel--${k + 1}">
      <button type="button" class="reel__frame" data-reel data-cursor="lire" aria-label="Lire ou mettre en pause la vidéo : ${esc(v.label.toLowerCase())}">
        <video src="${esc(v.src)}" poster="${esc(v.poster)}" muted loop playsinline preload="none" aria-hidden="true"></video>
        <span class="reel__chip mono"><i></i>${esc(v.tag)}</span>
        <span class="reel__bar"><span></span></span>
      </button>
      <figcaption><span class="mono">${esc(v.step)}</span>${esc(v.label)}</figcaption>
    </figure>`;

  // lecture auto quand la vidéo est visible, pause sinon ; un clic garde la main
  function initReels(scope) {
    const ios = $$('.reel', scope).map(fig => {
      const v = $('video', fig), bar = $('.reel__bar span', fig);
      const sync = () => fig.classList.toggle('is-playing', !v.paused);
      v.addEventListener('play', sync);
      v.addEventListener('pause', sync);
      v.addEventListener('timeupdate', () => { if (v.duration) bar.style.transform = `scaleX(${(v.currentTime / v.duration).toFixed(3)})`; });
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !fig.dataset.paused) playV(v);
        else if (!e.isIntersecting) v.pause();
      }, { threshold: 0.4 });
      io.observe(fig);
      return io;
    });
    return () => ios.forEach(io => io.disconnect());
  }

  // blocs vidéo de la page : chaque conteneur [data-reels] reprend les vidéos d'un projet
  function fabrication() {
    $$('[data-reels]').forEach(box => {
      const p = byId[box.dataset.reels];
      if (!p || !p.videos) return;
      box.innerHTML = p.videos.map(reelHTML).join('');
      initReels(box);
      if (!ANIM) return;
      const reels = $$('.reel', box);
      gsap.from(reels, { yPercent: 14, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: box, start: 'top 85%' } });
      gsap.matchMedia().add('(min-width: 901px)', () => {
        if (!CALM) gsap.fromTo(reels[1], { y: 60 }, { y: -60, ease: 'none', scrollTrigger: { trigger: box, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
    });
  }

  /* ---------- Certification : la feuille du certificat, comme le CV ---------- */
  const CERT_LIST = [{ full: 'assets/img/cert-anfr.webp', alt: 'Certificat d’opérateur des services d’amateur — ANFR (date et lieu de naissance masqués)' }];
  function certSheet() {
    const sheet = $('.cert-doc__sheet');
    if (!sheet || !ANIM) return;
    gsap.fromTo(sheet, { rotationX: 18, y: 90, scale: 0.92, transformPerspective: 1600 }, {
      rotationX: 0, y: 0, scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.cert-doc', start: 'top 98%', end: 'top 40%', scrub: 0.6 }
    });
    if (FINE) {
      const tilt = $('.cert-doc__tilt'), area = $('.cert-doc');
      gsap.set(tilt, { transformPerspective: 1400 });
      const rx = gsap.quickTo(tilt, 'rotationX', { duration: 0.9, ease: 'power3' });
      const ry = gsap.quickTo(tilt, 'rotationY', { duration: 0.9, ease: 'power3' });
      area.addEventListener('mousemove', e => {
        const r = tilt.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 8);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 6);
      });
      area.addEventListener('mouseleave', () => { rx(0); ry(0); });
    }
  }

  /* ---------- Contact ---------- */
  function proximity() {
    const big = $('.contact__big');
    const chars = $$('.contact__line', big).flatMap(splitChars);
    if (!FINE) return;
    let mx = -9999, my = -9999, visible = false;
    const cur = chars.map(() => 450);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(big);
    addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
    tick(() => {
      if (!visible) return;
      const rects = chars.map(c => c.getBoundingClientRect());
      chars.forEach((c, i) => {
        const r = rects[i];
        const d = Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2));
        const target = 300 + 600 * Math.max(0, 1 - d / 340);
        const next = cur[i] + (target - cur[i]) * 0.14;
        if (Math.abs(next - cur[i]) > 0.4 || !c.style.getPropertyValue('--w')) {
          cur[i] = next;
          c.style.setProperty('--w', next.toFixed(0));
        }
      });
    });
  }

  function clock() {
    const el = $('.clock');
    const f = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const set = () => { el.textContent = f.format(new Date()); };
    set();
    setInterval(set, 1000);
  }

  function copy() {
    $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const hint = $('.copy__hint', b);
      try { await navigator.clipboard.writeText(b.dataset.copy); }
      catch (err) { location.href = 'mailto:' + b.dataset.copy; return; }
      hint.textContent = 'copié ✓';
      b.classList.add('is-done');
      setTimeout(() => { hint.textContent = 'copier'; b.classList.remove('is-done'); }, 1800);
    }));
  }

  /* ---------- Clics & clavier ---------- */
  function trapFocus(e, container) {
    const f = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', container).filter(x => x.getClientRects().length);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  const pointFrom = (e, el) => {
    if (e.detail === 0 || (!e.clientX && !e.clientY)) {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: e.clientX, y: e.clientY };
  };

  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-case-close]')) return closeCase();
    if (t.closest('[data-case-prev]')) return stepCase(-1);
    if (t.closest('[data-case-next]')) return stepCase(1);
    if (t.closest('[data-lb-close]')) return closeLB();
    if (t.closest('[data-lb-prev]')) return stepLB(-1);
    if (t.closest('[data-lb-next]')) return stepLB(1);
    if (t === lb) return closeLB();

    if (t.closest('[data-cert-open]')) return openLB(CERT_LIST, 0, $('.cert-doc__sheet'));
    const cop = t.closest('[data-cop]');
    if (cop) return openLB(COP1_LIST, +cop.dataset.cop, cop);

    const reel = t.closest('[data-reel]');
    if (reel) {
      const fig = reel.closest('.reel'), v = $('video', fig);
      if (v.paused) { delete fig.dataset.paused; playV(v); } else { fig.dataset.paused = '1'; v.pause(); }
      return;
    }

    if (t.closest('[data-skip3d]')) { e.preventDefault(); const a = $('.case__after', caseContent); return caseScroll.scrollTo({ top: a.offsetTop - 73, behavior: CALM ? 'auto' : 'smooth' }); }
    const nx = t.closest('[data-next]');
    if (nx) { e.preventDefault(); return openCase(nx.dataset.next); }

    const slbT = t.closest('[data-slb]');
    if (slbT && caseOpen) {
      const sc = P[caseIdx].schema;
      if (sc) return openLB(sc.folios.map(f => ({ full: src(f.src), alt: f.cap, cap: f.cap })), +slbT.dataset.slb, slbT);
    }
    const ulbT = t.closest('[data-ulb]');
    if (ulbT) {
      const [uid, k] = ulbT.dataset.ulb.split(':'), u = UNIV.find(x => x.id === uid);
      if (u && u.photos) return openLB(u.photos.map(ph => ({ full: src(ph.src), alt: ph.cap, cap: ph.cap })), +k, ulbT);
    }
    const lbT = t.closest('[data-lb]');
    if (lbT && caseOpen) {
      const p = P[caseIdx];
      return openLB(openable(p).map(im => ({ full: src(imgName(im)), alt: imgCap(im) || p.title, cap: imgCap(im) })), +lbT.dataset.lb, lbT);
    }

    const opener = t.closest('[data-open]');
    if (opener) { e.preventDefault(); return openCase(opener.dataset.open, pointFrom(e, opener)); }

    const a = t.closest('a[href^="#"]');
    if (a) {
      const h = a.getAttribute('href');
      const target = h.length > 1 && document.getElementById(h.slice(1));
      if (target) { e.preventDefault(); closeMenu(); goTo(h === '#top' ? 0 : target); }
    }
  });

  document.addEventListener('keydown', e => {
    if (!lb.hidden) {
      if (e.key === 'Escape') closeLB();
      else if (e.key === 'ArrowRight') stepLB(1);
      else if (e.key === 'ArrowLeft') stepLB(-1);
      else if (e.key === 'Tab') trapFocus(e, lb);
      return;
    }
    if (caseOpen) {
      if (e.key === 'Escape') closeCase();
      else if (e.key === 'ArrowRight') stepCase(1);
      else if (e.key === 'ArrowLeft') stepCase(-1);
      else if (e.key === 'Tab') trapFocus(e, caseEl);
      return;
    }
    if (menuOpen && e.key === 'Escape') closeMenu();
  });

  /* ---------- Démarrage ---------- */
  // le site de lecture. Tant que le Vogue Merry est ouvert, il ne se construit pas : ni mesuré, ni animé, et sans seconde scène 3D dans le dos de la première
  function batir() {
    inertie();
    renderProjects();
    $$('[data-split]').forEach(splitWords);
    rollify();
    nav();
    themeSwitch();
    cursor();
    magnetic();
    spots();
    copy();
    clock();
    osc();
    plan();
    proximity();
    indexList();
    multivers();
    reveals();
    // les sections épinglées sont créées dans l'ordre de la page
    circuit();
    if (ANIM) hscroll();
    certSheet();
    fabrication();
    engagement();
    if (ANIM) {
      scrollAnims();
      ScrollTrigger.sort();
    }
  }

  monde();
  if (!MONDE) defilement().then(() => { batir(); return intro(); }).then(() => {
    const m = /^#projet-([\w-]+)$/.exec(initialHash);
    if (m && byId[m[1]]) Promise.race([labReady, new Promise(r => setTimeout(r, 3500))]).then(() => openCase(m[1]));
    else if (initialHash.length > 1) {
      const t = document.getElementById(initialHash.slice(1));
      if (t) lenis ? lenis.scrollTo(t, { immediate: true }) : t.scrollIntoView();
    }
  });
})();
