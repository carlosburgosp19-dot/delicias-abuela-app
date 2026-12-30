import { AnimatePresence, motion } from 'framer-motion'
import { Search, X } from 'lucide-react'

export default function SearchBar({ value, onChange }) {
  return (
    <div className="max-w-[520px] mx-auto px-4 py-4">
      <div className="relative group">
        <Search
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B8B0A4]/60 group-focus-within:text-[#D89A52] transition-colors pointer-events-none"
        />
        <input
          type="text"
          inputMode="search"
          placeholder="Buscar plato o ingrediente…"
          value={value}
          onChange={onChange}
          className="w-full pl-10 pr-10 py-3 rounded-lg border border-white/10 bg-[#151412] text-[#F6F2EA] placeholder-[#B8B0A4]/50 text-sm focus:ring-2 focus:ring-[#D89A52] focus:border-[#D89A52] outline-none transition-all"
          aria-label="Buscar en la carta"
        />
        <AnimatePresence>
          {value && (
            <motion.button
              type="button"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              whileTap={{ scale: 0.85 }}
              transition={{ duration: 0.15 }}
              onClick={() => onChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[#B8B0A4] hover:text-[#F6F2EA] hover:bg-white/10 transition-colors"
            >
              <X size={14} strokeWidth={2} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
