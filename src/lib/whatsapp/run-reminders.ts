import { createAdminClient } from '@/lib/supabase/admin'
import { currentHour, todayISO } from '@/lib/time'
import { whatsAppDigits } from '@/lib/utils'
import { isCollectionTime, shiftISO } from '@/lib/reminders/collection-days'
import { loadDueReminders, logReminder, type DueReminder } from '@/lib/reminders/load'
import { MAX_OVERDUE_DAYS } from '@/lib/reminders/plan'
import { WhatsAppError, accountErrorReason, sendReminderTemplate } from './cloud-api'
import { buildReminderTemplate } from './templates'

type Admin = ReturnType<typeof createAdminClient>
type Business = { id: string; name: string; currency: string; timezone: string }
type Sender = { phone_number_id: string; contact_phone: string }

export async function pauseSender(admin: Admin, businessId: string, reason: string): Promise<void> {
  console.error('[whatsapp] envío detenido', businessId, reason)
  const { error } = await admin
    .from('whatsapp_senders')
    .update({ paused_at: new Date().toISOString(), paused_reason: reason })
    .eq('business_id', businessId)
  if (error) throw new Error(error.message)
}

/** El permiso vale para el número que el cliente vio al autorizar, no para uno que se cambió después. */
async function loadAuthorizedPhones(admin: Admin, clientIds: string[]): Promise<Map<string, string>> {
  if (clientIds.length === 0) return new Map()
  const { data, error } = await admin
    .from('contact_consents')
    .select('client_id, contact')
    .in('client_id', clientIds)
    .eq('channel', 'whatsapp')
    .eq('granted', true)
    .order('id')
  if (error) throw new Error(error.message)
  return new Map(data.map((c) => [c.client_id, whatsAppDigits(c.contact ?? '')]))
}

async function sendOne(admin: Admin, business: Business, sender: Sender, reminder: DueReminder, to: string, today: string) {
  const id = await logReminder(admin, business.id, 'whatsapp', reminder, 'Recordatorio automático por WhatsApp')
  if (!id) return false

  const release = () => admin.from('contact_reminders').delete().eq('id', id)
  const { error } = await admin.from('contact_reminders').update({ automatic: true, to_phone: to }).eq('id', id)
  if (error) {
    await release()
    throw new Error(error.message)
  }

  try {
    const messageId = await sendReminderTemplate({
      phoneNumberId: sender.phone_number_id,
      to,
      reminderId: id,
      message: buildReminderTemplate({
        clientName: reminder.client.name,
        businessName: business.name,
        contactPhone: sender.contact_phone,
        currency: business.currency,
        today,
        items: reminder.items,
      }),
    })
    if (messageId) await admin.from('contact_reminders').update({ message_id: messageId }).eq('id', id)
    return true
  } catch (e) {
    // Sin respuesta clara, el mensaje pudo salir: se deja registrado para no cobrar dos veces.
    if (e instanceof WhatsAppError && e.rejected) await release()
    throw e
  }
}

export async function runWhatsAppReminders() {
  const admin = createAdminClient()
  const totals = { businesses: 0, sent: 0, failed: 0 }

  const { data: senders, error } = await admin
    .from('whatsapp_senders')
    .select('phone_number_id, contact_phone, business:businesses!inner(id, name, currency, timezone, deleted_at)')
    .eq('enabled', true)
    .is('paused_at', null)
    .is('business.deleted_at', null)
  if (error) throw new Error(error.message)

  for (const { business, ...sender } of senders) {
    const today = todayISO(business.timezone)
    if (!isCollectionTime(today, currentHour(business.timezone))) continue
    totals.businesses++

    try {
      const reminders = await loadDueReminders(admin, business, 'whatsapp', {
        dueSince: shiftISO(today, -MAX_OVERDUE_DAYS),
        // Si WhatsApp no pudo entregarlo, el negocio decide; el sistema no insiste con el mismo aviso.
        retryFailed: false,
      })
      const ready = reminders.filter((r) => r.consent && !r.block && r.client.phone)
      const authorized = await loadAuthorizedPhones(admin, ready.map((r) => r.clientId))
      for (const reminder of ready) {
        const to = whatsAppDigits(reminder.client.phone!)
        if (!to || authorized.get(reminder.clientId) !== to) continue
        try {
          if (await sendOne(admin, business, sender, reminder, to, today)) totals.sent++
        } catch (e) {
          totals.failed++
          console.error('[whatsapp] cliente', reminder.clientId, e instanceof Error ? e.message : e)
          const reason = e instanceof WhatsAppError ? accountErrorReason(e.code) : null
          if (reason) {
            await pauseSender(admin, business.id, reason)
            break
          }
        }
      }
    } catch (e) {
      totals.failed++
      console.error('[whatsapp] negocio', business.id, e instanceof Error ? e.message : e)
    }
  }
  return totals
}
