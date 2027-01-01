import type { SupabaseClient } from '@supabase/supabase-js'
import { lastPurchases } from '@/lib/sale-bag'
import { withPhoto } from '@/lib/product-photo'
import type { Database } from '@/types/database'

/** Clientes (con las condiciones de su grupo) y productos para los formularios de venta y cotización. */
export async function getSaleFormOptions(supabase: SupabaseClient<Database>, businessId: string) {
  const [{ data: clients }, { data: groups }, { data: products }, { data: activity }, { data: purchases }] = await Promise.all([
    supabase
      .from('clients')
      .select('id, name, phone, group_id')
      .eq('business_id', businessId)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('client_groups')
      .select('id, discount_percent, credit_days, shipping_cost')
      .eq('business_id', businessId)
      .is('deleted_at', null),
    supabase
      .from('products')
      .select('id, name, sku, category, default_price, track_stock, stock, image_url, catalog_products(image_url)')
      .eq('business_id', businessId)
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase.from('v_product_activity').select('product_id, sold_90').eq('business_id', businessId).gt('sold_90', 0),
    supabase
      .from('v_client_purchases')
      .select('client_id, product_id, sale_date')
      .eq('business_id', businessId)
      .order('sale_date', { ascending: false })
      .limit(1000),
  ])

  const groupById = new Map((groups ?? []).map((g) => [g.id, g]))

  return {
    clients: (clients ?? []).map((client) => {
      const group = client.group_id ? groupById.get(client.group_id) : undefined
      return {
        id: client.id,
        name: client.name,
        phone: client.phone,
        discount_percent: Number(group?.discount_percent) || 0,
        credit_days: Number(group?.credit_days) || 0,
        shipping_cost: Number(group?.shipping_cost) || 0,
      }
    }),
    products: (products ?? []).map(withPhoto),
    /** Unidades vendidas por producto en los últimos 90 días. */
    sold: Object.fromEntries((activity ?? []).map((row) => [row.product_id, Number(row.sold_90)])),
    lastPurchases: lastPurchases(purchases ?? []),
  }
}
