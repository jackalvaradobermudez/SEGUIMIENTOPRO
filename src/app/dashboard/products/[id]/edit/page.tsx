import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { ProductForm } from '@/components/forms/product-form'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Editar producto — SeguimientoPro' }

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: product } = await supabase
    .from('products')
    .select('id, name, description, category, sku, default_price, cost_price, unit, track_stock, stock, stock_minimum')
    .eq('id', id)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!product) notFound()

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Editar producto</h1>
          <p className="page-subtitle">Actualiza la información de {product.name}</p>
        </div>
      </div>

      <div className="max-w-xl">
        <ProductForm
          productId={product.id}
          defaultValues={{
            name: product.name,
            description: product.description ?? '',
            category: product.category ?? '',
            sku: product.sku ?? '',
            default_price: product.default_price,
            cost_price: product.cost_price || undefined,
            unit: product.unit,
            track_stock: product.track_stock,
            stock: product.stock ?? 0,
            stock_minimum: product.stock_minimum ?? 0,
          }}
        />
      </div>
    </div>
  )
}
