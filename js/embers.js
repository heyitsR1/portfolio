/* r1 — embers. a few sparks rising off a fire, cooling as they climb; scrolling gives them an updraft.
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

  let W = 0, H = 0, dpr = 1, want = 0, motes = [], raf = null, last = 0, lastY = scrollY;
  const state = window.EMBERS = { lift: 0, burst };   // lift is read by the sound
  const density = document.body.dataset.embers === 'quiet' ? 0.5 : 1;

  // an ember cools as it climbs: pale gold, gold, amber, a last dull orange. each stage is drawn once and stamped.
  const COOL = [[255, 222, 120], [250, 196, 62], [240, 158, 36], [214, 108, 28]], STEPS = 16;
  const HEAT = Array.from({ length: STEPS }, (_, i) => {
    const k = i / (STEPS - 1) * 3, a = Math.min(2, Math.floor(k));
    return COOL[a].map((v, j) => Math.round(v + (COOL[a + 1][j] - v) * (k - a)));
  });
  const stamp = (stops) => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const x = s.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    stops.forEach(([at, col]) => g.addColorStop(at, col));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return s;
  };
  const glows = HEAT.map(([r, g, b]) => stamp([[0, `rgba(${r},${g},${b},0.55)`], [0.22, `rgba(${r},${g},${b},0.2)`], [0.55, `rgba(${r},${g},${b},0.05)`], [1, `rgba(${r},${g},${b},0)`]]));
  const cores = HEAT.map(([r, g, b], i) => {
    const hot = [r, g, b].map(v => Math.round(v + (255 - v) * (0.6 - 0.5 * i / (STEPS - 1))));   // the middle runs hotter than the rim
    return stamp([[0, `rgba(${hot},1)`], [0.45, `rgba(${hot},0.95)`], [1, `rgba(${r},${g},${b},0)`]]);
  });

  function size() {
    const w = W;
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    want = Math.round(Math.min(72, Math.max(20, W * H / 21000)) * density);   // ~60 on a laptop, 20 on a phone
    // keep the ones in the air (a phone's url bar resizes the page mid-scroll); extras retire when they burn out
    if (w && w !== W) motes.forEach(m => { m.x *= W / w; });
    const have = motes.filter(m => !m.extra).length;
    for (let i = have; i < want; i++) motes.push(spawn(!w));
  }

  function spawn(anywhere) {
    const z = Math.pow(Math.random(), 1.6);              // depth: mostly small and far, a few close
    const m = {
      z, x: Math.random() * W, y0: H + 6 + Math.random() * 40, y: 0,
      vy: (24 + z * 40) * (0.85 + Math.random() * 0.3),  // px/s upward; the close ones pass quicker
      reach: H * (0.5 + 0.75 * Math.random()),          // how far it climbs before it burns out
      r: 0.95 + z * 1.45, ph: Math.random() * 6.28, f: 0.7 + Math.random() * 0.8, boost: 0
    };
    m.y = m.y0 - (anywhere ? Math.random() * m.reach : 0);
    if (z > 0.88 && !anywhere) dispatchEvent(new CustomEvent('ember', { detail: { x: m.x / W } }));
    return m;
  }

  // a handful of sparks thrown up from somewhere on screen (a rect in viewport px), then left to the draft
  function burst(r, count) {
    if (!W) return;
    const k = count || 36;
    for (let i = 0; i < k; i++) {
      const z = Math.pow(Math.random(), 1.4);
      const y = r.top + Math.pow(Math.random(), 0.7) * r.height;
      motes.push({
        z, x: r.left + Math.random() * r.width, y, y0: y,
        vy: 26 + Math.random() * 34, boost: 60 + Math.random() * 120,
        reach: H * (0.25 + 0.45 * Math.random()),
        r: 0.95 + z * 1.35, ph: Math.random() * 6.28, f: 0.7 + Math.random() * 0.8, extra: true
      });
    }
    dispatchEvent(new CustomEvent('ember', { detail: { x: (r.left + r.width / 2) / W } }));
    start();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), t = now / 1000;
    last = now;
    state.lift *= Math.pow(0.0067, dt);   // same fall-off at 60 and 120hz
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'lighter';
    let n = 0;
    for (const m of motes) if (!m.extra) n++;
    for (let i = 0; i < motes.length; i++) {
      let m = motes[i];
      const vy = m.vy + m.boost + state.lift * (0.5 + 0.5 * m.z);
      // one slow breeze moves them all, so neighbours drift together; each adds a small waver of its own
      const vx = (9 * Math.sin(m.x * 0.004 + m.y * 0.006 + t * 0.35) + 5 * Math.sin(m.y * 0.013 - t * 0.6)) * (0.6 + 0.6 * m.z)
        + 4 * Math.sin(t * m.f + m.ph);
      m.x += vx * dt; m.y -= vy * dt;
      m.boost *= Math.pow(0.25, dt);
      let p = (m.y0 - m.y) / m.reach;       // 0 just lit, 1 burnt out
      if (p >= 1 || m.y < -20) {
        if (m.extra || n > want) { if (!m.extra) n--; motes.splice(i--, 1); continue; }
        motes[i] = spawn(false); continue;
      }
      const flicker = 0.84 + 0.1 * Math.sin(t * 2.3 * m.f + m.ph) + 0.06 * Math.sin(t * 7.1 * m.f + m.ph * 3);
      const fade = Math.min(1, p / 0.06) * Math.pow(1 - p, 0.6) * Math.min(1, Math.max(0, m.y / (H * 0.25)));
      const a = fade * flicker * (0.62 + 0.38 * m.z);
      const heat = Math.min(STEPS - 1, Math.max(0, Math.floor(p * STEPS)));
      const r = m.r * (1 - 0.35 * p);
      const long = 1 + Math.min(2.2, Math.max(0, vy - 65) / 80);   // a spark in a hurry draws out along its path
      const lean = Math.atan2(vx, vy), cos = Math.cos(lean) * dpr, sin = Math.sin(lean) * dpr;
      ctx.setTransform(cos, sin, -sin, cos, m.x * dpr, m.y * dpr);
      const R = r * (7 + 2.5 * m.z), q = r * 1.25;
      ctx.globalAlpha = a;
      ctx.drawImage(glows[heat], -R, -R, R * 2, R * 2);
      ctx.drawImage(cores[heat], -q, -q * long, q * 2, q * 2 * long);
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
