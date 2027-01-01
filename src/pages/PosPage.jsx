import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Menu, X, Timer, CloudCheck, RefreshCw, LogOut, Store, ClipboardList,
  ShoppingBag, PackageCheck, BarChart3, Wallet, CalendarDays, Flag,
  Search, Plus, Minus, Trash2, ArrowUp, Utensils, Bike, ExternalLink,
  CheckCircle2, Lock, Loader2, Users, UserPlus, ShieldCheck, WifiOff, CloudUpload,
} from 'lucide-react'
import { categories, menu as staticMenu } from '@/data/menu'
import { zones } from '@/data/zones'
import { business } from '@/data/business'
import { formatPriceCOP } from '@/utils/whatsapp'

const THEME_DARK = '#0B0A09'
const PAYMENT_METHODS = ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia']
const TABLES = Array.from({ length: 12 }, (_, i) => String(i + 1))

const POS_SESSION_KEY = 'abuela_pos_session_v1'
const POS_CACHE_KEY = 'abuela_pos_cache_v1'
const POS_QUEUE_KEY = 'abuela_pos_offline_queue_v1'

function readLocalJson(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeLocalJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors
  }
}

function removeLocalKey(key) {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage errors
  }
}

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
  const [auth, setAuth] = useState({ checked: false, authenticated: false, user: null })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  const userRole = auth.user?.role
  const isAdmin = userRole === 'admin'

  const [menuItems, setMenuItems] = useState(staticMenu)
  const [orders, setOrders] = useState([])
  const [bookings, setBookings] = useState([])
  const [expenses, setExpenses] = useState([])
  const [staffUsers, setStaffUsers] = useState([])
  const [syncing, setSyncing] = useState(false)
  const [lastSynced, setLastSynced] = useState(null)
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const [offlineQueue, setOfflineQueue] = useState(() => {
    const saved = readLocalJson(POS_QUEUE_KEY, [])
    return Array.isArray(saved) ? saved : []
  })
  const [toast, setToast] = useState(null)
  const syncingQueueRef = useRef(false)

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerTab, setDrawerTab] = useState('caja')
  const [view, setView] = useState('quick')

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

  const [expDesc, setExpDesc] = useState('')
  const [expCat, setExpCat] = useState('Insumos')
  const [expAmount, setExpAmount] = useState('')

  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserPass, setNewUserPass] = useState('')
  const [newUserRole, setNewUserRole] = useState('mesero')
  const [creatingUser, setCreatingUser] = useState(false)

  const showToast = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone })
    window.setTimeout(() => setToast(null), 2800)
  }, [])

  // Manifest y color de barra oscuro igual que la página web original
  useEffect(() => {
    const manifestLink = document.querySelector('link[rel="manifest"]')
    const prevManifest = manifestLink?.getAttribute('href')
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    const prevTheme = themeMeta?.getAttribute('content')
    const prevTitle = document.title

    if (manifestLink) manifestLink.setAttribute('href', '/manifest-pos.webmanifest')
    if (themeMeta) themeMeta.setAttribute('content', THEME_DARK)
    document.title = 'Delicias De la Abuela'

    return () => {
      if (manifestLink && prevManifest) manifestLink.setAttribute('href', prevManifest)
      if (themeMeta && prevTheme) themeMeta.setAttribute('content', prevTheme)
      document.title = prevTitle
    }
  }, [])

  const loadDataForRole = useCallback(async (role) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false)
      const cached = readLocalJson(POS_CACHE_KEY)
      if (cached) {
        if (Array.isArray(cached.menuItems) && cached.menuItems.length) setMenuItems(cached.menuItems)
        if (Array.isArray(cached.orders)) setOrders(cached.orders)
        if (Array.isArray(cached.bookings)) setBookings(cached.bookings)
      }
      return
    }
    setSyncing(true)
    const endpoint = role === 'admin' ? '/api/admin/overview' : '/api/pos/overview'
    try {
      const resp = await fetch(endpoint, { credentials: 'include' })
      if (resp.status === 401) {
        removeLocalKey(POS_SESSION_KEY)
        removeLocalKey(POS_CACHE_KEY)
        setAuth({ checked: true, authenticated: false, user: null })
        return
      }
      if (!resp.ok) return
      const json = await resp.json()
      setIsOnline(true)
      if (Array.isArray(json.menu)) setMenuItems(json.menu)
      if (Array.isArray(json.orders)) setOrders(json.orders)
      if (Array.isArray(json.bookings)) setBookings(json.bookings)
      writeLocalJson(POS_CACHE_KEY, {
        menuItems: Array.isArray(json.menu) ? json.menu : staticMenu,
        orders: Array.isArray(json.orders) ? json.orders : [],
        bookings: Array.isArray(json.bookings) ? json.bookings : [],
        savedAt: Date.now(),
      })
      if (role === 'admin') {
        if (Array.isArray(json.expenses)) setExpenses(json.expenses)
        if (Array.isArray(json.users)) setStaffUsers(json.users)
      }
      setLastSynced(new Date())
    } catch {
      setIsOnline(false)
      const cached = readLocalJson(POS_CACHE_KEY)
      if (cached) {
        if (Array.isArray(cached.menuItems) && cached.menuItems.length) setMenuItems(cached.menuItems)
        if (Array.isArray(cached.orders)) setOrders(cached.orders)
        if (Array.isArray(cached.bookings)) setBookings(cached.bookings)
      }
      showToast('Modo sin conexión activo', 'err')
    } finally {
      setSyncing(false)
    }
  }, [showToast])

  const syncOfflineQueue = useCallback(async (roleOverride) => {
    if (syncingQueueRef.current) return 0
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0
    const currentQueue = readLocalJson(POS_QUEUE_KEY, [])
    if (!Array.isArray(currentQueue) || currentQueue.length === 0) return 0

    syncingQueueRef.current = true
    setSyncing(true)
    let syncedCount = 0
    const remaining = []

    for (let i = 0; i < currentQueue.length; i += 1) {
      const entry = currentQueue[i]
      try {
        const resp = await fetch('/api/admin/pos-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(entry.payload),
        })
        if (resp.ok) {
          syncedCount += 1
        } else if (resp.status === 401) {
          remaining.push(...currentQueue.slice(i))
          showToast('Inicia sesión para sincronizar órdenes pendientes', 'err')
          break
        } else {
          remaining.push(entry)
        }
      } catch {
        setIsOnline(false)
        remaining.push(...currentQueue.slice(i))
        break
      }
    }

    writeLocalJson(POS_QUEUE_KEY, remaining)
    setOfflineQueue(remaining)
    syncingQueueRef.current = false
    setSyncing(false)

    if (syncedCount > 0) {
      setIsOnline(true)
      showToast(`${syncedCount} ${syncedCount === 1 ? 'orden sincronizada' : 'órdenes sincronizadas'} con el servidor`)
      const targetRole = roleOverride || userRole
      if (targetRole) await loadDataForRole(targetRole)
    }
    return syncedCount
  }, [loadDataForRole, showToast, userRole])

  const refreshData = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false)
      showToast('Sin conexión · Los pedidos se guardan en el celular', 'err')
      return
    }
    await syncOfflineQueue()
    if (userRole) await loadDataForRole(userRole)
  }, [userRole, loadDataForRole, syncOfflineQueue, showToast])

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      showToast('Conexión recuperada · Sincronizando…')
      if (auth.authenticated && userRole) {
        syncOfflineQueue(userRole).then((count) => {
          if (!count) loadDataForRole(userRole)
        })
      }
    }
    const handleOffline = () => {
      setIsOnline(false)
      showToast('Sin conexión · Puedes seguir tomando pedidos', 'err')
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [auth.authenticated, userRole, syncOfflineQueue, loadDataForRole, showToast])

  useEffect(() => {
    let active = true
    const restoreOfflineSession = () => {
      const savedSession = readLocalJson(POS_SESSION_KEY)
      const savedCache = readLocalJson(POS_CACHE_KEY)
      if (savedCache) {
        if (Array.isArray(savedCache.menuItems) && savedCache.menuItems.length) setMenuItems(savedCache.menuItems)
        if (Array.isArray(savedCache.orders)) setOrders(savedCache.orders)
        if (Array.isArray(savedCache.bookings)) setBookings(savedCache.bookings)
      }
      if (savedSession && savedSession.role) {
        setAuth({ checked: true, authenticated: true, user: savedSession })
      } else {
        setAuth({ checked: true, authenticated: false, user: null })
      }
    }

    async function initAuth() {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false)
        if (active) restoreOfflineSession()
        return
      }
      try {
        const r = await fetch('/api/auth/me', { credentials: 'include' })
        const json = await r.json()
        if (!active) return
        setIsOnline(true)
        if (json.authenticated && json.user) {
          const minimalUser = {
            id: json.user.id,
            name: json.user.name,
            email: json.user.email,
            role: json.user.role,
          }
          writeLocalJson(POS_SESSION_KEY, minimalUser)
          setAuth({ checked: true, authenticated: true, user: minimalUser })
          const synced = await syncOfflineQueue(minimalUser.role)
          if (!synced) await loadDataForRole(minimalUser.role)
        } else {
          removeLocalKey(POS_SESSION_KEY)
          removeLocalKey(POS_CACHE_KEY)
          setAuth({ checked: true, authenticated: false, user: null })
        }
      } catch {
        if (!active) return
        setIsOnline(false)
        restoreOfflineSession()
      }
    }
    initAuth()
    return () => { active = false }
  }, [loadDataForRole, syncOfflineQueue])

  const handleLogin = async (e) => {
    e.preventDefault()
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLoginError('Necesitas conexión a internet solo la primera vez para iniciar sesión.')
      return
    }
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
        const rawUser = json.user || { email, name: email, role: 'mesero' }
        const nextUser = {
          id: rawUser.id,
          name: rawUser.name,
          email: rawUser.email,
          role: rawUser.role,
        }
        writeLocalJson(POS_SESSION_KEY, nextUser)
        setIsOnline(true)
        setAuth({ checked: true, authenticated: true, user: nextUser })
        setDrawerTab('caja')
        setView('quick')
        const synced = await syncOfflineQueue(nextUser.role)
        if (!synced) await loadDataForRole(nextUser.role)
      }
    } catch {
      setLoginError('Error de conexión con el servidor.')
    } finally {
      setLoggingIn(false)
    }
  }

  const handleLogout = async () => {
    try {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
      }
    } catch {
      // Ignore network errors on logout
    }
    removeLocalKey(POS_SESSION_KEY)
    removeLocalKey(POS_CACHE_KEY)
    setAuth({ checked: true, authenticated: false, user: null })
    setOrders([])
    setExpenses([])
    setStaffUsers([])
    setDrawerOpen(false)
  }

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

  const queueOrderOffline = useCallback((payload) => {
    const localId = `OFF-${Date.now().toString(36).toUpperCase().slice(-6)}`
    const createdAt = new Date().toISOString()
    const localItems = cart.map((i) => ({
      id: i.id,
      name: i.name,
      price: i.price,
      qty: i.qty,
      lineTotal: i.price * i.qty,
    }))
    const localOrder = {
      id: localId,
      pendingSync: true,
      channel: 'pos',
      mode: payload.mode,
      status: 'PENDING',
      paymentStatus: payload.paid ? 'PAID' : 'UNPAID',
      paymentMethod: payload.paymentMethod,
      customer: {
        name: payload.customerName,
        table: payload.table,
        address: payload.address,
      },
      items: localItems,
      subtotal: cartSubtotal,
      deliveryFee,
      total: cartTotal,
      notes: payload.notes,
      createdBy: auth.user?.name || auth.user?.email || 'Personal',
      createdAt,
    }
    const nextQueue = [{ localId, createdAt, payload, localOrder }, ...readLocalJson(POS_QUEUE_KEY, [])]
    writeLocalJson(POS_QUEUE_KEY, nextQueue)
    setOfflineQueue(nextQueue)
    setCart([])
    setCustomerName('')
    setAddress('')
    setNotes('')
    setSummaryOpen(false)
    showToast(`Guardado sin conexión (${localId}) · Total ${formatPriceCOP(cartTotal)}`)
  }, [auth.user, cart, cartSubtotal, cartTotal, deliveryFee, showToast])

  const submitPosOrder = async () => {
    if (cart.length === 0) return
    const payload = {
      mode: orderMode,
      table: orderMode === 'En mesa' ? tableNum : '',
      customerName: customerName.trim() || (orderMode === 'En mesa' ? `Mesa ${tableNum}` : 'Cliente en caja'),
      zoneId: orderMode === 'Domicilio' ? zoneId : '',
      address: address.trim(),
      paymentMethod,
      paid: paidNow,
      notes: notes.trim(),
      items: cart.map((i) => ({ id: i.id, qty: i.qty })),
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false)
      queueOrderOffline(payload)
      return
    }

    setSubmittingOrder(true)
    try {
      const resp = await fetch('/api/admin/pos-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      })
      const json = await resp.json()
      if (!resp.ok) {
        showToast(json?.error || 'Error al registrar orden', 'err')
        return
      }
      setIsOnline(true)
      showToast(`Orden ${json.order.id} · Total ${formatPriceCOP(json.order.total)}`)
      setCart([])
      setCustomerName('')
      setAddress('')
      setNotes('')
      setSummaryOpen(false)
      await refreshData()
    } catch {
      setIsOnline(false)
      queueOrderOffline(payload)
    } finally {
      setSubmittingOrder(false)
    }
  }

  const advanceOrderStatus = async (order) => {
    if (order.pendingSync) {
      showToast('Esta orden se sincronizará al volver el internet', 'err')
      return
    }
    const next = NEXT_STATUS[order.status]
    if (!next) return
    try {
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
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para actualizar estado', 'err')
    }
  }

  const markOrderPaid = async (order, method = 'Efectivo') => {
    if (order.pendingSync) {
      showToast('Espera a que vuelva el internet para cobrar en servidor', 'err')
      return
    }
    try {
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
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para registrar el cobro', 'err')
    }
  }

  const collectWholeTable = async (tOrders, method) => {
    const unpaid = tOrders.filter((o) => o.paymentStatus !== 'PAID' && !o.pendingSync)
    if (unpaid.length === 0) {
      showToast('Las órdenes pendientes se cobrarán al volver el internet', 'err')
      return
    }
    try {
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
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para cobrar la mesa', 'err')
    }
  }

  const toggleAvailability = async (item) => {
    const next = !(item.available !== false)
    try {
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
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para actualizar inventario', 'err')
    }
  }

  const addExpense = async (e) => {
    e.preventDefault()
    const amount = Number(expAmount)
    if (!expDesc.trim() || !amount || amount <= 0) {
      showToast('Ingresa concepto y valor válido', 'err')
      return
    }
    try {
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
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para registrar gastos', 'err')
    }
  }

  const deleteExpense = async (id) => {
    try {
      const resp = await fetch(`/api/admin/expenses/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (resp.ok) {
        showToast('Gasto eliminado')
        await refreshData()
      }
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para eliminar gastos', 'err')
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
      setIsOnline(false)
      showToast('Requiere conexión para crear usuarios', 'err')
    } finally {
      setCreatingUser(false)
    }
  }

  const toggleUserActive = async (u) => {
    try {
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
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para actualizar usuarios', 'err')
    }
  }

  const deleteStaffUser = async (u) => {
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (resp.ok) {
        showToast(`Usuario ${u.name} eliminado`)
        await refreshData()
      }
    } catch {
      setIsOnline(false)
      showToast('Requiere conexión para eliminar usuarios', 'err')
    }
  }

  const filteredDishes = useMemo(() => {
    const q = query.trim().toLowerCase()
    return menuItems.filter((item) => {
      const catOk = q ? true : (activeCat === 'all' || item.category === activeCat)
      const qOk = !q || item.name.toLowerCase().includes(q) || item.id === q
      return catOk && qOk
    })
  }, [menuItems, activeCat, query])

  const allOrders = useMemo(
    () => [...offlineQueue.map((q) => q.localOrder), ...orders],
    [offlineQueue, orders]
  )

  const activeOrders = allOrders.filter((o) => o.status === 'PENDING' || o.status === 'PREPARING' || o.status === 'READY')
  const onlineOrders = allOrders.filter((o) => o.channel !== 'pos')
  const openTableOrders = useMemo(() => {
    const map = {}
    allOrders.forEach((o) => {
      if (o.mode === 'En mesa' && o.customer?.table && o.status !== 'DELIVERED' && o.status !== 'CANCELLED') {
        const key = String(o.customer.table)
        map[key] = map[key] || []
        map[key].push(o)
      }
    })
    return map
  }, [allOrders])

  const paidOrders = allOrders.filter((o) => o.paymentStatus === 'PAID')
  const totalSales = paidOrders.reduce((s, o) => s + (o.total || 0), 0)
  const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0)
  const salesByMethod = useMemo(() => {
    const m = {}
    allOrders.forEach((o) => {
      if (o.paymentStatus !== 'PAID') return
      const k = o.paymentMethod || 'Efectivo'
      m[k] = (m[k] || 0) + (o.total || 0)
    })
    return m
  }, [allOrders])

  const topDishes = useMemo(() => {
    const counts = {}
    allOrders.forEach((o) => {
      ;(o.items || []).forEach((it) => {
        counts[it.name] = (counts[it.name] || 0) + (it.qty || 0)
      })
    })
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
  }, [allOrders])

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

  const detailOrders = tableDetailNum ? (openTableOrders[tableDetailNum] || []) : []
  const detailTotal = detailOrders.reduce((s, o) => s + (o.total || 0), 0)
  const detailUnpaidTotal = detailOrders.filter((o) => o.paymentStatus !== 'PAID').reduce((s, o) => s + (o.total || 0), 0)

  if (!auth.checked) {
    return (
      <div className="min-h-dvh bg-[#0B0A09] flex items-center justify-center text-[#D89A52] gap-2 text-sm font-body font-medium">
        <Loader2 size={20} className="animate-spin" /> Cargando Delicias…
      </div>
    )
  }

  // Pantalla de acceso oscura y cálida (misma paleta que la web original)
  if (!auth.authenticated) {
    return (
      <div className="min-h-dvh bg-[#0B0A09] text-[#F6F2EA] flex flex-col">
        <div className="bg-[#11100E] border-b border-[#D89A52]/25 px-4 py-4 flex items-center gap-3 shadow-lg shadow-black/40">
          <img
            src="/logo.png?v=2"
            alt={business.shortName}
            className="w-10 h-10 rounded-full object-cover ring-1 ring-[#D89A52]/40 shrink-0"
          />
          <div>
            <h1 className="font-display font-semibold text-[#F6F2EA] text-base leading-tight">
              Delicias De la Abuela
            </h1>
            <p className="text-[11px] text-[#B8B0A4]">Acceso para meseros y administración</p>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center p-4">
          <form
            onSubmit={handleLogin}
            className="w-full max-w-sm bg-[#151412] rounded-2xl border border-white/10 shadow-2xl shadow-black/60 p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-[#D89A52]">
              <span className="w-9 h-9 rounded-xl bg-[#D89A52]/15 flex items-center justify-center">
                <Lock size={18} />
              </span>
              <h2 className="font-display font-semibold text-lg text-[#F6F2EA]">Acceso del personal</h2>
            </div>
            <p className="text-xs text-[#B8B0A4] leading-relaxed">
              Inicia sesión con tu cuenta de mesero o de administrador. Después del primer ingreso podrás usar la app incluso sin internet.
            </p>
            {!isOnline && (
              <div className="p-2.5 rounded-xl bg-[#D89A52]/15 border border-[#D89A52]/40 text-[#D89A52] text-xs flex items-center gap-2">
                <WifiOff size={15} className="shrink-0" />
                <span>Sin conexión. Necesitas internet una sola vez para iniciar sesión por primera vez en este celular.</span>
              </div>
            )}
            <div className="space-y-1">
              <label htmlFor="pos-email" className="text-[11px] font-body uppercase tracking-wider text-[#B8B0A4]">
                Correo
              </label>
              <input
                id="pos-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu-correo@delicias.co"
                className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-3 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52] focus:ring-2 focus:ring-[#D89A52]/25"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="pos-pass" className="text-[11px] font-body uppercase tracking-wider text-[#B8B0A4]">
                Contraseña
              </label>
              <input
                id="pos-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/15 bg-[#0B0A09] px-3.5 py-3 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52] focus:ring-2 focus:ring-[#D89A52]/25"
              />
            </div>
            {loginError && (
              <div className="p-2.5 rounded-xl bg-red-950/60 border border-red-400/30 text-red-200 text-xs">
                {loginError}
              </div>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full bg-[#D89A52] hover:bg-[#C6863E] text-[#11100E] font-body font-bold text-sm py-3.5 rounded-xl transition-colors disabled:opacity-60 shadow-lg shadow-black/30"
            >
              {loggingIn ? 'Ingresando…' : 'Entrar a la App'}
            </button>
            <a href="/" className="block text-center text-xs text-[#B8B0A4] hover:text-[#D89A52] pt-1 transition-colors">
              ← Ir a la página de clientes
            </a>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="h-dvh w-full bg-[#0B0A09] text-[#F6F2EA] flex flex-col overflow-hidden select-none font-body">
      {/* Barra superior oscura con acento ámbar */}
      <header className="h-14 bg-[#11100E] border-b border-[#D89A52]/25 text-[#F6F2EA] px-3 flex items-center justify-between shrink-0 shadow-lg shadow-black/40 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menú lateral"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#F6F2EA] hover:bg-white/10 active:bg-white/15"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <Timer size={19} className="shrink-0 text-[#D89A52]" />
            <h1 className="font-display font-semibold text-base truncate">{VIEW_TITLES[view] || 'Pedido rápido'}</h1>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-1 rounded-full bg-[#D89A52]/20 text-[#D89A52] border border-[#D89A52]/40">
              <WifiOff size={12} /> Sin internet
            </span>
          )}
          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={refreshData}
              title="Órdenes pendientes por sincronizar"
              className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-[#D89A52] text-[#11100E]"
            >
              <CloudUpload size={12} /> {offlineQueue.length}
            </button>
          )}
          <span className="hidden sm:inline-block text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#D89A52]/15 text-[#D89A52] border border-[#D89A52]/30">
            {isAdmin ? 'Admin' : 'Mesero'}
          </span>
          <button
            type="button"
            onClick={refreshData}
            title={
              !isOnline
                ? 'Sin conexión (guardando en el dispositivo)'
                : lastSynced
                  ? `Sincronizado ${lastSynced.toLocaleTimeString('es-CO')}`
                  : 'Sincronizar'
            }
            aria-label="Sincronizar datos"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#10B981] hover:bg-white/10 active:bg-white/15"
          >
            {syncing ? (
              <RefreshCw size={20} className="animate-spin text-[#D89A52]" />
            ) : !isOnline ? (
              <WifiOff size={19} className="text-[#D89A52]" />
            ) : (
              <CloudCheck size={22} />
            )}
          </button>
        </div>
      </header>

      {/* Vista principal: Pedido rápido */}
      {view === 'quick' && (
        <div className="flex-1 flex flex-col min-h-0 relative">
          {/* Pestañas de categorías */}
          <div className="bg-[#11100E] border-b border-white/10 flex items-center shrink-0">
            <div className="flex-1 flex overflow-x-auto no-scrollbar px-1">
              {categories.filter((c) => c.id !== 'all').map((cat) => {
                const isActive = activeCat === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => { setActiveCat(cat.id); setQuery('') }}
                    className={`relative px-3.5 py-3 text-xs font-bold uppercase tracking-wide whitespace-nowrap transition-colors ${
                      isActive ? 'text-[#D89A52]' : 'text-[#B8B0A4] hover:text-[#F6F2EA]'
                    }`}
                  >
                    {cat.label}
                    {isActive && (
                      <span className="absolute left-2 right-2 bottom-0 h-[3px] bg-[#D89A52] rounded-t" />
                    )}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              onClick={() => { setActiveCat('all'); setQuery('') }}
              title="Ver todos los platos"
              className="px-3 py-3 text-[#D89A52] border-l border-white/10 shrink-0 hover:bg-white/5"
            >
              <Menu size={18} />
            </button>
          </div>

          <div className="flex-1 flex min-h-0">
            {/* Cuadrícula de platos */}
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
                      className={`relative bg-[#151412] rounded-xl border border-white/10 shadow-lg shadow-black/30 overflow-hidden flex flex-col text-center active:scale-[0.97] hover:border-[#D89A52]/40 transition-all ${
                        avail ? '' : 'opacity-45 grayscale'
                      }`}
                    >
                      <div className="relative w-full aspect-[4/3] bg-[#ECE6DA] overflow-hidden">
                        <img src={dish.image} alt={dish.name} loading="lazy" className="w-full h-full object-cover opacity-100" />
                        {inCart && (
                          <span className="absolute top-1.5 right-1.5 min-w-[24px] h-6 px-1.5 rounded-full bg-[#D89A52] text-[#11100E] text-xs font-bold flex items-center justify-center shadow-md">
                            {inCart.qty}
                          </span>
                        )}
                        {!avail && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-red-900/90 border border-red-400/40 text-red-100 text-[10px] font-bold uppercase">
                            Agotado
                          </span>
                        )}
                      </div>
                      <div className="p-2 flex-1 flex flex-col justify-between gap-0.5">
                        <span className="text-[12px] font-bold text-[#F6F2EA] leading-tight line-clamp-2">{dish.name}</span>
                        <span className="text-[12px] font-bold text-[#D89A52]">{formatPriceCOP(dish.price)}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
              {filteredDishes.length === 0 && (
                <div className="text-center py-12 text-[#B8B0A4] text-sm">No se encontraron platos.</div>
              )}
            </div>

            {/* Teclado numérico lateral 0..9 */}
            <aside className="w-[54px] sm:w-[64px] bg-[#11100E] border-l border-white/10 flex flex-col p-1 gap-1 overflow-y-auto shrink-0">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
                const active = multiplier === num
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMultiplier(num === 0 ? 1 : num)}
                    className={`flex-1 min-h-[38px] rounded-lg border text-sm font-bold transition-colors ${
                      active
                        ? 'bg-[#D89A52] border-[#D89A52] text-[#11100E] shadow-sm'
                        : 'bg-[#151412] border-white/10 text-[#F6F2EA] active:bg-[#D89A52]/20'
                    }`}
                  >
                    {num}
                  </button>
                )
              })}
              <div className="text-center text-[10px] font-bold text-[#D89A52] py-0.5">x{multiplier}</div>
            </aside>
          </div>

          {/* Botón flotante de Mesas */}
          <button
            type="button"
            onClick={() => setTablePickerOpen(true)}
            title="Seleccionar mesa"
            className="absolute left-3 bottom-[114px] w-12 h-12 rounded-full bg-[#D89A52] text-[#11100E] shadow-xl shadow-black/60 flex flex-col items-center justify-center active:scale-95 transition-transform z-20"
          >
            <Store size={19} />
            <span className="text-[8px] font-bold leading-none mt-0.5">M{tableNum}</span>
          </button>

          {/* Barra inferior de búsqueda */}
          <div className="bg-[#11100E] border-t border-white/10 px-2.5 py-2 flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-[#D89A52] text-[#11100E] flex items-center justify-center shrink-0">
              <Search size={18} />
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ingrese el nombre del plato..."
              className="flex-1 bg-transparent border-b border-white/20 focus:border-[#D89A52] py-1.5 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/60 outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="w-8 h-8 rounded-full border border-white/20 text-[#B8B0A4] hover:text-[#F6F2EA] flex items-center justify-center"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Barra fija inferior de resumen (ámbar como la web original) */}
          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="h-14 bg-[#D89A52] hover:bg-[#C6863E] text-[#11100E] px-4 flex items-center justify-between font-bold text-sm shrink-0 transition-colors"
          >
            <span>Resumen ({cartCount})</span>
            <span className="flex items-center gap-2">
              <span>Total a pagar: {formatPriceCOP(cartTotal)}</span>
              <ArrowUp size={18} />
            </span>
          </button>
        </div>
      )}

      {/* Órdenes de mesa */}
      {view === 'tables' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <p className="text-xs text-[#B8B0A4]">
            Toca una mesa ocupada para ver el <strong className="text-[#F6F2EA]">total a pagar</strong> y cobrarla, o una libre para abrir pedido.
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
                  className={`rounded-xl p-3 border text-center flex flex-col items-center gap-1 shadow-lg shadow-black/25 ${
                    busy
                      ? 'bg-[#D89A52]/15 border-[#D89A52] text-[#F6F2EA]'
                      : 'bg-[#151412] border-white/10 text-[#B8B0A4] hover:border-[#D89A52]/40'
                  }`}
                >
                  <Utensils size={20} className={busy ? 'text-[#D89A52]' : 'text-[#B8B0A4]'} />
                  <span className="font-bold text-sm text-[#F6F2EA]">Mesa {t}</span>
                  <span className={`text-[11px] font-semibold ${busy ? 'text-[#D89A52]' : 'text-[#10B981]'}`}>
                    {busy ? formatPriceCOP(openSum) : 'Libre'}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Pedidos / Pedidos en línea */}
      {(view === 'orders' || view === 'online') && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {(view === 'online' ? onlineOrders : allOrders).length === 0 ? (
            <div className="bg-[#151412] rounded-xl border border-white/10 p-8 text-center text-sm text-[#B8B0A4]">
              No hay pedidos registrados todavía.
            </div>
          ) : (
            (view === 'online' ? onlineOrders : allOrders).map((o) => (
              <div key={o.id} className="bg-[#151412] rounded-xl border border-white/10 shadow-lg shadow-black/30 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#D89A52] flex items-center gap-1.5 flex-wrap">
                      <span>{o.id} · {o.customer?.name}</span>
                      {o.pendingSync && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#D89A52]/20 text-[#D89A52] border border-[#D89A52]/40">
                          Pendiente de sincronizar
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#B8B0A4]">
                      {o.mode}{o.customer?.table ? ` · Mesa ${o.customer.table}` : ''} · {o.paymentMethod}
                      {o.createdBy ? ` · por ${o.createdBy}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#F6F2EA]">{formatPriceCOP(o.total)}</p>
                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      o.paymentStatus === 'PAID'
                        ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                        : 'bg-[#D89A52]/15 text-[#D89A52] border-[#D89A52]/30'
                    }`}>
                      {o.paymentStatus === 'PAID' ? 'Pagado' : 'Total por cobrar'}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-[#B8B0A4] border-t border-white/10 pt-2 space-y-0.5">
                  {(o.items || []).map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span className="text-[#F6F2EA]">{it.qty}x {it.name}</span>
                      <span>{formatPriceCOP(it.lineTotal)}</span>
                    </div>
                  ))}
                  {o.notes && <p className="italic text-[#B8B0A4]/80 pt-1">Nota: {o.notes}</p>}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-[#0B0A09] border border-white/10 text-[#F6F2EA]">
                    {STATUS_LABEL[o.status] || o.status}
                  </span>
                  {!o.pendingSync && NEXT_STATUS[o.status] && (
                    <button
                      type="button"
                      onClick={() => advanceOrderStatus(o)}
                      className="flex-1 bg-[#D89A52] hover:bg-[#C6863E] text-[#11100E] text-xs font-bold px-3 py-1.5 rounded-lg"
                    >
                      Pasar a {STATUS_LABEL[NEXT_STATUS[o.status]]}
                    </button>
                  )}
                  {!o.pendingSync && o.paymentStatus !== 'PAID' && (
                    <button
                      type="button"
                      onClick={() => markOrderPaid(o, o.paymentMethod || 'Efectivo')}
                      className="bg-[#10B981] hover:bg-[#0EA472] text-white text-xs font-bold px-3 py-1.5 rounded-lg"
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
            <div className="bg-[#151412] rounded-xl border border-white/10 p-8 text-center text-sm text-[#B8B0A4]">
              No hay reservas registradas.
            </div>
          ) : (
            bookings.map((b) => (
              <div key={b.id} className="bg-[#151412] rounded-xl border border-white/10 p-3.5 flex justify-between gap-3">
                <div>
                  <p className="font-bold text-sm text-[#F6F2EA]">{b.name} ({b.guests} pers.)</p>
                  <p className="text-xs text-[#B8B0A4]">{b.id} · {b.phone || 'Sin teléfono'}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-sm text-[#F6F2EA]">{b.date}</p>
                  <p className="text-xs text-[#D89A52] font-semibold">{b.time}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SOLO ADMIN: Empleados y roles */}
      {view === 'users' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <form onSubmit={createStaffUser} className="bg-[#151412] rounded-xl border border-white/10 p-4 space-y-3 shadow-lg shadow-black/30">
            <div className="flex items-center gap-2 text-[#D89A52]">
              <UserPlus size={18} />
              <h2 className="font-display font-semibold text-sm text-[#F6F2EA]">Crear usuario de mesero o administrador</h2>
            </div>
            <input
              type="text"
              required
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="Nombre completo (ej. María Pérez)"
              className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52]"
            />
            <input
              type="email"
              required
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              placeholder="Correo (ej. maria@delicias.co)"
              className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="password"
                required
                minLength={6}
                value={newUserPass}
                onChange={(e) => setNewUserPass(e.target.value)}
                placeholder="Contraseña (mín. 6 caracteres)"
                className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52]"
              />
              <select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F6F2EA] outline-none focus:border-[#D89A52]"
              >
                <option value="mesero">Mesero (solo pedidos y totales)</option>
                <option value="admin">Administrador (acceso total)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingUser}
              className="w-full bg-[#D89A52] hover:bg-[#C6863E] text-[#11100E] font-bold text-sm py-2.5 rounded-lg disabled:opacity-60"
            >
              {creatingUser ? 'Creando usuario…' : 'Crear usuario'}
            </button>
            <p className="text-[11px] text-[#B8B0A4]">
              Los meseros únicamente pueden tomar pedidos, manejar mesas, actualizar estados y ver el <strong className="text-[#F6F2EA]">total a pagar</strong>. No pueden ver informes, gastos, cierre de caja ni crear usuarios.
            </p>
          </form>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#B8B0A4] px-1">
              Personal registrado ({staffUsers.length})
            </h3>
            {staffUsers.length === 0 ? (
              <div className="bg-[#151412] rounded-xl border border-white/10 p-6 text-center text-xs text-[#B8B0A4]">
                Aún no has creado meseros. Usa el formulario de arriba para agregar el primero.
              </div>
            ) : (
              staffUsers.map((u) => {
                const active = u.active !== false
                return (
                  <div key={u.id} className="bg-[#151412] rounded-xl border border-white/10 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#F6F2EA] truncate">{u.name}</p>
                      <p className="text-xs text-[#B8B0A4] truncate">{u.email}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                          u.role === 'admin'
                            ? 'bg-[#D89A52]/15 text-[#D89A52] border-[#D89A52]/30'
                            : 'bg-white/10 text-[#F6F2EA] border-white/20'
                        }`}>
                          {u.role === 'admin' ? 'Administrador' : 'Mesero'}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          active
                            ? 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30'
                            : 'bg-red-950/60 text-red-300 border-red-400/30'
                        }`}>
                          {active ? 'Activo' : 'Desactivado'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u)}
                        className="px-2.5 py-1.5 rounded-lg border border-white/20 text-[11px] font-bold text-[#F6F2EA] hover:bg-white/10"
                      >
                        {active ? 'Pausar' : 'Activar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStaffUser(u)}
                        aria-label={`Eliminar ${u.name}`}
                        className="p-2 rounded-lg text-[#B8B0A4] hover:text-red-400 hover:bg-red-950/40"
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

      {/* SOLO ADMIN: Inventario */}
      {view === 'inventory' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {menuItems.map((item) => {
            const avail = item.available !== false
            return (
              <div key={item.id} className="bg-[#151412] rounded-xl border border-white/10 p-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img src={item.image} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0 bg-[#ECE6DA]" />
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#F6F2EA] truncate">{item.name}</p>
                    <p className="text-xs text-[#D89A52] font-semibold">{formatPriceCOP(item.price)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAvailability(item)}
                  className={`shrink-0 px-3 py-2 rounded-lg text-xs font-bold border ${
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
      )}

      {/* SOLO ADMIN: Informe */}
      {view === 'report' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-[#151412] rounded-xl border border-white/10 p-4">
              <p className="text-[11px] text-[#B8B0A4]">Ventas cobradas</p>
              <p className="text-lg font-display font-bold text-[#D89A52] mt-1">{formatPriceCOP(totalSales)}</p>
            </div>
            <div className="bg-[#151412] rounded-xl border border-white/10 p-4">
              <p className="text-[11px] text-[#B8B0A4]">Total pedidos</p>
              <p className="text-lg font-display font-bold text-[#F6F2EA] mt-1">{allOrders.length}</p>
            </div>
            <div className="bg-[#151412] rounded-xl border border-white/10 p-4">
              <p className="text-[11px] text-[#B8B0A4]">Gastos registrados</p>
              <p className="text-lg font-display font-bold text-red-400 mt-1">{formatPriceCOP(totalExpenses)}</p>
            </div>
            <div className="bg-[#151412] rounded-xl border border-white/10 p-4">
              <p className="text-[11px] text-[#B8B0A4]">Balance neto</p>
              <p className="text-lg font-display font-bold text-[#10B981] mt-1">{formatPriceCOP(totalSales - totalExpenses)}</p>
            </div>
          </div>
          <div className="bg-[#151412] rounded-xl border border-white/10 p-4 space-y-2">
            <h2 className="font-display font-semibold text-sm text-[#D89A52]">Platos más vendidos</h2>
            {topDishes.length === 0 ? (
              <p className="text-xs text-[#B8B0A4]">Aún no hay ventas registradas.</p>
            ) : (
              topDishes.map(([name, qty]) => (
                <div key={name} className="flex justify-between text-xs border-b border-white/10 pb-1.5 last:border-0">
                  <span className="font-medium text-[#F6F2EA]">{name}</span>
                  <span className="font-bold text-[#D89A52]">{qty} uds</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SOLO ADMIN: Gastos */}
      {view === 'expenses' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <form onSubmit={addExpense} className="bg-[#151412] rounded-xl border border-white/10 p-4 space-y-3">
            <h2 className="font-display font-semibold text-sm text-[#D89A52]">Registrar gasto de caja</h2>
            <input
              type="text"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Ej. Hielo, verduras, gas..."
              className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F6F2EA] outline-none focus:border-[#D89A52]"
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
                className="rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50 outline-none focus:border-[#D89A52]"
              />
            </div>
            <button type="submit" className="w-full bg-[#D89A52] hover:bg-[#C6863E] text-[#11100E] font-bold text-sm py-2.5 rounded-lg">
              Guardar gasto
            </button>
          </form>

          <div className="space-y-2">
            {expenses.length === 0 ? (
              <p className="text-center text-xs text-[#B8B0A4] py-6">Sin gastos registrados.</p>
            ) : (
              expenses.map((ex) => (
                <div key={ex.id} className="bg-[#151412] rounded-xl border border-white/10 p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#F6F2EA]">{ex.description}</p>
                    <p className="text-[11px] text-[#B8B0A4]">{ex.category} · {new Date(ex.createdAt).toLocaleTimeString('es-CO')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-red-400">-{formatPriceCOP(ex.amount)}</span>
                    <button type="button" onClick={() => deleteExpense(ex.id)} className="text-[#B8B0A4] hover:text-red-400 p-1">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SOLO ADMIN: Fin del día */}
      {view === 'closing' && isAdmin && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="bg-[#151412] rounded-xl border border-white/10 p-4 space-y-3">
            <h2 className="font-display font-semibold text-base text-[#D89A52]">Cierre de caja (Fin del día)</h2>
            <div className="space-y-1.5 text-sm">
              {Object.entries(salesByMethod).length === 0 ? (
                <p className="text-xs text-[#B8B0A4]">Sin cobros registrados hoy.</p>
              ) : (
                Object.entries(salesByMethod).map(([m, val]) => (
                  <div key={m} className="flex justify-between">
                    <span className="text-[#B8B0A4]">{m}</span>
                    <span className="font-bold text-[#F6F2EA]">{formatPriceCOP(val)}</span>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-white/10 pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#B8B0A4]">Total ventas cobradas</span>
                <span className="font-bold text-[#10B981]">{formatPriceCOP(totalSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#B8B0A4]">Total gastos</span>
                <span className="font-bold text-red-400">-{formatPriceCOP(totalExpenses)}</span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-white/10">
                <span className="text-[#F6F2EA]">Neto en caja</span>
                <span className="text-[#D89A52]">{formatPriceCOP(totalSales - totalExpenses)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Menú lateral desplegable oscuro */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              key="pos-drawer-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              key="pos-drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="fixed left-0 top-0 bottom-0 z-50 w-[285px] max-w-[85vw] bg-[#11100E] border-r border-white/10 shadow-2xl flex flex-col"
            >
              <div className="p-4 flex items-center justify-between gap-2 border-b border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                  <img src="/logo.png?v=2" alt="" className="w-11 h-11 rounded-full object-cover ring-1 ring-[#D89A52]/40 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F6F2EA] truncate">{auth.user?.name || auth.user?.email}</p>
                    <p className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D89A52]">
                      {isAdmin ? <><ShieldCheck size={12} /> ADMINISTRACIÓN</> : 'MESERO'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="p-2 text-[#D89A52] hover:bg-white/10 rounded-lg"
                >
                  <LogOut size={20} />
                </button>
              </div>

              {isAdmin ? (
                <div className="p-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('caja')}
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-colors ${
                      drawerTab === 'caja'
                        ? 'border-[#D89A52] bg-[#D89A52] text-[#11100E]'
                        : 'border-white/15 bg-[#151412] text-[#B8B0A4]'
                    }`}
                  >
                    MENÚS DE CAJA
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('admin')}
                    className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-colors ${
                      drawerTab === 'admin'
                        ? 'border-[#D89A52] bg-[#D89A52] text-[#11100E]'
                        : 'border-white/15 bg-[#151412] text-[#B8B0A4]'
                    }`}
                  >
                    ADMINISTRACIÓN
                  </button>
                </div>
              ) : (
                <div className="px-3 pt-3 pb-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#D89A52] px-2">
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
                        active
                          ? 'bg-[#D89A52]/15 text-[#D89A52] font-bold border border-[#D89A52]/30'
                          : 'text-[#F6F2EA] hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={19} className="text-[#D89A52]" />
                        <span>{label}</span>
                      </span>
                      {badge !== null && <span className="text-xs font-bold text-[#D89A52]">{badge}</span>}
                    </button>
                  )
                })}
                <div className="border-t border-white/10 mt-2 pt-2">
                  <a
                    href="/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-[#B8B0A4] hover:text-[#F6F2EA] hover:bg-white/5 text-sm"
                  >
                    <ExternalLink size={18} className="text-[#D89A52]" />
                    <span>Ver web de clientes</span>
                  </a>
                </div>
              </nav>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Hoja inferior: Resumen de la orden */}
      <AnimatePresence>
        {summaryOpen && (
          <>
            <motion.div
              key="sum-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSummaryOpen(false)}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              key="sum-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="fixed left-0 right-0 bottom-0 z-50 max-h-[90dvh] bg-[#151412] border-t border-white/15 rounded-t-2xl shadow-2xl flex flex-col"
            >
              <div className="px-4 py-3.5 bg-[#D89A52] text-[#11100E] rounded-t-2xl flex items-center justify-between shrink-0">
                <h2 className="font-bold text-sm">Resumen de la orden ({cartCount})</h2>
                <button type="button" onClick={() => setSummaryOpen(false)} className="p-1"><X size={20} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {cart.length === 0 ? (
                  <p className="text-center text-sm text-[#B8B0A4] py-8">Toca un plato para agregarlo a la orden.</p>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {cart.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm text-[#F6F2EA] truncate">{item.name}</p>
                            <p className="text-xs text-[#D89A52] font-semibold">{formatPriceCOP(item.price * item.qty)}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.qty - 1)}
                              className="w-8 h-8 rounded-lg border border-white/20 bg-[#0B0A09] flex items-center justify-center text-[#F6F2EA]"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="w-6 text-center text-sm font-bold text-[#F6F2EA]">{item.qty}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.qty + 1)}
                              className="w-8 h-8 rounded-lg border border-white/20 bg-[#0B0A09] flex items-center justify-center text-[#D89A52]"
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
                            orderMode === id
                              ? 'bg-[#D89A52] text-[#11100E] border-[#D89A52]'
                              : 'border-white/15 bg-[#0B0A09] text-[#B8B0A4]'
                          }`}
                        >
                          <Icon size={15} /> {id}
                        </button>
                      ))}
                    </div>

                    {orderMode === 'En mesa' && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#B8B0A4] shrink-0">Mesa:</span>
                        <select
                          value={tableNum}
                          onChange={(e) => setTableNum(e.target.value)}
                          className="flex-1 rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2 text-sm text-[#F6F2EA]"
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
                          className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2 text-sm text-[#F6F2EA]"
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
                          className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nombre del cliente (opcional)"
                      className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2 text-sm text-[#F6F2EA]"
                      >
                        {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => setPaidNow((v) => !v)}
                        className={`rounded-lg border px-3 py-2 text-xs font-bold ${
                          paidNow
                            ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                            : 'bg-[#D89A52]/15 border-[#D89A52]/40 text-[#D89A52]'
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
                      className="w-full rounded-lg border border-white/15 bg-[#0B0A09] px-3 py-2 text-sm text-[#F6F2EA] placeholder-[#B8B0A4]/50"
                    />

                    <div className="border-t border-white/10 pt-3 flex items-center justify-between text-base font-bold">
                      <span className="text-[#F6F2EA]">Total a pagar</span>
                      <span className="text-[#D89A52]">{formatPriceCOP(cartTotal)} COP</span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setCart([])}
                        className="px-4 py-3 rounded-xl border border-white/20 text-[#B8B0A4] font-bold text-sm"
                      >
                        Vaciar
                      </button>
                      <button
                        type="button"
                        disabled={submittingOrder}
                        onClick={submitPosOrder}
                        className="flex-1 bg-[#D89A52] hover:bg-[#C6863E] text-[#11100E] font-bold text-sm py-3 rounded-xl disabled:opacity-60"
                      >
                        {submittingOrder ? 'Guardando…' : !isOnline ? 'Guardar sin conexión' : 'Registrar orden'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Cuenta de la Mesa */}
      <AnimatePresence>
        {tableDetailNum && (
          <>
            <motion.div
              key="td-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTableDetailNum(null)}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              key="td-modal"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="fixed left-4 right-4 top-1/2 -translate-y-1/2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[400px] max-h-[85dvh] z-50 bg-[#151412] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#D89A52] text-[#11100E] flex items-center justify-between">
                <h2 className="font-bold text-sm">Cuenta · Mesa {tableDetailNum}</h2>
                <button type="button" onClick={() => setTableDetailNum(null)}><X size={18} /></button>
              </div>
              <div className="p-4 overflow-y-auto space-y-3 text-xs">
                {detailOrders.map((o) => (
                  <div key={o.id} className="border-b border-white/10 pb-2.5 space-y-1">
                    <div className="flex justify-between font-bold text-[#F6F2EA] gap-2">
                      <span>
                        {o.id} ({o.paymentStatus === 'PAID' ? 'Pagado' : 'Por cobrar'})
                        {o.pendingSync ? ' · Sin sincronizar' : ''}
                      </span>
                      <span className="text-[#D89A52] shrink-0">{formatPriceCOP(o.total)}</span>
                    </div>
                    {(o.items || []).map((it) => (
                      <div key={it.id} className="flex justify-between text-[#B8B0A4]">
                        <span>{it.qty}x {it.name}</span>
                        <span>{formatPriceCOP(it.lineTotal)}</span>
                      </div>
                    ))}
                  </div>
                ))}
                <div className="pt-1 flex justify-between text-base font-bold">
                  <span className="text-[#F6F2EA]">Total de la mesa</span>
                  <span className="text-[#D89A52]">{formatPriceCOP(detailTotal)} COP</span>
                </div>
                {detailUnpaidTotal > 0 && (
                  <div className="bg-[#D89A52]/10 border border-[#D89A52]/30 rounded-xl p-3 space-y-2">
                    <p className="font-bold text-[#D89A52]">
                      Por cobrar: {formatPriceCOP(detailUnpaidTotal)} COP
                    </p>
                    <div className="flex gap-2">
                      <select
                        value={tablePayMethod}
                        onChange={(e) => setTablePayMethod(e.target.value)}
                        className="rounded-lg border border-white/20 bg-[#0B0A09] text-[#F6F2EA] px-2.5 py-2 text-xs font-semibold"
                      >
                        {PAYMENT_METHODS.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => collectWholeTable(detailOrders, tablePayMethod)}
                        className="flex-1 bg-[#10B981] hover:bg-[#0EA472] text-white font-bold py-2 rounded-lg text-xs"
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
                  className="w-full bg-[#D89A52] hover:bg-[#C6863E] text-[#11100E] font-bold py-2.5 rounded-xl text-xs"
                >
                  + Agregar más platos a Mesa {tableDetailNum}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Selector rápido de mesa */}
      <AnimatePresence>
        {tablePickerOpen && (
          <>
            <motion.div
              key="tp-bg"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setTablePickerOpen(false)}
              className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
            />
            <motion.div
              key="tp-modal"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="fixed left-4 right-4 top-1/2 -translate-y-1/2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[340px] z-50 bg-[#151412] border border-white/15 rounded-2xl p-4 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-sm text-[#D89A52]">Seleccionar mesa</h2>
                <button type="button" onClick={() => setTablePickerOpen(false)} className="text-[#B8B0A4]"><X size={18} /></button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {TABLES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => { setTableNum(t); setOrderMode('En mesa'); setTablePickerOpen(false) }}
                    className={`py-3 rounded-xl border text-sm font-bold ${
                      tableNum === t
                        ? 'bg-[#D89A52] text-[#11100E] border-[#D89A52]'
                        : 'border-white/15 bg-[#0B0A09] text-[#F6F2EA]'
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

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="pos-toast"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-16 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full text-xs font-bold shadow-xl flex items-center gap-1.5 whitespace-nowrap ${
              toast.tone === 'err' ? 'bg-red-700 text-white' : 'bg-[#10B981] text-white'
            }`}
          >
            <CheckCircle2 size={14} /> {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
