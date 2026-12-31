import type { Metadata } from 'next'
import Link from 'next/link'
import { FileUp, Plus, Truck } from 'lucide-react'
import { StatusCard } from '@/components/career/career-cards'
import { MonthCard } from '@/components/career/month-card'
import { AdjustmentsCard } from '@/components/orders/adjustments-card'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import { MovementCard, QuarterCard } from '@/components/orders/quarter-card'
import type { OrderStatus } from '@/lib/orders'
import { formatPoints, formatUnits } from '@/lib/points'
import { formatQuoteNumber } from '@/lib/quotes'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { getQuarters } from '@/lib/supabase/get-quarter'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'
import { formatCurrency, formatDate } from '@/lib/utils'

export const metadata: Metadata = { title: 'Pedidos — SeguimientoPro' }

export default async function OrdersPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)

  const [{ quarters, current, failed: quartersFailed }, career, { data: orders, error }] = await Promise.all([
    getQuarters(supabase, business.id, today),
    getCareer(supabase, business.id, today),
    supabase
      .from('v_supplier_orders')
      .select('id, order_number, order_date, status, units, total_amount, points')
      .eq('business_id', business.id)
      .order('order_date', { ascending: false })
      .order('order_number', { ascending: false }),
  ])

  const { data: adjustments } = current
    ? await supabase
        .from('point_adjustments')
        .select('id, adjusted_on, points, reason')
        .eq('business_id', business.id)
        .gte('adjusted_on', current.startsOn)
        .lte('adjusted_on', current.endsOn)
        .order('adjusted_on', { ascending: false })
    : { data: null }

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Pedidos a la compañía</h1>
          <p className="page-subtitle">Registra lo que compras: actualiza tus existencias, tus costos y tus puntos</p>
        </div>
        <div className="header-quick-links">
          <Link href="/dashboard/orders/import" className="quick-link" id="import-order-button">
            <FileUp size={16} />
            Subir pedido en PDF
          </Link>
          <Link href="/dashboard/orders/new" className="quick-link" id="new-order-button">
            <Plus size={16} />
            Nuevo pedido
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        <div className="flex flex-col gap-6">
          {quartersFailed ? (
            <p className="text-sm text-[var(--text-secondary)]">No pudimos cargar tu trimestre. Intenta de nuevo en unos minutos.</p>
          ) : (
            <QuarterCard current={current} latest={quarters[0] ?? null} />
          )}
          {career && <MonthCard career={career} currency={business.currency} />}
          {career && <StatusCard career={career} linkToProfile />}
        </div>

        {!orders?.length ? (
          <div className="empty-placeholder h-fit lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Truck size={32} color="var(--text-subtle)" />
            {error ? (
              <p>No pudimos cargar tus pedidos. Intenta de nuevo en unos minutos.</p>
            ) : (
              <>
                <p>Aún no tienes pedidos registrados.</p>
                <Link href="/dashboard/orders/import" className="placeholder-cta">
                  Subir el PDF de mi pedido
                </Link>
              </>
            )}
          </div>
        ) : (
          <ul className="h-fit lg:col-start-2 lg:row-span-2 lg:row-start-1 divide-y divide-slate-100 overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-1)] shadow-surface">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/dashboard/orders/${order.id}`}
                  className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 text-sm transition-colors hover:bg-slate-50/60"
                >
                  <span className="min-w-0 flex-1 basis-40">
                    <span className="block font-semibold text-[var(--text-primary)]">Pedido {formatQuoteNumber(order.order_number)}</span>
                    <span className="text-[var(--text-secondary)]">
                      {formatDate(order.order_date!)} · {formatUnits(Number(order.units))}
                      {Number(order.points) > 0 && ` · ${formatPoints(Number(order.points))} puntos`}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {formatCurrency(Number(order.total_amount), business.currency)}
                  </span>
                  <span className="sm:w-28 sm:text-right">
                    <OrderStatusBadge status={order.status as OrderStatus} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {current && (
          <div className="flex flex-col gap-6">
            <MovementCard quarter={current} />
            <AdjustmentsCard adjustments={adjustments ?? []} today={today} />
          </div>
        )}
      </div>
    </div>
  )
}
