import { CartBar } from '@/components/catalog/cart-bar'
import { CatalogProvider } from '@/components/catalog/catalog-provider'
import { buildCatalogItems } from '@/lib/catalog'
import { amountsByMonth } from '@/lib/monthly'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getCareer } from '@/lib/supabase/get-career'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'

/** Los productos, los filtros y la selección se comparten entre el catálogo y el detalle. */
export default async function CatalogLayout({ children }: { children: React.ReactNode }) {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const today = todayISO(business.timezone)

  const [{ data: catalog }, { data: products }, { data: barcodes }, career] = await Promise.all([
    supabase
      .from('catalog_products')
      .select('id, name, sku, category, default_price, image_url, points, is_current')
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('products')
      .select('id, catalog_product_id, name, sku, category, default_price, cost_price, cost_is_estimated, points, image_url, track_stock, stock, is_active, lot, expiry_date')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase.from('product_barcodes').select('code, product_id, catalog_product_id').eq('business_id', business.id),
    getCareer(supabase, business.id, today),
  ])

  return (
    <CatalogProvider
      items={buildCatalogItems(catalog ?? [], products ?? [])}
      businessId={business.id}
      currency={business.currency}
      tiers={career?.tiers ?? []}
      orderedThisMonth={amountsByMonth(career?.orders ?? [])[today.slice(0, 7)] ?? 0}
      barcodes={barcodes ?? []}
    >
      {children}
      <CartBar />
    </CatalogProvider>
  )
}
