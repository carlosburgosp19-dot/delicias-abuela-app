import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getPageSeo } from '@shared/seo.js'
import { syncGoogleAnalytics } from '@/utils/analytics'

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/** Mantiene título, descripción, canonical y robots al día en cada cambio de página. */
export default function Seo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const seo = getPageSeo(pathname, import.meta.env.VITE_SITE_URL)
    document.title = seo.title
    setMeta('name', 'description', seo.description)
    setMeta('name', 'robots', seo.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')
    for (const [attr, prefix] of [['property', 'og'], ['name', 'twitter']]) {
      setMeta(attr, `${prefix}:title`, seo.title)
      setMeta(attr, `${prefix}:description`, seo.description)
    }

    let link = document.head.querySelector('link[rel="canonical"]')
    if (!seo.canonical) {
      link?.remove()
    } else {
      if (!link) {
        link = document.createElement('link')
        link.rel = 'canonical'
        document.head.appendChild(link)
      }
      link.href = seo.canonical
      setMeta('property', 'og:url', seo.canonical)
    }

    syncGoogleAnalytics(pathname)
  }, [pathname])

  return null
}
