'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { FREE_PLAN_LIMITS } from '@/lib/plan-limits'

export async function addCatalogProductToMyProducts(catalogProductId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data: catalog } = await supabase
    .from('catalog_products')
    .select('id, name, sku, category, default_price, image_url')
    .eq('id', catalogProductId)
    .single()

  if (!catalog) {
    return { error: 'Producto no encontrado en el catálogo.' }
  }

  // Evitar duplicados por SKU (si tiene SKU).
  if (catalog.sku) {
    const { data: existing } = await supabase
      .from('products')
      .select('id')
      .eq('business_id', business.id)
      .eq('sku', catalog.sku)
      .is('deleted_at', null)
      .maybeSingle()

    if (existing) {
      return { error: 'Ya tienes este producto en tu listado.' }
    }
  }

  // Respetar el límite del plan Gratis.
  if (business.plan !== 'pro') {
    const { count } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', business.id)
      .is('deleted_at', null)

    if ((count ?? 0) >= FREE_PLAN_LIMITS.products) {
      return {
        error: `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.products} productos. Actualiza a PRO en Configuración → Plan.`,
      }
    }
  }

  const { error } = await supabase.from('products').insert({
    business_id: business.id,
    name: catalog.name,
    sku: catalog.sku ?? null,
    category: catalog.category ?? null,
    default_price: catalog.default_price,
    image_url: catalog.image_url ?? null,
    track_stock: false,
    stock: 0,
    stock_minimum: 0,
    unit: 'unidad',
    is_active: true,
    deleted_at: null,
  })

  if (error) {
    return { error: 'No se pudo agregar el producto. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/catalog')
  revalidatePath('/dashboard/products')
  return { success: true }
}
