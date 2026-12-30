import { useState, useMemo, useEffect, useRef } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useTransform,
} from 'framer-motion'
import { ChevronRight, MessageCircle, MapPin, Clock, Phone, Star, Truck } from 'lucide-react'
import { business } from '@/data/business'
import { categories, menu as staticMenu } from '@/data/menu'
import { zones } from '@/data/zones'
import { formatRange } from '@/utils/format'
import { formatPriceCOP } from '@/utils/whatsapp'
import { trackEvent } from '@/utils/analytics'

import Hero from '@/components/hero/Hero'
import CategoryTabs from '@/components/menu/CategoryTabs'
import SearchBar from '@/components/menu/SearchBar'
import MenuCard from '@/components/menu/MenuCard'

const validCategoryIds = new Set(categories.map((c) => c.id))
const whatsappUrl = business.whatsappLink
const phoneText = business.phone
const phoneLink = business.phoneLink
const addressText = business.address
const businessName = business.name
const reviewsCount = Number(business.reviews) || 131
const weekdaysText = formatRange(business.hours?.weekdays)
const weekendText = formatRange(business.hours?.weekend)

const rawMaps = typeof business?.googleMaps === 'string' ? business.googleMaps.trim() : ''
const isGenericMaps = !rawMaps || rawMaps.includes('[EDITABLE]') || /^https?:\/\/(www\.)?maps\.google\.com\/?$/i.test(rawMaps)
const hasEmbedMaps = !isGenericMaps && rawMaps.includes('embed')
const directionsUrl = !isGenericMaps && !hasEmbedMaps
  ? rawMaps
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${businessName}, ${addressText}`)}`

const paymentMethods = business.paymentMethods
const testimonials = Array.isArray(business.testimonials) ? business.testimonials : []

const FALLBACK_BANNER = '/images/sections/mesa-compartir.jpg'
const FALLBACK_FOOD_1 = '/images/menu/4.jpg'
const FALLBACK_FOOD_2 = '/images/menu/1.jpg'
const FALLBACK_AMBIENCE = '/images/sections/restaurante-local.jpg'
const FALLBACK_TABLE = '/images/sections/mesa-compartir.jpg'

const drinksCategoryId = categories.find((c) =>
  /bebida|jugo|refresco/i.test(`${c?.id || ''} ${c?.label || ''}`)
)?.id

const drinkPhotos = [
  { src: '/images/sections/bebida-2.jpg', label: 'Jugos naturales' },
  { src: '/images/sections/bebida-3.jpg', label: 'Frutas y refrescos' },
  { src: '/images/menu/10.jpg', label: 'Bebidas tradicionales' },
]

const benefitCards = [
  {
    title: 'Picadas y platos para compartir',
    text: 'Porciones generosas pensadas para disfrutar en mesa.',
  },
  {
    title: 'Pago en línea o WhatsApp',
    text: 'Paga con Tarjeta, PSE o Nequi (Wompi) con precio verificado en servidor.',
  },
  {
    title: 'Domicilio por zonas en Lorica',
    text: 'El costo según tu barrio y código postal se suma antes de pagar.',
  },
]

const faqs = [
  {
    q: '¿Cuáles son sus horarios de atención?',
    a: `Lunes a viernes: ${weekdaysText}. Sábados y domingos: ${weekendText}.`,
  },
  {
    q: '¿Cómo hago un pedido a domicilio o pago en línea?',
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
    a: `Aceptamos ${paymentMethods.join(', ')} y pagos en línea con Wompi (Tarjeta, PSE, Nequi).`,
  },
  {
    q: '¿Puedo reservar mesa con el asistente de IA?',
    a: 'Sí. Abre el botón "Asistente IA" abajo a la derecha e indica fecha, hora, personas y tu nombre para confirmar tu mesa.',
  },
]

const EASE = [0.22, 1, 0.36, 1]
const fadeUp = { hidden: { opacity: 0, y: 30 }, show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } } }
const fromLeft = { hidden: { opacity: 0, x: -40 }, show: { opacity: 1, x: 0, transition: { duration: 0.8, ease: EASE } } }
const fromRight = { hidden: { opacity: 0, x: 40 }, show: { opacity: 1, x: 0, transition: { duration: 0.8, ease: EASE } } }
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } } }
const popIn = { hidden: { opacity: 0, y: 30, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE } } }
const inView = { initial: 'hidden', whileInView: 'show', viewport: { once: true, amount: 0.2 } }

function CountUp({ to, duration = 1.8 }) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.6 })
  const value = useMotionValue(0)
  const rounded = useTransform(value, (v) => Math.round(v))

  useEffect(() => {
    if (!isInView) return
    const controls = animate(value, to, { duration, ease: 'easeOut' })
    return () => controls.stop()
  }, [isInView, to, duration, value])

  return <motion.span ref={ref}>{rounded}</motion.span>
}

function ParallaxBanner({ image, children }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['-12%', '12%'])
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [1.15, 1.05, 1.15])

  return (
    <section ref={ref} className="relative bg-[#0B0A09] overflow-hidden">
      <div className="relative h-[380px] md:h-[460px]">
        <div className="absolute inset-0 bg-[#151412]" />
        <motion.div
          aria-hidden="true"
          style={{ y, scale, backgroundImage: `url('${image}')` }}
          className="absolute -inset-y-[15%] inset-x-0 bg-cover bg-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0A09]/85 via-[#0B0A09]/15 to-transparent" />
        {children}
      </div>
    </section>
  )
}

function ZoomImage({ src, alt, className = '', overlay = false }) {
  return (
    <>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={`w-full h-full object-cover opacity-100 transition-transform duration-[900ms] ease-out group-hover:scale-105 ${className}`}
        onError={(e) => { e.currentTarget.style.display = 'none' }}
      />
      {overlay && <div className="absolute inset-0 bg-black/10 group-hover:bg-black/0 transition-colors duration-500" />}
    </>
  )
}

function Marquee({ items }) {
  if (!items.length) return null
  const loop = [...items, ...items]
  return (
    <div className="relative overflow-hidden border-y border-white/10 bg-[#0E0D0C] py-4 select-none" aria-hidden="true">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#0E0D0C] to-transparent z-10" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#0E0D0C] to-transparent z-10" />
      <div className="flex w-max animate-marquee gap-8">
        {loop.map((name, i) => (
          <span key={`${name}-${i}`} className="flex items-center gap-8 font-display italic text-[#F6F2EA]/70 text-lg md:text-xl whitespace-nowrap">
            {name}
            <Star size={12} className="text-[#D89A52] fill-[#D89A52]" />
          </span>
        ))}
      </div>
    </div>
  )
}

export default function Home({ menuItems = staticMenu }) {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [openFaq, setOpenFaq] = useState(null)

  const featured = useMemo(() => menuItems.slice(0, 6), [menuItems])
  const marqueeItems = useMemo(() => menuItems.map((p) => p.name), [menuItems])
  const triptychPhotos = useMemo(() => menuItems.slice(0, 3).map((p) => ({ src: p.image, label: p.name })), [menuItems])

  useEffect(() => {
    trackEvent('page_view')
    trackEvent('view_menu')
  }, [])

  const catParam = searchParams.get('cat')
  const activeCat = catParam && validCategoryIds.has(catParam) ? catParam : 'all'

  const setActiveCat = (cat) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (!cat || cat === 'all') next.delete('cat')
        else next.set('cat', cat)
        return next
      },
      { replace: true, preventScrollReset: true }
    )
  }

  useEffect(() => {
    const hash = location.hash
    if (!hash) return
    const sectionId = decodeURIComponent(hash.replace('#', ''))
    const t = setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' })
    }, 120)
    return () => clearTimeout(t)
  }, [location.hash, location.pathname, location.key])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return menuItems.filter((p) => {
      const matchCat = activeCat === 'all' || p.category === activeCat
      if (!q) return matchCat
      const matchText =
        (p.name || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (Array.isArray(p.tags) ? p.tags : []).some((t) => String(t).toLowerCase().includes(q))
      return matchCat && matchText
    })
  }, [menuItems, query, activeCat])

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  const scrollToMenu = () => scrollTo('menu')
  const goToDrinks = () => {
    if (drinksCategoryId) setActiveCat(drinksCategoryId)
    scrollToMenu()
  }

  return (
    <div className="flex-grow relative overflow-x-clip bg-[#0B0A09] text-[#F6F2EA] selection:bg-[#D89A52]/30">
      <Hero />

      {/* 2. Carrusel Destacados */}
      <section id="destacados" className="py-12 md:py-16 px-4 md:px-8 scroll-mt-24">
        <div className="max-w-6xl mx-auto">
          <motion.div {...inView} variants={fadeUp} className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-[#D89A52] text-[10px] font-body font-bold uppercase tracking-[0.2em] mb-1">Lo más pedido</p>
              <h2 className="font-display font-medium text-[#F6F2EA] text-[28px] md:text-[34px] tracking-tight">
                Destacados
              </h2>
            </div>
            <button
              type="button"
              onClick={scrollToMenu}
              className="group inline-flex items-center gap-1.5 whitespace-nowrap border border-white/25 bg-transparent text-[#F6F2EA] text-xs font-body font-semibold px-3.5 py-2 rounded-lg hover:bg-white/10 transition-colors"
            >
              Ver menú <ChevronRight size={14} strokeWidth={2} className="transition-transform group-hover:translate-x-0.5" />
            </button>
          </motion.div>

          <motion.div {...inView} variants={stagger} className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 pt-2 no-scrollbar">
            {featured.map((p) => (
              <motion.div key={p.id} variants={popIn} className="snap-start flex-shrink-0 w-[210px] sm:w-[230px] md:w-[250px]">
                <MenuCard product={p} />
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <Marquee items={marqueeItems} />

      <ParallaxBanner image={FALLBACK_BANNER}>
        <motion.div
          {...inView}
          variants={fromRight}
          className="absolute bottom-6 right-4 left-4 sm:left-auto sm:right-6 md:bottom-10 md:right-10 z-10 sm:w-[330px] bg-[#0E0D0C]/90 backdrop-blur-sm border border-white/10 rounded-2xl p-5 md:p-6 shadow-2xl"
        >
          <h3 className="font-display font-medium text-[#F6F2EA] text-[22px] md:text-[26px] leading-tight mb-2">
            Tradición en cada plato,
            <br />
            día tras día.
          </h3>
          <p className="text-[#B8B0A4] text-xs md:text-sm leading-relaxed mb-4">
            Restaurante familiar con el sabor casero de siempre en el corazón de Lorica.
          </p>
          <button
            type="button"
            onClick={() => scrollTo('ubicacion')}
            className="group inline-flex items-center gap-1.5 bg-[#D89A52] text-[#11100E] font-body font-bold text-xs px-4 py-2 rounded-lg hover:bg-[#C6863E] transition-colors"
          >
            Ver ubicación <ChevronRight size={14} strokeWidth={2} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </motion.div>
      </ParallaxBanner>

      {/* Editorial 50/50 #1 */}
      <section id="nosotros" className="py-14 md:py-20 px-4 md:px-8 scroll-mt-24">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-8 md:gap-12 items-center">
          <motion.div {...inView} variants={fromLeft} className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#151412] border border-white/10">
            <ZoomImage src={FALLBACK_FOOD_1} alt="Platos emblemáticos de Delicias De la Abuela" />
          </motion.div>
          <motion.div {...inView} variants={stagger} className="flex flex-col gap-4">
            <motion.p variants={fadeUp} className="text-[#D89A52] text-[10px] font-body font-bold uppercase tracking-[0.2em]">
              Nuestra historia
            </motion.p>
            <motion.h2 variants={fadeUp} className="font-display font-medium text-[#F6F2EA] text-[28px] md:text-[38px] leading-tight tracking-tight">
              Platos emblemáticos.
              <br />
              Raíces caseras.
            </motion.h2>
            <motion.p variants={fadeUp} className="text-[#B8B0A4] text-sm md:text-base leading-relaxed max-w-md">
              Desde nuestras picadas hasta los platos fuertes, cada receta lleva el sello de la abuela y el sabor tradicional de casa.
            </motion.p>
            <motion.button
              variants={fadeUp}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={scrollToMenu}
              className="w-fit inline-flex items-center gap-1.5 bg-[#F6F2EA] text-[#11100E] font-body font-bold text-xs px-5 py-2.5 rounded-lg hover:bg-white transition-colors"
            >
              Ver carta completa <ChevronRight size={14} strokeWidth={2} />
            </motion.button>
          </motion.div>
        </div>
      </section>

      {/* Banda ámbar Bebidas */}
      <section id="bebidas" className="relative bg-[#D89A52] py-14 md:py-20 px-4 md:px-8 scroll-mt-24 overflow-hidden">
        {/* Círculos decorativos flotando */}
        <motion.div
          aria-hidden="true"
          animate={{ y: [0, -20, 0], x: [0, 10, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/15 blur-2xl"
        />
        <motion.div
          aria-hidden="true"
          animate={{ y: [0, 25, 0] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -bottom-32 -left-20 w-80 h-80 rounded-full bg-black/10 blur-2xl"
        />
        <div className="relative max-w-6xl mx-auto">
          <motion.div {...inView} variants={stagger} className="max-w-2xl mb-10">
            <motion.h2 variants={fadeUp} className="font-display font-medium text-[#11100E] text-[28px] md:text-[40px] leading-tight tracking-tight mb-4">
              Bebidas naturales que acompañan tu comida
            </motion.h2>
            <motion.p variants={fadeUp} className="text-[#11100E]/85 text-sm md:text-base leading-relaxed mb-6">
              Refrescos tradicionales, aguapanela y jugos naturales para acompañar tus platos en el restaurante o a domicilio.
            </motion.p>
            <motion.button
              variants={fadeUp}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={goToDrinks}
              className="shine inline-flex items-center gap-1.5 bg-[#11100E] text-white font-body font-bold text-xs px-5 py-2.5 rounded-lg hover:bg-black transition-colors"
            >
              Explorar bebidas <ChevronRight size={14} strokeWidth={2} />
            </motion.button>
          </motion.div>

          <motion.div {...inView} variants={stagger} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {drinkPhotos.map((photo, i) => (
              <motion.button
                type="button"
                key={photo.src}
                variants={popIn}
                whileHover={{ y: -6, rotate: i === 1 ? 0 : i === 0 ? -1 : 1 }}
                onClick={goToDrinks}
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#151412] border border-black/15 shadow-xl shadow-black/20 text-left"
                aria-label={`${photo.label}: ver bebidas`}
              >
                <ZoomImage src={photo.src} alt="" overlay={false} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-transparent" />
                <span className="absolute bottom-3 left-4 right-4 flex items-center justify-between font-display text-[#F6F2EA] text-lg">
                  {photo.label}
                  <ChevronRight size={16} className="opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />
                </span>
              </motion.button>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Editorial 50/50 #2 */}
      <section className="py-14 md:py-20 px-4 md:px-8">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-8 md:gap-12 items-center">
          <motion.div {...inView} variants={stagger} className="flex flex-col gap-4 order-2 md:order-1">
            <motion.h2 variants={fadeUp} className="font-display font-medium text-[#F6F2EA] text-[28px] md:text-[38px] leading-tight tracking-tight">
              Tus favoritos, en línea o por WhatsApp
            </motion.h2>
            <motion.p variants={fadeUp} className="text-[#B8B0A4] text-sm md:text-base leading-relaxed max-w-md">
              Calculamos el envío según tu barrio en Lorica y puedes pagar al instante con Wompi (Tarjeta, PSE o Nequi) o confirmar por WhatsApp.
            </motion.p>
            <motion.div variants={fadeUp} className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={scrollToMenu}
                className="inline-flex items-center gap-1.5 bg-[#F6F2EA] text-[#11100E] font-body font-bold text-xs px-5 py-2.5 rounded-lg hover:bg-white transition-colors"
              >
                Armar pedido <ChevronRight size={14} strokeWidth={2} />
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border border-white/25 text-[#F6F2EA] font-body font-bold text-xs px-5 py-2.5 rounded-lg hover:bg-white/10 transition-colors"
              >
                WhatsApp <ChevronRight size={14} strokeWidth={2} />
              </a>
            </motion.div>
          </motion.div>
          <motion.div {...inView} variants={fromRight} className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#151412] border border-white/10 order-1 md:order-2">
            <ZoomImage src={FALLBACK_TABLE} alt="Servicio y ambiente del restaurante" />
          </motion.div>
        </div>
      </section>

      {/* Tríptico */}
      <section className="px-4 md:px-8 pb-10">
        <motion.div {...inView} variants={stagger} className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-4">
          {triptychPhotos.map((photo, i) => (
            <motion.div
              key={`${photo.src}-${i}`}
              variants={popIn}
              className={`group relative aspect-[4/3] md:aspect-[3/4] rounded-2xl overflow-hidden bg-[#151412] border border-white/10 ${i === 1 ? 'md:mt-10' : ''}`}
            >
              <ZoomImage src={photo.src} alt={photo.label} />
              <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-[#F6F2EA] text-[10px] font-body font-bold uppercase tracking-wider translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
                {photo.label}
              </span>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* Carta Digital */}
      <section id="menu" className="py-14 md:py-20 px-4 md:px-8 bg-[#0B0A09] scroll-mt-16">
        <div className="max-w-6xl mx-auto">
          <motion.div {...inView} variants={fadeUp} className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display font-medium text-[#F6F2EA] text-[28px] md:text-[36px] tracking-tight">
                Nuestra carta
              </h2>
              <p className="text-[#B8B0A4] text-xs uppercase tracking-wider mt-1">
                Precios en COP · Pago en línea Wompi o WhatsApp
              </p>
            </div>
            <span className="text-[#B8B0A4] text-xs font-body font-semibold uppercase tracking-wider border-t border-white/15 pt-1">
              <motion.span key={filtered.length} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="inline-block text-[#D89A52]">
                {filtered.length}
              </motion.span>{' '}
              {filtered.length === 1 ? 'plato disponible' : 'platos disponibles'}
            </span>
          </motion.div>

          <SearchBar value={query} onChange={(e) => setQuery(typeof e === 'string' ? e : e?.target?.value ?? '')} />
          <CategoryTabs active={activeCat} onChange={setActiveCat} />

          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-8">
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((p, i) => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.35, delay: Math.min(i, 8) * 0.03 } }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                >
                  <MenuCard product={p} showDescription />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
          <AnimatePresence>
            {filtered.length === 0 && (
              <motion.div
                key="empty"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="text-center py-12 text-[#B8B0A4] text-sm space-y-3"
              >
                <p>No se encontraron platos con ese criterio.</p>
                <button
                  type="button"
                  onClick={() => { setQuery(''); setActiveCat('all') }}
                  className="text-[#D89A52] font-bold hover:underline"
                >
                  Limpiar filtros
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Zonas de domicilio */}
      <section id="zonas" className="py-12 md:py-16 px-4 md:px-8 bg-[#0E0D0C] border-y border-white/10">
        <div className="max-w-6xl mx-auto">
          <motion.div {...inView} variants={fadeUp} className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[#D89A52] text-[10px] font-body font-bold uppercase tracking-[0.2em] mb-1">Envío por zonas</p>
              <h2 className="font-display font-medium text-[#F6F2EA] text-[26px] md:text-[32px] tracking-tight">
                Tarifas de domicilio en Lorica
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#B8B0A4]">
              <Truck size={15} className="text-[#D89A52]" /> Se suma automáticamente antes de pagar
            </span>
          </motion.div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {zones.map((z) => (
              <div key={z.id} className="bg-[#151412] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono text-[#D89A52]">CP {z.postalCode}</span>
                  <h3 className="font-display font-semibold text-[#F6F2EA] text-sm mt-0.5">{z.name}</h3>
                  <p className="text-[11px] text-[#B8B0A4] mt-1 leading-snug">{z.neighborhoods}</p>
                </div>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="font-body font-bold text-[#F6F2EA]">{formatPriceCOP(z.fee)}</span>
                  <span className="text-[#B8B0A4] text-[10px]">{z.etaMinutes}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Banda ámbar Para compartir */}
      <section className="relative bg-[#D89A52] py-14 md:py-20 px-4 md:px-8">
        <div className="max-w-6xl mx-auto">
          <motion.div {...inView} variants={stagger} className="max-w-2xl mb-10">
            <motion.h2 variants={fadeUp} className="font-display font-medium text-[#11100E] text-[28px] md:text-[38px] leading-tight tracking-tight mb-3">
              Para compartir en mesa o celebrar
            </motion.h2>
            <motion.p variants={fadeUp} className="text-[#11100E]/85 text-sm md:text-base leading-relaxed mb-6">
              Platos generosos y picadas ideales para disfrutar en grupo en nuestro restaurante de Lorica.
            </motion.p>
            <motion.a
              variants={fadeUp}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#11100E] text-white font-body font-bold text-xs px-5 py-2.5 rounded-lg hover:bg-black transition-colors"
            >
              Cotizar por WhatsApp <ChevronRight size={14} strokeWidth={2} />
            </motion.a>
          </motion.div>

          <motion.div {...inView} variants={stagger} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {benefitCards.map((b, i) => (
              <motion.div
                key={b.title}
                variants={popIn}
                whileHover={{ y: -6 }}
                className="group relative bg-[#151412] border border-white/10 rounded-2xl p-6 overflow-hidden"
              >
                <span className="absolute top-4 right-5 font-display text-5xl text-white/5 group-hover:text-[#D89A52]/20 transition-colors duration-500">
                  0{i + 1}
                </span>
                <span className="block w-8 h-px bg-[#D89A52] mb-4 origin-left group-hover:scale-x-[2.5] transition-transform duration-500" />
                <h3 className="font-display font-medium text-[#F6F2EA] text-lg leading-snug mb-2">{b.title}</h3>
                <p className="text-[#B8B0A4] text-sm leading-relaxed">{b.text}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      <ParallaxBanner image={FALLBACK_AMBIENCE}>
        <motion.div
          {...inView}
          variants={fromLeft}
          className="absolute bottom-6 left-4 right-4 sm:right-auto sm:left-6 md:bottom-10 md:left-10 z-10 sm:w-[340px] bg-[#0E0D0C]/90 backdrop-blur-sm border border-white/10 rounded-2xl p-5 md:p-6 shadow-2xl"
        >
          <h3 className="font-display font-medium text-[#F6F2EA] text-[22px] md:text-[26px] leading-tight mb-2">
            Tu mesa te espera
          </h3>
          <p className="text-[#B8B0A4] text-xs md:text-sm leading-relaxed mb-4">
            Lunes a viernes: {weekdaysText}
            <br />
            Sábados y domingos: {weekendText}
          </p>
          <Link
            to="/qr"
            className="group inline-flex items-center gap-1.5 bg-[#D89A52] text-[#11100E] font-body font-bold text-xs px-4 py-2 rounded-lg hover:bg-[#C6863E] transition-colors"
          >
            Generar / Ver QR <ChevronRight size={14} strokeWidth={2} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
      </ParallaxBanner>

      {/* Confianza social */}
      <section className="py-14 md:py-20 px-4 md:px-8 bg-[#0B0A09]">
        <div className="max-w-6xl mx-auto">
          <motion.div {...inView} variants={fadeUp} className="mb-12">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <h2 className="font-display font-medium text-[#F6F2EA] text-[26px] md:text-[34px] tracking-tight">
                Lo que dicen nuestros comensales
              </h2>
              <div className="flex items-baseline gap-2 shrink-0">
                <span className="text-[#D89A52] font-display font-semibold text-4xl leading-none tabular-nums">
                  <CountUp to={reviewsCount} />
                </span>
                <span className="text-[#B8B0A4] text-xs uppercase tracking-wider">reseñas</span>
              </div>
            </div>

            {testimonials.length > 0 ? (
              <div className="flex overflow-x-auto gap-4 pb-4 no-scrollbar snap-x">
                {testimonials.map((t, i) => (
                  <div key={i} className="snap-start flex-shrink-0 w-[260px] bg-[#151412] border border-white/10 rounded-2xl p-5">
                    <p className="text-[#B8B0A4] text-sm leading-relaxed mb-3">“{t.text}”</p>
                    <p className="text-[#F6F2EA] text-xs font-body font-semibold uppercase tracking-wide">{t.source || 'Google'}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-[#151412] border border-white/10 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <p className="text-[#B8B0A4] text-sm md:text-base leading-relaxed max-w-2xl">
                  Más de {reviewsCount} clientes ya nos han dejado su opinión tras visitar {businessName}. ¡Ven a probar el sabor de la abuela y cuéntanos qué te pareció!
                </p>
                <span className="text-[#D89A52] text-xs font-body font-bold uppercase tracking-wider shrink-0">
                  Respaldo real · {reviewsCount} reseñas
                </span>
              </div>
            )}
          </motion.div>

          <motion.div {...inView} variants={popIn} className="grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden border border-white/10">
            <div className="bg-[#D89A52] p-8 md:p-12 flex flex-col justify-center">
              <h3 className="font-display font-medium text-[#11100E] text-[26px] md:text-[34px] leading-tight mb-3">
                Escanea en tu mesa y pide sin esperar
              </h3>
              <p className="text-[#11100E]/85 text-sm md:text-base leading-relaxed mb-6">
                Accede a la carta digital desde tu celular, elige tus platos y envía el pedido directo al salón o a domicilio.
              </p>
              <Link
                to="/qr"
                className="shine w-fit inline-flex items-center gap-1.5 bg-[#11100E] text-white font-body font-bold text-xs px-5 py-2.5 rounded-lg hover:bg-black transition-colors"
              >
                Abrir modo QR <ChevronRight size={14} strokeWidth={2} />
              </Link>
            </div>
            <div className="group relative aspect-[4/3] md:aspect-auto md:min-h-[300px] bg-[#151412] overflow-hidden">
              <ZoomImage src={FALLBACK_FOOD_2} alt="Mesa con varios platos" overlay={false} className="md:absolute md:inset-0" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* FAQs */}
      <section className="py-14 md:py-20 px-4 md:px-8 bg-[#0B0A09]">
        <motion.div {...inView} variants={stagger} className="max-w-3xl mx-auto">
          <motion.h2 variants={fadeUp} className="font-display font-medium text-[#F6F2EA] text-[28px] md:text-[36px] tracking-tight mb-8">
            Preguntas frecuentes
          </motion.h2>
          <div className="divide-y divide-white/10 border-t border-b border-white/10">
            {faqs.map((faq, i) => {
              const isOpen = openFaq === i
              return (
                <motion.div key={faq.q} variants={fadeUp}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    className="w-full flex items-center justify-between gap-4 py-5 text-left font-body font-medium text-[#F6F2EA] text-sm md:text-base hover:text-[#D89A52] transition-colors"
                  >
                    <span>{faq.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 90 : 0, color: isOpen ? '#D89A52' : '#B8B0A4' }}
                      transition={{ duration: 0.25 }}
                      className="shrink-0 flex"
                    >
                      <ChevronRight size={16} strokeWidth={2} />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-${i}`}
                        key="answer"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <div className="pb-5 text-[#B8B0A4] text-sm leading-relaxed pr-8">{faq.a}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )
            })}
          </div>
        </motion.div>
      </section>

      {/* Ubicación */}
      <section id="ubicacion" className="py-14 md:py-20 px-4 md:px-8 bg-[#0B0A09] scroll-mt-24">
        <motion.div {...inView} variants={popIn} className="max-w-6xl mx-auto">
          <div className="bg-[#151412] border border-white/10 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-2">
            <div className="relative min-h-[240px] md:min-h-[320px] bg-[#11100E] p-4 md:p-6 flex items-center justify-center">
              {hasEmbedMaps ? (
                <iframe
                  className="w-full h-full min-h-[220px] rounded-xl border-0"
                  src={rawMaps}
                  title="Ubicación del restaurante"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-4">
                  <div className="relative mb-4">
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [1, 2.2], opacity: [0.5, 0] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                      className="absolute inset-0 rounded-full bg-[#D89A52]"
                    />
                    <motion.span
                      animate={{ y: [0, -6, 0] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="relative flex w-12 h-12 rounded-full bg-[#D89A52]/15 items-center justify-center"
                    >
                      <MapPin size={24} className="text-[#D89A52]" />
                    </motion.span>
                  </div>
                  <p className="text-[#F6F2EA] text-sm font-medium mb-1">{addressText}</p>
                  <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="text-[#D89A52] text-xs font-bold hover:underline">
                    Abrir en Google Maps
                  </a>
                </div>
              )}
            </div>

            <div className="p-6 md:p-10 flex flex-col justify-center">
              <h3 className="font-display font-medium text-[#F6F2EA] text-[24px] md:text-[30px] mb-2">{businessName}</h3>
              <p className="text-[#B8B0A4] text-sm mb-6">{addressText}</p>

              <div className="space-y-3 mb-8">
                <a href={phoneLink} className="flex items-center gap-2.5 text-[#F6F2EA] hover:text-[#D89A52] transition-colors text-sm">
                  <Phone size={16} strokeWidth={2} className="text-[#D89A52] shrink-0" />
                  <span>{phoneText}</span>
                </a>
                <div className="flex items-start gap-2.5">
                  <Clock size={16} strokeWidth={2} className="text-[#B8B0A4] shrink-0 mt-0.5" />
                  <span className="text-[#B8B0A4] text-sm leading-relaxed">
                    L–V {weekdaysText}
                    <br />
                    S–D {weekendText}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <motion.a
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 border border-white/25 bg-transparent text-[#F6F2EA] font-body font-bold text-xs py-3 px-4 rounded-lg hover:bg-white/10 transition-colors"
                >
                  Cómo llegar <ChevronRight size={14} strokeWidth={2} />
                </motion.a>
                <motion.a
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.97 }}
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-[#D89A52] text-[#11100E] font-body font-bold text-xs py-3 px-4 rounded-lg hover:bg-[#C6863E] transition-colors"
                >
                  <MessageCircle size={15} strokeWidth={2} /> Pedir por WhatsApp
                </motion.a>
              </div>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  )
}
