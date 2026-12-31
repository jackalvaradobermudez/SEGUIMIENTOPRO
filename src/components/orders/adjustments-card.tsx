'use client'

import { useRef, useTransition } from 'react'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { addAdjustmentAction, deleteAdjustmentAction } from '@/app/dashboard/orders/actions'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatPoints } from '@/lib/points'
import { formatDateShort } from '@/lib/utils'

type Adjustment = { id: string; adjusted_on: string; points: number; reason: string }

export function AdjustmentsCard({ adjustments, today }: { adjustments: Adjustment[]; today: string }) {
  const formRef = useRef<HTMLFormElement>(null)
  const [saving, startSaving] = useTransition()

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    startSaving(async () => {
      const result = await addAdjustmentAction(values)
      if (result.error) {
        toast.error(result.error)
        return
      }
      formRef.current?.reset()
      toast.success('Puntos guardados')
    })
  }

  function handleDelete(adjustment: Adjustment) {
    if (!window.confirm(`¿Quitar los ${formatPoints(adjustment.points)} puntos de "${adjustment.reason}"?`)) return
    startSaving(async () => {
      const result = await deleteAdjustmentAction(adjustment.id)
      if (result.error) toast.error(result.error)
    })
  }

  return (
    <QuoteCard title="Sumar puntos a mano" id="adjustments-card">
      <p className="text-[var(--text-secondary)]">
        Para puntos de pedidos que no registraste aquí o para corregir el total. Con un número negativo los restas.
      </p>
      <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="adjustment-points">Puntos</Label>
            <Input id="adjustment-points" name="points" type="number" step="0.01" required />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="adjustment-date">Fecha</Label>
            <Input id="adjustment-date" name="adjusted_on" type="date" defaultValue={today} required />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="adjustment-reason">Motivo</Label>
          <Input id="adjustment-reason" name="reason" maxLength={100} placeholder="Ej: pedidos de octubre" required />
        </div>
        <Button type="submit" variant="outline" disabled={saving} className="w-full sm:w-auto sm:self-start" id="add-adjustment">
          {saving ? 'Guardando...' : 'Sumar puntos'}
        </Button>
      </form>
      {adjustments.length > 0 && (
        <ul className="flex flex-col divide-y divide-[var(--border)] border-t border-[var(--border)]">
          {adjustments.map((adjustment) => (
            <li key={adjustment.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block break-words">{adjustment.reason}</span>
                <span className="text-xs text-[var(--text-secondary)]">{formatDateShort(adjustment.adjusted_on)}</span>
              </span>
              <span className="font-semibold tabular-nums">{formatPoints(adjustment.points)}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => handleDelete(adjustment)}
                disabled={saving}
                aria-label={`Quitar ${adjustment.reason}`}
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </QuoteCard>
  )
}
