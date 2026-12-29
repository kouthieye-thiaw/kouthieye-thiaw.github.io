/* =========================================================
   Moteur de la visite 3D : un seul contexte WebGL pour tout le site.
   Une « vue » = une scène + l'élément de page à travers lequel on la voit.
   Le canvas est fixe derrière la page ; chaque vue visible est dessinée
   dans la zone de son élément (scissor), donc deux salles voisines peuvent
   se succéder à l'écran. Rien n'est dessiné quand aucune salle n'est visible.
   La composition est réglée en CSS : la scène se cadre dans l'élément `slot`.
   ========================================================= */
import { RoomEnvironment } from '../../lib/addons/environments/RoomEnvironment.js';
import { THREE, Plateau, clamp, lerp, damp, ease, V, PI } from './kit.js';

const FOV = 27;                         // champ vertical de référence, dans le slot
const RATIO = 1.25;                     // proportion pour laquelle les caméras sont réglées

export class Stage {
  constructor({ calm = false } = {}) {
    this.calm = calm;
    this.small = Math.min(innerWidth, innerHeight) < 700;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0, 0); r.autoClear = true;
    this.dprMax = Math.min(devicePixelRatio || 1, 1.6); this.dpr = this.dprMax;
    this.c = r.domElement; this.c.className = 'lab-canvas'; this.c.setAttribute('aria-hidden', 'true');
    this.home = document.body; this.home.prepend(this.c);

    const s = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(r), 0.04).texture; pm.dispose();
    this.sun = new THREE.DirectionalLight('#fff6ea', 2.5); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.small ? 1024 : 2048, this.small ? 1024 : 2048); this.sun.shadow.radius = 5; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight('#ffffff', '#d9d3c6', 0.55);
    s.add(this.sun, this.sun.target, this.hemi);

    // sol : ne montre que l'ombre et un quadrillage de plan qui s'efface au loin
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 220).rotateX(-PI / 2), new THREE.ShadowMaterial({ color: '#001011', opacity: 0.2 }));
    this.floor.receiveShadow = true;
    this.gridU = { uC: { value: new THREE.Color('#001011') }, uA: { value: 0.13 }, uO: { value: V(0, 0, 0) }, uR: { value: 26 } };
    this.grid = new THREE.Mesh(this.floor.geometry, new THREE.ShaderMaterial({
      uniforms: this.gridU, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w; uniform vec3 uC; uniform vec3 uO; uniform float uA; uniform float uR;
        float ln(vec2 q){ vec2 f = abs(fract(q - .5) - .5) / fwidth(q); return 1. - min(min(f.x, f.y), 1.); }
        void main(){ float d = length(w.xz - uO.xz); float a = (ln(w.xz / 2.) * .9 + ln(w.xz / 10.) * .8) * (1. - smoothstep(uR * .12, uR, d)); gl_FragColor = vec4(uC, a * uA); }`
    }));
    this.grid.position.y = 0.006; this.grid.renderOrder = -1;
    s.add(this.floor, this.grid);

    this.views = []; this.project = null; this.on = null; this.t = 0; this.last = 0;
    this.ray = new THREE.Raycaster(); this.mouse = { x: 0, y: 0, cx: -1, cy: -1, nx: 0, ny: 0 };
    this.slow = 0.016; this.since = 0; this.ups = 0;
    this.tmp = V(0, 0, 0);
    addEventListener('pointermove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.nx = e.clientX / innerWidth * 2 - 1; this.mouse.ny = e.clientY / innerHeight * 2 - 1; this.moved = e.pointerType === 'mouse'; }, { passive: true });
    addEventListener('resize', () => this.resize());
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; this.onDead && this.onDead(); });
    this.resize();
  }

  resize() {
    this.w = this.c.clientWidth || innerWidth; this.h = this.c.clientHeight || innerHeight;
    this.r.setPixelRatio(this.dpr); this.r.setSize(this.w, this.h, false);
  }

  /** v : { host, slot, build(plateau), dark, prog() } — la scène n'est construite qu'à l'approche */
  add(v) {
    Object.assign(v, { set: null, cam: new THREE.PerspectiveCamera(FOV, 1, 0.5, 400), yaw: 0, pitch: 0, ty: 0, tp: 0, px: 0, py: 0, p: null });
    this.views.push(v);
    this.bind(v);
    return v;
  }
  build(v) {
    if (v.set) return v.set;
    const S = v.set = new Plateau(); S.stage = this; S.free = !!v.free;
    Object.assign(v, v.build(S) || {});
    // écrans et pièces ajoutés dans un sous-ensemble : on branche leur animation
    S.g.traverse(k => { if (k.userData.tick && !k.userData.wired) { k.userData.wired = true; S.ticks.push(k.userData.tick); } });
    S.g.visible = false; this.scene.add(S.g);
    if (v.hots && v.layer) this.makeHots(v);
    return S;
  }
  /** compile les matières d'une vue avant qu'elle n'arrive à l'écran */
  async warm(v) {
    this.build(v);
    this.show(v); this.pose(v, 0.5, 0); v.set.update(0, 0.5, 0.016);
    try { if (this.r.compileAsync) await this.r.compileAsync(this.scene, v.cam); } catch (e) { /* compilé au premier rendu */ }
  }
  show(v) {
    if (this.on !== v) { this.views.concat(this.project || []).forEach(o => { if (o.set) o.set.g.visible = o === v; }); this.on = v; }
    const S = v.set, R = S.R, a = S.at;
    this.floor.visible = S.floor !== false; this.grid.visible = S.grid !== false;
    this.floor.position.y = S.y0 || 0; this.grid.position.y = (S.y0 || 0) + 0.006;
    this.gridU.uO.value.copy(a); this.gridU.uR.value = R * 2.4;
    const dk = v.dark;
    this.gridU.uC.value.set(dk ? '#fcfbf8' : '#001011'); this.gridU.uA.value = dk ? 0.1 : 0.12;
    this.floor.material.opacity = dk ? 0.6 : 0.2; this.sun.intensity = dk ? 2.1 : 2.5;
    const sc = this.sun.shadow.camera;
    this.sun.position.set(a.x - R * 0.75, a.y + R * 1.7, a.z + R * 0.95); this.sun.target.position.copy(a);
    if (sc.right !== R * 1.25) { sc.left = sc.bottom = -R * 1.25; sc.right = sc.top = R * 1.25; sc.near = 0.5; sc.far = R * 5; sc.updateProjectionMatrix(); }
  }

  /** place la caméra : cams = [[p, px, py, pz, lx, ly, lz], …], cadrée dans le slot */
  pose(v, p, dt) {
    const K = v.cams, c = v.cam;
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1] || a, k = b === a ? 0 : (v.linear ? x => x : ease)(clamp((p - a[0]) / (b[0] - a[0] || 1)));
    const e = v.extra, L = j => { const q = lerp(a[j], b[j], k); return e ? lerp(q, e.cam[j - 1], e.k) : q; };
    const look = this.tmp.set(L(4), L(5), L(6));
    let x = L(1) - look.x, y = L(2) - look.y, z = L(3) - look.z;
    const R = Math.hypot(x, y, z);
    // parallaxe du pointeur + rotation à la main
    if (!this.calm && this.moved) { v.px = damp(v.px, this.mouse.nx, 3, dt); v.py = damp(v.py, this.mouse.ny, 3, dt); }
    if (!v.drag) { v.ty = damp(v.ty, 0, 0.9, dt); v.tp = damp(v.tp, 0, 0.9, dt); }
    v.yaw = damp(v.yaw, v.ty, 9, dt); v.pitch = damp(v.pitch, v.tp, 9, dt);
    const q = (v.par === undefined ? 0.09 : v.par) * (e ? 1 - e.k : 1);
    const az = Math.atan2(x, z) - v.yaw - v.px * q, el = clamp(Math.asin(y / R) + v.pitch + v.py * q * 0.45, e ? -0.2 : 0.03, 1.45);
    const d = R * (e ? lerp(v.z || 1, 1, e.k) : v.z || 1);
    c.position.set(look.x + Math.sin(az) * Math.cos(el) * d, look.y + Math.sin(el) * d, look.z + Math.cos(az) * Math.cos(el) * d);
    c.lookAt(look);
    // cadrage dans le slot
    const cr = this.project ? this.c.getBoundingClientRect() : { left: 0, top: 0 };
    const s = v.slot.getBoundingClientRect(), W = this.w, H = this.h;
    let sx = s.left - cr.left + s.width / 2, sy = s.top - cr.top + s.height / 2, sh = Math.min(s.height, s.width / (v.ratio || RATIO));
    if (e) { sx = lerp(sx, W / 2, e.k); sy = lerp(sy, innerHeight / 2, e.k); sh = lerp(sh, innerHeight, e.k); }
    c.aspect = W / H; c.fov = 2 * Math.atan(Math.tan(FOV * PI / 360) * H / Math.max(60, sh)) * 180 / PI;
    c.setViewOffset(W, H, W / 2 - sx, H / 2 - sy, W, H);
    c.updateMatrixWorld();
  }

  /** boucle : appelée à chaque image */
  frame(now) {
    if (this.dead || document.hidden) return;
    const real = (now - this.last) / 1000 || 0.016, dt = Math.min(0.05, real); this.last = now;
    if (this.stale) { this.stale = false; this.resize(); } // redimensionner vide le canvas : toujours avant de dessiner
    const list = this.project ? [this.project] : this.views;
    const H = this.h; let drew = false;
    for (const v of list) {
      if (v.off) continue;
      const h = v.host.getBoundingClientRect(), cr = this.project ? this.c.getBoundingClientRect() : null;
      const top = cr ? 0 : h.top, bot = cr ? cr.height : h.bottom;
      const vis = cr ? cr.bottom > 0 && cr.top < innerHeight : bot > 0 && top < H && h.width > 0;
      if (v.vis !== vis) { v.vis = vis; if (v.layer) v.layer.classList.toggle('is-off', !vis); if (!vis && v.hot) { v.onHover && v.onHover(v.hot, false); v.hot = null; v.host.style.cursor = ''; this.tip && this.tip(''); } }
      if (!vis) { if (!cr && !v.set && top < H * 2.2 && bot > -H * 1.2) this.build(v); continue; }
      if (!v.set) this.build(v);
      if (!drew) { this.t += this.calm ? 0 : dt; this.r.setScissorTest(false); this.r.clear(); drew = true; }
      const raw = v.prog ? v.prog(h, H) : clamp((H - h.top) / (h.height + H));
      v.p = v.p === null || this.calm ? (this.calm && !v.live ? 0.5 : raw) : damp(v.p, raw, 7, dt);
      v.t0 = v.t0 || this.t;
      const t = v.live ? now / 1000 : this.t;
      this.show(v); this.pose(v, v.p, dt); v.set.update(t, v.p, dt);
      const y0 = Math.max(0, top), y1 = Math.min(H, bot);
      this.r.setViewport(0, 0, this.w, H); this.r.setScissor(0, H - y1, this.w, y1 - y0); this.r.setScissorTest(true);
      this.r.render(this.scene, v.cam);
      if (v.hotEls) this.placeHots(v);
      if (this.moved && !v.drag) this.hover(v);
    }
    if (!drew && !this.blank) { this.r.setScissorTest(false); this.r.clear(); }
    this.blank = !drew;
    if (drew) this.budget(dt, real);
  }
  /** garde la fluidité : la définition baisse si les images traînent, et remonte (trois fois au plus) si la machine suit */
  budget(dt, real) {
    this.since += Math.min(real, 0.4); this.slow = damp(this.slow, dt, 2, dt);
    const set = d => { this.dpr = d; this.since = 0; this.slow = 0.0205; this.stale = true; };
    if (this.since > 1.2 && this.slow > 0.026 && this.dpr > 0.75) set(Math.max(0.75, this.dpr - (this.slow > 0.04 ? 0.5 : 0.25)));
    else if (this.since > 6 && this.slow < 0.018 && this.dpr < this.dprMax && this.ups < 3) { this.ups++; set(Math.min(this.dprMax, this.dpr + 0.25)); }
  }

  /* ---------- souris, doigt : survol, clic, rotation ---------- */
  cast(v, x, y) {
    const cr = this.project ? this.c.getBoundingClientRect() : { left: 0, top: 0 };
    this.ray.setFromCamera({ x: (x - cr.left) / this.w * 2 - 1, y: 1 - (y - cr.top) / this.h * 2 }, v.cam);
    const hit = this.ray.intersectObjects(v.set.picks, true)[0];
    if (!hit) return null;
    let o = hit.object; while (o && !o.userData.pick) o = o.parent;
    return o ? { o, ...o.userData.pick, point: hit.point } : null;
  }
  free(e) { return !e.target.closest('a, button, input, [role="slider"], .dock, .no3d'); }
  hover(v) {
    if (!v.set || !v.set.picks.length) return;
    const el = document.elementFromPoint(this.mouse.x, this.mouse.y);
    const hit = el && v.host.contains(el) && this.free({ target: el }) ? this.cast(v, this.mouse.x, this.mouse.y) : null;
    if ((hit && hit.o) === v.hot) return;
    if (v.hot && v.onHover) v.onHover(v.hot, false);
    v.hot = hit ? hit.o : null;
    if (v.hot && v.onHover) v.onHover(v.hot, true);
    v.host.style.cursor = hit ? (hit.o.userData.grab ? 'grab' : 'pointer') : '';
    this.tip && this.tip(hit ? (typeof hit.tip === 'function' ? hit.tip() : hit.tip) : '');
  }
  bind(v) {
    const h = v.host; let s = null;
    v.ac = new AbortController(); const signal = v.ac.signal;
    h.addEventListener('pointerdown', e => {
      if (!v.set || e.button || !this.free(e)) return;
      const hit = this.cast(v, e.clientX, e.clientY);
      s = { x: e.clientX, y: e.clientY, ty: v.ty, tp: v.tp, hit, moved: false, acc: 0, touch: e.pointerType !== 'mouse' };
      if (hit && hit.o.userData.grab) { v.drag = true; h.style.cursor = 'grabbing'; }
      if (!s.touch) e.preventDefault();
    }, { signal });
    addEventListener('pointermove', e => {
      if (!s) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.moved && Math.hypot(dx, dy) < 5) return;
      s.moved = true;
      const g = s.hit && s.hit.o.userData.grab;
      if (g) { const k = Math.round((dx - dy) / 13); if (k !== s.acc) { g(k - s.acc); s.acc = k; if (this.tip && !s.touch) this.tip(typeof s.hit.tip === 'function' ? s.hit.tip() : s.hit.tip); } return; }
      if (s.touch && Math.abs(dy) > Math.abs(dx)) return;
      v.drag = true; v.ty = clamp(s.ty + dx * 0.005, -1.1, 1.1); v.tp = clamp(s.tp + (s.touch ? 0 : dy * 0.003), -0.35, 0.5);
    }, { signal });
    const up = e => {
      if (!s) return;
      const { hit, moved } = s; s = null; v.drag = false; h.style.cursor = '';
      if (hit && !moved && hit.fn && e.type === 'pointerup') { hit.fn(hit.o, hit.point, e); if (!('ontouchstart' in window) && v.hot === hit.o && this.tip) this.tip(typeof hit.tip === 'function' ? hit.tip() : hit.tip); }
    };
    addEventListener('pointerup', up, { signal }); addEventListener('pointercancel', up, { signal });
    // un doigt posé sur un bouton rotatif le tourne au lieu de faire défiler la page
    h.addEventListener('touchmove', e => { if (s && s.hit && s.hit.o.userData.grab) e.preventDefault(); }, { passive: false, signal });
  }

  /* ---------- repères cliquables, projetés de la 3D vers la page ---------- */
  makeHots(v) {
    v.hotEls = v.hots.map((h, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'hot no3d'; b.setAttribute('aria-expanded', 'false');
      b.innerHTML = `<i aria-hidden="true"></i><span class="hot__t">${h.t}</span><span class="hot__d">${h.d}</span>`;
      if (h.open) b.dataset.open = h.open;
      b.addEventListener('click', e => {
        const on = !b.classList.contains('is-on');
        if (h.open && !on) return;                 // deuxième clic : ouvre le projet (géré par main.js)
        if (h.open) e.stopPropagation();
        v.hotEls.forEach(x => { x.b.classList.remove('is-on'); x.b.setAttribute('aria-expanded', 'false'); });
        b.classList.toggle('is-on', on); b.setAttribute('aria-expanded', on);
        h.act && h.act(on);
      });
      v.layer.appendChild(b);
      return { b, h, at: h.at.isObject3D ? h.at : null, v: h.at.isVector3 ? h.at : V(0, 0, 0), up: h.up || 0 };
    });
  }
  placeHots(v) {
    const L = v.layer.getBoundingClientRect(), cr = this.project ? this.c.getBoundingClientRect() : { left: 0, top: 0 };
    v.hotEls.forEach(o => {
      if (o.at) { o.at.getWorldPosition(this.tmp); this.tmp.y += o.up; } else this.tmp.copy(o.v);
      this.tmp.project(v.cam);
      const x = (this.tmp.x + 1) / 2 * this.w + cr.left - L.left, y = (1 - this.tmp.y) / 2 * this.h + cr.top - L.top;
      const inside = this.tmp.z < 1 && x > 12 && x < L.width - 12 && y > 70 && y < L.height - 24;
      o.b.classList.toggle('is-out', !inside);
      o.b.classList.toggle('is-left', x > L.width - 270);
      o.b.classList.toggle('is-up', y > L.height - 190);
      o.b.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    });
  }

  /* ---------- visite d'un projet : le même rendu, déplacé dans la fiche ---------- */
  openProject(o) {
    this.closeProject();
    const v = this.project = Object.assign({ cam: new THREE.PerspectiveCamera(FOV, 1, 0.5, 400), yaw: 0, pitch: 0, ty: 0, tp: 0, px: 0, py: 0, p: null, set: null, free: true }, o);
    v.host.prepend(this.c); this.c.classList.add('is-in');
    this.bind(v); this.build(v); this.resize(); this.on = null;
    this.warm(v);
    return v;
  }
  closeProject() {
    const v = this.project; if (!v) return;
    this.project = null; this.on = null;
    v.ac.abort(); this.scene.remove(v.set.g);
    v.set.g.traverse(o => { if (o.isMesh && o.material.map) o.material.map.dispose(); });
    v.end && v.end();
    this.home.prepend(this.c); this.c.classList.remove('is-in'); this.tip && this.tip('');
    this.resize();
  }
}
