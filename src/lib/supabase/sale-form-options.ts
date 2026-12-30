import type { SupabaseClient } from '@supabase/supabase-js'
import { withPhoto } from '@/lib/product-photo'
import type { Database } from '@/types/database'

/** Clientes (con las condiciones de su grupo) y productos para los formularios de venta y cotización. */
export async function getSaleFormOptions(supabase: SupabaseClient<Database>, businessId: string) {
  const [{ data: clients }, { data: groups }, { data: products }, { data: previousBalances }] = await Promise.all([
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
      .select('id, name, sku, category, default_price, image_url, catalog_products(image_url)')
      .eq('business_id', businessId)
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('v_client_previous_balance')
      .select('client_id, pending, note')
      .eq('business_id', businessId)
      .gt('pending', 0),
  ])

  const groupById = new Map((groups ?? []).map((g) => [g.id, g]))

  const previousByClient = new Map((previousBalances ?? []).map((b) => [b.client_id, b]))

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
        previous_balance: Number(previousByClient.get(client.id)?.pending) || 0,
        previous_balance_note: previousByClient.get(client.id)?.note ?? null,
      }
    }),
    products: (products ?? []).map(withPhoto),
  }
}
