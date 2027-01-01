/* Preguntas frecuentes [EDITABLE]. Las usan la página de inicio y el HTML que leen los buscadores. */
import { business } from './business.js'
import { zones } from './zones.js'
import { formatRange, formatPriceCOP } from './format.js'

const weekdays = formatRange(business.hours.weekdays)
const weekend = formatRange(business.hours.weekend)

export const faqs = [
  {
    q: '¿Dónde comer comida típica en Lorica?',
    a: `En ${business.name} preparamos mote de queso, mojarra frita con patacón, sancocho de gallina, bandeja paisa y picadas para compartir. Estamos en ${business.address}.`,
  },
  {
    q: '¿Cuáles son sus horarios de atención?',
    a: `Lunes a viernes: ${weekdays}. Sábados y domingos: ${weekend}.`,
  },
  {
    q: '¿Cómo hago un pedido a domicilio en Lorica o pago en línea?',
    a: 'Agrega tus platos al carrito, elige tu zona de entrega en Lorica y paga en línea con Wompi (Tarjeta, PSE, Nequi) o envía el pedido listo por WhatsApp.',
  },
  {
    q: '¿Cuánto cuesta el domicilio según mi barrio?',
    a: zones.map((z) => `${z.name} (${z.postalCode}): ${formatPriceCOP(z.fee)}`).join(' · ') + '.',
  },
  {
    q: '¿Cómo funciona la carta con código QR en las mesas?',
    a: 'Escanea el QR de tu mesa, abre la carta digital y envía tu pedido sin esperar al mesero.',
  },
  {
    q: '¿Qué métodos de pago aceptan?',
    a: `Aceptamos ${business.paymentMethods.join(', ')} y pagos en línea con Wompi (Tarjeta, PSE, Nequi).`,
  },
  {
    q: '¿Puedo reservar mesa con el asistente de IA?',
    a: 'Sí. Abre el botón "Asistente IA" abajo a la derecha e indica fecha, hora, personas y tu nombre para confirmar tu mesa.',
  },
]
