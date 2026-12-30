import { searchProducts } from '@/lib/product-search'

export type CatalogRow = {
  id: string
  name: string
  sku: string | null
  category: string | null
  default_price: number
  image_url: string | null
  points: number | null
  is_current: boolean
}

export type OwnedRow = {
  id: string
  catalog_product_id: string | null
  name: string
  sku: string | null
  category: string | null
  default_price: number
  cost_price: number | null
  cost_is_estimated: boolean
  points: number | null
  image_url: string | null
  track_stock: boolean
  stock: number | null
  is_active: boolean
  lot: string | null
  expiry_date: string | null
}

/** Lo que se ve en el catálogo: la ficha de la compañía con los datos del negocio, si ya lo tiene. */
export type CatalogItem = {
  /** El de la ficha o, si el producto no está en el catálogo, el del producto. */
  id: string
  productId: string | null
  name: string
  sku: string | null
  category: string | null
  price: number
  points: number | null
  photo: string | null
  /** null en los productos propios, que no vienen de la compañía. */
  isCurrent: boolean | null
  isActive: boolean
  /** null si no lo tiene o no controla sus existencias. */
  stock: number | null
  cost: number | null
  isCostEstimated: boolean
  lot: string | null
  expiry: string | null
}

const ownData = (product: OwnedRow) => ({
  productId: product.id,
  price: Number(product.default_price),
  isActive: product.is_active,
  stock: product.track_stock ? Number(product.stock ?? 0) : null,
  cost: Number(product.cost_price) || null,
  isCostEstimated: product.cost_is_estimated,
  lot: product.lot,
  expiry: product.expiry_date,
})

export function buildCatalogItems(catalog: CatalogRow[], products: OwnedRow[]): CatalogItem[] {
  const byCatalogId = new Map(products.filter((p) => p.catalog_product_id).map((p) => [p.catalog_product_id, p]))
  const bySku = new Map(products.filter((p) => p.sku).map((p) => [p.sku, p]))
  const shown = new Set<string>()

  const items = catalog.map((row): CatalogItem => {
    const product = byCatalogId.get(row.id) ?? (row.sku ? bySku.get(row.sku) : undefined)
    if (product) shown.add(product.id)
    return {
      id: row.id,
      productId: null,
      name: row.name,
      sku: row.sku,
      category: row.category,
      price: Number(row.default_price),
      isCurrent: row.is_current,
      isActive: true,
      stock: null,
      cost: null,
      isCostEstimated: false,
      lot: null,
      expiry: null,
      ...(product && ownData(product)),
      points: product?.points ?? row.points,
      photo: product?.image_url ?? row.image_url,
    }
  })

  const own = products
    .filter((product) => !shown.has(product.id))
    .map((product): CatalogItem => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      category: product.category,
      points: product.points,
      photo: product.image_url,
      isCurrent: null,
      ...ownData(product),
    }))

  return [...items, ...own]
}

export type CatalogFilters = {
  query: string
  category: string
  stock: '' | 'con' | 'sin'
  current: '' | 'si' | 'no'
  minPrice: string
  maxPrice: string
  minPoints: string
  sort: '' | 'precio-menor' | 'precio-mayor' | 'puntos'
}

export const NO_FILTERS: CatalogFilters = {
  query: '',
  category: '',
  stock: '',
  current: '',
  minPrice: '',
  maxPrice: '',
  minPoints: '',
  sort: '',
}

const SORTS = {
  'precio-menor': (a: CatalogItem, b: CatalogItem) => a.price - b.price,
  'precio-mayor': (a: CatalogItem, b: CatalogItem) => b.price - a.price,
  puntos: (a: CatalogItem, b: CatalogItem) => (b.points ?? -1) - (a.points ?? -1),
}

export function filterCatalog(items: CatalogItem[], filters: CatalogFilters): CatalogItem[] {
  const { category, stock, current, sort } = filters
  const [minPrice, maxPrice, minPoints] = [filters.minPrice, filters.maxPrice, filters.minPoints].map((v) => Number(v) || 0)

  const kept = items.filter(
    (item) =>
      (!category || item.category === category) &&
      (stock !== 'con' || (item.isActive && (item.stock ?? 0) > 0)) &&
      (stock !== 'sin' || (item.stock != null && item.stock <= 0)) &&
      (current !== 'si' || item.isCurrent === true) &&
      (current !== 'no' || item.isCurrent === false) &&
      item.price >= minPrice &&
      (!maxPrice || item.price <= maxPrice) &&
      // Sin puntos conocidos no se sabe si alcanza el mínimo.
      (!minPoints || (item.points ?? 0) >= minPoints),
  )
  const found = searchProducts(kept, filters.query)
  return sort ? [...found].sort(SORTS[sort]) : found
}
