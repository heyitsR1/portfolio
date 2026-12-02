/* 06 · tide — a rising wave at the foot of the hero. the lines climb left to right,
   swell where the cursor is, and lift as you scroll. */
document.addEventListener('DOMContentLoaded', () => {
  const hero = document.querySelector('.hero');
  const c = document.createElement('canvas'); c.className = 'tide'; c.setAttribute('aria-hidden', 'true');
  hero.prepend(c);
  const ctx = c.getContext('2d');
  let W, H, dpr, mx = -1, swell = 0, raf, t0 = performance.now();
  const LINES = 7;
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = c.clientWidth; H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (LAB.reduced) draw(0);
  }
  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    const p = Math.min(1, scrollY / innerHeight);
    for (let j = 0; j < LINES; j++) {
      const k = j / (LINES - 1);
      ctx.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const u = x / W;
        const base = H * (0.92 - k * 0.09) - u * H * (0.28 + p * 0.25);    // climbs left → right
        const amp = (4 + 22 * u * u) * (1 + k * 0.4);                         // and grows as it climbs
        const near = mx < 0 ? 0 : Math.exp(-Math.pow((x - mx) / 140, 2)) * swell;
        const y = base
          + Math.sin(u * 9 - t * 0.6 + j * 0.55) * amp
          + Math.sin(u * 23 + t * 0.9 + j) * amp * 0.18
          - near * 26 * Math.sin(t * 2.2 + x / 60 + j * 0.3);
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      const g = ctx.createLinearGradient(0, 0, W, 0);
      const a = 0.05 + (1 - k) * 0.22;
      g.addColorStop(0, 'rgba(244,221,23,0)');
      g.addColorStop(0.55, `rgba(244,221,23,${a * 0.6})`);
      g.addColorStop(1, `rgba(255,236,150,${a})`);
      ctx.strokeStyle = g; ctx.lineWidth = j === 0 ? 1.4 : 1; ctx.stroke();
    }
  }
  function frame(now) {
    swell += ((mx < 0 ? 0 : 1) - swell) * 0.04;
    draw((now - t0) / 1000);
    raf = requestAnimationFrame(frame);
  }
  if (matchMedia('(hover: hover)').matches) {
    hero.addEventListener('pointermove', e => { mx = e.clientX - c.getBoundingClientRect().left; });
    hero.addEventListener('pointerleave', () => { mx = -1; });
  }
  addEventListener('resize', size, { passive: true });
  size();
  if (!LAB.reduced) {
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = null; } else if (!raf) raf = requestAnimationFrame(frame);
    });
    new IntersectionObserver(([e]) => {   // no point animating it once it's scrolled away
      if (!e.isIntersecting) { cancelAnimationFrame(raf); raf = null; } else if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
    }).observe(c);
  }
});
