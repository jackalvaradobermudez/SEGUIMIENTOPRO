'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getActiveBusiness } from '@/lib/supabase/get-business'
import { isCollectionTime } from '@/lib/reminders/collection-days'
import { loadDueReminders, logReminder } from '@/lib/reminders/load'
import { currentHour, todayISO } from '@/lib/time'

/** Vuelve a comprobar todo antes de registrar: la pantalla pudo quedarse abierta mientras el cliente pagaba. */
export async function sendReminderAction(clientId: string, keys: string[]) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  if (!isCollectionTime(todayISO(business.timezone), currentHour(business.timezone))) {
    return { error: 'No lo envíes: a esta hora no se permite cobrar.' }
  }

  try {
    const [reminder] = await loadDueReminders(supabase, business, 'whatsapp', { clientId })
    revalidatePath('/dashboard', 'layout')

    if (!reminder || reminder.items.map((i) => i.key).join() !== keys.join()) {
      return { error: 'No lo envíes: los cobros de este cliente cambiaron. Revisa la lista.' }
    }
    if (!reminder.consent) return { error: 'No lo envíes: el cliente no tiene autorizado WhatsApp.' }
    if (reminder.block) return { error: 'No lo envíes: a este cliente no se le puede escribir hoy.' }

    const id = await logReminder(supabase, business.id, 'whatsapp', reminder, 'Recordatorio desde Cobros de hoy')
    return id ? { success: true } : { error: 'Este recordatorio ya estaba registrado.' }
  } catch (error) {
    console.error('[reminders]', error instanceof Error ? error.message : error)
    return { error: 'No se pudo registrar el envío. Intenta de nuevo.' }
  }
}

export async function undoReminderAction(reminderId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('contact_reminders')
    .delete()
    .eq('id', reminderId)
    .eq('business_id', business.id)
    .select('id')
  if (error || data.length === 0) return { error: 'No se pudo deshacer. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

/** El negocio revisó y el pago no llegó: el cobro vuelve al calendario de avisos. */
export async function closePaidClaimAction(clientId: string) {
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('contact_reminders')
    .update({ paid_claim_closed_at: new Date().toISOString() })
    .eq('client_id', clientId)
    .eq('business_id', business.id)
    .not('paid_claimed_at', 'is', null)
    .is('paid_claim_closed_at', null)
  if (error) return { error: 'No se pudo guardar. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}

export async function revokeConsentAction(clientId: string, channel: 'whatsapp' | 'email') {
  if (!['whatsapp', 'email'].includes(channel)) return { error: 'Canal inválido' }
  const business = await getActiveBusiness()
  const supabase = await createClient()

  const { error } = await supabase
    .from('contact_consents')
    .insert({ business_id: business.id, client_id: clientId, channel, granted: false, source: 'business' })
  if (error) return { error: 'No se pudo retirar la autorización. Intenta de nuevo.' }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}
