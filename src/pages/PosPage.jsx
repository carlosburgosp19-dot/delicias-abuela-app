import { useState, useEffect, useCallback, useMemo } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Menu, X, Timer, CloudCheck, RefreshCw, LogOut, Store, ClipboardList,
  ShoppingBag, PackageCheck, BarChart3, Wallet, CalendarDays, Flag,
  Search, Plus, Minus, Trash2, ArrowUp, Utensils, Bike, ExternalLink,
  CheckCircle2, Lock, Loader2, Users, UserPlus, ShieldCheck,
} from 'lucide-react'
import { categories, menu as staticMenu } from '@/data/menu'
import { zones } from '@/data/zones'
import { business } from '@/data/business'
import { formatPriceCOP } from '@/utils/whatsapp'

const POS_BLUE = '#0C5894'
const PAYMENT_METHODS = ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia']
const TABLES = Array.from({ length: 12 }, (_, i) => String(i + 1))

const STATUS_LABEL = {
  PENDING: 'Pendiente',
  PREPARING: 'Preparando',
  READY: 'Listo',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
}

const NEXT_STATUS = {
  PENDING: 'PREPARING',
  PREPARING: 'READY',
  READY: 'DELIVERED',
}

export default function PosPage() {
  // Auth state with role ('admin' | 'mesero')
  const [auth, setAuth] = useState({ checked: false, authenticated: false, user: null })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  const isAdmin = auth.user?.role === 'admin'

  // Data state
  const [menuItems, setMenuItems] = useState(staticMenu)
  const [orders, setOrders] = useState([])
  const [bookings, setBookings] = useState([])
  const [expenses, setExpenses] = useState([])
  const [staffUsers, setStaffUsers] = useState([])
  const [syncing, setSyncing] = useState(false)
  const [lastSynced, setLastSynced] = useState(null)
  const [toast, setToast] = useState(null)

  // Navigation state
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState('caja') // 'caja' | 'admin'
  const [view, setView] = useState('quick') // quick | tables | orders | online | bookings | users | inventory | report | expenses | closing

  // Quick Order (RePOS) state
  const [activeCat, setActiveCat] = useState('entradas')
  const [query, setQuery] = useState('')
  const [multiplier, setMultiplier] = useState(1)
  const [cart, setCart] = useState([])
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [orderMode, setOrderMode] = useState('En mesa')
  const [tableNum, setTableNum] = useState('1')
  const [tablePickerOpen, setTablePickerOpen] = useState(false)
  const [tableDetailNum, setTableDetailNum] = useState(null)
  const [tablePayMethod, setTablePayMethod] = useState('Efectivo')
  const [customerName, setCustomerName] = useState('')
  const [zoneId, setZoneId] = useState(zones[0]?.id || 'centro')
  const [address, setAddress] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Efectivo')
  const [paidNow, setPaidNow] = useState(true)
  const [notes, setNotes] = useState('')
  const [submittingOrder, setSubmittingOrder] = useState(false)

  // Expense form (admin only)
  const [expDesc, setExpDesc] = useState('')
  const [expCat, setExpCat] = useState('Insumos')
  const [expAmount, setExpAmount] = useState('')

  // Create staff user form (admin only)
  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserPass, setNewUserPass] = useState('')
  const [newUserRole, setNewUserRole] = useState('mesero')
  const [creatingUser, setCreatingUser] = useState(false)

  const showToast = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone })
    window.setTimeout(() => setToast(null), 2800)
  }, [])

  // Switch manifest & theme color for staff POS installability
  useEffect(() => {
    const manifestLink = document.querySelector('link[rel="manifest"]')
    const prevManifest = manifestLink?.getAttribute('href')
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    const prevTheme = themeMeta?.getAttribute('content')
    const prevTitle = document.title

    if (manifestLink) manifestLink.setAttribute('href', '/manifest-pos.webmanifest')
    if (themeMeta) themeMeta.setAttribute('content', POS_BLUE)
    document.title = 'Delicias POS · Empleados'

    return () => {
      if (manifestLink && prevManifest) manifestLink.setAttribute('href', prevManifest)
      if (themeMeta && prevTheme) themeMeta.setAttribute('content', prevTheme)
      document.title = prevTitle
    }
  }, [])

  const loadDataForRole = useCallback(async (role) => {
    setSyncing(true)
    const endpoint = role === 'admin' ? '/api/admin/overview' : '/api/pos/overview'
    try {
      const resp = await fetch(endpoint, { credentials: 'include' })
      if (resp.status === 401) {
        setAuth({ checked: true, authenticated: false, user: null })
        return
      }
      if (!resp.ok) return
      const json = await resp.json()
      if (Array.isArray(json.menu)) setMenuItems(json.menu)
      if (Array.isArray(json.orders)) setOrders(json.orders)
      if (Array.isArray(json.bookings)) setBookings(json.bookings)
      if (role === 'admin') {
        if (Array.isArray(json.expenses)) setExpenses(json.expenses)
        if (Array.isArray(json.users)) setStaffUsers(json.users)
      }
      setLastSynced(new Date())
    } catch {
      showToast('Sin conexión al servidor', 'err')
    } finally {
      setSyncing(false)
    }
  }, [showToast])

  const refreshData = useCallback(() => {
    if (auth.user?.role) return loadDataForRole(auth.user.role)
    return undefined
  }, [auth.user?.role, loadDataForRole])

  useEffect(() => {
    let active = true
    async function initAuth() {
      try {
        const r = await fetch('/api/auth/me', { credentials: 'include' })
        const json = await r.json()
        if (!active) return
        if (json.authenticated && json.user) {
          setAuth({ checked: true, authenticated: true, user: json.user })
          await loadDataForRole(json.user.role)
        } else {
          setAuth({ checked: true, authenticated: false, user: null })
        }
      } catch {
        if (active) setAuth({ checked: true, authenticated: false, user: null })
      }
    }
    initAuth()
    return () => { active = false }
  }, [loadDataForRole])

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
      } else {
        setPassword('')
        const nextUser = json.user || { email, name: email, role: 'mesero' }
        setAuth({ checked: true, authenticated: true, user: nextUser })
        setDrawerTab('caja')
        setView('quick')
        await loadDataForRole(nextUser.role)
      }
    } catch {
      setLoginError('Error de conexión con el servidor.')
    } finally {
      setLoggingIn(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    setAuth({ checked: true, authenticated: false, user: null })
    setOrders([])
    setExpenses([])
    setStaffUsers([])
    setDrawerOpen(false)
  }

  // Cart & keypad helpers (RePOS style)
  const tapDish = (product) => {
    if (product.available === false) {
      showToast(`${product.name} está agotado`, 'err')
      return
    }
    const qtyToAdd = multiplier > 0 ? multiplier : 1
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.id === product.id)
      if (idx !== -1) {
        const next = [...prev]
        next[idx] = { ...next[idx], qty: next[idx].qty + qtyToAdd }
        return next
      }
      return [...prev, { id: product.id, name: product.name, price: product.price, image: product.image, qty: qtyToAdd }]
    })
    setMultiplier(1)
  }

  const updateCartQty = (id, qty) => {
    if (qty < 1) setCart((prev) => prev.filter((i) => i.id !== id))
    else setCart((prev) => prev.map((i) => (i.id === id ? { ...i, qty } : i)))
  }

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart])
  const cartSubtotal = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart])
  const selectedZone = zones.find((z) => z.id === zoneId)
  const deliveryFee = orderMode === 'Domicilio' ? (selectedZone?.fee || 0) : 0
  const cartTotal = cartSubtotal + deliveryFee

  const submitPosOrder = async () => {
    if (cart.length === 0) return
    setSubmittingOrder(true)
    try {
      const resp = await fetch('/api/admin/pos-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mode: orderMode,
          table: orderMode === 'En mesa' ? tableNum : '',
          customerName: customerName.trim() || (orderMode === 'En mesa' ? `Mesa ${tableNum}` : 'Cliente en caja'),
          zoneId: orderMode === 'Domicilio' ? zoneId : '',
          address: address.trim(),
          paymentMethod,
          paid: paidNow,
          notes: notes.trim(),
          items: cart.map((i) => ({ id: i.id, qty: i.qty })),
        }),
      })
      const json = await resp.json()
      if (!resp.ok) {
        showToast(json?.error || 'Error al registrar orden', 'err')
        return
      }
      showToast(`Orden ${json.order.id} · Total ${formatPriceCOP(json.order.total)}`)
      setCart([])
      setCustomerName('')
      setAddress('')
      setNotes('')
      setSummaryOpen(false)
      await refreshData()
    } catch {
      showToast('Error de conexión', 'err')
    } finally {
      setSubmittingOrder(false)
    }
  }

  const advanceOrderStatus = async (order) => {
    const next = NEXT_STATUS[order.status]
    if (!next) return
    const resp = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ status: next }),
    })
    if (resp.ok) {
      showToast(`${order.id} → ${STATUS_LABEL[next]}`)
      await refreshData()
    }
  }

  const markOrderPaid = async (order, method = 'Efectivo') => {
    const resp = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/pay`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ paymentMethod: method }),
    })
    if (resp.ok) {
      showToast(`${order.id} cobrado (${method})`)
      await refreshData()
    }
  }

  const collectWholeTable = async (tOrders, method) => {
    const unpaid = tOrders.filter((o) => o.paymentStatus !== 'PAID')
    for (const o of unpaid) {
      await fetch(`/api/admin/orders/${encodeURIComponent(o.id)}/pay`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ paymentMethod: method }),
      })
    }
    showToast(`Mesa ${tableDetailNum} cobrada (${method})`)
    setTableDetailNum(null)
    await refreshData()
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
      showToast(`${item.name}: ${next ? 'Disponible' : 'Agotado'}`)
      await refreshData()
    } else {
      const json = await resp.json().catch(() => ({}))
      showToast(json?.error || 'Solo el administrador puede cambiar esto', 'err')
    }
  }

  const addExpense = async (e) => {
    e.preventDefault()
    const amount = Number(expAmount)
    if (!expDesc.trim() || !amount || amount <= 0) {
      showToast('Ingresa concepto y valor válido', 'err')
      return
    }
    const resp = await fetch('/api/admin/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ description: expDesc.trim(), category: expCat, amount }),
    })
    if (resp.ok) {
      setExpDesc('')
      setExpAmount('')
      showToast('Gasto registrado')
      await refreshData()
    }
  }

  const deleteExpense = async (id) => {
    const resp = await fetch(`/api/admin/expenses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    if (resp.ok) {
      showToast('Gasto eliminado')
      await refreshData()
    }
  }

  const createStaffUser = async (e) => {
    e.preventDefault()
    setCreatingUser(true)
    try {
      const resp = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          password: newUserPass,
          role: newUserRole,
        }),
      })
      const json = await resp.json()
      if (!resp.ok) {
        showToast(json?.error || 'No se pudo crear el usuario', 'err')
      } else {
        setNewUserName('')
        setNewUserEmail('')
        setNewUserPass('')
        setNewUserRole('mesero')
        showToast(`Usuario ${json.user.name} creado (${json.user.role})`)
        await refreshData()
      }
    } catch {
      showToast('Error de conexión', 'err')
    } finally {
      setCreatingUser(false)
    }
  }

  const toggleUserActive = async (u) => {
    const resp = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ active: u.active === false }),
    })
    if (resp.ok) {
      showToast(`${u.name}: ${u.active === false ? 'Activado' : 'Desactivado'}`)
      await refreshData()
    }
  }

  const deleteStaffUser = async (u) => {
    const resp = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    if (resp.ok) {
      showToast(`Usuario ${u.name} eliminado`)
      await refreshData()
    }
  }

  // Computed metrics
  const filteredDishes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return menuItems.filter((item) => {
      const catOk = q ? true : (activeCat === 'all' || item.category === activeCat)
      const qOk = !q || item.name.toLowerCase().includes(q) || item.id === q
      return catOk && qOk
    })
  }, [menuItems, activeCat, query])

  const activeOrders = orders.filter((o) => o.status === 'PENDING' || o.status === 'PREPARING' || o.status === 'READY')
  const onlineOrders = orders.filter((o) => o.channel !== 'pos')
  const openTableOrders = useMemo(() => {
    const map = {}
    orders.forEach((o) => {
      if (o.mode === 'En mesa' && o.customer?.table && o.status !== 'DELIVERED' && o.status !== 'CANCELLED') {
        const key = String(o.customer.table)
        map[key] = map[key] || []
        map[key].push(o)
      }
    })
    return map
  }, [orders])

  const paidOrders = orders.filter((o) => o.paymentStatus === 'PAID')
  const totalSales = paidOrders.reduce((s, o) => s + (o.total || 0), 0)
  const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0)
  const salesByMethod = useMemo(() => {
    const m = {}
    orders.forEach((o) => {
      if (o.paymentStatus !== 'PAID') return
      const k = o.paymentMethod || 'Efectivo'
      m[k] = (m[k] || 0) + (o.total || 0)
    })
    return m
  }, [orders])

  const topDishes = useMemo(() => {
    const counts = {}
    orders.forEach((o) => {
      ;(o.items || []).forEach((it) => {
        counts[it.name] = (counts[it.name] || 0) + (it.qty || 0)
      })
    })
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
  }, [orders])

  const VIEW_TITLES = {
    quick: 'Pedido rápido',
    tables: 'Órdenes de mesa',
    orders: 'Pedidos',
    online: 'Pedidos en línea',
    bookings: 'Reserva de mesa',
    users: 'Empleados y roles',
    inventory: 'Estado del inventario',
    report: 'Informe de ventas',
    expenses: 'Gastos',
    closing: 'Fin del día',
  }

  const cajaNavItems = [
    { id: 'quick', label: 'Pedido rápido', Icon: Timer, badge: null },
    { id: 'tables', label: 'Órdenes de mesa', Icon: Utensils, badge: Object.keys(openTableOrders).length },
    { id: 'orders', label: 'Pedidos', Icon: ClipboardList, badge: activeOrders.length },
    { id: 'online', label: 'Pedidos en línea', Icon: ShoppingBag, badge: onlineOrders.length },
    { id: 'bookings', label: 'Reserva de mesa', Icon: CalendarDays, badge: bookings.length },
  ]

  const adminNavItems = [
    { id: 'users', label: 'Empleados y roles', Icon: Users, badge: staffUsers.length },
    { id: 'inventory', label: 'Estado del inventario', Icon: PackageCheck, badge: null },
    { id: 'report', label: 'Informe', Icon: BarChart3, badge: null },
    { id: 'expenses', label: 'Gastos', Icon: Wallet, badge: null },
    { id: 'closing', label: 'Fin del día', Icon: Flag, badge: null },
  ]

  const visibleNavItems = isAdmin && drawerTab === 'admin' ? adminNavItems : cajaNavItems

  // Active table detail modal data
  const detailOrders = tableDetailNum ? (openTableOrders[tableDetailNum] || []) : []
  const detailTotal = detailOrders.reduce((s, o) => s + (o.total || 0), 0)
  const detailUnpaidTotal = detailOrders.filter((o) => o.paymentStatus !== 'PAID').reduce((s, o) => s + (o.total || 0), 0)

  if (!auth.checked) {
    return (
      <div className="min-h-dvh bg-[#F4F6F9] flex items-center justify-center text-[#0C5894] gap-2 text-sm font-medium">
        <Loader2 size={20} className="animate-spin" /> Cargando Delicias POS…
      </div>
    )
  }

  // Staff Login View
  if (!auth.authenticated) {
    return (
      <div className="min-h-dvh bg-[#F4F6F9] flex flex-col">
        <div className="bg-[#0C5894] text-white px-4 py-4 flex items-center gap-3 shadow-md">
          <img src="/logo.png?v=2" alt={business.shortName} className="w-9 h-9 rounded-full object-cover bg-white/10" />
          <div>
            <h1 className="font-bold text-base leading-tight">Delicias POS · Empleados</h1>
            <p className="text-[11px] text-white/80">Acceso para meseros y administración</p>
          </div>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <form onSubmit={handleLogin} className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-lg p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#0C5894]">
              <Lock size={20} />
              <h2 className="font-bold text-lg text-slate-800">Acceso del personal</h2>
            </div>
            <p className="text-xs text-slate-500">
              Inicia sesión con tu cuenta de mesero o de administrador. Los permisos se verifican en el servidor.
            </p>
            <div className="space-y-1">
              <label htmlFor="pos-email" className="text-xs font-semibold text-slate-600">Correo</label>
              <input
                id="pos-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu-correo@delicias.co"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-[#0C5894] focus:ring-2 focus:ring-[#0C5894]/20"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pos-pass" className="text-xs font-semibold text-slate-600">Contraseña</label>
              <input
                id="pos-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-[#0C5894] focus:ring-2 focus:ring-[#0C5894]/20"
              />
            </div>
            {loginError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{loginError}</div>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-[#0C5894] hover:bg-[#094677] text-white font-bold text-sm py-3.5 rounded-xl transition-colors disabled:opacity-60"
            >
              {loggingIn ? 'Ingresando…' : 'Entrar a la App POS'}
            </button>
            <a href="/" className="block text-center text-xs text-slate-500 hover:text-[#0C5894] pt-1">
              ← Ir a la página de clientes
            </a>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="h-dvh w-full bg-[#F4F6F9] text-slate-900 flex flex-col overflow-hidden select-none">
      {/* Top App Bar */}
      <header className="h-14 bg-[#0C5894] text-white px-3 flex items-center justify-between shrink-0 shadow-md z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menú lateral"
            className="w-10 h-10 flex items-center justify-center rounded-lg active:bg-white/15"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Timer size={20} className="shrink-0 opacity-90" />
            <h1 className="font-semibold text-base truncate">{VIEW_TITLES[view] || 'Pedido rápido'}</h1>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden sm:inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white/15">
            {isAdmin ? 'Admin' : 'Mesero'}
          </span>
          <button
            type="button"
            onClick={refreshData}
            title={lastSynced ? `Sincronizado ${lastSynced.toLocaleTimeString('es-CO')}` : 'Sincronizar'}
            aria-label="Sincronizar datos"
            className="w-10 h-10 flex items-center justify-center rounded-lg active:bg-white/15"
          >
            {syncing ? <RefreshCw size={20} className="animate-spin" /> : <CloudCheck size={22} />}
          </button>
        </div>
      </header>

      {/* Main View: Pedido rápido */}
      {view === 'quick' && (
        <div className="flex-1 flex flex-col min-h-0 relative">
          <div className="bg-white border-b border-slate-200 flex items-center shrink-0">
            <div className="flex-1 flex overflow-x-auto no-scrollbar px-1">
              {categories.filter((c) => c.id !== 'all').map((cat) => {
                const isActive = activeCat === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => { setActiveCat(cat.id); setQuery('') }}
                    className={`relative px-3.5 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap transition-colors ${
                      isActive ? 'text-[#0C5894]' : 'text-slate-600'
                    }`}
                  >
                    {cat.label}
                    {isActive && (
                      <span className="absolute left-2 right-2 bottom-0 h-[3px] bg-[#0C5894] rounded-t" />
                    )}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              onClick={() => { setActiveCat('all'); setQuery('') }}
              title="Ver todos los platos"
              className="px-3 py-3 text-[#0C5894] border-l border-slate-200 shrink-0"
            >
              <Menu size={18} />
            </button>
          </div>

          <div className="flex-1 flex min-h-0">
            <div className="flex-1 overflow-y-auto p-2.5 pb-20">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {filteredDishes.map((dish) => {
                  const inCart = cart.find((i) => i.id === dish.id)
                  const avail = dish.available !== false
                  return (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => tapDish(dish)}
                      className={`relative bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col text-center active:scale-[0.97] transition-transform ${
                        avail ? '' : 'opacity-50 grayscale'
                      }`}
                    >
                      <div className="relative w-full aspect-[4/3] bg-slate-100 overflow-hidden">
                        <img src={dish.image} alt={dish.name} loading="lazy" className="w-full h-full object-cover" />
                        {inCart && (
                          <span className="absolute top-1.5 right-1.5 min-w-[24px] h-6 px-1.5 rounded-full bg-[#0C5894] text-white text-xs font-bold flex items-center justify-center shadow">
                            {inCart.qty}
                          </span>
                        )}
                        {!avail && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold uppercase">
                            Agotado
                          </span>
                        )}
                      </div>
                      <div className="p-2 flex-1 flex flex-col justify-between gap-0.5">
                        <span className="text-[12px] font-bold text-[#0C5894] leading-tight line-clamp-2">{dish.name}</span>
                        <span className="text-[12px] font-semibold text-slate-600">{formatPriceCOP(dish.price)}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
              {filteredDishes.length === 0 && (
                <div className="text-center py-12 text-slate-500 text-sm">No se encontraron platos.</div>
              )}
            </div>

            <aside className="w-[54px] sm:w-[64px] bg-white border-l border-slate-200 flex flex-col p-1 gap-1 overflow-y-auto shrink-0">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const active = multiplier === num
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMultiplier(num === 0 ? 1 : num)}
                    className={`flex-1 min-h-[38px] rounded-lg border text-sm font-bold transition-colors ${
                      active
                        ? 'bg-[#0C5894] border-[#0C5894] text-white shadow-sm'
                        : 'bg-white border-slate-200 text-[#0C5894] active:bg-slate-100'
                    }`}
                  >
                    {num}
                  </button>
                )
              })}
              <div className="text-center text-[10px] font-bold text-slate-400 py-0.5">x{multiplier}</div>
            </aside>
          </div>

          <button
            type="button"
            onClick={() => setTablePickerOpen(true)}
            title="Seleccionar mesa"
            className="absolute left-3 bottom-[114px] w-12 h-12 rounded-full bg-[#0C5894] text-white shadow-lg flex flex-col items-center justify-center active:scale-95 transition-transform z-20"
          >
            <Store size={19} />
            <span className="text-[8px] font-bold leading-none mt-0.5">M{tableNum}</span>
          </button>

          <div className="bg-white border-t border-slate-200 px-2.5 py-2 flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-[#0C5894] text-white flex items-center justify-center shrink-0">
              <Search size={18} />
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ingrese el nombre del plato..."
              className="flex-1 bg-transparent border-b border-slate-300 focus:border-[#0C5894] py-1.5 text-sm text-slate-800 placeholder-slate-400 outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="w-8 h-8 rounded-full border border-slate-300 text-slate-500 flex items-center justify-center"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="h-14 bg-[#0C5894] text-white px-4 flex items-center justify-between font-bold text-sm shrink-0 active:bg-[#094677]"
          >
            <span>Resumen ({cartCount})</span>
            <span className="flex items-center gap-2">
              <span>Total a pagar: {formatPriceCOP(cartTotal)}</span>
              <ArrowUp size={18} />
            </span>
          </button>
        </div>
      )}

      {/* Órdenes de mesa (with full Cuenta de la Mesa modal for waiters) */}
      {view === 'tables' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <p className="text-xs text-slate-500">
            Toca una mesa ocupada para ver el <strong>total a pagar</strong> y cobrarla, o una libre para abrir pedido.
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {TABLES.map((t) => {
              const tOrders = openTableOrders[t] || []
              const openSum = tOrders.reduce((s, o) => s + (o.total || 0), 0)
              const busy = tOrders.length > 0
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    if (busy) {
                      setTableDetailNum(t)
                    } else {
                      setTableNum(t)
                      setOrderMode('En mesa')
                      setView('quick')
                    }
                  }}
                  className={`rounded-xl p-3 border text-center flex flex-col items-center gap-1 shadow-sm ${
                    busy ? 'bg-amber-50 border-amber-400 text-amber-900' : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <Utensils size={20} className={busy ? 'text-amber-600' : 'text-[#0C5894]'} />
                  <span className="font-bold text-sm">Mesa {t}</span>
                  <span className="text-[11px] font-semibold">{busy ? formatPriceCOP(openSum) : 'Libre'}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Pedidos / Pedidos en línea */}
      {(view === 'orders' || view === 'online') && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {(view === 'online' ? onlineOrders : orders).length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No hay pedidos registrados todavía.
            </div>
          ) : (
            (view === 'online' ? onlineOrders : orders).map((o) => (
              <div key={o.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#0C5894]">{o.id} · {o.customer?.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {o.mode}{o.customer?.table ? ` · Mesa ${o.customer.table}` : ''} · {o.paymentMethod}
                      {o.createdBy ? ` · por ${o.createdBy}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-slate-900">{formatPriceCOP(o.total)}</p>
                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      o.paymentStatus === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {o.paymentStatus === 'PAID' ? 'Pagado' : 'Total por cobrar'}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-slate-600 border-t border-slate-100 pt-2 space-y-0.5">
                  {(o.items || []).map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span>{it.qty}x {it.name}</span>
                      <span>{formatPriceCOP(it.lineTotal)}</span>
                    </div>
                  ))}
                  {o.notes && <p className="italic text-slate-500 pt-1">Nota: {o.notes}</p>}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700">
                    {STATUS_LABEL[o.status] || o.status}
                  </span>
                  {NEXT_STATUS[o.status] && (
                    <button
                      type="button"
                      onClick={() => advanceOrderStatus(o)}
                      className="flex-1 bg-[#0C5894] text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                    >
                      Pasar a {STATUS_LABEL[NEXT_STATUS[o.status]]}
                    </button>
                  )}
                  {o.paymentStatus !== 'PAID' && (
                    <button
                      type="button"
                      onClick={() => markOrderPaid(o, o.paymentMethod || 'Efectivo')}
                      className="bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                    >
                      Marcar cobrado
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Reservas de mesa */}
      {view === 'bookings' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {bookings.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No hay reservas registradas.
            </div>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="bg-white rounded-xl border border-slate-200 p-3.5 flex justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-[#0C5894]">{b.name} ({b.guests} pers.)</p>
                  <p className="text-xs text-slate-500">{b.id} · {b.phone || 'Sin teléfono'}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-slate-800">{b.date}</p>
                  <p className="text-xs text-[#0C5894] font-semibold">{b.time}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ---- ADMIN-ONLY VIEW: Empleados y roles ---- */}
      {view === 'users' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <form onSubmit={createStaffUser} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-sm">
            <div className="flex items-center gap-2 text-[#0C5894]">
              <UserPlus size={18} />
              <h2 className="font-bold text-sm">Crear usuario de mesero o administrador</h2>
            </div>
            <input
              type="text"
              required
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="Nombre completo (ej. María Pérez)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#0C5894]"
            />
            <input
              type="email"
              required
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              placeholder="Correo (ej. maria@delicias.co)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#0C5894]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="password"
                required
                minLength={6}
                value={newUserPass}
                onChange={(e) => setNewUserPass(e.target.value)}
                placeholder="Contraseña (mín. 6 caracteres)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#0C5894]"
              />
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0C5894]"
              >
                <option value="mesero">Mesero (solo pedidos y totales)</option>
                <option value="admin">Administrador (acceso total)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingUser}
              className="w-full bg-[#0C5894] text-white font-bold text-sm py-2.5 rounded-lg disabled:opacity-60"
            >
              {creatingUser ? 'Creando usuario…' : 'Crear usuario'}
            </button>
            <p className="text-[11px] text-slate-500">
              Los meseros únicamente pueden tomar pedidos, manejar mesas, actualizar estados y ver el <strong>total a pagar</strong>. No pueden ver informes, gastos, cierre de caja ni crear usuarios.
            </p>
          </form>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Personal registrado ({staffUsers.length})
            </h3>
            {staffUsers.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                Aún no has creado meseros. Usa el formulario de arriba para agregar el primero.
              </div>
            ) : (
              staffUsers.map((u) => {
                const active = u.active !== false
                return (
                  <div key={u.id} className="bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 shadow-sm">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-800 truncate">{u.name}</p>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          u.role === 'admin' ? 'bg-blue-100 text-[#0C5894]' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {u.role === 'admin' ? 'Administrador' : 'Mesero'}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}>
                          {active ? 'Activo' : 'Desactivado'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-[11px] font-bold text-slate-700"
                      >
                        {active ? 'Pausar' : 'Activar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStaffUser(u)}
                        aria-label={`Eliminar ${u.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* ---- ADMIN-ONLY VIEWS ---- */}
      {view === 'inventory' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {menuItems.map((item) => {
            const avail = item.available !== false
            return (
              <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img src={item.image} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-100" />
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-800 truncate">{item.name}</p>
                    <p className="text-xs text-[#0C5894] font-semibold">{formatPriceCOP(item.price)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAvailability(item)}
                  className={`shrink-0 px-3 py-2 rounded-lg text-xs font-bold ${
                    avail ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}
                >
                  {avail ? 'Disponible' : 'Agotado'}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {view === 'report' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] text-slate-500">Ventas cobradas</p>
              <p className="text-lg font-bold text-[#0C5894] mt-1">{formatPriceCOP(totalSales)}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] text-slate-500">Total pedidos</p>
              <p className="text-lg font-bold text-slate-900 mt-1">{orders.length}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] text-slate-500">Gastos registrados</p>
              <p className="text-lg font-bold text-red-600 mt-1">{formatPriceCOP(totalExpenses)}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] text-slate-500">Balance neto</p>
              <p className="text-lg font-bold text-emerald-700 mt-1">{formatPriceCOP(totalSales - totalExpenses)}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
            <h2 className="font-bold text-sm text-[#0C5894]">Platos más vendidos</h2>
            {topDishes.length === 0 ? (
              <p className="text-xs text-slate-500">Aún no hay ventas registradas.</p>
            ) : (
              topDishes.map(([name, qty]) => (
                <div key={name} className="flex justify-between text-xs border-b border-slate-100 pb-1.5 last:border-0">
                  <span className="font-medium text-slate-700">{name}</span>
                  <span className="font-bold text-[#0C5894]">{qty} uds</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {view === 'expenses' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <form onSubmit={addExpense} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h2 className="font-bold text-sm text-[#0C5894]">Registrar gasto de caja</h2>
            <input
              type="text"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Ej. Hielo, verduras, gas..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#0C5894]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white outline-none focus:border-[#0C5894]"
              >
                <option>Insumos</option>
                <option>Servicios</option>
                <option>Domicilios</option>
                <option>Otros</option>
              </select>
              <input
                type="number"
                inputMode="numeric"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="Valor COP"
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#0C5894]"
              />
            </div>
            <button type="submit" className="w-full bg-[#0C5894] text-white font-bold text-sm py-2.5 rounded-lg">
              Guardar gasto
            </button>
          </form>

          <div className="space-y-2">
            {expenses.length === 0 ? (
              <p className="text-center text-xs text-slate-500 py-6">Sin gastos registrados.</p>
            ) : (
              expenses.map((ex) => (
                <div key={ex.id} className="bg-white rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-slate-800">{ex.description}</p>
                    <p className="text-[11px] text-slate-500">{ex.category} · {new Date(ex.createdAt).toLocaleTimeString('es-CO')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-red-600">-{formatPriceCOP(ex.amount)}</span>
                    <button type="button" onClick={() => deleteExpense(ex.id)} className="text-slate-400 hover:text-red-600 p-1">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {view === 'closing' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h2 className="font-bold text-base text-[#0C5894]">Cierre de caja (Fin del día)</h2>
            <div className="space-y-1.5 text-sm">
              {Object.entries(salesByMethod).length === 0 ? (
                <p className="text-xs text-slate-500">Sin cobros registrados hoy.</p>
              ) : (
                Object.entries(salesByMethod).map(([m, val]) => (
                  <div key={m} className="flex justify-between">
                    <span className="text-slate-600">{m}</span>
                    <span className="font-bold text-slate-900">{formatPriceCOP(val)}</span>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-slate-200 pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Total ventas cobradas</span>
                <span className="font-bold text-emerald-700">{formatPriceCOP(totalSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total gastos</span>
                <span className="font-bold text-red-600">-{formatPriceCOP(totalExpenses)}</span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-200">
                <span className="text-slate-900">Neto en caja</span>
                <span className="text-[#0C5894]">{formatPriceCOP(totalSales - totalExpenses)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Left Slide-Over Drawer (filters properly by role & tab!) */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              key="pos-drawer-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/45"
            />
            <motion.aside
              key="pos-drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="fixed left-0 top-0 bottom-0 z-50 w-[285px] max-w-[85vw] bg-white shadow-2xl flex flex-col"
            >
              <div className="p-4 flex items-center justify-between gap-2 border-b border-slate-100">
                <div className="flex items-center gap-3 min-w-0">
                  <img src="/logo.png?v=2" alt="" className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-700 truncate">{auth.user?.name || auth.user?.email}</p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0C5894]">
                      {isAdmin ? <><ShieldCheck size={12} /> ADMINISTRACIÓN</> : 'MESERO'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="p-2 text-[#0C5894] hover:bg-slate-100 rounded-lg"
                >
                  <LogOut size={20} />
                </button>
              </div>

              {/* Dual Pill Switcher: Admin sees both; Waiter sees ONLY Menús de Caja */}
              {isAdmin ? (
                <div className="p-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('caja')}
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-colors ${
                      drawerTab === 'caja'
                        ? 'border-[#0C5894] bg-[#0C5894]/10 text-[#0C5894]'
                        : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    MENÚS DE CAJA
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('admin')}
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-colors ${
                      drawerTab === 'admin'
                        ? 'border-[#0C5894] bg-[#0C5894]/10 text-[#0C5894]'
                        : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    ADMINISTRACIÓN
                  </button>
                </div>
              ) : (
                <div className="px-3 pt-3 pb-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0C5894] px-2">
                    Menús de caja · Pedidos
                  </p>
                </div>
              )}

              <nav className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5 text-sm">
                {visibleNavItems.map(({ id, label, Icon, badge }) => {
                  const active = view === id
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => { setView(id); setDrawerOpen(false) }}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-left transition-colors ${
                        active ? 'bg-[#0C5894]/12 text-[#0C5894] font-bold' : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={19} className={active ? 'text-[#0C5894]' : 'text-[#0C5894]/80'} />
                        <span>{label}</span>
                      </span>
                      {badge !== null && <span className="text-xs font-bold text-[#0C5894]">{badge}</span>}
                    </button>
                  )
                })}
                <div className="border-t border-slate-100 mt-2 pt-2">
                  <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-slate-600 hover:bg-slate-100 text-sm"
                  >
                    <ExternalLink size={18} className="text-[#0C5894]" />
                    <span>Ver web de clientes</span>
                  </a>
                </div>
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Order Summary Bottom Sheet */}
      <AnimatePresence>
        {summaryOpen && (
          <>
            <motion.div
              key="sum-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSummaryOpen(false)}
              className="fixed inset-0 z-40 bg-black/50"
            />
            <motion.div
              key="sum-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed left-0 right-0 bottom-0 z-50 max-h-[90dvh] bg-white rounded-t-2xl shadow-2xl flex flex-col"
            >
              <div className="px-4 py-3 bg-[#0C5894] text-white rounded-t-2xl flex items-center justify-between shrink-0">
                <h2 className="font-bold text-sm">Resumen de la orden ({cartCount})</h2>
                <button type="button" onClick={() => setSummaryOpen(false)} className="p-1"><X size={20} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {cart.length === 0 ? (
                  <p className="text-center text-sm text-slate-500 py-8">Toca un plato para agregarlo a la orden.</p>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {cart.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm text-slate-800 truncate">{item.name}</p>
                            <p className="text-xs text-[#0C5894] font-semibold">{formatPriceCOP(item.price * item.qty)}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.qty - 1)}
                              className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center text-[#0C5894]"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="w-6 text-center text-sm font-bold">{item.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.qty + 1)}
                              className="w-8 h-8 rounded-lg border border-slate-300 flex items-center justify-center text-[#0C5894]"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'En mesa', Icon: Utensils },
                        { id: 'Para llevar', Icon: ShoppingBag },
                        { id: 'Domicilio', Icon: Bike },
                      ].map(({ id, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setOrderMode(id)}
                          className={`py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 ${
                            orderMode === id ? 'bg-[#0C5894] text-white border-[#0C5894]' : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <Icon size={15} /> {id}
                        </button>
                      ))}
                    </div>

                    {orderMode === 'En mesa' && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-600 shrink-0">Mesa:</span>
                        <select
                          value={tableNum}
                          onChange={(e) => setTableNum(e.target.value)}
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          {TABLES.map((t) => <option key={t} value={t}>Mesa {t}</option>)}
                        </select>
                      </div>
                    )}

                    {orderMode === 'Domicilio' && (
                      <div className="space-y-2">
                        <select
                          value={zoneId}
                          onChange={(e) => setZoneId(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                        >
                          {zones.map((z) => (
                            <option key={z.id} value={z.id}>{z.name} ({formatPriceCOP(z.fee)})</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Dirección exacta"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nombre del cliente (opcional)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                      >
                        {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => setPaidNow((v) => !v)}
                        className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                          paidNow ? 'bg-emerald-50 border-emerald-400 text-emerald-700' : 'bg-amber-50 border-amber-400 text-amber-800'
                        }`}
                      >
                        {paidNow ? 'Cobrado ahora' : 'Cuenta abierta'}
                      </button>
                    </div>

                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Notas para cocina (opcional)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />

                    <div className="border-t border-slate-200 pt-3 flex items-center justify-between text-base font-bold">
                      <span>Total a pagar</span>
                      <span className="text-[#0C5894]">{formatPriceCOP(cartTotal)} COP</span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setCart([])}
                        className="px-4 py-3 rounded-xl border border-slate-300 text-slate-600 font-bold text-sm"
                      >
                        Vaciar
                      </button>
                      <button
                        type="button"
                        disabled={submittingOrder}
                        onClick={submitPosOrder}
                        className="flex-1 bg-[#0C5894] text-white font-bold text-sm py-3 rounded-xl disabled:opacity-60"
                      >
                        {submittingOrder ? 'Guardando…' : 'Registrar orden'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Cuenta de la Mesa Modal (shows exact Total a pagar for waiters) */}
      <AnimatePresence>
        {tableDetailNum && (
          <>
            <motion.div
              key="td-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTableDetailNum(null)}
              className="fixed inset-0 z-40 bg-black/50"
            />
            <motion.div
              key="td-modal"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="fixed left-4 right-4 top-1/2 -translate-y-1/2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[400px] max-h-[85dvh] z-50 bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#0C5894] text-white flex items-center justify-between">
                <h2 className="font-bold text-sm">Cuenta · Mesa {tableDetailNum}</h2>
                <button type="button" onClick={() => setTableDetailNum(null)}><X size={18} /></button>
              </div>
              <div className="p-4 overflow-y-auto space-y-3 text-xs">
                {detailOrders.map((o) => (
                  <div key={o.id} className="border-b border-slate-100 pb-2.5 space-y-1">
                    <div className="flex justify-between font-bold text-slate-700">
                      <span>{o.id} ({o.paymentStatus === 'PAID' ? 'Pagado' : 'Por cobrar'})</span>
                      <span>{formatPriceCOP(o.total)}</span>
                    </div>
                    {(o.items || []).map((it) => (
                      <div key={it.id} className="flex justify-between text-slate-500">
                        <span>{it.qty}x {it.name}</span>
                        <span>{formatPriceCOP(it.lineTotal)}</span>
                      </div>
                    ))}
                  </div>
                ))}
                <div className="pt-1 flex justify-between text-base font-bold">
                  <span>Total de la mesa</span>
                  <span className="text-[#0C5894]">{formatPriceCOP(detailTotal)} COP</span>
                </div>
                {detailUnpaidTotal > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                    <p className="font-bold text-amber-900">
                      Por cobrar: {formatPriceCOP(detailUnpaidTotal)} COP
                    </p>
                    <div className="flex gap-2">
                      <select
                        value={tablePayMethod}
                        onChange={(e) => setTablePayMethod(e.target.value)}
                        className="rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs font-semibold"
                      >
                        {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => collectWholeTable(detailOrders, tablePayMethod)}
                        className="flex-1 bg-emerald-600 text-white font-bold py-2 rounded-lg text-xs"
                      >
                        Cobrar mesa
                      </button>
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setTableNum(tableDetailNum)
                    setOrderMode('En mesa')
                    setTableDetailNum(null)
                    setView('quick')
                  }}
                  className="w-full bg-[#0C5894] text-white font-bold py-2.5 rounded-xl text-xs"
                >
                  + Agregar más platos a Mesa {tableDetailNum}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Quick Table Picker Modal */}
      <AnimatePresence>
        {tablePickerOpen && (
          <>
            <motion.div
              key="tp-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTablePickerOpen(false)}
              className="fixed inset-0 z-40 bg-black/50"
            />
            <motion.div
              key="tp-modal"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="fixed left-4 right-4 top-1/2 -translate-y-1/2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[340px] z-50 bg-white rounded-2xl p-4 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm text-[#0C5894]">Seleccionar mesa</h2>
                <button type="button" onClick={() => setTablePickerOpen(false)}><X size={18} /></button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {TABLES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => { setTableNum(t); setOrderMode('En mesa'); setTablePickerOpen(false) }}
                    className={`py-3 rounded-xl border text-sm font-bold ${
                      tableNum === t ? 'bg-[#0C5894] text-white border-[#0C5894]' : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="pos-toast"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5 whitespace-nowrap ${
              toast.tone === 'err' ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
            }`}
          >
            <CheckCircle2 size={14} /> {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
