import { createContext, useContext, useState, useCallback, useEffect, useMemo } from 'react'
import { trackEvent } from '@/utils/analytics'

const STORAGE_KEY = 'delicias_abuela_cart'
const CartContext = createContext(null)

const loadCart = (menuItems) => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return []
    const parsed = JSON.parse(saved)
    if (!Array.isArray(parsed)) return []
    const validIds = new Set(menuItems.map((i) => i.id))
    return parsed
      .filter((item) => item && typeof item.id === 'string' && validIds.has(item.id) && Number.isInteger(item.qty) && item.qty > 0)
      .map((item) => ({ id: item.id, qty: item.qty }))
  } catch {
    return []
  }
}

export function CartProvider({ children, menuItems }) {
  const [lines, setLines] = useState(() => loadCart(menuItems))
  const [sheetOpen, setSheetOpen] = useState(false)
  const [bump, setBump] = useState(0)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(lines)) } catch { /* ignore */ }
  }, [lines])

  const add = useCallback((productId) => {
    setLines((prev) => {
      const existing = prev.find((i) => i.id === productId)
      if (existing) {
        return prev.map((i) => (i.id === productId ? { ...i, qty: i.qty + 1 } : i))
      }
      return [...prev, { id: productId, qty: 1 }]
    })
    setBump((b) => b + 1)
    trackEvent('add_to_cart', { productId })
  }, [])

  const setQty = useCallback((id, qty) => {
    if (qty < 1) {
      setLines((prev) => prev.filter((i) => i.id !== id))
      return
    }
    setLines((prev) => prev.map((i) => (i.id === id ? { ...i, qty } : i)))
  }, [])

  const remove = useCallback((id) => {
    setLines((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const clear = useCallback(() => setLines([]), [])

  const itemLookup = useMemo(() => {
    const map = new Map()
    menuItems.forEach((i) => map.set(i.id, i))
    return map
  }, [menuItems])

  const items = useMemo(
    () =>
      lines
        .map((line) => {
          const product = itemLookup.get(line.id)
          if (!product) return null
          return { ...line, name: product.name, price: product.price, image: product.image }
        })
        .filter(Boolean),
    [lines, itemLookup]
  )

  const total = useMemo(() => items.reduce((sum, item) => sum + item.price * item.qty, 0), [items])
  const count = useMemo(() => items.reduce((sum, item) => sum + item.qty, 0), [items])

  const value = useMemo(
    () => ({ items, add, setQty, remove, clear, total, count, sheetOpen, setSheetOpen, bump }),
    [items, add, setQty, remove, clear, total, count, sheetOpen, bump]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useCartContext() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCartContext debe usarse dentro de CartProvider')
  return ctx
}
