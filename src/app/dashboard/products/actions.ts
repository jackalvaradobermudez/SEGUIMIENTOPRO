'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { productSchema } from '@/lib/validations/product'
import { checkProductLimit } from '@/lib/plan-limits'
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
    return { error: 'No se pudo crear el producto. Intenta de nuevo.' }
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

  const { error } = await supabase
    .from('products')
    .update({
      name: data.name,
      description: toNullable(data.description ?? ''),
      category: toNullable(data.category ?? ''),
      sku: toNullable(data.sku ?? ''),
      default_price: data.default_price,
      cost_price: data.cost_price || null,
      points: data.points ?? null,
      unit: data.unit,
      lot: toNullable(data.lot ?? ''),
      expiry_date: toNullable(data.expiry_date ?? ''),
      track_stock: data.track_stock,
      stock: data.stock,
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
