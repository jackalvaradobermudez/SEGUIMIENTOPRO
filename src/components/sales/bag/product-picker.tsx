'use client'

import { useMemo, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { ProductPhoto } from '@/components/products/product-photo'
import type { ProductOption } from '@/components/forms/sale-item-row'
import { formatUnits } from '@/lib/inventory'
import type { OptionKind, ProductLine } from '@/lib/product-lines'
import { bestSellers, linesInCategory, quantityOf, searchLines, type BagItem } from '@/lib/sale-bag'
import { cn, formatCurrency } from '@/lib/utils'
import { Chip, SheetBody, BigButton, Stepper } from './parts'
import { SheetClose } from '@/components/ui/sheet'

export type BagActions = {
  items: BagItem[]
  currency: string
  onAdd: (product: ProductOption) => void
  onRemove: (productId: string) => void
}

const PAGE = 24
const BEST = 'mas-vendidos'
const ALL = 'todos'
const PLURAL: Record<OptionKind, string> = { tono: 'tonos', aroma: 'aromas', 'tipo de piel': 'tipos de piel' }

/** Lo que falta o está por acabarse; si alcanza, no dice nada. */
export function StockNote({ product, quantity }: { product: ProductOption; quantity: number }) {
  if (!product.track_stock) return null
  const stock = Math.max(Number(product.stock) || 0, 0)
  if (quantity > stock && stock > 0) return <span className="block text-[13px] text-red-700">Solo tienes {formatUnits(stock)}</span>
  if (stock === 0) return <span className="block text-[13px] text-[var(--text-secondary)]">No tienes en casa</span>
  if (stock <= 1) return <span className="block text-[13px] text-[var(--text-secondary)]">Te queda {formatUnits(stock)}</span>
  return null
}

function Tile({
  line,
  items,
  currency,
  onAdd,
  onRemove,
  onOpenLine,
}: BagActions & { line: ProductLine<ProductOption>; onOpenLine: (line: ProductLine<ProductOption>) => void }) {
  const quantity = line.options.reduce((sum, { item }) => sum + quantityOf(items, item.id), 0)
  const single = line.kind === null
  // De una línea se muestra el tono que ya está en la bolsa o el primero que haya en casa.
  const { item: shown } =
    line.options.find(({ item }) => quantityOf(items, item.id) > 0) ??
    line.options.find(({ item }) => item.image_url && (item.stock ?? 0) > 0) ??
    line.options.find(({ item }) => item.image_url) ??
    line.options[0]
  const open = () => (single ? onAdd(shown) : onOpenLine(line))
  const action = single ? `Agregar ${line.title}` : `Elegir ${line.kind} de ${line.title}`
  const prices = line.options.map(({ item }) => Number(item.default_price))

  return (
    <li className="min-w-0">
      <div className="relative">
        <button
          type="button"
          onClick={open}
          aria-label={action}
          className={cn(
            'block aspect-[1/1.05] w-full overflow-hidden rounded-3xl bg-[var(--surface-3)] active:opacity-90',
            quantity > 0 && 'outline-[3px] outline-solid outline-primary',
          )}
        >
          <ProductPhoto src={shown.image_url} className="h-full w-full bg-transparent object-cover" iconSize={40} />
        </button>
        <span className="absolute bottom-2 right-2">
          {quantity > 0 && single ? (
            <Stepper quantity={quantity} name={line.title} onAdd={() => onAdd(shown)} onRemove={() => onRemove(shown.id)} />
          ) : (
            <button
              type="button"
              onClick={open}
              tabIndex={-1}
              aria-hidden
              className={cn(
                'flex size-11 items-center justify-center rounded-full font-bold shadow-md',
                quantity > 0 ? 'bg-primary text-primary-foreground' : 'bg-white text-primary',
              )}
            >
              {quantity > 0 ? quantity : <Plus className="size-5" />}
            </button>
          )}
        </span>
      </div>
      <p className="mt-2 line-clamp-3 text-[15px] font-medium leading-snug" title={line.title}>
        {line.title}
      </p>
      <p className="text-[15px] font-bold tabular-nums">
        {Math.min(...prices) < Math.max(...prices) && <span className="font-normal">Desde </span>}
        {formatCurrency(Math.min(...prices), currency)}
      </p>
      {line.kind ? (
        <p className="text-[13px] text-[var(--text-secondary)]">
          {line.options.length} {PLURAL[line.kind]}
        </p>
      ) : (
        <StockNote product={shown} quantity={quantity} />
      )}
    </li>
  )
}

/** Buscador, categorías y fotos: un toque agrega. */
export function ProductPicker({
  products,
  sold,
  onOpenLine,
  ...bag
}: BagActions & {
  products: ProductOption[]
  sold: Record<string, number>
  onOpenLine: (line: ProductLine<ProductOption>) => void
}) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  // Con muy poca historia, «Más vendidos» no ayuda a encontrar nada.
  const best = useMemo(() => {
    const lines = bestSellers(products, sold)
    return lines.length >= 4 ? lines : []
  }, [products, sold])
  const [category, setCategory] = useState(best.length > 0 ? BEST : ALL)
  const categories = useMemo(
    () => [...new Set(products.flatMap((p) => (p.category ? [p.category] : [])))].sort((a, b) => a.localeCompare(b, 'es')),
    [products],
  )
  const lines = useMemo(() => {
    if (query.trim()) return searchLines(products, query)
    if (category === BEST) return best
    return linesInCategory(products, category === ALL ? null : category)
  }, [products, best, query, category])

  const tabs = [...(best.length > 0 ? [[BEST, 'Más vendidos']] : []), [ALL, 'Todos'], ...categories.map((name) => [name, name])]

  return (
    <section aria-label="Productos">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden />
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          id="sale-product-search"
          aria-label="Buscar un producto o tono"
          placeholder="Busca un producto o tono"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setLimit(PAGE)
          }}
          onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          className="h-14 w-full pl-12! pr-12! text-base!"
        />
        {query && (
          <button
            type="button"
            aria-label="Borrar búsqueda"
            onClick={() => setQuery('')}
            className="absolute right-1.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      {!query && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 pt-3 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0" id="sale-categories">
          {tabs.map(([value, label]) => (
            <Chip
              key={value}
              pressed={category === value}
              onClick={() => {
                setCategory(value)
                setLimit(PAGE)
              }}
            >
              {label}
            </Chip>
          ))}
        </div>
      )}

      {lines.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-5 pt-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" id="sale-products">
          {lines.slice(0, limit).map((line) => (
            <Tile key={line.kind ? line.key : line.options[0].item.id} line={line} onOpenLine={onOpenLine} {...bag} />
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-[var(--text-secondary)]">
          {query
            ? `No encontré «${query.trim()}». Prueba con una sola palabra, como «labial» o «base».`
            : 'Aún no tienes productos. Agrégalos desde el catálogo para venderlos aquí.'}
        </p>
      )}
      {lines.length > limit && (
        <Chip className="mx-auto mt-6 block" onClick={() => setLimit(limit + PAGE)}>
          Ver más
        </Chip>
      )}
    </section>
  )
}

/** Los tonos de una línea, cada uno con su foto. */
export function LineSheet({ line, ...bag }: BagActions & { line: ProductLine<ProductOption> }) {
  return (
    <SheetBody title={line.title} footer={<SheetClose render={<BigButton />}>Listo</SheetClose>}>
      <p className="mb-3 text-[15px] text-[var(--text-secondary)]">Toca lo que lleva.</p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-4 min-[380px]:grid-cols-3" id="sale-options">
        {line.options.map(({ item, label }) => {
          const quantity = quantityOf(bag.items, item.id)
          return (
            <li key={item.id} className="min-w-0 text-center">
              <div className="relative">
                <button
                  type="button"
                  aria-label={`Agregar ${item.name}`}
                  onClick={() => bag.onAdd(item)}
                  className={cn('block aspect-square w-full overflow-hidden rounded-2xl bg-[var(--surface-3)]', quantity > 0 && 'outline-[3px] outline-solid outline-primary')}
                >
                  <ProductPhoto src={item.image_url} className="h-full w-full bg-transparent object-cover" iconSize={28} />
                </button>
                {quantity > 0 && (
                  <span className="absolute -bottom-2 left-1/2 origin-bottom -translate-x-1/2 scale-90">
                    <Stepper quantity={quantity} name={item.name} onAdd={() => bag.onAdd(item)} onRemove={() => bag.onRemove(item.id)} />
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm font-medium leading-tight">{label}</p>
              <StockNote product={item} quantity={quantity} />
            </li>
          )
        })}
      </ul>
    </SheetBody>
  )
}
