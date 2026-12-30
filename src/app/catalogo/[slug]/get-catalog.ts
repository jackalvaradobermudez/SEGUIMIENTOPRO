import { cache } from 'react'
import type { PublicProduct } from '@/lib/public-catalog'
import { createAdminClient } from '@/lib/supabase/admin'

/** El catálogo activo de un enlace. Solo se devuelve lo que la página muestra: nunca costos ni puntos. */
export const getPublicCatalog = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{6,60}$/.test(slug)) return null
  const admin = createAdminClient()

  const { data: link, error } = await admin
    .from('public_catalogs')
    .select('business_id, whatsapp')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!link) return null

  const [business, rows] = await Promise.all([
    admin.from('businesses').select('name, description, currency').eq('id', link.business_id).is('deleted_at', null).maybeSingle(),
    admin
      .from('v_public_catalog_products')
      .select('id, name, sku, category, price, image_url, max_quantity')
      .eq('business_id', link.business_id)
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
  ])
  if (business.error ?? rows.error) throw new Error((business.error ?? rows.error)!.message)
  if (!business.data) return null

  // Las columnas de una vista siempre se tipan como opcionales; aquí solo faltan las marcadas con null.
  const products = rows.data!.map(
    (r): PublicProduct => ({
      id: r.id!,
      name: r.name!,
      sku: r.sku,
      category: r.category,
      price: Number(r.price),
      photo: r.image_url,
      maxQuantity: r.max_quantity!,
    }),
  )
  // Lo primero que ve la clienta: productos con foto. Los accesorios van al final.
  const rank = (p: PublicProduct) => (p.category === 'Accesorios' ? 2 : 0) + (p.photo ? 0 : 1)
  products.sort((a, b) => rank(a) - rank(b))
  return { business: business.data, whatsapp: link.whatsapp, products }
})
