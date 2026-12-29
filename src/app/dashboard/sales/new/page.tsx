import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { SaleForm } from '@/components/forms/sale-form'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Nueva venta — SeguimientoPro',
}

export default async function NewSalePage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: clients } = await supabase
    .from('clients')
    .select('id, name, phone, group_id')
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .order('name', { ascending: true })

  const { data: groups } = await supabase
    .from('client_groups')
    .select('id, discount_percent, credit_days, shipping_cost')
    .eq('business_id', business.id)
    .is('deleted_at', null)

  const groupById = new Map((groups ?? []).map((g) => [g.id, g]))

  const clientOptions = (clients ?? []).map((client) => {
    const group = client.group_id ? groupById.get(client.group_id) : undefined

    return {
      id: client.id,
      name: client.name,
      phone: client.phone,
      discount_percent: Number(group?.discount_percent) || 0,
      credit_days: Number(group?.credit_days) || 0,
      shipping_cost: Number(group?.shipping_cost) || 0,
    }
  })

  const { data: products } = await supabase
    .from('products')
    .select('id, name, default_price')
    .eq('business_id', business.id)
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('name', { ascending: true })

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Nueva venta</h1>
          <p className="page-subtitle">Registra una venta de contado o a crédito</p>
        </div>
      </div>

      <div className="max-w-2xl">
        <SaleForm clients={clientOptions} products={products ?? []} currency={business.currency} />
      </div>
    </div>
  )
}
