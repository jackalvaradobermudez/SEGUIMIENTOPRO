import Link from 'next/link'
import { PackagePlus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { ProductsTable } from '@/components/tables/products-table'
import { LowStockAlert } from '@/components/dashboard/low-stock-alert'
import { canEstimateCost } from '@/lib/profit'
import { usesPoints } from '@/lib/supabase/get-quarter'
import { withPhoto } from '@/lib/product-photo'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Precios y costos — SeguimientoPro',
}

export default async function ProductsPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const [{ data: products }, { data: lowStock }, { count: newPrices }, showPoints] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, sku, category, default_price, cost_price, cost_is_estimated, points, stock, stock_minimum, track_stock, is_active, lot, expiry_date, image_url, catalog_products(image_url, is_current)')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('v_low_stock_products')
      .select('id, name, stock, stock_minimum, units_needed')
      .eq('business_id', business.id)
      // Con el mínimo en 0 nadie pidió que se le avise.
      .gt('stock_minimum', 0)
      .order('units_needed', { ascending: false }),
    supabase.from('v_catalog_changes').select('product_id', { count: 'exact', head: true }).eq('business_id', business.id),
    usesPoints(supabase, business.id),
  ])

  // stock y stock_minimum son nullable en DB; ProductRow los espera como number
  const productRows = (products ?? []).map((p) => ({
    ...withPhoto(p),
    is_discontinued: p.catalog_products?.is_current === false,
    stock: p.stock ?? 0,
    stock_minimum: p.stock_minimum ?? 0,
  }))

  const lowStockItems = (lowStock ?? []).map((p) => ({
    id: p.id ?? '',
    name: p.name ?? '—',
    stock: Number(p.stock ?? 0),
    stock_minimum: Number(p.stock_minimum ?? 0),
    units_needed: Number(p.units_needed ?? 0),
  }))

  const withoutCost = productRows.filter(canEstimateCost).length
  const withoutPoints = productRows.filter((p) => p.points == null).length
  const count = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`
  const missingData = [
    withoutCost > 0 && `${count(withoutCost)} sin costo: tu ganancia sale incompleta.`,
    withoutPoints > 0 && `${count(withoutPoints)} sin puntos: tu meta sale incompleta.`,
  ].filter((text) => text !== false)

  return (
    <div className="dashboard-page animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Precios y costos</h1>
          <p className="page-subtitle">Toca un producto para cambiar su foto, precio o costo</p>
        </div>

        <div className="header-quick-links">
          <Link href="/dashboard/products/new" id="new-product-button" className="quick-link is-primary">
            <PackagePlus size={18} />
            Nuevo producto
          </Link>
        </div>
      </div>

      {!!newPrices && (
        <Notice href="/dashboard/products/prices" id="new-prices-notice" action="Revisar precios">
          {newPrices === 1 ? '1 producto cambió' : `${newPrices} productos cambiaron`} en la lista de la compañía. Tus precios siguen
          iguales hasta que los aceptes.
        </Notice>
      )}
      {showPoints && missingData.length > 0 && (
        <Notice href="/dashboard/products/complete" id="missing-data-notice" action="Completar datos">
          {missingData.join(' ')}
        </Notice>
      )}

      <LowStockAlert count={lowStockItems.length} products={lowStockItems} />

      <ProductsTable products={productRows} businessId={business.id} currency={business.currency} />
    </div>
  )
}

function Notice({ href, id, action, children }: { href: string; id: string; action: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[var(--warning-soft)] p-4 text-[15px] sm:px-5">
      <p className="min-w-0 flex-1 basis-60">{children}</p>
      <Link href={href} id={id} className="quick-link">
        {action}
      </Link>
    </div>
  )
}
