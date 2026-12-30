'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { setStockMinimumAction } from '@/app/dashboard/inventory/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function MinimumForm({ productId, minimum }: { productId: string; minimum: number }) {
  const [value, setValue] = useState(String(minimum || ''))
  const [saving, startSaving] = useTransition()
  const changed = Number(value) !== minimum

  return (
    <form
      className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3"
      onSubmit={(e) => {
        e.preventDefault()
        startSaving(async () => {
          const result = await setStockMinimumAction(productId, value || 0)
          if (result.error) toast.error(result.error)
          else toast.success(Number(value) > 0 ? 'Mínimo guardado' : 'Ya no avisará por mínimo')
        })
      }}
    >
      <label htmlFor="stock-minimum">Marcar para reponer cuando queden</label>
      <Input
        id="stock-minimum"
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
        placeholder="0"
        className="h-10 !w-20 text-center text-base"
      />
      {changed && (
        <Button type="submit" variant="outline" className="h-10" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar'}
        </Button>
      )}
    </form>
  )
}
