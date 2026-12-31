import type { Metadata } from 'next'
import { OrderImporter } from '@/components/orders/order-importer'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getImportOptions } from '@/lib/supabase/get-order'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Subir pedido — SeguimientoPro' }

export default async function ImportOrderPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const [options, { data: orders, error }, { data: totals }] = await Promise.all([
    getImportOptions(supabase, business.id),
    supabase.from('supplier_orders').select('id, order_number, order_date, company_order_number').eq('business_id', business.id),
    supabase.from('v_supplier_orders').select('id, total_amount').eq('business_id', business.id),
  ])
  const totalById = new Map(totals?.map((t) => [t.id, Number(t.total_amount)]))

  return (
    <QuoteShell
      title="Subir pedido en PDF"
      subtitle="Lee tu orden de Mary Kay y suma lo que llegó a tu inventario"
      back={{ href: '/dashboard/orders', label: 'Pedidos' }}
    >
      {!options || error ? (
        <p>No se pudieron leer tus productos. Recarga la página.</p>
      ) : (
        <OrderImporter
          newOrderId={crypto.randomUUID()}
          businessId={business.id}
          currency={business.currency}
          options={options}
          orders={orders.map((o) => ({
            id: o.id,
            number: o.order_number,
            date: o.order_date,
            companyNumber: o.company_order_number,
            total: totalById.get(o.id) ?? null,
          }))}
        />
      )}
    </QuoteShell>
  )
}
