/* 05 · halo */
document.addEventListener('DOMContentLoaded', () => {
  const b = document.createElement('div'); b.className = 'beams'; b.setAttribute('aria-hidden', 'true');
  document.body.prepend(b);
  const h = document.querySelector('.hero h1');
  h.innerHTML = h.innerHTML.replace('Aarohan', '<span class="name">Aarohan</span>');
});
