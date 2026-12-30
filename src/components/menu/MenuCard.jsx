import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Plus, Minus, X, Check } from 'lucide-react'
import { useCartContext } from '@/context/CartContext'
import { formatPriceCOP } from '@/utils/whatsapp'

const TAG_STYLES = {
  Recomendado: 'bg-[#D89A52] text-[#11100E] border-transparent',
  'Para compartir': 'bg-[#151412] text-[#F6F2EA] border-white/20',
  Nuevo: 'bg-[#F6F2EA] text-[#11100E] border-transparent',
}

const FALLBACK_IMG = '/images/sections/mesa-compartir.jpg'

export default function MenuCard({ product, showDescription = false }) {
  const { items, add, setQty, remove } = useCartContext()
  const [justAdded, setJustAdded] = useState(false)
  const inCart = items.find((i) => i.id === product.id)
  const qty = inCart ? inCart.qty : 0
  const tags = Array.isArray(product.tags) ? product.tags : []
  const isAvailable = product.available !== false

  const handleAdd = () => {
    if (!isAvailable) return
    add(product.id)
    setJustAdded(true)
    window.setTimeout(() => setJustAdded(false), 900)
  }

  return (
    <motion.article
      whileHover={{ y: isAvailable ? -4 : 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className={`group relative flex flex-col h-full ${isAvailable ? '' : 'opacity-70'}`}
    >
      <div className="relative aspect-square bg-[#ECE6DA] rounded-2xl overflow-hidden mb-3 shadow-lg shadow-black/0 group-hover:shadow-black/40 transition-shadow duration-500">
        <img
          src={product.image || FALLBACK_IMG}
          alt={product.name}
          width={600}
          height={600}
          loading="lazy"
          decoding="async"
          className={`w-full h-full object-cover opacity-100 group-hover:scale-110 transition-transform duration-700 ease-out ${isAvailable ? '' : 'grayscale opacity-70'}`}
          onError={(e) => {
            if (!e.currentTarget.dataset.fallback) {
              e.currentTarget.dataset.fallback = '1'
              e.currentTarget.src = FALLBACK_IMG
            } else {
              e.currentTarget.style.display = 'none'
            }
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-60 group-hover:opacity-80 transition-opacity duration-500" />
        {(tags.length > 0 || !isAvailable) && (
          <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1">
            {!isAvailable && (
              <span className="px-2 py-0.5 rounded-lg text-[9px] font-body font-bold uppercase tracking-tight border bg-red-950/90 text-red-200 border-red-400/50 backdrop-blur-sm">
                Agotado
              </span>
            )}
            {tags.map((tag) => (
              <span
                key={tag}
                className={`px-2 py-0.5 rounded-lg text-[9px] font-body font-bold uppercase tracking-tight border ${TAG_STYLES[tag] || 'bg-[#151412] text-[#F6F2EA] border-white/20'}`}
              >
                {tag}
              </span>
            ))}
          </div>
        )}
        <motion.button
          whileHover={{ scale: isAvailable ? 1.12 : 1 }}
          whileTap={{ scale: isAvailable ? 0.88 : 1 }}
          onClick={handleAdd}
          disabled={!isAvailable}
          className={`absolute bottom-3 right-3 w-11 h-11 rounded-full flex items-center justify-center text-xs font-bold shadow-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            justAdded ? 'bg-[#10B981] text-white' : 'bg-[#11100E] text-[#F6F2EA] hover:bg-[#D89A52] hover:text-[#11100E]'
          }`}
          aria-label={isAvailable ? `Agregar ${product.name}` : `${product.name} agotado`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={justAdded ? 'ok' : 'plus'}
              initial={{ scale: 0, rotate: -90 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 90 }}
              transition={{ duration: 0.18 }}
              className="flex"
            >
              {justAdded ? <Check size={17} strokeWidth={2.5} /> : <Plus size={17} strokeWidth={2} />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
        <AnimatePresence>
          {justAdded && (
            <motion.span
              key="ripple"
              initial={{ scale: 0.5, opacity: 0.6 }}
              animate={{ scale: 2.2, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="pointer-events-none absolute bottom-3 right-3 w-11 h-11 rounded-full border-2 border-[#10B981]"
            />
          )}
        </AnimatePresence>
      </div>

      <div className="flex justify-between items-baseline gap-2">
        <h3 className="font-body font-bold text-[#F6F2EA] text-sm leading-snug line-clamp-2">{product.name}</h3>
        <span className="font-body font-bold text-[#D89A52] text-sm whitespace-nowrap">{formatPriceCOP(product.price)}</span>
      </div>
      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-body">
        <span className={`inline-block w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-[#10B981]' : 'bg-red-400'}`} />
        <span className={isAvailable ? 'text-[#10B981]/90' : 'text-red-300'}>
          {isAvailable ? 'Disponible' : 'Agotado'}
        </span>
      </div>
      {showDescription && product.description && (
        <p className="mt-1 text-[#B8B0A4] text-xs leading-relaxed line-clamp-2">{product.description}</p>
      )}

      <AnimatePresence initial={false}>
        {qty > 0 && (
          <motion.div
            key="qty"
            initial={{ opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-2 border border-white/10 bg-[#151412] px-2 py-1 rounded-lg">
                <motion.button
                  whileTap={{ scale: 0.8 }}
                  onClick={() => setQty(product.id, qty - 1)}
                  className="w-7 h-7 flex items-center justify-center text-[#B8B0A4] hover:text-white transition-colors"
                  aria-label={`Quitar una unidad de ${product.name}`}
                >
                  <Minus size={13} strokeWidth={2} />
                </motion.button>
                <span className="relative w-5 h-5 overflow-hidden text-center text-xs font-body font-bold text-[#F6F2EA]">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={qty}
                      initial={{ y: 12, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: -12, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      {qty}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <motion.button
                  whileTap={{ scale: 0.8 }}
                  onClick={() => add(product.id)}
                  className="w-7 h-7 flex items-center justify-center text-[#B8B0A4] hover:text-[#D89A52] transition-colors"
                  aria-label={`Agregar una unidad de ${product.name}`}
                >
                  <Plus size={13} strokeWidth={2} />
                </motion.button>
              </div>
              <motion.button
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.8 }}
                onClick={() => remove(product.id)}
                className="text-[10px] font-body font-bold text-[#C2410C] hover:text-[#C2410C]/80 transition-colors p-2"
                aria-label={`Eliminar ${product.name} del carrito`}
              >
                <X size={14} strokeWidth={2} />
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  )
}
