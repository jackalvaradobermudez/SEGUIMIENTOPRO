import type { Metadata } from 'next'
import Link from 'next/link'
import { FileUp, Plus, Truck } from 'lucide-react'
import { StatusCard } from '@/components/career/career-cards'
import { MonthCard } from '@/components/career/month-card'
import { AdjustmentsCard } from '@/components/orders/adjustments-card'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import { MovementCard, QuarterCard } from '@/components/orders/quarter-card'
import { Row, RowList } from '@/components/ui/kit'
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
          <p className="page-subtitle">Súbelos y se actualizan tus existencias, costos y puntos</p>
        </div>
        <div className="header-quick-links">
          <Link href="/dashboard/orders/import" className="quick-link is-primary" id="import-order-button">
            <FileUp size={16} />
            Subir pedido en PDF
          </Link>
          <Link href="/dashboard/orders/new" className="quick-link" id="new-order-button">
            <Plus size={16} />
            Nuevo pedido
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr]">
        {quartersFailed ? (
          <p className="text-[15px] text-[var(--text-secondary)]">No pudimos cargar tu trimestre. Intenta de nuevo en unos minutos.</p>
        ) : (
          <QuarterCard current={current} latest={quarters[0] ?? null} />
        )}

        {!orders?.length ? (
          <div className="empty-placeholder h-fit lg:col-start-2 lg:row-span-3 lg:row-start-1">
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
          <RowList className="h-fit lg:col-start-2 lg:row-span-3 lg:row-start-1" id="orders-list">
            {orders.map((order) => (
              <Row
                key={order.id}
                href={`/dashboard/orders/${order.id}`}
                title={`Pedido ${formatQuoteNumber(order.order_number)}`}
                detail={
                  <>
                    <span className="block">
                      {formatDate(order.order_date!)} · {formatUnits(Number(order.units))}
                    </span>
                    {Number(order.points) > 0 && <span className="block">{formatPoints(Number(order.points))} puntos</span>}
                  </>
                }
                amount={formatCurrency(Number(order.total_amount), business.currency)}
                note={<OrderStatusBadge status={order.status as OrderStatus} />}
              />
            ))}
          </RowList>
        )}

        {career && (
          <div className="flex min-w-0 flex-col gap-6">
            <MonthCard career={career} currency={business.currency} />
            <StatusCard career={career} linkToProfile />
          </div>
        )}

        {current && (
          <div className="flex min-w-0 flex-col gap-6">
            <MovementCard quarter={current} />
            <AdjustmentsCard adjustments={adjustments ?? []} today={today} />
          </div>
        )}
      </div>
    </div>
  )
}
