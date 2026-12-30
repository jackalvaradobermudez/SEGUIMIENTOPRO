import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { actionDateISO, addDaysISO, currentHour, todayISO as todayInTz } from '@/lib/time'
import { DueReminders } from '@/components/collections/due-reminders'
import { isCollectionTime, nextCollectionSlot } from '@/lib/reminders/collection-days'
import { toReminderRow } from '@/lib/reminders/due-rows'
import { loadDueReminders } from '@/lib/reminders/load'
import { groupReceivablesBySale } from '@/lib/receivables'
import { installmentLabel } from '@/lib/installments'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  AlertTriangle,
  Clock,
  DollarSign,
  ArrowRight,
  CreditCard,
} from 'lucide-react'
import { formatCurrency, formatDate, daysBetween } from '@/lib/utils'
import { getBusinessTemplates } from '@/lib/whatsapp/get-message'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Cobros — SeguimientoPro',
}

interface BrokenPromiseEntry {
  saleId: string
  clientId: string
  saleNumber: number
  balance: number
  promisedDate: string
  promisedAmount: number | null
  clientName: string
  clientPhone: string | null
}

interface CriticalEntry {
  id: string
  balance: number
  sale_number: number
  client_id: string
  clientName: string
  clientPhone: string | null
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
    { data: brokenSaleIds },
    { data: overdueRaw },
    reminders,
    { data: recentReminders },
    templates,
    { data: previousBalances },
  ] = await Promise.all([
    supabase
      .from('v_upcoming_collections')
      .select('*')
      .eq('business_id', business.id)
      .order('due_date', { ascending: true })
      .limit(20),
    // Promesas incumplidas: sales con due_date pasado que tienen collection_action con result=promised
    supabase
      .from('collection_actions')
      .select('sale_id, promised_date, promised_amount')
      .eq('business_id', business.id)
      .eq('result', 'promised')
      .lte('promised_date', today),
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
    supabase
      .from('v_client_previous_balance')
      .select('client_id, client_name, pending')
      .eq('business_id', business.id)
      .gt('pending', 0)
      .order('pending', { ascending: false }),
  ])

  const overdueSales = groupReceivablesBySale(overdueRaw ?? [])
  const totalOverdue = overdueSales.reduce((sum, s) => sum + s.balance, 0)
  const criticalRaw = overdueSales.slice(0, 10)
  const hasOverdue = totalOverdue > 0

  // Construir broken promises: combinar brokenSaleIds con los sales que aún tienen balance
  const brokenPromiseMap = new Map<string, { promisedDate: string; promisedAmount: number | null }>()
  for (const action of brokenSaleIds ?? []) {
    if (!brokenPromiseMap.has(action.sale_id)) {
      brokenPromiseMap.set(action.sale_id, {
        promisedDate: action.promised_date ?? '',
        promisedAmount: action.promised_amount,
      })
    }
  }

  // Obtener las sales reales de esas promesas para filtrar por balance > 0
  let brokenList: BrokenPromiseEntry[] = []
  if (brokenPromiseMap.size > 0) {
    const { data: brokenSales } = await supabase
      .from('sales')
      .select('id, balance, sale_number, client_id')
      .in('id', Array.from(brokenPromiseMap.keys()))
      .gt('balance', 0)
      .is('deleted_at', null)

    brokenList = (brokenSales ?? []).map((s) => {
      const bp = brokenPromiseMap.get(s.id)!
      return {
        saleId: s.id,
        clientId: s.client_id,
        saleNumber: s.sale_number,
        // balance es GENERATED — nullable en el tipo TS pero siempre tiene valor
        balance: s.balance ?? 0,
        promisedDate: bp.promisedDate,
        promisedAmount: bp.promisedAmount,
        clientName: '',
        clientPhone: null,
      }
    })
  }

  const hasBrokenPromises = brokenList.length > 0

  const todayReminders = (recentReminders ?? []).filter((r) => actionDateISO(r.created_at, business.timezone) === today)

  // Resolver nombres de clientes de todas las fuentes
  // upcomingRaw tiene client_id nullable (tipo generado de view); filtramos los no-nulos
  const allClientIds = collectClientIds(
    todayReminders,
    brokenList.length > 0 ? brokenList.map(b => ({ client_id: b.clientId })) : [],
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

  brokenList = brokenList.map((b) => ({
    ...b,
    clientName: clientMap.get(b.clientId)?.name ?? '—',
    clientPhone: clientMap.get(b.clientId)?.phone ?? null,
  }))

  const criticalList: CriticalEntry[] = criticalRaw.map((c) => ({
    ...c,
    clientName: clientMap.get(c.client_id)?.name ?? '—',
    clientPhone: clientMap.get(c.client_id)?.phone ?? null,
  }))

  const upcomingCollections = (upcomingRaw ?? []).filter((u) => (u.balance ?? 0) > 0)
  const hasData =
    reminderRows.length > 0 ||
    sentToday.length > 0 ||
    (previousBalances ?? []).length > 0 ||
    brokenList.length > 0 ||
    upcomingCollections.length > 0 ||
    criticalList.length > 0

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Cobros</h1>
          <p className="page-subtitle">Tu centro de cobro diario</p>
        </div>
        <Link href="/dashboard/collections/aging" id="view-aging-report" className="quick-link">
          <ArrowRight size={16} />
          Ver cartera por edades
        </Link>
      </div>

      {hasOverdue && (
        <Alert variant="destructive" className="mb-6">
          <AlertTriangle className="size-4" />
          <AlertTitle>Atención</AlertTitle>
          <AlertDescription className="flex items-center gap-2">
            Tienes {formatCurrency(totalOverdue, business.currency)} en cartera vencida.
            <Link href="/dashboard/collections/aging" className="font-medium underline underline-offset-2">
              Ver por edades →
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {hasBrokenPromises && (
        <Alert className="mb-6 border-[var(--warning)] text-[var(--warning)]">
          <AlertTriangle className="size-4" />
          <AlertTitle>Promesas incumplidas</AlertTitle>
          <AlertDescription>
            {brokenList.length} {brokenList.length === 1 ? 'cliente prometió pagar y no cumplió.' : 'clientes prometieron pagar y no cumplieron.'}
          </AlertDescription>
        </Alert>
      )}

      <div className="section-header">
        <h2 className="section-title">Cobros de hoy</h2>
      </div>
      <DueReminders rows={reminderRows} sent={sentToday} currency={business.currency} closedNote={closedNote} />

      <div className="mb-10">
        <div className="sp-card">
          <div className="sp-card-header flex flex-row items-center gap-2 !pb-3">
            <Clock size={18} className="text-slate-400" />
            <h3 className="text-base font-bold text-[var(--text-primary)]">Promesas pendientes</h3>
          </div>
          <div className="sp-card-content !pt-2">
            {brokenList.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">Sin promesas pendientes.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {brokenList.map((bp) => (
                  <div
                    key={bp.saleId}
                    className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/50 p-4 px-5 text-sm hover:bg-slate-50 transition-all duration-150"
                  >
                    <div>
                      <Link
                        href={`/dashboard/sales/${bp.saleId}`}
                        className="font-semibold text-[var(--brand-500)] hover:underline"
                      >
                        #{bp.saleNumber}
                      </Link>
                      <span className="ml-3 text-[var(--text-primary)] font-medium">{bp.clientName}</span>
                      <span className="ml-3 text-xs text-[var(--text-secondary)] font-medium">
                        Prometió {formatDate(bp.promisedDate)}
                        {bp.promisedAmount != null && (
                          <> · {formatCurrency(bp.promisedAmount, business.currency)}</>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-[var(--warning-500)] tabular-nums">
                        {formatCurrency(bp.balance, business.currency)}
                      </span>
                      <Link href={`/dashboard/sales/${bp.saleId}`} className="quick-link text-xs cursor-pointer">
                        Gestionar →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="section-header mt-10">
        <h2 className="section-title">Próximos 7 días</h2>
      </div>
      <div className="sp-card mb-10">
        <div className="sp-card-content !pt-6">
          {upcomingCollections.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No hay vencimientos en los próximos 7 días.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {upcomingCollections.map((item) => {
                const daysLeft = daysBetween(today, item.due_date ?? today)
                return (
                  <div
                    key={`${item.sale_id}-${item.installment_number ?? 0}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 px-5 text-sm hover:bg-slate-50 transition-all duration-150"
                  >
                    <div className="flex items-center gap-4">
                      <Link
                        href={`/dashboard/sales/${item.sale_id}`}
                        className="font-semibold text-[var(--brand-500)] hover:underline"
                      >
                        #{item.sale_number}
                      </Link>
                      <span className="text-[var(--text-primary)] font-medium">{item.client_name}</span>
                      <span className="text-xs text-[var(--text-secondary)]">
                        Vence {formatDate(item.due_date ?? today)}
                        {installmentLabel(item.installment_number, item.installment_count)}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge variant={daysLeft <= 2 ? 'destructive' : 'secondary'} className="text-xs font-semibold">
                        {daysLeft === 0 ? 'Hoy' : `${daysLeft} días`}
                      </Badge>
                      <span className="font-bold text-[var(--text-primary)] tabular-nums">{formatCurrency(item.balance ?? 0, business.currency)}</span>
                      <Link href={`/dashboard/sales/${item.sale_id}`} className="quick-link text-xs cursor-pointer">
                        Ver →
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <div className="section-header mt-10">
        <h2 className="section-title">Cartera crítica</h2>
      </div>
      <div className="sp-card">
        <div className="sp-card-header flex flex-row items-center gap-2 !pb-3">
          <DollarSign size={18} className="text-slate-400" />
          <h3 className="text-base font-bold text-[var(--text-primary)]">Top 10 deudores</h3>
        </div>
        <div className="sp-card-content !pt-2">
          {criticalList.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No tienes cartera en estado crítico.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {criticalList.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 border-l-2 border-l-[var(--danger-500)] bg-slate-50/50 p-4 px-5 text-sm hover:bg-slate-50 transition-all duration-150"
                >
                  <div className="flex items-center gap-4">
                    <Link href={`/dashboard/sales/${row.id}`} className="font-semibold text-[var(--brand-500)] hover:underline">
                      #{row.sale_number}
                    </Link>
                    <span className="text-[var(--text-primary)] font-medium">{row.clientName}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-bold text-[var(--danger-500)] tabular-nums">{formatCurrency(row.balance, business.currency)}</span>
                    <Link href={`/dashboard/sales/${row.id}`} className="quick-link text-xs cursor-pointer">
                      Gestionar →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {(previousBalances ?? []).length > 0 && (
        <>
          <div className="section-header mt-10">
            <h2 className="section-title">Saldos anteriores sin fecha de cobro</h2>
          </div>
          <div className="sp-card" id="unscheduled-previous-balances">
            <div className="sp-card-content !pt-6">
              <p className="mb-4 text-sm text-[var(--text-secondary)]">
                No entran en los recordatorios hasta que los sumes a un pedido o los pongas en cuotas.
              </p>
              <div className="flex flex-col gap-3">
                {(previousBalances ?? []).map((row) => (
                  <div
                    key={row.client_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-4 px-5 text-sm"
                  >
                    <Link href={`/dashboard/clients/${row.client_id}`} className="font-semibold text-[var(--brand-500)] hover:underline">
                      {row.client_name}
                    </Link>
                    <div className="flex items-center gap-4">
                      <span className="font-bold tabular-nums">{formatCurrency(row.pending ?? 0, business.currency)}</span>
                      <Link href={`/dashboard/sales/new?client_id=${row.client_id}&solo_saldo=1`} className="quick-link text-xs">
                        Poner en cuotas →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {!hasData && (
        <div className="empty-placeholder mt-10">
          <CreditCard size={32} className="text-[var(--text-muted)]" />
          <p>Hoy no tienes cobros pendientes. ¡Excelente!</p>
        </div>
      )}
    </div>
  )
}
