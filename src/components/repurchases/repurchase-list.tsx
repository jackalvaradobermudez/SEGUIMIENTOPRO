'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { Check, Clock, MessageCircle, ShieldQuestion, ShoppingCart, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  dismissRepurchaseAction,
  sendRepurchaseAction,
  snoozeRepurchaseAction,
  undoRepurchaseAction,
} from '@/app/dashboard/repurchases/actions'
import { Button } from '@/components/ui/button'
import { SNOOZE_DAYS } from '@/lib/repurchase/plan'

export type RepurchaseRow = {
  clientId: string
  clientName: string
  items: { key: string; productId: string; name: string; timing: string; basis: string; stock: number | null }[]
  /** Saldo vencido ya escrito, o null si está al día. */
  overdue: string | null
  saleUrl: string
} & (
  | { status: 'ready'; url: string; message: string }
  | { status: 'ask'; url: string }
  | { status: 'waiting'; note: string }
)

export type DoneRow = { id: string; clientName: string; label: string }

function stockText(stock: number) {
  if (stock === 0) return 'No tienes en inventario'
  return `Tienes ${stock} en inventario`
}

function Row({ row, canSend }: { row: RepurchaseRow; canSend: boolean }) {
  const [pending, startTransition] = useTransition()
  const keys = row.items.map((i) => i.key)

  const run = (action: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      const result = await action()
      if (result.error) toast.error(result.error, { duration: 10_000 })
    })

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <Link href={`/dashboard/clients/${row.clientId}`} className="font-semibold text-[var(--text-primary)] hover:underline">
          {row.clientName}
        </Link>
        {row.overdue && <span className="text-[var(--danger-500)]">Debe {row.overdue} vencidos</span>}
      </div>

      <ul className="flex flex-col gap-2">
        {row.items.map((item) => (
          <li key={item.key} className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-[var(--text-primary)]">{item.name}</p>
              <p className="text-[var(--text-secondary)]">{item.timing}</p>
              <p className="text-[var(--text-secondary)]">
                <Link href={`/dashboard/products/${item.productId}/edit`} className="underline underline-offset-2">
                  {item.basis}
                </Link>
                {item.stock !== null && (
                  <span className={item.stock === 0 ? 'text-[var(--warning)]' : ''}> · {stockText(item.stock)}</span>
                )}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              disabled={pending}
              title="No avisar de este producto hasta que lo compre de nuevo"
              aria-label={`No avisar de ${item.name} a ${row.clientName}`}
              onClick={() => run(() => dismissRepurchaseAction(row.clientId, [item.key]))}
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>

      {row.status === 'ready' && (
        <p className="rounded-[14px_14px_4px_14px] bg-[#E4F6DF] px-3 py-2 break-words whitespace-pre-line text-slate-900">{row.message}</p>
      )}
      {row.status === 'waiting' && (
        <p className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Clock size={14} className="shrink-0" /> {row.note}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="ghost"
          className="h-11"
          disabled={pending}
          onClick={() => run(() => snoozeRepurchaseAction(row.clientId, keys))}
        >
          <Clock /> Recordar en {SNOOZE_DAYS} días
        </Button>
        <Button variant="outline" className="h-11" nativeButton={false} render={<Link href={row.saleUrl} />}>
          <ShoppingCart /> Registrar venta
        </Button>
        {row.status === 'ready' && canSend && (
          <Button
            className="h-11"
            nativeButton={false}
            disabled={pending}
            onClick={() => run(() => sendRepurchaseAction(row.clientId, keys))}
            render={<a href={row.url} target="_blank" rel="noopener noreferrer" />}
          >
            <MessageCircle /> Enviar por WhatsApp
          </Button>
        )}
        {row.status === 'ask' && canSend && (
          <Button
            variant="outline"
            className="h-11"
            nativeButton={false}
            render={<a href={row.url} target="_blank" rel="noopener noreferrer" />}
          >
            <ShieldQuestion /> Pedir autorización
          </Button>
        )}
      </div>
    </li>
  )
}

function Done({ row }: { row: DoneRow }) {
  const [pending, startTransition] = useTransition()
  const undo = () =>
    startTransition(async () => {
      const result = await undoRepurchaseAction(row.id)
      if (result.error) toast.error(result.error)
    })

  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <Check size={14} className="shrink-0 text-[var(--success-500)]" />
        <span className="truncate">{row.clientName}</span>
        <span className="shrink-0 text-[var(--text-secondary)]">{row.label}</span>
      </span>
      <Button variant="ghost" size="sm" onClick={undo} disabled={pending} aria-label={`Deshacer lo de ${row.clientName}`}>
        Deshacer
      </Button>
    </li>
  )
}

export function RepurchaseList({
  rows,
  done,
  closedNote,
}: {
  rows: RepurchaseRow[]
  done: DoneRow[]
  /** Motivo por el que ahora no se puede escribir, o null. */
  closedNote: string | null
}) {
  const groups = [
    { title: 'Listos para enviar', rows: rows.filter((r) => r.status === 'ready') },
    { title: 'Falta la autorización del cliente', rows: rows.filter((r) => r.status === 'ask') },
    { title: 'En espera', rows: rows.filter((r) => r.status === 'waiting') },
  ].filter((g) => g.rows.length > 0)

  return (
    <div className="sp-card mb-10" id="due-repurchases">
      <div className="sp-card-content flex flex-col gap-6 !pt-6">
        {closedNote && rows.length > 0 && (
          <p className="flex items-start gap-2 rounded-xl bg-[var(--warning-soft)] p-3 text-sm">
            <Clock size={16} className="mt-0.5 shrink-0" /> {closedNote}
          </p>
        )}

        {groups.length === 0 && (
          <p className="text-sm text-[var(--text-secondary)]">
            {done.length > 0 ? 'Terminaste las recompras de hoy.' : 'Hoy a nadie se le está acabando un producto.'}
          </p>
        )}

        {groups.map((group) => (
          <section key={group.title}>
            <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              {group.title} ({group.rows.length})
            </h3>
            <ul className="flex flex-col gap-3">
              {group.rows.map((row) => (
                <Row key={row.clientId} row={row} canSend={!closedNote} />
              ))}
            </ul>
          </section>
        ))}

        {done.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">Hecho hoy ({done.length})</h3>
            <ul className="flex flex-col gap-1">
              {done.map((row) => (
                <Done key={row.id} row={row} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
