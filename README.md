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

Los archivos de `templates/` son el diseño; los de `site/`, los recursos y el motor visual. No tienes que tocar JavaScript para editar contenido ni agregar tarjetas. GitHub Pages sirve el resultado: cualquier navegador puede inspeccionar los archivos que recibe. No guardes claves ni datos privados aquí.

Este despliegue no modifica `biosane.mx` ni la vista previa de ChatGPT Sites.

## Créditos

Adaptación web por Santiago Gallardo · WebEfectiva. Los recursos de terceros conservan sus derechos y condiciones. Los créditos de video están en `site/biosane-media/videos/creditos.json` y la licencia de Comfortaa en `site/assets/fonts/Comfortaa-OFL.txt`.
