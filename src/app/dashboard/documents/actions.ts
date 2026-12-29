'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { FREE_PLAN_LIMITS } from '@/lib/plan-limits'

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

  const items = parsed.data
  if (items.length === 0) {
    return { error: 'No hay productos para importar.' }
  }

  // Respetar el límite del plan Gratis.
  if (business.plan !== 'pro') {
    const { count } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('business_id', business.id)
      .is('deleted_at', null)

    const total = (count ?? 0) + items.length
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
      return { error: `No se pudieron importar los productos: ${error.message}` }
    }
    inserted += chunk.length
  }

  revalidatePath('/dashboard/products')
  return { success: true, count: inserted }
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
