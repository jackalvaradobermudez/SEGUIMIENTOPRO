'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { savePointsAction } from '@/app/dashboard/products/actions'
import { ProductPhoto } from '@/components/products/product-photo'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { formatUnits } from '@/lib/points'

type Row = { id: string; name: string; image_url: string | null; stock: number }

const PAGE_SIZE = 30

/** Los productos sin puntos, para escribirlos sin abrir uno por uno. */
export function MissingPoints({ products }: { products: Row[] }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [saving, startSaving] = useTransition()

  // Al guardar, los completados salen de la lista y lo demás que se haya escrito se conserva.
  const written = products.flatMap(({ id }) => {
    const text = values[id]?.trim()
    return text ? [{ id, points: Number(text.replace(',', '.')) }] : []
  })
  const withStock = products.filter((p) => p.stock > 0).length

  function handleSave() {
    startSaving(async () => {
      const result = await savePointsAction(written)
      if ('error' in result) toast.error(result.error)
      else toast.success(written.length === 1 ? 'Puntos guardados en 1 producto' : `Puntos guardados en ${written.length} productos`)
    })
  }

  return (
    <QuoteCard title="Puntos" id="missing-points">
      {products.length === 0 ? (
        <p>Todos tus productos tienen puntos.</p>
      ) : (
        <>
          <p>
            {products.length === 1 ? '1 producto no tiene' : `${products.length} productos no tienen`} puntos
            {withStock > 0 && `, ${withStock} con existencias`}. Escribe solo los que conozcas, como salen en la página de Mary Kay o en una
            factura.
          </p>
          <ul className="flex flex-col divide-y divide-[var(--border)]">
            {products.slice(0, visible).map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <ProductPhoto src={p.image_url} className="size-10 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="leading-tight">{p.name}</p>
                  {p.stock > 0 && <p className="text-xs text-[var(--text-secondary)]">Tienes {formatUnits(p.stock)}</p>}
                </div>
                <input
                  inputMode="decimal"
                  value={values[p.id] ?? ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, [p.id]: e.target.value.replace(/[^\d.,]/g, '') }))}
                  aria-label={`Puntos de ${p.name}`}
                  placeholder="Puntos"
                  className="h-10 w-24 shrink-0 rounded-lg border border-slate-200 bg-white !px-2 !py-0 text-right text-sm tabular-nums"
                />
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Button type="button" className="h-10 px-4" id="save-points" disabled={saving || written.length === 0} onClick={handleSave}>
              {saving ? 'Guardando…' : 'Guardar puntos'}
            </Button>
            {products.length > visible && (
              <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                Ver más ({products.length - visible} restantes)
              </Button>
            )}
          </div>
        </>
      )}
    </QuoteCard>
  )
}
