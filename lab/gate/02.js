/* r1 — gate 02 · the word burns into embers.
   idle: one ember drifts up off the fire and settles as the yellow full stop; its light finds the word.
   enter: the coal flares, the word catches from the dot outward and comes apart into sparks that rise
   into the ember field, the dark lifts off the page like smoke, and the dot drifts over to become the
   headline's own. heard: a soft catch, a sizzle that climbs as the sparks go up, a warm chord opening
   underneath, one small bell where the dot lands. ?in skips it. */

/* the sound. works on any audio context, live or offline, so it can be rendered and measured.
   plan: { grains: [{ t, pan, k }], land: seconds | null }, all times relative to `at`. */
window.EmberBurn = function (ac, dest, at, plan) {
  const R = Math.random;
  const when = (x) => Math.max(ac.currentTime + 0.003, at + x);
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;

  const warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 5200; warm.Q.value = 0.3;
  warm.connect(dest);
  const panTo = (node, p) => {
    if (!ac.createStereoPanner) return node.connect(warm);
    const s = ac.createStereoPanner(); s.pan.value = Math.max(-0.85, Math.min(0.85, p || 0));
    return node.connect(s).connect(warm);
  };

  // the coal catching: a low, soft breath of a thump. felt more than heard.
  {
    const t = when(0);
    [[128, 0.02], [256, 0.006]].forEach(([f, v]) => {            // the octave is what small speakers can play
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.47, t + 0.24);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      panTo(o.connect(g), 0); o.start(t); o.stop(t + 0.5);
    });
  }

  // the sizzle: one fine grain wherever the word catches, panned to where it burns,
  // climbing in pitch and thinning out as the sparks rise
  plan.grains.forEach(({ t, pan, k }) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    const w = when(t), len = 0.0015 + R() * 0.004;
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.3;
    f.frequency.value = 1700 + k * 4300 + R() * 600;
    g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime((0.007 + R() * 0.011) * (1 - k * 0.5), w + 0.0008);
    g.gain.exponentialRampToValueAtTime(0.0001, w + len);
    panTo(s.connect(f).connect(g), pan); s.start(w, R() * 0.9, len + 0.02);
  });

  // the bloom: an open D chord swelling up from underneath, low voice first, the filter opening
  // as the dark lifts. same key as the fire's pad, so it hands straight over to it.
  const t0 = when(0.02), pad = ac.createBiquadFilter(); pad.type = 'lowpass'; pad.Q.value = 0.4;
  pad.frequency.setValueAtTime(520, t0); pad.frequency.exponentialRampToValueAtTime(2100, t0 + 0.95);
  pad.frequency.exponentialRampToValueAtTime(800, t0 + 3.4);
  pad.connect(warm);
  [[50, 0.0072], [57, 0.0056], [62, 0.0046], [66, 0.0036], [69, 0.003], [76, 0.0019]].forEach(([m, v], i) => {
    const st = t0 + i * 0.07, f = 440 * Math.pow(2, (m - 69) / 12), g = ac.createGain();
    g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(v, st + 0.55 + i * 0.05);
    g.gain.setTargetAtTime(0, st + 0.95, 0.85);
    g.connect(pad);
    [['sine', -4, 1], ['triangle', 4, 0.3]].forEach(([type, cents, amp]) => {
      const o = ac.createOscillator(), a = ac.createGain();
      o.type = type; o.frequency.value = f; o.detune.value = cents + (R() - 0.5) * 3; a.gain.value = amp;
      o.connect(a).connect(g); o.start(st); o.stop(st + 5.6);
    });
  });

  // the dot landing in the headline: one small, high bell
  if (plan.land != null) {
    const t = when(plan.land), f = 440 * Math.pow(2, (86 - 69) / 12);
    [[f, 0.0048, 1.3], [f * 2.76, 0.0006, 0.3]].forEach(([fr, v, d]) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = fr;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      panTo(o.connect(g), 0.25); o.start(t); o.stop(t + d + 0.05);
    });
  }
};

(function () {
  const gate = document.getElementById('gate');
  const root = document.documentElement;
  if (!gate) return;
  if (root.classList.contains('in') || /[?&]in\b/.test(location.search)) { root.classList.add('in'); gate.remove(); return; }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const fire = gate.querySelector('.g02-fire'), veil = gate.querySelector('.g02-veil'), go = gate.querySelector('.g02-go');
  const ctx = fire.getContext('2d'), vctx = veil.getContext('2d');
  const R = Math.random;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (p) => p * p * (3 - 2 * p);
  const mix = (a, b, k) => a + (b - a) * k;
  const inOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  const TEXT = 'r1s.ing', DOT = TEXT.indexOf('.');
  const FACE = 'Jost, "Avenir Next", "Helvetica Neue", sans-serif';      // fallbacks that have an ultra-light
  const INK = 'rgb(235,232,224)';
  const VEIL = [[0, 0.97], [0.45, 0.94], [0.78, 0.8], [1, 0.58]];       // same stops as .g02's css
  const veilAt = (y) => {
    for (let i = 1; i < VEIL.length; i++) if (y <= VEIL[i][0]) {
      const [y0, a0] = VEIL[i - 1], [y1, a1] = VEIL[i];
      return a0 + (a1 - a0) * (y - y0) / (y1 - y0);
    }
    return VEIL[VEIL.length - 1][1];
  };

  /* ---------- noise, for a burn front that isn't a circle and smoke that isn't a line ---------- */
  function hash(x, y) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y) => 0.65 * vnoise(x, y) + 0.35 * vnoise(x * 2.1 + 17.3, y * 2.1 + 5.1);

  /* ---------- heat: a spark's colour by temperature, and its glow, pre-rendered ---------- */
  const HEAT = [[0, 90, 24, 6], [0.2, 196, 78, 18], [0.42, 244, 146, 38], [0.62, 255, 194, 80], [0.82, 255, 226, 150], [1, 255, 249, 230]];
  function heat(T) {
    for (let i = 1; i < HEAT.length; i++) if (T <= HEAT[i][0]) {
      const a = HEAT[i - 1], b = HEAT[i], k = (T - a[0]) / (b[0] - a[0]);
      return [mix(a[1], b[1], k) | 0, mix(a[2], b[2], k) | 0, mix(a[3], b[3], k) | 0];
    }
    return HEAT[HEAT.length - 1].slice(1);
  }
  const NB = 24, GLOW = [], CORE = [];
  for (let b = 0; b < NB; b++) {
    const T = b / (NB - 1), [r, g, bl] = heat(T), [r2, g2, b2] = heat(T * 0.75);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${r},${g},${bl},0.75)`);
    gr.addColorStop(0.35, `rgba(${r2},${g2},${b2},0.2)`);
    gr.addColorStop(1, `rgba(${r2},${g2},${b2},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    GLOW.push(c); CORE.push(`rgb(${r},${g},${bl})`);
  }
  const bucket = (T) => clamp(Math.round(T * (NB - 1)), 0, NB - 1);
  const ERASE = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#000'); g.addColorStop(0.62, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32); return c;
  })();

  /* ---------- layout: the word, measured and drawn once into a bitmap ---------- */
  let W = 0, H = 0, dpr = 1, fs = 0, base = 0, A = 0, D = 0, xs = [], dot = null, box = null, far = 1;
  const ink = document.createElement('canvas'), ictx = ink.getContext('2d');
  const scr = document.createElement('canvas'), sctx = scr.getContext('2d');
  let cols = 0, rows = 0, vimg = null, ready = false;

  function layout() {
    W = gate.clientWidth || innerWidth; H = gate.clientHeight || innerHeight; dpr = Math.min(2, devicePixelRatio || 1);
    fire.width = Math.round(W * dpr); fire.height = Math.round(H * dpr);
    cols = clamp(Math.round(W / 22), 16, 72); rows = clamp(Math.round(cols * H / W), 12, 72);
    veil.width = cols; veil.height = rows; vimg = vctx.createImageData(cols, rows);

    fs = Math.round(clamp(Math.min(W * 0.2, H * 0.16), 50, 124));
    ctx.font = `200 ${fs}px ${FACE}`;
    const track = fs * 0.05, total = ctx.measureText(TEXT).width + track * (TEXT.length - 1);
    const x0 = W / 2 - total / 2;
    xs = [...TEXT].map((_, i) => x0 + ctx.measureText(TEXT.slice(0, i)).width + i * track);
    const m = ctx.measureText(TEXT); A = m.actualBoundingBoxAscent; D = m.actualBoundingBoxDescent;
    base = Math.round(H * 0.46 + (A - D) / 2);
    const p = ctx.measureText('.');
    const r = Math.max((p.actualBoundingBoxLeft + p.actualBoundingBoxRight) / 2 * 1.15, fs * 0.036);
    dot = { x: xs[DOT] + (p.actualBoundingBoxRight - p.actualBoundingBoxLeft) / 2, y: base + p.actualBoundingBoxDescent - r, r };
    far = Math.hypot(Math.max(dot.x - x0, x0 + total - dot.x), A + D);

    const pad = Math.ceil(fs * 0.5);
    box = { x: Math.floor(x0 - pad), y: Math.floor(base - A - pad), w: Math.ceil(total + pad * 2), h: Math.ceil(A + D + pad * 2) };
    ink.width = scr.width = Math.round(box.w * dpr); ink.height = scr.height = Math.round(box.h * dpr);
    ictx.setTransform(dpr, 0, 0, dpr, -box.x * dpr, -box.y * dpr);
    ictx.clearRect(box.x, box.y, box.w, box.h);
    ictx.font = ctx.font; ictx.fillStyle = INK; ictx.textBaseline = 'alphabetic';
    [...TEXT].forEach((ch, i) => { if (i !== DOT) ictx.fillText(ch, xs[i], base); });
    go.style.setProperty('--hint-y', Math.round(base + D + fs * 0.62) + 'px');
    tmpl = null;
  }

  /* the word as it stands right now: revealed out to radius rf (css px) from the dot,
     its strokes warmed by the coal beside it */
  function compose(reveal, glow) {
    const w = scr.width, h = scr.height, cx = (dot.x - box.x) * dpr, cy = (dot.y - box.y) * dpr;
    sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1;
    sctx.clearRect(0, 0, w, h);
    sctx.drawImage(ink, 0, 0);
    sctx.globalCompositeOperation = 'source-atop';
    let g = sctx.createRadialGradient(cx, cy, 0, cx, cy, fs * 1.3 * dpr);
    g.addColorStop(0, `rgba(255,186,72,${clamp(0.3 * glow, 0, 0.55)})`); g.addColorStop(1, 'rgba(255,186,72,0)');
    sctx.fillStyle = g; sctx.fillRect(0, 0, w, h);
    if (reveal < 1) {
      const soft = fs * 0.75 * dpr, rf = (1 - Math.pow(1 - reveal, 2.2)) * (far * dpr + soft);
      if (rf < 2) { sctx.clearRect(0, 0, w, h); return; }
      // the leading edge of the light is warm; behind it the letters cool to ink
      g = sctx.createRadialGradient(cx, cy, 0, cx, cy, rf);
      g.addColorStop(0, 'rgba(255,170,60,0)'); g.addColorStop(clamp(1 - soft * 1.3 / rf, 0, 0.99), 'rgba(255,170,60,0)');
      g.addColorStop(1, 'rgba(255,170,60,0.85)');
      sctx.fillStyle = g; sctx.fillRect(0, 0, w, h);
      sctx.globalCompositeOperation = 'destination-in';
      g = sctx.createRadialGradient(cx, cy, 0, cx, cy, rf);
      g.addColorStop(0, '#000'); g.addColorStop(clamp(1 - soft / rf, 0, 0.99), '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g; sctx.fillRect(0, 0, w, h);
    }
    sctx.globalCompositeOperation = 'source-over';
  }

  // the coal: a glow, a wider warm halo, and the yellow dot itself
  function coal(x, y, r, glow, alpha, hot, size = 1) {
    if (alpha <= 0.002) return;
    ctx.globalCompositeOperation = 'lighter';
    const halo = fs * (0.55 + 0.25 * glow) * size;
    ctx.globalAlpha = clamp(0.1 * glow * alpha, 0, 1);
    ctx.drawImage(GLOW[bucket(0.55)], x - halo, y - halo, halo * 2, halo * 2);
    const gs = r * (5 + glow * 3.2);
    ctx.globalAlpha = clamp(0.5 * glow * alpha, 0, 1);
    ctx.drawImage(GLOW[bucket(0.7 + 0.3 * hot)], x - gs, y - gs, gs * 2, gs * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    const c = heat(0.82 + 0.18 * hot);
    ctx.fillStyle = hot > 0.02 ? `rgb(${mix(244, c[0], hot) | 0},${mix(221, c[1], hot) | 0},${mix(23, c[2], hot) | 0})` : '#F4DD17';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function clear() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, fire.width, fire.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const blit = (c) => ctx.drawImage(c, box.x, box.y, c.width / dpr, c.height / dpr);

  /* ---------- idle: the spark rises, lands, the word comes to light, the coal breathes ---------- */
  const RISE = 0.95, REVEAL = 0.85;
  let phase = 'idle', t0 = 0, raf = 0, last = 0, press = 0, pressTo = 0, prox = 0, mx = -1e4, my = -1e4;
  let coalAt = { x: 0, y: 0, r: 0, glow: 1, alpha: 0 };

  function idle(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    press += (pressTo - press) * (1 - Math.exp(-dt * 18));
    clear();
    if (!ready) return;
    const t = (now - t0) / 1000;
    let x = dot.x, y = dot.y, r = dot.r, alpha = 1, glow;
    if (t < RISE) {                                   // drifting up off the fire, slowing, settling
      const p = t / RISE, e = 1 - Math.pow(1 - p, 2.4);
      y = mix(H + 30, dot.y, e);
      x = dot.x + Math.sin(p * 5.4 + 0.5) * 20 * (1 - e);
      r = dot.r * mix(0.7, 1, e);
      alpha = smooth(clamp(t / 0.25, 0, 1));
      glow = 0.95 + 0.1 * Math.sin(t * 17);
    } else {
      const s = t - RISE;
      const near = fine ? clamp(1 - Math.hypot(mx - dot.x, my - dot.y) / (fs * 3.2), 0, 1) : 0;
      prox += (near - prox) * (1 - Math.exp(-dt * 5));
      glow = 0.8 + 0.13 * Math.sin(s * 1.7) + 0.05 * Math.sin(t * 6.1) * Math.sin(t * 2.3)   // breathing, a little flicker
        + 0.85 * Math.exp(-s / 0.32)                                                          // the bloom as it lands
        + 0.6 * press + 0.25 * smooth(prox);                                                  // blown on; a hand held near
      if (s > 0.3 && !gate.classList.contains('ready')) gate.classList.add('ready');
      if (s > REVEAL + 0.25 && !tmpl) { tmpl = []; setTimeout(() => { if (phase !== 'exit') tmpl = points(ink); }, 0); }
    }
    const reveal = still ? 1 : clamp((t - RISE + 0.08) / REVEAL, 0, 1);
    compose(reveal, t < RISE ? 0 : glow);
    if (reveal > 0) blit(scr);
    coal(x, y, r, glow, alpha, t < RISE ? 0.25 : 0.12 * press);
    coalAt = { x, y, r, glow, alpha };
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    phase === 'exit' ? exit(now) : idle(now);
  }

  /* ---------- the way in ---------- */
  const FLARE = 0.14, FLY = 0.95, LAND = FLARE + FLY, IN_AT = 0.1, END = 2.05;
  let ex = null, hero = null;

  // where the headline's yellow full stop sits, read through a zero-size probe on its baseline
  function findHero() {
    const d = document.querySelector('.hero h1 .dot');
    if (!d) return null;
    const probe = document.createElement('i'); probe.className = 'g02-probe'; probe.setAttribute('aria-hidden', 'true');
    d.prepend(probe);
    const cs = getComputedStyle(d), m = document.createElement('canvas').getContext('2d');
    m.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const g = m.measureText('.');
    return {
      probe, r: Math.max(1.5, (g.actualBoundingBoxLeft + g.actualBoundingBoxRight) / 2),
      dx: (g.actualBoundingBoxRight - g.actualBoundingBoxLeft) / 2,
      dy: -(g.actualBoundingBoxAscent - g.actualBoundingBoxDescent) / 2
    };
  }
  function heroAt() {
    const b = hero.probe.getBoundingClientRect();
    return { x: b.left + hero.dx, y: b.top + hero.dy };
  }

  // where the word has ink, on a grid, and when each point catches: outward from the dot, unevenly
  let tmpl = null;
  function points(src) {
    const rw = src.width, rh = src.height, data = src.getContext('2d').getImageData(0, 0, rw, rh).data;
    const step = Math.max(1.6, fs / 46), sub = step * dpr / 3, out = [];
    for (let y = box.y + step / 2; y < box.y + box.h; y += step) {
      for (let x = box.x + step / 2; x < box.x + box.w; x += step) {
        let a = 0;
        const cx = (x - box.x) * dpr, cy = (y - box.y) * dpr;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const px = clamp(Math.round(cx + i * sub), 0, rw - 1), py = clamp(Math.round(cy + j * sub), 0, rh - 1);
          const v = data[(py * rw + px) * 4 + 3]; if (v > a) a = v;
        }
        if (a < 12) continue;
        const dx = x - dot.x, dy = y - dot.y, d = Math.hypot(dx, dy * 1.25) / fs;
        out.push({ gx: x, gy: y, w: a / 255, side: Math.sign(dx),
          ign: 0.05 + d * 0.2 + (fbm(x / fs * 2.6, y / fs * 2.6) - 0.5) * 0.14 + R() * 0.03 });
      }
    }
    out.step = step;
    return out;
  }

  function sample() {
    // the word exactly as it was on screen becomes what burns
    const rem = document.createElement('canvas'); rem.width = scr.width; rem.height = scr.height;
    const rctx = rem.getContext('2d');
    if (!ready) return { rem, rctx, parts: [], step: 2, lastIgn: 0, heat: null };
    const reveal = still ? 1 : clamp(((performance.now() - t0) / 1000 - RISE + 0.08) / REVEAL, 0, 1);
    compose(reveal, coalAt.glow);
    rctx.drawImage(scr, 0, 0);
    const pts = reveal >= 1 && tmpl && tmpl.step ? tmpl : points(rem);      // read ahead of time, so the click doesn't wait on it
    const step = pts.step;
    const parts = pts.map((q) => ({ gx: q.gx, gy: q.gy, w: q.w, side: q.side, ign: q.ign,
      x: q.gx + (R() - 0.5) * step * 0.6, y: q.gy + (R() - 0.5) * step * 0.6 }));
    const embers = Math.min(0.08, (W < 700 ? 30 : 60) / Math.max(1, parts.length)), flecks = 0.3;
    let lastIgn = 0;
    for (const p of parts) {
      const roll = R();
      p.kind = roll < embers ? 2 : roll < embers + flecks ? 1 : 0;
      if (p.kind === 2) {                              // an ember: it rises, and keeps glowing
        p.vx = (R() - 0.5) * 70 + p.side * R() * 24; p.vy = -(10 + R() * 50);
        p.buoy = 50 + Math.pow(R(), 0.7) * 280; p.life = Math.min(1.0 + R() * 0.7, END - 0.08 - p.ign); p.tau = 0.5 + R() * 0.4;
        p.r = 0.8 + R() * 1.1; p.sway = 8 + R() * 22;
      } else {                                         // a fleck: the word crumbling; cools in a blink
        p.vx = (R() - 0.5) * 34 + p.side * R() * 10; p.vy = -(8 + R() * 34);
        p.buoy = 40 + R() * 90; p.life = 0.22 + R() * 0.3; p.tau = 0.08 + R() * 0.1;
        p.r = 0.45 + R() * 0.5; p.sway = 4 + R() * 10;
      }
      p.ph = R() * 6.28; p.f = 1.5 + R() * 2.5; p.lit = false; p.dead = false;
      if (p.ign > lastIgn) lastIgn = p.ign;
    }
    rctx.setTransform(dpr, 0, 0, dpr, -box.x * dpr, -box.y * dpr);
    rctx.globalCompositeOperation = 'destination-out';
    // heat: where the strokes are burning. stamped as they catch, cooling, fading
    const heat = document.createElement('canvas'); heat.width = rem.width; heat.height = rem.height;
    const bloom = document.createElement('canvas'); bloom.width = Math.ceil(rem.width / 4); bloom.height = Math.ceil(rem.height / 4);
    return { rem, rctx, parts, step, lastIgn, heat, hctx: heat.getContext('2d'), bloom, bctx: bloom.getContext('2d') };
  }

  function drawVeil(t) {
    const d = vimg.data;
    for (let j = 0; j < rows; j++) {
      const yTop = (j + 0.5) / rows, a0 = veilAt(yTop), yb = 1 - yTop;
      for (let i = 0; i < cols; i++) {
        const n = fbm(i * 5 / cols, j * 5 / cols + t * 1.5);                 // smoke, drifting up
        const tc = Math.max(0.03, 0.05 + yb * 0.74 + (n - 0.5) * 0.46);      // the bottom clears first
        const k = smooth(clamp((t - tc) / 0.45, 0, 1)), o = (j * cols + i) * 4;
        d[o] = d[o + 1] = d[o + 2] = 0;
        d[o + 3] = 255 * a0 * (1 - k);
      }
    }
    vctx.putImageData(vimg, 0, 0);
  }

  function addIn() { if (!root.classList.contains('in')) root.classList.add('in'); }
  function finish() {
    if (!gate.isConnected) return;
    cancelAnimationFrame(raf);
    addIn();
    root.classList.remove('g02-fly', 'g02-entering');
    if (hero) hero.probe.remove();
    gate.remove();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  }

  function sound(plan) {
    const S = window.R1SOUND;
    if (!S) return;
    S.setOn(true);
    const asked = performance.now();
    S.wake().then(() => {
      if (!S.ac || !S.bus) return;
      const lag = (performance.now() - asked) / 1000;
      window.EmberBurn(S.ac, S.bus, S.ac.currentTime + 0.01 - lag, plan);
    }).catch(() => {});
  }

  function enter() {
    if (phase === 'exit') return;
    phase = 'exit';
    pressTo = 0;
    try { sessionStorage.setItem('r1-in', '1'); } catch (e) {}
    gate.classList.add('leaving');

    if (still) {                                        // a calm fade; nothing moves. the word goes first, then the dark
      sound({ grains: [], land: null });
      fire.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
      setTimeout(addIn, 200);
      gate.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, delay: 150, easing: 'ease', fill: 'forwards' }).onfinish = finish;
      setTimeout(finish, 1300);
      return;
    }

    const now = performance.now();
    const s = sample();
    hero = findHero();
    root.classList.add('g02-entering');
    if (hero) root.classList.add('g02-fly');
    const from = ready ? { x: coalAt.x, y: coalAt.y } : { x: W / 2, y: H * 0.46 };
    ex = Object.assign(s, { start: now, last: now, from, r0: ready ? coalAt.r : fs * 0.036, glow0: ready ? coalAt.glow : 1,
      a0: ready ? coalAt.alpha : 0, landed: false, burnt: false });

    // the dark becomes smoke: same curve as the css, now drawn, now free to lift
    drawVeil(0);
    veil.style.opacity = '1';
    gate.style.background = 'transparent';

    // the sizzle follows the burn: one grain per sampled point of fire, panned where it catches
    const grains = [];
    const pick = s.parts.length ? Array.from({ length: 64 }, () => s.parts[(R() * s.parts.length) | 0]) : [];
    pick.forEach((p) => grains.push({ t: p.ign + R() * 0.02, pan: (p.x / W) * 2 - 1, k: p.ign / 1.4 }));
    for (let i = 0; i < 26; i++) { const t = 0.5 + Math.pow(R(), 1.3) * 0.9; grains.push({ t, pan: (R() - 0.5) * 0.9, k: t / 1.4 }); }
    sound({ grains, land: hero ? LAND : null });

    setTimeout(addIn, IN_AT * 1000 + 60);              // backups, in case frames stop (hidden tab)
    setTimeout(finish, END * 1000 + 400);
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function exit(now) {
    const t = (now - ex.start) / 1000, dt = clamp((now - ex.last) / 1000, 0.001, 0.05); ex.last = now;
    if (t >= IN_AT) addIn();
    const target = hero ? heroAt() : null;              // read before any drawing
    drawVeil(t);

    // one updraft for everything: these sparks, and the ember field behind
    const up = 300 * smooth(clamp((t - 0.06) / 0.3, 0, 1)) * (1 - smooth(clamp((t - 0.55) / 0.85, 0, 1)));
    if (window.EMBERS) EMBERS.lift = Math.max(EMBERS.lift || 0, up * 1.25);

    clear();
    const parts = ex.parts;
    if (!ex.burnt && ex.heat) {
      // cool what's already burning: gold slides to orange, the light fades
      const hc = ex.hctx, hw = ex.heat.width, hh = ex.heat.height;
      hc.setTransform(1, 0, 0, 1, 0, 0); hc.globalAlpha = 1;
      hc.globalCompositeOperation = 'source-atop'; hc.fillStyle = `rgba(238,112,30,${1 - Math.exp(-dt / 0.14)})`; hc.fillRect(0, 0, hw, hh);
      hc.globalCompositeOperation = 'destination-out'; hc.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt / 0.12)})`; hc.fillRect(0, 0, hw, hh);
      hc.setTransform(dpr, 0, 0, dpr, -box.x * dpr, -box.y * dpr); hc.globalCompositeOperation = 'lighter';
      // what catches now: it leaves the ink and starts to burn
      const e = ex.step * 1.05, g = ex.step * 2.3, hot = GLOW[bucket(0.86)];
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.lit || t < p.ign) continue;
        p.lit = true;
        ex.rctx.drawImage(ERASE, p.gx - e, p.gy - e, e * 2, e * 2);
        hc.globalAlpha = (0.45 + R() * 0.55) * p.w; hc.drawImage(hot, p.x - g, p.y - g, g * 2, g * 2);
        if (p.kind === 0) p.dead = true;
      }
      if (t < ex.lastIgn + 0.03) blit(ex.rem);             // the ink, until the last of it has caught
      // the burning strokes, kept inside the letterforms, with a soft bloom around them
      sctx.globalCompositeOperation = 'source-over'; sctx.globalAlpha = 1;
      sctx.clearRect(0, 0, scr.width, scr.height);
      sctx.drawImage(ex.heat, 0, 0);
      sctx.globalCompositeOperation = 'destination-in'; sctx.drawImage(ink, 0, 0);
      sctx.globalCompositeOperation = 'source-over';
      ex.bctx.clearRect(0, 0, ex.bloom.width, ex.bloom.height);
      ex.bctx.drawImage(scr, 0, 0, ex.bloom.width, ex.bloom.height);
      const out = 1 - smooth(clamp((t - ex.lastIgn) / 0.24, 0, 1));   // the last of it goes out
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = out; blit(scr);
      ctx.globalAlpha = 0.9 * out; ctx.drawImage(ex.bloom, box.x, box.y, box.w, box.h); ctx.globalAlpha = 1;
      if (t > ex.lastIgn + 0.25) ex.burnt = true;
    }

    // sparks and flecks
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.dead || !p.lit) continue;
      const age = t - p.ign;
      if (age > p.life) { p.dead = true; continue; }
      const ember = p.kind === 2;
      p.vy -= p.buoy * dt;
      p.vx *= 1 - 1.2 * dt; p.vy *= 1 - 0.35 * dt;
      p.x += (p.vx + Math.sin(age * p.f + p.ph) * p.sway * Math.min(1, age * 2.5)) * dt;
      p.y += (p.vy - up * (ember ? 0.85 : 0.3)) * dt;
      let T = 0.86 * Math.exp(-age / p.tau);
      if (ember) T = Math.max(0.8, T);
      const fade = 1 - smooth(clamp((age - p.life * 0.55) / (p.life * 0.45), 0, 1));
      const a = p.w * fade * (ember ? 0.78 + 0.22 * Math.sin(age * 13 + p.ph) : Math.pow(T / 0.86, 1.5) * 0.85);
      if (a < 0.01) continue;
      const b = bucket(T), c = p.r * (0.6 + 0.4 * T);
      if (ember) {
        const g = p.r * 7 * (0.7 + 0.3 * T);
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(GLOW[b], p.x - g, p.y - g, g * 2, g * 2);
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = CORE[b];
      if (ember) { ctx.beginPath(); ctx.arc(p.x, p.y, c, 0, 6.2832); ctx.fill(); }   // embers are round; flecks are too small to tell
      else ctx.fillRect(p.x - c, p.y - c, c * 2, c * 2);
    }

    // the coal: flares, then drifts over and lands as the headline's full stop
    const f = ex.from;
    const flare = t < FLARE ? smooth(t / FLARE) : Math.exp(-(t - FLARE) / 0.28);
    let x = f.x, y = f.y - 3 * smooth(clamp(t / FLARE, 0, 1)), r = ex.r0, alpha = Math.max(ex.a0, smooth(clamp(t / 0.1, 0, 1)));
    let glow = mix(ex.glow0, 0.9, smooth(clamp(t / 0.6, 0, 1))) + 1.3 * flare, size = 1;
    if (t > FLARE) {
      const p = clamp((t - FLARE) / FLY, 0, 1), e = inOut(p);
      if (target) {
        const arc = clamp(Math.hypot(target.x - f.x, target.y - f.y) * 0.45, 40, 140);
        // up and a little past, then down onto it from above: it never crosses the headline's letters
        const cx = mix(f.x, target.x, 1.12), cy = Math.min(f.y, target.y) - arc;
        const sy = f.y - 3;
        x = (1 - e) * (1 - e) * f.x + 2 * (1 - e) * e * cx + e * e * target.x;
        y = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * cy + e * e * target.y;
        r = mix(ex.r0, hero.r, e); size = mix(1, 0.5, e);
        if (p >= 1) {
          const s = t - LAND;
          if (!ex.landed) { ex.landed = true; root.classList.remove('g02-fly'); }
          glow = 0.9 + 1.1 * Math.exp(-s / 0.2) * smooth(clamp(s / 0.04, 0, 1));
          alpha = 1 - smooth(clamp((s - 0.1) / 0.32, 0, 1));
        }
      } else {                                          // nowhere to land: it rises with the rest
        y = f.y - 3 - 320 * e * e; x = f.x + Math.sin(e * 4) * 12;
        alpha = 1 - smooth(clamp((t - 0.9) / 0.5, 0, 1));
      }
      // it sheds a few sparks on the way
      if (p < 1 && R() < 0.55) ex.parts.push({ x, y, w: 0.8, side: 0, ign: t, kind: 1, lit: true, vx: (R() - 0.5) * 20, vy: 10 + R() * 14,
        buoy: 30 + R() * 40, life: 0.3 + R() * 0.3, tau: 0.12 + R() * 0.1, r: 0.5 + R() * 0.5, sway: 4, ph: R() * 6, f: 2 });
    }
    coal(x, y, r, glow, alpha, clamp(flare, 0, 1), size);

    if (t >= END) finish();
  }

  /* ---------- wiring ---------- */
  go.addEventListener('click', enter);
  go.addEventListener('pointerdown', () => { pressTo = 1; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => go.addEventListener(n, () => { pressTo = 0; }));
  if (fine) gate.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  addEventListener('keydown', function k(e) {
    if (!gate.isConnected) return removeEventListener('keydown', k);
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); enter(); }
  });
  addEventListener('resize', () => { if (phase !== 'exit') { layout(); if (still && ready) drawStill(); } }, { passive: true });

  function drawStill() { clear(); compose(1, 0.8); blit(scr); coal(dot.x, dot.y, dot.r, 0.8, 1, 0); }

  layout();
  const font = document.fonts && document.fonts.load
    ? Promise.race([document.fonts.load(`200 ${fs}px Jost`, TEXT).catch(() => {}), new Promise((r) => setTimeout(r, 2500))])
    : Promise.resolve();
  font.then(() => {
    if (phase === 'exit') return;
    layout(); ready = true; t0 = performance.now();
    if (still) {
      drawStill(); gate.classList.add('ready');
      fire.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease' });
    } else if (!raf) { last = t0; raf = requestAnimationFrame(loop); }
  });
  // a late font swaps in quietly while you're still looking at it
  if (document.fonts) document.fonts.addEventListener('loadingdone', (e) => {
    if (phase === 'exit' || !ready || !(e.fontfaces || []).some((f) => /jost/i.test(f.family))) return;
    layout(); if (still) drawStill();
  });
})();
