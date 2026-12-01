// r1 — write mode (served only by desk/write.py, never deployed).
// Click text → the old words stay faded behind while you write yours over them.
// Light markup while writing: [link text](url)  **bold**  *italic*  ~~struck~~
// {1} {2}… keep a little styled bit of the original (the λ in a heading, the dot after a name).
(async () => {
  const W = window.__W;
  const KEY = 'r1-write:' + W.path;

  const css = document.createElement('style');
  css.textContent = `
  :root{--w-ghost:.28}
  .w-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483600;display:flex;align-items:center;gap:14px;
    background:#0b0b0b;color:#ebe8e0;border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:9px 14px;
    font:12px/1.3 'IBM Plex Mono',ui-monospace,Menlo,monospace;box-shadow:0 10px 40px rgba(0,0,0,.5);white-space:nowrap;max-width:calc(100vw - 24px);overflow-x:auto}
  .w-bar b{color:#F4DD17;font-weight:500}
  .w-bar .dim{color:#8f8b82}
  .w-bar button{font:inherit;color:#ebe8e0;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:7px;padding:5px 9px;cursor:pointer}
  .w-bar button:hover{background:rgba(255,255,255,.12)}
  .w-bar button.go{background:#F4DD17;color:#000;border-color:#F4DD17}
  .w-bar button.go:disabled{opacity:.35;cursor:default}
  .w-bar input[type=range]{width:70px;accent-color:#F4DD17}
  .w-bar .sep{width:1px;align-self:stretch;background:rgba(255,255,255,.12)}
  .w-blk{cursor:text}
  html.w-on .w-blk:hover{outline:1px dashed rgba(244,221,23,.55);outline-offset:3px}
  html.w-on .w-blk.w-done{outline:1px solid rgba(244,221,23,.25);outline-offset:3px}
  html.w-on .w-blk.w-edit{outline:1px solid #F4DD17;outline-offset:3px;caret-color:#F4DD17}
  .w-blk.w-edit:focus{outline:1px solid #F4DD17}
  .w-ghost{position:absolute;pointer-events:none;z-index:2147483500;opacity:var(--w-ghost);margin:0;box-sizing:border-box;user-select:none}
  .w-ghost *{animation:none!important;transition:none!important}
  html:not(.w-on) .w-ghost{display:none}
  .w-hint{position:absolute;z-index:2147483550;pointer-events:none;font:11px/1.4 'IBM Plex Mono',ui-monospace,Menlo,monospace;color:#8f8b82;
    background:#0b0b0b;border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:3px 7px;max-width:520px;white-space:normal}
  html:not(.w-on) .w-hint{display:none}
  .w-toast{position:fixed;left:50%;bottom:72px;transform:translateX(-50%);z-index:2147483601;background:#F4DD17;color:#000;
    font:12px/1.4 'IBM Plex Mono',ui-monospace,Menlo,monospace;padding:8px 12px;border-radius:8px;max-width:min(560px,90vw)}
  .w-toast.bad{background:#ff6b5b}
  `;
  document.head.appendChild(css);

  const bar = document.createElement('div');
  bar.className = 'w-bar';
  document.body.appendChild(bar);
  const toast = (msg, bad, ms = 3500) => {
    const t = document.createElement('div');
    t.className = 'w-toast' + (bad ? ' bad' : '');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  };

  if (W.generated) {
    bar.innerHTML = `<span><b>✍ write mode</b> <span class="dim">· posts are written in the desk:</span> run <b>python3 desk/desk.py</b>, then <a href="http://127.0.0.1:8484/" style="color:#F4DD17">open it ↗</a></span>`;
    return;
  }

  // The untouched page (before the site's scripts change anything, e.g. the clock).
  const pristine = new DOMParser().parseFromString(
    await (await fetch(location.pathname + '?raw', { cache: 'no-store' })).text(), 'text/html');

  const stripW = (h) => h.replace(/\sdata-w="\d+"/g, '');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const escText = (s) => esc(s).replace(/\u00a0/g, '&nbsp;');
  const words = (s) => (s.trim().match(/\S+/g) || []).length;
  const hash = (s) => { let h = 5381; for (const c of s) h = (h * 33 + c.codePointAt(0)) >>> 0; return h.toString(36); };
  const hasWords = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.data));
  const LITE = { STRONG: '**', B: '**', EM: '*', I: '*', S: '~~' };
  const isLite = (n) => n.nodeType === 1 && (n.tagName === 'A' || n.tagName === 'BR' || (LITE[n.tagName] && n.attributes.length === (n.hasAttribute('data-w') ? 1 : 0)));

  // ---------- find the text blocks ----------
  // new links get the site's usual link class (the underlined `u` here)
  const classes = [...pristine.querySelectorAll('p a[class]')].map((a) => a.getAttribute('class'));
  const top = classes.sort((x, y) => classes.filter((c) => c === y).length - classes.filter((c) => c === x).length)[0];
  const pageLinkClass = top ? ` class="${esc(top)}"` : '';
  const blocks = [];
  for (const el of document.querySelectorAll('body [data-w]')) {
    if (el.closest('.w-bar') || el.parentElement.closest('.w-blk')) continue;
    const src = pristine.querySelector(`[data-w="${el.dataset.w}"]`);
    if (!src || !hasWords(src)) continue;
    el.classList.add('w-blk');
    const decor = []; // styled bits kept as {n}
    const links = new Map();
    let linkAttrs = '';
    for (const a of src.querySelectorAll('a[href]')) {
      const attrs = [...a.attributes].filter((x) => x.name !== 'href' && x.name !== 'data-w')
        .map((x) => ` ${x.name}="${esc(x.value)}"`).join('');
      links.set(a.getAttribute('href'), attrs);
      if (!linkAttrs) linkAttrs = [...a.attributes].filter((x) => x.name === 'class').map((x) => ` class="${esc(x.value)}"`).join('');
    }
    // styled bits at the very start / end (the λ before a heading, the dot after a name)
    // stay on their own; anything styled in the middle is offered as {1}, {2}…
    const kids = [...src.childNodes];
    const meaningful = (n) => (n.nodeType === 3 ? /[\p{L}\p{N}]/u.test(n.data) : n.nodeType === 1 && isLite(n));
    let from = kids.findIndex(meaningful);
    let to = kids.length - [...kids].reverse().findIndex(meaningful);
    const ser = (ns) => ns.map((n) => (n.nodeType === 3 ? escText(n.data.replace(/\s+/g, ' ')) : n.nodeType === 1 ? stripW(n.outerHTML) : '')).join('');
    const middle = kids.slice(from, to);
    middle.forEach((n) => { if (n.nodeType === 1 && !isLite(n)) decor.push(stripW(n.outerHTML)); });
    const b = {
      el, at: +el.dataset.w, tag: src.tagName.toLowerCase(),
      origHTML: stripW(src.innerHTML), origText: src.textContent.replace(/\s+/g, ' ').trim(),
      decor, links, linkAttrs: linkAttrs || pageLinkClass, draft: null,
      leadHTML: ser(kids.slice(0, from)).trimStart(), tailHTML: ser(kids.slice(to)).trimEnd(),
    };
    if (!b.leadHTML.replace(/\s/g, '')) b.leadHTML = '';
    if (!b.tailHTML.replace(/\s/g, '')) b.tailHTML = '';
    // keep the gap between a kept bit and the words ("λ things", not "λthings")
    if (b.leadHTML && middle[0]?.nodeType === 3 && /^\s/.test(middle[0].data)) b.leadHTML += ' ';
    if (b.tailHTML && middle.at(-1)?.nodeType === 3 && /\s$/.test(middle.at(-1).data)) b.tailHTML = ' ' + b.tailHTML;
    b.old = toLite(middle, b);
    b.id = hash(b.origText);
    const r0 = el.getBoundingClientRect();
    b.w = r0.width; b.h = r0.height;
    blocks.push(b);
  }

  function toLite(nodes, b) {
    let out = '';
    for (const n of nodes) {
      if (n.nodeType === 3) out += n.data.replace(/\s+/g, ' ');
      else if (n.nodeType !== 1) continue;
      else if (n.tagName === 'BR') out += '\n';
      else if (n.tagName === 'A') out += `[${toLite(n.childNodes, b).trim()}](${n.getAttribute('href') || ''})`;
      else if (isLite(n)) out += LITE[n.tagName] + toLite(n.childNodes, b).trim() + LITE[n.tagName];
      else out += `{${b.decor.indexOf(stripW(n.outerHTML)) + 1}}`;
    }
    return out.replace(/ *\n */g, '\n').trim();
  }

  function fromLite(text, b) {
    let h = esc(text.trim());
    h = h.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_, t, url) => {
      const raw = url.replace(/&amp;/g, '&');
      const attrs = b.links.get(raw) ?? (b.linkAttrs + (/^https?:/.test(raw) ? ' target="_blank" rel="noopener"' : ''));
      return `<a href="${url}"${attrs}>${t}</a>`;
    });
    h = h.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/~~([^~\n]+)~~/g, '<s>$1</s>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/\{(\d+)\}/g, (m, n) => b.decor[n - 1] ?? m)
      .replace(/\n/g, '<br>\n');
    return b.leadHTML + h + b.tailHTML;
  }

  const changed = (b) => b.draft != null && !!b.draft.trim() && b.draft.trim() !== b.old;

  // ---------- drafts (kept in this browser until saved) ----------
  const store = () => {
    const d = {};
    for (const b of blocks) if (changed(b)) d[b.at] = { id: b.id, draft: b.draft };
    localStorage.setItem(KEY, JSON.stringify(d));
  };

  // ---------- ghosts ----------
  let active = null;
  let showAll = false;
  const ghosts = new Map();
  const STYLE = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontFeatureSettings', 'lineHeight', 'letterSpacing',
    'wordSpacing', 'textTransform', 'textAlign', 'textIndent', 'whiteSpace', 'color', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];

  function ghostFor(b) {
    if (ghosts.has(b)) return ghosts.get(b);
    const cs = getComputedStyle(b.el);
    const g = document.createElement('div');
    g.className = 'w-ghost';
    g.setAttribute('aria-hidden', 'true');
    for (const p of STYLE) g.style[p] = cs[p];
    g.innerHTML = b.origHTML;
    g.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    if (!changed(b)) { const r = b.el.getBoundingClientRect(); b.w = r.width; b.h = r.height; }
    const hint = document.createElement('div');
    hint.className = 'w-hint';
    document.body.append(g, hint);
    const o = { g, hint };
    ghosts.set(b, o);
    return o;
  }

  function place() {
    for (const [b, { g, hint }] of ghosts) {
      const on = showAll || b === active;
      g.style.display = hint.style.display = on ? '' : 'none';
      if (!on) continue;
      const r = b.el.getBoundingClientRect();
      g.style.left = r.left + scrollX + 'px';
      g.style.top = r.top + scrollY + 'px';
      g.style.width = b.w + 'px';
      hint.style.left = r.left + scrollX + 'px';
      hint.style.top = Math.max(r.top, r.top + Math.max(r.height, b.h)) + scrollY + 8 + 'px';
      hint.style.display = b === active && hint.textContent ? '' : 'none';
    }
  }
  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
  addEventListener('resize', schedule);
  addEventListener('scroll', schedule, { passive: true });

  // ---------- editing ----------
  function render(b) {
    b.el.classList.toggle('w-done', changed(b));
    if (b === active) return;
    b.el.innerHTML = changed(b) ? fromLite(b.draft, b) : b.origHTML;
  }

  function open(b, fromOld = false) {
    if (active && active !== b) close();
    const first = active !== b;
    active = b;
    const { hint } = ghostFor(b);
    if (fromOld) b.draft = b.old;
    if (b.draft == null) b.draft = '';
    const el = b.el;
    if (first) {
      el.style.minHeight = b.h + 'px';
      if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
      el.style.minWidth = Math.min(b.w, 40) + 'px';
    }
    el.textContent = b.draft;
    el.contentEditable = 'plaintext-only';
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.spellcheck = true;
    el.classList.add('w-edit');
    const bits = [];
    if (b.decor.length) bits.push('keep: ' + b.decor.map((d, i) => `{${i + 1}} = ${(new DOMParser().parseFromString(d, 'text/html').body.textContent.trim() || 'styled bit')}`).join('  '));
    if (b.links.size) bits.push('links: ' + [...b.links.keys()].map((u) => `[text](${u})`).join('  '));
    hint.textContent = bits.join('   ·   ');
    el.focus();
    const sel = getSelection();
    sel.selectAllChildren(el);
    sel.collapseToEnd();
    paint();
    schedule();
  }

  function close() {
    const b = active;
    if (!b) return;
    active = null;
    b.draft = b.el.innerText.replace(/\u00a0/g, " ");
    b.el.contentEditable = 'false';
    b.el.removeAttribute('contenteditable');
    b.el.classList.remove('w-edit');
    b.el.style.minHeight = b.el.style.minWidth = b.el.style.display = '';
    if (!changed(b)) b.draft = null;
    render(b);
    store();
    paint();
    schedule();
  }

  function undo(b) {
    b.draft = null;
    if (active === b) close(); else render(b);
    store();
    paint();
  }

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const [at, { id, draft }] of Object.entries(saved)) {
      const b = blocks.find((x) => x.at === +at && x.id === id) || blocks.find((x) => x.id === id && x.draft == null);
      if (b) { b.draft = draft; render(b); }
    }
  } catch { /* fresh start */ }

  let enabled = true;
  document.documentElement.classList.add('w-on');

  document.addEventListener('click', (e) => {
    if (!enabled || e.target.closest('.w-bar')) return;
    const a = e.target.closest('a');
    if (a && !e.altKey) e.preventDefault();
    if (a && e.altKey) { enabled && close(); return; }
    const el = e.target.closest('.w-blk');
    const b = el && blocks.find((x) => x.el === el);
    if (b) { if (active !== b) open(b); } else if (active) close();
  }, true);
  document.addEventListener('submit', (e) => { if (enabled) e.preventDefault(); }, true);
  document.addEventListener('dragstart', (e) => { if (enabled) e.preventDefault(); }, true);

  document.addEventListener('input', (e) => {
    if (!active || e.target !== active.el) return;
    active.draft = active.el.innerText;
    active.el.classList.toggle('w-done', changed(active));
    store();
    paint();
    schedule();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(); return; }
    if (!active) return;
    if (e.key === 'Escape') { e.preventDefault(); active.el.blur(); close(); }
    // single-line things (headings, names, nav) don't get line breaks
    if (e.key === 'Enter' && !e.shiftKey && !/^(p|li|blockquote|dd|div|figcaption|td)$/.test(active.tag)) { e.preventDefault(); }
  });

  // ---------- toolbar ----------
  function paint() {
    const n = blocks.filter(changed).length;
    const b = active;
    bar.innerHTML = `
      <span><b>✍ write mode</b></span>
      <span class="dim">${n ? `${n} rewritten` : 'click any text'}</span>
      ${b ? `<span class="sep"></span><span>you ${words(b.el.innerText)} <span class="dim">/ old ${words(b.origText)} words</span></span>
        <button data-a="old" title="put the old words in, as text, to edit instead of starting fresh">old text</button>
        <button data-a="undo" title="throw away what you wrote here">undo</button>` : ''}
      <span class="sep"></span>
      <label class="dim" title="how strong the old text shows">old <input type="range" min="0" max="70" value="${Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--w-ghost')) * 100)}" data-a="ghost"></label>
      <button data-a="all" title="show the old text behind every block you've written">${showAll ? 'hide all old' : 'show all old'}</button>
      <button data-a="off" title="turn write mode off to click links and see the page">${enabled ? 'preview' : 'write'}</button>
      <button class="go" data-a="save" ${n ? '' : 'disabled'}>save ${n || ''} to files</button>`;
  }
  bar.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  bar.addEventListener('input', (e) => {
    if (e.target.dataset.a === 'ghost') document.documentElement.style.setProperty('--w-ghost', e.target.value / 100);
  });
  bar.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'old' && active) open(active, true);
    if (a === 'undo' && active) undo(active);
    if (a === 'all') {
      showAll = !showAll;
      if (showAll) blocks.filter(changed).forEach(ghostFor);
      paint(); schedule();
    }
    if (a === 'off') {
      close();
      enabled = !enabled;
      document.documentElement.classList.toggle('w-on', enabled);
      for (const b of blocks) b.el.classList.toggle('w-blk', enabled);
      paint();
    }
    if (a === 'save') save();
  });

  async function save() {
    if (active) close();
    const todo = blocks.filter(changed);
    if (!todo.length) return toast('nothing new to save yet');
    const edits = todo.map((b) => ({ at: b.at, tag: b.tag, html: fromLite(b.draft, b) }));
    try {
      const r = await fetch('/__write/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: W.path, sha: W.sha, edits }),
      });
      const j = await r.json();
      if (!r.ok) return toast(j.error || 'save failed', true, 7000);
      localStorage.removeItem(KEY);
      toast(`saved ${j.saved} to ${j.file}`);
      setTimeout(() => location.reload(), 700);
    } catch (err) {
      toast('save failed: is write.py still running? ' + err.message, true, 7000);
    }
  }

  paint();
})();
