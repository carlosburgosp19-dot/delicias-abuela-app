import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { business } from '../../shared/business.js'
import { menu } from '../../shared/menu.js'
import { buildRobots, buildSitemap, getPageSeo, isPrivatePath, pages, renderPage } from '../../shared/seo.js'

const SITE = 'https://ejemplo.test'
const template = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8')

test('SEO: cada página tiene título único con el nombre del negocio y Lorica', () => {
  const titles = Object.values(pages).map((p) => p.title)
  assert.equal(new Set(titles).size, titles.length)
  titles.forEach((t) => {
    assert.ok(t.includes(business.shortName) && t.includes('Lorica'), t)
  })
})

test('SEO: la portada lleva un solo h1, toda la carta y datos estructurados válidos', () => {
  const html = renderPage(template, '/', { siteUrl: SITE, googleVerification: 'abc123' })
  assert.equal(html.match(/<h1/g).length, 1)
  assert.equal(html.match(/<title>/g).length, 1)
  assert.ok(html.includes('content="abc123"'))
  menu.forEach((m) => assert.ok(html.includes(`<strong>${m.name}</strong>`), m.name))
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])
  assert.equal(data.url, `${SITE}/`)
  assert.equal(data.hasMenu.hasMenuSection.flatMap((s) => s.hasMenuItem).length, menu.length)
})

test('SEO: robots.txt no bloquea páginas y el sitemap usa el mismo dominio que los canonical', () => {
  const robots = buildRobots(SITE)
  assert.deepEqual(robots.match(/^Disallow:.*$/gm), ['Disallow: /api/'])
  assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`))
  const locs = [...buildSitemap(SITE).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
  assert.deepEqual(locs, Object.keys(pages).map((p) => getPageSeo(p, SITE).canonical))
})

test('SEO: admin, POS y pedidos quedan fuera de Google', () => {
  for (const p of ['/admin', '/pos', '/pos/x', '/pedido/ORD-1']) {
    assert.ok(isPrivatePath(p))
    const html = renderPage(template, p, { siteUrl: SITE })
    assert.match(html, /name="robots" content="noindex, nofollow"/)
    assert.ok(!html.includes('rel="canonical"') && !html.includes('<h1'))
  }
  assert.equal(isPrivatePath('/postres'), false)
})
