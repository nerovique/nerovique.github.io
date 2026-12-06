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

/* ---------- 3. Journey: scattered screens → copper funnel → one clear page ---------- */
function screenTexture(i) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 320;
  const g = c.getContext('2d');
  const hues = ['#1b2438', '#22314d', '#1a3b38', '#2b2236', '#30261c'];
  g.fillStyle = hues[i % hues.length]; g.fillRect(0, 0, 256, 320);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, 256, 26);
  ['#e86b5f', '#e8b95f', '#6bd18a'].forEach((cl, j) => { g.fillStyle = cl; g.beginPath(); g.arc(14 + j * 13, 13, 4, 0, 7); g.fill(); });
  g.fillStyle = 'rgba(243,237,225,.14)'; g.fillRect(18, 40, 220, 120);
  g.fillStyle = 'rgba(227,163,111,.55)'; g.beginPath(); g.arc(128, 100, 30 + (i % 3) * 6, 0, 7); g.fill();
  g.fillStyle = 'rgba(243,237,225,.75)'; g.fillRect(18, 176, 150 - (i % 4) * 18, 14);
  g.fillStyle = 'rgba(243,237,225,.35)'; for (let r = 0; r < 4; r++) g.fillRect(18, 202 + r * 14, 210 - ((i + r) % 3) * 40, 6);
  g.fillStyle = 'rgba(243,237,225,.55)'; g.fillRect(18, 272, 90, 26);
  g.fillStyle = '#fff'; g.font = '600 13px Inter, sans-serif'; g.fillText('$' + (19 + i * 7), 190, 290);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function clearPageTexture() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 800;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 800); bg.addColorStop(0, '#f6f1e7'); bg.addColorStop(1, '#ece3d2');
  g.fillStyle = bg; g.fillRect(0, 0, 640, 800);
  g.fillStyle = '#0d1321'; g.fillRect(0, 0, 640, 54);
  g.fillStyle = '#e3a36f'; g.font = '600 20px Inter, sans-serif'; g.fillText('fictional-store.example', 28, 34);
  g.fillStyle = '#dcd2bf'; roundRect(g, 40, 84, 560, 300, 22); g.fill();
  // kettle silhouette
  g.fillStyle = '#0d1321'; g.save(); g.translate(250, 140); g.scale(1.6, 1.6);
  g.beginPath(); g.moveTo(30, 88); g.lineTo(82, 88); g.quadraticCurveTo(91, 88, 91, 78); g.lineTo(87, 44); g.quadraticCurveTo(86, 31, 72, 31); g.lineTo(42, 31); g.quadraticCurveTo(28, 31, 27, 44); g.lineTo(23, 78); g.quadraticCurveTo(23, 88, 30, 88); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#0d1321'; g.lineCap = 'round'; g.beginPath(); g.moveTo(89, 40); g.quadraticCurveTo(104, 44, 104, 58); g.quadraticCurveTo(104, 76, 89, 76); g.stroke();
  g.beginPath(); g.moveTo(27, 52); g.quadraticCurveTo(10, 46, 4, 22); g.stroke(); g.restore();
  g.fillStyle = '#7a6a55'; g.font = '500 18px Inter, sans-serif'; g.fillText('22 cm', 520, 360);
  g.fillStyle = '#5b6170'; g.font = '500 19px Inter, sans-serif'; g.fillText('Gooseneck pour-over kettle · 0.8 L', 40, 430);
  g.fillStyle = '#0d1321'; g.font = '400 44px "Instrument Serif", Georgia, serif'; g.fillText('Gooseneck Kettle, Matte Black', 40, 482);
  g.fillStyle = '#39404f'; g.font = '400 19px Inter, sans-serif';
  ['Stainless steel, 0.8 L', 'Gas, electric and induction', '22 × 26 cm · 640 g'].forEach((s, i) => { g.fillText('•  ' + s, 40, 526 + i * 30); });
  g.fillStyle = '#e9dcc6'; roundRect(g, 40, 622, 560, 60, 14); g.fill();
  g.fillStyle = '#0d1321'; g.font = '600 20px Inter, sans-serif'; g.fillText('Total to your door $53', 60, 660);
  g.fillStyle = '#5b6170'; g.font = '400 17px Inter, sans-serif'; g.fillText('Kettle $48 · Shipping $5', 340, 660);
  const bt = g.createLinearGradient(0, 700, 0, 760); bt.addColorStop(0, '#c97b3f'); bt.addColorStop(1, '#a95a26');
  g.fillStyle = bt; roundRect(g, 40, 700, 560, 62, 31); g.fill();
  g.fillStyle = '#fffaf2'; g.font = '600 21px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('Add to basket · $53 total', 320, 739);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

function initJourney() {
  const sec = document.querySelector('[data-journey]');
  if (!sec) return;
  if (!canGL || !hasGSAP) { sec.classList.add('j-static'); return; }
  sec.classList.remove('j-static');
  const canvas = sec.querySelector('canvas');
  const view = sec.querySelector('.j-view');
  const renderer = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.4, 14);
  lights(scene);

  // funnel: a copper lathe, open at both ends
  const prof = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; prof.push(new THREE.Vector2(0.35 + Math.pow(t, 2.2) * 3.1, -1.6 + t * 3.4)); }
  const funnelMat = new THREE.MeshStandardMaterial({ color: '#e0a06a', emissive: '#3a1c08', metalness: 0.6, roughness: 0.32, side: THREE.DoubleSide, transparent: true, opacity: 0 });
  const funnel = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), funnelMat);
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.LatheGeometry(prof, 32)), new THREE.LineBasicMaterial({ color: '#f0c497', transparent: true, opacity: 0 }));
  const funnelG = new THREE.Group(); funnelG.add(funnel, wire); funnelG.position.y = -0.2; funnelG.rotation.x = 0.32; scene.add(funnelG);

  // scattered screens
  const M = small ? 9 : 12, screens = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < M; i++) {
    const mat = new THREE.MeshStandardMaterial({ map: screenTexture(i), roughness: 0.5, metalness: 0.05, transparent: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2), mat);
    const a = (i / M) * Math.PI * 2;
    m.userData = {
      s0: { p: new THREE.Vector3(rnd(-6.5, 6.5) * (small ? 0.55 : 1), rnd(-3, 4.2), rnd(-4, 2)), r: new THREE.Euler(rnd(-.6, .6), rnd(-1, 1), rnd(-.5, .5)), o: 1, s: 1 },
      s1: { p: new THREE.Vector3(Math.cos(a) * 4.4, 2.6 + Math.sin(a * 2) * 0.35, Math.sin(a) * 2.2), r: new THREE.Euler(0, -a + Math.PI / 2, 0), o: i % 3 === 0 ? 0.22 : 1, s: 0.85 },
      s2: { p: new THREE.Vector3(Math.cos(a) * 0.4, -1.4, Math.sin(a) * 0.3), r: new THREE.Euler(0.4, -a, 0), o: 0, s: 0.15 },
      phase: Math.random() * 6
    };
    screens.push(m); scene.add(m);
  }
  // the one clear page
  const pageMat = new THREE.MeshStandardMaterial({ map: clearPageTexture(), roughness: 0.6, transparent: true, opacity: 0 });
  const page = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4), pageMat); scene.add(page);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: '#e3a36f', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(9, 9, 1); glow.position.z = -1; scene.add(glow);

  const steps = [...sec.querySelectorAll('.j-step')];
  const dots = [...sec.querySelectorAll('.j-dots button')];
  const fill = sec.querySelector('.j-dots .j-fill');
  let prog = 0, active = -1;
  const look = { x: 0, y: 0 };
  view.addEventListener('pointermove', e => { const r = view.getBoundingClientRect(); look.x = (e.clientX - r.left) / r.width - 0.5; look.y = (e.clientY - r.top) / r.height - 0.5; });

  const trig = ST.create({
    trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 0.6,
    onUpdate: s => {
      prog = s.progress;
      const idx = clamp(Math.floor(prog * 4), 0, 3);
      if (fill) fill.style.transform = `scaleX(${prog})`;
      if (idx !== active) {
        active = idx;
        steps.forEach((el, i) => el.classList.toggle('is-active', i === idx));
        dots.forEach((b, i) => { b.classList.toggle('is-active', i === idx); b.classList.toggle('is-done', i < idx); b.setAttribute('aria-current', i === idx ? 'step' : 'false'); });
      }
    }
  });
  dots.forEach((b, i) => b.addEventListener('click', () => {
    const y = trig.start + (trig.end - trig.start) * ((i + 0.5) / 4);
    lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo({ top: y, behavior: 'smooth' });
  }));

  const resize = () => { fit(renderer, camera, view); camZ = 14 * Math.pow(Math.max(1, 1.25 / camera.aspect), 0.8); camY = camera.aspect < 1 ? 1.6 : 0.4; };
  let camZ = 14, camY = 0.4;
  addEventListener('resize', resize); resize();
  let on = false; visibleWatcher(sec, v => { on = v; if (v) resize(); });
  const clock = new THREE.Clock();
  const tmpQ = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  renderer.setAnimationLoop(() => {
    if (!on) return;
    const t = clock.getElapsedTime();
    // stage n is "held" in the middle of its quarter; transitions happen around the boundaries
    const band = (a, b) => smooth(clamp((prog - a) / (b - a), 0, 1));
    const a1 = band(0.14, 0.3), a2 = band(0.44, 0.78), a3 = band(0.79, 0.9);
    screens.forEach(m => {
      const u = m.userData, f = Math.sin(t * 0.7 + u.phase) * 0.12;
      const p1 = u.s0.p.clone().lerp(u.s1.p, a1), p = p1.lerp(u.s2.p, a2);
      m.position.set(p.x, p.y + f * (1 - a2), p.z);
      qa.setFromEuler(u.s0.r); qb.setFromEuler(u.s1.r); tmpQ.slerpQuaternions(qa, qb, a1); qb.setFromEuler(u.s2.r); tmpQ.slerp(qb, a2);
      m.quaternion.copy(tmpQ);
      m.scale.setScalar(lerp(lerp(u.s0.s, u.s1.s, a1), u.s2.s, a2));
      m.material.opacity = lerp(lerp(u.s0.o, u.s1.o, a1), u.s2.o, smooth(clamp((a2 - 0.55) / 0.45, 0, 1)));
      m.visible = m.material.opacity > 0.01;
    });
    funnelMat.opacity = smooth(clamp(a1 * 1.2, 0, 1)) * (1 - a3 * 0.75) * 0.92;
    wire.material.opacity = funnelMat.opacity * 0.35;
    funnelG.scale.setScalar(lerp(0.6, 1, a1) * lerp(1, 0.7, a3));
    funnelG.rotation.y = t * 0.25;
    funnelG.position.y = lerp(-0.2, -3.2, a3);
    page.material.opacity = a3;
    page.position.set(0, lerp(-2.6, 0.15, a3), lerp(-2, 1.2, a3));
    page.rotation.set(lerp(0.6, 0, a3) + look.y * 0.12, look.x * 0.3 + Math.sin(t * 0.5) * 0.04, 0);
    page.scale.setScalar(lerp(0.3, 1, a3));
    glow.material.opacity = 0.18 + a3 * 0.4 + a2 * 0.25 * (1 - a3);
    glow.position.y = lerp(-1.2, 0.2, a3);
    camera.position.set(look.x * 0.8, camY - look.y * 0.5, camZ); camera.lookAt(0, camY - 0.2, 0);
    renderer.render(scene, camera);
  });
}

/* ---------- 4. Micro-interactions: reversible reveals, scrubbed marquee, magnetic CTAs ---------- */
function initMotion() {
  if (!hasGSAP || reduce) return;
  gsap.utils.toArray('[data-gsap-rise]').forEach(el => {
    gsap.fromTo(el, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%', toggleActions: 'play none none reverse' } });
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
try { initJourney(); } catch (e) { document.querySelector('[data-journey]')?.classList.add('j-static'); console.warn('nv3d journey off', e); }
initMotion();
if (hasGSAP) addEventListener('load', () => ST.refresh());
