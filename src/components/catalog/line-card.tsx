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

const CATEGORY_COLORS: Record<string, string> = {
  Maquillaje: 'bg-pink-100 text-pink-600',
  'Cuidado de la Piel': 'bg-emerald-100 text-emerald-600',
  Fragancias: 'bg-violet-100 text-violet-600',
  'Cuidado del Cuerpo': 'bg-sky-100 text-sky-600',
}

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
    <article
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${
        isSelected ? 'border-[var(--brand-500)] ring-1 ring-[var(--brand-500)]' : 'border-slate-100'
      }`}
    >
      <Link href={`/dashboard/catalog/${item.id}`} className="flex flex-1 flex-col text-inherit" prefetch={false}>
        <div className="relative aspect-square w-full overflow-hidden bg-white">
          <ProductPhoto src={item.photo} className="h-full w-full" iconSize={40} />
          {item.category && (
            <span
              className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                CATEGORY_COLORS[item.category] ?? 'bg-slate-100 text-slate-500'
              }`}
            >
              {item.category}
            </span>
          )}
          {line.kind && (
            <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-slate-700 shadow-sm">
              {line.options.length} {PLURAL[line.kind]}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 px-3 pt-3">
          <p className="line-clamp-3 text-sm font-semibold leading-tight text-[var(--text-primary)]" title={line.title}>
            {line.title}
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {item.points != null && `${formatPoints(item.points)} puntos · `}
            <StockLabel item={item} />
          </p>
          {item.isCurrent === false && <p className="text-xs text-[var(--text-secondary)]">Fuera de la lista actual</p>}
        </div>
      </Link>

      <div className="flex flex-col gap-2 p-3 pt-2">
        {line.kind && (
          <select
            value={item.id}
            onChange={(e) => setChosenId(e.target.value)}
            aria-label={`Elegir ${line.kind} de ${line.title}`}
            className="h-9 w-full rounded-lg border border-slate-200 bg-white !px-2 !py-0 text-sm"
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
        <p className="text-sm font-bold tabular-nums text-[var(--text-primary)]">{formatCurrency(item.price, currency)}</p>
        <QuantityStepper item={item} name={fullName} className="w-full" />
      </div>
    </article>
  )
}
