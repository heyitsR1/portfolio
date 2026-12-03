/* r1 — the gate: the dot ascends.
   one ember in the dark, the full stop of r1s.ing. touch it and it flares, lifts off
   and rises into the headline, settling in as the full stop of "Hi, I'm Aarohan."
   the night clears from the fire up while it climbs. you hear one glass note as it
   lifts, a few far-off glints on the way, the same glass a fifth higher as it lands,
   and a warm open fifth that hands over to the fire. once per visit; ?in skips it. */
(function () {
  const gate = document.getElementById('gate');
  const root = document.documentElement;
  if (!gate) return;
  if (/[?&]in\b/.test(location.search) || root.classList.contains('in')) {
    root.classList.add('in'); gate.remove(); return;
  }

  const $ = (s) => gate.querySelector(s);
  const sky = $('.gate-sky'), ctx = sky.getContext('2d');      // the dark: soft, so it's drawn at half resolution
  const wk = $('.gate-wake'), wctx = wk.getContext('2d');      // sparks and the wisp behind the ember, full resolution
  const go = $('.gate-go'), slot = $('.gate-slot');
  const ember = $('.gate-ember'), near = $('.gate-near'), dot = $('.gate-dot');
  const target = document.querySelector('.hero h1 .dot');
  const h1 = target && target.closest('h1');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  const NIGHT = 0.9;              // how dark the gate is; the embers glimmer through
  const LAUNCH = 0.08;            // s after the click: the ember dips, flares, and goes
  const LAND = 0.98;              // s: it's in the headline
  const SKY = 0.5;                // resolution of the dark (it's all soft gradient; the grain hides any banding)
  const IN_AT = 0.06;             // s: the page starts to arrive (hero lines rise on their own clocks)
  const GLOW = 1.4;               // the glow at rest, relative to the ember: it's small there, its light isn't

  // the ember always has its headline to land in (unless a link asked for somewhere else)
  if (!location.hash) { try { history.scrollRestoration = 'manual'; } catch (e) {} scrollTo(0, 0); }
  root.classList.add('gate-fly');

  let W = 0, H = 0, dpr = 1;
  let m = null;                   // glyph metrics: box w/h, ink centre (ox, oy), ink diameter d
  let rest = null;                // where the ember's ink centre rests, and its scale there
  let state = 'idle';

  /* ---------- easing ---------- */
  function bezier(x1, y1, x2, y2) {
    const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = (a) => 3 * a;
    const at = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
    const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
    return (x) => {
      if (x <= 0) return 0; if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) { const s = slope(t, x1, x2); if (Math.abs(s) < 1e-6) break; t -= (at(t, x1, x2) - x) / s; }
      return at(Math.min(1, Math.max(0, t)), y1, y2);
    };
  }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
  // the path: it lifts straight up, a draft carries it across, and it floats up into its place from below
  const easeY = bezier(0.22, 0.05, 0.2, 1);
  const easeX = bezier(0.5, 0, 0.3, 1);            // runs over the first 78% of the flight, so the last stretch is a gentle rise
  const X_END = 0.78;
  const easeS = bezier(0.4, 0, 0.2, 1);
  const easeSky = bezier(0.33, 0, 0.4, 1);

  /* ---------- measuring ---------- */
  function measure() {
    W = gate.clientWidth; H = gate.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    sky.width = Math.ceil(W * SKY); sky.height = Math.ceil(H * SKY);
    wk.width = Math.round(W * dpr); wk.height = Math.round(H * dpr);

    if (target) {
      const cs = getComputedStyle(target);
      ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing',
       'fontVariationSettings', 'fontOpticalSizing', 'fontKerning', 'fontFeatureSettings'].forEach((k) => { dot.style[k] = cs[k]; });
      // the real full stop's baseline, from a zero-size marker dropped into it for a moment
      const mk = document.createElement('span');
      mk.style.cssText = 'display:inline-block;width:0;height:0';
      target.prepend(mk);
      const a = mk.getBoundingClientRect(), b = target.getBoundingClientRect();
      mk.remove();
      // and its ink, from the same font on a canvas (matches the rendered dot to ~0.3px)
      const c = document.createElement('canvas').getContext('2d');
      c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const t = c.measureText('.');
      const L = t.actualBoundingBoxLeft, R = t.actualBoundingBoxRight;
      const up = t.actualBoundingBoxAscent, dn = t.actualBoundingBoxDescent;
      const base = a.top - b.top;
      const fs = parseFloat(cs.fontSize);
      m = {
        w: b.width, h: b.height,
        ox: (R - L) / 2, oy: base - (up - dn) / 2,
        d: Math.max(2, Math.min(L + R, up + dn) || fs * 0.14)
      };
    } else {
      const fs = 48;
      dot.style.fontSize = fs + 'px';
      m = { w: fs * 0.25, h: fs * 1.05, ox: fs * 0.12, oy: fs * 0.72, d: fs * 0.14 };
    }
    ember.style.setProperty('--ox', m.ox + 'px');
    ember.style.setProperty('--oy', m.oy + 'px');
    ember.style.setProperty('--d', m.d + 'px');
    ember.style.setProperty('--g', GLOW);

    // the rest spot: the slot in r1s.ing, the ember sitting on the baseline like a real full stop,
    // about the size of one (it grows into the headline's on the way up)
    const s = slot.getBoundingClientRect(), g = gate.getBoundingClientRect();
    const wordPx = parseFloat(getComputedStyle(slot).fontSize) || 15;
    const want = clamp(wordPx * 0.27, 3.4, 4.8);        // the ember's diameter at rest, in px
    const k = want / m.d;
    rest = { x: s.left - g.left + s.width / 2, y: s.top - g.top - want * 0.36, s: k };   // a hair low: its glow lifts it optically
    gate.style.setProperty('--rx', rest.x + 'px');      // the cue (ripple + hint) is centred on it
    gate.style.setProperty('--ry', rest.y + 'px');
  }

  function place(cx, cy, s, o) {
    ember.style.transform = `translate3d(${cx - m.ox * s}px, ${cy - m.oy * s}px, 0) scale(${s})`;
    if (o !== undefined) ember.style.opacity = o;
  }

  /* ---------- the sky: the gate's darkness, and the ember's wake ---------- */
  // a smooth ramp written as gradient stops, so the edge of the clearing has no crease (no mach band)
  function ramp(gr, from, to, a0, a1, rgb, n) {
    for (let i = 0; i <= n; i++) {
      const x = i / n, e = x * x * (3 - 2 * x);
      gr.addColorStop(clamp(from + (to - from) * x), `rgba(${rgb},${(a0 + (a1 - a0) * e).toFixed(4)})`);
    }
  }
  function night(p) {
    ctx.setTransform(SKY, 0, 0, SKY, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (p >= 1) return;
    // light rises from the fire at the bottom: a wide dome of clear air pushing the dark up and out
    const k = Math.max(1.15, (W / H) * 0.95);
    const cx = W / 2, cy = H * 1.1;
    const reach = Math.hypot(W / 2 / k, cy);
    const F = H * 0.8;                               // soft, wide edge; never a line
    const r = p * (reach + F) + 1;
    const q = Math.max(0, r - F) / r;                // where the clear air ends, as a fraction of r
    const a = NIGHT * (1 - smooth(0.8, 1, p));
    if (p <= 0) { ctx.fillStyle = `rgba(0,0,0,${NIGHT})`; ctx.fillRect(0, 0, W, H); }
    else {
      ctx.save();
      ctx.translate(cx, cy); ctx.scale(k, 1);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      ramp(gr, q, 1, 0, a, '0,0,0', 8);
      ctx.fillStyle = gr;
      ctx.fillRect(-cx / k - 2, -cy - 2, W / k + 4, H + 4);
      ctx.restore();
    }
    // even at rest the fire leaks through a little at the floor: the dark thins toward the bottom
    const lg = ctx.createLinearGradient(0, H * 0.4, 0, H);
    lg.addColorStop(0, 'rgba(0,0,0,0)');
    lg.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = lg; ctx.fillRect(0, H * 0.4, W, H * 0.6 + 2);
    ctx.globalCompositeOperation = 'source-over';
    // the warmth that comes with it: the fire breathes amber as the dark starts to go, low down,
    // and it's spent before the edge reaches the headline (warm light over half-dark reads as mud)
    const warm = p > 0 ? 0.075 * smooth(0, 0.1, p) * (1 - smooth(0.2, 0.55, p)) : 0;
    if (warm > 0.002) {
      ctx.save();
      ctx.translate(cx, cy); ctx.scale(k, 1);
      const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      const mid = q + (1 - q) * 0.45;
      gr.addColorStop(0, 'rgba(244,166,32,0)');
      ramp(gr, Math.max(0, q - (1 - q) * 0.1), mid, 0, warm, '244,166,32', 6);
      ramp(gr, mid, 1, warm, 0, '244,166,32', 6);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = gr;
      ctx.fillRect(-cx / k - 2, -cy - 2, W / k + 4, H + 4);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // the ember sheds a few sparks and leaves a short warm streak as it climbs
  const trail = [], sparks = [];
  function wake(t, dt, x, y, size, live) {
    const ctx = wctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (live) {
      trail.push({ x, y, t });
      const sp = trail.length > 1 ? Math.hypot(x - trail[trail.length - 2].x, y - trail[trail.length - 2].y) / Math.max(dt, 0.008) : 0;
      if (sp > 80 && sparks.length < 22 && Math.random() < Math.min(0.5, sp / 1500)) {
        sparks.push({ x: x + (Math.random() - 0.5) * size * 2.4, y: y + (Math.random() - 0.2) * size * 1.6, vx: (Math.random() - 0.5) * 60, vy: -8 - Math.random() * 40,
          life: 0, max: 0.45 + Math.random() * 0.5, r: 0.5 + Math.random() * 0.9, ph: Math.random() * 6.28 });
      }
    }
    while (trail.length && t - trail[0].t > 0.1) trail.shift();
    ctx.globalCompositeOperation = 'lighter';
    if (live && trail.length > 2) {
      // a tapered, fading wisp: thick and warm at the ember, thinning to nothing behind it
      ctx.lineCap = 'round';
      const n = trail.length - 1;
      for (let i = 1; i <= n; i++) {
        const a = trail[i - 1], b = trail[i], k = i / n;
        ctx.strokeStyle = `rgba(255,220,120,${0.2 * k * k * k})`;
        ctx.lineWidth = Math.max(0.6, size * 0.6 * k);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt; if (s.life >= s.max) { sparks.splice(i, 1); continue; }
      s.vy -= 14 * dt; s.x += s.vx * dt + Math.sin(s.life * 9 + s.ph) * 0.15; s.y += s.vy * dt;
      const k = (1 - s.life / s.max) * 0.9, R = s.r * 6;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
      g.addColorStop(0, `rgba(255,214,90,${0.55 * k})`);
      g.addColorStop(0.35, `rgba(244,180,23,${0.16 * k})`);
      g.addColorStop(1, 'rgba(244,160,23,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, 6.283); ctx.fill();
      ctx.fillStyle = `rgba(255,244,200,${k})`; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.7, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- the sound: glass on D as it lifts, glass on A as it lands, a warm fifth under both ----------
     pure tones only, no noise. at(x) maps "x s after the click" to audio time, so a late wake still lands on time. */
  function voice(ac, dest, at, pan1) {
    const out = ac.createGain();
    out.gain.value = 0.6;                          // the whole thing peaks around -35 dB: background, like the fire
    out.connect(dest);
    const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const f0 = hz(74), f1 = hz(81);                // D5, then A5: the open fifth the fire's pad sits on
    const end = at(4.2);
    const pan = (node, p0, p1, t0, t1) => {
      if (!ac.createStereoPanner) return node.connect(out);
      const p = ac.createStereoPanner();
      p.pan.setValueAtTime(p0, t0); p.pan.linearRampToValueAtTime(p1, t1);
      return node.connect(p).connect(out);
    };
    // the glass: a few soft partials, two copies a hair apart so it shimmers like a rubbed rim.
    // struck softly as the ember lifts and left to ring (no glide), drifting toward where it will land
    const wave = ac.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.2, 0.06, 0.025]));
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.4;
    g.gain.setValueAtTime(0, at(0));
    g.gain.linearRampToValueAtTime(0.02, at(0) + 0.014);
    g.gain.setTargetAtTime(0.008, at(0) + 0.05, 0.38);
    g.gain.setTargetAtTime(0.0001, at(LAND - 0.1), 0.5);
    g.connect(lp); pan(lp, 0, pan1, at(LAUNCH), at(LAND));
    [-3.5, 3.5].forEach((cents) => {
      const o = ac.createOscillator(), h = ac.createGain();
      o.setPeriodicWave(wave); o.detune.value = cents; h.gain.value = 0.5;
      o.frequency.value = f0;
      o.connect(h).connect(g); o.start(at(0)); o.stop(end);
    });
    // it lands: the same glass a fifth up, touched once, with a high glint and a quiet octave
    const tink = (f, t, gain, decay, p) => {
      const o = ac.createOscillator(), e = ac.createGain();
      o.frequency.value = f;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(gain, t + 0.01);
      e.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      pan(o.connect(e), p, p, t, t + decay); o.start(t); o.stop(t + decay + 0.05);
    };
    tink(f1, at(LAND), 0.014, 2.2, pan1);
    tink(f1 * 2.76, at(LAND), 0.0012, 0.5, pan1);
    tink(f1 * 2, at(LAND + 0.03), 0.0028, 0.9, pan1);
    // sparks shed on the way up: three tiny, far-off glints climbing the site's scale
    [[hz(86), 0.34, 0.0026], [hz(90), 0.56, 0.002], [hz(93), 0.79, 0.0016]].forEach(([f, t, gain], i) =>
      tink(f, at(t), gain, 0.32, (i - 1) * 0.35 + pan1 * 0.5));
    // and underneath, a warm open fifth that opens up as the dark lifts, then hands over to the fire's own pad
    const bed = ac.createGain(), blp = ac.createBiquadFilter();
    blp.type = 'lowpass'; blp.Q.value = 0.3;
    blp.frequency.setValueAtTime(320, at(0.08));
    blp.frequency.exponentialRampToValueAtTime(1300, at(0.95));
    blp.frequency.setTargetAtTime(520, at(1.5), 0.8);
    bed.gain.setValueAtTime(0, at(0.08));
    bed.gain.linearRampToValueAtTime(1, at(0.9));
    bed.gain.setTargetAtTime(0, at(1.5), 0.7);
    bed.connect(blp).connect(out);
    [[hz(50), 0.0068], [hz(57), 0.005], [hz(62), 0.0026]].forEach(([f, gain]) => {
      const dt = (Math.random() - 0.5) * 6;
      [['sine', gain, 0], ['triangle', gain * 0.45, 4]].forEach(([type, gn, cents]) => {
        const o = ac.createOscillator(), e = ac.createGain();
        o.type = type; o.frequency.value = f; o.detune.value = dt + cents; e.gain.value = gn;
        o.connect(e).connect(bed); o.start(at(0.08)); o.stop(end);
      });
    });
  }

  function chime(S, late, pan1) {
    const ac = S.ac, now = ac.currentTime + 0.01;
    voice(ac, S.bus, (x) => now + Math.max(0, x - late), pan1);
  }

  /* ---------- idle ---------- */
  function idle() {
    measure();
    place(rest.x, rest.y, rest.s);
    night(0);
    gate.classList.add('ready');
  }

  let nearOn = false;
  gate.addEventListener('pointermove', (e) => {
    if (state !== 'idle' || !rest || !fine.matches || e.pointerType !== 'mouse') return;
    const d = Math.hypot(e.clientX - rest.x, e.clientY - rest.y);
    const v = Math.pow(clamp(1 - d / Math.max(220, Math.min(W, H) * 0.42)), 2);
    gate.style.setProperty('--near', v.toFixed(3));
    nearOn = true;
  }, { passive: true });
  gate.addEventListener('pointerleave', () => { if (nearOn) gate.style.setProperty('--near', 0); });

  /* ---------- the way in ---------- */
  let t0 = 0, done = false;
  function enter() {
    if (state !== 'idle') return;
    state = 'going';
    t0 = performance.now();
    const S = window.R1SOUND;
    // touched before the fonts settled: measure with what's there, so it still flies
    if (!m || !rest) { try { idle(); gate.classList.add('on'); } catch (e) {} }
    let pan1 = 0;
    if (target && m) { const r = target.getBoundingClientRect(); pan1 = clamp(((r.left + m.ox) / W) * 2 - 1, -1, 1) * 0.45; }
    if (S) {
      try {
        S.setOn(true);
        S.wake().then(() => { if (S.ac) chime(S, (performance.now() - t0) / 1000, pan1); }).catch(() => {});
      } catch (e) {}
    }
    try { sessionStorage.setItem('r1-in', '1'); } catch (e) {}
    if (document.activeElement && gate.contains(document.activeElement)) document.activeElement.blur();
    gate.classList.add('go');
    gate.style.setProperty('--near', 0);
    setTimeout(finish, 2600);                          // whatever happens to the frames, the gate never stays up

    if (reduce || !m || !rest) return calm();
    near.style.transition = 'none';
    fly();
  }

  function calm() {
    root.classList.add('in');
    root.classList.remove('gate-fly');
    // reduced motion: no flight, no rising; the dark simply fades (WAAPI, so the site's
    // reduced-motion clamp on css transitions doesn't turn it into a cut)
    ember.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' });   // so it never sits over the text
    const a = gate.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease', fill: 'forwards' });
    setTimeout(() => gate.classList.add('free'), 400);
    a.onfinish = finish; setTimeout(finish, 900);
  }

  function fly() {
    const sx = rest.x, sy = rest.y, s0 = rest.s;
    let inDone = false, handoff = 0, last = t0;
    // if the headline isn't on screen (scrolled, or missing), the ember just rises up and out
    const r0 = target && target.getBoundingClientRect();
    const away = !r0 || r0.bottom < 0 || r0.top > H || r0.width === 0;
    const sway = (Math.random() < 0.5 ? -1 : 1) * Math.min(8, W * 0.008);

    function frame(now) {
      if (done) return;
      try {
        const t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000) || 0.016;
        last = now;

        // read first (the live spot of the real full stop, transforms and all), then write
        let ex, ey;
        if (!away) { const r = target.getBoundingClientRect(); ex = r.left + m.ox; ey = r.top + m.oy; }
        else { ex = sx; ey = -40; }
        const settled = !away && t > LAND && h1 && parseFloat(getComputedStyle(h1).opacity) >= 0.999;

        if (!inDone && t >= IN_AT) { root.classList.add('in', 'gate-entering'); inDone = true; }
        // until it lands, a second tap is still the gate's (not a hero link's)
        if (t >= LAND + 0.05) gate.classList.add('free');

        // ignite: a small dip, a flare
        const flare = t < 0.09 ? t / 0.09 : Math.exp(-(t - 0.09) / 0.28);
        const dip = 2.5 * Math.sin(Math.PI * clamp(t / (LAUNCH + 0.1)));
        const u = clamp((t - LAUNCH) / (LAND - LAUNCH));
        const ky = easeY(u), kx = easeX(clamp(u / X_END));
        let cx = sx + (ex - sx) * kx + sway * Math.sin(Math.PI * u) * (1 - u);
        let cy = sy + (ey - sy) * ky + dip;
        const es = easeS(u);
        const s = (s0 + (1 - s0) * es) * (1 + 0.28 * flare);
        if (u >= 1) { cx = ex; cy = ey; }

        // the glow: flares on ignition, breathes once as it seats (with the landing note), then cools
        // to nothing as the real full stop takes over
        const cool = 1 - smooth(LAND - 0.05, LAND + 0.7, t);
        const seat = Math.max(0, 1 - Math.abs(t - LAND - 0.04) / 0.26);
        const glow = GLOW + (1 - GLOW) * es;
        near.style.opacity = ((0.8 + 0.9 * flare + 0.65 * seat) * cool).toFixed(3);
        near.style.transform = `scale(${(glow * (1 + 0.7 * flare + 0.25 * (1 - u)) + 0.35 * seat).toFixed(3)})`;

        let o;
        if (away) o = 1 - smooth(0.55, 1, u);
        if (!handoff && !away && (settled || t > 1.9)) {
          handoff = t;
          root.classList.remove('gate-fly');           // the real one is underneath, identical
        }
        if (handoff) o = 1 - smooth(handoff, handoff + 0.28, t);
        place(cx, cy, s, o);

        // the dark lifts from the fire up; the embers get an updraft while it does
        night(easeSky(clamp((t - 0.02) / 1.15)));
        wake(t, dt, cx, cy, m.d * s, u > 0 && u < 0.97);
        if (window.EMBERS) EMBERS.lift = Math.max(EMBERS.lift, 210 * Math.sin(Math.PI * clamp((t - 0.05) / 1.25)));

        const over = handoff ? t > handoff + 0.3 : away && t > LAND + 0.2;
        if (over || t > 2.2) return finish();
      } catch (e) { return finish(); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function finish() {
    if (done) return;
    done = true;
    root.classList.add('in');
    root.classList.remove('gate-fly');
    gate.remove();
    // the chrome's fade-in runs to 1.6s; let it finish before the class goes
    setTimeout(() => root.classList.remove('gate-entering'), Math.max(0, 1700 - (performance.now() - t0)));
  }

  /* ---------- wiring ---------- */
  go.addEventListener('click', enter);
  go.addEventListener('touchstart', () => {}, { passive: true });   // lets ios safari show the :active press
  addEventListener('keydown', function k(e) {
    if (!gate.isConnected) return removeEventListener('keydown', k);
    if (state !== 'idle' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); }
  });
  addEventListener('resize', () => { if (state === 'idle' && m) idle(); }, { passive: true });

  // wait (briefly) for both faces so the rest spot and the copied full stop are measured right
  const cs = target ? getComputedStyle(target) : null;
  const fonts = document.fonts && document.fonts.load
    ? Promise.all([
        document.fonts.load('300 16px "IBM Plex Mono"'),
        cs ? document.fonts.load(`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`) : null
      ]).catch(() => {})
    : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 1400))]).then(() => {
    if (state !== 'idle') return;
    idle();
    requestAnimationFrame(() => requestAnimationFrame(() => gate.classList.add('on')));
  });
})();
