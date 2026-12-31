import Link from 'next/link'
import { ShoppingBag, Users, Sparkles } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { TrialNotice } from '@/components/billing/trial-notice'
import { trialState } from '@/lib/trial'
import { todayISO as todayInTz, startOfMonthISO, startOfPrevMonthISO, currentYearMonth } from '@/lib/time'
import { getEffectiveSaleStatus } from '@/lib/sale-status'
import { loadBrokenPromises } from '@/lib/promises'
import { groupReceivablesBySale } from '@/lib/receivables'
import { KpiCards, type KpiData } from '@/components/dashboard/kpi-cards'
import { CriticalAlerts } from '@/components/dashboard/critical-alerts'
import { CollectionFocus } from '@/components/dashboard/collection-focus'
import { PortfolioHealth } from '@/components/dashboard/portfolio-health'
import { MonthlyProgress } from '@/components/dashboard/monthly-progress'
import { MonthlyProfit } from '@/components/dashboard/monthly-profit'
import { DueRepurchases } from '@/components/dashboard/due-repurchases'
import { OpenQuotes } from '@/components/dashboard/open-quotes'
import { StatusCard } from '@/components/career/career-cards'
import { MonthCard } from '@/components/career/month-card'
import { GoalBanner } from '@/components/orders/goal-banner'
import { QuarterCard } from '@/components/orders/quarter-card'
import { loadRepurchases } from '@/lib/repurchase/load'
import { getCareer } from '@/lib/supabase/get-career'
import { getQuarters } from '@/lib/supabase/get-quarter'
import { summarizeProfit } from '@/lib/profit'
import { UpcomingCollections } from '@/components/dashboard/upcoming-collections'
import { RecentSales, type RecentSale } from '@/components/dashboard/recent-sales'
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Inicio — SeguimientoPro',
  description: 'Resumen de tu cartera, ventas y cobros',
  robots: { index: false },
}

export default async function DashboardPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const yearMonth = currentYearMonth(business.timezone)

  const [{ count: clientCount }, { count: productCount }, { count: saleCount }] =
    await Promise.all([
      supabase
        .from('clients')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', business.id)
        .is('deleted_at', null),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', business.id)
        .is('deleted_at', null),
      supabase
        .from('sales')
        .select('id', { count: 'exact', head: true })
        .eq('business_id', business.id)
        .is('deleted_at', null),
    ])

  const isFirstUse =
    (clientCount ?? 0) === 0 && (productCount ?? 0) === 0 && (saleCount ?? 0) === 0

  if (isFirstUse) {
    return (
      <div className="animate-fade-in flex flex-col h-[calc(100vh-100px)]">
        <div className="page-header">
          <div>
            <h1 className="page-title">Inicio</h1>
            <p className="page-subtitle">Bienvenido a tu espacio de trabajo</p>
          </div>
        </div>
        
        <div className="flex-1 flex flex-col items-center justify-center -mt-10">
          <div className="flex h-20 w-20 items-center justify-center rounded-[24px] bg-gradient-to-br from-violet-500/10 to-indigo-500/5 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.05)] mb-8">
            <Sparkles size={32} strokeWidth={1.5} className="text-violet-600" />
          </div>
          
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-900 mb-3 text-center">
            Todo listo para arrancar
          </h2>
          <p className="text-neutral-500 text-[15px] max-w-[420px] text-center leading-relaxed mb-10">
            Tu panel está vacío porque tu cuenta es nueva. Registra tu primer cliente o venta y observa cómo tus métricas de cobranza cobran vida de forma automática.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            <Link 
              href="/dashboard/clients/new" 
              className="flex items-center justify-center h-12 px-8 rounded-full bg-neutral-900 text-white font-semibold text-[15px] transition-all hover:scale-105 shadow-[0_4_14px_0_rgb(0,0,0,0.1)] hover:shadow-[0_6_20px_rgba(0,0,0,0.15)] hover:bg-neutral-800"
            >
              Crear mi primer Cliente
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const { data: { user } } = await supabase.auth.getUser()
  const firstName = String(user?.user_metadata?.full_name ?? '').trim().split(/\s+/)[0]

  const now = new Date()
  const todayISO = todayInTz(business.timezone)
  const monthStart = startOfMonthISO(business.timezone)
  const prevMonthStart = startOfPrevMonthISO(business.timezone)
  const prevMonthEnd = monthStart

  const [
    { data: portfolio },
    { data: monthSales },
    { data: monthPayments },
    { data: prevMonthSales },
    { data: prevMonthPayments },
    { data: upcomingCollections },
    { data: recentSalesRaw },
    { data: todayPayments },
    { data: todayDueRaw },
    brokenPromises,
    { data: overdueReceivables },
    { data: goals },
    { data: allSalesForAging },
    { data: allPaymentsForAging },
  ] = await Promise.all([
    supabase.from('v_portfolio_summary').select('*').eq('business_id', business.id).single(),
    supabase
      .from('sales')
      .select('total_amount')
      .eq('business_id', business.id)
      .gte('sale_date', monthStart)
      .is('deleted_at', null)
      .neq('status', 'cancelled'),
    supabase
      .from('payments')
      .select('amount')
      .eq('business_id', business.id)
      .gte('payment_date', monthStart)
      .is('deleted_at', null),
    supabase
      .from('sales')
      .select('total_amount')
      .eq('business_id', business.id)
      .gte('sale_date', prevMonthStart)
      .lt('sale_date', prevMonthEnd)
      .is('deleted_at', null)
      .neq('status', 'cancelled'),
    supabase
      .from('payments')
      .select('amount')
      .eq('business_id', business.id)
      .gte('payment_date', prevMonthStart)
      .lt('payment_date', prevMonthEnd)
      .is('deleted_at', null),
    supabase
      .from('v_upcoming_collections')
      .select('*')
      .eq('business_id', business.id)
      .order('due_date', { ascending: true })
      .limit(10),
    supabase
      .from('sales')
      .select('id, sale_number, sale_date, due_date, total_amount, paid_amount, balance, status, client_id')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('payments')
      .select('amount')
      .eq('business_id', business.id)
      .eq('payment_date', todayISO)
      .is('deleted_at', null),
    supabase
      .from('v_receivables')
      .select('sale_id, balance, client_id')
      .eq('business_id', business.id)
      .eq('due_date', todayISO),
    loadBrokenPromises(supabase, business.id, todayISO),
    // Cartera vencida: solo las cuotas (o ventas sin plan) con fecha pasada
    supabase
      .from('v_receivables')
      .select('sale_id, sale_number, balance, client_id')
      .eq('business_id', business.id)
      .lt('due_date', todayISO),
    supabase
      .from('goals')
      .select('*')
      .eq('business_id', business.id)
      .eq('period_year', yearMonth.year)
      .eq('period_month', yearMonth.month)
      .single(),
    supabase
      .from('sales')
      .select('id, sale_date, balance')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .neq('status', 'cancelled'),
    supabase
      .from('payments')
      .select('sale_id, payment_date')
      .eq('business_id', business.id)
      .is('deleted_at', null),
  ])

  const { data: monthProfit } = await supabase
    .from('v_sale_profit')
    .select('*')
    .eq('business_id', business.id)
    .gte('sale_date', monthStart)

  const { data: openQuotes } = await supabase
    .from('v_quotes')
    .select('id, client_name, quote_number, valid_until, total_amount, status')
    .eq('business_id', business.id)
    // Las enviadas y las que pidió una clienta desde el catálogo.
    .or('status.eq.sent,and(status.eq.draft,request_id.not.is.null)')
    .gte('valid_until', todayISO)
    // «draft» va antes que «sent»: las solicitudes nuevas quedan arriba.
    .order('status', { ascending: true })
    .order('valid_until', { ascending: true })

  const [{ quarters, current: currentQuarter }, career, repurchases] = await Promise.all([
    getQuarters(supabase, business.id, todayISO),
    getCareer(supabase, business.id, todayISO),
    // Sin esta tarjeta el resto del panel sigue sirviendo.
    loadRepurchases(supabase, business).catch((error: unknown) => {
      console.error('[repurchases]', error instanceof Error ? error.message : error)
      return null
    }),
  ])

  // Solo a quien se le puede escribir hoy o pedir la autorización.
  const reachable = (repurchases?.due ?? []).filter((r) => r.consent !== false && !r.block && r.client.phone?.trim())

  // RPC not yet in generated types; query directly for clients with recent actions
  const { data: recentActions } = await supabase
    .from('collection_actions')
    .select('client_id')
    .eq('business_id', business.id)
    .gte('action_date', new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0])
  const recentActionClientCount = new Set((recentActions ?? []).map((a) => a.client_id)).size

  // KPI data
  const monthTotal = (monthSales ?? []).reduce((sum, s) => sum + s.total_amount, 0)
  const monthCollected = (monthPayments ?? []).reduce((sum, p) => sum + p.amount, 0)
  const prevMonthTotal = (prevMonthSales ?? []).reduce((sum, s) => sum + s.total_amount, 0)
  const prevMonthCollected = (prevMonthPayments ?? []).reduce((sum, p) => sum + p.amount, 0)
  const pendingBalance = portfolio?.total_pending ?? 0
  const overdueSales = groupReceivablesBySale(overdueReceivables ?? [])
  const overdueBalance = overdueSales.reduce((sum, s) => sum + s.balance, 0)
  const overduePercentage = pendingBalance > 0 ? Math.round((overdueBalance / pendingBalance) * 100) : 0

  // Días promedio de cobro reales: días desde la venta hasta su último pago
  // (o hasta hoy si la venta sigue con saldo pendiente).
  const lastPaymentBySale = new Map<string, string>()
  for (const p of allPaymentsForAging ?? []) {
    const prev = lastPaymentBySale.get(p.sale_id)
    if (!prev || p.payment_date > prev) lastPaymentBySale.set(p.sale_id, p.payment_date)
  }
  const nowMs = now.getTime()
  const agingDays = (allSalesForAging ?? []).map((s) => {
    const start = new Date(s.sale_date).getTime()
    const paidOff = (s.balance ?? 0) <= 0
    const lastPayment = lastPaymentBySale.get(s.id)
    const end = paidOff && lastPayment ? new Date(lastPayment).getTime() : nowMs
    return Math.max(0, Math.round((end - start) / 86400000))
  })
  const avgCollectionDays = agingDays.length
    ? Math.round(agingDays.reduce((sum, d) => sum + d, 0) / agingDays.length)
    : 0

  const kpiData: KpiData = {
    pendingBalance,
    clientsWithDebt: portfolio?.clients_with_debt ?? 0,
    overdueBalance,
    monthTotal,
    monthSalesCount: monthSales?.length ?? 0,
    monthCollected,
    prevMonthTotal,
    prevMonthCollected,
    overduePercentage,
    avgCollectionDays,
  }

  // Alert data
  const brokenCount = new Set(brokenPromises.map((b) => b.clientId)).size

  // balance es GENERATED en el schema — nullable en el tipo TS aunque siempre tiene valor en DB
  const todayDueCount = todayDueRaw?.length ?? 0
  const todayDueAmount = (todayDueRaw ?? []).reduce((sum, s) => sum + (s.balance ?? 0), 0)
  const todayPaymentsCount = todayPayments?.length ?? 0
  const todayPaymentsAmount = (todayPayments ?? []).reduce((sum, p) => sum + p.amount, 0)

  // Focus data
  let brokenFocus = brokenPromises.slice(0, 5).map(({ saleId, clientId, balance }) => ({ saleId, clientId, clientName: '', balance }))

  let overdueFocus = overdueSales.slice(0, 5).map((s) => ({
    saleId: s.id,
    clientId: s.client_id,
    clientName: '',
    balance: s.balance,
  }))

  let dueTodayFocus = groupReceivablesBySale(todayDueRaw ?? []).slice(0, 5).map((s) => ({
    saleId: s.id,
    clientId: s.client_id,
    clientName: '',
    balance: s.balance,
  }))

  // Resolve client names for focus and recent sales
  const allFocusIds = new Set<string>()
  for (const f of [...brokenFocus, ...overdueFocus, ...dueTodayFocus]) allFocusIds.add(f.clientId)
  const allRecentClientIds = new Set((recentSalesRaw ?? []).map((s) => s.client_id))
  for (const id of allRecentClientIds) allFocusIds.add(id)

  let recentSalesForView: RecentSale[] = []

  if (allFocusIds.size > 0) {
    const { data: clients } = await supabase
      .from('clients')
      .select('id, name')
      .in('id', Array.from(allFocusIds))
    const clientMap = new Map((clients ?? []).map((c) => [c.id, c.name]))

    brokenFocus = brokenFocus.map((f) => ({ ...f, clientName: clientMap.get(f.clientId) ?? '—' }))
    overdueFocus = overdueFocus.map((f) => ({ ...f, clientName: clientMap.get(f.clientId) ?? '—' }))
    dueTodayFocus = dueTodayFocus.map((f) => ({ ...f, clientName: clientMap.get(f.clientId) ?? '—' }))

    recentSalesForView = (recentSalesRaw ?? []).map((sale) => ({
      id: sale.id,
      sale_number: sale.sale_number,
      sale_date: sale.sale_date,
      total_amount: sale.total_amount,
      status: getEffectiveSaleStatus(sale, todayISO),
      clientName: clientMap.get(sale.client_id) ?? '—',
    }))
  }

  // Health data
  const healthData = {
    totalCurrent: pendingBalance - overdueBalance,
    totalPending: pendingBalance,
    avgCollectionDays,
    clientsWithRecentAction: recentActionClientCount,
    clientsWithDebt: portfolio?.clients_with_debt ?? 0,
  }

  // salesTarget/collectionTarget son nullable en DB (metas opcionales)
  const goalData = goals
    ? {
        salesTarget: goals.sales_target ?? 0,
        collectionTarget: goals.collection_target ?? 0,
        currentSales: monthTotal,
        currentCollected: monthCollected,
      }
    : null

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{firstName ? `Hola, ${firstName}` : 'Inicio'}</h1>
          <p className="page-subtitle">
            {new Intl.DateTimeFormat('es-CO', { timeZone: business.timezone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(now)}
          </p>
        </div>
        <div className="header-quick-links">
          <Link href="/dashboard/sales/new" className="quick-link" id="dash-new-sale">
            <ShoppingBag size={16} />
            Nueva venta
          </Link>
          <Link href="/dashboard/clients/new" className="quick-link" id="dash-new-client">
            <Users size={16} />
            Nuevo cliente
          </Link>
        </div>
      </div>

      <TrialNotice trial={trialState(business)} />

      <CriticalAlerts
        data={{
          brokenPromisesCount: brokenCount,
          todayDueCount,
          todayDueAmount,
          todayPaymentsCount,
          todayPaymentsAmount,
        }}
        currency={business.currency}
      />

      {currentQuarter && <GoalBanner current={currentQuarter} />}

      <KpiCards data={kpiData} currency={business.currency} />

      <div className="mt-10 mb-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <CollectionFocus
          data={{
            broken: brokenFocus,
            overdue60: overdueFocus,
            dueToday: dueTodayFocus,
          }}
          currency={business.currency}
          today={todayISO}
        />

        <div className="flex flex-col gap-8">
          {reachable.length > 0 && (
            <DueRepurchases
              clients={reachable.map((r) => ({ id: r.client.id, name: r.client.name, products: r.items.map((i) => i.name) }))}
            />
          )}
          {!currentQuarter && quarters.length > 0 && <QuarterCard current={currentQuarter} latest={quarters[0]} />}
          {career && <MonthCard career={career} currency={business.currency} />}
          {career && <StatusCard career={career} linkToProfile />}
          {monthProfit && <MonthlyProfit data={summarizeProfit(monthProfit)} currency={business.currency} />}
          {openQuotes && openQuotes.length > 0 && (
            <OpenQuotes quotes={openQuotes} today={todayISO} currency={business.currency} />
          )}
          <PortfolioHealth data={healthData} />
          <MonthlyProgress data={goalData} currency={business.currency} />
        </div>
      </div>

      <div className="section-header mt-12">
        <h2 className="section-title">Próximos cobros (7 días)</h2>
        <Link href="/dashboard/collections" className="section-link" id="dash-see-all-collections">
          Ver todos →
        </Link>
      </div>

      <div className="mb-12">
        <UpcomingCollections collections={upcomingCollections ?? []} currency={business.currency} />
      </div>

      <div className="section-header mt-12">
        <h2 className="section-title">Ventas recientes</h2>
        <Link href="/dashboard/sales" className="section-link" id="dash-see-all-sales">
          Ver todas →
        </Link>
      </div>

      <RecentSales sales={recentSalesForView} currency={business.currency} />
    </div>
  )
}
