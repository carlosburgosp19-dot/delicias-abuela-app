import { Suspense, lazy, useEffect, useState, useCallback } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { ShoppingCart, ChevronRight, Loader2 } from 'lucide-react'
import { CartProvider, useCartContext } from '@/context/CartContext'
import { CookieConsentProvider } from '@/context/CookieConsentContext'
import { menu as staticMenu } from '@/data/menu'
import { formatPriceCOP } from '@/utils/whatsapp'
import Header from './components/layout/Header'
import Footer from './components/layout/Footer'
import Home from './pages/Home'
import CartBottomSheet from './components/cart/CartBottomSheet'
import CookieBanner from './components/legal/CookieBanner'
import ChatWidget from './components/chat/ChatWidget'
import Seo from './components/seo/Seo'

const QrPage = lazy(() => import('./pages/QrPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))
const OrderStatusPage = lazy(() => import('./pages/OrderStatusPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const PosPage = lazy(() => import('./pages/PosPage'))

const RouteFallback = () => (
  <div className="min-h-[50vh] flex items-center justify-center text-[#B8B0A4] gap-2 text-sm">
    <Loader2 size={18} className="animate-spin text-[#D89A52]" /> Cargando…
  </div>
)

const FloatingCartBar = () => {
  const { count, total, sheetOpen, setSheetOpen, bump } = useCartContext()
  const visible = count > 0 && !sheetOpen

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="floating-cart"
          type="button"
          onClick={() => setSheetOpen(true)}
          initial={{ y: 100, opacity: 0, x: '-50%' }}
          animate={{ y: 0, opacity: 1, x: '-50%' }}
          exit={{ y: 100, opacity: 0, x: '-50%' }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="fixed bottom-4 left-1/2 z-[55] w-[calc(100%-2rem)] max-w-md flex items-center justify-between gap-3 bg-[#D89A52] text-[#11100E] px-4 py-3 rounded-xl font-body font-bold text-sm shadow-2xl shadow-black/50 hover:bg-[#C6863E] transition-colors"
          aria-label="Abrir carrito"
        >
          <span className="flex items-center gap-2 min-w-0">
            <motion.span
              key={bump}
              animate={{ rotate: [0, -15, 15, 0], scale: [1, 1.2, 1] }}
              transition={{ duration: 0.45 }}
              className="flex shrink-0"
            >
              <ShoppingCart size={16} strokeWidth={2.2} />
            </motion.span>
            <span className="truncate">
              Ver pedido · {count} {count === 1 ? 'ítem' : 'ítems'}
            </span>
          </span>
          <span className="flex items-center gap-1 shrink-0">
            <motion.span key={total} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
              {formatPriceCOP(total)}
            </motion.span>
            <ChevronRight size={16} strokeWidth={2.2} />
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

function AnimatedRoutes({ menuItems, onMenuUpdated }) {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      >
        <Suspense fallback={<RouteFallback />}>
          <Routes location={location}>
            <Route path="/" element={<Home menuItems={menuItems} />} />
            <Route path="/qr" element={<QrPage />} />
            <Route path="/aviso-legal" element={<LegalPage type="aviso" />} />
            <Route path="/privacidad" element={<LegalPage type="privacidad" />} />
            <Route path="/cookies" element={<LegalPage type="cookies" />} />
            <Route path="/pedido/:id" element={<OrderStatusPage />} />
            <Route path="/admin" element={<AdminPage onMenuUpdated={onMenuUpdated} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  )
}

const DEFAULT_PAYMENT_CAPS = { wompiLive: false, wompiDemoAllowed: true, onlineEnabled: true }

function AppShell({ menuItems, paymentCaps, refreshMenu }) {
  const location = useLocation()
  const isPosRoute = location.pathname.startsWith('/pos')

  if (isPosRoute) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/pos/*" element={<PosPage />} />
        </Routes>
      </Suspense>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0A09] text-[#F6F2EA] selection:bg-[#D89A52]/30">
      <Header />
      <main className="flex-grow relative overflow-x-clip">
        <AnimatedRoutes menuItems={menuItems} onMenuUpdated={refreshMenu} />
      </main>
      <Footer />
      <CartBottomSheet paymentCaps={paymentCaps} />
      <FloatingCartBar />
      <ChatWidget />
      <CookieBanner />
    </div>
  )
}

export default function App() {
  const [menuItems, setMenuItems] = useState(staticMenu)
  const [paymentCaps, setPaymentCaps] = useState(DEFAULT_PAYMENT_CAPS)

  const refreshMenu = useCallback(async () => {
    try {
      const resp = await fetch('/api/menu')
      if (!resp.ok) return
      const data = await resp.json()
      if (Array.isArray(data?.menu) && data.menu.length > 0) {
        setMenuItems(data.menu)
      }
      if (data?.payments && typeof data.payments.onlineEnabled === 'boolean') {
        setPaymentCaps(data.payments)
      }
    } catch {
      // Graceful fallback to static menu
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadInitialMenu() {
      try {
        const resp = await fetch('/api/menu')
        if (!resp.ok || cancelled) return
        const data = await resp.json()
        if (!cancelled && Array.isArray(data?.menu) && data.menu.length > 0) {
          setMenuItems(data.menu)
        }
        if (!cancelled && data?.payments && typeof data.payments.onlineEnabled === 'boolean') {
          setPaymentCaps(data.payments)
        }
      } catch {
        // Graceful fallback to static menu
      }
    }
    loadInitialMenu()
    return () => { cancelled = true }
  }, [])

  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <CookieConsentProvider>
          <CartProvider menuItems={menuItems}>
            <Seo />
            <ScrollToTop />
            <AppShell menuItems={menuItems} paymentCaps={paymentCaps} refreshMenu={refreshMenu} />
          </CartProvider>
        </CookieConsentProvider>
      </MotionConfig>
    </BrowserRouter>
  )
}
