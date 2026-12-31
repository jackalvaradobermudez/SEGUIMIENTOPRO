/** Ventas, cotizaciones y pedidos sin terminar: se guardan en el navegador hasta registrarlos. */

export const DRAFT_DAYS = 7
const MAX_DRAFTS = 5

type DraftItem = { product_id?: string; description: string; quantity: number }
export type DraftValues = { items: DraftItem[]; client_id?: string }

export type Draft<V extends DraftValues = DraftValues> = {
  id: string
  savedAt: number
  /** El «hoy» del negocio cuando se empezó: si la fecha era esa, al retomarlo pasa a la de hoy. */
  today: string
  values: V
  /** El descuento sale del grupo del cliente y sigue al subtotal. */
  autoDiscount?: boolean
  /** Porcentaje elegido a mano: también sigue al subtotal. */
  discountPercent?: number
  /** Selección del catálogo que ya se sumó, para no sumarla otra vez al recargar. */
  cart?: string
  /** Lo que mostraba el total, para la lista de borradores. */
  total?: number
  /** Último intento de guardar: repetirlo con el mismo id no duplica la venta. */
  attempt?: { key: string; id: string }
}

export function isDraft(value: unknown): value is Draft {
  const draft = value as Draft | null
  return (
    typeof draft === 'object' &&
    draft !== null &&
    typeof draft.id === 'string' &&
    typeof draft.savedAt === 'number' &&
    typeof draft.today === 'string' &&
    Array.isArray(draft.values?.items) &&
    draft.values.items.every((item) => typeof item?.description === 'string')
  )
}

/** Sin cliente, productos ni notas no hay nada que conservar. */
export const hasContent = (values: DraftValues & { notes?: string }) =>
  Boolean(values.client_id || values.notes || values.items.some((item) => item.description))

/** Del más reciente al más viejo; descarta los vencidos y lo que no tenga forma de borrador. */
export function parseDrafts(raw: string, now: number): Draft[] {
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value
      .filter(isDraft)
      .filter((draft) => now - draft.savedAt < DRAFT_DAYS * 86_400_000)
      .sort((a, b) => b.savedAt - a.savedAt)
      .slice(0, MAX_DRAFTS)
  } catch {
    return []
  }
}

/**
 * El borrador que toca retomar. Si se llega desde la ficha de un cliente, solo sirve
 * el suyo o uno que aún no tenga cliente: nunca el de otra persona.
 */
export function pickDraft<V extends DraftValues>(drafts: Draft<V>[], clientId?: string): Draft<V> | null {
  if (!clientId) return drafts[0] ?? null
  return drafts.find((d) => d.values.client_id === clientId) ?? drafts.find((d) => !d.values.client_id) ?? null
}

/** Quita las líneas de productos que ya no se pueden usar y suma las que vienen del catálogo. */
export function reviveItems<T extends DraftItem>(items: T[], productIds: Set<string>, fromCart: T[], blank: T) {
  const kept = items.filter((item) => !item.product_id || productIds.has(item.product_id))
  const cartById = new Map(fromCart.map((item) => [item.product_id, item]))
  const merged = kept
    .filter((item) => item.description || cartById.size === 0)
    .map((item) => {
      const added = item.product_id ? cartById.get(item.product_id) : undefined
      if (!added) return item
      cartById.delete(item.product_id)
      // La cantidad del catálogo es la última que se eligió.
      return { ...item, quantity: added.quantity }
    })
  const result = [...merged, ...cartById.values()]
  return { items: result.length > 0 ? result : [blank], removed: items.length - kept.length }
}
