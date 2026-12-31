import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { currentYearMonth, todayISO } from '@/lib/time'
import { aggregateEvents } from '@/lib/calendar/aggregate-events'
import CalendarPageClient from './calendar-client'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Calendario — SeguimientoPro',
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  const { month: monthParam } = await searchParams
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { year: currentYear, month: currentMonth } = currentYearMonth(business.timezone) // month 1-12
  const year = monthParam ? parseInt(monthParam.split('-')[0]) : currentYear
  const month = monthParam ? parseInt(monthParam.split('-')[1]) - 1 : currentMonth - 1

  const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`
  const nextMonth = month === 11 ? 0 : month + 1
  const nextYear = month === 11 ? year + 1 : year
  const monthEnd = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-01`

  const [
    { data: reminders },
    { data: clients },
    { data: sales },
    { data: dueSales },
    { data: promises },
  ] = await Promise.all([
    supabase
      .from('reminders')
      .select('*')
      .eq('business_id', business.id)
      .eq('is_completed', false)
      .gte('remind_at', monthStart)
      .lt('remind_at', monthEnd),
    supabase
      .from('clients')
      .select('id, name, phone, birthday')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('sales')
      .select('id, sale_number, client_id, sale_date, balance')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .neq('status', 'cancelled')
      .order('sale_date', { ascending: false }),
    supabase
      .from('v_receivables')
      .select('*')
      .eq('business_id', business.id)
      .gte('due_date', monthStart)
      .lt('due_date', monthEnd),
    supabase
      .from('collection_actions')
      .select('id, promised_date, sale_id, sales!inner(id)')
      .eq('business_id', business.id)
      .is('sales.deleted_at', null)
      .gte('promised_date', monthStart)
      .lt('promised_date', monthEnd),
  ])

  const today = todayISO(business.timezone)

  const events = aggregateEvents({
    reminders: reminders ?? [],
    birthdays: clients ?? [],
    dueSales: dueSales ?? [],
    promises: promises ?? [],
    clientNames: new Map((clients ?? []).map((c) => [c.id, c.name])),
    today,
    year,
    month,
  })

  return (
    <CalendarPageClient
      year={year}
      month={month}
      events={events}
      currency={business.currency}
      today={today}
      clients={clients ?? []}
      sales={sales ?? []}
    />
  )
}
