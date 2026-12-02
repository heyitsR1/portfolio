/* lab — shared bits for the rising variants */
window.LAB = {
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,

  /* wrap every visible character of el in <span class="ch" style="--i:n">, keeping child elements */
  split(el, start = 0) {
    let i = start;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          const seg = window.Intl && Intl.Segmenter
            ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(n.textContent)].map(x => x.segment)
            : [...n.textContent]; // graphemes, so आरोहण keeps its vowel signs
          for (const c of seg) {
            if (c === ' ') { frag.append(' '); continue; }
            const s = document.createElement('span');
            s.className = 'ch';
            s.style.setProperty('--i', i++);
            s.textContent = c;
            frag.append(s);
          }
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return i;
  }
};

/* the little switcher, bottom right */
(function () {
  const pages = [
    ['01', 'tag'], ['02', 'embers'], ['03', 'dawn'], ['04', 'altitude'],
    ['05', 'halo'], ['06', 'tide'], ['07', 'all']
  ];
  const here = location.pathname.split('/').pop();
  const nav = document.createElement('div');
  nav.className = 'lab-switch';
  nav.innerHTML = '<a href="./" class="lab-home">lab</a>' + pages.map(([n, name]) => {
    const f = `${n}-${name}.html`;
    return `<a href="${f}" class="${f === here ? 'on' : ''}" title="${name}">${n}</a>`;
  }).join('');
  document.addEventListener('DOMContentLoaded', () => document.body.append(nav));

  const css = document.createElement('style');
  css.textContent = `
  .lab-switch{position:fixed;right:max(1rem,env(safe-area-inset-right));bottom:max(1rem,env(safe-area-inset-bottom));z-index:60;
    display:flex;gap:.15rem;padding:.3rem;border:1px solid var(--line);border-radius:999px;background:rgba(0,0,0,.75);
    backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font:500 .7rem var(--mono)}
  .lab-switch a{padding:.35rem .55rem;border-radius:999px;color:var(--ink-3);touch-action:manipulation;-webkit-user-select:none;user-select:none}
  .lab-switch a.on{background:var(--sun);color:#000}
  .lab-switch .lab-home{color:var(--sun-dim)}
  @media (hover:hover) and (pointer:fine){.lab-switch a:not(.on):hover{color:var(--ink)}}`;
  document.head.append(css);
})();
