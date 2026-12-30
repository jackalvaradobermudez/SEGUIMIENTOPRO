'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { normalizeCode, type BarcodeLink } from '@/lib/barcodes'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({
  code: z.string().refine((v) => normalizeCode(v) === v),
  product_id: z.uuid().nullable(),
  catalog_product_id: z.uuid().nullable(),
})

/** Guarda de qué producto es un código. Enlazarlo de nuevo lo corrige. */
export async function linkBarcodeAction(input: BarcodeLink): Promise<{ error?: string }> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { error: 'Ese código no se puede guardar.' }
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('product_barcodes')
    .upsert({ business_id: business.id, ...parsed.data }, { onConflict: 'business_id,code' })
  if (error) return { error: 'No se pudo guardar el código. Intenta de nuevo.' }

  revalidatePath('/dashboard/catalog', 'layout')
  revalidatePath('/dashboard/inventory/count')
  return {}
}
