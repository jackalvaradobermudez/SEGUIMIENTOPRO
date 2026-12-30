import type { Metadata } from 'next'
import Link from 'next/link'
import { OrderForm } from '@/components/orders/order-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { amountsByMonth } from '@/lib/monthly'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { getOrderProducts } from '@/lib/supabase/get-order'
import { getQuarters } from '@/lib/supabase/get-quarter'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Nuevo pedido — SeguimientoPro' }

export default async function NewOrderPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)

  const [products, { quarters }, career, { data: lastOrder }] = await Promise.all([
    getOrderProducts(supabase, business.id),
    getQuarters(supabase, business.id, today),
    getCareer(supabase, business.id, today),
    supabase
      .from('supplier_orders')
      .select('discount_percent')
      .eq('business_id', business.id)
      .order('order_number', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  return (
    <QuoteShell
      title="Nuevo pedido"
      subtitle="Lo que le compras a la compañía"
      back={{ href: '/dashboard/orders', label: 'Pedidos' }}
    >
      {products.length === 0 ? (
        <p className="text-sm">
          Primero agrega los productos que vas a pedir.{' '}
          <Link href="/dashboard/catalog" className="text-primary">Elegirlos del catálogo</Link>
          {' o '}
          <Link href="/dashboard/products/new" className="text-primary">crear un producto</Link>.
        </p>
      ) : (
        <OrderForm
          orderId={crypto.randomUUID()}
          products={products}
          quarters={quarters}
          today={today}
          currency={business.currency}
          tiers={career?.tiers ?? []}
          otherOrders={amountsByMonth(career?.orders ?? [])}
          defaultValues={{
            order_date: today,
            discount_percent: Number(lastOrder?.discount_percent ?? 0),
            notes: '',
            items: [{ product_id: '', description: '', quantity: 1, unit_price: 0, unit_points: null }],
          }}
        />
      )}
    </QuoteShell>
  )
}
