"""Generate BioSane's native and compatibility pages from one editorial file."""
from hashlib import sha256
from html import escape, unescape
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

from metadatos import Metadata
from multimedia import preparar_multimedia

BASE = '/BioSane/'
REPO = Path(__file__).resolve().parents[1]
CONTENT = REPO / 'content/biosane.html'
TEMPLATES = REPO / 'plantillas'

def replace_one(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Marcador faltante o repetido: {old[:100]}')
    return text.replace(old, new)

def plain(html):
    if '<' in html or not html.strip():
        raise ValueError(f'Se esperaba texto sin etiquetas: {html[:80]}')
    return unescape(html.strip())

def field(doc, key, tag='p'):
    match = re.search(fr'<{tag} id="{key}">([^<]+)</{tag}>', doc)
    if not match:
        raise ValueError(f'Falta el campo {key} en content/biosane.html')
    return plain(match[1])

def json_text(value):
    return json.dumps(value, ensure_ascii=False)

def read(path):
    return path.read_text(encoding='utf-8')

def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8')

def write_json(path, data):
    write(path, json.dumps(data, ensure_ascii=False, separators=(',', ':')))

def media_path(root, value, ext):
    if not re.fullmatch(r'biosane-media/videos/[a-zA-Z0-9_-]+\.' + ext, value):
        raise ValueError(f'Ruta de archivo no válida: {value}')
    if not (root / value).is_file():
        raise ValueError(f'No se encontró el archivo site/{value}')
    return BASE + value

def anchor(doc, key, scheme):
    match = re.search(fr'<a id="{key}" href="([^"]+)">([^<]+)</a>', doc)
    if not match:
        raise ValueError(f'Falta el enlace {key}')
    url = unescape(match[1])
    parsed = urlsplit(url)
    if parsed.scheme != scheme or (scheme == 'https' and not parsed.netloc):
        raise ValueError(f'El enlace {key} debe usar {scheme}:')
    return url, plain(match[2])

def editorial(root, doc):
    hints = [field(doc, key) for key in ('indicacion-tarjeta', 'indicacion-salida', 'indicacion-salida-larga')]
    hint = ('<p class="bio-reading-hint"><span class="bio-hint-short">' + escape(hints[1])
            + '</span><span class="bio-hint-overflow">' + escape(hints[2]) + '</span></p>')
    cards, ids = [], set()
    for attrs, inner in re.findall(r'<article\b([^>]*)>(.*?)</article>', doc, re.S):
        vals = {k: unescape(v) for k, v in re.findall(r'([\w-]+)="([^"]*)"', attrs)}
        slug = vals.get('id', '')
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug) or slug in ids or slug in ('presencial', 'online', 'index'):
            raise ValueError(f'Identificador inválido o repetido: {slug}')
        ids.add(slug)
        m = re.fullmatch(r'\s*<h2>([^<]+)</h2>\s*(.+?)\s*', inner, re.S)
        if not m:
            raise ValueError(f'Falta el título o el texto de {slug}')
        title, body = plain(m[1]), m[2]
        if re.search(r'<\s*(?:/?template|script|iframe)\b', body, re.I):
            raise ValueError(f'Etiqueta no permitida en {slug}')
        color = vals.get('data-color', '91cbb4')
        if not re.fullmatch(r'[0-9a-fA-F]{6}', color):
            raise ValueError(f'Color inválido para {slug}: {color}')
        poster = media_path(root, vals.get('data-portada', ''), '(?:jpe?g|webp|png)')
        video = media_path(root, vals.get('data-video', ''), 'mp4')
        link = vals.get('data-enlace', '')
        if link and (urlsplit(link).scheme != 'https' or not urlsplit(link).netloc):
            raise ValueError(f'El enlace de {slug} debe usar https:')
        cards.append(dict(slug=slug, title=title, body=body, cardtitle=vals.get('data-titulo-tarjeta', title),
                          poster=poster, video=video, color=color, summary=vals.get('data-resumen',''), link=link))
    if len(cards) != len(re.findall(r'<article\b', doc)) or not {'araceli','citas','plasticidad'} <= ids:
        raise ValueError('Revisa los cierres </article> y conserva las tarjetas araceli, citas y plasticidad.')
    return cards, hints[0], hint

def native_content(card, hint, heading):
    title = escape(card['title'])
    header = f'<h1 class="bio-therapy-title">{title}</h1>' if heading else ''
    return f'<template id="bio-detail-{card["slug"]}" data-title="{title}">{header}{card["body"]}{hint}</template>'

def card_tile(card, cue):
    slug = card['slug']
    return (
        f'<li id="terapia-{slug}" tabindex="-1"><a href="{BASE}work/{slug}/compatibilidad/">'
        f'<video data-card-video="{card["video"]}" poster="{card["poster"]}" muted loop playsinline '
        f'preload="none" aria-hidden="true"></video><span>{escape(card["cardtitle"])}'
        f'<small class="bio-card-hint">{escape(cue)}</small></span></a></li>'
    )

def public_contact(root, fallback, doc, cue, hero):
    app = next((root/'assets/js').glob('app.*.js'))
    js = read(app)
    uil = next((root/'assets/data').glob('uil.*.json'))
    scene = json.loads(read(uil))
    schedule = [field(doc, key) for key in ('horario','dias-semana','horas-semana','dia-sabado','horas-sabado')]
    book = plain(re.search(r'<section id="contacto">\s*<h2>([^<]+)</h2>', doc)[1])
    old_title = 'Reserva tu cita'
    words = book.upper().split(maxsplit=1)
    graphic_title = '\n'.join(words)
    scene['INPUT_Element_15_CleanRoom_text3d_text'] = graphic_title + ' ->'
    scene['INPUT_Element_20_CleanRoom_text3d_text'] = '\n'.join(schedule)
    scene['INPUT_Element_4_About_text3d_text'] = '\n\n'.join(hero[1:])

    strings = [
        (old_title, book), ('RESERVA\nTU CITA', graphic_title), ('RESERVA\nTU CITA ->', graphic_title+' ->'),
        ('Horario', schedule[0]), ('Lunes - Viernes · 09:00 am - 07:00 pm', ' · '.join(schedule[1:3])),
        ('Sábado · 09:00 am - 12:00 pm', ' · '.join(schedule[3:5])),
        ('© BioSane. Todos los derechos reservados.', field(doc,'derechos')),
        ('Sitio creado por Santiago Gallardo ·', field(doc,'credito')),
        ('Presiona para ver más', cue),
    ]
    links = [
        ('telefono', 'tel', 'tel:+523312416018','33 1241-6018'),
        ('correo', 'mailto', 'mailto:contacto@biosane.mx','contacto@biosane.mx'),
        ('correo-alterno','mailto','mailto:biosane.mx@gmail.com','biosane.mx@gmail.com'),
        ('whatsapp','https','https://wa.me/523312416018','WhatsApp de BioSane'),
        ('facebook','https','https://www.facebook.com/biosaneMx','Facebook'),
        ('linkedin','https','https://mx.linkedin.com/in/bio-sane','LinkedIn'),
        ('mapa','https','https://www.google.com/maps/search/?api=1&query=20.664368911045%2C-103.39444756508','Google Maps'),
        ('autor','https','https://webefectiva.com/','WebEfectiva'),
    ]
    contact = json.loads(read(root/'datos-biosane/contacto.json'))
    for key, scheme, old_url, old_label in links:
        url, label = anchor(doc, key, scheme)
        strings.extend([(old_url,url),(old_label,label)])
        if key=='telefono':
            strings.append(('Llamar al '+old_label, 'Llamar al '+label))
        for item in contact['links']:
            if item['url']==old_url:
                item['url']=url
    # Single-pass replacements avoid cascading when two labels exchange values.
    js_changes = {json_text(old):json_text(new) for old,new in strings if old!=new}
    if js_changes:
        js=re.sub('|'.join(map(re.escape,js_changes)), lambda m:js_changes[m[0]], js)
    # The native gallery originally capped the unfiltered list at 14.
    js=replace_one(js,'_workPages.refresh([..._workData.slice(0,14)])','_workPages.refresh([..._workData])')
    js=replace_one(js,'/BioSane/geo.json','/BioSane/region.json')
    js=replace_one(js, '/BioSane/biosane-cms/${key}-${dataVersion}.json',
                   '/BioSane/datos-biosane/${({projects:"tarjetas",contact:"contacto",metadata:"metadatos"})[key]}.json')
    write(app,js)
    write_json(uil,scene)
    write_json(root/'datos-biosane/contacto.json', contact)
    # Update only the contact section of the compatibility view, not card copy.
    prefix, section = fallback.split('<section id="contacto">',1)
    html_changes = {escape(old):escape(new) for old,new in strings if old!=new}
    if html_changes:
        section=re.sub('|'.join(map(re.escape,html_changes)),lambda m:html_changes[m[0]],section)
    return prefix + '<section id="contacto">' + section

def build(root, doc, seo):
    cards, cue, hint = editorial(root, doc)
    hero_src = re.search(r'<section id="portada">(.*?)</section>',doc,re.S)[1]
    hero = [plain(value) for value in re.findall(r'<(?:h1|h2|p)>([^<]+)</(?:h1|h2|p)>',hero_src)]
    if len(hero) != 4:
        raise ValueError('La portada necesita un título, un subtítulo y dos párrafos.')
    native, fallback, details = (read(TEMPLATES/f'{name}.html') for name in ('escena','compatibilidad','ficha'))
    for i, text in enumerate(hero):
        marker=f'<!-- BIO_PORTADA_{i} -->'
        native=replace_one(native,marker,escape(text))
        fallback=replace_one(fallback,marker,escape(text))
    native=replace_one(native,'<!-- BIO_FICHAS -->',''.join(native_content(c,hint,True) for c in cards))
    fallback=replace_one(fallback,'<!-- BIO_TARJETAS -->',''.join(card_tile(c,cue) for c in cards))
    fallback=public_contact(root,fallback,doc,cue,hero)
    write(root/'index.html',seo.render(native,'inicio'))
    write(root/'unsupported.html',seo.render(fallback,'inicio'))

    def native_route(route, fallback_url, slug='inicio', card=None):
        page=replace_one(native, 'window._UNSUPPORTED_PAGE_="unsupported.html"', f'window._UNSUPPORTED_PAGE_="{fallback_url}"')
        write(root/route/'index.html',seo.render(page,slug,card))

    for path in ('work','terapias','about','sobre-mi','contact','contacto','inicio'):
        native_route(path,BASE+'unsupported.html'+ ('#terapias' if path in ('work','terapias') else ''))
    projects_path = root/'datos-biosane/tarjetas.json'
    original = json.loads(read(TEMPLATES/'tarjetas-metadatos.json'))
    projects = []
    for priority, c in enumerate(cards):
        slug, title=c['slug'], c['title']
        native_route(f'work/{slug}',f'{BASE}work/{slug}/compatibilidad/',slug,c)
        page=details.replace('plasticidad',slug).replace('Plasticidad Cerebral',escape(title))
        page=replace_one(page,'<!-- BIO_FICHA -->',native_content(c,hint,False))
        page=replace_one(page,'<!-- BIO_PROSA -->',c['body'])
        if slug=='araceli':
            page=re.sub(r'<nav aria-label="Navegación">.*?</nav>','',page)
            page=page.replace('BioSane · Terapias','BioSane · Araceli Gamboa')
        elif slug=='citas':
            page=page.replace('BioSane · Terapias','BioSane · Consultas')
        write(root/f'work/{slug}/compatibilidad/index.html',seo.render(page,slug,c))
        projects.append(dict(original.get(slug, {}),name=c['cardtitle'],slug=slug,description=c['summary'],clientName='BioSane',
                             completionDate=original.get(slug,{}).get('completionDate','2026-01-01T12:00:00.000Z'),
                             tags='Bienestar',
                             priority=priority,uiColor=c['color'],projectURL=c['link'],
                             projectLogo=dict(url=c['poster'],width=800,height=520,therapyPhoto=True),
                             video=dict(url=c['video'],thumbnail=c['poster'])))
    write_json(projects_path,projects)
    seo.write_auxiliary(cards)
    print(f'BioSane: {len(cards)} tarjetas con sus dos versiones de lectura.')

def cache(root):
    # Hash the actual assets and refresh CMS requests for returning visitors.
    digest = sha256(CONTENT.read_bytes() + (REPO/'content/seo.json').read_bytes() + Path(__file__).read_bytes()).hexdigest()[:12]
    app = next((root/'assets/js').glob('app.*.js'))
    uil = next((root/'assets/data').glob('uil.*.json'))
    js = read(app)
    # uil is requested by the scene, not only by the preload.
    js = js.replace('?v=f4ed2126c207', f'?v={digest}')
    js = js.replace(uil.name+'?v=119', uil.name+f'?v={digest}')
    write(app,js)
    for path in root.rglob('*.html'):
        old=read(path)
        html=re.sub(fr'({re.escape(app.name)}|{re.escape(uil.name)})\?v=[\w-]+',r'\g<1>?v='+digest,old)
        html=html.replace('".js?v=121"',f'".js?v={digest}"')
        if html!=old:
            write(path,html)

if __name__=='__main__':
    try:
        root=Path(sys.argv[1])
        doc=read(CONTENT)
        seo=Metadata(root,json.loads(read(REPO/'content/seo.json')),doc,field,anchor)
        build(root,doc,seo)
        preparar_multimedia(root)
        cache(root)
    except (ValueError, OSError, AttributeError) as err:
        raise SystemExit(f'Error de contenido de BioSane: {err}') from err
