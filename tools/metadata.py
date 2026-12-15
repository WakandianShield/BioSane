"""Publish metadata, local facts and the sitemap without adding visible content."""
from html import escape
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from xml.etree.ElementTree import Element, SubElement, tostring
import json
import re

def script_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<','\\u003c')

class Metadata:
    def __init__(self, root, config, doc, field, anchor):
        self.root = Path(root)
        self.site = config['sitio']
        self.location = config['ubicacion']
        self.pages = config['paginas']
        self.base = self.site['url_publica'].rstrip('/')+'/'
        parsed = urlsplit(self.base)
        if parsed.scheme != 'https' or not parsed.netloc or parsed.query or parsed.fragment:
            raise ValueError('url_publica debe ser una URL HTTPS sin consulta ni fragmento')
        self.social = self.asset('imagen_social')
        logo = self.asset('logo')
        self.brand = self.site['nombre']
        phone,_ = anchor(doc,'telefono','tel')
        email,_ = anchor(doc,'correo','mailto')
        wa,_ = anchor(doc,'whatsapp','https')
        fb,_ = anchor(doc,'facebook','https')
        linkedin,_ = anchor(doc,'linkedin','https')
        maps,_ = anchor(doc,'mapa','https')
        self.phone = phone.removeprefix('tel:')
        self.email = email.removeprefix('mailto:')
        self.links = [fb,linkedin]
        self.wa = wa
        self.maps = maps
        self.org = {'@type':'LocalBusiness','@id':self.base+'#biosane','name':self.brand,'url':self.base,
                    'description':self.site['descripcion'],'image':self.social,
                    'logo':logo,'telephone':self.phone,'email':self.email,
                    'address':{'@type':'PostalAddress','addressLocality':self.location['ciudad'],
                               'addressRegion':self.location['estado'],'addressCountry':self.location['pais']},
                    'hasMap':maps,'sameAs':self.links,
                    'contactPoint':{'@type':'ContactPoint','contactType':'Citas','telephone':self.phone,
                                    'url':wa,'availableLanguage':'es'}}
        self.person = {'@type':'Person','@id':self.base+'#araceli','name':self.location['persona'],
                       'worksFor':{'@id':self.org['@id']},'url':self.url('araceli')}
        days={'lunes':1,'martes':2,'miércoles':3,'jueves':4,'viernes':5,'sábado':6,'domingo':7}
        en=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
        specs=[]
        for dkey,hkey in [('dias-semana','horas-semana'),('dia-sabado','horas-sabado')]:
            parts=[p.strip() for p in field(doc,dkey).lower().split('-')]
            if len(parts)>2 or not all(p in days for p in parts):
                continue
            times=re.fullmatch(r'(\d{1,2}):(\d{2})\s*(am|pm)\s*[-–]\s*(\d{1,2}):(\d{2})\s*(am|pm)',field(doc,hkey).lower())
            if not times:
                continue
            def hour(h,m,period):
                h,m=int(h),int(m)
                if not 1<=h<=12 or not 0<=m<=59:
                    raise ValueError('Formato de horario no válido para SEO.')
                return f'{h%12+(12 if period=="pm" else 0):02}:{m:02}'
            start,end=days[parts[0]]-1, days[parts[-1]]
            specs.append({'@type':'OpeningHoursSpecification',
                          'dayOfWeek':['https://schema.org/'+d for d in en[start:end]],
                          'opens':hour(*times.groups()[:3]),'closes':hour(*times.groups()[3:])})
        if specs:
            self.org['openingHoursSpecification']=specs

    def asset(self, key):
        path=self.site[key]
        rel=Path(path)
        if rel.is_absolute() or '..' in rel.parts or not (self.root/rel).is_file():
            raise ValueError(f'Recurso ausente en SEO: {path}')
        return urljoin(self.base,path)

    def url(self, slug):
        return self.base if slug=='inicio' else f'{self.base}work/{slug}/'

    def indexable(self, slug):
        return self.site['permitir_indexacion'] and (slug=='inicio' or self.pages.get(slug,{}).get('indexar',False))

    def render(self, html, slug, card=None):
        override=self.pages.get(slug,{})
        title=override.get('titulo') or (f'{card["title"]} · {self.brand}' if card else self.site['titulo'])
        description=override.get('descripcion') or ((card or {}).get('summary') or self.site['descripcion'])
        canonical=self.url(slug)
        robots='index,follow,max-image-preview:large' if self.indexable(slug) else 'noindex,follow'
        tags=[f'<title>{escape(title)}</title>',
              f'<link rel="canonical" href="{escape(canonical)}">']
        metas=[
            ('name','description',description),('name','robots',robots),
            ('property','og:type','website'),('property','og:site_name',self.brand),
            ('property','og:locale',self.site['idioma'].replace('-','_')),
            ('property','og:url',canonical),('property','og:title',title),
            ('property','og:description',description),('property','og:image',self.social),
            ('property','og:image:alt',self.site['imagen_social_alt']),
            ('name','twitter:card','summary_large_image'),('name','twitter:title',title),
            ('name','twitter:description',description),('name','twitter:image',self.social),
            ('name','twitter:image:alt',self.site['imagen_social_alt']),
        ]
        tags += [f'<meta {attr}="{key}" content="{escape(value)}">' for attr,key,value in metas]
        if self.indexable(slug):
            website={'@type':'WebSite','@id':self.base+'#website','name':self.brand,
                     'url':self.base,'inLanguage':self.site['idioma'],'publisher':{'@id':self.org['@id']}}
            page={'@type':'AboutPage' if slug=='araceli' else 'WebPage','@id':canonical+'#pagina',
                  'url':canonical,'name':title,'description':description,'inLanguage':self.site['idioma'],
                  'isPartOf':{'@id':website['@id']}}
            if slug=='araceli':
                page['mainEntity']={'@id':self.person['@id']}
            elif slug=='citas':
                page['mainEntity']={'@type':'Service','name':'Citas presenciales y en línea',
                                    'serviceType':'Consulta presencial y en línea',
                                    'provider':{'@id':self.org['@id']},'url':canonical}
            else:
                page['about']={'@id':self.org['@id']}
            data={'@context':'https://schema.org','@graph':[website,self.org,self.person,page]}
            tags += ['<script type="application/ld+json">'+script_json(data)+'</script>']
        if html.count('<!-- BIO_META -->')!=1:
            raise ValueError('La plantilla necesita exactamente un marcador BIO_META.')
        return html.replace('<!-- BIO_META -->','\n'.join(tags))

    def write_auxiliary(self, cards):
        # Keep link-only redirects for historical URLs without source copies.
        for old in ('presencial','online'):
            for sub in ('','compatibilidad/'):
                dest=self.root/f'work/{old}/{sub}index.html'
                dest.parent.mkdir(parents=True,exist_ok=True)
                target=escape(self.url('citas')+sub)
                canonical=escape(self.url('citas'))
                dest.write_text(f'<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>Citas · {escape(self.brand)}</title><link rel="canonical" href="{canonical}"><meta http-equiv="refresh" content="0;url={target}"></head><body><a href="{target}">Citas</a></body></html>\n',encoding='utf-8')
        sitemap=Element('urlset',xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
        for slug in ('inicio',*(c['slug'] for c in cards)):
            if self.indexable(slug):
                SubElement(SubElement(sitemap,'url'),'loc').text=self.url(slug)
        (self.root/'sitemap.xml').write_bytes(tostring(sitemap,encoding='utf-8',xml_declaration=True))
        # Allow crawling so search engines can see the noindex meta when preview mode is selected.
        (self.root/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {self.base}sitemap.xml\n',encoding='utf-8')
        image={'url':self.social,'filename':Path(self.social).name,'mimeType':'image/webp'}
        metadata={'title':self.site['titulo'],'description':self.site['descripcion'],
                  'ogImage':image,'twitterImage':image}
        (self.root/'biosane-cms/metadata-dev.json').write_text(json.dumps(metadata,ensure_ascii=False),encoding='utf-8')
