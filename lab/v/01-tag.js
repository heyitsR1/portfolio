/* 01 · tag */
document.addEventListener('DOMContentLoaded', () => {
  LAB.split(document.querySelector('.hero h1'));

  const words = [['ascent'], ['आरोहण', 'ne'], ['ascension'], ['ἀνάβασις', 'el'], ['rising']];
  const host = document.querySelector('.hero-nepali .word');
  if (!host) return;
  let k = 0;
  const show = () => {
    const [w, lang] = words[k % words.length];
    const el = document.createElement('span');
    if (lang) el.lang = lang;
    el.textContent = w;
    LAB.split(el);
    host.append(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
    k++;
  };
  show();
  if (LAB.reduced) return;
  setTimeout(function cycle() {
    const old = host.lastElementChild;
    old.classList.add('out');
    setTimeout(() => old.remove(), 1400);
    setTimeout(show, 280);
    setTimeout(cycle, 3400);
  }, 3400);
});
