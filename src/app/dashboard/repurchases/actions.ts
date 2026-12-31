'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { isCollectionTime, shiftISO } from '@/lib/reminders/collection-days'
import { loadRepurchases } from '@/lib/repurchase/load'
import { SNOOZE_DAYS } from '@/lib/repurchase/plan'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { currentHour, todayISO } from '@/lib/time'

const inputSchema = z.object({ clientId: z.uuid(), keys: z.array(z.string().min(1).max(200)).min(1).max(100) })

async function saveFollowup(action: 'snoozed' | 'dismissed', clientId: string, keys: string[]) {
  if (!inputSchema.safeParse({ clientId, keys }).success) return { error: 'Datos inválidos' }
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase.from('repurchase_followups').insert({
    business_id: business.id,
    client_id: clientId,
    action,
    keys,
    hidden_until: action === 'snoozed' ? shiftISO(todayISO(business.timezone), SNOOZE_DAYS) : null,
  })
  if (error) return { error: 'No se pudo guardar. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

export async function snoozeRepurchaseAction(clientId: string, keys: string[]) {
  return saveFollowup('snoozed', clientId, keys)
}

export async function dismissRepurchaseAction(clientId: string, keys: string[]) {
  return saveFollowup('dismissed', clientId, keys)
}

/** Vuelve a comprobar todo antes de registrar: la pantalla pudo quedarse abierta. */
export async function sendRepurchaseAction(clientId: string, keys: string[]) {
  if (!inputSchema.safeParse({ clientId, keys }).success) return { error: 'Datos inválidos' }
  const business = await getActiveBusiness()
  const supabase = await createClient()

  if (!isCollectionTime(todayISO(business.timezone), currentHour(business.timezone))) {
    return { error: 'No lo envíes: a esta hora no se permiten mensajes comerciales.' }
  }

  try {
    const { due } = await loadRepurchases(supabase, business, { clientId })
    revalidatePath('/dashboard', 'layout')

    const [current] = due
    if (!current || current.items.map((i) => i.key).join() !== keys.join()) {
      return { error: 'No lo envíes: la lista de este cliente cambió. Revísala.' }
    }
    if (!current.consent) return { error: 'No lo envíes: el cliente no tiene autorizados estos avisos.' }
    if (current.block) return { error: 'No lo envíes: a este cliente no se le puede escribir hoy.' }

    const { error } = await supabase
      .from('repurchase_followups')
      .insert({ business_id: business.id, client_id: clientId, action: 'sent', keys })
    if (error) throw new Error(error.message)
    return { success: true }
  } catch (error) {
    console.error('[repurchases]', error instanceof Error ? error.message : error)
    return { error: 'No se pudo registrar el envío. Intenta de nuevo.' }
  }
}

export async function undoRepurchaseAction(id: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('repurchase_followups')
    .delete()
    .eq('id', id)
    .eq('business_id', business.id)
    .select('id')
  if (error || data.length === 0) return { error: 'No se pudo deshacer. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}
