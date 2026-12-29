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

describe('aggregateEvents', () => {
  it('ubica los recordatorios por día y descarta los de otro mes', () => {
    const events = aggregateEvents({
      reminders: ['2026-12-01', '2026-12-31', '2027-01-01'].map((d) => reminder(`${d}T00:00:00+00:00`)),
      birthdays: [],
      dueSales: [],
      promises: [],
      clientNames: new Map(),
      year: 2026,
      month: 11,
    })
    expect(events.map((e) => e.date)).toEqual(['2026-12-01', '2026-12-31'])
  })
})
