'use client'

import { useState } from 'react'
import { Pencil } from 'lucide-react'
import type { ProductOption } from '@/components/forms/sale-item-row'
import { ProductPhoto } from '@/components/products/product-photo'
import { quantityOf, type BagItem } from '@/lib/sale-bag'
import { formatCurrency } from '@/lib/utils'
import { BigButton, SheetBody, Stepper } from './parts'
import { StockNote } from './product-picker'

/** Lo elegido: cantidades y, al tocar el precio, un precio especial para esta venta. */
export function BagSheet({
  items,
  products,
  currency,
  total,
  onQuantity,
  onPrice,
  onCharge,
}: {
  items: BagItem[]
  products: ProductOption[]
  currency: string
  total: number
  onQuantity: (index: number, change: number) => void
  onPrice: (index: number, price: number) => void
  onCharge: () => void
}) {
  const [editing, setEditing] = useState<number | null>(null)
  const productById = new Map(products.map((p) => [p.id, p]))

  return (
    <SheetBody title="Tu bolsa" footer={<BigButton onClick={onCharge}>Cobrar {formatCurrency(total, currency)}</BigButton>}>
      <ul id="bag-items">
        {items.map((item, index) => {
          const product = item.product_id ? productById.get(item.product_id) : undefined
          const listPrice = product ? Number(product.default_price) : item.unit_price
          return (
            <li key={`${item.product_id ?? item.description}-${index}`} className="flex items-center gap-3 border-b border-[var(--border)] py-3">
              <ProductPhoto src={product?.image_url ?? null} className="h-16 w-14 rounded-[14px] bg-[var(--surface-3)] object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium leading-snug">{item.description}</p>
                {editing === index ? (
                  <form
                    className="flex items-center gap-2 pt-1"
                    onSubmit={(event) => {
                      event.preventDefault()
                      event.stopPropagation()
                      setEditing(null)
                    }}
                  >
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      inputMode="decimal"
                      autoFocus
                      aria-label={`Precio por unidad de ${item.description}`}
                      defaultValue={item.unit_price}
                      onFocus={(event) => event.target.select()}
                      onChange={(event) => {
                        const price = event.target.valueAsNumber
                        if (price >= 0) onPrice(index, price)
                      }}
                      className="h-11 w-28 text-base!"
                    />
                    <button type="submit" className="h-11 px-1 font-semibold text-primary">
                      Listo
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(index)}
                    aria-label={`Cambiar el precio de ${item.description}`}
                    className="flex min-h-11 items-center gap-1.5 text-[15px] font-bold tabular-nums"
                  >
                    {formatCurrency(item.unit_price, currency)}
                    {item.unit_price !== listPrice && (
                      <s className="font-normal text-[var(--text-secondary)]">{formatCurrency(listPrice, currency)}</s>
                    )}
                    <Pencil className="size-3.5 text-primary" aria-hidden />
                  </button>
                )}
                {product && <StockNote product={product} quantity={quantityOf(items, product.id)} />}
              </div>
              <Stepper
                quiet
                quantity={item.quantity}
                name={item.description}
                onAdd={() => onQuantity(index, 1)}
                onRemove={() => {
                  setEditing(null)
                  onQuantity(index, -1)
                }}
              />
            </li>
          )
        })}
      </ul>
    </SheetBody>
  )
}
