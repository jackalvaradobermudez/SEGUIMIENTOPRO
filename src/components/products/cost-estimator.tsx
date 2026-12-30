'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { estimateCostsAction } from '@/app/dashboard/products/actions'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { estimatedCost } from '@/lib/profit'
import { formatCurrency } from '@/lib/utils'

type Props = {
  missing: number
  estimated: number
  /** Dan 0 puntos o no tienen precio: no se estiman. */
  withoutDiscount: number
  example: { name: string; default_price: number } | null
  percents: number[]
  lastPercent: number | null
  currency: string
}

const products = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`

export function CostEstimator({ missing, estimated, withoutDiscount, example, percents, lastPercent, currency }: Props) {
  const [text, setText] = useState(lastPercent ? String(lastPercent) : '')
  const [saving, startSaving] = useTransition()
  const percent = Number(text.replace(',', '.'))
  const isValid = percent >= 1 && percent <= 90
  const total = missing + estimated

  function handleApply() {
    startSaving(async () => {
      const result = await estimateCostsAction(percent)
      if ('error' in result) toast.error(result.error)
      else toast.success(`Costo estimado en ${products(result.count)}`)
    })
  }

  return (
    <QuoteCard title="Costos" id="cost-estimator">
      {total === 0 ? (
        <p>Tus productos ya tienen costo.</p>
      ) : (
        <>
          <p>
            {missing > 0 ? `${products(missing)} sin costo. ` : ''}
            {estimated > 0 ? `${products(estimated)} con costo estimado. ` : ''}
            Escribe el descuento con el que sueles comprar y calculamos el costo a partir del precio.
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
              Tu descuento (%)
              <Input
                inputMode="decimal"
                value={text}
                onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ''))}
                className="w-28"
                id="cost-percent"
              />
            </label>
            {percents.map((p) => (
              <Button key={p} type="button" variant="outline" className="h-11 px-4" aria-pressed={percent === p} onClick={() => setText(String(p))}>
                {p} %
              </Button>
            ))}
          </div>
          {isValid && example && (
            <p className="text-[var(--text-secondary)]">
              Por ejemplo, {example.name}: precio {formatCurrency(example.default_price, currency)}, costo{' '}
              {formatCurrency(estimatedCost(example.default_price, percent), currency)}.
            </p>
          )}
          <Button type="button" className="h-10 self-start px-4" id="estimate-costs" disabled={!isValid || saving} onClick={handleApply}>
            {saving ? 'Calculando…' : `Estimar ${products(total)}`}
          </Button>
          <p className="text-xs text-[var(--text-secondary)]">
            Quedan marcados como estimados. Al recibir un pedido, el costo real reemplaza al estimado. Los costos que ya escribiste no cambian.
          </p>
        </>
      )}
      {withoutDiscount > 0 && (
        <p className="text-xs text-[var(--text-secondary)]">
          {products(withoutDiscount)} de 0 puntos o sin precio no {withoutDiscount === 1 ? 'entra' : 'entran'}, porque suelen no tener
          descuento. Escribe su costo al editar cada producto.
        </p>
      )}
    </QuoteCard>
  )
}
