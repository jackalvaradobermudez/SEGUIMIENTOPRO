'use client'

import { useState } from 'react'
import { ProductPhoto } from '@/components/products/product-photo'
import type { Cart } from '@/lib/catalog-cart'
import type { ProductLine } from '@/lib/product-lines'
import type { PublicProduct } from '@/lib/public-catalog'
import { formatCurrency } from '@/lib/utils'
import { Quantity } from './quantity'

export function PublicLineCard({
  line,
  cart,
  currency,
  setQuantity,
}: {
  line: ProductLine<PublicProduct>
  cart: Cart
  currency: string
  setQuantity: (id: string, quantity: number) => void
}) {
  const [chosenId, setChosenId] = useState('')
  const { item, label } =
    line.options.find((o) => o.item.id === chosenId) ?? line.options.find((o) => cart[o.item.id]) ?? line.options[0]
  const quantity = Math.min(cart[item.id] ?? 0, item.maxQuantity)

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
      <ProductPhoto src={item.photo} className="aspect-square w-full" iconSize={40} />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h2 className="text-sm font-semibold leading-tight text-slate-900">{line.title}</h2>
        <div className="mt-auto flex flex-col gap-2">
          {line.kind && (
            <select
              value={item.id}
              onChange={(e) => setChosenId(e.target.value)}
              aria-label={`Elegir ${line.kind} de ${line.title}`}
              // Con letra de menos de 16 px, el iPhone acerca la página al tocarlo.
              className="h-11 w-full rounded-lg border border-slate-200 bg-white !px-2 !py-0 text-base sm:text-sm"
            >
              {line.options.map((o) => (
                <option key={o.item.id} value={o.item.id}>
                  {o.label}
                  {cart[o.item.id] ? ` (${cart[o.item.id]})` : ''}
                </option>
              ))}
            </select>
          )}
          <p className="font-bold tabular-nums text-slate-900">{formatCurrency(item.price, currency)}</p>
          <Quantity
            name={line.kind ? `${line.title} ${label}` : line.title}
            quantity={quantity}
            max={item.maxQuantity}
            onChange={(next) => setQuantity(item.id, next)}
          />
          {quantity > 0 && quantity >= item.maxQuantity && <p className="text-xs text-slate-600">Es lo máximo que puedes pedir ahora.</p>}
        </div>
      </div>
    </article>
  )
}
