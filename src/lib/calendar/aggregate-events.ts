import type { Database } from '@/types/database'
import { birthdayInMonth } from '@/lib/birthday'
import { installmentLabel } from '@/lib/installments'
import { addDaysISO } from '@/lib/time'

export type CalendarEvent = {
  id: string
  date: string
  type: 'reminder' | 'birthday' | 'collection_due' | 'payment_promise'
  title: string
  description?: string
  amount?: number
  client_id?: string
  sale_id?: string
  color: 'indigo' | 'pink' | 'red' | 'amber' | 'gray'
  actionUrl?: string
}

type ReminderRow = Database['public']['Tables']['reminders']['Row']
type BirthdayRow = Pick<Database['public']['Tables']['clients']['Row'], 'id' | 'name' | 'birthday'>
type ReceivableRow = Database['public']['Views']['v_receivables']['Row']
type CollectionActionRow = Database['public']['Tables']['collection_actions']['Row']

export function aggregateEvents(params: {
  reminders: ReminderRow[]
  birthdays: BirthdayRow[]
  dueSales: ReceivableRow[]
  promises: Pick<CollectionActionRow, 'id' | 'promised_date' | 'sale_id'>[]
  clientNames: Map<string, string>
  /** Hoy en la zona horaria del negocio. */
  today: string
  year: number
  month: number
}): CalendarEvent[] {
  const events: CalendarEvent[] = []
  const monthStart = `${params.year}-${String(params.month + 1).padStart(2, '0')}-01`
  const nextMonth = params.month === 11 ? 0 : params.month + 1
  const nextYear = params.month === 11 ? params.year + 1 : params.year
  const monthEnd = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-01`

  // 1. Reminders
  for (const r of params.reminders) {
    // remind_at es timestamptz, pero se guarda solo la fecha (medianoche UTC).
    const date = r.remind_at.slice(0, 10)
    if (date < monthStart || date >= monthEnd) continue
    const clientName = r.client_id ? params.clientNames.get(r.client_id) : undefined
    events.push({
      id: r.id,
      date,
      type: 'reminder',
      title: clientName ? `${r.title} · ${clientName}` : r.title,
      description: r.description ?? undefined,
      client_id: r.client_id ?? undefined,
      sale_id: r.sale_id ?? undefined,
      color: 'indigo',
      actionUrl: r.sale_id ? `/dashboard/sales/${r.sale_id}` : r.client_id ? `/dashboard/clients/${r.client_id}` : undefined,
    })
  }

  // 2. Birthdays
  for (const b of params.birthdays) {
    const date = b.birthday && birthdayInMonth(b.birthday, params.year, params.month + 1)
    if (!date) continue
    events.push({
      id: `birthday-${b.id}`,
      date,
      type: 'birthday',
      title: `Cumpleaños de ${b.name}`,
      client_id: b.id,
      color: 'pink',
      actionUrl: `/dashboard/clients/${b.id}`,
    })
  }

  // 3. Collection dues
  for (const s of params.dueSales) {
    if (!s.sale_id || !s.client_id || !s.due_date || s.due_date < monthStart || s.due_date >= monthEnd) continue
    const clientName = params.clientNames.get(s.client_id) ?? 'Cliente'
    let color: CalendarEvent['color'] = 'gray'
    if (s.due_date < params.today) color = 'red'
    else if (s.due_date <= addDaysISO(params.today, 3)) color = 'amber'

    events.push({
      id: `due-${s.sale_id}-${s.installment_number ?? 0}`,
      date: s.due_date,
      type: 'collection_due',
      title: `Venta #${s.sale_number} · ${clientName}${installmentLabel(s.installment_number, s.installment_count)}`,
      amount: s.balance ?? undefined,
      client_id: s.client_id,
      sale_id: s.sale_id,
      color,
      actionUrl: `/dashboard/sales/${s.sale_id}`,
    })
  }

  // 4. Payment promises
  for (const p of params.promises) {
    if (!p.promised_date || p.promised_date < monthStart || p.promised_date >= monthEnd) continue
    events.push({
      id: `promise-${p.id}`,
      date: p.promised_date,
      type: 'payment_promise',
      title: 'Promesa de pago',
      sale_id: p.sale_id,
      color: 'amber',
      actionUrl: p.sale_id ? `/dashboard/sales/${p.sale_id}` : undefined,
    })
  }

  return events.sort((a, b) => a.date.localeCompare(b.date))
}
