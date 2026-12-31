import { notFound } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ImportOption } from '@/lib/order-import'
import type { OrderStatus } from '@/lib/orders'
import { withPhoto } from '@/lib/product-photo'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import type { Database } from '@/types/database'

/** Pedido del negocio activo con sus productos y su factura, o 404. */
export async function getOrder(id: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const [{ data: row }, { data: items }] = await Promise.all([
    supabase.from('v_supplier_orders').select('*').eq('id', id).eq('business_id', business.id).maybeSingle(),
    supabase.from('supplier_order_items').select('*').eq('order_id', id).order('position', { ascending: true }),
  ])
  if (!row) notFound()

  const { data: invoice } = row.document_id
    ? await supabase
        .from('documents')
        .select('filename, storage_path')
        .eq('id', row.document_id)
        .is('deleted_at', null)
        .maybeSingle()
    : { data: null }

  // Las columnas de una vista siempre se tipan como opcionales; aquí solo pueden faltar las marcadas con null.
  const order = {
    id,
    number: row.order_number!,
    date: row.order_date!,
    status: row.status as OrderStatus,
    receivedDate: row.received_date,
    discountPercent: Number(row.discount_percent),
    notes: row.notes,
    units: Number(row.units),
    subtotal: Number(row.subtotal),
    total: Number(row.total_amount),
    points: Number(row.points),
    missingPointsItems: Number(row.missing_points_items),
    invoice,
    items: items ?? [],
  }
  return { business, supabase, order }
}

/** Productos que se pueden pedir, con su precio de catálogo y sus puntos. */
export async function getOrderProducts(supabase: SupabaseClient<Database>, businessId: string) {
  const { data } = await supabase
    .from('products')
    .select('id, name, sku, category, default_price, points, image_url, catalog_products(image_url)')
    .eq('business_id', businessId)
    .eq('is_active', true)
    .is('deleted_at', null)
    .order('name', { ascending: true })
  return (data ?? []).map(withPhoto)
}

export type OrderProduct = Awaited<ReturnType<typeof getOrderProducts>>[number]

/** Todo lo que puede venir en una orden: los productos del negocio y las fichas del catálogo que no tiene. */
export async function getImportOptions(supabase: SupabaseClient<Database>, businessId: string): Promise<ImportOption[] | null> {
  const [products, catalog] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, sku, category, default_price, points, track_stock, stock, is_active, catalog_product_id, image_url, catalog_products(image_url)')
      .eq('business_id', businessId)
      .is('deleted_at', null)
      .order('name'),
    supabase.from('catalog_products').select('id, name, sku, category, default_price, points, image_url').order('name'),
  ])
  if (products.error || catalog.error) return null

  const ownedIds = new Set(products.data.map((p) => p.catalog_product_id))
  const ownedSkus = new Set(products.data.map((p) => p.sku).filter(Boolean))
  return [
    ...products.data.map(withPhoto).map(
      (p): ImportOption => ({
        id: p.id,
        productId: p.id,
        catalogId: null,
        name: p.name,
        sku: p.sku,
        category: p.category,
        default_price: Number(p.default_price),
        points: p.points,
        image_url: p.image_url,
        track_stock: p.track_stock,
        stock: p.stock,
        isActive: p.is_active,
      }),
    ),
    ...catalog.data
      .filter((c) => !ownedIds.has(c.id) && !(c.sku && ownedSkus.has(c.sku)))
      .map(
        (c): ImportOption => ({
          id: c.id,
          productId: null,
          catalogId: c.id,
          name: c.name,
          sku: c.sku,
          category: c.category,
          default_price: Number(c.default_price),
          points: c.points,
          image_url: c.image_url,
          track_stock: false,
          stock: null,
          isActive: true,
        }),
      ),
  ]
}
