import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, LogOut, BarChart3, ShoppingBag, CalendarDays, UtensilsCrossed, Loader2, Smartphone } from 'lucide-react'
import { formatPriceCOP } from '@/utils/whatsapp'

const FUNNEL_STEPS = [
  { key: 'page_view', label: 'Inicio' },
  { key: 'view_menu', label: 'Carta' },
  { key: 'add_to_cart', label: 'Carrito' },
  { key: 'begin_checkout', label: 'Checkout' },
  { key: 'purchase', label: 'Pago en línea' },
  { key: 'whatsapp_order', label: 'Pedido WhatsApp' },
]

export default function AdminPage({ onMenuUpdated }) {
  const [auth, setAuth] = useState({ checked: false, authenticated: false, email: '' })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)
  const [data, setData] = useState(null)

  const loadOverview = useCallback(async () => {
    const resp = await fetch('/api/admin/overview', { credentials: 'include' })
    if (resp.ok) {
      const json = await resp.json()
      setData(json)
    } else if (resp.status === 401 || resp.status === 403) {
      setAuth({ checked: true, authenticated: false, email: '' })
    }
  }, [])

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then((r) => r.json())
      .then((json) => {
        if (json.authenticated && json.user?.role === 'admin') {
          setAuth({ checked: true, authenticated: true, email: json.user.email || '', denied: false })
          loadOverview()
        } else if (json.authenticated && json.user?.role !== 'admin') {
          setAuth({ checked: true, authenticated: false, email: json.user?.email || '', denied: true })
        } else {
          setAuth({ checked: true, authenticated: false, email: '', denied: false })
        }
      })
      .catch(() => setAuth({ checked: true, authenticated: false, email: '', denied: false }))
  }, [loadOverview])

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoggingIn(true)
    setLoginError('')
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      })
      const json = await resp.json()
      if (!resp.ok) {
        setLoginError(json?.error || 'Credenciales inválidas.')
      } else if (json.user?.role !== 'admin') {
        setPassword('')
        setAuth({ checked: true, authenticated: false, email: json.user?.email || email, denied: true })
      } else {
        setPassword('')
        setAuth({ checked: true, authenticated: true, email: json.user?.email || email, denied: false })
        await loadOverview()
      }
    } catch {
      setLoginError('Error de conexión con el servidor.')
    } finally {
      setLoggingIn(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    setData(null)
    setAuth({ checked: true, authenticated: false, email: '' })
  }

  const toggleAvailability = async (item) => {
    const next = !(item.available !== false)
    const resp = await fetch(`/api/admin/menu/${encodeURIComponent(item.id)}/availability`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ available: next }),
    })
    if (resp.ok) {
      await loadOverview()
      if (onMenuUpdated) onMenuUpdated()
    }
  }

  if (!auth.checked) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-stone gap-2 text-sm">
        <Loader2 size={18} className="animate-spin text-amber" /> Verificando sesión…
      </div>
    )
  }

  if (auth.denied) {
    return (
      <div className="max-w-sm mx-auto px-4 py-16">
        <div className="bg-surface border border-white/10 rounded-2xl p-6 text-center space-y-4">
          <ShieldCheck size={32} className="mx-auto text-amber" />
          <h1 className="font-display font-bold text-cream text-xl">Solo administrador</h1>
          <p className="text-xs text-stone leading-relaxed">
            Tu cuenta ({auth.email}) tiene rol de <strong>Mesero</strong>. Para tomar pedidos y ver el total a pagar usa la App POS.
          </p>
          <div className="flex flex-col gap-2">
            <Link to="/pos" className="bg-[#D89A52] text-[#11100E] font-body font-bold text-xs px-4 py-3 rounded-lg hover:bg-[#C6863E]">
              Abrir App Empleados
            </Link>
            <button type="button" onClick={handleLogout} className="btn-ghost text-xs py-2.5">
              Cambiar de cuenta
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!auth.authenticated) {
    return (
      <div className="max-w-sm mx-auto px-4 py-16">
        <div className="bg-surface border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-amber/15 text-amber flex items-center justify-center">
              <ShieldCheck size={20} />
            </span>
            <div>
              <h1 className="font-display font-bold text-cream text-xl">Panel Admin</h1>
              <p className="text-[11px] text-stone">Protegido en servidor + límite de intentos</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="admin-email" className="text-[11px] uppercase tracking-wider text-stone">Correo</label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@deliciasdelaabuela.co"
                className="input-field"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="admin-pass" className="text-[11px] uppercase tracking-wider text-stone">Contraseña</label>
              <input
                id="admin-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field"
              />
            </div>
            {loginError && (
              <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-400/30 text-red-200 text-xs">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-amber text-inkText font-body font-bold text-sm py-3 rounded-lg hover:bg-amberHover transition-colors min-h-[44px]"
            >
              {loggingIn ? 'Verificando…' : 'Iniciar sesión'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  const maxFunnel = Math.max(
    1,
    ...FUNNEL_STEPS.map((s) => data?.analytics?.totals?.[s.key] || 0)
  )

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-amber font-bold">Sesión autenticada</p>
          <h1 className="font-display font-bold text-cream text-2xl sm:text-3xl">Panel de control</h1>
          <p className="text-xs text-stone mt-0.5">{auth.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/pos" className="inline-flex items-center gap-1.5 bg-[#D89A52] text-[#11100E] font-body font-bold text-xs px-4 py-2.5 rounded-lg hover:bg-[#C6863E] transition-colors">
            <Smartphone size={14} /> Abrir App Empleados
          </Link>
          <button type="button" onClick={handleLogout} className="btn-ghost text-xs py-2.5">
            <LogOut size={14} /> Cerrar sesión
          </button>
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface border border-white/10 rounded-xl p-4">
              <p className="text-[10px] uppercase tracking-wider text-stone">Pedidos totales</p>
              <p className="font-display font-bold text-cream text-2xl mt-1">{data.stats.totalOrders}</p>
            </div>
            <div className="bg-surface border border-white/10 rounded-xl p-4">
              <p className="text-[10px] uppercase tracking-wider text-stone">Pedidos pagados</p>
              <p className="font-display font-bold text-emerald text-2xl mt-1">{data.stats.paidOrders}</p>
            </div>
            <div className="bg-surface border border-white/10 rounded-xl p-4">
              <p className="text-[10px] uppercase tracking-wider text-stone">Ingresos confirmados</p>
              <p className="font-display font-bold text-amber text-2xl mt-1">{formatPriceCOP(data.stats.revenue)}</p>
            </div>
            <div className="bg-surface border border-white/10 rounded-xl p-4">
              <p className="text-[10px] uppercase tracking-wider text-stone">Reservas</p>
              <p className="font-display font-bold text-cream text-2xl mt-1">{data.stats.totalBookings}</p>
            </div>
          </div>

          {/* Embudo de analítica (Video 2 WEB-ANA) */}
          <section className="bg-surface border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-display font-semibold text-cream text-lg">
              <BarChart3 size={18} className="text-amber" /> Embudo de conversión (consentido)
            </h2>
            <div className="space-y-3">
              {FUNNEL_STEPS.map((step) => {
                const count = data.analytics?.totals?.[step.key] || 0
                const pct = Math.round((count / maxFunnel) * 100)
                return (
                  <div key={step.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-cream">{step.label}</span>
                      <span className="text-amber font-bold">{count}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-ink overflow-hidden">
                      <div className="h-full bg-amber rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="pt-3 border-t border-white/10 flex flex-wrap gap-3 text-xs text-stone">
              {Object.entries(data.analytics?.bySource || {}).map(([src, count]) => (
                <span key={src} className="px-2.5 py-1 rounded-full bg-ink border border-white/10">
                  {src}: <strong className="text-cream">{count}</strong>
                </span>
              ))}
            </div>
          </section>

          {/* Disponibilidad de la carta */}
          <section className="bg-surface border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-display font-semibold text-cream text-lg">
              <UtensilsCrossed size={18} className="text-amber" /> Disponibilidad de platos
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.menu.map((item) => {
                const avail = item.available !== false
                return (
                  <div key={item.id} className="flex items-center justify-between gap-2 bg-ink border border-white/10 rounded-xl p-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-cream truncate">{item.name}</p>
                      <p className="text-[11px] text-amber">{formatPriceCOP(item.price)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleAvailability(item)}
                      className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                        avail
                          ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                          : 'bg-red-950/60 text-red-300 border-red-400/30'
                      }`}
                    >
                      {avail ? 'Disponible' : 'Agotado'}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Pedidos y reservas */}
          <div className="grid lg:grid-cols-2 gap-6">
            <section className="bg-surface border border-white/10 rounded-2xl p-6 space-y-3">
              <h2 className="flex items-center gap-2 font-display font-semibold text-cream text-lg">
                <ShoppingBag size={18} className="text-amber" /> Últimos pedidos
              </h2>
              {data.orders.length === 0 ? (
                <p className="text-xs text-stone">Aún no hay pedidos registrados.</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {data.orders.map((o) => (
                    <div key={o.id} className="bg-ink border border-white/10 rounded-xl p-3 text-xs flex justify-between gap-3">
                      <div>
                        <p className="font-bold text-cream">{o.id} · {o.customer.name}</p>
                        <p className="text-stone">{o.mode} · {o.paymentMethod}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-amber">{formatPriceCOP(o.total)}</p>
                        <p className={o.paymentStatus === 'PAID' ? 'text-emerald' : 'text-stone'}>
                          {o.paymentStatus === 'PAID' ? 'Pagado' : 'Pendiente'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-surface border border-white/10 rounded-2xl p-6 space-y-3">
              <h2 className="flex items-center gap-2 font-display font-semibold text-cream text-lg">
                <CalendarDays size={18} className="text-amber" /> Reservas de mesa
              </h2>
              {data.bookings.length === 0 ? (
                <p className="text-xs text-stone">Aún no hay reservas registradas.</p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {data.bookings.map((b) => (
                    <div key={b.id} className="bg-ink border border-white/10 rounded-xl p-3 text-xs flex justify-between gap-3">
                      <div>
                        <p className="font-bold text-cream">{b.name} ({b.guests} pers.)</p>
                        <p className="text-stone">{b.id} · {b.phone || 'Sin teléfono'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-amber">{b.date}</p>
                        <p className="text-cream">{b.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
