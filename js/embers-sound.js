/* r1 — the fire, heard. quiet, ambient, no files: soft wood crackles, embers that
   sizzle up (one whenever a bright ember is born, panned to where it rose, more
   while you scroll), and a slow warm pad underneath.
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
  const master = ac.createGain(); master.gain.value = 0.45;   // background. it should be easy to forget it's on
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
  const bedG = ac.createGain(); bedG.gain.value = 0.045;
  bed.connect(bedF).connect(bedG).connect(warm); bed.start();

  // the pad: a slow, warm wash under the fire. long swells, no rhythm, nothing to notice.
  const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 650; tone.Q.value = 0.3;
  const padG = ac.createGain(); padG.gain.value = 1;
  padG.connect(tone).connect(warm);

  const n = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const CHORDS = [                 // open, consonant voicings drifting around D
    [38, 45, 52, 54, 57],          // D  A  E  F#  A
    [35, 42, 50, 54, 57],          // B  F# D  F#  A
    [31, 38, 50, 55, 57],          // G  D  D  G   A
    [33, 40, 49, 52, 57]           // A  E  C# E   A
  ];
  const BAR = 12;                  // each chord swells in over seconds and overlaps the next
  function chord(t, i) {
    CHORDS[i % CHORDS.length].forEach((m, k) => {
      const vel = (k === 0 ? 0.016 : 0.011) * (0.8 + R() * 0.4);
      const at = t + R() * 1.5;
      const g = ac.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vel, at + 4 + R() * 2);
      g.gain.setValueAtTime(vel, at + BAR - 1);
      g.gain.linearRampToValueAtTime(0, at + BAR + 5);
      g.connect(padG);
      [['sine', -5], ['triangle', 5]].forEach(([type, cents]) => {   // two slightly apart, for warmth
        const o = ac.createOscillator(); o.type = type; o.frequency.value = n(m);
        o.detune.value = cents + (R() - 0.5) * 3;
        const a = ac.createGain(); a.gain.value = type === 'sine' ? 1 : 0.35;
        o.connect(a).connect(g); o.start(at); o.stop(at + BAR + 5.2);
      });
    });
  }

  // a lookahead scheduler, so live and offline play the same way
  const exp = (rate) => -Math.log(1 - R()) / rate;
  let nextChord = 0.3, chordI = 0, nextCrackle = 0.1, nextKnock = 1.5, nextSizzle = 2, heat = 0;
  return {
    master, tone,
    heat(v) { heat = v; },                              // 0..1, from scrolling
    ember(t, pan) { sizzle(t, pan, 0.8 + R() * 0.4); },
    schedule(to) {
      while (nextChord < to) { chord(nextChord, chordI++); nextChord += BAR; }
      while (nextCrackle < to) {
        const r = R();
        crackle(nextCrackle, R() * 1.2 - 0.6, r < 0.15 ? 0.09 + R() * 0.08 : 0.02 + R() * 0.05);
        if (r < 0.1) for (let i = 0; i < 3; i++) crackle(nextCrackle + 0.015 + R() * 0.08, R() - 0.5, 0.015 + R() * 0.04);
        nextCrackle += exp(2.4);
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
    fire.tone.frequency.setTargetAtTime(650 + p * 450, ac.currentTime, 1.5);   // the pad warms a touch as you go down
    fire.schedule(ac.currentTime + 0.3);
  }

  function bounce() {   // the bars move with what you're actually hearing
    const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d);
    let s = 0; for (const v of d) s += (v - 128) ** 2;
    const lvl = Math.min(1, Math.sqrt(s / d.length) / 1.6);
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
