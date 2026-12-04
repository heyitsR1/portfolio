/* r1 — embers. sparks drifting up off a fire; scrolling gives them an updraft.
   every page has them; <body data-embers="quiet"> keeps it to half as many where there's reading to do.
   tells embers-sound.js when a bright one is born. EMBERS.burst(rect) throws a handful up from a spot. */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const c = document.createElement('canvas');
  c.id = 'embers';
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1;';
  document.body.prepend(c);
  const ctx = c.getContext('2d');

  let W = 0, H = 0, dpr = 1, motes = [], raf = null, last = 0, lastY = scrollY;
  const state = window.EMBERS = { lift: 0, burst };   // lift is read by the sound
  const density = document.body.dataset.embers === 'quiet' ? 0.5 : 1;

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(140, Math.max(34, W * H / 11000)) * density);   // ~120 on a laptop, ~34 on a phone
    motes = Array.from({ length: n }, () => spawn(true));
  }

  function spawn(anywhere) {
    const big = Math.random() < 0.18;
    const m = {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 10 + Math.random() * 60,
      vy: (big ? 10 : 6) + Math.random() * 16,          // px/s upward
      sway: 6 + Math.random() * 18, f: 0.2 + Math.random() * 0.5, ph: Math.random() * 6.28,
      r: big ? 1.9 + Math.random() * 1.2 : 0.7 + Math.random() * 1.0,
      tw: Math.random() * 6.28, boost: 0
    };
    if (big && !anywhere) dispatchEvent(new CustomEvent('ember', { detail: { x: m.x / W } }));
    return m;
  }

  // a handful of sparks thrown up from somewhere on screen (a rect in viewport px), then left to the draft
  function burst(r, count) {
    if (!W) return;
    const k = count || 36;
    for (let i = 0; i < k; i++) {
      const big = Math.random() < 0.3;
      motes.push({
        x: r.left + Math.random() * r.width, y: r.top + Math.pow(Math.random(), 0.7) * r.height,
        vy: 12 + Math.random() * 18, boost: 60 + Math.random() * 120,
        sway: 4 + Math.random() * 14, f: 0.3 + Math.random() * 0.6, ph: Math.random() * 6.28,
        r: big ? 1.8 + Math.random() * 1.2 : 0.8 + Math.random() * 1.0,
        tw: Math.random() * 6.28, extra: true
      });
    }
    dispatchEvent(new CustomEvent('ember', { detail: { x: (r.left + r.width / 2) / W } }));
    start();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    state.lift *= 0.92;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= (m.vy + m.boost + state.lift) * dt;
      m.boost *= Math.pow(0.25, dt);
      if (m.y < -20) {
        if (m.extra) { motes.splice(i--, 1); continue; }
        motes[i] = spawn(false); continue;
      }
      m.tw += dt * (1.2 + m.f);
      const x = m.x + Math.sin(now / 1000 * m.f + m.ph) * m.sway;
      const k = Math.max(0, Math.min(1, m.y / H * 1.6)) * (0.65 + 0.35 * Math.sin(m.tw)); // fade near the top
      const R = m.r * 7;
      const g = ctx.createRadialGradient(x, m.y, 0, x, m.y, R);
      g.addColorStop(0, `rgba(255,214,90,${0.7 * k})`);
      g.addColorStop(0.35, `rgba(244,180,23,${0.2 * k})`);
      g.addColorStop(1, 'rgba(244,160,23,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, m.y, R, 0, 6.283); ctx.fill();
      ctx.fillStyle = `rgba(255,244,200,${k})`;
      ctx.beginPath(); ctx.arc(x, m.y, m.r * 0.7, 0, 6.283); ctx.fill();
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
