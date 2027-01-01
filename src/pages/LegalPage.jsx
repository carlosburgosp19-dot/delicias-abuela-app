import { Link } from 'react-router-dom'
import { ArrowLeft, Scale, Shield, Cookie } from 'lucide-react'
import { business } from '@/data/business'
import { useCookieConsent } from '@/context/CookieConsentContext'

const CONTENT = {
  aviso: {
    title: 'Aviso Legal',
    Icon: Scale,
    sections: [
      {
        heading: '1. Titular del sitio web',
        body: `${business.legal.legalName} · NIT: ${business.legal.nit}. Establecimiento gastronómico ubicado en ${business.address}. Correo de contacto: ${business.legal.contactEmail}. Teléfono/WhatsApp: ${business.phone}.`,
      },
      {
        heading: '2. Objeto y condiciones de uso',
        body: 'Este sitio web ofrece la carta digital, consulta de zonas y tarifas de domicilio en Santa Cruz de Lorica, reservas de mesa y pedidos en línea o por WhatsApp. Los precios mostrados están en pesos colombianos (COP) y siempre son recalculados y validados por el servidor al momento de confirmar un pedido.',
      },
      {
        heading: '3. Propiedad intelectual',
        body: 'Los textos, logotipos, ilustraciones y diseño de este sitio pertenecen a Delicias De la Abuela Restaurante o cuentan con licencia de uso. Consulta public/images/CREDITS.md para el detalle de recursos gráficos.',
      },
      {
        heading: '4. Marco normativo aplicable',
        body: `Este sitio se rige por la legislación de la ${business.legal.jurisdiction}.`,
      },
    ],
  },
  privacidad: {
    title: 'Política de Privacidad y Protección de Datos',
    Icon: Shield,
    sections: [
      {
        heading: '1. Responsable del tratamiento',
        body: `${business.legal.legalName}, con domicilio en ${business.address}. Correo para solicitudes de Habeas Data: ${business.legal.privacyEmail}.`,
      },
      {
        heading: '2. Qué datos recolectamos y para qué',
        body: 'Únicamente recolectamos los datos que nos suministras voluntariamente al realizar un pedido o reserva: nombre, dirección/barrio, número de mesa o teléfono. Se usan exclusivamente para preparar, entregar y confirmar tu pedido o reserva. No vendemos ni cedemos datos a terceros.',
      },
      {
        heading: '3. Seguridad de tu información',
        body: 'Cada pedido cuenta con un enlace y token privado para que solo tú (o el administrador autenticado) puedas consultarlo. Las contraseñas administrativas y llaves de integración nunca se almacenan en el código público.',
      },
      {
        heading: '4. Derechos del titular (Ley 1581 de 2012)',
        body: `Puedes conocer, actualizar, rectificar o solicitar la eliminación de tus datos personales escribiendo a ${business.legal.privacyEmail} o al WhatsApp ${business.phone}.`,
      },
    ],
  },
  cookies: {
    title: 'Política de Cookies',
    Icon: Cookie,
    sections: [
      {
        heading: '1. ¿Qué son las cookies?',
        body: 'Son pequeños datos almacenados en tu navegador que permiten recordar tu carrito de compras, tus preferencias de privacidad y, solo si lo autorizas, métricas agregadas de navegación.',
      },
      {
        heading: '2. Bloqueo previo real',
        body: 'En cumplimiento de buenas prácticas de privacidad, las cookies y eventos de analítica permanecen completamente bloqueados hasta que pulses "Aceptar" en el banner o actives la casilla correspondiente en Configurar cookies.',
      },
      {
        heading: '3. Tipos de cookies que usamos',
        body: '• Técnicas / esenciales (siempre activas): carrito de compras, sesión de chat local y tu elección de consentimiento.\n• Analítica opcional (requiere consentimiento): conteo anónimo de visitas y embudo de conversión (inicio → carta → carrito → pedido). Si está activado, también Google Analytics 4, un servicio de Google que recibe datos de tu visita. No se usa en el panel interno ni en la página de tu pedido.',
      },
    ],
  },
}

export default function LegalPage({ type = 'aviso' }) {
  const { openSettings } = useCookieConsent()
  const doc = CONTENT[type] || CONTENT.aviso
  const { Icon } = doc

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
      <Link to="/" className="inline-flex items-center gap-2 text-xs font-body text-amber hover:underline">
        <ArrowLeft size={14} /> Volver al inicio
      </Link>

      <div className="flex items-center gap-3 border-b border-white/10 pb-5">
        <span className="w-10 h-10 rounded-xl bg-amber/15 text-amber flex items-center justify-center shrink-0">
          <Icon size={20} />
        </span>
        <div>
          <h1 className="font-display font-bold text-cream text-2xl sm:text-3xl">{doc.title}</h1>
          <p className="text-[11px] text-stone mt-1">Última actualización: {business.legal.lastUpdated}</p>
        </div>
      </div>

      <div className="space-y-6">
        {doc.sections.map((s) => (
          <section key={s.heading} className="bg-surface border border-white/10 rounded-2xl p-5 space-y-2">
            <h2 className="font-display font-semibold text-cream text-base">{s.heading}</h2>
            <p className="text-stone text-sm leading-relaxed whitespace-pre-line">{s.body}</p>
          </section>
        ))}
      </div>

      {type === 'cookies' && (
        <button
          type="button"
          onClick={openSettings}
          className="inline-flex items-center gap-2 bg-amber text-inkText font-body font-bold text-xs px-5 py-3 rounded-lg hover:bg-amberHover transition-colors"
        >
          <Cookie size={15} /> Cambiar mis preferencias de cookies
        </button>
      )}
    </div>
  )
}
