/**
 * receipt.ts — Generación de recibos PDF client-side con jsPDF
 * Importación dinámica recomendada para evitar SSR issues.
 */

export interface ReceiptBusiness {
  name: string
  currency: string
}

export interface ReceiptClient {
  name: string
  phone?: string | null
  email?: string | null
}

export interface ReceiptItem {
  description: string
  quantity: number
  unit_price: number
  subtotal?: number | null
}

export interface ReceiptSale {
  sale_number: number
  sale_date: string
  sale_type: 'cash' | 'credit'
  due_date?: string | null
  total_amount: number
  paid_amount: number
  discount?: number
  /** Deuda de antes de usar el sistema, incluida en total_amount. */
  previous_balance?: number
  notes?: string | null
  payment_method: string
}

export interface ReceiptInstallment {
  number: number
  due_date: string
  amount: number
  pending: number
}

export interface StatementSale {
  sale_number: number
  sale_date: string
  due_date?: string | null
  total_amount: number
  paid_amount: number
  previous_balance?: number
  balance?: number | null
  status: string
}

export interface StatementPayment {
  payment_date: string
  amount: number
  payment_method: string
  sale_sale_number?: number
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function formatAmt(amount: number, currency = 'COP'): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(dateStr: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? { timeZone: 'UTC' } : {}),
  }).format(new Date(dateStr))
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    paid: 'Pagada',
    partial: 'Parcial',
    pending: 'Pendiente',
    overdue: 'Vencida',
    cancelled: 'Cancelada',
  }
  return map[status] ?? status
}

// ─────────────────────────────────────────────
// RECIBO DE VENTA
// ─────────────────────────────────────────────
export async function generateSaleReceipt(
  sale: ReceiptSale,
  client: ReceiptClient,
  items: ReceiptItem[],
  business: ReceiptBusiness,
  installments: ReceiptInstallment[] = [],
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })

  const MARGIN = 48
  const W = doc.internal.pageSize.getWidth()
  const CONTENT_W = W - MARGIN * 2
  let y = MARGIN

  // ── Encabezado ──────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(15, 23, 42) // neutral-950
  doc.text(business.name, MARGIN, y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(100, 116, 139) // slate-500
  doc.text('Recibo de venta', MARGIN, (y += 18))

  // Número de venta (derecha)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(99, 102, 241) // indigo
  doc.text(`#${sale.sale_number}`, W - MARGIN, MARGIN, { align: 'right' })

  y += 20

  // ── Línea divisoria ──────────────────────────
  doc.setDrawColor(226, 232, 240)
  doc.setLineWidth(0.5)
  doc.line(MARGIN, y, W - MARGIN, y)
  y += 16

  // ── Info cliente + fecha ─────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text('CLIENTE', MARGIN, y)
  doc.text('FECHA', W / 2, y)

  y += 12
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(15, 23, 42)
  doc.text(client.name, MARGIN, y)
  doc.text(formatDate(sale.sale_date), W / 2, y)

  if (client.phone || client.email) {
    y += 12
    doc.setFontSize(9)
    doc.setTextColor(100, 116, 139)
    doc.text(client.phone ?? client.email ?? '', MARGIN, y)
  }

  if (sale.sale_type === 'credit' && sale.due_date) {
    y += 12
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(234, 88, 12) // orange
    doc.text(`Vence: ${formatDate(sale.due_date)}`, MARGIN, y)
  }

  y += 24

  // ── Tabla de productos ───────────────────────
  if (items.length > 0) {
    doc.setDrawColor(226, 232, 240)
    doc.setFillColor(248, 250, 252) // slate-50
    doc.rect(MARGIN, y, CONTENT_W, 22, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(100, 116, 139)
    doc.text('DESCRIPCIÓN', MARGIN + 8, y + 14)
    doc.text('CANT.', MARGIN + CONTENT_W * 0.55, y + 14)
    doc.text('PRECIO', MARGIN + CONTENT_W * 0.70, y + 14)
    doc.text('SUBTOTAL', W - MARGIN - 8, y + 14, { align: 'right' })

    y += 22

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(15, 23, 42)

    for (const item of items) {
      const subtotal = item.subtotal ?? item.quantity * item.unit_price
      doc.text(item.description.slice(0, 45), MARGIN + 8, y + 14)
      doc.text(String(item.quantity), MARGIN + CONTENT_W * 0.55, y + 14)
      doc.text(formatAmt(item.unit_price, business.currency), MARGIN + CONTENT_W * 0.70, y + 14)
      doc.text(formatAmt(subtotal, business.currency), W - MARGIN - 8, y + 14, { align: 'right' })

      y += 22
      doc.setDrawColor(241, 245, 249)
      doc.line(MARGIN, y, W - MARGIN, y)
    }
  }

  y += 16

  // ── Totales ──────────────────────────────────
  const totalX = W - MARGIN - 160
  const valueX = W - MARGIN - 8

  function summaryRow(label: string, value: string, bold = false, color?: [number, number, number]) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(10)
    doc.setTextColor(100, 116, 139)
    doc.text(label, totalX, y)
    doc.setTextColor(...(color ?? [15, 23, 42]))
    doc.text(value, valueX, y, { align: 'right' })
    y += 18
  }

  const previousBalance = sale.previous_balance ?? 0
  const discount = sale.discount ?? 0
  if (discount > 0 || (previousBalance > 0 && items.length > 0)) {
    const label = previousBalance > 0 ? 'Pedido nuevo' : 'Subtotal'
    summaryRow(label, formatAmt(sale.total_amount + discount - previousBalance, business.currency))
  }
  if (discount > 0) {
    summaryRow('Descuento', `-${formatAmt(discount, business.currency)}`, false, [22, 163, 74])
  }
  if (previousBalance > 0) {
    summaryRow('Saldo anterior', formatAmt(previousBalance, business.currency))
  }

  summaryRow('Total', formatAmt(sale.total_amount, business.currency), true)
  summaryRow('Pagado', formatAmt(sale.paid_amount, business.currency), false, [22, 163, 74])

  const balance = sale.total_amount - sale.paid_amount
  if (balance > 0) {
    summaryRow('Saldo pendiente', formatAmt(balance, business.currency), true, [234, 88, 12])
  }

  y += 8
  doc.setDrawColor(226, 232, 240)
  doc.line(MARGIN, y, W - MARGIN, y)
  y += 16

  // ── Plan de cuotas ───────────────────────────
  if (installments.length > 0) {
    const bottom = doc.internal.pageSize.getHeight() - 64
    if (y + 28 > bottom) {
      doc.addPage()
      y = MARGIN
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(100, 116, 139)
    doc.text('PLAN DE CUOTAS', MARGIN, y)
    y += 14
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(15, 23, 42)
    for (const item of installments) {
      if (y > bottom) {
        doc.addPage()
        y = MARGIN
      }
      doc.text(`${item.number} de ${installments.length}`, MARGIN, y)
      doc.text(formatDate(item.due_date), MARGIN + CONTENT_W * 0.2, y)
      doc.text(formatAmt(item.amount, business.currency), MARGIN + CONTENT_W * 0.7, y, { align: 'right' })
      doc.text(
        item.pending > 0 ? `Pendiente ${formatAmt(item.pending, business.currency)}` : 'Pagada',
        W - MARGIN - 8,
        y,
        { align: 'right' },
      )
      y += 14
    }
    y += 10
  }

  // ── Notas ────────────────────────────────────
  if (sale.notes) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(100, 116, 139)
    doc.text('Notas:', MARGIN, y)
    y += 12
    doc.setTextColor(15, 23, 42)
    const lines = doc.splitTextToSize(sale.notes, CONTENT_W) as string[]
    doc.text(lines, MARGIN, y)
  }

  // ── Footer ───────────────────────────────────
  const footerY = doc.internal.pageSize.getHeight() - 32
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(148, 163, 184)
  doc.text('Generado con SeguimientoPro · seguimientopro.vercel.app', W / 2, footerY, { align: 'center' })

  doc.save(`recibo-venta-${sale.sale_number}-${client.name.replace(/\s+/g, '-')}.pdf`)
}

// ─────────────────────────────────────────────
// ESTADO DE CUENTA POR CLIENTE
// ─────────────────────────────────────────────
export async function generateAccountStatement(
  client: ReceiptClient,
  sales: StatementSale[],
  business: ReceiptBusiness,
  payments?: StatementPayment[],
  /** Lo que debe de antes y todavía no está en ninguna venta. */
  unassignedBalance = 0,
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })

  const MARGIN = 48
  const W = doc.internal.pageSize.getWidth()
  const CONTENT_W = W - MARGIN * 2
  let y = MARGIN

  // ── Encabezado ──────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(15, 23, 42)
  doc.text('Estado de cuenta', MARGIN, y)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(100, 116, 139)
  doc.text(business.name, MARGIN, (y += 16))
  doc.text(`Generado: ${formatDate(new Date().toISOString())}`, W - MARGIN, y, { align: 'right' })

  y += 24

  // ── Info cliente ─────────────────────────────
  doc.setFillColor(248, 250, 252)
  doc.rect(MARGIN, y, CONTENT_W, 40, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(15, 23, 42)
  doc.text(client.name, MARGIN + 12, y + 16)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  const contactParts = [client.phone, client.email].filter(Boolean).join(' · ')
  doc.text(contactParts || 'Sin datos de contacto', MARGIN + 12, y + 30)

  y += 52

  // ── Resumen ──────────────────────────────────
  const activeSales = sales.filter(s => s.status !== 'cancelled')
  const totalDebt = activeSales.reduce(
    (acc, s) => acc + (s.balance ?? (s.total_amount - s.paid_amount)),
    unassignedBalance,
  )
  const totalPrevious = activeSales.reduce((acc, s) => acc + (s.previous_balance ?? 0), unassignedBalance)
  const totalBought = activeSales.reduce((acc, s) => acc + s.total_amount - (s.previous_balance ?? 0), 0)
  const totalPaid = activeSales.reduce((acc, s) => acc + s.paid_amount, 0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text('TOTAL COMPRADO', MARGIN, y)
  doc.text('TOTAL PAGADO', W / 3 + MARGIN / 2, y)
  doc.text('SALDO PENDIENTE', W * 0.66, y)

  y += 14
  doc.setFontSize(14)
  doc.setTextColor(15, 23, 42)
  doc.text(formatAmt(totalBought, business.currency), MARGIN, y)
  doc.text(formatAmt(totalPaid, business.currency), W / 3 + MARGIN / 2, y)
  doc.setTextColor(totalDebt > 0 ? 234 : 22, totalDebt > 0 ? 88 : 163, totalDebt > 0 ? 12 : 74)
  doc.text(formatAmt(totalDebt, business.currency), W * 0.66, y)

  if (totalPrevious > 0) {
    y += 16
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(100, 116, 139)
    doc.text(`Además de lo comprado, tenía un saldo anterior de ${formatAmt(totalPrevious, business.currency)}.`, MARGIN, y)
  }

  y += 28
  doc.setDrawColor(226, 232, 240)
  doc.line(MARGIN, y, W - MARGIN, y)
  y += 16

  // ── Tabla ventas ─────────────────────────────
  doc.setFillColor(248, 250, 252)
  doc.rect(MARGIN, y, CONTENT_W, 22, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text('#', MARGIN + 8, y + 14)
  doc.text('FECHA', MARGIN + 32, y + 14)
  doc.text('VENCE', MARGIN + CONTENT_W * 0.35, y + 14)
  doc.text('TOTAL', MARGIN + CONTENT_W * 0.53, y + 14)
  doc.text('PAGADO', MARGIN + CONTENT_W * 0.68, y + 14)
  doc.text('SALDO', W - MARGIN - 60, y + 14)
  doc.text('ESTADO', W - MARGIN - 8, y + 14, { align: 'right' })

  y += 22

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)

  for (const sale of sales) {
    if (sale.status === 'cancelled') continue
    const balance = sale.balance ?? (sale.total_amount - sale.paid_amount)

    const statusColor: [number, number, number] =
      sale.status === 'paid' ? [22, 163, 74]
      : sale.status === 'overdue' ? [220, 38, 38]
      : [234, 88, 12]

    doc.setTextColor(15, 23, 42)
    doc.text(`#${sale.sale_number}`, MARGIN + 8, y + 13)
    doc.text(formatDate(sale.sale_date), MARGIN + 32, y + 13)
    doc.text(sale.due_date ? formatDate(sale.due_date) : '—', MARGIN + CONTENT_W * 0.35, y + 13)
    doc.text(formatAmt(sale.total_amount, business.currency), MARGIN + CONTENT_W * 0.53, y + 13)
    doc.text(formatAmt(sale.paid_amount, business.currency), MARGIN + CONTENT_W * 0.68, y + 13)
    doc.text(formatAmt(balance, business.currency), W - MARGIN - 60, y + 13)
    doc.setTextColor(...statusColor)
    doc.text(statusLabel(sale.status), W - MARGIN - 8, y + 13, { align: 'right' })

    y += 20
    doc.setDrawColor(241, 245, 249)
    doc.setTextColor(15, 23, 42)
    doc.line(MARGIN, y, W - MARGIN, y)
  }

  y += 20

  // ── Antigüedad de cartera ────────────────────
  const now = new Date()
  const buckets: { label: string; amount: number }[] = [
    { label: 'Al día', amount: 0 },
    { label: '1-30 días', amount: 0 },
    { label: '31-60 días', amount: 0 },
    { label: '61-90 días', amount: 0 },
    { label: '+90 días', amount: 0 },
  ]

  for (const sale of activeSales) {
    if (!sale.due_date) { buckets[0].amount += sale.balance ?? (sale.total_amount - sale.paid_amount); continue }
    const due = new Date(sale.due_date)
    const days = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24))
    const bal = sale.balance ?? (sale.total_amount - sale.paid_amount)
    if (days <= 0) buckets[0].amount += bal
    else if (days <= 30) buckets[1].amount += bal
    else if (days <= 60) buckets[2].amount += bal
    else if (days <= 90) buckets[3].amount += bal
    else buckets[4].amount += bal
  }

  if (unassignedBalance > 0) buckets.push({ label: 'Saldo anterior sin fecha', amount: unassignedBalance })

  const totalBuckets = buckets.reduce((s, b) => s + b.amount, 0)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(15, 23, 42)
  doc.text('Antigüedad de cartera', MARGIN, y)
  y += 6

  doc.setDrawColor(226, 232, 240)
  doc.line(MARGIN, y, W - MARGIN, y)
  y += 10

  doc.setFontSize(9)
  for (const bucket of buckets) {
    const pct = totalBuckets > 0 ? ((bucket.amount / totalBuckets) * 100).toFixed(1) : '0.0'
    doc.setTextColor(100, 116, 139)
    doc.text(bucket.label, MARGIN + 8, y + 10)
    doc.setTextColor(15, 23, 42)
    doc.text(formatAmt(bucket.amount, business.currency), MARGIN + CONTENT_W * 0.50, y + 10)
    doc.text(`${pct}%`, W - MARGIN - 8, y + 10, { align: 'right' })
    y += 18
    doc.setDrawColor(241, 245, 249)
    doc.line(MARGIN, y, W - MARGIN, y)
  }

  // Total row
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(15, 23, 42)
  doc.text('TOTAL', MARGIN + 8, y + 10)
  doc.text(formatAmt(totalBuckets, business.currency), MARGIN + CONTENT_W * 0.50, y + 10)
  doc.text('100%', W - MARGIN - 8, y + 10, { align: 'right' })
  y += 24

  // ── Últimos pagos ─────────────────────────────
  if (payments && payments.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(15, 23, 42)
    doc.text('Últimos pagos registrados', MARGIN, y)
    y += 6

    doc.setDrawColor(226, 232, 240)
    doc.line(MARGIN, y, W - MARGIN, y)
    y += 10

    // Table header
    doc.setFillColor(248, 250, 252)
    doc.rect(MARGIN, y, CONTENT_W, 18, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(100, 116, 139)
    doc.text('FECHA', MARGIN + 8, y + 12)
    doc.text('VENTA', MARGIN + CONTENT_W * 0.30, y + 12)
    doc.text('MONTO', MARGIN + CONTENT_W * 0.55, y + 12)
    doc.text('MÉTODO', W - MARGIN - 8, y + 12, { align: 'right' })
    y += 18

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    for (const p of payments.slice(0, 10)) {
      doc.setTextColor(15, 23, 42)
      doc.text(formatDate(p.payment_date), MARGIN + 8, y + 12)
      doc.text(p.sale_sale_number ? `#${p.sale_sale_number}` : '—', MARGIN + CONTENT_W * 0.30, y + 12)
      doc.text(formatAmt(p.amount, business.currency), MARGIN + CONTENT_W * 0.55, y + 12)
      const methodLabels: Record<string, string> = { cash: 'Efectivo', transfer: 'Transferencia', card: 'Tarjeta', other: 'Otro' }
      doc.text(methodLabels[p.payment_method] ?? p.payment_method, W - MARGIN - 8, y + 12, { align: 'right' })
      y += 18
      doc.setDrawColor(241, 245, 249)
      doc.line(MARGIN, y, W - MARGIN, y)
    }
    y += 16
  }

  // ── Footer ───────────────────────────────────
  const footerY = doc.internal.pageSize.getHeight() - 32
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(148, 163, 184)
  doc.text('Generado con SeguimientoPro · seguimientopro.vercel.app', W / 2, footerY, { align: 'center' })

  doc.save(`estado-cuenta-${client.name.replace(/\s+/g, '-')}.pdf`)
}
