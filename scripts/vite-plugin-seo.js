import fs from 'node:fs'
import path from 'node:path'
import { buildRobots, buildSitemap, prerenderPaths, renderPage } from '../shared/seo.js'

/** Inserta título, metadatos y contenido en el HTML y genera una página por ruta, robots.txt y sitemap.xml. */
export default function seoPlugin({ siteUrl, googleVerification }) {
  const options = { siteUrl, googleVerification }
  return {
    name: 'delicias-seo',
    transformIndexHtml: (html) => renderPage(html, '/', options),
    writeBundle({ dir }) {
      const write = (name, content) => fs.writeFileSync(path.join(dir, name), content, 'utf8')
      const template = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
      prerenderPaths.forEach((p) => write(`${p.slice(1)}.html`, renderPage(template, p, options)))
      write('robots.txt', buildRobots(siteUrl))
      write('sitemap.xml', buildSitemap(siteUrl))
    },
  }
}
