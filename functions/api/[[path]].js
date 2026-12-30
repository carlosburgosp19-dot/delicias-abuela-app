// Cloudflare Pages Function: reenvía /api/* al backend seguro en Railway
export async function onRequest(context) {
  const { request, env } = context
  const backend = String(env.BACKEND_URL || 'https://web-production-cd97f0cd.up.railway.app').replace(/\/$/, '')
  const incomingUrl = new URL(request.url)
  const targetUrl = `${backend}${incomingUrl.pathname}${incomingUrl.search}`

  const headers = new Headers(request.headers)
  headers.delete('host')
  headers.set('x-forwarded-host', incomingUrl.host)
  headers.set('x-forwarded-proto', incomingUrl.protocol.replace(':', ''))

  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body
  }

  const upstream = await fetch(targetUrl, init)
  const respHeaders = new Headers(upstream.headers)

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: respHeaders,
  })
}
