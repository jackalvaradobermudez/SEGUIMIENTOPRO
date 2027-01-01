'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { CalendarView } from '@/components/calendar/calendar-view'
import { DayEventsPanel, EVENT_ICONS, EVENT_TONE } from '@/components/calendar/day-events-panel'
import { SheetBody } from '@/components/sales/bag/parts'
import { RowList } from '@/components/ui/kit'
import { ReminderForm, type ReminderClient, type ReminderSale } from '@/components/forms/reminder-form'
import { cn, formatCurrency, formatDate, formatDateShort } from '@/lib/utils'
import type { CalendarEvent } from '@/lib/calendar/aggregate-events'

export default function CalendarPageClient({
  year,
  month,
  events,
  currency,
  today,
  clients,
  sales,
}: {
  year: number
  month: number
  events: CalendarEvent[]
  currency: string
  /** Hoy en la zona horaria del negocio. */
  today: string
  clients: ReminderClient[]
  sales: ReminderSale[]
}) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [reminderOpen, setReminderOpen] = useState(false)

  const selectedEvents = events.filter((e) => e.date === selectedDate)
  // Del mes en curso solo importa lo que falta; lo vencido vive en Cobros.
  const isCurrentMonth = today.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)
  const agenda = isCurrentMonth ? events.filter((e) => e.date >= today) : events

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Calendario</h1>
          <p className="page-subtitle">Cobros, cumpleaños y lo que quieras recordar</p>
        </div>
        <div className="header-quick-links">
          <button type="button" onClick={() => setReminderOpen(true)} id="new-reminder-button" className="quick-link is-primary cursor-pointer">
            <Plus size={16} />
            Nuevo recordatorio
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <CalendarView
          year={year}
          month={month}
          events={events}
          today={today}
          onSelectDate={setSelectedDate}
          selectedDate={selectedDate}
        />

        <section className="min-w-0">
          <h2 className="mb-3 text-xl font-bold">{isCurrentMonth ? 'Lo que falta del mes' : 'Este mes'}</h2>
          {agenda.length === 0 ? (
            <p className="text-[15px] text-[var(--text-secondary)]">No tienes nada anotado.</p>
          ) : (
            <RowList id="month-agenda">
              {agenda.map((event) => {
                const Icon = EVENT_ICONS[event.type]
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedDate(event.date)}
                      className="flex min-h-18 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-slate-50"
                    >
                      <span aria-hidden className={cn('flex size-11 shrink-0 items-center justify-center rounded-full', EVENT_TONE[event.color])}>
                        <Icon size={20} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-base leading-snug font-semibold">{event.title}</span>
                        <span className="block text-sm text-[var(--text-secondary)]">
                          {event.date === today ? 'Hoy' : formatDateShort(event.date)}
                        </span>
                      </span>
                      {event.amount != null && (
                        <span className="shrink-0 font-bold tabular-nums">{formatCurrency(event.amount, currency)}</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </RowList>
          )}
        </section>
      </div>

      <Sheet open={!!selectedDate} onOpenChange={(open) => !open && setSelectedDate(null)}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[85dvh] max-w-[480px] gap-0 rounded-t-3xl border-0! bg-white text-base outline-none!"
        >
          <SheetBody title={selectedDate ? formatDate(selectedDate) : 'Día'}>
            <DayEventsPanel events={selectedEvents} currency={currency} />
            <Button variant="outline" className="mt-3 h-12 w-full" onClick={() => setReminderOpen(true)} id="day-new-reminder">
              <Plus /> Agregar recordatorio
            </Button>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo recordatorio</DialogTitle>
            <DialogDescription>Lo verás aquí y en la campana.</DialogDescription>
          </DialogHeader>
          <ReminderForm
            clients={clients}
            sales={sales}
            currency={currency}
            defaultDate={selectedDate ?? today}
            onSuccess={() => {
              setReminderOpen(false)
              setSelectedDate(null)
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
