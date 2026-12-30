import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ShoppingCart, QrCode, Menu, X } from 'lucide-react'
import { business } from '@/data/business'
import { useBusinessHours } from '@/hooks/useBusinessHours'
import { useCartContext } from '@/context/CartContext'
import InstallAppButton from '@/components/pwa/InstallAppButton'

export default function Header() {
  const navigate = useNavigate()
  const { count, setSheetOpen, bump } = useCartContext()
  const { isOpen, status } = useBusinessHours(business.hours)
  const [menuOpen, setMenuOpen] = useState(false)

  const goTo = (sectionId) => {
    setMenuOpen(false)
    navigate(`/#${sectionId}`)
  }

  return (
    <header className="sticky top-0 z-50 h-14 bg-[#0B0A09]/90 backdrop-blur-md border-b border-white/10">
      <div className="max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-3">
        <Link
          to="/"
          onClick={() => {
            setMenuOpen(false)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          className="flex items-center gap-2.5 min-w-0 shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
        >
          <img
            src="/logo.png?v=2"
            alt={business.name}
            width={36}
            height={36}
            className="w-9 h-9 rounded-full object-cover ring-1 ring-[#D89A52]/40 shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <span className="block font-display font-semibold text-[#F6F2EA] text-sm truncate">
              {business.shortName}
            </span>
            <span className="hidden sm:flex items-center gap-1.5 text-[10px] text-[#B8B0A4]">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${isOpen ? 'bg-[#10B981]' : 'bg-amber'}`}
              />
              {status} · {business.tagline}
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-xs font-body uppercase tracking-wider text-[#B8B0A4]">
          <button type="button" onClick={() => goTo('menu')} className="hover:text-[#F6F2EA] transition-colors">
            Carta
          </button>
          <button type="button" onClick={() => goTo('nosotros')} className="hover:text-[#F6F2EA] transition-colors">
            Nosotros
          </button>
          <button type="button" onClick={() => goTo('ubicacion')} className="hover:text-[#F6F2EA] transition-colors">
            Ubicación
          </button>
          <Link to="/qr" className="inline-flex items-center gap-1.5 hover:text-[#D89A52] transition-colors">
            <QrCode size={14} strokeWidth={2} /> QR Mesas
          </Link>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <InstallAppButton variant="header" />
          <span
            className={`sm:hidden inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-body font-bold border ${
              isOpen
                ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]'
                : 'border-amber/30 bg-amber/10 text-amber'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? 'bg-[#10B981]' : 'bg-amber'}`} />
            {isOpen ? 'Abierto' : 'Cerrado'}
          </span>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => setSheetOpen(true)}
            aria-label={`Abrir carrito (${count} productos)`}
            className="relative flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-[#151412] text-[#F6F2EA] hover:border-[#D89A52] hover:text-[#D89A52] transition-colors"
          >
            <motion.span
              key={bump}
              animate={{ scale: bump > 0 ? [1, 1.25, 1] : 1 }}
              transition={{ duration: 0.35 }}
              className="flex"
            >
              <ShoppingCart size={17} strokeWidth={2} />
            </motion.span>
            {count > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D89A52] text-[#11100E] text-[10px] font-body font-bold flex items-center justify-center">
                {count}
              </span>
            )}
          </motion.button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="md:hidden flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 bg-[#151412] text-[#F6F2EA]"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden overflow-hidden bg-[#0E0D0C] border-b border-white/10"
          >
            <div className="px-4 py-3 flex flex-col gap-1 text-sm font-body">
              <button type="button" onClick={() => goTo('menu')} className="text-left py-2.5 px-2 rounded-lg text-[#F6F2EA] hover:bg-white/5">
                Carta digital
              </button>
              <button type="button" onClick={() => goTo('nosotros')} className="text-left py-2.5 px-2 rounded-lg text-[#F6F2EA] hover:bg-white/5">
                Nuestra historia
              </button>
              <button type="button" onClick={() => goTo('ubicacion')} className="text-left py-2.5 px-2 rounded-lg text-[#F6F2EA] hover:bg-white/5">
                Ubicación y horarios
              </button>
              <Link to="/qr" onClick={() => setMenuOpen(false)} className="py-2.5 px-2 rounded-lg text-[#D89A52] hover:bg-white/5">
                Código QR de mesas
              </Link>
              <InstallAppButton variant="menu" onAfterAction={() => setMenuOpen(false)} />
              <Link to="/admin" onClick={() => setMenuOpen(false)} className="py-2.5 px-2 rounded-lg text-[#B8B0A4] hover:bg-white/5">
                Panel admin
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}
