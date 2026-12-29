'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { FREE_PLAN_LIMITS } from '@/lib/plan-limits'

const idsSchema = z.array(z.string().uuid()).min(1).max(100)
const ADD_ERROR = 'No se pudieron agregar los productos. Intenta de nuevo.'

/** Agrega varias fichas del catálogo a los productos del negocio. Las que ya tiene se saltan. */
export async function addCatalogProductsAction(input: string[]) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const ids = idsSchema.safeParse(input)
  if (!ids.success) return { error: 'Elige entre 1 y 100 productos.' }

  const [{ data: catalog, error: catalogError }, { data: owned, error: ownedError }] = await Promise.all([
    supabase.from('catalog_products').select('id, name, sku, category, default_price, image_url, points').in('id', ids.data),
    supabase.from('products').select('sku, catalog_product_id').eq('business_id', business.id).is('deleted_at', null),
  ])
  if (catalogError || ownedError) return { error: ADD_ERROR }

  const ownedIds = new Set(owned.map((p) => p.catalog_product_id))
  const ownedSkus = new Set(owned.map((p) => p.sku).filter(Boolean))
  const missing = catalog.filter((c) => !ownedIds.has(c.id) && !(c.sku && ownedSkus.has(c.sku)))
  if (missing.length === 0) return { error: 'Ya tienes estos productos en tu listado.' }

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

  const { error } = await supabase.from('products').insert(
    missing.map(({ id, name, sku, category, default_price, image_url, points }) => ({
      business_id: business.id,
      catalog_product_id: id,
      name,
      sku,
      category,
      default_price,
      image_url,
      points,
    })),
  )
  if (error) return { error: ADD_ERROR }

  revalidatePath('/dashboard/catalog')
  revalidatePath('/dashboard/products')
  return { added: missing.length }
}
