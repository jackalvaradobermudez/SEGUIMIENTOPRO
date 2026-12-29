import { formatQuoteNumber } from '@/lib/quotes'
import { formatCurrency, formatDate } from '@/lib/utils'

/** Solo datos que el cliente puede ver. */
export type QuotePdfData = {
  businessName: string
  currency: string
  clientName: string
  number: number
  date: string
  validUntil: string
  discount: number
  shipping: number
  total: number
  notes: string | null
  items: { description: string; quantity: number; unit_price: number }[]
}

const INK = [15, 23, 42] as const
const MUTED = [100, 116, 139] as const
const MARGIN = 48

export async function generateQuotePdf(quote: QuotePdfData): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const right = doc.internal.pageSize.getWidth() - MARGIN
  const bottom = doc.internal.pageSize.getHeight() - 64
  const money = (value: number) => formatCurrency(value, quote.currency)
  let y = MARGIN

  function font(size: number, color: readonly [number, number, number] = INK, bold = false) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }
  function reserve(height: number) {
    if (y + height <= bottom) return
    doc.addPage()
    y = MARGIN
  }
  function line() {
    doc.setDrawColor(226, 232, 240)
    doc.line(MARGIN, y, right, y)
  }
  function row(label: string, value: string, bold = false) {
    reserve(18)
    font(bold ? 13 : 10, bold ? INK : MUTED, bold)
    doc.text(label, right - 200, y)
    font(bold ? 13 : 10, INK, bold)
    doc.text(value, right, y, { align: 'right' })
    y += 18
  }

  font(18, INK, true)
  const title: string[] = doc.splitTextToSize(quote.businessName, 320)
  doc.text(title, MARGIN, y)
  font(12, INK, true)
  doc.text(`Cotización ${formatQuoteNumber(quote.number)}`, right, y, { align: 'right' })
  font(10, MUTED)
  doc.text(formatDate(quote.date), right, y + 16, { align: 'right' })
  y += Math.max(title.length * 21, 32) + 8
  font(10, MUTED)
  doc.text('Para', MARGIN, y)
  font(12, INK, true)
  doc.text(quote.clientName, MARGIN, y + 16)
  y += 34
  line()
  y += 22

  for (const item of quote.items) {
    font(11)
    const name: string[] = doc.splitTextToSize(item.description, right - MARGIN - 120)
    const height = name.length * 14 + 24
    reserve(height)
    doc.text(name, MARGIN, y)
    doc.text(money(item.quantity * item.unit_price), right, y, { align: 'right' })
    font(9, MUTED)
    doc.text(`${item.quantity} × ${money(item.unit_price)}`, MARGIN, y + name.length * 14)
    y += height
  }

  line()
  y += 22
  if (quote.discount > 0) row('Descuento', `-${money(quote.discount)}`)
  if (quote.shipping > 0) row('Envío', money(quote.shipping))
  row('Total', money(quote.total), true)
  y += 16

  if (quote.notes) {
    font(10)
    for (const text of doc.splitTextToSize(quote.notes, right - MARGIN) as string[]) {
      reserve(14)
      doc.text(text, MARGIN, y)
      y += 14
    }
    y += 10
  }
  reserve(14)
  font(10, MUTED)
  doc.text(`Precios válidos hasta el ${formatDate(quote.validUntil)}.`, MARGIN, y)

  doc.save(`cotizacion-${formatQuoteNumber(quote.number)}-${quote.clientName.trim().replace(/\s+/g, '-')}.pdf`)
}
