import type { Metadata } from 'next'
import { OrderActions } from '@/components/orders/order-actions'
import { OrderInvoice } from '@/components/orders/order-invoice'
import { OrderStatusBadge } from '@/components/orders/order-status-badge'
import { SummaryRow } from '@/components/quotes/quote-lines'
import { QuoteCard, QuoteShell } from '@/components/quotes/quote-shell'
import { formatPoints } from '@/lib/points'
import { formatQuoteNumber } from '@/lib/quotes'
import { getOrder } from '@/lib/supabase/get-order'
import { formatCurrency, formatDate } from '@/lib/utils'

export const metadata: Metadata = { title: 'Pedido — SeguimientoPro' }

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { business, order } = await getOrder(id)
  const money = (value: number) => formatCurrency(value, business.currency)

  return (
    <QuoteShell
      title={`Pedido ${formatQuoteNumber(order.number)}`}
      subtitle={
        <>
          {formatDate(order.date)}
          {order.receivedDate && order.receivedDate !== order.date && ` · Recibido el ${formatDate(order.receivedDate)}`}{' '}
          <OrderStatusBadge status={order.status} />
        </>
      }
      back={{ href: '/dashboard/orders', label: 'Pedidos' }}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <QuoteCard title="Productos">
            <ul className="flex flex-col gap-3">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-4">
                  <span className="min-w-0">
                    <span className="block font-medium break-words">{item.description}</span>
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      {item.quantity} × {money(item.unit_price)}
                      {item.unit_points != null && ` · ${formatPoints(item.quantity * item.unit_points)} puntos`}
                    </span>
                  </span>
                  <span className="font-medium tabular-nums">{money(item.quantity * item.unit_price)}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 border-t border-[var(--border)] pt-3">
              {order.discountPercent > 0 && (
                <SummaryRow
                  label={`Tu descuento (${formatPoints(order.discountPercent)} %)`}
                  value={`−${money(order.subtotal - order.total)}`}
                />
              )}
              <div className="flex justify-between text-base font-bold">
                <span>Total del pedido</span>
                <span className="tabular-nums">{money(order.total)}</span>
              </div>
            </div>
          </QuoteCard>
          {order.notes && (
            <QuoteCard title="Notas">
              <p className="whitespace-pre-line">{order.notes}</p>
            </QuoteCard>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <QuoteCard title={order.status === 'received' ? 'Lo que sumó' : 'Lo que sumará al recibirlo'} id="order-effect">
            <SummaryRow label="Unidades" value={formatPoints(order.units)} />
            <SummaryRow label="Puntos" value={formatPoints(order.points)} />
            {order.missingPointsItems > 0 && order.points > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                {order.missingPointsItems === 1
                  ? '1 producto no tiene puntos escritos.'
                  : `${order.missingPointsItems} productos no tienen puntos escritos.`}
              </p>
            )}
            <p className="text-xs text-[var(--text-secondary)]">
              Los puntos cuentan en el trimestre de la fecha del pedido.
            </p>
          </QuoteCard>
          <QuoteCard title="Factura">
            <OrderInvoice orderId={id} businessId={business.id} invoice={order.invoice} />
          </QuoteCard>
          <div className="flex flex-col gap-3">
            <OrderActions orderId={id} status={order.status} />
          </div>
        </div>
      </div>
    </QuoteShell>
  )
}
