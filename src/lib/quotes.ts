import { formatCurrency } from '@/lib/utils'

/** `expired` no se guarda: una cotización abierta vence sola al pasar `valid_until`. */
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired'

export const QUOTE_VALID_DAYS = 7

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: 'Borrador',
  sent: 'Enviada',
  accepted: 'Aceptada',
  expired: 'Vencida',
  rejected: 'No aceptada',
}

export const QUOTE_STATUS_BADGE_CLASS: Record<QuoteStatus, string> = {
  draft: 'badge-cancelled',
  sent: 'badge-pending',
  accepted: 'badge-paid',
  expired: 'badge-overdue',
  rejected: 'badge-cancelled',
}

export function getQuoteStatus(status: string | null, validUntil: string | null, today: string): QuoteStatus {
  if (status === 'accepted' || status === 'rejected') return status
  if (validUntil && validUntil < today) return 'expired'
  return status === 'sent' ? 'sent' : 'draft'
}

export const formatQuoteNumber = (number: number | null) => String(number ?? 0).padStart(4, '0')

const longDate = (date: string) =>
  new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(date))

type MessageItem = { description: string; quantity: number; unit_price: number }

/** Mensaje de WhatsApp. Solo lleva lo que el cliente puede ver: nunca costo ni ganancia. */
export function buildQuoteMessage(params: {
  clientName: string
  items: MessageItem[]
  discount: number
  shipping: number
  total: number
  validUntil: string
  currency: string
}): string {
  const { clientName, items, discount, shipping, total, validUntil, currency } = params
  const lines = items.map(
    (item) => `• ${item.quantity} × ${item.description}: ${formatCurrency(item.quantity * item.unit_price, currency)}`,
  )
  if (discount > 0) lines.push(`• Descuento: −${formatCurrency(discount, currency)}`)
  if (shipping > 0) lines.push(`• Envío: ${formatCurrency(shipping, currency)}`)

  return [
    `Hola, ${clientName.trim().split(/\s+/)[0]}. Te comparto la cotización que hablamos:`,
    lines.join('\n'),
    `El total es de ${formatCurrency(total, currency)}. Está vigente hasta el ${longDate(validUntil)}. ¿Te la aparto?`,
  ].join('\n\n')
}

type QuotedItem = {
  product_id: string | null
  description: string
  quantity: number
  list_price: number | null
}
type CurrentProduct = { id: string; default_price: number; track_stock: boolean; stock: number | null }

/** Lo que cambió desde que se cotizó: existencias que no alcanzan y precios distintos. */
export function checkQuoteItems(items: QuotedItem[], products: CurrentProduct[]) {
  const productById = new Map(products.map((p) => [p.id, p]))
  const requested = new Map<string, { description: string; quantity: number }>()
  const priceChanges = new Map<string, { description: string; before: number; now: number }>()

  for (const item of items) {
    const product = item.product_id ? productById.get(item.product_id) : undefined
    if (!product) continue
    // El mismo producto puede estar en varias líneas.
    requested.set(product.id, {
      description: item.description,
      quantity: (requested.get(product.id)?.quantity ?? 0) + item.quantity,
    })
    if (item.list_price != null && item.list_price !== product.default_price) {
      priceChanges.set(product.id, {
        description: item.description,
        before: item.list_price,
        now: product.default_price,
      })
    }
  }

  const shortages = [...requested].flatMap(([id, { description, quantity }]) => {
    const product = productById.get(id)!
    const available = Math.max(product.stock ?? 0, 0)
    return product.track_stock && quantity > available ? [{ description, quantity, available }] : []
  })

  return { shortages, priceChanges: [...priceChanges.values()] }
}
