# BioSane

Sitio web de BioSane para consultar los abordajes, modalidades de cita, horarios y datos de contacto de Araceli Gamboa.

**Sitio:** https://wakandianshield.github.io/BioSane/

HTML, CSS, JavaScript y una vista interactiva 3D con WebGL y GLSL. Si WebGL no está disponible, se abre la vista de compatibilidad.

## Editar el contenido

Abre [`content/biosane.html`](content/biosane.html) y pulsa el lápiz de GitHub. Ahí están la portada, el horario, el contacto, las indicaciones y el contenido de cada subpágina. Edita el texto entre las etiquetas y guarda el cambio en `main`. GitHub Pages regenera las dos versiones del sitio automáticamente.

### Añadir una tarjeta

1. Copia un bloque `<article>…</article>` completo debajo de la tarjeta que quieras.
2. Pon un `id` distinto, en minúsculas y con guiones, por ejemplo `nueva-tarjeta`. Cambia el encabezado `<h2>` y los párrafos `<p>`. Si quieres que el nombre corto de la tarjeta sea distinto al título de la subpágina, usa `data-titulo-tarjeta`.
3. Indica el video `.mp4` y su imagen de portada en `data-video` y `data-portada`. Puedes reutilizar los que están en `site/biosane-media/videos/` o subir tus propios archivos a esa carpeta. En los atributos no incluyas el prefijo `site/`.
4. Guarda en `main`. Se generan la tarjeta, `/work/nueva-tarjeta/` y su versión de compatibilidad. El orden de los bloques es el orden de la galería.

## Editar SEO y metadatos

Abre [`content/seo.json`](content/seo.json) para cambiar el título, la descripción, la imagen para compartir, la URL pública o la información local de BioSane. En `paginas` puedes personalizar el título y la descripción de una subpágina por su `id`. Si no hay ajuste, se usan el título y el resumen de su tarjeta. El horario, teléfono, correo, Maps y redes se leen directamente de `content/biosane.html` para no repetirlos.

`permitir_indexacion` controla si el sitio puede aparecer en buscadores. `indexar` activa la inclusión de cada ficha en el mapa del sitio. Se generan las etiquetas para compartir, URLs canónicas, el sitemap y los datos de negocio y citas en JSON-LD. El horario, las coordenadas del enlace de Maps, los dos correos, el teléfono, WhatsApp y las modalidades de cita se toman del contenido publicado. La configuración no garantiza la indexación o la aparición en respuestas de IA.

## Estructura

| Carpeta | Qué contiene |
| --- | --- |
| `content/` | Textos, tarjetas y metadatos editables. |
| `plantillas/` | Plantillas HTML y entrada JavaScript común. |
| `site/` | Archivos estáticos en español, multimedia y motor 3D. `datos-biosane/` contiene los datos que consume el motor; el generador produce los JSON al publicar. |
| `generador/` | Generador de la publicación. |

GitHub ejecuta `python3 generador/generar.py site` en una copia limpia de los archivos antes de publicar. Las páginas generadas no se guardan dos veces en el repositorio. El navegador puede inspeccionar los archivos que recibe: no guardes claves ni datos privados aquí.

Este despliegue no modifica `biosane.mx` ni la vista previa de ChatGPT Sites.

## Icono de la pestaña

El icono y el acceso directo de Apple usan el logotipo de BioSane. Puedes cambiar sus rutas desde `content/seo.json`.

## Créditos

Adaptación web por Santiago Gallardo · WebEfectiva. Los recursos de terceros conservan sus derechos y condiciones. Los créditos de video están en `site/biosane-media/videos/creditos.json` y la licencia de Comfortaa en `site/assets/fonts/Comfortaa-OFL.txt`.
