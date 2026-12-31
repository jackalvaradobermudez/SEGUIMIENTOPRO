'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { removeMemberAction, updateMemberAction } from '@/app/dashboard/unit/actions'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NEVER_SHARED, type UnitRow } from '@/lib/unit'

export function InviteDialog({ row, leaderName, onClose }: { row: UnitRow | null; leaderName: string; onClose: () => void }) {
  if (!row) return null
  const link = `${window.location.origin}/unidad/${row.inviteToken}`
  const message = `Hola ${row.name.split(' ')[0]}, soy ${leaderName}. Te invito a compartir conmigo tus puntos y tu estatus en SeguimientoPro, para acompañarte en tus metas. ${NEVER_SHARED.replace('No verá', 'No veré')} Tú decides aquí: ${link}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      toast.success('Enlace copiado')
    } catch {
      toast.error('No se pudo copiar. Mantén presionado el enlace para copiarlo.')
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invitar a {row.name}</DialogTitle>
          <DialogDescription>
            Ella decide desde su propia cuenta y puede dejar de compartir cuando quiera. Verás sus puntos de cada mes y su estatus, nada más.
          </DialogDescription>
        </DialogHeader>
        <p className="break-all rounded-xl bg-muted p-3 text-sm" id="invite-link">{link}</p>
        <p className="text-xs text-[var(--text-secondary)]">El enlace es solo para ella: envíaselo en un mensaje privado.</p>
        <div className="flex flex-wrap gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
            Enviar por WhatsApp
          </a>
          <Button type="button" variant="outline" onClick={copy}>
            Copiar enlace
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function EditMemberDialog({ row, today, onClose }: { row: UnitRow | null; today: string; onClose: () => void }) {
  const [saving, startSaving] = useTransition()
  if (!row) return null

  function run(action: () => Promise<{ error?: string }>, done: string) {
    startSaving(async () => {
      const result = await action()
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success(done)
      onClose()
    })
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    run(() => updateMemberAction(row!.id, values), 'Cambios guardados')
  }

  function handleRemove() {
    const warning = row!.isSharing ? ' También dejarás de ver su actividad.' : ''
    if (!window.confirm(`¿Quitar a ${row!.name} de tu unidad? Se borran los puntos que escribiste.${warning}`)) return
    run(() => removeMemberAction(row!.id), 'Integrante quitada')
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar integrante</DialogTitle>
          <DialogDescription>
            {row.isSharing
              ? 'Comparte su actividad: el último mes activo más reciente es el que vale.'
              : 'Con estos datos se calcula su estatus mientras no comparta su actividad.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="member-name">Nombre</Label>
            <Input id="member-name" name="name" defaultValue={row.name} maxLength={80} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="member-last-active">Último mes en que llegó al mínimo de puntos</Label>
            <Input
              id="member-last-active"
              name="last_active_month"
              type="month"
              placeholder="2026-11"
              defaultValue={row.lastActiveOn?.slice(0, 7) ?? ''}
              max={today.slice(0, 7)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="member-joined">Fecha en que inició (si es nueva)</Label>
            <Input id="member-joined" name="joined_on" type="date" defaultValue={row.joinedOn ?? ''} max={today} />
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="destructive" onClick={handleRemove} disabled={saving}>
              Quitar de mi unidad
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
