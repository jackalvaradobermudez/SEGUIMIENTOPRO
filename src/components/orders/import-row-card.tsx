'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { ProductPhoto } from '@/components/products/product-photo'
import { PRODUCT_LIST_WIDTH, ProductSearchList } from '@/components/products/product-search-list'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { ImportOption, ImportRow, Link, Match } from '@/lib/order-import'
import { cn } from '@/lib/utils'

export type RowState = { arrived: number; link: Link; /** false: se reconoció por el nombre y falta que lo confirmen. */ isConfirmed: boolean }

const STEP = 'flex size-9 shrink-0 items-center justify-center text-[var(--brand-600)] hover:bg-slate-100 disabled:opacity-40'

/** Un producto de la orden: cuántos llegaron y a qué producto del negocio suma. */
export function ImportRowCard({
  row,
  state: { arrived, link, isConfirmed },
  match,
  options,
  currency,
  onChange,
}: {
  row: ImportRow
  state: RowState
  match: Match | null
  options: ImportOption[]
  currency: string
  onChange: (change: Partial<RowState>) => void
}) {
  const [open, setOpen] = useState(false)
  const option = link.kind === 'option' ? options.find((o) => o.id === link.optionId) : undefined
  const isPending = arrived > 0 && (!isConfirmed || (link.kind === 'new' && !link.price))
  const pick = (optionId: string) => onChange({ link: { kind: 'option', optionId }, isConfirmed: true })
  const setNew = () => onChange({ link: { kind: 'new', price: row.listPrice }, isConfirmed: true })
  const isOther = option && match?.option.id !== option.id

  return (
    <li
      className={cn('flex flex-col gap-3 py-4 first:pt-1 last:pb-1', arrived === 0 && 'opacity-60')}
      data-sku={row.sku}
      data-pending={isPending || undefined}
    >
      <div className="flex items-start gap-3">
        <ProductPhoto src={option?.image_url ?? null} className="size-12 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-medium">{option?.name ?? row.name}</p>
          <p className="text-xs text-[var(--text-secondary)]">
            SKU {row.sku}
            {row.sets.length > 0 && ` · De ${row.sets.join(' y ')}`}
          </p>
          {isOther && <p className="text-xs text-[var(--text-secondary)]">En la orden: {row.name}</p>}
          {option && !option.productId && <p className="text-xs text-[var(--text-secondary)]">Nuevo: se agrega a tus productos</p>}
          {option && !option.isActive && <p className="text-xs text-[var(--text-secondary)]">Estaba desactivado: se vuelve a activar</p>}
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger render={<button type="button" className="mt-1 py-1 text-xs font-medium text-primary underline-offset-2 hover:underline" />}>
              {link.kind === 'new' ? 'Buscar en mis productos' : 'Cambiar producto'}
            </PopoverTrigger>
            <PopoverContent align="start" className={PRODUCT_LIST_WIDTH}>
              <ProductSearchList
                products={options}
                currency={currency}
                emptyText="No está en tus productos ni en el catálogo."
                onSelect={(chosen) => {
                  pick(chosen.id)
                  setOpen(false)
                }}
              />
            </PopoverContent>
          </Popover>
        </div>
        <div className="shrink-0 text-right">
          <div role="group" aria-label={`Cuántos llegaron de ${row.name}`} className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
            <button type="button" className={STEP} disabled={arrived === 0} onClick={() => onChange({ arrived: arrived - 1 })} aria-label="Llegó uno menos">
              <Minus size={14} />
            </button>
            <span className="w-7 text-center font-semibold tabular-nums" aria-live="polite">{arrived}</span>
            <button type="button" className={STEP} disabled={arrived >= row.units} onClick={() => onChange({ arrived: arrived + 1 })} aria-label="Llegó uno más">
              <Plus size={14} />
            </button>
          </div>
          {arrived < row.units && <p className="mt-1 text-xs font-medium text-[var(--warning)]">de {row.units} pedidos</p>}
        </div>
      </div>

      {arrived > 0 && (link.kind === 'new' || !isConfirmed) && (
        <div className={cn('flex flex-wrap items-center gap-2 text-sm sm:ml-15', isPending && 'rounded-xl bg-[var(--warning-soft)] p-3')}>
          {!isConfirmed && option && (
            <>
              <p className="basis-full">
                En la orden dice «{row.name}». ¿Es {option.productId ? 'este producto tuyo' : 'este del catálogo'}?
              </p>
              <Button type="button" size="sm" onClick={() => onChange({ isConfirmed: true })}>Sí, es este</Button>
              <Button type="button" size="sm" variant="outline" onClick={setNew}>No, es nuevo</Button>
            </>
          )}
          {link.kind === 'new' && (
            <>
              <label className="flex basis-full flex-wrap items-center gap-x-3 gap-y-1">
                <span>Producto nuevo. Precio a clientes por unidad:</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  className="h-9 w-32 bg-white"
                  value={link.price ? link.price.toLocaleString('es-CO') : ''}
                  placeholder="$"
                  onChange={(event) => onChange({ link: { kind: 'new', price: Number(event.target.value.replace(/\D/g, '')) || null } })}
                />
              </label>
              {match && (
                <Button type="button" size="sm" variant="outline" className="h-auto min-h-8 max-w-full py-1 text-left whitespace-normal" onClick={() => pick(match.option.id)}>
                  Es {match.option.name}
                  {match.option.sku && ` (SKU ${match.option.sku})`}
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </li>
  )
}
