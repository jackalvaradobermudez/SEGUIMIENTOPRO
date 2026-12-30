import type { ReminderRow } from '@/components/collections/due-reminders'
import { installmentLabel } from '@/lib/installments'
import { buildWhatsAppUrl, formatDate } from '@/lib/utils'
import { nearestCollectionDay, shiftISO } from './collection-days'
import { consentRequestMessage } from './consent'
import type { DueReminder } from './load'
import { WEEK_DAYS, reminderMessage, type Block } from './plan'

function blockNote(block: Block): string {
  switch (block.reason) {
    case 'contacted_today':
      return 'Ya lo contactaste hoy. La ley permite un contacto de cobro al día.'
    case 'other_channel':
      return `Lo contactaste por otro medio el ${formatDate(block.date)}. Por WhatsApp puedes desde el ${formatDate(nearestCollectionDay(shiftISO(block.date, WEEK_DAYS), 1))}.`
    case 'paid_claim':
      return `Avisó el ${formatDate(block.date)} que ya pagó. Revísalo y registra el abono.`
    case 'promise':
      return `Prometió pagar el ${formatDate(block.date)}. Se retoma si no cumple.`
  }
}

/** Convierte cada recordatorio en una fila de "Cobros de hoy", con su mensaje y lo que se puede hacer. */
export function toReminderRow(
  reminder: DueReminder,
  context: { businessName: string; currency: string; today: string; templates: Record<string, string> },
): ReminderRow {
  const { client, items, total, consent, block } = reminder
  const { today, businessName } = context
  const base = {
    clientId: client.id,
    clientName: client.name,
    total,
    overdue: items.some((i) => i.dueDate < today),
    details: items.map((i) => ({
      saleId: i.saleId,
      text:
        `Compra #${i.saleNumber}${installmentLabel(i.installmentNumber, i.installmentCount)} · ` +
        (i.dueDate === today ? 'vence hoy' : `${i.dueDate < today ? 'venció' : 'vence'} el ${formatDate(i.dueDate)}`),
    })),
    keys: items.map((i) => i.key),
  }

  if (block?.reason === 'paid_claim') return { ...base, status: 'claimed', note: blockNote(block) }

  const phone = client.phone?.trim()
  if (!phone) return { ...base, status: 'waiting', note: 'Este cliente no tiene teléfono guardado.' }
  if (consent === false) return { ...base, status: 'waiting', note: 'No autorizó recordatorios por WhatsApp.' }
  if (consent === null) {
    return { ...base, status: 'ask', url: buildWhatsAppUrl(phone, consentRequestMessage(client.name, businessName, client.consent_token)) }
  }
  if (block) return { ...base, status: 'waiting', note: blockNote(block) }

  const message = reminderMessage({ ...context, clientName: client.name, items })
  return { ...base, status: 'ready', message, url: buildWhatsAppUrl(phone, message) }
}
