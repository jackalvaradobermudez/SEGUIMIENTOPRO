import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { CartNotice } from '@/components/catalog/cart-notice'
import { matchCartLines, parseCartLines } from '@/lib/catalog-cart'
import { SaleForm } from '@/components/forms/sale-form'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Nueva venta — SeguimientoPro',
}

export default async function NewSalePage({ searchParams }: PageProps<'/dashboard/sales/new'>) {
  const params = await searchParams
  const lines = parseCartLines(params.items)
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { clients, products } = await getSaleFormOptions(supabase, business.id)
  const initialClient = clients.find((c) => c.id === params.client_id)
  const onlyPreviousBalance = params.solo_saldo === '1' && (initialClient?.previous_balance ?? 0) > 0
  const { found, missing } = matchCartLines(lines, products)

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{onlyPreviousBalance ? 'Cobrar saldo anterior' : 'Nueva venta'}</h1>
          <p className="page-subtitle">
            {onlyPreviousBalance
              ? 'Ponle fecha o divídelo en cuotas, sin agregar productos'
              : 'Registra una venta de contado o a crédito'}
          </p>
        </div>
      </div>

      <div className="max-w-2xl">
        <CartNotice found={found.length} missing={missing} />
        <SaleForm
          clients={clients}
          products={products}
          currency={business.currency}
          initialClient={initialClient}
          onlyPreviousBalance={onlyPreviousBalance}
          cartBusinessId={found.length > 0 ? business.id : undefined}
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
