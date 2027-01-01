'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { addMembersAction } from '@/app/dashboard/unit/actions'
import { QuoteCard } from '@/components/quotes/quote-shell'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export function AddMembers({ isFirst }: { isFirst: boolean }) {
  const [names, setNames] = useState('')
  const [saving, startSaving] = useTransition()

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    startSaving(async () => {
      const result = await addMembersAction(names)
      if (result.error) {
        toast.error(result.error)
        return
      }
      setNames('')
      toast.success(
        `${result.added === 1 ? '1 integrante agregada' : `${result.added} integrantes agregadas`}${result.skipped ? `; ${result.skipped} ya estaban` : ''}`,
      )
    })
  }

  return (
    <QuoteCard title={isFirst ? 'Empieza con tu equipo' : 'Agregar integrantes'} id="add-members" className="mt-6">
      <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-3">
        <Label htmlFor="member-names">Un nombre por línea. Puedes pegar la lista completa.</Label>
        <Textarea
          id="member-names"
          value={names}
          onChange={(e) => setNames(e.target.value)}
          placeholder={'Ana Gómez\nLuz Marina Pérez'}
          rows={isFirst ? 6 : 3}
          required
        />
        <p className="text-[var(--text-secondary)]">
          No necesitan usar SeguimientoPro: puedes escribir sus puntos. Si lo usan, invítalas y sus puntos llegan solos.
        </p>
        <Button type="submit" disabled={saving} size="lg" className="w-full sm:w-auto sm:self-start" id="add-members-button">
          {saving ? 'Agregando...' : 'Agregar'}
        </Button>
      </form>
    </QuoteCard>
  )
}
