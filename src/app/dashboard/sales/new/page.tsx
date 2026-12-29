import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getSaleFormOptions } from '@/lib/supabase/sale-form-options'
import { SaleForm } from '@/components/forms/sale-form'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Nueva venta — SeguimientoPro',
}

export default async function NewSalePage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { clients, products } = await getSaleFormOptions(supabase, business.id)

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Nueva venta</h1>
          <p className="page-subtitle">Registra una venta de contado o a crédito</p>
        </div>
      </div>

      <div className="max-w-2xl">
        <SaleForm clients={clients} products={products} currency={business.currency} />
      </div>
    </div>
  )
}
