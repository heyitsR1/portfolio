/* r1 — the gate. one click in (so the sound can start), then it rises away
   and a gust of embers goes up with it. once per visit; ?in skips it. */
(function () {
  const gate = document.getElementById('gate');
  const root = document.documentElement;
  if (!gate) return;
  if (root.classList.contains('in')) { gate.remove(); return; }

  // split the word so each letter can rise on its own (keeps the yellow dot)
  let i = 0;
  const word = gate.querySelector('.gate-word');
  [...word.childNodes].forEach((n) => {
    const chars = n.nodeType === 3 ? [...n.textContent] : null;
    if (!chars) { n.classList.add('ch'); n.style.setProperty('--i', i++); return; }
    const f = document.createDocumentFragment();
    chars.forEach((c) => { const s = document.createElement('span'); s.className = 'ch'; s.style.setProperty('--i', i++); s.textContent = c; f.append(s); });
    n.replaceWith(f);
  });

  function enter(withSound) {
    if (gate.classList.contains('leaving')) return;
    const S = window.R1SOUND;
    if (S) {
      S.setOn(withSound);
      if (withSound) S.wake().then(() => S.sfx.ascend());
    }
    try { sessionStorage.setItem('r1-in', '1'); } catch (e) {}
    gate.classList.add('leaving');
    setTimeout(() => {
      root.classList.add('in');                        // the page appears under the rising gate
      if (window.EMBERS) EMBERS.lift = 520;            // and the sparks go up with it
    }, 320);
    setTimeout(() => { gate.remove(); if (document.activeElement) document.activeElement.blur(); }, 2000);
  }
  gate.querySelector('.gate-go').addEventListener('click', () => enter(true));
  gate.querySelector('.gate-quiet').addEventListener('click', () => enter(false));
  // enter or space anywhere also walks in, with sound
  addEventListener('keydown', function k(e) {
    if (!document.getElementById('gate')) return removeEventListener('keydown', k);
    if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.gate-quiet')) { e.preventDefault(); enter(true); }
  });
})();
