import type { Metadata } from 'next'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { getInventory, getStockHistory } from '@/lib/supabase/get-inventory'
import { createClient } from '@/lib/supabase/server'
import { todayISO } from '@/lib/time'
import InventoryClient from './inventory-client'

export const metadata: Metadata = { title: 'Inventario — SeguimientoPro' }

export default async function InventoryPage() {
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const [items, history, { data: barcodes }] = await Promise.all([
    getInventory(supabase, business.id),
    getStockHistory(supabase, business.id, 60),
    supabase.from('product_barcodes').select('code, product_id, catalog_product_id').eq('business_id', business.id),
  ])

  if (!items || !history) {
    return (
      <div className="dashboard-page">
        <h1 className="page-title">Inventario</h1>
        <p className="mt-4">No se pudo leer tu inventario. Recarga la página.</p>
      </div>
    )
  }
  return (
    <InventoryClient
      items={items}
      history={history}
      barcodes={barcodes ?? []}
      currency={business.currency}
      today={todayISO(business.timezone)}
    />
  )
}
