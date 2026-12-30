/** Códigos de barras: cómo se escriben, de qué producto son y cuándo cuenta una lectura. */

export type BarcodeLink = { code: string; product_id: string | null; catalog_product_id: string | null }

/** Un UPC de 12 cifras y su EAN de 13, que empieza por 0, son el mismo código. null si no sirve como código. */
export function normalizeCode(raw: string) {
  const code = raw.trim().replace(/\s/g, '').toUpperCase()
  if (!/^[0-9A-Z-]{4,40}$/.test(code)) return null
  return /^\d{12}$/.test(code) ? `0${code}` : code
}

type Scannable = {
  sku: string | null
  /** Los ids con los que se pudo enlazar: el del producto y el de su ficha. */
  ids: (string | null)[]
}

/** El producto de un código: el que el negocio enlazó o, si no, el que tiene ese SKU. */
export function findByCode<T extends Scannable>(code: string, links: BarcodeLink[], items: T[]): T | null {
  const link = links.find((l) => l.code === code)
  if (link) {
    const linked =
      items.find((i) => link.product_id && i.ids.includes(link.product_id)) ??
      items.find((i) => link.catalog_product_id && i.ids.includes(link.catalog_product_id))
    if (linked) return linked
  }
  const digits = code.replace(/^0+/, '')
  return items.find((i) => i.sku && i.sku.toUpperCase().replace(/^0+/, '') === digits) ?? null
}

/** Tiempo sin ver un código para que volver a mostrarlo cuente como otra unidad. */
const GONE_MS = 1200

/**
 * La cámara lee el mismo empaque muchas veces por segundo. Una lectura cuenta cuando se repite
 * (así se descartan las equivocadas) y no vuelve a contar hasta que el código sale de la imagen.
 */
export function createScanGate() {
  let candidate = ''
  let counted = ''
  let lastSeen = 0
  return (code: string, now: number) => {
    if (counted && now - lastSeen > GONE_MS) counted = ''
    if (code === counted) {
      lastSeen = now
      return false
    }
    if (code !== candidate) {
      candidate = code
      return false
    }
    candidate = ''
    counted = code
    lastSeen = now
    return true
  }
}
