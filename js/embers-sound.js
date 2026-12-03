/* r1 — the fire, heard. lofi, cozy, no files: soft wood crackles, embers that
   sizzle up (one whenever a bright ember is born, panned to where it rose, more
   while you scroll), and a quiet electric piano going round four chords.
   off by default; browsers won't start audio before a click anyway. */

/* the engine. works on any audio context, live or offline, so it can be rendered to a file. */
window.Campfire = function (ac, dest) {
  const R = Math.random;
  const noiseBuf = (() => {
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    return b;
  })();

  // master: warm and soft. nothing above ~5k, nothing allowed to spike.
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -24; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
  const warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 5200; warm.Q.value = 0.4;
  const master = ac.createGain(); master.gain.value = 3;
  warm.connect(comp).connect(master).connect(dest);

  function panTo(node, pan) {
    if (!ac.createStereoPanner) return node.connect(warm);
    const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    return node.connect(p).connect(warm);
  }
  function burst(t, len, type, freq, q, gain, pan) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.0008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    panTo(s.connect(f).connect(g), pan);
    s.start(t, R() * 1.8, len + 0.02);
  }

  // a tiny dry tick of wood
  function crackle(t, pan, gain) {
    burst(t, 0.002 + R() * 0.006, 'bandpass', 1400 + R() * 2600, 0.8, gain, pan);
  }
  // a soft knock, a log settling
  function knock(t, pan, gain) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(150 + R() * 60, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.06);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    panTo(o.connect(g), pan); o.start(t); o.stop(t + 0.1);
    burst(t, 0.03, 'lowpass', 900, 0.7, gain * 0.5, pan);
    for (let i = 0, n = 2 + (R() * 4 | 0); i < n; i++) crackle(t + 0.01 + R() * 0.12, pan + (R() - 0.5) * 0.2, gain * (0.15 + R() * 0.25));
  }
  // an ember sizzling up: a short spray of fine ticks that climbs in pitch and thins out
  function sizzle(t, pan, amt) {
    const dur = 0.35 + R() * 0.6, n = 10 + (R() * 22 * amt | 0);
    for (let i = 0; i < n; i++) {
      const u = Math.pow(R(), 1.6);                       // denser at the start
      burst(t + u * dur, 0.0015 + R() * 0.0025, 'bandpass', 3000 + u * 3500 + R() * 800, 1.2,
        (0.025 + R() * 0.03) * amt * (1 - u * 0.7), pan + (u - 0.5) * 0.15);
    }
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(2800, t); f.frequency.exponentialRampToValueAtTime(6500, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.006 * amt, t + dur * 0.25);
    g.gain.linearRampToValueAtTime(0, t + dur);
    panTo(s.connect(f).connect(g), pan); s.start(t, R(), dur + 0.05);
  }

  // the fire's warmth underneath: barely-there low noise
  const bed = ac.createBufferSource(); bed.buffer = noiseBuf; bed.loop = true;
  const bedF = ac.createBiquadFilter(); bedF.type = 'lowpass'; bedF.frequency.value = 220;
  const bedG = ac.createGain(); bedG.gain.value = 0.035;
  bed.connect(bedF).connect(bedG).connect(warm); bed.start();

  // the keys: an electric piano, lowpassed, with a little tremolo
  const keysF = ac.createBiquadFilter(); keysF.type = 'lowpass'; keysF.frequency.value = 1000; keysF.Q.value = 0.5;
  const trem = ac.createGain(); trem.gain.value = 0.85;
  const tremL = ac.createOscillator(), tremD = ac.createGain();
  tremL.frequency.value = 3.2; tremD.gain.value = 0.12; tremL.connect(tremD).connect(trem.gain); tremL.start();
  const keys = ac.createGain(); keys.gain.value = 1;
  keys.connect(keysF).connect(trem).connect(warm);

  const n = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [                 // Dm9 · G13 · Cmaj9 · Am9, soft voicings
    [50, 53, 57, 60, 64],
    [43, 53, 59, 64],
    [48, 52, 55, 59, 62],
    [45, 48, 55, 59, 64]
  ];
  const BAR = 6.4;                 // two slow bars per chord
  function chord(t, i) {
    CHORDS[i % CHORDS.length].forEach((m, k) => {
      const at = t + k * (0.035 + R() * 0.02);        // a lazy strum
      const vel = (k === 0 ? 0.03 : 0.022) * (0.85 + R() * 0.3);
      const g = ac.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vel, at + 0.012);
      g.gain.exponentialRampToValueAtTime(vel * 0.35, at + 1.8);
      g.gain.setValueAtTime(vel * 0.35, at + BAR - 0.9);
      g.gain.exponentialRampToValueAtTime(0.0001, at + BAR + 0.6);
      g.connect(keys);
      const drift = (R() - 0.5) * 14;                  // a few cents off, like old tape
      [[1, 1], [2, 0.12], [3.98, 0.03]].forEach(([mult, amp]) => {   // the tine
        const o = ac.createOscillator(); o.frequency.value = n(m) * mult;
        o.detune.setValueAtTime(drift, at); o.detune.linearRampToValueAtTime(drift + (R() - 0.5) * 8, at + BAR);
        const a = ac.createGain(); a.gain.value = amp;
        o.connect(a).connect(g); o.start(at); o.stop(at + BAR + 0.7);
      });
    });
  }

  // a lookahead scheduler, so live and offline play the same way
  const exp = (rate) => -Math.log(1 - R()) / rate;
  let nextChord = 0.3, chordI = 0, nextCrackle = 0.1, nextKnock = 1.5, nextSizzle = 2, heat = 0;
  return {
    master, keysF,
    heat(v) { heat = v; },                              // 0..1, from scrolling
    ember(t, pan) { sizzle(t, pan, 0.8 + R() * 0.4); },
    schedule(to) {
      while (nextChord < to) { chord(nextChord, chordI++); nextChord += BAR; }
      while (nextCrackle < to) {
        const r = R();
        crackle(nextCrackle, R() * 1.2 - 0.6, r < 0.15 ? 0.09 + R() * 0.08 : 0.02 + R() * 0.05);
        if (r < 0.1) for (let i = 0; i < 3; i++) crackle(nextCrackle + 0.015 + R() * 0.08, R() - 0.5, 0.015 + R() * 0.04);
        nextCrackle += exp(3.2);
      }
      while (nextKnock < to) { knock(nextKnock, R() * 0.8 - 0.4, 0.06 + R() * 0.06); nextKnock += exp(0.12); }
      while (nextSizzle < to) { sizzle(nextSizzle, R() * 1.2 - 0.6, 0.6 + heat * 0.6); nextSizzle += exp(0.18 + heat * 2.4); }
    },
    reset(t) {   // after a pause, pick up from now instead of firing everything we missed
      nextChord = Math.max(nextChord, t + 0.3); nextCrackle = t + 0.1; nextKnock = t + exp(0.12); nextSizzle = t + exp(0.18);
    }
  };
};

/* the toggle */
(function () {
  const btn = document.getElementById('sound');
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!btn) return;
  if (!AC) { btn.hidden = true; return; }
  const KEY = 'r1-sound';
  const bars = btn.querySelectorAll('.bars i');
  let ac = null, fire, out, an, tick = null, meter = null;
  let on = localStorage.getItem(KEY) === 'on';

  function build() {
    ac = new AC();
    out = ac.createGain(); out.gain.value = 0;
    an = ac.createAnalyser(); an.fftSize = 256;
    out.connect(an).connect(ac.destination);
    fire = Campfire(ac, out);
    addEventListener('ember', (e) => { if (on) fire.ember(ac.currentTime + 0.02, e.detail.x * 2 - 1); });
  }

  function loop() {
    const lift = (window.EMBERS && EMBERS.lift) || 0;
    fire.heat(Math.min(1, lift / 120));
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    fire.keysF.frequency.setTargetAtTime(900 + p * 900, ac.currentTime, 0.8);   // keys open up as you go down
    fire.schedule(ac.currentTime + 0.3);
  }

  function bounce() {   // the bars move with what you're actually hearing
    const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d);
    let s = 0; for (const v of d) s += (v - 128) ** 2;
    const lvl = Math.min(1, Math.sqrt(s / d.length) / 6);
    bars.forEach((b, i) => { b.style.transform = `scaleY(${0.25 + 0.75 * Math.min(1, lvl * (0.7 + i * 0.3))})`; });
    meter = requestAnimationFrame(bounce);
  }

  function start() {
    if (!ac) build();
    ac.resume().then(() => {
      if (!on) return;
      fire.reset(ac.currentTime);
      out.gain.cancelScheduledValues(ac.currentTime);
      out.gain.setTargetAtTime(0.9, ac.currentTime, 0.8);
      if (!tick) { loop(); tick = setInterval(loop, 100); }
      if (!meter) bounce();
    });
  }
  function stop() {
    if (!ac) return;
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.setTargetAtTime(0, ac.currentTime, 0.3);
    clearInterval(tick); tick = null;
    cancelAnimationFrame(meter); meter = null;
    bars.forEach(b => { b.style.transform = ''; });
    setTimeout(() => { if (!on || document.hidden) ac.suspend(); }, 1500);
  }

  function paint() {
    btn.setAttribute('aria-pressed', on);
    btn.querySelector('.label').textContent = on ? 'sound on' : 'sound';
  }
  btn.addEventListener('click', () => {
    on = !on;
    localStorage.setItem(KEY, on ? 'on' : 'off');
    paint();
    on ? start() : stop();
  });

  // came back with sound on: start on the first real gesture (scroll doesn't count)
  if (on) {
    const go = (e) => {
      if (e.target.closest && e.target.closest('#sound')) return;
      removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true);
      if (on) start();
    };
    addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
  }
  document.addEventListener('visibilitychange', () => {
    if (!on || !ac) return;
    document.hidden ? stop() : start();
  });
  paint();
})();
