/* 04 · altitude */
window.ALTI = {
  /* a ridgeline: rolling foothills that climb toward one tall peak, right of centre */
  ridge(host) {
    const N = 90, pts = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let n1 = 0, n2 = 0;
    for (let i = 0; i <= N; i++) {
      const x = (i / N) * 100;
      n1 += (rnd() - 0.5) * 5; n1 *= 0.86; n2 += (rnd() - 0.5) * 2; n2 *= 0.6;
      const peak = 46 * Math.exp(-Math.pow((x - 64) / 9, 2));      // the big one
      const side = 22 * Math.exp(-Math.pow((x - 30) / 14, 2)) + 16 * Math.exp(-Math.pow((x - 86) / 8, 2));
      const y = 72 - x * 0.12 - peak - side - n1 - n2;
      pts.push([x, Math.max(6, y)]);
    }
    const top = pts.reduce((a, p) => (p[1] < a[1] ? p : a));
    const d = 'M' + pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join(' L');
    host.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="fill" d="${d} L100 100 L0 100 Z"/><path class="line" d="${d}"/></svg>`;
    const line = host.querySelector('.line');
    return top;
  },

  meter() {
    const marks = [[1400, 'kathmandu'], [2860, 'lukla'], [3440, 'namche'], [5364, 'base camp'], [7950, 'camp iv'], [8849, 'summit']];
    const LO = 1400, HI = 8849;
    const a = document.createElement('div');
    a.className = 'alti'; a.setAttribute('aria-hidden', 'true');
    a.innerHTML = '<div class="track"></div>' +
      marks.map(([m, n]) => `<div class="tick" data-m="${m}" style="top:${(1 - (m - LO) / (HI - LO)) * 100}%"><span>${n}</span></div>`).join('') +
      '<div class="me"></div><div class="read"></div>';
    document.body.append(a);
    const me = a.querySelector('.me'), read = a.querySelector('.read'), ticks = [...a.querySelectorAll('.tick')];
    const clock = document.querySelector('.hero-foot .clock');
    const tag = document.createElement('i'); clock.append(' · ', tag);
    const fmt = new Intl.NumberFormat('en');
    let on = false;
    const upd = () => {
      on = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
      const m = Math.round(LO + (HI - LO) * p);
      const top = (1 - p) * 100 + '%';
      me.style.top = top; read.style.top = top;
      const here = marks.reduce((a, k) => (k[0] <= m ? k : a));
      read.innerHTML = `${fmt.format(m)} m <i>${m - here[0] < 300 ? '· ' + here[1] : ''}</i>`;
      tag.textContent = `${fmt.format(m)} m`;
      ticks.forEach(t => {
        const tm = +t.dataset.m;
        t.classList.toggle('passed', tm <= m);
        t.classList.toggle('near', Math.abs(tm - m) < 1600 && Math.abs(tm - m) > 350);
      });
      a.classList.toggle('summit', p > 0.995);
      a.classList.toggle('top', p < 0.02);
    };
    addEventListener('scroll', () => { if (!on) { on = true; requestAnimationFrame(upd); } }, { passive: true });
    addEventListener('resize', upd, { passive: true });
    upd();
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (window.LAB_NO_ALTI_AUTO) return;
  const r = document.createElement('div'); r.className = 'ridge';
  document.querySelector('.hero').append(r);
  ALTI.ridge(r);
  ALTI.meter();
});
