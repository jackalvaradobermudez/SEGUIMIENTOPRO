import { describe, expect, it } from 'vitest'
import { amountsByMonth, discountProgress, discountTiers, monthlyPrizes, summarizeCircle } from './monthly'

const official = [
  { percent: 30, minAmount: 645000 },
  { percent: 40, minAmount: 1110000 },
]
const order = (order_date: string, subtotal: number, discount_percent = 0) => ({ id: order_date, order_date, subtotal, discount_percent })

describe('descuento del pedido', () => {
  it('usa los montos exactos y dice cuánto falta', () => {
    expect(discountProgress(official, 644999)).toMatchObject({ reached: null, missing: 1 })
    expect(discountProgress(official, 645000)).toMatchObject({ reached: official[0], missing: 465000 })
    expect(discountProgress(official, 1110000)).toMatchObject({ reached: official[1], next: null, missing: 0, cheaperTotal: null })
  })
  it('avisa solo cuando completar el siguiente sale más barato', () => {
    expect(discountProgress(official, 1000000).cheaperTotal).toBe(666000)
    expect(discountProgress(official, 900000).cheaperTotal).toBeNull()
    expect(discountProgress(official, 0).cheaperTotal).toBeNull()
  })
  it('respeta los montos corregidos', () => {
    expect(discountTiers(official, { 30: 620000 }).map((t) => t.minAmount)).toEqual([620000, 1110000])
    expect(discountTiers(official, null)).toEqual(official)
  })
  it('acumula las órdenes del mes sin contar la que se edita', () => {
    const orders = [order('2026-12-01', 400000), order('2026-12-20', 300000), order('2026-11-30', 50000)]
    expect(amountsByMonth(orders)).toEqual({ '2026-12': 700000, '2026-11': 50000 })
    expect(amountsByMonth(orders, '2026-12-20')['2026-12']).toBe(400000)
  })
})

describe('summarizeCircle', () => {
  const run = (orders: ReturnType<typeof order>[], today: string, declared: { months: number; until: string } | null = null) =>
    summarizeCircle(orders, official[0], declared, [3, 6, 9, 18, 24, 36], today)

  it('cuenta hacia atrás, también al cambiar de año', () => {
    const orders = [order('2027-01-05', 700000), order('2026-12-05', 400000), order('2026-12-20', 300000), order('2026-11-05', 645000)]
    expect(run(orders, '2027-01-10')).toEqual({ months: 3, currentDone: true, nextPrize: 6 })
  })
  it('mantiene los meses mientras el actual sigue abierto y se corta con un mes vacío', () => {
    const orders = [order('2026-11-05', 700000), order('2026-10-05', 700000), order('2026-08-05', 700000)]
    expect(run(orders, '2026-12-29')).toEqual({ months: 2, currentDone: false, nextPrize: 3 })
    expect(run(orders, '2027-01-02')).toEqual({ months: 0, currentDone: false, nextPrize: 3 })
  })
  it('suma los meses que ya llevaba sin contarlos dos veces', () => {
    const orders = [order('2026-12-05', 700000), order('2026-11-05', 700000)]
    expect(run(orders, '2026-12-29', { months: 7, until: '2026-11-30' })).toMatchObject({ months: 8, nextPrize: 9 })
    expect(run([], '2026-12-29', { months: 7, until: '2026-12-01' })).toMatchObject({ months: 7, currentDone: true })
    expect(run([], '2026-12-29', { months: 7, until: '2026-10-01' }).months).toBe(0)
  })
  it('acepta un mes con el descuento ya otorgado', () => {
    expect(run([order('2026-12-05', 630000, 30)], '2026-12-29').months).toBe(1)
  })
})

it('monthlyPrizes cuenta un premio por cada 1.200 puntos', () => {
  expect(monthlyPrizes(0, 1200)).toEqual({ won: 0, missing: 1200 })
  expect(monthlyPrizes(1200, 1200)).toEqual({ won: 1, missing: 1200 })
  expect(monthlyPrizes(2500, 1200)).toEqual({ won: 2, missing: 1100 })
})
