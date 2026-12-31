'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { productSchema } from '@/lib/validations/product'
import { checkProductLimit, planLimitMessage } from '@/lib/plan-limits'
import { ownPhotoPath, PHOTO_BUCKET } from '@/lib/product-photo'

function toNullable(value: string) {
  return value.trim() === '' ? null : value.trim()
}

function parseProductForm(formData: FormData) {
  return productSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description'),
    category: formData.get('category'),
    sku: formData.get('sku'),
    default_price: formData.get('default_price'),
    cost_price: formData.get('cost_price') || undefined,
    points: formData.get('points') || undefined,
    repurchase_days: formData.get('repurchase_days'),
    unit: formData.get('unit'),
    lot: formData.get('lot') || undefined,
    expiry_date: formData.get('expiry_date') || undefined,
    track_stock: formData.get('track_stock') === 'true',
    stock: formData.get('stock'),
    stock_minimum: formData.get('stock_minimum'),
  })
}

/** La foto que llega del formulario: undefined si no se tocó, null si se quitó. */
function parsePhoto(formData: FormData, businessId: string): { value: string | null | undefined } | { error: string } {
  const url = formData.get('image_url')
  if (url === null) return { value: undefined }
  if (url === '') return { value: null }
  if (typeof url !== 'string' || !ownPhotoPath(url, businessId)) return { error: 'Esa foto no es válida. Elígela de nuevo.' }
  return { value: url }
}

/** Cambia la foto de un producto y borra del almacenamiento la que tenía. */
async function savePhoto(businessId: string, productId: string, imageUrl: string | null) {
  const supabase = await createClient()
  const { data: current } = await supabase
    .from('products')
    .select('image_url')
    .eq('id', productId)
    .eq('business_id', businessId)
    .is('deleted_at', null)
    .maybeSingle()
  if (!current) return false

  const { error } = await supabase
    .from('products')
    .update({ image_url: imageUrl })
    .eq('id', productId)
    .eq('business_id', businessId)
  if (error) return false

  const previous = ownPhotoPath(current.image_url, businessId)
  if (previous && current.image_url !== imageUrl) await supabase.storage.from(PHOTO_BUCKET).remove([previous])
  return true
}

export async function setProductPhotoAction(
  productId: string,
  imageUrl: string,
): Promise<{ error: string } | { success: true }> {
  const business = await getActiveBusiness()
  if (!ownPhotoPath(imageUrl, business.id)) return { error: 'Esa foto no es válida. Elígela de nuevo.' }
  if (!(await savePhoto(business.id, productId, imageUrl))) {
    return { error: 'No se pudo guardar la foto. Intenta de nuevo.' }
  }
  revalidatePath('/dashboard/products')
  return { success: true }
}

export async function createProductAction(formData: FormData, options?: { skipRedirect?: boolean }) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const limitError = await checkProductLimit(supabase, business)
  if (limitError) return limitError

  const parsed = parseProductForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed
  const photo = parsePhoto(formData, business.id)
  if ('error' in photo) return photo

  const { data: product, error } = await supabase
    .from('products')
    .insert({
      business_id: business.id,
      name: data.name,
      description: toNullable(data.description ?? ''),
      category: toNullable(data.category ?? ''),
      sku: toNullable(data.sku ?? ''),
      default_price: data.default_price,
      cost_price: data.cost_price || null,
      points: data.points ?? null,
      repurchase_days: data.repurchase_days ?? null,
      unit: data.unit,
      lot: toNullable(data.lot ?? ''),
      expiry_date: toNullable(data.expiry_date ?? ''),
      track_stock: data.track_stock,
      stock: data.stock,
      stock_minimum: data.stock_minimum,
      is_active: true,
      deleted_at: null,
      image_url: photo.value ?? null,
    })
    .select('id')
    .single()

  if (error || !product) {
    return { error: planLimitMessage(error) ?? 'No se pudo crear el producto. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/products')

  if (options?.skipRedirect) {
    return { success: true, id: product.id }
  }

  redirect('/dashboard/products')
}

export async function updateProductAction(productId: string, formData: FormData) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = parseProductForm(formData)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  const { data } = parsed
  const photo = parsePhoto(formData, business.id)
  if ('error' in photo) return photo

  const { data: current } = await supabase
    .from('products')
    .select('cost_price, track_stock')
    .eq('id', productId)
    .eq('business_id', business.id)
    .maybeSingle()
  if (!current) return { error: 'Producto no encontrado.' }
  // Un costo escrito a mano deja de ser estimado.
  const costChanged = Number(current.cost_price ?? 0) !== Number(data.cost_price ?? 0)

  const { error } = await supabase
    .from('products')
    .update({
      ...(costChanged && { cost_is_estimated: false }),
      name: data.name,
      description: toNullable(data.description ?? ''),
      category: toNullable(data.category ?? ''),
      sku: toNullable(data.sku ?? ''),
      default_price: data.default_price,
      cost_price: data.cost_price || null,
      points: data.points ?? null,
      repurchase_days: data.repurchase_days ?? null,
      unit: data.unit,
      lot: toNullable(data.lot ?? ''),
      expiry_date: toNullable(data.expiry_date ?? ''),
      track_stock: data.track_stock,
      // Con control activo, las existencias solo cambian con ventas, pedidos y movimientos.
      ...(!current.track_stock && { stock: data.stock }),
      stock_minimum: data.stock_minimum,
    })
    .eq('id', productId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo actualizar el producto. Intenta de nuevo.' }
  }
  if (photo.value !== undefined && !(await savePhoto(business.id, productId, photo.value))) {
    return { error: 'Los datos se guardaron, pero la foto no. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/products')
  redirect('/dashboard/products')
}

export async function toggleProductActiveAction(productId: string, isActive: boolean) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('products')
    .update({ is_active: isActive })
    .eq('id', productId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo actualizar el estado del producto.' }
  }

  revalidatePath('/dashboard/products')
  return { success: true }
}

export async function deleteProductAction(productId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('products')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', productId)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo eliminar el producto. Intenta de nuevo.' }
  }

  revalidatePath('/dashboard/products')
  return { success: true }
}

/** Calcula el costo con el descuento, solo donde no hay un costo real. */
export async function estimateCostsAction(percent: number): Promise<{ error: string } | { count: number }> {
  const business = await getActiveBusiness()
  if (!z.number().min(1).max(90).safeParse(percent).success) return { error: 'Escribe un descuento entre 1 y 90 %.' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('estimate_product_costs', {
    p_business_id: business.id,
    p_discount_percent: percent,
  })
  if (error) return { error: 'No se pudieron calcular los costos. No cambió nada; intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { count: data }
}

const pointsSchema = z
  .array(z.object({ id: z.string().uuid(), points: z.number().min(0).max(100000) }))
  .min(1, 'Escribe los puntos de al menos un producto.')
  .max(100, 'Guarda hasta 100 productos a la vez.')

/** Completa los puntos de los productos que no los tienen. */
export async function savePointsAction(input: unknown): Promise<{ error: string } | { success: true }> {
  const business = await getActiveBusiness()
  const parsed = pointsSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }

  const supabase = await createClient()
  const results = await Promise.all(
    parsed.data.map(({ id, points }) =>
      supabase.from('products').update({ points }).eq('id', id).eq('business_id', business.id).is('points', null),
    ),
  )

  revalidatePath('/dashboard', 'layout')
  if (results.some((r) => r.error)) return { error: 'No se guardaron todos los puntos. Revisa los que siguen en la lista.' }
  return { success: true }
}

/** Acepta los precios nuevos de la lista o deja los que tenía. */
export async function resolveCatalogChangesAction(
  productIds: string[],
  accept: boolean,
): Promise<{ error: string } | { count: number }> {
  const business = await getActiveBusiness()
  if (!z.array(z.string().uuid()).min(1).max(3000).safeParse(productIds).success) {
    return { error: 'Elige al menos un producto.' }
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('resolve_catalog_changes', {
    p_business_id: business.id,
    p_product_ids: productIds,
    p_accept: accept,
  })
  if (error) return { error: 'No se pudieron guardar los precios. No cambió nada; intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { count: data }
}
