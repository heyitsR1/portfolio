/* r1 — sound. one quiet audio engine for every page: a soft glass tick when you
   hover something, a small wooden tock when you press it, typing ticks in the
   form, a note for each nav letter, a rising chime as each section arrives.
   on by default, but browsers stay silent until the first click or key press.
   the sound button (bottom right) mutes all of it; the home page's fire listens here too. */
(function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const KEY = 'r1-sound';
  const R = Math.random;

  const S = window.R1SOUND = {
    on: localStorage.getItem(KEY) !== 'off',
    ac: null, bus: null, unlocked: false,
    get live() { return this.on && this.unlocked && !document.hidden; }
  };
  let fx, an, noise, meter = null;

  /* ---------- engine ---------- */
  function ensure() {
    if (S.ac) return;
    const ac = S.ac = new AC();
    const warm = ac.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 6000; warm.Q.value = 0.4;
    S.bus = ac.createGain(); S.bus.gain.value = S.on ? 1 : 0;
    an = ac.createAnalyser(); an.fftSize = 256;
    S.bus.connect(warm).connect(an).connect(ac.destination);
    fx = ac.createGain(); fx.gain.value = 1; fx.connect(S.bus);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
  }

  function pan(node, p) {
    if (!S.ac.createStereoPanner) return node.connect(fx);
    const s = S.ac.createStereoPanner(); s.pan.value = Math.max(-0.8, Math.min(0.8, p || 0));
    return node.connect(s).connect(fx);
  }
  function tone(f, t, gain, decay, type, p) {
    const ac = S.ac, o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    pan(o.connect(g), p); o.start(t); o.stop(t + decay + 0.02);
  }
  function hiss(t, len, freq, gain, p, type) {
    const ac = S.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    pan(s.connect(f).connect(g), p); s.start(t, R() * 0.9, len + 0.01);
  }
  // noise through a band that glides from f0 to f1: air moving, paper moving
  function sweep(t, len, f0, f1, gain, p) {
    const ac = S.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + len * 0.45);
    g.gain.linearRampToValueAtTime(0, t + len);
    pan(s.connect(f).connect(g), p); s.start(t, R() * 0.6, len + 0.02);
  }
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const SCALE = [74, 76, 78, 81, 83, 86, 88, 90, 93];      // D major pentatonic, D5 up

  const sfx = S.sfx = {
    // hover: a tiny glass tick, higher the higher it sits on screen
    tick(y, p) {
      const t = S.ac.currentTime, h = 1 - Math.min(1, Math.max(0, y / innerHeight));
      const f = 1900 + h * 900 + R() * 60;
      tone(f, t, 0.012, 0.07, 'sine', p);
      tone(f * 2.01, t, 0.003, 0.04, 'sine', p);
    },
    // press: a soft knock of wood, a spark off it
    tock(p) {
      const t = S.ac.currentTime, o = S.ac.createOscillator(), g = S.ac.createGain();
      o.frequency.setValueAtTime(240 + R() * 40, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      pan(o.connect(g), p); o.start(t); o.stop(t + 0.1);
      hiss(t, 0.012, 2200, 0.025, p);
      for (let i = 0; i < 3; i++) hiss(t + 0.02 + R() * 0.1, 0.003, 3500 + R() * 2500, 0.008 + R() * 0.01, p);
    },
    // a key in the form
    key(p) { hiss(S.ac.currentTime, 0.004 + R() * 0.004, 2600 + R() * 1600, 0.018 + R() * 0.01, p); },
    // a bell, for nav letters and arriving sections
    note(i, gain) {
      const t = S.ac.currentTime, f = midi(SCALE[Math.max(0, Math.min(SCALE.length - 1, i))]);
      tone(f, t, gain || 0.018, 1.1);
      tone(f * 2.76, t, (gain || 0.018) * 0.12, 0.35);           // a glassy overtone
    },
    // a print lifted off the table: a breath of air going up, a glint as it catches the light
    lift() {
      const t = S.ac.currentTime;
      sweep(t, 0.3, 520, 1900, 0.022, 0);
      tone(midi(SCALE[4]), t + 0.16, 0.006, 0.6);
    },
    // and set back down: the air going the other way, then a soft pat of paper on wood
    settle() {
      const t = S.ac.currentTime;
      sweep(t, 0.26, 1500, 420, 0.017, 0);
      hiss(t + 0.42, 0.03, 900, 0.03, 0, 'lowpass');
      hiss(t + 0.425, 0.006, 2600, 0.009, 0);
    },
    // flicking to the next print: a dry brush of paper, panned the way it went
    flick(d) {
      const t = S.ac.currentTime;
      sweep(t, 0.09, 2600, 3600, 0.014, (d || 1) * 0.35);
    },
    // three notes going up
    rise() { [0, 2, 4].forEach((n, k) => setTimeout(() => S.ac && sfx.note(n, 0.016), k * 90)); },
    fall() { [4, 2, 0].forEach((n, k) => setTimeout(() => S.ac && sfx.note(n, 0.012), k * 90)); }
  };

  /* ---------- on, off, unlock ---------- */
  function announce() { dispatchEvent(new CustomEvent('r1sound', { detail: { live: S.live } })); }
  function setOn(v) {
    S.on = v; localStorage.setItem(KEY, v ? 'on' : 'off');
    if (S.ac) {
      const t = S.ac.currentTime;
      S.bus.gain.cancelScheduledValues(t);
      if (v) { S.ac.resume(); S.bus.gain.setTargetAtTime(1, t, 0.05); }
      else S.bus.gain.setTargetAtTime(0, t + 0.3, 0.12);        // let the falling notes finish
    }
    paint(); announce(); meterRun();
  }
  function unlock() {
    if (S.unlocked) return;
    try { ensure(); } catch (e) { return; }                     // no audio here; the site works without it
    S.ac.resume().then(woke, () => {});
  }
  function woke() {
    if (S.unlocked) return;
    S.unlocked = true; announce(); meterRun();
    try { sessionStorage.setItem('r1-heard', '1'); } catch (e) {}
  }
  // moving between pages: Chrome lets a tab that was clicked in carry on playing on the next
  // same-site page, so the fire comes straight back. Safari waits for the first tap, as before.
  function pickUp() {
    try {
      if (!S.on || S.ac || !sessionStorage.getItem('r1-heard')) return;
      if (document.getElementById('gate') && !document.documentElement.classList.contains('in')) return;   // the gate starts it
      if (navigator.getAutoplayPolicy && navigator.getAutoplayPolicy('audiocontext') === 'disallowed') return;
      ensure();
      if (S.ac.state === 'running') woke(); else S.ac.resume().then(woke, () => {});
    } catch (e) {}
  }
  S.wake = () => { unlock(); return S.ac ? S.ac.resume() : Promise.reject(new Error('no audio')); };
  S.setOn = (v) => setOn(v);
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!S.ac) return;
    document.hidden ? setTimeout(() => document.hidden && S.ac.suspend(), 800) : S.unlocked && S.ac.resume();
    announce(); meterRun();
  });

  /* ---------- the button ---------- */
  let btn = document.getElementById('sound');
  const css = document.createElement('style');
  // just three small bars in the corner: lying flat when it's off, moving with the sound when it's on.
  // no pill, no words; the button itself is a full 44px target around them.
  css.textContent = `
  .sound{view-transition-name:sound;position:fixed;z-index:45;right:max(.6rem,env(safe-area-inset-right));bottom:max(.6rem,env(safe-area-inset-bottom));
    width:44px;height:44px;display:grid;place-items:center;border-radius:50%;
    color:var(--ink-3);opacity:.75;
    touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;
    transition:color .3s,opacity .3s,transform .12s ease-out}
  .sound:active{transform:scale(.88)}
  .sound:focus-visible{outline:1px solid var(--sun-dim);outline-offset:-6px}
  .sound[aria-pressed="true"]{color:var(--sun-dim);opacity:.8}
  @media (hover:hover) and (pointer:fine){.sound:hover{opacity:1}}
  .sound .bars{display:flex;align-items:flex-end;gap:2px;height:11px}
  .sound .bars i{width:1.5px;height:11px;background:currentColor;border-radius:1px;transform:scaleY(.14);transform-origin:bottom;transition:transform .35s ease}
  .sound[aria-pressed="true"] .bars i{transition:none}`;
  document.head.append(css);

  function mount() {
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'sound'; btn.className = 'sound'; btn.type = 'button'; btn.setAttribute('aria-label', 'sound');
      btn.innerHTML = '<span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>';
      document.body.append(btn);
    }
    btn.addEventListener('click', () => {
      unlock();
      const v = !S.on;
      if (S.ac) (v ? (setOn(true), sfx.rise()) : (sfx.fall(), setOn(false)));
      else setOn(v);
    });
    paint();
    wire();
    pickUp();
  }
  function paint() {
    if (!btn) return;
    btn.setAttribute('aria-pressed', S.on);
    btn.setAttribute('aria-label', S.on ? 'sound on' : 'sound off');
    const old = btn.querySelector('.label'); if (old) old.remove();
    if (!S.on) { lv.fill(0); btn.querySelectorAll('.bars i').forEach(b => { b.style.transform = ''; }); }
  }
  function meterRun() {
    if (S.live && !meter && btn) meter = requestAnimationFrame(bounce);
  }
  const lv = [0, 0, 0];             // each bar eases toward the level, so they sway rather than twitch
  function bounce(now) {
    if (!S.live) { meter = null; paint(); return; }
    const d = new Uint8Array(an.fftSize); an.getByteTimeDomainData(d);
    let s = 0; for (const v of d) s += (v - 128) ** 2;
    const lvl = Math.min(1, Math.sqrt(s / d.length) / 1.6);
    btn.querySelectorAll('.bars i').forEach((b, i) => {
      const want = lvl * (0.55 + 0.25 * Math.sin((now || 0) / (420 + i * 170) + i * 2));
      lv[i] += (want - lv[i]) * 0.12;
      b.style.transform = `scaleY(${(0.18 + 0.72 * Math.min(1, Math.max(0, lv[i]))).toFixed(3)})`;
    });
    meter = requestAnimationFrame(bounce);
  }

  /* ---------- what makes a sound ---------- */
  const HOT = 'a, button, .row, .tile, .chip, [role="button"], summary, label, input, textarea, select, [data-sfx]';
  const panOf = (x) => (x / innerWidth) * 2 - 1;
  let lastHover = null, lastT = 0;

  function wire() {
    addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse' || !S.live) return;
      const el = e.target.closest && e.target.closest(HOT);
      if (!el || el === lastHover || el === btn || el.closest('[data-nosfx]')) { if (!el) lastHover = null; return; }
      lastHover = el;
      const now = performance.now(); if (now - lastT < 45) return; lastT = now;
      const greek = el.closest('.nav-right');
      if (greek) return sfx.note([...greek.children].indexOf(el) * 2 + 1, 0.012);
      sfx.tick(e.clientY, panOf(e.clientX));
    }, { passive: true });

    addEventListener('pointerdown', (e) => {
      const el = e.target.closest && e.target.closest(HOT);
      if (!el || el === btn || el.closest('[data-nosfx]')) return;
      // the first press also unlocks audio; give it a beat to wake
      const go = () => S.live && sfx.tock(panOf(e.clientX));
      S.unlocked ? go() : setTimeout(go, 60);
    }, { passive: true });

    addEventListener('keydown', (e) => {
      if (!S.live || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target;
      if (el.matches && el.matches('input, textarea')) {
        if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter') sfx.key((R() - 0.5) * 0.4);
      } else if (e.key === 'Tab') setTimeout(() => S.live && sfx.tick(innerHeight / 2, 0), 0);
    }, true);

    addEventListener('submit', () => { if (S.live) sfx.rise(); }, true);

    // each section heading rings once on arrival, one step higher than the last: the climb, heard
    const heads = [...document.querySelectorAll('.sec-head, .wall-sec .sec-head')];
    if (heads.length && 'IntersectionObserver' in window) {
      let step = 0;
      const io = new IntersectionObserver((es) => es.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        if (S.live && scrollY > 40) sfx.note(Math.min(step++, SCALE.length - 1), 0.011);
      }), { rootMargin: '0px 0px -20% 0px' });
      heads.forEach(h => io.observe(h));
    }
  }

  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', mount) : mount();
})();
