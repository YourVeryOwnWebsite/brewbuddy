/**
 * BrewBuddy — scripts.js
 * Vanilla JS only. No libraries except Three.js loaded in <head>.
 * Responsibilities:
 *   1. Mobile nav toggle
 *   2. IntersectionObserver reveal animations
 *   3. Three.js 3D pour-over brewer (hero canvas)
 *   4. Waitlist form handling
 */

/* ============================================================
   1. MOBILE NAV TOGGLE
============================================================ */
(function initNav() {
  const toggle = document.querySelector('.nav-toggle');
  const links  = document.querySelector('.nav-links');
  if (!toggle || !links) return;

  toggle.addEventListener('click', function () {
    const isOpen = links.classList.toggle('is-open');
    toggle.classList.toggle('is-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  // Close nav when a link is clicked
  links.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      links.classList.remove('is-open');
      toggle.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
})();

/* ============================================================
   2. INTERSECTION OBSERVER — REVEAL ANIMATIONS
============================================================ */
(function initReveal() {
  // Respect reduced-motion
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  const elements = document.querySelectorAll('.reveal');
  if (!elements.length) return;

  const observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  elements.forEach(function (el) { observer.observe(el); });
})();

/* ============================================================
   3. THREE.JS — 3D POUR-OVER BREWER
   Guard with typeof THREE so the page degrades if CDN fails.
============================================================ */
(function initBrewCanvas() {
  if (typeof THREE === 'undefined') return;

  const canvas = document.getElementById('brew-canvas');
  if (!canvas) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- Renderer --- */
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  /* --- Scene & camera --- */
  const scene  = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 1.2, 6);
  camera.lookAt(0, 0.2, 0);

  /* --- Resize helper --- */
  function syncSize() {
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  syncSize();
  window.addEventListener('resize', syncSize);

  /* ---- Materials ---- */
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xfafaf8,
    roughness: 0.35,
    metalness: 0.05
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e1e1e,
    roughness: 0.6,
    metalness: 0.1
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaaddff,
    roughness: 0.05,
    metalness: 0,
    transmission: 0.88,
    transparent: true,
    opacity: 0.45,
    thickness: 0.5
  });

  const coffeeMat = new THREE.MeshStandardMaterial({
    color: 0x3d1c02,
    roughness: 0.9,
    metalness: 0
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x6366f1,
    roughness: 0.3,
    metalness: 0.4,
    emissive: 0x6366f1,
    emissiveIntensity: 0.25
  });

  /* ---- Group that will rotate ---- */
  const brewGroup = new THREE.Group();
  scene.add(brewGroup);

  /* ==========================================
     BUILD THE POUR-OVER DRIPPER (V60-style)
  ========================================== */

  /* --- Conical dripper body (lathe geometry) --- */
  const dripperPoints = [];
  // From top rim down to cone tip (scaled around y=0 as midpoint)
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    // Outer rim radius tapers from 0.78 at top to 0.08 at bottom
    const r = 0.78 * (1 - t) + 0.08 * t;
    const y = 0.9 - t * 1.35;
    dripperPoints.push(new THREE.Vector2(r, y));
  }
  const dripperGeo = new THREE.LatheGeometry(dripperPoints, 48);
  const dripper    = new THREE.Mesh(dripperGeo, ceramicMat);
  dripper.castShadow = true;
  brewGroup.add(dripper);

  /* --- Rim ring --- */
  const rimGeo  = new THREE.TorusGeometry(0.78, 0.035, 12, 48);
  const rim      = new THREE.Mesh(rimGeo, ceramicMat);
  rim.position.y = 0.9;
  rim.castShadow = true;
  brewGroup.add(rim);

  /* --- Ribs on the inside (raised ridges — small boxes rotated) --- */
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    const ribGeo = new THREE.BoxGeometry(0.03, 0.85, 0.035);
    const rib    = new THREE.Mesh(ribGeo, ceramicMat);
    rib.position.set(Math.cos(angle) * 0.55, 0.1, Math.sin(angle) * 0.55);
    rib.rotation.y = -angle;
    brewGroup.add(rib);
  }

  /* --- Paper filter cone (slightly inside dripper) --- */
  const filterPoints = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const r = 0.7 * (1 - t) + 0.04 * t;
    const y = 0.84 - t * 1.2;
    filterPoints.push(new THREE.Vector2(r, y));
  }
  const filterGeo = new THREE.LatheGeometry(filterPoints, 40);
  const filter    = new THREE.Mesh(filterGeo, new THREE.MeshStandardMaterial({
    color: 0xf0e8d0,
    roughness: 0.95,
    metalness: 0,
    side: THREE.FrontSide
  }));
  brewGroup.add(filter);

  /* --- Coffee bed inside filter (disc) --- */
  const coffeeGeo = new THREE.CylinderGeometry(0.55, 0.08, 0.08, 40);
  const coffee    = new THREE.Mesh(coffeeGeo, coffeeMat);
  coffee.position.y = 0.5;
  brewGroup.add(coffee);

  /* --- Handle (torus arc) --- */
  const handleGeo = new THREE.TorusGeometry(0.42, 0.055, 14, 40, Math.PI * 1.05);
  const handle    = new THREE.Mesh(handleGeo, ceramicMat);
  handle.rotation.z = Math.PI * 0.5;
  handle.rotation.y = Math.PI * 0.5;
  handle.position.set(0.88, -0.05, 0);
  handle.castShadow = true;
  brewGroup.add(handle);

  /* ==========================================
     SERVER / STAND BENEATH DRIPPER
  ========================================== */

  /* --- Neck connector --- */
  const neckGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.32, 20);
  const neck    = new THREE.Mesh(neckGeo, darkMat);
  neck.position.y = -0.61;
  brewGroup.add(neck);

  /* --- Collar ring (accent) --- */
  const collarGeo  = new THREE.TorusGeometry(0.14, 0.045, 10, 30);
  const collar     = new THREE.Mesh(collarGeo, accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -0.52;
  brewGroup.add(collar);

  /* --- Carafe / glass server body --- */
  const carafePoints = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    // Bell shape: wide mid, narrows at top for neck
    let r;
    if (t < 0.6) {
      r = 0.62 + 0.12 * Math.sin(t * Math.PI / 0.6);
    } else {
      r = 0.62 * (1 - (t - 0.6) / 0.4) + 0.22 * ((t - 0.6) / 0.4);
    }
    const y = -0.77 - t * 1.5;
    carafePoints.push(new THREE.Vector2(r, y));
  }
  const carafeGeo = new THREE.LatheGeometry(carafePoints, 48);
  const carafe    = new THREE.Mesh(carafeGeo, glassMat);
  carafe.castShadow = true;
  brewGroup.add(carafe);

  /* --- Base disk --- */
  const baseGeo = new THREE.CylinderGeometry(0.64, 0.58, 0.065, 40);
  const base    = new THREE.Mesh(baseGeo, darkMat);
  base.position.y = -2.28;
  base.castShadow = true;
  brewGroup.add(base);

  /* --- Coffee liquid inside carafe (tinted disc) --- */
  const liquidGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.22, 36);
  const liquid    = new THREE.Mesh(liquidGeo, new THREE.MeshStandardMaterial({
    color: 0x4a1e00,
    roughness: 0.7,
    metalness: 0,
    transparent: true,
    opacity: 0.85
  }));
  liquid.position.y = -2.1;
  brewGroup.add(liquid);

  /* --- Carafe handle --- */
  const cHandleGeo = new THREE.TorusGeometry(0.38, 0.048, 12, 36, Math.PI * 1.1);
  const cHandle    = new THREE.Mesh(cHandleGeo, darkMat);
  cHandle.rotation.z = Math.PI * 0.5;
  cHandle.rotation.y = -Math.PI * 0.5;
  cHandle.position.set(-0.82, -1.5, 0);
  brewGroup.add(cHandle);

  /* --- Glowing accent ring on carafe --- */
  const cRingGeo   = new THREE.TorusGeometry(0.66, 0.03, 10, 48);
  const cRing      = new THREE.Mesh(cRingGeo, accentMat);
  cRing.rotation.x = Math.PI / 2;
  cRing.position.y = -0.78;
  brewGroup.add(cRing);

  /* Position entire brew group */
  brewGroup.position.y = 0.6;

  /* ---- Lights ---- */
  const ambient = new THREE.AmbientLight(0xffffff, 0.55);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.position.set(4, 6, 5);
  keyLight.castShadow = true;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x6366f1, 0.7);
  fillLight.position.set(-4, 2, -3);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x22d3ee, 0.5);
  rimLight.position.set(0, -3, 6);
  scene.add(rimLight);

  const topLight = new THREE.PointLight(0xffffff, 0.6, 8);
  topLight.position.set(0, 5, 2);
  scene.add(topLight);

  /* ---- Pointer / drag interaction ---- */
  let isDragging  = false;
  let prevX       = 0;
  let dragVelX    = 0;
  let targetRotY  = 0;
  let currentRotY = 0;

  canvas.addEventListener('pointerdown', function (e) {
    isDragging = true;
    prevX      = e.clientX;
    dragVelX   = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    dragVelX   = dx;
    targetRotY += dx * 0.012;
    prevX      = e.clientX;
  });

  canvas.addEventListener('pointerup', function () { isDragging = false; });
  canvas.addEventListener('pointercancel', function () { isDragging = false; });

  /* ---- Touch passthrough for drag ---- */
  canvas.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });

  /* ---- Animation loop ---- */
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);

    const elapsed = clock.getElapsedTime();

    if (!prefersReduced) {
      if (!isDragging) {
        // Slow auto-rotation + momentum decay
        targetRotY   += 0.004;
        dragVelX     *= 0.90;
      }

      // Lerp current rotation toward target
      currentRotY += (targetRotY - currentRotY) * 0.07;
      brewGroup.rotation.y = currentRotY;

      // Gentle float
      brewGroup.position.y = 0.6 + Math.sin(elapsed * 0.6) * 0.06;

      // Subtle accent pulse
      accentMat.emissiveIntensity = 0.18 + Math.sin(elapsed * 1.8) * 0.1;
    } else {
      // Static if user prefers reduced motion
      brewGroup.rotation.y = Math.PI * 0.2;
    }

    renderer.render(scene, camera);
  }

  animate();
})();

/* ============================================================
   4. WAITLIST FORM
============================================================ */
(function initWaitlistForm() {
  const form    = document.getElementById('waitlist-form');
  const success = document.getElementById('waitlist-success');
  if (!form || !success) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const email = form.querySelector('input[type="email"]').value.trim();

    // Basic email check
    if (!email || !email.includes('@')) {
      const input = form.querySelector('input[type="email"]');
      input.focus();
      input.style.borderColor = '#f87171';
      setTimeout(function () { input.style.borderColor = ''; }, 2000);
      return;
    }

    // In production, post to your mailing list endpoint here.
    // For now, show a success message.
    form.querySelector('.waitlist__field').style.display = 'none';
    form.querySelector('.waitlist__note').style.display  = 'none';
    success.hidden = false;
  });
})();