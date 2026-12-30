'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Pencil } from 'lucide-react'
import { ProductPhoto } from '@/components/products/product-photo'
import { formatPoints } from '@/lib/points'
import { groupLines } from '@/lib/product-lines'
import { marginPercent } from '@/lib/profit'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useCatalog } from './catalog-provider'
import { QuantityStepper } from './quantity-stepper'
import { stockText } from './stock-label'

const HEADING = { tono: 'Tonos', aroma: 'Aromas', 'tipo de piel': 'Tipo de piel' }

export function ProductDetail({ id }: { id: string }) {
  const { items, cart, currency } = useCatalog()
  const [chosenId, setChosenId] = useState(id)
  const line = useMemo(() => groupLines(items).find((l) => l.options.some((o) => o.item.id === id)), [items, id])
  const chosen = line?.options.find((o) => o.item.id === chosenId) ?? line?.options.find((o) => o.item.id === id)

  if (!line || !chosen) {
    return (
      <div className="dashboard-page">
        <BackLink />
        <p>Este producto ya no está en el catálogo ni en tus productos.</p>
      </div>
    )
  }

  const { item, label } = chosen
  const margin = item.cost ? marginPercent(item.price, item.cost) : null
  const estimated = item.cost && item.isCostEstimated ? ' estimado' : ''
  const facts: [string, string][] = [
    ['Existencias', stockText(item)],
    ['Puntos', item.points == null ? 'Sin datos' : formatPoints(item.points)],
    [`Costo${estimated}`, item.cost ? formatCurrency(item.cost, currency) : item.productId ? 'Sin registrar' : '—'],
    [`Ganancia por unidad${estimated && ' estimada'}`, item.cost ? `${formatCurrency(item.price - item.cost, currency)} (${margin} %)` : '—'],
    ...(item.isCurrent == null ? [] : [['Lista actual', item.isCurrent ? 'Sí aparece' : 'Ya no aparece'] as [string, string]]),
    ...(item.sku ? [['SKU', item.sku] as [string, string]] : []),
    ...(item.lot ? [['Lote', item.lot] as [string, string]] : []),
    ...(item.expiry ? [['Vence', formatDate(item.expiry)] as [string, string]] : []),
  ]

  return (
    <div className="dashboard-page animate-fade-in">
      <BackLink />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:gap-10">
        <ProductPhoto
          src={item.photo}
          className="mx-auto aspect-square w-full max-w-[360px] rounded-2xl border border-slate-100"
          iconSize={64}
        />

        <div className="flex flex-col gap-5">
          <div>
            {item.category && <p className="text-sm text-[var(--text-secondary)]">{item.category}</p>}
            <h1 className="page-title">{line.title}</h1>
            {line.kind && <p className="mt-1 text-lg text-[var(--text-secondary)]">{label}</p>}
            <p className="mt-2 text-2xl font-bold tabular-nums">{formatCurrency(item.price, currency)}</p>
          </div>

          <QuantityStepper item={item} name={line.kind ? `${line.title} ${label}` : line.title} className="h-11 w-full sm:w-56" />

          {line.kind && (
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-medium">{HEADING[line.kind]}</h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {line.options.map((o) => (
                  <button
                    key={o.item.id}
                    type="button"
                    aria-pressed={o.item.id === item.id}
                    onClick={() => setChosenId(o.item.id)}
                    className={`flex min-w-0 items-center gap-2 rounded-xl border bg-white p-1.5 text-left transition-colors ${
                      o.item.id === item.id
                        ? 'border-[var(--brand-500)] ring-1 ring-[var(--brand-500)]'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <ProductPhoto src={o.item.photo} className="size-10 rounded-lg" />
                    <span className="min-w-0 text-xs">
                      <span className="block font-semibold leading-tight">{o.label}</span>
                      <span className="text-[var(--text-secondary)]">
                        {cart[o.item.id] ? `Elegidos: ${cart[o.item.id]}` : stockText(o.item)}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <dl className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-white px-4 text-sm">
            {facts.map(([name, value]) => (
              <div key={name} className="flex justify-between gap-4 py-2.5">
                <dt className="text-[var(--text-secondary)]">{name}</dt>
                <dd className="text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          {item.productId && (
            <Link
              href={`/dashboard/products/${item.productId}/edit`}
              className="inline-flex items-center gap-1.5 self-start text-sm text-primary"
            >
              <Pencil size={14} />
              Editar en mis productos
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

function BackLink() {
  return (
    <Link href="/dashboard/catalog" className="mb-4 inline-flex items-center gap-1.5 text-sm text-primary">
      <ArrowLeft size={16} />
      Catálogo
    </Link>
  )
}
