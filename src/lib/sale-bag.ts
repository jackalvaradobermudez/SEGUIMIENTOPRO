import { dueDateAt, type InstallmentFrequency } from '@/lib/installments'
import { daysUntil } from '@/lib/inventory'
import { groupLines, type ProductLine } from '@/lib/product-lines'
import { searchProducts } from '@/lib/product-search'
import { addDaysISO } from '@/lib/time'
import type { SaleFormData } from '@/lib/validations/sale'

/** La bolsa de la venta: qué se muestra para elegir y cómo cambian sus líneas. */

export type BagItem = SaleFormData['items'][number]
type BagProduct = {
  id: string
  name: string
  sku: string | null
  category: string | null
  default_price: number
  track_stock: boolean
  stock: number | null
}

export const quantityOf = (items: BagItem[], productId: string) =>
  items.reduce((sum, item) => sum + (item.product_id === productId ? item.quantity : 0), 0)

/** Suma una unidad; si ya estaba, conserva el precio que se le haya puesto. */
export function addProduct(items: BagItem[], product: Pick<BagProduct, 'id' | 'name' | 'default_price'>): BagItem[] {
  const index = items.findLastIndex((item) => item.product_id === product.id)
  if (index >= 0) return changeQuantity(items, index, 1)
  return [...items, { product_id: product.id, description: product.name, quantity: 1, unit_price: Number(product.default_price) }]
}

/** Al llegar a cero, la línea sale de la bolsa. */
export const changeQuantity = (items: BagItem[], index: number, change: number) =>
  items.flatMap((item, i) => {
    if (i !== index) return [item]
    const quantity = item.quantity + change
    return quantity > 0 ? [{ ...item, quantity }] : []
  })

export const removeProduct = (items: BagItem[], productId: string) =>
  changeQuantity(items, items.findLastIndex((item) => item.product_id === productId), -1)

/** Primero lo que se tiene en casa. */
const inHand = (product: BagProduct) => Number(!product.track_stock || (product.stock ?? 0) > 0)

export const linesInCategory = <T extends BagProduct>(products: T[], category: string | null) =>
  groupLines(
    products
      .filter((product) => category === null || product.category === category)
      .sort((a, b) => inHand(b) - inHand(a) || a.name.localeCompare(b.name, 'es')),
  )

/** Las líneas más vendidas, sumando sus tonos. `sold` son unidades por producto. */
export function bestSellers<T extends BagProduct>(products: T[], sold: Record<string, number>, limit = 12): ProductLine<T>[] {
  const total = (line: ProductLine<T>) => line.options.reduce((sum, { item }) => sum + (sold[item.id] ?? 0), 0)
  return groupLines(products)
    .filter((line) => total(line) > 0)
    .sort((a, b) => total(b) - total(a))
    .slice(0, limit)
}

/** Buscar «labial mate» muestra la línea con sus tonos; buscar «red roma», ese tono listo para agregar. */
export function searchLines<T extends BagProduct>(products: T[], query: string): ProductLine<T>[] {
  const size = new Map(groupLines(products).map((line) => [line.key, line.options.length]))
  return groupLines(searchProducts(products, query)).flatMap((line) =>
    line.options.length >= (size.get(line.key) ?? 0) ? [line] : line.options.flatMap(({ item }) => groupLines([item])),
  )
}

export type LastPurchase = { date: string; productIds: string[] }

/** Lo que cada cliente llevó la última vez. Las filas vienen de la más reciente a la más vieja. */
export function lastPurchases(rows: { client_id: string | null; product_id: string | null; sale_date: string | null }[]) {
  const byClient: Record<string, LastPurchase> = {}
  for (const { client_id, product_id, sale_date } of rows) {
    if (!client_id || !product_id || !sale_date) continue
    const last = (byClient[client_id] ??= { date: sale_date, productIds: [] })
    if (last.date === sale_date) last.productIds.push(product_id)
  }
  return byClient
}

export type PayMode = 'now' | 'later' | 'parts'

export function payModeOf(sale: Pick<SaleFormData, 'sale_type' | 'installments'>): PayMode {
  if (sale.sale_type === 'cash') return 'now'
  return Number(sale.installments) > 1 ? 'parts' : 'later'
}

/** La primera cuota se propone un periodo después de la venta. */
export const firstInstallment = (saleDate: string, frequency: InstallmentFrequency) => dueDateAt(saleDate, 1, frequency)

export const percentOf = (amount: number, percent: number) => Math.round(amount * percent) / 100

/** Plazos que se ofrecen a un toque cuando paga después. */
export const TERMS = [8, 15, 30]

/** La fecha de pago que toca si cambia la de la venta: la propuesta se corre; la elegida a mano se queda. */
export function moveDueDate(
  sale: Pick<SaleFormData, 'sale_date' | 'due_date' | 'installments' | 'installment_frequency'>,
  saleDate: string,
  creditDays: number,
): string {
  const due = sale.due_date ?? ''
  if (!due) return ''
  if (Number(sale.installments) > 1) {
    const proposed = firstInstallment(sale.sale_date, sale.installment_frequency)
    return due === proposed ? firstInstallment(saleDate, sale.installment_frequency) : due
  }
  const days = daysUntil(due, sale.sale_date)
  return days > 0 && [...TERMS, creditDays].includes(days) ? addDaysISO(saleDate, days) : due
}

/** Las que compraron hace poco primero; quien se acaba de crear, antes que todas. */
export function clientsByRecency<T extends { id: string }>(clients: T[], existing: T[], purchases: Record<string, LastPurchase>) {
  const recent = clients
    .filter((c) => purchases[c.id] || !existing.includes(c))
    .sort((a, b) => (purchases[b.id]?.date ?? '9').localeCompare(purchases[a.id]?.date ?? '9'))
  return [...recent, ...clients.filter((c) => !recent.includes(c))]
}
