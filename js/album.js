/* r1 — the album lightbox. you pick a print up off the table: it lifts out of its spot,
   straightens and comes to you, and when you're done it goes back to where it lay.
   on a phone: drag sideways to the next one, drag down to put it back.
   reads everything off the grid, holds no second copy. */
document.addEventListener('DOMContentLoaded', () => {
  const grid = document.querySelector('.album');
  if (!grid) return;
  const shots = [...grid.querySelectorAll('.shot')];
  if (!shots.length) return;

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
  const sound = (name, ...a) => { const S = window.R1SOUND; if (S && S.live && S.sfx[name]) S.sfx[name](...a); };

  const frames = shots.map(btn => {
    const img = btn.querySelector('img');
    const fig = btn.closest('figure') || btn;
    return {
      btn, img, fig,
      src: img.dataset.full || img.currentSrc || img.src,
      alt: img.alt,
      cap: fig.querySelector('.cap')?.textContent || '',
      when: fig.querySelector('.when')?.textContent || ''
    };
  });

  const lb = build();
  document.body.appendChild(lb.root);

  let at = -1, busy = false, seq = 0, from = null, ignoreClick = false;

  shots.forEach((btn, i) => btn.addEventListener('click', () => open(i)));

  /* ---------- where a print sits, and how to get there from the viewer ---------- */
  function angleOf(el) {
    const cs = getComputedStyle(el);
    let a = 0;
    if (cs.transform && cs.transform !== 'none') { const m = new DOMMatrixReadOnly(cs.transform); a += Math.atan2(m.b, m.a) * 180 / Math.PI; }
    if (cs.rotate && cs.rotate !== 'none') a += parseFloat(cs.rotate) || 0;
    return a;
  }
  // the transform that puts the viewer's image exactly over the print on the page
  function onPrint(f) {
    const to = lb.img.getBoundingClientRect();
    const r = f.img.getBoundingClientRect();
    const w = f.img.offsetWidth || r.width;
    if (!to.width || !w) return null;
    const dx = (r.left + r.width / 2) - (to.left + to.width / 2);
    const dy = (r.top + r.height / 2) - (to.top + to.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${w / to.width}) rotate(${angleOf(f.fig) + angleOf(f.btn)}deg)`;
  }

  function fill(f) {
    lb.img.src = f.src;
    lb.img.alt = f.alt;
    lb.cap.textContent = f.cap;
    lb.when.textContent = f.when;
    lb.count.textContent = `${at + 1} / ${frames.length}`;
    warm(at + 1); warm(at - 1);
  }
  const loaded = () => (lb.img.complete && lb.img.naturalWidth ? Promise.resolve() : lb.img.decode().catch(() => {}));

  /* ---------- open: lift it off the page ---------- */
  async function open(i) {
    if (busy || at >= 0) return;
    busy = true;
    at = i; from = frames[i];
    fill(from);
    lb.img.style.opacity = '0';
    lb.root.classList.add('on');
    document.body.classList.add('lb-open');
    await loaded();
    lb.img.style.opacity = '';
    const start = still.matches ? null : onPrint(from);
    from.fig.classList.add('away');
    lb.root.classList.add('shown');
    sound('lift');
    if (start) {
      await lb.img.animate([{ transform: start }, { transform: 'none' }],
        { duration: 560, easing: EASE }).finished.catch(() => {});
    }
    lb.close.focus({ preventScroll: true });
    busy = false;
  }

  /* ---------- close: put it back where it lay ---------- */
  async function shut(fromTransform) {
    if (at < 0 || busy) return;
    busy = true; seq++;
    lb.img.getAnimations().forEach(a => a.cancel());
    lb.img.style.opacity = '';
    const f = frames[at];
    lb.root.classList.remove('shown');
    document.body.classList.remove('lb-open');
    // the one you're holding might live further down the table: bring that spot into view first
    if (f !== from) {
      from && from.fig.classList.remove('away');
      f.fig.classList.add('away');
      if (!f.fig.classList.contains('in')) { f.fig.style.transition = 'none'; f.fig.classList.add('in'); f.fig.offsetWidth; f.fig.style.transition = ''; }
      const r = f.btn.getBoundingClientRect();
      if (r.bottom < 60 || r.top > innerHeight - 60) scrollTo({ top: scrollY + r.top - (innerHeight - r.height) / 2, behavior: 'instant' });
    }
    sound('settle');
    const end = still.matches ? null : onPrint(f);
    if (end) {
      await lb.img.animate([{ transform: fromTransform || 'none' }, { transform: end }],
        { duration: 480, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }).finished.catch(() => {});
    }
    f.fig.classList.remove('away');
    lb.root.classList.remove('on');
    lb.img.removeAttribute('src');
    at = -1; busy = false;
    f.btn.focus({ preventScroll: true });
  }

  /* ---------- next / previous: slide the prints past each other ---------- */
  async function step(d, dragX) {
    if (at < 0 || (busy && dragX === undefined)) return;
    const my = ++seq;
    at = (at + d + frames.length) % frames.length;    // count every press, even mid-slide
    sound('flick', d);
    if (!still.matches) {
      const going = lb.img.getAnimations().filter(a => a.id === 'out' && a.playState === 'running');
      if (going.length) await Promise.all(going.map(a => a.finished.catch(() => {})));
      else {
        const x0 = dragX || 0;
        const out = lb.img.animate([{ transform: `translateX(${x0}px)`, opacity: 1 },
          { transform: `translateX(${x0 - d * Math.max(60, Math.abs(x0) * 0.6)}px)`, opacity: 0 }],
          { duration: 170, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards', id: 'out' });
        await out.finished.catch(() => {});
      }
    }
    if (my !== seq) return;
    lb.img.style.opacity = '0';
    lb.img.getAnimations().forEach(a => a.cancel());
    fill(frames[at]);
    await loaded();
    if (my !== seq) return;
    lb.img.style.opacity = '';
    if (!still.matches) {
      lb.img.animate([{ transform: `translateX(${d * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 340, easing: EASE });
    }
  }

  /* the next one is usually the one you want — have it in cache already */
  function warm(i) {
    const f = frames[(i + frames.length) % frames.length];
    const pre = new Image();
    pre.src = f.src;
  }

  lb.close.addEventListener('click', () => shut());
  lb.prev.addEventListener('click', () => step(-1));
  lb.next.addEventListener('click', () => step(1));
  lb.root.addEventListener('click', e => {
    if (ignoreClick) { ignoreClick = false; return; }
    if (!e.target.closest('img, .lb-btn, figcaption')) shut();
  });

  document.addEventListener('keydown', e => {
    if (at < 0) return;
    if (e.key === 'Escape') { e.preventDefault(); shut(); }
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'Tab') {                 // keep focus inside the viewer
      const els = [lb.close, lb.prev, lb.next].filter(b => b.offsetParent), k = els.indexOf(document.activeElement);
      e.preventDefault();
      els[(k + (e.shiftKey ? -1 : 1) + els.length) % els.length].focus();
    }
  });

  /* ---------- touch: the print follows your finger ---------- */
  let drag = null;
  lb.root.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || at < 0 || busy) return;
    if (drag) { release(true); return; }        // a second finger: that's a pinch, not a drag
    if (e.target.closest('.lb-btn')) return;
    if (window.visualViewport && visualViewport.scale > 1.01) return;   // zoomed in: let them look around
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), axis: null, dx: 0, dy: 0 };
  });
  lb.root.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.x0; drag.dy = e.clientY - drag.y0;
    if (!drag.axis) {
      if (Math.hypot(drag.dx, drag.dy) < 8) return;
      drag.axis = Math.abs(drag.dx) > Math.abs(drag.dy) ? 'x' : 'y';
      try { lb.root.setPointerCapture(drag.id); } catch (err) {}
      lb.img.getAnimations().forEach(a => a.cancel());
      lb.root.classList.add('dragging');
    }
    if (drag.axis === 'x') {
      lb.img.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx * 0.012}deg)`;
    } else {
      const k = Math.min(1, Math.abs(drag.dy) / 420);
      lb.img.style.transform = `translate(${drag.dx * 0.25}px, ${drag.dy}px) scale(${1 - k * 0.14})`;
      lb.bg.style.opacity = String(1 - k * 0.75);
      lb.root.style.setProperty('--ui', String(1 - Math.min(1, k * 3)));
    }
  });
  const up = e => { if (drag && e.pointerId === drag.id) release(e.type === 'pointercancel'); };
  lb.root.addEventListener('pointerup', up);
  lb.root.addEventListener('pointercancel', up);

  function release(cancel) {
    const d = drag; drag = null;
    if (!d || !d.axis) return;
    ignoreClick = true; setTimeout(() => { ignoreClick = false; }, 350);
    lb.root.classList.remove('dragging');
    const now = lb.img.style.transform, bgNow = getComputedStyle(lb.bg).opacity;
    lb.img.style.transform = '';
    lb.bg.style.opacity = '';
    lb.root.style.removeProperty('--ui');
    const dt = Math.max(1, performance.now() - d.t0);
    if (!cancel && d.axis === 'x' && (Math.abs(d.dx) > 70 || Math.abs(d.dx) / dt > 0.45)) return step(d.dx < 0 ? 1 : -1, d.dx);
    if (!cancel && d.axis === 'y' && (Math.abs(d.dy) > 110 || Math.abs(d.dy) / dt > 0.55)) return shut(now);
    // not far enough: spring back
    lb.img.animate([{ transform: now }, { transform: 'none' }], { duration: 320, easing: EASE });
    lb.bg.animate([{ opacity: bgNow }, { opacity: 1 }], { duration: 320, easing: EASE });
  }

  function build() {
    const root = document.createElement('div');
    root.className = 'lb';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'photo');
    root.innerHTML = `
      <div class="lb-bg"></div>
      <button class="lb-btn lb-close" type="button" aria-label="close" data-nosfx>✕</button>
      <button class="lb-btn lb-prev" type="button" aria-label="previous photo" data-nosfx>←</button>
      <button class="lb-btn lb-next" type="button" aria-label="next photo" data-nosfx>→</button>
      <figure>
        <img alt="" draggable="false">
        <figcaption><span class="cap"></span><span class="when"></span></figcaption>
      </figure>
      <span class="lb-count" aria-hidden="true"></span>`;
    return {
      root,
      bg: root.querySelector('.lb-bg'),
      img: root.querySelector('img'),
      cap: root.querySelector('.cap'),
      when: root.querySelector('.when'),
      count: root.querySelector('.lb-count'),
      close: root.querySelector('.lb-close'),
      prev: root.querySelector('.lb-prev'),
      next: root.querySelector('.lb-next')
    };
  }
});
