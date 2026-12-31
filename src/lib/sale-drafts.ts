import { createClient } from '@/lib/supabase/client'
import type { Draft } from '@/lib/form-draft'
import type { Json } from '@/types/database'

/** Borradores de ventas en la cuenta. Desde el navegador: guardar no debe recargar la pantalla. */

export async function writeSaleDraft(businessId: string, draft: Draft) {
  const { error } = await createClient()
    .from('sale_drafts')
    .upsert({ id: draft.id, business_id: businessId, data: draft as unknown as Json })
  return !error
}

export async function removeSaleDraft(id: string) {
  const { error } = await createClient().from('sale_drafts').delete().eq('id', id)
  return !error
}
