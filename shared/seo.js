/* ============================================================
   SEO — títulos y descripciones de cada página [EDITABLE]
   Fuente única usada por el navegador (Seo.jsx) y por el build,
   que genera el HTML, robots.txt y sitemap.xml.
============================================================ */
import { business } from './business.js'
import { categories, menu } from './menu.js'
import { zones } from './zones.js'
import { faqs } from './faqs.js'
import { formatPriceCOP, formatRange } from './format.js'

/* Dirección pública. Al comprar un dominio propio, define VITE_SITE_URL en Cloudflare. */
export const DEFAULT_SITE_URL = 'https://delicias-de-la-abuela.pages.dev'
export const cleanSiteUrl = (url) => (String(url || '').trim() || DEFAULT_SITE_URL).replace(/\/+$/, '')

const BRAND = business.shortName

export const pages = {
  '/': {
    title: `Comida típica y domicilios en Lorica | ${BRAND}`,
    description:
      'Restaurante en Santa Cruz de Lorica, Córdoba: mote de queso, mojarra frita, bandeja paisa y picadas. Mira la carta con precios, pide a domicilio o reserva mesa.',
  },
  '/qr': {
    title: `Carta con código QR en la mesa | ${BRAND}, Lorica`,
    description: `Genera e imprime el código QR de cada mesa para ver la carta y pedir desde el celular en ${business.name}, Santa Cruz de Lorica.`,
  },
  '/aviso-legal': {
    title: `Aviso legal | ${BRAND}, restaurante en Lorica`,
    description: `Titular del sitio, condiciones de uso y datos de contacto de ${business.name}, en Santa Cruz de Lorica, Córdoba.`,
  },
  '/privacidad': {
    title: `Política de privacidad | ${BRAND}, restaurante en Lorica`,
    description: `Cómo ${business.name} usa y protege los datos de tus pedidos y reservas según la Ley 1581 de 2012.`,
  },
  '/cookies': {
    title: `Política de cookies | ${BRAND}, restaurante en Lorica`,
    description: `Qué cookies usa la web de ${business.name} y cómo cambiar tus preferencias.`,
  },
}

/* Páginas internas: nunca deben salir en Google ni enviar datos a Analytics. */
const privatePages = {
  '/admin': { title: `Panel de administración | ${BRAND}` },
  '/pos': { title: BRAND },
  '/pedido': { title: `Estado de tu pedido | ${BRAND}` },
}

const normalize = (pathname) => String(pathname || '/').replace(/\/+$/, '') || '/'

export function isPrivatePath(pathname) {
  const path = normalize(pathname)
  return Object.keys(privatePages).some((p) => path === p || path.startsWith(`${p}/`))
}

export function getPageSeo(pathname, siteUrl) {
  const path = normalize(pathname)
  const base = cleanSiteUrl(siteUrl)
  if (isPrivatePath(path)) {
    return { ...privatePages[`/${path.split('/')[1]}`], description: pages['/'].description, canonical: null, noindex: true }
  }
  const known = pages[path] ? path : '/'
  return { ...pages[known], canonical: known === '/' ? `${base}/` : `${base}${known}`, noindex: false }
}

/* ---------- Generación de HTML (solo en el build) ---------- */

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const dishCategories = categories.filter((c) => c.id !== 'all')
const isRealMapsUrl = (url) => /^https:\/\/\S+/.test(url || '') && !/^https?:\/\/(www\.)?maps\.google\.com\/?$/i.test(url)

export function buildStructuredData(siteUrl) {
  const base = cleanSiteUrl(siteUrl)
  const closes = (h) => (h === '24:00' ? '23:59' : h)
  const hours = (dayOfWeek, h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek, opens: h.open, closes: closes(h.close) })

  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${base}/#restaurante`,
    name: business.name,
    alternateName: business.shortName,
    description: pages['/'].description,
    url: `${base}/`,
    image: [`${base}/og-whatsapp.jpg`, `${base}/images/sections/restaurante-local.jpg`],
    logo: `${base}/logo.png`,
    telephone: `+${business.whatsapp}`,
    priceRange: '$$',
    currenciesAccepted: 'COP',
    paymentAccepted: business.paymentMethods.join(', '),
    servesCuisine: ['Colombiana', 'Costeña', 'Comida típica', 'Comida casera'],
    acceptsReservations: true,
    address: {
      '@type': 'PostalAddress',
      addressLocality: business.city,
      addressRegion: business.department,
      postalCode: business.postalCode,
      addressCountry: 'CO',
    },
    areaServed: { '@type': 'City', name: business.city },
    ...(isRealMapsUrl(business.googleMaps) ? { hasMap: business.googleMaps } : {}),
    openingHoursSpecification: [
      hours(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], business.hours.weekdays),
      hours(['Saturday', 'Sunday'], business.hours.weekend),
    ],
    hasMenu: {
      '@type': 'Menu',
      name: `Carta de ${business.shortName}`,
      url: `${base}/#menu`,
      hasMenuSection: dishCategories.map((c) => ({
        '@type': 'MenuSection',
        name: c.label,
        hasMenuItem: menu
          .filter((m) => m.category === c.id)
          .map((m) => ({
            '@type': 'MenuItem',
            name: m.name,
            description: m.description,
            offers: { '@type': 'Offer', price: m.price, priceCurrency: 'COP' },
          })),
      })),
    },
  }
}

export function renderHead(pathname, { siteUrl, googleVerification } = {}) {
  const base = cleanSiteUrl(siteUrl)
  const seo = getPageSeo(pathname, base)
  const title = esc(seo.title)
  const description = esc(seo.description)
  const image = `${base}/og-whatsapp.jpg?v=3`
  const isHome = normalize(pathname) === '/'

  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${seo.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}" />`,
    seo.canonical && `<link rel="canonical" href="${esc(seo.canonical)}" />`,
    googleVerification && `<meta name="google-site-verification" content="${esc(googleVerification)}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="es_CO" />',
    `<meta property="og:site_name" content="${esc(business.name)}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${esc(seo.canonical || `${base}/`)}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:secure_url" content="${image}" />`,
    '<meta property="og:image:type" content="image/jpeg" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(business.name)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    isHome && `<script type="application/ld+json">${JSON.stringify(buildStructuredData(base)).replace(/</g, '\\u003c')}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ')
}

/* Contenido real de la portada en HTML: lo leen los buscadores y se ve mientras carga React. */
export function renderHomeBody() {
  const links = Object.keys(pages).filter((p) => p !== '/').map((p) => `<li><a href="${p}">${esc(pages[p].title.split(' | ')[0])}</a></li>`)
  const sections = dishCategories.map((c) => {
    const dishes = menu
      .filter((m) => m.category === c.id)
      .map((m) => `<li><strong>${esc(m.name)}</strong> (${esc(formatPriceCOP(m.price))}): ${esc(m.description)}</li>`)
    return `<h3>${esc(c.label)}</h3><ul>${dishes.join('')}</ul>`
  })

  return `<div style="max-width:720px;margin:0 auto;padding:0 20px;color:#F6F2EA;font-family:sans-serif;line-height:1.6">
<div style="min-height:100vh;padding-top:96px;box-sizing:border-box">
<h1 style="font:600 34px/1.2 Georgia,serif">${esc(hero.title.join(' '))}</h1>
<p>${esc(hero.intro)}</p>
<p><a href="${business.phoneLink}">Llamar al ${esc(business.phone)}</a> · <a href="${business.whatsappLink}">Pedir por WhatsApp</a></p>
</div>
<h2>${esc(headings.menu)}</h2>${sections.join('')}
<h2>${esc(headings.zones)}</h2><ul>${zones.map((z) => `<li>${esc(z.name)}: ${esc(formatPriceCOP(z.fee))}, ${esc(z.etaMinutes)}. ${esc(z.neighborhoods)}</li>`).join('')}</ul>
<h2>Horario y ubicación</h2><p>${esc(business.address)}. Lunes a viernes: ${esc(formatRange(business.hours.weekdays))}. Sábados y domingos: ${esc(formatRange(business.hours.weekend))}.</p>
<h2>${esc(headings.faqs)}</h2>${faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}
<ul>${links.join('')}</ul>
</div>`
}

/* Textos visibles de la portada con las búsquedas que queremos captar [EDITABLE]. */
export const hero = {
  title: ['Comida típica en Lorica,', 'con sabor de la abuela.'],
  intro:
    'Restaurante familiar en Santa Cruz de Lorica: mote de queso, mojarra frita, bandeja paisa y picadas. Ven al restaurante o pide a domicilio.',
}

export const headings = {
  featured: 'Platos destacados',
  delivery: 'Domicilios en Lorica, en línea o por WhatsApp',
  menu: 'Carta de comida típica y precios',
  zones: 'Tarifas de domicilio en Lorica',
  share: 'Picadas y platos para compartir en Lorica',
  faqs: 'Preguntas frecuentes',
}

export function buildRobots(siteUrl) {
  return `# Ningún buscador está bloqueado. Solo se excluye la API (salvo la carta).
# /admin, /pos y /pedido se pueden rastrear para que Google lea su etiqueta "noindex".
User-agent: *
Allow: /
Allow: /api/menu
Disallow: /api/

Sitemap: ${cleanSiteUrl(siteUrl)}/sitemap.xml
`
}

export function buildSitemap(siteUrl) {
  const urls = Object.keys(pages).map((p) => `  <url><loc>${esc(getPageSeo(p, siteUrl).canonical)}</loc></url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

const HEAD_RE = /<!--seo:head-->[\s\S]*?<!--\/seo:head-->/
const BODY_RE = /<!--seo:body-->[\s\S]*?<!--\/seo:body-->/

export function renderPage(template, pathname, options = {}) {
  const body = normalize(pathname) === '/' ? renderHomeBody() : ''
  return template
    .replace(HEAD_RE, () => `<!--seo:head-->\n    ${renderHead(pathname, options)}\n    <!--/seo:head-->`)
    .replace(BODY_RE, () => `<!--seo:body-->${body}<!--/seo:body-->`)
}

/* Páginas que se publican como archivo HTML propio. */
export const prerenderPaths = [...Object.keys(pages).filter((p) => p !== '/'), '/admin', '/pos']
