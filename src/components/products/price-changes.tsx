'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { resolveCatalogChangesAction } from '@/app/dashboard/products/actions'
import { ProductPhoto } from '@/components/products/product-photo'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { formatPoints } from '@/lib/points'
import { formatCurrency } from '@/lib/utils'

type Change = {
  id: string
  name: string
  photo: string | null
  price: number
  newPrice: number
  hasOwnPrice: boolean
  points: number | null
  newPoints: number | null
}

const products = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`

export function PriceChanges({ changes, currency }: { changes: Change[]; currency: string }) {
  // Un precio que puso el negocio no se marca solo: reemplazarlo es decisión suya.
  const [chosen, setChosen] = useState(() => new Set(changes.filter((c) => !c.hasOwnPrice).map((c) => c.id)))
  const [saving, startSaving] = useTransition()
  const ids = changes.filter((c) => chosen.has(c.id)).map((c) => c.id)
  const allChosen = ids.length === changes.length

  function toggle(id: string) {
    setChosen((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function resolve(accept: boolean) {
    startSaving(async () => {
      const result = await resolveCatalogChangesAction(ids, accept)
      if ('error' in result) toast.error(result.error)
      else toast.success(accept ? `Lista nueva en ${products(result.count)}` : `${products(result.count)} sin cambios`)
    })
  }

  if (changes.length === 0) {
    return <p className="text-sm">No hay precios por revisar. Tus productos están al día con lo que decidiste.</p>
  }

  return (
    <QuoteCard className="max-w-3xl" id="price-changes">
      <label className="flex cursor-pointer items-center gap-3 font-medium">
        <Checkbox checked={allChosen} onCheckedChange={() => setChosen(new Set(allChosen ? [] : changes.map((c) => c.id)))} />
        {ids.length} de {products(changes.length)}
      </label>
      <ul className="flex flex-col divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {changes.map((c) => (
          <li key={c.id}>
            <label className="flex cursor-pointer items-center gap-3 py-2.5">
              <Checkbox checked={chosen.has(c.id)} onCheckedChange={() => toggle(c.id)} aria-label={`Elegir ${c.name}`} />
              <ProductPhoto src={c.photo} className="size-10 rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block leading-tight">{c.name}</span>
                {c.hasOwnPrice && <span className="block text-xs text-[var(--text-secondary)]">Le habías puesto tu propio precio</span>}
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block font-medium">{formatCurrency(c.newPrice, currency)}</span>
                {c.newPrice !== c.price && (
                  <span className="block text-xs text-[var(--text-secondary)]">hoy {formatCurrency(c.price, currency)}</span>
                )}
                {c.newPoints !== c.points && c.newPoints != null && (
                  <span className="block text-xs text-[var(--text-secondary)]">
                    {formatPoints(c.newPoints)} puntos, hoy {c.points == null ? 'sin datos' : formatPoints(c.points)}
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Button type="button" className="h-10 px-4" id="accept-prices" disabled={saving || ids.length === 0} onClick={() => resolve(true)}>
          Usar la lista nueva
        </Button>
        <Button type="button" variant="outline" className="h-10 px-4" id="keep-prices" disabled={saving || ids.length === 0} onClick={() => resolve(false)}>
          Dejar los míos
        </Button>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        Se aplica a los productos marcados. No cambia tus costos, tus existencias ni las ventas y cotizaciones que ya hiciste.
      </p>
    </QuoteCard>
  )
}
