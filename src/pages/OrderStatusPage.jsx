import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ShieldAlert, CheckCircle2, Clock, Loader2 } from 'lucide-react'
import { formatPriceCOP } from '@/utils/whatsapp'

const STATUS_LABELS = {
  PENDING: 'Pendiente',
  PREPARING: 'En preparación',
  READY: 'Listo',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
}

export default function OrderStatusPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const [state, setState] = useState({ loading: true, error: null, status: null, order: null })

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const resp = await fetch(`/api/orders/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`, {
          headers: token ? { 'X-Order-Token': token } : {},
          credentials: 'include',
        })
        const data = await resp.json()
        if (!active) return
        if (!resp.ok) {
          setState({ loading: false, status: resp.status, error: data?.error || 'No autorizado.', order: null })
        } else {
          setState({ loading: false, status: 200, error: null, order: data.order })
        }
      } catch {
        if (!active) return
        setState({ loading: false, status: 500, error: 'Error al consultar el pedido.', order: null })
      }
    }
    load()
    return () => { active = false }
  }, [id, token])

  if (state.loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-stone gap-2 text-sm">
        <Loader2 size={18} className="animate-spin text-amber" /> Consultando pedido…
      </div>
    )
  }

  if (state.error) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-red-950/60 border border-red-400/30 text-red-300 flex items-center justify-center">
          <ShieldAlert size={28} />
        </div>
        <h1 className="font-display font-bold text-cream text-2xl">
          {state.status === 403 ? 'Este pedido no es tuyo' : 'Pedido no disponible'}
        </h1>
        <p className="text-stone text-sm leading-relaxed">{state.error}</p>
        <Link to="/" className="btn-ghost text-xs">
          <ArrowLeft size={14} /> Volver a la carta
        </Link>
      </div>
    )
  }

  const { order } = state
  return (
    <div className="max-w-xl mx-auto px-4 py-12 space-y-6">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-amber hover:underline">
        <ArrowLeft size={14} /> Volver a la carta
      </Link>

      <div className="bg-surface border border-white/10 rounded-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-amber font-bold">Recibo verificado</p>
            <h1 className="font-display font-bold text-cream text-2xl">{order.id}</h1>
            <p className="text-xs text-stone mt-0.5">{new Date(order.createdAt).toLocaleString('es-CO')}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              order.paymentStatus === 'PAID'
                ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                : 'bg-amber/15 text-amber border-amber/30'
            }`}
          >
            {order.paymentStatus === 'PAID' ? <CheckCircle2 size={12} /> : <Clock size={12} />}
            {order.paymentStatus === 'PAID' ? 'Pagado' : 'Pendiente de pago'}
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs text-stone">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-stone/60">Cliente</p>
            <p className="text-cream font-medium mt-0.5">{order.customer.name}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-stone/60">Estado</p>
            <p className="text-cream font-medium mt-0.5">{STATUS_LABELS[order.status] || order.status}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-stone/60">Modalidad</p>
            <p className="text-cream font-medium mt-0.5">
              {order.mode}
              {order.customer.table ? ` · Mesa ${order.customer.table}` : ''}
              {order.customer.zone ? ` · ${order.customer.zone.name}` : ''}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-stone/60">Método de pago</p>
            <p className="text-cream font-medium mt-0.5">{order.paymentMethod}</p>
          </div>
        </div>

        <div className="border-t border-white/10 pt-4 space-y-2">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between text-sm">
              <span className="text-cream">
                {item.name} <span className="text-stone">x{item.qty}</span>
              </span>
              <span className="text-stone">{formatPriceCOP(item.lineTotal)}</span>
            </div>
          ))}
        </div>

        <div className="border-t border-white/10 pt-4 space-y-1.5 text-sm">
          <div className="flex justify-between text-stone text-xs">
            <span>Subtotal</span>
            <span>{formatPriceCOP(order.subtotal)}</span>
          </div>
          {order.delivery > 0 && (
            <div className="flex justify-between text-stone text-xs">
              <span>Domicilio ({order.customer.zone?.postalCode})</span>
              <span>{formatPriceCOP(order.delivery)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-cream text-base pt-1">
            <span>Total</span>
            <span className="text-amber">{formatPriceCOP(order.total)} COP</span>
          </div>
        </div>
      </div>
    </div>
  )
}
