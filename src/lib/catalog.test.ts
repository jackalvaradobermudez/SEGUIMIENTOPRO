import { describe, expect, it } from 'vitest'
import { NO_FILTERS, buildCatalogItems, filterCatalog, type CatalogRow, type OwnedRow } from './catalog'

const row = (id: string, extra: Partial<CatalogRow> = {}): CatalogRow => ({
  id, name: `Ficha ${id}`, sku: null, category: 'Maquillaje', default_price: 100, image_url: `/${id}.webp`, points: 10, is_current: true, ...extra,
})
const product = (id: string, extra: Partial<OwnedRow> = {}): OwnedRow => ({
  id, catalog_product_id: null, name: `Producto ${id}`, sku: null, category: null, default_price: 90, cost_price: 0, cost_is_estimated: false, points: null,
  image_url: null, track_stock: true, stock: 2, is_active: true, lot: null, expiry_date: null, ...extra,
})
const ids = (list: { id: string }[]) => list.map((i) => i.id)

describe('buildCatalogItems', () => {
  it('usa los datos del negocio y completa con los de la ficha', () => {
    const [item] = buildCatalogItems([row('a')], [product('p', { catalog_product_id: 'a' })])
    expect(item).toMatchObject({ id: 'a', productId: 'p', name: 'Ficha a', price: 90, points: 10, photo: '/a.webp', stock: 2, cost: null })
  })

  it('reconoce el producto por SKU y agrega al final los que no están en el catálogo', () => {
    const items = buildCatalogItems([row('a', { sku: '123' }), row('b')], [product('p', { sku: '123' }), product('q')])
    expect(items.map((i) => [i.id, i.productId, i.isCurrent])).toEqual([['a', 'p', true], ['b', null, true], ['q', 'q', null]])
  })

  it('sin control de existencias no hay cantidad', () => {
    expect(buildCatalogItems([], [product('p', { track_stock: false, stock: 0 })])[0].stock).toBeNull()
  })
})

describe('filterCatalog', () => {
  const items = buildCatalogItems(
    [row('a', { default_price: 50, points: null }), row('b', { is_current: false, default_price: 200, points: 30 }), row('c')],
    [product('p', { catalog_product_id: 'c', stock: 0 }), product('q', { stock: 5 }), product('r', { stock: 5, is_active: false })],
  )
  const filter = (changes: object) => ids(filterCatalog(items, { ...NO_FILTERS, ...changes }))

  it('sin filtros devuelve todo', () => expect(filter({})).toEqual(['a', 'b', 'c', 'q', 'r']))
  it('por existencias, sin los desactivados', () => {
    expect(filter({ stock: 'con' })).toEqual(['q'])
    expect(filter({ stock: 'sin' })).toEqual(['c'])
  })
  it('por vigencia, sin contar los productos propios', () => {
    expect(filter({ current: 'si' })).toEqual(['a', 'c'])
    expect(filter({ current: 'no' })).toEqual(['b'])
  })
  it('por precio y puntos', () => {
    expect(filter({ minPrice: '60', maxPrice: '100' })).toEqual(['c', 'q', 'r'])
    expect(filter({ minPoints: '20' })).toEqual(['b'])
  })
  it('ordena sin perder la búsqueda', () => {
    expect(filter({ query: 'ficha', sort: 'precio-mayor' })).toEqual(['b', 'c', 'a'])
    expect(filter({ sort: 'puntos' })).toEqual(['b', 'c', 'a', 'q', 'r'])
  })
})
