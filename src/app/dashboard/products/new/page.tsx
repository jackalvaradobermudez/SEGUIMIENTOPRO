import { ProductForm } from '@/components/forms/product-form'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { usesPoints } from '@/lib/supabase/get-quarter'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

export const metadata: Metadata = {
  title: 'Nuevo producto — SeguimientoPro',
}

export default async function NewProductPage() {
  const business = await getActiveBusiness()
  const showPoints = await usesPoints(await createClient(), business.id)

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/products" label="Precios y costos" confirmLeave />
      <div className="page-header">
        <div>
          <h1 className="page-title">Nuevo producto</h1>
          <p className="page-subtitle">Completa los datos del producto</p>
        </div>
      </div>

      <div className="max-w-xl">
        <ProductForm businessId={business.id} showPoints={showPoints} />
      </div>
    </div>
  )
}
