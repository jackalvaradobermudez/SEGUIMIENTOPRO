'use client'

import { useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { linkBarcodeAction } from '@/app/dashboard/catalog/barcode-actions'
import { ProductPhoto } from '@/components/products/product-photo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { BarcodeLink } from '@/lib/barcodes'
import { searchProducts } from '@/lib/product-search'

export type LinkableProduct = {
  name: string
  sku: string | null
  category: string | null
  photo: string | null
  productId: string | null
  catalogId: string | null
}

const VISIBLE = 6

/** La primera vez que aparece un código, la consultora dice de qué producto es. */
export function LinkCode<T extends LinkableProduct>({
  code,
  products,
  onLinked,
  onCancel,
}: {
  code: string
  products: T[]
  onLinked: (product: T, link: BarcodeLink) => void
  onCancel: () => void
}) {
  const [query, setQuery] = useState('')
  const [saving, startSaving] = useTransition()
  const found = useMemo(() => (query.trim() ? searchProducts(products, query).slice(0, VISIBLE) : []), [products, query])

  function choose(product: T) {
    startSaving(async () => {
      const link: BarcodeLink = { code, product_id: product.productId, catalog_product_id: product.catalogId }
      const result = await linkBarcodeAction(link)
      if (result.error) toast.error(result.error)
      else onLinked(product, link)
    })
  }

  return (
    <section className="flex flex-col gap-3" id="link-code" aria-label="Enlazar el código">
      <div>
        <h3 className="font-semibold">¿Qué producto es?</h3>
        <p className="text-sm text-[var(--text-secondary)]">El código {code} es nuevo. Elígelo una vez y la próxima lo reconocemos.</p>
      </div>
      <Input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar producto, tono o SKU…"
        aria-label="Buscar el producto del código"
        className="h-11 text-base"
      />
      {query.trim() && found.length === 0 && <p className="text-sm">No encontramos ese producto.</p>}
      <ul className="flex flex-col divide-y divide-[var(--border)]">
        {found.map((product) => (
          <li key={product.productId ?? product.catalogId}>
            <button
              type="button"
              disabled={saving}
              onClick={() => choose(product)}
              className="flex w-full items-center gap-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-50"
            >
              <ProductPhoto src={product.photo} className="size-11 rounded-lg" />
              <span className="min-w-0">
                <span className="block leading-tight">{product.name}</span>
                {product.sku && <span className="text-xs text-[var(--text-secondary)]">SKU {product.sku}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="outline" className="h-10" onClick={onCancel}>
        Omitir este código
      </Button>
    </section>
  )
}
