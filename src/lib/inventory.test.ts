import { describe, expect, it } from 'vitest'
import { NO_INVENTORY_FILTERS, coverDays, filterInventory, needsRestock, summarize, type InventoryItem } from './inventory'

const TODAY = '2026-12-30'
const item = (data: Partial<InventoryItem>): InventoryItem => ({
  id: data.name ?? 'x',
  name: 'Labial',
  sku: null,
  category: 'Maquillaje',
  photo: null,
  stock: 5,
  minimum: 0,
  price: 1000,
  cost: null,
  soldLast90: 0,
  incoming: 0,
  expiry: null,
  ageDays: 400,
  ...data,
})
const names = (items: InventoryItem[]) => items.map((i) => i.name)

describe('coverDays', () => {
  it('reparte lo vendido entre 90 días', () => {
    expect(coverDays(item({ stock: 10, soldLast90: 30 }))).toBe(30)
  })
  it('usa los días que lleva registrado si son menos', () => {
    expect(coverDays(item({ stock: 10, soldLast90: 30, ageDays: 45 }))).toBe(15)
  })
  it('no inventa un ritmo sin ventas', () => {
    expect(coverDays(item({ soldLast90: 0 }))).toBeNull()
  })
})

describe('needsRestock', () => {
  it('avisa al llegar al mínimo, salvo que ya venga en camino', () => {
    expect(needsRestock(item({ stock: 2, minimum: 2 }))).toBe(true)
    expect(needsRestock(item({ stock: 2, minimum: 2, incoming: 5 }))).toBe(false)
  })
  it('avisa si se vende y se acaba en menos de 30 días', () => {
    expect(needsRestock(item({ stock: 0, soldLast90: 3 }))).toBe(true)
    expect(needsRestock(item({ stock: 0 }))).toBe(false)
  })
})

describe('filterInventory', () => {
  const items = [
    item({ name: 'Rubor', stock: 0 }),
    item({ name: 'Labial rojo', stock: 1, soldLast90: 1 }),
    item({ name: 'Base', stock: 8, category: 'Piel', expiry: '2027-01-15' }),
  ]
  const filter = (f: Partial<typeof NO_INVENTORY_FILTERS>) => names(filterInventory(items, { ...NO_INVENTORY_FILTERS, ...f }, TODAY))

  it('pone primero lo que hay', () => {
    expect(filter({})).toEqual(['Base', 'Labial rojo', 'Rubor'])
  })
  it('busca por palabra y combina con los filtros', () => {
    expect(filter({ query: 'labiales' })).toEqual(['Labial rojo'])
    expect(filter({ query: 'labial', state: 'sin' })).toEqual([])
    expect(filter({ category: 'Piel' })).toEqual(['Base'])
  })
  it('separa agotados, quietos y por vencer', () => {
    expect(filter({ state: 'sin' })).toEqual(['Rubor'])
    expect(filter({ state: 'quieto' })).toEqual(['Base'])
    expect(filter({ state: 'vence' })).toEqual(['Base'])
  })
  it('ordena por lo más vendido', () => {
    expect(filter({ sort: 'vendidos' })[0]).toBe('Labial rojo')
  })
})

describe('summarize', () => {
  it('no resta las existencias negativas y cuenta las que no tienen costo', () => {
    expect(summarize([item({ stock: 2, cost: 400 }), item({ stock: 1 }), item({ stock: -3 })])).toMatchObject({
      units: 3,
      stocked: 2,
      empty: 1,
      saleValue: 3000,
      costValue: 800,
      withoutCost: 1,
    })
  })
})
