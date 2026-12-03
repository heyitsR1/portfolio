/* r1 — gate 03: आरोहण. one touch in (so the sound can start). the word rises into
   a column of light, the light opens the page, a warm chord opens with it and one
   glass note rings at the top. ?in skips it. */
(function () {
  /* ---------- the sound: an open D chord whose filter opens as the word rises,
     and a single high glass note (A6, the top of the site's scale) at the top.
     takes any audio context, so it can be rendered offline to check its level. */
  function voice(ac, out, t, late) {
    const at = (s) => t + Math.max(0, s - (late || 0));
    const m = (n) => 440 * Math.pow(2, (n - 69) / 12);

    // a small dark room: one soft echo trail
    const dry = ac.createGain(); dry.gain.value = 1; dry.connect(out);
    const dl = ac.createDelay(1); dl.delayTime.value = 0.31;
    const fb = ac.createGain(); fb.gain.value = 0.3;
    const dark = ac.createBiquadFilter(); dark.type = 'lowpass'; dark.frequency.value = 1800; dark.Q.value = 0.3;
    const wet = ac.createGain(); wet.gain.value = 0.3;
    dry.connect(dl); dl.connect(dark); dark.connect(fb); fb.connect(dl); dark.connect(wet); wet.connect(out);

    // the pad
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.6;
    lp.frequency.setValueAtTime(260, t);
    lp.frequency.exponentialRampToValueAtTime(2400, at(0.95));
    lp.frequency.exponentialRampToValueAtTime(700, at(3.6));
    const pad = ac.createGain();
    pad.gain.setValueAtTime(0, t);
    pad.gain.linearRampToValueAtTime(1, at(0.5));
    pad.gain.setTargetAtTime(0, at(0.95), 0.85);
    lp.connect(pad); pad.connect(dry);
    [[38, 0.007], [50, 0.009], [57, 0.008], [62, 0.007], [64, 0.005], [69, 0.005]].forEach(([n, g], k) => {
      [['sine', -5], ['triangle', 5]].forEach(([type, cents]) => {
        if (k === 0 && type === 'triangle') return;                 // the low D stays a pure sine
        const o = ac.createOscillator(), a = ac.createGain();
        o.type = type; o.frequency.value = m(n); o.detune.value = cents;
        a.gain.value = g * (type === 'sine' ? 1 : 0.4);
        o.connect(a); a.connect(lp); o.start(t); o.stop(t + 6);
      });
    });

    // the glass note
    const g0 = at(0.62);
    [[1, 0.011, 2.6], [2.76, 0.0022, 0.7], [5.4, 0.0007, 0.3]].forEach(([ratio, gain, decay]) => {
      const o = ac.createOscillator(), a = ac.createGain();
      o.frequency.value = m(93) * ratio;
      a.gain.setValueAtTime(0, g0); a.gain.linearRampToValueAtTime(gain, g0 + 0.012);
      a.gain.exponentialRampToValueAtTime(0.00008, g0 + decay);
      o.connect(a); a.connect(dry); o.start(g0); o.stop(g0 + decay + 0.05);
    });
  }
  window.R1GATE = { voice };

  /* ---------- the gate ---------- */
  const gate = document.getElementById('gate');
  const root = document.documentElement;
  if (!gate) return;
  if (root.classList.contains('in') || /[?&]in\b/.test(location.search)) { root.classList.add('in'); gate.remove(); return; }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const word = gate.querySelector('.gate-word');
  const mark = gate.querySelector('.gate-mark');
  // a warm copy of the word: the sheen that drifts up through it now and then
  const sheen = word.cloneNode(true); sheen.className = 'gate-sheen'; sheen.removeAttribute('lang'); word.after(sheen);
  // and the light it turns into: shafts rising off its own stems
  const rays = document.createElement('canvas'); rays.className = 'gate-rays'; mark.append(rays);

  function paintRays() {
    if (still) return;
    const cs = getComputedStyle(word), fs = parseFloat(cs.fontSize);
    const W = word.offsetWidth, H = word.offsetHeight, text = word.textContent;
    if (!W || !H) return;
    // 1. the word, rasterised the way the page sets it
    const g = document.createElement('canvas'); g.width = W; g.height = H;
    const c = g.getContext('2d', { willReadFrequently: true });
    c.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    const tm = c.measureText(text);
    const A = tm.fontBoundingBoxAscent || fs * 0.9, D = tm.fontBoundingBoxDescent || fs * 0.45;
    c.fillText(text, 0, (H - (A + D)) / 2 + A);
    const px = c.getImageData(0, 0, W, H).data;
    // 2. how much ink stands in each column: the stems are where the light comes from
    const col = new Float32Array(W); let top = H, bot = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = px[(y * W + x) * 4 + 3];
      if (a) { col[x] += a; if (y < top) top = y; if (y > bot) bot = y; }
    }
    if (bot <= top) return;
    let max = 0; for (let x = 0; x < W; x++) max = Math.max(max, col[x]);
    const blur = (src, s) => {                     // gaussian, so the shafts are soft
      const out = new Float32Array(src.length), r = Math.ceil(s * 3);
      for (let x = 0; x < src.length; x++) {
        let v = 0, w = 0;
        for (let k = -r; k <= r; k++) { const i = x + k; if (i < 0 || i >= src.length) continue; const e = Math.exp(-(k * k) / (2 * s * s)); v += src[i] * e; w += e; }
        out[x] = v / w;
      }
      return out;
    };
    // a margin of empty columns either side, so the haze tapers off instead of ending in an edge
    const M = Math.ceil(fs * 0.7), PW = W + M * 2, stem = new Float32Array(PW);
    for (let x = 0; x < W; x++) stem[x + M] = Math.pow(col[x] / max, 1.5);
    const fine = blur(stem, Math.max(1.5, fs / 48)), haze = blur(stem, fs / 5.5);
    // 3. paint the shafts: they rise from the letters, fan out a little and fade as they climb
    const ink = bot - top, fan = 0.3;
    const RW = Math.round(PW * (1 + fan)), RH = Math.round(Math.min(innerHeight * 0.8, fs * 7));
    rays.width = RW; rays.height = RH;
    rays.style.width = RW + 'px'; rays.style.height = RH + 'px';
    rays.style.bottom = (H - bot) + 'px';
    const r = rays.getContext('2d'), img = r.createImageData(RW, RH), d = img.data, cx = RW / 2;
    for (let yy = 0; yy < RH; yy++) {
      const up = RH - 1 - yy;                      // px above the bottom of the ink
      const f = Math.min(1, up / (ink * 0.9)) * Math.exp(-Math.max(0, up - ink) / (RH * 0.26));
      if (f < 0.002) continue;
      const spread = 1 + fan * (up / RH), warm = Math.min(1, up / RH);
      for (let x = 0; x < RW; x++) {
        const sx = (x - cx) / spread + PW / 2;     // where this pixel's light came from, in the word
        const i = sx | 0; if (i < 0 || i >= PW - 1) continue;
        const t = sx - i, v = (fine[i] * (1 - t) + fine[i + 1] * t) * 0.7 + (haze[i] * (1 - t) + haze[i + 1] * t) * 0.4;
        const a = v * f * 0.52; if (a < 0.004) continue;
        const o = (yy * RW + x) * 4;
        d[o] = 255; d[o + 1] = 214 + 24 * warm; d[o + 2] = 120 + 60 * warm; d[o + 3] = Math.min(255, a * 255);
      }
    }
    r.putImageData(img, 0, 0);
  }

  // show the mark only once its face has arrived, so a fallback never flashes
  const ready = () => { gate.classList.add('ready'); paintRays(); };
  const face = document.fonts && document.fonts.load
    ? Promise.race([document.fonts.load('1em Gotu', word.textContent), new Promise((r) => setTimeout(r, 1800))])
    : Promise.resolve();
  face.then(ready, ready);
  let rs = 0;
  addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => gate.isConnected && !t0 && paintRays(), 150); }, { passive: true });

  let t0 = 0;
  function enter() {
    if (t0) return;
    t0 = performance.now();
    const S = window.R1SOUND;
    if (S) {
      S.setOn(true);
      S.wake().then(() => voice(S.ac, S.bus, S.ac.currentTime + 0.02, (performance.now() - t0) / 1000)).catch(() => {});
    }
    try { sessionStorage.setItem('r1-in', '1'); } catch (e) {}
    gate.classList.add('ready', 'leaving');

    if (still) {                                    // no motion: the word fades, then the dark lifts off the page
      root.classList.add('in');
      mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'forwards' });
      const fade = gate.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
      fade.finished.then(done, done);
      return;
    }
    setTimeout(() => {
      root.classList.add('in', 'entering');         // the page comes up in the light
      if (window.EMBERS) EMBERS.lift = 420;         // and the sparks go up with the word
    }, 380);
    setTimeout(done, 1750);
  }
  function done() {
    if (!gate.isConnected) return;
    if (gate.contains(document.activeElement)) document.activeElement.blur();
    gate.remove();
    root.classList.remove('entering');
  }

  gate.querySelector('.gate-go').addEventListener('click', enter);
  addEventListener('keydown', function k(e) {
    if (!gate.isConnected) return removeEventListener('keydown', k);
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); }
  });
})();
