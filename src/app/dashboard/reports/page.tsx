import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { currentYearMonth, daysInMonth, todayISO as todayInTz } from '@/lib/time'
import { getEffectiveSaleStatus } from '@/lib/sale-status'
import { summarizeProfit } from '@/lib/profit'
import { formatCurrency, formatDate } from '@/lib/utils'
import { ExportDataDropdown } from '@/components/reports/export-data-dropdown'
import { AgingSummary } from '@/components/collections/aging-summary'
import { SaleStatusBadge } from '@/components/sales/sale-status-badge'
import { ChipRow, Initials, Row, RowList, SectionTitle, Stat, Stats, chipClass } from '@/components/ui/kit'
import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Reportes — SeguimientoPro',
}

const PERIODS = [
  { value: 'this_month', label: 'Este mes' },
  { value: 'last_month', label: 'Mes anterior' },
  { value: 'this_quarter', label: 'Este trimestre' },
  { value: 'this_year', label: 'Este año' },
] as const

const SALES_VISIBLE = 10

type Period = typeof PERIODS[number]['value']

const pad2 = (n: number): string => String(n).padStart(2, '0')

function getPeriodRange(period: Period, timeZone: string): { start: string; end: string } {
  const { year, month } = currentYearMonth(timeZone) // month 1-12

  if (period === 'this_month') {
    return {
      start: `${year}-${pad2(month)}-01`,
      end: `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`,
    }
  }
  if (period === 'last_month') {
    const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }
    return {
      start: `${prev.year}-${pad2(prev.month)}-01`,
      end: `${prev.year}-${pad2(prev.month)}-${pad2(daysInMonth(prev.year, prev.month))}`,
    }
  }
  if (period === 'this_quarter') {
    const qStart = Math.floor((month - 1) / 3) * 3 + 1 // 1, 4, 7, 10
    const qEnd = qStart + 2
    return {
      start: `${year}-${pad2(qStart)}-01`,
      end: `${year}-${pad2(qEnd)}-${pad2(daysInMonth(year, qEnd))}`,
    }
  }
  // this_year
  return { start: `${year}-01-01`, end: `${year}-12-31` }
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>
}) {
  const { period: rawPeriod } = await searchParams
  const period: Period =
    rawPeriod && PERIODS.map((p) => p.value as string).includes(rawPeriod)
      ? (rawPeriod as Period)
      : 'this_month'

  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayInTz(business.timezone)
  const { start, end } = getPeriodRange(period, business.timezone)

  // ── Queries paralelas ─────────────────────────────────────────────────────
  const [
    { data: periodSales },
    { data: agingData },
    { data: allClients },
    { data: overdueReceivables },
    { data: saleProfits },
    { data: periodPayments },
  ] = await Promise.all([
    supabase
      .from('sales')
      .select('id, sale_number, sale_date, due_date, sale_type, total_amount, paid_amount, balance, status, client_id')
      .eq('business_id', business.id)
      .gte('sale_date', start)
      .lte('sale_date', end)
      .is('deleted_at', null)
      .order('sale_date', { ascending: false }),
    supabase
      .from('v_aging_report')
      .select('*')
      .eq('business_id', business.id),
    supabase
      .from('clients')
      .select('id, name')
      .eq('business_id', business.id)
      .is('deleted_at', null),
    supabase
      .from('v_receivables')
      .select('sale_id, balance')
      .eq('business_id', business.id)
      .lt('due_date', today),
    supabase.from('v_sale_profit').select('*').eq('business_id', business.id).gte('sale_date', start).lte('sale_date', end),
    supabase
      .from('payments')
      .select('amount')
      .eq('business_id', business.id)
      .gte('payment_date', start)
      .lte('payment_date', end)
      .is('deleted_at', null),
  ])

  // Mapa de clientes
  const clientMap = new Map((allClients ?? []).map((c) => [c.id, c.name]))

  // ── KPIs del período ──────────────────────────────────────────────────────
  const activeSales = (periodSales ?? [])
    .filter((s) => s.status !== 'cancelled')
    .map((s) => ({ ...s, status: getEffectiveSaleStatus(s, today) }))
  const totalSold = activeSales.reduce((acc, s) => acc + s.total_amount, 0)
  const totalCollected = (periodPayments ?? []).reduce((acc, p) => acc + p.amount, 0)
  const totalPending = activeSales.reduce((acc, s) => acc + (s.balance ?? 0), 0)
  const periodSaleIds = new Set(activeSales.map((s) => s.id))
  const totalOverdue = (overdueReceivables ?? [])
    .filter((r) => r.sale_id && periodSaleIds.has(r.sale_id))
    .reduce((acc, r) => acc + (r.balance ?? 0), 0)

  // ── Productos más vendidos + ganancia ─────────────────────────────────────
  const saleIdsArr = [...periodSaleIds]
  const [{ data: periodItems }, { data: products }] = await Promise.all([
    saleIdsArr.length
      ? supabase
          .from('sale_items')
          .select('sale_id, product_id, quantity, unit_price, unit_cost')
          .in('sale_id', saleIdsArr)
      : Promise.resolve({ data: [] }),
    supabase
      .from('products')
      .select('id, name')
      .eq('business_id', business.id)
      .is('deleted_at', null),
  ])

  const productName = new Map((products ?? []).map((p) => [p.id, p]))
  const productStats = new Map<string, { name: string; quantity: number; revenue: number; cost: number | null }>()
  for (const item of periodItems ?? []) {
    if (!item.product_id) continue
    const prod = productName.get(item.product_id)
    const name = prod?.name ?? 'Producto eliminado'
    const qty = Number(item.quantity ?? 0)
    const unit = Number(item.unit_price ?? 0)
    const prev = productStats.get(item.product_id) ?? { name, quantity: 0, revenue: 0, cost: 0 }
    prev.quantity += qty
    prev.revenue += unit * qty
    // Sin el costo de una de las ventas no se conoce la ganancia del producto.
    prev.cost = prev.cost == null || item.unit_cost == null ? null : prev.cost + Number(item.unit_cost) * qty
    productStats.set(item.product_id, prev)
  }
  const topProducts = [...productStats.values()]
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 6)
  const profit = summarizeProfit(saleProfits ?? [])
  const profitNote = [
    profit.incompleteSales > 0 &&
      `Sin ${profit.incompleteSales} ${profit.incompleteSales === 1 ? 'venta' : 'ventas'} a las que les falta el costo`,
    profit.isEstimated && 'Con costos estimados',
  ].filter(Boolean)

  // ── Top clientes del período ──────────────────────────────────────────────
  const clientTotals = new Map<string, { name: string; total: number; count: number }>()
  for (const sale of activeSales) {
    const existing = clientTotals.get(sale.client_id)
    const name = clientMap.get(sale.client_id) ?? 'Desconocido'
    if (existing) {
      existing.total += sale.total_amount
      existing.count++
    } else {
      clientTotals.set(sale.client_id, { name, total: sale.total_amount, count: 1 })
    }
  }
  const topClients = [...clientTotals.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)

  // ── Datos para CSV ────────────────────────────────────────────────────────
  const csvData = activeSales.map((s) => ({
    sale_number: s.sale_number,
    sale_date: s.sale_date,
    client_name: clientMap.get(s.client_id) ?? '—',
    sale_type: s.sale_type,
    total_amount: s.total_amount,
    paid_amount: s.paid_amount,
    balance: s.balance ?? 0,
    status: s.status,
    due_date: s.due_date,
  }))

  const money = (amount: number) => formatCurrency(amount, business.currency)
  const rank = (position: number) => (
    <span className="w-6 shrink-0 text-center text-lg font-bold text-plum tabular-nums">{position}</span>
  )

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reportes</h1>
          <p className="page-subtitle">Cuánto vendiste, cuánto ganaste y quién te compra más</p>
        </div>
        <div className="header-quick-links">
          <ExportDataDropdown
            id="reports-export-data"
            data={csvData}
            currency={business.currency}
            filename={`reporte-${period}`}
          />
        </div>
      </div>

      <ChipRow label="Periodo" className="mb-6">
        {PERIODS.map((p) => (
          <Link
            key={p.value}
            href={`/dashboard/reports?period=${p.value}`}
            id={`report-period-${p.value}`}
            aria-current={period === p.value ? 'page' : undefined}
            className={chipClass(period === p.value)}
          >
            {p.label}
          </Link>
        ))}
      </ChipRow>

      <Stats>
        <Stat
          label="Tu ganancia"
          value={profit.countedSales === 0 && profit.incompleteSales > 0 ? '—' : money(profit.profit)}
          tone={profit.profit < 0 ? 'danger' : 'success'}
          detail={profitNote.join('. ') || undefined}
        />
        <Stat label="Vendiste" value={money(totalSold)} detail={activeSales.length === 1 ? '1 venta' : `${activeSales.length} ventas`} />
        <Stat label="Te pagaron" value={money(totalCollected)} />
        <Stat
          label="Falta por pagarte"
          value={money(totalPending)}
          detail={totalOverdue > 0 ? `${money(totalOverdue)} ya se venció` : undefined}
        />
      </Stats>

      <div className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
        <section id="top-clients">
          <SectionTitle>Quién te compra más</SectionTitle>
          {topClients.length === 0 ? (
            <p className="text-[15px] text-[var(--text-secondary)]">Aún no hay ventas en este periodo.</p>
          ) : (
            <RowList>
              {topClients.map(([clientId, client]) => (
                <Row
                  key={clientId}
                  href={`/dashboard/clients/${clientId}`}
                  lead={<Initials name={client.name} className="size-11 text-sm" />}
                  title={client.name}
                  detail={client.count === 1 ? '1 venta' : `${client.count} ventas`}
                  amount={money(client.total)}
                />
              ))}
            </RowList>
          )}
        </section>

        <section id="top-products">
          <SectionTitle>Lo que más vendes</SectionTitle>
          {topProducts.length === 0 ? (
            <p className="text-[15px] text-[var(--text-secondary)]">Aún no hay productos vendidos en este periodo.</p>
          ) : (
            <RowList>
              {topProducts.map((product, i) => (
                <Row
                  key={i}
                  lead={rank(i + 1)}
                  title={product.name}
                  detail={`${product.quantity} ${product.quantity === 1 ? 'unidad' : 'unidades'} · vendiste ${money(product.revenue)}`}
                  amount={product.cost == null ? undefined : money(product.revenue - product.cost)}
                  amountTone="success"
                  note={product.cost == null ? 'Sin costo' : 'ganancia'}
                />
              ))}
            </RowList>
          )}
        </section>

        <section id="report-aging">
          <SectionTitle href="/dashboard/collections/aging" linkLabel="Ver quién">Lo que te deben hoy</SectionTitle>
          <AgingSummary rows={agingData ?? []} currency={business.currency} />
        </section>

        <section id="report-sales">
          <SectionTitle href="/dashboard/sales" linkLabel="Ver ventas">Ventas del periodo</SectionTitle>
          {activeSales.length === 0 ? (
            <p className="text-[15px] text-[var(--text-secondary)]">No hay ventas en este periodo.</p>
          ) : (
            <>
              <RowList>
                {activeSales.slice(0, SALES_VISIBLE).map((sale) => (
                  <Row
                    key={sale.id}
                    href={`/dashboard/sales/${sale.id}`}
                    title={clientMap.get(sale.client_id) ?? 'Cliente eliminado'}
                    detail={`Venta #${sale.sale_number} · ${formatDate(sale.sale_date)}`}
                    amount={money(sale.total_amount)}
                    note={<SaleStatusBadge status={sale.status} />}
                  />
                ))}
              </RowList>
              {activeSales.length > SALES_VISIBLE && (
                <p className="pt-3 text-sm text-[var(--text-secondary)]">
                  Aquí ves {SALES_VISIBLE} de {activeSales.length}. Al descargar salen todas.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
