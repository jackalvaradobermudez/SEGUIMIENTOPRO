'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Check, ChevronDown, Clock, MessageCircle, ShieldQuestion } from 'lucide-react'
import { toast } from 'sonner'
import { sendReminderAction, undoReminderAction } from '@/app/dashboard/collections/actions'
import { Button } from '@/components/ui/button'
import { Initials } from '@/components/ui/kit'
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
)

export type SentRow = { id: string; clientName: string; time: string }

function Row({
  row,
  promises,
  currency,
  canSend,
}: {
  row: ReminderRow
  promises: Record<string, string>
  currency: string
  canSend: boolean
}) {
  const [sending, setSending] = useState(false)

  async function handleSend() {
    setSending(true)
    const result = await sendReminderAction(row.clientId, row.keys)
    setSending(false)
    if (result.error) toast.error(result.error, { duration: 10_000 })
  }

  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-[var(--border)] bg-white p-4 text-[15px] sm:p-5">
      <div className="flex items-start gap-3">
        <Initials name={row.clientName} className="size-11 text-sm" />
        <div className="min-w-0 flex-1">
          <Link href={`/dashboard/clients/${row.clientId}`} className="text-base font-semibold text-[var(--text-primary)] hover:underline">
            {row.clientName}
          </Link>
          {row.details.map((d) => (
            <p key={d.text} className="text-sm text-[var(--text-secondary)]">
              <Link href={`/dashboard/sales/${d.saleId}`} className="hover:underline">{d.text}</Link>
              {promises[d.saleId] && <span className="block font-medium text-[var(--danger)]">{promises[d.saleId]}</span>}
            </p>
          ))}
        </div>
        <span className={`shrink-0 text-base font-bold tabular-nums ${row.overdue ? 'text-[var(--danger-500)]' : 'text-[var(--text-primary)]'}`}>
          {formatCurrency(row.total, currency)}
        </span>
      </div>

      {row.status === 'ready' && (
        <>
          <details className="group">
            <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1.5 font-semibold text-primary [&::-webkit-details-marker]:hidden">
              Ver el mensaje
              <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="rounded-[14px_14px_4px_14px] bg-[#E4F6DF] px-4 py-3 whitespace-pre-line text-slate-900">{row.message}</p>
          </details>
          {canSend && (
            <Button
              className="h-12 w-full sm:w-auto sm:self-start"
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
          className="h-12 w-full sm:w-auto sm:self-start"
          nativeButton={false}
          render={<a href={row.url} target="_blank" rel="noopener noreferrer" />}
        >
          <ShieldQuestion /> Pedir autorización
        </Button>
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
        <span className="text-[var(--text-secondary)]">{row.time}</span>
      </span>
      <Button variant="ghost" onClick={undo} disabled={pending} aria-label={`Deshacer el envío a ${row.clientName}`}>
        No lo envié
      </Button>
    </li>
  )
}

export function DueReminders({
  rows,
  promises,
  sent,
  currency,
  closedNote,
}: {
  rows: ReminderRow[]
  /** Por venta, lo que prometió pagar y no cumplió. */
  promises: Record<string, string>
  sent: SentRow[]
  currency: string
  /** Motivo por el que ahora no se puede escribir, o null. */
  closedNote: string | null
}) {
  const groups = [
    { title: 'Listos para enviar', rows: rows.filter((r) => r.status === 'ready') },
    { title: 'Falta la autorización del cliente', rows: rows.filter((r) => r.status === 'ask') },
    { title: 'En espera', rows: rows.filter((r) => r.status === 'waiting') },
  ].filter((g) => g.rows.length > 0)

  return (
    <div id="due-reminders">
      <div className="flex flex-col gap-6">
        {closedNote && (
          <p className="flex items-start gap-2 rounded-2xl bg-[var(--warning-soft)] p-4 text-[15px]">
            <Clock size={16} className="mt-0.5 shrink-0" /> {closedNote}
          </p>
        )}

        {groups.length === 0 && (
          <p className="text-[15px] text-[var(--text-secondary)]">
            {sent.length > 0 ? 'Terminaste los recordatorios de hoy.' : 'Hoy no hay cobros por recordar.'}
          </p>
        )}

        {groups.map((group) => (
          <section key={group.title}>
            <h3 className="mb-3 text-base font-semibold text-[var(--text)]">
              {group.title} ({group.rows.length})
            </h3>
            <ul className="flex flex-col gap-3">
              {group.rows.map((row) => (
                <Row key={row.clientId} row={row} promises={promises} currency={currency} canSend={!closedNote} />
              ))}
            </ul>
          </section>
        ))}

        {sent.length > 0 && (
          <section>
            <h3 className="mb-2 text-base font-semibold text-[var(--text)]">Enviados hoy ({sent.length})</h3>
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
