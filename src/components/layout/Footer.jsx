import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import { Phone, MessageCircle, ChevronRight, ChevronDown, ShieldCheck, Cookie } from 'lucide-react'
import { business } from '@/data/business'
import { useCookieConsent } from '@/context/CookieConsentContext'
import InstallAppButton from '@/components/pwa/InstallAppButton'

const foodLinks = [
  { label: 'Entradas y Picadas', category: 'entradas' },
  { label: 'Platos Fuertes', category: 'fuertes' },
  { label: 'Hamburguesas y Rápidas', category: 'hamburguesas' },
  { label: 'Postres', category: 'postres' },
]

const drinkLinks = [
  { label: 'Bebidas Naturales', category: 'bebidas' },
  { label: 'Agua de Panela', category: 'bebidas' },
  { label: 'Lulada', category: 'bebidas' },
  { label: 'Salpicón de Frutas', category: 'bebidas' },
]

const goToSection = (navigate, sectionId, category) => {
  if (category) {
    navigate(`/?cat=${category}#${sectionId}`)
  } else {
    navigate(`/#${sectionId}`)
  }
}

function FooterAccordion({ title, links, navigate }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-white/10 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between px-4 py-3 font-body font-bold text-[#F6F2EA] text-xs uppercase tracking-wider hover:bg-white/5 transition-colors"
      >
        {title}
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="flex">
          <ChevronDown size={14} strokeWidth={2} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3 space-y-1">
              {links.map((item, i) => (
                <motion.button
                  key={item.label}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.04 * i }}
                  onClick={() => goToSection(navigate, 'menu', item.category)}
                  className="block text-[#B8B0A4] text-[11px] py-1 hover:text-white hover:pl-1 transition-all text-left"
                >
                  {item.label}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer() {
  const navigate = useNavigate()
  const { openSettings } = useCookieConsent()
  const qrUrl = typeof window !== 'undefined' ? `${window.location.origin}/qr` : '/qr'

  return (
    <footer className="bg-[#0B0A09] border-t border-white/10 pt-10 pb-28 sm:pb-8 px-4">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.6 }}
        className="max-w-[1200px] mx-auto space-y-8"
      >
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-6">
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity"
          >
            <img
              src="/logo.png?v=2"
              alt={business.name}
              width={32}
              height={32}
              className="w-8 h-8 rounded-full object-cover shrink-0"
            />
            <span className="font-display font-semibold text-[#F6F2EA] text-sm tracking-tight uppercase">
              {business.name}
            </span>
          </Link>

          <nav className="grid grid-cols-2 sm:flex gap-8 text-xs font-body uppercase tracking-wider text-[#B8B0A4]">
            <div className="flex flex-col gap-2">
              <Link to="/" className="hover:text-white transition-colors">Inicio</Link>
              <Link to="/qr" className="hover:text-white transition-colors">QR Mesas</Link>
              <a
                href="/images/CREDITS.md"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Créditos
              </a>
              <a
                href={business.whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                WhatsApp
              </a>
            </div>
            <div className="flex flex-col gap-2">
              <a href={business.phoneLink} className="hover:text-white transition-colors">
                Llamar
              </a>
              <button
                type="button"
                onClick={() => goToSection(navigate, 'ubicacion')}
                className="hover:text-white transition-colors text-left uppercase"
              >
                Ubicación
              </button>
              <Link to="/admin" className="inline-flex items-center gap-1 hover:text-[#D89A52] transition-colors">
                <ShieldCheck size={12} /> Admin
              </Link>
              <Link to="/pos" className="inline-flex items-center gap-1 text-[#D89A52] hover:underline transition-colors">
                App Empleados (POS)
              </Link>
            </div>
          </nav>

          <div className="flex flex-col items-start md:items-end gap-2">
            <motion.div
              whileHover={{ scale: 1.05, rotate: -2 }}
              className="bg-[#F6F2EA] p-2 rounded-xl border border-white/20"
            >
              <QRCodeSVG value={qrUrl} size={90} fgColor="#141210" level="M" />
            </motion.div>
            <p className="text-[10px] text-[#B8B0A4] md:text-right leading-tight">
              Escanea para ver la carta en tu celular
            </p>
            <Link
              to="/qr"
              className="group text-[10px] font-body font-bold text-[#D89A52] flex items-center gap-1 hover:underline"
            >
              Imprimir habladores <ChevronRight size={12} strokeWidth={2} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        <div className="border-t border-white/10 my-6" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FooterAccordion title="Comida" links={foodLinks} navigate={navigate} />
          <FooterAccordion title="Bebidas" links={drinkLinks} navigate={navigate} />
        </div>

        {/* Enlaces legales exigidos en la ITV web (Video 3) */}
        <div className="border-t border-white/10 pt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-body text-[#B8B0A4]">
          <Link to="/aviso-legal" className="hover:text-[#F6F2EA] transition-colors">
            Aviso legal
          </Link>
          <Link to="/privacidad" className="hover:text-[#F6F2EA] transition-colors">
            Política de privacidad
          </Link>
          <Link to="/cookies" className="hover:text-[#F6F2EA] transition-colors">
            Política de cookies
          </Link>
          <button
            type="button"
            onClick={openSettings}
            className="inline-flex items-center gap-1.5 text-[#D89A52] hover:underline"
          >
            <Cookie size={12} /> Configurar cookies
          </button>
          <InstallAppButton variant="footer" />
        </div>

        <div className="border-t border-white/10 pt-5 flex flex-col sm:flex-row justify-between gap-3">
          <p className="text-[10px] text-[#B8B0A4]">
            © {CURRENT_YEAR} {business.name} · Restaurante · Santa Cruz de Lorica, Córdoba, Colombia.
          </p>
          <div className="flex items-center gap-3">
            <a
              href={business.phoneLink}
              className="flex items-center gap-1 text-[10px] text-[#B8B0A4] hover:text-white transition-colors"
            >
              <Phone size={12} strokeWidth={2} /> {business.phone}
            </a>
            <a
              href={business.whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-[10px] font-body font-bold text-[#10B981] hover:text-[#10B981]/90 transition-colors"
            >
              <MessageCircle size={12} strokeWidth={2} /> WhatsApp
            </a>
          </div>
        </div>
      </motion.div>
    </footer>
  )
}
