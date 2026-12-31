'use client'

import Link from 'next/link'
import { Check, Cake, Phone, Bell, Calendar, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, formatCurrency } from '@/lib/utils'
import {
  completeReminderAction,
  deleteReminderAction,
} from '@/app/dashboard/calendar/actions'
import { toast } from 'sonner'
import { useState } from 'react'
import type { CalendarEvent } from '@/lib/calendar/aggregate-events'

export const EVENT_ICONS: Record<CalendarEvent['type'], typeof Phone> = {
  reminder: Bell,
  birthday: Cake,
  collection_due: Phone,
  payment_promise: Calendar,
}

export const EVENT_TONE: Record<CalendarEvent['color'], string> = {
  indigo: 'bg-[var(--info-soft)] text-[var(--plum-deep)]',
  pink: 'bg-[var(--brand-soft)] text-[var(--brand-600)]',
  red: 'bg-[var(--danger-soft)] text-[var(--danger)]',
  amber: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  gray: 'bg-slate-100 text-[var(--text-secondary)]',
}

export function DayEventsPanel({
  events,
  currency,
}: {
  events: CalendarEvent[]
  currency: string
}) {
  const [completingId, setCompletingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleComplete(eventId: string) {
    setCompletingId(eventId)
    const result = await completeReminderAction(eventId)
    if (result?.error) toast.error(result.error)
    else toast.success('Recordatorio completado')
    setCompletingId(null)
  }

  async function handleDelete(eventId: string) {
    setDeletingId(eventId)
    const result = await deleteReminderAction(eventId)
    if (result?.error) toast.error(result.error)
    else toast.success('Recordatorio eliminado')
    setDeletingId(null)
  }

  if (events.length === 0) return <p className="py-4 text-[15px] text-[var(--text-secondary)]">No tienes nada para este día.</p>

  return (
    <ul className="divide-y divide-[var(--border)]">
      {events.map((event) => {
        const Icon = EVENT_ICONS[event.type] ?? Bell
        return (
          <li key={event.id} className="py-3">
            <div className="flex items-start gap-3">
              <span aria-hidden className={cn('flex size-11 shrink-0 items-center justify-center rounded-full', EVENT_TONE[event.color])}>
                <Icon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-base leading-snug font-semibold">{event.title}</p>
                {event.description && <p className="text-sm text-[var(--text-secondary)]">{event.description}</p>}
                {event.amount != null && <p className="font-bold tabular-nums">{formatCurrency(event.amount, currency)}</p>}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 pl-14">
              {event.actionUrl && (
                <Button variant="outline" nativeButton={false} render={<Link href={event.actionUrl} />}>
                  Abrir
                </Button>
              )}
              {event.type === 'reminder' && (
                <>
                  <Button variant="outline" disabled={completingId === event.id} onClick={() => handleComplete(event.id)}>
                    <Check /> Ya lo hice
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={deletingId === event.id}
                    onClick={() => handleDelete(event.id)}
                    aria-label={`Eliminar ${event.title}`}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
