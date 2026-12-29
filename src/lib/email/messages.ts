import { formatCurrency, formatDate } from '@/lib/utils'
import { installmentLabel } from '@/lib/installments'

export type AlertItem = {
  sale_number: number
  installment_number: number | null
  installment_count: number | null
  due_date: string
  balance: number
}

export type EmailContent = { subject: string; text: string; html: string }

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function render(subject: string, blocks: (string | string[])[], footer: string): EmailContent {
  const text = blocks.map((b) => (Array.isArray(b) ? b.map((l) => `- ${l}`).join('\n') : b)).join('\n\n')
  const html = blocks
    .map((b) =>
      Array.isArray(b)
        ? `<ul>${b.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`
        : `<p>${escapeHtml(b)}</p>`,
    )
    .join('')
  return {
    subject: subject.replace(/[\r\n]+/g, ' '),
    text: `${text}\n\n--\n${footer}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0f172a;max-width:560px">${html}<p style="font-size:12px;color:#64748b">${escapeHtml(footer)}</p></div>`,
  }
}

export function clientAlertEmail(params: {
  clientName: string
  businessName: string
  currency: string
  today: string
  items: AlertItem[]
}): EmailContent {
  const { clientName, businessName, currency, today, items } = params
  const line = (item: AlertItem) =>
    `Compra #${item.sale_number}${installmentLabel(item.installment_number, item.installment_count)}: ` +
    `${formatCurrency(item.balance, currency)}, ${item.due_date < today ? 'venció' : 'vence'} el ${formatDate(item.due_date)}`

  const overdue = items.filter((i) => i.due_date < today)
  const upcoming = items.filter((i) => i.due_date >= today)
  const blocks: (string | string[])[] = [`Hola, ${clientName}.`]
  if (overdue.length > 0) blocks.push('Estos pagos ya vencieron:', overdue.map(line))
  if (upcoming.length > 0) blocks.push('Estos pagos están por vencer:', upcoming.map(line))
  blocks.push('Si ya pagaste, responde a este correo para actualizar tu cuenta.', `Gracias,\n${businessName}`)

  return render(
    overdue.length > 0 ? `Tienes un pago vencido con ${businessName}` : `Tu pago con ${businessName} está por vencer`,
    blocks,
    `Recibes este correo por tu compra a crédito con ${businessName}. Si no quieres más avisos, responde a este mensaje.`,
  )
}

export function weeklySummaryEmail(params: {
  businessName: string
  currency: string
  weekEnd: string
  dueCount: number
  dueAmount: number
  overdueCount: number
  overdueAmount: number
}): EmailContent {
  const { businessName, currency, weekEnd, dueCount, dueAmount, overdueCount, overdueAmount } = params
  return render(
    `Tu semana de cobros: ${formatCurrency(dueAmount, currency)} por recaudar`,
    [
      `Resumen de cartera de ${businessName}:`,
      [
        `Vence esta semana, hasta el ${formatDate(weekEnd)}: ${formatCurrency(dueAmount, currency)} (${dueCount} ${dueCount === 1 ? 'cobro' : 'cobros'})`,
        `Ya vencido: ${formatCurrency(overdueAmount, currency)} (${overdueCount} ${overdueCount === 1 ? 'cobro' : 'cobros'})`,
      ],
    ],
    'Puedes desactivar este resumen en Configuración → Preferencias de Alertas.',
  )
}
