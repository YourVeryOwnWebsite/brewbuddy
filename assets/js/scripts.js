/**
 * BrewBuddy — scripts.js
 * Vanilla JS only. No external libraries.
 * Responsibilities:
 *   1. Mobile nav toggle
 *   2. IntersectionObserver reveal animations
 *   3. Brew timer widget (functional pour-over countdown)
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
   3. BREW TIMER WIDGET
   A real four-stage pour-over countdown: Bloom, First Pour,
   Second Pour, Drawdown. Drives the SVG coffee fill level and
   drip stream, the progress bar with stage markers, the big
   countdown readout, and the target water weight.
============================================================ */
(function initBrewTimer() {
  const stageEl    = document.getElementById('timer-stage');
  const timeEl     = document.getElementById('timer-time');
  const targetEl   = document.getElementById('timer-target');
  const fillEl     = document.getElementById('timer-fill');
  const trackEl    = document.getElementById('timer-track');
  const liquidEl   = document.getElementById('brew-liquid');
  const dripEl     = document.getElementById('brew-drip');
  const startBtn   = document.getElementById('timer-start');
  const pauseBtn   = document.getElementById('timer-pause');
  const resetBtn   = document.getElementById('timer-reset');

  if (!stageEl || !timeEl || !targetEl || !fillEl || !liquidEl || !dripEl || !startBtn || !pauseBtn || !resetBtn) {
    return;
  }

  const stages = [
    { name: 'Bloom',       duration: 45, target: 40 },
    { name: 'First Pour',  duration: 75, target: 150 },
    { name: 'Second Pour', duration: 90, target: 250 },
    { name: 'Drawdown',    duration: 45, target: 300 }
  ];

  const TOTAL = stages.reduce(function (sum, s) { return sum + s.duration; }, 0);

  // SVG liquid fill geometry (matches the carafe path in the markup)
  const FILL_BOTTOM_Y = 206;
  const MAX_FILL_HEIGHT = 88; // rises from the carafe base up into its widest body

  const markers = trackEl ? Array.from(trackEl.querySelectorAll('.brew-timer__marker')) : [];

  let elapsed = 0;          // seconds elapsed across the whole brew
  let isRunning = false;
  let rafId = null;
  let lastTimestamp = null;

  function formatTime(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return m + ':' + String(s).padStart(2, '0');
  }

  function getStageInfo(time) {
    let acc = 0;
    for (let i = 0; i < stages.length; i++) {
      const stageEnd = acc + stages[i].duration;
      if (time < stageEnd || i === stages.length - 1) {
        return { index: i, stage: stages[i], start: acc, end: stageEnd };
      }
      acc = stageEnd;
    }
    return { index: 0, stage: stages[0], start: 0, end: stages[0].duration };
  }

  function updateUI() {
    const clamped = Math.min(elapsed, TOTAL);
    const done = clamped >= TOTAL;
    const info = getStageInfo(clamped);
    const remainInStage = info.end - clamped;
    const progressRatio = clamped / TOTAL;

    stageEl.textContent = done ? 'Brew complete' : info.stage.name;
    timeEl.textContent = done ? '0:00' : formatTime(remainInStage);
    targetEl.textContent = info.stage.target + 'g';
    fillEl.style.width = (progressRatio * 100) + '%';

    // Stage markers: mark complete once elapsed passes their cumulative end
    let acc = 0;
    markers.forEach(function (marker, i) {
      acc += stages[i].duration;
      const isComplete = clamped >= acc - 0.001;
      const isActive = !done && info.index === i;
      marker.classList.toggle('is-complete', isComplete);
      marker.classList.toggle('is-active', isActive);
    });

    // Coffee fill level in the carafe — slowly rises as the brew progresses
    const fillHeight = MAX_FILL_HEIGHT * progressRatio;
    liquidEl.setAttribute('y', String(FILL_BOTTOM_Y - fillHeight));
    liquidEl.setAttribute('height', String(fillHeight));

    // Drip stream + droplet visible only while actively running
    dripEl.classList.toggle('is-dripping', isRunning && !done);

    // Buttons
    startBtn.disabled = isRunning || done;
    pauseBtn.disabled = !isRunning;
    startBtn.textContent = (elapsed > 0 && !isRunning && !done) ? 'Resume' : 'Start';

    if (done) {
      resetBtn.focus({ preventScroll: true });
    }
  }

  function loop(timestamp) {
    if (!isRunning) return;
    if (lastTimestamp === null) lastTimestamp = timestamp;
    const delta = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    elapsed = Math.min(elapsed + delta, TOTAL);
    updateUI();

    if (elapsed >= TOTAL) {
      isRunning = false;
      updateUI();
      return;
    }

    rafId = requestAnimationFrame(loop);
  }

  startBtn.addEventListener('click', function () {
    if (elapsed >= TOTAL) return;
    isRunning = true;
    lastTimestamp = null;
    rafId = requestAnimationFrame(loop);
    updateUI();
  });

  pauseBtn.addEventListener('click', function () {
    isRunning = false;
    if (rafId) cancelAnimationFrame(rafId);
    updateUI();
  });

  resetBtn.addEventListener('click', function () {
    isRunning = false;
    if (rafId) cancelAnimationFrame(rafId);
    elapsed = 0;
    lastTimestamp = null;
    updateUI();
  });

  // Initial paint
  updateUI();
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