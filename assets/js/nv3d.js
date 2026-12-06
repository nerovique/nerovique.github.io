/* Nerovique · immersive layer (2026-12-06)
   Lenis smooth scroll + GSAP ScrollTrigger + Three.js (hand-built geometry).
   Everything here is progressive: if WebGL, the CDN libraries or motion are unavailable,
   the page keeps its CSS book, its static journey list and native scrolling. */
import * as THREE from 'three';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const small = matchMedia('(max-width: 860px)').matches;
const root = document.documentElement;
const gsap = window.gsap, ST = window.ScrollTrigger, Lenis = window.Lenis;
const DPR = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
const COPPER = new THREE.Color('#e3a36f'), TEAL = new THREE.Color('#3fb19b'), CREAM = new THREE.Color('#f3ede1');
const BASE = document.querySelector('meta[name="nv-base"]')?.content || '';

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}
const canGL = webglOK() && !reduce;
const hasGSAP = !!(gsap && ST);

/* ---------- 1. Smooth scroll ---------- */
let lenis = null;
if (hasGSAP) gsap.registerPlugin(ST);
if (Lenis && hasGSAP && !reduce) {
  lenis = new Lenis({ duration: 1.15, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
  lenis.on('scroll', ST.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  root.classList.add('has-lenis');
  const headerH = () => (document.querySelector('.site-header')?.offsetHeight || 68) + 16;
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: -headerH(), duration: 1.4 });
    history.pushState(null, '', id);
  });
  if (location.hash.length > 1) {
    const el = document.querySelector(location.hash);
    if (el) addEventListener('load', () => lenis.scrollTo(el, { offset: -headerH(), immediate: true }));
  }
}

/* ---------- helpers ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
function visibleWatcher(el, cb) {
  const io = new IntersectionObserver(([en]) => cb(en.isIntersecting), { rootMargin: '120px' });
  io.observe(el);
}
function makeRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(DPR);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  return r;
}
function fit(renderer, camera, el) {
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
function pageEdgeTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#efe6d4'; g.fillRect(0, 0, 64, 512);
  for (let x = 0; x < 64; x += 2) { g.fillStyle = `rgba(120,100,70,${0.05 + Math.random() * 0.08})`; g.fillRect(x, 0, 1, 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function lights(scene) {
  scene.add(new THREE.HemisphereLight('#cfe3ff', '#0b1220', 0.55));
  const key = new THREE.DirectionalLight('#fff1de', 2.4); key.position.set(3.5, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#e3a36f', 2.2); rim.position.set(-4, 1.5, -3); scene.add(rim);
  const fill = new THREE.PointLight('#3fb19b', 18, 14, 2); fill.position.set(-3, -2, 3); scene.add(fill);
}

/* Hardcover book: two boards, spine and a page block, all hand-built boxes. */
function buildBook(coverTex) {
  const g = new THREE.Group();
  const W = 3, H = 4, D = 0.52, B = 0.045;
  const navy = new THREE.MeshStandardMaterial({ color: '#0f2b28', roughness: 0.55, metalness: 0.1 });
  const coverMat = new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.42, metalness: 0.05 });
  const edge = pageEdgeTexture();
  const pagesSide = new THREE.MeshStandardMaterial({ map: edge, roughness: 0.9 });
  const pagesTop = new THREE.MeshStandardMaterial({ color: '#ece2cd', roughness: 0.95 });
  const front = new THREE.Mesh(new THREE.BoxGeometry(W, H, B), [navy, navy, navy, navy, coverMat, navy]);
  front.position.z = D / 2 - B / 2;
  const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, B), navy);
  back.position.z = -D / 2 + B / 2;
  const spine = new THREE.Mesh(new THREE.BoxGeometry(B * 1.6, H, D), new THREE.MeshStandardMaterial({ color: '#123f39', roughness: 0.5, metalness: 0.15 }));
  spine.position.x = -W / 2 + B * 0.8;
  const pages = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, H - 0.1, D - B * 2), [pagesSide, pagesSide, pagesTop, pagesTop, pagesTop, pagesTop]);
  pages.position.x = 0.04;
  const band = new THREE.Mesh(new THREE.BoxGeometry(B * 1.7, 0.08, D * 1.01), new THREE.MeshStandardMaterial({ color: '#e3a36f', metalness: 0.9, roughness: 0.28 }));
  band.position.set(-W / 2 + B * 0.8, H / 2 - 0.4, 0);
  const band2 = band.clone(); band2.position.y = -H / 2 + 0.4;
  g.add(front, back, spine, pages, band, band2);
  return g;
}

/* ---------- 2. Hero: WebGL book, cursor-reactive copper dust, drag to turn ---------- */
function initHero(canvas) {
  if (!canvas) return;
  const stage = canvas.parentElement;
  const passing = canvas.dataset.scroll === 'pass';
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 13);
  lights(scene);

  const loader = new THREE.TextureLoader();
  const coverTex = loader.load(canvas.dataset.cover, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); ready(); });
  const book = buildBook(coverTex);
  const pivot = new THREE.Group(); pivot.add(book); scene.add(pivot);

  // shadow blob
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.6), new THREE.MeshBasicMaterial({ map: softDot(), color: '#000', transparent: true, opacity: 0.55, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -2.65; scene.add(shadow);

  // dust: a loose copper/teal swirl around the book
  const N = small ? 520 : 1500;
  const pos = new Float32Array(N * 3), home = new Float32Array(N * 3), off = new Float32Array(N * 3), col = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = 2.6 + Math.pow(Math.random(), 0.7) * 4.2, y = (Math.random() - 0.5) * 7;
    home[i * 3] = Math.cos(a) * r; home[i * 3 + 1] = y; home[i * 3 + 2] = Math.sin(a) * r * 0.6 - 1;
    const c = COPPER.clone().lerp(Math.random() < 0.28 ? TEAL : CREAM, Math.random() * 0.45);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; seed[i] = Math.random() * 100;
  }
  pos.set(home);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pm = new THREE.PointsMaterial({ size: small ? 0.1 : 0.095, map: softDot(), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const dust = new THREE.Points(pg, pm); scene.add(dust);

  // interaction state
  const ptr = new THREE.Vector2(9, 9), ptrWorld = new THREE.Vector3(99, 99, 0);
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let dragging = false, lastX = 0, lastY = 0, spinY = 0, spinX = 0, velY = 0, velX = 0;
  const st = { intro: 0, scroll: 0, look: { x: 0, y: 0 } };
  const area = stage.closest('[data-tilt-area]') || stage;
  area.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ar = area.getBoundingClientRect();
    st.look.x = ((e.clientX - ar.left) / ar.width - 0.5); st.look.y = ((e.clientY - ar.top) / ar.height - 0.5);
    if (dragging) { velY = (e.clientX - lastX) * 0.012; velX = (e.clientY - lastY) * 0.008; spinY += velY; spinX = clamp(spinX + velX, -0.6, 0.6); lastX = e.clientX; lastY = e.clientY; }
  });
  area.addEventListener('pointerleave', () => { ptr.set(9, 9); st.look.x = st.look.y = 0; });
  if (fine) {
    canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); stage.classList.add('is-dragging'); });
    const up = () => { dragging = false; stage.classList.remove('is-dragging'); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }

  let isReady = false;
  function ready() {
    if (isReady) return; isReady = true;
    stage.classList.add('webgl-on');
    resize();
    if (hasGSAP) {
      gsap.to(st, { intro: 1, duration: 2.2, ease: 'expo.out', delay: 0.15 });
      gsap.to(pm, { opacity: 1, duration: 2.6, ease: 'power2.out', delay: 0.4 });
      ST.create({ trigger: passing ? stage : (stage.closest('.hero-shell') || stage), start: passing ? 'top bottom' : 'top top', end: 'bottom top', scrub: true, onUpdate: s => { st.scroll = passing ? (s.progress - 0.5) * 0.9 : s.progress; } });
    } else { st.intro = 1; pm.opacity = 0.85; }
  }

  const resize = () => fit(renderer, camera, stage);
  addEventListener('resize', resize);
  let on = true; visibleWatcher(stage, v => { on = v; });
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!on || !isReady) return;
    const t = clock.getElapsedTime();
    // inertia + spring back to rest when not dragging
    if (!dragging) { spinY *= 0.94; spinX *= 0.9; }
    const intro = st.intro, sc = st.scroll;
    pivot.rotation.y = lerp(-2.4, -0.42, intro) + spinY + st.look.x * 0.5 + sc * 1.25 + Math.sin(t * 0.6) * 0.04;
    pivot.rotation.x = spinX + st.look.y * 0.25 + Math.sin(t * 0.8) * 0.03 - sc * 0.25;
    pivot.rotation.z = lerp(0.25, 0.04, intro);
    pivot.position.y = Math.sin(t * 1.1) * 0.08 + sc * 0.6;
    const s = lerp(0.62, 1, intro) * (1 - sc * 0.22);
    pivot.scale.setScalar(s);
    shadow.material.opacity = 0.5 * intro * (1 - sc * 0.6);
    shadow.scale.setScalar(1 - Math.sin(t * 1.1) * 0.04);
    // dust: swirl, repel from pointer, spread on scroll
    ray.setFromCamera(ptr, camera); ray.ray.intersectPlane(plane, ptrWorld);
    const p = pg.attributes.position.array, rot = t * 0.05, spread = 1 + sc * 0.9;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < N; i++) {
      const k = i * 3, hx = home[k], hz = home[k + 2];
      const x0 = (hx * cr - hz * sr) * spread, z0 = (hx * sr + hz * cr), y0 = home[k + 1] * spread + Math.sin(t * 0.5 + seed[i]) * 0.12;
      const dx = x0 + off[k] - ptrWorld.x, dy = y0 + off[k + 1] - ptrWorld.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 2.6) { const f = (2.6 - d2) * 0.045; off[k] += dx * f; off[k + 1] += dy * f; off[k + 2] += f * 0.6; }
      off[k] *= 0.95; off[k + 1] *= 0.95; off[k + 2] *= 0.95;
      p[k] = x0 + off[k]; p[k + 1] = y0 + off[k + 1]; p[k + 2] = z0 + off[k + 2];
    }
    pg.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  });
}


/* ---------- 2b. Home hero: copper particles that gather into the Nerovique diamond and scatter under the pointer ---------- */
function initLogoField() {
  const canvas = document.querySelector('[data-logo-field]');
  if (!canvas) return;
  const host = canvas.parentElement;
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 16);
  // sample the mark: a diamond outline with an inner diamond, drawn on a small canvas
  const S = 240, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.translate(S / 2, S / 2); g.rotate(Math.PI / 4);
  g.strokeStyle = '#fff'; g.lineWidth = 11; g.strokeRect(-74, -74, 148, 148); g.lineWidth = 2; g.strokeRect(-96, -96, 192, 192);
  g.fillStyle = '#fff'; g.fillRect(-26, -26, 52, 52);
  const data = g.getImageData(0, 0, S, S).data, pts = [];
  for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) if (data[(y * S + x) * 4 + 3] > 128) pts.push([(x / S - 0.5) * 9, -(y / S - 0.5) * 9]);
  const N = small ? 1500 : 3600;
  const target = new Float32Array(N * 3), start = new Float32Array(N * 3), off = new Float32Array(N * 3), col = new Float32Array(N * 3), seed = new Float32Array(N), pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const p = pts[(Math.random() * pts.length) | 0];
    target.set([p[0] + (Math.random() - 0.5) * 0.12, p[1] + (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.9], i * 3);
    const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), r = 9 + Math.random() * 7;
    start.set([Math.sin(b) * Math.cos(a) * r, Math.sin(b) * Math.sin(a) * r, Math.cos(b) * r * 0.5], i * 3);
    const cc = COPPER.clone().lerp(Math.random() < 0.3 ? TEAL : CREAM, Math.random() * 0.5);
    col.set([cc.r, cc.g, cc.b], i * 3); seed[i] = Math.random() * 100;
  }
  pos.set(start);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: small ? 0.12 : 0.1, map: softDot(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const field = new THREE.Points(geo, mat);
  scene.add(field);
  const st = { form: 0, scroll: 0, lx: 0, ly: 0 };
  const ptr = new THREE.Vector2(9, 9), pw = new THREE.Vector3(99, 99, 0), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  host.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    st.lx = (e.clientX - r.left) / r.width - 0.5; st.ly = (e.clientY - r.top) / r.height - 0.5;
  });
  host.addEventListener('pointerleave', () => { ptr.set(9, 9); st.lx = st.ly = 0; });
  let ox = 0;
  const resize = () => { fit(renderer, camera, host); const wide = camera.aspect > 1.1; const halfW = Math.tan(THREE.MathUtils.degToRad(17.5)) * 16 * camera.aspect; ox = wide ? Math.min(halfW * 0.5, 5.6) : 0; field.position.y = wide ? 0 : 3.2; field.scale.setScalar(wide ? 0.82 : 0.5); };
  addEventListener('resize', resize); resize();
  host.classList.add('field-on');
  gsap.to(st, { form: 1, duration: 3.2, ease: 'expo.inOut', delay: 0.2 });
  ST.create({ trigger: host, start: 'top top', end: 'bottom top', scrub: true, onUpdate: s => { st.scroll = s.progress; } });
  let on = true; visibleWatcher(host, v => { on = v; });
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!on) return;
    const t = clock.getElapsedTime(), f = st.form, sc = st.scroll;
    field.position.x = ox;
    field.rotation.y = Math.sin(t * 0.25) * 0.35 + st.lx * 0.5;
    field.rotation.x = st.ly * 0.3;
    mat.opacity = 1 - sc * 0.8;
    ray.setFromCamera(ptr, camera); ray.ray.intersectPlane(plane, pw);
    field.worldToLocal(pw);
    const p = geo.attributes.position.array, burst = 1 + sc * 1.6;
    for (let i = 0; i < N; i++) {
      const k = i * 3, w = Math.sin(t * 0.8 + seed[i]) * 0.06;
      const tx = lerp(start[k], target[k] * burst, f), ty = lerp(start[k + 1], target[k + 1] * burst, f), tz = lerp(start[k + 2], target[k + 2] + sc * (seed[i] % 6 - 3), f);
      const dx = tx + off[k] - pw.x, dy = ty + off[k + 1] - pw.y, d2 = dx * dx + dy * dy;
      if (d2 < 3.2) { const fo = (3.2 - d2) * 0.06; off[k] += dx * fo; off[k + 1] += dy * fo; off[k + 2] += fo * 0.8; }
      off[k] *= 0.93; off[k + 1] *= 0.93; off[k + 2] *= 0.93;
      p[k] = tx + off[k] + w; p[k + 1] = ty + off[k + 1] + w * 0.6; p[k + 2] = tz + off[k + 2];
    }
    geo.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  });
}

/* ---------- 3. Journey: one fictional product page, fixed chapter by chapter (DOM + ScrollTrigger) ---------- */
function initJourney() {
  const sec = document.querySelector('[data-journey]');
  if (!sec) return;
  if (!hasGSAP || reduce) return; // keeps the static finished page + chapter list
  sec.classList.remove('jx-static');
  const steps = [...sec.querySelectorAll('.jx-step')];
  const list = sec.querySelector('.jx-steps');
  const win = sec.querySelector('.jx-win');
  let active = -1;
  const set = idx => {
    if (idx === active) return;
    active = idx;
    sec.classList.remove('s1', 's2', 's3', 's4');
    sec.classList.add('s' + (idx + 1));
    steps.forEach((el, i) => { el.classList.toggle('is-active', i === idx); el.querySelector('.jx-tab').setAttribute('aria-current', i === idx ? 'step' : 'false'); });
  };
  set(0);
  const trig = ST.create({
    trigger: sec, start: 'top top', end: 'bottom bottom',
    onUpdate: s => {
      sec.style.setProperty('--p', s.progress.toFixed(4));
      list.style.setProperty('--p', s.progress.toFixed(4));
      set(clamp(Math.floor(s.progress * 4 + 0.08), 0, 3));
    }
  });
  // the window settles in as the section arrives
  gsap.fromTo(win, { y: 60, scale: 0.94, rotateX: 8, opacity: 0.4 }, { y: 0, scale: 1, rotateX: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top 85%', end: 'top top', scrub: 0.6 } });
  if (fine) {
    const stage = sec.querySelector('.jx-stage');
    const rx = gsap.quickTo(win, 'rotationX', { duration: 0.8, ease: 'power3.out' });
    const ry = gsap.quickTo(win, 'rotationY', { duration: 0.8, ease: 'power3.out' });
    gsap.set(stage, { perspective: 1400 });
    stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 5); rx(-((e.clientY - r.top) / r.height - 0.5) * 4); });
    stage.addEventListener('pointerleave', () => { rx(0); ry(0); });
  }
  steps.forEach((el, i) => el.querySelector('.jx-tab').addEventListener('click', () => {
    const y = trig.start + (trig.end - trig.start) * ((i + 0.45) / 4);
    lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: 'smooth' });
  }));
}

/* ---------- 4. Micro-interactions: reversible reveals, scrubbed marquee, magnetic CTAs ---------- */
function initMotion() {
  if (!hasGSAP || reduce) return;
  gsap.utils.toArray('[data-gsap-rise]').forEach(el => {
    gsap.fromTo(el, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%', toggleActions: 'play none none reverse' } });
  });
  gsap.utils.toArray('[data-parallax] img').forEach(img => {
    gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
  });
  gsap.utils.toArray('[data-marquee]').forEach(row => {
    const dir = row.dataset.marquee === 'rtl' ? -1 : 1;
    gsap.fromTo(row, { xPercent: dir > 0 ? 0 : -25 }, { xPercent: dir > 0 ? -25 : 0, ease: 'none', scrollTrigger: { trigger: row, start: 'top bottom', end: 'bottom top', scrub: 0.8 } });
  });
  if (fine) document.querySelectorAll('.btn--copper, .nav-cta').forEach(b => {
    const xTo = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    const yTo = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.18); yTo((e.clientY - r.top - r.height / 2) * 0.28); });
    b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

if (canGL && hasGSAP) {
  document.querySelectorAll('[data-webgl-book]').forEach(c => { try { initHero(c); } catch (e) { console.warn('nv3d book off', e); } });
  try { initLogoField(); } catch (e) { console.warn('nv3d field off', e); }
}
try { initJourney(); } catch (e) { document.querySelector('[data-journey]')?.classList.add('jx-static', 's4'); console.warn('nv3d journey off', e); }
initMotion();
if (hasGSAP) addEventListener('load', () => ST.refresh());
