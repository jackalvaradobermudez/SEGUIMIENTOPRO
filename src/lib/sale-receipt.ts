import type { Installment } from '@/lib/installments'
import { formatCurrency } from '@/lib/utils'

type Receipt = {
  clientName: string
  businessName: string
  items: { description: string; quantity: number; unit_price: number }[]
  discount: number
  shipping: number
  total: number
  paid: number
  currency: string
  dueDate: string | null
  installments: Installment[]
}

export const longDate = (date: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(date))

/** El recibo que se le manda al cliente por WhatsApp. */
export function buildReceiptMessage(receipt: Receipt) {
  // WhatsApp muestra raro el espacio fijo que trae la moneda.
  const money = (amount: number) => formatCurrency(amount, receipt.currency).replace(/\s/g, '')
  const pending = receipt.total - receipt.paid

  const payment =
    pending <= 0
      ? ['Pagado. ¡Gracias!']
      : receipt.installments.length > 1
        ? ['Tus cuotas:', ...receipt.installments.map((i) => `${longDate(i.due_date)}: ${money(i.amount)}`)]
        : [`Queda pendiente: ${money(pending)}${receipt.dueDate ? `, para el ${longDate(receipt.dueDate)}` : ''}`]

  return [
    `Hola ${receipt.clientName.trim().split(/\s+/)[0]}, este es el recibo de tu compra en ${receipt.businessName}:`,
    '',
    ...receipt.items.map((i) => `${i.quantity} x ${i.description}: ${money(i.quantity * i.unit_price)}`),
    ...(receipt.discount > 0 ? [`Descuento: -${money(receipt.discount)}`] : []),
    ...(receipt.shipping > 0 ? [`Envío: ${money(receipt.shipping)}`] : []),
    '',
    `Total: ${money(receipt.total)}`,
    ...payment,
  ].join('\n')
}
