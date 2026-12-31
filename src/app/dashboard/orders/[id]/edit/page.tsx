import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { OrderForm } from '@/components/orders/order-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { amountsByMonth } from '@/lib/monthly'
import { formatQuoteNumber } from '@/lib/quotes'
import { getCareer } from '@/lib/supabase/get-career'
import { getOrder, getOrderProducts } from '@/lib/supabase/get-order'
import { getQuarters } from '@/lib/supabase/get-quarter'
import { todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Editar pedido — SeguimientoPro' }

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { business, supabase, order } = await getOrder(id)
  if (order.status === 'received') redirect(`/dashboard/orders/${id}`)

  const today = todayISO(business.timezone)
  const [products, { quarters }, career] = await Promise.all([
    getOrderProducts(supabase, business.id),
    getQuarters(supabase, business.id, today),
    getCareer(supabase, business.id, today),
  ])

  return (
    <QuoteShell
      title={`Editar pedido ${formatQuoteNumber(order.number)}`}
      back={{ href: `/dashboard/orders/${id}`, label: `Pedido ${formatQuoteNumber(order.number)}`, confirmLeave: true }}
    >
      <OrderForm
        orderId={id}
        businessId={business.id}
        products={products}
        quarters={quarters}
        today={today}
        currency={business.currency}
        tiers={career?.tiers ?? []}
        otherOrders={amountsByMonth(career?.orders ?? [], id)}
        defaultValues={{
          order_date: order.date,
          discount_percent: order.discountPercent,
          notes: order.notes ?? '',
          items: order.items.map((item) => ({
            product_id: item.product_id ?? '',
            description: item.product_id ? item.description : '',
            quantity: item.quantity,
            unit_price: item.unit_price,
            unit_points: item.unit_points,
          })),
        }}
      />
    </QuoteShell>
  )
}
