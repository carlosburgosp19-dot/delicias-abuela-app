import { useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import { Download, Hash } from 'lucide-react'
import { business } from '@/data/business'

export default function QrGenerator({ mesa = '', onMesaChange }) {
  const qrRef = useRef(null)
  const base = `${window.location.origin}/`
  const target = mesa ? `${base}?mesa=${mesa}` : base

  const handleMesaChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 3)
    onMesaChange(val)
  }

  const downloadPNG = () => {
    const svg = qrRef.current?.querySelector('svg')
    if (!svg) return
    const size = 320
    const svgData = new XMLSerializer().serializeToString(svg)
    const img = new Image()
    img.onload = () => {
      const margin = 40
      const canvas = document.createElement('canvas')
      canvas.width = size + margin * 2
      canvas.height = size + margin * 2
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, margin, margin, size, size)
      const link = document.createElement('a')
      link.download = `qr-delicias-abuela${mesa ? `-mesa-${mesa}` : ''}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    }
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor="qr-mesa" className="flex items-center gap-1.5 text-[11px] font-body text-stone uppercase tracking-wider">
            <Hash size={14} strokeWidth={2} /> Número de mesa (opcional)
          </label>
          <input
            id="qr-mesa"
            type="text"
            inputMode="numeric"
            placeholder="Ej. 5"
            value={mesa}
            onChange={handleMesaChange}
            className="input-field"
            maxLength={3}
          />
        </div>
        <div className="flex items-end">
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={downloadPNG}
            className="w-full sm:w-auto btn-ghost"
          >
            <Download size={16} strokeWidth={2} /> Descargar PNG
          </motion.button>
        </div>
      </div>

      <div className="print-only-card space-y-4">
        <div className="flex justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={target}
              ref={qrRef}
              initial={{ opacity: 0, scale: 0.92, rotateY: -25 }}
              animate={{ opacity: 1, scale: 1, rotateY: 0 }}
              exit={{ opacity: 0, scale: 0.92, rotateY: 25 }}
              transition={{ duration: 0.3 }}
              className="p-4 bg-cream rounded-xl border border-white/20 shadow-2xl shadow-black/50"
            >
              <QRCodeSVG value={target} size={320} fgColor="#141210" level="H" className="max-w-full h-auto" />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="bg-surface border border-white/10 p-4 rounded-xl text-center">
          <p className="font-display font-bold text-cream text-sm">{business.name}</p>
          <p className="text-[10px] text-stone/60 uppercase tracking-wider mt-1">Restaurante · Santa Cruz de Lorica, Córdoba</p>
          <p className="text-xs text-stone mt-2">
            Escanea para ver la carta y pedir{mesa ? ` · Mesa ${mesa}` : ''}
          </p>
          <p className="text-[10px] text-stone/50 mt-1 break-all">{target}</p>
        </div>
      </div>
    </div>
  )
}
