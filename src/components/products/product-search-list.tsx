'use client'

import { useMemo, useState } from 'react'
import { ProductPhoto } from '@/components/products/product-photo'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { searchProducts } from '@/lib/product-search'
import { formatUnits } from '@/lib/inventory'
import { formatCurrency } from '@/lib/utils'

const MAX_VISIBLE = 40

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
      <CommandInput placeholder="Buscar por nombre o SKU..." value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>{emptyText}</CommandEmpty>
        <CommandGroup>
          {results.slice(0, MAX_VISIBLE).map((product) => (
            <CommandItem key={product.id} value={product.id} onSelect={() => onSelect(product)}>
              <ProductPhoto src={product.image_url} className="size-9 rounded-md" />
              <span className="min-w-0 flex-1">
                <span className="block leading-tight">{product.name}</span>
                <span className="text-xs opacity-70 tabular-nums">
                  {formatCurrency(product.default_price, currency)}
                  {product.track_stock && ` · ${Number(product.stock) > 0 ? `Tienes ${formatUnits(Number(product.stock))}` : 'Agotado'}`}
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
