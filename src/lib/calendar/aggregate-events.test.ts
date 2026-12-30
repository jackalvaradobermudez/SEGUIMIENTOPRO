import { describe, expect, it } from 'vitest'
import { aggregateEvents } from './aggregate-events'

const reminder = (remind_at: string) => ({
  id: remind_at,
  business_id: 'b',
  client_id: null,
  sale_id: null,
  completed_at: null,
  created_at: remind_at,
  description: null,
  is_completed: false,
  remind_at,
  reminder_type: 'custom' as const,
  title: 'Llamar',
})

const empty = { reminders: [], birthdays: [], dueSales: [], promises: [], clientNames: new Map(), today: '2026-12-30' }

describe('aggregateEvents', () => {
  it('muestra cada cumpleaños solo en su mes', () => {
    const birthdays = [{ id: 'c', name: 'Laura', birthday: '1990-01-05' }]
    expect(aggregateEvents({ ...empty, birthdays, year: 2027, month: 0 }).map((e) => e.date)).toEqual(['2027-01-05'])
    expect(aggregateEvents({ ...empty, birthdays, year: 2026, month: 11 })).toEqual([])
  })

  it('marca en rojo lo vencido y en ámbar lo que vence hoy', () => {
    const due = (due_date: string) => ({
      sale_id: due_date, client_id: 'c', due_date, balance: 1, business_id: 'b',
      sale_number: 1, installment_number: null, installment_count: null,
    })
    const dueSales = ['2026-12-29', '2026-12-30'].map(due)
    expect(aggregateEvents({ ...empty, dueSales, year: 2026, month: 11 }).map((e) => e.color)).toEqual(['red', 'amber'])
  })

  it('ubica los recordatorios por día y descarta los de otro mes', () => {
    const events = aggregateEvents({
      ...empty,
      reminders: ['2026-12-01', '2026-12-31', '2027-01-01'].map((d) => reminder(`${d}T00:00:00+00:00`)),
      year: 2026,
      month: 11,
    })
    expect(events.map((e) => e.date)).toEqual(['2026-12-01', '2026-12-31'])
  })
})
