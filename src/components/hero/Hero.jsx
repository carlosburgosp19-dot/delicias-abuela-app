import { useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Phone, ChevronRight, ChevronDown } from 'lucide-react'
import { business } from '@/data/business'
import { hero } from '@shared/seo.js'
import { formatRange } from '@/utils/format'
import { motion, useScroll, useTransform } from 'framer-motion'

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.15, delayChildren: 0.1 } },
}

const item = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } },
}

export default function Hero() {
  const location = useLocation()
  const mesaParam = new URLSearchParams(location.search).get('mesa')?.replace(/\D/g, '')
  const qrText = mesaParam ? ` Mesa ${mesaParam}` : ''
  const sectionRef = useRef(null)

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] })
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '25%'])
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', '-15%'])
  const contentOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])

  return (
    <section ref={sectionRef} id="hero" className="relative isolate bg-[#0B0A09] overflow-hidden min-h-[88svh] flex items-center">
      <motion.div
        aria-hidden="true"
        style={{ y: bgY }}
        className="absolute -inset-y-[10%] inset-x-0 -z-10"
      >
        <motion.div
          initial={{ scale: 1.15 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2.4, ease: 'easeOut' }}
          className="w-full h-full bg-[url('/images/sections/hero-comida.jpg')] bg-cover bg-center"
        />
      </motion.div>
      {/* Velo para que el texto se lea sobre las zonas claras de la foto */}
      <div className="absolute inset-0 -z-10 bg-[#0B0A09]/50" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0B0A09]/75 via-[#0B0A09]/25 to-transparent" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-transparent via-[#0B0A09]/40 to-[#0B0A09]" />

      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        variants={container}
        initial="hidden"
        animate="show"
        className="w-full max-w-[520px] mx-auto px-4 pt-20 pb-24"
      >
        <motion.div variants={item} className="mb-6">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#D89A52]/40 bg-[#D89A52]/10 text-[#D89A52] text-[10px] font-body font-bold uppercase tracking-wide">
            <span className="relative flex w-1.5 h-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-[#D89A52] opacity-75 animate-ping" />
              <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-[#D89A52]" />
            </span>
            {business.reviews || 131} reseñas · Restaurante en Lorica
          </span>
        </motion.div>

        <h1 className="mb-4 font-display font-semibold text-[#F6F2EA] text-[34px] lg:text-[48px] leading-tight tracking-tight">
          {hero.title.map((line) => (
            <span key={line} className="block overflow-hidden">
              <motion.span
                className="block"
                variants={{
                  hidden: { y: '110%' },
                  show: { y: '0%', transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } },
                }}
              >
                {line}
              </motion.span>
            </span>
          ))}
        </h1>

        <motion.p variants={item} className="mb-8 text-[#F6F2EA]/85 font-body text-sm lg:text-base leading-relaxed">
          {hero.intro}
        </motion.p>

        <motion.div variants={item} className="flex flex-col sm:flex-row gap-3 mb-10">
          <motion.a
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            href={business.whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex-1 flex items-center justify-center gap-2 bg-[#F3ECE0] text-[#11100E] font-body font-medium text-sm py-3.5 min-h-[48px] rounded-lg hover:bg-[#ECE6DA] transition-colors shadow-lg shadow-black/30"
          >
            Pedir domicilio
            <ChevronRight size={14} strokeWidth={2} className="transition-transform group-hover:translate-x-1" />
          </motion.a>
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })}
            className="group flex-1 flex items-center justify-center gap-2 border border-white/25 bg-[#0B0A09]/35 backdrop-blur-[2px] text-[#F6F2EA] font-body font-medium text-sm py-3.5 min-h-[48px] rounded-lg hover:bg-white/10 transition-colors"
          >
            Ver carta
            <ChevronRight size={14} strokeWidth={2} className="transition-transform group-hover:translate-x-1" />
          </motion.button>
        </motion.div>

        <motion.div
          variants={item}
          className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[#B8B0A4] text-[10px] font-body uppercase tracking-wider border-t border-white/10 pt-4"
        >
          <Phone size={12} strokeWidth={2} />
          <span>Lun – Vie {formatRange(business.hours?.weekdays)}</span>
          <span className="w-px h-3 bg-white/20 mx-1" />
          <span>Sáb y Dom {formatRange(business.hours?.weekend)}</span>
          <span className="w-px h-3 bg-white/20 mx-1" />
          <a href={business.phoneLink} className="text-[#D89A52] hover:underline font-bold">
            Llamar
          </a>
        </motion.div>

        <motion.div
          variants={item}
          className="mt-12 flex flex-wrap items-center justify-center gap-2 text-[#B8B0A4] text-[10px] font-body uppercase tracking-wider"
        >
          {qrText ? (
            <span>Escanea el QR de la mesa{qrText} para pedir</span>
          ) : (
            <>
              <span>¿Estás en mesa?</span>
              <Link to="/qr" className="text-[#D89A52] hover:underline font-bold">
                Abre la carta QR
              </Link>
            </>
          )}
        </motion.div>
      </motion.div>

      <motion.button
        type="button"
        aria-label="Bajar a destacados"
        onClick={() => document.getElementById('destacados')?.scrollIntoView({ behavior: 'smooth' })}
        style={{ x: '-50%' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, y: [0, 8, 0] }}
        transition={{ opacity: { delay: 1.5 }, y: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } }}
        className="absolute bottom-5 left-1/2 text-[#B8B0A4] hover:text-[#D89A52] transition-colors"
      >
        <ChevronDown size={22} strokeWidth={1.5} />
      </motion.button>
    </section>
  )
}
