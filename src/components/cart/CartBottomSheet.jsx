import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, ShoppingCart, Trash2, Minus, Plus } from 'lucide-react'
import { useCartContext } from '@/context/CartContext'
import { formatPriceCOP } from '@/utils/whatsapp'
import { trackEvent } from '@/utils/analytics'
import CheckoutForm from './CheckoutForm'

export default function CartBottomSheet({ paymentCaps }) {
  const { items, count, setQty, remove, clear, sheetOpen, setSheetOpen } = useCartContext()

  useEffect(() => {
    if (!sheetOpen) return
    if (count > 0) trackEvent('begin_checkout', { count })
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') setSheetOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [sheetOpen, setSheetOpen, count])

  return (
    <AnimatePresence>
      {sheetOpen ? (
        <>
          <motion.div
            key="cart-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
            onClick={() => setSheetOpen(false)}
          />
          <motion.div
            key="cart-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Tu pedido"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed left-0 right-0 bottom-0 z-[70] max-h-[92dvh] rounded-t-2xl sm:rounded-none sm:w-[440px] sm:right-0 sm:left-auto sm:top-0 sm:max-h-none sm:h-dvh bg-surface border-t sm:border-t-0 sm:border-l border-white/10 shadow-2xl flex flex-col"
          >
            <div className="sm:hidden flex justify-center pt-2">
              <span className="w-10 h-1 rounded-full bg-white/20" />
            </div>
            <div className="p-4 flex items-center justify-between border-b border-white/10 shrink-0">
              <motion.button
                whileTap={{ scale: 0.9 }}
                whileHover={{ rotate: 90 }}
                onClick={() => setSheetOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-white/20 text-stone hover:text-amber transition-colors"
                aria-label="Cerrar carrito"
              >
                <X size={18} strokeWidth={2} />
              </motion.button>
              <h2 className="flex items-center gap-2 font-display font-bold text-cream text-sm">
                <ShoppingCart size={16} strokeWidth={2} /> Tu pedido
              </h2>
              <button
                onClick={() => { clear(); setSheetOpen(false) }}
                className="text-[10px] font-body font-bold text-amber hover:text-amber/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                disabled={count === 0}
              >
                Vaciar
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">
              {count === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-center py-8 text-stone/60 text-sm"
                >
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    className="flex justify-center mb-3 text-stone/40"
                  >
                    <ShoppingCart size={32} strokeWidth={1.5} />
                  </motion.div>
                  Tu carrito está vacío.<br />
                  Explora la carta y agrega tus platos favoritos.
                </motion.div>
              ) : (
                <ul className="space-y-3">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <motion.li
                        key={item.id}
                        layout
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -40, height: 0, marginTop: 0, paddingBottom: 0 }}
                        transition={{ duration: 0.25 }}
                        className="flex items-center justify-between gap-3 pb-3 border-b border-white/10 last:border-0 overflow-hidden"
                      >
                        {item.image && (
                          <img
                            src={item.image}
                            alt=""
                            width={48}
                            height={48}
                            className="w-12 h-12 rounded-lg object-cover shrink-0 bg-ink"
                            onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between gap-2">
                            <span className="text-cream font-body font-medium text-sm line-clamp-1">{item.name}</span>
                            <motion.span
                              key={item.qty}
                              initial={{ scale: 1.2, color: '#F6F2EA' }}
                              animate={{ scale: 1, color: '#D89A52' }}
                              className="font-body font-bold text-sm shrink-0"
                            >
                              {formatPriceCOP(item.price * item.qty)}
                            </motion.span>
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-[10px] font-body text-stone/70">
                              {item.qty} x {formatPriceCOP(item.price)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                onClick={() => setQty(item.id, item.qty - 1)}
                                className="w-7 h-7 flex items-center justify-center rounded-md border border-white/20 text-stone hover:text-amber transition-colors"
                                aria-label={`Restar una unidad de ${item.name}`}
                              >
                                <Minus size={12} strokeWidth={2} />
                              </motion.button>
                              <span className="w-5 text-center text-xs font-body font-bold text-cream">{item.qty}</span>
                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                onClick={() => setQty(item.id, item.qty + 1)}
                                className="w-7 h-7 flex items-center justify-center rounded-md border border-white/20 text-stone hover:text-amber transition-colors"
                                aria-label={`Sumar una unidad de ${item.name}`}
                              >
                                <Plus size={12} strokeWidth={2} />
                              </motion.button>
                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                onClick={() => remove(item.id)}
                                className="text-amber hover:text-amber/80 transition-colors p-1.5"
                                aria-label={`Eliminar ${item.name}`}
                              >
                                <Trash2 size={13} strokeWidth={2} />
                              </motion.button>
                            </div>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}

              {count > 0 && (
                <div className="pt-4 mt-4 border-t border-white/10">
                  <CheckoutForm paymentCaps={paymentCaps} />
                </div>
              )}
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  )
}
