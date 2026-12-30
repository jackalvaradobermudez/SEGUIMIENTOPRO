import type { InventoryItem } from '@/lib/inventory'
import { withPhoto } from '@/lib/product-photo'
import { daysBetween } from '@/lib/utils'
import type { createClient } from './server'

type Client = Awaited<ReturnType<typeof createClient>>

export type StockEvent = {
  id: string
  productId: string
  day: string
  source: 'movimiento' | 'venta' | 'pedido'
  reason: string
  change: number
  notes: string | null
  documentId: string | null
  documentNumber: number | null
}

/** Los productos que controlan existencias, con su ritmo de venta y lo que viene en camino. */
export async function getInventory(supabase: Client, businessId: string, productId?: string) {
  let products = supabase
    .from('products')
    .select('id, name, sku, category, default_price, cost_price, stock, stock_minimum, expiry_date, created_at, catalog_product_id, image_url, catalog_products(image_url)')
    .eq('business_id', businessId)
    .eq('track_stock', true)
    .is('deleted_at', null)
    .order('name', { ascending: true })
  let activity = supabase.from('v_product_activity').select('product_id, sold_30, sold_90, last_sale_date, incoming').eq('business_id', businessId)
  if (productId) {
    products = products.eq('id', productId)
    activity = activity.eq('product_id', productId)
  }
  const [{ data: rows, error }, { data: active, error: activityError }] = await Promise.all([products, activity])
  if (error || activityError) return null

  const byProduct = new Map(active.map((a) => [a.product_id, a]))
  return rows.map(withPhoto).map((p) => {
    const sales = byProduct.get(p.id)
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      category: p.category,
      photo: p.image_url,
      stock: Number(p.stock ?? 0),
      minimum: Number(p.stock_minimum ?? 0),
      price: Number(p.default_price),
      cost: Number(p.cost_price) || null,
      soldLast90: Number(sales?.sold_90 ?? 0),
      incoming: Number(sales?.incoming ?? 0),
      expiry: p.expiry_date,
      ageDays: daysBetween(p.created_at, new Date()),
      soldLast30: Number(sales?.sold_30 ?? 0),
      lastSale: sales?.last_sale_date ?? null,
      catalogId: p.catalog_product_id,
    } satisfies InventoryItem & Record<string, unknown>
  })
}

/** Lo último que movió existencias: movimientos, ventas y pedidos recibidos. */
export async function getStockHistory(supabase: Client, businessId: string, limit: number, productId?: string): Promise<StockEvent[] | null> {
  let query = supabase
    .from('v_stock_history')
    .select('id, product_id, day, source, reason, change, notes, document_id, document_number')
    .eq('business_id', businessId)
    .order('happened_at', { ascending: false })
    .limit(limit)
  if (productId) query = query.eq('product_id', productId)
  const { data, error } = await query
  if (error) return null
  return data.map((e) => ({
    id: e.id!,
    productId: e.product_id!,
    day: e.day!,
    source: e.source as StockEvent['source'],
    reason: e.reason!,
    change: Number(e.change),
    notes: e.notes,
    documentId: e.document_id,
    documentNumber: e.document_number,
  }))
}
