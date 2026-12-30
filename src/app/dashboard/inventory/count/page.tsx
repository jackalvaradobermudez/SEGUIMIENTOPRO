import type { Metadata } from 'next'
import { StockCount } from '@/components/inventory/stock-count'
import { QuoteShell } from '@/components/quotes/quote-shell'
import { withPhoto } from '@/lib/product-photo'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Contar inventario — SeguimientoPro' }

export default async function StockCountPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const [{ data: products, error }, { data: barcodes }] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, sku, category, stock, image_url, catalog_product_id, catalog_products(image_url)')
      .eq('business_id', business.id)
      .eq('track_stock', true)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase.from('product_barcodes').select('code, product_id, catalog_product_id').eq('business_id', business.id),
  ])

  return (
    <QuoteShell
      title="Contar inventario"
      subtitle="Escanea cada unidad y compara con lo registrado"
      back={{ href: '/dashboard/inventory', label: 'Inventario' }}
    >
      {error ? (
        <p>No se pudieron leer tus productos. Recarga la página.</p>
      ) : (
        <StockCount
          businessId={business.id}
          barcodes={barcodes ?? []}
          products={products.map(withPhoto).map((p) => ({
            productId: p.id,
            catalogId: p.catalog_product_id,
            ids: [p.id, p.catalog_product_id],
            name: p.name,
            sku: p.sku,
            category: p.category,
            photo: p.image_url,
            stock: Number(p.stock ?? 0),
          }))}
        />
      )}
    </QuoteShell>
  )
}
