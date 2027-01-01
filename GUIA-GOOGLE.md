# Aparecer en Google: pasos con la cuenta del restaurante

El código ya está listo. Estos pasos se hacen con una cuenta de Google **del restaurante** (no la personal de quien hizo la web), para que la dueña conserve el acceso.

Las variables se ponen en **Cloudflare Pages → tu proyecto → Settings → Variables and Secrets**. Se leen al compilar, así que después de cambiarlas hay que **volver a desplegar**.

## 1. Google Analytics

1. En [analytics.google.com](https://analytics.google.com) crea una propiedad (zona horaria Colombia, moneda COP) y un flujo de datos **Web** con la dirección de la página.
2. Copia el ID de medición (`G-XXXXXXXXXX`) y guárdalo en `VITE_GA_MEASUREMENT_ID`.
3. En el flujo de datos, abre **Medición optimizada → Páginas vistas → configuración avanzada** y **desmarca** "Cambios en la página según los eventos del historial del navegador". La web ya envía cada página vista; si queda marcado, se cuentan dos veces.
4. Vuelve a desplegar, entra a la web, acepta las cookies y mira el informe **Tiempo real**.

Solo se cuentan los visitantes que aceptan las cookies, así que la cifra será menor que las visitas reales.

## 2. Perfil de Empresa de Google (antes Google My Business)

1. Busca el restaurante en Google Maps. Si ya aparece, pulsa **Reclamar esta empresa**; si no, créalo en [google.com/business](https://www.google.com/business/).
2. Usa los mismos datos que la web: **Delicias De la Abuela Restaurante**, 321 4264440, lunes a viernes 10:00 a. m. – 11:30 p. m., sábados y domingos 10:00 a. m. – 12:00 a. m.
3. Añade dirección exacta, categoría, carta y fotos propias.
4. En **Sitio web** pon `https://delicias-de-la-abuela.pages.dev/?utm_source=google`, para reconocer esas visitas.
5. Completa la verificación que pida Google.
6. Copia el enlace **Compartir** de la ficha en `googleMaps`, dentro de `shared/business.js`. El botón "Cómo llegar" abrirá la ficha exacta.

## 3. Search Console

1. En [search.google.com/search-console](https://search.google.com/search-console) añade una propiedad de tipo **Prefijo de la URL** con `https://delicias-de-la-abuela.pages.dev/`.
2. Elige **Etiqueta HTML**, copia solo el valor de `content="..."` y guárdalo en `VITE_GOOGLE_SITE_VERIFICATION`. Despliega y pulsa **Verificar**.
3. En **Sitemaps** envía `sitemap.xml`.
4. En **Inspección de URLs** pega la dirección de inicio y pulsa **Solicitar indexación**.

Pasadas unas semanas, **Rendimiento** muestra con qué búsquedas aparece la web. Con esos datos se ajustan los textos.

## Dónde se cambian los textos

| Qué | Archivo |
|---|---|
| Títulos, descripciones, frase principal y encabezados | `shared/seo.js` |
| Preguntas frecuentes | `shared/faqs.js` |
| Teléfono, horarios, dirección, enlace de Maps | `shared/business.js` |
| Platos y precios | `shared/menu.js` |

`robots.txt` y `sitemap.xml` se generan solos en cada build.

## Si compran un dominio propio

Conéctalo en Cloudflare, pon `VITE_SITE_URL=https://el-dominio.co`, vuelve a desplegar y repite el paso 3 con la nueva dirección.
