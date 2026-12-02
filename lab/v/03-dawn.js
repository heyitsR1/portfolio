/* 03 · dawn */
document.addEventListener('DOMContentLoaded', () => {
  const hero = document.querySelector('.hero');
  const d = document.createElement('div');
  d.className = 'dawn'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = '<div class="sky"></div><div class="horizon"><div class="rays"></div><div class="sun"></div></div>';
  hero.prepend(d);
  let t = false;   // keep climbing a little as you scroll away
  addEventListener('scroll', () => {
    if (t) return; t = true;
    requestAnimationFrame(() => { d.style.setProperty('--p', Math.min(1, scrollY / innerHeight).toFixed(3)); t = false; });
  }, { passive: true });
});
