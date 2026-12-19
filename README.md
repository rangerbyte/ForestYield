# Informe de aprovechamiento

Aplicación web para rellenar el informe del agente medioambiental / forestal sobre las peticiones de aprovechamiento maderable o leñoso en montes no gestionados por la Junta de Castilla y León. No es una aplicación oficial.

**Versión:** v.2.0.0  
**Creado por** Agente Medioambiental JCYL EAM0248

## Uso

1. Abre el PDF de la petición de informe: elígelo, arrástralo o cópialo y pégalo (Ctrl+V o ⌘V; en el móvil o la tablet, mantén pulsado el recuadro de pegar).
2. Rellena los datos dasocráticos, el tratamiento de restos, los condicionantes, la opción I, II o III, las observaciones y la fecha.
3. Si marcas que hay una propuesta de señalamiento diferente a lo solicitado, rellena el estadillo: se añade al final del mismo PDF.
4. Firma con el dedo en el móvil (o con el ratón), o añade una imagen de tu firma.
5. Descarga o comparte el PDF. Es el documento original con tus datos escritos encima, y su nombre lleva el número de expediente.

Los informes empezados se guardan en el propio navegador y se pueden retomar desde la pantalla de inicio. Los PDF, los datos y la firma no se envían a ningún servidor.

Para probarla sin datos reales hay una petición anonimizada en [`ejemplo/peticion_ejemplo.pdf`](ejemplo/peticion_ejemplo.pdf).

## Publicar en GitHub Pages

1. Sube el contenido de esta carpeta a la raíz de un repositorio.
2. En *Settings → Pages*, elige *Deploy from a branch*, rama `main`, carpeta `/ (root)`.
3. Abre la dirección que indique GitHub. En el móvil se puede añadir a la pantalla de inicio y funciona sin conexión.

Toda la aplicación va dentro de `index.html`, así que también funciona abriendo ese archivo con doble clic. `sw.js`, el manifiesto y los iconos sirven para instalarla en el móvil y usarla sin conexión.

No subas peticiones ni informes al repositorio: contienen datos personales.

## Librerías

- [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174 (Apache 2.0)
- [pdf-lib](https://pdf-lib.js.org/) (MIT)
