'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createSlug } from '@/lib/public-catalog'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { createClient } from '@/lib/supabase/server'
import { whatsAppDigits } from '@/lib/utils'

const schema = z.object({
  isActive: z.boolean(),
  whatsapp: z
    .string()
    .transform(whatsAppDigits)
    .refine((v) => v === '' || /^\d{7,15}$/.test(v), 'Revisa el número de WhatsApp'),
})

export async function saveCatalogLinkAction(input: { isActive: boolean; whatsapp: string }) {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  const business = await getActiveBusiness()
  const supabase = await createClient()
  const ERROR = 'No se pudo guardar. Intenta de nuevo.'

  const values = { is_active: parsed.data.isActive, whatsapp: parsed.data.whatsapp || null }
  // El enlace se crea una sola vez: las clientas ya lo tienen guardado, aunque cambie el nombre del negocio.
  const { data, error } = await supabase.from('public_catalogs').update(values).eq('business_id', business.id).select('slug')
  if (error) return { error: ERROR }
  if (data.length === 0) {
    const created = await supabase
      .from('public_catalogs')
      .insert({ business_id: business.id, slug: createSlug(business.name), ...values })
    if (created.error) return { error: ERROR }
  }
  revalidatePath('/dashboard/settings/catalog-link')
  return { success: true }
}
