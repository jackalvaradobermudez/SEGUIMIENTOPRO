import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { ProductForm } from '@/components/forms/product-form'
import { usesPoints } from '@/lib/supabase/get-quarter'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

export const metadata: Metadata = { title: 'Editar producto — SeguimientoPro' }

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const showPoints = await usesPoints(supabase, business.id)
  const { data: product } = await supabase
    .from('products')
    .select('id, name, description, category, sku, default_price, cost_price, cost_is_estimated, points, repurchase_days, unit, lot, expiry_date, track_stock, stock, stock_minimum, image_url, catalog_products(image_url)')
    .eq('id', id)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .single()

  if (!product) notFound()

  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/products" label="Precios y costos" confirmLeave />
      <div className="page-header">
        <div>
          <h1 className="page-title">Editar producto</h1>
          <p className="page-subtitle">Actualiza la información de {product.name}</p>
        </div>
      </div>

      <div className="max-w-xl">
        <ProductForm
          businessId={business.id}
          productId={product.id}
          ownPhoto={product.image_url}
          catalogPhoto={product.catalog_products?.image_url ?? null}
          costIsEstimated={product.cost_is_estimated && !!product.cost_price}
          showPoints={product.points != null || showPoints}
          defaultValues={{
            name: product.name,
            description: product.description ?? '',
            category: product.category ?? '',
            sku: product.sku ?? '',
            default_price: product.default_price,
            cost_price: product.cost_price || undefined,
            points: product.points ?? undefined,
            repurchase_days: product.repurchase_days ?? undefined,
            unit: product.unit,
            lot: product.lot ?? '',
            expiry_date: product.expiry_date ?? '',
            track_stock: product.track_stock,
            stock: Math.max(product.stock ?? 0, 0),
            stock_minimum: product.stock_minimum ?? 0,
          }}
        />
      </div>
    </div>
  )
}
