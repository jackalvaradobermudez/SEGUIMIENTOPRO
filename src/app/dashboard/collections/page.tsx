import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { actionDateISO, addDaysISO, currentHour, todayISO as todayInTz } from '@/lib/time'
import { DueReminders } from '@/components/collections/due-reminders'
import { isCollectionTime, nextCollectionSlot } from '@/lib/reminders/collection-days'
import { toReminderRow } from '@/lib/reminders/due-rows'
import { loadDueReminders } from '@/lib/reminders/load'
import { loadBrokenPromises } from '@/lib/promises'
import { groupReceivablesBySale } from '@/lib/receivables'
import { UpcomingCollections } from '@/components/dashboard/upcoming-collections'
import { Initials, Row, RowList, SectionTitle, Stat, Stats } from '@/components/ui/kit'
import { PartyPopper } from 'lucide-react'
import { formatCurrency, formatDate, formatDateNear } from '@/lib/utils'
import { getBusinessTemplates } from '@/lib/whatsapp/get-message'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Cobros — SeguimientoPro',
}

interface CriticalEntry {
  id: string
  balance: number
  sale_number: number
  client_id: string
  clientName: string
}

function collectClientIds(
  ...items: Array<Array<{ client_id: string } | { clientId: string } | null | undefined> | null | undefined>
): string[] {
  const ids = new Set<string>()
  for (const list of items) {
    if (!list) continue
    for (const item of list) {
      if (!item) continue
      if ('client_id' in item && item.client_id) ids.add(item.client_id)
      if ('clientId' in item && item.clientId) ids.add(item.clientId)
    }
  }
  return Array.from(ids)
}

async function fetchClientMap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[],
): Promise<Map<string, { name: string; phone: string | null }>> {
  if (ids.length === 0) return new Map()
  const { data } = await supabase
    .from('clients')
    .select('id, name, phone')
    .in('id', ids)
  return new Map((data ?? []).map((c) => [c.id, c]))
}

export default async function CollectionsPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayInTz(business.timezone)

  const [
    { data: upcomingRaw },
    brokenPromises,
    { data: overdueRaw },
    reminders,
    { data: recentReminders },
    templates,
  ] = await Promise.all([
    supabase
      .from('v_upcoming_collections')
      .select('*')
      .eq('business_id', business.id)
      .order('due_date', { ascending: true })
      .limit(20),
    loadBrokenPromises(supabase, business.id, today),
    supabase
      .from('v_receivables')
      .select('sale_id, balance, sale_number, client_id')
      .eq('business_id', business.id)
      .lt('due_date', today),
    loadDueReminders(supabase, business, 'whatsapp'),
    supabase
      .from('contact_reminders')
      .select('id, client_id, created_at')
      .eq('business_id', business.id)
      .eq('channel', 'whatsapp')
      .gte('created_at', addDaysISO(today, -1))
      .order('created_at', { ascending: false }),
    getBusinessTemplates(),
  ])

  const overdueSales = groupReceivablesBySale(overdueRaw ?? [])
  const totalOverdue = overdueSales.reduce((sum, s) => sum + s.balance, 0)

  // Lo que ya aparece en los cobros de hoy o en las promesas no se repite más abajo.
  const listed = new Set([
    ...reminders.flatMap((reminder) => reminder.items.map((item) => item.saleId)),
    ...brokenPromises.map((promise) => promise.saleId),
  ])
  const criticalRaw = overdueSales
    .filter((sale) => !listed.has(sale.id))
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 10)

  const todayReminders = (recentReminders ?? []).filter((r) => actionDateISO(r.created_at, business.timezone) === today)

  // Resolver nombres de clientes de todas las fuentes
  // upcomingRaw tiene client_id nullable (tipo generado de view); filtramos los no-nulos
  const allClientIds = collectClientIds(
    todayReminders,
    brokenPromises,
    criticalRaw,
    (upcomingRaw ?? []).filter((u): u is typeof u & { client_id: string } => u.client_id !== null),
  )

  const clientMap = await fetchClientMap(supabase, allClientIds)

  const reminderRows = reminders.map((r) =>
    toReminderRow(r, { businessName: business.name, currency: business.currency, today, templates }),
  )
  const timeFormat = new Intl.DateTimeFormat('es-CO', { timeZone: business.timezone, hour: 'numeric', minute: '2-digit' })
  const sentToday = todayReminders.map((r) => ({
    id: r.id,
    clientName: clientMap.get(r.client_id)?.name ?? '—',
    time: timeFormat.format(new Date(r.created_at)),
  }))

  const hour = currentHour(business.timezone)
  let closedNote: string | null = null
  if (!isCollectionTime(today, hour)) {
    const next = nextCollectionSlot(today, hour)
    closedNote = `Ahora no se permite enviar cobros. Podrás hacerlo ${next.date === today ? 'hoy' : `el ${formatDate(next.date)}`} desde las ${next.hour} a. m.`
  }

  const promiseText = (promise: (typeof brokenPromises)[number]) =>
    `Prometió ${promise.promisedAmount != null ? `${formatCurrency(promise.promisedAmount, business.currency)} ` : ''}para el ${formatDateNear(promise.promisedDate)}`

  // Si a esa persona ya hay que escribirle hoy, la promesa se dice en su misma fila.
  const promiseBySale = new Map(brokenPromises.map((promise) => [promise.saleId, promiseText(promise)]))
  const reminded = new Set(reminderRows.flatMap((row) => row.details.map((detail) => detail.saleId)))
  const promises = Object.fromEntries([...promiseBySale].filter(([saleId]) => reminded.has(saleId)))
  const brokenList = brokenPromises
    .filter((promise) => !reminded.has(promise.saleId))
    .map((b) => ({ ...b, clientName: clientMap.get(b.clientId)?.name ?? '—' }))

  const criticalList: CriticalEntry[] = criticalRaw.map((c) => ({
    ...c,
    clientName: clientMap.get(c.client_id)?.name ?? '—',
  }))

  const upcomingCollections = (upcomingRaw ?? []).filter((u) => (u.balance ?? 0) > 0)
  const totalUpcoming = upcomingCollections.reduce((sum, u) => sum + (u.balance ?? 0), 0)
  const hasData =
    reminderRows.length > 0 ||
    sentToday.length > 0 ||
    brokenList.length > 0 ||
    upcomingCollections.length > 0 ||
    criticalList.length > 0

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cobros</h1>
          <p className="page-subtitle">A quién escribirle hoy y qué viene después</p>
        </div>
      </div>

      {hasData ? (
        <>
          <Stats className="lg:grid-cols-2">
            <Stat
              label="Ya se venció"
              value={formatCurrency(totalOverdue, business.currency)}
              tone={totalOverdue > 0 ? 'danger' : 'default'}
              detail={totalOverdue > 0 ? 'Ver hace cuánto' : 'Nadie está atrasado'}
              href="/dashboard/collections/aging"
            />
            <Stat
              label="Próximos 7 días"
              value={formatCurrency(totalUpcoming, business.currency)}
              detail={upcomingCollections.length === 1 ? '1 pago' : `${upcomingCollections.length} pagos`}
            />
          </Stats>

          <SectionTitle>Cobros de hoy</SectionTitle>
          <DueReminders rows={reminderRows} promises={promises} sent={sentToday} currency={business.currency} closedNote={closedNote} />

          {brokenList.length > 0 && (
            <>
              <SectionTitle>Prometieron pagar y no cumplieron</SectionTitle>
              <RowList id="broken-promises">
                {brokenList.map((promise) => (
                  <Row
                    key={promise.saleId}
                    href={`/dashboard/sales/${promise.saleId}`}
                    lead={<Initials name={promise.clientName} className="size-11 text-sm" />}
                    title={promise.clientName}
                    detail={
                      <>
                        <span className="block">{promiseText(promise)}</span>
                        <span className="block">Venta #{promise.saleNumber}</span>
                      </>
                    }
                    amount={formatCurrency(promise.balance, business.currency)}
                    amountTone="danger"
                  />
                ))}
              </RowList>
            </>
          )}

          {criticalList.length > 0 && (
            <>
              <SectionTitle href="/dashboard/collections/aging">Otros pagos vencidos</SectionTitle>
              <RowList id="overdue-sales">
                {criticalList.map((sale) => (
                  <Row
                    key={sale.id}
                    href={`/dashboard/sales/${sale.id}`}
                    lead={<Initials name={sale.clientName} className="size-11 text-sm" />}
                    title={sale.clientName}
                    detail={`Venta #${sale.sale_number}`}
                    amount={formatCurrency(sale.balance, business.currency)}
                    amountTone="danger"
                  />
                ))}
              </RowList>
            </>
          )}

          <SectionTitle>Próximos 7 días</SectionTitle>
          <UpcomingCollections collections={upcomingCollections} currency={business.currency} />
        </>
      ) : (
        <div className="empty-placeholder">
          <PartyPopper size={32} className="text-[var(--text-secondary)]" />
          <p>Nadie te debe nada para estos días.</p>
        </div>
      )}
    </div>
  )
}
