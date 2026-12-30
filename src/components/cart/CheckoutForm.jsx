import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Mail, MapPin, Clock, User, CreditCard, Bike, Store, Utensils,
  CheckCircle2, ShieldCheck, MessageCircle, ExternalLink, Loader2,
} from 'lucide-react'
import { useCartContext } from '@/context/CartContext'
import { useBusinessHours } from '@/hooks/useBusinessHours'
import { business as biz } from '@/data/business'
import { zones as defaultZones } from '@/data/zones'
import { formatPriceCOP, buildWhatsAppMessage } from '@/utils/whatsapp'
import { trackEvent } from '@/utils/analytics'

const MODES = [
  { id: 'Domicilio', Icon: Bike },
  { id: 'Recoger en el local', Icon: Store },
  { id: 'En mesa', Icon: Utensils },
]

const fieldMotion = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: 'auto' },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.25 },
}

const DEFAULT_PAYMENT_CAPS = { wompiLive: false, wompiDemoAllowed: true, onlineEnabled: true }

export default function CheckoutForm({ paymentCaps = DEFAULT_PAYMENT_CAPS }) {
  const [searchParams] = useSearchParams()
  const { items, total, clear, setSheetOpen } = useCartContext()
  const { isOpen: restaurantIsOpen } = useBusinessHours(biz.hours)
  const mesaParam = searchParams.get('mesa')
  const [mode, setMode] = useState(mesaParam ? 'En mesa' : 'Domicilio')
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [zoneId, setZoneId] = useState(defaultZones[0]?.id || 'centro')
  const [table, setTable] = useState(mesaParam || '')
  const [paymentFlow, setPaymentFlow] = useState('wompi')
  const effectiveFlow = paymentCaps.onlineEnabled ? paymentFlow : 'whatsapp'
  const isDemoWompi = paymentCaps.wompiDemoAllowed && !paymentCaps.wompiLive
  const [paymentMethod, setPaymentMethod] = useState(
    Array.isArray(biz?.paymentMethods) && biz.paymentMethods.length > 0
      ? biz.paymentMethods[0]
      : 'Efectivo'
  )
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [demoWompi, setDemoWompi] = useState(null) // { order, accessToken, selectedMethod }
  const [receipt, setReceipt] = useState(null) // { order, accessToken, flow }

  const selectedZone = defaultZones.find((z) => z.id === zoneId) || defaultZones[0]
  const delivery = mode === 'Domicilio' ? (selectedZone?.fee ?? biz.deliveryCost) : 0
  const subtotal = total
  const grandTotal = subtotal + delivery

  const validate = () => {
    const next = {}
    if (!name.trim()) next.name = 'Ingresa tu nombre'
    if (mode === 'Domicilio' && !address.trim()) next.address = 'Ingresa tu dirección o barrio'
    if (mode === 'En mesa' && !table.trim()) next.table = 'Ingresa el número de mesa'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submitOrder = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setSubmitting(true)
    setErrors({})

    const payload = {
      mode,
      paymentFlow: effectiveFlow,
      paymentMethod: effectiveFlow === 'wompi' ? 'Wompi (En línea)' : paymentMethod,
      customer: {
        name: name.trim(),
        address: address.trim(),
        zoneId: mode === 'Domicilio' ? zoneId : undefined,
        table: table.trim(),
      },
      items: items.map((i) => ({ id: i.id, qty: i.qty })),
      notes: notes.trim(),
    }

    try {
      const resp = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await resp.json()

      if (!resp.ok) {
        setErrors({ server: data?.error || 'No se pudo procesar el pedido.' })
        setSubmitting(false)
        return
      }

      if (effectiveFlow === 'wompi') {
        if (data.payment && !data.payment.demoMode) {
          // Real Wompi checkout redirect
          const form = document.createElement('form')
          form.method = 'GET'
          form.action = 'https://checkout.wompi.co/p/'
          const fields = {
            'public-key': data.payment.publicKey,
            currency: data.payment.currency,
            'amount-in-cents': String(data.payment.amountInCents),
            reference: data.payment.reference,
            'signature:integrity': data.payment.signature,
            'redirect-url': data.payment.redirectUrl,
          }
          Object.entries(fields).forEach(([k, v]) => {
            const input = document.createElement('input')
            input.type = 'hidden'
            input.name = k
            input.value = v
            form.appendChild(input)
          })
          document.body.appendChild(form)
          form.submit()
          return
        }
        // Demo Wompi interactive checkout modal (no live keys configured)
        setDemoWompi({
          order: data.order,
          accessToken: data.accessToken,
          selectedMethod: 'Tarjeta',
        })
      } else {
        // WhatsApp order (still verified and recorded in server!)
        trackEvent('whatsapp_order', { total: data.order.total })
        const text = buildWhatsAppMessage({
          order: {
            orderId: data.order.id,
            business: biz,
            customer: {
              mode,
              name: data.order.customer.name,
              address: data.order.customer.address,
              zoneName: data.order.customer.zone?.name,
              table: data.order.customer.table,
            },
            items: data.order.items.map((i) => ({ name: i.name, price: i.unitPrice, qty: i.qty })),
            subtotal: data.order.subtotal,
            delivery: data.order.delivery,
            total: data.order.total,
            payment: paymentMethod,
            notes: data.order.notes,
          },
        })
        const link = document.createElement('a')
        link.href = `${biz.whatsappLink}?text=${text}`
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)

        setReceipt({ order: data.order, accessToken: data.accessToken, flow: 'whatsapp' })
      }
    } catch {
      if (effectiveFlow === 'whatsapp') {
        // Graceful fallback if API is offline: still allow WhatsApp order
        const text = buildWhatsAppMessage({
          order: {
            business: biz,
            customer: { mode, name: name.trim(), address: address.trim(), zoneName: selectedZone?.name, table: table.trim() },
            items,
            subtotal,
            delivery,
            total: grandTotal,
            payment: paymentMethod,
            notes: notes.trim(),
          },
        })
        const link = document.createElement('a')
        link.href = `${biz.whatsappLink}?text=${text}`
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        setReceipt({ order: null, accessToken: null, flow: 'whatsapp' })
      } else {
        setErrors({ server: 'El servidor de pagos no está disponible ahora. Intenta pedir por WhatsApp.' })
      }
    } finally {
      setSubmitting(false)
    }
  }

  const confirmDemoWompiPayment = async () => {
    if (!demoWompi) return
    setSubmitting(true)
    setErrors({})
    try {
      const resp = await fetch(`/api/orders/${demoWompi.order.id}/pay-demo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Order-Token': demoWompi.accessToken,
        },
        body: JSON.stringify({ method: demoWompi.selectedMethod }),
      })
      const data = await resp.json()
      if (!resp.ok) {
        setErrors({ server: data?.error || 'No se pudo confirmar el pago demo.' })
      } else {
        trackEvent('purchase', { total: data.order.total, method: demoWompi.selectedMethod })
        setReceipt({ order: data.order, accessToken: demoWompi.accessToken, flow: 'wompi' })
        setDemoWompi(null)
      }
    } catch {
      setErrors({ server: 'Error de conexión al confirmar el pago.' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleTableChange = (e) => {
    setTable(e.target.value.replace(/\D/g, '').slice(0, 3))
  }

  if (receipt) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-5 space-y-3"
      >
        <div className="flex justify-center text-emerald">
          <CheckCircle2 size={46} strokeWidth={1.6} />
        </div>
        <h3 className="font-display font-bold text-cream text-lg">
          {receipt.flow === 'wompi' ? '¡Pago confirmado (Demo Wompi)!' : '¡Pedido listo en WhatsApp!'}
        </h3>
        {receipt.order && (
          <div className="text-xs text-stone bg-ink border border-white/10 rounded-xl p-3 text-left space-y-1">
            <p><strong className="text-cream">Pedido:</strong> {receipt.order.id}</p>
            <p><strong className="text-cream">Total verificado en servidor:</strong> {formatPriceCOP(receipt.order.total)}</p>
            {receipt.order.paymentReference && (
              <p><strong className="text-cream">Referencia:</strong> {receipt.order.paymentReference}</p>
            )}
          </div>
        )}
        <div className="flex flex-col gap-2 pt-1">
          {receipt.order && receipt.accessToken && (
            <Link
              to={`/pedido/${receipt.order.id}?token=${encodeURIComponent(receipt.accessToken)}`}
              onClick={() => { clear(); setSheetOpen(false) }}
              className="btn-emerald text-xs"
            >
              Ver recibo y estado del pedido <ExternalLink size={14} />
            </Link>
          )}
          <button
            type="button"
            onClick={() => { clear(); setSheetOpen(false) }}
            className="btn-ghost text-xs"
          >
            Vaciar carrito y cerrar
          </button>
        </div>
      </motion.div>
    )
  }

  if (demoWompi) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-4 rounded-xl bg-ink border border-amber/30 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-amber font-bold">Wompi · Modo simulación</p>
            <h3 className="font-display font-bold text-cream text-base">Pedido {demoWompi.order.id}</h3>
          </div>
          <span className="font-body font-bold text-amber text-base">
            {formatPriceCOP(demoWompi.order.total)}
          </span>
        </div>
        <p className="text-[11px] text-stone leading-relaxed">
          Total recalculado por el servidor (subtotal {formatPriceCOP(demoWompi.order.subtotal)}
          {demoWompi.order.delivery > 0 ? ` + envío ${formatPriceCOP(demoWompi.order.delivery)}` : ''}).
          Elige cómo simular el pago:
        </p>
        <div className="grid grid-cols-3 gap-2">
          {['Tarjeta', 'PSE', 'Nequi'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDemoWompi((prev) => ({ ...prev, selectedMethod: m }))}
              className={`py-2.5 rounded-lg text-xs font-bold border transition-colors ${
                demoWompi.selectedMethod === m
                  ? 'bg-amber text-inkText border-amber'
                  : 'border-white/20 text-stone hover:text-cream'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        {errors.server && <p className="text-xs text-amber">{errors.server}</p>}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={confirmDemoWompiPayment}
            className="btn-emerald text-xs"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={15} />}
            Confirmar pago con {demoWompi.selectedMethod}
          </button>
          <button
            type="button"
            onClick={() => setDemoWompi(null)}
            className="btn-ghost text-xs py-2"
          >
            Volver atrás
          </button>
        </div>
      </motion.div>
    )
  }

  return (
    <form onSubmit={submitOrder} className="space-y-4" noValidate>
      {!restaurantIsOpen && (
        <div className="p-2.5 rounded-lg bg-amber/10 border border-amber/20 text-amber text-[11px] text-center">
          El restaurante está cerrado ahora mismo. Puedes dejar tu pedido programado o escribir por WhatsApp.
        </div>
      )}
      {errors.server && (
        <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-400/30 text-red-200 text-xs text-center">
          {errors.server}
        </div>
      )}

      <div className="flex items-center justify-between mb-1">
        <h3 className="font-display font-bold text-cream text-sm">Modalidad de pedido</h3>
        <Clock size={14} className="text-stone/50" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {MODES.map(({ id, Icon }) => (
          <motion.button
            key={id}
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={() => { setMode(id); if (id !== 'En mesa') setTable(''); setErrors({}) }}
            className={`relative flex flex-col items-center gap-1 px-2 py-2.5 rounded-lg text-[11px] font-body border leading-tight transition-colors ${
              mode === id
                ? 'text-inkText border-amber font-bold'
                : 'border-white/20 text-stone hover:border-stone hover:text-cream'
            }`}
            aria-pressed={mode === id}
          >
            {mode === id && (
              <motion.span
                layoutId="checkout-mode-pill"
                className="absolute inset-0 rounded-lg bg-amber z-0"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              />
            )}
            <span className="relative z-10 flex flex-col items-center gap-1">
              <Icon size={14} strokeWidth={2} />
              {id}
            </span>
          </motion.button>
        ))}
      </div>

      <AnimatePresence initial={false} mode="popLayout">
        {mode === 'Domicilio' && (
          <motion.div key="delivery-fields" {...fieldMotion} className="space-y-3 overflow-hidden">
            <div className="space-y-1.5">
              <label htmlFor="checkout-zone" className="flex items-center gap-1.5 text-[11px] font-body text-stone uppercase tracking-wider">
                <MapPin size={13} strokeWidth={2} /> Zona / Código postal (Lorica)
              </label>
              <select
                id="checkout-zone"
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                className="input-field"
              >
                {defaultZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} ({z.postalCode}) — {formatPriceCOP(z.fee)} · {z.etaMinutes}
                  </option>
                ))}
              </select>
              {selectedZone && (
                <p className="text-[10px] text-stone/70">Barrios: {selectedZone.neighborhoods}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="checkout-address" className="flex items-center gap-1.5 text-[11px] font-body text-stone uppercase tracking-wider">
                <MapPin size={13} strokeWidth={2} /> Dirección exacta
              </label>
              <input
                id="checkout-address"
                type="text"
                autoComplete="street-address"
                placeholder="Ej. Carrera 5 # 10-20, casa blanca"
                value={address}
                onChange={(e) => setAddress(e.target.value.slice(0, 100))}
                className={`input-field ${errors.address ? 'border-amber ring-1 ring-amber' : ''}`}
                maxLength={100}
                aria-invalid={Boolean(errors.address)}
              />
              {errors.address && <p className="text-[10px] text-amber">{errors.address}</p>}
            </div>
          </motion.div>
        )}

        {mode === 'En mesa' && (
          <motion.div key="table" {...fieldMotion} className="space-y-1.5 overflow-hidden">
            <label htmlFor="checkout-table" className="flex items-center gap-1.5 text-[11px] font-body text-stone uppercase tracking-wider">
              <Utensils size={13} strokeWidth={2} /> Número de mesa
            </label>
            <input
              id="checkout-table"
              type="text"
              inputMode="numeric"
              placeholder="Ej. 5"
              value={table}
              onChange={handleTableChange}
              className={`input-field ${errors.table ? 'border-amber ring-1 ring-amber' : ''}`}
              maxLength={3}
              aria-invalid={Boolean(errors.table)}
            />
            {errors.table && <p className="text-[10px] text-amber">{errors.table}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-1.5">
        <label htmlFor="checkout-name" className="flex items-center gap-1.5 text-[11px] font-body text-stone uppercase tracking-wider">
          <User size={13} strokeWidth={2} /> Nombre
        </label>
        <input
          id="checkout-name"
          type="text"
          autoComplete="name"
          placeholder="Tu nombre"
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 50))}
          className={`input-field ${errors.name ? 'border-amber ring-1 ring-amber' : ''}`}
          maxLength={50}
          aria-invalid={Boolean(errors.name)}
        />
        {errors.name && <p className="text-[10px] text-amber">{errors.name}</p>}
      </div>

      <div className="space-y-2">
        <span className="flex items-center gap-1.5 text-[11px] font-body text-stone uppercase tracking-wider">
          <CreditCard size={13} strokeWidth={2} /> Cómo deseas pagar
        </span>
        {paymentCaps.onlineEnabled ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentFlow('wompi')}
                className={`px-3 py-2.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  effectiveFlow === 'wompi'
                    ? 'bg-amber text-inkText border-amber'
                    : 'border-white/20 text-stone hover:text-cream'
                }`}
              >
                {isDemoWompi ? 'En línea · Wompi (Demo)' : 'En línea · Wompi'}
              </button>
              <button
                type="button"
                onClick={() => setPaymentFlow('whatsapp')}
                className={`px-3 py-2.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  effectiveFlow === 'whatsapp'
                    ? 'bg-emerald text-white border-emerald'
                    : 'border-white/20 text-stone hover:text-cream'
                }`}
              >
                Por WhatsApp
              </button>
            </div>
            {isDemoWompi && effectiveFlow === 'wompi' && (
              <p className="text-[10px] text-amber/90 leading-relaxed bg-amber/10 border border-amber/20 rounded-lg px-2.5 py-1.5">
                Modo demo local: solo para probar el flujo antes de conectar las llaves reales de Wompi en <code className="text-cream">.env</code>. En producción sin llaves queda bloqueado automáticamente.
              </p>
            )}
          </>
        ) : (
          <p className="text-[11px] text-stone/80">
            Pedido directo por WhatsApp (pago al recibir o en el restaurante).
          </p>
        )}
        {effectiveFlow === 'whatsapp' && (
          <select
            id="checkout-payment"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="input-field"
          >
            {biz.paymentMethods.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="checkout-notes" className="flex items-center gap-1.5 text-[11px] font-body text-stone uppercase tracking-wider">
          <Mail size={13} strokeWidth={2} /> Observaciones (opcional)
        </label>
        <textarea
          id="checkout-notes"
          rows={2}
          placeholder="Ej. sin cebolla, punto de cocción medio…"
          value={notes}
          onChange={(e) => setNotes(e.target.value.slice(0, 200))}
          className="input-field resize-none"
          maxLength={200}
        />
      </div>

      <div className="pt-3 border-t border-white/10 space-y-2">
        <div className="flex items-center justify-between text-xs font-body text-stone">
          <span>Subtotal</span>
          <span>{formatPriceCOP(subtotal)}</span>
        </div>
        {delivery > 0 && (
          <div className="flex items-center justify-between text-xs font-body text-stone">
            <span>Envío ({selectedZone?.name})</span>
            <span>{formatPriceCOP(delivery)}</span>
          </div>
        )}
        <div className="flex items-center justify-between font-body font-bold text-cream">
          <span>Total estimado</span>
          <motion.span key={grandTotal} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
            {formatPriceCOP(grandTotal)}
          </motion.span>
        </div>
        <p className="flex items-center gap-1 text-[10px] text-[#10B981]">
          <ShieldCheck size={12} /> Precios y envío se recalculan y verifican en el servidor.
        </p>
      </div>

      <motion.button
        type="submit"
        disabled={submitting}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        className={`w-full ${effectiveFlow === 'wompi' ? 'inline-flex items-center justify-center gap-2 bg-amber text-inkText font-body font-bold text-sm px-5 py-3 rounded-lg min-h-[46px] hover:bg-amberHover transition-colors' : 'btn-emerald'}`}
      >
        {submitting ? (
          <Loader2 size={16} className="animate-spin" />
        ) : effectiveFlow === 'wompi' ? (
          <CreditCard size={16} />
        ) : (
          <MessageCircle size={16} />
        )}
        {effectiveFlow === 'wompi'
          ? `${isDemoWompi ? 'Probar pago demo' : 'Pagar en línea'} (${formatPriceCOP(grandTotal)})`
          : `Pedir por WhatsApp (${formatPriceCOP(grandTotal)})`}
      </motion.button>
    </form>
  )
}
