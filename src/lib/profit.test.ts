import { describe, expect, it } from 'vitest'
import { canEstimateCost, estimatedCost, marginPercent, summarizeProfit, type SaleProfit } from './profit'
import { productSchema } from './validations/product'

const sale = (over: Partial<SaleProfit>): SaleProfit => ({
  total_amount: 340000,
  paid_amount: 170000,
  missing_cost_items: 0,
  fillable_cost_items: 0,
  is_estimated: false,
  shipping_cost: 0,
  cost: 180000,
  profit: 160000,
  collected_profit: 0,
  ...over,
})

describe('summarizeProfit', () => {
  it('separa la ganancia cobrada de la que falta cobrar', () => {
    const result = summarizeProfit([sale({}), sale({ collected_profit: 100000 })])
    expect(result).toMatchObject({ profit: 320000, collected: 100000, pending: 220000, countedSales: 2 })
  })

  it('deja fuera de los totales las ventas sin costo y cuenta las que se pueden completar', () => {
    const incomplete = { cost: null, profit: null, collected_profit: null, missing_cost_items: 1 }
    const result = summarizeProfit([sale({}), sale(incomplete), sale({ ...incomplete, fillable_cost_items: 1 })])
    expect(result).toMatchObject({ profit: 160000, countedSales: 1, incompleteSales: 2, fillableSales: 1 })
  })

  it('una pérdida resta sin crear ganancia pendiente', () => {
    const result = summarizeProfit([sale({ cost: 400000, profit: -60000, collected_profit: -60000 })])
    expect(result).toMatchObject({ profit: -60000, pending: 0 })
  })
})

describe('marginPercent', () => {
  it('trata el costo vacío o en cero como desconocido', () => {
    expect(marginPercent(100, null)).toBeNull()
    expect(marginPercent(100, 0)).toBeNull()
    expect(marginPercent(240000, 120000)).toBe(50)
  })
})

describe('productSchema', () => {
  it('no convierte un costo vacío en cero', () => {
    const base = { name: 'Labial', default_price: '60000' }
    expect(productSchema.parse({ ...base, cost_price: '' }).cost_price).toBeUndefined()
    expect(productSchema.parse({ ...base, cost_price: '30000' }).cost_price).toBe(30000)
    expect(productSchema.safeParse({ ...base, cost_price: '-1' }).success).toBe(false)
  })
})

describe('canEstimateCost', () => {
  const product = { default_price: 100, cost_price: null, points: 10 }

  it('acepta lo que no tiene costo, aunque no se conozcan sus puntos', () => {
    expect(canEstimateCost(product)).toBe(true)
    expect(canEstimateCost({ ...product, cost_price: 0, points: null })).toBe(true)
  })

  it('deja por fuera lo que ya tiene costo, no tiene precio o da 0 puntos', () => {
    expect(canEstimateCost({ ...product, cost_price: 60 })).toBe(false)
    expect(canEstimateCost({ ...product, default_price: 0 })).toBe(false)
    expect(canEstimateCost({ ...product, points: 0 })).toBe(false)
  })
})

it('estimatedCost descuenta y redondea a centavos', () => {
  expect(estimatedCost(49500, 30)).toBe(34650)
  expect(estimatedCost(33.33, 40)).toBe(20)
})
