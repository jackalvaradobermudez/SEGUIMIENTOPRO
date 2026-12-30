'use client'

import { useState, useTransition } from 'react'
import { Pencil, Send } from 'lucide-react'
import { toast } from 'sonner'
import { saveMonthPointsAction } from '@/app/dashboard/unit/actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatPoints } from '@/lib/points'
import type { UnitRow } from '@/lib/unit'
import { EditMemberDialog, InviteDialog } from './member-dialogs'

const RISK: Record<string, string> = {
  active: 'Pasa a P1 al cerrar el mes',
  trial: 'Al cerrar el mes pasa a T2 y pierde sus inicios personales',
  inactive: 'Al cerrar el mes se desactiva su número',
}
const RISK_CLOSED: Record<string, string> = {
  active: 'Pasó a P1 al cerrar el mes',
  trial: 'Al cerrar el mes pasó a T2',
  inactive: 'Al cerrar el mes se desactivó su número',
}
const KIND: Record<string, string> = {
  new: 'Consultora nueva',
  active: 'Activa',
  trial: 'En prueba',
  inactive: '6 meses o más sin pedido',
  deactivated: 'Número desactivado',
  unknown: 'Falta su último mes activo',
}
const TONE: Record<string, string> = {
  new: 'bg-blue-50 text-blue-800',
  active: 'bg-green-50 text-green-800',
  trial: 'bg-amber-50 text-amber-800',
  inactive: 'bg-red-50 text-red-800',
}

const draftOf = (row: UnitRow) => (row.source === 'manual' ? String(row.points) : '')

export function UnitTable({ rows, month, today, leaderName }: { rows: UnitRow[]; month: string; today: string; leaderName: string }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [inviting, setInviting] = useState<UnitRow | null>(null)
  const [editing, setEditing] = useState<UnitRow | null>(null)
  const [saving, startSaving] = useTransition()

  const changed = rows.filter((row) => row.source !== 'shared' && drafts[row.id] !== undefined && drafts[row.id] !== draftOf(row))
  const risk = month === today.slice(0, 7) ? RISK : RISK_CLOSED

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    startSaving(async () => {
      const entries = changed.map((row) => ({
        member_id: row.id,
        points: drafts[row.id].trim() === '' ? null : Number(drafts[row.id]),
      }))
      const result = await saveMonthPointsAction({ month, entries })
      if (result.error) toast.error(result.error)
      else toast.success('Puntos guardados')
    })
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-surface">
        <ul className="divide-y divide-slate-100" id="unit-members">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-sm">
              <div className="min-w-0 flex-1 basis-52">
                <p className="break-words font-semibold text-[var(--text-primary)]">{row.name}</p>
                <p className={row.isAtRisk ? 'font-medium text-amber-800' : 'text-[var(--text-secondary)]'}>
                  {row.isAtRisk && row.status ? risk[row.status.kind] : row.status ? KIND[row.status.kind] : 'Sin estatus'}
                </p>
              </div>
              {row.status && 'code' in row.status && (
                <span className={`w-11 rounded-md py-1 text-center text-xs font-bold ${TONE[row.status.kind]}`}>{row.status.code}</span>
              )}
              <div className="w-32 text-right">
                {row.source === 'shared' ? (
                  <>
                    <p className="font-semibold tabular-nums">{formatPoints(row.points)} puntos</p>
                    <p className="text-xs text-[var(--text-secondary)]">{row.hasMissingPoints ? 'Podría sumar más' : 'De sus pedidos'}</p>
                  </>
                ) : (
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    placeholder="Puntos"
                    aria-label={`Puntos de ${row.name}`}
                    value={drafts[row.id] ?? draftOf(row)}
                    onChange={(e) => setDrafts((d) => ({ ...d, [row.id]: e.target.value }))}
                    className="text-right tabular-nums"
                  />
                )}
              </div>
              <div className="flex w-36 items-center justify-end gap-1">
                {row.isSharing ? (
                  <span className="text-xs font-medium text-green-800">Comparte su actividad</span>
                ) : (
                  <Button type="button" variant="outline" size="sm" onClick={() => setInviting(row)}>
                    <Send /> Invitar
                  </Button>
                )}
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditing(row)} aria-label={`Editar a ${row.name}`}>
                  <Pencil />
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {changed.length > 0 && (
          <div className="flex items-center justify-end gap-3 border-t border-[var(--border)] px-5 py-3">
            <Button type="button" variant="ghost" onClick={() => setDrafts({})} disabled={saving}>
              Descartar
            </Button>
            <Button type="submit" disabled={saving} id="save-unit-points">
              {saving ? 'Guardando...' : 'Guardar puntos'}
            </Button>
          </div>
        )}
      </form>
      <InviteDialog row={inviting} leaderName={leaderName} onClose={() => setInviting(null)} />
      <EditMemberDialog key={editing?.id} row={editing} today={today} onClose={() => setEditing(null)} />
    </>
  )
}
