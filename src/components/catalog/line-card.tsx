'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ProductPhoto } from '@/components/products/product-photo'
import type { CatalogItem } from '@/lib/catalog'
import { formatPoints } from '@/lib/points'
import type { OptionKind, ProductLine } from '@/lib/product-lines'
import { formatCurrency } from '@/lib/utils'
import { useCatalog } from './catalog-provider'
import { QuantityStepper } from './quantity-stepper'
import { StockLabel, stockText } from './stock-label'

const PLURAL: Record<OptionKind, string> = { tono: 'tonos', aroma: 'aromas', 'tipo de piel': 'tipos de piel' }

/** Un producto del catálogo, con todos sus tonos en la misma ficha. */
export function LineCard({ line }: { line: ProductLine<CatalogItem> }) {
  const { cart, currency } = useCatalog()
  const [chosenId, setChosenId] = useState('')

  // Al filtrar, el tono elegido puede desaparecer: se muestra uno ya agregado o el primero que tenga para vender.
  const { item, label } =
    line.options.find((o) => o.item.id === chosenId) ??
    line.options.find((o) => cart[o.item.id]) ??
    line.options.find((o) => (o.item.stock ?? 0) > 0) ??
    line.options[0]
  const isSelected = line.options.some((o) => cart[o.item.id])
  const fullName = line.kind ? `${line.title} ${label}` : line.title

  return (
    <article className="flex min-w-0 flex-col">
      <Link
        href={`/dashboard/catalog/${item.id}`}
        className="flex flex-1 flex-col text-[var(--text)] hover:text-[var(--text)]"
        prefetch={false}
      >
        <div
          className={`relative aspect-[1/1.05] w-full overflow-hidden rounded-3xl bg-[var(--surface-3)] ${
            isSelected ? 'outline-[3px] outline-solid outline-primary' : ''
          }`}
        >
          <ProductPhoto src={item.photo} className="h-full w-full bg-transparent object-cover" iconSize={40} />
          {line.kind && (
            <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-[var(--text)]">
              {line.options.length} {PLURAL[line.kind]}
            </span>
          )}
        </div>
        <p className="mt-2 line-clamp-2 px-1 text-[15px] font-medium leading-snug" title={line.title}>
          {line.title}
        </p>
        <p className="mt-0.5 px-1 text-base font-bold tabular-nums">{formatCurrency(item.price, currency)}</p>
        <p className="px-1 text-sm text-[var(--text-secondary)]">
          {item.points != null && `${formatPoints(item.points)} puntos · `}
          <StockLabel item={item} />
        </p>
        {item.isCurrent === false && <p className="px-1 text-sm text-[var(--text-secondary)]">Fuera de la lista actual</p>}
      </Link>

      <div className="flex flex-col gap-2 pt-2">
        {line.kind && (
          <select
            value={item.id}
            onChange={(e) => setChosenId(e.target.value)}
            aria-label={`Elegir ${line.kind} de ${line.title}`}
            className="h-11 w-full bg-white! py-0!"
          >
            {line.options.map((o) => (
              <option key={o.item.id} value={o.item.id}>
                {o.label}
                {o.item.stock != null && ` · ${stockText(o.item)}`}
                {cart[o.item.id] ? ` · ${cart[o.item.id]} en la selección` : ''}
              </option>
            ))}
          </select>
        )}
        <QuantityStepper item={item} name={fullName} className="w-full" />
      </div>
    </article>
  )
}
