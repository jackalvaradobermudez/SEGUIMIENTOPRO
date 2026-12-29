import { installmentLabel } from '@/lib/installments'
import { formatCurrency, formatDate, interpolateTemplate } from '@/lib/utils'
import { nearestCollectionDay, shiftISO } from './collection-days'

export type Channel = 'whatsapp' | 'email'
export type Stage = 'soon' | 'due' | 'overdue' | 'final'

/** Hasta dónde mirar hacia adelante: 3 días de aviso más los festivos que lo adelantan. */
export const LOOKAHEAD_DAYS = 8
/** "Una misma semana" se cuenta como 7 días corridos, la lectura más estricta de la ley. */
export const WEEK_DAYS = 7

export type ReminderItem = {
  key: string
  stage: Stage
  saleId: string
  saleNumber: number
  installmentNumber: number | null
  installmentCount: number | null
  dueDate: string
  balance: number
}

export type Receivable = {
  sale_id: string | null
  client_id: string | null
  sale_number: number | null
  installment_number: number | null
  installment_count: number | null
  due_date: string | null
  balance: number | null
}

/** Una gestión de cobranza ya hecha, con su fecha en la zona del negocio. */
export type PastContact = { clientId: string; saleId: string; date: string; type: string; promisedDate: string | null }

export type Block =
  | { reason: 'contacted_today' }
  | { reason: 'other_channel'; date: string }
  | { reason: 'promise'; date: string }

export type ClientReminder = { clientId: string; items: ReminderItem[]; total: number; block: Block | null }

/**
 * Etapa en la que está un cobro hoy, o null si no toca recordarlo.
 * Lo previo al vencimiento se adelanta si cae en domingo o festivo; lo vencido se pasa al día siguiente permitido.
 */
export function stageOn(dueDate: string, today: string): Stage | null {
  if (today >= nearestCollectionDay(shiftISO(dueDate, 10), 1)) return 'final'
  if (today >= nearestCollectionDay(shiftISO(dueDate, 3), 1)) return 'overdue'
  if (today > dueDate) return null
  if (today >= nearestCollectionDay(dueDate, -1)) return 'due'
  if (today >= nearestCollectionDay(shiftISO(dueDate, -3), -1)) return 'soon'
  return null
}

/** Por qué no se le puede escribir hoy a un cliente por ese canal. */
export function contactBlock(contacts: PastContact[], channel: Channel, today: string): Block | null {
  if (contacts.some((c) => c.date === today)) return { reason: 'contacted_today' }
  const other = contacts
    .filter((c) => c.type !== channel && c.date > shiftISO(today, -WEEK_DAYS) && c.date < today)
    .map((c) => c.date)
    .sort()
    .at(-1)
  return other ? { reason: 'other_channel', date: other } : null
}

/** Un recordatorio por cliente, con todos los cobros que toca recordarle hoy. */
export function planReminders(params: {
  receivables: Receivable[]
  contacts: PastContact[]
  sentKeys: Set<string>
  channel: Channel
  today: string
}): ClientReminder[] {
  const { receivables, contacts, sentKeys, channel, today } = params

  const promises = new Map<string, string>()
  const contactsByClient = new Map<string, PastContact[]>()
  for (const contact of contacts) {
    contactsByClient.set(contact.clientId, [...(contactsByClient.get(contact.clientId) ?? []), contact])
    const promised = contact.promisedDate
    if (promised && promised >= today && promised > (promises.get(contact.saleId) ?? '')) {
      promises.set(contact.saleId, promised)
    }
  }

  const byClient = new Map<string, ReminderItem[]>()
  for (const r of receivables) {
    if (!r.sale_id || !r.client_id || !r.due_date || !r.sale_number || !(r.balance && r.balance > 0)) continue
    const stage = stageOn(r.due_date, today)
    if (!stage) continue
    const key = `${stage}:${r.sale_id}:${r.installment_number ?? 0}:${r.due_date}`
    if (sentKeys.has(key)) continue
    byClient.set(r.client_id, [
      ...(byClient.get(r.client_id) ?? []),
      {
        key,
        stage,
        saleId: r.sale_id,
        saleNumber: r.sale_number,
        installmentNumber: r.installment_number,
        installmentCount: r.installment_count,
        dueDate: r.due_date,
        balance: r.balance,
      },
    ])
  }

  return [...byClient]
    .map(([clientId, all]) => {
      const free = all.filter((i) => !promises.has(i.saleId))
      // Con todo prometido, se muestra el cliente pero no se le escribe hasta la fecha.
      const items = (free.length > 0 ? free : all).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      const promise = free.length === 0 ? all.map((i) => promises.get(i.saleId)!).sort()[0] : null
      return {
        clientId,
        items,
        total: items.reduce((sum, i) => sum + i.balance, 0),
        block: promise
          ? ({ reason: 'promise', date: promise } as const)
          : contactBlock(contactsByClient.get(clientId) ?? [], channel, today),
      }
    })
    .sort((a, b) => a.items[0].dueDate.localeCompare(b.items[0].dueDate))
}

/** Un cobro usa la plantilla del negocio; varios se listan, para no mezclar fechas en una sola frase. */
export function reminderMessage(params: {
  clientName: string
  businessName: string
  currency: string
  today: string
  items: ReminderItem[]
  templates: Record<string, string>
}): string {
  const { clientName, businessName, currency, today, items, templates } = params
  const total = formatCurrency(items.reduce((sum, i) => sum + i.balance, 0), currency)

  if (items.length === 1) {
    const [item] = items
    const template =
      item.dueDate < today
        ? templates.reminder_overdue
        : item.dueDate === today
          ? templates.reminder_due_day
          : templates.reminder_soft
    return interpolateTemplate(template ?? '', {
      nombre: clientName,
      monto: total,
      saldo_total: total,
      saldo_pendiente: total,
      fecha_vencimiento: formatDate(item.dueDate),
      numero_venta: String(item.saleNumber),
      dias_vencido: String(Math.max(0, (Date.parse(today) - Date.parse(item.dueDate)) / 86_400_000)),
      nombre_negocio: businessName,
    })
  }

  const lines = items.map((i) => {
    const when = i.dueDate === today ? 'vence hoy' : `${i.dueDate < today ? 'venció' : 'vence'} el ${formatDate(i.dueDate)}`
    const label = installmentLabel(i.installmentNumber, i.installmentCount)
    return `• Compra #${i.saleNumber}${label}: ${formatCurrency(i.balance, currency)}, ${when}`
  })
  return [
    `Hola, ${clientName}. Te recordamos tus pagos pendientes con ${businessName}:`,
    lines.join('\n'),
    `Total: ${total}`,
    'Si ya pagaste, avísanos por aquí.',
  ].join('\n\n')
}
