import { useState } from 'react'
import { useLocation, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { QrCode, Printer, Smartphone } from 'lucide-react'
import QrGenerator from '@/components/qr/QrGenerator'

export default function QrPage() {
  const location = useLocation()
  const [mesa, setMesa] = useState(
    () => (new URLSearchParams(location.search).get('mesa') || '').replace(/\D/g, '').slice(0, 3)
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="max-w-[520px] mx-auto px-4 py-8"
    >
      <div className="flex items-center gap-2 mb-6">
        <span className="flex">
          <QrCode size={20} strokeWidth={2} className="text-amber" />
        </span>
        <h1 className="font-display font-bold text-cream text-xl tracking-tight">Código QR de mesa</h1>
      </div>
      <p className="text-stone text-sm leading-relaxed mb-6">
        Genera el código QR para que tus clientes escaneen y vean la carta desde su celular.
      </p>
      <QrGenerator mesa={mesa} onMesaChange={setMesa} />
      <div className="mt-8 flex flex-col sm:flex-row gap-3">
        <motion.button
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => window.print()}
          className="flex-1 btn-ghost"
        >
          <Printer size={16} strokeWidth={2} /> Imprimir tarjeta de mesa
        </motion.button>
        <Link to="/" className="flex-1 btn-ghost">
          <Smartphone size={16} strokeWidth={2} /> Volver a la carta
        </Link>
      </div>
    </motion.div>
  )
}
