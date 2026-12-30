'use client'

import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { setPreviousBalanceAction } from '@/app/dashboard/clients/previous-balance-actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

/** Debe quedar fuera de cualquier otro <form>: su envío llegaría también al formulario de afuera. */
export function PreviousBalanceDialog({
  client,
  pending,
  note,
  open,
  onOpenChange,
  onSaved,
}: {
  client: { id: string; name: string }
  pending: number
  note: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: (amount: number, note: string) => void
}) {
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const newNote = String(data.get('note') ?? '')
    setSaving(true)
    const result = await setPreviousBalanceAction(client.id, { amount: data.get('amount'), note: newNote })
    setSaving(false)

    if ('error' in result) {
      toast.error(result.error)
      return
    }
    toast.success(result.amount > 0 ? 'Saldo anterior guardado' : 'Saldo anterior en cero')
    onOpenChange(false)
    onSaved?.(result.amount, newNote.trim())
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Saldo anterior</DialogTitle>
          <DialogDescription>
            Lo que {client.name} ya te debía y no está registrado en ninguna venta.
          </DialogDescription>
        </DialogHeader>
        <form id="previous-balance-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="previous-balance-amount">¿Cuánto te debe hoy?</Label>
            <Input
              id="previous-balance-amount"
              name="amount"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              defaultValue={pending > 0 ? pending : ''}
            />
            {pending > 0 && <p className="text-xs text-muted-foreground">Escribe 0 si ya no te debe nada.</p>}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="previous-balance-note">Nota (opcional)</Label>
            <Textarea
              id="previous-balance-note"
              name="note"
              rows={2}
              maxLength={300}
              placeholder="Ej.: base y labial de octubre"
              defaultValue={note ?? ''}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" id="previous-balance-save" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar saldo'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
