'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { saveSaleCostsAction } from '@/app/dashboard/sales/profit-actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatCurrency } from '@/lib/utils'
import type { SaleProfit } from '@/lib/profit'

type Props = {
  saleId: string
  profit: SaleProfit
  missingItems: { id: string; description: string }[]
  currency: string
}

export function SaleProfitCard({ saleId, profit, missingItems, currency }: Props) {
  return (
    <section
      id="sale-profit"
      aria-labelledby="sale-profit-title"
      className="flex h-fit flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 text-sm"
    >
      <h2 id="sale-profit-title" className="font-semibold">Tu ganancia</h2>
      {profit.profit == null || profit.cost == null ? (
        <MissingCostsForm saleId={saleId} items={missingItems} />
      ) : (
        <ProfitDetail
          total={profit.total_amount ?? 0}
          paid={profit.paid_amount ?? 0}
          cost={profit.cost}
          shipping={profit.shipping_cost ?? 0}
          profit={profit.profit}
          collected={profit.collected_profit ?? 0}
          isEstimated={profit.is_estimated ?? false}
          currency={currency}
        />
      )}
    </section>
  )
}

function ProfitDetail({
  total,
  paid,
  cost,
  shipping,
  profit,
  collected,
  isEstimated,
  currency,
}: {
  total: number
  paid: number
  cost: number
  shipping: number
  profit: number
  collected: number
  isEstimated: boolean
  currency: string
}) {
  const money = (value: number) => formatCurrency(value, currency)
  let message: string
  if (profit < 0) message = `Vendiste por debajo del costo: pierdes ${money(-profit)}.`
  else if (profit === 0) message = 'Vendiste al costo, sin ganancia.'
  else if (paid < cost) message = `Te faltan ${money(cost - paid)} para recuperar lo que invertiste. Lo que entre después es ganancia.`
  else if (collected < profit) message = `Ya recuperaste el costo. Te falta cobrar ${money(profit - collected)} de ganancia.`
  else message = 'Ya cobraste toda la ganancia.'

  return (
    <>
      <p
        className="font-display text-2xl font-bold tabular-nums"
        style={{ color: profit < 0 ? 'var(--danger)' : 'var(--text)' }}
      >
        {money(profit)}
        {total > shipping && (
          <span className="ml-2 text-sm font-medium text-[var(--text-secondary)]">
            {Math.round((profit / (total - shipping)) * 100)} %
          </span>
        )}
      </p>
      <div className="flex justify-between">
        <span className="text-[var(--text-secondary)]">{shipping > 0 ? 'Costo y envío' : 'Costo'}</span>
        <span className="font-semibold tabular-nums">{money(cost)}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-[var(--text-secondary)]">Ganancia cobrada</span>
        <span className="font-semibold tabular-nums">{money(Math.max(collected, 0))}</span>
      </div>
      <p>{message}</p>
      {isEstimated && (
        <p className="text-xs text-[var(--text-secondary)]">
          Estimada: usa el costo actual del producto, no el del día de la venta.
        </p>
      )}
    </>
  )
}

function MissingCostsForm({ saleId, items }: { saleId: string; items: Props['missingItems'] }) {
  const [costs, setCosts] = useState<Record<string, string>>({})
  const [saving, startSaving] = useTransition()

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const input = items
      .filter((item) => costs[item.id])
      .map((item) => ({ itemId: item.id, cost: Number(costs[item.id]) }))
    startSaving(async () => {
      const result = await saveSaleCostsAction(saleId, input)
      if (result.error) toast.error(result.error)
      else toast.success('Costo guardado')
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <p className="text-[var(--text-secondary)]">
        No podemos calcularla porque falta el costo. Escribe cuánto te costó cada unidad.
      </p>
      {items.map((item) => (
        <label key={item.id} className="flex flex-col gap-1.5 font-medium">
          {item.description}
          <Input
            type="number"
            min={0.01}
            step="0.01"
            inputMode="decimal"
            placeholder="Costo por unidad"
            value={costs[item.id] ?? ''}
            onChange={(event) => setCosts((prev) => ({ ...prev, [item.id]: event.target.value }))}
          />
        </label>
      ))}
      <Button type="submit" disabled={saving} id="save-sale-costs">
        {saving ? 'Guardando...' : 'Guardar costo'}
      </Button>
    </form>
  )
}
