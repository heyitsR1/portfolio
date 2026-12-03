/* r1 — embers. sparks drifting up off a fire; scrolling gives them an updraft.
   the home page's take on fireflies.js. tells embers-sound.js when a bright one is born. */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const c = document.createElement('canvas');
  c.id = 'embers';
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1;';
  document.body.prepend(c);
  const ctx = c.getContext('2d');

  let W = 0, H = 0, dpr = 1, motes = [], raf = null, last = 0, lastY = scrollY;
  const state = window.EMBERS = { lift: 0 };   // read by the sound

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = W < 720 ? 22 : 46;
    motes = Array.from({ length: n }, () => spawn(true));
  }

  function spawn(anywhere) {
    const big = Math.random() < 0.12;
    const m = {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 10 + Math.random() * 60,
      vy: (big ? 10 : 6) + Math.random() * 16,          // px/s upward
      sway: 6 + Math.random() * 18, f: 0.2 + Math.random() * 0.5, ph: Math.random() * 6.28,
      r: big ? 1.6 + Math.random() : 0.5 + Math.random() * 0.9,
      tw: Math.random() * 6.28
    };
    if (big && !anywhere) dispatchEvent(new CustomEvent('ember', { detail: { x: m.x / W } }));
    return m;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    state.lift *= 0.92;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= (m.vy + state.lift) * dt;
      if (m.y < -20) { motes[i] = spawn(false); continue; }
      m.tw += dt * (1.2 + m.f);
      const x = m.x + Math.sin(now / 1000 * m.f + m.ph) * m.sway;
      const k = Math.max(0, Math.min(1, m.y / H * 1.4)) * (0.55 + 0.45 * Math.sin(m.tw)); // fade near the top
      const R = m.r * 6;
      const g = ctx.createRadialGradient(x, m.y, 0, x, m.y, R);
      g.addColorStop(0, `rgba(255,214,90,${0.5 * k})`);
      g.addColorStop(0.4, `rgba(244,180,23,${0.12 * k})`);
      g.addColorStop(1, 'rgba(244,160,23,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, m.y, R, 0, 6.283); ctx.fill();
      ctx.fillStyle = `rgba(255,240,190,${0.9 * k})`;
      ctx.beginPath(); ctx.arc(x, m.y, m.r * 0.6, 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = null; } }

  addEventListener('scroll', () => {
    const d = scrollY - lastY; lastY = scrollY;
    if (d > 0) state.lift = Math.min(160, state.lift + d * 0.8);
  }, { passive: true });
  addEventListener('resize', size, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  size();
  start();
})();
