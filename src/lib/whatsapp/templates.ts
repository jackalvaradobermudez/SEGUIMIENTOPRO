import { formatCurrency, formatDate } from '@/lib/utils'
import type { ReminderItem } from '@/lib/reminders/plan'

/**
 * Plantillas que Meta debe aprobar antes de enviar (categoría "utility", idioma "es").
 * Un cambio aquí exige crearlas de nuevo en Meta: el texto que sale es el aprobado allá.
 */
export const TEMPLATE_LANGUAGE = 'es'

const HELP = 'Si tienes dudas, escribe al {{6}} y te ayudamos.'

export const REMINDER_TEMPLATES = {
  recordatorio_pago_proximo:
    `Hola, {{1}}. Te recordamos tu pago de {{2}} con {{3}}, que vence el {{4}}. Corresponde a: {{5}}. ${HELP}`,
  recordatorio_pago_hoy:
    `Hola, {{1}}. Tu pago de {{2}} con {{3}} vence hoy, {{4}}. Corresponde a: {{5}}. ${HELP}`,
  recordatorio_pago_vencido:
    `Hola, {{1}}. Tu pago de {{2}} con {{3}} venció el {{4}}. Corresponde a: {{5}}. ${HELP}`,
} as const

export const REMINDER_BUTTONS = ['Ya pagué', 'No más avisos'] as const

export type TemplateName = keyof typeof REMINDER_TEMPLATES
export type TemplateMessage = { name: TemplateName; params: string[] }

/** Meta rechaza los datos con saltos de línea, tabulaciones o varios espacios seguidos. */
const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Varios cobros van en un solo mensaje: total, fecha del más antiguo y la lista de compras. */
export function buildReminderTemplate(params: {
  clientName: string
  businessName: string
  contactPhone: string
  currency: string
  today: string
  items: ReminderItem[]
}): TemplateMessage {
  const { clientName, businessName, contactPhone, currency, today, items } = params
  const oldest = items.reduce((a, b) => (b.dueDate < a.dueDate ? b : a))
  const name: TemplateName =
    oldest.dueDate < today
      ? 'recordatorio_pago_vencido'
      : oldest.dueDate === today
        ? 'recordatorio_pago_hoy'
        : 'recordatorio_pago_proximo'

  // Con fechas distintas, decir que todo venció el mismo día sería falso: el monto es el de esa fecha.
  const sameDate = items.filter((i) => i.dueDate === oldest.dueDate)
  const others = items.filter((i) => i.dueDate !== oldest.dueDate)
  const describe = (i: ReminderItem) =>
    `compra #${i.saleNumber}` + (i.installmentNumber && i.installmentCount ? `, cuota ${i.installmentNumber} de ${i.installmentCount}` : '')
  const detail = [
    sameDate.map(describe).join('; '),
    ...others.map(
      (i) =>
        `además, ${describe(i)} por ${formatCurrency(i.balance, currency)}, que ` +
        (i.dueDate === today ? 'vence hoy' : `${i.dueDate < today ? 'venció' : 'vence'} el ${formatDate(i.dueDate)}`),
    ),
  ].join('; ')

  return {
    name,
    params: [
      clientName,
      formatCurrency(sameDate.reduce((sum, i) => sum + i.balance, 0), currency),
      businessName,
      formatDate(oldest.dueDate),
      detail,
      contactPhone,
    ].map(clean),
  }
}
