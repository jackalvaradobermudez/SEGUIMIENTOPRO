'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { previousBalanceSchema } from '@/lib/validations/previous-balance'

/** Registra o corrige lo que el cliente debía antes de usar el sistema. En 0 lo quita. */
export async function setPreviousBalanceAction(clientId: string, input: unknown) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const parsed = previousBalanceSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }
  const amount = Math.round(parsed.data.amount * 100) / 100

  const { data: client } = await supabase
    .from('clients')
    .select('id')
    .eq('id', clientId)
    .eq('business_id', business.id)
    .is('deleted_at', null)
    .maybeSingle()
  if (!client) return { error: 'No se encontró el cliente.' }

  const { error } = await supabase.rpc('set_client_previous_balance', {
    p_client_id: client.id,
    p_pending: amount,
    p_note: parsed.data.note.trim() || undefined,
  })
  if (error) return { error: 'No se pudo guardar el saldo anterior. Intenta de nuevo.' }

  revalidatePath(`/dashboard/clients/${client.id}`)
  revalidatePath('/dashboard/clients')
  revalidatePath('/dashboard/collections')
  return { success: true, amount }
}
