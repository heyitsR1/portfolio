/* r1 — the fire, heard. all synthesized, no files: a low rumble, crackles (a pop
   whenever a bright ember is born, panned to where it rose), a whoosh when you
   scroll, and a quiet warm drone that opens up the further down you go.
   off by default; browsers won't start audio before a click anyway. */
(function () {
  const btn = document.getElementById('sound');
  if (!btn || !(window.AudioContext || window.webkitAudioContext)) { if (btn) btn.hidden = true; return; }
  const KEY = 'r1-sound';
  const bars = btn.querySelectorAll('.bars i');
  let ac = null, out, an, whoosh, whooshF, droneF, timer = null, meter = null, poll = null;
  let on = localStorage.getItem(KEY) === 'on';

  function noise(seconds, brown) {
    const b = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate), d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      d[i] = brown ? (l = (l + 0.02 * w) / 1.02) * 3.5 : w;
    }
    return b;
  }
  function loop(buf) { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; }
  function lfo(rate, depth, target) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = rate; g.gain.value = depth; o.connect(g).connect(target); o.start();
  }

  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = 0;
    an = ac.createAnalyser(); an.fftSize = 256;
    out.connect(an); an.connect(ac.destination);
    const brown = noise(4, true), white = noise(2, false);

    // the bed: a low, breathing rumble
    const bedF = ac.createBiquadFilter(); bedF.type = 'lowpass'; bedF.frequency.value = 340;
    const bed = ac.createGain(); bed.gain.value = 0.32;
    loop(brown).connect(bedF).connect(bed).connect(out);
    lfo(0.07, 0.08, bed.gain);

    // a faint hiss on top
    const hissF = ac.createBiquadFilter(); hissF.type = 'highpass'; hissF.frequency.value = 3200;
    const hiss = ac.createGain(); hiss.gain.value = 0.012;
    loop(white).connect(hissF).connect(hiss).connect(out);
    lfo(0.13, 0.006, hiss.gain);

    // the updraft: silent until you scroll
    whooshF = ac.createBiquadFilter(); whooshF.type = 'bandpass'; whooshF.frequency.value = 500; whooshF.Q.value = 0.8;
    whoosh = ac.createGain(); whoosh.gain.value = 0;
    loop(brown).connect(whooshF).connect(whoosh).connect(out);

    // the drone: A2 + E3 + A3, barely there, brighter as you climb
    droneF = ac.createBiquadFilter(); droneF.type = 'lowpass'; droneF.frequency.value = 420; droneF.Q.value = 0.3;
    const drone = ac.createGain(); drone.gain.value = 0.022;
    droneF.connect(drone).connect(out);
    [[110, -4], [164.81, 3], [220, 5]].forEach(([f, cents]) => {
      const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = cents;
      o.connect(droneF); o.start();
      lfo(0.05 + Math.random() * 0.05, 4, o.detune);
    });
    lfo(0.03, 0.008, drone.gain);

    addEventListener('ember', (e) => { if (on) pop(e.detail.x * 2 - 1, true); });
  }

  // one crackle: a few ms of noise through a band, panned
  function crackle(pan, loud, low) {
    const t = ac.currentTime + 0.005;
    const len = (low ? 0.02 : 0.003) + Math.random() * (low ? 0.04 : 0.02);
    const s = ac.createBufferSource(); s.buffer = ac._click || (ac._click = noise(0.08, false));
    const f = ac.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = low ? 250 + Math.random() * 450 : 900 + Math.random() * 4200; f.Q.value = low ? 1.2 : 0.9;
    const g = ac.createGain();
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    let node = s.connect(f).connect(g);
    if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); node = node.connect(p); }
    node.connect(out);
    s.start(t, Math.random() * 0.05, len + 0.01);
  }
  function pop(pan, ember) {
    crackle(pan, ember ? 0.5 : 0.35, true);
    const n = 1 + (Math.random() * (ember ? 5 : 3) | 0);
    for (let i = 0; i < n; i++) setTimeout(() => on && crackle(pan + (Math.random() - 0.5) * 0.3, 0.06 + Math.random() * 0.22), i * (8 + Math.random() * 40));
  }
  function crackles() {   // the fire's own crackling, between ember pops
    const r = Math.random();
    if (r < 0.06) pop(Math.random() * 1.4 - 0.7, false);
    else crackle(Math.random() * 1.2 - 0.6, 0.03 + Math.random() * (r < 0.3 ? 0.25 : 0.1));
    timer = setTimeout(crackles, -Math.log(1 - Math.random()) * 240);
  }

  function follow() {   // scroll → whoosh + drone, 20 times a second
    const lift = (window.EMBERS && EMBERS.lift) || 0;
    const t = ac.currentTime;
    whoosh.gain.setTargetAtTime(Math.min(0.28, lift / 160 * 0.28), t, 0.12);
    whooshF.frequency.setTargetAtTime(500 + lift * 9, t, 0.15);
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    droneF.frequency.setTargetAtTime(420 + p * 1400, t, 0.4);
  }

  function bounce() {   // the button's bars move with what you're actually hearing
    const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d);
    let s = 0; for (const v of d) s += (v - 128) ** 2;
    const lvl = Math.min(1, Math.sqrt(s / d.length) / 20);
    bars.forEach((b, i) => { b.style.transform = `scaleY(${0.25 + Math.min(0.75, lvl * (0.6 + i * 0.35) + Math.random() * 0.12)})`; });
    meter = requestAnimationFrame(bounce);
  }

  function start() {
    if (!ac) build();
    ac.resume();
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.setTargetAtTime(0.9, ac.currentTime, 0.6);
    if (!timer) crackles();
    if (!poll) poll = setInterval(follow, 50);
    if (!meter) bounce();
  }
  function stop(suspend) {
    if (!ac) return;
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.setTargetAtTime(0, ac.currentTime, 0.25);
    clearTimeout(timer); timer = null; clearInterval(poll); poll = null;
    cancelAnimationFrame(meter); meter = null;
    bars.forEach(b => { b.style.transform = ''; });
    if (suspend) setTimeout(() => !on || document.hidden ? ac.suspend() : 0, 1200);
  }

  function paint() {
    btn.setAttribute('aria-pressed', on);
    btn.querySelector('.label').textContent = on ? 'sound on' : 'sound';
  }
  btn.addEventListener('click', () => {
    on = !on;
    localStorage.setItem(KEY, on ? 'on' : 'off');
    paint();
    on ? start() : stop(true);
  });

  // came back with sound on: start on the first real gesture (a click or a key; scroll doesn't count)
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
    document.hidden ? stop(true) : (ac.state !== 'closed' && start());
  });
  paint();
})();
