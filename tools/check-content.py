"""Verify the deployed sections and the editorial path for adding a card."""
from html import escape
from pathlib import Path
import json
import re
import runpy
import sys

m = runpy.run_path(str(Path(__file__).with_name('build-content.py')))
root = Path(sys.argv[1])
doc=m['read'](m['CONTENT'])
cards, cue, hint=m['editorial'](root,doc)
home=(root/'index.html').read_text()
fallback=(root/'unsupported.html').read_text()
projects=json.loads((root/'biosane-cms/projects-dev.json').read_text())
assert re.findall(r'id="bio-detail-([^"]+)"',home)==[c['slug'] for c in cards]
assert re.findall(r'id="terapia-([a-z0-9-]+)" tabindex',fallback)==[c['slug'] for c in cards]
for card, project in zip(cards,projects,strict=True):
    slug=card['slug']
    native=(root/f'work/{slug}/index.html').read_text()
    detail=(root/f'work/{slug}/compatibilidad/index.html').read_text()
    assert m['native_content'](card,hint,True) in native
    assert m['native_content'](card,hint,False) in detail
    assert '<noscript><div class="prose">'+card['body'] in detail
    assert f'<title>{escape(card["title"])} · BioSane</title>' in detail
    assert project['slug']==slug
    assert project['name']==card['cardtitle']
    assert project['video']==dict(url=card['video'],thumbnail=card['poster'])
    assert m['card_tile'](card,cue) in fallback
assert 'makeCardPool' in (root/'biosane-card-video.js').read_text()
print(f'Contenido y multimedia verificados en las {len(cards)} tarjetas y sus dos rutas.')
