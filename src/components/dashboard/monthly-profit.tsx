'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { fillMissingCostsAction } from '@/app/dashboard/sales/profit-actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils'
import type { ProfitSummary } from '@/lib/profit'

export function MonthlyProfit({ data, currency }: { data: ProfitSummary; currency: string }) {
  const [filling, startFilling] = useTransition()

  function handleFill() {
    startFilling(async () => {
      const result = await fillMissingCostsAction()
      if (result.error) toast.error(result.error)
      else toast.success('Ganancia calculada con los costos actuales')
    })
  }

  const collectedPct = data.profit > 0 ? Math.min(Math.max((data.collected / data.profit) * 100, 0), 100) : 0

  return (
    <Card id="monthly-profit">
      <CardHeader>
        <CardTitle className="text-base font-bold">Ganancia de las ventas del mes</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {data.countedSales > 0 ? (
          <>
            <p
              className="font-display text-2xl font-bold tabular-nums"
              style={{ color: data.profit < 0 ? 'var(--danger)' : 'var(--text)' }}
            >
              {formatCurrency(data.profit, currency)}
            </p>
            {data.profit > 0 && (
              <div className="h-2 overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
                <div className="h-full bg-[var(--success)]" style={{ width: `${collectedPct}%` }} />
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Ya cobrada</span>
              <span className="font-semibold tabular-nums">{formatCurrency(data.collected, currency)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Falta cobrarla</span>
              <span className="font-semibold tabular-nums">{formatCurrency(data.pending, currency)}</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Los abonos cubren primero el costo.
              {data.isEstimated && ' Incluye ventas con costo estimado.'}
            </p>
          </>
        ) : (
          data.incompleteSales === 0 && (
            <p className="text-[var(--text-secondary)]">Registra una venta este mes para ver tu ganancia.</p>
          )
        )}

        {data.incompleteSales > 0 && (
          <div className="flex flex-col items-start gap-2 rounded-xl bg-[var(--warning-soft)] p-3">
            <p>
              {data.incompleteSales === 1
                ? '1 venta no está incluida porque le falta el costo.'
                : `${data.incompleteSales} ventas no están incluidas porque les falta el costo.`}
              {data.fillableSales === 0 && ' Ábrela desde Ventas para agregarlo.'}
            </p>
            {data.fillableSales > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleFill}
                disabled={filling}
                id="fill-missing-costs"
                className="h-auto min-h-7 max-w-full shrink py-1 text-left whitespace-normal"
              >
                {filling ? 'Calculando...' : 'Usar el costo actual de cada producto'}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
