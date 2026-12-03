/* r1 — gate 04, "the ascent".
   idle: r1s.ing in light mono, its full stop a breathing spark, the embers drifting up.
   enter: you rise. the sparks you were watching turn and stream down past you, the mark
   and the fire's glow fall away below, the site comes down from above, and the spark
   (you) rides up until it settles as the full stop of "Hi, I'm Aarohan."
   one camera curve drives every layer; the sound glides on the same curve. ?in skips it. */
(function () {
  const gate = document.getElementById('gate');
  const root = document.documentElement;
  if (!gate) return;
  if (root.classList.contains('in') || /[?&]in\b/.test(location.search)) { root.classList.add('in'); gate.remove(); return; }

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = gate.querySelector('.g4-go');
  const letters = [...gate.querySelectorAll('.g4-l')];
  const dot = gate.querySelector('.g4-dot');
  const halo = gate.querySelector('.g4-halo');
  const core = gate.querySelector('.g4-core');
  const word = gate.querySelector('.g4-word');
  const real = document.getElementById('embers');

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (a, b, v) => { const u = clamp01((v - a) / (b - a)); return u * u * (3 - 2 * u); };
  const reach = (i) => Math.abs(i - 2.5) - 0.5;            // letters' distance from the dot: r1s.ing -> 2 1 0 . 0 1 2
  letters.forEach((l, i) => l.style.setProperty('--d', reach(i)));

  /* ---------- the camera ----------
     a lift-off with no jolt, a quick climb, a long soft settle: the velocity is a
     gamma bump (k = 3), so position starts like t^3 and lands with no overshoot. */
  const TAU = 0.19, LAND = 1.9;
  const rawC = (t) => { if (t <= 0) return 0; const x = t / TAU; return 1 - Math.exp(-x) * (1 + x + x * x / 2); };
  const NORM = rawC(LAND);
  const C = (t) => (t >= LAND ? 1 : rawC(t) / NORM);                       // 0 -> 1, height climbed
  const dC = (t) => { if (t <= 0 || t >= LAND) return 0; const x = t / TAU; return x * x / 2 * Math.exp(-x) / TAU / NORM; };

  // when things happen, in seconds after the click
  const AT = { in: 0.15, dotFrom: 0.24, dotTo: 1.3, handFrom: 1.2, handTo: 1.95, end: 2.05 };

  /* ---------- the gate's own sparks (a twin of js/embers.js it can steer) ---------- */
  function Sky() {
    const c = document.createElement('canvas');
    c.id = 'g4-sky'; c.setAttribute('aria-hidden', 'true');
    const ctx = c.getContext('2d');
    let W = 0, H = 0, motes = [];
    const R = Math.random;
    function spawn(y) {
      const big = R() < 0.18, r = big ? 1.9 + R() * 1.2 : 0.7 + R() * 1.0;
      return {
        x: R() * W, y, vy: (big ? 10 : 6) + R() * 16, sway: 6 + R() * 18, f: 0.2 + R() * 0.5, ph: R() * 6.28,
        r, tw: R() * 6.28,
        z: 0.5 + (r - 0.7) / 2.4 * 0.9 + R() * 0.3              // bigger = nearer = passes you faster
      };
    }
    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(140, Math.max(34, W * H / 11000)));
      motes = Array.from({ length: n }, () => spawn(R() * H));
    }
    // fall: px/s downward at depth 1. floorY/floorA: the fire's glow, sinking and fading below you
    function draw(dt, now, fall, floorY, floorA) {
      ctx.clearRect(0, 0, W, H);
      if (floorA > 0.004) {
        ctx.save();
        ctx.translate(W / 2, H + floorY); ctx.scale((W * 0.6) / (H * 0.5), 1);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, H * 0.5);
        g.addColorStop(0, `rgba(244,170,23,${0.075 * floorA})`);
        g.addColorStop(0.55, `rgba(244,160,23,${0.025 * floorA})`);
        g.addColorStop(1, 'rgba(244,160,23,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, H * 0.5, 0, 6.283); ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < motes.length; i++) {
        let m = motes[i];
        const v = fall * m.z - m.vy;                           // + is down the screen
        m.y += v * dt;
        if (m.y < -20) m = motes[i] = spawn(H + 10 + R() * 60);
        else if (m.y > H + 30) m = motes[i] = spawn(-24 - R() * 60);
        m.tw += dt * (1.2 + m.f);
        const x = m.x + Math.sin(now / 1000 * m.f + m.ph) * m.sway;
        const k = clamp01(m.y / H * 1.6) * (0.65 + 0.35 * Math.sin(m.tw));
        if (k < 0.01) continue;
        if (v > 60) {                                          // moving fast: a short warm trail above it
          const len = Math.min(56, v * 0.02);
          const sg = ctx.createLinearGradient(x, m.y, x, m.y - len);
          sg.addColorStop(0, `rgba(255,214,110,${0.34 * k})`);
          sg.addColorStop(1, 'rgba(255,180,50,0)');
          ctx.strokeStyle = sg; ctx.lineWidth = m.r * 1.15; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(x, m.y); ctx.lineTo(x, m.y - len); ctx.stroke();
        }
        const Rr = m.r * 7;
        const g = ctx.createRadialGradient(x, m.y, 0, x, m.y, Rr);
        g.addColorStop(0, `rgba(255,214,90,${0.7 * k})`);
        g.addColorStop(0.35, `rgba(244,180,23,${0.2 * k})`);
        g.addColorStop(1, 'rgba(244,160,23,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, m.y, Rr, 0, 6.283); ctx.fill();
        ctx.fillStyle = `rgba(255,244,200,${k})`;
        ctx.beginPath(); ctx.arc(x, m.y, m.r * 0.7, 0, 6.283); ctx.fill();
      }
    }
    size();
    addEventListener('resize', size, { passive: true });
    return { canvas: c, draw, off() { removeEventListener('resize', size); c.remove(); } };
  }

  let sky = null;
  if (!calm && real) { sky = Sky(); real.after(sky.canvas); real.style.opacity = '0'; }

  // the mark resolves once its face has loaded (or after a beat, whichever is first)
  const ready = () => gate.classList.add('ready');
  try { document.fonts.load('300 1em "IBM Plex Mono"').then(ready, ready); } catch (e) { ready(); }
  setTimeout(ready, 900);

  /* ---------- the loop ---------- */
  let state = 'idle', raf = 0, last = performance.now(), t0 = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (state === 'idle') { if (sky) sky.draw(dt, now, 0, 0, 1); }
    else if (state === 'flight') (calm ? calmFrame : flight)((now - t0) / 1000, dt, now);
    if (state !== 'done') raf = requestAnimationFrame(loop);
  }
  if (sky) raf = requestAnimationFrame(loop);

  /* ---------- enter ---------- */
  let site = [], snd = null, foot = null, lx = [], hDot = null, met = null, P0 = null, d0 = 1, o0 = [], w0 = 1, prevSy = 0, isIn = false;

  function addIn() {
    if (isIn) return;
    isIn = true;
    root.classList.add('in');
  }

  function enter() {
    if (state !== 'idle') return;
    state = 'flight';
    t0 = performance.now();
    try { sessionStorage.setItem('r1-in', '1'); } catch (e) {}

    const S = window.R1SOUND;
    if (S) {
      S.setOn(true);
      S.wake().then(() => {
        if (S.ac && S.bus) voice(S.ac, S.bus, S.ac.currentTime + 0.01, (performance.now() - t0) / 1000);
      }).catch(() => {});
    }

    // where everything is right now, before the script takes it over
    o0 = letters.map((l) => +getComputedStyle(l).opacity);
    w0 = +getComputedStyle(word).opacity;
    const r = dot.getBoundingClientRect();
    P0 = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    d0 = r.width || 1;
    lx = letters.map((l) => { const b = l.getBoundingClientRect(); return b.left + b.width / 2 - P0.x; });

    // only the hero and the nav travel: moving all of main would drag the next section into view below
    site = [document.querySelector('.hero'), document.querySelector('.navbar')].filter(Boolean);
    snd = document.querySelector('.sound');
    foot = calm ? null : document.querySelector('.hero-foot');
    hDot = calm ? null : document.querySelector('.hero h1 .dot');

    gate.classList.add('lift');
    if (calm) {
      site.forEach((el) => { el.style.opacity = '0'; });
    } else {
      core.style.transform = 'none';
      halo.style.transform = 'none';
      site.forEach((el) => { el.style.willChange = 'transform, opacity'; el.style.opacity = '0'; el.style.transform = `translate3d(0, ${-0.4 * innerHeight}px, 0)`; });
      prevSy = -0.4 * innerHeight;
      if (hDot) { met = metrics(hDot); root.classList.add('g4-hold'); }
    }
    if (snd) snd.style.opacity = '0';
    if (!sky) raf = requestAnimationFrame(loop);    // the idle loop only runs when there are sparks to draw
    flight.done = false;
    setTimeout(addIn, 450);                      // if frames are throttled, the site still arrives
    setTimeout(finish, 3200);
  }

  // the hero's full stop, as ink: where its centre is and how wide it is
  function metrics(el) {
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
    const cx = document.createElement('canvas').getContext('2d');
    cx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    const m = cx.measureText('.');
    const A = m.fontBoundingBoxAscent || fs * 0.9, D = m.fontBoundingBoxDescent || fs * 0.25;
    return { A, D, ia: m.actualBoundingBoxAscent || fs * 0.12, id: m.actualBoundingBoxDescent || 0,
      il: m.actualBoundingBoxLeft || 0, ir: m.actualBoundingBoxRight || fs * 0.12 };
  }
  function target(sy) {
    const r = hDot.getBoundingClientRect(), shift = sy - prevSy;   // rect still holds last frame's site offset
    const base = r.top + (r.height - (met.A + met.D)) / 2 + met.A + shift;
    return {
      x: r.left + (met.ir - met.il) / 2,
      y: base - (met.ia - met.id) / 2,
      d: met.ir + met.il
    };
  }

  function flight(t, dt, now) {
    const H = innerHeight, c = C(t);

    // 1) the sparks you were watching turn and stream down past you; the fire's glow sinks below
    if (sky) {
      sky.draw(dt, now, dC(t) * H * 0.85, c * H * 0.6, 1 - smooth(0, 0.55, c));
      const hand = smooth(AT.handFrom, AT.handTo, t);
      sky.canvas.style.opacity = 1 - hand;
      real.style.opacity = hand;
    }

    // 2) the site comes down from above (read the dot's target before writing anything)
    const sy = -(1 - c) * H * 0.4;
    const tg = hDot ? target(sy) : null;
    const so = smooth(0.1, 0.62, c);
    site.forEach((el) => { el.style.transform = `translate3d(0, ${sy}px, 0)`; el.style.opacity = so; });
    prevSy = sy;
    if (t >= AT.in) addIn();
    if (snd) snd.style.opacity = smooth(1.3, 1.95, t);
    if (foot) foot.style.opacity = smooth(0.62, 0.96, c);       // the clock comes in after the words, not before

    // 3) the mark falls away below you as one plane, shrinking toward the spark it leaves behind, out of focus
    const ms = 1 - 0.18 * c, my = c * H * 0.62, blur = `blur(${Math.min(9, c * 36).toFixed(2)}px)`, mo = 1 - smooth(0.015, 0.3, c);
    letters.forEach((l, i) => {
      l.style.transform = `translate3d(${(lx[i] * (ms - 1)).toFixed(2)}px, ${my.toFixed(2)}px, 0) scale(${ms.toFixed(4)})`;
      l.style.filter = blur;
      l.style.opacity = o0[i] * mo;
    });
    word.style.opacity = w0 * (1 - smooth(0, 0.2, t));
    word.style.transform = `translate3d(0, ${c * H * 0.7}px, 0)`;

    // 4) the spark stays with you, hops as you leave the ground, then rides up to its place
    const u = clamp01((t - AT.dotFrom) / (AT.dotTo - AT.dotFrom));
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const flare = Math.sin(Math.PI * clamp01(t / 0.6));
    const hop = -0.012 * H * smooth(0, 0.3, t) * (1 - e);
    const to = tg || { x: P0.x, y: P0.y - H * 0.3, d: d0 };
    const x = (to.x - P0.x) * e, y = hop + (to.y - P0.y) * e;
    const s = (1 + (to.d / d0 - 1) * e) * (1 + 0.3 * flare * (1 - e));
    dot.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    halo.style.opacity = (0.8 + 0.45 * flare) * (1 - smooth(0.3, 0.97, e));
    if (t >= AT.dotTo && !flight.done) { flight.done = true; root.classList.remove('g4-hold'); gate.classList.add('free'); }   // the real one fades in under it
    dot.style.opacity = 1 - clamp01((t - AT.dotTo - 0.08) / 0.22);

    if (t >= AT.end) finish();
  }

  // reduced motion: no flight, just a calm crossfade
  function calmFrame(t) {
    gate.style.opacity = 1 - smooth(0, 0.45, t);
    if (t >= 0.45) gate.classList.add('free');
    if (t >= 0.3) addIn();
    const o = smooth(0.3, 0.95, t);
    site.forEach((el) => { el.style.opacity = o; });
    if (snd) snd.style.opacity = o;
    if (t >= 1.05) finish();
  }

  function finish() {
    if (state === 'done' || state === 'idle') return;
    state = 'done';
    cancelAnimationFrame(raf);
    addIn();
    root.classList.remove('g4-hold');
    site.forEach((el) => { el.style.transform = ''; el.style.opacity = ''; el.style.willChange = ''; });
    if (foot) foot.style.opacity = '';
    if (snd) snd.style.opacity = '';
    if (real) real.style.opacity = '';
    if (sky) sky.off();
    gate.remove();
    removeEventListener('keydown', onKey, true);
  }

  /* ---------- the sound: three soft voices rising on the camera curve ----------
     an open chord on A glides up a fourth to D (the fire's key), a breath of air
     climbs with it, F# warms it into a major chord as you arrive, and a small glass
     note rings as the spark sets. then it all thins into the fire. no files. */
  function voice(ac, out, t, late) {
    late = Math.max(0, late || 0);
    const at = (v) => t + Math.max(0, v - late);               // the click's timeline -> audio time
    const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const pan = (node, p) => {
      if (!ac.createStereoPanner) return node;
      const s = ac.createStereoPanner(); s.pan.value = p; node.connect(s); return s;
    };
    const warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 1800; warm.Q.value = 0.4;
    warm.connect(out);

    const GLIDE = 1.6, N = 96;
    const FROM = [57, 64, 69], TO = [62, 69, 74], GAIN = [0.0125, 0.0095, 0.0068], PAN = [-0.3, 0.06, 0.3];
    FROM.forEach((m0, k) => {
      const curve = new Float32Array(N);
      for (let i = 0; i < N; i++) curve[i] = midi(m0 + (TO[k] - m0) * C(late + (i / (N - 1)) * GLIDE));
      const g = ac.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(GAIN[k], t + 0.3);
      g.gain.setValueAtTime(GAIN[k], at(1.25));
      g.gain.setTargetAtTime(0, at(1.25), 0.8);
      pan(g, PAN[k]).connect(warm);
      [['sine', -3, 1], ['triangle', 6, 0.26]].forEach(([type, cents, amp]) => {
        const o = ac.createOscillator(), a = ac.createGain();
        o.type = type; o.detune.value = cents;
        o.frequency.setValueCurveAtTime(curve, t, GLIDE);
        a.gain.value = amp;
        o.connect(a).connect(g); o.start(t); o.stop(at(1.25) + 5.5);
      });
    });

    // F#: the third arrives with the site, turning the open chord warm
    const sh = ac.createOscillator(), shg = ac.createGain();
    sh.frequency.value = midi(78);
    shg.gain.setValueAtTime(0, at(0.75)); shg.gain.linearRampToValueAtTime(0.0042, at(1.3)); shg.gain.setTargetAtTime(0, at(1.4), 0.9);
    pan(sh.connect(shg), 0.15).connect(warm); sh.start(at(0.75)); sh.stop(at(1.4) + 6);

    // the spark sets: one small glass note, A5 with a faint overtone
    const land = at(AT.dotTo);
    [[midi(81), 0.0075, 1.9], [midi(81) * 2.76, 0.001, 0.4]].forEach(([f, gain, dec]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, land); g.gain.linearRampToValueAtTime(gain, land + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, land + dec);
      pan(o.connect(g), 0.25).connect(out); o.start(land); o.stop(land + dec + 0.05);
    });

    // air: a whisper of breath climbing with you (band-passed, never a whoosh)
    const len = 1.5, nb = ac.createBuffer(1, Math.ceil(ac.sampleRate * len), ac.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = nb;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
    const fc = new Float32Array(N);
    for (let i = 0; i < N; i++) fc[i] = 420 * Math.pow(3.4, C(late + (i / (N - 1)) * 1.4));
    bp.frequency.setValueCurveAtTime(fc, t, 1.4);
    const ag = ac.createGain();
    ag.gain.setValueAtTime(0, t); ag.gain.linearRampToValueAtTime(0.012, at(0.45)); ag.gain.linearRampToValueAtTime(0, at(1.4));
    pan(src.connect(bp).connect(ag), -0.1).connect(out); src.start(t); src.stop(t + len);
  }
  window.R1GATE04 = { voice, C };                 // for the lab: render the sound offline, plot the curve

  /* ---------- the way in ---------- */
  go.addEventListener('click', enter);
  function onKey(e) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); enter(); }
  }
  addEventListener('keydown', onKey, true);
  try { go.focus({ preventScroll: true }); } catch (e) {}
})();
