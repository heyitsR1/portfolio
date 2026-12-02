/* 02 · embers — the fireflies stop wandering and start rising, like sparks off a fire.
   replaces js/fireflies.js on this page. */
(function () {
  if (LAB.reduced) return;
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1;';
  document.body.prepend(c);
  const ctx = c.getContext('2d');
  let W, H, dpr, motes = [], raf, last = 0, lift = 0, lastY = scrollY;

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
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 10 + Math.random() * 60,
      vy: (big ? 10 : 6) + Math.random() * 16,    // px/s upward, slow
      sway: 6 + Math.random() * 18, f: 0.2 + Math.random() * 0.5, ph: Math.random() * 6.28,
      r: big ? 1.6 + Math.random() : 0.5 + Math.random() * 0.9,
      tw: Math.random() * 6.28, x0: 0
    };
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    lift *= 0.92;                       // scroll gives them a little updraft, then it fades
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= (m.vy + lift) * dt;
      m.tw += dt * (1.2 + m.f);
      const x = m.x + Math.sin(now / 1000 * m.f + m.ph) * m.sway;
      const life = Math.min(1, m.y / H * 1.4);       // fade out as they near the top
      if (m.y < -20) { motes[i] = spawn(false); continue; }
      const k = Math.max(0, life) * (0.55 + 0.45 * Math.sin(m.tw));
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
  addEventListener('scroll', () => { const d = scrollY - lastY; lastY = scrollY; if (d > 0) lift = Math.min(160, lift + d * 0.8); }, { passive: true });
  addEventListener('resize', size, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = null; } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  size(); raf = requestAnimationFrame(frame);
})();
