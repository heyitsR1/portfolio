/* r1 — the few things that move */
document.addEventListener('DOMContentLoaded', () => {
  kathmandu();
  reveal();
  peek();
  form();
  lit();
  toTop();
});

/* live time where I am */
function kathmandu() {
  const el = document.getElementById('ktm');
  if (!el) return;
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit', hour12: false
  });
  // hours and minutes in their own spans, so the colon between them can keep breathing
  el.innerHTML = '<span></span><i class="colon">:</i><span></span>';
  const [hh, mm] = el.querySelectorAll('span');
  const tick = () => {
    const [h, m] = fmt.format(new Date()).split(':');
    if (hh.textContent !== h) hh.textContent = h;
    if (mm.textContent !== m) mm.textContent = m;
  };
  tick();
  setInterval(tick, 15000);
}

/* fade things in as they arrive */
function reveal() {
  const els = document.querySelectorAll('.reveal');
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }

  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
  els.forEach(e => io.observe(e));

  // a flick of the trackpad can carry a tall element clean past the observer's
  // sample, and it would sit there invisible. sweep once the scrolling settles.
  let t = null;
  const sweep = () => {
    document.querySelectorAll('.reveal:not(.in)').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) { el.classList.add('in'); io.unobserve(el); }
    });
  };
  window.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sweep, 120); }, { passive: true });
}

/* a screenshot that follows the cursor over project rows */
function peek() {
  const box = document.getElementById('peek');
  if (!box || !window.matchMedia('(hover: hover)').matches) return;
  const img = box.querySelector('img');
  const rows = document.querySelectorAll('[data-peek]');
  let tx = 0, ty = 0, x = 0, y = 0, raf = null, on = false;

  const loop = () => {
    x += (tx - x) * 0.14;
    y += (ty - y) * 0.14;
    box.style.transform = `translate(${x + 24}px, ${y + 16}px) scale(${on ? 1 : 0.96})`;
    if (on || Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5) raf = requestAnimationFrame(loop);
    else raf = null;
  };

  document.addEventListener('mousemove', (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });

  rows.forEach(row => {
    row.addEventListener('mouseenter', (e) => {
      img.src = row.dataset.peek;
      tx = e.clientX; ty = e.clientY;
      if (!on) { x = tx; y = ty; }
      on = true;
      box.classList.add('on');
      if (!raf) raf = requestAnimationFrame(loop);
    });
    row.addEventListener('mouseleave', () => {
      on = false;
      box.classList.remove('on');
    });
  });

  // the page moved under the cursor; don't leave the preview hanging
  window.addEventListener('scroll', () => { on = false; box.classList.remove('on'); }, { passive: true });

  box.style.transform = 'translate(-9999px,-9999px)';
}

/* the note on the desk */
function form() {
  const f = document.getElementById('contact-form');
  if (!f) return;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = f.querySelector('.send');
    btn.disabled = true;
    btn.textContent = 'sending…';
    const data = new FormData(f);
    const who = (data.get('alias') || 'stranger').toString().trim();
    try {
      const r = await fetch(f.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('bad response');
      const done = document.createElement('p');
      done.className = 'sent';
      done.innerHTML = `Got it. Thanks, <b>${escapeHtml(who)}</b>. I'll write back.`;
      // the note goes up: the words warm, sparks lift off it, and it's gone
      if (window.EMBERS && EMBERS.burst) {
        const note = f.querySelector('textarea') || f;
        EMBERS.burst(note.getBoundingClientRect(), 34);
        setTimeout(() => EMBERS.burst(f.getBoundingClientRect(), 22), 160);
        f.classList.add('burn');
        await new Promise(res => setTimeout(res, 850));
      }
      // hold the note's space for a moment, then let it close up slowly, so the page doesn't jump
      const h = f.offsetHeight;
      f.replaceWith(done);
      done.style.minHeight = h + 'px';
      setTimeout(() => { done.style.transition = 'min-height 1s cubic-bezier(0.4, 0, 0.2, 1)'; done.style.minHeight = '0px'; }, 1400);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'didn\'t send, try again →';
    }
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* highlight a project when arriving from a #hash */
function lit() {
  if (!location.hash) return;
  const el = document.querySelector(location.hash);
  if (!el || !el.classList.contains('entry')) return;
  el.classList.add('in', 'lit');
  setTimeout(() => el.classList.remove('lit'), 2600);
}

/* phones: a back-to-top arrow bottom-right, under the thumb, shown once you've scrolled a screen down */
function toTop() {
  const btn = document.createElement('button');
  btn.className = 'to-top';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'back to top');
  btn.textContent = '↑';
  document.body.appendChild(btn);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
  });

  let ticking = false;
  const update = () => {
    btn.classList.toggle('show', window.scrollY > window.innerHeight * 0.8);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}
