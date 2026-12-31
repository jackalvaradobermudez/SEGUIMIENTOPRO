import type { Metadata } from 'next'
import Link from 'next/link'
import { CartNotice } from '@/components/catalog/cart-notice'
import { OrderForm } from '@/components/orders/order-form'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { formatCartLines, matchCartLines, parseCartLines } from '@/lib/catalog-cart'
import { amountsByMonth } from '@/lib/monthly'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { getOrderProducts } from '@/lib/supabase/get-order'
import { getQuarters } from '@/lib/supabase/get-quarter'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'

export const metadata: Metadata = { title: 'Nuevo pedido — SeguimientoPro' }

export default async function NewOrderPage({ searchParams }: PageProps<'/dashboard/orders/new'>) {
  const lines = parseCartLines((await searchParams).items)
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

  const { found, missing } = matchCartLines(lines, products)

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
        <>
          <CartNotice found={found.length} missing={missing} />
          <OrderForm
            orderId={crypto.randomUUID()}
            isNew
            businessId={business.id}
            cart={found.length > 0 ? formatCartLines(lines) : undefined}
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
              items:
                found.length > 0
                  ? found.map(({ product, quantity }) => ({
                      product_id: product.id,
                      description: product.name,
                      quantity,
                      unit_price: product.default_price,
                      unit_points: product.points,
                    }))
                  : [{ product_id: '', description: '', quantity: 1, unit_price: 0, unit_points: null }],
            }}
          />
        </>
      )}
    </QuoteShell>
  )
}
