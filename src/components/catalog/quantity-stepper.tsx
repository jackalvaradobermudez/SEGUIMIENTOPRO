'use client'

import { Minus, Plus } from 'lucide-react'
import type { CatalogItem } from '@/lib/catalog'
import { MAX_QUANTITY } from '@/lib/catalog-cart'
import { cn } from '@/lib/utils'
import { useCatalog } from './catalog-provider'

const STEP = 'flex h-full w-9 shrink-0 items-center justify-center text-[var(--brand-600)] hover:bg-slate-100 disabled:opacity-40'

/** «Agregar» y, cuando ya está elegido, la cantidad con − y +. */
export function QuantityStepper({ item, name, className }: { item: CatalogItem; name: string; className?: string }) {
  const { cart, setQuantity } = useCatalog()
  const quantity = cart[item.id] ?? 0

  if (!item.isActive) {
    return <p className="text-xs text-[var(--text-secondary)]">Desactivado en tus productos</p>
  }

  if (quantity === 0) {
    return (
      <button
        type="button"
        onClick={() => setQuantity(item.id, 1)}
        aria-label={`Agregar ${name}`}
        className={cn(
          'inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-slate-100 px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200',
          className,
        )}
      >
        <Plus size={14} />
        Agregar
      </button>
    )
  }

  return (
    <div
      role="group"
      aria-label={`Cantidad de ${name}`}
      className={cn('inline-flex h-9 items-center overflow-hidden rounded-lg border border-[var(--brand-500)] bg-white', className)}
    >
      <button type="button" className={STEP} onClick={() => setQuantity(item.id, quantity - 1)} aria-label="Quitar uno">
        <Minus size={14} />
      </button>
      <input
        // Al cambiar con los botones se vuelve a crear, para mostrar la cantidad nueva.
        key={quantity}
        type="text"
        inputMode="numeric"
        defaultValue={quantity}
        aria-label="Cantidad"
        onFocus={(e) => e.target.select()}
        onBlur={(e) => {
          const next = Number(e.target.value)
          if (Number.isInteger(next) && next >= 0) setQuantity(item.id, next)
          e.target.value = String(quantity)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className="h-full w-full min-w-8 flex-1 !border-0 !bg-transparent !p-0 text-center text-sm font-semibold tabular-nums !shadow-none outline-none"
      />
      <button
        type="button"
        className={STEP}
        disabled={quantity >= MAX_QUANTITY}
        onClick={() => setQuantity(item.id, quantity + 1)}
        aria-label="Agregar uno"
      >
        <Plus size={14} />
      </button>
    </div>
  )
}
