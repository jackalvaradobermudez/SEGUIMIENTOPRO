'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Check, Clock, MessageCircle, ShieldQuestion } from 'lucide-react'
import { toast } from 'sonner'
import { closePaidClaimAction, sendReminderAction, undoReminderAction } from '@/app/dashboard/collections/actions'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils'

export type ReminderRow = {
  clientId: string
  clientName: string
  total: number
  overdue: boolean
  /** Cada cobro ya escrito: "Compra #12 · Cuota 2 de 3 · venció el 4 ene 2027". */
  details: { saleId: string; text: string }[]
  keys: string[]
} & (
  | { status: 'ready'; url: string; message: string }
  | { status: 'ask'; url: string }
  | { status: 'waiting'; note: string }
  | { status: 'claimed'; note: string }
)

export type SentRow = {
  id: string
  clientName: string
  time: string
  automatic: boolean
  status: string
}

const STATUS_LABEL: Record<string, string> = { sent: 'enviado', delivered: 'entregado', read: 'leído' }

function Row({ row, currency, canSend }: { row: ReminderRow; currency: string; canSend: boolean }) {
  const [sending, setSending] = useState(false)

  async function handleSend() {
    setSending(true)
    const result = await sendReminderAction(row.clientId, row.keys)
    setSending(false)
    if (result.error) toast.error(result.error, { duration: 10_000 })
  }

  async function handleNotPaid() {
    setSending(true)
    const result = await closePaidClaimAction(row.clientId)
    setSending(false)
    if (result.error) toast.error(result.error)
    else toast.success('El cobro vuelve a la lista cuando toque recordarlo.')
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/dashboard/clients/${row.clientId}`} className="font-semibold text-[var(--text-primary)] hover:underline">
            {row.clientName}
          </Link>
          {row.details.map((d) => (
            <p key={d.text} className="text-[var(--text-secondary)]">
              <Link href={`/dashboard/sales/${d.saleId}`} className="hover:underline">{d.text}</Link>
            </p>
          ))}
        </div>
        <span className={`shrink-0 font-bold tabular-nums ${row.overdue ? 'text-[var(--danger-500)]' : 'text-[var(--text-primary)]'}`}>
          {formatCurrency(row.total, currency)}
        </span>
      </div>

      {row.status === 'ready' && (
        <>
          <p className="rounded-[14px_14px_4px_14px] bg-[#E4F6DF] px-3 py-2 whitespace-pre-line text-slate-900">{row.message}</p>
          {canSend && (
            <Button
              className="h-11 w-full sm:w-auto sm:self-end"
              nativeButton={false}
              disabled={sending}
              onClick={handleSend}
              render={<a href={row.url} target="_blank" rel="noopener noreferrer" />}
            >
              <MessageCircle /> {sending ? 'Registrando…' : 'Enviar por WhatsApp'}
            </Button>
          )}
        </>
      )}

      {row.status === 'ask' && (
        <Button
          variant="outline"
          className="h-11 w-full sm:w-auto sm:self-end"
          nativeButton={false}
          render={<a href={row.url} target="_blank" rel="noopener noreferrer" />}
        >
          <ShieldQuestion /> Pedir autorización
        </Button>
      )}

      {row.status === 'claimed' && (
        <>
          <p className="flex items-center gap-2 text-[var(--text-secondary)]">
            <Check size={14} className="shrink-0" /> {row.note}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" className="h-11" disabled={sending} onClick={handleNotPaid}>
              No encontré el pago
            </Button>
            <Button className="h-11" nativeButton={false} render={<Link href={`/dashboard/sales/${row.details[0].saleId}`} />}>
              Registrar abono
            </Button>
          </div>
        </>
      )}

      {row.status === 'waiting' && (
        <p className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Clock size={14} className="shrink-0" /> {row.note}
        </p>
      )}
    </li>
  )
}

function Sent({ row }: { row: SentRow }) {
  const [pending, startTransition] = useTransition()
  const undo = () =>
    startTransition(async () => {
      const result = await undoReminderAction(row.id)
      if (result.error) toast.error(result.error)
    })

  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <Check size={14} className="shrink-0 text-[var(--success-500)]" />
        <span className="truncate">{row.clientName}</span>
        <span className="shrink-0 text-[var(--text-secondary)]">
          {row.time}
          {row.automatic && ` · automático${STATUS_LABEL[row.status] ? `, ${STATUS_LABEL[row.status]}` : ''}`}
        </span>
      </span>
      {!row.automatic && (
        <Button variant="ghost" size="sm" onClick={undo} disabled={pending} aria-label={`Deshacer el envío a ${row.clientName}`}>
          No lo envié
        </Button>
      )}
    </li>
  )
}

export function DueReminders({
  rows,
  sent,
  currency,
  closedNote,
}: {
  rows: ReminderRow[]
  sent: SentRow[]
  currency: string
  /** Motivo por el que ahora no se puede escribir, o null. */
  closedNote: string | null
}) {
  const groups = [
    { title: 'Dicen que ya pagaron', rows: rows.filter((r) => r.status === 'claimed') },
    { title: 'Listos para enviar', rows: rows.filter((r) => r.status === 'ready') },
    { title: 'Falta la autorización del cliente', rows: rows.filter((r) => r.status === 'ask') },
    { title: 'En espera', rows: rows.filter((r) => r.status === 'waiting') },
  ].filter((g) => g.rows.length > 0)

  return (
    <div className="sp-card mb-10" id="due-reminders">
      <div className="sp-card-content flex flex-col gap-6 !pt-6">
        {closedNote && (
          <p className="flex items-start gap-2 rounded-xl bg-[var(--warning-soft)] p-3 text-sm">
            <Clock size={16} className="mt-0.5 shrink-0" /> {closedNote}
          </p>
        )}

        {groups.length === 0 && (
          <p className="text-sm text-[var(--text-secondary)]">
            {sent.length > 0 ? 'Terminaste los recordatorios de hoy.' : 'Hoy no hay cobros por recordar.'}
          </p>
        )}

        {groups.map((group) => (
          <section key={group.title}>
            <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              {group.title} ({group.rows.length})
            </h3>
            <ul className="flex flex-col gap-3">
              {group.rows.map((row) => (
                <Row key={row.clientId} row={row} currency={currency} canSend={!closedNote} />
              ))}
            </ul>
          </section>
        ))}

        {sent.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">Enviados hoy ({sent.length})</h3>
            <ul className="flex flex-col gap-1">
              {sent.map((row) => (
                <Sent key={row.id} row={row} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
