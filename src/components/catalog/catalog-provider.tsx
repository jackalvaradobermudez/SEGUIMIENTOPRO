'use client'

import { createContext, useContext, useMemo, useState } from 'react'
import { toast } from 'sonner'
import type { BarcodeLink } from '@/lib/barcodes'
import { NO_FILTERS, type CatalogFilters, type CatalogItem } from '@/lib/catalog'
import { MAX_LINES, MAX_QUANTITY, type Cart } from '@/lib/catalog-cart'
import type { DiscountTier } from '@/lib/monthly'
import { saveCart, useCatalogCart } from '@/lib/use-catalog-cart'

type Props = {
  items: CatalogItem[]
  businessId: string
  currency: string
  /** Descuentos del programa; vacío si no se conocen. */
  tiers: DiscountTier[]
  /** Lo ya pedido este mes, a precio de catálogo. */
  orderedThisMonth: number
  /** Los códigos de barras que el negocio ya enlazó. */
  barcodes: BarcodeLink[]
}

type CatalogContext = Props & {
  cart: Cart
  setQuantity: (id: string, quantity: number) => void
  filters: CatalogFilters
  setFilters: (changes: Partial<CatalogFilters>) => void
  visible: number
  showMore: () => void
}

const PAGE_SIZE = 60
const Context = createContext<CatalogContext | null>(null)

export function useCatalog() {
  const value = useContext(Context)
  if (!value) throw new Error('useCatalog se usa dentro de CatalogProvider')
  return value
}

export function CatalogProvider({ children, ...props }: Props & { children: React.ReactNode }) {
  const { items, businessId } = props
  const saved = useCatalogCart(businessId)
  const [filters, setFilters] = useState(NO_FILTERS)
  const [visible, setVisible] = useState(PAGE_SIZE)

  // Un producto que ya no existe o se desactivó sale de la selección.
  const cart = useMemo(() => {
    const usable = new Set(items.filter((i) => i.isActive).map((i) => i.id))
    return Object.fromEntries(Object.entries(saved).filter(([id]) => usable.has(id)))
  }, [items, saved])

  function setQuantity(id: string, quantity: number) {
    if (!cart[id] && Object.keys(cart).length >= MAX_LINES) {
      toast.error(`Puedes elegir hasta ${MAX_LINES} productos a la vez.`)
      return
    }
    const next = { ...cart }
    if (quantity > 0) next[id] = Math.min(Math.floor(quantity), MAX_QUANTITY)
    else delete next[id]
    saveCart(businessId, next)
  }

  return (
    <Context
      value={{
        ...props,
        cart,
        setQuantity,
        filters,
        setFilters: (changes) => {
          setFilters((prev) => ({ ...prev, ...changes }))
          setVisible(PAGE_SIZE)
        },
        visible,
        showMore: () => setVisible((v) => v + PAGE_SIZE),
      }}
    >
      {children}
    </Context>
  )
}
