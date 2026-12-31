'use client'

import { useMemo, useState } from 'react'
import { ProductPhoto } from '@/components/products/product-photo'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { highlightMatches, searchProducts } from '@/lib/product-search'
import { formatUnits } from '@/lib/inventory'
import { formatCurrency } from '@/lib/utils'

const MAX_VISIBLE = 40

/** Ancho del visor: en el celular, toda la pantalla; en el computador, bastante más que el campo. */
export const PRODUCT_LIST_WIDTH = 'w-[min(44rem,calc(100vw-2rem))] p-0'

function Highlight({ text, query }: { text: string; query: string }) {
  return highlightMatches(text, query).map((part, i) =>
    part.match ? (
      <mark key={i} className="rounded-sm bg-amber-200 font-semibold text-inherit">
        {part.text}
      </mark>
    ) : (
      part.text
    ),
  )
}

type ListedProduct = {
  id: string
  name: string
  sku: string | null
  category: string | null
  default_price: number
  image_url: string | null
  /** Solo ventas y cotizaciones muestran cuánto hay. */
  track_stock?: boolean
  stock?: number | null
}

/** Lista con buscador para elegir un producto en pedidos, ventas y cotizaciones. */
export function ProductSearchList<T extends ListedProduct>({
  products,
  currency,
  emptyText,
  onSelect,
}: {
  products: T[]
  currency: string
  emptyText: string
  onSelect: (product: T) => void
}) {
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchProducts(products, query), [products, query])

  return (
    <Command shouldFilter={false}>
      <CommandInput placeholder="Buscar por nombre, tono o SKU..." className="text-base! font-medium" value={query} onValueChange={setQuery} />
      <CommandList className="max-h-[max(9rem,min(26rem,calc(var(--available-height,100vh)-7rem)))]">
        <CommandEmpty>{emptyText}</CommandEmpty>
        <CommandGroup>
          {results.slice(0, MAX_VISIBLE).map((product) => (
            <CommandItem key={product.id} value={product.id} onSelect={() => onSelect(product)}>
              <ProductPhoto src={product.image_url} className="size-9 rounded-md" />
              <span className="flex min-w-0 flex-1 flex-col gap-x-4 gap-y-0.5 sm:flex-row sm:items-center">
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug">
                    <Highlight text={product.name} query={query} />
                  </span>
                  {(product.sku || product.category) && (
                    <span className="block text-xs opacity-70">
                      {product.sku && <Highlight text={product.sku} query={query} />}
                      {product.sku && product.category && ' · '}
                      {product.category && <Highlight text={product.category} query={query} />}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs tabular-nums sm:text-right">
                  <span className="font-medium sm:block sm:text-sm">{formatCurrency(product.default_price, currency)}</span>
                  {product.track_stock && (
                    <span className="opacity-70">
                      <span className="sm:hidden"> · </span>
                      {Number(product.stock) > 0 ? `Tienes ${formatUnits(Number(product.stock))}` : 'Agotado'}
                    </span>
                  )}
                </span>
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
        {results.length > MAX_VISIBLE && (
          <p className="px-3 py-2 text-xs opacity-70">Hay {results.length - MAX_VISIBLE} más. Escribe para encontrarlos.</p>
        )}
      </CommandList>
    </Command>
  )
}
