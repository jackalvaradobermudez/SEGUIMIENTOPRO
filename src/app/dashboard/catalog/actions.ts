'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { MAX_LINES } from '@/lib/catalog-cart'
import { FREE_PLAN_LIMITS, planLimitMessage } from '@/lib/plan-limits'

const idsSchema = z.array(z.string().uuid()).min(1).max(MAX_LINES)
const ADD_ERROR = 'No se pudieron agregar los productos. Intenta de nuevo.'

/**
 * Agrega varias fichas del catálogo a los productos del negocio. Las que ya tiene se saltan.
 * `productIds` dice qué producto le corresponde a cada ficha.
 */
export async function addCatalogProductsAction(input: string[]) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const ids = idsSchema.safeParse(input)
  if (!ids.success) return { error: `Elige entre 1 y ${MAX_LINES} productos.` }

  const [{ data: catalog, error: catalogError }, { data: owned, error: ownedError }] = await Promise.all([
    supabase.from('catalog_products').select('id, name, sku, category, default_price, points').in('id', ids.data),
    supabase.from('products').select('id, sku, catalog_product_id').eq('business_id', business.id).is('deleted_at', null),
  ])
  if (catalogError || ownedError) return { error: ADD_ERROR }

  const idByCatalog = new Map(owned.filter((p) => p.catalog_product_id).map((p) => [p.catalog_product_id, p.id]))
  const idBySku = new Map(owned.filter((p) => p.sku).map((p) => [p.sku, p.id]))
  const productIds: Record<string, string> = {}
  for (const c of catalog) {
    const productId = idByCatalog.get(c.id) ?? (c.sku ? idBySku.get(c.sku) : undefined)
    if (productId) productIds[c.id] = productId
  }
  const missing = catalog.filter((c) => !productIds[c.id])
  if (missing.length === 0) return { added: 0, productIds }

  if (business.plan !== 'pro') {
    const room = Math.max(FREE_PLAN_LIMITS.products - owned.length, 0)
    if (missing.length > room) {
      return {
        error: `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.products} productos y ${
          room === 0 ? 'ya los usaste' : `te ${room === 1 ? 'queda 1 cupo' : `quedan ${room} cupos`}`
        }. Actualiza a PRO en Configuración → Plan.`,
      }
    }
  }

  const { data: created, error } = await supabase
    .from('products')
    .insert(
      missing.map(({ id, name, sku, category, default_price, points }) => ({
        business_id: business.id,
        catalog_product_id: id,
        name,
        sku,
        category,
        default_price,
        points,
      })),
    )
    .select('id, catalog_product_id')
  if (error) return { error: planLimitMessage(error) ?? ADD_ERROR }

  revalidatePath('/dashboard/catalog', 'layout')
  revalidatePath('/dashboard/products')
  for (const p of created) if (p.catalog_product_id) productIds[p.catalog_product_id] = p.id
  return { added: created.length, productIds }
}
