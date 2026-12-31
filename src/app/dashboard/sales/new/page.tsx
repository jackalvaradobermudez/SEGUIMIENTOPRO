import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { CartNotice } from '@/components/catalog/cart-notice'
import { formatCartLines, matchCartLines, parseCartLines } from '@/lib/catalog-cart'
import { SaleForm } from '@/components/forms/sale-form'
import { todayISO } from '@/lib/time'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

export const metadata: Metadata = {
  title: 'Nueva venta — SeguimientoPro',
}

export default async function NewSalePage({ searchParams }: PageProps<'/dashboard/sales/new'>) {
  const { items, client_id: clientId } = await searchParams
  const lines = parseCartLines(items)
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { clients, products } = await getSaleFormOptions(supabase, business.id)
  const { found, missing } = matchCartLines(lines, products)

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/sales" label="Ventas" />
      <div className="page-header">
        <div>
          <h1 className="page-title">Nueva venta</h1>
          <p className="page-subtitle">Registra una venta de contado o a crédito</p>
        </div>
      </div>

      <div className="max-w-4xl">
        <CartNotice found={found.length} missing={missing} />
        <SaleForm
          clients={clients}
          products={products}
          initialClient={clients.find((client) => client.id === clientId)}
          currency={business.currency}
          today={todayISO(business.timezone)}
          businessId={business.id}
          cart={found.length > 0 ? formatCartLines(lines) : undefined}
          initialItems={found.map(({ product, quantity }) => ({
            product_id: product.id,
            description: product.name,
            quantity,
            unit_price: product.default_price,
          }))}
        />
      </div>
    </div>
  )
}
