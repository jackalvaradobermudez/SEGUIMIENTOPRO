'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { reconcileStockAction, registerInventoryMovementAction } from '@/app/dashboard/inventory/actions'
import { FilterChips } from '@/components/products/filter-chips'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { REASONS, formatUnits, reasonLabel } from '@/lib/inventory'

type Mode = 'entrada' | 'salida' | 'conteo'

const MODES: { value: Mode; label: string }[] = [
  { value: 'entrada', label: 'Entrada' },
  { value: 'salida', label: 'Salida' },
  { value: 'conteo', label: 'Conteo' },
]
const HELP: Record<Mode, string> = {
  entrada: 'Los pedidos que marcas como recibidos ya suman solos.',
  salida: 'Las ventas que registras en la app ya descuentan solas.',
  conteo: 'Escribe cuántas hay de verdad y ajustamos la diferencia.',
}

/** Suma, resta o corrige las existencias de un producto. */
export function StockForm({ productId, stock }: { productId: string; stock: number }) {
  const [mode, setMode] = useState<Mode>('entrada')
  const [reason, setReason] = useState(REASONS.entrada[0])
  const [quantity, setQuantity] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, startSaving] = useTransition()

  const typed = quantity.trim() === '' ? null : Number(quantity.replace(',', '.'))
  const valid = typed != null && Number.isFinite(typed) && (mode === 'conteo' ? typed >= 0 : typed > 0)
  const after = !valid ? null : mode === 'conteo' ? typed : mode === 'entrada' ? stock + typed : stock - typed
  const notEnough = after != null && mode === 'salida' && after < 0

  function handleMode(next: Mode) {
    setMode(next)
    if (next !== 'conteo') setReason(REASONS[next][0])
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (typed == null) return
    startSaving(async () => {
      const result =
        mode === 'conteo'
          ? await reconcileStockAction(productId, typed)
          : await registerInventoryMovementAction({ productId, type: mode, reason, quantity: typed, notes })
      if ('error' in result && result.error) {
        toast.error(result.error)
        return
      }
      if ('info' in result) toast.info('Coincide con lo registrado')
      else toast.success('Existencias actualizadas')
      setQuantity('')
      setNotes('')
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" id="stock-form">
      <FilterChips label="Qué vas a registrar" options={MODES} value={mode} onChange={handleMode} />
      <p className="text-[var(--text-secondary)]">{HELP[mode]}</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="stock-quantity">{mode === 'conteo' ? 'Cantidad contada' : 'Cantidad'}</label>
          <Input
            id="stock-quantity"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value.replace(/[^\d.,]/g, ''))}
            placeholder="0"
            className="h-11 text-base"
          />
        </div>
        {mode !== 'conteo' && (
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor="stock-reason">Motivo</label>
            <select
              id="stock-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white text-base"
            >
              {REASONS[mode].map((value) => (
                <option key={value} value={value}>
                  {reasonLabel(value)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {mode !== 'conteo' && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="stock-notes">Nota (opcional)</label>
          <Input id="stock-notes" value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} className="h-11 text-base" />
        </div>
      )}
      <p aria-live="polite" className={notEnough ? 'font-semibold text-red-700' : 'text-[var(--text-secondary)]'}>
        {after == null
          ? `Tienes ${formatUnits(stock)}.`
          : notEnough
            ? `Solo tienes ${formatUnits(stock)}.`
            : `Pasas de ${formatUnits(stock)} a ${formatUnits(after)}.`}
      </p>
      <Button type="submit" className="h-11" disabled={saving || !valid || notEnough}>
        {saving ? 'Guardando…' : mode === 'conteo' ? 'Ajustar' : `Registrar ${mode}`}
      </Button>
    </form>
  )
}
