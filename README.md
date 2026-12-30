# Delicias De la Abuela Restaurante

Plataforma web completa en React 19 + Vite + Express (Node.js) con todo lo cubierto en los 4 videos de referencia:

1. **Agente IA (WhatsApp + Web):** OpenRouter (Claude/GPT/Gemini), memoria de conversación, conocimiento real del negocio, reservas vía Cal.com v2 (o agenda local) y webhook de Meta WhatsApp Cloud API (`/api/whatsapp/webhook`).
2. **Estructura web completa:** SEO + JSON-LD + `robots.txt` + `sitemap.xml`, carta viva con disponibilidad, ilustraciones vectoriales ligeras (< 5 KB), pasarela Wompi (Tarjeta, PSE, Nequi + modo demo), envíos por zonas/códigos postales de Lorica y analítica de embudo en `/admin`.
3. **ITV Legal y Privacidad:** `/aviso-legal`, `/privacidad` (Ley 1581 de 2012), `/cookies` y banner con **bloqueo real previo al consentimiento**.
4. **Seguridad:** autenticación `/admin` en servidor (`HttpOnly` JWT + `scrypt`), anti-IDOR en `/pedido/:id`, cálculo de precios/envíos exclusivamente en servidor, cero secretos en código, rate limiting anti-fuerza bruta y guardrails anti-prompt-injection.

## Comandos

```bash
npm install
npm run dev:server   # Backend API en http://localhost:3001
npm run dev          # Frontend Vite en http://localhost:5173
npm test             # Suite de seguridad y pruebas del agente IA
npm run lint         # Oxlint
npm run build        # Build de producción
npm start            # Servidor unificado (API + dist/)
```

Ver [GUIA-DESPLIEGUE.md](./GUIA-DESPLIEGUE.md) para despliegue 24/7 en VPS con Docker, Meta WhatsApp, OpenRouter, Cal.com y Wompi.
