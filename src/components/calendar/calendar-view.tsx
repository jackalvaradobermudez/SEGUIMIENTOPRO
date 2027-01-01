'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { EVENT_TONE } from './day-events-panel'
import { cn } from '@/lib/utils'
import type { CalendarEvent } from '@/lib/calendar/aggregate-events'

const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const DOT: Record<CalendarEvent['color'], string> = {
  indigo: 'bg-plum',
  pink: 'bg-primary',
  red: 'bg-[var(--danger)]',
  amber: 'bg-[var(--warning-tile)]',
  gray: 'bg-slate-400',
}

export function CalendarView({
  year,
  month,
  events,
  today,
  onSelectDate,
  selectedDate,
}: {
  year: number
  month: number
  events: CalendarEvent[]
  /** Hoy en la zona horaria del negocio. */
  today: string
  onSelectDate: (date: string) => void
  selectedDate: string | null
}) {
  const router = useRouter()

  const firstDay = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const startDayOfWeek = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1

  const prevMonth = () => {
    const prev = month === 0 ? 11 : month - 1
    const prevY = month === 0 ? year - 1 : year
    router.push(`/dashboard/calendar?month=${prevY}-${String(prev + 1).padStart(2, '0')}`)
  }

  const nextMonth = () => {
    const next = month === 11 ? 0 : month + 1
    const nextY = month === 11 ? year + 1 : year
    router.push(`/dashboard/calendar?month=${nextY}-${String(next + 1).padStart(2, '0')}`)
  }

  const days: Array<number | null> = []
  for (let i = 0; i < startDayOfWeek; i++) days.push(null)
  for (let d = 1; d <= daysInMonth; d++) days.push(d)

  const arrow = 'flex size-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-white hover:bg-slate-50'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">
          {MONTHS[month]} <span className="font-normal text-[var(--text-secondary)]">{year}</span>
        </h2>
        <div className="flex items-center gap-2">
          <button type="button" className={arrow} onClick={prevMonth} aria-label="Mes anterior">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" className={arrow} onClick={nextMonth} aria-label="Mes siguiente">
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 rounded-3xl border border-[var(--border)] bg-white p-2 sm:p-3">
        {DAY_NAMES.map((name) => (
          <div key={name} className="py-2 text-center text-[13px] font-medium text-[var(--text-secondary)]">
            {name}
          </div>
        ))}
        {days.map((day, i) => {
          if (day === null) return <div key={`empty-${i}`} />
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          const dayEvents = events.filter((e) => e.date === dateStr)
          const isToday = dateStr === today
          const isSelected = dateStr === selectedDate

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              aria-pressed={isSelected}
              aria-label={`${day} de ${MONTHS[month].toLowerCase()}${dayEvents.length > 0 ? `, ${dayEvents.length} ${dayEvents.length === 1 ? 'pendiente' : 'pendientes'}` : ''}`}
              className={cn(
                'flex min-h-14 cursor-pointer flex-col items-center gap-1 rounded-2xl p-1 text-left transition-colors hover:bg-slate-50 lg:min-h-24 lg:items-stretch',
                isSelected && 'bg-[var(--brand-soft)] hover:bg-[var(--brand-soft)]',
              )}
            >
              <span
                className={cn(
                  'flex size-8 items-center justify-center rounded-full text-[15px] tabular-nums',
                  isToday && 'bg-primary font-bold text-primary-foreground',
                )}
              >
                {day}
              </span>
              {/* En el celular no cabe el nombre: un punto por pendiente y la lista va debajo. */}
              <span className="flex gap-1 lg:hidden">
                {dayEvents.slice(0, 3).map((event) => (
                  <span key={event.id} className={cn('size-2 rounded-full', DOT[event.color])} />
                ))}
              </span>
              <span className="hidden flex-col gap-1 lg:flex">
                {dayEvents.slice(0, 2).map((event) => (
                  <span key={event.id} className={cn('truncate rounded-lg px-1.5 py-1 text-xs font-medium', EVENT_TONE[event.color])}>
                    {event.title}
                  </span>
                ))}
                {dayEvents.length > 2 && (
                  <span className="px-1.5 text-xs text-[var(--text-secondary)]">{dayEvents.length - 2} más</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
