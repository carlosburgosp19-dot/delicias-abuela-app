# Guía de Despliegue 24/7 y App Móvil (PWA) — Delicias De la Abuela Restaurante

Tu laptop **no es un servidor** (Video 1, Paso 8). Aquí tienes las 3 formas listas para publicar el servidor 24/7 y cómo instalar la app en Android e iPhone.

---

## Opción A — Railway (recomendado, usa `railway.json` + `Dockerfile`)

1. Sube este repositorio a GitHub.
2. En [Railway](https://railway.com/) pulsa **New Project → Deploy from GitHub repo** y selecciona este repo.
3. En **Variables**, copia las variables de `.env.example` (mínimo `NODE_ENV=production`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `APP_URL`, `ALLOW_DEMO_PAYMENTS=false`).
4. Opcional: monta un **Volume** en `/app/server/data` para conservar pedidos, reservas y analítica entre reinicios.
5. Railway detectará `railway.json`, compilará el frontend + backend y verificará `/api/health`.

---

## Opción B — Render (1 clic con `render.yaml`)

1. Sube este repositorio a GitHub.
2. En [Render](https://render.com/) pulsa **New → Blueprint** y elige este repo.
3. Render leerá `render.yaml`, generará `JWT_SECRET` automáticamente y te pedirá `ADMIN_PASSWORD` y `APP_URL` (más tus llaves opcionales de OpenRouter, Meta WhatsApp, Cal.com y Wompi).
4. El candado `ALLOW_DEMO_PAYMENTS=false` impide pagos simulados hasta que la dueña entregue las llaves reales de Wompi.

---

## Opción C — VPS con Docker (24/7)

```bash
git clone <tu-repo>
cd delicias-abuela
cp .env.example .env
nano .env   # completa tus variables
docker compose up -d --build
```

Coloca un proxy inverso (Caddy o Nginx) con HTTPS apuntando a `http://127.0.0.1:3001`. Los datos se persisten en `./server/data/`.

---

## App móvil instalable (Android e iPhone — PWA)

Una vez publicada en una URL con **HTTPS**, los clientes pueden instalar **Delicias De la Abuela Restaurante** como app en su pantalla de inicio sin pasar por Play Store ni App Store:

- **Android (Chrome / Edge):** pulsa el botón **Instalar app** que aparece en la barra superior o en el menú (o el menú `⋮ → Instalar aplicación`). Incluye icono adaptativo (`icon-maskable-512.png`), pantalla completa (`standalone`), accesos directos a **Ver Carta** y **QR de Mesa**, y caché offline de la carta.
- **iPhone / iPad (Safari):** pulsa **Instalar app** para ver la guía rápida o toca **Compartir → Añadir a pantalla de inicio**.

*(Nota: los archivos sensibles como `/api/admin`, `/api/auth`, `/api/orders`, `/api/chat` y `/api/payments` nunca se almacenan en caché offline.)*

---

## Conectar integraciones cuando la dueña las apruebe

1. **Wompi (pagos reales):** registra `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` y `WOMPI_ENV=production`. Configura el webhook en Wompi hacia `https://tu-dominio.com/api/payments/wompi-webhook`.
2. **Meta WhatsApp Cloud API:** configura `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`. URL de webhook: `https://tu-dominio.com/api/whatsapp/webhook` (suscribir campo `messages`).
3. **OpenRouter (IA):** agrega `OPENROUTER_API_KEY`.
4. **Cal.com (reservas):** agrega `CALCOM_API_KEY` y `CALCOM_EVENT_TYPE_ID`.
5. **Google Business & Search Console:** verifica la ficha en `google.com/business`, envía `https://tu-dominio.com/sitemap.xml` y comprueba `site:tu-dominio.com`.
