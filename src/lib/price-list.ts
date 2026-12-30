import type { ListedProduct } from '@/lib/price-list-pdf'

export type ListCatalogRow = {
  id: string
  sku: string | null
  name: string
  default_price: number
  points: number | null
  is_current: boolean
}

export type PriceUpdate = {
  id: string
  sku: string
  name: string
  oldPrice: number
  price: number
  oldPoints: number | null
  points: number | null
  /** Subió o bajó tanto que conviene mirarlo antes de aprobar. */
  isBig: boolean
}

const BIG_CHANGE = 0.3

/** Qué cambiaría en el catálogo si se aplica la lista. Las fichas sin SKU no se pueden comparar. */
export function compareList(catalog: ListCatalogRow[], list: ListedProduct[], doubtful: string[] = []) {
  const bySku = new Map(catalog.flatMap((row) => (row.sku ? [[row.sku, row] as const] : [])))
  // Lo que aparece con un precio dudoso no se toca, pero tampoco salió de la lista.
  const listed = new Set([...list.map((p) => p.sku), ...doubtful])

  const updates: PriceUpdate[] = []
  const added: ListedProduct[] = []
  const back: ListCatalogRow[] = []
  let same = 0
  for (const product of list) {
    const row = bySku.get(product.sku)
    if (!row) {
      added.push(product)
      continue
    }
    if (!row.is_current) back.push(row)
    const oldPrice = Number(row.default_price)
    const oldPoints = row.points == null ? null : Number(row.points)
    // Si la lista no trae los puntos, se conservan los que hay.
    const points = product.points ?? oldPoints
    if (oldPrice === product.price && oldPoints === points) {
      same++
      continue
    }
    updates.push({
      id: row.id,
      sku: product.sku,
      name: row.name,
      oldPrice,
      price: product.price,
      oldPoints,
      points,
      isBig: oldPrice > 0 && Math.abs(product.price - oldPrice) / oldPrice >= BIG_CHANGE,
    })
  }
  updates.sort((a, b) => Number(b.isBig) - Number(a.isBig) || a.name.localeCompare(b.name))

  return {
    updates,
    added,
    back,
    left: catalog.filter((row) => row.is_current && row.sku && !listed.has(row.sku)),
    same,
  }
}

export type ListComparison = ReturnType<typeof compareList>
