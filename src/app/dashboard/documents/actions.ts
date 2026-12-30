'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { splitProducts } from '@/lib/import-duplicates'
import { FREE_PLAN_LIMITS, planLimitMessage } from '@/lib/plan-limits'
import { fetchAll } from '@/lib/supabase/fetch-all'

const importProductSchema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  sku: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  price: z.coerce.number().min(0).default(0),
  stock: z.coerce.number().min(0).nullable().optional(),
  lot: z.string().nullable().optional(),
  expiryDate: z.string().nullable().optional(),
})

export type ImportProductInput = z.infer<typeof importProductSchema>

export async function importProductsAction(products: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = z.array(importProductSchema).safeParse(products)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  }

  if (parsed.data.length === 0) {
    return { error: 'No hay productos para importar.' }
  }

  const existing = await fetchAll((from, to) =>
    supabase
      .from('products')
      .select('name, sku, lot')
      .eq('business_id', business.id)
      .is('deleted_at', null)
      .order('id')
      .range(from, to),
  )
  if (!existing) return { error: 'No se pudieron leer tus productos. No se importó nada; intenta de nuevo.' }
  const { fresh: items, repeated } = splitProducts(parsed.data, existing)

  // Respetar el límite del plan Gratis.
  if (business.plan !== 'pro' && items.length > 0) {
    const total = existing.length + items.length
    if (total > FREE_PLAN_LIMITS.products) {
      return {
        error: `El plan Gratis permite hasta ${FREE_PLAN_LIMITS.products} productos. Importarías ${items.length} (quedarías con ${total}). Actualiza a PRO en Configuración → Plan.`,
      }
    }
  }

  // Insertar en lotes de 500 (límite de Supabase por operación).
  const rows = items.map((p) => ({
    business_id: business.id,
    name: p.name,
    sku: p.sku || null,
    category: p.category || null,
    default_price: p.price,
    track_stock: p.stock != null,
    stock: p.stock ?? 0,
    stock_minimum: 0,
    unit: 'unidad',
    lot: p.lot || null,
    expiry_date: p.expiryDate || null,
    is_active: true,
    deleted_at: null,
  }))

  let inserted = 0
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500)
    const { error } = await supabase.from('products').insert(chunk)
    if (error) {
      return { error: planLimitMessage(error) ?? 'No se pudieron importar los productos. Intenta de nuevo: los que ya entraron no se repiten.' }
    }
    inserted += chunk.length
  }

  revalidatePath('/dashboard/products')
  revalidatePath('/dashboard/inventory', 'layout')
  return { success: true, count: inserted, repeated: repeated.map((p) => p.name) }
}

export async function saveDocumentAction(input: {
  filename: string
  storagePath: string
  fileType: 'invoice' | 'inventory'
}) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase.from('documents').insert({
    business_id: business.id,
    filename: input.filename,
    storage_path: input.storagePath,
    file_type: input.fileType,
    deleted_at: null,
  }).select('id').single()

  if (error) {
    return { error: 'No se pudo guardar el documento.' }
  }

  revalidatePath('/dashboard/documents')
  return { success: true, id: data.id }
}

export async function deleteDocumentAction(id: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('documents')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('business_id', business.id)

  if (error) {
    return { error: 'No se pudo eliminar el documento.' }
  }

  revalidatePath('/dashboard/documents')
  return { success: true }
}
