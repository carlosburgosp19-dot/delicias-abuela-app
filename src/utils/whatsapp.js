export function formatPriceCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function buildWhatsAppMessage({ order }) {
  const { business, customer, items, subtotal, delivery, total, payment, notes, orderId } = order

  let text = `*Nuevo pedido${orderId ? ` #${orderId}` : ''} - ${business.name}*\n`
  text += `Modalidad: ${customer.mode}\n`
  text += `Cliente: ${customer.name}\n`

  if (customer.mode === 'Domicilio') {
    if (customer.zoneName) text += `Zona: ${customer.zoneName}\n`
    if (customer.address) text += `Dirección/Barrio: ${customer.address}\n`
  }
  if (customer.mode === 'En mesa' && customer.table) {
    text += `Mesa: ${customer.table}\n`
  }

  text += `Método de pago: ${payment}\n`
  if (notes) {
    text += `Observaciones: ${notes}\n`
  }

  text += `\n*Platos:*\n`
  items.forEach((i) => {
    text += `- ${i.name} x${i.qty} — ${formatPriceCOP(i.price * i.qty)}\n`
  })

  text += `\nSubtotal: ${formatPriceCOP(subtotal)}\n`
  if (delivery > 0) {
    text += `Domicilio: ${formatPriceCOP(delivery)}\n`
  }
  text += `*TOTAL: ${formatPriceCOP(total)} COP*\n`

  return encodeURIComponent(text)
}
