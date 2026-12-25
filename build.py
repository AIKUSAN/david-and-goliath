"""Writes index.html from page.html, scenes.json and passage.txt, and checks that every line of scripture is word for word."""
import html, json, pathlib, re, sys
here = pathlib.Path(__file__).parent
verses = {}
for l in (here / 'passage.txt').read_text(encoding='utf-8').splitlines():
    if l.strip(): ref, t = l.split(' ', 1); verses[ref] = t
# (id, heading, clip, side, picture in words, [(verse ref, words with "|" before a part that lights up later, extra attributes)])
SCENES = json.loads((here / 'scenes.json').read_text(encoding='utf-8'))
def check(ref, words):
    refs = [ref] if '–' not in ref else [f"{ref.split(':')[0]}:{v}" for v in range(int(ref.split(':')[1].split('–')[0]), int(ref.split('–')[1]) + 1)]
    body = ' '.join(verses[r] for r in refs); pos = 0
    for part in filter(None, re.split(r'\s*…\s*', words.replace('|', ''))):
        m = re.compile(r'(?<!\w)' + re.escape(part.strip()) + r'(?!\w)').search(body, pos)      # whole words only
        if not m: sys.exit(f'NOT WORD FOR WORD {ref}: {part}')
        pos = m.end()
    return refs
esc = html.escape; shown = {}; n = 0
page = (here / 'page.html').read_text(encoding='utf-8')
check('17:49', re.search(r'role="progressbar"[^>]*>([^<]+)<', page)[1])      # the splash quotes it
out = ['''
    <section class="scene" id="cover" data-clip="cover" data-side="left" aria-label="Opening">
      <figure><img src="stills/cover.jpg" width="1920" height="1080" alt="Goliath, a giant in bronze armour and a red cloak, looks down at David, who stands with his back to us and swings a sling."></figure>
      <div class="words">
        <div class="beat open"><h1>David and <b>Goliath</b></h1><p class="sub">Eight moving pictures, told in the words of the first book of Samuel.</p>
          <p class="start"><a class="begin" href="#brook" data-sound>Begin with sound</a><a class="begin plain" href="#brook">Begin<span> without sound</span></a></p></div>
      </div>
    </section>''']
for k, s in enumerate(SCENES):
    beats = ''
    for ref, words, attr in s['beats']:
        for r in check(ref, words): shown.setdefault(r, s['id'])
        n += 1; parts = words.split('|'); body = esc(words, False) if len(parts) == 1 else ''.join(f'<span>{esc(p, False)}</span>' for p in parts)
        beats += f'\n        <blockquote class="beat"{" " + attr if attr else ""}><p>{body}</p><cite>1 Samuel {ref}</cite></blockquote>'
    out.append(f'''
    <section class="scene" id="{s['id']}" data-clip="{s['clip']}" data-side="{s['side']}"{' data-end="0"' if k == len(SCENES) - 1 else ''} aria-label="{esc(s['title'])}">
      <figure><img src="stills/{s['clip']}.jpg" width="1600" height="900" alt="{esc(s['alt'])}" loading="lazy"></figure>
      <div class="words">
        <h2>{esc(s['title'])}</h2>{beats}
      </div>
    </section>''')
route = ''.join(f'<li><a href="#{s["id"]}">{esc(s["title"])}</a></li>' for s in SCENES)
# the reading page: (painting, heading, first verse, last verse, the scene that shows it, the painting in words)
PARTS = [
    ('valley', 'The valley', '17:1', '17:11', '', 'Goliath stands in the dust in a bronze helmet, scale armour and shin guards, a tall spear in his hand and a dark red cloak behind him.'),
    ('son', 'The youngest son', '17:12', '17:31', '', 'Dry grass, olive trees and a stony stream below bare hills, with sunbeams breaking through dark clouds.'),
    ('king', 'Before the king', '17:32', '17:39', '', 'David close up, a young man with brown curls, looking down.'),
    ('brook', 'The brook', '17:40', '17:41', 'brook', 'David kneels by the brook with smooth stones in both hands.'),
    ('champion', 'The champion', '17:42', '17:47', 'champion', 'Goliath towers over the path. David, seen from behind, whirls his sling.'),
    ('stone', 'The stone', '17:48', '17:50', 'stone', 'The stone flies towards Goliath’s head under a stormy sky.'),
    ('sword', 'The sword', '17:51', '17:53', 'sword', 'David lifts a great sword into the sunbeams while the army cheers on the hill behind him.'),
    ('tent', 'The tent', '17:54', '17:58', 'tent', 'By lamplight David lays the great sword on bronze scale armour in his tent, with the sun going down outside.'),
    ('robe', 'The robe', '18:1', '18:5', 'robe', 'Jonathan lays his red robe around David’s shoulders.'),
    ('song', 'The song', '18:6', '18:9', 'song', 'David walks down a stone road in the red robe between women with tambourines.'),
]
order = list(verses); text = ''; seen = []
for pic, title, a, z, scene, alt in PARTS:
    refs = order[order.index(a):order.index(z) + 1]; seen += refs
    watch = f'<figcaption><a href="#{scene}" aria-label="Watch this scene: {esc(title)}">Watch this scene</a></figcaption>' if scene else ''
    body = ''.join(f'\n        <p><b>{r.split(":")[1]}</b>{esc(verses[r], False)}</p>' for r in refs)
    text += f'''
  <article class="part" id="read-{pic}">
    <figure><div><img src="plates/{pic}.jpg" width="880" height="1100" alt="{esc(alt)}" loading="lazy"></div>{watch}</figure>
    <div class="text">
      <h3>{esc(title)}</h3><p class="ref">1 Samuel {a}–{z.split(":")[1]}</p>{body}
    </div>
  </article>'''
if seen != order: sys.exit('the parts of the passage do not cover every verse once, in order')
# the band of eight pictures after the story: (scene, painting, where its subject stands, in percent from the left)
BAND = [('brook', 'brook', 40), ('champion', 'champion', 14), ('stone', 'stone', 54), ('fall', 'fall', 40), ('sword', 'sword', 66), ('tent', 'tent', 56), ('robe', 'robe', 52), ('song', 'song', 46)]
if [b[0] for b in BAND] != [s['id'] for s in SCENES]: sys.exit('the band of pictures does not match the scenes')
frieze = ''.join(f'<a href="#{s["id"]}"><img src="plates/{b[1]}.jpg" width="880" height="1100" alt="" loading="lazy" style="object-position:{b[2]}% 30%"><span>{esc(s["title"])}</span></a>' for s, b in zip(SCENES, BAND))
parts = ''.join(f'<a href="#read-{p[0]}">{esc(p[1])}</a>' for p in PARTS)
sizes = ', '.join(f"'{p.stem}': {p.stat().st_size}" for p in sorted((here / 'clips').glob('*.mp4')))      # the loading meter needs them
c = here / 'clips.js'; c.write_text(re.sub(r'bytes: \{[^}]*\}', lambda m: f'bytes: {{ {sizes} }}', c.read_text(encoding='utf-8')), encoding='utf-8')
for a, b in (('<!--scenes-->', ''.join(out)), ('<!--route-->', route), ('<!--parts-->', parts), ('<!--frieze-->', frieze), ('<!--text-->', text)): page = page.replace(a, b)
(here / 'index.html').write_text(page, encoding='utf-8'); print(n, 'lines of scripture, all word for word;', len(verses), 'verses in the full text;', len(page), 'characters')
