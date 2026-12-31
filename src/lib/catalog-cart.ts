/** Lo elegido en el catálogo: cantidad por ficha, y cómo se pasa a un pedido, una venta o una cotización. */

export type Cart = Record<string, number>
export type CartLine = { productId: string; quantity: number }

/** El mismo límite de addCatalogProductsAction. */
export const MAX_LINES = 100
export const MAX_QUANTITY = 999

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const isQuantity = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) > 0 && Number(value) <= MAX_QUANTITY

/** Lo guardado en el navegador; descarta lo que no tenga forma de selección. */
export function parseCart(raw: string): Cart {
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value)
        .filter(([id, quantity]) => UUID.test(id) && isQuantity(quantity))
        .slice(0, MAX_LINES),
    )
  } catch {
    return {}
  }
}

/** Marca las líneas que llegaron de Recompras: guardar esa venta no vacía lo elegido en el catálogo. */
export const REPURCHASE_CART = 'recompra:'

export const formatCartLines = (lines: CartLine[]) => lines.map((l) => `${l.productId}:${l.quantity}`).join(',')

/** Lee `?items=` de la dirección. Un producto repetido se suma en una sola línea. */
export function parseCartLines(param: string | string[] | undefined): CartLine[] {
  if (typeof param !== 'string') return []
  const quantities = new Map<string, number>()
  for (const part of param.split(',').slice(0, MAX_LINES)) {
    const [id, quantity] = part.split(':')
    if (!UUID.test(id) || !isQuantity(Number(quantity))) continue
    quantities.set(id, Math.min((quantities.get(id) ?? 0) + Number(quantity), MAX_QUANTITY))
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }))
}

/** Une las líneas con los productos del negocio; `missing` cuenta las que ya no se pueden usar. */
export function matchCartLines<T extends { id: string }>(lines: CartLine[], products: T[]) {
  const byId = new Map(products.map((p) => [p.id, p]))
  const found = lines.flatMap(({ productId, quantity }) => {
    const product = byId.get(productId)
    return product ? [{ product, quantity }] : []
  })
  return { found, missing: lines.length - found.length }
}
