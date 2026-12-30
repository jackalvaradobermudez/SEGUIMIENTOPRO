import { searchProducts } from '@/lib/product-search'

export type InventoryItem = {
  id: string
  name: string
  sku: string | null
  category: string | null
  photo: string | null
  stock: number
  minimum: number
  price: number
  cost: number | null
  soldLast90: number
  /** Unidades en pedidos que todavía no llegan. */
  incoming: number
  expiry: string | null
  /** Días que lleva registrado: con menos de 90 no se puede repartir la venta entre 90. */
  ageDays: number
}

const DAY_MS = 86_400_000
/** Con menos de estos días de existencias toca pedir. */
const RESTOCK_DAYS = 30
const EXPIRY_DAYS = 90

export const daysUntil = (date: string, today: string) => Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS)

/** Para cuántos días alcanza lo que hay, al ritmo de venta reciente. null si no se ha vendido. */
export function coverDays({ stock, soldLast90, ageDays }: Pick<InventoryItem, 'stock' | 'soldLast90' | 'ageDays'>) {
  if (soldLast90 <= 0) return null
  const window = Math.min(Math.max(ageDays, 30), 90)
  return Math.floor(Math.max(stock, 0) / (soldLast90 / window))
}

/** Llegó a su mínimo o se acaba pronto, contando lo que viene en camino. */
export function needsRestock(item: InventoryItem) {
  const available = item.stock + item.incoming
  const days = coverDays({ ...item, stock: available })
  return (item.minimum > 0 && available <= item.minimum) || (days != null && days < RESTOCK_DAYS)
}

export const expiresSoon = (item: InventoryItem, today: string) =>
  item.stock > 0 && item.expiry != null && daysUntil(item.expiry, today) <= EXPIRY_DAYS

export type InventoryState = '' | 'con' | 'sin' | 'reponer' | 'quieto' | 'vence'
export type InventorySort = '' | 'mas' | 'vendidos' | 'valor' | 'nombre'
export type InventoryFilters = { query: string; state: InventoryState; category: string; sort: InventorySort }

export const NO_INVENTORY_FILTERS: InventoryFilters = { query: '', state: '', category: '', sort: '' }

export const STATE_LABELS: Record<InventoryState, string> = {
  '': 'Todos',
  con: 'Con existencias',
  reponer: 'Por reponer',
  sin: 'Agotados',
  quieto: 'Sin ventas en 90 días',
  vence: 'Por vencer',
}

export const SORT_LABELS: Record<InventorySort, string> = {
  '': 'Lo que tienes primero',
  mas: 'Más unidades',
  vendidos: 'Más vendidos',
  valor: 'Mayor valor',
  nombre: 'Nombre',
}

const inState = (item: InventoryItem, state: InventoryState, today: string) =>
  state === '' ||
  (state === 'con' && item.stock > 0) ||
  (state === 'sin' && item.stock <= 0) ||
  (state === 'reponer' && needsRestock(item)) ||
  (state === 'quieto' && item.stock > 0 && item.soldLast90 <= 0) ||
  (state === 'vence' && expiresSoon(item, today))

const byName = (a: InventoryItem, b: InventoryItem) => a.name.localeCompare(b.name, 'es')

const SORTS: Record<InventorySort, (a: InventoryItem, b: InventoryItem) => number> = {
  '': (a, b) => Number(b.stock > 0) - Number(a.stock > 0),
  mas: (a, b) => b.stock - a.stock,
  vendidos: (a, b) => b.soldLast90 - a.soldLast90,
  valor: (a, b) => b.stock * b.price - a.stock * a.price,
  nombre: byName,
}

/** La búsqueda ordena por parecido; ese orden desempata al elegido. */
export function filterInventory(items: InventoryItem[], filters: InventoryFilters, today: string) {
  const { query, state, category, sort } = filters
  const kept = items.filter((item) => (!category || item.category === category) && inState(item, state, today))
  const found = query.trim() ? searchProducts(kept, query) : kept.sort(byName)
  return [...found].sort(SORTS[sort])
}

export function summarize(items: InventoryItem[]) {
  const stocked = items.filter((item) => item.stock > 0)
  const sum = (value: (item: InventoryItem) => number) => stocked.reduce((total, item) => total + value(item), 0)
  return {
    units: sum((item) => item.stock),
    stocked: stocked.length,
    empty: items.length - stocked.length,
    restock: items.filter(needsRestock).length,
    saleValue: sum((item) => item.stock * item.price),
    costValue: sum((item) => item.stock * (item.cost ?? 0)),
    withoutCost: stocked.filter((item) => !item.cost).length,
  }
}

const REASON_LABELS: Record<string, string> = {
  compra: 'Compra',
  venta: 'Venta',
  pedido: 'Pedido',
  muestra: 'Muestra',
  regalo: 'Regalo',
  uso_personal: 'Uso personal',
  perdida: 'Pérdida',
  ajuste: 'Ajuste',
}
export const reasonLabel = (reason: string) => REASON_LABELS[reason] ?? reason

export const REASONS = {
  entrada: ['compra', 'regalo', 'ajuste'],
  salida: ['regalo', 'muestra', 'uso_personal', 'perdida', 'venta', 'ajuste'],
}

export const formatUnits = (units: number) => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(units)

type RequestedItem = { product_id?: string | null; description: string; quantity: number }
type StockedProduct = { id: string; track_stock: boolean; stock: number | null }

/** Lo que se pide y no alcanza, sumando las líneas del mismo producto. */
export function findShortages(items: RequestedItem[], products: StockedProduct[]) {
  const productById = new Map(products.map((p) => [p.id, p]))
  const requested = new Map<string, { description: string; quantity: number }>()
  for (const { product_id, description, quantity } of items) {
    if (!product_id) continue
    requested.set(product_id, { description, quantity: (requested.get(product_id)?.quantity ?? 0) + quantity })
  }
  return [...requested].flatMap(([id, { description, quantity }]) => {
    const product = productById.get(id)
    if (!product?.track_stock) return []
    const available = Math.max(product.stock ?? 0, 0)
    return quantity > available ? [{ id, description, quantity, available }] : []
  })
}
