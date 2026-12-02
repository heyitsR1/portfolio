#!/usr/bin/env python3
"""Build the lab pages from ../index.html so they always match the live home page.
   python3 lab/make.py   (re-run after editing index.html)"""
import re, pathlib
here = pathlib.Path(__file__).parent
src = (here.parent / 'index.html').read_text()

# lab pages live one folder down
src = re.sub(r'(href|src|action|data-peek)="(?!https?:|#|mailto:|/)', r'\1="../', src)

TAG = '<div class="hero-nepali rise">r1 <span>/ ascent</span></div>'
WORD = '<div class="hero-nepali rise">r1 <span>/ <span class="word" aria-label="ascent"></span><span class="arrow">↑</span></span></div>'
GREEK = ('<div class="hero-nepali rise">r1 <span>/ <abbr lang="el" title="anabasis: the going up">ἀνάβασις</abbr>'
         '<span class="gloss">anabasis · the going up · आरोहण</span></span></div>')

V = {
  '01-tag':      dict(title='the tag',  tag=WORD,  css=['01-tag'], js=['01-tag']),
  '02-embers':   dict(title='embers',   css=['02-embers'], js=['02-embers'], nofly=True),
  '03-dawn':     dict(title='dawn',     css=['03-dawn'], js=['03-dawn']),
  '04-altitude': dict(title='altitude', css=['04-altitude'], js=['04-altitude']),
  '05-halo':     dict(title='halo',     tag=GREEK, css=['05-halo'], js=['05-halo']),
  '06-tide':     dict(title='tide',     css=['06-tide'], js=['06-tide']),
  '07-all':      dict(title='all',      tag=WORD, css=['01-tag', '02-embers', '03-dawn', '04-altitude', '07-all'],
                      js=['01-tag', '02-embers', '03-dawn', '04-altitude'], nofly=True),
}

for name, v in V.items():
    h = src
    assert TAG in h, 'hero tag changed in index.html; update make.py'
    if 'tag' in v: h = h.replace(TAG, v['tag'])
    h = h.replace('<title>r1 · Aarohan</title>', f'<title>lab · {v["title"]} · r1</title>\n  <meta name="robots" content="noindex">')
    links = ''.join(f'\n  <link rel="stylesheet" href="v/{c}.css">' for c in v['css'])
    h = h.replace('<link rel="icon"', links.strip() + '\n  <link rel="icon"', 1)
    if v.get('nofly'): h = h.replace('  <script src="../js/fireflies.js"></script>\n', '')
    scripts = '  <script src="lab.js"></script>\n' + ''.join(f'  <script src="v/{j}.js"></script>\n' for j in v['js'])
    h = h.replace('  <script src="../js/script.js"></script>', scripts + '  <script src="../js/script.js"></script>')
    # lab.js has to exist before any variant script, and before fireflies (which it doesn't need)
    (here / f'{name}.html').write_text(h)
    print('wrote', name)
